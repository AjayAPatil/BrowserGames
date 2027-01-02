# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: solitaire.spec.js >> Solitaire — Relaxing Easy Mode >> Draw 1 every card, unlimited stock recycling, Hint, Restart, New Game & recovery shuffle
- Location: tests\solitaire.spec.js:195:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.uncheck: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('#opt-auto-foundation')
    - locator resolved to <input checked type="checkbox" id="opt-auto-foundation"/>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    55 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms
    - waiting for element to be visible, enabled and stable

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - banner "Game menu and status bar" [ref=e3]:
    - generic [ref=e4]:
      - link "Back to Graph Paper Games" [ref=e5] [cursor=pointer]:
        - /url: /BrowserGames/index.html
        - text: ←
      - generic [ref=e7]:
        - heading "Solitaire" [level=1] [ref=e8]
        - generic [ref=e9]: Easy Mode
    - region "Game statistics" [ref=e10]:
      - generic "Friendly score (no penalties)" [ref=e11]:
        - generic [ref=e12]: Score
        - strong [ref=e13]: "0"
      - generic "Moves made" [ref=e14]:
        - generic [ref=e15]: Moves
        - strong [ref=e16]: "0"
      - generic "Elapsed time" [ref=e17]:
        - generic [ref=e18]: Time
        - strong [ref=e19]: 00:00
    - generic [ref=e20]:
      - button "Sound ON" [pressed] [ref=e21] [cursor=pointer]
      - button "Pause game" [ref=e26] [cursor=pointer]
      - button "View statistics" [ref=e30] [cursor=pointer]
      - button "How to play" [ref=e32] [cursor=pointer]
      - button "Enter fullscreen" [ref=e37] [cursor=pointer]
      - button "Open settings" [ref=e40] [cursor=pointer]
  - main [ref=e44]:
    - generic "Solitaire game board" [ref=e45]:
      - region "Stock, waste, and foundation piles" [ref=e46]:
        - generic [ref=e47]:
          - button "Stock pile, 24 cards remaining. Click to draw 1 card." [ref=e48] [cursor=pointer]:
            - generic [aria-hidden]:
              - generic: ↻
              - generic: Recycle
            - generic [ref=e49]:
              - generic "Face-down card" [ref=e50]
              - generic "Face-down card" [ref=e52]
              - generic "Face-down card" [ref=e54]
            - generic [aria-hidden]: "24"
          - generic "Waste pile" [ref=e56]:
            - generic [aria-hidden]:
              - generic: Waste
        - group "Foundation piles" [ref=e58]:
          - button "Hearts foundation, empty" [ref=e59]:
            - generic [aria-hidden]:
              - generic: ♥
          - button "Diamonds foundation, empty" [ref=e61]:
            - generic [aria-hidden]:
              - generic: ♦
          - button "Clubs foundation, empty" [ref=e63]:
            - generic [aria-hidden]:
              - generic: ♣
          - button "Spades foundation, empty" [ref=e65]:
            - generic [aria-hidden]:
              - generic: ♠
      - region "Tableau columns" [ref=e67]:
        - generic "Tableau column 1, 1 cards" [ref=e68]:
          - generic [aria-hidden]: ANY
          - generic "10 of Clubs" [ref=e69] [cursor=pointer]:
            - generic:
              - generic: "10"
              - generic: ♣
            - generic: ♣
            - generic:
              - generic: "10"
              - generic: ♣
        - generic "Tableau column 2, 2 cards" [ref=e70]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e71]
          - generic "3 of Diamonds" [ref=e73] [cursor=pointer]:
            - generic:
              - generic: "3"
              - generic: ♦
            - generic: ♦
            - generic:
              - generic: "3"
              - generic: ♦
        - generic "Tableau column 3, 3 cards" [ref=e74]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e75]
          - generic "Face-down card" [ref=e77]
          - generic "4 of Clubs" [ref=e79] [cursor=pointer]:
            - generic:
              - generic: "4"
              - generic: ♣
            - generic: ♣
            - generic:
              - generic: "4"
              - generic: ♣
        - generic "Tableau column 4, 4 cards" [ref=e80]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e81]
          - generic "Face-down card" [ref=e83]
          - generic "Face-down card" [ref=e85]
          - generic "2 of Clubs" [ref=e87] [cursor=pointer]:
            - generic:
              - generic: "2"
              - generic: ♣
            - generic: ♣
            - generic:
              - generic: "2"
              - generic: ♣
        - generic "Tableau column 5, 5 cards" [ref=e88]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e89]
          - generic "Face-down card" [ref=e91]
          - generic "Face-down card" [ref=e93]
          - generic "Face-down card" [ref=e95]
          - generic "Queen of Hearts" [ref=e97] [cursor=pointer]:
            - generic:
              - generic: Q
              - generic: ♥
            - generic:
              - generic:
                - generic: Q
                - generic: ♥
            - generic:
              - generic: Q
              - generic: ♥
        - generic "Tableau column 6, 6 cards" [ref=e98]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e99]
          - generic "Face-down card" [ref=e101]
          - generic "Face-down card" [ref=e103]
          - generic "Face-down card" [ref=e105]
          - generic "Face-down card" [ref=e107]
          - generic "King of Spades" [ref=e109] [cursor=pointer]:
            - generic:
              - generic: K
              - generic: ♠
            - generic:
              - generic:
                - generic: K
                - generic: ♠
            - generic:
              - generic: K
              - generic: ♠
        - generic "Tableau column 7, 7 cards" [ref=e110]:
          - generic [aria-hidden]: ANY
          - generic "Face-down card" [ref=e111]
          - generic "Face-down card" [ref=e113]
          - generic "Face-down card" [ref=e115]
          - generic "Face-down card" [ref=e117]
          - generic "Face-down card" [ref=e119]
          - generic "Face-down card" [ref=e121]
          - generic "7 of Diamonds" [ref=e123] [cursor=pointer]:
            - generic:
              - generic: "7"
              - generic: ♦
            - generic: ♦
            - generic:
              - generic: "7"
              - generic: ♦
  - contentinfo "Game actions" [ref=e124]:
    - generic [ref=e125]:
      - button "New Game" [ref=e126] [cursor=pointer]
      - button "Undo" [disabled] [ref=e130]
      - button "Hint" [ref=e135] [cursor=pointer]
      - button "Auto Move" [ref=e139] [cursor=pointer]
      - button "Auto Complete — available once all cards are face-up" [ref=e144] [cursor=pointer]:
        - generic [ref=e147]: Auto Complete
      - button "Restart" [ref=e148] [cursor=pointer]
    - generic [aria-hidden] [ref=e154]: N New · U Undo · H Hint · A Auto Move · Space Draw
  - dialog "Settings" [ref=e155]:
    - generic [ref=e156]:
      - generic [ref=e157]:
        - heading "Settings" [level=2] [ref=e158]
        - button "Close settings" [active] [ref=e159] [cursor=pointer]: ×
      - generic [ref=e160]:
        - generic [ref=e161]:
          - generic [ref=e162]:
            - generic [ref=e163]: Highlight Available Moves
            - generic [ref=e164]: Subtle glow on cards that have an easy move ready.
          - generic [ref=e165] [cursor=pointer]:
            - checkbox "Highlight Available Moves" [checked]
        - generic [ref=e167]:
          - generic [ref=e168]:
            - generic [ref=e169]: Auto Foundation Move
            - generic [ref=e170]: Automatically send safe eligible cards up to foundations.
          - generic [ref=e171] [cursor=pointer]:
            - checkbox "Auto Foundation Move" [checked]
        - generic [ref=e173]:
          - generic [ref=e174]:
            - generic [ref=e175]: Card Animations
            - generic [ref=e176]: Smooth flips, lifts, hints, and celebration confetti.
          - generic [ref=e177] [cursor=pointer]:
            - checkbox "Card Animations" [checked]
        - generic [ref=e179]:
          - generic [ref=e180]:
            - generic [ref=e181]: Sound Effects
            - generic [ref=e182]: Gentle card clicks, flips, draws, and victory chimes.
          - generic [ref=e183] [cursor=pointer]:
            - checkbox "Sound Effects" [checked]
        - generic [ref=e185]:
          - generic [ref=e186]:
            - generic [ref=e187]: Show Timer
            - generic [ref=e188]: Turn off for a completely timeless, calm game.
          - generic [ref=e189] [cursor=pointer]:
            - checkbox "Show Timer" [checked]
      - generic [ref=e191]:
        - button "Shuffle Help" [ref=e192] [cursor=pointer]
        - button "Restart" [ref=e193] [cursor=pointer]
        - button "New Game" [ref=e194] [cursor=pointer]
        - button "⇩ Install App" [ref=e195] [cursor=pointer]
        - button "Done" [ref=e196] [cursor=pointer]
```

# Test source

```ts
  101 |         score: 0,
  102 |         moves: 0,
  103 |         wasteRecycles: 0,
  104 |         status: "playing",
  105 |         awardedReveals: [],
  106 |         awardedWasteToTableau: [],
  107 |         awardedFoundation: [],
  108 |         recyclePenalty: 0
  109 |       };
  110 | 
  111 |       window.__GPSOL__.loadTestState(testState);
  112 | 
  113 |       // Still enforces alternating color descending on non-empty columns
  114 |       const sameColor = window.__GPSOL__.move({ type: "tableau", col: 6, index: 0 }, { type: "tableau", col: 0 });
  115 |       const ascending = window.__GPSOL__.move({ type: "tableau", col: 0, index: 0 }, { type: "tableau", col: 1 });
  116 |       const nonAceFound = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });
  117 | 
  118 |       // Relaxed rule: ANY card (even Black 8, not just King) can move to an empty column!
  119 |       const nonKingEmpty = window.__GPSOL__.move({ type: "tableau", col: 6, index: 0 }, { type: "tableau", col: 4 });
  120 | 
  121 |       // Valid alternating descending move: Red 8 -> Black 9 (flips hidden 3C => +5 pts)
  122 |       const flipMove = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "tableau", col: 0 });
  123 |       const afterFlip = window.__GPSOL__.getState();
  124 | 
  125 |       // Valid Ace -> Hearts foundation (+10 pts), then 2H -> Hearts foundation (+10 pts)
  126 |       const aceMove = window.__GPSOL__.move({ type: "tableau", col: 2, index: 0 }, { type: "foundation", suit: "hearts" });
  127 |       const twoMove = window.__GPSOL__.move({ type: "tableau", col: 5, index: 0 }, { type: "foundation", suit: "hearts" });
  128 |       const afterFound = window.__GPSOL__.getState();
  129 | 
  130 |       // Move 2H back from foundation to tableau (allowed, ZERO penalty!)
  131 |       const backToTab = window.__GPSOL__.move({ type: "foundation", suit: "hearts" }, { type: "tableau", col: 1 });
  132 |       const afterBack = window.__GPSOL__.getState();
  133 | 
  134 |       // Move 2H back up to foundation (no duplicate point farming)
  135 |       const backToFound = window.__GPSOL__.move({ type: "tableau", col: 1, index: 1 }, { type: "foundation", suit: "hearts" });
  136 |       const afterReturn = window.__GPSOL__.getState();
  137 | 
  138 |       return {
  139 |         sameColor: sameColor.ok,
  140 |         ascending: ascending.ok,
  141 |         nonAceFound: nonAceFound.ok,
  142 |         nonKingEmpty: nonKingEmpty.ok,
  143 |         flipMove: flipMove.ok,
  144 |         revealedFaceUp: afterFlip.tableau[1][0].faceUp,
  145 |         scoreAfterFlip: afterFlip.score,
  146 |         aceMove: aceMove.ok,
  147 |         twoMove: twoMove.ok,
  148 |         backToTab: backToTab.ok,
  149 |         backToFound: backToFound.ok,
  150 |         heartsLen: afterFound.foundations.hearts.length,
  151 |         scoreAfterFound: afterFound.score,
  152 |         scoreAfterBack: afterBack.score,
  153 |         scoreAfterReturn: afterReturn.score,
  154 |         undoCount: window.__GPSOL__.getUndoCount(),
  155 |         integrity: window.__GPSOL__.verifyIntegrity()
  156 |       };
  157 |     });
  158 | 
  159 |     expect(results.sameColor).toBe(false);
  160 |     expect(results.ascending).toBe(false);
  161 |     expect(results.nonAceFound).toBe(false);
  162 |     expect(results.nonKingEmpty).toBe(true);
  163 |     expect(results.flipMove).toBe(true);
  164 |     expect(results.revealedFaceUp).toBe(true);
  165 |     expect(results.scoreAfterFlip).toBe(5);
  166 |     expect(results.aceMove).toBe(true);
  167 |     expect(results.twoMove).toBe(true);
  168 |     expect(results.backToTab).toBe(true);
  169 |     expect(results.backToFound).toBe(true);
  170 |     expect(results.heartsLen).toBe(2);
  171 |     expect(results.scoreAfterFound).toBe(25);
  172 |     expect(results.scoreAfterBack).toBe(25); // zero penalty!
  173 |     expect(results.scoreAfterReturn).toBe(25);
  174 |     expect(results.undoCount).toBe(6);
  175 |     expect(results.integrity.ok).toBe(true);
  176 | 
  177 |     // Undo multiple consecutive moves and verify integrity at every step
  178 |     for (let i = 0; i < 6; i++) {
  179 |       await page.click("#btn-undo");
  180 |       const check = await page.evaluate(() => window.__GPSOL__.verifyIntegrity());
  181 |       expect(check.ok).toBe(true);
  182 |     }
  183 |     const undone = await page.evaluate(() => ({
  184 |       undoCount: window.__GPSOL__.getUndoCount(),
  185 |       heartsLen: window.__GPSOL__.getState().foundations.hearts.length,
  186 |       col1Hidden: !window.__GPSOL__.getState().tableau[1][0].faceUp
  187 |     }));
  188 |     expect(undone.undoCount).toBe(0);
  189 |     expect(undone.heartsLen).toBe(0);
  190 |     expect(undone.col1Hidden).toBe(true);
  191 | 
  192 |     expect(pageErrors).toEqual([]);
  193 |   });
  194 | 
  195 |   test("Draw 1 every card, unlimited stock recycling, Hint, Restart, New Game & recovery shuffle", async ({ page }) => {
  196 |     const { pageErrors } = attachErrorWatchers(page);
  197 |     await page.goto("solitaire/index.html", { waitUntil: "networkidle" });
  198 | 
  199 |     // Disable auto-foundation for deterministic stock count checking
  200 |     await page.click("#btn-settings");
> 201 |     await page.uncheck("#opt-auto-foundation");
      |                ^ Error: page.uncheck: Test timeout of 30000ms exceeded.
  202 |     await page.click('#settings-modal [data-close-modal="settings-modal"]');
  203 | 
  204 |     // Draw all 24 stock cards one by one
  205 |     for (let i = 0; i < 24; i++) {
  206 |       await page.click("#stock-pile");
  207 |     }
  208 |     let st = await page.evaluate(() => ({
  209 |       stock: window.__GPSOL__.getState().stock.length,
  210 |       waste: window.__GPSOL__.getState().waste.length,
  211 |       integrity: window.__GPSOL__.verifyIntegrity()
  212 |     }));
  213 |     expect(st.stock).toBe(0);
  214 |     expect(st.waste).toBe(24);
  215 |     expect(st.integrity.ok).toBe(true);
  216 | 
  217 |     // Recycle waste back to stock multiple times (unlimited passes, no penalty)
  218 |     await page.click("#stock-pile");
  219 |     st = await page.evaluate(() => ({
  220 |       stock: window.__GPSOL__.getState().stock.length,
  221 |       waste: window.__GPSOL__.getState().waste.length,
  222 |       recycles: window.__GPSOL__.getState().wasteRecycles,
  223 |       integrity: window.__GPSOL__.verifyIntegrity()
  224 |     }));
  225 |     expect(st.stock).toBe(24);
  226 |     expect(st.waste).toBe(0);
  227 |     expect(st.recycles).toBe(1);
  228 |     expect(st.integrity.ok).toBe(true);
  229 | 
  230 |     // Second pass through stock & recycle again
  231 |     for (let i = 0; i < 25; i++) {
  232 |       await page.click("#stock-pile");
  233 |     }
  234 |     st = await page.evaluate(() => ({
  235 |       stock: window.__GPSOL__.getState().stock.length,
  236 |       recycles: window.__GPSOL__.getState().wasteRecycles,
  237 |       integrity: window.__GPSOL__.verifyIntegrity()
  238 |     }));
  239 |     expect(st.stock).toBe(24);
  240 |     expect(st.recycles).toBe(2);
  241 |     expect(st.integrity.ok).toBe(true);
  242 | 
  243 |     // Hint works without modifying moves
  244 |     const movesBeforeHint = await page.evaluate(() => window.__GPSOL__.getState().moves);
  245 |     await page.click("#btn-hint");
  246 |     await expect(page.locator("#toast")).toBeVisible();
  247 |     expect(await page.evaluate(() => window.__GPSOL__.getState().moves)).toBe(movesBeforeHint);
  248 | 
  249 |     // Restart resets current deal cleanly
  250 |     await page.click("#btn-restart");
  251 |     st = await page.evaluate(() => ({
  252 |       moves: window.__GPSOL__.getState().moves,
  253 |       stock: window.__GPSOL__.getState().stock.length,
  254 |       integrity: window.__GPSOL__.verifyIntegrity()
  255 |     }));
  256 |     expect(st.moves).toBe(0);
  257 |     expect(st.stock).toBe(24);
  258 |     expect(st.integrity.ok).toBe(true);
  259 | 
  260 |     // New Game deals fresh deck immediately without popup modal
  261 |     await page.click("#btn-new-game");
  262 |     const newIntegrity = await page.evaluate(() => window.__GPSOL__.verifyIntegrity());
  263 |     expect(newIntegrity.ok).toBe(true);
  264 | 
  265 |     // Pause hides board behind veil
  266 |     await page.click("#btn-pause");
  267 |     await expect(page.locator("#pause-overlay")).toBeVisible();
  268 |     await page.click("#btn-resume");
  269 |     await expect(page.locator("#pause-overlay")).toBeHidden();
  270 | 
  271 |     // Recovery shuffle preserves all 52 unique cards and is undoable
  272 |     await page.evaluate(() => window.__GPSOL__.recover());
  273 |     const afterRecover = await page.evaluate(() => ({
  274 |       integrity: window.__GPSOL__.verifyIntegrity(),
  275 |       canUndo: window.__GPSOL__.canUndo()
  276 |     }));
  277 |     expect(afterRecover.integrity.ok).toBe(true);
  278 |     expect(afterRecover.canUndo).toBe(true);
  279 | 
  280 |     expect(pageErrors).toEqual([]);
  281 |   });
  282 | 
  283 |   test("Auto Move sends eligible cards up and Auto Complete finishes game with persisted stats", async ({ page }) => {
  284 |     const { pageErrors } = attachErrorWatchers(page);
  285 |     await page.goto("solitaire/index.html", { waitUntil: "networkidle" });
  286 | 
  287 |     // Load a state where Aces & 2s are ready on tableau for Auto Move
  288 |     await page.evaluate(() => {
  289 |       const mk = (suit, rank) => ({
  290 |         id: suit[0] + rank,
  291 |         suit,
  292 |         rank,
  293 |         color: suit === "hearts" || suit === "diamonds" ? "red" : "black",
  294 |         faceUp: true
  295 |       });
  296 |       const seq = (suit, max) => Array.from({ length: max }, (_, i) => mk(suit, i + 1));
  297 |       window.__GPSOL__.loadTestState({
  298 |         stock: [],
  299 |         waste: [],
  300 |         foundations: {
  301 |           hearts: seq("hearts", 11),
```