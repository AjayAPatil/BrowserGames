Drop-in Local English Audio Recordings
=======================================
Place friendly MP3 or WAV recordings in this folder for 100% offline voice playback:

Letters:
  letter-a.mp3 ... letter-z.mp3

Words:
  word-apple.mp3, word-ball.mp3, word-cat.mp3, word-dog.mp3, word-elephant.mp3,
  word-fish.mp3, word-grapes.mp3, word-hat.mp3, word-icecream.mp3, word-juice.mp3,
  word-kite.mp3, word-lion.mp3, word-mango.mp3, word-nest.mp3, word-orange.mp3,
  word-parrot.mp3, word-queen.mp3, word-rabbit.mp3, word-sun.mp3, word-tree.mp3,
  word-umbrella.mp3, word-van.mp3, word-watermelon.mp3, word-xylophone.mp3,
  word-yoyo.mp3, word-zebra.mp3

Numbers:
  num-1.mp3 ... num-20.mp3

After adding files, list them in window.GPKA.AUDIO_FILES inside js/audio-manager.js
(and optionally add them to ASSETS in service-worker.js for offline pre-caching).
Without files listed, the app uses offline-capable device speechSynthesis (if available)
plus Web Audio chimes with zero 404 console errors.
