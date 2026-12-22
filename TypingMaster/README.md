# Typing Master — Learn. Practice. Type Like a Pro.

An interactive, offline-ready **Laptop Keyboard Learning and Typing Practice Application** built with pure HTML5, CSS3, and Vanilla JavaScript (ES6+). Designed for children, beginners, students, and anyone improving typing speed, accuracy, and Windows keyboard shortcut skills.

---

## Features & Modules

1. **Dashboard** — Live stats (total practice time, WPM, accuracy, lessons completed, stars, achievement level, daily goal progress) and quick navigation to all 8 modules.
2. **Learn Keyboard Layout** — Realistic 16-unit proportional virtual laptop keyboard (`Esc`, `F1–F12`, `PrtSc*`, `Ins*`, `Del`, number row, `A–Z`, punctuation, `Tab`, `Caps Lock`, `Shift L/R`, `Ctrl L/R`, `Fn*`, `Win`, `Alt L/R`, `Spacebar`, `Enter`, `Backspace`, `Home`, `End`, `PgUp`, `PgDn`, and arrow keys). Click any key or press it physically to view its name, finger guide, English explanation, optional **Marathi (मराठी)** explanation, and interactive demo.
3. **Alphabet Practice (A–Z)** — Target highlighting, upper & lowercase display, phonics pronunciation, custom letter picker, row presets, streak tracking, and 26-letter mastery map.
4. **Number Practice (0–9)** — Single-digit practice, number sequences, Shift-symbol practice (`! @ # $ % ^ & * ( )`), and a clear visual comparison explaining **Number Row vs. Numeric Keypad (Numpad)**.
5. **Special Keys Learning** — Hands-on interactive playgrounds for `Enter`, `Spacebar`, `Backspace`, `Delete`, `Shift`, `Caps Lock`, `Tab`, `Ctrl`, `Alt`, `Esc`, `Arrow keys`, `Windows key`, and `F1–F12`.
6. **Typing Practice** — Three difficulty levels (**Beginner**, **Intermediate**, **Advanced**) including random drills, simple words, sentences, capitals, punctuation, paragraphs, mixed characters, special symbols, and 30s/60s timed challenges.
   - `WPM = (Correct characters / 5) / Time in minutes`
   - `Accuracy = (Correct characters / Total typed characters) × 100`
   - Live display of WPM, Accuracy, Correct, Errors, Time, Remaining characters, and Errors Per Minute (EPM).
   - Detailed result card with star rating and personal best detection.
7. **Find the Key Challenge** — Timed identification game with Beginner, Intermediate, and Advanced modes, optional target highlight toggle, streak bonuses, and persistent high scores.
8. **Keyboard Shortcuts** — Visual guide & explanations for `Ctrl+C`, `Ctrl+V`, `Ctrl+X`, `Ctrl+Z`, `Ctrl+A`, `Ctrl+S`, `Ctrl+P`, `Alt+Tab`, `Win+D`, and `Win+E`. Includes a safe interactive text sandbox and honest simulations for OS-level shortcuts that browsers cannot trigger directly.
9. **My Progress** — Persistent `localStorage` tracking, levels 1–10, 12 unlockable achievement badges, daily practice goal selector, alphabet & number mastery maps, recent test history table, and reset-progress confirmation dialog.

---

## Laptop Layout & Browser Limitations

- Keys marked with **`*`** (`Fn`, `PrtSc`, `Ins`) are optional or vary across laptop brands (HP, Dell, Lenovo, Acer, Asus).
- Browsers cannot detect the hardware-level **`Fn`** key press or execute operating-system shortcuts (`Alt+Tab`, `Win+D`, `Win+E`). Those are clearly documented and demonstrated via safe interactive simulations.

---

## Offline, Audio & Mobile Support

- **Zero external dependencies**: No frameworks, CDNs, backend, database, or API calls.
- **Audio & Voice**: Synthesized feedback tones via the **Web Audio API** and pronunciation via the **SpeechSynthesis API** (English + Marathi fallback), with independent On/Off toggles in the top bar.
- **Themes**: Light and Dark Graph Paper themes saved in `localStorage`.
- **Responsive**: Sidebar navigation on desktop, slide-over drawer + bottom quick-nav bar on mobile/tablet, touch-clickable virtual keyboard, and soft-keyboard input support on Android devices.

---

## Folder Structure

```text
TypingMaster/
├── index.html
├── css/
│   ├── style.css
│   ├── keyboard.css
│   └── responsive.css
├── js/
│   ├── app.js
│   ├── keyboard.js
│   ├── lessons.js
│   ├── typing.js
│   ├── challenges.js
│   ├── shortcuts.js
│   ├── progress.js
│   └── audio.js
├── assets/
│   ├── sounds/README.txt
│   └── images/logo.svg
└── README.md
```

---

## Running Locally & Hosting on GitHub Pages

### Local
Simply open `TypingMaster/index.html` directly in any modern browser (Chrome, Edge, Firefox, Safari) or serve the repository root using any static server.

### GitHub Pages
1. Commit and push the `BrowserGames/` repository (including `TypingMaster/` and the updated root `index.html`) to GitHub.
2. In your GitHub repository go to **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Visit `https://<username>.github.io/<repo-name>/TypingMaster/index.html` (or launch it from the main hub card).

---

## Testing Checklist

- [x] All virtual laptop keyboard keys render with accurate alignment (`Esc`, `F1–F12`, `0–9`, `A–Z`, control & navigation keys).
- [x] Physical `keydown` / `keyup` detection highlights virtual keys and tracks `Shift`, `Caps Lock`, `Ctrl`, `Alt`.
- [x] Alphabet Practice (`A–Z`) detects input, shows progress, and supports custom selection.
- [x] Number Practice (`0–9`) supports single digits, sequences, Shift symbols, and numpad comparison.
- [x] All 13 Special Keys interactive demonstrations work.
- [x] Typing Practice WPM and accuracy formulas compute accurately and display result screen.
- [x] Find the Key Challenge runs countdown timer, tracks scores/streaks, and persists high scores.
- [x] All 10 Keyboard Shortcuts lessons work with safe sandbox & OS-shortcut simulation notices.
- [x] Progress, badges, settings, and high scores persist across reloads via `localStorage` (and survive corrupted storage).
- [x] Responsive layout & touch interaction work on Android mobile portrait/landscape with zero horizontal overflow.
- [x] Zero JS console errors, zero 404s, and all existing BrowserGames hub links remain intact.
