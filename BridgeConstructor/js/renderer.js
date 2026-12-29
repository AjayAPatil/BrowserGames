/* ============================================================================
   Bridge Constructor — Graph Paper Blueprint Canvas Renderer
   Pure rendering layer — never mutates physics state.
   Supports HiDPI, pan/zoom camera, animated water, strata terrain, all 6
   materials, live stress coloring, catenary cable sag, all 8 vehicles,
   blueprint hint overlay, drag preview, and inspection callouts.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  class BridgeRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 800;
      this.height = 500;
      this.dpr = 1;

      // Camera state (world center & pixels per meter)
      this.camX = 0;
      this.camY = 0.5;
      this.zoom = 42; // pixels per meter
      this.minZoom = 18;
      this.maxZoom = 96;
      this.animTime = 0;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(1, Math.round(rect.width));
      this.height = Math.max(1, Math.round(rect.height));
      this.dpr = Math.min(2.2, root.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    fitLevel(level) {
      if (!level || !level.bounds) return;
      const b = level.bounds;
      const worldW = (b.maxX - b.minX) + 1.5;
      const worldH = (b.maxY - b.minY) + 1.5;
      const padX = this.width < 520 ? 18 : 44;
      const padY = this.height < 420 ? 20 : 40;
      const zx = (this.width - padX * 2) / Math.max(4, worldW);
      const zy = (this.height - padY * 2) / Math.max(4, worldH);
      this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, Math.min(zx, zy)));
      this.camX = (b.minX + b.maxX) * 0.5;
      this.camY = (b.minY + b.maxY) * 0.5 - 0.15;
    }

    worldToScreen(wx, wy) {
      return {
        x: this.width * 0.5 + (wx - this.camX) * this.zoom,
        y: this.height * 0.5 - (wy - this.camY) * this.zoom
      };
    }

    screenToWorld(sx, sy) {
      return {
        x: this.camX + (sx - this.width * 0.5) / this.zoom,
        y: this.camY - (sy - this.height * 0.5) / this.zoom
      };
    }

    clampCamera(level) {
      if (!level || !level.bounds) return;
      const b = level.bounds;
      const pad = 6;
      this.camX = Math.max(b.minX - pad, Math.min(b.maxX + pad, this.camX));
      this.camY = Math.max(b.minY - pad, Math.min(b.maxY + pad, this.camY));
    }

    render(state) {
      const ctx = this.ctx;
      this.animTime = state.time || 0;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Graph Paper Blueprint Background
      this._drawGraphPaper(ctx, state.showGrid !== false);

      const level = state.level;
      if (!level) {
        ctx.restore();
        return;
      }

      // 2. Distant faint drafting horizon & subtle water backdrop
      this._drawTerrainAndWater(ctx, level, false);

      // 3. Construction Permitted Area Box (in edit mode)
      if (!state.isSimulating) {
        this._drawBuildBounds(ctx, level);
      }

      // 4. Optional Blueprint Guide Hint overlay (dashed blue engineering draft)
      if (state.showGuideHint && level.guide && !state.isSimulating) {
        this._drawGuideHint(ctx, level);
      }

      // 5. Bridge Members (from PhysicsEngine in sim mode, BridgeBuilder in edit mode)
      const nodes = state.nodes || [];
      const members = state.members || [];
      const nodeMap = new Map();
      nodes.forEach((n) => nodeMap.set(n.id, n));

      // Draw support members first, then road deck on top for crisp layering
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        if (m.material === "road") continue;
        this._drawMember(ctx, m, nodeMap, state);
      }
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        if (m.material !== "road") continue;
        this._drawMember(ctx, m, nodeMap, state);
      }

      // 6. Drag preview line when creating a connection
      if (!state.isSimulating && state.dragPreview) {
        this._drawDragPreview(ctx, state.dragPreview, state);
      }

      // 7. Hover snap reticle in edit mode
      if (!state.isSimulating && state.hoverWorld && !state.dragPreview && state.tool !== "pan") {
        this._drawHoverSnap(ctx, state.hoverWorld, level);
      }

      // 8. Nodes / Joints / Fixed Anchors
      for (let i = 0; i < nodes.length; i++) {
        this._drawNode(ctx, nodes[i], state, level);
      }

      // 9. Vehicles
      if (state.vehicles && state.vehicles.length) {
        for (let i = 0; i < state.vehicles.length; i++) {
          const v = state.vehicles[i];
          if (v.spawned) this._drawVehicle(ctx, v);
        }
      } else {
        // Show parked preview vehicle on the left bank during construction!
        const firstVeh = level.vehicles && level.vehicles[0];
        const spec = BC.VEHICLES[typeof firstVeh === "string" ? firstVeh : (firstVeh && firstVeh.type)] || BC.VEHICLES.smallCar;
        this._drawVehicle(ctx, {
          spec,
          x: level.leftBankX - 2.3,
          y: level.leftBankY + spec.wheelRadius,
          angle: 0,
          wheelSpin: 0,
          state: "preview"
        });
      }

      // 10. Foreground translucent water surface + foam + particles
      this._drawTerrainAndWater(ctx, level, true);
      if (state.particles && state.particles.length) {
        this._drawParticles(ctx, state.particles);
      }

      // 11. Stress / Force badges on selected or critical members
      if (state.isSimulating && state.showStressNumbers !== false) {
        this._drawStressLabels(ctx, members, nodeMap, state);
      }

      ctx.restore();
    }

    _drawGraphPaper(ctx, showGrid) {
      // Base blueprint paper color matching BrowserGames Hub theme
      ctx.fillStyle = "#f4f8fc";
      ctx.fillRect(0, 0, this.width, this.height);

      if (!showGrid) return;

      const step = this.zoom; // 1 meter minor grid
      if (step >= 8) {
        const startX = Math.floor(this.screenToWorld(0, 0).x);
        const endX = Math.ceil(this.screenToWorld(this.width, 0).x);
        const startY = Math.floor(this.screenToWorld(0, this.height).y);
        const endY = Math.ceil(this.screenToWorld(0, 0).y);

        // Minor 1m lines
        ctx.strokeStyle = "#d9e7f3";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let wx = startX; wx <= endX; wx++) {
          const sx = Math.round(this.worldToScreen(wx, 0).x) + 0.5;
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, this.height);
        }
        for (let wy = startY; wy <= endY; wy++) {
          const sy = Math.round(this.worldToScreen(0, wy).y) + 0.5;
          ctx.moveTo(0, sy);
          ctx.lineTo(this.width, sy);
        }
        ctx.stroke();

        // Major 5m drafting lines
        ctx.strokeStyle = "#bfd5e8";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let wx = Math.floor(startX / 5) * 5; wx <= endX; wx += 5) {
          const sx = Math.round(this.worldToScreen(wx, 0).x) + 0.5;
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx, this.height);
        }
        for (let wy = Math.floor(startY / 5) * 5; wy <= endY; wy += 5) {
          const sy = Math.round(this.worldToScreen(0, wy).y) + 0.5;
          ctx.moveTo(0, sy);
          ctx.lineTo(this.width, sy);
        }
        ctx.stroke();
      }
    }

    _drawTerrainAndWater(ctx, level, foregroundWaterOnly) {
      const lx = level.leftBankX;
      const ly = level.leftBankY;
      const rx = level.rightBankX;
      const ry = level.rightBankY;
      const floorY = level.canyonFloorY !== undefined ? level.canyonFloorY : -10;
      const waterY = Number.isFinite(level.waterLevel) ? level.waterLevel : null;

      if (foregroundWaterOnly) {
        if (waterY === null) return;
        const wl = this.worldToScreen(lx - 18, waterY);
        const wr = this.worldToScreen(rx + 18, waterY);
        const wb = this.worldToScreen(0, floorY - 8);
        const grad = ctx.createLinearGradient(0, wl.y, 0, Math.min(this.height, wb.y));
        grad.addColorStop(0, "rgba(14, 165, 233, 0.34)");
        grad.addColorStop(0.5, "rgba(2, 132, 199, 0.45)");
        grad.addColorStop(1, "rgba(3, 105, 161, 0.62)");
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(wl.x, this.height + 20);
        const waves = 34;
        for (let i = 0; i <= waves; i++) {
          const t = i / waves;
          const x = wl.x + (wr.x - wl.x) * t;
          const y = wl.y + Math.sin(t * Math.PI * 10 + this.animTime * 2.1) * Math.max(1.5, this.zoom * 0.06);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(wr.x, this.height + 20);
        ctx.closePath();
        ctx.fill();

        // Crisp foam crest line
        ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= waves; i++) {
          const t = i / waves;
          const x = wl.x + (wr.x - wl.x) * t;
          const y = wl.y + Math.sin(t * Math.PI * 10 + this.animTime * 2.1) * Math.max(1.5, this.zoom * 0.06);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        return;
      }

      // Draw Canyon/Valley Floor Strata
      const envSoil = level.env === "canyon" ? "#a16247" : level.env === "valley" ? "#658c55" : "#8b7355";
      const envDeep = level.env === "canyon" ? "#783f2a" : level.env === "valley" ? "#4b6b41" : "#66523a";
      const envGrass = level.env === "canyon" ? "#b45309" : "#2e8b57";

      const leftEdge = this.screenToWorld(-60, 0).x;
      const rightEdge = this.screenToWorld(this.width + 60, 0).x;
      const bottomY = this.screenToWorld(0, this.height + 60).y;

      // Ground bed between cliffs
      const bedL = this.worldToScreen(leftEdge, floorY);
      const bedR = this.worldToScreen(rightEdge, floorY);
      const bedB = this.worldToScreen(0, bottomY);
      ctx.fillStyle = envDeep;
      ctx.fillRect(bedL.x, bedL.y, bedR.x - bedL.x, Math.max(0, bedB.y - bedL.y));

      // Draw Left Land Platform
      this._drawBank(ctx, leftEdge, lx, ly, bottomY, true, envSoil, envDeep, envGrass);
      // Draw Right Land Platform
      this._drawBank(ctx, rx, rightEdge, ry, bottomY, false, envSoil, envDeep, envGrass);

      // Mid-river / canyon rock obstacles
      if (Array.isArray(level.obstacles)) {
        level.obstacles.forEach((obs) => {
          if (obs.type !== "rock") return;
          const tl = this.worldToScreen(obs.x - obs.w * 0.5, obs.topY);
          const tr = this.worldToScreen(obs.x + obs.w * 0.5, obs.topY);
          const bl = this.worldToScreen(obs.x - obs.w * 0.72, obs.bottomY - 4);
          const br = this.worldToScreen(obs.x + obs.w * 0.72, obs.bottomY - 4);

          ctx.fillStyle = "#64748b";
          ctx.strokeStyle = "#1d2b53";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(bl.x, bl.y);
          ctx.lineTo(tl.x, tl.y + 4);
          ctx.lineTo(tl.x + 6, tl.y);
          ctx.lineTo(tr.x - 6, tr.y);
          ctx.lineTo(tr.x, tr.y + 4);
          ctx.lineTo(br.x, br.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Engineering concrete cap pad
          ctx.fillStyle = "#94a3b8";
          ctx.fillRect(tl.x + 2, tl.y, Math.max(4, tr.x - tl.x - 4), Math.max(4, this.zoom * 0.22));
        });
      }

      // Draw suspension anchor tower silhouettes for overhead anchors
      if (Array.isArray(level.anchors)) {
        level.anchors.forEach((a) => {
          if (a.type !== BC.NODE_TYPES.SUSPENSION) return;
          const sp = this.worldToScreen(a.x, a.y);
          const top = this.worldToScreen(a.x, a.y + 1.0);
          ctx.save();
          ctx.strokeStyle = "#1d2b53";
          ctx.fillStyle = "#cbd5e1";
          ctx.lineWidth = 2;
          // Small drafting skyhook bracket
          ctx.beginPath();
          ctx.moveTo(sp.x - 10, sp.y - 12);
          ctx.lineTo(sp.x + 10, sp.y - 12);
          ctx.lineTo(sp.x, sp.y + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y - 12);
          ctx.lineTo(top.x, Math.max(0, top.y - 100));
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = "rgba(29,43,83,0.35)";
          ctx.stroke();
          ctx.restore();
        });
      }

      // Draw Start / Destination Flags
      this._drawFlag(ctx, lx - 1.1, ly, "START", "#2563eb");
      this._drawFlag(ctx, rx + 2.4, ry, "FINISH", "#16a34a");
    }

    _drawBank(ctx, x1, x2, topY, bottomY, isLeft, soilColor, deepColor, grassColor) {
      const pTopL = this.worldToScreen(x1, topY);
      const pTopR = this.worldToScreen(x2, topY);
      const slopeOut = isLeft ? -0.9 : 0.9;
      const pBotEdge = this.worldToScreen((isLeft ? x2 : x1) + slopeOut, bottomY);
      const pBotOuter = this.worldToScreen(isLeft ? x1 : x2, bottomY);

      // Soil polygon
      ctx.fillStyle = soilColor;
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y);
      ctx.lineTo(pTopR.x, pTopR.y);
      if (isLeft) {
        ctx.lineTo(pBotEdge.x, pBotEdge.y);
        ctx.lineTo(pBotOuter.x, pBotOuter.y);
      } else {
        ctx.lineTo(pBotOuter.x, pBotOuter.y);
        ctx.lineTo(pBotEdge.x, pBotEdge.y);
      }
      ctx.closePath();
      ctx.fill();

      // Deeper bedrock band
      const bandTop = this.worldToScreen(0, topY - 2.2).y;
      ctx.save();
      ctx.clip();
      ctx.fillStyle = deepColor;
      ctx.fillRect(Math.min(pTopL.x, pBotEdge.x) - 10, bandTop, Math.abs(pTopR.x - pTopL.x) + Math.abs(slopeOut * this.zoom) + 30, this.height + 40);
      // Blueprint cross-hatch engineering lines on cliffs
      ctx.strokeStyle = "rgba(29, 43, 83, 0.14)";
      ctx.lineWidth = 1.2;
      for (let hx = Math.min(pTopL.x, pBotEdge.x) - 200; hx < Math.max(pTopR.x, pBotEdge.x) + 200; hx += 18) {
        ctx.beginPath();
        ctx.moveTo(hx, pTopL.y);
        ctx.lineTo(hx + 60, pTopL.y + 320);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp cliff outline
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(pTopL.x, pTopL.y);
        ctx.lineTo(pTopR.x, pTopR.y);
        ctx.lineTo(pBotEdge.x, pBotEdge.y);
      } else {
        ctx.moveTo(pBotEdge.x, pBotEdge.y);
        ctx.lineTo(pTopL.x, pTopL.y);
        ctx.lineTo(pTopR.x, pTopR.y);
      }
      ctx.stroke();

      // Grass / topsoil trim
      const grassH = Math.max(5, this.zoom * 0.22);
      ctx.fillStyle = grassColor;
      ctx.fillRect(pTopL.x, pTopL.y, Math.max(0, pTopR.x - pTopL.x), grassH);

      // Asphalt approach road strip
      const roadH = Math.max(4, this.zoom * 0.15);
      ctx.fillStyle = "#334155";
      ctx.fillRect(pTopL.x, pTopL.y - roadH * 0.55, Math.max(0, pTopR.x - pTopL.x), roadH);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(pTopL.x, pTopL.y - roadH * 0.05);
      ctx.lineTo(pTopR.x, pTopR.y - roadH * 0.05);
      ctx.stroke();
      ctx.setLineDash([]);

      // Concrete abutment block at edge
      const abW = Math.max(8, this.zoom * 0.55);
      const abH = Math.max(18, this.zoom * 1.1);
      ctx.fillStyle = "#cbd5e1";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      const abX = isLeft ? pTopR.x - abW * 0.72 : pTopL.x - abW * 0.28;
      ctx.fillRect(abX, pTopR.y - 2, abW, abH);
      ctx.strokeRect(abX, pTopR.y - 2, abW, abH);
    }

    _drawFlag(ctx, wx, wy, label, color) {
      const p = this.worldToScreen(wx, wy);
      const poleH = Math.max(26, this.zoom * 1.15);
      ctx.save();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - poleH);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - poleH);
      ctx.lineTo(p.x + 28, p.y - poleH + 7);
      ctx.lineTo(p.x, p.y - poleH + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (this.zoom >= 24) {
        ctx.font = "800 9px 'Trebuchet MS', system-ui, sans-serif";
        ctx.fillStyle = "#1d2b53";
        ctx.textAlign = "center";
        ctx.fillText(label, p.x + 12, p.y - poleH - 5);
      }
      ctx.restore();
    }

    _drawBuildBounds(ctx, level) {
      if (!level.bounds) return;
      const b = level.bounds;
      const tl = this.worldToScreen(b.minX, b.maxY);
      const br = this.worldToScreen(b.maxX, b.minY);
      ctx.save();
      ctx.strokeStyle = "rgba(35, 104, 201, 0.34)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      ctx.restore();
    }

    _drawGuideHint(ctx, level) {
      const guide = level.guide;
      if (!guide || !guide.members) return;
      const nodeMap = new Map();
      level.anchors.forEach((a) => nodeMap.set(a.id, a));
      guide.nodes.forEach((n) => nodeMap.set(n.id, n));

      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.lineCap = "round";
      guide.members.forEach((m) => {
        const na = nodeMap.get(m.a);
        const nb = nodeMap.get(m.b);
        if (!na || !nb) return;
        const pa = this.worldToScreen(na.x, na.y);
        const pb = this.worldToScreen(nb.x, nb.y);
        ctx.strokeStyle = m.material === "road"
          ? "rgba(35, 104, 201, 0.52)"
          : m.material === "steel"
          ? "rgba(30, 41, 59, 0.38)"
          : m.material === "concrete"
          ? "rgba(71, 85, 105, 0.45)"
          : m.material === "cable" || m.material === "rope"
          ? "rgba(180, 120, 40, 0.45)"
          : "rgba(194, 125, 56, 0.45)";
        ctx.lineWidth = m.material === "road" ? Math.max(4, this.zoom * 0.14) : Math.max(2.5, this.zoom * 0.08);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      guide.nodes.forEach((n) => {
        const p = this.worldToScreen(n.x, n.y);
        ctx.fillStyle = "rgba(35, 104, 201, 0.18)";
        ctx.strokeStyle = "rgba(35, 104, 201, 0.5)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(3, this.zoom * 0.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }

    _drawMember(ctx, m, nodeMap, state) {
      const na = nodeMap.get(m.a);
      const nb = nodeMap.get(m.b);
      if (!na || !nb) return;

      const pa = this.worldToScreen(na.x, na.y);
      const pb = this.worldToScreen(nb.x, nb.y);
      const mat = BC.MATERIALS[m.material] || BC.MATERIALS.wood;
      const isSelected = state.selectedMemberId === m.id;
      const isHovered = state.hoveredMemberId === m.id;
      const isBroken = Boolean(m.broken);

      let pxThickness = Math.max(3, mat.thickness * this.zoom);
      if (m.material === "cable" || m.material === "rope") {
        pxThickness = Math.max(2.2, mat.thickness * this.zoom);
      }

      ctx.save();
      ctx.lineCap = "round";

      // Broken member renders as snapped two halves in red!
      if (isBroken) {
        const mx = (pa.x + pb.x) * 0.5;
        const my = (pa.y + pb.y) * 0.5;
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = Math.max(2.5, pxThickness * 0.8);
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(mx - 4, my + 8);
        ctx.moveTo(pb.x, pb.y);
        ctx.lineTo(mx + 4, my + 8);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Determine stroke color (stress-colored in sim mode, material color in edit mode)
      let mainColor = mat.color;
      let outlineColor = mat.colorAccent;
      const showStress = state.isSimulating || state.hasLastSimResults;

      if (showStress && Number.isFinite(m.stressRatio)) {
        mainColor = BC.getStressColor(m.stressRatio, false);
        outlineColor = "#1d2b53";
      }

      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? "#e4572e" : "rgba(35, 104, 201, 0.55)";
        ctx.lineWidth = pxThickness + 7;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }

      // Slack cable / rope visual catenary curve!
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const curLen = Math.sqrt(dx * dx + dy * dy);
      const isSlack = mat.tensionOnly && m.L0 && curLen < m.L0 * 0.992;

      if (isSlack) {
        const sagPx = Math.min(36, Math.sqrt(Math.max(0, m.L0 * m.L0 - curLen * curLen)) * this.zoom * 0.45);
        const mx = (pa.x + pb.x) * 0.5;
        const my = (pa.y + pb.y) * 0.5 + sagPx;
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = pxThickness + 1.5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = pxThickness;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Reinforced road undercarriage bar
      if (m.material === "road" && m.reinforcedBy) {
        const rColor = m.reinforcedBy === "concrete" ? "#64748b" : "#1e293b";
        ctx.strokeStyle = rColor;
        ctx.lineWidth = pxThickness + 4;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y + 3.5);
        ctx.lineTo(pb.x, pb.y + 3.5);
        ctx.stroke();
      }

      // Outer ink outline (signature crisp engineering look)
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = pxThickness + 2.4;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();

      // Main fill
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = pxThickness;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();

      // Road top asphalt surface & dashed stripe
      if (m.material === "road") {
        ctx.strokeStyle = showStress ? mainColor : "#334155";
        ctx.lineWidth = Math.max(2.5, pxThickness * 0.45);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y - pxThickness * 0.25);
        ctx.lineTo(pb.x, pb.y - pxThickness * 0.25);
        ctx.stroke();
      }

      // Steel beam flange highlight
      if (m.material === "steel" && !showStress) {
        ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
        ctx.lineWidth = Math.max(1.2, pxThickness * 0.25);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }

      // Rope subtle dashed braid
      if (m.material === "rope") {
        ctx.strokeStyle = "rgba(255, 248, 220, 0.65)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Unsupported member warning indicator during edit mode
      if (!state.isSimulating && state.unsupportedMembers && state.unsupportedMembers.has(m.id)) {
        ctx.strokeStyle = "rgba(220, 38, 38, 0.7)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }

    _drawNode(ctx, n, state) {
      const p = this.worldToScreen(n.x, n.y);
      const isSelected = state.selectedNodeId === n.id;
      const isHovered = state.hoveredNodeId === n.id;
      const baseR = n.fixed ? Math.max(7, this.zoom * 0.22) : Math.max(5.2, this.zoom * 0.15);

      ctx.save();
      if (isSelected || isHovered) {
        ctx.fillStyle = isSelected ? "rgba(228, 87, 46, 0.28)" : "rgba(35, 104, 201, 0.24)";
        ctx.beginPath();
        ctx.arc(p.x, p.y, baseR + 7, 0, Math.PI * 2);
        ctx.fill();
      }

      if (n.fixed) {
        // Distinct bolted steel anchor plate for fixed anchors / endpoints
        ctx.fillStyle = n.isStart ? "#2563eb" : n.isEnd ? "#16a34a" : n.type === BC.NODE_TYPES.SUSPENSION ? "#f59e0b" : "#c8431e";
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2.4;
        if (n.isStart || n.isEnd) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, baseR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(p.x, p.y, baseR * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const s = baseR * 1.1;
          ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
          ctx.strokeRect(p.x - s, p.y - s, s * 2, s * 2);
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(p.x, p.y, baseR * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = n.type === BC.NODE_TYPES.ROAD ? "#ffffff" : "#e0f2fe";
        ctx.strokeStyle = isSelected ? "#e4572e" : "#1d2b53";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, baseR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner pin hole
        ctx.fillStyle = "#1d2b53";
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.8, baseR * 0.34), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDragPreview(ctx, preview, state) {
      const pa = this.worldToScreen(preview.fromX, preview.fromY);
      const pb = this.worldToScreen(preview.toX, preview.toY);
      const len = Math.sqrt(Math.pow(preview.toX - preview.fromX, 2) + Math.pow(preview.toY - preview.fromY, 2));
      const tooLong = len > BC.MAX_MEMBER_LENGTH;
      const mat = BC.MATERIALS[state.selectedMaterial] || BC.MATERIALS.wood;
      const estCost = BC.computeMemberCost(state.selectedMaterial, len, null);

      ctx.save();
      ctx.strokeStyle = tooLong ? "#dc2626" : preview.valid === false ? "#dc2626" : mat.color;
      ctx.lineWidth = Math.max(3, mat.thickness * this.zoom * 0.9);
      ctx.setLineDash([7, 5]);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target snap circle
      ctx.fillStyle = tooLong ? "rgba(220,38,38,0.22)" : "rgba(35,104,201,0.22)";
      ctx.strokeStyle = tooLong ? "#dc2626" : "#2563eb";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pb.x, pb.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blueprint dimension & cost tag
      if (len >= 0.4) {
        const mx = (pa.x + pb.x) * 0.5;
        const my = (pa.y + pb.y) * 0.5 - 16;
        const text = tooLong
          ? `${len.toFixed(1)}m (MAX ${BC.MAX_MEMBER_LENGTH}m)`
          : `${len.toFixed(1)}m • ${estCost} Cr`;
        ctx.font = "700 11px 'Trebuchet MS', system-ui, sans-serif";
        const tw = ctx.measureText(text).width + 12;
        ctx.fillStyle = tooLong ? "#fee2e2" : "rgba(255,255,255,0.95)";
        ctx.strokeStyle = tooLong ? "#dc2626" : "#1d2b53";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, my - 10, tw, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = tooLong ? "#991b1b" : "#1d2b53";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, mx, my);
      }
      ctx.restore();
    }

    _drawHoverSnap(ctx, hoverWorld) {
      const p = this.worldToScreen(hoverWorld.x, hoverWorld.y);
      ctx.save();
      ctx.strokeStyle = "rgba(35, 104, 201, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    _drawVehicle(ctx, v) {
      const spec = v.spec;
      const p = this.worldToScreen(v.x, v.y);
      const z = this.zoom;
      const wb = spec.wheelbase * z;
      const L = spec.bodyLength * z;
      const H = spec.bodyHeight * z;
      const r = Math.max(4, spec.wheelRadius * z);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-v.angle);
      if (v.state === "preview") ctx.globalAlpha = 0.88;

      // Shadow under chassis
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.fillRect(-L * 0.45, -r * 0.1, L * 0.9, r * 0.4);

      const bodyY = -r * 0.45;
      ctx.lineWidth = Math.max(1.5, z * 0.055);
      ctx.strokeStyle = "#1d2b53";

      if (spec.id === "motorcycle") {
        // Sleek frame & rider silhouette
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(-L * 0.38, bodyY - H * 0.42, L * 0.72, H * 0.28, 4);
        ctx.fill();
        ctx.stroke();
        // Rider torso & helmet
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.roundRect(-L * 0.12, bodyY - H * 0.78, L * 0.28, H * 0.42, 5);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(L * 0.08, bodyY - H * 0.92, Math.max(3, H * 0.18), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (spec.id === "bus") {
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(-L * 0.5, bodyY - H * 0.88, L, H * 0.86, 6);
        ctx.fill();
        ctx.stroke();
        // Windows row
        ctx.fillStyle = "#bae6fd";
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(-L * 0.43 + i * (L * 0.21), bodyY - H * 0.74, L * 0.17, H * 0.34);
          ctx.strokeRect(-L * 0.43 + i * (L * 0.21), bodyY - H * 0.74, L * 0.17, H * 0.34);
        }
        // Stripe
        ctx.fillStyle = "#facc15";
        ctx.fillRect(-L * 0.49, bodyY - H * 0.28, L * 0.98, H * 0.12);
      } else if (spec.id === "van") {
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(-L * 0.5, bodyY - H * 0.84, L * 0.92, H * 0.82, 5);
        ctx.lineTo(L * 0.5, bodyY - H * 0.44);
        ctx.lineTo(L * 0.5, bodyY - 2);
        ctx.lineTo(-L * 0.5, bodyY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(L * 0.18, bodyY - H * 0.72, L * 0.22, H * 0.32);
        ctx.strokeRect(L * 0.18, bodyY - H * 0.72, L * 0.22, H * 0.32);
      } else if (spec.id === "lightTruck" || spec.id === "heavyTruck") {
        // Cargo bed / trailer
        ctx.fillStyle = spec.id === "heavyTruck" ? "#e2e8f0" : "#fed7aa";
        ctx.fillRect(-L * 0.5, bodyY - H * 0.9, L * 0.64, H * 0.68);
        ctx.strokeRect(-L * 0.5, bodyY - H * 0.9, L * 0.64, H * 0.68);
        // Flatbed chassis
        ctx.fillStyle = "#334155";
        ctx.fillRect(-L * 0.5, bodyY - H * 0.22, L, H * 0.18);
        // Cab
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(L * 0.16, bodyY - H * 0.78, L * 0.34, H * 0.72, [4, 7, 2, 2]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(L * 0.26, bodyY - H * 0.68, L * 0.2, H * 0.28);
        ctx.strokeRect(L * 0.26, bodyY - H * 0.68, L * 0.2, H * 0.28);
      } else if (spec.id === "construction") {
        // Heavy yellow dump/mixer rig
        ctx.fillStyle = "#475569";
        ctx.fillRect(-L * 0.5, bodyY - H * 0.24, L, H * 0.2);
        // Slanted dump bed
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.moveTo(-L * 0.5, bodyY - H * 0.88);
        ctx.lineTo(L * 0.1, bodyY - H * 0.72);
        ctx.lineTo(L * 0.14, bodyY - H * 0.24);
        ctx.lineTo(-L * 0.44, bodyY - H * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Cab
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(L * 0.16, bodyY - H * 0.82, L * 0.34, H * 0.76, [3, 6, 2, 2]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(L * 0.24, bodyY - H * 0.72, L * 0.22, H * 0.28);
        ctx.strokeRect(L * 0.24, bodyY - H * 0.72, L * 0.22, H * 0.28);
        // Warning beacon
        ctx.fillStyle = "#ea580c";
        ctx.beginPath();
        ctx.arc(L * 0.32, bodyY - H * 0.86, Math.max(2, H * 0.08), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Small Car / Family Car
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.roundRect(-L * 0.5, bodyY - H * 0.5, L, H * 0.48, [6, 8, 3, 3]);
        ctx.fill();
        ctx.stroke();
        // Cabin roof
        ctx.beginPath();
        ctx.moveTo(-L * 0.34, bodyY - H * 0.48);
        ctx.lineTo(-L * 0.2, bodyY - H * 0.92);
        ctx.lineTo(L * 0.18, bodyY - H * 0.92);
        ctx.lineTo(L * 0.34, bodyY - H * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Glass
        ctx.fillStyle = "#bae6fd";
        ctx.beginPath();
        ctx.moveTo(-L * 0.26, bodyY - H * 0.5);
        ctx.lineTo(-L * 0.16, bodyY - H * 0.82);
        ctx.lineTo(L * 0.14, bodyY - H * 0.82);
        ctx.lineTo(L * 0.26, bodyY - H * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Headlight
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(L * 0.46, bodyY - H * 0.35, 3, Math.max(3, H * 0.15));

      // Draw rear and front wheels
      const wheelOffsets = [-wb * 0.5, wb * 0.5];
      wheelOffsets.forEach((wx) => {
        ctx.save();
        ctx.translate(wx, 0);
        ctx.rotate(-v.wheelSpin);
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
        ctx.fill();
        // Spokes
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, 0);
        ctx.lineTo(r * 0.45, 0);
        ctx.moveTo(0, -r * 0.45);
        ctx.lineTo(0, r * 0.45);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      ctx.save();
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const s = this.worldToScreen(pt.x, pt.y);
        const alpha = Math.max(0, Math.min(1, pt.life / Math.max(0.1, pt.maxLife)));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        const rad = Math.max(2, pt.size * this.zoom);
        if (pt.kind === "splash") {
          ctx.beginPath();
          ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(s.x - rad, s.y - rad * 0.6, rad * 2, rad * 1.2);
        }
      }
      ctx.restore();
    }

    _drawStressLabels(ctx, members, nodeMap, state) {
      ctx.save();
      ctx.font = "800 10px 'Trebuchet MS', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        const show = m.id === state.selectedMemberId || m.id === state.hoveredMemberId || m.stressRatio >= 0.72;
        if (!show) continue;
        const na = nodeMap.get(m.a);
        const nb = nodeMap.get(m.b);
        if (!na || !nb) continue;
        const pa = this.worldToScreen(na.x, na.y);
        const pb = this.worldToScreen(nb.x, nb.y);
        const mx = (pa.x + pb.x) * 0.5;
        const my = (pa.y + pb.y) * 0.5 - 12;

        const pct = Math.min(999, Math.round(m.stressRatio * 100));
        const mode = m.forceKN >= 0 ? "T" : "C";
        const label = m.broken ? "FAIL" : `${pct}% ${mode}`;
        const tw = ctx.measureText(label).width + 8;
        ctx.fillStyle = m.broken ? "#fee2e2" : "rgba(255,255,255,0.92)";
        ctx.strokeStyle = BC.getStressColor(m.stressRatio, m.broken);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, my - 8, tw, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = m.broken ? "#991b1b" : "#1d2b53";
        ctx.fillText(label, mx, my);
      }
      ctx.restore();
    }
  }

  BC.BridgeRenderer = BridgeRenderer;
})(window);
