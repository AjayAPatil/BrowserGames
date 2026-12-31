# Music Chair — Graph Paper Games

A 100% offline-ready party Music Chair web app built for **desktop browsers**, **Android mobile browsers**, **installed PWAs**, and **GitHub Pages** — plays songs loaded directly from your device with zero backend or external streaming players.

## Features

- **One prominent central Play/Stop button** (`PLAY MUSIC` / `STOP MUSIC` / `LOADING...` / `STOPPING...`).
- **Two selection modes:**
  - `Random Song` (picks randomly from loaded device songs)
  - `Specific Song` (plays the exact chosen song; shows an error if unavailable/removed rather than silently falling back)
- **Automatic stop timer:**
  - **Random mode (default):** generates a fresh integer stop duration between **5 and 120 seconds** for every round.
  - **Fixed mode:** presets (`5s`, `10s`, `15s`, `30s`, `45s`, `60s`, `90s`, `120s`) plus custom value (`5–120s`).
  - **Hidden countdown (default)** for party play, or **Visible countdown** toggle.
  - Timer starts **only after actual playback begins** and never auto-starts the next round.
- **No-repeat random selection:** avoids repeating the previous round's song whenever at least 2 playable songs are loaded.
- **Local Music Library:** select up to 10 audio files (MP3, WAV, M4A, AAC, OGG, FLAC, OPUS, WEBM, etc.) directly from desktop or Android. Files stay strictly on your device — never uploaded or persisted — and Blob URLs are revoked on removal, replacement, clear, or page unload.
- **Graph Paper theme** with lightweight rotating disc, animated equalizer, and floating music notes (with Animations toggle and `prefers-reduced-motion` support).

## Architecture

```text
music-chair/
├── index.html                      # Main Play view + My Songs & Settings view
├── style.css                       # Graph Paper styling, animations & responsive CSS
├── manifest.webmanifest            # Standalone PWA manifest (subpath-safe)
├── service-worker.js               # App-shell offline SW (gpg-music-chair-*)
├── icons/                          # SVG, 192, 512, maskable-512, apple-touch-icon-180
└── js/
    ├── config.js                   # States, modes, timer bounds, supported extensions
    ├── storage.js                  # Safe settings persistence (never saves Blob URLs/files)
    ├── song-selector.js            # Independent selection utility (availability + no-repeat)
    ├── local-audio-provider.js     # LocalAudioProvider (File API + Blob URLs + HTML Audio API)
    ├── music-chair-controller.js   # MusicChairController (state machine, timers, roundId)
    └── app.js                      # UI wiring, tabs, file inputs & SW registration
```

## Known Limitations

- Temporary Blob URLs for local files are cleared by browsers on page reload, so you may need to select your local songs again after refreshing.
- Mobile browsers (especially Android Chrome / iOS Safari) may restrict background playback when the screen locks or the tab is suspended.
