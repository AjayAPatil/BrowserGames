/* ============================================================================
   Typing Master — Find the Key Challenge (js/challenges.js)
   Interactive timed keyboard identification game with 3 difficulty modes,
   score tracking, streak multiplier, target highlighting & high scores.
   ============================================================================ */
(function (window) {
  "use strict";

  const MODE_CONFIG = {
    beginner: {
      duration: 45,
      points: 10,
      filter: (k) => k.group === "alpha" || k.group === "number"
    },
    intermediate: {
      duration: 60,
      points: 15,
      filter: (k) => ["alpha", "number", "symbol", "space", "arrow"].includes(k.group) || ["Enter", "Backspace", "Tab"].includes(k.code)
    },
    advanced: {
      duration: 60,
      points: 25,
      filter: (k) => k.code !== "Fn" && k.code !== "PrintScreen" // Fn isn't detectable by browsers
    }
  };

  let kb = null;
  let mode = "beginner";
  let pool = [];
  let targetKey = null;
  let running = false;
  let score = 0;
  let streak = 0;
  let found = 0;
  let missed = 0;
  let timeLeft = 45;
  let timerId = null;
  let highlightEnabled = true;

  const el = (id) => document.getElementById(id);

  function refreshHighScoreBadges() {
    const hs = TMProgress.getState().challengeHighScores;
    el("ch-best-beginner").textContent = `Best: ${hs.beginner || 0}`;
    el("ch-best-intermediate").textContent = `Best: ${hs.intermediate || 0}`;
    el("ch-best-advanced").textContent = `Best: ${hs.advanced || 0}`;
  }

  function pickNextKey() {
    if (!pool.length) return;
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && targetKey && next.code === targetKey.code) {
      next = pool[(pool.indexOf(next) + 1) % pool.length];
    }
    targetKey = next;
    el("ch-target-name").textContent = targetKey.name;
    el("ch-target-clue").textContent = targetKey.descEn.split(".")[0] + ".";
    if (kb) {
      kb.setTargets(highlightEnabled ? [targetKey.code] : []);
    }
  }

  function updateHUD() {
    const cfg = MODE_CONFIG[mode];
    const hs = TMProgress.getState().challengeHighScores[mode] || 0;
    el("ch-score").textContent = String(score);
    el("ch-streak").textContent = `${streak} 🔥`;
    el("ch-found").textContent = String(found);
    el("ch-missed").textContent = String(missed);
    el("ch-time").textContent = `${timeLeft}s`;
    el("ch-best").textContent = String(Math.max(hs, score));
    el("ch-timer-bar").style.width = Math.max(0, (timeLeft / cfg.duration) * 100) + "%";
  }

  function startGame() {
    const cfg = MODE_CONFIG[mode];
    pool = TMKeyboard.ALL_KEYS.filter(cfg.filter);
    score = 0;
    streak = 0;
    found = 0;
    missed = 0;
    timeLeft = cfg.duration;
    running = true;

    el("ch-setup-panel").hidden = true;
    el("ch-result-panel").hidden = true;
    el("ch-game-panel").hidden = false;
    el("ch-feedback").textContent = "Find the key as fast as you can!";
    el("ch-feedback").className = "feedback-line";

    pickNextKey();
    updateHUD();

    clearInterval(timerId);
    timerId = setInterval(() => {
      timeLeft -= 1;
      if (timeLeft <= 5 && timeLeft > 0) TMAudio.tick();
      updateHUD();
      if (timeLeft <= 0) endGame();
    }, 1000);
  }

  function endGame() {
    running = false;
    clearInterval(timerId);
    timerId = null;
    if (kb) kb.setTargets([]);

    const saved = TMProgress.recordChallengeScore(mode, score);
    const total = found + missed;
    const acc = total > 0 ? Math.round((found / total) * 100) : 0;
    const stars = score >= 180 ? 3 : score >= 70 ? 2 : 1;

    TMAudio.lessonComplete();
    refreshHighScoreBadges();

    el("ch-game-panel").hidden = true;
    el("ch-result-panel").hidden = false;
    el("ch-res-stars").textContent = "⭐".repeat(stars) + "☆".repeat(3 - stars);
    el("ch-res-title").textContent = saved.isNewBest ? "New High Score! 🏆" : "Challenge Complete!";
    el("ch-res-sub").textContent = saved.isNewBest
      ? `You set a new ${mode} record of ${score} points!`
      : `Great reflex training in ${mode} mode!`;
    el("ch-res-score").textContent = String(score);
    el("ch-res-high").textContent = String(saved.highScore);
    el("ch-res-found").textContent = String(found);
    el("ch-res-acc").textContent = acc + "%";
  }

  function handleGuess(code, keyLabel) {
    if (!running || !targetKey) return;
    const cfg = MODE_CONFIG[mode];
    const fb = el("ch-feedback");

    // Allow either left or right variant for Shift/Ctrl/Alt
    const sameSideAgnostic =
      (targetKey.code.startsWith("Shift") && code.startsWith("Shift")) ||
      (targetKey.code.startsWith("Control") && code.startsWith("Control")) ||
      (targetKey.code.startsWith("Alt") && code.startsWith("Alt"));

    if (code === targetKey.code || sameSideAgnostic) {
      streak += 1;
      found += 1;
      const bonus = Math.min(20, (streak - 1) * 2);
      const earned = cfg.points + bonus;
      score += earned;
      TMAudio.correct();
      if (kb) kb.flashKey(code, "is-correct", 320);
      fb.textContent = bonus > 0 ? `+${earned} pts! (${streak} streak bonus!)` : `+${earned} pts! Correct!`;
      fb.className = "feedback-line ok";
      updateHUD();
      pickNextKey();
    } else {
      missed += 1;
      streak = 0;
      TMAudio.incorrect();
      if (kb && code) kb.flashKey(code, "is-incorrect", 320);
      const pressedInfo = TMKeyboard.getKeyInfo(code);
      fb.textContent = `Oops! That was ${pressedInfo ? pressedInfo.label : keyLabel}. Find ${targetKey.label}!`;
      fb.className = "feedback-line err";
      updateHUD();
    }
  }

  const TMChallenges = {
    init() {
      kb = TMKeyboard.render(el("ch-keyboard-mount"), {
        onKeyPress(keyObj) {
          if (running) {
            handleGuess(keyObj.code, keyObj.label);
          } else {
            TMAudio.click();
          }
        }
      });

      document.querySelectorAll(".ch-mode-card").forEach((card) => {
        card.addEventListener("click", () => {
          mode = card.dataset.chMode;
          document.querySelectorAll(".ch-mode-card").forEach((c) => c.classList.toggle("active", c === card));
        });
      });

      el("ch-highlight-toggle").addEventListener("change", (e) => {
        highlightEnabled = e.target.checked;
        if (running && kb && targetKey) {
          kb.setTargets(highlightEnabled ? [targetKey.code] : []);
        }
      });

      el("ch-start-btn").addEventListener("click", startGame);
      el("ch-quit-btn").addEventListener("click", endGame);
      el("ch-play-again-btn").addEventListener("click", startGame);
      el("ch-change-mode-btn").addEventListener("click", () => {
        el("ch-result-panel").hidden = true;
        el("ch-setup-panel").hidden = false;
        refreshHighScoreBadges();
      });

      refreshHighScoreBadges();
    },

    onViewActivated() {
      refreshHighScoreBadges();
    },

    onViewDeactivated() {
      if (running) {
        running = false;
        clearInterval(timerId);
        timerId = null;
        if (kb) kb.setTargets([]);
        el("ch-game-panel").hidden = true;
        el("ch-setup-panel").hidden = false;
      }
    },

    handleKeyDown(e) {
      if (!running) return false;
      if (e.repeat) return false;
      if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      handleGuess(e.code, e.key);
      return true;
    }
  };

  window.TMChallenges = TMChallenges;
})(window);
