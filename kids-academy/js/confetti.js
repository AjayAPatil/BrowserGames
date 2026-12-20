/* ============================================================================
   Graph Paper Kids Academy — Gentle Celebration Confetti & Stars
   Lightweight, smooth, auto-stops when finished.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const COLORS = ["#ff6f59", "#ffd166", "#4cc9f0", "#52d1a0", "#9b7ede", "#ff85a1"];
  let particles = [];
  let rafId = null;
  let activeCtx = null;
  let resizeListening = false;

  function resize(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function onResize() {
    const canvas = document.getElementById("confetti-canvas");
    if (canvas) activeCtx = resize(canvas);
  }

  function burst(count) {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    activeCtx = resize(canvas);
    if (!resizeListening) {
      window.addEventListener("resize", onResize);
      resizeListening = true;
    }
    const n = count || 42;
    const cx = window.innerWidth / 2;
    const cy = Math.min(window.innerHeight * 0.35, 260);
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 6;
      particles.push({
        x: cx + (Math.random() - 0.5) * 60,
        y: cy + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        size: 7 + Math.random() * 7,
        color: COLORS[i % COLORS.length],
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.2,
        life: 1,
        shape: i % 3 === 0 ? "circle" : "rect"
      });
    }
    if (!rafId) loop();
  }

  function loop() {
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) {
      rafId = null;
      return;
    }
    const ctx = activeCtx || (activeCtx = resize(canvas));
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    particles = particles.filter((p) => p.life > 0.02);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.rot += p.vrot;
      p.life -= 0.014;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      rafId = null;
      activeCtx = null;
      if (resizeListening) {
        window.removeEventListener("resize", onResize);
        resizeListening = false;
      }
    }
  }

  window.GPKA.confetti = { burst };
})();
