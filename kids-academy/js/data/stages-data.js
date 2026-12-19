/* ============================================================================
   Graph Paper Kids Academy — Progressive Stages & Stickers Data
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  window.GPKA.STAGES_DATA = [
    {
      id: 1,
      titleKey: "stage1Title",
      color: "#ff6f59",
      letters: ["A", "B", "C", "D", "E"],
      numbers: [1, 2, 3, 4, 5],
      rangeLabel: "A–E  •  1–5",
      minLettersToRevise: 2,
      minNumbersToRevise: 2
    },
    {
      id: 2,
      titleKey: "stage2Title",
      color: "#4cc9f0",
      letters: ["F", "G", "H", "I", "J"],
      numbers: [6, 7, 8, 9, 10],
      rangeLabel: "F–J  •  6–10",
      minLettersToRevise: 2,
      minNumbersToRevise: 2
    },
    {
      id: 3,
      titleKey: "stage3Title",
      color: "#9b7ede",
      letters: ["K", "L", "M", "N", "O"],
      numbers: [11, 12, 13, 14, 15],
      rangeLabel: "K–O  •  11–15",
      minLettersToRevise: 2,
      minNumbersToRevise: 2
    },
    {
      id: 4,
      titleKey: "stage4Title",
      color: "#ff9f43",
      letters: ["P", "Q", "R", "S", "T"],
      numbers: [16, 17, 18, 19, 20],
      rangeLabel: "P–T  •  16–20",
      minLettersToRevise: 2,
      minNumbersToRevise: 2
    },
    {
      id: 5,
      titleKey: "stage5Title",
      color: "#52d1a0",
      letters: ["U", "V", "W", "X", "Y", "Z"],
      numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
      rangeLabel: "U–Z  •  1–20",
      minLettersToRevise: 3,
      minNumbersToRevise: 0
    }
  ];

  window.GPKA.STICKERS_DATA = [
    { id: "apple_hero", icon: "apple", nameEn: "Apple Star", nameMr: "सफरचंद तारा", descEn: "Finish Apple Garden" },
    { id: "first_5_abc", icon: "kite", nameEn: "ABC Explorer", nameMr: "अक्षर मित्र", descEn: "Master 5 letters" },
    { id: "abc_champ", icon: "queen", nameEn: "Alphabet King", nameMr: "अक्षर विजेता", descEn: "Master 15 letters" },
    { id: "first_5_num", icon: "star", nameEn: "Number Buddy", nameMr: "अंक मित्र", descEn: "Master 5 numbers" },
    { id: "num_champ", icon: "rocket", nameEn: "Number Rocket", nameMr: "अंक रॉकेट", descEn: "Master 15 numbers" },
    { id: "counter_pro", icon: "butterfly", nameEn: "Garden Counter", nameMr: "बाग मोजणार", descEn: "5 correct counts" },
    { id: "tracer_star", icon: "pencil", nameEn: "Tracing Artist", nameMr: "कलाकार", descEn: "Trace 5 letters/numbers" },
    { id: "stage1_win", icon: "flower", nameEn: "Meadow Badge", nameMr: "कुरण बॅज", descEn: "Pass Stage 1" },
    { id: "star_collector", icon: "trophy", nameEn: "Star Collector", nameMr: "तारा संग्राहक", descEn: "Earn 15 stars" },
    { id: "super_grad", icon: "medal", nameEn: "Super Learner", nameMr: "सुपर विद्यार्थी", descEn: "Pass Stage 5" },
    { id: "rainbow_friend", icon: "rainbow", nameEn: "Rainbow Star", nameMr: "इंद्रधनुष्य", descEn: "Earn 30 stars" },
    { id: "fish_friend", icon: "fish", nameEn: "Pond Friend", nameMr: "तळे मित्र", descEn: "Pass Stage 2" }
  ];
})();
