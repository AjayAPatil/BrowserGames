/* ============================================================================
   Fruit Slice — Visual Effects Module
   Lightweight particle pool, golden shimmer stars, juicy splash rings,
   floating +score / COMBO popups, and smooth tapered swipe trail renderer.
   ============================================================================ */
(function (root) {
  "use strict";

  const NS = (root.FruitSlice = root.FruitSlice || {});

  function createEffects() {
    const MAX_PARTICLES = 180;
    const MAX_POPUPS = 28;
    const MAX_RINGS = 16;

    const particles = [];
    const popups = [];
    const rings = [];
    let reducedMotion = false;

    function setReducedMotion(flag) {
      reducedMotion = Boolean(flag);
    }

    function clear() {
      particles.length = 0;
      popups.length = 0;
      rings.length = 0;
    }

    function spawnJuiceBurst(x, y, color, isGolden, swipeAngle) {
      const count = reducedMotion ? (isGolden ? 10 : 6) : (isGolden ? 20 : 12);
      const baseAngle = Number.isFinite(swipeAngle) ? swipeAngle : 0;

      // Soft splash ring
      rings.push({
        x,
        y,
        r: isGolden ? 14 : 10,
        maxR: isGolden ? 74 : 50,
        color: isGolden ? "#fef08a" : color,
        life: 0,
        maxLife: isGolden ? 0.45 : 0.32
      });
      if (rings.length > MAX_RINGS) rings.shift();

      for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();
        const spread = (Math.random() - 0.5) * Math.PI * 1.45;
        const angle = baseAngle + (i % 2 === 0 ? 0 : Math.PI) + spread * 0.65;
        const speed = (isGolden ? 140 : 110) + Math.random() * (isGolden ? 210 : 165);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40 - Math.random() * 55,
          size: (isGolden ? 3.5 : 3) + Math.random() * (isGolden ? 5 : 4.8),
          color: isGolden ? (i % 3 === 0 ? "#fffbeb" : "#fde047") : color,
          isStar: isGolden && i % 2 === 0,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.36
        });
      }
    }

    function spawnPopup(x, y, text, opts) {
      const o = opts || {};
      if (popups.length >= MAX_POPUPS) popups.shift();
      popups.push({
        x,
        y,
        vy: o.vy != null ? o.vy : -72,
        text: String(text),
        subtext: o.subtext ? String(o.subtext) : "",
        color: o.color || "#fffdf5",
        size: o.size || 24,
        life: 0,
        maxLife: o.maxLife || 0.85,
        isCombo: Boolean(o.isCombo),
        isGolden: Boolean(o.isGolden)
      });
    }

    function update(dt) {
      // Update splash rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          rings.splice(i, 1);
          continue;
        }
        const t = ring.life / ring.maxLife;
        ring.r = 10 + (ring.maxR - 10) * (1 - (1 - t) * (1 - t));
      }

      // Update juice droplets & golden stars
      const gravity = 460;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += (p.isStar ? gravity * 0.25 : gravity) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
      }

      // Update floating popups
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life += dt;
        if (pop.life >= pop.maxLife) {
          popups.splice(i, 1);
          continue;
        }
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
      }
    }

    function render(ctx) {
      // Splash rings
      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        const t = ring.life / ring.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.45);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1.5, 4.5 * (1 - t));
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Juice particles & stars
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = p.color;
        if (p.isStar) {
          const r = p.size * (0.65 + 0.35 * alpha);
          ctx.translate(p.x, p.y);
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.32, -r * 0.32);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.32, r * 0.32);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.32, r * 0.32);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.32, -r * 0.32);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.55 + 0.45 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating +score & COMBO popups
      for (let i = 0; i < popups.length; i++) {
        const pop = popups[i];
        const t = pop.life / pop.maxLife;
        const alpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
        const scale = t < 0.14 ? 0.72 + (t / 0.14) * 0.36 : 1.08 - (t - 0.14) * 0.12;

        ctx.save();
        ctx.translate(pop.x, pop.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${pop.size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;

        ctx.lineWidth = 4.5;
        ctx.lineJoin = "round";
        ctx.strokeStyle = pop.isGolden ? "rgba(120, 53, 15, 0.85)" : "rgba(10, 26, 30, 0.72)";
        ctx.strokeText(pop.text, 0, 0);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, 0, 0);

        if (pop.subtext) {
          ctx.font = `800 ${Math.round(pop.size * 0.62)}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
          ctx.lineWidth = 3.5;
          ctx.strokeText(pop.subtext, 0, pop.size * 0.78);
          ctx.fillStyle = "#fef08a";
          ctx.fillText(pop.subtext, 0, pop.size * 0.78);
        }
        ctx.restore();
      }
    }

    function renderTrail(ctx, points, goldenGlowTimer, nowMs) {
      if (!points || points.length < 2) return;
      const isGolden = goldenGlowTimer > 0;
      const maxAge = 185;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const age = nowMs - b.t;
        if (age > maxAge) continue;
        const lifeFrac = Math.max(0, 1 - age / maxAge);
        const posFrac = i / (points.length - 1);
        const strength = lifeFrac * (0.35 + 0.65 * posFrac);

        // Soft outer glow
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = isGolden
          ? `rgba(253, 224, 71, ${strength * 0.58})`
          : `rgba(186, 230, 253, ${strength * 0.45})`;
        ctx.lineWidth = Math.max(2, 17 * strength);
        ctx.stroke();

        // Crisp pearly blade core
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = isGolden
          ? `rgba(255, 251, 235, ${strength * 0.96})`
          : `rgba(255, 255, 255, ${strength * 0.94})`;
        ctx.lineWidth = Math.max(1.2, 7.5 * strength);
        ctx.stroke();
      }

      ctx.restore();
    }

    return {
      setReducedMotion,
      clear,
      spawnJuiceBurst,
      spawnPopup,
      update,
      render,
      renderTrail
    };
  }

  NS.createEffects = createEffects;
})(window);
