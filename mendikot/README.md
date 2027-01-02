# Mendikot (मेंडीकोट) — Graph Paper Games

Traditional 4-player Indian trick-taking card game (**Dehla Pakad / Mendikot**) built with zero external runtime dependencies, complete offline PWA support, and a responsive Graph Paper table layout.

## Features

- **3 Game Modes**
  - **Play vs Computer:** You (South) + AI partner (North) vs two AI opponents (West & East) with **Easy**, **Medium**, and **Hard** difficulty.
  - **Local Multiplayer:** 2–4 human players on the same device with a **pass-and-play privacy curtain** hiding private cards between turns.
  - **Practice Mode:** Guided gameplay with automatic move hints, explanations, and rule reminders (excluded from competitive match stats).
- **Configurable Rules Engine (`js/rules.js`)**
  - **Cut Hukam (Classic Default):** Play starts without trump; the first off-suit card played establishes trump (Hukam).
  - **Band Hukam (Hidden Trump):** Secret face-down trump chosen by the starting player and revealed later when void.
  - **Open Hukam (Fixed Trump):** Trump declared before Trick 1.
  - **Simple Classic (No Trump):** Pure follow-suit trick-taking.
  - **Winning Modes:** Classic (4 tens = instant Mendikot, 3–1 wins, 2–2 tie-breaker on tricks), Strict Mendikot (all 4 tens only), and Points Mode (10 pts per 10 + 1 pt per trick + 20 sweep bonus).
- **Fair Strategic AI (`js/ai.js`)**
  - Strictly receives only its own hand and public play history (`played cards`, `current trick`, `revealed trump`, `inferred voids`). Never reads opponents' hidden hands.
- **Full Accessibility & Mobile Support**
  - Desktop click, drag-and-drop onto the center table, mobile touch two-tap safety, and full keyboard navigation (`Arrows`, `Enter`/`Space`, `S` sort, `H` hint, `Esc`).
  - Fits all 4 players and the full 13-card hand cleanly on desktop, mobile portrait, and mobile landscape with zero page scrolling.
- **Offline & PWA Ready**
  - Sound effects & ambient music are **OFF by default** and procedurally synthesized with Web Audio.
  - Settings, statistics, and match history persist locally via `localStorage` with safe fallback.
  - Subpath-safe service worker (`gpg-mendikot-v1.0.0`) works seamlessly on GitHub Pages.

## Controls

| Input | Action |
| --- | --- |
| Mouse Click | Play a valid card (or drag & drop to center) |
| Touch Tap | 1st tap selects/lifts card; 2nd tap plays it (or drag to center) |
| `←` / `→` + `Enter` / `Space` | Navigate & play hand cards via keyboard |
| `S` | Cycle card sorting (Suit High/Low, Rank High/Low) |
| `H` | Show strategic hint & explanation |
| `Esc` | Close settings, help, or statistics dialogs |
