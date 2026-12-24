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
  // sword: the blade upright before the face, swept out to the side, levelled at them
  swA: { hy: -0.02, twist: 10, bend: -4, head: -6, aR: [96, -24, 108], aL: [84, -34, 116], lL: [6, 12, 12], lR: [-8, 14, 12] },
  swB: { hy: -0.12, twist: 58, bend: 6, head: -50, aR: [40, 86, 6], aL: [30, 10, 96], lL: [30, 38, 12], lR: [-30, 36, 14] },
  swC: { hy: -0.16, twist: -46, bend: 10, head: 36, aR: [90, 6, 2], aL: [-44, 34, 70], lL: [-28, 30, 12], lR: [44, 48, 12] },
  // great: the point driven into the floor, both hands on it; heaved up over the head
  grA: { hy: -0.14, bend: 26, head: -8, aR: [54, -20, 40], aL: [54, -20, 40], lL: [16, 34, 18], lR: [-8, 30, 18] },
  grB: { hy: 0.06, bend: -26, head: 18, aR: [176, -6, 26], aL: [176, -6, 26], lL: [12, 14, 18], lR: [-14, 14, 18] },
  // quick-draw: low and still, the hand on the hilt
  iaA: { hy: -0.3, twist: 66, bend: 30, head: -48, aR: [26, -56, 84], aL: [4, 6, 92], lL: [56, 72, 12], lR: [-42, 62, 14] },
  // pole: turned overhead, planted
  poA: { hy: 0.04, twist: -20, bend: -8, head: 14, aR: [168, 22, 30], aL: [120, -10, 70], lL: [10, 14, 12], lR: [-12, 14, 12] },
  poB: { hy: -0.08, twist: 24, bend: 2, aR: [66, 30, 54], aL: [-20, 40, 50], lL: [22, 26, 16], lR: [-22, 26, 16] },
  // caster: off the floor, arms open; gathered; let go
  caA: { hy: 0.34, bend: -20, head: 22, aL: [36, 82, 26], aR: [36, 82, 26], lL: [16, 44, 6], lR: [-14, 60, 6] },
  caB: { hy: 0.42, bend: 12, head: -10, aL: [78, -30, 96], aR: [78, -30, 96], lL: [30, 62, 6], lR: [-6, 74, 6] },
  caC: { hy: 0.36, bend: -14, head: 10, aL: [128, 40, 14], aR: [128, 40, 14], lL: [8, 34, 8], lR: [-22, 50, 8] },
  // fist: knuckles into the palm, then the roar
  fiA: { hy: -0.06, bend: 12, head: -12, aL: [72, -36, 98], aR: [72, -36, 98], lL: [14, 22, 20], lR: [-14, 22, 20] },
  fiB: { hy: -0.12, bend: -20, head: 20, aL: [18, 74, 104], aR: [18, 74, 104], lL: [20, 36, 26], lR: [-20, 36, 26] },
  // kick: on one leg, the other high
  kiA: { hy: 0.02, twist: -14, bend: 4, aL: [70, 20, 92], aR: [40, 34, 100], lL: [0, 10, 8], lR: [88, 116, 6] },
  kiB: { hy: 0.02, twist: -40, bend: -26, aL: [40, 40, 60], aR: [-30, 50, 50], lL: [-4, 12, 8], lR: [128, 12, 4] },
  // palm: a slow circle of the arms, sinking
  paA: { hy: -0.08, twist: 34, bend: 0, aR: [140, 30, 40], aL: [36, -20, 80], lL: [24, 32, 16], lR: [-20, 30, 16] },
  paB: { hy: -0.2, twist: -34, bend: 6, aL: [140, 30, 40], aR: [36, -20, 80], lL: [-20, 44, 18], lR: [30, 50, 18] },
  // beast: on all fours, then the howl
  beA: { hy: -0.5, bend: 74, head: -52, aL: [92, 16, 12], aR: [88, 18, 12], lL: [86, 118, 18], lR: [40, 112, 18] },
  beB: { hy: -0.12, bend: -30, head: 44, aL: [-24, 58, 70], aR: [-24, 58, 70], lL: [26, 48, 20], lR: [-16, 48, 20] },
  // brawl: beats the chest
  brA: { hy: -0.1, bend: -12, head: 12, twist: 14, aL: [44, -22, 132], aR: [30, 60, 96], lL: [18, 30, 26], lR: [-14, 30, 26] },
  brB: { hy: -0.1, bend: -12, head: 12, twist: -14, aR: [44, -22, 132], aL: [30, 60, 96], lL: [18, 30, 26], lR: [-14, 30, 26] },
  // gun: hat brim down, then both hands out
  guA: { hy: -0.02, twist: 26, bend: 10, head: -14, aL: [130, -30, 118], aR: [8, 22, 60], lL: [14, 16, 14], lR: [-16, 18, 14] },
  guB: { hy: -0.12, twist: -16, bend: 4, aR: [90, -4, 2], aL: [84, -28, 18], lL: [24, 34, 16], lR: [-26, 32, 16] },
  // sweep and throw: a dancer's turn, the arm drawn far back
  swpA: { hy: 0.04, twist: 30, bend: -8, head: 8, aR: [150, 34, 20], aL: [20, 78, 20], lL: [6, 10, 6], lR: [-26, 40, 6] },
  thA: { hy: -0.1, twist: 64, bend: -6, head: -46, aR: [-30, 60, 70], aL: [84, 10, 10], lL: [40, 42, 10], lR: [-30, 34, 12] },
  // twin blades crossed, then thrown wide
  twA: { hy: -0.12, bend: 14, aL: [84, -44, 60], aR: [84, -44, 60], lL: [24, 36, 14], lR: [-22, 34, 14] },
  twB: { hy: -0.08, bend: -16, aL: [58, 88, 8], aR: [58, 88, 8], lL: [22, 30, 20], lR: [-22, 30, 20] },
  // the cannon arm: braced, shoulder behind it
  haA: { hy: -0.2, twist: 40, bend: 14, head: -30, aR: [60, 6, 70], aL: [70, -40, 80], lL: [36, 50, 18], lR: [-34, 46, 18] },
  haB: { hy: -0.22, twist: -30, bend: 8, head: 20, aR: [94, 2, 2], aL: [78, -30, 40], lL: [-26, 40, 18], lR: [44, 56, 18] },
  // the leap before the closing blow, and the closing blows
  leap: { hy: 1.35, bend: -28, head: 16, aR: [186, 6, 40], aL: [150, 30, 50], lL: [62, 104, 10], lR: [10, 92, 10] },
  slam: { hy: -0.42, bend: 52, head: -30, twist: -14, aR: [58, -10, 6], aL: [-40, 46, 44], lL: [88, 122, 12], lR: [-26, 96, 12] },
  slam2: { hy: -0.36, bend: 50, head: -28, aR: [58, -14, 8], aL: [58, -14, 8], lL: [80, 112, 14], lR: [-24, 88, 14] },
  hover: { hy: 0.95, bend: -16, head: 6, aL: [150, 46, 16], aR: [150, 46, 16], lL: [10, 40, 8], lR: [-16, 56, 8] },
  thrust: { hy: 0.2, bend: 26, head: -14, aL: [88, -6, 4], aR: [88, -6, 4], lL: [-20, 30, 10], lR: [40, 60, 10] },
  lunge: { hy: -0.3, twist: -64, bend: 26, head: 40, aR: [94, 4, 2], aL: [-50, 40, 30], lL: [-52, 16, 10], lR: [74, 86, 10] },
  cutout: { hy: -0.26, twist: -78, bend: 14, head: 56, aR: [70, 84, 2], aL: [-30, 36, 40], lL: [-46, 24, 14], lR: [62, 72, 14] },
};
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
const CLOSE = { sword: ['leap', 'cutout'], iai: ['iaA', 'cutout'], great: ['leap', 'slam2'], spear: ['leap', 'lunge'], twin: ['leap', 'cutout'], caster: ['hover', 'thrust'], palm: ['hover', 'thrust'], fist: ['leap', 'slam'], brawl: ['leap', 'slam2'], hammer: ['haA', 'haB'], claw: ['leap', 'slam2'], kick: ['leap', 'slam'], gun: ['guA', 'guB'], sweep: ['swpA', 'cutout'], throw: ['thA', 'lunge'] };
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
// where the lens stands when the last blast lands: skills.js keeps big things off the line from here to the one who is hit
export function hitLens(c, foe, tall, k = 0) {
  const f = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), side = [...c.hero.id].reduce((n, q) => n + q.charCodeAt(0), 0) % 2 ? 1 : -1, r = V(f.z * side, 0, -f.x * side), sep = Math.max(3, c.dist(foe)), D = Math.min(12, (tall ? 6.4 : 3.6) + sep * 0.4) + 0.5 * k;
  return c.pos.clone().lerp(foe.pos, 0.5).addScaledVector(r, D).addScaledVector(f, -sep * 0.2).setY(c.pos.y + 0.8);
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
  if (t > T2 - 0.52 && t < T2 - 0.02) { const k = (t - T2 + 0.52) / 0.5; const near = c.dist(cine.foe || cine.who) < 3.6; return { id: 'blow', want: at((near ? 0.5 : 2.9) * big, (near ? 3.2 : 1.6) - 0.5 * k, 0.45 + up * 0.35), look: mid.clone().setY(c.pos.y + Math.max(0.75, hy - 0.52)), fov: 37 }; }      // the closing blow, from the floor
  if (t >= T2 - 0.02 && t < T2 + 0.36) {      // the last blast lands: from the ground, beside the two of them (it was seen from 17 m up, with the hero a speck)
    const foe = cine.foe || cine.who, tall = cine.shot === 'tall', want = hitLens(c, foe, tall, (t - T2 + 0.02) / 0.38);
    return { id: 'hit', want, look: c.pos.clone().lerp(foe.pos, 0.5).setY(c.pos.y + (tall ? 2.9 : 1.7)), fov: tall ? 60 : 52 };
  }
  if (t > T2 + 0.2) { const k = Math.min(1, (t - T2 - 0.36) / 0.4), foe = (cine.foe || cine.who).pos, far = Math.max(5, c.dist(cine.foe || cine.who)); return { id: 'end', want: at((-2.3 - 0.5 * k) * big, 1.55, 0.65 + up * 0.3), look: far > 5 ? foe.clone().lerp(c.pos, 0.25).add(V(0, 2.0, 0)) : at(6, 0, 2.0), fov: 60 }; }      // what they did, with them in front of it
  return null;
}
