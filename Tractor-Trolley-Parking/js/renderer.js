/* ============================================================================
   Tractor Trolley Parking — Polished Graph-Paper Top-Down Canvas Renderer
   Detailed tractor, distinct cargo trolley, live hitch arc, smooth auto-zoom
   camera, offscreen cached backgrounds, shadows, particles & parking guides.
   ============================================================================ */
(function (root) {
  "use strict";

  const { DEG } = root.TTPPhysics;
  const { THEMES } = root.TTPLevels;

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawTire(ctx, x, y, length, width, angle, treadCount = 4) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    roundRectPath(ctx, -length / 2, -width / 2, length, width, 2.5);
    ctx.fillStyle = "#18202c";
    ctx.fill();
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rubber tread ribs
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.3;
    for (let i = 1; i < treadCount; i++) {
      const tx = -length / 2 + (length / treadCount) * i;
      ctx.beginPath();
      ctx.moveTo(tx, -width / 2 + 1.2);
      ctx.lineTo(tx, width / 2 - 1.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  class TractorRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = 1;
      this.viewW = 1280;
      this.viewH = 720;

      // Smooth camera state
      this.cam = { x: 660, y: 380, zoom: 1, initialized: false };
      this.shakeTime = 0;
      this.shakeMag = 0;

      // Offscreen cached world backdrop
      this.bgCacheKey = null;
      this.bgCanvas = document.createElement("canvas");

      // Visual effects
      this.tireTracks = [];
      this.smoke = [];
      this.dust = [];
      this.confetti = [];
      this.smokeTimer = 0;
      this.lastTrackPos = null;
      this.hitFlash = 0;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.viewW = Math.max(320, Math.floor(rect.width || window.innerWidth));
      this.viewH = Math.max(240, Math.floor(rect.height || window.innerHeight));
      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
    }

    resetEffects(level) {
      this.tireTracks = [];
      this.smoke = [];
      this.dust = [];
      this.confetti = [];
      this.lastTrackPos = null;
      this.hitFlash = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.cam.initialized = false;
      this.ensureBackgroundCache(level);
    }

    triggerShake(mag, duration = 0.24) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
      this.hitFlash = 0.36;
    }

    spawnDust(x, y, count = 8) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 24 + Math.random() * 68;
        this.dust.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 4 + Math.random() * 6,
          life: 0.45 + Math.random() * 0.28,
          maxLife: 0.7
        });
      }
      if (this.dust.length > 60) this.dust.splice(0, this.dust.length - 60);
    }

    spawnConfetti(x, y) {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const palette = ["#228b4e", "#facc15", "#2368c9", "#e4572e", "#ec4899", "#38bdf8"];
      for (let i = 0; i < 85; i++) {
        this.confetti.push({
          x: x + (Math.random() - 0.5) * 90,
          y: y + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 380,
          vy: -120 - Math.random() * 240,
          size: 5 + Math.random() * 6,
          color: palette[i % palette.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          life: 2.3 + Math.random() * 1.2
        });
      }
    }

    updateEffects(rig, dt) {
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);

      // Subtle tire tracks when moving
      const moveDist = this.lastTrackPos
        ? Math.hypot(rig.tx - this.lastTrackPos.tx, rig.ty - this.lastTrackPos.ty)
        : 99;
      if (moveDist > 8 && Math.abs(rig.speed) > 4) {
        const ct = Math.cos(rig.tAngle), st = Math.sin(rig.tAngle);
        const ctr = Math.cos(rig.trAngle), str = Math.sin(rig.trAngle);
        if (this.lastTrackPos) {
          const halfTrW = Math.max(16, (rig.cfg ? rig.cfg.trolleyWidth : 42) * 0.45);
          this.tireTracks.push({
            x1: rig.tx - st * 18, y1: rig.ty + ct * 18,
            x2: rig.tx + st * 18, y2: rig.ty - ct * 18,
            tx1: rig.trolleyAxleX - str * halfTrW, ty1: rig.trolleyAxleY + ctr * halfTrW,
            tx2: rig.trolleyAxleX + str * halfTrW, ty2: rig.trolleyAxleY - ctr * halfTrW,
            alpha: Math.abs(rig.phi) > 0.28 || rig.braking ? 0.28 : 0.14
          });
          if (this.tireTracks.length > 180) {
            this.tireTracks.splice(0, this.tireTracks.length - 180);
          }
        }
        this.lastTrackPos = { tx: rig.tx, ty: rig.ty };
      }

      // Fade tracks slowly
      for (let i = this.tireTracks.length - 1; i >= 0; i--) {
        this.tireTracks[i].alpha -= dt * 0.012;
        if (this.tireTracks[i].alpha <= 0.008) this.tireTracks.splice(i, 1);
      }

      // Tractor exhaust smoke puffs
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        const rate = rig.accelerating ? 0.08 : (Math.abs(rig.speed) > 10 ? 0.16 : 0.28);
        this.smokeTimer = rate;
        const ct = Math.cos(rig.tAngle), st = Math.sin(rig.tAngle);
        const ex = rig.tx + 34 * ct + 9 * st;
        const ey = rig.ty + 34 * st - 9 * ct;
        this.smoke.push({
          x: ex, y: ey,
          vx: (Math.random() - 0.5) * 16 - ct * 12,
          vy: (Math.random() - 0.5) * 16 - 16,
          r: rig.accelerating ? 4.5 : 3.2,
          life: rig.accelerating ? 0.85 : 0.55,
          maxLife: 0.9
        });
        if (this.smoke.length > 40) this.smoke.shift();
      }

      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += dt * 7;
        s.life -= dt;
        if (s.life <= 0) this.smoke.splice(i, 1);
      }

      for (let i = this.dust.length - 1; i >= 0; i--) {
        const d = this.dust[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= 0.92;
        d.vy *= 0.92;
        d.r += dt * 5;
        d.life -= dt;
        if (d.life <= 0) this.dust.splice(i, 1);
      }

      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 320 * dt;
        c.rot += c.vrot * dt;
        c.life -= dt;
        if (c.life <= 0) this.confetti.splice(i, 1);
      }
    }

    ensureBackgroundCache(level) {
      const key = `${level.id}-${level.worldW}x${level.worldH}-${level.theme}`;
      if (this.bgCacheKey === key) return;
      this.bgCacheKey = key;

      const c = this.bgCanvas;
      c.width = level.worldW;
      c.height = level.worldH;
      const ctx = c.getContext("2d");
      const theme = THEMES[level.theme] || THEMES.meadow;

      // Base graph paper
      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, level.worldW, level.worldH);

      // Subtle organic grass/earth patches for depth
      let seed = level.id * 997 + 13;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      ctx.fillStyle = theme.grassPatch;
      for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.ellipse(
          rand() * level.worldW,
          rand() * level.worldH,
          70 + rand() * 140,
          45 + rand() * 85,
          rand() * Math.PI,
          0, Math.PI * 2
        );
        ctx.fill();
      }

      // Graph paper minor & major grid lines
      ctx.strokeStyle = theme.gridMinor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= level.worldW; x += 24) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, level.worldH);
      }
      for (let y = 0; y <= level.worldH; y += 24) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(level.worldW, y + 0.5);
      }
      ctx.stroke();

      ctx.strokeStyle = theme.gridMajor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 0; x <= level.worldW; x += 120) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, level.worldH);
      }
      for (let y = 0; y <= level.worldH; y += 120) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(level.worldW, y + 0.5);
      }
      ctx.stroke();

      // Roads / driving lanes
      const roads = level.roads || [];
      // Outer road curb pass first
      roads.forEach((r) => {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate((r.angleDeg || 0) * DEG);
        roundRectPath(ctx, -r.w / 2 - 7, -r.h / 2 - 7, r.w + 14, r.h + 14, 18);
        ctx.fillStyle = theme.roadEdge;
        ctx.fill();
        ctx.strokeStyle = "rgba(29,43,83,0.22)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });
      // Inner road asphalt pass
      roads.forEach((r) => {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate((r.angleDeg || 0) * DEG);
        roundRectPath(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 12);
        ctx.fillStyle = theme.road;
        ctx.fill();
        // Subtle texture speckles
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        for (let i = 0; i < 60; i++) {
          ctx.fillRect((rand() - 0.5) * r.w, (rand() - 0.5) * r.h, 2, 2);
        }
        ctx.restore();
      });
      // Center dashed line markings
      roads.forEach((r) => {
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate((r.angleDeg || 0) * DEG);
        ctx.strokeStyle = theme.laneDash;
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 16]);
        ctx.beginPath();
        if (r.w >= r.h) {
          ctx.moveTo(-r.w / 2 + 24, 0);
          ctx.lineTo(r.w / 2 - 24, 0);
        } else {
          ctx.moveTo(0, -r.h / 2 + 24);
          ctx.lineTo(0, r.h / 2 - 24);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });

      // Road directional arrows
      (level.arrows || []).forEach((a) => {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate((a.angleDeg || 0) * DEG);
        const col = a.kind === "rev" ? "rgba(250, 204, 21, 0.55)" : "rgba(255, 255, 255, 0.42)";
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(8, -10);
        ctx.lineTo(8, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Outer perimeter fence border
      const m = level.wallMargin != null ? level.wallMargin : 24;
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 4;
      ctx.strokeRect(m, m, level.worldW - m * 2, level.worldH - m * 2);

      // Decorative fence posts along perimeter
      ctx.fillStyle = "#854d0e";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 1.5;
      const postGap = 64;
      for (let x = m; x <= level.worldW - m; x += postGap) {
        ctx.fillRect(x - 4, m - 6, 8, 8);
        ctx.strokeRect(x - 4, m - 6, 8, 8);
        ctx.fillRect(x - 4, level.worldH - m - 2, 8, 8);
        ctx.strokeRect(x - 4, level.worldH - m - 2, 8, 8);
      }
      for (let y = m + postGap; y < level.worldH - m; y += postGap) {
        ctx.fillRect(m - 6, y - 4, 8, 8);
        ctx.strokeRect(m - 6, y - 4, 8, 8);
        ctx.fillRect(level.worldW - m - 2, y - 4, 8, 8);
        ctx.strokeRect(level.worldW - m - 2, y - 4, 8, 8);
      }
    }

    updateCamera(rig, level, dt) {
      // Keep BOTH the entire rig AND a generous view of the parking bay framed smoothly
      const bay = level.bay;
      const rigMidX = (rig.tractorCX + rig.trolleyCX) / 2;
      const rigMidY = (rig.tractorCY + rig.trolleyCY) / 2;

      // Bounding box spanning the rig + generous buffer + gentle blend toward parking bay
      const fitWorldZoomX = this.viewW / level.worldW;
      const fitWorldZoomY = this.viewH / level.worldH;
      const fitAllZoom = Math.min(fitWorldZoomX, fitWorldZoomY) * 0.96;

      // Calculate zoom that cleanly shows rig AND target bay together if practical
      const pad = rig.cfg && rig.cfg.totalLen > 195 ? 165 : 145;
      const minX = Math.min(rig.tractorCX, rig.trolleyCX, bay.x) - pad;
      const maxX = Math.max(rig.tractorCX, rig.trolleyCX, bay.x) + pad;
      const minY = Math.min(rig.tractorCY, rig.trolleyCY, bay.y) - pad;
      const maxY = Math.max(rig.tractorCY, rig.trolleyCY, bay.y) + pad;
      const spanW = Math.max(460, maxX - minX);
      const spanH = Math.max(300, maxY - minY);

      // Leave comfortable vertical padding for HUD & mobile touch controls
      const isCompact = this.viewW < 920 || this.viewH < 520;
      const safePadW = isCompact ? 0.86 : 0.92;
      const safePadH = isCompact ? 0.72 : 0.84;

      const spanZoom = Math.min((this.viewW * safePadW) / spanW, (this.viewH * safePadH) / spanH);
      const targetZoom = Math.max(
        Math.max(0.42, fitAllZoom * 0.98),
        Math.min(isCompact ? 1.0 : 1.16, spanZoom)
      );

      // Focus camera between rig midpoint and span center so target stays visible
      const spanCX = (minX + maxX) / 2;
      const spanCY = (minY + maxY) / 2;
      let targetX = rigMidX * 0.42 + spanCX * 0.58;
      let targetY = rigMidY * 0.42 + spanCY * 0.58;

      // Clamp camera cleanly within world bounds when zoomed in
      const halfVisW = this.viewW / (2 * targetZoom);
      const halfVisH = this.viewH / (2 * targetZoom);
      if (halfVisW * 2 < level.worldW) {
        targetX = Math.max(halfVisW - 30, Math.min(level.worldW - halfVisW + 30, targetX));
      } else {
        targetX = level.worldW / 2;
      }
      if (halfVisH * 2 < level.worldH) {
        targetY = Math.max(halfVisH - 50, Math.min(level.worldH - halfVisH + 55, targetY));
      } else {
        targetY = level.worldH / 2;
      }

      if (!this.cam.initialized) {
        this.cam.x = targetX;
        this.cam.y = targetY;
        this.cam.zoom = targetZoom;
        this.cam.initialized = true;
      } else {
        const lerp = 1 - Math.exp(-dt * 4.5);
        this.cam.x += (targetX - this.cam.x) * lerp;
        this.cam.y += (targetY - this.cam.y) * lerp;
        this.cam.zoom += (targetZoom - this.cam.zoom) * lerp;
      }
    }

    render(rig, level, parkState, holdProgress, options, dt) {
      const ctx = this.ctx;
      const theme = THEMES[level.theme] || THEMES.meadow;

      this.ensureBackgroundCache(level);
      this.updateCamera(rig, level, dt);
      this.updateEffects(rig, dt);

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Fill outer margin with matching paper
      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Camera shake offset
      let sx = 0, sy = 0;
      if (this.shakeTime > 0) {
        const fade = this.shakeTime / 0.24;
        sx = (Math.random() - 0.5) * 2 * this.shakeMag * fade;
        sy = (Math.random() - 0.5) * 2 * this.shakeMag * fade;
      }

      // World transform
      ctx.save();
      ctx.translate(this.viewW / 2 + sx, this.viewH / 2 + sy);
      ctx.scale(this.cam.zoom, this.cam.zoom);
      ctx.translate(-this.cam.x, -this.cam.y);

      // 1. Cached background (graph paper + roads + arrows + outer fence)
      ctx.drawImage(this.bgCanvas, 0, 0);

      // 2. Tire tracks
      this.drawTireTracks(ctx);

      // 3. Target parking bay (with live containment glow & hold progress fill!)
      this.drawParkingBay(ctx, level.bay, parkState, holdProgress, options.time || 0);

      // 4. Driving guide trajectory preview
      if (options.showGuide) {
        this.drawTrajectoryGuide(ctx, rig, level);
      }

      // 5. Obstacles (shadows + detailed props)
      (level.obstacles || []).forEach((ob) => this.drawObstacle(ctx, ob));

      // 6. Articulated Tractor-Trolley combination
      this.drawArticulatedRig(ctx, rig, level.cargo || "hay", options);

      // 7. Particles (smoke, dust, confetti)
      this.drawParticles(ctx);

      // 8. Brief red flash border on collision
      if (this.hitFlash > 0) {
        ctx.strokeStyle = `rgba(217, 56, 78, ${this.hitFlash * 1.4})`;
        ctx.lineWidth = 10;
        const m = level.wallMargin || 24;
        ctx.strokeRect(m, m, level.worldW - m * 2, level.worldH - m * 2);
      }

      ctx.restore();

      // 9. Screen-space target arrow if parking bay is ever near/outside viewport
      this.drawOffscreenTargetArrow(ctx, level.bay);

      ctx.restore();
    }

    drawTireTracks(ctx) {
      if (!this.tireTracks.length) return;
      ctx.fillStyle = "#1e293b";
      for (let i = 0; i < this.tireTracks.length; i++) {
        const t = this.tireTracks[i];
        ctx.globalAlpha = t.alpha;
        ctx.beginPath();
        ctx.arc(t.x1, t.y1, 3.2, 0, Math.PI * 2);
        ctx.arc(t.x2, t.y2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(t.tx1, t.ty1, 2.4, 0, Math.PI * 2);
        ctx.arc(t.tx2, t.ty2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawParkingBay(ctx, bay, ps, holdProgress, time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
      let stroke = "#22c55e";
      let fill = "rgba(34, 197, 94, 0.14)";

      if (ps.readyToHold) {
        stroke = "#16a34a";
        fill = `rgba(34, 197, 94, ${0.26 + pulse * 0.12})`;
      } else if (ps.tractorInside || ps.trolleyInside) {
        stroke = "#f59e0b";
        fill = `rgba(245, 158, 11, ${0.2 + pulse * 0.08})`;
      } else {
        fill = `rgba(34, 197, 94, ${0.12 + pulse * 0.06})`;
      }

      ctx.save();
      ctx.translate(bay.x, bay.y);
      ctx.rotate((bay.angleDeg || 0) * DEG);

      const hl = bay.length / 2;
      const hw = bay.width / 2;

      // Soft bay base
      roundRectPath(ctx, -hl, -hw, bay.length, bay.width, 10);
      ctx.fillStyle = fill;
      ctx.fill();

      // Hold progress sweep fill inside bay
      if (holdProgress > 0) {
        ctx.save();
        roundRectPath(ctx, -hl + 2, -hw + 2, (bay.length - 4) * Math.min(1, holdProgress), bay.width - 4, 8);
        ctx.fillStyle = "rgba(34, 197, 94, 0.38)";
        ctx.fill();
        ctx.restore();
      }

      // Dashed bay outline
      roundRectPath(ctx, -hl, -hw, bay.length, bay.width, 10);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4.2;
      ctx.setLineDash([14, 9]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid corner brackets
      const br = 18;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 5;
      ctx.beginPath();
      // TL
      ctx.moveTo(-hl, -hw + br); ctx.lineTo(-hl, -hw); ctx.lineTo(-hl + br, -hw);
      // TR
      ctx.moveTo(hl - br, -hw); ctx.lineTo(hl, -hw); ctx.lineTo(hl, -hw + br);
      // BR
      ctx.moveTo(hl, hw - br); ctx.lineTo(hl, hw); ctx.lineTo(hl - br, hw);
      // BL
      ctx.moveTo(-hl + br, hw); ctx.lineTo(-hl, hw); ctx.lineTo(-hl, hw - br);
      ctx.stroke();

      // Clear internal sub-zones showing TROLLEY (rear) and TRACTOR (front)
      ctx.font = "900 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Divider tick showing where hitch sits
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(8, -hw + 8);
      ctx.lineTo(8, hw - 8);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = ps.trolleyInside && ps.trolleyAligned ? "#86efac" : "rgba(255,255,255,0.72)";
      ctx.fillText("TROLLEY", -hl * 0.48, 0);

      ctx.fillStyle = ps.tractorInside && ps.tractorAligned ? "#86efac" : "rgba(255,255,255,0.72)";
      ctx.fillText("TRACTOR", hl * 0.50, 0);

      // Forward heading chevron at front edge
      ctx.fillStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(hl - 6, 0);
      ctx.lineTo(hl - 20, -9);
      ctx.lineTo(hl - 20, 9);
      ctx.closePath();
      ctx.fill();

      // Small mode tag pill above bay
      ctx.save();
      ctx.fillStyle = bay.mode === "reverse" ? "#facc15" : "#22c55e";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -46, -hw - 26, 92, 20, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1d2b53";
      ctx.font = "900 10px 'Trebuchet MS', sans-serif";
      ctx.fillText(bay.mode === "reverse" ? "REVERSE IN" : "PARK HERE", 0, -hw - 16);
      ctx.restore();

      ctx.restore();
    }

    drawTrajectoryGuide(ctx, rig) {
      const { predictTrajectory } = root.TTPPhysics;
      const dir = rig.reversing ? -1 : 1;
      if (Math.abs(rig.steerAngle) < 0.03 && !rig.reversing) return;

      const { tractorPts, trolleyPts } = predictTrajectory(rig, dir, rig.reversing ? 2.4 : 1.7);

      ctx.save();
      ctx.lineCap = "round";
      ctx.setLineDash([7, 7]);
      if (dir === -1) {
        // Highlight where the TROLLEY tail will swing when reversing!
        ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        trolleyPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        const last = trolleyPts[trolleyPts.length - 1];
        if (last) {
          ctx.setLineDash([]);
          ctx.fillStyle = "#facc15";
          ctx.strokeStyle = "#1d2b53";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(last.x, last.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        tractorPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.restore();
    }

    drawArticulatedRig(ctx, rig, cargoType, options) {
      const hitBody = options.hitFlashBody;

      // 1. Subtle hitch articulation arc UNDER the joint so player clearly sees the angle!
      this.drawHitchAngleArc(ctx, rig);

      // 2. Draw TROLLEY (behind the hitch)
      this.drawTrolley(ctx, rig, cargoType, hitBody === "trolley" || hitBody === "both");

      // 3. Draw TRACTOR (ahead of the hitch)
      this.drawTractor(ctx, rig, hitBody === "tractor" || hitBody === "both");

      // 4. Draw prominent mechanical HITCH PIVOT PIN on top so joint is unmistakably clear!
      ctx.save();
      ctx.translate(rig.hitchX, rig.hitchY);
      // Jackknife pressure progress ring when forcing against the hard lock
      if (rig.jackknifePressure > 0.02 && rig.cfg) {
        const p = Math.min(1, rig.jackknifePressure / rig.cfg.jackknifeFailSec);
        ctx.strokeStyle = "rgba(239, 68, 68, 0.95)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        ctx.stroke();
      }
      // Shadow
      ctx.fillStyle = "rgba(15,23,42,0.35)";
      ctx.beginPath();
      ctx.arc(1.5, 2.5, 7.5, 0, Math.PI * 2);
      ctx.fill();
      // Outer metallic collar
      ctx.fillStyle = rig.jackknifeLocked ? "#ef4444" : (rig.jackknifeCritical ? "#f97316" : (rig.jackknifeWarn ? "#f59e0b" : "#facc15"));
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Inner steel bolt
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawHitchAngleArc(ctx, rig) {
      const absPhi = Math.abs(rig.phi);
      if (absPhi < 0.04) return;

      ctx.save();
      ctx.translate(rig.hitchX, rig.hitchY);
      const radius = 26;
      const rearDir = rig.tAngle + Math.PI;
      const trRearDir = rig.trAngle + Math.PI;
      const anticlockwise = rig.phi > 0;

      ctx.beginPath();
      ctx.arc(0, 0, radius, rearDir, trRearDir, anticlockwise);
      ctx.strokeStyle = rig.jackknifeLocked
        ? "rgba(239, 68, 68, 0.95)"
        : (rig.jackknifeWarn ? "rgba(245, 158, 11, 0.9)" : "rgba(34, 197, 94, 0.8)");
      ctx.lineWidth = rig.jackknifeWarn ? 5 : 3.5;
      ctx.lineCap = "round";
      ctx.stroke();

      // Thin dashed reference line straight behind tractor
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(rearDir) * (radius + 6), Math.sin(rearDir) * (radius + 6));
      ctx.stroke();
      ctx.restore();
    }

    drawTrolley(ctx, rig, cargoType, isHit) {
      const cfg = rig.cfg;
      ctx.save();
      ctx.translate(rig.hitchX, rig.hitchY);
      ctx.rotate(rig.trAngle);

      const bedFront = -cfg.tongueLen;
      const bedRear = -(cfg.tongueLen + cfg.trolleyLen);
      const bedW = cfg.trolleyWidth;
      const hw = bedW / 2;

      // Ground shadow
      ctx.save();
      ctx.translate(4, 6);
      roundRectPath(ctx, bedRear, -hw, cfg.trolleyLen, bedW, 5);
      ctx.fillStyle = "rgba(15, 23, 42, 0.30)";
      ctx.fill();
      ctx.restore();

      // Steel A-frame drawbar connecting strictly to the single hitch pivot (0, 0)
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 5.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bedFront - 2, -12);
      ctx.moveTo(0, 0);
      ctx.lineTo(bedFront - 2, 12);
      ctx.stroke();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bedFront - 2, 0);
      ctx.stroke();
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bedFront + 9, -7);
      ctx.lineTo(bedFront + 9, 7);
      ctx.stroke();

      // Trolley rear axle tires (dual axles visually on long/extra-long trolleys!)
      const axleX = -cfg.drawbarLen;
      if (cfg.trolleyLen >= 100) {
        drawTire(ctx, axleX - 11, -hw - 2.5, 19, 8, 0, 4);
        drawTire(ctx, axleX - 11, hw + 2.5, 19, 8, 0, 4);
        drawTire(ctx, axleX + 12, -hw - 2.5, 19, 8, 0, 4);
        drawTire(ctx, axleX + 12, hw + 2.5, 19, 8, 0, 4);
      } else {
        drawTire(ctx, axleX, -hw - 2.5, 24, 8, 0, 5);
        drawTire(ctx, axleX, hw + 2.5, 24, 8, 0, 5);
      }

      // Cargo bed outer frame
      roundRectPath(ctx, bedRear, -hw, cfg.trolleyLen, bedW, 5);
      ctx.fillStyle = isHit ? "#ef4444" : "#b45309";
      ctx.fill();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Slatted wooden side rails
      roundRectPath(ctx, bedRear + 4, -hw + 4, cfg.trolleyLen - 8, bedW - 8, 3);
      ctx.fillStyle = "#92400e";
      ctx.fill();

      // Cargo load details scaled dynamically to trolley length
      const innerLen = cfg.trolleyLen - 14;
      const rowH = (bedW - 14) / 2;
      if (cargoType === "crates") {
        const cols = Math.max(3, Math.floor(innerLen / 22));
        const cw = (innerLen - (cols - 1) * 3) / cols;
        const colors = ["#d97706", "#ca8a04", "#b45309", "#f59e0b"];
        let idx = 0;
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < cols; col++) {
            const cx = bedRear + 7 + col * (cw + 3);
            const cy = -hw + 6 + row * (rowH + 2);
            roundRectPath(ctx, cx, cy, cw, rowH, 2);
            ctx.fillStyle = colors[idx++ % colors.length];
            ctx.fill();
            ctx.strokeStyle = "#451a03";
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(cx + 2, cy + 2);
            ctx.lineTo(cx + cw - 2, cy + rowH - 2);
            ctx.stroke();
          }
        }
      } else if (cargoType === "grain") {
        const center = bedRear + cfg.trolleyLen / 2;
        const grad = ctx.createRadialGradient(center, -3, 4, center, 0, cfg.trolleyLen * 0.48);
        grad.addColorStop(0, "#fde047");
        grad.addColorStop(0.65, "#eab308");
        grad.addColorStop(1, "#a16207");
        roundRectPath(ctx, bedRear + 5, -hw + 5, cfg.trolleyLen - 10, bedW - 10, 8);
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        const cols = Math.max(2, Math.floor(innerLen / 32));
        const bw = (innerLen - (cols - 1) * 3) / cols;
        for (let col = 0; col < cols; col++) {
          for (let row = 0; row < 2; row++) {
            const bx = bedRear + 7 + col * (bw + 3);
            const by = -hw + 6 + row * (rowH + 2);
            roundRectPath(ctx, bx, by, bw, rowH, 3);
            ctx.fillStyle = "#f59e0b";
            ctx.fill();
            ctx.strokeStyle = "#92400e";
            ctx.lineWidth = 1.3;
            ctx.stroke();
            ctx.strokeStyle = "#78350f";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(bx + bw * 0.28, by); ctx.lineTo(bx + bw * 0.28, by + rowH);
            ctx.moveTo(bx + bw * 0.72, by); ctx.lineTo(bx + bw * 0.72, by + rowH);
            ctx.stroke();
          }
        }
      }

      // Cross reinforcement struts over frame edges
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.6;
      for (let x = bedRear + 16; x < bedFront - 6; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, -hw); ctx.lineTo(x, -hw + 4);
        ctx.moveTo(x, hw - 4); ctx.lineTo(x, hw);
        ctx.stroke();
      }

      // Rear reflectors & brake lights
      const brakeGlow = rig.braking ? "#ff2a2a" : "#991b1b";
      ctx.fillStyle = brakeGlow;
      ctx.fillRect(bedRear - 1, -hw + 4, 4, 8);
      ctx.fillRect(bedRear - 1, hw - 12, 4, 8);
      if (rig.reversing && rig.speed < -1) {
        ctx.fillStyle = "#fef9c3";
        ctx.fillRect(bedRear - 1, -hw + 13, 3.5, 4.5);
        ctx.fillRect(bedRear - 1, hw - 17.5, 3.5, 4.5);
      }

      ctx.restore();
    }

    drawTractor(ctx, rig, isHit) {
      const cfg = rig.cfg;
      ctx.save();
      ctx.translate(rig.tx, rig.ty);
      ctx.rotate(rig.tAngle);

      const xRear = -cfg.tractorRearOverhang;
      const xFront = cfg.tractorFrontOverhang;
      const len = cfg.tractorLen;
      const hw = cfg.tractorWidth / 2;

      // Ground shadow
      ctx.save();
      ctx.translate(4, 6);
      roundRectPath(ctx, xRear, -hw - 2, len, cfg.tractorWidth + 4, 9);
      ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
      ctx.fill();
      ctx.restore();

      // Headlight warm glow cones
      const grad = ctx.createLinearGradient(xFront, 0, xFront + 88, 0);
      grad.addColorStop(0, "rgba(254, 249, 195, 0.34)");
      grad.addColorStop(1, "rgba(254, 249, 195, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(xFront - 2, -13);
      ctx.lineTo(xFront + 88, -36);
      ctx.lineTo(xFront + 88, 36);
      ctx.lineTo(xFront - 2, 13);
      ctx.closePath();
      ctx.fill();

      // Heavy steel rear hitch bracket extending back to (-cfg.hitchOffset, 0)
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -cfg.hitchOffset - 2, -5, 14, 10, 3);
      ctx.fill();
      ctx.stroke();

      // BIG REAR TRACTOR TIRES
      drawTire(ctx, 0, -hw - 4.5, 28, 12, 0, 6);
      drawTire(ctx, 0, hw + 4.5, 28, 12, 0, 6);

      // Front steering tires (visibly pivot with rig.steerAngle!)
      drawTire(ctx, cfg.wheelbase, -hw + 0.5, 17, 7.5, rig.steerAngle, 4);
      drawTire(ctx, cfg.wheelbase, hw - 0.5, 17, 7.5, rig.steerAngle, 4);

      // Subtle wheel-direction pointer ahead of tractor when steering
      if (Math.abs(rig.steerAngle) > 0.05) {
        ctx.save();
        ctx.translate(cfg.wheelbase, 0);
        ctx.rotate(rig.steerAngle);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(26, 0);
        ctx.stroke();
        ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
        ctx.beginPath();
        ctx.moveTo(30, 0);
        ctx.lineTo(23, -4);
        ctx.lineTo(23, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Rear fenders wrapping large rear tires
      ctx.fillStyle = isHit ? "#dc2626" : "#15803d";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -13, -hw - 1, 27, 7, 3);
      ctx.fill(); ctx.stroke();
      roundRectPath(ctx, -13, hw - 6, 27, 7, 3);
      ctx.fill(); ctx.stroke();

      // Main narrow tractor engine hood + chassis
      const bodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
      if (isHit) {
        bodyGrad.addColorStop(0, "#f87171");
        bodyGrad.addColorStop(1, "#b91c1c");
      } else {
        bodyGrad.addColorStop(0, "#2da85f");
        bodyGrad.addColorStop(0.5, "#228b4e");
        bodyGrad.addColorStop(1, "#166534");
      }
      roundRectPath(ctx, xRear + 2, -14, len - 2, 28, 7);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.3;
      ctx.stroke();

      // Distinct yellow tractor hood stripe & front grille
      roundRectPath(ctx, 20, -10.5, 36, 21, 4);
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Hood center crease & air vents
      ctx.fillStyle = "#15803d";
      roundRectPath(ctx, 24, -6, 28, 12, 2.5);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1.2;
      for (let vx = 30; vx <= 46; vx += 5) {
        ctx.beginPath();
        ctx.moveTo(vx, -4);
        ctx.lineTo(vx, 4);
        ctx.stroke();
      }

      // Front bumper weight bar
      roundRectPath(ctx, xFront - 3, -13, 6, 26, 2);
      ctx.fillStyle = "#334155";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Headlights
      ctx.fillStyle = "#fef9c3";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(xFront - 1, -9, 3.3, 0, Math.PI * 2);
      ctx.arc(xFront - 1, 9, 3.3, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Tractor Cab Roof / Canopy with windshield highlight
      roundRectPath(ctx, -10, -13.5, 29, 27, 5);
      ctx.fillStyle = isHit ? "#b91c1c" : "#166534";
      ctx.fill();
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cab skylight / windshield glare
      roundRectPath(ctx, 11, -10.5, 6, 21, 2);
      ctx.fillStyle = "#bae6fd";
      ctx.fill();
      roundRectPath(ctx, -7, -10, 15, 20, 3);
      ctx.fillStyle = "#14532d";
      ctx.fill();
      // Roof beacon light
      ctx.fillStyle = rig.reversing ? "#facc15" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(-1, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Vertical exhaust stack
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(34, -9, 3.6, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Rear brake & reverse lights on fenders
      ctx.fillStyle = rig.braking ? "#ff2a2a" : "#991b1b";
      ctx.fillRect(-13.5, -hw + 0.5, 3, 5.5);
      ctx.fillRect(-13.5, hw - 6, 3, 5.5);

      ctx.restore();
    }

    drawObstacle(ctx, ob) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.rotate((ob.angleDeg || 0) * DEG);

      if (ob.type === "fence") {
        // Shadow
        ctx.fillStyle = "rgba(15,23,42,0.22)";
        ctx.fillRect(-ob.w / 2 + 3, -ob.h / 2 + 4, ob.w, ob.h);
        // Wooden rails
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 3);
        ctx.fillStyle = "#a16207";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Fence posts
        ctx.fillStyle = "#713f12";
        const vertical = ob.h > ob.w;
        const span = vertical ? ob.h : ob.w;
        const count = Math.max(2, Math.floor(span / 52) + 1);
        for (let i = 0; i < count; i++) {
          const p = -span / 2 + (span / (count - 1)) * i;
          if (vertical) {
            ctx.fillRect(-ob.w / 2 - 2, p - 4, ob.w + 4, 8);
          } else {
            ctx.fillRect(p - 4, -ob.h / 2 - 2, 8, ob.h + 4);
          }
        }
      } else if (ob.type === "wall") {
        ctx.fillStyle = "rgba(15,23,42,0.26)";
        ctx.fillRect(-ob.w / 2 + 4, -ob.h / 2 + 5, ob.w, ob.h);
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 5);
        ctx.fillStyle = "#64748b";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Hazard coping stripe
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(-ob.w / 2 + 4, -ob.h / 2 + 4, ob.w - 8, 5);
      } else if (ob.type === "barn") {
        ctx.fillStyle = "rgba(15,23,42,0.30)";
        roundRectPath(ctx, -ob.w / 2 + 6, -ob.h / 2 + 8, ob.w, ob.h, 6);
        ctx.fill();
        // Red barn pitched roof
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 6);
        ctx.fillStyle = "#b91c1c";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 3;
        ctx.stroke();
        // Roof ridge shade
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        if (ob.w >= ob.h) {
          ctx.fillRect(-ob.w / 2 + 3, 0, ob.w - 6, ob.h / 2 - 3);
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-ob.w / 2 + 4, 0);
          ctx.lineTo(ob.w / 2 - 4, 0);
          ctx.stroke();
        } else {
          ctx.fillRect(0, -ob.h / 2 + 3, ob.w / 2 - 3, ob.h - 6);
          ctx.strokeStyle = "#f8fafc";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -ob.h / 2 + 4);
          ctx.lineTo(0, ob.h / 2 - 4);
          ctx.stroke();
        }
        if (ob.label) {
          ctx.fillStyle = "#fef2f2";
          ctx.font = "900 13px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(ob.label, 0, ob.h > ob.w ? 0 : -ob.h * 0.22);
        }
      } else if (ob.type === "hay") {
        ctx.fillStyle = "rgba(15,23,42,0.22)";
        roundRectPath(ctx, -ob.w / 2 + 4, -ob.h / 2 + 5, ob.w, ob.h, 6);
        ctx.fill();
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 6);
        ctx.fillStyle = "#eab308";
        ctx.fill();
        ctx.strokeStyle = "#854d0e";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Straw twine lines
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 2;
        for (let x = -ob.w / 2 + 22; x < ob.w / 2 - 12; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, -ob.h / 2 + 2);
          ctx.lineTo(x, ob.h / 2 - 2);
          ctx.stroke();
        }
      } else if (ob.type === "roundBale") {
        ctx.fillStyle = "rgba(15,23,42,0.24)";
        ctx.beginPath(); ctx.arc(4, 5, ob.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#eab308";
        ctx.strokeStyle = "#854d0e";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Spiral lines
        ctx.strokeStyle = "#a16207";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, ob.r * 0.62, 0, Math.PI * 1.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, ob.r * 0.30, 0.8, Math.PI * 2.2); ctx.stroke();
      } else if (ob.type === "tree") {
        ctx.fillStyle = "rgba(15,23,42,0.20)";
        ctx.beginPath(); ctx.arc(5, 7, ob.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#15803d";
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#22c55e";
        ctx.beginPath(); ctx.arc(-ob.r * 0.22, -ob.r * 0.2, ob.r * 0.62, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath(); ctx.arc(-ob.r * 0.32, -ob.r * 0.28, ob.r * 0.32, 0, Math.PI * 2); ctx.fill();
      } else if (ob.type === "silo") {
        ctx.fillStyle = "rgba(15,23,42,0.28)";
        ctx.beginPath(); ctx.arc(6, 8, ob.r, 0, Math.PI * 2); ctx.fill();
        const grad = ctx.createRadialGradient(-ob.r * 0.25, -ob.r * 0.25, 4, 0, 0, ob.r);
        grad.addColorStop(0, "#f1f5f9");
        grad.addColorStop(0.65, "#94a3b8");
        grad.addColorStop(1, "#475569");
        ctx.fillStyle = grad;
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Radial metal roof seams
        ctx.strokeStyle = "rgba(29,43,83,0.28)";
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * ob.r, Math.sin(a) * ob.r);
          ctx.stroke();
        }
        ctx.fillStyle = "#475569";
        ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      } else if (ob.type === "cone") {
        ctx.fillStyle = "rgba(15,23,42,0.24)";
        ctx.beginPath(); ctx.arc(2, 3, ob.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f97316";
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, 0, ob.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(0, 0, ob.r * 0.56, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f97316";
        ctx.beginPath(); ctx.arc(0, 0, ob.r * 0.28, 0, Math.PI * 2); ctx.fill();
      } else if (ob.type === "barrier") {
        ctx.fillStyle = "rgba(15,23,42,0.24)";
        ctx.fillRect(-ob.w / 2 + 3, -ob.h / 2 + 4, ob.w, ob.h);
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 3);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Diagonal red hazard stripes
        ctx.save();
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w, ob.h, 3);
        ctx.clip();
        ctx.fillStyle = "#ef4444";
        const span = Math.max(ob.w, ob.h);
        if (ob.w >= ob.h) {
          for (let x = -span; x < span; x += 26) {
            ctx.beginPath();
            ctx.moveTo(x, -ob.h); ctx.lineTo(x + 12, -ob.h);
            ctx.lineTo(x + 2, ob.h); ctx.lineTo(x - 10, ob.h);
            ctx.closePath(); ctx.fill();
          }
        } else {
          for (let y = -span; y < span; y += 26) {
            ctx.beginPath();
            ctx.moveTo(-ob.w, y); ctx.lineTo(ob.w, y + 6);
            ctx.lineTo(ob.w, y + 18); ctx.lineTo(-ob.w, y + 12);
            ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      } else if (ob.type === "parkedTractor") {
        ctx.fillStyle = "rgba(15,23,42,0.28)";
        roundRectPath(ctx, -ob.w / 2 + 4, -ob.h / 2 + 5, ob.w, ob.h, 8);
        ctx.fill();
        drawTire(ctx, -20, -21, 24, 10, 0, 4);
        drawTire(ctx, -20, 21, 24, 10, 0, 4);
        drawTire(ctx, 24, -17, 15, 7, 0, 3);
        drawTire(ctx, 24, 17, 15, 7, 0, 3);
        roundRectPath(ctx, -ob.w / 2, -14, ob.w, 28, 6);
        ctx.fillStyle = ob.color || "#c8431e";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        roundRectPath(ctx, -26, -12, 24, 24, 4);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fill();
      } else if (ob.type === "parkedTruck") {
        ctx.fillStyle = "rgba(15,23,42,0.30)";
        roundRectPath(ctx, -ob.w / 2 + 5, -ob.h / 2 + 6, ob.w, ob.h, 6);
        ctx.fill();
        // Cargo box
        roundRectPath(ctx, -ob.w / 2, -ob.h / 2, ob.w * 0.72, ob.h, 5);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        ctx.strokeStyle = "#1d2b53";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Cab
        roundRectPath(ctx, ob.w * 0.22, -ob.h / 2 + 2, ob.w * 0.28, ob.h - 4, 5);
        ctx.fillStyle = ob.color || "#3b82f6";
        ctx.fill();
        ctx.stroke();
        // Windshield
        roundRectPath(ctx, ob.w * 0.36, -ob.h / 2 + 6, 10, ob.h - 12, 2);
        ctx.fillStyle = "#bae6fd";
        ctx.fill();
      }

      ctx.restore();
    }

    drawParticles(ctx) {
      for (let i = 0; i < this.smoke.length; i++) {
        const s = this.smoke[i];
        ctx.globalAlpha = Math.max(0, (s.life / s.maxLife) * 0.38);
        ctx.fillStyle = "#cbd5e1";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        ctx.globalAlpha = Math.max(0, (d.life / d.maxLife) * 0.65);
        ctx.fillStyle = "#f5d0a9";
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.min(1, c.life);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.66);
        ctx.restore();
      }
    }

    drawOffscreenTargetArrow(ctx, bay) {
      const sx = (bay.x - this.cam.x) * this.cam.zoom + this.viewW / 2;
      const sy = (bay.y - this.cam.y) * this.cam.zoom + this.viewH / 2;
      const pad = 42;
      if (sx >= pad && sx <= this.viewW - pad && sy >= pad && sy <= this.viewH - pad) return;

      const cx = this.viewW / 2;
      const cy = this.viewH / 2;
      const ang = Math.atan2(sy - cy, sx - cx);
      const ax = Math.max(pad, Math.min(this.viewW - pad, sx));
      const ay = Math.max(pad + 46, Math.min(this.viewH - pad - 46, sy));

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = "#22c55e";
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  root.TTPRenderer = TractorRenderer;
})(typeof window !== "undefined" ? window : globalThis);
