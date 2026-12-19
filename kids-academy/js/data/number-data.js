/* ============================================================================
   Graph Paper Kids Academy — Configurable Number Dataset (1–20)
   Includes English & Marathi (Devanagari) names and progressive stages
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  window.GPKA.NUMBER_DATA = [
    // Stage 1: 1–5
    { value: 1, en: "One", mr: "एक", mrDigit: "१", icon: "apple", color: "#ff6f59", stage: 1 },
    { value: 2, en: "Two", mr: "दोन", mrDigit: "२", icon: "banana", color: "#ffd166", stage: 1 },
    { value: 3, en: "Three", mr: "तीन", mrDigit: "३", icon: "flower", color: "#ff85a1", stage: 1 },
    { value: 4, en: "Four", mr: "चार", mrDigit: "४", icon: "star", color: "#4cc9f0", stage: 1 },
    { value: 5, en: "Five", mr: "पाच", mrDigit: "५", icon: "apple", color: "#52d1a0", stage: 1 },

    // Stage 2: 6–10
    { value: 6, en: "Six", mr: "सहा", mrDigit: "६", icon: "ball", color: "#9b7ede", stage: 2 },
    { value: 7, en: "Seven", mr: "सात", mrDigit: "७", icon: "butterfly", color: "#ff9f43", stage: 2 },
    { value: 8, en: "Eight", mr: "आठ", mrDigit: "८", icon: "fish", color: "#3ec1d3", stage: 2 },
    { value: 9, en: "Nine", mr: "नऊ", mrDigit: "९", icon: "flower", color: "#ff6f59", stage: 2 },
    { value: 10, en: "Ten", mr: "दहा", mrDigit: "१०", icon: "star", color: "#f5a623", stage: 2 },

    // Stage 3: 11–15
    { value: 11, en: "Eleven", mr: "अकरा", mrDigit: "११", icon: "apple", color: "#e85d75", stage: 3 },
    { value: 12, en: "Twelve", mr: "बारा", mrDigit: "१२", icon: "banana", color: "#4cc9f0", stage: 3 },
    { value: 13, en: "Thirteen", mr: "तेरा", mrDigit: "१३", icon: "ball", color: "#52d1a0", stage: 3 },
    { value: 14, en: "Fourteen", mr: "चौदा", mrDigit: "१४", icon: "flower", color: "#9b7ede", stage: 3 },
    { value: 15, en: "Fifteen", mr: "पंधरा", mrDigit: "१५", icon: "butterfly", color: "#ff9f43", stage: 3 },

    // Stage 4: 16–20
    { value: 16, en: "Sixteen", mr: "सोळा", mrDigit: "१६", icon: "fish", color: "#3ec1d3", stage: 4 },
    { value: 17, en: "Seventeen", mr: "सतरा", mrDigit: "१७", icon: "star", color: "#ff6f59", stage: 4 },
    { value: 18, en: "Eighteen", mr: "अठरा", mrDigit: "१८", icon: "cat", color: "#ffd166", stage: 4 },
    { value: 19, en: "Nineteen", mr: "एकोणीस", mrDigit: "१९", icon: "apple", color: "#ff85a1", stage: 4 },
    { value: 20, en: "Twenty", mr: "वीस", mrDigit: "२०", icon: "flower", color: "#26b36e", stage: 4 }
  ];

  window.GPKA.COUNTING_OBJECTS = [
    { id: "apple", labelEn: "Apples", labelMr: "सफरचंद" },
    { id: "banana", labelEn: "Bananas", labelMr: "केळी" },
    { id: "flower", labelEn: "Flowers", labelMr: "फुले" },
    { id: "star", labelEn: "Stars", labelMr: "तारे" },
    { id: "ball", labelEn: "Balls", labelMr: "चेंडू" },
    { id: "butterfly", labelEn: "Butterflies", labelMr: "फुलपाखरे" },
    { id: "fish", labelEn: "Fish", labelMr: "मासे" },
    { id: "cat", labelEn: "Cats", labelMr: "मांजरी" }
  ];
})();
