# BrowserGames

Zero-dependency browser games you can play directly in the browser on Windows and mobile—no builds, installs, or external libraries required.

**Play online:** https://ajayapatil.github.io/BrowserGames/

## Install as an App (Windows & Mobile)

Both the **Graph Paper Games** hub and **each individual game** are subpath-safe Progressive Web Apps (PWAs) with their own `manifest.webmanifest`, `service-worker.js`, and bespoke icons—so you can install the hub or install any game separately.

- **Windows (Microsoft Edge / Google Chrome):** Open the hub or any game and click **Install App** (or the install icon in the address bar). Right-click the hub taskbar icon for quick shortcuts to all 6 games.
- **Android (Chrome / Edge):** Open the hub or any game and tap **Install App** (or menu **⋮ → Install app / Add to Home screen**).
- **iPhone / iPad (Safari):** Open the hub or any game, tap **Share**, then choose **Add to Home Screen**.

### Games
- **Snake** (`./Snake/`)
- **Kids Academy** (`./kids-academy/`)
- **Memory Match** (`./memory-match/`)
- **Paper Plane Adventure** (`./paper-plane-adventure/`)
- **Dots & Boxes** (`./dots-and-boxes/`)
- **Vehicle Parking** (`./vehicle-parking/`)

## Games

### Graph Paper Kids Academy (`./kids-academy/`)

A colorful, mobile-first, offline-ready educational notebook game for children aged 4–5 supporting **English** and **Marathi (मराठी)** with zero frameworks, zero external CDNs, and zero ads.

- **Level 1 — Apple Garden:** Fully playable guided introduction to `A a` / Apple (सफरचंद), audio cues, identifying `A` from `A/B/C`, finger tracing `A`, counting 5 apples (`3`, `5`, `4`), and star/sticker reward.
- **Alphabet Adventure (A–Z):** Uppercase & lowercase letters, custom local SVG illustrations for all 26 letters, English & Marathi words, phonetic sounds, finger tracing with optional stroke arrows, and 3-option matching quiz.
- **Number Explorer (1–20):** Large numerals, English & Marathi Devanagari names (`एक`–`वीस`), interactive tap-to-count objects, finger tracing, number quiz, ascending order game, and missing number sequence game.
- **Counting Garden (1–20):** 8 cute hand-drawn object types (apples, bananas, flowers, stars, balls, butterflies, fish, cats), bilingual questions, interactive tap-to-count chimes, gentle hints, star rewards, and accuracy tracking.
- **Play & Learn (Stages 1–5):** Progressive mastery-gated stages (`A–E / 1–5`, `F–J / 6–10`, `K–O / 11–15`, `P–T / 16–20`, `U–Z / 1–20`) with a Revision Quiz before unlocking the next stage.
- **Progress, Stickers & Parent Settings:** LocalStorage persistence (stars, streaks, stickers, mastery, counting accuracy) with adult math confirmation required to reset progress. No back button to the main Games Archive inside Kids Academy.
- **Offline PWA Support:** Relative-path `manifest.webmanifest`, local PNG icons (`192`, `512`, maskable, Apple touch), local `.wav` sound effects, and versioned `service-worker.js` safe for GitHub Pages subpaths.

#### Optional Local Voice Recordings
Local sound effects are pre-generated in `kids-academy/assets/audio/effects/`. To add custom human-recorded English or Marathi voice clips, place MP3/WAV files in `kids-academy/assets/audio/english/` or `kids-academy/assets/audio/marathi/` (see each folder's `README.txt` for filenames) and list them in `window.GPKA.AUDIO_FILES` inside `kids-academy/js/audio-manager.js`. Without custom voice files, the app gracefully uses offline-capable device `speechSynthesis` (when available) plus Web Audio musical cues with zero 404 console errors.

#### GitHub Pages Deployment
All paths in `kids-academy/` are relative (`./...`), so it works out of the box both locally and under any GitHub Pages repository subpath (e.g., `https://ajayapatil.github.io/BrowserGames/kids-academy/`).
1. Push the repository to GitHub.
2. Open **Settings → Pages** and select your default branch (`main`) and root folder (`/`).
3. Wait for deployment, then open `<your-pages-url>/kids-academy/` on Android Chrome to install it as an offline PWA (**Add to Home screen**).

---

### Graph Paper Snake (`v9`)

Classic Snake styled like an engineering graph-paper notebook with automatic light/dark mode.

#### What's New in `v9`
- **Full-screen responsive grid:** Dynamically fills the viewport on both desktop/Windows and mobile with crisp DPR-scaled graph paper.
- **Top menu bar:** Shows back link to the games archive, game title, live score, best score, speed, active `BOOST` indicator, Pause/Resume button, and Settings button.
- **Settings popup:** Houses Snake Speed (`1`–`10`), Auto Speed Up, Mouse Steer, Auto-Pause on Leave, Sound Effects (Web Audio API synth), optional On-Screen D-Pad, item guide, controls summary, grid dimensions, and Reset Best Score.
- **Unified pause, play & boost controls:**
  - **Windows / Desktop:** Single click on the grid to pause/play, hold left mouse button to boost speed, move cursor outside the grid to auto-pause (and back in to resume), Arrow/WASD or mouse movement to steer, `Space`/`P` to pause, `M` to mute.
  - **Mobile / Touch:** Single tap on the grid to pause/play, long tap to boost speed, swipe anywhere on the grid to steer.
- **Bug fixes & fairness:** Fixes Pause button vs. mouse-leave conflict, scopes mouse steering to the playfield, prevents obstacle blocks from trapping apples via BFS reachability checks, separates `localStorage` keys per version (`snake-v9-best` & `snake-v9-settings`), supports `Enter` on overlays and `ArrowLeft`/`A` on start, and adds directional head eyes + `New Best!` banner.
- **Browser performance:** Offscreen cached grid canvas, capped `devicePixelRatio` (`<= 2`), cached theme colors, `requestAnimationFrame` fixed-timestep loop (stops completely when paused/idle), `Uint8Array` occupancy tracking, and canvas-rendered floating popups.

#### Food & Items
| Item | Effect |
| --- | --- |
| Apple (orange circle) | `+1` size & `+1` point |
| Golden (yellow diamond) | `+1` point, clears all blocks & foods |
| Green (green circle) | Resets snake back to starting size |
| Red (red `-` square) | `-5` size & `-5` points |
| Block (gray `×` square) | Obstacle — avoid colliding |

## Screenshots

<img width="505" height="380" alt="Graph Paper Snake desktop preview" src="https://github.com/user-attachments/assets/abe6af21-1937-4a13-8ab4-382f319a05a0" />

<img width="275" height="395" alt="Graph Paper Snake mobile preview" src="https://github.com/user-attachments/assets/57a3eef3-1069-441b-ba5f-5623d30b952a" />

## Running Locally

Open `index.html` or `Snake/snake-v9.html` directly in any modern browser. No server or dependencies needed.

## License

Licensed under the [Apache License 2.0](./LICENSE).
