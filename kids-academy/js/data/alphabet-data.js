/* ============================================================================
   Graph Paper Kids Academy — Configurable Alphabet Dataset (A–Z)
   Stage 1: A–E | Stage 2: F–J | Stage 3: K–O | Stage 4: P–T | Stage 5: U–Z
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  window.GPKA.ALPHABET_DATA = [
    // Stage 1: A–E
    { letter: "A", lower: "a", word: "Apple", marathi: "सफरचंद", sound: "ah", phoneme: "/æ/", color: "#ff6f59", stage: 1, icon: "apple", audioEn: "a", audioWord: "apple", audioMr: "sapharchand" },
    { letter: "B", lower: "b", word: "Ball", marathi: "चेंडू", sound: "buh", phoneme: "/b/", color: "#4cc9f0", stage: 1, icon: "ball", audioEn: "b", audioWord: "ball", audioMr: "chendu" },
    { letter: "C", lower: "c", word: "Cat", marathi: "मांजर", sound: "kuh", phoneme: "/k/", color: "#ff9f43", stage: 1, icon: "cat", audioEn: "c", audioWord: "cat", audioMr: "manjar" },
    { letter: "D", lower: "d", word: "Dog", marathi: "कुत्रा", sound: "duh", phoneme: "/d/", color: "#a57952", stage: 1, icon: "dog", audioEn: "d", audioWord: "dog", audioMr: "kutra" },
    { letter: "E", lower: "e", word: "Elephant", marathi: "हत्ती", sound: "eh", phoneme: "/ɛ/", color: "#7f8fa6", stage: 1, icon: "elephant", audioEn: "e", audioWord: "elephant", audioMr: "hatti" },

    // Stage 2: F–J
    { letter: "F", lower: "f", word: "Fish", marathi: "मासा", sound: "fuh", phoneme: "/f/", color: "#3ec1d3", stage: 2, icon: "fish", audioEn: "f", audioWord: "fish", audioMr: "masa" },
    { letter: "G", lower: "g", word: "Grapes", marathi: "द्राक्षे", sound: "guh", phoneme: "/g/", color: "#9b7ede", stage: 2, icon: "grapes", audioEn: "g", audioWord: "grapes", audioMr: "drakshe" },
    { letter: "H", lower: "h", word: "Hat", marathi: "टोपी", sound: "huh", phoneme: "/h/", color: "#ff85a1", stage: 2, icon: "hat", audioEn: "h", audioWord: "hat", audioMr: "topi" },
    { letter: "I", lower: "i", word: "Ice Cream", marathi: "आईस्क्रीम", sound: "ih", phoneme: "/aɪ/", color: "#f8a5c2", stage: 2, icon: "icecream", audioEn: "i", audioWord: "icecream", audioMr: "icecream" },
    { letter: "J", lower: "j", word: "Juice", marathi: "रस", sound: "juh", phoneme: "/dʒ/", color: "#ffb142", stage: 2, icon: "juice", audioEn: "j", audioWord: "juice", audioMr: "ras" },

    // Stage 3: K–O
    { letter: "K", lower: "k", word: "Kite", marathi: "पतंग", sound: "kuh", phoneme: "/k/", color: "#e85d75", stage: 3, icon: "kite", audioEn: "k", audioWord: "kite", audioMr: "patang" },
    { letter: "L", lower: "l", word: "Lion", marathi: "सिंह", sound: "luh", phoneme: "/l/", color: "#f5a623", stage: 3, icon: "lion", audioEn: "l", audioWord: "lion", audioMr: "sinha" },
    { letter: "M", lower: "m", word: "Mango", marathi: "आंबा", sound: "muh", phoneme: "/m/", color: "#ffc312", stage: 3, icon: "mango", audioEn: "m", audioWord: "mango", audioMr: "amba" },
    { letter: "N", lower: "n", word: "Nest", marathi: "घरटे", sound: "nuh", phoneme: "/n/", color: "#b07d4f", stage: 3, icon: "nest", audioEn: "n", audioWord: "nest", audioMr: "gharte" },
    { letter: "O", lower: "o", word: "Orange", marathi: "संत्रे", sound: "oh", phoneme: "/ɒ/", color: "#ff8c24", stage: 3, icon: "orange", audioEn: "o", audioWord: "orange", audioMr: "santre" },

    // Stage 4: P–T
    { letter: "P", lower: "p", word: "Parrot", marathi: "पोपट", sound: "puh", phoneme: "/p/", color: "#52d1a0", stage: 4, icon: "parrot", audioEn: "p", audioWord: "parrot", audioMr: "popat" },
    { letter: "Q", lower: "q", word: "Queen", marathi: "राणी", sound: "kwuh", phoneme: "/kw/", color: "#f3c623", stage: 4, icon: "queen", audioEn: "q", audioWord: "queen", audioMr: "rani" },
    { letter: "R", lower: "r", word: "Rabbit", marathi: "ससा", sound: "ruh", phoneme: "/r/", color: "#f7a8b8", stage: 4, icon: "rabbit", audioEn: "r", audioWord: "rabbit", audioMr: "sasa" },
    { letter: "S", lower: "s", word: "Sun", marathi: "सूर्य", sound: "suh", phoneme: "/s/", color: "#ffd166", stage: 4, icon: "sun", audioEn: "s", audioWord: "sun", audioMr: "surya" },
    { letter: "T", lower: "t", word: "Tree", marathi: "झाड", sound: "tuh", phoneme: "/t/", color: "#2ecc71", stage: 4, icon: "tree", audioEn: "t", audioWord: "tree", audioMr: "jhad" },

    // Stage 5: U–Z
    { letter: "U", lower: "u", word: "Umbrella", marathi: "छत्री", sound: "uh", phoneme: "/ʌ/", color: "#5f7adb", stage: 5, icon: "umbrella", audioEn: "u", audioWord: "umbrella", audioMr: "chhatri" },
    { letter: "V", lower: "v", word: "Van", marathi: "गाडी", sound: "vuh", phoneme: "/v/", color: "#4cc9f0", stage: 5, icon: "van", audioEn: "v", audioWord: "van", audioMr: "gadi" },
    { letter: "W", lower: "w", word: "Watermelon", marathi: "कलिंगड", sound: "wuh", phoneme: "/w/", color: "#26b36e", stage: 5, icon: "watermelon", audioEn: "w", audioWord: "watermelon", audioMr: "kalingad" },
    { letter: "X", lower: "x", word: "Xylophone", marathi: "झायलोफोन", sound: "ks", phoneme: "/z/", color: "#9b7ede", stage: 5, icon: "xylophone", audioEn: "x", audioWord: "xylophone", audioMr: "xylophone" },
    { letter: "Y", lower: "y", word: "Yo-Yo", marathi: "यो-यो", sound: "yuh", phoneme: "/j/", color: "#ff6f59", stage: 5, icon: "yoyo", audioEn: "y", audioWord: "yoyo", audioMr: "yoyo" },
    { letter: "Z", lower: "z", word: "Zebra", marathi: "झेब्रा", sound: "zuh", phoneme: "/z/", color: "#576574", stage: 5, icon: "zebra", audioEn: "z", audioWord: "zebra", audioMr: "zebra" }
  ];

  // Simplified directional stroke guide lines (normalized 0..1 coordinates)
  // Displayed softly on the tracing canvas when "Arrows" is turned on.
  window.GPKA.STROKE_GUIDES = {
    A: [[[0.5, 0.16], [0.22, 0.82]], [[0.5, 0.16], [0.78, 0.82]], [[0.33, 0.56], [0.67, 0.56]]],
    B: [[[0.3, 0.16], [0.3, 0.82]], [[0.3, 0.18], [0.64, 0.30], [0.32, 0.48]], [[0.32, 0.48], [0.68, 0.65], [0.3, 0.82]]],
    C: [[[0.72, 0.25], [0.46, 0.17], [0.26, 0.49], [0.46, 0.81], [0.72, 0.72]]],
    D: [[[0.3, 0.16], [0.3, 0.82]], [[0.3, 0.18], [0.72, 0.49], [0.3, 0.82]]],
    E: [[[0.3, 0.16], [0.3, 0.82]], [[0.3, 0.18], [0.72, 0.18]], [[0.3, 0.49], [0.64, 0.49]], [[0.3, 0.80], [0.72, 0.80]]],
    F: [[[0.32, 0.16], [0.32, 0.82]], [[0.32, 0.18], [0.72, 0.18]], [[0.32, 0.49], [0.64, 0.49]]],
    G: [[[0.72, 0.26], [0.44, 0.17], [0.26, 0.50], [0.50, 0.81], [0.73, 0.62], [0.73, 0.50], [0.55, 0.50]]],
    H: [[[0.28, 0.16], [0.28, 0.82]], [[0.72, 0.16], [0.72, 0.82]], [[0.28, 0.49], [0.72, 0.49]]],
    I: [[[0.36, 0.18], [0.64, 0.18]], [[0.50, 0.18], [0.50, 0.80]], [[0.36, 0.80], [0.64, 0.80]]],
    J: [[[0.58, 0.18], [0.58, 0.66], [0.44, 0.82], [0.28, 0.68]]],
    K: [[[0.3, 0.16], [0.3, 0.82]], [[0.72, 0.18], [0.34, 0.50]], [[0.42, 0.44], [0.74, 0.82]]],
    L: [[[0.32, 0.16], [0.32, 0.80]], [[0.32, 0.80], [0.74, 0.80]]],
    M: [[[0.2, 0.82], [0.2, 0.18]], [[0.2, 0.18], [0.5, 0.58]], [[0.5, 0.58], [0.8, 0.18]], [[0.8, 0.18], [0.8, 0.82]]],
    N: [[[0.28, 0.82], [0.28, 0.18]], [[0.28, 0.18], [0.72, 0.82]], [[0.72, 0.82], [0.72, 0.18]]],
    O: [[[0.5, 0.16], [0.24, 0.49], [0.5, 0.82], [0.76, 0.49], [0.5, 0.16]]],
    P: [[[0.3, 0.16], [0.3, 0.82]], [[0.3, 0.18], [0.68, 0.34], [0.3, 0.50]]],
    Q: [[[0.5, 0.16], [0.24, 0.48], [0.5, 0.78], [0.76, 0.48], [0.5, 0.16]], [[0.54, 0.62], [0.78, 0.84]]],
    R: [[[0.3, 0.16], [0.3, 0.82]], [[0.3, 0.18], [0.68, 0.33], [0.3, 0.49]], [[0.44, 0.49], [0.72, 0.82]]],
    S: [[[0.68, 0.24], [0.46, 0.16], [0.30, 0.32], [0.52, 0.50], [0.70, 0.66], [0.48, 0.82], [0.28, 0.72]]],
    T: [[[0.22, 0.18], [0.78, 0.18]], [[0.5, 0.18], [0.5, 0.82]]],
    U: [[[0.28, 0.18], [0.28, 0.60], [0.5, 0.82], [0.72, 0.60], [0.72, 0.18]]],
    V: [[[0.24, 0.18], [0.5, 0.82]], [[0.5, 0.82], [0.76, 0.18]]],
    W: [[[0.16, 0.18], [0.32, 0.80]], [[0.32, 0.80], [0.5, 0.40]], [[0.5, 0.40], [0.68, 0.80]], [[0.68, 0.80], [0.84, 0.18]]],
    X: [[[0.25, 0.18], [0.75, 0.82]], [[0.75, 0.18], [0.25, 0.82]]],
    Y: [[[0.24, 0.18], [0.5, 0.50]], [[0.76, 0.18], [0.5, 0.50]], [[0.5, 0.50], [0.5, 0.82]]],
    Z: [[[0.24, 0.20], [0.76, 0.20]], [[0.76, 0.20], [0.24, 0.80]], [[0.24, 0.80], [0.76, 0.80]]],
    "1": [[[0.38, 0.30], [0.52, 0.18], [0.52, 0.80]], [[0.34, 0.80], [0.70, 0.80]]],
    "2": [[[0.28, 0.32], [0.5, 0.16], [0.70, 0.32], [0.28, 0.80], [0.72, 0.80]]],
    "3": [[[0.3, 0.24], [0.64, 0.22], [0.54, 0.48]], [[0.54, 0.48], [0.68, 0.68], [0.30, 0.78]]],
    "4": [[[0.58, 0.18], [0.24, 0.60], [0.76, 0.60]], [[0.58, 0.18], [0.58, 0.82]]],
    "5": [[[0.70, 0.20], [0.32, 0.20], [0.30, 0.46]], [[0.30, 0.46], [0.68, 0.58], [0.50, 0.82], [0.28, 0.74]]],
    "6": [[[0.66, 0.20], [0.34, 0.42], [0.32, 0.74], [0.66, 0.72], [0.52, 0.48], [0.32, 0.58]]],
    "7": [[[0.26, 0.20], [0.74, 0.20]], [[0.74, 0.20], [0.40, 0.82]]],
    "8": [[[0.50, 0.48], [0.30, 0.30], [0.50, 0.16], [0.70, 0.30], [0.30, 0.68], [0.50, 0.84], [0.70, 0.68], [0.50, 0.48]]],
    "9": [[[0.66, 0.42], [0.34, 0.40], [0.48, 0.18], [0.68, 0.34], [0.64, 0.76], [0.38, 0.80]]],
    "0": [[[0.5, 0.18], [0.28, 0.50], [0.5, 0.82], [0.72, 0.50], [0.5, 0.18]]],
    "○": [[[0.5, 0.16], [0.20, 0.50], [0.5, 0.84], [0.80, 0.50], [0.5, 0.16]]],
    "□": [[[0.22, 0.22], [0.78, 0.22]], [[0.78, 0.22], [0.78, 0.78]], [[0.78, 0.78], [0.22, 0.78]], [[0.22, 0.78], [0.22, 0.22]]],
    "△": [[[0.5, 0.18], [0.18, 0.80]], [[0.18, 0.80], [0.82, 0.80]], [[0.82, 0.80], [0.5, 0.18]]],
    "▭": [[[0.14, 0.30], [0.86, 0.30]], [[0.86, 0.30], [0.86, 0.70]], [[0.86, 0.70], [0.14, 0.70]], [[0.14, 0.70], [0.14, 0.30]]]
  };
})();
