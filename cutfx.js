// cutfx.js (2026-12-22): what makes a cut is drawn where the cut is. Before, a building was cut on a tilted plane at half its
// height while the beam or the blade went by at chest height: 2.3 m away in the city and 7.2 m in the village (the median of
// 89 skills). Now a beam swings up and is dragged along the line of the cut, a blade grows and goes through the building
// lying in the plane of the cut, and a hot line grows on the wall behind it. The block starts to slide when the edge is through.
import * as THREE from 'three';
import { ribbon } from './fx.js';
import { GEO, mat, mesh, shades } from './energy.js';

const _t = new THREE.Vector3(), TIPS = [0, 0.25, 0.5, 0.75, 1].map((k) => new THREE.Vector3(Math.cos(-Math.PI * k), Math.sin(-Math.PI * k), 0));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const RAINBOW = ['#ff4a5a', '#ff9a30', '#ffe040', '#40e070', '#40a0ff', '#a060ff'];
const smooth = (f) => f * f * (3 - 2 * f);
export const planeY = (pl, x, z) => -(pl.normal.x * x + pl.normal.z * z + pl.constant) / pl.normal.y;

// the line a cut leaves on the wall that faces the blow, left to right as the blow sees it. d: the way the blow goes, level
export function faceLine(b, plane, d, top, N = 21) {
  const sx = -d.z, sz = d.x, C = []; let lo = 1e9, hi = -1e9;
  for (const k of b.cols) {
    const y = planeY(plane, k.wx, k.wz); if (!k.cells.some((c) => c.alive && c.box[1] < y + 1 && c.box[4] > y - 1)) continue;
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = k.wx - b.x + i * k.hw * b.cos + j * k.hd * b.sin, z = k.wz - b.z - i * k.hw * b.sin + j * k.hd * b.cos, s = x * sx + z * sz; lo = Math.min(lo, s); hi = Math.max(hi, s); }
    C.push(k);
  }
  if (!C.length) return null;
  const L = b.dirLocal(d), P = [];
  for (let i = 0; i < N; i++) {
    const s = lo + 0.02 + (hi - lo - 0.04) * i / (N - 1), ox = b.x + sx * s - d.x * 60, oz = b.z + sz * s - d.z * 60; let best = 1e9, out = 0, eave = 0;
    for (const k of C) {
      const dx = ox - k.wx, dz = oz - k.wz, px = dx * b.cos - dz * b.sin, pz = dx * b.sin + dz * b.cos; let t0 = -1e9, t1 = 1e9;
      for (const [p, v, h] of [[px, L.x, k.hw], [pz, L.z, k.hd]]) { if (Math.abs(v) < 1e-5) { if (Math.abs(p) > h) t1 = -1e9; continue; } const a = (-h - p) / v, c = (h - p) / v; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); }
      if (t0 <= t1 && t0 < best) { best = t0; out = t1; eave = Math.min(k.h, ...k.cells.filter((c) => c.alive && c.kind === 'roof').map((c) => c.box[1])) - 0.3; }
    }
    if (best > 1e8) continue;
    // where the cut goes in above the eaves the line lies on the slope of the roof, not in the air in front of it
    if (top && planeY(plane, ox + d.x * best, oz + d.z * best) > eave) { let q = best + 0.05; for (; q < out; q += 0.35) { const x = ox + d.x * q, z = oz + d.z * q; if (top(x, z) >= planeY(plane, x, z)) break; } if (q >= out) continue; best = q; }
    const x = ox + d.x * best, z = oz + d.z * best; P.push(V(x, Math.max(0.15, planeY(plane, x, z)), z));
  }
  return P.length > 2 ? { P, w: (hi - lo) / 2, deep: b.rad } : null;
}

// the hot line on the wall: it grows to where the edge has got to (from one end, or from the middle out), stays on what is
// left standing and cools
function hotLine(fx, line, d, col, T, life, mid) {
  const F = line.P.map((p) => p.clone().addScaledVector(d, -0.09)), n = F.length, P = F.map((p) => p.clone()), hc = new THREE.Color(col);
  P.taper = F.map((_, i) => Math.min(1, 0.15 + Math.min(i, n - 1 - i) / 4)); const dark = ribbon(P, 0.44, 0x000000), halo = ribbon(P, 0.27, col), core = ribbon(P, 0.1, col), sh = shades(col); for (const m of [dark, halo, core]) { m.material.blending = THREE.NormalBlending; m.material.toneMapped = true; } halo.material.color.copy(sh.light); core.material.color.copy(sh.core); dark.renderOrder = 3; halo.renderOrder = 4; core.renderOrder = 5;
  const at = (x) => { const q = Math.max(0, Math.min(n - 1, x)), i = Math.min(n - 2, q | 0); return F[i].clone().lerp(F[i + 1], q - i); };
  const grow = (k) => { const a = mid ? (n - 1) / 2 * (1 - k) : 0, e = mid ? (n - 1) - a : (n - 1) * k; for (let i = 0; i < n; i++) P[i].copy(at(Math.min(e, Math.max(a, i)))); return [a, e]; };
  grow(0); fx.scene.add(dark, halo, core);
  fx.add(life, (f, dt, o) => {
    const k = Math.min(1, Math.max(0, o.t / T)), [a, e] = grow(k);
    if (k < 1) for (const x of mid ? [a, e] : [e]) { const p = at(x); for (let j = 0; j < 5; j++) fx.sparks.emit(p.clone(), V(Math.random() * 2 - 1, Math.random() * 1.6, Math.random() * 2 - 1).multiplyScalar(4).addScaledVector(d, -4), 0.35 + Math.random() * 0.3, [0.14, 0.02], [1, 1, 1, 1], [hc.r, hc.g, hc.b, 0], 9); }
    dark.visible = halo.visible = core.visible = !line.P.some((p, i) => i % 4 === 0 && p.distanceTo(fx.camera.position) < 3.2);
    const q = Math.max(0, (o.t - T) / Math.max(0.01, life - T)); core.material.opacity = 1 - q; halo.material.opacity = 1 - q * q; dark.material.opacity = 0.75 * (1 - q);
  }, () => { fx.scene.remove(dark, halo, core); for (const m of [dark, halo, core]) m.geometry.dispose(); });
}

// a beam dragged along the cut: from() is the hand (it moves), at is where the beam was going
function dragBeam(fx, from, at, line, d, col, T, width = 1, lag = 0) {
  const g = new THREE.Group(), c = fx.dye(col), shell = mesh(GEO.tube(), mat('beam', c, { a: 4, op: 0.95 })), core = mesh(GEO.tube(), new THREE.MeshBasicMaterial({ color: shades(c).core })); g.add(shell, core); fx.scene.add(g);
  const P = line.P, n = P.length, R = 0.34 * width, tip = V(), v = V(), IN = 0.22; let next = 0;
  fx.add(T * 1.18, (f, dt, o) => {
    const k = (o.t - lag) / T, a = from(), s = smooth(Math.max(0, Math.min(1, (k - IN) / (1 - IN)))) * (n - 1), i = Math.min(n - 2, s | 0); tip.copy(P[i]).lerp(P[i + 1], s - i); if (k < IN) tip.lerp(at, 1 - smooth(Math.max(0, k) / IN));
    v.copy(tip).sub(a); const L = v.length() + 0.35; v.normalize(); g.position.copy(a).addScaledVector(v, L / 2); g.quaternion.setFromUnitVectors(UP, v); const w = Math.min(1, Math.max(0.01, k / 0.1), Math.max(0.01, (1.16 - k) / 0.16)) * R; shell.scale.set(w, L, w); core.scale.set(w * 0.34, L, w * 0.34); shell.material.uniforms.uA.value = L * 0.25;
    if (k > IN && k < 1 && o.t >= next) { next = o.t + 0.05; fx.star(tip.clone().addScaledVector(d, -0.25), 1.9 * width, col, 0.1, 9); }
  }, () => { fx.scene.remove(g); shell.material.dispose(); core.material.dispose(); });
}

// the front edge of a crescent one unit across: a tube along the arc, thick in the middle and pointed at both ends
const EDGES = new Map();
function EDGE(w) {
  if (EDGES.has(w)) return EDGES.get(w); const P = [], I = [], n = 40, m = 8;
  for (let i = 0; i <= n; i++) { const a = -Math.PI * (0.06 + 0.88 * i / n), t = 0.034 * w * Math.pow(Math.sin(Math.PI * i / n), 0.7) + 0.0005; for (let j = 0; j < m; j++) { const b = j / m * 6.2832, r = 0.97 + Math.cos(b) * t * 1.5; P.push(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * t); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); EDGES.set(w, g); return g;
}

// a blade that grows from where the blow is and goes through the building lying in the plane of the cut
function flyBlade(fx, src, line, plane, lead, d, col, T, back) {
  const R = Math.max(2.4, line.w + 1.7), c = fx.dye(col), m = fx.arc(c, R), g = new THREE.Group();
  // seen from the ground the plane is nearly edge-on and a flat crescent is a hair: a solid edge, thick in the middle, runs along its front
  const sh = shades(c), rim = [[1.75, sh.edge, THREE.BackSide], [1, sh.light, THREE.FrontSide], [0.5, sh.core, THREE.FrontSide]].map(([w, k, side], i) => { const t = new THREE.Mesh(EDGE(w), new THREE.MeshBasicMaterial({ color: k, side, transparent: true })); t.scale.setScalar(R); t.renderOrder = 3 + i; if (i === 2) t.position.y = -0.035 * R; return t; });
  g.add(m, ...rim); fx.scene.add(g);
  const mid = line.P[line.P.length >> 1], ctr = V(); let far = 0; for (const p of line.P) ctr.add(p); ctr.multiplyScalar(1 / line.P.length); far = line.deep * 2 + 2.4;
  const z = plane.normal.clone(), y = lead.clone().negate(), x = V().crossVectors(y, z).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), q0 = new THREE.Quaternion();
  { const l = d.clone(), x0 = V().crossVectors(l.clone().negate(), UP).normalize(); q0.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x0, l.negate(), UP)); }
  // the middle of the leading edge is one radius ahead of the group; it touches the wall at IN and is out at the back at 1
  const IN = back ? 0.05 : 0.34, fall = Math.abs(lead.y) > 0.6, a = fall ? ctr.clone().addScaledVector(lead, -(line.w * 1.6 + R)) : (back ? ctr.clone().addScaledVector(d, line.deep * 2) : mid.clone()).addScaledVector(lead, -R), z1 = fall ? line.w * 3 + R : far + R * 0.4;
  fx.add(T, (f, dt, o) => {
    const k = Math.min(1, f / IN), u = Math.max(0, (f - IN) / (1 - IN)), s = 0.3 + 0.7 * smooth(k);
    g.quaternion.copy(q); g.position.copy(a).addScaledVector(lead, u * z1);
    if (k < 1 && !fall && !back) { g.quaternion.copy(q0).slerp(q, smooth(k)); g.position.lerpVectors(src, a, smooth(k)); }
    g.scale.setScalar(s); g.updateMatrix(); g.visible = !TIPS.some((p) => _t.copy(p).multiplyScalar(R).applyMatrix4(g.matrix).distanceTo(fx.camera.position) < 4.5); const age = Math.max(0, (f - 0.72) / 0.28); m.material.userData.age(age); for (const t of rim) t.material.opacity = 1 - age;
  }, () => { fx.scene.remove(g); m.material.dispose(); for (const t of rim) t.material.dispose(); });
}

// how long until the edge is through and the block may slide
export const cutTime = (kind, back) => (kind === 'beam' ? 0.26 : kind === 'fall' ? 0.11 : back ? 0.1 : 0.154);
// draws one cut. o: { kind, at, from, d, hue, prism, back, full: false = only the hot line }
export function drawCut(fx, b, plane, o) {
  const line = faceLine(b, plane, o.d, o.top); if (!line) return false;
  const n = plane.normal, dh = V(n.x, 0, n.z); let lead, T, rev = false;
  if (o.kind === 'beam') {
    T = 0.26; const P = line.P, h = o.from(); if (o.prism) o = Object.assign({}, o, { hue: RAINBOW[5] }); if (P.some((p) => Math.hypot(p.x - h.x, p.z - h.z) < 4)) o = Object.assign({}, o, { full: false });      // a wall right beside the caster: the beam stood up like a post
    if (P[0].distanceToSquared(o.at) > P[P.length - 1].distanceToSquared(o.at)) P.reverse();
    if (o.full) { if (o.prism) RAINBOW.forEach((h, i) => dragBeam(fx, o.from, o.at, line, o.d, h, T, 0.52, i * 0.016)); else dragBeam(fx, o.from, o.at, line, o.d, o.hue, T, 0.62); }
    fx.add(T * 0.2, () => {}, () => hotLine(fx, line, o.d, o.hue, T * 0.78, 0.95, false)); return true;
  }
  if (o.kind === 'fall') { dh.normalize(); lead = dh.clone().addScaledVector(n, -dh.dot(n)).normalize(); T = 0.22; rev = line.P[0].y < line.P[line.P.length - 1].y; if (rev) line.P.reverse(); }
  else { const d = o.back ? o.d.clone().negate() : o.d; lead = d.clone().addScaledVector(n, -d.dot(n)).normalize(); T = 0.22; }
  if (o.full) flyBlade(fx, o.at, line, plane, lead, o.d, o.hue, T, o.back);
  const w = o.kind === 'fall' ? 0.1 : o.back ? 0.05 : 0.3; fx.add(T * w, () => {}, () => hotLine(fx, line, o.d, o.hue, T * 0.4, o.back ? 0.7 : 0.62, o.kind !== 'fall')); return true;
}
