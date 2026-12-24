/* ============================================================================
   Graph Paper Kids Academy — Cute Hand-Drawn Style Local SVG Illustrations
   Every letter A–Z, counting object, mascot & sticker rendered offline.
   ============================================================================ */
(function () {
  "use strict";
  window.GPKA = window.GPKA || {};

  function wrap(inner, vb) {
    return `<svg viewBox="${vb || "0 0 120 120"}" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${inner}</svg>`;
  }

  const SVGS = {
    mascot: wrap(`
      <rect x="20" y="20" width="90" height="106" rx="14" fill="#fffdf5" stroke="#243b53" stroke-width="5"/>
      <rect x="20" y="20" width="90" height="18" rx="8" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <g stroke="#dceaf4" stroke-width="2">
        <line x1="25" y1="54" x2="105" y2="54"/><line x1="25" y1="72" x2="105" y2="72"/>
        <line x1="25" y1="90" x2="105" y2="90"/><line x1="25" y1="108" x2="105" y2="108"/>
        <line x1="42" y1="40" x2="42" y2="122"/><line x1="62" y1="40" x2="62" y2="122"/><line x1="82" y1="40" x2="82" y2="122"/>
      </g>
      <circle cx="32" cy="18" r="5" fill="#fff" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="52" cy="18" r="5" fill="#fff" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="72" cy="18" r="5" fill="#fff" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="92" cy="18" r="5" fill="#fff" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="50" cy="68" r="6" fill="#243b53"/><circle cx="80" cy="68" r="6" fill="#243b53"/>
      <circle cx="48" cy="66" r="2" fill="#fff"/><circle cx="78" cy="66" r="2" fill="#fff"/>
      <circle cx="38" cy="80" r="6" fill="#ff9fb0" opacity="0.7"/><circle cx="92" cy="80" r="6" fill="#ff9fb0" opacity="0.7"/>
      <path d="M52 84 Q65 98 78 84" fill="none" stroke="#243b53" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(106,36) rotate(22)">
        <rect x="0" y="0" width="24" height="68" rx="6" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
        <rect x="0" y="0" width="24" height="14" rx="5" fill="#ff85a1" stroke="#243b53" stroke-width="4"/>
        <polygon points="0,68 24,68 12,88" fill="#ffe4b5" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="8,81 16,81 12,88" fill="#243b53"/>
        <line x1="8" y1="14" x2="8" y2="68" stroke="#f0a500" stroke-width="2.5"/>
      </g>
      <text x="132" y="34" font-size="22">⭐</text>
      <text x="4" y="102" font-size="18">✨</text>
    `, "0 0 165 138"),

    home_abc: wrap(`
      <rect x="10" y="42" width="46" height="46" rx="10" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <text x="33" y="75" font-size="30" font-weight="900" fill="#fff" text-anchor="middle" font-family="Trebuchet MS, sans-serif">A</text>
      <rect x="64" y="46" width="46" height="46" rx="10" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <text x="87" y="79" font-size="30" font-weight="900" fill="#0b3d54" text-anchor="middle" font-family="Trebuchet MS, sans-serif">B</text>
      <rect x="37" y="14" width="46" height="46" rx="10" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <text x="60" y="47" font-size="30" font-weight="900" fill="#5c3d00" text-anchor="middle" font-family="Trebuchet MS, sans-serif">C</text>
    `),

    home_123: wrap(`
      <rect x="12" y="44" width="42" height="46" rx="10" fill="#52d1a0" stroke="#243b53" stroke-width="4"/>
      <text x="33" y="77" font-size="29" font-weight="900" fill="#0e4a33" text-anchor="middle" font-family="Trebuchet MS, sans-serif">1</text>
      <rect x="66" y="44" width="42" height="46" rx="10" fill="#9b7ede" stroke="#243b53" stroke-width="4"/>
      <text x="87" y="77" font-size="29" font-weight="900" fill="#fff" text-anchor="middle" font-family="Trebuchet MS, sans-serif">3</text>
      <rect x="39" y="14" width="42" height="46" rx="10" fill="#ff9f43" stroke="#243b53" stroke-width="4"/>
      <text x="60" y="47" font-size="29" font-weight="900" fill="#fff" text-anchor="middle" font-family="Trebuchet MS, sans-serif">2</text>
    `),

    home_count: wrap(`
      <circle cx="38" cy="40" r="18" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <path d="M38 22 Q46 12 52 20" fill="none" stroke="#2b9d72" stroke-width="5" stroke-linecap="round"/>
      <circle cx="80" cy="40" r="18" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <circle cx="38" cy="84" r="18" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <circle cx="80" cy="84" r="18" fill="#52d1a0" stroke="#243b53" stroke-width="4"/>
      <circle cx="32" cy="34" r="4" fill="#fff" opacity="0.6"/>
      <circle cx="74" cy="34" r="4" fill="#fff" opacity="0.6"/>
    `),

    apple: wrap(`
      <path d="M60 32 C60 18 70 12 72 16" stroke="#6d4c41" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M62 24 C74 12 90 14 88 26 C78 30 68 30 62 24Z" fill="#52d1a0" stroke="#243b53" stroke-width="3.5"/>
      <path d="M60 36 C44 26 20 34 20 64 C20 94 42 106 60 100 C78 106 100 94 100 64 C100 34 76 26 60 36Z" fill="#ff5a4a" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="38" cy="54" rx="7" ry="12" transform="rotate(-15 38 54)" fill="#ff9f95" opacity="0.7"/>
      <circle cx="48" cy="68" r="3.5" fill="#243b53"/><circle cx="72" cy="68" r="3.5" fill="#243b53"/>
      <path d="M52 78 Q60 85 68 78" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    ball: wrap(`
      <circle cx="60" cy="60" r="42" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/>
      <path d="M22 44 Q60 66 98 44" fill="none" stroke="#ffd166" stroke-width="11"/>
      <path d="M22 76 Q60 54 98 76" fill="none" stroke="#ff6f59" stroke-width="11"/>
      <circle cx="60" cy="60" r="42" fill="none" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="42" cy="36" rx="10" ry="6" transform="rotate(-28 42 36)" fill="#fff" opacity="0.65"/>
    `),

    cat: wrap(`
      <polygon points="28,48 22,16 52,32" fill="#ff9f43" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="92,48 98,16 68,32" fill="#ff9f43" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="31,42 28,24 44,33" fill="#ffccd5"/>
      <polygon points="89,42 92,24 76,33" fill="#ffccd5"/>
      <ellipse cx="60" cy="68" rx="40" ry="34" fill="#ffb366" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="44" cy="62" r="5" fill="#243b53"/><circle cx="76" cy="62" r="5" fill="#243b53"/>
      <polygon points="60,70 54,76 66,76" fill="#ff6f8e"/>
      <path d="M60 76 Q52 86 44 80 M60 76 Q68 86 76 80" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
      <g stroke="#243b53" stroke-width="3" stroke-linecap="round">
        <line x1="16" y1="68" x2="36" y2="70"/><line x1="16" y1="78" x2="36" y2="76"/>
        <line x1="84" y1="70" x2="104" y2="68"/><line x1="84" y1="76" x2="104" y2="78"/>
      </g>
    `),

    dog: wrap(`
      <ellipse cx="26" cy="64" rx="14" ry="26" transform="rotate(16 26 64)" fill="#8c5a3c" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="94" cy="64" rx="14" ry="26" transform="rotate(-16 94 64)" fill="#8c5a3c" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="60" r="36" fill="#c6956c" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="60" cy="74" rx="20" ry="15" fill="#f3dfc1"/>
      <circle cx="46" cy="54" r="5" fill="#243b53"/><circle cx="74" cy="54" r="5" fill="#243b53"/>
      <ellipse cx="60" cy="68" rx="8" ry="6" fill="#243b53"/>
      <path d="M52 78 Q60 88 68 78" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M56 81 Q60 92 64 81" fill="#ff758f"/>
    `),

    elephant: wrap(`
      <ellipse cx="24" cy="58" rx="18" ry="28" fill="#a2b4c6" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="96" cy="58" rx="18" ry="28" fill="#a2b4c6" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="26" cy="58" rx="10" ry="18" fill="#f5c6d0"/>
      <ellipse cx="94" cy="58" rx="10" ry="18" fill="#f5c6d0"/>
      <circle cx="60" cy="56" r="32" fill="#b4c5d6" stroke="#243b53" stroke-width="4.5"/>
      <path d="M52 68 Q52 98 68 98 Q78 98 76 86 Q68 90 66 68" fill="#b4c5d6" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
      <circle cx="48" cy="52" r="4.5" fill="#243b53"/><circle cx="72" cy="52" r="4.5" fill="#243b53"/>
    `),

    fish: wrap(`
      <polygon points="88,60 112,38 112,82" fill="#ff9f43" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
      <ellipse cx="56" cy="60" rx="38" ry="26" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/>
      <path d="M46 34 Q58 14 72 34" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <circle cx="38" cy="54" r="6" fill="#fff" stroke="#243b53" stroke-width="2.5"/>
      <circle cx="37" cy="54" r="3" fill="#243b53"/>
      <path d="M22 66 Q30 70 36 66" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M58 44 Q64 60 58 76 M70 46 Q76 60 70 74" fill="none" stroke="#2596be" stroke-width="4" stroke-linecap="round"/>
    `),

    grapes: wrap(`
      <path d="M60 28 Q60 14 72 14" stroke="#6d4c41" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="48" cy="24" rx="12" ry="6" transform="rotate(-20 48 24)" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
      <g fill="#9b7ede" stroke="#243b53" stroke-width="3.5">
        <circle cx="42" cy="44" r="13"/><circle cx="60" cy="44" r="13"/><circle cx="78" cy="44" r="13"/>
        <circle cx="49" cy="64" r="13"/><circle cx="71" cy="64" r="13"/>
        <circle cx="60" cy="84" r="13"/>
      </g>
      <g fill="#d0c2f7" opacity="0.65">
        <circle cx="38" cy="40" r="3.5"/><circle cx="56" cy="40" r="3.5"/><circle cx="74" cy="40" r="3.5"/>
        <circle cx="45" cy="60" r="3.5"/><circle cx="67" cy="60" r="3.5"/><circle cx="56" cy="80" r="3.5"/>
      </g>
    `),

    hat: wrap(`
      <path d="M32 72 C32 34 88 34 88 72 Z" fill="#ff85a1" stroke="#243b53" stroke-width="4.5"/>
      <rect x="31" y="60" width="58" height="12" fill="#ffd166" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="60" cy="76" rx="46" ry="14" fill="#ff6f91" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="60" cy="34" r="8" fill="#ffd166" stroke="#243b53" stroke-width="3.5"/>
    `),

    icecream: wrap(`
      <polygon points="36,64 84,64 60,108" fill="#f5c07a" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M46 64 L66 96 M74 64 L54 96" stroke="#d49448" stroke-width="2.5"/>
      <circle cx="44" cy="54" r="20" fill="#ff9fb8" stroke="#243b53" stroke-width="4"/>
      <circle cx="76" cy="54" r="20" fill="#8ee3f5" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="36" r="21" fill="#fff3c4" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="14" r="7" fill="#ff5a5f" stroke="#243b53" stroke-width="3"/>
    `),

    juice: wrap(`
      <line x1="70" y1="14" x2="64" y2="50" stroke="#ff6f59" stroke-width="6" stroke-linecap="round"/>
      <polygon points="32,38 88,38 80,102 40,102" fill="#fff" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="36,52 84,52 78,99 42,99" fill="#ffb142"/>
      <circle cx="88" cy="38" r="14" fill="#ffd166" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="88" cy="38" r="9" fill="#ff9f43"/>
    `),

    kite: wrap(`
      <polygon points="60,14 96,52 60,90 24,52" fill="#ff6f59" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <polygon points="60,14 96,52 60,52" fill="#ffd166"/>
      <polygon points="60,90 24,52 60,52" fill="#4cc9f0"/>
      <line x1="60" y1="14" x2="60" y2="90" stroke="#243b53" stroke-width="3.5"/>
      <line x1="24" y1="52" x2="96" y2="52" stroke="#243b53" stroke-width="3.5"/>
      <path d="M60 90 Q46 102 64 110 Q74 114 60 118" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
      <polygon points="50,98 60,102 52,107" fill="#52d1a0"/>
    `),

    lion: wrap(`
      <circle cx="60" cy="60" r="44" fill="#f5a623" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="60" cy="62" r="28" fill="#ffd97d" stroke="#243b53" stroke-width="4"/>
      <circle cx="48" cy="56" r="4.5" fill="#243b53"/><circle cx="72" cy="56" r="4.5" fill="#243b53"/>
      <polygon points="60,64 53,71 67,71" fill="#8c5a3c"/>
      <path d="M50 76 Q60 85 70 76" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    mango: wrap(`
      <path d="M62 24 Q62 12 72 14" stroke="#6d4c41" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="46" cy="20" rx="13" ry="6" transform="rotate(-18 46 20)" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
      <path d="M58 26 C30 28 24 62 36 86 C48 106 80 104 88 80 C96 54 84 24 58 26Z" fill="#ffc312" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="48" cy="54" rx="7" ry="16" transform="rotate(-12 48 54)" fill="#fff099" opacity="0.75"/>
    `),

    nest: wrap(`
      <ellipse cx="60" cy="74" rx="44" ry="22" fill="#b07d4f" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="44" cy="58" rx="12" ry="16" fill="#bde0fe" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="62" cy="56" rx="12" ry="16" fill="#ffc8dd" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="78" cy="60" rx="11" ry="15" fill="#fff3b0" stroke="#243b53" stroke-width="3.5"/>
      <path d="M18 72 Q60 96 102 72" fill="#8c5a3c" stroke="#243b53" stroke-width="4"/>
      <path d="M28 80 L92 84 M34 88 L86 78" stroke="#633c1e" stroke-width="3" stroke-linecap="round"/>
    `),

    orange: wrap(`
      <path d="M60 28 Q62 16 70 14" stroke="#6d4c41" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="74" cy="22" rx="12" ry="6" transform="rotate(-24 74 22)" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
      <circle cx="60" cy="66" r="38" fill="#ff922b" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="42" cy="48" rx="7" ry="11" transform="rotate(-25 42 48)" fill="#ffd8a8" opacity="0.65"/>
      <circle cx="48" cy="68" r="2.5" fill="#d96b00"/><circle cx="72" cy="76" r="2.5" fill="#d96b00"/><circle cx="66" cy="52" r="2.5" fill="#d96b00"/>
    `),

    parrot: wrap(`
      <path d="M40 94 Q40 28 70 28 Q90 28 88 54 Q88 94 56 104 Z" fill="#52d1a0" stroke="#243b53" stroke-width="4.5"/>
      <path d="M36 42 Q20 42 26 60 Q36 58 40 50Z" fill="#ffd166" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="70" cy="68" rx="16" ry="26" fill="#2b9d72" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="52" cy="44" r="5" fill="#fff" stroke="#243b53" stroke-width="2.5"/><circle cx="50" cy="44" r="2.5" fill="#243b53"/>
      <path d="M40 30 Q50 14 66 24" fill="#ff6f59" stroke="#243b53" stroke-width="3.5"/>
    `),

    queen: wrap(`
      <polygon points="18,86 14,34 42,60 60,22 78,60 106,34 102,86" fill="#ffd166" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="18" y="80" width="84" height="16" rx="6" fill="#ff9f43" stroke="#243b53" stroke-width="4"/>
      <circle cx="14" cy="34" r="7" fill="#ff6f59" stroke="#243b53" stroke-width="3"/>
      <circle cx="60" cy="22" r="8" fill="#4cc9f0" stroke="#243b53" stroke-width="3"/>
      <circle cx="106" cy="34" r="7" fill="#ff6f59" stroke="#243b53" stroke-width="3"/>
      <circle cx="42" cy="88" r="4" fill="#4cc9f0"/><circle cx="60" cy="88" r="4" fill="#ff6f59"/><circle cx="78" cy="88" r="4" fill="#52d1a0"/>
    `),

    rabbit: wrap(`
      <ellipse cx="44" cy="32" rx="10" ry="24" transform="rotate(-8 44 32)" fill="#fff" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="76" cy="32" rx="10" ry="24" transform="rotate(8 76 32)" fill="#fff" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="44" cy="34" rx="5" ry="15" transform="rotate(-8 44 34)" fill="#ffccd5"/>
      <ellipse cx="76" cy="34" rx="5" ry="15" transform="rotate(8 76 34)" fill="#ffccd5"/>
      <circle cx="60" cy="70" r="32" fill="#fff" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="48" cy="64" r="4.5" fill="#243b53"/><circle cx="72" cy="64" r="4.5" fill="#243b53"/>
      <circle cx="60" cy="74" r="4.5" fill="#ff85a1"/>
      <path d="M52 82 Q60 88 68 82" fill="none" stroke="#243b53" stroke-width="3" stroke-linecap="round"/>
    `),

    sun: wrap(`
      <g stroke="#ff9f43" stroke-width="7" stroke-linecap="round">
        <line x1="60" y1="10" x2="60" y2="24"/><line x1="60" y1="96" x2="60" y2="110"/>
        <line x1="10" y1="60" x2="24" y2="60"/><line x1="96" y1="60" x2="110" y2="60"/>
        <line x1="25" y1="25" x2="35" y2="35"/><line x1="85" y1="85" x2="95" y2="95"/>
        <line x1="95" y1="25" x2="85" y2="35"/><line x1="35" y1="85" x2="25" y2="95"/>
      </g>
      <circle cx="60" cy="60" r="28" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="50" cy="56" r="4" fill="#243b53"/><circle cx="70" cy="56" r="4" fill="#243b53"/>
      <path d="M50 68 Q60 76 70 68" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    tree: wrap(`
      <rect x="48" y="68" width="24" height="38" rx="6" fill="#a06d43" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="40" cy="56" r="24" fill="#52d1a0" stroke="#243b53" stroke-width="4"/>
      <circle cx="80" cy="56" r="24" fill="#52d1a0" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="36" r="26" fill="#6ee0b4" stroke="#243b53" stroke-width="4"/>
      <circle cx="48" cy="48" r="5" fill="#ff6f59"/><circle cx="74" cy="44" r="5" fill="#ff6f59"/>
    `),

    umbrella: wrap(`
      <path d="M60 58 L60 96 Q60 108 46 104" fill="none" stroke="#243b53" stroke-width="6" stroke-linecap="round"/>
      <path d="M16 60 C16 20 104 20 104 60 Q92 52 82 60 Q70 52 60 60 Q50 52 38 60 Q28 52 16 60Z" fill="#5f7adb" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M60 22 C44 26 38 44 38 60 Q50 52 60 60 Z" fill="#ffd166" opacity="0.9"/>
      <circle cx="60" cy="18" r="5" fill="#ffd166" stroke="#243b53" stroke-width="3"/>
    `),

    van: wrap(`
      <rect x="14" y="42" width="92" height="46" rx="12" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/>
      <rect x="24" y="50" width="24" height="18" rx="4" fill="#e0f7ff" stroke="#243b53" stroke-width="3"/>
      <rect x="56" y="50" width="24" height="18" rx="4" fill="#e0f7ff" stroke="#243b53" stroke-width="3"/>
      <rect x="86" y="50" width="16" height="18" rx="4" fill="#e0f7ff" stroke="#243b53" stroke-width="3"/>
      <circle cx="36" cy="88" r="13" fill="#243b53"/><circle cx="36" cy="88" r="6" fill="#ffd166"/>
      <circle cx="84" cy="88" r="13" fill="#243b53"/><circle cx="84" cy="88" r="6" fill="#ffd166"/>
    `),

    watermelon: wrap(`
      <path d="M16 48 A44 44 0 0 0 104 48 Z" fill="#26b36e" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M24 48 A36 36 0 0 0 96 48 Z" fill="#fff"/>
      <path d="M28 48 A32 32 0 0 0 92 48 Z" fill="#ff5e6c" stroke="#243b53" stroke-width="3"/>
      <g fill="#243b53">
        <ellipse cx="46" cy="60" rx="3" ry="5"/><ellipse cx="60" cy="68" rx="3" ry="5"/><ellipse cx="74" cy="60" rx="3" ry="5"/>
      </g>
    `),

    xylophone: wrap(`
      <rect x="14" y="28" width="18" height="72" rx="6" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <rect x="38" y="34" width="18" height="60" rx="6" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <rect x="62" y="40" width="18" height="48" rx="6" fill="#52d1a0" stroke="#243b53" stroke-width="4"/>
      <rect x="86" y="46" width="18" height="36" rx="6" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <line x1="10" y1="64" x2="108" y2="64" stroke="#243b53" stroke-width="3" stroke-dasharray="4 4"/>
    `),

    yoyo: wrap(`
      <path d="M60 12 Q78 24 66 38" fill="none" stroke="#243b53" stroke-width="4" stroke-linecap="round"/>
      <circle cx="60" cy="68" r="34" fill="#ff6f59" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="60" cy="68" r="20" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="68" r="7" fill="#fff" stroke="#243b53" stroke-width="3"/>
    `),

    zebra: wrap(`
      <ellipse cx="60" cy="66" rx="34" ry="30" fill="#fff" stroke="#243b53" stroke-width="4.5"/>
      <path d="M36 42 L46 60 M54 36 L60 58 M76 38 L70 58 M28 64 L44 68 M92 64 L76 68" stroke="#243b53" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="60" cy="80" rx="22" ry="14" fill="#576574"/>
      <circle cx="48" cy="58" r="4" fill="#243b53"/><circle cx="72" cy="58" r="4" fill="#243b53"/>
      <polygon points="32,42 26,22 46,34" fill="#fff" stroke="#243b53" stroke-width="4"/>
      <polygon points="88,42 94,22 74,34" fill="#fff" stroke="#243b53" stroke-width="4"/>
    `),

    // Additional counting & sticker illustrations
    banana: wrap(`
      <path d="M84 22 C86 68 58 96 22 86 C20 80 24 72 30 70 C54 74 72 52 72 24 C76 18 82 18 84 22Z" fill="#ffd93d" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M74 22 L82 16" stroke="#6d4c41" stroke-width="5" stroke-linecap="round"/>
      <path d="M22 84 L18 88" stroke="#6d4c41" stroke-width="5" stroke-linecap="round"/>
    `),

    flower: wrap(`
      <g fill="#ff85a1" stroke="#243b53" stroke-width="3.5">
        <circle cx="60" cy="28" r="18"/><circle cx="60" cy="92" r="18"/>
        <circle cx="28" cy="60" r="18"/><circle cx="92" cy="60" r="18"/>
        <circle cx="38" cy="38" r="16"/><circle cx="82" cy="38" r="16"/>
        <circle cx="38" cy="82" r="16"/><circle cx="82" cy="82" r="16"/>
      </g>
      <circle cx="60" cy="60" r="20" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <circle cx="53" cy="57" r="3" fill="#243b53"/><circle cx="67" cy="57" r="3" fill="#243b53"/>
      <path d="M54 66 Q60 72 66 66" fill="none" stroke="#243b53" stroke-width="3" stroke-linecap="round"/>
    `),

    star: wrap(`
      <polygon points="60,12 74,44 108,48 82,70 90,104 60,86 30,104 38,70 12,48 46,44" fill="#ffd166" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="50" cy="58" r="4" fill="#243b53"/><circle cx="70" cy="58" r="4" fill="#243b53"/>
      <path d="M53 68 Q60 74 67 68" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    butterfly: wrap(`
      <ellipse cx="36" cy="44" rx="22" ry="18" transform="rotate(-18 36 44)" fill="#ff85a1" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="84" cy="44" rx="22" ry="18" transform="rotate(18 84 44)" fill="#ff85a1" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="40" cy="76" rx="16" ry="14" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="80" cy="76" rx="16" ry="14" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="60" cy="60" rx="8" ry="26" fill="#243b53"/>
      <path d="M56 36 Q48 20 40 20 M64 36 Q72 20 80 20" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="32" cy="42" r="5" fill="#ffd166"/><circle cx="88" cy="42" r="5" fill="#ffd166"/>
    `),

    pencil: wrap(`
      <g transform="translate(60,60) rotate(35) translate(-16,-44)">
        <rect x="0" y="0" width="32" height="62" rx="6" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
        <rect x="0" y="0" width="32" height="14" rx="5" fill="#ff85a1" stroke="#243b53" stroke-width="4"/>
        <polygon points="0,62 32,62 16,88" fill="#ffe4b5" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
        <polygon points="10,79 22,79 16,88" fill="#243b53"/>
      </g>
    `),

    rocket: wrap(`
      <path d="M60 14 C82 36 82 72 60 88 C38 72 38 36 60 14Z" fill="#fff" stroke="#243b53" stroke-width="4.5"/>
      <path d="M46 34 C54 20 66 20 74 34 Z" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="54" r="11" fill="#4cc9f0" stroke="#243b53" stroke-width="4"/>
      <polygon points="42,68 24,88 44,82" fill="#ff6f59" stroke="#243b53" stroke-width="3.5"/>
      <polygon points="78,68 96,88 76,82" fill="#ff6f59" stroke="#243b53" stroke-width="3.5"/>
      <polygon points="50,86 60,110 70,86" fill="#ffd166" stroke="#243b53" stroke-width="3"/>
    `),

    trophy: wrap(`
      <path d="M32 24 H88 V52 C88 72 74 82 60 82 C46 82 32 72 32 52 Z" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <rect x="52" y="80" width="16" height="16" fill="#f5a623" stroke="#243b53" stroke-width="3.5"/>
      <rect x="38" y="94" width="44" height="12" rx="5" fill="#d9a429" stroke="#243b53" stroke-width="3.5"/>
      <path d="M32 34 H16 C16 54 24 62 34 62 M88 34 H104 C104 54 96 62 86 62" fill="none" stroke="#243b53" stroke-width="4.5" stroke-linecap="round"/>
      <text x="60" y="61" font-size="26" text-anchor="middle">⭐</text>
    `),

    medal: wrap(`
      <polygon points="42,14 60,46 78,14 66,14 60,28 54,14" fill="#ff6f59" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="60" cy="70" r="30" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="60" cy="70" r="20" fill="#ffe89c" stroke="#d9a429" stroke-width="3"/>
      <text x="60" y="80" font-size="28" text-anchor="middle">⭐</text>
    `),

    rainbow: wrap(`
      <path d="M16 86 A44 44 0 0 1 104 86" fill="none" stroke="#ff6f59" stroke-width="11" stroke-linecap="round"/>
      <path d="M27 86 A33 33 0 0 1 93 86" fill="none" stroke="#ffd166" stroke-width="11" stroke-linecap="round"/>
      <path d="M38 86 A22 22 0 0 1 82 86" fill="none" stroke="#52d1a0" stroke-width="11" stroke-linecap="round"/>
      <path d="M49 86 A11 11 0 0 1 71 86" fill="none" stroke="#4cc9f0" stroke-width="10" stroke-linecap="round"/>
    `),

    // ---- Apple Garden & Fruits ----
    apple_green: wrap(`
      <path d="M60 32 C60 18 70 12 72 16" stroke="#6d4c41" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M62 24 C74 12 90 14 88 26 C78 30 68 30 62 24Z" fill="#2b9d72" stroke="#243b53" stroke-width="3.5"/>
      <path d="M60 36 C44 26 20 34 20 64 C20 94 42 106 60 100 C78 106 100 94 100 64 C100 34 76 26 60 36Z" fill="#6ee06f" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="38" cy="54" rx="7" ry="12" transform="rotate(-15 38 54)" fill="#c9f7c9" opacity="0.75"/>
      <circle cx="48" cy="68" r="3.5" fill="#243b53"/><circle cx="72" cy="68" r="3.5" fill="#243b53"/>
      <path d="M52 78 Q60 85 68 78" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    basket: wrap(`
      <path d="M26 54 Q60 10 94 54" fill="none" stroke="#8c5a2b" stroke-width="7" stroke-linecap="round"/>
      <polygon points="16,54 104,54 90,102 30,102" fill="#e6b06b" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <line x1="22" y1="70" x2="98" y2="70" stroke="#8c5a2b" stroke-width="3.5"/>
      <line x1="26" y1="86" x2="94" y2="86" stroke="#8c5a2b" stroke-width="3.5"/>
      <line x1="42" y1="54" x2="46" y2="102" stroke="#8c5a2b" stroke-width="3"/>
      <line x1="60" y1="54" x2="60" y2="102" stroke="#8c5a2b" stroke-width="3"/>
      <line x1="78" y1="54" x2="74" y2="102" stroke="#8c5a2b" stroke-width="3"/>
    `),

    guava: wrap(`
      <path d="M60 28 Q62 16 68 14" stroke="#6d4c41" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="74" cy="22" rx="12" ry="6" transform="rotate(-22 74 22)" fill="#2b9d72" stroke="#243b53" stroke-width="3"/>
      <ellipse cx="60" cy="64" rx="34" ry="36" fill="#7be495" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="44" cy="48" rx="7" ry="12" transform="rotate(-20 44 48)" fill="#d4fce0" opacity="0.7"/>
      <circle cx="60" cy="96" r="5" fill="#4f6d4f"/>
    `),

    papaya: wrap(`
      <path d="M60 16 C40 24 28 52 34 80 C38 98 48 106 60 106 C72 106 82 98 86 80 C92 52 80 24 60 16Z" fill="#ff9f43" stroke="#243b53" stroke-width="4.5"/>
      <path d="M60 26 C46 34 40 56 44 76 C47 90 52 96 60 96 C68 96 73 90 76 76 C80 56 74 34 60 26Z" fill="#ff6f59" stroke="#243b53" stroke-width="2.5"/>
      <g fill="#243b53">
        <circle cx="56" cy="54" r="3.5"/><circle cx="64" cy="56" r="3.5"/>
        <circle cx="55" cy="66" r="3.5"/><circle cx="65" cy="68" r="3.5"/>
        <circle cx="58" cy="78" r="3.5"/><circle cx="63" cy="82" r="3"/>
      </g>
    `),

    // ---- Animals ----
    cow: wrap(`
      <path d="M30 34 Q18 22 26 16" fill="none" stroke="#d9a429" stroke-width="6" stroke-linecap="round"/>
      <path d="M90 34 Q102 22 94 16" fill="none" stroke="#d9a429" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="22" cy="50" rx="13" ry="8" transform="rotate(-18 22 50)" fill="#fff" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="98" cy="50" rx="13" ry="8" transform="rotate(18 98 50)" fill="#fff" stroke="#243b53" stroke-width="4"/>
      <rect x="28" y="30" width="64" height="68" rx="28" fill="#fff" stroke="#243b53" stroke-width="4.5"/>
      <path d="M32 36 Q48 30 50 48 Q42 56 30 50Z" fill="#6b4f3a"/>
      <circle cx="44" cy="58" r="4.5" fill="#243b53"/><circle cx="76" cy="58" r="4.5" fill="#243b53"/>
      <ellipse cx="60" cy="82" rx="24" ry="16" fill="#ffccd5" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="51" cy="81" r="3.5" fill="#243b53"/><circle cx="69" cy="81" r="3.5" fill="#243b53"/>
    `),

    tiger: wrap(`
      <circle cx="30" cy="34" r="13" fill="#ff8c24" stroke="#243b53" stroke-width="4"/>
      <circle cx="90" cy="34" r="13" fill="#ff8c24" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="64" r="38" fill="#ff9f43" stroke="#243b53" stroke-width="4.5"/>
      <g stroke="#243b53" stroke-width="4.5" stroke-linecap="round">
        <line x1="60" y1="28" x2="60" y2="42"/><line x1="48" y1="32" x2="52" y2="42"/><line x1="72" y1="32" x2="68" y2="42"/>
        <line x1="26" y1="62" x2="38" y2="62"/><line x1="82" y1="62" x2="94" y2="62"/>
      </g>
      <ellipse cx="60" cy="76" rx="18" ry="12" fill="#fff5e6"/>
      <circle cx="46" cy="58" r="4.5" fill="#243b53"/><circle cx="74" cy="58" r="4.5" fill="#243b53"/>
      <polygon points="60,66 53,73 67,73" fill="#243b53"/>
      <path d="M52 79 Q60 85 68 79" fill="none" stroke="#243b53" stroke-width="3" stroke-linecap="round"/>
    `),

    monkey: wrap(`
      <circle cx="22" cy="58" r="14" fill="#a57952" stroke="#243b53" stroke-width="4"/>
      <circle cx="98" cy="58" r="14" fill="#a57952" stroke="#243b53" stroke-width="4"/>
      <circle cx="22" cy="58" r="7" fill="#f3d5b5"/>
      <circle cx="98" cy="58" r="7" fill="#f3d5b5"/>
      <circle cx="60" cy="60" r="36" fill="#8c5a3c" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="48" cy="50" r="15" fill="#f3d5b5"/>
      <circle cx="72" cy="50" r="15" fill="#f3d5b5"/>
      <ellipse cx="60" cy="74" rx="26" ry="18" fill="#f3d5b5"/>
      <circle cx="48" cy="52" r="4.5" fill="#243b53"/><circle cx="72" cy="52" r="4.5" fill="#243b53"/>
      <path d="M48 76 Q60 88 72 76" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),

    // ---- Shapes ----
    shape_circle: wrap(`<circle cx="60" cy="60" r="42" fill="#ff6f59" stroke="#243b53" stroke-width="5"/><circle cx="44" cy="44" r="8" fill="#fff" opacity="0.45"/>`),
    shape_square: wrap(`<rect x="20" y="20" width="80" height="80" rx="8" fill="#4cc9f0" stroke="#243b53" stroke-width="5"/><rect x="30" y="30" width="20" height="12" rx="4" fill="#fff" opacity="0.45"/>`),
    shape_triangle: wrap(`<polygon points="60,16 104,98 16,98" fill="#ffd166" stroke="#243b53" stroke-width="5" stroke-linejoin="round"/>`),
    shape_rectangle: wrap(`<rect x="12" y="32" width="96" height="56" rx="8" fill="#52d1a0" stroke="#243b53" stroke-width="5"/><rect x="22" y="42" width="28" height="10" rx="4" fill="#fff" opacity="0.45"/>`),
    shape_star: wrap(`<polygon points="60,12 74,44 108,48 82,70 90,104 60,86 30,104 38,70 12,48 46,44" fill="#ff9f43" stroke="#243b53" stroke-width="5" stroke-linejoin="round"/>`),
    shape_heart: wrap(`<path d="M60 100 C20 72 14 42 32 26 C46 14 58 26 60 36 C62 26 74 14 88 26 C106 42 100 72 60 100Z" fill="#ff85a1" stroke="#243b53" stroke-width="5" stroke-linejoin="round"/>`),

    // ---- Marathi Vocabulary Icons ----
    pineapple: wrap(`
      <polygon points="48,34 60,10 72,34" fill="#2b9d72" stroke="#243b53" stroke-width="3.5" stroke-linejoin="round"/>
      <polygon points="36,38 48,18 54,36" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
      <polygon points="84,38 72,18 66,36" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
      <ellipse cx="60" cy="70" rx="28" ry="34" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <path d="M40 52 L80 86 M36 68 L68 98 M50 42 L82 70 M80 52 L40 86 M70 42 L38 70" stroke="#d9a429" stroke-width="2.5"/>
    `),
    building: wrap(`
      <rect x="26" y="18" width="68" height="88" rx="6" fill="#90e0ef" stroke="#243b53" stroke-width="4.5"/>
      <g fill="#fff" stroke="#243b53" stroke-width="2.5">
        <rect x="36" y="30" width="16" height="14"/><rect x="68" y="30" width="16" height="14"/>
        <rect x="36" y="54" width="16" height="14"/><rect x="68" y="54" width="16" height="14"/>
      </g>
      <rect x="50" y="78" width="20" height="28" fill="#ff9f43" stroke="#243b53" stroke-width="3"/>
    `),
    lemon: wrap(`
      <ellipse cx="60" cy="60" rx="40" ry="30" transform="rotate(-18 60 60)" fill="#fff05a" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="24" cy="72" r="6" fill="#fff05a" stroke="#243b53" stroke-width="3.5"/>
      <circle cx="96" cy="48" r="6" fill="#fff05a" stroke="#243b53" stroke-width="3.5"/>
    `),
    mouse: wrap(`
      <circle cx="38" cy="36" r="14" fill="#b4c5d6" stroke="#243b53" stroke-width="4"/>
      <circle cx="82" cy="36" r="14" fill="#b4c5d6" stroke="#243b53" stroke-width="4"/>
      <circle cx="38" cy="36" r="7" fill="#ffccd5"/><circle cx="82" cy="36" r="7" fill="#ffccd5"/>
      <ellipse cx="60" cy="68" rx="34" ry="26" fill="#cbd5e1" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="48" cy="62" r="4" fill="#243b53"/><circle cx="72" cy="62" r="4" fill="#243b53"/>
      <circle cx="60" cy="74" r="5" fill="#ff85a1"/>
      <path d="M90 82 Q110 86 106 66" fill="none" stroke="#ff85a1" stroke-width="4" stroke-linecap="round"/>
    `),
    sugarcane: wrap(`
      <rect x="44" y="16" width="24" height="90" rx="6" fill="#90e87a" stroke="#243b53" stroke-width="4.5"/>
      <line x1="44" y1="38" x2="68" y2="38" stroke="#2b9d72" stroke-width="4"/>
      <line x1="44" y1="62" x2="68" y2="62" stroke="#2b9d72" stroke-width="4"/>
      <line x1="44" y1="86" x2="68" y2="86" stroke="#2b9d72" stroke-width="4"/>
      <path d="M68 28 Q94 14 96 34 Q82 36 68 34Z" fill="#52d1a0" stroke="#243b53" stroke-width="3"/>
    `),
    one_badge: wrap(`
      <circle cx="60" cy="60" r="44" fill="#4cc9f0" stroke="#243b53" stroke-width="5"/>
      <text x="60" y="76" font-size="52" font-weight="900" fill="#fff" text-anchor="middle" font-family="Noto Sans Devanagari, Nirmala UI, sans-serif">१</text>
    `),
    anvil: wrap(`
      <path d="M18 46 H92 L106 38 L94 60 H74 L84 92 H36 L46 60 H26 Z" fill="#6b7c8c" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
    `),
    lips: wrap(`
      <path d="M16 60 Q38 30 60 48 Q82 30 104 60 Q60 96 16 60Z" fill="#ff6b81" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <path d="M20 60 Q60 66 100 60" fill="none" stroke="#a62235" stroke-width="3"/>
    `),
    medicine: wrap(`
      <rect x="34" y="34" width="52" height="72" rx="12" fill="#e0f7ff" stroke="#243b53" stroke-width="4.5"/>
      <rect x="44" y="18" width="32" height="16" rx="4" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <rect x="42" y="54" width="36" height="32" rx="4" fill="#fff"/>
      <path d="M60 60 V80 M50 70 H70" stroke="#e4572e" stroke-width="6" stroke-linecap="round"/>
    `),
    ring: wrap(`
      <circle cx="60" cy="68" r="28" fill="none" stroke="#ffd166" stroke-width="11"/>
      <circle cx="60" cy="68" r="28" fill="none" stroke="#243b53" stroke-width="3.5"/>
      <polygon points="60,16 74,34 60,44 46,34" fill="#4cc9f0" stroke="#243b53" stroke-width="3.5" stroke-linejoin="round"/>
    `),
    lotus: wrap(`
      <path d="M60 20 C44 42 44 74 60 88 C76 74 76 42 60 20Z" fill="#ff85a1" stroke="#243b53" stroke-width="3.5"/>
      <path d="M60 88 C30 78 18 54 24 38 C42 42 52 60 60 88Z" fill="#ffa6bc" stroke="#243b53" stroke-width="3.5"/>
      <path d="M60 88 C90 78 102 54 96 38 C78 42 68 60 60 88Z" fill="#ffa6bc" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="60" cy="92" rx="42" ry="12" fill="#52d1a0" stroke="#243b53" stroke-width="3.5"/>
    `),
    squirrel: wrap(`
      <path d="M76 86 C108 78 112 36 86 24 C74 36 74 58 70 72" fill="#c68b59" stroke="#243b53" stroke-width="4.5"/>
      <ellipse cx="52" cy="70" rx="26" ry="28" fill="#a57952" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="44" cy="54" r="4" fill="#243b53"/>
      <circle cx="30" cy="64" r="4" fill="#243b53"/>
      <line x1="34" y1="74" x2="64" y2="74" stroke="#f3dfc1" stroke-width="5"/>
    `),
    house: wrap(`
      <polygon points="14,56 60,16 106,56" fill="#ff6f59" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="26" y="56" width="68" height="48" rx="4" fill="#fff3c4" stroke="#243b53" stroke-width="4.5"/>
      <rect x="50" y="72" width="20" height="32" fill="#a57952" stroke="#243b53" stroke-width="3.5"/>
      <rect x="34" y="66" width="12" height="12" fill="#4cc9f0" stroke="#243b53" stroke-width="2.5"/>
      <rect x="74" y="66" width="12" height="12" fill="#4cc9f0" stroke="#243b53" stroke-width="2.5"/>
    `),
    book: wrap(`
      <rect x="20" y="20" width="80" height="82" rx="10" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/>
      <rect x="28" y="20" width="12" height="82" fill="#2596be"/>
      <rect x="48" y="38" width="40" height="22" rx="4" fill="#fff" stroke="#243b53" stroke-width="3"/>
      <line x1="48" y1="74" x2="86" y2="74" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    `),
    spoon: wrap(`
      <ellipse cx="60" cy="36" rx="18" ry="22" fill="#cbd5e1" stroke="#243b53" stroke-width="4.5"/>
      <rect x="54" y="56" width="12" height="50" rx="6" fill="#94a3b8" stroke="#243b53" stroke-width="4"/>
    `),
    ship: wrap(`
      <polygon points="16,74 104,74 88,100 32,100" fill="#ff6f59" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="54" y="24" width="6" height="50" fill="#243b53"/>
      <polygon points="60,26 92,66 60,66" fill="#ffd166" stroke="#243b53" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M12 106 Q36 96 60 106 Q84 116 108 106" fill="none" stroke="#4cc9f0" stroke-width="6" stroke-linecap="round"/>
    `),
    stamp: wrap(`
      <rect x="24" y="76" width="72" height="20" rx="6" fill="#ff6f59" stroke="#243b53" stroke-width="4"/>
      <rect x="44" y="48" width="32" height="28" rx="4" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <circle cx="60" cy="32" r="16" fill="#ff9f43" stroke="#243b53" stroke-width="4"/>
    `),
    box: wrap(`
      <rect x="20" y="34" width="80" height="68" rx="8" fill="#ffb142" stroke="#243b53" stroke-width="4.5"/>
      <rect x="14" y="22" width="92" height="18" rx="5" fill="#ffd166" stroke="#243b53" stroke-width="4"/>
      <rect x="50" y="22" width="20" height="80" fill="#ff6f59" stroke="#243b53" stroke-width="3"/>
    `),
    cloud: wrap(`
      <path d="M32 82 H88 A18 18 0 0 0 90 46 A26 26 0 0 0 42 36 A20 20 0 0 0 32 82Z" fill="#e0f2fe" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <circle cx="50" cy="64" r="3.5" fill="#243b53"/><circle cx="72" cy="64" r="3.5" fill="#243b53"/>
      <path d="M55 72 Q61 77 67 72" fill="none" stroke="#243b53" stroke-width="3" stroke-linecap="round"/>
    `),
    arrow_icon: wrap(`
      <line x1="20" y1="60" x2="88" y2="60" stroke="#243b53" stroke-width="8" stroke-linecap="round"/>
      <polygon points="104,60 76,38 76,82" fill="#ff6f59" stroke="#243b53" stroke-width="4" stroke-linejoin="round"/>
      <polygon points="16,60 32,48 32,72" fill="#ffd166" stroke="#243b53" stroke-width="3"/>
    `),
    drop: wrap(`<path d="M60 16 C34 52 24 68 24 80 A36 36 0 0 0 96 80 C96 68 86 52 60 16Z" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/><circle cx="46" cy="76" r="6" fill="#fff" opacity="0.6"/>`),
    door: wrap(`
      <rect x="28" y="14" width="64" height="94" rx="6" fill="#a57952" stroke="#243b53" stroke-width="4.5"/>
      <rect x="38" y="26" width="44" height="30" rx="4" fill="#c6956c" stroke="#243b53" stroke-width="3"/>
      <rect x="38" y="66" width="44" height="30" rx="4" fill="#c6956c" stroke="#243b53" stroke-width="3"/>
      <circle cx="80" cy="60" r="6" fill="#ffd166" stroke="#243b53" stroke-width="3"/>
    `),
    bow: wrap(`
      <path d="M36 18 Q94 60 36 102" fill="none" stroke="#8c5a2b" stroke-width="7" stroke-linecap="round"/>
      <line x1="36" y1="18" x2="36" y2="102" stroke="#243b53" stroke-width="3.5"/>
      <line x1="22" y1="60" x2="94" y2="60" stroke="#ff6f59" stroke-width="5" stroke-linecap="round"/>
    `),
    tap: wrap(`
      <path d="M26 48 H76 Q92 48 92 64 V74 H74 V64 Q74 62 72 62 H26Z" fill="#cbd5e1" stroke="#243b53" stroke-width="4.5" stroke-linejoin="round"/>
      <rect x="44" y="26" width="14" height="22" fill="#94a3b8" stroke="#243b53" stroke-width="3.5"/>
      <rect x="34" y="20" width="34" height="10" rx="4" fill="#ff6f59" stroke="#243b53" stroke-width="3"/>
      <path d="M83 80 C76 92 74 96 74 100 A9 9 0 0 0 92 100 C92 96 90 92 83 80Z" fill="#4cc9f0" stroke="#243b53" stroke-width="2.5"/>
    `),
    duck: wrap(`
      <ellipse cx="56" cy="76" rx="34" ry="22" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <circle cx="72" cy="40" r="20" fill="#ffd166" stroke="#243b53" stroke-width="4.5"/>
      <polygon points="88,36 108,42 88,48" fill="#ff9f43" stroke="#243b53" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="76" cy="36" r="4" fill="#243b53"/>
    `),
    pumpkin: wrap(`
      <rect x="54" y="16" width="12" height="18" rx="4" fill="#2b9d72" stroke="#243b53" stroke-width="3.5"/>
      <ellipse cx="42" cy="68" rx="22" ry="32" fill="#ff8c24" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="78" cy="68" rx="22" ry="32" fill="#ff8c24" stroke="#243b53" stroke-width="4"/>
      <ellipse cx="60" cy="68" rx="24" ry="34" fill="#ff9f43" stroke="#243b53" stroke-width="4.5"/>
    `),
    laddu: wrap(`
      <circle cx="60" cy="62" r="38" fill="#f5a623" stroke="#243b53" stroke-width="4.5"/>
      <g fill="#ffd166"><circle cx="46" cy="48" r="5"/><circle cx="72" cy="52" r="5"/><circle cx="58" cy="68" r="6"/><circle cx="44" cy="76" r="4"/><circle cx="74" cy="74" r="4"/></g>
    `),
    shell: wrap(`
      <path d="M60 16 C34 36 22 66 34 92 Q60 108 86 92 C98 66 86 36 60 16Z" fill="#ffd6e0" stroke="#243b53" stroke-width="4.5"/>
      <path d="M60 16 V98 M42 42 L56 94 M78 42 L64 94" stroke="#d15674" stroke-width="3"/>
    `),
    hexagon: wrap(`<polygon points="60,14 102,38 102,82 60,106 18,82 18,38" fill="#9b7ede" stroke="#243b53" stroke-width="5" stroke-linejoin="round"/>`),
    baby: wrap(`
      <circle cx="60" cy="62" r="36" fill="#ffe0bd" stroke="#243b53" stroke-width="4.5"/>
      <path d="M52 28 Q62 14 70 28" fill="none" stroke="#243b53" stroke-width="4" stroke-linecap="round"/>
      <circle cx="46" cy="58" r="4.5" fill="#243b53"/><circle cx="74" cy="58" r="4.5" fill="#243b53"/>
      <circle cx="38" cy="68" r="6" fill="#ff9fb0" opacity="0.7"/><circle cx="82" cy="68" r="6" fill="#ff9fb0" opacity="0.7"/>
      <path d="M50 74 Q60 84 70 74" fill="none" stroke="#243b53" stroke-width="3.5" stroke-linecap="round"/>
    `),
    memory_match: wrap(`
      <g transform="rotate(-10 42 64)">
        <rect x="14" y="22" width="52" height="72" rx="11" fill="#4cc9f0" stroke="#243b53" stroke-width="4.5"/>
        <text x="40" y="69" font-size="34" font-weight="900" fill="#ffffff" text-anchor="middle" font-family="Trebuchet MS, sans-serif">?</text>
      </g>
      <g transform="rotate(9 78 58)">
        <rect x="52" y="18" width="54" height="74" rx="11" fill="#fffdf5" stroke="#243b53" stroke-width="4.5"/>
        <text x="79" y="67" font-size="34" font-weight="900" fill="#e4572e" text-anchor="middle" font-family="Trebuchet MS, sans-serif">A</text>
        <circle cx="96" cy="30" r="6" fill="#ffd166" stroke="#243b53" stroke-width="2.5"/>
      </g>
    `)
  };

  window.GPKA.getSVG = function (name) {
    return SVGS[name] || SVGS.star;
  };
})();
