/* ============================================================================
   Bridge Constructor — 50-Level Progressive Campaign Manager
   Tiers:
     1–10:  Beginner      (small to medium rivers, wood & rope, light vehicles)
     11–20: Easy          (steel unlocked, elevated banks, rock piers, vans/buses)
     21–30: Intermediate  (deep valleys, suspension anchors, multi-span canyons)
     31–40: Advanced      (heavy trucks, limited anchors, material caps, convoys)
     41–50: Expert        (extreme spans, construction rigs, strict budgets)

   Each level has unique terrain geometry, anchor placement, environment type
   (river/valley/canyon), elevation difference, vehicles, budget, and an
   optional blueprint guide proving solvability under the XPBD physics engine.
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  /**
   * Generates a real, structurally sound blueprint guide for a given level geometry
   * (used both as an optional player "Blueprint Hint" overlay and for automated
   * solvability verification).
   */
  function buildGuideBlueprint(cfg) {
    const nodes = [];
    const members = [];
    let ni = 1;
    let mi = 1;

    const addNode = (x, y, type) => {
      const id = "g" + ni++;
      nodes.push({ id, x, y, type: type || BC.NODE_TYPES.SUPPORT });
      return id;
    };
    const addM = (a, b, material, reinforcedBy) => {
      if (!a || !b || a === b) return;
      if (members.some((m) => (m.a === a && m.b === b) || (m.a === b && m.b === a))) return;
      members.push({ id: "gm" + mi++, a, b, material, reinforcedBy: reinforcedBy || null });
    };

    const startId = "start";
    const endId = "end";
    const leftX = cfg.leftBankX;
    const leftY = cfg.leftBankY;
    const rightX = cfg.rightBankX;
    const rightY = cfg.rightBankY;
    const span = rightX - leftX;
    const segLen = cfg.guideSegLen || 2;
    const numSegs = Math.max(2, Math.round(span / segLen));

    const deckIds = [];
    for (let i = 0; i <= numSegs; i++) {
      if (i === 0) deckIds.push(startId);
      else if (i === numSegs) deckIds.push(endId);
      else {
        const t = i / numSegs;
        const x = Math.round(leftX + t * span);
        const y = Math.round(leftY + t * (rightY - leftY));
        deckIds.push(addNode(x, y, BC.NODE_TYPES.ROAD));
      }
    }

    const deckReinforce = cfg.guideReinforce || null;
    const strutMat = cfg.guideStrutMat || "wood";
    const chordMat = cfg.guideChordMat || strutMat;
    const trussH = cfg.guideTrussH || 2;

    for (let i = 0; i < numSegs; i++) {
      addM(deckIds[i], deckIds[i + 1], "road", deckReinforce);
    }

    // Build top Warren/Pratt truss nodes above each bay midpoint or joint
    const mode = cfg.guideStyle || "truss";

    if (mode === "rope" && cfg.anchors.some((a) => a.type === "suspension")) {
      // Simple overhead suspension cable/rope bridge
      const susAnchors = cfg.anchors.filter((a) => a.type === "suspension").sort((a, b) => a.x - b.x);
      const hangerMat = cfg.availableMaterials.includes("cable") ? "cable" : "rope";
      for (let i = 1; i < deckIds.length - 1; i++) {
        const dn = nodes.find((n) => n.id === deckIds[i]);
        const target = susAnchors.reduce((best, a) =>
          Math.abs(a.x - dn.x) < Math.abs(best.x - dn.x) ? a : best, susAnchors[0]);
        addM(target.id, deckIds[i], hangerMat);
      }
      // Also connect bank anchors under ends for lateral bracing
      const la = cfg.anchors.find((a) => a.id === "a_left_low");
      const ra = cfg.anchors.find((a) => a.id === "a_right_low");
      if (la && deckIds.length > 2) addM(la.id, deckIds[1], strutMat);
      if (ra && deckIds.length > 2) addM(ra.id, deckIds[deckIds.length - 2], strutMat);
    } else if (mode === "arch") {
      // Under-deck arch from low bank anchors
      const la = cfg.anchors.find((a) => a.id === "a_left_low");
      const ra = cfg.anchors.find((a) => a.id === "a_right_low");
      const archIds = [];
      for (let i = 1; i < numSegs; i++) {
        const dn = nodes.find((n) => n.id === deckIds[i]);
        const t = i / numSegs;
        const archDrop = Math.round((1 - Math.pow(2 * t - 1, 2)) * 1.5);
        const ay = dn.y - Math.max(1, trussH - archDrop);
        archIds.push(addNode(dn.x, ay, BC.NODE_TYPES.SUPPORT));
      }
      if (la && archIds.length) addM(la.id, archIds[0], chordMat);
      for (let i = 0; i < archIds.length - 1; i++) addM(archIds[i], archIds[i + 1], chordMat);
      if (ra && archIds.length) addM(archIds[archIds.length - 1], ra.id, chordMat);
      for (let i = 0; i < archIds.length; i++) {
        addM(archIds[i], deckIds[i + 1], strutMat);
        if (i === 0 && la) addM(la.id, deckIds[1], strutMat);
        if (i === archIds.length - 1 && ra) addM(ra.id, deckIds[numSegs - 1], strutMat);
        if (i < archIds.length - 1) addM(archIds[i], deckIds[i + 2], strutMat);
      }
      // Also support mid rock anchor if present
      const midAnchor = cfg.anchors.find((a) => a.id && a.id.startsWith("a_rock"));
      if (midAnchor && deckIds.length >= 3) {
        const midIdx = Math.floor(deckIds.length / 2);
        addM(midAnchor.id, deckIds[midIdx], chordMat);
        if (archIds[midIdx - 1]) addM(midAnchor.id, archIds[midIdx - 1], chordMat);
      }
    } else {
      // Standard overhead Pratt/Warren truss (proven ultra-strong in XPBD!)
      const topIds = [];
      for (let i = 1; i < numSegs; i++) {
        const dn = nodes.find((n) => n.id === deckIds[i]);
        topIds.push(addNode(dn.x, dn.y + trussH, BC.NODE_TYPES.SUPPORT));
      }
      for (let i = 0; i < topIds.length; i++) {
        addM(topIds[i], deckIds[i + 1], strutMat);
        if (i === 0) addM(startId, topIds[0], chordMat);
        if (i === topIds.length - 1) addM(topIds[i], endId, chordMat);
        if (i < topIds.length - 1) {
          addM(topIds[i], topIds[i + 1], chordMat);
          // Alternating Warren diagonals
          if (i % 2 === 0) addM(topIds[i], deckIds[i + 2], strutMat);
          else addM(topIds[i + 1], deckIds[i + 1], strutMat);
        }
      }
      // Tie rock pillar anchors straight up into the deck for extra stability
      cfg.anchors.forEach((a) => {
        if (a.id && a.id.startsWith("a_rock")) {
          // Find closest deck node horizontally
          let closestId = deckIds[1];
          let closestD = Infinity;
          for (let k = 1; k < deckIds.length - 1; k++) {
            const dn = nodes.find((n) => n.id === deckIds[k]);
            const d = Math.abs(dn.x - a.x);
            if (d < closestD) {
              closestD = d;
              closestId = dn.id;
            }
          }
          addM(a.id, closestId, cfg.availableMaterials.includes("concrete") ? "concrete" : strutMat);
          // Diagonal brace to neighbor deck nodes
          const ci = deckIds.indexOf(closestId);
          if (ci > 0) addM(a.id, deckIds[ci - 1], strutMat);
          if (ci < deckIds.length - 1) addM(a.id, deckIds[ci + 1], strutMat);
        }
      });
      // Tie low bank anchors when available for extra stiffness
      const la = cfg.anchors.find((a) => a.id === "a_left_low");
      const ra = cfg.anchors.find((a) => a.id === "a_right_low");
      if (la && deckIds.length > 2) addM(la.id, deckIds[1], strutMat);
      if (ra && deckIds.length > 2) addM(ra.id, deckIds[deckIds.length - 2], strutMat);
    }

    return { nodes, members };
  }

  function computeGuideCost(level) {
    if (!level.guide || !level.guide.members) return 0;
    const nodeMap = new Map();
    level.anchors.forEach((a) => nodeMap.set(a.id, a));
    level.guide.nodes.forEach((n) => nodeMap.set(n.id, n));
    let total = 0;
    level.guide.members.forEach((m) => {
      const na = nodeMap.get(m.a);
      const nb = nodeMap.get(m.b);
      if (!na || !nb) return;
      const len = Math.sqrt(Math.pow(nb.x - na.x, 2) + Math.pow(nb.y - na.y, 2));
      total += BC.computeMemberCost(m.material, len, m.reinforcedBy);
    });
    return Math.round(total);
  }

  function makeLevel(spec) {
    const id = spec.id;
    const leftX = spec.leftX;
    const leftY = spec.leftY || 0;
    const rightX = spec.rightX;
    const rightY = spec.rightY || 0;
    const env = spec.env || "river"; // river | valley | canyon
    const minY = spec.minY !== undefined ? spec.minY : (env === "canyon" ? -9 : env === "valley" ? -7 : -5);
    const maxY = spec.maxY !== undefined ? spec.maxY : Math.max(leftY, rightY) + 7;
    const waterLevel = env === "river" ? (spec.waterLevel !== undefined ? spec.waterLevel : Math.min(leftY, rightY) - 2.6) : (spec.waterLevel !== undefined ? spec.waterLevel : null);
    const canyonFloorY = spec.canyonFloorY !== undefined ? spec.canyonFloorY : minY - 1;

    const anchors = [
      { id: "start", x: leftX, y: leftY, type: BC.NODE_TYPES.ROAD, isStart: true, fixed: true },
      { id: "end", x: rightX, y: rightY, type: BC.NODE_TYPES.ROAD, isEnd: true, fixed: true }
    ];

    if (spec.lowAnchors !== false) {
      const drop = spec.lowAnchorDrop || 2;
      anchors.push({ id: "a_left_low", x: leftX, y: leftY - drop, type: BC.NODE_TYPES.ANCHOR, fixed: true });
      anchors.push({ id: "a_right_low", x: rightX, y: rightY - drop, type: BC.NODE_TYPES.ANCHOR, fixed: true });
    }

    if (Array.isArray(spec.extraAnchors)) {
      spec.extraAnchors.forEach((ea) => {
        anchors.push({
          id: ea.id,
          x: ea.x,
          y: ea.y,
          type: ea.type || BC.NODE_TYPES.TERRAIN,
          fixed: true
        });
      });
    }

    const obstacles = Array.isArray(spec.obstacles) ? spec.obstacles.slice() : [];

    // Ensure rock obstacles carry a terrain anchor at top if requested
    obstacles.forEach((obs, idx) => {
      if (obs.type === "rock" && obs.anchor !== false) {
        const aid = "a_rock_" + (idx + 1);
        if (!anchors.some((a) => a.id === aid)) {
          anchors.push({ id: aid, x: obs.x, y: obs.topY, type: BC.NODE_TYPES.TERRAIN, fixed: true });
        }
      }
    });

    const availableMaterials = spec.materials || ["road", "wood"];
    const vehicles = spec.vehicles || ["smallCar"];
    const level = {
      id,
      title: spec.title || `Crossing ${id}`,
      tier: BC.getDifficultyTier(id),
      env,
      description: spec.desc || "Build a sturdy bridge to carry traffic safely across.",
      leftBankX: leftX,
      leftBankY: leftY,
      rightBankX: rightX,
      rightBankY: rightY,
      waterLevel,
      canyonFloorY,
      bounds: {
        minX: leftX - 4,
        maxX: rightX + 4,
        minY: Math.min(minY, Math.min(leftY, rightY) - 4),
        maxY: Math.max(maxY, Math.max(leftY, rightY) + 6)
      },
      anchors,
      obstacles,
      availableMaterials,
      materialLimits: spec.materialLimits || null,
      vehicles,
      starterMembers: spec.starterMembers || [],
      budget: spec.budget || 5000,
      targetBudget: spec.targetBudget || null,
      guide: null
    };

    level.guide = buildGuideBlueprint({
      leftBankX: leftX,
      leftBankY: leftY,
      rightBankX: rightX,
      rightBankY: rightY,
      anchors,
      availableMaterials,
      guideSegLen: spec.guideSegLen || 2,
      guideTrussH: spec.guideTrussH || 2,
      guideStrutMat: spec.guideStrutMat || "wood",
      guideChordMat: spec.guideChordMat || spec.guideStrutMat || "wood",
      guideReinforce: spec.guideReinforce || null,
      guideStyle: spec.guideStyle || "truss"
    });

    // Derive sensible budget headroom from actual guide cost if not explicitly capped tighter
    const guideCost = computeGuideCost(level);
    level.guideCost = guideCost;
    if (!spec.budget) {
      const tierMult = id <= 10 ? 1.55 : id <= 20 ? 1.42 : id <= 30 ? 1.35 : id <= 40 ? 1.28 : 1.24;
      level.budget = Math.ceil((guideCost * tierMult) / 100) * 100;
    } else if (spec.budget < guideCost * 1.1) {
      level.budget = Math.ceil((guideCost * 1.18) / 100) * 100;
    }
    level.targetBudget = Math.ceil(Math.max(guideCost * 1.05, level.budget * 0.82) / 50) * 50;
    if (level.targetBudget > level.budget) level.targetBudget = level.budget;

    return level;
  }

  // Handcrafted 50 distinct levels across 5 difficulty tiers
  const LEVEL_SPECS = [
    // ======================= BEGINNER (1–10) =======================
    {
      id: 1, title: "Brook Crossing", env: "river", leftX: -3, rightX: 3, leftY: 0, rightY: 0,
      materials: ["road", "wood"], vehicles: ["motorcycle"], guideTrussH: 2, guideSegLen: 2,
      desc: "Your first bridge! Build a wooden road across the brook and brace it with triangles."
    },
    {
      id: 2, title: "Timber Creek", env: "river", leftX: -4, rightX: 4, leftY: 0, rightY: 0,
      materials: ["road", "wood"], vehicles: ["smallCar"], guideTrussH: 2, guideSegLen: 2,
      desc: "A small car is heavier than a bike — add overhead or under-deck wood trusses."
    },
    {
      id: 3, title: "Mill Stream", env: "river", leftX: -4, rightX: 4, leftY: 0, rightY: 0,
      materials: ["road", "wood", "rope"], vehicles: ["motorcycle", "smallCar"], guideTrussH: 2, guideSegLen: 2,
      desc: "Two vehicles in a row! Rope is now available for lightweight tension ties."
    },
    {
      id: 4, title: "Stepping Stone", env: "river", leftX: -5, rightX: 5, leftY: 0, rightY: 0,
      materials: ["road", "wood"], vehicles: ["smallCar"], guideTrussH: 2, guideSegLen: 2,
      obstacles: [{ type: "rock", x: 0, topY: -2, bottomY: -6, w: 1.8 }],
      desc: "Use the river stone anchor in the center to carry load straight down."
    },
    {
      id: 5, title: "Hillside Bend", env: "river", leftX: -4, rightX: 4, leftY: 1, rightY: 0,
      materials: ["road", "wood"], vehicles: ["familyCar"], guideTrussH: 2, guideSegLen: 2,
      desc: "Uneven banks introduce a gentle slope — keep your road gradient smooth."
    },
    {
      id: 6, title: "Wide Meadow", env: "river", leftX: -5, rightX: 5, leftY: 0, rightY: 0,
      materials: ["road", "wood", "rope"], vehicles: ["smallCar", "smallCar"], guideTrussH: 2, guideSegLen: 2,
      desc: "A wider river needs balanced triangles across the entire span."
    },
    {
      id: 7, title: "Rope Ravine", env: "valley", leftX: -4, rightX: 4, leftY: 1, rightY: 1,
      materials: ["road", "wood", "rope"], vehicles: ["motorcycle", "motorcycle"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_l", x: -3, y: 4, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_r", x: 3, y: 4, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Hang a lightweight deck from the overhead suspension anchors using rope!"
    },
    {
      id: 8, title: "Twin Boulders", env: "river", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood"], vehicles: ["familyCar", "smallCar"], guideTrussH: 2, guideSegLen: 2,
      obstacles: [
        { type: "rock", x: -2, topY: -2, bottomY: -6, w: 1.5 },
        { type: "rock", x: 2, topY: -2, bottomY: -6, w: 1.5 }
      ],
      desc: "Two rocky pillars divide this river into three short bays."
    },
    {
      id: 9, title: "Uphill Ferry", env: "river", leftX: -5, rightX: 5, leftY: -1, rightY: 1,
      materials: ["road", "wood", "rope"], vehicles: ["familyCar", "familyCar"], guideTrussH: 2, guideSegLen: 2,
      desc: "Climb two meters from the west bank to the east bank under twin cars."
    },
    {
      id: 10, title: "Canal Lock", env: "river", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood", "rope"], vehicles: ["smallCar", "familyCar", "smallCar"], guideTrussH: 3, guideSegLen: 2,
      desc: "Beginner finale! Carry a three-car convoy cleanly across the canal."
    },

    // ======================= EASY (11–20) =======================
    {
      id: 11, title: "Steel Foundry", env: "river", leftX: -5, rightX: 5, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 2,
      desc: "Steel beams unlocked! Combine steel chords with wood diagonals for heavy vans."
    },
    {
      id: 12, title: "Iron Creek", env: "river", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["van", "familyCar"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 2,
      desc: "Carry a delivery van and family car without exceeding your steel budget."
    },
    {
      id: 13, title: "Timber Ridge", env: "valley", leftX: -5, rightX: 5, leftY: 2, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 2,
      desc: "Descend across a dry valley using angled truss geometry."
    },
    {
      id: 14, title: "Transit Pass", env: "river", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["bus"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      desc: "First city bus! Tip: draw Steel over Road segments to reinforce the deck."
    },
    {
      id: 15, title: "Split Channel", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["van", "van"], guideStrutMat: "wood", guideChordMat: "steel", guideTrussH: 2,
      obstacles: [{ type: "rock", x: 0, topY: -2, bottomY: -6, w: 1.8 }],
      desc: "Anchor a central pier on the island rock to span 14 meters economically."
    },
    {
      id: 16, title: "Quarry Step", env: "canyon", leftX: -6, rightX: 6, leftY: 0, rightY: 2,
      materials: ["road", "wood", "steel"], vehicles: ["familyCar", "van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      desc: "Build an inclined steel-and-wood bridge up the quarry cliff."
    },
    {
      id: 17, title: "Depot Crossing", env: "river", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "rope"], vehicles: ["bus"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      desc: "Taller trusses reduce chord tension dramatically on bus crossings."
    },
    {
      id: 18, title: "Twin Piers", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel"], vehicles: ["bus", "smallCar"], guideStrutMat: "wood", guideChordMat: "steel", guideTrussH: 2,
      obstacles: [
        { type: "rock", x: -3, topY: -3, bottomY: -7, w: 1.5 },
        { type: "rock", x: 3, topY: -3, bottomY: -7, w: 1.5 }
      ],
      desc: "Low river piers require diagonal bracing to avoid buckling."
    },
    {
      id: 19, title: "Steel Economy", env: "valley", leftX: -6, rightX: 6, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel"], vehicles: ["lightTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      materialLimits: { steel: 26 },
      desc: "Limited steel supply! Spend steel only on the highest-stress members."
    },
    {
      id: 20, title: "Commuter Run", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "rope"], vehicles: ["van", "bus", "smallCar"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      desc: "Easy finale! Three vehicles including a city bus test your endurance."
    },

    // ======================= INTERMEDIATE (21–30) =======================
    {
      id: 21, title: "Cable Gate", env: "valley", leftX: -6, rightX: 6, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable"], vehicles: ["van", "van"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_l", x: -5, y: 5, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_c", x: 0, y: 5, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_r", x: 5, y: 5, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Steel Cables unlocked! They excel in pure tension but cannot carry compression."
    },
    {
      id: 22, title: "Deep Gorge", env: "valley", leftX: -6, rightX: 6, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel", "cable"], vehicles: ["bus"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      lowAnchorDrop: 4,
      desc: "Deep valley banks offer low anchors for dramatic arched under-support."
    },
    {
      id: 23, title: "Suspension Trial", env: "canyon", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "rope"], vehicles: ["familyCar", "van"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_l", x: -4, y: 5, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_r", x: 4, y: 5, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Suspend the middle roadway from canyon rim cable towers."
    },
    {
      id: 24, title: "Sunken Shelf", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable"], vehicles: ["lightTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      obstacles: [{ type: "rock", x: -1, topY: -3, bottomY: -8, w: 1.8 }],
      desc: "Off-center rock shelf creates an asymmetric span — brace the long side!"
    },
    {
      id: 25, title: "Windy Ridge", env: "valley", leftX: -6, rightX: 6, leftY: 2, rightY: -1,
      materials: ["road", "wood", "steel", "cable"], vehicles: ["van", "lightTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      desc: "A steep 3-meter elevation drop tests axial forces along your inclined truss."
    },
    {
      id: 26, title: "Concrete Pier", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["lightTruck", "bus"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 3,
      obstacles: [{ type: "rock", x: 0, topY: -4, bottomY: -8, w: 2.0 }],
      desc: "Reinforced Concrete unlocked! Unmatched compression strength for piers and arches."
    },
    {
      id: 27, title: "Dual Spire", env: "canyon", leftX: -8, rightX: 8, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["bus", "van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      obstacles: [
        { type: "rock", x: -3, topY: -3, bottomY: -9, w: 1.4 },
        { type: "rock", x: 3, topY: -3, bottomY: -9, w: 1.4 }
      ],
      desc: "Sixteen-meter canyon with twin rocky spires for concrete column supports."
    },
    {
      id: 28, title: "High Anchor", env: "canyon", leftX: -7, rightX: 7, leftY: 0, rightY: 2,
      materials: ["road", "wood", "steel", "cable"], vehicles: ["lightTruck"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_l", x: -6, y: 5, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_m", x: 0, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_r", x: 6, y: 6, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Diagonal uphill road hung beneath three staggered suspension anchors."
    },
    {
      id: 29, title: "Archway Gorge", env: "valley", leftX: -7, rightX: 7, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel", "concrete"], vehicles: ["lightTruck", "smallCar"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 3,
      guideReinforce: "steel", lowAnchorDrop: 4,
      desc: "Deep abutments are ideal for heavy concrete compression chords."
    },
    {
      id: 30, title: "Triple Valley", env: "valley", leftX: -8, rightX: 8, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete", "rope"], vehicles: ["bus", "van", "familyCar"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: 0, topY: -3, bottomY: -8, w: 1.8 }],
      desc: "Intermediate finale! All six materials unlocked for a heavy multi-vehicle test."
    },

    // ======================= ADVANCED (31–40) =======================
    {
      id: 31, title: "Freight Line", env: "river", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      desc: "Heavy Truck arrives (13.5 t)! Reinforce the road deck with Steel or Concrete."
    },
    {
      id: 32, title: "Iron Span", env: "canyon", leftX: -8, rightX: 8, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "concrete"], vehicles: ["heavyTruck"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 3,
      guideReinforce: "steel", lowAnchors: false,
      desc: "No lower anchors! Your overhead truss must carry the entire load to the endpoints."
    },
    {
      id: 33, title: "Steep Quarry", env: "canyon", leftX: -7, rightX: 7, leftY: -1, rightY: 2,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck", "van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      desc: "Haul a heavy truck three meters uphill across a deep canyon."
    },
    {
      id: 34, title: "Long Estuary", env: "river", leftX: -9, rightX: 9, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["lightTruck", "lightTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: -3, topY: -3, bottomY: -7, w: 1.6 }, { type: "rock", x: 3, topY: -3, bottomY: -7, w: 1.6 }],
      desc: "An 18-meter estuary crossing carrying back-to-back light trucks."
    },
    {
      id: 35, title: "Cable Mammoth", env: "canyon", leftX: -8, rightX: 8, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_1", x: -6, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_2", x: -2, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_3", x: 2, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_4", x: 6, y: 6, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Four overhead cable anchors make a dramatic high-capacity suspension span."
    },
    {
      id: 36, title: "Concrete Ration", env: "valley", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "concrete"], vehicles: ["heavyTruck", "smallCar"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 3,
      guideReinforce: "steel", materialLimits: { concrete: 8 },
      desc: "Restricted concrete quota — place compression piers only where they matter most."
    },
    {
      id: 37, title: "Off-Center Reef", env: "river", leftX: -9, rightX: 9, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: 4, topY: -2, bottomY: -7, w: 1.8 }],
      desc: "The reef supports the east span, leaving a long 13-meter unsupported west stretch."
    },
    {
      id: 38, title: "Twin Heavy", env: "valley", leftX: -8, rightX: 8, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck", "lightTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 4,
      guideReinforce: "steel",
      desc: "Both trucks roll onto the bridge in sequence — keep peak deflection minimal."
    },
    {
      id: 39, title: "Skyline Drop", env: "canyon", leftX: -8, rightX: 8, leftY: 3, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["bus", "heavyTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      desc: "A dramatic descending canyon bridge carrying both a city bus and a heavy truck."
    },
    {
      id: 40, title: "Dam Approach", env: "river", leftX: -9, rightX: 9, leftY: 0, rightY: 1,
      materials: ["road", "wood", "steel", "cable", "concrete", "rope"], vehicles: ["heavyTruck", "bus", "van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 3,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: 0, topY: -3, bottomY: -8, w: 2.0 }],
      desc: "Advanced finale! Heavy convoy over a wide dam spillway."
    },

    // ======================= EXPERT (41–50) =======================
    {
      id: 41, title: "Titan Rig", env: "canyon", leftX: -7, rightX: 7, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["construction"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 4,
      guideReinforce: "steel",
      desc: "The 17.5-tonne Construction Rig enters! Build serious reinforced steel & concrete."
    },
    {
      id: 42, title: "Iron Gorge", env: "canyon", leftX: -9, rightX: 9, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck", "heavyTruck"], guideStyle: "rope",
      lowAnchors: false,
      extraAnchors: [
        { id: "a_sus_1", x: -7, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_2", x: -3, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_3", x: 3, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_4", x: 7, y: 6, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "No low anchors — hang a twin-truck steel canyon crossing from overhead cable towers."
    },
    {
      id: 43, title: "Grand Viaduct", env: "valley", leftX: -10, rightX: 10, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["construction"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 4,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: -4, topY: -4, bottomY: -9, w: 1.6 }, { type: "rock", x: 4, topY: -4, bottomY: -9, w: 1.6 }],
      desc: "A 20-meter viaduct across a deep valley for heavy construction machinery."
    },
    {
      id: 44, title: "High Wire", env: "canyon", leftX: -9, rightX: 9, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["construction", "smallCar"], guideStyle: "rope",
      extraAnchors: [
        { id: "a_sus_1", x: -7, y: 6, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_2", x: -3, y: 7, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_3", x: 3, y: 7, type: BC.NODE_TYPES.SUSPENSION },
        { id: "a_sus_4", x: 7, y: 6, type: BC.NODE_TYPES.SUSPENSION }
      ],
      desc: "Arching suspension towers carry a monumental 17.5-tonne rig."
    },
    {
      id: 45, title: "Asymmetric Beast", env: "river", leftX: -10, rightX: 10, leftY: -1, rightY: 2,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck", "construction"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 4,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: -2, topY: -3, bottomY: -8, w: 1.8 }],
      desc: "Steep climb, off-center pier, and extreme consecutive axle loads."
    },
    {
      id: 46, title: "Steel Squeeze", env: "valley", leftX: -8, rightX: 8, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["construction"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 4,
      guideReinforce: "steel",
      desc: "High-strength steel & concrete trusses absorb extreme construction rig loads."
    },
    {
      id: 47, title: "Triple Convoy", env: "river", leftX: -9, rightX: 9, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete", "rope"], vehicles: ["lightTruck", "heavyTruck", "bus"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 4,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: 0, topY: -3, bottomY: -8, w: 1.8 }],
      desc: "Heavy industrial convoy rolling non-stop over an 18-meter river."
    },
    {
      id: 48, title: "Abyssal Crossing", env: "canyon", leftX: -10, rightX: 10, leftY: 2, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete"], vehicles: ["heavyTruck", "heavyTruck"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 4,
      guideReinforce: "steel", lowAnchorDrop: 4,
      obstacles: [{ type: "rock", x: 0, topY: -4, bottomY: -10, w: 2.0 }],
      desc: "Deepest canyon drop in the campaign — anchor your twin-truck bridge on the central spire."
    },
    {
      id: 49, title: "Industrial Bay", env: "river", leftX: -10, rightX: 10, leftY: 0, rightY: 0,
      materials: ["road", "wood", "steel", "cable", "concrete", "rope"], vehicles: ["construction", "lightTruck"], guideStrutMat: "steel", guideChordMat: "concrete", guideTrussH: 4,
      guideReinforce: "steel",
      obstacles: [
        { type: "rock", x: -5, topY: -3, bottomY: -8, w: 1.5 },
        { type: "rock", x: 5, topY: -3, bottomY: -8, w: 1.5 }
      ],
      desc: "Twin harbor rocks flank a massive 10-meter central shipping channel."
    },
    {
      id: 50, title: "Masterpiece Span", env: "canyon", leftX: -11, rightX: 11, leftY: 1, rightY: 1,
      materials: ["road", "wood", "steel", "cable", "concrete", "rope"], vehicles: ["construction", "heavyTruck", "van"], guideStrutMat: "steel", guideChordMat: "steel", guideTrussH: 4,
      guideReinforce: "steel",
      obstacles: [{ type: "rock", x: 0, topY: -4, bottomY: -10, w: 2.0 }],
      desc: "The ultimate engineering exam: 22-meter canyon, triple heavy convoy, and strict budget!"
    }
  ];

  let cachedLevels = null;

  function getLevels() {
    if (!cachedLevels) {
      cachedLevels = LEVEL_SPECS.map(makeLevel);
    }
    return cachedLevels;
  }

  function getLevelById(id) {
    const levels = getLevels();
    const n = Number(id);
    return levels.find((l) => l.id === n) || levels[0];
  }

  function getTotalLevels() {
    return LEVEL_SPECS.length;
  }

  BC.levels = {
    getLevels,
    getLevelById,
    getTotalLevels,
    buildGuideBlueprint,
    computeGuideCost,
    makeLevel
  };
})(window);
