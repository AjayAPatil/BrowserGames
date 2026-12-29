/* ============================================================================
   Bridge Constructor — Mouse, Touch, Pinch-Zoom, Pan & Keyboard Controller
   Supports:
     - Tap/click empty grid point to create node
     - Drag from node to another node or empty grid point to connect
     - Tap-node -> tap-second-node (smooth mobile workflow)
     - Move non-fixed nodes (Select/Move tool)
     - Delete tool / right-click delete on desktop
     - One-finger pan in Pan tool or dragging empty space far from nodes
     - Two-finger pinch-zoom & pan on Android/iOS touchscreens
     - Mouse wheel zoom anchored at cursor
     - Full keyboard shortcuts (Ctrl+Z, Ctrl+Y, Delete, Space, R, Escape)
   ============================================================================ */
(function (root) {
  "use strict";

  const BC = (root.BC = root.BC || {});

  class ConstructionTools {
    constructor(canvas, renderer, builder, callbacks) {
      this.canvas = canvas;
      this.renderer = renderer;
      this.builder = builder;
      this.cb = callbacks || {};

      this.tool = "build"; // build | move | delete | pan
      this.locked = false; // true during simulation
      this.activePointers = new Map();
      this.dragState = null; // { mode: "connect"|"move"|"pan", startNode, startScreen, ... }
      this.pinchState = null;
      this.hoverWorld = null;
      this.hoveredNodeId = null;
      this.hoveredMemberId = null;
      this.dragPreview = null;

      this._onPointerDown = this._onPointerDown.bind(this);
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onPointerUp = this._onPointerUp.bind(this);
      this._onWheel = this._onWheel.bind(this);
      this._onContextMenu = this._onContextMenu.bind(this);
      this._onKeyDown = this._onKeyDown.bind(this);

      this.canvas.addEventListener("pointerdown", this._onPointerDown);
      root.addEventListener("pointermove", this._onPointerMove);
      root.addEventListener("pointerup", this._onPointerUp);
      root.addEventListener("pointercancel", this._onPointerUp);
      this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
      this.canvas.addEventListener("contextmenu", this._onContextMenu);
      root.addEventListener("keydown", this._onKeyDown);
    }

    destroy() {
      this.canvas.removeEventListener("pointerdown", this._onPointerDown);
      root.removeEventListener("pointermove", this._onPointerMove);
      root.removeEventListener("pointerup", this._onPointerUp);
      root.removeEventListener("pointercancel", this._onPointerUp);
      this.canvas.removeEventListener("wheel", this._onWheel);
      this.canvas.removeEventListener("contextmenu", this._onContextMenu);
      root.removeEventListener("keydown", this._onKeyDown);
    }

    setTool(tool) {
      this.tool = tool;
      this.dragState = null;
      this.dragPreview = null;
      this.canvas.style.cursor = tool === "pan" ? "grab" : tool === "delete" ? "crosshair" : tool === "move" ? "move" : "crosshair";
      this._emitRender();
    }

    setLocked(locked) {
      this.locked = Boolean(locked);
      this.dragState = null;
      this.dragPreview = null;
    }

    _getLocalPos(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    _hitRadiusPx(baseWorldRadius) {
      // Generous minimum touch target (at least 22px on mobile)
      const minWorld = 24 / Math.max(12, this.renderer.zoom);
      return Math.max(baseWorldRadius, minWorld);
    }

    _onPointerDown(e) {
      if (BC.audio) BC.audio.unlock();
      const pos = this._getLocalPos(e);
      this.activePointers.set(e.pointerId, pos);
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // ignore synthetic events
      }

      // Two-finger pinch zoom / pan
      if (this.activePointers.size === 2) {
        this.dragState = null;
        this.dragPreview = null;
        const pts = Array.from(this.activePointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        this.pinchState = {
          startDist: Math.max(10, d),
          startZoom: this.renderer.zoom,
          startMid: mid,
          startCamX: this.renderer.camX,
          startCamY: this.renderer.camY
        };
        return;
      }

      if (this.activePointers.size > 2) return;

      const world = this.renderer.screenToWorld(pos.x, pos.y);
      const nodeHitR = this._hitRadiusPx(BC.NODE_HIT_RADIUS);
      const memberHitR = this._hitRadiusPx(BC.MEMBER_HIT_RADIUS);

      // Middle click or Shift/Pan tool pans camera (works even during simulation!)
      if (e.button === 1 || this.tool === "pan") {
        this.dragState = {
          mode: "pan",
          pointerId: e.pointerId,
          startScreen: pos,
          startCamX: this.renderer.camX,
          startCamY: this.renderer.camY
        };
        return;
      }

      // During simulation, allow tapping beams to inspect live stress!
      if (this.locked) {
        if (this.cb.onInspectPoint) {
          this.cb.onInspectPoint(world.x, world.y, memberHitR);
        }
        return;
      }

      // Right-click quick delete on desktop
      if (e.button === 2) {
        const hitNode = this.builder.findNodeAt(world.x, world.y, nodeHitR);
        if (hitNode && !hitNode.fixed) {
          this.builder.deleteNode(hitNode.id);
          if (BC.audio) BC.audio.playDelete();
          this._notifyToast("Deleted node");
        } else {
          const hitM = this.builder.findMemberAt(world.x, world.y, memberHitR);
          if (hitM) {
            this.builder.deleteMember(hitM.id);
            if (BC.audio) BC.audio.playDelete();
            this._notifyToast("Deleted segment");
          }
        }
        this._emitRender();
        return;
      }

      // Delete tool
      if (this.tool === "delete") {
        const hitM = this.builder.findMemberAt(world.x, world.y, memberHitR);
        const hitNode = this.builder.findNodeAt(world.x, world.y, nodeHitR);
        if (hitM && (!hitNode || hitNode.fixed)) {
          this.builder.deleteMember(hitM.id);
          if (BC.audio) BC.audio.playDelete();
        } else if (hitNode && !hitNode.fixed) {
          this.builder.deleteNode(hitNode.id);
          if (BC.audio) BC.audio.playDelete();
        } else if (hitM) {
          this.builder.deleteMember(hitM.id);
          if (BC.audio) BC.audio.playDelete();
        }
        this._emitRender();
        return;
      }

      // Select / Move tool
      if (this.tool === "move") {
        const hitNode = this.builder.findNodeAt(world.x, world.y, nodeHitR);
        if (hitNode) {
          this.builder.selectedNodeId = hitNode.id;
          this.builder.selectedMemberId = null;
          if (!hitNode.fixed) {
            this.dragState = {
              mode: "move",
              pointerId: e.pointerId,
              nodeId: hitNode.id,
              movedOnce: false
            };
          }
          if (this.cb.onSelect) this.cb.onSelect({ node: hitNode, member: null });
          this._emitRender();
          return;
        }
        const hitM = this.builder.findMemberAt(world.x, world.y, memberHitR);
        if (hitM) {
          this.builder.selectedMemberId = hitM.id;
          this.builder.selectedNodeId = null;
          if (this.cb.onSelect) this.cb.onSelect({ node: null, member: hitM });
          this._emitRender();
          return;
        }
        this.builder.selectedNodeId = null;
        this.builder.selectedMemberId = null;
        this.dragState = {
          mode: "pan",
          pointerId: e.pointerId,
          startScreen: pos,
          startCamX: this.renderer.camX,
          startCamY: this.renderer.camY
        };
        if (this.cb.onSelect) this.cb.onSelect({ node: null, member: null });
        this._emitRender();
        return;
      }

      // Build tool (default)
      const hitNode = this.builder.findNodeAt(world.x, world.y, nodeHitR);
      if (hitNode) {
        this.dragState = {
          mode: "connect",
          pointerId: e.pointerId,
          startNode: hitNode,
          startScreen: pos,
          didDrag: false
        };
        this.dragPreview = {
          fromX: hitNode.x,
          fromY: hitNode.y,
          toX: hitNode.x,
          toY: hitNode.y,
          valid: true
        };
        this._emitRender();
        return;
      }

      // Tap existing member in build mode: if reinforcing material selected (Steel/Concrete on Road), reinforce immediately!
      const hitM = this.builder.findMemberAt(world.x, world.y, memberHitR * 0.75);
      if (hitM && hitM.material === "road" && BC.MATERIALS[this.builder.selectedMaterial].canReinforceRoad) {
        const res = this.builder.addMember(hitM.a, hitM.b, this.builder.selectedMaterial);
        if (res.ok) {
          if (BC.audio) BC.audio.playBeamConnect(this.builder.selectedMaterial);
          this._notifyToast(`Reinforced road with ${BC.MATERIALS[this.builder.selectedMaterial].label}`);
          this._emitRender();
          return;
        }
      }

      // If another node was previously selected and user taps empty grid point -> connect seamlessly!
      const snapped = this.builder.snapToGrid(world.x, world.y);
      this.dragState = {
        mode: "tapOrPan",
        pointerId: e.pointerId,
        startScreen: pos,
        startWorld: world,
        snapped,
        startCamX: this.renderer.camX,
        startCamY: this.renderer.camY,
        didPan: false
      };
    }

    _onPointerMove(e) {
      const pos = this._getLocalPos(e);
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, pos);
      }

      // Pinch zoom & pan
      if (this.pinchState && this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        const scale = d / this.pinchState.startDist;
        this.renderer.zoom = Math.max(this.renderer.minZoom, Math.min(this.renderer.maxZoom, this.pinchState.startZoom * scale));
        this.renderer.camX = this.pinchState.startCamX - (mid.x - this.pinchState.startMid.x) / this.renderer.zoom;
        this.renderer.camY = this.pinchState.startCamY + (mid.y - this.pinchState.startMid.y) / this.renderer.zoom;
        this.renderer.clampCamera(this.builder.level);
        this._emitRender();
        return;
      }

      const world = this.renderer.screenToWorld(pos.x, pos.y);
      this.hoverWorld = this.builder.snapToGrid(world.x, world.y);

      if (!this.dragState) {
        if (!this.locked) {
          const hitNode = this.builder.findNodeAt(world.x, world.y, BC.NODE_HIT_RADIUS);
          const hitM = !hitNode ? this.builder.findMemberAt(world.x, world.y, BC.MEMBER_HIT_RADIUS) : null;
          this.hoveredNodeId = hitNode ? hitNode.id : null;
          this.hoveredMemberId = hitM ? hitM.id : null;
        }
        return;
      }

      if (this.dragState.pointerId !== e.pointerId) return;

      if (this.dragState.mode === "pan") {
        this.renderer.camX = this.dragState.startCamX - (pos.x - this.dragState.startScreen.x) / this.renderer.zoom;
        this.renderer.camY = this.dragState.startCamY + (pos.y - this.dragState.startScreen.y) / this.renderer.zoom;
        this.renderer.clampCamera(this.builder.level);
        this._emitRender();
        return;
      }

      if (this.dragState.mode === "tapOrPan") {
        const moved = Math.hypot(pos.x - this.dragState.startScreen.x, pos.y - this.dragState.startScreen.y);
        if (moved > 10) {
          this.dragState.didPan = true;
          this.renderer.camX = this.dragState.startCamX - (pos.x - this.dragState.startScreen.x) / this.renderer.zoom;
          this.renderer.camY = this.dragState.startCamY + (pos.y - this.dragState.startScreen.y) / this.renderer.zoom;
          this.renderer.clampCamera(this.builder.level);
          this._emitRender();
        }
        return;
      }

      if (this.dragState.mode === "move") {
        const res = this.builder.moveNode(this.dragState.nodeId, world.x, world.y, !this.dragState.movedOnce);
        if (res.ok && res.moved) {
          this.dragState.movedOnce = true;
          this._emitRender();
        }
        return;
      }

      if (this.dragState.mode === "connect") {
        const moved = Math.hypot(pos.x - this.dragState.startScreen.x, pos.y - this.dragState.startScreen.y);
        if (moved > 8) this.dragState.didDrag = true;
        const snapNode = this.builder.findNodeAt(world.x, world.y, BC.SNAP_RADIUS);
        const target = snapNode ? { x: snapNode.x, y: snapNode.y } : this.builder.snapToGrid(world.x, world.y);
        const valid = this.builder.isInsideBuildArea(target.x, target.y) && !this.builder.isPointInsideTerrain(target.x, target.y);
        this.dragPreview = {
          fromX: this.dragState.startNode.x,
          fromY: this.dragState.startNode.y,
          toX: target.x,
          toY: target.y,
          valid
        };
        this._emitRender();
      }
    }

    _onPointerUp(e) {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.pinchState = null;
      }

      const ds = this.dragState;
      if (!ds || ds.pointerId !== e.pointerId) return;
      this.dragState = null;
      this.dragPreview = null;

      if (this.locked) return;

      const pos = this._getLocalPos(e);
      const world = this.renderer.screenToWorld(pos.x, pos.y);

      if (ds.mode === "connect") {
        if (ds.didDrag) {
          const res = this.builder.connectNodeToPoint(ds.startNode.id, world.x, world.y, this.builder.selectedMaterial);
          if (res.ok) {
            if (BC.audio) BC.audio.playBeamConnect(this.builder.selectedMaterial);
            this.builder.selectedNodeId = res.targetNode ? res.targetNode.id : ds.startNode.id;
            this.builder.selectedMemberId = res.member ? res.member.id : null;
            if (res.reinforced) this._notifyToast(`Reinforced road with ${BC.MATERIALS[this.builder.selectedMaterial].label}`);
          } else if (res.reason) {
            if (BC.audio) BC.audio.playError();
            this._notifyToast(res.reason);
          }
        } else {
          // Click/tap without drag: toggle selection or connect from previously selected node!
          const prevSel = this.builder.selectedNodeId;
          if (prevSel && prevSel !== ds.startNode.id) {
            const res = this.builder.addMember(prevSel, ds.startNode.id, this.builder.selectedMaterial);
            if (res.ok) {
              if (BC.audio) BC.audio.playBeamConnect(this.builder.selectedMaterial);
              this.builder.selectedNodeId = ds.startNode.id;
              this.builder.selectedMemberId = res.member.id;
            } else {
              this.builder.selectedNodeId = ds.startNode.id;
              this._notifyToast(res.reason || "");
            }
          } else {
            this.builder.selectedNodeId = prevSel === ds.startNode.id ? null : ds.startNode.id;
            this.builder.selectedMemberId = null;
          }
        }
        if (this.cb.onSelect) {
          this.cb.onSelect({
            node: this.builder.getNode(this.builder.selectedNodeId),
            member: this.builder.getMember(this.builder.selectedMemberId)
          });
        }
        this._emitRender();
        return;
      }

      if (ds.mode === "tapOrPan" && !ds.didPan) {
        // Did user click a member? Select it to inspect!
        const hitM = this.builder.findMemberAt(world.x, world.y, BC.MEMBER_HIT_RADIUS * 0.85);
        if (hitM) {
          this.builder.selectedMemberId = hitM.id;
          this.builder.selectedNodeId = null;
          if (this.cb.onSelect) this.cb.onSelect({ node: null, member: hitM });
          this._emitRender();
          return;
        }
        // Otherwise create a new node at snapped point (and connect from selected node if within range!)
        const res = this.builder.addNode(ds.snapped.x, ds.snapped.y);
        if (res.ok) {
          if (BC.audio) BC.audio.playNodePlace();
          this.builder.selectedNodeId = res.node.id;
          this.builder.selectedMemberId = null;
          if (this.cb.onSelect) this.cb.onSelect({ node: res.node, member: null });
        } else if (res.reason) {
          if (BC.audio) BC.audio.playError();
          this._notifyToast(res.reason);
        }
        this._emitRender();
      }
    }

    _onWheel(e) {
      e.preventDefault();
      const pos = this._getLocalPos(e);
      const before = this.renderer.screenToWorld(pos.x, pos.y);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.renderer.zoom = Math.max(this.renderer.minZoom, Math.min(this.renderer.maxZoom, this.renderer.zoom * factor));
      const after = this.renderer.screenToWorld(pos.x, pos.y);
      this.renderer.camX += before.x - after.x;
      this.renderer.camY += before.y - after.y;
      this.renderer.clampCamera(this.builder.level);
      this._emitRender();
    }

    _onContextMenu(e) {
      e.preventDefault();
    }

    _onKeyDown(e) {
      if (this.cb.onKeyDown && this.cb.onKeyDown(e)) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (!this.locked && this.builder.undo()) {
          e.preventDefault();
          if (BC.audio) BC.audio.playDelete();
          this._emitRender();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))) {
        if (!this.locked && this.builder.redo()) {
          e.preventDefault();
          if (BC.audio) BC.audio.playNodePlace();
          this._emitRender();
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (!this.locked) {
          if (this.builder.selectedMemberId) {
            e.preventDefault();
            this.builder.deleteMember(this.builder.selectedMemberId);
            if (BC.audio) BC.audio.playDelete();
            this._emitRender();
          } else if (this.builder.selectedNodeId) {
            const n = this.builder.getNode(this.builder.selectedNodeId);
            if (n && !n.fixed) {
              e.preventDefault();
              this.builder.deleteNode(n.id);
              if (BC.audio) BC.audio.playDelete();
              this._emitRender();
            }
          }
        }
      } else if (e.key === "Escape") {
        this.builder.selectedNodeId = null;
        this.builder.selectedMemberId = null;
        this.dragState = null;
        this.dragPreview = null;
        if (this.cb.onSelect) this.cb.onSelect({ node: null, member: null });
        this._emitRender();
      }
    }

    _notifyToast(msg) {
      if (msg && this.cb.onToast) this.cb.onToast(msg);
    }

    _emitRender() {
      if (this.cb.onDirty) this.cb.onDirty();
    }
  }

  BC.ConstructionTools = ConstructionTools;
})(window);
