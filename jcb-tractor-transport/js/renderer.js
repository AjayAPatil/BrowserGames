/* ============================================================================
   JCB Tractor Transport — Rich 2.5D Top-Down Canvas Renderer
   Zero dependencies · DPR-scaled · Smooth multi-mode camera · Minimap
   ============================================================================ */
(function (root) {
  "use strict";

  const P = root.JCBPhysics;

  class JCBRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.width = 960;
      this.height = 540;
      this.dpr = 1;
      this.quality = "high"; // "low" | "medium" | "high"
      this.cam = { x: 480, y: 800, zoom: 1.0, angle: 0, initialized: false };
      this.particles = [];
      this.clouds = [];
      for (let i = 0; i < 7; i++) {
        this.clouds.push({
          x: Math.random() * 4000,
          y: Math.random() * 2600,
          rx: 130 + Math.random() * 140,
          ry: 70 + Math.random() * 80,
          speed: 14 + Math.random() * 18
        });
      }
      this.resize();
    }

    setQuality(q) {
      this.quality = q === "low" || q === "medium" ? q : "high";
      this.resize();
    }

    getMaxParticles() {
      return this.quality === "low" ? 60 : this.quality === "medium" ? 130 : 240;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(300, Math.round(rect.width || window.innerWidth));
      this.height = Math.max(240, Math.round(rect.height || window.innerHeight));
      const dprCap = this.quality === "low" ? 1 : this.quality === "medium" ? 1.5 : 2;
      this.dpr = Math.min(dprCap, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    resetCamera(x, y) {
      this.cam.x = x;
      this.cam.y = y;
      this.cam.angle = 0;
      this.cam.zoom = 1.0;
      this.cam.initialized = true;
      this.particles.length = 0;
    }

    spawnDust(x, y, vx, vy, color, size) {
      if (this.particles.length >= this.getMaxParticles()) return;
      this.particles.push({
        kind: "dust",
        x, y,
        vx: vx + (Math.random() - 0.5) * 18,
        vy: vy + (Math.random() - 0.5) * 18,
        r: size || (4 + Math.random() * 5),
        grow: 12,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1.0,
        color: color || "rgba(186,152,108,0.52)"
      });
    }

    spawnSoil(x, y, tx, ty, count) {
      const cap = this.getMaxParticles() + 20;
      const n = this.quality === "low" ? Math.max(1, Math.floor((count || 4) * 0.5)) : (count || 4);
      for (let i = 0; i < n; i++) {
        if (this.particles.length >= cap) break;
        const dx = (tx - x) + (Math.random() - 0.5) * 24;
        const dy = (ty - y) + (Math.random() - 0.5) * 24;
        const dur = 0.34 + Math.random() * 0.2;
        this.particles.push({
          kind: "soil",
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 12,
          vx: dx / dur,
          vy: dy / dur,
          r: 3 + Math.random() * 4.2,
          life: dur,
          maxLife: dur,
          color: Math.random() > 0.45 ? "#8b572d" : "#b47b47"
        });
      }
    }

    spawnExhaust(x, y) {
      if (this.particles.length >= this.getMaxParticles()) return;
      this.particles.push({
        kind: "dust",
        x, y,
        vx: -8 + (Math.random() - 0.5) * 12,
        vy: -14 + (Math.random() - 0.5) * 10,
        r: 3.5,
        grow: 10,
        life: 0.5,
        maxLife: 0.5,
        color: "rgba(95, 102, 112, 0.34)"
      });
    }

    updateParticles(dt) {
      let i = this.particles.length;
      while (i > 0) {
        i--;
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          // O(1) swap-remove avoids array shifting GC spikes
          const last = this.particles.pop();
          if (i < this.particles.length) this.particles[i] = last;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "dust") p.r += (p.grow || 8) * dt;
      }
      if (this.quality !== "low") {
        for (let c = 0; c < this.clouds.length; c++) {
          this.clouds[c].x += this.clouds[c].speed * dt;
          if (this.clouds[c].x > 4600) this.clouds[c].x = -300;
        }
      }
    }

    updateCamera(state, dt) {
      const { rig, jcb, level, stage, cameraMode } = state;
      const isMobile = this.width < 640;
      let tx, ty, tz, tAngle = 0;

      if (stage === "excavate") {
        // Frame JCB, soil piles, and tractor trolley comfortably together
        tx = (jcb.x + rig.trolleyCX) * 0.5 - 32;
        ty = (jcb.y + rig.trolleyCY) * 0.5 - 6;
        tz = isMobile ? Math.min(0.86, this.width / 460) : Math.min(1.16, this.width / 820);
      } else if (stage === "unload") {
        tx = (rig.trolleyCX + level.targetSite.pitX) * 0.5;
        ty = (rig.trolleyCY + level.targetSite.pitY) * 0.5;
        tz = isMobile ? 0.72 : 0.96;
      } else {
        const speedNorm = Math.min(1, Math.abs(rig.speed) / 225);
        // Midpoint keeps BOTH tractor and trolley nicely visible in third-person
        const midX = (rig.tractorCX * 0.56 + rig.trolleyCX * 0.44);
        const midY = (rig.tractorCY * 0.56 + rig.trolleyCY * 0.44);

        if (cameraMode === "overhead") {
          tx = midX + Math.cos(rig.tAngle) * (rig.reversing ? -30 : 35);
          ty = midY + Math.sin(rig.tAngle) * (rig.reversing ? -30 : 35);
          tz = isMobile ? 0.40 : 0.50;
        } else if (cameraMode === "first_person") {
          // Hood / cab view looking directly ahead along tractor nose
          tx = rig.tx + Math.cos(rig.tAngle) * 140;
          ty = rig.ty + Math.sin(rig.tAngle) * 140;
          tz = isMobile ? 1.12 : 1.38;
          tAngle = -P.normalizeAngle(rig.tAngle + Math.PI / 2);
        } else if (cameraMode === "chase") {
          const lookDist = rig.reversing ? -70 : 62 + speedNorm * 58;
          tx = midX + Math.cos(rig.tAngle) * lookDist;
          ty = midY + Math.sin(rig.tAngle) * lookDist;
          tz = isMobile ? 0.76 - speedNorm * 0.08 : 0.94 - speedNorm * 0.10;
          tAngle = -P.normalizeAngle(rig.tAngle + Math.PI / 2) * 0.42;
        } else {
          // Default "follow": smooth third-person framing both tractor & trolley, adjusts while reversing
          const lookDist = rig.reversing ? -74 : 58 + speedNorm * 62;
          tx = midX + Math.cos(rig.tAngle) * lookDist;
          ty = midY + Math.sin(rig.tAngle) * lookDist;
          tz = rig.reversing
            ? (isMobile ? 0.58 : 0.76)
            : (isMobile ? 0.64 - speedNorm * 0.08 : 0.84 - speedNorm * 0.12);
        }
      }

      if (!this.cam.initialized) {
        this.cam.x = tx;
        this.cam.y = ty;
        this.cam.zoom = tz;
        this.cam.angle = tAngle;
        this.cam.initialized = true;
      } else {
        const k = Math.min(1, dt * 4.5);
        this.cam.x += (tx - this.cam.x) * k;
        this.cam.y += (ty - this.cam.y) * k;
        this.cam.zoom += (tz - this.cam.zoom) * Math.min(1, dt * 3.0);
        const aDiff = P.normalizeAngle(tAngle - this.cam.angle);
        this.cam.angle = P.normalizeAngle(this.cam.angle + aDiff * Math.min(1, dt * 3.2));
      }
    }

    render(state, dt) {
      const ctx = this.ctx;
      const { level, rig, jcb, traffic, convoy, signals, stage, guideEnabled, showMinimap, timeSec } = state;

      this.updateParticles(dt);
      this.updateCamera(state, dt);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Background sky/terrain base
      ctx.fillStyle = level.env.ground;
      ctx.fillRect(0, 0, this.width, this.height);

      // Camera transform
      ctx.save();
      ctx.translate(this.width * 0.5, this.height * 0.5);
      ctx.rotate(this.cam.angle);
      ctx.scale(this.cam.zoom, this.cam.zoom);
      ctx.translate(-this.cam.x, -this.cam.y);

      const viewHalfW = (this.width / this.cam.zoom) * 0.78 + 200;
      const viewHalfH = (this.height / this.cam.zoom) * 0.78 + 200;
      const cullMinX = this.cam.x - viewHalfW;
      const cullMaxX = this.cam.x + viewHalfW;
      const cullMinY = this.cam.y - viewHalfH;
      const cullMaxY = this.cam.y + viewHalfH;

      // 1. Subtle graph-paper / terrain grid overlay (consistent with BrowserGames identity!)
      this.drawTerrainGrid(ctx, level, cullMinX, cullMinY, cullMaxX, cullMaxY);

      // 2. Roads, intersections, shoulders, markings
      this.drawRoadsAndIntersections(ctx, level, signals);

      // 3. Digging yard & Target filling pit
      this.drawDigSite(ctx, level.digSite, level.env, stage === "excavate" || stage === "return_to_dig", state.zoneAlign, timeSec);
      this.drawTargetSite(ctx, level.targetSite, level.env, state.targetFillRatio, stage === "drive_to_site" || stage === "unload", state.zoneAlign, timeSec);

      // 4. Route guide arrows (evenly spaced along route polyline)
      if (guideEnabled && (stage === "drive_to_site" || stage === "return_to_dig")) {
        const isRet = stage === "return_to_dig";
        this.drawGuideArrows(
          ctx,
          isRet ? level.returnPts : level.routePts,
          isRet ? level.returnCumLen : level.cumLen,
          isRet ? "#0284c7" : "#f59e0b",
          timeSec
        );
      }

      // 5. Off-road decorative props, barriers, equipment & road signs (culled)
      this.drawProps(ctx, level.props, level.env, cullMinX, cullMinY, cullMaxX, cullMaxY);
      this.drawBarriersAndEquipment(ctx, level.barriers, cullMinX, cullMinY, cullMaxX, cullMaxY);
      this.drawRoadSigns(ctx, level.signs, cullMinX, cullMinY, cullMaxX, cullMaxY);

      // 6. Pedestrians
      for (let i = 0; i < traffic.pedestrians.length; i++) {
        const ped = traffic.pedestrians[i];
        if (ped.x < cullMinX || ped.x > cullMaxX || ped.y < cullMinY || ped.y > cullMaxY) continue;
        this.drawPedestrian(ctx, ped);
      }

      // 7. Traffic vehicles (culled)
      for (let i = 0; i < traffic.vehicles.length; i++) {
        const v = traffic.vehicles[i];
        if (v.x < cullMinX || v.x > cullMaxX || v.y < cullMinY || v.y > cullMaxY) continue;
        this.drawTrafficVehicle(ctx, v, level.weather.headlights, level.env);
      }

      // 8. NPC Tractor Convoy
      for (let i = 0; i < convoy.length; i++) {
        const npc = convoy[i];
        if (npc.x < cullMinX - 100 || npc.x > cullMaxX + 100 || npc.y < cullMinY - 100 || npc.y > cullMaxY + 100) continue;
        this.drawConvoyTractor(ctx, npc, level.weather.headlights, level.env);
      }

      // 9. Player articulated Tractor + Trolley
      this.drawPlayerRig(ctx, rig, level.weather.headlights, level.env, state.zoneAlign);

      // 10. JCB Excavator at digging site
      this.drawJcb(ctx, jcb, level.env, stage === "excavate", state.jcbHint, timeSec);

      // 11. Particles (dust, exhaust, soil falling)
      this.drawParticles(ctx);

      // 12. Traffic signal poles & live countdown badges
      this.drawTrafficSignals(ctx, signals, level.weather.headlights);

      // 13. Cloud shadows (skip on low graphics for mobile FPS)
      if (this.quality !== "low" && level.weather.clouds > 0.1) {
        ctx.fillStyle = `rgba(30, 45, 65, ${0.06 + level.weather.clouds * 0.08})`;
        for (let i = 0; i < this.clouds.length; i++) {
          const c = this.clouds[i];
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, c.rx, c.ry, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore(); // end camera transform

      // First-person cab windshield frame overlay
      if (state.cameraMode === "first_person" && (stage === "drive_to_site" || stage === "return_to_dig")) {
        this.drawFirstPersonCabFrame(ctx, rig);
      }

      // Weather lighting tint (Golden evening / Cloudy sky)
      if (level.weather.overlay) {
        ctx.fillStyle = level.weather.overlay;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      // Off-screen directional target compass arrow
      if (stage === "drive_to_site" || stage === "return_to_dig") {
        const goal = stage === "return_to_dig"
          ? { x: level.digSite.bayX, y: level.digSite.bayY, label: "DIG SITE", color: "#0284c7" }
          : { x: level.targetSite.bayX, y: level.targetSite.bayY, label: "UNLOAD", color: "#16a34a" };
        this.drawOffscreenIndicator(ctx, goal);
      }

      // Mini-map (compact, never overlaps mobile controls)
      if (showMinimap && this.width >= 320) {
        this.drawMinimap(ctx, state);
      }

      ctx.restore();
    }

    drawTerrainGrid(ctx, level, minX, minY, maxX, maxY) {
      const env = level.env;
      const step = 120;
      const sx = Math.max(0, Math.floor(minX / step) * step);
      const sy = Math.max(0, Math.floor(minY / step) * step);
      const ex = Math.min(level.worldW, maxX + step);
      const ey = Math.min(level.worldH, maxY + step);

      // Subtle checkerboard patches for sense of motion/speed
      ctx.fillStyle = env.groundAlt;
      for (let x = sx; x < ex; x += step) {
        for (let y = sy; y < ey; y += step) {
          if (((x / step) + (y / step)) % 2 === 0) {
            ctx.fillRect(x, y, step, step);
          }
        }
      }

      // Crisp subtle graph-paper lines
      ctx.strokeStyle = "rgba(29, 43, 83, 0.065)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = sx; x <= ex; x += 60) {
        ctx.moveTo(x, sy);
        ctx.lineTo(x, ey);
      }
      for (let y = sy; y <= ey; y += 60) {
        ctx.moveTo(sx, y);
        ctx.lineTo(ex, y);
      }
      ctx.stroke();

      // World border fence
      ctx.strokeStyle = "rgba(29, 43, 83, 0.25)";
      ctx.lineWidth = 10;
      ctx.strokeRect(20, 20, level.worldW - 40, level.worldH - 40);
    }

    drawRoadsAndIntersections(ctx, level, signals) {
      const pts = level.routePts;
      const w = level.roadWidth;
      const env = level.env;

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 1. Cross streets (drawn underneath main asphalt merge)
      for (let i = 0; i < signals.length; i++) {
        const ix = signals[i].ix;
        const cx = -ix.mainDirY;
        const cy = ix.mainDirX;
        // Shoulder
        ctx.strokeStyle = env.shoulder;
        ctx.lineWidth = ix.crossWidth + 28;
        ctx.beginPath();
        ctx.moveTo(ix.x - cx * ix.crossLen, ix.y - cy * ix.crossLen);
        ctx.lineTo(ix.x + cx * ix.crossLen, ix.y + cy * ix.crossLen);
        ctx.stroke();
        // Surface
        ctx.strokeStyle = env.road;
        ctx.lineWidth = ix.crossWidth;
        ctx.beginPath();
        ctx.moveTo(ix.x - cx * ix.crossLen, ix.y - cy * ix.crossLen);
        ctx.lineTo(ix.x + cx * ix.crossLen, ix.y + cy * ix.crossLen);
        ctx.stroke();
        // Center dashes
        ctx.save();
        ctx.setLineDash([22, 22]);
        ctx.strokeStyle = env.roadStripe;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ix.x - cx * ix.crossLen, ix.y - cy * ix.crossLen);
        ctx.lineTo(ix.x + cx * ix.crossLen, ix.y + cy * ix.crossLen);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Main route shoulder
      ctx.strokeStyle = env.shoulder;
      ctx.lineWidth = w + 38;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // 3. Main route asphalt/dirt road
      ctx.strokeStyle = env.road;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // 4. Road edge lines
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // Overwrite middle so only faint center dashes remain
      ctx.strokeStyle = env.road;
      ctx.lineWidth = w - 12;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // 5. Center lane divider dashes
      ctx.save();
      ctx.setLineDash([28, 24]);
      ctx.strokeStyle = env.roadStripe;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();

      // 6. Intersection crosswalks, stop lines & clean center patch
      for (let i = 0; i < signals.length; i++) {
        const s = signals[i];
        const ix = s.ix;
        ctx.save();
        ctx.translate(ix.x, ix.y);
        ctx.rotate(Math.atan2(ix.mainDirY, ix.mainDirX));

        // Clean intersection box
        ctx.fillStyle = env.road;
        ctx.fillRect(-ix.crossWidth * 0.5, -w * 0.5 + 3, ix.crossWidth, w - 6);

        // Zebra crosswalk stripes on both sides of main road
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        for (const side of [-1, 1]) {
          const zx = side * (ix.crossWidth * 0.5 + 10);
          for (let y = -w * 0.42; y <= w * 0.42; y += 22) {
            ctx.fillRect(zx - 10, y - 6, 20, 12);
          }
          // Crisp STOP line
          ctx.fillStyle = s.mainState === "red" ? "#fecaca" : "#ffffff";
          ctx.fillRect(side * ix.stopOffset - 4, -w * 0.46, 8, w * 0.92);
          ctx.fillStyle = "rgba(255,255,255,0.72)";
        }

        // Cross-street stop lines
        for (const side of [-1, 1]) {
          ctx.fillStyle = s.crossState === "red" ? "#fecaca" : "#ffffff";
          ctx.fillRect(-ix.crossWidth * 0.44, side * (w * 0.5 + 12) - 4, ix.crossWidth * 0.88, 7);
        }

        ctx.restore();
      }

      // 7. Speed bumps
      if (level.bumps) {
        for (const b of level.bumps) {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.rotate(b.angle);
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-10, -w * 0.46, 20, w * 0.92);
          ctx.fillStyle = "#1f2937";
          for (let y = -w * 0.44; y < w * 0.44; y += 26) {
            ctx.fillRect(-10, y, 20, 11);
          }
          ctx.restore();
        }
      }
    }

    drawDigSite(ctx, dig, env, active, zoneAlign, timeSec) {
      ctx.save();
      // Compacted soil yard pad
      ctx.fillStyle = "#ab8960";
      ctx.strokeStyle = "#7a5b39";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(dig.x, dig.y, dig.radius, dig.radius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner excavated pit ring (visibly deepens/expands as soil is removed)
      const removed = Math.min(3, dig.removedSoil || 0);
      ctx.fillStyle = env.soilDark;
      ctx.beginPath();
      ctx.ellipse(dig.jcbX - 102, dig.jcbY - 14, 118 + removed * 10, 86 + removed * 8, -0.08, 0, Math.PI * 2);
      ctx.fill();
      if (removed > 0.2) {
        ctx.fillStyle = "rgba(38, 22, 10, 0.42)";
        ctx.beginPath();
        ctx.ellipse(dig.jcbX - 108, dig.jcbY - 10, 62 + removed * 16, 42 + removed * 12, -0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soil piles (visibly shrink as soil is dug out across multiple digging positions)
      for (const p of dig.piles) {
        const rr = p.r * (0.24 + (p.amount || 0) * 0.78);
        if (this.quality !== "low") {
          ctx.fillStyle = "rgba(0,0,0,0.20)";
          ctx.beginPath();
          ctx.ellipse(p.x + 6, p.y + 8, rr, rr * 0.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Excavation crater mark beneath shrinking pile
        if (p.amount < 0.88) {
          ctx.fillStyle = "rgba(42, 24, 12, 0.5)";
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 0.92, p.r * 0.72, 0.1, 0, Math.PI * 2);
          ctx.fill();
        }

        const grad = ctx.createRadialGradient(p.x - rr * 0.25, p.y - rr * 0.25, 3, p.x, p.y, Math.max(6, rr));
        grad.addColorStop(0, env.soilLight);
        grad.addColorStop(0.65, env.soil);
        grad.addColorStop(1, env.soilDark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, Math.max(8, rr), Math.max(7, rr * 0.82), 0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tractor Loading Bay (dashed glowing box)
      const pulse = 0.55 + Math.sin(timeSec * 4) * 0.25;
      ctx.save();
      ctx.fillStyle = active ? `rgba(250, 204, 21, ${0.14 + pulse * 0.08})` : "rgba(255,255,255,0.08)";
      ctx.strokeStyle = active ? "#facc15" : "rgba(255,255,255,0.5)";
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.fillRect(dig.bayX - dig.bayH * 0.5, dig.bayY - dig.bayW * 0.5, dig.bayH, dig.bayW);
      ctx.strokeRect(dig.bayX - dig.bayH * 0.5, dig.bayY - dig.bayW * 0.5, dig.bayH, dig.bayW);
      ctx.restore();

      // Label sign
      ctx.fillStyle = "#1d2b53";
      ctx.font = "800 16px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("JCB DIGGING SITE", dig.x, dig.y - dig.radius * 0.78 - 14);
      ctx.restore();
    }

    drawTargetSite(ctx, target, env, fillRatio, active, zoneAlign, timeSec) {
      ctx.save();
      // Outer construction pad
      ctx.fillStyle = "#b8a88d";
      ctx.strokeStyle = "#7a6d56";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(target.x - target.radius, target.y - target.radius * 0.76, target.radius * 2 + 120, target.radius * 1.52, 26);
      ctx.fill();
      ctx.stroke();

      // Site-specific filling pit visual
      const px = target.pitX - target.pitW * 0.5;
      const py = target.pitY - target.pitH * 0.5;
      const isPond = target.type === "pond_filling";
      ctx.fillStyle = isPond ? env.water : "#6e5540";
      ctx.beginPath();
      ctx.roundRect(px, py, target.pitW, target.pitH, 14);
      ctx.fill();

      // Railway embankment sleepers visual
      if (target.type === "railway_embankment") {
        ctx.strokeStyle = "#3f3f46";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(px + 12, py + 24); ctx.lineTo(px + target.pitW - 12, py + 24);
        ctx.moveTo(px + 12, py + target.pitH - 24); ctx.lineTo(px + target.pitW - 12, py + target.pitH - 24);
        ctx.stroke();
      }
      // House foundation grid lines
      if (target.type === "house_foundation") {
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 14, py + 14, target.pitW - 28, target.pitH - 28);
        ctx.beginPath();
        ctx.moveTo(target.pitX, py + 14); ctx.lineTo(target.pitX, py + target.pitH - 14);
        ctx.moveTo(px + 14, target.pitY); ctx.lineTo(px + target.pitW - 14, target.pitY);
        ctx.stroke();
      }

      // Layered soil fill proportional to level filling progress
      const f = P.clamp(fillRatio || 0, 0, 1);
      if (f > 0.01) {
        const fw = (target.pitW - 10) * f;
        const grad = ctx.createLinearGradient(px, py, px + fw, py + target.pitH);
        grad.addColorStop(0, env.soilLight);
        grad.addColorStop(1, env.soil);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(px + 5, py + 5, Math.max(12, fw), target.pitH - 10, 10);
        ctx.fill();
      }

      // Pit outline
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(px, py, target.pitW, target.pitH);
      ctx.setLineDash([]);

      // Target parking / unloading bay with alignment & reverse parking guide
      const ready = active && zoneAlign && zoneAlign.inZone;
      const pulse = 0.55 + Math.sin(timeSec * 5) * 0.25;
      ctx.fillStyle = ready ? `rgba(34, 197, 94, ${0.28 + pulse * 0.14})` : active ? `rgba(56, 189, 248, ${0.14 + pulse * 0.08})` : "rgba(255,255,255,0.08)";
      ctx.strokeStyle = ready ? "#22c55e" : active ? "#38bdf8" : "rgba(255,255,255,0.5)";
      ctx.lineWidth = ready ? 6 : 4;
      ctx.setLineDash([12, 8]);
      ctx.fillRect(target.bayX - target.bayW * 0.5, target.bayY - target.bayH * 0.5, target.bayW, target.bayH);
      ctx.strokeRect(target.bayX - target.bayW * 0.5, target.bayY - target.bayH * 0.5, target.bayW, target.bayH);
      ctx.setLineDash([]);

      // Parking guide centerline & target trolley/tractor silhouette
      if (active) {
        ctx.strokeStyle = ready ? "rgba(34, 197, 94, 0.72)" : "rgba(250, 204, 21, 0.6)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(target.bayX - target.bayW * 0.9, target.bayY);
        ctx.lineTo(target.bayX + target.bayW * 0.45, target.bayY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Reverse parking chevrons guiding trolley tail toward pit
        ctx.strokeStyle = ready ? "#22c55e" : "#facc15";
        ctx.lineWidth = 3;
        for (let c = 0; c < 3; c++) {
          const cx = target.bayX - 18 + c * 24 + ((timeSec * 24) % 24);
          ctx.beginPath();
          ctx.moveTo(cx - 8, target.bayY - 12);
          ctx.lineTo(cx, target.bayY);
          ctx.lineTo(cx - 8, target.bayY + 12);
          ctx.stroke();
        }
      }

      // Corner markers
      ctx.fillStyle = ready ? "#16a34a" : "#f59e0b";
      ctx.font = "800 15px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(target.typeName.toUpperCase(), target.x + 50, target.y - target.radius * 0.76 - 14);
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 14px 'Trebuchet MS', sans-serif";
      ctx.fillText(`FILL ${Math.round(f * 100)}%`, target.pitX, target.pitY + 5);
      ctx.restore();
    }

    drawGuideArrows(ctx, pts, cumLen, color, timeSec) {
      if (!pts || pts.length < 2 || !cumLen) return;
      const total = cumLen[cumLen.length - 1] || 0;
      const spacing = 160;
      const shift = (timeSec * 54) % spacing;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72;
      for (let d = shift; d < total - 120; d += spacing) {
        const s = root.JCBLevels.samplePolyline(pts, cumLen, d);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(-9, -11);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-9, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    drawBarriersAndEquipment(ctx, barriers, minX, minY, maxX, maxY) {
      if (!barriers) return;
      for (let i = 0; i < barriers.length; i++) {
        const b = barriers[i];
        if (b.x < minX - 60 || b.x > maxX + 60 || b.y < minY - 60 || b.y > maxY + 60) continue;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle || 0);
        if (b.kind === "cone") {
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath(); ctx.arc(2, 3, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f97316";
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        } else if (b.kind === "barrier") {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = 2;
          ctx.fillRect(-26, -6, 52, 12);
          ctx.strokeRect(-26, -6, 52, 12);
          ctx.fillStyle = "#dc2626";
          ctx.fillRect(-24, -5, 12, 10);
          ctx.fillRect(0, -5, 12, 10);
        } else if (b.kind === "roller") {
          // Compact static road roller at construction site
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.beginPath(); ctx.roundRect(-24, -14, 52, 32, 5); ctx.fill();
          ctx.fillStyle = "#64748b";
          ctx.fillRect(10, -16, 16, 32);
          ctx.fillStyle = "#eab308";
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(-24, -13, 34, 26, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(-16, -9, 14, 18);
        } else if (b.kind === "mixer") {
          // Small orange concrete mixer
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath(); ctx.arc(3, 4, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ea580c";
          ctx.strokeStyle = "#1f2937";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#334155";
          ctx.fillRect(-18, -4, 36, 8);
        }
        ctx.restore();
      }
    }

    drawRoadSigns(ctx, signs, minX, minY, maxX, maxY) {
      if (!signs) return;
      for (let i = 0; i < signs.length; i++) {
        const s = signs[i];
        if (s.x < minX - 40 || s.x > maxX + 40 || s.y < minY - 40 || s.y > maxY + 40) continue;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath(); ctx.arc(3, 4, 14, 0, Math.PI * 2); ctx.fill();
        if (s.kind === "stop") {
          ctx.fillStyle = "#dc2626";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 7.5px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("STOP", 0, 3);
        } else if (s.kind === "speed") {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#dc2626";
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#111827";
          ctx.font = "900 10px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(s.label, 0, 4);
        } else {
          ctx.fillStyle = "#facc15";
          ctx.strokeStyle = "#111827";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -14);
          ctx.lineTo(14, 11);
          ctx.lineTo(-14, 11);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#111827";
          ctx.font = "900 10px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("!", 0, 8);
        }
        ctx.restore();
      }
    }

    drawFirstPersonCabFrame(ctx, rig) {
      const w = this.width;
      const h = this.height;
      ctx.save();
      // Subtle cab roof visor & side A-pillars
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.fillRect(0, 0, w, 24);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.lineTo(62, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w, 0); ctx.lineTo(w - 24, 0); ctx.lineTo(w - 62, h); ctx.lineTo(w, h); ctx.closePath();
      ctx.fill();
      // Tractor hood nose in lower center
      ctx.fillStyle = "#be123c";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.36, h);
      ctx.lineTo(w * 0.43, h - 84);
      ctx.lineTo(w * 0.57, h - 84);
      ctx.lineTo(w * 0.64, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Steering wheel rim hint
      const steerDeg = (rig.steerAngle / rig.cfg.maxSteer) * 0.9;
      ctx.save();
      ctx.translate(w * 0.5, h - 18);
      ctx.rotate(steerDeg);
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(0, 0, 48, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(0, -34); ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    drawProps(ctx, props, env, minX, minY, maxX, maxY) {
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        if (p.x + p.r < minX || p.x - p.r > maxX || p.y + p.r < minY || p.y - p.r > maxY) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle || 0);

        if (p.kind === "tree") {
          // Cast shadow
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.beginPath();
          ctx.arc(8, 10, p.w, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = env.grassDark;
          ctx.beginPath();
          ctx.arc(0, 0, p.w, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = env.grass;
          ctx.beginPath();
          ctx.arc(-p.w * 0.2, -p.w * 0.2, p.w * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "bush") {
          ctx.fillStyle = env.grassDark;
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = env.grass;
          ctx.beginPath();
          ctx.arc(-4, -3, p.w * 0.36, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "field") {
          ctx.fillStyle = p.variant === 0 ? "#8db854" : p.variant === 1 ? "#c7b159" : "#6ea046";
          ctx.strokeStyle = "#5b4a33";
          ctx.lineWidth = 3;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeStyle = "rgba(0,0,0,0.12)";
          ctx.lineWidth = 2;
          for (let y = -p.h / 2 + 12; y < p.h / 2; y += 12) {
            ctx.beginPath();
            ctx.moveTo(-p.w / 2 + 6, y);
            ctx.lineTo(p.w / 2 - 6, y);
            ctx.stroke();
          }
        } else if (p.kind === "house" || p.kind === "shop" || p.kind === "building" || p.kind === "hut") {
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(-p.w / 2 + 9, -p.h / 2 + 11, p.w, p.h);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = "#1d2b53";
          ctx.lineWidth = 2.5;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          // Roof ridge
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.fillRect(-p.w / 2 + 4, -p.h / 2 + 4, p.w - 8, p.h * 0.45);
          ctx.strokeStyle = "rgba(0,0,0,0.28)";
          ctx.beginPath();
          ctx.moveTo(-p.w / 2, 0);
          ctx.lineTo(p.w / 2, 0);
          ctx.stroke();
        } else if (p.kind === "warehouse" || p.kind === "shed") {
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(-p.w / 2 + 10, -p.h / 2 + 12, p.w, p.h);
          ctx.fillStyle = "#64748b";
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 3;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeStyle = "rgba(255,255,255,0.22)";
          for (let x = -p.w / 2 + 14; x < p.w / 2; x += 14) {
            ctx.beginPath();
            ctx.moveTo(x, -p.h / 2 + 3);
            ctx.lineTo(x, p.h / 2 - 3);
            ctx.stroke();
          }
        } else if (p.kind === "container") {
          ctx.fillStyle = p.color;
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        } else if (p.kind === "haystack") {
          ctx.fillStyle = "#d9a941";
          ctx.strokeStyle = "#8a671e";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.kind === "rock" || p.kind === "tank") {
          ctx.fillStyle = p.kind === "tank" ? "#cbd5e1" : "#78716c";
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.kind === "material") {
          ctx.fillStyle = "#b45309";
          ctx.fillRect(-p.w * 0.4, -p.h * 0.3, p.w * 0.8, p.h * 0.6);
          ctx.strokeStyle = "#78350f";
          ctx.strokeRect(-p.w * 0.4, -p.h * 0.3, p.w * 0.8, p.h * 0.6);
        }
        ctx.restore();
      }
    }

    drawPedestrian(ctx, p) {
      const bob = Math.sin(p.walkAnim) * 2.5;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(2, 3, 7, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shoulders
      ctx.fillStyle = p.shirt;
      ctx.beginPath();
      ctx.roundRect(-5, -8 + bob * 0.25, 10, 16, 4);
      ctx.fill();
      // Head
      ctx.fillStyle = "#d9a077";
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawTrafficVehicle(ctx, v, headlights, env) {
      if (v.hasTrolley) {
        // Draw trailer behind NPC traffic tractor
        this.drawSimpleTrolley(ctx, v.trX, v.trY, v.trAngle, v.trolleyLoaded ? 85 : 0, env, 0);
        // Draw hitch link
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(v.x - Math.cos(v.angle) * 22, v.y - Math.sin(v.angle) * 22);
        ctx.lineTo(v.trX + Math.cos(v.trAngle) * 28, v.trY + Math.sin(v.trAngle) * 28);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.angle);
      const hl = v.len * 0.5;
      const hw = v.width * 0.5;

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath();
      ctx.roundRect(-hl + 4, -hw + 5, v.len, v.width, 5);
      ctx.fill();

      if (headlights) {
        ctx.fillStyle = "rgba(255, 248, 196, 0.22)";
        ctx.beginPath();
        ctx.moveTo(hl, -hw + 3);
        ctx.lineTo(hl + 82, -hw - 16);
        ctx.lineTo(hl + 82, hw + 16);
        ctx.lineTo(hl, hw - 3);
        ctx.closePath();
        ctx.fill();
      }

      if (v.kind === "bike") {
        ctx.fillStyle = "#1f2937";
        ctx.fillRect(-hl, -3, v.len, 6);
        ctx.fillStyle = v.color;
        ctx.fillRect(-8, -5, 16, 10);
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.kind === "auto") {
        // Classic Indian Auto-Rickshaw (yellow hood + green body)
        ctx.fillStyle = "#16a34a";
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-hl, -hw, v.len, v.width, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#facc15";
        ctx.fillRect(-hl + 4, -hw + 3, v.len * 0.65, v.width - 6);
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(hl - 10, -hw + 4, 6, v.width - 8);
      } else if (v.kind === "bus") {
        ctx.fillStyle = v.color;
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-hl, -hw, v.len, v.width, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillRect(-hl + 10, -hw + 4, v.len - 26, v.width - 8);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(hl - 12, -hw + 3, 8, v.width - 6);
      } else if (v.kind === "truck") {
        // Cab
        ctx.fillStyle = v.color;
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 2;
        ctx.fillRect(hl - 28, -hw, 28, v.width);
        ctx.strokeRect(hl - 28, -hw, 28, v.width);
        // Cargo bed
        ctx.fillStyle = "#d6c5a3";
        ctx.fillRect(-hl, -hw + 1, v.len - 30, v.width - 2);
        ctx.strokeRect(-hl, -hw + 1, v.len - 30, v.width - 2);
        // Windshield
        ctx.fillStyle = "#7dd3fc";
        ctx.fillRect(hl - 9, -hw + 4, 6, v.width - 8);
      } else if (v.kind === "tractor") {
        this.drawTractorBody(ctx, v.color, "#f8fafc", 0, 0, false);
      } else {
        // Car
        ctx.fillStyle = v.color;
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-hl, -hw, v.len, v.width, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-10, -hw + 4, 24, v.width - 8);
        ctx.fillStyle = "#93c5fd";
        ctx.fillRect(6, -hw + 5, 7, v.width - 10);
      }

      if (v.braking) {
        ctx.fillStyle = "#ff2e2e";
        ctx.fillRect(-hl - 1, -hw + 3, 4, 6);
        ctx.fillRect(-hl - 1, hw - 9, 4, 6);
      }
      ctx.restore();
    }

    drawTractorBody(ctx, bodyColor, roofColor, steerAngle, wheelSpin, isPlayer) {
      // Front axle beam
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(42, -16); ctx.lineTo(42, 16); ctx.stroke();

      // Rear large lugged wheels
      ctx.fillStyle = "#18181b";
      ctx.beginPath(); ctx.roundRect(-18, -23, 25, 10, 3); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-18, 13, 25, 10, 3); ctx.fill();
      // Wheel tread lines
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      const treadOff = ((wheelSpin % 1) + 1) % 1 * 6;
      for (let t = -15 + treadOff; t < 6; t += 6) {
        ctx.beginPath();
        ctx.moveTo(t, -23); ctx.lineTo(t, -13);
        ctx.moveTo(t, 13); ctx.lineTo(t, 23);
        ctx.stroke();
      }

      // Rear curved mudguards / fenders
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(-16, -21, 22, 7, 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-16, 14, 22, 7, 2); ctx.fill(); ctx.stroke();

      // Front steerable wheels
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(42, side * 16);
        ctx.rotate(steerAngle);
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.roundRect(-8, -4.5, 16, 9, 2.5);
        ctx.fill();
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(-2, -1.5, 4, 3);
        ctx.restore();
      }

      // Chassis / hood
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = isPlayer ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 68, 28, 6);
      ctx.fill();
      ctx.stroke();

      // Hood side louver vents, stripes & front radiator grille
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(14, -8, 34, 4);
      ctx.fillRect(14, 4, 34, 4);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(49, -11, 5, 22);
      ctx.fillStyle = "#fef08a"; // twin headlights
      ctx.fillRect(52, -9, 3, 4);
      ctx.fillRect(52, 5, 3, 4);

      // Side mirrors
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, -13); ctx.lineTo(14, -20);
      ctx.moveTo(12, 13); ctx.lineTo(14, 20);
      ctx.stroke();

      // Exhaust stack
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(28, -11, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Canopy / seat
      ctx.fillStyle = roofColor;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -13, 24, 26, 5);
      ctx.fill();
      ctx.stroke();
      // Roof cross highlight
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(-8, -9, 16, 8);
      if (isPlayer) {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(-1, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawSimpleTrolley(ctx, cx, cy, angle, loadPct, env, tipAngle, wheelSpin) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const len = 80; // matches physics cfg.trolleyLen
      const wid = 42;
      const tipShift = -(tipAngle || 0) * 14;
      const spinOff = (((wheelSpin || 0) % 1) + 1) % 1 * 5;

      // Shadow
      if (this.quality !== "low") {
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath();
        ctx.roundRect(-len / 2 + 5, -wid / 2 + 6, len, wid, 4);
        ctx.fill();
      }

      // Twin axle rotating wheels with tread marks
      ctx.fillStyle = "#18181b";
      ctx.fillRect(-16, -wid / 2 - 4, 18, 6);
      ctx.fillRect(-16, wid / 2 - 2, 18, 6);
      ctx.fillRect(6, -wid / 2 - 4, 18, 6);
      ctx.fillRect(6, wid / 2 - 2, 18, 6);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      for (let t = -14 + spinOff; t < 2; t += 5) {
        ctx.beginPath();
        ctx.moveTo(t, -wid / 2 - 4); ctx.lineTo(t, -wid / 2 + 2);
        ctx.moveTo(t + 22, -wid / 2 - 4); ctx.lineTo(t + 22, -wid / 2 + 2);
        ctx.moveTo(t, wid / 2 - 2); ctx.lineTo(t, wid / 2 + 4);
        ctx.moveTo(t + 22, wid / 2 - 2); ctx.lineTo(t + 22, wid / 2 + 4);
        ctx.stroke();
      }

      // Hydraulic ram visible when tipping
      if (tipAngle > 0.05) {
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(10, -4, 22, 8);
        ctx.fillStyle = "#475569";
        ctx.fillRect(12, -2.5, 10, 5);
      }

      // Bed shifts back slightly while hydraulically lifting
      ctx.translate(tipShift, 0);
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-len / 2, -wid / 2, len, wid, 4);
      ctx.fill();
      ctx.stroke();

      // Corrugated steel side rails & ribs
      ctx.fillStyle = "#0ea5e9";
      ctx.fillRect(-len / 2, -wid / 2, len, 5);
      ctx.fillRect(-len / 2, wid / 2 - 5, len, 5);
      ctx.fillRect(len / 2 - 5, -wid / 2, 5, wid);
      ctx.fillStyle = "#0369a1";
      for (let rx = -len / 2 + 12; rx < len / 2 - 8; rx += 14) {
        ctx.fillRect(rx, -wid / 2, 3, 5);
        ctx.fillRect(rx, wid / 2 - 5, 3, 5);
      }

      // Inner dark bed floor
      ctx.fillStyle = "#334155";
      ctx.fillRect(-len / 2 + 5, -wid / 2 + 5, len - 10, wid - 10);

      // Soil load mound scaled by percentage
      const f = P.clamp((loadPct || 0) / 100, 0, 1);
      if (f > 0.01) {
        const mh = (len - 12) * Math.max(0.22, Math.sqrt(f));
        const mw = (wid - 12) * Math.max(0.38, Math.sqrt(f));
        const grad = ctx.createRadialGradient(-2, -2, 3, 0, 0, Math.max(8, mh * 0.6));
        grad.addColorStop(0, env.soilLight);
        grad.addColorStop(0.65, env.soil);
        grad.addColorStop(1, env.soilDark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, mh * 0.5, mw * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tailgate with reflective red/white hazard stripes
      const tgX = -len / 2 - (tipAngle > 0.1 ? 6 : 0);
      ctx.fillStyle = tipAngle > 0.1 ? "#facc15" : "#0284c7";
      ctx.fillRect(tgX, -wid / 2, 5, wid);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(tgX, -wid / 2 + 2, 3, 8);
      ctx.fillRect(tgX, wid / 2 - 10, 3, 8);

      ctx.restore();
    }

    drawConvoyTractor(ctx, npc, headlights, env) {
      // Articulated hitch drawbar
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(npc.x - Math.cos(npc.angle) * 18, npc.y - Math.sin(npc.angle) * 18);
      ctx.lineTo(npc.trX + Math.cos(npc.trAngle) * 34, npc.trY + Math.sin(npc.trAngle) * 34);
      ctx.stroke();

      this.drawSimpleTrolley(ctx, npc.trX, npc.trY, npc.trAngle, npc.loadAmount, env, 0, npc.trolleyWheelSpin);

      ctx.save();
      ctx.translate(npc.x, npc.y);
      ctx.rotate(npc.angle);
      if (headlights) {
        ctx.fillStyle = "rgba(255,246,196,0.22)";
        ctx.beginPath();
        ctx.moveTo(52, -10);
        ctx.lineTo(135, -28);
        ctx.lineTo(135, 28);
        ctx.lineTo(52, 10);
        ctx.closePath();
        ctx.fill();
      }
      this.drawTractorBody(ctx, npc.color, npc.roofColor, npc.steerAngle || 0, npc.wheelSpin, false);
      if (npc.braking) {
        ctx.fillStyle = "#ff2e2e";
        ctx.fillRect(-16, -12, 4, 5);
        ctx.fillRect(-16, 7, 4, 5);
      }
      ctx.restore();

      // Subtle convoy tag showing load state / behavior
      ctx.save();
      ctx.fillStyle = npc.hazardBlink ? "rgba(180, 83, 9, 0.85)" : "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(npc.x - 28, npc.y - 40, 56, 16, 4);
      ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(npc.hazardBlink ? "WAIT" : npc.loaded ? (npc.behaviorLabel || "CONVOY") : "EMPTY", npc.x, npc.y - 29);
      ctx.restore();
    }

    drawPlayerRig(ctx, rig, headlights, env) {
      // Drawbar connecting tractor rear hitch pin strictly to trolley front tongue
      const tongueX = rig.trolleyCX + Math.cos(rig.trAngle) * (rig.cfg.trolleyLen * 0.5);
      const tongueY = rig.trolleyCY + Math.sin(rig.trAngle) * (rig.cfg.trolleyLen * 0.5);
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(rig.hitchX, rig.hitchY);
      ctx.lineTo(tongueX, tongueY);
      ctx.stroke();

      // Hitch pin highlight
      ctx.fillStyle = rig.jackknifeWarn ? "#ef4444" : "#facc15";
      ctx.beginPath();
      ctx.arc(rig.hitchX, rig.hitchY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Trolley with live soil load, independent wheel spin & hydraulic tip
      this.drawSimpleTrolley(ctx, rig.trolleyCX, rig.trolleyCY, rig.trAngle, rig.trolleyLoad, env, rig.tipAngle, rig.trolleyWheelSpin);

      // Player tractor with subtle body pitch/roll & suspension bounce
      ctx.save();
      ctx.translate(rig.tx, rig.ty + (rig.suspBounce || 0) * 0.65);
      ctx.rotate(rig.tAngle);
      const pitchScaleX = 1 - Math.abs(rig.bodyPitch || 0) * 0.025;
      const rollShiftY = (rig.bodyRoll || 0) * 1.6;
      ctx.translate(0, rollShiftY);
      ctx.scale(pitchScaleX, 1);

      // Headlights cone in evening mode
      if (headlights) {
        ctx.fillStyle = "rgba(255, 250, 205, 0.28)";
        ctx.beginPath();
        ctx.moveTo(54, -12);
        ctx.lineTo(175, -42);
        ctx.lineTo(175, 42);
        ctx.lineTo(54, 12);
        ctx.closePath();
        ctx.fill();
      }

      this.drawTractorBody(ctx, "#e11d48", "#fffbeb", rig.steerAngle, rig.wheelSpin, true);

      // Brake / reverse tail lights
      if (rig.braking || rig.reversing) {
        ctx.fillStyle = rig.reversing ? "#ffffff" : "#ff2e2e";
        ctx.fillRect(-16, -12, 4, 6);
        ctx.fillRect(-16, 6, 4, 6);
      }
      ctx.restore();

      // Load percentage pill floating cleanly over trolley during loading/unloading
      if (rig.trolleyLoad > 0) {
        ctx.save();
        ctx.fillStyle = rig.trolleyLoad >= 100 ? "rgba(22, 163, 74, 0.92)" : "rgba(15, 23, 42, 0.80)";
        ctx.beginPath();
        ctx.roundRect(rig.trolleyCX - 22, rig.trolleyCY - 44, 44, 18, 5);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 11px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${Math.round(rig.trolleyLoad)}%`, rig.trolleyCX, rig.trolleyCY - 31);
        ctx.restore();
      }
      // Distinct player beacon dot on roof
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.beginPath();
      ctx.roundRect(rig.tx - 16, rig.ty - 42, 32, 14, 4);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.font = "800 9px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("YOU", rig.tx, rig.ty - 32);
      ctx.restore();
    }

    drawJcb(ctx, jcb, env, active, hint, timeSec) {
      ctx.save();
      ctx.translate(jcb.x, jcb.y);

      // Reach guide circle when player is operating JCB
      if (active) {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Base stabilizer legs & tracks
      ctx.fillStyle = "#18181b";
      ctx.beginPath(); ctx.roundRect(-28, -24, 56, 12, 4); ctx.fill();
      ctx.beginPath(); ctx.roundRect(-28, 12, 56, 12, 4); ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.fillRect(-16, -12, 32, 24);

      // Rotating JCB yellow turret
      ctx.rotate(jcb.turretAngle);

      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath(); ctx.roundRect(-22, -16, 48, 38, 6); ctx.fill();

      // Rear counterweight & engine body
      ctx.fillStyle = "#eab308";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-26, -18, 46, 36, 7);
      ctx.fill();
      ctx.stroke();

      // Black stripe decal
      ctx.fillStyle = "#18181b";
      ctx.fillRect(-24, -14, 10, 28);

      // Operator cab glass
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-2, -13, 18, 18);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillRect(1, -10, 12, 12);
      // Flashing amber safety beacon on roof
      const beaconOn = Math.sin(timeSec * 8) > 0;
      ctx.fillStyle = beaconOn ? "#f59e0b" : "#78350f";
      ctx.beginPath(); ctx.arc(-6, -8, 3.6, 0, Math.PI * 2); ctx.fill();
      if (beaconOn && this.quality === "high") {
        ctx.fillStyle = "rgba(245, 158, 11, 0.35)";
        ctx.beginPath(); ctx.arc(-6, -8, 10, 0, Math.PI * 2); ctx.fill();
      }

      // Independent Boom + Stick articulated extension with lowering depth visual
      const midX = jcb.boomLen || (28 + jcb.boomExtend * 42);
      const reach = jcb.reach || (midX + 22 + jcb.stickExtend * 40);
      const liftOff = 3 + (jcb.boomRaise || 0.48) * 10;

      // Boom & stick shadow shifts closer when bucket is lowered into soil
      if (this.quality !== "low") {
        ctx.strokeStyle = "rgba(0,0,0,0.22)";
        ctx.lineWidth = 13;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(8, liftOff); ctx.lineTo(midX + 4, liftOff + 3); ctx.lineTo(reach + 3, liftOff); ctx.stroke();
      }

      // Main boom
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 13;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(midX, -3); ctx.stroke();
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(midX, -8); ctx.stroke();

      // Hydraulic cylinder piston (boom)
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, 8); ctx.lineTo(midX * 0.85, 4); ctx.stroke();

      // Boom/stick pivot pin
      ctx.fillStyle = "#334155";
      ctx.beginPath(); ctx.arc(midX, -3, 5, 0, Math.PI * 2); ctx.fill();

      // Independent Stick arm
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(midX, -3); ctx.lineTo(reach, 0); ctx.stroke();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(midX + 2, 4); ctx.lineTo(midX + (reach - midX) * 0.72, 4); ctx.stroke();

      // Bucket at end of stick with digging teeth & soil mound
      ctx.save();
      ctx.translate(reach, 0);
      ctx.rotate(-0.55 + jcb.bucketCurl * 1.25);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(22, -11);
      ctx.lineTo(27, 0);
      ctx.lineTo(22, 11);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bucket digging teeth
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(22, -9, 5, 3);
      ctx.fillRect(25, -1.5, 5, 3);
      ctx.fillRect(22, 6, 5, 3);

      // Soil visible inside bucket proportional to bucketSoil
      if (jcb.bucketSoil > 0.04) {
        const sr = 5 + jcb.bucketSoil * 9.5;
        ctx.fillStyle = env.soilLight;
        ctx.beginPath();
        ctx.arc(10, 0, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = env.soilDark;
        ctx.beginPath();
        ctx.arc(12, 2, sr * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();

      // Context indicator above bucket during Stage A
      if (active && hint) {
        const pulse = Math.sin(timeSec * 6) * 3;
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.roundRect(jcb.bucketX - 42, jcb.bucketY - 40 + pulse, 84, 20, 6);
        ctx.fill();
        ctx.fillStyle = "#facc15";
        ctx.font = "800 11px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(hint, jcb.bucketX, jcb.bucketY - 26 + pulse);
        ctx.restore();
      }
    }

    drawTrafficSignals(ctx, signals, headlights) {
      for (let i = 0; i < signals.length; i++) {
        const s = signals[i];
        const ix = s.ix;
        const posX = ix.x - ix.mainDirX * (ix.crossWidth * 0.5 + 32) - ix.mainDirY * (ix.crossWidth * 0.82);
        const posY = ix.y - ix.mainDirY * (ix.crossWidth * 0.5 + 32) + ix.mainDirX * (ix.crossWidth * 0.82);

        ctx.save();
        ctx.translate(posX, posY);

        // Pole housing
        ctx.fillStyle = "#111827";
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-16, -42, 32, 74, 8);
        ctx.fill();
        ctx.stroke();

        const lamps = [
          { y: -27, on: s.mainState === "red", color: "#ef4444", dim: "#450a0a" },
          { y: -6, on: s.mainState === "yellow", color: "#facc15", dim: "#422006" },
          { y: 15, on: s.mainState === "green", color: "#22c55e", dim: "#052e16" }
        ];
        for (const l of lamps) {
          if (l.on && headlights) {
            ctx.fillStyle = l.color + "55";
            ctx.beginPath();
            ctx.arc(0, l.y, 18, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = l.on ? l.color : l.dim;
          ctx.beginPath();
          ctx.arc(0, l.y, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Countdown timer pill
        ctx.fillStyle = s.mainState === "red" ? "#dc2626" : s.mainState === "yellow" ? "#ca8a04" : "#15803d";
        ctx.beginPath();
        ctx.roundRect(-15, -66, 30, 20, 6);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 12px monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(s.remaining), 0, -52);

        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = P.clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawOffscreenIndicator(ctx, goal) {
      const dx = goal.x - this.cam.x;
      const dy = goal.y - this.cam.y;
      const sx = dx * this.cam.zoom;
      const sy = dy * this.cam.zoom;
      if (Math.abs(sx) < this.width * 0.42 && Math.abs(sy) < this.height * 0.36) return;

      const ang = Math.atan2(sy, sx) + this.cam.angle;
      const padX = this.width * 0.42;
      const padY = this.height * 0.30;
      const cx = this.width * 0.5 + Math.cos(ang) * Math.min(padX, Math.abs(padY / (Math.sin(ang) || 0.001)));
      const cy = this.height * 0.5 + Math.sin(ang) * Math.min(padY, Math.abs(padX / (Math.cos(ang) || 0.001)));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = goal.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawMinimap(ctx, state) {
      const { level, rig, convoy, signals, stage } = state;
      const mw = this.width < 520 ? 104 : 138;
      const mh = this.width < 520 ? 72 : 92;
      const mx = this.width - mw - 12;
      const my = this.width < 520 ? 128 : (this.height < 500 ? 64 : 84);
      const pad = 10;
      const sx = (mw - pad * 2) / level.worldW;
      const sy = (mh - pad * 2) / level.worldH;
      const scale = Math.min(sx, sy);
      const ox = mx + (mw - level.worldW * scale) * 0.5;
      const oy = my + (mh - level.worldH * scale) * 0.5;

      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 10);
      ctx.fill();
      ctx.stroke();

      // Route polyline
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      const pts = level.ctrlPts;
      ctx.moveTo(ox + pts[0].x * scale, oy + pts[0].y * scale);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(ox + pts[i].x * scale, oy + pts[i].y * scale);
      ctx.stroke();

      // Signal dots
      for (const s of signals) {
        ctx.fillStyle = s.mainState === "red" ? "#ef4444" : s.mainState === "yellow" ? "#facc15" : "#22c55e";
        ctx.beginPath();
        ctx.arc(ox + s.ix.x * scale, oy + s.ix.y * scale, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dig site (yellow) & Target site (green)
      ctx.fillStyle = stage === "return_to_dig" ? "#38bdf8" : "#facc15";
      ctx.beginPath();
      ctx.arc(ox + level.digSite.x * scale, oy + level.digSite.y * scale, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(ox + level.targetSite.x * scale, oy + level.targetSite.y * scale, 4.8, 0, Math.PI * 2);
      ctx.fill();

      // NPC Convoy dots
      ctx.fillStyle = "#f97316";
      for (const npc of convoy) {
        ctx.beginPath();
        ctx.arc(ox + npc.x * scale, oy + npc.y * scale, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player tractor dot
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#e11d48";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox + rig.tx * scale, oy + rig.ty * scale, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  root.JCBRenderer = JCBRenderer;
})(window);
