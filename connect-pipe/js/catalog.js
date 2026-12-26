/* ============================================================================
   Connect Pipe — Plumbing Component Catalog
   Works in both Browser (window.ConnectPipeCatalog) and Node.js (module.exports).
   ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ConnectPipeCatalog = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // Cardinal directions
  const DIRS = ["N", "E", "S", "W"];
  const DIR_DELTA = {
    N: { dx: 0, dy: -1 },
    E: { dx: 1, dy: 0 },
    S: { dx: 0, dy: 1 },
    W: { dx: -1, dy: 0 }
  };
  const OPPOSITE = { N: "S", E: "W", S: "N", W: "E" };

  function rotateDir(dir, steps) {
    const idx = DIRS.indexOf(dir);
    if (idx === -1) return dir;
    const norm = ((steps % 4) + 4) % 4;
    return DIRS[(idx + norm) % 4];
  }

  function rotatePorts(ports, rotation) {
    const steps = ((Math.round(rotation || 0) % 4) + 4) % 4;
    if (steps === 0) return ports.slice();
    return ports.map((d) => rotateDir(d, steps));
  }

  // Toolbar component definitions (player-placeable)
  const PLACEABLE = [
    // ---- BASIC PIPES ----
    {
      id: "straight_cold",
      name: "Cold Pipe",
      shortName: "Cold",
      category: "pipes",
      kind: "pipe",
      lineType: "cold",
      defaultLength: 2,
      minLength: 1,
      maxLength: 6,
      rotatable: true,
      cuttable: true,
      basePorts: ["E", "W"],
      description: "Blue cold water straight pipe (2 cells). Cut or stretch to fit."
    },
    {
      id: "straight_hot",
      name: "Hot Pipe",
      shortName: "Hot",
      category: "pipes",
      kind: "pipe",
      lineType: "hot",
      defaultLength: 2,
      minLength: 1,
      maxLength: 6,
      rotatable: true,
      cuttable: true,
      basePorts: ["E", "W"],
      description: "Red hot water straight pipe (2 cells). Cut or stretch to fit."
    },
    {
      id: "straight_drain",
      name: "Drain Pipe",
      shortName: "Drain",
      category: "pipes",
      kind: "pipe",
      lineType: "drain",
      defaultLength: 2,
      minLength: 1,
      maxLength: 6,
      rotatable: true,
      cuttable: true,
      basePorts: ["E", "W"],
      description: "Grey drainage pipe (2 cells) for waste lines."
    },
    {
      id: "short_pipe",
      name: "Short Pipe",
      shortName: "Short",
      category: "pipes",
      kind: "pipe",
      lineType: "auto",
      defaultLength: 1,
      minLength: 1,
      maxLength: 1,
      rotatable: true,
      cuttable: false,
      basePorts: ["E", "W"],
      description: "1-cell pipe section. Adapts to cold, hot, or drain line."
    },
    {
      id: "long_pipe",
      name: "Long Pipe",
      shortName: "Long",
      category: "pipes",
      kind: "pipe",
      lineType: "auto",
      defaultLength: 3,
      minLength: 1,
      maxLength: 6,
      rotatable: true,
      cuttable: true,
      basePorts: ["E", "W"],
      description: "3-cell straight pipe. Great for long runs; cut to exact size."
    },
    {
      id: "adjustable_pipe",
      name: "Adjustable",
      shortName: "Adjust",
      category: "pipes",
      kind: "pipe",
      lineType: "auto",
      defaultLength: 2,
      minLength: 1,
      maxLength: 6,
      rotatable: true,
      cuttable: true,
      resizable: true,
      basePorts: ["E", "W"],
      description: "Telescoping pipe (1–6 cells). Drag its tip handle to resize."
    },
    {
      id: "flex_pipe",
      name: "Flex Pipe",
      shortName: "Flex",
      category: "pipes",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["N", "E"],
      description: "Braided flexible hose — bends cleanly around corners."
    },

    // ---- PIPE JOINTS ----
    {
      id: "elbow_90",
      name: "90° Elbow",
      shortName: "90°",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "S"],
      description: "Sharp 90-degree corner bend. Rotate to face needed sides."
    },
    {
      id: "elbow_45",
      name: "45° Elbow",
      shortName: "45°",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "S"],
      description: "Smooth chamfered 45-degree bend fitting for angled runs."
    },
    {
      id: "t_joint",
      name: "T-Joint",
      shortName: "T-Joint",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "S", "W"],
      description: "3-way branch connector to split one line into two."
    },
    {
      id: "cross_joint",
      name: "Cross Joint",
      shortName: "Cross",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      supportsBridge: true,
      basePorts: ["N", "E", "S", "W"],
      description: "4-way junction. Tap to toggle Bridge Mode so hot & cold can cross!"
    },
    {
      id: "straight_connector",
      name: "Connector",
      shortName: "Joiner",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "W"],
      description: "Straight coupling that joins two pipe ends together."
    },
    {
      id: "reducer",
      name: "Reducer",
      shortName: "Reducer",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "W"],
      description: "Transitions a main supply line to a narrower appliance branch."
    },
    {
      id: "cap",
      name: "Pipe Cap",
      shortName: "Cap",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isCap: true,
      basePorts: ["W"],
      description: "Seals an open pipe endpoint to stop water leaks."
    },
    {
      id: "end_connector",
      name: "End Adapter",
      shortName: "Adapter",
      category: "joints",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["E", "W"],
      description: "Threaded end connector for clean appliance hookups."
    },

    // ---- ADDITIONAL COMPONENTS ----
    {
      id: "valve",
      name: "Water Valve",
      shortName: "Valve",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isValve: true,
      basePorts: ["E", "W"],
      description: "Gate valve. Tap in Move mode to Open or Close water flow."
    },
    {
      id: "stopcock",
      name: "Stopcock",
      shortName: "Stopcock",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isValve: true,
      basePorts: ["E", "W"],
      description: "Main shutoff cock. Tap to turn line ON or OFF."
    },
    {
      id: "pump",
      name: "Water Pump",
      shortName: "Pump",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isPump: true,
      basePorts: ["E", "W"],
      description: "Boosts water pressure back to 100% for long networks."
    },
    {
      id: "filter",
      name: "Water Filter",
      shortName: "Filter",
      category: "parts",
      kind: "fitting",
      lineType: "cold",
      rotatable: true,
      isFilter: true,
      basePorts: ["E", "W"],
      description: "Purifies cold drinking water lines."
    },
    {
      id: "meter",
      name: "Water Meter",
      shortName: "Meter",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isMeter: true,
      basePorts: ["E", "W"],
      description: "Measures water flow rate with a live spinning dial."
    },
    {
      id: "regulator",
      name: "Regulator",
      shortName: "Regul.",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      isRegulator: true,
      basePorts: ["E", "W"],
      description: "Stabilizes water pressure on factory and multi-branch lines."
    },
    {
      id: "splitter",
      name: "Splitter",
      shortName: "Splitter",
      category: "parts",
      kind: "fitting",
      lineType: "auto",
      rotatable: true,
      basePorts: ["N", "E", "S", "W"],
      description: "Manifold distributor block branching flow up to 4 ways."
    },
    {
      id: "geyser",
      name: "Geyser",
      shortName: "Geyser",
      category: "parts",
      kind: "geyser",
      lineType: "cold",
      rotatable: true,
      isGeyser: true,
      basePorts: ["W", "E"],
      coldPort: "W",
      hotPort: "E",
      description: "Heats Cold inlet (Blue) into Hot outlet (Red) water!"
    }
  ];

  // Quick lookup map
  const PLACEABLE_MAP = {};
  PLACEABLE.forEach((p) => {
    PLACEABLE_MAP[p.id] = p;
  });

  // Water source fixture definitions
  const SOURCES = {
    overhead_tank: { label: "Overhead Tank", short: "Tank", waterType: "cold", pressure: 100 },
    underground_tank: { label: "Ground Tank", short: "UG Tank", waterType: "cold", pressure: 85 },
    borewell: { label: "Borewell", short: "Well", waterType: "cold", pressure: 90 },
    water_pump_source: { label: "Main Pump", short: "Pump", waterType: "cold", pressure: 100 },
    hot_supply: { label: "Hot Boiler", short: "Boiler", waterType: "hot", pressure: 95 },
    drain_source: { label: "Waste Outlet", short: "Waste", waterType: "drain", pressure: 80 }
  };

  // Water destination / appliance definitions
  const APPLIANCES = {
    // Home Cold
    kitchen_tap: { label: "Kitchen Tap", short: "Kitchen", requiredType: "cold" },
    washbasin: { label: "Washbasin", short: "Basin", requiredType: "cold" },
    toilet: { label: "Toilet", short: "Toilet", requiredType: "cold" },
    washing_machine: { label: "Washer", short: "Washer", requiredType: "cold" },
    water_filter_dest: { label: "Filter Tap", short: "Filter", requiredType: "cold" },
    outdoor_tap: { label: "Outdoor Tap", short: "Outdoor", requiredType: "cold" },
    // Home Hot
    shower: { label: "Shower", short: "Shower", requiredType: "hot" },
    hot_washbasin: { label: "Hot Basin", short: "Hot Basin", requiredType: "hot" },
    hot_kitchen_tap: { label: "Hot Tap", short: "Hot Tap", requiredType: "hot" },
    // Home Drain
    floor_drain: { label: "Floor Drain", short: "Drain", requiredType: "drain" },
    // Factory
    production_unit: { label: "Prod. Unit", short: "Prod", requiredType: "cold" },
    factory_machine: { label: "Machine", short: "Machine", requiredType: "cold" },
    cooling_system: { label: "Cooling", short: "Cooling", requiredType: "cold" },
    wash_station: { label: "Wash Stn", short: "Wash", requiredType: "cold" },
    hot_factory_line: { label: "Hot Process", short: "Hot Line", requiredType: "hot" },
    industrial_filter: { label: "Ind. Filter", short: "Filter", requiredType: "cold" },
    factory_tank_dest: { label: "Reserve Tank", short: "Tank", requiredType: "cold" },
    // Farm
    farm_tank: { label: "Farm Tank", short: "Tank", requiredType: "cold" },
    crop_field: { label: "Crop Field", short: "Crops", requiredType: "cold" },
    drip_irrigation: { label: "Drip Line", short: "Drip", requiredType: "cold" },
    greenhouse: { label: "Greenhouse", short: "Greenh.", requiredType: "cold" },
    sprinkler: { label: "Sprinkler", short: "Sprinkl.", requiredType: "cold" },
    // Animal Farm
    cattle_station: { label: "Cattle Drink", short: "Cattle", requiredType: "cold" },
    poultry_drinker: { label: "Poultry", short: "Poultry", requiredType: "cold" },
    water_trough: { label: "Trough", short: "Trough", requiredType: "cold" },
    cleaning_station: { label: "Clean Stn", short: "Clean", requiredType: "cold" },
    animal_shed: { label: "Animal Shed", short: "Shed", requiredType: "cold" },
    dairy_hot_wash: { label: "Hot Wash", short: "Hot Wash", requiredType: "hot" }
  };

  const ENVIRONMENTS = [
    { id: 1, name: "Home Plumbing", shortName: "Home", range: [1, 10], accent: "#2368c9", tint: "#eef6ff", icon: "🏠" },
    { id: 2, name: "Advanced Home", shortName: "Adv. Home", range: [11, 20], accent: "#1e7a6d", tint: "#edf8f6", icon: "🏡" },
    { id: 3, name: "Factory Plumbing", shortName: "Factory", range: [21, 30], accent: "#b86b15", tint: "#fcf5eb", icon: "🏭" },
    { id: 4, name: "Farm Irrigation", shortName: "Farm", range: [31, 40], accent: "#3f7d20", tint: "#f0f7ec", icon: "🌾" },
    { id: 5, name: "Animal Farm & Pro", shortName: "Animal Farm", range: [41, 50], accent: "#7c4789", tint: "#f6eff8", icon: "🐄" }
  ];

  function getEnvById(id) {
    return ENVIRONMENTS.find((e) => e.id === id) || ENVIRONMENTS[0];
  }

  function getEnvForLevel(levelNum) {
    const idx = Math.min(4, Math.max(0, Math.floor((levelNum - 1) / 10)));
    return ENVIRONMENTS[idx];
  }

  function getPlaceable(typeId) {
    return PLACEABLE_MAP[typeId] || null;
  }

  function getWaterColor(lineType) {
    if (lineType === "hot") return { main: "#dc3c2f", light: "#ff7f70", dark: "#9e2118", bg: "#ffebe9", label: "Hot" };
    if (lineType === "drain") return { main: "#687687", light: "#9aa7b8", dark: "#434f5c", bg: "#eef1f4", label: "Drain" };
    return { main: "#1e78d6", light: "#5cb4ff", dark: "#125096", bg: "#e6f2ff", label: "Cold" };
  }

  return {
    DIRS,
    DIR_DELTA,
    OPPOSITE,
    rotateDir,
    rotatePorts,
    PLACEABLE,
    PLACEABLE_MAP,
    SOURCES,
    APPLIANCES,
    ENVIRONMENTS,
    getEnvById,
    getEnvForLevel,
    getPlaceable,
    getWaterColor
  };
});
