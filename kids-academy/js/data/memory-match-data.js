/* ============================================================================
   Graph Paper Kids Academy — Memory Match Structured Learning Datasets
   1. English Alphabet (A–Z) with Indian English & Marathi phonetic mapping
   2. Marathi Alphabet (स्वर + व्यंजन) reusing authentic Devanagari dataset
   3. Numbers 0–20 with English & Marathi spoken names and digits
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const EN_LETTER_COLORS = [
    "#ff6f59", "#4cc9f0", "#ff9f43", "#52d1a0", "#9b7ede",
    "#ff85a1", "#3ec1d3", "#f5a623", "#e85d75", "#5f7adb"
  ];

  // English Alphabet A–Z
  // spokenEn is spoken with en-IN voice ("A" sounds naturally like "ए").
  // phoneticMr is shown/used if Marathi speech fallback is requested for English letters.
  const EN_LETTERS_RAW = [
    { letter: "A", phoneticMr: "ए", wordEn: "Apple", wordMr: "सफरचंद", icon: "apple" },
    { letter: "B", phoneticMr: "बी", wordEn: "Ball", wordMr: "चेंडू", icon: "ball" },
    { letter: "C", phoneticMr: "सी", wordEn: "Cat", wordMr: "मांजर", icon: "cat" },
    { letter: "D", phoneticMr: "डी", wordEn: "Dog", wordMr: "कुत्रा", icon: "dog" },
    { letter: "E", phoneticMr: "ई", wordEn: "Elephant", wordMr: "हत्ती", icon: "elephant" },
    { letter: "F", phoneticMr: "एफ", wordEn: "Fish", wordMr: "मासा", icon: "fish" },
    { letter: "G", phoneticMr: "जी", wordEn: "Grapes", wordMr: "द्राक्षे", icon: "grapes" },
    { letter: "H", phoneticMr: "एच", wordEn: "Hat", wordMr: "टोपी", icon: "hat" },
    { letter: "I", phoneticMr: "आय", wordEn: "Ice Cream", wordMr: "आईस्क्रीम", icon: "icecream" },
    { letter: "J", phoneticMr: "जे", wordEn: "Juice", wordMr: "रस", icon: "juice" },
    { letter: "K", phoneticMr: "के", wordEn: "Kite", wordMr: "पतंग", icon: "kite" },
    { letter: "L", phoneticMr: "एल", wordEn: "Lion", wordMr: "सिंह", icon: "lion" },
    { letter: "M", phoneticMr: "एम", wordEn: "Mango", wordMr: "आंबा", icon: "mango" },
    { letter: "N", phoneticMr: "एन", wordEn: "Nest", wordMr: "घरटे", icon: "nest" },
    { letter: "O", phoneticMr: "ओ", wordEn: "Orange", wordMr: "संत्रे", icon: "orange" },
    { letter: "P", phoneticMr: "पी", wordEn: "Parrot", wordMr: "पोपट", icon: "parrot" },
    { letter: "Q", phoneticMr: "क्यू", wordEn: "Queen", wordMr: "राणी", icon: "queen" },
    { letter: "R", phoneticMr: "आर", wordEn: "Rabbit", wordMr: "ससा", icon: "rabbit" },
    { letter: "S", phoneticMr: "एस", wordEn: "Sun", wordMr: "सूर्य", icon: "sun" },
    { letter: "T", phoneticMr: "टी", wordEn: "Tree", wordMr: "झाड", icon: "tree" },
    { letter: "U", phoneticMr: "यू", wordEn: "Umbrella", wordMr: "छत्री", icon: "umbrella" },
    { letter: "V", phoneticMr: "व्ही", wordEn: "Van", wordMr: "गाडी", icon: "van" },
    { letter: "W", phoneticMr: "डब्ल्यू", wordEn: "Watermelon", wordMr: "कलिंगड", icon: "watermelon" },
    { letter: "X", phoneticMr: "एक्स", wordEn: "Xylophone", wordMr: "झायलोफोन", icon: "xylophone" },
    { letter: "Y", phoneticMr: "वाय", wordEn: "Yo-Yo", wordMr: "यो-यो", icon: "yoyo" },
    { letter: "Z", phoneticMr: "झेड", wordEn: "Zebra", wordMr: "झेब्रा", icon: "zebra" }
  ];

  const existingAlphaMap = {};
  (window.GPKA.ALPHABET_DATA || []).forEach((it) => {
    existingAlphaMap[it.letter] = it;
  });

  window.GPKA.MEMORY_ENGLISH_ALPHABET = EN_LETTERS_RAW.map((it, idx) => {
    const base = existingAlphaMap[it.letter] || {};
    return {
      id: `en-${it.letter}`,
      category: "english",
      displayEn: it.letter,
      displayMr: it.letter,
      spokenEn: it.letter,          // Natural Indian English (en-IN) says "ए", "बी", "सी"...
      spokenMr: it.phoneticMr,      // Authentic Devanagari phonetic name for Marathi voice
      phoneticLabel: it.phoneticMr, // Visual hint for parents/children
      wordEn: base.word || it.wordEn,
      wordMr: base.marathi || it.wordMr,
      icon: base.icon || it.icon,
      color: base.color || EN_LETTER_COLORS[idx % EN_LETTER_COLORS.length],
      audioFolder: "english",
      audioFile: `letter-${it.letter.toLowerCase()}.mp3`
    };
  });

  // Marathi Alphabet (स्वर & व्यंजन) — proper Devanagari pronunciation only
  const mrSource = (window.GPKA.MARATHI_VOWELS || []).concat(window.GPKA.MARATHI_CONSONANTS || []);
  window.GPKA.MEMORY_MARATHI_ALPHABET = mrSource.map((it, idx) => ({
    id: `mr-${it.audioKey || idx}`,
    category: "marathi",
    type: it.type || "consonant",
    group: it.group || "व्यंजन",
    displayEn: it.letter,
    displayMr: it.letter,
    spokenEn: it.letter, // Always speak the authentic Marathi Devanagari letter
    spokenMr: it.letter,
    phoneticLabel: it.letter,
    wordEn: it.wordEn || "",
    wordMr: it.wordMr || "",
    icon: it.icon || "lotus",
    color: it.color || EN_LETTER_COLORS[idx % EN_LETTER_COLORS.length],
    audioFolder: "marathi",
    audioFile: `${it.audioKey || "char-" + idx}.mp3`,
    forceSpeechLang: "mr-IN"
  }));

  // Numbers 0–20 (includes Zero / शून्य!)
  const DEV_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
  const toMrDigit = (n) => {
    if (window.GPKA.marathiUtils && typeof window.GPKA.marathiUtils.toDevanagariDigits === "function") {
      return window.GPKA.marathiUtils.toDevanagariDigits(n);
    }
    return String(n).replace(/[0-9]/g, (d) => DEV_DIGITS[parseInt(d, 10)]);
  };

  const numFallback = [
    { value: 0, en: "Zero", mr: "शून्य", mrDigit: "०", icon: "star", color: "#5f7adb" },
    { value: 1, en: "One", mr: "एक", mrDigit: "१", icon: "apple", color: "#ff6f59" },
    { value: 2, en: "Two", mr: "दोन", mrDigit: "२", icon: "banana", color: "#ffd166" },
    { value: 3, en: "Three", mr: "तीन", mrDigit: "३", icon: "flower", color: "#ff85a1" },
    { value: 4, en: "Four", mr: "चार", mrDigit: "४", icon: "star", color: "#4cc9f0" },
    { value: 5, en: "Five", mr: "पाच", mrDigit: "५", icon: "apple", color: "#52d1a0" },
    { value: 6, en: "Six", mr: "सहा", mrDigit: "६", icon: "ball", color: "#9b7ede" },
    { value: 7, en: "Seven", mr: "सात", mrDigit: "७", icon: "butterfly", color: "#ff9f43" },
    { value: 8, en: "Eight", mr: "आठ", mrDigit: "८", icon: "fish", color: "#3ec1d3" },
    { value: 9, en: "Nine", mr: "नऊ", mrDigit: "९", icon: "flower", color: "#ff6f59" },
    { value: 10, en: "Ten", mr: "दहा", mrDigit: "१०", icon: "star", color: "#f5a623" },
    { value: 11, en: "Eleven", mr: "अकरा", mrDigit: "११", icon: "apple", color: "#e85d75" },
    { value: 12, en: "Twelve", mr: "बारा", mrDigit: "१२", icon: "banana", color: "#4cc9f0" },
    { value: 13, en: "Thirteen", mr: "तेरा", mrDigit: "१३", icon: "ball", color: "#52d1a0" },
    { value: 14, en: "Fourteen", mr: "चौदा", mrDigit: "१४", icon: "flower", color: "#9b7ede" },
    { value: 15, en: "Fifteen", mr: "पंधरा", mrDigit: "१५", icon: "butterfly", color: "#ff9f43" },
    { value: 16, en: "Sixteen", mr: "सोळा", mrDigit: "१६", icon: "fish", color: "#3ec1d3" },
    { value: 17, en: "Seventeen", mr: "सतरा", mrDigit: "१७", icon: "star", color: "#ff6f59" },
    { value: 18, en: "Eighteen", mr: "अठरा", mrDigit: "१८", icon: "cat", color: "#ffd166" },
    { value: 19, en: "Nineteen", mr: "एकोणीस", mrDigit: "१९", icon: "apple", color: "#ff85a1" },
    { value: 20, en: "Twenty", mr: "वीस", mrDigit: "२०", icon: "flower", color: "#26b36e" }
  ];

  const existingNumMap = {};
  (window.GPKA.NUMBER_DATA || []).forEach((it) => {
    existingNumMap[it.value] = it;
  });

  window.GPKA.MEMORY_NUMBERS_0_20 = numFallback.map((fb) => {
    const base = existingNumMap[fb.value] || fb;
    return {
      id: `num-${fb.value}`,
      category: "numbers",
      value: fb.value,
      displayEn: String(fb.value),
      displayMr: base.mrDigit || toMrDigit(fb.value),
      spokenEn: base.en || fb.en,
      spokenMr: base.mr || fb.mr,
      wordEn: base.en || fb.en,
      wordMr: base.mr || fb.mr,
      icon: base.icon || fb.icon,
      color: base.color || fb.color,
      audioFolderEn: "english",
      audioFolderMr: "marathi",
      audioFile: `num-${fb.value}.mp3`
    };
  });

  window.GPKA.MEMORY_DIFFICULTIES = [
    { id: "easy", cards: 4, pairs: 2, labelKey: "mmEasy" },
    { id: "medium", cards: 8, pairs: 4, labelKey: "mmMedium" },
    { id: "advanced", cards: 12, pairs: 6, labelKey: "mmAdvanced" }
  ];

  window.GPKA.MEMORY_CATEGORIES = [
    { id: "english", labelKey: "mmCatEnglish", badge: "A–Z" },
    { id: "marathi", labelKey: "mmCatMarathi", badge: "अ–ज्ञ" },
    { id: "numbers", labelKey: "mmCatNumbers", badge: "0–20" }
  ];
})();
