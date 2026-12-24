// ult.js: how an ultimate is acted and filmed (Ray, 2026-12-22: "improve ... ult animations"). Until now all 65 heroes
// opened with the same three poses in front of the same still camera, then became a speck in the wide shot.
//   ultMoves(hero): the hero's own keys. An opening by the way they fight (15 of them), then their own four blows of
//   J J J J while the disaster runs, then a leap and the closing blow, timed to land on the last blast.
//   ultCam(cine, now): which shot the camera is on. Opening: a low push-in, the other side, the face. While the disaster
//   runs: the wide shot, one cut behind the hero's shoulder looking at it, and one cut to the closing blow.
// Body movement only: no circles are drawn round a caster (Ray's rule).
import * as THREE from 'three';
import { POSES, comboFor } from './figure.js';

export const T1 = 1.25, T2 = 2.6;
const P = {
  // (Ray, 2026-12-24) written again to the rules of poses.js: + twist brings the right shoulder forward, a raised arm is aimed from the way the hero faces
  // sword: the blade upright before the face, swept out to the side, levelled at them
  swA: { hy: -0.03, twist: 4, bend: -2, nod: 6, aR: [48, -24, 104], wR: 48, aL: [46, -28, 104], lL: [6, 14, 12], lR: [-8, 14, 12] },
  swB: { hy: -0.14, twist: -52, bend: 6, aR: [54, 78, 8], wR: 82, rR: -60, aL: [62, -10, 84], lL: [34, 42, 12], lR: [-30, 36, 14] },
  swC: { hy: -0.2, twist: 46, bend: 10, aR: [90, -8, 2], wR: 86, aL: [-40, 34, 70], lR: [48, 54, 10], lL: [-34, 26, 13] },
  // great: the point driven into the floor, both hands on it; heaved up over the head
  grA: { hy: -0.1, bend: 12, nod: 10, aR: [84, -18, 46], wR: 214, aL: [82, -20, 48], lL: [16, 30, 18], lR: [-8, 28, 18] },
  grB: { hy: 0.05, bend: -20, nod: -10, aR: [160, -6, 30], wR: 88, aL: [158, -10, 34], lL: [12, 14, 18], lR: [-14, 14, 18] },
  // quick-draw: low and still, the hand on the hilt
  iaA: { hy: -0.32, twist: 46, bend: 28, sheath: true, aR: [38, -52, 64], rR: 84, wR: 6, aL: [-4, 12, 84], lR: [60, 82, 12], lL: [-38, 58, 14] },
  // pole: turned overhead, planted
  poA: { hy: 0.04, twist: -14, bend: -8, nod: -12, one: true, aR: [158, 8, 30], wR: 6, aL: [96, 60, 30], lL: [10, 14, 12], lR: [-12, 14, 12] },
  poB: { hy: -0.08, twist: -18, bend: 0, one: true, aR: [58, 34, 62], wR: 22, aL: [6, 48, 96], tL: 50, lL: [22, 28, 16], lR: [-22, 28, 16] },
  // caster: off the floor, arms open; gathered; let go
  caA: { hy: 0.34, bend: -20, nod: -14, aL: [36, 82, 26], aR: [36, 82, 26], rL: -60, rR: -60, wR: 60, lL: [16, 44, 6], lR: [-14, 60, 6] },
  caB: { hy: 0.42, bend: 14, nod: 6, aL: [66, -34, 102], aR: [66, -34, 102], tL: 24, tR: 24, wR: 46, lL: [34, 66, 6], lR: [-2, 78, 6] },
  caC: { hy: 0.36, bend: -14, nod: -8, aL: [126, 34, 12], aR: [126, 34, 12], ...{ rL: 90, fL: -70, rR: 90, fR: -70 }, wR: 40, lL: [8, 34, 8], lR: [-22, 50, 8] },
  // fist: knuckles into the palm, then the roar
  fiA: { hy: -0.06, bend: 10, nod: 8, aL: [58, -36, 104], tL: 44, aR: [58, -36, 104], tR: 44, lL: [14, 22, 20], lR: [-14, 22, 20] },
  fiB: { hy: -0.14, bend: -20, nod: -20, aL: [2, 80, 112], tL: -88, aR: [2, 80, 112], tR: -88, lL: [20, 38, 26], lR: [-20, 38, 26] },
  // kick: on one leg, the other high
  kiA: { hy: 0.02, twist: -18, bend: 4, aL: [70, 8, 96], aR: [40, 20, 108], lL: [0, 12, 8], lR: [92, 120, 6] },
  kiB: { hy: 0.02, twist: -34, hip: 44, bend: -26, aL: [46, 30, 80], aR: [-30, 50, 50], lL: [-4, 14, 8], lR: [130, 8, 4] },
  // palm: a slow circle of the arms, sinking
  paA: { hy: -0.1, twist: 26, bend: 0, aR: [138, 12, 40], rR: 60, fR: -40, aL: [30, -18, 84], rL: -50, lL: [-22, 32, 16], lR: [28, 36, 16] },
  paB: { hy: -0.22, twist: -26, bend: 6, aL: [138, 12, 40], rL: 60, fL: -40, aR: [30, -18, 84], rR: -50, lL: [34, 52, 18], lR: [-24, 46, 18] },
  // beast: on all fours, then the howl
  beA: { hy: -0.42, bend: 70, nod: -46, aL: [40, 14, 12], aR: [44, 18, 14], wL: 60, wR: 60, lL: [70, 104, 18], lR: [30, 100, 18] },
  beB: { hy: -0.14, bend: -30, nod: -36, aL: [-24, 58, 70], aR: [-24, 58, 70], wL: 60, wR: 60, lL: [26, 50, 20], lR: [-16, 50, 20] },
  // brawl: beats the chest
  brA: { hy: -0.12, bend: -12, nod: -8, twist: -16, aL: [34, -34, 128], tL: 50, aR: [30, 64, 96], lL: [18, 32, 26], lR: [-14, 32, 26] },
  brB: { hy: -0.12, bend: -12, nod: -8, twist: 16, aR: [34, -34, 128], tR: 50, aL: [30, 64, 96], lL: [18, 32, 26], lR: [-14, 32, 26] },
  // gun: hat brim down, then both hands out
  guA: { hy: -0.02, twist: -22, bend: 8, nod: 16, aL: [112, -22, 132], aR: [6, 20, 56], lL: [14, 16, 14], lR: [-16, 18, 14] },
  guB: { hy: -0.14, twist: 10, bend: 6, aR: [90, -9, 2], aL: [84, -30, 22], lR: [28, 38, 14], lL: [-26, 32, 16] },
  // sweep and throw: a dancer's turn, the arm drawn far back
  swpA: { hy: 0.04, twist: -20, bend: -8, nod: -8, aR: [148, 30, 20], wR: 70, aL: [24, 80, 18], lL: [4, 8, 6], lR: [-30, 46, 6] },
  thA: { hy: -0.12, twist: -66, bend: -8, aR: [20, 76, 84], tR: -40, wR: 50, aL: [88, -8, 10], lL: [38, 42, 10], lR: [-30, 34, 12] },
  // twin blades crossed, then thrown wide
  twA: { hy: -0.14, bend: 14, aL: [78, -46, 72], aR: [78, -46, 72], wL: 60, wR: 60, lL: [26, 38, 14], lR: [-22, 36, 14] },
  twB: { hy: -0.1, bend: -14, nod: -10, aL: [60, 84, 8], aR: [60, 84, 8], wL: 84, wR: 84, lL: [24, 34, 20], lR: [-22, 34, 20] },
  // the cannon arm: drawn back, then braced and fired with the other hand on it
  haA: { hy: -0.22, twist: -46, bend: 10, aR: [6, 16, 96], aL: [76, -14, 40], lL: [36, 50, 18], lR: [-34, 46, 18] },
  haB: { hy: -0.26, twist: 34, bend: 12, aR: [92, -9, 2], aL: [74, -42, 56], tL: 20, lR: [48, 60, 16], lL: [-36, 36, 18] },
  // the leap before the closing blow, and the closing blows
  leap: { hy: 1.35, bend: -26, nod: 14, aR: [164, 4, 62], wR: 8, aL: [152, 8, 66], lL: [66, 108, 10], lR: [14, 96, 10] },
  chop: { hy: -0.36, twist: 40, bend: 40, nod: -16, aR: [40, -26, 8], wR: 82, rR: -34, aL: [-30, 38, 60], lR: [84, 116, 12], lL: [-34, 86, 14] },
  slam: { hy: -0.44, bend: 48, nod: -24, twist: 30, aR: [46, -6, 6], wR: 78, aL: [-38, 44, 50], lL: [88, 124, 12], lR: [-24, 100, 12] },
  slam2: { hy: -0.38, bend: 48, nod: -22, aR: [48, -10, 10], wR: 88, aL: [46, -14, 14], wL: 80, lL: [80, 114, 14], lR: [-22, 92, 14] },
  hover: { hy: 0.95, bend: -16, nod: -4, aL: [150, 36, 16], aR: [150, 36, 16], wR: 60, lL: [14, 44, 8], lR: [-14, 60, 8] },
  thrust: { hy: 0.22, pitch: 12, bend: 16, aL: [80, -10, 4], aR: [80, -10, 4], ...{ rL: 90, fL: -70, rR: 90, fR: -70 }, wR: 80, lL: [-22, 34, 10], lR: [36, 60, 10] },
  lunge: { hy: -0.32, twist: 52, bend: 22, aR: [86, -4, 0], wR: 84, aL: [-60, 32, 24], lR: [72, 78, 9], lL: [-46, 12, 12] },
  cutout: { hy: -0.28, twist: -58, bend: 10, aR: [80, 80, 4], wR: 84, rR: 74, aL: [-26, 26, 70], lR: [64, 72, 12], lL: [-44, 20, 14] },
};
export const ULTP = P;
const turn = (p, deg) => Object.assign({}, p, { yaw: deg });
// [when, pose, spring rate]. The opening, by the way the hero fights
const OPEN = {
  sword: [[0, P.swA, 16], [0.55, P.swB, 26], [0.92, P.swC, 34]], iai: [[0, P.iaA, 10], [0.95, POSES.iaw, 26]], great: [[0, P.grA, 18], [0.62, P.grB, 14], [1.0, P.swC, 26]],
  spear: [[0, turn(P.poA, 0), 24], [0.2, turn(P.poA, 360), 14], [0.8, P.poB, 34]], twin: [[0, P.twA, 20], [0.6, P.twB, 34]],
  caster: [[0, P.caA, 9], [0.55, P.caB, 14], [0.95, P.caC, 22]], palm: [[0, P.paA, 11], [0.5, P.paB, 11], [0.95, POSES.pmw || P.paA, 24]],
  fist: [[0, P.fiA, 26], [0.3, P.fiB, 20], [0.95, POSES.a1w, 28]], brawl: [[0, P.brA, 26], [0.24, P.brB, 26], [0.48, P.brA, 26], [0.72, P.fiB, 22]], hammer: [[0, P.haA, 16], [0.8, P.haB, 28]],
  claw: [[0, P.beA, 18], [0.5, P.beB, 24]], kick: [[0, P.kiA, 18], [0.5, P.kiB, 24], [0.95, P.kiA, 24]], gun: [[0, P.guA, 16], [0.8, P.guB, 40]],
  sweep: [[0, turn(P.swpA, 0), 24], [0.15, turn(P.swpA, 360), 11], [0.85, P.thA, 24]], throw: [[0, P.guA, 16], [0.55, P.thA, 24]],
};
// the closing blow: how they gather for it and how it lands
const CLOSE = { sword: ['leap', 'chop'], iai: ['iaA', 'cutout'], great: ['leap', 'slam2'], spear: ['leap', 'lunge'], twin: ['leap', 'twB'], caster: ['hover', 'thrust'], palm: ['hover', 'thrust'], fist: ['leap', 'slam'], brawl: ['leap', 'slam2'], hammer: ['haA', 'haB'], claw: ['leap', 'slam2'], kick: ['leap', 'slam'], gun: ['guA', 'guB'], sweep: ['swpA', 'cutout'], throw: ['thA', 'lunge'] };
const cache = new Map();
export function ultMoves(hero) {
  if (cache.has(hero.id)) return cache.get(hero.id);
  const m = OPEN[hero.melee] ? hero.melee : 'sword', keys = OPEN[m].slice(), pose = (p) => (typeof p === 'string' ? POSES[p] : p), bow = hero.weapon === 'bow';
  if (bow) { keys.length = 0; keys.push([0, POSES.bowup, 14], [0.8, POSES.bowdraw, 26]); }
  // while the disaster runs: a caster works it with both hands; everyone else runs through their own four blows
  if (m === 'caster' || m === 'palm') [P.caC, P.caB, P.caA, P.caB, P.caC].forEach((p, i) => keys.push([T1 + 0.1 + i * 0.4, m === 'palm' && i % 2 ? P.paB : p, 12]));
  else if (bow) for (let k = 0; k < 4; k++) keys.push([T1 + 0.1 + k * 0.5, POSES.bowup, 22], [T1 + 0.36 + k * 0.5, POSES.bowdraw, 30]);
  else comboFor(hero, !['none', 'gauntlet', 'tonfa', 'puppet', 'bell', 'mecharm'].includes(hero.weapon)).slice(0, 4).forEach((b, i) => { const at = T1 + 0.08 + i * 0.5; keys.push([at, pose(b[0]), 26], [at + 0.2, pose(b[1]), 46]); });
  const [a, b] = bow ? ['bowup', 'bowdraw'] : CLOSE[m], g = (n) => P[n] || POSES[n];
  keys.push([T1 + T2 - 0.58, g(a), 24], [T1 + T2 - 0.24, g(b), 46]);      // up, then down on them while the camera is on it
  cache.set(hero.id, keys); return keys;
}

// the shot the camera is on, or null for the wide shot. cine: { who, cast, foe, t0, wide }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lift = (c) => Math.max(0, (c.fig.cur && c.fig.cur.hy) || 0);
const sideOf = (c) => ([...c.hero.id].reduce((n, q) => n + q.charCodeAt(0), 0) % 2 ? 1 : -1);
// where the lens stands when the last blast lands: skills.js keeps big things off the line from here to the one who is hit
export function hitLens(c, foe, tall, k = 0) {
  const f = c.dirTo ? c.dirTo(foe.pos).setY(0).normalize() : V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), side = sideOf(c), r = V(f.z * side, 0, -f.x * side), sep = Math.max(2.6, c.dist(foe)), D = Math.min(12, (tall ? 7.2 : 5.3) + sep * 0.26) + 0.5 * k;
  return c.pos.clone().lerp(foe.pos, 0.6).addScaledVector(r, D).addScaledVector(f, -sep * 0.2).setY(c.pos.y + 0.8);
}
// how close the caster comes for the last blow. Whoever throws, shoots or calls stays a few metres off, and so does everyone with a giant about to land
const NEAR_BY = { caster: 4.6, gun: 5, throw: 4.6, palm: 3.4, sweep: 3.2, hammer: 3.6, spear: 3.2, great: 3.2 }, NEAR_ID = { yara: 6, ivo: 6.4, bando: 5.6, nami: 5.2, taro: 5.4, maren: 5, slick: 5, hex: 5 };
export const closeTo = (c, theme) => NEAR_ID[c.hero.id] || Math.max(theme === 'giant' || theme === 'meteor' ? 4.6 : theme === 'storm' || theme === 'flood' ? 4 : 0, NEAR_BY[c.hero.melee] || 2.7);
// while the disaster runs (until 2026-12-24 it was filmed from 17 m off, the fighters specks on a dark floor): from the floor,
// beside and a little behind the caster, who stands large on one side; the one who is hit is in the middle, and it towers over both
const SHOTS = { tall: [6.4, 0.44, 0.75, 64], mid: [5.6, 0.42, 1.9, 54], high: [6.4, 0.46, 1.25, 58] };
function heightAt(cine, t, off = 0) {
  const c = cine.cast || cine.who, foe = cine.foe || cine.who; if (!cine.h0) { cine.h0 = c.pos.clone(); cine.f0 = foe.pos.clone().sub(c.pos).setY(0); if (cine.f0.lengthSq() < 0.01) cine.f0.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); cine.f0.normalize(); }
  const H = cine.h0, f = cine.f0, side = sideOf(c), r = V(f.z * side, 0, -f.x * side), sep = Math.max(2.5, Math.min(18, H.distanceTo(foe.pos))), [R0, Rk, y, v] = SHOTS[cine.shot] || SHOTS.high, R = R0 + Rk * sep, a = (44 + 14 * t) / 57.3 + off;
  const M = H.clone().lerp(foe.pos, 0.6).setY(H.y), want = M.clone().addScaledVector(f, -Math.cos(a) * R).addScaledVector(r, Math.sin(a) * R).setY(H.y + y);
  return { id: 'height', want, M, R, fov: v, near: Math.max(3, Math.hypot(want.x - H.x, want.z - H.z)), y };
}
export function heightCam(cine, t, free) {
  let q = heightAt(cine, t); if (free) { if (cine.off === undefined) { cine.off = 0; for (let k = 1; k < 15 && !(free(q.want) && free(heightAt(cine, 1.4, cine.off).want)); k++) { cine.off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.24; q = heightAt(cine, t, cine.off); } } q = heightAt(cine, t, cine.off); }
  const p = q.fov / 2 / 57.3 - Math.atan(q.y / q.near) - 0.06, d = q.M.clone().sub(q.want).setY(0).normalize(); q.look = q.want.clone().addScaledVector(d, 10).add(V(0, 10 * Math.tan(p), 0)); return q;      // the feet of the nearer one stand on the lower edge; the rest of the picture is for what comes down
}
// the lens of the shot of the last blow, known from the start: where the hero will stand by then
export function endLens(cine) { const c = cine.cast || cine.who, foe = cine.foe || cine.who; if (!cine.h0) heightAt(cine, 0); const gap = Math.min(cine.gap || 3, cine.h0.distanceTo(foe.pos)), at = foe.pos.clone().addScaledVector(cine.f0, -gap); return { at, lens: hitLens({ hero: c.hero, pos: at, yaw: c.yaw, dirTo: () => cine.f0.clone(), dist: () => gap }, foe, cine.shot === 'tall') }; }
// is something r wide at q out of the way in every shot of an ultimate: off the lens, and not between it and either of them?
export function offLens(cine, q, r) {
  if (!cine || !cine.wide) return true; const F = (cine.foe || cine.who).pos, { at, lens } = endLens(cine), h = (t) => heightAt(cine, t, cine.off || 0).want;
  for (const [l, p] of [[h(0.1), F], [h(1.4), F], [h(0.7), cine.h0], [lens, F]]) { const dx = p.x - l.x, dz = p.z - l.z, n = dx * dx + dz * dz || 0.01, k = Math.max(0, Math.min(1, ((q.x - l.x) * dx + (q.z - l.z) * dz) / n)); if (k < 0.88 && Math.hypot(l.x + dx * k - q.x, l.z + dz * k - q.z) < r) return false; }
  return Math.hypot(q.x - at.x, q.z - at.z) > Math.min(r, 2.2);
}
export function ultCam(cine, now) {
  const c = cine.cast || cine.who, t = now - (cine.t0 ?? now), f = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), side = [...c.hero.id].reduce((n, q) => n + q.charCodeAt(0), 0) % 2 ? 1 : -1, r = V(f.z * side, 0, -f.x * side), at = (a, b, y) => c.pos.clone().addScaledVector(f, a).addScaledVector(r, b).add(V(0, y, 0)), up = lift(c), big = c.hero.look && c.hero.look.build === 'heavy' ? 1.15 : 1;
  // the shots follow the head and the middle of the body as posed: a hero on all fours was out of the picture
  const hb = c.fig.b && c.fig.b.head, hd = hb ? hb.getWorldPosition(V(0, 0, 0)) : c.pos.clone().setY(c.pos.y + 1.6), mid = V((hd.x + c.pos.x) / 2, 0, (hd.z + c.pos.z) / 2), hy = hd.y - c.pos.y;
  if (!cine.wide) {
    if (t < 0.5) { const k = t / 0.5; return { id: 'low', want: at((2.75 - 0.45 * k) * big, 1.25 - 0.3 * k, 0.4 + up * 0.6), look: mid.clone().setY(c.pos.y + Math.max(0.62, hy * 0.62)), fov: 42 }; }      // from the floor, coming in
    if (t < 0.92) { const k = (t - 0.5) / 0.42; return { id: 'side', want: at((1.3 + 0.4 * k) * big, -2.2 * big, 1.5 + up), look: mid.clone().setY(c.pos.y + Math.max(0.6, hy * 0.68)), fov: 40 }; }       // the other side
    return { id: 'face', want: hd.clone().addScaledVector(f, 1.7 * big).addScaledVector(r, 0.5).add(V(0, 0.1, 0)), look: hd.clone().add(V(0, 0.02, 0)), fov: 27 };
  }
  if (t > 1.45 && t < 1.95) return { id: 'back', want: at(-2.7 * big, 1.25, 1.0 + up), look: c.dist(cine.foe || cine.who) > 4.5 ? (cine.foe || cine.who).pos.clone().add(V(0, 3.1, 0)) : at(7, 0, 2.4), fov: 62 };      // over the shoulder, at what they have made
  if (t > T2 - 0.52 && t < T2 - 0.02) { const k = (t - T2 + 0.52) / 0.5; return { id: 'blow', want: at((1.3 - 0.5 * k) * big, 3.2 - 0.35 * k, 0.45 + up * 0.35), look: mid.clone().setY(c.pos.y + Math.max(0.75, hy - 0.52)), fov: 37 }; }      // the closing blow, from the floor
  if (t >= T2 - 0.02 && t < T2 + 0.36) {      // the last blast lands: from the ground, beside the two of them (it was seen from 17 m up, with the hero a speck)
    const foe = cine.foe || cine.who, tall = cine.shot === 'tall', want = hitLens(c, foe, tall, (t - T2 + 0.02) / 0.38);
    return { id: 'hit', want, look: c.pos.clone().lerp(foe.pos, 0.6).setY(c.pos.y + (tall ? 3.5 : 2.15)), fov: tall ? 62 : 52 };
  }
  if (t > T2 + 0.2) { const k = Math.min(1, (t - T2 - 0.36) / 0.4), foe = (cine.foe || cine.who).pos, far = Math.max(5, c.dist(cine.foe || cine.who)); return { id: 'end', want: at((-2.3 - 0.5 * k) * big, 1.55, 0.65 + up * 0.3), look: far > 5 ? foe.clone().lerp(c.pos, 0.25).add(V(0, 2.0, 0)) : at(6, 0, 2.0), fov: 60 }; }      // what they did, with them in front of it
  return null;
}
