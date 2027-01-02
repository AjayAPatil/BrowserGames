/* ============================================================================
   Mendikot — Strategic Fair AI Engine & Practice Hint Advisor
   IMPORTANT: Every AI function receives ONLY:
     - ownSeat (0–3)
     - ownHand (ONLY that player's cards)
     - publicView (played cards, current trick, revealed trump, inferred voids,
       remaining hand counts, team scores)
   It can NEVER read or infer opponents' hidden cards directly.
   ============================================================================ */
(function (root, factory) {
  const cfg =
    typeof module === "object" && module.exports
      ? require("./config.js")
      : root.MendikotConfig;
  const rules =
    typeof module === "object" && module.exports
      ? require("./rules.js")
      : root.MendikotRules;
  const api = factory(cfg, rules);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MendikotAI = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function (Config, Rules) {
  "use strict";

  const { SUITS, SUIT_INFO, RANKS, RANK_VALUE } = Config;

  function sortLowToHigh(cards) {
    return cards.slice().sort((a, b) => a.value - b.value);
  }

  function sortHighToLow(cards) {
    return cards.slice().sort((a, b) => b.value - a.value);
  }

  function groupBySuit(cards) {
    const map = { spades: [], hearts: [], clubs: [], diamonds: [] };
    for (const c of cards) {
      map[c.suit].push(c);
    }
    return map;
  }

  function buildPlayedSet(publicView) {
    const played = new Set();
    const history = publicView.completedTricks || [];
    for (const t of history) {
      for (const entry of t.cards) {
        played.add(entry.card.id);
      }
    }
    const cur = publicView.currentTrick || [];
    for (const entry of cur) {
      played.add(entry.card.id);
    }
    return played;
  }

  function buildUnseenBySuit(publicView, ownHand) {
    const played = buildPlayedSet(publicView);
    const ownIds = new Set(ownHand.map((c) => c.id));
    const unseen = { spades: [], hearts: [], clubs: [], diamonds: [] };
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        const id = Rules.cardId(suit, rank);
        if (!played.has(id) && !ownIds.has(id)) {
          unseen[suit].push({ id, suit, rank, value: RANK_VALUE[rank], isTen: rank === "10" });
        }
      }
      unseen[suit].sort((a, b) => b.value - a.value);
    }
    return unseen;
  }

  function countHigherUnseen(card, unseenBySuit) {
    const list = unseenBySuit[card.suit] || [];
    let count = 0;
    for (const u of list) {
      if (u.value > card.value) count++;
    }
    return count;
  }

  function isBossCard(card, unseenBySuit) {
    return countHigherUnseen(card, unseenBySuit) === 0;
  }

  function getActiveTrumpForAI(publicView, ownSeat) {
    if (publicView.trumpRevealed && publicView.trumpSuit) {
      return publicView.trumpSuit;
    }
    // In hidden trump mode, only the player who secretly picked trump knows it
    if (
      publicView.ruleset &&
      publicView.ruleset.trumpMode === "hidden" &&
      publicView.trumpSelectorSeat === ownSeat &&
      publicView.secretTrumpSuitKnownToSelf
    ) {
      return publicView.secretTrumpSuitKnownToSelf;
    }
    return null;
  }

  function getSeatsStillToPlay(currentTrick, ownSeat) {
    const playedSeats = new Set(currentTrick.map((e) => e.seat));
    playedSeats.add(ownSeat);
    const remaining = [];
    let s = Rules.nextSeat(ownSeat);
    for (let i = 0; i < 3; i++) {
      if (!playedSeats.has(s)) remaining.push(s);
      s = Rules.nextSeat(s);
    }
    return remaining;
  }

  function chooseBestTrumpSuit(hand) {
    const groups = groupBySuit(hand);
    let bestSuit = SUITS[0];
    let bestScore = -1;
    for (const suit of SUITS) {
      const cards = groups[suit];
      let score = cards.length * 10;
      for (const c of cards) {
        if (c.rank === "A") score += 7;
        else if (c.rank === "K") score += 5;
        else if (c.rank === "Q") score += 3;
        else if (c.rank === "J") score += 2;
        else if (c.rank === "10") score += 4;
      }
      if (score > bestScore) {
        bestScore = score;
        bestSuit = suit;
      }
    }
    return bestSuit;
  }

  function shouldRevealHiddenTrump(publicView, ownSeat, ownHand) {
    if (!publicView.ruleset || publicView.ruleset.trumpMode !== "hidden") return false;
    if (publicView.trumpRevealed) return false;
    const trick = publicView.currentTrick || [];
    if (trick.length === 0) return false;
    const ledSuit = trick[0].card.suit;
    // Can only reveal when void in led suit
    if (ownHand.some((c) => c.suit === ledSuit)) return false;

    const myTeam = Rules.getTeam(ownSeat);
    const curWin = Rules.resolveTrickWinner(trick, null);
    const partnerWinning = curWin && Rules.getTeam(curWin.seat) === myTeam;
    const tensOnTable = trick.filter((e) => e.card.isTen).length;

    // Definitely reveal if opponents have a 10 on the table
    if (tensOnTable > 0 && !partnerWinning) return true;
    // Reveal if opponents are winning on a trick late in the round
    if (!partnerWinning && trick.length >= 2) return true;
    // Reveal if we are the trump selector and have strong trumps
    const knownTrump = publicView.secretTrumpSuitKnownToSelf;
    if (knownTrump && ownHand.filter((c) => c.suit === knownTrump).length >= 2 && !partnerWinning) {
      return true;
    }
    return false;
  }

  function pickLeastValuableCard(cards, groups, trumpSuit, avoidTens) {
    const pool = avoidTens ? cards.filter((c) => !c.isTen) : cards.slice();
    const candidates = pool.length > 0 ? pool : cards.slice();
    return candidates
      .slice()
      .sort((a, b) => {
        // Avoid throwing trump cards when discarding
        const aTrump = trumpSuit && a.suit === trumpSuit ? 1 : 0;
        const bTrump = trumpSuit && b.suit === trumpSuit ? 1 : 0;
        if (aTrump !== bTrump) return aTrump - bTrump;
        // Prefer lowest rank
        if (a.value !== b.value) return a.value - b.value;
        // Tie-break: shorter non-trump suit to create a void
        const lenA = (groups[a.suit] || []).length;
        const lenB = (groups[b.suit] || []).length;
        return lenA - lenB;
      })[0];
  }

  function pickBestTrumpToCutWith(hand, ownSeat, trumpSuit, trick, unseenBySuit, difficulty) {
    const groups = groupBySuit(hand);
    // If cutting starts trump right now in cut-trump mode
    if (!trumpSuit && publicCanSetCutTrump(trick)) {
      // Pick strongest non-10 card or strongest suit to make trump
      const suitScores = SUITS.map((s) => {
        const sc = groups[s];
        if (!sc.length) return { suit: s, score: -999 };
        let val = sc.length * 10;
        for (const c of sc) {
          if (c.rank === "A") val += 8;
          else if (c.rank === "K") val += 6;
          else if (c.rank === "Q") val += 4;
          else if (c.rank === "J") val += 2;
          else if (c.rank === "10") val += 3;
        }
        return { suit: s, score: val };
      }).sort((a, b) => b.score - a.score);

      const bestSuit = suitScores[0].suit;
      const cardsInSuit = sortLowToHigh(groups[bestSuit]);
      const nonTens = cardsInSuit.filter((c) => !c.isTen);
      const chosen = nonTens.length > 0 ? nonTens[0] : cardsInSuit[0];
      return {
        card: chosen,
        reason: `You have no ${SUIT_INFO[trick[0].card.suit].name}. Playing ${chosen.rank}${SUIT_INFO[chosen.suit].symbol} makes ${SUIT_INFO[chosen.suit].name} the trump suit (Hukam)!`
      };
    }

    // Normal trump cut: play the cheapest winning trump card!
    const trumps = trumpSuit ? sortLowToHigh(groups[trumpSuit] || []) : [];
    const curWin = Rules.resolveTrickWinner(trick, trumpSuit);
    const winningTrumps = trumps.filter((c) => {
      const test = trick.concat([{ seat: ownSeat, card: c }]);
      const w = Rules.resolveTrickWinner(test, trumpSuit);
      return w && w.seat === ownSeat;
    });

    if (winningTrumps.length > 0) {
      const tensOnTable = trick.filter((e) => e.card.isTen).length;
      const nonTenWins = winningTrumps.filter((c) => !c.isTen);
      let chosen;
      if (difficulty === "hard" && tensOnTable > 0 && nonTenWins.length > 0) {
        chosen = nonTenWins[0];
      } else if (curWin && trick.length === 3) {
        // 4th seat: cheapest trump wins, or dump 10 of trump if safe!
        const trumpTen = winningTrumps.find((c) => c.isTen);
        chosen = trumpTen || nonTenWins[0] || winningTrumps[0];
      } else {
        chosen = nonTenWins[0] || winningTrumps[0];
      }
      return {
        card: chosen,
        reason: `Cut the trick with your lowest winning trump (${chosen.rank}${SUIT_INFO[chosen.suit].symbol}) to capture it for your team.`
      };
    }

    return null;
  }

  function publicCanSetCutTrump(trick) {
    return Array.isArray(trick) && trick.length > 0;
  }

  function chooseEasy(publicView, ownSeat, ownHand, legal, rng) {
    const trick = publicView.currentTrick || [];
    const trump = publicView.trumpRevealed ? publicView.trumpSuit : null;
    const myTeam = Rules.getTeam(ownSeat);
    const groups = groupBySuit(ownHand);

    // 20% gentle human-like randomness among safe legal cards
    const safePool = legal.filter((c) => !c.isTen);
    if (rng() < 0.22 && safePool.length > 0) {
      const c = safePool[Math.floor(rng() * safePool.length)];
      return { card: c, reason: `Play a legal card (${c.rank}${SUIT_INFO[c.suit].symbol}).` };
    }

    if (trick.length === 0) {
      // Lead a mid/low non-10 card
      const pool = safePool.length > 0 ? safePool : legal;
      const sorted = sortLowToHigh(pool);
      const pick = sorted[Math.min(1, sorted.length - 1)];
      return { card: pick, reason: `Lead with ${pick.rank}${SUIT_INFO[pick.suit].symbol} to start the trick safely.` };
    }

    const curWin = Rules.resolveTrickWinner(trick, trump);
    const partnerWinning = curWin && Rules.getTeam(curWin.seat) === myTeam;
    if (partnerWinning) {
      const low = pickLeastValuableCard(legal, groups, trump, true);
      return { card: low, reason: `Your partner is currently winning — save high cards by playing ${low.rank}${SUIT_INFO[low.suit].symbol}.` };
    }

    // Try to win cheaply
    const winning = legal.filter((c) => {
      const w = Rules.resolveTrickWinner(trick.concat([{ seat: ownSeat, card: c }]), trump);
      return w && w.seat === ownSeat;
    });
    if (winning.length > 0) {
      const nonTen = sortLowToHigh(winning.filter((c) => !c.isTen));
      const pick = nonTen.length > 0 ? nonTen[0] : sortLowToHigh(winning)[0];
      return { card: pick, reason: `Play ${pick.rank}${SUIT_INFO[pick.suit].symbol} to take the lead in this trick.` };
    }

    const low = pickLeastValuableCard(legal, groups, trump, true);
    return { card: low, reason: `You can't beat the current trick — play ${low.rank}${SUIT_INFO[low.suit].symbol} to protect valuable cards.` };
  }

  function chooseStrategic(publicView, ownSeat, ownHand, legal, difficulty) {
    const trick = publicView.currentTrick || [];
    const ruleset = publicView.ruleset || Config.RULESETS["cut-trump"];
    const publicTrump = publicView.trumpRevealed ? publicView.trumpSuit : null;
    const knownTrump = getActiveTrumpForAI(publicView, ownSeat);
    const myTeam = Rules.getTeam(ownSeat);
    const partnerSeat = Rules.getPartner(ownSeat);
    const groups = groupBySuit(ownHand);
    const unseenBySuit = buildUnseenBySuit(publicView, ownHand);
    const voidMap = publicView.voidSuitsBySeat || [[], [], [], []];
    const oppSeats = [Rules.nextSeat(ownSeat), Rules.nextSeat(partnerSeat)];
    const seatsBehind = getSeatsStillToPlay(trick, ownSeat);
    const isLastToPlay = trick.length === 3;
    const tensOnTable = trick.filter((e) => e.card.isTen).length;

    const seatIsVoid = (s, suit) => Array.isArray(voidMap[s]) && voidMap[s].includes(suit);
    const oppBehindMayTrump = (suit) => {
      if (!publicTrump || suit === publicTrump) return false;
      return seatsBehind.some(
        (s) => Rules.getTeam(s) !== myTeam && seatIsVoid(s, suit) && !seatIsVoid(s, publicTrump)
      );
    };

    // ------------------------------------------------------------------
    // 1. LEADING A TRICK
    // ------------------------------------------------------------------
    if (trick.length === 0) {
      // If we have a 10 that is now the highest remaining card (boss 10!), cash it if safe from trump cuts
      const safeBossTens = legal.filter(
        (c) => c.isTen && isBossCard(c, unseenBySuit) && !oppBehindMayTrump(c.suit)
      );
      if (safeBossTens.length > 0 && (difficulty === "hard" || !publicTrump || safeBossTens[0].suit === publicTrump)) {
        const c = safeBossTens[0];
        return {
          card: c,
          reason: `${c.rank}${SUIT_INFO[c.suit].symbol} is the highest remaining ${SUIT_INFO[c.suit].name}! Lead it to safely bank a 10 for your team.`
        };
      }

      // Hard AI: cash safe boss Ace/King in non-trump suits (or trump if draining trumps!)
      const bossNonTens = sortHighToLow(legal.filter((c) => !c.isTen && isBossCard(c, unseenBySuit)));
      const safeBoss = bossNonTens.filter((c) => !oppBehindMayTrump(c.suit));

      if (difficulty === "hard" && publicTrump) {
        const trumpBoss = safeBoss.find((c) => c.suit === publicTrump);
        const oppHasTrumps = oppSeats.some((s) => !seatIsVoid(s, publicTrump));
        const myTrumps = (groups[publicTrump] || []).length;
        // Pull opponents' trumps when holding strong trump length
        if (trumpBoss && oppHasTrumps && myTrumps >= 2) {
          return {
            card: trumpBoss,
            reason: `Lead boss trump ${trumpBoss.rank}${SUIT_INFO[trumpBoss.suit].symbol} to draw out opponents' trump cards.`
          };
        }
      }

      if (safeBoss.length > 0) {
        // Avoid leading boss Ace in a suit where we also hold a lone 10? Actually leading A is great to capture opponents' 10!
        const nonTrumpBoss = safeBoss.find((c) => c.suit !== publicTrump) || safeBoss[0];
        const unseenTen = (unseenBySuit[nonTrumpBoss.suit] || []).some((u) => u.isTen);
        const info = SUIT_INFO[nonTrumpBoss.suit];
        return {
          card: nonTrumpBoss,
          reason: unseenTen
            ? `Lead your winning ${nonTrumpBoss.rank}${info.symbol} to try to catch the hidden 10${info.symbol}!`
            : `Lead your highest remaining ${nonTrumpBoss.rank}${info.symbol} to win this trick cleanly.`
        };
      }

      // Never lead a naked/risky 10!
      const nonTens = legal.filter((c) => !c.isTen);
      const leadPool = nonTens.length > 0 ? nonTens : legal;

      // Hard AI: avoid leading a suit we know partner is void in? Actually if partner has trumps & opponents don't, feed partner a ruff!
      if (difficulty === "hard" && publicTrump) {
        const partnerRuffSuit = SUITS.find(
          (s) =>
            s !== publicTrump &&
            groups[s].length > 0 &&
            seatIsVoid(partnerSeat, s) &&
            !seatIsVoid(partnerSeat, publicTrump) &&
            oppSeats.some((o) => !seatIsVoid(o, s))
        );
        if (partnerRuffSuit) {
          const candidates = sortLowToHigh(groups[partnerRuffSuit].filter((c) => !c.isTen));
          if (candidates.length > 0) {
            const c = candidates[0];
            return {
              card: c,
              reason: `Partner looks void in ${SUIT_INFO[c.suit].name} — lead low ${c.rank}${SUIT_INFO[c.suit].symbol} so they may trump!`
            };
          }
        }
      }

      // Otherwise lead lowest card from a non-trump suit (prefer longer suit or avoiding giving away a guarded 10)
      const scoredLeads = leadPool.map((c) => {
        let score = -c.value;
        const suitLen = groups[c.suit].length;
        const hasTenInSuit = groups[c.suit].some((x) => x.isTen);
        if (knownTrump && c.suit === knownTrump) score -= 18;
        if (hasTenInSuit && c.value < 10) score += 6; // flush higher cards before playing 10!
        if (suitLen >= 4) score += 4;
        if (c.rank === "J" || c.rank === "Q") score -= 6; // don't blindly throw away mid-honors
        if (oppBehindMayTrump(c.suit)) score -= 12;
        return { card: c, score };
      });
      scoredLeads.sort((a, b) => b.score - a.score);
      const bestLead = scoredLeads[0].card;
      const info = SUIT_INFO[bestLead.suit];
      return {
        card: bestLead,
        reason: `Lead low with ${bestLead.rank}${info.symbol} to protect your high cards and draw out higher ${info.name}.`
      };
    }

    // ------------------------------------------------------------------
    // 2. FOLLOWING OR DISCARDING
    // ------------------------------------------------------------------
    const ledSuit = trick[0].card.suit;
    const canFollowSuit = ownHand.some((c) => c.suit === ledSuit);
    const activeTrump = publicTrump; // Resolution uses public/revealed trump
    const curWinner = Rules.resolveTrickWinner(trick, activeTrump);
    const partnerWinning = curWinner && Rules.getTeam(curWinner.seat) === myTeam;
    const oppWinning = curWinner && Rules.getTeam(curWinner.seat) !== myTeam;

    // CASE A: Void in led suit!
    if (!canFollowSuit) {
      // In Cut-Trump mode where trump hasn't been set yet!
      if (ruleset.trumpMode === "cut" && !publicTrump) {
        const cutPick = pickBestTrumpToCutWith(ownHand, ownSeat, null, trick, unseenBySuit, difficulty);
        if (cutPick) return cutPick;
      }

      // If partner is winning and it's safe (last seat or partner played boss/trump), FEED A 10!
      const tenCards = legal.filter((c) => c.isTen);
      const partnerSafe =
        partnerWinning &&
        (isLastToPlay ||
          (activeTrump && curWinner.card.suit === activeTrump && isBossCard(curWinner.card, unseenBySuit)) ||
          (isBossCard(curWinner.card, unseenBySuit) && !oppBehindMayTrump(ledSuit)));

      if (partnerSafe && tenCards.length > 0) {
        // Give non-trump 10 first!
        const nonTrumpTens = tenCards.filter((c) => !activeTrump || c.suit !== activeTrump);
        const gift = nonTrumpTens.length > 0 ? nonTrumpTens[0] : tenCards[0];
        return {
          card: gift,
          reason: `Partner is securely winning — safely pass your ${gift.rank}${SUIT_INFO[gift.suit].symbol} to your team!`
        };
      }

      // If opponent is winning (or could still beat partner) and trump exists, consider trumping!
      if (activeTrump && (oppWinning || (partnerWinning && !isLastToPlay && tensOnTable > 0))) {
        const trumpCut = pickBestTrumpToCutWith(ownHand, ownSeat, activeTrump, trick, unseenBySuit, difficulty);
        if (trumpCut && (oppWinning || tensOnTable > 0)) {
          return trumpCut;
        }
      }

      // Discard least valuable non-10 card (prefer non-trump short suit to create voids!)
      const trash = pickLeastValuableCard(legal, groups, activeTrump, true);
      return {
        card: trash,
        reason: partnerWinning
          ? `Partner is winning — discard your low ${trash.rank}${SUIT_INFO[trash.suit].symbol}.`
          : `You can't follow ${SUIT_INFO[ledSuit].name} — safely discard ${trash.rank}${SUIT_INFO[trash.suit].symbol} to save your 10s.`
      };
    }

    // CASE B: Must follow suit (legal = cards matching ledSuit)
    const winningCards = sortLowToHigh(
      legal.filter((c) => {
        const w = Rules.resolveTrickWinner(trick.concat([{ seat: ownSeat, card: c }]), activeTrump);
        return w && w.seat === ownSeat;
      })
    );

    const partnerSafe =
      partnerWinning &&
      (isLastToPlay ||
        (activeTrump && curWinner.card.suit === activeTrump && isBossCard(curWinner.card, unseenBySuit)) ||
        (isBossCard(curWinner.card, unseenBySuit) && !oppBehindMayTrump(ledSuit)));

    if (partnerWinning && (isLastToPlay || partnerSafe || difficulty === "medium")) {
      // If partner is winning cleanly and we have a 10 of this suit, feed it!
      const myTen = legal.find((c) => c.isTen);
      if (myTen && (isLastToPlay || (partnerSafe && (!activeTrump || ledSuit !== activeTrump)))) {
        return {
          card: myTen,
          reason: `Partner is winning safely — feed your ${myTen.rank}${SUIT_INFO[myTen.suit].symbol} to bank a 10!`
        };
      }
      // Otherwise duck with lowest non-10 card!
      const duck = pickLeastValuableCard(legal, groups, activeTrump, true);
      return {
        card: duck,
        reason: `Partner is already winning this trick — save high cards and play ${duck.rank}${SUIT_INFO[duck.suit].symbol}.`
      };
    }

    // Need to beat current winner (or overtake weak partner lead when opponents behind are dangerous)
    if (winningCards.length > 0) {
      // 4th seat: exact information — win with the cheapest card (or use 10 to win!)
      if (isLastToPlay) {
        const winningTen = winningCards.find((c) => c.isTen);
        if (winningTen) {
          return {
            card: winningTen,
            reason: `Last to play! Win the trick directly with your ${winningTen.rank}${SUIT_INFO[winningTen.suit].symbol} to secure it!`
          };
        }
        const cheapestWin = winningCards[0];
        return {
          card: cheapestWin,
          reason: tensOnTable > 0
            ? `Capture the 10 on the table with your lowest winning card (${cheapestWin.rank}${SUIT_INFO[cheapestWin.suit].symbol})!`
            : `Win this trick cleanly with your lowest winning card (${cheapestWin.rank}${SUIT_INFO[cheapestWin.suit].symbol}).`
        };
      }

      // 2nd or 3rd seat
      if (tensOnTable > 0) {
        // Fight hard for the 10! Play highest winning card (avoiding wasting our own 10 if non-10 beats it)
        const nonTenWins = winningCards.filter((c) => !c.isTen);
        const pick = nonTenWins.length > 0 ? nonTenWins[nonTenWins.length - 1] : winningCards[0];
        return {
          card: pick,
          reason: `A 10 is on the table! Play strong (${pick.rank}${SUIT_INFO[pick.suit].symbol}) to win it for your team.`
        };
      }

      // If opponent winning & hard AI sees a boss card, take control!
      const bossWin = winningCards.find((c) => !c.isTen && isBossCard(c, unseenBySuit));
      if (difficulty === "hard" && bossWin && !oppBehindMayTrump(ledSuit)) {
        return {
          card: bossWin,
          reason: `Take guaranteed control with your winning ${bossWin.rank}${SUIT_INFO[bossWin.suit].symbol}.`
        };
      }

      // Otherwise win with cheapest non-10 winning card
      const nonTenWins = winningCards.filter((c) => !c.isTen);
      const pick = nonTenWins.length > 0 ? nonTenWins[0] : winningCards[0];
      if (pick.isTen && !isLastToPlay && !isBossCard(pick, unseenBySuit)) {
        // Don't risk losing our 10 when opponents are still behind!
        const nonTenAll = sortLowToHigh(legal.filter((c) => !c.isTen));
        if (nonTenAll.length > 0) {
          return {
            card: nonTenAll[0],
            reason: `Hold back your ${pick.rank}${SUIT_INFO[pick.suit].symbol} because opponents still have to play — duck with ${nonTenAll[0].rank}${SUIT_INFO[nonTenAll[0].suit].symbol}.`
          };
        }
      }
      return {
        card: pick,
        reason: `Play ${pick.rank}${SUIT_INFO[pick.suit].symbol} to take the lead in this trick.`
      };
    }

    // Cannot win the trick — protect 10s at all costs!
    const low = pickLeastValuableCard(legal, groups, activeTrump, true);
    return {
      card: low,
      reason: tensOnTable > 0
        ? `You can't beat the winning card — save your 10s and play ${low.rank}${SUIT_INFO[low.suit].symbol}.`
        : `You can't win this trick — play your lowest card (${low.rank}${SUIT_INFO[low.suit].symbol}).`
    };
  }

  function chooseMove(publicView, ownSeat, ownHand, difficulty, rng) {
    const legal = Rules.getLegalCards(ownHand, publicView.currentTrick || []);
    if (legal.length === 0) return null;
    const randomFn = typeof rng === "function" ? rng : Math.random;
    const diff = difficulty || "medium";

    const result =
      diff === "easy"
        ? chooseEasy(publicView, ownSeat, ownHand, legal, randomFn)
        : chooseStrategic(publicView, ownSeat, ownHand, legal, diff);

    // Final safety invariant: guarantee returned card is strictly legal
    if (!result || !legal.some((c) => c.id === result.card.id)) {
      return {
        card: legal[0],
        reason: `Play ${legal[0].rank}${SUIT_INFO[legal[0].suit].symbol}.`
      };
    }

    const revealTrump = shouldRevealHiddenTrump(publicView, ownSeat, ownHand);
    return {
      card: result.card,
      reason: result.reason,
      revealTrump
    };
  }

  function getHint(publicView, ownSeat, ownHand) {
    return chooseMove(publicView, ownSeat, ownHand, "hard", () => 0.99);
  }

  return Object.freeze({
    chooseMove,
    getHint,
    chooseBestTrumpSuit,
    shouldRevealHiddenTrump
  });
});
