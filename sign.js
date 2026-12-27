// sign.js: what each hero carries of their element while they stand (Ray, 2026-12-24: "overall improvement on character
// appearance design"). In the roster art almost nobody is drawn without it: a flame over Pyra's palm, a black hole over Vega's,
// an ice bird at Isolde's hand, cards round Zara. In the game a hero at rest was only their clothes.
// Small, and gone in the frame they act or are struck: nothing here may stand in front of a blow or a skill. It hits nothing.
//   palm:  a thing that floats over a hand       { s: shape, k: size in metres, c: colours, y: how far above, hang: under it, turn, at, out: how far to the side }
//   fan:   things that stand spread out behind   { s, n, k, c or each, face: turned to the eye, tilt: how far they lean out, up: a long thing points outward, yaw, fly, r: how far out, y, h: middle and reach in height (close in, flames make an aura) }
//   halo:  one thing behind the head             { s, k, c, y }             foot: things that stand on the floor behind { s, n, k, c, r }
//   orbit: living things that go round them      { s, n, k, r, h, w: turns a second, c, at: a bone, way: they face where they go }
//   on:    things that burn or grow on a bone    [[bone, shape, size, colours, up], ...]
//   coil:  a ribbon of water, sand or ink        { m: energy material, c, r, h, w }          aura: one drawn fire behind the body { c, w: half its width, h, n: tongues, b: 1 solid, less and only its burning outline }          pool: what lies round their feet { c, r }
//   motes: what falls or rises from them         [[from where, kind, how many a second, colour, size], ...]; smoke and breath are drawn clouds: '!' before the colour is black with that edge, 'steam' is white
//   loops: lightning that leaps off a hand       { at: [bones], c, r, n: how many forks a hand }          rings: circles in the air { at, c, every, k }
// Whatever stands behind is behind for the eye that looks: it frames them from the front and from the back and never crosses the chest.
import * as THREE from 'three';
import { make } from './shapes.js';
import { mat, mesh, cloud, blaze, GEO } from './energy.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = () => Math.random() * 2 - 1, UP = V(0, 1, 0), FORE = V(0, 0, 1), AFT = V(0, 0, -1);
const ICE = ['#bfe6ff', '#ffffff', '#5a9fd8'], GOLD = ['#ffc23a', '#fff0b0', '#e07a10'], FIRE = ['#ff8a2a', '#ffe08a', '#d8300c'], VIOLET = ['#a85cff', '#e6c8ff', '#4a1c9a'], RED = ['#ff3a4a', '#ffb0a8', '#8a0c1c'], SAND = ['#e2bf7c', '#fff0c8', '#a87434'], PINK = ['#ff5cc0', '#ffd0f0', '#a81c7c'], SEA = ['#46c8d8', '#d8fbff', '#147a94'], BONE = ['#efe6d2', '#ffffff', '#a8987c'], STONE = ['#a89a86', '#e0d6c4', '#5e5446'], WHITE = ['#ffffff', '#ffffff', '#c8d0e0'];
const DARK = (c, h = 0.85, w = 0.95) => ({ c: Object.assign([c, '#ffffff', '#000000'], { dark: true }), w, h, n: 9, b: 1 });      // shadow: black flames with a lit edge, licking up round the feet
export const SIGNS = {
  kael: { loops: { at: ['hand_l', 'hand_r'], c: '#ffbe18', r: 0.26, n: 4 }, motes: [['hand_l', 'glint', 7, '#ffd860', 1.7], ['hand_r', 'glint', 7, '#ffd860', 1.7]] },
  nyra: { fan: { s: 'shard', n: 8, k: 0.36, c: ICE, face: 1, tilt: 1 }, motes: [['blade', 'snow', 9, '#e2f4ff']] },
  fenn: { loops: { at: ['hand_l', 'hand_r'], c: '#a03cff', r: 0.25, n: 3 }, motes: [['hand_l', 'glint', 6, '#a45cff', 1.7], ['hand_r', 'glint', 6, '#a45cff', 1.7]] },
  isolde: { palm: { s: 'bird', k: 0.42, c: ICE, y: 0.46, side: 0.06, out: 0.2 }, motes: [['palm', 'snow', 6, '#e2f4ff']] },
  brakk: { fan: { s: 'boulder', n: 4, k: 0.24, c: STONE } },
  pyra: { palm: { s: 'flame', k: 0.46, c: FIRE, y: 0.06 }, on: [['forearm_r', 'flame', 0.32, FIRE, 0]], motes: [['palm', 'ember', 9, '#ff9a30'], ['back', 'ember', 8, '#ff9a30']] },
  gale: { orbit: { s: 'leaf', n: 8, k: 0.18, r: 0.86, h: 0.95, w: 0.3, c: ['#d8f4e0', '#ffffff', '#6ac0a0'], way: 1 }, rings: { at: 'hand_l', c: '#c8fff0', every: 0.9, k: 0.32 } },
  ashka: { on: [['upperarm_l', 'flame', 0.32, FIRE, 0.1], ['upperarm_r', 'flame', 0.32, FIRE, 0.1]], motes: [['hand_l', 'drip', 7, '#ff7a1e'], ['hand_r', 'drip', 7, '#ff7a1e'], ['back', 'ember', 12, '#ff8a2a']] },
  dyna: { palm: { s: 'bomb', k: 0.28, c: ['#2c2a30', '#ffb040', '#141218'], y: 0.14 }, motes: [['palm', 'spark', 9, '#ffd060']] },
  vesper: { aura: DARK('#ff2a48'), motes: [['feet', 'ember', 7, '#ff2a48']] },
  orin: { fan: { s: 'door', n: 4, k: 0.32, c: ['#ff3ad0', '#ffc8f4', '#7a0c8a'], face: 1, tilt: 0.2 } },
  mira: { fan: { s: 'mirror', n: 5, k: 0.3, c: ['#cfd8ee', '#ffffff', '#6a7494'], face: 1, tilt: 0.4 } },
  noct: { aura: DARK('#2ee0c0'), motes: [['blade', 'glint', 7, '#4affdc', 1.6]] },
  aldric: { motes: [['blade', 'glint', 5, '#fff0b0', 1.4], ['feet', 'dust', 3, '#c8b48a']] },
  sen: { fall: { s: 'petal', n: 11, k: 0.1, c: ['#ff7ab8', '#ffe0f0', '#c03878'] } },
  vega: { palm: { s: 'blackhole', k: 0.42, c: VIOLET, y: 0.3, out: 0.12 } },
  tessa: { palm: { s: 'clock', k: 0.2, c: ['#e8b45a', '#fff4d8', '#7a4a1c'], y: -0.24, hang: '#d8a040' }, fan: { s: 'gear', n: 5, k: 0.24, c: ['#d89a4a', '#ffe0a8', '#7a4a1c'], face: 1, tilt: 0 } },
  jax: { motes: [['blade', 'smoke', 5, 'steam', 0.45]] },
  ferra: { orbit: { s: 'needle', n: 8, k: 0.26, r: 0.3, h: 0, w: 0.45, c: ['#dfe6f4', '#ffffff', '#7a88a8'], at: 'hand_l', way: 1 }, fan: { s: 'gear', n: 4, k: 0.2, c: ['#aab4c8', '#ffffff', '#5a6680'], face: 1, tilt: 0 } },
  kiri: { palm: { s: 'bird', k: 0.38, c: ['#fffaf0', '#ffffff', '#e03a4a'], y: 0.34, out: 0.3 }, fan: { s: 'bird', n: 5, k: 0.36, c: ['#fffaf0', '#ffffff', '#e03a4a'], fly: 1 } },
  tarn: { motes: [['feet', 'wind', 14, '#9cc4ff'], ['back', 'wind', 8, '#9cc4ff']] },
  maren: { coil: { m: 'water', c: SEA, r: 0.56, h: 1.0, w: 0.34 }, motes: [['around', 'drip', 5, '#8ae4ee']] },
  yara: { motes: [['hand_l', 'glint', 9, '#ffe24a', 2]] },
  brann: { motes: [['mouth', 'breath', 13, 'steam', 0.7]] },
  rook: { motes: [['feet', 'smoke', 4, '#4fb4bc', 1.0]] },
  sable: { loops: { at: ['hand_l', 'hand_r'], c: '#a03cff', r: 0.24, n: 3 }, motes: [['hand_l', 'glint', 6, '#a45cff', 1.7], ['hand_r', 'glint', 6, '#a45cff', 1.7]] },
  dune: { coil: { m: 'strand', c: SAND, r: 0.72, h: 0.9, w: 0.4 }, motes: [['around', 'sand', 16, '#e2bf7c'], ['feet', 'smoke', 6, '#d8b272', 1.1]] },
  moro: { aura: DARK('#7e9cff') },
  pell: { palm: { s: 'puppet', k: 0.4, c: ['#e8489a', '#ffd0ea', '#7a1450'], y: -0.6, hang: '#f4e8f0' } },
  hollis: { fan: { s: 'boulder', n: 6, k: 0.2, c: ['#b8c8a0', '#eef6d8', '#5c7050'] }, motes: [['around', 'glint', 5, '#d0ffb0', 1.4]] },
  kestra: { on: [['blade', 'flame', 0.42, FIRE, 0.02]], motes: [['blade', 'ember', 10, '#ff8a2a']] },
  ivo: { on: [['hand_l', 'flame', 0.22, GOLD, 0], ['hand_r', 'flame', 0.22, GOLD, 0]], aura: { c: GOLD, w: 0.95, h: 2.5, n: 11, b: 0.6 }, motes: [['back', 'ember', 9, '#ffc23a']] },
  nami: { orbit: { s: 'shark', n: 1, k: 0.74, r: 0.98, h: 0.5, w: 0.12, c: ['#3a7ac8', '#d8f0ff', '#12305e'], way: 1 }, motes: [['blade', 'drip', 20, '#4ab0ff']] },
  lin: { rings: { at: 'hand_l', c: '#8ef0e4', every: 0.4, k: 0.46, w: 0.034 }, motes: [['hand_l', 'glint', 5, '#4ad8c8', 1.1]] },
  corvin: { fan: { s: 'bird', n: 4, k: 0.34, c: ['#5a2c8a', '#b070f0', '#1a0c2c'], fly: 1 }, fall: { s: 'feather', n: 6, k: 0.17, c: ['#4a2478', '#9a60d8', '#1a0c2c'] } },
  thorne: { fan: { s: 'rib', n: 8, k: 0.44, c: BONE, face: 1, tilt: 1, yaw: 1.5708 } },
  ume: { palm: { s: 'posy', k: 0.28, c: VIOLET, y: 0.1, face: 1, tip: 0.95 }, motes: [['feet', 'smoke', 4.5, '#b4e47a', 1.05], ['around', 'glint', 5, '#d8ff90', 1.5]] },
  tarek: { motes: [['blade', 'glint', 4, '#ffe9b0', 1.4], ['feet', 'dust', 3, '#b89a70']] },
  isa: { coil: { m: 'strand', c: RED, r: 0.66, h: 1.0, w: 0.3 }, fan: { s: 'glyph', n: 5, k: 0.36, c: RED, face: 1, tilt: 0.15 } },
  garo: { fan: { s: 'shuriken', n: 4, k: 0.4, c: ['#dfe4ea', '#ffffff', '#6a727e'], face: 1, yaw: 1.5708 } },
  mika: { fan: { s: 'moon', n: 4, k: 0.3, c: ['#f4f0ff', '#ffffff', '#a8a0e0'], face: 1, tilt: 0.6 } },
  oda: { palm: { s: 'bell', k: 0.28, c: GOLD, y: -0.2, hang: '#8a5a2c' }, rings: { at: 'palm', c: '#ffd070', every: 0.8, k: 0.5, w: 0.03 } },
  convergence: { fan: { s: 'orb', n: 6, k: 0.2, each: [FIRE, GOLD, ['#5ae07a', '#d8ffd8', '#148a3c'], SEA, VIOLET, PINK] } },
  vex: { motes: [['hand_r', 'glint', 10, '#ff3a24', 2.2], ['hand_r', 'ember', 9, '#ff3a24'], ['hand_l', 'glint', 10, '#bfe0ff', 2.2], ['hand_l', 'snow', 9, '#e2f4ff']] },
  zara: { fan: { s: 'card', n: 8, k: 0.38, c: ['#fff8ec', '#ffffff', '#d8303c'], face: 1, tilt: 0.8 } },
  coda: { coil: { m: 'strand', c: PINK, r: 0.7, h: 1.05, w: 0.36 } },
  vesna: { motes: [['blade', 'drip', 16, '#ff2438'], ['feet', 'glint', 3, '#ff2438', 1.4]] },
  apis: { orbit: { s: 'bee', n: 7, k: 0.17, r: 0.34, h: 0.1, w: 0.4, c: GOLD, at: 'hand_l', way: 1 }, motes: [['hand_l', 'glint', 8, '#ffc84a', 1.8]] },
  hex: { palm: { s: 'skull', k: 0.28, c: ['#4af0c0', '#e0fff4', '#0c6a54'], y: 0.24 }, aura: DARK('#3af0c0') },
  lux: { fan: { s: 'shard', n: 6, k: 0.36, face: 1, tilt: 1, own: 1, each: ['#ff4a4a', '#ffe03a', '#4ab0ff', '#ff9a30', '#4ae06a', '#b060ff'].map((c) => [c, '#ffffff', c]) } },
  fumi: { motes: [['pipes', 'smoke', 7, 'steam', 1.7]] },
  slick: { pool: { c: ['#8ed83a', '#e4ffb0', '#3a7a14'], r: 0.78 }, motes: [['hand_l', 'drip', 6, '#a4ec4a'], ['hand_r', 'drip', 6, '#a4ec4a'], ['feet', 'glint', 3, '#d8ff90', 1.4]] },
  kova: { motes: [['shoulders', 'ember', 12, '#ff7a24']], fall: { s: 'feather', n: 5, k: 0.16, c: ['#fff0dc', '#ffffff', '#d86a2c'] } },
  hart: { aura: { c: ['#5ad47a', '#e8ffe0', '#1c8a4a'], w: 0.95, h: 2.5, n: 11, b: 0.6 }, motes: [['back', 'ember', 8, '#8aeea0']] },
  elixa: { fan: { s: 'flask', n: 4, k: 0.26, each: [RED, ['#4a7aff', '#d8e4ff', '#142c9a'], ['#4ae07a', '#e0ffe8', '#148a3c'], VIOLET] } },
  tor: { motes: [['shield', 'glint', 8, '#b4dcff', 1.5]] },
  opal: { palm: { s: 'crystal', k: 0.3, c: PINK, y: 0.2 }, foot: { s: 'crystal', n: 6, k: 0.42, c: ['#ff9ad8', '#ffffff', '#c84a98'], r: 0.62 }, motes: [['palm', 'glint', 6, '#ffd0f0', 1.5]] },
  taro: { motes: [['feet', 'dust', 4, '#dcc8a0', 1.15]] },
  rue: { palm: { s: 'mask', k: 0.24, c: WHITE, y: 0.17, out: 0.12 }, motes: [['back', 'smoke', 6, '#d8303c']] },
  mako: { motes: [['pack', 'ember', 16, '#ff9a3a'], ['pack', 'smoke', 5, 'steam', 0.8]] },
  sora: { palm: { s: 'kite', k: 0.5, c: ['#5aa8ff', '#f0f8ff', '#1c4ab0'], y: 0.74, hang: '#e8f0ff', turn: 0.12, side: 0.06, out: 0.4 }, motes: [['feet', 'wind', 8, '#a8ccff']] },
  ryo: { halo: { s: 'taiji', k: 0.72, c: WHITE, y: 0.06 }, rings: { at: 'hand_l', c: '#ffffff', every: 0.9, k: 0.36, w: 0.026 }, motes: [['hand_l', 'glint', 7, '#d4def2', 1.3]] },
  itsuki: { palm: { s: 'orb', k: 0.24, c: RED, y: 0.18 }, motes: [['palm', 'ember', 9, '#ff4a2a'], ['feet', 'ember', 6, '#ff3a2a']], aura: DARK('#ff3a2a') },
  itsuki2: { palm: { s: 'orb', k: 0.28, c: ['#ff2a4a', '#ffffff', '#5a0c2c'], y: 0.2 }, motes: [['palm', 'ember', 10, '#ff4a4a'], ['feet', 'ember', 7, '#ff2a5a']], aura: DARK('#ff2a5a', 1.1, 1.0) },
};

const kept = {}, once = (k, f) => (kept[k] ||= f());
const toon = (c) => new THREE.MeshToonMaterial({ color: c });
// three things the shapes do not have: a mask, a bunch of flowers, a stroke of the brush (a stroke, not a real character)
const OWN = {
  mask: () => { const g = new THREE.Group(), face = new THREE.Mesh(once('mask', () => new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI, 0.25, 2.5)), Object.assign(toon('#fbf6ec'), { side: THREE.DoubleSide })), dark = toon('#1c1418'), eye = once('eye', () => new THREE.SphereGeometry(0.085, 8, 6)), a = new THREE.InstancedMesh(eye, dark, 2), smile = new THREE.Mesh(once('smile', () => new THREE.TorusGeometry(0.2, 0.026, 5, 14, 2.3)), toon('#c8202c'));
    face.scale.set(0.8, 1, 0.5); a.setMatrixAt(0, new THREE.Matrix4().makeScale(1.3, 0.62, 0.4).setPosition(-0.16, 0.1, 0.235)); a.setMatrixAt(1, new THREE.Matrix4().makeScale(1.3, 0.62, 0.4).setPosition(0.16, 0.1, 0.235)); smile.position.set(0, -0.06, 0.2); smile.rotation.z = Math.PI + 0.42; g.add(face, a, smile); return g; },
  // one clean crystal, six sides and a point at each end, its long axis up: each side a tone of its own, as a cut stone has
  shard: (c) => { const g = new THREE.Group(), G = once('shard', () => { const q = new THREE.CylinderGeometry(0.115, 0.15, 0.62, 6, 1, true), a = new THREE.ConeGeometry(0.115, 0.3, 6, 1, true).translate(0, 0.46, 0), b = new THREE.ConeGeometry(0.15, 0.2, 6, 1, true).rotateX(Math.PI).translate(0, -0.41, 0), P = [], C = []; for (const x of [q, a, b]) { const n = x.toNonIndexed(), p = n.attributes.position; for (let i = 0; i < p.count; i += 3) { const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, mz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, side = Math.floor((Math.atan2(mz, mx) / 6.2832 + 1) * 6 + 0.01) % 6, t = [1.0, 0.62, 0.84, 0.5, 0.92, 0.7][side] * (x === a ? 1.12 : x === b ? 0.8 : 1); for (let k = 0; k < 3; k++) { P.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); C.push(t, t, t); } } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.computeVertexNormals(); return o; });
    const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0]).lerp(new THREE.Color('#ffffff'), 0.22), vertexColors: true })), e = new THREE.Mesh(once('shardink', () => { const q = new THREE.CylinderGeometry(0.115, 0.15, 0.62, 6), a = new THREE.ConeGeometry(0.115, 0.3, 6).translate(0, 0.46, 0), b = new THREE.ConeGeometry(0.15, 0.2, 6).rotateX(Math.PI).translate(0, -0.41, 0), P = []; for (const x of [q, a, b]) { const n = x.toNonIndexed().attributes.position; for (let i = 0; i < n.count; i++) { const r = Math.hypot(n.getX(i), n.getZ(i)) || 1, w = 0.022; P.push(n.getX(i) * (1 + w / r), n.getY(i) * 1.045, n.getZ(i) * (1 + w / r)); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return o; }), once('shardinkm', () => new THREE.MeshBasicMaterial({ color: 0x16202c, side: THREE.BackSide }))); g.add(m, e); g.userData.tick = (t) => { g.rotation.y = t * 0.8; }; return g; },
  posy: (c) => { const g = new THREE.Group(), P = new THREE.InstancedMesh(once('floret', () => new THREE.SphereGeometry(0.15, 8, 6)), toon(c[0]), 20), E = new THREE.InstancedMesh(once('floret', () => 0), toon('#ffe07a'), 4), m = new THREE.Matrix4(), q = new THREE.Quaternion(); let i = 0;
    [[0, 0.16, 0], [-0.3, 0, 0.12], [0.3, 0.02, 0.1], [0.02, 0, -0.3]].forEach((f, k) => { E.setMatrixAt(k, m.compose(V(f[0], f[1] + 0.05, f[2]), q, V(0.5, 0.4, 0.5))); for (let p = 0; p < 5; p++) { const a = p * 1.2566 + k; P.setMatrixAt(i++, m.compose(V(f[0] + Math.cos(a) * 0.15, f[1], f[2] + Math.sin(a) * 0.15), q, V(1, 0.4, 1))); } }); g.add(P, E); return g; },
  glyph: (c) => { const g = new THREE.Group(), M = toon(c[0]); M.side = THREE.DoubleSide; const S = new THREE.InstancedMesh(once('stroke', () => { const s = new THREE.Shape(); s.moveTo(-0.42, 0.02); s.quadraticCurveTo(-0.1, 0.12, 0.42, 0.05); s.quadraticCurveTo(0.1, -0.02, -0.42, 0.02); return new THREE.ShapeGeometry(s, 5); }), M, 4), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
    [[0, 0.3, 0.1, 0.9], [0, 0.02, 0.06, 1.15], [-0.06, -0.1, 1.45, 1.05], [0.16, -0.24, -0.75, 0.75]].forEach(([x, y, r, k], i) => S.setMatrixAt(i, m.compose(V(x, y, 0), q.setFromEuler(e.set(0, 0, r)), V(k, k * 1.5, 1)))); g.add(S); return g; },
};
// a ribbon that winds round somebody once and a half, wider in the middle, with its ends thin
const coilGeo = () => once('coil', () => { const N = 72, P = [], U = [], I = []; for (let i = 0; i <= N; i++) { const u = i / N, a = u * Math.PI * 3.1, r = 0.86 + 0.24 * Math.sin(u * 3.3), y = -0.34 + 0.7 * u, w = 0.085 * Math.sin(Math.PI * u) ** 0.6; for (const s of [-1, 1]) { P.push(Math.cos(a) * r, y + s * w, Math.sin(a) * r); U.push(u * 3, (s + 1) / 2); } } for (let i = 0; i < N; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; });

// lightning off a hand: jagged forks that start at the fist and leap away from it, thick at the root and thin at the tip, white inside,
// the hero's colour round that and dark outside, thrown anew many times a second. (A closed ring of one thickness was bent wire.)
// Three tubes one in the other; the outer two are turned inside out, so they show only round what lies in front of them.
const LP = 7, BOLT = [0.007, 0.0155, 0.0215], SNEAR = { value: 0.45 };
function loop(c, n) {
  const N = n * LP * 3, P = new Float32Array(N * 9), C = new Float32Array(N * 9), I = [], q = new THREE.Color(c), g = new THREE.BufferGeometry(), a = V(), S = V(), T = V(), O = V(), B = V(), pts = Array.from({ length: LP }, () => V());
  [q.clone().lerp(new THREE.Color('#ffffff'), 0.85), q, q.clone().multiplyScalar(0.1)].forEach((x, o) => { for (let i = 0; i < N; i++) x.toArray(C, (o * N + i) * 3); });
  for (let o = 0; o < 3; o++) for (let j = 0; j < n; j++) for (let i = 0; i < LP - 1; i++) for (let k = 0; k < 3; k++) { const l = (k + 1) % 3, s = o * N + (j * LP + i) * 3, e = s + k, f = s + 3 + k, h = s + l, m = s + 3 + l; if (o) I.push(e, f, h, h, f, m); else I.push(e, h, f, h, m, f); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, once('loopm', () => new THREE.MeshBasicMaterial({ vertexColors: true })));
  // r: how far they leap; to: the way to the eye (the zigzag lies across it, so its corners show); turn: where round the hand the first one starts
  // shy: the way to the hero's own face when the hand is held near it; a fork that would leap across the eyes goes the other way
  m.userData.roll = (r, to = FORE, shy = null) => {
    const U = V().crossVectors(Math.abs(to.y) > 0.9 ? FORE : UP, to).normalize(), W = V().crossVectors(to, U), turn = Math.random() * 6.283;
    for (let j = 0; j < n; j++) {
      const an = turn + (j + 0.6 * Math.random()) * 6.283 / n, far = r * (0.75 + 0.75 * Math.random()), away = shy && (U.dot(shy) * Math.cos(an) + W.dot(shy) * Math.sin(an)) > -0.1 ? -1 : 1, ca = away * Math.cos(an), sa = away * Math.sin(an), hook = 0.5 * R(); a.set(0, 0, 0).addScaledVector(U, ca).addScaledVector(W, sa).addScaledVector(to, 0.25); S.set(0, 0, 0).addScaledVector(U, -sa).addScaledVector(W, ca);
      for (let i = 0; i < LP; i++) { const u = i / (LP - 1), z = i && i < LP - 1 ? (i % 2 ? 1 : -1) * far * (0.2 + 0.13 * Math.random()) * (1 - 0.45 * u) : 0; pts[i].copy(a).multiplyScalar(0.05 + far * u).addScaledVector(S, z + hook * far * u * u); }
      for (let i = 0; i < LP; i++) {
        const w = 1.1 - 0.95 * i / (LP - 1); T.copy(pts[Math.min(LP - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); O.copy(to).addScaledVector(T, -to.dot(T)).normalize(); B.crossVectors(T, O);
        for (let o = 0; o < 3; o++) for (let k = 0; k < 3; k++) { const b = k * 2.0944, t = BOLT[o] * w, x = (o * N + (j * LP + i) * 3 + k) * 3, co = Math.cos(b) * t, si = Math.sin(b) * t; P[x] = pts[i].x + O.x * co + B.x * si; P[x + 1] = pts[i].y + O.y * co + B.y * si; P[x + 2] = pts[i].z + O.z * co + B.z * si; }
      }
    }
    g.attributes.position.needsUpdate = true;
  };
  return m;
}

// where the things of a fan stand, in turns from straight up: half on each side, and none over the head (one there read as a hat)
const spread = (n) => Array.from({ length: n }, (_, i) => { const L = Math.ceil(n / 2), r = i >= L, m = r ? n - L : L, j = r ? i - L : i; return (r ? 1 : -1) * (m > 1 ? 46 + j * 68 / (m - 1) : 76) * Math.PI / 180; });
const FACES = (P) => P.face || P.s === 'mask' || P.s === 'clock' || P.s === 'kite';
// a flame as it is worn: one drawn fire that turns to the eye (energy.js), pointing along -Z
const lick = (c, n = 3) => { const g = new THREE.Group(), m = blaze(c, n, { b: 2 }); m.rotation.x = -Math.PI / 2; m.position.z = 0.2; m.scale.set(0.5, 1.6, 1); g.add(m); return g; };
export class Sign {
  constructor(hero, fig, fx) {
    Object.assign(this, { hero, fig, fx, d: SIGNS[hero.id] || {}, k: 0, hand: 0, t: Math.random() * 6, due: {}, o: new THREE.Group(), all: [], drops: [], c: null, p: null }); const d = this.d, o = this.o;
    o.name = 'sign'; o.matrixAutoUpdate = false; fig.root.add(o);
    const thing = (s, c, k, own) => { const m = new THREE.Group(), col = Object.assign([...(c || hero.fx)], own ? {} : { hero }, c && c.dark ? { dark: true } : {}), x = s === 'flame' ? lick(col) : OWN[s] ? OWN[s](col) : make(s, col, true); m.add(x); x.traverse((q) => { const u = q.material && q.material.uniforms; if (u && u.uN) u.uN = SNEAR; }); m.userData.k = k; m.userData.rad = new THREE.Box3().setFromObject(x).getBoundingSphere(new THREE.Sphere()).radius * 0.8; m.userData.free = V(); o.add(m); return m; };
    if (d.palm) { this.palm = thing(d.palm.s, d.palm.c, d.palm.k); if (d.palm.hang) { this.cord = new THREE.Mesh(once('cord', () => new THREE.CylinderGeometry(0.004, 0.004, 1, 5)), new THREE.MeshBasicMaterial({ color: d.palm.hang })); o.add(this.cord); } }
    if (d.orbit) for (let i = 0; i < d.orbit.n; i++) this.all.push(thing(d.orbit.s, d.orbit.each ? d.orbit.each[i % d.orbit.each.length] : d.orbit.c, d.orbit.k));
    this.fan = []; if (d.fan) spread(d.fan.n).forEach((a, i) => { const m = thing(d.fan.s, d.fan.each ? d.fan.each[i % d.fan.each.length] : d.fan.c, d.fan.k * (d.fan.s === 'gear' || d.fan.s === 'boulder' ? 0.75 + 0.5 * ((i * 0.618) % 1) : 1), d.fan.own); m.userData.a = a; m.userData.i = i; this.fan.push(m); });
    if (d.halo) this.halo = thing(d.halo.s, d.halo.c, d.halo.k);
    if (d.aura) { this.aura = blaze(d.aura.c, d.aura.n, { b: d.aura.b, near: SNEAR, order: 2 }); o.add(this.aura); }
    if (d.pool) { this.pool = mesh(GEO.quad(), mat('pool', d.pool.c, { b: 0.5, near: SNEAR }), 1); this.pool.rotation.x = -Math.PI / 2; o.add(this.pool); }
    this.foot = []; if (d.foot) for (let i = 0; i < d.foot.n; i++) { const m = thing(d.foot.s, d.foot.c, d.foot.k * (0.7 + 0.6 * ((i * 0.618 + 0.3) % 1))); m.userData.a = (i / (d.foot.n - 1) - 0.5) * 3.5; this.foot.push(m); }
    if (d.fall) for (let i = 0; i < d.fall.n; i++) { const m = thing(d.fall.s, d.fall.c, d.fall.k); m.userData.a = i / d.fall.n; m.userData.at = V(R(), 0, R()); this.drops.push(m); }
    this.on = (d.on || []).map(([b, s, k, c, up]) => { const m = thing(s, c, k); m.userData.on = b; m.userData.up = up; return m; });
    this.loops = []; if (d.loops) for (const at of d.loops.at) { const m = loop(d.loops.c, d.loops.n); m.userData.roll(d.loops.r); m.userData.at = at; m.userData.due = 0; this.loops.push(m); o.add(m); }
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
  // smoke, steam and breath as the rest of the game draws them: round clouds with a dark edge that swell, climb and shrink away
  puff(p, v, r, life, c) {
    const P = (this.puffs ||= []); let m = P.find((q) => q.userData.left <= 0 && q.userData.c === c);
    if (!m) { if (P.length > 15) return; m = cloud(c === 'steam' ? Object.assign(['#ffffff', '#ffffff', '#ffffff'], { pale: true }) : c[0] === '!' ? Object.assign([c.slice(1), '#ffffff', '#000000'], { dark: true }) : Object.assign([c, '#ffffff', c], { soft: true }), { near: SNEAR }); m.userData.c = c; m.traverse((x) => { x.frustumCulled = false; x.castShadow = false; }); m.visible = false; this.o.add(m); P.push(m); }
    Object.assign(m.userData, { p: p.clone(), v: v.clone(), r: r * 1.15, life, left: life });
  }
  // would something that starts here and climbs this far cross the face for the eye that looks?
  veils(p, up) {
    const E = this.eye, h = this.fig.b.head, w = this.fig.root.rotation.y; if (!E || !h) return false; const H = h.localToWorld(V(0, 0.09, 0.02)), dx = H.x - E.x, dz = H.z - E.z; if (dx * Math.sin(w) + dz * Math.cos(w) > 0) return false; const L = Math.hypot(dx, dz), s = ((p.x - E.x) * dx + (p.z - E.z) * dz) / L; if (s > L - 0.05 || s < 0.1) return false;
    const off = Math.abs((p.x - E.x) * dz - (p.z - E.z) * dx) / L, y = E.y + (H.y - E.y) * s / L; return off < 0.2 * s / L + 0.08 && p.y < y + 0.15 && p.y + up > y - 0.2;
  }
  mote(at, kind, c, size = 1) {
    const fx = this.fx, p = this.from(at), f = V(Math.sin(this.fig.root.rotation.y), 0, Math.cos(this.fig.root.rotation.y)), T = Math.random();
    if (kind === 'breath') return this.puff(p.addScaledVector(f, 0.06).add(V(0, -0.07, 0)), f.multiplyScalar(0.75 + 0.2 * R()).add(V(0.14 * R(), -0.1, 0.14 * R())), 0.1 * size, 0.6 + 0.2 * T, c);
    if (kind === 'smoke' || kind === 'dust') { if (this.veils(p, 0.5)) return; const o = V(p.x - this.fig.root.position.x, 0, p.z - this.fig.root.position.z).normalize(); return this.puff(p, o.multiplyScalar(kind === 'dust' ? 0.35 : 0.16).add(V(0.1 * R(), kind === 'dust' ? 0.1 : at === 'feet' ? 0.22 + 0.2 * T : 0.45 + 0.25 * T, 0.1 * R())), (0.09 + 0.06 * T) * size, 0.9 + 0.5 * T, c); }
    const q = once('c' + c, () => new THREE.Color(c).toArray()); if (kind !== 'drip' && kind !== 'sand' && kind !== 'wind' && kind !== 'glint' && this.veils(p, 0.8)) return;
    if (kind === 'ember') fx.flakes.emit(p, V(0.35 * R(), 0.9 + 0.7 * T, 0.35 * R()), 0.55 + 0.3 * T, [0.055, 0.012], [...q, 1], [q[0] * 0.7, q[1] * 0.35, q[2] * 0.3, 1], 0.5);
    else if (kind === 'spark') fx.sparks.emit(p.add(V(0, 0.1, 0)), V(0.9 * R(), 1.2 + T, 0.9 * R()), 0.3, [0.1, 0.03], [...q, 1], [...q, 0], 0.3);
    else if (kind === 'snow') fx.flakes.emit(p.add(V(0.06 * R(), 0.06 * R(), 0.06 * R())), V(0.18 * R(), 0.35, 0.18 * R()), 0.9, [0.08, 0.03], [...q, 1], [...q, 1], 1.4);
    else if (kind === 'drip') fx.flakes.emit(p, V(0, -0.5, 0), 0.55, [0.13, 0.07], [...q, 1], [...q, 1], 0);
    else if (kind === 'glint') fx.glow.emit(p.add(V(0.05 * R(), 0.05 * R(), 0.05 * R())), V(0, 0.25, 0), 0.4, [0.2 * size, 0.03], [...q, 0.9 / size ** 0.6], [...q, 0], 0);
    else if (kind === 'sand') { const o = p.clone().sub(this.fig.root.position), v = V(-o.z, 0.25, o.x).multiplyScalar(2.6); v.y = 0.35; fx.flakes.emit(p, v, 0.6, [0.07, 0.03], [...q, 1], [...q, 1], 0.6); }
    else if (kind === 'wind') fx.flakes.emit(p.addScaledVector(f, 0.2), f.multiplyScalar(-2.4).setY(at === 'back' ? 0.1 : 0.8), 0.32, [0.09, 0.02], [...q, 1], [...q, 1], 0.5);
  }
  // Where what they carry stands for this eye, and turned to it. Nothing may float between the camera and the face (Ryo's disc
  // hid his, Corvin's crow flew across): what would is moved out, a thing over a hand to its side, one that goes round over or under.
  place(eye, dt = 0) {
    const { fig, d } = this, h = fig.b && fig.b.head; if (!h || !this.c) return; this.eye = eye;
    if (eye) { const F = V(this.c.x - eye.x, 0, this.c.z - eye.z).normalize(); if (!this.away || !dt) this.away = F; else { this.away.lerp(F, 1 - Math.exp(-dt * 7)); if (this.away.lengthSq() < 1e-4) this.away.copy(F); this.away.normalize(); } } else this.away ||= V(0, 0, -1);
    const A = this.away, side = V(-A.z, 0, A.x), big = fig.root.scale.y || 1, t = this.t, turn = (m) => { if (eye) m.lookAt(eye); }; let E = null, L = 0; const D = V(), at = V(), o = V(); if (eye) { D.copy(h.localToWorld(V(0, 0.09, 0.02))).sub(eye); L = D.length(); if (L > 0.3) { E = eye; D.multiplyScalar(1 / L); } }
    const put = (m, side) => {
      const u = m.userData, p = m.position.copy(u.free); if (!E) return; const s = at.copy(p).sub(E).dot(D); if (s < 0.05 || s > L) { u.to = 0; return; }
      o.copy(p).sub(E).addScaledVector(D, -s); const need = 0.17 * s / L + (u.rad || 0.5) * u.k; if (o.length() >= need) { u.to = 0; return; }
      const w = side ? V(-D.z, 0, D.x).normalize() : V(0, 1, 0).addScaledVector(D, -D.y).normalize(), x = o.dot(w); u.to ||= x >= 0 ? 1 : -1; o.addScaledVector(w, -x); p.addScaledVector(w, u.to * Math.sqrt(Math.max(0, need * need - o.lengthSq())) - x);
    };
    if (this.palm) { const P = d.palm; if (P.out) { const w = fig.b[P.at || 'hand_l'].getWorldPosition(V()).sub(this.c).dot(side); this.outer = this.outer && Math.abs(w) < 0.15 ? this.outer : w < 0 ? -1 : 1; const go = P.out * this.outer, n = this.gone === undefined || !dt ? go : this.gone + (go - this.gone) * Math.min(1, dt * 5); this.gone = n; }
      put(this.palm, true); if (P.out) { const w = this.palm.position.clone().sub(this.c).dot(side), q = Math.max(-0.7, Math.min(0.7, w + this.gone)); this.palm.position.addScaledVector(side, q - w); } if (FACES(P)) { if (eye) this.palm.lookAt(eye); if (P.tip) this.palm.rotateX(P.tip); }
      if (this.cord) { const a = fig.b[P.at || 'hand_l'].localToWorld(V(0, -0.06, 0)), c = this.palm.position, l = a.distanceTo(c); this.cord.visible = this.hand > 0.3; this.cord.position.copy(a).lerp(c, 0.5); this.cord.quaternion.setFromUnitVectors(UP, a.clone().sub(c).normalize()); this.cord.scale.set(1, l, 1); } }
    if (this.fan.length) { const Q = d.fan; for (const m of this.fan) { const u = m.userData, a = u.a + 0.07 * Math.sin(t * 0.8 + u.i * 1.3), y = ((Q.y || 1.03) + (Q.h || 0.8) * Math.cos(a)) * big + (Q.r ? 0 : 0.035 * Math.sin(t * 1.4 + u.i * 2.1)), r = (Q.r || 0.8) * big; m.position.set(this.c.x, this.c.y + y, this.c.z).addScaledVector(side, Math.sin(a) * r).addScaledVector(A, Q.r ? 0.12 : 0.26);
      if (Q.face) { turn(m); m.rotateZ(-a * (Q.tilt || 0)); if (Q.up) m.rotateX(-1.5708); if (Q.yaw) m.rotateY(a < 0 ? Q.yaw : -Q.yaw); } else if (Q.s === 'flame') m.quaternion.setFromUnitVectors(AFT, side.clone().multiplyScalar(0.8 * Math.sin(a)).setY(1).normalize()); else if (Q.fly) { turn(m); m.rotateX(-1.0 + 0.15 * Math.sin(t * 0.9 + u.i)); m.rotateZ(-0.35 * Math.sin(a)); } else m.rotation.set(t * 0.3 + u.i, t * 0.4 + u.i * 2, 0); } }
    if (this.aura) { const Q = d.aura; this.aura.position.set(this.c.x, this.c.y + 0.02, this.c.z).addScaledVector(A, 0.32); this.aura.scale.set(Q.w * big, Q.h * big, 1).multiplyScalar(Math.max(1e-3, this.k)); }
    if (this.pool) { this.pool.position.set(this.c.x, this.c.y + 0.03, this.c.z); this.pool.scale.setScalar(Math.max(1e-3, d.pool.r * this.k)); }
    if (this.halo) { const p = h.localToWorld(V(0, 0.09 + d.halo.y, 0)); this.halo.position.copy(p).addScaledVector(A, 0.34); turn(this.halo); this.halo.rotateZ(-t * 0.35); }
    for (const m of this.foot) { const a = m.userData.a, o = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); m.position.set(this.c.x, this.c.y + 0.02, this.c.z).addScaledVector(o, d.foot.r); m.quaternion.setFromUnitVectors(d.foot.s === 'flame' ? AFT : FORE, V(o.x * 0.5, 1, o.z * 0.5).normalize()); }
    this.all.forEach((m, i) => { put(m, false); if (d.orbit.face) { if (eye) m.lookAt(eye); m.rotateZ(0.25 * Math.sin(this.t * 0.9 + i * 1.7)); } });
  }
  // gone at once: the hit-stop holds the frame of the blow, and a sign still fading there stood in front of it
  stow() { this.k = this.hand = 0; this.o.visible = false; }
  // busy: acting, struck or down. moving: metres a second. eye: the camera's place
  update(dt, busy, moving = 0, eye = null) {
    const { fig, o, d, fx } = this; if (!fig.b || !fig.b.hand_l || !(dt > 0)) return; this.t += dt; const near = (v, to, r) => v + (to - v) * Math.min(1, dt * r);
    this.k = near(this.k, busy ? 0 : 1, busy ? 30 : 5); this.hand = near(this.hand, busy || moving > 4 ? 0 : 1, busy ? 30 : moving > 4 ? 12 : 5); o.visible = this.k > 0.02; if (!o.visible) return;
    const root = fig.root, t = this.t; root.updateWorldMatrix(true, false); o.matrix.copy(root.matrixWorld).invert(); o.matrixWorldNeedsUpdate = true;
    const chest = V(root.position.x, root.position.y, root.position.z), lag = (v, to, r) => (!v || v.distanceTo(to) > 1.6 ? to.clone() : v.lerp(to, 1 - Math.exp(-dt * r))); this.c = lag(this.c, chest, 9);
    const size = (m, k) => { m.scale.setScalar(Math.max(1e-4, m.userData.k * k)); const x = m.children[0]; if (x && x.userData.tick) x.userData.tick(t, dt); };
    if (this.palm) { const P = d.palm, h = fig.b[P.at || 'hand_l'].localToWorld(V(0, -0.06, 0)), to = h.clone().add(V(0, P.y + 0.02 * Math.sin(t * 2.1), 0)); if (P.side) to.add(V(Math.cos(t * 0.5) * P.side, 0, Math.sin(t * 0.5) * P.side)); this.p = lag(this.p, to, P.hang ? 9 : 16); this.palm.userData.free.copy(this.p); size(this.palm, this.hand);
      if (!FACES(P)) this.palm.rotation.y = P.s === 'bird' || P.s === 'crane' ? root.rotation.y + 0.5 + 0.4 * Math.sin(t * 0.8) : t * (P.turn || 0.7); if (P.s === 'flame') this.palm.quaternion.setFromUnitVectors(AFT, UP);
    }
    if (this.all.length) { const O = d.orbit, c = O.at ? fig.b[O.at].getWorldPosition(V()) : this.c, k = O.at ? this.hand : this.k; this.all.forEach((m, i) => { const a = t * O.w * 6.283 + i * 6.283 / O.n, y = O.h + (O.at ? 0.05 : 0.1) * Math.sin(t * 1.3 + i * 2.1); m.userData.free.set(c.x + Math.cos(a) * O.r, c.y + y, c.z + Math.sin(a) * O.r); size(m, k); if (O.way) m.rotation.set(0, -a, 0.3 * Math.sin(t * 2 + i)); else if (!O.face) m.rotation.set(t * 0.3 + i, t * 0.4 + i * 2, 0); }); }
    const kf = this.k * (0.55 + 0.45 * this.hand); for (const m of this.fan) { size(m, kf); } if (this.halo) size(this.halo, this.k); for (const m of this.foot) size(m, this.hand);
    for (const m of this.puffs || []) { const u = m.userData; if (u.left <= 0) { m.visible = false; continue; } u.left -= dt; const f = Math.max(0, 1 - u.left / u.life); u.p.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - 0.8 * dt); m.visible = f < 1; m.position.copy(u.p); m.scale.setScalar(Math.max(1e-4, u.r * this.k * (f < 0.4 ? 0.35 + 0.65 * Math.sin(f / 0.4 * 1.5708) : 1 - ((f - 0.4) / 0.6) ** 2))); }
    this.place(eye, dt);
    for (const m of this.drops) { const u = m.userData; u.a += dt * 0.28; if (u.a >= 1) { u.a -= 1; u.at.set(R(), 0, R()); } m.position.set(this.c.x + u.at.x * 0.75 + 0.16 * Math.sin(t * 1.6 + u.at.z * 5), this.c.y + 1.95 * (1 - u.a), this.c.z + u.at.z * 0.75 + 0.16 * Math.cos(t * 1.3 + u.at.x * 5)); m.rotation.set(t * 1.6 + u.at.x * 6, t * 1.1, t * 0.9 + u.at.z * 6); size(m, this.k * Math.min(1, u.a * 8, (1 - u.a) * 8)); }
    for (const m of this.on) { this.asTip = true; m.position.copy(this.from(m.userData.on)).add(V(0, m.userData.up, 0)); this.asTip = false; size(m, this.k); const A = this.away || V(0, 0, -1), S = V(-A.z, 0, A.x), w = S.dot(V(m.position.x - this.c.x, 0, m.position.z - this.c.z)), u = m.userData; if (!u.lean || Math.abs(w) > 0.08) u.lean = w < 0 ? -1 : 1; u.tip = u.tip === undefined ? u.lean : u.tip + (u.lean - u.tip) * Math.min(1, dt * 6); m.quaternion.setFromUnitVectors(AFT, S.multiplyScalar(u.tip * (0.6 + Math.min(0.5, Math.abs(w) * 2))).setY(1).normalize()); }
    if (this.coil) { const C = d.coil; this.coil.position.copy(this.c).add(V(0, C.h, 0)); this.coil.rotation.y = -t * C.w * 6.283; this.coil.scale.set(C.r, 1, C.r).multiplyScalar(Math.max(1e-3, this.k)); }
    for (const m of this.loops) { const u = m.userData; u.due -= dt; if (u.due <= 0) { u.due = 0.05 + 0.05 * Math.random(); const h = fig.b[u.at].getWorldPosition(V()), f = fig.b.head.getWorldPosition(V()).add(V(0, 0.1, 0)).sub(h); u.roll(d.loops.r, eye ? eye.clone().sub(h).normalize() : FORE, f.length() < 0.7 ? f.normalize() : null); m.visible = Math.random() < 0.92; } m.position.copy(fig.b[u.at].localToWorld(V(0, -0.09, 0))); m.scale.setScalar(Math.max(1e-3, this.k)); }
    if (busy) return;
    for (const [at, kind, rate, c, sz] of d.motes || []) if ((kind !== 'breath' || Math.sin(t * 2.4) > 0.5) && Math.random() < dt * rate * (at === 'palm' ? this.hand : 1)) this.mote(at, kind, c, sz);
    const every = (id, sec, fn) => { this.due[id] = (this.due[id] ?? sec * Math.random()) - dt; if (this.due[id] <= 0) { this.due[id] = sec * (0.7 + 0.6 * Math.random()); fn(); } };
    if (d.rings) every('ring', d.rings.every, () => { const p = this.from(d.rings.at); fx.ring(p, 0.04, d.rings.k, 0.7, d.rings.c, eye ? eye.clone().sub(p).normalize() : UP, d.rings.w || 0.02); });
  }
}
