# Solitaire (Relaxing Easy Mode)

A calm, forgiving, zero-dependency **Solitaire** game built with pure HTML5, CSS3, and Vanilla JavaScript.

- **URL:** `./solitaire/index.html`
- **PWA:** Standalone installable web app with offline service worker (`gpg-solitaire-v2.0.0`)
- **Platforms:** Windows Desktop, Android, iOS Safari, Tablets, and GitHub Pages

## Features

- **Relaxing Easy Mode:** Standard 52-card Solitaire designed for stress-free casual play.
- **Draw 1 with Unlimited Passes:** Always draw 1 card at a time from the stock pile and recycle as many times as needed with zero penalties.
- **Forgiving Rules:**
  - Move **any valid card or sequence** into an empty tableau column.
  - Move cards **back from foundation to tableau** anytime with no penalty.
  - Optional positive-only friendly scoring.
- **Helpful Controls:**
  - **New Game** — Start a fresh playable deal immediately.
  - **Undo** — Unlimited undo (including undoing recovery shuffles).
  - **Hint** — Highlights an easy available move.
  - **Auto Move** — Automatically moves eligible cards up to foundations (or suggests/makes an easy move).
  - **Auto Complete** — Finishes the game smoothly once all tableau cards are face-up.
  - **Restart** — Restart the current deal from the beginning.
- **Never Get Stuck:** Built-in move analyzer detects when no useful moves remain and offers a gentle **Shuffle Help** recovery option without a frustrating Game Over screen.
- **Smart Highlights:** Subtle highlights show selectable cards with moves ready and valid destination columns/foundations when dragging or tapping.
- **Offline & Mobile Ready:** Smooth mouse, touch, drag-and-drop, and responsive layout across desktop, tablet, and Android mobile.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `N` | Start a New Game |
| `U` | Undo last move |
| `H` | Show a Hint |
| `A` | Auto Move eligible cards |
| `Space` | Draw 1 card from stock / recycle waste |
| `R` | Restart current deal |
| `P` | Pause / Resume |
| `M` | Mute / Unmute sound |
| `Escape` | Close open dialog / cancel selection |

## Structure

```text
solitaire/
├── index.html            # Game layout, modals, PWA install & SW registration
├── style.css             # Theme, card styling, highlights & responsive rules
├── script.js             # Renderer, drag/tap/keyboard controller, stats & settings
├── js/
│   └── engine.js         # Pure DOM-free Easy Mode rules, undo, hints, auto-move & recovery
├── manifest.webmanifest  # Standalone PWA manifest
├── service-worker.js     # Subpath-safe offline caching (gpg-solitaire-v2.0.0)
├── icons/                # SVG & PNG app icons (192, 512, maskable, Apple touch)
└── README.md             # This documentation
```
