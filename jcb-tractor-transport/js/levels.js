/* ============================================================================
   JCB Tractor Transport — 50-Level Procedural Generator
   Zero dependencies · Deterministic seeded layouts · Single-source route graph
   Each level N (1..50) requires exactly N full trolley deliveries.
   ============================================================================ */
(function (root) {
  "use strict";

  const TOTAL_LEVELS = 50;

  const ENVIRONMENTS = [
    {
      id: "village",
      name: "Indian Village Roads",
      ground: "#c8b994",
      groundAlt: "#bfb089",
      shoulder: "#a98c63",
      road: "#575552",
      roadStripe: "#f3e7c1",
      grass: "#79a853",
      grassDark: "#5e8b3e",
      soil: "#8c5b32",
      soilLight: "#b47b47",
      soilDark: "#5c391c",
      water: "#3f8fb8",
      surfaceLabel: "Village Tar Road",
      dustColor: "rgba(186, 152, 108, 0.55)"
    },
    {
      id: "agri_fields",
      name: "Agricultural Fields",
      ground: "#78ab56",
      groundAlt: "#6d9f4d",
      shoulder: "#a98456",
      road: "#6b5f52",
      roadStripe: "#e9dec2",
      grass: "#6da149",
      grassDark: "#4f7e34",
      soil: "#7e4d26",
      soilLight: "#a76c3a",
      soilDark: "#4e2f16",
      water: "#3888b2",
      surfaceLabel: "Farm Bund Road",
      dustColor: "rgba(191, 149, 98, 0.55)"
    },
    {
      id: "construction",
      name: "Construction Area",
      ground: "#c6b9a5",
      groundAlt: "#b9ac97",
      shoulder: "#9b8d7a",
      road: "#52555c",
      roadStripe: "#f6cf57",
      grass: "#879a66",
      grassDark: "#6a7b4f",
      soil: "#8a5c36",
      soilLight: "#b6804f",
      soilDark: "#57371d",
      water: "#4c88a4",
      surfaceLabel: "Concrete Haul Road",
      dustColor: "rgba(202, 185, 160, 0.58)"
    },
    {
      id: "industrial",
      name: "Industrial Roads",
      ground: "#a8adb2",
      groundAlt: "#9ca1a6",
      shoulder: "#7e848b",
      road: "#44484e",
      roadStripe: "#f4f4f0",
      grass: "#769160",
      grassDark: "#5b7349",
      soil: "#7a5332",
      soilLight: "#9f7045",
      soilDark: "#4f341d",
      water: "#437d9a",
      surfaceLabel: "Industrial Asphalt",
      dustColor: "rgba(176, 173, 168, 0.45)"
    },
    {
      id: "highway",
      name: "Highway Crossings",
      ground: "#9db077",
      groundAlt: "#90a46b",
      shoulder: "#8d8a80",
      road: "#3d4148",
      roadStripe: "#ffffff",
      grass: "#6d9d50",
      grassDark: "#4e7b38",
      soil: "#84552d",
      soilLight: "#ad7543",
      soilDark: "#54341a",
      water: "#3384b0",
      surfaceLabel: "Highway Asphalt",
      dustColor: "rgba(166, 162, 152, 0.40)"
    },
    {
      id: "small_town",
      name: "Small Town Roads",
      ground: "#b9b3a6",
      groundAlt: "#ada79a",
      shoulder: "#90897c",
      road: "#4b4f56",
      roadStripe: "#f5d76e",
      grass: "#77a158",
      grassDark: "#5c8241",
      soil: "#82542e",
      soilLight: "#a97343",
      soilDark: "#52331b",
      water: "#3e8ab2",
      surfaceLabel: "Town Main Road",
      dustColor: "rgba(182, 174, 158, 0.45)"
    },
    {
      id: "hilly",
      name: "Hilly Roads",
      ground: "#8f9d6b",
      groundAlt: "#828f60",
      shoulder: "#8a7860",
      road: "#555351",
      roadStripe: "#f0e6c8",
      grass: "#6a8e4c",
      grassDark: "#4f6d37",
      soil: "#7d4f2c",
      soilLight: "#a46d40",
      soilDark: "#4c2f18",
      water: "#3785ac",
      surfaceLabel: "Hillside Gravel Road",
      dustColor: "rgba(173, 152, 126, 0.52)"
    },
    {
      id: "farm_route",
      name: "Farm-to-Construction",
      ground: "#b2a878",
      groundAlt: "#a59b6d",
      shoulder: "#9c7e52",
      road: "#5c574d",
      roadStripe: "#efe4be",
      grass: "#74a351",
      grassDark: "#56803a",
      soil: "#8b572d",
      soilLight: "#b57845",
      soilDark: "#57351a",
      water: "#3c8db5",
      surfaceLabel: "Mixed Haul Route",
      dustColor: "rgba(191, 155, 108, 0.56)"
    }
  ];

  const TARGET_TYPES = [
    { id: "road_construction", name: "Road Construction Site", short: "Road Site" },
    { id: "house_foundation", name: "House Foundation", short: "Foundation" },
    { id: "farm_field", name: "Farm Field Levelling", short: "Farm Field" },
    { id: "low_land", name: "Low-Level Land Filling", short: "Land Fill" },
    { id: "construction_plot", name: "Construction Plot", short: "Build Plot" },
    { id: "village_road", name: "Village Road Repair", short: "Road Repair" },
    { id: "railway_embankment", name: "Railway Embankment", short: "Rail Bank" },
    { id: "pond_filling", name: "Pond Filling Project", short: "Pond Fill" }
  ];

  const WEATHERS = [
    { id: "day", name: "Clear Day", overlay: null, headlights: false, clouds: 0.15 },
    { id: "evening", name: "Golden Evening", overlay: "rgba(255, 148, 66, 0.16)", headlights: true, clouds: 0.25 },
    { id: "cloudy", name: "Cloudy Sky", overlay: "rgba(110, 130, 160, 0.18)", headlights: false, clouds: 0.65 }
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getBandInfo(levelNum) {
    if (levelNum <= 5) {
      return { band: "1–5", siteSize: "Small", trafficLabel: "Very Low", trafficDensity: 0.22, convoyMin: 2, convoyMax: 2, roadWidth: 226, bayW: 118, bayH: 214 };
    }
    if (levelNum <= 10) {
      return { band: "6–10", siteSize: "Small/Medium", trafficLabel: "Low", trafficDensity: 0.36, convoyMin: 2, convoyMax: 3, roadWidth: 216, bayW: 110, bayH: 206 };
    }
    if (levelNum <= 20) {
      return { band: "11–20", siteSize: "Medium", trafficLabel: "Moderate", trafficDensity: 0.52, convoyMin: 2, convoyMax: 3, roadWidth: 204, bayW: 102, bayH: 200 };
    }
    if (levelNum <= 30) {
      return { band: "21–30", siteSize: "Large", trafficLabel: "Moderate/High", trafficDensity: 0.68, convoyMin: 3, convoyMax: 4, roadWidth: 194, bayW: 96, bayH: 196 };
    }
    if (levelNum <= 40) {
      return { band: "31–40", siteSize: "Very Large", trafficLabel: "High", trafficDensity: 0.84, convoyMin: 4, convoyMax: 5, roadWidth: 186, bayW: 90, bayH: 192 };
    }
    return { band: "41–50", siteSize: "Huge", trafficLabel: "Challenging", trafficDensity: 1.0, convoyMin: 5, convoyMax: 5, roadWidth: 178, bayW: 84, bayH: 188 };
  }

  function subdivideRoundedPath(ctrlPts, cornerRadius, stepLen) {
    const dense = [];
    if (ctrlPts.length < 2) return ctrlPts.slice();
    dense.push({ x: ctrlPts[0].x, y: ctrlPts[0].y });

    for (let i = 1; i < ctrlPts.length - 1; i++) {
      const p0 = ctrlPts[i - 1];
      const p1 = ctrlPts[i];
      const p2 = ctrlPts[i + 1];
      const v1x = p0.x - p1.x;
      const v1y = p0.y - p1.y;
      const v2x = p2.x - p1.x;
      const v2y = p2.y - p1.y;
      const l1 = Math.hypot(v1x, v1y) || 1;
      const l2 = Math.hypot(v2x, v2y) || 1;
      const r = Math.min(cornerRadius, l1 * 0.36, l2 * 0.36);

      const start = { x: p1.x + (v1x / l1) * r, y: p1.y + (v1y / l1) * r };
      const end = { x: p1.x + (v2x / l2) * r, y: p1.y + (v2y / l2) * r };

      // Straight segment up to corner start
      appendLine(dense, dense[dense.length - 1], start, stepLen);
      // Quadratic Bézier arc around corner
      const arcSteps = Math.max(8, Math.ceil((r * 1.6) / stepLen));
      for (let s = 1; s <= arcSteps; s++) {
        const t = s / arcSteps;
        const mt = 1 - t;
        dense.push({
          x: mt * mt * start.x + 2 * mt * t * p1.x + t * t * end.x,
          y: mt * mt * start.y + 2 * mt * t * p1.y + t * t * end.y
        });
      }
    }

    appendLine(dense, dense[dense.length - 1], ctrlPts[ctrlPts.length - 1], stepLen);
    return dense;
  }

  function appendLine(out, a, b, stepLen) {
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(dist / stepLen));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }

  function computePolylineMeta(pts) {
    const cumLen = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cumLen.push(total);
    }
    return { cumLen, totalLength: total };
  }

  function samplePolyline(pts, cumLen, dist) {
    const total = cumLen[cumLen.length - 1] || 1;
    const d = Math.max(0, Math.min(total, dist));
    let lo = 0;
    let hi = cumLen.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumLen[mid] <= d) lo = mid;
      else hi = mid;
    }
    const segLen = Math.max(1e-5, cumLen[hi] - cumLen[lo]);
    const t = (d - cumLen[lo]) / segLen;
    const a = pts[lo];
    const b = pts[hi];
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
      dist: d
    };
  }

  function distToSegmentSq(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-6) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    return (px - qx) * (px - qx) + (py - qy) * (py - qy);
  }

  function minDistToPolyline(px, py, pts) {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const d = distToSegmentSq(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  function buildControlRoute(levelNum, rng) {
    // Route archetypes expand smoothly across 50 levels
    const segCount =
      levelNum <= 3 ? 1 :
      levelNum <= 8 ? 2 :
      levelNum <= 18 ? 3 :
      levelNum <= 30 ? 4 :
      levelNum <= 42 ? 5 : 6;

    const baseSeg = 620 + Math.min(480, levelNum * 10);
    const startX = 480;
    const startY = 1280 + (segCount >= 4 ? 260 : 0);

    const pts = [{ x: startX, y: startY }];
    let cx = startX;
    let cy = startY;

    // Always begin moving East out of the digging site
    const firstLen = Math.max(segCount === 1 ? 1040 : 860, baseSeg + Math.round(rng() * 140));
    cx += firstLen;
    pts.push({ x: cx, y: cy });

    let dir = 0; // 0=E, 1=S, -1=N
    let verticalBias = levelNum % 2 === 0 ? -1 : 1;

    for (let i = 1; i < segCount; i++) {
      if (dir === 0) {
        const vLen = Math.round(580 + rng() * 240 + Math.min(200, levelNum * 4));
        const nextDir = verticalBias;
        verticalBias = -verticalBias;
        cy += nextDir * vLen;
        pts.push({ x: cx, y: cy });
        dir = nextDir;
      } else {
        const hLen = Math.round(620 + rng() * 280 + Math.min(240, levelNum * 5));
        cx += hLen;
        pts.push({ x: cx, y: cy });
        dir = 0;
      }
    }

    // Ensure final approach ends going East into the target unloading yard for clean parking
    if (dir !== 0) {
      cx += Math.round(720 + rng() * 160);
      pts.push({ x: cx, y: cy });
    }

    // Normalize coordinates so world always has generous padding around route & yards
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const padX = 560;
    const padY = 560;
    const shiftX = padX - minX;
    const shiftY = padY - minY;
    for (const p of pts) {
      p.x = Math.round(p.x + shiftX);
      p.y = Math.round(p.y + shiftY);
    }
    return {
      ctrlPts: pts,
      worldW: Math.round(maxX - minX + padX * 2),
      worldH: Math.round(maxY - minY + padY * 2)
    };
  }

  function buildIntersections(ctrlPts, levelNum, roadWidth, rng) {
    const intersections = [];
    const crossLen = 580;

    // Place signalized intersections along straight horizontal & vertical segments
    // Keep clear margin from digSite (first 360px) and targetSite (last 360px)
    const desiredCount =
      levelNum <= 4 ? 1 :
      levelNum <= 10 ? 2 :
      levelNum <= 20 ? 3 :
      levelNum <= 30 ? 4 :
      levelNum <= 40 ? 5 : 6;

    const candidates = [];
    for (let i = 0; i < ctrlPts.length - 1; i++) {
      const a = ctrlPts[i];
      const b = ctrlPts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 520) continue;
      const isHoriz = Math.abs(dx) >= Math.abs(dy);
      const startPad = i === 0 ? 320 : 240;
      const endPad = i === ctrlPts.length - 2 ? 320 : 240;
      const usable = len - startPad - endPad;
      if (usable < 80) continue;
      const slots = usable >= 620 ? 2 : 1;
      for (let s = 0; s < slots; s++) {
        const frac = slots === 1 ? 0.52 : (s === 0 ? 0.32 : 0.72);
        const distAlong = startPad + usable * frac;
        const ux = dx / len;
        const uy = dy / len;
        candidates.push({
          x: Math.round(a.x + ux * distAlong),
          y: Math.round(a.y + uy * distAlong),
          axis: isHoriz ? "x" : "y",
          mainDirX: ux,
          mainDirY: uy
        });
      }
    }

    for (let i = 0; i < candidates.length && intersections.length < desiredCount; i++) {
      const c = candidates[i];
      // Prevent intersections too close to each other
      if (intersections.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 420)) continue;
      const greenSec = 9 + Math.round(rng() * 5);
      const yellowSec = 2.6;
      const redSec = 7 + Math.round(rng() * 4);
      const cycle = greenSec + yellowSec + redSec;
      const crossWidth = Math.max(128, Math.round(roadWidth * 0.72));
      const stopOffset = crossWidth * 0.5 + 34;

      intersections.push({
        id: "ix_" + (intersections.length + 1),
        x: c.x,
        y: c.y,
        axis: c.axis,
        mainDirX: c.mainDirX,
        mainDirY: c.mainDirY,
        crossWidth,
        crossLen,
        stopOffset,
        greenSec,
        yellowSec,
        redSec,
        cycle,
        initialPhase: rng() * cycle
      });
    }

    return intersections;
  }

  function buildProps(worldW, worldH, routePts, intersections, digSite, targetSite, env, rng) {
    const props = [];
    const targetProps = Math.min(210, Math.round((worldW * worldH) / 48000));

    const isClear = (x, y, pad) => {
      if (x < 90 || x > worldW - 90 || y < 90 || y > worldH - 90) return false;
      if (Math.hypot(x - digSite.x, y - digSite.y) < digSite.radius + pad + 90) return false;
      if (Math.hypot(x - targetSite.x, y - targetSite.y) < targetSite.radius + pad + 95) return false;
      for (const ix of intersections) {
        if (ix.axis === "x") {
          if (Math.abs(x - ix.x) < ix.crossWidth * 0.5 + pad + 35 && Math.abs(y - ix.y) < ix.crossLen + pad) return false;
        } else {
          if (Math.abs(y - ix.y) < ix.crossWidth * 0.5 + pad + 35 && Math.abs(x - ix.x) < ix.crossLen + pad) return false;
        }
      }
      if (minDistToPolyline(x, y, routePts) < pad + 145) return false;
      return true;
    };

    const envKinds = {
      village: ["tree", "tree", "house", "hut", "haystack", "bush", "shop"],
      agri_fields: ["field", "field", "tree", "haystack", "shed", "bush"],
      construction: ["building", "material", "crane", "container", "tree", "cone_row"],
      industrial: ["warehouse", "warehouse", "container", "tank", "tree"],
      highway: ["tree", "tree", "house", "billboard", "bush", "warehouse"],
      small_town: ["shop", "house", "house", "tree", "bush", "stall"],
      hilly: ["rock", "rock", "tree", "tree", "terrace", "bush"],
      farm_route: ["field", "tree", "house", "haystack", "material", "shed"]
    };
    const pool = envKinds[env.id] || envKinds.village;

    let attempts = 0;
    while (props.length < targetProps && attempts < targetProps * 9) {
      attempts++;
      const x = Math.round(120 + rng() * (worldW - 240));
      const y = Math.round(120 + rng() * (worldH - 240));
      const kind = pool[Math.floor(rng() * pool.length)];
      const size =
        kind === "warehouse" || kind === "field" ? 96 + Math.round(rng() * 58) :
        kind === "building" || kind === "house" || kind === "shop" ? 64 + Math.round(rng() * 32) :
        kind === "tree" ? 26 + Math.round(rng() * 22) :
        kind === "rock" ? 22 + Math.round(rng() * 22) :
        38 + Math.round(rng() * 24);
      const pad = kind === "tree" || kind === "bush" ? size : size * 0.68;

      if (!isClear(x, y, pad)) continue;
      if (props.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r + pad) * 0.72)) continue;

      const palette = ["#d86b4a", "#e4c269", "#6998c9", "#d98d59", "#98a9b3", "#c95b6a"];
      props.push({
        kind,
        x,
        y,
        w: size,
        h: kind === "warehouse" || kind === "field" ? Math.round(size * (0.62 + rng() * 0.35)) : Math.round(size * (0.72 + rng() * 0.25)),
        r: Math.round(pad),
        angle: (kind === "tree" || kind === "rock" || kind === "bush") ? rng() * Math.PI * 2 : (Math.floor(rng() * 2) * Math.PI) / 2,
        color: palette[Math.floor(rng() * palette.length)],
        variant: Math.floor(rng() * 3)
      });
    }

    // Add scenic construction barrels/cones around digSite and targetSite perimeter (non-blocking)
    return props;
  }

  function buildLevel(levelNum) {
    const id = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(levelNum) || 1)));
    const rng = mulberry32(id * 2654435761 + 1013904223);
    const band = getBandInfo(id);
    const env = ENVIRONMENTS[(id - 1) % ENVIRONMENTS.length];
    const targetType = TARGET_TYPES[(id + Math.floor((id - 1) / 8)) % TARGET_TYPES.length];
    const weather = id <= 2 ? WEATHERS[0] : WEATHERS[(id - 1) % WEATHERS.length];

    const routeInfo = buildControlRoute(id, rng);
    const ctrlPts = routeInfo.ctrlPts;
    const roadWidth = band.roadWidth;
    const routePts = subdivideRoundedPath(ctrlPts, 150, 36);
    const meta = computePolylineMeta(routePts);
    const returnPts = routePts.slice().reverse();
    const returnMeta = computePolylineMeta(returnPts);

    const startPt = routePts[0];
    const endPt = routePts[routePts.length - 1];

    // Digging Site (at start of route) — Tractor spawns facing East into road
    const digScale = 1 + Math.min(0.45, (id - 1) * 0.009);
    const digSite = {
      x: startPt.x - 10,
      y: startPt.y,
      radius: Math.round(230 * digScale),
      bayX: startPt.x + 12,
      bayY: startPt.y + 44,
      bayW: 112,
      bayH: 210,
      jcbX: startPt.x + 18,
      jcbY: startPt.y - 68,
      pileCount: 2 + Math.min(4, Math.floor(id / 9)),
      piles: []
    };

    // Place soil piles in front/left arc of the JCB excavator (multiple digging positions)
    digSite.pileCount = Math.max(3, 3 + Math.min(3, Math.floor(id / 12)));
    for (let i = 0; i < digSite.pileCount; i++) {
      const a = Math.PI * 0.78 + (i / Math.max(1, digSite.pileCount - 1)) * (Math.PI * 0.58);
      const dist = 104 + (i % 2) * 18;
      digSite.piles.push({
        id: "pile_" + (i + 1),
        x: Math.round(digSite.jcbX + Math.cos(a) * dist),
        y: Math.round(digSite.jcbY - 12 + Math.sin(a) * (dist * 0.72)),
        r: Math.round((44 + (i % 2) * 10) * (0.94 + digScale * 0.16)),
        amount: 1.0,
        maxAmount: 1.0,
        depth: 0.0
      });
    }
    digSite.totalInitialSoil = digSite.piles.length;
    digSite.removedSoil = 0;
    digSite.digPositions = [
      { id: 0, label: "Left", x: digSite.jcbX, y: digSite.jcbY },
      { id: 1, label: "Center", x: digSite.jcbX - 24, y: digSite.jcbY - 18 },
      { id: 2, label: "Deep Pit", x: digSite.jcbX - 42, y: digSite.jcbY + 6 }
    ];

    // Target Unloading Site (at end of route) — bay accepts forward OR reverse parking
    const targetScale = 1 + Math.min(0.55, (id - 1) * 0.011);
    const targetSite = {
      x: endPt.x + 140,
      y: endPt.y,
      radius: Math.round(240 * targetScale),
      type: targetType.id,
      typeName: targetType.name,
      shortName: targetType.short,
      bayX: endPt.x + 30,
      bayY: endPt.y,
      bayW: band.bayH, // oriented horizontally along East-West approach
      bayH: band.bayW,
      pitX: endPt.x + 195,
      pitY: endPt.y,
      pitW: Math.round(165 * targetScale),
      pitH: Math.round(150 * targetScale),
      fillProgress: 0
    };

    const intersections = buildIntersections(ctrlPts, id, roadWidth, rng);
    const convoyCount =
      band.convoyMin + Math.floor(rng() * (band.convoyMax - band.convoyMin + 1));
    const props = buildProps(routeInfo.worldW, routeInfo.worldH, routePts, intersections, digSite, targetSite, env, rng);

    // Add scenic construction barriers, cones, equipment & traffic signs (non-blocking visual details)
    const signs = [];
    for (const ix of intersections) {
      const nx = -ix.mainDirY;
      const ny = ix.mainDirX;
      const signDist = ix.stopOffset + 155;
      signs.push({
        kind: "signal_ahead",
        x: Math.round(ix.x - ix.mainDirX * signDist + nx * (roadWidth * 0.5 + 32)),
        y: Math.round(ix.y - ix.mainDirY * signDist + ny * (roadWidth * 0.5 + 32)),
        label: "SIGNAL"
      });
      signs.push({
        kind: "stop",
        x: Math.round(ix.x - ix.mainDirX * (ix.stopOffset + 26) + nx * (roadWidth * 0.5 + 26)),
        y: Math.round(ix.y - ix.mainDirY * (ix.stopOffset + 26) + ny * (roadWidth * 0.5 + 26)),
        label: "STOP"
      });
    }
    if (meta.totalLength > 750) {
      const sMid = samplePolyline(routePts, meta.cumLen, 360);
      signs.push({
        kind: "speed",
        x: Math.round(sMid.x - Math.sin(sMid.angle) * (roadWidth * 0.5 + 32)),
        y: Math.round(sMid.y + Math.cos(sMid.angle) * (roadWidth * 0.5 + 32)),
        label: id >= 25 ? "30" : "40"
      });
    }
    const workSignPt = samplePolyline(routePts, meta.cumLen, Math.max(200, meta.totalLength - 320));
    signs.push({
      kind: "work",
      x: Math.round(workSignPt.x - Math.sin(workSignPt.angle) * (roadWidth * 0.5 + 34)),
      y: Math.round(workSignPt.y + Math.cos(workSignPt.angle) * (roadWidth * 0.5 + 34)),
      label: "WORK"
    });

    const barriers = [
      // Digging site perimeter barriers/cones
      { kind: "barrier", x: digSite.x - digSite.radius * 0.72, y: digSite.y - digSite.radius * 0.62, angle: -0.35 },
      { kind: "barrier", x: digSite.x + 86, y: digSite.y - digSite.radius * 0.68, angle: 0.15 },
      { kind: "cone", x: digSite.bayX - 112, y: digSite.bayY - 62 },
      { kind: "cone", x: digSite.bayX - 112, y: digSite.bayY + 62 },
      { kind: "cone", x: digSite.bayX + 112, y: digSite.bayY - 62 },
      { kind: "cone", x: digSite.bayX + 112, y: digSite.bayY + 62 },
      // Target unloading site barriers & equipment
      { kind: "barrier", x: targetSite.pitX - 24, y: targetSite.pitY - targetSite.pitH * 0.5 - 32, angle: 0 },
      { kind: "barrier", x: targetSite.pitX - 24, y: targetSite.pitY + targetSite.pitH * 0.5 + 32, angle: 0 },
      { kind: "roller", x: targetSite.pitX + targetSite.pitW * 0.5 + 48, y: targetSite.pitY - 46, angle: 0.2 },
      { kind: "mixer", x: targetSite.x - 42, y: targetSite.y - targetSite.radius * 0.56, angle: -0.15 },
      { kind: "cone", x: targetSite.bayX - targetSite.bayW * 0.5 - 8, y: targetSite.bayY - targetSite.bayH * 0.5 - 8 },
      { kind: "cone", x: targetSite.bayX - targetSite.bayW * 0.5 - 8, y: targetSite.bayY + targetSite.bayH * 0.5 + 8 },
      { kind: "cone", x: targetSite.bayX + targetSite.bayW * 0.5 + 8, y: targetSite.bayY - targetSite.bayH * 0.5 - 8 },
      { kind: "cone", x: targetSite.bayX + targetSite.bayW * 0.5 + 8, y: targetSite.bayY + targetSite.bayH * 0.5 + 8 }
    ];

    // Physical obstacles: only large solid buildings/warehouses far off-road + perimeter walls
    const obstacles = [];
    for (const p of props) {
      if (p.kind === "house" || p.kind === "warehouse" || p.kind === "building" || p.kind === "shop" || p.kind === "rock" || p.kind === "tank" || p.kind === "container" || p.kind === "shed") {
        obstacles.push({
          x: p.x,
          y: p.y,
          w: p.w,
          h: p.h,
          r: Math.max(16, Math.round(Math.min(p.w, p.h) * 0.45)),
          circle: p.kind === "rock" || p.kind === "tank",
          angle: p.angle
        });
      }
    }

    // Gentle speed bumps on town/village/school zones for higher levels
    const bumps = [];
    if (id >= 6 && intersections.length > 0) {
      for (let i = 0; i < Math.min(2, intersections.length); i++) {
        const ix = intersections[i];
        bumps.push({
          x: ix.x - ix.mainDirX * (ix.crossWidth * 0.5 + 95),
          y: ix.y - ix.mainDirY * (ix.crossWidth * 0.5 + 95),
          angle: Math.atan2(ix.mainDirY, ix.mainDirX)
        });
      }
    }

    return {
      id,
      name: `${targetType.short} · ${env.name.split(" ")[0]}`,
      requiredDeliveries: id, // Strictly Level N = N trolleys (Level 1 = 1, Level 50 = 50)
      band: band.band,
      siteSize: band.siteSize,
      trafficLabel: band.trafficLabel,
      trafficDensity: band.trafficDensity,
      convoyCount,
      env,
      weather,
      worldW: routeInfo.worldW,
      worldH: routeInfo.worldH,
      wallMargin: 40,
      roadWidth,
      ctrlPts,
      routePts,
      cumLen: meta.cumLen,
      totalRouteLength: meta.totalLength,
      returnPts,
      returnCumLen: returnMeta.cumLen,
      intersections,
      digSite,
      targetSite,
      spawn: {
        x: digSite.bayX + 32,
        y: digSite.bayY,
        angleDeg: 0,
        hitchAngleDeg: 0
      },
      props,
      signs,
      barriers,
      obstacles,
      bumps,
      trolleyCapacity: 100,
      scoopsToFill: 3, // 3 crisp, satisfying JCB scoops (~34% each, capped at 100%)
      unloadDurationSec: 2.6,
      distanceMeters: Math.round(meta.totalLength / 18),
      targetScore: id * 350 + 250
    };
  }

  const LEVELS = [];
  for (let i = 1; i <= TOTAL_LEVELS; i++) {
    LEVELS.push(buildLevel(i));
  }

  function getLevel(num) {
    const id = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(Number(num) || 1)));
    return LEVELS[id - 1];
  }

  function cloneLevelRuntime(level) {
    return Object.assign({}, level, {
      digSite: Object.assign({}, level.digSite, {
        piles: level.digSite.piles.map((p) => Object.assign({}, p)),
        digPositions: level.digSite.digPositions ? level.digSite.digPositions.map((d) => Object.assign({}, d)) : [],
        removedSoil: 0
      }),
      targetSite: Object.assign({}, level.targetSite, { fillProgress: 0 })
    });
  }

  root.JCBLevels = {
    TOTAL_LEVELS,
    ENVIRONMENTS,
    TARGET_TYPES,
    WEATHERS,
    LEVELS,
    getLevel,
    buildLevel,
    cloneLevelRuntime,
    samplePolyline,
    minDistToPolyline,
    distToSegmentSq
  };
})(window);
