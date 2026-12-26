/* ============================================================================
   Connect Pipe — Plumbing Graph & Water Flow Simulation Engine
   Pure, headless module (zero DOM dependencies).
   Works in both Browser (window.ConnectPipeNetwork) and Node.js (module.exports).
   ============================================================================ */
(function (root, factory) {
  const Catalog =
    typeof module !== "undefined" && module.exports
      ? require("./catalog.js")
      : root && root.ConnectPipeCatalog;
  const api = factory(Catalog);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ConnectPipeNetwork = api;
  }
})(typeof window !== "undefined" ? window : null, function (C) {
  "use strict";

  const { DIRS, DIR_DELTA, OPPOSITE, rotateDir, rotatePorts, PLACEABLE_MAP, SOURCES, APPLIANCES } = C;

  function cellKey(x, y) {
    return x + "," + y;
  }

  function cloneComponent(comp) {
    const out = Object.assign({}, comp);
    if (Array.isArray(comp.ports)) out.ports = comp.ports.slice();
    return out;
  }

  function isPipeComponent(comp) {
    if (!comp) return false;
    const def = PLACEABLE_MAP[comp.type];
    return Boolean(def && def.kind === "pipe");
  }

  function isGeyserComponent(comp) {
    return Boolean(comp && (comp.role === "geyser" || comp.type === "geyser"));
  }

  function isValveComponent(comp) {
    return Boolean(comp && (comp.type === "valve" || comp.type === "stopcock"));
  }

  /**
   * Returns all grid cells occupied by a component.
   */
  function getOccupiedCells(comp) {
    const cells = [];
    if (isPipeComponent(comp)) {
      const len = Math.max(1, Math.min(8, Math.floor(comp.length || 1)));
      const rot = ((Math.round(comp.rotation || 0) % 4) + 4) % 4;
      const vertical = rot % 2 === 1;
      for (let i = 0; i < len; i++) {
        cells.push({
          x: comp.x + (vertical ? 0 : i),
          y: comp.y + (vertical ? i : 0),
          index: i,
          length: len,
          vertical
        });
      }
      return cells;
    }
    cells.push({ x: comp.x, y: comp.y, index: 0, length: 1, vertical: false });
    return cells;
  }

  /**
   * Returns the external ports of a component at a specific occupied cell.
   * Each port entry is: { dir, channel, acceptsType, emitsType, role }
   * - channel: "main" (default) or "ns" / "ew" (for cross_joint in bridgeMode) or "cold" / "hot" (for geyser)
   */
  function getCellPorts(comp, cellInfo) {
    const rot = ((Math.round(comp.rotation || 0) % 4) + 4) % 4;
    const role = comp.role || "part";

    // Fixed Source
    if (role === "source") {
      const srcDef = SOURCES[comp.type] || { waterType: comp.waterType || "cold" };
      const wt = comp.waterType || srcDef.waterType || "cold";
      const basePorts = Array.isArray(comp.ports) ? comp.ports : ["E"];
      return basePorts.map((d) => ({
        dir: d,
        channel: "main",
        acceptsType: wt,
        emitsType: wt
      }));
    }

    // Fixed Appliance / Destination
    if (role === "appliance") {
      const appDef = APPLIANCES[comp.type] || { requiredType: comp.requiredType || "cold" };
      const reqType = comp.requiredType || appDef.requiredType || "cold";
      const basePorts = Array.isArray(comp.ports) ? comp.ports : ["W"];
      return basePorts.map((d) => ({
        dir: d,
        channel: "main",
        acceptsType: reqType,
        emitsType: reqType
      }));
    }

    // Obstacle / Wall
    if (role === "wall") {
      return [];
    }

    // Geyser (Fixed or Player-placed)
    // Accepts cold on coldPort, emits hot on hotPort once cold inlet is wet!
    if (isGeyserComponent(comp)) {
      const coldPort = comp.coldPort ? comp.coldPort : rotateDir("W", rot);
      const hotPort = comp.hotPort ? comp.hotPort : rotateDir("E", rot);
      return [
        { dir: coldPort, channel: "cold_in", acceptsType: "cold", emitsType: "cold" },
        { dir: hotPort, channel: "hot_out", acceptsType: "hot", emitsType: "hot" }
      ];
    }

    // Multi-cell or single-cell Straight Pipe
    if (isPipeComponent(comp)) {
      const vertical = cellInfo.vertical;
      const lineType = comp.lineType || (PLACEABLE_MAP[comp.type] && PLACEABLE_MAP[comp.type].lineType) || "auto";
      const ports = [];
      if (vertical) {
        if (cellInfo.index === 0) ports.push({ dir: "N", channel: "main", acceptsType: lineType, emitsType: lineType });
        else ports.push({ dir: "N", channel: "main", acceptsType: lineType, emitsType: lineType });
        if (cellInfo.index === cellInfo.length - 1) ports.push({ dir: "S", channel: "main", acceptsType: lineType, emitsType: lineType });
        else ports.push({ dir: "S", channel: "main", acceptsType: lineType, emitsType: lineType });
      } else {
        ports.push({ dir: "W", channel: "main", acceptsType: lineType, emitsType: lineType });
        ports.push({ dir: "E", channel: "main", acceptsType: lineType, emitsType: lineType });
      }
      return ports;
    }

    // Fittings / Joints / Valves / Pumps / Filters / etc.
    const def = PLACEABLE_MAP[comp.type];
    if (!def) {
      const base = Array.isArray(comp.ports) ? comp.ports : ["E", "W"];
      const wt = comp.lineType || "auto";
      return base.map((d) => ({ dir: d, channel: "main", acceptsType: wt, emitsType: wt }));
    }

    const rotated = Array.isArray(comp.ports) ? comp.ports.slice() : rotatePorts(def.basePorts, rot);
    const lt = comp.lineType || def.lineType || "auto";

    // Cross joint in insulated bridge mode: N<->S separate from E<->W!
    if (comp.type === "cross_joint" && comp.bridgeMode) {
      return rotated.map((d) => ({
        dir: d,
        channel: d === "N" || d === "S" ? "ns" : "ew",
        acceptsType: "auto",
        emitsType: "auto"
      }));
    }

    return rotated.map((d) => ({
      dir: d,
      channel: "main",
      acceptsType: lt,
      emitsType: lt
    }));
  }

  /**
   * Builds a cell occupancy map for a grid of components.
   */
  function buildOccupancy(cols, rows, components) {
    const grid = new Map(); // cellKey -> { comp, cellInfo, ports, portMap }
    const collisions = [];

    for (let i = 0; i < components.length; i++) {
      const comp = components[i];
      if (!comp) continue;
      const cells = getOccupiedCells(comp);
      for (let j = 0; j < cells.length; j++) {
        const ci = cells[j];
        const k = cellKey(ci.x, ci.y);
        if (ci.x < 0 || ci.y < 0 || ci.x >= cols || ci.y >= rows) {
          collisions.push({ kind: "oob", compId: comp.id, x: ci.x, y: ci.y });
          continue;
        }
        if (grid.has(k)) {
          collisions.push({ kind: "overlap", compId: comp.id, otherId: grid.get(k).comp.id, x: ci.x, y: ci.y });
          continue;
        }
        const ports = getCellPorts(comp, ci);
        const portMap = {};
        for (let p = 0; p < ports.length; p++) {
          portMap[ports[p].dir] = ports[p];
        }
        grid.set(k, { comp, cellInfo: ci, ports, portMap, x: ci.x, y: ci.y, key: k });
      }
    }

    return { grid, collisions };
  }

  /**
   * Checks whether a component can be placed without overlapping existing components or bounds.
   */
  function canPlace(cols, rows, existing, candidate, ignoreId) {
    const cells = getOccupiedCells(candidate);
    const occ = new Set();
    for (let i = 0; i < existing.length; i++) {
      const c = existing[i];
      if (!c || (ignoreId && c.id === ignoreId)) continue;
      const occupied = getOccupiedCells(c);
      for (let j = 0; j < occupied.length; j++) {
        occ.add(cellKey(occupied[j].x, occupied[j].y));
      }
    }
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c.x < 0 || c.y < 0 || c.x >= cols || c.y >= rows) return false;
      if (occ.has(cellKey(c.x, c.y))) return false;
    }
    return true;
  }

  /**
   * Splits a multi-cell pipe component at interior cell index `cutIndex` (1 <= cutIndex < length).
   * Returns { partA, partB } or null if not cuttable there.
   */
  function cutPipe(pipe, cutIndex, idGen) {
    if (!isPipeComponent(pipe)) return null;
    const len = Math.max(1, Math.floor(pipe.length || 1));
    if (len < 2) return null;
    if (cutIndex < 1 || cutIndex >= len) return null;

    const rot = ((Math.round(pipe.rotation || 0) % 4) + 4) % 4;
    const vertical = rot % 2 === 1;
    const makeId = idGen || ((suffix) => pipe.id + "_" + suffix + "_" + Math.floor(Math.random() * 9999));

    const partA = Object.assign({}, pipe, {
      id: makeId("a"),
      length: cutIndex,
      type: cutIndex === 1 && pipe.lineType === "auto" ? "short_pipe" : pipe.type
    });

    const partB = Object.assign({}, pipe, {
      id: makeId("b"),
      x: pipe.x + (vertical ? 0 : cutIndex),
      y: pipe.y + (vertical ? cutIndex : 0),
      length: len - cutIndex,
      type: len - cutIndex === 1 && pipe.lineType === "auto" ? "short_pipe" : pipe.type
    });

    return { partA, partB };
  }

  /**
   * Returns whether two water types are compatible to connect directly.
   */
  function typesCompatible(a, b) {
    if (!a || !b || a === "auto" || b === "auto") return true;
    return a === b;
  }

  /**
   * Computes static editing-mode connection status (green snapped joints & amber open ends).
   */
  function inspectConnections(cols, rows, components) {
    const { grid, collisions } = buildOccupancy(cols, rows, components);
    const connectedEdges = []; // { x1,y1,x2,y2,dir,compatible,waterType }
    const openEnds = [];       // { x,y,dir,compId }
    const mismatches = [];     // { x1,y1,x2,y2,dir,typeA,typeB,reason }
    const seenEdge = new Set();

    grid.forEach((entry) => {
      const comp = entry.comp;
      if (comp.role === "wall") return;

      for (let i = 0; i < entry.ports.length; i++) {
        const port = entry.ports[i];
        const d = DIR_DELTA[port.dir];
        const nx = entry.x + d.dx;
        const ny = entry.y + d.dy;
        const neighbor = grid.get(cellKey(nx, ny));

        // Dedup edge key
        const ek =
          entry.x < nx || (entry.x === nx && entry.y < ny)
            ? `${entry.x},${entry.y}-${nx},${ny}`
            : `${nx},${ny}-${entry.x},${entry.y}`;

        if (!neighbor || !neighbor.portMap[OPPOSITE[port.dir]]) {
          // Open port! (Sources/appliances/caps/geysers don't flag as pipe open-end warning if not a pipe/fitting)
          if (comp.role !== "source" && comp.role !== "appliance" && comp.type !== "cap") {
            openEnds.push({ x: entry.x, y: entry.y, dir: port.dir, compId: comp.id });
          }
          continue;
        }

        if (seenEdge.has(ek)) continue;
        seenEdge.add(ek);

        const nPort = neighbor.portMap[OPPOSITE[port.dir]];
        const compat = typesCompatible(port.emitsType, nPort.acceptsType) && typesCompatible(nPort.emitsType, port.acceptsType);

        if (!compat) {
          mismatches.push({
            x1: entry.x,
            y1: entry.y,
            x2: nx,
            y2: ny,
            dir: port.dir,
            typeA: port.emitsType,
            typeB: nPort.acceptsType,
            reason: `Cannot connect ${port.emitsType} to ${nPort.acceptsType}`
          });
        }

        connectedEdges.push({
          x1: entry.x,
          y1: entry.y,
          x2: nx,
          y2: ny,
          dir: port.dir,
          compatible: compat,
          waterType: port.emitsType !== "auto" ? port.emitsType : nPort.emitsType
        });
      }
    });

    return { connectedEdges, openEnds, mismatches, collisions };
  }

  /**
   * Full wave-based water simulation from all active sources.
   * Respects:
   *  - Port-to-port connectivity
   *  - Valves / Stopcocks (closed blocks downstream)
   *  - Cross-joint bridgeMode (keeps N-S insulated from E-W!)
   *  - Hot / Cold / Drain type separation
   *  - Geyser cold-inlet -> hot-outlet activation
   *  - Pressure drop + Pump boost + Regulator stabilize + Filter purification
   *  - Leak detection on any pressurized unsealed open port
   */
  function simulateFlow(cols, rows, components) {
    const { grid, collisions } = buildOccupancy(cols, rows, components);

    // State per cell-channel: key = "x,y|channel"
    const channelState = new Map();
    // Visual summary per cell: key = "x,y"
    const cellState = new Map();
    // Flow edges traversed: [{ fromX, fromY, toX, toY, dir, waterType, step, filtered }]
    const flowEdges = [];
    const seenFlowEdge = new Set();

    const leaks = [];        // [{ x, y, dir, waterType, step, compId, reason }]
    const mismatches = [];   // [{ x, y, fromX, fromY, expected, actual, step, reason }]
    const geyserActive = {}; // { compId: { coldIn: bool, hotOut: bool, step: number } }
    const appliances = [];   // summary for every appliance in level
    const sources = [];
    const valveBlocked = []; // [{ x, y, compId }]

    const queue = [];

    function chKey(x, y, channel) {
      return `${x},${y}|${channel}`;
    }

    function ensureCell(x, y) {
      const k = cellKey(x, y);
      if (!cellState.has(k)) {
        cellState.set(k, {
          x,
          y,
          wet: false,
          step: Infinity,
          waterType: null,
          channels: {},
          pressure: 0,
          filtered: false,
          regulated: false,
          conflict: false
        });
      }
      return cellState.get(k);
    }

    function enqueueNode(entry, channel, waterType, step, pressure, filtered, regulated, fromDir) {
      const comp = entry.comp;
      const ck = chKey(entry.x, entry.y, channel);
      const existing = channelState.get(ck);

      if (existing) {
        // Mixing conflict check inside same channel!
        if (existing.waterType !== waterType) {
          const cs = ensureCell(entry.x, entry.y);
          cs.conflict = true;
          const reason =
            comp.type === "cross_joint" && !comp.bridgeMode
              ? "Hot & Cold mixed at Cross Joint! Tap it to enable Bridge Mode."
              : `Mixing ${existing.waterType} & ${waterType} water in one line!`;
          mismatches.push({
            x: entry.x,
            y: entry.y,
            fromX: entry.x,
            fromY: entry.y,
            expected: existing.waterType,
            actual: waterType,
            step,
            reason
          });
        }
        return;
      }

      const nextFiltered = filtered || comp.type === "filter";
      const nextRegulated = regulated || comp.type === "regulator";
      let nextPressure = pressure;
      if (comp.type === "pump") nextPressure = 100;
      else if (comp.type === "regulator") nextPressure = Math.min(80, Math.max(55, pressure));
      else nextPressure = Math.max(15, pressure - 2);

      const state = {
        x: entry.x,
        y: entry.y,
        channel,
        waterType,
        step,
        pressure: nextPressure,
        filtered: nextFiltered,
        regulated: nextRegulated,
        fromDir: fromDir || null
      };
      channelState.set(ck, state);

      const cs = ensureCell(entry.x, entry.y);
      cs.wet = true;
      cs.step = Math.min(cs.step, step);
      cs.waterType = cs.waterType || waterType;
      cs.channels[channel] = state;
      cs.pressure = Math.max(cs.pressure, nextPressure);
      cs.filtered = cs.filtered || nextFiltered;
      cs.regulated = cs.regulated || nextRegulated;

      queue.push({ entry, state });
    }

    // Seed all sources
    grid.forEach((entry) => {
      const comp = entry.comp;
      if (comp.role === "source") {
        const sDef = SOURCES[comp.type] || {};
        const wt = comp.waterType || sDef.waterType || "cold";
        const p = typeof comp.pressure === "number" ? comp.pressure : (sDef.pressure || 100);
        sources.push({ id: comp.id, x: entry.x, y: entry.y, waterType: wt, label: comp.label || sDef.label || "Source" });
        enqueueNode(entry, "main", wt, 0, p, false, false, null);
      } else if (isGeyserComponent(comp)) {
        geyserActive[comp.id] = { coldIn: false, hotOut: false, step: Infinity, x: entry.x, y: entry.y };
      }
    });

    // Track visited queue index so BFS processes strictly by step wave
    let qi = 0;
    while (qi < queue.length) {
      // Keep order sorted loosely by step (for geyser activation waves)
      let bestIdx = qi;
      let bestStep = queue[qi].state.step;
      for (let s = qi + 1; s < queue.length; s++) {
        if (queue[s].state.step < bestStep) {
          bestStep = queue[s].state.step;
          bestIdx = s;
        }
      }
      if (bestIdx !== qi) {
        const tmp = queue[qi];
        queue[qi] = queue[bestIdx];
        queue[bestIdx] = tmp;
      }

      const { entry, state } = queue[qi++];
      const comp = entry.comp;

      // Appliances absorb water and don't propagate further (unless explicitly multi-pass)
      if (comp.role === "appliance") {
        continue;
      }

      // Caps seal cleanly — no outflow, no leak!
      if (comp.type === "cap") {
        continue;
      }

      // Closed Valve / Stopcock stops flow completely!
      if (isValveComponent(comp) && comp.open === false) {
        valveBlocked.push({ x: entry.x, y: entry.y, compId: comp.id });
        continue;
      }

      // Geyser cold_in triggers hot_out!
      if (isGeyserComponent(comp) && state.channel === "cold_in") {
        const ga = geyserActive[comp.id];
        if (state.waterType === "cold") {
          ga.coldIn = true;
          ga.step = state.step + 1;
          ga.hotOut = true;
          enqueueNode(entry, "hot_out", "hot", state.step + 1, Math.max(70, state.pressure - 4), state.filtered, state.regulated, null);
        }
        continue;
      }

      // Propagate through every port belonging to THIS channel
      for (let i = 0; i < entry.ports.length; i++) {
        const port = entry.ports[i];
        if (port.channel !== state.channel) continue;
        // Skip the port water just entered from
        if (state.fromDir && port.dir === state.fromDir) continue;

        const d = DIR_DELTA[port.dir];
        const nx = entry.x + d.dx;
        const ny = entry.y + d.dy;
        const neighbor = grid.get(cellKey(nx, ny));
        const opp = OPPOSITE[port.dir];

        if (!neighbor || !neighbor.portMap[opp]) {
          // Don't report leak on unused side of a source if no pipe is attached AND it has another connected side?
          // Actually in a well-designed level every source port connects to a pipe, or is intentional.
          // Report leaks for all unsealed pressurized pipe/fitting ends, and on source ports only if source has NO outgoing connections.
          if (comp.role === "source") {
            const hasAnyConn = entry.ports.some((p2) => {
              const d2 = DIR_DELTA[p2.dir];
              const nb = grid.get(cellKey(entry.x + d2.dx, entry.y + d2.dy));
              return nb && nb.portMap[OPPOSITE[p2.dir]];
            });
            if (!hasAnyConn) {
              leaks.push({
                x: entry.x,
                y: entry.y,
                dir: port.dir,
                waterType: state.waterType,
                step: state.step,
                compId: comp.id,
                reason: "Water source has no pipe connected!"
              });
            }
          } else {
            leaks.push({
              x: entry.x,
              y: entry.y,
              dir: port.dir,
              waterType: state.waterType,
              step: state.step,
              compId: comp.id,
              reason: "Open pipe end is leaking! Connect it or add a Pipe Cap."
            });
          }
          continue;
        }

        const nPort = neighbor.portMap[opp];
        // Check compatibility with neighbor port (e.g. cold pipe into hot pipe, or cold into hot appliance/geyser)
        const expected = nPort.acceptsType;
        if (expected && expected !== "auto" && expected !== state.waterType) {
          mismatches.push({
            x: nx,
            y: ny,
            fromX: entry.x,
            fromY: entry.y,
            expected,
            actual: state.waterType,
            step: state.step + 1,
            reason:
              neighbor.comp.role === "appliance"
                ? `${neighbor.comp.label || "Appliance"} needs ${expected} water, got ${state.waterType}!`
                : isGeyserComponent(neighbor.comp)
                ? nPort.channel === "cold_in"
                  ? "Geyser inlet requires COLD (blue) water!"
                  : "Cannot push cold water into Geyser HOT outlet!"
                : `Pipe mismatch: ${state.waterType} water cannot enter ${expected} pipe!`
          });
          // Still record edge so player sees where it collided
          const ek = `${entry.x},${entry.y}->${nx},${ny}|${state.channel}`;
          if (!seenFlowEdge.has(ek)) {
            seenFlowEdge.add(ek);
            flowEdges.push({
              fromX: entry.x,
              fromY: entry.y,
              toX: nx,
              toY: ny,
              dir: port.dir,
              waterType: state.waterType,
              step: state.step + 1,
              filtered: state.filtered,
              mismatch: true
            });
          }
          continue;
        }

        // Prevent pushing into a source of same type backwards unless checking mismatch
        if (neighbor.comp.role === "source") {
          continue;
        }

        const ek = `${entry.x},${entry.y}->${nx},${ny}|${state.channel}`;
        if (!seenFlowEdge.has(ek)) {
          seenFlowEdge.add(ek);
          flowEdges.push({
            fromX: entry.x,
            fromY: entry.y,
            toX: nx,
            toY: ny,
            dir: port.dir,
            waterType: state.waterType,
            step: state.step + 1,
            filtered: state.filtered,
            mismatch: false
          });
        }

        enqueueNode(
          neighbor,
          nPort.channel,
          state.waterType,
          state.step + 1,
          state.pressure,
          state.filtered,
          state.regulated,
          opp
        );
      }
    }

    // Evaluate all appliances
    let allSatisfied = true;
    let satisfiedCount = 0;
    grid.forEach((entry) => {
      const comp = entry.comp;
      if (comp.role !== "appliance") return;
      const aDef = APPLIANCES[comp.type] || {};
      const reqType = comp.requiredType || aDef.requiredType || "cold";
      const requireFilter = Boolean(comp.requireFilter);
      const cs = cellState.get(cellKey(entry.x, entry.y));
      const receivedType = cs && cs.wet ? cs.waterType : null;
      const hasRightType = receivedType === reqType;
      const hasFilter = !requireFilter || Boolean(cs && cs.filtered);
      const satisfied = hasRightType && hasFilter;

      if (satisfied) satisfiedCount++;
      else allSatisfied = false;

      appliances.push({
        id: comp.id,
        type: comp.type,
        label: comp.label || aDef.label || comp.type,
        x: entry.x,
        y: entry.y,
        requiredType: reqType,
        requireFilter,
        receivedType,
        filtered: Boolean(cs && cs.filtered),
        pressure: cs ? cs.pressure : 0,
        step: cs && cs.wet ? cs.step : Infinity,
        satisfied
      });
    });

    const maxStep = Math.max(
      1,
      flowEdges.reduce((m, e) => Math.max(m, e.step), 0),
      appliances.reduce((m, a) => (Number.isFinite(a.step) ? Math.max(m, a.step) : m), 0)
    );

    const hasLeaks = leaks.length > 0;
    const hasMismatches = mismatches.length > 0;
    const hasCollisions = collisions.length > 0;
    const success = appliances.length > 0 && allSatisfied && !hasLeaks && !hasMismatches && !hasCollisions;

    return {
      success,
      allSatisfied,
      satisfiedCount,
      totalAppliances: appliances.length,
      appliances,
      sources,
      geyserActive,
      valveBlocked,
      leaks,
      mismatches,
      collisions,
      flowEdges,
      cellState,
      maxStep
    };
  }

  /**
   * Computes a single helpful next-step hint by comparing player components to level.solution.
   * Never auto-solves the whole level!
   */
  function computeHint(level, playerComponents) {
    if (!level || !Array.isArray(level.solution)) return null;

    // 1. Check if a player component is a closed valve that should be open
    for (let i = 0; i < playerComponents.length; i++) {
      const pc = playerComponents[i];
      if (isValveComponent(pc) && pc.open === false) {
        const match = level.solution.find((s) => s.x === pc.x && s.y === pc.y && s.type === pc.type);
        if (match && match.open !== false) {
          return {
            kind: "open_valve",
            x: pc.x,
            y: pc.y,
            type: pc.type,
            rotation: pc.rotation || 0,
            message: "Tap this closed valve to OPEN it and let water pass through."
          };
        }
      }
    }

    // 2. Check if a cross_joint needs bridgeMode toggled
    for (let i = 0; i < playerComponents.length; i++) {
      const pc = playerComponents[i];
      if (pc.type === "cross_joint") {
        const match = level.solution.find((s) => s.x === pc.x && s.y === pc.y && s.type === "cross_joint");
        if (match && Boolean(match.bridgeMode) !== Boolean(pc.bridgeMode)) {
          return {
            kind: "toggle_bridge",
            x: pc.x,
            y: pc.y,
            type: "cross_joint",
            rotation: pc.rotation || 0,
            bridgeMode: Boolean(match.bridgeMode),
            message: "Tap this Cross Joint to switch it to Crossover Bridge mode so Hot & Cold don't mix!"
          };
        }
      }
    }

    // 3. Build occupied coverage of player's components
    const playerByCell = new Map();
    for (let i = 0; i < playerComponents.length; i++) {
      const pc = playerComponents[i];
      getOccupiedCells(pc).forEach((ci) => {
        playerByCell.set(cellKey(ci.x, ci.y), { comp: pc, ci });
      });
    }

    // 4. Find first missing solution item (or cell not covered correctly)
    for (let i = 0; i < level.solution.length; i++) {
      const sol = level.solution[i];
      const solCells = getOccupiedCells(sol);
      const solDef = PLACEABLE_MAP[sol.type] || { name: sol.type };
      let allCovered = true;

      for (let j = 0; j < solCells.length; j++) {
        const sc = solCells[j];
        const existing = playerByCell.get(cellKey(sc.x, sc.y));
        if (!existing) {
          allCovered = false;
          break;
        }
        // Check pipe orientation/type match
        if (isPipeComponent(sol)) {
          const eComp = existing.comp;
          if (isPipeComponent(eComp)) {
            const eVert = ((eComp.rotation || 0) % 2) === 1;
            const sVert = ((sol.rotation || 0) % 2) === 1;
            const ePorts = getCellPorts(eComp, existing.ci);
            const sPorts = getCellPorts(sol, sc);
            const eType = ePorts[0] ? ePorts[0].emitsType : "auto";
            const sType = sPorts[0] ? sPorts[0].emitsType : "auto";
            if (eVert !== sVert || !typesCompatible(eType, sType)) {
              allCovered = false;
              break;
            }
          } else {
            // Maybe a compatible fitting (connector, valve, etc.) is already fine
            const ePorts = getCellPorts(eComp, existing.ci).map((p) => p.dir).sort().join("");
            const sPorts = getCellPorts(sol, sc).map((p) => p.dir).sort().join("");
            if (ePorts !== sPorts) {
              allCovered = false;
              break;
            }
          }
        } else if (existing.comp.type !== sol.type) {
          // Allow compatible ports for joints
          const ePorts = getCellPorts(existing.comp, existing.ci).map((p) => p.dir).sort().join("");
          const sPorts = getCellPorts(sol, sc).map((p) => p.dir).sort().join("");
          if (ePorts !== sPorts) {
            allCovered = false;
            break;
          }
        } else {
          // Same type — check port alignment
          const ePorts = getCellPorts(existing.comp, existing.ci).map((p) => p.dir).sort().join("");
          const sPorts = getCellPorts(sol, sc).map((p) => p.dir).sort().join("");
          if (ePorts !== sPorts) {
            return {
              kind: "rotate",
              x: sc.x,
              y: sc.y,
              type: sol.type,
              rotation: sol.rotation || 0,
              lineType: sol.lineType,
              message: `Rotate the ${solDef.name} here to match the needed connection.`
            };
          }
        }
      }

      if (!allCovered) {
        const dirLabel = isPipeComponent(sol)
          ? ((sol.rotation || 0) % 2 === 1 ? "vertical" : "horizontal")
          : sol.bridgeMode
          ? "bridge mode"
          : "";
        return {
          kind: "place",
          x: sol.x,
          y: sol.y,
          length: sol.length || 1,
          type: sol.type,
          rotation: sol.rotation || 0,
          lineType: sol.lineType || (solDef.lineType || "auto"),
          bridgeMode: Boolean(sol.bridgeMode),
          message: `Try placing a ${solDef.name}${dirLabel ? " (" + dirLabel + ")" : ""} at the highlighted cell.`
        };
      }
    }

    return {
      kind: "ready",
      message: "Your layout looks complete! Press START WATER FLOW to test it."
    };
  }

  return {
    cellKey,
    cloneComponent,
    isPipeComponent,
    isGeyserComponent,
    isValveComponent,
    getOccupiedCells,
    getCellPorts,
    buildOccupancy,
    canPlace,
    cutPipe,
    typesCompatible,
    inspectConnections,
    simulateFlow,
    computeHint
  };
});
