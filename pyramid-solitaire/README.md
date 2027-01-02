# Pyramid Solitaire

Clear the 7-row playing card pyramid (28 cards) by removing accessible pairs whose combined value equals **13**. Kings equal 13 and can be removed on their own.

## Modes
- **Level Mode (50 Levels):** Progressively challenging levels across **Beginner (1–10)**, **Easy (11–20)**, **Medium (21–30)**, **Hard (31–40)**, and **Expert (41–50)**. Every level uses a solver-verified solvable deal with sequential unlocking, 1–3 star ratings, and local progress persistence.
- **Endless Mode:** Fresh shuffled deck each run with configurable stock recycling, optional waste-to-waste pairing, and best score tracking.
- **Relaxed Mode:** Stress-free gameplay with unlimited undo, unlimited hints, unlimited stock recycles, waste-to-waste pairing, reshuffle helper, and no failure screens or penalties.

## Rules & Values
- Standard 52-card deck (no jokers): 28 cards in the 7-row pyramid, 24 cards in the stock pile.
- **Ace = 1**, **2–10 = face value**, **Jack = 11**, **Queen = 12**, **King = 13**.
- A pyramid card is accessible only when both blocking cards directly below it have been removed.
- Pair any two available cards summing to 13 (`A+Q`, `2+J`, `3+10`, `4+9`, `5+8`, `6+7`) or tap an available `King` to remove it.

## Controls & Shortcuts
- **Mouse / Touch:** Tap/click available cards to select & pair; drag-and-drop supported on desktop.
- **Keyboard:** `U` / `Ctrl+Z` Undo · `H` Hint · `Space` / `D` Draw Stock · `R` Restart · `P` Pause · `M` Mute.

## Architecture (`./js/`)
- `deck-manager.js` — Standard 52-card deck, Mulberry32 PRNG, Fisher-Yates shuffle, integrity validation.
- `card-manager.js` — Card metadata, accessibility labels, Classic & Large Print card faces, card backs, themes.
- `move-validator.js` — Pure accessibility, King, pair (=13), stock draw & recycling validation.
- `scoring-engine.js` — Mode-aware scoring, bonuses, hint deductions, and 1–3 star evaluation.
- `undo-manager.js` — Immutable snapshot stack supporting multi-level undo without deck corruption.
- `hint-engine.js` — Smart move prioritization and stock draw/recycle guidance.
- `pyramid-engine.js` — Core game state machine, move analysis, win/stuck detection.
- `level-manager.js` — 50 solver-verified levels across 5 difficulty tiers.
- `game-storage.js` — Safe `localStorage` persistence for settings, stats, progress, and active deal.
- `audio.js` — Procedural Web Audio sound effects (zero external files).
- `game-ui.js` — Responsive desktop/mobile UI controller.

## Testing
- **Engine Unit Tests:** `node tests/pyramid-solitaire.unit.js`
- **Browser E2E / Mobile / Offline Tests:** `npx playwright test tests/pyramid-solitaire.spec.js`
