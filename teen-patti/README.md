# Teen Patti (तीन पत्ती)

Classic Indian 3-card poker game built in the **Graph Paper Games** style. Uses a standard 52-card deck (no jokers) and **virtual chips only** — no backend, no external dependencies, 100% offline PWA.

## Game Modes
- **Play Against Computer:** 1 human + 2–5 AI opponents (3–6 total players) across 3 difficulty levels (`Easy`, `Medium`, `Hard`) and 5 personalities (`Aggressive`, `Conservative`, `Balanced`, `Bluffer`, `Unpredictable`).
- **Local Multiplayer:** Pass-and-play for 2–6 players on the same device with a privacy screen between turns.
- **Practice Mode:** Learn Teen Patti with live hand-ranking explanations, strategic action hints, and automatic virtual chip refills.

## Default Rules
- **Deck & Dealing:** Standard 52-card deck, unbiased Fisher-Yates shuffle, 3 cards per player, clockwise dealing.
- **Hand Rankings (Strongest → Weakest):** Trail (Three of a Kind), Pure Sequence, Sequence (Run), Color (Flush), Pair, High Card.
- **A-2-3 Sequence Rule (configurable):** Defaults to classic Indian Teen Patti: `A-K-Q > A-2-3 > K-Q-J > … > 4-3-2`. Also supports `A-2-3 Highest` and `A-2-3 Lowest`.
- **Blind & Seen Betting:** Blind pays `1×` stake (`2×` raise); Seen pays `2×` stake (`4×` raise). Configurable max consecutive blinds (`4` by default) and max bet limit (`64×` boot).
- **Sideshow:** Available with 3+ active players when both requester and previous active player are Seen. Target may accept or decline (configurable). On exact tie, requester packs.
- **Show:** Available with 2 active players left. By default, a Seen player cannot force Show against a Blind player (configurable house rule available). On exact tie, requester loses.
- **All-in & Side Pots:** Enabled by default so short stacks can compete safely for matched pot tiers.

## Controls
- **Touch / Mouse:** Large action buttons (`See Cards`, `Blind`, `Chaal`, `Raise 2×`, `Sideshow`, `Show`, `Pack`) and tap cards to peek/highlight.
- **Keyboard Shortcuts:** `V` See, `B` Blind, `C` Chaal, `R` Raise, `S` Sideshow, `W` Show, `P` Pack, `H` Rules.

## Architecture
- `js/config.js` — Constants, suits, ranks, hand categories, AI personalities & rule presets.
- `js/rules.js` — Independent, reusable deck, Fisher-Yates shuffle, hand evaluation, tie-breaking, and betting math.
- `js/game-engine.js` — Centralized state machine, validation, side pots, turn flow, sideshow/showdown, and sanitized public views.
- `js/ai.js` — Strategic AI engine (zero cheating) & Practice Mode hint generator.
- `js/storage.js` — LocalStorage persistence for settings, statistics & round history.
- `js/audio.js` — Procedural Web Audio SFX (disabled by default).
- `js/app.js` — DOM controller, 3D card flips, chip animations, modals & responsive layout.
