/* ============================================================================
   Mendikot — Main UI Controller & Rendering Loop
   Connects DOM, animations, drag-and-drop, touch/keyboard controls, modals,
   confetti celebrations, fair AI scheduling, and offline SW registration.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.MendikotConfig;
  const Rules = root.MendikotRules;
  const AI = root.MendikotAI;
  const Engine = root.MendikotEngine;
  const Storage = root.MendikotStorage;
  const Audio = root.MendikotAudio;

  // --------------------------------------------------------------------------
  // State
  // --------------------------------------------------------------------------
  let settings = Storage.loadSettings();
  let state = null;
  let roundNumber = 1;
  let dealerSeat = 3; // Seat 0 (South) leads round 1
  let selectedCardId = null;
  let activeHintCardId = null;
  let dealAnimating = false;
  let scheduledTimers = [];
  let toastTimer = null;
  let bannerTimer = null;
  let confettiRaf = null;
  let isPointerTouch = false;
  let activeModalId = null;
  let modalReturnId = null;

  // Drag state
  let dragState = null;

  // --------------------------------------------------------------------------
  // Element Shortcuts
  // --------------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const el = {
    app: $("mk-app"),
    sr: $("sr-announcer"),
    confetti: $("confetti-canvas"),
    headerModeTag: $("header-mode-tag"),
    tensIconsA: $("tens-icons-a"),
    tensIconsB: $("tens-icons-b"),
    tricksA: $("tricks-count-a"),
    tricksB: $("tricks-count-b"),
    trumpVal: $("trump-val"),
    btnSound: $("btn-sound"),
    soundIcon: $("sound-icon"),
    btnHelp: $("btn-help"),
    btnStats: $("btn-stats"),
    btnRestart: $("btn-restart"),
    btnSettings: $("btn-settings"),
    roundLabel: $("round-label"),
    trickNumLabel: $("trick-num-label"),
    rulesetLabel: $("ruleset-label"),
    feltRing: $("drop-zone"),
    leadBadge: $("lead-badge"),
    leadSuitSymbol: $("lead-suit-symbol"),
    btnRevealTrump: $("btn-reveal-trump"),
    eventBanner: $("event-banner"),
    statusText: $("status-text"),
    hintBar: $("hint-bar"),
    hintText: $("hint-text"),
    toast: $("toast"),
    btnPlaySelected: $("btn-play-selected"),
    btnHint: $("btn-hint"),
    btnSort: $("btn-sort"),
    btnMenu: $("btn-menu"),
    handWrap: $("hand-wrap"),
    hand: $("player-hand"),

    // Modals
    setupModal: $("setup-modal"),
    passModal: $("pass-modal"),
    trumpModal: $("trump-modal"),
    resultModal: $("result-modal"),
    settingsModal: $("settings-modal"),
    helpModal: $("help-modal"),
    statsModal: $("stats-modal"),

    // Setup controls
    setupDiffGroup: $("setup-diff-group"),
    setupLocalGroup: $("setup-local-group"),
    setupPairWrap: $("setup-pair-wrap"),
    setupPairMode: $("setup-pair-mode"),
    setupRuleset: $("setup-ruleset"),
    setupRulesetDesc: $("setup-ruleset-desc"),
    setupFixedTrumpGroup: $("setup-fixed-trump-group"),
    setupFixedTrump: $("setup-fixed-trump"),
    btnStartGame: $("btn-start-game"),
    setupHelpBtn: $("setup-help-btn"),

    // Pass curtain
    passTeamBadge: $("pass-team-badge"),
    passDesc: $("pass-desc"),
    btnPassReady: $("btn-pass-ready"),

    // Trump modal
    suitPicker: $("suit-picker"),

    // Result modal
    resultTrophy: $("result-trophy"),
    resultKicker: $("result-kicker"),
    resultTitle: $("result-title"),
    resultDetail: $("result-detail"),
    resBoxA: $("res-box-a"),
    resBoxB: $("res-box-b"),
    resPlayersA: $("res-players-a"),
    resPlayersB: $("res-players-b"),
    resTensA: $("res-tens-a"),
    resTensB: $("res-tens-b"),
    resTensCardsA: $("res-tens-cards-a"),
    resTensCardsB: $("res-tens-cards-b"),
    resTricksA: $("res-tricks-a"),
    resTricksB: $("res-tricks-b"),
    resScoreRowA: $("res-score-row-a"),
    resScoreRowB: $("res-score-row-b"),
    resScoreA: $("res-score-a"),
    resScoreB: $("res-score-b"),
    resultPracticeNote: $("result-practice-note"),
    btnResultMenu: $("btn-result-menu"),
    btnPlayAgain: $("btn-play-again"),

    // Settings modal
    setDiff: $("set-diff"),
    setRuleset: $("set-ruleset"),
    setWinmode: $("set-winmode"),
    setSort: $("set-sort"),
    setSpeed: $("set-speed"),
    setSound: $("set-sound"),
    setMusic: $("set-music"),
    setAnim: $("set-anim"),
    setHints: $("set-hints"),
    setValid: $("set-valid"),
    setEnd4: $("set-end4"),
    btnSaveSettings: $("btn-save-settings"),

    // Help modal
    helpActiveRuleset: $("help-active-ruleset"),
    helpActiveRulesetDesc: $("help-active-ruleset-desc"),

    // Stats modal
    stPlayed: $("st-played"),
    stWinsA: $("st-wins-a"),
    stWinsB: $("st-wins-b"),
    stMendiA: $("st-mendi-a"),
    stStreak: $("st-streak"),
    stTensA: $("st-tens-a"),
    historyList: $("history-list"),
    btnClearStats: $("btn-clear-stats")
  };

  // --------------------------------------------------------------------------
  // Helpers
  // --------------------------------------------------------------------------
  function clearTimers() {
    while (scheduledTimers.length) {
      clearTimeout(scheduledTimers.pop());
    }
  }

  function schedule(fn, delayMs) {
    const id = setTimeout(() => {
      scheduledTimers = scheduledTimers.filter((t) => t !== id);
      fn();
    }, delayMs);
    scheduledTimers.push(id);
    return id;
  }

  function announce(msg) {
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.announce(el.sr, msg);
    }
  }

  function speedCfg() {
    return Config.SPEED_PRESETS[settings.animSpeed] || Config.SPEED_PRESETS.normal;
  }

  function animsOn() {
    if (!settings.animationsEnabled) return false;
    if (root.GPG && root.GPG.a11y && root.GPG.a11y.prefersReducedMotion()) return false;
    return true;
  }

  function applyAudioAndAnimPrefs(fromGesture) {
    Audio.setSoundEnabled(settings.soundEnabled, Boolean(fromGesture));
    Audio.setMusicEnabled(settings.musicEnabled, Boolean(fromGesture));
    document.body.classList.toggle("no-anim", !animsOn());
    el.btnSound.setAttribute("aria-pressed", settings.soundEnabled ? "true" : "false");
    el.btnSound.setAttribute("aria-label", settings.soundEnabled ? "Mute sound" : "Turn sound on");
    el.soundIcon.innerHTML = settings.soundEnabled ? "&#128266;" : "&#128263;";
  }

  function showToast(msg) {
    if (!el.toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    el.toast.textContent = msg;
    el.toast.hidden = false;
    announce(msg);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2400);
  }

  function showBanner(msg, tone, durationMs) {
    if (!el.eventBanner) return;
    if (bannerTimer) clearTimeout(bannerTimer);
    el.eventBanner.textContent = msg;
    el.eventBanner.className = "mk-event-banner" + (tone ? ` ${tone}` : "");
    el.eventBanner.hidden = false;
    if (durationMs > 0) {
      bannerTimer = setTimeout(() => {
        el.eventBanner.hidden = true;
      }, durationMs);
    }
  }

  function hideBanner() {
    if (bannerTimer) clearTimeout(bannerTimer);
    el.eventBanner.hidden = true;
  }

  function openModal(modalEl, returnToId) {
    if (returnToId !== undefined) modalReturnId = returnToId;
    closeAllModals(true);
    if (!modalEl) return;
    modalEl.hidden = false;
    activeModalId = modalEl.id;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.trapFocus(modalEl, {
        onEscape: () => {
          if (modalEl.id === "settings-modal" || modalEl.id === "help-modal" || modalEl.id === "stats-modal") {
            closeModal(modalEl);
          }
        }
      });
    }
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.hidden = true;
    const wasActive = activeModalId === modalEl.id;
    if (wasActive) activeModalId = null;
    if (root.GPG && root.GPG.a11y) {
      root.GPG.a11y.releaseFocus();
    }
    if (wasActive && modalReturnId) {
      const targetId = modalReturnId;
      modalReturnId = null;
      const target = $(targetId);
      if (target) openModal(target);
    }
  }

  function closeAllModals(keepTrap) {
    [
      el.setupModal,
      el.passModal,
      el.trumpModal,
      el.resultModal,
      el.settingsModal,
      el.helpModal,
      el.statsModal
    ].forEach((m) => {
      if (m) m.hidden = true;
    });
    activeModalId = null;
    if (!keepTrap && root.GPG && root.GPG.a11y) {
      root.GPG.a11y.releaseFocus();
    }
  }

  // --------------------------------------------------------------------------
  // Responsive Card Sizing & Hand Fan Overlap Calculator
  // Guarantees ALL 13 cards fit cleanly inside any desktop/mobile viewport!
  // --------------------------------------------------------------------------
  function computeCardMetrics(handCount) {
    const vw = (root.GPG && root.GPG.viewport ? root.GPG.viewport.getWidth() : root.innerWidth) || 1024;
    const vh = (root.GPG && root.GPG.viewport ? root.GPG.viewport.getHeight() : root.innerHeight) || 768;
    const isShort = vh <= 480;
    const isNarrow = vw <= 560;

    let cardW = 72;
    let cardH = 102;
    let trickW = 66;
    let trickH = 92;

    if (isShort) {
      cardW = Math.max(46, Math.min(54, Math.floor(vh * 0.135)));
      cardH = Math.round(cardW * 1.38);
      trickW = Math.max(44, Math.min(52, Math.floor(vh * 0.13)));
      trickH = Math.round(trickW * 1.38);
    } else if (isNarrow) {
      cardW = Math.max(46, Math.min(56, Math.floor((vw - 36) / 6.4)));
      cardH = Math.round(cardW * 1.4);
      trickW = Math.max(44, Math.min(54, Math.floor((vw - 148) / 3.4)));
      trickH = Math.round(trickW * 1.4);
    } else if (vw <= 820) {
      cardW = 64;
      cardH = 90;
      trickW = 58;
      trickH = 82;
    }

    const isTwoRow = isNarrow && (handCount || 0) > 7;
    if (el.hand) {
      el.hand.classList.toggle("two-row", isTwoRow);
    }

    const wrapWidth = el.handWrap ? Math.max(240, el.handWrap.clientWidth - 16) : Math.max(280, vw - 44);
    const n = Math.max(1, handCount || 13);
    let overlap = 0;

    if (isTwoRow) {
      const perRow = Math.ceil(n / 2);
      const gap = 3;
      cardW = Math.max(40, Math.min(54, Math.floor((wrapWidth - gap * (perRow - 1)) / perRow)));
      cardH = Math.round(cardW * 1.38);
      overlap = 0;
    } else if (n > 1) {
      const idealStep = Math.floor((wrapWidth - cardW) / (n - 1));
      const desiredStep = Math.min(cardW + 6, Math.max(16, idealStep));
      overlap = desiredStep - cardW;
    }

    document.documentElement.style.setProperty("--card-w", cardW + "px");
    document.documentElement.style.setProperty("--card-h", cardH + "px");
    document.documentElement.style.setProperty("--trick-card-w", trickW + "px");
    document.documentElement.style.setProperty("--trick-card-h", trickH + "px");
    document.documentElement.style.setProperty("--hand-overlap", overlap + "px");
  }

  // --------------------------------------------------------------------------
  // Card DOM Builder
  // --------------------------------------------------------------------------
  function createCardElement(card, opts) {
    const o = opts || {};
    const info = Config.SUIT_INFO[card.suit];
    const isCourt = card.rank === "A" || card.rank === "K" || card.rank === "Q" || card.rank === "J";
    const btn = document.createElement(o.interactive ? "button" : "div");
    if (o.interactive) {
      btn.type = "button";
      btn.setAttribute("role", "option");
    }

    const classes = ["mk-card", `suit-${info.color}`];
    if (card.isTen) classes.push("is-ten");
    if (isCourt) classes.push("face-court");
    if (o.isTrick) classes.push("mk-trick-card");
    if (o.trumpSuit && card.suit === o.trumpSuit) classes.push("is-trump");
    if (o.playable) classes.push("playable");
    if (o.playable && settings.showValidMoves) classes.push("show-valid");
    if (o.disabled) classes.push("disabled");
    if (o.selected) classes.push("selected");
    if (o.hinted) classes.push("hinted");
    if (o.winning) classes.push("winning-card");
    if (o.extraClass) classes.push(o.extraClass);

    btn.className = classes.join(" ");
    btn.setAttribute("data-card-id", card.id);
    btn.setAttribute("data-suit", card.suit);
    btn.setAttribute("data-rank", card.rank);
    btn.setAttribute("aria-label", `${card.rank} of ${info.name}${card.isTen ? " (Key Ten)" : ""}`);
    if (o.interactive) {
      btn.setAttribute("aria-selected", o.selected ? "true" : "false");
      btn.setAttribute("aria-disabled", o.disabled ? "true" : "false");
    }

    const centerGlyph = isCourt
      ? `${card.rank}${info.symbol}`
      : info.symbol;

    btn.innerHTML =
      `<span class="mk-card-corner"><span class="mk-card-rank">${card.rank}</span><span class="mk-card-suit-sm">${info.symbol}</span></span>` +
      `<span class="mk-card-center" aria-hidden="true">${centerGlyph}</span>` +
      `<span class="mk-card-corner mk-card-corner-br" aria-hidden="true"><span class="mk-card-rank">${card.rank}</span><span class="mk-card-suit-sm">${info.symbol}</span></span>`;

    return btn;
  }

  // --------------------------------------------------------------------------
  // Rendering
  // --------------------------------------------------------------------------
  function renderScoreboard() {
    if (!state) return;

    const modeTag =
      state.mode === "practice"
        ? "Practice"
        : state.mode === "local"
          ? "Pass & Play"
          : `vs AI (${state.difficulty})`;
    el.headerModeTag.textContent = modeTag;

    const renderTensRow = (container, captured) => {
      const slots = container.querySelectorAll(".mk-ten-slot");
      slots.forEach((slot, idx) => {
        const card = captured[idx];
        if (card) {
          const info = Config.SUIT_INFO[card.suit];
          slot.textContent = `10${info.symbol}`;
          slot.className = `mk-ten-slot captured ${info.color}`;
        } else {
          slot.textContent = "10";
          slot.className = "mk-ten-slot";
        }
      });
    };

    renderTensRow(el.tensIconsA, state.tensCaptured.A);
    renderTensRow(el.tensIconsB, state.tensCaptured.B);
    el.tricksA.textContent = `${state.tricksWon.A}T`;
    el.tricksB.textContent = `${state.tricksWon.B}T`;

    // Trump indicator
    if (state.ruleset.trumpMode === "none") {
      el.trumpVal.textContent = "None";
      el.trumpVal.className = "mk-trump-val";
    } else if (state.trumpRevealed && state.trumpSuit) {
      const info = Config.SUIT_INFO[state.trumpSuit];
      el.trumpVal.textContent = `${info.symbol} ${info.short}`;
      el.trumpVal.className = `mk-trump-val suit-${info.color}`;
    } else if (state.ruleset.trumpMode === "hidden" && state.trumpSuit) {
      el.trumpVal.textContent = "Hidden";
      el.trumpVal.className = "mk-trump-val hidden-trump";
    } else {
      el.trumpVal.textContent = "TBD";
      el.trumpVal.className = "mk-trump-val";
    }
  }

  function renderPlayers() {
    if (!state) return;
    // Always display seats at fixed visual positions: 0=South, 1=West, 2=North, 3=East
    const viewerSeat = Engine.getHumanViewingSeat(state);

    for (let seat = 0; seat < 4; seat++) {
      const p = state.players[seat];
      const count = state.hands[seat].length;
      const chip = $(`chip-${seat}`);
      const nameEl = $(`name-${seat}`);
      const avatarEl = $(`avatar-${seat}`);
      const teamEl = $(`team-${seat}`);
      const countEl = $(`count-${seat}`);

      if (nameEl) nameEl.textContent = p.name;
      if (avatarEl) avatarEl.textContent = p.avatar;
      if (teamEl) {
        teamEl.textContent = p.team;
        teamEl.className = `mk-team-mini${p.team === "B" ? " team-b" : ""}`;
      }
      if (countEl) countEl.textContent = String(count);

      if (chip) {
        const isActive =
          (state.phase === "playing" || state.phase === "select-trump") &&
          state.currentSeat === seat;
        chip.classList.toggle("active-turn", isActive);
      }

      // Render opponent card-back mini fans (seats 1, 2, 3)
      if (seat !== 0) {
        const fan = $(`fan-${seat}`);
        if (fan) {
          fan.innerHTML = "";
          const show = Math.min(count, seat === 2 ? 10 : 8);
          for (let i = 0; i < show; i++) {
            const back = document.createElement("span");
            back.className = "mk-back-mini";
            fan.appendChild(back);
          }
        }
      }
    }

    // In local multiplayer when viewer is NOT seat 0, clearly label the bottom hand owner
    if (state.mode === "local" && viewerSeat !== null && viewerSeat !== 0) {
      const activeP = state.players[viewerSeat];
      $(`name-0`).textContent = `${activeP.name} (Playing)`;
      $(`avatar-0`).textContent = activeP.avatar;
      const team0 = $(`team-0`);
      team0.textContent = activeP.team;
      team0.className = `mk-team-mini${activeP.team === "B" ? " team-b" : ""}`;
      $(`count-0`).textContent = String(state.hands[viewerSeat].length);
    }
  }

  function renderTrickArea(lastAnimatedSeat, sweepToSeat) {
    if (!state) return;

    const trickIndex = Math.min(13, state.completedTricks.length + 1);
    el.roundLabel.textContent = `Round ${state.roundNumber}`;
    el.trickNumLabel.textContent = `Trick ${trickIndex}/13`;
    el.rulesetLabel.textContent = state.ruleset.shortName;

    const activeTrump = Engine.getActiveTrumpForTrick(state);
    const winningEntry =
      state.currentTrick.length > 0
        ? Rules.resolveTrickWinner(state.currentTrick, activeTrump)
        : null;

    // Clear 4 slots
    for (let s = 0; s < 4; s++) {
      const slot = $(`slot-${s}`);
      if (slot) slot.innerHTML = "";
    }

    // Fill slots with played cards
    for (const entry of state.currentTrick) {
      const slot = $(`slot-${entry.seat}`);
      if (!slot) continue;
      const posName = Config.SEAT_POSITIONS[entry.seat];
      let extraClass = "";
      if (sweepToSeat !== undefined && sweepToSeat !== null) {
        extraClass = `mk-sweep-${Config.SEAT_POSITIONS[sweepToSeat]}`;
      } else if (animsOn() && lastAnimatedSeat === entry.seat) {
        extraClass = `mk-anim-from-${posName}`;
      }
      const cardEl = createCardElement(entry.card, {
        isTrick: true,
        trumpSuit: activeTrump,
        winning: Boolean(state.phase === "trick-complete" && winningEntry && winningEntry.seat === entry.seat),
        extraClass
      });
      slot.appendChild(cardEl);
    }

    // Led suit badge
    const ledSuit = Rules.getLedSuit(state.currentTrick);
    if (ledSuit) {
      const info = Config.SUIT_INFO[ledSuit];
      el.leadSuitSymbol.textContent = info.symbol;
      el.leadSuitSymbol.className = `mk-lead-suit suit-${info.color}`;
      el.leadBadge.hidden = false;
    } else {
      el.leadBadge.hidden = true;
    }

    // Reveal trump button for Band Hukam when active human player is void
    const viewerSeat = Engine.getHumanViewingSeat(state);
    const canReveal = viewerSeat !== null && Engine.canRevealTrump(state, viewerSeat);
    el.btnRevealTrump.hidden = !canReveal;
  }

  function updateStatusText() {
    if (!state) return;
    if (state.phase === "pass-curtain") {
      el.statusText.textContent = `Pass device to ${state.players[state.pendingPassSeat].name}...`;
      return;
    }
    if (state.phase === "select-trump") {
      el.statusText.textContent = `${state.players[state.trumpSelectorSeat].name} is choosing hidden trump...`;
      return;
    }
    if (state.phase === "trick-complete" && state.lastTrickResult) {
      const w = state.players[state.lastTrickResult.winnerSeat];
      el.statusText.textContent = `${w.name} (${w.team}) wins Trick ${state.lastTrickResult.index}!`;
      return;
    }
    if (state.phase === "round-over" && state.outcome) {
      el.statusText.textContent = state.outcome.headline;
      return;
    }
    const cur = state.players[state.currentSeat];
    if (cur.isHuman) {
      const led = Rules.getLedSuit(state.currentTrick);
      if (led) {
        const info = Config.SUIT_INFO[led];
        el.statusText.textContent = `Your turn (${cur.name}) — follow ${info.name} ${info.symbol} if you can`;
      } else {
        el.statusText.textContent = `Your turn (${cur.name}) — lead any card`;
      }
    } else {
      el.statusText.textContent = `${cur.name} (Team ${cur.team}) is thinking...`;
    }
  }

  function renderHintArea() {
    if (!state) {
      el.hintBar.hidden = true;
      activeHintCardId = null;
      return;
    }
    const viewerSeat = Engine.getHumanViewingSeat(state);
    const shouldAutoHint = settings.showHints || state.mode === "practice";
    const isHumanTurn =
      state.phase === "playing" &&
      viewerSeat !== null &&
      state.currentSeat === viewerSeat &&
      state.players[viewerSeat].isHuman;

    if (!shouldAutoHint || !isHumanTurn) {
      el.hintBar.hidden = true;
      activeHintCardId = null;
      return;
    }

    const publicView = Engine.buildPublicView(state, viewerSeat);
    const hint = AI.getHint(publicView, viewerSeat, state.hands[viewerSeat]);
    if (hint) {
      activeHintCardId = hint.card.id;
      el.hintText.textContent = hint.reason;
      el.hintBar.hidden = false;
    } else {
      activeHintCardId = null;
      el.hintBar.hidden = true;
    }
  }

  function renderHand(dealAnim) {
    if (!state) return;
    el.hand.innerHTML = "";
    const viewerSeat = Engine.getHumanViewingSeat(state);

    if (viewerSeat === null || state.phase === "pass-curtain") {
      el.btnPlaySelected.hidden = true;
      computeCardMetrics(0);
      return;
    }

    const hand = state.hands[viewerSeat];
    computeCardMetrics(hand.length);

    const isMyTurn =
      state.phase === "playing" &&
      state.currentSeat === viewerSeat &&
      state.players[viewerSeat].isHuman &&
      !dealAnimating;

    const legal = isMyTurn ? Rules.getLegalCards(hand, state.currentTrick) : [];
    const legalIds = new Set(legal.map((c) => c.id));
    const activeTrump = state.trumpRevealed
      ? state.trumpSuit
      : state.ruleset.trumpMode === "hidden" && state.trumpSelectorSeat === viewerSeat
        ? state.trumpSuit
        : null;

    if (selectedCardId && (!isMyTurn || !legalIds.has(selectedCardId))) {
      selectedCardId = null;
    }

    hand.forEach((card, idx) => {
      const isPlayable = isMyTurn && legalIds.has(card.id);
      const isSelected = isPlayable && selectedCardId === card.id;
      const isHinted = isPlayable && activeHintCardId === card.id;
      const cardEl = createCardElement(card, {
        interactive: true,
        trumpSuit: activeTrump,
        playable: isPlayable,
        disabled: isMyTurn && !legalIds.has(card.id),
        selected: isSelected,
        hinted: isHinted,
        extraClass: dealAnim && animsOn() ? "mk-anim-deal" : ""
      });
      cardEl.style.zIndex = String(idx + 1);
      if (dealAnim && animsOn()) {
        cardEl.style.animationDelay = `${idx * speedCfg().dealStepMs}ms`;
      }

      attachCardHandlers(cardEl, card, viewerSeat, isPlayable);
      el.hand.appendChild(cardEl);
    });

    el.btnPlaySelected.hidden = !selectedCardId;
    if (selectedCardId) {
      const sc = hand.find((c) => c.id === selectedCardId);
      if (sc) {
        const info = Config.SUIT_INFO[sc.suit];
        el.btnPlaySelected.textContent = `Play ${sc.rank}${info.symbol}`;
      }
    }

    const sortLabels = {
      "suit-desc": "Sort: Suit \u25BC",
      "suit-asc": "Sort: Suit \u25B2",
      "rank-desc": "Sort: Rank \u25BC",
      "rank-asc": "Sort: Rank \u25B2"
    };
    el.btnSort.textContent = sortLabels[settings.sortOrder] || "Sort: Suit";
  }

  function renderAll(opts) {
    const o = opts || {};
    renderScoreboard();
    renderPlayers();
    renderTrickArea(o.lastAnimatedSeat, o.sweepToSeat);
    updateStatusText();
    renderHintArea();
    renderHand(Boolean(o.dealAnim));
  }

  // --------------------------------------------------------------------------
  // Card Interactions: Mouse Click, Touch 2-Tap, Drag & Drop, Keyboard
  // --------------------------------------------------------------------------
  function attachCardHandlers(cardEl, card, viewerSeat, isPlayable) {
    cardEl.addEventListener("pointerdown", (ev) => {
      Audio.unlock();
      isPointerTouch = ev.pointerType === "touch";
      if (!state || state.phase !== "playing" || state.currentSeat !== viewerSeat || !state.players[viewerSeat].isHuman) {
        return;
      }
      if (!isPlayable) {
        const reason = Rules.validatePlayReason(state.hands[viewerSeat], card, state.currentTrick);
        if (reason) showToast(reason);
        Audio.playInvalid();
        return;
      }
      dragState = {
        cardId: card.id,
        el: cardEl,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false,
        seat: viewerSeat,
        pointerId: ev.pointerId
      };
      try {
        cardEl.setPointerCapture(ev.pointerId);
      } catch (err) {
        // Ignore capture errors
      }
    });

    cardEl.addEventListener("pointermove", (ev) => {
      if (!dragState || dragState.pointerId !== ev.pointerId) return;
      const dx = ev.clientX - dragState.startX;
      const dy = ev.clientY - dragState.startY;
      if (!dragState.moved && Math.hypot(dx, dy) > 10) {
        dragState.moved = true;
        dragState.el.classList.add("dragging");
        el.feltRing.classList.add("drop-ready");
      }
      if (dragState.moved) {
        dragState.el.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-10, Math.min(10, dx * 0.08))}deg)`;
      }
    });

    const endDrag = (ev, cancelled) => {
      if (!dragState || dragState.pointerId !== ev.pointerId) return;
      const ds = dragState;
      dragState = null;
      ds.el.classList.remove("dragging");
      ds.el.style.transform = "";
      el.feltRing.classList.remove("drop-ready");

      if (cancelled) return;

      if (ds.moved) {
        const rect = el.feltRing.getBoundingClientRect();
        const overTable =
          ev.clientX >= rect.left - 30 &&
          ev.clientX <= rect.right + 30 &&
          ev.clientY >= rect.top - 30 &&
          ev.clientY <= rect.bottom + 30;
        if (overTable || ds.startY - ev.clientY > 65) {
          attemptPlayCard(ds.seat, ds.cardId);
        }
        return;
      }

      // Click / Tap handling:
      // - On touch: 1st tap selects to preview, 2nd tap plays!
      // - On mouse/desktop: direct 1-click play for effortless speed!
      if (isPointerTouch) {
        if (selectedCardId === ds.cardId) {
          attemptPlayCard(ds.seat, ds.cardId);
        } else {
          selectedCardId = ds.cardId;
          renderHand(false);
        }
      } else {
        attemptPlayCard(ds.seat, ds.cardId);
      }
    };

    cardEl.addEventListener("pointerup", (ev) => endDrag(ev, false));
    cardEl.addEventListener("pointercancel", (ev) => endDrag(ev, true));

    // Keyboard activation
    cardEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        if (isPlayable) attemptPlayCard(viewerSeat, card.id);
        else {
          const reason = Rules.validatePlayReason(state.hands[viewerSeat], card, state.currentTrick);
          if (reason) showToast(reason);
          Audio.playInvalid();
        }
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault();
        const next = cardEl.nextElementSibling;
        if (next) next.focus();
      } else if (ev.key === "ArrowLeft") {
        ev.preventDefault();
        const prev = cardEl.previousElementSibling;
        if (prev) prev.focus();
      }
    });
  }

  // --------------------------------------------------------------------------
  // Turn & Trick Flow
  // --------------------------------------------------------------------------
  function attemptPlayCard(seat, cardId) {
    if (!state || state.phase !== "playing") return;
    const res = Engine.playCard(state, seat, cardId);
    if (!res.ok) {
      showToast(res.error);
      Audio.playInvalid();
      return;
    }

    selectedCardId = null;
    activeHintCardId = null;
    Audio.playCardPlace();

    if (res.trumpEvent) {
      const info = Config.SUIT_INFO[res.trumpEvent.suit];
      Audio.playTrumpReveal();
      showBanner(`Hukam Set: ${info.name} ${info.symbol}!`, "gold", 1400);
      announce(`${state.players[seat].name} set trump to ${info.name}`);
    }

    renderAll({ lastAnimatedSeat: seat });

    if (res.trickComplete) {
      handleTrickComplete(res.trickResult);
    } else if (res.needsPassCurtain) {
      schedule(() => showPassCurtain(), 320);
    } else {
      maybeScheduleAITurn();
    }
  }

  function handleTrickComplete(trickResult) {
    const winnerPlayer = state.players[trickResult.winnerSeat];
    const teamClass = trickResult.winnerTeam === "A" ? "team-a" : "team-b";
    const tensCount = trickResult.capturedTens.length;
    const hasTens = tensCount > 0;

    if (hasTens) {
      Audio.playTenCaptured(trickResult.winnerTeam === "A");
      const tenText = trickResult.capturedTens.map((c) => `10${Config.SUIT_INFO[c.suit].symbol}`).join(" ");
      showBanner(`${winnerPlayer.name} captured ${tenText}!`, "gold", speedCfg().trickHoldMs);
    } else {
      Audio.playTrickWin(trickResult.winnerTeam === "A");
      showBanner(`${winnerPlayer.name} (${winnerPlayer.team}) wins trick`, teamClass, speedCfg().trickHoldMs);
    }

    announce(`${winnerPlayer.name} of Team ${trickResult.winnerTeam} wins trick ${trickResult.index}`);

    // Pop animation on newly captured 10 slot
    if (hasTens) {
      const row = trickResult.winnerTeam === "A" ? el.tensIconsA : el.tensIconsB;
      const slots = row.querySelectorAll(".mk-ten-slot.captured");
      for (let i = Math.max(0, slots.length - tensCount); i < slots.length; i++) {
        slots[i].classList.add("pop-anim");
      }
    }

    const holdMs = speedCfg().trickHoldMs;
    const sweepMs = animsOn() ? 380 : 0;

    schedule(() => {
      if (sweepMs > 0) {
        renderTrickArea(null, trickResult.winnerSeat);
      }
      schedule(() => {
        hideBanner();
        const adv = Engine.advanceAfterTrick(state);
        if (adv.roundOver) {
          handleRoundOver(adv.outcome);
        } else {
          renderAll();
          if (adv.needsPassCurtain) showPassCurtain();
          else maybeScheduleAITurn();
        }
      }, sweepMs);
    }, holdMs);
  }

  function handleRoundOver(outcome) {
    renderAll();
    const record = Storage.recordRoundResult(outcome, state);

    const isTeamAWin = outcome.winner === "A";
    const isDraw = outcome.winner === "draw";
    Audio.playVictory(isTeamAWin || isDraw);

    el.resultTrophy.innerHTML = isDraw ? "&#129309;" : outcome.resultType === "black-coat" ? "&#128081;" : "&#127942;";
    el.resultKicker.textContent =
      outcome.resultType === "black-coat"
        ? "SUPER MENDIKOT • BLACK COAT"
        : outcome.resultType === "mendikot"
          ? "MENDIKOT! ALL FOUR 10s"
          : isDraw
            ? "Round Draw"
            : "Round Complete";
    el.resultTitle.textContent = outcome.headline;
    el.resultDetail.textContent = outcome.detail;

    el.resPlayersA.textContent = `${state.players[0].name} & ${state.players[2].name}`;
    el.resPlayersB.textContent = `${state.players[1].name} & ${state.players[3].name}`;
    el.resTensA.textContent = String(outcome.tensA);
    el.resTensB.textContent = String(outcome.tensB);
    el.resTricksA.textContent = String(outcome.tricksA);
    el.resTricksB.textContent = String(outcome.tricksB);

    const showPoints = state.ruleset.winMode === "tens-and-tricks-points";
    el.resScoreRowA.hidden = !showPoints;
    el.resScoreRowB.hidden = !showPoints;
    el.resScoreA.textContent = String(outcome.scoreA);
    el.resScoreB.textContent = String(outcome.scoreB);

    const fmtTens = (arr) =>
      arr.length
        ? arr
            .map((c) => {
              const info = Config.SUIT_INFO[c.suit];
              return `<span class="suit-${info.color}">10${info.symbol}</span>`;
            })
            .join(" ")
        : '<span class="mk-empty-note">—</span>';
    el.resTensCardsA.innerHTML = fmtTens(state.tensCaptured.A);
    el.resTensCardsB.innerHTML = fmtTens(state.tensCaptured.B);

    el.resBoxA.classList.toggle("winner-glow", outcome.winner === "A");
    el.resBoxB.classList.toggle("winner-glow", outcome.winner === "B");
    el.resultPracticeNote.hidden = record.recorded;

    openModal(el.resultModal);
    if (!isDraw && animsOn()) launchConfetti(outcome.winner === "A");
  }

  function showPassCurtain() {
    if (!state || state.phase !== "pass-curtain") return;
    const seat = state.pendingPassSeat;
    const p = state.players[seat];
    el.passTeamBadge.textContent = `Team ${p.team}`;
    el.passTeamBadge.className = `mk-pass-badge${p.team === "B" ? " team-b" : ""}`;
    el.passDesc.innerHTML = `Hand the screen to <strong>${escapeText(p.name)}</strong>. Other players look away!`;
    renderHand(false);
    openModal(el.passModal);
  }

  function maybeOpenTrumpPicker() {
    if (!state || state.phase !== "select-trump") return;
    const selector = state.players[state.trumpSelectorSeat];
    if (selector.isHuman) {
      openModal(el.trumpModal);
    } else {
      const suit = AI.chooseBestTrumpSuit(state.hands[selector.seat]);
      schedule(() => {
        Engine.setHiddenTrump(state, selector.seat, suit);
        showBanner(`${selector.name} hid a secret trump!`, "gold", 1200);
        renderAll();
        maybeScheduleAITurn();
      }, speedCfg().aiDelayMs);
    }
  }

  function maybeScheduleAITurn() {
    if (!state || state.phase !== "playing") return;
    const seat = state.currentSeat;
    const player = state.players[seat];
    if (player.isHuman) return;

    const delay = speedCfg().aiDelayMs;
    schedule(() => {
      if (!state || state.phase !== "playing" || state.currentSeat !== seat) return;
      // Fair AI receives ONLY public view + its own hand
      const publicView = Engine.buildPublicView(state, seat);
      const decision = AI.chooseMove(publicView, seat, state.hands[seat], state.difficulty);
      if (!decision) return;

      // In hidden trump mode, AI may decide to reveal trump when void
      if (decision.revealTrump && Engine.canRevealTrump(state, seat)) {
        const rev = Engine.revealHiddenTrump(state, seat);
        if (rev.ok) {
          const info = Config.SUIT_INFO[rev.suit];
          Audio.playTrumpReveal();
          showBanner(`${player.name} revealed Trump: ${info.name} ${info.symbol}!`, "gold", 1250);
          renderScoreboard();
        }
      }

      attemptPlayCard(seat, decision.card.id);
    }, delay);
  }

  function escapeText(str) {
    return root.GPG && root.GPG.escapeHtml
      ? root.GPG.escapeHtml(str)
      : String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // --------------------------------------------------------------------------
  // Starting & Restarting Rounds
  // --------------------------------------------------------------------------
  function startNewRound(keepRoundCount) {
    clearTimers();
    stopConfetti();
    hideBanner();
    closeAllModals();
    selectedCardId = null;
    activeHintCardId = null;

    if (!keepRoundCount) {
      roundNumber = 1;
      dealerSeat = 3;
    } else {
      roundNumber += 1;
      dealerSeat = (dealerSeat + 1) % 4;
    }

    state = Engine.createGameState(settings, { roundNumber, dealerSeat });
    Audio.playCardShuffle();

    dealAnimating = animsOn() && speedCfg().dealStepMs > 0;
    renderAll({ dealAnim: true });

    const dealDuration = dealAnimating ? Math.min(520, speedCfg().dealStepMs * 13 + 180) : 0;
    schedule(() => {
      dealAnimating = false;
      renderHand(false);
      if (state.phase === "pass-curtain") {
        showPassCurtain();
      } else if (state.phase === "select-trump") {
        maybeOpenTrumpPicker();
      } else {
        maybeScheduleAITurn();
      }
    }, dealDuration);
  }

  // --------------------------------------------------------------------------
  // Confetti Victory Animation (pure Canvas, zero deps)
  // --------------------------------------------------------------------------
  function launchConfetti(teamAWon) {
    const canvas = el.confetti;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = root.innerWidth;
    canvas.height = root.innerHeight;
    const palette = teamAWon
      ? ["#2368c9", "#60a5fa", "#f0b429", "#ffffff", "#1e6b52"]
      : ["#c8431e", "#fb923c", "#f0b429", "#ffffff", "#1d2b53"];

    const pieces = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 7 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.4 + Math.random() * 3.4,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.16,
      color: palette[Math.floor(Math.random() * palette.length)]
    }));

    const start = performance.now();
    const tick = (now) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y < canvas.height + 24) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive && now - start < 4200) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        stopConfetti();
      }
    };
    confettiRaf = requestAnimationFrame(tick);
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    if (el.confetti) {
      const ctx = el.confetti.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, el.confetti.width, el.confetti.height);
    }
  }

  // --------------------------------------------------------------------------
  // Setup, Settings, Help & Stats UI Binding
  // --------------------------------------------------------------------------
  function syncSetupUI() {
    document.querySelectorAll(".mk-mode-card").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-mode") === settings.mode ? "true" : "false");
    });
    document.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.setAttribute("aria-checked", btn.getAttribute("data-diff") === settings.difficulty ? "true" : "false");
    });
    document.querySelectorAll("[data-humans]").forEach((btn) => {
      btn.setAttribute("aria-checked", Number(btn.getAttribute("data-humans")) === settings.localHumanCount ? "true" : "false");
    });
    el.setupDiffGroup.hidden = settings.mode === "local" && settings.localHumanCount === 4;
    el.setupLocalGroup.hidden = settings.mode !== "local";
    el.setupPairWrap.hidden = settings.localHumanCount !== 2;
    el.setupPairMode.value = settings.localPairMode;
    el.setupRuleset.value = settings.rulesetId;
    el.setupFixedTrumpGroup.hidden = settings.rulesetId !== "fixed-trump";
    el.setupFixedTrump.value = settings.fixedTrumpSuit;
    const rule = Config.RULESETS[settings.rulesetId] || Config.RULESETS["cut-trump"];
    el.setupRulesetDesc.textContent = rule.description;
  }

  function openSettingsModal() {
    el.setDiff.value = settings.difficulty;
    el.setRuleset.value = settings.rulesetId;
    el.setWinmode.value = settings.winModeId;
    el.setSort.value = settings.sortOrder;
    el.setSpeed.value = settings.animSpeed;
    el.setSound.checked = settings.soundEnabled;
    el.setMusic.checked = settings.musicEnabled;
    el.setAnim.checked = settings.animationsEnabled;
    el.setHints.checked = settings.showHints;
    el.setValid.checked = settings.showValidMoves;
    el.setEnd4.checked = settings.endOnFourTens;
    for (let i = 0; i < 4; i++) {
      $(`set-name-${i}`).value = settings.playerNames[i] || Config.DEFAULT_PLAYER_NAMES[i];
    }
    openModal(el.settingsModal);
  }

  function openHelpModal(returnToId) {
    const r = state ? state.ruleset : Rules.resolveRuleset(settings.rulesetId);
    el.helpActiveRuleset.textContent = r.name;
    el.helpActiveRulesetDesc.textContent = r.description;
    openModal(el.helpModal, returnToId);
  }

  function openStatsModal() {
    const stats = Storage.loadStats();
    const history = Storage.loadHistory();
    el.stPlayed.textContent = String(stats.played);
    el.stWinsA.textContent = String(stats.winsA);
    el.stWinsB.textContent = String(stats.winsB);
    el.stMendiA.textContent = String(stats.mendikotsA);
    el.stStreak.textContent = String(stats.bestStreakA);
    el.stTensA.textContent = String(stats.totalTensA);

    if (!history.length) {
      el.historyList.innerHTML = '<p class="mk-empty-note">No competitive matches played yet.</p>';
    } else {
      el.historyList.innerHTML = "";
      history.slice(0, 15).forEach((item) => {
        const div = document.createElement("div");
        div.className = `mk-history-item${item.winner === "A" ? " win-a" : item.winner === "B" ? " win-b" : ""}`;
        const label =
          item.winner === "draw"
            ? "Draw"
            : item.resultType === "black-coat"
              ? `Team ${item.winner} (Black Coat!)`
              : item.resultType === "mendikot"
                ? `Team ${item.winner} (Mendikot!)`
                : `Team ${item.winner} Won`;
        const trump = item.trump ? ` • ${Config.SUIT_INFO[item.trump].symbol}` : "";
        div.innerHTML =
          `<span>${escapeText(label)} <small style="color:var(--ink-muted)">(${escapeText(item.ruleset || "")}${trump})</small></span>` +
          `<span>10s: ${item.tensA}–${item.tensB} | T: ${item.tricksA}–${item.tricksB}</span>`;
        el.historyList.appendChild(div);
      });
    }
    openModal(el.statsModal);
  }

  function cycleSortOrder() {
    const order = ["suit-desc", "suit-asc", "rank-desc", "rank-asc"];
    const idx = order.indexOf(settings.sortOrder);
    settings.sortOrder = order[(idx + 1) % order.length];
    Storage.saveSettings(settings);
    if (state) {
      for (let s = 0; s < 4; s++) Engine.resortSeatHand(state, s, settings.sortOrder);
      renderHand(false);
    }
    showToast(`Sorted: ${settings.sortOrder.replace("-", " ").toUpperCase()}`);
  }

  // --------------------------------------------------------------------------
  // Event Binding
  // --------------------------------------------------------------------------
  function bindEvents() {
    // Setup modal
    document.querySelectorAll(".mk-mode-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.mode = btn.getAttribute("data-mode");
        syncSetupUI();
      });
    });
    document.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.difficulty = btn.getAttribute("data-diff");
        syncSetupUI();
      });
    });
    document.querySelectorAll("[data-humans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        settings.localHumanCount = Number(btn.getAttribute("data-humans"));
        syncSetupUI();
      });
    });
    el.setupPairMode.addEventListener("change", () => {
      settings.localPairMode = el.setupPairMode.value;
    });
    el.setupRuleset.addEventListener("change", () => {
      settings.rulesetId = el.setupRuleset.value;
      syncSetupUI();
    });
    el.setupFixedTrump.addEventListener("change", () => {
      settings.fixedTrumpSuit = el.setupFixedTrump.value;
    });
    el.setupHelpBtn.addEventListener("click", () => openHelpModal("setup-modal"));
    el.btnStartGame.addEventListener("click", () => {
      Audio.unlock();
      Storage.saveSettings(settings);
      startNewRound(false);
    });

    // Pass curtain
    el.btnPassReady.addEventListener("click", () => {
      if (!state) return;
      Engine.confirmPassCurtain(state);
      closeModal(el.passModal);
      renderAll();
      if (state.phase === "select-trump") maybeOpenTrumpPicker();
      else maybeScheduleAITurn();
    });

    // Band Hukam hidden trump picker
    el.suitPicker.querySelectorAll(".mk-suit-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state) return;
        const suit = btn.getAttribute("data-suit");
        const res = Engine.setHiddenTrump(state, state.trumpSelectorSeat, suit);
        if (res.ok) {
          closeModal(el.trumpModal);
          showBanner(`Secret Trump Placed!`, "gold", 1100);
          renderAll();
          maybeScheduleAITurn();
        }
      });
    });

    // Reveal trump button in center arena
    el.btnRevealTrump.addEventListener("click", () => {
      if (!state) return;
      const seat = Engine.getHumanViewingSeat(state);
      if (seat === null) return;
      const res = Engine.revealHiddenTrump(state, seat);
      if (res.ok) {
        const info = Config.SUIT_INFO[res.suit];
        Audio.playTrumpReveal();
        showBanner(`Trump Revealed: ${info.name} ${info.symbol}!`, "gold", 1400);
        renderAll();
      } else {
        showToast(res.error);
      }
    });

    // Header buttons
    el.btnSound.addEventListener("click", () => {
      settings.soundEnabled = !settings.soundEnabled;
      Storage.saveSettings(settings);
      applyAudioAndAnimPrefs(true);
      if (settings.soundEnabled) Audio.playCardPlace();
    });
    el.btnHelp.addEventListener("click", () => openHelpModal(null));
    el.btnStats.addEventListener("click", openStatsModal);
    el.btnSettings.addEventListener("click", openSettingsModal);
    el.btnRestart.addEventListener("click", () => {
      if (state) startNewRound(false);
    });

    // Bottom toolbar buttons
    el.btnPlaySelected.addEventListener("click", () => {
      if (!state || !selectedCardId) return;
      const seat = Engine.getHumanViewingSeat(state);
      if (seat !== null) attemptPlayCard(seat, selectedCardId);
    });
    el.btnHint.addEventListener("click", () => {
      if (!state) return;
      const viewerSeat = Engine.getHumanViewingSeat(state);
      if (viewerSeat === null || state.currentSeat !== viewerSeat || !state.players[viewerSeat].isHuman) {
        showToast("Hints are available on your turn.");
        return;
      }
      const pub = Engine.buildPublicView(state, viewerSeat);
      const hint = AI.getHint(pub, viewerSeat, state.hands[viewerSeat]);
      if (hint) {
        activeHintCardId = hint.card.id;
        el.hintText.textContent = hint.reason;
        el.hintBar.hidden = false;
        renderHand(false);
        announce(`Hint: ${hint.reason}`);
      }
    });
    el.btnSort.addEventListener("click", cycleSortOrder);
    el.btnMenu.addEventListener("click", () => {
      clearTimers();
      stopConfetti();
      syncSetupUI();
      openModal(el.setupModal);
    });

    // Result modal
    el.btnPlayAgain.addEventListener("click", () => startNewRound(true));
    el.btnResultMenu.addEventListener("click", () => {
      stopConfetti();
      syncSetupUI();
      openModal(el.setupModal);
    });

    // Settings modal save
    el.btnSaveSettings.addEventListener("click", () => {
      settings.difficulty = el.setDiff.value;
      settings.rulesetId = el.setRuleset.value;
      settings.winModeId = el.setWinmode.value;
      settings.sortOrder = el.setSort.value;
      settings.animSpeed = el.setSpeed.value;
      settings.soundEnabled = el.setSound.checked;
      settings.musicEnabled = el.setMusic.checked;
      settings.animationsEnabled = el.setAnim.checked;
      settings.showHints = el.setHints.checked;
      settings.showValidMoves = el.setValid.checked;
      settings.endOnFourTens = el.setEnd4.checked;
      settings.playerNames = [0, 1, 2, 3].map((i) => {
        const val = $(`set-name-${i}`).value.trim();
        return val ? val.slice(0, 18) : Config.DEFAULT_PLAYER_NAMES[i];
      });
      settings = Storage.saveSettings(settings);
      applyAudioAndAnimPrefs(true);

      if (state) {
        state.difficulty = settings.difficulty;
        state.players.forEach((p, idx) => {
          p.name = settings.playerNames[idx];
        });
        for (let s = 0; s < 4; s++) Engine.resortSeatHand(state, s, settings.sortOrder);
        renderAll();
      }
      closeModal(el.settingsModal);
      showToast("Settings saved!");
    });

    // Help modal tabs
    document.querySelectorAll(".mk-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const name = tab.getAttribute("data-tab");
        document.querySelectorAll(".mk-tab").forEach((t) => {
          t.setAttribute("aria-selected", t === tab ? "true" : "false");
        });
        ["tutorial", "rules", "controls"].forEach((id) => {
          const panel = $(`help-tab-${id}`);
          if (panel) panel.hidden = id !== name;
        });
      });
    });

    // Stats reset
    el.btnClearStats.addEventListener("click", () => {
      Storage.clearStats();
      openStatsModal();
      showToast("Statistics reset.");
    });

    // Generic close buttons
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close");
        closeModal($(id));
      });
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (ev) => {
      if (activeModalId) return;
      if (ev.key === "s" || ev.key === "S") {
        cycleSortOrder();
      } else if (ev.key === "h" || ev.key === "H") {
        el.btnHint.click();
      }
    });

    // Responsive resize
    const onResize = () => {
      if (state) {
        const viewer = Engine.getHumanViewingSeat(state);
        computeCardMetrics(viewer !== null ? state.hands[viewer].length : 0);
      } else {
        computeCardMetrics(13);
      }
    };
    if (root.GPG && root.GPG.viewport) {
      root.GPG.viewport.onResize(onResize);
    } else {
      root.addEventListener("resize", onResize);
    }
  }

  // --------------------------------------------------------------------------
  // Boot
  // --------------------------------------------------------------------------
  function init() {
    applyAudioAndAnimPrefs();
    bindEvents();
    syncSetupUI();
    computeCardMetrics(13);
    openModal(el.setupModal);

    // Expose read-only debug/test handle cleanly (does NOT weaken AI fairness)
    root.MendikotApp = Object.freeze({
      getState: () => state,
      getSettings: () => ({ ...settings }),
      startNewRound,
      attemptPlayCard,
      showHint: () => el.btnHint.click()
    });

    // Register offline service worker
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    } else if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./service-worker.js", { scope: "./" }).catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
