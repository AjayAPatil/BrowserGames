# Improvements Report — BrowserGames / Graph Paper Games

All improvements preserve zero runtime dependencies, GitHub Pages subpath compatibility, each game's unique visual identity, and existing player progress.

## 1. Shared Zero-Dependency Infrastructure (`shared/`)

Created 7 reusable, opt-in utility modules exposed via `window.GPG`. Every game includes only what it needs and degrades gracefully when loaded standalone without `../shared/`.

- `shared/common.css` — Safe-area inset CSS variables, `.gpg-sr-only`, visible keyboard focus rings, scrollable sheet helper, and `prefers-reduced-motion` support.
- `shared/common.js` — `isStandalone()`, `isLocalSecureOrigin()`, `registerSW()` with error logging, `escapeHtml()`, `debounce()`, `createCleanupBag()`, and Recently Played tracking (`gpg-recent-games-v1`).
- `shared/storage-manager.js` — Safe `localStorage` wrapper with `try/catch`, JSON validation, plain-object check, safe numeric clamping, versioned non-destructive migration helper, quota-exceeded detection, and in-memory fallback.
- `shared/audio-manager.js` — Centralized sound preference helper, gesture-gated Web Audio unlock, autoplay rejection handling, overlap throttling, and `visibilitychange` suspension.
- `shared/fullscreen.js` — Cross-browser enter/exit/toggle fullscreen (`standard` + `webkit`/`moz`/`ms`), button state sync, error reporting, and graceful unsupported fallback.
- `shared/orientation.js` — Orientation detection (`portrait`/`landscape`), `orientationchange`/`resize`/`matchMedia` subscription, and optional `screen.orientation.lock()` wrapper that never traps users.
- `shared/accessibility.js` — Stacked modal focus trap & restoration, Escape-key closing, roving `tabindex` for `role="radiogroup"` / `role="tablist"`, cancelable live-region announcer, and reactive `prefers-reduced-motion` helper.

## 2. Homepage Improvements (`index.html`)

- Upgraded the central notebook hub with **real-time search** (title, category, skill, controls) and **category filter pills** (`All`, `Arcade`, `Puzzle`, `Strategy`, `Educational`, `Driving`).
- Added **Recently Played** strip persisted safely via `GPG.storage`.
- Upgraded to responsive grid **game cards** displaying category & installability badges, descriptions, platform compatibility, control summaries, and clear **Play** buttons.
- Fixed Snake icon path (`./snake/icons/icon-192.png`), improved button color contrast, added reduced-motion rules, and kept zero external API calls.

## 3. PWA & Offline Reliability

- Hardened all 7 service workers (`service-worker.js` + all 6 games) to separate `ESSENTIAL_ASSETS` from `OPTIONAL_ASSETS`, failing install loudly if an essential resource cannot be cached.
- Switched mutable files (`.html`, `.js`, `.css`, `.webmanifest`) to **network-first with offline cache fallback** to prevent stale HTML/JS mismatches after updates.
- Preserved **cache-first** serving for immutable static icons, SVGs, and audio files.
- Wrapped cache writes in safe quota-handling warnings.
- Added styled inline HTML offline fallback pages (HTTP `503`) for uncached offline navigation.
- Fixed `manifest.webmanifest` Snake shortcut (`./snake/index.html`) and aligned `<meta name="theme-color">` to `#1d2b53` across all HTML pages.

## 4. Mobile Compatibility, Performance & Accessibility

- Removed `maximum-scale=1, user-scalable=no` from game viewport metas so low-vision users can pinch-to-zoom.
- Enabled vertical scrolling (`overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain`) on clipped modals/sheets across all 6 games.
- Improved compact HUD layout in `vehicle-parking/` so it fits cleanly on a single row below `640px` wide and keeps 2-column menu/garage grids in landscape orientation.
- Eliminated redundant 60fps canvas redraws (`paper-plane-adventure/`, `vehicle-parking/`), per-frame canvas reallocation (`kids-academy/js/confetti.js`), per-frame DOM writes (`paper-plane-adventure/`, `vehicle-parking/`), and per-move audio buffer recreation (`dots-and-boxes/`).
- DPR-scaled `vehicle-parking/` hero and garage preview canvases.
- Added `prefers-reduced-motion` canvas/animation handling across games.
- Standardized modal focus trapping, Escape closing, focus restoration, roving `tabindex` on radiogroups/tabs, `aria-selected`, `aria-pressed`, `aria-controls`, and interactive `<button>` replacements for clickable `<div>` elements.
- Darkened low-contrast primary/success/badge colors (`index.html`, `paper-plane-adventure`, `dots-and-boxes`, `vehicle-parking`, `kids-academy`) toward WCAG AA readability.
- Added progressive fullscreen button integration to `snake/index.html`.

## 5. Automated Testing & CI

- Added dev-only `package.json` (`@playwright/test` only — zero runtime dependencies), `playwright.config.js` (Desktop Chromium, Mobile Portrait Pixel 7, Mobile Landscape 844×390), zero-dependency `tests/serve.js` simulating GitHub Pages subpath `/BrowserGames/`, and `tests/browser-games.spec.js`.
- Test coverage includes homepage search/filter, shortcut 404 check, all 6 games load/refresh/horizontal-scroll checks, corrupted LocalStorage resilience, real gameplay state verification for all 6 games, and SW offline reload verification for hub + Snake.
- Added `.github/workflows/ci.yml` to run JS syntax validation and Playwright tests automatically on push and PR.

## 6. Verification Summary

| Check | Status | Notes |
| --- | --- | --- |
| `node --check` on all 38 `.js` files | PASSED (0 errors) | Executed with local Node v26.12.0 |
| Inline `<script>` syntax (`vm.Script`) on all 7 HTML files | PASSED (0 errors) | Executed via scratch `verify_repo.js` |
| Exact-case path checks (HTML, manifests, all 7 SW asset lists) | PASSED (0 errors) | Verified GitHub Pages Linux case-sensitivity |
| Live HTTP check via `tests/serve.js` under `/BrowserGames/` | PASSED (23/23 HTTP 200) | Hub, manifests, SWs, `shared/`, all 6 games |
| Live headless Microsoft Edge CDP verification suite | PASSED (35/35) | Loads, 0 console/page errors, 0 404s, `0px` overflow on desktop (`1280×800`), mobile portrait (`390×844`), and mobile landscape (`844×390`), homepage search/filter, real gameplay checks for all 6 games, corrupt storage resilience across all 7 pages, hub + Snake offline SW reload |
| Deep headless Edge targeted verification | PASSED | All 7 SWs install and launch offline independently; all 7 distinct cache prefixes coexist; Snake clamps `-42` → `0`; Kids Academy Counting Garden preserves 2/2 counted chips across EN↔MR toggle, `cancelPending` leaves 0 delayed errors, uppercase `'A'` shows arrows (`4538` px) and lowercase `'a'` hides them (`0` px); Memory Match mismatch timer stays frozen while paused & closes after resume; all 6 modal/sheet containers report `overflow-y: auto`; Vehicle Parking stays 2-column in mobile landscape (`844×390`) |
| `tests/browser-games.spec.js` Playwright runner execution | NOT EXECUTED | `@playwright/test` / Chromium not installed in this workspace; run `npm install && npx playwright install chromium && npm test` or push to trigger GitHub Actions CI |
| Physical Android Chrome / iOS Safari / Windows Edge touch testing | NOT EXECUTED | Requires real devices/browsers |

## 7. Remaining Recommendations

1. Run `npm install && npx playwright install chromium && npm test` locally (or push to trigger `.github/workflows/ci.yml`) to execute the full interactive desktop/mobile/offline Playwright suite and fix any browser-specific assertions if surfaced.
2. Perform a manual pass on physical Android Chrome (including installed PWA mode) and iOS Safari for `vehicle-parking/` fullscreen/landscape transitions, `kids-academy/` Marathi TTS voices, and touch feel.
3. Consider adding WebP/PNG screenshot previews in each `manifest.webmanifest` (`screenshots` array) for richer Chrome/Edge PWA install dialogs.
4. Consider adding optional dark-mode CSS custom property overrides in `snake/index.html` (which already wires a `prefers-color-scheme: dark` listener in JS) if you want automatic dark graph paper in the future.
5. Add unit-level tests for `dots-and-boxes/` AI win/tie invariants and `vehicle-parking/` SAT collision edge cases under `tests/`.
6. Periodically review `shared/` to adopt `GPG.audio` in any new games added to the hub.
