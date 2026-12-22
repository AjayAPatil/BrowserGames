/* ============================================================================
   Typing Master — Progress, Achievements & LocalStorage Module (js/progress.js)
   Corruption-resilient local persistence for lessons, mastery, typing tests,
   high scores, stars, daily goals, badges, and settings.
   ============================================================================ */
(function (window) {
  "use strict";

  const STORAGE_KEY = "typing_master_v1";

  const LEVELS = [
    { level: 1, title: "Beginner", stars: 0 },
    { level: 2, title: "Explorer", stars: 10 },
    { level: 3, title: "Key Finder", stars: 25 },
    { level: 4, title: "Fast Learner", stars: 45 },
    { level: 5, title: "Steady Typer", stars: 70 },
    { level: 6, title: "Word Builder", stars: 100 },
    { level: 7, title: "Speed Sprinter", stars: 140 },
    { level: 8, title: "Shortcut Wizard", stars: 190 },
    { level: 9, title: "Keyboard Hero", stars: 250 },
    { level: 10, title: "Typing Master", stars: 320 }
  ];

  const BADGE_DEFS = [
    { id: "first_key", emoji: "👋", title: "First Step", desc: "Explore 10 keyboard keys", check: (s) => s.exploredKeys.length >= 10 },
    { id: "keyboard_scout", emoji: "🗺️", title: "Keyboard Scout", desc: "Explore 35+ keyboard keys", check: (s) => s.exploredKeys.length >= 35 },
    { id: "alpha_starter", emoji: "🔤", title: "ABC Starter", desc: "Master 10 letters", check: (s) => countMastered(s.alphabet) >= 10 },
    { id: "alpha_master", emoji: "🎓", title: "Alphabet Ace", desc: "Master all 26 letters", check: (s) => countMastered(s.alphabet) >= 26 },
    { id: "num_wizard", emoji: "🔢", title: "Number Wizard", desc: "Master all digits 0–9", check: (s) => countMastered(s.numbers) >= 10 },
    { id: "special_pro", emoji: "✨", title: "Special Keys Pro", desc: "Learn all 13 special keys", check: (s) => s.specialKeysLearned.length >= 13 },
    { id: "first_test", emoji: "⏱️", title: "First Speed Test", desc: "Complete a Typing Practice test", check: (s) => s.history.length >= 1 },
    { id: "speed_25", emoji: "🚀", title: "Swift Fingers", desc: "Reach 25+ WPM", check: (s) => s.bestWpm >= 25 },
    { id: "speed_45", emoji: "⚡", title: "Speed Demon", desc: "Reach 45+ WPM", check: (s) => s.bestWpm >= 45 },
    { id: "sharp_eye", emoji: "🎯", title: "Accuracy Star", desc: "Score 95%+ accuracy on a test", check: (s) => s.bestAccuracy >= 95 },
    { id: "challenger", emoji: "🎮", title: "Key Hunter", desc: "Score 100+ in Find the Key", check: (s) => getBestChallenge(s) >= 100 },
    { id: "shortcut_ninja", emoji: "🥷", title: "Shortcut Ninja", desc: "Practice all 10 shortcuts", check: (s) => s.shortcutsPracticed.length >= 10 }
  ];

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function defaultState() {
    return {
      version: 1,
      totalPracticeSeconds: 0,
      dailyDate: todayKey(),
      dailySeconds: 0,
      dailyGoalMinutes: 10,
      stars: 0,
      currentWpm: 0,
      bestWpm: 0,
      currentAccuracy: 0,
      bestAccuracy: 0,
      exploredKeys: [],
      alphabet: {}, // { A: { hits: 0, attempts: 0, mastered: false } }
      numbers: {},  // { "0": { hits: 0, attempts: 0, mastered: false } }
      specialKeysLearned: [],
      shortcutsPracticed: [],
      challengeHighScores: {
        beginner: 0,
        intermediate: 0,
        advanced: 0
      },
      history: [],
      unlockedBadges: [],
      lessonsCompleted: [],
      settings: {
        theme: "light",
        showMarathi: true,
        soundEnabled: true,
        voiceEnabled: true,
        showFingerColors: true
      }
    };
  }

  function safeNum(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : (fallback || 0);
  }

  function countMastered(map) {
    if (!map || typeof map !== "object") return 0;
    return Object.keys(map).filter((k) => map[k] && map[k].mastered).length;
  }

  function getBestChallenge(s) {
    const hs = s.challengeHighScores || {};
    return Math.max(safeNum(hs.beginner), safeNum(hs.intermediate), safeNum(hs.advanced));
  }

  function normalizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;

    base.totalPracticeSeconds = Math.floor(safeNum(raw.totalPracticeSeconds));
    base.dailyDate = typeof raw.dailyDate === "string" ? raw.dailyDate : todayKey();
    base.dailySeconds = base.dailyDate === todayKey() ? Math.floor(safeNum(raw.dailySeconds)) : 0;
    if (base.dailyDate !== todayKey()) base.dailyDate = todayKey();
    base.dailyGoalMinutes = Math.min(60, Math.max(5, Math.floor(safeNum(raw.dailyGoalMinutes, 10))));
    base.stars = Math.floor(safeNum(raw.stars));
    base.currentWpm = Math.round(safeNum(raw.currentWpm));
    base.bestWpm = Math.round(safeNum(raw.bestWpm));
    base.currentAccuracy = Math.min(100, Math.round(safeNum(raw.currentAccuracy)));
    base.bestAccuracy = Math.min(100, Math.round(safeNum(raw.bestAccuracy)));

    base.exploredKeys = Array.isArray(raw.exploredKeys) ? Array.from(new Set(raw.exploredKeys.filter((x) => typeof x === "string"))) : [];
    base.specialKeysLearned = Array.isArray(raw.specialKeysLearned) ? Array.from(new Set(raw.specialKeysLearned.filter((x) => typeof x === "string"))) : [];
    base.shortcutsPracticed = Array.isArray(raw.shortcutsPracticed) ? Array.from(new Set(raw.shortcutsPracticed.filter((x) => typeof x === "string"))) : [];
    base.unlockedBadges = Array.isArray(raw.unlockedBadges) ? Array.from(new Set(raw.unlockedBadges.filter((x) => typeof x === "string"))) : [];
    base.lessonsCompleted = Array.isArray(raw.lessonsCompleted) ? Array.from(new Set(raw.lessonsCompleted.filter((x) => typeof x === "string"))) : [];

    if (raw.alphabet && typeof raw.alphabet === "object" && !Array.isArray(raw.alphabet)) {
      Object.keys(raw.alphabet).forEach((k) => {
        const entry = raw.alphabet[k];
        if (entry && typeof entry === "object") {
          base.alphabet[k] = {
            hits: Math.floor(safeNum(entry.hits)),
            attempts: Math.floor(safeNum(entry.attempts)),
            mastered: Boolean(entry.mastered)
          };
        }
      });
    }

    if (raw.numbers && typeof raw.numbers === "object" && !Array.isArray(raw.numbers)) {
      Object.keys(raw.numbers).forEach((k) => {
        const entry = raw.numbers[k];
        if (entry && typeof entry === "object") {
          base.numbers[k] = {
            hits: Math.floor(safeNum(entry.hits)),
            attempts: Math.floor(safeNum(entry.attempts)),
            mastered: Boolean(entry.mastered)
          };
        }
      });
    }

    if (raw.challengeHighScores && typeof raw.challengeHighScores === "object") {
      base.challengeHighScores = {
        beginner: Math.floor(safeNum(raw.challengeHighScores.beginner)),
        intermediate: Math.floor(safeNum(raw.challengeHighScores.intermediate)),
        advanced: Math.floor(safeNum(raw.challengeHighScores.advanced))
      };
    }

    base.history = Array.isArray(raw.history)
      ? raw.history.filter((h) => h && typeof h === "object").slice(0, 30)
      : [];

    if (raw.settings && typeof raw.settings === "object") {
      base.settings.theme = raw.settings.theme === "dark" ? "dark" : "light";
      base.settings.showMarathi = raw.settings.showMarathi !== false;
      base.settings.soundEnabled = raw.settings.soundEnabled !== false;
      base.settings.voiceEnabled = raw.settings.voiceEnabled !== false;
      base.settings.showFingerColors = raw.settings.showFingerColors !== false;
    }

    return base;
  }

  let state = defaultState();
  const listeners = [];

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      state = raw ? normalizeState(JSON.parse(raw)) : defaultState();
    } catch (_) {
      state = defaultState();
    }
    return state;
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Storage quota or privacy mode fallback
    }
  }

  function notify(eventType, detail) {
    listeners.forEach((fn) => {
      try { fn(state, eventType, detail); } catch (_) {}
    });
  }

  function checkBadges() {
    const newlyUnlocked = [];
    BADGE_DEFS.forEach((b) => {
      if (!state.unlockedBadges.includes(b.id) && b.check(state)) {
        state.unlockedBadges.push(b.id);
        state.stars += 3;
        newlyUnlocked.push(b);
      }
    });
    if (newlyUnlocked.length > 0) {
      save();
      newlyUnlocked.forEach((b) => notify("badge", b));
    }
  }

  function markLessonIfComplete(id, condition) {
    if (condition && !state.lessonsCompleted.includes(id)) {
      state.lessonsCompleted.push(id);
      state.stars += 5;
      notify("lesson", id);
    }
  }

  load();

  const TMProgress = {
    STORAGE_KEY,
    LEVELS,
    BADGE_DEFS,

    getState() {
      return state;
    },

    onChange(fn) {
      if (typeof fn === "function") listeners.push(fn);
    },

    save,

    addPracticeSeconds(sec) {
      if (!sec || sec <= 0) return;
      const t = todayKey();
      if (state.dailyDate !== t) {
        state.dailyDate = t;
        state.dailySeconds = 0;
      }
      state.totalPracticeSeconds += sec;
      state.dailySeconds += sec;
      save();
      notify("time", sec);
    },

    setDailyGoalMinutes(mins) {
      state.dailyGoalMinutes = Math.min(60, Math.max(5, Number(mins) || 10));
      save();
      notify("goal");
    },

    updateSettings(patch) {
      Object.assign(state.settings, patch || {});
      save();
      notify("settings");
    },

    recordExploredKey(code) {
      if (!code || state.exploredKeys.includes(code)) return false;
      state.exploredKeys.push(code);
      if (state.exploredKeys.length % 10 === 0) {
        state.stars += 2;
      }
      markLessonIfComplete("learn", state.exploredKeys.length >= 25);
      save();
      checkBadges();
      notify("explore", code);
      return true;
    },

    recordAlphabetAttempt(letter, isCorrect) {
      const key = String(letter || "").toUpperCase();
      if (!/^[A-Z]$/.test(key)) return;
      if (!state.alphabet[key]) state.alphabet[key] = { hits: 0, attempts: 0, mastered: false };
      const entry = state.alphabet[key];
      entry.attempts += 1;
      if (isCorrect) {
        entry.hits += 1;
        if (!entry.mastered && entry.hits >= 2) {
          entry.mastered = true;
          state.stars += 1;
        }
      }
      markLessonIfComplete("alphabet", countMastered(state.alphabet) >= 26);
      save();
      checkBadges();
      notify("alphabet", key);
    },

    recordNumberAttempt(digit, isCorrect) {
      const key = String(digit);
      if (!/^[0-9]$/.test(key)) return;
      if (!state.numbers[key]) state.numbers[key] = { hits: 0, attempts: 0, mastered: false };
      const entry = state.numbers[key];
      entry.attempts += 1;
      if (isCorrect) {
        entry.hits += 1;
        if (!entry.mastered && entry.hits >= 2) {
          entry.mastered = true;
          state.stars += 1;
        }
      }
      markLessonIfComplete("numbers", countMastered(state.numbers) >= 10);
      save();
      checkBadges();
      notify("numbers", key);
    },

    recordSpecialKeyLearned(id) {
      if (!id || state.specialKeysLearned.includes(id)) return false;
      state.specialKeysLearned.push(id);
      state.stars += 1;
      markLessonIfComplete("special", state.specialKeysLearned.length >= 13);
      save();
      checkBadges();
      notify("special", id);
      return true;
    },

    recordShortcutPracticed(id) {
      if (!id || state.shortcutsPracticed.includes(id)) return false;
      state.shortcutsPracticed.push(id);
      state.stars += 1;
      markLessonIfComplete("shortcuts", state.shortcutsPracticed.length >= 10);
      save();
      checkBadges();
      notify("shortcuts", id);
      return true;
    },

    recordTypingResult(result) {
      const wpm = Math.max(0, Math.round(result.wpm || 0));
      const acc = Math.min(100, Math.max(0, Math.round(result.accuracy || 0)));
      const starsEarned = Math.max(1, Math.min(3, result.stars || 1));

      state.currentWpm = wpm;
      state.currentAccuracy = acc;
      const isNewBest = wpm > state.bestWpm;
      if (wpm > state.bestWpm) state.bestWpm = wpm;
      if (acc > state.bestAccuracy) state.bestAccuracy = acc;
      state.stars += starsEarned;

      state.history.unshift({
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        level: result.level || "Beginner",
        lesson: result.lesson || "Practice",
        wpm,
        accuracy: acc,
        errors: result.errors || 0
      });
      if (state.history.length > 30) state.history.length = 30;

      markLessonIfComplete("typing", state.history.length >= 3);
      markLessonIfComplete("typing_" + (result.level || "beginner").toLowerCase(), acc >= 85);
      save();
      checkBadges();
      notify("typing", { wpm, isNewBest });
      return { isNewBest };
    },

    recordChallengeScore(mode, score) {
      const key = ["beginner", "intermediate", "advanced"].includes(mode) ? mode : "beginner";
      const val = Math.max(0, Math.floor(score || 0));
      const prev = state.challengeHighScores[key] || 0;
      const isNewBest = val > prev;
      if (isNewBest) state.challengeHighScores[key] = val;
      if (val > 0) state.stars += val >= 150 ? 3 : val >= 60 ? 2 : 1;
      markLessonIfComplete("challenge", getBestChallenge(state) >= 50);
      save();
      checkBadges();
      notify("challenge", { mode: key, score: val, isNewBest });
      return { isNewBest, highScore: state.challengeHighScores[key] };
    },

    getLevelInfo() {
      let current = LEVELS[0];
      let next = LEVELS[1];
      for (let i = 0; i < LEVELS.length; i++) {
        if (state.stars >= LEVELS[i].stars) {
          current = LEVELS[i];
          next = LEVELS[i + 1] || null;
        }
      }
      let pct = 100;
      if (next) {
        pct = Math.round(((state.stars - current.stars) / (next.stars - current.stars)) * 100);
      }
      return { current, next, percent: Math.max(0, Math.min(100, pct)) };
    },

    getSummary() {
      const alphaMastered = countMastered(state.alphabet);
      const numMastered = countMastered(state.numbers);
      const coreLessons = [
        state.exploredKeys.length >= 25,
        alphaMastered >= 26,
        numMastered >= 10,
        state.specialKeysLearned.length >= 13,
        state.history.length >= 1,
        getBestChallenge(state) >= 50,
        state.shortcutsPracticed.length >= 10,
        state.unlockedBadges.length >= 6
      ].filter(Boolean).length;

      return {
        alphaMastered,
        numMastered,
        coreLessons,
        bestChallenge: getBestChallenge(state)
      };
    },

    formatDuration(totalSec) {
      const s = Math.max(0, Math.floor(totalSec || 0));
      const hrs = Math.floor(s / 3600);
      const mins = Math.floor((s % 3600) / 60);
      const secs = s % 60;
      if (hrs > 0) return hrs + "h " + mins + "m";
      return mins + "m " + secs + "s";
    },

    resetAll() {
      const keepTheme = state.settings.theme;
      state = defaultState();
      state.settings.theme = keepTheme;
      save();
      notify("reset");
    }
  };

  window.TMProgress = TMProgress;
})(window);
