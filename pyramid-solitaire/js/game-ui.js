/* ============================================================================
   Pyramid Solitaire — Game UI Controller
   Connects PyramidEngine, CardManager, LevelManager, Storage, and Audio to
   the responsive Graph Paper DOM interface.
   ============================================================================ */
(function () {
  "use strict";

  const Deck = window.PyramidDeckManager;
  const Cards = window.PyramidCardManager;
  const Validator = window.PyramidMoveValidator;
  const Levels = window.PyramidLevelManager;
  const Storage = window.PyramidStorage;
  const Audio = window.PyramidAudio;
  const EngineFactory = window.PyramidEngine;

  const engine = EngineFactory.createEngine();

  let settings = Storage.loadSettings();
  let progress = Storage.loadProgress();
  let stats = Storage.loadStats();

  let currentHint = null;
  let invalidRefs = [];
  let toastTimer = null;
  let timerHandle = null;
  let isPaused = false;
  let activeTierFilter = "all";
  let lastDealAnim = false;
  let lastDrawCardId = null;
  let activeModalId = null;
  let confirmCallback = null;
  let hasRecordedResultForGame = false;
  let dragState = null;

  // DOM refs
  const el = (id) => document.getElementById(id);
  const dom = {
    body: document.body,
    stage: el("board-stage"),
    pyramidBoard: el("pyramid-board"),
    stockPile: el("stock-pile"),
    stockStack: el("stock-stack"),
    stockEmptyView: el("stock-empty-view"),
    stockRecycleGlyph: el("stock-recycle-glyph"),
    stockEmptyLabel: el("stock-empty-label"),
    stockCount: el("stock-count"),
    recycleMeta: el("recycle-meta"),
    wastePile: el("waste-pile"),
    wasteCards: el("waste-cards"),
    wasteEmptyView: el("waste-empty-view"),
    wasteMeta: el("waste-meta"),
    movesIndicatorText: el("moves-indicator-text"),
    movesDot: el("moves-dot"),
    hudModeBadge: el("hud-mode-badge"),
    hudLevelBadge: el("hud-level-badge"),
    hudScore: el("hud-score"),
    hudTimer: el("hud-timer"),
    hudTimerPill: el("hud-timer-pill"),
    hudLeft: el("hud-left"),
    hudMovesCount: el("hud-moves-count"),
    hudHintsLeft: el("hud-hints-left"),
    btnSound: el("btn-sound"),
    iconSoundOn: el("icon-sound-on"),
    iconSoundOff: el("icon-sound-off"),
    btnPause: el("btn-pause"),
    btnRestartTop: el("btn-restart-top"),
    btnUndo: el("btn-undo"),
    btnHint: el("btn-hint"),
    btnShuffleOrNew: el("btn-shuffle-or-new"),
    btnShuffleLabel: el("btn-shuffle-label"),
    btnSettings: el("btn-settings"),
    btnMenu: el("btn-menu"),
    relaxedHelper: el("relaxed-helper"),
    btnRelaxedShuffle: el("btn-relaxed-shuffle"),
    toast: el("toast"),
    dragLayer: el("drag-layer"),
    confettiCanvas: el("confetti-canvas"),
    srAnnouncer: el("sr-announcer")
  };

  function announce(msg) {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.announce) {
      window.GPG.a11y.announce(dom.srAnnouncer, msg);
    } else if (dom.srAnnouncer) {
      dom.srAnnouncer.textContent = msg;
    }
  }

  function showToast(msg, durationMs) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add("hidden");
      toastTimer = null;
    }, durationMs || 2200);
  }

  function formatTime(totalSec) {
    const s = Math.max(0, Math.floor(Number(totalSec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return String(m).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
  }

  function applyVisualSettings() {
    dom.body.dataset.bg = settings.background;
    dom.body.dataset.back = settings.cardBack;
    dom.body.dataset.face = settings.cardFace;
    dom.body.dataset.anim = settings.animationSpeed;
    Audio.setEnabled(settings.sound);
    dom.btnSound.setAttribute("aria-pressed", String(settings.sound));
    dom.btnSound.setAttribute("aria-label", settings.sound ? "Sound On" : "Sound Off");
    dom.iconSoundOn.hidden = !settings.sound;
    dom.iconSoundOff.hidden = settings.sound;
    dom.hudTimerPill.classList.toggle("hidden", !settings.showTimer);
  }

  /* ---------------- Dynamic Responsive Card Sizing ---------------- */
  function resizeLayout() {
    if (!dom.stage) return;
    const vpW = window.innerWidth;
    const vpH = window.innerHeight;
    const isLandscapeShort = vpH <= 500 && vpW > vpH;

    // Account for topbar (~54-60px), action bar (~52-58px), upper row (~100-140px)
    const stageRect = dom.stage.getBoundingClientRect();
    const availW = Math.max(280, stageRect.width - (isLandscapeShort ? 180 : 14));
    const availH = Math.max(220, stageRect.height - (isLandscapeShort ? 12 : 120));

    // Pyramid bottom row has 7 cards + 6 gaps
    const gapX = vpW <= 420 ? 3 : vpW <= 680 ? 5 : 8;
    const maxCardWFromWidth = Math.floor((availW - gapX * 6) / 7);

    // Total pyramid height = 6 * stepY + cardH, with stepY ≈ 0.43 * cardH, cardH = 1.38 * cardW
    // So totalH ≈ (6 * 0.43 + 1) * 1.38 * cardW = 4.94 * cardW
    const ratioH = 1.38;
    const overlapFactor = isLandscapeShort ? 0.36 : 0.42;
    const totalHeightFactor = (6 * overlapFactor + 1) * ratioH;
    const maxCardWFromHeight = Math.floor(availH / totalHeightFactor);

    let cardW = Math.min(maxCardWFromWidth, maxCardWFromHeight, 92);
    cardW = Math.max(38, cardW);

    // On portrait mobile ensure upper row fits gracefully alongside cards
    let cardH = Math.round(cardW * ratioH);
    let stepY = Math.round(cardH * overlapFactor);

    // Extra safety: if upper row + pyramid overflows vertically on short portrait screens, gently tighten stepY
    if (!isLandscapeShort) {
      const upperNeeded = cardH + 26;
      const pyrTotal = stepY * 6 + cardH;
      const maxTotal = stageRect.height - 16;
      if (upperNeeded + pyrTotal > maxTotal) {
        const spare = Math.max(120, maxTotal - upperNeeded);
        stepY = Math.max(Math.round(cardH * 0.28), Math.floor((spare - cardH) / 6));
      }
    }

    const radius = Math.max(5, Math.round(cardW * 0.11));
    const rankSize = Math.max(10, Math.round(cardW * 0.21));
    const suitSmSize = Math.max(8, Math.round(cardW * 0.16));
    const centerSize = Math.max(14, Math.round(cardW * 0.35));

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--card-w", cardW + "px");
    rootStyle.setProperty("--card-h", cardH + "px");
    rootStyle.setProperty("--card-radius", radius + "px");
    rootStyle.setProperty("--pyr-gap-x", gapX + "px");
    rootStyle.setProperty("--pyr-step-y", stepY + "px");
    rootStyle.setProperty("--rank-size", rankSize + "px");
    rootStyle.setProperty("--suit-sm-size", suitSmSize + "px");
    rootStyle.setProperty("--center-size", centerSize + "px");
  }

  /* ---------------- Timer ---------------- */
  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startTimer() {
    stopTimer();
    timerHandle = setInterval(() => {
      const st = engine.getState();
      if (!st || st.status !== "playing" || isPaused || activeModalId) return;
      engine.setElapsedSec(st.elapsedSec + 1);
      dom.hudTimer.textContent = formatTime(st.elapsedSec);
    }, 1000);
  }

  /* ---------------- Modal Helpers ---------------- */
  function openModal(id) {
    closeAllModals();
    const m = el(id);
    if (!m) return;
    m.classList.remove("hidden");
    activeModalId = id;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.trapFocus) {
      window.GPG.a11y.trapFocus(m, {
        onEscape: () => {
          if (id === "menu-modal" && engine.getState()) {
            closeModal(id);
          } else if (id === "pause-modal") {
            setPaused(false);
          } else if (id !== "menu-modal" && id !== "win-modal" && id !== "stuck-modal") {
            closeModal(id);
          }
        }
      });
    }
  }

  function closeModal(id) {
    const m = el(id);
    if (m) m.classList.add("hidden");
    if (activeModalId === id) {
      activeModalId = null;
      if (window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
        window.GPG.a11y.releaseFocus();
      }
    }
  }

  function closeAllModals() {
    ["menu-modal", "levels-modal", "pause-modal", "win-modal", "stuck-modal", "settings-modal", "stats-modal", "help-modal", "confirm-modal"].forEach((id) => {
      const m = el(id);
      if (m) m.classList.add("hidden");
    });
    activeModalId = null;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
      window.GPG.a11y.releaseFocus();
    }
  }

  function askConfirm(title, message, onConfirm) {
    el("confirm-title").textContent = title;
    el("confirm-message").textContent = message;
    confirmCallback = onConfirm;
    openModal("confirm-modal");
  }

  /* ---------------- Card Element Builders ---------------- */
  function isRefInList(ref, list) {
    if (!ref || !Array.isArray(list)) return false;
    return list.some((x) => Validator.isSameSelection(x, ref));
  }

  function createCardElement(card, ref, opts) {
    const o = opts || {};
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ps-card suit-" + card.color;
    btn.dataset.cardId = card.id;
    btn.dataset.source = ref.source;
    if (ref.source === "pyramid") {
      btn.dataset.row = String(ref.row);
      btn.dataset.col = String(ref.col);
    } else {
      btn.dataset.wasteIndex = String(ref.wasteIndex);
    }

    if (o.available) {
      btn.classList.add("is-available");
    } else {
      btn.classList.add("is-blocked");
      btn.setAttribute("aria-disabled", "true");
    }

    if (o.selected) btn.classList.add("is-selected");
    if (o.hinted) btn.classList.add("is-hinted");
    if (o.invalid) btn.classList.add("is-invalid");
    if (o.extraClass) {
      o.extraClass.trim().split(/\s+/).forEach((cls) => {
        if (cls) btn.classList.add(cls);
      });
    }

    const stateLabel = o.selected ? "selected" : (o.available ? "available" : "blocked");
    btn.setAttribute("aria-label", Cards.getCardAriaLabel(card, stateLabel));
    btn.innerHTML = Cards.renderCardFaceInner(card, settings.cardFace);

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      handleCardTap(ref, btn);
    });

    // Desktop drag-and-drop pairing support
    if (o.available) {
      btn.addEventListener("pointerdown", (ev) => startPointerDrag(ev, card, ref, btn));
    }

    return btn;
  }

  /* ---------------- Flying Removal Animation ---------------- */
  function spawnRemovalFlight(elements) {
    if (settings.animationSpeed === "off") return;
    if (!elements || !elements.length) return;
    const targetX = window.innerWidth * 0.5;
    const targetY = -80;
    elements.forEach((node) => {
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const clone = node.cloneNode(true);
      clone.classList.remove("is-hinted", "is-selected", "is-invalid");
      clone.classList.add("ps-card-flying-out");
      clone.style.left = rect.left + "px";
      clone.style.top = rect.top + "px";
      clone.style.width = rect.width + "px";
      clone.style.height = rect.height + "px";
      clone.style.transform = "translate(0, 0) scale(1)";
      clone.style.opacity = "1";
      document.body.appendChild(clone);
      requestAnimationFrame(() => {
        clone.style.transform = "translate(" + (targetX - rect.left - rect.width / 2) + "px, " + (targetY - rect.top) + "px) scale(0.4) rotate(14deg)";
        clone.style.opacity = "0";
      });
      setTimeout(() => clone.remove(), settings.animationSpeed === "fast" ? 200 : 380);
    });
  }

  /* ---------------- Pointer Drag-and-Drop ---------------- */
  function startPointerDrag(ev, card, ref, originEl) {
    if (ev.pointerType === "touch") return; // Keep touch crisp & tap-first for zero accidental drags on mobile
    if (ev.button !== 0) return;
    const startX = ev.clientX;
    const startY = ev.clientY;
    let ghost = null;
    let moved = false;

    function onMove(mEv) {
      const dx = mEv.clientX - startX;
      const dy = mEv.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      if (!moved) {
        moved = true;
        dragState = { ref: ref, originEl: originEl };
        ghost = originEl.cloneNode(true);
        ghost.classList.remove("is-hinted", "is-selected");
        ghost.style.left = mEv.clientX + "px";
        ghost.style.top = mEv.clientY + "px";
        dom.dragLayer.appendChild(ghost);
        originEl.style.opacity = "0.4";
      } else if (ghost) {
        ghost.style.left = mEv.clientX + "px";
        ghost.style.top = mEv.clientY + "px";
      }
    }

    function onUp(uEv) {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      if (ghost) ghost.remove();
      originEl.style.opacity = "";
      if (!moved) {
        dragState = null;
        return;
      }
      // Prevent click event right after drag
      const suppressClick = (cEv) => {
        cEv.stopPropagation();
        cEv.preventDefault();
      };
      originEl.addEventListener("click", suppressClick, { capture: true, once: true });
      setTimeout(() => originEl.removeEventListener("click", suppressClick, true), 50);

      const hit = document.elementFromPoint(uEv.clientX, uEv.clientY);
      const targetCard = hit && hit.closest ? hit.closest(".ps-card[data-source]") : null;
      if (targetCard) {
        const tRef = targetCard.dataset.source === "pyramid"
          ? { source: "pyramid", row: Number(targetCard.dataset.row), col: Number(targetCard.dataset.col) }
          : { source: "waste", wasteIndex: Number(targetCard.dataset.wasteIndex) };
        if (!Validator.isSameSelection(ref, tRef)) {
          const res = engine.removePair(ref, tRef);
          if (res.ok) {
            clearTransientHighlights();
            spawnRemovalFlight([originEl, targetCard]);
            Audio.playRemove();
            showToast("+" + res.points + " pts", 1100);
            persistActiveGame();
            render();
            checkEndState(res);
          } else {
            invalidRefs = [ref, tRef];
            Audio.playInvalid();
            showToast(formatInvalidReason(res), 1600);
            render();
            setTimeout(() => {
              invalidRefs = [];
              render();
            }, 400);
          }
        }
      }
      dragState = null;
    }

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
  }

  /* ---------------- Core Gameplay Interactions ---------------- */
  function clearTransientHighlights() {
    currentHint = null;
    invalidRefs = [];
  }

  function formatInvalidReason(res) {
    if (!res) return "Invalid move";
    if (res.reason === "blocked") return "That card is blocked by cards below it.";
    if (res.reason === "waste-not-top") return "Only the top waste card is playable.";
    if (res.reason === "waste-pair-disallowed") return "Waste-to-waste pairing is off in this ruleset.";
    if (res.reason === "sum-not-13") return "Sum is " + res.sum + " — need 13!";
    return "Cannot pair those cards.";
  }

  function findDomElementForRef(ref) {
    if (!ref) return null;
    if (ref.source === "pyramid") {
      return dom.pyramidBoard.querySelector(
        '.ps-card[data-source="pyramid"][data-row="' + ref.row + '"][data-col="' + ref.col + '"]'
      );
    }
    if (ref.source === "waste") {
      return dom.wasteCards.querySelector(
        '.ps-card[data-source="waste"][data-waste-index="' + ref.wasteIndex + '"]'
      );
    }
    return null;
  }

  function handleCardTap(ref, cardEl) {
    const st = engine.getState();
    if (!st || st.status !== "playing" || isPaused) return;
    Audio.unlock();

    const prevSelectedEl = st.selected ? findDomElementForRef(st.selected) : null;
    const res = engine.selectCard(ref, { autoRemoveKing: settings.autoRemoveKings });

    if (res.action === "blocked") {
      invalidRefs = [ref];
      Audio.playInvalid();
      showToast(formatInvalidReason(res), 1500);
      render();
      setTimeout(() => { invalidRefs = []; render(); }, 360);
      return;
    }

    if (res.action === "deselect") {
      clearTransientHighlights();
      Audio.playSelect();
      render();
      return;
    }

    if (res.action === "select") {
      currentHint = null;
      Audio.playSelect();
      render();
      return;
    }

    if (res.action === "king-removed") {
      clearTransientHighlights();
      spawnRemovalFlight([cardEl]);
      Audio.playKingRemove();
      showToast("King removed! +" + res.points + " pts", 1200);
      announce("King removed, plus " + res.points + " points");
      persistActiveGame();
      render();
      checkEndState(res);
      return;
    }

    if (res.action === "pair-removed") {
      clearTransientHighlights();
      spawnRemovalFlight([prevSelectedEl, cardEl]);
      Audio.playRemove();
      showToast("Pair cleared! +" + res.points + " pts", 1200);
      announce("Pair removed, plus " + res.points + " points");
      persistActiveGame();
      render();
      checkEndState(res);
      return;
    }

    if (res.action === "invalid-pair") {
      currentHint = null;
      invalidRefs = [res.firstRef, res.secondRef].filter(Boolean);
      Audio.playInvalid();
      showToast(formatInvalidReason(res), 1500);
      render();
      setTimeout(() => {
        invalidRefs = [];
        render();
      }, 380);
    }
  }

  function handleStockClick() {
    const st = engine.getState();
    if (!st || st.status !== "playing" || isPaused) return;
    Audio.unlock();
    clearTransientHighlights();

    const res = engine.drawFromStock();
    if (res.ok && res.action === "draw") {
      lastDrawCardId = res.card ? res.card.id : null;
      Audio.playStockDraw();
      persistActiveGame();
      render();
      checkEndState(res);
      return;
    }
    if (res.ok && res.action === "recycle") {
      lastDrawCardId = null;
      Audio.playRecycle();
      showToast("Stock recycled!", 1200);
      persistActiveGame();
      render();
      checkEndState(res);
      return;
    }
    Audio.playInvalid();
    showToast("No stock recycles left.", 1500);
    render();
    checkEndState(res);
  }

  function handleUndo() {
    const st = engine.getState();
    if (!st || isPaused) return;
    Audio.unlock();
    const res = engine.undo();
    if (!res.ok) {
      showToast("Nothing to undo.", 1100);
      return;
    }
    clearTransientHighlights();
    Audio.playUndo();
    persistActiveGame();
    render();
  }

  function handleHint() {
    const st = engine.getState();
    if (!st || st.status !== "playing" || isPaused) return;
    Audio.unlock();
    const hint = engine.getHint(true);
    if (hint.type === "limit") {
      Audio.playInvalid();
      showToast(hint.message, 1600);
      return;
    }
    currentHint = hint;
    Audio.playHint();
    const suffix = hint.penalty > 0 ? " (-" + hint.penalty + " pts)" : "";
    showToast(hint.message + suffix, 2600);
    announce(hint.message);
    persistActiveGame();
    render();
  }

  /* ---------------- Game Lifecycle ---------------- */
  function startLevel(levelId) {
    const lvl = Levels.getLevel(levelId);
    if (!lvl) return;
    if (!Levels.isLevelUnlocked(levelId, progress.unlockedLevel)) {
      showToast("Complete Level " + (levelId - 1) + " to unlock!", 1600);
      return;
    }
    isPaused = false;
    hasRecordedResultForGame = false;
    clearTransientHighlights();
    engine.startNewGame({
      mode: "level",
      levelId: lvl.id,
      seed: lvl.seed,
      rules: lvl.rules,
      hintLimit: lvl.hintLimit,
      undoLimit: lvl.undoLimit,
      targetTimeSec: lvl.targetTimeSec
    });
    stats = Storage.recordGameStart();
    lastDealAnim = settings.animationSpeed !== "off";
    lastDrawCardId = null;
    closeAllModals();
    Audio.playDeal();
    resizeLayout();
    render();
    setTimeout(() => { lastDealAnim = false; }, 350);
    persistActiveGame();
    startTimer();
  }

  function startEndless() {
    isPaused = false;
    hasRecordedResultForGame = false;
    clearTransientHighlights();
    engine.startNewGame({
      mode: "endless",
      rules: {
        maxRecycles: Storage.parseRecycleSetting(settings.stockRecycles),
        allowWastePair: settings.allowWastePair
      },
      hintLimit: Infinity,
      undoLimit: Infinity,
      targetTimeSec: 180
    });
    stats = Storage.recordGameStart();
    lastDealAnim = settings.animationSpeed !== "off";
    lastDrawCardId = null;
    closeAllModals();
    Audio.playDeal();
    resizeLayout();
    render();
    setTimeout(() => { lastDealAnim = false; }, 350);
    persistActiveGame();
    startTimer();
  }

  function startRelaxed() {
    isPaused = false;
    hasRecordedResultForGame = false;
    clearTransientHighlights();
    engine.startNewGame({
      mode: "relaxed",
      rules: {
        maxRecycles: Infinity,
        allowWastePair: true
      },
      hintLimit: Infinity,
      undoLimit: Infinity,
      targetTimeSec: 0
    });
    stats = Storage.recordGameStart();
    lastDealAnim = settings.animationSpeed !== "off";
    lastDrawCardId = null;
    closeAllModals();
    Audio.playDeal();
    resizeLayout();
    render();
    setTimeout(() => { lastDealAnim = false; }, 350);
    persistActiveGame();
    startTimer();
  }

  function performRestart() {
    isPaused = false;
    hasRecordedResultForGame = false;
    clearTransientHighlights();
    engine.restartDeal();
    stats = Storage.recordGameStart();
    lastDealAnim = settings.animationSpeed !== "off";
    lastDrawCardId = null;
    closeAllModals();
    Audio.playDeal();
    render();
    setTimeout(() => { lastDealAnim = false; }, 350);
    persistActiveGame();
    startTimer();
  }

  function requestRestart() {
    const st = engine.getState();
    if (!st) return;
    if (settings.confirmRestart && st.moves > 0 && st.status === "playing") {
      askConfirm("Restart This Deal?", "Your current progress on this deal will reset.", performRestart);
    } else {
      performRestart();
    }
  }

  function setPaused(paused) {
    const st = engine.getState();
    if (!st || st.status !== "playing") return;
    isPaused = Boolean(paused);
    dom.btnPause.setAttribute("aria-pressed", String(isPaused));
    if (isPaused) {
      el("pause-score").textContent = String(st.score);
      el("pause-time").textContent = formatTime(st.elapsedSec);
      el("pause-left").textContent = String(Deck.PYRAMID_CARD_COUNT - st.pyramidRemovedCount);
      openModal("pause-modal");
    } else {
      closeModal("pause-modal");
    }
  }

  function persistActiveGame() {
    const st = engine.getState();
    if (!st || st.status === "won") {
      Storage.clearActiveGame();
      return;
    }
    Storage.saveActiveGame(engine.cloneState());
  }

  function checkEndState(actionRes) {
    const st = engine.getState();
    if (!st) return;

    if (st.status === "won") {
      stopTimer();
      Storage.clearActiveGame();
      if (!hasRecordedResultForGame) {
        hasRecordedResultForGame = true;
        stats = Storage.recordGameResult({
          mode: st.mode,
          won: true,
          score: st.score,
          elapsedSec: st.elapsedSec,
          cardsRemoved: st.cardsRemovedCount,
          hintsUsed: st.hintsUsed,
          undosUsed: st.undosUsed
        });
        if (st.mode === "level" && st.levelId) {
          progress = Storage.recordLevelCompletion(st.levelId, {
            stars: st.stars,
            score: st.score,
            elapsedSec: st.elapsedSec,
            moves: st.moves
          });
        }
      }
      showVictoryModal(st);
      return;
    }

    if (st.status === "stuck" && st.mode !== "relaxed") {
      stopTimer();
      if (!hasRecordedResultForGame) {
        hasRecordedResultForGame = true;
        stats = Storage.recordGameResult({
          mode: st.mode,
          won: false,
          score: st.score,
          elapsedSec: st.elapsedSec,
          cardsRemoved: st.cardsRemovedCount,
          hintsUsed: st.hintsUsed,
          undosUsed: st.undosUsed
        });
      }
      el("stuck-score").textContent = String(st.score);
      el("stuck-left").textContent = String(Deck.PYRAMID_CARD_COUNT - st.pyramidRemovedCount);
      el("stuck-moves").textContent = String(st.moves);
      el("btn-stuck-undo").disabled = !engine.canUndo();
      el("stuck-title").textContent = st.mode === "endless" ? "Game Over" : "No Moves Remaining";
      openModal("stuck-modal");
    }
  }

  function showVictoryModal(st) {
    Audio.playVictory();
    launchConfetti();

    const stars = st.stars || 1;
    el("win-stars").textContent = "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
    el("win-stars").setAttribute("aria-label", stars + " out of 3 stars");
    el("win-title").textContent = st.mode === "level" ? ("Level " + st.levelId + " Cleared!") : "Pyramid Cleared!";
    el("win-subtitle").textContent = st.mode === "level" && st.levelId < 50
      ? ("Level " + (st.levelId + 1) + " is now unlocked!")
      : "Amazing job clearing all 28 pyramid cards!";
    el("win-score").textContent = String(st.score);
    el("win-time").textContent = formatTime(st.elapsedSec);
    el("win-moves").textContent = String(st.moves);
    el("win-hints").textContent = String(st.hintsUsed);

    const bonusList = el("win-bonus-list");
    bonusList.innerHTML = "";
    if (st.lastBonus) {
      const chips = [
        ["Clear", st.lastBonus.clearBonus],
        ["No Hints", st.lastBonus.noHintBonus],
        ["No Undo", st.lastBonus.noUndoBonus],
        ["Speed", st.lastBonus.timeBonus]
      ];
      chips.forEach(([label, val]) => {
        if (val > 0) {
          const span = document.createElement("span");
          span.className = "ps-bonus-chip";
          span.textContent = label + " +" + val;
          bonusList.appendChild(span);
        }
      });
    }

    const nextBtn = el("btn-win-next");
    if (st.mode === "level" && st.levelId < 50) {
      nextBtn.textContent = "Next Level (" + (st.levelId + 1) + ")";
      nextBtn.classList.remove("hidden");
    } else if (st.mode === "endless" || st.mode === "relaxed") {
      nextBtn.textContent = "Play Fresh Deal";
      nextBtn.classList.remove("hidden");
    } else {
      nextBtn.classList.add("hidden");
    }
    openModal("win-modal");
  }

  /* ---------------- Rendering ---------------- */
  function render() {
    const st = engine.getState();
    if (!st) return;

    const analysis = engine.analyzeMoves();
    const hintRefs = currentHint && Array.isArray(currentHint.refs) ? currentHint.refs : [];

    // Header HUD
    const modeLabel = st.mode === "level" ? "Level Mode" : (st.mode === "endless" ? "Endless" : "Relaxed");
    dom.hudModeBadge.textContent = modeLabel;
    if (st.mode === "level" && st.levelId) {
      const lvl = Levels.getLevel(st.levelId);
      dom.hudLevelBadge.textContent = "Lvl " + st.levelId + (lvl ? " · " + lvl.tierLabel : "");
      dom.hudLevelBadge.classList.remove("hidden");
    } else {
      dom.hudLevelBadge.classList.add("hidden");
    }

    dom.hudScore.textContent = String(st.score);
    dom.hudTimer.textContent = formatTime(st.elapsedSec);
    dom.hudLeft.textContent = String(Deck.PYRAMID_CARD_COUNT - st.pyramidRemovedCount);
    dom.hudMovesCount.textContent = "Moves: " + st.moves;

    if (st.mode === "relaxed" || st.hintLimit === Infinity) {
      dom.hudHintsLeft.textContent = "Hints: \u221e";
    } else {
      dom.hudHintsLeft.textContent = "Hints: " + Math.max(0, st.hintLimit - st.hintsUsed) + "/" + st.hintLimit;
    }

    dom.btnUndo.disabled = !engine.canUndo() || st.status === "won";
    dom.btnHint.disabled = st.status !== "playing" || (st.mode !== "relaxed" && st.hintLimit !== Infinity && st.hintsUsed >= st.hintLimit);
    dom.btnShuffleLabel.textContent = st.mode === "relaxed" ? "Shuffle" : "Restart";

    // Available moves indicator
    dom.movesDot.className = "ps-dot";
    if (analysis.isWon) {
      dom.movesIndicatorText.textContent = "Pyramid Cleared!";
    } else if (analysis.immediateCount > 0) {
      dom.movesIndicatorText.textContent = analysis.immediateCount + (analysis.immediateCount === 1 ? " move ready" : " moves ready");
    } else if (analysis.canDraw) {
      dom.movesDot.classList.add("is-draw");
      dom.movesIndicatorText.textContent = "Draw from stock";
    } else if (analysis.canRecycle && analysis.recyclableMatches > 0) {
      dom.movesDot.classList.add("is-recycle");
      dom.movesIndicatorText.textContent = "Recycle stock";
    } else {
      dom.movesDot.classList.add("is-none");
      dom.movesIndicatorText.textContent = st.mode === "relaxed" ? "Shuffle to continue" : "No moves left";
    }

    // Relaxed mode gentle helper banner (never failure modal)
    dom.relaxedHelper.classList.toggle("hidden", !(st.mode === "relaxed" && analysis.isStuck));

    // Stock Pile
    dom.stockCount.textContent = String(st.stock.length);
    dom.stockStack.innerHTML = "";
    const drawHint = currentHint && (currentHint.type === "draw" || currentHint.type === "recycle");
    dom.stockPile.classList.toggle("is-hinted", Boolean(drawHint));

    if (st.stock.length > 0) {
      dom.stockEmptyView.classList.add("hidden");
      const layers = Math.min(3, st.stock.length);
      for (let i = 0; i < layers; i++) {
        const back = document.createElement("div");
        back.className = "ps-card ps-card-back" + (i === 1 ? " ps-card-depth-1" : (i === 2 ? " ps-card-depth-2" : ""));
        back.innerHTML = Cards.renderCardBackInner();
        dom.stockStack.appendChild(back);
      }
      dom.stockPile.disabled = false;
      dom.stockPile.setAttribute("aria-label", "Stock pile, " + st.stock.length + " cards remaining. Click to draw.");
    } else {
      dom.stockEmptyView.classList.remove("hidden");
      if (analysis.canRecycle) {
        dom.stockRecycleGlyph.textContent = "\u21bb";
        dom.stockEmptyLabel.textContent = "Recycle";
        dom.stockPile.disabled = false;
        dom.stockPile.setAttribute("aria-label", "Recycle waste pile into stock");
      } else {
        dom.stockRecycleGlyph.textContent = "\u2298";
        dom.stockEmptyLabel.textContent = "Empty";
        dom.stockPile.disabled = true;
        dom.stockPile.setAttribute("aria-label", "Stock pile empty, no recycles remaining");
      }
    }

    const recText = st.rules.maxRecycles === Infinity
      ? "Recycles: \u221e"
      : ("Recycles: " + analysis.recyclesRemaining + "/" + st.rules.maxRecycles);
    dom.recycleMeta.textContent = recText;

    // Waste Pile
    dom.wasteCards.innerHTML = "";
    dom.wasteMeta.textContent = "Waste: " + st.waste.length;
    if (st.waste.length === 0) {
      dom.wasteEmptyView.classList.remove("hidden");
    } else {
      dom.wasteEmptyView.classList.add("hidden");
      if (st.rules.allowWastePair && st.waste.length >= 2) {
        const prevIdx = st.waste.length - 2;
        const prevCard = st.waste[prevIdx];
        const prevRef = { source: "waste", wasteIndex: prevIdx };
        dom.wasteCards.appendChild(createCardElement(prevCard, prevRef, {
          available: true,
          selected: Validator.isSameSelection(st.selected, prevRef),
          hinted: isRefInList(prevRef, hintRefs),
          invalid: isRefInList(prevRef, invalidRefs),
          extraClass: "ps-waste-prev"
        }));
      }
      const topIdx = st.waste.length - 1;
      const topCard = st.waste[topIdx];
      const topRef = { source: "waste", wasteIndex: topIdx };
      dom.wasteCards.appendChild(createCardElement(topCard, topRef, {
        available: true,
        selected: Validator.isSameSelection(st.selected, topRef),
        hinted: isRefInList(topRef, hintRefs),
        invalid: isRefInList(topRef, invalidRefs),
        extraClass: "ps-waste-top" + (lastDrawCardId === topCard.id ? " is-drawing" : "")
      }));
      lastDrawCardId = null;
    }

    // 7-Row Pyramid
    dom.pyramidBoard.innerHTML = "";
    for (let r = 0; r < st.pyramid.length; r++) {
      const rowDiv = document.createElement("div");
      rowDiv.className = "ps-pyramid-row";
      rowDiv.setAttribute("role", "row");
      for (let c = 0; c < st.pyramid[r].length; c++) {
        const slot = st.pyramid[r][c];
        const slotDiv = document.createElement("div");
        slotDiv.className = "ps-pyramid-slot";
        slotDiv.setAttribute("role", "gridcell");

        if (slot.removed) {
          slotDiv.classList.add("is-removed");
          const ghost = document.createElement("div");
          ghost.className = "ps-removed-ghost";
          slotDiv.appendChild(ghost);
        } else {
          const ref = { source: "pyramid", row: r, col: c };
          const avail = Validator.isPyramidCardAccessible(st, r, c);
          const cardEl = createCardElement(slot.card, ref, {
            available: avail,
            selected: Validator.isSameSelection(st.selected, ref),
            hinted: isRefInList(ref, hintRefs),
            invalid: isRefInList(ref, invalidRefs),
            extraClass: lastDealAnim ? "is-dealing" : ""
          });
          if (lastDealAnim) {
            cardEl.style.animationDelay = ((r * 25 + c * 15)) + "ms";
          }
          slotDiv.appendChild(cardEl);
        }
        rowDiv.appendChild(slotDiv);
      }
      dom.pyramidBoard.appendChild(rowDiv);
    }
  }

  /* ---------------- Menu, Levels, Settings & Stats Rendering ---------------- */
  function refreshMenu() {
    progress = Storage.loadProgress();
    stats = Storage.loadStats();
    const completedCount = Object.keys(progress.completedLevels).length;
    el("menu-level-progress").textContent = "Unlocked: " + progress.unlockedLevel + "/50 · Cleared: " + completedCount;
    el("menu-endless-best").textContent = "Best Score: " + stats.endlessBestScore;

    const saved = Storage.loadActiveGame();
    el("btn-resume-saved").classList.toggle("hidden", !saved);
  }

  function renderLevelsGrid() {
    progress = Storage.loadProgress();
    const allLevels = Levels.getAllLevels();
    const completedCount = Object.keys(progress.completedLevels).length;
    el("levels-summary-text").textContent = completedCount + " of 50 completed · Every level is solver-verified solvable.";

    const grid = el("levels-grid");
    grid.innerHTML = "";
    allLevels.forEach((lvl) => {
      if (activeTierFilter !== "all" && lvl.tier !== activeTierFilter) return;
      const unlocked = Levels.isLevelUnlocked(lvl.id, progress.unlockedLevel);
      const rec = progress.completedLevels[String(lvl.id)];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ps-level-btn" + (rec ? " is-completed" : "") + (!unlocked ? " is-locked" : "");
      btn.disabled = !unlocked;
      btn.dataset.levelId = String(lvl.id);

      const starStr = rec
        ? ("\u2605".repeat(rec.stars) + "\u2606".repeat(3 - rec.stars))
        : (unlocked ? "" : "\ud83d\udd12");
      btn.innerHTML =
        '<span class="ps-level-num">' + lvl.id + "</span>" +
        '<span class="ps-level-tier">' + lvl.tierLabel + "</span>" +
        '<span class="ps-level-stars">' + starStr + "</span>";
      btn.setAttribute("aria-label", "Level " + lvl.id + ", " + lvl.tierLabel + (rec ? (", completed with " + rec.stars + " stars") : (unlocked ? ", unlocked" : ", locked")));
      btn.addEventListener("click", () => startLevel(lvl.id));
      grid.appendChild(btn);
    });
  }

  function syncSettingsUI() {
    el("opt-background").value = settings.background;
    el("opt-card-back").value = settings.cardBack;
    el("opt-card-face").value = settings.cardFace;
    el("opt-anim-speed").value = settings.animationSpeed;
    el("opt-stock-recycles").value = settings.stockRecycles;
    el("opt-sound").checked = settings.sound;
    el("opt-show-timer").checked = settings.showTimer;
    el("opt-auto-kings").checked = settings.autoRemoveKings;
    el("opt-waste-pair").checked = settings.allowWastePair;
    el("opt-confirm-restart").checked = settings.confirmRestart;
  }

  function renderStatsModal() {
    stats = Storage.loadStats();
    progress = Storage.loadProgress();
    el("st-played").textContent = String(stats.gamesPlayed);
    el("st-completed").textContent = String(stats.gamesCompleted);
    el("st-won").textContent = String(stats.gamesWon);
    el("st-lost").textContent = String(stats.gamesLost);
    el("st-best-score").textContent = String(stats.bestScore);
    el("st-endless-best").textContent = String(stats.endlessBestScore);
    el("st-best-time").textContent = stats.bestTimeSec === null ? "--:--" : formatTime(stats.bestTimeSec);
    el("st-avg-time").textContent = stats.gamesWon > 0 ? formatTime(Math.round(stats.totalWinTimeSec / stats.gamesWon)) : "--:--";
    el("st-cards").textContent = String(stats.cardsRemoved);
    el("st-hints").textContent = String(stats.hintsUsed);
    el("st-undos").textContent = String(stats.undosUsed);
    el("st-levels").textContent = Object.keys(progress.completedLevels).length + " / 50";
    el("st-unlocked").textContent = "Current unlocked level: Level " + progress.unlockedLevel;
  }

  /* ---------------- Lightweight Confetti ---------------- */
  function launchConfetti() {
    if (settings.animationSpeed === "off") return;
    const canvas = dom.confettiCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#c8431e", "#2368c9", "#f59e0b", "#1e8a58", "#7c3aed"];
    const parts = Array.from({ length: 64 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 140,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 2.5 + Math.random() * 4,
      size: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2
    }));
    let frames = 0;
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rot += 0.08;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (++frames < 120) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(step);
  }

  /* ---------------- Event Binding ---------------- */
  function bindEvents() {
    dom.stockPile.addEventListener("click", handleStockClick);
    dom.btnUndo.addEventListener("click", handleUndo);
    dom.btnHint.addEventListener("click", handleHint);
    dom.btnRestartTop.addEventListener("click", requestRestart);
    dom.btnShuffleOrNew.addEventListener("click", () => {
      const st = engine.getState();
      if (st && st.mode === "relaxed") {
        engine.shuffleRemaining();
        Audio.playDeal();
        showToast("Remaining cards shuffled!", 1300);
        persistActiveGame();
        render();
      } else {
        requestRestart();
      }
    });
    dom.btnRelaxedShuffle.addEventListener("click", () => {
      engine.shuffleRemaining();
      Audio.playDeal();
      showToast("Fresh shuffle ready!", 1200);
      persistActiveGame();
      render();
    });

    dom.btnSound.addEventListener("click", () => {
      settings.sound = !settings.sound;
      Storage.saveSettings(settings);
      applyVisualSettings();
      if (settings.sound) Audio.playSelect();
    });

    dom.btnPause.addEventListener("click", () => setPaused(!isPaused));
    el("btn-resume-pause").addEventListener("click", () => setPaused(false));
    el("btn-pause-restart").addEventListener("click", performRestart);
    el("btn-pause-menu").addEventListener("click", () => {
      isPaused = false;
      refreshMenu();
      openModal("menu-modal");
    });

    dom.btnMenu.addEventListener("click", () => {
      refreshMenu();
      openModal("menu-modal");
    });
    dom.btnSettings.addEventListener("click", () => {
      syncSettingsUI();
      openModal("settings-modal");
    });

    // Main Menu buttons
    el("btn-mode-level").addEventListener("click", () => {
      renderLevelsGrid();
      openModal("levels-modal");
    });
    el("btn-mode-endless").addEventListener("click", startEndless);
    el("btn-mode-relaxed").addEventListener("click", startRelaxed);
    el("btn-resume-saved").addEventListener("click", () => {
      const saved = Storage.loadActiveGame();
      if (!saved) return;
      isPaused = false;
      hasRecordedResultForGame = false;
      engine.loadState(saved);
      closeAllModals();
      resizeLayout();
      render();
      startTimer();
    });
    el("btn-open-stats").addEventListener("click", () => {
      renderStatsModal();
      openModal("stats-modal");
    });
    el("btn-open-help").addEventListener("click", () => openModal("help-modal"));
    el("btn-open-settings-menu").addEventListener("click", () => {
      syncSettingsUI();
      openModal("settings-modal");
    });

    // Level tier filter tabs
    document.querySelectorAll(".ps-tier-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        activeTierFilter = tab.dataset.tier || "all";
        document.querySelectorAll(".ps-tier-tab").forEach((t) => {
          t.setAttribute("aria-selected", String(t === tab));
        });
        renderLevelsGrid();
      });
    });

    // Close modal buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });

    // Victory modal buttons
    el("btn-win-next").addEventListener("click", () => {
      const st = engine.getState();
      if (st && st.mode === "level" && st.levelId < 50) startLevel(st.levelId + 1);
      else if (st && st.mode === "endless") startEndless();
      else startRelaxed();
    });
    el("btn-win-replay").addEventListener("click", performRestart);
    el("btn-win-menu").addEventListener("click", () => {
      refreshMenu();
      openModal("menu-modal");
    });

    // Stuck modal buttons
    el("btn-stuck-undo").addEventListener("click", () => {
      hasRecordedResultForGame = false;
      closeModal("stuck-modal");
      handleUndo();
      startTimer();
    });
    el("btn-stuck-retry").addEventListener("click", performRestart);
    el("btn-stuck-menu").addEventListener("click", () => {
      refreshMenu();
      openModal("menu-modal");
    });

    // Settings controls
    el("opt-background").addEventListener("change", (e) => {
      settings.background = e.target.value;
      Storage.saveSettings(settings);
      applyVisualSettings();
    });
    el("opt-card-back").addEventListener("change", (e) => {
      settings.cardBack = e.target.value;
      Storage.saveSettings(settings);
      applyVisualSettings();
      render();
    });
    el("opt-card-face").addEventListener("change", (e) => {
      settings.cardFace = e.target.value;
      Storage.saveSettings(settings);
      applyVisualSettings();
      render();
    });
    el("opt-anim-speed").addEventListener("change", (e) => {
      settings.animationSpeed = e.target.value;
      Storage.saveSettings(settings);
      applyVisualSettings();
    });
    el("opt-stock-recycles").addEventListener("change", (e) => {
      settings.stockRecycles = e.target.value;
      Storage.saveSettings(settings);
      const st = engine.getState();
      if (st && st.mode === "endless") {
        engine.setRules({ maxRecycles: Storage.parseRecycleSetting(settings.stockRecycles) });
        render();
      }
    });
    el("opt-sound").addEventListener("change", (e) => {
      settings.sound = e.target.checked;
      Storage.saveSettings(settings);
      applyVisualSettings();
    });
    el("opt-show-timer").addEventListener("change", (e) => {
      settings.showTimer = e.target.checked;
      Storage.saveSettings(settings);
      applyVisualSettings();
    });
    el("opt-auto-kings").addEventListener("change", (e) => {
      settings.autoRemoveKings = e.target.checked;
      Storage.saveSettings(settings);
    });
    el("opt-waste-pair").addEventListener("change", (e) => {
      settings.allowWastePair = e.target.checked;
      Storage.saveSettings(settings);
      const st = engine.getState();
      if (st && st.mode === "endless") {
        engine.setRules({ allowWastePair: settings.allowWastePair });
        render();
      }
    });
    el("opt-confirm-restart").addEventListener("change", (e) => {
      settings.confirmRestart = e.target.checked;
      Storage.saveSettings(settings);
    });

    // Reset Stats
    el("btn-reset-stats").addEventListener("click", () => {
      askConfirm("Reset Statistics?", "This clears your recorded stats and keeps level progress.", () => {
        stats = Storage.resetStats();
        renderStatsModal();
        showToast("Statistics reset.", 1200);
      });
    });

    // Confirm modal
    el("btn-confirm-cancel").addEventListener("click", () => {
      confirmCallback = null;
      closeModal("confirm-modal");
    });
    el("btn-confirm-ok").addEventListener("click", () => {
      const cb = confirmCallback;
      confirmCallback = null;
      closeModal("confirm-modal");
      if (typeof cb === "function") cb();
    });

    // Deselect on empty stage click
    dom.stage.addEventListener("click", (e) => {
      if (e.target === dom.stage || e.target.classList.contains("ps-pyramid-area") || e.target.classList.contains("ps-pyramid-board")) {
        const st = engine.getState();
        if (st && st.selected) {
          engine.clearSelection();
          render();
        }
      }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (activeModalId && activeModalId !== "pause-modal") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA")) return;
      const key = e.key.toLowerCase();
      if (key === "u" || (e.ctrlKey && key === "z")) {
        e.preventDefault();
        handleUndo();
      } else if (key === "h") {
        e.preventDefault();
        handleHint();
      } else if (key === " " || key === "d") {
        e.preventDefault();
        handleStockClick();
      } else if (key === "r" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        requestRestart();
      } else if (key === "p") {
        e.preventDefault();
        setPaused(!isPaused);
      } else if (key === "m") {
        e.preventDefault();
        dom.btnSound.click();
      }
    });

    window.addEventListener("resize", () => {
      resizeLayout();
    });
  }

  /* ---------------- Debug / Test Hook ---------------- */
  window.__PYRAMID__ = {
    getState: () => engine.cloneState(),
    verifyIntegrity: () => engine.verifyIntegrity(),
    analyzeMoves: () => engine.analyzeMoves(),
    startLevel: startLevel,
    startEndless: startEndless,
    startRelaxed: startRelaxed,
    loadTestState: (raw) => {
      engine.loadState(raw);
      closeAllModals();
      resizeLayout();
      render();
    },
    getProgress: () => Storage.loadProgress(),
    getStats: () => Storage.loadStats(),
    getSettings: () => Storage.loadSettings()
  };

  /* ---------------- Init ---------------- */
  function init() {
    applyVisualSettings();
    syncSettingsUI();
    bindEvents();

    // Always pre-deal Level 1 behind the main menu so the board looks vibrant immediately
    const lvl1 = Levels.getLevel(1);
    engine.startNewGame({
      mode: "level",
      levelId: lvl1.id,
      seed: lvl1.seed,
      rules: lvl1.rules,
      hintLimit: lvl1.hintLimit,
      targetTimeSec: lvl1.targetTimeSec
    });

    resizeLayout();
    render();
    refreshMenu();
    openModal("menu-modal");
  }

  init();
})();
