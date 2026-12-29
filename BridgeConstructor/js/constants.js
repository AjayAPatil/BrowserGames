/* ============================================================================
   Bridge Constructor — Constants & Engineering Specifications
   Units:
     Length: meters (m) — 1 grid cell = 1.0 m
     Mass:   metric tonnes (t)
     Force:  kilonewtons (kN) — F = m * g where g = 9.81 m/s^2
     Cost:   Construction Credits (virtual in-game currency)
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  BC.VERSION = "1.0.0";
  BC.GRAVITY = 9.81; // m/s^2
  BC.GRID_SIZE = 1.0; // meters per grid cell
  BC.SNAP_RADIUS = 0.55; // meters
  BC.NODE_HIT_RADIUS = 0.52; // meters
  BC.MEMBER_HIT_RADIUS = 0.34; // meters
  BC.MAX_MEMBER_LENGTH = 8.0; // meters (prevents absurdly long single sticks)
  BC.MIN_MEMBER_LENGTH = 0.7; // meters

  // Stress thresholds (ratio = |force| / capacity)
  BC.STRESS = {
    SAFE: 0.5,
    HIGH: 0.75,
    CRITICAL: 1.0,
    INSTANT_BREAK: 1.25,
    OVERLOAD_GRACE_SEC: 0.14 // brief overload tolerance prevents single-frame solver spikes
  };

  // Fixed-timestep deterministic physics defaults
  BC.PHYSICS = {
    FIXED_DT: 1 / 60,
    SUBSTEPS: 8,
    MAX_NODE_SPEED: 28, // m/s safety clamp
    MAX_DEFORMATION: 16, // m safety abort distance from bounds
    DAMPING: 0.996,
    AIR_DRAG: 0.9985,
    ROAD_DEFAULT_BENDING_K: 0 // true pin-jointed truss behavior
  };

  // Node types
  BC.NODE_TYPES = {
    ROAD: "road",
    SUPPORT: "support",
    ANCHOR: "anchor",
    TERRAIN: "terrain",
    SUSPENSION: "suspension"
  };

  // Construction Materials (6 materials per specification)
  // tensionOnly: cables/ropes resist tension only and go slack in compression
  // isRoad: drivable road deck surface
  // canReinforceRoad: placing steel/concrete over an existing road upgrades its deck strength
  BC.MATERIALS = {
    road: {
      id: "road",
      label: "Road",
      fullName: "Wooden Road",
      shortDesc: "Drivable timber deck",
      costPerMeter: 100,
      maxTension: 56,
      maxCompression: 52,
      stiffness: 9000, // kN (EA)
      massPerMeter: 0.22, // t/m
      bucklingFactor: 0.15,
      tensionOnly: false,
      isRoad: true,
      canReinforceRoad: false,
      thickness: 0.26,
      color: "#9a6334",
      colorAccent: "#5c3818",
      surfaceColor: "#334155"
    },
    wood: {
      id: "wood",
      label: "Wood",
      fullName: "Wooden Support",
      shortDesc: "Light truss strut",
      costPerMeter: 60,
      maxTension: 68,
      maxCompression: 58,
      stiffness: 7800,
      massPerMeter: 0.12,
      bucklingFactor: 0.14,
      tensionOnly: false,
      isRoad: false,
      canReinforceRoad: false,
      thickness: 0.16,
      color: "#c27d38",
      colorAccent: "#7a4a1c"
    },
    steel: {
      id: "steel",
      label: "Steel",
      fullName: "Steel Beam",
      shortDesc: "Strong heavy girder",
      costPerMeter: 155,
      maxTension: 320,
      maxCompression: 290,
      stiffness: 26000,
      massPerMeter: 0.26,
      bucklingFactor: 0.06,
      tensionOnly: false,
      isRoad: false,
      canReinforceRoad: true,
      thickness: 0.2,
      color: "#475569",
      colorAccent: "#1e293b"
    },
    cable: {
      id: "cable",
      label: "Cable",
      fullName: "Steel Cable",
      shortDesc: "Tension-only hanger",
      costPerMeter: 105,
      maxTension: 340,
      maxCompression: 0,
      stiffness: 17500,
      massPerMeter: 0.08,
      bucklingFactor: 0,
      tensionOnly: true,
      isRoad: false,
      canReinforceRoad: false,
      thickness: 0.09,
      color: "#1e3a5f",
      colorAccent: "#0f172a"
    },
    concrete: {
      id: "concrete",
      label: "Concrete",
      fullName: "Reinforced Concrete",
      shortDesc: "Heavy compression pier",
      costPerMeter: 200,
      maxTension: 190,
      maxCompression: 460,
      stiffness: 34000,
      massPerMeter: 0.42,
      bucklingFactor: 0.03,
      tensionOnly: false,
      isRoad: false,
      canReinforceRoad: true,
      thickness: 0.28,
      color: "#7d8896",
      colorAccent: "#475569"
    },
    rope: {
      id: "rope",
      label: "Rope",
      fullName: "Rope",
      shortDesc: "Light budget tension",
      costPerMeter: 38,
      maxTension: 56,
      maxCompression: 0,
      stiffness: 2600,
      massPerMeter: 0.03,
      bucklingFactor: 0,
      tensionOnly: true,
      isRoad: false,
      canReinforceRoad: false,
      thickness: 0.08,
      color: "#b89658",
      colorAccent: "#705629"
    }
  };

  BC.MATERIAL_ORDER = ["road", "wood", "steel", "cable", "concrete", "rope"];

  // Reinforced road deck specs (when Steel or Concrete is applied over Road)
  BC.REINFORCED_ROAD = {
    steel: {
      label: "Steel-Reinforced Road",
      maxTension: 360,
      maxCompression: 330,
      stiffness: 29000,
      massPerMeter: 0.38,
      bucklingFactor: 0.05,
      extraCostPerMeter: 120,
      color: "#334155",
      colorAccent: "#0f172a"
    },
    concrete: {
      label: "Concrete Deck Road",
      maxTension: 280,
      maxCompression: 490,
      stiffness: 36000,
      massPerMeter: 0.56,
      bucklingFactor: 0.03,
      extraCostPerMeter: 165,
      color: "#64748b",
      colorAccent: "#334155"
    }
  };

  // Compute effective member properties (accounting for road reinforcement and buckling)
  BC.getMemberProps = function getMemberProps(materialId, reinforcedBy, length) {
    const base = BC.MATERIALS[materialId] || BC.MATERIALS.wood;
    let maxTension = base.maxTension;
    let maxCompression = base.maxCompression;
    let stiffness = base.stiffness;
    let massPerMeter = base.massPerMeter;
    let bucklingFactor = base.bucklingFactor;
    let fullName = base.fullName;

    if (materialId === "road" && reinforcedBy && BC.REINFORCED_ROAD[reinforcedBy]) {
      const r = BC.REINFORCED_ROAD[reinforcedBy];
      maxTension = r.maxTension;
      maxCompression = r.maxCompression;
      stiffness = r.stiffness;
      massPerMeter = r.massPerMeter;
      bucklingFactor = r.bucklingFactor;
      fullName = r.label;
    }

    const L = Math.max(BC.MIN_MEMBER_LENGTH, Number(length) || 1);
    let effectiveCompression = maxCompression;
    if (!base.tensionOnly && bucklingFactor > 0 && L > 2.2) {
      const factor = 1 / (1 + bucklingFactor * Math.pow(L - 2.2, 1.18));
      effectiveCompression = maxCompression * Math.max(0.45, Math.min(1, factor));
    }

    return {
      materialId,
      reinforcedBy: reinforcedBy || null,
      fullName,
      maxTension,
      maxCompression: effectiveCompression,
      baseCompression: maxCompression,
      stiffness,
      massPerMeter,
      tensionOnly: base.tensionOnly,
      isRoad: base.isRoad,
      thickness: base.thickness,
      costPerMeter: base.costPerMeter
    };
  };

  BC.computeMemberCost = function computeMemberCost(materialId, length, reinforcedBy) {
    const base = BC.MATERIALS[materialId] || BC.MATERIALS.wood;
    let cost = base.costPerMeter * length;
    if (materialId === "road" && reinforcedBy && BC.REINFORCED_ROAD[reinforcedBy]) {
      cost += BC.REINFORCED_ROAD[reinforcedBy].extraCostPerMeter * length;
    }
    return Math.max(10, Math.round(cost / 5) * 5);
  };

  // 8 Vehicle types (progressively heavier)
  BC.VEHICLES = {
    motorcycle: {
      id: "motorcycle",
      name: "Motorcycle",
      weightTonnes: 0.45,
      wheelbase: 1.1,
      bodyLength: 1.55,
      bodyHeight: 0.95,
      wheelRadius: 0.24,
      speed: 4.4,
      color: "#e11d48",
      accent: "#881337",
      frontLoadBias: 0.46
    },
    smallCar: {
      id: "smallCar",
      name: "Small Car",
      weightTonnes: 1.25,
      wheelbase: 1.6,
      bodyLength: 2.35,
      bodyHeight: 1.05,
      wheelRadius: 0.28,
      speed: 3.9,
      color: "#2563eb",
      accent: "#1e3a8a",
      frontLoadBias: 0.54
    },
    familyCar: {
      id: "familyCar",
      name: "Family Car",
      weightTonnes: 2.0,
      wheelbase: 1.9,
      bodyLength: 2.75,
      bodyHeight: 1.18,
      wheelRadius: 0.3,
      speed: 3.6,
      color: "#0d9488",
      accent: "#115e59",
      frontLoadBias: 0.53
    },
    van: {
      id: "van",
      name: "Delivery Van",
      weightTonnes: 3.4,
      wheelbase: 2.15,
      bodyLength: 3.2,
      bodyHeight: 1.55,
      wheelRadius: 0.33,
      speed: 3.25,
      color: "#f59e0b",
      accent: "#92400e",
      frontLoadBias: 0.52
    },
    bus: {
      id: "bus",
      name: "City Bus",
      weightTonnes: 6.8,
      wheelbase: 2.85,
      bodyLength: 4.1,
      bodyHeight: 1.85,
      wheelRadius: 0.37,
      speed: 2.9,
      color: "#16a34a",
      accent: "#14532d",
      frontLoadBias: 0.48
    },
    lightTruck: {
      id: "lightTruck",
      name: "Light Truck",
      weightTonnes: 8.8,
      wheelbase: 2.55,
      bodyLength: 3.7,
      bodyHeight: 1.75,
      wheelRadius: 0.38,
      speed: 2.75,
      color: "#c8431e",
      accent: "#7c2d12",
      frontLoadBias: 0.5
    },
    heavyTruck: {
      id: "heavyTruck",
      name: "Heavy Truck",
      weightTonnes: 13.5,
      wheelbase: 3.1,
      bodyLength: 4.5,
      bodyHeight: 2.05,
      wheelRadius: 0.42,
      speed: 2.4,
      color: "#7c3aed",
      accent: "#4c1d95",
      frontLoadBias: 0.46
    },
    construction: {
      id: "construction",
      name: "Construction Rig",
      weightTonnes: 17.5,
      wheelbase: 3.2,
      bodyLength: 4.7,
      bodyHeight: 2.25,
      wheelRadius: 0.46,
      speed: 2.15,
      color: "#eab308",
      accent: "#713f12",
      frontLoadBias: 0.48
    }
  };

  BC.VEHICLE_ORDER = [
    "motorcycle",
    "smallCar",
    "familyCar",
    "van",
    "bus",
    "lightTruck",
    "heavyTruck",
    "construction"
  ];

  // Formatting helpers
  BC.formatCredits = function formatCredits(amount) {
    const n = Math.round(Number(amount) || 0);
    return n.toLocaleString("en-US") + " Cr";
  };

  BC.getStressColor = function getStressColor(ratio, broken) {
    if (broken) return "#dc2626";
    if (!Number.isFinite(ratio)) return "#16a34a";
    if (ratio >= BC.STRESS.HIGH) return "#ea580c"; // Orange critical
    if (ratio >= BC.STRESS.SAFE) return "#ca8a04"; // Yellow high
    return "#16a34a"; // Green safe
  };

  BC.getStressLabel = function getStressLabel(ratio, broken) {
    if (broken) return "FAILED";
    if (ratio >= BC.STRESS.HIGH) return "Critical";
    if (ratio >= BC.STRESS.SAFE) return "High";
    return "Safe";
  };

  BC.TIER_LABELS = {
    beginner: "Beginner",
    easy: "Easy",
    intermediate: "Intermediate",
    advanced: "Advanced",
    expert: "Expert"
  };

  BC.TIER_COLORS = {
    beginner: "#16a34a",
    easy: "#0284c7",
    intermediate: "#ca8a04",
    advanced: "#ea580c",
    expert: "#dc2626"
  };

  BC.getDifficultyTier = function getDifficultyTier(levelNum) {
    if (levelNum <= 10) return "beginner";
    if (levelNum <= 20) return "easy";
    if (levelNum <= 30) return "intermediate";
    if (levelNum <= 40) return "advanced";
    return "expert";
  };
})(window);
