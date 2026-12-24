// last.js (2026-12-24): what an ultimate ends on. Eighteen heroes used to end on the same burst of light, or on the same thick
// bar in another colour: the great shark of Nami's flood was never seen, Bando's two rope arms never met. Here the one thing
// the ultimate has been calling arrives with the last blow (the notes are in heroes.json, ult.note).
// Two rules. Everything stands in its place on the very frame of the blow: the game holds that frame, so it is the one seen
// longest. And it stands beside or behind the two fighters, never between them and the lens of that shot (hitLens in ult.js).
// Nothing here deals damage: skills.js does, at the time it always did.
import * as THREE from 'three';
import { thing, V, UP, rnd, ease } from './skills.js';      // (skills.js loads this file: these are only used once an ultimate lands)
import { aim, stand, scatter } from './staging.js';
import { hitLens } from './ult.js';
import { mat, mesh, GEO } from './energy.js';
import { road } from './disaster.js';

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x)), GOLD = ['#ffc83a', '#fff0b0', '#c87a10'];

// fwd: from the caster to the one who is hit, across the picture. cam: from them toward the lens. turn(a): a direction on the
// floor, a away from the lens. on(x): where the blow has thrown them x seconds later
function scene(c, t, p) {
  const fwd = c.dirTo(t.pos).setY(0).normalize(), lens = hitLens(c, t, false), cam = lens.clone().sub(p).setY(0).normalize(), a0 = Math.atan2(cam.z, cam.x);
  return { fwd, cam, lens, turn: (a) => V(C(a0 + a), 0, S(a0 + a)), on: (x) => { const v = p.clone().addScaledVector(fwd, 10 * x).setY(Math.max(0.7, p.y + 1.1 + 11 * x - 15 * x * x)), q = t.center(); return q.distanceTo(v) < 3.5 ? q : v; } };
}
// put(x) places it, x seconds after the blow: once at once, then every frame; it shrinks away over the last fifth of a second
function stay(g, m, s, T, put, gone) {
  m.userData.whole = true; const go = (x) => { const e = clamp((x - T + 0.2) / 0.2); m.scale.setScalar(Math.max(0.01, s * (1 - e * e))); put(x); }; go(0); g.each(T, go, () => { g.scene.remove(m); if (gone) gone(); }); return m;
}
const tick = (m, t) => { if (m.userData.tick) m.userData.tick(t); };
const slant = (fwd, a) => fwd.clone().multiplyScalar(C(a)).addScaledVector(UP, S(a));      // a direction in the plane of the picture
const cut = (g, mid, d, L, w, col, life = 0.9, L2 = L) => g.fx.cutLine(mid.clone().addScaledVector(d, -L), mid.clone().addScaledVector(d, L2), life, col, w);
// one of the hero's copies, in a pose (kept ready since the round began: game.js, COPIES)
const copy = (g, c, pose, col, at, face) => { const m = g.clone(c.hero, pose, col); m.position.copy(at); m.lookAt(face.x, at.y, face.z); g.scene.add(m); return m; };
const freeCopies = (g) => { for (const m of g.flock || []) if (m.parent) g.scene.remove(m); g.flock = null; };

// Itsuki's five calamities, each in its own place round the far side: fire, storm wind, thunder, the broken earth, the flood. which: the ones that have come
export function five(g, p, turn, T, which, big = 1) {
  const fx = g.fx, st = fx.style, at = (a, r) => p.clone().addScaledVector(turn(a), r); for (const k of which) {
    if (k === 0) { fx.style = 'fire'; [[1.5, 3.0, 2.6], [1.75, 3.7, 4.2], [1.95, 2.8, 3.0]].forEach(([a, r, h]) => fx.column(at(a, r), h * big, 0.8, '#ff7a1a', T, 'cyl', 0, { flow: 'flame' })); }
    else if (k === 1) { const m = thing(g, 'tornado', Object.assign(['#a8ecc8', '#ffffff', '#3f8f6a'], { hero: { style: 'wind' } }), 3.1 * big), q = at(2.42, 4.2); m.position.copy(q); m.userData.whole = true; g.each(T, (x, dt, f) => { m.position.copy(q); m.scale.setScalar(Math.max(0.01, 3.1 * big * Math.min(1, 0.2 + x * 8) * (f > 0.85 ? (1 - f) / 0.15 : 1))); if (m.userData.tick) m.userData.tick(x); }, () => g.scene.remove(m)); }
    else if (k === 2) for (let i = 0; i < Math.ceil(T / 0.22); i++) g.after(i * 0.22, () => { fx.style = 'bolt'; const q = at(3.14 + rnd(0.12), 3.3); fx.bolt(q.clone().add(V(rnd(2), 13, rnd(2))), q, '#ffe25a', 0.32, 0.7, 4); if (i % 2 === 0) fx.star(q.clone().setY(0.5), 2.8, ['#ffe25a', '#ffffff', '#c88a10'], 0.18, 11); fx.style = st; });
    else if (k === 3) { fx.style = 'rock'; [[-2.5, 3.9, 3.6], [-2.3, 3.0, 2.2], [-2.72, 3.1, 2.6]].forEach(([a, r, h]) => fx.column(at(a, r), h * big, 0.95, '#c8a878', T, 'box', 0x8a7a66)); }
    else { fx.style = 'water'; [[-1.5, 3.0, 2.4], [-1.75, 3.7, 4.0], [-1.95, 2.8, 3.0]].forEach(([a, r, h]) => fx.column(at(a, r), h * big, 0.8, '#3fa8ff', T, 'cyl', 0, { flow: 'water' })); }
  } fx.style = st;
}

// a great beast comes down on them out of a leap, from the caster's side, and runs on
function pounce(g, c, t, p, col, shape, s, foot, reach) {
  const { fwd, cam, on } = scene(c, t, p), m = thing(g, shape, col, s), h = fwd.clone().multiplyScalar(C(0.34)).addScaledVector(cam, S(0.34)), q = on(0), d = V();
  return stay(g, m, s, 1.05, (x) => {
    const k = clamp(x / 0.16), run = Math.max(0, x - 0.16), a = -0.22 * (1 - k); d.copy(h).multiplyScalar(C(a)).addScaledVector(UP, S(a));
    aim(m, d, UP); m.position.copy(q).addScaledVector(h, -reach * s + 1.1 * k + 11 * run).setY(p.y + foot * s + 0.95 * (1 - k * k));
    m.userData.bite = x < 0.07 ? 1 : 0.15; tick(m, 0.35 + (x < 0.16 ? 0.1 * x : run));
  });
}
// the rest of the pack goes by behind them
function pack(g, c, t, p, col, shape, s, foot, n) {
  const { fwd, cam } = scene(c, t, p); for (let i = 0; i < n; i++) { const m = thing(g, shape, col, s, true), from = p.clone().addScaledVector(fwd, -5.5 + i * 1.7 + rnd(0.4)).addScaledVector(cam, -2.6 - (i % 3) * 1.5), hop = 0.5 + (i % 2) * 0.5; stay(g, m, s, 0.9, (x) => { m.position.copy(from).addScaledVector(fwd, 12 * x).setY(p.y + foot * s + hop * Math.max(0, C(x * 5 + i))); aim(m, fwd, UP); tick(m, 0.3 + i * 0.13 + x); }); }
}
// a sheet of cloth that hangs in folds, one unit wide and high
let CLOTH = null; const cloth = () => { if (CLOTH) return CLOTH; const G = new THREE.PlaneGeometry(1, 1, 72, 5), P = G.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, 0.032 * S(x * TAU * 6.5 + S(x * 9) * 0.6) * (1.15 - 0.5 * (y + 0.5))); } G.computeVertexNormals(); return (CLOTH = G); };
const TINT = new Map(), flatM = (c) => { if (!TINT.has(c)) TINT.set(c, new THREE.MeshToonMaterial({ color: c })); return TINT.get(c); }, INK = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide });
// a long arm along a curve, thicker toward the hand
function ropeArm(g, curve, r0, r1, color, T, back) {
  const n = 34, k = 10, mk = (add) => { const G = new THREE.TubeGeometry(curve, n, 1, k), P = G.attributes.position; for (let i = 0; i <= n; i++) { const o = curve.getPointAt(i / n), r = r0 + (r1 - r0) * (i / n) ** 1.5 + add; for (let j = 0; j <= k; j++) { const q = i * (k + 1) + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * r, o.y + (P.getY(q) - o.y) * r, o.z + (P.getZ(q) - o.z) * r); } } return G; }, A = mk(0), B = mk(0.035), G = new THREE.Group(); G.add(new THREE.Mesh(A, flatM(color)), new THREE.Mesh(B, INK)); g.scene.add(G);
  g.each(T, (x) => { const e = clamp((x - back) / (T - back)), m = Math.floor(n * (1 - e)) * k * 6; A.setDrawRange(0, m); B.setDrawRange(0, m); }, () => { g.scene.remove(G); A.dispose(); B.dispose(); });
}

// a flat round light of one colour hanging behind them, for something dark to stand out against
const DISC = new Map(), disc = (c) => { if (!DISC.has(c)) DISC.set(c, new THREE.MeshBasicMaterial({ color: c, fog: false })); return DISC.get(c); }, ROUND = new THREE.CircleGeometry(1, 56);
function sunBehind(g, at, lens, T, parts) { const G = new THREE.Group(); parts.forEach(([c, r, x, y], i) => { const o = new THREE.Mesh(ROUND, disc(c)); o.scale.setScalar(r); o.position.set(x || 0, y || 0, i * 0.03); G.add(o); }); G.position.copy(at); G.lookAt(lens.x, at.y, lens.z); g.scene.add(G); g.each(T, (x) => { G.scale.setScalar(Math.max(0.01, 1 - ease(clamp((x - T + 0.2) / 0.2)))); }, () => g.scene.remove(G)); return G; }
// the word Isa ends on: the end. Five strokes of a wide brush, dry where they run out, and her seal
let WORDM = null; const WORD = () => {
  if (WORDM) return WORDM; const N = 512, K = document.createElement('canvas'), x = K.getContext('2d'); K.width = N; K.height = 540; x.fillStyle = '#c9b48c'; x.fillRect(0, 0, N, 540); x.fillStyle = '#f5eedd'; x.fillRect(12, 12, N - 24, 516); let s = 7; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; x.fillStyle = 'rgba(190,165,120,0.16)'; for (let i = 0; i < 90; i++) x.fillRect(12 + r() * 480, 12 + r() * 505, 18 + r() * 40, 1.4);
  const stroke = (P, W, dry) => {
    const n = 40, at = (A, u) => { const f = u * (A.length - 1), i = Math.min(A.length - 2, Math.floor(f)), k = f - i, g = (j) => A[Math.max(0, Math.min(A.length - 1, j))], cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); return Array.isArray(A[0]) ? [0, 1].map((e) => cr(g(i - 1)[e], g(i)[e], g(i + 1)[e], g(i + 2)[e])) : g(i) + (g(i + 1) - g(i)) * k; }, L = [], R = [];
    for (let i = 0; i <= n; i++) { const u = i / n, p = at(P, u), q = at(P, Math.min(1, u + 0.01)), o = at(P, Math.max(0, u - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = at(W, u) * 0.5 * (1 + 0.1 * (r() - 0.5)); L.push([(p[0] - dy / l * w) * N, (p[1] + dx / l * w) * N]); R.push([(p[0] + dy / l * w) * N, (p[1] - dx / l * w) * N]); }
    x.fillStyle = '#15101c'; x.beginPath(); L.concat(R.reverse()).forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.fill(); const a = at(P, 0); x.beginPath(); x.arc(a[0] * N, a[1] * N, W[0] * 0.5 * N, 0, 7); x.fill();
    if (dry) { x.strokeStyle = '#f5eedd'; for (let i = 0; i < 6; i++) { const u0 = 0.62 + r() * 0.16, off = (r() - 0.5) * 0.7; x.lineWidth = 1.2 + r() * 2; x.beginPath(); for (let k = 0; k <= 8; k++) { const u = u0 + (1 - u0) * k / 8, p = at(P, u), q = at(P, Math.min(1, u + 0.01)), o = at(P, Math.max(0, u - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = at(W, u) * off; x[k ? 'lineTo' : 'moveTo']((p[0] - dy / l * w) * N, (p[1] + dx / l * w) * N); } x.stroke(); } }
  };
  stroke([[0.15, 0.315], [0.32, 0.292], [0.6, 0.276], [0.87, 0.29]], [0.085, 0.062, 0.062, 0.1], true); stroke([[0.27, 0.485], [0.5, 0.47], [0.73, 0.475]], [0.075, 0.056, 0.085], true); stroke([[0.5, 0.1], [0.505, 0.4], [0.5, 0.7], [0.5, 0.95]], [0.095, 0.078, 0.075, 0.03], true); stroke([[0.485, 0.5], [0.4, 0.63], [0.27, 0.76], [0.11, 0.86]], [0.07, 0.066, 0.052, 0.01], true); stroke([[0.52, 0.5], [0.62, 0.63], [0.75, 0.75], [0.84, 0.81], [0.93, 0.82]], [0.035, 0.062, 0.1, 0.115, 0.012], true);
  x.fillStyle = '#cf1f2e'; x.fillRect(396, 440, 66, 66); x.fillStyle = '#f5eedd'; x.fillRect(408, 452, 42, 8); x.fillRect(408, 470, 42, 8); x.fillRect(408, 488, 42, 8); x.fillRect(425, 452, 8, 44);
  const T = new THREE.CanvasTexture(K); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4; return (WORDM = new THREE.MeshBasicMaterial({ map: T, fog: false, side: THREE.DoubleSide }));
};
// a great bird rears up behind them, breast to the lens, its wings across the whole picture
function rearing(g, c, t, p, col, s, back, y) {
  const { fwd, cam } = scene(c, t, p), m = thing(g, 'bird', col, s), d = UP.clone().multiplyScalar(0.86).addScaledVector(cam, 0.5).normalize(), at = p.clone().addScaledVector(cam, -back).setY(y); m.userData.whole = true;
  stay(g, m, s, 1.05, (x) => { aim(m, d, cam.clone().multiplyScalar(-1)); m.position.copy(at).setY(y + 0.7 * ease(clamp(x / 0.5))); tick(m, 0.2 + 0.05 * S(x * 5)); }); return { fwd, cam, m, at };
}
// things that stand in a fan round the far side: fn(the direction out, which, how far round 0 to 1)
const fan = (turn, n, a0, fn) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5; fn(turn(a0 + (TAU - 2 * a0) * u), i, u); } };
const WET = { flow: 'water' }, FIRE = { flow: 'flame' };
// a solid stream along a curve, thin at both ends, that runs off toward its far end
function stream(g, curve, r, color, T) {
  const n = 26, k = 8, mk = (add) => { const G = new THREE.TubeGeometry(curve, n, 1, k), P = G.attributes.position; for (let i = 0; i <= n; i++) { const o = curve.getPointAt(i / n), w = r * (0.18 + 0.82 * Math.max(0, S(Math.PI * i / n)) ** 0.7) * (1 + 0.22 * S(i * 1.7)) + add; for (let j = 0; j <= k; j++) { const q = i * (k + 1) + j; P.setXYZ(q, o.x + (P.getX(q) - o.x) * w, o.y + (P.getY(q) - o.y) * w, o.z + (P.getZ(q) - o.z) * w); } } return G; }, A = mk(0), B = mk(0.03), G = new THREE.Group(); G.add(new THREE.Mesh(A, disc(color)), new THREE.Mesh(B, INK)); g.scene.add(G);
  g.each(T, (x) => { const m = Math.floor(n * clamp((x - T * 0.45) / (T * 0.55))) * k * 6; A.setDrawRange(m, Infinity); B.setDrawRange(m, Infinity); }, () => { g.scene.remove(G); A.dispose(); B.dispose(); });
}

// one firework, drawn: long rays and short ones, a round light at the end of each, opening flat to the lens
let BLOOMG = null; const bloomG = () => { if (BLOOMG) return BLOOMG; const mk = (n, r0, r1, w, dot, turn) => { const P = [], I = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + turn, c = C(a), s = S(a), b = P.length / 3; P.push(c * r0, s * r0, 0, c * (r0 + (r1 - r0) * 0.72) - s * w, s * (r0 + (r1 - r0) * 0.72) + c * w, 0, c * r1, s * r1, 0, c * (r0 + (r1 - r0) * 0.72) + s * w, s * (r0 + (r1 - r0) * 0.72) - c * w, 0); I.push(b, b + 3, b + 2, b, b + 2, b + 1); const d = P.length / 3, R = r1 + dot * 1.7; for (let k = 0; k < 7; k++) { const q = k / 7 * TAU; P.push(c * R + C(q) * dot, s * R + S(q) * dot, 0); if (k > 1) I.push(d, d + k - 1, d + k); } } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setIndex(I); return G; }; return (BLOOMG = [mk(16, 0.26, 0.92, 0.028, 0.034, 0), mk(12, 0.12, 0.52, 0.026, 0.026, 0.2)]); };
function firework(g, at, lens, R, a, b, T, wait = 0) {
  const G = new THREE.Group(), [A, B] = bloomG(), o = new THREE.Mesh(A, disc(a)), i = new THREE.Mesh(B, disc(b)), dark = new THREE.Mesh(A, disc('#120a10')), dark2 = new THREE.Mesh(B, disc('#120a10')); dark.scale.setScalar(1.035); dark.position.z = -0.05; dark2.scale.setScalar(1.05); dark2.position.z = -0.02; G.add(dark, dark2, o, i); G.position.copy(at); G.lookAt(lens); G.rotateZ(R * 3); g.scene.add(G);
  g.each(T, (x) => { const u = clamp((x - wait) / 0.4), e = clamp((x - T + 0.25) / 0.25); G.visible = x >= wait; G.scale.setScalar(Math.max(0.01, R * (0.55 + 0.45 * ease(u)) * (1 - e * e))); G.position.y = at.y - 0.5 * x * x; }, () => g.scene.remove(G));
}

export const ENDS = {
  // ───────── and these eight on clouds of their own colour ─────────
  dyna(g, c, t, p, col) {      // festival night: the sky fills with fireworks, and the last bomb of all is behind them
    const { fwd, cam, lens, turn } = scene(c, t, p), fx = g.fx, far = p.clone().addScaledVector(cam, -8), at = (x, y) => far.clone().addScaledVector(fwd, x).setY(y);
    [[0.6, 8.6, 4.4, '#ffd23a', '#ff5a3a', 0], [-6.6, 7.2, 3.3, '#ff4f6a', '#ffe28a', 0], [7.4, 7.4, 3.5, '#4fc3ff', '#ffffff', 0], [-3.6, 12.6, 2.7, '#7ae060', '#fff2a0', 0.1], [5.0, 13.0, 2.9, '#c07aff', '#ffc0f0', 0.16]].forEach(([x, y, R, a, b, w]) => firework(g, at(x, y), lens, R, a, b, 1.1, w));
    const m = thing(g, 'bomb', col, 4.4), q = p.clone().addScaledVector(cam, -2.5).addScaledVector(fwd, 0.3); m.userData.whole = true; stay(g, m, 4.4, 0.95, (x) => { stand(m, UP, cam.clone().addScaledVector(fwd, 0.7)); m.position.copy(q).setY(1.75 + 0.1 * S(x * 60) * (1 - clamp(x))); m.scale.multiplyScalar(1 + 0.16 * ease(clamp(x / 0.8))); tick(m, x); });
    fan(turn, 8, 1.65, (w, i, u) => { const k = Math.abs(u - 0.5) * 2; fx.column(p.clone().addScaledVector(w, 3.3 + (i % 2) * 0.8), 1.2 + 1.7 * k, 0.75, col[0], 0.9, 'cyl', 0, FIRE); });
  },
  gale(g, c, t, p, col) {      // three funnels stand up together behind them, full of leaves
    const { fwd, cam } = scene(c, t, p); [[0.5, -3.6, 5.6], [-4.8, -4.6, 3.7], [5.6, -4.4, 4.0]].forEach(([x0, z0, s], i) => { const m = thing(g, 'tornado', col, s, i > 0), q = p.clone().addScaledVector(fwd, x0).addScaledVector(cam, z0); m.userData.whole = true; stay(g, m, s, 1.1, (x) => { m.position.copy(q).addScaledVector(fwd, 0.5 * S(x * 4 + i)); tick(m, x + i); }); });
    for (let i = 0; i < 16; i++) { const m = thing(g, 'leaf', col, 0.75 + (i % 3) * 0.2, true), a0 = i * 2.4, y = 0.6 + (i % 7) * 0.62, r = 2.1 + (i % 4) * 0.55, mid = p.clone().addScaledVector(cam, -1.8); stay(g, m, m.scale.x, 1.0, (x) => { const a = a0 + x * 6; m.position.set(mid.x + C(a) * r, y + 1.2 * x, mid.z + S(a) * r); m.rotation.set(a, i, a * 0.7); }); }
  },
  kiri(g, c, t, p, col) {      // the long dragon comes down across the whole picture and through them, and the sheets it was made of fly
    const { fwd, cam } = scene(c, t, p), s = 4.6, m = thing(g, 'serpent', col, s), d = fwd.clone().multiplyScalar(-0.82).addScaledVector(UP, -0.42).addScaledVector(cam, 0.3).normalize(), at = p.clone().setY(1.75).addScaledVector(cam, -0.7).addScaledVector(fwd, 0.15); m.userData.whole = true;
    stay(g, m, s, 1.05, (x) => { aim(m, d, UP); m.position.copy(at).addScaledVector(d, -0.5 * s + 0.4 * ease(clamp(x / 0.12)) + 3 * Math.max(0, x - 0.6)); m.userData.bite = x < 0.06 ? 1 : Math.max(0.3, 1 - x * 2); tick(m, 0.4 + x); });
    for (let i = 0; i < 14; i++) { const k = thing(g, 'paper', col, 0.8 + (i % 3) * 0.25, true), a = i * 0.45, w = slant(fwd, a).addScaledVector(cam, -0.4).normalize(), q = p.clone().setY(1.6); stay(g, k, k.scale.x, 0.95, (x) => { k.position.copy(q).addScaledVector(w, 1.9 + (i % 3) * 0.5 + 5 * x); aim(k, w, UP); k.rotateZ(i + x * 4); }); }
  },
  ryo(g, c, t, p) {      // the great taiji stands behind them, and its two halves shut on whoever is in the middle
    const { fwd, cam, lens } = scene(c, t, p), s = 6.8, m = thing(g, 'taiji', ['#ffffff', '#ffffff', '#cfd6e4'], s), at = p.clone().addScaledVector(cam, -2.4).setY(3.5), W = ['#ffffff', '#ffffff', '#cfd6e4'], K = Object.assign(['#3a3a44', '#8a8a98', '#101014'], { dark: true }), mid = p.clone().setY(1.7); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { m.position.copy(at); m.lookAt(lens.x, at.y, lens.z); m.rotateZ(-0.5 - 5 * x * x); });
    for (let i = 0; i < 3; i++) for (const e of [1, -1]) { const y = (i - 1) * 1.1; cut(g, mid.clone().addScaledVector(fwd, e * 3.4).add(V(0, y, 0)), fwd.clone().multiplyScalar(-e).add(V(0, -y * 0.22, 0)).normalize(), 1.6, 0.36 - Math.abs(i - 1) * 0.1, e > 0 ? W : K, 0.7, 2.3); }
    g.fx.ring(mid, 0.6, 4.6, 0.45, '#ffffff', cam, 0.12);
  },
  sora(g, c, t, p, col) {      // every kite in the sky folds and dives at once
    const { fwd, cam } = scene(c, t, p), mid = p.clone().setY(1.7).addScaledVector(cam, -0.6), P = [['#ff5a4a', '#fff2e0'], ['#4fb8ff', '#ffffff'], ['#ffc83a', '#d8402a'], ['#58d08a', '#fff2e0'], ['#c07aff', '#ffe28a'], ['#ff8ac0', '#4fb8ff'], ['#ffffff', '#ff5a4a']];
    for (let i = 0; i < 9; i++) { const a = 0.32 + i * 0.31, w = slant(fwd, a).addScaledVector(cam, -0.55 - 0.1 * (i % 3)).normalize(), q = P[i % 7], k = Object.assign([q[0], '#ffffff', q[1]], { hero: c.hero }), s = 2.5 + (i % 3) * 0.45, m = thing(g, 'kite', k, s, i > 4), r = 3.3 + (i % 2) * 1.5; m.userData.whole = true; stay(g, m, s, 0.95, (x) => { const u = ease(clamp(x / 0.5)); m.position.copy(mid).addScaledVector(w, r * (1 - 0.45 * u)); stand(m, w.clone().multiplyScalar(-1), cam.clone().addScaledVector(w, 0.25)); tick(m, x * 2 + i); }); }
  },
  ume(g, c, t, p, col) {      // the last spring: they open all at once, taller than a person, and breathe out
    const { cam, turn } = scene(c, t, p), fx = g.fx; fan(turn, 9, 1.55, (w, i, u) => { const k = Math.abs(u - 0.5) * 2, s = 2.7 + (i % 3) * 0.5 + 0.7 * (1 - k), q = p.clone().addScaledVector(w, 2.8 + (i % 2) * 1.5), y = 0.55 + (i % 2) * 1.5 + (1 - k) * 0.5, d = cam.clone().multiplyScalar(0.8).addScaledVector(UP, 0.5).addScaledVector(w, 0.28).normalize(), m = thing(g, 'petal', col, s, i % 3 > 0); m.userData.whole = true; stay(g, m, s, 1.1, (x) => { aim(m, d, UP); m.rotateZ(i * 1.3); m.position.copy(q).setY(y); m.scale.multiplyScalar(0.8 + 0.2 * ease(clamp(x / 0.18)) + 0.03 * S(x * 14 + i)); }); });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, q = p.clone().add(V(C(a) * (1.5 + i % 4), 0.8 + (i % 5) * 0.8, S(a) * (1.5 + i % 4))); fx.sparks.emit(q, V(rnd(1.5), 1.5 + Math.random() * 2, rnd(1.5)), 1.1, [0.26, 0.08], [0.82, 1, 0.3, 1], [0.5, 0.8, 0.1, 0], 0); }
  },
  yara(g, c, t, p, col) {      // one arrow, as long as the street, right through them, and the light it pulls after it
    const { fwd, cam } = scene(c, t, p), s = 7.4, m = thing(g, 'arrow', col, s), y = 1.55, at = p.clone().addScaledVector(cam, -0.55); m.userData.whole = true;
    stay(g, m, s, 1.0, (x) => { aim(m, fwd, UP); m.position.copy(at).addScaledVector(fwd, -1.6 + 0.5 * ease(clamp(x / 0.12)) + 40 * Math.max(0, x - 0.4) ** 1.5).setY(y); m.rotateZ(x * 9); });
    g.fx.beamLine(at.clone().addScaledVector(fwd, -14).addScaledVector(cam, -0.9).setY(y), at.clone().addScaledVector(fwd, 30).addScaledVector(cam, -0.9).setY(y), col[0], 1.5, 0.95, '#fff2c8', { bare: true });
    for (let i = 0; i < 4; i++) g.fx.ring(at.clone().addScaledVector(fwd, -0.4 - i * 1.7).setY(y), 0.5, 2.7 - i * 0.35, 0.5, i % 2 ? '#fff2c8' : col[0], fwd.clone().addScaledVector(cam, 0.35).normalize(), 0.12);
  },
  zara(g, c, t, p, col) {      // the hand goes down: five cards, and the middle one is the one
    const { fwd, cam, lens } = scene(c, t, p), base = p.clone().addScaledVector(cam, -2.6).setY(0.2), side = UP.clone().cross(cam).normalize(); sunBehind(g, p.clone().addScaledVector(cam, -5.5).setY(4.0), lens, 1.05, [['#ffd76a', 4.6], ['#ffe9a8', 4.0]]);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.36, d = UP.clone().multiplyScalar(C(a)).addScaledVector(side, S(a)), s = i === 2 ? 4.7 : 4.0, m = thing(g, 'card', col, s, i !== 2), z = i === 2 ? 0.5 : 0.09 * i; m.userData.whole = true; stay(g, m, s, 1.05, (x) => { stand(m, d, cam.clone().multiplyScalar(-1)); m.position.copy(base).addScaledVector(d, 3.6 + (i === 2 ? 0.35 : 0)).addScaledVector(cam, z - 0.4); m.position.y -= 0.35 * (1 - ease(clamp(x / 0.14))); }); }
    for (let i = 0; i < 10; i++) { const k = thing(g, 'coin', col, 0.9, true), a = i * 0.628 + 0.2, w = slant(fwd, a), q = p.clone().setY(1.5); stay(g, k, 0.9, 0.9, (x) => { k.position.copy(q).addScaledVector(w, 2.0 + (i % 2) * 0.6 + 4 * x).add(V(0, -5 * x * x, 0)); k.rotation.set(x * 11 + i, x * 7, i); }); }
  },
  // ───────── what they called, behind the one it falls on (2026-12-24: until now these ended on plain spikes and flames that hid them) ─────────
  brakk(g, c, t, p, col) {      // the stone dragon comes up behind them and bites down
    const { fwd, cam, turn } = scene(c, t, p), s = 6.4, m = thing(g, 'serpent', col, s), d = cam.clone().multiplyScalar(0.8).addScaledVector(fwd, -0.5).addScaledVector(UP, -0.2).normalize(), mouth = p.clone().setY(1.75).addScaledVector(cam, -0.75); m.userData.whole = true;
    stay(g, m, s, 1.05, (x) => { aim(m, d, UP); m.position.copy(mouth).addScaledVector(d, -0.52 * s + 0.35 * ease(clamp(x / 0.12)) - 3 * Math.max(0, x - 0.75)); m.userData.bite = x < 0.06 ? 1 : Math.max(0.25, 1 - (x - 0.06) * 3); tick(m, 0.3 + x * 0.6); });
    fan(turn, 7, 1.7, (w, i) => { if (i > 1 && i < 5) return; g.fx.column(p.clone().addScaledVector(w, 3.8 + (i % 2)), 1.5 + (i % 2) * 0.8, 0.9, col[0], 1.0, 'box', 0x8a7a66); }); for (let i = 0; i < 5; i++) g.fx.dust(p.clone().addScaledVector(fwd, i - 2).addScaledVector(cam, -1), 2, 2.2);
  },
  isolde(g, c, t, p, col) {      // the ice falcon opens its wings over all of it, and what it froze breaks
    const { turn, at } = Object.assign(rearing(g, c, t, p, col, 6.6, 2.8, 3.3), scene(c, t, p));
    fan(turn, 9, 1.62, (w, i, u) => { const k = Math.abs(u - 0.5) * 2, r = 3.0 + (i % 2) * 0.9; g.fx.column(p.clone().addScaledVector(w, r), 0.9 + 1.9 * k + (i % 3) * 0.3, 0.6, col[0], 1.0, 'cone', 0xd8f4ff); }); g.after(0.3, () => g.fx.shards(p.clone().setY(1.6), 40, 2.0, 0xd8f4ff, col));
  },
  pyra(g, c, t, p, col) {      // the phoenix itself, out of the fire
    const { cam } = rearing(g, c, t, p, col, 6.8, 2.6, 3.2), { turn, lens } = scene(c, t, p); sunBehind(g, p.clone().addScaledVector(cam, -7).setY(4.4), lens, 1.0, [['#ff8a1e', 4.5], ['#ffc23a', 4.0], ['#ffe68a', 3.1]]);
    fan(turn, 8, 1.65, (w, i, u) => { const k = Math.abs(u - 0.5) * 2; g.fx.column(p.clone().addScaledVector(w, 3.0 + (i % 2) * 0.8), 1.2 + 2.2 * k, 0.75, col[0], 0.9, 'cyl', 0, FIRE); });
  },
  corvin(g, c, t, p, col) {      // the crow under the red eclipse, and all the others through them
    const { cam } = rearing(g, c, t, p, col, 6.2, 2.7, 3.1), { fwd, lens } = scene(c, t, p); sunBehind(g, p.clone().addScaledVector(cam, -7).setY(4.5), lens, 1.05, [['#ff3a4e', 4.7], ['#e01c34', 4.3], ['#b01028', 3.0, 0.5, 0.3]]);
    for (let i = 0; i < 9; i++) { const b = thing(g, 'bird', col, 1.5 + (i % 3) * 0.3, true), from = p.clone().addScaledVector(fwd, -4.6 + i * 1.15).addScaledVector(cam, -0.9 - (i % 3) * 0.6), y = 0.9 + (i * 0.7) % 3; stay(g, b, b.scale.x, 0.9, (x) => { b.position.copy(from).addScaledVector(fwd, 9 * x).setY(y + 0.8 * x); aim(b, fwd.clone().addScaledVector(UP, 0.12), UP); tick(b, i * 0.21 + x); }); }
  },
  vesna(g, c, t, p, col) {      // the red moon goes out, bats cross it, and what was theirs runs back to her
    const { fwd, cam, lens } = scene(c, t, p), RED = ['#ff3a52', '#ffd0d4', '#8a0a1c'], hand = c.center().add(V(0, 0.45, 0)); sunBehind(g, p.clone().addScaledVector(cam, -7).setY(4.6), lens, 1.1, [['#ff7a80', 4.7], ['#f03a4c', 4.35], ['#c81e34', 3.4, -0.3, -0.2], ['#14060a', 2.5, 2.1, 1.5]]);
    for (let i = 0; i < 9; i++) { const b = thing(g, 'bat', col, 1.7 + (i % 3) * 0.5, true), from = p.clone().addScaledVector(cam, -4.6).addScaledVector(fwd, -4 + i).setY(2.2 + (i * 1.3) % 4.2); stay(g, b, b.scale.x, 1.0, (x) => { b.position.copy(from).addScaledVector(fwd, -4 * x).setY(from.y + S(x * 6 + i) * 0.3); aim(b, UP.clone().multiplyScalar(0.7).addScaledVector(cam, 0.6).addScaledVector(fwd, -0.3), cam.clone().multiplyScalar(-1)); tick(b, i * 0.17 + x); }); }
    const from = t.center(); for (let i = 0; i < 5; i++) { const y = [1.5, 0.35, 2.3, 0.9, -0.35][i], sd = [0.3, 0.7, -0.4, -0.8, 0.5][i], pts = [0, 0.25, 0.5, 0.75, 1].map((k) => from.clone().lerp(hand, k).add(V(0, S(k * Math.PI) * y, 0)).addScaledVector(cam, S(k * Math.PI) * sd)); stream(g, new THREE.CatmullRomCurve3(pts), 0.085 + 0.02 * (i % 3), i % 2 ? '#c4122a' : '#e81e38', 0.8 + i * 0.03); } g.fx.star(hand.clone(), 1.6, RED, 0.4, 9);
  },
  convergence(g, c, t, p, col) {      // the Engine's wheel stands up behind them, spins to a blur and lets go
    const { cam, lens, turn } = scene(c, t, p), s = 6.8, m = thing(g, 'wheel', col, s), at = p.clone().addScaledVector(cam, -3.4).setY(3.35), fx = g.fx; m.userData.whole = true; sunBehind(g, at.clone().addScaledVector(cam, -0.8), lens, 1.0, [['#5a2ab0', 3.5], ['#a874ff', 3.0], ['#e4d0ff', 1.5]]);
    stay(g, m, s, 1.05, (x) => { m.position.copy(at); m.lookAt(lens.x, at.y, lens.z); m.rotateY(Math.PI / 2); m.rotateX(x * 9); }); fx.ring(at.clone().addScaledVector(cam, 0.5), 2.8, 7.5, 0.55, col[0], cam, 0.14);
    fan(turn, 6, 1.7, (w, i) => { if (i === 2 || i === 3) return; fx.column(p.clone().addScaledVector(w, 4.2), 2.4 + (i % 2) * 1.2, 0.7, '#a874ff', 1.0, 'cone', 0x2a1f40); });
  },
  moro(g, c, t, p, col) {      // the hand that has been coming all night closes on them
    const { fwd, cam, turn } = scene(c, t, p), s = 4.9, m = thing(g, 'nighthand', col, s), at = p.clone().addScaledVector(cam, -1.15); m.userData.whole = true; sunBehind(g, p.clone().addScaledVector(cam, -7).addScaledVector(fwd, 0.4).setY(3.9), scene(c, t, p).lens, 1.05, [['#8f9bec', 4.9], ['#e8ecff', 4.5], ['#cfd6fb', 3.2, 0.5, -0.4]]);
    stay(g, m, s, 1.1, (x) => { stand(m, UP.clone().addScaledVector(cam, 0.16), cam); m.position.copy(at).setY(1.95); tick(m, 0.22 + 0.42 * ease(clamp(x / 0.55))); });
    fan(turn, 5, 1.6, (w, i) => { if (i === 2) return; const h = thing(g, 'nighthand', col, 2.0, true), q = p.clone().addScaledVector(w, 3.3); stay(g, h, 2.0, 1.0, (x) => { stand(h, UP.clone().addScaledVector(w, -0.3), w.clone().multiplyScalar(-1)); h.position.copy(q).setY(0.7); tick(h, 0.25 + 0.2 * S(x * 7 + i)); }); });
  },
  mira(g, c, t, p, col) {      // the last mirror is as tall as the sky, and it goes
    const { fwd, cam, lens, turn } = scene(c, t, p), fx = g.fx, s = 6.3, m = thing(g, 'mirror', col, s), at = p.clone().addScaledVector(cam, -2.5).setY(3.25), face = at.clone().addScaledVector(cam, 0.45).add(V(0, 0.1, 0)); m.userData.whole = true;
    stay(g, m, s, 0.62, (x) => { m.position.copy(at); m.lookAt(lens.x, at.y, lens.z); m.rotateZ(0.05 * S(x * 60) * (x < 0.4 ? 1 : 0)); }, () => { fx.shards(at, 46, 3.4, 0xdaf4ff, col); fx.star(at, 8, ['#ffffff', '#ffffff', col[0]], 0.2, 13); });
    for (let i = 0; i < 9; i++) { const d = slant(fwd, i * 0.698 + 0.2 + 0.12 * S(i * 5)), L = 1.5 + (i % 3) * 0.4, mid = face.clone().addScaledVector(d, L * (0.45 + 0.12 * (i % 3))); cut(g, face, d, 0.02, 0.045, ['#3a5468', '#3a5468', '#22303e'], 0.62, L); cut(g, mid, slant(fwd, i * 0.698 + 1.75), 0.02, 0.03, ['#3a5468', '#3a5468', '#22303e'], 0.62, 0.95); }
    fan(turn, 6, 1.35, (w, i) => { const k = thing(g, 'iceshard', col, 1.3 + (i % 2) * 0.4, true), q = p.clone().setY(1.2 + (i * 0.9) % 2.4), v = w.clone().multiplyScalar(6).add(V(0, 3, 0)); stay(g, k, k.scale.x, 0.95, (x) => { k.position.copy(q).addScaledVector(w, 1.8).addScaledVector(v, x).add(V(0, -7 * x * x, 0)); k.rotation.set(x * 9 + i, x * 6, i); }); });
  },
  opal(g, c, t, p, col) {      // one great diamond, up out of a flower of crystal
    const { fwd, cam, turn } = scene(c, t, p), fx = g.fx, s = 4.7, m = thing(g, 'diamond', col, s), at = p.clone().addScaledVector(cam, -2.7).setY(3.55); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { m.position.copy(at).setY(3.55 + 0.5 * ease(clamp(x / 0.5))); m.rotation.set(0.14, x * 1.6 + 0.3, 0.1); });
    fan(turn, 9, 1.6, (w, i, u) => { const k = Math.abs(u - 0.5) * 2, q = thing(g, 'crystal', col, 1.7 + k * 0.7 + (i % 2) * 0.4, i % 2 === 1), d = UP.clone().addScaledVector(w, 0.75 + 0.3 * (i % 2)); stay(g, q, q.scale.x, 1.05, () => { aim(q, d, cam); q.position.copy(p).addScaledVector(w, 1.9 + (i % 2) * 0.7).setY(0.7 + 0.2 * k); }); });
    for (let i = 0; i < 7; i++) cut(g, at.clone().addScaledVector(cam, -1), slant(fwd, 0.22 + i * 0.449), 5.5, 0.12, ['#ffffff', '#ffffff', col[0]], 0.8); fx.burst(at, ['#ffffff', col[0], '#8fe8c0'], 60, 12, [0.4, 0.05], 0.9, 4);
  },
  dune(g, c, t, p, col) {      // the city stands up out of the sand all round them, and goes down again
    const { cam, turn, lens } = scene(c, t, p), fx = g.fx; [[1.62, 4.7, 4.6], [2.1, 4.9, 6.6], [2.62, 4.0, 5.4], [3.14, 5.8, 8.6], [-2.62, 4.2, 6.0], [-2.1, 5.2, 7.4], [-1.62, 4.6, 4.4]].forEach(([a, r, h], i) => {
      const w = turn(a), q = p.clone().addScaledVector(w, r), m = thing(g, 'tower', col, h, i % 2 === 1), lean = V(S(i * 2.1), 0, C(i * 1.7)).multiplyScalar(0.1); m.userData.whole = true;
      stay(g, m, h, 1.15, (x) => { const k = clamp((x - 0.55) / 0.55); stand(m, UP.clone().add(lean.clone().multiplyScalar(1 + 5 * k)), lens.clone().sub(q)); m.position.copy(q).setY(-0.04 - 0.9 * h * k * k); }); for (let k = 0; k < 3; k++) fx.dust(q, 2, 2.2);
    }); g.fx.burst(p.clone().addScaledVector(cam, -1).setY(3), ['#f0d59a', '#e0bd80', '#b98f52'], 60, 8, [0.4, 0.08], 0.9, 6);
  },
  thorne(g, c, t, p, col) {      // the cage of ribs shuts, with whoever it was looking on
    const { fwd, cam } = scene(c, t, p), s = 3.15, k = thing(g, 'skull', col, 5.4), q = p.clone().addScaledVector(fwd, 0.6).addScaledVector(cam, -3.7), look = cam.clone().addScaledVector(fwd, -0.2).addScaledVector(UP, -0.18); k.userData.whole = true;
    [[-2.9, -1], [-1.9, -1], [-0.9, -1], [0.1, -1], [1.1, -1], [2.1, -1], [3.1, -1], [-0.95, 1], [2.0, 1], [3.7, 1]].forEach(([x0, e]) => { const m = thing(g, 'rib', col, s * (e > 0 ? 0.94 : 1.04 - 0.03 * Math.abs(x0)), true), o = p.clone().addScaledVector(fwd, x0).addScaledVector(cam, e * 1.8), inn = cam.clone().multiplyScalar(-e); m.userData.whole = true; stay(g, m, m.scale.x, 1.05, (x) => { const open = 0.24 * (1 - ease(clamp(x / 0.14))) + 0.9 * clamp((x - 0.8) / 0.25); stand(m, UP.clone().addScaledVector(inn, -open), inn.clone().addScaledVector(UP, open)); m.position.copy(o).setY(-0.02); }); });
    stay(g, k, 5.4, 1.05, (x) => { stand(k, UP, look); k.position.copy(q).setY(4.0 + 0.5 * ease(clamp(x / 0.4))); tick(k, 0.143 + Math.min(0.143, x * 0.8)); }); g.fx.shards(p.clone().addScaledVector(cam, -1.4).setY(0.3), 20, 1.4, 0xe8e0d0, col, true);
  },
  itsuki(g, c, t, p) {      // all five at once: fire, storm wind, thunder, the broken earth, the flood
    five(g, p, scene(c, t, p).turn, 1.0, [0, 1, 2, 3, 4]); g.fx.star(p.clone().setY(1.5), 8, ['#ffe25a', '#ffffff', '#ff7a1a'], 0.22, 15);
  },
  fumi(g, c, t, p, col) {      // every valve on the main goes
    const { fwd, cam } = scene(c, t, p), fx = g.fx, s = 4.5, m = thing(g, 'steammain', col, s), at = p.clone().addScaledVector(cam, -1.6), f = cam.clone().addScaledVector(fwd, 0.18).normalize(), x0 = UP.clone().cross(f).normalize(); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { stand(m, UP, f); m.position.copy(at).setY(0.3 + 0.05 * S(x * 90) * (1 - clamp(x))); });
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1 - (i + 0.5) / 5), d = x0.clone().multiplyScalar(C(a)).addScaledVector(UP, S(a)), o = at.clone().addScaledVector(x0, C(a) * 0.95 * s * 1.2).setY(0.3 + S(a) * 0.82 * s * 1.2); for (let k = 0; k < 4; k++) g.after(k * 0.03, () => { if (o.clone().addScaledVector(d, k).y > 0.2) fx.puffball(o.clone().addScaledVector(d, 0.2 + k * 0.75), 0.42 + k * 0.2, ['#eef2f6', '#ffffff', '#9aa6b4'], 0.75, 1.4, 1, { kind: 'puff' }); }); cut(g, o, d, 0.05, 0.22, ['#ffffff', '#ffffff', '#b8c4d0'], 0.7, 2.6); }
    fx.burst(at.clone().setY(3.5), ['#ffd27a', '#ffffff', '#ff9a30'], 50, 14, [0.35, 0.05], 0.7, 8);
  },
  vex(g, c, t, p, col) {      // everything iron in the place comes back at once
    const { fwd, cam, turn } = scene(c, t, p), fx = g.fx, mid = p.clone().setY(1.5), mg = thing(g, 'magnet', col, 4.4), top = p.clone().addScaledVector(cam, -1.2).setY(5.3); mg.userData.whole = true;
    stay(g, mg, 4.4, 1.0, (x) => { mg.position.copy(top).add(V(0, 0.12 * S(x * 40) * (1 - clamp(x)), 0)); aim(mg, V(0, -1, 0).addScaledVector(cam, 0.25), cam); tick(mg, x); });
    const M = ['gear', 'shuriken', 'gear', 'sword', 'gear', 'shield', 'gear', 'chain', 'gear', 'shuriken', 'gear', 'sword'], IRON = Object.assign(['#aab4c4', '#ffffff', '#5a6474'], { hero: c.hero });
    M.forEach((n, i) => { const a = 1.25 + (TAU - 2.5) * i / 11, w = turn(a), y = 0.6 + (i * 0.83) % 2.6, k = thing(g, n, IRON, 1.2 + (i % 3) * 0.35, true), q = p.clone().addScaledVector(w, 1.75 + (i % 2) * 0.55).setY(y); stay(g, k, k.scale.x, 1.0, (x) => { k.position.copy(q).addScaledVector(w, -0.35 * ease(clamp(x / 0.15)) + 7 * Math.max(0, x - 0.5)); k.rotation.set(i * 1.3 + x, i * 2.1, i + x * 2); }); });
    for (let i = 0; i < 4; i++) fx.ring(top.clone().add(V(0, -0.8 - i * 0.7, 0)), 0.9 + i * 0.5, 1.5 + i * 0.6, 0.4 + i * 0.06, i % 2 ? '#3a7af0' : '#ff3a46', UP, 0.12);
  },
  slick(g, c, t, p, col) {      // the wave has a face, and it is pleased
    const { cam, turn } = scene(c, t, p), s = 6.6, m = thing(g, 'slime', col, s), at = p.clone().addScaledVector(cam, -2.9); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { m.position.copy(at).setY(0.5 * s - 0.25); m.lookAt(p.x + cam.x * 9, m.position.y, p.z + cam.z * 9); tick(m, 0.3 + x); const k = ease(clamp(x / 0.35)); m.scale.set(s * (1 + 0.14 * (1 - k)), s * (0.86 + 0.14 * k), s); });
    fan(turn, 6, 1.8, (w, i) => { if (i === 2 || i === 3) return; g.fx.column(p.clone().addScaledVector(w, 3.9), 1.0 + (i % 2) * 0.6, 0.7, col[0], 0.8, 'cyl', 0, WET); });
  },
  hart(g, c, t, p, col) {      // the thousand have been rain; this is the spear
    const { fwd, cam, turn } = scene(c, t, p), s = 5.6, m = thing(g, 'spear', col, s), d = fwd.clone().multiplyScalar(0.5).addScaledVector(UP, -0.84).addScaledVector(cam, 0.12).normalize(), tip = p.clone().addScaledVector(fwd, 0.55).addScaledVector(cam, -0.7).setY(-0.5); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { aim(m, d, cam); m.position.copy(tip).addScaledVector(d, -1.05 * s + 0.25 * ease(clamp(x / 0.08))); m.rotateX(0.02 * S(x * 70) * Math.exp(-x * 5)); });
    fan(turn, 8, 1.7, (w, i) => { const k = thing(g, 'spear', col, 1.4 + (i % 3) * 0.15, true), e = V(0, -1, 0).addScaledVector(w, 0.16 * (i % 2 ? 1 : -1)).addScaledVector(fwd, 0.2).normalize(), q = p.clone().addScaledVector(w, 2.7 + (i % 2) * 1.1).setY(-0.3); stay(g, k, k.scale.x, 1.05, () => { aim(k, e, cam); k.position.copy(q).addScaledVector(e, -1.0 * k.scale.x); }); }); g.fx.shards(p.clone().addScaledVector(cam, -1.2).setY(0.3), 18, 1.6, 0x8a8478, col, true); g.fx.crack(p, 5, 10);
  },
  ashka(g, c, t, p, col) {      // the furnace door blows off, and it all comes out of the floor behind them
    const { fwd, cam, turn } = scene(c, t, p), fx = g.fx, at = p.clone().addScaledVector(cam, -2.6).setY(2.5), { lens } = scene(c, t, p); sunBehind(g, at, lens, 1.0, [['#2a1a18', 2.75], ['#ff5a1a', 2.35], ['#ffb03a', 1.95], ['#fff0b0', 1.25]]);
    fan(turn, 8, 1.65, (w, i, u) => { const k = Math.abs(u - 0.5) * 2; fx.column(p.clone().addScaledVector(w, 3.1 + (i % 2) * 0.9), 2.2 + 2.6 * k, 0.9, col[0], 0.95, 'cyl', 0, FIRE); }); for (let i = 0; i < 9; i++) { const d = slant(fwd, i * 0.698), o = at.clone().addScaledVector(d, 2.5); fx.puffball(o, 0.62, col, 0.55, 1.2, 1, { kind: 'blob', fire: true }); } fx.shards(at, 24, 2.4, 0x3a2420, col, true);
  },
  tarn(g, c, t, p) {      // the one great blue fist comes down the road and takes them with it
    const { fwd, cam } = scene(c, t, p), BLUE = Object.assign(['#3f86ff', '#e0eeff', '#1a3f9a'], { hero: { style: 'chi', id: 'spirit' } }), s = 4.4, h = fwd.clone().addScaledVector(cam, -0.12).normalize(), m = thing(g, 'fist', BLUE, s), y = 1.7; m.userData.whole = true;
    stay(g, m, s, 0.9, (x) => { aim(m, h, UP); m.position.copy(p).addScaledVector(h, -0.62 * s + 0.35 * ease(clamp(x / 0.1)) + 10 * Math.max(0, x - 0.35)).addScaledVector(cam, -0.35).setY(y); });
    for (let i = 0; i < 4; i++) g.fx.ring(p.clone().addScaledVector(h, -0.7 - 1.3 * i).setY(y), 1.5, 3.2 - 0.3 * i, 0.4, BLUE[0], h, 0.12); for (let i = 0; i < 6; i++) { const o = V(0, -1.3 + i * 0.55, 0); g.fx.cutLine(p.clone().addScaledVector(h, -8).setY(y).add(o), p.clone().addScaledVector(h, -3.4 + (i % 2)).setY(y).add(o), 0.4, BLUE, 0.13); }
  },
  taro(g, c, t, p) {      // the gold palm, the size of a gate, stands where it fell, and they are flat against it
    const { fwd, cam, turn } = scene(c, t, p), GOLDEN = Object.assign([...GOLD], { hero: { style: 'chi', id: 'gold' } }), s = 5.6, m = thing(g, 'palm', GOLDEN, s), at = p.clone().addScaledVector(cam, -1.35), f = cam.clone().addScaledVector(fwd, -0.3).normalize(); m.userData.whole = true;
    stay(g, m, s, 1.1, (x) => { stand(m, UP.clone().addScaledVector(cam, 0.1), f); m.position.copy(at).setY(2.05 + 0.3 * Math.abs(S(x * 34)) * Math.exp(-x * 8)); tick(m, 0.2); });
    for (let i = 0; i < 3; i++) g.fx.ring(p.clone().addScaledVector(cam, -0.8).setY(2), 1.2 + i, 5.5 + i, 0.5, i % 2 ? '#ffffff' : GOLD[0], cam, 0.12); fan(turn, 6, 1.4, (w) => g.fx.shards(p.clone().addScaledVector(w, 2.4).setY(0.3), 7, 1.5, 0xf4f0e6, GOLD));
  },
  isa(g, c, t, p) {      // the last word stands up behind them, brushed on paper, sealed in red
    const { fwd, cam, lens } = scene(c, t, p), at = p.clone().addScaledVector(cam, -2.7).addScaledVector(fwd, -0.5).setY(3.75), m = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 7.4), WORD()); m.position.copy(at); m.lookAt(lens.x, at.y, lens.z); m.rotateZ(0.05); g.scene.add(m);
    g.each(1.1, (x) => { m.position.y = at.y - 0.22 * S(clamp(x / 0.16) * Math.PI); m.scale.set(1, Math.max(0.01, 1 - ease(clamp((x - 0.86) / 0.24))), 1); }, () => g.scene.remove(m)); for (let i = 0; i < 6; i++) g.fx.dust(p.clone().addScaledVector(fwd, (i - 3) * 1.1).addScaledVector(cam, -2.2), 2, 2);
  },
  // ───────── beasts ─────────
  nami(g, c, t, p, col) {      // the great shark comes up out of the flood with them in its jaws, goes over the top of its leap and down again
    const { fwd, cam, on } = scene(c, t, p), fx = g.fx, s = 3.9, m = thing(g, 'shark', col, s), h = fwd.clone().multiplyScalar(C(0.38)).addScaledVector(cam, S(0.38)), d = V();
    stay(g, m, s, 1.15, (x) => { const a = 0.26 + 0.3 * S(clamp(x / 0.3) * Math.PI) - 1.55 * clamp((x - 0.28) / 0.75); d.copy(h).multiplyScalar(C(a)).addScaledVector(UP, S(a)); aim(m, d, UP); m.position.copy(on(x)).addScaledVector(d, -0.58 * s).add(V(0, 0.75, 0)); m.userData.bite = x < 0.08 ? 1 : 0.1; tick(m, 0.3 + x); });
    for (let i = 0; i < 8; i++) { const k = i / 7, q = p.clone().addScaledVector(h, -0.2 - 4.3 * k).addScaledVector(cam, -1.0 - 0.7 * (i % 3)); fx.column(q, 1.4 + 1.9 * k + rnd(0.4), 0.75 + 0.3 * k, col[0], 0.5, 'cyl', 0, { flow: 'water' }); }      // the water it tore up stands behind it
    for (let i = 0; i < 4; i++) fx.column(p.clone().addScaledVector(h, -2.2 - 1.0 * i).addScaledVector(cam, 0.9), 0.7, 0.55, col[0], 0.45, 'cyl', 0, { flow: 'water' });
    fx.burst(p.clone().addScaledVector(h, -3).setY(1.4), ['#ffffff', col[0], col[2]], 40, 9, [0.5, 0.06], 0.8, 9); fx.ring(p.clone().addScaledVector(h, -3).setY(0.12), 1.5, 9, 0.8, col[0], UP, 0.12);
  },
  fenn(g, c, t, p, col) {      // the leader of the pack, with the storm on its back
    const { fwd, cam } = scene(c, t, p), fx = g.fx; pounce(g, c, t, p, col, 'wolf', 3.0, 0.34, 0.62); pack(g, c, t, p, col, 'wolf', 1.5, 0.34, 5);
    [[-4.6, 1.4], [-1.6, 3.2], [2.6, 1.8], [4.8, 3.6]].forEach(([a, b], i) => { const q = p.clone().addScaledVector(fwd, a).addScaledVector(cam, -b); fx.bolt(q.clone().add(V(rnd(2), 13, rnd(2))), q, col[0], 0.55, i % 2 ? 0.5 : 0.34, 4); fx.star(q.clone().setY(0.5), 2.6, col, 0.2, 11); });
  },
  kova(g, c, t, p, col) {      // every beast at once: the tiger, the eagle with its claws out, the shell that falls
    const { fwd, cam } = scene(c, t, p), fx = g.fx; pounce(g, c, t, p, col, 'tiger', 2.75, 0.35, 0.6);
    const e = thing(g, 'bird', col, 2.7), at = p.clone().addScaledVector(fwd, 1.3).addScaledVector(cam, -1.4).setY(4.3), d = V(); stay(g, e, 2.7, 0.95, (x) => { const k = clamp(x / 0.14), up = Math.max(0, x - 0.14); d.copy(fwd).multiplyScalar(-0.8).addScaledVector(cam, 0.35).addScaledVector(UP, -0.55 + 1.3 * clamp(up / 0.25)).normalize(); aim(e, d, UP); e.rotateZ(0.25); e.position.copy(at).addScaledVector(d, 0.9 * k + 8 * up); tick(e, 0.2 + x); });
    const s = thing(g, 'tortoise', col, 1.9), q = p.clone().addScaledVector(cam, -0.9).addScaledVector(fwd, 2.9); stay(g, s, 1.9, 0.95, (x) => { const k = clamp(x / 0.12); s.position.copy(q).setY(p.y + 0.57 * 1.9 + 2.3 * (1 - k * k)); s.lookAt(p.x, s.position.y, p.z); s.rotateY(fwd.clone().cross(cam).y > 0 ? 0.5 : -0.5); tick(s, 0.2 + x * 0.6); }); g.after(0.12, () => { fx.dust(q, 10, 2.4); fx.crack(q, 3, 9); });
  },
  apis(g, c, t, p, col) {      // the crowned queen herself, sting first, and the swarm round her
    const { fwd, cam, on, turn } = scene(c, t, p), s = 4.1, m = thing(g, 'queen', col, s), d = V(), back = fwd.clone().multiplyScalar(-0.72).addScaledVector(cam, 0.55);
    stay(g, m, s, 1.05, (x) => { const k = clamp((x - 0.2) / 0.3); d.copy(fwd).multiplyScalar(-0.42).addScaledVector(cam, 0.12).addScaledVector(UP, 0.86).normalize(); aim(m, d, back); m.position.copy(on(Math.min(x, 0.12))).addScaledVector(d, 0.6 * s + 0.4 * S(clamp(x / 0.2) * Math.PI) + 5 * k * k); tick(m, x); });
    for (let i = 0; i < 10; i++) { const b = thing(g, 'bee', col, 1.5 + (i % 3) * 0.35, true), a = 1.15 + i * 0.44, r = 2.4 + (i % 4) * 0.95, y = 0.9 + (i % 5) * 0.95; stay(g, b, b.scale.x, 0.95, (x) => { const w = turn(a + x * 1.4); b.position.copy(p).addScaledVector(w, r + 9 * Math.max(0, x - 0.35)).setY(y); b.lookAt(p.x, y * 0.6 + 0.5, p.z); tick(b, x + i); }); }
  },
  hex(g, c, t, p, col) {      // the skull of whatever sings comes up through the floor and shuts on them
    const { fwd, cam, turn } = scene(c, t, p), s = 7.6, m = thing(g, 'skull', col, s), f = cam.clone().addScaledVector(fwd, -0.4).normalize();
    stay(g, m, s, 1.0, (x) => { stand(m, UP, f); m.position.copy(p).addScaledVector(f, -1.5).setY(p.y + 2.0 + 0.9 * ease(clamp(x / 0.5))); tick(m, 0.143 + Math.min(0.143, Math.max(0, x - 0.04) * 1.3)); });
    for (let i = 0; i < 6; i++) { const k = thing(g, 'skull', col, 1.4, true), w = turn(1.3 + i * 0.72); stay(g, k, 1.4, 0.8, (x) => { k.position.copy(p).addScaledVector(w, 3.4 + 9 * x).setY(1.6 + (i % 3) * 1.1 + 2.5 * x); k.lookAt(k.position.clone().add(w)); tick(k, x + i); }); }
  },
  // ───────── those who strike as many ─────────
  pell(g, c, t, p, col) {      // the puppets close in together, and for once the hands that hold the strings are seen
    const { fwd, cam, turn } = scene(c, t, p), s = 1.45, H = [];
    for (const k of [1, -1]) { const h = thing(g, 'palm', col, 2.5), at = p.clone().addScaledVector(fwd, 1.75 * k).addScaledVector(cam, -0.9).setY(5.0); H.push(h); stay(g, h, 2.5, 1.0, (x) => { h.position.copy(at).setY(5.0 + 0.5 * S(clamp(x / 0.25) * Math.PI) + 3 * Math.max(0, x - 0.6)); stand(h, V(0, -1, 0).addScaledVector(fwd, -0.35 * k), cam.clone().multiplyScalar(-1).addScaledVector(fwd, -0.5 * k)); tick(h, x * 1.6 + k); }); }
    [1.1, 1.75, 2.45, 3.14, -2.45, -1.75, -1.1].forEach((a, i) => { const m = thing(g, 'puppet', col, s, i % 2 === 1), w = turn(a), y0 = 0.5 * s + 0.35 + (i % 3) * 0.4, L = g.fx.tether('#fff8ea', 0.03, 0.95); m.userData.whole = true;
      stay(g, m, s, 0.95, (x) => { const r = 1.95 - 0.75 * ease(clamp(x / 0.12)) + 5 * Math.max(0, x - 0.4); m.position.copy(p).addScaledVector(w, r).setY(p.y + y0 + 0.3 * S(clamp(x / 0.4) * Math.PI)); m.lookAt(p.x, m.position.y, p.z); tick(m, 0.2 + x + i * 0.4); L.set(m.position.clone().add(V(0, 1.02 * s, 0)), H[i % 2].position.clone().add(V(rnd(0.05), -1.2, 0))); }); });
  },
  rook(g, c, t, p, col) {      // they all pile on, and the whole heap goes up in smoke
    const { turn } = scene(c, t, p), fx = g.fx; freeCopies(g);
    [['k2s', 1.35, 1.6, 0.1, 0.1], ['a3s', 2.1, 1.25, 0, 0.25], ['rks', 2.9, 1.5, 0.15, 0.1], ['a4s', -2.3, 1.2, 0, 0.25], ['k2s', -1.45, 1.65, 0.1, 0.1], ['dvs', 1.9, 0.8, 1.35, 0.55], ['dvs', -1.9, 0.85, 1.5, 0.55], ['sts', 3.0, 0.75, 1.95, 0.35], ['heel', 0.9, 0.35, 2.75, 0.2]].forEach(([pose, a, r, y, lean], i) => {
      const w = turn(a), at = p.clone().addScaledVector(w, r).setY(p.y + y), m = copy(g, c, pose, col, at, p); m.rotateX(lean); m.updateMatrixWorld();
      g.each(0.44 + i * 0.025, (x) => { m.position.copy(at).addScaledVector(w, -0.22 * ease(clamp(x / 0.1))); }, () => { fx.puffball(m.position.clone().add(V(0, 0.9, 0)), 0.85, col, 0.5, 1.3, 2, { kind: 'puff' }); g.scene.remove(m); });
    });
  },
  rue(g, c, t, p, col) {      // everyone she has been strikes at once, under the great mask, and it breaks
    const { fwd, cam, lens, turn } = scene(c, t, p), fx = g.fx, s = 4.7, m = thing(g, 'disc', col, s), at = p.clone().addScaledVector(cam, -2.7).setY(3.0); freeCopies(g);
    stay(g, m, s, 0.34, (x) => { m.position.copy(at); m.lookAt(lens.x, 2.4, lens.z); m.rotateZ(0.1 + 0.05 * S(x * 70)); m.scale.setScalar(s); }, () => { fx.shards(at, 30, 2.4, 0xf6eee6, col); fx.star(at, 7, ['#ffffff', '#ffffff', col[0]], 0.2, 13); });
    [['a3s', 1.2], ['k2s', 2.05], ['a4s', 2.85], ['rks', -2.4], ['sls', -1.3]].forEach(([pose, a], i) => { const w = turn(a), q = p.clone().addScaledVector(w, 1.75), k = copy(g, c, pose === 'sls' ? 'a3s' : pose, col, q, p); g.each(0.62 + i * 0.05, (x) => { k.position.copy(q).addScaledVector(w, -0.5 * ease(clamp(x / 0.1))); }, () => { fx.puffball(k.position.clone().add(V(0, 1, 0)), 0.8, col, 0.45, 1.2, 2, { kind: 'puff' }); g.scene.remove(k); }); });
    for (let i = 0; i < 6; i++) cut(g, at.clone().add(V(0, 0.3, 0)).addScaledVector(cam, 0.95), slant(fwd, 0.5 + i * 1.1), 0.1, 0.05, '#2a1420', 0.34, 1.0 + 0.5 * (i % 3));      // cracks
  },
  vesper(g, c, t, p, col) {      // she has been through them six times, and stands at the end of every cut
    const { fwd, cam } = scene(c, t, p), mid = p.clone().addScaledVector(cam, -0.35).setY(1.4); freeCopies(g);
    [['ats', 0.02, 3.6], ['dvs', 0.62, 3.9], ['fkick', 1.16, 3.7], ['a4s', 1.86, 3.8], ['dvs', 2.5, 3.9], ['sws', 3.1, 3.6]].forEach(([pose, a, r], i) => { const d = slant(fwd, a).addScaledVector(cam, i % 2 ? -0.28 : 0.1).normalize(), q = mid.clone().addScaledVector(d, r); q.y = Math.max(0, q.y - 1.0); cut(g, mid, d, 2.6, 0.24, col, 0.75, r + 0.4); const m = copy(g, c, pose, col, q, q.clone().add(d)); g.each(0.5 + 0.04 * i, () => {}, () => { g.fx.puffball(q.clone().add(V(0, 1, 0)), 0.7, col, 0.4, 1.2, 1); g.scene.remove(m); }); });
  },
  // ───────── hands ─────────
  bando(g, c, t, p, col) {      // both rope arms go up and over, and the two hands meet on them
    const { fwd, cam } = scene(c, t, p), s = 2.5, T = 0.95, back = 0.5, sk = (c.hero.look && c.hero.look.skin) || '#c99a74', sh = c.center().add(V(0, 0.32, 0));
    for (const k of [1, -1]) {
      const h = thing(g, 'palm', col, s), at = p.clone().addScaledVector(fwd, -0.72 * k).addScaledVector(cam, -0.15).setY(2.15), wrist = at.clone().add(V(0, 0.66 * s, 0)).addScaledVector(fwd, -0.35 * k), top = k > 0 ? 4.9 : 5.9;
      const curve = new THREE.CatmullRomCurve3([sh.clone().addScaledVector(cam, 0.22 * k), sh.clone().lerp(at, 0.22).setY(3.4 + (k < 0 ? 0.8 : 0)).addScaledVector(cam, -0.5), sh.clone().lerp(at, 0.6).setY(top).addScaledVector(cam, -0.9), wrist.clone().addScaledVector(fwd, -0.5 * k).setY(top - 0.25), wrist]); ropeArm(g, curve, 0.1, 0.36, sk, T, back);
      stay(g, h, s, T, (x) => { const e = clamp((x - back) / (T - back)); if (e > 0) { h.position.copy(curve.getPointAt(1 - e * 0.98)); h.scale.multiplyScalar(1 - 0.6 * e); } else h.position.copy(at).addScaledVector(fwd, -0.5 * k * Math.abs(S(x * 26)) * Math.exp(-x * 9)); stand(h, V(0, -1, 0).addScaledVector(fwd, 0.16 * k), fwd.clone().multiplyScalar(k).addScaledVector(cam, 0.5)); tick(h, 0.3); });
    }
    const m = p.clone().setY(1.7); g.fx.ring(m, 1.2, 6.5, 0.45, col[0], fwd, 0.14); g.fx.ring(m, 0.6, 4.2, 0.35, '#ffffff', cam, 0.1); g.fx.star(m, 7, GOLD, 0.22, 13);
  },
  ivo(g, c, t, p) {      // the last blow, as big as he meant it, with the sun coming up behind it
    const { fwd, cam, lens } = scene(c, t, p), fx = g.fx, s = 4.7, h = fwd.clone().multiplyScalar(C(0.36)).addScaledVector(cam, S(0.36)), m = thing(g, 'fist', Object.assign([...GOLD], { hero: c.hero }), s), y = 1.75;
    stay(g, m, s, 0.85, (x) => { aim(m, h, UP); m.position.copy(p).addScaledVector(h, -0.36 * s + 1.6 * ease(clamp(x / 0.18)) + 14 * Math.max(0, x - 0.3)).setY(y); });
    const sun = thing(g, 'sun', GOLD, 5.6), at = p.clone().addScaledVector(cam, -7).addScaledVector(fwd, 0.6).setY(4.9); stay(g, sun, 5.6, 1.05, (x) => { sun.position.copy(at).setY(4.9 + 1.0 * x); sun.lookAt(lens); sun.rotateZ(x * 0.8); });
    for (let i = 0; i < 3; i++) fx.ring(p.clone().addScaledVector(h, -0.9 - 1.5 * i).setY(y), 1.6, 3.4 - 0.4 * i, 0.4, GOLD[0], h, 0.12); for (let i = 0; i < 5; i++) { const o = UP.clone().multiplyScalar(-0.9 + i * 0.5); fx.cutLine(p.clone().addScaledVector(h, -9).setY(y).add(o), p.clone().addScaledVector(h, -3.6 + (i % 2)).setY(y).add(o), 0.35, GOLD, 0.14); }
  },
  lin(g, c, t, p, col) {      // a hundred palms of air close on them from every side
    const { fwd, cam } = scene(c, t, p), mid = p.clone().setY(1.5); let n = 0;
    for (let i = 0; i < 26; i++) { const y = 0.95 - 1.25 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(C(a) * r, y, S(a) * r); if (d.dot(cam) > 0.42 || (d.y < -0.05 && d.dot(cam) > 0)) continue; const m = thing(g, 'palm', col, 1.15, n++ % 2 === 1), in0 = d.clone().multiplyScalar(-1), up = UP.clone().addScaledVector(d, -d.y).addScaledVector(fwd, 0.25 * S(i * 3)); stay(g, m, 1.15, 0.8, (x) => { m.position.copy(mid).addScaledVector(d, 2.75 - 0.85 * ease(clamp(x / 0.12)) + 6 * Math.max(0, x - 0.35)); stand(m, up, in0); tick(m, x + i); }); }
    g.fx.ring(mid, 3.6, 1.2, 0.35, col[0], cam, 0.12); g.fx.ring(mid, 1.0, 6.5, 0.6, col[0], UP, 0.1);
  },
  // ───────── cuts ─────────
  sen(g, c, t, p) {      // the blade is home, and all eight of them arrive at once
    const { fwd, cam } = scene(c, t, p), mid = p.clone().setY(1.55), PINK = ['#ff9ac0', '#ffffff', '#d8306a'];
    for (let i = 0; i < 8; i++) cut(g, mid.clone().addScaledVector(cam, -0.45 - 0.08 * i), slant(fwd, 0.12 + i * Math.PI / 8 + rnd(0.05)), 5.2 + (i % 3) * 1.1, i % 3 === 0 ? 0.27 : 0.14, PINK, 0.95);
    scatter(g, mid, 'petal', PINK, 26, 9, 1.0); g.fx.ring(mid, 0.8, 5.5, 0.5, PINK[0], cam, 0.1);
  },
  lux(g, c, t, p, col) {      // the road stands over the whole picture like the rainbow it is, and its foot comes down on them
    const { fwd, cam, turn } = scene(c, t, p), fx = g.fx, P = (a, b, y) => p.clone().addScaledVector(fwd, a).addScaledVector(cam, b).setY(y), mid = p.clone().setY(1.4);
    const R = road(g, [P(-19, -13, 0.4), P(-14.5, -11, 6.2), P(-8.4, -8.4, 9.4), P(-2.6, -5.6, 8.2), P(0.2, -3.0, 4.2), P(0.75, -0.9, 0.7), P(1.1, 0.9, 0.06)], 4.4, 1.05, { out: 0, keep: 0.3, wide: (u, tn) => tn.clone().cross(cam.clone().multiplyScalar(0.62).addScaledVector(UP, 0.5).normalize()).normalize() });
    ['#ff3a3a', '#ff9a26', '#ffe23c', '#3fe06c', '#3a98ff', '#9a4cff'].forEach((h, i) => { const w = turn(1.75 + i * 0.56), m = thing(g, 'crystal', [h, '#ffffff', h], 1.5 + (i % 2) * 0.5, i > 1), q = p.clone().addScaledVector(w, 2.0 + (i % 2) * 0.7); stay(g, m, m.scale.x, 0.95, (x) => { m.position.copy(q).addScaledVector(w, 2.2 * x).setY(0.8 + 3.2 * x - 4 * x * x); stand(m, UP.clone().addScaledVector(w, 0.45), cam); }); });
    fx.star(mid, 5.5, ['#ffffff', '#fff6d0', '#ffe23c'], 0.2, 17);
  },
  nyra(g, c, t, p, col) {      // five frozen lines of music across the picture, and one cut that breaks them
    const { fwd, cam } = scene(c, t, p), fx = g.fx, mid = p.clone().addScaledVector(cam, -0.7).setY(2.3), DEEP = ['#4fb8f0', '#ffffff', '#1f6fb0'];
    for (let i = 0; i < 5; i++) { const y = -1.3 + i * 0.65; for (const k of [1, -1]) { const o = mid.clone().add(V(0, y + (k > 0 ? -0.32 : 0.2), 0)).addScaledVector(fwd, k * (0.55 + y * 0.45) + y * 0.42); fx.cutLine(o, o.clone().addScaledVector(slant(fwd, k > 0 ? -0.07 : 0.05), 7.5 * k), 0.8, DEEP, 0.17); } }
    [-5.6, -4.1, -2.7, 2.6, 3.9, 5.4].forEach((a, i) => { const n = thing(g, 'note', col, 1.5, true), q = mid.clone().addScaledVector(fwd, a).addScaledVector(cam, 0.1).setY(1.5 + ((i * 5) % 4) * 0.55); stay(g, n, 1.5, 0.75, (x) => { const f = Math.max(0, x - 0.1); q.y > 0 && n.position.copy(q).addScaledVector(fwd, Math.sign(a) * 2.5 * f).setY(Math.max(0.3, q.y + 2 * f - 12 * f * f)); n.lookAt(n.position.clone().add(cam)); n.rotateZ(f * 6 * Math.sign(a)); }); });
    cut(g, mid.clone().addScaledVector(cam, 0.5), slant(fwd, 1.0), 6.5, 0.62, col, 0.95); fx.shards(mid, 34, 1.7, 0xd6f2ff, col); for (let i = 0; i < 5; i++) { const w = scene(c, t, p).turn(1.7 + i * 0.7), m = thing(g, 'iceshard', col, 1.5 + (i % 2) * 0.5, true), q = p.clone().addScaledVector(w, 1.9 + (i % 2) * 0.8); stay(g, m, m.scale.x, 0.95, () => { m.position.copy(q).setY(0.55); stand(m, UP.clone().addScaledVector(w, 0.35), cam); }); }
  },
  orin(g, c, t, p, col) {      // every door open at once, and a lance of light out of each
    const { turn } = scene(c, t, p), mid = p.clone().setY(1.35), fx = g.fx;
    [2.1, 2.62, 3.14, -2.62, -2.1].forEach((a, i) => { const w = turn(a), s = i % 2 ? 2.5 : 3.0, far = i === 2 ? 3.6 : 4.5, q = p.clone().addScaledVector(w, far).setY(i % 2 ? 4.5 : 1.5), m = thing(g, 'door', col, s, i % 2 === 1); stay(g, m, s, 0.95, (x) => { m.position.copy(q); m.lookAt(p.x, q.y, p.z); tick(m, x + i); }); const d = mid.clone().sub(q).normalize(); fx.beamLine(q.clone().addScaledVector(d, 0.3), mid.clone().addScaledVector(d, 0.8), col[0], 0.5, 0.7, '#ffffff', { bare: true }); });
    },
  noct(g, c, t, p, col) {      // the last eye shuts; one thin line, and what is above it is no longer on what is below
    const { fwd, cam, lens } = scene(c, t, p), fx = g.fx, s = 5.6, e = thing(g, 'eye', col, s), at = p.clone().addScaledVector(cam, -3.4).setY(3.1), d = slant(fwd, 0.2), mid = p.clone().setY(1.5);
    stay(g, e, s, 0.72, (x) => { e.position.copy(at); e.lookAt(lens.x, 1.6, lens.z); const shut = x < 0.05 ? 0.62 : Math.max(0.03, 0.62 - (x - 0.05) * 3.4); e.scale.set(s, s * shut, s); });
    cut(g, mid.clone().addScaledVector(cam, -0.4), d, 16, 0.075, ['#d8fff6', '#ffffff', '#3fb8a4'], 1.05); fx.ring(mid, 0.6, 5, 0.5, col[0], cam, 0.08);
  },
  mika(g, c, t, p, col) {      // six silver crescents cross where they stand, under two moons
    const { fwd, cam, lens } = scene(c, t, p), fx = g.fx, mid = p.clone().setY(1.6), SILVER = ['#ececf0', '#ffffff', '#a2a2b0'];
    for (const [a, y, s] of [[-3.4, 4.2, 4.4], [3.3, 3.5, 3.4]]) { const m = thing(g, 'moon', col, s), q = p.clone().addScaledVector(cam, -6).addScaledVector(fwd, a).setY(y); stay(g, m, s, 1.05, (x) => { m.position.copy(q).setY(y + 0.8 * x); m.lookAt(lens); }); }
    for (let i = 0; i < 6; i++) { const R = 3.6 + (i % 2) * 0.8, a = i / 6 * TAU + 0.3, m = mesh(GEO.cut(2.5, 0.2), mat('cut', SILVER), 5), h = new THREE.Group(), spin = new THREE.Group(); m.scale.setScalar(R); m.position.x = -R * 0.9; spin.add(m); h.add(spin); h.position.copy(mid).addScaledVector(cam, -0.5 - 0.1 * i); h.lookAt(lens.x, mid.y, lens.z); spin.rotation.z = a; g.scene.add(h); fx.open(0.55 + i * 0.03, (f) => { m.material.userData.age(f * f); m.scale.setScalar(R * (0.96 + 0.12 * f)); }, () => g.scene.remove(h)); }
  },
  coda(g, c, t, p, col) {      // the music stops: two crimson curtains run together behind them
    const { fwd, cam, turn } = scene(c, t, p), W = 7.2, H = 7.6, face = Math.atan2(cam.x, cam.z);
    for (const k of [1, -1]) {
      const G = new THREE.Group(), a = new THREE.Mesh(cloth(), flatM('#a8123c')), b = new THREE.Mesh(cloth(), flatM('#f0b83a')), at = p.clone().addScaledVector(cam, -3.0); a.scale.set(W, H, 9); b.scale.set(W, 0.34, 9.6); b.position.set(0, -H / 2 + 0.36, 0.05); G.add(a, b); G.rotation.y = face; g.scene.add(G);
      const go = (x) => { const gap = 0.95 * (1 - ease(clamp((x - 0.06) / 0.4))), up = Math.max(0, x - 0.95) * 30; G.position.copy(at).addScaledVector(fwd, k * (W / 2 + gap)).setY(H / 2 + up); a.scale.x = b.scale.x = W * (1 + 0.012 * S(x * 14)); }; go(0); g.each(1.2, go, () => g.scene.remove(G));
    }
    for (let i = 0; i < 4; i++) { const r = thing(g, 'ribbon', col, 2.2, i > 1), a0 = 1.2 + i * 1.2; stay(g, r, 2.2, 0.85, (x) => { const w = turn(a0 + x * 3.2), v = turn(a0 + x * 3.2 + 1.57); r.position.copy(p).addScaledVector(w, 1.7).setY(0.9 + i * 0.55); r.lookAt(r.position.clone().add(v)); tick(r, x + i); }); }
    for (let i = 0; i < 4; i++) cut(g, p.clone().setY(1.5).addScaledVector(cam, -0.5 - 0.1 * i), slant(fwd, 0.35 + i * 0.78), 4.6, 0.17, col, 0.7);
  },
};
