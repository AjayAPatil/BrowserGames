/* ============================================================================
   गायीचा खेळ (Gaayicha Khel) — UI Renderer & Animation Controller
   Strictly separated from deterministic rules in js/game-logic.js.
   Game state updates immediately & atomically; animations replay events safely.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.GaayichaKhelConfig;
  const Logic = root.GaayichaKhelLogic;
  const AI = root.GaayichaKhelAI;
  const Storage = root.GaayichaKhelStorage;
  const Audio = root.GaayichaKhelAudio;

  // Deterministic pseudo-random helper for stable seed scatter inside each pit
  function hashSeed(n) {
    let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Exact hand-tuned layouts for 1..6 visible seeds inside a pit, plus ring fill
  const SEED_PRESETS = {
    1: [[50, 50]],
    2: [[36, 50], [64, 50]],
    3: [[50, 32], [33, 64], [67, 64]],
    4: [[34, 34], [66, 34], [34, 66], [66, 66]],
    5: [[32, 32], [68, 32], [32, 68], [68, 68], [50, 50]],
    6: [[32, 30], [50, 26], [68, 30], [32, 68], [50, 74], [68, 68]],
    7: [[50, 50], [50, 24], [73, 37], [73, 63], [50, 76], [27, 63], [27, 37]],
    8: [[50, 50], [50, 22], [72, 31], [78, 52], [68, 72], [44, 76], [24, 62], [26, 36]]
  };

  function getSeedCoords(count, posIndex) {
    const shown = Math.min(count, 12);
    if (shown <= 0) return [];
    if (SEED_PRESETS[shown]) return SEED_PRESETS[shown];
    const pts = [[50, 50]];
    const ringCount = shown - 1;
    const baseAngle = hashSeed(posIndex + 1) * Math.PI;
    for (let i = 0; i < ringCount; i++) {
      const ang = baseAngle + (i / ringCount) * Math.PI * 2;
      const r = i % 2 === 0 ? 29 : 21;
      pts.push([50 + Math.cos(ang) * r, 50 + Math.sin(ang) * r]);
    }
    return pts;
  }

  /* ── Geometry Engine for 2..6 Players (SVG viewBox 0..1000) ────────────── */
  function computeBoardGeometry(playerCount, stageWidth, stageHeight) {
    const vw = 1000;
    const vh = playerCount === 2 ? Math.round(1000 / 1.42) : 1000;
    const cx = vw / 2;
    const cy = vh / 2;
    const pits = [];
    const sectors = [];
    let minCenterDist = 9999;

    if (playerCount === 2) {
      // Classic stadium layout: Player 1 at bottom (right -> left clockwise),
      // Player 2 at top (left -> right clockwise).
      const cols = [210, 355, 500, 645, 790];
      const p1Y = Math.round(vh * 0.72);
      const p2Y = Math.round(vh * 0.28);

      // Player 1: Box 0..4 from right to left (clockwise around bottom)
      for (let b = 0; b < 5; b++) {
        pits.push({
          position: b,
          playerId: 0,
          boxIndex: b,
          x: cols[4 - b],
          y: p1Y
        });
      }
      sectors.push({
        playerId: 0,
        x: cx,
        y: Math.round(vh * 0.90),
        startAngle: 0,
        endAngle: 0
      });

      // Player 2: Box 0..4 from left to right (clockwise around top)
      for (let b = 0; b < 5; b++) {
        pits.push({
          position: 5 + b,
          playerId: 1,
          boxIndex: b,
          x: cols[b],
          y: p2Y
        });
      }
      sectors.push({
        playerId: 1,
        x: cx,
        y: Math.round(vh * 0.10),
        startAngle: 0,
        endAngle: 0
      });

      minCenterDist = cols[1] - cols[0];
    } else if (playerCount === 4) {
      // Rounded square edge grouping inside circular wooden arena (clockwise)
      const edge = 312;
      const spread = [-196, -98, 0, 98, 196];
      const tagOff = 212;

      // Player 1 bottom (right -> left)
      for (let b = 0; b < 5; b++) {
        pits.push({ position: b, playerId: 0, boxIndex: b, x: cx + spread[4 - b], y: cy + edge });
      }
      sectors.push({ playerId: 0, x: cx, y: cy + tagOff });

      // Player 2 left (bottom -> top)
      for (let b = 0; b < 5; b++) {
        pits.push({ position: 5 + b, playerId: 1, boxIndex: b, x: cx - edge, y: cy + spread[4 - b] });
      }
      sectors.push({ playerId: 1, x: cx - tagOff, y: cy });

      // Player 3 top (left -> right)
      for (let b = 0; b < 5; b++) {
        pits.push({ position: 10 + b, playerId: 2, boxIndex: b, x: cx + spread[b], y: cy - edge });
      }
      sectors.push({ playerId: 2, x: cx, y: cy - tagOff });

      // Player 4 right (top -> bottom)
      for (let b = 0; b < 5; b++) {
        pits.push({ position: 15 + b, playerId: 3, boxIndex: b, x: cx + edge, y: cy + spread[b] });
      }
      sectors.push({ playerId: 3, x: cx + tagOff, y: cy });

      minCenterDist = 98;
    } else {
      // 3, 5, 6 players: Even regular polygon edges clockwise starting at bottom (90°).
      // All pits stay comfortably inside the carved wooden ring; player tags sit
      // cleanly INSIDE the ring facing each player's 5-box group (zero overlap!).
      const apothem = playerCount === 3 ? 255 : playerCount === 5 ? 320 : 348;
      const sideFactor = playerCount === 3 ? 0.64 : playerCount === 5 ? 0.72 : 0.76;
      const halfSide = apothem * Math.tan(Math.PI / playerCount);
      const bowOut = playerCount === 3 ? 26 : playerCount === 5 ? 20 : 14;
      const tagDist = playerCount === 3 ? 178 : playerCount === 5 ? 236 : 262;

      for (let p = 0; p < playerCount; p++) {
        const theta = Math.PI / 2 + (p * Math.PI * 2) / playerCount;
        const nx = Math.cos(theta);
        const ny = Math.sin(theta);
        // Clockwise tangent vector around center (in screen coords where +Y is down)
        const tx = -ny;
        const ty = nx;

        const baseX = cx + nx * apothem;
        const baseY = cy + ny * apothem;

        for (let b = 0; b < 5; b++) {
          const frac = (b - 2) / 2; // -1 .. +1
          const along = frac * halfSide * sideFactor;
          const curve = (1 - frac * frac) * bowOut;
          pits.push({
            position: p * 5 + b,
            playerId: p,
            boxIndex: b,
            x: baseX + tx * along + nx * curve,
            y: baseY + ty * along + ny * curve
          });
        }

        const tagR = tagDist;
        sectors.push({
          playerId: p,
          x: cx + nx * tagR,
          y: cy + ny * tagR
        });
      }

      // Compute true minimum center-to-center distance across all pits
      for (let i = 0; i < pits.length; i++) {
        for (let j = i + 1; j < pits.length; j++) {
          const dx = pits[i].x - pits[j].x;
          const dy = pits[i].y - pits[j].y;
          const d = Math.hypot(dx, dy);
          if (d < minCenterDist) minCenterDist = d;
        }
      }
    }

    // Clamp pit diameter in viewBox units so pits never overlap (accounting for 3px borders)
    const maxPitVw =
      playerCount === 2 ? 114 :
      playerCount === 3 ? 98 :
      playerCount === 4 ? 86 :
      playerCount === 5 ? 82 : 74;
    const pitDiameterVw = Math.max(48, Math.min(maxPitVw, minCenterDist * 0.78));
    // Use square inner bound for circular 3..6P boards so a sudden 2P->3P
    // aspect-ratio switch can never momentarily oversize pits.
    const effW = playerCount === 2 ? stageWidth : Math.min(stageWidth || 480, stageHeight || stageWidth || 480);
    const minDistPx = effW > 0 ? (minCenterDist / vw) * effW : 48;
    const pitSizePx = effW > 0
      ? Math.max(22, Math.min(Math.round((pitDiameterVw / vw) * effW), Math.floor(minDistPx - 5)))
      : 48;

    return {
      vw,
      vh,
      cx,
      cy,
      pits,
      sectors,
      pitDiameterVw,
      pitSizePx,
      minCenterDist
    };
  }

  /* ── App State ──────────────────────────────────────────────────────────── */
  const settings = Storage.loadSettings();
  let state = Logic.initializeGame(settings.lastPlayerCount, {
    mode: settings.lastMode,
    playerNames: settings.lastPlayerNames,
    playerTypes: settings.lastPlayerTypes
  });
  let displayBoard = state.board.slice();
  let displayScores = state.scores.slice();
  let displayEliminated = state.eliminated.slice();
  let displayActivePlayer = state.activePlayer;
  let lastTurnHighlights = {
    selectedPos: -1,
    relayPickupPos: -1,
    dropPulsePos: -1,
    lastDropPos: -1,
    threePositions: [],
    emptySkipPos: -1,
    emptyCapturePos: -1,
    sweepPositions: []
  };
  let isAnimating = false;
  let animTimers = [];
  let aiTimer = null;
  let geometry = null;
  let modalOpenId = null;
  let draftPlayerCount = settings.lastPlayerCount;
  let draftMode = settings.lastMode;
  let draftNames = settings.lastPlayerNames.slice();
  let draftTypes = settings.lastPlayerTypes.slice();
  let hasActiveGame = false;
  let toastTimer = null;

  // DOM References
  const el = {
    boardStage: document.getElementById("board-stage"),
    boardSvg: document.getElementById("board-svg"),
    boardCenter: document.getElementById("board-center"),
    centerPhase: document.getElementById("center-phase"),
    centerTotal: document.getElementById("center-total"),
    pitsLayer: document.getElementById("pits-layer"),
    animLayer: document.getElementById("anim-layer"),
    playerCards: document.getElementById("player-cards"),
    conservationChip: document.getElementById("conservation-chip"),
    hudTurnNum: document.getElementById("hud-turn-num"),
    hudBoardCount: document.getElementById("hud-board-count"),
    hudCollectedCount: document.getElementById("hud-collected-count"),
    hudModeBadge: document.getElementById("hud-mode-badge"),
    turnBanner: document.getElementById("turn-banner"),
    turnDot: document.getElementById("turn-dot"),
    turnText: document.getElementById("turn-text"),
    actionFeed: document.getElementById("action-feed"),
    srLive: document.getElementById("sr-live"),
    toast: document.getElementById("toast"),

    btnRules: document.getElementById("btn-rules"),
    btnSound: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),
    btnMotion: document.getElementById("btn-motion"),
    motionIcon: document.getElementById("motion-icon"),
    btnMenu: document.getElementById("btn-menu"),
    btnQuickNew: document.getElementById("btn-quick-new"),
    btnQuickReset: document.getElementById("btn-quick-reset"),
    btnQuickChange: document.getElementById("btn-quick-change"),

    setupModal: document.getElementById("setup-modal"),
    setupCloseBtn: document.getElementById("setup-close-btn"),
    setupForm: document.getElementById("setup-form"),
    resumeBox: document.getElementById("resume-box"),
    resumeSummary: document.getElementById("resume-summary"),
    btnResumeGame: document.getElementById("btn-resume-game"),
    playerCountGroup: document.getElementById("player-count-group"),
    playerNamesGrid: document.getElementById("player-names-grid"),
    btnPresetPvp: document.getElementById("btn-preset-pvp"),
    btnPresetSolo: document.getElementById("btn-preset-solo"),
    aiDiffRow: document.getElementById("ai-diff-row"),
    optSound: document.getElementById("opt-sound"),
    optReduceAnim: document.getElementById("opt-reduce-anim"),
    optArrows: document.getElementById("opt-arrows"),
    btnSetupRules: document.getElementById("btn-setup-rules"),
    btnSetupReset: document.getElementById("btn-setup-reset"),

    rulesModal: document.getElementById("rules-modal"),
    rulesCloseBtn: document.getElementById("rules-close-btn"),
    rulesOkBtn: document.getElementById("rules-ok-btn"),

    gameoverModal: document.getElementById("gameover-modal"),
    gameoverKicker: document.getElementById("gameover-kicker"),
    gameoverTitle: document.getElementById("gameover-title"),
    gameoverSub: document.getElementById("gameover-sub"),
    finalScoreboard: document.getElementById("final-scoreboard"),
    finalConservation: document.getElementById("final-conservation"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnGameoverNew: document.getElementById("btn-gameover-new"),
    btnGameoverPlayers: document.getElementById("btn-gameover-players"),

    confirmModal: document.getElementById("confirm-modal"),
    confirmCancelBtn: document.getElementById("confirm-cancel-btn"),
    confirmOkBtn: document.getElementById("confirm-ok-btn")
  };

  function isMotionReduced() {
    if (settings.reduceAnimations) return true;
    if (root.GPG && root.GPG.a11y && root.GPG.a11y.prefersReducedMotion()) return true;
    return false;
  }

  function clearAiTimer() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
  }

  function clearAnimTimers() {
    clearAiTimer();
    while (animTimers.length) {
      clearTimeout(animTimers.pop());
    }
    isAnimating = false;
    el.animLayer.innerHTML = "";
  }

  function schedule(fn, delayMs) {
    const id = setTimeout(() => {
      const idx = animTimers.indexOf(id);
      if (idx >= 0) animTimers.splice(idx, 1);
      fn();
    }, delayMs);
    animTimers.push(id);
    return id;
  }

  function announce(msg) {
    if (root.GPG && root.GPG.a11y && root.GPG.a11y.announce) {
      root.GPG.a11y.announce(el.srLive, msg);
    } else if (el.srLive) {
      el.srLive.textContent = msg;
    }
  }

  function showToast(msg, durationMs) {
    if (!el.toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.hidden = false;
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
      toastTimer = null;
    }, durationMs || 2200);
  }

  function getAnimSpeed() {
    const speeds = Config.ANIM_SPEEDS || {};
    return speeds[settings.animSpeed] || speeds.slow || {
      pickupMs: 520,
      dropMs: 480,
      relayPauseMs: 820,
      flyMs: 380,
      threeHighlightMs: 1100,
      emptyHighlightMs: 1050,
      afterCaptureMs: 650
    };
  }

  function syncPreferencesUI() {
    Audio.setEnabled(settings.soundEnabled);
    document.body.classList.toggle("reduce-animations", Boolean(settings.reduceAnimations));
    const sp = getAnimSpeed();
    document.documentElement.style.setProperty("--gk-fly-ms", sp.flyMs + "ms");

    el.btnSound.setAttribute("aria-pressed", settings.soundEnabled ? "true" : "false");
    el.btnSound.setAttribute("aria-label", settings.soundEnabled ? "Sound Effects On" : "Sound Effects Off");
    el.soundIcon.textContent = settings.soundEnabled ? "\uD83D\uDD0A" : "\uD83D\uDD07";

    el.btnMotion.setAttribute("aria-pressed", settings.reduceAnimations ? "true" : "false");
    el.btnMotion.setAttribute("aria-label", settings.reduceAnimations ? "Animations Reduced" : "Animations Enabled");
    el.motionIcon.textContent = settings.reduceAnimations ? "\u23E9" : "\u2728";

    el.optSound.checked = settings.soundEnabled;
    el.optReduceAnim.checked = settings.reduceAnimations;
    el.optArrows.checked = settings.showSequenceArrows;
    document.querySelectorAll(".gk-speed-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-speed") === settings.animSpeed ? "true" : "false");
    });
  }

  function persistSettings() {
    Storage.saveSettings(settings);
  }

  /* ── SVG Board Background & Clockwise Sowing Sequence Arrows ────────────── */
  function renderBoardSvg() {
    if (!geometry) return;
    const { vw, vh, cx, cy, pits, pitDiameterVw } = geometry;
    el.boardSvg.setAttribute("viewBox", "0 0 " + vw + " " + vh);

    const parts = [];
    parts.push(`
      <defs>
        <radialGradient id="gkBoardWood" cx="42%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#f0c892"/>
          <stop offset="55%" stop-color="#d79655"/>
          <stop offset="100%" stop-color="#a86228"/>
        </radialGradient>
        <filter id="gkSoftShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#1d2b53" flood-opacity="0.18"/>
        </filter>
      </defs>
    `);

    if (state.playerCount === 2) {
      parts.push(`<rect x="52" y="102" width="${vw - 104}" height="${vh - 204}" rx="150" fill="url(#gkBoardWood)" stroke="#1d2b53" stroke-width="7" filter="url(#gkSoftShadow)"/>`);
      parts.push(`<rect x="74" y="124" width="${vw - 148}" height="${vh - 248}" rx="130" fill="none" stroke="rgba(255,248,225,0.55)" stroke-width="3" stroke-dasharray="10 8"/>`);
      // Divider bands hinting P1 vs P2 zones
      parts.push(`<rect x="115" y="${Math.round(vh * 0.59)}" width="${vw - 230}" height="${Math.round(vh * 0.26)}" rx="66" fill="${Config.PLAYER_THEMES[0].soft}" fill-opacity="0.28" stroke="${Config.PLAYER_THEMES[0].primary}" stroke-width="3" stroke-opacity="0.55"/>`);
      parts.push(`<rect x="115" y="${Math.round(vh * 0.15)}" width="${vw - 230}" height="${Math.round(vh * 0.26)}" rx="66" fill="${Config.PLAYER_THEMES[1].soft}" fill-opacity="0.28" stroke="${Config.PLAYER_THEMES[1].primary}" stroke-width="3" stroke-opacity="0.55"/>`);
    } else {
      const outerR = state.playerCount === 3 ? 462 : state.playerCount === 4 ? 464 : 468;
      const innerR = outerR - 22;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="url(#gkBoardWood)" stroke="#1d2b53" stroke-width="7" filter="url(#gkSoftShadow)"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="rgba(255,248,225,0.5)" stroke-width="3" stroke-dasharray="10 8"/>`);

      // Subtle player zone backing capsules linking each player's 5 boxes
      for (let p = 0; p < state.playerCount; p++) {
        const group = pits.slice(p * 5, p * 5 + 5);
        const dStr = group.map((pt, idx) => (idx === 0 ? "M" : "L") + pt.x.toFixed(1) + " " + pt.y.toFixed(1)).join(" ");
        const theme = Config.PLAYER_THEMES[p % Config.PLAYER_THEMES.length];
        const isElim = Boolean(displayEliminated[p]);
        parts.push(`<path d="${dStr}" fill="none" stroke="${isElim ? "#8f9cae" : theme.primary}" stroke-opacity="${isElim ? "0.14" : "0.34"}" stroke-width="${Math.round(pitDiameterVw * 1.18)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    }

    // Optional clockwise sowing arrows connecting only ACTIVE (non-eliminated) boxes!
    // When a player is eliminated, arrows visibly skip past their unused boxes.
    if (settings.showSequenceArrows) {
      parts.push(`<defs>
        <marker id="gkArrowHead" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="rgba(29,43,83,0.68)"/>
        </marker>
      </defs>`);
      const activeIndices = [];
      for (let i = 0; i < pits.length; i++) {
        if (!displayEliminated[pits[i].playerId]) activeIndices.push(i);
      }
      const rPad = pitDiameterVw * 0.56;
      for (let k = 0; k < activeIndices.length; k++) {
        const aIdx = activeIndices[k];
        const bIdx = activeIndices[(k + 1) % activeIndices.length];
        const a = pits[aIdx];
        const b = pits[bIdx];
        if (!a || !b || aIdx === bIdx) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist < rPad * 1.4) continue;
        const ux = dx / dist;
        const uy = dy / dist;
        const sx = a.x + ux * (rPad * 0.9);
        const sy = a.y + uy * (rPad * 0.9);
        const ex = b.x - ux * (rPad * 0.95);
        const ey = b.y - uy * (rPad * 0.95);
        const crossPlayer = a.playerId !== b.playerId;
        parts.push(
          `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="rgba(29,43,83,${crossPlayer ? "0.58" : "0.45"})" stroke-width="${crossPlayer ? 3.8 : 2.6}" stroke-dasharray="${crossPlayer ? "7 4" : "none"}" marker-end="url(#gkArrowHead)"/>`
        );
      }
    }

    // Subtle decorative rangoli ring around center emblem
    const ringR = state.playerCount === 2 ? 96 : state.playerCount === 3 ? 112 : 132;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${ringR}" fill="rgba(255,248,225,0.28)" stroke="rgba(29,43,83,0.22)" stroke-width="2.5" stroke-dasharray="6 6"/>`);

    el.boardSvg.innerHTML = parts.join("");
  }

  /* ── Full Board Pit & Sector Rendering ──────────────────────────────────── */
  function rebuildGeometryAndPits() {
    el.boardStage.setAttribute("data-player-count", String(state.playerCount));
    geometry = computeBoardGeometry(state.playerCount, el.boardStage.clientWidth || 480, el.boardStage.clientHeight || 480);
    renderBoardSvg();

    const frag = document.createDocumentFragment();
    const { vw, vh, pits, sectors, pitSizePx } = geometry;

    // Sector labels showing each player's name & captured count right beside their 5 boxes
    for (let s = 0; s < sectors.length; s++) {
      const sec = sectors[s];
      const theme = Config.PLAYER_THEMES[sec.playerId % Config.PLAYER_THEMES.length];
      const tag = document.createElement("div");
      tag.className = "gk-sector-tag";
      tag.setAttribute("data-sector-player", String(sec.playerId));
      tag.style.left = ((sec.x / vw) * 100).toFixed(2) + "%";
      tag.style.top = ((sec.y / vh) * 100).toFixed(2) + "%";
      tag.style.setProperty("--p-primary", theme.primary);
      tag.style.setProperty("--p-soft", theme.soft);
      tag.style.setProperty("--p-border", theme.border);
      tag.style.setProperty("--p-ring", theme.ring);

      const nameSpan = document.createElement("span");
      nameSpan.className = "gk-sector-name";
      nameSpan.textContent = state.playerNames[sec.playerId];
      const scoreSpan = document.createElement("span");
      scoreSpan.className = "gk-sector-score";
      scoreSpan.textContent = String(displayScores[sec.playerId] || 0);

      tag.appendChild(nameSpan);
      tag.appendChild(scoreSpan);
      frag.appendChild(tag);
    }

    // Interactive Pit buttons
    for (let i = 0; i < pits.length; i++) {
      const pt = pits[i];
      const theme = Config.PLAYER_THEMES[pt.playerId % Config.PLAYER_THEMES.length];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gk-pit";
      btn.setAttribute("data-pos", String(pt.position));
      btn.setAttribute("data-player", String(pt.playerId));
      btn.setAttribute("data-box", String(pt.boxIndex));
      btn.style.left = ((pt.x / vw) * 100).toFixed(2) + "%";
      btn.style.top = ((pt.y / vh) * 100).toFixed(2) + "%";
      btn.style.width = pitSizePx + "px";
      btn.style.height = pitSizePx + "px";
      btn.style.setProperty("--p-primary", theme.primary);
      btn.style.setProperty("--p-soft", theme.soft);
      btn.style.setProperty("--p-border", theme.border);
      btn.style.setProperty("--p-ring", theme.ring);

      const numLabel = document.createElement("span");
      numLabel.className = "gk-pit-num-label";
      numLabel.setAttribute("aria-hidden", "true");
      numLabel.textContent = String(pt.boxIndex + 1);

      const cluster = document.createElement("span");
      cluster.className = "gk-seed-cluster";
      cluster.setAttribute("aria-hidden", "true");

      const badge = document.createElement("span");
      badge.className = "gk-pit-count";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "0";

      btn.appendChild(numLabel);
      btn.appendChild(cluster);
      btn.appendChild(badge);

      btn.addEventListener("click", () => handlePitClick(pt.playerId, pt.boxIndex));
      frag.appendChild(btn);
    }

    el.pitsLayer.innerHTML = "";
    el.pitsLayer.appendChild(frag);
    updateBoardVisuals();
    requestAnimationFrame(() => {
      const cw = el.boardStage.clientWidth;
      const ch = el.boardStage.clientHeight;
      if (cw > 0 && ch > 0) {
        geometry = computeBoardGeometry(state.playerCount, cw, ch);
        el.pitsLayer.querySelectorAll(".gk-pit").forEach((btn) => {
          btn.style.width = geometry.pitSizePx + "px";
          btn.style.height = geometry.pitSizePx + "px";
        });
      }
    });
  }

  function renderSeedsInsidePit(pitEl, count, playerId, posIndex) {
    const cluster = pitEl.querySelector(".gk-seed-cluster");
    if (!cluster) return;
    const prevKey = cluster.getAttribute("data-count");
    if (prevKey === String(count)) return;
    cluster.setAttribute("data-count", String(count));
    cluster.innerHTML = "";
    if (count <= 0) return;

    const theme = Config.PLAYER_THEMES[playerId % Config.PLAYER_THEMES.length];
    const coords = getSeedCoords(count, posIndex);
    const seedPx = geometry
      ? Math.max(5, Math.min(13, Math.round(geometry.pitSizePx * (count <= 5 ? 0.24 : 0.19))))
      : 8;

    coords.forEach((pt, idx) => {
      const seed = document.createElement("span");
      const kind = idx % 3 === 1 ? "kind-cowrie" : idx % 5 === 4 ? "kind-stone" : "kind-bead";
      seed.className = "gk-seed " + kind;
      seed.style.width = seedPx + "px";
      seed.style.height = seedPx + "px";
      seed.style.left = pt[0].toFixed(1) + "%";
      seed.style.top = pt[1].toFixed(1) + "%";
      seed.style.setProperty("--s-main", theme.seedPrimary);
      seed.style.setProperty("--s-hi", theme.seedHighlight);
      seed.style.setProperty("--s-dk", theme.seedDark);
      cluster.appendChild(seed);
    });
  }

  function updateBoardVisuals() {
    const activePlayer = displayActivePlayer;
    const pitBtns = el.pitsLayer.querySelectorAll(".gk-pit");

    pitBtns.forEach((btn) => {
      const pos = Number(btn.getAttribute("data-pos"));
      const pId = Number(btn.getAttribute("data-player"));
      const boxIdx = Number(btn.getAttribute("data-box"));
      const count = displayBoard[pos] || 0;
      const isElim = Boolean(displayEliminated[pId]);
      const isHumanTurn = !Logic.isComputerPlayer(state, activePlayer);
      const isPlayable = !isAnimating && !state.isGameOver && !isElim && isHumanTurn && pId === activePlayer && count > 0;

      btn.classList.toggle("is-playable", isPlayable);
      btn.classList.toggle("is-empty", count === 0);
      btn.classList.toggle("is-eliminated-owner", isElim);
      btn.classList.toggle("is-three-ready", !isElim && count === Config.THREE_PIECE_TARGET);
      btn.classList.toggle("is-selected", lastTurnHighlights.selectedPos === pos);
      btn.classList.toggle("is-relay-pickup", lastTurnHighlights.relayPickupPos === pos);
      btn.classList.toggle("is-drop-pulse", lastTurnHighlights.dropPulsePos === pos);
      btn.classList.toggle("is-last-drop", lastTurnHighlights.lastDropPos === pos);
      btn.classList.toggle("is-three-highlight", lastTurnHighlights.threePositions.includes(pos));
      btn.classList.toggle("is-empty-skip", lastTurnHighlights.emptySkipPos === pos);
      btn.classList.toggle("is-empty-capture-highlight", lastTurnHighlights.emptyCapturePos === pos);
      btn.classList.toggle("is-sweep-highlight", (lastTurnHighlights.sweepPositions || []).includes(pos));

      btn.setAttribute("aria-disabled", isPlayable ? "false" : "true");
      btn.setAttribute("tabindex", isPlayable ? "0" : "-1");

      const ownerName = state.playerNames[pId] || "Player " + (pId + 1);
      const label =
        ownerName +
        (isElim ? " (Out)" : "") +
        ", Box " +
        (boxIdx + 1) +
        ", " +
        count +
        (count === 1 ? " piece" : " pieces") +
        (isPlayable ? ", tap to sow" : "");
      btn.setAttribute("aria-label", label);

      const badge = btn.querySelector(".gk-pit-count");
      if (badge) badge.textContent = String(count);

      renderSeedsInsidePit(btn, count, pId, pos);
    });

    // Update sector tags
    const tags = el.pitsLayer.querySelectorAll(".gk-sector-tag");
    tags.forEach((tag) => {
      const pId = Number(tag.getAttribute("data-sector-player"));
      const isElim = Boolean(displayEliminated[pId]);
      tag.classList.toggle("is-active", !state.isGameOver && !isElim && pId === activePlayer);
      tag.classList.toggle("is-eliminated", isElim);
      const nameSpan = tag.querySelector(".gk-sector-name");
      if (nameSpan) nameSpan.textContent = state.playerNames[pId] + (isElim ? " (Out)" : "");
      const scoreSpan = tag.querySelector(".gk-sector-score");
      if (scoreSpan) scoreSpan.textContent = String(displayScores[pId] || 0);
    });

    updateHUDAndScoreboard();
  }

  function updateHUDAndScoreboard() {
    const onBoard = displayBoard.reduce((a, b) => a + (b || 0), 0);
    const collected = displayScores.reduce((a, b) => a + (b || 0), 0);

    el.hudTurnNum.textContent = String(state.turnNumber);
    el.hudBoardCount.textContent = String(onBoard);
    el.hudCollectedCount.textContent = String(collected);
    el.centerTotal.textContent = "Total: " + state.totalStartingPieces;
    el.conservationChip.textContent = state.totalStartingPieces + " = " + onBoard + " + " + collected;

    const isRelaxed = state.mode === "relaxed";
    el.hudModeBadge.textContent = isRelaxed ? "Relaxed" : "Normal";
    el.hudModeBadge.classList.toggle("is-relaxed", isRelaxed);

    const activeTheme = Config.PLAYER_THEMES[displayActivePlayer % Config.PLAYER_THEMES.length];
    el.turnDot.style.background = activeTheme.primary;
    el.turnDot.style.boxShadow = "0 0 0 3px " + activeTheme.ring;

    if (state.isGameOver && !isAnimating) {
      const w = Logic.getWinner(state);
      el.turnText.textContent = w.isTie
        ? "Game Over — Tie at " + w.highestScore + " pieces!"
        : "Game Over — " + w.winners[0].name + " wins (" + w.highestScore + ")!";
      el.centerPhase.textContent = "DONE";
    } else if (!isAnimating) {
      el.turnText.textContent = state.playerNames[displayActivePlayer] + "'s Turn — Pick a box";
      el.centerPhase.textContent = "SOW → 3 → 0";
    }

    // Scoreboard cards
    const frag = document.createDocumentFragment();
    for (let i = 0; i < state.playerCount; i++) {
      const theme = Config.PLAYER_THEMES[i % Config.PLAYER_THEMES.length];
      let playerOnBoard = 0;
      const start = i * state.boxesPerPlayer;
      for (let b = 0; b < state.boxesPerPlayer; b++) {
        playerOnBoard += displayBoard[start + b] || 0;
      }
      const isElim = Boolean(displayEliminated[i]);
      const isTurn = !state.isGameOver && !isElim && i === displayActivePlayer;

      const card = document.createElement("div");
      card.className = "gk-player-card" + (isTurn ? " is-active" : "") + (isElim ? " is-eliminated" : "");
      card.setAttribute("data-card-player", String(i));
      card.style.setProperty("--p-primary", theme.primary);
      card.style.setProperty("--p-soft", theme.soft);
      card.style.setProperty("--p-border", theme.border);
      card.style.setProperty("--p-ring", theme.ring);

      const left = document.createElement("div");
      left.className = "gk-pc-left";

      const badge = document.createElement("div");
      badge.className = "gk-pc-badge";
      badge.textContent = theme.shortLabel;

      const info = document.createElement("div");
      info.className = "gk-pc-info";

      const nameRow = document.createElement("div");
      nameRow.className = "gk-pc-name";
      nameRow.textContent = state.playerNames[i];
      if (Logic.isComputerPlayer(state, i)) {
        const cpuTag = document.createElement("span");
        cpuTag.className = "gk-pc-cpu-tag";
        cpuTag.textContent = "CPU";
        nameRow.appendChild(cpuTag);
      }

      const meta = document.createElement("div");
      meta.className = "gk-pc-meta";
      if (isElim) {
        meta.textContent = "Eliminated";
        const outTag = document.createElement("span");
        outTag.className = "gk-pc-out-tag";
        outTag.textContent = "Out";
        meta.appendChild(outTag);
      } else {
        meta.textContent = playerOnBoard > 0
          ? "On board: " + playerOnBoard
          : "On board: 0";
        if (isTurn) {
          const tag = document.createElement("span");
          tag.className = "gk-pc-turn-tag";
          tag.textContent = "Turn";
          meta.appendChild(tag);
        }
      }

      info.appendChild(nameRow);
      info.appendChild(meta);
      left.appendChild(badge);
      left.appendChild(info);

      const scoreBox = document.createElement("div");
      scoreBox.className = "gk-pc-score";
      const num = document.createElement("strong");
      num.textContent = String(displayScores[i] || 0);
      const lbl = document.createElement("span");
      lbl.textContent = "Captured";
      scoreBox.appendChild(num);
      scoreBox.appendChild(lbl);

      card.appendChild(left);
      card.appendChild(scoreBox);
      frag.appendChild(card);
    }

    el.playerCards.innerHTML = "";
    el.playerCards.appendChild(frag);
  }

  /* ── Flying Seed & Popup Visual Effects ─────────────────────────────────── */
  function spawnFlyingSeed(fromPos, toPos, color) {
    if (!geometry || isMotionReduced()) return;
    const sp = getAnimSpeed();
    const a = geometry.pits[fromPos];
    const b = geometry.pits[toPos];
    if (!a || !b) return;
    const dot = document.createElement("span");
    dot.className = "gk-flying-seed";
    dot.style.left = ((a.x / geometry.vw) * 100).toFixed(2) + "%";
    dot.style.top = ((a.y / geometry.vh) * 100).toFixed(2) + "%";
    if (color) {
      dot.style.background = "radial-gradient(circle at 30% 30%, #ffffff, " + color + " 70%)";
    }
    el.animLayer.appendChild(dot);

    // Trigger transition next frame
    requestAnimationFrame(() => {
      dot.style.left = ((b.x / geometry.vw) * 100).toFixed(2) + "%";
      dot.style.top = ((b.y / geometry.vh) * 100).toFixed(2) + "%";
      dot.style.transform = "translate(-50%, -50%) scale(0.88)";
    });
    schedule(() => {
      dot.remove();
    }, sp.flyMs + 60);
  }

  function spawnFloatPopup(pos, text, isEmptyRule) {
    if (!geometry) return;
    const pt = geometry.pits[pos];
    if (!pt) return;
    const pop = document.createElement("span");
    pop.className = "gk-float-pop" + (isEmptyRule ? " is-empty-rule" : "");
    pop.textContent = text;
    pop.style.left = ((pt.x / geometry.vw) * 100).toFixed(2) + "%";
    pop.style.top = ((pt.y / geometry.vh) * 100).toFixed(2) + "%";
    el.animLayer.appendChild(pop);
    schedule(() => pop.remove(), 1100);
  }

  /* ── Handle Player Move & Replay Deterministic Events ───────────────────── */
  function buildSummaryText(events) {
    const bits = [];
    const relayNote = events.relayCount > 0
      ? " (" + events.laps.length + " relay laps)"
      : "";
    bits.push(events.actorName + " sowed from Box " + (events.selectedBoxIndex + 1) + relayNote);

    if (events.threePieceCaptures.length > 0) {
      const grouped = new Map();
      events.threePieceCaptures.forEach((cap) => {
        grouped.set(cap.ownerId, (grouped.get(cap.ownerId) || 0) + cap.count);
      });
      const threeParts = [];
      grouped.forEach((amt, ownerId) => {
        threeParts.push(state.playerNames[ownerId] + " +" + amt);
      });
      bits.push("गाय नियम (3): " + threeParts.join(", "));
    }

    if (events.emptyBoxCheck.triggered) {
      if (events.emptyBoxCheck.captured) {
        bits.push(
          "After empty box: " +
            events.actorName +
            " collected " +
            events.emptyBoxCheck.collectedCount +
            " from " +
            state.playerNames[events.emptyBoxCheck.capturePlayerId] +
            " Box " +
            (events.emptyBoxCheck.captureBoxIndex + 1)
        );
      } else {
        bits.push("Box after empty box is also empty (0 bonus)");
      }
    }

    if (events.newlyEliminated && events.newlyEliminated.length > 0) {
      const names = events.newlyEliminated.map((id) => state.playerNames[id]).join(", ");
      bits.push("Eliminated (boxes retired): " + names);
    }

    if (events.sweep) {
      bits.push(
        "Last survivor! " +
          events.sweep.survivorName +
          " collected all " +
          events.sweep.collectedCount +
          " remaining seeds"
      );
    }

    return bits.join(" · ");
  }

  function scheduleAiTurnIfNeeded() {
    clearAiTimer();
    if (modalOpenId || isAnimating || state.isGameOver) return;
    if (!AI || !Logic.isComputerPlayer(state, state.activePlayer)) return;

    const cpuName = state.playerNames[state.activePlayer];
    el.turnText.textContent = cpuName + " (Computer) is thinking…";
    el.centerPhase.textContent = "CPU TURN";
    const thinkMs = isMotionReduced() ? 180 : Math.max(420, getAnimSpeed().pickupMs + 160);

    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (modalOpenId || isAnimating || state.isGameOver) return;
      if (!Logic.isComputerPlayer(state, state.activePlayer)) return;
      const chosenBox = AI.chooseMove(state, state.activePlayer, settings.aiDifficulty);
      if (chosenBox == null) return;
      executeMoveInternal(state.activePlayer, chosenBox, true);
    }, thinkMs);
  }

  function handlePitClick(playerId, boxIndex) {
    if (modalOpenId) return;
    if (isAnimating) {
      finishAnimationImmediately();
      return;
    }
    if (Logic.isComputerPlayer(state, state.activePlayer)) {
      showToast(state.playerNames[state.activePlayer] + " (Computer) is playing…", 1400);
      return;
    }
    executeMoveInternal(playerId, boxIndex, false);
  }

  function executeMoveInternal(playerId, boxIndex, isAiMove) {
    const result = Logic.executeTurn(state, playerId, boxIndex);
    if (!result.ok) {
      if (!isAiMove) {
        Audio.playInvalid();
        showToast(result.message, 1900);
        announce(result.message);
      }
      return;
    }

    // Commit deterministic next state IMMEDIATELY & persist (animations never own state!)
    state = result.state;
    hasActiveGame = !state.isGameOver;
    if (state.isGameOver) {
      Storage.clearSavedGame();
    } else {
      Storage.saveGame(state);
    }

    const events = result.events;
    if (!result.conservation.valid) {
      console.error("[Gaayicha Khel] Conservation error:", result.conservation.error);
    }

    if (isMotionReduced()) {
      applyFinalStateFromMove(events);
      return;
    }

    replayTurnAnimation(events);
  }

  function finishAnimationImmediately() {
    if (!isAnimating) return;
    clearAnimTimers();
    displayBoard = state.board.slice();
    displayScores = state.scores.slice();
    displayEliminated = state.eliminated.slice();
    displayActivePlayer = state.activePlayer;
    if (state.lastMove) {
      lastTurnHighlights = {
        selectedPos: -1,
        relayPickupPos: -1,
        dropPulsePos: -1,
        lastDropPos: state.lastMove.lastPosition,
        threePositions: [],
        emptySkipPos: state.lastMove.emptyPosition != null ? state.lastMove.emptyPosition : -1,
        emptyCapturePos: state.lastMove.emptyTargetPosition != null ? state.lastMove.emptyTargetPosition : -1,
        sweepPositions: []
      };
    }
    renderBoardSvg();
    updateBoardVisuals();
    if (state.isGameOver) {
      openGameOverModal();
    } else {
      scheduleAiTurnIfNeeded();
    }
  }

  function applyFinalStateFromMove(events) {
    displayBoard = state.board.slice();
    displayScores = state.scores.slice();
    displayEliminated = state.eliminated.slice();
    displayActivePlayer = state.activePlayer;
    lastTurnHighlights = {
      selectedPos: -1,
      relayPickupPos: -1,
      dropPulsePos: -1,
      lastDropPos: events.lastPosition,
      threePositions: [],
      emptySkipPos: events.emptyBoxCheck.triggered ? events.emptyBoxCheck.emptyPosition : -1,
      emptyCapturePos: events.emptyBoxCheck.captured ? events.emptyBoxCheck.capturePosition : -1,
      sweepPositions: []
    };

    Audio.playSelectBox();
    if (events.threePieceCaptures.length > 0) Audio.playThreeCapture(events.threePieceCaptures.length);
    if (events.emptyBoxCheck.captured || events.sweep) Audio.playEmptyCapture();

    const summary = buildSummaryText(events);
    el.actionFeed.textContent = summary;
    announce(summary);
    renderBoardSvg();
    updateBoardVisuals();

    if (events.newlyEliminated && events.newlyEliminated.length > 0 && !events.isGameOver) {
      const names = events.newlyEliminated.map((id) => state.playerNames[id]).join(", ");
      showToast(names + " eliminated (boxes removed from play)!", 2600);
    }

    if (events.isGameOver) {
      Audio.playGameComplete();
      openGameOverModal();
    } else {
      scheduleAiTurnIfNeeded();
    }
  }

  function replayTurnAnimation(events) {
    isAnimating = true;
    clearAnimTimers();
    isAnimating = true;

    const sp = getAnimSpeed();

    // Reset display snapshot to pre-move board for accurate step-by-step replay
    displayBoard = events.preBoard.slice();
    displayScores = events.preScores.slice();
    displayEliminated = events.preEliminated.slice();
    displayActivePlayer = events.actorId;
    lastTurnHighlights = {
      selectedPos: events.selectedPosition,
      relayPickupPos: -1,
      dropPulsePos: -1,
      lastDropPos: -1,
      threePositions: [],
      emptySkipPos: -1,
      emptyCapturePos: -1,
      sweepPositions: []
    };

    const actorTheme = Config.PLAYER_THEMES[events.actorId % Config.PLAYER_THEMES.length];
    Audio.playSelectBox();
    el.centerPhase.textContent = "PICK UP " + events.pickedUpCount;
    el.turnText.textContent = events.actorName + " picked up " + events.pickedUpCount + " seeds from Box " + (events.selectedBoxIndex + 1);
    el.actionFeed.textContent = "Lap 1: Preparing to sow clockwise… (tap board to skip animation)";
    updateBoardVisuals();

    let t = sp.pickupMs;

    // Replay every relay lap clearly (initial lap + any chained pickups)
    const laps = events.laps && events.laps.length > 0 ? events.laps : [{
      lap: 1,
      pickupPosition: events.selectedPosition,
      pickupPlayerId: events.actorId,
      pickupBoxIndex: events.selectedBoxIndex,
      pickedUpCount: events.pickedUpCount,
      drops: events.drops,
      relayed: false
    }];

    laps.forEach((lap, lapIdx) => {
      const pickupPos = lap.pickupPosition;
      const pickupName = state.playerNames[lap.pickupPlayerId];

      // Pickup pause & clear message
      if (lapIdx === 0) {
        schedule(() => {
          Audio.playPickup();
          displayBoard[pickupPos] = 0;
          updateBoardVisuals();
        }, t);
        t += Math.round(sp.pickupMs * 0.7);
      } else {
        schedule(() => {
          lastTurnHighlights.selectedPos = -1;
          lastTurnHighlights.dropPulsePos = -1;
          lastTurnHighlights.relayPickupPos = pickupPos;
          el.centerPhase.textContent = "RELAY LAP " + lap.lap;
          el.turnText.textContent =
            "Next box not empty! Picking up " +
            lap.pickedUpCount +
            " from " +
            pickupName +
            " Box " +
            (lap.pickupBoxIndex + 1);
          el.actionFeed.textContent = "Continuing to sow clockwise (Lap " + lap.lap + ")…";
          spawnFloatPopup(pickupPos, "Pickup " + lap.pickedUpCount + "!", false);
          Audio.playPickup();
          updateBoardVisuals();
        }, t);
        t += sp.relayPauseMs;

        schedule(() => {
          displayBoard[pickupPos] = 0;
          updateBoardVisuals();
        }, t);
        t += Math.round(sp.pickupMs * 0.65);
      }

      // Drop seeds 1 by 1 at deliberate readable pace
      const dropDelay = lap.pickedUpCount > 16 ? Math.round(sp.dropMs * 0.78) : sp.dropMs;
      let prevPos = pickupPos;
      lap.drops.forEach((drop, idx) => {
        const fromPos = prevPos;
        prevPos = drop.position;
        schedule(() => {
          lastTurnHighlights.relayPickupPos = -1;
          spawnFlyingSeed(fromPos, drop.position, actorTheme.seedPrimary);
          displayBoard[drop.position] = drop.countAfterDrop;
          lastTurnHighlights.dropPulsePos = drop.position;
          lastTurnHighlights.lastDropPos = drop.position;
          el.centerPhase.textContent =
            (laps.length > 1 ? "L" + lap.lap + " · " : "") +
            "DROP " + drop.stepInLap + "/" + lap.pickedUpCount;
          const dropOwner = state.playerNames[drop.playerId];
          el.actionFeed.textContent =
            "Dropped 1 in " + dropOwner + " Box " + (drop.boxIndex + 1) +
            " (now " + drop.countAfterDrop + ")";
          Audio.playDrop(idx);
          updateBoardVisuals();
        }, t);
        t += dropDelay;
      });

      // Slight breath at end of each lap so player sees where the last seed landed
      schedule(() => {
        lastTurnHighlights.selectedPos = -1;
        lastTurnHighlights.dropPulsePos = -1;
        updateBoardVisuals();
      }, t + 40);
      t += Math.round(sp.pickupMs * 0.65);
    });

    // Show why sowing ended (next box is empty!)
    if (events.emptyBoxCheck.triggered) {
      schedule(() => {
        lastTurnHighlights.emptySkipPos = events.emptyBoxCheck.emptyPosition;
        el.centerPhase.textContent = "NEXT EMPTY";
        el.turnText.textContent =
          "Next box (" +
          state.playerNames[events.emptyBoxCheck.emptyPlayerId] +
          " Box " +
          (events.emptyBoxCheck.emptyBoxIndex + 1) +
          ") is empty — sowing stops!";
        el.actionFeed.textContent = "Checking गाय नियम (3-piece boxes) and the box after the empty box…";
        updateBoardVisuals();
      }, t);
      t += Math.round(sp.emptyHighlightMs * 0.72);
    }

    // Step 3: Post-sowing three-piece collection (गाय नियम)
    if (events.threePieceCaptures.length > 0) {
      const threePosList = events.threePieceCaptures.map((c) => c.position);
      schedule(() => {
        lastTurnHighlights.threePositions = threePosList;
        el.centerPhase.textContent = "गाय नियम (3)!";
        el.turnText.textContent =
          "Three-piece rule! " +
          events.threePieceCaptures.length +
          " box" + (events.threePieceCaptures.length > 1 ? "es" : "") +
          " with exactly 3 seeds!";
        Audio.playThreeCapture(events.threePieceCaptures.length);
        updateBoardVisuals();
      }, t);
      t += sp.threeHighlightMs;

      schedule(() => {
        events.threePieceCaptures.forEach((cap) => {
          displayBoard[cap.position] = 0;
          displayScores[cap.ownerId] = (displayScores[cap.ownerId] || 0) + cap.count;
          spawnFloatPopup(cap.position, "+" + cap.count + " " + state.playerNames[cap.ownerId], false);
        });
        lastTurnHighlights.threePositions = [];
        updateBoardVisuals();
      }, t);
      t += sp.afterCaptureMs;
    }

    // Step 4: Empty-box collection (box immediately AFTER the empty box!)
    if (events.emptyBoxCheck.triggered) {
      if (events.emptyBoxCheck.captured) {
        schedule(() => {
          lastTurnHighlights.emptyCapturePos = events.emptyBoxCheck.capturePosition;
          el.centerPhase.textContent = "CAPTURE +" + events.emptyBoxCheck.collectedCount + "!";
          el.turnText.textContent =
            "Box after empty box has " +
            events.emptyBoxCheck.collectedCount +
            " seeds — " +
            events.actorName +
            " collects ALL!";
          Audio.playEmptyCapture();
          updateBoardVisuals();
        }, t);
        t += sp.emptyHighlightMs;

        schedule(() => {
          displayBoard[events.emptyBoxCheck.capturePosition] = 0;
          displayScores[events.emptyBoxCheck.collectorId] += events.emptyBoxCheck.collectedCount;
          spawnFloatPopup(
            events.emptyBoxCheck.capturePosition,
            "+" + events.emptyBoxCheck.collectedCount + " " + events.actorName,
            true
          );
          updateBoardVisuals();
        }, t);
        t += sp.afterCaptureMs;
      } else {
        schedule(() => {
          el.centerPhase.textContent = "0 BONUS";
          el.actionFeed.textContent = "Box after the empty box is also empty — 0 collected, turn ends.";
        }, t);
        t += Math.round(sp.afterCaptureMs * 0.85);
      }
    }

    // Step 4.5: Last-player-standing sweep animation (all remaining pieces -> survivor!)
    if (events.sweep && events.sweep.collectedCount > 0) {
      const sweepPositions = events.sweep.capturedBoxes.map((b) => b.position);
      schedule(() => {
        displayEliminated = state.eliminated.slice();
        lastTurnHighlights.sweepPositions = sweepPositions;
        el.centerPhase.textContent = "SWEEP +" + events.sweep.collectedCount + "!";
        el.turnText.textContent =
          "Only " +
          events.sweep.survivorName +
          " remains! Collecting all " +
          events.sweep.collectedCount +
          " remaining seeds!";
        Audio.playEmptyCapture();
        renderBoardSvg();
        updateBoardVisuals();
      }, t);
      t += sp.emptyHighlightMs;

      schedule(() => {
        events.sweep.capturedBoxes.forEach((b) => {
          displayBoard[b.position] = 0;
          spawnFloatPopup(b.position, "+" + b.count, false);
        });
        displayScores[events.sweep.survivorId] += events.sweep.collectedCount;
        lastTurnHighlights.sweepPositions = [];
        updateBoardVisuals();
      }, t);
      t += sp.afterCaptureMs;
    }

    // Step 5: Permanent elimination & hand off to next active player (or Game Over)
    schedule(() => {
      displayBoard = state.board.slice();
      displayScores = state.scores.slice();
      displayEliminated = state.eliminated.slice();
      displayActivePlayer = state.activePlayer;
      lastTurnHighlights = {
        selectedPos: -1,
        relayPickupPos: -1,
        dropPulsePos: -1,
        lastDropPos: events.lastPosition,
        threePositions: [],
        emptySkipPos: events.emptyBoxCheck.triggered ? events.emptyBoxCheck.emptyPosition : -1,
        emptyCapturePos: events.emptyBoxCheck.captured ? events.emptyBoxCheck.capturePosition : -1,
        sweepPositions: []
      };
      isAnimating = false;

      const summary = buildSummaryText(events);
      el.actionFeed.textContent = summary;
      announce(summary);

      renderBoardSvg();
      if (events.newlyEliminated && events.newlyEliminated.length > 0 && !events.isGameOver) {
        const names = events.newlyEliminated.map((id) => state.playerNames[id]).join(", ");
        showToast(names + " eliminated (boxes removed from play)!", 2800);
      }

      if (events.isGameOver) {
        Audio.playGameComplete();
        updateBoardVisuals();
        openGameOverModal();
      } else {
        Audio.playTurnChange();
        updateBoardVisuals();
        scheduleAiTurnIfNeeded();
      }
    }, t);
  }

  /* ── Modals & Focus Management ──────────────────────────────────────────── */
  function openModal(modalEl, id, initialFocus) {
    clearAiTimer();
    closeAllModals(true);
    modalEl.hidden = false;
    modalOpenId = id;
    if (root.GPG && root.GPG.a11y && root.GPG.a11y.trapFocus) {
      root.GPG.a11y.trapFocus(modalEl, {
        initialFocus: initialFocus || null,
        onEscape: () => {
          if (id === "setup" && !hasActiveGame && !Storage.hasSavedGame()) return;
          closeAllModals(false);
        }
      });
    }
  }

  function closeAllModals(keepTrap) {
    [el.setupModal, el.rulesModal, el.gameoverModal, el.confirmModal].forEach((m) => {
      if (m) m.hidden = true;
    });
    modalOpenId = null;
    if (!keepTrap && root.GPG && root.GPG.a11y && root.GPG.a11y.releaseFocus) {
      root.GPG.a11y.releaseFocus();
    }
  }

  function syncAiDiffRow() {
    let hasCpu = false;
    for (let i = 0; i < draftPlayerCount; i++) {
      if (draftTypes[i] === "computer") { hasCpu = true; break; }
    }
    if (el.aiDiffRow) el.aiDiffRow.hidden = !hasCpu;
    document.querySelectorAll(".gk-ai-diff-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-ai-diff") === settings.aiDifficulty ? "true" : "false");
    });
  }

  function renderNameInputs() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < draftPlayerCount; i++) {
      const theme = Config.PLAYER_THEMES[i % Config.PLAYER_THEMES.length];
      const isCpu = draftTypes[i] === "computer";
      const wrap = document.createElement("div");
      wrap.className = "gk-name-field";
      wrap.style.setProperty("--p-primary", theme.primary);
      wrap.style.setProperty("--p-soft", theme.soft);
      wrap.style.setProperty("--p-border", theme.border);

      const swatch = document.createElement("span");
      swatch.className = "gk-name-swatch";
      swatch.setAttribute("aria-hidden", "true");

      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 18;
      input.value = draftNames[i] || theme.defaultName;
      input.placeholder = theme.defaultName;
      input.setAttribute("aria-label", "Name for Player " + (i + 1));
      input.setAttribute("data-player-name-idx", String(i));
      input.addEventListener("input", () => {
        draftNames[i] = input.value;
      });

      const typeBtn = document.createElement("button");
      typeBtn.type = "button";
      typeBtn.className = "gk-name-type-btn" + (isCpu ? " is-cpu" : "");
      typeBtn.setAttribute("data-player-type-idx", String(i));
      typeBtn.setAttribute("aria-pressed", isCpu ? "true" : "false");
      typeBtn.setAttribute("aria-label", "Toggle Player " + (i + 1) + " Human or Computer");
      typeBtn.textContent = isCpu ? "CPU" : "Human";
      typeBtn.addEventListener("click", () => {
        const nextIsCpu = draftTypes[i] !== "computer";
        draftTypes[i] = nextIsCpu ? "computer" : "human";
        if (nextIsCpu && /^Player \d+$/.test(draftNames[i] || theme.defaultName)) {
          draftNames[i] = "Computer " + (i + 1);
        } else if (!nextIsCpu && /^Computer \d+$/.test(draftNames[i] || "")) {
          draftNames[i] = theme.defaultName;
        }
        renderNameInputs();
      });

      wrap.appendChild(swatch);
      wrap.appendChild(input);
      wrap.appendChild(typeBtn);
      frag.appendChild(wrap);
    }
    el.playerNamesGrid.innerHTML = "";
    el.playerNamesGrid.appendChild(frag);
    syncAiDiffRow();
  }

  function syncSetupForm() {
    el.playerCountGroup.querySelectorAll(".gk-count-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", Number(btn.getAttribute("data-count")) === draftPlayerCount ? "true" : "false");
    });
    document.querySelectorAll(".gk-mode-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-mode") === draftMode ? "true" : "false");
    });
    renderNameInputs();
    el.optSound.checked = settings.soundEnabled;
    el.optReduceAnim.checked = settings.reduceAnimations;
    el.optArrows.checked = settings.showSequenceArrows;

    const saved = Storage.loadGame();
    const canResume = Boolean(saved && !saved.state.isGameOver);
    el.resumeBox.hidden = !canResume;
    el.btnSetupReset.hidden = !canResume;
    if (canResume) {
      const s = saved.state;
      const modeText = s.mode === "relaxed" ? "Relaxed" : "Normal";
      el.resumeSummary.textContent =
        s.playerCount + " Players · Turn " + s.turnNumber + " · " + modeText + " · " + s.totalStartingPieces + " seeds";
    }
    el.setupCloseBtn.hidden = !hasActiveGame;
  }

  function openSetupModal(preselectCount) {
    draftPlayerCount = preselectCount || (hasActiveGame ? state.playerCount : settings.lastPlayerCount);
    draftMode = hasActiveGame ? state.mode : settings.lastMode;
    draftNames = settings.lastPlayerNames.slice();
    draftTypes = settings.lastPlayerTypes.slice();
    if (hasActiveGame) {
      for (let i = 0; i < state.playerCount; i++) {
        draftNames[i] = state.playerNames[i];
        draftTypes[i] = state.playerTypes[i] || "human";
      }
    }
    syncSetupForm();
    openModal(el.setupModal, "setup", el.resumeBox.hidden ? document.getElementById("btn-start-game") : el.btnResumeGame);
  }

  function openRulesModal() {
    openModal(el.rulesModal, "rules", el.rulesOkBtn);
  }

  function openGameOverModal() {
    const winner = Logic.getWinner(state);
    if (winner.isTie) {
      el.gameoverKicker.textContent = "It's a Tie!";
      el.gameoverTitle.textContent = winner.winners.map((w) => w.name).join(" & ");
      el.gameoverSub.textContent = "Shared highest score of " + winner.highestScore + " captured seeds.";
    } else {
      const top = winner.winners[0];
      el.gameoverKicker.textContent = "Winner!";
      el.gameoverTitle.textContent = top.name + " Wins!";
      el.gameoverSub.textContent = "Captured " + top.captured + " out of " + state.totalStartingPieces + " seeds.";
    }

    const frag = document.createDocumentFragment();
    winner.rankings.forEach((p) => {
      const theme = Config.PLAYER_THEMES[p.playerId % Config.PLAYER_THEMES.length];
      const isWinner = p.captured === winner.highestScore;
      const row = document.createElement("div");
      row.className = "gk-final-row" + (isWinner ? " is-winner" : "");
      row.style.setProperty("--p-primary", theme.primary);
      row.style.setProperty("--p-soft", theme.soft);
      row.style.setProperty("--p-border", theme.border);

      const rank = document.createElement("div");
      rank.className = "gk-final-rank";
      rank.textContent = "#" + p.rank;

      const nameWrap = document.createElement("div");
      nameWrap.className = "gk-final-name-wrap";
      const nm = document.createElement("div");
      nm.className = "gk-final-name";
      nm.textContent = p.name + (isWinner ? " \u2605" : "");
      const bd = document.createElement("div");
      bd.className = "gk-final-breakdown";
      bd.textContent =
        "गाय (3-piece): " +
        p.threeRulePieces +
        " · Empty-box: " +
        p.emptyRulePieces +
        (p.sweepPieces > 0 ? " · Sweep: " + p.sweepPieces : "");
      nameWrap.appendChild(nm);
      nameWrap.appendChild(bd);

      const sc = document.createElement("div");
      sc.className = "gk-final-score";
      sc.textContent = String(p.captured);

      row.appendChild(rank);
      row.appendChild(nameWrap);
      row.appendChild(sc);
      frag.appendChild(row);
    });

    el.finalScoreboard.innerHTML = "";
    el.finalScoreboard.appendChild(frag);

    const check = Logic.validatePieceConservation(state);
    el.finalConservation.textContent =
      "Piece Check: " +
      check.expected +
      " total = " +
      check.onBoard +
      " on board + " +
      check.collected +
      " collected (" +
      (check.valid ? "Verified ✓" : "Mismatch") +
      ")";

    if (winner.sweepResult && winner.sweepResult.collectedCount > 0) {
      el.gameoverSub.textContent +=
        " (" +
        winner.sweepResult.survivorName +
        " swept last " +
        winner.sweepResult.collectedCount +
        " seeds!)";
    }

    openModal(el.gameoverModal, "gameover", el.btnPlayAgain);
  }

  function startNewGame(playerCount, mode, names, types) {
    clearAnimTimers();
    const safeCount = Logic.clampPlayerCount(playerCount);
    const safeNames = [];
    const safeTypes = [];
    const srcTypes = Array.isArray(types) ? types : draftTypes;
    for (let i = 0; i < safeCount; i++) {
      safeNames.push(Logic.sanitizeName(names[i], i));
      safeTypes.push(Logic.sanitizePlayerType(srcTypes[i]));
    }
    const mergedNames = settings.lastPlayerNames.slice();
    const mergedTypes = settings.lastPlayerTypes.slice();
    for (let i = 0; i < safeCount; i++) {
      mergedNames[i] = safeNames[i];
      mergedTypes[i] = safeTypes[i];
    }

    settings.lastPlayerCount = safeCount;
    settings.lastMode = Logic.sanitizeMode(mode);
    settings.lastPlayerNames = mergedNames;
    settings.lastPlayerTypes = mergedTypes;
    persistSettings();

    state = Logic.initializeGame(safeCount, {
      mode: settings.lastMode,
      playerNames: safeNames,
      playerTypes: safeTypes
    });
    displayBoard = state.board.slice();
    displayScores = state.scores.slice();
    displayEliminated = state.eliminated.slice();
    displayActivePlayer = state.activePlayer;
    lastTurnHighlights = {
      selectedPos: -1,
      relayPickupPos: -1,
      dropPulsePos: -1,
      lastDropPos: -1,
      threePositions: [],
      emptySkipPos: -1,
      emptyCapturePos: -1,
      sweepPositions: []
    };
    hasActiveGame = true;
    Storage.saveGame(state);

    closeAllModals(false);
    el.actionFeed.textContent =
      safeCount +
      " players × 25 = " +
      state.totalStartingPieces +
      " seeds. " +
      state.playerNames[0] +
      " starts!";
    rebuildGeometryAndPits();
    announce(el.actionFeed.textContent);
    scheduleAiTurnIfNeeded();
  }

  function resumeSavedGame() {
    const saved = Storage.loadGame();
    if (!saved || saved.state.isGameOver) {
      showToast("No active saved game found.");
      syncSetupForm();
      return;
    }
    clearAnimTimers();
    state = saved.state;
    displayBoard = state.board.slice();
    displayScores = state.scores.slice();
    displayEliminated = state.eliminated.slice();
    displayActivePlayer = state.activePlayer;
    lastTurnHighlights = {
      selectedPos: -1,
      relayPickupPos: -1,
      dropPulsePos: -1,
      lastDropPos: state.lastMove ? state.lastMove.lastPosition : -1,
      threePositions: [],
      emptySkipPos: state.lastMove && state.lastMove.emptyPosition != null ? state.lastMove.emptyPosition : -1,
      emptyCapturePos:
        state.lastMove && state.lastMove.emptyTargetPosition != null
          ? state.lastMove.emptyTargetPosition
          : -1,
      sweepPositions: []
    };
    hasActiveGame = true;
    closeAllModals(false);
    el.actionFeed.textContent =
      "Resumed Turn " + state.turnNumber + " — " + state.playerNames[state.activePlayer] + " to play.";
    rebuildGeometryAndPits();
    announce(el.actionFeed.textContent);
    scheduleAiTurnIfNeeded();
  }

  /* ── Bind Event Listeners ───────────────────────────────────────────────── */
  function bindEvents() {
    // Player count selector
    el.playerCountGroup.addEventListener("click", (e) => {
      const btn = e.target.closest(".gk-count-btn");
      if (!btn) return;
      draftPlayerCount = Logic.clampPlayerCount(btn.getAttribute("data-count"));
      el.playerCountGroup.querySelectorAll(".gk-count-btn").forEach((b) => {
        b.setAttribute("aria-checked", b === btn ? "true" : "false");
      });
      renderNameInputs();
    });

    // Mode selector
    document.querySelectorAll(".gk-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        draftMode = Logic.sanitizeMode(btn.getAttribute("data-mode"));
        document.querySelectorAll(".gk-mode-btn").forEach((b) => {
          b.setAttribute("aria-checked", b === btn ? "true" : "false");
        });
      });
    });

    // Solo vs Computer / Pass & Play quick presets
    if (el.btnPresetPvp) {
      el.btnPresetPvp.addEventListener("click", () => {
        for (let i = 0; i < draftPlayerCount; i++) {
          draftTypes[i] = "human";
          if (/^Computer \d+$/.test(draftNames[i] || "")) {
            draftNames[i] = "Player " + (i + 1);
          }
        }
        renderNameInputs();
      });
    }
    if (el.btnPresetSolo) {
      el.btnPresetSolo.addEventListener("click", () => {
        draftTypes[0] = "human";
        if (/^Computer \d+$/.test(draftNames[0] || "")) draftNames[0] = "Player 1";
        for (let i = 1; i < draftPlayerCount; i++) {
          draftTypes[i] = "computer";
          if (/^Player \d+$/.test(draftNames[i] || Config.PLAYER_THEMES[i].defaultName)) {
            draftNames[i] = "Computer " + i;
          }
        }
        renderNameInputs();
      });
    }

    // AI difficulty selector
    document.querySelectorAll(".gk-ai-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.aiDifficulty = btn.getAttribute("data-ai-diff") === "easy" ? "easy" : "smart";
        syncAiDiffRow();
        persistSettings();
      });
    });

    // Animation speed selector
    document.querySelectorAll(".gk-speed-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = btn.getAttribute("data-speed");
        if (Config.ANIM_SPEEDS && Config.ANIM_SPEEDS[chosen]) {
          settings.animSpeed = chosen;
          syncPreferencesUI();
          persistSettings();
        }
      });
    });

    // Setup form toggles
    el.optSound.addEventListener("change", () => {
      settings.soundEnabled = el.optSound.checked;
      syncPreferencesUI();
      persistSettings();
    });
    el.optReduceAnim.addEventListener("change", () => {
      settings.reduceAnimations = el.optReduceAnim.checked;
      syncPreferencesUI();
      persistSettings();
    });
    el.optArrows.addEventListener("change", () => {
      settings.showSequenceArrows = el.optArrows.checked;
      persistSettings();
      renderBoardSvg();
    });

    el.setupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      Audio.unlock();
      startNewGame(draftPlayerCount, draftMode, draftNames, draftTypes);
    });

    el.btnResumeGame.addEventListener("click", () => {
      Audio.unlock();
      resumeSavedGame();
    });

    el.setupCloseBtn.addEventListener("click", () => {
      closeAllModals(false);
      scheduleAiTurnIfNeeded();
    });
    el.btnSetupRules.addEventListener("click", () => openRulesModal());
    el.btnSetupReset.addEventListener("click", () => {
      Storage.clearSavedGame();
      syncSetupForm();
      showToast("Saved game cleared.");
    });

    // Top bar controls
    el.btnRules.addEventListener("click", () => openRulesModal());
    el.rulesCloseBtn.addEventListener("click", () => closeAllModals(false));
    el.rulesOkBtn.addEventListener("click", () => {
      if (!hasActiveGame) {
        openSetupModal();
      } else {
        closeAllModals(false);
      }
    });

    el.btnSound.addEventListener("click", () => {
      settings.soundEnabled = !settings.soundEnabled;
      syncPreferencesUI();
      persistSettings();
      showToast(settings.soundEnabled ? "Sound On" : "Sound Off", 1200);
    });

    el.btnMotion.addEventListener("click", () => {
      settings.reduceAnimations = !settings.reduceAnimations;
      syncPreferencesUI();
      persistSettings();
      showToast(settings.reduceAnimations ? "Animations Reduced" : "Animations On", 1200);
    });

    el.btnMenu.addEventListener("click", () => openSetupModal());

    // Quick scoreboard buttons
    el.btnQuickNew.addEventListener("click", () => openSetupModal());
    el.btnQuickChange.addEventListener("click", () => openSetupModal());
    el.btnQuickReset.addEventListener("click", () => {
      openModal(el.confirmModal, "confirm", el.confirmCancelBtn);
    });

    el.confirmCancelBtn.addEventListener("click", () => closeAllModals(false));
    el.confirmOkBtn.addEventListener("click", () => {
      startNewGame(state.playerCount, state.mode, state.playerNames, state.playerTypes);
      showToast("Board reset!");
    });

    // Game over buttons
    el.btnPlayAgain.addEventListener("click", () => {
      startNewGame(state.playerCount, state.mode, state.playerNames, state.playerTypes);
    });
    el.btnGameoverNew.addEventListener("click", () => {
      startNewGame(state.playerCount, state.mode, state.playerNames, state.playerTypes);
    });
    el.btnGameoverPlayers.addEventListener("click", () => openSetupModal());

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea") return;

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (modalOpenId === "rules") closeAllModals(false);
        else openRulesModal();
      } else if (e.key === "m" || e.key === "M") {
        settings.soundEnabled = !settings.soundEnabled;
        syncPreferencesUI();
        persistSettings();
      } else if (!modalOpenId && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        const playables = Array.from(el.pitsLayer.querySelectorAll(".gk-pit.is-playable"));
        if (!playables.length) return;
        const curIdx = playables.indexOf(document.activeElement);
        let nextIdx = 0;
        if (curIdx >= 0) {
          nextIdx = e.key === "ArrowRight"
            ? (curIdx + 1) % playables.length
            : (curIdx - 1 + playables.length) % playables.length;
        }
        e.preventDefault();
        playables[nextIdx].focus();
      }
    });

    // Responsive resize recomputation (plus ResizeObserver so layout shifts
    // from player-count changes or mobile bars always keep exact pit sizing)
    const onResize = () => {
      if (!geometry) return;
      const cw = el.boardStage.clientWidth;
      const ch = el.boardStage.clientHeight;
      if (cw > 0 && ch > 0) {
        geometry = computeBoardGeometry(state.playerCount, cw, ch);
        const pitBtns = el.pitsLayer.querySelectorAll(".gk-pit");
        pitBtns.forEach((btn) => {
          btn.style.width = geometry.pitSizePx + "px";
          btn.style.height = geometry.pitSizePx + "px";
        });
      }
    };

    if (typeof ResizeObserver === "function" && el.boardStage) {
      const ro = new ResizeObserver(onResize);
      ro.observe(el.boardStage);
    }

    if (root.GPG && root.GPG.debounce) {
      window.addEventListener("resize", root.GPG.debounce(onResize, 120), { passive: true });
    } else {
      window.addEventListener("resize", onResize, { passive: true });
    }
    if (root.GPG && root.GPG.viewport && root.GPG.viewport.onResize) {
      root.GPG.viewport.onResize(onResize);
    }

    // Roving keyboard access on setup radiogroups
    if (root.GPG && root.GPG.a11y && root.GPG.a11y.setupRovingGroup) {
      root.GPG.a11y.setupRovingGroup(el.playerCountGroup, ".gk-count-btn");
    }
  }

  /* ── Initialize ─────────────────────────────────────────────────────────── */
  function init() {
    syncPreferencesUI();
    bindEvents();
    rebuildGeometryAndPits();

    if (root.GPG && root.GPG.recordRecentGame) {
      root.GPG.recordRecentGame(Config.GAME_ID);
    }
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    }

    // Show setup modal on first launch (with Resume Game prominent if a save exists)
    openSetupModal();
  }

  // Expose minimal clean API for inspection & automated tests
  root.GaayichaKhelApp = {
    getState: () => Logic.cloneState(state),
    getSettings: () => Object.assign({}, settings),
    startNewGame,
    resumeSavedGame,
    handlePitClick,
    finishAnimationImmediately
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
