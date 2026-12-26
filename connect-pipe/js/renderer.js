/* ============================================================================
   Connect Pipe — High-DPI Graph Paper 2D Canvas Renderer
   Zero external assets. Every pipe, joint, appliance, source, leak, and
   water-flow animation is rendered cleanly with vector Canvas2D graphics.
   Exposed on window.ConnectPipeRenderer.
   ============================================================================ */
(function (root) {
  "use strict";

  const C = root.ConnectPipeCatalog;
  const N = root.ConnectPipeNetwork;
  const { DIR_DELTA, getWaterColor, getEnvForLevel, PLACEABLE_MAP } = C;

  const INK = "#1d2b53";
  const BRASS = "#d9a13b";
  const BRASS_LIGHT = "#f2cf7e";
  const BRASS_DARK = "#9d6e1d";
  const PAPER_GRID_MINOR = "#dceaf6";
  const PAPER_GRID_MAJOR = "#bdd3e6";

  function pipePalette(lineType) {
    if (lineType === "hot") return { main: "#dc3c2f", hi: "#ff8c7d", dark: "#9e2118", water: "#ff4e3e", waterHi: "#ffd1cb" };
    if (lineType === "drain") return { main: "#6d7b8c", hi: "#a3b1c2", dark: "#46515e", water: "#54606e", waterHi: "#c7d1dc" };
    if (lineType === "auto") return { main: "#5e7a96", hi: "#9cb5cc", dark: "#3a5066", water: "#3699ff", waterHi: "#d4eeff" };
    return { main: "#1f78d6", hi: "#6bb8ff", dark: "#125096", water: "#27a2ff", waterHi: "#d4f1ff" };
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawCircle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw || 2;
      ctx.stroke();
    }
  }

  function dirVec(dir) {
    return DIR_DELTA[dir] || { dx: 0, dy: 0 };
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    let width = 800;
    let height = 600;
    let dpr = 1;

    // Camera transform (screen space -> world grid space)
    let baseCell = 56;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let originX = 0;
    let originY = 0;

    // Confetti/droplet celebration particles
    let particles = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(100, Math.round(rect.width));
      height = Math.max(100, Math.round(rect.height));
      dpr = Math.min(2.5, root.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    function fitGrid(cols, rows) {
      const padX = width < 480 ? 18 : 34;
      const padY = width < 480 ? 22 : 34;
      const cw = (width - padX * 2) / cols;
      const ch = (height - padY * 2) / rows;
      baseCell = Math.max(24, Math.min(82, Math.min(cw, ch)));
      zoom = 1;
      panX = 0;
      panY = 0;
      recomputeOrigin(cols, rows);
    }

    function recomputeOrigin(cols, rows) {
      const cell = baseCell * zoom;
      const gw = cols * cell;
      const gh = rows * cell;
      originX = Math.round((width - gw) / 2 + panX);
      originY = Math.round((height - gh) / 2 + panY);
    }

    function setCamera(nextZoom, nextPanX, nextPanY, cols, rows) {
      zoom = Math.max(0.7, Math.min(2.6, nextZoom));
      panX = Math.max(-width * 0.6, Math.min(width * 0.6, nextPanX));
      panY = Math.max(-height * 0.6, Math.min(height * 0.6, nextPanY));
      recomputeOrigin(cols, rows);
    }

    function getCamera() {
      return { zoom, panX, panY, cell: baseCell * zoom, originX, originY };
    }

    function screenToGrid(sx, sy) {
      const cell = baseCell * zoom;
      const gx = (sx - originX) / cell;
      const gy = (sy - originY) / cell;
      return { x: Math.floor(gx), y: Math.floor(gy), fx: gx, fy: gy };
    }

    function cellCenter(x, y) {
      const cell = baseCell * zoom;
      return {
        cx: originX + (x + 0.5) * cell,
        cy: originY + (y + 0.5) * cell,
        cell
      };
    }

    function spawnCelebration(cols, rows) {
      particles = [];
      const colors = ["#1f78d6", "#5cb4ff", "#2ecc71", "#f4b942", "#dc3c2f", "#9b59b6"];
      const cx = originX + (cols * baseCell * zoom) / 2;
      const cy = originY + (rows * baseCell * zoom) / 2;
      for (let i = 0; i < 64; i++) {
        const ang = (Math.PI * 2 * i) / 64 + (Math.random() - 0.5) * 0.25;
        const spd = 2.4 + Math.random() * 5.2;
        particles.push({
          x: cx + (Math.random() - 0.5) * cols * baseCell * zoom * 0.45,
          y: cy + (Math.random() - 0.5) * rows * baseCell * zoom * 0.35,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 2.6,
          size: 4 + Math.random() * 5,
          color: colors[i % colors.length],
          alpha: 1,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.2
        });
      }
    }

    function clearParticles() {
      particles = [];
    }

    // ------------------------------------------------------------------
    // Background graph paper + blueprint zones
    // ------------------------------------------------------------------
    function drawGridBackground(level) {
      const cell = baseCell * zoom;
      const gw = level.cols * cell;
      const gh = level.rows * cell;
      const env = getEnvForLevel(level.id);

      // Whole canvas calm graph paper
      ctx.fillStyle = "#f4f8fc";
      ctx.fillRect(0, 0, width, height);

      // Soft paper tint behind grid
      ctx.save();
      ctx.shadowColor = "rgba(29, 43, 83, 0.14)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      roundedRect(ctx, originX - 8, originY - 8, gw + 16, gh + 16, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.restore();

      // Inner subtle environment tint
      roundedRect(ctx, originX, originY, gw, gh, 4);
      ctx.fillStyle = env.tint;
      ctx.fill();

      // Zones (room labels like KITCHEN, BATHROOM, FACTORY FLOOR)
      if (Array.isArray(level.zones)) {
        level.zones.forEach((z) => {
          const zx = originX + z.x * cell;
          const zy = originY + z.y * cell;
          const zw = z.w * cell;
          const zh = z.h * cell;
          ctx.save();
          roundedRect(ctx, zx, zy, zw, zh, 8);
          ctx.fillStyle = "rgba(255,255,255,0.48)";
          ctx.fill();
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = env.accent;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = env.accent;
          ctx.font = `800 ${Math.max(8, Math.min(12, cell * 0.2))}px "Trebuchet MS", system-ui, sans-serif`;
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText(z.label, zx + 7, zy + 5);
          ctx.restore();
        });
      }

      // Minor cell grid lines
      ctx.save();
      ctx.beginPath();
      for (let x = 0; x <= level.cols; x++) {
        const px = originX + x * cell;
        ctx.moveTo(px, originY);
        ctx.lineTo(px, originY + gh);
      }
      for (let y = 0; y <= level.rows; y++) {
        const py = originY + y * cell;
        ctx.moveTo(originX, py);
        ctx.lineTo(originX + gw, py);
      }
      ctx.strokeStyle = PAPER_GRID_MINOR;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Major lines every 2 cells
      ctx.beginPath();
      for (let x = 0; x <= level.cols; x += 2) {
        const px = originX + x * cell;
        ctx.moveTo(px, originY);
        ctx.lineTo(px, originY + gh);
      }
      for (let y = 0; y <= level.rows; y += 2) {
        const py = originY + y * cell;
        ctx.moveTo(originX, py);
        ctx.lineTo(originX + gw, py);
      }
      ctx.strokeStyle = PAPER_GRID_MAJOR;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();

      // Tiny connection crosshairs at cell centers (helps players snap visually)
      ctx.fillStyle = "rgba(29,43,83,0.12)";
      for (let x = 0; x < level.cols; x++) {
        for (let y = 0; y < level.rows; y++) {
          const cx = originX + (x + 0.5) * cell;
          const cy = originY + (y + 0.5) * cell;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(1.2, cell * 0.032), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Outer sheet ink border
      roundedRect(ctx, originX - 8, originY - 8, gw + 16, gh + 16, 12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // ------------------------------------------------------------------
    // Wall / Obstacle block
    // ------------------------------------------------------------------
    function drawWall(comp, cell) {
      const px = originX + comp.x * cell + 2;
      const py = originY + comp.y * cell + 2;
      const s = cell - 4;
      ctx.save();
      roundedRect(ctx, px, py, s, s, 5);
      ctx.fillStyle = "#c8d5e3";
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "#9ab0c7";
      ctx.lineWidth = Math.max(2, cell * 0.07);
      for (let k = -s; k < s * 2; k += Math.max(7, cell * 0.22)) {
        ctx.beginPath();
        ctx.moveTo(px + k, py);
        ctx.lineTo(px + k - s, py + s);
        ctx.stroke();
      }
      ctx.restore();
      roundedRect(ctx, px, py, s, s, 5);
      ctx.strokeStyle = "#4d647d";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // ------------------------------------------------------------------
    // Pipe cylinder helper (draws stub from cell center to edge dir)
    // ------------------------------------------------------------------
    function drawPipeArm(cx, cy, dir, halfLen, thickness, pal, outline) {
      const { dx, dy } = dirVec(dir);
      const ex = cx + dx * halfLen;
      const ey = cy + dy * halfLen;

      if (outline) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = INK;
        ctx.lineWidth = thickness + Math.max(4, thickness * 0.24);
        ctx.lineCap = "butt";
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = pal.main;
      ctx.lineWidth = thickness;
      ctx.lineCap = "butt";
      ctx.stroke();

      // Highlight ridge
      const off = thickness * 0.22;
      ctx.beginPath();
      if (dx !== 0) {
        ctx.moveTo(cx, cy - off);
        ctx.lineTo(ex, ey - off);
      } else {
        ctx.moveTo(cx - off, cy);
        ctx.lineTo(ex - off, ey);
      }
      ctx.strokeStyle = pal.hi;
      ctx.lineWidth = Math.max(1.5, thickness * 0.22);
      ctx.globalAlpha = 0.65;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function drawFlange(cx, cy, dir, dist, thickness) {
      const { dx, dy } = dirVec(dir);
      const fx = cx + dx * dist;
      const fy = cy + dy * dist;
      const fw = thickness * 1.32;
      const fh = Math.max(4, thickness * 0.26);
      ctx.save();
      ctx.translate(fx, fy);
      if (dy !== 0) ctx.rotate(Math.PI / 2);
      roundedRect(ctx, -fh / 2, -fw / 2, fh, fw, 2);
      ctx.fillStyle = BRASS;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    function drawBoltRivets(x, y, size) {
      const r = Math.max(1.6, size * 0.06);
      const off = size * 0.34;
      [[-off, -off], [off, -off], [-off, off], [off, off]].forEach(([ox, oy]) => {
        drawCircle(ctx, x + ox, y + oy, r, "#6b7d94", INK, 0.8);
      });
    }

    // ------------------------------------------------------------------
    // Straight / Multi-cell Pipe Renderer
    // ------------------------------------------------------------------
    function drawPipeComponent(comp, state, time) {
      const cells = N.getOccupiedCells(comp);
      const cell = baseCell * zoom;
      const thickness = Math.max(10, cell * 0.34);
      const isSelected = state.selectedId === comp.id;
      const first = cells[0];
      const last = cells[cells.length - 1];
      const vertical = first.vertical;

      // Determine effective display color (live water color when wet!)
      let effType = comp.lineType || "auto";
      if (state.simActive && state.simResult) {
        for (let i = 0; i < cells.length; i++) {
          const cs = state.simResult.cellState.get(N.cellKey(cells[i].x, cells[i].y));
          if (cs && cs.wet && state.simStep >= cs.step) {
            effType = cs.waterType || effType;
            break;
          }
        }
      }
      const pal = pipePalette(effType);

      const x1 = originX + first.x * cell;
      const y1 = originY + first.y * cell;
      const x2 = originX + (last.x + 1) * cell;
      const y2 = originY + (last.y + 1) * cell;
      const cx1 = originX + (first.x + 0.5) * cell;
      const cy1 = originY + (first.y + 0.5) * cell;
      const cx2 = originX + (last.x + 0.5) * cell;
      const cy2 = originY + (last.y + 0.5) * cell;

      const sX = vertical ? cx1 : x1 + 2;
      const sY = vertical ? y1 + 2 : cy1;
      const eX = vertical ? cx2 : x2 - 2;
      const eY = vertical ? y2 - 2 : cy2;

      // Selection halo
      if (isSelected) {
        ctx.save();
        roundedRect(ctx, x1 + 2, y1 + 2, x2 - x1 - 4, y2 - y1 - 4, 8);
        ctx.fillStyle = "rgba(35, 104, 201, 0.14)";
        ctx.fill();
        ctx.strokeStyle = "#2368c9";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Pipe outline
      ctx.beginPath();
      ctx.moveTo(sX, sY);
      ctx.lineTo(eX, eY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = thickness + 4;
      ctx.lineCap = "butt";
      ctx.stroke();

      // Pipe body
      ctx.beginPath();
      ctx.moveTo(sX, sY);
      ctx.lineTo(eX, eY);
      ctx.strokeStyle = pal.main;
      ctx.lineWidth = thickness;
      ctx.stroke();

      // Specular highlight stripe
      const off = thickness * 0.22;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(sX - off, sY);
        ctx.lineTo(eX - off, eY);
      } else {
        ctx.moveTo(sX, sY - off);
        ctx.lineTo(eX, eY - off);
      }
      ctx.strokeStyle = pal.hi;
      ctx.lineWidth = Math.max(1.8, thickness * 0.2);
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Collar flanges on ends so each pipe piece reads unmistakably as a separate installable section
      if (vertical) {
        drawFlange(cx1, y1 + 5, "N", 0, thickness);
        drawFlange(cx2, y2 - 5, "S", 0, thickness);
      } else {
        drawFlange(x1 + 5, cy1, "W", 0, thickness);
        drawFlange(x2 - 5, cy2, "E", 0, thickness);
      }

      // Subtle center collar on Adjustable Pipe
      if (comp.type === "adjustable_pipe") {
        const mx = (cx1 + cx2) / 2;
        const my = (cy1 + cy2) / 2;
        ctx.save();
        ctx.translate(mx, my);
        if (vertical) ctx.rotate(Math.PI / 2);
        roundedRect(ctx, -thickness * 0.45, -thickness * 0.65, thickness * 0.9, thickness * 1.3, 3);
        ctx.fillStyle = BRASS_LIGHT;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Length badge on multi-cell pipes when selected
      if (isSelected && cells.length >= 2) {
        const mx = (cx1 + cx2) / 2;
        const my = (cy1 + cy2) / 2;
        roundedRect(ctx, mx - 13, my - 9, 26, 18, 9);
        ctx.fillStyle = INK;
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "800 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(cells.length + "u", mx, my + 0.5);
      }

      // Resize handle on selected adjustable pipe tip
      if (isSelected && !comp.fixed && (comp.type === "adjustable_pipe" || C.PLACEABLE_MAP[comp.type]?.resizable)) {
        const hx = vertical ? cx2 : x2 - 2;
        const hy = vertical ? y2 - 2 : cy2;
        drawCircle(ctx, hx, hy, Math.max(7, cell * 0.16), "#f4b942", INK, 2);
      }

      // Bolted marker if fixed starter pipe
      if (comp.fixed) {
        drawBoltRivets(cx1, cy1, cell);
      }

      // Cut mode: scissors cut markers at every interior joint!
      if (state.tool === "cut" && !comp.fixed && cells.length >= 2) {
        for (let k = 1; k < cells.length; k++) {
          const cutX = vertical ? cx1 : originX + cells[k].x * cell;
          const cutY = vertical ? originY + cells[k].y * cell : cy1;
          ctx.save();
          ctx.setLineDash([3, 2]);
          ctx.strokeStyle = "#e03e2d";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          if (vertical) {
            ctx.moveTo(cutX - thickness * 0.9, cutY);
            ctx.lineTo(cutX + thickness * 0.9, cutY);
          } else {
            ctx.moveTo(cutX, cutY - thickness * 0.9);
            ctx.lineTo(cutX, cutY + thickness * 0.9);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          const pulse = 1 + Math.sin(time * 0.008) * 0.12;
          drawCircle(ctx, cutX, cutY, Math.max(8, cell * 0.19) * pulse, "#fff5f3", "#e03e2d", 2);
          ctx.fillStyle = "#e03e2d";
          ctx.font = `${Math.max(10, cell * 0.24)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("✂", cutX, cutY + 1);
          ctx.restore();
        }
      }
    }

    // ------------------------------------------------------------------
    // Fittings, Joints, Valves, Pumps, Filters, Meters, Regulators, Geysers
    // ------------------------------------------------------------------
    function drawFitting(comp, state, time) {
      const { cx, cy, cell } = cellCenter(comp.x, comp.y);
      const thickness = Math.max(10, cell * 0.34);
      const isSelected = state.selectedId === comp.id;

      // Determine effective water color if wet
      let effType = comp.lineType || "auto";
      let wetNS = null;
      let wetEW = null;
      let isWet = false;
      if (state.simActive && state.simResult) {
        const cs = state.simResult.cellState.get(N.cellKey(comp.x, comp.y));
        if (cs && cs.wet && state.simStep >= cs.step) {
          isWet = true;
          effType = cs.waterType || effType;
          if (cs.channels.ns) wetNS = cs.channels.ns.waterType;
          if (cs.channels.ew) wetEW = cs.channels.ew.waterType;
        }
      }
      const pal = pipePalette(effType);
      const ports = N.getCellPorts(comp, { x: comp.x, y: comp.y, index: 0, length: 1, vertical: false });

      // Selection halo
      if (isSelected) {
        ctx.save();
        roundedRect(ctx, originX + comp.x * cell + 2, originY + comp.y * cell + 2, cell - 4, cell - 4, 8);
        ctx.fillStyle = "rgba(35, 104, 201, 0.14)";
        ctx.fill();
        ctx.strokeStyle = "#2368c9";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.restore();
      }

      // Special: Geyser (Blue cold inlet -> Red hot outlet!)
      if (N.isGeyserComponent(comp)) {
        const coldP = comp.coldPort || C.rotateDir("W", comp.rotation || 0);
        const hotP = comp.hotPort || C.rotateDir("E", comp.rotation || 0);
        const coldPal = pipePalette("cold");
        const hotPal = pipePalette("hot");
        drawPipeArm(cx, cy, coldP, cell * 0.5, thickness, coldPal, true);
        drawPipeArm(cx, cy, hotP, cell * 0.5, thickness, hotPal, true);
        const activeHot = Boolean(state.simActive && state.simResult && state.simResult.geyserActive[comp.id]?.hotOut && state.simStep >= (state.simResult.geyserActive[comp.id]?.step || 999));

        // Cylinder body
        const bw = cell * 0.62;
        const bh = cell * 0.72;
        roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, cell * 0.16);
        ctx.fillStyle = activeHot ? "#fff4ef" : "#f7fbff";
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Heating glow coil
        ctx.save();
        ctx.strokeStyle = activeHot ? "#ef4444" : "#f0a35e";
        ctx.lineWidth = Math.max(2, cell * 0.055);
        ctx.beginPath();
        const wy = cy + (activeHot ? Math.sin(time * 0.01) * 1.5 : 0);
        ctx.moveTo(cx - bw * 0.25, wy + 2);
        ctx.bezierCurveTo(cx - bw * 0.1, wy - 8, cx + bw * 0.1, wy + 10, cx + bw * 0.25, wy - 2);
        ctx.stroke();
        ctx.restore();

        // Tiny C / H port badges
        [
          { dir: coldP, txt: "C", bg: "#1f78d6" },
          { dir: hotP, txt: "H", bg: "#dc3c2f" }
        ].forEach((b) => {
          const dv = dirVec(b.dir);
          const bx = cx + dv.dx * cell * 0.36;
          const by = cy + dv.dy * cell * 0.36;
          drawCircle(ctx, bx, by, Math.max(6, cell * 0.125), b.bg, "#fff", 1.4);
          ctx.fillStyle = "#fff";
          ctx.font = `800 ${Math.max(7, cell * 0.15)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(b.txt, bx, by + 0.5);
        });

        drawLabelPill(comp.label || "Geyser", cx, originY + (comp.y + 1) * cell + 2, cell, "#b91c1c");
        if (comp.fixed) drawBoltRivets(cx, cy, cell * 0.9);
        return;
      }

      // Special: Cross Joint in BRIDGE (Crossover) Mode!
      if (comp.type === "cross_joint" && comp.bridgeMode) {
        const ewPal = pipePalette(wetEW || "auto");
        const nsPal = pipePalette(wetNS || "auto");
        // Draw E-W straight underneath
        drawPipeArm(cx, cy, "W", cell * 0.5, thickness, ewPal, true);
        drawPipeArm(cx, cy, "E", cell * 0.5, thickness, ewPal, true);
        // Subtle shadow across bridge gap
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        ctx.fillRect(cx - thickness * 0.65, cy - thickness * 0.6, thickness * 1.3, thickness * 1.2);
        // Draw N-S jumping OVER with raised arch collars!
        drawPipeArm(cx, cy, "N", cell * 0.5, thickness * 0.95, nsPal, true);
        drawPipeArm(cx, cy, "S", cell * 0.5, thickness * 0.95, nsPal, true);
        drawCircle(ctx, cx, cy, thickness * 0.58, nsPal.hi, INK, 2);
        // Little bridge icon ring
        drawCircle(ctx, cx, cy, thickness * 0.28, "#ffffff", INK, 1.4);
        ctx.fillStyle = INK;
        ctx.font = `800 ${Math.max(7, cell * 0.14)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⤢", cx, cy + 0.5);
        return;
      }

      // Special: Flexible braided hose
      if (comp.type === "flex_pipe") {
        const d1 = dirVec(ports[0].dir);
        const d2 = dirVec(ports[1].dir);
        const x1 = cx + d1.dx * cell * 0.5;
        const y1 = cy + d1.dy * cell * 0.5;
        const x2 = cx + d2.dx * cell * 0.5;
        const y2 = cy + d2.dy * cell * 0.5;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cx, cy, x2, y2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = thickness + 4;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.strokeStyle = pal.main;
        ctx.lineWidth = thickness * 0.9;
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "#e6eef6";
        ctx.lineWidth = thickness * 0.45;
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Special: 45-degree chamfered elbow (visually distinct diagonal bend!)
      if (comp.type === "elbow_45") {
        const d1 = dirVec(ports[0].dir);
        const d2 = dirVec(ports[1].dir);
        const p1x = cx + d1.dx * cell * 0.5;
        const p1y = cy + d1.dy * cell * 0.5;
        const p2x = cx + d2.dx * cell * 0.5;
        const p2y = cy + d2.dy * cell * 0.5;
        const m1x = cx + d1.dx * cell * 0.2;
        const m1y = cy + d1.dy * cell * 0.2;
        const m2x = cx + d2.dx * cell * 0.2;
        const m2y = cy + d2.dy * cell * 0.2;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1x, p1y);
        ctx.lineTo(m1x, m1y);
        ctx.lineTo(m2x, m2y);
        ctx.lineTo(p2x, p2y);
        ctx.strokeStyle = INK;
        ctx.lineWidth = thickness + 4;
        ctx.lineJoin = "round";
        ctx.lineCap = "butt";
        ctx.stroke();
        ctx.strokeStyle = pal.main;
        ctx.lineWidth = thickness;
        ctx.stroke();
        ctx.strokeStyle = BRASS;
        ctx.lineWidth = 2;
        ctx.restore();
        drawCircle(ctx, (m1x + m2x) / 2, (m1y + m2y) / 2, thickness * 0.55, BRASS_LIGHT, INK, 1.8);
        ctx.fillStyle = INK;
        ctx.font = `800 ${Math.max(6, cell * 0.13)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("45°", (m1x + m2x) / 2, (m1y + m2y) / 2 + 0.5);
        return;
      }

      // Draw pipe arms for all standard fittings
      ports.forEach((p) => {
        drawPipeArm(cx, cy, p.dir, cell * 0.5, thickness, pal, true);
      });

      // Specific hub artwork
      if (comp.type === "elbow_90") {
        drawCircle(ctx, cx, cy, thickness * 0.62, pal.main, INK, 2.2);
        ports.forEach((p) => drawFlange(cx, cy, p.dir, cell * 0.28, thickness));
      } else if (comp.type === "t_joint") {
        drawCircle(ctx, cx, cy, thickness * 0.72, BRASS, INK, 2.2);
        ports.forEach((p) => drawFlange(cx, cy, p.dir, cell * 0.3, thickness));
        drawCircle(ctx, cx, cy, thickness * 0.28, pal.hi, INK, 1.2);
      } else if (comp.type === "cross_joint") {
        roundedRect(ctx, cx - thickness * 0.78, cy - thickness * 0.78, thickness * 1.56, thickness * 1.56, 6);
        ctx.fillStyle = BRASS;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        drawCircle(ctx, cx, cy, thickness * 0.32, pal.hi, INK, 1.3);
      } else if (comp.type === "splitter") {
        roundedRect(ctx, cx - cell * 0.28, cy - cell * 0.28, cell * 0.56, cell * 0.56, 8);
        ctx.fillStyle = "#2b6cb0";
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        drawCircle(ctx, cx, cy, cell * 0.14, BRASS_LIGHT, INK, 1.5);
      } else if (comp.type === "straight_connector" || comp.type === "end_connector") {
        const vertical = (comp.rotation || 0) % 2 === 1;
        ctx.save();
        ctx.translate(cx, cy);
        if (vertical) ctx.rotate(Math.PI / 2);
        roundedRect(ctx, -thickness * 0.55, -thickness * 0.72, thickness * 1.1, thickness * 1.44, 4);
        ctx.fillStyle = comp.type === "end_connector" ? "#8fa4ba" : BRASS;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (comp.type === "reducer") {
        const vertical = (comp.rotation || 0) % 2 === 1;
        ctx.save();
        ctx.translate(cx, cy);
        if (vertical) ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(-cell * 0.26, -thickness * 0.72);
        ctx.lineTo(cell * 0.26, -thickness * 0.48);
        ctx.lineTo(cell * 0.26, thickness * 0.48);
        ctx.lineTo(-cell * 0.26, thickness * 0.72);
        ctx.closePath();
        ctx.fillStyle = BRASS_LIGHT;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (comp.type === "cap") {
        const p = ports[0] || { dir: "W" };
        const dv = dirVec(p.dir);
        ctx.save();
        ctx.translate(cx - dv.dx * cell * 0.08, cy - dv.dy * cell * 0.08);
        drawCircle(ctx, 0, 0, thickness * 0.74, BRASS_DARK, INK, 2.2);
        drawCircle(ctx, 0, 0, thickness * 0.45, BRASS_LIGHT, INK, 1.5);
        ctx.restore();
      } else if (comp.type === "valve" || comp.type === "stopcock") {
        const isOpen = comp.open !== false;
        const vertical = (comp.rotation || 0) % 2 === 1;
        // Body
        drawCircle(ctx, cx, cy, cell * 0.26, isOpen ? "#dcfce7" : "#fee2e2", INK, 2.2);
        // Handle
        ctx.save();
        ctx.translate(cx, cy);
        if (vertical) ctx.rotate(Math.PI / 2);
        if (!isOpen) ctx.rotate(Math.PI / 2);
        roundedRect(ctx, -cell * 0.34, -cell * 0.075, cell * 0.68, cell * 0.15, 4);
        ctx.fillStyle = isOpen ? "#16a34a" : "#dc2626";
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        drawCircle(ctx, 0, 0, cell * 0.08, "#fff", INK, 1.5);
        ctx.restore();
        if (comp.fixed) drawBoltRivets(cx, cy, cell * 0.85);
      } else if (comp.type === "pump") {
        drawCircle(ctx, cx, cy, cell * 0.31, "#1e6fa8", INK, 2.2);
        drawCircle(ctx, cx, cy, cell * 0.21, "#e6f4ff", INK, 1.6);
        // Spinning impeller blades when active!
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(isWet ? time * 0.01 : 0.3);
        ctx.strokeStyle = "#1e6fa8";
        ctx.lineWidth = Math.max(2.2, cell * 0.07);
        for (let b = 0; b < 3; b++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -cell * 0.17);
          ctx.stroke();
        }
        ctx.restore();
        drawCircle(ctx, cx, cy, cell * 0.055, BRASS, INK, 1.2);
      } else if (comp.type === "filter") {
        const bw = cell * 0.48;
        const bh = cell * 0.66;
        roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 7);
        ctx.fillStyle = isWet ? "#c5ecff" : "#e5f4ff";
        ctx.fill();
        ctx.strokeStyle = "#0b5cab";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Cartridge cap
        roundedRect(ctx, cx - bw / 2 - 2, cy - bh / 2 - 1, bw + 4, bh * 0.22, 4);
        ctx.fillStyle = "#1d4ed8";
        ctx.fill();
        // Pleats / sparkles
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(cx + k * bw * 0.2, cy - bh * 0.12);
          ctx.lineTo(cx + k * bw * 0.2, cy + bh * 0.34);
          ctx.stroke();
        }
      } else if (comp.type === "meter") {
        drawCircle(ctx, cx, cy, cell * 0.29, "#ffffff", INK, 2.2);
        drawCircle(ctx, cx, cy, cell * 0.22, "#f0f9ff", "#64748b", 1.2);
        // Needle
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(isWet ? time * 0.008 : -0.7);
        ctx.beginPath();
        ctx.moveTo(0, cell * 0.04);
        ctx.lineTo(0, -cell * 0.17);
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
        drawCircle(ctx, cx, cy, cell * 0.05, INK);
      } else if (comp.type === "regulator") {
        roundedRect(ctx, cx - cell * 0.26, cy - cell * 0.18, cell * 0.52, cell * 0.36, 5);
        ctx.fillStyle = BRASS_LIGHT;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        // Brass dome top
        ctx.beginPath();
        ctx.arc(cx, cy - cell * 0.12, cell * 0.19, Math.PI, 0);
        ctx.fillStyle = BRASS;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        drawCircle(ctx, cx, cy, cell * 0.1, isWet ? "#22c55e" : "#ffffff", INK, 1.3);
      }
    }

    function drawLabelPill(text, x, y, cell, color) {
      if (!text) return;
      ctx.save();
      const fs = Math.max(8.5, Math.min(11, cell * 0.185));
      ctx.font = `800 ${fs}px "Trebuchet MS", system-ui, sans-serif`;
      const tw = ctx.measureText(text).width;
      const pw = tw + 10;
      const ph = fs + 5;
      roundedRect(ctx, x - pw / 2, y, pw, ph, ph / 2);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fill();
      ctx.strokeStyle = color || INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = color || INK;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y + ph / 2 + 0.5);
      ctx.restore();
    }

    // ------------------------------------------------------------------
    // Sources (Overhead Tank, UG Tank, Borewell, Main Pump, Boiler, Waste)
    // ------------------------------------------------------------------
    function drawSource(comp, state, time) {
      const { cx, cy, cell } = cellCenter(comp.x, comp.y);
      const wt = comp.waterType || C.SOURCES[comp.type]?.waterType || "cold";
      const pal = pipePalette(wt);
      const thickness = Math.max(10, cell * 0.34);

      // Draw outlet port stubs
      const ports = comp.ports || ["E"];
      ports.forEach((d) => drawPipeArm(cx, cy, d, cell * 0.5, thickness, pal, true));

      // Body badge
      const bw = cell * 0.82;
      const bh = cell * 0.82;
      roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, cell * 0.18);
      ctx.fillStyle = wt === "hot" ? "#fff1ef" : wt === "drain" ? "#eef1f5" : "#e3f2ff";
      ctx.fill();
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Subtle animated water wave fill inside tank icon
      ctx.save();
      const waveY = cy + Math.sin(time * 0.004) * 2;
      roundedRect(ctx, cx - bw * 0.32, cy - bh * 0.3, bw * 0.64, bh * 0.58, 6);
      ctx.clip();
      ctx.fillStyle = pal.hi;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(cx - bw * 0.35, waveY - bh * 0.05, bw * 0.7, bh * 0.5);
      ctx.restore();

      // Distinct source glyph
      ctx.save();
      ctx.fillStyle = pal.dark;
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 2;
      if (comp.type === "overhead_tank" || comp.type === "underground_tank") {
        roundedRect(ctx, cx - cell * 0.24, cy - cell * 0.22, cell * 0.48, cell * 0.36, 4);
        ctx.fillStyle = pal.main;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Water bands
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.fillRect(cx - cell * 0.2, cy - cell * 0.1, cell * 0.4, cell * 0.06);
        if (comp.type === "overhead_tank") {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - cell * 0.18, cy + cell * 0.14);
          ctx.lineTo(cx - cell * 0.22, cy + cell * 0.28);
          ctx.moveTo(cx + cell * 0.18, cy + cell * 0.14);
          ctx.lineTo(cx + cell * 0.22, cy + cell * 0.28);
          ctx.stroke();
        }
      } else if (comp.type === "borewell") {
        ctx.fillStyle = "#3b82f6";
        ctx.fillRect(cx - cell * 0.1, cy - cell * 0.22, cell * 0.2, cell * 0.44);
        ctx.strokeStyle = INK;
        ctx.strokeRect(cx - cell * 0.1, cy - cell * 0.22, cell * 0.2, cell * 0.44);
        drawCircle(ctx, cx, cy - cell * 0.22, cell * 0.12, BRASS, INK, 1.6);
      } else if (comp.type === "water_pump_source") {
        drawCircle(ctx, cx, cy, cell * 0.24, pal.main, INK, 2);
        drawCircle(ctx, cx, cy, cell * 0.12, "#fff", INK, 1.5);
      } else if (comp.type === "hot_supply") {
        // Flame icon
        ctx.beginPath();
        ctx.moveTo(cx, cy - cell * 0.26);
        ctx.quadraticCurveTo(cx + cell * 0.24, cy, cx + cell * 0.14, cy + cell * 0.2);
        ctx.quadraticCurveTo(cx, cy + cell * 0.28, cx - cell * 0.14, cy + cell * 0.2);
        ctx.quadraticCurveTo(cx - cell * 0.24, cy, cx, cy - cell * 0.26);
        ctx.fillStyle = "#ef4444";
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        // Drain source
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = "#64748b";
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = `800 ${Math.max(9, cell * 0.2)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("D", cx, cy + 0.5);
      }
      ctx.restore();

      // Source badge pill ("IN")
      if (state.showLabels) {
        drawLabelPill(comp.label || C.SOURCES[comp.type]?.short || "Source", cx, originY + (comp.y + 1) * cell + 2, cell, pal.dark);
      }
    }

    // ------------------------------------------------------------------
    // Appliances / Destinations
    // ------------------------------------------------------------------
    function drawAppliance(comp, state, time) {
      const { cx, cy, cell } = cellCenter(comp.x, comp.y);
      const aDef = C.APPLIANCES[comp.type] || { requiredType: "cold", short: "Tap" };
      const reqType = comp.requiredType || aDef.requiredType || "cold";
      const pal = pipePalette(reqType);
      const thickness = Math.max(10, cell * 0.34);

      const ports = comp.ports || ["W"];
      ports.forEach((d) => drawPipeArm(cx, cy, d, cell * 0.5, thickness, pal, true));

      // Check live satisfaction state
      let appSim = null;
      if (state.simActive && state.simResult) {
        appSim = state.simResult.appliances.find((a) => a.id === comp.id);
      }
      const watered = Boolean(appSim && appSim.satisfied && state.simStep >= appSim.step);
      const wrongWater = Boolean(appSim && appSim.receivedType && appSim.receivedType !== reqType && state.simStep >= appSim.step);

      const bw = cell * 0.82;
      const bh = cell * 0.82;
      roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, cell * 0.2);
      ctx.fillStyle = watered ? "#e7fbee" : wrongWater ? "#fee2e2" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = watered ? "#16a34a" : wrongWater ? "#dc2626" : pal.main;
      ctx.lineWidth = watered ? 3 : 2.5;
      ctx.stroke();

      // Recognizable vector/emoji icon per appliance
      ctx.save();
      if (comp.type === "floor_drain") {
        // Crisp vector floor drain grate
        const ds = cell * 0.54;
        roundedRect(ctx, cx - ds / 2, cy - ds / 2, ds, ds, 4);
        ctx.fillStyle = "#e2e8f0";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = Math.max(1.8, cell * 0.05);
        for (let g = -1; g <= 1; g++) {
          const gy = cy + g * (ds * 0.24);
          ctx.beginPath();
          ctx.moveTo(cx - ds * 0.32, gy);
          ctx.lineTo(cx + ds * 0.32, gy);
          ctx.stroke();
        }
        drawCircle(ctx, cx, cy, ds * 0.14, "#334155", null);
      } else if (comp.type === "sprinkler") {
        // Crisp vector rotary sprinkler
        drawCircle(ctx, cx, cy, cell * 0.12, "#0284c7", INK, 1.6);
        ctx.strokeStyle = watered ? "#0ea5e9" : "#64748b";
        ctx.lineWidth = Math.max(1.8, cell * 0.05);
        for (let a = 0; a < 4; a++) {
          const ang = (a * Math.PI) / 2 + (watered ? time * 0.004 : 0.4);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * cell * 0.12, cy + Math.sin(ang) * cell * 0.12);
          ctx.lineTo(cx + Math.cos(ang) * cell * 0.3, cy + Math.sin(ang) * cell * 0.3);
          ctx.stroke();
        }
      } else {
        const emojiMap = {
          kitchen_tap: "🚰",
          hot_kitchen_tap: "🚰",
          outdoor_tap: "💧",
          washbasin: "🧼",
          hot_washbasin: "♨",
          shower: "🚿",
          toilet: "🚽",
          washing_machine: "🧺",
          water_filter_dest: "🧊",
          production_unit: "⚙",
          factory_machine: "🏭",
          cooling_system: "❄",
          wash_station: "💦",
          hot_factory_line: "🔥",
          industrial_filter: "🧪",
          factory_tank_dest: "🛢",
          farm_tank: "🛢",
          crop_field: "🌾",
          drip_irrigation: "🌱",
          greenhouse: "🏡",
          cattle_station: "🐄",
          poultry_drinker: "🐔",
          water_trough: "🪣",
          cleaning_station: "🧽",
          animal_shed: "🏚",
          dairy_hot_wash: "🔥"
        };
        const glyph = emojiMap[comp.type] || "💧";
        ctx.font = `${Math.max(13, cell * 0.42)}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(glyph, cx, cy + 1);
      }
      ctx.restore();

      // Corner requirement badge (C = Blue, H = Red, D = Grey, F = Filter required)
      const badgeTxt = comp.requireFilter ? "F" : reqType === "hot" ? "H" : reqType === "drain" ? "D" : "C";
      const badgeCol = comp.requireFilter ? "#0284c7" : reqType === "hot" ? "#dc3c2f" : reqType === "drain" ? "#64748b" : "#1f78d6";
      drawCircle(ctx, cx + bw * 0.36, cy - bh * 0.36, Math.max(7, cell * 0.145), badgeCol, "#fff", 1.5);
      ctx.fillStyle = "#fff";
      ctx.font = `800 ${Math.max(7.5, cell * 0.16)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeTxt, cx + bw * 0.36, cy - bh * 0.36 + 0.5);

      // Satisfied green checkmark pulse!
      if (watered) {
        const pop = 1 + Math.sin(time * 0.008) * 0.08;
        drawCircle(ctx, cx - bw * 0.35, cy - bh * 0.35, Math.max(7, cell * 0.15) * pop, "#16a34a", "#fff", 1.6);
        ctx.fillStyle = "#fff";
        ctx.font = `900 ${Math.max(8, cell * 0.18)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✓", cx - bw * 0.35, cy - bh * 0.35 + 0.5);
      } else if (wrongWater) {
        drawCircle(ctx, cx - bw * 0.35, cy - bh * 0.35, Math.max(7, cell * 0.15), "#dc2626", "#fff", 1.6);
        ctx.fillStyle = "#fff";
        ctx.font = `900 ${Math.max(8, cell * 0.18)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", cx - bw * 0.35, cy - bh * 0.35 + 0.5);
      }

      if (state.showLabels) {
        drawLabelPill(comp.label || aDef.short, cx, originY + (comp.y + 1) * cell + 2, cell, watered ? "#15803d" : pal.dark);
      }
    }

    // ------------------------------------------------------------------
    // Live Water Flow Streams & Droplets (strictly along traversed edges!)
    // ------------------------------------------------------------------
    function drawFlowOverlay(state, time) {
      if (!state.simActive || !state.simResult) return;
      const cell = baseCell * zoom;
      const thickness = Math.max(4, cell * 0.13);

      // Animate traversed edges up to current simulation step wave
      const edges = state.simResult.flowEdges;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (state.simStep < e.step - 0.99) continue;
        const localT = Math.max(0, Math.min(1, state.simStep - (e.step - 1)));
        const sx = originX + (e.fromX + 0.5) * cell;
        const sy = originY + (e.fromY + 0.5) * cell;
        const ex = originX + (e.toX + 0.5) * cell;
        const ey = originY + (e.toY + 0.5) * cell;
        const mx = sx + (ex - sx) * localT;
        const my = sy + (ey - sy) * localT;

        const wc = getWaterColor(e.waterType);
        ctx.save();
        // Flowing shimmering core
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(mx, my);
        ctx.strokeStyle = e.mismatch ? "#ef4444" : e.filtered ? "#7dd3fc" : wc.light;
        ctx.lineWidth = thickness;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.85;
        ctx.stroke();

        // Moving bright droplet pulse along the edge
        if (localT >= 1) {
          const phase = ((time * 0.0022 * (state.flowSpeed || 1) + i * 0.17) % 1);
          const dx = sx + (ex - sx) * phase;
          const dy = sy + (ey - sy) * phase;
          drawCircle(ctx, dx, dy, Math.max(2.6, thickness * 0.55), "#ffffff", null);
        }
        ctx.restore();
      }

      // Draw leak sprays & pulsing red danger rings!
      const leaks = state.simResult.leaks;
      for (let i = 0; i < leaks.length; i++) {
        const lk = leaks[i];
        if (state.simStep < lk.step) continue;
        const { cx, cy } = cellCenter(lk.x, lk.y);
        const dv = dirVec(lk.dir);
        const lx = cx + dv.dx * cell * 0.48;
        const ly = cy + dv.dy * cell * 0.48;
        const wc = getWaterColor(lk.waterType);

        ctx.save();
        const r = Math.max(10, cell * 0.24) + Math.sin(time * 0.012) * 3.5;
        drawCircle(ctx, lx, ly, r, "rgba(239, 68, 68, 0.2)", "#ef4444", 2.2);

        // Spraying water droplets outward!
        for (let p = 0; p < 5; p++) {
          const pt = ((time * 0.003 + p * 0.2) % 1);
          const spread = (p - 2) * 0.28;
          const baseAng = Math.atan2(dv.dy, dv.dx) + spread;
          const dist = pt * cell * 0.42;
          const px = lx + Math.cos(baseAng) * dist;
          const py = ly + Math.sin(baseAng) * dist + pt * pt * 8;
          ctx.globalAlpha = 1 - pt;
          drawCircle(ctx, px, py, Math.max(2.5, cell * 0.055), wc.light, wc.dark, 0.8);
        }
        ctx.restore();
      }

      // Mismatch markers!
      state.simResult.mismatches.forEach((m) => {
        if (state.simStep < m.step) return;
        const { cx, cy } = cellCenter(m.x, m.y);
        const pulse = 1 + Math.sin(time * 0.012) * 0.14;
        drawCircle(ctx, cx, cy, Math.max(12, cell * 0.25) * pulse, "rgba(239,68,68,0.88)", "#fff", 2);
        ctx.fillStyle = "#fff";
        ctx.font = `900 ${Math.max(11, cell * 0.26)}px system-ui`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✕", cx, cy + 0.5);
      });
    }

    // ------------------------------------------------------------------
    // Static editing connection indicators (green snapped / amber open / red mismatch)
    // ------------------------------------------------------------------
    function drawConnectionIndicators(inspection) {
      if (!inspection) return;
      const cell = baseCell * zoom;

      inspection.connectedEdges.forEach((e) => {
        const mx = originX + ((e.x1 + e.x2) / 2 + 0.5) * cell;
        const my = originY + ((e.y1 + e.y2) / 2 + 0.5) * cell;
        if (e.compatible) {
          drawCircle(ctx, mx, my, Math.max(3, cell * 0.07), "#22c55e", "#14532d", 1.2);
        } else {
          drawCircle(ctx, mx, my, Math.max(5.5, cell * 0.115), "#ef4444", "#fff", 1.5);
        }
      });

      // Subtle amber open-end dots on unconnected editable pipe/fitting ends
      inspection.openEnds.forEach((oe) => {
        const dv = dirVec(oe.dir);
        const ex = originX + (oe.x + 0.5 + dv.dx * 0.45) * cell;
        const ey = originY + (oe.y + 0.5 + dv.dy * 0.45) * cell;
        drawCircle(ctx, ex, ey, Math.max(2.6, cell * 0.06), "#f59e0b", "#78350f", 1);
      });
    }

    // ------------------------------------------------------------------
    // Hint Highlight + Placement Ghost Preview
    // ------------------------------------------------------------------
    function drawHint(hint, time) {
      if (!hint || typeof hint.x !== "number") return;
      const cell = baseCell * zoom;
      const len = hint.length || 1;
      const vert = ((hint.rotation || 0) % 2) === 1 && PLACEABLE_MAP[hint.type]?.kind === "pipe";
      const hx = originX + hint.x * cell;
      const hy = originY + hint.y * cell;
      const hw = (vert ? 1 : len) * cell;
      const hh = (vert ? len : 1) * cell;
      const pulse = 0.55 + Math.sin(time * 0.008) * 0.35;

      ctx.save();
      roundedRect(ctx, hx + 2, hy + 2, hw - 4, hh - 4, 9);
      ctx.fillStyle = `rgba(35, 104, 201, ${0.14 + pulse * 0.12})`;
      ctx.fill();
      ctx.strokeStyle = "#2368c9";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#1d4ed8";
      ctx.font = `900 ${Math.max(9, cell * 0.18)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("HINT", hx + hw / 2, hy - 2);
      ctx.restore();
    }

    function drawGhost(ghost, level, allComponents) {
      if (!ghost) return;
      const valid = N.canPlace(level.cols, level.rows, allComponents, ghost, ghost.id);
      const cells = N.getOccupiedCells(ghost);
      const cell = baseCell * zoom;
      ctx.save();
      ctx.globalAlpha = 0.65;
      if (N.isPipeComponent(ghost)) {
        drawPipeComponent(ghost, { selectedId: null, simActive: false, tool: "place" }, 0);
      } else {
        drawFitting(ghost, { selectedId: null, simActive: false, tool: "place" }, 0);
      }
      ctx.globalAlpha = 1;
      cells.forEach((ci) => {
        if (ci.x < 0 || ci.y < 0 || ci.x >= level.cols || ci.y >= level.rows) return;
        roundedRect(ctx, originX + ci.x * cell + 2, originY + ci.y * cell + 2, cell - 4, cell - 4, 6);
        ctx.strokeStyle = valid ? "#16a34a" : "#dc2626";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });
      ctx.restore();
    }

    function drawParticles() {
      if (!particles.length) return;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.14;
        p.rot += p.vr;
        p.alpha -= 0.012;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
    }

    // ------------------------------------------------------------------
    // Main frame render
    // ------------------------------------------------------------------
    function render(state, time) {
      const level = state.level;
      if (!level) return;

      recomputeOrigin(level.cols, level.rows);

      ctx.save();
      ctx.scale(dpr, dpr);

      drawGridBackground(level);

      const cell = baseCell * zoom;
      const comps = state.allComponents;

      // Layer 1: walls
      for (let i = 0; i < comps.length; i++) {
        if (comps[i].role === "wall") drawWall(comps[i], cell);
      }

      // Layer 2: pipes
      for (let i = 0; i < comps.length; i++) {
        if (N.isPipeComponent(comps[i])) drawPipeComponent(comps[i], state, time);
      }

      // Layer 3: fittings / valves / geysers
      for (let i = 0; i < comps.length; i++) {
        const c = comps[i];
        if (c.role !== "wall" && c.role !== "source" && c.role !== "appliance" && !N.isPipeComponent(c)) {
          drawFitting(c, state, time);
        }
      }

      // Layer 4: editing indicators (snapped green / open amber / mismatch red)
      if (!state.simActive) {
        drawConnectionIndicators(state.inspection);
      }

      // Layer 5: simulated water flow overlay
      drawFlowOverlay(state, time);

      // Layer 6: sources & appliances drawn on top so labels stay crisp
      for (let i = 0; i < comps.length; i++) {
        if (comps[i].role === "source") drawSource(comps[i], state, time);
        else if (comps[i].role === "appliance") drawAppliance(comps[i], state, time);
      }

      // Layer 7: hint & placement ghost
      if (state.hint && !state.simActive) drawHint(state.hint, time);
      if (state.ghost && !state.simActive) drawGhost(state.ghost, level, state.allComponents);

      // Layer 8: win particles
      drawParticles();

      ctx.restore();
    }

    return {
      resize,
      fitGrid,
      setCamera,
      getCamera,
      screenToGrid,
      spawnCelebration,
      clearParticles,
      render
    };
  }

  root.ConnectPipeRenderer = { createRenderer };
})(window);
