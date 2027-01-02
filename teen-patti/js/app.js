/* ============================================================================
   Teen Patti (तीन पत्ती) — Browser UI Controller
   Connects centralized TeenPattiEngine, TeenPattiAI, TeenPattiRules,
   TeenPattiStorage, and TeenPattiAudio to the Graph Paper interface.
   ============================================================================ */
(function (root) {
  "use strict";

  const Config = root.TeenPattiConfig;
  const Rules = root.TeenPattiRules;
  const Engine = root.TeenPattiEngine;
  const AI = root.TeenPattiAI;
  const Storage = root.TeenPattiStorage;
  const Audio = root.TeenPattiAudio;

  const $ = (id) => document.getElementById(id);

  let settings = Storage.loadSettings();
  let state = null;
  let actionLock = false;
  let aiTimer = null;
  let countdownTimer = null;
  let countdownRemaining = 0;
  let selectedCardIndices = new Set();
  let privacyUnlockedForTurn = -1;
  let confirmCallback = null;
  let lastRecordedRoundKey = "";
  let setupMode = settings.mode || "ai";
  let confettiRaf = 0;

  // Apply initial sound state (disabled by default per spec)
  Audio.setSoundEnabled(Boolean(settings.soundEnabled), false);

  function getSpeed() {
    if (!settings.animationsEnabled) return Config.SPEED_PRESETS.instant;
    return Config.SPEED_PRESETS[settings.animSpeed] || Config.SPEED_PRESETS.normal;
  }

  function announce(msg) {
    const el = $("sr-announcer");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => { el.textContent = msg; }, 20);
  }

  function escapeHtml(str) {
    if (root.GPG && root.GPG.escapeHtml) return root.GPG.escapeHtml(str);
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clearTimers() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    const wrap = $("timer-wrap");
    if (wrap) wrap.hidden = true;
  }

  function isHumanInteractiveSeat(seat) {
    if (!state || seat < 0 || seat >= state.players.length) return false;
    return Boolean(state.players[seat].isHuman);
  }

  /**
   * Returns the seat whose perspective the bottom player panel should show:
   * - In AI/Practice mode: always seat 0 (the human player).
   * - In Local Multiplayer: the current active seat (or target seat during sideshow).
   */
  function getViewerSeat() {
    if (!state) return 0;
    if (state.mode !== "local") return 0;
    if (state.phase === "sideshow-pending" && state.pendingSideshow) {
      return state.pendingSideshow.targetSeat;
    }
    return state.currentSeat;
  }

  function seatNeedsPrivacyCurtain() {
    if (!state || state.mode !== "local") return false;
    if (state.phase !== "playing" && state.phase !== "sideshow-pending") return false;
    const viewer = getViewerSeat();
    const key = state.roundNumber + ":" + state.turnNumber + ":" + viewer + ":" + state.phase;
    return privacyUnlockedForTurn !== key;
  }

  function privacyKeyNow() {
    if (!state) return "";
    return state.roundNumber + ":" + state.turnNumber + ":" + getViewerSeat() + ":" + state.phase;
  }

  /* --------------------------------------------------------------------------
     Modal helpers
     -------------------------------------------------------------------------- */
  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = false;
  }

  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.hidden = true;
  }

  function closeAllModals() {
    ["setup-modal", "settings-modal", "rules-modal", "stats-modal", "sideshow-modal", "confirm-modal", "round-modal", "privacy-overlay"].forEach(closeModal);
  }

  function askConfirm(title, message, okLabel, onConfirm) {
    $("confirm-title").textContent = title;
    $("confirm-desc").textContent = message;
    $("btn-confirm-ok").textContent = okLabel || "Confirm";
    confirmCallback = onConfirm;
    openModal("confirm-modal");
  }

  /* --------------------------------------------------------------------------
     Card & Chip FX Rendering
     -------------------------------------------------------------------------- */
  function suitSymbol(suit) {
    return (Config.SUIT_INFO[suit] && Config.SUIT_INFO[suit].symbol) || "";
  }

  function suitColorClass(suit) {
    return Config.SUIT_INFO[suit] && Config.SUIT_INFO[suit].color === "red" ? "is-red" : "is-black";
  }

  function renderMiniCard(card, faceDown) {
    if (faceDown || !card) {
      return '<span class="tp-card-mini is-back" aria-hidden="true"></span>';
    }
    const sym = suitSymbol(card.suit);
    const cls = suitColorClass(card.suit);
    return `<span class="tp-card-mini ${cls}" aria-label="${escapeHtml(card.rank + " of " + card.suit)}"><span>${escapeHtml(card.rank)}</span><span>${sym}</span></span>`;
  }

  function spawnFlyingChip(fromEl) {
    if (!settings.animationsEnabled || !fromEl) return;
    const fx = $("fx-layer");
    const potBox = $("pot-box");
    if (!fx || !potBox) return;
    const fxRect = fx.getBoundingClientRect();
    const a = fromEl.getBoundingClientRect();
    const b = potBox.getBoundingClientRect();
    const chip = document.createElement("div");
    chip.className = "tp-flying-chip";
    const startX = a.left + a.width / 2 - fxRect.left - 11;
    const startY = a.top + a.height / 2 - fxRect.top - 11;
    const dx = b.left + b.width / 2 - fxRect.left - 11 - startX;
    const dy = b.top + b.height / 2 - fxRect.top - 11 - startY;
    chip.style.left = startX + "px";
    chip.style.top = startY + "px";
    fx.appendChild(chip);
    requestAnimationFrame(() => {
      chip.style.transform = `translate(${dx}px, ${dy}px) scale(0.75)`;
      chip.style.opacity = "0.2";
    });
    setTimeout(() => chip.remove(), 420);
  }

  function launchConfetti() {
    if (!settings.animationsEnabled) return;
    const canvas = $("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#f0b429", "#2ecc71", "#2368c9", "#e4572e", "#9b59b6", "#ff6b6b"];
    const pieces = Array.from({ length: 72 }, () => ({
      x: w * (0.2 + Math.random() * 0.6),
      y: h * 0.25,
      vx: (Math.random() - 0.5) * 9,
      vy: -4 - Math.random() * 7,
      size: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      life: 110 + Math.random() * 45
    }));

    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    function tick() {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i];
        p.life -= 1;
        if (p.life <= 0) continue;
        alive += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 40));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
        ctx.restore();
      }
      if (alive > 0) confettiRaf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    }
    confettiRaf = requestAnimationFrame(tick);
  }

  /* --------------------------------------------------------------------------
     Layout Mapping for 2–6 Players around Top / Left / Right
     -------------------------------------------------------------------------- */
  function assignOpponentSlots(opponents) {
    const top = [];
    const left = [];
    const right = [];
    const n = opponents.length;

    if (n === 1) {
      top.push(opponents[0]);
    } else if (n === 2) {
      left.push(opponents[0]);
      right.push(opponents[1]);
    } else if (n === 3) {
      // Clockwise from bottom: Left -> Top -> Right
      left.push(opponents[0]);
      top.push(opponents[1]);
      right.push(opponents[2]);
    } else if (n === 4) {
      left.push(opponents[0]);
      top.push(opponents[1], opponents[2]);
      right.push(opponents[3]);
    } else if (n >= 5) {
      left.push(opponents[0]);
      top.push(opponents[1], opponents[2], opponents[3]);
      right.push(opponents[4]);
    }
    return { top, left, right };
  }

  function renderOpponentCard(p, exposeCards) {
    const isActive = state.phase === "playing" && state.currentSeat === p.seat;
    const isDealer = state.dealerSeat === p.seat;
    const classes = ["tp-opp"];
    if (isActive) classes.push("is-active");
    if (p.folded) classes.push("is-folded");
    if (p.eliminated) classes.push("is-eliminated");
    if (p.isWinner && state.phase === "round-end") classes.push("is-winner");

    let badgeClass = "tp-badge-blind";
    let badgeText = "BLIND";
    if (p.eliminated) {
      badgeClass = "tp-badge-fold";
      badgeText = "OUT";
    } else if (p.folded) {
      badgeClass = "tp-badge-fold";
      badgeText = "PACK";
    } else if (p.allIn) {
      badgeClass = "tp-badge-allin";
      badgeText = "ALL-IN";
    } else if (p.hasSeen) {
      badgeClass = "tp-badge-seen";
      badgeText = "SEEN";
    }

    const aiBadge = !p.isHuman && p.personality && Config.AI_PERSONALITIES[p.personality]
      ? `<span class="tp-ai-tag" title="${escapeHtml(Config.AI_PERSONALITIES[p.personality].name)} AI">${escapeHtml(Config.AI_PERSONALITIES[p.personality].badge)}</span>`
      : "";

    const cardsHtml = p.eliminated || p.folded
      ? ""
      : p.hand.length === 3
        ? p.hand.map((c) => renderMiniCard(c, !exposeCards)).join("")
        : "";

    return `
      <article class="${classes.join(" ")}" id="seat-${p.seat}" data-seat="${p.seat}" aria-label="${escapeHtml(p.name)}">
        <div class="tp-opp-head">
          <div class="tp-avatar-box">
            <span class="tp-avatar" aria-hidden="true">${escapeHtml(p.avatar)}</span>
            ${isDealer ? '<span class="tp-dealer-badge" title="Dealer">D</span>' : ""}
          </div>
          <div class="tp-opp-meta">
            <div class="tp-opp-name-row">
              <span class="tp-opp-name">${escapeHtml(p.name)}</span>
              ${aiBadge}
            </div>
            <div class="tp-opp-chips">
              <span>${p.chips}</span>
              <span class="tp-opp-in">In: ${p.roundContribution}</span>
            </div>
          </div>
        </div>
        <div class="tp-opp-status-row">
          <span class="tp-state-badge ${badgeClass}">${badgeText}</span>
          <span class="tp-opp-last">${escapeHtml(p.lastAction || "")}</span>
        </div>
        ${cardsHtml ? `<div class="tp-opp-cards">${cardsHtml}</div>` : ""}
      </article>`;
  }

  /* --------------------------------------------------------------------------
     Main Render Pass
     -------------------------------------------------------------------------- */
  function render() {
    if (!state) return;

    const viewerSeat = getViewerSeat();
    const viewer = state.players[viewerSeat] || state.players[0];
    const hideForPrivacy = seatNeedsPrivacyCurtain();

    // Header tags & HUD
    const modeTag = $("header-mode-tag");
    if (modeTag) {
      modeTag.textContent =
        state.mode === "local"
          ? "Local " + state.players.length + "P"
          : state.mode === "practice"
            ? "Practice"
            : state.difficulty.toUpperCase() + " AI";
    }
    $("hud-round").textContent = String(state.roundNumber);
    $("hud-boot").textContent = String(state.bootAmount);
    $("hud-stake").textContent = String(state.currentStake);
    $("hud-pot").textContent = String(state.pot);
    $("center-pot").textContent = String(state.pot);

    // Sound icon
    const sBtn = $("btn-sound");
    sBtn.setAttribute("aria-pressed", settings.soundEnabled ? "true" : "false");
    sBtn.setAttribute("aria-label", settings.soundEnabled ? "Turn sound off" : "Turn sound on");
    $("sound-icon").innerHTML = settings.soundEnabled ? "&#128266;" : "&#128263;";

    // Side pots indicator
    const sidePotsEl = $("side-pots");
    if (state.sidePots && state.sidePots.length > 1) {
      sidePotsEl.hidden = false;
      sidePotsEl.innerHTML = state.sidePots
        .map((sp, i) => `<span class="tp-side-pot-pill">${i === 0 ? "Main" : "Side " + i}: ${sp.amount}</span>`)
        .join("");
    } else {
      sidePotsEl.hidden = true;
      sidePotsEl.innerHTML = "";
    }

    // Recent action feed
    const feedEl = $("last-feed");
    feedEl.innerHTML = state.actionLog
      .slice(0, 2)
      .map((item) => `<div class="tp-feed-line">${escapeHtml(item.text)}</div>`)
      .join("");

    // Status message
    const statusText = $("status-text");
    if (state.phase === "playing") {
      const turnPlayer = state.players[state.currentSeat];
      if (hideForPrivacy) {
        statusText.textContent = "Pass device to " + turnPlayer.name + "…";
      } else if (turnPlayer.isHuman) {
        statusText.textContent =
          state.mode === "local"
            ? turnPlayer.name + "'s turn — choose an action"
            : turnPlayer.hasSeen
              ? "Your turn (Seen) — Chaal, Raise, or Pack"
              : "Your turn (Blind) — Play Blind or See Cards";
      } else {
        statusText.textContent = turnPlayer.name + " is thinking…";
      }
    } else if (state.phase === "sideshow-pending" && state.pendingSideshow) {
      const req = state.players[state.pendingSideshow.requesterSeat];
      const tgt = state.players[state.pendingSideshow.targetSeat];
      statusText.textContent = req.name + " requested a Sideshow with " + tgt.name + "…";
    } else if (state.phase === "round-end" && state.outcome) {
      statusText.textContent = state.outcome.message;
    } else {
      statusText.textContent = "Configure your table to start playing Teen Patti!";
    }

    // Arrange opponents clockwise starting after viewerSeat
    const opponents = [];
    for (let step = 1; step < state.players.length; step++) {
      opponents.push(state.players[(viewerSeat + step) % state.players.length]);
    }
    const slots = assignOpponentSlots(opponents);
    const exposeRoundEnd = state.phase === "round-end" && state.outcome && state.outcome.reason !== "fold-win";

    $("opponents-top").innerHTML = slots.top
      .map((p) => renderOpponentCard(p, exposeRoundEnd && p.revealedAtShow))
      .join("");
    $("opponents-left").innerHTML = slots.left
      .map((p) => renderOpponentCard(p, exposeRoundEnd && p.revealedAtShow))
      .join("");
    $("opponents-right").innerHTML = slots.right
      .map((p) => renderOpponentCard(p, exposeRoundEnd && p.revealedAtShow))
      .join("");

    // Hero (viewer) profile
    const heroProf = $("hero-profile");
    heroProf.classList.toggle("is-active", state.phase === "playing" && state.currentSeat === viewer.seat);
    heroProf.classList.toggle("is-folded", viewer.folded);
    $("hero-avatar").textContent = viewer.avatar;
    $("hero-name").textContent = viewer.name;
    $("hero-dealer").hidden = state.dealerSeat !== viewer.seat;
    $("hero-chips").textContent = String(viewer.chips);
    $("hero-contrib").textContent = "In: " + viewer.roundContribution;

    const hBadge = $("hero-state-badge");
    if (viewer.eliminated) {
      hBadge.className = "tp-state-badge tp-badge-fold";
      hBadge.textContent = "OUT";
    } else if (viewer.folded) {
      hBadge.className = "tp-state-badge tp-badge-fold";
      hBadge.textContent = "PACKED";
    } else if (viewer.allIn) {
      hBadge.className = "tp-state-badge tp-badge-allin";
      hBadge.textContent = "ALL-IN";
    } else if (viewer.hasSeen) {
      hBadge.className = "tp-state-badge tp-badge-seen";
      hBadge.textContent = "SEEN";
    } else {
      hBadge.className = "tp-state-badge tp-badge-blind";
      hBadge.textContent = "BLIND";
    }

    // Hero 3 cards (never revealed if privacy curtain is active!)
    const cardsContainer = $("hero-cards");
    const showFace = !hideForPrivacy && (viewer.hasSeen || (state.phase === "round-end" && viewer.revealedAtShow));
    const displayCards =
      viewer.hand && viewer.hand.length === 3
        ? settings.autoSortCards && showFace
          ? Rules.sortCards(viewer.hand)
          : viewer.hand
        : [];

    cardsContainer.innerHTML = displayCards
      .map((card, idx) => {
        const sym = suitSymbol(card.suit);
        const cls = suitColorClass(card.suit);
        const sel = showFace && selectedCardIndices.has(idx);
        const classes = ["tp-card"];
        if (showFace) classes.push("is-flipped");
        if (sel) classes.push("is-selected");
        const ariaLabel = showFace
          ? `${card.rank} of ${card.suit}`
          : "Face-down card — tap See Cards to reveal";
        return `
          <button type="button" class="${classes.join(" ")}" data-card-idx="${idx}" aria-label="${escapeHtml(ariaLabel)}">
            <span class="tp-card-face tp-card-back" aria-hidden="true"></span>
            <span class="tp-card-face tp-card-front ${cls}">
              <span class="tp-card-corner">
                <span class="tp-card-rank">${escapeHtml(card.rank)}</span>
                <span class="tp-card-suit-sm">${sym}</span>
              </span>
              <span class="tp-card-center" aria-hidden="true">${sym}</span>
              <span class="tp-card-corner tp-card-corner-bot" aria-hidden="true">
                <span class="tp-card-rank">${escapeHtml(card.rank)}</span>
                <span class="tp-card-suit-sm">${sym}</span>
              </span>
            </span>
          </button>`;
      })
      .join("");

    // Hand rank badge (visible only when cards are face up)
    const rankBadge = $("hand-rank-badge");
    if (showFace && viewer.handEval) {
      rankBadge.hidden = false;
      rankBadge.innerHTML = `${escapeHtml(viewer.handEval.label)}<span class="tp-hand-rank-hindi">${escapeHtml(viewer.handEval.categoryHindi)}</span>`;
    } else {
      rankBadge.hidden = true;
      rankBadge.innerHTML = "";
    }

    // Practice / Tutorial Hints
    const hintBar = $("hint-bar");
    const showHints =
      !hideForPrivacy &&
      (state.mode === "practice" || settings.showTutorialHints) &&
      (state.phase === "playing" || state.phase === "sideshow-pending") &&
      state.currentSeat === viewer.seat;

    if (showHints) {
      const view = Engine.createPlayerView(state, viewerSeat);
      const hint = AI.getPracticeHint(view);
      if (hint) {
        hintBar.hidden = false;
        $("hint-action").textContent = "Hint: " + hint.action + " —";
        $("hint-detail").textContent = hint.detail;
      } else {
        hintBar.hidden = true;
      }
    } else {
      hintBar.hidden = true;
    }

    // Update Action Buttons (only show currently legal actions!)
    renderActionButtons(viewerSeat, hideForPrivacy);

    // Local Multiplayer Privacy Overlay
    if (hideForPrivacy) {
      const activeP = state.players[viewerSeat];
      $("privacy-title").textContent = "Pass to " + activeP.name;
      $("privacy-desc").innerHTML = `Hand the device to <strong>${escapeHtml(activeP.name)}</strong>. Private cards are hidden until they tap ready.`;
      openModal("privacy-overlay");
    } else {
      closeModal("privacy-overlay");
    }
  }

  function renderActionButtons(viewerSeat, hideForPrivacy) {
    const isMyTurn =
      state &&
      state.phase === "playing" &&
      !hideForPrivacy &&
      !actionLock &&
      state.currentSeat === viewerSeat &&
      state.players[viewerSeat].isHuman;

    const legal = isMyTurn
      ? Engine.getLegalActions(state, viewerSeat)
      : {
          canSee: false,
          canBlind: false,
          canChaal: false,
          canRaise: false,
          canPack: false,
          canSideshow: false,
          canShow: false,
          canAllIn: false,
          callAmount: 0,
          raiseAmount: 0,
          showCost: 0
        };

    const setBtn = (id, show, enabled, subText) => {
      const btn = $(id);
      if (!btn) return;
      btn.hidden = !show;
      btn.disabled = !enabled;
      if (subText !== undefined) {
        const sub = btn.querySelector(".tp-act-sub");
        if (sub) sub.textContent = subText;
      }
    };

    if (!isMyTurn) {
      // Keep compact disabled layout showing current phase cleanly
      setBtn("act-see", false, false);
      setBtn("act-blind", true, false, "—");
      setBtn("act-chaal", false, false);
      setBtn("act-raise", false, false);
      setBtn("act-sideshow", false, false);
      setBtn("act-show", false, false);
      setBtn("act-pack", true, false, "Wait");
      return;
    }

    setBtn("act-see", legal.canSee, legal.canSee, "Peek (free)");
    setBtn(
      "act-blind",
      legal.canBlind,
      legal.canBlind,
      legal.canAllIn ? "All-in " + legal.callAmount : String(legal.callAmount)
    );
    setBtn(
      "act-chaal",
      legal.canChaal,
      legal.canChaal,
      legal.canAllIn ? "All-in " + legal.callAmount : String(legal.callAmount)
    );
    const raiseLbl = $("lbl-raise");
    if (raiseLbl) raiseLbl.textContent = legal.isBlindTurn ? "Blind 2×" : "Raise 2×";
    setBtn("act-raise", legal.canRaise, legal.canRaise, String(legal.raiseAmount));
    setBtn(
      "act-sideshow",
      legal.canSideshow,
      legal.canSideshow,
      legal.sideshowTargetSeat >= 0
        ? "vs " + state.players[legal.sideshowTargetSeat].name + " (" + legal.callAmount + ")"
        : String(legal.callAmount)
    );
    setBtn("act-show", legal.canShow, legal.canShow, "Pay " + legal.showCost);
    setBtn("act-pack", legal.canPack, legal.canPack, "Fold");
  }

  /* --------------------------------------------------------------------------
     Countdown Timer (optional setting)
     -------------------------------------------------------------------------- */
  function startCountdownIfNeeded() {
    stopCountdown();
    const limit = Number(settings.turnTimeoutSec) || 0;
    if (!state || limit <= 0 || state.phase !== "playing") return;
    if (seatNeedsPrivacyCurtain()) return;
    const active = state.players[state.currentSeat];
    if (!active || !active.isHuman) return;

    countdownRemaining = limit;
    const wrap = $("timer-wrap");
    const fill = $("timer-fill");
    const sec = $("timer-sec");
    wrap.hidden = false;
    fill.style.width = "100%";
    sec.textContent = countdownRemaining + "s";

    countdownTimer = setInterval(() => {
      if (!state || state.phase !== "playing") {
        stopCountdown();
        return;
      }
      countdownRemaining -= 1;
      const pct = Math.max(0, (countdownRemaining / limit) * 100);
      fill.style.width = pct + "%";
      sec.textContent = Math.max(0, countdownRemaining) + "s";
      if (countdownRemaining <= 5 && countdownRemaining > 0) {
        Audio.playTick();
      }
      if (countdownRemaining <= 0) {
        stopCountdown();
        handleTimeout(active.seat);
      }
    }, 1000);
  }

  function handleTimeout(seat) {
    if (!state || state.phase !== "playing" || state.currentSeat !== seat) return;
    const legal = Engine.getLegalActions(state, seat);
    if (settings.rules.turnTimeoutAction === "auto-call") {
      if (legal.canBlind) executePlayerAction(seat, "blind", true);
      else if (legal.canChaal) executePlayerAction(seat, "chaal", true);
      else executePlayerAction(seat, "pack", true);
    } else {
      executePlayerAction(seat, "pack", true);
    }
  }

  /* --------------------------------------------------------------------------
     Turn Flow, AI Scheduling & Action Execution
     -------------------------------------------------------------------------- */
  function scheduleNextStep() {
    clearTimers();
    if (!state) return;

    if (state.phase === "round-end") {
      render();
      handleRoundEnd();
      return;
    }

    if (state.phase === "sideshow-pending" && state.pendingSideshow) {
      const target = state.players[state.pendingSideshow.targetSeat];
      render();
      if (target.isHuman) {
        if (!seatNeedsPrivacyCurtain()) {
          showSideshowRequestDialog();
        }
      } else {
        aiTimer = setTimeout(() => {
          if (!state || state.phase !== "sideshow-pending") return;
          const view = Engine.createPlayerView(state, target.seat);
          const decision = AI.decideAction(view);
          const accepted = decision.type === "sideshow-accept";
          const res = Engine.resolveSideshow(state, target.seat, accepted);
          Audio.playSideshow();
          showSideshowOutcomeIfRelevant(res.result);
        }, getSpeed().aiDelayMs);
      }
      return;
    }

    if (state.phase === "playing") {
      render();
      const active = state.players[state.currentSeat];
      if (!active.isHuman) {
        aiTimer = setTimeout(() => runAiTurn(active.seat), getSpeed().aiDelayMs);
      } else {
        startCountdownIfNeeded();
      }
    }
  }

  function runAiTurn(seat) {
    if (!state || state.phase !== "playing" || state.currentSeat !== seat) return;
    const player = state.players[seat];
    if (player.isHuman) return;

    const view = Engine.createPlayerView(state, seat);
    const decision = AI.decideAction(view);

    if (decision.type === "see") {
      const res = Engine.seeCards(state, seat);
      if (res.ok) {
        Audio.playFlip();
        render();
        // After seeing cards, AI decides its betting move shortly after
        aiTimer = setTimeout(() => {
          if (!state || state.phase !== "playing" || state.currentSeat !== seat) return;
          const seenView = Engine.createPlayerView(state, seat);
          const nextDecision = AI.decideAction(seenView);
          const actType = nextDecision.type === "see" ? (seenView.legal.canChaal ? "chaal" : "pack") : nextDecision.type;
          commitAction(seat, actType);
        }, Math.max(220, Math.round(getSpeed().aiDelayMs * 0.72)));
      }
      return;
    }

    commitAction(seat, decision.type);
  }

  function commitAction(seat, type) {
    const seatEl = $(seat === getViewerSeat() ? "hero-profile" : "seat-" + seat);
    const res = Engine.performAction(state, seat, type);
    if (!res.ok) {
      announce(res.error || "Invalid move");
      render();
      return res;
    }

    if (type === "pack") Audio.playPack();
    else if (type === "sideshow") Audio.playSideshow();
    else if (type === "blind" || type === "chaal" || type === "raise" || type === "all-in" || type === "show") {
      Audio.playChip();
      spawnFlyingChip(seatEl);
    }

    selectedCardIndices.clear();
    scheduleNextStep();
    return res;
  }

  function executePlayerAction(seat, type, skipConfirm) {
    if (!state || state.phase !== "playing" || actionLock) return;
    if (state.currentSeat !== seat) return;
    const legal = Engine.getLegalActions(state, seat);

    if (type === "see") {
      actionLock = true;
      const res = Engine.seeCards(state, seat);
      if (res.ok) Audio.playFlip();
      render();
      setTimeout(() => {
        actionLock = false;
        render();
      }, 160);
      return;
    }

    if (type === "pack" && settings.confirmPack && !skipConfirm) {
      askConfirm(
        "Pack / Fold?",
        "Your contributed chips (" + state.players[seat].roundContribution + ") stay in the pot and you exit this round.",
        "Pack",
        () => executePlayerAction(seat, "pack", true)
      );
      return;
    }

    if (type === "show" && settings.confirmShow && !skipConfirm) {
      askConfirm(
        "Call Show?",
        "Pay " + legal.showCost + " chips to reveal both hands. On an exact tie, the player requesting Show loses.",
        "Pay " + legal.showCost + " & Show",
        () => executePlayerAction(seat, "show", true)
      );
      return;
    }

    stopCountdown();
    actionLock = true;
    commitAction(seat, type);
    setTimeout(() => {
      actionLock = false;
      renderActionButtons(getViewerSeat(), seatNeedsPrivacyCurtain());
    }, 150);
  }

  /* --------------------------------------------------------------------------
     Sideshow Dialogs
     -------------------------------------------------------------------------- */
  function showSideshowRequestDialog() {
    const pending = state.pendingSideshow;
    if (!pending) return;
    const req = state.players[pending.requesterSeat];
    const tgt = state.players[pending.targetSeat];
    $("sideshow-title").textContent = "Sideshow Request";
    $("sideshow-desc").innerHTML = `<strong>${escapeHtml(req.name)}</strong> asks <strong>${escapeHtml(tgt.name)}</strong> for a private Sideshow comparison. The weaker hand packs.`;
    $("sideshow-hands").hidden = true;
    $("sideshow-hands").innerHTML = "";
    $("sideshow-actions").hidden = false;
    $("btn-sideshow-decline").hidden = !state.rules.sideshowCanDecline;
    $("sideshow-ok-wrap").hidden = true;
    openModal("sideshow-modal");
  }

  function showSideshowOutcomeIfRelevant(result) {
    if (!result) {
      scheduleNextStep();
      return;
    }
    const viewer = getViewerSeat();
    const involved = result.requesterSeat === viewer || result.targetSeat === viewer || state.mode === "local";
    if (!involved) {
      render();
      aiTimer = setTimeout(() => scheduleNextStep(), Math.max(400, Math.round(getSpeed().showHoldMs * 0.55)));
      return;
    }

    $("sideshow-title").textContent = result.accepted ? "Sideshow Result" : "Sideshow Declined";
    $("sideshow-desc").textContent = result.message;
    $("sideshow-actions").hidden = true;
    $("sideshow-ok-wrap").hidden = false;

    const handsEl = $("sideshow-hands");
    if (result.accepted) {
      const req = state.players[result.requesterSeat];
      const tgt = state.players[result.targetSeat];
      handsEl.hidden = false;
      handsEl.innerHTML = `
        <div class="tp-ss-box ${result.winnerSeat === req.seat ? "is-winner" : ""}">
          <strong>${escapeHtml(req.name)}</strong>
          <div class="tp-ss-cards">${result.requesterHand.map((c) => renderMiniCard(c, false)).join("")}</div>
          <div class="tp-sd-rank">${escapeHtml(result.requesterEval.label)}</div>
        </div>
        <div class="tp-ss-box ${result.winnerSeat === tgt.seat ? "is-winner" : ""}">
          <strong>${escapeHtml(tgt.name)}</strong>
          <div class="tp-ss-cards">${result.targetHand.map((c) => renderMiniCard(c, false)).join("")}</div>
          <div class="tp-sd-rank">${escapeHtml(result.targetEval.label)}</div>
        </div>`;
    } else {
      handsEl.hidden = true;
      handsEl.innerHTML = "";
    }
    openModal("sideshow-modal");
    render();
  }

  /* --------------------------------------------------------------------------
     Round End / Showdown Presentation & Stats Recording
     -------------------------------------------------------------------------- */
  function handleRoundEnd() {
    stopCountdown();
    const outcome = state.outcome;
    if (!outcome) return;

    const roundKey = state.roundNumber + ":" + outcome.pot + ":" + outcome.reason;
    if (lastRecordedRoundKey !== roundKey) {
      lastRecordedRoundKey = roundKey;
      Storage.recordRound(state, 0);
    }

    const humanWon = state.players[0] && state.players[0].isWinner;
    if (humanWon) {
      Audio.playWin();
      launchConfetti();
    } else {
      Audio.playLose();
    }

    const banner = $("round-banner");
    banner.classList.toggle("is-win", Boolean(humanWon));
    $("round-trophy").innerHTML = humanWon ? "&#127942;" : "&#127183;";
    $("round-title").textContent = humanWon ? "You Won!" : "Round Complete";
    $("round-message").textContent = outcome.message;

    const showCards = outcome.reason !== "fold-win";
    const grid = $("showdown-grid");
    grid.innerHTML = state.players
      .filter((p) => !p.eliminated)
      .map((p) => {
        const net = p.winAmount - p.roundContribution;
        const deltaText = net >= 0 ? "+" + net : String(net);
        const expose = showCards && p.revealedAtShow;
        const status = p.isWinner
          ? "WINNER"
          : p.folded
            ? "Packed"
            : "Lost";
        return `
          <div class="tp-sd-player ${p.isWinner ? "is-winner" : ""} ${p.folded ? "is-folded" : ""}">
            <strong>${escapeHtml(p.avatar)} ${escapeHtml(p.name)}</strong>
            <div class="tp-sd-cards">${p.hand.map((c) => renderMiniCard(c, !expose)).join("")}</div>
            <span class="tp-sd-rank">${escapeHtml(expose && p.handEval ? p.handEval.label : status)}</span>
            <span class="tp-sd-delta" style="color:${net >= 0 ? "#135237" : "#881f1c"}">${deltaText} chips</span>
          </div>`;
      })
      .join("");

    const nextBtn = $("btn-next-round");
    if (state.sessionOver) {
      nextBtn.textContent = "New Match (Reset Chips)";
    } else if (state.mode === "ai" && state.players[0].chips <= 0) {
      nextBtn.textContent = "Rebuy & Continue";
    } else {
      nextBtn.textContent = "Deal Next Round";
    }

    openModal("round-modal");
  }

  /* --------------------------------------------------------------------------
     Session Lifecycle
     -------------------------------------------------------------------------- */
  function startNewSession() {
    clearTimers();
    closeAllModals();
    selectedCardIndices.clear();
    privacyUnlockedForTurn = -1;
    lastRecordedRoundKey = "";
    state = Engine.createSession(settings);
    beginNextRound();
  }

  function beginNextRound() {
    clearTimers();
    closeModal("round-modal");
    selectedCardIndices.clear();
    privacyUnlockedForTurn = -1;

    if (!state) {
      startNewSession();
      return;
    }

    if (state.sessionOver) {
      startNewSession();
      return;
    }

    if (state.mode === "ai" && state.players[0].chips <= 0) {
      // Friendly virtual chip rebuy
      state.players[0].chips = state.startingChips;
      state.players[0].eliminated = false;
      state.humanBusted = false;
    }

    Audio.playShuffle();
    const res = Engine.startRound(state);
    if (!res.ok && res.gameOver) {
      startNewSession();
      return;
    }
    Audio.playDeal();
    announce("Round " + state.roundNumber + " started. Boot " + state.bootAmount + " chips.");
    scheduleNextStep();
  }

  /* --------------------------------------------------------------------------
     Populate Setup / Settings / Rules / Stats Modals
     -------------------------------------------------------------------------- */
  function updateSetupVisibility() {
    const isLocal = setupMode === "local";
    $("setup-ai-count-wrap").hidden = isLocal;
    $("setup-difficulty-wrap").hidden = isLocal;
    $("setup-local-count-wrap").hidden = !isLocal;

    const descMap = {
      ai: "Play against 2–5 distinct AI personalities (Aggressive, Conservative, Balanced, Bluffer, Unpredictable).",
      local: "Pass-and-play for 2–6 friends on one device with a privacy screen between every turn.",
      practice: "Learn Teen Patti with zero betting pressure, live hand-ranking explanations, and smart hints."
    };
    $("setup-mode-desc").textContent = descMap[setupMode] || descMap.ai;

    document.querySelectorAll("#setup-mode-group .tp-seg").forEach((btn) => {
      const active = btn.getAttribute("data-mode") === setupMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function openSetupModal() {
    setupMode = settings.mode || "ai";
    $("setup-ai-count").value = String(settings.aiCount);
    $("setup-local-count").value = String(settings.localPlayerCount);
    $("setup-difficulty").value = settings.difficulty;
    $("setup-chips").value = String(settings.startingChips);
    $("setup-boot").value = String(settings.bootAmount);
    updateSetupVisibility();
    openModal("setup-modal");
  }

  function openSettingsModal() {
    $("set-player-name").value = settings.playerName;
    $("set-ai-count").value = String(settings.aiCount);
    $("set-difficulty").value = settings.difficulty;
    $("set-chips").value = String(settings.startingChips);
    $("set-boot").value = String(settings.bootAmount);
    $("set-max-bet").value = String(settings.rules.maxBetMultiplier);
    $("set-a23").value = settings.rules.a23Rule;
    $("set-max-blind").value = String(settings.rules.maxConsecutiveBlinds);
    $("set-timeout").value = String(settings.turnTimeoutSec);
    $("set-timeout-action").value = settings.rules.turnTimeoutAction;
    $("set-speed").value = settings.animSpeed;
    $("set-blind-enabled").checked = settings.rules.blindEnabled;
    $("set-sideshow-enabled").checked = settings.rules.sideshowEnabled;
    $("set-sideshow-decline").checked = settings.rules.sideshowCanDecline;
    $("set-show-enabled").checked = settings.rules.showEnabled;
    $("set-seen-show-blind").checked = settings.rules.allowSeenShowAgainstBlind;
    $("set-all-in").checked = settings.rules.allInEnabled;
    $("set-sound").checked = settings.soundEnabled;
    $("set-anim").checked = settings.animationsEnabled;
    $("set-autosort").checked = settings.autoSortCards;
    $("set-hints").checked = settings.showTutorialHints;
    $("set-confirm-pack").checked = settings.confirmPack;
    $("set-confirm-show").checked = settings.confirmShow;
    openModal("settings-modal");
  }

  function openRulesModal() {
    const a23 = (settings.rules && settings.rules.a23Rule) || "a23-second";
    const list = Rules.getRankingGuide(a23);
    $("rules-rank-list").innerHTML = list
      .map(
        (item) => `
        <div class="tp-rank-item">
          <span class="tp-rank-num">${item.rank}</span>
          <div>
            <strong>${escapeHtml(item.name)}</strong> (${escapeHtml(item.hindi)})<br>
            <span>${escapeHtml(item.desc)}</span>
          </div>
          <span class="tp-rank-ex">${escapeHtml(item.example)}</span>
        </div>`
      )
      .join("");
    openModal("rules-modal");
  }

  function openStatsModal() {
    const stats = Storage.loadStats();
    const history = Storage.loadHistory();
    const winPct = stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

    $("stats-grid").innerHTML = `
      <div class="tp-stat-tile"><strong>${stats.gamesPlayed}</strong><span>Games Played</span></div>
      <div class="tp-stat-tile"><strong>${stats.wins} (${winPct}%)</strong><span>Wins</span></div>
      <div class="tp-stat-tile"><strong>${stats.losses}</strong><span>Losses</span></div>
      <div class="tp-stat-tile"><strong>${stats.totalChipsWon}</strong><span>Chips Won</span></div>
      <div class="tp-stat-tile"><strong>${stats.totalChipsLost}</strong><span>Chips Lost</span></div>
      <div class="tp-stat-tile"><strong>${stats.bestStreak}</strong><span>Best Streak</span></div>
      <div class="tp-stat-tile"><strong>${stats.successfulBluffs}</strong><span>Bluffs Won</span></div>
      <div class="tp-stat-tile"><strong>${stats.roundsPlayed}</strong><span>Rounds</span></div>
      <div class="tp-stat-tile"><strong style="font-size:0.78rem">${escapeHtml(stats.bestHandLabel)}</strong><span>Best Hand</span></div>`;

    $("history-list").innerHTML = history.length
      ? history
          .slice(0, 15)
          .map(
            (h) => `
          <div class="tp-hist-row">
            <span>Rnd ${h.round} &bull; ${escapeHtml(h.hand)}</span>
            <span class="${h.won ? "tp-hist-win" : "tp-hist-loss"}">${h.won ? "WIN" : "LOSS"} (${h.net >= 0 ? "+" : ""}${h.net})</span>
          </div>`
          )
          .join("")
      : '<div class="tp-hist-row"><span>No completed rounds recorded yet.</span></div>';

    openModal("stats-modal");
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Header controls
    $("btn-sound").addEventListener("click", () => {
      settings.soundEnabled = !settings.soundEnabled;
      Audio.setSoundEnabled(settings.soundEnabled, true);
      settings = Storage.saveSettings(settings);
      if (settings.soundEnabled) Audio.playClick();
      render();
    });

    $("btn-help").addEventListener("click", () => {
      Audio.playClick();
      openRulesModal();
    });
    $("btn-stats").addEventListener("click", () => {
      Audio.playClick();
      openStatsModal();
    });
    $("btn-settings").addEventListener("click", () => {
      Audio.playClick();
      openSettingsModal();
    });
    $("btn-new-round").addEventListener("click", () => {
      if (!state) return;
      askConfirm("Start New Round?", "Abandon the current round and deal fresh cards?", "Deal Fresh", () => beginNextRound());
    });

    // Action bar buttons
    $("action-bar").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn || btn.disabled || !state) return;
      const action = btn.getAttribute("data-action");
      executePlayerAction(getViewerSeat(), action, false);
    });

    // Card click: select/highlight if face up, or peek if face down & allowed
    $("hero-cards").addEventListener("click", (e) => {
      const cardBtn = e.target.closest(".tp-card");
      if (!cardBtn || !state) return;
      const viewerSeat = getViewerSeat();
      const viewer = state.players[viewerSeat];
      if (!viewer.hasSeen) {
        if (state.currentSeat === viewerSeat && state.rules.blindEnabled) {
          executePlayerAction(viewerSeat, "see", false);
        }
        return;
      }
      const idx = Number(cardBtn.getAttribute("data-card-idx"));
      if (selectedCardIndices.has(idx)) selectedCardIndices.delete(idx);
      else selectedCardIndices.add(idx);
      Audio.playClick();
      render();
    });

    // Local privacy ready button
    $("btn-privacy-ready").addEventListener("click", () => {
      Audio.playClick();
      privacyUnlockedForTurn = privacyKeyNow();
      closeModal("privacy-overlay");
      render();
      if (state && state.phase === "sideshow-pending" && state.pendingSideshow) {
        showSideshowRequestDialog();
      } else {
        startCountdownIfNeeded();
      }
    });

    // Setup modal
    document.querySelectorAll("#setup-mode-group .tp-seg").forEach((btn) => {
      btn.addEventListener("click", () => {
        setupMode = btn.getAttribute("data-mode");
        updateSetupVisibility();
      });
    });

    $("btn-setup-rules").addEventListener("click", () => openRulesModal());
    $("btn-start-game").addEventListener("click", () => {
      const nextChips = Number($("setup-chips").value) || 1000;
      const nextBoot = Math.min(Math.floor(nextChips / 5), Number($("setup-boot").value) || 10);
      settings = Storage.saveSettings({
        ...settings,
        mode: setupMode,
        aiCount: Number($("setup-ai-count").value) || 3,
        localPlayerCount: Number($("setup-local-count").value) || 4,
        difficulty: $("setup-difficulty").value || "medium",
        startingChips: nextChips,
        bootAmount: nextBoot
      });
      startNewSession();
    });

    // Settings modal
    $("btn-open-setup").addEventListener("click", () => {
      closeModal("settings-modal");
      openSetupModal();
    });

    $("btn-save-settings").addEventListener("click", () => {
      const prevMode = settings.mode;
      const prevChips = settings.startingChips;
      const prevBoot = settings.bootAmount;
      const prevAiCount = settings.aiCount;
      const nextChips = Number($("set-chips").value) || 1000;
      const nextBoot = Math.min(Math.floor(nextChips / 5), Number($("set-boot").value) || 10);

      settings = Storage.saveSettings({
        ...settings,
        playerName: $("set-player-name").value.trim() || "You",
        aiCount: Number($("set-ai-count").value) || 3,
        difficulty: $("set-difficulty").value || "medium",
        startingChips: nextChips,
        bootAmount: nextBoot,
        turnTimeoutSec: Number($("set-timeout").value) || 0,
        animSpeed: $("set-speed").value || "normal",
        soundEnabled: $("set-sound").checked,
        animationsEnabled: $("set-anim").checked,
        autoSortCards: $("set-autosort").checked,
        showTutorialHints: $("set-hints").checked,
        confirmPack: $("set-confirm-pack").checked,
        confirmShow: $("set-confirm-show").checked,
        rules: {
          a23Rule: $("set-a23").value,
          blindEnabled: $("set-blind-enabled").checked,
          maxConsecutiveBlinds: Number($("set-max-blind").value),
          sideshowEnabled: $("set-sideshow-enabled").checked,
          sideshowCanDecline: $("set-sideshow-decline").checked,
          showEnabled: $("set-show-enabled").checked,
          allowSeenShowAgainstBlind: $("set-seen-show-blind").checked,
          allInEnabled: $("set-all-in").checked,
          maxBetMultiplier: Number($("set-max-bet").value),
          potLimitMultiplier: settings.rules.potLimitMultiplier,
          turnTimeoutAction: $("set-timeout-action").value
        }
      });

      Audio.setSoundEnabled(settings.soundEnabled, true);
      closeModal("settings-modal");

      // Restart session if structural table settings changed; otherwise apply live
      if (!state || prevChips !== nextChips || prevBoot !== nextBoot || prevAiCount !== settings.aiCount || prevMode !== settings.mode) {
        startNewSession();
      } else {
        state.difficulty = settings.difficulty;
        state.rules = Engine.cloneRules(settings.rules);
        state.maxBetLimit = state.bootAmount * state.rules.maxBetMultiplier;
        if (state.players[0]) state.players[0].name = settings.playerName;
        render();
        startCountdownIfNeeded();
      }
    });

    // Sideshow modal buttons
    $("btn-sideshow-accept").addEventListener("click", () => {
      if (!state || !state.pendingSideshow) return;
      const targetSeat = state.pendingSideshow.targetSeat;
      const res = Engine.resolveSideshow(state, targetSeat, true);
      Audio.playSideshow();
      showSideshowOutcomeIfRelevant(res.result);
    });
    $("btn-sideshow-decline").addEventListener("click", () => {
      if (!state || !state.pendingSideshow) return;
      const targetSeat = state.pendingSideshow.targetSeat;
      const res = Engine.resolveSideshow(state, targetSeat, false);
      showSideshowOutcomeIfRelevant(res.result);
    });
    $("btn-sideshow-ok").addEventListener("click", () => {
      closeModal("sideshow-modal");
      scheduleNextStep();
    });

    // Confirm modal
    $("btn-confirm-cancel").addEventListener("click", () => {
      confirmCallback = null;
      closeModal("confirm-modal");
    });
    $("btn-confirm-ok").addEventListener("click", () => {
      const fn = confirmCallback;
      confirmCallback = null;
      closeModal("confirm-modal");
      if (typeof fn === "function") fn();
    });

    // Round end modal
    $("btn-next-round").addEventListener("click", () => beginNextRound());
    $("btn-round-setup").addEventListener("click", () => {
      closeModal("round-modal");
      openSetupModal();
    });

    // Stats reset
    $("btn-reset-stats").addEventListener("click", () => {
      askConfirm("Reset Statistics?", "This clears all saved Teen Patti wins, losses, streaks, and round history.", "Reset All", () => {
        Storage.clearStats();
        openStatsModal();
      });
    });

    // Generic close buttons
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
    });

    // Keyboard shortcuts (desktop convenience)
    document.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "escape") {
        ["rules-modal", "stats-modal", "settings-modal", "confirm-modal"].forEach(closeModal);
        return;
      }
      const anyModalOpen = ["setup-modal", "settings-modal", "rules-modal", "stats-modal", "sideshow-modal", "confirm-modal", "round-modal", "privacy-overlay"]
        .some((id) => !$(id).hidden);
      if (anyModalOpen) return;
      if (!state || state.phase !== "playing") return;

      const viewer = getViewerSeat();
      if (state.currentSeat !== viewer || !state.players[viewer].isHuman) return;

      if (key === "v") executePlayerAction(viewer, "see", false);
      else if (key === "b") executePlayerAction(viewer, "blind", false);
      else if (key === "c") executePlayerAction(viewer, "chaal", false);
      else if (key === "r") executePlayerAction(viewer, "raise", false);
      else if (key === "s") executePlayerAction(viewer, "sideshow", false);
      else if (key === "w") executePlayerAction(viewer, "show", false);
      else if (key === "p") executePlayerAction(viewer, "pack", false);
      else if (key === "h") openRulesModal();
    });
  }

  /* --------------------------------------------------------------------------
     Init & Service Worker Registration
     -------------------------------------------------------------------------- */
  function init() {
    bindEvents();
    if (root.GPG && root.GPG.recordRecentGame) {
      root.GPG.recordRecentGame("teen-patti");
    }
    if (root.GPG && root.GPG.registerSW) {
      root.GPG.registerSW("./service-worker.js", "./");
    }
    // Prepare initial table state behind setup modal so the UI looks crisp right away
    state = Engine.createSession(settings);
    render();
    openSetupModal();
  }

  // Expose minimal debug/test hook for Playwright verification
  root.TeenPattiApp = Object.freeze({
    getState: () => state,
    getSettings: () => settings,
    startNewSession,
    beginNextRound
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
