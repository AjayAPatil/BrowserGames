/* ============================================================================
   Jigsaw Puzzle — Pure Geometry & Difficulty Math
   Generates valid grids for all 7 difficulty levels and deterministic
   interlocking cubic Bézier edge tabs/blanks that match adjacent pieces.
   Exposed on window.JigsawMath.
   ============================================================================ */
(function (root) {
  "use strict";

  const DIFFICULTY_MAP = {
    4: { label: "Very Easy", cols: 2, rows: 2, hints: 4, countdownSec: 90 },
    9: { label: "Easy", cols: 3, rows: 3, hints: 4, countdownSec: 150 },
    16: { label: "Normal", cols: 4, rows: 4, hints: 5, countdownSec: 240 },
    25: { label: "Medium", cols: 5, rows: 5, hints: 5, countdownSec: 360 },
    36: { label: "Hard", cols: 6, rows: 6, hints: 6, countdownSec: 480 },
    64: { label: "Expert", cols: 8, rows: 8, hints: 7, countdownSec: 780 },
    100: { label: "Challenge", cols: 10, rows: 10, hints: 8, countdownSec: 1200 }
  };

  function getDifficultyInfo(pieceCount) {
    const key = Number(pieceCount);
    return DIFFICULTY_MAP[key] || DIFFICULTY_MAP[16];
  }

  function makeRng(seed) {
    let s = (Number(seed) >>> 0) || 1234567;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Generate matching tab directions for every piece in a cols x rows grid.
   * Convention:
   *   top:    0 = flat, +1 = tab UP (outward),   -1 = blank DOWN (inward)
   *   right:  0 = flat, +1 = tab RIGHT (outward), -1 = blank LEFT (inward)
   *   bottom: 0 = flat, +1 = tab DOWN (outward),  -1 = blank UP (inward)
   *   left:   0 = flat, +1 = tab LEFT (outward),  -1 = blank RIGHT (inward)
   */
  function generatePiecesLayout(cols, rows, seed) {
    const rng = makeRng(seed);
    // Horizontal interior seams: between (r, c) bottom and (r+1, c) top
    const hEdges = [];
    for (let r = 0; r < rows - 1; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(rng() < 0.5 ? 1 : -1);
      }
      hEdges.push(row);
    }
    // Vertical interior seams: between (r, c) right and (r, c+1) left
    const vEdges = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols - 1; c++) {
        row.push(rng() < 0.5 ? 1 : -1);
      }
      vEdges.push(row);
    }

    const pieces = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const top = r === 0 ? 0 : -hEdges[r - 1][c];
        const bottom = r === rows - 1 ? 0 : hEdges[r][c];
        const left = c === 0 ? 0 : -vEdges[r][c - 1];
        const right = c === cols - 1 ? 0 : vEdges[r][c];
        pieces.push({
          id: r * cols + c,
          row: r,
          col: c,
          edges: { top, right, bottom, left }
        });
      }
    }
    return pieces;
  }

  /**
   * Append a single interlocking jigsaw edge from (x1, y1) to (x2, y2).
   * outwardSign: +1 pushes perpendicular left of direction (x1->x2) in screen coords?
   * Explicitly passed unit normal (nx, ny) pointing OUTWARD from piece interior.
   * edgeDir: 0 = flat, +1 = tab outward, -1 = blank inward.
   */
  function traceJigsawEdge(ctx, x1, y1, x2, y2, nx, ny, edgeDir, tabRatio) {
    if (!edgeDir) {
      ctx.lineTo(x2, y2);
      return;
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    const amp = len * (tabRatio || 0.21) * edgeDir;

    function pt(t, n) {
      return [x1 + ux * (len * t) + nx * (amp * n), y1 + uy * (len * t) + ny * (amp * n)];
    }

    // Classic smooth rounded jigsaw tab profile (symmetric around t = 0.5 so reverse matches!)
    const p1 = pt(0.36, 0.0);
    const c1a = pt(0.38, 0.0);
    const c1b = pt(0.42, 0.14);
    const p2 = pt(0.38, 0.34);

    const c2a = pt(0.31, 0.62);
    const c2b = pt(0.30, 1.0);
    const p3 = pt(0.50, 1.0);

    const c3a = pt(0.70, 1.0);
    const c3b = pt(0.69, 0.62);
    const p4 = pt(0.62, 0.34);

    const c4a = pt(0.58, 0.14);
    const c4b = pt(0.62, 0.0);
    const p5 = pt(0.64, 0.0);

    ctx.lineTo(p1[0], p1[1]);
    ctx.bezierCurveTo(c1a[0], c1a[1], c1b[0], c1b[1], p2[0], p2[1]);
    ctx.bezierCurveTo(c2a[0], c2a[1], c2b[0], c2b[1], p3[0], p3[1]);
    ctx.bezierCurveTo(c3a[0], c3a[1], c3b[0], c3b[1], p4[0], p4[1]);
    ctx.bezierCurveTo(c4a[0], c4a[1], c4b[0], c4b[1], p5[0], p5[1]);
    ctx.lineTo(x2, y2);
  }

  /**
   * Trace the closed path of a single piece with interior rectangle (ox, oy, pw, ph).
   */
  function tracePiecePath(ctx, ox, oy, pw, ph, edges, tabRatio) {
    const tr = tabRatio || 0.21;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    // Top edge: left -> right, outward normal = (0, -1)
    traceJigsawEdge(ctx, ox, oy, ox + pw, oy, 0, -1, edges.top, tr);
    // Right edge: top -> bottom, outward normal = (1, 0)
    traceJigsawEdge(ctx, ox + pw, oy, ox + pw, oy + ph, 1, 0, edges.right, tr);
    // Bottom edge: right -> left, outward normal = (0, 1)
    traceJigsawEdge(ctx, ox + pw, oy + ph, ox, oy + ph, 0, 1, edges.bottom, tr);
    // Left edge: bottom -> top, outward normal = (-1, 0)
    traceJigsawEdge(ctx, ox, oy + ph, ox, oy, -1, 0, edges.left, tr);
    ctx.closePath();
  }

  function shuffleArray(arr, seed) {
    const out = arr.slice();
    const rng = seed != null ? makeRng(seed) : Math.random;
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function formatTime(totalSec) {
    const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function getDailyPuzzleIndex(totalCount, dateObj) {
    const d = dateObj || new Date();
    const key = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    // Deterministic hash
    let h = (key * 2654435761) >>> 0;
    h = ((h ^ (h >>> 16)) * 2246822507) >>> 0;
    return h % Math.max(1, totalCount);
  }

  function getLocalDateKey(dateObj) {
    const d = dateObj || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  root.JigsawMath = {
    DIFFICULTY_MAP,
    getDifficultyInfo,
    generatePiecesLayout,
    tracePiecePath,
    shuffleArray,
    formatTime,
    getDailyPuzzleIndex,
    getLocalDateKey
  };
})(window);
