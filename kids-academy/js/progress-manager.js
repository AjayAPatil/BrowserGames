/* ============================================================================
   Graph Paper Kids Academy — Progress, Mastery, Rewards & Settings Manager
   Persists locally in LocalStorage. Zero personal information collected.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const STORAGE_KEY = "gpka_progress_v1";

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    return {
      version: 1,
      language: "en",
      sound: true,
      music: false,
      stars: 0,
      streak: 0,
      lastActiveDate: "",
      appleGardenDone: false,
      tracesCompleted: 0,
      countingAttempts: 0,
      countingCorrect: 0,
      letters: {},       // { A: { learned: bool, traced: bool, quizzed: bool } }
      numbers: {},       // { "1": { learned: bool, traced: bool, quizzed: bool } }
      stagesPassed: {},  // { "1": true }
      stickers: {}       // { apple_hero: true }
    };
  }

  function isPlainObject(val) {
    return val !== null && typeof val === "object" && !Array.isArray(val);
  }

  function safeNonNegInt(val, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.floor(num));
  }

  function sanitizeProgress(parsed) {
    const base = defaultState();
    if (!isPlainObject(parsed)) {
      console.warn("[GPKA Progress] Saved data is not a plain object; using defaults.");
      return base;
    }
    return {
      version: safeNonNegInt(parsed.version, base.version),
      language: parsed.language === "mr" ? "mr" : "en",
      sound: typeof parsed.sound === "boolean" ? parsed.sound : base.sound,
      music: typeof parsed.music === "boolean" ? parsed.music : base.music,
      stars: safeNonNegInt(parsed.stars, base.stars),
      streak: safeNonNegInt(parsed.streak, base.streak),
      lastActiveDate: typeof parsed.lastActiveDate === "string" ? parsed.lastActiveDate : base.lastActiveDate,
      appleGardenDone: typeof parsed.appleGardenDone === "boolean" ? parsed.appleGardenDone : base.appleGardenDone,
      tracesCompleted: safeNonNegInt(parsed.tracesCompleted, base.tracesCompleted),
      countingAttempts: safeNonNegInt(parsed.countingAttempts, base.countingAttempts),
      countingCorrect: safeNonNegInt(parsed.countingCorrect, base.countingCorrect),
      letters: isPlainObject(parsed.letters) ? parsed.letters : {},
      numbers: isPlainObject(parsed.numbers) ? parsed.numbers : {},
      stagesPassed: isPlainObject(parsed.stagesPassed) ? parsed.stagesPassed : {},
      stickers: isPlainObject(parsed.stickers) ? parsed.stickers : {}
    };
  }

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return sanitizeProgress(parsed);
    } catch (err) {
      console.warn("[GPKA Progress] Failed to load saved progress; using defaults.", err);
      return defaultState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[GPKA Progress] Failed to save progress (quota or storage blocked).", err);
    }
    notify();
  }

  const listeners = [];
  function subscribe(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }
  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (e) { console.warn("[GPKA Progress] Subscriber error:", e); }
    });
  }

  function touchStreak() {
    const today = todayStr();
    if (state.lastActiveDate === today) return;
    if (!state.lastActiveDate) {
      state.streak = 1;
    } else {
      const prev = new Date(state.lastActiveDate + "T00:00:00");
      const curr = new Date(today + "T00:00:00");
      const diffDays = Math.round((curr - prev) / 86400000);
      state.streak = diffDays === 1 ? state.streak + 1 : 1;
    }
    state.lastActiveDate = today;
  }

  function checkStickers() {
    const newly = [];
    const unlock = (id) => {
      if (!state.stickers[id]) {
        state.stickers[id] = true;
        newly.push(id);
      }
    };
    const mLetters = getMasteredLettersCount();
    const mNumbers = getMasteredNumbersCount();
    if (state.appleGardenDone) unlock("apple_hero");
    if (mLetters >= 5) unlock("first_5_abc");
    if (mLetters >= 15) unlock("abc_champ");
    if (mNumbers >= 5) unlock("first_5_num");
    if (mNumbers >= 15) unlock("num_champ");
    if (state.countingCorrect >= 5) unlock("counter_pro");
    if (state.tracesCompleted >= 5) unlock("tracer_star");
    if (state.stagesPassed["1"]) unlock("stage1_win");
    if (state.stagesPassed["2"]) unlock("fish_friend");
    if (state.stagesPassed["5"]) unlock("super_grad");
    if (state.stars >= 15) unlock("star_collector");
    if (state.stars >= 30) unlock("rainbow_friend");
    return newly;
  }

  function addStars(count) {
    touchStreak();
    state.stars += Math.max(0, count || 1);
    const newly = checkStickers();
    save();
    return newly;
  }

  function markLetter(letter, field) {
    touchStreak();
    const key = String(letter).toUpperCase();
    const cur = state.letters[key] || { learned: false, traced: false, quizzed: false };
    const wasMastered = isLetterMastered(key);
    cur[field] = true;
    state.letters[key] = cur;
    if (field === "traced") state.tracesCompleted += 1;
    let earnedStar = false;
    if (!wasMastered && isLetterMastered(key)) {
      state.stars += 1;
      earnedStar = true;
    }
    const newly = checkStickers();
    save();
    return { earnedStar, newly };
  }

  function isLetterMastered(letter) {
    const rec = state.letters[String(letter).toUpperCase()];
    if (!rec) return false;
    // Mastery requires tracing + quiz (not just tapping through!)
    return Boolean(rec.traced && rec.quizzed);
  }

  function getMasteredLettersCount() {
    return window.GPKA.ALPHABET_DATA.filter((item) => isLetterMastered(item.letter)).length;
  }

  function markNumber(num, field) {
    touchStreak();
    const key = String(num);
    const cur = state.numbers[key] || { learned: false, traced: false, quizzed: false };
    const wasMastered = isNumberMastered(num);
    cur[field] = true;
    state.numbers[key] = cur;
    if (field === "traced") state.tracesCompleted += 1;
    let earnedStar = false;
    if (!wasMastered && isNumberMastered(num)) {
      state.stars += 1;
      earnedStar = true;
    }
    const newly = checkStickers();
    save();
    return { earnedStar, newly };
  }

  function isNumberMastered(num) {
    const rec = state.numbers[String(num)];
    if (!rec) return false;
    return Boolean(rec.traced && rec.quizzed);
  }

  function getMasteredNumbersCount() {
    return window.GPKA.NUMBER_DATA.filter((item) => isNumberMastered(item.value)).length;
  }

  function recordCountingAttempt(isCorrect) {
    touchStreak();
    state.countingAttempts += 1;
    if (isCorrect) {
      state.countingCorrect += 1;
      state.stars += 1;
    }
    const newly = checkStickers();
    save();
    return newly;
  }

  function getCountingAccuracy() {
    if (state.countingAttempts === 0) return 0;
    return Math.round((state.countingCorrect / state.countingAttempts) * 100);
  }

  function completeAppleGarden() {
    touchStreak();
    const first = !state.appleGardenDone;
    state.appleGardenDone = true;
    // Mark A as explored & traced & quizzed and 5 as learned
    state.letters["A"] = { learned: true, traced: true, quizzed: true };
    const n5 = state.numbers["5"] || { learned: false, traced: false, quizzed: false };
    n5.learned = true;
    state.numbers["5"] = n5;
    state.tracesCompleted += 1;
    state.stars += first ? 2 : 1;
    const newly = checkStickers();
    save();
    return { first, newly };
  }

  function passStage(stageId) {
    touchStreak();
    const key = String(stageId);
    const first = !state.stagesPassed[key];
    state.stagesPassed[key] = true;
    state.stars += first ? 3 : 1;
    const newly = checkStickers();
    save();
    return { first, newly };
  }

  function isStageUnlocked(stageId) {
    if (stageId <= 1) return true;
    return Boolean(state.stagesPassed[String(stageId - 1)]);
  }

  function getStageProgress(stage) {
    const lettersDone = stage.letters.filter((l) => isLetterMastered(l)).length;
    const numbersDone = stage.id === 5
      ? getMasteredNumbersCount()
      : stage.numbers.filter((n) => isNumberMastered(n)).length;
    const canRevise = lettersDone >= stage.minLettersToRevise && numbersDone >= stage.minNumbersToRevise;
    return {
      lettersDone,
      lettersTotal: stage.letters.length,
      numbersDone,
      numbersTotal: stage.id === 5 ? 20 : stage.numbers.length,
      canRevise,
      passed: Boolean(state.stagesPassed[String(stage.id)])
    };
  }

  function setSetting(key, val) {
    state[key] = val;
    save();
  }

  function resetAll() {
    const keepLang = state.language;
    const keepSound = state.sound;
    state = defaultState();
    state.language = keepLang;
    state.sound = keepSound;
    save();
  }

  window.GPKA.progress = {
    getState: () => state,
    subscribe,
    addStars,
    markLetter,
    isLetterMastered,
    getMasteredLettersCount,
    markNumber,
    isNumberMastered,
    getMasteredNumbersCount,
    recordCountingAttempt,
    getCountingAccuracy,
    completeAppleGarden,
    passStage,
    isStageUnlocked,
    getStageProgress,
    setSetting,
    resetAll
  };
})();
