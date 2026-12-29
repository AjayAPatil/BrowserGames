/* ============================================================================
   Bridge Constructor — Interactive Bridge Graph Builder
   Manages construction nodes, members, undo/redo stack, material limits,
   cost calculation, grid snapping, invalid connection prevention, and deck
   reinforcement (Steel or Concrete applied onto an existing Road segment).
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});
  const MAX_HISTORY = 60;

  function dist(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return dist(px, py, ax, ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return dist(px, py, ax + t * dx, ay + t * dy);
  }

  class BridgeBuilder {
    constructor() {
      this.level = null;
      this.nodes = [];
      this.members = [];
      this.nextNodeSeq = 1;
      this.nextMemberSeq = 1;
      this.undoStack = [];
      this.redoStack = [];
      this.selectedMaterial = "road";
      this.selectedNodeId = null;
      this.selectedMemberId = null;
      this.onChange = null;
    }

    loadLevel(level, savedBlueprint) {
      this.level = level;
      this.nodes = [];
      this.members = [];
      this.nextNodeSeq = 1;
      this.nextMemberSeq = 1;
      this.undoStack = [];
      this.redoStack = [];
      this.selectedNodeId = null;
      this.selectedMemberId = null;

      // Default to first available material (prefer "road")
      const allowed = this.getAvailableMaterials();
      this.selectedMaterial = allowed.includes("road") ? "road" : allowed[0] || "road";

      // Load fixed anchor / start / end / terrain / suspension nodes from level definition
      if (level && Array.isArray(level.anchors)) {
        level.anchors.forEach((a) => {
          this.nodes.push({
            id: String(a.id),
            x: Number(a.x),
            y: Number(a.y),
            type: a.type || (a.isStart || a.isEnd ? BC.NODE_TYPES.ROAD : BC.NODE_TYPES.ANCHOR),
            fixed: true,
            isStart: Boolean(a.isStart),
            isEnd: Boolean(a.isEnd)
          });
        });
      }

      // Restore saved blueprint if valid and non-empty
      if (savedBlueprint && Array.isArray(savedBlueprint.nodes) && Array.isArray(savedBlueprint.members)) {
        this.importBlueprint(savedBlueprint);
      } else if (level && Array.isArray(level.starterMembers) && level.starterMembers.length) {
        level.starterMembers.forEach((sm) => {
          this.nodes.forEach(() => {});
          if (this.getNode(sm.a) && this.getNode(sm.b)) {
            this._addMemberInternal(sm.a, sm.b, sm.material || "road", sm.reinforcedBy || null);
          }
        });
      }

      this._notify();
    }

    getAvailableMaterials() {
      if (this.level && Array.isArray(this.level.availableMaterials) && this.level.availableMaterials.length) {
        return this.level.availableMaterials;
      }
      return BC.MATERIAL_ORDER.slice();
    }

    setMaterial(materialId) {
      if (!BC.MATERIALS[materialId]) return false;
      if (!this.getAvailableMaterials().includes(materialId)) return false;
      this.selectedMaterial = materialId;
      return true;
    }

    getNode(id) {
      for (let i = 0; i < this.nodes.length; i++) {
        if (this.nodes[i].id === id) return this.nodes[i];
      }
      return null;
    }

    getMember(id) {
      for (let i = 0; i < this.members.length; i++) {
        if (this.members[i].id === id) return this.members[i];
      }
      return null;
    }

    findMemberBetween(idA, idB) {
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        if ((m.a === idA && m.b === idB) || (m.a === idB && m.b === idA)) return m;
      }
      return null;
    }

    snapToGrid(x, y) {
      const g = BC.GRID_SIZE;
      return {
        x: Math.round(x / g) * g,
        y: Math.round(y / g) * g
      };
    }

    isInsideBuildArea(x, y) {
      if (!this.level || !this.level.bounds) return true;
      const b = this.level.bounds;
      return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
    }

    isPointInsideTerrain(x, y) {
      if (!this.level || !Array.isArray(this.level.terrainPolys)) return false;
      // Only block nodes strictly below solid ground surface inside left/right cliffs or pillars
      const margin = 0.08;
      if (Number.isFinite(this.level.leftBankX) && Number.isFinite(this.level.leftBankY)) {
        if (x < this.level.leftBankX - margin && y < this.level.leftBankY - margin) return true;
      }
      if (Number.isFinite(this.level.rightBankX) && Number.isFinite(this.level.rightBankY)) {
        if (x > this.level.rightBankX + margin && y < this.level.rightBankY - margin) return true;
      }
      // Mid-river pillar rocks
      if (Array.isArray(this.level.obstacles)) {
        for (let i = 0; i < this.level.obstacles.length; i++) {
          const obs = this.level.obstacles[i];
          if (obs.type === "rock" && x > obs.x - obs.w / 2 + margin && x < obs.x + obs.w / 2 - margin && y < obs.topY - margin && y > obs.bottomY) {
            return true;
          }
        }
      }
      return false;
    }

    findNodeAt(wx, wy, radius) {
      const r = radius || BC.NODE_HIT_RADIUS;
      let best = null;
      let bestD = r;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        const d = dist(wx, wy, n.x, n.y);
        if (d <= bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    }

    findMemberAt(wx, wy, radius) {
      const r = radius || BC.MEMBER_HIT_RADIUS;
      let best = null;
      let bestD = r;
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        const na = this.getNode(m.a);
        const nb = this.getNode(m.b);
        if (!na || !nb) continue;
        const d = pointToSegmentDist(wx, wy, na.x, na.y, nb.x, nb.y);
        if (d <= bestD) {
          bestD = d;
          best = m;
        }
      }
      return best;
    }

    _snapshot() {
      return JSON.stringify({
        nodes: this.nodes,
        members: this.members,
        nextNodeSeq: this.nextNodeSeq,
        nextMemberSeq: this.nextMemberSeq
      });
    }

    _pushUndo() {
      this.undoStack.push(this._snapshot());
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack.length = 0;
    }

    _restore(snapStr) {
      const data = JSON.parse(snapStr);
      this.nodes = data.nodes;
      this.members = data.members;
      this.nextNodeSeq = data.nextNodeSeq;
      this.nextMemberSeq = data.nextMemberSeq;
      if (this.selectedNodeId && !this.getNode(this.selectedNodeId)) this.selectedNodeId = null;
      if (this.selectedMemberId && !this.getMember(this.selectedMemberId)) this.selectedMemberId = null;
      this._notify();
    }

    canUndo() {
      return this.undoStack.length > 0;
    }

    canRedo() {
      return this.redoStack.length > 0;
    }

    undo() {
      if (!this.canUndo()) return false;
      this.redoStack.push(this._snapshot());
      this._restore(this.undoStack.pop());
      return true;
    }

    redo() {
      if (!this.canRedo()) return false;
      this.undoStack.push(this._snapshot());
      this._restore(this.redoStack.pop());
      return true;
    }

    addNode(wx, wy, type) {
      const snapped = this.snapToGrid(wx, wy);
      const existing = this.findNodeAt(snapped.x, snapped.y, 0.25);
      if (existing) return { ok: true, node: existing, existed: true };

      if (!this.isInsideBuildArea(snapped.x, snapped.y)) {
        return { ok: false, reason: "Outside permitted construction area." };
      }
      if (this.isPointInsideTerrain(snapped.x, snapped.y)) {
        return { ok: false, reason: "Cannot place node inside solid ground." };
      }

      this._pushUndo();
      const node = {
        id: "n" + this.nextNodeSeq++,
        x: snapped.x,
        y: snapped.y,
        type: type || (this.selectedMaterial === "road" ? BC.NODE_TYPES.ROAD : this.selectedMaterial === "cable" || this.selectedMaterial === "rope" ? BC.NODE_TYPES.SUSPENSION : BC.NODE_TYPES.SUPPORT),
        fixed: false,
        isStart: false,
        isEnd: false
      };
      this.nodes.push(node);
      this._notify();
      return { ok: true, node, existed: false };
    }

    _addMemberInternal(idA, idB, material, reinforcedBy) {
      const na = this.getNode(idA);
      const nb = this.getNode(idB);
      if (!na || !nb) return null;
      const len = dist(na.x, na.y, nb.x, nb.y);
      const cost = BC.computeMemberCost(material, len, reinforcedBy);
      const member = {
        id: "m" + this.nextMemberSeq++,
        a: idA,
        b: idB,
        material,
        reinforcedBy: reinforcedBy || null,
        length: len,
        cost
      };
      this.members.push(member);
      return member;
    }

    addMember(idA, idB, materialId) {
      const mat = materialId || this.selectedMaterial;
      if (!BC.MATERIALS[mat]) return { ok: false, reason: "Unknown material." };
      if (!this.getAvailableMaterials().includes(mat)) {
        return { ok: false, reason: `${BC.MATERIALS[mat].fullName} is not available in this level.` };
      }
      if (idA === idB) return { ok: false, reason: "Cannot connect a node to itself." };

      const na = this.getNode(idA);
      const nb = this.getNode(idB);
      if (!na || !nb) return { ok: false, reason: "Invalid node endpoint." };

      const len = dist(na.x, na.y, nb.x, nb.y);
      if (len < BC.MIN_MEMBER_LENGTH) return { ok: false, reason: "Segment is too short." };
      if (len > BC.MAX_MEMBER_LENGTH) {
        return { ok: false, reason: `Max segment length is ${BC.MAX_MEMBER_LENGTH}m. Add an intermediate node.` };
      }

      // Check existing member between same pair
      const existing = this.findMemberBetween(idA, idB);
      if (existing) {
        // Allow upgrading/reinforcing a wooden road with Steel or Concrete!
        if (existing.material === "road" && BC.MATERIALS[mat].canReinforceRoad && existing.reinforcedBy !== mat) {
          this._pushUndo();
          existing.reinforcedBy = mat;
          existing.length = len;
          existing.cost = BC.computeMemberCost("road", len, mat);
          this._notify();
          return { ok: true, member: existing, reinforced: true };
        }
        return { ok: false, reason: "A segment already exists between these nodes." };
      }

      // Check material segment limit if configured
      if (this.level && this.level.materialLimits && Number.isFinite(this.level.materialLimits[mat])) {
        const usage = this.getMaterialUsage();
        if ((usage[mat] || 0) >= this.level.materialLimits[mat]) {
          return {
            ok: false,
            reason: `${BC.MATERIALS[mat].fullName} limit reached (${this.level.materialLimits[mat]} max).`
          };
        }
      }

      // Prevent connecting two fixed anchor nodes that are on the same bank directly with redundant zero-value beam
      if (na.fixed && nb.fixed && Math.abs(na.y - nb.y) < 0.01 && mat === "road" && !(na.isStart && nb.isEnd) && !(nb.isStart && na.isEnd)) {
        if ((na.x < (this.level.leftBankX || -999) && nb.x < (this.level.leftBankX || -999)) ||
            (na.x > (this.level.rightBankX || 999) && nb.x > (this.level.rightBankX || 999))) {
          return { ok: false, reason: "Both anchors are already fixed inside the same land bank." };
        }
      }

      this._pushUndo();
      const member = this._addMemberInternal(idA, idB, mat, null);
      // Promote support nodes connected to road if appropriate
      if (mat === "road") {
        if (!na.fixed) na.type = BC.NODE_TYPES.ROAD;
        if (!nb.fixed) nb.type = BC.NODE_TYPES.ROAD;
      }
      this._notify();
      return { ok: true, member, reinforced: false };
    }

    /**
     * Convenience: add a connection from an existing node to a snapped world position,
     * auto-creating the endpoint node if needed (super smooth for touch & mouse!).
     */
    connectNodeToPoint(fromNodeId, wx, wy, materialId) {
      const fromNode = this.getNode(fromNodeId);
      if (!fromNode) return { ok: false, reason: "Start node not found." };

      // First try snapping to an existing node nearby
      let target = this.findNodeAt(wx, wy, BC.SNAP_RADIUS);
      let createdNode = null;
      if (!target) {
        const snapped = this.snapToGrid(wx, wy);
        if (snapped.x === fromNode.x && snapped.y === fromNode.y) {
          return { ok: false, reason: "Drag to a different grid point." };
        }
        const len = dist(fromNode.x, fromNode.y, snapped.x, snapped.y);
        if (len > BC.MAX_MEMBER_LENGTH) {
          return { ok: false, reason: `Max segment length is ${BC.MAX_MEMBER_LENGTH}m.` };
        }
        if (!this.isInsideBuildArea(snapped.x, snapped.y)) {
          return { ok: false, reason: "Outside permitted construction area." };
        }
        if (this.isPointInsideTerrain(snapped.x, snapped.y)) {
          return { ok: false, reason: "Cannot build inside solid terrain." };
        }
        // Snapshot once so Undo removes both the new node and its new member together!
        const mat = materialId || this.selectedMaterial;
        if (!BC.MATERIALS[mat] || !this.getAvailableMaterials().includes(mat)) {
          return { ok: false, reason: "Material not available." };
        }
        if (this.level && this.level.materialLimits && Number.isFinite(this.level.materialLimits[mat])) {
          const usage = this.getMaterialUsage();
          if ((usage[mat] || 0) >= this.level.materialLimits[mat]) {
            return { ok: false, reason: `${BC.MATERIALS[mat].fullName} limit reached.` };
          }
        }
        this._pushUndo();
        createdNode = {
          id: "n" + this.nextNodeSeq++,
          x: snapped.x,
          y: snapped.y,
          type: mat === "road" ? BC.NODE_TYPES.ROAD : mat === "cable" || mat === "rope" ? BC.NODE_TYPES.SUSPENSION : BC.NODE_TYPES.SUPPORT,
          fixed: false,
          isStart: false,
          isEnd: false
        };
        this.nodes.push(createdNode);
        if (mat === "road" && !fromNode.fixed) fromNode.type = BC.NODE_TYPES.ROAD;
        const member = this._addMemberInternal(fromNode.id, createdNode.id, mat, null);
        this._notify();
        return { ok: true, member, targetNode: createdNode, createdNode: true };
      }

      const res = this.addMember(fromNodeId, target.id, materialId);
      if (res.ok) res.targetNode = target;
      return res;
    }

    moveNode(nodeId, wx, wy, recordUndo) {
      const node = this.getNode(nodeId);
      if (!node || node.fixed) return { ok: false, reason: "Fixed anchor nodes cannot be moved." };
      const snapped = this.snapToGrid(wx, wy);
      if (snapped.x === node.x && snapped.y === node.y) return { ok: true, moved: false };
      if (!this.isInsideBuildArea(snapped.x, snapped.y)) return { ok: false, reason: "Outside construction area." };
      if (this.isPointInsideTerrain(snapped.x, snapped.y)) return { ok: false, reason: "Cannot move node inside terrain." };

      const overlap = this.nodes.find((n) => n.id !== nodeId && Math.abs(n.x - snapped.x) < 0.25 && Math.abs(n.y - snapped.y) < 0.25);
      if (overlap) return { ok: false, reason: "Another node is already at this point." };

      // Check resulting attached member lengths
      const attached = this.members.filter((m) => m.a === nodeId || m.b === nodeId);
      for (let i = 0; i < attached.length; i++) {
        const m = attached[i];
        const other = this.getNode(m.a === nodeId ? m.b : m.a);
        if (!other) continue;
        const newLen = dist(snapped.x, snapped.y, other.x, other.y);
        if (newLen > BC.MAX_MEMBER_LENGTH || newLen < BC.MIN_MEMBER_LENGTH) {
          return { ok: false, reason: "Connected segment would exceed allowed length." };
        }
      }

      if (recordUndo) this._pushUndo();
      node.x = snapped.x;
      node.y = snapped.y;
      // Recompute lengths & costs
      attached.forEach((m) => {
        const na = this.getNode(m.a);
        const nb = this.getNode(m.b);
        if (na && nb) {
          m.length = dist(na.x, na.y, nb.x, nb.y);
          m.cost = BC.computeMemberCost(m.material, m.length, m.reinforcedBy);
        }
      });
      this._notify();
      return { ok: true, moved: true };
    }

    deleteNode(nodeId) {
      const node = this.getNode(nodeId);
      if (!node) return { ok: false, reason: "Node not found." };
      if (node.fixed) return { ok: false, reason: "Fixed anchor nodes cannot be deleted." };

      this._pushUndo();
      this.members = this.members.filter((m) => m.a !== nodeId && m.b !== nodeId);
      this.nodes = this.nodes.filter((n) => n.id !== nodeId);
      if (this.selectedNodeId === nodeId) this.selectedNodeId = null;
      this.selectedMemberId = null;
      this._notify();
      return { ok: true };
    }

    deleteMember(memberId) {
      const idx = this.members.findIndex((m) => m.id === memberId);
      if (idx === -1) return { ok: false, reason: "Segment not found." };
      this._pushUndo();
      const removed = this.members[idx];
      // If reinforced road is deleted once, downgrade back to wooden road first for convenience?
      // Actually deleting the segment completely feels more direct and predictable.
      this.members.splice(idx, 1);
      // Clean up orphan player nodes? Better to leave them selectable so users can reconnect easily.
      if (this.selectedMemberId === memberId) this.selectedMemberId = null;
      this._notify();
      return { ok: true, removed };
    }

    clearBridge() {
      const hasPlayerContent = this.members.length > 0 || this.nodes.some((n) => !n.fixed);
      if (!hasPlayerContent) return false;
      this._pushUndo();
      this.members = [];
      this.nodes = this.nodes.filter((n) => n.fixed);
      this.selectedNodeId = null;
      this.selectedMemberId = null;
      this._notify();
      return true;
    }

    getTotalCost() {
      let total = 0;
      for (let i = 0; i < this.members.length; i++) {
        total += Number(this.members[i].cost) || 0;
      }
      return Math.round(total);
    }

    getRemainingBudget() {
      const budget = this.level ? Number(this.level.budget) || 0 : 0;
      return budget - this.getTotalCost();
    }

    getMaterialUsage() {
      const usage = {};
      BC.MATERIAL_ORDER.forEach((id) => {
        usage[id] = 0;
      });
      for (let i = 0; i < this.members.length; i++) {
        const m = this.members[i];
        usage[m.material] = (usage[m.material] || 0) + 1;
        if (m.reinforcedBy) {
          usage[m.reinforcedBy] = (usage[m.reinforcedBy] || 0) + 1;
        }
      }
      return usage;
    }

    getValidation() {
      if (!BC.analysis) return { valid: true, errors: [], warnings: [] };
      return BC.analysis.validateBridge(
        this.nodes,
        this.members,
        this.level,
        this.getTotalCost(),
        this.getMaterialUsage()
      );
    }

    /**
     * Loads a preset/hint bridge layout (used for guide hints or verification).
     */
    loadGuideAsBridge(guide) {
      if (!guide || !Array.isArray(guide.nodes) || !Array.isArray(guide.members)) return;
      this._pushUndo();
      this.members = [];
      this.nodes = this.nodes.filter((n) => n.fixed);
      const idMap = new Map();
      guide.nodes.forEach((gn) => {
        const existing = this.findNodeAt(gn.x, gn.y, 0.25);
        if (existing) {
          idMap.set(gn.id, existing.id);
        } else {
          const id = "n" + this.nextNodeSeq++;
          this.nodes.push({
            id,
            x: gn.x,
            y: gn.y,
            type: gn.type || BC.NODE_TYPES.SUPPORT,
            fixed: false,
            isStart: false,
            isEnd: false
          });
          idMap.set(gn.id, id);
        }
      });
      guide.members.forEach((gm) => {
        const a = idMap.get(gm.a) || gm.a;
        const b = idMap.get(gm.b) || gm.b;
        if (this.getNode(a) && this.getNode(b)) {
          this._addMemberInternal(a, b, gm.material, gm.reinforcedBy || null);
        }
      });
      this._notify();
    }

    exportBlueprint() {
      return {
        nodes: this.nodes.filter((n) => !n.fixed).map((n) => ({
          id: n.id,
          x: n.x,
          y: n.y,
          type: n.type,
          fixed: false,
          isStart: false,
          isEnd: false
        })),
        members: this.members.map((m) => ({
          id: m.id,
          a: m.a,
          b: m.b,
          material: m.material,
          reinforcedBy: m.reinforcedBy || null
        }))
      };
    }

    importBlueprint(bp) {
      const existingIds = new Set(this.nodes.map((n) => n.id));
      let maxN = this.nextNodeSeq;
      let maxM = this.nextMemberSeq;

      (bp.nodes || []).forEach((n) => {
        if (!existingIds.has(n.id) && this.isInsideBuildArea(n.x, n.y) && !this.isPointInsideTerrain(n.x, n.y)) {
          this.nodes.push({
            id: String(n.id),
            x: Number(n.x),
            y: Number(n.y),
            type: n.type || BC.NODE_TYPES.SUPPORT,
            fixed: false,
            isStart: false,
            isEnd: false
          });
          existingIds.add(String(n.id));
          const num = parseInt(String(n.id).replace(/^n/, ""), 10);
          if (Number.isFinite(num) && num >= maxN) maxN = num + 1;
        }
      });

      (bp.members || []).forEach((m) => {
        const na = this.getNode(m.a);
        const nb = this.getNode(m.b);
        if (na && nb && !this.findMemberBetween(m.a, m.b)) {
          const len = dist(na.x, na.y, nb.x, nb.y);
          if (len >= BC.MIN_MEMBER_LENGTH && len <= BC.MAX_MEMBER_LENGTH) {
            const mat = BC.MATERIALS[m.material] ? m.material : "wood";
            this.members.push({
              id: String(m.id),
              a: String(m.a),
              b: String(m.b),
              material: mat,
              reinforcedBy: m.reinforcedBy || null,
              length: len,
              cost: BC.computeMemberCost(mat, len, m.reinforcedBy)
            });
            const num = parseInt(String(m.id).replace(/^m/, ""), 10);
            if (Number.isFinite(num) && num >= maxM) maxM = num + 1;
          }
        }
      });

      this.nextNodeSeq = maxN;
      this.nextMemberSeq = maxM;
    }

    _notify() {
      if (typeof this.onChange === "function") {
        this.onChange(this);
      }
    }
  }

  BC.BridgeBuilder = BridgeBuilder;
})(window);
