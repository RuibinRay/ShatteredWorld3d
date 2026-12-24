// shapes.js: the things skills throw, summon, drop and raise, one word each (the vocabulary of data/looks.json).
// make(shape, col) returns a Group about 1 m across that faces +Z; group.userData.tick(time) moves its parts (wings beat,
// wheels roll, a dragon swims). col = [light, core, deep] hex, with col.hero, col.slot and col.name when a skill asks.
// Animals are in creatures.js, objects in props.js; what is left here is made of energy: orbs, fire, water, wind, lightning.
import * as THREE from 'three';
import { mat as energy, GEO, shades, mesh, TIME } from './energy.js';
import { ANIMALS, creature } from './creatures.js';
import { PROPS, prop, sickle } from './props.js';
import { DETAIL } from './skinkit.js';

const H = Math.PI / 2, S0 = Math.sin, C0 = Math.cos, rnd = (a) => (Math.random() - 0.5) * 2 * a, G = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
const styleOf = (c) => (c.hero && c.hero.style) || '';
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// a solid light: one flat pale colour, no bloom
const glow = (c, k = 0.72) => new THREE.MeshBasicMaterial({ color: new THREE.Color(Array.isArray(c) ? c[0] : c).lerp(new THREE.Color(0xffffff), k) });
// drawn energy as a solid thing: a shared shape at a size, with a moving fire, water or strand on it (energy.js)
const E = (geo, kind, c, sx, sy = sx, sz = sx, x = 0, y = 0, z = 0, rx = 0, o = {}) => { const m = mesh(geo, energy(kind, c, o), o.order ?? 3); m.position.set(x, y, z); m.rotation.x = rx; m.scale.set(sx, sy, sz); return m; };
const BALL = () => once('ball', () => new THREE.SphereGeometry(1, 16, 12)), HOOP = () => once('hoop', () => new THREE.TorusGeometry(1, 0.035, 6, 40, Math.PI * 1.55));

// a whirlwind: a funnel of torn bands, and round it a stack of crescent strokes that widen toward the top, each a little tilted,
// all of them bent along one swaying axis. What it has picked up goes round with it
const FUNNEL = () => once('funnel', () => new THREE.LatheGeometry([[0.1, 0], [0.14, 0.1], [0.16, 0.24], [0.24, 0.4], [0.31, 0.55], [0.46, 0.7], [0.58, 0.82], [0.86, 0.94], [0.98, 1]].map((p) => new THREE.Vector2(...p)), 28));
// a stroke of wind: a band standing on edge that goes three quarters of the way round, flaring a little upward
const HOOP2 = () => once('hoop2', () => { const g = new THREE.CylinderGeometry(1.08, 0.94, 1, 40, 2, true, 0, Math.PI * 1.6); return g; });
const sway = (y, t) => [S0(y * 2.6 - t * 5) * 0.1 * y, C0(y * 2.1 - t * 4.2) * 0.1 * y];
function windMat(kind, c, o) { const m = energy(kind, c, o); m.vertexShader = m.vertexShader.replace('void main(){', 'uniform float uT; void main(){').replace('vec4(position, 1.0)', 'vec4(position + vec3(sin(position.y * 4.5 - uT * 5.0) * 0.14 * position.y, 0.0, cos(position.y * 3.7 - uT * 4.2) * 0.14 * position.y), 1.0)'); return m; }
function tornado(c) {
  const st = styleOf(c), fire = st === 'fire' || st === 'singularity', g = new THREE.Group(), L = [[0.78, 1.7, 1.0], [0.52, 1.62, 1.25]].map(([w, h, b], i) => { const m = mesh(FUNNEL(), windMat(fire ? 'flame' : 'twist', c, { a: fire ? 0.7 : 1, b, fire }), 3); m.scale.set(w, h, w); g.add(m); return m; });
  const skirt = E(GEO.ring(), 'ring', c, 0.55, 0.55, 0.55, 0, 0.05, 0, -H, { b: 1.5, fire }), junk = [], hoops = []; g.add(skirt);
  for (let i = 0; i < 11; i++) { const u = i / 10, m = E(HOOP2(), 'gust', c, 1, 1, 1, 0, 0, 0, 0, { fire, order: 4 }), y = 0.12 + u * 1.5, r = 0.17 + 0.66 * u ** 1.4 + (i % 3) * 0.035; m.scale.set(r, 0.2 + 0.2 * u, r); g.add(m); hoops.push([m, y, i * 2.4, 11 - u * 4.5, (i % 2 ? 1 : -1) * (0.08 + 0.1 * u)]); }
  const what = st === 'metal' ? ['gear', 'gear', 'disc', 'gear', 'disc'] : st === 'wind' || st === 'petal' ? ['leaf', 'leaf', 'leaf'] : fire ? [] : ['stone', 'stone', 'stone', 'stone'];
  what.forEach((w, i) => { const m = w === 'stone' ? new THREE.Mesh(GEO.rock(i), once('dirt', () => new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.8, flatShading: true, vertexColors: true }))) : prop(w, c); m.scale.setScalar(w === 'stone' ? 0.1 : w === 'leaf' ? 0.3 : 0.3); g.add(m); junk.push(m); });
  g.userData.tick = (t) => {
    L.forEach((m, k) => { m.rotation.y = -t * (4 - k * 2); }); skirt.rotation.z = t * 8;
    for (const [m, y, a, w, tilt] of hoops) { const [x, z] = sway(y, t); m.position.set(x, y + S0(t * 6 + a) * 0.03, z); m.rotation.set(tilt, -a - t * w, tilt * 0.8); }
    junk.forEach((m, i) => { const y = 0.25 + ((i * 0.37 + t * 0.22) % 1) * 1.3, r = 0.26 + y * 0.42, a = -t * (7 - y * 1.6) + i * 2.2, [x, z] = sway(y, t); m.position.set(C0(a) * r + x, y, S0(a) * r + z); m.rotation.set(t * 5 + i, a, t * 3); });
  };
  return g;
}
// lightning about 1.8 m long that forks anew many times a second: one strip of prisms, a dark edge, the colour, a pale core
function bolt(c) {
  const N = 17, side = 4, geo = new THREE.BufferGeometry(), P = new Float32Array(N * side * 2 * 3), I = []; geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(N * side * 2 * 3), 3));
  for (let i = 0; i < N; i++) for (let k = 0; k < side; k++) { const a = i * side * 2 + k, b = i * side * 2 + (k + 1) % side; I.push(a, a + side, b, b, a + side, b + side); } geo.setIndex(I); const R = geo.attributes.aR.array;
  const M = (col, w, s) => new THREE.ShaderMaterial({ side: s, uniforms: { uC: { value: col }, uW: { value: w }, uOp: { value: 1 } }, vertexShader: 'attribute vec3 aR; uniform float uW; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aR * uW, 1.0); }', fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }' }), s = shades(c);
  const g = G(...[[s.edge, 0.088, THREE.BackSide], [s.light, 0.07, THREE.FrontSide], [s.core, 0.04, THREE.FrontSide]].map(([col, w, sd], i) => { const m = mesh(geo, M(col, w, sd), 3 + i); m.frustumCulled = false; if (i === 2) m.material.depthTest = false; return m; })), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0, last = -1;
  const seg = (p, q, w0, w1) => { d.copy(q).sub(p).normalize(); u.set(-d.z, 0.31, d.x).cross(d).normalize(); v.copy(d).cross(u); for (let e = 0; e < 2; e++) for (let k = 0; k < side; k++) { const o = (n * side * 2 + e * side + k) * 3, an = k / side * 6.2832, f = e ? q : p, w = e ? w1 : w0; P.set([f.x, f.y, f.z], o); R.set([(u.x * C0(an) + v.x * S0(an)) * w, (u.y * C0(an) + v.y * S0(an)) * w, (u.z * C0(an) + v.z * S0(an)) * w], o); } n++; };
  const form = () => { n = 0; const K = []; a.set(0, 0, -0.95); for (let i = 0; i < 8; i++) { b.set(i === 7 ? 0 : rnd(0.24), i === 7 ? 0 : rnd(0.24), -0.95 + (i + 1) * 0.245); seg(a, b, 0.5 + i * 0.07, i === 7 ? 0.02 : 0.57 + i * 0.07); K.push(b.clone()); a.copy(b); } for (const [at, len] of [[1, 3], [3, 3], [5, 3]]) { a.copy(K[at]); const dx = rnd(0.2), dy = rnd(0.2); for (let j = 0; j < len; j++) { b.set(a.x + dx + rnd(0.06), a.y + dy + rnd(0.06), a.z + 0.13 + rnd(0.05)); seg(a, b, 0.5 - j * 0.15, 0.34 - j * 0.15); a.copy(b); } } geo.attributes.position.needsUpdate = geo.attributes.aR.needsUpdate = true; };
  g.userData.tick = () => { const k = Math.floor(TIME.value * 26); if (k !== last) { last = k; form(); } }; form(); return g;
}
const B = {
  // a ball of the hero's energy: a hot heart, a torn shell of moving light, two broken hoops turning round it
  orb: (c) => {
    if (styleOf(c) === 'magnet') { const g = prop('magnet', c), a = E(HOOP(), 'strand', ['#e63946', '#ffd0d0', '#8a1020'], 0.62, 0.62, 0.62), b = E(HOOP(), 'strand', ['#3a7af0', '#d0e0ff', '#102a8a'], 0.62, 0.62, 0.62); const k = g.userData.tick, o = G(g, a, b); g.scale.setScalar(0.72); o.userData.tick = (t) => { k && k(t); a.rotation.set(t * 5, t * 2, 0); b.rotation.set(t * 5 + 1.57, 0.6, t * 3); }; return o; }
    const core = new THREE.Mesh(BALL(), glow(c.dark ? 0x120c1c : c, c.dark ? 0 : 0.8)); core.scale.setScalar(0.2); const shell = E(GEO.ball(), 'blob', c, 0.36, 0.36, 0.36, 0, 0, 0, 0, { b: 1.15 }), hoop = new THREE.MeshBasicMaterial({ color: shades(c).core }), a = mesh(HOOP(), hoop, 4), b = mesh(HOOP(), hoop, 4), g = G(core, shell, a, b); a.scale.setScalar(0.5); b.scale.setScalar(0.43);
    g.userData.tick = (t) => { shell.rotation.set(t * 3, t * 4, 0); core.scale.setScalar(0.2 + S0(t * 18) * 0.015); a.rotation.set(1.2 + S0(t * 2) * 0.3, t * 6, 0); b.rotation.set(-0.7, t * -7, 0.6); }; return g;
  },
  // a ball of fire: a white-hot heart, a burning skin with holes in it, flames streaming back from all round its rim
  fireball: (c) => {
    const heart = new THREE.Mesh(BALL(), glow(0xffd84a, 0.45)); heart.scale.setScalar(0.27); const skin = E(GEO.ball(), 'blob', c, 0.38, 0.38, 0.38, 0, 0, 0, 0, { b: 1.2, fire: true }), g = G(heart, skin, E(GEO.tongue(), 'flame', c, 0.42, 1.5, 0.42, 0, 0, 0.22, -H, { a: 0.8, fire: true })), ring = new THREE.Group(); g.add(ring);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, m = E(GEO.tongue(), 'flame', c, 0.15, 0.75 + (i % 2) * 0.3, 0.15, C0(a) * 0.27, S0(a) * 0.27, 0.08, 0, { a: 0.7, fire: true }); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(C0(a) * 0.3, S0(a) * 0.3, -1).normalize()); ring.add(m); }
    g.userData.tick = (t) => { skin.rotation.set(t * 5, 0, t * 3); ring.rotation.z = t * 5; }; return g;
  },
  tornado, bolt,
  // water stands up and curls over; sound and chi are hoops, wind a drill of air, a magnet and a steel fist are themselves
  wave: (c) => {
    const st = styleOf(c);
    if (st === 'magnet') return prop('magnet', c); if (st === 'mech') return prop('fist', c);
    if (st === 'sound' || st === 'chi') { const g = G(...[0, 1, 2, 3].map((k) => E(GEO.ring(), 'ring', c, 0.3 + k * 0.1, 0.3 + k * 0.1, 1, 0, 0, 0.45 - k * 0.3, 0, { b: 1.2 }))); g.userData.tick = (t) => g.children.forEach((m, k) => { const f = (t * 3 + k * 0.25) % 1; m.position.z = -0.5 + f * 1.1; m.scale.setScalar(0.22 + f * 0.4); m.material.userData.age(f * 0.5); }); return g; }
    if (['water', 'spirit', 'bee', 'rock', 'magma'].includes(st) || (c.name && /flood|geyser|tide|slick|honey/i.test(c.name))) {
      const col = st === 'rock' ? ['#a07a4a', '#e0c090', '#5a3c1e'] : st === 'bee' ? ['#f0a820', '#fff0b0', '#a05a08'] : c, wet = st !== 'rock' && st !== 'bee' && st !== 'magma', m = E(GEO.surge(), st === 'magma' ? 'flame' : 'water', col, 0.62, 0.95, 0.75, 0, -0.45, 0, 0, { a: 1.5, fire: st === 'magma' }), foam = [], g = G(m), W = glow(col, 0.86);
      if (wet) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(BALL(), W); g.add(b); foam.push(b); }
      g.userData.tick = (t) => { m.scale.y = 0.95 + S0(t * 6) * 0.06; foam.forEach((b, i) => { const u = i / 11 * 2 - 1, f = (t * 1.6 + i * 0.37) % 1; b.position.set(u * 0.58, 0.4 * (1 - 0.66 * u * u) + f * 0.3 - f * f * 0.42, 0.26 - 0.34 * u * u + f * 0.22); b.scale.setScalar(0.034 * (1 - f * 0.75)); }); }; return g;
    }
    const cone = mesh(FUNNEL(), energy('twist', c, { b: 1.1 }), 3), g = G(cone); cone.rotation.x = -H; cone.position.z = 0.62; cone.scale.set(0.46, 1.25, 0.46); const hoops = [0, 1, 2, 3, 4].map((k) => { const u = k / 4, r = 0.13 + u * 0.34, m = E(HOOP2(), 'gust', c, r, 0.2 + 0.08 * u, r, 0, 0, 0, 0, { order: 4 }), h = G(m); h.rotation.x = -H; h.position.z = 0.45 - u * 0.9; g.add(h); return m; }); g.userData.tick = (t) => { cone.rotation.y = t * 6; hoops.forEach((m, k) => { m.rotation.set((k % 2 ? 1 : -1) * 0.14, t * (15 - k * 2) + k * 2.3, 0); }); }; return g;
  },
  // a lance of light: a bright point that leads, a shell of racing streaks behind it, rings running down the shaft
  beam: (c) => { const spin = once('spindle', () => new THREE.LatheGeometry([[0.001, -0.8], [0.05, -0.55], [0.085, 0.0], [0.09, 0.35], [0.05, 0.62], [0.001, 0.85]].map((p) => new THREE.Vector2(...p)), 12).rotateX(H)), core = mesh(spin, glow(c, 0.8), 3), sh = mesh(spin, energy('beam', c, { a: 3 }), 3), w = E(GEO.tube(), 'strand', c, 0.2, 1.05, 0.2, 0, 0, -0.18, H, { b: 1.7, order: 4 }), R = [0, 1, 2].map(() => E(GEO.ring(), 'ring', c, 0.3, 0.3, 0.3, 0, 0, 0, 0, { b: 1.3, order: 4 })), g = G(core, sh, w, ...R); sh.scale.set(2.1, 2.1, 1.06); g.userData.tick = (t) => { w.rotation.y = t * 10; sh.rotation.z = t * 9; R.forEach((m, k) => { const f = (t * 2.2 + k / 3) % 1; m.position.z = 0.5 - f * 1.2; m.scale.setScalar(0.2 + f * 0.24); m.material.userData.age(f * 0.7); }); }; return g; },
  // a running fire: a white-hot heart that leads, one long tongue and a ring of shorter ones streaming back from it
  flame: (c) => { const g = new THREE.Group(), heart = new THREE.Mesh(BALL(), glow(c.dark ? 0x120c1c : 0xffe070, c.dark ? 0 : 0.5)), T = [[E(GEO.tongue(), 'flame', c, 0.27, 1.5, 0.27, 0, 0, 0.24, -H, { a: 0.8, fire: true }), 1.5]]; heart.scale.set(0.15, 0.15, 0.2); heart.position.z = 0.12; g.add(heart); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + 0.4, h = 0.62 + (i % 3) * 0.2, m = E(GEO.tongue(), 'flame', c, 0.12, h, 0.12, C0(a) * 0.17, S0(a) * 0.17, 0.1, 0, { a: 0.7, fire: true }); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(C0(a) * 0.42, S0(a) * 0.42, -1).normalize()); T.push([m, h]); } g.add(...T.map((q) => q[0])); g.userData.tick = (t) => T.forEach(([m, h], i) => { m.scale.y = h * (1 + 0.16 * S0(t * 17 + i * 2)); }); return g; },
  // a rolling cloud: round heads in front, smaller ones trailing
  smoke: (c) => { const g = G(...[[0.33, 0, 0.02, 0.1], [0.25, 0.25, 0.12, -0.08], [0.24, -0.24, 0.08, -0.12], [0.22, 0.03, 0.27, -0.1], [0.2, 0.12, -0.17, -0.3], [0.19, -0.14, 0.18, -0.42], [0.14, 0.1, 0.06, -0.62], [0.1, -0.03, 0.1, -0.82]].map(([r, x, y, z]) => E(GEO.ball(), 'puff', c, r, r, r, x, y, z, 0, { side: THREE.FrontSide }))), Y = g.children.map((m) => [m.position.y, m.scale.x]); g.userData.tick = (t) => g.children.forEach((m, k) => { m.rotation.set(t * (1.6 + k * 0.2), t * 1.2, 0); m.position.y = Y[k][0] + S0(t * 5 + k) * 0.03; m.scale.setScalar(Y[k][1] * (1 + 0.07 * S0(t * 7 + k * 1.7))); }); return g; },
};
export const SHAPES = [...ANIMALS, ...PROPS, ...Object.keys(B)];
// lite: a coarser build of the same thing, for one of a swarm
export function make(shape, col, lite) { const k0 = DETAIL.k; if (lite) DETAIL.k = 0.55; try { return build(shape, col); } finally { DETAIL.k = k0; } }
function build(shape, col) { const g = ANIMALS.has(shape) ? creature(shape, col) : PROPS.has(shape) ? prop(shape, col) : (B[shape] || B.orb)(col); g.userData.shape = ANIMALS.has(shape) || PROPS.has(shape) || B[shape] ? shape : 'orb'; return g; }
export { sickle };
export const CREATURES = new Set([...ANIMALS].filter((k) => k !== 'cradle'));
export const GROUND = new Set(['wolf', 'tiger', 'bear', 'tortoise', 'slime', 'spider', 'wheel', 'puppet']);      // these run along the floor
