// @ts-check
const { test, expect } = require("@playwright/test");

function attachWatchers(page) {
  const errors = [];
  const failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("127.0.0.1")) {
      failed.push(`${r.status()} ${r.url()}`);
    }
  });
  return { errors, failed };
}

test.describe("Mendikot — rules, AI fairness, modes, UI, responsive & offline", () => {
  test("Hub card, Strategy filter, manifest shortcut, and navigation", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("index.html", { waitUntil: "networkidle" });

    const card = page.locator('.game-card[data-game-id="mendikot"]');
    await expect(card).toBeVisible();
    await expect(card.locator("h2")).toHaveText("Mendikot");

    await page.click('.cat-pill[data-cat="strategy"]');
    await expect(card).toBeVisible();

    const manifestRes = await page.request.get("manifest.webmanifest");
    const manifest = await manifestRes.json();
    expect((manifest.shortcuts || []).some((s) => s.url.includes("mendikot"))).toBe(true);

    await card.locator("a.play-btn").click();
    await expect(page).toHaveURL(/mendikot\/index\.html/);
    await expect(page.locator("#setup-modal")).toBeVisible();

    // Sound must be disabled by default
    await expect(page.locator("#btn-sound")).toHaveAttribute("aria-pressed", "false");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Deck integrity, clockwise turns, follow-suit, trump resolution & victory scoring", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("mendikot/index.html", { waitUntil: "networkidle" });

    const result = await page.evaluate(() => {
      const Rules = window.MendikotRules;
      const Engine = window.MendikotEngine;
      const Config = window.MendikotConfig;

      // 1. Deck distribution integrity across 20 shuffles
      for (let i = 0; i < 20; i++) {
        const hands = Rules.dealHands(Rules.shuffleDeck(Rules.createDeck()));
        const check = Rules.verifyDeckIntegrity(hands);
        if (!check.ok) return { fail: "deck", detail: check.error };
      }

      // 2. Clockwise turn sequence
      const seq = [0, Rules.nextSeat(0), Rules.nextSeat(1), Rules.nextSeat(2), Rules.nextSeat(3)];
      if (seq.join(",") !== "0,1,2,3,0") return { fail: "clockwise", detail: seq.join(",") };

      // 3. Follow-suit enforcement
      const hand = [
        { id: "A_hearts", suit: "hearts", rank: "A", value: 14, isTen: false },
        { id: "2_spades", suit: "spades", rank: "2", value: 2, isTen: false }
      ];
      const trick = [{ seat: 1, card: { id: "5_hearts", suit: "hearts", rank: "5", value: 5, isTen: false } }];
      const legal = Rules.getLegalCards(hand, trick);
      if (legal.length !== 1 || legal[0].id !== "A_hearts") {
        return { fail: "follow-suit", detail: JSON.stringify(legal) };
      }
      const errMsg = Rules.validatePlayReason(hand, hand[1], trick);
      if (!errMsg || !errMsg.includes("Hearts")) {
        return { fail: "invalid-msg", detail: errMsg };
      }

      // 4. Trick winner calculation (no trump & trump override & trump vs trump)
      const t1 = [
        { seat: 0, card: { id: "10_hearts", suit: "hearts", rank: "10", value: 10, isTen: true } },
        { seat: 1, card: { id: "K_hearts", suit: "hearts", rank: "K", value: 13, isTen: false } },
        { seat: 2, card: { id: "A_spades", suit: "spades", rank: "A", value: 14, isTen: false } },
        { seat: 3, card: { id: "2_clubs", suit: "clubs", rank: "2", value: 2, isTen: false } }
      ];
      if (Rules.resolveTrickWinner(t1, null).seat !== 1) return { fail: "no-trump-winner" };
      if (Rules.resolveTrickWinner(t1, "clubs").seat !== 3) return { fail: "trump-override" };

      const t2 = [
        { seat: 0, card: { id: "A_hearts", suit: "hearts", rank: "A", value: 14, isTen: false } },
        { seat: 1, card: { id: "2_spades", suit: "spades", rank: "2", value: 2, isTen: false } },
        { seat: 2, card: { id: "9_spades", suit: "spades", rank: "9", value: 9, isTen: false } },
        { seat: 3, card: { id: "K_hearts", suit: "hearts", rank: "K", value: 13, isTen: false } }
      ];
      if (Rules.resolveTrickWinner(t2, "spades").seat !== 2) return { fail: "trump-vs-trump" };

      // 5. Cut-trump creation when void
      const cutState = Engine.createGameState({ ...Config.DEFAULT_SETTINGS, rulesetId: "cut-trump" });
      cutState.hands[0] = [{ id: "7_hearts", suit: "hearts", rank: "7", value: 7, isTen: false }];
      cutState.hands[1] = [{ id: "3_clubs", suit: "clubs", rank: "3", value: 3, isTen: false }];
      const p0 = Engine.playCard(cutState, 0, "7_hearts");
      const p1 = Engine.playCard(cutState, 1, "3_clubs");
      if (!p0.ok || !p1.ok || cutState.trumpSuit !== "clubs" || !cutState.trumpRevealed) {
        return { fail: "cut-trump-set", detail: JSON.stringify(cutState.trumpSuit) };
      }

      // 6. Hidden trump (Band Hukam) reveal
      const hidState = Engine.createGameState({ ...Config.DEFAULT_SETTINGS, rulesetId: "hidden-trump" });
      Engine.setHiddenTrump(hidState, 0, "diamonds");
      if (hidState.trumpRevealed !== false) return { fail: "hidden-initial-revealed" };
      hidState.hands[0] = [{ id: "8_hearts", suit: "hearts", rank: "8", value: 8, isTen: false }];
      hidState.hands[1] = [{ id: "2_diamonds", suit: "diamonds", rank: "2", value: 2, isTen: false }];
      Engine.playCard(hidState, 0, "8_hearts");
      if (!Engine.canRevealTrump(hidState, 1)) return { fail: "cannot-reveal-when-void" };
      Engine.revealHiddenTrump(hidState, 1);
      if (!hidState.trumpRevealed || hidState.trumpSuit !== "diamonds") return { fail: "reveal-failed" };

      // 7. Victory detection (Mendikot 4-0 early, 3-1, 2-2 tie-break, Strict, Points)
      const tens4 = [{ id: "10_spades" }, { id: "10_hearts" }, { id: "10_clubs" }, { id: "10_diamonds" }];
      const early = Rules.evaluateRoundOutcome(
        { A: tens4, B: [] },
        { A: 6, B: 2 },
        Rules.resolveRuleset("cut-trump", { endOnFourTens: true, winModeId: "four-tens-or-majority" }),
        8
      );
      if (!early.finished || early.winner !== "A" || early.resultType !== "mendikot" || !early.earlyMendikot) {
        return { fail: "early-mendikot", detail: JSON.stringify(early) };
      }

      const tieBreak = Rules.evaluateRoundOutcome(
        { A: tens4.slice(0, 2), B: tens4.slice(2, 4) },
        { A: 6, B: 7 },
        Rules.resolveRuleset("cut-trump", { winModeId: "four-tens-or-majority" }),
        13
      );
      if (!tieBreak.finished || tieBreak.winner !== "B" || tieBreak.resultType !== "tricks-win") {
        return { fail: "tie-break", detail: JSON.stringify(tieBreak) };
      }

      const strictDraw = Rules.evaluateRoundOutcome(
        { A: tens4.slice(0, 3), B: tens4.slice(3, 4) },
        { A: 8, B: 5 },
        Rules.resolveRuleset("cut-trump", { winModeId: "exact-four-tens" }),
        13
      );
      if (!strictDraw.finished || strictDraw.winner !== "draw") {
        return { fail: "strict-draw", detail: JSON.stringify(strictDraw) };
      }

      const ptsWin = Rules.evaluateRoundOutcome(
        { A: tens4.slice(0, 2), B: tens4.slice(2, 4) },
        { A: 8, B: 5 },
        Rules.resolveRuleset("cut-trump", { winModeId: "tens-and-tricks-points" }),
        13
      );
      if (!ptsWin.finished || ptsWin.winner !== "A" || ptsWin.scoreA !== 28 || ptsWin.scoreB !== 25) {
        return { fail: "points-mode", detail: JSON.stringify(ptsWin) };
      }

      return { ok: true };
    });

    expect(result).toEqual({ ok: true });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("AI never accesses hidden opponent hands and plays 100% legally across full rounds", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("mendikot/index.html", { waitUntil: "networkidle" });

    const sim = await page.evaluate(() => {
      const Config = window.MendikotConfig;
      const Rules = window.MendikotRules;
      const Engine = window.MendikotEngine;
      const AI = window.MendikotAI;

      const diffs = ["easy", "medium", "hard"];
      const rulesets = ["cut-trump", "hidden-trump", "fixed-trump", "no-trump"];
      let roundsPlayed = 0;

      for (const diff of diffs) {
        for (const rId of rulesets) {
          const st = Engine.createGameState({
            ...Config.DEFAULT_SETTINGS,
            mode: "ai",
            difficulty: diff,
            rulesetId: rId
          });
          // Mark all players AI for simulation
          st.players.forEach((p) => { p.isHuman = false; });

          if (st.phase === "select-trump") {
            const pick = AI.chooseBestTrumpSuit(st.hands[st.trumpSelectorSeat]);
            Engine.setHiddenTrump(st, st.trumpSelectorSeat, pick);
          }

          let safety = 0;
          while (st.phase !== "round-over" && safety++ < 200) {
            const seat = st.currentSeat;
            const pub = Engine.buildPublicView(st, seat);
            // Fairness invariant: public view must NEVER contain `hands`!
            if ("hands" in pub) return { fail: "privacy-leak", diff, rId };
            if (rId === "hidden-trump" && !st.trumpRevealed && seat !== st.trumpSelectorSeat) {
              if (pub.secretTrumpSuitKnownToSelf !== null || pub.trumpSuit !== null) {
                return { fail: "secret-trump-leak", diff, rId };
              }
            }

            const move = AI.chooseMove(pub, seat, st.hands[seat], diff);
            if (!move || !Rules.isLegalPlay(st.hands[seat], move.card, st.currentTrick)) {
              return { fail: "illegal-ai-move", diff, rId, move };
            }
            if (move.revealTrump && Engine.canRevealTrump(st, seat)) {
              Engine.revealHiddenTrump(st, seat);
            }
            const playRes = Engine.playCard(st, seat, move.card.id);
            if (!playRes.ok) return { fail: "engine-reject", detail: playRes.error };
            if (playRes.trickComplete) {
              Engine.advanceAfterTrick(st);
            }
          }

          if (st.phase !== "round-over") return { fail: "round-stuck", diff, rId };
          roundsPlayed++;
        }
      }
      return { ok: true, roundsPlayed };
    });

    expect(sim).toEqual({ ok: true, roundsPlayed: 12 });
    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Full UI round start, card play, sort, hint, restart consistency & Practice Mode", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("mendikot/index.html", { waitUntil: "networkidle" });

    // Start Practice Mode so hints are automatically shown
    await page.click('.mk-mode-card[data-mode="practice"]');
    await page.click("#btn-start-game");

    await expect(page.locator("#setup-modal")).toBeHidden();
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(13);
    await expect(page.locator("#hint-bar")).toBeVisible();

    // Sort cycles cleanly
    const beforeSort = await page.locator("#btn-sort").textContent();
    await page.click("#btn-sort");
    const afterSort = await page.locator("#btn-sort").textContent();
    expect(afterSort).not.toBe(beforeSort);

    // Play a valid card (click on desktop or 2-tap on touch)
    const firstCard = page.locator("#player-hand .mk-card.playable").first();
    await firstCard.click();
    if (await page.locator("#btn-play-selected").isVisible()) {
      await page.click("#btn-play-selected");
    }
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(12);
    await expect(page.locator("#slot-0 .mk-trick-card")).toHaveCount(1);

    // Restart resets state completely cleanly
    await page.click("#btn-restart");
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(13);
    await expect(page.locator("#slot-0 .mk-trick-card")).toHaveCount(0);
    await expect(page.locator("#tricks-count-a")).toHaveText("0T");
    await expect(page.locator("#tricks-count-b")).toHaveText("0T");

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Local Multiplayer pass-and-play hides private cards between human turns", async ({ page }) => {
    const { errors, failed } = attachWatchers(page);
    await page.goto("mendikot/index.html", { waitUntil: "networkidle" });

    await page.click('.mk-mode-card[data-mode="local"]');
    await page.click("#btn-start-game");

    // First human sees pass curtain hiding cards
    await expect(page.locator("#pass-modal")).toBeVisible();
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(0);

    // Ready reveals Player 1's 13 cards
    await page.click("#btn-pass-ready");
    await expect(page.locator("#pass-modal")).toBeHidden();
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(13);

    // Player 1 plays a card -> curtain appears for Player 2 and hides cards!
    const card = page.locator("#player-hand .mk-card.playable").first();
    await card.click();
    if (await page.locator("#btn-play-selected").isVisible()) {
      await page.click("#btn-play-selected");
    }
    await expect(page.locator("#pass-modal")).toBeVisible({ timeout: 2500 });
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(0);

    // Player 2 reveals their 13 cards
    await page.click("#btn-pass-ready");
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(13);

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("Settings persist, corrupted LocalStorage survives & offline SW caches app shell", async ({ page, context }) => {
    const { errors, failed } = attachWatchers(page);
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("__seeded_bad_once")) {
        sessionStorage.setItem("__seeded_bad_once", "1");
        localStorage.setItem("gpg_mendikot_settings_v1", "{bad-json");
        localStorage.setItem("gpg_mendikot_stats_v1", '{"played":"NaN","winsA":-5}');
      }
    });

    await page.goto("mendikot/index.html", { waitUntil: "networkidle" });
    await expect(page.locator("#setup-modal")).toBeVisible();
    await page.click("#btn-start-game");
    await expect(page.locator("#player-hand .mk-card")).toHaveCount(13);

    // Open settings and change difficulty + enable hints + sound
    await page.click("#btn-settings");
    await page.selectOption("#set-diff", "hard");
    await page.check("#set-hints");
    await page.check("#set-sound");
    await page.click("#btn-save-settings");

    // Wait for SW registration & caching
    await page.waitForTimeout(800);
    await page.reload({ waitUntil: "networkidle" });
    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("gpg_mendikot_settings_v1") || "{}"));
    expect(persisted.difficulty).toBe("hard");
    expect(persisted.showHints).toBe(true);
    expect(persisted.soundEnabled).toBe(true);

    // Check Help modal works
    await page.click("#setup-help-btn");
    await expect(page.locator("#help-modal")).toBeVisible();
    await page.click('.mk-tab[data-tab="rules"]');
    await expect(page.locator("#help-tab-rules")).toBeVisible();
    await page.click('#help-modal [data-close="help-modal"]');

    // Verify no horizontal overflow and no vertical viewport clipping on active table
    await page.click("#btn-start-game");
    const layoutCheck = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const appRect = document.getElementById("mk-app").getBoundingClientRect();
      const north = document.getElementById("seat-2").getBoundingClientRect();
      const south = document.getElementById("seat-0").getBoundingClientRect();
      const west = document.getElementById("seat-1").getBoundingClientRect();
      const east = document.getElementById("seat-3").getBoundingClientRect();
      const center = document.getElementById("drop-zone").getBoundingClientRect();
      return {
        overflow,
        withinViewport: south.bottom <= window.innerHeight + 2 && north.top >= -2 && appRect.width <= window.innerWidth + 2,
        noOverlapWestCenter: west.right <= center.left + 8,
        noOverlapCenterEast: center.right <= east.left + 8,
        noOverlapCenterSouth: center.bottom <= south.top + 8
      };
    });
    expect(layoutCheck.overflow).toBeLessThanOrEqual(2);
    expect(layoutCheck.withinViewport).toBe(true);
    expect(layoutCheck.noOverlapWestCenter).toBe(true);
    expect(layoutCheck.noOverlapCenterEast).toBe(true);
    expect(layoutCheck.noOverlapCenterSouth).toBe(true);

    // Offline reload test
    const swReady = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg && reg.active);
    });
    if (swReady) {
      await context.setOffline(true);
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("#setup-modal")).toBeVisible();
      await context.setOffline(false);
    }

    expect(errors).toEqual([]);
    expect(failed).toEqual([]);
  });
});
