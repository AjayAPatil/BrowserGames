/* ============================================================================
   Graph Paper Kids Academy — Reusable Touch & Mouse Tracing Component
   - HiDPI responsive HTML5 Canvas with graph-paper background
   - Dotted letter/number guide + optional directional arrows
   - Pointer Events (smooth touch, stylus & mouse, no page scroll)
   - Generous, kid-friendly completion feedback (not pixel-perfect!)
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const CRAYONS = ["#ff6f59", "#4cc9f0", "#52d1a0", "#9b7ede", "#ff9f43"];

  function createTracer(container, options) {
    const opts = Object.assign({
      glyph: "A",
      showArrows: true,
      color: CRAYONS[0],
      onComplete: null
    }, options || {});

    const t = window.GPKA.lang.t;
    let currentGlyph = String(opts.glyph);
    let showArrows = opts.showArrows;
    let strokeColor = opts.color;
    let drawing = false;
    let lastPt = null;
    let completed = false;
    let guideMask = [];
    let coveredSet = new Set();

    container.innerHTML = `
      <div class="tracing-widget">
        <div class="tracing-top-row">
          <div class="crayon-palette" role="group" aria-label="Crayon colors">
            ${CRAYONS.map((c, idx) => `
              <button type="button" class="crayon-dot ${idx === 0 ? "active" : ""}" data-color="${c}"
                style="background:${c}" aria-label="Color ${idx + 1}"></button>
            `).join("")}
          </div>
          <button type="button" class="filter-pill ${showArrows ? "active" : ""}" data-role="toggle-arrows">
            ➜ ${t("showArrows")}
          </button>
        </div>

        <div class="tracing-canvas-stage">
          <div class="tracing-canvas-frame">
            <canvas class="tracing-canvas" aria-label="Trace ${currentGlyph}"></canvas>
            <span class="tracing-status-badge" data-role="pct">0%</span>
          </div>
        </div>

        <div class="tracing-meter-wrap">
          <div class="tracing-meter"><div class="tracing-meter-fill" data-role="fill"></div></div>
          <span style="font-size:1.3rem" aria-hidden="true">⭐</span>
        </div>

        <div class="feedback-strip" data-role="msg">${t("tracePrompt")}</div>

        <div class="tracing-controls">
          <button type="button" class="pencil-btn pencil-btn-outline" data-role="clear">🧹 ${t("clear")}</button>
          <button type="button" class="pencil-btn pencil-btn-green" data-role="check">✨ ${t("done")}</button>
        </div>
      </div>
    `;

    const canvas = container.querySelector(".tracing-canvas");
    const ctx = canvas.getContext("2d");
    const pctEl = container.querySelector('[data-role="pct"]');
    const fillEl = container.querySelector('[data-role="fill"]');
    const msgEl = container.querySelector('[data-role="msg"]');
    const arrowsBtn = container.querySelector('[data-role="toggle-arrows"]');

    const clearBtn = container.querySelector('[data-role="clear"]');
    const checkBtn = container.querySelector('[data-role="check"]');

    // Offscreen ink layer so we can redraw background/arrows cleanly
    const inkCanvas = document.createElement("canvas");
    const inkCtx = inkCanvas.getContext("2d");
    let cssSize = 0;
    let dpr = 0;

    function computeSize() {
      const stage = canvas.parentElement;
      const stageRect = stage ? stage.getBoundingClientRect() : { width: 280, height: 280 };
      const availW = Math.floor(stageRect.width || 280);
      const nextCssSize = Math.max(150, Math.min(260, availW));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelSize = Math.round(nextCssSize * nextDpr);

      if (
        nextCssSize === cssSize &&
        nextDpr === dpr &&
        canvas.width === pixelSize &&
        canvas.height === pixelSize
      ) {
        return;
      }

      const prevCssSize = cssSize;
      let inkSnapshot = null;
      if (prevCssSize > 0 && inkCanvas.width > 0 && inkCanvas.height > 0) {
        inkSnapshot = document.createElement("canvas");
        inkSnapshot.width = inkCanvas.width;
        inkSnapshot.height = inkCanvas.height;
        inkSnapshot.getContext("2d").drawImage(inkCanvas, 0, 0);
      }

      cssSize = nextCssSize;
      dpr = nextDpr;
      const frame = canvas.parentElement;
      frame.style.width = cssSize + "px";
      frame.style.height = cssSize + "px";
      canvas.width = pixelSize;
      canvas.height = pixelSize;
      canvas.style.width = cssSize + "px";
      canvas.style.height = cssSize + "px";
      inkCanvas.width = pixelSize;
      inkCanvas.height = pixelSize;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (inkSnapshot) {
        inkCtx.drawImage(inkSnapshot, 0, 0, cssSize, cssSize);
      }
    }

    function buildGuideMask() {
      // Sample guide glyph pixels onto an offscreen small mask for forgiving coverage checking
      const mSize = 100;
      const off = document.createElement("canvas");
      off.width = mSize;
      off.height = mSize;
      const octx = off.getContext("2d");
      octx.clearRect(0, 0, mSize, mSize);
      const isDouble = currentGlyph.length > 1;
      octx.font = `900 ${isDouble ? 54 : 72}px "Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", "Mangal", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif`;
      octx.textAlign = "center";
      octx.textBaseline = "middle";
      octx.fillStyle = "#000";
      octx.fillText(currentGlyph, mSize / 2, mSize / 2 + 2);
      const data = octx.getImageData(0, 0, mSize, mSize).data;
      guideMask = [];
      coveredSet.clear();
      // Sample every 3px so every leg/stroke of the glyph is fairly represented
      for (let y = 0; y < mSize; y += 3) {
        for (let x = 0; x < mSize; x += 3) {
          const alpha = data[(y * mSize + x) * 4 + 3];
          if (alpha > 110) {
            guideMask.push({ x: x / mSize, y: y / mSize });
          }
        }
      }
    }

    function drawBackground() {
      ctx.clearRect(0, 0, cssSize, cssSize);
      // Light cream paper
      ctx.fillStyle = "#fffdf5";
      ctx.fillRect(0, 0, cssSize, cssSize);

      // Graph-paper grid
      ctx.strokeStyle = "#dceaf4";
      ctx.lineWidth = 1;
      const step = 20;
      for (let p = step; p < cssSize; p += step) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, cssSize);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(cssSize, p);
        ctx.stroke();
      }

      // Dashed horizontal writing guide lines
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = "#f2b8b5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, cssSize * 0.80);
      ctx.lineTo(cssSize - 14, cssSize * 0.80);
      ctx.stroke();
      ctx.strokeStyle = "#b7d9ed";
      ctx.beginPath();
      ctx.moveTo(14, cssSize * 0.50);
      ctx.lineTo(cssSize - 14, cssSize * 0.50);
      ctx.stroke();
      ctx.restore();

      // Dotted / hollow guide glyph (Latin + Devanagari + Shape symbols)
      const isDouble = currentGlyph.length > 1;
      const isShape = ["○", "□", "△", "▭", "☆", "♡"].includes(currentGlyph);
      const fontSize = Math.round(cssSize * (isShape ? 0.72 : isDouble ? 0.50 : 0.66));
      ctx.save();
      ctx.font = `900 ${fontSize}px "Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", "Mangal", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(180, 208, 227, 0.28)";
      ctx.fillText(currentGlyph, cssSize / 2, cssSize / 2 + cssSize * 0.02);
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#7aa2bd";
      ctx.strokeText(currentGlyph, cssSize / 2, cssSize / 2 + cssSize * 0.02);
      ctx.restore();

      // Optional directional arrows (exact case lookup so lowercase doesn't show uppercase arrows)
      if (showArrows) {
        const strokes = window.GPKA.STROKE_GUIDES && window.GPKA.STROKE_GUIDES[currentGlyph];
        if (strokes) drawArrows(strokes);
      }

      // Composite drawn ink on top
      ctx.drawImage(inkCanvas, 0, 0, cssSize, cssSize);
    }

    function drawArrows(strokes) {
      ctx.save();
      strokes.forEach((pts, idx) => {
        if (!pts || pts.length < 2) return;
        ctx.strokeStyle = "rgba(255, 111, 89, 0.58)";
        ctx.fillStyle = "rgba(255, 111, 89, 0.85)";
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        pts.forEach((p, i) => {
          const x = p[0] * cssSize;
          const y = p[1] * cssSize;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.setLineDash([]);

        // Step number dot at start of stroke
        const sx = pts[0][0] * cssSize;
        const sy = pts[0][1] * cssSize;
        ctx.beginPath();
        ctx.arc(sx, sy, 11, 0, Math.PI * 2);
        ctx.fillStyle = "#ff6f59";
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "900 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(idx + 1), sx, sy + 0.5);

        // Arrowhead at end
        const p1 = pts[pts.length - 2];
        const p2 = pts[pts.length - 1];
        const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        const ex = p2[0] * cssSize;
        const ey = p2[1] * cssSize;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 10 * Math.cos(ang - 0.5), ey - 10 * Math.sin(ang - 0.5));
        ctx.lineTo(ex - 10 * Math.cos(ang + 0.5), ey - 10 * Math.sin(ang + 0.5));
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 111, 89, 0.85)";
        ctx.fill();
      });
      ctx.restore();
    }

    function updateCoverageUI() {
      const rawPct = guideMask.length ? coveredSet.size / guideMask.length : 0;
      // Require tracing almost the whole glyph (~86%) before reaching 100%,
      // so unfinished legs/strokes never complete prematurely.
      const displayPct = Math.min(100, Math.round((rawPct / 0.86) * 100));
      pctEl.textContent = displayPct + "%";
      fillEl.style.width = displayPct + "%";

      if (displayPct >= 100 && !completed) {
        completed = true;
        msgEl.className = "feedback-strip good anim-bounce";
        msgEl.textContent = `🌟 ${t("traceDone")}`;
        window.GPKA.audio.playEffect("correct");
        window.GPKA.confetti.burst(28);
        if (typeof opts.onComplete === "function") opts.onComplete(currentGlyph);
      }
    }

    function markCoverage(x, y, deferUI) {
      const nx = x / cssSize;
      const ny = y / cssSize;
      // Match visual brush radius (11px) with slight forgiveness (~1.45x)
      // instead of an oversized circle that sweeps untraced parts of the letter.
      const radius = Math.max(0.042, Math.min(0.062, 16 / cssSize));
      const rSq = radius * radius;
      for (let i = 0; i < guideMask.length; i++) {
        if (coveredSet.has(i)) continue;
        const dx = guideMask[i].x - nx;
        const dy = guideMask[i].y - ny;
        if (dx * dx + dy * dy <= rSq) {
          coveredSet.add(i);
        }
      }
      if (!deferUI) updateCoverageUI();
    }

    function markLineCoverage(p1, p2) {
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const steps = Math.max(1, Math.ceil(dist / 8));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        markCoverage(p1.x + (p2.x - p1.x) * t, p1.y + (p2.y - p1.y) * t, true);
      }
      updateCoverageUI();
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: (e.clientX - rect.left) * (cssSize / rect.width),
        y: (e.clientY - rect.top) * (cssSize / rect.height)
      };
    }

    function onPointerDown(e) {
      e.preventDefault();
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      drawing = true;
      lastPt = getPos(e);
      inkCtx.beginPath();
      inkCtx.arc(lastPt.x, lastPt.y, 11, 0, Math.PI * 2);
      inkCtx.fillStyle = strokeColor;
      inkCtx.fill();
      markCoverage(lastPt.x, lastPt.y);
      drawBackground();
    }

    function onPointerMove(e) {
      if (!drawing) return;
      e.preventDefault();
      const pt = getPos(e);
      inkCtx.save();
      inkCtx.strokeStyle = strokeColor;
      inkCtx.lineWidth = 22;
      inkCtx.lineCap = "round";
      inkCtx.lineJoin = "round";
      inkCtx.beginPath();
      inkCtx.moveTo(lastPt.x, lastPt.y);
      inkCtx.lineTo(pt.x, pt.y);
      inkCtx.stroke();
      inkCtx.restore();
      markLineCoverage(lastPt, pt);
      lastPt = pt;
      drawBackground();
    }

    function onPointerUp(e) {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      if (canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    }

    function clear() {
      completed = false;
      coveredSet.clear();
      inkCtx.clearRect(0, 0, cssSize, cssSize);
      pctEl.textContent = "0%";
      fillEl.style.width = "0%";
      msgEl.className = "feedback-strip";
      msgEl.textContent = t("tracePrompt");
      drawBackground();
    }

    function setGlyph(glyph, nextShowArrows) {
      currentGlyph = String(glyph);
      if (typeof nextShowArrows === "boolean") {
        showArrows = nextShowArrows;
        arrowsBtn.classList.toggle("active", showArrows);
      }
      canvas.setAttribute("aria-label", "Trace " + currentGlyph);
      buildGuideMask();
      clear();
    }

    function updateLabels() {
      const tr = window.GPKA.lang.t;
      arrowsBtn.textContent = `➜ ${tr("showArrows")}`;
      if (clearBtn) clearBtn.textContent = `🧹 ${tr("clear")}`;
      if (checkBtn) checkBtn.textContent = `✨ ${tr("done")}`;
      if (completed) {
        msgEl.textContent = `🌟 ${tr("traceDone")}`;
      } else if (msgEl.classList.contains("hint")) {
        msgEl.textContent = `✏️ ${tr("traceMore")}`;
      } else {
        msgEl.textContent = tr("tracePrompt");
      }
    }

    // Wire events
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("lostpointercapture", onPointerUp);

    container.querySelectorAll(".crayon-dot").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.GPKA.audio.playEffect("tap");
        strokeColor = btn.getAttribute("data-color");
        container.querySelectorAll(".crayon-dot").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    arrowsBtn.addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      showArrows = !showArrows;
      arrowsBtn.classList.toggle("active", showArrows);
      drawBackground();
    });

    container.querySelector('[data-role="clear"]').addEventListener("click", () => {
      window.GPKA.audio.playEffect("tap");
      clear();
    });

    container.querySelector('[data-role="check"]').addEventListener("click", () => {
      const pct = parseInt(pctEl.textContent, 10) || 0;
      if (completed || pct >= 80) {
        if (!completed) {
          completed = true;
          pctEl.textContent = "100%";
          fillEl.style.width = "100%";
          msgEl.className = "feedback-strip good anim-bounce";
          msgEl.textContent = `🌟 ${t("traceDone")}`;
          window.GPKA.audio.playEffect("correct");
          window.GPKA.confetti.burst(28);
          if (typeof opts.onComplete === "function") opts.onComplete(currentGlyph);
        } else {
          window.GPKA.audio.playEffect("pop");
        }
      } else {
        window.GPKA.audio.playEffect("wrong");
        msgEl.className = "feedback-strip hint anim-wiggle";
        msgEl.textContent = `✏️ ${t("traceMore")}`;
      }
    });

    computeSize();
    buildGuideMask();
    drawBackground();

    // Defer one frame so flex layout finishes computing exact stage height
    requestAnimationFrame(() => {
      computeSize();
      drawBackground();
    });

    const destroy = () => {
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("lostpointercapture", onPointerUp);
    };

    const onResize = () => {
      if (!document.body.contains(canvas)) {
        window.removeEventListener("resize", onResize);
        return;
      }
      computeSize();
      drawBackground();
    };
    window.addEventListener("resize", onResize);

    return { setGlyph, clear, redraw: () => { computeSize(); drawBackground(); }, destroy, updateLabels };
  }

  window.GPKA.tracing = { createTracer };
})();
