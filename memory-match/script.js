/* ============================================================================
   Graph Paper Memory Match — Vanilla ES6+ Game Engine
   Zero dependencies · Offline-ready · Optional localStorage persistence
   ============================================================================ */

(() => {
  'use strict';

  /* ======================== CONFIGURATION ======================== */
  const STORAGE_KEY = 'graphPaperMemoryMatch_v1';
  const MISMATCH_DELAY_MS = 820;
  const MATCH_POP_DURATION_MS = 450;
  const WIN_MODAL_DELAY_MS = 520;

  const DIFFICULTIES = {
    easy:   { id: 'easy',   label: 'Easy',   cols: 4, rows: 3, pairs: 6,  threeStarMax: 10, twoStarMax: 14 },
    medium: { id: 'medium', label: 'Medium', cols: 4, rows: 4, pairs: 8,  threeStarMax: 13, twoStarMax: 19 },
    hard:   { id: 'hard',   label: 'Hard',   cols: 6, rows: 4, pairs: 12, threeStarMax: 20, twoStarMax: 28 },
    expert: { id: 'expert', label: 'Expert', cols: 6, rows: 6, pairs: 18, threeStarMax: 29, twoStarMax: 42 },
  };

  const DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'expert'];

  /* Custom hand-drawn-style inline SVGs for the Shapes category */
  const SHAPE_SVGS = {
    circle:    '<circle cx="32" cy="32" r="21" fill="#ff6b6b" stroke="#1d2b53" stroke-width="4"/>',
    square:    '<rect x="12" y="12" width="40" height="40" rx="5" fill="#4dabf7" stroke="#1d2b53" stroke-width="4"/>',
    triangle:  '<polygon points="32,10 55,51 9,51" fill="#ffd43b" stroke="#1d2b53" stroke-width="4" stroke-linejoin="round"/>',
    star:      '<polygon points="32,7 39,23 57,25 43,37 47,55 32,45 17,55 21,37 7,25 25,23" fill="#ff9f1c" stroke="#1d2b53" stroke-width="3.6" stroke-linejoin="round"/>',
    heart:     '<path d="M32 53S11 39 11 23.5A11.5 11.5 0 0 1 32 16.5 11.5 11.5 0 0 1 53 23.5C53 39 32 53 32 53Z" fill="#f06595" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
    diamond:   '<polygon points="32,7 54,32 32,57 10,32" fill="#38d9a9" stroke="#1d2b53" stroke-width="4" stroke-linejoin="round"/>',
    hexagon:   '<polygon points="32,8 53,20 53,44 32,56 11,44 11,20" fill="#9775fa" stroke="#1d2b53" stroke-width="4" stroke-linejoin="round"/>',
    pentagon:  '<polygon points="32,8 56,26 47,53 17,53 8,26" fill="#69db7c" stroke="#1d2b53" stroke-width="4" stroke-linejoin="round"/>',
    crescent:  '<path d="M40 10a22 22 0 1 0 13 38 18 18 0 0 1-13-38Z" fill="#fcc419" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
    cross:     '<path d="M24 10h16v14h14v16H40v14H24V40H10V24h14Z" fill="#ff8787" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
    oval:      '<ellipse cx="32" cy="32" rx="24" ry="15" fill="#66d9e8" stroke="#1d2b53" stroke-width="4"/>',
    arrow:     '<path d="M10 24h24V12l20 20-20 20V40H10Z" fill="#74c0fc" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
    clover:    '<g fill="#40c057" stroke="#1d2b53" stroke-width="3.4"><circle cx="24" cy="22" r="11"/><circle cx="40" cy="22" r="11"/><circle cx="24" cy="38" r="11"/><circle cx="40" cy="38" r="11"/><circle cx="32" cy="30" r="8" stroke="none"/></g>',
    cloud:     '<path d="M19 46h28a11 11 0 0 0 1-22 14 14 0 0 0-27-2A10 10 0 0 0 19 46Z" fill="#a5d8ff" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
    bolt:      '<polygon points="36,6 13,35 29,35 26,58 51,27 34,27" fill="#ffe066" stroke="#1d2b53" stroke-width="3.6" stroke-linejoin="round"/>',
    ring:      '<circle cx="32" cy="32" r="21" fill="none" stroke="#1d2b53" stroke-width="14"/><circle cx="32" cy="32" r="21" fill="none" stroke="#da77f2" stroke-width="7"/>',
    trapezoid: '<polygon points="18,16 46,16 56,48 8,48" fill="#ffa94d" stroke="#1d2b53" stroke-width="4" stroke-linejoin="round"/>',
    droplet:   '<path d="M32 8S13 28 13 40a19 19 0 0 0 38 0C51 28 32 8 32 8Z" fill="#339af0" stroke="#1d2b53" stroke-width="3.8" stroke-linejoin="round"/>',
  };

  /* 18 unique items per category so Expert (6×6 = 18 pairs) has zero duplicates */
  const CATEGORIES = {
    animals: {
      id: 'animals',
      label: 'Animals',
      icon: '🐱',
      items: [
        { id: 'cat',       kind: 'emoji', value: '🐱', label: 'Cat' },
        { id: 'dog',       kind: 'emoji', value: '🐶', label: 'Dog' },
        { id: 'lion',      kind: 'emoji', value: '🦁', label: 'Lion' },
        { id: 'elephant',  kind: 'emoji', value: '🐘', label: 'Elephant' },
        { id: 'rabbit',    kind: 'emoji', value: '🐰', label: 'Rabbit' },
        { id: 'tiger',     kind: 'emoji', value: '🐯', label: 'Tiger' },
        { id: 'panda',     kind: 'emoji', value: '🐼', label: 'Panda' },
        { id: 'fox',       kind: 'emoji', value: '🦊', label: 'Fox' },
        { id: 'frog',      kind: 'emoji', value: '🐸', label: 'Frog' },
        { id: 'bear',      kind: 'emoji', value: '🐻', label: 'Bear' },
        { id: 'monkey',    kind: 'emoji', value: '🐵', label: 'Monkey' },
        { id: 'penguin',   kind: 'emoji', value: '🐧', label: 'Penguin' },
        { id: 'turtle',    kind: 'emoji', value: '🐢', label: 'Turtle' },
        { id: 'owl',       kind: 'emoji', value: '🦉', label: 'Owl' },
        { id: 'whale',     kind: 'emoji', value: '🐳', label: 'Whale' },
        { id: 'butterfly', kind: 'emoji', value: '🦋', label: 'Butterfly' },
        { id: 'giraffe',   kind: 'emoji', value: '🦒', label: 'Giraffe' },
        { id: 'bee',       kind: 'emoji', value: '🐝', label: 'Bee' },
      ],
    },
    fruits: {
      id: 'fruits',
      label: 'Fruits',
      icon: '🍓',
      items: [
        { id: 'apple',      kind: 'emoji', value: '🍎', label: 'Apple' },
        { id: 'banana',     kind: 'emoji', value: '🍌', label: 'Banana' },
        { id: 'mango',      kind: 'emoji', value: '🥭', label: 'Mango' },
        { id: 'orange',     kind: 'emoji', value: '🍊', label: 'Orange' },
        { id: 'grapes',     kind: 'emoji', value: '🍇', label: 'Grapes' },
        { id: 'strawberry', kind: 'emoji', value: '🍓', label: 'Strawberry' },
        { id: 'watermelon', kind: 'emoji', value: '🍉', label: 'Watermelon' },
        { id: 'pineapple',  kind: 'emoji', value: '🍍', label: 'Pineapple' },
        { id: 'cherry',     kind: 'emoji', value: '🍒', label: 'Cherry' },
        { id: 'peach',      kind: 'emoji', value: '🍑', label: 'Peach' },
        { id: 'lemon',      kind: 'emoji', value: '🍋', label: 'Lemon' },
        { id: 'pear',       kind: 'emoji', value: '🍐', label: 'Pear' },
        { id: 'kiwi',       kind: 'emoji', value: '🥝', label: 'Kiwi' },
        { id: 'coconut',    kind: 'emoji', value: '🥥', label: 'Coconut' },
        { id: 'blueberry',  kind: 'emoji', value: '🫐', label: 'Blueberry' },
        { id: 'melon',      kind: 'emoji', value: '🍈', label: 'Melon' },
        { id: 'avocado',    kind: 'emoji', value: '🥑', label: 'Avocado' },
        { id: 'greenapple', kind: 'emoji', value: '🍏', label: 'Green Apple' },
      ],
    },
    vehicles: {
      id: 'vehicles',
      label: 'Vehicles',
      icon: '🚀',
      items: [
        { id: 'car',        kind: 'emoji', value: '🚗', label: 'Car' },
        { id: 'bus',        kind: 'emoji', value: '🚌', label: 'Bus' },
        { id: 'train',      kind: 'emoji', value: '🚂', label: 'Train' },
        { id: 'bicycle',    kind: 'emoji', value: '🚲', label: 'Bicycle' },
        { id: 'airplane',   kind: 'emoji', value: '✈️', label: 'Airplane' },
        { id: 'ship',       kind: 'emoji', value: '🚢', label: 'Ship' },
        { id: 'rocket',     kind: 'emoji', value: '🚀', label: 'Rocket' },
        { id: 'helicopter', kind: 'emoji', value: '🚁', label: 'Helicopter' },
        { id: 'taxi',       kind: 'emoji', value: '🚕', label: 'Taxi' },
        { id: 'police',     kind: 'emoji', value: '🚓', label: 'Police' },
        { id: 'firetruck',  kind: 'emoji', value: '🚒', label: 'Fire Truck' },
        { id: 'ambulance',  kind: 'emoji', value: '🚑', label: 'Ambulance' },
        { id: 'tractor',    kind: 'emoji', value: '🚜', label: 'Tractor' },
        { id: 'motorcycle', kind: 'emoji', value: '🏍️', label: 'Bike' },
        { id: 'scooter',    kind: 'emoji', value: '🛴', label: 'Scooter' },
        { id: 'sailboat',   kind: 'emoji', value: '⛵', label: 'Sailboat' },
        { id: 'speedboat',  kind: 'emoji', value: '🚤', label: 'Boat' },
        { id: 'truck',      kind: 'emoji', value: '🚚', label: 'Truck' },
      ],
    },
    shapes: {
      id: 'shapes',
      label: 'Shapes',
      icon: '⭐',
      items: [
        { id: 'circle',    kind: 'svg', value: 'circle',    label: 'Circle' },
        { id: 'square',    kind: 'svg', value: 'square',    label: 'Square' },
        { id: 'triangle',  kind: 'svg', value: 'triangle',  label: 'Triangle' },
        { id: 'star',      kind: 'svg', value: 'star',      label: 'Star' },
        { id: 'heart',     kind: 'svg', value: 'heart',     label: 'Heart' },
        { id: 'diamond',   kind: 'svg', value: 'diamond',   label: 'Diamond' },
        { id: 'hexagon',   kind: 'svg', value: 'hexagon',   label: 'Hexagon' },
        { id: 'pentagon',  kind: 'svg', value: 'pentagon',  label: 'Pentagon' },
        { id: 'crescent',  kind: 'svg', value: 'crescent',  label: 'Moon' },
        { id: 'cross',     kind: 'svg', value: 'cross',     label: 'Plus' },
        { id: 'oval',      kind: 'svg', value: 'oval',      label: 'Oval' },
        { id: 'arrow',     kind: 'svg', value: 'arrow',     label: 'Arrow' },
        { id: 'clover',    kind: 'svg', value: 'clover',    label: 'Clover' },
        { id: 'cloud',     kind: 'svg', value: 'cloud',     label: 'Cloud' },
        { id: 'bolt',      kind: 'svg', value: 'bolt',      label: 'Bolt' },
        { id: 'ring',      kind: 'svg', value: 'ring',      label: 'Ring' },
        { id: 'trapezoid', kind: 'svg', value: 'trapezoid', label: 'Trapezoid' },
        { id: 'droplet',   kind: 'svg', value: 'droplet',   label: 'Drop' },
      ],
    },
    emojis: {
      id: 'emojis',
      label: 'Emojis',
      icon: '😄',
      items: [
        { id: 'happy',     kind: 'emoji', value: '😊', label: 'Happy' },
        { id: 'laughing',  kind: 'emoji', value: '😂', label: 'Laughing' },
        { id: 'surprised', kind: 'emoji', value: '😮', label: 'Surprised' },
        { id: 'cool',      kind: 'emoji', value: '😎', label: 'Cool' },
        { id: 'love',      kind: 'emoji', value: '😍', label: 'Love' },
        { id: 'wink',      kind: 'emoji', value: '😉', label: 'Wink' },
        { id: 'thinking',  kind: 'emoji', value: '🤔', label: 'Thinking' },
        { id: 'sleepy',    kind: 'emoji', value: '😴', label: 'Sleepy' },
        { id: 'silly',     kind: 'emoji', value: '🤪', label: 'Silly' },
        { id: 'party',     kind: 'emoji', value: '🥳', label: 'Party' },
        { id: 'starstruck',kind: 'emoji', value: '🤩', label: 'Starry' },
        { id: 'angel',     kind: 'emoji', value: '😇', label: 'Angel' },
        { id: 'sad',       kind: 'emoji', value: '😢', label: 'Sad' },
        { id: 'shocked',   kind: 'emoji', value: '😱', label: 'Shocked' },
        { id: 'hugging',   kind: 'emoji', value: '🤗', label: 'Hug' },
        { id: 'shy',       kind: 'emoji', value: '🤭', label: 'Shy' },
        { id: 'proud',     kind: 'emoji', value: '😌', label: 'Calm' },
        { id: 'mindblown', kind: 'emoji', value: '🤯', label: 'Wow' },
      ],
    },
    'english-numbers': {
      id: 'english-numbers',
      label: 'English Numbers',
      icon: '123',
      items: [
        { id: 'en-1',  kind: 'glyph', value: '1',  label: 'One',       color: '#e4572e' },
        { id: 'en-2',  kind: 'glyph', value: '2',  label: 'Two',       color: '#2f80ed' },
        { id: 'en-3',  kind: 'glyph', value: '3',  label: 'Three',     color: '#229963' },
        { id: 'en-4',  kind: 'glyph', value: '4',  label: 'Four',      color: '#f08c00' },
        { id: 'en-5',  kind: 'glyph', value: '5',  label: 'Five',      color: '#9775fa' },
        { id: 'en-6',  kind: 'glyph', value: '6',  label: 'Six',       color: '#e64980' },
        { id: 'en-7',  kind: 'glyph', value: '7',  label: 'Seven',     color: '#0ca678' },
        { id: 'en-8',  kind: 'glyph', value: '8',  label: 'Eight',     color: '#1c7ed6' },
        { id: 'en-9',  kind: 'glyph', value: '9',  label: 'Nine',      color: '#d9480f' },
        { id: 'en-10', kind: 'glyph', value: '10', label: 'Ten',       color: '#7950f2' },
        { id: 'en-11', kind: 'glyph', value: '11', label: 'Eleven',    color: '#c2255c' },
        { id: 'en-12', kind: 'glyph', value: '12', label: 'Twelve',    color: '#2b8a3e' },
        { id: 'en-13', kind: 'glyph', value: '13', label: 'Thirteen',  color: '#1971c2' },
        { id: 'en-14', kind: 'glyph', value: '14', label: 'Fourteen',  color: '#e8590c' },
        { id: 'en-15', kind: 'glyph', value: '15', label: 'Fifteen',   color: '#6741d9' },
        { id: 'en-16', kind: 'glyph', value: '16', label: 'Sixteen',   color: '#0b7285' },
        { id: 'en-17', kind: 'glyph', value: '17', label: 'Seventeen', color: '#a61e4d' },
        { id: 'en-18', kind: 'glyph', value: '18', label: 'Eighteen',  color: '#2f9e44' },
        { id: 'en-19', kind: 'glyph', value: '19', label: 'Nineteen',  color: '#3b5bdb' },
        { id: 'en-20', kind: 'glyph', value: '20', label: 'Twenty',    color: '#d6336c' },
      ],
    },
    'marathi-numbers': {
      id: 'marathi-numbers',
      label: 'Marathi Numbers',
      icon: '१२३',
      items: [
        { id: 'mr-1',  kind: 'glyph', value: '१',  label: 'एक',     color: '#e4572e', script: 'mr' },
        { id: 'mr-2',  kind: 'glyph', value: '२',  label: 'दोन',    color: '#2f80ed', script: 'mr' },
        { id: 'mr-3',  kind: 'glyph', value: '३',  label: 'तीन',    color: '#229963', script: 'mr' },
        { id: 'mr-4',  kind: 'glyph', value: '४',  label: 'चार',    color: '#f08c00', script: 'mr' },
        { id: 'mr-5',  kind: 'glyph', value: '५',  label: 'पाच',    color: '#9775fa', script: 'mr' },
        { id: 'mr-6',  kind: 'glyph', value: '६',  label: 'सहा',    color: '#e64980', script: 'mr' },
        { id: 'mr-7',  kind: 'glyph', value: '७',  label: 'सात',    color: '#0ca678', script: 'mr' },
        { id: 'mr-8',  kind: 'glyph', value: '८',  label: 'आठ',    color: '#1c7ed6', script: 'mr' },
        { id: 'mr-9',  kind: 'glyph', value: '९',  label: 'नऊ',     color: '#d9480f', script: 'mr' },
        { id: 'mr-10', kind: 'glyph', value: '१०', label: 'दहा',    color: '#7950f2', script: 'mr' },
        { id: 'mr-11', kind: 'glyph', value: '११', label: 'अकरा',   color: '#c2255c', script: 'mr' },
        { id: 'mr-12', kind: 'glyph', value: '१२', label: 'बारा',   color: '#2b8a3e', script: 'mr' },
        { id: 'mr-13', kind: 'glyph', value: '१३', label: 'तेरा',   color: '#1971c2', script: 'mr' },
        { id: 'mr-14', kind: 'glyph', value: '१४', label: 'चौदा',   color: '#e8590c', script: 'mr' },
        { id: 'mr-15', kind: 'glyph', value: '१५', label: 'पंधरा',  color: '#6741d9', script: 'mr' },
        { id: 'mr-16', kind: 'glyph', value: '१६', label: 'सोळा',   color: '#0b7285', script: 'mr' },
        { id: 'mr-17', kind: 'glyph', value: '१७', label: 'सतरा',   color: '#a61e4d', script: 'mr' },
        { id: 'mr-18', kind: 'glyph', value: '१८', label: 'अठरा',   color: '#2f9e44', script: 'mr' },
        { id: 'mr-19', kind: 'glyph', value: '१९', label: 'एकोणीस', color: '#3b5bdb', script: 'mr' },
        { id: 'mr-20', kind: 'glyph', value: '२०', label: 'वीस',    color: '#d6336c', script: 'mr' },
      ],
    },
    'marathi-letters': {
      id: 'marathi-letters',
      label: 'Marathi Letters',
      icon: 'अआ',
      items: [
        { id: 'ml-a',   kind: 'glyph', value: 'अ', label: 'अननस',    color: '#e4572e', script: 'mr' },
        { id: 'ml-aa',  kind: 'glyph', value: 'आ', label: 'आंबा',    color: '#f08c00', script: 'mr' },
        { id: 'ml-i',   kind: 'glyph', value: 'इ', label: 'इमारत',   color: '#2f80ed', script: 'mr' },
        { id: 'ml-ee',  kind: 'glyph', value: 'ई', label: 'ईडलिंबू', color: '#0ca678', script: 'mr' },
        { id: 'ml-u',   kind: 'glyph', value: 'उ', label: 'उंदीर',   color: '#9775fa', script: 'mr' },
        { id: 'ml-oo',  kind: 'glyph', value: 'ऊ', label: 'ऊस',      color: '#2b8a3e', script: 'mr' },
        { id: 'ml-e',   kind: 'glyph', value: 'ए', label: 'एडका',    color: '#e64980', script: 'mr' },
        { id: 'ml-ai',  kind: 'glyph', value: 'ऐ', label: 'ऐरण',     color: '#1971c2', script: 'mr' },
        { id: 'ml-o',   kind: 'glyph', value: 'ओ', label: 'ओझेवाला', color: '#d9480f', script: 'mr' },
        { id: 'ml-au',  kind: 'glyph', value: 'औ', label: 'औषध',     color: '#6741d9', script: 'mr' },
        { id: 'ml-ka',  kind: 'glyph', value: 'क', label: 'कमळ',     color: '#d6336c', script: 'mr' },
        { id: 'ml-kha', kind: 'glyph', value: 'ख', label: 'खडू',     color: '#0b7285', script: 'mr' },
        { id: 'ml-ga',  kind: 'glyph', value: 'ग', label: 'गवत',     color: '#2f9e44', script: 'mr' },
        { id: 'ml-gha', kind: 'glyph', value: 'घ', label: 'घर',      color: '#e8590c', script: 'mr' },
        { id: 'ml-cha', kind: 'glyph', value: 'च', label: 'चमचा',    color: '#3b5bdb', script: 'mr' },
        { id: 'ml-chh', kind: 'glyph', value: 'छ', label: 'छत्री',    color: '#7950f2', script: 'mr' },
        { id: 'ml-ja',  kind: 'glyph', value: 'ज', label: 'जहाज',    color: '#1c7ed6', script: 'mr' },
        { id: 'ml-jha', kind: 'glyph', value: 'झ', label: 'झेंडू',    color: '#f08c00', script: 'mr' },
        { id: 'ml-ta',  kind: 'glyph', value: 'ट', label: 'टपाल',    color: '#c2255c', script: 'mr' },
        { id: 'ml-da',  kind: 'glyph', value: 'ड', label: 'डबा',     color: '#0ca678', script: 'mr' },
        { id: 'ml-ta2', kind: 'glyph', value: 'त', label: 'तलवार',   color: '#e4572e', script: 'mr' },
        { id: 'ml-da2', kind: 'glyph', value: 'द', label: 'दप्तर',   color: '#2f80ed', script: 'mr' },
        { id: 'ml-na',  kind: 'glyph', value: 'न', label: 'नळ',      color: '#0b7285', script: 'mr' },
        { id: 'ml-pa',  kind: 'glyph', value: 'प', label: 'पतंग',    color: '#e64980', script: 'mr' },
        { id: 'ml-pha', kind: 'glyph', value: 'फ', label: 'फणस',     color: '#2b8a3e', script: 'mr' },
        { id: 'ml-ba',  kind: 'glyph', value: 'ब', label: 'बदक',     color: '#f08c00', script: 'mr' },
        { id: 'ml-ma',  kind: 'glyph', value: 'म', label: 'मासा',    color: '#1971c2', script: 'mr' },
        { id: 'ml-ra',  kind: 'glyph', value: 'र', label: 'रथ',      color: '#d9480f', script: 'mr' },
        { id: 'ml-la',  kind: 'glyph', value: 'ल', label: 'लसूण',    color: '#6741d9', script: 'mr' },
        { id: 'ml-va',  kind: 'glyph', value: 'व', label: 'वही',     color: '#229963', script: 'mr' },
        { id: 'ml-sa',  kind: 'glyph', value: 'स', label: 'ससा',     color: '#a61e4d', script: 'mr' },
        { id: 'ml-ha',  kind: 'glyph', value: 'ह', label: 'हत्ती',   color: '#3b5bdb', script: 'mr' },
      ],
    },
    'english-upper': {
      id: 'english-upper',
      label: 'Capital Letters',
      icon: 'ABC',
      items: [
        { id: 'eu-A', kind: 'glyph', value: 'A', label: 'Apple',      color: '#e4572e' },
        { id: 'eu-B', kind: 'glyph', value: 'B', label: 'Ball',       color: '#2f80ed' },
        { id: 'eu-C', kind: 'glyph', value: 'C', label: 'Cat',        color: '#f08c00' },
        { id: 'eu-D', kind: 'glyph', value: 'D', label: 'Dog',        color: '#8d5b34' },
        { id: 'eu-E', kind: 'glyph', value: 'E', label: 'Elephant',   color: '#5b7189' },
        { id: 'eu-F', kind: 'glyph', value: 'F', label: 'Fish',       color: '#0ca678' },
        { id: 'eu-G', kind: 'glyph', value: 'G', label: 'Grapes',     color: '#7950f2' },
        { id: 'eu-H', kind: 'glyph', value: 'H', label: 'Hat',        color: '#e64980' },
        { id: 'eu-I', kind: 'glyph', value: 'I', label: 'Ice Cream',  color: '#d6336c' },
        { id: 'eu-J', kind: 'glyph', value: 'J', label: 'Juice',      color: '#e8590c' },
        { id: 'eu-K', kind: 'glyph', value: 'K', label: 'Kite',       color: '#c2255c' },
        { id: 'eu-L', kind: 'glyph', value: 'L', label: 'Lion',       color: '#d99a00' },
        { id: 'eu-M', kind: 'glyph', value: 'M', label: 'Mango',      color: '#f08c00' },
        { id: 'eu-N', kind: 'glyph', value: 'N', label: 'Nest',       color: '#8d5b34' },
        { id: 'eu-O', kind: 'glyph', value: 'O', label: 'Orange',     color: '#e8590c' },
        { id: 'eu-P', kind: 'glyph', value: 'P', label: 'Parrot',     color: '#2b8a3e' },
        { id: 'eu-Q', kind: 'glyph', value: 'Q', label: 'Queen',      color: '#9c36b5' },
        { id: 'eu-R', kind: 'glyph', value: 'R', label: 'Rabbit',     color: '#e64980' },
        { id: 'eu-S', kind: 'glyph', value: 'S', label: 'Sun',        color: '#d99a00' },
        { id: 'eu-T', kind: 'glyph', value: 'T', label: 'Tree',       color: '#229963' },
        { id: 'eu-U', kind: 'glyph', value: 'U', label: 'Umbrella',   color: '#3b5bdb' },
        { id: 'eu-V', kind: 'glyph', value: 'V', label: 'Van',        color: '#1971c2' },
        { id: 'eu-W', kind: 'glyph', value: 'W', label: 'Watermelon', color: '#2b8a3e' },
        { id: 'eu-X', kind: 'glyph', value: 'X', label: 'Xylophone',  color: '#6741d9' },
        { id: 'eu-Y', kind: 'glyph', value: 'Y', label: 'Yo-Yo',      color: '#e4572e' },
        { id: 'eu-Z', kind: 'glyph', value: 'Z', label: 'Zebra',      color: '#343a40' },
      ],
    },
    'english-lower': {
      id: 'english-lower',
      label: 'Small Letters',
      icon: 'abc',
      items: [
        { id: 'el-a', kind: 'glyph', value: 'a', label: 'apple',      color: '#e4572e', script: 'lower' },
        { id: 'el-b', kind: 'glyph', value: 'b', label: 'ball',       color: '#2f80ed', script: 'lower' },
        { id: 'el-c', kind: 'glyph', value: 'c', label: 'cat',        color: '#f08c00', script: 'lower' },
        { id: 'el-d', kind: 'glyph', value: 'd', label: 'dog',        color: '#8d5b34', script: 'lower' },
        { id: 'el-e', kind: 'glyph', value: 'e', label: 'elephant',   color: '#5b7189', script: 'lower' },
        { id: 'el-f', kind: 'glyph', value: 'f', label: 'fish',       color: '#0ca678', script: 'lower' },
        { id: 'el-g', kind: 'glyph', value: 'g', label: 'grapes',     color: '#7950f2', script: 'lower' },
        { id: 'el-h', kind: 'glyph', value: 'h', label: 'hat',        color: '#e64980', script: 'lower' },
        { id: 'el-i', kind: 'glyph', value: 'i', label: 'ice cream',  color: '#d6336c', script: 'lower' },
        { id: 'el-j', kind: 'glyph', value: 'j', label: 'juice',      color: '#e8590c', script: 'lower' },
        { id: 'el-k', kind: 'glyph', value: 'k', label: 'kite',       color: '#c2255c', script: 'lower' },
        { id: 'el-l', kind: 'glyph', value: 'l', label: 'lion',       color: '#d99a00', script: 'lower' },
        { id: 'el-m', kind: 'glyph', value: 'm', label: 'mango',      color: '#f08c00', script: 'lower' },
        { id: 'el-n', kind: 'glyph', value: 'n', label: 'nest',       color: '#8d5b34', script: 'lower' },
        { id: 'el-o', kind: 'glyph', value: 'o', label: 'orange',     color: '#e8590c', script: 'lower' },
        { id: 'el-p', kind: 'glyph', value: 'p', label: 'parrot',     color: '#2b8a3e', script: 'lower' },
        { id: 'el-q', kind: 'glyph', value: 'q', label: 'queen',      color: '#9c36b5', script: 'lower' },
        { id: 'el-r', kind: 'glyph', value: 'r', label: 'rabbit',     color: '#e64980', script: 'lower' },
        { id: 'el-s', kind: 'glyph', value: 's', label: 'sun',        color: '#d99a00', script: 'lower' },
        { id: 'el-t', kind: 'glyph', value: 't', label: 'tree',       color: '#229963', script: 'lower' },
        { id: 'el-u', kind: 'glyph', value: 'u', label: 'umbrella',   color: '#3b5bdb', script: 'lower' },
        { id: 'el-v', kind: 'glyph', value: 'v', label: 'van',        color: '#1971c2', script: 'lower' },
        { id: 'el-w', kind: 'glyph', value: 'w', label: 'watermelon', color: '#2b8a3e', script: 'lower' },
        { id: 'el-x', kind: 'glyph', value: 'x', label: 'xylophone',  color: '#6741d9', script: 'lower' },
        { id: 'el-y', kind: 'glyph', value: 'y', label: 'yo-yo',      color: '#e4572e', script: 'lower' },
        { id: 'el-z', kind: 'glyph', value: 'z', label: 'zebra',      color: '#343a40', script: 'lower' },
      ],
    },
    'hindu-gods': {
      id: 'hindu-gods',
      label: 'Hindu Gods',
      icon: '🕉️',
      items: [
        { id: 'god-ganesha',   kind: 'god', value: 'ganesha',   label: 'Ganesha' },
        { id: 'god-krishna',   kind: 'god', value: 'krishna',   label: 'Krishna' },
        { id: 'god-shiva',     kind: 'god', value: 'shiva',     label: 'Shiva' },
        { id: 'god-hanuman',   kind: 'god', value: 'hanuman',   label: 'Hanuman' },
        { id: 'god-rama',      kind: 'god', value: 'rama',      label: 'Rama' },
        { id: 'god-durga',     kind: 'god', value: 'durga',     label: 'Durga' },
        { id: 'god-lakshmi',   kind: 'god', value: 'lakshmi',   label: 'Lakshmi' },
        { id: 'god-saraswati', kind: 'god', value: 'saraswati', label: 'Saraswati' },
        { id: 'god-vishnu',    kind: 'god', value: 'vishnu',    label: 'Vishnu' },
        { id: 'god-brahma',    kind: 'god', value: 'brahma',    label: 'Brahma' },
        { id: 'god-kartikeya', kind: 'god', value: 'kartikeya', label: 'Kartikeya' },
        { id: 'god-surya',     kind: 'god', value: 'surya',     label: 'Surya' },
        { id: 'god-radha',     kind: 'god', value: 'radha',     label: 'Radha' },
        { id: 'god-sita',      kind: 'god', value: 'sita',      label: 'Sita' },
        { id: 'god-parvati',   kind: 'god', value: 'parvati',   label: 'Parvati' },
        { id: 'god-kali',      kind: 'god', value: 'kali',      label: 'Kali' },
        { id: 'god-jagannath', kind: 'god', value: 'jagannath', label: 'Jagannath' },
        { id: 'god-vitthal',   kind: 'god', value: 'vitthal',   label: 'Vitthal' },
      ],
    },
    mixed: {
      id: 'mixed',
      label: 'Mixed',
      icon: '🎲',
      items: [], // Built dynamically from all other categories
    },
  };

  /* ======================== SAFE STORAGE ======================== */
  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function isFiniteNonNegative(val) {
    return typeof val === 'number' && Number.isFinite(val) && val >= 0;
  }

  function validateBestRecords(rawRecords) {
    if (!isPlainObject(rawRecords)) {
      if (rawRecords !== undefined) {
        console.warn('[MemoryMatch Storage] Invalid bestRecords structure; ignoring.');
      }
      return {};
    }
    const clean = {};
    Object.keys(rawRecords).forEach((key) => {
      if (!DIFFICULTIES[key]) return;
      const entry = rawRecords[key];
      if (!isPlainObject(entry)) {
        console.warn('[MemoryMatch Storage] Ignoring non-object record for difficulty:', key);
        return;
      }
      if (
        !isFiniteNonNegative(entry.bestTime) ||
        !isFiniteNonNegative(entry.bestMoves) ||
        !isFiniteNonNegative(entry.bestScore)
      ) {
        console.warn('[MemoryMatch Storage] Ignoring invalid numeric fields for difficulty:', key);
        return;
      }
      let bestStars = 1;
      if (typeof entry.bestStars === 'number' && Number.isFinite(entry.bestStars)) {
        bestStars = Math.min(3, Math.max(1, Math.floor(entry.bestStars)));
      }
      clean[key] = {
        bestTime: entry.bestTime,
        bestMoves: entry.bestMoves,
        bestScore: entry.bestScore,
        bestStars,
      };
    });
    return clean;
  }

  const Storage = {
    available: null,

    check() {
      if (this.available !== null) return this.available;
      try {
        const testKey = '__gpmm_test__';
        window.localStorage.setItem(testKey, '1');
        window.localStorage.removeItem(testKey);
        this.available = true;
      } catch (err) {
        console.warn('[MemoryMatch Storage] localStorage unavailable:', err);
        this.available = false;
      }
      return this.available;
    },

    defaultData() {
      return {
        soundEnabled: true,
        selectedDifficulty: 'medium',
        selectedCategory: 'animals',
        bestRecords: {},
      };
    },

    load() {
      const defaults = this.defaultData();
      if (!this.check()) return defaults;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        if (!isPlainObject(parsed)) {
          console.warn('[MemoryMatch Storage] Stored data is not a plain object; using defaults.');
          return defaults;
        }

        const diff = DIFFICULTIES[parsed.selectedDifficulty] ? parsed.selectedDifficulty : defaults.selectedDifficulty;
        const cat = CATEGORIES[parsed.selectedCategory] ? parsed.selectedCategory : defaults.selectedCategory;
        const sound = typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : defaults.soundEnabled;
        const records = validateBestRecords(parsed.bestRecords);

        return {
          soundEnabled: sound,
          selectedDifficulty: diff,
          selectedCategory: cat,
          bestRecords: records,
        };
      } catch (err) {
        console.warn('[MemoryMatch Storage] Failed to load saved data; using defaults:', err);
        return defaults;
      }
    },

    save(data) {
      if (!this.check()) return false;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return true;
      } catch (err) {
        const isQuota =
          err &&
          (err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014);
        console.warn(
          isQuota
            ? '[MemoryMatch Storage] Storage quota exceeded while saving:'
            : '[MemoryMatch Storage] Failed to save data:',
          err
        );
        return false;
      }
    },
  };

  /* ======================== WEB AUDIO SYNTH ======================== */
  const Sound = {
    ctx: null,
    enabled: true,

    ensureContext() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AudioCtx();
        } catch (err) {
          console.warn('[MemoryMatch Sound] Failed to create AudioContext:', err);
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    unlock() {
      const ctx = this.ensureContext();
      return Boolean(ctx && ctx.state === 'running');
    },

    tone({ freq, endFreq = null, duration = 0.1, type = 'triangle', volume = 0.1, delay = 0 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },

    click() {
      this.tone({ freq: 420, endFreq: 520, duration: 0.055, type: 'sine', volume: 0.07 });
    },

    flip() {
      this.tone({ freq: 290, endFreq: 560, duration: 0.08, type: 'triangle', volume: 0.08 });
    },

    match(streak = 1) {
      const boost = Math.min(streak - 1, 5) * 35;
      this.tone({ freq: 523 + boost, duration: 0.12, type: 'triangle', volume: 0.11, delay: 0 });
      this.tone({ freq: 659 + boost, duration: 0.14, type: 'triangle', volume: 0.11, delay: 0.07 });
      if (streak >= 2) {
        this.tone({ freq: 784 + boost, duration: 0.16, type: 'sine', volume: 0.09, delay: 0.14 });
      }
    },

    mismatch() {
      this.tone({ freq: 250, endFreq: 185, duration: 0.15, type: 'sine', volume: 0.085, delay: 0 });
      this.tone({ freq: 210, endFreq: 155, duration: 0.16, type: 'sine', volume: 0.075, delay: 0.1 });
    },

    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.tone({ freq: n, duration: i === notes.length - 1 ? 0.36 : 0.14, type: 'triangle', volume: 0.11, delay: i * 0.09 });
      });
    },
  };

  /* ======================== CONFETTI EFFECT ======================== */
  const Confetti = {
    canvas: null,
    ctx: null,
    rafId: null,
    particles: [],
    width: 0,
    height: 0,
    dpr: 1,
    colors: ['#e4572e', '#f4b400', '#2f80ed', '#229963', '#f06595', '#9775fa'],

    init(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
      this.resize();
    },

    resize() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.dpr = dpr;
      this.width = width;
      this.height = height;
      this.canvas.width = Math.floor(width * dpr);
      this.canvas.height = Math.floor(height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.particles = [];
      if (this.ctx && this.canvas) {
        this.ctx.clearRect(0, 0, this.width || this.canvas.width, this.height || this.canvas.height);
      }
    },

    burst() {
      if (!this.canvas || !this.ctx) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      this.stop();
      this.resize();
      const width = this.width;
      const height = this.height;

      const count = width < 520 ? 55 : 85;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: width * (0.25 + Math.random() * 0.5),
          y: height * 0.28 + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 9,
          vy: -4 - Math.random() * 6,
          size: 5 + Math.random() * 6,
          color: this.colors[i % this.colors.length],
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.25,
          life: 1,
        });
      }

      const tick = () => {
        if (!this.ctx || !this.canvas) return;
        if (window.innerWidth !== this.width || window.innerHeight !== this.height) {
          this.resize();
        }
        const curW = this.width;
        const curH = this.height;
        this.ctx.clearRect(0, 0, curW, curH);
        let alive = 0;

        for (const p of this.particles) {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.22;
          p.vx *= 0.99;
          p.angle += p.spin;
          p.life -= 0.0085;
          if (p.life > 0 && p.y < curH + 30) {
            alive++;
            this.ctx.save();
            this.ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
            this.ctx.translate(p.x, p.y);
            this.ctx.rotate(p.angle);
            this.ctx.fillStyle = p.color;
            this.ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
            this.ctx.restore();
          }
        }

        if (alive > 0) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.stop();
        }
      };

      this.rafId = requestAnimationFrame(tick);
    },
  };

  /* ======================== UTILITIES ======================== */
  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatTime(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function buildDeck(categoryId, pairCount) {
    let pool = [];
    if (categoryId === 'mixed') {
      const sourceCats = ['animals', 'fruits', 'vehicles', 'shapes', 'emojis', 'hindu-gods'];
      const shuffledPools = sourceCats.map((cid) => shuffle(CATEGORIES[cid].items));
      let round = 0;
      while (pool.length < pairCount) {
        let added = false;
        for (const list of shuffledPools) {
          if (round < list.length && pool.length < pairCount) {
            const item = list[round];
            pool.push({ ...item, uid: `${item.id}_${round}_${pool.length}` });
            added = true;
          }
        }
        if (!added) break;
        round++;
      }
    } else {
      const cat = CATEGORIES[categoryId] || CATEGORIES.animals;
      pool = shuffle(cat.items).slice(0, pairCount).map((item) => ({ ...item, uid: item.id }));
    }

    const deck = [];
    pool.forEach((item, pairIndex) => {
      deck.push({ pairId: pairIndex, item, cardIndex: 0 });
      deck.push({ pairId: pairIndex, item, cardIndex: 0 });
    });

    return shuffle(deck).map((entry, idx) => ({ ...entry, cardIndex: idx }));
  }

  function calculateStars(difficulty, moves) {
    if (moves <= difficulty.threeStarMax) return 3;
    if (moves <= difficulty.twoStarMax) return 2;
    return 1;
  }

  function calculateTimeBonus(pairs, seconds) {
    const target = pairs * 6;
    const bonus = Math.max(0, Math.round((target - seconds) * 4));
    return Math.min(bonus, pairs * 35);
  }

  /* ======================== DOM REFERENCES ======================== */
  const el = {
    body: document.body,
    confettiCanvas: document.getElementById('confetti-canvas'),
    announcer: document.getElementById('sr-announcer'),

    menuScreen: document.getElementById('menu-screen'),
    gameScreen: document.getElementById('game-screen'),

    difficultyOptions: document.getElementById('difficulty-options'),
    categoryOptions: document.getElementById('category-options'),
    btnPlay: document.getElementById('btn-play'),
    btnHowToPlay: document.getElementById('btn-how-to-play'),
    btnBestScores: document.getElementById('btn-best-scores'),
    btnMenuSound: document.getElementById('btn-menu-sound'),

    btnHome: document.getElementById('btn-home'),
    btnGameSound: document.getElementById('btn-game-sound'),
    btnPause: document.getElementById('btn-pause'),
    btnRestart: document.getElementById('btn-restart'),
    hudDifficulty: document.getElementById('hud-difficulty'),
    hudCategory: document.getElementById('hud-category'),
    hudMoves: document.getElementById('hud-moves'),
    hudPairs: document.getElementById('hud-pairs'),
    hudTimer: document.getElementById('hud-timer'),
    hudScore: document.getElementById('hud-score'),

    boardStage: document.getElementById('board-stage'),
    cardGrid: document.getElementById('card-grid'),
    streakToast: document.getElementById('streak-toast'),

    pauseOverlay: document.getElementById('pause-overlay'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseMenu: document.getElementById('btn-pause-menu'),

    winModal: document.getElementById('win-modal'),
    winStars: document.getElementById('win-stars'),
    winTitle: document.getElementById('win-title'),
    winMessage: document.getElementById('win-message'),
    winRecordBadge: document.getElementById('win-record-badge'),
    winTime: document.getElementById('win-time'),
    winMoves: document.getElementById('win-moves'),
    winScore: document.getElementById('win-score'),
    winMetaNote: document.getElementById('win-meta-note'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnChangeDifficulty: document.getElementById('btn-change-difficulty'),
    btnWinMenu: document.getElementById('btn-win-menu'),

    howtoModal: document.getElementById('howto-modal'),
    scoresModal: document.getElementById('scores-modal'),
    scoresTableWrap: document.getElementById('scores-table-wrap'),
    btnResetScores: document.getElementById('btn-reset-scores'),

    confirmModal: document.getElementById('confirm-modal'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
    btnConfirmOk: document.getElementById('btn-confirm-ok'),
  };

  /* ======================== GAME STATE ======================== */
  const persisted = Storage.load();
  Sound.enabled = persisted.soundEnabled;

  const state = {
    view: 'menu', // 'menu' | 'game'
    difficulty: persisted.selectedDifficulty,
    category: persisted.selectedCategory,
    soundEnabled: persisted.soundEnabled,
    bestRecords: persisted.bestRecords,

    deck: [],
    cardElements: [],
    cols: 4,
    rows: 4,

    flipped: [], // [{ index, pairId, el }]
    matchedCount: 0,
    moves: 0,
    streak: 0,
    score: 0,
    elapsedMs: 0,
    elapsedSeconds: 0,
    timerLastTickAt: null,
    timerStarted: false,
    timerInterval: null,
    isPaused: false,
    isLocked: false,
    isGameOver: false,

    mismatchTimeoutId: null,
    mismatchRemainingMs: 0,
    mismatchStartedAt: null,
    mismatchPair: null,

    pendingTimeouts: new Set(),
    announceTimeoutId: null,
    streakToastTimeout: null,
    confirmCallback: null,
    focusedCardIndex: 0,
    resizeRaf: null,
    focusStack: [],
    activeTrap: null,
  };

  /* ======================== TIMER & TIMEOUT MANAGEMENT ======================== */
  function nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  function scheduleTimeout(fn, delay) {
    const id = window.setTimeout(() => {
      state.pendingTimeouts.delete(id);
      fn();
    }, delay);
    state.pendingTimeouts.add(id);
    return id;
  }

  function clearAllTimeouts() {
    state.pendingTimeouts.forEach((id) => window.clearTimeout(id));
    state.pendingTimeouts.clear();
    state.mismatchTimeoutId = null;
    state.mismatchRemainingMs = 0;
    state.mismatchStartedAt = null;
    state.mismatchPair = null;
    state.streakToastTimeout = null;
  }

  function syncElapsedTime() {
    if (!state.timerStarted || state.isPaused || state.isGameOver || state.view !== 'game') return;
    if (state.timerLastTickAt === null) {
      state.timerLastTickAt = nowMs();
      return;
    }
    const now = nowMs();
    state.elapsedMs += Math.max(0, now - state.timerLastTickAt);
    state.timerLastTickAt = now;
    state.elapsedSeconds = Math.floor(state.elapsedMs / 1000);
  }

  function startTimerIfNeeded() {
    if (state.timerStarted || state.isGameOver || state.isPaused) return;
    state.timerStarted = true;
    state.timerLastTickAt = nowMs();
    startTimerInterval();
  }

  function startTimerInterval() {
    stopTimerInterval();
    if (state.timerStarted && !state.isPaused && !state.isGameOver && state.view === 'game') {
      state.timerLastTickAt = nowMs();
    }
    state.timerInterval = window.setInterval(() => {
      if (!state.isPaused && !state.isGameOver && state.view === 'game') {
        const prevSeconds = state.elapsedSeconds;
        syncElapsedTime();
        if (state.elapsedSeconds !== prevSeconds) {
          el.hudTimer.textContent = formatTime(state.elapsedSeconds);
        }
      }
    }, 250);
  }

  function stopTimerInterval() {
    if (state.timerInterval !== null) {
      window.clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function clearMismatchTimer() {
    if (state.mismatchTimeoutId !== null) {
      window.clearTimeout(state.mismatchTimeoutId);
      state.pendingTimeouts.delete(state.mismatchTimeoutId);
      state.mismatchTimeoutId = null;
    }
  }

  function resolveMismatchPair() {
    const pair = state.mismatchPair;
    clearMismatchTimer();
    state.mismatchRemainingMs = 0;
    state.mismatchStartedAt = null;
    state.mismatchPair = null;
    if (!pair) return;
    const [first, second] = pair;
    first.el.classList.remove('is-flipped', 'mismatch-shake');
    second.el.classList.remove('is-flipped', 'mismatch-shake');
    first.el.setAttribute('aria-pressed', 'false');
    second.el.setAttribute('aria-pressed', 'false');
    first.el.setAttribute('aria-label', `Card ${first.index + 1}, face down`);
    second.el.setAttribute('aria-label', `Card ${second.index + 1}, face down`);
    state.flipped = [];
    state.isLocked = false;
  }

  function scheduleMismatchFlip(delayMs) {
    clearMismatchTimer();
    const safeDelay = Math.max(0, delayMs);
    state.mismatchRemainingMs = safeDelay;
    state.mismatchStartedAt = nowMs();
    state.mismatchTimeoutId = scheduleTimeout(() => {
      state.mismatchTimeoutId = null;
      resolveMismatchPair();
    }, safeDelay);
  }

  /* ======================== PERSISTENCE HELPERS ======================== */
  function savePreferences() {
    Storage.save({
      soundEnabled: state.soundEnabled,
      selectedDifficulty: state.difficulty,
      selectedCategory: state.category,
      bestRecords: state.bestRecords,
    });
  }

  function announce(message) {
    if (!el.announcer) return;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.announce === 'function') {
      window.GPG.a11y.announce(el.announcer, message);
      return;
    }
    if (state.announceTimeoutId !== null) {
      window.clearTimeout(state.announceTimeoutId);
      state.announceTimeoutId = null;
    }
    el.announcer.textContent = '';
    state.announceTimeoutId = window.setTimeout(() => {
      state.announceTimeoutId = null;
      if (el.announcer) el.announcer.textContent = message;
    }, 20);
  }

  /* ======================== SOUND UI SYNC ======================== */
  function updateSoundUI() {
    Sound.enabled = state.soundEnabled;
    const icon = state.soundEnabled ? '🔊' : '🔇';
    const label = state.soundEnabled ? 'Sound ON' : 'Sound OFF';

    el.btnMenuSound.setAttribute('aria-pressed', String(state.soundEnabled));
    el.btnMenuSound.querySelector('.sound-icon').textContent = icon;
    el.btnMenuSound.querySelector('.sound-label').textContent = label;

    el.btnGameSound.setAttribute('aria-pressed', String(state.soundEnabled));
    el.btnGameSound.setAttribute('aria-label', label);
    el.btnGameSound.querySelector('.sound-icon').textContent = icon;
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    updateSoundUI();
    savePreferences();
    if (state.soundEnabled) Sound.click();
    announce(state.soundEnabled ? 'Sound turned on' : 'Sound turned off');
  }

  /* ======================== MENU SELECTORS ======================== */
  function syncMenuSelectors() {
    el.difficultyOptions.querySelectorAll('[data-difficulty]').forEach((btn) => {
      const selected = btn.dataset.difficulty === state.difficulty;
      btn.setAttribute('aria-checked', String(selected));
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
    el.categoryOptions.querySelectorAll('[data-category]').forEach((btn) => {
      const selected = btn.dataset.category === state.category;
      btn.setAttribute('aria-checked', String(selected));
      btn.setAttribute('tabindex', selected ? '0' : '-1');
    });
  }

  function setupRadioGroup(container, itemSelector) {
    if (!container) return;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.setupRovingGroup === 'function') {
      window.GPG.a11y.setupRovingGroup(container, itemSelector);
      return;
    }
    container.addEventListener('keydown', (e) => {
      const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
      if (!keys.includes(e.key)) return;
      const items = Array.from(container.querySelectorAll(itemSelector)).filter((node) => !node.disabled);
      if (!items.length) return;
      const curIdx = items.indexOf(document.activeElement);
      if (curIdx === -1) return;
      e.preventDefault();
      let nextIdx = curIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (curIdx + 1) % items.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (curIdx - 1 + items.length) % items.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;
      items.forEach((node, idx) => node.setAttribute('tabindex', idx === nextIdx ? '0' : '-1'));
      const target = items[nextIdx];
      target.focus();
      target.click();
    });
  }

  function selectDifficulty(diffId) {
    if (!DIFFICULTIES[diffId]) return;
    state.difficulty = diffId;
    syncMenuSelectors();
    savePreferences();
    Sound.click();
  }

  function selectCategory(catId) {
    if (!CATEGORIES[catId]) return;
    state.category = catId;
    syncMenuSelectors();
    savePreferences();
    Sound.click();
  }

  /* ======================== RESPONSIVE BOARD LAYOUT ======================== */
  function computeBoardLayout() {
    if (state.view !== 'game') return;
    const diff = DIFFICULTIES[state.difficulty];
    const stageRect = el.boardStage.getBoundingClientRect();
    const padX = window.innerWidth <= 480 ? 16 : 28;
    const padY = window.innerHeight <= 520 ? 12 : 24;
    const availW = Math.max(200, stageRect.width - padX);
    const availH = Math.max(200, stageRect.height - padY);

    // Choose optimal orientation for non-square grids (e.g. 4x3 -> 3x4 on portrait)
    let cols = diff.cols;
    let rows = diff.rows;
    if (cols !== rows && availH > availW * 1.06) {
      cols = diff.rows;
      rows = diff.cols;
    }

    state.cols = cols;
    state.rows = rows;

    const maxDim = Math.max(cols, rows);
    const gap = Math.min(12, Math.max(5, Math.floor(Math.min(availW, availH) / (maxDim * 7.2))));

    // Ideal card aspect ratio: slightly taller than wide (notebook card feel)
    const targetAspect = 0.86;
    const maxCardW = (availW - gap * (cols - 1)) / cols;
    const maxCardH = (availH - gap * (rows - 1)) / rows;

    let cardW = Math.min(maxCardW, maxCardH * targetAspect);
    let cardH = cardW / targetAspect;

    // On very wide/tall screens allow gentle stretch toward square so we use space well
    if (cardH < maxCardH * 0.82) {
      cardH = Math.min(maxCardH, cardW * 1.24);
    }
    if (cardW < maxCardW * 0.82 && cols <= 4 && rows <= 4) {
      cardW = Math.min(maxCardW, cardH * 1.02);
    }

    // Clamp sensible max size on huge desktops
    const maxAllowed = diff.id === 'expert' ? 112 : diff.id === 'hard' ? 132 : 152;
    if (cardW > maxAllowed) {
      const ratio = maxAllowed / cardW;
      cardW = maxAllowed;
      cardH = Math.min(cardH * ratio, maxAllowed * 1.18);
    }

    const totalW = Math.floor(cardW * cols + gap * (cols - 1));
    const totalH = Math.floor(cardH * rows + gap * (rows - 1));
    const minSide = Math.min(cardW, cardH);

    const symbolSize = Math.max(18, Math.min(58, Math.round(minSide * 0.48)));
    const labelSize = Math.max(9, Math.min(13, Math.round(minSide * 0.125)));

    el.cardGrid.style.width = `${totalW}px`;
    el.cardGrid.style.height = `${totalH}px`;
    el.cardGrid.style.setProperty('--board-cols', String(cols));
    el.cardGrid.style.setProperty('--board-rows', String(rows));
    el.cardGrid.style.setProperty('--board-gap', `${gap}px`);
    el.cardGrid.style.setProperty('--card-symbol-size', `${symbolSize}px`);
    el.cardGrid.style.setProperty('--card-label-size', `${labelSize}px`);

    el.cardGrid.classList.toggle('compact-cards', minSide < 70);
  }

  function scheduleResize() {
    if (state.resizeRaf !== null) return;
    state.resizeRaf = requestAnimationFrame(() => {
      state.resizeRaf = null;
      computeBoardLayout();
      if (Confetti.rafId !== null) {
        Confetti.resize();
      }
    });
  }

  /* ======================== CARD RENDERING ======================== */
  function createCardSymbolHTML(item) {
    if (item.kind === 'svg') {
      const body = SHAPE_SVGS[item.value] || SHAPE_SVGS.circle;
      return `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
    }
    if (item.kind === 'god') {
      const gods = window.GPMM_GODS_SVGS || {};
      const body = gods[item.value] || '';
      return `<svg class="god-svg" viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
    }
    if (item.kind === 'glyph') {
      const cls = [
        'card-glyph',
        item.script === 'mr' ? 'card-glyph-mr' : '',
        item.script === 'lower' ? 'card-glyph-lower' : '',
        item.value.length >= 2 ? 'card-glyph-wide' : '',
      ].filter(Boolean).join(' ');
      const color = item.color || '#1d2b53';
      return `<span class="${cls}" style="color:${color}" aria-hidden="true">${item.value}</span>`;
    }
    return `<span aria-hidden="true">${item.value}</span>`;
  }

  function renderBoard() {
    const diff = DIFFICULTIES[state.difficulty];
    const cat = CATEGORIES[state.category];
    state.deck = buildDeck(state.category, diff.pairs);
    state.cardElements = [];

    const fragment = document.createDocumentFragment();
    state.deck.forEach((entry, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'memory-card';
      btn.dataset.index = String(idx);
      btn.dataset.pairId = String(entry.pairId);
      btn.setAttribute('aria-label', `Card ${idx + 1}, face down`);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML =
        '<div class="memory-card-inner">' +
          '<div class="card-face card-back">' +
            '<span class="card-back-mark" aria-hidden="true">?</span>' +
          '</div>' +
          '<div class="card-face card-front">' +
            `<div class="card-symbol">${createCardSymbolHTML(entry.item)}</div>` +
            `<span class="card-label">${entry.item.label}</span>` +
          '</div>' +
        '</div>';

      fragment.appendChild(btn);
      state.cardElements.push(btn);
    });

    el.cardGrid.innerHTML = '';
    el.cardGrid.appendChild(fragment);
    el.cardGrid.classList.remove('is-paused');

    el.hudDifficulty.textContent = `${diff.label} ${diff.cols}×${diff.rows}`;
    el.hudCategory.textContent = `${cat.icon} ${cat.label}`;
    updateHud();
    computeBoardLayout();
  }

  function updateHud() {
    const diff = DIFFICULTIES[state.difficulty];
    el.hudMoves.textContent = String(state.moves);
    el.hudPairs.textContent = `${state.matchedCount}/${diff.pairs}`;
    el.hudTimer.textContent = formatTime(state.elapsedSeconds);
    el.hudScore.textContent = `Score: ${state.score}`;
  }

  function showStreakToast(text) {
    if (state.streakToastTimeout !== null) {
      window.clearTimeout(state.streakToastTimeout);
      state.pendingTimeouts.delete(state.streakToastTimeout);
      state.streakToastTimeout = null;
    }
    el.streakToast.textContent = text;
    el.streakToast.classList.remove('hidden');
    // Restart animation cleanly
    el.streakToast.style.animation = 'none';
    void el.streakToast.offsetWidth;
    el.streakToast.style.animation = '';
    state.streakToastTimeout = scheduleTimeout(() => {
      el.streakToast.classList.add('hidden');
      state.streakToastTimeout = null;
    }, 1250);
  }

  /* ======================== GAME LIFECYCLE ======================== */
  function showScreen(target) {
    state.view = target;
    if (target === 'game') {
      el.menuScreen.classList.add('hidden');
      el.gameScreen.classList.remove('hidden');
      el.body.classList.add('in-game');
    } else {
      el.gameScreen.classList.add('hidden');
      el.menuScreen.classList.remove('hidden');
      el.body.classList.remove('in-game');
    }
  }

  function startNewGame() {
    clearAllTimeouts();
    stopTimerInterval();
    Confetti.stop();
    closeAllModals();

    state.flipped = [];
    state.matchedCount = 0;
    state.moves = 0;
    state.streak = 0;
    state.score = 0;
    state.elapsedMs = 0;
    state.elapsedSeconds = 0;
    state.timerLastTickAt = null;
    state.timerStarted = false;
    state.isPaused = false;
    state.isLocked = false;
    state.isGameOver = false;
    state.focusedCardIndex = 0;

    setPauseUI(false);
    el.streakToast.classList.add('hidden');

    showScreen('game');
    renderBoard();

    announce(`New ${DIFFICULTIES[state.difficulty].label} game with ${CATEGORIES[state.category].label}. Tap any card to start.`);
    if (state.cardElements[0]) {
      state.cardElements[0].focus({ preventScroll: true });
    }
  }

  function returnToMenu() {
    clearAllTimeouts();
    stopTimerInterval();
    Confetti.stop();
    closeAllModals();
    state.isPaused = false;
    state.isLocked = false;
    state.flipped = [];
    state.elapsedMs = 0;
    state.elapsedSeconds = 0;
    state.timerLastTickAt = null;
    state.timerStarted = false;
    setPauseUI(false);
    el.cardGrid.classList.remove('is-paused');
    syncMenuSelectors();
    showScreen('menu');
  }

  function isGameActiveWithProgress() {
    return state.view === 'game' && !state.isGameOver && state.moves > 0;
  }

  function requestLeaveToMenu() {
    if (isGameActiveWithProgress()) {
      openConfirm({
        title: 'Leave Current Game?',
        message: 'Your current match progress and timer will be lost.',
        okLabel: 'Main Menu',
        cancelLabel: 'Keep Playing',
        onConfirm: () => returnToMenu(),
      });
    } else {
      Sound.click();
      returnToMenu();
    }
  }

  function requestRestart() {
    if (isGameActiveWithProgress()) {
      openConfirm({
        title: 'Restart Game?',
        message: 'All flipped cards and your current timer will reset.',
        okLabel: 'Restart',
        cancelLabel: 'Keep Playing',
        onConfirm: () => startNewGame(),
      });
    } else {
      Sound.click();
      startNewGame();
    }
  }

  function setPauseUI(paused) {
    el.btnPause.setAttribute('aria-pressed', String(paused));
    el.btnPause.setAttribute('aria-label', paused ? 'Resume Game' : 'Pause Game');
    el.btnPause.querySelector('.icon-pause').classList.toggle('hidden', paused);
    el.btnPause.querySelector('.icon-play').classList.toggle('hidden', !paused);
    el.pauseOverlay.classList.toggle('hidden', !paused);
    el.cardGrid.classList.toggle('is-paused', paused);
  }

  function togglePause(forceState) {
    if (state.view !== 'game' || state.isGameOver) return;
    const next = typeof forceState === 'boolean' ? forceState : !state.isPaused;
    if (next === state.isPaused) return;
    if (next) {
      syncElapsedTime();
      state.timerLastTickAt = null;
      stopTimerInterval();
      if (state.mismatchPair && state.mismatchTimeoutId !== null) {
        const elapsed = state.mismatchStartedAt !== null ? Math.max(0, nowMs() - state.mismatchStartedAt) : 0;
        state.mismatchRemainingMs = Math.max(0, state.mismatchRemainingMs - elapsed);
        state.mismatchStartedAt = null;
        clearMismatchTimer();
      }
      state.isPaused = true;
      setPauseUI(true);
      activateFocusTrap(el.pauseOverlay, el.btnResume);
    } else {
      state.isPaused = false;
      setPauseUI(false);
      deactivateFocusTrap(el.pauseOverlay, { restore: false });
      if (state.timerStarted) {
        state.timerLastTickAt = nowMs();
        startTimerInterval();
      }
      if (state.mismatchPair && state.mismatchTimeoutId === null) {
        scheduleMismatchFlip(state.mismatchRemainingMs);
      }
      if (state.cardElements[state.focusedCardIndex]) {
        state.cardElements[state.focusedCardIndex].focus({ preventScroll: true });
      }
    }
    Sound.click();
    announce(next ? 'Game paused' : 'Game resumed');
  }

  /* ======================== CARD INTERACTION ======================== */
  function handleCardClick(cardEl) {
    if (!cardEl || state.view !== 'game' || state.isPaused || state.isLocked || state.isGameOver) return;
    if (
      cardEl.classList.contains('is-matched') ||
      cardEl.classList.contains('is-flipped') ||
      cardEl.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }
    if (state.flipped.length >= 2) return;

    const index = Number(cardEl.dataset.index);
    const entry = state.deck[index];
    if (!entry) return;

    state.focusedCardIndex = index;
    startTimerIfNeeded();

    cardEl.classList.add('is-flipped');
    cardEl.setAttribute('aria-pressed', 'true');
    cardEl.setAttribute('aria-label', `Card ${index + 1}, ${entry.item.label}`);
    Sound.flip();

    state.flipped.push({ index, pairId: entry.pairId, el: cardEl, label: entry.item.label });

    if (state.flipped.length === 2) {
      state.moves += 1;
      el.hudMoves.textContent = String(state.moves);
      evaluatePair();
    }
  }

  function evaluatePair() {
    const [first, second] = state.flipped;
    state.isLocked = true;

    if (first.pairId === second.pairId) {
      state.matchedCount += 1;
      state.streak += 1;
      const streakBonus = state.streak >= 2 ? (state.streak - 1) * 40 : 0;
      state.score += 100 + streakBonus;

      first.el.classList.add('is-matched', 'match-pop');
      second.el.classList.add('is-matched', 'match-pop');
      first.el.setAttribute('aria-disabled', 'true');
      second.el.setAttribute('aria-disabled', 'true');
      first.el.setAttribute('aria-label', `Matched pair: ${first.label}`);
      second.el.setAttribute('aria-label', `Matched pair: ${second.label}`);

      Sound.match(state.streak);
      updateHud();

      if (state.streak >= 2) {
        showStreakToast(`${state.streak}× Streak! +${100 + streakBonus}`);
      }
      announce(`Matched ${first.label}! ${state.matchedCount} of ${DIFFICULTIES[state.difficulty].pairs} pairs found.`);

      scheduleTimeout(() => {
        first.el.classList.remove('match-pop');
        second.el.classList.remove('match-pop');
      }, MATCH_POP_DURATION_MS);

      state.flipped = [];
      state.isLocked = false;

      if (state.matchedCount === DIFFICULTIES[state.difficulty].pairs) {
        handleWin();
      }
    } else {
      state.streak = 0;
      first.el.classList.add('mismatch-shake');
      second.el.classList.add('mismatch-shake');
      Sound.mismatch();
      announce(`No match. ${first.label} and ${second.label}.`);

      state.mismatchPair = [first, second];
      scheduleMismatchFlip(MISMATCH_DELAY_MS);
    }
  }

  function handleWin() {
    syncElapsedTime();
    state.timerLastTickAt = null;
    state.isGameOver = true;
    stopTimerInterval();

    const diff = DIFFICULTIES[state.difficulty];
    const stars = calculateStars(diff, state.moves);
    const timeBonus = calculateTimeBonus(diff.pairs, state.elapsedSeconds);
    const moveBonus = Math.max(0, (diff.pairs * 2 - state.moves) * 15);
    const finalScore = state.score + timeBonus + moveBonus;
    state.score = finalScore;
    updateHud();

    // Update optional best records
    const prev = state.bestRecords[diff.id] || null;
    const isNewBestTime = !prev || state.elapsedSeconds < prev.bestTime;
    const isNewBestMoves = !prev || state.moves < prev.bestMoves;
    const isNewBestScore = !prev || finalScore > prev.bestScore;
    const isAnyNewRecord = !prev || isNewBestTime || isNewBestMoves || isNewBestScore;

    state.bestRecords[diff.id] = {
      bestTime: prev ? Math.min(prev.bestTime, state.elapsedSeconds) : state.elapsedSeconds,
      bestMoves: prev ? Math.min(prev.bestMoves, state.moves) : state.moves,
      bestScore: prev ? Math.max(prev.bestScore, finalScore) : finalScore,
      bestStars: prev ? Math.max(prev.bestStars || 1, stars) : stars,
    };
    savePreferences();

    const titles = {
      3: 'Memory Master!',
      2: 'Great Job!',
      1: 'Well Done!',
    };
    const messages = {
      3: `Super sharp! You cleared ${diff.label} in just ${state.moves} moves.`,
      2: `Awesome matching! Try ${diff.threeStarMax} moves or fewer for 3 stars.`,
      1: `Every pair found on ${diff.label}! Play again to beat your record.`,
    };

    scheduleTimeout(() => {
      Sound.win();
      Confetti.burst();

      el.winTitle.textContent = titles[stars];
      el.winMessage.textContent = messages[stars];
      el.winTime.textContent = formatTime(state.elapsedSeconds);
      el.winMoves.textContent = String(state.moves);
      el.winScore.textContent = String(finalScore);
      el.winRecordBadge.classList.toggle('hidden', !isAnyNewRecord);

      const bestNow = state.bestRecords[diff.id];
      el.winMetaNote.textContent =
        `Best on ${diff.label}: ${formatTime(bestNow.bestTime)} · ${bestNow.bestMoves} moves · ${bestNow.bestScore} pts`;

      const starEls = el.winStars.querySelectorAll('.star');
      starEls.forEach((starEl, i) => {
        starEl.classList.remove('earned');
        if (i < stars) {
          scheduleTimeout(() => starEl.classList.add('earned'), 140 * (i + 1));
        }
      });

      openModal('win-modal', el.btnPlayAgain);
      announce(`Congratulations! ${titles[stars]} ${stars} stars, time ${formatTime(state.elapsedSeconds)}, ${state.moves} moves.`);
    }, WIN_MODAL_DELAY_MS);
  }

  /* ======================== MODALS & FOCUS MANAGEMENT ======================== */
  const FALLBACK_FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function getFocusableElements(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FALLBACK_FOCUSABLE)).filter(
      (node) => !node.hidden && node.offsetParent !== null && node.getAttribute('aria-hidden') !== 'true'
    );
  }

  function engageTrap(container, initialFocus) {
    releaseActiveTrap();
    if (!container) return;
    if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.trapFocus === 'function') {
      state.activeTrap = window.GPG.a11y.trapFocus(container, {
        initialFocus: initialFocus || undefined,
        restoreFocus: null,
      });
      return;
    }
    const items = getFocusableElements(container);
    const target = (initialFocus && !initialFocus.disabled ? initialFocus : null) || items[0] || container;
    if (target && typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus();
      }
    }
    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      const focusables = getFocusableElements(container);
      if (!focusables.length) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !container.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !container.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    state.activeTrap = () => document.removeEventListener('keydown', onKeyDown, true);
  }

  function releaseActiveTrap() {
    if (typeof state.activeTrap === 'function') {
      const cleanup = state.activeTrap;
      state.activeTrap = null;
      cleanup();
    } else if (window.GPG && window.GPG.a11y && typeof window.GPG.a11y.releaseFocus === 'function') {
      window.GPG.a11y.releaseFocus();
    }
  }

  function activateFocusTrap(container, initialFocus) {
    if (!container) return;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const existingIdx = state.focusStack.findIndex((entry) => entry.container === container);
    if (existingIdx !== -1) {
      state.focusStack.splice(existingIdx, 1);
    }
    state.focusStack.push({ container, restoreFocus: prevFocus });
    engageTrap(container, initialFocus);
  }

  function deactivateFocusTrap(container, { restore = true } = {}) {
    const idx = state.focusStack.findIndex((entry) => entry.container === container);
    if (idx === -1) return;
    const [removed] = state.focusStack.splice(idx, 1);
    const isTop = idx === state.focusStack.length;
    if (!isTop) return;

    releaseActiveTrap();
    const restoreEl = restore && removed && removed.restoreFocus && removed.restoreFocus.isConnected && !removed.restoreFocus.disabled
      ? removed.restoreFocus
      : null;

    if (state.focusStack.length > 0) {
      const nextEntry = state.focusStack[state.focusStack.length - 1];
      const nextInitial = restoreEl && nextEntry.container.contains(restoreEl) ? restoreEl : null;
      engageTrap(nextEntry.container, nextInitial);
    } else if (restoreEl && typeof restoreEl.focus === 'function') {
      try {
        restoreEl.focus({ preventScroll: true });
      } catch {
        restoreEl.focus();
      }
    }
  }

  function clearFocusStack() {
    state.focusStack = [];
    releaseActiveTrap();
  }

  function openModal(modalId, initialFocus) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('hidden');
    activateFocusTrap(modal, initialFocus);
  }

  function closeModal(modalId, { restore = true } = {}) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const wasOpen = !modal.classList.contains('hidden');
    modal.classList.add('hidden');
    if (modalId === 'win-modal') {
      Confetti.stop();
    }
    if (modalId === 'confirm-modal') {
      state.confirmCallback = null;
    }
    if (wasOpen) {
      deactivateFocusTrap(modal, { restore });
    }
  }

  function closeAllModals() {
    ['confirm-modal', 'scores-modal', 'howto-modal', 'win-modal'].forEach((id) => closeModal(id, { restore: false }));
    clearFocusStack();
  }

  function hasOpenModal() {
    return ['win-modal', 'howto-modal', 'scores-modal', 'confirm-modal'].some(
      (id) => !document.getElementById(id).classList.contains('hidden')
    );
  }

  function openConfirm({ title, message, okLabel, cancelLabel, onConfirm }) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.btnConfirmOk.textContent = okLabel;
    el.btnConfirmCancel.textContent = cancelLabel;
    state.confirmCallback = onConfirm;
    openModal('confirm-modal', el.btnConfirmCancel);
  }

  function renderScoresTable() {
    let html =
      '<table class="scores-table">' +
        '<thead><tr><th>Mode</th><th>Best Time</th><th>Moves</th><th>Score</th><th>Stars</th></tr></thead>' +
        '<tbody>';

    let hasAny = false;
    DIFFICULTY_ORDER.forEach((id) => {
      const diff = DIFFICULTIES[id];
      const rec = state.bestRecords[id];
      if (rec) {
        hasAny = true;
        const starsText = '★'.repeat(rec.bestStars || 1) + '☆'.repeat(3 - (rec.bestStars || 1));
        html +=
          `<tr>` +
            `<td>${diff.label} <span class="chip-meta">${diff.cols}×${diff.rows}</span></td>` +
            `<td class="stat-mono">${formatTime(rec.bestTime)}</td>` +
            `<td>${rec.bestMoves}</td>` +
            `<td>${rec.bestScore}</td>` +
            `<td class="scores-stars" aria-label="${rec.bestStars || 1} out of 3 stars">${starsText}</td>` +
          `</tr>`;
      } else {
        html +=
          `<tr>` +
            `<td>${diff.label} <span class="chip-meta">${diff.cols}×${diff.rows}</span></td>` +
            `<td class="scores-empty">—</td>` +
            `<td class="scores-empty">—</td>` +
            `<td class="scores-empty">—</td>` +
            `<td class="scores-empty">—</td>` +
          `</tr>`;
      }
    });

    html += '</tbody></table>';
    el.scoresTableWrap.innerHTML = html;
    el.btnResetScores.disabled = !hasAny;
  }

  /* ======================== KEYBOARD NAVIGATION ======================== */
  function handleKeyDown(e) {
    const key = e.key;

    if (key === 'Escape') {
      if (!el.confirmModal.classList.contains('hidden')) {
        closeModal('confirm-modal');
        return;
      }
      if (!el.howtoModal.classList.contains('hidden')) {
        closeModal('howto-modal');
        return;
      }
      if (!el.scoresModal.classList.contains('hidden')) {
        closeModal('scores-modal');
        return;
      }
      if (state.view === 'game' && !state.isGameOver && el.winModal.classList.contains('hidden')) {
        togglePause();
        return;
      }
    }

    if (hasOpenModal()) return;

    if (key === 'm' || key === 'M') {
      toggleSound();
      return;
    }

    if (state.view !== 'game') return;

    if (key === 'p' || key === 'P') {
      e.preventDefault();
      togglePause();
      return;
    }

    if (key === 'r' || key === 'R') {
      e.preventDefault();
      requestRestart();
      return;
    }

    if (state.isPaused || state.isGameOver) return;

    // Arrow key navigation across the visible card grid
    const arrowKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    if (arrowKeys.includes(key)) {
      const total = state.cardElements.length;
      if (!total) return;
      e.preventDefault();

      const active = document.activeElement;
      const currentIdx = active && active.classList.contains('memory-card')
        ? Number(active.dataset.index)
        : state.focusedCardIndex;

      let nextIdx = currentIdx;
      const cols = state.cols;
      if (key === 'ArrowRight') nextIdx = (currentIdx + 1) % total;
      if (key === 'ArrowLeft') nextIdx = (currentIdx - 1 + total) % total;
      if (key === 'ArrowDown') nextIdx = currentIdx + cols < total ? currentIdx + cols : currentIdx % cols;
      if (key === 'ArrowUp') {
        if (currentIdx - cols >= 0) {
          nextIdx = currentIdx - cols;
        } else {
          const col = currentIdx % cols;
          const lastRowStart = Math.floor((total - 1) / cols) * cols;
          nextIdx = Math.min(total - 1, lastRowStart + col);
        }
      }

      state.focusedCardIndex = nextIdx;
      state.cardElements[nextIdx].focus({ preventScroll: true });
    }
  }

  /* ======================== EVENT BINDING ======================== */
  function bindEvents() {
    // Early Web Audio unlock on first user gesture
    const onFirstGesture = () => {
      if (Sound.unlock()) {
        document.removeEventListener('pointerdown', onFirstGesture);
        document.removeEventListener('keydown', onFirstGesture);
      }
    };
    document.addEventListener('pointerdown', onFirstGesture, { passive: true });
    document.addEventListener('keydown', onFirstGesture, { passive: true });

    // Roving keyboard access for menu radiogroups
    setupRadioGroup(el.difficultyOptions, '[data-difficulty]');
    setupRadioGroup(el.categoryOptions, '[data-category]');

    el.difficultyOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-difficulty]');
      if (btn) selectDifficulty(btn.dataset.difficulty);
    });

    el.categoryOptions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-category]');
      if (btn) selectCategory(btn.dataset.category);
    });

    el.btnPlay.addEventListener('click', () => {
      Sound.click();
      startNewGame();
    });

    el.btnHowToPlay.addEventListener('click', () => {
      Sound.click();
      openModal('howto-modal');
    });

    el.btnBestScores.addEventListener('click', () => {
      Sound.click();
      renderScoresTable();
      openModal('scores-modal');
    });

    el.btnMenuSound.addEventListener('click', toggleSound);
    el.btnGameSound.addEventListener('click', toggleSound);

    el.btnHome.addEventListener('click', requestLeaveToMenu);
    el.btnPause.addEventListener('click', () => togglePause());
    el.btnRestart.addEventListener('click', requestRestart);

    el.btnResume.addEventListener('click', () => togglePause(false));
    el.btnPauseRestart.addEventListener('click', () => {
      requestRestart();
    });
    el.btnPauseMenu.addEventListener('click', () => {
      requestLeaveToMenu();
    });

    el.cardGrid.addEventListener('click', (e) => {
      const cardEl = e.target.closest('.memory-card');
      if (cardEl) handleCardClick(cardEl);
    });

    el.btnPlayAgain.addEventListener('click', () => {
      Sound.click();
      startNewGame();
    });

    el.btnChangeDifficulty.addEventListener('click', () => {
      Sound.click();
      returnToMenu();
      const firstDiff = el.difficultyOptions.querySelector(`[data-difficulty="${state.difficulty}"]`);
      if (firstDiff) firstDiff.focus({ preventScroll: true });
    });

    el.btnWinMenu.addEventListener('click', () => {
      Sound.click();
      returnToMenu();
    });

    el.btnResetScores.addEventListener('click', () => {
      Sound.click();
      openConfirm({
        title: 'Clear Best Scores?',
        message: 'This will remove all saved times, moves, and star records.',
        okLabel: 'Clear All',
        cancelLabel: 'Cancel',
        onConfirm: () => {
          state.bestRecords = {};
          savePreferences();
          renderScoresTable();
          announce('Best scores cleared');
          const doneBtn = el.scoresModal.querySelector('[data-close-modal="scores-modal"]');
          if (doneBtn) doneBtn.focus({ preventScroll: true });
        },
      });
    });

    el.btnConfirmCancel.addEventListener('click', () => {
      Sound.click();
      closeModal('confirm-modal');
    });

    el.btnConfirmOk.addEventListener('click', () => {
      const cb = state.confirmCallback;
      closeModal('confirm-modal');
      Sound.click();
      if (typeof cb === 'function') cb();
    });

    // Generic modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.click();
        closeModal(btn.dataset.closeModal);
      });
    });

    ['howto-modal', 'scores-modal', 'confirm-modal'].forEach((id) => {
      const backdrop = document.getElementById(id);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          closeModal(id);
        }
      });
    });

    // Responsive resize & orientation handling
    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('orientationchange', scheduleResize, { passive: true });

    // Auto-pause when tab/app goes into background during an active game
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.view === 'game' && state.timerStarted && !state.isGameOver && !state.isPaused) {
        togglePause(true);
      }
    });

    // Warn before accidental browser tab close during active game
    window.addEventListener('beforeunload', (e) => {
      if (isGameActiveWithProgress()) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    document.addEventListener('keydown', handleKeyDown);
  }

  /* ======================== INITIALIZATION ======================== */
  function init() {
    Confetti.init(el.confettiCanvas);
    updateSoundUI();
    syncMenuSelectors();
    bindEvents();
  }

  init();
})();
