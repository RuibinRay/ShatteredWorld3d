// feet.js: feet that stand on the floor, and hands that hold what they reach for (Ray, 2026-12-24: "improve overall animation").
// A pose is angles alone, so until now a foot stood wherever its angles put it: the rear foot of the fighting stance hung ten
// centimetres in the air, the front one was five centimetres in the floor, and both slid along as the fighter turned or
// stepped. Now a foot has a place in the world. It stays there while the body moves over it, and when the pose or the body
// has gone too far from it, it lifts and steps to the new place, one foot after the other. The knees follow by two-bone
// geometry, the hips sink when a leg would be too short, and the heel comes up behind.
// Space: "the body's own" is the figure's root without its scale: x to the hero's left, y up from the floor, z ahead.
import * as THREE from 'three';
const D = Math.PI / 180, L1 = 0.4, L2 = 0.41, ANK = 0.09, HX = 0.095, HY = 0.9, BALL = 0.12, LONG = L1 + L2 - 0.006, ZERO = [0, 0, 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k) => k * k * (3 - 2 * k), UPV = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _e = new THREE.Euler(), _qt = Q(), _qp = Q(), _a = Q(), _b = Q(), _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _u = V(), _v = V(), _n = V(), _p = V();
// the height of the ankle when the heel is up by p radians, the ball of the foot staying down
const ankleY = (p) => ANK * Math.cos(p) + BALL * Math.sin(p), ankleZ = (p) => BALL * (1 - Math.cos(p)) + ANK * Math.sin(p);

// where a pose means its feet to be, from its angles: each foot's place, whether it is off the floor on purpose (a kick, a
// lifted knee), how far the heel is up and how far the toes turn out. The two are moved so the hips stand over them
export function footholds(p, out = [{}, {}]) {
  const hy = p.hy || 0, turn = Math.abs(p.yaw || 0) < 100 ? (p.yaw || 0) * D : 0;
  for (let i = 0; i < 2; i++) {
    const m = i ? -1 : 1, l = p[i ? 'lR' : 'lL'] || ZERO, a = l[0] * D, k = l[1] * D, o = m * l[2] * D, h = out[i];
    const ky = HY + hy - L1 * Math.cos(o) * Math.cos(a), y = ky - L2 * (Math.cos(o) * Math.cos(k) * Math.cos(a) + Math.sin(k) * Math.sin(a)), shin = l[0] - l[1];
    h.x = m * HX + Math.sin(o) * (L1 + L2 * Math.cos(k)); h.z = Math.cos(o) * Math.sin(a) * L1 + L2 * (Math.cos(o) * Math.cos(k) * Math.sin(a) - Math.sin(k) * Math.cos(a));
    h.free = p.up === (i ? 'R' : 'L') || (l[0] > 62 && l[1] < 60) || (y - ANK > 0.2 && !(l[0] < 20 && ky < 0.42)); h.pitch = clamp((-shin - 34) * 0.9, 0, 56) * D; h.m = m;
  }
  const [A, B] = out, both = !A.free && !B.free, mz = both ? (A.z + B.z) / 2 : A.free ? B.z : A.z, mx = both ? (A.x + B.x) / 2 : A.free ? B.x : A.x, kz = clamp(-(both ? 0.7 : 0.55) * mz, -0.26, 0.26), kx = clamp(-(both ? 0.7 : 0.5) * mx, -0.14, 0.14);
  for (const h of out) {
    const o = h === A ? B : A, rear = clamp((o.z - h.z) / 0.45, 0, 1); h.yaw = h.m * (9 + 30 * rear * (1 - 0.55 * h.pitch / (56 * D))) * D + turn * 0.6;
    if (!h.free) { h.x += kx; h.z += kz; }
    if (turn) { const c = Math.cos(turn), s = Math.sin(turn), x = h.x; h.x = x * c + h.z * s; h.z = -x * s + h.z * c; }
  }
  return out;
}

export class Feet {
  constructor() { this.f = [1, -1].map((m) => ({ m, on: false, t: 1, dur: 0.15, w: 0, X: 0, Z: 0, yaw: 0, X0: 0, Z0: 0, Y0: 0, h0: 0, arc: 0, lift: 0, pitch: 0, ax: m * HX, ay: ANK, az: 0, fy: 0, H: V(), th: Q(), sh: Q(), ft: Q(), A: V(), K: V(), T: V(), ty: 0, tp: 0 })); this.h = [{}, {}]; this.drop = 0; this.sx = 0; this.sz = 0; this.steps = 0; this.slip = 0; }
  // 1. each frame: where the feet are in the world. mode: 'stand' (they hold their place and step), 'slide' (on the floor but
  // carried along: thrown back by a blow), 'run' (figure.js runPose says when each one carries) and 'free' (they belong to the pose)
  place(fig, dt, mode, p, rate) {
    const R = fig.root, yaw = R.rotation.y, s = Math.sin(yaw), c = Math.cos(yaw), sx = R.scale.x, sz = R.scale.z, px = R.position.x, pz = R.position.z, quick = rate > 22, snap = !(dt > 0);
    footholds(p, this.h); this.slip = 0;
    for (let i = 0; i < 2; i++) {
      const f = this.f[i], o = this.f[1 - i], h = this.h[i];
      if (mode === 'run' && fig.stance01 && !snap) {      // running: from the moment it lands the foot stays where it is and the body goes over it, until the toes push off behind
        const on = fig.stance01[i] > 0;
        if (on && f.t < 2) { f.t = 2; f.on = true; f.w = 1; f.X = px + f.ax * sx * c + f.az * sz * s; f.Z = pz - f.ax * sx * s + f.az * sz * c; f.yaw = yaw + f.m * 5 * D; f.h0 = Math.max(0, f.ay - ANK); f.lift = f.h0; }
        if (!on) f.t = 1;
        if (on && f.on) { const dx = f.X - px, dz = f.Z - pz, z = (dx * s + dz * c) / sz, x = (dx * c - dz * s) / sx; f.lift *= Math.max(0, 1 - dt * 40); f.pitch = clamp((-z - 0.08) / 0.4, 0, 1) * 58 * D; if (z < -0.62 || z > 0.62 || Math.abs(x) > 0.42) f.on = false; }
        if (!on || !f.on) { f.on = false; f.lift = 0; f.w = Math.max(0, f.w - dt * 15); }
        continue;
      }
      if (f.t > 1) f.t = 1;
      if ((mode !== 'stand' && mode !== 'slide') || h.free) { f.on = false; f.t = 1; f.lift = 0; f.w = snap ? 0 : Math.max(0, f.w - dt * (quick ? 44 : 16)); f.pitch += (0 - f.pitch) * Math.min(1, dt * 16); continue; }
      const DX = px + h.x * sx * c + h.z * sz * s, DZ = pz - h.x * sx * s + h.z * sz * c, DY = yaw + h.yaw;
      if (snap) { f.on = true; f.w = 1; f.t = 1; f.X = DX; f.Z = DZ; f.yaw = DY; f.lift = 0; f.pitch = h.pitch; continue; }
      if (!f.on) {      // it comes down from where it is now (a jump, a kick, a run)
        f.on = true; f.w = 1; f.X = px + f.ax * sx * c + f.az * sz * s; f.Z = pz - f.ax * sx * s + f.az * sz * c; f.yaw = yaw + f.fy; f.h0 = Math.max(0, f.ay - ANK); f.arc = 0.02; f.t = 0; f.X0 = f.X; f.Z0 = f.Z; f.Y0 = f.yaw; f.dur = quick ? 0.07 : 0.13;
      }
      const wasX = f.X, wasZ = f.Z;
      if (mode === 'slide') { const k = Math.min(1, dt * 26); f.X += (DX - f.X) * k; f.Z += (DZ - f.Z) * k; f.yaw += wrap(DY - f.yaw) * k; f.t = 1; f.lift *= 1 - k; }
      else {
        if (f.t >= 1) {
          const e = Math.hypot(DX - f.X, DZ - f.Z), far = e > (quick ? 0.08 : 0.12) || Math.abs(wrap(DY - f.yaw)) > (quick ? 0.4 : 0.62);
          if (far && (quick || o.t > 0.55 || e > 0.38 || !o.on)) { f.t = 0; f.X0 = f.X; f.Z0 = f.Z; f.Y0 = f.yaw; f.h0 = 0; f.dur = quick ? 0.08 : clamp(0.13 + e * 0.12, 0.13, 0.2); f.arc = quick ? 0.03 + 0.08 * Math.min(1, e) : 0.03 + 0.12 * Math.min(0.6, e); this.steps++; }
        }
        if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.dur); const k = ease(f.t); f.X = f.X0 + (DX - f.X0) * k; f.Z = f.Z0 + (DZ - f.Z0) * k; f.yaw = f.Y0 + wrap(DY - f.Y0) * k; f.lift = 4 * f.t * (1 - f.t) * f.arc + f.h0 * (1 - k); } else f.lift = 0;
      }
      { const ex = f.X - DX, ez = f.Z - DZ, e = Math.hypot(ex, ez), M = 0.42 * sz; if (e > M) { f.X = DX + ex * M / e; f.Z = DZ + ez * M / e; } }      // the body has gone further than the leg is long: the foot is dragged after it
      if (f.lift < 0.01) this.slip = Math.max(this.slip, Math.hypot(f.X - wasX, f.Z - wasZ) / dt);
      f.pitch += (h.pitch - f.pitch) * Math.min(1, dt * 20);
    }
    // the hips stay over what carries them: between two feet, or over the one that stands
    const A = this.f[0], B = this.f[1], wa = A.w * (1 - Math.min(1, A.lift * 6)), wb = B.w * (1 - Math.min(1, B.lift * 6)), w = wa + wb; let tx = 0, tz = 0;
    if (w > 0.2) { for (const [f, k] of [[A, wa], [B, wb]]) { const dx = f.X - px, dz = f.Z - pz; tx += k * (dx * c - dz * s) / sx; tz += k * (dx * s + dz * c) / sz; } tx = clamp(tx / w * 0.5, -0.09, 0.09); tz = clamp(tz / w * 0.32, -0.08, 0.08); }
    const k = snap ? 1 : Math.min(1, dt * 14); this.sx += (tx - this.sx) * k; this.sz += (tz - this.sz) * k;
  }
  // 2. once the hips are where the pose has them: the legs. stance: 0..1 per foot, how much a running foot is on the floor
  // now; pt: extra pitch of a running foot in degrees, toes down
  solve(fig, dt, mode, stance, pt) {
    const c = fig.cur, b = fig.b, T = fig.tilt, R = fig.root, yaw = R.rotation.y, s = Math.sin(yaw), cs = Math.cos(yaw), sx = R.scale.x, sz = R.scale.z, px = R.position.x, pz = R.position.z;
    _qt.setFromEuler(T.rotation); _qp.copy(_qt).multiply(b.pelvis.quaternion); _p.copy(b.pelvis.position).applyQuaternion(_qt).add(T.position); let need = 0;
    for (const f of this.f) {
      const m = f.m, key = m > 0 ? 'lL' : 'lR', l0 = c[key + 0], l1 = c[key + 1], l2 = c[key + 2];
      f.H.set(m * HX, -0.02, 0).applyQuaternion(_qp).add(_p);
      f.th.setFromEuler(_e.set(-l0 * D, m * 6 * D, m * l2 * D)).premultiply(_qt); f.K.set(0, -L1, 0).applyQuaternion(f.th).add(f.H);
      f.sh.copy(f.th).multiply(_a.setFromAxisAngle(_x.set(1, 0, 0), l1 * D)); f.A.set(0, -L2, 0).applyQuaternion(f.sh).add(f.K);
      const i = m > 0 ? 0 : 1, extra = pt ? pt[i] : 0; f.ft.copy(f.sh).multiply(_a.setFromAxisAngle(_x.set(1, 0, 0), clamp(l0 - l1 + extra, -58, 70) * D));
      f.T.copy(f.A); f.ty = 0;
      if (f.w > 0) {
        const dx = f.X - px, dz = f.Z - pz, wy = f.yaw - yaw, up = ankleZ(f.pitch); _v.set((dx * cs - dz * s) / sx + Math.sin(wy) * up, ankleY(f.pitch) + f.lift, (dx * s + dz * cs) / sz + Math.cos(wy) * up); f.T.lerp(_v, f.w); f.ty = f.w; f.fy = wy;
      } else if (stance) { const q = stance[i]; if (q > 0) { f.T.y += (ankleY(Math.max(0, extra) * D) - f.T.y) * q; f.ty = q * 0.001; } if (f.T.y < ANK * 0.9) f.T.y = ANK * 0.9; }
      if (mode === 'run' && f.w > 0 && f.w < 1 && f.T.y < ANK * 0.9) f.T.y = ANK * 0.9;
      if (f.w > 0.5 || (stance && stance[i] > 0.6)) { const r = Math.hypot(f.H.x - f.T.x, f.H.z - f.T.z), up = Math.sqrt(Math.max(0.09, LONG * LONG - r * r)), n = f.H.y - f.T.y - up; if (n > 0 && f.lift < 0.03) need = Math.max(need, n); }
    }
    need = Math.min(need, mode === 'run' ? 0.07 : 0.3); this.drop += (need - this.drop) * (dt > 0 ? Math.min(1, dt * (need > this.drop ? 40 : 12)) : 1); if (this.drop < 0.0005) this.drop = 0;
    if (this.drop) { T.position.y -= this.drop; for (const f of this.f) { f.H.y -= this.drop; f.K.y -= this.drop; f.A.y -= this.drop; if (f.w < 1 && !(stance && f.ty > 0)) f.T.y -= this.drop * (1 - f.w); } }
    for (const f of this.f) {
      const i = f.m > 0 ? 0 : 1, solve = f.w > 0 || f.T.distanceToSquared(f.A) > 1e-7;
      if (solve) {
        _u.copy(f.T).sub(f.H); let d = _u.length(); if (d > LONG && f.w > 0.5 && f.lift < 0.03) { const up = Math.min(0.05, (d - LONG) * 1.3); f.T.y += up; _u.copy(f.T).sub(f.H); d = _u.length(); }
        const dd = clamp(d, 0.16, LONG); _u.divideScalar(d || 1); const a = (L1 * L1 - L2 * L2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
        // the knee goes where the toes point (planted), or where the pose bends it
        const ky = f.w > 0 ? f.fy * 0.65 + c.yaw * D * 0.35 * (Math.abs(c.yaw) < 100 ? 1 : 0) : 0; _v.set(Math.sin(ky), 0, Math.cos(ky)).addScaledVector(_u, -_v.dot(_u)); if (_v.lengthSq() < 0.02) _v.copy(UPV).addScaledVector(_u, -_v.dot(_u)); _v.normalize();
        if (f.w < 1) { _n.copy(f.K).sub(f.H); _n.addScaledVector(_u, -_n.dot(_u)); if (_n.lengthSq() > 1e-5) { _n.normalize(); _v.lerp(_n, 1 - f.w); _v.addScaledVector(_u, -_v.dot(_u)); if (_v.lengthSq() > 1e-6) _v.normalize(); else _v.copy(_n); } }
        f.K.copy(f.H).addScaledVector(_u, a).addScaledVector(_v, h); f.A.copy(f.H).addScaledVector(_u, dd); _n.crossVectors(_v, _u).normalize();
        basis(f.th, _n, _y.copy(f.H).sub(f.K).normalize()); basis(f.sh, _n, _y.copy(f.K).sub(f.A).normalize());
        if (f.w > 0) { const p = Math.max(f.pitch, Math.asin(clamp((f.A.y - f.lift - ANK) / BALL, 0, 0.8))) - Math.min(0.35, f.lift * 3) * (f.t < 0.5 ? -1 : 1); _a.setFromAxisAngle(UPV, f.fy).multiply(_b.setFromAxisAngle(_x.set(1, 0, 0), p)); f.ft.slerp(_a, f.w); }
      }
      f.ax = f.A.x; f.ay = f.A.y; f.az = f.A.z; if (!(f.w > 0)) { _z.set(0, 0, 1).applyQuaternion(f.ft); f.fy = Math.hypot(_z.x, _z.z) > 0.2 ? Math.atan2(_z.x, _z.z) : 0; }
      const sfx = i ? '_r' : '_l'; b['thigh' + sfx].quaternion.copy(_a.copy(_qp).invert()).multiply(f.th); b['shin' + sfx].quaternion.copy(_a.copy(f.th).invert()).multiply(f.sh); b['foot' + sfx].quaternion.copy(_a.copy(f.sh).invert()).multiply(f.ft);
    }
  }
}
// a bone's turn from its hinge (x) and the way back up along it (y)
function basis(q, x, y) { _z.crossVectors(x, y).normalize(); _m.makeBasis(x, y, _z); return q.setFromRotationMatrix(_m); }

// an arm bent so that the palm of its hand comes to a point in the world. grip: the direction the hand closes round (a shaft).
// k = 0..1, how far it goes there. signed: the thumb's side is to point along grip, not merely to lie on that line (a hilt). The
// elbow keeps to the side it was on
const _s = V(), _el = V(), _w = V(), _t = V(), _g = V(), _q1 = Q(), _q2 = Q(), _q3 = Q(), _q4 = Q();
export function armTo(fig, side, point, grip, k = 1, signed = false) {
  const b = fig.b, up = b['upperarm' + side], fo = b['forearm' + side], ha = b['hand' + side]; if (!up || k <= 0) return;
  up.getWorldPosition(_s); fo.getWorldPosition(_el); ha.getWorldPosition(_w); const a = _s.distanceTo(_el), c = _el.distanceTo(_w); ha.getWorldQuaternion(_q3); fo.getWorldQuaternion(_q2); up.getWorldQuaternion(_q1);
  _z.set(0, 0, 1).applyQuaternion(_q3); _y.set(0, 1, 0).applyQuaternion(_q3);
  if (grip) { if (!signed && grip.dot(_z) < 0) _g.copy(grip).negate(); else _g.copy(grip); _y.copy(_el).sub(point).normalize(); _y.addScaledVector(_g, -_y.dot(_g)); if (_y.lengthSq() < 0.01) return; _y.normalize(); _x.crossVectors(_y, _g).normalize(); _m.makeBasis(_x, _y, _g); _q4.setFromRotationMatrix(_m); _q3.slerp(_q4, k); _y.set(0, 1, 0).applyQuaternion(_q3); }
  _t.copy(point).addScaledVector(_y, 0.075 * ha.scale.y); _t.lerpVectors(_w, _t, k); _u.copy(_t).sub(_s); const d0 = _u.length(), d = clamp(d0, Math.abs(a - c) + 0.02, a + c - 0.004); _u.divideScalar(d0 || 1);
  _v.copy(_el).sub(_s); _v.addScaledVector(_u, -_v.dot(_u)); if (_v.lengthSq() < 1e-5) _v.set(0, -1, 0).addScaledVector(_u, _u.y); _v.normalize();
  const e = (a * a - c * c + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - e * e)); _n.copy(_s).addScaledVector(_u, e).addScaledVector(_v, h); _t.copy(_s).addScaledVector(_u, d);
  _a.setFromUnitVectors(_x.copy(_el).sub(_s).normalize(), _y.copy(_n).sub(_s).normalize()); _q1.premultiply(_a); _q2.premultiply(_a);
  _x.copy(_w).sub(_el).applyQuaternion(_a).normalize(); _a.setFromUnitVectors(_x, _y.copy(_t).sub(_n).normalize()); _q2.premultiply(_a);
  up.parent.getWorldQuaternion(_b); up.quaternion.copy(_b.invert()).multiply(_q1); fo.quaternion.copy(_q1).invert().multiply(_q2); ha.quaternion.copy(_q2).invert().multiply(_q3);
}
