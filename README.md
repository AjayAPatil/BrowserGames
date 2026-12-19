# BrowserGames

Zero-dependency browser games you can play directly in the browser on Windows and mobile—no builds, installs, or external libraries required.

**Play online:** https://ajayapatil.github.io/BrowserGames/

## Games

### Graph Paper Snake (`v1`–`v9`)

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
