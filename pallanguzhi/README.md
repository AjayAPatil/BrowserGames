# Pallanguzhi (पल्लांगुळी / பல்லாங்குழி)

Traditional South Indian two-player seed-sowing board game from the Mancala family, built for **Graph Paper Games** with zero runtime dependencies and full offline PWA support.

> **Important:** Pallanguzhi is a completely separate traditional game from *Gaayicha Khel* and does **not** use Gaayicha Khel's 5-box / 5-seed / 3-piece rules.

## Selected Regional Variant

**Classic Tamil Nadu Pallanguzhi (7 pits × 6 seeds = 84 seeds)** with configurable regional options:

- **Board:** 2 rows × 7 pits per player (14 pits total). Player 1 sits on the bottom row (pits `0–6`, left to right); Player 2 sits on the top row (pits `7–13`, right to left).
- **Direction:** Fixed counter-clockwise circular loop (`0 → 1 → … → 6 → 7 → … → 13 → 0`).
- **Relay Sowing:** After dropping the last seed of a hand, inspect the **next pit** immediately after the last pit sown. If it contains seeds, scoop them all up and keep sowing from the pit after it. Repeat until the next pit is empty.
- **Gap Capture (`checkCapture`):** When sowing stops because the next pit is empty, inspect the pit **immediately following that empty pit**. If it contains seeds, capture all of them into the active player's store. If that pit is also empty, no capture occurs.
- **Pasu (பசு / Cow) Rule (`applyPasuRule`, optional — ON by default):** Whenever a pit reaches **exactly 4 seeds** during sowing, those 4 seeds are immediately collected as a *Pasu*.
  - Regional owner option (`pasuOwner`):
    - **`row_owner` (default):** Awarded to the owner of the pit's row (classic Tamil Nadu rule).
    - **`active_player`:** Awarded to the active player who dropped the seed.
- **Round End & Progression (`roundVariant`, configurable):**
  - When the active player has no seeds on their side (or all pits are empty), the round ends and any remaining seeds in each row are swept to that row's owner.
  - **`multi_round` (default — Traditional Refill):** Each player refills their row left-to-right from their own captured store (`6` seeds per pit). Unfilled pits are marked **burnt/blocked** and skipped in the next round. If a player cannot fill even 1 pit, the game ends and the player with more captured seeds wins (equal = tie). Reopening burnt pits occurs naturally when a player regains enough seeds for a new round.
  - **`single_round` (Quick Game option):** Game ends immediately after the first round sweep.

## Modes

- **Traditional Mode:** Standard 14 pits, 6 seeds per pit, relay sowing, gap capture, Pasu rule (toggleable).
- **Relaxed Mode:** Identical rules with zero timers or time pressure.
- **Practice Mode:** Highlights legal moves, previews relay & capture outcomes on hover/focus, explains each step, and offers an optional local Computer opponent (Easy / Normal).

## Controls

- **Mouse / Touch:** Click or tap any highlighted non-empty pit on the active player's row.
- **Keyboard:** `ArrowLeft` / `ArrowRight` to navigate pits, `Enter` / `Space` to sow, `R` Rules, `M` Mute/Unmute, `Esc` close dialog.

## Files

- `js/config.js` — Defaults, board/rule presets, and rules documentation.
- `js/game-logic.js` — Pure, deterministic, UMD-exported game engine (zero DOM / timer coupling).
- `js/ai.js` — Local computer opponent using deterministic move simulation.
- `js/storage.js` — Safe save/resume & settings persistence via `window.GPG.storage` / `localStorage`.
- `js/audio.js` — Procedural Web Audio wood-clack & chime SFX.
- `js/app.js` — Graph Paper + carved wooden board UI, seed visuals, step-by-step animation player, modals.

## Known Limitations

- Traditional Pallanguzhi varies across Tamil Nadu, Kerala (*Pallankuzhi*), Andhra Pradesh (*Vamana Guntalu*), and Karnataka (*Ali Guli Mane*). Only the classic Tamil Nadu gap-capture + optional Pasu + multi-round refill rules are implemented here.
- Very unusual custom configurations could theoretically create long relay cycles; a deterministic safety guard (`maxRelaySteps = 500`) stops any runaway loop while preserving strict seed conservation.
- Opponent AI is a lightweight local 1–2 ply heuristic suited for Practice / casual play rather than deep minimax search.
