/* ============================================================================
   Balloon Rise — Colourful Cartoon Canvas 2D Renderer
   Supports 10 parallax environments, 14 balloon skins, weather, trails,
   shields, checkpoints, goal arch, particles, and floating popups.
   ============================================================================ */
(function (root) {
  "use strict";

  const D = root.BalloonData;

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  function hexToRgb(hex) {
    const h = String(hex || "#f43f5e").replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function lerpColor(a, b, t) {
    const c1 = hexToRgb(a);
    const c2 = hexToRgb(b);
    const r = Math.round(c1.r + (c2.r - c1.r) * t);
    const g = Math.round(c1.g + (c2.g - c1.g) * t);
    const bl = Math.round(c1.b + (c2.b - c1.b) * t);
    return `rgb(${r},${g},${bl})`;
  }

  function drawBackground(ctx, w, h, env, cameraY, time, weather, reducedMotion) {
    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, env.skyTop);
    skyGrad.addColorStop(0.55, env.skyMid);
    skyGrad.addColorStop(1, env.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Underwater sunbeams
    if (env.isUnderwater) {
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const bx = ((i * w) / 4.2 + Math.sin(time * 0.4 + i) * 30);
        const bg = ctx.createLinearGradient(bx, 0, bx + 40, h * 0.85);
        bg.addColorStop(0, "rgba(186, 230, 253, 0.25)");
        bg.addColorStop(1, "rgba(186, 230, 253, 0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(bx - 24, 0);
        ctx.lineTo(bx + 44, 0);
        ctx.lineTo(bx + 120, h * 0.85);
        ctx.lineTo(bx - 10, h * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Sun / Moon / Planet
    const sunX = w * 0.78;
    const sunY = h * 0.2;
    const sunR = Math.min(54, Math.max(32, w * 0.065));
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 2.4);
    glow.addColorStop(0, env.sunGlow);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = env.sunColor;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    if (env.id === "night_sky") {
      ctx.fillStyle = env.skyMid;
      ctx.beginPath();
      ctx.arc(sunX + sunR * 0.38, sunY - sunR * 0.14, sunR * 0.82, 0, Math.PI * 2);
      ctx.fill();
    } else if (env.isSpace) {
      // Saturn ring
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(-0.3);
      ctx.strokeStyle = "rgba(196, 181, 253, 0.75)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(0, 0, sunR * 1.75, sunR * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Night/Space twinkling stars
    if (env.isNight || weather === "stars") {
      ctx.save();
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 197.3) % 1000) / 1000 * w;
        const sy = (((i * 313.7 + cameraY * 0.08) % (h + 40)) + h + 40) % (h + 40) - 20;
        const twinkle = reducedMotion ? 0.75 : (0.45 + 0.55 * Math.sin(time * 2.6 + i * 1.7));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = i % 5 === 0 ? "#fde047" : "#ffffff";
        ctx.beginPath();
        ctx.arc(sx, sy, i % 6 === 0 ? 2.6 : 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Rainbow arc in Rainbow World
    if (env.groundType === "rainbow") {
      ctx.save();
      ctx.globalAlpha = 0.28;
      const colors = ["#ef4444", "#f97316", "#facc15", "#22c55e", "#38bdf8", "#8b5cf6"];
      const ry = h * 0.75 + (cameraY * 0.04) % 240;
      const baseR = Math.min(w, h) * 0.72;
      colors.forEach((c, idx) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.arc(w * 0.5, ry, baseR - idx * 18, Math.PI, 0);
        ctx.stroke();
      });
      ctx.restore();
    }

    // Parallax fluffy clouds
    const cloudCount = 7;
    for (let i = 0; i < cloudCount; i++) {
      const layer = i % 2 === 0 ? 0.14 : 0.26;
      const drift = reducedMotion ? 0 : time * (10 + layer * 28);
      const cx = (((i * 230 + drift) % (w + 220)) + (w + 220)) % (w + 220) - 110;
      const cy = (((i * 155 + cameraY * layer) % (h + 180)) + (h + 180)) % (h + 180) - 90;
      const sc = i % 2 === 0 ? 0.85 : 1.2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.fillStyle = env.cloudColor;
      ctx.globalAlpha = env.isSpace ? 0.25 : env.isUnderwater ? 0.35 : 0.86;
      if (env.isUnderwater) {
        // Distant floating bubbles
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-26, 6, 20, 0, Math.PI * 2);
        ctx.arc(0, -6, 28, 0, Math.PI * 2);
        ctx.arc(28, 6, 20, 0, Math.PI * 2);
        ctx.arc(10, 10, 18, 0, Math.PI * 2);
        ctx.arc(-10, 10, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Distant horizon scenery (scrolls downward as balloon climbs from start!)
    const groundShift = Math.min(h * 0.9, cameraY * 0.42);
    if (groundShift < h * 0.72) {
      drawHorizonLayer(ctx, w, h + groundShift, env);
    }

    // Weather overlays (rain, snow, sparkles, wind, bubbles)
    if (!reducedMotion) {
      drawWeather(ctx, w, h, weather, time);
    }
  }

  function drawHorizonLayer(ctx, w, baseY, env) {
    ctx.save();
    // Far hills/mountains
    ctx.fillStyle = env.farColor;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    if (env.groundType === "mountains" || env.groundType === "snow_peaks") {
      const peaks = 5;
      for (let i = 0; i <= peaks; i++) {
        const px = (i / peaks) * w;
        const py = baseY - (i % 2 === 0 ? 130 : 225);
        ctx.lineTo(px, py);
      }
    } else {
      for (let x = 0; x <= w + 40; x += 40) {
        ctx.lineTo(x, baseY - 125 - Math.sin(x * 0.008) * 42);
      }
    }
    ctx.lineTo(w, baseY + 60);
    ctx.lineTo(0, baseY + 60);
    ctx.closePath();
    ctx.fill();

    // Snow caps
    if (env.groundType === "snow_peaks") {
      ctx.fillStyle = "#ffffff";
      const peaks = 5;
      for (let i = 1; i < peaks; i += 2) {
        const px = (i / peaks) * w;
        const py = baseY - 225;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 34, py + 48);
        ctx.lineTo(px - 10, py + 38);
        ctx.lineTo(px + 10, py + 50);
        ctx.lineTo(px + 34, py + 46);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Near layer
    ctx.fillStyle = env.nearColor;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= w + 40; x += 40) {
      ctx.lineTo(x, baseY - 58 - Math.cos(x * 0.011 + 1.2) * 24);
    }
    ctx.lineTo(w, baseY + 80);
    ctx.lineTo(0, baseY + 80);
    ctx.closePath();
    ctx.fill();

    // Candy lollipops on horizon
    if (env.groundType === "candy") {
      for (let i = 0; i < 4; i++) {
        const lx = w * (0.16 + i * 0.22);
        const ly = baseY - 62;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly - 58);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? "#fb7185" : "#38bdf8";
        ctx.beginPath();
        ctx.arc(lx, ly - 70, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(lx, ly - 70, 10, 0, Math.PI * 1.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawWeather(ctx, w, h, weather, time) {
    ctx.save();
    if (weather === "rain") {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 73 + time * 140) % (w + 60)) - 30;
        const ry = ((i * 119 + time * 520) % (h + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 18);
        ctx.stroke();
      }
    } else if (weather === "snow") {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 34; i++) {
        const sx = ((i * 97 + Math.sin(time + i) * 35) % w + w) % w;
        const sy = ((i * 131 + time * (55 + (i % 4) * 18)) % (h + 20)) - 10;
        ctx.beginPath();
        ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === "wind") {
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 12; i++) {
        const wx = ((i * 180 + time * 320) % (w + 180)) - 90;
        const wy = ((i * 97) % h);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 65, wy + Math.sin(time * 3 + i) * 6);
        ctx.stroke();
      }
    } else if (weather === "bubbles") {
      for (let i = 0; i < 20; i++) {
        const bx = ((i * 113 + Math.sin(time * 1.5 + i) * 20) % w + w) % w;
        const by = h - (((i * 89 + time * (45 + (i % 3) * 16)) % (h + 30)) - 15);
        ctx.strokeStyle = "rgba(224,242,254,0.65)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 4 + (i % 5) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (weather === "sparkles") {
      for (let i = 0; i < 18; i++) {
        const sx = (i * 141) % w;
        const sy = ((i * 107 + time * 30) % h);
        const alpha = 0.25 + 0.6 * Math.abs(Math.sin(time * 2.5 + i));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = i % 2 === 0 ? "#fef08a" : "#ffffff";
        drawStarShape(ctx, sx, sy, 4, 5.5, 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawWindZone(ctx, z, w, screenY, time) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, screenY, 0, screenY + z.h);
    grad.addColorStop(0, "rgba(186,230,253,0)");
    grad.addColorStop(0.5, "rgba(186,230,253,0.22)");
    grad.addColorStop(1, "rgba(186,230,253,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, screenY, w, z.h);

    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const yy = screenY + 26 + (i / 5) * (z.h - 52);
      const speed = 220 * z.dir;
      const xx = (((i * 140 + time * speed) % (w + 100)) + (w + 100)) % (w + 100) - 50;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx + 44 * z.dir, yy);
      ctx.moveTo(xx + 32 * z.dir, yy - 7);
      ctx.lineTo(xx + 44 * z.dir, yy);
      ctx.lineTo(xx + 32 * z.dir, yy + 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawObstacle(ctx, ob, sx, sy, time) {
    ctx.save();
    ctx.translate(sx, sy);

    const hw = ob.w / 2;
    const hh = ob.h / 2;

    switch (ob.type) {
      case "wooden_box": {
        roundRectPath(ctx, -hw, -hh, ob.w, ob.h, 7);
        ctx.fillStyle = "#d97706";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#78350f";
        ctx.stroke();
        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-hw + 6, -hh + 6);
        ctx.lineTo(hw - 6, hh - 6);
        ctx.moveTo(hw - 6, -hh + 6);
        ctx.lineTo(-hw + 6, hh - 6);
        ctx.stroke();
        roundRectPath(ctx, -hw + 5, -hh + 5, ob.w - 10, ob.h - 10, 4);
        ctx.stroke();
        break;
      }

      case "glass_block": {
        roundRectPath(ctx, -hw, -hh, ob.w, ob.h, 7);
        ctx.fillStyle = "rgba(186, 230, 253, 0.72)";
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#38bdf8";
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath();
        ctx.moveTo(-hw + 8, -hh + 4);
        ctx.lineTo(-hw + 22, -hh + 4);
        ctx.lineTo(-hw + 4, hh - 6);
        ctx.lineTo(-hw + 4, hh - 18);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case "ice_block": {
        roundRectPath(ctx, -hw, -hh, ob.w, ob.h, 9);
        ctx.fillStyle = "#bae6fd";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#0284c7";
        ctx.stroke();
        ctx.strokeStyle = "#e0f2fe";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-hw + 8, -hh + 10);
        ctx.lineTo(hw - 16, -hh + 10);
        ctx.moveTo(-hw + 14, hh - 11);
        ctx.lineTo(hw - 10, hh - 11);
        ctx.stroke();
        break;
      }

      case "paper_wall": {
        roundRectPath(ctx, -hw, -hh, ob.w, ob.h, 4);
        ctx.fillStyle = "#fef9c3";
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ca8a04";
        ctx.setLineDash([7, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "#fde047";
        ctx.beginPath();
        ctx.moveTo(-hw + 8, 0);
        ctx.lineTo(hw - 8, 0);
        ctx.stroke();
        break;
      }

      case "bubble_wall": {
        const r = Math.min(hw, hh);
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 4, 0, 0, r);
        g.addColorStop(0, "rgba(255,255,255,0.92)");
        g.addColorStop(0.55, "rgba(125,211,252,0.45)");
        g.addColorStop(1, "rgba(167,139,250,0.68)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r + Math.sin(time * 4 + ob.phase) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.16, r * 0.28, -0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "thin_branch": {
        roundRectPath(ctx, -hw, -6, ob.w, 12, 6);
        ctx.fillStyle = "#92400e";
        ctx.fill();
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Cute green leaves
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.ellipse(-hw + 22, -10, 9, 5, -0.5, 0, Math.PI * 2);
        ctx.ellipse(hw - 26, 9, 9, 5, 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "spikes": {
        roundRectPath(ctx, -hw, 2, ob.w, hh - 2, 4);
        ctx.fillStyle = "#475569";
        ctx.fill();
        const teeth = 4;
        const tw = ob.w / teeth;
        for (let i = 0; i < teeth; i++) {
          const tx = -hw + i * tw;
          ctx.fillStyle = "#f1f5f9";
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx + 2, 4);
          ctx.lineTo(tx + tw / 2, -hh - 2);
          ctx.lineTo(tx + tw - 2, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case "thorny_branch": {
        roundRectPath(ctx, -hw, -7, ob.w, 14, 7);
        ctx.fillStyle = "#581c87";
        ctx.fill();
        ctx.strokeStyle = "#1e1b4b";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#ef4444";
        for (let x = -hw + 14; x < hw - 10; x += 22) {
          ctx.beginPath();
          ctx.moveTo(x - 5, -7);
          ctx.lineTo(x, -16);
          ctx.lineTo(x + 5, -7);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x - 5, 7);
          ctx.lineTo(x, 16);
          ctx.lineTo(x + 5, 7);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }

      case "cactus": {
        ctx.fillStyle = "#16a34a";
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, -12, -hh, 24, ob.h, 12);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, -hw, -8, 18, 22, 8);
        ctx.fill();
        ctx.stroke();
        roundRectPath(ctx, hw - 18, -16, 18, 24, 8);
        ctx.fill();
        ctx.stroke();
        // Little pink flower + spines
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(0, -hh - 2, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 1.6;
        [-8, 0, 8].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(ox, -8);
          ctx.lineTo(ox + (ox < 0 ? -5 : 5), -11);
          ctx.moveTo(ox, 12);
          ctx.lineTo(ox + (ox < 0 ? -5 : 5), 10);
          ctx.stroke();
        });
        break;
      }

      case "bird": {
        const dir = ob.vx >= 0 ? 1 : -1;
        const flap = Math.sin(time * 12 + ob.phase) * 11;
        ctx.scale(dir, 1);
        ctx.fillStyle = "#ef4444";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 2, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Flapping wing
        ctx.fillStyle = "#fca5a5";
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-14, -18 + flap, 6, -10 + flap * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Beak
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(20, -2);
        ctx.lineTo(31, 3);
        ctx.lineTo(20, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Eye
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(10, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "rotating_blade": {
        ctx.rotate(ob.angle || time * 3.4);
        ctx.fillStyle = "#cbd5e1";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(-6, -10);
          ctx.lineTo(0, -hw);
          ctx.lineTo(8, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "fire_ball": {
        const pulse = 1 + Math.sin(time * 9 + ob.phase) * 0.08;
        ctx.scale(pulse, pulse);
        const fg = ctx.createRadialGradient(0, 0, 4, 0, 0, hw + 4);
        fg.addColorStop(0, "#fef08a");
        fg.addColorStop(0.55, "#f97316");
        fg.addColorStop(1, "rgba(239,68,68,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, hw + 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(0, 0, hw * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(-2, -2, hw * 0.42, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case "lightning_cloud": {
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-22, 2, 18, 0, Math.PI * 2);
        ctx.arc(0, -8, 22, 0, Math.PI * 2);
        ctx.arc(24, 2, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Animated lightning bolt
        const showBolt = Math.sin(time * 5 + ob.phase) > 0.1;
        if (showBolt) {
          ctx.fillStyle = "#fde047";
          ctx.strokeStyle = "#ca8a04";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(2, 6);
          ctx.lineTo(-10, 24);
          ctx.lineTo(0, 24);
          ctx.lineTo(-8, 42);
          ctx.lineTo(12, 19);
          ctx.lineTo(2, 19);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case "moving_cloud": {
        ctx.fillStyle = "#f1f5f9";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-28, 4, 18, 0, Math.PI * 2);
        ctx.arc(0, -6, 22, 0, Math.PI * 2);
        ctx.arc(28, 4, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case "windmill": {
        ctx.rotate(ob.angle || time * 1.6);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          roundRectPath(ctx, -6, -hw, 12, hw - 8, 5);
          ctx.fillStyle = i % 2 === 0 ? "#f8fafc" : "#fbbf24";
          ctx.fill();
          ctx.strokeStyle = "#1e293b";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case "moving_platform": {
        roundRectPath(ctx, -hw, -hh, ob.w, ob.h, 10);
        ctx.fillStyle = "#6366f1";
        ctx.fill();
        ctx.strokeStyle = "#1e1b4b";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "#a5b4fc";
        roundRectPath(ctx, -hw + 8, -hh + 5, ob.w - 16, 6, 3);
        ctx.fill();
        break;
      }

      case "floating_rock": {
        ctx.fillStyle = "#64748b";
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-hw + 8, -hh + 6);
        ctx.lineTo(0, -hh);
        ctx.lineTo(hw - 6, -hh + 8);
        ctx.lineTo(hw, 4);
        ctx.lineTo(hw - 12, hh);
        ctx.lineTo(-hw + 14, hh - 4);
        ctx.lineTo(-hw, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.arc(-8, -6, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.restore();
  }

  function drawItem(ctx, item, sx, sy, time) {
    const bob = Math.sin(time * 4 + item.phase) * 4.5;
    ctx.save();
    ctx.translate(sx, sy + bob);

    if (item.kind === "coin") {
      const spin = 0.72 + 0.28 * Math.abs(Math.cos(time * 4.5 + item.phase));
      ctx.scale(spin, 1);
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#a16207";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(-2, -2, item.r * 0.56, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === "evo_star") {
      // Radiant Evolution Star!
      const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, item.r + 14);
      halo.addColorStop(0, "rgba(196, 181, 253, 0.95)");
      halo.addColorStop(0.55, "rgba(56, 189, 248, 0.5)");
      halo.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, item.r + 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 2.1 + item.phase);
      ctx.fillStyle = "#e879f9";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      drawStarShape(ctx, 0, 0, 6, item.r + 2, item.r * 0.45);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      drawStarShape(ctx, 0, 0, 4, item.r * 0.55, item.r * 0.2);
      ctx.fill();
    } else if (item.kind === "star") {
      ctx.rotate(Math.sin(time * 2.5 + item.phase) * 0.2);
      ctx.fillStyle = "#fde047";
      ctx.strokeStyle = "#ca8a04";
      ctx.lineWidth = 2.4;
      drawStarShape(ctx, 0, 0, 5, item.r + 2, item.r * 0.48);
      ctx.fill();
      ctx.stroke();
    } else if (item.kind === "extra_balloon") {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(5, 24, -2, 32);
      ctx.stroke();
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.ellipse(-5, -6, 3.5, 6, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 12px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+1", 0, 1);
    } else if (item.kind === "colour_orb") {
      const col = item.colourData || D.COLOUR_ORBS[0];
      if (col.isRainbow) {
        const g = ctx.createLinearGradient(-item.r, -item.r, item.r, item.r);
        g.addColorStop(0, "#f43f5e");
        g.addColorStop(0.35, "#facc15");
        g.addColorStop(0.68, "#4ade80");
        g.addColorStop(1, "#38bdf8");
        ctx.fillStyle = g;
      } else {
        const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, item.r);
        g.addColorStop(0, col.highlight);
        g.addColorStop(0.6, col.primary);
        g.addColorStop(1, col.secondary);
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      ctx.arc(0, 0, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (item.kind === "treasure_balloon" || item.kind === "mystery_box" || item.kind === "golden_event") {
      // Glowing halo
      const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, item.r + 14);
      halo.addColorStop(0, "rgba(254, 240, 138, 0.75)");
      halo.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, item.r + 14, 0, Math.PI * 2);
      ctx.fill();

      roundRectPath(ctx, -item.r, -item.r, item.r * 2, item.r * 2, 12);
      ctx.fillStyle = item.kind === "golden_event" ? "#facc15" : item.kind === "mystery_box" ? "#a855f7" : "#f97316";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = "22px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.kind === "golden_event" ? "👑" : item.kind === "mystery_box" ? "🎁" : "💎", 0, 1);
    } else {
      // Standard power-up badge
      const meta = D.POWERUPS[item.kind];
      const col = meta ? meta.color : "#38bdf8";
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, item.r + 10);
      glow.addColorStop(0, col);
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, item.r + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(meta ? meta.icon : "✨", 0, 1);
    }

    ctx.restore();
  }

  function drawPlayerBalloon(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Invulnerability blink
    if (p.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0 && !p.ghostTimer && !p.rainbowTimer) {
      ctx.globalAlpha = 0.52;
    }
    if (p.ghostTimer > 0) {
      ctx.globalAlpha = 0.55 + Math.sin(time * 8) * 0.12;
    }

    // Tilt smoothly with horizontal velocity + gentle float wobble
    const wobble = Math.sin(time * 3.8) * 0.045;
    const tilt = Math.max(-0.28, Math.min(0.28, p.vx / 920));
    ctx.rotate(tilt + wobble);

    const rx = p.r * 0.92;
    const ry = p.r * 1.12;

    // Wings behind balloon
    if (p.wingsTimer > 0) {
      const flap = Math.sin(time * 10) * 0.18;
      ctx.save();
      ctx.fillStyle = "#f8fafc";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.scale(side, 1);
        ctx.rotate(-0.2 + flap);
        ctx.beginPath();
        ctx.moveTo(rx * 0.7, 0);
        ctx.quadraticCurveTo(rx + 26, -24, rx + 30, 4);
        ctx.quadraticCurveTo(rx + 18, 16, rx * 0.65, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    }

    // Speed trail flames/streaks
    if (p.speedTimer > 0 || p.superSpeedTimer > 0) {
      ctx.save();
      const len = p.superSpeedTimer > 0 ? 58 : 34;
      const g = ctx.createLinearGradient(0, ry + 8, 0, ry + 8 + len);
      g.addColorStop(0, p.superSpeedTimer > 0 ? "#fde047" : "#bae6fd");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, ry + 8);
      ctx.lineTo(12, ry + 8);
      ctx.lineTo(0, ry + 8 + len + Math.sin(time * 32) * 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // String
    ctx.strokeStyle = "#1d2b53";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, ry + 5);
    const sway = Math.sin(time * 5.2) * 6 - p.vx * 0.025;
    ctx.quadraticCurveTo(sway, ry + 22, -sway * 0.6, ry + 40);
    ctx.stroke();

    // Skin palette & smooth colour-orb transition
    const skin = D.getSkin(p.skinId);
    const isRainbow = (skin.pattern === "rainbow" && !p.orbOverride) || (p.orbOverride && p.orbOverride.isRainbow) || p.rainbowTimer > 0 || p.goldenEventTimer > 0;
    let primary = p.orbOverride ? p.orbOverride.primary : skin.primary;
    let secondary = p.orbOverride ? p.orbOverride.secondary : skin.secondary;
    let highlight = p.orbOverride ? p.orbOverride.highlight : skin.highlight;
    if (p.colorBlend < 1 && p.prevPrimary) {
      primary = lerpColor(p.prevPrimary, primary, p.colorBlend);
      secondary = lerpColor(p.prevSecondary, secondary, p.colorBlend);
    }

    // Knot
    ctx.fillStyle = isRainbow ? "#f472b6" : secondary;
    ctx.strokeStyle = "#1d2b53";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, ry - 1);
    ctx.lineTo(6, ry - 1);
    ctx.lineTo(0, ry + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animal ears
    if (skin.pattern === "animal_bear" || skin.pattern === "animal_panda") {
      ctx.fillStyle = skin.pattern === "animal_panda" ? "#1e293b" : secondary;
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(side * rx * 0.72, -ry * 0.72, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else if (skin.pattern === "animal_cat") {
      ctx.fillStyle = primary;
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(side * rx * 0.35, -ry * 0.88);
        ctx.lineTo(side * rx * 0.82, -ry * 1.15);
        ctx.lineTo(side * rx * 0.82, -ry * 0.56);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
    } else if (skin.pattern === "animal_bunny") {
      ctx.fillStyle = primary;
      ctx.strokeStyle = "#1d2b53";
      ctx.lineWidth = 2.5;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.ellipse(side * rx * 0.42, -ry * 1.15, 7, 18, side * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fbcfe8";
        ctx.beginPath();
        ctx.ellipse(side * rx * 0.42, -ry * 1.15, 3.5, 11, side * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = primary;
      });
    }

    // Main balloon body
    if (isRainbow) {
      const rg = ctx.createLinearGradient(-rx, -ry, rx, ry);
      const shift = (time * 0.8) % 1;
      const cols = ["#f43f5e", "#f97316", "#facc15", "#4ade80", "#38bdf8", "#a78bfa", "#f43f5e"];
      cols.forEach((c, i) => rg.addColorStop(Math.min(1, Math.max(0, (i / (cols.length - 1) + shift * 0.25) % 1)), c));
      ctx.fillStyle = rg;
    } else {
      const bg = ctx.createRadialGradient(-rx * 0.35, -ry * 0.35, p.r * 0.12, 0, 0, ry * 1.1);
      bg.addColorStop(0, highlight);
      bg.addColorStop(0.5, primary);
      bg.addColorStop(1, secondary);
      ctx.fillStyle = bg;
    }

    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#1d2b53";
    ctx.stroke();

    // Skin face/pattern details
    if (skin.pattern === "star") {
      ctx.fillStyle = "#fde047";
      drawStarShape(ctx, 0, 0, 5, p.r * 0.48, p.r * 0.22);
      ctx.fill();
    } else if (skin.pattern === "golden") {
      ctx.fillStyle = "#ffffff";
      drawStarShape(ctx, -6, -12, 4, 7, 2.5);
      ctx.fill();
      ctx.font = "16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("👑", 0, -ry - 10);
    } else if (skin.pattern === "smiley" || skin.pattern.startsWith("animal_")) {
      ctx.fillStyle = "#1e293b";
      if (skin.pattern === "animal_panda") {
        ctx.beginPath();
        ctx.ellipse(-9, -4, 7, 5, -0.2, 0, Math.PI * 2);
        ctx.ellipse(9, -4, 7, 5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-9, -4, 2.2, 0, Math.PI * 2);
        ctx.arc(9, -4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(-9, -5, 3.2, 0, Math.PI * 2);
        ctx.arc(9, -5, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, 8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Specular shine
    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.beginPath();
    ctx.ellipse(-rx * 0.42, -ry * 0.36, rx * 0.22, ry * 0.32, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Active Shield / Golden Shield / Rainbow Aura
    if (p.goldenShieldTimer > 0 || p.shieldTimer > 0 || p.rainbowTimer > 0) {
      const shieldR = ry + 12 + Math.sin(time * 7) * 2.5;
      const isGold = p.goldenShieldTimer > 0;
      const isRain = p.rainbowTimer > 0;
      ctx.strokeStyle = isGold ? "#facc15" : isRain ? "#f472b6" : "#38bdf8";
      ctx.fillStyle = isGold
        ? "rgba(250, 204, 21, 0.18)"
        : isRain
        ? "rgba(244, 114, 182, 0.16)"
        : "rgba(56, 189, 248, 0.18)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBannerLine(ctx, w, screenY, text, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(0, screenY);
    ctx.lineTo(w, screenY);
    ctx.stroke();
    ctx.setLineDash([]);

    roundRectPath(ctx, w / 2 - 95, screenY - 18, 190, 32, 16);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, screenY - 2);
    ctx.restore();
  }

  function drawFamilyBalloon(ctx, fb, time) {
    ctx.save();
    ctx.translate(fb.x, fb.y);
    ctx.rotate(Math.sin(time * 3.4 + fb.phase) * 0.08);
    const rx = 11.5;
    const ry = 14.5;

    ctx.strokeStyle = "rgba(29, 43, 83, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, ry + 2);
    ctx.quadraticCurveTo(Math.sin(time * 5 + fb.phase) * 4, ry + 12, 0, ry + 20);
    ctx.stroke();

    const meta = fb.meta || D.FAMILY_BALLOONS[0];
    if (meta.isRainbow) {
      const rg = ctx.createLinearGradient(-rx, -ry, rx, ry);
      rg.addColorStop(0, "#f43f5e");
      rg.addColorStop(0.35, "#facc15");
      rg.addColorStop(0.7, "#4ade80");
      rg.addColorStop(1, "#38bdf8");
      ctx.fillStyle = rg;
    } else {
      const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.35, 2, 0, 0, ry);
      g.addColorStop(0, meta.highlight);
      g.addColorStop(0.55, meta.primary);
      g.addColorStop(1, meta.secondary);
      ctx.fillStyle = g;
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#1d2b53";
    ctx.stroke();

    if (meta.emoji) {
      ctx.font = "11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(meta.emoji, 0, 1);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.ellipse(-4, -5, 2.5, 4.5, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCompanion(ctx, comp, time) {
    if (!comp || !comp.id || comp.id === "none") return;
    ctx.save();
    ctx.translate(comp.x, comp.y);
    const bob = Math.sin(time * 5.2) * 3;
    ctx.translate(0, bob);

    // Subtle soft glow halo so it pops gently
    const meta = D.getCompanion(comp.id);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    g.addColorStop(0, "rgba(255,255,255,0.65)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const scaleX = comp.vx < -10 ? -1 : 1;
    ctx.scale(scaleX, 1);
    ctx.fillText(meta.emoji, 0, 0);
    ctx.restore();
  }

  function drawPortal(ctx, pt, sx, sy, time) {
    const meta = D.getPortal(pt.portalId);
    const r = pt.r || 36;
    ctx.save();
    ctx.translate(sx, sy);

    // Outer radiant glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.65);
    glow.addColorStop(0, meta.color);
    glow.addColorStop(0.55, meta.color2);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Rotating vortex arcs
    ctx.save();
    ctx.rotate(time * 2.4);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 3.1);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 1.3);
    ctx.stroke();
    ctx.restore();

    // Inner swirl core
    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.65);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.5, meta.color2);
    core.addColorStop(1, meta.color);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta.emoji, 0, 1);

    // Label chip
    ctx.font = "900 11px Trebuchet MS, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#1d2b53";
    ctx.strokeText("PORTAL", 0, r + 13);
    ctx.fillStyle = "#fef08a";
    ctx.fillText("PORTAL", 0, r + 13);

    ctx.restore();
  }

  function drawSkyIsland(ctx, isl, sx, sy, time, revealBoost) {
    const meta = D.getIsland(isl.islandId);
    const pulse = 1 + Math.sin(time * 3 + isl.phase) * 0.04;
    ctx.save();
    ctx.translate(sx, sy);

    // Glowing discovery hint ring (brighter when Firefly companion is active!)
    const hintAlpha = isl.hidden ? (revealBoost ? 0.85 : 0.45 + Math.sin(time * 4) * 0.2) : 0.65;
    ctx.save();
    ctx.globalAlpha = hintAlpha;
    const hGlow = ctx.createRadialGradient(0, 0, 18, 0, 0, 74);
    hGlow.addColorStop(0, meta.color);
    hGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 74 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Floating rock underside
    ctx.fillStyle = "#92400e";
    ctx.strokeStyle = "#1d2b53";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-44, 4);
    ctx.quadraticCurveTo(-22, 34, 0, 40);
    ctx.quadraticCurveTo(22, 34, 44, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lush island top
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.ellipse(0, 2, 46, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Island landmark emoji
    ctx.font = "28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(meta.emoji, 0, -14);

    // Soft peeking cloud cover if hidden
    if (isl.hidden && !revealBoost) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-26, 2, 20, 0, Math.PI * 2);
      ctx.arc(28, 4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating glowing tag
    ctx.font = "900 11px Trebuchet MS, sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#1d2b53";
    const tag = isl.hidden ? "✨ SECRET ISLAND" : "🏝️ SKY ISLAND";
    ctx.strokeText(tag, 0, 52);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(tag, 0, 52);
    ctx.restore();
  }

  function render(ctx, w, h, state) {
    const env = D.getEnv(state.envId);
    const time = state.time;

    drawBackground(ctx, w, h, env, state.cameraY, time, state.weather, state.reducedMotion);

    // Wind zones
    state.windZones.forEach((z) => {
      const sy = h * 0.72 + (z.y - state.worldTopY);
      if (sy < h + 60 && sy + z.h > -60) {
        drawWindZone(ctx, z, w, sy, time);
      }
    });

    // Checkpoints
    if (state.mode === "level" && state.levelCfg && !state.bonusArea) {
      state.levelCfg.checkpoints.forEach((cpM) => {
        const wy = -cpM * state.pxPerMeter;
        const sy = h * 0.72 + (wy - state.worldTopY);
        if (sy > -50 && sy < h + 50) {
          drawBannerLine(ctx, w, sy, `CHECKPOINT ${cpM}m`, "#0ea5e9");
        }
      });

      // Goal finish line
      const goalY = -state.levelCfg.targetHeight * state.pxPerMeter;
      const gsy = h * 0.72 + (goalY - state.worldTopY);
      if (gsy > -60 && gsy < h + 60) {
        drawBannerLine(ctx, w, gsy, `FINISH! ${state.levelCfg.targetHeight}m`, "#16a34a");
      }
    }

    // Sky Islands (behind collectibles/player)
    if (state.islands) {
      state.islands.forEach((isl) => {
        if (isl.entered) return;
        const sy = h * 0.72 + (isl.y - state.worldTopY);
        if (sy < -110 || sy > h + 110) return;
        drawSkyIsland(ctx, isl, isl.x, sy, time, !!state.revealHidden);
      });
    }

    // Magical Portals
    if (state.portals) {
      state.portals.forEach((pt) => {
        if (pt.entered) return;
        const sy = h * 0.72 + (pt.y - state.worldTopY);
        if (sy < -90 || sy > h + 90) return;
        drawPortal(ctx, pt, pt.x, sy, time);
      });
    }

    // Collectibles
    state.items.forEach((it) => {
      if (it.collected) return;
      const sy = h * 0.72 + (it.y - state.worldTopY);
      if (sy < -60 || sy > h + 60) return;
      drawItem(ctx, it, it.x, sy, time);
    });

    // Obstacles
    state.obstacles.forEach((ob) => {
      if (ob.broken) return;
      const sy = h * 0.72 + (ob.y - state.worldTopY);
      if (sy < -90 || sy > h + 90) return;
      drawObstacle(ctx, ob, ob.x, sy, time);
    });

    // Trails
    if (state.showVfx !== false) {
      state.trails.forEach((tr) => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, tr.life / tr.maxLife);
        if (tr.kind === "stars") {
          ctx.fillStyle = tr.color;
          drawStarShape(ctx, tr.x, tr.y, 4, tr.r * 1.4, tr.r * 0.5);
          ctx.fill();
        } else {
          ctx.fillStyle = tr.color;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    // Balloon Family Followers (behind main balloon)
    if (state.familyFollowers && !state.gameOverPopped) {
      state.familyFollowers.forEach((fb) => {
        drawFamilyBalloon(ctx, fb, time);
      });
    }

    // Player balloon (world y mapped to screen) + evolution aura!
    const playerScreenY = h * 0.72 + (state.player.y - state.worldTopY);
    if (!state.gameOverPopped) {
      if (state.showVfx !== false && state.evoAuraColor) {
        ctx.save();
        const ar = state.player.r * 1.7 + Math.sin(time * 5) * 4;
        const ag = ctx.createRadialGradient(state.player.x, playerScreenY, state.player.r * 0.6, state.player.x, playerScreenY, ar);
        ag.addColorStop(0, state.evoAuraColor);
        ag.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = state.evoStage >= 6 ? 0.68 : 0.45;
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.arc(state.player.x, playerScreenY, ar, 0, Math.PI * 2);
        ctx.fill();
        if (state.evoStage >= 7) {
          ctx.globalAlpha = 0.85;
          ctx.font = "16px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("👑", state.player.x, playerScreenY - state.player.r * 1.45);
        }
        ctx.restore();
      }
      drawPlayerBalloon(ctx, Object.assign({}, state.player, { y: playerScreenY }), time);
    }

    // Active Friendly Companion
    if (state.showCompanions !== false && state.companion && !state.gameOverPopped) {
      drawCompanion(ctx, state.companion, time);
    }

    // Particles
    state.particles.forEach((pt) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      if (pt.shape === "rect") {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.r, -pt.r * 0.65, pt.r * 2, pt.r * 1.3);
      } else if (pt.shape === "ring") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, pt.r * (1 + (1 - pt.life / pt.maxLife) * 2.2), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Floating score/status popups
    state.popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = `900 ${pop.size || 18}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#1d2b53";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color || "#fef08a";
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });

    // Brief lightning / evolution / portal transition flash overlay
    if (state.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = state.flashColor
        ? state.flashColor.replace("ALPHA", String(Math.min(1, state.flashAlpha)))
        : `rgba(255,255,255,${state.flashAlpha})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Active Bonus Area (Island / Portal) top banner indicator
    if (state.bonusArea) {
      ctx.save();
      roundRectPath(ctx, w / 2 - 128, 76, 256, 30, 15);
      ctx.fillStyle = state.bonusArea.kind === "island" ? "rgba(5,150,105,0.9)" : "rgba(124,58,237,0.9)";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 13px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `${state.bonusArea.emoji} ${state.bonusArea.name} • ${Math.ceil(state.bonusArea.timeLeft)}s`,
        w / 2,
        91
      );
      ctx.restore();
    }
  }

  root.BalloonRenderer = {
    render
  };
})(window);
