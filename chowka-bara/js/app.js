/* ============================================================================
   चौका बारा (Chowka Bara) — Main Application Controller
   Coordinates UI, cowrie animations, turn engine, AI turns, modals, i18n,
   save/resume, statistics, sound effects, and PWA service worker.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.ChowkaBaraConfig;
  const BoardData = root.ChowkaBaraBoardData;
  const I18n = root.ChowkaBaraI18n;
  const Rules = root.ChowkaBaraRules;
  const Movement = root.ChowkaBaraMovement;
  const TurnManagerMod = root.ChowkaBaraTurnManager;
  const AI = root.ChowkaBaraAI;
  const Storage = root.ChowkaBaraStorage;
  const Sound = root.ChowkaBaraSound;
  const Renderer = root.ChowkaBaraRenderer;

  const tm = TurnManagerMod.createTurnManager();

  let settings = Storage.loadSettings();
  let state = null;
  let lastShellDisplay = [1, 0, 1, 0];
  let currentLegalMoves = [];
  let hoveredMove = null;
  let toastTimer = null;
  let confirmAction = null;
  let matchTimerStart = 0;

  // Draft values inside the New Game setup modal
  let setupDraft = {
    mode: settings.lastMode,
    playerCount: settings.lastPlayerCount,
    aiDifficulty: settings.aiDifficulty,
    rulesProfile: settings.rulesProfile
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const dom = {
    boardSvg: $("cb-board-svg"),
    cowrieTray: $("cowrie-tray"),
    rollValue: $("roll-value-display"),
    rollOpen: $("roll-open-display"),
    extraBadge: $("extra-throw-badge"),
    throwBtn: $("btn-throw"),
    throwLabel: $("btn-throw-label"),
    turnDot: $("turn-dot"),
    turnPlayer: $("turn-player-text"),
    turnNum: $("turn-num-text"),
    statusMsg: $("status-message"),
    playerCards: $("player-cards-list"),
    toast: $("toast-banner"),
    srLive: $("sr-live"),
    quickLang: $("quick-lang-select"),
    btnSound: $("btn-sound"),
    soundIcon: $("sound-icon"),
    btnAnim: $("btn-anim"),
    animIcon: $("anim-icon"),
    menuModal: $("menu-modal"),
    menuCloseBtn: $("menu-close-btn"),
    resumeBox: $("resume-box"),
    resumeSummary: $("resume-summary"),
    setupModal: $("setup-modal"),
    settingsModal: $("settings-modal"),
    rulesModal: $("rules-modal"),
    statsModal: $("stats-modal"),
    pauseModal: $("pause-modal"),
    confirmModal: $("confirm-modal"),
    winModal: $("win-modal")
  };

  function tr(key, params) {
    return I18n.t(settings.language, key, params);
  }

  function getPlayerName(seatId) {
    const def = Config.PLAYERS[seatId];
    return I18n.getPlayerColorName(settings.language, def ? def.colorKey : "red");
  }

  function announce(msg) {
    if (root.GPG && root.GPG.a11y && typeof root.GPG.a11y.announce === "function") {
      root.GPG.a11y.announce(dom.srLive, msg);
    } else if (dom.srLive) {
      dom.srLive.textContent = msg;
    }
  }

  function showToast(msg, durationMs) {
    if (!dom.toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    dom.toast.textContent = msg;
    dom.toast.hidden = false;
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
      toastTimer = null;
    }, durationMs || 2400);
  }

  function wait(ms) {
    const delay = settings.animationsEnabled ? ms : 0;
    if (delay <= 0) return Promise.resolve();
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  // Build crisp SVG markup for one cowrie shell (open = mouth up, closed = dome back)
  function renderShellSVG(isOpen) {
    if (isOpen) {
      return (
        '<svg viewBox="0 0 64 46" aria-hidden="true">' +
        '<ellipse cx="32" cy="23" rx="28" ry="18" fill="#fbf3e1" stroke="#1d2b53" stroke-width="2.6"/>' +
        '<ellipse cx="32" cy="23" rx="21" ry="11" fill="#e9d8b8"/>' +
        '<path d="M 13 23 Q 32 16 51 23 Q 32 30 13 23 Z" fill="#5e3e22" stroke="#3c2411" stroke-width="1"/>' +
        '<path d="M 20 18.5 L 20 27.5 M 25 17.2 L 25 28.8 M 30 16.8 L 30 29.2 M 35 16.8 L 35 29.2 M 40 17.2 L 40 28.8 M 45 18.8 L 45 27.2" stroke="#fbf3e1" stroke-width="1.35" stroke-linecap="round"/>' +
        '</svg>'
      );
    }
    return (
      '<svg viewBox="0 0 64 46" aria-hidden="true">' +
      '<ellipse cx="32" cy="23" rx="28" ry="18" fill="#d9be94" stroke="#1d2b53" stroke-width="2.6"/>' +
      '<ellipse cx="32" cy="21" rx="23" ry="13.5" fill="#ebd6b3"/>' +
      '<ellipse cx="26" cy="15.5" rx="11" ry="4.5" fill="rgba(255,255,255,0.62)"/>' +
      '<path d="M 14 27 Q 32 33 50 27" fill="none" stroke="#a68456" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>' +
      '</svg>'
    );
  }

  function renderCowrieTray(shells) {
    if (!dom.cowrieTray) return;
    const nodes = dom.cowrieTray.querySelectorAll(".cb-shell");
    const arr = Array.isArray(shells) && shells.length === 4 ? shells : lastShellDisplay;
    nodes.forEach((node, idx) => {
      const open = Boolean(arr[idx]);
      node.innerHTML = renderShellSVG(open);
      node.setAttribute("data-open", open ? "1" : "0");
      node.setAttribute("aria-label", "Shell " + (idx + 1) + (open ? " open" : " closed"));
    });
  }

  function getActiveRules() {
    if (settings.rulesProfile === "custom") {
      return Rules.sanitizeRules(Object.assign({}, settings.customRules, { profile: "custom" }));
    }
    return Object.assign({}, Config.CLASSIC_RULES, { profile: "classic" });
  }

  // Apply language translations across all static DOM nodes
  function applyTranslations() {
    document.documentElement.lang = settings.language;
    document.title = tr("gameTitle");

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      node.textContent = tr(key);
    });

    if (dom.quickLang) dom.quickLang.value = settings.language;
    const optLang = $("opt-lang");
    if (optLang) optLang.value = settings.language;

    document.querySelectorAll("#menu-lang-group .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-lang") === settings.language);
    });

    updateSoundAnimUI();
    updateResumeBanner();
    renderAll();
  }

  function updateSoundAnimUI() {
    Sound.setEnabled(settings.soundEnabled);
    document.body.classList.toggle("no-animations", !settings.animationsEnabled);
    if (dom.btnSound) {
      dom.btnSound.setAttribute("aria-pressed", String(settings.soundEnabled));
      dom.btnSound.title = tr(settings.soundEnabled ? "soundOn" : "soundOff");
    }
    if (dom.soundIcon) dom.soundIcon.innerHTML = settings.soundEnabled ? "&#128266;" : "&#128263;";
    if (dom.btnAnim) {
      dom.btnAnim.setAttribute("aria-pressed", String(settings.animationsEnabled));
      dom.btnAnim.title = tr(settings.animationsEnabled ? "animOn" : "animOff");
    }
    if (dom.animIcon) dom.animIcon.innerHTML = settings.animationsEnabled ? "&#10024;" : "&#9209;";

    const optSound = $("opt-sound");
    const optAnim = $("opt-anim");
    const optArrows = $("opt-arrows");
    if (optSound) optSound.checked = settings.soundEnabled;
    if (optAnim) optAnim.checked = settings.animationsEnabled;
    if (optArrows) optArrows.checked = settings.showPathArrows;
  }

  function syncCustomRulesUI() {
    const isCustom = settings.rulesProfile === "custom";
    const panel = $("custom-rules-panel");
    if (panel) panel.classList.toggle("is-disabled", !isCustom);

    document.querySelectorAll("#settings-profile-btns .cb-seg-btn").forEach((b) => {
      b.classList.toggle("is-selected", b.getAttribute("data-profile") === settings.rulesProfile);
    });
    document.querySelectorAll("#setup-profile-btns .cb-seg-btn").forEach((b) => {
      b.classList.toggle("is-selected", b.getAttribute("data-profile") === setupDraft.rulesProfile);
    });

    const r = isCustom ? settings.customRules : Config.CLASSIC_RULES;
    $("rule-entry").value = r.entryRequirement;
    $("rule-extra-four").checked = r.extraThrowOnFour;
    $("rule-extra-eight").checked = r.extraThrowOnEight;
    $("rule-extra-capture").checked = r.extraThrowOnCapture;
    $("rule-extra-home").checked = r.extraThrowOnHome;
    $("rule-outer-safe").checked = r.useOuterSafeSquares;
    $("rule-inner-safe").checked = r.useInnerSafeSquares;
    $("rule-captures").checked = r.capturesEnabled;
    $("rule-capture-mode").value = r.captureMode;
    $("rule-exact-home").checked = r.exactHomeEntry;
    $("rule-stacking").checked = r.allowStacking;
    $("rule-req-capture-inner").checked = r.requireCaptureForInner;
  }

  function updateSetupUI() {
    document.querySelectorAll("#setup-mode-grid .cb-choice-card").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-mode") === setupDraft.mode);
    });
    const modeDef = Config.GAME_MODES[setupDraft.mode] || Config.GAME_MODES.pvc;
    const countGroup = $("setup-count-group");
    if (countGroup) {
      // Show player count selector for CvC / custom multi-player feel; sync fixed mode counts
      countGroup.hidden = setupDraft.mode === "pvp2" || setupDraft.mode === "pvpvc3" || setupDraft.mode === "pvp4";
    }
    document.querySelectorAll("#setup-count-group-btns .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", Number(btn.getAttribute("data-count")) === setupDraft.playerCount);
    });
    const diffGroup = $("setup-diff-group");
    const hasCpu = setupDraft.mode === "pvc" || setupDraft.mode === "pvpvc3" || setupDraft.mode === "cvc";
    if (diffGroup) diffGroup.hidden = !hasCpu;
    document.querySelectorAll("#setup-diff-btns .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-diff") === setupDraft.aiDifficulty);
    });
    document.querySelectorAll("#setup-profile-btns .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-profile") === setupDraft.rulesProfile);
    });
    if (modeDef && countGroup && countGroup.hidden) {
      setupDraft.playerCount = modeDef.playerCount;
    }
  }

  function updateResumeBanner() {
    const saved = Storage.loadGame();
    if (!dom.resumeBox) return;
    if (saved && saved.state.winnerSeatId === null) {
      dom.resumeBox.hidden = false;
      if (dom.resumeSummary) {
        dom.resumeSummary.textContent = tr("savedSummary", {
          mode: I18n.getModeLabel(settings.language, saved.state.mode),
          players: saved.state.playerCount,
          turn: saved.state.turnNumber
        });
      }
    } else {
      dom.resumeBox.hidden = true;
    }
  }

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.trapFocus(modal);
    }
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.releaseFocus();
    }
  }

  function closeAllModals() {
    [
      dom.menuModal,
      dom.setupModal,
      dom.settingsModal,
      dom.rulesModal,
      dom.statsModal,
      dom.pauseModal,
      dom.confirmModal,
      dom.winModal
    ].forEach((m) => {
      if (m) m.hidden = true;
    });
    if (root.GPG && root.GPG.a11y) root.GPG.a11y.releaseFocus();
  }

  function requestConfirm(title, body, onConfirm) {
    $("confirm-title").textContent = title;
    $("confirm-body").textContent = body;
    confirmAction = onConfirm;
    openModal(dom.confirmModal);
  }

  // Render entire active game state to board + HUD
  function renderAll() {
    if (!state) {
      // Render decorative idle preview board behind the Main Menu
      const preview = Movement.createGameState({ mode: "pvp4" });
      Renderer.renderBoard(dom.boardSvg, preview, {
        showPathArrows: settings.showPathArrows,
        playerLabels: {
          0: getPlayerName(0),
          1: getPlayerName(1),
          2: getPlayerName(2),
          3: getPlayerName(3)
        }
      });
      renderCowrieTray(lastShellDisplay);
      return;
    }

    const active = Movement.getCurrentPlayer(state);
    const activeDef = Config.PLAYERS[active.seatId];

    // Legal moves only interactive for human turns awaiting move
    const interactiveMoves =
      active.type === "human" && state.phase === "AWAITING_MOVE" && !tm.isPaused()
        ? currentLegalMoves
        : [];

    const playerLabels = {};
    state.players.forEach((p) => {
      playerLabels[p.seatId] = getPlayerName(p.seatId);
    });

    Renderer.renderBoard(dom.boardSvg, state, {
      legalMoves: interactiveMoves,
      hoveredMove,
      showPathArrows: settings.showPathArrows,
      playerLabels,
      getTokenAria: (seatId, tIdx, move) => {
        const name = getPlayerName(seatId) + " #" + (tIdx + 1);
        if (!move) return name;
        if (move.isEntry) return name + " — " + tr("entryTag");
        if (move.reachesHome) return name + " — " + tr("finishTag");
        return name + " +" + move.rollValue;
      },
      onTokenClick: (seatId, tokenIndex) => handleTokenClick(seatId, tokenIndex),
      onTokenHover: (move) => {
        hoveredMove = move;
        Renderer.updateHoverPreview(dom.boardSvg, move);
      }
    });

    // Header / turn pill
    if (dom.turnDot) dom.turnDot.style.background = activeDef.tokenFill;
    if (dom.turnPlayer) {
      dom.turnPlayer.textContent = tr("currentTurn", { player: getPlayerName(active.seatId) });
    }
    if (dom.turnNum) {
      dom.turnNum.textContent = tr("turnLabel", { num: state.turnNumber });
    }

    // Cowrie readout
    if (state.pendingRoll) {
      lastShellDisplay = state.pendingRoll.shells.slice();
      renderCowrieTray(state.pendingRoll.shells);
      if (dom.rollValue) dom.rollValue.textContent = String(state.pendingRoll.value);
      if (dom.rollOpen) dom.rollOpen.textContent = tr("openShells", { count: state.pendingRoll.openCount });
    } else {
      renderCowrieTray(lastShellDisplay);
      if (dom.rollValue) dom.rollValue.textContent = "—";
      if (dom.rollOpen) dom.rollOpen.textContent = tr("noThrowYet");
    }

    if (dom.extraBadge) {
      dom.extraBadge.hidden = state.extraThrowsRemaining <= 0;
    }

    // Throw button enabled only when ready and active player is human
    if (dom.throwBtn) {
      const canHumanThrow = active.type === "human" && tm.canThrow(state);
      dom.throwBtn.disabled = !canHumanThrow;
    }

    // Render player cards
    renderPlayerCards();
  }

  function renderBoardOnly() {
    if (!state) return;
    const active = Movement.getCurrentPlayer(state);
    const interactiveMoves =
      active.type === "human" && state.phase === "AWAITING_MOVE" && !tm.isPaused()
        ? currentLegalMoves
        : [];
    const playerLabels = {};
    state.players.forEach((p) => {
      playerLabels[p.seatId] = getPlayerName(p.seatId);
    });
    Renderer.renderBoard(dom.boardSvg, state, {
      legalMoves: interactiveMoves,
      hoveredMove,
      showPathArrows: settings.showPathArrows,
      playerLabels,
      onTokenClick: (seatId, tokenIndex) => handleTokenClick(seatId, tokenIndex),
      onTokenHover: (move) => {
        hoveredMove = move;
        Renderer.updateHoverPreview(dom.boardSvg, move);
      }
    });
  }

  function renderPlayerCards() {
    if (!dom.playerCards || !state) return;
    const active = Movement.getCurrentPlayer(state);
    let html = "";
    state.players.forEach((p, idx) => {
      const def = Config.PLAYERS[p.seatId];
      const counts = Movement.getPlayerCounts(p);
      const isAct = active && active.seatId === p.seatId && state.winnerSeatId === null;
      const badge = p.type === "cpu" ? tr("cpuBadge") : tr("youBadge", { num: idx + 1 });
      html +=
        '<div class="cb-player-card' + (isAct ? " is-active" : "") + '" style="' +
        (isAct ? "border-color:" + def.primary + ";" : "") + '">' +
        '<div class="cb-player-head">' +
        '<div class="cb-player-ident">' +
        '<span class="cb-player-swatch" style="background:' + def.tokenFill + '"></span>' +
        '<span>' + escapeHtml(getPlayerName(p.seatId)) + '</span>' +
        '</div>' +
        '<span class="cb-player-tag">' + escapeHtml(badge) + '</span>' +
        '</div>' +
        '<div class="cb-player-metrics">' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("yardLabel")) + '</span><strong>' + counts.yard + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("boardLabel")) + '</span><strong>' + counts.board + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("homeLabel")) + '</span><strong>' + counts.home + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("capturesLabel")) + '</span><strong>' + p.captures + '</strong></div>' +
        '</div>' +
        '</div>';
    });
    dom.playerCards.innerHTML = html;
  }

  function escapeHtml(s) {
    return root.GPG && root.GPG.escapeHtml
      ? root.GPG.escapeHtml(s)
      : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function setStatus(text) {
    if (dom.statusMsg) dom.statusMsg.textContent = text;
    announce(text);
  }

  function persistElapsedAndSave() {
    if (!state) return;
    if (matchTimerStart > 0 && state.winnerSeatId === null && !tm.isPaused()) {
      const now = Date.now();
      state.elapsedMs += Math.max(0, now - matchTimerStart);
      matchTimerStart = now;
    }
    Storage.saveGame(state);
    updateResumeBanner();
  }

  function startNewGame(opts) {
    const gen = tm.bumpGeneration();
    const mode = opts.mode || settings.lastMode;
    const playerCount = opts.playerCount || settings.lastPlayerCount;
    const aiDifficulty = opts.aiDifficulty || settings.aiDifficulty;
    const rulesProfile = opts.rulesProfile || settings.rulesProfile;

    settings.lastMode = mode;
    settings.lastPlayerCount = playerCount;
    settings.aiDifficulty = aiDifficulty;
    settings.rulesProfile = rulesProfile;
    Storage.saveSettings(settings);

    const rules = rulesProfile === "custom"
      ? Rules.sanitizeRules(Object.assign({}, settings.customRules, { profile: "custom" }))
      : Object.assign({}, Config.CLASSIC_RULES, { profile: "classic" });

    const useCustomCount = mode === "pvc" || mode === "cvc" ? playerCount > 2 : false;
    const playerTypes = {};
    if (mode === "cvc") {
      const seats = Config.SEATS_BY_COUNT[playerCount] || [0, 2];
      seats.forEach((s) => { playerTypes[s] = "cpu"; });
    } else if (mode === "pvc" && useCustomCount) {
      const seats = Config.SEATS_BY_COUNT[playerCount];
      seats.forEach((s, idx) => { playerTypes[s] = idx === 0 ? "human" : "cpu"; });
    }

    state = Movement.createGameState({
      mode,
      playerCount,
      useCustomPlayerCount: useCustomCount,
      playerTypes: Object.keys(playerTypes).length ? playerTypes : undefined,
      aiDifficulty,
      rules
    });

    currentLegalMoves = [];
    hoveredMove = null;
    matchTimerStart = Date.now();

    if (root.GPG && root.GPG.recordRecentGame) {
      root.GPG.recordRecentGame(Config.GAME_ID);
    }

    closeAllModals();
    dom.menuCloseBtn.hidden = false;
    persistElapsedAndSave();
    renderAll();

    const active = Movement.getCurrentPlayer(state);
    setStatus(tr("currentTurn", { player: getPlayerName(active.seatId) }));

    if (active.type === "cpu" && tm.isCurrentGeneration(gen)) {
      scheduleCpuTurn(gen);
    }
  }

  function resumeSavedGame() {
    const loaded = Storage.loadGame();
    if (!loaded || loaded.state.winnerSeatId !== null) return;
    const gen = tm.bumpGeneration();
    state = loaded.state;
    hoveredMove = null;
    matchTimerStart = Date.now();
    if (state.pendingRoll) {
      const active = Movement.getCurrentPlayer(state);
      currentLegalMoves = Rules.getLegalMoves(state, active.seatId, state.pendingRoll.value);
      lastShellDisplay = state.pendingRoll.shells.slice();
    } else {
      currentLegalMoves = [];
    }

    closeAllModals();
    dom.menuCloseBtn.hidden = false;
    renderAll();

    const active = Movement.getCurrentPlayer(state);
    if (state.pendingRoll) {
      setStatus(tr("chooseToken", { value: state.pendingRoll.value }));
    } else {
      setStatus(tr("currentTurn", { player: getPlayerName(active.seatId) }));
    }

    if (active.type === "cpu" && tm.isCurrentGeneration(gen)) {
      scheduleCpuTurn(gen);
    }
  }

  async function handleThrow() {
    if (!state || !tm.canThrow(state)) return;
    const gen = tm.getGeneration();
    tm.lock();
    if (dom.throwBtn) dom.throwBtn.disabled = true;
    if (dom.throwLabel) dom.throwLabel.textContent = tr("throwing");

    Sound.playCowrieThrow();
    if (settings.animationsEnabled && dom.cowrieTray) {
      dom.cowrieTray.classList.remove("is-landing");
      dom.cowrieTray.classList.add("is-throwing");
    }

    await wait(480);
    if (!tm.isCurrentGeneration(gen) || tm.isPaused()) {
      if (dom.cowrieTray) dom.cowrieTray.classList.remove("is-throwing");
      if (dom.throwLabel) dom.throwLabel.textContent = tr("throwBtn");
      return;
    }

    if (dom.cowrieTray) {
      dom.cowrieTray.classList.remove("is-throwing");
      if (settings.animationsEnabled) {
        dom.cowrieTray.classList.add("is-landing");
      }
    }
    if (dom.throwLabel) dom.throwLabel.textContent = tr("throwBtn");

    const activeBefore = Movement.getCurrentPlayer(state);
    const result = Movement.applyThrow(state);
    if (!result.ok) {
      tm.unlock();
      return;
    }

    state = result.state;
    lastShellDisplay = result.roll.shells.slice();
    Sound.playCowrieLand(result.roll.value);
    currentLegalMoves = result.legalMoves;
    hoveredMove = null;

    if (result.roll.value === 4 || result.roll.value === 8) {
      showToast((result.roll.value === 8 ? "★ 8 (Bara)! " : "★ 4 (Chowka)! ") + tr("throwAgain"), 1700);
    }

    persistElapsedAndSave();
    renderAll();

    if (result.autoAction === "auto_pass") {
      const nextP = Movement.getCurrentPlayer(state);
      const msg = tr("autoPassed", {
        value: result.roll.value,
        next: getPlayerName(nextP.seatId)
      });
      setStatus(msg);
      showToast(msg, 2100);
      await wait(780);
      if (!tm.isCurrentGeneration(gen)) return;
      tm.unlock();
      renderAll();
      if (nextP.type === "cpu") scheduleCpuTurn(gen);
      return;
    }

    if (result.autoAction === "auto_extra_throw") {
      const msg = tr("autoExtraThrow", { value: result.roll.value });
      setStatus(msg);
      showToast(msg, 1900);
      await wait(680);
      if (!tm.isCurrentGeneration(gen)) return;
      tm.unlock();
      renderAll();
      if (activeBefore.type === "cpu") scheduleCpuTurn(gen);
      return;
    }

    // Legal move(s) exist
    tm.unlock();
    const activeNow = Movement.getCurrentPlayer(state);
    if (activeNow.type === "human") {
      setStatus(tr("chooseToken", { value: result.roll.value }));
      renderAll();
    } else {
      await wait(380);
      if (!tm.isCurrentGeneration(gen) || tm.isPaused()) return;
      const aiMove = AI.chooseMove(state, activeNow.seatId, result.roll.value, state.aiDifficulty);
      if (aiMove) {
        await executeMoveWithFeedback(aiMove.seatId, aiMove.tokenIndex, gen);
      }
    }
  }

  async function handleTokenClick(seatId, tokenIndex) {
    if (!state || !tm.canSelectToken(state, seatId)) {
      return;
    }
    const move = currentLegalMoves.find((m) => m.seatId === seatId && m.tokenIndex === tokenIndex);
    if (!move) {
      Sound.playInvalid();
      showToast(tr("invalidMove"), 1500);
      return;
    }
    await executeMoveWithFeedback(seatId, tokenIndex, tm.getGeneration());
  }

  async function executeMoveWithFeedback(seatId, tokenIndex, gen) {
    if (!tm.isCurrentGeneration(gen)) return;
    tm.lock();
    hoveredMove = null;

    const actorName = getPlayerName(seatId);
    const res = Movement.executeMove(state, tokenIndex);
    if (!res.ok) {
      tm.unlock();
      Sound.playInvalid();
      return;
    }

    state = res.state;
    currentLegalMoves = [];

    // Audio & burst animations
    if (res.captures && res.captures.length > 0) {
      Sound.playCapture();
      if (settings.animationsEnabled) {
        Renderer.spawnBurstEffect(dom.boardSvg, res.move.toCoord, "#e11d48");
      }
      const victimName = getPlayerName(res.captures[0].seatId);
      const msg = res.captures.length > 1
        ? tr("capturedMultiMsg", { attacker: actorName, victim: victimName, count: res.captures.length })
        : tr("capturedMsg", { attacker: actorName, victim: victimName });
      setStatus(msg);
      showToast(msg, 2400);
    } else if (res.move.reachesHome) {
      Sound.playHome();
      if (settings.animationsEnabled) {
        Renderer.spawnBurstEffect(dom.boardSvg, res.move.toCoord, "#f2b705");
      }
      const msg = tr("reachedHome", { player: actorName });
      setStatus(msg);
      showToast(msg, 2200);
    } else if (res.move.isEntry) {
      Sound.playTokenEnter();
      const msg = tr("enteredBoard", { player: actorName });
      setStatus(msg);
    } else {
      Sound.playTokenStep(res.move.toProgress % 7);
      let msg = tr("movedToken", { player: actorName, value: res.move.rollValue });
      if (res.move.blockedCaptureBySafe) {
        msg += " — " + tr("safeSquareNote");
        showToast(tr("safeSquareNote"), 2200);
      }
      setStatus(msg);
    }

    persistElapsedAndSave();
    renderAll();

    // Handle Victory
    if (res.winnerSeatId !== null) {
      const durationMs = state.elapsedMs;
      Storage.recordGameCompleted(state, durationMs);
      Storage.clearSavedGame();
      updateResumeBanner();
      Sound.playWin();
      await wait(450);
      if (!tm.isCurrentGeneration(gen)) return;
      tm.unlock();
      showWinnerModal(res.winnerSeatId, durationMs);
      return;
    }

    await wait(res.captures && res.captures.length > 0 ? 520 : 280);
    if (!tm.isCurrentGeneration(gen) || tm.isPaused()) {
      tm.unlock();
      return;
    }

    tm.unlock();
    const nextP = Movement.getCurrentPlayer(state);
    if (!res.captures.length && !res.move.reachesHome) {
      setStatus(tr("currentTurn", { player: getPlayerName(nextP.seatId) }));
    }
    renderAll();

    if (nextP.type === "cpu") {
      scheduleCpuTurn(gen);
    }
  }

  function scheduleCpuTurn(gen) {
    if (!state || state.winnerSeatId !== null) return;
    const active = Movement.getCurrentPlayer(state);
    if (!active || active.type !== "cpu") return;
    setStatus(tr("cpuThinking", { player: getPlayerName(active.seatId) }));
    const delay = settings.animationsEnabled ? 520 : 120;
    setTimeout(() => {
      if (!tm.isCurrentGeneration(gen) || tm.isPaused() || !state || state.winnerSeatId !== null) return;
      const cur = Movement.getCurrentPlayer(state);
      if (!cur || cur.type !== "cpu") return;
      if (state.phase === "READY_TO_THROW") {
        handleThrow();
      } else if (state.phase === "AWAITING_MOVE" && state.pendingRoll) {
        const aiMove = AI.chooseMove(state, cur.seatId, state.pendingRoll.value, state.aiDifficulty);
        if (aiMove) executeMoveWithFeedback(aiMove.seatId, aiMove.tokenIndex, gen);
      }
    }, delay);
  }

  function formatDuration(ms) {
    const secs = Math.max(0, Math.round(ms / 1000));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m + "m " + String(s).padStart(2, "0") + "s";
  }

  function renderStatsModal() {
    const stats = Storage.loadStats();
    const winRate = stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) + "%" : "0%";
    const avgDur = stats.gamesPlayed > 0 ? formatDuration(stats.totalDurationMs / stats.gamesPlayed) : "0m 00s";

    const items = [
      [tr("stat_gamesPlayed"), stats.gamesPlayed],
      [tr("stat_gamesWon"), stats.gamesWon],
      [tr("stat_winRate"), winRate],
      [tr("stat_totalCaptures"), stats.totalCaptures],
      [tr("stat_totalThrows"), stats.totalThrows],
      [tr("stat_completedTokens"), stats.completedTokens],
      [tr("stat_avgDuration"), avgDur]
    ];

    $("stats-grid").innerHTML = items
      .map(
        ([label, val]) =>
          '<div class="cb-stat-tile"><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(val) + '</strong></div>'
      )
      .join("");
  }

  function spawnConfetti() {
    const layer = $("confetti-layer");
    if (!layer) return;
    layer.innerHTML = "";
    if (!settings.animationsEnabled) return;
    const colors = ["#c93b2b", "#249464", "#ebb014", "#2d78e0", "#f2b705", "#ffffff"];
    for (let i = 0; i < 48; i++) {
      const bit = document.createElement("span");
      bit.className = "cb-confetti";
      bit.style.left = Math.random() * 100 + "%";
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = Math.random() * 0.9 + "s";
      bit.style.animationDuration = (2 + Math.random() * 1.4) + "s";
      layer.appendChild(bit);
    }
  }

  function showWinnerModal(winnerSeatId, durationMs) {
    const winnerName = getPlayerName(winnerSeatId);
    const winnerDef = Config.PLAYERS[winnerSeatId];
    $("win-title").textContent = tr("winnerTitle", { player: winnerName });
    $("win-title").style.color = winnerDef.dark;
    $("win-stats").innerHTML = [
      [tr("matchDuration"), formatDuration(durationMs)],
      [tr("totalThrows"), state.totalThrows],
      [tr("totalCaptures"), state.totalCaptures],
      [tr("turnsPlayed"), state.turnNumber]
    ]
      .map(([k, v]) => '<div class="cb-stat-tile"><span>' + escapeHtml(k) + '</span><strong>' + escapeHtml(v) + '</strong></div>')
      .join("");
    spawnConfetti();
    openModal(dom.winModal);
  }

  function setLanguage(lang) {
    if (!Config.LANGUAGES.includes(lang)) return;
    settings.language = lang;
    Storage.saveSettings(settings);
    applyTranslations();
  }

  function bindEvents() {
    // Throw button
    dom.throwBtn.addEventListener("click", () => handleThrow());

    // Keyboard shortcuts (Space/Enter to throw when ready)
    document.addEventListener("keydown", (e) => {
      const anyModalOpen = [
        dom.menuModal, dom.setupModal, dom.settingsModal,
        dom.rulesModal, dom.statsModal, dom.pauseModal,
        dom.confirmModal, dom.winModal
      ].some((m) => m && !m.hidden);
      if (anyModalOpen) return;

      if ((e.key === " " || e.key === "Enter") && state && tm.canThrow(state)) {
        const active = Movement.getCurrentPlayer(state);
        if (active && active.type === "human" && document.activeElement === document.body) {
          e.preventDefault();
          handleThrow();
        }
      }
      if (e.key === "p" || e.key === "P") {
        if (state && state.winnerSeatId === null) {
          tm.pause(state);
          openModal(dom.pauseModal);
        }
      }
    });

    // Header actions
    dom.quickLang.addEventListener("change", (e) => setLanguage(e.target.value));
    dom.btnSound.addEventListener("click", () => {
      settings.soundEnabled = !settings.soundEnabled;
      Storage.saveSettings(settings);
      updateSoundAnimUI();
      if (settings.soundEnabled) Sound.playClick();
    });
    dom.btnAnim.addEventListener("click", () => {
      settings.animationsEnabled = !settings.animationsEnabled;
      Storage.saveSettings(settings);
      updateSoundAnimUI();
      Sound.playClick();
    });
    $("btn-pause").addEventListener("click", () => {
      if (!state || state.winnerSeatId !== null) return;
      persistElapsedAndSave();
      tm.pause(state);
      openModal(dom.pauseModal);
    });
    $("btn-restart").addEventListener("click", () => {
      if (!state) return;
      requestConfirm(tr("restart"), tr("confirmRestartBody"), () => {
        startNewGame({
          mode: state.mode,
          playerCount: state.playerCount,
          aiDifficulty: state.aiDifficulty,
          rulesProfile: state.rules.profile
        });
      });
    });
    $("btn-menu").addEventListener("click", () => {
      persistElapsedAndSave();
      updateResumeBanner();
      dom.menuCloseBtn.hidden = !state;
      openModal(dom.menuModal);
    });

    // Main Menu
    dom.menuCloseBtn.addEventListener("click", () => closeModal(dom.menuModal));
    $("btn-continue-game").addEventListener("click", () => resumeSavedGame());
    $("btn-menu-new").addEventListener("click", () => {
      const goSetup = () => {
        setupDraft = {
          mode: settings.lastMode,
          playerCount: settings.lastPlayerCount,
          aiDifficulty: settings.aiDifficulty,
          rulesProfile: settings.rulesProfile
        };
        updateSetupUI();
        closeModal(dom.menuModal);
        openModal(dom.setupModal);
      };
      if (Storage.hasUnfinishedGame()) {
        requestConfirm(tr("confirmNewGameTitle"), tr("confirmNewGameBody"), goSetup);
      } else {
        goSetup();
      }
    });
    $("btn-menu-how").addEventListener("click", () => openModal(dom.rulesModal));
    $("btn-menu-settings").addEventListener("click", () => {
      syncCustomRulesUI();
      openModal(dom.settingsModal);
    });
    $("btn-menu-stats").addEventListener("click", () => {
      renderStatsModal();
      openModal(dom.statsModal);
    });
    document.querySelectorAll("#menu-lang-group .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-lang")));
    });

    // Setup Modal
    $("setup-close-btn").addEventListener("click", () => closeModal(dom.setupModal));
    $("setup-back-btn").addEventListener("click", () => {
      closeModal(dom.setupModal);
      openModal(dom.menuModal);
    });
    document.querySelectorAll("#setup-mode-grid .cb-choice-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.mode = btn.getAttribute("data-mode");
        setupDraft.playerCount = Config.GAME_MODES[setupDraft.mode].playerCount;
        updateSetupUI();
      });
    });
    document.querySelectorAll("#setup-count-group-btns .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.playerCount = Number(btn.getAttribute("data-count"));
        updateSetupUI();
      });
    });
    document.querySelectorAll("#setup-diff-btns .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.aiDifficulty = btn.getAttribute("data-diff");
        updateSetupUI();
      });
    });
    document.querySelectorAll("#setup-profile-btns .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.rulesProfile = btn.getAttribute("data-profile");
        settings.rulesProfile = setupDraft.rulesProfile;
        Storage.saveSettings(settings);
        updateSetupUI();
      });
    });
    $("btn-start-match").addEventListener("click", () => startNewGame(setupDraft));

    // Settings Modal
    const closeSettings = () => closeModal(dom.settingsModal);
    $("settings-close-btn").addEventListener("click", closeSettings);
    $("settings-ok-btn").addEventListener("click", closeSettings);
    $("opt-lang").addEventListener("change", (e) => setLanguage(e.target.value));
    $("opt-sound").addEventListener("change", (e) => {
      settings.soundEnabled = e.target.checked;
      Storage.saveSettings(settings);
      updateSoundAnimUI();
    });
    $("opt-anim").addEventListener("change", (e) => {
      settings.animationsEnabled = e.target.checked;
      Storage.saveSettings(settings);
      updateSoundAnimUI();
    });
    $("opt-arrows").addEventListener("change", (e) => {
      settings.showPathArrows = e.target.checked;
      Storage.saveSettings(settings);
      renderAll();
    });

    document.querySelectorAll("#settings-profile-btns .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.rulesProfile = btn.getAttribute("data-profile");
        setupDraft.rulesProfile = settings.rulesProfile;
        Storage.saveSettings(settings);
        syncCustomRulesUI();
      });
    });

    const saveCustomField = () => {
      settings.rulesProfile = "custom";
      settings.customRules = Rules.sanitizeRules({
        profile: "custom",
        entryRequirement: $("rule-entry").value,
        extraThrowOnFour: $("rule-extra-four").checked,
        extraThrowOnEight: $("rule-extra-eight").checked,
        extraThrowOnCapture: $("rule-extra-capture").checked,
        extraThrowOnHome: $("rule-extra-home").checked,
        useOuterSafeSquares: $("rule-outer-safe").checked,
        useInnerSafeSquares: $("rule-inner-safe").checked,
        capturesEnabled: $("rule-captures").checked,
        captureMode: $("rule-capture-mode").value,
        exactHomeEntry: $("rule-exact-home").checked,
        allowStacking: $("rule-stacking").checked,
        requireCaptureForInner: $("rule-req-capture-inner").checked
      });
      Storage.saveSettings(settings);
      syncCustomRulesUI();
    };
    [
      "rule-entry", "rule-extra-four", "rule-extra-eight", "rule-extra-capture",
      "rule-extra-home", "rule-outer-safe", "rule-inner-safe", "rule-captures",
      "rule-capture-mode", "rule-exact-home", "rule-stacking", "rule-req-capture-inner"
    ].forEach((id) => {
      const node = $(id);
      if (node) node.addEventListener("change", saveCustomField);
    });

    // Rules Modal
    $("rules-close-btn").addEventListener("click", () => closeModal(dom.rulesModal));
    $("rules-ok-btn").addEventListener("click", () => closeModal(dom.rulesModal));

    // Stats Modal
    $("stats-close-btn").addEventListener("click", () => closeModal(dom.statsModal));
    $("stats-ok-btn").addEventListener("click", () => closeModal(dom.statsModal));
    $("btn-reset-stats").addEventListener("click", () => {
      Storage.resetStats();
      renderStatsModal();
      showToast(tr("statsResetDone"), 1800);
    });

    // Pause Modal
    $("btn-pause-resume").addEventListener("click", () => {
      closeModal(dom.pauseModal);
      tm.resume();
      matchTimerStart = Date.now();
      renderAll();
      if (state) {
        const active = Movement.getCurrentPlayer(state);
        if (active && active.type === "cpu") scheduleCpuTurn(tm.getGeneration());
      }
    });
    $("btn-pause-restart").addEventListener("click", () => {
      closeModal(dom.pauseModal);
      if (state) {
        startNewGame({
          mode: state.mode,
          playerCount: state.playerCount,
          aiDifficulty: state.aiDifficulty,
          rulesProfile: state.rules.profile
        });
      }
    });
    $("btn-pause-menu").addEventListener("click", () => {
      closeModal(dom.pauseModal);
      tm.resume();
      updateResumeBanner();
      dom.menuCloseBtn.hidden = !state;
      openModal(dom.menuModal);
    });

    // Confirm Modal
    $("confirm-cancel-btn").addEventListener("click", () => {
      confirmAction = null;
      closeModal(dom.confirmModal);
    });
    $("confirm-ok-btn").addEventListener("click", () => {
      const fn = confirmAction;
      confirmAction = null;
      closeModal(dom.confirmModal);
      if (typeof fn === "function") fn();
    });

    // Winner Modal
    $("btn-win-again").addEventListener("click", () => {
      closeModal(dom.winModal);
      startNewGame({
        mode: state ? state.mode : settings.lastMode,
        playerCount: state ? state.playerCount : settings.lastPlayerCount,
        aiDifficulty: state ? state.aiDifficulty : settings.aiDifficulty,
        rulesProfile: state ? state.rules.profile : settings.rulesProfile
      });
    });
    $("btn-win-menu").addEventListener("click", () => {
      closeModal(dom.winModal);
      state = null;
      dom.menuCloseBtn.hidden = true;
      updateResumeBanner();
      renderAll();
      openModal(dom.menuModal);
    });

    // Auto-save before unload/visibility hidden
    window.addEventListener("pagehide", persistElapsedAndSave);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) persistElapsedAndSave();
    });
  }

  function registerSW() {
    if (root.GPG && typeof root.GPG.registerSW === "function") {
      root.GPG.registerSW("./service-worker.js", "./");
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    }
  }

  function init() {
    bindEvents();
    applyTranslations();
    syncCustomRulesUI();
    updateSetupUI();
    updateResumeBanner();
    renderAll();
    registerSW();
  }

  // Expose safe read/debug API for automated Playwright tests
  root.ChowkaBaraApp = {
    getState: () => state,
    getSettings: () => settings,
    getLegalMoves: () => currentLegalMoves,
    startNewGame,
    applyForcedThrow: (shells) => {
      if (!state) return null;
      const res = Movement.applyThrow(state, shells);
      if (res.ok) {
        state = res.state;
        currentLegalMoves = res.legalMoves;
        lastShellDisplay = res.roll.shells.slice();
        if (res.autoAction === "auto_pass") {
          const nextP = Movement.getCurrentPlayer(state);
          setStatus(tr("autoPassed", { value: res.roll.value, next: getPlayerName(nextP.seatId) }));
        } else if (res.autoAction === "auto_extra_throw") {
          setStatus(tr("autoExtraThrow", { value: res.roll.value }));
        } else {
          setStatus(tr("chooseToken", { value: res.roll.value }));
        }
        persistElapsedAndSave();
        renderAll();
      }
      return res;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
