/* ============================================================================
   चौका बारा (Chowka Bara) — Main Application Controller (v2)
   Handles 5×5 & 7×7 boards, centralized configurable rules, 2–4 player local
   multiplayer with custom names/colors, Pass-the-Device mode, AI turns,
   per-player statistics, i18n, save/resume migration, SFX & PWA SW.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.ChowkaBaraConfig;
  const BoardData = root.ChowkaBaraBoardData;
  const I18n = root.ChowkaBaraI18n;
  const Cowrie = root.ChowkaBaraCowrie;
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
    boardVariant: settings.lastBoardVariant || "5x5",
    mode: settings.lastMode || "pvc",
    playerCount: settings.lastPlayerCount || 2,
    aiDifficulty: settings.aiDifficulty || "medium",
    rulesProfile: settings.rulesProfile || "classic",
    passTheDevice: Boolean(settings.passTheDevice),
    privacyCover: settings.privacyCover !== false,
    playerNames: Object.assign({}, settings.playerNames),
    playerColors: Object.assign({}, settings.playerColors)
  };

  const $ = (id) => document.getElementById(id);

  const dom = {
    boardCard: $("board-card"),
    boardSvg: $("cb-board-svg"),
    boardBadge: $("hud-board-badge"),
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
    passModal: $("pass-device-modal"),
    pauseModal: $("pause-modal"),
    confirmModal: $("confirm-modal"),
    winModal: $("win-modal")
  };

  function tr(key, params) {
    return I18n.t(settings.language, key, params);
  }

  function escapeHtml(s) {
    return root.GPG && root.GPG.escapeHtml
      ? root.GPG.escapeHtml(s)
      : String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function getDisplayPlayerName(playerOrSeatId, fallbackColorKey) {
    if (playerOrSeatId && typeof playerOrSeatId === "object") {
      if (playerOrSeatId.name && playerOrSeatId.name.trim()) return playerOrSeatId.name.trim();
      return I18n.getPlayerColorName(settings.language, playerOrSeatId.colorKey || "red");
    }
    const seatId = Number(playerOrSeatId);
    if (state && state.players) {
      const found = state.players.find((p) => p.seatId === seatId);
      if (found) return getDisplayPlayerName(found);
    }
    const key = fallbackColorKey || (Config.PLAYERS[seatId] ? Config.PLAYERS[seatId].colorKey : "red");
    return I18n.getPlayerColorName(settings.language, key);
  }

  function getPlayerColorDef(player) {
    return Config.getColorDef(player ? player.colorKey : "red");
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

  function renderCowrieTray(shells, shellCount) {
    if (!dom.cowrieTray) return;
    const count = shellCount === 5 ? 5 : 4;
    dom.cowrieTray.setAttribute("data-shells", String(count));

    // Dynamically ensure tray holds 4 or 5 shell slots
    while (dom.cowrieTray.children.length < count) {
      const div = document.createElement("div");
      div.className = "cb-shell";
      div.setAttribute("data-shell", String(dom.cowrieTray.children.length));
      dom.cowrieTray.appendChild(div);
    }
    while (dom.cowrieTray.children.length > count) {
      dom.cowrieTray.removeChild(dom.cowrieTray.lastChild);
    }

    const src = Array.isArray(shells) && shells.length >= count ? shells : lastShellDisplay;
    Array.prototype.forEach.call(dom.cowrieTray.children, (node, idx) => {
      const open = Boolean(src[idx]);
      node.innerHTML = renderShellSVG(open);
      node.setAttribute("data-open", open ? "1" : "0");
      node.setAttribute("aria-label", "Shell " + (idx + 1) + (open ? " open" : " closed"));
    });
  }

  function getActiveRulesForProfile(profile) {
    if (profile === "custom") {
      return Rules.sanitizeRules(Object.assign({}, settings.customRules, { profile: "custom" }));
    }
    return Rules.getPresetRules(profile);
  }

  function applyTranslations() {
    document.documentElement.lang = settings.language;
    document.title = tr("gameTitle");

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      node.textContent = tr(node.getAttribute("data-i18n"));
    });

    if (dom.quickLang) dom.quickLang.value = settings.language;
    const optLang = $("opt-lang");
    if (optLang) optLang.value = settings.language;

    document.querySelectorAll("#menu-lang-group .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-lang") === settings.language);
    });

    updateSoundAnimUI();
    updatePresetDescriptions();
    updateResumeBanner();
    renderSetupPlayersList();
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

    if ($("opt-sound")) $("opt-sound").checked = settings.soundEnabled;
    if ($("opt-anim")) $("opt-anim").checked = settings.animationsEnabled;
    if ($("opt-arrows")) $("opt-arrows").checked = settings.showPathArrows;
    if ($("opt-pass-device")) $("opt-pass-device").checked = settings.passTheDevice;
    if ($("opt-privacy-cover")) $("opt-privacy-cover").checked = settings.privacyCover;
  }

  function updatePresetDescriptions() {
    const setupDesc = $("setup-preset-desc");
    if (setupDesc) setupDesc.textContent = tr("preset_" + setupDraft.rulesProfile + "_desc");
    const settingsDesc = $("settings-preset-desc");
    if (settingsDesc) settingsDesc.textContent = tr("preset_" + settings.rulesProfile + "_desc");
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

    const r = getActiveRulesForProfile(settings.rulesProfile);
    $("rule-entry").value = r.entryRequirement;
    $("rule-shell-count").value = String(r.shellCount || 4);
    $("rule-extra-four").checked = r.extraThrowOnFour;
    $("rule-extra-eight").checked = r.extraThrowOnEight;
    $("rule-allow-consecutive").checked = r.allowConsecutiveExtraThrows !== false;
    $("rule-max-consecutive").value = String(r.maxConsecutiveExtraThrows || 0);
    $("rule-captures").checked = r.capturesEnabled;
    $("rule-extra-capture").checked = r.extraThrowOnCapture;
    $("rule-capture-mode").value = r.captureMode;
    $("rule-safe-enabled").checked = r.safeSquaresEnabled !== false;
    $("rule-outer-safe").checked = r.useOuterSafeSquares;
    $("rule-middle-safe").checked = r.useMiddleSafeSquares !== false;
    $("rule-inner-safe").checked = r.useInnerSafeSquares;
    $("rule-shared-safe").checked = r.sharedSafeSquares !== false;
    $("rule-exact-home").checked = r.exactHomeEntry;
    $("rule-extra-home").checked = r.extraThrowOnHome;
    $("rule-stacking").checked = r.allowStacking;
    $("rule-pass-through").checked = r.allowPassThrough !== false;
    $("rule-block-own-stack").checked = Boolean(r.blockByOwnStack);
    $("rule-req-capture-inner").checked = r.requireCaptureForInner;

    updatePresetDescriptions();
  }

  function renderBoardPreviews() {
    const p5 = $("preview-5x5");
    const p7 = $("preview-7x7");
    if (p5) p5.innerHTML = Renderer.renderMiniBoardPreviewSVG("5x5");
    if (p7) p7.innerHTML = Renderer.renderMiniBoardPreviewSVG("7x7");
  }

  function renderSetupPlayersList() {
    const list = $("setup-players-list");
    if (!list) return;
    const modeDef = Config.GAME_MODES[setupDraft.mode] || Config.GAME_MODES.pvc;
    const seats = modeDef.seats;
    const colorOptions = Config.COLOR_ORDER;

    list.innerHTML = seats
      .map((seatId, idx) => {
        const type = modeDef.defaultTypes[seatId] || "human";
        const colorKey = Config.COLOR_PALETTE[setupDraft.playerColors[seatId]]
          ? setupDraft.playerColors[seatId]
          : Config.PLAYERS[seatId].colorKey;
        const def = Config.getColorDef(colorKey);
        const nameVal = setupDraft.playerNames[seatId] || "";
        const typeBadge = type === "cpu" ? tr("cpuBadge") : tr("youBadge", { num: idx + 1 });
        const optionsHtml = colorOptions
          .map(
            (ck) =>
              `<option value="${ck}"${ck === colorKey ? " selected" : ""}>${escapeHtml(
                I18n.getPlayerColorName(settings.language, ck)
              )}</option>`
          )
          .join("");

        return (
          `<div class="cb-player-setup-row" data-seat="${seatId}">` +
          `<span class="cb-player-setup-dot" style="background:${def.tokenFill}"></span>` +
          `<input type="text" class="cb-name-input" maxlength="18" data-seat="${seatId}" value="${escapeHtml(nameVal)}" placeholder="${escapeHtml(tr("playerNamePlaceholder", { num: idx + 1 }))}" aria-label="${escapeHtml(tr("playerNamePlaceholder", { num: idx + 1 }))}">` +
          `<select class="cb-color-select" data-seat="${seatId}" aria-label="Color">${optionsHtml}</select>` +
          `<span class="cb-type-pill">${escapeHtml(typeBadge)}</span>` +
          `</div>`
        );
      })
      .join("");

    list.querySelectorAll(".cb-name-input").forEach((inp) => {
      inp.addEventListener("input", () => {
        const s = Number(inp.getAttribute("data-seat"));
        setupDraft.playerNames[s] = Movement.sanitizePlayerName(inp.value);
      });
    });

    list.querySelectorAll(".cb-color-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        const s = Number(sel.getAttribute("data-seat"));
        const nextColor = sel.value;
        const prevColor = setupDraft.playerColors[s];
        // Swap color with any other seat already using nextColor so every player has a unique color
        seats.forEach((other) => {
          if (other !== s && setupDraft.playerColors[other] === nextColor) {
            setupDraft.playerColors[other] = prevColor;
          }
        });
        setupDraft.playerColors[s] = nextColor;
        renderSetupPlayersList();
      });
    });
  }

  function updateSetupUI() {
    document.querySelectorAll("#setup-board-picker .cb-board-option").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-variant") === setupDraft.boardVariant);
    });
    document.querySelectorAll("#setup-mode-grid .cb-choice-card").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-mode") === setupDraft.mode);
    });
    const modeDef = Config.GAME_MODES[setupDraft.mode] || Config.GAME_MODES.pvc;
    setupDraft.playerCount = modeDef.playerCount;

    const hasCpu = setupDraft.mode === "pvc" || setupDraft.mode === "pvpvc3" || setupDraft.mode === "cvc";
    const diffGroup = $("setup-diff-group");
    if (diffGroup) diffGroup.hidden = !hasCpu;
    document.querySelectorAll("#setup-diff-btns .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-diff") === setupDraft.aiDifficulty);
    });
    document.querySelectorAll("#setup-profile-btns .cb-seg-btn").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.getAttribute("data-profile") === setupDraft.rulesProfile);
    });

    const humanCount = modeDef.seats.filter((s) => (modeDef.defaultTypes[s] || "human") === "human").length;
    const passGroup = $("setup-pass-group");
    if (passGroup) passGroup.hidden = humanCount < 2;
    $("setup-pass-device").checked = setupDraft.passTheDevice;
    $("setup-privacy-cover").checked = setupDraft.privacyCover;
    $("setup-privacy-row").hidden = !setupDraft.passTheDevice;

    updatePresetDescriptions();
    renderSetupPlayersList();
  }

  function updateResumeBanner() {
    const saved = Storage.loadGame();
    if (!dom.resumeBox) return;
    if (saved && saved.state.winnerSeatId === null) {
      dom.resumeBox.hidden = false;
      if (dom.resumeSummary) {
        dom.resumeSummary.textContent = tr("savedSummary", {
          board: (saved.state.boardVariant || "5x5").replace("x", "×"),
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
    if (root.GPG && root.GPG.a11y) root.GPG.a11y.trapFocus(modal);
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    if (root.GPG && root.GPG.a11y) root.GPG.a11y.releaseFocus();
  }

  function closeAllModals() {
    [
      dom.menuModal, dom.setupModal, dom.settingsModal, dom.rulesModal,
      dom.statsModal, dom.passModal, dom.pauseModal, dom.confirmModal, dom.winModal
    ].forEach((m) => {
      if (m) m.hidden = true;
    });
    if (dom.boardCard) dom.boardCard.classList.remove("is-privacy-hidden");
    if (root.GPG && root.GPG.a11y) root.GPG.a11y.releaseFocus();
  }

  function requestConfirm(title, body, onConfirm) {
    $("confirm-title").textContent = title;
    $("confirm-body").textContent = body;
    confirmAction = onConfirm;
    openModal(dom.confirmModal);
  }

  function renderAll() {
    if (!state) {
      const preview = Movement.createGameState({
        boardVariant: settings.lastBoardVariant || "5x5",
        mode: "pvp4"
      });
      if (dom.boardBadge) dom.boardBadge.textContent = (preview.boardVariant || "5x5").replace("x", "×");
      Renderer.renderBoard(dom.boardSvg, preview, {
        showPathArrows: settings.showPathArrows,
        playerLabels: {
          0: I18n.getPlayerColorName(settings.language, "red"),
          1: I18n.getPlayerColorName(settings.language, "green"),
          2: I18n.getPlayerColorName(settings.language, "yellow"),
          3: I18n.getPlayerColorName(settings.language, "blue")
        }
      });
      renderCowrieTray(lastShellDisplay, 4);
      return;
    }

    const variant = state.boardVariant || "5x5";
    const shellCount = Cowrie.getShellCount(state.rules);
    const active = Movement.getCurrentPlayer(state);
    const activeDef = getPlayerColorDef(active);

    if (dom.boardBadge) dom.boardBadge.textContent = variant.replace("x", "×");

    const interactiveMoves =
      active.type === "human" && state.phase === "AWAITING_MOVE" && !tm.isPaused()
        ? currentLegalMoves
        : [];

    const playerLabels = {};
    state.players.forEach((p) => {
      playerLabels[p.seatId] = getDisplayPlayerName(p);
    });

    Renderer.renderBoard(dom.boardSvg, state, {
      legalMoves: interactiveMoves,
      hoveredMove,
      showPathArrows: settings.showPathArrows,
      playerLabels,
      getTokenAria: (seatId, tIdx, move) => {
        const name = getDisplayPlayerName(seatId) + " #" + (tIdx + 1);
        if (!move) return name;
        if (move.isEntry) return name + " — " + tr("entryTag");
        if (move.reachesHome) return name + " — " + tr("finishTag");
        return name + " +" + move.rollValue;
      },
      onTokenClick: (seatId, tokenIndex) => handleTokenClick(seatId, tokenIndex),
      onTokenHover: (move) => {
        hoveredMove = move;
        Renderer.updateHoverPreview(dom.boardSvg, move, variant, state);
      }
    });

    if (dom.turnDot) dom.turnDot.style.background = activeDef.tokenFill;
    if (dom.turnPlayer) dom.turnPlayer.textContent = tr("currentTurn", { player: getDisplayPlayerName(active) });
    if (dom.turnNum) dom.turnNum.textContent = tr("turnLabel", { num: state.turnNumber });

    if (state.pendingRoll) {
      lastShellDisplay = state.pendingRoll.shells.slice();
      renderCowrieTray(state.pendingRoll.shells, shellCount);
      if (dom.rollValue) dom.rollValue.textContent = String(state.pendingRoll.value);
      if (dom.rollOpen) dom.rollOpen.textContent = tr("openShells", { count: state.pendingRoll.openCount });
    } else {
      renderCowrieTray(lastShellDisplay, shellCount);
      if (dom.rollValue) dom.rollValue.textContent = "—";
      if (dom.rollOpen) dom.rollOpen.textContent = tr("noThrowYet");
    }

    if (dom.extraBadge) dom.extraBadge.hidden = state.extraThrowsRemaining <= 0;

    if (dom.throwBtn) {
      dom.throwBtn.disabled = !(active.type === "human" && tm.canThrow(state));
    }

    renderPlayerCards();
  }

  function renderPlayerCards() {
    if (!dom.playerCards || !state) return;
    const variant = state.boardVariant || "5x5";
    const active = Movement.getCurrentPlayer(state);
    let html = "";
    state.players.forEach((p, idx) => {
      const def = getPlayerColorDef(p);
      const counts = Movement.getPlayerCounts(p, variant);
      const isAct = active && active.seatId === p.seatId && state.winnerSeatId === null;
      const badge = p.type === "cpu" ? tr("cpuBadge") : tr("youBadge", { num: idx + 1 });
      html +=
        '<div class="cb-player-card' + (isAct ? " is-active" : "") + '" style="' +
        (isAct ? "border-color:" + def.primary + ";" : "") + '">' +
        '<div class="cb-player-head">' +
        '<div class="cb-player-ident">' +
        '<span class="cb-player-swatch" style="background:' + def.tokenFill + '"></span>' +
        '<span>' + escapeHtml(getDisplayPlayerName(p)) + '</span>' +
        '</div>' +
        '<span class="cb-player-tag">' + escapeHtml(badge) + '</span>' +
        '</div>' +
        '<div class="cb-player-metrics">' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("yardLabel")) + '</span><strong>' + counts.yard + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("boardLabel")) + '</span><strong>' + counts.board + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("homeLabel")) + '</span><strong>' + counts.home + '</strong></div>' +
        '<div class="cb-metric"><span>' + escapeHtml(tr("capturesLabel")) + '</span><strong>' + p.captures + '</strong></div>' +
        '</div></div>';
    });
    dom.playerCards.innerHTML = html;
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

  function shouldShowPassDevice(previousSeatId, nextPlayer) {
    if (!state || !state.passTheDevice || !nextPlayer) return false;
    if (nextPlayer.type !== "human") return false;
    if (nextPlayer.seatId === previousSeatId) return false;
    const humanCount = state.players.filter((p) => p.type === "human").length;
    return humanCount >= 2;
  }

  function showPassDeviceOverlay(nextPlayer) {
    const def = getPlayerColorDef(nextPlayer);
    $("pass-color-orb").style.background = def.tokenFill;
    $("pass-device-title").textContent = tr("passDeviceTitle", { player: getDisplayPlayerName(nextPlayer) });
    if (dom.boardCard && state.privacyCover) {
      dom.boardCard.classList.add("is-privacy-hidden");
    }
    tm.pause(state);
    openModal(dom.passModal);
  }

  function startNewGame(opts) {
    const gen = tm.bumpGeneration();
    const boardVariant = BoardData.isValidVariant(opts.boardVariant) ? opts.boardVariant : (settings.lastBoardVariant || "5x5");
    const mode = Config.GAME_MODES[opts.mode] ? opts.mode : settings.lastMode;
    const modeDef = Config.GAME_MODES[mode];
    const aiDifficulty = opts.aiDifficulty || settings.aiDifficulty;
    const rulesProfile = Config.RULE_PROFILES.includes(opts.rulesProfile) ? opts.rulesProfile : settings.rulesProfile;
    const passTheDevice = opts.passTheDevice !== undefined ? Boolean(opts.passTheDevice) : settings.passTheDevice;
    const privacyCover = opts.privacyCover !== undefined ? Boolean(opts.privacyCover) : settings.privacyCover;

    settings.lastBoardVariant = boardVariant;
    settings.lastMode = mode;
    settings.lastPlayerCount = modeDef.playerCount;
    settings.aiDifficulty = aiDifficulty;
    settings.rulesProfile = rulesProfile;
    settings.passTheDevice = passTheDevice;
    settings.privacyCover = privacyCover;
    if (opts.playerNames) settings.playerNames = Object.assign({}, opts.playerNames);
    if (opts.playerColors) settings.playerColors = Object.assign({}, opts.playerColors);
    Storage.saveSettings(settings);

    const rules = getActiveRulesForProfile(rulesProfile);
    const playerTypes = {};
    modeDef.seats.forEach((s) => { playerTypes[s] = modeDef.defaultTypes[s] || "human"; });

    state = Movement.createGameState({
      boardVariant,
      mode,
      playerTypes,
      playerNames: settings.playerNames,
      playerColors: settings.playerColors,
      aiDifficulty,
      rules,
      passTheDevice,
      privacyCover
    });

    currentLegalMoves = [];
    hoveredMove = null;
    lastShellDisplay = new Array(Cowrie.getShellCount(rules)).fill(0);
    lastShellDisplay[0] = 1;
    matchTimerStart = Date.now();

    if (root.GPG && root.GPG.recordRecentGame) {
      root.GPG.recordRecentGame(Config.GAME_ID);
    }

    closeAllModals();
    dom.menuCloseBtn.hidden = false;
    persistElapsedAndSave();
    renderAll();

    const active = Movement.getCurrentPlayer(state);
    setStatus(tr("currentTurn", { player: getDisplayPlayerName(active) }));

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
    if (state.pendingRoll) setStatus(tr("chooseToken", { value: state.pendingRoll.value }));
    else setStatus(tr("currentTurn", { player: getDisplayPlayerName(active) }));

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

    await wait(460);
    if (!tm.isCurrentGeneration(gen) || tm.isPaused()) {
      if (dom.cowrieTray) dom.cowrieTray.classList.remove("is-throwing");
      if (dom.throwLabel) dom.throwLabel.textContent = tr("throwBtn");
      return;
    }

    if (dom.cowrieTray) {
      dom.cowrieTray.classList.remove("is-throwing");
      if (settings.animationsEnabled) dom.cowrieTray.classList.add("is-landing");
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

    if (result.roll.grantsExtraThrow) {
      showToast("★ " + result.roll.value + "! " + tr("throwAgain"), 1700);
    }

    persistElapsedAndSave();
    renderAll();

    if (result.autoAction === "auto_pass") {
      const nextP = Movement.getCurrentPlayer(state);
      const msg = tr("autoPassed", { value: result.roll.value, next: getDisplayPlayerName(nextP) });
      setStatus(msg);
      showToast(msg, 2000);
      await wait(780);
      if (!tm.isCurrentGeneration(gen)) return;
      tm.unlock();
      renderAll();
      if (shouldShowPassDevice(result.previousSeatId, nextP)) {
        showPassDeviceOverlay(nextP);
      } else if (nextP.type === "cpu") {
        scheduleCpuTurn(gen);
      }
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

    tm.unlock();
    const activeNow = Movement.getCurrentPlayer(state);
    if (activeNow.type === "human") {
      setStatus(tr("chooseToken", { value: result.roll.value }));
      renderAll();
    } else {
      await wait(380);
      if (!tm.isCurrentGeneration(gen) || tm.isPaused()) return;
      const aiMove = AI.chooseMove(state, activeNow.seatId, result.roll.value, state.aiDifficulty);
      if (aiMove) await executeMoveWithFeedback(aiMove.seatId, aiMove.tokenIndex, gen);
    }
  }

  async function handleTokenClick(seatId, tokenIndex) {
    if (!state || !tm.canSelectToken(state, seatId)) return;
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

    const actorName = getDisplayPlayerName(seatId);
    const variant = state.boardVariant || "5x5";
    const res = Movement.executeMove(state, tokenIndex);
    if (!res.ok) {
      tm.unlock();
      Sound.playInvalid();
      return;
    }

    state = res.state;
    currentLegalMoves = [];

    if (res.captures && res.captures.length > 0) {
      Sound.playCapture();
      if (settings.animationsEnabled) {
        Renderer.spawnBurstEffect(dom.boardSvg, res.move.toCoord, "#e11d48", variant);
      }
      const victimName = getDisplayPlayerName(res.captures[0].seatId);
      const msg = res.captures.length > 1
        ? tr("capturedMultiMsg", { attacker: actorName, victim: victimName, count: res.captures.length })
        : tr("capturedMsg", { attacker: actorName, victim: victimName });
      setStatus(msg);
      showToast(msg, 2400);
    } else if (res.move.reachesHome) {
      Sound.playHome();
      if (settings.animationsEnabled) {
        Renderer.spawnBurstEffect(dom.boardSvg, res.move.toCoord, "#f2b705", variant);
      }
      const msg = tr("reachedHome", { player: actorName });
      setStatus(msg);
      showToast(msg, 2200);
    } else if (res.move.isEntry) {
      Sound.playTokenEnter();
      setStatus(tr("enteredBoard", { player: actorName }));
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

    if (res.winnerSeatId !== null) {
      const durationMs = state.elapsedMs;
      Storage.recordGameCompleted(state, durationMs, (pl) => getDisplayPlayerName(pl));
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
      setStatus(tr("currentTurn", { player: getDisplayPlayerName(nextP) }));
    }
    renderAll();

    if (res.turnChanged && shouldShowPassDevice(res.previousSeatId, nextP)) {
      showPassDeviceOverlay(nextP);
    } else if (nextP.type === "cpu") {
      scheduleCpuTurn(gen);
    }
  }

  function scheduleCpuTurn(gen) {
    if (!state || state.winnerSeatId !== null) return;
    const active = Movement.getCurrentPlayer(state);
    if (!active || active.type !== "cpu") return;
    setStatus(tr("cpuThinking", { player: getDisplayPlayerName(active) }));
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

    $("stats-grid").innerHTML = [
      [tr("stat_gamesPlayed"), stats.gamesPlayed],
      [tr("stat_gamesWon"), stats.gamesWon],
      [tr("stat_winRate"), winRate],
      [tr("stat_totalCaptures"), stats.totalCaptures],
      [tr("stat_totalThrows"), stats.totalThrows],
      [tr("stat_completedTokens"), stats.completedTokens],
      [tr("stat_avgDuration"), avgDur]
    ]
      .map(([l, v]) => `<div class="cb-stat-tile"><span>${escapeHtml(l)}</span><strong>${escapeHtml(v)}</strong></div>`)
      .join("");

    const wrap = $("per-player-stats-wrap");
    const table = $("per-player-stats-table");
    const names = Object.keys(stats.byPlayer || {});
    if (names.length === 0) {
      wrap.hidden = true;
    } else {
      wrap.hidden = false;
      const rows = names
        .map((n) => {
          const r = stats.byPlayer[n];
          return `<tr><td><strong>${escapeHtml(n)}</strong></td><td>${r.gamesPlayed}</td><td>${r.gamesWon}</td><td>${r.captures}</td><td>${r.completedTokens}</td><td>${r.throws}</td></tr>`;
        })
        .join("");
      table.innerHTML =
        `<thead><tr><th>${escapeHtml(tr("playerCol"))}</th><th>G</th><th>W</th><th>${escapeHtml(tr("capturesLabel"))}</th><th>${escapeHtml(tr("homeLabel"))}</th><th>${escapeHtml(tr("totalThrows"))}</th></tr></thead><tbody>${rows}</tbody>`;
    }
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
    const winner = Movement.getPlayerBySeat(state, winnerSeatId);
    const winnerName = getDisplayPlayerName(winner);
    const winnerDef = getPlayerColorDef(winner);
    $("win-title").textContent = tr("winnerTitle", { player: winnerName });
    $("win-title").style.color = winnerDef.dark;
    $("win-stats").innerHTML = [
      [tr("matchDuration"), formatDuration(durationMs)],
      [tr("totalThrows"), state.totalThrows],
      [tr("totalCaptures"), state.totalCaptures],
      [tr("turnsPlayed"), state.turnNumber]
    ]
      .map(([k, v]) => `<div class="cb-stat-tile"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`)
      .join("");

    const standings = Movement.getStandings(state);
    $("win-rankings-table").innerHTML =
      `<thead><tr><th>${escapeHtml(tr("rankCol"))}</th><th>${escapeHtml(tr("playerCol"))}</th><th>${escapeHtml(tr("homeLabel"))}</th><th>${escapeHtml(tr("capturesLabel"))}</th><th>${escapeHtml(tr("totalThrows"))}</th></tr></thead>` +
      `<tbody>` +
      standings
        .map((s, i) => {
          const def = Config.getColorDef(s.colorKey);
          const pName = s.name && s.name.trim() ? s.name.trim() : I18n.getPlayerColorName(settings.language, s.colorKey);
          return `<tr><td><strong>#${i + 1}</strong></td><td><span class="cb-player-swatch" style="display:inline-block;width:11px;height:11px;vertical-align:middle;margin-right:5px;background:${def.tokenFill}"></span>${escapeHtml(pName)}</td><td>${s.home}/4</td><td>${s.captures}</td><td>${s.throws}</td></tr>`;
        })
        .join("") +
      `</tbody>`;

    spawnConfetti();
    openModal(dom.winModal);
  }

  function setLanguage(lang) {
    if (!Config.LANGUAGES.includes(lang)) return;
    settings.language = lang;
    Storage.saveSettings(settings);
    applyTranslations();
  }

  function saveCustomFromForm() {
    settings.rulesProfile = "custom";
    setupDraft.rulesProfile = "custom";
    const shellCount = Number($("rule-shell-count").value) === 5 ? 5 : 4;
    settings.customRules = Rules.sanitizeRules({
      profile: "custom",
      entryRequirement: $("rule-entry").value,
      shellCount,
      shellScores: shellCount === 5 ? Object.assign({}, Config.DEFAULT_SHELL_SCORES_5) : Object.assign({}, Config.DEFAULT_SHELL_SCORES_4),
      extraThrowOnFour: $("rule-extra-four").checked,
      extraThrowOnEight: $("rule-extra-eight").checked,
      allowConsecutiveExtraThrows: $("rule-allow-consecutive").checked,
      maxConsecutiveExtraThrows: Number($("rule-max-consecutive").value) || 0,
      capturesEnabled: $("rule-captures").checked,
      extraThrowOnCapture: $("rule-extra-capture").checked,
      captureMode: $("rule-capture-mode").value,
      safeSquaresEnabled: $("rule-safe-enabled").checked,
      useOuterSafeSquares: $("rule-outer-safe").checked,
      useMiddleSafeSquares: $("rule-middle-safe").checked,
      useInnerSafeSquares: $("rule-inner-safe").checked,
      sharedSafeSquares: $("rule-shared-safe").checked,
      exactHomeEntry: $("rule-exact-home").checked,
      extraThrowOnHome: $("rule-extra-home").checked,
      allowStacking: $("rule-stacking").checked,
      allowPassThrough: $("rule-pass-through").checked,
      blockByOwnStack: $("rule-block-own-stack").checked,
      requireCaptureForInner: $("rule-req-capture-inner").checked
    });
    Storage.saveSettings(settings);
    syncCustomRulesUI();
  }

  function bindEvents() {
    dom.throwBtn.addEventListener("click", () => handleThrow());

    document.addEventListener("keydown", (e) => {
      const anyModalOpen = [
        dom.menuModal, dom.setupModal, dom.settingsModal, dom.rulesModal,
        dom.statsModal, dom.passModal, dom.pauseModal, dom.confirmModal, dom.winModal
      ].some((m) => m && !m.hidden);
      if (anyModalOpen) return;

      if ((e.key === " " || e.key === "Enter") && state && tm.canThrow(state)) {
        const active = Movement.getCurrentPlayer(state);
        if (active && active.type === "human" && document.activeElement === document.body) {
          e.preventDefault();
          handleThrow();
        }
      }
      if ((e.key === "p" || e.key === "P") && state && state.winnerSeatId === null) {
        tm.pause(state);
        openModal(dom.pauseModal);
      }
    });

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
          boardVariant: state.boardVariant,
          mode: state.mode,
          aiDifficulty: state.aiDifficulty,
          rulesProfile: state.rules.profile,
          passTheDevice: state.passTheDevice,
          privacyCover: state.privacyCover,
          playerNames: settings.playerNames,
          playerColors: settings.playerColors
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
          boardVariant: settings.lastBoardVariant || "5x5",
          mode: settings.lastMode || "pvc",
          playerCount: settings.lastPlayerCount || 2,
          aiDifficulty: settings.aiDifficulty || "medium",
          rulesProfile: settings.rulesProfile || "classic",
          passTheDevice: Boolean(settings.passTheDevice),
          privacyCover: settings.privacyCover !== false,
          playerNames: Object.assign({}, settings.playerNames),
          playerColors: Object.assign({}, settings.playerColors)
        };
        renderBoardPreviews();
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
    $("btn-setup-customize").addEventListener("click", () => {
      syncCustomRulesUI();
      openModal(dom.settingsModal);
    });
    document.querySelectorAll("#setup-board-picker .cb-board-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.boardVariant = btn.getAttribute("data-variant");
        updateSetupUI();
      });
    });
    document.querySelectorAll("#setup-mode-grid .cb-choice-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupDraft.mode = btn.getAttribute("data-mode");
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
        syncCustomRulesUI();
      });
    });
    $("setup-pass-device").addEventListener("change", (e) => {
      setupDraft.passTheDevice = e.target.checked;
      $("setup-privacy-row").hidden = !setupDraft.passTheDevice;
    });
    $("setup-privacy-cover").addEventListener("change", (e) => {
      setupDraft.privacyCover = e.target.checked;
    });
    $("btn-start-match").addEventListener("click", () => startNewGame(setupDraft));

    // Pass the Device Continue
    $("btn-pass-continue").addEventListener("click", () => {
      closeModal(dom.passModal);
      if (dom.boardCard) dom.boardCard.classList.remove("is-privacy-hidden");
      tm.resume();
      matchTimerStart = Date.now();
      renderAll();
    });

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
    $("opt-pass-device").addEventListener("change", (e) => {
      settings.passTheDevice = e.target.checked;
      setupDraft.passTheDevice = settings.passTheDevice;
      if (state) state.passTheDevice = settings.passTheDevice;
      Storage.saveSettings(settings);
    });
    $("opt-privacy-cover").addEventListener("change", (e) => {
      settings.privacyCover = e.target.checked;
      setupDraft.privacyCover = settings.privacyCover;
      if (state) state.privacyCover = settings.privacyCover;
      Storage.saveSettings(settings);
    });

    document.querySelectorAll("#settings-profile-btns .cb-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.rulesProfile = btn.getAttribute("data-profile");
        setupDraft.rulesProfile = settings.rulesProfile;
        Storage.saveSettings(settings);
        syncCustomRulesUI();
      });
    });

    $("btn-reset-rules").addEventListener("click", () => {
      settings.rulesProfile = "classic";
      setupDraft.rulesProfile = "classic";
      settings.customRules = Rules.sanitizeRules(Object.assign({}, Config.CLASSIC_RULES, { profile: "custom" }));
      Storage.saveSettings(settings);
      syncCustomRulesUI();
      showToast(tr("defaultsRestored"), 1800);
    });

    [
      "rule-entry", "rule-shell-count", "rule-extra-four", "rule-extra-eight",
      "rule-allow-consecutive", "rule-max-consecutive", "rule-captures",
      "rule-extra-capture", "rule-capture-mode", "rule-safe-enabled",
      "rule-outer-safe", "rule-middle-safe", "rule-inner-safe", "rule-shared-safe",
      "rule-exact-home", "rule-extra-home", "rule-stacking", "rule-pass-through",
      "rule-block-own-stack", "rule-req-capture-inner"
    ].forEach((id) => {
      const node = $(id);
      if (node) node.addEventListener("change", saveCustomFromForm);
    });

    // Rules, Stats, Pause, Confirm, Winner modals
    $("rules-close-btn").addEventListener("click", () => closeModal(dom.rulesModal));
    $("rules-ok-btn").addEventListener("click", () => closeModal(dom.rulesModal));
    $("stats-close-btn").addEventListener("click", () => closeModal(dom.statsModal));
    $("stats-ok-btn").addEventListener("click", () => closeModal(dom.statsModal));
    $("btn-reset-stats").addEventListener("click", () => {
      Storage.resetStats();
      renderStatsModal();
      showToast(tr("statsResetDone"), 1800);
    });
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
          boardVariant: state.boardVariant,
          mode: state.mode,
          aiDifficulty: state.aiDifficulty,
          rulesProfile: state.rules.profile,
          passTheDevice: state.passTheDevice,
          privacyCover: state.privacyCover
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
    $("btn-win-again").addEventListener("click", () => {
      closeModal(dom.winModal);
      startNewGame({
        boardVariant: state ? state.boardVariant : settings.lastBoardVariant,
        mode: state ? state.mode : settings.lastMode,
        aiDifficulty: state ? state.aiDifficulty : settings.aiDifficulty,
        rulesProfile: state ? state.rules.profile : settings.rulesProfile,
        passTheDevice: state ? state.passTheDevice : settings.passTheDevice,
        privacyCover: state ? state.privacyCover : settings.privacyCover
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
    renderBoardPreviews();
    applyTranslations();
    syncCustomRulesUI();
    updateSetupUI();
    updateResumeBanner();
    renderAll();
    registerSW();
  }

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
          setStatus(tr("autoPassed", { value: res.roll.value, next: getDisplayPlayerName(nextP) }));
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
