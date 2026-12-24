/* ============================================================================
   Graph Paper Kids Academy — Progress, Mastery, Rewards & Settings Manager
   Versioned migration (v1 -> v2) — NEVER resets existing user progress!
   Persists locally in LocalStorage. Zero personal information collected.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const STORAGE_KEY = "gpka_progress_v1";
  const CURRENT_VERSION = 2;

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    return {
      version: CURRENT_VERSION,
      language: "en",
      sound: true,
      music: false,
      stars: 0,
      streak: 0,
      lastActiveDate: "",
      appleGardenDone: false,
      appleGardenLevels: {}, // { "1": true .. "5": true }
      tracesCompleted: 0,
      countingAttempts: 0,
      countingCorrect: 0,
      letters: {},           // English { A: { learned, traced, quizzed } }
      marathiLetters: {},    // Marathi { "अ": { learned, traced, quizzed } }
      numbers: {},           // English/core 1-100 { "1": { learned, traced, quizzed } }
      marathiNumbers: {},    // Marathi 1-100 { "1": { learned, traced, quizzed } }
      fruitsLearned: {},     // { apple: true }
      fruitsPlayed: 0,
      animalsLearned: {},    // { cow: true }
      animalsPlayed: 0,
      shapesLearned: {},     // { circle: true }
      shapesTraced: {},      // { circle: true }
      shapesPlayed: 0,
      balloonScore: 0,
      numberMatchScore: 0,
      memoryMatchWins: 0,
      stagesPassed: {},      // { "1": true }
      stickers: {}           // { apple_hero: true }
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
    if (!isPlainObject(parsed)) return base;
    const lang = ["en", "mr", "bi"].includes(parsed.language) ? parsed.language : "en";
    const migrated = {
      version: CURRENT_VERSION,
      language: lang,
      sound: typeof parsed.sound === "boolean" ? parsed.sound : base.sound,
      music: typeof parsed.music === "boolean" ? parsed.music : base.music,
      stars: safeNonNegInt(parsed.stars, base.stars),
      streak: safeNonNegInt(parsed.streak, base.streak),
      lastActiveDate: typeof parsed.lastActiveDate === "string" ? parsed.lastActiveDate : base.lastActiveDate,
      appleGardenDone: typeof parsed.appleGardenDone === "boolean" ? parsed.appleGardenDone : base.appleGardenDone,
      appleGardenLevels: isPlainObject(parsed.appleGardenLevels) ? parsed.appleGardenLevels : {},
      tracesCompleted: safeNonNegInt(parsed.tracesCompleted, base.tracesCompleted),
      countingAttempts: safeNonNegInt(parsed.countingAttempts, base.countingAttempts),
      countingCorrect: safeNonNegInt(parsed.countingCorrect, base.countingCorrect),
      letters: isPlainObject(parsed.letters) ? parsed.letters : {},
      marathiLetters: isPlainObject(parsed.marathiLetters) ? parsed.marathiLetters : {},
      numbers: isPlainObject(parsed.numbers) ? parsed.numbers : {},
      marathiNumbers: isPlainObject(parsed.marathiNumbers) ? parsed.marathiNumbers : {},
      fruitsLearned: isPlainObject(parsed.fruitsLearned) ? parsed.fruitsLearned : {},
      fruitsPlayed: safeNonNegInt(parsed.fruitsPlayed, 0),
      animalsLearned: isPlainObject(parsed.animalsLearned) ? parsed.animalsLearned : {},
      animalsPlayed: safeNonNegInt(parsed.animalsPlayed, 0),
      shapesLearned: isPlainObject(parsed.shapesLearned) ? parsed.shapesLearned : {},
      shapesTraced: isPlainObject(parsed.shapesTraced) ? parsed.shapesTraced : {},
      shapesPlayed: safeNonNegInt(parsed.shapesPlayed, 0),
      balloonScore: safeNonNegInt(parsed.balloonScore, 0),
      numberMatchScore: safeNonNegInt(parsed.numberMatchScore, 0),
      memoryMatchWins: safeNonNegInt(parsed.memoryMatchWins, 0),
      stagesPassed: isPlainObject(parsed.stagesPassed) ? parsed.stagesPassed : {},
      stickers: isPlainObject(parsed.stickers) ? parsed.stickers : {}
    };
    // Backfill level 1..5 if old v1 user already completed Apple Garden
    if (migrated.appleGardenDone && Object.keys(migrated.appleGardenLevels).length === 0) {
      migrated.appleGardenLevels = { "1": true, "3": true };
    }
    return migrated;
  }

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeProgress(JSON.parse(raw));
    } catch (err) {
      console.warn("[GPKA Progress] Failed to load saved progress; using defaults.", err);
      return defaultState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("[GPKA Progress] Failed to save progress.", err);
    }
    notify();
  }

  const listeners = [];
  function subscribe(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }
  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (e) {}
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

  function getMarathiSwarLearnedCount() {
    const list = window.GPKA.MARATHI_VOWELS || [];
    return list.filter((it) => {
      const r = state.marathiLetters[it.letter];
      return r && (r.learned || r.traced || r.quizzed);
    }).length;
  }

  function getMarathiVyanjanLearnedCount() {
    const list = window.GPKA.MARATHI_CONSONANTS || [];
    return list.filter((it) => {
      const r = state.marathiLetters[it.letter];
      return r && (r.learned || r.traced || r.quizzed);
    }).length;
  }

  function getMarathiMasteredCount() {
    const all = (window.GPKA.MARATHI_VOWELS || []).concat(window.GPKA.MARATHI_CONSONANTS || []);
    return all.filter((it) => isMarathiLetterMastered(it.letter)).length;
  }

  function isMarathiLetterMastered(ch) {
    const rec = state.marathiLetters[ch];
    return Boolean(rec && rec.traced && rec.quizzed);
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
    if ([1, 2, 3, 4, 5].every((lv) => state.appleGardenLevels[String(lv)])) unlock("garden_champ");
    if (mLetters >= 5) unlock("first_5_abc");
    if (mLetters >= 15) unlock("abc_champ");
    if (getMarathiSwarLearnedCount() >= 5) unlock("marathi_swar");
    if (getMarathiVyanjanLearnedCount() >= 10) unlock("marathi_vyanjan");
    if (mNumbers >= 5) unlock("first_5_num");
    if (mNumbers >= 15) unlock("num_champ");
    if (state.countingCorrect >= 5) unlock("counter_pro");
    if (state.tracesCompleted >= 5) unlock("tracer_star");
    if (state.fruitsPlayed >= 1 || Object.keys(state.fruitsLearned).length >= 4) unlock("fruit_master");
    if (state.balloonScore >= 5) unlock("balloon_pop");
    if (state.numberMatchScore >= 5) unlock("match_master");
    if (Object.keys(state.animalsLearned).length >= 4 || state.animalsPlayed >= 3) unlock("animal_friend");
    if (Object.keys(state.shapesLearned).length >= 4 || Object.keys(state.shapesTraced).length >= 2) unlock("shape_artist");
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
    return Boolean(rec && rec.traced && rec.quizzed);
  }

  function getMasteredLettersCount() {
    return (window.GPKA.ALPHABET_DATA || []).filter((item) => isLetterMastered(item.letter)).length;
  }

  function markMarathiLetter(ch, field) {
    touchStreak();
    const cur = state.marathiLetters[ch] || { learned: false, traced: false, quizzed: false };
    const wasMastered = isMarathiLetterMastered(ch);
    cur[field] = true;
    state.marathiLetters[ch] = cur;
    if (field === "traced") state.tracesCompleted += 1;
    let earnedStar = false;
    if (!wasMastered && isMarathiLetterMastered(ch)) {
      state.stars += 1;
      earnedStar = true;
    }
    const newly = checkStickers();
    save();
    return { earnedStar, newly };
  }

  function markNumber(num, field) {
    touchStreak();
    const key = String(num);
    const cur = state.numbers[key] || { learned: false, traced: false, quizzed: false };
    const wasMastered = isNumberMastered(num);
    cur[field] = true;
    state.numbers[key] = cur;
    if (window.GPKA.lang && window.GPKA.lang.isMr()) {
      const mcur = state.marathiNumbers[key] || { learned: false, traced: false, quizzed: false };
      mcur[field] = true;
      state.marathiNumbers[key] = mcur;
    }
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

  function markMarathiNumberLearned(num) {
    touchStreak();
    const key = String(num);
    const cur = state.marathiNumbers[key] || { learned: false, traced: false, quizzed: false };
    cur.learned = true;
    state.marathiNumbers[key] = cur;
    const newly = checkStickers();
    save();
    return newly;
  }

  function isNumberMastered(num) {
    const rec = state.numbers[String(num)];
    return Boolean(rec && rec.traced && rec.quizzed);
  }

  function getMasteredNumbersCount() {
    return (window.GPKA.NUMBER_DATA || []).filter((item) => isNumberMastered(item.value)).length;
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

  function completeAppleGardenLevel(levelNum) {
    touchStreak();
    const key = String(levelNum);
    const first = !state.appleGardenLevels[key];
    state.appleGardenLevels[key] = true;
    if (levelNum === 1 || levelNum === 3) {
      state.appleGardenDone = true;
    }
    if (first) state.stars += 1;
    if ([1, 2, 3, 4, 5].every((lv) => state.appleGardenLevels[String(lv)])) {
      state.appleGardenDone = true;
    }
    const newly = checkStickers();
    save();
    return { first, newly };
  }

  function completeAppleGarden() {
    touchStreak();
    const first = !state.appleGardenDone;
    state.appleGardenDone = true;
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

  function markFruit(id, played) {
    touchStreak();
    if (id) state.fruitsLearned[id] = true;
    if (played) { state.fruitsPlayed += 1; state.stars += 1; }
    const newly = checkStickers();
    save();
    return newly;
  }

  function markAnimal(id, played) {
    touchStreak();
    if (id) state.animalsLearned[id] = true;
    if (played) { state.animalsPlayed += 1; state.stars += 1; }
    const newly = checkStickers();
    save();
    return newly;
  }

  function markShape(id, traced, played) {
    touchStreak();
    if (id) state.shapesLearned[id] = true;
    if (traced && id) { state.shapesTraced[id] = true; state.tracesCompleted += 1; }
    if (played) { state.shapesPlayed += 1; state.stars += 1; }
    const newly = checkStickers();
    save();
    return newly;
  }

  function addBalloonScore() {
    touchStreak();
    state.balloonScore += 1;
    if (state.balloonScore % 3 === 0) state.stars += 1;
    const newly = checkStickers();
    save();
    return newly;
  }

  function addNumberMatchScore() {
    touchStreak();
    state.numberMatchScore += 1;
    state.stars += 1;
    const newly = checkStickers();
    save();
    return newly;
  }

  function addMemoryMatchWin() {
    touchStreak();
    state.memoryMatchWins = safeNonNegInt(state.memoryMatchWins, 0) + 1;
    state.stars += 1;
    const newly = checkStickers();
    save();
    return newly;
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
    markMarathiLetter,
    isMarathiLetterMastered,
    getMarathiSwarLearnedCount,
    getMarathiVyanjanLearnedCount,
    getMarathiMasteredCount,
    markNumber,
    markMarathiNumberLearned,
    isNumberMastered,
    getMasteredNumbersCount,
    recordCountingAttempt,
    getCountingAccuracy,
    completeAppleGardenLevel,
    completeAppleGarden,
    markFruit,
    markAnimal,
    markShape,
    addBalloonScore,
    addNumberMatchScore,
    addMemoryMatchWin,
    passStage,
    isStageUnlocked,
    getStageProgress,
    setSetting,
    resetAll
  };
})();
