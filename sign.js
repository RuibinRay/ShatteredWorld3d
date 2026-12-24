// sign.js: what each hero carries of their element while they stand (Ray, 2026-12-24: "overall improvement on character
// appearance design"). In the roster art almost nobody is drawn without it: a flame over Pyra's palm, a black hole over Vega's,
// an ice bird at Isolde's hand, cards round Zara. In the game a hero at rest was only their clothes.
// Small, and gone in the frame they act or are struck: nothing here may stand in front of a blow or a skill. It hits nothing.
//   palm:  a thing that floats over a hand      { s: shape, k: size in metres, c: colours, y: how far above, hang: under it, turn, at }
//   orbit: things that go round them            { s, n, k, r, h, w: turns a second, c, at: a bone, way: they face where they go }
//   on:    things that burn or grow on a bone   [[bone, shape, size, colours, up], ...]
//   coil:  a ribbon of water, sand or ink       { m: energy material, c, r, h, w }
//   motes: what falls or rises from them        [[from where, kind, how many a second, colour], ...]
//   loops: rings of lightning round a hand      { at: [bones], c, r, n }          rings: circles in the air { at, c, every, k }
import * as THREE from 'three';
import { make } from './shapes.js';
import { mat, mesh } from './energy.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = () => Math.random() * 2 - 1, UP = V(0, 1, 0);
const ICE = ['#bfe6ff', '#ffffff', '#5a9fd8'], GOLD = ['#ffc23a', '#fff0b0', '#e07a10'], FIRE = ['#ff8a2a', '#ffe08a', '#d8300c'], VIOLET = ['#a85cff', '#e6c8ff', '#4a1c9a'], RED = ['#ff3a4a', '#ffb0a8', '#8a0c1c'], SAND = ['#e2bf7c', '#fff0c8', '#a87434'], PINK = ['#ff5cc0', '#ffd0f0', '#a81c7c'], SEA = ['#46c8d8', '#d8fbff', '#147a94'], BONE = ['#efe6d2', '#ffffff', '#a8987c'], STONE = ['#a89a86', '#e0d6c4', '#5e5446'], WHITE = ['#ffffff', '#ffffff', '#c8d0e0'];
export const SIGNS = {
  kael: { loops: { at: ['hand_l', 'hand_r'], c: '#ffcf30', r: 0.17, n: 2 } },
  nyra: { motes: [['blade', 'snow', 9, '#e2f4ff']] },
  fenn: { loops: { at: ['hand_l', 'hand_r'], c: '#b45cff', r: 0.17, n: 1 }, motes: [['back', 'smoke', 6, '#6a3cc8']] },
  isolde: { palm: { s: 'bird', k: 0.42, c: ICE, y: 0.5, side: 0.12 }, motes: [['palm', 'snow', 6, '#e2f4ff']] },
  brakk: { orbit: { s: 'boulder', n: 5, k: 0.2, r: 0.86, h: 1.1, w: 0.09, c: STONE } },
  pyra: { palm: { s: 'flame', k: 0.34, c: FIRE, y: 0.04 }, motes: [['palm', 'ember', 7, '#ff9a30']] },
  gale: { orbit: { s: 'leaf', n: 6, k: 0.13, r: 0.72, h: 1.05, w: 0.3, c: ['#d8f4e0', '#ffffff', '#6ac0a0'], way: 1 }, rings: { at: 'hand_l', c: '#c8fff0', every: 1.1, k: 0.24 } },
  ashka: { motes: [['hand_l', 'ember', 8, '#ff7a1e'], ['hand_r', 'ember', 8, '#ff7a1e']] },
  dyna: { palm: { s: 'bomb', k: 0.24, c: ['#2c2a30', '#ffb040', '#141218'], y: 0.2 }, motes: [['palm', 'spark', 9, '#ffd060']] },
  vesper: { motes: [['feet', 'smoke', 16, '#120d18'], ['back', 'smoke', 6, '#120d18']] },
  orin: { orbit: { s: 'door', n: 3, k: 0.24, r: 0.62, h: 1.2, w: 0.12, c: ['#ff3ad0', '#ffc8f4', '#7a0c8a'], face: 1 } },
  mira: { orbit: { s: 'mirror', n: 3, k: 0.2, r: 0.66, h: 1.2, w: 0.1, c: ['#cfd8ee', '#ffffff', '#6a7494'], face: 1 } },
  noct: { motes: [['feet', 'smoke', 10, '#0e3a38'], ['blade', 'smoke', 4, '#1c6a60']] },
  aldric: { motes: [['blade', 'glint', 4, '#fff0b0'], ['feet', 'dust', 2, '#c8b48a']] },
  sen: { fall: { s: 'petal', n: 9, k: 0.075, c: ['#ff7ab8', '#ffe0f0', '#c03878'] } },
  vega: { palm: { s: 'blackhole', k: 0.42, c: VIOLET, y: 0.3 } },
  tessa: { palm: { s: 'clock', k: 0.2, c: ['#e8b45a', '#fff4d8', '#7a4a1c'], y: -0.24, hang: '#d8a040' }, orbit: { s: 'gear', n: 3, k: 0.15, r: 0.66, h: 1.32, w: 0.08, c: ['#d89a4a', '#ffe0a8', '#7a4a1c'], face: 1 } },
  jax: { motes: [['blade', 'smoke', 6, '#d8d2cc', 0.5]] },
  ferra: { orbit: { s: 'needle', n: 8, k: 0.2, r: 0.22, h: 0, w: 0.45, c: ['#dfe6f4', '#ffffff', '#7a88a8'], at: 'hand_l', way: 1 } },
  kiri: { palm: { s: 'bird', k: 0.36, c: ['#fffaf0', '#ffffff', '#e03a4a'], y: 0.34 }, orbit: { s: 'paper', n: 5, k: 0.12, r: 0.72, h: 1.15, w: 0.16, c: ['#fffaf0', '#ffffff', '#e8dcc8'], way: 1 } },
  tarn: { motes: [['feet', 'wind', 9, '#9cc4ff']] },
  maren: { coil: { m: 'water', c: SEA, r: 0.56, h: 1.0, w: 0.34 }, motes: [['around', 'drip', 4, '#8ae4ee']] },
  yara: { motes: [['hand_l', 'glint', 7, '#ffe24a']] },
  brann: { motes: [['mouth', 'smoke', 4, '#cfcac4', 0.55]] },
  rook: { motes: [['feet', 'smoke', 11, '#2a8a94']] },
  sable: { loops: { at: ['hand_l', 'hand_r'], c: '#b45cff', r: 0.16, n: 1 }, motes: [['back', 'smoke', 4, '#4a2a86']] },
  dune: { coil: { m: 'strand', c: SAND, r: 0.72, h: 0.9, w: 0.4 }, motes: [['around', 'sand', 16, '#e2bf7c']] },
  moro: { motes: [['back', 'smoke', 11, '#2c3a6a']] },
  pell: { palm: { s: 'puppet', k: 0.4, c: ['#e8489a', '#ffd0ea', '#7a1450'], y: -0.6, hang: '#f4e8f0' } },
  hollis: { orbit: { s: 'boulder', n: 6, k: 0.13, r: 0.9, h: 1.05, w: 0.07, c: ['#b8c8a0', '#eef6d8', '#5c7050'] }, motes: [['around', 'glint', 5, '#d0ffb0']] },
  kestra: { on: [['blade', 'flame', 0.3, FIRE, 0.02]], motes: [['blade', 'ember', 9, '#ff8a2a']] },
  ivo: { on: [['hand_l', 'flame', 0.24, GOLD, 0], ['hand_r', 'flame', 0.24, GOLD, 0], ['upperarm_l', 'flame', 0.28, GOLD, 0.06], ['upperarm_r', 'flame', 0.28, GOLD, 0.06]] },
  nami: { motes: [['blade', 'drip', 20, '#4ab0ff']] },
  lin: { rings: { at: 'hand_l', c: '#c4fbf4', every: 0.55, k: 0.42 } },
  corvin: { orbit: { s: 'bird', n: 3, k: 0.42, r: 0.95, h: 1.62, w: 0.2, c: ['#5a2c8a', '#b070f0', '#1a0c2c'], way: 1 }, fall: { s: 'feather', n: 4, k: 0.13, c: ['#4a2478', '#9a60d8', '#1a0c2c'] } },
  thorne: { orbit: { s: 'rib', n: 5, k: 0.3, r: 0.74, h: 1.05, w: 0.12, c: BONE } },
  ume: { palm: { s: 'posy', k: 0.24, c: VIOLET, y: 0.1, face: 1, tip: 0.95 }, motes: [['feet', 'smoke', 7, '#a4e05a'], ['around', 'glint', 4, '#d8ff90']] },
  tarek: { motes: [['blade', 'glint', 4, '#ffe9b0'], ['feet', 'dust', 3, '#b89a70']] },
  isa: { coil: { m: 'strand', c: RED, r: 0.66, h: 1.0, w: 0.3 }, orbit: { s: 'glyph', n: 4, k: 0.24, r: 0.82, h: 1.5, w: 0.07, c: RED, face: 1 } },
  garo: { orbit: { s: 'shuriken', n: 2, k: 0.36, r: 0.86, h: 1.25, w: 0.16, c: ['#dfe4ea', '#ffffff', '#6a727e'], face: 1 } },
  mika: { orbit: { s: 'moon', n: 2, k: 0.22, r: 0.7, h: 1.5, w: 0.13, c: ['#f4f0ff', '#ffffff', '#a8a0e0'], face: 1 } },
  oda: { palm: { s: 'bell', k: 0.26, c: GOLD, y: -0.2, hang: '#8a5a2c' }, rings: { at: 'palm', c: '#ffe0a0', every: 1.0, k: 0.45 } },
  convergence: { orbit: { s: 'orb', n: 6, k: 0.11, r: 0.72, h: 1.25, w: 0.24, each: [FIRE, GOLD, ['#5ae07a', '#d8ffd8', '#148a3c'], SEA, VIOLET, PINK] } },
  vex: { motes: [['hand_r', 'ember', 12, '#ff3a24'], ['hand_l', 'snow', 10, '#e2f4ff']] },
  zara: { orbit: { s: 'card', n: 5, k: 0.2, r: 0.68, h: 1.25, w: 0.18, c: ['#fff8ec', '#ffffff', '#d8303c'], face: 1 } },
  coda: { coil: { m: 'strand', c: PINK, r: 0.7, h: 1.05, w: 0.36 } },
  vesna: { motes: [['blade', 'drip', 15, '#ff2438']] },
  apis: { orbit: { s: 'bee', n: 6, k: 0.13, r: 0.27, h: 0.1, w: 0.5, c: GOLD, at: 'hand_l', way: 1 } },
  hex: { palm: { s: 'skull', k: 0.2, c: ['#4af0c0', '#e0fff4', '#0c6a54'], y: 0.22 }, motes: [['feet', 'smoke', 8, '#14705c'], ['palm', 'smoke', 4, '#2ad0a0']] },
  lux: { orbit: { s: 'diamond', n: 6, k: 0.17, r: 0.72, h: 1.3, w: 0.2, each: ['#ff4a4a', '#ff9a30', '#ffe03a', '#4ae06a', '#4ab0ff', '#b060ff'].map((c) => [c, '#ffffff', c]) } },
  fumi: { motes: [['pipes', 'smoke', 15, '#eef2f6', 1.2]] },
  slick: { motes: [['hand_l', 'drip', 5, '#a4ec4a'], ['hand_r', 'drip', 5, '#a4ec4a'], ['feet', 'glint', 3, '#d8ff90']] },
  kova: { motes: [['shoulders', 'ember', 9, '#ff7a24']], fall: { s: 'feather', n: 3, k: 0.12, c: ['#fff0dc', '#ffffff', '#d86a2c'] } },
  hart: { on: [['upperarm_l', 'flame', 0.26, ['#7ae08a', '#e8ffe0', '#1c8a4a'], 0.05], ['upperarm_r', 'flame', 0.26, ['#7ae08a', '#e8ffe0', '#1c8a4a'], 0.05]] },
  elixa: { orbit: { s: 'flask', n: 3, k: 0.2, r: 0.62, h: 1.3, w: 0.13, each: [RED, ['#4a7aff', '#d8e4ff', '#142c9a'], ['#4ae07a', '#e0ffe8', '#148a3c']], puff: 1 } },
  tor: { motes: [['shield', 'glint', 7, '#b4dcff']] },
  opal: { palm: { s: 'crystal', k: 0.24, c: PINK, y: 0.2 }, motes: [['palm', 'glint', 5, '#ffd0f0']] },
  taro: { motes: [['feet', 'dust', 5, '#d8c090']] },
  rue: { palm: { s: 'mask', k: 0.2, c: WHITE, y: 0.17 }, motes: [['back', 'smoke', 7, '#c8202c']] },
  mako: { motes: [['pack', 'ember', 14, '#ff9a3a'], ['pack', 'smoke', 5, '#e8d8c8', 0.6]] },
  sora: { palm: { s: 'kite', k: 0.62, c: ['#5aa8ff', '#f0f8ff', '#1c4ab0'], y: 1.05, hang: '#e8f0ff', turn: 0.12, side: 0.35 }, motes: [['feet', 'wind', 6, '#a8ccff']] },
  ryo: { palm: { s: 'taiji', k: 0.24, c: WHITE, y: 0.2, face: 1 }, rings: { at: 'palm', c: '#ffffff', every: 1.2, k: 0.34 } },
  itsuki: { palm: { s: 'orb', k: 0.17, c: RED, y: 0.16 }, motes: [['palm', 'smoke', 6, '#1c0c10', 0.7], ['palm', 'ember', 6, '#ff4a2a'], ['feet', 'smoke', 6, '#1c1014']] },
  itsuki2: { palm: { s: 'orb', k: 0.22, c: ['#ff2a4a', '#ffffff', '#5a0c2c'], y: 0.18 }, motes: [['back', 'smoke', 10, '#2c0c18'], ['palm', 'ember', 9, '#ff4a4a'], ['feet', 'smoke', 8, '#1c1014']] },
};

const kept = {}, once = (k, f) => (kept[k] ||= f());
const toon = (c) => new THREE.MeshToonMaterial({ color: c });
// three things the shapes do not have: a mask, a bunch of flowers, a stroke of the brush (a stroke, not a real character)
const OWN = {
  mask: () => { const g = new THREE.Group(), face = new THREE.Mesh(once('mask', () => new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI, 0.25, 2.5)), Object.assign(toon('#fbf6ec'), { side: THREE.DoubleSide })), dark = toon('#1c1418'), eye = once('eye', () => new THREE.SphereGeometry(0.085, 8, 6)), a = new THREE.InstancedMesh(eye, dark, 2), smile = new THREE.Mesh(once('smile', () => new THREE.TorusGeometry(0.2, 0.026, 5, 14, 2.3)), toon('#c8202c'));
    face.scale.set(0.8, 1, 0.5); a.setMatrixAt(0, new THREE.Matrix4().makeScale(1.3, 0.62, 0.4).setPosition(-0.16, 0.1, 0.235)); a.setMatrixAt(1, new THREE.Matrix4().makeScale(1.3, 0.62, 0.4).setPosition(0.16, 0.1, 0.235)); smile.position.set(0, -0.06, 0.2); smile.rotation.z = Math.PI + 0.42; g.add(face, a, smile); return g; },
  posy: (c) => { const g = new THREE.Group(), P = new THREE.InstancedMesh(once('floret', () => new THREE.SphereGeometry(0.15, 8, 6)), toon(c[0]), 20), E = new THREE.InstancedMesh(once('floret', () => 0), toon('#ffe07a'), 4), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let i = 0;
    [[0, 0.16, 0], [-0.3, 0, 0.12], [0.3, 0.02, 0.1], [0.02, 0, -0.3]].forEach((f, k) => { E.setMatrixAt(k, m.compose(V(f[0], f[1] + 0.05, f[2]), q, V(0.5, 0.4, 0.5))); for (let p = 0; p < 5; p++) { const a = p * 1.2566 + k; P.setMatrixAt(i++, m.compose(V(f[0] + Math.cos(a) * 0.15, f[1], f[2] + Math.sin(a) * 0.15), q, V(1, 0.4, 1))); } }); g.add(P, E); return g; },
  glyph: (c) => { const g = new THREE.Group(), M = toon(c[0]); M.side = THREE.DoubleSide; const S = new THREE.InstancedMesh(once('stroke', () => { const s = new THREE.Shape(); s.moveTo(-0.42, 0.02); s.quadraticCurveTo(-0.1, 0.12, 0.42, 0.05); s.quadraticCurveTo(0.1, -0.02, -0.42, 0.02); return new THREE.ShapeGeometry(s, 5); }), M, 4), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    [[0, 0.3, 0.1, 0.9], [0, 0.02, 0.06, 1.15], [-0.06, -0.1, 1.45, 1.05], [0.16, -0.24, -0.75, 0.75]].forEach(([x, y, r, k], i) => S.setMatrixAt(i, m.compose(V(x, y, 0), q.setFromEuler(e.set(0, 0, r)), V(k, k * 1.5, 1)))); g.add(S); return g; },
};
// a ribbon that winds round somebody once and a half, wider in the middle, with its ends thin
const coilGeo = () => once('coil', () => { const N = 72, P = [], U = [], I = []; for (let i = 0; i <= N; i++) { const u = i / N, a = u * Math.PI * 3.1, r = 0.86 + 0.24 * Math.sin(u * 3.3), y = -0.34 + 0.7 * u, w = 0.085 * Math.sin(Math.PI * u) ** 0.6; for (const s of [-1, 1]) { P.push(Math.cos(a) * r, y + s * w, Math.sin(a) * r); U.push(u * 3, (s + 1) / 2); } } for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; });

// a ring of lightning: a closed jagged tube with its own dark edge (an outer tube turned inside out), thrown anew many times a second
const LN = 15;
function loop(c) {
  const P = new Float32Array(LN * 6 * 3), C = new Float32Array(LN * 6 * 3), I = [], q = new THREE.Color(c), g = new THREE.BufferGeometry();
  for (let i = 0; i < LN * 3; i++) { q.toArray(C, i * 3); C.set([0.05, 0.03, 0.04], (LN * 3 + i) * 3); }
  for (let i = 0; i < LN; i++) { const j = (i + 1) % LN; for (let k = 0; k < 3; k++) { const l = (k + 1) % 3, a = i * 3 + k, b = j * 3 + k, d = i * 3 + l, e = j * 3 + l, o = LN * 3; I.push(a, d, b, d, e, b, a + o, b + o, d + o, d + o, b + o, e + o); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, once('loopm', () => new THREE.MeshBasicMaterial({ vertexColors: true })));
  m.userData.roll = (r) => { const w = Math.random() * 9; for (let i = 0; i < LN; i++) { const a = i / LN * 6.2832, x = Math.cos(a), z = Math.sin(a), rr = r * (0.82 + 0.5 * Math.random()), y = r * 0.42 * R() + 0.03 * Math.sin(a * 2 + w); for (let o = 0; o < 2; o++) { const t = o ? 0.019 : 0.0095; for (let k = 0; k < 3; k++) { const b = k * 2.0944, n = (o * LN * 3 + i * 3 + k) * 3; P[n] = x * (rr + Math.cos(b) * t); P[n + 1] = y + Math.sin(b) * t; P[n + 2] = z * (rr + Math.cos(b) * t); } } } g.attributes.position.needsUpdate = true; };
  return m;
}

export class Sign {
  constructor(hero, fig, fx) {
    Object.assign(this, { hero, fig, fx, d: SIGNS[hero.id] || {}, k: 0, hand: 0, t: Math.random() * 6, due: {}, o: new THREE.Group(), all: [], drops: [], c: null, p: null }); const d = this.d, o = this.o;
    o.name = 'sign'; o.matrixAutoUpdate = false; fig.root.add(o);
    const thing = (s, c, k) => { const m = new THREE.Group(), col = Object.assign([...(c || hero.fx)], { hero }), x = OWN[s] ? OWN[s](col) : make(s, col, true); m.add(x); m.userData.k = k; o.add(m); return m; };
    if (d.palm) { this.palm = thing(d.palm.s, d.palm.c, d.palm.k); if (d.palm.hang) { this.cord = new THREE.Mesh(once('cord', () => new THREE.CylinderGeometry(0.004, 0.004, 1, 5)), new THREE.MeshBasicMaterial({ color: d.palm.hang })); o.add(this.cord); } }
    if (d.orbit) for (let i = 0; i < d.orbit.n; i++) this.all.push(thing(d.orbit.s, d.orbit.each ? d.orbit.each[i % d.orbit.each.length] : d.orbit.c, d.orbit.k));
    if (d.fall) for (let i = 0; i < d.fall.n; i++) { const m = thing(d.fall.s, d.fall.c, d.fall.k); m.userData.a = i / d.fall.n; m.userData.at = V(R(), 0, R()); this.drops.push(m); }
    this.on = (d.on || []).map(([b, s, k, c, up]) => { const m = thing(s, c, k); m.userData.on = b; m.userData.up = up; return m; });
    this.loops = []; if (d.loops) for (const at of d.loops.at) for (let i = 0; i < d.loops.n; i++) { const m = loop(d.loops.c); m.userData.roll(d.loops.r); m.userData.at = at; m.userData.due = 0; m.userData.e = [R(), R(), R()]; this.loops.push(m); o.add(m); }
    if (d.coil) { this.coil = mesh(coilGeo(), mat(d.coil.m, d.coil.c, { side: THREE.DoubleSide }), 3); o.add(this.coil); }
    o.traverse((m) => { if (m.geometry) m.geometry.userData.shared = true; m.castShadow = false; m.frustumCulled = false; });
  }
  // where something comes from
  from(at) {
    const b = this.fig.b, W = (n, x = 0, y = 0, z = 0) => b[n].localToWorld(V(x, y, z)), root = this.fig.root;
    if (at === 'palm') return this.p ? this.p.clone() : W('hand_l'); if (b[at]) return W(at, 0, -0.06, 0);
    if (at === 'blade') { const w = (this.fig.weapons || [])[0]; if (w && w.userData.tip) { w.updateWorldMatrix(true, false); return w.localToWorld(w.userData.base.clone().lerp(w.userData.tip, this.hero.id === 'jax' || this.asTip ? 1 : 0.25 + Math.random() * 0.75)); } return W('hand_r'); }
    if (at === 'shield') return W('forearm_l', 0.1 * R(), -0.1 + 0.25 * R(), 0.1); if (at === 'mouth') return W('head', 0, 0.02, 0.14);
    if (at === 'pipes') return W('chest', Math.random() < 0.5 ? -0.13 : 0.13, 0.34, -0.17); if (at === 'pack') return W('chest', Math.random() < 0.5 ? -0.1 : 0.1, -0.16, -0.24);
    if (at === 'back') return W('chest', 0.16 * R(), 0.05 + 0.22 * Math.random(), -0.16); if (at === 'shoulders') return W(Math.random() < 0.5 ? 'upperarm_l' : 'upperarm_r', 0, 0.06, 0);
    const a = Math.random() * 6.283, r = at === 'feet' ? 0.3 : 0.5 + 0.3 * Math.random(); return V(root.position.x + Math.cos(a) * r, root.position.y + (at === 'feet' ? 0.06 : 0.35 + Math.random() * 1.2), root.position.z + Math.sin(a) * r);
  }
  mote(at, kind, c, size = 1) {
    const fx = this.fx, p = this.from(at), q = once('c' + c, () => new THREE.Color(c).toArray());
    if (kind === 'ember') fx.flakes.emit(p, V(0.35 * R(), 0.9 + 0.7 * Math.random(), 0.35 * R()), 0.55 + 0.3 * Math.random(), [0.09, 0.02], [...q, 1], [q[0] * 0.7, q[1] * 0.35, q[2] * 0.3, 1], 0.5);
    else if (kind === 'spark') fx.sparks.emit(p.add(V(0, 0.1, 0)), V(0.9 * R(), 1.2 + Math.random(), 0.9 * R()), 0.3, [0.1, 0.03], [...q, 1], [...q, 0], 0.3);
    else if (kind === 'snow') fx.flakes.emit(p.add(V(0.06 * R(), 0.06 * R(), 0.06 * R())), V(0.18 * R(), 0.35, 0.18 * R()), 0.9, [0.08, 0.03], [...q, 1], [...q, 1], 1.4);
    else if (kind === 'drip') fx.flakes.emit(p, V(0, -0.5, 0), 0.55, [0.09, 0.05], [...q, 1], [...q, 1], 0);
    else if (kind === 'glint') fx.glow.emit(p.add(V(0.05 * R(), 0.05 * R(), 0.05 * R())), V(0, 0.25, 0), 0.4, [0.2, 0.03], [...q, 0.9], [...q, 0], 0);
    else if (kind === 'sand') { const o = p.clone().sub(this.fig.root.position), v = V(-o.z, 0.25, o.x).multiplyScalar(2.6); v.y = 0.35; fx.flakes.emit(p, v, 0.6, [0.07, 0.03], [...q, 1], [...q, 1], 0.6); }
    else if (kind === 'wind') { const f = V(Math.sin(this.fig.root.rotation.y), 0, Math.cos(this.fig.root.rotation.y)); fx.flakes.emit(p.addScaledVector(f, 0.2), f.multiplyScalar(-2.4).setY(1.1), 0.32, [0.08, 0.02], [...q, 1], [...q, 1], 0.5); }
    else fx.smoke.emit(p, V(0.22 * R(), kind === 'dust' ? 0.2 : 0.35 + 0.3 * Math.random(), 0.22 * R()), kind === 'dust' ? 0.7 : 1.0 + 0.5 * Math.random(), [0.16 * size + 0.02, 0.5 * size + 0.06], [...q, kind === 'dust' ? 0.35 : 0.85], [...q, 0], 0.6);
  }
  // busy: acting, struck or down. moving: metres a second. eye: the camera's place
  update(dt, busy, moving = 0, eye = null) {
    const { fig, o, d, fx } = this; if (!fig.b || !fig.b.hand_l || !(dt > 0)) return; this.t += dt; const near = (v, to, r) => v + (to - v) * Math.min(1, dt * r);
    this.k = near(this.k, busy ? 0 : 1, busy ? 30 : 5); this.hand = near(this.hand, busy || moving > 4 ? 0 : 1, busy ? 30 : moving > 4 ? 12 : 5); o.visible = this.k > 0.02; if (!o.visible) return;
    const root = fig.root, t = this.t; root.updateWorldMatrix(true, false); o.matrix.copy(root.matrixWorld).invert(); o.matrixWorldNeedsUpdate = true;
    const chest = V(root.position.x, root.position.y, root.position.z), lag = (v, to, r) => (!v || v.distanceTo(to) > 1.6 ? to.clone() : v.lerp(to, 1 - Math.exp(-dt * r))); this.c = lag(this.c, chest, 9);
    const size = (m, k) => { m.scale.setScalar(Math.max(1e-4, m.userData.k * k)); const x = m.children[0]; if (x && x.userData.tick) x.userData.tick(t, dt); }, look = (m) => { if (eye) m.lookAt(eye); };
    if (this.palm) { const P = d.palm, h = fig.b[P.at || 'hand_l'].localToWorld(V(0, -0.06, 0)), to = h.clone().add(V(0, P.y + 0.02 * Math.sin(t * 2.1), 0)); if (P.side) to.add(V(Math.cos(t * 0.5) * P.side, 0, Math.sin(t * 0.5) * P.side)); this.p = lag(this.p, to, P.hang ? 9 : 16); this.palm.position.copy(this.p); size(this.palm, this.hand);
      if (P.face || P.s === 'mask' || P.s === 'clock' || P.s === 'kite') { look(this.palm); if (P.tip) this.palm.rotateX(P.tip); } else this.palm.rotation.y = P.s === 'bird' || P.s === 'crane' ? root.rotation.y + 0.5 + 0.4 * Math.sin(t * 0.8) : P.s === 'flame' ? 0 : t * (P.turn || 0.7);
      if (this.cord) { const L = h.distanceTo(this.p); this.cord.visible = this.hand > 0.3; this.cord.position.copy(h).lerp(this.p, 0.5); this.cord.quaternion.setFromUnitVectors(UP, h.clone().sub(this.p).normalize()); this.cord.scale.set(1, L, 1); } }
    if (this.all.length) { const O = d.orbit, c = O.at ? fig.b[O.at].getWorldPosition(V()) : this.c, k = O.at ? this.hand : this.k; this.all.forEach((m, i) => { const a = t * O.w * 6.283 + i * 6.283 / O.n, y = O.h + (O.at ? 0.05 : 0.1) * Math.sin(t * 1.3 + i * 2.1); m.position.set(c.x + Math.cos(a) * O.r, c.y + y, c.z + Math.sin(a) * O.r); size(m, k); if (O.way) { m.rotation.set(0, -a, 0.3 * Math.sin(t * 2 + i)); } else if (O.face) { look(m); m.rotateZ(0.25 * Math.sin(t * 0.9 + i * 1.7)); } else m.rotation.set(t * 0.3 + i, t * 0.4 + i * 2, 0); if (O.puff && Math.random() < dt * 3 * k) { const q = new THREE.Color(O.each[i][0]).toArray(); fx.smoke.emit(m.position.clone().add(V(0, 0.12, 0)), V(0.1 * R(), 0.4, 0.1 * R()), 1.1, [0.06, 0.26], [...q, 0.6], [...q, 0], 0.4); } }); }
    for (const m of this.drops) { const u = m.userData; u.a += dt * 0.28; if (u.a >= 1) { u.a -= 1; u.at.set(R(), 0, R()); } m.position.set(this.c.x + u.at.x * 0.75 + 0.16 * Math.sin(t * 1.6 + u.at.z * 5), this.c.y + 1.95 * (1 - u.a), this.c.z + u.at.z * 0.75 + 0.16 * Math.cos(t * 1.3 + u.at.x * 5)); m.rotation.set(t * 1.6 + u.at.x * 6, t * 1.1, t * 0.9 + u.at.z * 6); size(m, this.k * Math.min(1, u.a * 8, (1 - u.a) * 8)); }
    for (const m of this.on) { this.asTip = true; m.position.copy(this.from(m.userData.on)).add(V(0, m.userData.up, 0)); this.asTip = false; size(m, this.k); }
    if (this.coil) { const C = d.coil; this.coil.position.copy(this.c).add(V(0, C.h, 0)); this.coil.rotation.y = -t * C.w * 6.283; this.coil.scale.set(C.r, 1, C.r).multiplyScalar(Math.max(1e-3, this.k)); }
    for (const m of this.loops) { const u = m.userData; u.due -= dt; if (u.due <= 0) { u.due = 0.05 + 0.05 * Math.random(); u.roll(d.loops.r); m.rotation.set(u.e[0] * 1.2 + 0.5 * R(), u.e[1] * 6, 0.5 * u.e[2] + 0.4 * R()); m.visible = Math.random() < 0.9; } m.position.copy(fig.b[u.at].localToWorld(V(0, -0.09, 0))); m.scale.setScalar(Math.max(1e-3, this.k)); }
    if (busy) return;
    for (const [at, kind, rate, c, sz] of d.motes || []) if (Math.random() < dt * rate * (at === 'palm' ? this.hand : 1)) this.mote(at, kind, c, sz);
    const every = (id, sec, fn) => { this.due[id] = (this.due[id] ?? sec * Math.random()) - dt; if (this.due[id] <= 0) { this.due[id] = sec * (0.7 + 0.6 * Math.random()); fn(); } };
    if (d.rings) every('ring', d.rings.every, () => { const p = this.from(d.rings.at); fx.ring(p, 0.04, d.rings.k, 0.7, d.rings.c, eye ? eye.clone().sub(p).normalize() : UP, 0.018); });
  }
}
