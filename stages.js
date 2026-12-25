// stages.js: the village and the city, and how their buildings break (plan and numbers: docs/sw3d_stages.md).
// A standing town is one merged mesh and no physics. It is cut into cells (a 3 m column, a 3 m storey, a roof piece);
// a cell that is destroyed is taken out of the mesh and swapped for pre-cut pieces: a few physical (Rapier), the rest
// flying on simple arcs, by a budget. What a hit does depends on who made it: chip, punch, carve, cut, crater, shaft,
// level, implode. game.js calls: load / unload, blast, step, preDraw / postDraw, steer, tagFor.
import * as THREE from 'three';
import { roomBoxes, BOX } from './rooms.js';
import { Kit, toonMat, inkMat, CELL, rng, mix, mul, PAL, wallFace, roomCore, roofPiece, flatRoofPiece, footing, spend, frame, biteMats, ramp } from './stagekit.js';
import { drawCut, cutTime } from './cutfx.js';
import { build as buildVillage } from './stage_village.js';
import { build as buildCity } from './stage_city.js';
import { build as buildOpen } from './stage_open.js';

export const STAGES = {
  courtyard: { name: 'Temple Courtyard', note: 'The first stage: pillars, walls and four shrines.' },
  village: { name: 'Willowbrook Village', note: 'Timber houses, a well and a market. Everything breaks.', build: buildVillage },
  city: { name: 'Lantern Quarter', note: 'Shop streets under a clock tower. Everything breaks.', build: buildCity },
  // the open world: arena = how far from the middle a fighter may go; open = openworld.js runs the enemies
  world: { name: 'The Shattered Vale', note: 'Open world: nobody attacks. Find the heroes in their eight domains, press E to talk and challenge them, break and loot the rest.', build: buildOpen, open: true, arena: 196, seed: 23, kit: 7 },
};
// the twelve heroes the towns were first tuned on (docs/sw3d_stages.md, section 5). Every hero plays on them now; ?roster12 brings the short list back
export const ROSTER12 = ['isolde', 'nami', 'brakk', 'fenn', 'brann', 'opal', 'maren', 'vega', 'tor', 'sen', 'kestra', 'fumi'];

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const _pd = new THREE.Vector3(), HIDE = -9000, PHYS_CAP = 220, FLY_CAP = 500, NEAR = 26, HUNK_CAP = 24;
// what has broken off is cleared away about a second after it lands, and a house builds itself again half a minute after it was broken
// (Ray, 2026-12-23). REBUILD: seconds from the damage; CALM: no blow on it for this long first; GO, MELT: how long a piece and a block take to go
const REBUILD = 30, CALM = 4, GO = 0.2, MELT = 0.36, FLYBACK = 0.5, FLAT = 1.34;
const SMALL = new Set(['bullet', 'dart', 'needle', 'arrow', 'card', 'feather', 'petal', 'leaf', 'coin', 'note', 'bee', 'flask', 'bomb', 'shuriken', 'chain', 'bone']);
const BLADES = new Set(['katana', 'greatsword', 'sword', 'bonesword', 'scythe', 'axe']);
// what a skill throws that has an edge: it slices a building too, whoever throws it. Beams and wind cut as well
const EDGED = new Set(['blade', 'sword', 'wheel', 'disc', 'shuriken', 'moon', 'gear', 'card', 'paper', 'mirror', 'feather', 'clock']), EDGESTYLE = new Set(['wind', 'glass']), BLUNTBEAM = new Set(['smoke', 'steam', 'sound']);
const DIRS = [[-1, 0, -Math.PI / 2], [1, 0, Math.PI / 2], [0, -1, Math.PI], [0, 1, 0]];      // -x, +x, -z, +z and the turn that faces a wall that way
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = V(), _p = V(), _c = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// the pre-cut pieces: seven shapes, each one instanced batch. he = half size of its box collider
const SHAPES = [
  { id: 'slabA', he: [0.6, 0.5, 0.13], cap: 230, make: (k) => k.prism([[-0.65, -0.5], [0.3, -0.58], [0.68, -0.05], [0.25, 0.56], [-0.5, 0.42]], -0.13, 0.13, [1, 1, 1], 'z', { jit: 0, cap: [0.86, 0.86, 0.86] }) },
  { id: 'slabB', he: [0.45, 0.6, 0.13], cap: 230, make: (k) => k.prism([[-0.5, -0.62], [0.42, -0.5], [0.5, 0.3], [-0.05, 0.66], [-0.46, 0.2]], -0.13, 0.13, [1, 1, 1], 'z', { jit: 0, cap: [0.86, 0.86, 0.86] }) },
  { id: 'beam', he: [0.1, 0.95, 0.1], cap: 220, make: (k) => k.box(0, 0, 0, 0.2, 1.9, 0.2, [1, 1, 1], { jit: 0 }) },
  { id: 'tile', he: [0.55, 0.06, 0.42], cap: 260, make: (k) => { k.box(0, 0, 0, 1.1, 0.1, 0.84, [1, 1, 1], { jit: 0 }); for (const x of [-0.36, 0, 0.36]) k.box(x, 0.07, 0, 0.14, 0.06, 0.84, [0.86, 0.86, 0.86], { jit: 0 }); } },
  { id: 'block', he: [0.3, 0.21, 0.23], cap: 220, make: (k) => k.box(0, 0, 0, 0.6, 0.42, 0.46, [1, 1, 1], { jit: 0, top: [0.9, 0.9, 0.9] }) },
  { id: 'bit', he: [0.15, 0.1, 0.13], cap: 520, make: (k) => k.prism([[-0.16, -0.1], [0.12, -0.13], [0.18, 0.06], [-0.04, 0.14]], -0.12, 0.12, [1, 1, 1], 'z', { jit: 0 }) },
  { id: 'plank', he: [0.22, 0.03, 0.5], cap: 220, make: (k) => k.box(0, 0, 0, 0.44, 0.05, 1.0, [1, 1, 1], { jit: 0 }) },
];
const SH = Object.fromEntries(SHAPES.map((s, i) => [s.id, i]));
// how a hero's element marks what it breaks: dust colour, a tint on the pieces (and how much), embers, sparks, soot on what stands
const FLAV = {
  ice: { dust: [0.72, 0.86, 0.95], tint: [0.74, 0.9, 1.0], k: 0.38, spark: 5 },
  crystal: { dust: [0.8, 0.82, 0.95], tint: [0.8, 0.86, 1.0], k: 0.3, spark: 6 },
  water: { dust: [0.62, 0.8, 0.93], tint: [0.55, 0.7, 0.85], k: 0.22, wet: true },
  fire: { dust: [0.2, 0.17, 0.16], tint: [0.12, 0.1, 0.1], k: 0.5, embers: 7, soot: true },
  steam: { dust: [0.9, 0.9, 0.92], tint: [0.9, 0.9, 0.9], k: 0.12 },
  bolt: { dust: [0.5, 0.5, 0.6], tint: [0.15, 0.15, 0.2], k: 0.25, spark: 8 },
  gravity: { dust: [0.3, 0.22, 0.42], tint: [0.25, 0.18, 0.38], k: 0.3 },
  rock: { dust: [0.5, 0.42, 0.32], tint: [0.5, 0.42, 0.32], k: 0.12, more: 1 },
  beast: { dust: [0.52, 0.46, 0.38], more: 1 },
  petal: { dust: [0.95, 0.8, 0.84], spark: 4 },
};
// each hero's own weight on a verb (1 = the kind's usual size)
const HERO = { brann: { punch: 2.5 }, tor: { punch: 1.3 }, nami: { punch: 1.4 }, brakk: { crater: 1.25, carve: 1.1 }, maren: { beamTop: 6.2 }, fumi: { level: 1.15 }, isolde: { shaft: 1.2 }, opal: { shaft: 1.25 }, fenn: { punch: 1.2 } };

class Building {
  constructor(o) {
    Object.assign(this, { nx: 1, nz: 1, levels: 1, yaw: 0, style: 'timber', cs: CELL, solid: true }, o);
    this.cos = Math.cos(this.yaw); this.sin = Math.sin(this.yaw); this.cells = []; this.cols = []; this.cutT = -9; this.down = false;
    this.rise = null;      // the record of a house growing back (raise). A layout may have put the height of a roof under this name: the first hit on such a house then threw an error and did nothing to it
  }
  world(lx, ly, lz, out = V()) { return out.set(this.x + lx * this.cos + lz * this.sin, ly, this.z - lx * this.sin + lz * this.cos); }
  local(p, out = {}) { const dx = p.x - this.x, dz = p.z - this.z; out.x = dx * this.cos - dz * this.sin; out.z = dx * this.sin + dz * this.cos; out.y = p.y; return out; }
  dirLocal(d) { return { x: d.x * this.cos - d.z * this.sin, y: d.y, z: d.x * this.sin + d.z * this.cos }; }
  col(ix, iz) { return this.cols.find((c) => c.ix === ix && c.iz === iz); }
}

export class StageWorld {
  // ctx: { scene, RAPIER, g, fx, snd, camera, houses, piece, world(), bodies() }
  constructor(ctx, id) {
    this.ctx = ctx; this.id = id; this.def = STAGES[id]; this.rand = rng(this.def.seed || (id === 'city' ? 77 : 11));
    this.kit = new Kit(this.def.kit || (id === 'city' ? 5 : 3)); this.kitS = new Kit(9); this.posts = [];
    this.buildings = []; this.cells = []; this.cols = []; this.loose = []; this.extras = []; this.sky = null; this.groundMesh = null;
    this.group = new THREE.Group(); this.group.name = 'stage_' + id;
    this.t = 0; this.queue = []; this.slabs = []; this.stumps = []; this.pulls = []; this.cutSet = new Set(); this.cutQ = []; this.timed = []; this.hots = []; this.sliced = 0; this.strokes = 0; this.src = null; this.shot = null; this.hue = '#bfe6ff';
    this.phys = []; this.fly = []; this.sink = []; this.homing = []; this.hunks = []; this.jolts = []; this.hurts = new Set(); this.rises = []; this.bites = []; this.nextRise = 0; this.spawned = 0; this.dustN = 0; this.soundT = 0;
    this.stat = { verbs: {}, broken: 0, chipped: 0, cuts: 0, collapsed: 0, last: '' };
    this.def.build(this);
    this.finish();
  }

  // ───────── what a stage file calls ─────────
  // a building of whole columns. o: { x, z, yaw, nx, nz, levels, style, P, roof: { kind: 'gable' | 'flat' | fn, rise, over, gable, tile, ridge },
  //   feat(ix, iz, lv, dir) -> the feature of that wall face, extra(k, ix, iz, lv, cell) -> more geometry for that cell (in building space) }
  building(o) {
    const b = new Building(o), k = this.kit, r = this.rand, P = b.P; b.id = this.buildings.length; this.buildings.push(b);
    if (!P.room) P.room = mul(mix(P.wall, PAL.plasterWarm, 0.45), 0.86);
    b.H = b.levels * CELL; b.rad = Math.hypot(b.nx, b.nz) * 1.5 + 1.2;
    const roof = Object.assign({ kind: 'gable', rise: Math.min(2.6, 0.55 * b.nz * 1.5 + 0.7), over: 0.6, gable: 0.4, tile: P.tile, ridge: P.ridge || PAL.timberDk }, o.roof || {});
    const R = { nx: b.nx, nz: b.nz, H: b.H, rise: roof.rise, over: roof.over, gable: roof.gable, tile: roof.tile, ridge: roof.ridge, P };
    b.top = b.H + (roof.kind === 'flat' ? 1 : roof.rise + 0.4);
    const has = (ix, iz) => ix >= 0 && iz >= 0 && ix < b.nx && iz < b.nz && !(o.skip && o.skip(ix, iz));
    const frame = new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, 0, b.z);
    for (let ix = 0; ix < b.nx; ix++) for (let iz = 0; iz < b.nz; iz++) {
      if (!has(ix, iz)) continue;
      const cx = (ix - (b.nx - 1) / 2) * CELL, cz = (iz - (b.nz - 1) / 2) * CELL, w = b.world(cx, 0, cz);
      const col = { b, ix, iz, cx, cz, wx: w.x, wz: w.z, hw: 1.5, hd: 1.5, cells: [], entry: null, collider: null, foot: null, cut: false, cutT: 0, solid: b.solid };
      b.cols.push(col); this.cols.push(col);
      const out = DIRS.map(([dx, dz]) => !has(ix + dx, iz + dz));
      for (let lv = 0; lv < b.levels; lv++) {
        const c = this.newCell(b, col, lv, 'wall', [cx - 1.5, lv * CELL, cz - 1.5, cx + 1.5, (lv + 1) * CELL, cz + 1.5]);
        c.out = out;
        k.begin(c); k.push(frame);
        roomCore(k, cx, lv * CELL, cz, P, out.map((e) => (e ? 0.25 : 0)));
        DIRS.forEach(([dx, dz, turn], d) => {
          if (!out[d]) return;
          const feat = (o.feat && o.feat(ix, iz, lv, d, r)) || 'plain';
          k.pushAt(cx, lv * CELL, cz, turn);
          wallFace(k, { style: b.style, feat, lv, top: lv === b.levels - 1, P, lit: r() < (P.litChance ?? 0.35), r });
          k.pop();
        });
        if (o.extra) o.extra(k, ix, iz, lv, c, out);
        k.pop(); k.end();
      }
      const c = this.newCell(b, col, b.levels, 'roof', [cx - 1.5, b.H, cz - 1.5, cx + 1.5, b.top, cz + 1.5]);
      c.out = out;
      k.begin(c); k.push(frame);
      if (typeof roof.kind === 'function') roof.kind(k, R, ix, iz, r, c); else if (roof.kind === 'flat') flatRoofPiece(k, R, ix, iz, r); else roofPiece(k, R, ix, iz);
      if (o.extra) o.extra(k, ix, iz, b.levels, c, out);
      k.pop(); k.end();
      col.foot = { v0: 0, v1: 0, i0: 0, i1: 0, parts: [] };
      k.begin(col.foot); k.push(frame); footing(k, cx, cz, P, out); k.pop(); k.end(); spend(k, out, r, this.def.open ? 0.45 : 0);
    }
    b.full = b.cells.reduce((q, c) => q + c.box[4] - c.box[1], 0);
    return b;
  }
  // one breakable thing that is not a house: a well, a stall, a tree, a lamp. o: { x, z, yaw, hw, hd, h, solid, hp, P, pieces, make(k, r) }
  prop(o) {
    const b = new Building(Object.assign({ style: 'prop', levels: 1 }, o)), k = this.kit; b.id = this.buildings.length; this.buildings.push(b);
    b.H = b.top = o.h; b.rad = Math.hypot(o.hw, o.hd) + 0.8; b.prop = true;
    const col = { b, ix: 0, iz: 0, cx: 0, cz: 0, wx: b.x, wz: b.z, hw: o.hw, hd: o.hd, cells: [], entry: null, collider: null, foot: null, cut: false, cutT: 0, solid: o.solid !== false };
    b.cols.push(col); this.cols.push(col);
    const c = this.newCell(b, col, 0, 'prop', [-o.hw, o.y0 || 0, -o.hd, o.hw, o.h, o.hd]); c.hp = c.hp0 = o.hp || 2; c.pieces = o.pieces; c.out = [true, true, true, true];
    k.begin(c); k.push(new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, 0, b.z)); o.make(k, this.rand); k.pop(); k.end();
    return b;
  }
  newCell(b, col, lv, kind, box) {
    const c = { id: this.cells.length, b, col, lv, kind, box, P: b.P, alive: true, hp: 3, hp0: 3, shown: true, geo: null, cw: b.world((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2) };
    this.cells.push(c); b.cells.push(c); col.cells.push(c); return c;
  }
  // scenery that never breaks: fn(kit)
  scenery(fn) { fn(this.kitS, this.rand); }
  // a tall thin thing of the scenery (a palisade's stake): while it stands before the lens or before a fighter only its foot is drawn
  post(x, z, fn) { const v0 = this.kitS.verts; fn(this.kitS); this.posts.push({ x, z, v0, v1: this.kitS.verts, low: false, y: null }); }
  dockPosts(cp, dir, fighters) {
    const at = this.gs && this.gs.attributes.position; if (!at) return; const a = at.array;
    for (const s of this.posts) {
      const dx = s.x - cp.x, dz = s.z - cp.z, d2 = dx * dx + dz * dz; let low = cp.y < 5 && d2 < 30 && dx * dir.x + dz * dir.z > -0.5;
      for (const f of fighters) { if (low) break; const ax = f.pos.x - cp.x, az = f.pos.z - cp.z, L2 = ax * ax + az * az; if (L2 < 1) continue; const t = (dx * ax + dz * az) / L2; if (t > 0.02 && t < 1 && cp.y + (f.pos.y - cp.y) * t < 3.3 && (dx - ax * t) ** 2 + (dz - az * t) ** 2 < 1.7) low = true; }
      if (low === s.low) continue; s.low = low; s.y ||= Float32Array.from({ length: s.v1 - s.v0 }, (_, i) => a[(s.v0 + i) * 3 + 1]);
      for (let i = 0; i < s.y.length; i++) a[(s.v0 + i) * 3 + 1] = low ? Math.min(s.y[i], 0.45) : s.y[i];
      at.addUpdateRange(s.v0 * 3, (s.v1 - s.v0) * 3); at.needsUpdate = true;
    }
  }
  // a loose block of the kind the courtyard uses (crate, barrel, fence rail): made again every round
  block(size, x, y, z, rotY, col, drum = false) { this.loose.push({ size, x, y, z, rotY, col, drum }); }
  ground(mesh) { this.groundMesh = mesh; this.group.add(mesh); }
  add(obj) { this.group.add(obj); this.extras.push(obj); }

  finish() {
    const tm = toonMat(), im = inkMat();
    this.mat = tm; this.ink = im;
    this.pieceMat = new THREE.MeshToonMaterial({ gradientMap: ramp() });
    const g = this.kit.geometry(), pos = g.attributes.position, col = g.attributes.color;
    this.main = { g, pos, col, pos0: pos.array.slice(), col0: col.array.slice() };
    for (const c of this.cells) c.geo = this.main;
    // drawn three ways from one set of points: the toon surface, the ink shell (inked parts only) and the shadow (big parts only)
    const caster = this.caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const three = (geo, cull = false) => { const a = new THREE.Mesh(geo, tm); a.receiveShadow = true; a.frustumCulled = cull; const b = new THREE.Mesh(geo.userData.ink, im); b.frustumCulled = cull; const c = new THREE.Mesh(geo.userData.shadow, caster); c.castShadow = true; c.frustumCulled = cull; this.group.add(a, b, c); return a; };
    this.mesh = this.def.open ? this.buckets(g, three) : three(g);
    if (this.kitS.verts) {
      const gs = this.gs = this.kitS.geometry();
      three(gs);
    }
    // the debris batches
    this.batches = SHAPES.map((s) => {
      const k = new Kit(1); s.make(k); const geo = k.geometry();
      const m = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp() }), s.cap);
      m.count = s.cap; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      for (let i = 0; i < s.cap; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, _c.setRGB(1, 1, 1)); }
      const mi = new THREE.InstancedMesh(geo, im, s.cap); mi.instanceMatrix = m.instanceMatrix; mi.count = s.cap; mi.frustumCulled = false; this.group.add(m, mi);
      m.count = mi.count = 0;
      return { m, mi, hi: 0, free: Array.from({ length: s.cap }, (_, i) => s.cap - 1 - i), dirty: false, he: s.he };
    });
    this.facts = { cells: this.cells.length, columns: this.cols.length, buildings: this.buildings.filter((b) => !b.prop).length, props: this.buildings.filter((b) => b.prop).length, verts: this.kit.verts, tris: this.kit.I.length / 3, inkTris: this.kit.IK.length / 3, shadowTris: this.kit.IS.length / 3, staticVerts: this.kitS.verts, staticTris: this.kitS.I.length / 3, loose: this.loose.length };
    if (this.squares) this.facts.squares = this.squares;
    for (const k of [this.kit, this.kitS]) k.P = k.N = k.C = k.O = k.I = k.IK = k.IS = null;
  }

  // the open world is too big to draw whole every frame: its triangles are sorted into squares of 54 m, each drawn only
  // when the camera (or the sun's shadow camera) can see it. The points are still one shared set, so breaking is unchanged.
  // On integrated graphics this took a fight from 22 frames a second to the figure in docs/sw3d_world.md.
  buckets(g, three) {
    const B = 54, P = g.attributes.position.array, parts = new Map();
    const part = (k) => { let p = parts.get(k); if (!p) parts.set(k, p = { main: [], ink: [], shadow: [] }); return p; };
    for (const [name, idx] of [['main', g.index.array], ['ink', g.userData.ink.index.array], ['shadow', g.userData.shadow.index.array]]) for (let t = 0; t < idx.length; t += 3) { const v = idx[t] * 3; part(Math.floor(P[v] / B) + ',' + Math.floor(P[v + 2] / B))[name].push(idx[t], idx[t + 1], idx[t + 2]); }
    let first = null;
    for (const [k, p] of parts) {
      const [ix, iz] = k.split(',').map(Number), sphere = new THREE.Sphere(new THREE.Vector3((ix + 0.5) * B, 9, (iz + 0.5) * B), B * 0.71 + 16);
      const sub = (idx, names) => { const q = new THREE.BufferGeometry(); for (const nm of names) q.setAttribute(nm, g.attributes[nm]); q.setIndex(new THREE.Uint32BufferAttribute(idx, 1)); q.boundingSphere = sphere; return q; };
      const q = sub(p.main, ['position', 'normal', 'color', 'aOut']); q.userData.ink = sub(p.ink, ['position', 'aOut']); q.userData.shadow = sub(p.shadow, ['position']);
      const m = three(q, true); first = first || m;
    }
    this.squares = parts.size;
    return first;
  }

  // ───────── a new round: everything stands again ─────────
  load() {
    const { scene, houses, RAPIER } = this.ctx, M = this.main;
    if (!this.group.parent) scene.add(this.group);
    M.pos.array.set(M.pos0); M.col.array.set(M.col0); M.pos.clearUpdateRanges(); M.col.clearUpdateRanges(); M.pos.needsUpdate = true; M.col.needsUpdate = true;
    for (const s of this.stumps) { this.group.remove(s.mesh, s.ink); s.g.dispose(); }
    for (const s of this.slabs) { this.group.remove(s.mesh, s.ink); s.g.dispose(); }
    for (const h of this.hunks) { h.body = null; this.dropHunk(h); }
    for (const R of [...this.rises]) this.endRise(R); for (const b of this.hurts) if (b.mark) b.mark.visible = false; this.hurts.clear(); this.nextRise = 0;
    this.stumps = []; this.slabs = []; this.hunks = []; this.jolts = []; this.rises = []; this.queue = []; this.pulls = []; this.cutQ = []; this.timed = []; this.sliced = 0; this.shot = null; this.cutSet.clear(); this.t = 0;
    for (const c of this.cells) { c.alive = true; c.hp = c.hp0; c.shown = true; c.geo = M; c.gone = false; c.sooty = false; if (c.orig) { Object.assign(c, c.orig); c.orig = null; } }
    for (const b of this.buildings) { b.down = false; b.cutT = b.due = b.knockT = -9; }
    const w = this.ctx.world();
    for (const col of this.cols) {
      col.cut = false; col.cutT = 0; col.h = 0;
      if (col.foot) this.write(M, col.foot, false);
      col.entry = { x: col.wx, z: col.wz, yaw: col.b.yaw, hw: col.hw, hd: col.hd, h: 0, alive: true, cell: true, col };
      col.collider = null; this.height(col, w, RAPIER);
      if (col.solid) houses.push(col.entry);
    }
    // the old world went with the old round: its bodies are not taken out of the new one
    for (const it of this.phys.concat(this.fly, this.sink, this.homing)) { it.body = null; this.release(it); }
    this.phys = []; this.fly = []; this.sink = []; this.homing = [];
    for (const B of this.batches) { B.free.sort((a, b) => b - a); B.hi = 0; B.m.count = B.mi.count = 0; B.m.instanceMatrix.needsUpdate = true; B.m.instanceColor.needsUpdate = true; }
    // the whole restored mesh is sent on the next frame; until it has been, no part of it may be sent alone
    M.pos.clearUpdateRanges(); M.col.clearUpdateRanges(); M.pos.needsUpdate = true; M.col.needsUpdate = true; M.full = true;
    for (const L of this.loose) this.ctx.piece(L.size, V(L.x, L.y, L.z), L.rotY, new THREE.Color().setRGB(L.col[0], L.col[1], L.col[2]), null, L.drum);
    this.stat = { verbs: {}, broken: 0, chipped: 0, cuts: 0, collapsed: 0, last: '' };
  }
  unload() { if (this.group.parent) this.ctx.scene.remove(this.group); }

  // show or hide a run of vertices
  write(G, c, show) {
    const a = G.pos.array;
    if (show) a.set(G.pos0.subarray(c.v0 * 3, c.v1 * 3), c.v0 * 3); else for (let i = c.v0 * 3; i < c.v1 * 3; i += 3) { a[i] = 0; a[i + 1] = HIDE; a[i + 2] = 0; }
    // Only the runs that changed go to the graphics card. Runs that touch are joined, so a whole building cut away is one
    // run. Before (to round 26 of the game) more than 24 runs in a frame sent the WHOLE town again, about 25 MB for the
    // city: every time the cutaway took a building out or put it back the frame stalled (166 ms measured).
    if (c.v1 > c.v0) {
      if (!G.full) {
        const ur = G.pos.updateRanges, s = c.v0 * 3, n = (c.v1 - c.v0) * 3, last = ur[ur.length - 1];
        if (last && last.start + last.count === s) last.count += n;
        else if (last && s + n === last.start) { last.start = s; last.count += n; }
        else if (ur.length < 48) G.pos.addUpdateRange(s, n);
        else { let lo = s, hi = s + n; for (const r of ur) { lo = Math.min(lo, r.start); hi = Math.max(hi, r.start + r.count); } G.pos.clearUpdateRanges(); G.pos.addUpdateRange(lo, hi - lo); }
      }
      G.pos.needsUpdate = true;
    }
  }
  refresh(c) { const want = c.alive && !c.col.cut && !c.rising; if (want !== c.shown) { c.shown = want; this.write(c.geo, c, want); } }
  // how tall a column stands from the ground, and its wall for fighters and for flying pieces
  height(col, w = this.ctx.world(), RAPIER = this.ctx.RAPIER) {
    let h = 0; for (const c of col.cells) { if (!c.alive) break; h = c.kind === 'roof' ? c.box[1] + Math.min(1, c.box[4] - c.box[1]) : c.box[4]; }
    if (h === col.h && (col.collider || !col.solid)) return;
    col.h = h; const e = col.entry;
    if (col.collider) { try { w.removeCollider(col.collider, false); } catch (err) { /* a new world */ } col.collider = null; }
    if (h > 0.3) {
      e.h = h; e.hw = col.hw; e.hd = col.hd; e.alive = true;
      if (col.solid) col.collider = w.createCollider(RAPIER.ColliderDesc.cuboid(col.hw, h / 2, col.hd).setTranslation(col.wx, h / 2, col.wz).setRotation(_q.setFromAxisAngle(UP, col.b.yaw)).setFriction(0.8).setCollisionGroups(0x00010006));
    } else if (e.alive) {
      e.alive = false; e.hw = e.hd = -1000; e.h = 0;
      if (col.foot) this.write(this.main, col.foot, true);
    }
  }

  // the height of the top of whatever stands at (x, z): the highest triangle there of the column's standing cells; 0 for open ground
  top(x, z) {
    const M = this.main, P = M.pos0, I = M.g.index.array; let best = 0;
    for (const col of this.cols) {
      if (!col.entry || !col.entry.alive || !col.solid) continue; const dx = x - col.wx, dz = z - col.wz; if (dx * dx + dz * dz > 40) continue;
      const cs = Math.cos(col.b.yaw), sn = Math.sin(col.b.yaw); if (Math.abs(dx * cs - dz * sn) > col.hw + 0.02 || Math.abs(dx * sn + dz * cs) > col.hd + 0.02) continue;
      for (let k = col.cells.length - 1; k >= 0; k--) {
        const c = col.cells[k]; if (!c.alive) continue; if (c.geo !== M) { best = Math.max(best, col.h); continue; }
        for (let i = c.i0; i < c.i1; i += 3) {
          const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3, ax = P[a] - x, az = P[a + 2] - z, bx = P[b] - x, bz = P[b + 2] - z, ex = P[d] - x, ez = P[d + 2] - z;
          const w0 = bx * ez - bz * ex, w1 = ex * az - ez * ax, w2 = ax * bz - az * bx; if ((w0 < 0 || w1 < 0 || w2 < 0) && (w0 > 0 || w1 > 0 || w2 > 0)) continue;
          const A = w0 + w1 + w2; if (Math.abs(A) < 1e-9) continue; const y = (w0 * P[a + 1] + w1 * P[b + 1] + w2 * P[d + 1]) / A; if (y > best) best = y;
        }
      }
    }
    return best;
  }

  // ───────── debris ─────────
  // only the slots that have ever been used this round are drawn
  alloc(shape) { const B = this.batches[shape]; if (!B.free.length) { const i = this.sink.findIndex((it) => it.shape === shape); if (i < 0) return -1; this.release(this.sink.splice(i, 1)[0]); } const slot = B.free.pop(); if (slot >= B.hi) { B.hi = slot + 1; B.m.count = B.mi.count = B.hi; } return slot; }
  release(it) { const B = this.batches[it.shape]; if (it.body) { try { this.ctx.world().removeRigidBody(it.body); } catch (e) { /* its world is gone */ } it.body = null; } B.m.setMatrixAt(it.slot, ZERO); B.free.push(it.slot); B.dirty = true; }
  put(it) { const B = this.batches[it.shape]; B.m.setMatrixAt(it.slot, _m.compose(it.p, it.q, _s.setScalar(it.s))); B.dirty = true; }
  // one piece. phys: a Rapier body, else it flies on an arc
  piece(shape, p, q, v, col, s, phys) {
    if (!phys && this.fly.length >= FLY_CAP) return null;
    const slot = this.alloc(shape); if (slot < 0) return null;
    const B = this.batches[shape], it = { shape, slot, p: p.clone(), q: q.clone(), v: v.clone(), w: V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9), s, s0: s, age: 0, low: 0, body: null, bounced: false };
    B.m.setColorAt(slot, _c.setRGB(col[0], col[1], col[2])); B.m.instanceColor.needsUpdate = true;
    if (phys) {
      const R = this.ctx.RAPIER, w = this.ctx.world(), he = B.he;
      it.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(v.x, v.y, v.z).setAngvel({ x: it.w.x * 0.4, y: it.w.y * 0.4, z: it.w.z * 0.4 }).setLinearDamping(0.12).setAngularDamping(0.5).setCanSleep(true));
      w.createCollider(R.ColliderDesc.cuboid(he[0] * s, he[1] * s, he[2] * s).setDensity(1.3).setFriction(0.85).setRestitution(0.05).setCollisionGroups(shape === SH.bit ? 0x00040003 : 0x00040007), it.body);
      this.phys.push(it); this.spawned++;
    } else this.fly.push(it);
    this.put(it); return it;
  }
  // the fracture pattern of a cell, by grade: A = 6 physical, B = 2 physical and 4 flying, C = 3 flying
  shatter(c, vel, at) {
    const b = c.b, P = c.P, near = this.ctx.g.P.some((f) => Math.hypot(f.pos.x - c.cw.x, f.pos.z - c.cw.z) < NEAR) || !this.ctx.g.P.length;
    const room = PHYS_CAP - this.phys.length, grade = room >= 6 && near && this.spawned < 42 ? 'A' : room >= 2 && this.spawned < 54 ? 'B' : 'C';
    const ctr = at || c.cw, sx = (c.box[3] - c.box[0]) / 2, sy = (c.box[4] - c.box[1]) / 2, sz = (c.box[5] - c.box[2]) / 2, yq = _q.setFromAxisAngle(UP, b.yaw).clone();
    const fl = this.flav, tint = (col) => (fl && fl.tint ? mix(col, fl.tint, fl.k) : col);
    const R = Math.random, jv = (k = 1) => V((R() - 0.5) * 5 * k, R() * 3.5 * k, (R() - 0.5) * 5 * k).add(vel);
    const spot = (edge) => { const fx = (R() - 0.5) * 2, fz = (R() - 0.5) * 2, e = edge ? (R() < 0.5 ? [Math.sign(fx) * 0.85, fz * 0.8] : [fx * 0.8, Math.sign(fz) * 0.85]) : [fx * 0.6, fz * 0.6]; const dx = e[0] * sx, dz = e[1] * sz; return V(ctr.x + dx * b.cos + dz * b.sin, ctr.y + (R() - 0.5) * 1.6 * sy, ctr.z - dx * b.sin + dz * b.cos); };
    const turn = (flat) => { const q = yq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(flat ? (R() - 0.5) * 0.5 : (R() - 0.5) * 0.4, R() < 0.5 ? 0 : Math.PI / 2, (R() - 0.5) * 0.4))); return q; };
    let list;
    if (c.pieces) list = c.pieces;
    else if (c.kind === 'roof') list = [['tile', P.tile], ['tile', P.tile], ['tile', mul(P.tile, 0.85)], ['tile', P.tile], ['beam', P.timber || P.trim], ['beam', P.timber || P.trim], ['bit', P.tile], ['plank', P.ridge || P.timber || P.trim], ['bit', P.tile]];
    else list = [['slabA', P.wall], ['slabB', P.wall], ['slabA', mul(P.wall, 0.88)], ['beam', P.timber || P.trim], ['beam', P.timber || P.trim], ['block', P.stone || PAL.stone], ['bit', P.wall], ['plank', P.accent || P.trim], ['bit', b.style === 'city' ? PAL.glassDay : P.wall], ['bit', P.timber || P.trim]];
    const nPhys = grade === 'A' ? 6 : grade === 'B' ? 2 : 0, nFly = grade === 'A' ? list.length - 6 : grade === 'B' ? 4 : 3;
    for (let i = 0; i < list.length && i < nPhys + nFly; i++) {
      const [sh, col] = list[i], shape = SH[sh], phys = i < nPhys;
      this.piece(shape, spot(shape <= 1 || shape === 3), turn(shape === 3 || shape === 6), jv(phys ? 0.7 : 1.3), tint(col), 0.52 + R() * 0.38, phys);
    }
    this.puff(ctr, fl && fl.dust ? fl.dust : P.dust || mix(P.wall || PAL.stone, [0.5, 0.46, 0.4], 0.6), (grade === 'C' ? 2 : 1) + ((fl && fl.more) || 0), 1.3);
    if (fl && this.dustN < 30) { const fx = this.ctx.fx; if (fl.embers) fx.embers(ctr, fl.cols, fl.embers, 7); if (fl.spark) fx.burst(ctr, fl.cols, fl.spark, 8, [0.5, 0.04], 0.3, 1.5); }
  }
  // dust in the colour of what broke
  puff(at, col, n = 4, size = 1.4) {
    if (this.dustN > 36) return; this.dustN += n;
    const sm = this.ctx.fx.smoke; if (!sm) return;
    for (let i = 0; i < n; i++) sm.emit(V(at.x + (Math.random() - 0.5) * 2, at.y + (Math.random() - 0.5) * 1.6, at.z + (Math.random() - 0.5) * 2), V((Math.random() - 0.5) * 3, 0.6 + Math.random() * 1.8, (Math.random() - 0.5) * 3), 0.9 + Math.random() * 0.9, [size * 0.7, size * 2.4], [col[0] * 0.85 + 0.05, col[1] * 0.85 + 0.05, col[2] * 0.85 + 0.05, 0.22], [col[0], col[1], col[2], 0], 1.3, (Math.random() - 0.5));
  }

  // ───────── breaking cells ─────────
  // take a cell out of the building: pieces, dust, what stood on it follows
  destroy(c, vel = V(0, 2, 0), o = {}) {
    if (!c.alive) return false; this.hurt(c.b);
    c.alive = false; this.refresh(c); this.stat.broken++;
    if (!o.quiet) this.shatter(c, vel, o.at);
    const col = c.col, b = c.b;
    this.height(col);
    // the cell above has nothing under it
    const up = col.cells[col.cells.indexOf(c) + 1];
    if (up && up.alive) this.later(0.09, up, V(vel.x * 0.25, -2, vel.z * 0.25));
    if (this.t - this.soundT > 0.09) { this.soundT = this.t; this.ctx.snd.play('crumble', { gap: 0.1, p: 0.75 + Math.random() * 0.5, g: 0.7 }); this.ctx.fx.shake = Math.max(this.ctx.fx.shake, 0.12); }
    if (c.lv === 0) this.settle(b, vel); else if (!o.quiet) this.dregs(b);
    return true;
  }
  // a building that has lost most of its ground floor comes down whole, bottom first
  settle(b, vel) {
    if (!b.down && !b.prop) {
      if (this.t - b.cutT < 1.1) { if (b.due !== b.cutT) { b.due = b.cutT; this.timed.push({ at: b.cutT + 1.12, job: () => this.settle(b, vel) }); } return; }      // just cut: the top slides off first
      const g0 = b.cols.length, left = b.cols.filter((k) => k.cells[0].alive).length, rest = b.cells.filter((k) => k.alive).length;
      if (left <= g0 * 0.55 && left > 0 && b.top > 4.5 && rest >= 3) { this.falls(b); this.topple(b, vel); this.ctx.fx.shake = Math.max(this.ctx.fx.shake, 0.4); }
      else if (left <= g0 * 0.4) { this.falls(b); for (const k of b.cells) if (k.alive) this.later(0.12 + k.lv * 0.1 + Math.random() * 0.12, k, V((Math.random() - 0.5) * 2, -1, (Math.random() - 0.5) * 2)); this.ctx.fx.shake = Math.max(this.ctx.fx.shake, 0.4); this.ctx.snd.play('crumble', { p: 0.55, g: 1 }); }
      else this.dregs(b);
    }
  }
  // it is down: from now half a minute until it builds itself again
  falls(b) { b.down = true; b.fixAt = this.t + REBUILD; this.stat.collapsed++; }
  // less than three tenths of a house still stands: the rest is a leftover, and goes as well
  dregs(b) {
    if (b.down || b.prop || this.t - b.cutT < 1.05) return; let up = 0; for (const c of b.cells) if (c.alive) up += c.box[4] - c.box[1];
    if (up <= 0 || up > b.full * 0.3) return;
    this.falls(b); for (const c of b.cells) if (c.alive) this.later(0.25 + c.lv * 0.08 + Math.random() * 0.2, c, V((Math.random() - 0.5) * 3, -1, (Math.random() - 0.5) * 3));
  }
  later(dt, cell, vel, o) { this.queue.push({ at: this.t + dt, cell, vel, o, flav: this.flav }); }
  // soot on what still stands near a fire
  soot(p, r) { const L = {}; for (const b of this.near(p, r)) { b.local(p, L); for (const c of b.cells) if (c.alive && !c.sooty && this.gap(c, L) <= r) { c.sooty = true; this.hurt(b); const G = c.geo, a = G.col.array; for (let i = c.v0 * 3; i < c.v1 * 3; i += 3) { a[i] *= 0.62; a[i + 1] *= 0.56; a[i + 2] *= 0.54; } if (!G.full) G.col.addUpdateRange(c.v0 * 3, (c.v1 - c.v0) * 3); G.col.needsUpdate = true; } } }
  // a chip: one point of damage; the cell darkens and sheds a little
  chipCell(c, vel, n = 1) {
    if (!c.alive) return; this.hurt(c.b);
    c.hp -= n; this.stat.chipped++;
    if (c.hp <= 0) { this.destroy(c, vel); return; }
    const G = c.geo, a = G.col.array, k = 0.8;
    for (let i = c.v0 * 3; i < c.v1 * 3; i += 3) { a[i] *= k; a[i + 1] *= k * 0.97; a[i + 2] *= k * 0.94; }
    if (!G.full) G.col.addUpdateRange(c.v0 * 3, (c.v1 - c.v0) * 3); G.col.needsUpdate = true;
    const P = c.P, at = V(c.cw.x - vel.x * 0.12, Math.min(c.cw.y, 1.6 + Math.random()), c.cw.z - vel.z * 0.12);
    for (let i = 0; i < 2; i++) this.piece(SH.bit, at, _q.identity(), V((Math.random() - 0.5) * 5 - vel.x * 0.3, 2 + Math.random() * 3, (Math.random() - 0.5) * 5 - vel.z * 0.3), i ? P.wall || PAL.stone : P.accent || P.tile || PAL.stone, 0.8 + Math.random() * 0.5, false);
    this.puff(at, mix(P.wall || PAL.stone, [0.6, 0.56, 0.5], 0.5), 2, 0.9);
  }
  // how far a point is from a cell's box (the point in the building's own space)
  gap(c, L) { const B = c.box, dx = Math.max(B[0] - L.x, 0, L.x - B[3]), dy = Math.max(B[1] - L.y, 0, L.y - B[4]), dz = Math.max(B[2] - L.z, 0, L.z - B[5]); return Math.hypot(dx, dy, dz); }
  near(p, r) { return this.buildings.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < r + b.rad && p.y < b.top + r); }

  chip(p, r, vel, n = 1) {
    let hit = 0; const L = {}, found = [];
    for (const b of this.near(p, r)) { b.local(p, L); for (const c of b.cells) if (c.alive) { const d = this.gap(c, L); if (d <= r) found.push([d, c]); } }
    found.sort((a, b) => a[0] - b[0]);
    for (const [, c] of found.slice(0, r > 3 ? 14 : 3)) { this.chipCell(c, vel, n); hit++; }
    return hit;
  }
  // a hole at body height along dir
  punch(p, dir, rad = 1.5, len = 3, speed = 9) {
    let hit = 0; const L = {}, q = V(), y0 = p.y - 1.5, y1 = p.y + 2.0;
    for (const b of this.near(p, rad + len)) for (const c of b.cells) {
      if (!c.alive || c.box[4] < y0 || c.box[1] > y1) continue;
      let best = 99; for (let i = 0; i <= 4; i++) { q.copy(p).addScaledVector(dir, -0.5 + (len + 0.5) * i / 4); q.y = Math.min(Math.max(p.y, c.box[1] + 0.1), c.box[4] - 0.1); best = Math.min(best, this.gap(c, b.local(q, L))); }
      if (best <= rad) { if (this.destroy(c, V(dir.x * speed, 3, dir.z * speed))) hit++; }
    }
    return hit;
  }
  // everything along a path, from the ground up to `top`
  carve(p, dir, half, top, speed = 6) {
    let hit = 0; const L = {}, q = V(), side = V(-dir.z, 0, dir.x);
    for (const b of this.near(p, half + 2.5)) for (const c of b.cells) {
      if (!c.alive || c.box[1] >= top) continue;
      q.copy(c.cw); const rel = q.sub(p), along = rel.x * dir.x + rel.z * dir.z, across = rel.x * side.x + rel.z * side.z;
      const ex = c.kind === 'prop' ? Math.max(c.col.hw, c.col.hd) : 1.5;
      if (Math.abs(along) <= 1.6 + ex * 0.2 && Math.abs(across) <= half + ex * 0.45) { const s = Math.sign(across) || (Math.random() < 0.5 ? -1 : 1); if (this.destroy(c, V(side.x * s * speed + dir.x * 3, 3.5, side.z * s * speed + dir.z * 3))) hit++; }
    }
    return hit;
  }
  // from the top down, in a bowl
  crater(p, r, depth, not) {
    let hit = 0;
    for (const b of this.near(p, r)) if (b !== not) for (const col of b.cols) {
      const d = Math.hypot(col.wx - p.x, col.wz - p.z), R = r + Math.max(col.hw, col.hd) * 0.7; if (d > R) continue;
      const n = Math.max(1, Math.round(depth * (1 - (d / R) ** 2))), alive = col.cells.filter((c) => c.alive);
      for (let i = 0; i < n && alive.length; i++) { const c = alive.pop(), o = V(col.wx - p.x, 0, col.wz - p.z).setLength(d > 0.3 ? 4 : 0); this.later(i * 0.04, c, o.setY(7)); hit++; }
    }
    return hit;
  }
  // from the ground up through one spot
  shaft(p, h, r, one) {
    let hit = 0, best = null;
    if (one) { for (const b of this.near(p, r + 1)) for (const col of b.cols) { const d = Math.hypot(col.wx - p.x, col.wz - p.z); if (col.cells.some((c) => c.alive) && d <= r + Math.max(col.hw, col.hd) * 0.8 && (!best || d < best.d)) best = { d, col }; } if (!best) return 0; }
    for (const b of this.near(p, r + 1)) for (const col of b.cols) {
      const d = Math.hypot(col.wx - p.x, col.wz - p.z); if (d > r + Math.max(col.hw, col.hd) * 0.8 || (one && col !== best.col)) continue;
      col.cells.forEach((c, i) => { if (c.alive && c.box[1] < h) { this.later(i * 0.05, c, V((Math.random() - 0.5) * 4, 11, (Math.random() - 0.5) * 4)); hit++; } });
    }
    return hit;
  }
  // everything in a ball, as a ring that spreads
  level(p, R, speed = 45) {
    let hit = 0;
    for (const b of this.near(p, R)) for (const c of b.cells) {
      if (!c.alive) continue; const d = c.cw.distanceTo(p); if (d > R + 1) continue;
      const o = c.cw.clone().sub(p).setY(0); o.setLength(6 + 8 * Math.max(0, 1 - d / R)).setY(5);
      this.later(d / speed, c, o); hit++;
    }
    return hit;
  }
  // toward a core: the nearest few cells each call, and their pieces are drawn in
  implode(p, R) {
    const found = []; for (const b of this.near(p, R)) for (const c of b.cells) if (c.alive) { const d = c.cw.distanceTo(p); if (d < R) found.push([d - c.cw.y * 0.4, c]); }
    found.sort((a, b) => a[0] - b[0]);
    for (const [, c] of found.slice(0, 7)) this.destroy(c, p.clone().sub(c.cw).setLength(7));
    this.pulls.push({ p: p.clone(), R: R + 8, until: this.t + 0.7 });
    return Math.min(7, found.length);
  }
  // a blade: a tilted plane through every building in reach; the part above it slides down the cut, tips off the edge and
  // breaks on the ground. o: hi = how high up the building (0 to 1), th = how steep, twice = a second cut the other way
  // a moment later, so two blocks slide apart
  cut(p, dir, reach, tag, o = {}) {
    let hit = 0; const hi = o.hi || 0.45, th = o.th || 0.4;
    for (const b of this.near(p, reach).sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - u.rad - Math.hypot(v.x - p.x, v.z - p.z) + v.rad)) {
      const smash = (d) => { const L = b.local(p); for (const c of b.cells) if (c.alive && this.gap(c, L) <= d && this.destroy(c, V(dir.x * 7, 3, dir.z * 7))) hit++; };      // this one only: a punch here also knocked the ground floor out of the house next to a street lamp
      if (b.prop) { smash(2); continue; }
      if (this.t - b.cutT < 0.5 || (tag && b.cutTag === tag.id)) { hit++; continue; }      // the same blow again: counted, or its fallback smashed the ground floor and the whole house sank before the gap showed
      const H = Math.max(...b.cells.filter((c) => c.alive).map((c) => c.box[4]), 0), S = this.src; if (H < 2.4) { smash(3); continue; }
      // it slides across the picture whichever way the blow went: sliding straight away from the camera, a block hardly seemed to move
      const cam = this.ctx.camera.position, sd = V(-(b.z - cam.z), 0, b.x - cam.x); if (sd.lengthSq() < 0.01) sd.set(-dir.z, 0, dir.x); sd.normalize(); { const s = sd.x * dir.x + sd.z * dir.z; if (Math.abs(s) > 0.2 ? s < 0 : this.stat.cuts % 2) sd.negate(); }      // the way the blow pushes it, or by turns
      const job = (y, down, t) => { const fl = this.flav, hue = this.hue, n = UP.clone().multiplyScalar(Math.cos(t)).addScaledVector(down, Math.sin(t)).normalize(), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, V(b.x, y, b.z)); return Object.assign(() => { const kf = this.flav, kh = this.hue; this.flav = fl; this.hue = hue; const ok = this.slice(b, plane, down, { th: t, drawn: !!S }); this.flav = kf; this.hue = kh; if (ok) this.stat.cuts++; return ok; }, { plane }); };
      // one building is cut in a step and the rest wait their turn: Sen's ultimate cut eleven at once in the open world, 128 ms in one step
      const two = o.twice && H > 6.5 && (!S || this.strokes === 0), reach1 = S && S.kind !== 'fall' ? S.at.y + (two ? 3.8 : 2.4) : 99, y1 = Math.max(1.6, Math.min(H * (two ? Math.max(hi, 0.66) : hi) + 0.4, H - 1, reach1)), first = job(y1, sd, Math.min(th, Math.atan(Math.max(0.35, (y1 - 0.3) / Math.max(2, b.rad)))));
      b.cutT = this.t; b.cutTag = tag ? tag.id : 0; hit += 3;
      const second = two ? job(Math.max(1.6, Math.min(H * 0.34, y1 - 1.8)), sd.clone().negate(), 0.34) : null;
      // the edge is drawn first, in the plane of the cut, and the block is cut when it is through (cutfx.js)
      if (S) {
        const order = this.strokes++, wait = order * 0.03, T = cutTime(S.kind, false);
        if (!order && !(this.shot && this.ctx.g.now - this.shot.t < 1 && this.ctx.g.now >= this.shot.t)) this.shot = { b, plane: first.plane, down: sd.clone(), t: this.ctx.g.now };      // where the camera should look (cutcam.js): the first cut of a blow, one at a time
        const stroke = (at, j, back) => { const draw = () => { this.ctx.fx.style = S.style; drawCut(this.ctx.fx, b, j.plane, Object.assign({}, S, { back, full: order < (S.kind === 'beam' ? 2 : 4), top: (x, z) => this.top(x, z) })); }; if (at > 0) this.timed.push({ at: this.t + at, job: draw, now: true }); else draw(); };
        stroke(wait, first, false); this.timed.push({ at: this.t + wait + T, job: first }); b.cutT = this.t + wait + T;
        if (second) { stroke(wait + T, second, true); this.timed.push({ at: this.t + wait + T + cutTime(S.kind, true), job: second }); }
        continue;
      }
      if (this.sliced++ < 1) first(); else this.cutQ.push(first);
      if (two) this.timed.push({ at: this.t + 0.2, job: second });
    }
    return hit;
  }
  // a building with its foot knocked away falls over in one piece, toward the side that is gone
  topple(b, vel) {
    const d = V(), lost = V(); let n = 0; for (const k of b.cols) if (!k.cells[0].alive) { lost.x += k.wx - b.x; lost.z += k.wz - b.z; n++; }
    d.copy(lost); if (d.lengthSq() < 0.5) d.set(vel.x, 0, vel.z); if (d.lengthSq() < 0.01) d.set(1, 0, 0); d.setY(0).normalize();
    const cam = this.ctx.camera.position; if (d.x * (cam.x - b.x) + d.z * (cam.z - b.z) > 0.6 * Math.hypot(cam.x - b.x, cam.z - b.z) && Math.hypot(cam.x - b.x, cam.z - b.z) < b.top + b.rad + 4) d.set(-d.z, 0, d.x);      // not onto the lens
    const fl = this.flav, hue = this.hue; this.cutQ.push(() => { const kf = this.flav, kh = this.hue; this.flav = fl; this.hue = hue; const ok = this.slice(b, new THREE.Plane().setFromNormalAndCoplanarPoint(UP.clone(), V(b.x, 0.35, b.z)), d, { topple: true }); for (const c of b.cells) if (c.alive) this.destroy(c, V(0, 1, 0), { quiet: true }); this.flav = kf; this.hue = kh; return ok; });      // its foot goes with it: nothing knee-high stays behind
  }
  slice(b, plane, slideDir, o = {}) {
    const above = [], cross = [], cv = V(), capT = [], capL = [];
    for (const c of b.cells) {
      if (!c.alive) continue; let lo = 9, hi = -9;
      for (let i = 0; i < 8; i++) { b.world(c.box[i & 1 ? 3 : 0], c.box[i & 2 ? 4 : 1], c.box[i & 4 ? 5 : 2], cv); const d = plane.distanceToPoint(cv); lo = Math.min(lo, d); hi = Math.max(hi, d); }
      if (lo >= -0.02) above.push(c); else if (hi > 0.15) cross.push(c);
    }
    if (!above.length && !cross.length) return false; this.hurt(b);
    const runs = new Map(), lids = new Map();      // which points of the top belong to which cell, so a piece of the house can be taken out of it
    const top = { P: [], N: [], C: [], O: [] }, low = { P: [], N: [], C: [], O: [] }, n = plane.normal;
    const A = V(), B = V(), Cc = V(), fn = V();
    const tri = (o, a, b2, c, ca, cb, cc, nrm) => { if (!nrm) { fn.copy(b2).sub(a).cross(Cc.copy(c).sub(a)).normalize(); nrm = fn; } const x = nrm.x, y = nrm.y, z = nrm.z; o.P.push(a.x, a.y, a.z, b2.x, b2.y, b2.z, c.x, c.y, c.z); o.N.push(x, y, z, x, y, z, x, y, z); o.O.push(x, y, z, x, y, z, x, y, z); o.C.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]); };
    const lerpC = (a, b2, t) => [a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, a[2] + (b2[2] - a[2]) * t];
    // whole cells above the plane go with the top as they are
    // one convex part against the plane: its triangles go to the top, to the stump, or are split, and the hole is closed with one fan
    let own = null; const mark = (s0) => { const e = low.P.length / 3; if (own && e > s0) own.push(s0, e); };
    const solid = (T3, cap) => {
      const ring = [], s0 = low.P.length / 3;
      for (const [pts, cols] of T3) {
        const d = pts.map((q) => plane.distanceToPoint(q));
        const np = d.filter((x) => x > 0).length;
        if (np === 3) { tri(top, pts[0], pts[1], pts[2], cols[0], cols[1], cols[2]); continue; }
        if (np === 0) { tri(low, pts[0], pts[1], pts[2], cols[0], cols[1], cols[2]); continue; }
        // one corner alone on its side: rotate it to the front
        const lone = np === 1 ? d.findIndex((x) => x > 0) : d.findIndex((x) => x <= 0), i0 = lone, i1 = (lone + 1) % 3, i2 = (lone + 2) % 3;
        const t1 = d[i0] / (d[i0] - d[i1]), t2 = d[i0] / (d[i0] - d[i2]);
        const p1 = pts[i0].clone().lerp(pts[i1], t1), p2 = pts[i0].clone().lerp(pts[i2], t2), c1 = lerpC(cols[i0], cols[i1], t1), c2 = lerpC(cols[i0], cols[i2], t2);
        const sideA = np === 1 ? top : low, sideB = np === 1 ? low : top;
        tri(sideA, pts[i0], p1, p2, cols[i0], c1, c2); tri(sideB, p1, pts[i1], pts[i2], c1, cols[i1], cols[i2]); tri(sideB, p1, pts[i2], p2, c1, cols[i2], c2);
        ring.push(p1, p2);
      }
      if (ring.length >= 3) {
        // the cut face: the points in order round their middle, drawn once facing up (the stump) and once down (the top)
        const mid = V(); ring.forEach((q) => mid.add(q)); mid.multiplyScalar(1 / ring.length);
        const u = V().crossVectors(Math.abs(n.y) < 0.9 ? UP : V(1, 0, 0), n).normalize(), w = V().crossVectors(n, u);
        ring.sort((a, b2) => Math.atan2(A.copy(a).sub(mid).dot(w), A.copy(a).sub(mid).dot(u)) - Math.atan2(B.copy(b2).sub(mid).dot(w), B.copy(b2).sub(mid).dot(u)));
        const raw = cap || mix(T3[0][1][0], [0.86, 0.8, 0.66], 0.6), dn = n.clone().negate();
        for (let i = 0; i < ring.length; i++) { const a = ring[i], b2 = ring[(i + 1) % ring.length]; if (a.distanceToSquared(b2) < 1e-8) continue; tri(low, mid, a, b2, raw, raw, raw, n); tri(top, mid, b2, a, raw, raw, raw, dn); if (!o.topple) { capL.push(mid.x, mid.y, mid.z, a.x, a.y, a.z, b2.x, b2.y, b2.z); capT.push(mid.x, mid.y, mid.z, b2.x, b2.y, b2.z, a.x, a.y, a.z); } }
      }
      mark(s0);
    };
    // the plain block inside a cell is its first three parts; where it would show, rooms take its place (rooms.js)
    const inner = (c) => c.kind === 'wall' && c.geo === this.main && c.parts.length >= 6, at0 = new Map(b.cells.map((c) => [c.col.ix + c.col.iz * 64 + c.lv * 4096, c]));
    const next = (c) => (d) => { const k = at0.get(c.col.ix + DIRS[d][0] + (c.col.iz + DIRS[d][1]) * 64 + c.lv * 4096); return k && k.alive ? k : null; };
    const box8 = Array.from({ length: 8 }, () => V()), d8 = new Float32Array(8);
    const rooms = (c, whole) => {
      for (const [x0, y0, z0, x1, y1, z1, col, cap] of roomBoxes(c, DIRS, next(c))) {
        let up = 0; for (let i = 0; i < 8; i++) { b.world(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0, box8[i]); d8[i] = plane.distanceToPoint(box8[i]); if (d8[i] > 0) up++; }
        if (whole || up === 8 || up === 0) { const q = whole || up ? top : low, s0 = low.P.length / 3; for (const [i, j, k] of BOX) tri(q, box8[i], box8[j], box8[k], col, col, col); mark(s0); continue; }
        const cs = [col, col, col]; solid(BOX.map(([i, j, k]) => [[box8[i], box8[j], box8[k]], cs]), cap);      // solid only reads its corners
      }
    };
    for (const c of above) {
      const r0 = top.P.length / 3;
      const open = !o.topple && inner(c) && DIRS.some((_, d) => !c.out[d] && !next(c)(d)); if (open) rooms(c, true);
      const G = c.geo, idx = G.g.index ? G.g.index.array : null, pa = G.pos0, ca = G.col.array, na = G.g.attributes.normal.array, oa = G.g.attributes.aOut.array;
      const each = (v) => { top.P.push(pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2]); top.N.push(na[v * 3], na[v * 3 + 1], na[v * 3 + 2]); top.C.push(ca[v * 3], ca[v * 3 + 1], ca[v * 3 + 2]); top.O.push(oa[v * 3], oa[v * 3 + 1], oa[v * 3 + 2]); };
      if (idx) for (let i = open ? c.parts[5] : c.i0; i < c.i1; i++) each(idx[i]); else for (let v = c.v0; v < c.v1; v++) each(v);
      runs.set(c, [r0, top.P.length / 3]);
    }
    // cells the plane passes through are cut part by part; every part is convex, so its cut face is one fan
    const ranges = [], nx = n.x, ny = n.y, nz = n.z, nw = plane.constant;
    for (const c of cross) {
      const G = c.geo, idx = G.g.index ? G.g.index.array : null, pa = G.pos0, ca = G.col.array, start = low.P.length / 3;
      const parts = c.parts, hollow = inner(c), r0 = top.P.length / 3; own = [];
      if (hollow) rooms(c, false);
      for (let k = hollow ? 6 : 0; k < parts.length; k += 2) {
        // most parts are not touched by the blade: those are copied as they are, which is most of the work saved
        let dn = 1e9, dx = -1e9; for (let i = parts[k]; i < parts[k + 1]; i++) { const v = (idx ? idx[i] : i) * 3; if (pa[v + 1] < HIDE / 2) continue; const d = nx * pa[v] + ny * pa[v + 1] + nz * pa[v + 2] + nw; if (d < dn) dn = d; if (d > dx) dx = d; }
        if (dx < dn) continue;
        if (dn > 0 || dx <= 0) { const q = dn > 0 ? top : low, s0 = low.P.length / 3, na = G.g.attributes.normal.array, oa = G.g.attributes.aOut.array; for (let i = parts[k]; i < parts[k + 1]; i++) { const v = (idx ? idx[i] : i) * 3; q.P.push(pa[v], pa[v + 1], pa[v + 2]); q.N.push(na[v], na[v + 1], na[v + 2]); q.C.push(ca[v], ca[v + 1], ca[v + 2]); q.O.push(oa[v], oa[v + 1], oa[v + 2]); } mark(s0); continue; }
        const T3 = [];
        for (let i = parts[k]; i < parts[k + 1]; i += 3) {
          const vi = idx ? [idx[i], idx[i + 1], idx[i + 2]] : [i, i + 1, i + 2];
          if (pa[vi[0] * 3 + 1] < HIDE / 2) continue;
          T3.push([vi.map((v) => V(pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2])), vi.map((v) => [ca[v * 3], ca[v * 3 + 1], ca[v * 3 + 2]])]);
        }
        solid(T3);
      }
      ranges.push([c, start, low.P.length / 3, own]); if (top.P.length / 3 > r0) { if (!lids.has(c.col)) lids.set(c.col, []); lids.get(c.col).push([r0, top.P.length / 3]); }
    }
    const mk = (o) => { const g = new THREE.BufferGeometry(); const pos = new THREE.Float32BufferAttribute(o.P, 3); pos.setUsage(THREE.DynamicDrawUsage); const col = new THREE.Float32BufferAttribute(o.C, 3); col.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); g.setAttribute('color', col); g.setAttribute('aOut', new THREE.Float32BufferAttribute(o.O, 3)); g.boundingSphere = new THREE.Sphere(V(), 500); return g; };
    const meshes = (g) => { const mesh = new THREE.Mesh(g, this.mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const ink = new THREE.Mesh(g, this.ink); ink.frustumCulled = false; this.group.add(mesh, ink); return { mesh, ink, g }; };
    // the stumps stay: their cells now own a run of the stump mesh
    if (low.P.length) {
      const g = mk(low), S = Object.assign(meshes(g), { pos: g.attributes.position, col: g.attributes.color, pos0: g.attributes.position.array.slice(), b }); this.stumps.push(S);
      for (const [c, v0, v1, parts] of ranges) {
        this.write(c.geo, c, false);
        if (!c.orig) c.orig = { v0: c.v0, v1: c.v1, i0: c.i0, i1: c.i1, parts: c.parts, box: c.box.slice() };
        c.geo = S; c.v0 = v0; c.v1 = v1; c.parts = parts; c.shown = !c.col.cut; if (!c.shown) this.write(S, c, false);
        const yc = -(plane.normal.x * c.cw.x + plane.normal.z * c.cw.z + plane.constant) / plane.normal.y; c.box[4] = Math.max(c.box[1] + 0.4, Math.min(c.box[4], yc + 0.3)); c.hp = Math.min(c.hp, 2);
        if (v1 === v0) { c.alive = false; }
      }
    }
    // a low house has no whole cell above the cut, only the sliced part of each: the block was made without any and was gone in
    // its first step, so the roof vanished (Garo, Kestra). Now every such part is a piece of its own that falls, breaks and lies
    const caps = []; if (!o.topple && above.length < 4) for (const [col, rs] of [...lids]) {
      if (above.some((c) => c.col === col)) continue;      // goes with the cell over it
      const src = cross.filter((c) => c.col === col).sort((a, d) => d.lv - a.lv)[0], lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
      for (const [a, e] of rs) for (let i = a * 3; i < e * 3; i += 3) { cv.set(top.P[i], top.P[i + 1], top.P[i + 2]); if (cv.y < HIDE / 2) continue; lo.min(cv); hi.max(cv); }
      if (hi.y < lo.y) continue; const box = src.box.slice(); box[1] = lo.y; box[4] = Math.max(lo.y + 0.2, hi.y); lids.delete(col);
      caps.push({ b, P: src.P, col, lv: 1, kind: 'roof', box, cw: lo.clone().add(hi).multiplyScalar(0.5), thick: hi.y - lo.y, lidRuns: rs });
    }
    // the top: one rigid thing that lifts, hangs, slides and tips, then bursts
    const ctr = V(); let cnt = 0;
    for (const c of above) { c.alive = false; c.gone = true; this.refresh(c); ctr.add(c.cw); cnt++; }
    for (const c of caps) { ctr.add(c.cw); cnt++; }
    if (!cnt) for (const c of cross) { ctr.add(c.cw); cnt++; }
    ctr.multiplyScalar(1 / Math.max(1, cnt));
    for (const col of b.cols) this.height(col);
    const th = o.th || 0.4, down = slideDir.clone().setY(0).normalize(), xs = b.cols.map((k) => k.wx * down.x + k.wz * down.z);
    // the cut faces glow in the hero's colour and cool down
    const glow = (P, off) => { if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: this.hue, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.frustumCulled = false; m.renderOrder = 2; this.group.add(m); return m; };
    const hot = glow(capL); if (hot) this.hots.push({ m: hot, t: 0, life: 0.75, b });
    if (top.P.length) {
      const g = mk(top), S = meshes(g), w = Math.max(1.5, Math.max(...xs) - Math.min(...xs)) / 2 + 1.4;
      const dh = down.clone().multiplyScalar(Math.cos(th)).setY(-Math.sin(th)), hc = glow(capT); if (hc) this.hots.push({ m: hc, t: 0, life: 0.75, slab: S });
      const { groups, small } = this.pickHunks(above.concat(caps.filter((c) => c.thick > 0.7))); small.push(...caps.filter((c) => c.thick <= 0.7));      // a sliver only breaks into tiles
      this.slabs.push(Object.assign(S, { t: 0, n: n.clone(), dh, ctr, cells: small, groups, runs, lids, total: above.length + caps.length, b, axis: V().crossVectors(UP, down).normalize(), th, w, down, topple: !!o.topple, off: V(), v: V(), ang: 0, om: 0, free: false, land: 0, hot: hc, pivot: ctr.clone().addScaledVector(down, w * 0.8).setY(0.3), hold: o.topple ? 0.02 : 0.05, y0: -(n.x * b.x + n.z * b.z + plane.constant) / n.y, M: new THREE.Matrix4() }));
      if (o.topple) { this.stat.toppled = (this.stat.toppled || 0) + 1; this.ctx.snd.play('crumble', { p: 0.45, g: 1 }); }
    }
    if (!o.topple && !o.drawn) { const yc = -(n.x * ctr.x + n.z * ctr.z + plane.constant) / n.y, tn = Math.tan(th), R = b.rad + 1.5, a = ctr.clone().addScaledVector(down, -R).setY(yc + tn * R), e = ctr.clone().addScaledVector(down, R).setY(Math.max(0.2, yc - tn * R)); if (this.ctx.fx.cutLine) this.ctx.fx.cutLine(a, e, 0.6, this.hue); }
    if (!o.topple) this.timed.push({ at: this.t + 1.15, now: true, job: () => this.dregs(b) });
    return true;
  }

  // ───────── hunks: whole parts of a house that break off a fallen block ─────────
  // Up to six parts of the block (a room with its wall and window, two rooms, a corner with its roof) fall as solid bodies, so it
  // is plain what it was. They are chosen when the cut is made, so the block comes apart along them. A moment after they
  // land they are eaten away (they used to lie there as walls until the round ended: Ray, 2026-12-23, wanted leftovers gone)
  pickHunks(cells) {
    const left = new Set(cells), groups = []; let quota = Math.min(6, Math.ceil(cells.length * 0.45));
    const pool = cells.slice().sort(() => Math.random() - 0.5);
    while (quota > 0 && pool.length) {
      const c = pool.pop(); if (!left.has(c)) continue; left.delete(c); const gr = [c]; quota--;
      const by = [...left].filter((k) => k !== c && ((k.col === c.col && Math.abs(k.lv - c.lv) === 1) || (k.lv === c.lv && k.kind === c.kind && Math.abs(k.col.ix - c.col.ix) + Math.abs(k.col.iz - c.col.iz) === 1)));
      if (by.length && Math.random() < 0.75) { const k = by.find((q) => q.col === c.col && (q.kind === 'roof' || c.kind === 'roof')) || by[(Math.random() * by.length) | 0]; left.delete(k); gr.push(k); gr.sort((a, d) => a.lv - d.lv); }
      groups.push(gr);
    }
    return { groups, small: [...left] };
  }
  // take a cell's points out of the block that carried it
  unrun(s, c, run = s.runs.get(c)) { if (c && c.lidRuns) { for (const r of c.lidRuns) this.unrun(s, null, r); return; } if (!run) return; const at = s.g.attributes.position, a = at.array; for (let i = run[0] * 3; i < run[1] * 3; i += 3) { a[i] = 0; a[i + 1] = HIDE; a[i + 2] = 0; } at.addUpdateRange(run[0] * 3, (run[1] - run[0]) * 3); at.needsUpdate = true; }
  // the points of some cells, in their own space: rooms where the plain block was, open to the sides that broke
  hunkGeometry(s, cells) {
    const b = s.b, P = [], N = [], C = [], O = [], q = V(), set = new Set(cells), A = V(), B = V();
    const box8 = Array.from({ length: 8 }, () => V());
    const lone = (c) => (d) => cells.find((k) => k !== c && k.lv === c.lv && k.col.ix === c.col.ix + DIRS[d][0] && k.col.iz === c.col.iz + DIRS[d][1]) || null;
    for (const c of cells) {
      if (c.lidRuns) { const g = s.g.attributes, pp = g.position.array, nn = g.normal.array, cc = g.color.array, oo = g.aOut.array; for (const run of c.lidRuns) for (let i = run[0] * 3; i < run[1] * 3; i += 3) { if (pp[i + 1] < HIDE / 2) continue; for (let k = 0; k < 3; k++) { P.push(pp[i + k]); N.push(nn[i + k]); C.push(cc[i + k]); O.push(oo[i + k]); } } continue; }
      const G = c.geo, idx = G.g.index ? G.g.index.array : null, pa = G.pos0, ca = G.col.array, na = G.g.attributes.normal.array, oa = G.g.attributes.aOut.array, hollow = c.kind === 'wall' && G === this.main && c.parts.length >= 6;
      const list = hollow ? roomBoxes(c, DIRS, lone(c)).concat(this.tornEdges(c, cells, lone(c))) : [];
      for (const [x0, y0, z0, x1, y1, z1, col] of list) {
        for (let i = 0; i < 8; i++) b.world(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0, box8[i]);
        for (const tr of BOX) { A.copy(box8[tr[1]]).sub(box8[tr[0]]).cross(B.copy(box8[tr[2]]).sub(box8[tr[0]])).normalize(); for (const i of tr) { const v = box8[i]; P.push(v.x, v.y, v.z); N.push(A.x, A.y, A.z); O.push(A.x, A.y, A.z); C.push(col[0], col[1], col[2]); } }
      }
      const each = (v) => { v *= 3; if (pa[v + 1] < HIDE / 2) return; P.push(pa[v], pa[v + 1], pa[v + 2]); N.push(na[v], na[v + 1], na[v + 2]); C.push(ca[v], ca[v + 1], ca[v + 2]); O.push(oa[v], oa[v + 1], oa[v + 2]); };
      if (idx) for (let i = hollow ? c.parts[5] : c.i0; i < c.i1; i++) each(idx[i]); else for (let v = c.v0; v < c.v1; v++) each(v);
      // the cut-through storey under it goes with it
      const lid = s.lids.get(c.col), tall = cells.some((k) => k !== c && k.col === c.col); if (lid && tall) { for (const run of lid) this.unrun(s, null, run); s.lids.delete(c.col); } else if (lid && !set.has(c.col)) { set.add(c.col); s.lids.delete(c.col); const g = s.g.attributes, pp = g.position.array, nn = g.normal.array, cc = g.color.array, oo = g.aOut.array; for (const run of lid) { for (let i = run[0] * 3; i < run[1] * 3; i++) { P.push(pp[i]); N.push(nn[i]); C.push(cc[i]); O.push(oo[i]); } this.unrun(s, null, run); } }
    }
    // turned square to the house and put round its own middle
    const cs = b.cos, sn = b.sin, lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), turn = (a) => { for (let i = 0; i < a.length; i += 3) { const x = a[i], z = a[i + 2]; a[i] = x * cs - z * sn; a[i + 2] = x * sn + z * cs; } };
    turn(P); turn(N); turn(O); for (let i = 0; i < P.length; i += 3) { q.set(P[i], P[i + 1], P[i + 2]); lo.min(q); hi.max(q); }
    const mid = lo.clone().add(hi).multiplyScalar(0.5); for (let i = 0; i < P.length; i += 3) { P[i] -= mid.x; P[i + 1] -= mid.y; P[i + 2] -= mid.z; }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C], ['aOut', O]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    const he = hi.sub(lo).multiplyScalar(0.5); g.boundingSphere = new THREE.Sphere(V(), he.length());
    return { g, he, at: V(mid.x * cs + mid.z * sn, mid.y, -mid.x * sn + mid.z * cs) };
  }
  // what sticks out where a room was torn from the next one: joists, and stubs of the wall
  tornEdges(c, cells, next) {
    const [bx, by, bz] = c.box, P = c.P, R = Math.random, out = [], wood = P.timber || PAL.timberDk, wall = P.wall || PAL.plaster, up = cells.some((k) => k.col === c.col && k.lv === c.lv + 1), under = cells.some((k) => k.col === c.col && k.lv === c.lv - 1);
    if (!under) for (let i = 0; i < 4; i++) out.push([bx + 0.1, by - 0.16, bz + 0.25 + i * 0.75, bx + 2.9, by, bz + 0.45 + i * 0.75, mul(wood, 0.8 + R() * 0.3)]);
    DIRS.forEach(([dx, dz], d) => {
      const at = (u0, u1, y0, y1, o0, o1, col) => out.push(dx ? [dx < 0 ? bx - o1 : bx + 3 + o0, y0, bz + u0, dx < 0 ? bx - o0 : bx + 3 + o1, y1, bz + u1, col] : [bx + u0, y0, dz < 0 ? bz - o1 : bz + 3 + o0, bx + u1, y1, dz < 0 ? bz - o0 : bz + 3 + o1, col]);
      if (c.out[d]) { if (!up) for (let u = 0.05; u < 2.6;) { const w = 0.3 + R() * 0.6; if (R() < 0.75) at(u, Math.min(2.95, u + w), by + CELL, by + CELL + 0.12 + R() * 0.6, -0.26, -0.02, mul(wall, 0.9 + R() * 0.12)); u += w; } return; }
      if (next(d)) return;
      for (let i = 0; i < 4; i++) { const u = 0.3 + i * 0.72 + R() * 0.12; at(u, u + 0.18, by + 0.02, by + 0.18, -0.05, 0.12 + R() * 0.65, mul(wood, 0.85 + R() * 0.3)); if (R() < 0.6) at(u, u + 0.16, by + CELL - 0.17, by + CELL - 0.02, -0.05, 0.1 + R() * 0.5, wood); }
    });
    return out;
  }
  hunk(s, cells, M, pivot, v, wait) {
    const w = cells[0].cw.clone().applyMatrix4(M);
    // not into a wall that still stands, nor onto somebody's head: there it breaks up as before
    const ws = cells.map((c) => c.cw.clone().applyMatrix4(M)), bad = this.cols.some((k) => k.h > 0.5 && ws.some((q) => q.y < k.h + 0.5 && Math.hypot(k.wx - q.x, k.wz - q.z) < 1.8)) || this.ctx.g.P.some((f) => Math.hypot(f.pos.x - w.x, f.pos.z - w.z) < 2.4);
    if (bad && wait) return false;      // a moment later it may be clear of the wall
    this.stat.broken += cells.length;
    if (bad) { for (const c of cells) { this.unrun(s, c); const q = c.cw.clone().applyMatrix4(M); this.shatter(c, v, q.setY(Math.max(0.8, q.y))); } return; }
    const { g, he, at } = this.hunkGeometry(s, cells); for (const c of cells) this.unrun(s, c);
    const p = at.clone().applyMatrix4(M), q = new THREE.Quaternion().setFromAxisAngle(s.axis, s.ang).multiply(new THREE.Quaternion().setFromAxisAngle(UP, s.b.yaw));
    const vel = V().crossVectors(s.axis, p.clone().sub(V(pivot.x + s.off.x, pivot.y + s.off.y, pivot.z + s.off.z))).multiplyScalar(s.om); if (!s.topple) vel.addScaledVector(s.v, 0.8);
    vel.x += (Math.random() - 0.5) * 2.4; vel.z += (Math.random() - 0.5) * 2.4; if (vel.length() > 14) vel.setLength(14);
    const R = this.ctx.RAPIER, wd = this.ctx.world(), box = he.clone().multiplyScalar(0.88), om = s.om * 0.7;
    const low = this.reach(q, box) - 0.3; if (p.y < low) p.y = low;      // let go with its middle under the ground it was pushed down, not up
    const body = wd.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(q).setLinvel(vel.x, vel.y, vel.z).setAngvel({ x: s.axis.x * om + Math.random() - 0.5, y: Math.random() - 0.5, z: s.axis.z * om + Math.random() - 0.5 }).setLinearDamping(0.1).setAngularDamping(0.9).setCanSleep(true));
    wd.createCollider(R.ColliderDesc.cuboid(box.x, box.y, box.z).setDensity(1.3).setFriction(0.9).setRestitution(0).setCollisionGroups(0x00040007), body);
    // a lump off the middle of every face: it comes to rest tilted, as on its own debris (a plain box stood up straight like a small whole house)
    for (let k = 0; k < 6; k++) { const i = k >> 1, side = k & 1 ? 1 : -1, L = V(), u = V().setComponent((i + 1) % 3, 1), w2 = V().setComponent((i + 2) % 3, 1), sg = () => (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4); L.addScaledVector(u, box.getComponent((i + 1) % 3) * sg()).addScaledVector(w2, box.getComponent((i + 2) % 3) * sg()).setComponent(i, side * (box.getComponent(i) + 0.12)); wd.createCollider(R.ColliderDesc.cuboid(0.3, 0.3, 0.3).setTranslation(L.x, L.y, L.z).setDensity(0.2).setFriction(0.9).setRestitution(0).setCollisionGroups(0x00040007), body); }
    const mesh = new THREE.Mesh(g, this.mat), ink = new THREE.Mesh(g, this.ink); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh, ink);
    const h = { g, mesh, ink, body, p, q, he, box, cells, rad: he.length() * 0.85, age: 0, still: 0, vy: vel.y, hp: 2, thud: 0, down: 0, bite: null, gone: 0, hue: this.hue }; this.hunks.push(h); this.placeHunk(h);
    this.stat.hunks = (this.stat.hunks || 0) + 1;
    for (const q of ws) this.shatter(cells[0], v, q.setY(Math.max(0.8, q.y)));      // what tore off round it
    if (this.hunks.length > HUNK_CAP) { const k = this.hunks.find((q) => !q.bite); if (k) this.melt(k); }
  }
  reach(q, box) { return [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].reduce((m, a, i) => m + Math.abs(a.applyQuaternion(q).y) * box.getComponent(i), 0); }
  placeHunk(h) { for (const m of [h.mesh, h.ink]) { m.position.copy(h.p); m.quaternion.copy(h.q); } }
  dropHunk(h) { if (h.body) { this.ctx.world().removeRigidBody(h.body); h.body = null; } if (h.bite) { this.bites.push(h.bite); h.bite = null; } this.group.remove(h.mesh, h.ink); h.g.dispose(); }
  breakHunk(h, vel) { const i = this.hunks.indexOf(h); if (i >= 0) this.hunks.splice(i, 1); this.dropHunk(h); for (const c of h.cells) this.shatter(c, vel, h.p.clone().add(V((Math.random() - 0.5) * h.he.x, 0, (Math.random() - 0.5) * h.he.z)).setY(Math.max(0.8, h.p.y))); this.ctx.snd.play('crumble', { gap: 0.1, p: 0.8, g: 0.8 }); }
  bite(hue) { const m = this.bites.pop() || biteMats(); m.u.uGone.value = 0; m.u.uLine.value = 1e6; m.u.uHue.value.set(hue); return m; }
  // it goes: eaten away from many spots at once with a glowing edge, and a breath of dust
  melt(h) { h.bite = this.bite(h.hue || '#ffdf9a'); h.bite.u.uGone.value = 0.01; h.mesh.material = h.bite.skin; h.ink.material = h.bite.ink; h.mesh.castShadow = false; this.puff(h.p, [0.86, 0.82, 0.74], 3, 1.5); this.ctx.fx.embers(h.p, [h.hue || '#ffdf9a', '#ffffff', '#ffd9a0'], 8, 5); }
  stepHunks(dt) {
    for (let i = this.hunks.length - 1; i >= 0; i--) {
      const h = this.hunks[i], b = h.body; h.age += dt; if (h.f) { this.stepFell(h, dt); if (h.gone >= 1) { this.hunks.splice(i, 1); this.dropHunk(h); } continue; } if (!b) continue;
      const t = b.translation(), r = b.rotation(), v = b.linvel(), w = b.angvel(); h.p.set(t.x, t.y, t.z); h.q.set(r.x, r.y, r.z, r.w); this.placeHunk(h);
      // let go inside something solid, a body is thrown out of it (one flew to 120 m): it may roll and drop, never leap
      const sp = Math.hypot(v.x, v.z), vy = Math.min(v.y, 1.5), top = h.age < 0.5 ? 8 : 13, k = sp > top ? top / sp : 1; if (vy !== v.y || k < 1) b.setLinvel({ x: v.x * k, y: vy, z: v.z * k }, true);
      { const m = Math.min(h.box.x, h.box.y, h.box.z) * 0.85; if (h.p.y < m) { h.p.y = m + 0.05; b.setTranslation({ x: t.x, y: h.p.y, z: t.z }, true); if (v.y < 0) b.setLinvel({ x: v.x * k, y: 0, z: v.z * k }, true); this.placeHunk(h); } }
      if (h.p.y < -4) { this.hunks.splice(i, 1); this.dropHunk(h); continue; }
      if (h.vy < -3.5 && v.y > h.vy * 0.4 && h.thud < 2) { h.thud++; h.down = h.down || h.age; const at = h.p.clone().setY(0.3); this.puff(at, [0.74, 0.7, 0.62], 4, 2); this.ctx.fx.dust(at, 6, 2.4); this.ctx.fx.shake = Math.max(this.ctx.fx.shake, 0.22); this.ctx.snd.play('crumble', { gap: 0.08, p: 0.5, g: 0.9 }); }
      h.vy = v.y;
      h.still = sp * sp + v.y * v.y < 0.3 && w.x * w.x + w.y * w.y + w.z * w.z < 0.3 ? h.still + dt : 0;
      if (!h.bite && ((h.down && h.age - h.down > 0.16) || h.still > 0.1 || h.age > 2.4)) this.melt(h);
      if (h.bite) { h.gone += dt / MELT; h.bite.u.uGone.value = Math.min(1, h.gone); if (h.gone >= 1) { this.hunks.splice(i, 1); this.dropHunk(h); } }
    }
  }

  // ───────── a tree, a lamp or a pole struck down by hand ─────────
  // It topples away from whoever struck it, breaks where its crown lands, and is eaten away like every other part. A hunk without a body: it turns about its foot (h.f)
  slender(c) { const h = c.box[4] - c.box[1], w = Math.max(c.box[3], c.box[5]); return !!c.b.prop && h > 2.6 && w < 1 && h > w * 3.2; }
  fell(c, dir, heavy) {
    const b = c.b, { g, he, at } = this.hunkGeometry({ b, lids: new Map() }, [c]), y = g.attributes.position, keep = [], foot = V(b.x, 0, b.z), d = V(dir.x, 0, dir.z).normalize();
    // the stone tub a street tree stands in does not fall with it: it bursts
    for (let i = 0; i < y.count; i += 3) if (Math.max(y.getY(i), y.getY(i + 1), y.getY(i + 2)) + at.y > 0.62) keep.push(i, i + 1, i + 2);
    if (keep.length < y.count && b.cols[0].hw > 0.6) for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.random(); this.piece(SH.block, V(b.x + Math.cos(a) * 0.6, 0.35, b.z + Math.sin(a) * 0.6), _q.identity(), V(Math.cos(a) * 3, 2 + Math.random() * 2, Math.sin(a) * 3), PAL.stoneLt || PAL.stone, 0.5 + Math.random() * 0.3, false); }
    g.setIndex(keep); const mesh = new THREE.Mesh(g, this.mat), ink = new THREE.Mesh(g, this.ink), q0 = new THREE.Quaternion().setFromAxisAngle(UP, b.yaw); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh, ink);
    const h = { g, mesh, ink, body: null, p: at.clone(), q: q0.clone(), he, box: he.clone().multiplyScalar(0.88), cells: [c], rad: he.length() * 0.85, age: 0, still: 0, vy: 0, hp: 2, thud: 0, down: 0, bite: null, gone: 0, hue: '#ffe6b0', f: { d, axis: V(d.z, 0, -d.x), th: 0.03, om: heavy ? 2.1 : 1.4, k: 46 / Math.max(3, c.box[4]), foot, mid: at.clone().sub(foot), q0 } };
    this.hunks.push(h); this.placeHunk(h); if (this.hunks.length > HUNK_CAP) { const k = this.hunks.find((q) => !q.bite && !q.f); if (k) this.melt(k); }
  }
  stepFell(h, dt) {
    const F = h.f;
    if (!h.down) {
      F.om += F.k * Math.sin(Math.max(0.1, F.th)) * dt; F.th = Math.min(FLAT, F.th + F.om * dt); _q.setFromAxisAngle(F.axis, F.th); h.p.copy(F.mid).applyQuaternion(_q).add(F.foot); h.q.copy(_q).multiply(F.q0); this.placeHunk(h);
      if (F.th >= FLAT) { h.down = h.age; this.crash(h); }
    } else if (!h.bite && h.age - h.down > 0.12) this.melt(h);
    if (h.bite) { h.gone += dt / MELT; h.bite.u.uGone.value = Math.min(1, h.gone); }
  }
  // the crown hits the ground: pieces of it, in its own colours, from where they were
  crash(h) {
    const F = h.f, pos = h.g.attributes.position, col = h.g.attributes.color, ix = h.g.index.array, at = V(), top = F.mid.y * 2, R = Math.random, tint = [0.5, 0.46, 0.4]; let n = 0;
    for (let k = 0; k < 90 && n < 22; k++) {
      const i = ix[(R() * ix.length) | 0]; at.fromBufferAttribute(pos, i).applyQuaternion(h.q).add(h.p); const u = (at.x - F.foot.x) * F.d.x + (at.z - F.foot.z) * F.d.z, s = (at.x - F.foot.x) * -F.d.z + (at.z - F.foot.z) * F.d.x; if (u < top * (0.12 + R() * 0.4)) continue;
      const c = [col.getX(i), col.getY(i), col.getZ(i)], side = Math.sign(s) || 1; n++; for (let j = 0; j < 3; j++) tint[j] += (c[j] - tint[j]) * 0.2;
      this.piece(n % 3 ? SH.bit : SH.block, at.setY(Math.max(0.25, at.y)), _q.setFromEuler(_e.set(R() * 6, R() * 6, 0)).clone(), V(-F.d.z * side, 0, F.d.x * side).multiplyScalar(1.5 + R() * 4).addScaledVector(F.d, R() * 3).setY(2.5 + R() * 4), c, n % 3 ? 1.3 + R() * 0.9 : 0.6 + R() * 0.4, false);
    }
    const mid = F.foot.clone().addScaledVector(F.d, top * 0.62).setY(0.6); this.puff(mid, tint, 6, 2); this.ctx.fx.dust(mid.setY(0.2), 7, 2.6);
    const near = Math.max(0, 1 - Math.min(...this.ctx.g.P.map((f) => Math.hypot(f.pos.x - mid.x, f.pos.z - mid.z))) / 16); this.ctx.fx.shake = Math.max(this.ctx.fx.shake, 0.2 * near); this.ctx.snd.play('crumble', { gap: 0.05, p: 0.55, g: 0.35 + 0.5 * near });
  }

  // ───────── a broken house builds itself again (Ray, 2026-12-23) ─────────
  // Half a minute after the damage the lot is framed in light, and then the house grows out of the ground: the missing parts are drawn
  // as one mesh cut off at a height that climbs, its edge glowing, while pieces fly in off the ground and set into the wall where
  // it is growing. From the first moment it is solid. When it is up, the standing town's own points are shown again.
  hurt(b) { if (b.rise) this.endRise(b.rise); if (b.once) return; if (!this.hurts.has(b)) { this.hurts.add(b); b.fixAt = this.t + REBUILD; } b.hitT = this.t; }
  clear(b, pad = 1) { const L = {}; return !this.ctx.bodies().some((f) => { b.local(f.pos, L); return b.cols.some((k) => Math.abs(L.x - k.cx) < k.hw + pad && Math.abs(L.z - k.cz) < k.hd + pad); }); }
  mark(b) { if (!b.mark) { b.mark = frame(b.x, b.z, b.yaw, b.cols.map((k) => [k.cx, k.cz, k.hw, k.hd, k.cells[0].out])); this.group.add(b.mark); } return b.mark; }
  // the colours and the strength of what still stands: soot and chips go
  mend(b) {
    const M = this.main; for (const c of b.cells) { c.hp = c.hp0; c.sooty = false; M.col.array.set(M.col0.subarray(c.v0 * 3, c.v1 * 3), c.v0 * 3); if (!M.full) M.col.addUpdateRange(c.v0 * 3, (c.v1 - c.v0) * 3); }
    M.col.needsUpdate = true; this.hurts.delete(b); if (b.mark) b.mark.visible = false;
  }
  raise(b) {
    const M = this.main, lost = b.cells.filter((c) => !c.alive || c.geo !== M); if (!lost.length) { this.mend(b); return; }
    const from = Math.min(...lost.map((c) => (c.alive ? c.box[4] : c.box[1]))) - 0.3;      // a house cut in half grows from the cut
    for (const c of lost) { if (c.orig) { Object.assign(c, c.orig); c.orig = null; } c.geo = M; c.alive = true; c.gone = false; c.shown = false; c.rising = true; }
    this.stumps = this.stumps.filter((s) => { if (s.b !== b) return true; this.group.remove(s.mesh, s.ink); s.g.dispose(); return false; });
    b.down = false; b.cutT = b.due = -9; b.cutTag = undefined; this.mend(b);
    const R = { b, t: 0, y0: from, y1: Math.max(...lost.map((c) => c.box[4])) + 0.6, bite: this.bite('#ff9a1e'), dust: 0 }; R.T = 0.6 + 0.055 * (R.y1 - R.y0); b.rise = R; this.rises.push(R);
    for (const c of b.cells) this.refresh(c);
    for (const k of b.cols) { k.h = 0; this.height(k); }
    // the missing cells' points, out of the town as it was built
    const v0 = Math.min(...lost.map((c) => c.v0)), v1 = Math.max(...lost.map((c) => c.v1)), own = new Uint8Array(v1 - v0); for (const c of lost) own.fill(1, c.v0 - v0, c.v1 - v0);
    const pick = (idx) => { let lo = 0, hi = idx.length / 3; while (lo < hi) { const m = (lo + hi) >> 1; if (idx[m * 3] < v0) lo = m + 1; else hi = m; } const out = []; for (let k = lo * 3; k < idx.length && idx[k] < v1; k += 3) if (own[idx[k] - v0]) out.push(idx[k] - v0, idx[k + 1] - v0, idx[k + 2] - v0); return out; };
    const A = M.g.attributes, part = (a) => new THREE.BufferAttribute(a.slice(v0 * 3, v1 * 3), 3), at = { position: part(M.pos0), normal: part(A.normal.array), color: part(M.col0), aOut: part(A.aOut.array) }, sphere = new THREE.Sphere(V(b.x, R.y1 / 2, b.z), b.rad + R.y1);
    const geo = (idx, names) => { const g = new THREE.BufferGeometry(); for (const n of names) g.setAttribute(n, at[n]); g.setIndex(pick(idx)); g.boundingSphere = sphere; return g; };
    const skin = new THREE.Mesh(geo(M.g.index.array, ['position', 'normal', 'color', 'aOut']), R.bite.skin), ink = new THREE.Mesh(geo(M.g.userData.ink.index.array, ['position', 'aOut']), R.bite.ink), shade = new THREE.Mesh(geo(M.g.userData.shadow.index.array, ['position']), this.caster);
    skin.receiveShadow = true; shade.castShadow = true; shade.customDepthMaterial = R.bite.shade; R.meshes = [skin, ink, shade]; this.group.add(...R.meshes); R.bite.u.uLine.value = R.y0;
    // the pieces that fly in: each sets into an outer wall at the moment the edge gets there
    const n = Math.min(34, 5 + lost.length * 2), L = V(), up = V(); this.ctx.snd.play('build', { gap: 0.15, p: 0.9 + Math.random() * 0.25, g: 0.9 });
    for (let i = 0; i < n; i++) {
      const c = lost[(i * 7) % lost.length], P = c.P, sides = [0, 1, 2, 3].filter((d) => c.out[d]), d = sides.length ? DIRS[sides[(Math.random() * sides.length) | 0]] : [0, 0, 0], y = Math.max(R.y0 + 0.3, c.box[1] + Math.random() * (c.box[4] - c.box[1])), u = (Math.random() - 0.5) * 2.4;
      const roof = c.kind === 'roof', shape = roof ? SH.tile : [SH.slabA, SH.slabB, SH.beam, SH.block, SH.plank][(Math.random() * 5) | 0], slot = this.alloc(shape); if (slot < 0) continue;
      b.world(c.col.cx + d[0] * c.col.hw + (d[0] ? 0 : u), y, c.col.cz + d[1] * c.col.hd + (d[1] ? 0 : u), L); up.set(L.x - b.x, 0, L.z - b.z); if (up.lengthSq() < 0.1) up.set(Math.random() - 0.5, 0, Math.random() - 0.5); up.normalize();
      const col = roof ? P.tile || P.wall : shape === SH.beam || shape === SH.plank ? P.timber || P.trim || PAL.timberDk : shape === SH.block ? P.stone || PAL.stone : P.wall, B = this.batches[shape]; B.m.setColorAt(slot, _c.setRGB(...(col || PAL.stone))); B.m.instanceColor.needsUpdate = true;
      const q1 = new THREE.Quaternion().setFromAxisAngle(UP, b.yaw + d[2]);
      this.homing.push({ shape, slot, body: null, s: 0, s0: 0.4 + Math.random() * 0.35, t: Math.min(0, FLYBACK - R.T * (y - R.y0) / (R.y1 - R.y0)), p: V(), q: q1.clone(), from: L.clone().addScaledVector(up, 1.5 + Math.random() * 3.5).setY(0.1), to: L.clone(), q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)), q1 });
    }
  }
  endRise(R) {
    const b = R.b; b.rise = null; const i = this.rises.indexOf(R); if (i >= 0) this.rises.splice(i, 1);
    for (const m of R.meshes || []) { this.group.remove(m); m.geometry.dispose(); } this.bites.push(R.bite);
    for (const c of b.cells) { c.rising = false; this.refresh(c); } for (const k of b.cols) if (k.foot && k.h > 0.3) this.write(this.main, k.foot, false);
  }
  stepRises(dt) {
    const g = this.ctx.g, cine = g.cine && g.now < g.cine.until, busy = this.t < this.nextRise || cine;
    for (const b of [...this.hurts]) {
      const left = b.fixAt - this.t; if (left > 1.6) continue;
      if (left <= 0 && b.cells.every((c) => c.alive && c.geo === this.main)) { this.mend(b); continue; }
      const m = this.mark(b); m.visible = !b.cells.every((c) => c.alive) || this.stumps.some((s) => s.b === b); m.material.opacity = (0.35 + 0.35 * Math.sin(this.t * 9)) * Math.min(1, (1.6 - left) * 3);
      if (left > 0 || busy || this.t < this.nextRise || this.t - b.hitT < CALM || this.slabs.some((s) => s.b === b) || !this.clear(b)) continue;
      this.nextRise = this.t + 0.2; this.raise(b);      // one at a time, a fifth of a second apart: a street comes back as a wave
    }
    for (const R of [...this.rises]) {
      R.t += dt; const f = Math.min(1, R.t / R.T), y = R.y0 + (R.y1 - R.y0) * f, b = R.b; R.bite.u.uLine.value = y;
      for (const m of R.meshes) m.visible = !b.cols.some((k) => k.cut);
      if ((R.dust -= dt) <= 0) { R.dust = 0.05; const k = b.cols[(Math.random() * b.cols.length) | 0], q = b.world(k.cx + (Math.random() < 0.5 ? -1 : 1) * k.hw, Math.max(0.2, y), k.cz + (Math.random() - 0.5) * 2 * k.hd); this.puff(q, [0.93, 0.88, 0.76], 1, 0.9); this.ctx.fx.embers(q, ['#fff6d8', '#ffdf9a', '#ffb648'], 3, 4); }
      if (f >= 1) { this.endRise(R); this.puff(b.world(0, Math.min(3, R.y1), 0), [0.95, 0.9, 0.78], 6, 1.8); this.ctx.snd.play('thud', { gap: 0.1, p: 1.1, g: 0.7 }); this.stat.rebuilt = (this.stat.rebuilt || 0) + 1; }
    }
    for (let i = this.homing.length - 1; i >= 0; i--) {
      const it = this.homing[i]; it.t += dt; const u = it.t / FLYBACK; if (u < 0) continue; if (u >= 1) { this.homing.splice(i, 1); this.release(it); continue; }
      const e = u * u * (3 - 2 * u); it.p.lerpVectors(it.from, it.to, e); it.p.y += Math.sin(u * Math.PI) * 1.1; it.q.slerpQuaternions(it.q0, it.q1, e); it.s = it.s0 * Math.min(1, u * 5); this.put(it);
    }
  }

  // ───────── a plain blow that meets no fighter (knock.js; Ray, 2026-12-25) ─────────
  // the nearest standing cell before p (dx, dz: the way they face), no further than `range` and no further round than `wide`. d: how far its
  // face is, n: which way that face looks, foot: up to where a wall has its thicker base. same: the cell of the blow before, which comes first
  facing(p, dx, dz, range, wide, same) {
    const L = {}; let T = null;
    for (const b of this.near(p, range)) {
      b.local(p, L); const ux = dx * b.cos - dz * b.sin, uz = dx * b.sin + dz * b.cos;
      for (const c of b.cells) {
        const B = c.box; if (!c.alive || B[1] > p.y + 1.9 || B[4] < p.y + 0.25) continue;
        const cx = (B[0] + B[3]) / 2, cz = (B[2] + B[5]) / 2, small = b.prop && Math.max(c.col.hw, c.col.hd) < 1, inside = L.x > B[0] && L.x < B[3] && L.z > B[2] && L.z < B[5];
        let vx = ux, vz = uz; if (small && !inside) { vx = cx - L.x; vz = cz - L.z; const k = Math.hypot(vx, vz) || 1; vx /= k; vz /= k; }      // a small thing is struck in its middle
        // where the way they face meets the box; if it passes by, the nearest place on it
        let x = L.x, z = L.z, t0 = 0, t1 = range + 2, nx = -ux, nz = -uz;
        if (!inside) {
          for (const [o, v, lo, hi, ax] of [[L.x, vx, B[0], B[3], 0], [L.z, vz, B[2], B[5], 1]]) { if (Math.abs(v) < 1e-5) { if (o < lo || o > hi) t0 = 99; continue; } let a = (lo - o) / v, e = (hi - o) / v, s = -1; if (a > e) { const w = a; a = e; e = w; s = 1; } if (a > t0) { t0 = a; nx = ax ? 0 : s; nz = ax ? s : 0; } t1 = Math.min(t1, e); }
          if (t0 <= t1) { x = L.x + vx * t0; z = L.z + vz * t0; }
          else { x = Math.max(B[0], Math.min(B[3], L.x)); z = Math.max(B[2], Math.min(B[5], L.z)); const ex = L.x - x, ez = L.z - z; if (Math.abs(ex) > Math.abs(ez)) { nx = Math.sign(ex); nz = 0; } else { nx = 0; nz = Math.sign(ez) || 1; } }
        }
        const d = Math.hypot(x - L.x, z - L.z); if (d > range) continue; const a = d < 0.12 ? 0 : Math.acos(Math.max(-1, Math.min(1, ((x - L.x) * ux + (z - L.z) * uz) / d))); if (a > wide) continue;
        // straight ahead comes first: with a wall at their side, somebody who faces a crate means the crate
        const across = Math.abs((cx - L.x) * uz - (cz - L.z) * ux), s = d + ((small ? across < Math.max(c.col.hw, c.col.hd) + 0.1 : t0 <= t1) || inside ? 0 : 0.6 + a * 1.5) - (c === same ? 1.2 : 0); if (T && s >= T.s) continue; if (small && !inside) { nx = -vx; nz = -vz; }
        const w = b.world(x, 0, z); T = { c, s, d, x: w.x, z: w.z, y0: B[1], y1: B[4], n: V(nx * b.cos + nz * b.sin, 0, -nx * b.sin + nz * b.cos), wide: b.prop ? Math.max(0.2, Math.min(c.col.hw, c.col.hd) * 0.7) : 0.9, foot: c.lv === 0 && !b.prop ? B[1] + (c.P.foot ?? 0.45) : 0 };
      }
    }
    return T;
  }
  // the cell under somebody's feet: a dive onto a roof goes into it. A gable rises above the house's own height, eaves reach out over its walls by up to 0.9 m, and a flat roof
  // is walked on 0.2 m above the foot of its own cell
  under(p) {
    const L = {}; let T = null, off = 0.9;
    for (const b of this.near({ x: p.x, y: 0, z: p.z }, 0.9)) {
      b.local(p, L);
      for (const k of b.cols) {
        const e = Math.max(0, Math.abs(L.x - k.cx) - k.hw, Math.abs(L.z - k.cz) - k.hd); if (e >= off) continue; const c = k.cells.filter((q) => q.alive).pop();
        if (c && p.y > c.box[1] + 0.05) { off = e; T = { c, down: true, s: 0, d: 0, x: p.x, z: p.z, y0: p.y, y1: p.y + 0.2, n: UP.clone() }; if (!e) return T; }
      }
    }
    return T;
  }
  // does it sound and break like wood? A timber house does, a brick one does not; a prop goes by the colour of its pieces
  woody(c) { if (!c.b.prop) return c.b.style === 'timber'; const L = c.pieces || []; return !L.length || L.filter(([, k]) => k && k[0] - k[2] > 0.05).length * 2 >= L.length; }
  // somebody strikes at this house: see preDraw
  look(b, f) { b.knockT = this.t; b.knockF = f; }
  // one blow on one cell: chips fly off it and it shudders, or it has had enough and goes. True when it is gone
  knock(T, at, dir, heavy, strong) {
    const c = T.c, b = c.b, P = c.P, vel = V(dir.x * (heavy ? 8 : 5.5), heavy ? 3 : 2.4, dir.z * (heavy ? 8 : 5.5)); if (!c.alive) return true; this.hurt(b); this.stat.knocks = (this.stat.knocks || 0) + 1;
    c.hp -= T.down ? 3 : b.prop ? (heavy ? 3 : 1) : heavy ? 1.5 : 0.5; const gone = c.hp < 0.05, cols = b.prop && c.pieces ? c.pieces.map((q) => q[1]) : [P.wall, P.wall, P.stone || P.trim, P.timber || P.trim], k = heavy ? 8 : 5;
    for (let i = 0; i < k; i++) this.piece(SH.bit, V(at.x + (Math.random() - 0.5) * 0.4, at.y + (Math.random() - 0.5) * 0.4, at.z + (Math.random() - 0.5) * 0.4).addScaledVector(T.n, 0.12), _q.setFromEuler(_e.set(Math.random() * 6, Math.random() * 6, 0)).clone(), T.n.clone().multiplyScalar(2 + Math.random() * (heavy ? 5 : 3.5)).addScaledVector(V(-T.n.z, 0, T.n.x), (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 4)).setY(1.5 + Math.random() * 4.5), cols[(Math.random() * cols.length) | 0] || PAL.stone, 0.28 + Math.random() * (heavy ? 0.6 : 0.3), false);      // to the sides: straight back they flew into the face of whoever struck
    this.puff(V(at.x, at.y, at.z).addScaledVector(T.n, 0.3), P.dust || mix(cols[0] || PAL.stone, [0.6, 0.56, 0.5], 0.5), heavy ? 3 : 2, heavy ? 0.9 : 0.65);
    if (gone) { const falls = !T.down && this.slender(c); if (falls) this.fell(c, dir, heavy); this.destroy(c, vel, { quiet: falls }); if (heavy && strong && !b.prop && !T.down) this.punch(V(at.x, Math.max(at.y, c.box[1] + 1.2), at.z), dir, 0.5, 3.4, 9); return true; }      // the heaviest hitters go on into the room behind
    const G = c.geo, a = G.col.array; for (let i = c.v0 * 3; i < c.v1 * 3; i += 3) { a[i] *= 0.94; a[i + 1] *= 0.93; a[i + 2] *= 0.92; } if (!G.full) G.col.addUpdateRange(c.v0 * 3, (c.v1 - c.v0) * 3); G.col.needsUpdate = true;
    this.jolt(c, dir, heavy); return false;
  }
  // a wall shudders under a blow, a tree or a post sways: its own points are moved for a moment and put back
  jolt(c, d, heavy) {
    if (c.geo !== this.main || !c.shown) return; const tall = c.b.prop && c.box[4] > 2, k = tall ? (heavy ? 0.32 : 0.22) : heavy ? 0.07 : 0.045, J = this.jolts.find((j) => j.c === c);
    if (J) Object.assign(J, { t: 0, k, d: d.clone() }); else if (this.jolts.length < 6) this.jolts.push({ c, t: 0, k, d: d.clone(), tall });
  }
  stepJolts(dt) {
    const M = this.main, a = M.pos.array;
    for (let i = this.jolts.length - 1; i >= 0; i--) {
      const J = this.jolts[i], c = J.c, y0 = c.box[1], H = Math.max(0.5, c.box[4] - y0); J.t += dt; if (!c.shown || c.geo !== M) { this.jolts.splice(i, 1); continue; }
      this.write(M, c, true); if (J.t > (J.tall ? 0.75 : 0.2)) { this.jolts.splice(i, 1); continue; }
      const s = J.k * (J.tall ? Math.sin(J.t * 19) * Math.exp(-J.t * 5) : Math.cos(J.t * 62) * Math.exp(-J.t * 14));
      for (let v = c.v0 * 3; v < c.v1 * 3; v += 3) { const w = J.tall ? Math.max(0, (a[v + 1] - y0) / H) ** 1.5 : 1; a[v] += J.d.x * s * w; a[v + 2] += J.d.z * s * w; }
    }
  }
  // a crate, a barrel or a bench that was struck: the planks it was made of. dim: its size, q: how it stood
  planks(at, q, dim, col, dir, heavy) {
    const vol = dim[0] * dim[1] * dim[2], n = Math.max(3, Math.min(9, Math.round(3 + vol * 13))), big = Math.max(dim[0], dim[1], dim[2]);
    for (let i = 0; i < n + 3; i++) {
      const bit = i >= n, o = V((Math.random() - 0.5) * dim[0], (Math.random() - 0.5) * dim[1], (Math.random() - 0.5) * dim[2]).applyQuaternion(q), k = 0.75 + Math.random() * 0.45, v = V(dir.x, 0, dir.z).multiplyScalar(2 + Math.random() * (heavy ? 5.5 : 3.5)).add(V((Math.random() - 0.5) * 4 + o.x * 4, 2 + Math.random() * 3.5, (Math.random() - 0.5) * 4 + o.z * 4));
      this.piece(bit ? SH.bit : SH.plank, o.add(at).setY(Math.max(0.12, o.y)), q.clone().multiply(_q.setFromEuler(_e.set(Math.random() * 3, Math.random() * 3, Math.random() * 3))), v, [col[0] * k, col[1] * k, col[2] * k], bit ? 0.6 + Math.random() * 0.5 : Math.min(1.1, 0.35 + big * 0.5) * (0.75 + Math.random() * 0.4), false);
    }
    this.puff(at, mix(col, [0.6, 0.52, 0.42], 0.5), 3, 0.8);
  }

  // ───────── what a hit from the game means here ─────────
  blast(at, r, power, tag) {
    const g = this.ctx.g, k = tag ? tag.kind : '', c = tag && tag.c, melee = !tag;
    // the same blow reported twice in one moment (a shot's stage hit and its own burst) counts once
    const key = (tag ? tag.id : 0) + ':' + Math.round(at.x) + ':' + Math.round(at.y) + ':' + Math.round(at.z) + ':' + Math.round(r);
    if (this.lastKey === key && this.lastT === g.now) return 0; this.lastKey = key; this.lastT = g.now;
    let dir = V(0, 0, 1);
    if (c) { dir.set(at.x - c.pos.x, 0, at.z - c.pos.z); if (dir.lengthSq() < 0.5) dir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); dir.normalize(); }
    else { const f = g.P.find((q) => Math.hypot(q.pos.x - at.x, q.pos.z - at.z) < 1.2 && Math.hypot(q.vel.x, q.vel.z) > 4) || g.P.find((q) => q.state === 'attack' && Math.hypot(q.pos.x - at.x, q.pos.z - at.z) < 5); if (f) { if (Math.hypot(f.vel.x, f.vel.z) > 4) dir.set(f.vel.x, 0, f.vel.z).normalize(); else dir.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)); if (!tag && f.state === 'attack' && BLADES.has(f.hero.weapon)) tag = { kind: 'melee', blade: true, id: -f.atkSeq - 1, c: f }; } }
    const vel = V(dir.x * 5, 2, dir.z * 5), sh = tag && tag.s ? tag.s.shape || '' : '', edge = !!tag && (EDGED.has(sh) || (tag.hero && EDGESTYLE.has(tag.hero.style) && k !== 'pillar')), blade = tag && (tag.blade || edge), hero = tag && tag.hero, W = (hero && HERO[hero.id]) || {}, w = (v) => W[v] || 1;
    { const f = hero && FLAV[hero.style]; this.flav = f ? Object.assign({ cols: hero.fx }, f) : null; }
    this.hue = (c && c.hero.fx && c.hero.fx[c.hero.style === 'shadow' || c.hero.style === 'ink' ? 2 : 0]) || '#bfe6ff';
    // what the cut is drawn with (cutfx.js): the hero's own beam from the hand, an edge falling from the sky, or the blade that is passing here
    this.src = c ? { kind: k === 'beam' ? 'beam' : k === 'strike' ? 'fall' : 'blade', at: at.clone(), from: () => c.fig.hand(), d: dir.clone(), hue: this.hue, style: c.hero.style, prism: c.hero.style === 'prism' } : null;
    if (c && tag.s && tag.s.col && c.hero.style !== 'shadow' && c.hero.style !== 'ink') this.hue = tag.s.col[0]; if (this.src) this.src.hue = this.hue;      // the line of a cut has the colour of the skill that made it
    let verb, n = 0;
    const run = (v, fn) => { verb = v; n = fn(); };
    if (power < 0) run('implode', () => this.implode(at, Math.min(r, 20)));
    else if (melee) { if (power <= 26) run('chip', () => this.chip(at, Math.min(r, 1.9), vel)); else if (blade) run('cut', () => this.cut(at, dir, 3.2, tag)); else run('punch', () => this.punch(at, dir, 0.5, 1.8)); }
    else if (k === 'ult') {
      const th = tag.theme, R = this.ultR || 18;
      if (r >= 30) run('level', () => this.level(at, R) + this.ring(at, R, R * 2));
      else if (blade && (th === 'slashes' || th === 'timestop')) run('cut', () => this.cut(at, dir, r + 2, null, { twice: true, hi: 0.6 }));
      else if (th === 'quake' || th === 'freeze') run('shaft', () => this.shaft(at, 9, 1.6 * w('shaft')));
      else if (th === 'flood' || th === 'vortex' || th === 'slashes' || th === 'timestop') run('carve', () => this.carve(at, dir, 3.5, 6.5));
      else if (th === 'beam' && r < 6) run('carve', () => this.carve(at, dir, 2, 5));
      else run('crater', () => this.crater(at, r * 0.8, r >= 8 ? 3 : 2));
    }
    else if ((k === 'shot' || k === 'summon' || k === 'airshot') && edge) run('cut', () => this.cut(at, dir, 2.6, tag, { hi: tag.small ? 0.74 : 0.55, th: 0.34 }) || this.chip(at, 2, vel));      // a thrown edge takes the top off
    else if (k === 'shot' || k === 'summon' || k === 'airshot') { if (tag.small) run('chip', () => this.chip(at, Math.min(3.5, Math.max(1.7, r)), vel)); else run('punch', () => this.punch(at, dir, 0.6 * w('punch'), Math.min(3.6, Math.max(1.6, r - 0.8))) || (r >= 6 ? this.crater(at, r * 0.75, 2) : 0)); }      // a great burst that ended just short of a wall still takes what stands inside it (Itsuki's phoenix)
    else if (k === 'rush' || k === 'blink' || k === 'pull') { if (blade) run('cut', () => this.cut(at, dir, 3.4, tag, { hi: 0.42, twice: k === 'blink' || tag.s.n >= 4 }) || this.punch(at, dir, 0.7, 2.5)); else run('punch', () => this.punch(at, dir, 0.75 * w('punch'), k === 'rush' ? 2.6 : 2.0, 11) || (k === 'blink' && c ? this.chip(V(c.pos.x, at.y, c.pos.z), 2.4, V(-vel.x, 2, -vel.z)) : 0)); }      // whoever steps out of the smoke strikes away from the wall at their back: that wall cracks where they came out
    else if (k === 'palm') run('punch', () => this.punch(at, dir, 0.9 * w('punch'), 3.6, 12));
    else if (k === 'wave') { if (blade) run('cut', () => this.cut(at, dir, 4.6, tag, { hi: 0.46, twice: tag.s.n >= 3 }) || this.carve(at, dir, 2.2, 3)); else run('carve', () => this.carve(at, dir, 2.6 * w('carve'), 5.5)); }
    else if (k === 'beam' && !BLUNTBEAM.has(hero.style)) run('cut', () => this.cut(at, dir, 2.2, tag, { hi: 0.4, th: 0.3 }) || this.chip(at, 1.5, vel));      // a beam goes through like a hot wire: the cut glows, and the top slides off it
    else if (k === 'beam') run('carve', () => this.carve(at, dir, 1.3, Math.max(W.beamTop || 3, at.y + 2)));
    else if (k === 'strike' && edge) run('cut', () => this.cut(at, dir, r * 0.6, tag, { hi: 0.55, th: 1.0 }) || this.crater(at, r * 0.5, 1));      // a blade from the sky splits it steeply, and half slides down the other
    else if (k === 'strike') run('crater', () => this.crater(at, r * 0.75 * w('crater'), (r >= 8 ? 3 : 2) + (W.crater ? 1 : 0)));
    else if (k === 'dive') run('crater', () => this.crater(at, 5.5, 3) + this.level(at, 4.5));
    else if (k === 'rise') run('shaft', () => this.shaft(at, 6.5, r + 0.6, true));
    else if (k === 'pillar') run('shaft', () => this.shaft(at, 9, Math.max(1.4, r * 0.55) * w('shaft')));
    else if (k === 'area') { const R = r * 0.62 * w('level'); if (hero && hero.style === 'gravity') this.pulls.push({ p: at.clone().setY(5), R: r + 6, until: this.t + 1.1 }); run('level', () => this.level(at, R) + this.ring(at, R, r * w('level'))); }
    else if (k === 'buff' || k === 'counter') run('level', () => this.level(at, 3.2) + this.chip(at, r + 0.8, vel));
    else if (k === 'field' || k === 'hold') run('chip', () => this.chip(at, k === 'field' ? r : 2.4, vel));
    else run('punch', () => this.punch(at, dir, 0.6, 1.8));
    if (this.flav && this.flav.soot && n) this.soot(at, Math.min(r, 6) + 2.5);
    this.flav = null; this.src = null;
    if (n) { this.stat.verbs[verb] = (this.stat.verbs[verb] || 0) + 1; this.stat.last = verb; }
    // loose pieces lying about are pushed as well
    this.push(at, r, power);
    for (let i = this.hunks.length - 1; i >= 0; i--) { const h = this.hunks[i]; if (h.age < 0.35 || h.bite || Math.hypot(h.p.x - at.x, h.p.y - at.y, h.p.z - at.z) > r + h.rad * 0.75) continue; h.hp -= melee && power <= 26 ? 1 : 2; if (h.hp <= 0) { this.breakHunk(h, vel); n++; } }
    return n;
  }
  // past the levelled ball: roofs and top storeys go, the rest is chipped
  ring(p, r0, r1) {
    let hit = 0;
    for (const b of this.near(p, r1)) for (const col of b.cols) {
      const d = Math.hypot(col.wx - p.x, col.wz - p.z); if (d <= r0 || d > r1) continue;
      const alive = col.cells.filter((c) => c.alive), k = 1 - (d - r0) / (r1 - r0), n = Math.min(alive.length, k > 0.5 ? 2 : 1);
      for (let i = 0; i < n; i++) { const c = alive.pop(); this.later(d / 45 + i * 0.05, c, V(col.wx - p.x, 0, col.wz - p.z).setLength(5).setY(6)); hit++; }
      for (const c of alive) { c.hp = Math.max(1, c.hp - 1); this.hurt(b); }
    }
    return hit;
  }
  // debris already lying about is thrown by a blast
  push(at, r, power) {
    const d = V();
    for (const it of this.phys) {
      const t = it.body.translation(); d.set(t.x - at.x, t.y - at.y, t.z - at.z); const L = d.length(); if (L > r + 0.8) continue;
      const k = power * (1 - L / (r + 0.8)) * it.body.mass() / Math.max(L, 0.6) * 0.4; d.normalize(); d.y += 0.5; it.body.wakeUp(); it.body.applyImpulse({ x: d.x * k, y: d.y * k, z: d.z * k }, true);
    }
  }

  // ───────── every tick ─────────
  step(dt) {
    this.t += dt; this.spawned = 0; this.dustN = 0; this.sliced = 0; this.strokes = 0;
    if (this.timed.length) { const due = this.timed.filter((q) => q.at <= this.t); this.timed = this.timed.filter((q) => q.at > this.t); for (const q of due) if (q.now) q.job(); else this.cutQ.push(q.job); }
    if (this.cutQ.length) { this.sliced = 1; this.cutQ.shift()(); }
    // cells whose time has come break now, but no more than about 36 new bodies in one step: the rest wait a frame
    if (this.queue.length) { const due = [], keep = []; for (const q of this.queue) (q.at <= this.t ? due : keep).push(q); this.queue = keep; for (const q of due) { if (this.spawned >= 36 && this.t - q.at < 0.25) { keep.push(q); continue; } this.flav = q.flav; this.destroy(q.cell, q.vel, q.o); } this.flav = null; }
    // physical pieces follow their bodies; one that has come to rest, or has been on the ground for a moment, goes
    for (let i = this.phys.length - 1; i >= 0; i--) {
      const it = this.phys[i], b = it.body, asleep = b.isSleeping(); it.age += dt; let v2 = 0;
      if (!asleep) { const t = b.translation(), r = b.rotation(), v = b.linvel(); it.p.set(t.x, t.y, t.z); it.q.set(r.x, r.y, r.z, r.w); this.put(it); v2 = v.x * v.x + v.y * v.y + v.z * v.z; }
      if (it.age > 0.4 && (v2 < 5 || it.p.y < 0.6)) it.low += dt;      // it has landed, on the ground or on something: it may roll for a fifth of a second
      if (it.low > 0.2 || it.age > 3 || it.p.y < -3) { this.ctx.world().removeRigidBody(b); it.body = null; it.age = 0; this.phys.splice(i, 1); this.sink.push(it); }
    }
    this.pulls = this.pulls.filter((p) => p.until > this.t);
    for (const pl of this.pulls) for (const it of this.phys) { _p.copy(pl.p).sub(it.p); const L = _p.length(); if (L > pl.R || L < 0.5) continue; const k = it.body.mass() * 46 * dt; _p.normalize(); it.body.wakeUp(); it.body.applyImpulse({ x: (_p.x - _p.z * 0.5) * k, y: (_p.y + 0.25) * k, z: (_p.z + _p.x * 0.5) * k }, true); it.low = 0; it.age = Math.min(it.age, 1.5); }
    // flying pieces: an arc, one bounce, then they go
    for (let i = this.fly.length - 1; i >= 0; i--) {
      const it = this.fly[i]; it.age += dt; it.v.y -= 24 * dt;
      for (const pl of this.pulls) { _p.copy(pl.p).sub(it.p); const L = _p.length(); if (L < pl.R && L > 0.5) { _p.normalize(); it.v.x += (_p.x * 60 - _p.z * 26) * dt; it.v.y += (_p.y * 60 + 22) * dt; it.v.z += (_p.z * 60 + _p.x * 26) * dt; it.v.multiplyScalar(1 - 1.5 * dt); } }
      it.p.addScaledVector(it.v, dt); if (it.bounced && (it.low += dt) > 0.2) { this.fly.splice(i, 1); it.age = 0; this.sink.push(it); continue; }
      const wl = it.w.length(); if (wl > 0.01) it.q.premultiply(_q.setFromAxisAngle(_p.copy(it.w).multiplyScalar(1 / wl), wl * dt));
      const floor = this.batches[it.shape].he[1] * it.s + 0.02;
      if (it.p.y <= floor && it.v.y < 0) {
        it.p.y = floor;
        if (!it.bounced && it.v.y < -4) { it.bounced = true; it.v.y *= -0.32; it.v.x *= 0.55; it.v.z *= 0.55; it.w.multiplyScalar(0.5); }
        else { this.fly.splice(i, 1); it.age = 0; this.sink.push(it); continue; }
      }
      if (it.age > 5) { this.fly.splice(i, 1); it.age = 0; this.sink.push(it); continue; }
      this.put(it);
    }
    this.stepHunks(dt);
    this.stepRises(dt);
    if (this.jolts.length) this.stepJolts(dt);
    // what has landed shrinks away
    for (let i = this.sink.length - 1; i >= 0; i--) { const it = this.sink[i]; it.age += dt; const k = 1 - it.age / GO; if (k <= 0) { this.sink.splice(i, 1); this.release(it); } else { it.s = it.s0 * k; this.put(it); } }
    // tops that were cut off: a beat with only the glowing line, then the block grinds down the cut, tips over the edge,
    // falls, and breaks from the part that touches the ground first (they used to burst in the air after half a second)
    for (let i = this.slabs.length - 1; i >= 0; i--) {
      const s = this.slabs[i]; s.t += dt; const fx = this.ctx.fx;
      if (s.t > s.hold && s.topple) { s.om += (0.5 + 2.4 * Math.sin(Math.min(1.5, s.ang + 0.06))) * dt * (s.b.top > 12 ? 0.8 : 1.15); s.ang += s.om * dt; }
      else if (s.t > s.hold) {
        if (!s.free) { if (s.v.lengthSq() === 0) s.v.copy(s.dh).multiplyScalar(4.6); s.v.addScaledVector(s.dh, (4.5 + 11 * Math.sin(s.th)) * dt); if (s.off.length() > s.w * 0.85) { s.free = true; s.om = 0.35; } }
        else { s.v.y -= 19 * dt; s.om += 1.7 * dt; s.ang += s.om * dt; }
        s.off.addScaledVector(s.v, dt);
        if (!s.free && Math.random() < 0.7) { const q = s.ctr.clone().addScaledVector(s.down, (Math.random() - 0.2) * s.w), across = (Math.random() - 0.5) * 2 * s.w; q.x -= s.down.z * across; q.z += s.down.x * across; q.y = -(s.n.x * (q.x - s.b.x) + s.n.z * (q.z - s.b.z)) / s.n.y + s.y0; this.puff(q, [0.74, 0.7, 0.64], 1, 0.9); if (Math.random() < 0.35) fx.embers(q, [this.hue, '#ffffff', '#ffd9a0'], 2, 4); }
      }
      _q.setFromAxisAngle(s.axis, s.ang); const o = s.topple ? s.pivot : s.ctr, lift = s.topple ? 0 : 0.05 + 0.3 * Math.min(1, s.t / 0.08) * Math.max(0, 1 - s.t / 0.9);      // the blow parts them: a gap you can see through
      const M = s.M.makeTranslation(-o.x, -o.y, -o.z).premultiply(_m.makeRotationFromQuaternion(_q)).premultiply(_m.makeTranslation(o.x + s.off.x, o.y + s.off.y + lift, o.z + s.off.z));
      { const cp = this.ctx.camera.position, c2 = s.ctr.clone().applyMatrix4(M); s.mesh.visible = s.ink.visible = Math.hypot(cp.x - c2.x, cp.z - c2.z) > (this.shot && this.shot.b === s.b ? s.b.rad * 0.9 : s.b.rad + 2.5) || cp.y > s.b.top + 1; if (s.hot) s.hot.visible = s.mesh.visible; }
      for (const m of [s.mesh, s.ink, s.hot]) if (m) { m.matrixAutoUpdate = false; m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }
      let fresh = 0; const at = V(), v = s.topple ? s.down.clone().multiplyScalar(3 + 5 * s.om) : s.v.clone().multiplyScalar(0.55).setY(-2);
      if (s.t > s.hold + 0.1) for (let k = s.cells.length - 1; k >= 0 && fresh < 6; k--) { const c = s.cells[k], w = c.cw.clone().applyMatrix4(M); if (w.y > 1.0) continue; fresh++; at.add(w); s.cells.splice(k, 1); this.unrun(s, c); this.shatter(c, v, w.setY(0.8)); this.stat.broken++; }
      if (s.t > s.hold + 0.1) for (let k = s.groups.length - 1; k >= 0 && fresh < 6; k--) { const gr = s.groups[k], w = gr[0].cw.clone().applyMatrix4(M); if (w.y > (gr.length < 2 && s.lids.has(gr[0].col) ? 2.8 : 1.9)) continue; if (this.hunk(s, gr, M, o, v, w.y > 1.0) === false) continue; fresh++; at.add(w); s.groups.splice(k, 1); }
      if (fresh && !s.land) {
        s.land = s.t; at.multiplyScalar(1 / fresh); fx.shake = Math.max(fx.shake, 0.5); this.ctx.snd.play('crumble', { p: 0.55, g: 1 }); fx.dust(at.clone().setY(0.2), 12, 3.2); if (fx.crack) fx.crack(at.clone().setY(0), 4.5);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; fx.smoke.emit(at.clone().setY(0.4), V(Math.cos(a) * 9, 0.8, Math.sin(a) * 9), 1.3, [1.2, 4.2], [0.72, 0.68, 0.6, 0.4], [0.75, 0.72, 0.66, 0], 2.2, 0.3); }
        this.crater(at.clone().setY(1), Math.min(3.4, s.w), 1, s.b);      // what it falls on is broken too
      }
      const left = s.cells.length + s.groups.reduce((q, gr) => q + gr.length, 0);
      if (!left || (s.land && (s.t - s.land > 0.7 || left < s.total * 0.3)) || s.t > 5) {
        for (const gr of s.groups) this.hunk(s, gr, M, o, v);
        for (const c of s.cells) { const w = c.cw.clone().applyMatrix4(M); this.shatter(c, v, w.setY(Math.max(0.8, w.y))); this.stat.broken++; }
        if (!s.total) this.puff(s.ctr.clone().applyMatrix4(M), [0.7, 0.66, 0.6], 6, 1.6);
        if (s.hot) { this.group.remove(s.hot); s.hot.geometry.dispose(); this.hots = this.hots.filter((h) => h.m !== s.hot); }
        this.group.remove(s.mesh, s.ink); s.g.dispose(); this.slabs.splice(i, 1);
      }
    }
    for (let i = this.hots.length - 1; i >= 0; i--) { const h = this.hots[i]; h.t += dt; h.m.material.opacity = 0.6 * Math.max(0, 1 - h.t / h.life) ** 2; if (h.t >= h.life) { this.group.remove(h.m); h.m.geometry.dispose(); if (h.slab) h.slab.hot = null; this.hots.splice(i, 1); } }
    for (const B of this.batches) if (B.dirty) { B.m.instanceMatrix.needsUpdate = true; B.dirty = false; }
  }

  // ───────── the camera never moves for a building: what is in the way is not drawn ─────────
  preDraw(camera, fighters, phase) {
    const cp = camera.position, want = new Set(); if (this.posts.length) this.dockPosts(cp, camera.getWorldDirection(_pd), phase === 'select' ? [] : fighters);
    if (phase !== 'select') for (const col of this.cols) {
      if (!col.cells.some((c) => c.alive)) continue;
      const top = col.b.cutT > -9 ? Math.max(...col.b.cols.map((k) => k.h)) + 0.2 : col.b.top, rad = Math.max(col.hw, col.hd) + 0.5 + (col.b.lens || 0);
      const dc = Math.hypot(col.wx - cp.x, col.wz - cp.z);
      const struck = this.t - col.b.knockT < 2.5;      // a house somebody is striking by hand is drawn, unless it hides them: with the opponent far off behind it, they struck at nothing. The camera beside them may stand nearer to it
      let cut = dc < rad + (struck ? 1.2 : 2.7) && cp.y < top + 0.6;
      const fresh = this.t - col.b.cutT < 2.6 && (!this.shot || this.shot.b === col.b);      // only the one house the camera shows: a second roof cut by the same blow stood on the lens and hid both fighters
      // for a moment a building that was just cut is drawn whoever is behind it (at 1.1 s the stump went as the top landed: only small rubble was left to see); before, the house vanished as the blade went through and only its roof was seen, floating
      for (const f of fighters) {
        if (cut || fresh) break; if (struck && f !== col.b.knockF) continue;
        if (this.ctx.g.now - (f.roofT ?? -9) < 0.5 && Math.hypot(col.b.x - f.pos.x, col.b.z - f.pos.z) < col.b.rad + 0.5) continue;      // they are on its roof: it stays under their feet
        const ax = f.pos.x - cp.x, az = f.pos.z - cp.z, L2 = ax * ax + az * az; if (L2 < 1) continue;
        const t = ((col.wx - cp.x) * ax + (col.wz - cp.z) * az) / L2; if (t < 0.02 || t > 0.96) continue;
        const ox = cp.x + ax * t - col.wx, oz = cp.z + az * t - col.wz, y = cp.y + (f.pos.y + 1 - cp.y) * t;
        if (ox * ox + oz * oz < (rad + 0.2) ** 2 && y < top + 0.4) cut = true;
      }
      if (cut) { want.add(col); col.cutT = this.t; }
      else if (col.cut && !fresh && this.t - col.cutT < 0.25) want.add(col);
    }
    // a building is cut away whole: with only some columns gone, the dark inside faces of the rest filled the picture
    for (const col of [...want]) if (!col.b.prop) for (const k of col.b.cols) { want.add(k); k.cutT = Math.max(k.cutT, col.cutT); }
    for (const col of this.cols) { const on = want.has(col); if (on !== col.cut) { col.cut = on; for (const c of col.cells) this.refresh(c); } }
    // the falling block of any other house goes the same way when it comes between the lens and a fighter, and stays away until it breaks
    if (phase !== 'select') for (const s of this.slabs) {
      if (!s.away && this.shot && this.shot.b !== s.b && s.mesh.visible) { const c = s.ctr.clone().add(s.off), r = Math.min(4, s.b.rad * 0.75); for (const f of fighters) { const ax = f.pos.x - cp.x, az = f.pos.z - cp.z, L2 = ax * ax + az * az, t = L2 < 1 ? -1 : ((c.x - cp.x) * ax + (c.z - cp.z) * az) / L2; if (t > 0.02 && t < 1.02 && Math.hypot(cp.x + ax * t - c.x, cp.z + az * t - c.z) < r && cp.y + (f.pos.y + 1 - cp.y) * t < c.y + 2.5) s.away = true; } }
      if (s.away) { s.mesh.visible = s.ink.visible = false; if (s.hot) s.hot.visible = false; }
    }
    for (const h of this.hots) h.m.visible = h.slab ? h.slab.mesh.visible : !(h.b && h.b.cols.some((c) => c.cut));      // a house that is not drawn has no glowing cut either: its faces hung in the air as pale sheets
    for (const h of this.hunks) {
      const dx = h.p.x - cp.x, dy = h.p.y - cp.y, dz = h.p.z - cp.z; let cut = Math.hypot(dx, dy, dz) < h.rad + 1.6;
      if (h.f) { const f = fighters[0], ax = f ? f.pos.x - cp.x : 0, az = f ? f.pos.z - cp.z : 0, L2 = ax * ax + az * az, t = L2 < 1 ? -1 : (dx * ax + dz * az) / L2; cut ||= t > 0.04 && t < 0.96 && Math.hypot(dx - ax * t, dz - az * t) < h.rad * 0.8 + 0.3; }      // a falling tree is hidden only where it covers the player, not for an opponent far off behind it
      else if (phase !== 'select') for (const f of fighters) { if (cut) break; const ax = f.pos.x - cp.x, ay = f.pos.y + 1 - cp.y, az = f.pos.z - cp.z, L2 = ax * ax + ay * ay + az * az; if (L2 < 1) continue; const t = (dx * ax + dy * ay + dz * az) / L2; if (t > 0.04 && t < 0.96 && Math.hypot(dx - ax * t, dy - ay * t, dz - az * t) < h.rad * 0.8 + 0.3) cut = true; }
      h.mesh.visible = h.ink.visible = !cut;
    }
    // rubble on the lens
    this.hid = [];
    const segs = phase === 'select' ? [] : fighters.map((f) => ({ ax: f.pos.x - cp.x, ay: f.pos.y + 1 - cp.y, az: f.pos.z - cp.z })).filter((g) => (g.L2 = g.ax * g.ax + g.ay * g.ay + g.az * g.az) > 1);
    for (const list of [this.phys, this.fly, this.sink]) for (const it of list) {
      const dx = it.p.x - cp.x, dy = it.p.y - cp.y, dz = it.p.z - cp.z; let cut = dx * dx + dy * dy + dz * dz < 6.5;
      for (const g of segs) { if (cut) break; const t = (dx * g.ax + dy * g.ay + dz * g.az) / g.L2; if (t < 0.04 || t > 0.93) continue; const ox = dx - g.ax * t, oy = dy - g.ay * t, oz = dz - g.az * t; if (ox * ox + oy * oy + oz * oz < 0.8) cut = true; }
      if (cut) { const B = this.batches[it.shape]; B.m.setMatrixAt(it.slot, ZERO); B.m.instanceMatrix.needsUpdate = true; this.hid.push(it); }
    }
  }
  postDraw() { if (this.gs) this.gs.attributes.position.clearUpdateRanges(); this.main.full = false; this.main.nr = 0; for (const s of this.stumps) { s.full = false; s.nr = 0; } for (const it of this.hid || []) { this.put(it); } for (const B of this.batches) if (B.dirty) { B.m.instanceMatrix.needsUpdate = true; B.dirty = false; } }

  // ───────── the bot walks round a wall, and goes through it if that fails ─────────
  steer(me, inp) {
    const ai = me.ai; if (!ai || !inp.move || inp.move.lengthSq() < 0.02) { if (ai) ai.stuck = 0; return; }
    const blocked = (dx, dz) => { const px = me.pos.x + dx * 1.3, pz = me.pos.z + dz * 1.3; for (const col of this.cols) { if (!col.entry || !col.entry.alive || col.h < 1.1 || !col.solid) continue; const b = col.b, ex = px - col.wx, ez = pz - col.wz, lx = ex * b.cos - ez * b.sin, lz = ex * b.sin + ez * b.cos; if (Math.abs(lx) < col.hw + 0.5 && Math.abs(lz) < col.hd + 0.5) return true; } return false; };
    const m = inp.move;
    if (blocked(m.x, m.z)) {
      const L = [-m.z, m.x], Rr = [m.z, -m.x], side = ai.side || (ai.side = Math.random() < 0.5 ? 1 : -1), a = side > 0 ? L : Rr, b2 = side > 0 ? Rr : L;
      if (!blocked(a[0], a[1])) m.set(a[0], 0, a[1]); else if (!blocked(b2[0], b2[1])) { m.set(b2[0], 0, b2[1]); ai.side = -side; }
      ai.stuck = (ai.stuck || 0) + 1 / 60;
      if (ai.stuck > 0.6) { ai.stuck = 0; ai.side = -side; const to = me.dirTo(me.foe.pos); m.copy(to); if (me.dashCd <= 0) inp.dash = true; else if (!inp.skill && me.en >= 25) inp.skill = ['u', 'i', 'su'][(Math.random() * 3) | 0]; }
    } else ai.stuck = Math.max(0, (ai.stuck || 0) - 1 / 120);
  }

  stats() {
    let awake = 0; for (const it of this.phys.concat(this.hunks)) if (it.body && !it.body.isSleeping()) awake++;
    return { cells: this.cells.length, standing: this.cells.filter((c) => c.alive).length, columns: this.cols.filter((c) => c.entry && c.entry.alive).length, buildings: this.buildings.filter((b) => !b.prop && b.cells.some((c) => c.alive && c.lv === 0)).length, phys: this.phys.length, awake, fly: this.fly.length, going: this.sink.length, homing: this.homing.length, rises: this.rises.length, hurt: this.hurts.size, rebuilt: this.stat.rebuilt || 0, hunks: this.hunks.length, slabs: this.slabs.length, stumps: this.stumps.length, queue: this.queue.length, verbs: this.stat.verbs, broken: this.stat.broken, chipped: this.stat.chipped, collapsed: this.stat.collapsed, last: this.stat.last };
  }
}

// ───────── who is hitting the stage: skills reach it through g.wreck, g.blast and g.stageHit; this wraps the game for
// one cast so those three calls carry the caster and the skill ─────────
let TAG = 0;
export function tagFor(g, c, slot) {
  const s = c.hero.skills[slot]; if (!s) return g;
  const shape = s.shape || '', bolt = c.hero.style === 'bolt' && (shape === 'dart' || shape === 'orb');
  const tag = { id: ++TAG, c, s, slot, kind: s.kind, hero: c.hero, small: SMALL.has(shape) && !bolt, blade: BLADES.has(c.hero.weapon), theme: c.hero.ult && c.hero.ult.theme };
  const wrap = Object.create(null);
  for (const k of ['blast', 'wreck', 'stageHit']) wrap[k] = function (...a) { const prev = g.tag; g.tag = tag; try { return g[k](...a); } finally { g.tag = prev; } };
  return new Proxy(g, { get(t, k) { return wrap[k] || t[k]; } });
}
