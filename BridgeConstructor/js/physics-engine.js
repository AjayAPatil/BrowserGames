/* ============================================================================
   Bridge Constructor — Deterministic XPBD 2D Truss Physics Engine
   Separates all structural calculations from rendering and UI.

   Model:
   - Nodes: 2D lumped-mass joints carrying attached member half-masses (t)
   - Members: Axial distance constraints with Extended Position-Based Dynamics
              (XPBD) compliance alpha = L0 / (EA).
   - Axial Force: Derived directly from Lagrange multiplier F = lambda / h^2 (kN).
     F > 0 => Tension (pulling apart)
     F < 0 => Compression (pushing together)
   - Tension-only members (Cable, Rope): Force clamped to F >= 0 (go slack in compression)
   - Buckling factor: Slender compression members lose capacity with length
   - Failure: Sustained overload (> 100% for grace period) or peak (> 125%) snaps member
   - Safety: Fixed timestep, velocity/deformation clamps, NaN/Inf abort guard
   - Determinism: Pure array iteration order, zero randomness inside physics
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  class PhysicsEngine {
    constructor() {
      this.running = false;
      this.paused = false;
      this.speed = 1;
      this.simTime = 0;
      this.accumulator = 0;

      this.level = null;
      this.nodes = [];
      this.nodeById = new Map();
      this.members = [];
      this.roadMembers = [];
      this.vehicles = [];
      this.particles = [];
      this.events = [];

      this.status = "idle"; // idle | running | success | failed
      this.failureReason = "";
      this.maxStressRatio = 0;
      this.brokenCount = 0;
      this.vehiclesCrossed = 0;
      this.budgetSpent = 0;
      this.abortedUnsafe = false;
      this.settleTimer = 0;
    }

    init(level, blueprintNodes, blueprintMembers, budgetSpent) {
      this.level = level;
      this.running = false;
      this.paused = false;
      this.simTime = 0;
      this.accumulator = 0;
      this.status = "idle";
      this.failureReason = "";
      this.maxStressRatio = 0;
      this.brokenCount = 0;
      this.vehiclesCrossed = 0;
      this.budgetSpent = Number(budgetSpent) || 0;
      this.abortedUnsafe = false;
      this.settleTimer = 0;
      this.particles = [];
      this.events = [];

      // Deep clone nodes for simulation (never mutates builder state)
      this.nodes = blueprintNodes.map((n) => ({
        id: n.id,
        x: n.x,
        y: n.y,
        px: n.x,
        py: n.y,
        vx: 0,
        vy: 0,
        origX: n.x,
        origY: n.y,
        type: n.type,
        fixed: Boolean(n.fixed),
        isStart: Boolean(n.isStart),
        isEnd: Boolean(n.isEnd),
        mass: 0.08, // small baseline joint gusset plate mass (tonnes)
        invMass: 0,
        extFx: 0,
        extFy: 0,
        splashed: false
      }));

      this.nodeById = new Map();
      this.nodes.forEach((n) => this.nodeById.set(n.id, n));

      // Deep clone members with physical properties
      this.members = blueprintMembers.map((m) => {
        const na = this.nodeById.get(m.a);
        const nb = this.nodeById.get(m.b);
        const dx = nb ? nb.x - na.x : 1;
        const dy = nb ? nb.y - na.y : 0;
        const L0 = Math.max(BC.MIN_MEMBER_LENGTH, Math.sqrt(dx * dx + dy * dy));
        const props = BC.getMemberProps(m.material, m.reinforcedBy, L0);
        const mass = props.massPerMeter * L0;

        if (na && !na.fixed) na.mass += mass * 0.5;
        if (nb && !nb.fixed) nb.mass += mass * 0.5;

        return {
          id: m.id,
          a: m.a,
          b: m.b,
          na,
          nb,
          material: m.material,
          reinforcedBy: m.reinforcedBy || null,
          L0,
          props,
          compliance: L0 / Math.max(100, props.stiffness), // alpha = L0 / (EA)
          lambda: 0,
          forceKN: 0, // smoothed axial force (+ tension, - compression)
          rawForceKN: 0,
          stressRatio: 0,
          peakStressRatio: 0,
          overloadTimer: 0,
          broken: false,
          brokenAt: -1
        };
      });

      // Compute inverse masses
      this.nodes.forEach((n) => {
        n.mass = Math.max(0.06, n.mass);
        n.invMass = n.fixed ? 0 : 1 / n.mass;
      });

      this.roadMembers = this.members.filter((m) => m.material === "road");

      // Create vehicle queue from level definition
      const vehicleDefs = level && Array.isArray(level.vehicles) && level.vehicles.length
        ? level.vehicles
        : ["smallCar"];
      this.vehicles = BC.vehicles.createVehicleQueue(vehicleDefs, level);
    }

    start() {
      this.running = true;
      this.paused = false;
      this.status = "running";
    }

    pause() {
      this.paused = true;
    }

    resume() {
      if (this.status === "running") {
        this.paused = false;
      }
    }

    setSpeed(mult) {
      if (mult === 1 || mult === 2 || mult === 3) {
        this.speed = mult;
      }
    }

    consumeEvents() {
      if (!this.events.length) return [];
      const out = this.events.slice();
      this.events.length = 0;
      return out;
    }

    /**
     * Advance simulation using fixed-timestep accumulator.
     */
    update(realDt) {
      if (!this.running || this.paused || this.status !== "running") return;
      const clampedDt = Math.min(0.05, Math.max(0, realDt));
      this.accumulator += clampedDt * this.speed;

      const fixedDt = BC.PHYSICS.FIXED_DT;
      let steps = 0;
      const maxSteps = 6; // prevent spiral of death on slow mobile devices
      while (this.accumulator >= fixedDt && steps < maxSteps) {
        this.step(fixedDt);
        this.accumulator -= fixedDt;
        steps++;
        if (this.status !== "running") break;
      }
      if (steps >= maxSteps) this.accumulator = 0;
    }

    /**
     * Single deterministic fixed-timestep physics tick (dt = 1/60 s).
     */
    step(dt) {
      if (this.status !== "running") return;
      this.simTime += dt;

      const nodes = this.nodes;
      const members = this.members;
      const substeps = BC.PHYSICS.SUBSTEPS;
      const h = dt / substeps;
      const h2 = h * h;

      // Clear external forces and apply rolling vehicle axle loads once per tick
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].extFx = 0;
        nodes[i].extFy = 0;
      }
      BC.vehicles.applyVehicleLoads(this.vehicles, this.roadMembers, this.level, this.nodeById);

      // Accumulate average axial force across substeps
      const forceAccum = new Float64Array(members.length);
      const waterY = Number.isFinite(this.level.waterLevel) ? this.level.waterLevel : null;
      const canyonFloorY = Number.isFinite(this.level.canyonFloorY) ? this.level.canyonFloorY : -12;

      for (let s = 0; s < substeps; s++) {
        // 1. Predict node positions (gravity + external axle loads)
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.fixed) continue;

          n.px = n.x;
          n.py = n.y;

          const ax = n.extFx * n.invMass;
          const ay = -BC.GRAVITY + n.extFy * n.invMass;

          n.vx += ax * h;
          n.vy += ay * h;

          // Subtle water drag for fallen debris
          if (waterY !== null && n.y < waterY) {
            n.vx *= 0.94;
            n.vy *= 0.9;
            n.vy += 2.8 * h; // mild buoyancy
          }

          // Velocity clamp for numerical stability
          const spd = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
          if (spd > BC.PHYSICS.MAX_NODE_SPEED) {
            const scale = BC.PHYSICS.MAX_NODE_SPEED / spd;
            n.vx *= scale;
            n.vy *= scale;
          }

          n.x += n.vx * h;
          n.y += n.vy * h;
        }

        // 2. Reset per-substep Lagrange multipliers
        for (let j = 0; j < members.length; j++) {
          members[j].lambda = 0;
        }

        // 3. XPBD axial constraint solve (Gauss-Seidel pass)
        for (let j = 0; j < members.length; j++) {
          const m = members[j];
          if (m.broken || !m.na || !m.nb) continue;

          const na = m.na;
          const nb = m.nb;
          const w1 = na.invMass;
          const w2 = nb.invMass;
          const wSum = w1 + w2;
          if (wSum <= 0) continue;

          const dx = nb.x - na.x;
          const dy = nb.y - na.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 1e-10) continue;
          const d = Math.sqrt(distSq);

          const C = d - m.L0; // positive => stretched (tension), negative => compressed

          // Tension-only elements (cable, rope) go slack under compression!
          if (m.props.tensionOnly && C <= 0) continue;

          const alphaTilde = m.compliance / h2;
          const dLambda = (-C - alphaTilde * m.lambda) / (wSum + alphaTilde);
          m.lambda += dLambda;

          const nx = dx / d;
          const ny = dy / d;
          const corrX = nx * dLambda;
          const corrY = ny * dLambda;

          if (!na.fixed) {
            na.x -= corrX * w1;
            na.y -= corrY * w1;
          }
          if (!nb.fixed) {
            nb.x += corrX * w2;
            nb.y += corrY * w2;
          }
        }

        // 4. Derive velocities from corrected positions + structural damping
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n.fixed) continue;

          // Keep nodes above canyon floor and out of solid land bank interiors
          if (n.y < canyonFloorY) {
            n.y = canyonFloorY;
            if (n.py < canyonFloorY) n.py = canyonFloorY;
            n.vx *= 0.85;
          }

          n.vx = ((n.x - n.px) / h) * BC.PHYSICS.DAMPING;
          n.vy = ((n.y - n.py) / h) * BC.PHYSICS.DAMPING;

          // Finite safety check
          if (!Number.isFinite(n.x) || !Number.isFinite(n.y) || !Number.isFinite(n.vx) || !Number.isFinite(n.vy)) {
            this._abortUnsafe("Numerical instability detected — structure is severely unconstrained.");
            return;
          }
        }

        // 5. Accumulate axial force F = -lambda / h^2 (so tension is positive)
        for (let j = 0; j < members.length; j++) {
          const m = members[j];
          if (m.broken) continue;
          forceAccum[j] += -m.lambda / h2;
        }
      }

      // Apply structural joint damping smoothly to eliminate jitter
      const smooth = 0.3;
      const invSub = 1 / substeps;
      for (let j = 0; j < members.length; j++) {
        const m = members[j];
        if (m.broken) continue;

        const rawF = forceAccum[j] * invSub;
        m.rawForceKN = Number.isFinite(rawF) ? rawF : 0;
        m.forceKN = m.forceKN * (1 - smooth) + m.rawForceKN * smooth;

        // Calculate stress ratio against tension or buckling-adjusted compression limit
        let ratio = 0;
        if (m.props.tensionOnly) {
          ratio = m.forceKN > 0 ? m.forceKN / Math.max(1, m.props.maxTension) : 0;
        } else if (m.forceKN >= 0) {
          ratio = m.forceKN / Math.max(1, m.props.maxTension);
        } else {
          ratio = Math.abs(m.forceKN) / Math.max(1, m.props.maxCompression);
        }

        if (!Number.isFinite(ratio)) ratio = 0;
        m.stressRatio = ratio;
        if (ratio > m.peakStressRatio) m.peakStressRatio = ratio;
        if (ratio > this.maxStressRatio) this.maxStressRatio = ratio;

        // Check extreme elongation (safety break if torn apart)
        const dx = m.nb.x - m.na.x;
        const dy = m.nb.y - m.na.y;
        const curLen = Math.sqrt(dx * dx + dy * dy);
        const strain = Math.abs(curLen - m.L0) / Math.max(0.5, m.L0);

        // Ignore break check during first 0.08s initialization settle
        if (this.simTime > 0.08) {
          if (ratio >= BC.STRESS.INSTANT_BREAK || strain > 0.28) {
            this._breakMember(m);
          } else if (ratio >= BC.STRESS.CRITICAL) {
            m.overloadTimer += dt;
            if (m.overloadTimer >= BC.STRESS.OVERLOAD_GRACE_SEC) {
              this._breakMember(m);
            }
          } else {
            m.overloadTimer = Math.max(0, m.overloadTimer - dt * 2.2);
          }
        }
      }

      // Check node splash sounds for debris
      if (waterY !== null) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (!n.fixed && !n.splashed && n.y <= waterY) {
            n.splashed = true;
            this._spawnSplash(n.x, waterY, 7);
          }
        }
      }

      // Step vehicles
      const vEvents = BC.vehicles.stepVehicles(
        this.vehicles,
        this.simTime,
        dt,
        this.roadMembers,
        this.level,
        this.nodeById
      );

      for (let i = 0; i < vEvents.length; i++) {
        const ev = vEvents[i];
        if (ev.type === "arrived") {
          this.vehiclesCrossed++;
          this.events.push({ type: "vehicleArrived", vehicle: ev.vehicle });
        } else if (ev.type === "splashed") {
          this._spawnSplash(ev.x, ev.y, 18);
          this.events.push({ type: "splash", x: ev.x, y: ev.y });
          this._fail("Vehicle fell into the water!");
          return;
        } else if (ev.type === "crashed") {
          this._spawnDebris(ev.x, ev.y, "#64748b", 14);
          this.events.push({ type: "crash", x: ev.x, y: ev.y });
          this._fail("Vehicle fell into the canyon!");
          return;
        }
      }

      // Update particles
      this._stepParticles(dt);

      // Check completion (all vehicles arrived safely!)
      if (this.vehicles.length > 0 && this.vehicles.every((v) => v.state === "arrived")) {
        this.settleTimer += dt;
        if (this.settleTimer >= 0.4) {
          this.status = "success";
          this.running = false;
          this.events.push({ type: "success", summary: this.getSummary() });
        }
      }

      // Check extreme total bridge collapse (timeout / runaway deformation safety)
      if (this.simTime > 65) {
        this._fail("Simulation timed out — vehicle could not reach the destination.");
      }
    }

    _breakMember(m) {
      if (m.broken) return;
      m.broken = true;
      m.brokenAt = this.simTime;
      m.stressRatio = Math.max(1.05, m.stressRatio);
      this.brokenCount++;

      const mx = (m.na.x + m.nb.x) * 0.5;
      const my = (m.na.y + m.nb.y) * 0.5;
      const matColor = (BC.MATERIALS[m.material] && BC.MATERIALS[m.material].color) || "#dc2626";
      this._spawnDebris(mx, my, matColor, 10);
      this.events.push({ type: "memberBreak", member: m, x: mx, y: my });
    }

    _abortUnsafe(msg) {
      this.abortedUnsafe = true;
      this._fail(msg);
    }

    _fail(reason) {
      if (this.status === "failed") return;
      this.status = "failed";
      this.running = false;
      this.failureReason = reason;
      this.events.push({ type: "failed", reason, summary: this.getSummary() });
    }

    _spawnDebris(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (this.simTime % 1);
        const spd = 1.6 + (i % 4) * 0.9;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd + 1.8,
          life: 0.75 + (i % 3) * 0.25,
          maxLife: 1.0,
          size: 0.1 + (i % 3) * 0.04,
          color,
          kind: "debris"
        });
      }
    }

    _spawnSplash(x, y, count) {
      for (let i = 0; i < count; i++) {
        const spread = ((i / Math.max(1, count - 1)) - 0.5) * 4.5;
        this.particles.push({
          x: x + spread * 0.12,
          y: y + 0.1,
          vx: spread,
          vy: 2.8 + (i % 5) * 0.9,
          life: 0.65 + (i % 3) * 0.18,
          maxLife: 0.85,
          size: 0.11 + (i % 2) * 0.06,
          color: i % 2 === 0 ? "#bae6fd" : "#38bdf8",
          kind: "splash"
        });
      }
    }

    _stepParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy -= BC.GRAVITY * dt * 0.9;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    getSummary() {
      return {
        status: this.status,
        failureReason: this.failureReason,
        simTime: this.simTime,
        budgetSpent: this.budgetSpent,
        maxStressRatio: this.maxStressRatio,
        brokenCount: this.brokenCount,
        vehiclesCrossed: this.vehiclesCrossed,
        totalVehicles: this.vehicles.length
      };
    }

    getMemberById(id) {
      for (let i = 0; i < this.members.length; i++) {
        if (this.members[i].id === id) return this.members[i];
      }
      return null;
    }

    getProgressRatio() {
      if (!this.vehicles.length) return 0;
      const startX = (this.level.leftBankX !== undefined ? this.level.leftBankX : -6) - 1;
      const endX = (this.level.rightBankX !== undefined ? this.level.rightBankX : 6) + 2.8;
      const span = Math.max(1, endX - startX);
      let sum = 0;
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        if (v.state === "arrived") sum += 1;
        else sum += Math.max(0, Math.min(1, (v.x - startX) / span));
      }
      return sum / this.vehicles.length;
    }
  }

  BC.PhysicsEngine = PhysicsEngine;
})(window);
