/* ============================================================================
   Bridge Constructor — Static Structural Analysis & Validation
   Separates structural graph checks from rendering and dynamic simulation.
   - Validates Start-to-End road deck continuity
   - Identifies nodes/members connected to fixed anchors (BFS)
   - Detects disconnected road sections, floating nodes, and unsupported decks
   - Extracts ordered road polyline path for vehicles
   - Computes approximate static load-path hints for UI feedback
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  function buildAdjacency(nodes, members, filterFn) {
    const map = new Map();
    nodes.forEach((n) => map.set(n.id, []));
    members.forEach((m) => {
      if (filterFn && !filterFn(m)) return;
      if (!map.has(m.a) || !map.has(m.b)) return;
      map.get(m.a).push({ to: m.b, member: m });
      map.get(m.b).push({ to: m.a, member: m });
    });
    return map;
  }

  function bfsReachable(adj, seedIds) {
    const visited = new Set();
    const queue = [];
    seedIds.forEach((id) => {
      if (adj.has(id) && !visited.has(id)) {
        visited.add(id);
        queue.push(id);
      }
    });
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const edges = adj.get(cur) || [];
      for (let i = 0; i < edges.length; i++) {
        const next = edges[i].to;
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return visited;
  }

  /**
   * Finds shortest contiguous road path from startId to endId (prefers leftmost-to-rightmost).
   * Returns { nodeIds: string[], members: object[] } or null.
   */
  function findRoadPath(nodes, members, startId, endId) {
    const roadAdj = buildAdjacency(nodes, members, (m) => m.material === "road" && !m.broken);
    if (!roadAdj.has(startId) || !roadAdj.has(endId)) return null;

    const visited = new Set([startId]);
    const prevNode = new Map();
    const prevMember = new Map();
    const queue = [startId];
    let head = 0;
    let found = false;

    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === endId) {
        found = true;
        break;
      }
      const edges = roadAdj.get(cur) || [];
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (!visited.has(e.to)) {
          visited.add(e.to);
          prevNode.set(e.to, cur);
          prevMember.set(e.to, e.member);
          queue.push(e.to);
        }
      }
    }

    if (!found) return null;
    const nodeIds = [];
    const pathMembers = [];
    let cur = endId;
    while (cur !== startId) {
      nodeIds.push(cur);
      pathMembers.push(prevMember.get(cur));
      cur = prevNode.get(cur);
    }
    nodeIds.push(startId);
    nodeIds.reverse();
    pathMembers.reverse();
    return { nodeIds, members: pathMembers };
  }

  /**
   * Comprehensive pre-simulation bridge validation.
   * Returns { valid, errors[], warnings[], stats, roadPath, unsupportedMembers[], disconnectedNodes[] }
   */
  function validateBridge(nodes, members, level, budgetSpent, materialUsage) {
    const errors = [];
    const warnings = [];
    const nodeById = new Map();
    nodes.forEach((n) => nodeById.set(n.id, n));

    const startNode = nodes.find((n) => n.isStart);
    const endNode = nodes.find((n) => n.isEnd);
    const fixedNodes = nodes.filter((n) => n.fixed);
    const activeMembers = members.filter((m) => !m.broken);

    if (!startNode || !endNode) {
      errors.push("Missing start or destination road endpoint.");
      return { valid: false, errors, warnings, roadPath: null, unsupportedMembers: [], disconnectedNodes: [] };
    }

    const roadMembers = activeMembers.filter((m) => m.material === "road");
    if (roadMembers.length === 0) {
      errors.push("Build a road deck connecting the start and destination first.");
    }

    // Check road continuity from start to end
    const roadPath = findRoadPath(nodes, activeMembers, startNode.id, endNode.id);
    if (!roadPath && roadMembers.length > 0) {
      errors.push("Road deck is incomplete — connect Start to Destination with Road segments.");
    }

    // Check anchor connectivity across all structural members
    const fullAdj = buildAdjacency(nodes, activeMembers);
    const anchorIds = fixedNodes.map((n) => n.id);
    const anchoredNodes = bfsReachable(fullAdj, anchorIds);

    const disconnectedNodes = [];
    nodes.forEach((n) => {
      if (n.fixed) return;
      const deg = (fullAdj.get(n.id) || []).length;
      if (deg > 0 && !anchoredNodes.has(n.id)) {
        disconnectedNodes.push(n.id);
      }
    });

    const unsupportedMembers = [];
    activeMembers.forEach((m) => {
      if (!anchoredNodes.has(m.a) || !anchoredNodes.has(m.b)) {
        unsupportedMembers.push(m.id);
      }
    });

    // Check disconnected road sections (road nodes not reachable from start)
    const roadAdj = buildAdjacency(nodes, activeMembers, (m) => m.material === "road");
    const roadReachFromStart = bfsReachable(roadAdj, [startNode.id]);
    const roadReachFromEnd = bfsReachable(roadAdj, [endNode.id]);
    const disconnectedRoadMembers = roadMembers.filter(
      (m) => !roadReachFromStart.has(m.a) && !roadReachFromEnd.has(m.a)
    );

    if (disconnectedRoadMembers.length > 0) {
      warnings.push(`${disconnectedRoadMembers.length} road segment(s) are disconnected from both banks.`);
    }

    if (disconnectedNodes.length > 0) {
      errors.push("Some connected nodes are not anchored to terrain or fixed anchors.");
    }

    // Check road span support hint (warn if >= 2 road segments without any non-road support)
    const supportMembers = activeMembers.filter((m) => m.material !== "road");
    if (roadPath && roadPath.members.length >= 3 && supportMembers.length === 0) {
      warnings.push("No support structure! An unsupported road deck will likely bend or collapse.");
    }

    // Budget limit check
    if (level && Number.isFinite(level.budget) && budgetSpent > level.budget) {
      errors.push(`Over budget by ${BC.formatCredits(budgetSpent - level.budget)}. Remove or swap materials.`);
    }

    // Material quantity limit check (if level defines limits)
    if (level && level.materialLimits && materialUsage) {
      Object.keys(level.materialLimits).forEach((mat) => {
        const limit = level.materialLimits[mat];
        const used = materialUsage[mat] || 0;
        if (Number.isFinite(limit) && used > limit) {
          const matName = (BC.MATERIALS[mat] && BC.MATERIALS[mat].fullName) || mat;
          errors.push(`${matName} limit exceeded (${used}/${limit} segments).`);
        }
      });
    }

    // Duplicate check (defensive)
    const seenPairs = new Set();
    let dupCount = 0;
    activeMembers.forEach((m) => {
      const key = m.a < m.b ? `${m.a}|${m.b}` : `${m.b}|${m.a}`;
      if (seenPairs.has(key)) dupCount++;
      seenPairs.add(key);
    });
    if (dupCount > 0) {
      warnings.push(`Detected ${dupCount} overlapping member(s).`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      roadPath,
      unsupportedMembers,
      disconnectedNodes,
      stats: {
        nodeCount: nodes.length,
        memberCount: activeMembers.length,
        roadCount: roadMembers.length,
        supportCount: supportMembers.length,
        anchoredCount: anchoredNodes.size
      }
    };
  }

  /**
   * Computes member degrees / quick node support quality for UI indicators.
   */
  function getNodeSupportMap(nodes, members) {
    const adj = buildAdjacency(nodes, members.filter((m) => !m.broken));
    const fixedIds = nodes.filter((n) => n.fixed).map((n) => n.id);
    const anchored = bfsReachable(adj, fixedIds);
    const map = {};
    nodes.forEach((n) => {
      map[n.id] = {
        degree: (adj.get(n.id) || []).length,
        anchored: anchored.has(n.id)
      };
    });
    return map;
  }

  /**
   * Evaluates current connected structural components (for post-break collapse handling).
   */
  function getAnchoredComponents(nodes, members) {
    const adj = buildAdjacency(nodes, members.filter((m) => !m.broken));
    const fixedIds = nodes.filter((n) => n.fixed).map((n) => n.id);
    return bfsReachable(adj, fixedIds);
  }

  BC.analysis = {
    buildAdjacency,
    bfsReachable,
    findRoadPath,
    validateBridge,
    getNodeSupportMap,
    getAnchoredComponents
  };
})(window);
