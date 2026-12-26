# Connect Four

A relaxing, beginner-friendly 7×6 Connect Four board game with **100 campaign levels**, a local JavaScript AI (**Easy**, **Normal**, **Smart**), and **Two Players** pass-and-play mode.

## Features

- **100-Level Campaign Mode:** Gradual 10-band progression from *Very Easy* (Levels 1–10) through *Smart* (Levels 91–100) with progress bar, completed/current/unlocked/locked states, replay support, and local persistence.
- **Play Against Computer:** Choose **Easy**, **Normal**, or **Smart** local AI powered by heuristic evaluation, fork detection, central-column preference, and alpha-beta minimax with node/time guards so the UI stays responsive.
- **Two Players Mode:** Same-device turn-based play (Player 1 Red vs. Player 2 Yellow).
- **Smooth Disc Animations:** Gravity-eased drop animations with subtle bounce, locked input during animation, glowing 4-in-a-row win highlight, and gentle Web Audio effects.
- **Desktop, Mobile & Offline PWA:** Fullscreen support, safe-area & viewport sync, keyboard controls (`←`/`→`/`1–7`/`Enter`/`Space`/`R`/`M`/`F`), and isolated offline caching (`gpg-connect-four-`).

## Files

- `index.html` — Game UI, 100-level selector, and accessible modals.
- `css/style.css` — Graph-paper theme, deep-blue Connect Four board, responsive layout (including mobile landscape).
- `js/engine.js` — Pure 6×7 rules engine, 4-direction win detection, and draw detection.
- `js/levels.js` — Config-driven 100-level progression & standalone difficulty presets.
- `js/ai.js` — Local JS AI with alpha-beta minimax and board heuristics.
- `js/storage.js` — Safe LocalStorage persistence using `window.GPG.storage`.
- `js/audio.js` — Gentle Web Audio SFX using `window.GPG.audio`.
- `js/app.js` — Screen routing, animations, input handling, confetti, and PWA wiring.
- `manifest.webmanifest` / `service-worker.js` / `icons/` — Standalone installable PWA assets.
