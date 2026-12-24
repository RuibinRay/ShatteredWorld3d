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

export const ENDS = {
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
