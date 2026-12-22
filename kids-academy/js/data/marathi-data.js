/* ============================================================================
   Graph Paper Kids Academy — Complete Marathi & Expanded Educational Datasets
   - Marathi स्वर (13 vowels) & व्यंजन (36 consonants) with accurate vocabulary
   - Marathi & English numbers १–१०० (1–100)
   - Fruits (8), Animals (8), Shapes (6) with bilingual EN/MR metadata
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  const DEV_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

  function toDevanagariDigits(num) {
    return String(num).replace(/[0-9]/g, (d) => DEV_DIGITS[parseInt(d, 10)]);
  }

  // Marathi स्वर (Vowels) — 13 letters
  window.GPKA.MARATHI_VOWELS = [
    { letter: "अ", type: "vowel", group: "स्वर", roman: "a", pronounce: "अ (as in ago)", wordMr: "अननस", wordEn: "Pineapple", icon: "pineapple", color: "#ff6f59", audioKey: "swar-a" },
    { letter: "आ", type: "vowel", group: "स्वर", roman: "aa", pronounce: "आ (as in arm)", wordMr: "आंबा", wordEn: "Mango", icon: "mango", color: "#ff9f43", audioKey: "swar-aa" },
    { letter: "इ", type: "vowel", group: "स्वर", roman: "i", pronounce: "इ (as in ink)", wordMr: "इमारत", wordEn: "Building", icon: "building", color: "#4cc9f0", audioKey: "swar-i" },
    { letter: "ई", type: "vowel", group: "स्वर", roman: "ee", pronounce: "ई (as in eat)", wordMr: "ईडलिंबू", wordEn: "Lemon", icon: "lemon", color: "#f5a623", audioKey: "swar-ee" },
    { letter: "उ", type: "vowel", group: "स्वर", roman: "u", pronounce: "उ (as in put)", wordMr: "उंदीर", wordEn: "Mouse", icon: "mouse", color: "#9b7ede", audioKey: "swar-u" },
    { letter: "ऊ", type: "vowel", group: "स्वर", roman: "oo", pronounce: "ऊ (as in moon)", wordMr: "ऊस", wordEn: "Sugarcane", icon: "sugarcane", color: "#52d1a0", audioKey: "swar-oo" },
    { letter: "ऋ", type: "vowel", group: "स्वर", roman: "ru", pronounce: "ऋ (ru)", wordMr: "ऋषी", wordEn: "Sage", icon: "star", color: "#e85d75", audioKey: "swar-ru" },
    { letter: "ए", type: "vowel", group: "स्वर", roman: "e", pronounce: "ए (as in hey)", wordMr: "एक", wordEn: "One", icon: "one_badge", color: "#3ec1d3", audioKey: "swar-e" },
    { letter: "ऐ", type: "vowel", group: "स्वर", roman: "ai", pronounce: "ऐ (ai)", wordMr: "ऐरण", wordEn: "Anvil", icon: "anvil", color: "#576574", audioKey: "swar-ai" },
    { letter: "ओ", type: "vowel", group: "स्वर", roman: "o", pronounce: "ओ (as in go)", wordMr: "ओठ", wordEn: "Lips", icon: "lips", color: "#ff85a1", audioKey: "swar-o" },
    { letter: "औ", type: "vowel", group: "स्वर", roman: "au", pronounce: "औ (au)", wordMr: "औषध", wordEn: "Medicine", icon: "medicine", color: "#26b36e", audioKey: "swar-au" },
    { letter: "अं", type: "vowel", group: "स्वर", roman: "am", pronounce: "अं (am)", wordMr: "अंगठी", wordEn: "Ring", icon: "ring", color: "#ffd166", audioKey: "swar-am" },
    { letter: "अः", type: "vowel", group: "स्वर", roman: "aha", pronounce: "अः (aha)", wordMr: "अः (स्वतः)", wordEn: "Visarga", icon: "rainbow", color: "#9b7ede", audioKey: "swar-aha" }
  ];

  // Marathi व्यंजन (Consonants) — 36 letters grouped traditionally
  window.GPKA.MARATHI_CONSONANTS = [
    // क-वर्ग
    { letter: "क", type: "consonant", group: "क-वर्ग", roman: "ka", pronounce: "क (ka)", wordMr: "कमळ", wordEn: "Lotus", icon: "lotus", color: "#ff85a1", audioKey: "vyan-ka" },
    { letter: "ख", type: "consonant", group: "क-वर्ग", roman: "kha", pronounce: "ख (kha)", wordMr: "खार", wordEn: "Squirrel", icon: "squirrel", color: "#a57952", audioKey: "vyan-kha" },
    { letter: "ग", type: "consonant", group: "क-वर्ग", roman: "ga", pronounce: "ग (ga)", wordMr: "गाय", wordEn: "Cow", icon: "cow", color: "#ff9f43", audioKey: "vyan-ga" },
    { letter: "घ", type: "consonant", group: "क-वर्ग", roman: "gha", pronounce: "घ (gha)", wordMr: "घर", wordEn: "House", icon: "house", color: "#ff6f59", audioKey: "vyan-gha" },
    { letter: "ङ", type: "consonant", group: "क-वर्ग", roman: "nga", pronounce: "ङ (nasal)", wordMr: "वाङ्मय", wordEn: "Literature", icon: "book", color: "#5f7adb", audioKey: "vyan-nga" },
    // च-वर्ग
    { letter: "च", type: "consonant", group: "च-वर्ग", roman: "cha", pronounce: "च (cha)", wordMr: "चमचा", wordEn: "Spoon", icon: "spoon", color: "#4cc9f0", audioKey: "vyan-cha" },
    { letter: "छ", type: "consonant", group: "च-वर्ग", roman: "chha", pronounce: "छ (chha)", wordMr: "छत्री", wordEn: "Umbrella", icon: "umbrella", color: "#5f7adb", audioKey: "vyan-chha" },
    { letter: "ज", type: "consonant", group: "च-वर्ग", roman: "ja", pronounce: "ज (ja)", wordMr: "जहाज", wordEn: "Ship", icon: "ship", color: "#3ec1d3", audioKey: "vyan-ja" },
    { letter: "झ", type: "consonant", group: "च-वर्ग", roman: "jha", pronounce: "झ (jha)", wordMr: "झाड", wordEn: "Tree", icon: "tree", color: "#52d1a0", audioKey: "vyan-jha" },
    { letter: "ञ", type: "consonant", group: "च-वर्ग", roman: "nya", pronounce: "ञ (nasal)", wordMr: "चंचल", wordEn: "Playful", icon: "butterfly", color: "#9b7ede", audioKey: "vyan-nya" },
    // ट-वर्ग
    { letter: "ट", type: "consonant", group: "ट-वर्ग", roman: "ta", pronounce: "ट (retroflex ta)", wordMr: "टोपी", wordEn: "Hat", icon: "hat", color: "#ff85a1", audioKey: "vyan-ta" },
    { letter: "ठ", type: "consonant", group: "ट-वर्ग", roman: "tha", pronounce: "ठ (tha)", wordMr: "ठसा", wordEn: "Stamp", icon: "stamp", color: "#e85d75", audioKey: "vyan-tha" },
    { letter: "ड", type: "consonant", group: "ट-वर्ग", roman: "da", pronounce: "ड (da)", wordMr: "डबा", wordEn: "Box", icon: "box", color: "#ff9f43", audioKey: "vyan-da" },
    { letter: "ढ", type: "consonant", group: "ट-वर्ग", roman: "dha", pronounce: "ढ (dha)", wordMr: "ढग", wordEn: "Cloud", icon: "cloud", color: "#4cc9f0", audioKey: "vyan-dha" },
    { letter: "ण", type: "consonant", group: "ट-वर्ग", roman: "na", pronounce: "ण (retroflex na)", wordMr: "बाण", wordEn: "Arrow", icon: "arrow_icon", color: "#576574", audioKey: "vyan-nna" },
    // त-वर्ग
    { letter: "त", type: "consonant", group: "त-वर्ग", roman: "ta", pronounce: "त (soft ta)", wordMr: "तारा", wordEn: "Star", icon: "star", color: "#f5a623", audioKey: "vyan-tta" },
    { letter: "थ", type: "consonant", group: "त-वर्ग", roman: "tha", pronounce: "थ (soft tha)", wordMr: "थेंब", wordEn: "Drop", icon: "drop", color: "#4cc9f0", audioKey: "vyan-ttha" },
    { letter: "द", type: "consonant", group: "त-वर्ग", roman: "da", pronounce: "द (soft da)", wordMr: "दरवाजा", wordEn: "Door", icon: "door", color: "#a57952", audioKey: "vyan-dda" },
    { letter: "ध", type: "consonant", group: "त-वर्ग", roman: "dha", pronounce: "ध (soft dha)", wordMr: "धनुष्य", wordEn: "Bow", icon: "bow", color: "#ff6f59", audioKey: "vyan-ddha" },
    { letter: "न", type: "consonant", group: "त-वर्ग", roman: "na", pronounce: "न (na)", wordMr: "नळ", wordEn: "Tap", icon: "tap", color: "#3ec1d3", audioKey: "vyan-na" },
    // प-वर्ग
    { letter: "प", type: "consonant", group: "प-वर्ग", roman: "pa", pronounce: "प (pa)", wordMr: "पतंग", wordEn: "Kite", icon: "kite", color: "#e85d75", audioKey: "vyan-pa" },
    { letter: "फ", type: "consonant", group: "प-वर्ग", roman: "pha", pronounce: "फ (pha)", wordMr: "फळ", wordEn: "Fruit", icon: "apple", color: "#ff6f59", audioKey: "vyan-pha" },
    { letter: "ब", type: "consonant", group: "प-वर्ग", roman: "ba", pronounce: "ब (ba)", wordMr: "बदक", wordEn: "Duck", icon: "duck", color: "#ffd166", audioKey: "vyan-ba" },
    { letter: "भ", type: "consonant", group: "प-वर्ग", roman: "bha", pronounce: "भ (bha)", wordMr: "भोपळा", wordEn: "Pumpkin", icon: "pumpkin", color: "#ff9f43", audioKey: "vyan-bha" },
    { letter: "म", type: "consonant", group: "प-वर्ग", roman: "ma", pronounce: "म (ma)", wordMr: "मासा", wordEn: "Fish", icon: "fish", color: "#4cc9f0", audioKey: "vyan-ma" },
    // य-र-ल-व
    { letter: "य", type: "consonant", group: "य-र-ल-व", roman: "ya", pronounce: "य (ya)", wordMr: "यज्ञ", wordEn: "Yajna", icon: "sun", color: "#ff9f43", audioKey: "vyan-ya" },
    { letter: "र", type: "consonant", group: "य-र-ल-व", roman: "ra", pronounce: "र (ra)", wordMr: "रथ", wordEn: "Chariot", icon: "van", color: "#e85d75", audioKey: "vyan-ra" },
    { letter: "ल", type: "consonant", group: "य-र-ल-व", roman: "la", pronounce: "ल (la)", wordMr: "लाडू", wordEn: "Laddu", icon: "laddu", color: "#f5a623", audioKey: "vyan-la" },
    { letter: "व", type: "consonant", group: "य-र-ल-व", roman: "va", pronounce: "व (va)", wordMr: "वड", wordEn: "Banyan Tree", icon: "tree", color: "#26b36e", audioKey: "vyan-va" },
    // श-ष-स-ह
    { letter: "श", type: "consonant", group: "श-ष-स-ह", roman: "sha", pronounce: "श (sha)", wordMr: "शंख", wordEn: "Conch", icon: "shell", color: "#f8a5c2", audioKey: "vyan-sha" },
    { letter: "ष", type: "consonant", group: "श-ष-स-ह", roman: "shha", pronounce: "ष (retroflex sha)", wordMr: "षटकोन", wordEn: "Hexagon", icon: "hexagon", color: "#9b7ede", audioKey: "vyan-shha" },
    { letter: "स", type: "consonant", group: "श-ष-स-ह", roman: "sa", pronounce: "स (sa)", wordMr: "ससा", wordEn: "Rabbit", icon: "rabbit", color: "#ff85a1", audioKey: "vyan-sa" },
    { letter: "ह", type: "consonant", group: "श-ष-स-ह", roman: "ha", pronounce: "ह (ha)", wordMr: "हत्ती", wordEn: "Elephant", icon: "elephant", color: "#7f8fa6", audioKey: "vyan-ha" },
    // ळ-क्ष-ज्ञ
    { letter: "ळ", type: "consonant", group: "ळ-क्ष-ज्ञ", roman: "la", pronounce: "ळ (Marathi la)", wordMr: "बाळ", wordEn: "Baby", icon: "baby", color: "#ff85a1", audioKey: "vyan-lla" },
    { letter: "क्ष", type: "consonant", group: "ळ-क्ष-ज्ञ", roman: "ksha", pronounce: "क्ष (ksha)", wordMr: "अक्षर", wordEn: "Letter", icon: "home_abc", color: "#5f7adb", audioKey: "vyan-ksha" },
    { letter: "ज्ञ", type: "consonant", group: "ळ-क्ष-ज्ञ", roman: "dnya", pronounce: "ज्ञ (dnya)", wordMr: "ज्ञान", wordEn: "Knowledge", icon: "book", color: "#52d1a0", audioKey: "vyan-dnya" }
  ];

  // Accurate Marathi number names 1–100 (Balbharati standard)
  const MR_NUM_NAMES = [
    "",
    "एक", "दोन", "तीन", "चार", "पाच", "सहा", "सात", "आठ", "नऊ", "दहा",
    "अकरा", "बारा", "तेरा", "चौदा", "पंधरा", "सोळा", "सतरा", "अठरा", "एकोणीस", "वीस",
    "एकवीस", "बावीस", "तेवीस", "चोवीस", "पंचवीस", "सव्वीस", "सत्तावीस", "अठ्ठावीस", "एकोणतीस", "तीस",
    "एकतीस", "बत्तीस", "तेहतीस", "चौतीस", "पस्तीस", "छत्तीस", "सदतीस", "अडतीस", "एकोणचाळीस", "चाळीस",
    "एकेचाळीस", "बेचाळीस", "त्रेचाळीस", "चव्वेचाळीस", "पंचेचाळीस", "शेचाळीस", "सत्तेचाळीस", "अठ्ठेचाळीस", "एकोणपन्नास", "पन्नास",
    "एक्कावन्न", "बावन्न", "त्रेपन्न", "चोपन्न", "पंचावन्न", "छप्पन्न", "सत्तावन्न", "अठ्ठावन्न", "एकोणसाठ", "साठ",
    "एकसष्ठ", "बासष्ठ", "त्रेसष्ठ", "चौसष्ठ", "पासष्ठ", "सहासष्ठ", "सदुसष्ठ", "अडुसष्ठ", "एकोणसत्तर", "सत्तर",
    "एक्काहत्तर", "बाहत्तर", "त्र्याहत्तर", "चौर्‍याहत्तर", "पंच्याहत्तर", "शहात्तर", "सत्याहत्तर", "अठ्ठ्याहत्तर", "एकोणऐंशी", "ऐंशी",
    "एक्याऐंशी", "ब्याऐंशी", "त्र्याऐंशी", "चौर्‍याऐंशी", "पंच्याऐंशी", "शहाऐंशी", "सत्याऐंशी", "अठ्ठ्याऐंशी", "एकोणनव्वद", "नव्वद",
    "एक्याण्णव", "ब्याण्णव", "त्र्याण्णव", "चौर्‍याण्णव", "पंच्याण्णव", "शहाण्णव", "सत्त्याण्णव", "अठ्ठ्याण्णव", "नव्याण्णव", "शंभर"
  ];

  const EN_ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const EN_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function toEnglishNumName(n) {
    if (n < 20) return EN_ONES[n];
    if (n === 100) return "One Hundred";
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o === 0 ? EN_TENS[t] : `${EN_TENS[t]}-${EN_ONES[o]}`;
  }

  window.GPKA.MARATHI_NUMBERS_100 = Array.from({ length: 100 }, (_, i) => {
    const value = i + 1;
    return {
      value,
      mrDigit: toDevanagariDigits(value),
      mr: MR_NUM_NAMES[value],
      en: toEnglishNumName(value)
    };
  });

  // Fruits dataset (8 fruits)
  window.GPKA.FRUITS_DATA = [
    { id: "apple", nameEn: "Apple", nameMr: "सफरचंद", colorKey: "red", colorEn: "Red", colorMr: "लाल", colorHex: "#ff5a4a", icon: "apple" },
    { id: "mango", nameEn: "Mango", nameMr: "आंबा", colorKey: "yellow", colorEn: "Yellow", colorMr: "पिवळा", colorHex: "#ffc312", icon: "mango" },
    { id: "banana", nameEn: "Banana", nameMr: "केळी", colorKey: "yellow", colorEn: "Yellow", colorMr: "पिवळी", colorHex: "#ffd93d", icon: "banana" },
    { id: "orange", nameEn: "Orange", nameMr: "संत्रे", colorKey: "orange", colorEn: "Orange", colorMr: "नारिंगी", colorHex: "#ff922b", icon: "orange" },
    { id: "grapes", nameEn: "Grapes", nameMr: "द्राक्षे", colorKey: "purple", colorEn: "Purple", colorMr: "जांभळी", colorHex: "#9b7ede", icon: "grapes" },
    { id: "watermelon", nameEn: "Watermelon", nameMr: "कलिंगड", colorKey: "green", colorEn: "Green & Red", colorMr: "हिरवा व लाल", colorHex: "#26b36e", icon: "watermelon" },
    { id: "guava", nameEn: "Guava", nameMr: "पेरू", colorKey: "green", colorEn: "Green", colorMr: "हिरवा", colorHex: "#52d1a0", icon: "guava" },
    { id: "papaya", nameEn: "Papaya", nameMr: "पपई", colorKey: "orange", colorEn: "Orange", colorMr: "नारिंगी", colorHex: "#ff9f43", icon: "papaya" }
  ];

  // Animals dataset (8 animals)
  window.GPKA.ANIMALS_DATA = [
    { id: "cow", nameEn: "Cow", nameMr: "गाय", soundEn: "Moo! Moo!", soundMr: "हंबरते! मू मू!", color: "#a57952", icon: "cow" },
    { id: "dog", nameEn: "Dog", nameMr: "कुत्रा", soundEn: "Woof! Woof!", soundMr: "भू! भू!", color: "#c6956c", icon: "dog" },
    { id: "cat", nameEn: "Cat", nameMr: "मांजर", soundEn: "Meow! Meow!", soundMr: "म्याव! म्याव!", color: "#ff9f43", icon: "cat" },
    { id: "elephant", nameEn: "Elephant", nameMr: "हत्ती", soundEn: "Trumpet! Pawoo!", soundMr: "चित्कार! पाऊ!", color: "#7f8fa6", icon: "elephant" },
    { id: "lion", nameEn: "Lion", nameMr: "सिंह", soundEn: "Roar!", soundMr: "गर्जना! रोर!", color: "#f5a623", icon: "lion" },
    { id: "tiger", nameEn: "Tiger", nameMr: "वाघ", soundEn: "Grrr! Roar!", soundMr: "डरकाळी! ग्रर!", color: "#ff7f32", icon: "tiger" },
    { id: "rabbit", nameEn: "Rabbit", nameMr: "ससा", soundEn: "Hop! Squeak!", soundMr: "उड्या! टुणटुण!", color: "#ff85a1", icon: "rabbit" },
    { id: "monkey", nameEn: "Monkey", nameMr: "माकड", soundEn: "Ooh! Ooh! Aah!", soundMr: "हू! हू! आ!", color: "#8c5a3c", icon: "monkey" }
  ];

  // Shapes dataset (6 shapes)
  window.GPKA.SHAPES_DATA = [
    { id: "circle", nameEn: "Circle", nameMr: "वर्तुळ", sides: 0, color: "#ff6f59", icon: "shape_circle", exampleEn: "Ball", exampleMr: "चेंडू", exampleIcon: "ball", traceGlyph: "○" },
    { id: "square", nameEn: "Square", nameMr: "चौकोन", sides: 4, color: "#4cc9f0", icon: "shape_square", exampleEn: "Box", exampleMr: "डबा", exampleIcon: "box", traceGlyph: "□" },
    { id: "triangle", nameEn: "Triangle", nameMr: "त्रिकोण", sides: 3, color: "#ffd166", icon: "shape_triangle", exampleEn: "House Roof", exampleMr: "छप्पर", exampleIcon: "house", traceGlyph: "△" },
    { id: "rectangle", nameEn: "Rectangle", nameMr: "आयत", sides: 4, color: "#52d1a0", icon: "shape_rectangle", exampleEn: "Door", exampleMr: "दरवाजा", exampleIcon: "door", traceGlyph: "▭" },
    { id: "star", nameEn: "Star", nameMr: "तारा", sides: 5, color: "#ff9f43", icon: "shape_star", exampleEn: "Sky Star", exampleMr: "तारा", exampleIcon: "star", traceGlyph: "☆" },
    { id: "heart", nameEn: "Heart", nameMr: "हृदय", sides: 0, color: "#ff85a1", icon: "shape_heart", exampleEn: "Love Card", exampleMr: "हृदय", exampleIcon: "shape_heart", traceGlyph: "♡" }
  ];

  window.GPKA.marathiUtils = {
    toDevanagariDigits
  };
})();
