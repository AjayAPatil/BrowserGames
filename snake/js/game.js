/* ============================================================================
   Graph Paper Snake — Main Game Controller
   Fixed-timestep simulation, 5 modes, 4 difficulties, power-ups, combo system,
   saved session resume, achievements, modals, and accessibility wiring.
   ============================================================================ */
(function () {
  'use strict';

  var SG = window.SnakeGame;
  if (!SG || !SG.storage || !SG.modes || !SG.food || !SG.powerups || !SG.snake || !SG.renderer || !SG.input || !SG.audio || !SG.achievements) {
    console.error('[Snake] Missing required module(s).');
    return;
  }

  // ---- DOM refs ----
  var el = {
    playfield: document.getElementById('playfield'),
    canvas: document.getElementById('c'),
    padDock: document.getElementById('padDock'),
    pad: document.getElementById('pad'),
    backLink: document.getElementById('backLink'),
    hudMode: document.getElementById('hudMode'),
    hudDiff: document.getElementById('hudDiff'),
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    timerPill: document.getElementById('timerPill'),
    timerLbl: document.getElementById('timerLbl'),
    timerVal: document.getElementById('timerVal'),
    pauseBtn: document.getElementById('pauseBtn'),
    pauseIcon: document.getElementById('pauseIcon'),
    pauseText: document.getElementById('pauseText'),
    soundBtn: document.getElementById('soundBtn'),
    soundIcon: document.getElementById('soundIcon'),
    restartBtn: document.getElementById('restartBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    statusBar: document.getElementById('statusBar'),
    toastContainer: document.getElementById('toastContainer'),

    // Overlay (Menu / Pause / Game Over)
    overlay: document.getElementById('overlay'),
    overlayCard: document.getElementById('overlayCard'),
    menuBrand: document.getElementById('menuBrand'),
    overlayTitle: document.getElementById('overlayTitle'),
    newBestTag: document.getElementById('newBestTag'),
    menuSummary: document.getElementById('menuSummary'),
    sumBest: document.getElementById('sumBest'),
    sumDiff: document.getElementById('sumDiff'),
    sumMode: document.getElementById('sumMode'),
    overlayMsg: document.getElementById('overlayMsg'),
    modeBlock: document.getElementById('modeBlock'),
    modeGrid: document.getElementById('modeGrid'),
    modePowerBadge: document.getElementById('modePowerBadge'),
    modeDesc: document.getElementById('modeDesc'),
    diffBlock: document.getElementById('diffBlock'),
    diffRow: document.getElementById('diffRow'),
    gameoverGrid: document.getElementById('gameoverGrid'),
    goAchList: document.getElementById('goAchList'),
    overlayBtn: document.getElementById('overlayBtn'),
    continueBtn: document.getElementById('continueBtn'),
    restartOverlayBtn: document.getElementById('restartOverlayBtn'),
    mainMenuBtn: document.getElementById('mainMenuBtn'),
    menuLinks: document.getElementById('menuLinks'),
    openScoresBtn: document.getElementById('openScoresBtn'),
    openAchBtn: document.getElementById('openAchBtn'),
    openSettingsFromMenuBtn: document.getElementById('openSettingsFromMenuBtn'),
    openHelpBtn: document.getElementById('openHelpBtn'),

    // Settings modal
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    doneSettingsBtn: document.getElementById('doneSettingsBtn'),
    setDifficulty: document.getElementById('setDifficulty'),
    setControlMode: document.getElementById('setControlMode'),
    setPowerups: document.getElementById('setPowerups'),
    setMouseSteer: document.getElementById('setMouseSteer'),
    setAutoPause: document.getElementById('setAutoPause'),
    setSound: document.getElementById('setSound'),
    setReducedMotion: document.getElementById('setReducedMotion'),
    setHighContrast: document.getElementById('setHighContrast'),
    gridMeta: document.getElementById('gridMeta'),
    resetStatsBtn: document.getElementById('resetStatsBtn'),

    // High Scores modal
    scoresModal: document.getElementById('scoresModal'),
    closeScoresBtn: document.getElementById('closeScoresBtn'),
    doneScoresBtn: document.getElementById('doneScoresBtn'),
    scoresTableBody: document.getElementById('scoresTableBody'),
    statsSummaryGrid: document.getElementById('statsSummaryGrid'),
    resetStatsScoresBtn: document.getElementById('resetStatsScoresBtn'),

    // Achievements modal
    achModal: document.getElementById('achModal'),
    closeAchBtn: document.getElementById('closeAchBtn'),
    doneAchBtn: document.getElementById('doneAchBtn'),
    achSummary: document.getElementById('achSummary'),
    achList: document.getElementById('achList'),

    // How to Play modal
    helpModal: document.getElementById('helpModal'),
    closeHelpBtn: document.getElementById('closeHelpBtn'),
    doneHelpBtn: document.getElementById('doneHelpBtn')
  };

  // ---- Persistent state ----
  var data = SG.storage.load();
  SG.audio.setEnabled(data.settings.sound);

  // ---- Runtime game state ----
  var state = 'menu'; // 'menu' | 'running' | 'paused' | 'gameover'
  var activeModal = null; // null | 'settings' | 'scores' | 'ach' | 'help'
  var stateBeforeModal = 'menu';
  var cols = 22, rows = 18, cell = 24, dpr = 1;
  var renderer = SG.renderer.create(el.canvas);

  var currentMode = SG.modes.getMode(data.settings.mode);
  var currentDiff = SG.modes.getDifficulty(data.settings.difficulty);
  var snake = SG.snake.create(cols, rows, 3);
  var food = SG.food.createState();
  var blocks = [];
  var activePowerups = SG.powerups.createState();

  var score = 0;
  var foodEaten = 0;
  var normalFoodEaten = 0;
  var goldenEaten = 0;
  var combo = 0;
  var maxCombo = 0;
  var comboRemaining = 0;
  var elapsedSec = 0;
  var remainingSec = 0;
  var obstacleWave = 0;
  var speedStep = 0;
  var runPowerupsEnabled = false;
  var isBoostActive = false;
  var autoPausedByLeave = false;
  var lastAutoPauseAt = 0;
  var runNewAchievements = [];
  var sessionBestBefore = 0;
  var playTimeAccum = 0;

  // Animation loop
  var rafId = 0;
  var lastFrameTime = 0;
  var accumulator = 0;
  var resizeScheduled = false;

  // HUD diff cache (minimize DOM writes)
  var hudCache = {
    score: -1,
    best: -1,
    timerText: '',
    timerUrgent: false,
    statusHTML: ''
  };

  // Reset confirmation timers
  var resetArmed = { btn: null, timer: null };

  // Reduced motion media observer
  var reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function isReducedMotion() {
    return data.settings.reducedMotion || !!(reducedMotionQuery && reducedMotionQuery.matches);
  }

  // ---- Utilities ----
  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function formatDurationShort(sec) {
    var s = Math.max(0, Math.floor(sec));
    if (s < 60) return s + 's';
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    if (h > 0) return h + 'h ' + m + 'm';
    return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
  }

  function getModeBest(modeId) {
    return (data.stats.bestByMode && data.stats.bestByMode[modeId]) || 0;
  }

  function getComboMultiplier(streak) {
    if (streak >= 8) return 4;
    if (streak >= 5) return 3;
    if (streak >= 3) return 2;
    return 1;
  }

  function currentDelayMs() {
    var base = currentDiff.baseDelay;
    if (currentMode.speedRamp) {
      var reduction = speedStep * currentDiff.speedStepMs;
      base = Math.max(currentDiff.minDelay, base - reduction);
    }
    if (isBoostActive) {
      base = Math.min(base, currentDiff.boostDelay);
    }
    return base * SG.powerups.speedFactor(activePowerups);
  }

  function applyVisualPrefs() {
    document.body.classList.toggle('reduced-motion', !!data.settings.reducedMotion);
    document.body.classList.toggle('high-contrast', !!data.settings.highContrast);
    var showPad = data.settings.controlMode === 'buttons' || data.settings.controlMode === 'both';
    document.body.classList.toggle('buttons-enabled', showPad);
    el.canvas.classList.toggle('wrap-mode', currentMode.wrap);
    renderer.refreshTheme();
  }

  function detectAndroidStandalone() {
    if (!/Android/i.test(navigator.userAgent || '')) return false;
    try {
      return window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.navigator.standalone === true ||
        (document.referrer && document.referrer.indexOf('android-app://') === 0);
    } catch (e) {
      return false;
    }
  }

  function syncViewportEnv() {
    document.documentElement.classList.toggle('android-standalone', detectAndroidStandalone());
    var h = window.innerHeight;
    if (window.visualViewport && window.visualViewport.height > 0) {
      h = Math.min(h, Math.round(window.visualViewport.height));
    }
    if (h > 0) document.documentElement.style.setProperty('--app-height', h + 'px');
  }

  // ---- HUD & Status Bar ----
  function syncSoundButton() {
    var on = !!data.settings.sound;
    el.soundBtn.classList.toggle('is-muted', !on);
    el.soundBtn.setAttribute('aria-label', on ? 'Mute sound' : 'Unmute sound');
    el.soundBtn.setAttribute('title', on ? 'Mute sound (M)' : 'Unmute sound (M)');
    el.soundIcon.innerHTML = on
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>';
  }

  function syncPauseButton() {
    if (state === 'running') {
      el.pauseBtn.disabled = false;
      el.restartBtn.disabled = false;
      el.pauseText.textContent = 'Pause';
      el.pauseBtn.setAttribute('aria-label', 'Pause game');
      el.pauseIcon.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect>';
    } else if (state === 'paused') {
      el.pauseBtn.disabled = false;
      el.restartBtn.disabled = false;
      el.pauseText.textContent = 'Resume';
      el.pauseBtn.setAttribute('aria-label', 'Resume game');
      el.pauseIcon.innerHTML = '<polygon points="7,5 19,12 7,19"></polygon>';
    } else {
      el.pauseBtn.disabled = true;
      el.restartBtn.disabled = (state === 'menu');
      el.pauseText.textContent = 'Pause';
      el.pauseBtn.setAttribute('aria-label', 'Pause game');
      el.pauseIcon.innerHTML = '<rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect>';
    }
  }

  function syncHud() {
    el.hudMode.textContent = currentMode.shortName;
    el.hudDiff.textContent = currentDiff.label;
    if (score !== hudCache.score) {
      el.score.textContent = String(score);
      hudCache.score = score;
    }
    var modeBest = getModeBest(currentMode.id);
    if (modeBest !== hudCache.best) {
      el.best.textContent = String(modeBest);
      hudCache.best = modeBest;
    }

    var showTimer = currentMode.timeLimitSec > 0 || currentMode.id === 'survival';
    el.timerPill.hidden = !showTimer;
    if (showTimer) {
      var text, urgent = false;
      if (currentMode.timeLimitSec > 0) {
        el.timerLbl.textContent = 'Time';
        var rem = Math.max(0, state === 'menu' ? currentMode.timeLimitSec : remainingSec);
        text = rem.toFixed(rem < 10 && rem > 0 ? 1 : 0) + 's';
        urgent = rem <= 10 && state === 'running';
      } else {
        el.timerLbl.textContent = 'Surv';
        text = formatTime(state === 'menu' ? 0 : elapsedSec);
      }
      if (text !== hudCache.timerText) {
        el.timerVal.textContent = text;
        hudCache.timerText = text;
      }
      if (urgent !== hudCache.timerUrgent) {
        el.timerPill.classList.toggle('urgent', urgent);
        hudCache.timerUrgent = urgent;
      }
    }
    syncStatusBar();
  }

  function syncStatusBar() {
    var parts = [];
    if (state === 'running' || state === 'paused') {
      if (isBoostActive) {
        parts.push('<span class="status-chip boost">⚡ BOOST</span>');
      }
      var mult = getComboMultiplier(combo);
      if (combo >= 2 && comboRemaining > 0) {
        var cw = currentDiff.comboWindow || 4.5;
        var cpct = Math.max(0, Math.min(1, comboRemaining / cw));
        parts.push(
          '<span class="status-chip combo">🔥 ' + (mult > 1 ? mult + '× ' : '') + 'Combo ' + combo +
          '<i class="chip-bar" style="transform:scaleX(' + cpct.toFixed(2) + ')"></i></span>'
        );
      }
      if (activePowerups.slow > 0) {
        var spct = activePowerups.slow / SG.powerups.TYPES.slow.duration;
        parts.push(
          '<span class="status-chip slow">◷ Slow ' + activePowerups.slow.toFixed(1) + 's' +
          '<i class="chip-bar" style="transform:scaleX(' + spct.toFixed(2) + ')"></i></span>'
        );
      }
      if (activePowerups.double > 0) {
        var dpct = activePowerups.double / SG.powerups.TYPES.double.duration;
        parts.push(
          '<span class="status-chip double">2× Score ' + activePowerups.double.toFixed(1) + 's' +
          '<i class="chip-bar" style="transform:scaleX(' + dpct.toFixed(2) + ')"></i></span>'
        );
      }
      if (activePowerups.shield > 0) {
        parts.push('<span class="status-chip shield">🛡 Shield Ready<i class="chip-bar"></i></span>');
      }
    }
    var html = parts.join('');
    if (html !== hudCache.statusHTML) {
      el.statusBar.innerHTML = html;
      hudCache.statusHTML = html;
    }
  }

  // ---- Toast Notifications (Achievements) ----
  function showAchievementToast(ach) {
    if (!el.toastContainer) return;
    var node = document.createElement('div');
    node.className = 'toast';
    node.setAttribute('role', 'status');
    node.innerHTML =
      '<span class="toast-icon" aria-hidden="true">' + ach.icon + '</span>' +
      '<div class="toast-body">' +
      '<span class="toast-kicker">Achievement Unlocked</span>' +
      '<span class="toast-title">' + ach.title + '</span>' +
      '<span class="toast-desc">' + ach.desc + '</span>' +
      '</div>';
    el.toastContainer.appendChild(node);
    SG.audio.play('achievement');
    setTimeout(function () {
      node.classList.add('leaving');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 280);
    }, 3400);
  }

  function checkAchievements(completedChallengeNoHit) {
    var runInfo = {
      score: score,
      length: snake.body.length,
      elapsedSec: elapsedSec,
      maxCombo: maxCombo,
      completedChallengeNoHit: !!completedChallengeNoHit
    };
    var newly = SG.achievements.evaluate(data.achievements, runInfo, data.stats);
    if (newly.length) {
      SG.storage.save(data);
      for (var i = 0; i < newly.length; i++) {
        runNewAchievements.push(newly[i]);
        showAchievementToast(newly[i]);
      }
    }
  }

  // ---- Board sizing & resize handling ----
  function resizeBoard() {
    syncViewportEnv();
    var pcs = getComputedStyle(el.playfield);
    var padL = parseFloat(pcs.paddingLeft) || 0;
    var padR = parseFloat(pcs.paddingRight) || 0;
    var padT = parseFloat(pcs.paddingTop) || 0;
    var padB = parseFloat(pcs.paddingBottom) || 0;
    var innerW = el.playfield.clientWidth - padL - padR;
    var innerH = el.playfield.clientHeight - padT - padB;
    if (innerW < 120 || innerH < 120) return;

    var availW = Math.max(120, innerW - 12);
    var availH = Math.max(120, innerH - 12);
    var minDim = Math.min(availW, availH);
    var targetCell = Math.max(18, Math.min(34, Math.floor(minDim / 18)));
    var newCols = Math.max(12, Math.floor(availW / targetCell));
    var newRows = Math.max(12, Math.floor(availH / targetCell));
    var newDpr = Math.min(window.devicePixelRatio || 1, 2);

    var dimsChanged = newCols !== cols || newRows !== rows;
    var visualChanged = dimsChanged || targetCell !== cell || newDpr !== dpr;
    if (!visualChanged && el.canvas.width > 0) return;

    cols = newCols;
    rows = newRows;
    cell = targetCell;
    dpr = newDpr;

    renderer.configure(cols, rows, cell, dpr);
    el.playfield.style.backgroundSize = cell + 'px ' + cell + 'px';
    el.padDock.style.backgroundSize = cell + 'px ' + cell + 'px';
    el.gridMeta.textContent = cols + ' × ' + rows + ' grid';

    if (dimsChanged) {
      if (state === 'menu' || state === 'gameover') {
        resetBoardPreview();
      } else {
        SG.snake.adaptToBounds(snake, cols, rows);
        blocks = blocks.filter(function (b) { return b[0] >= 0 && b[1] >= 0 && b[0] < cols && b[1] < rows; });
        SG.food.clampToBounds(food, cols, rows, snake.body, blocks);
        if (state === 'running') {
          pause(false, 'Board resized. Press Resume or Space to continue.');
        }
      }
    }
    drawFrame(performance.now());
  }

  function scheduleResize() {
    if (resizeScheduled) return;
    resizeScheduled = true;
    requestAnimationFrame(function () {
      resizeScheduled = false;
      resizeBoard();
    });
  }

  // ---- Menu / Overlay UI ----
  function buildModeSelectors() {
    el.modeGrid.innerHTML = '';
    SG.modes.MODE_ORDER.forEach(function (id) {
      var m = SG.modes.getMode(id);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mode-pill' + (id === data.settings.mode ? ' active' : '');
      btn.setAttribute('data-mode', id);
      btn.setAttribute('aria-pressed', id === data.settings.mode ? 'true' : 'false');
      btn.innerHTML = '<span class="mi" aria-hidden="true">' + m.icon + '</span><span>' + m.shortName + '</span>';
      btn.addEventListener('click', function () {
        SG.audio.unlock();
        SG.audio.play('button');
        data.settings.mode = id;
        currentMode = m;
        SG.storage.save(data);
        applyVisualPrefs();
        syncMenuSelectors();
        resetBoardPreview();
        syncHud();
        drawFrame(performance.now());
      });
      el.modeGrid.appendChild(btn);
    });

    el.diffRow.innerHTML = '';
    SG.modes.DIFFICULTY_ORDER.forEach(function (id) {
      var d = SG.modes.getDifficulty(id);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-pill' + (id === data.settings.difficulty ? ' active' : '');
      btn.setAttribute('data-diff', id);
      btn.setAttribute('aria-pressed', id === data.settings.difficulty ? 'true' : 'false');
      btn.textContent = d.label;
      btn.addEventListener('click', function () {
        SG.audio.unlock();
        SG.audio.play('button');
        data.settings.difficulty = id;
        currentDiff = d;
        SG.storage.save(data);
        syncMenuSelectors();
        syncHud();
      });
      el.diffRow.appendChild(btn);
    });
  }

  function syncMenuSelectors() {
    var modeBtns = el.modeGrid.querySelectorAll('.mode-pill');
    for (var i = 0; i < modeBtns.length; i++) {
      var act = modeBtns[i].getAttribute('data-mode') === data.settings.mode;
      modeBtns[i].classList.toggle('active', act);
      modeBtns[i].setAttribute('aria-pressed', act ? 'true' : 'false');
    }
    var diffBtns = el.diffRow.querySelectorAll('.diff-pill');
    for (var j = 0; j < diffBtns.length; j++) {
      var dAct = diffBtns[j].getAttribute('data-diff') === data.settings.difficulty;
      diffBtns[j].classList.toggle('active', dAct);
      diffBtns[j].setAttribute('aria-pressed', dAct ? 'true' : 'false');
    }
    el.modeDesc.textContent = currentMode.summary;
    el.modePowerBadge.textContent = currentMode.allowPowerups
      ? (data.settings.powerupsEnabled ? 'Power-ups: ON' : 'Power-ups: OFF')
      : 'Pure Mode (No Power-ups)';
    el.sumBest.textContent = String(getModeBest(currentMode.id));
    el.sumDiff.textContent = currentDiff.label;
    el.sumMode.textContent = currentMode.shortName;
  }

  function showMenu() {
    stopBoost();
    input.resetPointers();
    stopLoop();
    if (state === 'running' || state === 'paused') {
      saveSessionSnapshot();
    }
    state = 'menu';
    currentMode = SG.modes.getMode(data.settings.mode);
    currentDiff = SG.modes.getDifficulty(data.settings.difficulty);
    applyVisualPrefs();
    resetBoardPreview();
    syncHud();
    syncPauseButton();
    syncMenuSelectors();

    el.menuBrand.hidden = false;
    el.overlayTitle.textContent = 'Graph Paper Snake';
    el.newBestTag.classList.remove('show');
    el.menuSummary.hidden = false;
    el.overlayMsg.textContent = '';
    el.overlayMsg.hidden = true;
    el.modeBlock.hidden = false;
    el.diffBlock.hidden = false;
    el.gameoverGrid.hidden = true;
    el.goAchList.hidden = true;
    el.goAchList.innerHTML = '';

    el.overlayBtn.textContent = 'Play Game';
    el.continueBtn.hidden = !SG.storage.validateSession(data.savedSession);
    el.restartOverlayBtn.hidden = true;
    el.mainMenuBtn.hidden = true;
    el.menuLinks.hidden = false;

    el.overlay.classList.remove('hide');
    drawFrame(performance.now());
  }

  function showPauseOverlay(msg) {
    el.menuBrand.hidden = true;
    el.overlayTitle.textContent = 'Paused';
    el.newBestTag.classList.remove('show');
    el.menuSummary.hidden = true;
    el.overlayMsg.hidden = false;
    el.overlayMsg.textContent = msg || 'Press Resume, Space, or P to keep playing.';
    el.modeBlock.hidden = true;
    el.diffBlock.hidden = true;
    el.gameoverGrid.hidden = true;
    el.goAchList.hidden = true;

    el.overlayBtn.textContent = 'Resume';
    el.continueBtn.hidden = true;
    el.restartOverlayBtn.hidden = false;
    el.mainMenuBtn.hidden = false;
    el.menuLinks.hidden = true;

    el.overlay.classList.remove('hide');
  }

  function showGameOverOverlay(title, isNewBest, msg) {
    el.menuBrand.hidden = true;
    el.overlayTitle.textContent = title;
    el.newBestTag.classList.toggle('show', !!isNewBest);
    el.menuSummary.hidden = true;
    el.overlayMsg.hidden = !msg;
    el.overlayMsg.textContent = msg || '';
    el.modeBlock.hidden = true;
    el.diffBlock.hidden = true;
    el.gameoverGrid.hidden = false;

    var modeBest = getModeBest(currentMode.id);
    el.gameoverGrid.innerHTML =
      '<div class="go-stat"><span>Final Score</span><b>' + score + '</b></div>' +
      '<div class="go-stat"><span>Best (' + currentMode.shortName + ')</span><b>' + modeBest + '</b></div>' +
      '<div class="go-stat"><span>Food Collected</span><b>' + foodEaten + '</b></div>' +
      '<div class="go-stat"><span>Survival Time</span><b>' + formatTime(elapsedSec) + '</b></div>' +
      '<div class="go-stat"><span>Max Length</span><b>' + snake.body.length + '</b></div>' +
      '<div class="go-stat"><span>Max Combo</span><b>' + (maxCombo >= 3 ? getComboMultiplier(maxCombo) + '× (' + maxCombo + ')' : String(maxCombo)) + '</b></div>' +
      '<div class="go-stat"><span>Mode</span><b>' + currentMode.name + '</b></div>' +
      '<div class="go-stat"><span>Difficulty</span><b>' + currentDiff.label + '</b></div>';

    if (runNewAchievements.length) {
      el.goAchList.hidden = false;
      el.goAchList.innerHTML = runNewAchievements.map(function (a) {
        return '<span class="go-ach-badge">' + a.icon + ' ' + a.title + '</span>';
      }).join('');
    } else {
      el.goAchList.hidden = true;
      el.goAchList.innerHTML = '';
    }

    el.overlayBtn.textContent = 'Play Again';
    el.continueBtn.hidden = true;
    el.restartOverlayBtn.hidden = true;
    el.mainMenuBtn.hidden = false;
    el.menuLinks.hidden = true;

    el.overlay.classList.remove('hide');
  }

  // ---- Session Save / Resume ----
  function saveSessionSnapshot() {
    if (state !== 'running' && state !== 'paused') return;
    data.savedSession = {
      mode: currentMode.id,
      difficulty: currentDiff.id,
      cols: cols,
      rows: rows,
      snake: snake.body.map(function (s) { return [s[0], s[1]]; }),
      dir: [snake.dir[0], snake.dir[1]],
      score: score,
      foodEaten: foodEaten,
      normalFoodEaten: normalFoodEaten,
      goldenEaten: goldenEaten,
      combo: combo,
      maxCombo: maxCombo,
      comboRemaining: comboRemaining,
      elapsedSec: elapsedSec,
      remainingSec: remainingSec,
      obstacleWave: obstacleWave,
      speedStep: speedStep,
      pendingGrowth: snake.pendingGrowth,
      blocks: blocks.map(function (b) { return [b[0], b[1]]; }),
      normalFood: food.normal ? [food.normal[0], food.normal[1]] : null,
      activePowerups: {
        slow: activePowerups.slow,
        double: activePowerups.double,
        shield: activePowerups.shield,
        shieldGrace: activePowerups.shieldGrace
      },
      powerupsEnabled: runPowerupsEnabled,
      savedAt: Date.now()
    };
    SG.storage.save(data);
  }

  function clearSavedSession() {
    if (data.savedSession !== null) {
      data.savedSession = null;
      SG.storage.save(data);
    }
  }

  function continueSavedGame() {
    var s = SG.storage.validateSession(data.savedSession);
    if (!s) {
      clearSavedSession();
      showMenu();
      return;
    }
    SG.audio.unlock();
    SG.audio.play('button');
    currentMode = SG.modes.getMode(s.mode);
    currentDiff = SG.modes.getDifficulty(s.difficulty);
    data.settings.mode = s.mode;
    data.settings.difficulty = s.difficulty;
    applyVisualPrefs();

    snake = SG.snake.create(cols, rows, 3);
    snake.body = s.snake.map(function (seg) { return [seg[0], seg[1]]; });
    snake.dir = [s.dir[0], s.dir[1]];
    snake.pendingGrowth = s.pendingGrowth || 0;
    snake.queue = [];
    SG.snake.snapshotPrev(snake);
    SG.snake.adaptToBounds(snake, cols, rows);

    blocks = (s.blocks || []).filter(function (b) { return b[0] >= 0 && b[1] >= 0 && b[0] < cols && b[1] < rows; });
    food = SG.food.createState();
    food.normal = s.normalFood ? [s.normalFood[0], s.normalFood[1]] : null;
    SG.food.clampToBounds(food, cols, rows, snake.body, blocks);

    activePowerups = SG.powerups.createState();
    activePowerups.slow = s.activePowerups.slow || 0;
    activePowerups.double = s.activePowerups.double || 0;
    activePowerups.shield = s.activePowerups.shield || 0;
    activePowerups.shieldGrace = 0.8; // short grace on resume

    score = s.score;
    foodEaten = s.foodEaten;
    normalFoodEaten = s.normalFoodEaten;
    goldenEaten = s.goldenEaten;
    combo = s.combo;
    maxCombo = s.maxCombo;
    comboRemaining = s.comboRemaining;
    elapsedSec = s.elapsedSec;
    remainingSec = currentMode.timeLimitSec > 0 ? Math.max(1, s.remainingSec) : 0;
    obstacleWave = s.obstacleWave;
    speedStep = s.speedStep;
    runPowerupsEnabled = s.powerupsEnabled && currentMode.allowPowerups;
    sessionBestBefore = getModeBest(currentMode.id);
    runNewAchievements = [];
    playTimeAccum = 0;
    renderer.clearEffects();

    accumulator = 0;
    autoPausedByLeave = false;
    state = 'running';
    el.overlay.classList.add('hide');
    syncHud();
    syncPauseButton();
    ensureLoop();
  }

  // ---- Game Lifecycle ----
  function resetBoardPreview() {
    snake = SG.snake.create(cols, rows, 3);
    food = SG.food.createState();
    blocks = [];
    activePowerups = SG.powerups.createState();
    renderer.clearEffects();
    SG.food.spawnNormal(food, cols, rows, snake.body, blocks);
    if (currentMode.hasObstacles) {
      blocks = SG.modes.generateInitialObstacles(cols, rows, snake.body, currentDiff.id, food.normal);
    }
  }

  function startNewGame() {
    SG.audio.unlock();
    stopBoost();
    input.resetPointers();
    currentMode = SG.modes.getMode(data.settings.mode);
    currentDiff = SG.modes.getDifficulty(data.settings.difficulty);
    runPowerupsEnabled = currentMode.allowPowerups && data.settings.powerupsEnabled;

    // Record mode played for Mode Explorer achievement
    if (data.stats.modesPlayed.indexOf(currentMode.id) === -1) {
      data.stats.modesPlayed.push(currentMode.id);
    }
    data.stats.gamesPlayed += 1;
    clearSavedSession();

    applyVisualPrefs();
    snake = SG.snake.create(cols, rows, 3);
    food = SG.food.createState();
    blocks = [];
    activePowerups = SG.powerups.createState();
    renderer.clearEffects();

    SG.food.spawnNormal(food, cols, rows, snake.body, blocks);
    if (currentMode.hasObstacles) {
      blocks = SG.modes.generateInitialObstacles(cols, rows, snake.body, currentDiff.id, food.normal);
    }

    score = 0;
    foodEaten = 0;
    normalFoodEaten = 0;
    goldenEaten = 0;
    combo = 0;
    maxCombo = 0;
    comboRemaining = 0;
    elapsedSec = 0;
    remainingSec = currentMode.timeLimitSec || 0;
    obstacleWave = 0;
    speedStep = 0;
    sessionBestBefore = getModeBest(currentMode.id);
    runNewAchievements = [];
    playTimeAccum = 0;
    accumulator = 0;
    autoPausedByLeave = false;

    state = 'running';
    el.overlay.classList.add('hide');
    syncHud();
    syncPauseButton();
    checkAchievements(false);
    SG.storage.save(data);
    ensureLoop();
  }

  function resumeGame() {
    if (state !== 'paused' || activeModal) return;
    SG.audio.unlock();
    autoPausedByLeave = false;
    accumulator = 0;
    state = 'running';
    el.overlay.classList.add('hide');
    syncPauseButton();
    ensureLoop();
  }

  function pause(byLeave, customMsg) {
    if (state !== 'running') return;
    stopBoost();
    input.resetPointers();
    autoPausedByLeave = !!byLeave;
    if (byLeave) lastAutoPauseAt = performance.now();
    state = 'paused';
    flushPlayTime();
    saveSessionSnapshot();
    showPauseOverlay(customMsg || (byLeave
      ? 'Cursor left the board. Move back in or click Resume to continue.'
      : 'Press Resume, Space, or P to keep playing.'));
    syncPauseButton();
    if (!byLeave) SG.audio.play('pause');
    if (!renderer.hasActiveEffects()) {
      stopLoop();
      drawFrame(performance.now());
    }
  }

  function togglePause() {
    if (activeModal) return;
    if (state === 'running') {
      pause(false);
    } else if (state === 'paused') {
      if (autoPausedByLeave && (performance.now() - lastAutoPauseAt) < 600) {
        autoPausedByLeave = false;
        showPauseOverlay('Press Resume, Space, or P to keep playing.');
        SG.audio.play('pause');
        return;
      }
      resumeGame();
    }
  }

  function flushPlayTime() {
    if (playTimeAccum > 0) {
      data.stats.totalPlayTimeSec += playTimeAccum;
      playTimeAccum = 0;
    }
  }

  function startBoost() {
    if (isBoostActive || state !== 'running' || activeModal) return false;
    isBoostActive = true;
    el.canvas.classList.add('boosting');
    SG.audio.play('boost');
    syncStatusBar();
    return true;
  }

  function stopBoost() {
    if (!isBoostActive) return false;
    isBoostActive = false;
    el.canvas.classList.remove('boosting');
    syncStatusBar();
    return true;
  }

  // ---- Scoring & Food Handling ----
  function awardFoodPoints(basePoints, gx, gy, color, labelPrefix) {
    if (comboRemaining > 0) combo += 1;
    else combo = 1;
    if (combo > maxCombo) maxCombo = combo;
    comboRemaining = currentDiff.comboWindow;

    var comboMult = getComboMultiplier(combo);
    var pMult = SG.powerups.scoreMultiplier(activePowerups);
    var totalPts = Math.round(basePoints * comboMult * pMult);
    score += totalPts;

    var tag = (labelPrefix ? labelPrefix + ' ' : '') + '+' + totalPts;
    if (comboMult * pMult > 1) tag += ' (' + (comboMult * pMult) + '×)';
    renderer.spawnPopup(gx, gy, tag, color);
  }

  function checkSpawnsAfterFood() {
    // Periodic Bonus Food (+25)
    if (normalFoodEaten > 0 && normalFoodEaten % 4 === 0 && !food.bonus) {
      SG.food.spawnBonus(food, cols, rows, snake.body, blocks);
    }
    // Periodic Golden Food (+50)
    if (normalFoodEaten > 0 && normalFoodEaten % 9 === 0 && !food.golden) {
      SG.food.spawnGolden(food, cols, rows, snake.body, blocks);
    }
    // Periodic Power-up in eligible modes
    if (runPowerupsEnabled && normalFoodEaten > 0 && normalFoodEaten % 5 === 0 && !food.powerup) {
      SG.food.spawnPowerup(food, cols, rows, snake.body, blocks, activePowerups);
    }
    // Obstacle Challenge wave progression
    if (currentMode.hasObstacles && foodEaten > 0 && foodEaten % currentMode.obstacleWaveEvery === 0) {
      obstacleWave++;
      var added = 0;
      for (var k = 0; k < currentDiff.obstacleWaveStep; k++) {
        if (SG.modes.addObstacleBlock(cols, rows, snake.body, blocks, food.normal, currentDiff.id)) {
          added++;
        }
      }
      if (added > 0) {
        renderer.spawnPopup(snake.body[0][0], snake.body[0][1], 'WAVE ' + obstacleWave + '!', renderer.getColors().blockEdge);
      }
    }
    // Food-based speed ramp (Endless / Obstacle / Survival)
    if (currentMode.speedRamp && currentMode.speedRampEvery && foodEaten > 0 && foodEaten % currentMode.speedRampEvery === 0) {
      speedStep++;
      renderer.spawnPopup(snake.body[0][0], snake.body[0][1], 'FASTER!', renderer.getColors().ink);
    }
  }

  function handleShieldSave(kind, hx, hy, blockIdx) {
    activePowerups.shield = 0;
    activePowerups.shieldGrace = 1.2;
    SG.audio.play('shield');
    renderer.spawnBurst(snake.body[0][0], snake.body[0][1], '#2563eb', 12, isReducedMotion());
    renderer.spawnPopup(snake.body[0][0], snake.body[0][1], 'SHIELD!', '#1d4ed8');
    if (!isReducedMotion()) {
      el.canvas.classList.remove('shake');
      void el.canvas.offsetWidth;
      el.canvas.classList.add('shake');
    }
    if (kind === 'block' && blockIdx !== -1) {
      blocks.splice(blockIdx, 1);
      return true; // continue moving safely into freed cell
    }
    if (kind === 'wall') {
      SG.snake.safeWallRedirect(snake, cols, rows, blocks);
      return false; // stay inside cell this tick, turned cleanly
    }
    // Self collision: allow passing through during grace step
    return true;
  }

  // ---- Simulation Tick ----
  function tick() {
    SG.snake.snapshotPrev(snake);
    var step = SG.snake.nextHead(snake, cols, rows, currentMode.wrap);
    var hx = step.x;
    var hy = step.y;

    // Wall collision
    if (step.outOfBounds) {
      if (activePowerups.shield > 0) {
        handleShieldSave('wall', hx, hy, -1);
        syncHud();
        return;
      }
      endGame('gameover');
      return;
    }

    // Obstacle collision
    var bIdx = SG.snake.hitsBlock(blocks, hx, hy);
    if (bIdx !== -1) {
      if (activePowerups.shield > 0) {
        handleShieldSave('block', hx, hy, bIdx);
      } else if (activePowerups.shieldGrace <= 0) {
        endGame('gameover');
        return;
      }
    }

    // Self collision (skip tail cell if not growing)
    var growing = snake.pendingGrowth > 0;
    if (SG.snake.hitsSelf(snake, hx, hy, growing)) {
      if (activePowerups.shield > 0) {
        handleShieldSave('self', hx, hy, -1);
      } else if (activePowerups.shieldGrace <= 0) {
        endGame('gameover');
        return;
      }
    }

    snake.body.unshift([hx, hy]);

    var ateNormal = food.normal && hx === food.normal[0] && hy === food.normal[1];
    var ateBonus = food.bonus && hx === food.bonus.x && hy === food.bonus.y;
    var ateGolden = food.golden && hx === food.golden.x && hy === food.golden.y;
    var atePower = food.powerup && hx === food.powerup.x && hy === food.powerup.y;

    var colors = renderer.getColors();
    var ateAny = false;

    if (ateNormal) {
      ateAny = true;
      foodEaten++;
      normalFoodEaten++;
      data.stats.totalFood++;
      awardFoodPoints(SG.food.POINTS.normal, hx, hy, colors.apple, '');
      renderer.spawnBurst(hx, hy, colors.apple, 8, isReducedMotion());
      SG.food.spawnNormal(food, cols, rows, snake.body, blocks);
      SG.audio.play('food', combo);
      checkSpawnsAfterFood();
    } else if (ateBonus) {
      ateAny = true;
      foodEaten++;
      data.stats.totalFood++;
      food.bonus = null;
      awardFoodPoints(SG.food.POINTS.bonus, hx, hy, colors.bonusEdge, 'BONUS');
      renderer.spawnBurst(hx, hy, colors.bonus, 12, isReducedMotion());
      SG.audio.play('bonus', combo);
    } else if (ateGolden) {
      ateAny = true;
      foodEaten++;
      goldenEaten++;
      data.stats.totalFood++;
      data.stats.totalGolden++;
      food.golden = null;
      awardFoodPoints(SG.food.POINTS.golden, hx, hy, colors.goldenEdge, 'GOLD');
      renderer.spawnBurst(hx, hy, colors.golden, 16, isReducedMotion());
      SG.audio.play('golden');
    } else if (atePower) {
      var pType = food.powerup.type;
      var def = SG.powerups.activate(activePowerups, pType);
      food.powerup = null;
      data.stats.totalPowerups++;
      if (def) {
        if (pType === 'growth') {
          snake.pendingGrowth += def.bonusLen;
          score += def.bonusPoints * SG.powerups.scoreMultiplier(activePowerups);
          renderer.spawnPopup(hx, hy, '+3 LEN!', def.edge);
        } else {
          renderer.spawnPopup(hx, hy, def.label.toUpperCase() + '!', def.edge);
        }
        renderer.spawnBurst(hx, hy, def.color, 12, isReducedMotion());
      }
      SG.audio.play('powerup');
      ateAny = true;
    }

    if (ateAny) {
      snake.eatFlash = 1;
      if (snake.body.length > data.stats.longestSnake) {
        data.stats.longestSnake = snake.body.length;
      }
      checkAchievements(false);
    }

    // Handle tail growth / pop
    if (!ateNormal && !ateBonus && !ateGolden) {
      if (snake.pendingGrowth > 0) {
        snake.pendingGrowth--;
      } else {
        snake.body.pop();
      }
    }

    // Board full win condition
    if (!food.normal && !food.bonus && !food.golden) {
      endGame('boardfull');
      return;
    }

    syncHud();
  }

  function endGame(reason) {
    stopBoost();
    input.resetPointers();
    clearSavedSession();
    flushPlayTime();
    state = 'gameover';
    syncPauseButton();

    var isTimeUp = reason === 'timeup';
    var isBoardFull = reason === 'boardfull';
    var isWin = isTimeUp || isBoardFull;

    // Update best records per mode & overall
    var isNewBest = false;
    if (score > sessionBestBefore) {
      isNewBest = true;
    }
    if (score > data.stats.bestByMode[currentMode.id]) {
      data.stats.bestByMode[currentMode.id] = score;
    }
    if (score > data.stats.bestScore) {
      data.stats.bestScore = score;
    }
    if (currentMode.id === 'time' && score > data.stats.bestTimeScore) {
      data.stats.bestTimeScore = score;
    }
    if (elapsedSec > data.stats.bestSurvivalSec) {
      if (currentMode.id === 'survival' && data.stats.bestSurvivalSec > 0) isNewBest = true;
      data.stats.bestSurvivalSec = elapsedSec;
    }

    checkAchievements(isTimeUp);
    SG.storage.save(data);
    syncHud();

    if (isWin) {
      SG.audio.play('win');
      renderer.spawnConfetti(isReducedMotion());
    } else {
      SG.audio.play('collision');
      if (!isReducedMotion()) {
        el.canvas.classList.remove('shake');
        void el.canvas.offsetWidth;
        el.canvas.classList.add('shake');
      }
      setTimeout(function () { if (state === 'gameover') SG.audio.play('gameover'); }, 90);
    }

    if (isNewBest) {
      renderer.spawnConfetti(isReducedMotion());
    }

    var title = isBoardFull ? 'Board Cleared!' : (isTimeUp ? "Time's Up!" : 'Game Over');
    var msg = isTimeUp
      ? 'You finished the 60-second challenge without colliding!'
      : (isBoardFull ? 'Incredible — you filled the entire graph page!' : 'Press Enter, Space, or Play Again for another run.');

    showGameOverOverlay(title, isNewBest, msg);
    ensureLoop(); // let confetti / popups finish smoothly
  }

  // ---- Main Render & Simulation Loop ----
  function drawFrame(now) {
    var delay = currentDelayMs();
    var alpha = state === 'running' ? Math.min(1, accumulator / Math.max(1, delay)) : 1;
    renderer.render({
      snake: snake,
      food: food,
      blocks: blocks,
      alpha: alpha,
      wrap: currentMode.wrap,
      activePowerups: activePowerups,
      isGameOver: state === 'gameover',
      reducedMotion: isReducedMotion(),
      running: state === 'running',
      now: now
    });
  }

  function ensureLoop() {
    if (rafId) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function loop(now) {
    rafId = 0;
    var dtMs = now - lastFrameTime;
    lastFrameTime = now;
    if (dtMs < 0) dtMs = 0;
    if (dtMs > 100) dtMs = 100; // prevent spiral of death on tab hitch
    var dtSec = dtMs / 1000;

    if (state === 'running') {
      elapsedSec += dtSec;
      playTimeAccum += dtSec;

      // Survival time-based gradual speed ramp
      if (currentMode.timeSpeedRampSec) {
        var expectedSteps = Math.floor(elapsedSec / currentMode.timeSpeedRampSec) +
          Math.floor(foodEaten / (currentMode.speedRampEvery || 6));
        if (expectedSteps > speedStep) speedStep = expectedSteps;
      }

      // Combo decay
      if (comboRemaining > 0) {
        comboRemaining -= dtSec;
        if (comboRemaining <= 0) {
          comboRemaining = 0;
          combo = 0;
        }
      }

      // Power-up & timed food updates
      SG.powerups.update(activePowerups, dtSec);
      SG.food.updateTimers(food, dtSec);
      if (snake.eatFlash > 0) snake.eatFlash = Math.max(0, snake.eatFlash - dtSec * 5);

      // Fixed-timestep movement independent of FPS
      accumulator += dtMs;
      var delay = currentDelayMs();
      var ticks = 0;
      while (accumulator >= delay && state === 'running' && ticks < 3) {
        accumulator -= delay;
        tick();
        ticks++;
        delay = currentDelayMs();
      }
      if (ticks === 3 && accumulator > delay) accumulator = delay;

      // Time Challenge countdown
      if (state === 'running' && currentMode.timeLimitSec > 0) {
        remainingSec -= dtSec;
        if (remainingSec <= 0) {
          remainingSec = 0;
          endGame('timeup');
        }
      }

      // Periodic HUD sync for timers / power-up bars
      syncHud();
    }

    renderer.updateEffects(dtMs);
    drawFrame(now);

    if (state === 'running' || renderer.hasActiveEffects()) {
      rafId = requestAnimationFrame(loop);
    }
  }

  // ---- Modals ----
  function getModalEl(name) {
    if (name === 'settings') return el.settingsModal;
    if (name === 'scores') return el.scoresModal;
    if (name === 'ach') return el.achModal;
    if (name === 'help') return el.helpModal;
    return null;
  }

  function openModal(name, triggerEl) {
    if (activeModal) closeModal();
    stateBeforeModal = state;
    if (state === 'running') {
      pause(false, 'Game paused while menu is open.');
    }
    autoPausedByLeave = false;
    activeModal = name;

    if (name === 'settings') populateSettings();
    else if (name === 'scores') populateScores();
    else if (name === 'ach') populateAchievements();

    var modalEl = getModalEl(name);
    if (!modalEl) return;
    modalEl.classList.remove('hide');

    if (window.GPG && window.GPG.a11y) {
      window.GPG.a11y.trapFocus(modalEl, {
        initialFocus: modalEl.querySelector('.modal-close'),
        restoreFocus: triggerEl || el.settingsBtn,
        onEscape: closeModal
      });
    }
  }

  function closeModal() {
    if (!activeModal) return;
    var modalEl = getModalEl(activeModal);
    if (modalEl) modalEl.classList.add('hide');
    activeModal = null;
    clearResetConfirm();
    if (window.GPG && window.GPG.a11y) {
      window.GPG.a11y.releaseFocus();
    }
    if (state === 'paused' && stateBeforeModal !== 'menu') {
      showPauseOverlay('Press Resume, Space, or P to keep playing.');
    }
  }

  function populateSettings() {
    el.setDifficulty.value = data.settings.difficulty;
    el.setControlMode.value = data.settings.controlMode;
    el.setPowerups.checked = !!data.settings.powerupsEnabled;
    el.setMouseSteer.checked = !!data.settings.mouseSteer;
    el.setAutoPause.checked = !!data.settings.autoPauseOnLeave;
    el.setSound.checked = !!data.settings.sound;
    el.setReducedMotion.checked = !!data.settings.reducedMotion;
    el.setHighContrast.checked = !!data.settings.highContrast;
    el.gridMeta.textContent = cols + ' × ' + rows + ' grid';
  }

  function populateScores() {
    el.scoresTableBody.innerHTML = SG.modes.MODE_ORDER.map(function (id) {
      var m = SG.modes.getMode(id);
      var b = getModeBest(id);
      var extra = id === 'survival' ? (' · Best ' + formatTime(data.stats.bestSurvivalSec)) : '';
      return '<tr><td>' + m.icon + ' ' + m.name + '<small style="display:block;color:var(--muted);font-weight:400">' +
        (m.allowPowerups ? 'Power-ups allowed' : 'Pure competitive') + extra + '</small></td><td>' + b + '</td></tr>';
    }).join('');

    el.statsSummaryGrid.innerHTML =
      '<div class="stat-card"><span>Overall Best</span><b>' + data.stats.bestScore + '</b></div>' +
      '<div class="stat-card"><span>Games Played</span><b>' + data.stats.gamesPlayed + '</b></div>' +
      '<div class="stat-card"><span>Food Collected</span><b>' + data.stats.totalFood + '</b></div>' +
      '<div class="stat-card"><span>Longest Snake</span><b>' + data.stats.longestSnake + '</b></div>' +
      '<div class="stat-card"><span>Golden Foods</span><b>' + data.stats.totalGolden + '</b></div>' +
      '<div class="stat-card"><span>Total Play Time</span><b>' + formatDurationShort(data.stats.totalPlayTimeSec) + '</b></div>';
  }

  function populateAchievements() {
    var unlockedCount = 0;
    var html = SG.achievements.LIST.map(function (a) {
      var unlocked = !!data.achievements[a.id];
      if (unlocked) unlockedCount++;
      var prog = a.progress(data.stats, { score: score, length: snake.body.length, elapsedSec: elapsedSec, maxCombo: maxCombo }, unlocked);
      var pct = Math.min(100, Math.round((prog / a.target) * 100));
      return '<div class="ach-item' + (unlocked ? ' unlocked' : '') + '">' +
        '<span class="ach-icon" aria-hidden="true">' + a.icon + '</span>' +
        '<div class="ach-body">' +
        '<div class="ach-title">' + a.title + '</div>' +
        '<div class="ach-desc">' + a.desc + '</div>' +
        '<div class="ach-bar-wrap"><div class="ach-bar-fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        '<span class="ach-meta">' + (unlocked ? '✓ Done' : (prog + '/' + a.target)) + '</span>' +
        '</div>';
    }).join('');
    el.achList.innerHTML = html;
    el.achSummary.innerHTML = '<span>' + unlockedCount + ' / ' + SG.achievements.LIST.length + ' unlocked</span>' +
      '<span>' + Math.round((unlockedCount / SG.achievements.LIST.length) * 100) + '%</span>';
  }

  function clearResetConfirm() {
    if (resetArmed.timer) { clearTimeout(resetArmed.timer); resetArmed.timer = null; }
    if (resetArmed.btn) {
      resetArmed.btn.classList.remove('armed');
      resetArmed.btn.textContent = 'Reset Stats';
      resetArmed.btn = null;
    }
  }

  function handleResetStats(btn) {
    if (resetArmed.btn !== btn) {
      clearResetConfirm();
      resetArmed.btn = btn;
      btn.classList.add('armed');
      btn.textContent = 'Confirm?';
      resetArmed.timer = setTimeout(clearResetConfirm, 3200);
      return;
    }
    SG.storage.resetStats(data);
    hudCache.best = -1;
    syncHud();
    syncMenuSelectors();
    if (activeModal === 'scores') populateScores();
    if (activeModal === 'ach') populateAchievements();
    el.continueBtn.hidden = true;
    clearResetConfirm();
    btn.textContent = 'Cleared!';
    setTimeout(function () { if (resetArmed.btn !== btn) btn.textContent = 'Reset Stats'; }, 1200);
  }

  // ---- Input controller ----
  var input = SG.input.create({
    playfield: el.playfield,
    padEl: el.pad,
    getFlags: function () {
      return {
        running: state === 'running',
        paused: state === 'paused',
        gameover: state === 'gameover',
        menu: state === 'menu',
        modalOpen: activeModal !== null,
        mouseSteer: data.settings.mouseSteer,
        autoPauseOnLeave: data.settings.autoPauseOnLeave,
        controlMode: data.settings.controlMode
      };
    },
    callbacks: {
      onUnlockAudio: function () { SG.audio.unlock(); },
      getCurrentDirName: function () { return SG.snake.effectiveDirName(snake); },
      onDirection: function (dirName) {
        if (state === 'running') {
          SG.snake.queueDirection(snake, dirName);
        }
      },
      onBoostStart: startBoost,
      onBoostEnd: stopBoost,
      onPause: pause,
      onTogglePause: togglePause,
      onAutoResume: function () {
        if (autoPausedByLeave && state === 'paused' && !activeModal) {
          resumeGame();
        }
      },
      onRestart: startNewGame,
      onOpenMenu: showMenu,
      onToggleSound: function () {
        data.settings.sound = !data.settings.sound;
        SG.audio.setEnabled(data.settings.sound);
        if (data.settings.sound) SG.audio.unlock();
        SG.storage.save(data);
        syncSoundButton();
        if (activeModal === 'settings') el.setSound.checked = data.settings.sound;
      }
    }
  });

  // ---- Event Listeners ----
  el.overlayBtn.addEventListener('click', function () {
    SG.audio.unlock();
    SG.audio.play('button');
    if (state === 'paused') resumeGame();
    else startNewGame();
  });
  el.continueBtn.addEventListener('click', continueSavedGame);
  el.restartOverlayBtn.addEventListener('click', function () {
    SG.audio.play('button');
    startNewGame();
  });
  el.mainMenuBtn.addEventListener('click', function () {
    SG.audio.play('button');
    showMenu();
  });

  el.pauseBtn.addEventListener('click', function () { SG.audio.unlock(); togglePause(); });
  el.restartBtn.addEventListener('click', function () { SG.audio.unlock(); SG.audio.play('button'); startNewGame(); });
  el.soundBtn.addEventListener('click', function () {
    data.settings.sound = !data.settings.sound;
    SG.audio.setEnabled(data.settings.sound);
    if (data.settings.sound) { SG.audio.unlock(); SG.audio.play('button'); }
    SG.storage.save(data);
    syncSoundButton();
  });

  el.settingsBtn.addEventListener('click', function () { openModal('settings', el.settingsBtn); });
  el.openSettingsFromMenuBtn.addEventListener('click', function () { openModal('settings', el.openSettingsFromMenuBtn); });
  el.openScoresBtn.addEventListener('click', function () { openModal('scores', el.openScoresBtn); });
  el.openAchBtn.addEventListener('click', function () { openModal('ach', el.openAchBtn); });
  el.openHelpBtn.addEventListener('click', function () { openModal('help', el.openHelpBtn); });

  [
    [el.closeSettingsBtn, el.doneSettingsBtn, el.settingsModal],
    [el.closeScoresBtn, el.doneScoresBtn, el.scoresModal],
    [el.closeAchBtn, el.doneAchBtn, el.achModal],
    [el.closeHelpBtn, el.doneHelpBtn, el.helpModal]
  ].forEach(function (group) {
    group[0].addEventListener('click', closeModal);
    group[1].addEventListener('click', closeModal);
    group[2].addEventListener('click', function (e) { if (e.target === group[2]) closeModal(); });
  });

  el.setDifficulty.addEventListener('change', function () {
    data.settings.difficulty = el.setDifficulty.value;
    if (state === 'menu') currentDiff = SG.modes.getDifficulty(data.settings.difficulty);
    SG.storage.save(data);
    syncMenuSelectors();
    syncHud();
  });
  el.setControlMode.addEventListener('change', function () {
    data.settings.controlMode = el.setControlMode.value;
    SG.storage.save(data);
    applyVisualPrefs();
    scheduleResize();
  });
  el.setPowerups.addEventListener('change', function () {
    data.settings.powerupsEnabled = el.setPowerups.checked;
    SG.storage.save(data);
    syncMenuSelectors();
  });
  el.setMouseSteer.addEventListener('change', function () {
    data.settings.mouseSteer = el.setMouseSteer.checked;
    SG.storage.save(data);
  });
  el.setAutoPause.addEventListener('change', function () {
    data.settings.autoPauseOnLeave = el.setAutoPause.checked;
    SG.storage.save(data);
  });
  el.setSound.addEventListener('change', function () {
    data.settings.sound = el.setSound.checked;
    SG.audio.setEnabled(data.settings.sound);
    if (data.settings.sound) SG.audio.unlock();
    SG.storage.save(data);
    syncSoundButton();
  });
  el.setReducedMotion.addEventListener('change', function () {
    data.settings.reducedMotion = el.setReducedMotion.checked;
    SG.storage.save(data);
    applyVisualPrefs();
    drawFrame(performance.now());
  });
  el.setHighContrast.addEventListener('change', function () {
    data.settings.highContrast = el.setHighContrast.checked;
    SG.storage.save(data);
    applyVisualPrefs();
    drawFrame(performance.now());
  });

  el.resetStatsBtn.addEventListener('click', function () { handleResetStats(el.resetStatsBtn); });
  el.resetStatsScoresBtn.addEventListener('click', function () { handleResetStats(el.resetStatsScoresBtn); });

  // Focus & visibility safety (pauses cleanly when tab hidden or window blurred)
  window.addEventListener('blur', function () {
    stopBoost();
    input.resetPointers();
    if (state === 'running') {
      pause(false, 'Paused because window lost focus.');
    }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopBoost();
      input.resetPointers();
      SG.audio.clearTimers();
      SG.audio.suspend();
      if (state === 'running') pause(false);
      stopLoop();
    }
  });

  // Resize observers
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(scheduleResize).observe(el.playfield);
  }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', scheduleResize);
  window.addEventListener('resize', scheduleResize);

  // Fullscreen & recent game hub integration
  if (window.GPG && window.GPG.fullscreen && el.fullscreenBtn) {
    el.fullscreenBtn.hidden = false;
    window.GPG.fullscreen.bindButton(el.fullscreenBtn, {
      hideWhenUnsupported: true,
      enterLabel: 'Enter fullscreen',
      exitLabel: 'Exit fullscreen',
      onStateChange: function (active) {
        var span = el.fullscreenBtn.querySelector('.btn-text');
        if (span) span.textContent = active ? 'Exit' : 'Full';
        scheduleResize();
      }
    });
  }
  if (window.GPG && window.GPG.recordRecentGame) {
    window.GPG.recordRecentGame('snake');
  }

  // ---- Boot ----
  syncViewportEnv();
  buildModeSelectors();
  applyVisualPrefs();
  syncSoundButton();
  resizeBoard();
  showMenu();
})();
