Typing Master Audio Assets
===========================

All UI feedback sounds (correct chime, incorrect tone, lesson complete fanfare,
achievement chime, optional key click, and timer tick) are synthesized directly
in the browser using the Web Audio API (see js/audio.js).

Voice pronunciation for letters, numbers, words, and English/Marathi explanations
uses the browser's built-in SpeechSynthesis API.

No external MP3/WAV downloads are required, ensuring 100% offline compatibility
and instant loading on GitHub Pages.
