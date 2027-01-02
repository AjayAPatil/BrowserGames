/* ============================================================================
   Pallanguzhi (पल्लांगुळी / பல்லாங்குழி) — UI Controller
   Pure rendering & optional step-by-step animation playback over the
   deterministic PallanguzhiLogic engine. Animation timing NEVER determines
   game state.
   ============================================================================ */
(function () {
  "use strict";

  const Config = window.PallanguzhiConfig;
  const Logic = window.PallanguzhiLogic;
  const AI = window.PallanguzhiAI;
  const Storage = window.PallanguzhiStorage;
  const Audio = window.PallanguzhiAudio;

  // Deterministic organic offsets for seed clusters inside circular pits
  const SEED_OFFSETS = [
    [50, 50],
    [35, 39], [65, 39], [50, 65],
    [36, 62], [64, 62], [50, 31],
    [28, 50], [72, 50], [42, 49], [58, 49],
    [31, 31], [69, 31], [50, 74], [30, 70], [70, 70]
  ];

  // Deterministic store bowl seed scatter
  const STORE_OFFSETS = Array.from({ length: 28 }, (_, i) => {
    const angle = i * 2.39996; // golden angle
    const r = Math.min(39, 9 + Math.sqrt(i + 1) * 6.1);
    return [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r];
  });

  const SEED_CLASSES = ["pz-seed-red", "pz-seed-cowrie", "pz-seed-pebble"];

  let settings = Storage.loadSettings();
  let state = Logic.initializeGame(buildGameOptions(settings));
  let isAnimating = false;
  let animTimers = [];
  let skipAnimRequested = false;
  let cpuTimer = null;
  let hasStartedOnce = false;
  let activeModal = null;
  let pendingRoundSummary = null;
  let lastPreviewPit = null;

  // ---------- DOM Cache ----------
  const el = {
    body: document.body,
    btnSound: document.getElementById("btn-sound"),
    soundIcon: document.getElementById("sound-icon"),
    btnRules: document.getElementById("btn-rules"),
    btnMenu: document.getElementById("btn-menu"),
    btnRulesFooter: document.getElementById("btn-rules-footer"),
    btnNewGame: document.getElementById("btn-new-game"),
    btnResetGame: document.getElementById("btn-reset-game"),
    btnSkipAnim: document.getElementById("btn-skip-anim"),

    turnIndicator: document.getElementById("turn-indicator"),
    turnText: document.getElementById("turn-text"),
    handBadge: document.getElementById("hand-badge"),
    hudRoundNum: document.getElementById("hud-round-num"),
    hudTurnNum: document.getElementById("hud-turn-num"),
    hudBoardCount: document.getElementById("hud-board-count"),
    hudCapturedCount: document.getElementById("hud-captured-count"),
    hudModeBadge: document.getElementById("hud-mode-badge"),
    hudPasuBadge: document.getElementById("hud-pasu-badge"),

    storeP0: document.getElementById("store-p0"),
    storeP1: document.getElementById("store-p1"),
    storeNameP0: document.getElementById("store-name-p0"),
    storeNameP1: document.getElementById("store-name-p1"),
    storeCpuP1: document.getElementById("store-cpu-p1"),
    storeSeedsP0: document.getElementById("store-seeds-p0"),
    storeSeedsP1: document.getElementById("store-seeds-p1"),
    storeScoreP0: document.getElementById("store-score-p0"),
    storeScoreP1: document.getElementById("store-score-p1"),
    storePasuP0: document.getElementById("store-pasu-p0"),
    storePasuP1: document.getElementById("store-pasu-p1"),

    rowLabelP0: document.getElementById("row-label-p0"),
    rowLabelP1: document.getElementById("row-label-p1"),
    rowNameP0: document.getElementById("row-name-p0"),
    rowNameP1: document.getElementById("row-name-p1"),
    rowTop: document.getElementById("row-top"),
    rowBottom: document.getElementById("row-bottom"),
    woodenBoard: document.getElementById("wooden-board"),
    boardToast: document.getElementById("board-toast"),

    narrationText: document.getElementById("narration-text"),
    previewText: document.getElementById("preview-text"),

    // Setup Modal
    setupModal: document.getElementById("setup-modal"),
    setupCloseBtn: document.getElementById("setup-close-btn"),
    resumeBox: document.getElementById("resume-box"),
    resumeSummary: document.getElementById("resume-summary"),
    btnResumeGame: document.getElementById("btn-resume-game"),
    btnDiscardSave: document.getElementById("btn-discard-save"),
    modeDesc: document.getElementById("mode-desc"),
    cpuDiffRow: document.getElementById("cpu-diff-row"),
    optAiDiff: document.getElementById("opt-ai-diff"),
    inputNameP0: document.getElementById("input-name-p0"),
    inputNameP1: document.getElementById("input-name-p1"),
    labelNameP1: document.getElementById("label-name-p1"),
    customBoardRow: document.getElementById("custom-board-row"),
    optPits: document.getElementById("opt-pits"),
    optSeeds: document.getElementById("opt-seeds"),
    boardSummaryText: document.getElementById("board-summary-text"),
    optPasuEnabled: document.getElementById("opt-pasu-enabled"),
    pasuOwnerRow: document.getElementById("pasu-owner-row"),
    optPasuOwner: document.getElementById("opt-pasu-owner"),
    optRoundVariant: document.getElementById("opt-round-variant"),
    optCaptureVariant: document.getElementById("opt-capture-variant"),
    optSound: document.getElementById("opt-sound"),
    optReduceAnim: document.getElementById("opt-reduce-anim"),
    optPreview: document.getElementById("opt-preview"),
    btnSetupRules: document.getElementById("btn-setup-rules"),
    btnStartGame: document.getElementById("btn-start-game"),

    // Rules Modal
    rulesModal: document.getElementById("rules-modal"),
    rulesCloseBtn: document.getElementById("rules-close-btn"),
    rulesOkBtn: document.getElementById("rules-ok-btn"),

    // Round Modal
    roundModal: document.getElementById("round-modal"),
    roundTitle: document.getElementById("round-title"),
    roundSummaryBody: document.getElementById("round-summary-body"),
    btnContinueRound: document.getElementById("btn-continue-round"),

    // Game Over Modal
    gameoverModal: document.getElementById("gameover-modal"),
    gameoverTitle: document.getElementById("gameover-title"),
    gameoverBody: document.getElementById("gameover-body"),
    btnGoSetup: document.getElementById("btn-go-setup"),
    btnPlayAgain: document.getElementById("btn-play-again")
  };

  function buildGameOptions(s) {
    return {
      variant: s.variant,
      mode: s.mode,
      opponent: s.opponent,
      pitsPerPlayer: s.pitsPerPlayer,
      seedsPerPit: s.seedsPerPit,
      pasuEnabled: s.pasuEnabled,
      pasuOwner: s.pasuOwner,
      roundVariant: s.roundVariant,
      captureVariant: s.captureVariant,
      playerNames: [
        s.playerNames[0] || "Player 1",
        s.opponent === "cpu"
          ? (s.playerNames[1] && s.playerNames[1] !== "Player 2" ? s.playerNames[1] : "Computer")
          : (s.playerNames[1] || "Player 2")
      ]
    };
  }

  function clearTimers() {
    while (animTimers.length) {
      clearTimeout(animTimers.pop());
    }
    if (cpuTimer) {
      clearTimeout(cpuTimer);
      cpuTimer = null;
    }
  }

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      const idx = animTimers.indexOf(id);
      if (idx !== -1) animTimers.splice(idx, 1);
      fn();
    }, ms);
    animTimers.push(id);
    return id;
  }

  function isReducedMotion() {
    if (settings.reducedAnimations) return true;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.prefersReducedMotion()) return true;
    return false;
  }

  function applyMotionClass() {
    el.body.classList.toggle("is-reduced-motion", isReducedMotion());
  }

  function updateSoundButton() {
    const on = Boolean(settings.soundEnabled);
    Audio.setEnabled(on);
    el.btnSound.setAttribute("aria-pressed", on ? "true" : "false");
    el.btnSound.setAttribute("aria-label", on ? "Sound On" : "Sound Off");
    el.soundIcon.innerHTML = on ? "&#128266;" : "&#128263;";
    el.optSound.checked = on;
  }

  // ---------- Modal Helpers ----------
  function openModal(modalEl, onEscape) {
    if (!modalEl) return;
    closeAllModals(true);
    modalEl.hidden = false;
    activeModal = modalEl;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.trapFocus) {
      window.GPG.a11y.trapFocus(modalEl, { onEscape: onEscape || null });
    }
  }

  function closeAllModals(skipRelease) {
    [el.setupModal, el.rulesModal, el.roundModal, el.gameoverModal].forEach((m) => {
      if (m) m.hidden = true;
    });
    activeModal = null;
    if (!skipRelease && window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
      window.GPG.a11y.releaseFocus();
    }
  }

  // ---------- Seed Visuals ----------
  function createSeedElements(container, count, isStore, salt) {
    container.innerHTML = "";
    const offsets = isStore ? STORE_OFFSETS : SEED_OFFSETS;
    const renderCount = Math.min(count, offsets.length);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < renderCount; i++) {
      const dot = document.createElement("span");
      const cls = SEED_CLASSES[(i + (salt || 0)) % SEED_CLASSES.length];
      dot.className = "pz-seed " + cls;
      dot.style.left = offsets[i][0] + "%";
      dot.style.top = offsets[i][1] + "%";
      frag.appendChild(dot);
    }
    container.appendChild(frag);
  }

  function getPitEl(pitIndex) {
    return el.woodenBoard.querySelector('.pz-pit[data-pit-index="' + pitIndex + '"]');
  }

  function showPitPop(pitIndex, text, kind) {
    const pitEl = getPitEl(pitIndex);
    if (!pitEl || isReducedMotion()) return;
    const pop = document.createElement("span");
    pop.className = "pz-pit-pop" + (kind ? " is-" + kind : "");
    pop.textContent = text;
    pitEl.appendChild(pop);
    schedule(() => {
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    }, 920);
  }

  function showBoardToast(text) {
    if (!text) return;
    el.boardToast.textContent = text;
    el.boardToast.hidden = false;
    el.boardToast.style.animation = "none";
    void el.boardToast.offsetWidth;
    el.boardToast.style.animation = "";
    schedule(() => {
      el.boardToast.hidden = true;
    }, isReducedMotion() ? 650 : 980);
  }

  // ---------- Board Rendering ----------
  function buildBoardDOM(viewState) {
    const n = viewState.pitsPerPlayer;
    el.rowTop.style.setProperty("--pits-per-row", String(n));
    el.rowBottom.style.setProperty("--pits-per-row", String(n));
    el.rowTop.innerHTML = "";
    el.rowBottom.innerHTML = "";

    // Top row: Player 1 (displayed left → right as indices 2N-1 down to N)
    for (let i = 0; i < n; i++) {
      const pitIndex = 2 * n - 1 - i;
      const localNum = n - i;
      el.rowTop.appendChild(createPitButton(pitIndex, 1, localNum));
    }

    // Bottom row: Player 0 (displayed left → right as indices 0 up to N-1)
    for (let i = 0; i < n; i++) {
      const pitIndex = i;
      const localNum = i + 1;
      el.rowBottom.appendChild(createPitButton(pitIndex, 0, localNum));
    }
  }

  function createPitButton(pitIndex, ownerId, localNum) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pz-pit";
    btn.setAttribute("role", "gridcell");
    btn.setAttribute("data-pit-index", String(pitIndex));
    btn.setAttribute("data-owner", String(ownerId));

    const numSpan = document.createElement("span");
    numSpan.className = "pz-pit-num";
    numSpan.setAttribute("aria-hidden", "true");
    numSpan.textContent = String(localNum);

    const seedsWrap = document.createElement("span");
    seedsWrap.className = "pz-pit-seeds";
    seedsWrap.setAttribute("aria-hidden", "true");

    const blockedMark = document.createElement("span");
    blockedMark.className = "pz-pit-blocked-mark";
    blockedMark.textContent = "Burnt";
    blockedMark.hidden = true;

    const countBadge = document.createElement("span");
    countBadge.className = "pz-pit-count";
    countBadge.setAttribute("aria-hidden", "true");
    countBadge.textContent = "0";

    btn.appendChild(numSpan);
    btn.appendChild(seedsWrap);
    btn.appendChild(blockedMark);
    btn.appendChild(countBadge);

    btn.addEventListener("click", () => handlePitClick(pitIndex));
    btn.addEventListener("mouseenter", () => handlePitPreview(pitIndex));
    btn.addEventListener("focus", () => handlePitPreview(pitIndex));
    btn.addEventListener("mouseleave", clearPitPreview);
    btn.addEventListener("blur", clearPitPreview);
    btn.addEventListener("keydown", (e) => handlePitKeydown(e, pitIndex));

    return btn;
  }

  function renderPitState(pitIndex, count, isBlocked, ownerId, isPlayable) {
    const btn = getPitEl(pitIndex);
    if (!btn) return;
    const seedsWrap = btn.querySelector(".pz-pit-seeds");
    const countBadge = btn.querySelector(".pz-pit-count");
    const blockedMark = btn.querySelector(".pz-pit-blocked-mark");

    btn.classList.toggle("is-empty", count === 0 && !isBlocked);
    btn.classList.toggle("is-blocked", Boolean(isBlocked));
    btn.classList.toggle("is-playable", Boolean(isPlayable));
    btn.classList.toggle("is-pasu-ready", Boolean(state.rules.pasuEnabled && !isBlocked && count === state.rules.pasuCount - 1));
    btn.disabled = !isPlayable;

    if (isBlocked) {
      seedsWrap.innerHTML = "";
      blockedMark.hidden = false;
      countBadge.textContent = "✕";
      btn.setAttribute("aria-label", `${state.playerNames[ownerId]} pit ${getLocalDisplayNumber(pitIndex)}, burnt (blocked)`);
    } else {
      blockedMark.hidden = true;
      createSeedElements(seedsWrap, count, false, pitIndex);
      countBadge.textContent = String(count);
      const statusText = isPlayable ? " — playable" : (count === 0 ? " — empty" : "");
      btn.setAttribute(
        "aria-label",
        `${state.playerNames[ownerId]} pit ${getLocalDisplayNumber(pitIndex)}, ${count} ${count === 1 ? "seed" : "seeds"}${statusText}`
      );
    }
  }

  function getLocalDisplayNumber(pitIndex) {
    const n = state.pitsPerPlayer;
    if (pitIndex < n) return pitIndex + 1;
    return pitIndex - n + 1;
  }

  function clearHighlights() {
    el.woodenBoard.querySelectorAll(".pz-pit").forEach((pit) => {
      pit.classList.remove(
        "is-selected",
        "is-last",
        "is-inspect",
        "is-captured",
        "is-pasu",
        "is-relay",
        "is-drop-flash",
        "is-preview-capture",
        "is-preview-relay"
      );
    });
  }

  function renderAll(overrideState) {
    const view = overrideState || state;
    const expectedPits = view.totalPits;
    if (el.woodenBoard.querySelectorAll(".pz-pit").length !== expectedPits) {
      buildBoardDOM(view);
    }

    const activePid = view.activePlayer;
    const activeIsHuman = view.playerTypes[activePid] === "human";
    const validSet = new Set(
      !isAnimating && !view.isGameOver && activeIsHuman
        ? Logic.getValidMoves(view, activePid)
        : []
    );

    for (let i = 0; i < view.totalPits; i++) {
      const ownerId = Logic.ownerOfPit(i, view.pitsPerPlayer);
      renderPitState(i, view.board[i], view.blocked[i], ownerId, validSet.has(i));
    }

    // Stores & Names
    el.storeNameP0.textContent = view.playerNames[0];
    el.storeNameP1.textContent = view.playerNames[1];
    el.rowNameP0.textContent = view.playerNames[0];
    el.rowNameP1.textContent = view.playerNames[1];
    el.storeCpuP1.hidden = view.playerTypes[1] !== "cpu";

    el.storeScoreP0.textContent = String(view.scores[0]);
    el.storeScoreP1.textContent = String(view.scores[1]);
    createSeedElements(el.storeSeedsP0, view.scores[0], true, 0);
    createSeedElements(el.storeSeedsP1, view.scores[1], true, 2);

    el.storeP0.classList.toggle("is-active-store", !view.isGameOver && activePid === 0);
    el.storeP1.classList.toggle("is-active-store", !view.isGameOver && activePid === 1);
    el.rowLabelP0.classList.toggle("is-active-row", !view.isGameOver && activePid === 0);
    el.rowLabelP1.classList.toggle("is-active-row", !view.isGameOver && activePid === 1);

    const p0Pasu = (view.stats && view.stats.pasuCount && view.stats.pasuCount[0]) || 0;
    const p1Pasu = (view.stats && view.stats.pasuCount && view.stats.pasuCount[1]) || 0;
    el.storePasuP0.hidden = !view.rules.pasuEnabled || p0Pasu === 0;
    el.storePasuP1.hidden = !view.rules.pasuEnabled || p1Pasu === 0;
    el.storePasuP0.textContent = `Pasu: ${p0Pasu}`;
    el.storePasuP1.textContent = `Pasu: ${p1Pasu}`;

    // HUD
    const boardTotal = Logic.getBoardSeedCount(view);
    const capturedTotal = view.scores[0] + view.scores[1];
    el.hudRoundNum.textContent = String(view.roundNumber);
    el.hudTurnNum.textContent = String(view.turnNumber);
    el.hudBoardCount.textContent = String(boardTotal);
    el.hudCapturedCount.textContent = String(capturedTotal);

    const modeMeta = (Config && Config.MODES && Config.MODES[view.mode]) || { shortLabel: "Traditional" };
    el.hudModeBadge.textContent = modeMeta.shortLabel;
    el.hudPasuBadge.textContent = view.rules.pasuEnabled ? "Pasu: ON" : "Pasu: OFF";
    el.hudPasuBadge.classList.toggle("is-off", !view.rules.pasuEnabled);

    el.turnIndicator.setAttribute("data-active-player", String(activePid));
    if (view.isGameOver) {
      if (view.isTie) {
        el.turnText.textContent = "Game Over — Tie!";
      } else {
        el.turnText.textContent = `${view.playerNames[view.winner]} Wins!`;
      }
    } else if (isAnimating) {
      el.turnText.textContent = `${view.playerNames[activePid]} Sowing…`;
    } else if (view.playerTypes[activePid] === "cpu") {
      el.turnText.textContent = `${view.playerNames[activePid]} Thinking…`;
    } else {
      el.turnText.textContent = `${view.playerNames[activePid]}'s Turn`;
    }

    el.btnSkipAnim.hidden = !isAnimating;
  }

  // ---------- Practice Mode Move Preview ----------
  function clearPitPreview() {
    lastPreviewPit = null;
    el.previewText.hidden = true;
    el.previewText.textContent = "";
    el.woodenBoard.querySelectorAll(".is-preview-capture, .is-preview-relay").forEach((p) => {
      p.classList.remove("is-preview-capture", "is-preview-relay");
    });
  }

  function handlePitPreview(pitIndex) {
    if (isAnimating || state.isGameOver) return;
    if (state.mode !== "practice" || !settings.showPreview) return;
    if (state.playerTypes[state.activePlayer] !== "human") return;
    if (!Logic.selectPit(state, state.activePlayer, pitIndex).ok) return;

    clearPitPreview();
    lastPreviewPit = pitIndex;
    const prev = Logic.previewMove(state, state.activePlayer, pitIndex);
    if (!prev) return;

    (prev.visitedRelayPits || []).forEach((rp) => {
      const node = getPitEl(rp);
      if (node) node.classList.add("is-preview-relay");
    });
    if (prev.capture && prev.capture.captured) {
      const capNode = getPitEl(prev.capture.capturePit);
      if (capNode) capNode.classList.add("is-preview-capture");
    }

    const parts = [`Pick ${prev.seedsPicked} seeds`];
    if (prev.relayCount > 0) parts.push(`${prev.relayCount} relay${prev.relayCount > 1 ? "s" : ""}`);
    if (prev.pasuEvents && prev.pasuEvents.length > 0) parts.push(`${prev.pasuEvents.length} Pasu!`);
    if (prev.capture && prev.capture.captured) {
      parts.push(`Capture ${prev.capture.seeds} seeds`);
    } else {
      parts.push("No capture");
    }
    if (prev.endsRound) parts.push(prev.endsGame ? "Ends game" : "Ends round");

    el.previewText.textContent = "Preview: " + parts.join(" → ");
    el.previewText.hidden = false;
  }

  // ---------- Keyboard Pit Navigation ----------
  function handlePitKeydown(e, pitIndex) {
    const n = state.pitsPerPlayer;
    let targetPit = null;
    if (e.key === "ArrowRight") {
      targetPit = pitIndex < n ? (pitIndex + 1) % n : (pitIndex === n ? 2 * n - 1 : pitIndex - 1);
    } else if (e.key === "ArrowLeft") {
      targetPit = pitIndex < n ? (pitIndex - 1 + n) % n : (pitIndex === 2 * n - 1 ? n : pitIndex + 1);
    } else if (e.key === "ArrowUp" && pitIndex < n) {
      targetPit = 2 * n - 1 - pitIndex;
    } else if (e.key === "ArrowDown" && pitIndex >= n) {
      targetPit = 2 * n - 1 - pitIndex;
    }
    if (targetPit !== null) {
      e.preventDefault();
      const targetEl = getPitEl(targetPit);
      if (targetEl && !targetEl.disabled) targetEl.focus();
      else {
        // Focus first playable pit if neighbor is disabled
        const valid = Logic.getValidMoves(state, state.activePlayer);
        if (valid.length) {
          const next = valid.reduce((best, idx) =>
            Math.abs(idx - targetPit) < Math.abs(best - targetPit) ? idx : best
          , valid[0]);
          const node = getPitEl(next);
          if (node) node.focus();
        }
      }
    }
  }

  // ---------- Narration Summary ----------
  function formatMoveSummary(turnResult, actorName) {
    const m = turnResult.state.lastMove;
    if (!m) return "";
    const parts = [`${actorName} played pit ${getLocalDisplayNumber(m.startPit)}`];
    if (m.relayCount > 0) {
      parts.push(`${m.relayCount} relay${m.relayCount > 1 ? "s" : ""}`);
    }
    if (m.pasuEvents && m.pasuEvents.length > 0) {
      const pCount = m.pasuEvents.length;
      parts.push(`${pCount} Pasu (${pCount * 4} seeds)`);
    }
    if (m.capture && m.capture.captured) {
      parts.push(`captured ${m.capture.seeds} seeds`);
    } else if (m.cycleGuardTriggered) {
      parts.push("relay safety limit reached");
    } else if (state.rules.captureVariant !== "none") {
      parts.push("no capture");
    }
    return parts.join(" • ") + ".";
  }

  // ---------- Turn Execution & Optional Step Animation ----------
  function handlePitClick(pitIndex) {
    if (isAnimating || state.isGameOver || activeModal) return;
    if (state.playerTypes[state.activePlayer] !== "human") return;
    Audio.unlock();

    const check = Logic.selectPit(state, state.activePlayer, pitIndex);
    if (!check.ok) {
      Audio.playInvalid();
      el.narrationText.textContent = check.message;
      return;
    }

    runTurn(pitIndex);
  }

  function runTurn(pitIndex) {
    clearPitPreview();
    clearHighlights();

    const actorId = state.activePlayer;
    const actorName = state.playerNames[actorId];
    const prevState = Logic.cloneState(state);
    const result = Logic.executeTurn(state, actorId, pitIndex);
    if (!result.ok) {
      Audio.playInvalid();
      return;
    }

    // Commit authoritative deterministic state immediately before any animation!
    state = result.state;
    Storage.saveGame(state);

    const instant = isReducedMotion();
    if (instant || result.steps.length === 0) {
      finalizeTurnVisuals(result, actorName);
      return;
    }

    playStepsAnimation(prevState, result, actorName);
  }

  function playStepsAnimation(startState, turnResult, actorName) {
    isAnimating = true;
    skipAnimRequested = false;
    el.btnSkipAnim.hidden = false;

    const animState = Logic.cloneState(startState);
    const speed = (Config.ANIMATION_SPEEDS && Config.ANIMATION_SPEEDS[settings.animationSpeed]) || Config.ANIMATION_SPEEDS.normal;
    const steps = turnResult.steps;
    let i = 0;

    // Disable pit buttons during playback
    renderAll(animState);
    el.handBadge.hidden = false;

    function finishNow() {
      clearTimers();
      isAnimating = false;
      el.handBadge.hidden = true;
      el.btnSkipAnim.hidden = true;
      clearHighlights();
      finalizeTurnVisuals(turnResult, actorName);
    }

    function nextStep() {
      if (skipAnimRequested || i >= steps.length) {
        finishNow();
        return;
      }

      const step = steps[i++];
      let delay = speed.dropMs;

      if (step.type === "pickup") {
        clearHighlights();
        animState.board[step.pitIndex] = 0;
        renderAll(animState);
        const pitEl = getPitEl(step.pitIndex);
        if (pitEl) pitEl.classList.add("is-selected");
        el.handBadge.textContent = `Hand: ${step.seeds}`;
        Audio.playPickup();
        el.narrationText.textContent = `${actorName} picks up ${step.seeds} seeds from pit ${getLocalDisplayNumber(step.pitIndex)}.`;
        delay = speed.stepMs;
      } else if (step.type === "drop") {
        animState.board[step.pitIndex] = step.countAfter;
        renderAll(animState);
        el.woodenBoard.querySelectorAll(".is-last, .is-drop-flash").forEach((n) => n.classList.remove("is-last", "is-drop-flash"));
        const pitEl = getPitEl(step.pitIndex);
        if (pitEl) pitEl.classList.add("is-last", "is-drop-flash");
        el.handBadge.textContent = `Hand: ${step.handRemaining}`;
        Audio.playDrop(i);
        delay = speed.dropMs;
      } else if (step.type === "pasu") {
        animState.board[step.pitIndex] = 0;
        animState.scores = step.scores.slice();
        animState.stats.pasuCount[step.awardedTo] = (animState.stats.pasuCount[step.awardedTo] || 0) + 1;
        renderAll(animState);
        const pitEl = getPitEl(step.pitIndex);
        if (pitEl) pitEl.classList.add("is-pasu");
        Audio.playPasu();
        showPitPop(step.pitIndex, `Pasu +${step.seeds}`, "pasu");
        showBoardToast(`Pasu (பசு)! +${step.seeds} → ${animState.playerNames[step.awardedTo]}`);
        el.narrationText.textContent = `Pasu (பசு)! Pit ${getLocalDisplayNumber(step.pitIndex)} reached 4 seeds — ${animState.playerNames[step.awardedTo]} collects 4!`;
        delay = speed.eventMs;
      } else if (step.type === "relay_pickup") {
        animState.board[step.pitIndex] = 0;
        renderAll(animState);
        const pitEl = getPitEl(step.pitIndex);
        if (pitEl) pitEl.classList.add("is-relay");
        el.handBadge.textContent = `Hand: ${step.seeds}`;
        Audio.playRelay();
        showPitPop(step.pitIndex, `Relay ${step.relayCount}`, "");
        el.narrationText.textContent = `Relay ${step.relayCount}: next pit has ${step.seeds} seeds — continuing!`;
        delay = speed.stepMs;
      } else if (step.type === "stop_empty") {
        el.handBadge.textContent = "Hand: 0";
        if (step.emptyPit >= 0) {
          const empEl = getPitEl(step.emptyPit);
          if (empEl) empEl.classList.add("is-inspect");
        }
        el.narrationText.textContent = "Next pit is empty — checking the following pit for capture…";
        delay = speed.stepMs * 0.8;
      } else if (step.type === "capture") {
        animState.board[step.capturePit] = 0;
        animState.scores = step.scores.slice();
        renderAll(animState);
        const capEl = getPitEl(step.capturePit);
        if (capEl) capEl.classList.add("is-captured");
        Audio.playCapture();
        showPitPop(step.capturePit, `+${step.seeds}`, "capture");
        showBoardToast(`Captured ${step.seeds} seeds!`);
        el.narrationText.textContent = `${actorName} captures ${step.seeds} seeds from the pit after the empty gap!`;
        delay = speed.eventMs;
      } else if (step.type === "no_capture") {
        if (step.capturePit >= 0) {
          const capEl = getPitEl(step.capturePit);
          if (capEl) capEl.classList.add("is-inspect");
        }
        delay = speed.dropMs;
      } else if (step.type === "sweep") {
        animState.board.fill(0);
        animState.scores = step.scores.slice();
        renderAll(animState);
        Audio.playRoundEnd();
        showBoardToast("Round Complete — Sweeping Remaining Seeds!");
        delay = speed.eventMs;
      } else if (step.type === "round_refill") {
        animState.board = step.board.slice();
        animState.blocked = step.blocked.slice();
        animState.scores = step.scores.slice();
        animState.roundNumber = step.nextRoundNumber;
        animState.activePlayer = step.activePlayer;
        renderAll(animState);
        delay = speed.eventMs * 0.8;
      } else if (step.type === "game_over") {
        Audio.playWin();
        delay = speed.stepMs;
      }

      schedule(nextStep, delay);
    }

    nextStep();
  }

  function finalizeTurnVisuals(turnResult, actorName) {
    renderAll();

    // Highlight last move key pits subtly after instant or finished animation
    const m = state.lastMove;
    if (m && !turnResult.events.round) {
      if (m.lastPit >= 0) {
        const lastEl = getPitEl(m.lastPit);
        if (lastEl) lastEl.classList.add("is-last");
      }
      if (m.capture && m.capture.captured && m.capture.capturePit >= 0) {
        const capEl = getPitEl(m.capture.capturePit);
        if (capEl) capEl.classList.add("is-captured");
      } else if (m.emptyPit >= 0) {
        const empEl = getPitEl(m.emptyPit);
        if (empEl) empEl.classList.add("is-inspect");
      }
    }

    el.narrationText.textContent = formatMoveSummary(turnResult, actorName);

    if (state.isGameOver) {
      Storage.clearGame();
      Audio.playWin();
      showGameOverModal();
      return;
    }

    if (turnResult.events.round && turnResult.events.round.nextRoundStarted) {
      Audio.playRoundEnd();
      showRoundModal(turnResult.events.round);
      return;
    }

    maybeTriggerCpuTurn();
  }

  function maybeTriggerCpuTurn() {
    if (state.isGameOver || isAnimating || activeModal) return;
    if (state.playerTypes[state.activePlayer] !== "cpu") return;
    const delay = isReducedMotion() ? 180 : 480;
    cpuTimer = setTimeout(() => {
      cpuTimer = null;
      if (state.isGameOver || isAnimating || activeModal) return;
      const move = AI.chooseMove(state, state.activePlayer, settings.aiDifficulty);
      if (move === null || move === undefined) return;
      runTurn(move);
    }, delay);
  }

  // ---------- Round & Game Over Modals ----------
  function showRoundModal(roundEvent) {
    pendingRoundSummary = roundEvent;
    el.roundTitle.textContent = `Round ${roundEvent.roundNumber} Complete`;
    el.btnContinueRound.textContent = `Start Round ${roundEvent.nextRoundNumber}`;

    const reasonText = roundEvent.reason === "board_empty"
      ? "All pits on the board became empty."
      : `${state.playerNames[roundEvent.emptyPlayerId]} had no seeds left to move.`;

    el.roundSummaryBody.innerHTML = `
      <p class="pz-summary-note">${escapeText(reasonText)} Remaining seeds were swept to each row's owner.</p>
      <div class="pz-score-grid">
        <div class="pz-score-card">
          <div class="pz-score-card-name">${escapeText(state.playerNames[0])}</div>
          <div class="pz-score-card-num">${roundEvent.postSweepScores[0]}</div>
          <div class="pz-score-card-meta">Swept: +${roundEvent.swept[0]}<br>Refilled: ${roundEvent.filledCounts[0]} pits &bull; Burnt: ${roundEvent.blockedCounts[0]}</div>
        </div>
        <div class="pz-score-card">
          <div class="pz-score-card-name">${escapeText(state.playerNames[1])}</div>
          <div class="pz-score-card-num">${roundEvent.postSweepScores[1]}</div>
          <div class="pz-score-card-meta">Swept: +${roundEvent.swept[1]}<br>Refilled: ${roundEvent.filledCounts[1]} pits &bull; Burnt: ${roundEvent.blockedCounts[1]}</div>
        </div>
      </div>
      <p class="pz-summary-note">Leftover seeds stay in each player's store. ${escapeText(state.playerNames[state.activePlayer])} begins Round ${roundEvent.nextRoundNumber}.</p>
    `;
    openModal(el.roundModal, () => {
      closeAllModals();
      maybeTriggerCpuTurn();
    });
  }

  function showGameOverModal() {
    const result = Logic.getWinner(state);
    if (result.isTie) {
      el.gameoverTitle.textContent = "It's a Tie!";
    } else {
      el.gameoverTitle.textContent = `${state.playerNames[result.winner]} Wins!`;
    }

    const totalCheck = Logic.validateSeedConservation(state);
    el.gameoverBody.innerHTML = `
      <div class="pz-score-grid">
        <div class="pz-score-card ${result.winner === 0 ? "is-winner" : ""}">
          <div class="pz-score-card-name">${escapeText(state.playerNames[0])}${result.winner === 0 ? " 🏆" : ""}</div>
          <div class="pz-score-card-num">${state.scores[0]}</div>
          <div class="pz-score-card-meta">Captures: ${state.stats.totalCaptures[0]} seeds<br>Pasu: ${state.stats.pasuCount[0]}</div>
        </div>
        <div class="pz-score-card ${result.winner === 1 ? "is-winner" : ""}">
          <div class="pz-score-card-name">${escapeText(state.playerNames[1])}${result.winner === 1 ? " 🏆" : ""}</div>
          <div class="pz-score-card-num">${state.scores[1]}</div>
          <div class="pz-score-card-meta">Captures: ${state.stats.totalCaptures[1]} seeds<br>Pasu: ${state.stats.pasuCount[1]}</div>
        </div>
      </div>
      <p class="pz-summary-note">
        Rounds: ${Math.max(1, state.stats.roundsCompleted)} &bull;
        Turns: ${state.turnNumber - 1} &bull;
        Longest Relay: ${state.stats.longestRelay}<br>
        Total Seeds Conserved: ${totalCheck.actual} / ${totalCheck.expected}
      </p>
    `;
    openModal(el.gameoverModal);
  }

  function escapeText(str) {
    if (window.GPG && window.GPG.escapeHtml) return window.GPG.escapeHtml(str);
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Setup Modal Sync ----------
  function syncSetupForm() {
    document.querySelectorAll(".pz-mode-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-mode") === settings.mode ? "true" : "false");
    });
    const modeMeta = (Config.MODES && Config.MODES[settings.mode]) || Config.MODES.traditional;
    el.modeDesc.textContent = modeMeta.description;

    document.querySelectorAll(".pz-opp-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-opponent") === settings.opponent ? "true" : "false");
    });
    el.cpuDiffRow.hidden = settings.opponent !== "cpu";
    el.optAiDiff.value = settings.aiDifficulty;
    el.labelNameP1.textContent = settings.opponent === "cpu" ? "Computer Name" : "Player 2 (Top)";
    el.inputNameP0.value = settings.playerNames[0] || "Player 1";
    el.inputNameP1.value = settings.opponent === "cpu" && settings.playerNames[1] === "Player 2"
      ? "Computer"
      : (settings.playerNames[1] || "Player 2");

    document.querySelectorAll(".pz-variant-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-variant") === settings.variant ? "true" : "false");
    });
    el.customBoardRow.hidden = settings.variant !== "custom";
    el.optPits.value = String(settings.pitsPerPlayer);
    el.optSeeds.value = String(settings.seedsPerPit);

    const pits = settings.variant === "traditional" ? 7 : settings.pitsPerPlayer;
    const seeds = settings.variant === "traditional" ? 6 : settings.seedsPerPit;
    el.boardSummaryText.textContent = `${pits * 2} pits total • ${seeds} seeds per pit • ${pits * 2 * seeds} starting seeds.`;

    el.optPasuEnabled.checked = Boolean(settings.pasuEnabled);
    el.pasuOwnerRow.hidden = !settings.pasuEnabled;
    el.optPasuOwner.value = settings.pasuOwner;
    el.optRoundVariant.value = settings.roundVariant;
    el.optCaptureVariant.value = settings.captureVariant;

    document.querySelectorAll(".pz-speed-btn").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-speed") === settings.animationSpeed ? "true" : "false");
    });
    el.optSound.checked = Boolean(settings.soundEnabled);
    el.optReduceAnim.checked = Boolean(settings.reducedAnimations);
    el.optPreview.checked = Boolean(settings.showPreview);

    el.setupCloseBtn.hidden = !hasStartedOnce;
    updateResumeBanner();
  }

  function updateResumeBanner() {
    const saved = Storage.loadGame();
    if (!saved) {
      el.resumeBox.hidden = true;
      return;
    }
    const modeLabel = (Config.MODES[saved.mode] && Config.MODES[saved.mode].shortLabel) || "Traditional";
    el.resumeSummary.textContent = `${modeLabel} • Round ${saved.roundNumber} • Turn ${saved.turnNumber} • ${saved.playerNames[0]} ${saved.scores[0]} – ${saved.scores[1]} ${saved.playerNames[1]}`;
    el.resumeBox.hidden = false;
  }

  function readSetupInputs() {
    settings.playerNames = [
      (el.inputNameP0.value || "").trim().slice(0, 18) || "Player 1",
      (el.inputNameP1.value || "").trim().slice(0, 18) || (settings.opponent === "cpu" ? "Computer" : "Player 2")
    ];
    settings.aiDifficulty = el.optAiDiff.value === "easy" ? "easy" : "normal";
    const clamp = (v, fb, lo, hi) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : fb;
    };
    if (settings.variant === "custom") {
      settings.pitsPerPlayer = clamp(el.optPits.value, 7, 3, 9);
      settings.seedsPerPit = clamp(el.optSeeds.value, 6, 2, 10);
    } else {
      settings.pitsPerPlayer = 7;
      settings.seedsPerPit = 6;
    }
    settings.pasuEnabled = Boolean(el.optPasuEnabled.checked);
    settings.pasuOwner = el.optPasuOwner.value === "active_player" ? "active_player" : "row_owner";
    settings.roundVariant = el.optRoundVariant.value === "single_round" ? "single_round" : "multi_round";
    settings.captureVariant = el.optCaptureVariant.value === "none" ? "none" : "gap_capture";
    settings.soundEnabled = Boolean(el.optSound.checked);
    settings.reducedAnimations = Boolean(el.optReduceAnim.checked);
    settings.showPreview = Boolean(el.optPreview.checked);
    Storage.saveSettings(settings);
    updateSoundButton();
    applyMotionClass();
  }

  function startNewGame() {
    clearTimers();
    isAnimating = false;
    el.handBadge.hidden = true;
    readSetupInputs();
    state = Logic.initializeGame(buildGameOptions(settings));
    hasStartedOnce = true;
    Storage.saveGame(state);
    closeAllModals();
    clearHighlights();
    buildBoardDOM(state);
    renderAll();
    el.narrationText.textContent = `New ${Config.MODES[state.mode].shortLabel} game! ${state.playerNames[state.activePlayer]} starts — select a pit to sow counter-clockwise.`;
    maybeTriggerCpuTurn();
  }

  function resetCurrentGame() {
    clearTimers();
    isAnimating = false;
    el.handBadge.hidden = true;
    state = Logic.initializeGame(buildGameOptions(settings));
    hasStartedOnce = true;
    Storage.saveGame(state);
    closeAllModals();
    clearHighlights();
    clearPitPreview();
    buildBoardDOM(state);
    renderAll();
    el.narrationText.textContent = `Board reset to ${state.totalStartingSeeds} seeds (${state.seedsPerPit} per pit). ${state.playerNames[0]} starts.`;
    maybeTriggerCpuTurn();
  }

  function resumeSavedGame() {
    const saved = Storage.loadGame();
    if (!saved) {
      updateResumeBanner();
      return;
    }
    clearTimers();
    isAnimating = false;
    el.handBadge.hidden = true;
    state = saved;
    hasStartedOnce = true;
    closeAllModals();
    clearHighlights();
    buildBoardDOM(state);
    renderAll();
    el.narrationText.textContent = `Resumed Round ${state.roundNumber}, Turn ${state.turnNumber}. ${state.playerNames[state.activePlayer]}'s turn.`;
    maybeTriggerCpuTurn();
  }

  // ---------- Wire Events ----------
  function bindEvents() {
    el.btnSound.addEventListener("click", () => {
      settings.soundEnabled = !settings.soundEnabled;
      Storage.saveSettings(settings);
      updateSoundButton();
      if (settings.soundEnabled) Audio.playDrop(2);
    });

    el.btnRules.addEventListener("click", () => openModal(el.rulesModal, () => closeAllModals()));
    el.btnRulesFooter.addEventListener("click", () => openModal(el.rulesModal, () => closeAllModals()));
    el.btnSetupRules.addEventListener("click", () => openModal(el.rulesModal, () => {
      syncSetupForm();
      openModal(el.setupModal, hasStartedOnce ? () => closeAllModals() : null);
    }));
    el.rulesCloseBtn.addEventListener("click", () => {
      if (!hasStartedOnce) {
        syncSetupForm();
        openModal(el.setupModal);
      } else {
        closeAllModals();
      }
    });
    el.rulesOkBtn.addEventListener("click", () => {
      if (!hasStartedOnce) {
        syncSetupForm();
        openModal(el.setupModal);
      } else {
        closeAllModals();
      }
    });

    el.btnMenu.addEventListener("click", () => {
      syncSetupForm();
      openModal(el.setupModal, hasStartedOnce ? () => closeAllModals() : null);
    });
    el.setupCloseBtn.addEventListener("click", () => {
      closeAllModals();
      maybeTriggerCpuTurn();
    });

    el.btnNewGame.addEventListener("click", () => {
      syncSetupForm();
      openModal(el.setupModal, () => closeAllModals());
    });
    el.btnResetGame.addEventListener("click", resetCurrentGame);

    el.btnSkipAnim.addEventListener("click", () => {
      skipAnimRequested = true;
    });

    // Setup segmented buttons
    document.querySelectorAll(".pz-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.mode = btn.getAttribute("data-mode");
        syncSetupForm();
      });
    });

    document.querySelectorAll(".pz-opp-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.opponent = btn.getAttribute("data-opponent");
        syncSetupForm();
      });
    });

    document.querySelectorAll(".pz-variant-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.variant = btn.getAttribute("data-variant");
        syncSetupForm();
      });
    });

    document.querySelectorAll(".pz-speed-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.animationSpeed = btn.getAttribute("data-speed");
        syncSetupForm();
      });
    });

    el.optPits.addEventListener("input", () => {
      const n = Math.max(3, Math.min(9, Math.floor(Number(el.optPits.value) || 7)));
      const s = Math.max(2, Math.min(10, Math.floor(Number(el.optSeeds.value) || 6)));
      el.boardSummaryText.textContent = `${n * 2} pits total • ${s} seeds per pit • ${n * 2 * s} starting seeds.`;
    });
    el.optSeeds.addEventListener("input", () => {
      const n = Math.max(3, Math.min(9, Math.floor(Number(el.optPits.value) || 7)));
      const s = Math.max(2, Math.min(10, Math.floor(Number(el.optSeeds.value) || 6)));
      el.boardSummaryText.textContent = `${n * 2} pits total • ${s} seeds per pit • ${n * 2 * s} starting seeds.`;
    });

    el.optPasuEnabled.addEventListener("change", () => {
      el.pasuOwnerRow.hidden = !el.optPasuEnabled.checked;
    });

    el.btnStartGame.addEventListener("click", startNewGame);
    el.btnResumeGame.addEventListener("click", resumeSavedGame);
    el.btnDiscardSave.addEventListener("click", () => {
      Storage.clearGame();
      updateResumeBanner();
    });

    el.btnContinueRound.addEventListener("click", () => {
      pendingRoundSummary = null;
      closeAllModals();
      renderAll();
      el.narrationText.textContent = `Round ${state.roundNumber} begins! ${state.playerNames[state.activePlayer]} plays first.`;
      maybeTriggerCpuTurn();
    });

    el.btnPlayAgain.addEventListener("click", resetCurrentGame);
    el.btnGoSetup.addEventListener("click", () => {
      syncSetupForm();
      openModal(el.setupModal);
    });

    // Global keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "m" || e.key === "M") {
        el.btnSound.click();
      } else if (e.key === "r" || e.key === "R") {
        if (!activeModal) openModal(el.rulesModal, () => closeAllModals());
      } else if (e.key === "Escape" && activeModal && activeModal !== el.setupModal) {
        closeAllModals();
      }
    });
  }

  // ---------- Init ----------
  function init() {
    applyMotionClass();
    updateSoundButton();
    buildBoardDOM(state);
    renderAll();
    bindEvents();
    syncSetupForm();
    openModal(el.setupModal);

    if (window.GPG && window.GPG.registerSW) {
      window.GPG.registerSW("./service-worker.js", "./");
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    }
  }

  // Expose tiny inspection handle for automated tests
  window.PallanguzhiApp = {
    getState: () => state,
    getSettings: () => settings,
    isAnimating: () => isAnimating
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
