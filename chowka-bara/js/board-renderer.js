/* ============================================================================
   चौका बारा (Chowka Bara) — Responsive Dynamic SVG Board Renderer
   Graph-paper + traditional Indian chowka/rangoli aesthetic with crisp 5×5
   grid, safe-house crosses & shields, outer CCW / inner CW path guides,
   home yards, stacked tokens, hover previews, and legal/capture highlights.
   ============================================================================ */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const Config = root.ChowkaBaraConfig;
  const BoardData = root.ChowkaBaraBoardData;

  const VIEW_SIZE = 680;
  const CELL = 100;
  const GRID_X = 90;
  const GRID_Y = 90;
  const GRID_SIZE = 500;

  // Player yard slot centers surrounding the 5×5 board (matching fixed seat edges)
  function getYardSlotCoord(seatId, tokenIndex) {
    const gap = 34;
    if (seatId === 0) {
      // Bottom (Red)
      const cx = GRID_X + 250 + (tokenIndex - 1.5) * 44;
      const cy = GRID_Y + GRID_SIZE + 44;
      return [cx, cy];
    }
    if (seatId === 1) {
      // Right (Green)
      const cx = GRID_X + GRID_SIZE + 44;
      const cy = GRID_Y + 250 + (tokenIndex - 1.5) * 44;
      return [cx, cy];
    }
    if (seatId === 2) {
      // Top (Yellow)
      const cx = GRID_X + 250 + (tokenIndex - 1.5) * 44;
      const cy = GRID_Y - 44;
      return [cx, cy];
    }
    // Left (Blue)
    const cx = GRID_X - 44;
    const cy = GRID_Y + 250 + (tokenIndex - 1.5) * 44;
    return [cx, cy];
  }

  function getCellCenter(row, col) {
    return [GRID_X + col * CELL + CELL / 2, GRID_Y + row * CELL + CELL / 2];
  }

  // Offset positions for multiple tokens sharing one square
  function getStackOffset(index, total) {
    if (total <= 1) return [0, 0];
    if (total === 2) return index === 0 ? [-16, -2] : [16, 2];
    if (total === 3) {
      return [
        [0, -17],
        [-17, 13],
        [17, 13]
      ][index];
    }
    if (total === 4) {
      return [
        [-17, -17],
        [17, -17],
        [-17, 17],
        [17, 17]
      ][index];
    }
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    return [Math.cos(angle) * 23, Math.sin(angle) * 23];
  }

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        if (attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function createDefs(svg) {
    const defs = el("defs", {}, svg);

    const gridPat = el("pattern", {
      id: "cb-paper-grid",
      width: 20,
      height: 20,
      patternUnits: "userSpaceOnUse"
    }, defs);
    el("path", {
      d: "M 20 0 L 0 0 0 20",
      fill: "none",
      stroke: "#d4e3f0",
      "stroke-width": 1
    }, gridPat);

    const shadow = el("filter", {
      id: "cb-token-shadow",
      x: "-30%",
      y: "-30%",
      width: "160%",
      height: "170%"
    }, defs);
    el("feDropShadow", {
      dx: 0,
      dy: 2.5,
      stdDeviation: 1.8,
      "flood-color": "#1d2b53",
      "flood-opacity": 0.28
    }, shadow);

    const glow = el("filter", {
      id: "cb-legal-glow",
      x: "-50%",
      y: "-50%",
      width: "200%",
      height: "200%"
    }, defs);
    el("feGaussianBlur", { stdDeviation: 3, result: "blur" }, glow);
    const merge = el("feMerge", {}, glow);
    el("feMergeNode", { in: "blur" }, merge);
    el("feMergeNode", { in: "SourceGraphic" }, merge);

    // Traditional center lotus gradient
    const homeGrad = el("radialGradient", { id: "cb-home-grad", cx: "50%", cy: "45%", r: "60%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#fffdf0" }, homeGrad);
    el("stop", { offset: "65%", "stop-color": "#ffe7a3" }, homeGrad);
    el("stop", { offset: "100%", "stop-color": "#f1bf4d" }, homeGrad);
  }

  // Draw traditional cross-hatch X + small shield badge inside a safe house
  function drawSafeCross(parent, x, y, strokeColor, accentFill) {
    const g = el("g", { class: "cb-safe-mark", "aria-hidden": "true" }, parent);
    // Traditional diagonal cross lines connecting opposite corners
    el("line", {
      x1: x + 6, y1: y + 6, x2: x + CELL - 6, y2: y + CELL - 6,
      stroke: strokeColor, "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.7
    }, g);
    el("line", {
      x1: x + CELL - 6, y1: y + 6, x2: x + 6, y2: y + CELL - 6,
      stroke: strokeColor, "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.7
    }, g);
    // Small diamond frame in center
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    el("polygon", {
      points: `${cx},${cy - 20} ${cx + 20},${cy} ${cx},${cy + 20} ${cx - 20},${cy}`,
      fill: accentFill || "rgba(255,255,255,0.55)",
      stroke: strokeColor,
      "stroke-width": 1.8
    }, g);
    // Tiny shield emblem in bottom-right corner of the safe cell
    const sx = x + CELL - 15;
    const sy = y + 14;
    el("path", {
      d: `M ${sx} ${sy - 7} L ${sx + 6} ${sy - 4.5} L ${sx + 5.5} ${sy + 1.5} C ${sx + 5.2} ${sy + 5} ${sx} ${sy + 7.5} ${sx} ${sy + 7.5} C ${sx} ${sy + 7.5} ${sx - 5.2} ${sy + 5} ${sx - 5.5} ${sy + 1.5} L ${sx - 6} ${sy - 4.5} Z`,
      fill: strokeColor,
      stroke: "#ffffff",
      "stroke-width": 1.1
    }, g);
  }

  // Draw center ornate Home (Kotte / Bara) square with traditional lotus/star
  function drawCenterHome(parent, x, y) {
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    const g = el("g", { class: "cb-center-home" }, parent);

    el("rect", {
      x: x + 1, y: y + 1, width: CELL - 2, height: CELL - 2,
      fill: "url(#cb-home-grad)"
    }, g);

    // 4 colored triangular wedges pointing to the 4 player edges
    const wedges = [
      { pts: `${cx},${cy} ${x + 3},${y + CELL - 3} ${x + CELL - 3},${y + CELL - 3}`, color: Config.PLAYERS[0].light }, // Red bottom
      { pts: `${cx},${cy} ${x + CELL - 3},${y + 3} ${x + CELL - 3},${y + CELL - 3}`, color: Config.PLAYERS[1].light }, // Green right
      { pts: `${cx},${cy} ${x + 3},${y + 3} ${x + CELL - 3},${y + 3}`, color: Config.PLAYERS[2].light },               // Yellow top
      { pts: `${cx},${cy} ${x + 3},${y + 3} ${x + 3},${y + CELL - 3}`, color: Config.PLAYERS[3].light }                // Blue left
    ];
    wedges.forEach((w) => {
      el("polygon", {
        points: w.pts, fill: w.color, opacity: 0.72,
        stroke: "#8c5b14", "stroke-width": 1
      }, g);
    });

    // Diagonal cross
    el("line", { x1: x + 2, y1: y + 2, x2: x + CELL - 2, y2: y + CELL - 2, stroke: "#8c5b14", "stroke-width": 1.6 }, g);
    el("line", { x1: x + CELL - 2, y1: y + 2, x2: x + 2, y2: y + CELL - 2, stroke: "#8c5b14", "stroke-width": 1.6 }, g);

    // 8-petal traditional lotus rosette
    for (let i = 0; i < 8; i++) {
      const ang = i * 45;
      el("ellipse", {
        cx, cy: cy - 17, rx: 6, ry: 12,
        fill: i % 2 === 0 ? "#c93b2b" : "#f2b705",
        stroke: "#1d2b53",
        "stroke-width": 1.1,
        opacity: 0.9,
        transform: `rotate(${ang} ${cx} ${cy})`
      }, g);
    }

    el("circle", { cx, cy, r: 14, fill: "#fff7dc", stroke: "#1d2b53", "stroke-width": 2 }, g);
    el("text", {
      x: cx, y: cy + 5,
      "text-anchor": "middle",
      "font-size": 14,
      "font-weight": 900,
      fill: "#1d2b53"
    }, g).textContent = "★";
  }

  // Faint directional arrows for outer CCW and inner CW rings
  function drawPathArrows(parent) {
    const g = el("g", { class: "cb-path-arrows", opacity: 0.42, "pointer-events": "none" }, parent);

    function drawArrow(x1, y1, x2, y2, color) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const len = 7;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      el("line", {
        x1: mx - Math.cos(angle) * 11,
        y1: my - Math.sin(angle) * 11,
        x2: mx + Math.cos(angle) * 11,
        y2: my + Math.sin(angle) * 11,
        stroke: color, "stroke-width": 2.2, "stroke-linecap": "round"
      }, g);
      el("polyline", {
        points: `${mx + Math.cos(angle) * 11 - Math.cos(angle - 0.65) * len},${my + Math.sin(angle) * 11 - Math.sin(angle - 0.65) * len} ${mx + Math.cos(angle) * 11},${my + Math.sin(angle) * 11} ${mx + Math.cos(angle) * 11 - Math.cos(angle + 0.65) * len},${my + Math.sin(angle) * 11 - Math.sin(angle + 0.65) * len}`,
        fill: "none", stroke: color, "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round"
      }, g);
    }

    // Outer ring CCW hint chevrons on border between cells
    drawArrow(GRID_X + 270, GRID_Y + 485, GRID_X + 330, GRID_Y + 485, "#8c2116");
    drawArrow(GRID_X + 485, GRID_Y + 230, GRID_X + 485, GRID_Y + 170, "#125035");
    drawArrow(GRID_X + 230, GRID_Y + 15, GRID_X + 170, GRID_Y + 15, "#825800");
    drawArrow(GRID_X + 15, GRID_Y + 270, GRID_X + 15, GRID_Y + 330, "#154487");

    // Inner ring CW hint chevrons
    drawArrow(GRID_X + 116, GRID_Y + 280, GRID_X + 116, GRID_Y + 220, "#3c5178");
    drawArrow(GRID_X + 220, GRID_Y + 116, GRID_X + 280, GRID_Y + 116, "#3c5178");
    drawArrow(GRID_X + 384, GRID_Y + 220, GRID_X + 384, GRID_Y + 280, "#3c5178");
    drawArrow(GRID_X + 280, GRID_Y + 384, GRID_X + 220, GRID_Y + 384, "#3c5178");
  }

  function drawYardTray(parent, seatId, activePlayerSeat, isActiveTurn, playerLabel) {
    const def = Config.PLAYERS[seatId];
    const isHorizontal = seatId === 0 || seatId === 2;
    const w = isHorizontal ? 198 : 66;
    const h = isHorizontal ? 66 : 198;
    const x = isHorizontal
      ? GRID_X + 250 - w / 2
      : (seatId === 1 ? GRID_X + GRID_SIZE + 11 : GRID_X - 77);
    const y = isHorizontal
      ? (seatId === 0 ? GRID_Y + GRID_SIZE + 11 : GRID_Y - 77)
      : GRID_Y + 250 - h / 2;

    const g = el("g", {
      class: "cb-yard-tray" + (isActiveTurn ? " is-active" : "") + (activePlayerSeat ? "" : " is-inactive"),
      "data-seat": seatId
    }, parent);

    el("rect", {
      x, y, width: w, height: h, rx: 16,
      fill: activePlayerSeat ? def.light : "rgba(235, 242, 248, 0.55)",
      stroke: isActiveTurn ? def.primary : (activePlayerSeat ? def.dark : "#b7c9dc"),
      "stroke-width": isActiveTurn ? 3.5 : 2,
      "stroke-dasharray": activePlayerSeat ? "" : "6 5"
    }, g);

    // 4 recessed token spots
    for (let t = 0; t < 4; t++) {
      const [sx, sy] = getYardSlotCoord(seatId, t);
      el("circle", {
        cx: sx, cy: sy, r: 17,
        fill: activePlayerSeat ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.35)",
        stroke: activePlayerSeat ? def.ring : "#cbd8e5",
        "stroke-width": 1.6,
        "stroke-dasharray": "3 3"
      }, g);
    }

    // Small seat tag badge
    if (activePlayerSeat && playerLabel) {
      const tx = isHorizontal ? x - 10 : x + w / 2;
      const ty = isHorizontal ? y + h / 2 + 4 : y - 9;
      if (isHorizontal) {
        el("text", {
          x: tx, y: ty, "text-anchor": "end",
          "font-size": 12.5, "font-weight": 800,
          fill: def.dark
        }, g).textContent = playerLabel;
      } else {
        el("text", {
          x: tx, y: ty, "text-anchor": "middle",
          "font-size": 12.5, "font-weight": 800,
          fill: def.dark
        }, g).textContent = playerLabel;
      }
    }
  }

  function createTokenElement(parent, opts) {
    const def = Config.PLAYERS[opts.seatId];
    const r = opts.radius || 17;
    const g = el("g", {
      class: "cb-token" +
        (opts.isLegal ? " is-legal" : "") +
        (opts.isCaptureTarget ? " is-capture-target" : "") +
        (opts.isSelected ? " is-selected" : "") +
        (opts.isHome ? " is-home" : ""),
      transform: `translate(${opts.cx}, ${opts.cy})`,
      "data-seat": opts.seatId,
      "data-token-index": opts.tokenIndex,
      role: opts.isLegal ? "button" : null,
      tabindex: opts.isLegal ? "0" : null,
      "aria-label": opts.ariaLabel || null
    }, parent);

    // Hit target circle (generous 28px radius for comfortable mobile taps)
    if (opts.isLegal) {
      el("circle", {
        cx: 0, cy: 0, r: Math.max(25, r + 9),
        fill: "transparent",
        class: "cb-token-hit"
      }, g);

      el("circle", {
        cx: 0, cy: 0, r: r + 5.5,
        fill: "none",
        stroke: opts.isCaptureMove ? "#e11d48" : "#f2b705",
        "stroke-width": 3.5,
        class: "cb-legal-ring"
      }, g);
    }

    // Target reticle on opponent token that can be captured
    if (opts.isCaptureTarget) {
      el("circle", {
        cx: 0, cy: 0, r: r + 5,
        fill: "none",
        stroke: "#e11d48",
        "stroke-width": 2.4,
        "stroke-dasharray": "4 3",
        class: "cb-capture-ring"
      }, g);
    }

    // Carved pawn body
    const bodyGroup = el("g", { filter: "url(#cb-token-shadow)" }, g);
    el("circle", {
      cx: 0, cy: 0, r,
      fill: def.tokenFill,
      stroke: "#1d2b53",
      "stroke-width": 2.2
    }, bodyGroup);

    // Traditional inner ring
    el("circle", {
      cx: 0, cy: 0, r: r * 0.68,
      fill: "none",
      stroke: "rgba(255,255,255,0.68)",
      "stroke-width": 1.6
    }, bodyGroup);

    // Highlight sheen
    el("ellipse", {
      cx: -r * 0.25, cy: -r * 0.3, rx: r * 0.3, ry: r * 0.16,
      fill: "rgba(255,255,255,0.52)",
      transform: `rotate(-25 ${-r * 0.25} ${-r * 0.3})`
    }, bodyGroup);

    // Token number or subtle dot inside
    el("text", {
      x: 0, y: 4.5,
      "text-anchor": "middle",
      "font-size": r <= 14 ? 9.5 : 11.5,
      "font-weight": 900,
      fill: def.tokenText,
      "pointer-events": "none"
    }, bodyGroup).textContent = opts.label || String(opts.tokenIndex + 1);

    // Optional count badge when multiple own tokens stack neatly
    if (opts.stackCount && opts.stackCount > 1) {
      el("circle", {
        cx: r * 0.68, cy: -r * 0.68, r: 8.5,
        fill: "#1d2b53", stroke: "#ffffff", "stroke-width": 1.4
      }, g);
      el("text", {
        x: r * 0.68, y: -r * 0.68 + 3.2,
        "text-anchor": "middle",
        "font-size": 9.5,
        "font-weight": 900,
        fill: "#ffffff",
        "pointer-events": "none"
      }, g).textContent = String(opts.stackCount);
    }

    return g;
  }

  function renderBoard(svg, state, uiOpts) {
    if (!svg || !state) return;
    const opts = uiOpts || {};
    const legalMoves = Array.isArray(opts.legalMoves) ? opts.legalMoves : [];
    const legalByTokenKey = new Map();
    const captureTargetKeys = new Set();
    const destinationCells = new Map();

    legalMoves.forEach((m) => {
      legalByTokenKey.set(m.seatId + ":" + m.tokenIndex, m);
      if (m.captures && m.captures.length > 0) {
        m.captures.forEach((c) => captureTargetKeys.add(c.seatId + ":" + c.tokenIndex));
      }
      if (!destinationCells.has(m.toKey)) {
        destinationCells.set(m.toKey, m);
      }
    });

    const hoveredMove = opts.hoveredMove || null;
    const activePlayer = state.players[state.currentTurnIndex];
    const activeSeatSet = new Set(state.players.map((p) => p.seatId));
    const safeKeys = BoardData.getSafeKeys(state.rules);

    svg.setAttribute("viewBox", `0 0 ${VIEW_SIZE} ${VIEW_SIZE}`);
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    createDefs(svg);

    // Outer graph-paper decorative mat
    el("rect", {
      x: 4, y: 4, width: VIEW_SIZE - 8, height: VIEW_SIZE - 8, rx: 28,
      fill: "#f9fcff",
      stroke: "#1d2b53",
      "stroke-width": 4.5
    }, svg);
    el("rect", {
      x: 12, y: 12, width: VIEW_SIZE - 24, height: VIEW_SIZE - 24, rx: 22,
      fill: "url(#cb-paper-grid)"
    }, svg);

    // Corner decorative Indian rangoli diamond accents
    const corners = [[40, 40], [VIEW_SIZE - 40, 40], [40, VIEW_SIZE - 40], [VIEW_SIZE - 40, VIEW_SIZE - 40]];
    corners.forEach(([cx, cy]) => {
      el("polygon", {
        points: `${cx},${cy - 14} ${cx + 14},${cy} ${cx},${cy + 14} ${cx - 14},${cy}`,
        fill: "#fff5dc", stroke: "#c98b00", "stroke-width": 1.8, opacity: 0.9
      }, svg);
      el("circle", { cx, cy, r: 4, fill: "#c93b2b" }, svg);
    });

    // Player yards on the 4 sides
    const yardsLayer = el("g", { class: "cb-yards-layer" }, svg);
    for (let seat = 0; seat < 4; seat++) {
      const label = opts.playerLabels ? opts.playerLabels[seat] : "";
      drawYardTray(
        yardsLayer,
        seat,
        activeSeatSet.has(seat),
        Boolean(activePlayer && activePlayer.seatId === seat && state.winnerSeatId === null),
        label
      );
    }

    // Main 5×5 wooden/parchment board shadow & frame
    el("rect", {
      x: GRID_X - 8, y: GRID_Y - 8, width: GRID_SIZE + 16, height: GRID_SIZE + 16, rx: 14,
      fill: "#efe2c6",
      stroke: "#1d2b53",
      "stroke-width": 4
    }, svg);

    const gridLayer = el("g", { class: "cb-grid-layer" }, svg);
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const x = GRID_X + c * CELL;
        const y = GRID_Y + r * CELL;
        const coord = [r, c];
        const key = BoardData.coordKey(coord);
        const startSeat = BoardData.isStartCoord(coord);
        const isCenter = BoardData.isCenterCoord(coord);
        const isSafe = safeKeys.has(key);
        const isInner = BoardData.isInnerRingCoord(coord);

        if (isCenter) {
          drawCenterHome(gridLayer, x, y);
        } else {
          let fill = isInner ? "#fbf2dd" : "#fffaf0";
          if (startSeat >= 0) {
            fill = Config.PLAYERS[startSeat].light;
          } else if (isSafe) {
            fill = "#edf7f2";
          }

          el("rect", {
            x, y, width: CELL, height: CELL,
            fill,
            stroke: "#1d2b53",
            "stroke-width": 2.2,
            "data-cell": key
          }, gridLayer);

          if (isSafe) {
            const crossColor = startSeat >= 0 ? Config.PLAYERS[startSeat].dark : "#1e7a52";
            drawSafeCross(gridLayer, x, y, crossColor, "rgba(255,255,255,0.58)");
          }
        }

        // Destination highlight if a legal move lands here
        if (destinationCells.has(key)) {
          const destMove = destinationCells.get(key);
          const isHoveredDest = hoveredMove && hoveredMove.toKey === key;
          const isCaptureDest = destMove.captures && destMove.captures.length > 0;
          el("rect", {
            x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8, rx: 8,
            fill: isHoveredDest
              ? (isCaptureDest ? "rgba(225, 29, 72, 0.25)" : "rgba(242, 183, 5, 0.30)")
              : (isCaptureDest ? "rgba(225, 29, 72, 0.12)" : "rgba(242, 183, 5, 0.13)"),
            stroke: isCaptureDest ? "#e11d48" : "#d99b00",
            "stroke-width": isHoveredDest ? 3.5 : 2,
            "stroke-dasharray": isHoveredDest ? "" : "6 4",
            class: "cb-dest-highlight"
          }, gridLayer);
        }
      }
    }

    // Thick inner ring boundary accent for traditional visual clarity
    el("rect", {
      x: GRID_X + CELL, y: GRID_Y + CELL, width: CELL * 3, height: CELL * 3,
      fill: "none", stroke: "#7a4d19", "stroke-width": 3.2, opacity: 0.75, "pointer-events": "none"
    }, gridLayer);

    // Optional directional path arrows
    if (opts.showPathArrows !== false) {
      drawPathArrows(gridLayer);
    }

    // Lightweight hover preview overlay layer (updated on hover without destroying token DOM nodes)
    const hoverLayer = el("g", { class: "cb-hover-layer", "pointer-events": "none" }, svg);
    renderHoverOverlay(hoverLayer, hoveredMove);

    // Group tokens on board squares (including Home)
    const tokensByCell = new Map();
    const yardTokens = [];

    state.players.forEach((p) => {
      p.tokens.forEach((prog, tIdx) => {
        if (prog === BoardData.YARD_INDEX) {
          yardTokens.push({ seatId: p.seatId, tokenIndex: tIdx });
        } else {
          const coord = BoardData.getCoordForProgress(p.seatId, prog);
          const key = BoardData.coordKey(coord);
          if (!tokensByCell.has(key)) tokensByCell.set(key, []);
          tokensByCell.get(key).push({ seatId: p.seatId, tokenIndex: tIdx, progress: prog, coord });
        }
      });
    });

    const tokensLayer = el("g", { class: "cb-tokens-layer" }, svg);

    // Render yard tokens
    yardTokens.forEach((item) => {
      const [cx, cy] = getYardSlotCoord(item.seatId, item.tokenIndex);
      const move = legalByTokenKey.get(item.seatId + ":" + item.tokenIndex) || null;
      const node = createTokenElement(tokensLayer, {
        seatId: item.seatId,
        tokenIndex: item.tokenIndex,
        cx, cy,
        radius: 15.5,
        isLegal: Boolean(move),
        isCaptureMove: Boolean(move && move.captures.length > 0),
        isCaptureTarget: false,
        ariaLabel: opts.getTokenAria ? opts.getTokenAria(item.seatId, item.tokenIndex, move) : null
      });
      bindTokenInteractions(node, item.seatId, item.tokenIndex, move, opts);
    });

    // Render board tokens (non-legal first so legal clickable tokens stay cleanly on top!)
    const boardTokenDrawList = [];
    tokensByCell.forEach((list) => {
      const total = list.length;
      const radius = total >= 4 ? 13 : (total === 3 ? 14.5 : (total === 2 ? 15.5 : 18));
      list.forEach((item, idx) => {
        const [bx, by] = getCellCenter(item.coord[0], item.coord[1]);
        const [ox, oy] = getStackOffset(idx, total);
        const key = item.seatId + ":" + item.tokenIndex;
        const move = legalByTokenKey.get(key) || null;
        boardTokenDrawList.push({
          item,
          cx: bx + ox,
          cy: by + oy,
          radius,
          move,
          isCaptureTarget: captureTargetKeys.has(key),
          isHome: item.progress === BoardData.HOME_INDEX
        });
      });
    });

    // Sort so legal moves draw last (top z-order in SVG)
    boardTokenDrawList.sort((a, b) => (a.move ? 1 : 0) - (b.move ? 1 : 0));

    boardTokenDrawList.forEach((d) => {
      const node = createTokenElement(tokensLayer, {
        seatId: d.item.seatId,
        tokenIndex: d.item.tokenIndex,
        cx: d.cx,
        cy: d.cy,
        radius: d.radius,
        isLegal: Boolean(d.move),
        isCaptureMove: Boolean(d.move && d.move.captures.length > 0),
        isCaptureTarget: d.isCaptureTarget,
        isHome: d.isHome,
        ariaLabel: opts.getTokenAria ? opts.getTokenAria(d.item.seatId, d.item.tokenIndex, d.move) : null
      });
      bindTokenInteractions(node, d.item.seatId, d.item.tokenIndex, d.move, opts);
    });
  }

  function renderHoverOverlay(hoverLayer, hoveredMove) {
    if (!hoverLayer) return;
    while (hoverLayer.firstChild) hoverLayer.removeChild(hoverLayer.firstChild);
    if (!hoveredMove || !hoveredMove.toCoord) return;

    const [dr, dc] = hoveredMove.toCoord;
    const dx = GRID_X + dc * CELL;
    const dy = GRID_Y + dr * CELL;
    const isCaptureDest = hoveredMove.captures && hoveredMove.captures.length > 0;

    el("rect", {
      x: dx + 4, y: dy + 4, width: CELL - 8, height: CELL - 8, rx: 8,
      fill: isCaptureDest ? "rgba(225, 29, 72, 0.25)" : "rgba(242, 183, 5, 0.28)",
      stroke: isCaptureDest ? "#e11d48" : "#c98b00",
      "stroke-width": 3.5
    }, hoverLayer);

    if (Array.isArray(hoveredMove.stepPath) && hoveredMove.stepPath.length > 0) {
      const pts = [];
      if (hoveredMove.fromProgress >= 0) {
        const fc = BoardData.getCoordForProgress(hoveredMove.seatId, hoveredMove.fromProgress);
        pts.push(getCellCenter(fc[0], fc[1]));
      }
      hoveredMove.stepPath.forEach((c) => pts.push(getCellCenter(c[0], c[1])));
      if (pts.length >= 2) {
        el("polyline", {
          points: pts.map((p) => p[0] + "," + p[1]).join(" "),
          fill: "none",
          stroke: Config.PLAYERS[hoveredMove.seatId].primary,
          "stroke-width": 6,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "stroke-dasharray": "8 6",
          opacity: 0.72
        }, hoverLayer);
      }
    }
  }

  function updateHoverPreview(svg, move) {
    if (!svg) return;
    const hoverLayer = svg.querySelector(".cb-hover-layer");
    if (hoverLayer) renderHoverOverlay(hoverLayer, move);
  }

  function bindTokenInteractions(node, seatId, tokenIndex, move, opts) {
    if (!node) return;
    if (opts.onTokenClick) {
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        opts.onTokenClick(seatId, tokenIndex, move);
      });
    }
    if (move && opts.onTokenHover) {
      node.addEventListener("pointerenter", () => opts.onTokenHover(move));
      node.addEventListener("pointerleave", () => opts.onTokenHover(null));
      node.addEventListener("focus", () => opts.onTokenHover(move));
      node.addEventListener("blur", () => opts.onTokenHover(null));
    }
    if (move && opts.onTokenClick) {
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          opts.onTokenClick(seatId, tokenIndex, move);
        }
      });
    }
  }

  // Trigger a crisp floating ring burst animation at a board square (e.g. capture / home)
  function spawnBurstEffect(svg, coord, color) {
    if (!svg || !coord) return;
    const [cx, cy] = getCellCenter(coord[0], coord[1]);
    const g = el("g", { class: "cb-burst-effect", "pointer-events": "none" }, svg);
    el("circle", {
      cx, cy, r: 14,
      fill: "none",
      stroke: color || "#e11d48",
      "stroke-width": 5,
      class: "cb-burst-ring"
    }, g);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      el("line", {
        x1: cx + Math.cos(ang) * 14,
        y1: cy + Math.sin(ang) * 14,
        x2: cx + Math.cos(ang) * 36,
        y2: cy + Math.sin(ang) * 36,
        stroke: color || "#f2b705",
        "stroke-width": 3.5,
        "stroke-linecap": "round",
        class: "cb-burst-ray"
      }, g);
    }
    setTimeout(() => {
      if (g.parentNode) g.parentNode.removeChild(g);
    }, 650);
  }

  root.ChowkaBaraRenderer = {
    VIEW_SIZE,
    CELL,
    GRID_X,
    GRID_Y,
    getCellCenter,
    getYardSlotCoord,
    renderBoard,
    updateHoverPreview,
    spawnBurstEffect
  };
})(window);
