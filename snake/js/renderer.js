/* ============================================================================
   Graph Paper Snake — Canvas Renderer
   Offscreen cached graph-paper grid, smooth interpolated rounded snake with
   expressive eyes, animated foods with timer rings, particles, and popups.
   ============================================================================ */
(function (root) {
  'use strict';

  var SG = (root.SnakeGame = root.SnakeGame || {});

  function create(canvas) {
    var ctx = canvas.getContext('2d', { alpha: false });
    var gridCache = document.createElement('canvas');
    var gridCtx = gridCache.getContext('2d', { alpha: false });

    var cols = 20;
    var rows = 20;
    var cell = 24;
    var dpr = 1;
    var colors = {};
    var popups = [];
    var particles = [];

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      var target = document.body || document.documentElement;
      var bcs = getComputedStyle(target);
      function pick(name, fallback) {
        return (bcs.getPropertyValue(name) || cs.getPropertyValue(name) || fallback).trim() || fallback;
      }
      colors = {
        paper: pick('--paper', '#f4f8fc'),
        grid: pick('--grid', '#d9e7f3'),
        gridMajor: pick('--grid-major', '#bfd5e8'),
        marginLine: pick('--margin-line', '#f2b7b2'),
        ink: pick('--ink', '#1d2b53'),
        inkSoft: pick('--ink-soft', '#36507d'),
        inkHead: pick('--ink-head', '#152142'),
        apple: pick('--apple', '#e4572e'),
        appleEdge: pick('--apple-edge', '#b33815'),
        bonus: pick('--bonus', '#f59e0b'),
        bonusEdge: pick('--bonus-edge', '#b45309'),
        golden: pick('--golden', '#f4b400'),
        goldenEdge: pick('--golden-edge', '#9c6e00'),
        block: pick('--block', '#6c7a89'),
        blockEdge: pick('--block-edge', '#3c5178')
      };
    }

    function buildGridCache() {
      var w = cols * cell;
      var h = rows * cell;
      gridCache.width = Math.max(1, Math.round(w * dpr));
      gridCache.height = Math.max(1, Math.round(h * dpr));
      gridCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Paper background
      gridCtx.fillStyle = colors.paper;
      gridCtx.fillRect(0, 0, w, h);

      // Minor graph lines
      gridCtx.strokeStyle = colors.grid;
      gridCtx.lineWidth = 1;
      gridCtx.beginPath();
      for (var x = 1; x < cols; x++) {
        if (x % 5 === 0) continue;
        var px = x * cell + 0.5;
        gridCtx.moveTo(px, 0);
        gridCtx.lineTo(px, h);
      }
      for (var y = 1; y < rows; y++) {
        if (y % 5 === 0) continue;
        var py = y * cell + 0.5;
        gridCtx.moveTo(0, py);
        gridCtx.lineTo(w, py);
      }
      gridCtx.stroke();

      // Major graph lines every 5 cells
      gridCtx.strokeStyle = colors.gridMajor;
      gridCtx.lineWidth = 1;
      gridCtx.beginPath();
      for (var mx = 5; mx < cols; mx += 5) {
        var mpx = mx * cell + 0.5;
        gridCtx.moveTo(mpx, 0);
        gridCtx.lineTo(mpx, h);
      }
      for (var my = 5; my < rows; my += 5) {
        var mpy = my * cell + 0.5;
        gridCtx.moveTo(0, mpy);
        gridCtx.lineTo(w, mpy);
      }
      gridCtx.stroke();

      // Classic subtle notebook margin line on left edge
      if (cols >= 12) {
        gridCtx.save();
        gridCtx.strokeStyle = colors.marginLine;
        gridCtx.globalAlpha = 0.55;
        gridCtx.lineWidth = 1.5;
        var marginX = cell * 2 + 0.5;
        gridCtx.beginPath();
        gridCtx.moveTo(marginX, 0);
        gridCtx.lineTo(marginX, h);
        gridCtx.stroke();
        gridCtx.restore();
      }
    }

    function configure(newCols, newRows, newCell, newDpr) {
      cols = newCols;
      rows = newRows;
      cell = newCell;
      dpr = newDpr;
      var cssW = cols * cell;
      var cssH = rows * cell;
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      readColors();
      buildGridCache();
    }

    function refreshTheme() {
      readColors();
      buildGridCache();
    }

    function spawnPopup(gx, gy, text, color) {
      popups.push({
        x: gx * cell + cell / 2,
        y: gy * cell + cell / 2,
        text: text,
        color: color || colors.ink,
        life: 0,
        maxLife: 760
      });
    }

    function spawnBurst(gx, gy, color, count, reducedMotion) {
      if (reducedMotion) return;
      var cx = gx * cell + cell / 2;
      var cy = gy * cell + cell / 2;
      var n = count || 9;
      for (var i = 0; i < n; i++) {
        var angle = (Math.PI * 2 * i) / n + Math.random() * 0.4;
        var speed = 28 + Math.random() * 58;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2 + Math.random() * 2.5,
          color: color,
          life: 0,
          maxLife: 340 + Math.random() * 180
        });
      }
    }

    function spawnConfetti(reducedMotion) {
      if (reducedMotion) return;
      var palette = [colors.apple, colors.golden, colors.bonus, '#229963', '#2563eb', '#9333ea'];
      var w = cols * cell;
      for (var i = 0; i < 36; i++) {
        particles.push({
          x: w * (0.15 + Math.random() * 0.7),
          y: -4 - Math.random() * 24,
          vx: (Math.random() - 0.5) * 90,
          vy: 55 + Math.random() * 120,
          r: 3 + Math.random() * 3,
          color: palette[i % palette.length],
          life: 0,
          maxLife: 1100 + Math.random() * 600,
          gravity: 120,
          square: true
        });
      }
    }

    function clearEffects() {
      popups = [];
      particles = [];
    }

    function hasActiveEffects() {
      return popups.length > 0 || particles.length > 0;
    }

    function updateEffects(dtMs) {
      for (var i = popups.length - 1; i >= 0; i--) {
        popups[i].life += dtMs;
        if (popups[i].life >= popups[i].maxLife) popups.splice(i, 1);
      }
      var dtSec = dtMs / 1000;
      for (var j = particles.length - 1; j >= 0; j--) {
        var p = particles[j];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          particles.splice(j, 1);
          continue;
        }
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        if (p.gravity) p.vy += p.gravity * dtSec;
        else { p.vx *= 0.94; p.vy *= 0.94; }
      }
    }

    function roundRectPath(x, y, w, h, r) {
      var rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    }

    function drawTimerRing(cx, cy, radius, ratio, color) {
      if (ratio <= 0) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = ratio < 0.3 ? 0.95 : 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, ratio)));
      ctx.stroke();
      ctx.restore();
    }

    function lerpSeg(prev, curr, t, wrap) {
      var dx = curr[0] - prev[0];
      var dy = curr[1] - prev[1];
      // Do not streak across the board when wrapping in Endless mode
      if (wrap && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        return [curr[0], curr[1]];
      }
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        return [curr[0], curr[1]];
      }
      return [prev[0] + dx * t, prev[1] + dy * t];
    }

    function drawObstacles(blocks) {
      if (!blocks || !blocks.length) return;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        var bx = b[0] * cell + 2;
        var by = b[1] * cell + 2;
        var bs = cell - 4;
        // Soft drop shadow
        ctx.fillStyle = 'rgba(29, 43, 83, 0.14)';
        roundRectPath(bx + 1.5, by + 2, bs, bs, 4);
        ctx.fill();
        // Block body
        ctx.fillStyle = colors.block;
        ctx.strokeStyle = colors.blockEdge;
        ctx.lineWidth = 2;
        roundRectPath(bx, by, bs, bs, 4);
        ctx.fill();
        ctx.stroke();
        // Pencil crosshatch X
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx + 4, by + 4);
        ctx.lineTo(bx + bs - 4, by + bs - 4);
        ctx.moveTo(bx + bs - 4, by + 4);
        ctx.lineTo(bx + 4, by + bs - 4);
        ctx.stroke();
      }
    }

    function drawFoods(foodState, now, reduceMotion, running) {
      var bob = (running && !reduceMotion) ? Math.sin(now * 0.0065) * 1.1 : 0;

      // Normal apple (+10)
      if (foodState.normal) {
        var ax = foodState.normal[0] * cell + cell / 2;
        var ay = foodState.normal[1] * cell + cell / 2;
        var ar = cell * 0.34 + (running && !reduceMotion ? Math.sin(now * 0.006) * 0.6 : 0);
        // Shadow
        ctx.fillStyle = 'rgba(29, 43, 83, 0.16)';
        ctx.beginPath();
        ctx.ellipse(ax, ay + ar * 0.85, ar * 0.72, ar * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        // Body
        ctx.fillStyle = colors.apple;
        ctx.strokeStyle = colors.appleEdge;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ax, ay, ar, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Specular highlight
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(ax - ar * 0.3, ay - ar * 0.32, Math.max(1.5, ar * 0.22), 0, Math.PI * 2);
        ctx.fill();
        // Tiny leaf
        ctx.fillStyle = '#229963';
        ctx.beginPath();
        ctx.ellipse(ax + ar * 0.28, ay - ar * 0.88, ar * 0.28, ar * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bonus food (+25, timed rounded square)
      if (foodState.bonus) {
        var bx = foodState.bonus.x * cell + cell / 2;
        var by = foodState.bonus.y * cell + cell / 2 + bob * 0.6;
        var bs = cell * 0.62;
        drawTimerRing(bx, by, cell * 0.45, foodState.bonus.life / foodState.bonus.maxLife, colors.bonusEdge);
        ctx.fillStyle = colors.bonus;
        ctx.strokeStyle = colors.bonusEdge;
        ctx.lineWidth = 2;
        roundRectPath(bx - bs / 2, by - bs / 2, bs, bs, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 ' + Math.max(9, Math.round(cell * 0.34)) + 'px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', bx, by + 0.5);
      }

      // Golden food (+50, timed diamond)
      if (foodState.golden) {
        var gx = foodState.golden.x * cell + cell / 2;
        var gy = foodState.golden.y * cell + cell / 2;
        var gr = cell * 0.37 + ((running && !reduceMotion) ? Math.sin(now * 0.01) * 1.1 : 0);
        drawTimerRing(gx, gy, cell * 0.47, foodState.golden.life / foodState.golden.maxLife, colors.goldenEdge);
        ctx.fillStyle = colors.golden;
        ctx.strokeStyle = colors.goldenEdge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy - gr);
        ctx.lineTo(gx + gr, gy);
        ctx.lineTo(gx, gy + gr);
        ctx.lineTo(gx - gr, gy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.arc(gx - gr * 0.16, gy - gr * 0.25, Math.max(1.5, gr * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }

      // Special power-up food (timed)
      if (foodState.powerup) {
        var pu = foodState.powerup;
        var def = SG.powerups.TYPES[pu.type];
        if (def) {
          var px = pu.x * cell + cell / 2;
          var py = pu.y * cell + cell / 2 + bob;
          var pr = cell * 0.36;
          drawTimerRing(px, py, cell * 0.47, pu.life / pu.maxLife, def.edge);
          ctx.fillStyle = def.color;
          ctx.strokeStyle = def.edge;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 ' + Math.max(8, Math.round(cell * 0.33)) + 'px "Trebuchet MS", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          var glyph = pu.type === 'slow' ? '◷' : (pu.type === 'double' ? '2×' : (pu.type === 'shield' ? 'S' : '+3'));
          ctx.fillText(glyph, px, py + 0.5);
        }
      }
    }

    function drawSnake(sn, alpha, wrap, activePowerups, isGameOver, reduceMotion, now) {
      var body = sn.body;
      if (!body.length) return;
      var prev = sn.prevBody;
      var t = reduceMotion ? 1 : Math.max(0, Math.min(1, alpha));
      var pts = [];
      for (var i = 0; i < body.length; i++) {
        var p = prev[i] || prev[prev.length - 1] || body[i];
        var lp = lerpSeg(p, body[i], t, wrap);
        pts.push([lp[0] * cell + cell / 2, lp[1] * cell + cell / 2]);
      }

      // Shield grace blink effect
      var blinking = activePowerups && activePowerups.shieldGrace > 0 &&
        Math.floor(now / 90) % 2 === 0;
      ctx.save();
      if (blinking) ctx.globalAlpha = 0.55;

      var segRadius = Math.max(5, cell * 0.41);
      var eatBoost = (!reduceMotion && sn.eatFlash > 0) ? Math.sin(sn.eatFlash * Math.PI) * cell * 0.08 : 0;

      // Soft paper shadow underneath snake
      ctx.strokeStyle = 'rgba(29, 43, 83, 0.14)';
      ctx.lineWidth = segRadius * 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var s = 0; s < pts.length - 1; s++) {
        var dxx = Math.abs(pts[s][0] - pts[s + 1][0]);
        var dyy = Math.abs(pts[s][1] - pts[s + 1][1]);
        if (dxx > cell * 1.5 || dyy > cell * 1.5) continue;
        ctx.beginPath();
        ctx.moveTo(pts[s][0] + 1.5, pts[s][1] + 2.2);
        ctx.lineTo(pts[s + 1][0] + 1.5, pts[s + 1][1] + 2.2);
        ctx.stroke();
      }

      // Connected body capsules (draw tail-to-head)
      for (var bi = pts.length - 1; bi >= 1; bi--) {
        var a = pts[bi];
        var b = pts[bi - 1];
        var taper = 1 - Math.min(0.24, (bi / Math.max(8, pts.length)) * 0.24);
        var w = segRadius * 1.92 * taper;
        var jump = Math.abs(a[0] - b[0]) > cell * 1.5 || Math.abs(a[1] - b[1]) > cell * 1.5;

        ctx.strokeStyle = bi % 2 === 0 ? colors.ink : colors.inkSoft;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        if (jump) ctx.lineTo(a[0], a[1]);
        else ctx.lineTo(b[0], b[1]);
        ctx.stroke();

        // Subtle stripe dot on alternate segments
        if (bi % 2 === 0 && bi < pts.length - 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.beginPath();
          ctx.arc(a[0], a[1], Math.max(1.5, w * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Head
      var hx = pts[0][0];
      var hy = pts[0][1];
      var headR = segRadius + 1.2 + eatBoost;

      // Shield aura around head when shield active
      if (activePowerups && activePowerups.shield > 0) {
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.72 + Math.sin(now * 0.008) * 0.22;
        ctx.beginPath();
        ctx.arc(hx, hy, headR + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = blinking ? 0.55 : 1;
      }

      ctx.fillStyle = colors.inkHead;
      ctx.beginPath();
      ctx.arc(hx, hy, headR, 0, Math.PI * 2);
      ctx.fill();

      // Expressive eyes aligned with direction
      var dir = sn.dir;
      var perpX = -dir[1];
      var perpY = dir[0];
      var eyeOffF = headR * 0.34;
      var eyeOffS = headR * 0.44;
      var e1x = hx + dir[0] * eyeOffF + perpX * eyeOffS;
      var e1y = hy + dir[1] * eyeOffF + perpY * eyeOffS;
      var e2x = hx + dir[0] * eyeOffF - perpX * eyeOffS;
      var e2y = hy + dir[1] * eyeOffF - perpY * eyeOffS;

      if (isGameOver) {
        // X-eyes on collision
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        var xr = Math.max(2, cell * 0.1);
        [ [e1x, e1y], [e2x, e2y] ].forEach(function (ep) {
          ctx.beginPath();
          ctx.moveTo(ep[0] - xr, ep[1] - xr);
          ctx.lineTo(ep[0] + xr, ep[1] + xr);
          ctx.moveTo(ep[0] + xr, ep[1] - xr);
          ctx.lineTo(ep[0] - xr, ep[1] + xr);
          ctx.stroke();
        });
      } else {
        var whiteR = Math.max(2.2, headR * 0.28);
        var pupilR = Math.max(1.1, whiteR * 0.55);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(e1x, e1y, whiteR, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, whiteR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(e1x + dir[0] * pupilR * 0.45, e1y + dir[1] * pupilR * 0.45, pupilR, 0, Math.PI * 2);
        ctx.arc(e2x + dir[0] * pupilR * 0.45, e2y + dir[1] * pupilR * 0.45, pupilR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function drawEffects() {
      if (particles.length) {
        ctx.save();
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          var t = p.life / p.maxLife;
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.fillStyle = p.color;
          if (p.square) {
            ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r * 1.3);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.8, p.r * (1 - t * 0.5)), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      if (popups.length) {
        ctx.save();
        ctx.font = '800 ' + Math.max(11, Math.round(cell * 0.52)) + 'px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var pi = 0; pi < popups.length; pi++) {
          var pp = popups[pi];
          var pt = pp.life / pp.maxLife;
          ctx.globalAlpha = Math.max(0, 1 - pt * pt);
          var py = pp.y - pt * cell * 1.35;
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeText(pp.text, pp.x, py);
          ctx.fillStyle = pp.color;
          ctx.fillText(pp.text, pp.x, py);
        }
        ctx.restore();
      }
    }

    function render(state) {
      if (!gridCache.width) return;
      var w = cols * cell;
      var h = rows * cell;
      ctx.drawImage(gridCache, 0, 0, w, h);
      drawObstacles(state.blocks);
      drawFoods(state.food, state.now, state.reducedMotion, state.running);
      drawSnake(state.snake, state.alpha, state.wrap, state.activePowerups, state.isGameOver, state.reducedMotion, state.now);
      drawEffects();
    }

    return {
      configure: configure,
      refreshTheme: refreshTheme,
      getColors: function () { return colors; },
      spawnPopup: spawnPopup,
      spawnBurst: spawnBurst,
      spawnConfetti: spawnConfetti,
      updateEffects: updateEffects,
      clearEffects: clearEffects,
      hasActiveEffects: hasActiveEffects,
      render: render
    };
  }

  SG.renderer = { create: create };
})(window);
