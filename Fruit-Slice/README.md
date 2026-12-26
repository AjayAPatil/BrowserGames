# Fruit Slice

A relaxing, endless, stress-free arcade fruit slicing game built with HTML5 Canvas 2D, Pointer Events, and procedural Web Audio. Zero external dependencies — works offline and as an installable PWA on desktop and Android mobile.

## Features

- **12 Illustrated Fruits + Special Golden Fruit:** Apple, Banana, Orange, Watermelon, Pineapple, Strawberry, Grapes, Mango, Coconut, Kiwi, Lemon, Peach, and the rare Golden Fruit (+50 points).
- **Smooth Slicing Physics:** Unified Pointer Events for mouse click-and-drag and continuous mobile touch swipes, with accurate segment-to-circle collision detection and tapered swipe trail.
- **Natural Split Animations & Juice Splash:** Sliced fruits split along the swipe angle into two rotating halves with fruit cross-sections and lightweight juice splash particles.
- **Combo System:** Slice 2 or more fruits in a single continuous swipe for `COMBO x2`, `COMBO x3`, etc. and bonus points.
- **Relaxing Endless Mode:** No countdown timer, no lives, no punishment for missed fruits, and no harsh game-over screen. Pause anytime to resume, restart, end your session gently, or return to the Main Menu.
- **Local Audio & Optional Music:** Gentle Web Audio slicing effects, combo chimes, golden fruit sparkle, and optional relaxing ambient chords. Unlocked only after user interaction.
- **Desktop, Mobile & PWA Ready:** Supports portrait and landscape without forced rotation, safe-area insets, dynamic viewport height (`--gpg-vh`), full-screen mode, keyboard shortcuts (`Esc`/`P` pause, `M` sound, `F` fullscreen, `R` restart), persistent best score in `localStorage`, and full offline support via its own service worker.

## Scoring

| Fruit | Points |
| --- | ---: |
| Apple, Banana, Orange, Kiwi, Lemon | 10 |
| Strawberry, Grapes, Mango, Peach | 15 |
| Watermelon, Pineapple, Coconut | 20 |
| Special Golden Fruit | 50 |
| Multi-fruit swipe combo | +5 bonus per extra fruit |

## Controls

- **Desktop:** Click and drag the mouse to slice fruits. Press `Esc` or `P` to pause/resume, `M` to toggle sound, `F` for fullscreen, and `R` to restart from Pause/Summary.
- **Mobile:** Swipe continuously with your finger to slice fruits. No scrolling or pull-to-refresh during gameplay.

## Project Structure

```text
Fruit-Slice/
├── index.html
├── manifest.webmanifest
├── service-worker.js
├── README.md
├── css/
│   └── style.css
├── js/
│   ├── storage.js
│   ├── audio.js
│   ├── fruit.js
│   ├── effects.js
│   ├── controls.js
│   └── game.js
├── icons/
│   ├── icon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── maskable-512.png
│   └── apple-touch-icon-180.png
└── assets/
    ├── images/
    └── sounds/
```
