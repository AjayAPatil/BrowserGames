/* ============================================================================
   Bridge Constructor — Endless Mode Procedural Challenge Generator
   Produces deterministic seeded, progressively harder, and guaranteed-solvable
   bridge engineering challenges with randomized terrain, spans, elevations,
   anchors, materials, budgets, vehicles, and traffic conditions.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  // Simple deterministic Mulberry32 PRNG
  function createRng(seed) {
    let a = (seed >>> 0) || 123456789;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  const ENV_TITLES = {
    river: ["Rapid Channel", "Timber Ford", "Delta Run", "Silver Stream", "Stone Rapids"],
    valley: ["Green Hollow", "Windy Gap", "Moss Ridge", "High Pass", "Cedar Basin"],
    canyon: ["Red Gorge", "Iron Chasm", "Eagle Drop", "Basalt Rift", "Echo Abyss"]
  };

  function generateChallenge(bridgeNumber, baseSeed) {
    const idx = Math.max(1, Math.floor(bridgeNumber || 1));
    const seed = ((baseSeed || 2026) * 2654435761 + idx * 1013904223) >>> 0;
    const rng = createRng(seed);

    // Progressive difficulty factor (0..1+)
    const diff = Math.min(1.0, (idx - 1) / 14);
    const env = pick(rng, idx <= 2 ? ["river", "valley"] : ["river", "valley", "canyon"]);

    // Span scales from 8m up to 20m progressively
    const halfSpan = Math.min(10, Math.max(4, randInt(rng, 4 + Math.floor(diff * 2), 5 + Math.floor(diff * 5))));
    const leftX = -halfSpan;
    const rightX = halfSpan;

    // Elevation variation
    const maxElev = idx <= 2 ? 1 : idx <= 6 ? 2 : 3;
    const leftY = randInt(rng, -1, maxElev - 1);
    let rightY = randInt(rng, -1, maxElev - 1);
    if (Math.abs(rightY - leftY) > 3) rightY = leftY + (rightY > leftY ? 2 : -2);

    // Available materials expand progressively
    const materials = ["road", "wood"];
    if (idx >= 2 || rng() > 0.3) materials.push("rope");
    if (idx >= 2 || halfSpan >= 6) materials.push("steel");
    if (idx >= 4) materials.push("cable");
    if (idx >= 5) materials.push("concrete");

    // Terrain obstacles (rock piers) for wider spans
    const obstacles = [];
    if (halfSpan >= 6 && rng() < 0.65) {
      if (halfSpan >= 8 && rng() < 0.5) {
        const px = randInt(rng, 2, Math.max(2, halfSpan - 3));
        const topY = Math.min(leftY, rightY) - randInt(rng, 2, 4);
        obstacles.push({ type: "rock", x: -px, topY, bottomY: -9, w: 1.6 });
        obstacles.push({ type: "rock", x: px, topY, bottomY: -9, w: 1.6 });
      } else {
        const ox = randInt(rng, -2, 2);
        const topY = Math.min(leftY, rightY) - randInt(rng, 2, 4);
        obstacles.push({ type: "rock", x: ox, topY, bottomY: -9, w: 1.8 });
      }
    }

    // Optional suspension anchors
    const extraAnchors = [];
    const useSuspension = materials.includes("cable") && rng() < 0.32 && obstacles.length === 0 && Math.abs(leftY - rightY) <= 1;
    if (useSuspension) {
      const topY = Math.max(leftY, rightY) + 5;
      extraAnchors.push({ id: "a_sus_l", x: leftX + 2, y: topY, type: BC.NODE_TYPES.SUSPENSION });
      if (halfSpan >= 6) extraAnchors.push({ id: "a_sus_c", x: 0, y: topY, type: BC.NODE_TYPES.SUSPENSION });
      extraAnchors.push({ id: "a_sus_r", x: rightX - 2, y: topY, type: BC.NODE_TYPES.SUSPENSION });
    }

    // Vehicle selection scaled with difficulty
    let pool;
    if (idx <= 2) pool = ["motorcycle", "smallCar", "familyCar"];
    else if (idx <= 5) pool = ["smallCar", "familyCar", "van", "bus"];
    else if (idx <= 9) pool = ["van", "bus", "lightTruck", "heavyTruck"];
    else pool = ["bus", "lightTruck", "heavyTruck", "construction"];

    const vCount = idx <= 2 ? 1 : idx <= 5 ? randInt(rng, 1, 2) : randInt(rng, 2, 3);
    const vehicles = [];
    for (let i = 0; i < vCount; i++) {
      vehicles.push(pick(rng, pool));
    }

    const heaviest = vehicles.reduce((m, id) => {
      const w = (BC.VEHICLES[id] && BC.VEHICLES[id].weightTonnes) || 1;
      return Math.max(m, w);
    }, 0);

    // Ensure material choice matches required load capacity (guarantees solvability!)
    if (heaviest >= 6 && !materials.includes("steel")) materials.push("steel");
    if (heaviest >= 13 && !materials.includes("concrete")) materials.push("concrete");

    const guideStrutMat = heaviest >= 6 ? "steel" : "wood";
    const guideChordMat = guideStrutMat;
    const guideReinforce = (heaviest >= 6 && halfSpan >= 6 && materials.includes("steel")) || (heaviest >= 10 && materials.includes("steel")) ? "steel" : null;
    const guideTrussH = halfSpan >= 7 || heaviest >= 12 ? 4 : heaviest >= 6 ? 3 : 2;
    const guideStyle = useSuspension ? "rope" : "truss";

    const titleWord = pick(rng, ENV_TITLES[env]);
    const lowAnchorDrop = env === "canyon" ? randInt(rng, 3, 4) : randInt(rng, 2, 3);

    const level = BC.levels.makeLevel({
      id: 100 + idx,
      title: `Endless #${idx}: ${titleWord}`,
      env,
      leftX,
      rightX,
      leftY,
      rightY,
      lowAnchorDrop,
      extraAnchors,
      obstacles,
      materials,
      vehicles,
      guideStrutMat,
      guideChordMat,
      guideReinforce,
      guideTrussH,
      guideStyle,
      guideSegLen: 2,
      desc: `Span ${rightX - leftX}m • Traffic: ${vehicles.map((v) => BC.VEHICLES[v].name).join(", ")}`
    });

    // Ensure comfortable budget headroom in Endless mode, tightening slightly with progression
    const mult = Math.max(1.25, 1.5 - diff * 0.22);
    level.budget = Math.ceil((level.guideCost * mult) / 100) * 100;
    level.targetBudget = Math.ceil((level.guideCost * 1.1) / 50) * 50;
    if (level.targetBudget > level.budget) level.targetBudget = level.budget;
    level.isEndless = true;
    level.endlessIndex = idx;
    level.seed = seed;
    level.tier = idx <= 3 ? "beginner" : idx <= 6 ? "easy" : idx <= 10 ? "intermediate" : idx <= 15 ? "advanced" : "expert";

    return level;
  }

  BC.endless = {
    generateChallenge
  };
})(window);
