/* ============================================================================
   Connect Four — Main UI & Game Loop Controller
   Manages screens (Menu, 100-Level Campaign, Gameplay), smooth disc-drop
   animations, rapid-click locking, AI turn scheduling, modals, keyboard &
   touch input, confetti celebration, PWA install prompt, and service worker.
   ============================================================================ */
(function () {
  "use strict";

  const E = window.ConnectFourEngine;
  const AI = window.ConnectFourAI;
  const L = window.ConnectFourLevels;
  const S = window.ConnectFourStorage;
  const A = window.ConnectFourAudio;

  // ---------------- DOM References ----------------
  const screens = {
    menu: document.getElementById("screen-menu"),
    levels: document.getElementById("screen-levels"),
    game: document.getElementById("screen-game")
  };

  const srStatus = document.getElementById("sr-status");
  const confettiCanvas = document.getElementById("confetti-canvas");

  // Menu
  const menuCampaignMeta = document.getElementById("menu-campaign-meta");
  const btnOpenCampaign = document.getElementById("btn-open-campaign");
  const btnOpenAi = document.getElementById("btn-open-ai");
  const btnStart2p = document.getElementById("btn-start-2p");
  const btnOpenHowto = document.getElementById("btn-open-howto");
  const btnOpenSettings = document.getElementById("btn-open-settings");
  const btnInstallPwa = document.getElementById("btn-install-pwa");

  // Campaign Level Select
  const btnLevelsBack = document.getElementById("btn-levels-back");
  const btnPlayCurrent = document.getElementById("btn-play-current-level");
  const btnPlayCurrentLabel = document.getElementById("btn-play-current-label");
  const statCompleted = document.getElementById("stat-completed");
  const statUnlocked = document.getElementById("stat-unlocked");
  const statPercent = document.getElementById("stat-percent");
  const progressBar = document.getElementById("campaign-progress-bar");
  const progressFill = document.getElementById("campaign-progress-fill");
  const levelsContainer = document.getElementById("levels-container");
  const levelsScroll = document.getElementById("levels-scroll");

  // Gameplay HUD & Board
  const btnGameBack = document.getElementById("btn-game-back");
  const gameBackLabel = document.getElementById("game-back-label");
  const btnGameRestart = document.getElementById("btn-game-restart");
  const btnFooterRestart = document.getElementById("btn-footer-restart");
  const btnFooterMenu = document.getElementById("btn-footer-menu");
  const hudModeTitle = document.getElementById("hud-mode-title");
  const hudModeSub = document.getElementById("hud-mode-sub");
  const pillP1 = document.getElementById("pill-p1");
  const pillP2 = document.getElementById("pill-p2");
  const labelP1 = document.getElementById("label-p1");
  const labelP2 = document.getElementById("label-p2");
  const turnBanner = document.getElementById("turn-banner");
  const turnText = document.getElementById("turn-text");
  const hudMoves = document.getElementById("hud-moves");

  const boardStage = document.getElementById("board-stage");
  const boardUnit = document.getElementById("board-unit");
  const previewRow = document.getElementById("preview-row");
  const boardFrame = document.getElementById("board-frame");
  const boardGrid = document.getElementById("board-grid");
  const fallingLayer = document.getElementById("falling-layer");

  // Modals
  const modalAi = document.getElementById("modal-ai");
  const modalHowto = document.getElementById("modal-howto");
  const modalSettings = document.getElementById("modal-settings");
  const modalResult = document.getElementById("modal-result");

  const diffOptions = Array.prototype.slice.call(document.querySelectorAll(".diff-option"));
  const btnStartAiMatch = document.getElementById("btn-start-ai-match");

  const optSound = document.getElementById("opt-sound");
  const optAnimations = document.getElementById("opt-animations");
  const optLastMove = document.getElementById("opt-last-move");
  const setWins = document.getElementById("set-wins");
  const setCampaign = document.getElementById("set-campaign");
  const set2p = document.getElementById("set-2p");
  const btnResetProgress = document.getElementById("btn-reset-progress");
  const resetConfirmRow = document.getElementById("reset-confirm-row");
  const btnResetConfirm = document.getElementById("btn-reset-confirm");
  const btnResetCancel = document.getElementById("btn-reset-cancel");

  const resultBadge = document.getElementById("result-badge");
  const resultTitle = document.getElementById("result-title");
  const resultSubtitle = document.getElementById("result-subtitle");
  const resultMovesChip = document.getElementById("result-moves-chip");
  const resultModeChip = document.getElementById("result-mode-chip");
  const btnResultNext = document.getElementById("btn-result-next");
  const btnResultRetry = document.getElementById("btn-result-retry");
  const btnResultLevels = document.getElementById("btn-result-levels");
  const btnResultMenu = document.getElementById("btn-result-menu");

  // Sound & Fullscreen button pairs
  const soundButtons = [
    document.getElementById("btn-menu-sound"),
    document.getElementById("btn-game-sound")
  ].filter(Boolean);

  const fsButtons = [
    document.getElementById("btn-menu-fullscreen"),
    document.getElementById("btn-game-fullscreen")
  ].filter(Boolean);

  // ---------------- Game State ----------------
  let currentScreen = "menu";
  let activeModal = null;

  let mode = "ai"; // "campaign" | "ai" | "2p"
  let selectedDiff = S.getState().settings.lastDifficulty || "normal";
  let currentLevelNum = 1;
  let activeAiConfig = L.getModePreset(selectedDiff);

  let board = E.createBoard();
  let currentPlayer = E.PLAYER_RED;
  let gameOver = false;
  let isAnimating = false;
  let isAiThinking = false;
  let moveCount = 0;
  let lastMove = null;       // { row, col, player }
  let winningCells = null;   // [{ row, col }, ...]
  let hoverCol = 3;
  let aiTimer = null;
  let resultTimer = null;
  let gameSessionId = 0;     // Incremented on restart/exit to cancel stale async callbacks

  // Cached cell DOM references for fast crisp updates
  const cellButtons = [];
  const previewSlots = [];

  // Confetti state
  let confettiParticles = [];
  let confettiRaf = 0;

  // ---------------- Utilities ----------------
  function announce(msg) {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.announce) {
      window.GPG.a11y.announce(srStatus, msg);
    } else if (srStatus) {
      srStatus.textContent = msg;
    }
  }

  function animationsEnabled() {
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.prefersReducedMotion && window.GPG.a11y.prefersReducedMotion()) {
      return false;
    }
    return Boolean(S.getState().settings.animationsEnabled);
  }

  function cancelPendingTimers() {
    if (aiTimer) {
      clearTimeout(aiTimer);
      aiTimer = null;
    }
    if (resultTimer) {
      clearTimeout(resultTimer);
      resultTimer = null;
    }
  }

  function showScreen(name) {
    currentScreen = name;
    Object.keys(screens).forEach((k) => {
      screens[k].hidden = k !== name;
    });
    if (name === "menu") {
      stopConfetti();
      updateMenuSummary();
    } else if (name === "levels") {
      stopConfetti();
      renderLevelGrid();
    } else if (name === "game") {
      requestAnimationFrame(fitBoardToViewport);
    }
  }

  function openModal(modalEl, initialFocus) {
    if (!modalEl) return;
    closeActiveModal();
    activeModal = modalEl;
    modalEl.hidden = false;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.trapFocus) {
      window.GPG.a11y.trapFocus(modalEl, {
        initialFocus: initialFocus || undefined,
        onEscape: closeActiveModal
      });
    }
  }

  function closeActiveModal() {
    if (!activeModal) return;
    activeModal.hidden = true;
    activeModal = null;
    if (window.GPG && window.GPG.a11y && window.GPG.a11y.releaseFocus) {
      window.GPG.a11y.releaseFocus();
    }
  }

  function syncSoundUI() {
    const on = Boolean(S.getState().settings.soundEnabled);
    soundButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", on ? "Mute sound effects" : "Enable sound effects");
      btn.title = on ? "Sound On (M)" : "Sound Off (M)";
    });
    if (optSound) optSound.checked = on;
  }

  function toggleSound() {
    const next = !S.getState().settings.soundEnabled;
    S.updateSettings({ soundEnabled: next });
    syncSoundUI();
    if (next) {
      A.unlock();
      A.playClick();
    }
  }

  function updateMenuSummary() {
    const done = S.getCompletedCount();
    const cur = S.getCurrentCampaignLevel();
    if (menuCampaignMeta) {
      menuCampaignMeta.textContent = done >= L.TOTAL_LEVELS
        ? "All 100 levels completed!"
        : done + " / " + L.TOTAL_LEVELS + " completed • Next: Lv " + cur;
    }
  }

  function syncSettingsModal() {
    const st = S.getState();
    if (optSound) optSound.checked = st.settings.soundEnabled;
    if (optAnimations) optAnimations.checked = st.settings.animationsEnabled;
    if (optLastMove) optLastMove.checked = st.settings.showLastMove;
    if (setWins) setWins.textContent = String(st.stats.winsVsAi);
    if (setCampaign) setCampaign.textContent = S.getCompletedCount() + "/" + L.TOTAL_LEVELS;
    if (set2p) set2p.textContent = String(st.stats.twoPlayerGames);
    if (resetConfirmRow) resetConfirmRow.hidden = true;
    if (btnResetProgress) btnResetProgress.hidden = false;
  }

  function syncDifficultyOptions() {
    diffOptions.forEach((btn) => {
      const checked = btn.getAttribute("data-diff") === selectedDiff;
      btn.setAttribute("aria-checked", checked ? "true" : "false");
    });
  }

  // ---------------- Board Sizing (Viewport-Safe) ----------------
  function fitBoardToViewport() {
    if (currentScreen !== "game" || !boardStage || !boardUnit) return;
    const rect = boardStage.getBoundingClientRect();
    const availW = Math.max(200, rect.width - 12);
    const availH = Math.max(160, rect.height - 18);

    const previewVisible = window.getComputedStyle(previewRow).display !== "none";
    const standVisible = window.getComputedStyle(boardUnit.querySelector(".board-stand")).display !== "none";
    const chromeH = (previewVisible ? Math.min(40, availW / 12) + 4 : 0) + (standVisible ? 15 : 4);

    const maxWByHeight = ((availH - chromeH) * 7) / 6;
    const boardW = Math.floor(Math.max(200, Math.min(availW, maxWByHeight, 610)));
    boardUnit.style.setProperty("--board-w", boardW + "px");
  }

  // ---------------- Board DOM Construction ----------------
  function buildBoardDOM() {
    previewRow.innerHTML = "";
    boardGrid.innerHTML = "";
    previewSlots.length = 0;
    cellButtons.length = 0;

    for (let c = 0; c < E.COLS; c++) {
      const slot = document.createElement("div");
      slot.className = "preview-slot";
      slot.setAttribute("data-col", String(c));
      const pDisc = document.createElement("div");
      pDisc.className = "preview-disc";
      slot.appendChild(pDisc);
      previewRow.appendChild(slot);
      previewSlots.push(slot);
    }

    for (let r = 0; r < E.ROWS; r++) {
      const rowArr = [];
      for (let c = 0; c < E.COLS; c++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cell-btn";
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("data-row", String(r));
        btn.setAttribute("data-col", String(c));
        btn.setAttribute("aria-label", "Column " + (c + 1) + ", Row " + (E.ROWS - r) + " empty");
        btn.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "mouse") {
            setHoverCol(c);
          }
        });
        btn.addEventListener("focus", () => setHoverCol(c));
        btn.addEventListener("click", () => handleColumnInput(c));
        boardGrid.appendChild(btn);
        rowArr.push(btn);
      }
      cellButtons.push(rowArr);
    }

    boardGrid.addEventListener("pointerleave", () => {
      clearColumnHighlights();
    });
  }

  function clearColumnHighlights() {
    for (let c = 0; c < E.COLS; c++) {
      previewSlots[c].classList.remove("is-preview", "red", "yellow");
      for (let r = 0; r < E.ROWS; r++) {
        cellButtons[r][c].classList.remove("col-hover");
      }
    }
  }

  function setHoverCol(col) {
    if (col < 0 || col >= E.COLS) return;
    hoverCol = col;
    clearColumnHighlights();
    if (gameOver || isAnimating || isAiThinking) return;
    if (!E.isValidCol(board, col)) return;

    const colorClass = currentPlayer === E.PLAYER_RED ? "red" : "yellow";
    previewSlots[col].classList.add("is-preview", colorClass);
    for (let r = 0; r < E.ROWS; r++) {
      cellButtons[r][col].classList.add("col-hover");
    }
  }

  function renderBoard() {
    const showLast = Boolean(S.getState().settings.showLastMove);
    const winSet = new Set();
    if (winningCells) {
      winningCells.forEach((cell) => winSet.add(cell.row + "," + cell.col));
    }

    boardGrid.classList.toggle("has-winner", winSet.size > 0);
    boardFrame.classList.toggle("input-locked", gameOver || isAnimating || isAiThinking);

    for (let r = 0; r < E.ROWS; r++) {
      for (let c = 0; c < E.COLS; c++) {
        const val = board[r][c];
        const btn = cellButtons[r][c];
        const isLast = showLast && lastMove && lastMove.row === r && lastMove.col === c;
        const isWin = winSet.has(r + "," + c);

        btn.classList.toggle("occupied", val !== E.EMPTY);
        btn.classList.toggle("is-last", Boolean(isLast));

        if (val === E.EMPTY) {
          if (btn.firstChild) btn.innerHTML = "";
          btn.setAttribute("aria-label", "Column " + (c + 1) + ", Row " + (E.ROWS - r) + " empty");
        } else {
          const color = val === E.PLAYER_RED ? "red" : "yellow";
          let disc = btn.firstChild;
          if (!disc) {
            disc = document.createElement("span");
            btn.appendChild(disc);
          }
          disc.className = "disc " + color + (isWin ? " win-disc" : "");
          const who = val === E.PLAYER_RED ? "Red" : "Yellow";
          btn.setAttribute("aria-label", "Column " + (c + 1) + ", Row " + (E.ROWS - r) + " " + who + (isWin ? " winning disc" : ""));
        }
      }
    }
  }

  function updateHUD() {
    if (mode === "campaign") {
      const info = L.getLevel(currentLevelNum);
      hudModeTitle.textContent = "Level " + info.level + " / " + L.TOTAL_LEVELS;
      hudModeSub.textContent = info.difficultyLabel;
      gameBackLabel.textContent = "Levels";
      labelP1.textContent = "You";
      labelP2.textContent = "Computer";
    } else if (mode === "ai") {
      const preset = L.getModePreset(selectedDiff);
      hudModeTitle.textContent = "vs Computer";
      hudModeSub.textContent = preset.label;
      gameBackLabel.textContent = "Menu";
      labelP1.textContent = "You";
      labelP2.textContent = "Computer";
    } else {
      hudModeTitle.textContent = "Two Players";
      hudModeSub.textContent = "Local Match";
      gameBackLabel.textContent = "Menu";
      labelP1.textContent = "Player 1";
      labelP2.textContent = "Player 2";
    }

    hudMoves.textContent = "Moves: " + moveCount;

    pillP1.classList.toggle("active", !gameOver && currentPlayer === E.PLAYER_RED);
    pillP2.classList.toggle("active", !gameOver && currentPlayer === E.PLAYER_YELLOW);

    turnBanner.classList.remove("thinking", "win-red", "win-yellow");
    if (gameOver) {
      if (winningCells) {
        const winner = board[winningCells[0].row][winningCells[0].col];
        if (winner === E.PLAYER_RED) {
          turnBanner.classList.add("win-red");
          turnText.textContent = mode === "2p" ? "Player 1 (Red) Wins!" : "You Win!";
        } else {
          turnBanner.classList.add("win-yellow");
          turnText.textContent = mode === "2p" ? "Player 2 (Yellow) Wins!" : "Computer Wins";
        }
      } else {
        turnText.textContent = "It's a Draw!";
      }
    } else if (isAiThinking) {
      turnBanner.classList.add("thinking");
      turnText.textContent = "Computer thinking…";
    } else if (mode === "2p") {
      turnText.textContent = currentPlayer === E.PLAYER_RED ? "Player 1's turn (Red)" : "Player 2's turn (Yellow)";
    } else {
      turnText.textContent = currentPlayer === E.PLAYER_RED ? "Your turn (Red)" : "Computer's turn";
    }
  }

  // ---------------- Match Lifecycle ----------------
  function startMatch(options) {
    const opts = options || {};
    cancelPendingTimers();
    stopConfetti();
    closeActiveModal();
    gameSessionId++;

    mode = opts.mode || mode;
    if (mode === "campaign") {
      currentLevelNum = Math.max(1, Math.min(L.TOTAL_LEVELS, opts.level || S.getCurrentCampaignLevel()));
      activeAiConfig = L.getLevel(currentLevelNum).ai;
    } else if (mode === "ai") {
      selectedDiff = opts.difficulty || selectedDiff || "normal";
      S.updateSettings({ lastDifficulty: selectedDiff });
      activeAiConfig = L.getModePreset(selectedDiff);
    } else {
      activeAiConfig = null;
    }

    board = E.createBoard();
    currentPlayer = E.PLAYER_RED;
    gameOver = false;
    isAnimating = false;
    isAiThinking = false;
    moveCount = 0;
    lastMove = null;
    winningCells = null;
    hoverCol = 3;
    fallingLayer.innerHTML = "";

    showScreen("game");
    renderBoard();
    updateHUD();
    clearColumnHighlights();
    announce(
      mode === "campaign"
        ? "Starting Campaign Level " + currentLevelNum + ". Your turn, Red."
        : mode === "ai"
          ? "Starting match against Computer (" + activeAiConfig.label + "). Your turn, Red."
          : "Starting Two Players match. Player 1 Red goes first."
    );
  }

  function handleColumnInput(col) {
    A.unlock();
    if (currentScreen !== "game" || activeModal) return;
    if (gameOver || isAnimating || isAiThinking) return;
    if (mode !== "2p" && currentPlayer !== E.PLAYER_RED) return;
    if (!E.isValidCol(board, col)) return;

    dropDiscWithAnimation(col, currentPlayer);
  }

  function dropDiscWithAnimation(col, player) {
    const targetRow = E.getDropRow(board, col);
    if (targetRow === -1) return;

    const mySession = gameSessionId;
    isAnimating = true;
    clearColumnHighlights();
    boardFrame.classList.add("input-locked");

    const finishDrop = () => {
      if (mySession !== gameSessionId) return;
      fallingLayer.innerHTML = "";

      const placed = E.applyMove(board, col, player);
      if (!placed) {
        isAnimating = false;
        renderBoard();
        updateHUD();
        return;
      }

      moveCount++;
      lastMove = placed;
      isAnimating = false;
      A.playDrop(targetRow);

      const win = E.checkWinAt(board, placed.row, placed.col);
      if (win) {
        winningCells = win.cells;
        gameOver = true;
        renderBoard();
        updateHUD();
        handleGameEnd("win", win.winner);
        return;
      }

      if (E.isBoardFull(board)) {
        gameOver = true;
        renderBoard();
        updateHUD();
        handleGameEnd("draw", 0);
        return;
      }

      currentPlayer = E.getOpponent(player);
      renderBoard();
      updateHUD();

      if (mode !== "2p" && currentPlayer === E.PLAYER_YELLOW) {
        scheduleAiMove(mySession);
      } else {
        setHoverCol(hoverCol);
        announce(
          mode === "2p"
            ? (currentPlayer === E.PLAYER_RED ? "Player 1 Red's turn" : "Player 2 Yellow's turn")
            : "Your turn, Red"
        );
      }
    };

    if (!animationsEnabled()) {
      finishDrop();
      return;
    }

    // Measure exact target cell coordinates relative to fallingLayer
    const layerRect = fallingLayer.getBoundingClientRect();
    const targetBtn = cellButtons[targetRow][col];
    const targetRect = targetBtn.getBoundingClientRect();

    if (layerRect.width <= 0 || targetRect.width <= 0) {
      finishDrop();
      return;
    }

    const left = targetRect.left - layerRect.left;
    const endTop = targetRect.top - layerRect.top;
    const startTop = -targetRect.height * 1.15;
    const distance = Math.max(40, endTop - startTop);

    const disc = document.createElement("div");
    disc.className = "falling-disc " + (player === E.PLAYER_RED ? "red" : "yellow");
    disc.style.width = targetRect.width + "px";
    disc.style.height = targetRect.height + "px";
    disc.style.left = left + "px";
    disc.style.top = "0px";
    disc.style.transform = "translate3d(0, " + startTop + "px, 0)";
    fallingLayer.appendChild(disc);

    // Smooth gravity drop duration proportional to distance (consistent falling speed)
    const durationMs = Math.round(180 + targetRow * 44);
    const bounceOffset = Math.max(5, Math.min(13, targetRect.height * 0.22));

    if (typeof disc.animate === "function") {
      const anim = disc.animate(
        [
          { transform: "translate3d(0, " + startTop + "px, 0)", offset: 0, easing: "cubic-bezier(0.32, 0, 0.78, 0.25)" },
          { transform: "translate3d(0, " + endTop + "px, 0)", offset: 0.78, easing: "ease-out" },
          { transform: "translate3d(0, " + (endTop - bounceOffset) + "px, 0)", offset: 0.89, easing: "ease-in" },
          { transform: "translate3d(0, " + endTop + "px, 0)", offset: 1 }
        ],
        {
          duration: durationMs,
          fill: "forwards"
        }
      );
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        finishDrop();
      };
      anim.onfinish = done;
      // Fallback safety timer in case browser throttles WAAPI callbacks
      setTimeout(done, durationMs + 90);
      void distance;
    } else {
      // Fallback without WAAPI
      disc.style.transition = "transform " + durationMs + "ms cubic-bezier(0.3, 0, 0.8, 1)";
      requestAnimationFrame(() => {
        disc.style.transform = "translate3d(0, " + endTop + "px, 0)";
      });
      setTimeout(finishDrop, durationMs + 25);
    }
  }

  function scheduleAiMove(mySession) {
    isAiThinking = true;
    boardFrame.classList.add("input-locked");
    updateHUD();

    const delay = activeAiConfig && activeAiConfig.thinkDelayMs ? activeAiConfig.thinkDelayMs : 340;
    aiTimer = setTimeout(() => {
      aiTimer = null;
      if (mySession !== gameSessionId || gameOver) {
        isAiThinking = false;
        return;
      }
      const chosenCol = AI.chooseMove(board, E.PLAYER_YELLOW, activeAiConfig);
      isAiThinking = false;
      if (chosenCol >= 0 && E.isValidCol(board, chosenCol)) {
        dropDiscWithAnimation(chosenCol, E.PLAYER_YELLOW);
      } else {
        const valid = E.getValidColumns(board);
        if (valid.length > 0) dropDiscWithAnimation(valid[0], E.PLAYER_YELLOW);
      }
    }, delay);
  }

  function handleGameEnd(type, winner) {
    const mySession = gameSessionId;
    const isHumanWin = type === "win" && winner === E.PLAYER_RED;
    const playerMoves = Math.ceil(moveCount / 2);
    let newlyUnlocked = false;

    if (mode === "campaign") {
      if (isHumanWin) {
        S.recordMatchResult("campaign", "win");
        newlyUnlocked = S.markLevelComplete(currentLevelNum, playerMoves);
        A.playWin();
        startConfetti();
        announce("Level " + currentLevelNum + " completed! You won in " + playerMoves + " moves.");
      } else if (type === "win") {
        S.recordMatchResult("campaign", "loss");
        A.playLoss();
        announce("Good try! The computer won this round.");
      } else {
        S.recordMatchResult("campaign", "draw");
        A.playDraw();
        announce("It's a draw! Try again to win Level " + currentLevelNum + ".");
      }
    } else if (mode === "ai") {
      if (isHumanWin) {
        S.recordMatchResult("ai", "win");
        A.playWin();
        startConfetti();
        announce("Congratulations! You defeated the computer.");
      } else if (type === "win") {
        S.recordMatchResult("ai", "loss");
        A.playLoss();
        announce("Nice game! The computer won this round.");
      } else {
        S.recordMatchResult("ai", "draw");
        A.playDraw();
        announce("It's a draw!");
      }
    } else {
      S.recordMatchResult("2p", "done");
      if (type === "win") {
        A.playWin();
        startConfetti();
        announce((winner === E.PLAYER_RED ? "Player 1 Red" : "Player 2 Yellow") + " wins!");
      } else {
        A.playDraw();
        announce("It's a draw!");
      }
    }

    // Brief pause so players enjoy seeing the glowing 4-in-a-row on the board
    resultTimer = setTimeout(() => {
      resultTimer = null;
      if (mySession !== gameSessionId) return;
      showResultModal(type, winner, playerMoves, newlyUnlocked);
    }, animationsEnabled() ? 650 : 250);
  }

  function showResultModal(type, winner, playerMoves, newlyUnlocked) {
    resultBadge.className = "result-badge";
    btnResultNext.hidden = true;
    btnResultLevels.hidden = mode !== "campaign";

    if (mode === "campaign") {
      const info = L.getLevel(currentLevelNum);
      resultModeChip.textContent = "Level " + info.level + " • " + info.difficultyLabel;
      resultMovesChip.textContent = "Your moves: " + playerMoves;

      if (type === "win" && winner === E.PLAYER_RED) {
        resultBadge.classList.add("win");
        resultBadge.textContent = "🏆";
        if (currentLevelNum >= L.TOTAL_LEVELS) {
          resultTitle.textContent = "Campaign Complete!";
          resultSubtitle.textContent = "Amazing! You beat all 100 levels of Connect Four!";
        } else {
          resultTitle.textContent = "Level " + currentLevelNum + " Completed!";
          resultSubtitle.textContent = newlyUnlocked
            ? "Awesome strategy! Level " + (currentLevelNum + 1) + " is now unlocked."
            : "Great win! Ready for the next challenge?";
          btnResultNext.hidden = false;
          btnResultNext.textContent = "Next Level (" + (currentLevelNum + 1) + ")";
        }
        btnResultRetry.textContent = "Replay Level";
      } else if (type === "win") {
        resultBadge.classList.add("loss");
        resultBadge.textContent = "🙂";
        resultTitle.textContent = "So Close!";
        resultSubtitle.textContent = "Don't worry — your progress is safe. Give Level " + currentLevelNum + " another try!";
        btnResultRetry.textContent = "Retry Level";
      } else {
        resultBadge.classList.add("draw");
        resultBadge.textContent = "🤝";
        resultTitle.textContent = "It's a Draw!";
        resultSubtitle.textContent = "Well played! Win the match to unlock the next level.";
        btnResultRetry.textContent = "Retry Level";
      }
    } else if (mode === "ai") {
      const preset = L.getModePreset(selectedDiff);
      resultModeChip.textContent = "vs Computer • " + preset.label;
      resultMovesChip.textContent = "Moves: " + moveCount;
      if (type === "win" && winner === E.PLAYER_RED) {
        resultBadge.classList.add("win");
        resultBadge.textContent = "🏆";
        resultTitle.textContent = "You Won!";
        resultSubtitle.textContent = "Great four in a row! Enjoy another relaxing round anytime.";
      } else if (type === "win") {
        resultBadge.classList.add("loss");
        resultBadge.textContent = "🙂";
        resultTitle.textContent = "Computer Wins";
        resultSubtitle.textContent = "Nice try! One more game to turn the tables?";
      } else {
        resultBadge.classList.add("draw");
        resultBadge.textContent = "🤝";
        resultTitle.textContent = "It's a Draw!";
        resultSubtitle.textContent = "All 42 spaces are filled — evenly matched!";
      }
      btnResultRetry.textContent = "Play Again";
    } else {
      resultModeChip.textContent = "Two Players";
      resultMovesChip.textContent = "Moves: " + moveCount;
      if (type === "win") {
        resultBadge.classList.add("win");
        resultBadge.textContent = winner === E.PLAYER_RED ? "🔴" : "🟡";
        resultTitle.textContent = winner === E.PLAYER_RED ? "Player 1 Wins!" : "Player 2 Wins!";
        resultSubtitle.textContent = (winner === E.PLAYER_RED ? "Red" : "Yellow") + " connected four discs in a row!";
      } else {
        resultBadge.classList.add("draw");
        resultBadge.textContent = "🤝";
        resultTitle.textContent = "It's a Draw!";
        resultSubtitle.textContent = "Great match — all 42 positions filled!";
      }
      btnResultRetry.textContent = "Play Again";
    }

    const focusTarget = !btnResultNext.hidden ? btnResultNext : btnResultRetry;
    openModal(modalResult, focusTarget);
  }

  // ---------------- 100-Level Grid Renderer ----------------
  function renderLevelGrid() {
    const completed = S.getCompletedCount();
    const unlocked = S.getState().campaign.unlockedLevel;
    const currentLvl = S.getCurrentCampaignLevel();
    const pct = S.getProgressPercent();

    statCompleted.textContent = completed + " / " + L.TOTAL_LEVELS;
    statUnlocked.textContent = "Level " + unlocked;
    statPercent.textContent = pct + "%";
    progressBar.setAttribute("aria-valuenow", String(pct));
    progressFill.style.width = pct + "%";
    btnPlayCurrentLabel.textContent = "Play Lv " + currentLvl;

    levelsContainer.innerHTML = "";
    const frag = document.createDocumentFragment();
    let currentBtnEl = null;

    L.TIERS.forEach((tier) => {
      const band = document.createElement("section");
      band.className = "level-band";
      band.setAttribute("aria-label", "Levels " + tier.start + " to " + tier.end);

      const header = document.createElement("div");
      header.className = "band-header";
      const h3 = document.createElement("h3");
      h3.className = "band-title";
      h3.textContent = "Level " + tier.start + "–" + tier.end;
      const badge = document.createElement("span");
      badge.className = "band-tier " + tier.badge;
      badge.textContent = tier.label;
      header.appendChild(h3);
      header.appendChild(badge);
      band.appendChild(header);

      const grid = document.createElement("div");
      grid.className = "band-grid";

      for (let lvl = tier.start; lvl <= tier.end; lvl++) {
        const isDone = S.isLevelCompleted(lvl);
        const isOpen = S.isLevelUnlocked(lvl);
        const isCurrent = lvl === currentLvl && !isDone;

        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "level-tile";
        tile.setAttribute("data-level", String(lvl));

        const numEl = document.createElement("span");
        numEl.className = "level-num";
        numEl.textContent = String(lvl);
        const tagEl = document.createElement("span");
        tagEl.className = "level-state-tag";

        if (isDone) {
          tile.classList.add("is-completed");
          tagEl.textContent = "✓ Done";
          tile.setAttribute("aria-label", "Level " + lvl + " completed. " + tier.label + ". Replay.");
        } else if (isCurrent) {
          tile.classList.add("is-current");
          tagEl.textContent = "Play";
          tile.setAttribute("aria-label", "Level " + lvl + " current level. " + tier.label + ". Start.");
          currentBtnEl = tile;
        } else if (isOpen) {
          tagEl.textContent = "Open";
          tile.setAttribute("aria-label", "Level " + lvl + " unlocked. " + tier.label + ". Start.");
        } else {
          tile.classList.add("is-locked");
          tile.disabled = true;
          tagEl.textContent = "🔒";
          tile.setAttribute("aria-label", "Level " + lvl + " locked.");
        }

        tile.appendChild(numEl);
        tile.appendChild(tagEl);

        if (isOpen) {
          tile.addEventListener("click", () => {
            A.unlock();
            A.playClick();
            startMatch({ mode: "campaign", level: lvl });
          });
        }

        grid.appendChild(tile);
      }

      band.appendChild(grid);
      frag.appendChild(band);
    });

    levelsContainer.appendChild(frag);

    if (currentBtnEl && levelsScroll && currentLvl > 10) {
      requestAnimationFrame(() => {
        try {
          currentBtnEl.scrollIntoView({ block: "center", behavior: "auto" });
        } catch (err) {
          // Ignore scroll fallback
        }
      });
    } else if (levelsScroll) {
      levelsScroll.scrollTop = 0;
    }
  }

  // ---------------- Confetti Celebration ----------------
  function startConfetti() {
    if (!confettiCanvas || !animationsEnabled()) return;
    const ctx = confettiCanvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCanvas.width = Math.floor(w * dpr);
    confettiCanvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#e53935", "#f7c519", "#2368c9", "#1f9d55", "#ff7a70", "#7c3aed"];
    confettiParticles = [];
    for (let i = 0; i < 90; i++) {
      confettiParticles.push({
        x: Math.random() * w,
        y: -20 - Math.random() * h * 0.45,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 2.2 + Math.random() * 3.4,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: colors[i % colors.length],
        life: 1
      });
    }

    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (let i = 0; i < confettiParticles.length; i++) {
        const p = confettiParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045;
        p.rot += p.vrot;
        if (p.y > h * 0.78) p.life -= 0.025;
        if (p.life <= 0 || p.y > h + 30) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive > 0) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        confettiRaf = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };
    confettiRaf = requestAnimationFrame(tick);
  }

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = 0;
    }
    confettiParticles = [];
    if (confettiCanvas) {
      const ctx = confettiCanvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  // ---------------- Event Wiring ----------------
  function bindEvents() {
    // Menu navigation
    btnOpenCampaign.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      showScreen("levels");
    });

    btnOpenAi.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      syncDifficultyOptions();
      openModal(modalAi, btnStartAiMatch);
    });

    btnStart2p.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      startMatch({ mode: "2p" });
    });

    btnOpenHowto.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      openModal(modalHowto);
    });

    btnOpenSettings.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      syncSettingsModal();
      openModal(modalSettings);
    });

    // AI Difficulty Modal
    diffOptions.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedDiff = btn.getAttribute("data-diff") || "normal";
        syncDifficultyOptions();
        A.playClick();
      });
    });

    btnStartAiMatch.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      startMatch({ mode: "ai", difficulty: selectedDiff });
    });

    // Campaign Screen
    btnLevelsBack.addEventListener("click", () => {
      A.playClick();
      showScreen("menu");
    });

    btnPlayCurrent.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      startMatch({ mode: "campaign", level: S.getCurrentCampaignLevel() });
    });

    // Gameplay Controls
    btnGameBack.addEventListener("click", () => {
      cancelPendingTimers();
      gameSessionId++;
      A.playClick();
      showScreen(mode === "campaign" ? "levels" : "menu");
    });

    const restartCurrentMatch = () => {
      A.unlock();
      A.playClick();
      startMatch({
        mode,
        level: currentLevelNum,
        difficulty: selectedDiff
      });
    };

    btnGameRestart.addEventListener("click", restartCurrentMatch);
    btnFooterRestart.addEventListener("click", restartCurrentMatch);

    btnFooterMenu.addEventListener("click", () => {
      cancelPendingTimers();
      gameSessionId++;
      A.playClick();
      showScreen("menu");
    });

    // Result Modal Buttons
    btnResultNext.addEventListener("click", () => {
      A.unlock();
      A.playClick();
      startMatch({ mode: "campaign", level: Math.min(L.TOTAL_LEVELS, currentLevelNum + 1) });
    });

    btnResultRetry.addEventListener("click", restartCurrentMatch);

    btnResultLevels.addEventListener("click", () => {
      cancelPendingTimers();
      gameSessionId++;
      A.playClick();
      closeActiveModal();
      showScreen("levels");
    });

    btnResultMenu.addEventListener("click", () => {
      cancelPendingTimers();
      gameSessionId++;
      A.playClick();
      closeActiveModal();
      showScreen("menu");
    });

    // Generic modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        A.playClick();
        closeActiveModal();
      });
    });

    [modalAi, modalHowto, modalSettings].forEach((backdrop) => {
      if (!backdrop) return;
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeActiveModal();
      });
    });

    // Sound buttons
    soundButtons.forEach((btn) => btn.addEventListener("click", toggleSound));

    // Settings toggles
    optSound.addEventListener("change", () => {
      S.updateSettings({ soundEnabled: optSound.checked });
      syncSoundUI();
      if (optSound.checked) {
        A.unlock();
        A.playClick();
      }
    });

    optAnimations.addEventListener("change", () => {
      S.updateSettings({ animationsEnabled: optAnimations.checked });
      A.playClick();
    });

    optLastMove.addEventListener("change", () => {
      S.updateSettings({ showLastMove: optLastMove.checked });
      renderBoard();
      A.playClick();
    });

    btnResetProgress.addEventListener("click", () => {
      btnResetProgress.hidden = true;
      resetConfirmRow.hidden = false;
    });

    btnResetCancel.addEventListener("click", () => {
      resetConfirmRow.hidden = true;
      btnResetProgress.hidden = false;
    });

    btnResetConfirm.addEventListener("click", () => {
      S.resetCampaignProgress();
      syncSettingsModal();
      updateMenuSummary();
      A.playClick();
      announce("Campaign progress reset to Level 1.");
    });

    // Fullscreen binding via shared GPG.fullscreen
    if (window.GPG && window.GPG.fullscreen && window.GPG.fullscreen.bindButton) {
      fsButtons.forEach((btn) => {
        window.GPG.fullscreen.bindButton(btn, {
          target: document.documentElement,
          hideWhenUnsupported: true
        });
      });
    }

    // Keyboard Controls
    document.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      const key = e.key;
      if (key === "m" || key === "M") {
        toggleSound();
        return;
      }
      if ((key === "f" || key === "F") && window.GPG && window.GPG.fullscreen && window.GPG.fullscreen.isSupported()) {
        window.GPG.fullscreen.toggle(document.documentElement);
        return;
      }

      if (activeModal) return; // Modal focus trap handles Escape

      if (currentScreen !== "game") return;

      if (key === "ArrowLeft" || key === "a" || key === "A") {
        e.preventDefault();
        setHoverCol((hoverCol + E.COLS - 1) % E.COLS);
      } else if (key === "ArrowRight" || key === "d" || key === "D") {
        e.preventDefault();
        setHoverCol((hoverCol + 1) % E.COLS);
      } else if (key >= "1" && key <= "7") {
        e.preventDefault();
        const col = parseInt(key, 10) - 1;
        setHoverCol(col);
        handleColumnInput(col);
      } else if (key === "ArrowDown" || key === " " || key === "Enter") {
        // Avoid interfering if a UI button (Menu/Restart) currently has keyboard focus
        const focused = document.activeElement;
        if (focused && focused.tagName === "BUTTON" && !focused.classList.contains("cell-btn")) {
          return;
        }
        e.preventDefault();
        handleColumnInput(hoverCol);
      } else if (key === "r" || key === "R") {
        e.preventDefault();
        restartCurrentMatch();
      } else if (key === "Escape") {
        e.preventDefault();
        cancelPendingTimers();
        gameSessionId++;
        showScreen(mode === "campaign" ? "levels" : "menu");
      }
    });

    // Resize / Orientation syncing
    if (window.GPG && window.GPG.viewport && window.GPG.viewport.onResize) {
      window.GPG.viewport.onResize(() => {
        if (currentScreen === "game") fitBoardToViewport();
      });
    } else {
      window.addEventListener("resize", () => {
        if (currentScreen === "game") fitBoardToViewport();
      });
    }
  }

  // ---------------- PWA Install & Service Worker ----------------
  function initPwa() {
    let deferredPrompt = null;
    const isStandalone = window.GPG && window.GPG.isStandalone ? window.GPG.isStandalone() : false;

    if (!isStandalone && btnInstallPwa) {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        btnInstallPwa.hidden = false;
      });

      btnInstallPwa.addEventListener("click", async () => {
        if (!deferredPrompt) return;
        btnInstallPwa.disabled = true;
        deferredPrompt.prompt();
        try {
          const choice = await deferredPrompt.userChoice;
          if (choice && choice.outcome === "accepted") {
            btnInstallPwa.hidden = true;
          }
        } catch (err) {
          console.warn("[Connect Four] Install prompt error:", err);
        } finally {
          deferredPrompt = null;
          btnInstallPwa.disabled = false;
        }
      });

      window.addEventListener("appinstalled", () => {
        deferredPrompt = null;
        btnInstallPwa.hidden = true;
      });
    }

    if (window.GPG && window.GPG.registerSW) {
      window.addEventListener("load", () => {
        window.GPG.registerSW("./service-worker.js", "./");
      });
    }
  }

  // ---------------- Initialization ----------------
  function init() {
    buildBoardDOM();
    syncSoundUI();
    syncDifficultyOptions();
    updateMenuSummary();
    bindEvents();
    initPwa();
    showScreen("menu");

    // Expose read-only inspection API for automated Playwright testing
    window.__GPC4__ = {
      getState: () => ({
        screen: currentScreen,
        mode,
        level: currentLevelNum,
        difficulty: selectedDiff,
        board: E.cloneBoard(board),
        currentPlayer,
        gameOver,
        isAnimating,
        isAiThinking,
        moveCount,
        lastMove,
        winningCells,
        completedCount: S.getCompletedCount(),
        unlockedLevel: S.getState().campaign.unlockedLevel
      }),
      getAiMove: (b, player, cfg) => AI.chooseMove(b, player, cfg),
      getLevelConfig: (lvl) => L.getLevel(lvl),
      getTotalLevels: () => L.TOTAL_LEVELS
    };
  }

  init();
})();
