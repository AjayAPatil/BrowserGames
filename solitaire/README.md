# Graph Paper Solitaire

A polished, zero-dependency **Classic Klondike Solitaire** game built with pure HTML5, CSS3, and Vanilla JavaScript for the **Graph Paper Games** collection.

- **URL:** `./solitaire/index.html`
- **PWA:** Standalone installable web app with offline service worker (`gpg-solitaire-v1.0.0`)
- **Platforms:** Windows Desktop, Android, iOS Safari, Tablets, and GitHub Pages

## Features

- **Classic 52-card Klondike Solitaire** with authentic rules (alternating-color descending tableau stacks, King-only empty columns, suit-ascending foundations `A → K`, sequence moves, auto-reveal of face-down cards).
- **Draw 1 & Draw 3 modes** with waste recycling in exact order and Fisher-Yates shuffling.
- **Smooth Controls:** Drag & drop (mouse + touch), tap-to-select & tap-to-move, double-click/double-tap auto-foundation, optional single-tap auto-foundation setting, and keyboard shortcuts.
- **Full Utility Suite:** Multi-level deep-snapshot Undo, smart Hint highlighting (never auto-executes), Auto Complete when all cards are uncovered, Pause/Resume veil, Timer, Score tracking (with anti-duplicate point protection), and local Statistics (Overall, Draw 1, Draw 3).
- **Graph Paper + Green Table Theme:** Crisp CSS-rendered playing cards with notebook-patterned backs, flip/settle animations, optional Web Audio sound effects (`shared/audio-manager.js`), fullscreen support (`shared/fullscreen.js`), and accessible modals (`shared/accessibility.js`).

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `N` | Open New Game dialog |
| `U` | Undo last move |
| `H` | Show a hint |
| `Space` | Draw card(s) from stock / recycle waste |
| `P` | Pause / Resume |
| `R` | Restart current deal |
| `M` | Mute / Unmute sound |
| `Escape` | Close open dialog / cancel selection |

## Scoring

- Tableau to Foundation: **+10**
- Waste to Foundation: **+10**
- Waste to Tableau: **+5**
- Reveal face-down tableau card: **+5**
- Foundation to Tableau: **-15** (minimum 0)
- Stock draw / recycle: **0**

Unique rewarded card IDs are tracked inside undo snapshots so repeating or undoing moves never farms duplicate points.

## Structure

```text
solitaire/
├── index.html            # Game layout, modals, PWA install & SW registration
├── style.css             # Graph-paper theme, card styling & responsive rules
├── script.js             # Renderer, drag/tap/keyboard controller, stats & settings
├── js/
│   └── engine.js         # Pure DOM-free Klondike rules, undo, hint & auto-complete
├── manifest.webmanifest  # Standalone PWA manifest
├── service-worker.js     # Subpath-safe offline caching (gpg-solitaire-v1.0.0)
├── icons/                # SVG & PNG app icons (192, 512, maskable, Apple touch)
└── README.md             # This documentation
```

## Offline & PWA

All asset paths are relative (`./` and `../shared/`), compatible with both `/` and GitHub Pages subpaths like `/BrowserGames/`.
