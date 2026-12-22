/* ============================================================================
   Typing Master — Virtual Laptop Keyboard Engine (js/keyboard.js)
   Accurate 16-unit proportional ANSI laptop keyboard layout with:
   - Function Row (Esc, F1–F12, PrtSc*, Ins*, Del)
   - Number Row (` 1–0 - = Backspace Home)
   - Alphabet Rows (A–Z, punctuation, Tab, Caps, Enter, Shift L/R, PgUp/PgDn/End)
   - Control & Arrow Row (Ctrl, Fn*, Win, Alt, Space, Alt, Ctrl, Arrows)
   - English + Marathi key descriptions, finger hints, optional key flags
   - Real-time physical keydown/keyup, Shift/CapsLock state, click/touch input
   ============================================================================ */
(function (window) {
  "use strict";

  const FINGER_NAMES = {
    lp: "Left Pinky",
    lr: "Left Ring Finger",
    lm: "Left Middle Finger",
    li: "Left Index Finger",
    th: "Either Thumb",
    ri: "Right Index Finger",
    rm: "Right Middle Finger",
    rr: "Right Ring Finger",
    rp: "Right Pinky",
    fn: "Any Finger (Top Row)",
    nav: "Right Hand"
  };

  const GROUP_LABELS = {
    fn: "Function Row",
    number: "Number Row",
    alpha: "Alphabet",
    symbol: "Punctuation / Symbol",
    control: "Control Key",
    modifier: "Modifier Key",
    nav: "Navigation",
    arrow: "Arrow Keys",
    space: "Spacebar"
  };

  function k(opts) {
    return Object.assign({
      shiftLabel: "",
      width: 1,
      group: "alpha",
      zone: opts.finger || "mod",
      optional: false,
      small: false,
      demo: ""
    }, opts);
  }

  // Helper for alphabet keys
  const ALPHA_INFO = {
    A: { finger: "lp", word: "Apple", mr: "सफरचंद", hand: "left pinky on the home row" },
    B: { finger: "li", word: "Ball", mr: "चेंडू", hand: "left index finger reaching down-right" },
    C: { finger: "lm", word: "Cat", mr: "मांजर", hand: "left middle finger reaching down" },
    D: { finger: "lm", word: "Dog", mr: "कुत्रा", hand: "left middle finger on the home row" },
    E: { finger: "lm", word: "Elephant", mr: "हत्ती", hand: "left middle finger reaching up" },
    F: { finger: "li", word: "Fish", mr: "मासा", hand: "left index finger on the home row (has raised bump!)" },
    G: { finger: "li", word: "Grapes", mr: "द्राक्षे", hand: "left index finger reaching right" },
    H: { finger: "ri", word: "Hat", mr: "टोपी", hand: "right index finger reaching left" },
    I: { finger: "rm", word: "Ice cream", mr: "आईस्क्रीम", hand: "right middle finger reaching up" },
    J: { finger: "ri", word: "Jug", mr: "जग", hand: "right index finger on the home row (has raised bump!)" },
    K: { finger: "rm", word: "Kite", mr: "पतंग", hand: "right middle finger on the home row" },
    L: { finger: "rr", word: "Lion", mr: "सिंह", hand: "right ring finger on the home row" },
    M: { finger: "ri", word: "Mango", mr: "आंबा", hand: "right index finger reaching down-left" },
    N: { finger: "ri", word: "Nest", mr: "घरटे", hand: "right index finger reaching down" },
    O: { finger: "rr", word: "Orange", mr: "संत्रे", hand: "right ring finger reaching up" },
    P: { finger: "rp", word: "Parrot", mr: "पोपट", hand: "right pinky reaching up" },
    Q: { finger: "lp", word: "Queen", mr: "राणी", hand: "left pinky reaching up" },
    R: { finger: "li", word: "Rabbit", mr: "ससा", hand: "left index finger reaching up" },
    S: { finger: "lr", word: "Sun", mr: "सूर्य", hand: "left ring finger on the home row" },
    T: { finger: "li", word: "Tiger", mr: "वाघ", hand: "left index finger reaching up-right" },
    U: { finger: "ri", word: "Umbrella", mr: "छत्री", hand: "right index finger reaching up" },
    V: { finger: "li", word: "Van", mr: "व्हॅन", hand: "left index finger reaching down" },
    W: { finger: "lr", word: "Watch", mr: "घड्याळ", hand: "left ring finger reaching up" },
    X: { finger: "lr", word: "Xylophone", mr: "झायलोफोन", hand: "left ring finger reaching down" },
    Y: { finger: "ri", word: "Yak", mr: "याक", hand: "right index finger reaching up-left" },
    Z: { finger: "lp", word: "Zebra", mr: "झेब्रा", hand: "left pinky reaching down" }
  };

  function alphaKey(ch) {
    const info = ALPHA_INFO[ch];
    return k({
      code: "Key" + ch,
      label: ch,
      char: ch.toLowerCase(),
      shiftChar: ch,
      name: "Letter " + ch,
      group: "alpha",
      finger: info.finger,
      zone: info.finger,
      descEn: `Types lowercase "${ch.toLowerCase()}" or uppercase "${ch}" with Shift/Caps Lock. Press using your ${info.hand}.`,
      descMr: `"${ch.toLowerCase()}" किंवा Shift/Caps Lock सोबत "${ch}" अक्षर टाईप करण्यासाठी वापरली जाते.`,
      demo: `${ch} — ${info.word} (${info.mr})`
    });
  }

  const NUMBER_WORDS = {
    "1": { en: "One", mr: "एक", sym: "!", symName: "Exclamation mark", finger: "lp" },
    "2": { en: "Two", mr: "दोन", sym: "@", symName: "At sign", finger: "lr" },
    "3": { en: "Three", mr: "तीन", sym: "#", symName: "Hash / Number sign", finger: "lm" },
    "4": { en: "Four", mr: "चार", sym: "$", symName: "Dollar sign", finger: "li" },
    "5": { en: "Five", mr: "पाच", sym: "%", symName: "Percent sign", finger: "li" },
    "6": { en: "Six", mr: "सहा", sym: "^", symName: "Caret", finger: "ri" },
    "7": { en: "Seven", mr: "सात", sym: "&", symName: "Ampersand (and)", finger: "ri" },
    "8": { en: "Eight", mr: "आठ", sym: "*", symName: "Asterisk / Star", finger: "rm" },
    "9": { en: "Nine", mr: "नऊ", sym: "(", symName: "Open parenthesis", finger: "rr" },
    "0": { en: "Zero", mr: "शून्य", sym: ")", symName: "Close parenthesis", finger: "rp" }
  };

  function numKey(d) {
    const info = NUMBER_WORDS[d];
    return k({
      code: "Digit" + d,
      label: d,
      shiftLabel: info.sym,
      char: d,
      shiftChar: info.sym,
      name: `Number ${d} (${info.en})`,
      group: "number",
      finger: info.finger,
      zone: info.finger,
      descEn: `Types the digit ${d}. Hold Shift to type "${info.sym}" (${info.symName}).`,
      descMr: `${d} (${info.mr}) हा अंक टाईप करण्यासाठी वापरली जाते. Shift धरून "${info.sym}" चिन्ह टाईप होते.`,
      demo: `${d}  |  Shift + ${d} = ${info.sym}`
    });
  }

  // Exact 16.0-unit rows for razor-straight laptop alignment
  const ROWS = [
    // Row 0: Function Row (sum = 16.0)
    [
      k({ code: "Escape", label: "Esc", width: 1.2, group: "control", finger: "lp", zone: "fn", small: true, name: "Escape (Esc)", descEn: "Cancels a menu, closes popups, or exits full-screen mode.", descMr: "पॉपअप बंद करण्यासाठी, मेनू रद्द करण्यासाठी किंवा गेम थांबवण्यासाठी Esc वापरतात.", demo: "Press Esc to close dialogs" }),
      k({ code: "F1", label: "F1", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F1", descEn: "Usually opens Help inside Windows programs. May double as mute/sleep on some laptops.", descMr: "बहुतेक प्रोग्रॅममध्ये मदत (Help) उघडण्यासाठी वापरली जाते.", demo: "F1 → Help" }),
      k({ code: "F2", label: "F2", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F2", descEn: "Renames a selected file or folder in Windows File Explorer.", descMr: "फाईल किंवा फोल्डरचे नाव बदलण्यासाठी (Rename) वापरली जाते.", demo: "F2 → Rename" }),
      k({ code: "F3", label: "F3", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F3", descEn: "Opens the Search / Find box in many apps and browsers.", descMr: "फाईल किंवा शब्द शोधण्यासाठी (Search) वापरली जाते.", demo: "F3 → Search" }),
      k({ code: "F4", label: "F4", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F4", descEn: "Used with Alt (Alt+F4) to close the active window. Focuses address bar in Explorer.", descMr: "Alt+F4 दाबून चालू विंडो बंद करता येते.", demo: "Alt + F4 → Close Window" }),
      k({ code: "F5", label: "F5", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F5", descEn: "Refreshes (reloads) the current webpage or starts a slideshow in PowerPoint.", descMr: "वेबपेज रिफ्रेश करण्यासाठी किंवा स्लाईडशो सुरू करण्यासाठी वापरतात.", demo: "F5 → Refresh" }),
      k({ code: "F6", label: "F6", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F6", descEn: "Moves the cursor to the browser address bar and jumps between screen panes.", descMr: "ब्राउझरच्या अ‍ॅड्रेस बारमध्ये जाण्यासाठी वापरली जाते.", demo: "F6 → Address Bar" }),
      k({ code: "F7", label: "F7", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F7", descEn: "Checks spelling and grammar in Microsoft Word and Office apps.", descMr: "स्पेलिंग आणि व्याकरण तपासण्यासाठी (Spell Check) वापरतात.", demo: "F7 → Spell Check" }),
      k({ code: "F8", label: "F8", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F8", descEn: "Extends text selection in Word or opens startup options on older Windows PCs.", descMr: "अतिरिक्त निवड (Extend selection) किंवा स्टार्टअप पर्यायांसाठी वापरली जाते.", demo: "F8 → Extend Select" }),
      k({ code: "F9", label: "F9", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F9", descEn: "Updates document fields in Word and recalculates formulas in Excel.", descMr: "Excel मधील सूत्रे पुन्हा तपासण्यासाठी वापरतात.", demo: "F9 → Refresh Fields" }),
      k({ code: "F10", label: "F10", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F10", descEn: "Activates the menu bar of an app; Shift+F10 acts like right-click.", descMr: "मेनू बार उघडण्यासाठी वापरली जाते; Shift+F10 म्हणजे राईट क्लिक.", demo: "Shift + F10 → Context Menu" }),
      k({ code: "F11", label: "F11", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F11", descEn: "Toggles full-screen mode on and off in web browsers.", descMr: "ब्राउझर फुल स्क्रीन करण्यासाठी किंवा बाहेर पडण्यासाठी वापरतात.", demo: "F11 → Full Screen" }),
      k({ code: "F12", label: "F12", width: 1, group: "fn", finger: "fn", zone: "fn", small: true, name: "Function F12", descEn: "Opens Save As in Word or Developer Tools inside web browsers.", descMr: "Word मध्ये Save As किंवा ब्राउझरमध्ये DevTools उघडण्यासाठी वापरतात.", demo: "F12 → Save As / DevTools" }),
      k({ code: "PrintScreen", label: "PrtSc", width: 0.9, group: "nav", finger: "nav", zone: "nav", small: true, optional: true, name: "Print Screen (PrtSc)", descEn: "Takes a screenshot of your screen. Position varies by laptop brand.", descMr: "स्क्रीनचा फोटो (स्क्रीनशॉट) काढण्यासाठी वापरली जाते. लॅपटॉपनुसार जागा बदलते.", demo: "Win + PrtSc → Save Screenshot" }),
      k({ code: "Insert", label: "Ins", width: 0.9, group: "nav", finger: "nav", zone: "nav", small: true, optional: true, name: "Insert (Ins)", descEn: "Switches between Insert and Overtype mode. Often shared with another key on laptops.", descMr: "अक्षर टाकताना पुढे सरकवायचे की बदलायचे (Insert/Overtype) हे ठरवते.", demo: "Ins → Toggle Overtype" }),
      k({ code: "Delete", label: "Del", width: 1.0, group: "nav", finger: "nav", zone: "nav", small: true, name: "Delete (Del)", descEn: "Removes the character to the RIGHT of the cursor or moves selected files to Recycle Bin.", descMr: "कर्सरच्या उजवीकडील अक्षर किंवा निवडलेली फाईल हटवण्यासाठी Delete वापरतात.", demo: "Del → Erase right / Trash" })
    ],
    // Row 1: Number Row (sum = 16.0)
    [
      k({ code: "Backquote", label: "`", shiftLabel: "~", char: "`", shiftChar: "~", width: 1, group: "symbol", finger: "lp", zone: "lp", name: "Backtick / Tilde (` ~)", descEn: "Types a backtick (`) or tilde (~) with Shift. Handy for coding and math.", descMr: "(`) किंवा Shift सोबत (~) चिन्ह टाईप करण्यासाठी वापरली जाते.", demo: "`code`  |  ~approx" }),
      numKey("1"), numKey("2"), numKey("3"), numKey("4"), numKey("5"),
      numKey("6"), numKey("7"), numKey("8"), numKey("9"), numKey("0"),
      k({ code: "Minus", label: "-", shiftLabel: "_", char: "-", shiftChar: "_", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Minus / Underscore (- _)", descEn: "Types a hyphen/minus (-) or underscore (_) with Shift.", descMr: "वजाबाकी/हायफन (-) किंवा Shift सोबत अंडरस्कोर (_) टाईप होते.", demo: "10 - 4 = 6  |  my_file" }),
      k({ code: "Equal", label: "=", shiftLabel: "+", char: "=", shiftChar: "+", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Equals / Plus (= +)", descEn: "Types equals (=) or plus (+) when holding Shift.", descMr: "बरोबर चिन्ह (=) किंवा Shift सोबत बेरीज (+) चिन्ह टाईप होते.", demo: "2 + 2 = 4" }),
      k({ code: "Backspace", label: "⌫ Back", width: 2.0, group: "control", finger: "rp", zone: "mod", small: true, name: "Backspace", descEn: "Erases the character to the LEFT of the cursor — your undo key for typos!", descMr: "कर्सरच्या डावीकडील अक्षर खोडण्यासाठी Backspace वापरली जाते.", demo: "helloo → Backspace → hello" }),
      k({ code: "Home", label: "Home", width: 1.0, group: "nav", finger: "nav", zone: "nav", small: true, name: "Home", descEn: "Jumps the cursor to the very start of the current line.", descMr: "कर्सरला थेट ओळीच्या सुरुवातीला नेण्यासाठी Home वापरतात.", demo: "Home → Start of line" })
    ],
    // Row 2: Top Alpha Row (sum = 16.0)
    [
      k({ code: "Tab", label: "Tab ⇥", width: 1.5, group: "control", finger: "lp", zone: "mod", small: true, name: "Tab", descEn: "Moves forward to the next form field or indents a paragraph evenly.", descMr: "पुढच्या बॉक्समध्ये जाण्यासाठी किंवा ओळीला अंतर (indent) देण्यासाठी Tab वापरतात.", demo: "Name → Tab → Email" }),
      alphaKey("Q"), alphaKey("W"), alphaKey("E"), alphaKey("R"), alphaKey("T"),
      alphaKey("Y"), alphaKey("U"), alphaKey("I"), alphaKey("O"), alphaKey("P"),
      k({ code: "BracketLeft", label: "[", shiftLabel: "{", char: "[", shiftChar: "{", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Left Bracket ([ {)", descEn: "Types square bracket [ or curly brace { with Shift.", descMr: "चौकोनी कंस [ किंवा Shift सोबत { टाईप होते.", demo: "[item]  |  { }" }),
      k({ code: "BracketRight", label: "]", shiftLabel: "}", char: "]", shiftChar: "}", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Right Bracket (] })", descEn: "Types closing square bracket ] or curly brace } with Shift.", descMr: "बंद होणारा कंस ] किंवा Shift सोबत } टाईप होते.", demo: "[item]  |  { }" }),
      k({ code: "Backslash", label: "\\", shiftLabel: "|", char: "\\", shiftChar: "|", width: 1.5, group: "symbol", finger: "rp", zone: "rp", name: "Backslash / Pipe (\\ |)", descEn: "Used in Windows folder paths (C:\\Users) or Shift for pipe symbol |.", descMr: "Windows फाईल पथ (\\) किंवा Shift सोबत उभी रेषा (|) टाईप होते.", demo: "C:\\Documents" }),
      k({ code: "PageUp", label: "PgUp", width: 1.0, group: "nav", finger: "nav", zone: "nav", small: true, name: "Page Up (PgUp)", descEn: "Scrolls up roughly one screen page in documents and websites.", descMr: "दस्तऐवज किंवा वेबपेजवर एक पान वर जाण्यासाठी PgUp वापरतात.", demo: "PgUp → Scroll Up" })
    ],
    // Row 3: Home Row (sum = 16.0)
    [
      k({ code: "CapsLock", label: "Caps", width: 1.75, group: "modifier", finger: "lp", zone: "mod", small: true, name: "Caps Lock", descEn: "Locks capital letters ON or OFF for typing words like INDIA or NASA.", descMr: "सर्व अक्षरे मोठी (CAPITAL) टाईप करण्यासाठी Caps Lock चालू/बंद करतात.", demo: "Caps ON → HELLO WORLD" }),
      alphaKey("A"), alphaKey("S"), alphaKey("D"), alphaKey("F"), alphaKey("G"),
      alphaKey("H"), alphaKey("J"), alphaKey("K"), alphaKey("L"),
      k({ code: "Semicolon", label: ";", shiftLabel: ":", char: ";", shiftChar: ":", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Semicolon / Colon (; :)", descEn: "Types semicolon (;) or colon (:) with Shift. Right pinky home key.", descMr: "अर्धविराम (;) किंवा Shift सोबत अपूर्णविराम (:) टाईप होते.", demo: "10:30 AM  |  a; b" }),
      k({ code: "Quote", label: "'", shiftLabel: "\"", char: "'", shiftChar: "\"", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Apostrophe / Quote (' \")", descEn: "Types single quote/apostrophe (') or double quotes (\") with Shift.", descMr: "एकेरी अवतरण (') किंवा Shift सोबत दुहेरी अवतरण (\") टाईप होते.", demo: "don't  |  \"Hello!\"" }),
      k({ code: "Enter", label: "Enter ↵", width: 2.25, group: "control", finger: "rp", zone: "mod", small: true, name: "Enter (Return)", descEn: "Starts a new line when typing, submits forms, or opens selected files.", descMr: "नवीन ओळ सुरू करण्यासाठी, फॉर्म पाठवण्यासाठी किंवा फाईल उघडण्यासाठी Enter वापरतात.", demo: "Type text → Enter → New line" }),
      k({ code: "PageDown", label: "PgDn", width: 1.0, group: "nav", finger: "nav", zone: "nav", small: true, name: "Page Down (PgDn)", descEn: "Scrolls down roughly one screen page in documents and websites.", descMr: "दस्तऐवज किंवा वेबपेजवर एक पान खाली जाण्यासाठी PgDn वापरतात.", demo: "PgDn → Scroll Down" })
    ],
    // Row 4: Bottom Alpha Row (sum = 16.0)
    [
      k({ code: "ShiftLeft", label: "⇧ Shift", width: 2.25, group: "modifier", finger: "lp", zone: "mod", small: true, name: "Left Shift", descEn: "Hold Shift with another key to type capital letters or upper symbols (! @ #).", descMr: "इतर की सोबत धरून मोठे अक्षर (Capital) किंवा वरचे चिन्ह टाईप करण्यासाठी Shift वापरतात.", demo: "Shift + a = A  |  Shift + 1 = !" }),
      alphaKey("Z"), alphaKey("X"), alphaKey("C"), alphaKey("V"), alphaKey("B"),
      alphaKey("N"), alphaKey("M"),
      k({ code: "Comma", label: ",", shiftLabel: "<", char: ",", shiftChar: "<", width: 1, group: "symbol", finger: "rm", zone: "rm", name: "Comma / Less Than (, <)", descEn: "Adds a pause/comma (,) in sentences or less-than (<) with Shift.", descMr: "स्वल्पविराम (,) किंवा Shift सोबत लहान चिन्ह (<) टाईप होते.", demo: "cat, dog  |  2 < 5" }),
      k({ code: "Period", label: ".", shiftLabel: ">", char: ".", shiftChar: ">", width: 1, group: "symbol", finger: "rr", zone: "rr", name: "Period / Greater Than (. >)", descEn: "Ends a sentence with a full stop (.) or greater-than (>) with Shift.", descMr: "पूर्णविराम (.) किंवा Shift सोबत मोठे चिन्ह (>) टाईप होते.", demo: "I like typing.  |  8 > 3" }),
      k({ code: "Slash", label: "/", shiftLabel: "?", char: "/", shiftChar: "?", width: 1, group: "symbol", finger: "rp", zone: "rp", name: "Slash / Question (? /)", descEn: "Types forward slash (/) or question mark (?) when holding Shift.", descMr: "तिरकी रेषा (/) किंवा Shift सोबत प्रश्नचिन्ह (?) टाईप होते.", demo: "How are you?" }),
      k({ code: "ShiftRight", label: "Shift ⇧", width: 2.75, group: "modifier", finger: "rp", zone: "mod", small: true, name: "Right Shift", descEn: "Use Right Shift with your right pinky when typing capitals with your left hand.", descMr: "डाव्या हाताने मोठी अक्षरे टाईप करताना उजव्या Shift की चा वापर करतात.", demo: "Right Shift + s = S" }),
      k({ code: "End", label: "End", width: 1.0, group: "nav", finger: "nav", zone: "nav", small: true, name: "End", descEn: "Jumps the cursor to the very end of the current line.", descMr: "कर्सरला थेट ओळीच्या शेवटी नेण्यासाठी End वापरतात.", demo: "End → End of line" })
    ],
    // Row 5: Bottom Control + Arrows (sum = 1.25+1+1.1+1.1+5.05+1.1+1.1+1.1+1.1+1.1 = 16.0)
    [
      k({ code: "ControlLeft", label: "Ctrl", width: 1.25, group: "modifier", finger: "lp", zone: "mod", small: true, name: "Control (Left Ctrl)", descEn: "Combined with other keys for shortcuts like Copy (Ctrl+C) and Paste (Ctrl+V).", descMr: "कॉपी (Ctrl+C), पेस्ट (Ctrl+V) यांसारख्या शॉर्टकटसाठी Ctrl वापरतात.", demo: "Ctrl + C → Copy" }),
      k({ code: "Fn", label: "Fn", width: 1.0, group: "modifier", finger: "lp", zone: "mod", small: true, optional: true, name: "Function Modifier (Fn)", descEn: "Hardware-level laptop key used with F1–F12 for brightness, volume, or Wi-Fi. Browsers cannot detect physical Fn presses.", descMr: "ब्राइटनेस व आवाज नियंत्रित करण्यासाठी F1–F12 सोबत Fn वापरतात. ब्राउझर ही की थेट ओळखू शकत नाही.", demo: "Fn + F1–F12 → Hardware Controls" }),
      k({ code: "MetaLeft", label: "Win", width: 1.1, group: "modifier", finger: "th", zone: "mod", small: true, name: "Windows Key", descEn: "Opens the Windows Start menu or runs OS shortcuts like Win+D and Win+E.", descMr: "Windows स्टार्ट मेनू उघडण्यासाठी किंवा Win+E सारख्या शॉर्टकटसाठी वापरतात.", demo: "Win + E → File Explorer" }),
      k({ code: "AltLeft", label: "Alt", width: 1.1, group: "modifier", finger: "th", zone: "mod", small: true, name: "Alt (Left Alt)", descEn: "Alternate modifier used for shortcuts like Alt+Tab (switch windows) and menus.", descMr: "Alt+Tab (विंडो बदलणे) सारख्या शॉर्टकटसाठी Alt की वापरली जाते.", demo: "Alt + Tab → Switch Apps" }),
      k({ code: "Space", label: "Spacebar", char: " ", width: 5.05, group: "space", finger: "th", zone: "space", name: "Spacebar", descEn: "Adds a blank space between words. Press lightly with either thumb!", descMr: "दोन शब्दांमध्ये मोकळी जागा (space) देण्यासाठी अंगठ्याने दाबली जाते.", demo: "ILoveTyping → I Love Typing" }),
      k({ code: "AltRight", label: "Alt", width: 1.1, group: "modifier", finger: "th", zone: "mod", small: true, name: "Alt (Right Alt / AltGr)", descEn: "Right Alt key. On international layouts it types extra symbols (AltGr).", descMr: "उजवी Alt की; काही कीबोर्डवर तिला AltGr म्हणतात व विशेष चिन्हे टाईप होतात.", demo: "Right Alt → Menu / AltGr" }),
      k({ code: "ControlRight", label: "Ctrl", width: 1.1, group: "modifier", finger: "rp", zone: "mod", small: true, name: "Control (Right Ctrl)", descEn: "Right-side Control key for comfortable shortcuts with your left hand.", descMr: "डाव्या हातातील अक्षरांसोबत शॉर्टकट करण्यासाठी उजवी Ctrl की वापरतात.", demo: "Right Ctrl + A → Select All" }),
      k({ code: "ArrowLeft", label: "←", width: 1.1, group: "arrow", finger: "nav", zone: "nav", name: "Left Arrow", descEn: "Moves the cursor left by one character or moves left in games.", descMr: "कर्सरला एक अक्षर डावीकडे नेण्यासाठी वापरली जाते.", demo: "← Move Left" }),
      // Split Up/Down stack placeholder handled in renderer
      { isSplitArrows: true, width: 1.1, keys: [
        k({ code: "ArrowUp", label: "▲", width: 1, group: "arrow", finger: "nav", zone: "nav", name: "Up Arrow", descEn: "Moves the cursor up one line or scrolls upward.", descMr: "कर्सरला एक ओळ वर नेण्यासाठी किंवा वर स्क्रोल करण्यासाठी वापरतात.", demo: "▲ Move Up" }),
        k({ code: "ArrowDown", label: "▼", width: 1, group: "arrow", finger: "nav", zone: "nav", name: "Down Arrow", descEn: "Moves the cursor down one line or scrolls downward.", descMr: "कर्सरला एक ओळ खाली नेण्यासाठी किंवा खाली स्क्रोल करण्यासाठी वापरतात.", demo: "▼ Move Down" })
      ]},
      k({ code: "ArrowRight", label: "→", width: 1.1, group: "arrow", finger: "nav", zone: "nav", name: "Right Arrow", descEn: "Moves the cursor right by one character or moves right in games.", descMr: "कर्सरला एक अक्षर उजवीकडे नेण्यासाठी वापरली जाते.", demo: "→ Move Right" })
    ]
  ];

  // Build flat ordered list + lookup maps
  const ALL_KEYS = [];
  const BY_CODE = {};
  const BY_CHAR = {};

  ROWS.forEach((row) => {
    row.forEach((item) => {
      if (item.isSplitArrows) {
        item.keys.forEach((sk) => {
          ALL_KEYS.push(sk);
          BY_CODE[sk.code] = sk;
        });
      } else {
        ALL_KEYS.push(item);
        BY_CODE[item.code] = item;
        if (item.char !== undefined) {
          BY_CHAR[item.char] = { code: item.code, needsShift: false };
        }
        if (item.shiftChar !== undefined && item.shiftChar !== item.char) {
          BY_CHAR[item.shiftChar] = { code: item.code, needsShift: true };
        }
      }
    });
  });

  // Track modifier / pressed state globally
  const pressedCodes = new Set();
  let shiftActive = false;
  let capsLockOn = false;
  let ctrlActive = false;
  let altActive = false;
  let showColors = true;

  // All mounted keyboard instances
  const instances = [];

  function makeKeyButton(keyObj, isFnRow, onVirtualPress) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "vk-key zone-" + keyObj.zone + (isFnRow ? " fn-row" : "") + (keyObj.small ? " small-lbl" : "");
    btn.style.setProperty("--u", String(keyObj.width));
    btn.setAttribute("data-code", keyObj.code);
    btn.setAttribute("data-group", keyObj.group);
    btn.setAttribute("aria-label", keyObj.name + (keyObj.optional ? " (optional)" : ""));

    if (keyObj.shiftLabel) {
      const sh = document.createElement("span");
      sh.className = "vk-shift-lbl";
      sh.textContent = keyObj.shiftLabel;
      btn.appendChild(sh);
    }

    const main = document.createElement("span");
    main.className = "vk-main-lbl";
    main.textContent = keyObj.label;
    btn.appendChild(main);

    if (keyObj.optional) {
      const star = document.createElement("span");
      star.className = "vk-opt-star";
      star.textContent = "*";
      star.setAttribute("aria-hidden", "true");
      btn.appendChild(star);
    }

    btn.addEventListener("pointerdown", (e) => {
      // Avoid stealing focus from typing inputs on click/tap
      e.preventDefault();
      btn.classList.add("is-pressed");
      if (keyObj.code === "CapsLock") {
        capsLockOn = !capsLockOn;
        syncAllLabels();
      }
      if (typeof onVirtualPress === "function") {
        onVirtualPress(keyObj);
      }
    });
    const release = () => btn.classList.remove("is-pressed");
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);

    return btn;
  }

  function updateInstanceLabels(inst) {
    const chassis = inst.chassis;
    chassis.classList.toggle("show-colors", showColors);

    const capsDot = inst.root.querySelector(".vk-caps-dot");
    const shiftDot = inst.root.querySelector(".vk-shift-dot");
    if (capsDot) capsDot.classList.toggle("on", capsLockOn);
    if (shiftDot) shiftDot.classList.toggle("on", shiftActive);

    const keys = inst.keyEls;
    Object.keys(keys).forEach((code) => {
      const el = keys[code];
      const info = BY_CODE[code];
      if (!info) return;
      const mainLbl = el.querySelector(".vk-main-lbl");
      const shLbl = el.querySelector(".vk-shift-lbl");
      if (!mainLbl) return;

      if (info.group === "alpha") {
        const upper = capsLockOn ? !shiftActive : shiftActive;
        mainLbl.textContent = upper ? info.label : info.label.toLowerCase();
      } else if (info.shiftLabel) {
        mainLbl.textContent = shiftActive ? info.shiftLabel : info.label;
        if (shLbl) shLbl.textContent = shiftActive ? info.label : info.shiftLabel;
      }

      if (code === "CapsLock") {
        el.classList.toggle("is-caps-locked", capsLockOn);
      }
      if (code === "ShiftLeft" || code === "ShiftRight") {
        el.classList.toggle("is-shift-locked", shiftActive);
      }
    });
  }

  function syncAllLabels() {
    instances.forEach(updateInstanceLabels);
  }

  const TMKeyboard = {
    ALL_KEYS,
    BY_CODE,
    BY_CHAR,
    FINGER_NAMES,
    GROUP_LABELS,

    getKeyInfo(code) {
      return BY_CODE[code] || null;
    },

    findCodeForChar(ch) {
      if (ch === "\n" || ch === "\r") return { code: "Enter", needsShift: false };
      return BY_CHAR[ch] || null;
    },

    getModifierState() {
      return {
        shift: shiftActive,
        ctrl: ctrlActive,
        alt: altActive,
        caps: capsLockOn,
        pressedCodes: Array.from(pressedCodes)
      };
    },

    setShowColors(flag) {
      showColors = Boolean(flag);
      syncAllLabels();
    },

    render(container, options) {
      if (!container) return null;
      const opts = options || {};
      container.innerHTML = "";

      const chassis = document.createElement("div");
      chassis.className = "vk-chassis" + (showColors ? " show-colors" : "");
      chassis.setAttribute("role", "group");
      chassis.setAttribute("aria-label", "Interactive virtual laptop keyboard");

      // Status LED header
      const strip = document.createElement("div");
      strip.className = "vk-status-strip";
      strip.innerHTML = `
        <span>Standard Laptop Layout (* = optional / varies by brand)</span>
        <span class="vk-led-group">
          <span class="vk-led-item"><span class="vk-led-dot vk-shift-dot"></span>Shift</span>
          <span class="vk-led-item"><span class="vk-led-dot vk-caps-dot"></span>Caps</span>
        </span>`;
      chassis.appendChild(strip);

      const keyEls = {};

      ROWS.forEach((row, rIdx) => {
        const rowEl = document.createElement("div");
        rowEl.className = "vk-row";
        row.forEach((item) => {
          if (item.isSplitArrows) {
            const stack = document.createElement("div");
            stack.className = "vk-arrow-split";
            stack.style.setProperty("--u", String(item.width));
            item.keys.forEach((sk) => {
              const btn = makeKeyButton(sk, false, opts.onKeyPress);
              keyEls[sk.code] = btn;
              stack.appendChild(btn);
            });
            rowEl.appendChild(stack);
          } else {
            const btn = makeKeyButton(item, rIdx === 0, opts.onKeyPress);
            keyEls[item.code] = btn;
            rowEl.appendChild(btn);
          }
        });
        chassis.appendChild(rowEl);
      });

      container.appendChild(chassis);

      if (opts.showLegend !== false) {
        const legend = document.createElement("div");
        legend.className = "vk-legend";
        legend.innerHTML = `
          <span class="vk-legend-item"><span class="vk-swatch target"></span>Target</span>
          <span class="vk-legend-item"><span class="vk-swatch active"></span>Selected</span>
          <span class="vk-legend-item"><span class="vk-swatch pressed"></span>Pressed</span>
          <span class="vk-legend-item"><span class="vk-swatch correct"></span>Correct</span>
          <span class="vk-legend-item"><span class="vk-swatch wrong"></span>Incorrect</span>
          <span class="vk-legend-item"><span class="vk-swatch combo"></span>Combo</span>`;
        container.appendChild(legend);
      }

      const inst = {
        root: container,
        chassis,
        keyEls,
        clearClass(cls) {
          Object.keys(keyEls).forEach((c) => keyEls[c].classList.remove(cls));
        },
        setTargets(codes) {
          this.clearClass("is-target");
          (codes || []).forEach((c) => {
            if (keyEls[c]) keyEls[c].classList.add("is-target");
          });
        },
        setActive(code) {
          this.clearClass("is-active");
          if (code && keyEls[code]) keyEls[code].classList.add("is-active");
        },
        setCombo(codes) {
          this.clearClass("is-combo");
          (codes || []).forEach((c) => {
            if (keyEls[c]) keyEls[c].classList.add("is-combo");
          });
        },
        filterGroup(group) {
          Object.keys(keyEls).forEach((c) => {
            const info = BY_CODE[c];
            if (!group || group === "all") {
              keyEls[c].classList.remove("is-dimmed");
              return;
            }
            const match =
              (group === "fn" && info.group === "fn") ||
              (group === "number" && (info.group === "number" || info.code === "Backquote" || info.code === "Minus" || info.code === "Equal")) ||
              (group === "alpha" && info.group === "alpha") ||
              (group === "control" && (info.group === "control" || info.group === "modifier" || info.group === "space")) ||
              (group === "nav" && (info.group === "nav" || info.group === "arrow"));
            keyEls[c].classList.toggle("is-dimmed", !match);
          });
        },
        flashKey(code, cls, ms) {
          const el = keyEls[code];
          if (!el) return;
          el.classList.remove("is-correct", "is-incorrect");
          void el.offsetWidth;
          el.classList.add(cls);
          setTimeout(() => el.classList.remove(cls), ms || 380);
        },
        setPressed(code, isDown) {
          if (keyEls[code]) keyEls[code].classList.toggle("is-pressed", isDown);
        }
      };

      instances.push(inst);
      updateInstanceLabels(inst);
      return inst;
    },

    handlePhysicalKeyDown(e) {
      const code = e.code;
      pressedCodes.add(code);
      shiftActive = e.shiftKey;
      ctrlActive = e.ctrlKey;
      altActive = e.altKey;
      if (typeof e.getModifierState === "function") {
        capsLockOn = e.getModifierState("CapsLock");
      }
      instances.forEach((inst) => inst.setPressed(code, true));
      syncAllLabels();
    },

    handlePhysicalKeyUp(e) {
      const code = e.code;
      pressedCodes.delete(code);
      shiftActive = e.shiftKey;
      ctrlActive = e.ctrlKey;
      altActive = e.altKey;
      if (typeof e.getModifierState === "function") {
        capsLockOn = e.getModifierState("CapsLock");
      }
      instances.forEach((inst) => inst.setPressed(code, false));
      syncAllLabels();
    },

    clearPressed() {
      pressedCodes.clear();
      shiftActive = false;
      ctrlActive = false;
      altActive = false;
      instances.forEach((inst) => inst.clearClass("is-pressed"));
      syncAllLabels();
    }
  };

  window.TMKeyboard = TMKeyboard;
})(window);
