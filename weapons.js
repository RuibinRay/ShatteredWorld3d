// weapons.js: a designed weapon for every armed hero (Ray, 2026-12-22: "improve ... weapon design"). Until now a weapon
// was three boxes (figure.js, weapon()): every katana the same thin rod, the greatsword a flat slab.
// Space: the hand is at the origin, the weapon points along +Z, and -Y is the side that strikes (the edge).
// A weapon is built from many parts but drawn as three meshes: the cel-shaded body (colour by vertex), the parts that
// glow, and one ink shell pushed out along the normals. That is fewer draws than the boxes were.
// forge(hero, hi, fxc) gives the main hand's weapon, or null (then the old one is used). offhand(hero, ...) the left's.
// userData.base and .tip are the two ends of the striking part, for the trail (fx.js, Trail).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
const BODY = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: RAMP, side: THREE.DoubleSide }), INK = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
const PI = Math.PI, C = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c)), mix = (a, b, k) => C(a).lerp(C(b), k);
const STEEL = '#c3ccd8', BRIGHT = '#eef3f8', DARKST = '#5a6270', BLACK = '#1d1c24', WOOD = '#6a452a', WOODLT = '#93663c', GOLD = '#d9a438', LEATHER = '#4a2e22', BONE = '#ebe2cc', BRASS = '#b98a3a';

export class Forge {
  constructor() { this.body = []; this.glow = []; this.ink = []; this.base = 0.12; this.tip = 0.8; this.tipY = 0; }
  // one part: its colour is painted on the vertices; ink = how far the outline stands off it, 0 for none
  add(geo, col, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (o.flat !== false) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    if (o.m) g.applyMatrix4(o.m);
    const n = g.attributes.position.count, c = C(col), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    (o.glow ? this.glow : this.body).push(g);
    const w = o.ink ?? 0.0085; if (w) {
      // corners that share a place share a direction, so the shell has no gaps
      const p = g.attributes.position, nn = g.attributes.normal, sum = new Map(), key = (i) => Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000);
      for (let i = 0; i < n; i++) { const k = key(i), s = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k); s.x += nn.getX(i); s.y += nn.getY(i); s.z += nn.getZ(i); }
      const q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = sum.get(key(i)), L = s.length() || 1; q[i * 3] = p.getX(i) + s.x / L * w; q[i * 3 + 1] = p.getY(i) + s.y / L * w; q[i * 3 + 2] = p.getZ(i) + s.z / L * w; }
      const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.BufferAttribute(q, 3)); this.ink.push(ig);
    }
    return this;
  }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)); }
  box(w, h, d, x, y, z, col, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), col, Object.assign({ m: this.at(x, y, z, o.rx, o.ry, o.rz) }, o)); }
  // a rod along Z from z0, r0 at its near end and r1 at its far end
  rod(r0, r1, z0, len, col, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, len, o.n || 8), col, Object.assign({ flat: false, m: this.at(o.x || 0, o.y || 0, z0 + len / 2, PI / 2) }, o)); }
  ball(r, x, y, z, col, o = {}) { return this.add(o.n ? new THREE.OctahedronGeometry(r, o.n - 1) : new THREE.SphereGeometry(r, 10, 7), col, Object.assign({ flat: !!o.n, m: this.at(x, y, z, o.rx, o.ry, o.rz, o.s || 1) }, o)); }
  // a ring round Z (axis 'z'), or standing in the YZ plane (axis 'x')
  ring(R, r, x, y, z, col, o = {}) { return this.add(new THREE.TorusGeometry(R, r, 5, o.seg || 14, o.arc || PI * 2), col, Object.assign({ flat: false, m: this.at(x, y, z, 0, o.axis === 'x' ? PI / 2 : 0, o.turn || 0) }, o)); }
  spike(r, h, x, y, z, col, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.n || 5), col, Object.assign({ m: this.at(x, y, z, o.rx ?? PI / 2, o.ry || 0, o.rz || 0) }, o)); }
  // a flat plate with bevelled edges from an outline of [z, y] points, t thick
  plate(pts, t, col, o = {}) {
    const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); const bv = o.bevel ?? 0.01;
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: bv > 0, bevelThickness: t * 0.5, bevelSize: bv, bevelOffset: -bv, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -t / 2); g.rotateY(-PI / 2); if (o.x) g.translate(o.x, 0, 0);
    return this.add(g, col, o);
  }
  // a blade along Z. w(s) = its width at s (0 the guard, 1 the point), c(s) = how far its middle bends in Y.
  // Three layers: the body, a bright edge on the striking side, and a line in the hero's colour that glows
  blade(z0, len, w, c, t, body, edge, line, o = {}) {
    const N = o.n || 14, row = (a, b) => { const up = [], dn = []; for (let i = 0; i <= N; i++) { const s = i / N, z = z0 + len * s, m = c(s), k = w(s); up.push([z, m + k * a]); dn.push([z, m + k * b]); } return up.concat(dn.reverse()); };
    this.plate(row(0.5, -0.5), t, body, { bevel: Math.min(0.012, w(0.4) * 0.18) });
    this.plate(row(-0.26, -0.52), t * 1.15, edge, { bevel: 0, ink: 0 });
    if (line) this.plate(row(o.lineAt?.[0] ?? 0.2, o.lineAt?.[1] ?? 0.04), t * 1.5, line, { bevel: 0, ink: 0, glow: true });
    this.base = z0; this.tip = z0 + len; this.tipY = c(1); return this;
  }
  // a grip wrapped in cord: diamonds of the under-colour show between the turns
  grip(z0, len, wrap, under, r = 0.021) {
    this.rod(r, r, z0, len, under, { s: 1 }); const n = Math.max(3, Math.round(len / 0.045));
    for (let i = 0; i < n; i++) this.rod(r * 1.22, r * 1.22, z0 + (i + 0.12) * len / n, len / n * 0.62, wrap, { ink: i % 2 ? 0 : 0.006 });
    return this;
  }
  make(fxc) {
    const g = new THREE.Group();
    if (this.body.length) { const m = new THREE.Mesh(mergeGeometries(this.body), BODY); m.castShadow = true; g.add(m); }
    if (this.glow.length) { const m = new THREE.Mesh(mergeGeometries(this.glow), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: RAMP, emissive: fxc, emissiveIntensity: 0.55, side: THREE.DoubleSide })); g.add(m); }
    if (this.ink.length) g.add(new THREE.Mesh(mergeGeometries(this.ink), INK));
    g.userData.base = new THREE.Vector3(0, 0, this.base); g.userData.tip = new THREE.Vector3(0, this.tipY, this.tip); return g;
  }
}

const taper = (w, tip = 0.14, foot = 1) => (s) => w * (s > 1 - tip ? Math.max(0.02, (1 - s) / tip) ** 0.7 : foot + (1 - foot) * Math.min(1, s * 3));
const bend = (k) => (s) => k * s * s;
// round plate guard, square guard, a crossguard with swept ends
const tsuba = (f, col, r = 0.075, sides = 14) => f.add(new THREE.CylinderGeometry(r, r, 0.022, sides), col, { m: f.at(0, 0, 0.115, PI / 2, sides === 4 ? PI / 4 : 0), flat: sides < 8 });
function cross(f, col, w = 0.2, sweep = 0.07, gem) {
  for (const s of [-1, 1]) f.plate([[0.07, 0], [0.135, 0], [0.15, s * w * 0.55], [0.15 + sweep, s * w], [0.1 + sweep, s * w * 1.02], [0.095, s * w * 0.6]].map((p) => p), 0.04, col, { bevel: 0.006 });
  f.box(0.05, 0.075, 0.085, 0, 0, 0.1, col); if (gem) f.ball(0.03, 0, 0, 0.1, gem, { n: 1, glow: true, s: [1.5, 1, 1] });
}
const tassel = (f, col, z = -0.16) => { f.rod(0.006, 0.006, z - 0.05, 0.06, col, { ink: 0 }); f.rod(0.011, 0.024, z - 0.16, 0.12, col, { y: -0.03 }); };

// a katana with its own proportions, guard and colours
function katana(f, p) {
  f.grip(-0.15, 0.25, p.wrap, p.under || BRIGHT); f.rod(0.026, 0.026, -0.17, 0.025, p.metal || GOLD); tsuba(f, p.metal || GOLD, p.r || 0.072, p.sides || 14); f.rod(0.03, 0.026, 0.127, 0.03, p.metal || GOLD, { ink: 0 });
  f.blade(0.14, p.len || 1.0, taper(p.w || 0.075, p.tip || 0.12), bend(p.curve ?? 0.1), p.t || 0.018, p.body || STEEL, p.edge || BRIGHT, p.line);
}

const DESIGN = {
  // ── blades ──
  nyra(f, h) { katana(f, { wrap: '#2b4a78', metal: '#9fc4dc', body: '#a9d4ec', edge: '#f2fbff', line: h.fx, curve: 0.05, w: 0.085 }); for (let k = 0; k < 5; k++) f.spike(0.02, 0.1 + (k % 2) * 0.05, 0, 0.055 + k * 0.004, 0.34 + k * 0.15, '#dff4ff', { rx: 0.7, n: 4, glow: true }); },
  vesper(f, h) { katana(f, { wrap: BLACK, under: '#b3202a', metal: '#3a3a44', sides: 4, r: 0.07, body: '#34343f', edge: '#d8dde6', line: '#ff3a44', curve: 0, w: 0.068, len: 0.86, tip: 0.1 }); f.rod(0.012, 0.03, -0.32, 0.15, '#b3202a', { y: -0.035 }); },
  mira(f, h) { katana(f, { wrap: '#e6ecf6', under: '#8b9bb8', metal: '#dfe8f4', body: '#e9f2fb', edge: '#ffffff', line: h.fx, curve: 0.07, w: 0.092, t: 0.014 }); f.ball(0.04, 0, 0.05, 0.12, '#bfe0ff', { n: 1, glow: true }); f.ball(0.04, 0, -0.05, 0.12, '#bfe0ff', { n: 1, glow: true }); },
  noct(f, h) { f.grip(-0.15, 0.25, '#17131f', '#3b2f52'); tsuba(f, '#2a2338', 0.06, 6); for (let k = 0; k < 4; k++) { const z = 0.15 + k * 0.25; f.plate([[z, 0.045 - k * 0.004], [z + 0.21, 0.04 - k * 0.006 + 0.01 * k], [z + 0.235, -0.02], [z + 0.19, -0.055 + k * 0.006], [z + 0.02, -0.05 + k * 0.004]], 0.018, '#191522'); f.plate([[z + 0.02, -0.03], [z + 0.2, -0.028], [z + 0.19, -0.055 + k * 0.006], [z + 0.02, -0.05 + k * 0.004]], 0.024, h.fx, { bevel: 0, ink: 0, glow: true }); } f.base = 0.15; f.tip = 1.13; },
  sen(f, h) { katana(f, { wrap: '#e886a8', under: '#fff4f0', metal: GOLD, body: '#d9e0ea', edge: '#ffffff', line: '#ffb7cc', curve: 0.15, w: 0.066, len: 1.12 }); tassel(f, '#e886a8'); },
  convergence(f, h) { f.grip(-0.16, 0.26, '#121016', '#7a4bd0'); f.box(0.075, 0.15, 0.09, 0, 0, 0.12, '#2c2838'); for (const s of [-1, 1]) f.spike(0.026, 0.17, 0, s * 0.11, 0.15, '#3a3450', { rx: s > 0 ? 0.5 : PI - 0.5, n: 4 }); f.blade(0.16, 1.06, (s) => 0.12 * (s > 0.84 ? Math.max(0.03, (1 - s) / 0.16) : 1 - 0.18 * Math.sin(s * PI * 4) ** 2), () => 0, 0.026, '#1c1926', '#5b4a86', h.fx, { lineAt: [0.12, -0.12], n: 26 }); f.ball(0.035, 0, 0, 0.12, h.fx, { n: 1, glow: true, s: [1.6, 1, 1] }); },
  aldric(f, h) { f.grip(-0.27, 0.33, LEATHER, GOLD, 0.026); f.ball(0.05, 0, 0, -0.31, GOLD); f.ball(0.026, 0, 0, -0.355, '#c0222c', { n: 1, glow: true }); cross(f, GOLD, 0.27, 0.09, '#c0222c'); f.box(0.05, 0.13, 0.16, 0, 0, 0.21, LEATHER); f.blade(0.28, 1.24, taper(0.2, 0.17), () => 0, 0.036, '#b4bfcd', BRIGHT, null, { n: 10 }); f.plate([[0.3, 0.1], [1.33, 0.098], [1.52, 0.0], [1.36, 0.05], [0.3, 0.052]], 0.041, BRIGHT, { bevel: 0, ink: 0 }); f.plate([[0.3, 0.026], [1.12, 0.018], [1.18, 0], [1.12, -0.018], [0.3, -0.026]], 0.043, '#7c8798', { bevel: 0, ink: 0 }); for (const s of [-1, 1]) f.spike(0.022, 0.1, 0, s * 0.115, 0.34, STEEL, { rx: s > 0 ? 0.35 : PI - 0.35, n: 4 }); },
  nami(f, h) { f.grip(-0.25, 0.32, '#123a5c', '#7fd0e6', 0.026); f.ring(0.04, 0.012, 0, 0, -0.29, '#7fd0e6', { axis: 'x' }); f.plate([[0.07, 0.13], [0.15, 0.17], [0.13, 0], [0.16, -0.16], [0.07, -0.11]], 0.05, '#1d5a80'); f.blade(0.14, 1.36, (s) => 0.15 + 0.13 * Math.sin(Math.min(1, s * 1.12) * PI * 0.62) - (s > 0.86 ? (s - 0.86) * 1.75 : 0), (s) => -0.03 * s, 0.03, '#2f7ea8', '#c9f3ff', h.fx, { n: 18, lineAt: [0.3, 0.14] }); for (let k = 0; k < 4; k++) f.plate([[0.5 + k * 0.2, 0.09], [0.62 + k * 0.2, 0.11], [0.52 + k * 0.2, 0.2 - k * 0.02]], 0.026, '#c9f3ff', { bevel: 0.004 }); },
  tessa(f, h) { f.grip(-0.13, 0.2, LEATHER, BRASS, 0.019); f.ball(0.03, 0, 0, -0.15, BRASS); for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2; f.box(0.02, 0.028, 0.02, Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.1, BRASS, { rz: a - PI / 2, ink: 0.005 }); } f.ring(0.08, 0.014, 0, 0, 0.1, BRASS); f.box(0.012, 0.07, 0.012, 0, 0.03, 0.115, BLACK, { ink: 0 }); f.box(0.05, 0.012, 0.012, 0.02, 0, 0.115, BLACK, { ink: 0 }); f.ring(0.07, 0.009, 0, -0.045, 0.02, BRASS, { axis: 'x', arc: PI * 1.1, turn: PI * 1.0 }); f.blade(0.12, 1.02, taper(0.042, 0.3), () => 0, 0.02, STEEL, BRIGHT, h.fx); },
  thorne(f, h) { f.grip(-0.15, 0.24, '#3a2c24', BONE, 0.022); f.ball(0.045, 0, 0, -0.18, BONE); f.ball(0.013, 0.028, -0.012, -0.205, BLACK, { ink: 0 }); f.ball(0.013, -0.028, -0.012, -0.205, BLACK, { ink: 0 }); for (let k = 0; k < 9; k++) { const z = 0.15 + k * 0.115, s = 1 - k * 0.075; f.box(0.055 * s, 0.09 * s, 0.085, 0, 0, z, k % 2 ? '#d9cfb4' : BONE, { rx: 0.12 }); f.plate([[z - 0.03, -0.035 * s], [z + 0.04, -0.035 * s], [z + 0.075, -0.16 * s]], 0.016, BONE, { bevel: 0.003 }); f.spike(0.02 * s, 0.09 * s, 0, 0.075 * s, z, '#d9cfb4', { rx: 0.3, n: 4, ink: 0.005 }); } f.spike(0.028, 0.16, 0, 0, 1.2, BONE); f.base = 0.15; f.tip = 1.26; },
  apis(f, h) { f.grip(-0.13, 0.2, BLACK, '#ffb020', 0.02); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; f.add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 6), k % 2 ? '#ffc23a' : '#e08a10', { m: f.at(Math.cos(a) * 0.066, Math.sin(a) * 0.066, 0.1, PI / 2) }); } for (let k = 0; k < 4; k++) f.rod(0.07 - k * 0.011, 0.062 - k * 0.011, 0.13 + k * 0.09, 0.085, k % 2 ? BLACK : '#ffb020', { n: 10 }); f.rod(0.034, 0.003, 0.49, 0.66, '#ffcf5a', { n: 6, glow: true }); f.base = 0.3; f.tip = 1.14; },
  mika(f, h) { f.grip(-0.1, 0.2, '#28356e', '#dfe6ff', 0.02); const arc = []; for (let i = 0; i <= 12; i++) { const a = -1.9 + i / 12 * 2.6; arc.push([0.36 + Math.sin(a) * 0.3, 0.12 - Math.cos(a) * 0.3]); } for (let i = 12; i >= 0; i--) { const a = -1.9 + i / 12 * 2.6; arc.push([0.35 + Math.sin(a) * 0.3 * 0.86 + 0.015, 0.16 - Math.cos(a) * 0.3 * 0.86]); } f.plate(arc, 0.02, '#dfe8ff', { bevel: 0.006 }); f.box(0.03, 0.05, 0.05, 0, -0.03, 0.12, GOLD); f.ball(0.02, 0, -0.03, 0.12, h.fx, { n: 1, glow: true, s: [1.6, 1, 1] }); f.base = 0.12; f.tip = 0.62; f.tipY = -0.1; },
  // ── claws, fists, guards ──
  fenn(f, h) { f.box(0.13, 0.07, 0.09, 0, 0, 0.02, '#3a3f63'); f.box(0.14, 0.03, 0.04, 0, -0.035, 0.05, STEEL); for (const x of [-0.05, 0, 0.05]) f.plate([[0.05, 0.022], [0.2, 0.03], [0.4 - Math.abs(x) * 0.8, -0.06], [0.2, -0.012], [0.05, -0.022]], 0.014, BRIGHT, { x, bevel: 0.004 }); for (const x of [-0.05, 0, 0.05]) f.box(0.008, 0.012, 0.1, x, 0.0, 0.12, h.fx, { glow: true, ink: 0 }); f.base = 0.06; f.tip = 0.4; f.tipY = -0.06; },
  brakk(f) { f.ball(0.17, 0, 0, 0.05, '#77716a', { n: 2, s: [1, 0.95, 1.1] }); for (let k = 0; k < 4; k++) f.ball(0.062, -0.085 + k * 0.057, -0.07, 0.17, k % 2 ? '#8b857c' : '#67625c', { n: 1 }); f.box(0.27, 0.06, 0.06, 0, 0.07, -0.06, GOLD, { rx: 0.1 }); f.ball(0.05, 0, 0.13, 0.06, '#8fb04a', { n: 1, s: [1.4, 0.4, 1] }); for (const s of [-1, 1]) f.box(0.012, 0.012, 0.16, s * 0.1, 0.1, 0.07, '#ffb84a', { glow: true, ink: 0, ry: s * 0.4 }); f.base = 0; f.tip = 0.24; },
  vex(f, h) { f.box(0.19, 0.17, 0.2, 0, 0, 0.02, '#3b3f4a'); f.box(0.2, 0.05, 0.05, 0, 0.0, -0.09, '#8a2430'); for (const s of [-1, 1]) { f.box(0.055, 0.09, 0.2, s * 0.085, 0, 0.2, '#c8323c'); f.box(0.058, 0.093, 0.06, s * 0.085, 0, 0.32, '#e8edf4'); } f.ball(0.045, 0, 0, 0.2, h.fx, { n: 1, glow: true }); f.ring(0.075, 0.01, 0, 0, 0.13, h.fx, { glow: true, ink: 0 }); f.base = 0; f.tip = 0.35; },
  rook(f) { f.rod(0.026, 0.026, -0.42, 0.6, '#2a3a40', { y: 0.06 }); f.rod(0.031, 0.031, -0.43, 0.07, '#5fd0bc', { y: 0.06 }); f.rod(0.031, 0.031, 0.13, 0.06, '#5fd0bc', { y: 0.06 }); f.rod(0.03, 0.03, -0.14, 0.04, '#5fd0bc', { y: 0.06, ink: 0 }); f.box(0.034, 0.13, 0.034, 0, 0, 0.02, '#1b262a'); f.ball(0.026, 0, -0.07, 0.02, '#5fd0bc'); f.base = -0.4; f.tip = 0.19; f.tipY = 0.06; },
  mako(f, h) { f.box(0.26, 0.26, 0.3, 0, 0, -0.02, '#d9782a'); f.box(0.28, 0.07, 0.31, 0, 0.1, -0.02, '#3b3f4a'); f.add(new THREE.CylinderGeometry(0.115, 0.135, 0.16, 8), '#5a6270', { m: f.at(0, 0, 0.2, PI / 2) }); f.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8), BLACK, { m: f.at(0, 0, 0.285, PI / 2) }); f.ball(0.06, 0, 0, 0.29, h.fx, { glow: true, ink: 0 }); for (const s of [-1, 1]) { f.rod(0.02, 0.02, -0.16, 0.32, STEEL, { x: s * 0.16, y: -0.06 }); f.rod(0.03, 0.03, -0.1, 0.16, '#3b3f4a', { x: s * 0.16, y: -0.06 }); } f.box(0.04, 0.02, 0.12, 0, 0.142, -0.02, '#ffd24a', { ink: 0 }); f.base = 0; f.tip = 0.32; },
  // ── poles ──
  isolde(f, h) { f.rod(0.021, 0.019, -0.75, 1.72, '#4b5f86'); for (const z of [-0.74, -0.2, 0.2, 0.9]) f.rod(0.029, 0.029, z, 0.045, '#dfe9f5', { ink: 0.006 }); for (const s of [-1, 1]) f.plate([[0.95, s * 0.02], [1.02, s * 0.1], [1.22, s * 0.24], [1.18, s * 0.13], [1.3, s * 0.16], [1.2, s * 0.06], [1.12, s * 0.02]], 0.02, '#dfe9f5', { bevel: 0.004 }); f.ball(0.075, 0, 0, 1.2, '#9fe0ff', { n: 1, glow: true, s: [0.75, 0.75, 1.9] }); f.base = 0.4; f.tip = 1.34; },
  orin(f, h) { f.rod(0.022, 0.02, -0.75, 1.62, '#2e2440'); for (const z of [-0.74, -0.15, 0.15, 0.82]) f.rod(0.03, 0.03, z, 0.04, GOLD, { ink: 0.006 }); f.ring(0.17, 0.022, 0, 0, 1.06, GOLD, { axis: 'x', seg: 20, arc: PI * 1.7, turn: -PI * 0.35 + PI / 2 }); f.plate([[0.95, 0], [1.06, 0.075], [1.19, 0], [1.06, -0.075]], 0.012, h.fx, { glow: true, bevel: 0.004 }); f.spike(0.022, 0.12, 0, 0, 1.31, GOLD, { n: 4 }); f.base = 0.5; f.tip = 1.36; },
  vega(f, h) { f.rod(0.022, 0.019, -0.75, 1.72, '#231a3c'); for (const z of [-0.74, 0.1, 0.84]) f.rod(0.03, 0.03, z, 0.05, GOLD, { ink: 0.006 }); f.ball(0.082, 0, 0, 1.14, '#17102a'); f.ball(0.05, 0, 0.0, 1.14, h.fx, { n: 1, glow: true, s: 1.75, ink: 0 }); f.ring(0.17, 0.011, 0, 0, 1.14, GOLD, { axis: 'x', seg: 22 }); f.add(new THREE.TorusGeometry(0.21, 0.008, 5, 22), h.fx, { flat: false, glow: true, ink: 0.004, m: f.at(0, 0, 1.14, 1.15, 0.5, 0) }); for (let k = 0; k < 3; k++) { const a = k * 2.1; f.ball(0.022, 0, Math.cos(a) * 0.17, 1.14 + Math.sin(a) * 0.17, '#ffe9a0', { n: 1, glow: true }); } f.base = 0.5; f.tip = 1.34; },
  maren(f, h) { f.rod(0.021, 0.021, -0.6, 1.95, '#1f5a66'); for (const z of [-0.6, 0.0, 0.25, 1.2]) f.rod(0.03, 0.03, z, 0.05, '#bfeee6', { ink: 0.006 }); f.plate([[1.3, 0.03], [1.36, 0.14], [1.66, 0.16], [1.5, 0.11], [1.42, 0.03], [1.8, 0.0], [1.42, -0.03], [1.5, -0.11], [1.66, -0.16], [1.36, -0.14], [1.3, -0.03]], 0.022, '#d6f6f2', { bevel: 0.005 }); f.plate([[1.4, 0.012], [1.74, 0], [1.4, -0.012]], 0.03, h.fx, { glow: true, ink: 0, bevel: 0 }); f.base = 1.0; f.tip = 1.8; },
  lux(f, h) { f.rod(0.022, 0.022, -0.6, 1.8, '#f3f0e6'); for (const z of [-0.6, 0.05, 0.3, 1.1]) f.rod(0.031, 0.031, z, 0.05, GOLD, { ink: 0.006 }); ['#ff5a6a', '#ffb03a', '#ffe95a', '#5ae08a', '#5ab4ff', '#b07aff'].forEach((c, k) => { const a = k / 6 * PI * 2; f.plate([[1.18, 0.02], [1.32, 0.085], [1.5, 0.02]], 0.02, c, { glow: true, bevel: 0.003, ink: 0.005, m: new THREE.Matrix4().makeRotationZ(a) }); }); f.ball(0.065, 0, 0, 1.55, '#ffffff', { n: 1, glow: true, s: [0.8, 0.8, 3.4] }); f.base = 1.1; f.tip = 1.78; },
  hart(f, h) { f.rod(0.022, 0.022, -0.6, 1.92, '#7a2c22'); for (const z of [-0.62, 0.0, 0.3]) f.rod(0.03, 0.03, z, 0.05, GOLD, { ink: 0.006 }); f.blade(1.34, 0.46, (s) => 0.15 * Math.sin(Math.min(1, s * 0.9 + 0.12) * PI) ** 0.8 + 0.008, () => 0, 0.024, STEEL, BRIGHT, null); for (const s of [-1, 1]) f.plate([[1.28, 0], [1.34, s * 0.03], [1.4, s * 0.15], [1.33, s * 0.12]], 0.022, GOLD, { bevel: 0.004 }); for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2; f.add(new THREE.ConeGeometry(0.03, 0.2, 4), '#d23a2e', { m: f.at(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 1.2, -PI / 2 + Math.sin(a) * 0.3, Math.cos(a) * -0.3), ink: 0.005 }); } f.base = 1.1; f.tip = 1.8; },
  isa(f, h) { f.rod(0.024, 0.03, -0.3, 1.2, '#7a2430'); for (const z of [-0.32, 0.12, 0.8]) f.rod(0.036, 0.036, z, 0.06, GOLD, { ink: 0.006 }); f.rod(0.036, 0.075, 0.9, 0.1, '#e9dfc8', { n: 10 }); f.rod(0.078, 0.09, 1.0, 0.09, '#2a2a34', { n: 10 }); f.rod(0.09, 0.004, 1.09, 0.26, BLACK, { n: 10 }); f.ring(0.03, 0.008, 0, 0, -0.36, '#d23a2e', { axis: 'x' }); f.base = 0.9; f.tip = 1.35; },
  vesna(f, h) { f.rod(0.023, 0.021, -0.7, 1.86, '#2b1a20'); for (const z of [-0.72, -0.1, 0.25]) f.rod(0.031, 0.031, z, 0.05, '#8a1f2c', { ink: 0.006 }); const o = [], q = []; for (let i = 0; i <= 14; i++) { const s = i / 14, a = -0.25 + s * 1.75; o.push([0.62 + Math.cos(a) * 0.62, 0.06 - Math.sin(a) * 0.86]); q.push([0.62 + Math.cos(a) * (0.62 - 0.2 * (1 - s) ** 0.8), 0.02 - Math.sin(a) * (0.86 - 0.2 * (1 - s) ** 0.8)]); } f.plate(o.concat(q.slice().reverse()), 0.024, '#b9c0cc', { bevel: 0.006 }); f.plate(q.map(([z, y], i) => [z + 0.03 * (1 - i / 14), y + 0.02]).concat(q.slice().reverse()), 0.03, '#ff4a5a', { glow: true, ink: 0, bevel: 0 }); f.ball(0.06, 0, 0.02, 1.18, '#8a1f2c', { n: 1 }); f.spike(0.03, 0.18, 0, 0.13, 1.2, '#8a1f2c', { rx: 0.1, n: 4 }); f.base = 1.15; f.tip = 0.68; f.tipY = -0.78; },
  ferra(f, h) { f.rod(0.027, 0.027, -0.2, 1.12, '#4a4f5a'); f.rod(0.036, 0.036, -0.2, 0.22, '#a83a2a'); for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; f.plate([[-0.03, 0.19], [0.05, 0.2], [0.02, 0.275]], 0.035, STEEL, { bevel: 0.003, ink: 0.006, m: f.at(0, -0.1, 0.8, a) }); } f.add(new THREE.CylinderGeometry(0.21, 0.21, 0.035, 18), '#9aa3b0', { m: f.at(0, -0.1, 0.8, 0, 0, PI / 2), flat: false }); f.add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), '#b0522c', { m: f.at(0, -0.1, 0.8, 0, 0, PI / 2) }); f.ball(0.04, 0, -0.1, 0.8, h.fx, { n: 1, glow: true, s: [1.4, 1, 1] }); f.box(0.06, 0.12, 0.09, 0, 0.04, 0.8, '#b0522c'); f.spike(0.03, 0.14, 0, 0.0, 0.98, STEEL, { n: 4 }); f.base = 0.6; f.tip = 1.02; f.tipY = -0.28; },
  corvin(f, h) { f.rod(0.022, 0.024, -0.15, 0.72, '#2a2430'); f.grip(-0.12, 0.24, '#4a3560', '#191522', 0.022); const o = [], q = []; for (let i = 0; i <= 12; i++) { const s = i / 12, a = -0.1 + s * 2.3; o.push([0.34 + Math.cos(a) * 0.3, 0.02 - Math.sin(a) * 0.42]); q.push([0.34 + Math.cos(a) * (0.3 - 0.12 * (1 - s)), 0.0 - Math.sin(a) * (0.42 - 0.12 * (1 - s))]); } f.plate(o.concat(q.reverse()), 0.02, '#cfd6e2', { bevel: 0.005 }); for (let k = 0; k < 4; k++) f.plate([[0.5 + k * 0.035, 0.03], [0.6 + k * 0.03, 0.05], [0.42 - k * 0.02, 0.2 + k * 0.035]], 0.014, k % 2 ? '#2b2440' : '#17131f', { bevel: 0.003 }); f.ball(0.022, 0.0, 0.03, 0.58, '#ffcf4a', { n: 1, glow: true, s: [1.6, 1, 1] }); f.base = 0.6; f.tip = 0.2; f.tipY = -0.36; },
  tarek(f, h) { f.rod(0.024, 0.024, -0.15, 0.5, WOODLT); f.grip(-0.12, 0.22, '#3a3f4a', WOOD, 0.024); const o = [], q = []; for (let i = 0; i <= 12; i++) { const s = i / 12, a = s * 2.2; o.push([0.18 + Math.cos(a) * 0.24, -Math.sin(a) * 0.36 + 0.02]); q.push([0.18 + Math.cos(a) * (0.24 - 0.1 * (1 - s)), -Math.sin(a) * (0.36 - 0.1 * (1 - s))]); } f.plate(o.concat(q.reverse()), 0.022, STEEL, { bevel: 0.005 }); for (let k = 0; k < 9; k++) f.add(new THREE.TorusGeometry(0.036, 0.011, 4, 8), k % 2 ? '#9aa3b0' : '#7a828e', { flat: false, ink: 0.005, m: f.at(Math.sin(k * 0.5) * 0.03, -0.05 - k * 0.055, -0.18 - Math.sin(k * 0.35) * 0.12, 0, k % 2 ? PI / 2 : 0, 0) }); f.ball(0.06, 0.02, -0.58, -0.2, '#5a6270', { n: 1 }); f.base = 0.35; f.tip = 0.12; f.tipY = -0.3; },
  // ── thrown, shot, played ──
  jax(f) { f.rod(0.024, 0.022, 0.08, 0.24, '#3b4250', { y: 0.045 }); f.box(0.018, 0.02, 0.24, 0, 0.077, 0.2, '#262a34', { ink: 0.004 }); f.box(0.05, 0.075, 0.13, 0, 0.03, 0.05, '#4a5262'); f.rod(0.043, 0.043, 0.02, 0.085, '#8a93a3', { y: 0.035, n: 6 }); f.box(0.014, 0.05, 0.028, 0, 0.09, -0.025, '#8a93a3', { rx: -0.5, ink: 0.004 }); f.plate([[-0.03, 0.03], [0.03, 0.01], [0.0, -0.13], [-0.075, -0.14]], 0.036, WOODLT); f.ring(0.024, 0.006, 0, -0.03, 0.055, '#8a93a3', { axis: 'x', ink: 0.003 }); f.ball(0.012, 0.022, -0.06, -0.025, GOLD, { ink: 0 }); f.base = 0.05; f.tip = 0.32; },
  garo(f, h) { f.rod(0.02, 0.02, -0.06, 0.12, LEATHER); for (let k = 0; k < 4; k++) { const m = f.at(0, 0, 0.42, k * PI / 2); f.plate([[-0.07, 0.07], [0.05, 0.08], [0.1, 0.24], [0.02, 0.52], [-0.05, 0.27]], 0.03, k % 2 ? '#b4bfcd' : STEEL, { m }); f.plate([[0.035, 0.1], [0.085, 0.24], [0.02, 0.48], [0.05, 0.24]], 0.036, BRIGHT, { m, bevel: 0, ink: 0 }); } f.add(new THREE.TorusGeometry(0.075, 0.022, 5, 14), GOLD, { flat: false, m: f.at(0, 0, 0.42, 0, PI / 2) }); f.base = 0.1; f.tip = 0.94; },
  kestra(f, h) { const n = 9; for (let k = 0; k < n; k++) { const a = -0.95 + k / (n - 1) * 1.9, m = f.at(0, 0, 0.02, a); f.plate([[0.2, -0.062], [0.52, -0.078], [0.55, 0], [0.52, 0.078], [0.2, 0.062]], 0.008, k % 2 ? '#c4281e' : '#e0442a', { m, bevel: 0, ink: 0.006 }); f.box(0.012, 0.014, 0.56, 0, 0, 0.27, GOLD, { m: m.clone().multiply(f.at(0, 0, 0.27)), ink: 0.004 }); f.plate([[0.4, -0.04], [0.54, 0], [0.4, 0.04], [0.45, 0]], 0.014, '#ffd24a', { m, bevel: 0, ink: 0, glow: true }); } f.ball(0.028, 0, 0, 0.02, GOLD); f.rod(0.008, 0.02, -0.2, 0.17, '#c4281e', { y: -0.03 }); f.base = 0.2; f.tip = 0.56; },
  zara(f, h) { for (let k = 0; k < 5; k++) { const a = -0.6 + k * 0.3, m = f.at((k - 2) * 0.006, 0, 0.02, a); f.plate([[0.06, -0.062], [0.27, -0.062], [0.27, 0.062], [0.06, 0.062]], 0.004, k === 2 ? '#c4202c' : '#f8f4e8', { m, bevel: 0, ink: 0.006 }); f.plate([[0.13, 0], [0.165, 0.028], [0.2, 0], [0.165, -0.028]], 0.009, k === 2 ? '#ffe9a8' : k % 2 ? BLACK : '#c4202c', { m, bevel: 0, ink: 0 }); } f.base = 0.08; f.tip = 0.3; },
  coda(f, h) { f.rod(0.016, 0.016, -0.1, 0.42, '#fff0f6'); f.ball(0.026, 0, 0, -0.12, GOLD); f.ball(0.022, 0, 0, 0.33, GOLD); const N = 22, P = []; const pos = [], idx = []; for (let i = 0; i <= N; i++) { const s = i / N, z = 0.34 + s * 1.0, y = Math.sin(s * 9) * 0.13 * (0.4 + s), x = Math.cos(s * 9) * 0.09 * (0.3 + s), w = 0.055 * (1 - s * 0.55); pos.push(x, y - w, z, x, y + w, z); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); f.add(g, h.fx, { glow: true, flat: false, ink: 0.007 }); f.base = 0.35; f.tip = 1.34; },
  hex(f, h) { for (const [x, a] of [[-0.045, -0.12], [0, 0], [0.045, 0.12]]) { const m = f.at(x, 0, 0, 0, a); f.add(new THREE.ConeGeometry(0.012, 0.42, 5), '#cfd6e2', { m: m.clone().multiply(f.at(0, 0, 0.28, PI / 2)), ink: 0.006 }); f.ball(0.026, 0, 0, 0.06, '#5fd0a0', { n: 1, glow: true, m: m.clone().multiply(f.at(0, 0, 0.06)) }); f.add(new THREE.ConeGeometry(0.02, 0.09, 4), '#2a1a38', { m: m.clone().multiply(f.at(0, 0, 0.01, -PI / 2)), ink: 0.005 }); } f.base = 0.1; f.tip = 0.48; },
  elixa(f, h) { f.ball(0.095, 0, -0.02, 0.1, h.fx, { glow: true }); f.rod(0.1, 0.1, 0.06, 0.02, '#e9f2f6', { ink: 0, y: -0.02 }); f.add(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), '#e9f2f6', { flat: false, m: f.at(0, 0.1, 0.1) }); f.add(new THREE.CylinderGeometry(0.036, 0.03, 0.045, 7), WOODLT, { m: f.at(0, 0.165, 0.1) }); for (const [x, y, r] of [[0.03, 0.01, 0.018], [-0.035, -0.03, 0.014], [0.01, -0.06, 0.012]]) f.ball(r, x, y, 0.18, '#ffffff', { ink: 0 }); f.base = 0; f.tip = 0.2; },
  oda(f) { f.rod(0.02, 0.02, -0.12, 0.34, WOOD); f.ring(0.03, 0.009, 0, -0.03, 0.24, '#7a5a20', { axis: 'x' }); const s = [[0.02, 0], [0.07, -0.01], [0.1, -0.06], [0.112, -0.2], [0.14, -0.27], [0.125, -0.27], [0.0, -0.24]].map(([x, y]) => new THREE.Vector2(x, y)); f.add(new THREE.LatheGeometry(s, 14), '#c8932c', { flat: false, m: f.at(0, -0.05, 0.24) }); f.add(new THREE.TorusGeometry(0.109, 0.009, 4, 16), '#8a6218', { flat: false, ink: 0, m: f.at(0, -0.2, 0.24, PI / 2) }); f.add(new THREE.TorusGeometry(0.132, 0.012, 4, 16), '#8a6218', { flat: false, ink: 0, m: f.at(0, -0.31, 0.24, PI / 2) }); f.ball(0.035, 0, -0.34, 0.24, '#8a6218'); f.base = 0; f.tip = 0.36; f.tipY = -0.2; },
  pell(f, h) { f.box(0.42, 0.024, 0.045, 0, 0, 0.08, WOODLT); f.box(0.045, 0.026, 0.34, 0, 0, 0.08, WOOD); for (const [x, z] of [[-0.2, 0.08], [0.2, 0.08], [0, 0.24], [0, -0.08]]) { f.ball(0.022, x, 0, z, GOLD); f.box(0.005, 0.42, 0.005, x, -0.22, z, '#ffd8ec', { ink: 0, glow: true }); } f.base = 0; f.tip = 0.26; },
};

// what the left hand holds: the second of a pair, or the hero's own second thing
const PAIR = new Set(['fenn', 'brakk', 'vex', 'rook', 'mika', 'hex']);
const build = (id, hero, fxc) => { const f = new Forge(); DESIGN[id](f, { fx: C(fxc), hero }); return f.make(fxc); };
export function forge(hero, hi, fxc) { return DESIGN[hero.id] ? build(hero.id, hero, fxc) : null; }
export function forgeLeft(hero, hi, fxc) { return PAIR.has(hero.id) ? build(hero.id, hero, fxc) : null; }

// Tor's shield: a rim, eight rivets, a cross of bands and a boss. Its face looks along +X, as the forearm wants it
export function shieldFor(hero, metal, trim) {
  const f = new Forge(), c = C(metal), t = C(trim), big = hero.id === 'tor' ? 0.4 : 0.3;
  f.add(new THREE.CylinderGeometry(big, big * 0.97, 0.05, 20), c, { flat: false, m: f.at(0, 0, 0, 0, 0, PI / 2) }); f.add(new THREE.TorusGeometry(big, 0.034, 6, 22), t, { flat: false, m: f.at(0, 0, 0, 0, PI / 2) });
  for (const a of [0, PI / 2]) f.box(0.03, big * 1.94, 0.075, 0.03, 0, 0, t, { rx: a, ink: 0.005 });
  for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2 + PI / 8; f.ball(0.024, 0.035, Math.cos(a) * big * 0.78, Math.sin(a) * big * 0.78, BRIGHT, { ink: 0.004 }); }
  f.ball(0.1, 0.03, 0, 0, t, { s: [0.7, 1, 1] }); f.ball(0.045, 0.1, 0, 0, '#ffd070', { n: 1, glow: true }); return f.make(C(hero.fx[0]));
}
// Yara's bow: a recurve with horn tips, a wrapped grip and a drawn string. The hand is at the grip, the arrow side is +Z
export function bowFor(hero, fxc) {
  const f = new Forge();
  for (const s of [-1, 1]) { const o = [], q = []; for (let i = 0; i <= 12; i++) { const k = i / 12, y = s * k * 0.72, z = 0.1 - 0.42 * k * k + 0.34 * Math.max(0, k - 0.72) * 2.2, w = 0.034 * (1 - k * 0.55); o.push([z + w, y]); q.push([z - w, y]); } f.plate(o.concat(q.reverse()), 0.03, '#7a4e2a', { bevel: 0.006 }); f.plate([[-0.1, s * 0.62], [-0.07, s * 0.63], [0.0, s * 0.78], [-0.05, s * 0.75]], 0.034, BONE, { bevel: 0.004 }); f.box(0.036, 0.05, 0.075, 0, s * 0.3, 0.06, GOLD, { ink: 0.004 }); f.box(0.006, 0.7, 0.006, 0, s * 0.35, -0.1, '#fff6d8', { ink: 0, glow: true }); }
  f.box(0.05, 0.17, 0.07, 0, 0, 0.1, '#3f5a2a'); f.ball(0.02, 0.03, 0, 0.13, C(fxc), { n: 1, glow: true }); f.base = 0; f.tip = 0.2; return f.make(C(fxc));
}
// the scabbard a quick-draw hero wears at the hip
export function scabbardFor(hero, hi, fxc) {
  // it follows the blade's own curve and is a little longer and wider, so a sheathed sword is wholly inside it (model.js _sheathe)
  const f = new Forge(), w = hero.id === 'sen' ? '#7a2440' : BLACK, N = 10, cur = hero.id === 'sen' ? 0.15 : 0.1, len = hero.id === 'sen' ? 1.12 : 1, z0 = -0.29, up = [], dn = [];
  for (let i = 0; i <= N; i++) { const s = i / N, z = z0 + (len + 0.05) * s, m = cur * s * s; up.push([z, m + 0.048 - 0.006 * s]); dn.push([z, m - 0.048 + 0.006 * s]); } const at = (s) => [z0 + (len + 0.05) * s, cur * s * s];
  f.plate(up.concat(dn.reverse()), 0.042, w); f.box(0.054, 0.108, 0.05, 0, 0, z0 + 0.02, GOLD); { const [z, y] = at(0.97); f.box(0.054, 0.1, 0.06, 0, y, z, GOLD); } { const [z, y] = at(0.24); f.box(0.058, 0.11, 0.06, 0, y, z, C(hi), { ink: 0.005 }); }
  return f.make(C(fxc)); }
