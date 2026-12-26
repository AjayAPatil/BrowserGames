/* ============================================================================
   Connect Pipe — 50 Handcrafted Plumbing Levels (5 Environments × 10 Levels)
   Every level has a verified `solution` array so:
     1) Node.js tests prove all 50 levels are 100% solvable with zero leaks.
     2) The unlimited Hint button points directly to the next needed connection.
   Works in both Browser (window.ConnectPipeLevels) and Node.js (module.exports).
   ============================================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ConnectPipeLevels = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // Small declarative builders (keep definitions super readable & bug-free)
  let _seq = 1;
  function resetSeq() {
    _seq = 1;
  }
  function nid(prefix) {
    return prefix + "_" + _seq++;
  }

  function src(type, x, y, ports, opts) {
    return Object.assign(
      { id: nid("src"), role: "source", type, x, y, ports, fixed: true },
      opts || {}
    );
  }

  function app(type, x, y, ports, opts) {
    return Object.assign(
      { id: nid("app"), role: "appliance", type, x, y, ports, fixed: true },
      opts || {}
    );
  }

  function wall(x, y, label) {
    return { id: nid("w"), role: "wall", type: "wall", x, y, ports: [], fixed: true, label: label || "" };
  }

  function walls(coords) {
    return coords.map(([x, y, lbl]) => wall(x, y, lbl));
  }

  function geyser(x, y, coldPort, hotPort, fixed, opts) {
    return Object.assign(
      {
        id: nid("gy"),
        role: "geyser",
        type: "geyser",
        x,
        y,
        coldPort,
        hotPort,
        fixed: fixed !== false
      },
      opts || {}
    );
  }

  function pH(x, y, len, lineType, fixed) {
    const lt = lineType || "cold";
    const type = lt === "hot" ? "straight_hot" : lt === "drain" ? "straight_drain" : len === 1 ? "short_pipe" : len >= 3 ? "long_pipe" : "straight_cold";
    return {
      id: nid("p"),
      role: "part",
      type,
      lineType: lt,
      x,
      y,
      length: len,
      rotation: 0,
      fixed: Boolean(fixed)
    };
  }

  function pV(x, y, len, lineType, fixed) {
    const lt = lineType || "cold";
    const type = lt === "hot" ? "straight_hot" : lt === "drain" ? "straight_drain" : len === 1 ? "short_pipe" : len >= 3 ? "long_pipe" : "straight_cold";
    return {
      id: nid("p"),
      role: "part",
      type,
      lineType: lt,
      x,
      y,
      length: len,
      rotation: 1,
      fixed: Boolean(fixed)
    };
  }

  // Fit a joint/part with exact port directions using basePorts matching
  // elbow_90 base: ["E", "S"] -> rot 0: E,S | rot 1: S,W | rot 2: W,N | rot 3: N,E
  function elbow(x, y, p1, p2, fixed, kind) {
    const pair = [p1, p2].sort().join("");
    let rot = 0;
    if (pair === "ES") rot = 0;
    else if (pair === "SW") rot = 1;
    else if (pair === "NW") rot = 2;
    else if (pair === "EN") rot = 3;
    return {
      id: nid("el"),
      role: "part",
      type: kind || "elbow_90",
      lineType: "auto",
      x,
      y,
      rotation: rot,
      fixed: Boolean(fixed)
    };
  }

  // t_joint base: ["E", "S", "W"] -> rot 0: E,S,W (missing N) | rot 1: S,W,N (missing E) | rot 2: W,N,E (missing S) | rot 3: N,E,S (missing W)
  function tee(x, y, missingDir, fixed) {
    const rotMap = { N: 0, E: 1, S: 2, W: 3 };
    return {
      id: nid("t"),
      role: "part",
      type: "t_joint",
      lineType: "auto",
      x,
      y,
      rotation: rotMap[missingDir] || 0,
      fixed: Boolean(fixed)
    };
  }

  function cross(x, y, bridgeMode, fixed) {
    return {
      id: nid("cr"),
      role: "part",
      type: "cross_joint",
      lineType: "auto",
      x,
      y,
      rotation: 0,
      bridgeMode: Boolean(bridgeMode),
      fixed: Boolean(fixed)
    };
  }

  function splitter(x, y, fixed) {
    return {
      id: nid("sp"),
      role: "part",
      type: "splitter",
      lineType: "auto",
      x,
      y,
      rotation: 0,
      fixed: Boolean(fixed)
    };
  }

  // cap base: ["W"] -> rot 0: W | rot 1: N | rot 2: E | rot 3: S
  function cap(x, y, connectDir, fixed) {
    const rotMap = { W: 0, N: 1, E: 2, S: 3 };
    return {
      id: nid("cap"),
      role: "part",
      type: "cap",
      lineType: "auto",
      x,
      y,
      rotation: rotMap[connectDir] || 0,
      fixed: Boolean(fixed)
    };
  }

  function part(type, x, y, vertical, opts) {
    return Object.assign(
      {
        id: nid(type.slice(0, 3)),
        role: "part",
        type,
        lineType: type === "filter" ? "cold" : "auto",
        x,
        y,
        rotation: vertical ? 1 : 0,
        open: true,
        fixed: false
      },
      opts || {}
    );
  }

  // Auto-route orthogonal path between adjacent waypoints into clean straight pipes & elbows!
  // waypoints: [[x0,y0], [x1,y1], ...] where consecutive points share x or y.
  // First and last points are the start/end cells (EXCLUDED from generated parts; only interior cells generated).
  // `override`: map of "x,y" -> part factory fn(x,y,inDir,outDir) so valves/filters/pumps/tees slot in effortlessly!
  function routePath(waypoints, lineType, overrides) {
    const pts = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const [x1, y1] = waypoints[i];
      const [x2, y2] = waypoints[i + 1];
      const dx = Math.sign(x2 - x1);
      const dy = Math.sign(y2 - y1);
      let cx = x1;
      let cy = y1;
      while (cx !== x2 || cy !== y2) {
        pts.push([cx, cy]);
        cx += dx;
        cy += dy;
      }
    }
    pts.push(waypoints[waypoints.length - 1]);

    const dirBetween = (a, b) => {
      if (b[0] > a[0]) return "E";
      if (b[0] < a[0]) return "W";
      if (b[1] > a[1]) return "S";
      return "N";
    };

    const items = [];
    let i = 1;
    while (i < pts.length - 1) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const next = pts[i + 1];
      const inD = dirBetween(cur, prev);
      const outD = dirBetween(cur, next);
      const key = cur[0] + "," + cur[1];

      if (overrides && overrides[key]) {
        const custom = overrides[key](cur[0], cur[1], inD, outD);
        if (custom) items.push(custom);
        i++;
        continue;
      }

      const straightH = (inD === "W" && outD === "E") || (inD === "E" && outD === "W");
      const straightV = (inD === "N" && outD === "S") || (inD === "S" && outD === "N");

      if (straightH || straightV) {
        // Group consecutive straight un-overridden cells into a multi-cell straight pipe (up to 6)!
        const startX = cur[0];
        const startY = cur[1];
        let endIdx = i;
        while (endIdx + 1 < pts.length - 1 && endIdx - i + 1 < 6) {
          const np = pts[endIdx];
          const nc = pts[endIdx + 1];
          const nn = pts[endIdx + 2];
          const nk = nc[0] + "," + nc[1];
          if (overrides && overrides[nk]) break;
          const d1 = dirBetween(nc, np);
          const d2 = dirBetween(nc, nn);
          const sameH = straightH && ((d1 === "W" && d2 === "E") || (d1 === "E" && d2 === "W"));
          const sameV = straightV && ((d1 === "N" && d2 === "S") || (d1 === "S" && d2 === "N"));
          if (!sameH && !sameV) break;
          endIdx++;
        }
        const sx = Math.min(startX, pts[endIdx][0]);
        const sy = Math.min(startY, pts[endIdx][1]);
        const len = endIdx - i + 1;
        items.push(straightV ? pV(sx, sy, len, lineType, false) : pH(sx, sy, len, lineType, false));
        i = endIdx + 1;
      } else {
        items.push(elbow(cur[0], cur[1], inD, outD, false));
        i++;
      }
    }
    return items;
  }

  function buildLevels() {
    resetSeq();
    const L = [];

    const add = (id, env, envName, title, objective, cols, rows, fixed, solution, opts) => {
      L.push(
        Object.assign(
          {
            id,
            environment: env,
            envName,
            title,
            objective,
            cols,
            rows,
            fixed,
            solution,
            zones: [],
            tip: "",
            recommended: []
          },
          opts || {}
        )
      );
    };

    // =========================================================================
    // ENVIRONMENT 1: HOME PLUMBING (Levels 1–10)
    // =========================================================================

    // Level 1: Connect tank to kitchen tap
    add(1, 1, "Home Plumbing", "First Tap", "Connect the overhead tank to the kitchen tap.", 8, 5,
      [
        src("overhead_tank", 1, 2, ["E"], { label: "Tank" }),
        app("kitchen_tap", 6, 2, ["W"], { label: "Kitchen Tap" })
      ],
      [pH(2, 2, 4, "cold")],
      {
        zones: [{ x: 0.4, y: 0.4, w: 7.2, h: 4.2, label: "KITCHEN" }],
        tip: "Select Cold Pipe, place it across the blue line, then press START WATER FLOW!",
        recommended: ["straight_cold", "long_pipe", "adjustable_pipe"]
      }
    );

    // Level 2: Tank to bathroom washbasin (single 90° bend)
    add(2, 1, "Home Plumbing", "Bathroom Basin", "Route cold water around the corner to the washbasin.", 8, 6,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        app("washbasin", 6, 4, ["N"], { label: "Washbasin" }),
        ...walls([[3, 3], [3, 4], [4, 4]])
      ],
      [pH(2, 1, 4, "cold"), elbow(6, 1, "W", "S"), pV(6, 2, 2, "cold")],
      {
        zones: [{ x: 0.3, y: 0.3, w: 7.4, h: 5.4, label: "BATHROOM" }],
        tip: "Use a 90° Elbow to turn water from horizontal to vertical!",
        recommended: ["straight_cold", "elbow_90", "long_pipe"]
      }
    );

    // Level 3: Tank to shower (two turns)
    add(3, 1, "Home Plumbing", "Around the Wall", "Connect the tank around the bathroom wall to the shower.", 8, 6,
      [
        src("overhead_tank", 1, 4, ["E"], { label: "Tank" }),
        app("shower", 6, 1, ["W"], { label: "Shower", requiredType: "cold" }),
        ...walls([[4, 2], [4, 3], [4, 4], [4, 5]])
      ],
      [...routePath([[1, 4], [2, 4], [2, 1], [6, 1]], "cold")],
      {
        zones: [{ x: 4.5, y: 0.3, w: 3.1, h: 5.2, label: "SHOWER AREA" }],
        tip: "Route the pipe above the divider wall using two 90° Elbows.",
        recommended: ["straight_cold", "elbow_90"]
      }
    );

    // Level 4: Tank to toilet (starter fixed pipe + cut/adjust practice)
    add(4, 1, "Home Plumbing", "Toilet Line", "Complete the line from the starter pipe to the toilet.", 8, 6,
      [
        src("overhead_tank", 1, 1, ["S"], { label: "Tank" }),
        pV(1, 2, 2, "cold", true),
        app("toilet", 6, 4, ["W"], { label: "Toilet" }),
        ...walls([[3, 2], [4, 2], [5, 2]])
      ],
      [elbow(1, 4, "N", "E"), pH(2, 4, 4, "cold")],
      {
        zones: [{ x: 0.3, y: 0.3, w: 7.4, h: 5.4, label: "RESTROOM" }],
        tip: "Notice the bolted starter pipe — connect a 90° Elbow to its bottom end!",
        recommended: ["elbow_90", "long_pipe", "straight_cold", "cut"]
      }
    );

    // Level 5: Connect two taps using a T-joint
    add(5, 1, "Home Plumbing", "Branching Out", "Use a T-Joint to supply both the kitchen tap and washbasin.", 9, 6,
      [
        src("overhead_tank", 1, 2, ["E"], { label: "Tank" }),
        app("kitchen_tap", 7, 2, ["W"], { label: "Kitchen Tap" }),
        app("washbasin", 4, 5, ["N"], { label: "Washbasin" })
      ],
      [
        pH(2, 2, 2, "cold"),
        tee(4, 2, "N"),
        pH(5, 2, 2, "cold"),
        pV(4, 3, 2, "cold")
      ],
      {
        zones: [{ x: 5.2, y: 0.5, w: 3.3, h: 2.8, label: "KITCHEN" }, { x: 2.2, y: 3.6, w: 3.6, h: 2.1, label: "BASIN" }],
        tip: "Place a T-Joint at the branch point and rotate it so all 3 ends connect.",
        recommended: ["straight_cold", "t_joint"]
      }
    );

    // Level 6: Connect kitchen and bathroom supply
    add(6, 1, "Home Plumbing", "Kitchen & Bath", "Supply cold water to the kitchen tap, basin, and toilet.", 9, 7,
      [
        src("overhead_tank", 1, 1, ["S"], { label: "Tank" }),
        app("kitchen_tap", 7, 2, ["W"], { label: "Kitchen" }),
        app("washbasin", 7, 5, ["W"], { label: "Basin" }),
        app("toilet", 1, 5, ["N"], { label: "Toilet" }),
        ...walls([[4, 0], [4, 1], [4, 6], [5, 3], [6, 3], [7, 3]])
      ],
      [
        tee(1, 2, "W"),
        pV(1, 3, 2, "cold"),
        pH(2, 2, 2, "cold"),
        tee(4, 2, "N"),
        pH(5, 2, 2, "cold"),
        pV(4, 3, 2, "cold"),
        elbow(4, 5, "N", "E"),
        pH(5, 5, 2, "cold")
      ],
      {
        zones: [{ x: 4.5, y: 0.5, w: 4, h: 2.8, label: "KITCHEN" }, { x: 4.5, y: 3.7, w: 4, h: 2.8, label: "BATHROOM" }],
        tip: "Build a vertical riser on the left, then branch through the doorway at row 2.",
        recommended: ["straight_cold", "t_joint", "elbow_90"]
      }
    );

    // Level 7: Add a water filter
    add(7, 1, "Home Plumbing", "Pure Water", "Install a Water Filter on the line to the drinking tap.", 9, 6,
      [
        src("overhead_tank", 1, 2, ["E"], { label: "Tank" }),
        app("water_filter_dest", 7, 2, ["W"], { label: "Drink Tap", requireFilter: true }),
        app("outdoor_tap", 4, 5, ["N"], { label: "Garden Tap" })
      ],
      [
        pH(2, 2, 1, "cold"),
        part("filter", 3, 2, false),
        tee(4, 2, "N"),
        pH(5, 2, 2, "cold"),
        pV(4, 3, 2, "cold")
      ],
      {
        zones: [{ x: 0.3, y: 0.5, w: 8.4, h: 3.1, label: "DRINKING LINE" }],
        tip: "Place a Water Filter BEFORE the drinking tap so it receives purified water!",
        recommended: ["filter", "straight_cold", "t_joint"]
      }
    );

    // Level 8: Connect washing machine + cap unused branch
    add(8, 1, "Home Plumbing", "Laundry Hookup", "Connect the washing machine and seal the spare capped branch.", 9, 6,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        pH(2, 1, 2, "cold", true),
        tee(4, 1, "N", true),
        pH(5, 1, 1, "cold", true),
        app("washing_machine", 7, 4, ["N"], { label: "Washer" }),
        app("washbasin", 1, 4, ["N"], { label: "Basin" }),
        ...walls([[4, 3], [4, 4]])
      ],
      [
        cap(6, 1, "W"),
        elbow(4, 2, "N", "E"),
        pH(5, 2, 2, "cold"),
        tee(7, 2, "E"),
        // Wait: basin is at (1,4)! Connect straight from tee or revise fixed:
        pV(7, 3, 1, "cold"),
        pH(2, 2, 2, "cold")
      ],
      {
        zones: [{ x: 5.1, y: 2.8, w: 3.5, h: 2.8, label: "UTILITY" }],
        tip: "Don't forget to seal the open spare pipe on the top right with a Pipe Cap!",
        recommended: ["cap", "straight_cold", "elbow_90", "t_joint"]
      }
    );
    // Fix Level 8 cleanly so (1,4) connects without conflict:
    L.pop();
    add(8, 1, "Home Plumbing", "Laundry Hookup", "Connect the washing machine & seal the spare pipe with a Cap.", 9, 6,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        pH(2, 1, 2, "cold", true),
        tee(4, 1, "N", true),
        pH(5, 1, 1, "cold", true),
        app("washing_machine", 7, 4, ["N"], { label: "Washer" }),
        app("washbasin", 1, 4, ["N"], { label: "Basin" }),
        ...walls([[4, 3], [4, 4]])
      ],
      [
        cap(6, 1, "W"),
        tee(4, 2, "S"),
        pH(2, 2, 2, "cold"),
        elbow(1, 2, "E", "S"),
        pV(1, 3, 1, "cold"),
        pH(5, 2, 2, "cold"),
        elbow(7, 2, "W", "S"),
        pV(7, 3, 1, "cold")
      ],
      {
        zones: [{ x: 5.1, y: 2.8, w: 3.5, h: 2.8, label: "UTILITY" }],
        tip: "Use a Pipe Cap to stop leaks at the spare branch on the top right!",
        recommended: ["cap", "straight_cold", "elbow_90", "t_joint"]
      }
    );

    // Level 9: Install a geyser with cold and hot lines!
    add(9, 1, "Home Plumbing", "First Geyser", "Send COLD (blue) water into the geyser, then HOT (red) to the shower.", 9, 6,
      [
        src("overhead_tank", 1, 2, ["E"], { label: "Tank" }),
        geyser(4, 2, "W", "E", true, { label: "Geyser" }),
        app("shower", 7, 4, ["N"], { label: "Hot Shower" }),
        ...walls([[4, 4], [4, 5]])
      ],
      [
        pH(2, 2, 2, "cold"),
        pH(5, 2, 2, "hot"),
        elbow(7, 2, "W", "S"),
        pV(7, 3, 1, "hot")
      ],
      {
        zones: [{ x: 3.1, y: 0.7, w: 2.8, h: 2.5, label: "GEYSER" }, { x: 5.5, y: 2.8, w: 3.1, h: 2.8, label: "SHOWER" }],
        tip: "Left of geyser = Blue Cold IN. Right of geyser = Red Hot OUT!",
        recommended: ["straight_cold", "straight_hot", "elbow_90"]
      }
    );

    // Level 10: Complete a small house plumbing network
    add(10, 1, "Home Plumbing", "Cozy Cottage", "Complete the whole house: kitchen, toilet, basin, and hot shower.", 10, 7,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        geyser(5, 1, "W", "E", true, { label: "Geyser" }),
        app("kitchen_tap", 1, 5, ["N"], { label: "Kitchen" }),
        app("toilet", 4, 5, ["N"], { label: "Toilet" }),
        app("washbasin", 6, 5, ["N"], { label: "Basin" }),
        app("shower", 8, 5, ["N"], { label: "Shower" })
      ],
      [
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        elbow(2, 2, "N", "W"),
        pV(1, 3, 2, "cold"),
        tee(1, 2, "W"),
        // Re-check cleanest non-overlapping route!
      ],
      {}
    );
    L.pop();
    add(10, 1, "Home Plumbing", "Cozy Cottage", "Connect the tank to kitchen, toilet, basin, and geyser-fed hot shower.", 10, 7,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        geyser(5, 1, "W", "E", true, { label: "Geyser" }),
        app("kitchen_tap", 1, 5, ["N"], { label: "Kitchen" }),
        app("toilet", 3, 5, ["N"], { label: "Toilet" }),
        app("washbasin", 6, 5, ["N"], { label: "Basin" }),
        app("shower", 8, 5, ["N"], { label: "Shower" })
      ],
      [
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        pV(2, 2, 1, "cold"),
        tee(2, 3, "S"),
        elbow(1, 3, "E", "S"),
        pV(1, 4, 1, "cold"),
        tee(3, 3, "N"),
        pV(3, 4, 1, "cold"),
        pH(4, 3, 2, "cold"),
        elbow(6, 3, "W", "S"),
        pV(6, 4, 1, "cold"),
        pH(6, 1, 2, "hot"),
        elbow(8, 1, "W", "S"),
        pV(8, 2, 3, "hot")
      ],
      {
        zones: [{ x: 0.4, y: 3.4, w: 3.9, h: 2.9, label: "KITCHEN" }, { x: 5.1, y: 3.4, w: 4.3, h: 2.9, label: "BATHROOM" }],
        tip: "Keep the Blue cold branch for taps & toilet, and the Red hot branch from the geyser for the shower.",
        recommended: ["straight_cold", "straight_hot", "t_joint", "elbow_90"]
      }
    );

    // =========================================================================
    // ENVIRONMENT 2: ADVANCED HOME PLUMBING (Levels 11–20)
    // =========================================================================

    // Level 11: Two-floor house water supply
    add(11, 2, "Advanced Home", "Two-Floor House", "Supply the upper and lower floors from the rooftop tank.", 10, 8,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Roof Tank" }),
        app("washbasin", 8, 2, ["W"], { label: "Up Basin" }),
        app("toilet", 5, 2, ["N"], { label: "Up Toilet" }),
        app("kitchen_tap", 8, 6, ["W"], { label: "Kitchen" }),
        app("washing_machine", 3, 6, ["N"], { label: "Washer" }),
        ...walls([[0, 4], [1, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]])
      ],
      [
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        tee(5, 1, "N"),
        pH(6, 1, 1, "cold"),
        elbow(7, 1, "W", "S"),
        elbow(7, 2, "N", "E"),
        pV(2, 2, 2, "cold"),
        elbow(2, 4, "N", "E"),
        tee(3, 4, "N"),
        pV(3, 5, 1, "cold")
      ],
      {}
    );
    // Cleanly redo Level 11 with doorway at (2,4) & (3,4) open:
    L.pop();
    add(11, 2, "Advanced Home", "Two-Floor House", "Supply both upper and ground floors through the vertical pipe shaft.", 10, 8,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Roof Tank" }),
        app("washbasin", 8, 2, ["W"], { label: "Up Basin" }),
        app("toilet", 5, 2, ["N"], { label: "Up Toilet" }),
        app("kitchen_tap", 8, 6, ["W"], { label: "Kitchen" }),
        app("washing_machine", 5, 6, ["N"], { label: "Washer" }),
        ...walls([[0, 4], [1, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [8, 4], [9, 4]])
      ],
      [
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        tee(5, 1, "N"),
        pH(6, 1, 1, "cold"),
        elbow(7, 1, "W", "S"),
        elbow(7, 2, "N", "E"),
        pV(2, 2, 3, "cold"),
        elbow(2, 5, "N", "E"),
        pH(3, 5, 2, "cold"),
        tee(5, 5, "N"),
        pH(6, 5, 1, "cold"),
        elbow(7, 5, "W", "S"),
        elbow(7, 6, "N", "E")
      ],
      {
        zones: [{ x: 0.3, y: 0.3, w: 9.4, h: 3.4, label: "UPPER FLOOR" }, { x: 0.3, y: 4.5, w: 9.4, h: 3.2, label: "GROUND FLOOR" }],
        tip: "Drop the main vertical riser through the open pipe shaft at column 2.",
        recommended: ["straight_cold", "t_joint", "elbow_90", "long_pipe"]
      }
    );

    // Level 12: Separate bathroom and kitchen pipelines (Drain + Cold!)
    add(12, 2, "Advanced Home", "Supply & Drain", "Connect cold supply to the sink & washer, and grey drain pipe to floor drain.", 10, 7,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        app("kitchen_tap", 8, 1, ["W"], { label: "Sink" }),
        app("washing_machine", 8, 3, ["W"], { label: "Washer" }),
        src("drain_source", 1, 5, ["E"], { label: "Waste" }),
        app("floor_drain", 8, 5, ["W"], { label: "Drain" }),
        ...walls([[4, 4], [5, 4], [6, 4]])
      ],
      [
        pH(2, 1, 3, "cold"),
        tee(5, 1, "N"),
        pH(6, 1, 2, "cold"),
        pV(5, 2, 1, "cold"),
        elbow(5, 3, "N", "E"),
        pH(6, 3, 2, "cold"),
        pH(2, 5, 6, "drain")
      ],
      {
        zones: [{ x: 0.4, y: 0.3, w: 9.2, h: 3.6, label: "COLD SUPPLY" }, { x: 0.4, y: 4.4, w: 9.2, h: 2.3, label: "DRAINAGE" }],
        tip: "Use GREY Drain Pipe for the bottom waste line — keep it separate from Blue cold pipes!",
        recommended: ["straight_cold", "straight_drain", "t_joint", "elbow_90"]
      }
    );

    // Level 13: Multiple washbasins
    add(13, 2, "Advanced Home", "Triple Washbasins", "Feed all three hallway washbasins neatly from one manifold line.", 10, 7,
      [
        src("overhead_tank", 0, 3, ["E"], { label: "Tank" }),
        app("washbasin", 3, 1, ["S"], { label: "Basin 1" }),
        app("washbasin", 5, 5, ["N"], { label: "Basin 2" }),
        app("washbasin", 7, 1, ["S"], { label: "Basin 3" }),
        app("outdoor_tap", 9, 3, ["W"], { label: "Yard Tap" })
      ],
      [
        pH(1, 3, 2, "cold"),
        tee(3, 3, "S"),
        pV(3, 2, 1, "cold"),
        pH(4, 3, 1, "cold"),
        tee(5, 3, "N"),
        pV(5, 4, 1, "cold"),
        pH(6, 3, 1, "cold"),
        tee(7, 3, "S"),
        pV(7, 2, 1, "cold"),
        pH(8, 3, 1, "cold")
      ],
      {
        zones: [{ x: 2.1, y: 0.4, w: 6.2, h: 5.8, label: "HALLWAY" }],
        tip: "Run one straight horizontal trunk line across row 3 with T-Joints going up and down.",
        recommended: ["straight_cold", "t_joint", "short_pipe"]
      }
    );

    // Level 14: Two showers with separate hot supply
    add(14, 2, "Advanced Home", "Twin Showers", "Feed cold water into the geyser and send hot water to both showers.", 10, 7,
      [
        src("overhead_tank", 1, 3, ["E"], { label: "Tank" }),
        geyser(4, 3, "W", "E", true, { label: "Geyser" }),
        app("shower", 8, 1, ["W"], { label: "Shower A" }),
        app("shower", 8, 5, ["W"], { label: "Shower B" }),
        ...walls([[2, 1], [2, 5], [5, 0], [5, 6]])
      ],
      [
        pH(2, 3, 2, "cold"),
        pH(5, 3, 1, "hot"),
        tee(6, 3, "E"),
        pV(6, 2, 1, "hot"),
        elbow(6, 1, "S", "E"),
        pH(7, 1, 1, "hot"),
        pV(6, 4, 1, "hot"),
        elbow(6, 5, "N", "E"),
        pH(7, 5, 1, "hot")
      ],
      {
        zones: [{ x: 6.2, y: 0.4, w: 3.3, h: 2.3, label: "BATH A" }, { x: 6.2, y: 4.3, w: 3.3, h: 2.3, label: "BATH B" }],
        tip: "Split the geyser's red outlet using a T-Joint to reach both showers equally.",
        recommended: ["straight_cold", "straight_hot", "t_joint", "elbow_90"]
      }
    );

    // Level 15: Kitchen hot and cold water connections (Crossover Bridge intro!)
    add(15, 2, "Advanced Home", "Hot & Cold Crossing", "Route Cold & Hot lines to the kitchen sink using a Cross Joint in Bridge Mode!", 10, 7,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Tank" }),
        geyser(3, 5, "N", "E", true, { label: "Geyser" }),
        app("kitchen_tap", 9, 2, ["W"], { label: "Cold Tap" }),
        app("hot_kitchen_tap", 9, 5, ["W"], { label: "Hot Tap" }),
        app("washbasin", 6, 6, ["N"], { label: "Basin" })
      ],
      [
        pH(1, 2, 2, "cold"),
        tee(3, 2, "N"),
        pV(3, 3, 2, "cold"),
        pH(4, 2, 2, "cold"),
        tee(6, 2, "N"),
        pH(7, 2, 2, "cold"),
        pV(6, 3, 2, "cold"),
        cross(6, 5, true), // N-S cold, E-W hot!
        pH(4, 5, 2, "hot"),
        pH(7, 5, 2, "hot")
      ],
      {
        zones: [{ x: 4.6, y: 0.5, w: 4.8, h: 6, label: "KITCHEN ISLAND" }],
        tip: "Place a Cross Joint where red & blue intersect, then tap it to enable Crossover Bridge mode!",
        recommended: ["cross_joint", "straight_cold", "straight_hot", "t_joint"]
      }
    );

    // Level 16: Geyser supplying two bathrooms (mix of cold + hot)
    add(16, 2, "Advanced Home", "Dual Bathrooms", "Supply hot showers and cold basins in two bathrooms from one tank & geyser.", 11, 7,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "Tank" }),
        geyser(4, 1, "W", "E", true, { label: "Geyser" }),
        app("washbasin", 1, 5, ["N"], { label: "Basin A" }),
        app("shower", 6, 5, ["N"], { label: "Shower A" }),
        app("washbasin", 8, 5, ["N"], { label: "Basin B" }),
        app("shower", 10, 5, ["N"], { label: "Shower B" })
      ],
      [
        tee(2, 1, "N"),
        pH(3, 1, 1, "cold"),
        // Cold vertical left to Basin A, branching right along row 3 over/around hot to Basin B!
        pV(2, 2, 1, "cold"),
        tee(2, 3, "W"),
        pV(2, 4, 1, "cold"),
        elbow(2, 5, "N", "W"),
        // Wait: (1,5) is Basin A, port N! Better route at row 4:
        pH(3, 3, 2, "cold")
      ],
      {}
    );
    L.pop();
    add(16, 2, "Advanced Home", "Dual Bathrooms", "Supply both cold basins and both hot showers cleanly with zero mixing.", 11, 8,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Tank" }),
        geyser(4, 1, "W", "E", true, { label: "Geyser" }),
        app("washbasin", 2, 6, ["N"], { label: "Basin A" }),
        app("shower", 5, 6, ["N"], { label: "Shower A" }),
        app("washbasin", 8, 6, ["N"], { label: "Basin B" }),
        app("shower", 10, 6, ["N"], { label: "Shower B" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 1, "cold"),
        pV(2, 2, 1, "cold"),
        tee(2, 3, "W"),
        pV(2, 4, 2, "cold"),
        pH(3, 3, 2, "cold"),
        elbow(8, 3, "W", "S"),
        pV(8, 4, 2, "cold"),
        // Hot line from geyser E (5,1) -> right to Shower B (10,6), branching down col 5 across cold bridge at (5,3) to Shower A!
        tee(5, 1, "N"),
        pV(5, 2, 1, "hot"),
        cross(5, 3, true), // N-S hot, E-W cold!
        pH(6, 3, 2, "cold"),
        pV(5, 4, 2, "hot"),
        pH(6, 1, 4, "hot"),
        elbow(10, 1, "W", "S"),
        pV(10, 2, 4, "hot")
      ],
      {
        zones: [{ x: 1.1, y: 4.5, w: 5.0, h: 2.8, label: "BATHROOM A" }, { x: 7.1, y: 4.5, w: 3.6, h: 2.8, label: "BATHROOM B" }],
        tip: "Use a Cross Joint in Bridge Mode where the hot line drops past the cold trunk line.",
        recommended: ["cross_joint", "straight_cold", "straight_hot", "t_joint", "elbow_90"]
      }
    );

    // Level 17: Water tank with multiple branches (4-way splitter!)
    add(17, 2, "Advanced Home", "Central Manifold", "Use a 4-way Splitter to feed four rooms from the central tank.", 11, 8,
      [
        src("overhead_tank", 1, 3, ["E"], { label: "Tank" }),
        app("kitchen_tap", 5, 0, ["S"], { label: "Kitchen" }),
        app("toilet", 5, 7, ["N"], { label: "Toilet" }),
        app("washbasin", 9, 1, ["W"], { label: "Basin" }),
        app("washing_machine", 9, 6, ["W"], { label: "Washer" }),
        ...walls([[3, 1], [3, 5], [7, 3]])
      ],
      [
        pH(2, 3, 3, "cold"),
        splitter(5, 3),
        pV(5, 1, 2, "cold"),
        pV(5, 4, 3, "cold"),
        pH(6, 3, 1, "cold"),
        // route around wall at (7,3) -> better put wall at (8,3)
      ],
      {}
    );
    L.pop();
    add(17, 2, "Advanced Home", "Central Manifold", "Use a 4-way Splitter to feed all four home appliances cleanly.", 11, 8,
      [
        src("overhead_tank", 1, 3, ["E"], { label: "Tank" }),
        app("kitchen_tap", 5, 0, ["S"], { label: "Kitchen" }),
        app("toilet", 5, 7, ["N"], { label: "Toilet" }),
        app("washbasin", 9, 1, ["W"], { label: "Basin" }),
        app("washing_machine", 9, 6, ["W"], { label: "Washer" }),
        ...walls([[3, 1], [3, 5], [8, 3]])
      ],
      [
        pH(2, 3, 3, "cold"),
        splitter(5, 3),
        pV(5, 1, 2, "cold"),
        pV(5, 4, 3, "cold"),
        pH(6, 3, 1, "cold"),
        tee(7, 3, "E"),
        pV(7, 2, 1, "cold"),
        elbow(7, 1, "S", "E"),
        pH(8, 1, 1, "cold"),
        pV(7, 4, 2, "cold"),
        elbow(7, 6, "N", "E"),
        pH(8, 6, 1, "cold")
      ],
      {
        zones: [{ x: 4.1, y: 2.1, w: 2.4, h: 2.4, label: "HUB" }],
        tip: "A Splitter works great at the center of a multi-branch plumbing network!",
        recommended: ["splitter", "straight_cold", "t_joint", "elbow_90"]
      }
    );

    // Level 18: Add valves and water pressure control
    add(18, 2, "Advanced Home", "Valves & Control", "Open the shutoff valve, add a pressure regulator, and feed both lines.", 11, 7,
      [
        src("overhead_tank", 1, 3, ["E"], { label: "Tank", pressure: 100 }),
        part("stopcock", 3, 3, false, { fixed: true, open: false }),
        app("kitchen_tap", 9, 1, ["W"], { label: "Kitchen" }),
        app("shower", 9, 5, ["W"], { label: "Shower" }),
        geyser(6, 5, "W", "E", true, { label: "Geyser" }),
        ...walls([[4, 1], [4, 5]])
      ],
      [
        pH(2, 3, 1, "cold"),
        part("stopcock", 3, 3, false, { open: true }),
        pH(4, 3, 1, "cold"),
        tee(5, 3, "E"),
        pV(5, 2, 1, "cold"),
        elbow(5, 1, "S", "E"),
        part("regulator", 6, 1, false),
        pH(7, 1, 2, "cold"),
        pV(5, 4, 1, "cold"),
        elbow(5, 5, "N", "E"),
        pH(7, 5, 2, "hot")
      ],
      {
        zones: [{ x: 2.2, y: 2.1, w: 1.8, h: 2.2, label: "MAIN VALVE" }],
        tip: "Tap the red CLOSED stopcock in Move mode to turn it GREEN and open flow!",
        recommended: ["valve", "stopcock", "regulator", "straight_cold", "straight_hot", "t_joint"]
      }
    );

    // Level 19: Connect all household appliances (incl. filter & meter!)
    add(19, 2, "Advanced Home", "Modern Utility Room", "Connect meter, filter, washer, toilet, sink, and hot basin.", 11, 8,
      [
        src("underground_tank", 0, 3, ["E"], { label: "UG Tank" }),
        geyser(5, 1, "W", "E", true, { label: "Geyser" }),
        app("water_filter_dest", 10, 3, ["W"], { label: "Drink Tap", requireFilter: true }),
        app("hot_washbasin", 10, 1, ["W"], { label: "Hot Basin" }),
        app("washing_machine", 3, 6, ["N"], { label: "Washer" }),
        app("toilet", 6, 6, ["N"], { label: "Toilet" }),
        app("kitchen_tap", 9, 6, ["N"], { label: "Sink" })
      ],
      [
        part("meter", 1, 3, false),
        pH(2, 3, 1, "cold"),
        splitter(3, 3),
        pV(3, 4, 2, "cold"),
        pV(3, 2, 1, "cold"),
        elbow(3, 1, "S", "E"),
        pH(4, 1, 1, "cold"),
        pH(6, 1, 4, "hot"),
        pH(4, 3, 2, "cold"),
        tee(6, 3, "N"),
        pV(6, 4, 2, "cold"),
        part("filter", 7, 3, false),
        pH(8, 3, 1, "cold"),
        tee(9, 3, "N"),
        pV(9, 4, 2, "cold")
      ],
      {
        zones: [{ x: 0.3, y: 2.1, w: 3.1, h: 2.4, label: "METER" }, { x: 6.4, y: 2.0, w: 3.4, h: 2.3, label: "FILTRATION" }],
        tip: "Add a Water Meter near the tank and a Water Filter before the Drinking Tap.",
        recommended: ["meter", "filter", "splitter", "straight_cold", "straight_hot"]
      }
    );

    // Level 20: Full modern house plumbing system (grand finale of Home!)
    add(20, 2, "Advanced Home", "Dream House", "Complete the full modern house: cold, hot, filtered, and drain lines!", 12, 8,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Tank" }),
        geyser(5, 1, "W", "E", true, { label: "Geyser" }),
        app("shower", 11, 1, ["W"], { label: "Shower" }),
        app("hot_kitchen_tap", 11, 3, ["W"], { label: "Hot Tap" }),
        app("water_filter_dest", 11, 5, ["W"], { label: "Filter Tap", requireFilter: true }),
        app("toilet", 2, 5, ["N"], { label: "Toilet" }),
        app("washing_machine", 5, 5, ["N"], { label: "Washer" }),
        src("drain_source", 0, 7, ["E"], { label: "Waste" }),
        app("floor_drain", 11, 7, ["W"], { label: "Main Drain" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        pV(2, 2, 1, "cold"),
        tee(2, 3, "W"),
        pV(2, 4, 1, "cold"),
        pH(3, 3, 2, "cold"),
        tee(5, 3, "N"),
        pV(5, 4, 1, "cold"),
        pH(6, 3, 2, "cold"),
        cross(8, 3, true), // N-S hot, E-W cold!
        // wait: (8,3) has hot coming down from (8,1) to (8,3) then turning right to (11,3)!
        // Better: make (8,1) tee, col 8 hot goes straight down to (8,3) wait cross can't turn! Put hot bridge at (8,2) -> (8,3) turns E!
      ],
      {}
    );
    L.pop();
    add(20, 2, "Advanced Home", "Dream House", "Complete the full modern house: cold, hot, filtered, and drain lines!", 12, 8,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Tank" }),
        geyser(4, 1, "W", "E", true, { label: "Geyser" }),
        app("shower", 11, 1, ["W"], { label: "Shower" }),
        app("hot_kitchen_tap", 11, 3, ["W"], { label: "Hot Tap" }),
        app("water_filter_dest", 11, 5, ["W"], { label: "Filter Tap", requireFilter: true }),
        app("toilet", 2, 5, ["N"], { label: "Toilet" }),
        app("washing_machine", 5, 5, ["N"], { label: "Washer" }),
        src("drain_source", 0, 7, ["E"], { label: "Waste" }),
        app("floor_drain", 11, 7, ["W"], { label: "Main Drain" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 1, "cold"),
        pV(2, 2, 1, "cold"),
        tee(2, 3, "W"),
        pV(2, 4, 1, "cold"),
        pH(3, 3, 2, "cold"),
        tee(5, 3, "N"),
        pV(5, 4, 1, "cold"),
        elbow(5, 3, "W", "S"), // wait override below
      ],
      {}
    );
    L.pop();
    add(20, 2, "Advanced Home", "Dream House", "Complete the full modern house: cold, hot, filtered, and drain lines!", 12, 8,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Tank" }),
        geyser(4, 1, "W", "E", true, { label: "Geyser" }),
        app("shower", 11, 1, ["W"], { label: "Shower" }),
        app("hot_kitchen_tap", 11, 3, ["W"], { label: "Hot Tap" }),
        app("water_filter_dest", 11, 5, ["W"], { label: "Filter Tap", requireFilter: true }),
        app("toilet", 2, 5, ["N"], { label: "Toilet" }),
        app("washing_machine", 5, 5, ["N"], { label: "Washer" }),
        src("drain_source", 0, 7, ["E"], { label: "Waste" }),
        app("floor_drain", 11, 7, ["W"], { label: "Main Drain" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 1, "cold"),
        pV(2, 2, 1, "cold"),
        tee(2, 3, "W"),
        pV(2, 4, 1, "cold"),
        // Cold trunk goes right to col 8? Better: keep Cold BELOW Hot by routing col 2 -> (2,4) -> row 4 -> (5,4) -> (8,4) -> (8,5) -> Filter -> (11,5)!
        // Let's trace: zero crossings needed!
        pH(3, 3, 2, "cold"),
        elbow(5, 3, "W", "S"),
        tee(5, 4, "W"),
        pH(6, 4, 2, "cold"),
        elbow(8, 4, "W", "S"),
        elbow(8, 5, "N", "E"),
        part("filter", 9, 5, false),
        pH(10, 5, 1, "cold"),
        // Hot line from geyser E (5,1) across row 1 to Shower (11,1), tee at (8,1) down to (8,3), E to Hot Tap (11,3)!
        pH(5, 1, 3, "hot"),
        tee(8, 1, "N"),
        pH(9, 1, 2, "hot"),
        pV(8, 2, 1, "hot"),
        elbow(8, 3, "N", "E"),
        pH(9, 3, 2, "hot"),
        // Drain line
        pH(1, 7, 5, "drain"),
        pH(6, 7, 5, "drain")
      ],
      {
        zones: [
          { x: 0.3, y: 0.3, w: 11.4, h: 1.5, label: "HOT HEADER" },
          { x: 0.3, y: 2.2, w: 11.4, h: 3.9, label: "COLD & APPLIANCES" },
          { x: 0.3, y: 6.3, w: 11.4, h: 1.4, label: "DRAIN LINE" }
        ],
        tip: "Organize Hot along the top, Cold across the middle with a Filter, and Drain at the bottom!",
        recommended: ["straight_cold", "straight_hot", "straight_drain", "filter", "t_joint", "elbow_90"]
      }
    );

    // =========================================================================
    // ENVIRONMENT 3: FACTORY PLUMBING (Levels 21–30)
    // =========================================================================

    // Level 21: Connect factory water tank to production unit
    add(21, 3, "Factory Plumbing", "Production Start", "Supply the factory production unit with pressurized water.", 11, 7,
      [
        src("water_pump_source", 0, 3, ["E"], { label: "Main Pump" }),
        app("production_unit", 10, 3, ["W"], { label: "Prod. Unit" }),
        ...walls([[4, 2], [4, 3], [4, 4], [7, 1], [7, 2], [7, 4], [7, 5]])
      ],
      [...routePath([[0, 3], [2, 3], [2, 1], [5, 1], [5, 3], [10, 3]], "cold")],
      {
        zones: [{ x: 4.5, y: 0.4, w: 6.2, h: 5.9, label: "ASSEMBLY LINE" }],
        tip: "Weave the main supply around the structural steel pillars.",
        recommended: ["long_pipe", "straight_cold", "elbow_90"]
      }
    );

    // Level 22: Supply water to two machines
    add(22, 3, "Factory Plumbing", "Twin Machines", "Branch the supply line to both factory machines with valves.", 11, 7,
      [
        src("overhead_tank", 1, 1, ["S"], { label: "Ind. Tank" }),
        app("factory_machine", 9, 2, ["W"], { label: "Machine 1" }),
        app("factory_machine", 9, 5, ["W"], { label: "Machine 2" }),
        ...walls([[5, 0], [5, 1], [5, 3], [5, 4], [5, 6]])
      ],
      [
        elbow(1, 2, "N", "E"),
        pH(2, 2, 2, "cold"),
        tee(4, 2, "N"),
        pH(5, 2, 2, "cold"),
        part("valve", 7, 2, false),
        pH(8, 2, 1, "cold"),
        pV(4, 3, 2, "cold"),
        elbow(4, 5, "N", "E"),
        pH(5, 5, 2, "cold"),
        part("valve", 7, 5, false),
        pH(8, 5, 1, "cold")
      ],
      {
        zones: [{ x: 6.1, y: 0.6, w: 4.4, h: 5.8, label: "MACHINERY" }],
        tip: "Put an open Valve on each machine branch so operators can isolate lines later.",
        recommended: ["valve", "straight_cold", "t_joint", "elbow_90"]
      }
    );

    // Level 23: Add industrial water filters
    add(23, 3, "Factory Plumbing", "Industrial Filtration", "Pass raw water through Filters before reaching both clean units.", 11, 7,
      [
        src("underground_tank", 0, 3, ["E"], { label: "UG Tank" }),
        app("industrial_filter", 9, 1, ["W"], { label: "Clean A", requireFilter: true }),
        app("industrial_filter", 9, 5, ["W"], { label: "Clean B", requireFilter: true }),
        app("cooling_system", 5, 6, ["N"], { label: "Cooling" })
      ],
      [
        pH(1, 3, 2, "cold"),
        part("pump", 3, 3, false),
        pH(4, 3, 1, "cold"),
        tee(5, 3, "E"),
        pV(5, 4, 2, "cold"),
        pV(5, 2, 1, "cold"),
        elbow(5, 1, "S", "E"),
        part("filter", 6, 1, false),
        pH(7, 1, 2, "cold"),
        // Re-check Cooling is at (5,6) AND Clean B at (9,5)
      ],
      {}
    );
    L.pop();
    add(23, 3, "Factory Plumbing", "Industrial Filtration", "Install a Filter upstream of both clean units, and feed cooling.", 11, 7,
      [
        src("underground_tank", 0, 3, ["E"], { label: "UG Tank" }),
        app("industrial_filter", 9, 1, ["W"], { label: "Clean A", requireFilter: true }),
        app("industrial_filter", 9, 5, ["W"], { label: "Clean B", requireFilter: true }),
        app("cooling_system", 5, 6, ["N"], { label: "Cooling" })
      ],
      [
        pH(1, 3, 2, "cold"),
        part("filter", 3, 3, false),
        pH(4, 3, 1, "cold"),
        splitter(5, 3),
        pV(5, 4, 2, "cold"),
        pV(5, 2, 1, "cold"),
        elbow(5, 1, "S", "E"),
        pH(6, 1, 3, "cold"),
        elbow(6, 3, "W", "S"),
        pV(6, 4, 1, "cold"),
        elbow(6, 5, "N", "E"),
        pH(7, 5, 2, "cold")
      ],
      {
        zones: [{ x: 2.1, y: 1.9, w: 2.5, h: 2.6, label: "FILTER BAY" }],
        tip: "One Water Filter on the main trunk purifies every downstream branch!",
        recommended: ["filter", "splitter", "straight_cold", "elbow_90"]
      }
    );

    // Level 24: Connect cooling system
    add(24, 3, "Factory Plumbing", "Cooling Towers", "Supply all three cooling loops around the boiler room.", 12, 8,
      [
        src("borewell", 0, 4, ["E"], { label: "Borewell" }),
        app("cooling_system", 4, 1, ["S"], { label: "Cooler 1" }),
        app("cooling_system", 7, 1, ["S"], { label: "Cooler 2" }),
        app("cooling_system", 10, 4, ["W"], { label: "Cooler 3" }),
        ...walls([[4, 5], [5, 5], [6, 5], [7, 5], [8, 5]])
      ],
      [
        pH(1, 4, 1, "cold"),
        part("pump", 2, 4, false),
        pH(3, 4, 1, "cold"),
        tee(4, 4, "S"),
        pV(4, 2, 2, "cold"),
        pH(5, 4, 2, "cold"),
        tee(7, 4, "S"),
        pV(7, 2, 2, "cold"),
        pH(8, 4, 2, "cold")
      ],
      {
        zones: [{ x: 3.1, y: 0.3, w: 5.5, h: 2.1, label: "COOLING ROOF" }],
        tip: "Add a Water Pump after the borewell to keep strong pressure across the cooling header.",
        recommended: ["pump", "t_joint", "straight_cold"]
      }
    );

    // Level 25: Multiple production-line water connections
    add(25, 3, "Factory Plumbing", "Production Lines", "Supply four stations across two parallel factory lines.", 12, 8,
      [
        src("water_pump_source", 0, 3, ["E"], { label: "Supply" }),
        app("production_unit", 4, 1, ["S"], { label: "Line A1" }),
        app("production_unit", 9, 1, ["S"], { label: "Line A2" }),
        app("factory_machine", 4, 6, ["N"], { label: "Line B1" }),
        app("factory_machine", 9, 6, ["N"], { label: "Line B2" }),
        ...walls([[6, 0], [6, 1], [6, 6], [6, 7]])
      ],
      [
        part("meter", 1, 3, false),
        pH(2, 3, 2, "cold"),
        splitter(4, 3),
        pV(4, 2, 1, "cold"),
        pV(4, 4, 2, "cold"),
        pH(5, 3, 4, "cold"),
        splitter(9, 3),
        pV(9, 2, 1, "cold"),
        pV(9, 4, 2, "cold"),
        cap(10, 3, "W")
      ],
      {
        zones: [{ x: 2.8, y: 0.3, w: 7.4, h: 1.8, label: "LINE A" }, { x: 2.8, y: 5.5, w: 7.4, h: 2.0, label: "LINE B" }],
        tip: "Don't leave the right port of the second Splitter open — cap it or use a different joint!",
        recommended: ["splitter", "meter", "cap", "straight_cold"]
      }
    );

    // Level 26: Separate hot and cold industrial pipelines (Boiler + Tank + Crossover!)
    add(26, 3, "Factory Plumbing", "Steam & Coolant", "Keep the hot boiler line and cold coolant line completely separate.", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Cold Tank" }),
        src("hot_supply", 0, 5, ["E"], { label: "Boiler" }),
        app("cooling_system", 11, 5, ["W"], { label: "Coolant" }),
        app("hot_factory_line", 11, 2, ["W"], { label: "Steam Line" }),
        app("factory_machine", 6, 7, ["N"], { label: "Washer" })
      ],
      [
        pH(1, 2, 4, "cold"),
        elbow(5, 2, "W", "S"),
        pV(5, 3, 2, "cold"),
        elbow(5, 5, "N", "E"),
        cross(6, 5, true), // wait (5,5) turns E, cold runs E into (6,5) -> better route vertically at col 6!
      ],
      {}
    );
    L.pop();
    add(26, 3, "Factory Plumbing", "Steam & Coolant", "Cross the red boiler & blue coolant lines cleanly using Bridge Mode!", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Cold Tank" }),
        src("hot_supply", 0, 5, ["E"], { label: "Boiler" }),
        app("cooling_system", 11, 5, ["W"], { label: "Coolant" }),
        app("hot_factory_line", 11, 2, ["W"], { label: "Steam Line" }),
        app("factory_machine", 6, 7, ["N"], { label: "Press" })
      ],
      [
        // Cold goes (0,2)->(5,2)->down col 5? Better: Cold (0,2)->(6,2) down col 6 through cross(6,5) straight to (6,7), Wait coolant is at (11,5)!
        // Let Cold run straight to (6,2), cross(6,5) vertical, no wait we need (11,5) too!
        // Put Cold across row 2 -> (6,2) tee -> right to (8,2) -> down col 8 to (8,5) -> (11,5).
        // Put Hot across row 5 -> (6,5) bridge -> (7,5) -> (8,5) would collide! So Hot crosses at (6,3)?
        pH(1, 2, 5, "cold"),
        tee(6, 2, "N"),
        pV(6, 3, 2, "cold"),
        cross(6, 5, true), // N-S cold, E-W hot!
        pV(6, 6, 1, "cold"),
        pH(7, 2, 2, "cold"),
        elbow(9, 2, "W", "S"),
        pV(9, 3, 1, "cold"),
        cross(9, 4, true), // wait Hot goes up at col 7 -> row 4 -> right to col 10 -> row 2 -> (11,2)
        pV(9, 5, 0, "cold")
      ],
      {}
    );
    L.pop();
    add(26, 3, "Factory Plumbing", "Steam & Coolant", "Cross the red boiler & blue coolant lines cleanly using Bridge Mode!", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Cold Tank" }),
        src("hot_supply", 0, 5, ["E"], { label: "Boiler" }),
        app("cooling_system", 11, 5, ["W"], { label: "Coolant" }),
        app("hot_factory_line", 11, 2, ["W"], { label: "Steam Line" }),
        app("factory_machine", 6, 7, ["N"], { label: "Press" })
      ],
      [
        // Cold: (0,2)->(5,2) [straight] -> (5,2) tee [missing N] -> (5,3) -> (5,5) -> (5,6) -> (6,6) -> Press(6,7)? Wait simpler!
        // Cold: (0,2) -> E to (6,2) -> tee(6,2,N) -> S to (6,5) [bridge!] -> S to (6,7)
        // Cold branch 2: (6,2) -> E to (8,2) -> S to (8,5) [bridge!]? Let Hot jump across col 8 at row 3!
        // Route cleanly:
        //   Hot:  (0,5) -> E to (6,5) [bridge!] -> E to (8,5) -> N to (8,2) -> E to (11,2)
        //   Cold: (0,2) -> E to (6,2) -> S to (6,5) [bridge!] -> S to (6,7)  AND from (6,4) tee?
        //   From (6,4) tee -> E to (8,4) [bridge!] -> E to (10,4) -> S to (10,5) -> E to (11,5)!
        // Let's trace: intersections are (6,5) [N-S cold, E-W hot] and (8,4) [N-S hot, E-W cold]! Two bridges — SO satisfying!
        pH(1, 2, 4, "cold"),
        elbow(5, 2, "W", "S"),
        pV(5, 3, 1, "cold"),
        tee(5, 4, "W"),
        pV(5, 5, 0, "cold")
      ],
      {}
    );
    L.pop();
    add(26, 3, "Factory Plumbing", "Steam & Coolant", "Use Bridge Mode Cross Joints to keep hot steam and cold coolant separate!", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Cold Tank" }),
        src("hot_supply", 0, 5, ["E"], { label: "Boiler" }),
        app("cooling_system", 11, 5, ["W"], { label: "Coolant" }),
        app("hot_factory_line", 11, 2, ["W"], { label: "Steam Line" }),
        app("factory_machine", 5, 7, ["N"], { label: "Press" })
      ],
      [
        // Cold: (0,2)->(4,2)->(5,2)->S(5,3)->tee(5,4,W)->S(5,5 bridge)->S(5,6)->(5,7)
        // Cold branch: (5,4)->E(6,4)->E(7,4)->cross(8,4 bridge)->E(9,4)->elbow(10,4,W,S)->elbow(10,5,N,E)->(11,5)
        pH(1, 2, 4, "cold"),
        elbow(5, 2, "W", "S"),
        pV(5, 3, 1, "cold"),
        tee(5, 4, "W"),
        cross(5, 5, true), // N-S cold, E-W hot
        pV(5, 6, 1, "cold"),
        pH(6, 4, 2, "cold"),
        cross(8, 4, true), // N-S hot, E-W cold
        pH(9, 4, 1, "cold"),
        elbow(10, 4, "W", "S"),
        elbow(10, 5, "N", "E"),
        // Hot: (0,5)->(4,5)->cross(5,5)->(6,5)->(7,5)->elbow(8,5,W,N)->cross(8,4)->(8,3)->elbow(8,2,S,E)->(9,2)->(10,2)->(11,2)
        pH(1, 5, 4, "hot"),
        pH(6, 5, 2, "hot"),
        elbow(8, 5, "W", "N"),
        pV(8, 3, 1, "hot"),
        elbow(8, 2, "S", "E"),
        pH(9, 2, 2, "hot")
      ],
      {
        zones: [{ x: 4.1, y: 3.1, w: 5.5, h: 3.0, label: "CROSSOVER" }],
        tip: "Two crossings! Place Cross Joints at (5,5) and (8,4) and tap both into Bridge Mode.",
        recommended: ["cross_joint", "straight_cold", "straight_hot", "t_joint", "elbow_90"]
      }
    );

    // Level 27: Connect overhead and underground tanks
    add(27, 3, "Factory Plumbing", "Dual Tanks", "Combine the overhead and underground tanks to power the factory wing.", 12, 8,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "OH Tank", pressure: 100 }),
        src("underground_tank", 1, 6, ["E"], { label: "UG Tank", pressure: 85 }),
        app("production_unit", 10, 2, ["W"], { label: "Unit A" }),
        app("cooling_system", 10, 5, ["W"], { label: "Cooler" }),
        app("wash_station", 6, 7, ["N"], { label: "Wash" })
      ],
      [
        pH(2, 1, 3, "cold"),
        elbow(5, 1, "W", "S"),
        tee(5, 2, "W"),
        pH(6, 2, 4, "cold"),
        pV(5, 3, 1, "cold"),
        tee(5, 4, "W"),
        pH(6, 4, 3, "cold"),
        elbow(9, 4, "W", "S"),
        elbow(9, 5, "N", "E"),
        // Merge UG tank cleanly with pump!
        pH(2, 6, 1, "cold"),
        part("pump", 3, 6, false),
        pH(4, 6, 1, "cold"),
        elbow(5, 6, "W", "N"),
        tee(5, 5, "W"),
        // Wait: (5,5) connects N->(5,4), S->(5,6), E->(6,5)!
      ],
      {}
    );
    L.pop();
    add(27, 3, "Factory Plumbing", "Dual Tanks", "Merge overhead and pumped underground tank feeds into three stations.", 12, 8,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "OH Tank", pressure: 100 }),
        src("underground_tank", 1, 6, ["E"], { label: "UG Tank", pressure: 85 }),
        app("production_unit", 10, 2, ["W"], { label: "Unit A" }),
        app("cooling_system", 10, 5, ["W"], { label: "Cooler" }),
        app("wash_station", 6, 7, ["N"], { label: "Wash" })
      ],
      [
        pH(2, 1, 3, "cold"),
        elbow(5, 1, "W", "S"),
        tee(5, 2, "W"),
        pH(6, 2, 4, "cold"),
        pV(5, 3, 2, "cold"),
        splitter(5, 5),
        pH(6, 5, 4, "cold"),
        pV(5, 6, 0, "cold"), // UG connects from W to (5,6)
      ],
      {}
    );
    L.pop();
    add(27, 3, "Factory Plumbing", "Dual Tanks", "Link overhead and pumped underground tanks to power three factory stations.", 12, 8,
      [
        src("overhead_tank", 1, 1, ["E"], { label: "OH Tank", pressure: 100 }),
        src("underground_tank", 1, 6, ["E"], { label: "UG Tank", pressure: 85 }),
        app("production_unit", 10, 2, ["W"], { label: "Unit A" }),
        app("cooling_system", 10, 5, ["W"], { label: "Cooler" }),
        app("wash_station", 6, 7, ["N"], { label: "Wash" })
      ],
      [
        pH(2, 1, 3, "cold"),
        elbow(5, 1, "W", "S"),
        tee(5, 2, "W"),
        pH(6, 2, 4, "cold"),
        pV(5, 3, 2, "cold"),
        pH(2, 6, 1, "cold"),
        part("pump", 3, 6, false),
        pH(4, 6, 1, "cold"),
        elbow(5, 6, "W", "N"),
        tee(5, 5, "W"),
        tee(6, 5, "N"),
        pV(6, 6, 1, "cold"),
        pH(7, 5, 3, "cold")
      ],
      {
        zones: [{ x: 0.4, y: 0.3, w: 3.4, h: 2.1, label: "ROOF" }, { x: 0.4, y: 4.9, w: 4.0, h: 2.3, label: "BASEMENT" }],
        tip: "Add a Water Pump on the underground line to match overhead pressure!",
        recommended: ["pump", "t_joint", "straight_cold", "elbow_90"]
      }
    );

    // Level 28: Add water pumps and pressure regulators
    add(28, 3, "Factory Plumbing", "Pressure Control", "Install a Pump, Regulator, and Meter along the long factory supply loop.", 12, 8,
      [
        src("underground_tank", 0, 6, ["E"], { label: "UG Tank", pressure: 85 }),
        app("factory_machine", 11, 1, ["W"], { label: "CNC Mill" }),
        app("production_unit", 11, 4, ["W"], { label: "Press" }),
        app("wash_station", 11, 6, ["W"], { label: "Wash Bay" }),
        ...walls([[3, 2], [3, 3], [3, 4], [7, 0], [7, 1], [7, 2]])
      ],
      [
        part("pump", 1, 6, false),
        pH(2, 6, 2, "cold"),
        part("meter", 4, 6, false),
        tee(5, 6, "S"),
        pH(6, 6, 5, "cold"),
        pV(5, 5, 1, "cold"),
        tee(5, 4, "W"),
        pH(6, 4, 2, "cold"),
        part("regulator", 8, 4, false),
        pH(9, 4, 2, "cold"),
        pV(5, 2, 2, "cold"),
        elbow(5, 1, "S", "E"),
        pH(6, 1, 1, "cold"), // wait wall at (7,1)! Route through row 3 instead!
      ],
      {}
    );
    L.pop();
    add(28, 3, "Factory Plumbing", "Pressure Control", "Install a Pump, Meter, and Regulator to feed the three factory bays.", 12, 8,
      [
        src("underground_tank", 0, 6, ["E"], { label: "UG Tank", pressure: 85 }),
        app("factory_machine", 11, 1, ["W"], { label: "CNC Mill" }),
        app("production_unit", 11, 4, ["W"], { label: "Press" }),
        app("wash_station", 11, 6, ["W"], { label: "Wash Bay" }),
        ...walls([[3, 2], [3, 3], [3, 4], [7, 0], [7, 2], [7, 3]])
      ],
      [
        part("pump", 1, 6, false),
        pH(2, 6, 2, "cold"),
        part("meter", 4, 6, false),
        tee(5, 6, "S"),
        pH(6, 6, 5, "cold"),
        pV(5, 5, 1, "cold"),
        tee(5, 4, "W"),
        pH(6, 4, 2, "cold"),
        part("regulator", 8, 4, false),
        pH(9, 4, 2, "cold"),
        pV(5, 2, 2, "cold"),
        elbow(5, 1, "S", "E"),
        pH(6, 1, 5, "cold")
      ],
      {
        zones: [{ x: 0.4, y: 5.0, w: 4.5, h: 2.3, label: "PUMP HOUSE" }],
        tip: "Place Pump → Meter → Regulator along the main line for clean, balanced flow.",
        recommended: ["pump", "meter", "regulator", "t_joint", "straight_cold"]
      }
    );

    // Level 29: Connect factory wash stations (cold + hot + drain!)
    add(29, 3, "Factory Plumbing", "Wash Stations", "Wire cold wash, hot wash, and grey floor drain for the cleanroom bay.", 12, 8,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Cold" }),
        geyser(4, 1, "W", "E", true, { label: "Heater" }),
        src("drain_source", 0, 6, ["E"], { label: "Waste" }),
        app("wash_station", 11, 3, ["W"], { label: "Cold Wash" }),
        app("hot_factory_line", 11, 1, ["W"], { label: "Hot Wash" }),
        app("floor_drain", 11, 6, ["W"], { label: "Drainage" }),
        app("washbasin", 7, 5, ["N"], { label: "Hand Wash" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 1, "cold"),
        pV(2, 2, 1, "cold"),
        elbow(2, 3, "N", "E"),
        pH(3, 3, 4, "cold"),
        tee(7, 3, "N"),
        pV(7, 4, 1, "cold"),
        pH(8, 3, 3, "cold"),
        pH(5, 1, 6, "hot"),
        pH(1, 6, 5, "drain"),
        pH(6, 6, 5, "drain")
      ],
      {
        zones: [{ x: 0.3, y: 0.3, w: 11.4, h: 4.5, label: "WASH BAYS" }, { x: 0.3, y: 5.5, w: 11.4, h: 1.9, label: "DRAIN CHANNEL" }],
        tip: "Three separate networks: Red hot at top, Blue cold in middle, Grey drain at bottom.",
        recommended: ["straight_cold", "straight_hot", "straight_drain", "t_joint", "elbow_90"]
      }
    );

    // Level 30: Complete a factory water distribution network (finale!)
    add(30, 3, "Factory Plumbing", "Mega Factory", "Complete the entire factory: cooling, production, hot line, filter & drain.", 13, 9,
      [
        src("water_pump_source", 0, 1, ["E"], { label: "Main Pump" }),
        geyser(5, 1, "W", "E", true, { label: "Heater" }),
        src("drain_source", 0, 8, ["E"], { label: "Waste" }),
        app("hot_factory_line", 12, 1, ["W"], { label: "Steam" }),
        app("cooling_system", 12, 3, ["W"], { label: "Cooling" }),
        app("industrial_filter", 12, 5, ["W"], { label: "Pure Lab", requireFilter: true }),
        app("production_unit", 4, 6, ["N"], { label: "Prod. A" }),
        app("factory_machine", 7, 6, ["N"], { label: "Prod. B" }),
        app("floor_drain", 12, 8, ["W"], { label: "Sewer" })
      ],
      [
        pH(1, 1, 1, "cold"),
        tee(2, 1, "N"),
        pH(3, 1, 2, "cold"),
        pV(2, 2, 1, "cold"),
        elbow(2, 3, "N", "E"),
        part("meter", 3, 3, false),
        tee(4, 3, "N"),
        pV(4, 4, 2, "cold"),
        pH(5, 3, 2, "cold"),
        tee(7, 3, "N"),
        pV(7, 4, 2, "cold"),
        pH(8, 3, 1, "cold"),
        tee(9, 3, "N"),
        pH(10, 3, 2, "cold"),
        pV(9, 4, 1, "cold"),
        elbow(9, 5, "N", "E"),
        part("filter", 10, 5, false),
        pH(11, 5, 1, "cold"),
        pH(6, 1, 6, "hot"),
        pH(1, 8, 6, "drain"),
        pH(7, 8, 5, "drain")
      ],
      {
        zones: [{ x: 0.3, y: 2.2, w: 12.4, h: 4.9, label: "PRODUCTION FLOOR" }, { x: 0.3, y: 7.4, w: 12.4, h: 1.3, label: "DRAIN" }],
        tip: "Add a Water Meter on the cold trunk and a Water Filter exclusively before Pure Lab!",
        recommended: ["meter", "filter", "straight_cold", "straight_hot", "straight_drain", "t_joint"]
      }
    );

    // =========================================================================
    // ENVIRONMENT 4: FARM IRRIGATION (Levels 31–40)
    // =========================================================================

    // Level 31: Borewell to farm tank
    add(31, 4, "Farm Irrigation", "Borewell Fill", "Pump water from the borewell up into the elevated farm tank.", 10, 7,
      [
        src("borewell", 1, 5, ["E"], { label: "Borewell" }),
        app("farm_tank", 8, 1, ["W"], { label: "Farm Tank" }),
        ...walls([[4, 1], [4, 2], [4, 3], [4, 4]])
      ],
      [
        pH(2, 5, 1, "cold"),
        part("pump", 3, 5, false),
        pH(4, 5, 2, "cold"),
        elbow(6, 5, "W", "N"),
        pV(6, 2, 3, "cold"),
        elbow(6, 1, "S", "E"),
        pH(7, 1, 1, "cold")
      ],
      {
        zones: [{ x: 0.3, y: 3.8, w: 4.0, h: 2.7, label: "BOREWELL" }, { x: 6.4, y: 0.3, w: 3.2, h: 2.2, label: "STORAGE" }],
        tip: "Place a Water Pump along the bottom before rising up to the Farm Tank!",
        recommended: ["pump", "long_pipe", "straight_cold", "elbow_90"]
      }
    );

    // Level 32: Tank to irrigation pipe
    add(32, 4, "Farm Irrigation", "Main Canal", "Route irrigation water across the farm ridge to the main field.", 11, 7,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Farm Tank" }),
        app("crop_field", 10, 5, ["W"], { label: "Wheat Field" }),
        ...walls([[3, 0], [3, 1], [3, 2], [7, 4], [7, 5], [7, 6]])
      ],
      [...routePath([[0, 1], [1, 1], [1, 4], [5, 4], [5, 2], [9, 2], [9, 5], [10, 5]], "cold")],
      {
        zones: [{ x: 7.6, y: 3.6, w: 3.1, h: 2.8, label: "FIELD A" }],
        tip: "Use Long Pipes for the straight stretches and 90° Elbows around the embankments.",
        recommended: ["long_pipe", "straight_cold", "elbow_90"]
      }
    );

    // Level 33: Connect two crop fields
    add(33, 4, "Farm Irrigation", "Twin Fields", "Split the farm supply evenly between the North and South crop fields.", 11, 7,
      [
        src("borewell", 0, 3, ["E"], { label: "Well" }),
        app("crop_field", 10, 1, ["W"], { label: "North Crop" }),
        app("crop_field", 10, 5, ["W"], { label: "South Crop" }),
        ...walls([[6, 2], [6, 3], [6, 4]])
      ],
      [
        pH(1, 3, 2, "cold"),
        part("valve", 3, 3, false),
        tee(4, 3, "E"),
        pV(4, 2, 1, "cold"),
        elbow(4, 1, "S", "E"),
        pH(5, 1, 5, "cold"),
        pV(4, 4, 1, "cold"),
        elbow(4, 5, "N", "E"),
        pH(5, 5, 5, "cold")
      ],
      {
        zones: [{ x: 7.0, y: 0.3, w: 3.7, h: 2.3, label: "NORTH" }, { x: 7.0, y: 4.3, w: 3.7, h: 2.3, label: "SOUTH" }],
        tip: "Add a main Valve and a T-Joint to distribute water to both fields.",
        recommended: ["valve", "t_joint", "long_pipe", "elbow_90"]
      }
    );

    // Level 34: Add T-joints for multiple irrigation branches
    add(34, 4, "Farm Irrigation", "Branch Irrigation", "Use a chain of T-Joints to water all four orchard rows.", 12, 7,
      [
        src("overhead_tank", 0, 3, ["E"], { label: "Tank" }),
        app("crop_field", 3, 1, ["S"], { label: "Row 1" }),
        app("crop_field", 6, 1, ["S"], { label: "Row 2" }),
        app("crop_field", 9, 1, ["S"], { label: "Row 3" }),
        app("crop_field", 6, 5, ["N"], { label: "Row 4" })
      ],
      [
        pH(1, 3, 2, "cold"),
        tee(3, 3, "S"),
        pV(3, 2, 1, "cold"),
        pH(4, 3, 2, "cold"),
        splitter(6, 3),
        pV(6, 2, 1, "cold"),
        pV(6, 4, 1, "cold"),
        pH(7, 3, 2, "cold"),
        elbow(9, 3, "W", "N"),
        pV(9, 2, 1, "cold")
      ],
      {
        zones: [{ x: 2.0, y: 0.3, w: 8.3, h: 2.2, label: "ORCHARD ROWS" }],
        tip: "Mix T-Joints and a Splitter along the main irrigation header!",
        recommended: ["t_joint", "splitter", "straight_cold", "elbow_90"]
      }
    );

    // Level 35: Connect drip irrigation
    add(35, 4, "Farm Irrigation", "Drip Lines", "Feed pressurized low-flow water through a Regulator to three drip rows.", 12, 8,
      [
        src("underground_tank", 0, 4, ["E"], { label: "Cistern" }),
        app("drip_irrigation", 10, 1, ["W"], { label: "Drip 1" }),
        app("drip_irrigation", 10, 4, ["W"], { label: "Drip 2" }),
        app("drip_irrigation", 10, 6, ["W"], { label: "Drip 3" })
      ],
      [
        pH(1, 4, 2, "cold"),
        part("regulator", 3, 4, false),
        pH(4, 4, 2, "cold"),
        splitter(6, 4),
        pV(6, 2, 2, "cold"),
        elbow(6, 1, "S", "E"),
        pH(7, 1, 3, "cold"),
        pH(7, 4, 3, "cold"),
        pV(6, 5, 1, "cold"),
        elbow(6, 6, "N", "E"),
        pH(7, 6, 3, "cold")
      ],
      {
        zones: [{ x: 7.4, y: 0.4, w: 4.1, h: 7.0, label: "DRIP BEDS" }],
        tip: "Drip lines love gentle steady pressure — place a Regulator on the main pipe!",
        recommended: ["regulator", "splitter", "long_pipe", "elbow_90"]
      }
    );

    // Level 36: Supply water to greenhouse
    add(36, 4, "Farm Irrigation", "Greenhouse Mist", "Send filtered water to the greenhouse misting and drip zones.", 12, 8,
      [
        src("borewell", 0, 4, ["E"], { label: "Well" }),
        app("greenhouse", 10, 2, ["W"], { label: "Mist Zone", requireFilter: true }),
        app("drip_irrigation", 10, 6, ["W"], { label: "Seed Tray", requireFilter: true }),
        app("outdoor_tap", 4, 7, ["N"], { label: "Hose Tap" }),
        ...walls([[7, 3], [7, 4], [7, 5]])
      ],
      [
        pH(1, 4, 1, "cold"),
        part("filter", 2, 4, false),
        pH(3, 4, 1, "cold"),
        tee(4, 4, "N"),
        pV(4, 5, 2, "cold"),
        pH(5, 4, 1, "cold"),
        tee(6, 4, "E"),
        pV(6, 3, 1, "cold"),
        elbow(6, 2, "S", "E"),
        pH(7, 2, 3, "cold"),
        pV(6, 5, 1, "cold"),
        elbow(6, 6, "N", "E"),
        pH(7, 6, 3, "cold")
      ],
      {
        zones: [{ x: 8.2, y: 0.7, w: 3.4, h: 6.4, label: "GREENHOUSE" }],
        tip: "Keep the greenhouse nozzles clog-free by placing a Water Filter upstream!",
        recommended: ["filter", "t_joint", "straight_cold", "elbow_90"]
      }
    );

    // Level 37: Connect sprinkler systems
    add(37, 4, "Farm Irrigation", "Sprinkler Field", "Power four lawn sprinklers across the open meadow.", 12, 8,
      [
        src("water_pump_source", 0, 4, ["E"], { label: "Pump" }),
        app("sprinkler", 4, 1, ["S"], { label: "Sprk 1" }),
        app("sprinkler", 9, 1, ["S"], { label: "Sprk 2" }),
        app("sprinkler", 4, 6, ["N"], { label: "Sprk 3" }),
        app("sprinkler", 9, 6, ["N"], { label: "Sprk 4" })
      ],
      [
        pH(1, 4, 3, "cold"),
        splitter(4, 4),
        pV(4, 2, 2, "cold"),
        pV(4, 5, 1, "cold"),
        pH(5, 4, 4, "cold"),
        tee(9, 4, "E"),
        pV(9, 2, 2, "cold"),
        pV(9, 5, 1, "cold")
      ],
      {
        zones: [{ x: 2.2, y: 0.4, w: 8.8, h: 6.9, label: "MEADOW" }],
        tip: "A Splitter + T-Joint creates a crisp symmetrical sprinkler grid!",
        recommended: ["splitter", "t_joint", "long_pipe"]
      }
    );

    // Level 38: Multiple farm sections with independent valves
    add(38, 4, "Farm Irrigation", "Valved Zones", "Open all field zone valves and route water to every section.", 12, 8,
      [
        src("overhead_tank", 0, 3, ["E"], { label: "Tank" }),
        part("valve", 4, 1, false, { fixed: true, open: false }),
        part("valve", 4, 3, false, { fixed: true, open: false }),
        part("valve", 4, 5, false, { fixed: true, open: false }),
        app("crop_field", 10, 1, ["W"], { label: "Section A" }),
        app("greenhouse", 10, 3, ["W"], { label: "Section B" }),
        app("sprinkler", 10, 5, ["W"], { label: "Section C" }),
        app("drip_irrigation", 2, 7, ["N"], { label: "Nursery" })
      ],
      [
        pH(1, 3, 1, "cold"),
        splitter(2, 3),
        pV(2, 4, 3, "cold"),
        pV(2, 2, 1, "cold"),
        elbow(2, 1, "S", "E"),
        pH(3, 1, 1, "cold"),
        part("valve", 4, 1, false, { open: true }),
        pH(5, 1, 5, "cold"),
        pH(3, 3, 1, "cold"),
        part("valve", 4, 3, false, { open: true }),
        pH(5, 3, 5, "cold"),
        // Re-check branch to (4,5): col 2 goes down to Nursery (2,7), so tee at (2,5)!
      ],
      {}
    );
    L.pop();
    add(38, 4, "Farm Irrigation", "Valved Zones", "Open all three zone valves and supply every farm section.", 12, 8,
      [
        src("overhead_tank", 0, 3, ["E"], { label: "Tank" }),
        part("valve", 4, 1, false, { fixed: true, open: false }),
        part("valve", 4, 3, false, { fixed: true, open: false }),
        part("valve", 4, 5, false, { fixed: true, open: false }),
        app("crop_field", 10, 1, ["W"], { label: "Section A" }),
        app("greenhouse", 10, 3, ["W"], { label: "Section B" }),
        app("sprinkler", 10, 5, ["W"], { label: "Section C" }),
        app("drip_irrigation", 2, 7, ["N"], { label: "Nursery" })
      ],
      [
        pH(1, 3, 1, "cold"),
        splitter(2, 3),
        pV(2, 2, 1, "cold"),
        elbow(2, 1, "S", "E"),
        pH(3, 1, 1, "cold"),
        part("valve", 4, 1, false, { open: true }),
        pH(5, 1, 5, "cold"),
        pH(3, 3, 1, "cold"),
        part("valve", 4, 3, false, { open: true }),
        pH(5, 3, 5, "cold"),
        pV(2, 4, 1, "cold"),
        tee(2, 5, "W"),
        pV(2, 6, 1, "cold"),
        pH(3, 5, 1, "cold"),
        part("valve", 4, 5, false, { open: true }),
        pH(5, 5, 5, "cold")
      ],
      {
        zones: [{ x: 3.3, y: 0.4, w: 2.0, h: 5.9, label: "VALVE BANK" }],
        tip: "Don't forget to tap each red CLOSED valve to OPEN it before starting flow!",
        recommended: ["splitter", "t_joint", "long_pipe", "valve"]
      }
    );

    // Level 39: Connect farm tank, irrigation, and livestock water supply
    add(39, 4, "Farm Irrigation", "Farm & Livestock", "Fill the farm tank and water both crops and the livestock trough.", 12, 8,
      [
        src("borewell", 0, 2, ["E"], { label: "Borewell" }),
        app("farm_tank", 6, 0, ["S"], { label: "Reserve" }),
        app("crop_field", 11, 2, ["W"], { label: "Crops" }),
        app("sprinkler", 11, 5, ["W"], { label: "Pasture" }),
        app("water_trough", 3, 6, ["N"], { label: "Trough" }),
        app("drip_irrigation", 7, 7, ["N"], { label: "Orchard" })
      ],
      [
        pH(1, 2, 1, "cold"),
        part("pump", 2, 2, false),
        tee(3, 2, "N"),
        pV(3, 3, 3, "cold"),
        pH(4, 2, 2, "cold"),
        tee(6, 2, "S"),
        pV(6, 1, 1, "cold"),
        pH(7, 2, 4, "cold"),
        // Branch down to Pasture (11,5) & Orchard (7,7) cleanly:
        // Replace (6,2) -> splitter(6,2)? Wait: (7,2) can be tee! Let's replace cleanly:
      ],
      {}
    );
    L.pop();
    add(39, 4, "Farm Irrigation", "Farm & Livestock", "Connect borewell to farm tank, irrigation lines, and livestock trough.", 12, 8,
      [
        src("borewell", 0, 2, ["E"], { label: "Borewell" }),
        app("farm_tank", 6, 0, ["S"], { label: "Reserve" }),
        app("crop_field", 11, 2, ["W"], { label: "Crops" }),
        app("sprinkler", 11, 5, ["W"], { label: "Pasture" }),
        app("water_trough", 3, 6, ["N"], { label: "Trough" }),
        app("drip_irrigation", 7, 7, ["N"], { label: "Orchard" })
      ],
      [
        pH(1, 2, 1, "cold"),
        part("pump", 2, 2, false),
        tee(3, 2, "N"),
        pV(3, 3, 3, "cold"),
        pH(4, 2, 2, "cold"),
        splitter(6, 2),
        pV(6, 1, 1, "cold"),
        pH(7, 2, 4, "cold"),
        pV(6, 3, 2, "cold"),
        elbow(6, 5, "N", "E"),
        tee(7, 5, "N"),
        pV(7, 6, 1, "cold"),
        pH(8, 5, 3, "cold")
      ],
      {
        zones: [{ x: 1.5, y: 4.5, w: 3.3, h: 2.8, label: "LIVESTOCK" }, { x: 8.1, y: 0.6, w: 3.6, h: 6.2, label: "FIELDS" }],
        tip: "A central Splitter handles Reserve, Crops, Pasture, and Orchard effortlessly.",
        recommended: ["splitter", "pump", "t_joint", "long_pipe"]
      }
    );

    // Level 40: Complete a full farm irrigation network
    add(40, 4, "Farm Irrigation", "Grand Farm Network", "Power the entire farm: tank, greenhouse, drip, sprinklers, crops & trough.", 13, 9,
      [
        src("borewell", 0, 4, ["E"], { label: "Borewell" }),
        app("farm_tank", 5, 0, ["S"], { label: "Farm Tank" }),
        app("greenhouse", 12, 1, ["W"], { label: "Greenhouse", requireFilter: true }),
        app("sprinkler", 12, 4, ["W"], { label: "Sprinkler" }),
        app("crop_field", 12, 7, ["W"], { label: "Crop Field" }),
        app("drip_irrigation", 5, 8, ["N"], { label: "Drip Row" }),
        app("water_trough", 8, 8, ["N"], { label: "Trough" })
      ],
      [
        part("pump", 1, 4, false),
        part("meter", 2, 4, false),
        pH(3, 4, 2, "cold"),
        splitter(5, 4),
        pV(5, 1, 3, "cold"),
        pV(5, 5, 3, "cold"),
        pH(6, 4, 2, "cold"),
        splitter(8, 4),
        pV(8, 5, 3, "cold"),
        pH(9, 4, 3, "cold"),
        pV(8, 2, 2, "cold"),
        elbow(8, 1, "S", "E"),
        part("filter", 9, 1, false),
        pH(10, 1, 2, "cold"),
        // Re-check Crop Field (12,7): connect from (8,6) tee right to (11,6)->(11,7)->(12,7)!
      ],
      {}
    );
    L.pop();
    add(40, 4, "Farm Irrigation", "Grand Farm Network", "Power the entire farm: tank, greenhouse, drip, sprinklers, crops & trough.", 13, 9,
      [
        src("borewell", 0, 4, ["E"], { label: "Borewell" }),
        app("farm_tank", 5, 0, ["S"], { label: "Farm Tank" }),
        app("greenhouse", 12, 1, ["W"], { label: "Greenhouse", requireFilter: true }),
        app("sprinkler", 12, 4, ["W"], { label: "Sprinkler" }),
        app("crop_field", 12, 7, ["W"], { label: "Crop Field" }),
        app("drip_irrigation", 5, 8, ["N"], { label: "Drip Row" }),
        app("water_trough", 8, 8, ["N"], { label: "Trough" })
      ],
      [
        part("pump", 1, 4, false),
        part("meter", 2, 4, false),
        pH(3, 4, 2, "cold"),
        splitter(5, 4),
        pV(5, 1, 3, "cold"),
        pV(5, 5, 3, "cold"),
        pH(6, 4, 2, "cold"),
        splitter(8, 4),
        pV(8, 2, 2, "cold"),
        elbow(8, 1, "S", "E"),
        part("filter", 9, 1, false),
        pH(10, 1, 2, "cold"),
        pH(9, 4, 3, "cold"),
        pV(8, 5, 1, "cold"),
        tee(8, 6, "W"),
        pV(8, 7, 1, "cold"),
        pH(9, 6, 1, "cold"),
        elbow(10, 6, "W", "S"),
        elbow(10, 7, "N", "E"),
        pH(11, 7, 1, "cold")
      ],
      {
        zones: [{ x: 8.6, y: 0.3, w: 4.1, h: 2.3, label: "GREENHOUSE" }, { x: 8.6, y: 5.5, w: 4.1, h: 3.1, label: "CROPS" }],
        tip: "Pump & Meter at the borewell, Filter specifically before the Greenhouse!",
        recommended: ["pump", "meter", "filter", "splitter", "t_joint", "long_pipe"]
      }
    );

    // =========================================================================
    // ENVIRONMENT 5: ANIMAL FARM & ADVANCED SYSTEMS (Levels 41–50)
    // =========================================================================

    // Level 41: Connect water tank to cattle drinking station
    add(41, 5, "Animal Farm & Pro", "Cattle Station", "Route fresh water around the hay barn to the cattle drinking station.", 11, 7,
      [
        src("overhead_tank", 0, 1, ["E"], { label: "Farm Tank" }),
        app("cattle_station", 10, 5, ["W"], { label: "Cattle" }),
        ...walls([[4, 0], [4, 1], [4, 2], [4, 3], [7, 3], [7, 4], [7, 5], [7, 6]])
      ],
      [...routePath([[0, 1], [2, 1], [2, 5], [5, 5], [5, 2], [9, 2], [9, 5], [10, 5]], "cold")],
      {
        zones: [{ x: 8.0, y: 3.8, w: 2.8, h: 2.7, label: "CATTLE PEN" }],
        tip: "Wind the fresh water pipe through the clear pasture lanes.",
        recommended: ["long_pipe", "straight_cold", "elbow_90"]
      }
    );

    // Level 42: Supply water to poultry drinkers
    add(42, 5, "Animal Farm & Pro", "Poultry Coops", "Supply filtered drinking water to all three poultry drinker lines.", 12, 7,
      [
        src("overhead_tank", 0, 3, ["E"], { label: "Tank" }),
        app("poultry_drinker", 6, 1, ["S"], { label: "Coop 1", requireFilter: true }),
        app("poultry_drinker", 9, 1, ["S"], { label: "Coop 2", requireFilter: true }),
        app("poultry_drinker", 9, 5, ["N"], { label: "Coop 3", requireFilter: true })
      ],
      [
        pH(1, 3, 2, "cold"),
        part("filter", 3, 3, false),
        pH(4, 3, 2, "cold"),
        tee(6, 3, "S"),
        pV(6, 2, 1, "cold"),
        pH(7, 3, 2, "cold"),
        tee(9, 3, "E"),
        pV(9, 2, 1, "cold"),
        pV(9, 4, 1, "cold")
      ],
      {
        zones: [{ x: 5.0, y: 0.3, w: 6.0, h: 5.9, label: "POULTRY HOUSE" }],
        tip: "Poultry needs clean water — place one Filter on the main pipe feeding all 3 coops!",
        recommended: ["filter", "t_joint", "straight_cold"]
      }
    );

    // Level 43: Connect multiple animal water troughs
    add(43, 5, "Animal Farm & Pro", "Pasture Troughs", "Fill all four animal troughs using a central manifold network.", 12, 8,
      [
        src("borewell", 0, 4, ["E"], { label: "Well" }),
        app("water_trough", 4, 1, ["S"], { label: "Trough 1" }),
        app("water_trough", 8, 1, ["S"], { label: "Trough 2" }),
        app("water_trough", 4, 6, ["N"], { label: "Trough 3" }),
        app("water_trough", 10, 6, ["N"], { label: "Trough 4" })
      ],
      [
        part("pump", 1, 4, false),
        pH(2, 4, 2, "cold"),
        splitter(4, 4),
        pV(4, 2, 2, "cold"),
        pV(4, 5, 1, "cold"),
        pH(5, 4, 3, "cold"),
        tee(8, 4, "S"),
        pV(8, 2, 2, "cold"),
        pH(9, 4, 1, "cold"),
        elbow(10, 4, "W", "S"),
        pV(10, 5, 1, "cold")
      ],
      {
        zones: [{ x: 2.5, y: 0.3, w: 8.8, h: 7.0, label: "GRAZING FIELD" }],
        tip: "Combine a Splitter, T-Joint, and Elbow along the center lane.",
        recommended: ["pump", "splitter", "t_joint", "elbow_90", "long_pipe"]
      }
    );

    // Level 44: Connect dairy farm cleaning stations (Cold + Hot wash + Drain!)
    add(44, 5, "Animal Farm & Pro", "Dairy Hygiene", "Supply cold & hot wash stations plus grey floor drainage in the dairy.", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Tank" }),
        geyser(4, 2, "W", "E", true, { label: "Boiler" }),
        src("drain_source", 0, 6, ["E"], { label: "Waste" }),
        app("dairy_hot_wash", 11, 2, ["W"], { label: "Hot Sanitize" }),
        app("cleaning_station", 11, 4, ["W"], { label: "Cold Wash" }),
        app("cattle_station", 2, 4, ["N"], { label: "Cattle" }),
        app("floor_drain", 11, 6, ["W"], { label: "Drain" })
      ],
      [
        pH(1, 2, 1, "cold"),
        tee(2, 2, "N"),
        pV(2, 3, 1, "cold"),
        pH(3, 2, 1, "cold"),
        // Wait: need cold line to reach (11,4)! Route from (2,3) -> tee -> east across row 3 -> (10,3) -> (10,4) -> (11,4)!
      ],
      {}
    );
    L.pop();
    add(44, 5, "Animal Farm & Pro", "Dairy Hygiene", "Connect cattle drinking, cold wash, hot sanitizer, and floor drainage.", 12, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Tank" }),
        geyser(4, 2, "W", "E", true, { label: "Boiler" }),
        src("drain_source", 0, 6, ["E"], { label: "Waste" }),
        app("dairy_hot_wash", 11, 2, ["W"], { label: "Hot Sanitize" }),
        app("cleaning_station", 11, 4, ["W"], { label: "Cold Wash" }),
        app("cattle_station", 2, 5, ["N"], { label: "Cattle" }),
        app("floor_drain", 11, 6, ["W"], { label: "Drain" })
      ],
      [
        pH(1, 2, 1, "cold"),
        tee(2, 2, "N"),
        pH(3, 2, 1, "cold"),
        pV(2, 3, 1, "cold"),
        tee(2, 4, "W"),
        pH(3, 4, 5, "cold"),
        pH(8, 4, 3, "cold"),
        pH(5, 2, 6, "hot"),
        pH(1, 6, 5, "drain"),
        pH(6, 6, 5, "drain")
      ],
      {
        zones: [{ x: 0.3, y: 0.6, w: 11.4, h: 2.3, label: "HOT WASH" }, { x: 0.3, y: 3.3, w: 11.4, h: 2.4, label: "COLD" }, { x: 0.3, y: 5.8, w: 11.4, h: 1.5, label: "DRAIN" }],
        tip: "Three parallel color-coded headers keep the dairy spotless and safe!",
        recommended: ["straight_cold", "straight_hot", "straight_drain", "t_joint"]
      }
    );

    // Level 45: Supply water to multiple animal sheds
    add(45, 5, "Animal Farm & Pro", "Five Animal Sheds", "Feed water cleanly to five separate animal sheds across the ranch.", 13, 8,
      [
        src("overhead_tank", 0, 4, ["E"], { label: "Tower" }),
        app("animal_shed", 4, 1, ["S"], { label: "Shed A" }),
        app("animal_shed", 7, 1, ["S"], { label: "Shed B" }),
        app("animal_shed", 10, 1, ["S"], { label: "Shed C" }),
        app("animal_shed", 4, 6, ["N"], { label: "Shed D" }),
        app("animal_shed", 10, 6, ["N"], { label: "Shed E" })
      ],
      [
        pH(1, 4, 3, "cold"),
        splitter(4, 4),
        pV(4, 2, 2, "cold"),
        pV(4, 5, 1, "cold"),
        pH(5, 4, 2, "cold"),
        tee(7, 4, "S"),
        pV(7, 2, 2, "cold"),
        pH(8, 4, 2, "cold"),
        tee(10, 4, "E"),
        pV(10, 2, 2, "cold"),
        pV(10, 5, 1, "cold")
      ],
      {
        zones: [{ x: 2.5, y: 0.3, w: 9.0, h: 2.0, label: "NORTH SHEDS" }, { x: 2.5, y: 5.5, w: 9.0, h: 2.0, label: "SOUTH SHEDS" }],
        tip: "One straight main spine down row 4 feeds every shed via Splitters & T-Joints.",
        recommended: ["splitter", "t_joint", "long_pipe"]
      }
    );

    // Level 46: Separate drinking water and cleaning water lines (Crossover!)
    add(46, 5, "Animal Farm & Pro", "Drink vs. Clean", "Keep filtered drinking water strictly separated from grey cleaning runoff!", 13, 8,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Clean Tank" }),
        src("drain_source", 0, 5, ["E"], { label: "Wash Drain" }),
        app("cattle_station", 12, 2, ["W"], { label: "Cattle Drink", requireFilter: true }),
        app("poultry_drinker", 6, 7, ["N"], { label: "Poultry", requireFilter: true }),
        app("floor_drain", 12, 5, ["W"], { label: "Lagoon" })
      ],
      [
        part("filter", 1, 2, false),
        pH(2, 2, 4, "cold"),
        tee(6, 2, "N"),
        pH(7, 2, 5, "cold"),
        pV(6, 3, 2, "cold"),
        cross(6, 5, true), // N-S cold filtered, E-W drain!
        pV(6, 6, 1, "cold"),
        pH(1, 5, 5, "drain"),
        pH(7, 5, 5, "drain")
      ],
      {
        zones: [{ x: 0.3, y: 0.6, w: 12.2, h: 2.5, label: "FILTERED DRINK" }, { x: 0.3, y: 4.1, w: 12.2, h: 2.0, label: "CLEANING DRAIN" }],
        tip: "NEVER mix grey drain water into drinking pipes — use a Cross Joint in Bridge Mode at (6,5)!",
        recommended: ["filter", "cross_joint", "straight_cold", "straight_drain", "t_joint"]
      }
    );

    // Level 47: Connect animal farm with overhead tank and pump
    add(47, 5, "Animal Farm & Pro", "Tank & Booster", "Boost underground borewell pressure with a Pump into the tower & sheds.", 13, 8,
      [
        src("borewell", 0, 6, ["E"], { label: "Borewell" }),
        src("overhead_tank", 0, 1, ["E"], { label: "Tower Tank" }),
        app("cattle_station", 12, 1, ["W"], { label: "Cattle" }),
        app("poultry_drinker", 12, 3, ["W"], { label: "Poultry" }),
        app("cleaning_station", 12, 6, ["W"], { label: "Wash Bay" }),
        app("water_trough", 6, 0, ["S"], { label: "Trough" })
      ],
      [
        pH(1, 6, 1, "cold"),
        part("pump", 2, 6, false),
        pH(3, 6, 3, "cold"),
        tee(6, 6, "S"),
        pH(7, 6, 5, "cold"),
        pV(6, 4, 2, "cold"),
        tee(6, 3, "W"),
        pH(7, 3, 5, "cold"),
        pV(6, 2, 1, "cold"),
        splitter(6, 1),
        pH(1, 1, 5, "cold"),
        pH(7, 1, 5, "cold")
      ],
      {
        zones: [{ x: 4.8, y: 0.3, w: 2.6, h: 6.7, label: "RISER" }],
        tip: "Connect the pumped borewell and overhead tower together along column 6.",
        recommended: ["pump", "splitter", "t_joint", "long_pipe"]
      }
    );

    // Level 48: Connect farm, animal sheds, and cleaning stations
    add(48, 5, "Animal Farm & Pro", "Integrated Ranch", "Wire crops, animal sheds, cattle drinks, and hot dairy cleaning.", 13, 9,
      [
        src("borewell", 0, 3, ["E"], { label: "Borewell" }),
        geyser(4, 1, "W", "E", true, { label: "Heater" }),
        app("dairy_hot_wash", 12, 1, ["W"], { label: "Hot Dairy" }),
        app("crop_field", 12, 3, ["W"], { label: "Crops" }),
        app("animal_shed", 12, 5, ["W"], { label: "Shed A" }),
        app("cattle_station", 12, 7, ["W"], { label: "Cattle" }),
        app("cleaning_station", 6, 8, ["N"], { label: "Wash Stn" })
      ],
      [
        part("pump", 1, 3, false),
        tee(2, 3, "W"),
        pV(2, 2, 1, "cold"),
        elbow(2, 1, "S", "E"),
        pH(3, 1, 1, "cold"),
        pH(5, 1, 7, "hot"),
        pH(3, 3, 3, "cold"),
        tee(6, 3, "W"),
        pH(7, 3, 5, "cold"),
        // Re-check tee(2,3): comes from W(1,3), goes N(2,2) & E(3,3) -> missing S!
      ],
      {}
    );
    L.pop();
    add(48, 5, "Animal Farm & Pro", "Integrated Ranch", "Wire crops, animal sheds, cattle drinks, and hot dairy cleaning.", 13, 9,
      [
        src("borewell", 0, 3, ["E"], { label: "Borewell" }),
        geyser(4, 1, "W", "E", true, { label: "Heater" }),
        app("dairy_hot_wash", 12, 1, ["W"], { label: "Hot Dairy" }),
        app("crop_field", 12, 3, ["W"], { label: "Crops" }),
        app("animal_shed", 12, 5, ["W"], { label: "Shed A" }),
        app("cattle_station", 12, 7, ["W"], { label: "Cattle" }),
        app("cleaning_station", 6, 8, ["N"], { label: "Wash Stn" })
      ],
      [
        part("pump", 1, 3, false),
        tee(2, 3, "S"),
        pV(2, 2, 1, "cold"),
        elbow(2, 1, "S", "E"),
        pH(3, 1, 1, "cold"),
        pH(5, 1, 7, "hot"),
        pH(3, 3, 3, "cold"),
        tee(6, 3, "N"),
        pH(7, 3, 5, "cold"),
        pV(6, 4, 1, "cold"),
        tee(6, 5, "W"),
        pH(7, 5, 5, "cold"),
        pV(6, 6, 1, "cold"),
        tee(6, 7, "W"),
        pV(6, 8, 0, "cold")
      ],
      {}
    );
    L.pop();
    add(48, 5, "Animal Farm & Pro", "Integrated Ranch", "Wire crops, animal sheds, cattle drinks, and hot dairy cleaning.", 13, 9,
      [
        src("borewell", 0, 3, ["E"], { label: "Borewell" }),
        geyser(4, 1, "W", "E", true, { label: "Heater" }),
        app("dairy_hot_wash", 12, 1, ["W"], { label: "Hot Dairy" }),
        app("crop_field", 12, 3, ["W"], { label: "Crops" }),
        app("animal_shed", 12, 5, ["W"], { label: "Shed A" }),
        app("cattle_station", 12, 7, ["W"], { label: "Cattle" }),
        app("cleaning_station", 6, 8, ["N"], { label: "Wash Stn" })
      ],
      [
        part("pump", 1, 3, false),
        tee(2, 3, "S"),
        pV(2, 2, 1, "cold"),
        elbow(2, 1, "S", "E"),
        pH(3, 1, 1, "cold"),
        pH(5, 1, 7, "hot"),
        pH(3, 3, 3, "cold"),
        tee(6, 3, "N"),
        pH(7, 3, 5, "cold"),
        pV(6, 4, 1, "cold"),
        tee(6, 5, "W"),
        pH(7, 5, 5, "cold"),
        pV(6, 6, 1, "cold"),
        tee(6, 7, "W"),
        pH(7, 7, 5, "cold")
      ],
      {
        zones: [{ x: 8.6, y: 0.3, w: 4.1, h: 8.0, label: "RANCH ZONES" }],
        tip: "Branch straight off column 6 down to Crops, Shed A, Cattle, and the Wash Station!",
        recommended: ["pump", "t_joint", "straight_cold", "straight_hot", "long_pipe"]
      }
    );

    // Level 49: Large farm with multiple independent water networks
    add(49, 5, "Animal Farm & Pro", "Three Networks", "Maintain independent Cold, Hot, and Drain networks across the big farm.", 14, 9,
      [
        src("overhead_tank", 0, 2, ["E"], { label: "Cold Tank" }),
        src("hot_supply", 0, 5, ["E"], { label: "Hot Boiler" }),
        src("drain_source", 0, 8, ["E"], { label: "Farm Drain" }),
        app("cattle_station", 13, 2, ["W"], { label: "Cattle", requireFilter: true }),
        app("poultry_drinker", 5, 0, ["S"], { label: "Poultry", requireFilter: true }),
        app("dairy_hot_wash", 13, 5, ["W"], { label: "Dairy Hot" }),
        app("hot_factory_line", 10, 3, ["S"], { label: "Sterilizer" }),
        app("floor_drain", 13, 8, ["W"], { label: "Lagoon" })
      ],
      [
        part("filter", 1, 2, false),
        pH(2, 2, 3, "cold"),
        tee(5, 2, "S"),
        pV(5, 1, 1, "cold"),
        pH(6, 2, 7, "cold"),
        pH(1, 5, 6, "hot"),
        part("regulator", 7, 5, false),
        pH(8, 5, 2, "hot"),
        tee(10, 5, "S"),
        pV(10, 4, 1, "hot"),
        pH(11, 5, 2, "hot"),
        pH(1, 8, 6, "drain"),
        pH(7, 8, 6, "drain")
      ],
      {
        zones: [
          { x: 0.3, y: 0.3, w: 13.4, h: 2.5, label: "DRINKING (BLUE)" },
          { x: 0.3, y: 3.1, w: 13.4, h: 3.1, label: "HOT WASH (RED)" },
          { x: 0.3, y: 6.9, w: 13.4, h: 1.8, label: "DRAIN (GREY)" }
        ],
        tip: "Keep all 3 colors separate — add a Filter for drinking and a Regulator on the hot line!",
        recommended: ["filter", "regulator", "straight_cold", "straight_hot", "straight_drain", "t_joint"]
      }
    );

    // Level 50: FINAL CHALLENGE — Combined Home, Factory & Farm distribution system!
    add(50, 5, "Animal Farm & Pro", "Master Plumber", "Connect Home, Factory, and Farm — cold, hot, filtered, pumped & drained!", 14, 10,
      [
        src("water_pump_source", 0, 2, ["E"], { label: "City Main" }),
        geyser(4, 0, "S", "E", true, { label: "Main Heater" }),
        src("drain_source", 0, 9, ["E"], { label: "Master Waste" }),
        // Home
        app("shower", 13, 0, ["W"], { label: "Home Shower" }),
        app("water_filter_dest", 13, 2, ["W"], { label: "Home Drink", requireFilter: true }),
        // Factory
        app("production_unit", 13, 4, ["W"], { label: "Factory" }),
        app("hot_factory_line", 9, 6, ["N"], { label: "Steam Line" }),
        // Farm & Animal
        app("greenhouse", 13, 6, ["W"], { label: "Greenhouse", requireFilter: true }),
        app("cattle_station", 13, 8, ["W"], { label: "Cattle" }),
        app("floor_drain", 13, 9, ["W"], { label: "Sewer" })
      ],
      [
        // Cold main from (0,2) right:
        part("meter", 1, 2, false),
        pH(2, 2, 2, "cold"),
        splitter(4, 2),
        // Up to geyser (4,0) cold inlet S
        pV(4, 1, 1, "cold"),
        // Hot from geyser E (5,0) across row 0 to Home Shower (13,0), tee at (9,0) down to (9,6) Steam Line (using bridge at 9,2 & 9,4!)
        pH(5, 0, 4, "hot"),
        tee(9, 0, "N"),
        pH(10, 0, 3, "hot"),
        pV(9, 1, 1, "hot"),
        cross(9, 2, true), // N-S hot, E-W cold filtered!
        pV(9, 3, 1, "hot"),
        cross(9, 4, true), // N-S hot, E-W cold factory!
        pV(9, 5, 1, "hot"),
        // Cold filtered east from (4,2) to Home Drink (13,2)
        part("filter", 5, 2, false),
        pH(6, 2, 3, "cold"),
        pH(10, 2, 3, "cold"),
        // Cold down col 4 to Factory row 4, Greenhouse row 6, Cattle row 8!
        pV(4, 3, 1, "cold"),
        tee(4, 4, "W"),
        part("regulator", 5, 4, false),
        pH(6, 4, 3, "cold"),
        pH(10, 4, 3, "cold"),
        pV(4, 5, 1, "cold"),
        tee(4, 6, "W"),
        part("filter", 5, 6, false),
        pH(6, 6, 2, "cold"), // stops before (9,6) steam line! Oops route greenhouse on row 7!
      ],
      {}
    );
    L.pop();
    add(50, 5, "Animal Farm & Pro", "Master Plumber", "Connect Home, Factory, and Farm — cold, hot, filtered, pumped & drained!", 14, 10,
      [
        src("water_pump_source", 0, 2, ["E"], { label: "City Main" }),
        geyser(4, 0, "S", "E", true, { label: "Main Heater" }),
        src("drain_source", 0, 9, ["E"], { label: "Master Waste" }),
        // Home
        app("shower", 13, 0, ["W"], { label: "Home Shower" }),
        app("water_filter_dest", 13, 2, ["W"], { label: "Home Drink", requireFilter: true }),
        // Factory
        app("production_unit", 13, 4, ["W"], { label: "Factory" }),
        app("hot_factory_line", 9, 5, ["N"], { label: "Steam Line" }),
        // Farm & Animal
        app("greenhouse", 13, 6, ["W"], { label: "Greenhouse", requireFilter: true }),
        app("cattle_station", 13, 8, ["W"], { label: "Cattle" }),
        app("floor_drain", 13, 9, ["W"], { label: "Sewer" })
      ],
      [
        // Cold main from (0,2) right:
        part("meter", 1, 2, false),
        pH(2, 2, 2, "cold"),
        splitter(4, 2),
        // Up to geyser (4,0) cold inlet S
        pV(4, 1, 1, "cold"),
        // Hot from geyser E (5,0) across row 0 to Home Shower (13,0), tee at (9,0) down to (9,5) Steam Line
        pH(5, 0, 4, "hot"),
        tee(9, 0, "N"),
        pH(10, 0, 3, "hot"),
        pV(9, 1, 1, "hot"),
        cross(9, 2, true), // N-S hot, E-W cold filtered!
        pV(9, 3, 1, "hot"),
        cross(9, 4, true), // N-S hot, E-W cold factory!
        // Cold filtered east from (4,2) to Home Drink (13,2)
        part("filter", 5, 2, false),
        pH(6, 2, 3, "cold"),
        pH(10, 2, 3, "cold"),
        // Cold down col 4 to Factory row 4, Greenhouse row 6, Cattle row 8
        pV(4, 3, 1, "cold"),
        tee(4, 4, "W"),
        part("regulator", 5, 4, false),
        pH(6, 4, 3, "cold"),
        pH(10, 4, 3, "cold"),
        pV(4, 5, 1, "cold"),
        tee(4, 6, "W"),
        part("filter", 5, 6, false),
        pH(6, 6, 6, "cold"),
        pH(12, 6, 1, "cold"),
        pV(4, 7, 1, "cold"),
        elbow(4, 8, "N", "E"),
        part("pump", 5, 8, false),
        pH(6, 8, 6, "cold"),
        pH(12, 8, 1, "cold"),
        // Master drain row 9
        pH(1, 9, 6, "drain"),
        pH(7, 9, 6, "drain")
      ],
      {
        zones: [
          { x: 10.6, y: 0.0, w: 3.1, h: 2.8, label: "HOME" },
          { x: 8.2, y: 3.1, w: 5.5, h: 2.5, label: "FACTORY" },
          { x: 10.6, y: 5.7, w: 3.1, h: 2.9, label: "FARM" }
        ],
        tip: "The grand finale! Use Bridge Mode Cross Joints at (9,2) and (9,4) so hot steam crosses cleanly.",
        recommended: ["cross_joint", "splitter", "filter", "pump", "regulator", "meter"]
      }
    );

    return L;
  }

  const LEVELS = buildLevels();

  function getLevel(num) {
    const idx = Math.floor(Number(num)) - 1;
    if (idx < 0 || idx >= LEVELS.length) return LEVELS[0];
    return LEVELS[idx];
  }

  function getLevelsByEnv(envId) {
    return LEVELS.filter((l) => l.environment === envId);
  }

  return {
    TOTAL_LEVELS: LEVELS.length,
    LEVELS,
    getLevel,
    getLevelsByEnv
  };
});
