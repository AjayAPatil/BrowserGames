/* ============================================================================
   चौका बारा (Chowka Bara) — Dynamic SVG Board Renderer (5×5 & 7×7)
   Supports custom player colors, outer/middle/inner safe houses, ring arrows,
   stacked tokens, lightweight hover preview overlays, and mini preview cards.
   ============================================================================ */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const Config = root.ChowkaBaraConfig;
  const BoardData = root.ChowkaBaraBoardData;

  const VIEW_SIZE = 680;
  const GRID_X = 90;
  const GRID_Y = 90;
  const GRID_SIZE = 500;

  function getCellSize(variant) {
    return GRID_SIZE / BoardData.getBoardConfig(variant).size;
  }

  function getCellCenter(row, col, variant) {
    const cell = getCellSize(variant);
    return [GRID_X + col * cell + cell / 2, GRID_Y + row * cell + cell / 2];
  }

  function getYardSlotCoord(seatId, tokenIndex) {
    if (seatId === 0) return [GRID_X + 250 + (tokenIndex - 1.5) * 44, GRID_Y + GRID_SIZE + 44];
    if (seatId === 1) return [GRID_X + GRID_SIZE + 44, GRID_Y + 250 + (tokenIndex - 1.5) * 44];
    if (seatId === 2) return [GRID_X + 250 + (tokenIndex - 1.5) * 44, GRID_Y - 44];
    return [GRID_X - 44, GRID_Y + 250 + (tokenIndex - 1.5) * 44];
  }

  function getStackOffset(index, total, cell) {
    const spread = cell * 0.16;
    if (total <= 1) return [0, 0];
    if (total === 2) return index === 0 ? [-spread, -2] : [spread, 2];
    if (total === 3) {
      return [
        [0, -spread],
        [-spread, spread * 0.8],
        [spread, spread * 0.8]
      ][index];
    }
    if (total === 4) {
      return [
        [-spread, -spread],
        [spread, -spread],
        [-spread, spread],
        [spread, spread]
      ][index];
    }
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    return [Math.cos(angle) * cell * 0.22, Math.sin(angle) * cell * 0.22];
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

  function getSeatColorDef(state, seatId) {
    const p = state && state.players ? state.players.find((pl) => pl.seatId === seatId) : null;
    const colorKey = p ? p.colorKey : Config.PLAYERS[seatId].colorKey;
    return Config.getColorDef(colorKey);
  }

  function createDefs(svg) {
    const defs = el("defs", {}, svg);
    const gridPat = el("pattern", {
      id: "cb-paper-grid",
      width: 20, height: 20,
      patternUnits: "userSpaceOnUse"
    }, defs);
    el("path", { d: "M 20 0 L 0 0 0 20", fill: "none", stroke: "#d4e3f0", "stroke-width": 1 }, gridPat);

    const shadow = el("filter", {
      id: "cb-token-shadow", x: "-30%", y: "-30%", width: "160%", height: "170%"
    }, defs);
    el("feDropShadow", {
      dx: 0, dy: 2.2, stdDeviation: 1.6,
      "flood-color": "#1d2b53", "flood-opacity": 0.28
    }, shadow);

    const homeGrad = el("radialGradient", { id: "cb-home-grad", cx: "50%", cy: "45%", r: "60%" }, defs);
    el("stop", { offset: "0%", "stop-color": "#fffdf0" }, homeGrad);
    el("stop", { offset: "65%", "stop-color": "#ffe7a3" }, homeGrad);
    el("stop", { offset: "100%", "stop-color": "#f1bf4d" }, homeGrad);
  }

  function drawSafeCross(parent, x, y, cell, strokeColor, accentFill) {
    const pad = Math.max(4, cell * 0.06);
    const dHalf = cell * 0.19;
    const cx = x + cell / 2;
    const cy = y + cell / 2;
    const g = el("g", { class: "cb-safe-mark", "aria-hidden": "true" }, parent);

    el("line", {
      x1: x + pad, y1: y + pad, x2: x + cell - pad, y2: y + cell - pad,
      stroke: strokeColor, "stroke-width": Math.max(1.5, cell * 0.023), "stroke-linecap": "round", opacity: 0.72
    }, g);
    el("line", {
      x1: x + cell - pad, y1: y + pad, x2: x + pad, y2: y + cell - pad,
      stroke: strokeColor, "stroke-width": Math.max(1.5, cell * 0.023), "stroke-linecap": "round", opacity: 0.72
    }, g);
    el("polygon", {
      points: `${cx},${cy - dHalf} ${cx + dHalf},${cy} ${cx},${cy + dHalf} ${cx - dHalf},${cy}`,
      fill: accentFill || "rgba(255,255,255,0.58)",
      stroke: strokeColor, "stroke-width": Math.max(1.2, cell * 0.017)
    }, g);

    // Shield emblem scaled proportionally to cell size
    const sx = x + cell - Math.max(11, cell * 0.15);
    const sy = y + Math.max(11, cell * 0.14);
    const sc = Math.max(0.68, cell / 100);
    el("path", {
      d: `M ${sx} ${sy - 7 * sc} L ${sx + 6 * sc} ${sy - 4.5 * sc} L ${sx + 5.5 * sc} ${sy + 1.5 * sc} C ${sx + 5.2 * sc} ${sy + 5 * sc} ${sx} ${sy + 7.5 * sc} ${sx} ${sy + 7.5 * sc} C ${sx} ${sy + 7.5 * sc} ${sx - 5.2 * sc} ${sy + 5 * sc} ${sx - 5.5 * sc} ${sy + 1.5 * sc} L ${sx - 6 * sc} ${sy - 4.5 * sc} Z`,
      fill: strokeColor, stroke: "#ffffff", "stroke-width": 1
    }, g);
  }

  function drawCenterHome(parent, x, y, cell, state) {
    const cx = x + cell / 2;
    const cy = y + cell / 2;
    const g = el("g", { class: "cb-center-home" }, parent);

    el("rect", {
      x: x + 1, y: y + 1, width: cell - 2, height: cell - 2,
      fill: "url(#cb-home-grad)"
    }, g);

    const wedges = [
      { pts: `${cx},${cy} ${x + 2},${y + cell - 2} ${x + cell - 2},${y + cell - 2}`, color: getSeatColorDef(state, 0).light },
      { pts: `${cx},${cy} ${x + cell - 2},${y + 2} ${x + cell - 2},${y + cell - 2}`, color: getSeatColorDef(state, 1).light },
      { pts: `${cx},${cy} ${x + 2},${y + 2} ${x + cell - 2},${y + 2}`, color: getSeatColorDef(state, 2).light },
      { pts: `${cx},${cy} ${x + 2},${y + 2} ${x + 2},${y + cell - 2}`, color: getSeatColorDef(state, 3).light }
    ];
    wedges.forEach((w) => {
      el("polygon", {
        points: w.pts, fill: w.color, opacity: 0.72,
        stroke: "#8c5b14", "stroke-width": 0.9
      }, g);
    });

    el("line", { x1: x + 2, y1: y + 2, x2: x + cell - 2, y2: y + cell - 2, stroke: "#8c5b14", "stroke-width": 1.4 }, g);
    el("line", { x1: x + cell - 2, y1: y + 2, x2: x + 2, y2: y + cell - 2, stroke: "#8c5b14", "stroke-width": 1.4 }, g);

    const petalR = cell * 0.17;
    for (let i = 0; i < 8; i++) {
      el("ellipse", {
        cx, cy: cy - petalR, rx: cell * 0.06, ry: cell * 0.12,
        fill: i % 2 === 0 ? "#c93b2b" : "#f2b705",
        stroke: "#1d2b53", "stroke-width": 1,
        opacity: 0.92,
        transform: `rotate(${i * 45} ${cx} ${cy})`
      }, g);
    }

    el("circle", { cx, cy, r: cell * 0.14, fill: "#fff7dc", stroke: "#1d2b53", "stroke-width": 1.8 }, g);
    el("text", {
      x: cx, y: cy + cell * 0.055,
      "text-anchor": "middle",
      "font-size": cell * 0.15,
      "font-weight": 900,
      fill: "#1d2b53"
    }, g).textContent = "★";
  }

  function drawPathArrows(parent, variant, state) {
    const g = el("g", { class: "cb-path-arrows", opacity: 0.45, "pointer-events": "none" }, parent);

    function arrow(x1, y1, x2, y2, color) {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const len = 6;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const half = 9;
      el("line", {
        x1: mx - Math.cos(angle) * half, y1: my - Math.sin(angle) * half,
        x2: mx + Math.cos(angle) * half, y2: my + Math.sin(angle) * half,
        stroke: color, "stroke-width": 2, "stroke-linecap": "round"
      }, g);
      el("polyline", {
        points: `${mx + Math.cos(angle) * half - Math.cos(angle - 0.65) * len},${my + Math.sin(angle) * half - Math.sin(angle - 0.65) * len} ${mx + Math.cos(angle) * half},${my + Math.sin(angle) * half} ${mx + Math.cos(angle) * half - Math.cos(angle + 0.65) * len},${my + Math.sin(angle) * half - Math.sin(angle + 0.65) * len}`,
        fill: "none", stroke: color, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"
      }, g);
    }

    if (variant === "7x7") {
      // Outer ring CCW
      arrow(GRID_X + 290, GRID_Y + 488, GRID_X + 340, GRID_Y + 488, getSeatColorDef(state, 0).dark);
      arrow(GRID_X + 488, GRID_Y + 210, GRID_X + 488, GRID_Y + 160, getSeatColorDef(state, 1).dark);
      arrow(GRID_X + 210, GRID_Y + 12, GRID_X + 160, GRID_Y + 12, getSeatColorDef(state, 2).dark);
      arrow(GRID_X + 12, GRID_Y + 290, GRID_X + 12, GRID_Y + 340, getSeatColorDef(state, 3).dark);
      // Middle ring CW hints
      arrow(GRID_X + 84, GRID_Y + 280, GRID_X + 84, GRID_Y + 220, "#3c5178");
      arrow(GRID_X + 220, GRID_Y + 84, GRID_X + 280, GRID_Y + 84, "#3c5178");
      arrow(GRID_X + 416, GRID_Y + 220, GRID_X + 416, GRID_Y + 280, "#3c5178");
      arrow(GRID_X + 280, GRID_Y + 416, GRID_X + 220, GRID_Y + 416, "#3c5178");
      return;
    }

    // 5×5 Outer ring CCW
    arrow(GRID_X + 270, GRID_Y + 485, GRID_X + 330, GRID_Y + 485, getSeatColorDef(state, 0).dark);
    arrow(GRID_X + 485, GRID_Y + 230, GRID_X + 485, GRID_Y + 170, getSeatColorDef(state, 1).dark);
    arrow(GRID_X + 230, GRID_Y + 15, GRID_X + 170, GRID_Y + 15, getSeatColorDef(state, 2).dark);
    arrow(GRID_X + 15, GRID_Y + 270, GRID_X + 15, GRID_Y + 330, getSeatColorDef(state, 3).dark);
    // 5×5 Inner ring CW
    arrow(GRID_X + 116, GRID_Y + 280, GRID_X + 116, GRID_Y + 220, "#3c5178");
    arrow(GRID_X + 220, GRID_Y + 116, GRID_X + 280, GRID_Y + 116, "#3c5178");
    arrow(GRID_X + 384, GRID_Y + 220, GRID_X + 384, GRID_Y + 280, "#3c5178");
    arrow(GRID_X + 280, GRID_Y + 384, GRID_X + 220, GRID_Y + 384, "#3c5178");
  }

  function drawYardTray(parent, seatId, state, activePlayerSeat, isActiveTurn, playerLabel) {
    const def = getSeatColorDef(state, seatId);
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

    for (let t = 0; t < 4; t++) {
      const [sx, sy] = getYardSlotCoord(seatId, t);
      el("circle", {
        cx: sx, cy: sy, r: 17,
        fill: activePlayerSeat ? "rgba(255,255,255,0.72)" : "rgba(255,255,255,0.35)",
        stroke: activePlayerSeat ? def.ring : "#cbd8e5",
        "stroke-width": 1.6, "stroke-dasharray": "3 3"
      }, g);
    }

    if (activePlayerSeat && playerLabel) {
      const shortLabel = playerLabel.length > 10 ? playerLabel.slice(0, 9) + "…" : playerLabel;
      if (isHorizontal) {
        el("text", {
          x: x - 10, y: y + h / 2 + 4, "text-anchor": "end",
          "font-size": 12, "font-weight": 800, fill: def.dark
        }, g).textContent = shortLabel;
      } else {
        el("text", {
          x: x + w / 2, y: y - 9, "text-anchor": "middle",
          "font-size": 12, "font-weight": 800, fill: def.dark
        }, g).textContent = shortLabel;
      }
    }
  }

  function createTokenElement(parent, opts, state) {
    const def = getSeatColorDef(state, opts.seatId);
    const r = opts.radius || 16;
    const g = el("g", {
      class: "cb-token" +
        (opts.isLegal ? " is-legal" : "") +
        (opts.isCaptureTarget ? " is-capture-target" : "") +
        (opts.isHome ? " is-home" : ""),
      transform: `translate(${opts.cx}, ${opts.cy})`,
      "data-seat": opts.seatId,
      "data-token-index": opts.tokenIndex,
      role: opts.isLegal ? "button" : null,
      tabindex: opts.isLegal ? "0" : null,
      "aria-label": opts.ariaLabel || null
    }, parent);

    if (opts.isLegal) {
      el("circle", { cx: 0, cy: 0, r: Math.max(22, r + 8), fill: "transparent", class: "cb-token-hit" }, g);
      el("circle", {
        cx: 0, cy: 0, r: r + 4.8,
        fill: "none",
        stroke: opts.isCaptureMove ? "#e11d48" : "#f2b705",
        "stroke-width": 3.2,
        class: "cb-legal-ring"
      }, g);
    }

    if (opts.isCaptureTarget) {
      el("circle", {
        cx: 0, cy: 0, r: r + 4.5,
        fill: "none", stroke: "#e11d48", "stroke-width": 2.2,
        "stroke-dasharray": "4 3", class: "cb-capture-ring"
      }, g);
    }

    const bodyGroup = el("g", { filter: "url(#cb-token-shadow)" }, g);
    el("circle", { cx: 0, cy: 0, r, fill: def.tokenFill, stroke: "#1d2b53", "stroke-width": Math.max(1.6, r * 0.13) }, bodyGroup);
    el("circle", { cx: 0, cy: 0, r: r * 0.68, fill: "none", stroke: "rgba(255,255,255,0.68)", "stroke-width": Math.max(1.1, r * 0.09) }, bodyGroup);
    el("ellipse", {
      cx: -r * 0.25, cy: -r * 0.3, rx: r * 0.3, ry: r * 0.16,
      fill: "rgba(255,255,255,0.52)",
      transform: `rotate(-25 ${-r * 0.25} ${-r * 0.3})`
    }, bodyGroup);
    el("text", {
      x: 0, y: r * 0.28,
      "text-anchor": "middle",
      "font-size": Math.max(8, r * 0.66),
      "font-weight": 900,
      fill: def.tokenText,
      "pointer-events": "none"
    }, bodyGroup).textContent = String(opts.tokenIndex + 1);

    return g;
  }

  function renderHoverOverlay(hoverLayer, hoveredMove, variant, state) {
    if (!hoverLayer) return;
    while (hoverLayer.firstChild) hoverLayer.removeChild(hoverLayer.firstChild);
    if (!hoveredMove || !hoveredMove.toCoord) return;

    const cell = getCellSize(variant);
    const [dr, dc] = hoveredMove.toCoord;
    const dx = GRID_X + dc * cell;
    const dy = GRID_Y + dr * cell;
    const isCaptureDest = hoveredMove.captures && hoveredMove.captures.length > 0;

    el("rect", {
      x: dx + 3, y: dy + 3, width: cell - 6, height: cell - 6, rx: 6,
      fill: isCaptureDest ? "rgba(225, 29, 72, 0.25)" : "rgba(242, 183, 5, 0.28)",
      stroke: isCaptureDest ? "#e11d48" : "#c98b00",
      "stroke-width": 3
    }, hoverLayer);

    if (Array.isArray(hoveredMove.stepPath) && hoveredMove.stepPath.length > 0) {
      const pts = [];
      if (hoveredMove.fromProgress >= 0) {
        const fc = BoardData.getCoordForProgress(hoveredMove.seatId, hoveredMove.fromProgress, variant);
        if (fc) pts.push(getCellCenter(fc[0], fc[1], variant));
      }
      hoveredMove.stepPath.forEach((c) => pts.push(getCellCenter(c[0], c[1], variant)));
      if (pts.length >= 2) {
        el("polyline", {
          points: pts.map((p) => p[0] + "," + p[1]).join(" "),
          fill: "none",
          stroke: getSeatColorDef(state, hoveredMove.seatId).primary,
          "stroke-width": variant === "7x7" ? 4.5 : 6,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "stroke-dasharray": "7 5",
          opacity: 0.72
        }, hoverLayer);
      }
    }
  }

  function updateHoverPreview(svg, move, variant, state) {
    if (!svg) return;
    const hoverLayer = svg.querySelector(".cb-hover-layer");
    if (hoverLayer) renderHoverOverlay(hoverLayer, move, variant || "5x5", state);
  }

  function renderBoard(svg, state, uiOpts) {
    if (!svg || !state) return;
    const opts = uiOpts || {};
    const variant = state.boardVariant || "5x5";
    const boardCfg = BoardData.getBoardConfig(variant);
    const size = boardCfg.size;
    const cell = GRID_SIZE / size;

    const legalMoves = Array.isArray(opts.legalMoves) ? opts.legalMoves : [];
    const legalByTokenKey = new Map();
    const captureTargetKeys = new Set();
    const destinationCells = new Map();

    legalMoves.forEach((m) => {
      legalByTokenKey.set(m.seatId + ":" + m.tokenIndex, m);
      if (m.captures && m.captures.length > 0) {
        m.captures.forEach((c) => captureTargetKeys.add(c.seatId + ":" + c.tokenIndex));
      }
      if (!destinationCells.has(m.toKey)) destinationCells.set(m.toKey, m);
    });

    const activePlayer = state.players[state.currentTurnIndex];
    const activeSeatSet = new Set(state.players.map((p) => p.seatId));
    const safeKeys = BoardData.getSafeKeys(state.rules, variant);

    svg.setAttribute("viewBox", `0 0 ${VIEW_SIZE} ${VIEW_SIZE}`);
    svg.setAttribute("data-board-variant", variant);
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    createDefs(svg);

    // Outer graph-paper decorative mat
    el("rect", {
      x: 4, y: 4, width: VIEW_SIZE - 8, height: VIEW_SIZE - 8, rx: 28,
      fill: "#f9fcff", stroke: "#1d2b53", "stroke-width": 4.5
    }, svg);
    el("rect", {
      x: 12, y: 12, width: VIEW_SIZE - 24, height: VIEW_SIZE - 24, rx: 22,
      fill: "url(#cb-paper-grid)"
    }, svg);

    // Corner decorative diamonds
    [[40, 40], [VIEW_SIZE - 40, 40], [40, VIEW_SIZE - 40], [VIEW_SIZE - 40, VIEW_SIZE - 40]].forEach(([cx, cy]) => {
      el("polygon", {
        points: `${cx},${cy - 14} ${cx + 14},${cy} ${cx},${cy + 14} ${cx - 14},${cy}`,
        fill: "#fff5dc", stroke: "#c98b00", "stroke-width": 1.8, opacity: 0.9
      }, svg);
      el("circle", { cx, cy, r: 4, fill: "#c93b2b" }, svg);
    });

    // Player home yards
    const yardsLayer = el("g", { class: "cb-yards-layer" }, svg);
    for (let seat = 0; seat < 4; seat++) {
      const label = opts.playerLabels ? opts.playerLabels[seat] : "";
      drawYardTray(
        yardsLayer,
        seat,
        state,
        activeSeatSet.has(seat),
        Boolean(activePlayer && activePlayer.seatId === seat && state.winnerSeatId === null),
        label
      );
    }

    // Board frame
    el("rect", {
      x: GRID_X - 8, y: GRID_Y - 8, width: GRID_SIZE + 16, height: GRID_SIZE + 16, rx: 14,
      fill: "#efe2c6", stroke: "#1d2b53", "stroke-width": 4
    }, svg);

    const gridLayer = el("g", { class: "cb-grid-layer" }, svg);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const x = GRID_X + c * cell;
        const y = GRID_Y + r * cell;
        const coord = [r, c];
        const key = BoardData.coordKey(coord);
        const startSeat = BoardData.isStartCoord(coord, variant);
        const isCenter = BoardData.isCenterCoord(coord, variant);
        const isSafe = safeKeys.has(key);
        const isInner = BoardData.isInnerRingCoord(coord, variant);
        const isMiddle = BoardData.isMiddleRingCoord(coord, variant);

        if (isCenter) {
          drawCenterHome(gridLayer, x, y, cell, state);
        } else {
          let fill = "#fffaf0";
          if (isMiddle) fill = "#f7eed7";
          else if (isInner) fill = "#f3e6c8";
          if (startSeat >= 0) fill = getSeatColorDef(state, startSeat).light;
          else if (isSafe) fill = "#edf7f2";

          el("rect", {
            x, y, width: cell, height: cell,
            fill, stroke: "#1d2b53", "stroke-width": size === 7 ? 1.8 : 2.2,
            "data-cell": key
          }, gridLayer);

          if (isSafe) {
            const crossColor = startSeat >= 0 ? getSeatColorDef(state, startSeat).dark : "#1e7a52";
            drawSafeCross(gridLayer, x, y, cell, crossColor, "rgba(255,255,255,0.58)");
          }
        }

        if (destinationCells.has(key)) {
          const destMove = destinationCells.get(key);
          const isCaptureDest = destMove.captures && destMove.captures.length > 0;
          el("rect", {
            x: x + 3, y: y + 3, width: cell - 6, height: cell - 6, rx: 6,
            fill: isCaptureDest ? "rgba(225, 29, 72, 0.14)" : "rgba(242, 183, 5, 0.15)",
            stroke: isCaptureDest ? "#e11d48" : "#d99b00",
            "stroke-width": 2, "stroke-dasharray": "5 3",
            class: "cb-dest-highlight"
          }, gridLayer);
        }
      }
    }

    // Concentric ring border accents
    if (size === 7) {
      el("rect", {
        x: GRID_X + cell, y: GRID_Y + cell, width: cell * 5, height: cell * 5,
        fill: "none", stroke: "#7a4d19", "stroke-width": 2.8, opacity: 0.72, "pointer-events": "none"
      }, gridLayer);
      el("rect", {
        x: GRID_X + cell * 2, y: GRID_Y + cell * 2, width: cell * 3, height: cell * 3,
        fill: "none", stroke: "#5c3810", "stroke-width": 2.6, opacity: 0.72, "pointer-events": "none"
      }, gridLayer);
    } else {
      el("rect", {
        x: GRID_X + cell, y: GRID_Y + cell, width: cell * 3, height: cell * 3,
        fill: "none", stroke: "#7a4d19", "stroke-width": 3.2, opacity: 0.75, "pointer-events": "none"
      }, gridLayer);
    }

    if (opts.showPathArrows !== false) {
      drawPathArrows(gridLayer, variant, state);
    }

    // Lightweight hover preview overlay (prevents destroying token nodes on hover)
    const hoverLayer = el("g", { class: "cb-hover-layer", "pointer-events": "none" }, svg);
    renderHoverOverlay(hoverLayer, opts.hoveredMove || null, variant, state);

    // Group tokens on board squares
    const tokensByCell = new Map();
    const yardTokens = [];

    state.players.forEach((p) => {
      p.tokens.forEach((prog, tIdx) => {
        if (prog === BoardData.YARD_INDEX) {
          yardTokens.push({ seatId: p.seatId, tokenIndex: tIdx });
        } else {
          const coord = BoardData.getCoordForProgress(p.seatId, prog, variant);
          if (!coord) return;
          const key = BoardData.coordKey(coord);
          if (!tokensByCell.has(key)) tokensByCell.set(key, []);
          tokensByCell.get(key).push({ seatId: p.seatId, tokenIndex: tIdx, progress: prog, coord });
        }
      });
    });

    const tokensLayer = el("g", { class: "cb-tokens-layer" }, svg);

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
      }, state);
      bindTokenInteractions(node, item.seatId, item.tokenIndex, move, opts);
    });

    const boardTokenDrawList = [];
    const baseTokenR = size === 7 ? 13.5 : 18;
    tokensByCell.forEach((list) => {
      const total = list.length;
      const scale = total >= 4 ? 0.72 : (total === 3 ? 0.8 : (total === 2 ? 0.86 : 1));
      const radius = Math.max(9.5, baseTokenR * scale);
      list.forEach((item, idx) => {
        const [bx, by] = getCellCenter(item.coord[0], item.coord[1], variant);
        const [ox, oy] = getStackOffset(idx, total, cell);
        const key = item.seatId + ":" + item.tokenIndex;
        const move = legalByTokenKey.get(key) || null;
        boardTokenDrawList.push({
          item,
          cx: bx + ox,
          cy: by + oy,
          radius,
          move,
          isCaptureTarget: captureTargetKeys.has(key),
          isHome: item.progress === boardCfg.homeIndex
        });
      });
    });

    boardTokenDrawList.sort((a, b) => (a.move ? 1 : 0) - (b.move ? 1 : 0));

    boardTokenDrawList.forEach((d) => {
      const node = createTokenElement(tokensLayer, {
        seatId: d.item.seatId,
        tokenIndex: d.item.tokenIndex,
        cx: d.cx, cy: d.cy,
        radius: d.radius,
        isLegal: Boolean(d.move),
        isCaptureMove: Boolean(d.move && d.move.captures.length > 0),
        isCaptureTarget: d.isCaptureTarget,
        isHome: d.isHome,
        ariaLabel: opts.getTokenAria ? opts.getTokenAria(d.item.seatId, d.item.tokenIndex, d.move) : null
      }, state);
      bindTokenInteractions(node, d.item.seatId, d.item.tokenIndex, d.move, opts);
    });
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

  function spawnBurstEffect(svg, coord, color, variant) {
    if (!svg || !coord) return;
    const [cx, cy] = getCellCenter(coord[0], coord[1], variant || "5x5");
    const g = el("g", { class: "cb-burst-effect", "pointer-events": "none" }, svg);
    el("circle", { cx, cy, r: 12, fill: "none", stroke: color || "#e11d48", "stroke-width": 4.5, class: "cb-burst-ring" }, g);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      el("line", {
        x1: cx + Math.cos(ang) * 12, y1: cy + Math.sin(ang) * 12,
        x2: cx + Math.cos(ang) * 32, y2: cy + Math.sin(ang) * 32,
        stroke: color || "#f2b705", "stroke-width": 3, "stroke-linecap": "round", class: "cb-burst-ray"
      }, g);
    }
    setTimeout(() => {
      if (g.parentNode) g.parentNode.removeChild(g);
    }, 650);
  }

  // Generate crisp inline SVG preview markup for the 5×5 & 7×7 board selector cards
  function renderMiniBoardPreviewSVG(variant) {
    const cfg = BoardData.getBoardConfig(variant);
    const n = cfg.size;
    const total = 84;
    const pad = 4;
    const cSize = (total - pad * 2) / n;
    const safeKeys = BoardData.getSafeKeys(
      { safeSquaresEnabled: true, useOuterSafeSquares: true, useMiddleSafeSquares: true, useInnerSafeSquares: false },
      variant
    );
    let cells = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = pad + c * cSize;
        const y = pad + r * cSize;
        const k = r + "," + c;
        const isCenter = r === cfg.centerCoord[0] && c === cfg.centerCoord[1];
        const startSeat = BoardData.isStartCoord([r, c], variant);
        const isSafe = safeKeys.has(k);
        let fill = "#fffaf0";
        if (isCenter) fill = "#ffe08a";
        else if (startSeat >= 0) fill = Config.PLAYERS[startSeat].light;
        else if (isSafe) fill = "#e6f6ee";
        cells += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cSize.toFixed(1)}" height="${cSize.toFixed(1)}" fill="${fill}" stroke="#1d2b53" stroke-width="0.9"/>`;
        if (isSafe && !isCenter) {
          const stroke = startSeat >= 0 ? Config.PLAYERS[startSeat].dark : "#1e7a52";
          cells += `<line x1="${(x + 1.5).toFixed(1)}" y1="${(y + 1.5).toFixed(1)}" x2="${(x + cSize - 1.5).toFixed(1)}" y2="${(y + cSize - 1.5).toFixed(1)}" stroke="${stroke}" stroke-width="0.9"/>`;
          cells += `<line x1="${(x + cSize - 1.5).toFixed(1)}" y1="${(y + 1.5).toFixed(1)}" x2="${(x + 1.5).toFixed(1)}" y2="${(y + cSize - 1.5).toFixed(1)}" stroke="${stroke}" stroke-width="0.9"/>`;
        }
        if (isCenter) {
          cells += `<circle cx="${(x + cSize / 2).toFixed(1)}" cy="${(y + cSize / 2).toFixed(1)}" r="${(cSize * 0.25).toFixed(1)}" fill="#c93b2b"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" width="64" height="64" aria-hidden="true">${cells}</svg>`;
  }

  root.ChowkaBaraRenderer = {
    VIEW_SIZE,
    GRID_X,
    GRID_Y,
    getCellSize,
    getCellCenter,
    getYardSlotCoord,
    renderBoard,
    updateHoverPreview,
    spawnBurstEffect,
    renderMiniBoardPreviewSVG
  };
})(window);
