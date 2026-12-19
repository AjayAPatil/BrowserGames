/* ============================================================================
   Graph Paper Memory Match — Local Animated Hindu Gods SVG Illustrations
   Respectful, colorful, hand-drawn notebook style · 100% offline inline SVGs
   Uses lightweight CSS animations (.god-halo, .god-float, .god-spin, .god-sparkle)
   ============================================================================ */

(() => {
  'use strict';

  const SPARKLES =
    '<circle class="god-sparkle" cx="12" cy="14" r="1.8" fill="#ffd43b"/>' +
    '<circle class="god-sparkle god-sparkle-b" cx="52" cy="16" r="1.5" fill="#fff3bf"/>' +
    '<circle class="god-sparkle god-sparkle-c" cx="50" cy="48" r="1.4" fill="#ffd43b"/>';

  window.GPMM_GODS_SVGS = {
    ganesha:
      '<circle class="god-halo" cx="32" cy="30" r="26" fill="#fff0d4" stroke="#ff9f1c" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<ellipse cx="14" cy="32" rx="9" ry="11" fill="#ffad7a" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<ellipse cx="50" cy="32" rx="9" ry="11" fill="#ffad7a" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<path d="M22 20l4-10 6 4 6-4 4 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="31" r="14" fill="#ffb88c" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M28 24h8M30 27h4" stroke="#e4572e" stroke-width="2.2" stroke-linecap="round"/>' +
        '<circle cx="27" cy="30" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="30" r="1.9" fill="#1d2b53"/>' +
        '<path d="M29 34c0 9 2 14 7 15 3 .5 5-2 3.5-4.5-1.2-2-4-.5-3.5-4" fill="#ffb88c" stroke="#1d2b53" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="43" cy="49" r="4.5" fill="#f4b400" stroke="#1d2b53" stroke-width="1.8"/>' +
      '</g>',

    krishna:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#e6f4ff" stroke="#339af0" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<g class="god-sway" style="transform-origin:38px 18px">' +
          '<path d="M36 20c3-9 10-12 13-9s-1 10-10 11" fill="#20c997" stroke="#1d2b53" stroke-width="1.8"/>' +
          '<circle cx="44" cy="14" r="3" fill="#2f80ed" stroke="#ffd43b" stroke-width="1.4"/>' +
        '</g>' +
        '<path d="M20 22l6-8 6 4 6-4 6 8z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13.5" fill="#5fb3f6" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M29 24l3 4 3-4" fill="none" stroke="#fff3bf" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="27" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<path d="M28 38q4 3 8 0" fill="none" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<line x1="12" y1="49" x2="52" y2="43" stroke="#f4b400" stroke-width="4" stroke-linecap="round"/>' +
        '<line x1="12" y1="49" x2="52" y2="43" stroke="#1d2b53" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2 5"/>' +
      '</g>',

    shiva:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#edf2ff" stroke="#5c7cfa" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M11 49V20m-4-6v6a4 4 0 0 0 8 0v-6m-4-4v10" fill="none" stroke="#f4b400" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M19 25c0-9 26-9 26 0" fill="#2b3a55" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<circle cx="32" cy="14" r="6" fill="#2b3a55" stroke="#1d2b53" stroke-width="2"/>' +
        '<path d="M36 10a5 5 0 1 0 4 7 4 4 0 0 1-4-7z" fill="#fff3bf" stroke="#1d2b53" stroke-width="1.4"/>' +
        '<circle cx="32" cy="34" r="13.5" fill="#9bc2e6" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M26 27h12M27 29.5h10" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>' +
        '<ellipse cx="32" cy="28" rx="1.6" ry="2.6" fill="#e4572e"/>' +
        '<circle cx="27" cy="34" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="37" cy="34" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28 40q4 2.5 8 0" fill="none" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M22 49c4-3 16-3 20 0" fill="none" stroke="#7950f2" stroke-width="3.2" stroke-linecap="round"/>' +
      '</g>',

    hanuman:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff1e6" stroke="#ff6b35" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<circle cx="17" cy="32" r="5" fill="#ff8c52" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<circle cx="47" cy="32" r="5" fill="#ff8c52" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<path d="M21 21l5-10 6 4 6-4 5 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13.5" fill="#ff8c52" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M32 23v6" stroke="#e03131" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle cx="27" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<ellipse cx="32" cy="39" rx="7" ry="4.5" fill="#ffc9a8" stroke="#1d2b53" stroke-width="1.8"/>' +
        '<path d="M28 39q4 2.5 8 0" fill="none" stroke="#1d2b53" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M51 50l-5-14" stroke="#d99a00" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="45" cy="33" r="4.8" fill="#ffd43b" stroke="#1d2b53" stroke-width="1.8"/>' +
      '</g>',

    rama:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#e7f5ff" stroke="#228be6" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M48 12c9 14 9 30 0 42" fill="none" stroke="#b56a1d" stroke-width="3" stroke-linecap="round"/>' +
        '<line x1="48" y1="12" x2="48" y2="54" stroke="#1d2b53" stroke-width="1.3"/>' +
        '<path d="M20 22l4-11 8 4 8-4 4 11z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13" fill="#64b5f6" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M29 24l3 5 3-5" fill="none" stroke="#e4572e" stroke-width="2.2" stroke-linecap="round"/>' +
        '<circle cx="27" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<path d="M28 38q4 3 8 0" fill="none" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M18 49h28" stroke="#f59f00" stroke-width="4" stroke-linecap="round"/>' +
      '</g>',

    durga:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff0f3" stroke="#e03131" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M18 24l4-13 5 5 5-7 5 7 5-5 4 13z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="34" r="13.5" fill="#ffd8a8" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<circle cx="32" cy="27" r="2.2" fill="#e03131"/>' +
        '<circle cx="27" cy="33" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="33" r="1.9" fill="#1d2b53"/>' +
        '<path d="M28 40q4 2.5 8 0" fill="none" stroke="#c92a2a" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M14 48c0-6 6-8 10-8h16c4 0 10 2 10 8" fill="#e03131" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
      '</g>',

    lakshmi:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff0f6" stroke="#e64980" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M12 46c4-9 10-10 14-2 4-8 8-8 12 0 4-8 10-7 14 2-6 7-34 7-40 0z" fill="#ff85a1" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<path d="M20 21l4-10 8 4 8-4 4 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="31" r="12.5" fill="#ffe0b2" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<circle cx="32" cy="25" r="2" fill="#e03131"/>' +
        '<circle cx="27.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28.5 36q3.5 2.5 7 0" fill="none" stroke="#c2255c" stroke-width="1.9" stroke-linecap="round"/>' +
        '<circle cx="17" cy="51" r="3.2" fill="#ffd43b" stroke="#1d2b53" stroke-width="1.5"/>' +
        '<circle cx="47" cy="51" r="3.2" fill="#ffd43b" stroke="#1d2b53" stroke-width="1.5"/>' +
      '</g>',

    saraswati:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#f8f9fa" stroke="#74c0fc" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M13 46c4-8 10-9 13-2 4-7 8-7 12 0 3-7 9-6 13 2-6 6-32 6-38 0z" fill="#ffffff" stroke="#339af0" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M21 21l4-9 7 3.5 7-3.5 4 9z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="31" r="12.5" fill="#fff0d9" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<circle cx="32" cy="25" r="1.9" fill="#e4572e"/>' +
        '<circle cx="27.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28.5 36q3.5 2.5 7 0" fill="none" stroke="#1d2b53" stroke-width="1.8" stroke-linecap="round"/>' +
        '<line x1="15" y1="51" x2="49" y2="39" stroke="#d99a00" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="15" cy="51" r="4.2" fill="#f4b400" stroke="#1d2b53" stroke-width="1.6"/>' +
      '</g>',

    vishnu:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#e7f5ff" stroke="#1c7ed6" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-spin" style="transform-origin:51px 18px">' +
        '<circle cx="51" cy="18" r="6" fill="#ffd43b" stroke="#1d2b53" stroke-width="1.8" stroke-dasharray="3 2"/>' +
      '</g>' +
      '<g class="god-float">' +
        '<path d="M23 21l3-12h12l3 12z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="34" r="13.5" fill="#4dabf7" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M29 25l3 5 3-5" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="27" cy="33" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="33" r="1.9" fill="#1d2b53"/>' +
        '<path d="M28 39q4 3 8 0" fill="none" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<ellipse cx="14" cy="46" rx="5.5" ry="4" fill="#ffffff" stroke="#1d2b53" stroke-width="1.8"/>' +
      '</g>',

    brahma:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff9db" stroke="#f08c00" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M18 48c4-7 10-8 14-2 4-6 10-5 14 2-6 6-22 6-28 0z" fill="#ff85a1" stroke="#1d2b53" stroke-width="2"/>' +
        '<path d="M22 20l4-10h12l4 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="31" r="12.5" fill="#ffd8a8" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<path d="M22 36c3 9 17 9 20 0-4 3-16 3-20 0z" fill="#ffffff" stroke="#1d2b53" stroke-width="1.8"/>' +
        '<circle cx="27.5" cy="30" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="30" r="1.8" fill="#1d2b53"/>' +
        '<rect x="44" y="34" width="10" height="12" rx="1.5" fill="#fff3bf" stroke="#1d2b53" stroke-width="1.8"/>' +
      '</g>',

    kartikeya:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#e6fcf5" stroke="#0ca678" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<line x1="50" y1="52" x2="50" y2="18" stroke="#d99a00" stroke-width="3" stroke-linecap="round"/>' +
        '<polygon points="50,8 44,21 56,21" fill="#ffd43b" stroke="#1d2b53" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M20 22l4-10 8 4 8-4 4 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13" fill="#ffd0a1" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M27 26h10" stroke="#e4572e" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="27" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<circle cx="37" cy="32" r="1.9" fill="#1d2b53"/>' +
        '<path d="M28 38q4 3 8 0" fill="none" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="14" cy="45" r="5.5" fill="#12b886" stroke="#1d2b53" stroke-width="1.8"/>' +
      '</g>',

    surya:
      '<g class="god-spin" style="transform-origin:32px 32px">' +
        '<path d="M32 3v7M32 54v7M3 32h7M54 32h7M11.5 11.5l5 5M47.5 47.5l5 5M52.5 11.5l-5 5M16.5 47.5l-5 5" stroke="#ff9f1c" stroke-width="4" stroke-linecap="round"/>' +
      '</g>' +
      '<circle class="god-halo" cx="32" cy="32" r="19" fill="#ffe066" stroke="#f08c00" stroke-width="2.2"/>' +
      '<g class="god-float">' +
        '<path d="M22 21l4-8 6 3 6-3 4 8z" fill="#ff922b" stroke="#1d2b53" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="12.5" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<circle cx="32" cy="27" r="2" fill="#e03131"/>' +
        '<circle cx="27.5" cy="32.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="32.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M27.5 38q4.5 3.5 9 0" fill="none" stroke="#1d2b53" stroke-width="2.1" stroke-linecap="round"/>' +
      '</g>',

    radha:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff0f6" stroke="#f06595" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M18 32c0-13 28-13 28 0v14H18z" fill="#fcc2d7" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<circle cx="32" cy="31" r="12.5" fill="#ffe3c8" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<line x1="32" y1="18" x2="32" y2="23" stroke="#ffd43b" stroke-width="2.2"/>' +
        '<circle cx="32" cy="24" r="2.2" fill="#d6336c"/>' +
        '<circle cx="27.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="30.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28.5 36q3.5 2.5 7 0" fill="none" stroke="#c2255c" stroke-width="1.9" stroke-linecap="round"/>' +
        '<path d="M20 49c4-4 20-4 24 0" fill="none" stroke="#f06595" stroke-width="3.4" stroke-linecap="round"/>' +
      '</g>',

    sita:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff4e6" stroke="#ff922b" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M20 21l4-9 8 3 8-3 4 9z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="32" r="13" fill="#ffe0b8" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<circle cx="32" cy="26" r="2" fill="#e03131"/>' +
        '<circle cx="27.5" cy="31.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="31.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28.5 37q3.5 2.5 7 0" fill="none" stroke="#b53d1a" stroke-width="1.9" stroke-linecap="round"/>' +
        '<path d="M18 48c4-5 24-5 28 0" fill="#ff922b" stroke="#1d2b53" stroke-width="2"/>' +
        '<path d="M48 42c4-5 8-3 6 3-3 3-7 2-6-3z" fill="#40c057" stroke="#1d2b53" stroke-width="1.6"/>' +
      '</g>',

    parvati:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#e6fcf5" stroke="#20c997" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M20 21l4-10 8 4 8-4 4 10z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13" fill="#ffe0c2" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<path d="M28 24q4 3 8 0" fill="none" stroke="#e03131" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="27.5" r="1.8" fill="#e03131"/>' +
        '<circle cx="27.5" cy="32.5" r="1.8" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="32.5" r="1.8" fill="#1d2b53"/>' +
        '<path d="M28.5 38q3.5 2.5 7 0" fill="none" stroke="#1d2b53" stroke-width="1.9" stroke-linecap="round"/>' +
        '<path d="M18 49c4-5 24-5 28 0" fill="#20c997" stroke="#1d2b53" stroke-width="2"/>' +
      '</g>',

    kali:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#f3f0ff" stroke="#7950f2" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M16 32c0-15 32-15 32 0v14H16z" fill="#232946" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<path d="M20 21l4-11 8 5 8-5 4 11z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.1" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="12.5" fill="#4f6d9e" stroke="#1d2b53" stroke-width="2.4"/>' +
        '<circle cx="32" cy="26.5" r="2.2" fill="#e03131"/>' +
        '<circle cx="27.5" cy="32" r="2" fill="#fff3bf"/>' +
        '<circle cx="36.5" cy="32" r="2" fill="#fff3bf"/>' +
        '<circle cx="27.5" cy="32" r="1" fill="#1d2b53"/>' +
        '<circle cx="36.5" cy="32" r="1" fill="#1d2b53"/>' +
        '<path d="M28 38.5h8" stroke="#1d2b53" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="48" cy="46" r="4.5" fill="#fa5252" stroke="#1d2b53" stroke-width="1.6"/>' +
      '</g>',

    jagannath:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff9db" stroke="#e4572e" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M17 20c3-9 27-9 30 0z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2"/>' +
        '<rect x="14" y="20" width="36" height="28" rx="11" fill="#1e2436" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M27 22l5 7 5-7" fill="none" stroke="#ffd43b" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="32" cy="29" r="2" fill="#e03131"/>' +
        '<circle cx="23.5" cy="34" r="6" fill="#ffffff" stroke="#e4572e" stroke-width="1.8"/>' +
        '<circle cx="40.5" cy="34" r="6" fill="#ffffff" stroke="#e4572e" stroke-width="1.8"/>' +
        '<circle cx="23.5" cy="34" r="3" fill="#1d2b53"/>' +
        '<circle cx="40.5" cy="34" r="3" fill="#1d2b53"/>' +
        '<path d="M22 43q10 5 20 0" fill="none" stroke="#e4572e" stroke-width="3" stroke-linecap="round"/>' +
      '</g>',

    vitthal:
      '<circle class="god-halo" cx="32" cy="32" r="26" fill="#fff4e6" stroke="#f59f00" stroke-width="2" stroke-dasharray="4 3"/>' +
      SPARKLES +
      '<g class="god-float">' +
        '<path d="M23 21l3-13h12l3 13z" fill="#ffd43b" stroke="#1d2b53" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<circle cx="32" cy="33" r="13.5" fill="#2c334a" stroke="#1d2b53" stroke-width="2.5"/>' +
        '<path d="M28 24v5a4 4 0 0 0 8 0v-5" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>' +
        '<circle cx="32" cy="27.5" r="1.7" fill="#ffd43b"/>' +
        '<circle cx="27" cy="33.5" r="2" fill="#ffffff"/>' +
        '<circle cx="37" cy="33.5" r="2" fill="#ffffff"/>' +
        '<circle cx="27" cy="33.5" r="1.1" fill="#1d2b53"/>' +
        '<circle cx="37" cy="33.5" r="1.1" fill="#1d2b53"/>' +
        '<path d="M27.5 40q4.5 3 9 0" fill="none" stroke="#ffd43b" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M20 48c4 4 20 4 24 0" fill="none" stroke="#69db7c" stroke-width="3.4" stroke-linecap="round"/>' +
      '</g>',
  };
})();
