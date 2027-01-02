# BrowserGames / Graph Paper Games

Zero-dependency graph-paper browser games you can play directly in the browser on Windows and mobile—no backend APIs, databases, builds, or external runtime libraries required.

**Play online:** https://ajayapatil.github.io/BrowserGames/

## Games

| Game | Folder | Category | Platforms | Live Link |
| --- | --- | --- | --- | --- |
| **Snake** (`v9`) | `./snake/` | Arcade | Desktop • Mobile • Offline PWA | [Play Snake](https://ajayapatil.github.io/BrowserGames/snake/) |
| **Kids Academy** | `./kids-academy/` | Educational | Tablet • Mobile • Desktop • Offline PWA | [Play Kids Academy](https://ajayapatil.github.io/BrowserGames/kids-academy/) |
| **Memory Match** | `./memory-match/` | Puzzle | Desktop • Mobile • Offline PWA | [Play Memory Match](https://ajayapatil.github.io/BrowserGames/memory-match/) |
| **Paper Plane Adventure** | `./paper-plane-adventure/` | Arcade | Desktop • Mobile • Offline PWA | [Play Paper Plane Adventure](https://ajayapatil.github.io/BrowserGames/paper-plane-adventure/) |
| **Dots & Boxes** | `./dots-and-boxes/` | Strategy | Desktop • Mobile • Offline PWA | [Play Dots & Boxes](https://ajayapatil.github.io/BrowserGames/dots-and-boxes/) |
| **Vehicle Parking** | `./vehicle-parking/` | Driving | Desktop • Mobile Landscape • Offline PWA | [Play Vehicle Parking](https://ajayapatil.github.io/BrowserGames/vehicle-parking/) |
| **Tractor Trolley Parking** | `./Tractor-Trolley-Parking/` | Driving | Desktop • Mobile Landscape • Offline PWA | [Play Tractor Trolley Parking](https://ajayapatil.github.io/BrowserGames/Tractor-Trolley-Parking/) |
| **Graph Paper Solitaire** | `./solitaire/` | Puzzle | Desktop • Android • iOS • Offline PWA | [Play Solitaire](https://ajayapatil.github.io/BrowserGames/solitaire/) |
| **Racing** | `./Racing/` | Driving | Desktop • Android Mobile • Offline PWA | [Play Racing](https://ajayapatil.github.io/BrowserGames/Racing/) |
| **Fruit Slice** | `./Fruit-Slice/` | Arcade | Desktop • Android Mobile • Offline PWA | [Play Fruit Slice](https://ajayapatil.github.io/BrowserGames/Fruit-Slice/) |
| **Connect Four** | `./connect-four/` | Strategy | Desktop • Android Mobile • Offline PWA | [Play Connect Four](https://ajayapatil.github.io/BrowserGames/connect-four/) |
| **Jigsaw Puzzle** | `./JigsawPuzzle/` | Puzzle | Desktop • Android Mobile • Offline PWA | [Play Jigsaw Puzzle](https://ajayapatil.github.io/BrowserGames/JigsawPuzzle/) |
| **Connect Pipe** | `./connect-pipe/` | Puzzle | Desktop • Android Mobile • Offline PWA | [Play Connect Pipe](https://ajayapatil.github.io/BrowserGames/connect-pipe/) |
| **JCB Tractor Transport** | `./jcb-tractor-transport/` | Driving | Desktop • Mobile • Offline PWA | [Play JCB Tractor Transport](https://ajayapatil.github.io/BrowserGames/jcb-tractor-transport/) |
| **Music Chair** | `./music-chair/` | Party | Desktop • Android Mobile • Offline PWA | [Play Music Chair](https://ajayapatil.github.io/BrowserGames/music-chair/) |
| **Dice Roll** | `./dice-roll/` | Casual | Desktop • Android Mobile • Offline PWA | [Play Dice Roll](https://ajayapatil.github.io/BrowserGames/dice-roll/) |
| **Mendikot** | `./mendikot/` | Strategy | Desktop • Android Mobile • Offline PWA | [Play Mendikot](https://ajayapatil.github.io/BrowserGames/mendikot/) |
| **Teen Patti** | `./teen-patti/` | Strategy | Desktop • Android Mobile • Offline PWA | [Play Teen Patti](https://ajayapatil.github.io/BrowserGames/teen-patti/) |
| **Pyramid Solitaire** | `./pyramid-solitaire/` | Puzzle | Desktop • Mobile • Offline PWA | [Play Pyramid Solitaire](https://ajayapatil.github.io/BrowserGames/pyramid-solitaire/) |
| **गायीचा खेळ (Gaayicha Khel)** | `./gaayicha-khel/` | Strategy | Desktop • Mobile • Offline PWA | [Play Gaayicha Khel](https://ajayapatil.github.io/BrowserGames/gaayicha-khel/) |
| **Pallanguzhi (पल्लांगुळी)** | `./pallanguzhi/` | Strategy | Desktop • Mobile • Offline PWA | [Play Pallanguzhi](https://ajayapatil.github.io/BrowserGames/pallanguzhi/) |
| **चौका बारा (Chowka Bara)** | `./chowka-bara/` | Strategy | Desktop • Mobile • Offline PWA | [Play Chowka Bara](https://ajayapatil.github.io/BrowserGames/chowka-bara/) |

### Homepage Features
- Search games by name, skill, or controls.
- Filter by category (`All`, `Arcade`, `Puzzle`, `Strategy`, `Educational`, `Driving`, `Party`, `Casual`).
- Responsive notebook-styled game cards displaying descriptions, platform compatibility, controls, and clear Play buttons.
- **Recently Played** strip persisted safely in `localStorage`.

## Repository Structure

```text
BrowserGames/
├── index.html                  # Central hub / archive page
├── manifest.webmanifest        # Root Hub PWA manifest
├── service-worker.js           # Root Hub service worker (subpath-safe)
├── icons/                      # Hub app icons (SVG, 192, 512, maskable, Apple touch)
├── shared/                     # Optional zero-dependency shared utilities
│   ├── common.css              # Focus rings, sr-only, safe-area vars, reduced-motion helpers
│   ├── common.js               # window.GPG helpers, SW registration, recent games tracker
│   ├── storage-manager.js      # Safe LocalStorage with JSON validation & memory fallback
│   ├── audio-manager.js        # Gesture-gated Web Audio manager & overlap throttling
│   ├── fullscreen.js           # Cross-browser fullscreen helper with fallback state
│   ├── orientation.js          # Orientation detection & safe optional lock
│   └── accessibility.js        # Modal focus trapping, roving tabindex, live announcer
├── snake/                      # Graph Paper Snake (v9)
├── kids-academy/               # Bilingual (English & मराठी) educational notebook game
├── memory-match/               # Memory card matching game
├── paper-plane-adventure/      # Side-scrolling paper plane arcade game
├── dots-and-boxes/             # Pen-and-paper strategy game (PvP & AI)
├── vehicle-parking/            # 30-level precision parking simulator (landscape)
├── Tractor-Trolley-Parking/    # 12-level articulated tractor-trolley parking game
├── solitaire/                  # Classic Klondike Solitaire (Draw 1 & Draw 3)
├── Racing/                     # 50-level 3D-style racing game with 12 vehicles & tilt/touch controls
├── Fruit-Slice/                # Relaxing endless arcade fruit slicing game with golden fruit & combos
├── connect-four/               # 7×6 Connect Four with 100-level campaign, local AI & 2-player mode
├── JigsawPuzzle/               # Relaxing Jigsaw Puzzle (50 offline images, uploads, AI adapter, 7 difficulties)
├── connect-pipe/               # 50-level plumbing puzzle game (home, factory, farm, animal farm)
├── jcb-tractor-transport/      # 50-level JCB digging, articulated tractor, traffic & convoy sim
├── music-chair/                # Offline party Music Chair using local device audio files
├── dice-roll/                  # Relaxing 3D dice roller with 1–6 dice, modes, themes & stats
├── mendikot/                   # Traditional 4-player Indian card game (AI, pass-and-play & practice)
├── teen-patti/                 # Classic Indian 3-card poker (AI, pass-and-play 2–6P & practice)
├── pyramid-solitaire/          # 50-level Pyramid Solitaire (Endless & Relaxed modes, hints, undo)
├── gaayicha-khel/              # Traditional Marathi seed-sowing game (2–6 players, गाय नियम)
├── pallanguzhi/                # Traditional South Indian 14-pit Mancala game (84 seeds, Pasu rule)
├── chowka-bara/                # Traditional Indian 5×5 board game (4 cowrie shells, Marathi/Hindi/English)
├── tests/                      # Dev-only Playwright tests & static test server
│   ├── serve.js                # Serves "/" and "/BrowserGames/" subpath
│   └── browser-games.spec.js   # Desktop, mobile, corruption, gameplay & offline specs
├── docs/
│   ├── BUG_FIX_REPORT.md       # Confirmed bugs, root causes, severities, and fixes
│   └── IMPROVEMENTS.md         # Shared infra, homepage, perf, A11y, and next steps
├── .github/workflows/ci.yml    # GitHub Actions syntax + Playwright CI workflow
├── package.json                # Dev-only Playwright dependency (zero runtime deps)
└── playwright.config.js        # Desktop, mobile portrait, and mobile landscape projects
```

## Game Highlights

- **Graph Paper Snake (`./snake/`):** Full-screen responsive DPR-scaled grid, top menu bar, settings popup, speed (`1–10`), optional auto speed up (per-run without overwriting your saved starting speed), mouse/keyboard/swipe/D-pad steering, tap to pause, hold to boost, smart BFS-validated obstacles, fullscreen button, and persistent best score.
- **Kids Academy (`./kids-academy/`):** Bilingual **English & Marathi (मराठी)** learning notebook for ages 4–5 covering Apple Garden, Alphabet Adventure (A–Z), Marathi Letters (स्वर & व्यंजन), Number Explorer (1–20 & 21–100), Counting Garden, **Memory Match** (Easy 4 / Medium 8 / Advanced 12 card-flip game for English A–Z, Marathi अ–ज्ञ, and Numbers 0–20 with anti-overlap `en-IN`/`mr-IN` speech synthesis fallback), mastery-gated Stages 1–5, finger tracing with stroke guides, local `.wav` SFX + offline `speechSynthesis` fallback, and parent-gated reset.
- **Racing (`./Racing/`):** 12 unique vehicles across 50 progressively challenging levels with slopes, highways, mountains, weather, and 360° loops. Includes desktop keyboard (`Arrows`/`WASD` + `Space`), multi-touch virtual steering wheel, Left/Right touch steering buttons, and optional calibrated tilt steering with dead zone & smoothing.
  - **Tilt sensor limitations & fallback:** Some mobile browsers/WebViews require `HTTPS` and explicit `DeviceOrientationEvent.requestPermission()` approval; others (such as Android Chrome) omit `requestPermission()` and may silently block or emit no sensor readings depending on OS/site privacy settings. If tilt is unsupported, denied, insecure, or emits no readings within ~1.8s, Racing automatically enables **touch steering buttons** with a non-blocking banner and manual **Retry Permission** button so gameplay continues without restarting.
  - **Bottom control viewport handling:** Racing syncs `--app-height` with `window.visualViewport.height` (with `100dvh` and `100vh` fallbacks), respects `env(safe-area-inset-bottom)`, stacks the speedometer cleanly above the pedals on narrow screens, and recalculates layout on resize, orientation change, and mobile browser bar transitions.
- **Memory Match (`./memory-match/`):** Multiple board sizes and illustrated themes (Shapes & Hindu Gods), monotonic timer, move/star scoring, pause-safe mismatch delay, full keyboard card traversal, and persistent best records.
- **Paper Plane Adventure (`./paper-plane-adventure/`):** Dodge pencils, erasers, rulers, barriers, paper balls, and falling books while collecting stars and power-ups (`Shield`, `Slow-Mo`, `Magnet`, `Double`) across Endless and Challenge modes.
- **Dots & Boxes (`./dots-and-boxes/`):** 2-player local or vs. AI (bounded alpha-beta + Zobrist TT) across `3×3`, `4×4`, `5×5`, `6×6`, and `8×8` boards with click/tap/drag and keyboard edge controls.
- **Vehicle Parking (`./vehicle-parking/`):** 30 levels across 5 environments with multiple vehicles, enforced reverse-in bays, Career / Time Trial / Precision modes, multi-touch steering/pedals, fullscreen + landscape guidance, and SAT collision detection.
- **Tractor Trolley Parking (`./Tractor-Trolley-Parking/`):** 12 progressive farmyard levels (Standard, Long, and X-Long trolleys) featuring a fixed-timestep (120 Hz) single-hitch articulated kinematic bicycle model, exact hitch-preserving SAT collision detection, jackknife warnings/failure/recovery, strict 6-condition parking validation with reverse-entry enforcement, live steering & hitch angle HUD, reverse trajectory guide, smooth auto-zoom camera, procedural Web Audio tractor SFX, multi-touch controls (including Pause/Restart), and mobile portrait-to-landscape rotate overlay.
- **Graph Paper Solitaire (`./solitaire/`):** Classic 52-card Klondike Solitaire on a calm green graph-paper table with Draw 1 & Draw 3 modes, drag-and-drop & tap-to-move, double-click auto-foundation, multi-level Undo, smart Hints, Auto Complete, Pause veil, Score/Timer, Statistics, and optional Web Audio SFX.
- **Fruit Slice (`./Fruit-Slice/`):** Relaxing endless fruit slicing arcade game featuring 12 Canvas-rendered fruits, a Special Golden Fruit (+50 points), smooth swipe trails, split-half animations, juice splash particles, multi-fruit combos, gentle Web Audio SFX + optional ambient chords, no timers or lives, and full desktop/mobile/offline PWA support.
- **Connect Four (`./connect-four/`):** Relaxing 7×6 Connect Four board game with a **100-level campaign** (gradual 10-band progression from *Very Easy* to *Smart*), standalone **Play Against Computer** mode (**Easy**, **Normal**, **Smart** local JS alpha-beta minimax AI), **Two Players** pass-and-play mode, smooth disc drop animations, 4-direction win detection with pulsing highlight, confetti celebrations, gentle Web Audio SFX, and offline PWA support.
- **Jigsaw Puzzle (`./JigsawPuzzle/`):** Relaxing graph-paper Jigsaw Puzzle featuring **50 bundled offline WebP artworks** across 7 categories (Nature, Animals, Vehicles, Flowers, Buildings, Cartoon, Space & Fantasy), **custom image uploads** (JPG/JPEG/PNG/WebP with crop, zoom, rotate & IndexedDB persistence), an **optional AI image-generation adapter** (no hardcoded keys; clear unavailable fallback), **7 difficulty levels** (4, 9, 16, 25, 36, 64, 100 pieces), interlocking Bézier piece shapes, optional Rotate Pieces challenge mode, Undo, Hints, Reference preview, **Relax / Challenge / Daily Puzzle** modes, auto-saved progress, Web Audio SFX with volume control, and offline PWA support.
- **Connect Pipe (`./connect-pipe/`):** Relaxing **50-level plumbing connection puzzle game** across 5 environments (**Home Plumbing**, **Advanced Home**, **Factory Plumbing**, **Farm Irrigation**, **Animal Farm & Advanced Systems**). Includes 23 plumbing components (cold/hot/drain/short/long/adjustable/flex pipes, 90° & 45° elbows, T-joints, cross-joints with **Crossover Bridge Mode**, connectors, reducers, caps, valves, stopcocks, pumps, filters, meters, pressure regulators, splitters, and geysers), pipe cutting, wave-based **START WATER FLOW** simulation with leak & mismatch detection, undo/redo, unlimited hints, and full desktop/mobile/offline PWA support.
- **JCB Tractor Transport (`./jcb-tractor-transport/`):** **50-level articulated tractor & JCB excavator transport simulation** (Level `N` requires `N` full trolley deliveries) across 8 environments (Village, Agri Fields, Construction, Industrial, Highway, Small Town, Hilly, Farm-to-Construction) with Clear Day / Golden Evening / Cloudy Sky variations. Features interactive JCB digging & soil loading, single-hitch articulated tractor-trolley physics with reverse articulation, dynamic bidirectional & cross-street traffic (cars, bikes, buses, trucks, auto-rickshaws, tractors, pedestrians) with live countdown traffic lights and red-signal violation detection, 1–5 route-following NPC convoy tractors, hydraulic tipping unloading, procedural Web Audio SFX, 3 camera modes, mini-map, desktop & mobile touch controls, and offline PWA support.
- **Music Chair (`./music-chair/`):** Offline-ready party **Music Chair** game built with `LocalAudioProvider`, `MusicChairSongSelector`, and `MusicChairController`. Includes one large central Play/Stop button, **Random (5–120s)** and **Fixed Timer** modes with hidden/visible countdown, **up to 10 local device songs** (MP3/WAV/M4A/AAC/OGG/FLAC via File API + Blob URLs, 100% offline), Random/Specific selection with no-repeat, and responsive desktop/Android layouts.
- **Dice Roll (`./dice-roll/`):** Relaxing **3D CSS dice rolling game** with authentic 1–6 dot patterns, **1–6 independently animated dice**, automatic Total/Highest/Lowest breakdown, 4 modes (**Single Roll**, **Continuous Roll** at 1s/2s/5s, **Target Number**, **Relax Mode**), 6 colour presets + custom dice/dot colours & 5 background themes, procedural Web Audio SFX + optional vibration, `localStorage` roll history (last 20) & 1–6 frequency statistics, and offline PWA support.
- **Mendikot (`./mendikot/`):** Traditional **4-player Indian trick-taking card game** (Dehla Pakad) with **Play vs Computer** (fair Easy/Medium/Hard AI using only public play info), **Local Multiplayer** (2–4 players pass-and-play with privacy curtain), and **Practice Mode** (guided hints & explanations). Includes a configurable rules engine (**Cut Hukam**, **Band Hukam**, **Open Hukam**, **No Trump**), multiple winning modes, desktop drag-and-drop & keyboard navigation, mobile two-tap safety, sound/music OFF by default, local match history & stats, and full offline PWA support.
- **Teen Patti (`./teen-patti/`):** Classic Indian **3-card poker game** (तीन पत्ती) with **virtual chips only**, **Play vs Computer** (2–5 strategic AI opponents with 5 personalities and Easy/Medium/Hard difficulty), **Local Multiplayer** (2–6 players pass-and-play with privacy curtain), and **Practice Mode** (hand-ranking explanations & decision hints). Includes configurable A-2-3 sequence rules, blind/seen betting, sideshow, show, side-pot all-in handling, local statistics & round history, sound OFF by default, responsive desktop/mobile layouts, and full offline PWA support.
- **Pyramid Solitaire (`./pyramid-solitaire/`):** Clear the 7-row playing card pyramid (28 cards + 24 stock) by matching accessible pairs summing to **13** (Kings solo). Features **50 solver-verified solvable levels** across Beginner, Easy, Medium, Hard, and Expert tiers, **Endless Mode**, stress-free **Relaxed Mode**, smart hints, unlimited consecutive undo, drag-and-drop & tap controls, 4 table themes, 4 card backs, Classic & Large Print card faces, local stats & progress, procedural Web Audio SFX, and offline PWA support.
- **गायीचा खेळ / Gaayicha Khel (`./gaayicha-khel/`):** Traditional Marathi seed-sowing and collection board game for **2–6 players** (5 boxes × 5 pieces each). Features circular/polygonal board layouts with clockwise sowing arrows, post-sowing **गाय नियम** (three-piece capture for all players), **empty-box collection** (single following box awarded to active player), Normal & Relaxed modes, save/resume via `localStorage`, procedural Web Audio SFX, reduced-animation toggle, bilingual Marathi/English rules modal, and full offline PWA support.
- **Pallanguzhi / पल्लांगुळी (`./pallanguzhi/`):** Traditional South Indian **14-pit (7×6 = 84 seeds)** wooden board Mancala game (classic Tamil Nadu variant, separate from Gaayicha Khel). Features counter-clockwise relay sowing, gap capture (pit after an empty next pit), optional configurable **Pasu (பசு / Cow)** 4-seed rule, multi-round burnt-pit refill progression (or single-round quick play), Traditional / Relaxed / Practice modes (with move previews & optional local Computer opponent), custom board sizes, save/resume, procedural Web Audio SFX, and full offline PWA support.
- **चौका बारा / Chowka Bara (`./chowka-bara/`):** Traditional Indian **5×5 cross-shaped strategy and token-racing board game** (पारंपरिक भारतीय पटाचा खेळ / चौका वंटा / Ashta Chamma). Includes 5 game modes (PvC, 2P PvP, 3P PvPvC, 4P local, CvC demo), Easy/Medium/Hard AI using exact 4-cowrie probabilities, animated four cowrie shell throws (`1→1, 2→2, 3→3, 4→4, 0→8`), extra throws on 4/8/capture, configurable Classic & Custom Rules (entry rules, outer/inner safe squares, capture modes, exact home entry, stacking, capture-before-inner-ring), trilingual UI (English, मराठी, हिन्दी), local statistics, save/resume, procedural Web Audio SFX, and full offline PWA support.

## How PWA & Offline Caching Work

1. Both the **root hub** and **each individual game** have their own `manifest.webmanifest`, bespoke icons, `service-worker.js`, and unique cache prefix (`graph-paper-games-`, `gpg-snake-`, `graph-paper-kids-academy-`, `gpg-memory-match-`, `gpg-paper-plane-`, `gpg-dots-boxes-`, `gpg-vehicle-parking-`, `gpg-tractor-trolley-`, `gpg-solitaire-`, `gpg-racing-`, `gpg-fruit-slice-`, `gpg-connect-four-`, `gpg-jigsaw-puzzle-`, `gpg-connect-pipe-`, `gpg-jcb-transport-`, `gpg-music-chair-`, `gpg-dice-roll-`, `gpg-mendikot-`, `gpg-teen-patti-`, `gpg-pyramid-solitaire-`, `gpg-gaayicha-khel-`, `gpg-pallanguzhi-`, `gpg-chowka-bara-`).
2. **Essential vs. Optional Assets:** Each service worker separates `ESSENTIAL_ASSETS` from `OPTIONAL_ASSETS`. If any essential asset fails to fetch/cache during `install`, installation fails and logs the error loudly instead of silently caching a broken app.
3. **Cache Update Strategy:**
   - **Navigations (`.html`) and code/style/manifest files (`.js`, `.css`, `.webmanifest`):** Network-first with cache fallback when offline, preventing stale HTML/JS mismatches after deployments.
   - **Static media & icons (`.png`, `.svg`, `.wav`):** Cache-first with background network caching on miss.
   - **Quota Safety:** Cache writes catch and log errors cleanly.
   - **Scoped Cleanup:** On `activate`, each worker deletes only older caches matching **its own prefix**.
4. **Offline Fallback:** If a page is requested offline before being cached, the service worker serves a styled HTML offline card with a retry button (HTTP `503`).
5. **Subpath Safety:** All asset paths, manifest URLs, and service worker scopes are relative (`./` and `../shared/`), so everything works under both `/` and `/BrowserGames/` on GitHub Pages.

### Installing as an App
- **Windows (Edge / Chrome):** Open the hub or any game and click **Install App** (or the install icon in the address bar). Right-click the hub taskbar icon for quick shortcuts to all 6 games.
- **Android (Chrome / Edge):** Tap **Install App** or **⋮ → Install app / Add to Home screen**.
- **iPhone / iPad (Safari):** Tap **Share → Add to Home Screen**.

## How to Add a New Game

1. Create a lowercase folder (e.g. `my-game/`) containing `index.html`, `style.css`, `script.js`, `manifest.webmanifest`, `service-worker.js`, and `icons/`.
2. Use **relative paths only** (`./...`, `../index.html`, `../shared/...`) so it works under GitHub Pages subpaths.
3. Give `my-game/service-worker.js` a unique `CACHE_PREFIX` (e.g. `gpg-my-game-`), separate `ESSENTIAL_ASSETS` from `OPTIONAL_ASSETS`, and bump `CACHE_VERSION` on updates.
4. Optionally include `../shared/` utilities with safe `if (window.GPG)` checks so the game stays independently playable.
5. Add `"./my-game/"` to `GAME_SCOPE_PREFIXES` and `"./my-game/icons/icon-192.png"` to `OPTIONAL_ASSETS` in root `service-worker.js`.
6. Add a card + `GAME_INDEX` entry in root `index.html`, a shortcut in root `manifest.webmanifest`, and a test entry in `tests/browser-games.spec.js`.

## Running Locally

You can open `index.html` directly for quick browsing, or run the included zero-dependency static server (required for Service Workers & PWA install testing):

```bash
node tests/serve.js
```

Then open:
- http://127.0.0.1:4173/BrowserGames/index.html (simulates GitHub Pages subpath)
- http://127.0.0.1:4173/index.html

## Running Automated Tests (Dev Only)

Playwright is strictly a **development/CI dependency** and is never loaded by any game at runtime.

```bash
npm install
npx playwright install chromium
npm test
```

Targeted runs:
```bash
npm run test:desktop
npm run test:mobile
npm run test:report
```

- **Targeted regression specs in `tests/browser-games.spec.js`:**
  - Racing: desktop driving/pause/restart, mobile multi-touch controls, tilt sensor permission denied/granted/unsupported fallbacks, calibration & smoothing, short viewport visibility (`360×560`, `740×360`).
  - Kids Academy: Memory Match categories (`English A–Z`, `Marathi अ–ज्ञ`, `Numbers 0–20`), difficulties (`4`/`8`/`12`), ID-based matching, anti-overlap `speechSynthesis.cancel()` check, `en-IN`/`mr-IN` locale selection, Sound OFF suppression, and offline service worker caching.

GitHub Actions (`.github/workflows/ci.yml`) runs JavaScript syntax checks and the Playwright suite automatically on every push and pull request.

## GitHub Pages Deployment

1. Push changes to the default branch (`master` or `main`).
2. In GitHub repository settings, open **Settings → Pages**.
3. Choose **Deploy from a branch**, select your default branch and `/ (root)` folder, and save.
4. Verify all games and shortcuts resolve under `https://<username>.github.io/<repo>/` (case-sensitive Linux hosting).

## Documentation

- [Bug Fix Report](./docs/BUG_FIX_REPORT.md)
- [Improvements Report](./docs/IMPROVEMENTS.md)

## License

Licensed under the [Apache License 2.0](./LICENSE).
