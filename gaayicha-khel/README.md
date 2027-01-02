# गायीचा खेळ (Gaayicha Khel)

Traditional Marathi-style seed-sowing and collection game for **2–6 players**, styled on Graph Paper and built with zero runtime dependencies. Works 100% offline as an installable PWA.

## Setup
- **Players:** 2 to 6 (customizable names or defaults `Player 1` … `Player 6`).
- **Boxes:** 5 boxes per player (`1–5`).
- **Pieces:** 5 pieces per box at start (25 pieces per player; total = `players × 25`).

## Rules
1. **Select & Pick Up:** The active (non-eliminated) player picks any non-empty box on their own side and picks up ALL pieces in it.
2. **Relay Sowing:** Distribute 1 piece at a time clockwise through successive boxes across all players, wrapping around as needed. When the last piece lands, if the **next box** clockwise is NOT empty, pick up ALL pieces from that box and continue sowing again! Repeat until the next box IS empty. Never stop or capture mid-drop at 3.
3. **Three-Piece Collection (गाय नियम):** After all relay sowing ends (next box is empty), check ALL boxes of ALL players. Any box containing **EXACTLY 3** pieces is emptied and awarded to **that box's owner** (applies to both active player and opponents).
4. **Empty-Box Collection:** When sowing ends and the **next box is empty**, inspect the box immediately **after that empty box**. If it contains pieces, the **active player** collects ALL of them and their turn ends. If it is also empty, 0 pieces are collected and the turn ends.
5. **Elimination, Retired Boxes & Last Survivor:** If all 5 boxes of any player become empty, that player is **eliminated (Out)**: they are not allowed in future turns AND their boxes are skipped and no longer used in sowing.
   - **2 Players:** if either player is eliminated, the other player collects ALL remaining pieces and the game ends.
   - **3–6 Players:** remaining players continue; when only 1 active player remains, that player collects ALL remaining pieces and the game ends. Highest captured score wins (ties supported).

## Solo vs Computer
- Choose **Solo vs Computer** in Setup (or toggle any player between **Human** and **CPU**) to play against 1–5 Computer opponents with **Easy** or **Smart** AI difficulty.

## Animation Speed
- Defaults to **Slow (Clear)** so every pickup, seed drop, relay chain, three-piece capture, and empty-box collection is easy to follow. Players can also switch to **Normal**, **Fast**, or **Reduce / Instant Animations** in Setup, or tap the board during a move to jump to the end of the animation.

## Modes
- **Normal Mode** — Standard rules and full visual flow.
- **Relaxed Mode** — Identical rules with no countdown or time pressure.

## Architecture
- `js/config.js` — Constants, themes, modes, and storage keys.
- `js/game-logic.js` — Pure deterministic game engine (`window.GaayichaKhelLogic` + CommonJS compatible for unit tests).
- `js/storage.js` — Safe `localStorage` save/resume and preferences (uses `window.GPG.storage`).
- `js/audio.js` — Procedural Web Audio SFX (100% offline, toggleable).
- `js/app.js` — Responsive circular/polygonal board renderer, non-blocking event replay animations, keyboard/touch controls, and modals.
