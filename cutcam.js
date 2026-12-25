// cutcam.js (2026-12-22, Ray: "Pull it back"): when a skill cuts a building the skill camera steps back and turns just far
// enough that the cut, the block above it and the fighters are all in the picture, holds while the block slides off, and
// eases in again. When the wall is beside the fighters, straight back would put that house in front of them: the camera
// swings round to the nearest side from which everybody is seen. The stage says where the cut is (stages.js, `shot`); game.js asks here for the place to stand.
import * as THREE from 'three';
import { planeY } from './cutfx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LEAST = 0.9, MOST = 2.1, AFTER = 0.3, EASE = 0.5, MAXBACK = 11, TURN = 0.75;
// how fast the camera may go round the fighters (radians a second), how fast the view may turn (degrees a second), and how much
// longer the way back takes for each radian it went round
export const ROUND = 4, SPIN = 230, BACK = 0.45;

// how much of the pull is on, 0 to 1. It lasts until the block that was cut off has come down (0.7 s for a cottage's roof,
// 1.7 s for a tower's top), and a moment more
export function pullK(shot, now, slabs) {
  const e = now - shot.t; if (e < 0) return 0;
  const s = slabs.find((q) => q.b === shot.b); if (s) { shot.last = now; (shot.block ||= V()).copy(s.ctr).add(s.off); shot.block.y = Math.max(1, Math.min(shot.block.y, planeY(shot.plane, shot.b.x, shot.b.z) + 1.5)); }      // of a tower's top only the lower end: its middle is so high that the fighters became specks
  const end = Math.max(LEAST, Math.min(MOST, (shot.last ? shot.last - shot.t : 0) + AFTER)); const ease = EASE + Math.abs(shot.a || 0) * BACK; return e < end ? 1 : e > end + ease ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * (e - end) / ease);
}

// what has to be seen of a cut from here: both ends of its line and the block above it, on its way down too
export function cutPoints(shot, from) {
  const b = shot.b, dx = b.x - from.x, dz = b.z - from.z, L = Math.hypot(dx, dz) || 1, w = Math.min(5, b.rad * 0.8), sx = -dz / L * w, sz = dx / L * w, y = planeY(shot.plane, b.x, b.z);
  return [V(b.x + sx, Math.max(0.3, planeY(shot.plane, b.x + sx, b.z + sz)), b.z + sz), V(b.x - sx, Math.max(0.3, planeY(shot.plane, b.x - sx, b.z - sz)), b.z - sz), shot.block ? shot.block.clone().setY(shot.block.y + 1) : V(b.x, Math.min(b.top, y + 3), b.z)];
}

const _f = V(), _r = V(), _u = V(), _d = V(), UP = V(0, 1, 0);
// from pos: the direction that centres the points (turned at most TURN from yaw0), and how much of the picture they fill
// (1 = just inside the margins)
function aim(pos, yaw0, pts, tan, aspect) {
  let a0 = 9, a1 = -9, e0 = 9, e1 = -9;
  for (const p of pts) { _d.copy(p).sub(pos); let a = Math.atan2(_d.x, _d.z) - yaw0; a = Math.atan2(Math.sin(a), Math.cos(a)); const e = Math.atan2(_d.y, Math.hypot(_d.x, _d.z)); a0 = Math.min(a0, a); a1 = Math.max(a1, a); e0 = Math.min(e0, e); e1 = Math.max(e1, e); }
  const yaw = yaw0 + Math.max(-TURN, Math.min(TURN, (a0 + a1) / 2)), el = Math.max(-0.75, Math.min(0.42, (e0 + e1) / 2 + 0.03));      // a little high: the names and bars lie over the top of the picture
  _f.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f);
  let need = 0; for (const p of pts) { _d.copy(p).sub(pos); const z = _d.dot(_f); if (z < 0.6) return { need: 99, dir: _f.clone() }; need = Math.max(need, Math.abs(_d.dot(_r)) / z / (tan * aspect * 0.93), Math.abs(_d.dot(_u)) / z / (tan * 0.9)); }
  return { need, dir: _f.clone() };
}

// the nearest place behind `want` from which every point is in the picture; swing: the camera first goes round `mid` by that angle, lift: and up
// part: how much of the pull is on. On the way back the camera goes round the fighters again, never straight across them
export function pullBack(want, look, pts, fov, aspect, swing = 0, mid = look, lift = 0, max = MAXBACK, part = 1) {
  const cs = Math.cos(swing), sn = Math.sin(swing), wx = want.x - mid.x, wz = want.z - mid.z, X = mid.x + wx * cs - wz * sn, Z = mid.z + wx * sn + wz * cs, lx = look.x - mid.x, lz = look.z - mid.z;
  const fx = mid.x + lx * cs - lz * sn - X, fz = mid.z + lx * sn + lz * cs - Z, L = Math.hypot(fx, fz) || 1, yaw0 = Math.atan2(fx, fz), tan = Math.tan(fov * Math.PI / 360);
  const at = (s) => { const pos = V(X - fx / L * s, want.y + lift + s * 0.24, Z - fz / L * s); return Object.assign(aim(pos, yaw0, pts, tan, aspect), { pos, s }); };
  let r = at(0); if (r.need > 1) { let lo = 0, hi = max; r = at(max); const fits = r.need <= 1; if (fits) for (let i = 0; i < 9; i++) { const m = at((lo + hi) / 2); if (m.need <= 1) { hi = m.s; r = m; } else lo = m.s; } r.fits = fits; } else r.fits = true;
  if (part < 1) r = Object.assign(at(r.s * part), { fits: r.fits });
  r.look = r.pos.clone().addScaledVector(r.dir, Math.max(4, L)); return r;
}

// ───────── a house struck by hand (2026-12-25) ─────────
// In a duel the camera stands behind you on the line from the opponent. Turn from them to a house, and it stands in that house: the house is then not
// drawn, and you strike at nothing. So it goes round you until it is out beside you, with the wall and the blow in profile.
// Where to, as a direction from p (radians; 0 is +z): null if the wall can be seen from `want` as it is, or if there is no room for a camera anywhere.
// n: which way the wall looks; free(at): can a camera stand there and see p? from: the direction the camera is in now, so that it takes the short way
export const WALL = 5.6;
export function besideWall(p, n, want, free, from) {
  const dx = want.x - p.x, dz = want.z - p.z, L = Math.hypot(dx, dz) || 1; if ((dx * n.x + dz * n.z) / L > 0.2) return null;
  const to = Math.atan2(n.x, n.z); let best = null;
  for (const off of [1.05, 0.8, 0.5, 0.15]) for (const s of [1, -1]) {
    const a = to + s * off, cost = Math.abs(Math.atan2(Math.sin(a - from), Math.cos(a - from))) + (1.05 - off) * 0.3;
    if ((!best || cost < best.cost) && free(V(p.x + Math.sin(a) * WALL, 0, p.z + Math.cos(a) * WALL))) best = { a, cost };
  }
  return best && best.a;
}

// does a standing house stand on the line from a to p? eaves: how far its roof reaches out past the walls
export function blocked(b, a, p, eaves = 0) {
  const L = Math.hypot(p.x - a.x, p.z - a.z); if (Math.hypot(b.x - (a.x + p.x) / 2, b.z - (a.z + p.z) / 2) > L / 2 + b.rad + 1) return false;
  for (let k = 0; k < 24; k++) { const t = (k + 0.5) / 24, x = a.x + (p.x - a.x) * t, z = a.z + (p.z - a.z) * t, y = a.y + (p.y - a.y) * t; for (const c of b.cols) { if (y > c.h || !c.cells.some((q) => q.alive)) continue; const ex = x - c.wx, ez = z - c.wz; const w = y > 2.3 ? eaves : 0; if (Math.abs(ex * b.cos - ez * b.sin) < c.hw + w && Math.abs(ex * b.sin + ez * b.cos) < c.hd + w) return true; } }
  return false;
}

// how far along a line from p (unit direction d) a standing house begins: 99 = the line meets none of it
function meets(b, p, d) {
  let best = 99;
  for (const c of b.cols) {
    if (!c.cells.some((q) => q.alive)) continue;
    const ex = p.x - c.wx, ez = p.z - c.wz, o = [ex * b.cos - ez * b.sin, p.y - c.h / 2, ex * b.sin + ez * b.cos], v = [d.x * b.cos - d.z * b.sin, d.y, d.x * b.sin + d.z * b.cos], h = [c.hw, c.h / 2, c.hd]; let t0 = 0, t1 = best;
    for (let i = 0; i < 3 && t0 < t1; i++) { if (Math.abs(v[i]) < 1e-6) { if (Math.abs(o[i]) > h[i]) t1 = -1; continue; } const x = (-h[i] - o[i]) / v[i], y = (h[i] - o[i]) / v[i]; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); }
    if (t0 < t1) best = t0;
  }
  return best;
}
// the share of the picture that houses nearer than CLOSE metres fill, by 28 lines through it
const CLOSE = 7.5, _w = V();
function filled(pos, dir, tan, aspect, houses) {
  const by = houses.filter((o) => Math.hypot(o.x - pos.x, o.z - pos.z) < o.rad + CLOSE + 1); if (!by.length) return 0;
  _r.crossVectors(dir, UP).normalize(); _u.crossVectors(_r, dir); let n = 0;
  for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) { _w.copy(dir).addScaledVector(_r, (i - 3) / 3.5 * tan * aspect).addScaledVector(_u, (k - 1.5) / 2 * tan).normalize(); if (by.some((o) => meets(o, pos, _w) < CLOSE)) n++; }
  return n / 28;
}
// does a block of radius r at c hide q from a?
const shades = (a, q, c, r) => { const x = q.x - a.x, y = q.y - a.y, z = q.z - a.z, L2 = x * x + y * y + z * z, t = ((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) / L2; return t > 0.05 && t < 0.97 && Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y, a.z + z * t - c.z) < r; };
// is this house so close to the lens that it is not drawn? (stages.js, preDraw)
const onLens = (o, p) => p.y < o.top + 0.6 && o.cols.some((c) => Math.hypot(c.wx - p.x, c.wz - p.z) < Math.max(c.hw, c.hd) + 3.2 + (o.lens || 0));

// which way to swing: the least turn, rise and pull from which the fighters are not behind the house that is cut nor behind
// its block as it comes down, the house is not on the lens (it would not be drawn), and as little as possible of the picture
// is somebody's roof. bodies: the head and the feet of the player, then of the other one. Returns { a, up } or null when no
// place shows both the cut and the player: a cut is never worth losing sight of your own fighter
const SWING = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4], LIFT = [0, 3.5, 7];
export function chooseSwing(shot, want, look, bodies, fov, aspect, mid, near, from = null) {
  let best = null; const b = shot.b, y = planeY(shot.plane, b.x, b.z), cut = cutPoints(shot, want), lands = V(b.x + shot.down.x * (b.rad + 2), 1.2, b.z + shot.down.z * (b.rad + 2)), marks = [V(b.x, y + 0.6, b.z), lands], ends = cut.slice(0, 2);      // where the cut is, and where the block comes down
  const R = Math.min(3.2, b.rad * 0.6), falls = [0.5, 0.8, 1].map((k) => V(b.x + shot.down.x * (b.rad + 2) * k, 1.4 + (y - 0.4) * (1 - k), b.z + shot.down.z * (b.rad + 2) * k)), chest = bodies.filter((_, i) => i % 2 === 0).map((q) => V(q.x, q.y - 0.95, q.z)), tan = Math.tan(fov * Math.PI / 360), houses = near.filter((o) => !o.prop);
  for (const up of LIFT) for (const a of SWING) {
    let cost = Math.abs(a) * 7 + up * 1.5 + (from === null ? 0 : Math.abs(a - from) * 9); if (best && cost >= best.cost) continue;
    const r = pullBack(want, look, [...bodies, ...cut, lands], fov, aspect, a, mid, up); if (!r.fits) continue; const p = r.pos; cost += r.s;
    if (blocked(b, p, bodies[0], 0.7) || blocked(b, p, V(bodies[1].x, bodies[1].y + 0.9, bodies[1].z), 0.7)) continue;
    if (bodies[2] && (blocked(b, p, bodies[2], 0.7) || blocked(b, p, chest[1], 0.7))) cost += 16; if (blocked(b, p, lands)) cost += 6;
    if (onLens(b, p)) cost += 40;
    // the block comes down between the lens and a fighter
    chest.forEach((q, i) => { const n = falls.filter((c) => shades(p, q, c, R)).length; cost += n * (i ? 4 : 6); });
    // from behind the slope the block goes away from the lens and the uncut side of the roof covers it
    { const vx = p.x - b.x, vz = p.z - b.z, away = -(vx * shot.down.x + vz * shot.down.z) / ((Math.hypot(vx, vz) || 1) * (Math.hypot(shot.down.x, shot.down.z) || 1)); if (away > 0.35) cost += away * 9; }
    if (best && cost >= best.cost) continue;
    // a roof or a wall that close fills the picture; a house on the lens is not drawn, and a house that is suddenly gone is seen too
    cost += filled(p, r.dir, tan, aspect, houses.filter((o) => o === b || !onLens(o, p))) * 34;
    for (const o of near) if (o.prop ? Math.hypot(p.x - o.x, p.z - o.z) < 4 && p.y < o.top + 1 && (p.x - o.x) * (p.x - look.x) + (p.z - o.z) * (p.z - look.z) > 0 : o !== b && onLens(o, p)) cost += o.prop ? 1 : 4;
    for (const o of near) { if (best && cost >= best.cost) break; if (o === b) continue; for (const q of ends) if (blocked(o, p, q)) cost += 2; if (marks.some((q) => blocked(o, p, q))) cost += 5; else if (!o.prop && bodies.some((q) => blocked(o, p, q))) cost += 4; }      // trees too
    if (!best || cost < best.cost) best = { a, up, cost };
  }
  return best;
}
// has somebody gone behind the house since?
export const hiddenBy = (shot, pos, bodies) => bodies.some((q, i) => i % 2 === 0 && blocked(shot.b, pos, V(q.x, q.y - 0.95, q.z), 0.5));
