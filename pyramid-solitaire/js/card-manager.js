/* ============================================================================
   Pyramid Solitaire — Card Manager
   Display formatting, suit/rank metadata, accessibility labels, card face
   templates (Classic & Bold Minimal), and card back themes.
   ============================================================================ */
(function (root) {
  "use strict";

  const Deck = (typeof module !== "undefined" && module.exports && typeof require === "function")
    ? require("./deck-manager.js")
    : root.PyramidDeckManager;

  const CARD_BACKS = [
    { id: "graph-navy", label: "Graph Navy", desc: "Classic graph-paper indigo pattern" },
    { id: "crimson-lattice", label: "Crimson Lattice", desc: "Deep red woven diamond back" },
    { id: "emerald-crest", label: "Emerald Crest", desc: "Forest green geometric crest" },
    { id: "amber-pyramid", label: "Amber Pyramid", desc: "Warm gold & charcoal pyramid motif" }
  ];

  const CARD_FACES = [
    { id: "classic", label: "Classic", desc: "Traditional playing cards with crisp suit pips" },
    { id: "bold", label: "Large Print", desc: "High-contrast oversized rank & suit (great for mobile)" }
  ];

  const BACKGROUNDS = [
    { id: "graph-paper", label: "Graph Paper", desc: "Signature Graph Paper Games theme" },
    { id: "classic-green", label: "Classic Green", desc: "Traditional felt card table" },
    { id: "light-wood", label: "Light Wood", desc: "Warm oak tabletop" },
    { id: "dark-table", label: "Dark Table", desc: "Slate midnight low-glare table" }
  ];

  // Court-card emblems (distinct for J / Q / K)
  const COURT_EMBLEM = {
    11: "\u269C", // Fleur-de-lis for Jack
    12: "\u265B", // Queen crown
    13: "\u2654"  // King crown
  };

  function getRankLabel(rank) {
    return Deck.RANK_LABELS[rank] || String(rank);
  }

  function getRankName(rank) {
    return Deck.RANK_NAMES[rank] || String(rank);
  }

  function getSuitMeta(suit) {
    return Deck.SUIT_META[suit] || { symbol: "?", color: "black", label: "Unknown", short: "?" };
  }

  function getCardShortLabel(card) {
    if (!card) return "";
    return getRankLabel(card.rank) + getSuitMeta(card.suit).symbol;
  }

  function getCardAriaLabel(card, stateLabel) {
    if (!card) return "Empty card slot";
    const meta = getSuitMeta(card.suit);
    const rankName = getRankName(card.rank);
    const valueNote = card.rank === 13 ? " (value 13, removable alone)" : " (value " + card.rank + ")";
    return rankName + " of " + meta.label + valueNote + (stateLabel ? ", " + stateLabel : "");
  }

  function renderClassicCenter(card) {
    const suit = getSuitMeta(card.suit).symbol;
    const rank = card.rank;

    if (rank === 1) {
      return '<div class="ps-center-ace" aria-hidden="true">' + suit + "</div>";
    }
    if (rank >= 11) {
      const letter = getRankLabel(rank);
      const title = rank === 11 ? "J" : rank === 12 ? "Q" : "K";
      const roleCls = rank === 13 ? "is-king" : rank === 12 ? "is-queen" : "is-jack";
      return (
        '<div class="ps-center-court ' + roleCls + '" aria-hidden="true">' +
        '<span class="ps-court-suit">' + suit + "</span>" +
        '<span class="ps-court-glyph">' + (COURT_EMBLEM[rank] || letter) + "</span>" +
        '<span class="ps-court-tag">' + title + "</span>" +
        "</div>"
      );
    }

    // Compact readable pip grid for 2–10
    const pipLayouts = {
      2: ["t", "b"],
      3: ["t", "m", "b"],
      4: ["tl", "tr", "bl", "br"],
      5: ["tl", "tr", "m", "bl", "br"],
      6: ["tl", "tr", "ml", "mr", "bl", "br"],
      7: ["tl", "tr", "tm", "ml", "mr", "bl", "br"],
      8: ["tl", "tr", "tm", "ml", "mr", "bm", "bl", "br"],
      9: ["tl", "tr", "u1", "u2", "m", "l1", "l2", "bl", "br"],
      10: ["tl", "tr", "tm", "u1", "u2", "l1", "l2", "bm", "bl", "br"]
    };
    const spots = pipLayouts[rank] || ["m"];
    let html = '<div class="ps-pip-grid ps-pip-' + rank + '" aria-hidden="true">';
    for (let i = 0; i < spots.length; i++) {
      const pos = spots[i];
      const flip = (pos === "b" || pos === "bl" || pos === "br" || pos === "bm" || pos === "l1" || pos === "l2") ? " is-flip" : "";
      html += '<span class="ps-pip p-' + pos + flip + '">' + suit + "</span>";
    }
    html += "</div>";
    return html;
  }

  function renderCardFaceInner(card, faceStyle) {
    const meta = getSuitMeta(card.suit);
    const rankLabel = getRankLabel(card.rank);
    const suit = meta.symbol;
    const isBold = faceStyle === "bold";

    if (isBold) {
      return (
        '<div class="ps-card-corner ps-corner-tl" aria-hidden="true">' +
          '<span class="ps-rank">' + rankLabel + "</span>" +
          '<span class="ps-suit-sm">' + suit + "</span>" +
        "</div>" +
        '<div class="ps-card-bold-center" aria-hidden="true">' +
          '<span class="ps-bold-rank">' + rankLabel + "</span>" +
          '<span class="ps-bold-suit">' + suit + "</span>" +
        "</div>"
      );
    }

    return (
      '<div class="ps-card-corner ps-corner-tl" aria-hidden="true">' +
        '<span class="ps-rank">' + rankLabel + "</span>" +
        '<span class="ps-suit-sm">' + suit + "</span>" +
      "</div>" +
      renderClassicCenter(card) +
      '<div class="ps-card-corner ps-corner-br" aria-hidden="true">' +
        '<span class="ps-rank">' + rankLabel + "</span>" +
        '<span class="ps-suit-sm">' + suit + "</span>" +
      "</div>"
    );
  }

  function renderCardBackInner() {
    return '<div class="ps-card-back-pattern" aria-hidden="true"><span class="ps-back-diamond"></span></div>';
  }

  function getThemeList(type) {
    if (type === "back") return CARD_BACKS;
    if (type === "face") return CARD_FACES;
    if (type === "background") return BACKGROUNDS;
    return [];
  }

  const api = {
    CARD_BACKS: CARD_BACKS,
    CARD_FACES: CARD_FACES,
    BACKGROUNDS: BACKGROUNDS,
    getRankLabel: getRankLabel,
    getRankName: getRankName,
    getSuitMeta: getSuitMeta,
    getCardShortLabel: getCardShortLabel,
    getCardAriaLabel: getCardAriaLabel,
    renderCardFaceInner: renderCardFaceInner,
    renderCardBackInner: renderCardBackInner,
    getThemeList: getThemeList
  };

  root.PyramidCardManager = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
