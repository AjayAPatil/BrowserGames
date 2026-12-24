/* ============================================================================
   Tractor Trolley Parking — 12 Progressive Hand-Crafted Farmyard Levels
   Progressive trolley sizes:
     - Standard (82px bed, 183px total rig) — Levels 1–7
     - Long     (102px bed, 205px total rig) — Levels 8–11
     - X-Long   (116px bed, 221px total rig) — Level 12
   Every spawn & parking bay verified geometrically obstacle-free.
   ============================================================================ */
(function (root) {
  "use strict";

  const LONG_TROLLEY = { trolleyLen: 102, drawbarLen: 84, tongueLen: 24, trolleyWidth: 42 };
  const XLONG_TROLLEY = { trolleyLen: 116, drawbarLen: 96, tongueLen: 26, trolleyWidth: 44 };

  const bay = (x, y, angleDeg, length, width, mode = "forward", margin = 8, angleTolDeg = 14, hitchTolDeg = 16) => ({
    x, y, angleDeg, length, width, mode, margin, angleTolDeg, hitchTolDeg
  });
  const fence = (x, y, w, h, angleDeg = 0) => ({ type: "fence", x, y, w, h, angleDeg });
  const wall = (x, y, w, h, angleDeg = 0) => ({ type: "wall", x, y, w, h, angleDeg });
  const barn = (x, y, w, h, angleDeg = 0, label = "BARN") => ({ type: "barn", x, y, w, h, angleDeg, label });
  const hay = (x, y, w, h, angleDeg = 0) => ({ type: "hay", x, y, w, h, angleDeg });
  const roundBale = (x, y, r = 20) => ({ type: "roundBale", x, y, r });
  const tree = (x, y, r = 26) => ({ type: "tree", x, y, r });
  const silo = (x, y, r = 38) => ({ type: "silo", x, y, r });
  const cone = (x, y) => ({ type: "cone", x, y, r: 10 });
  const barrier = (x, y, w, h = 16, angleDeg = 0) => ({ type: "barrier", x, y, w, h, angleDeg });
  const parkedTractor = (x, y, angleDeg = 0, color = "#c8431e") => ({
    type: "parkedTractor", x, y, w: 74, h: 40, angleDeg, color
  });
  const parkedTruck = (x, y, angleDeg = 0, color = "#3b82f6") => ({
    type: "parkedTruck", x, y, w: 112, h: 46, angleDeg, color
  });
  const road = (x, y, w, h, angleDeg = 0) => ({ x, y, w, h, angleDeg });
  const arrow = (x, y, angleDeg = 0, kind = "fwd") => ({ x, y, angleDeg, kind });

  const LEVELS = [
    // 1. Straight Forward Parking
    {
      id: 1, name: "Basic Parking", trolleyLabel: "Standard",
      subtitle: "Drive straight forward and park both tractor & trolley.",
      mode: "forward", parTime: 24, worldW: 1320, worldH: 760, wallMargin: 24,
      theme: "meadow", cargo: "hay",
      spawn: { x: 260, y: 380, angleDeg: 0 },
      bay: bay(980, 380, 0, 246, 86, "forward", 12, 16, 18),
      roads: [road(660, 380, 1180, 160, 0)],
      arrows: [arrow(480, 380, 0, "fwd"), arrow(710, 380, 0, "fwd")],
      obstacles: [
        fence(980, 240, 280, 16, 0),
        fence(980, 520, 280, 16, 0),
        hay(640, 180, 88, 42, 0),
        hay(640, 580, 88, 42, 0),
        tree(180, 130, 32), tree(360, 110, 28), tree(200, 630, 34),
        tree(1180, 120, 30), tree(1190, 640, 32),
        roundBale(460, 610, 22), roundBale(820, 130, 20),
        barn(1180, 380, 96, 190, 0, "SHED")
      ]
    },

    // 2. Straight Reverse Parking
    {
      id: 2, name: "Reverse Parking", trolleyLabel: "Standard",
      subtitle: "Reverse the full tractor-trolley straight back into the bay.",
      mode: "reverse", parTime: 32, worldW: 1320, worldH: 760, wallMargin: 24,
      theme: "farmyard", cargo: "crates",
      spawn: { x: 960, y: 380, angleDeg: 0 },
      bay: bay(320, 380, 0, 240, 82, "reverse", 10, 14, 16),
      roads: [road(660, 380, 1160, 155, 0)],
      arrows: [arrow(710, 380, 180, "rev"), arrow(530, 380, 180, "rev")],
      obstacles: [
        fence(320, 245, 290, 16, 0), fence(320, 515, 290, 16, 0),
        barn(110, 380, 96, 230, 0, "LOADING"),
        cone(480, 290), cone(480, 470),
        hay(760, 190, 100, 46, 0), hay(760, 570, 100, 46, 0),
        parkedTractor(1060, 165, 180, "#2563eb"),
        tree(1180, 620, 32), tree(520, 110, 30), roundBale(940, 610, 22)
      ]
    },

    // 3. Left Turn Forward Parking
    {
      id: 3, name: "Left Turn Parking", trolleyLabel: "Standard",
      subtitle: "Swing wide before turning left so the trolley clears the corner.",
      mode: "forward", parTime: 34, worldW: 1360, worldH: 820, wallMargin: 24,
      theme: "meadow", cargo: "hay",
      spawn: { x: 250, y: 610, angleDeg: 0 },
      bay: bay(980, 220, -90, 232, 80, "forward", 9, 14, 16),
      roads: [road(600, 610, 940, 148, 0), road(980, 420, 170, 540, 0)],
      arrows: [arrow(520, 610, 0, "fwd"), arrow(810, 610, -25, "fwd"), arrow(980, 440, -90, "fwd")],
      obstacles: [
        hay(560, 340, 160, 110, 0), fence(730, 390, 16, 170, 0), cone(830, 480),
        parkedTractor(845, 220, -90, "#c8431e"), parkedTruck(1135, 220, -90, "#475569"),
        tree(220, 200, 36), tree(360, 140, 30), tree(1210, 660, 34),
        silo(190, 400, 42), roundBale(1180, 470, 22)
      ]
    },

    // 4. Right Turn Forward Parking
    {
      id: 4, name: "Right Turn Parking", trolleyLabel: "Standard",
      subtitle: "Guide the trolley around the right bend without clipping bales.",
      mode: "forward", parTime: 36, worldW: 1360, worldH: 820, wallMargin: 24,
      theme: "harvest", cargo: "grain",
      spawn: { x: 250, y: 200, angleDeg: 0 },
      bay: bay(980, 585, 90, 232, 80, "forward", 9, 14, 16),
      roads: [road(600, 200, 940, 148, 0), road(980, 400, 170, 540, 0)],
      arrows: [arrow(530, 200, 0, "fwd"), arrow(810, 200, 25, "fwd"), arrow(980, 375, 90, "fwd")],
      obstacles: [
        wall(560, 460, 320, 36, 0), fence(730, 390, 16, 150, 0),
        hay(450, 590, 140, 60, 0), cone(830, 325),
        parkedTruck(845, 585, 90, "#0284c7"), parkedTractor(1125, 585, 90, "#ca8a04"),
        barn(210, 580, 150, 120, 0, "SILO SHED"),
        tree(1210, 150, 34), tree(1180, 320, 28), roundBale(280, 390, 24)
      ]
    },

    // 5. Left-Side Reverse Parking
    {
      id: 5, name: "Left-Side Reverse", trolleyLabel: "Standard",
      subtitle: "Steer RIGHT while reversing to swing the trolley tail LEFT into the bay!",
      mode: "reverse", parTime: 46, worldW: 1380, worldH: 820, wallMargin: 24,
      theme: "farmyard", cargo: "hay",
      // Tractor starts on right side facing RIGHT (+X); bay is offset to driver's LEFT (north, y=250) facing RIGHT (0°)!
      spawn: { x: 960, y: 500, angleDeg: 0 },
      bay: bay(390, 265, 0, 234, 80, "reverse", 9, 13, 15),
      roads: [road(700, 500, 1140, 165, 0), road(560, 355, 680, 210, 0)],
      arrows: [arrow(720, 500, 180, "rev"), arrow(560, 360, -145, "rev"), arrow(410, 265, 180, "rev")],
      obstacles: [
        fence(390, 140, 270, 16, 0),
        hay(690, 240, 110, 52, 0),
        barn(140, 265, 100, 200, 0, "BAY L"),
        cone(560, 365), cone(525, 195),
        parkedTractor(1060, 230, 180, "#2563eb"),
        tree(240, 680, 34), tree(1220, 690, 34),
        roundBale(740, 680, 22), roundBale(960, 690, 20)
      ]
    },

    // 6. Right-Side Reverse Parking
    {
      id: 6, name: "Right-Side Reverse", trolleyLabel: "Standard",
      subtitle: "Steer LEFT while reversing to swing the trolley tail RIGHT into the bay!",
      mode: "reverse", parTime: 46, worldW: 1380, worldH: 820, wallMargin: 24,
      theme: "harvest", cargo: "grain",
      // Mirror of Level 5: bay is on driver's RIGHT (south, y=555) facing RIGHT (0°)!
      spawn: { x: 960, y: 315, angleDeg: 0 },
      bay: bay(390, 555, 0, 234, 80, "reverse", 9, 13, 15),
      roads: [road(700, 315, 1140, 165, 0), road(560, 455, 680, 210, 0)],
      arrows: [arrow(720, 315, 180, "rev"), arrow(560, 460, 145, "rev"), arrow(410, 555, 180, "rev")],
      obstacles: [
        fence(390, 680, 270, 16, 0),
        hay(690, 580, 110, 52, 0),
        barn(140, 555, 100, 200, 0, "BAY R"),
        cone(560, 455), cone(525, 625),
        parkedTruck(1080, 590, 0, "#0284c7"),
        tree(240, 140, 34), tree(1220, 135, 34),
        roundBale(740, 140, 22), roundBale(960, 130, 20)
      ]
    },

    // 7. Narrow Parking
    {
      id: 7, name: "Narrow Parking", trolleyLabel: "Standard",
      subtitle: "Thread the needle into a tight bay flanked by parked trucks.",
      mode: "forward", parTime: 40, worldW: 1380, worldH: 780, wallMargin: 24,
      theme: "farmyard", cargo: "crates",
      spawn: { x: 240, y: 500, angleDeg: 0 },
      bay: bay(1030, 390, 0, 222, 68, "forward", 6, 10, 12),
      roads: [road(680, 390, 1220, 240, 0)],
      arrows: [arrow(480, 450, -10, "fwd"), arrow(740, 390, 0, "fwd")],
      obstacles: [
        parkedTruck(1030, 295, 0, "#dc2626"), parkedTruck(1030, 485, 0, "#2563eb"),
        barrier(1185, 390, 18, 170, 0),
        barrier(600, 255, 160, 18, 0),
        hay(620, 585, 140, 50, 0),
        cone(860, 330), cone(860, 450),
        tree(190, 160, 34), tree(400, 130, 28), tree(1260, 140, 32), tree(1260, 640, 32),
        roundBale(360, 665, 22)
      ]
    },

    // 8. S-Shaped Path (Introduces LONG Trolley — 102px bed / 205px rig!)
    {
      id: 8, name: "S-Shaped Path", trolleyLabel: "Long Trolley",
      rig: LONG_TROLLEY,
      subtitle: "Longer trolley! Keep speed smooth through the S-curve to tame swing.",
      mode: "forward", parTime: 48, worldW: 1500, worldH: 860, wallMargin: 24,
      theme: "meadow", cargo: "hay",
      spawn: { x: 240, y: 660, angleDeg: 0 },
      bay: bay(1230, 210, 0, 256, 80, "forward", 8, 12, 14),
      roads: [
        road(380, 660, 580, 136, 0),
        road(735, 435, 620, 136, -40),
        road(1130, 210, 580, 136, 0)
      ],
      arrows: [arrow(450, 660, 0, "fwd"), arrow(645, 535, -38, "fwd"), arrow(860, 330, -36, "fwd"), arrow(1025, 210, 0, "fwd")],
      obstacles: [
        fence(320, 495, 340, 16, 0), hay(330, 380, 140, 54, 0),
        fence(1150, 365, 360, 16, 0), hay(1170, 475, 140, 54, 0),
        barrier(580, 370, 220, 16, -42), barrier(900, 505, 220, 16, -42),
        silo(190, 220, 42), barn(1290, 670, 150, 110, 0, "DEPOT"),
        tree(520, 140, 32), tree(740, 130, 28), tree(880, 740, 34), tree(1040, 710, 28),
        cone(560, 600), cone(940, 270)
      ]
    },

    // 9. Reverse Corner Parking (Long Trolley)
    {
      id: 9, name: "Reverse Corner", trolleyLabel: "Long Trolley",
      rig: LONG_TROLLEY,
      subtitle: "Back the long trolley around a 90° corner into the grain bay.",
      mode: "reverse", parTime: 58, worldW: 1460, worldH: 880, wallMargin: 24,
      theme: "harvest", cargo: "grain",
      spawn: { x: 980, y: 650, angleDeg: 0 },
      bay: bay(430, 280, 90, 252, 82, "reverse", 9, 13, 15),
      roads: [road(750, 650, 1200, 170, 0), road(430, 425, 195, 600, 0)],
      arrows: [arrow(750, 650, 180, "rev"), arrow(570, 605, -135, "rev"), arrow(430, 455, -90, "rev")],
      obstacles: [
        hay(700, 395, 140, 74, 0), fence(590, 395, 16, 175, 0),
        barn(430, 82, 230, 82, 0, "GRAIN BAY"),
        fence(285, 285, 16, 240, 0),
        cone(535, 525), cone(325, 525),
        parkedTractor(1120, 280, 90, "#059669"),
        silo(1260, 220, 44), tree(180, 160, 34), tree(160, 430, 30),
        roundBale(1200, 460, 22), roundBale(1060, 430, 20)
      ]
    },

    // 10. Tight-Space Obstacle Maneuver (Long Trolley)
    {
      id: 10, name: "Yard Maneuver", trolleyLabel: "Long Trolley",
      rig: LONG_TROLLEY,
      subtitle: "Navigate the divider yard and reverse into the dock between walls.",
      mode: "reverse", parTime: 68, worldW: 1500, worldH: 900, wallMargin: 24,
      theme: "farmyard", cargo: "crates",
      spawn: { x: 270, y: 220, angleDeg: 0 },
      bay: bay(1185, 675, 180, 252, 74, "reverse", 7, 11, 13),
      roads: [
        road(750, 220, 1260, 150, 0),
        road(750, 675, 1260, 150, 0),
        road(750, 445, 230, 520, 0)
      ],
      arrows: [arrow(510, 220, 0, "fwd"), arrow(750, 445, 90, "fwd"), arrow(960, 675, 0, "rev")],
      obstacles: [
        wall(370, 445, 330, 56, 0), wall(1110, 445, 320, 56, 0),
        parkedTruck(1185, 578, 0, "#d97706"),
        barrier(1355, 675, 18, 175, 0),
        fence(920, 810, 240, 16, 0),
        cone(635, 360), cone(865, 530),
        hay(240, 690, 120, 52, 0),
        parkedTractor(1160, 150, 180, "#2563eb"),
        tree(1310, 160, 32), roundBale(520, 795, 24),
        barn(210, 445, 120, 100, 0, "TOOL")
      ]
    },

    // 11. Silo Courtyard (Long Trolley, Angled Bay)
    {
      id: 11, name: "Silo Courtyard", trolleyLabel: "Long Trolley",
      rig: LONG_TROLLEY,
      subtitle: "Loop around the twin silos and line up cleanly on the angled bay.",
      mode: "forward", parTime: 60, worldW: 1500, worldH: 880, wallMargin: 24,
      theme: "harvest", cargo: "grain",
      spawn: { x: 265, y: 690, angleDeg: 0 },
      bay: bay(1180, 250, -30, 252, 78, "forward", 8, 12, 14),
      roads: [
        road(555, 690, 840, 134, 0),
        road(960, 500, 154, 460, 0),
        road(735, 240, 840, 134, 0)
      ],
      arrows: [arrow(560, 690, 0, "fwd"), arrow(960, 500, -90, "fwd"), arrow(1045, 315, -30, "fwd")],
      obstacles: [
        silo(610, 440, 48), silo(735, 440, 44), hay(430, 440, 110, 50, 90),
        fence(1075, 125, 220, 16, -30), fence(1265, 355, 220, 16, -30),
        cone(975, 195), cone(1105, 395),
        parkedTruck(1245, 660, 180, "#0f766e"),
        tree(210, 200, 36), tree(360, 160, 30),
        roundBale(210, 440, 26), roundBale(1360, 470, 24)
      ]
    },

    // 12. Harvest Master (EXTRA-LONG Trolley — 116px bed / 221px rig!)
    {
      id: 12, name: "Harvest Master", trolleyLabel: "X-Long Trolley",
      rig: XLONG_TROLLEY,
      subtitle: "Final exam: reverse the extra-long harvest trolley into the tight dock!",
      mode: "reverse", parTime: 86, worldW: 1580, worldH: 920, wallMargin: 24,
      theme: "farmyard", cargo: "crates",
      spawn: { x: 280, y: 205, angleDeg: 0 },
      bay: bay(1265, 720, 180, 258, 70, "reverse", 6, 10, 12),
      roads: [
        road(790, 205, 1320, 148, 0),
        road(1265, 465, 185, 600, 0),
        road(790, 720, 1280, 148, 0)
      ],
      arrows: [arrow(560, 205, 0, "fwd"), arrow(1265, 425, 90, "fwd"), arrow(960, 720, 0, "rev")],
      obstacles: [
        barn(700, 465, 290, 130, 0, "HARVEST"),
        silo(425, 465, 44), silo(995, 465, 44),
        fence(1265, 620, 260, 16, 0), fence(1265, 820, 260, 16, 0),
        parkedTruck(1285, 525, 0, "#b91c1c"),
        cone(560, 665), cone(870, 770), cone(1100, 650),
        parkedTractor(210, 710, 0, "#ca8a04"),
        hay(1110, 115, 110, 40, 0),
        tree(1445, 170, 34), tree(1455, 440, 30),
        roundBale(210, 465, 24)
      ]
    }
  ];

  const THEMES = {
    meadow: {
      paper: "#eef5ec",
      gridMinor: "rgba(92, 134, 98, 0.14)",
      gridMajor: "rgba(62, 102, 70, 0.24)",
      road: "#576270",
      roadEdge: "#cbd5e1",
      laneDash: "rgba(255, 255, 255, 0.48)",
      grassPatch: "rgba(130, 180, 120, 0.18)"
    },
    farmyard: {
      paper: "#f4f2ea",
      gridMinor: "rgba(145, 125, 92, 0.15)",
      gridMajor: "rgba(110, 92, 62, 0.25)",
      road: "#525864",
      roadEdge: "#d6d3c4",
      laneDash: "rgba(250, 204, 21, 0.50)",
      grassPatch: "rgba(182, 160, 110, 0.16)"
    },
    harvest: {
      paper: "#f7f3e8",
      gridMinor: "rgba(180, 130, 60, 0.14)",
      gridMajor: "rgba(148, 102, 42, 0.24)",
      road: "#4d5662",
      roadEdge: "#e7dec8",
      laneDash: "rgba(251, 191, 36, 0.52)",
      grassPatch: "rgba(234, 179, 8, 0.12)"
    }
  };

  root.TTPLevels = { LEVELS, THEMES };
})(typeof window !== "undefined" ? window : globalThis);
