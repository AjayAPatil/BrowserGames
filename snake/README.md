# Graph Paper Snake

A modern, standalone, offline-ready **Graph Paper Snake** built with pure HTML5, CSS3, Vanilla JavaScript, HTML5 Canvas, and LocalStorage — zero frameworks, zero backend, and zero runtime dependencies.

- **URL:** `./snake/index.html`
- **PWA:** Installable standalone web app with offline service worker (`gpg-snake-v3.0.0`).
- **Platform:** Windows Desktop, Android Mobile, Tablet, modern browsers, and GitHub Pages.

## Game Modes

| Mode | Rules | Power-ups |
|---|---|---|
| **Classic** | Walls & self-collision. Pure competitive scoring. | Off (fair records) |
| **Endless** | Wrap through edges to the opposite side. Self-collision enabled. Gradual speed-up. | On |
| **Time Challenge** | 60-second fixed timer. Maximize points before time expires. | Off (fair records) |
| **Obstacle Challenge** | Fair, BFS-verified graph-paper obstacle blocks that escalate each wave. | On |
| **Survival** | Speed increases progressively over time & food eaten. Tracks best survival duration. | On |

## Difficulty Levels

| Difficulty | Base Step Delay | Obstacle Complexity | Combo Window |
|---|---|---|---|
| **Easy** | 210 ms (~4.8 cells/s) | Sparse (4–14 blocks) | 5.5 s |
| **Normal** | 150 ms (~6.7 cells/s) | Medium (6–20 blocks) | 4.5 s |
| **Hard** | 112 ms (~9.1 cells/s) | Challenging (10–26 blocks) | 4.0 s |
| **Expert** | 84 ms (~12.2 cells/s) | Dense (12–32 blocks) | 3.5 s |

## Food, Power-ups & Combos

- **Normal Food (Apple):** `+10` points, `+1` length.
- **Bonus Food (Amber Square):** `+25` points, disappears after 9s.
- **Golden Food (Gold Diamond):** `+50` points, disappears after 7s.
- **Special Power-ups** (Endless, Obstacle, Survival — toggleable in Settings):
  - **Slow Motion (`◷`):** Reduces speed by ~35% for 7s.
  - **Score Multiplier (`2×`):** Doubles all points for 8s.
  - **Shield (`S`):** Absorbs 1 collision (wall redirects safely, obstacle shatters, self grants brief grace).
  - **Bonus Growth (`+3`):** Instant `+3` length and `+20` points.
- **Combo System:** Collect foods rapidly to build multipliers: `2×` (3+ streak), `3×` (5+), `4×` (8+).

## Controls

### Desktop
- **Steer:** Arrow Keys or `W A S D` (optional mouse steering in Settings)
- **Boost:** Press/hold the **same direction key** the snake is moving (e.g., hold `←` while moving left), hold `Shift`, or hold left mouse button on the board
- **Pause / Resume:** `Space`, `P`, or click on the board
- **Restart (Game Over):** `Enter` or `Space`
- **Pause / Menu:** `Escape`
- **Mute Toggle:** `M`

### Mobile / Tablet
- **Swipe Controls** (default) or **On-screen D-Pad Buttons** or **Both** (configurable in Settings)
- **Pause:** Tap the playfield or Pause button
- **Boost:** Long-press on the playfield (or press/hold the same direction D-pad button)
- Supports both portrait and landscape orientations with safe-area insets.

## Accessibility & Persistence

- **Reduced Motion** (in-game toggle + honors `prefers-reduced-motion`).
- **High Contrast** theme toggle.
- Full keyboard navigation, visible focus rings, and modal focus trapping via `shared/accessibility.js`.
- **Versioned LocalStorage (`gpg-snake-v2-data`):** Non-destructively migrates legacy `snake-v9-best` and `snake-v9-settings`, tracks per-mode best scores, survival record, lifetime stats, 10 persistent achievements, and an in-progress **Continue Game** session snapshot.
- Gracefully handles corrupted JSON and disabled browser storage via in-memory fallback.

## Project Structure

```
snake/
├── index.html             # Main game page (preserves existing URL)
├── manifest.webmanifest   # Standalone PWA manifest
├── service-worker.js      # Subpath-safe offline caching (v3.0.0)
├── css/
│   └── snake.css          # Graph-paper theme, menu, modals, responsive layout
├── js/
│   ├── storage.js         # Versioned persistence, v9 migration, session validation
│   ├── audio.js           # Gesture-gated Web Audio API sound effects
│   ├── achievements.js    # 10 persistent award-once achievements
│   ├── game-modes.js      # 5 modes, 4 difficulties, BFS-verified obstacles
│   ├── powerups.js        # Power-up types, timers, multipliers
│   ├── food.js            # Normal/Bonus/Golden/Power-up food spawning & timers
│   ├── snake.js           # Snake entity, turn queue, wrap/collision/shield redirect
│   ├── renderer.js        # Offscreen grid cache, smooth interpolated snake, particles
│   ├── input.js           # Unified keyboard, swipe, D-pad, mouse steer
│   └── game.js            # Fixed-timestep loop, state machine, UI controller
├── icons/                 # PWA icons
└── README.md              # Documentation
```

## Notes for GitHub Pages

All paths are strictly relative (`./css/`, `./js/`, `../shared/`, `./icons/`), requiring no build step or server configuration. Works directly from `/BrowserGames/snake/index.html` and offline after first visit.
