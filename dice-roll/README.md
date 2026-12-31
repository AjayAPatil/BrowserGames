# Dice Roll — Graph Paper Games

A relaxing, zero-dependency 3D dice rolling game built in the classic Graph Paper style. Works 100% offline as a standalone installable PWA on desktop and mobile.

## Features

- **Realistic 3D CSS Dice:** Smooth multi-axis tumbling animations settling onto authentic 1–6 dot (pip) patterns.
- **1 to 6 Dice:** Roll independently animated dice with automatic Total, Highest, and Lowest summaries.
- **4 Game Modes:**
  - **Single Roll** — Roll on demand with full results breakdown.
  - **Continuous Roll** — Auto-roll every 1s, 2s, or 5s with Start/Stop controls and roll counter.
  - **Target Number** — Pick a target (1–6) and track hits and misses.
  - **Relax Mode** — Calm, unlimited rolling with no scores or timers.
- **Customisation & Presets:** 6 presets (*Classic White*, *Black Dice*, *Red Dice*, *Blue Dice*, *Green Dice*, *Golden Dice*), custom dice & dot colours, 5 background themes, animation speed, sound, and optional mobile vibration.
- **History & Statistics:** Persisted in `localStorage` — last 20 rolls, total rolls, 1–6 frequency chart, most frequent number, and Reset Statistics control.
- **Accessibility & Offline:** Full keyboard support (`Space`/`Enter`, `1`–`6`, `M`, `Esc`), `prefers-reduced-motion` support, responsive mobile portrait & landscape layout, and dedicated offline service worker (`gpg-dice-roll-`).

## Files

```text
dice-roll/
├── index.html
├── style.css
├── manifest.webmanifest
├── service-worker.js
├── README.md
├── icons/
│   ├── icon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── maskable-512.png
│   └── apple-touch-icon-180.png
└── js/
    ├── config.js
    ├── storage.js
    ├── audio.js
    ├── dice-engine.js
    └── app.js
```
