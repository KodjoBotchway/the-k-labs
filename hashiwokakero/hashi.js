/**
 * hashi.js — Full Hashiwokakero (Bridges) game engine
 * No dependencies. Pure JS + SVG.
 *
 * Architecture:
 *   PUZZLES      : 9 built-in puzzles (3 easy, 3 medium, 3 hard)
 *   HashiState   : pure logical state — islands, bridges, validation
 *   HashiRenderer: SVG rendering — islands, bridges, selection, hints
 *   HashiGame    : UI wiring, timer, undo stack, hint engine
 */

'use strict';

/* ===================================================================
   1. PUZZLE DEFINITIONS
   Each puzzle: { cols, rows, islands: [{c, r, n}] }
   c = column (0-indexed), r = row (0-indexed), n = required bridges
   =================================================================== */

const PUZZLES = {

  easy: [
    // Easy 1 — 5×5, gentle intro
    {
      cols: 5, rows: 5,
      islands: [
        {c:0,r:0,n:1}, {c:2,r:0,n:2}, {c:4,r:0,n:1},
        {c:0,r:2,n:2}, {c:2,r:2,n:4}, {c:4,r:2,n:2},
        {c:0,r:4,n:1}, {c:2,r:4,n:2}, {c:4,r:4,n:1},
      ]
    },
    // Easy 2 — 6×5
    {
      cols: 6, rows: 5,
      islands: [
        {c:0,r:0,n:2}, {c:3,r:0,n:3}, {c:5,r:0,n:1},
        {c:0,r:2,n:3}, {c:2,r:2,n:2}, {c:5,r:2,n:2},
        {c:0,r:4,n:1}, {c:3,r:4,n:3}, {c:5,r:4,n:1},
      ]
    },
    // Easy 3 — 6×6
    {
      cols: 6, rows: 6,
      islands: [
        {c:0,r:0,n:2}, {c:2,r:0,n:1}, {c:5,r:0,n:2},
        {c:0,r:2,n:1},               {c:5,r:2,n:1},
        {c:0,r:4,n:3}, {c:2,r:4,n:2},{c:4,r:4,n:1},{c:5,r:4,n:2},
        {c:2,r:5,n:1},               {c:4,r:5,n:1},
      ]
    },
  ],

  medium: [
    // Medium 1 — 7×7
    {
      cols: 7, rows: 7,
      islands: [
        {c:0,r:0,n:3}, {c:2,r:0,n:2}, {c:4,r:0,n:2}, {c:6,r:0,n:2},
        {c:0,r:2,n:2},                               {c:6,r:2,n:3},
        {c:0,r:4,n:2}, {c:2,r:4,n:4}, {c:4,r:4,n:3}, {c:6,r:4,n:2},
        {c:0,r:6,n:1}, {c:2,r:6,n:2}, {c:4,r:6,n:2}, {c:6,r:6,n:1},
      ]
    },
    // Medium 2 — 7×7
    {
      cols: 7, rows: 7,
      islands: [
        {c:0,r:0,n:1}, {c:2,r:0,n:3},               {c:6,r:0,n:2},
        {c:0,r:2,n:2}, {c:2,r:2,n:2}, {c:4,r:2,n:3},{c:6,r:2,n:2},
                       {c:2,r:4,n:1}, {c:4,r:4,n:4},{c:6,r:4,n:3},
        {c:0,r:6,n:1}, {c:2,r:6,n:2}, {c:4,r:6,n:2},{c:6,r:6,n:1},
      ]
    },
    // Medium 3 — 8×7
    {
      cols: 8, rows: 7,
      islands: [
        {c:0,r:0,n:2}, {c:2,r:0,n:2}, {c:4,r:0,n:3}, {c:7,r:0,n:2},
        {c:0,r:2,n:1},                {c:4,r:2,n:2},  {c:7,r:2,n:3},
        {c:0,r:4,n:3}, {c:2,r:4,n:3}, {c:4,r:4,n:4}, {c:7,r:4,n:2},
        {c:0,r:6,n:1}, {c:2,r:6,n:2}, {c:5,r:6,n:3}, {c:7,r:6,n:1},
      ]
    },
  ],

  hard: [
    // Hard 1 — 9×9
    {
      cols: 9, rows: 9,
      islands: [
        {c:0,r:0,n:2},{c:2,r:0,n:3},{c:4,r:0,n:2},{c:6,r:0,n:3},{c:8,r:0,n:2},
        {c:0,r:2,n:3},              {c:4,r:2,n:4},              {c:8,r:2,n:3},
        {c:0,r:4,n:2},{c:2,r:4,n:4},{c:4,r:4,n:6},{c:6,r:4,n:4},{c:8,r:4,n:2},
        {c:0,r:6,n:3},              {c:4,r:6,n:4},              {c:8,r:6,n:3},
        {c:0,r:8,n:2},{c:2,r:8,n:3},{c:4,r:8,n:2},{c:6,r:8,n:3},{c:8,r:8,n:2},
      ]
    },
    // Hard 2 — 9×9, asymmetric
    {
      cols: 9, rows: 9,
      islands: [
        {c:0,r:0,n:1},{c:3,r:0,n:3},{c:6,r:0,n:2},{c:8,r:0,n:1},
        {c:0,r:2,n:2},{c:2,r:2,n:2},{c:5,r:2,n:3},{c:8,r:2,n:3},
        {c:1,r:4,n:3},{c:3,r:4,n:4},{c:6,r:4,n:4},{c:8,r:4,n:2},
        {c:0,r:6,n:2},{c:2,r:6,n:3},{c:5,r:6,n:3},{c:7,r:6,n:2},
        {c:0,r:8,n:1},{c:3,r:8,n:2},{c:6,r:8,n:3},{c:8,r:8,n:1},
      ]
    },
    // Hard 3 — 10×9
    {
      cols: 10, rows: 9,
      islands: [
        {c:0,r:0,n:2},{c:2,r:0,n:2},{c:5,r:0,n:3},{c:7,r:0,n:2},{c:9,r:0,n:1},
        {c:0,r:2,n:3},{c:2,r:2,n:3},{c:5,r:2,n:4},{c:9,r:2,n:3},
        {c:0,r:4,n:2},              {c:4,r:4,n:3},{c:7,r:4,n:4},{c:9,r:4,n:2},
        {c:0,r:6,n:3},{c:2,r:6,n:4},{c:5,r:6,n:4},{c:7,r:6,n:3},{c:9,r:6,n:2},
        {c:0,r:8,n:1},{c:2,r:8,n:2},{c:5,r:8,n:3},{c:7,r:8,n:2},{c:9,r:8,n:1},
      ]
    },
  ],
};

/* ===================================================================
   2. HASHI STATE — pure logic
   =================================================================== */

class HashiState {
  constructor(puzzle) {
    this.puzzle = puzzle;
    this.cols   = puzzle.cols;
    this.rows   = puzzle.rows;

    // islands: [{c, r, n, id}]
    this.islands = puzzle.islands.map((isl, i) => ({ ...isl, id: i }));

    // bridges: Map keyed by canonical "id1-id2" (id1 < id2) → count (0/1/2)
    this.bridges = new Map();

    // Build island lookup grid
    this._buildGrid();
  }

  _buildGrid() {
    this.grid = {}; // "c,r" → island
    this.islands.forEach(isl => {
      this.grid[`${isl.c},${isl.r}`] = isl;
    });
  }

  islandAt(c, r) { return this.grid[`${c},${r}`] || null; }

  bridgeKey(id1, id2) {
    return id1 < id2 ? `${id1}-${id2}` : `${id2}-${id1}`;
  }

  getBridgeCount(id1, id2) {
    return this.bridges.get(this.bridgeKey(id1, id2)) || 0;
  }

  setBridgeCount(id1, id2, count) {
    const key = this.bridgeKey(id1, id2);
    if (count === 0) this.bridges.delete(key);
    else this.bridges.set(key, count);
  }

  // Current bridge total touching island id
  bridgesOnIsland(id) {
    let total = 0;
    for (const [key, cnt] of this.bridges) {
      const [a, b] = key.split('-').map(Number);
      if (a === id || b === id) total += cnt;
    }
    return total;
  }

  // Are two islands valid neighbors? (same row or col, no island in between)
  // Returns null if not valid, or {dir:'H'|'V'} if valid
  getNeighborRelation(islA, islB) {
    if (islA.id === islB.id) return null;
    if (islA.c === islB.c) {
      // vertical — check no island between them
      const minR = Math.min(islA.r, islB.r);
      const maxR = Math.max(islA.r, islB.r);
      for (let r = minR+1; r < maxR; r++) {
        if (this.islandAt(islA.c, r)) return null;
      }
      return { dir: 'V' };
    }
    if (islA.r === islB.r) {
      // horizontal — check no island between them
      const minC = Math.min(islA.c, islB.c);
      const maxC = Math.max(islA.c, islB.c);
      for (let c = minC+1; c < maxC; c++) {
        if (this.islandAt(c, islA.r)) return null;
      }
      return { dir: 'H' };
    }
    return null;
  }

  // Would adding a bridge between islA and islB cross an existing bridge?
  wouldCross(islA, islB) {
    const rel = this.getNeighborRelation(islA, islB);
    if (!rel) return false;

    for (const [key, cnt] of this.bridges) {
      if (cnt === 0) continue;
      const [aid, bid] = key.split('-').map(Number);
      const a = this.islands[aid];
      const b = this.islands[bid];

      if (rel.dir === 'H') {
        // Our bridge is horizontal at row islA.r, from minC to maxC
        // Check if existing vertical bridge crosses it
        if (a.c === b.c) { // existing is vertical
          const minC = Math.min(islA.c, islB.c);
          const maxC = Math.max(islA.c, islB.c);
          const minR = Math.min(a.r, b.r);
          const maxR = Math.max(a.r, b.r);
          if (a.c > minC && a.c < maxC && islA.r > minR && islA.r < maxR) return true;
        }
      } else {
        // Our bridge is vertical at col islA.c, from minR to maxR
        if (a.r === b.r) { // existing is horizontal
          const minR = Math.min(islA.r, islB.r);
          const maxR = Math.max(islA.r, islB.r);
          const minC = Math.min(a.c, b.c);
          const maxC = Math.max(a.c, b.c);
          if (islA.c > minC && islA.c < maxC && a.r > minR && a.r < maxR) return true;
        }
      }
    }
    return false;
  }

  // Try to cycle bridge: 0→1→2→0. Returns true if placed/changed.
  cycleBridge(islA, islB) {
    const rel = this.getNeighborRelation(islA, islB);
    if (!rel) return false;

    const cur = this.getBridgeCount(islA.id, islB.id);

    if (cur === 0) {
      if (this.wouldCross(islA, islB)) return false;
      this.setBridgeCount(islA.id, islB.id, 1);
    } else if (cur === 1) {
      if (this.wouldCross(islA, islB)) {
        // Can't double — just remove
        this.setBridgeCount(islA.id, islB.id, 0);
      } else {
        this.setBridgeCount(islA.id, islB.id, 2);
      }
    } else {
      this.setBridgeCount(islA.id, islB.id, 0);
    }
    return true;
  }

  // Validation
  isIslandSatisfied(id) {
    return this.bridgesOnIsland(id) === this.islands[id].n;
  }

  isIslandOver(id) {
    return this.bridgesOnIsland(id) > this.islands[id].n;
  }

  totalBridges() {
    let t = 0;
    for (const cnt of this.bridges.values()) t += cnt;
    return t;
  }

  totalRequired() {
    return this.islands.reduce((s, isl) => s + isl.n, 0) / 2;
  }

  // Check full connectivity via BFS
  isConnected() {
    const reached = new Set();
    const queue = [0];
    reached.add(0);
    const adj = this._buildAdjacency();
    while (queue.length) {
      const id = queue.shift();
      for (const nid of (adj[id] || [])) {
        if (!reached.has(nid)) { reached.add(nid); queue.push(nid); }
      }
    }
    return reached.size === this.islands.length;
  }

  _buildAdjacency() {
    const adj = {};
    this.islands.forEach(isl => { adj[isl.id] = []; });
    for (const [key, cnt] of this.bridges) {
      if (cnt > 0) {
        const [a, b] = key.split('-').map(Number);
        adj[a].push(b);
        adj[b].push(a);
      }
    }
    return adj;
  }

  isSolved() {
    for (const isl of this.islands) {
      if (!this.isIslandSatisfied(isl.id)) return false;
    }
    return this.isConnected();
  }

  // Clone state (for undo)
  clone() {
    const s = new HashiState(this.puzzle);
    s.bridges = new Map(this.bridges);
    return s;
  }

  // Get all valid neighbors for an island
  getNeighbors(isl) {
    const neighbors = [];
    for (const other of this.islands) {
      if (other.id === isl.id) continue;
      if (this.getNeighborRelation(isl, other)) neighbors.push(other);
    }
    return neighbors;
  }

  // Simple hint: find a bridge placement that is forced
  findHint() {
    for (const isl of this.islands) {
      const needed = isl.n - this.bridgesOnIsland(isl.id);
      if (needed <= 0) continue;
      const neighbors = this.getNeighbors(isl);
      const available = neighbors.filter(nb => {
        const cur = this.getBridgeCount(isl.id, nb.id);
        if (cur >= 2) return false;
        if (cur === 0 && this.wouldCross(isl, nb)) return false;
        const nbNeeded = nb.n - this.bridgesOnIsland(nb.id);
        return nbNeeded > 0;
      });
      if (available.length === 1) {
        return { islA: isl, islB: available[0] };
      }
      if (available.length > 0 && needed === available.length * 2) {
        return { islA: isl, islB: available[0] };
      }
    }
    return null;
  }
}

/* ===================================================================
   3. SVG RENDERER
   =================================================================== */

const CELL = 64;   // px per grid cell
const R    = 22;   // island circle radius
const PAD  = 40;   // padding around grid

class HashiRenderer {
  constructor(svgEl, state) {
    this.svg   = svgEl;
    this.state = state;
    this._selected = null; // selected island id
    this._onIslandClick = null; // callback

    this._buildSVG();
  }

  get selected() { return this._selected; }

  setOnIslandClick(fn) { this._onIslandClick = fn; }

  _coords(c, r) {
    return { x: PAD + c * CELL, y: PAD + r * CELL };
  }

  _buildSVG() {
    const svg   = this.svg;
    const W     = PAD * 2 + (this.state.cols - 1) * CELL;
    const H     = PAD * 2 + (this.state.rows - 1) * CELL;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width',  W);
    svg.setAttribute('height', H);
    svg.innerHTML = '';

    // Layers (order matters for z-index)
    this._bridgeLayer = this._makeGroup('bridge-layer');
    this._islandLayer = this._makeGroup('island-layer');
    svg.appendChild(this._bridgeLayer);
    svg.appendChild(this._islandLayer);

    // Grid dots (subtle)
    for (let c = 0; c < this.state.cols; c++) {
      for (let r = 0; r < this.state.rows; r++) {
        if (!this.state.islandAt(c, r)) {
          const {x,y} = this._coords(c,r);
          const dot = document.createElementNS('http://www.w3.org/2000/svg','circle');
          dot.setAttribute('cx', x);
          dot.setAttribute('cy', y);
          dot.setAttribute('r',  2);
          dot.setAttribute('fill', 'var(--border)');
          dot.setAttribute('opacity', '0.4');
          this._bridgeLayer.appendChild(dot);
        }
      }
    }

    // Islands
    this._islandEls = {}; // id → {group, circle, text}
    for (const isl of this.state.islands) {
      const {x,y} = this._coords(isl.c, isl.r);
      const g = document.createElementNS('http://www.w3.org/2000/svg','g');
      g.setAttribute('class','island-group');
      g.style.cursor = 'pointer';

      const circle = document.createElementNS('http://www.w3.org/2000/svg','circle');
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
      circle.setAttribute('r',  R);
      circle.setAttribute('class','island-circle');

      const label = document.createElementNS('http://www.w3.org/2000/svg','text');
      label.setAttribute('x', x);
      label.setAttribute('y', y);
      label.setAttribute('class','island-label');
      label.textContent = isl.n;

      g.appendChild(circle);
      g.appendChild(label);
      this._islandLayer.appendChild(g);
      this._islandEls[isl.id] = { group:g, circle, label };

      // Click/touch
      g.addEventListener('click', () => {
        if (this._onIslandClick) this._onIslandClick(isl.id);
      });
      g.addEventListener('touchend', (e) => {
        e.preventDefault();
        if (this._onIslandClick) this._onIslandClick(isl.id);
      }, {passive:false});
    }
  }

  _makeGroup(cls) {
    const g = document.createElementNS('http://www.w3.org/2000/svg','g');
    g.setAttribute('class', cls);
    return g;
  }

  selectIsland(id) {
    this._selected = id;
    this._refreshIslands();
  }

  deselectAll() {
    this._selected = null;
    this._refreshIslands();
  }

  _refreshIslands() {
    for (const isl of this.state.islands) {
      const el = this._islandEls[isl.id];
      if (!el) continue;
      const bridgesOn = this.state.bridgesOnIsland(isl.id);
      const satisfied = bridgesOn === isl.n;
      const over      = bridgesOn > isl.n;
      const sel       = this._selected === isl.id;

      let cls = 'island-circle';
      if (sel)       cls += ' selected';
      else if (over) cls += ' error';
      else if (satisfied) cls += ' satisfied';
      el.circle.setAttribute('class', cls);
    }
  }

  // Full redraw of bridges
  refreshBridges() {
    // Clear existing bridge lines (keep dots)
    const toRemove = [...this._bridgeLayer.querySelectorAll('.bridge-line')];
    toRemove.forEach(el => el.remove());

    const OFFSET = 5; // px gap between double bridge lines

    for (const [key, cnt] of this.state.bridges) {
      if (cnt === 0) continue;
      const [aid, bid] = key.split('-').map(Number);
      const a = this.state.islands[aid];
      const b = this.state.islands[bid];
      const pa = this._coords(a.c, a.r);
      const pb = this._coords(b.c, b.r);

      if (cnt === 1) {
        this._drawLine(pa.x, pa.y, pb.x, pb.y, 'bridge-line single');
      } else {
        // Double: two parallel lines
        if (a.r === b.r) {
          // horizontal
          this._drawLine(pa.x, pa.y - OFFSET, pb.x, pb.y - OFFSET, 'bridge-line double1');
          this._drawLine(pa.x, pa.y + OFFSET, pb.x, pb.y + OFFSET, 'bridge-line double2');
        } else {
          // vertical
          this._drawLine(pa.x - OFFSET, pa.y, pb.x - OFFSET, pb.y, 'bridge-line double1');
          this._drawLine(pa.x + OFFSET, pa.y, pb.x + OFFSET, pb.y, 'bridge-line double2');
        }
      }
    }

    this._refreshIslands();
  }

  _drawLine(x1, y1, x2, y2, cls) {
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1', x1); line.setAttribute('y1', y1);
    line.setAttribute('x2', x2); line.setAttribute('y2', y2);
    line.setAttribute('class', cls);
    // Insert before islands so islands render on top
    this._bridgeLayer.appendChild(line);
  }

  flashHint(islA, islB) {
    const pa = this._coords(islA.c, islA.r);
    const pb = this._coords(islB.c, islB.r);
    const line = document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1', pa.x); line.setAttribute('y1', pa.y);
    line.setAttribute('x2', pb.x); line.setAttribute('y2', pb.y);
    line.setAttribute('stroke', 'var(--accent-primary)');
    line.setAttribute('stroke-width', '4');
    line.setAttribute('stroke-dasharray', '8 5');
    line.setAttribute('opacity', '0');
    line.style.animation = 'hintPulse 0.6s ease-in-out 4';
    line.style.opacity = '1';
    this._bridgeLayer.appendChild(line);
    setTimeout(() => line.remove(), 2600);

    // Also flash island circles
    [islA, islB].forEach(isl => {
      const el = this._islandEls[isl.id];
      if (!el) return;
      el.circle.classList.add('hint-flash');
      setTimeout(() => el.circle.classList.remove('hint-flash'), 2600);
    });
  }

  // Resize SVG to fit wrapper
  fitToWrapper(wrapper) {
    const ww = wrapper.clientWidth  - 48;
    const wh = wrapper.clientHeight - 48;
    const vb = this.svg.getAttribute('viewBox').split(' ').map(Number);
    const vbW = vb[2], vbH = vb[3];
    const scale = Math.min(ww / vbW, wh / vbH, 1.4);
    this.svg.style.width  = Math.round(vbW * scale) + 'px';
    this.svg.style.height = Math.round(vbH * scale) + 'px';
  }
}

/* ===================================================================
   4. GAME CONTROLLER
   =================================================================== */

class HashiGame {
  constructor() {
    this.currentDiff   = 'easy';
    this.currentIdx    = 0;
    this.state         = null;
    this.renderer      = null;
    this.stateHistory  = [];
    this.selectedId    = null;
    this.solved        = false;

    this.timerStart    = null;
    this.timerInterval = null;
    this.running       = false;

    this._loadPuzzle('easy', 0);
    this._bindUI();
  }

  /* ── PUZZLE LOADING ── */

  _loadPuzzle(diff, idx) {
    this.currentDiff = diff;
    this.currentIdx  = idx;
    this.stateHistory = [];
    this.selectedId   = null;
    this.solved       = false;

    this._stopTimer();
    this._resetTimerDisplay();
    document.getElementById('solved-badge').classList.remove('visible');

    const puzzle = PUZZLES[diff][idx];
    this.state    = new HashiState(puzzle);

    const svgEl   = document.getElementById('hashi-svg');
    this.renderer = new HashiRenderer(svgEl, this.state);
    this.renderer.setOnIslandClick(id => this._onIslandClick(id));
    this.renderer.refreshBridges();

    // Fit to wrapper
    const wrapper = document.getElementById('grid-wrapper');
    this.renderer.fitToWrapper(wrapper);
    window.addEventListener('resize', () => this.renderer.fitToWrapper(wrapper));

    this._updateStats();
    this._updateProgress();
  }

  /* ── ISLAND CLICK HANDLER ── */

  _onIslandClick(id) {
    if (this.solved) return;

    if (this.selectedId === null) {
      // First click: select
      this.selectedId = id;
      this.renderer.selectIsland(id);
      return;
    }

    if (this.selectedId === id) {
      // Click same island: deselect
      this.selectedId = null;
      this.renderer.deselectAll();
      return;
    }

    // Second click: try to place bridge
    const islA = this.state.islands[this.selectedId];
    const islB = this.state.islands[id];
    const rel  = this.state.getNeighborRelation(islA, islB);

    if (!rel) {
      // Not a valid neighbor — switch selection to new island
      this.selectedId = id;
      this.renderer.selectIsland(id);
      return;
    }

    // Save state for undo
    this.stateHistory.push(this.state.clone());

    const placed = this.state.cycleBridge(islA, islB);
    if (!placed) {
      this.stateHistory.pop();
      this._showToast('Bridge would cross another');
    } else {
      if (!this.running) this._startTimer();
      this.renderer.refreshBridges();
      this._updateStats();
      this._updateProgress();
      if (this.state.isSolved()) this._onSolved();
    }

    // Keep selection on first island for quick multi-bridge placement
    this.renderer.selectIsland(this.selectedId);
  }

  /* ── ACTIONS ── */

  undo() {
    if (this.stateHistory.length === 0) return;
    this.state = this.stateHistory.pop();
    this.renderer.state = this.state;
    this.renderer.refreshBridges();
    this._updateStats();
    this._updateProgress();
    this.solved = false;
    document.getElementById('solved-badge').classList.remove('visible');
  }

  clear() {
    if (this.state.totalBridges() === 0) return;
    this.stateHistory.push(this.state.clone());
    this.state.bridges.clear();
    this.renderer.refreshBridges();
    this._updateStats();
    this._updateProgress();
    this.solved = false;
    document.getElementById('solved-badge').classList.remove('visible');
    this._showToast('Bridges cleared');
  }

  hint() {
    const h = this.state.findHint();
    if (!h) { this._showToast('No obvious hint found — keep thinking!'); return; }
    this.renderer.flashHint(h.islA, h.islB);
    this._showToast(`Try: Island ${h.islA.n} ↔ Island ${h.islB.n}`);
  }

  /* ── WIN ── */

  _onSolved() {
    this.solved = true;
    this._stopTimer();
    document.getElementById('solved-badge').classList.add('visible');
    this._showToast('🎉 Puzzle solved!');
  }

  /* ── STATS & PROGRESS ── */

  _updateStats() {
    const total    = this.state.totalBridges();
    const required = this.state.totalRequired();
    document.getElementById('stat-bridges').textContent   = total;
    document.getElementById('stat-remaining').textContent = Math.max(0, required - total);
  }

  _updateProgress() {
    const container = document.getElementById('island-progress');
    container.innerHTML = '';
    for (const isl of this.state.islands) {
      const on   = this.state.bridgesOnIsland(isl.id);
      const done = on === isl.n;
      const over = on > isl.n;
      const row  = document.createElement('div');
      row.className = 'prog-row' + (done ? ' done' : over ? ' over' : '');
      row.innerHTML = `
        <div class="prog-dot${done ? ' done' : over ? ' over' : ''}"></div>
        <span>Island (${isl.c},${isl.r})</span>
        <span>${on}/${isl.n}</span>
      `;
      container.appendChild(row);
    }
  }

  /* ── TIMER ── */

  _startTimer() {
    this.running    = true;
    this.timerStart = Date.now();
    this.timerInterval = setInterval(() => this._tickTimer(), 200);
  }

  _stopTimer() {
    clearInterval(this.timerInterval);
    this.running = false;
  }

  _resetTimerDisplay() {
    clearInterval(this.timerInterval);
    this.running    = false;
    this.timerStart = null;
    document.getElementById('stat-time').textContent = '0:00';
  }

  _tickTimer() {
    if (!this.timerStart) return;
    const s  = Math.floor((Date.now() - this.timerStart) / 1000);
    const m  = Math.floor(s / 60);
    const ss = String(s % 60).padStart(2, '0');
    document.getElementById('stat-time').textContent = `${m}:${ss}`;
  }

  /* ── UI BINDING ── */

  _bindUI() {
    // Difficulty tabs
    document.querySelectorAll('.diff-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.diff-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const diff = tab.dataset.diff;
        document.getElementById('puzzle-select').value = '0';
        this._loadPuzzle(diff, 0);
      });
    });

    // Puzzle selector
    document.getElementById('puzzle-select').addEventListener('change', e => {
      this._loadPuzzle(this.currentDiff, parseInt(e.target.value));
    });

    // Buttons
    document.getElementById('btn-hint').addEventListener('click',  () => this.hint());
    document.getElementById('btn-undo').addEventListener('click',  () => this.undo());
    document.getElementById('btn-clear').addEventListener('click', () => this.clear());

    // Keyboard
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const key = e.key.toUpperCase();
      const ctrl = e.ctrlKey || e.metaKey;

      if ((ctrl && key === 'Z') || key === 'Z') { e.preventDefault(); this.undo(); return; }
      if (key === 'H')   { e.preventDefault(); this.hint();  return; }
      if (key === 'C')   { e.preventDefault(); this.clear(); return; }
      if (key === 'ESCAPE') {
        this.selectedId = null;
        this.renderer.deselectAll();
      }
    });
  }

  /* ── TOAST ── */

  _showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }
}

/* ===================================================================
   5. BOOT
   =================================================================== */

window.addEventListener('load', () => {
  window._hashi = new HashiGame();
});
