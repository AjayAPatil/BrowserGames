# Chowka Bara (चौका बारा) — पारंपरिक भारतीय पटाचा खेळ

A traditional Indian 5×5 board game (widely played in Karnataka and Maharashtra, also known as *Chaukabara* / *Ashta Chamma* / *चौका वंटा*) built with pure HTML, CSS, and vanilla JavaScript in the **Graph Paper Games** aesthetic.

## Features
- **Game Modes:** Player vs Computer, Player vs Player (2P), PvP vs Computer (3P), Four Players (4P local multiplayer), and Computer vs Computer (demo).
- **Computer AI:** Easy, Medium, and Hard difficulties using current-board evaluation and exact 4-cowrie throw probabilities (no peeking at future rolls).
- **Four Virtual Cowrie Shells:** Realistic throwing animation, Web Crypto RNG fallback, scoring table (`1→1, 2→2, 3→3, 4→4, 0→8`), and extra throws on 4/8.
- **Configurable Rule Engine:** Choose **Classic Chowka Bara** or customize entry throws, extra throws, outer/inner safe squares, capture rules, exact home entry, stacking, and optional capture-before-inner-ring.
- **Trilingual UI:** English, मराठी (Marathi), and हिन्दी (Hindi).
- **Offline PWA:** Installable standalone app with dedicated service worker (`gpg-chowka-bara-`), local save/resume, statistics, procedural Web Audio SFX, and animation toggle.

## Modules
- `js/config.js` — Player colors, modes, presets, storage keys
- `js/board-data.js` — 5×5 coordinates, safe houses, explicit CCW/CW movement paths
- `js/localization.js` — English / मराठी / हिन्दी strings
- `js/cowrie.js` — Pure 4-shell cowrie simulation
- `js/rules.js` — Configurable rule evaluation & legality checks
- `js/movement.js` — Token movement & capture state transitions
- `js/turn-manager.js` — Turn phase guard & input locking
- `js/ai.js` — Easy / Medium / Hard computer opponents
- `js/storage.js` — Validated `localStorage` save/resume & statistics
- `js/sound.js` — Procedural Web Audio SFX
- `js/board-renderer.js` — Responsive dynamic SVG board renderer
- `js/app.js` — UI wiring, animations, modals, and PWA registration

## Testing
```bash
node tests/chowka-bara.unit.js
npx playwright test tests/chowka-bara.spec.js
```
