// cutcam.js (2026-12-22, Ray: "Pull it back"): when a skill cuts a building the skill camera steps back and turns just far
// enough that the cut, the block above it and the fighters are all in the picture, holds while the block slides off, and
// eases in again. When the wall is beside the fighters, straight back would put that house in front of them: the camera
// swings round to the nearest side from which everybody is seen. The stage says where the cut is (stages.js, `shot`); game.js asks here for the place to stand.
import * as THREE from 'three';
import { planeY } from './cutfx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const LEAST = 0.9, MOST = 2.1, AFTER = 0.3, EASE = 0.5, MAXBACK = 11, TURN = 0.75;

// how much of the pull is on, 0 to 1. It lasts until the block that was cut off has come down (0.7 s for a cottage's roof,
// 1.7 s for a tower's top), and a moment more
export function pullK(shot, now, slabs) {
  const e = now - shot.t; if (e < 0) return 0;
  const s = slabs.find((q) => q.b === shot.b); if (s) { shot.last = now; (shot.block ||= V()).copy(s.ctr).add(s.off); shot.block.y = Math.max(1, Math.min(shot.block.y, planeY(shot.plane, shot.b.x, shot.b.z) + 1.5)); }      // of a tower's top only the lower end: its middle is so high that the fighters became specks
  const end = Math.max(LEAST, Math.min(MOST, (shot.last ? shot.last - shot.t : 0) + AFTER)); return e < end ? 1 : e > end + EASE ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * (e - end) / EASE);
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
export function pullBack(want, look, pts, fov, aspect, swing = 0, mid = look, lift = 0, max = MAXBACK) {
  const cs = Math.cos(swing), sn = Math.sin(swing), wx = want.x - mid.x, wz = want.z - mid.z, X = mid.x + wx * cs - wz * sn, Z = mid.z + wx * sn + wz * cs, lx = look.x - mid.x, lz = look.z - mid.z;
  const fx = mid.x + lx * cs - lz * sn - X, fz = mid.z + lx * sn + lz * cs - Z, L = Math.hypot(fx, fz) || 1, yaw0 = Math.atan2(fx, fz), tan = Math.tan(fov * Math.PI / 360);
  const at = (s) => { const pos = V(X - fx / L * s, want.y + lift + s * 0.24, Z - fz / L * s); return Object.assign(aim(pos, yaw0, pts, tan, aspect), { pos, s }); };
  let r = at(0); if (r.need > 1) { let lo = 0, hi = max; r = at(max); const fits = r.need <= 1; if (fits) for (let i = 0; i < 9; i++) { const m = at((lo + hi) / 2); if (m.need <= 1) { hi = m.s; r = m; } else lo = m.s; } r.fits = fits; } else r.fits = true;
  r.look = r.pos.clone().addScaledVector(r.dir, Math.max(4, L)); return r;
}

// does a standing house stand on the line from a to p?
export function blocked(b, a, p) {
  const L = Math.hypot(p.x - a.x, p.z - a.z); if (Math.hypot(b.x - (a.x + p.x) / 2, b.z - (a.z + p.z) / 2) > L / 2 + b.rad + 1) return false;
  for (let k = 0; k < 24; k++) { const t = (k + 0.5) / 24, x = a.x + (p.x - a.x) * t, z = a.z + (p.z - a.z) * t, y = a.y + (p.y - a.y) * t; for (const c of b.cols) { if (y > c.h || !c.cells.some((q) => q.alive)) continue; const ex = x - c.wx, ez = z - c.wz; if (Math.abs(ex * b.cos - ez * b.sin) < c.hw && Math.abs(ex * b.sin + ez * b.cos) < c.hd) return true; } }
  return false;
}

// which way to swing: the least turn, rise and pull from which the fighters are not behind the house that is cut, the house
// is not on the lens (it would not be drawn), and as few other houses as possible stand in the way. bodies: the head and the
// feet of the player, then of the other one. Returns { a, up } or null when no place shows both the cut and the player: a cut
// is never worth losing sight of your own fighter
const SWING = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4], LIFT = [0, 3.5, 7];
export function chooseSwing(shot, want, look, bodies, fov, aspect, mid, near, from = null) {
  let best = null; const b = shot.b, y = planeY(shot.plane, b.x, b.z), cut = cutPoints(shot, want), lands = V(b.x + shot.down.x * (b.rad + 2), 1.2, b.z + shot.down.z * (b.rad + 2)), marks = [V(b.x, y + 0.6, b.z), lands], ends = cut.slice(0, 2);      // where the cut is, and where the block comes down
  for (const up of LIFT) for (const a of SWING) {
    let cost = Math.abs(a) * 7 + up + (from === null ? 0 : Math.abs(a - from) * 9); if (best && cost >= best.cost) continue;
    const r = pullBack(want, look, [...bodies, ...cut, lands], fov, aspect, a, mid, up); if (!r.fits) continue; const p = r.pos; cost += r.s;
    if (blocked(b, p, bodies[0]) || blocked(b, p, V(bodies[1].x, bodies[1].y + 0.9, bodies[1].z))) continue;
    if (bodies[2] && blocked(b, p, bodies[2])) cost += 16; if (blocked(b, p, lands)) cost += 6;
    if (p.y < b.top + 0.6 && b.cols.some((c) => Math.hypot(c.wx - p.x, c.wz - p.z) < Math.max(c.hw, c.hd) + 3.2 + (b.lens || 0))) cost += 40;
    // from behind the slope the block goes away from the lens and the uncut side of the roof covers it
    { const vx = p.x - b.x, vz = p.z - b.z, away = -(vx * shot.down.x + vz * shot.down.z) / ((Math.hypot(vx, vz) || 1) * (Math.hypot(shot.down.x, shot.down.z) || 1)); if (away > 0.35) cost += away * 9; }
    // a roof or a wall that close fills the picture: the cut has to be seen from a few metres off, whoever's house it is
    for (const o of near) if (o.prop) { if (Math.hypot(p.x - o.x, p.z - o.z) < 4 && p.y < o.top + 1 && (p.x - o.x) * (p.x - look.x) + (p.z - o.z) * (p.z - look.z) > 0) cost += 1; } else { const d = Math.min(...o.cols.map((c) => c.cells.some((q) => q.alive) && (p.x - c.wx) * (p.x - look.x) + (p.z - c.wz) * (p.z - look.z) > 0 ? Math.hypot(p.x - c.wx, p.z - c.wz) : 99)); if (d < 8) cost += (8 - d) * 2.5; }
    for (const o of near) { if (best && cost >= best.cost) break; if (o === b) continue; for (const q of ends) if (blocked(o, p, q)) cost += 2; if (marks.some((q) => blocked(o, p, q))) cost += 5; else if (!o.prop && bodies.some((q) => blocked(o, p, q))) cost += 4; }      // trees too
    if (!best || cost < best.cost) best = { a, up, cost };
  }
  return best;
}
// has somebody gone behind the house since?
export const hiddenBy = (shot, pos, bodies) => bodies.some((q, i) => i % 2 === 0 && blocked(shot.b, pos, V(q.x, q.y - 0.95, q.z)));
