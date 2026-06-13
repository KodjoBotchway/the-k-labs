/**
 * cube.js — Full Rubik's Cube engine
 * Three.js r128 · No external dependencies beyond Three.js
 *
 * Architecture:
 *  - CubeState   : pure logical 6-face color state + move application
 *  - CubeRenderer: Three.js scene, cubie meshes, animation queue
 *  - Game        : UI wiring, timer, stats, undo, scramble
 */

'use strict';

/* ===================================================================
   0. CONSTANTS
   =================================================================== */

const FACE_COLORS = {
  U: 0xffffff,  // White  — top
  D: 0xf0e030,  // Yellow — bottom
  F: 0x00a020,  // Green  — front
  B: 0x0050c0,  // Blue   — back
  L: 0xff6010,  // Orange — left
  R: 0xdd1010,  // Red    — right
};

// Face sticker layout in a flat 9-element array, indices 0–8:
//  0 1 2
//  3 4 5
//  6 7 8
// Rotation of a face CW permutes: [6,3,0,7,4,1,8,5,2]
const CW_PERM = [6,3,0,7,4,1,8,5,2];

// For each move, which face rotates and which adjacent stickers cycle.
// Adjacent stickers are given as [face, [i0,i1,i2]] groups that cycle CW.
const MOVE_DEF = {
  U: {
    face:'U', cw:true,
    adj:[ ['B',[2,1,0]], ['R',[0,1,2]], ['F',[0,1,2]], ['L',[0,1,2]] ]
  },
  D: {
    face:'D', cw:true,
    adj:[ ['F',[6,7,8]], ['R',[6,7,8]], ['B',[8,7,6]], ['L',[6,7,8]] ]
  },
  F: {
    face:'F', cw:true,
    adj:[ ['U',[6,7,8]], ['R',[0,3,6]], ['D',[2,1,0]], ['L',[8,5,2]] ]
  },
  B: {
    face:'B', cw:true,
    adj:[ ['U',[2,1,0]], ['L',[0,3,6]], ['D',[6,7,8]], ['R',[8,5,2]] ]
  },
  L: {
    face:'L', cw:true,
    adj:[ ['U',[0,3,6]], ['F',[0,3,6]], ['D',[0,3,6]], ['B',[8,5,2]] ]
  },
  R: {
    face:'R', cw:true,
    adj:[ ['U',[8,5,2]], ['B',[0,3,6]], ['D',[8,5,2]], ['F',[8,5,2]] ]
  },
};

const ALL_MOVES = ['U','D','F','B','L','R','M','E','S','X','Y','Z'];

/* ===================================================================
   1. CUBE STATE (pure logic)
   =================================================================== */

class CubeState {
  constructor() { this.reset(); }

  reset() {
    // Each face: array of 9 face-name chars
    this.faces = {
      U: Array(9).fill('U'),
      D: Array(9).fill('D'),
      F: Array(9).fill('F'),
      B: Array(9).fill('B'),
      L: Array(9).fill('L'),
      R: Array(9).fill('R'),
    };
  }

  clone() {
    const s = new CubeState();
    for (const f of Object.keys(this.faces))
      s.faces[f] = [...this.faces[f]];
    return s;
  }

  isSolved() {
    for (const [, arr] of Object.entries(this.faces))
      if (arr.some(c => c !== arr[0])) return false;
    return true;
  }

  // Apply a move string like 'U', "U'", 'U2'
  applyMove(mv) {
    const base = mv.replace(/[2']/g,'');
    const prime = mv.includes("'");
    const double = mv.includes('2');
    const times = double ? 2 : 1;
    const dir = prime ? -1 : 1;

    for (let t = 0; t < times; t++) {
      if      (base==='X') { this._rotateX(dir); }
      else if (base==='Y') { this._rotateY(dir); }
      else if (base==='Z') { this._rotateZ(dir); }
      else if (base==='M') { this._sliceM(dir); }
      else if (base==='E') { this._sliceE(dir); }
      else if (base==='S') { this._sliceS(dir); }
      else {
        const def = MOVE_DEF[base];
        if (!def) return;
        const cwTimes = ((dir === 1 ? 1 : 3) % 4);
        for (let i=0; i<cwTimes; i++) this._applyFaceCW(def);
      }
    }
  }

  _rotateFaceCW(face) {
    const f = this.faces[face];
    const nxt = Array(9);
    CW_PERM.forEach((from,to) => nxt[to] = f[from]);
    this.faces[face] = nxt;
  }
  _rotateFaceCCW(face) { this._rotateFaceCW(face); this._rotateFaceCW(face); this._rotateFaceCW(face); }

  _applyFaceCW(def) {
    this._rotateFaceCW(def.face);
    // adj cycle: last ← third ← second ← first ← last
    const saved = def.adj[3][1].map(i => this.faces[def.adj[3][0]][i]);
    for (let a=3; a>0; a--) {
      const [toFace, toIdx] = def.adj[a];
      const [fromFace, fromIdx] = def.adj[a-1];
      toIdx.forEach((i,k) => this.faces[toFace][i] = this.faces[fromFace][fromIdx[k]]);
    }
    def.adj[0][1].forEach((i,k) => this.faces[def.adj[0][0]][i] = saved[k]);
  }

  _sliceM(dir) { // Between L and R (moves like L)
    const d = dir === 1 ? 1 : -1;
    const applyLike = (n) => {
      const def = MOVE_DEF['L'];
      if (n>0) this._applyFaceCW(def);
      else { this._applyFaceCW(def); this._applyFaceCW(def); this._applyFaceCW(def); }
    };
    // M slice: U[1,4,7] → F[1,4,7] → D[1,4,7] → B[7,4,1] cycle
    const cycle = [
      ['U',[1,4,7]],
      ['F',[1,4,7]],
      ['D',[1,4,7]],
      ['B',[7,4,1]],
    ];
    this._cycleSlice(cycle, dir);
  }

  _sliceE(dir) { // Between U and D (moves like D)
    const cycle = [
      ['F',[3,4,5]],
      ['R',[3,4,5]],
      ['B',[5,4,3]],
      ['L',[3,4,5]],
    ];
    this._cycleSlice(cycle, dir);
  }

  _sliceS(dir) { // Between F and B (moves like F)
    const cycle = [
      ['U',[3,4,5]],
      ['R',[1,4,7]],
      ['D',[5,4,3]],
      ['L',[7,4,1]],
    ];
    this._cycleSlice(cycle, dir);
  }

  _cycleSlice(cycle, dir) {
    if (dir === 1) {
      const saved = cycle[3][1].map(i => this.faces[cycle[3][0]][i]);
      for (let a=3; a>0; a--) {
        const [tf,ti] = cycle[a];
        const [ff,fi] = cycle[a-1];
        ti.forEach((i,k) => this.faces[tf][i] = this.faces[ff][fi[k]]);
      }
      cycle[0][1].forEach((i,k) => this.faces[cycle[0][0]][i] = saved[k]);
    } else {
      const saved = cycle[0][1].map(i => this.faces[cycle[0][0]][i]);
      for (let a=0; a<3; a++) {
        const [tf,ti] = cycle[a];
        const [ff,fi] = cycle[a+1];
        ti.forEach((i,k) => this.faces[tf][i] = this.faces[ff][fi[k]]);
      }
      cycle[3][1].forEach((i,k) => this.faces[cycle[3][0]][i] = saved[k]);
    }
  }

  _rotateX(dir) { // Rotate whole cube around X (like R)
    if (dir===1) {
      this._applyFaceCW(MOVE_DEF['R']);
      this._rotateFaceCW('R');
      this._applyFaceCW(MOVE_DEF['L']);
      this._rotateFaceCCW('L');
      this._sliceM(-1);
    } else {
      this._applyFaceCW(MOVE_DEF['L']);
      this._rotateFaceCW('L');
      this._applyFaceCW(MOVE_DEF['R']);
      this._rotateFaceCCW('R');
      this._sliceM(1);
    }
  }

  _rotateY(dir) {
    if (dir===1) {
      this._applyFaceCW(MOVE_DEF['U']);
      this._rotateFaceCW('U');
      this._applyFaceCW(MOVE_DEF['D']);
      this._rotateFaceCCW('D');
      this._sliceE(-1);
    } else {
      this._applyFaceCW(MOVE_DEF['D']);
      this._rotateFaceCW('D');
      this._applyFaceCW(MOVE_DEF['U']);
      this._rotateFaceCCW('U');
      this._sliceE(1);
    }
  }

  _rotateZ(dir) {
    if (dir===1) {
      this._applyFaceCW(MOVE_DEF['F']);
      this._rotateFaceCW('F');
      this._applyFaceCW(MOVE_DEF['B']);
      this._rotateFaceCCW('B');
      this._sliceS(1);
    } else {
      this._applyFaceCW(MOVE_DEF['B']);
      this._rotateFaceCW('B');
      this._applyFaceCW(MOVE_DEF['F']);
      this._rotateFaceCCW('F');
      this._sliceS(-1);
    }
  }
}

/* ===================================================================
   2. THREE.JS RENDERER
   =================================================================== */

class CubeRenderer {
  constructor(canvas, state) {
    this.canvas  = canvas;
    this.state   = state;
    this.animQ   = [];   // queue of pending animations
    this.animating = false;
    this.ANIM_DURATION = 180; // ms per move

    this._buildScene();
    this._buildCube();
    this._initOrbit();
    this._loop();
  }

  _buildScene() {
    const w = this.canvas.clientWidth  || 600;
    const h = this.canvas.clientHeight || 500;

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias:true, alpha:true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, w/h, 0.1, 100);
    this.camera.position.set(5, 4.5, 6);
    this.camera.lookAt(0,0,0);

    // Lights
    const amb = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(8, 12, 10);
    dir.castShadow = true;
    this.scene.add(dir);
    const fill = new THREE.DirectionalLight(0xffffff, 0.25);
    fill.position.set(-6,-4,-6);
    this.scene.add(fill);

    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    const wrap = this.canvas.parentElement;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    this.camera.aspect = w/h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // Each cubie is a group containing 6 sticker planes + a black body
  _buildCube() {
    this.cubies = {}; // key: "x,y,z"
    this.cubeGroup = new THREE.Group();
    this.scene.add(this.cubeGroup);

    const GAP = 1.05;
    for (let x=-1; x<=1; x++) {
      for (let y=-1; y<=1; y++) {
        for (let z=-1; z<=1; z++) {
          const cubie = this._makeCubie(x, y, z);
          cubie.position.set(x*GAP, y*GAP, z*GAP);
          this.cubeGroup.add(cubie);
          this.cubies[`${x},${y},${z}`] = cubie;
        }
      }
    }
  }

  _makeCubie(x, y, z) {
    const group = new THREE.Group();
    const BODY_SIZE = 0.92;
    const STICKER_SIZE = 0.82;
    const STICKER_OFFSET = 0.461;

    // Black body
    const bodyGeo = new THREE.BoxGeometry(BODY_SIZE, BODY_SIZE, BODY_SIZE);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    group.add(new THREE.Mesh(bodyGeo, bodyMat));

    // Rounded stickers: simple plane slightly above face
    const stickerGeo = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE);

    const addSticker = (color, rotX, rotY, ox, oy, oz) => {
      const mat = new THREE.MeshLambertMaterial({
        color, side:THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(stickerGeo, mat);
      mesh.rotation.set(rotX, rotY, 0);
      mesh.position.set(ox, oy, oz);
      group.add(mesh);
    };

    if (z ===  1) addSticker(FACE_COLORS.F,  0, 0,            0, 0,  STICKER_OFFSET);
    if (z === -1) addSticker(FACE_COLORS.B,  0, Math.PI,      0, 0, -STICKER_OFFSET);
    if (x ===  1) addSticker(FACE_COLORS.R,  0, Math.PI/2,    STICKER_OFFSET, 0, 0);
    if (x === -1) addSticker(FACE_COLORS.L,  0, -Math.PI/2,  -STICKER_OFFSET, 0, 0);
    if (y ===  1) addSticker(FACE_COLORS.U, -Math.PI/2, 0,    0,  STICKER_OFFSET, 0);
    if (y === -1) addSticker(FACE_COLORS.D,  Math.PI/2, 0,    0, -STICKER_OFFSET, 0);

    // Store original cubie coords for move identification
    group.userData = { cx:x, cy:y, cz:z };
    return group;
  }

  // Update sticker colors from logical state
  updateColors() {
    // Map logical face stickers → cubie sticker positions
    // Face sticker index layout (row-major, viewed from outside):
    //  0 1 2
    //  3 4 5
    //  6 7 8

    // For each face, iterate 9 stickers and set color on the right cubie
    const set = (cubieName, faceName, color) => {
      const cubie = this.cubies[cubieName];
      if (!cubie) return;
      const mat = this._getStickerMat(cubie, faceName);
      if (mat) mat.color.setHex(color);
    };

    const { faces } = this.state;

    // U face (y=1): viewed from top, x: -1→1 (left→right), z: 1→-1 (front→back)
    const uPos = [[-1,1,1],  [0,1,1],  [1,1,1],
                  [-1,1,0],  [0,1,0],  [1,1,0],
                  [-1,1,-1], [0,1,-1], [1,1,-1]];
    faces.U.forEach((fc,i) => set(uPos[i].join(','), 'U', FACE_COLORS[fc]));

    // D face (y=-1): viewed from bottom, x: -1→1, z: -1→1
    const dPos = [[-1,-1,-1],[0,-1,-1],[1,-1,-1],
                  [-1,-1,0], [0,-1,0], [1,-1,0],
                  [-1,-1,1], [0,-1,1], [1,-1,1]];
    faces.D.forEach((fc,i) => set(dPos[i].join(','), 'D', FACE_COLORS[fc]));

    // F face (z=1): viewed from front, x: -1→1, y: 1→-1
    const fPos = [[-1,1,1],  [0,1,1],  [1,1,1],
                  [-1,0,1],  [0,0,1],  [1,0,1],
                  [-1,-1,1], [0,-1,1], [1,-1,1]];
    faces.F.forEach((fc,i) => set(fPos[i].join(','), 'F', FACE_COLORS[fc]));

    // B face (z=-1): viewed from back, x: 1→-1, y: 1→-1
    const bPos = [[1,1,-1],  [0,1,-1],  [-1,1,-1],
                  [1,0,-1],  [0,0,-1],  [-1,0,-1],
                  [1,-1,-1], [0,-1,-1], [-1,-1,-1]];
    faces.B.forEach((fc,i) => set(bPos[i].join(','), 'B', FACE_COLORS[fc]));

    // L face (x=-1): viewed from left, z: 1→-1, y: 1→-1
    const lPos = [[-1,1,1],  [-1,1,0],  [-1,1,-1],
                  [-1,0,1],  [-1,0,0],  [-1,0,-1],
                  [-1,-1,1], [-1,-1,0], [-1,-1,-1]];
    faces.L.forEach((fc,i) => set(lPos[i].join(','), 'L', FACE_COLORS[fc]));

    // R face (x=1): viewed from right, z: -1→1, y: 1→-1
    const rPos = [[1,1,-1],  [1,1,0],  [1,1,1],
                  [1,0,-1],  [1,0,0],  [1,0,1],
                  [1,-1,-1], [1,-1,0], [1,-1,1]];
    faces.R.forEach((fc,i) => set(rPos[i].join(','), 'R', FACE_COLORS[fc]));
  }

  _getStickerMat(cubie, faceName) {
    // Face normal directions per face name
    const normals = {
      U: new THREE.Vector3(0, 1, 0),
      D: new THREE.Vector3(0,-1, 0),
      F: new THREE.Vector3(0, 0, 1),
      B: new THREE.Vector3(0, 0,-1),
      L: new THREE.Vector3(-1,0, 0),
      R: new THREE.Vector3(1, 0, 0),
    };
    const target = normals[faceName];
    if (!target) return null;

    for (const child of cubie.children) {
      if (!child.isMesh) continue;
      if (child.geometry.type !== 'PlaneGeometry') continue;
      const n = new THREE.Vector3(0,0,1).applyQuaternion(child.quaternion);
      if (n.dot(target) > 0.99) return child.material;
    }
    return null;
  }

  /* ── ANIMATION ── */

  // Queue an animated face rotation
  // axis: THREE.Vector3, angle: radians, affected cubie keys: string[]
  queueRotation(axisVec, angle, cubieKeys, onDone) {
    this.animQ.push({ axisVec, angle, cubieKeys, onDone });
    if (!this.animating) this._nextAnim();
  }

  _nextAnim() {
    if (this.animQ.length === 0) { this.animating = false; return; }
    this.animating = true;
    const job = this.animQ.shift();

    // Pull affected cubies into a temp pivot group
    const pivot = new THREE.Group();
    this.scene.add(pivot);

    const affected = job.cubieKeys.map(k => this.cubies[k]);
    affected.forEach(c => {
      this.cubeGroup.remove(c);
      // Convert world position to scene space
      const wp = new THREE.Vector3();
      c.getWorldPosition(wp);
      c.position.copy(wp);
      pivot.add(c);
    });

    const startTime = performance.now();
    const totalAngle = job.angle;

    const tick = (now) => {
      const t = Math.min((now - startTime) / this.ANIM_DURATION, 1);
      const eased = t < 0.5 ? 2*t*t : -1+(4-2*t)*t; // ease in-out quad
      const curAngle = totalAngle * eased;

      pivot.rotation.set(0,0,0);
      pivot.rotateOnAxis(job.axisVec, curAngle);

      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        pivot.rotation.set(0,0,0);
        pivot.rotateOnAxis(job.axisVec, totalAngle);

        // Return cubies to cubeGroup with updated transforms
        affected.forEach(c => {
          pivot.remove(c);
          // Bake pivot transform
          c.applyMatrix4(pivot.matrixWorld);
          // Snap position to nearest integer grid
          c.position.x = Math.round(c.position.x / 1.05) * 1.05;
          c.position.y = Math.round(c.position.y / 1.05) * 1.05;
          c.position.z = Math.round(c.position.z / 1.05) * 1.05;
          this.cubeGroup.add(c);
        });
        this.scene.remove(pivot);

        if (job.onDone) job.onDone();
        this._nextAnim();
      }
    };
    requestAnimationFrame(tick);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    this.renderer.render(this.scene, this.camera);
  }

  /* ── ORBIT CONTROLS (manual, no OrbitControls import) ── */
  _initOrbit() {
    const c = this.canvas;
    let dragging = false, lastX = 0, lastY = 0;

    c.addEventListener('mousedown', e => {
      dragging = true;
      lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener('mouseup',  () => { dragging = false; });
    window.addEventListener('mousemove', e => {
      if (!dragging) return;
      const dx = (e.clientX - lastX) * 0.01;
      const dy = (e.clientY - lastY) * 0.01;
      this.cubeGroup.rotation.y += dx;
      this.cubeGroup.rotation.x += dy;
      lastX = e.clientX; lastY = e.clientY;
    });

    c.addEventListener('touchstart', e => {
      if (e.touches.length===1) {
        dragging=true; lastX=e.touches[0].clientX; lastY=e.touches[0].clientY;
      }
    }, {passive:true});
    c.addEventListener('touchend',   () => { dragging=false; });
    c.addEventListener('touchmove',  e => {
      if (!dragging || e.touches.length!==1) return;
      const dx = (e.touches[0].clientX - lastX) * 0.01;
      const dy = (e.touches[0].clientY - lastY) * 0.01;
      this.cubeGroup.rotation.y += dx;
      this.cubeGroup.rotation.x += dy;
      lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
    }, {passive:true});

    // Zoom
    c.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY * 0.01;
      this.camera.position.multiplyScalar(1 + delta * 0.1);
    }, {passive:false});
  }
}

/* ===================================================================
   3. MOVE → 3D ANIMATION MAPPING
   =================================================================== */

// For a given move, return { axis, angle, cubieFilter }
// cubieFilter: function(x,y,z) → bool
const MOVE_ANIM = {
  U:  { axis: new THREE.Vector3(0, 1, 0), angle:  Math.PI/2, filter: (_,y,__) => y===1  },
  "U'":{ axis: new THREE.Vector3(0, 1, 0), angle: -Math.PI/2, filter: (_,y,__) => y===1  },
  D:  { axis: new THREE.Vector3(0,-1, 0), angle:  Math.PI/2, filter: (_,y,__) => y===-1 },
  "D'":{ axis: new THREE.Vector3(0,-1, 0), angle: -Math.PI/2, filter: (_,y,__) => y===-1 },
  F:  { axis: new THREE.Vector3(0, 0, 1), angle:  Math.PI/2, filter: (_,__,z) => z===1  },
  "F'":{ axis: new THREE.Vector3(0, 0, 1), angle: -Math.PI/2, filter: (_,__,z) => z===1  },
  B:  { axis: new THREE.Vector3(0, 0,-1), angle:  Math.PI/2, filter: (_,__,z) => z===-1 },
  "B'":{ axis: new THREE.Vector3(0, 0,-1), angle: -Math.PI/2, filter: (_,__,z) => z===-1 },
  L:  { axis: new THREE.Vector3(-1,0, 0), angle:  Math.PI/2, filter: (x,__,_) => x===-1 },
  "L'":{ axis: new THREE.Vector3(-1,0, 0), angle: -Math.PI/2, filter: (x,__,_) => x===-1 },
  R:  { axis: new THREE.Vector3(1, 0, 0), angle:  Math.PI/2, filter: (x,__,_) => x===1  },
  "R'":{ axis: new THREE.Vector3(1, 0, 0), angle: -Math.PI/2, filter: (x,__,_) => x===1  },
  M:  { axis: new THREE.Vector3(-1,0, 0), angle:  Math.PI/2, filter: (x,__,_) => x===0  },
  "M'":{ axis: new THREE.Vector3(-1,0, 0), angle: -Math.PI/2, filter: (x,__,_) => x===0  },
  E:  { axis: new THREE.Vector3(0,-1, 0), angle:  Math.PI/2, filter: (_,y,__) => y===0  },
  "E'":{ axis: new THREE.Vector3(0,-1, 0), angle: -Math.PI/2, filter: (_,y,__) => y===0  },
  S:  { axis: new THREE.Vector3(0, 0, 1), angle:  Math.PI/2, filter: (_,__,z) => z===0  },
  "S'":{ axis: new THREE.Vector3(0, 0, 1), angle: -Math.PI/2, filter: (_,__,z) => z===0  },
  X:  { axis: new THREE.Vector3(1, 0, 0), angle:  Math.PI/2, filter: () => true },
  "X'":{ axis: new THREE.Vector3(1, 0, 0), angle: -Math.PI/2, filter: () => true },
  Y:  { axis: new THREE.Vector3(0, 1, 0), angle:  Math.PI/2, filter: () => true },
  "Y'":{ axis: new THREE.Vector3(0, 1, 0), angle: -Math.PI/2, filter: () => true },
  Z:  { axis: new THREE.Vector3(0, 0, 1), angle:  Math.PI/2, filter: () => true },
  "Z'":{ axis: new THREE.Vector3(0, 0, 1), angle: -Math.PI/2, filter: () => true },
};

/* ===================================================================
   4. GAME CONTROLLER
   =================================================================== */

class Game {
  constructor() {
    this.state    = new CubeState();
    this.history  = [];   // move strings applied
    this.stateHistory = []; // CubeState snapshots for undo
    this.moveCount = 0;
    this.timerStart = null;
    this.timerInterval = null;
    this.running = false;
    this.solved = false;

    this.bestTime = parseInt(localStorage.getItem('rubiks_best') || '0', 10);

    const canvas = document.getElementById('cube-canvas');
    this.renderer = new CubeRenderer(canvas, this.state);
    this.renderer.updateColors();

    this._bindUI();
    this._buildFaceGrid();
    this._updateBest();

    // Start timer on first move
    this._timerTick();
  }

  /* ── MOVE EXECUTION ── */

  doMove(mv, countMove = true, callback = null) {
    if (this.solved && countMove) return; // freeze after solve

    const anim = MOVE_ANIM[mv];
    if (!anim) return;

    // Snapshot state for undo
    if (countMove) {
      this.stateHistory.push(this.state.clone());
    }

    // Apply logic immediately
    this.state.applyMove(mv.replace("'","'"));

    // Find affected cubies (in world-space grid, approximate)
    const cubieKeys = Object.keys(this.renderer.cubies).filter(k => {
      const [x,y,z] = k.split(',').map(Number);
      return anim.filter(x,y,z);
    });

    // Animate, then refresh colors
    this.renderer.queueRotation(anim.axis, anim.angle, cubieKeys, () => {
      this.renderer.updateColors();
      if (callback) callback();
      if (countMove && !this.solved) this._checkSolved();
    });

    if (countMove) {
      this.moveCount++;
      this.history.push(mv);
      this._updateMoveCount();
      this._updateHistory();
      if (!this.running) this._startTimer();
    }
  }

  doMoveStr(str) {
    // Parse a move string that may have prime or 2
    this.doMove(str);
  }

  undo() {
    if (this.stateHistory.length === 0) return;
    const prev = this.stateHistory.pop();

    // Restore state
    for (const f of Object.keys(prev.faces))
      this.state.faces[f] = [...prev.faces[f]];

    this.history.pop();
    this.moveCount = Math.max(0, this.moveCount - 1);
    this._updateMoveCount();
    this._updateHistory();

    // Rebuild renderer colors immediately (no animation for undo)
    this.renderer.updateColors();
  }

  /* ── SCRAMBLE ── */

  scramble() {
    this._stopTimer();
    this._resetTimer();
    this.state.reset();
    this.renderer.updateColors();
    this.history = [];
    this.stateHistory = [];
    this.moveCount = 0;
    this.solved = false;
    this._updateMoveCount();
    this._updateHistory();
    document.getElementById('solved-badge').classList.remove('visible');

    const faces = ['U','D','F','B','L','R'];
    const mods  = ['', "'"];
    const moves = [];
    let lastFace = '';
    for (let i=0; i<20; i++) {
      let face;
      do { face = faces[Math.floor(Math.random()*faces.length)]; } while (face===lastFace);
      lastFace = face;
      const mod = mods[Math.floor(Math.random()*mods.length)];
      moves.push(face + mod);
    }

    // Apply all moves to state at once, then animate sequentially
    moves.forEach(mv => this.state.applyMove(mv));

    // Animate: rebuild cubies from scratch for clean state, update colors
    this.renderer.updateColors();

    // Now animate the scramble quickly
    this.renderer.ANIM_DURATION = 60;
    let idx = 0;
    const applyNext = () => {
      if (idx >= moves.length) {
        this.renderer.ANIM_DURATION = 180;
        return;
      }
      const mv = moves[idx++];
      const anim = MOVE_ANIM[mv];
      if (!anim) { applyNext(); return; }
      const cubieKeys = Object.keys(this.renderer.cubies).filter(k => {
        const [x,y,z] = k.split(',').map(Number);
        return anim.filter(x,y,z);
      });
      this.renderer.queueRotation(anim.axis, anim.angle, cubieKeys, applyNext);
    };
    applyNext();

    this._showToast('Scrambled! Good luck 🎲');
  }

  reset() {
    this._stopTimer();
    this._resetTimer();
    this.state.reset();
    this.renderer.updateColors();
    this.history = [];
    this.stateHistory = [];
    this.moveCount = 0;
    this.solved = false;
    this._updateMoveCount();
    this._updateHistory();
    document.getElementById('solved-badge').classList.remove('visible');
    this._showToast('Cube reset');
  }

  /* ── SOLVE CHECK ── */

  _checkSolved() {
    if (this.state.isSolved()) {
      this.solved = true;
      this._stopTimer();
      const elapsed = Date.now() - this.timerStart;
      if (!this.bestTime || elapsed < this.bestTime) {
        this.bestTime = elapsed;
        localStorage.setItem('rubiks_best', elapsed);
        this._updateBest();
      }
      document.getElementById('solved-badge').classList.add('visible');
      this._showToast('🎉 Solved!');
    }
  }

  /* ── TIMER ── */

  _startTimer() {
    this.running = true;
    this.timerStart = Date.now();
    this.timerInterval = setInterval(() => this._timerTick(), 100);
  }

  _stopTimer() {
    clearInterval(this.timerInterval);
    this.running = false;
  }

  _resetTimer() {
    clearInterval(this.timerInterval);
    this.running = false;
    this.timerStart = null;
    document.getElementById('stat-time').textContent = '0:00';
  }

  _timerTick() {
    if (!this.timerStart) return;
    const elapsed = Date.now() - this.timerStart;
    const s = Math.floor(elapsed/1000);
    const m = Math.floor(s/60);
    const ss = String(s%60).padStart(2,'0');
    document.getElementById('stat-time').textContent = `${m}:${ss}`;
  }

  _updateMoveCount() {
    document.getElementById('stat-moves').textContent = this.moveCount;
  }

  _updateBest() {
    if (!this.bestTime) { document.getElementById('stat-best').textContent = '--'; return; }
    const s = Math.floor(this.bestTime/1000);
    const m = Math.floor(s/60);
    const ss = String(s%60).padStart(2,'0');
    document.getElementById('stat-best').textContent = `${m}:${ss}`;
  }

  _updateHistory() {
    const el = document.getElementById('move-history');
    if (this.history.length === 0) { el.textContent = 'No moves yet'; return; }
    el.textContent = this.history.join(' ');
    el.scrollTop = el.scrollHeight;
  }

  /* ── UI BINDING ── */

  _bindUI() {
    document.getElementById('btn-scramble').addEventListener('click', () => this.scramble());
    document.getElementById('btn-reset').addEventListener('click',    () => this.reset());
    document.getElementById('btn-undo').addEventListener('click',     () => this.undo());

    // Keyboard
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const shift = e.shiftKey;
      const ctrl  = e.ctrlKey || e.metaKey;
      const key   = e.key.toUpperCase();

      if (ctrl && key==='Z') { e.preventDefault(); this.undo(); return; }

      const map = {
        'U': shift ? "U'" : 'U',
        'D': shift ? "D'" : 'D',
        'F': shift ? "F'" : 'F',
        'B': shift ? "B'" : 'B',
        'L': shift ? "L'" : 'L',
        'R': shift ? "R'" : 'R',
        'M': shift ? "M'" : 'M',
        'E': shift ? "E'" : 'E',
        'S': shift ? "S'" : 'S',
        'X': shift ? "X'" : 'X',
        'Y': shift ? "Y'" : 'Y',
        'Z': shift ? "Z'" : 'Z',
      };

      if (map[key]) { e.preventDefault(); this.doMove(map[key]); }
    });
  }

  _buildFaceGrid() {
    const grid = document.getElementById('face-grid');
    const moves = [
      { label:'U',  sub:'Top CW',     mv:'U'  },
      { label:"U'", sub:'Top CCW',    mv:"U'" },
      { label:'D',  sub:'Bot CW',     mv:'D'  },
      { label:"D'", sub:'Bot CCW',    mv:"D'" },
      { label:'F',  sub:'Front CW',   mv:'F'  },
      { label:"F'", sub:'Front CCW',  mv:"F'" },
      { label:'B',  sub:'Back CW',    mv:'B'  },
      { label:"B'", sub:'Back CCW',   mv:"B'" },
      { label:'L',  sub:'Left CW',    mv:'L'  },
      { label:"L'", sub:'Left CCW',   mv:"L'" },
      { label:'R',  sub:'Right CW',   mv:'R'  },
      { label:"R'", sub:'Right CCW',  mv:"R'" },
    ];

    grid.innerHTML = '';
    moves.forEach(m => {
      const btn = document.createElement('button');
      btn.className = 'face-btn';
      btn.innerHTML = `<div class="label">${m.label}</div><div class="sublabel">${m.sub}</div>`;
      btn.addEventListener('click', () => this.doMove(m.mv));
      grid.appendChild(btn);
    });
  }

  /* ── TOAST ── */

  _showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
}

/* ===================================================================
   5. BOOT
   =================================================================== */

window.addEventListener('load', () => {
  // Size canvas to wrapper
  const wrapper = document.getElementById('canvas-wrapper');
  const canvas  = document.getElementById('cube-canvas');
  canvas.width  = wrapper.clientWidth;
  canvas.height = wrapper.clientHeight;

  window._game = new Game();
});
