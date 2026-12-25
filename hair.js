// hair.js: every hero's own hair (Ray, 2026-12-24: "overall improvement on character appearance design", then "Hair and clothes").
// The kit has eleven heads of hair for 65 heroes and none was the hair of the roster art. The first one made here was grown strand
// by strand, each strand with an outline of its own: long hair hung as ropes and short hair stood as a rosette of equal spikes.
// Now hair is a mass, as it is drawn: a SHEET of broad strips side by side that share their edges from the scalp on and part only
// towards the end, each to its own curved point. A head is two to four sheets over one another (what grows from the crown or from
// a parting, what hangs at the nape, the fringe), a gathered tail is a sheet closed round a line, and a few loose strands.
// Every line leaves the scalp in some direction, falls, and is pushed out of the head, the neck and the shoulders.
// STYLE has one entry a hero, read off the roster art (assets/heroes/hero_<id>.png).
// Everything is in the kit's rest pose (Y up, +Z the hero's front, +X the hero's left) and hangs on the head's bone; long
// hair hands over to the chest on its way down. One mesh a head, built once and shared by every copy of that hero.
// What the shader needs to know of a point (model.js): aLoose = [how far it swings, 2 + its place across the strip 0 to 0.98,
// 1 + 2 x the strip's number + its place along it 0 to 0.98]; numbers 0 to 5 hair on the head, 6 the layer under it, 7 and 8 tails and
// hair combed back, 9 and 10 thick points, 11 a cropped head. aFlat: 1 where no ink is wanted, on the edge that two strips share.
import * as THREE from 'three';
import { shift, crown } from './head.js';

const PI = Math.PI, DEG = PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// the head: how far its skin is from CENTRE in millimetres, a row every 15 degrees up from -75, a column every 15 degrees
// from the front (0) round to the back (180). Measured on the kit's head; the ears are left out
const CENTRE = V(0, 1.63, -0.004), SKULL = [
  [134, 133, 130, 126, 123, 119, 116, 114, 112, 111, 110, 109, 109], [154, 146, 134, 126, 120, 115, 110, 108, 106, 105, 105, 104, 104], [136, 129, 120, 114, 109, 105, 102, 101, 101, 101, 101, 101, 101],
  [123, 117, 111, 106, 100, 96, 94, 95, 97, 99, 100, 99, 99], [107, 106, 104, 100, 95, 91, 89, 91, 93, 97, 99, 99, 99], [103, 103, 102, 98, 94, 90, 89, 90, 93, 98, 101, 101, 101], [105, 104, 104, 100, 96, 93, 92, 93, 97, 101, 105, 106, 106],
  [110, 109, 108, 105, 102, 99, 99, 100, 103, 107, 110, 112, 113], [115, 114, 113, 111, 109, 107, 107, 108, 110, 113, 116, 118, 119], [118, 117, 117, 116, 115, 114, 114, 115, 117, 118, 120, 121, 121], [118, 118, 118, 117, 117, 117, 117, 118, 118, 119, 119, 119, 119], [119, 119, 119, 119, 119, 119, 119, 119, 119, 119, 119, 119, 119]];
function skull(a, e) {
  a = Math.abs(((a + 180) % 360 + 360) % 360 - 180); const x = a / 15, y = clamp((e + 75) / 15, 0, 11), i = Math.min(11, Math.floor(x)), j = Math.min(10, Math.floor(y)), u = x - i, v = y - j;
  return mix(mix(SKULL[j][i], SKULL[j][i + 1], u), mix(SKULL[j + 1][i], SKULL[j + 1][i + 1], u), v) / 1000;
}
const dirOf = (a, e) => V(Math.sin(a * DEG) * Math.cos(e * DEG), Math.sin(e * DEG), Math.cos(a * DEG) * Math.cos(e * DEG));
export const scalp = (a, e, off = 0) => dirOf(a, e).multiplyScalar(skull(a, e) + off).add(CENTRE);
// neck, shoulders, chest and back, dressed: [height, half width, front, back]
const TRUNK = [[1.5, 0.062, 0.05, 0.066], [1.46, 0.085, 0.075, 0.085], [1.43, 0.15, 0.105, 0.115], [1.38, 0.2, 0.13, 0.142], [1.3, 0.205, 0.145, 0.16], [1.2, 0.185, 0.145, 0.16], [1.08, 0.165, 0.14, 0.15], [0.96, 0.18, 0.15, 0.16], [0.8, 0.2, 0.15, 0.17]];
const _d = V(0, 0, 0);
// how much further out the hair falls behind the neck, over a tall collar (else the collar's edge came through it)
let HIGH = 0;
function pushOut(p, m) {
  if (HIGH && p.z < 0.02) m += HIGH * sst(1.42, 1.49, p.y) * (1 - sst(1.585, 1.66, p.y)) * sst(0.02, -0.05, p.z);
  _d.subVectors(p, CENTRE); const r = _d.length() || 1e-6, e = Math.asin(clamp(_d.y / r, -1, 1)) / DEG, a = Math.atan2(_d.x, _d.z) / DEG;
  if (e > -62) { const k = skull(a, e) + m; if (r < k) p.copy(CENTRE).addScaledVector(_d, k / r); }
  if (p.y < TRUNK[0][0]) { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] > p.y) i++; const A = TRUNK[i - 1], B = TRUNK[i], t = clamp((A[0] - p.y) / (A[0] - B[0]), 0, 1), w = mix(A[1], B[1], t) + m, d = mix(p.z > 0 ? A[2] : A[3], p.z > 0 ? B[2] : B[3], t) + m, q = Math.hypot(p.x / w, p.z / d); if (q < 1) { const k = 1 / Math.max(q, 0.05); p.x *= k; p.z *= k; } }
}

// hair clear of the head by more than m, or below it: only there does it swing
const free = (p, m) => { if (p.y < 1.5) return true; _d.subVectors(p, CENTRE); const r = _d.length() || 1e-6; return r > skull(Math.atan2(_d.x, _d.z) / DEG, Math.asin(clamp(_d.y / r, -1, 1)) / DEG) + m; };
// away from the head; below the ears away from the neck and the trunk
const outward = (p, t) => { t.subVectors(p, CENTRE); if (p.y < 1.56) { const k = clamp((1.56 - p.y) / 0.1, 0, 1); t.y *= 1 - k; } if (t.lengthSq() < 1e-6) t.set(0, 0, -1); return t.normalize(); };
// a strip across: [place, height]. The last is its inner side
// how much of the outline is taken away where the hair is only w wide (half of it): a line of one thickness had more ink than hair in every point
const pen = (w) => 1 - clamp(w / 0.0125, 0.18, 1);
const RIM = [[-1, 0], [-0.55, 0.74], [0, 1], [0.55, 0.74], [1, 0], [0, -0.5]], KR = RIM.length;
// the same with the ridge at r, from -1 to 1. (Down the middle of every point it was the rib of a leaf, and spiky hair read as foliage)
const across = (j, r) => (j === 1 ? (r - 1.1) / 2 : j === 2 ? r : j === 3 ? (r + 1.1) / 2 : RIM[j][0]);

export class Groom {
  constructor(seed) { this.who = seed; this.s = 0; for (const ch of seed) this.s = (this.s * 31 + ch.charCodeAt(0)) >>> 0; this.pos = []; this.idx = []; this.loose = []; this.big = []; this.flat = []; this.n = 0; this.id = 0; }
  rnd(a = 0, b = 1) { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return a + (b - a) * (this.s / 4294967296); }
  jit(k) { return this.rnd(-k, k); }
  put(x, y, z, l, x1, s, bx = 0, by = 0, bz = 0, bw = 0, flat = 0) { this.pos.push(x, y, z); this.loose.push(l, 2 + clamp((x1 + 1) / 2, 0, 1) * 0.98, s); this.big.push(bx, by, bz, bw); this.flat.push(flat); return this.n++; }
  // the line a lock takes; where it meets the head or the body it slides along it. p: where it leaves the head, v: which way. o: { len, seg, g: how fast it falls, pull: [x, y, z] a steady
  // drift, flick: the end lifts off, m: how far it keeps off the skin, rise: how much further towards its end, curl, aim: where it is combed to }
  path(p, v, o = {}) {
    const L = o.len || 0.1, n = o.seg || (L > 0.3 ? 11 : L > 0.16 ? 8 : 6), h = L / n, d = v.clone().normalize(), q = p.clone(), P = [p.clone()], g = o.g ?? 1, m = o.m ?? 0.009, pull = o.pull || [0, 0, 0], out = V(0, 0, 0), was = V(0, 0, 0);
    for (let i = 1; i <= n; i++) {
      const s = i / n; d.x += pull[0] * h * 10; d.y += (pull[1] - g) * h * 10; d.z += pull[2] * h * 10;
      if (o.flick && s > 0.55) { out.subVectors(q, CENTRE); if (q.y < 1.5) out.y = 0; out.normalize(); d.addScaledVector(out, o.flick * h * 10); d.y += o.flick * 0.6 * h * 10; }
      if (o.curl) { const a = s * o.curl * PI * 2 + (o.phase || 0); d.x += Math.cos(a) * 0.5 * h * 10; d.z += Math.sin(a) * 0.35 * h * 10; }
      if (o.aim) { out.subVectors(o.aim, q); const far = out.length(); if (far > 0.02) d.lerp(out.divideScalar(far), 0.55); }
      d.normalize(); q.addScaledVector(d, h); if (o.free !== true) { was.copy(q); pushOut(q, m * Math.min(1, 0.35 + i * h / 0.07) + (o.rise || 0) * s); was.subVectors(q, was); if (was.lengthSq() > 1e-12) { was.normalize(); const into = d.dot(was); if (into < 0) d.addScaledVector(was, -into); if (d.lengthSq() < 1e-6) d.set(0, -1, 0); d.normalize(); } } P.push(q.clone());
    }
    return P;
  }
  // one loose strand on its own
  lock(p, v, o = {}) { const P = this.path(p, v, o); this.tube(P, o); return P; }
  // a body round a line of points: a flat lens with a ridge along its outer side, widest near the root, ending in a point
  tube(P, o = {}) {
    const n = P.length - 1, W = o.w || 0.02, H = o.th || W * 0.5, T = V(0, 0, 0), N = V(0, 0, 0), B = V(0, 0, 0), base = this.n, loose = o.loose ?? clamp(P[0].distanceTo(P[n]) * 1.5 - 0.06, 0, 0.6), id = this.id++, shade = o.tail ? 9 + id % 2 : id % 6;
    for (let i = 0; i < n; i++) {
      const s = i / n; T.subVectors(P[i + 1], P[Math.max(0, i - 1)]).normalize(); N.subVectors(P[i], CENTRE); if (P[i].y < 1.54) { const k = clamp((1.54 - P[i].y) / 0.08, 0, 1); N.y *= 1 - k; if (Math.hypot(N.x, N.z) < 0.01) N.z = -1; } if (o.up) N.set(...o.up); N.normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-6) N.set(0, 0, 1).addScaledVector(T, -T.z); N.normalize(); B.crossVectors(T, N).normalize();
      if (o.turn) { const c = Math.cos(o.turn), si = Math.sin(o.turn), n0 = N.clone(); N.multiplyScalar(c).addScaledVector(B, si); B.multiplyScalar(c).addScaledVector(n0, -si); }
      const k = Math.min(1, (o.root ?? 0.62) + s * 1.9) * (o.even ? Math.pow(1 - Math.pow(s, 6), 0.5) : Math.pow(1 - Math.pow(s, o.sharp || 1.7), 0.85)), w = W * k, t = H * Math.min(1, 0.7 + s * 2) * Math.pow(1 - Math.pow(s, 2.4), 0.8);
      for (let j = 0; j < KR; j++) { const y0 = RIM[j][1], x = across(j, o.rx || 0), y = y0 < 0 ? -(o.back ?? 0.5) : y0; this.put(P[i].x + B.x * x * w + N.x * y * t, P[i].y + B.y * x * w + N.y * y * t, P[i].z + B.z * x * w + N.z * y * t, loose * s ** 1.4, x * 0.8, 1 + shade * 2 + s * 0.98, 0, 0, 0, 0, pen(w)); }
    }
    this.put(P[n].x, P[n].y, P[n].z, loose, 0, 1 + shade * 2 + 0.98, 0, 0, 0, 0, 0.82);
    this.weave(base, n); if (o.shut) for (let j = 1; j < KR - 1; j++) this.idx.push(base, base + j + 1, base + j);
  }
  // the faces of a strip of n rows that ends in one point
  weave(base, n) {
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < KR; j++) { const a = base + i * KR + j, b = base + i * KR + (j + 1) % KR; this.idx.push(a, b, a + KR, b, b + KR, a + KR); }
    for (let j = 0; j < KR; j++) this.idx.push(base + (n - 1) * KR + j, base + (n - 1) * KR + (j + 1) % KR, base + n * KR);
  }
  // a mass of n strips side by side, rooted along a line: at(t) = { a, e, f } for t from 0 to 1 (degrees round the head, degrees up,
  // which way it is combed there), or a: [from, to] and e (a number, or [at both ends, in the middle]) with flow. closed: all the way round.
  // len(t, i); lift: 0 flat on the head to 1 straight up off it; split: where along it the strips part; the rest as in path and strips
  sheet(o) {
    const fork = o.fork ?? this.fork ?? 0, len = typeof o.len === 'function' ? o.len : () => o.len || 0.1, Ls = [], cuts = [0]; let n = o.n || 6, T = [0]; for (let i = 1; i < n; i++) T.push((i + this.jit(o.jw ?? (fork ? 0.3 : 0.2))) / n); T.push(1);
    if (!fork) for (let i = 0; i < n; i++) Ls.push(len((T[i] + T[i + 1]) / 2, i) * (1 + this.jit(o.lj ?? 0.1)));
    else { const Q = [0]; for (let i = 0; i < n; i++) { const L = len((T[i] + T[i + 1]) / 2, i) * (1 + this.jit((o.lj ?? 0.1) + 0.05)), two = this.rnd() < fork, first = this.rnd() < 0.5, k = this.rnd(0.72, 0.9); if (two) { Q.push(mix(T[i], T[i + 1], first ? this.rnd(0.3, 0.45) : this.rnd(0.55, 0.7))); cuts.push(this.rnd(0.1, 0.24)); Ls.push(first ? L * k : L, first ? L : L * k); } else Ls.push(L); Q.push(T[i + 1]); cuts.push(0); } T = Q; n = T.length - 1; }
    const top = Math.max(...Ls), step = o.step || clamp(top / 13, 0.011, 0.034), rows = Math.ceil(top / step) + 1, E = [], F = V(0, 0, 0);
    for (let j = 0; j <= n; j++) {
      if (o.closed && j === n) { E.push(E[0]); break; }
      const t = T[j], q = o.at ? o.at(t) : { a: mix(o.a[0], o.a[1], t), e: Array.isArray(o.e) ? mix(o.e[0], o.e[1], Math.sin(t * PI)) : o.e }, N = dirOf(q.a, q.e), f = q.f || (typeof o.flow === 'function' ? o.flow(q.a, q.e, t) : o.flow) || [0, -1, 0];
      F.set(f[0] + this.jit(o.fj ?? 0.05), f[1], f[2] + this.jit(o.fj ?? 0.05)).normalize(); F.addScaledVector(N, -F.dot(N)); if (F.lengthSq() < 1e-5) F.set(0, -1, 0); F.normalize();
      const lift = clamp((typeof o.lift === 'function' ? o.lift(t) : o.lift ?? 0.2) + this.jit(o.uj ?? 0.04), 0, 1);
      E.push(this.path(scalp(q.a, q.e, o.off ?? 0), F.clone().multiplyScalar(1 - lift).addScaledVector(N, lift), Object.assign({}, o, { len: rows * step, seg: rows, phase: (o.phase || 0) + t * (o.twist ?? 1.5) }, q.o)));
    }
    return this.strips(E, step, Ls, fork ? Object.assign({}, o, { cuts }) : o);
  }
  // the strips between the lines E (n + 1 lines of points a step apart). Ls: how long each is; split, sj: where they part and how unevenly;
  // h: how high the ridge of a strip stands against half its width, hm: at most; sweep, swj: how far a point bends to one side; tip: how far it
  // may lift off; wide: the most half its width may be once it has parted (lines blown apart made petals of them); seam: its last edge is where it meets the other half; wave, wf: it winds; soft: 1 shaded as one mass, 0 each strip for itself; tail: numbered as a tail; axis: the line it is wound round
  strips(E, step, Ls, o = {}) {
    const n = E.length - 1, last = E[0].length - 1, m0 = (o.m ?? 0.009) + 0.018, unit = o.unit || 1, A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), D = V(0, 0, 0), T = V(0, 0, 0), X = V(0, 0, 0), N = V(0, 0, 0), oa = V(0, 0, 0), ob = V(0, 0, 0), Q = V(0, 0, 0);
    const off = (p, k, t) => { if (o.up) return t.set(...o.up); if (!o.axis) return outward(p, t); t.subVectors(p, o.axis[Math.min(k, last)]); return t.lengthSq() < 1e-8 ? t.set(0, 0, -1) : t.normalize(); };
    const from = E.map((P) => { let k = 0; if (!o.axis) while (k < last && !free(P[k], m0)) k++; return k; }), lo = E.map((P, j) => o.loose ?? clamp((last - from[j]) * step * unit * 1.5 - 0.04, 0.015, 0.62)), swing = (j, k) => (k <= from[j] ? 0 : lo[j] * ((k - from[j]) / Math.max(1, last - from[j])) ** 1.3);
    for (let i = 0; i < n; i++) {
      let a = i, b = i + 1; const mid = Math.max(1, Math.round(last * 0.3)); X.subVectors(E[b][mid], E[a][mid]); T.subVectors(E[a][mid + 1], E[a][mid - 1]); C.addVectors(E[a][mid], E[b][mid]).multiplyScalar(0.5); if (N.crossVectors(X, T).dot(off(C, mid, oa)) < 0) { a = i + 1; b = i; }
      const L = Ls[i], ds = L * clamp((o.split ?? 0.55) + this.jit(o.sj ?? 0.1), 0.03, 0.985), da = Math.min(L * 0.985, ds + L * (o.cuts ? o.cuts[a] : 0)), db = Math.min(L * 0.985, ds + L * (o.cuts ? o.cuts[b] : 0)), d0 = Math.min(da, db), rows = Math.max(3, Math.ceil(L / step - 0.3)), num = this.id++, shade = o.comb ? 12 + num % 6 : o.horn ? 9 + num % 2 : o.tail ? 7 + num % 2 : num % 6, sw = (o.sweep || 0) + this.jit(o.swj ?? 0.45), up = this.rnd(0, o.tip ?? 0.01), rj = this.jit(1), rx = (rj < 0 ? -1 : 1) * (0.24 + 0.3 * Math.abs(rj)), base = this.n, ph = this.rnd(0, 6), openA = !o.closed && (a === 0 || (a === n && !o.seam)), openB = !o.closed && (b === 0 || (b === n && !o.seam)), line = o.line ?? 0.74, wide = o.wide ?? (this.spiky ? 0.019 : 9);
      const row = (k, d) => {      // where the strip is at d along it: C its middle, X half its width across, T along, N out of the head
        const k0 = Math.min(last, Math.floor(d / step)), k1 = Math.min(last, k0 + 1), u = clamp(d / step - k0, 0, 1), p0 = Math.max(0, k0 - 1), p1 = Math.min(last, k0 + 1);
        A.lerpVectors(E[a][k0], E[a][k1], u); B.lerpVectors(E[b][k0], E[b][k1], u); C.addVectors(A, B).multiplyScalar(0.5); X.subVectors(B, A).multiplyScalar(0.5); T.addVectors(E[a][p1], E[b][p1]).sub(E[a][p0]).sub(E[b][p0]).normalize(); off(C, k0, oa); oa.addScaledVector(T, -oa.dot(T)); if (oa.lengthSq() > 1e-6) oa.normalize();
        N.crossVectors(X, T); if (N.lengthSq() > 1e-10) N.normalize().add(oa).normalize(); else N.copy(oa); off(A, k0, oa); off(B, k0, ob); return k0; };
      for (let k = 0; k < rows; k++) {
        const d = k * step, s = d / L, k0 = row(k, d), w = X.length(), q = d <= d0 ? 0 : (d - d0) / (L - d0), qa = d <= da ? 0 : (d - da) / (L - da), qb = d <= db ? 0 : (d - db) / (L - db), thin = (v) => (v <= 0 ? 1 : this.spiky ? 1 - Math.pow(v, 0.94) : Math.pow(1 - Math.pow(v, o.p1 ?? 1.35), o.p2 ?? 0.92)), slim = mix(1, Math.min(1, wide / Math.max(1e-6, w)), sst(0, 0.35, q)), fa = thin(qa) * slim, fb = thin(qb) * slim, f = (thin(qa) + thin(qb)) / 2, dm = d * unit, ridge = Math.min(o.hm ?? 0.012, w * slim * (o.h ?? 0.34)) * Math.min(1, 0.3 + dm / 0.05) * Math.pow(f, 0.7), code = 1 + shade * 2 + 0.98 * (dm < 0.035 ? 0.34 * dm / 0.035 : 0.34 + 0.66 * (d - 0.035 / unit) / Math.max(1e-4, L - 0.035 / unit)), la = swing(a, k0), lb = swing(b, k0), fine = pen(w * (fa + fb) / 2);
        if (q > 0) { C.addScaledVector(X, sw * q * q + (o.wave || 0) * Math.sin(q * 4.2 * (o.wf ?? 1) + ph) * q); C.addScaledVector(N, up * q * q); }
        for (let j = 0; j < KR; j++) {
          const y = RIM[j][1], x = RIM[j][0], xx = across(j, rx), qe = j < 2 ? qa : j < 4 && j > 2 ? qb : j === 4 ? qb : q, edge = j === 0 || j === 4, inner = j === 5, open = j === 0 ? openA : j === 4 ? openB : false, far = y * ridge * (inner ? (o.th ?? 1) : 1); Q.copy(C).addScaledVector(X, xx * (xx < 0 ? fa : fb)).addScaledVector(N, far);
          oa.normalize(); const mx = (x + 1) / 2, bw = inner ? 0 : edge ? (open ? 0.2 : mix(0.92, 0.3, sst(0, 0.35, qe))) : o.soft ?? 0.5;
          this.put(Q.x, Q.y, Q.z, mix(la, lb, mx), xx, Math.min(code, 1 + shade * 2 + 0.98), mix(oa.x, ob.x, mx), mix(oa.y, ob.y, mx), mix(oa.z, ob.z, mx), bw, Math.max(fine, edge && !open ? line * (1 - sst(0, 0.3, qe)) : 0));
        }
      }
      const k0 = row(rows, L); C.addScaledVector(X, sw + (o.wave || 0) * Math.sin(4.2 * (o.wf ?? 1) + ph)).addScaledVector(N, up); this.put(C.x, C.y, C.z, (swing(a, k0) + swing(b, k0)) / 2, 0, 1 + shade * 2 + 0.98, 0, 0, 0, 0, 0.82); this.weave(base, rows);
    }
    return this;
  }
  // the hair that lies on the head under everything else. line(a): how low it comes at each side; off: how thick it is; crop: it is all there is
  cap(o = {}) {
    const n = 36, rows = o.crop ? 12 : 7, base = this.n, line = o.line || hairline(o), off = o.off ?? 0.009, code = o.crop ? 23 : 13.1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const a = i / n * 360 - 180, lo = line(a), t = j / rows, e = mix(lo, 90, t ** 0.9), k = j === 0 ? -0.004 : off * Math.min(1, 0.55 + j * 0.3) * (o.vol ? 1 + o.vol * Math.sin(t * PI * 0.8) : 1), p = scalp(a, e, k); this.put(p.x, p.y, p.z, 0, 0, code + (o.crop ? clamp((e - lo) / 40, 0, 0.98) : t * 0.2)); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, b = base + j * n + (i + 1) % n; this.idx.push(a, b, a + n, b, b + n, a + n); }
    return this;
  }
  ball(p, r, o = {}) { const g = new THREE.SphereGeometry(1, 12, 9), P = g.attributes.position, I = g.index, s = o.s || [1, 1, 1], m = o.m4 || new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), q = V(0, 0, 0), base = this.n, shade = o.shade ?? this.id++ % 6; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = o.drop ? 1 - o.drop * y : 1; q.set(P.getX(i) * r * s[0] * k, y * r * s[1], P.getZ(i) * r * s[2] * k).applyMatrix4(m).add(p); this.put(q.x, q.y, q.z, o.loose || 0, P.getX(i) * 0.85, 1 + shade * 2 + 0.36 + 0.3 * (0.5 - y * 0.5)); } for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i)); return this; }
  // hair gathered at p and let go in direction v: a sheet closed round the line it hangs along, narrow where it is tied, full a third of
  // the way down, ending in several points. r: how thick; flat: how much thinner front to back; swell: [at the tie, at the end] against r
  tail(p, v, o = {}) {
    const L = o.len || 0.4, n = o.n || 7, r = o.r || 0.045, rows = o.seg || clamp(Math.round(L / 0.036), 9, 18), step = L * 1.04 / rows, P = this.path(p, v, Object.assign({ g: 0.55, m: r * 0.75 + 0.012 }, o, { len: step * rows, seg: rows })), [s0, s1] = o.swell || [0.42, 0.4], T = V(0, 0, 0), U = V(0, 0, 0), W = V(0, 0, 0), E = [], th = [], Ls = [];
    for (let i = 0; i < n; i++) { th.push((i + this.jit(0.22)) / n * PI * 2 + 0.3); Ls.push(L * this.rnd(o.short ?? 0.74, 1.03)); E.push([]); } E.push(E[0]);
    U.set(1, 0, 0); for (let k = 0; k <= rows; k++) {
      T.subVectors(P[Math.min(rows, k + 1)], P[Math.max(0, k - 1)]).normalize(); U.addScaledVector(T, -U.dot(T)).normalize(); W.crossVectors(T, U).normalize(); const s = k / rows, q = r * mix(s0, 1, sst(0, o.full ?? 0.32, s)) * mix(1, s1, sst(0.42, 1, s)) * (1 + (o.puff || 0) * Math.sin(s * 15 + 0.6));
      for (let i = 0; i < n; i++) { const e = P[k].clone().addScaledVector(U, Math.cos(th[i]) * q).addScaledVector(W, Math.sin(th[i]) * q * (o.flat ?? 0.82)); if (o.free !== true && k > 1) pushOut(e, 0.008); E[i].push(e); }
    }
    return this.strips(E, step, Ls, Object.assign({ split: 0.6, sj: 0.14, soft: 0.35, h: 0.3, tip: 0, swj: 0.5, p1: 1.5 }, o, { closed: true, tail: true, axis: P, loose: o.loose ?? clamp(L * 1.35 - 0.06, 0.05, 0.7) }));
  }
  // three strands that go over and under one another round a line. (Knots laid one behind the other read as a string of beads)
  braid(p, v, o = {}) {
    const seg = o.seg || 14, r = o.r || 0.026, line = o.path && new THREE.CatmullRomCurve3(o.path.map((q) => V(...q))), L = line ? line.getLength() : o.len || 0.45, h = L / seg, d = (v || V(0, -1, 0)).clone().normalize(), P = line ? line.getSpacedPoints(seg) : [p.clone()], q = P[0].clone(), was = V(0, 0, 0), pull = o.pull || [0, 0, 0];
    if (!line) for (let i = 1; i <= seg; i++) { d.x += pull[0] * h * 10; d.y += (pull[1] - (o.g ?? 0.9)) * h * 10; d.z += pull[2] * h * 10; d.normalize(); was.copy(q); q.addScaledVector(d, h); pushOut(q, o.m ?? 0.026); d.subVectors(q, was).normalize(); q.copy(was).addScaledVector(d, h); P.push(q.clone()); }
    const curve = new THREE.CatmullRomCurve3(P), turns = L / (r * (o.pitch ?? 3.3)), rows = Math.round(turns * 9), N = V(0, 0, 0), B = V(0, 0, 0), T = V(0, 0, 0), C = [], F = [];
    for (let i = 0; i <= rows; i++) { const s = i / rows; C.push(curve.getPoint(s)); curve.getTangent(s, T); N.copy(C[i]).sub(CENTRE); N.y = 0; if (N.lengthSq() < 1e-5) N.z = -1; N.normalize().addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N); F.push([N.clone(), B.clone()]); }
    for (let m = 0; m < 3; m++) { const Q = []; for (let i = 0; i <= rows; i++) { const s = i / rows, t = s * turns * PI * 2 + m * PI * 2 / 3, k = r * mix(1, 0.62, s) * Math.min(1, 0.55 + s * 6); Q.push(C[i].clone().addScaledVector(F[i][1], Math.sin(t) * k * 0.62).addScaledVector(F[i][0], Math.sin(2 * t) * k * 0.34)); }
      this.rope(Q, F, (s) => r * mix(1, 0.62, s) * Math.min(1, 0.6 + s * 6), o.loose ?? 0.5, m); }
    const end = P[seg], tip = P[seg - 1]; for (let k = -1; k <= 1; k++) this.lock(end.clone(), V(0, 0, 0).subVectors(end, tip).add(V(k * h * 0.3, 0, 0)), { len: r * 3.6, w: r * 0.5, th: r * 0.36, g: 0.4, m: 0.02, loose: o.loose ?? 0.5, seg: 5, rx: 0.35 });
    return P;
  }
  // one strand of a plait along Q: a flat oval, F: [out, across] at each point, w(s): the plait's half width there
  rope(Q, F, w, loose, m) {
    const n = Q.length - 1, K6 = 6, base = this.n, id = this.id++, T = V(0, 0, 0), N = V(0, 0, 0), B = V(0, 0, 0); for (let i = 0; i <= n; i++) { const s = i / n, k = w(s); T.subVectors(Q[Math.min(n, i + 1)], Q[Math.max(0, i - 1)]).normalize(); N.copy(F[i][0]).addScaledVector(T, -F[i][0].dot(T)).normalize(); B.crossVectors(T, N); for (let j = 0; j < K6; j++) { const a = j / K6 * PI * 2 + PI / 2, x = Math.cos(a), y = Math.sin(a); this.put(Q[i].x + B.x * x * k * 0.47 + N.x * y * k * 0.4, Q[i].y + B.y * x * k * 0.47 + N.y * y * k * 0.4, Q[i].z + B.z * x * k * 0.47 + N.z * y * k * 0.4, loose * s ** 1.3, x * 0.7, 1 + (m % 6) * 2 + 0.36 + 0.3 * (0.5 + 0.5 * Math.sin(s * 40))); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < K6; j++) { const a = base + i * K6 + j, b = base + i * K6 + (j + 1) % K6; this.idx.push(a, a + K6, b, b, a + K6, b + K6); }
    for (const [r0, up] of [[0, 1], [n, 0]]) for (let j = 1; j < K6 - 1; j++) { const a = base + r0 * K6; up ? this.idx.push(a, a + j, a + j + 1) : this.idx.push(a, a + j + 1, a + j); }
  }
  // a knot of hair at p: a ball with strips wound over it
  bun(p, r, o = {}) {
    this.ball(p, r * 0.94, { s: o.s || [1, 0.92, 1] });
    const n = o.n || 5, ax = (o.axis ? V(...o.axis) : V(0, 1, -0.35)).normalize(), u = V(0, 0, 0).crossVectors(ax, V(1, 0.1, 0)).normalize(), w = V(0, 0, 0).crossVectors(ax, u);
    for (let i = 0; i < n; i++) { const P = [], a0 = i / n * PI * 2; for (let j = 0; j <= 8; j++) { const t = j / 8, a = a0 + t * 2.5, h = mix(-0.66, 0.78, t) * r, q = Math.sqrt(Math.max(0.05, 1 - (h / r) ** 2 * 0.95)) * r * 1.02; P.push(p.clone().addScaledVector(u, Math.cos(a) * q).addScaledVector(w, Math.sin(a) * q).addScaledVector(ax, h)); }
      this.tubeAbout(P, p, { w: r * 0.46, th: r * 0.17, loose: 0, root: 0.5, sharp: 2.6 }); }
    return this;
  }
  tubeAbout(P, c, o) { const keep = CENTRE.clone(); CENTRE.copy(c); this.tube(P, o); CENTRE.copy(keep); }
  make() {
    // a beard and the locks before the ears lie on this hero's own cheeks and jaw (head.js)
    { const Q = this.pos, w = V(0, 0, 0); for (let i = 0; i < Q.length; i += 3) if (Q[i + 1] < 1.65 && Q[i + 1] > 1.42 && Q[i + 2] > -0.08) { shift(this.who, w.set(Q[i], Q[i + 1], Q[i + 2])); Q[i] = w.x; Q[i + 1] = w.y; Q[i + 2] = w.z; } else Q[i + 1] -= crown(this.who, Q[i + 1]); }
    const g = new THREE.BufferGeometry(), n = this.n, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), G = this.big, v = V(0, 0, 0), b = V(0, 0, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals(); g.setAttribute('aLoose', new THREE.Float32BufferAttribute(this.loose, 3)); g.setAttribute('aFlat', new THREE.Float32BufferAttribute(this.flat, 1));
    // a mass is shaded as a mass: a strip's own roundness counts for half, the shape of the whole head of hair for the rest
    const A = g.attributes.normal; for (let i = 0; i < n; i++) { const k = G[i * 4 + 3]; if (k <= 0) continue; v.fromBufferAttribute(A, i); b.set(G[i * 4], G[i * 4 + 1], G[i * 4 + 2]).normalize(); v.lerp(b, k).normalize(); A.setXYZ(i, v.x, v.y, v.z); }
    g.userData = { shared: true, bones(head, chest) { for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i), k = clamp((y - 1.16) / 0.32, 0, 1); SI[i * 4] = head; SI[i * 4 + 1] = chest; SW[i * 4] = k; SW[i * 4 + 1] = 1 - k; } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); } };
    return g;
  }
}
// how low the hair comes round the head: the forehead, the temples, a sideburn before the ear, the nape. high: a higher forehead
function hairline(o = {}) { const T = [[0, 35 + (o.high || 0)], [28, 36 + (o.high || 0)], [48, 30 + (o.high || 0) * 0.6], [66, 14], [80, o.burn ?? 0], [94, 6], [110, 2], [124, -16], [144, -38], [180, o.nape ?? -52]]; return (a) => { a = Math.abs(a); let i = 1; while (i < T.length - 1 && T[i][0] < a) i++; return mix(T[i - 1][1], T[i][1], clamp((a - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), 0, 1)); }; }

// the same for hair that springs from under a headband: over the forehead it comes down to the band
const banded = (high) => { const line = hairline({ high }); return (a) => mix(13, line(a), sst(50, 66, Math.abs(a))); };

// ── the masses a head is made of ──
const K = (x, y, z) => V(x, y, z), side = (k) => (k < 0 ? -1 : 1), wrap = (a) => ((a + 540) % 360) - 180;
// from the crown outwards on every side, as hair grows. L: [towards the front, the sides, the back]; from, to: the part of the turn it covers
// (0 to the front, 90 the hero's left, 180 the back); r: how far from the crown it is rooted; ca, ce: where the crown is; lean: all of it blown one
// way; front: how much of the lift and the flick those over the forehead get
function whorl(k, o = {}) {
  const C = dirOf(o.ca ?? 180, o.ce ?? 66), U = V(0, 0, 1).addScaledVector(C, -C.z).normalize(), W = V(0, 0, 0).crossVectors(C, U).negate(), r = (o.r ?? 13) * DEG, L = o.L || [0.2, 0.17, 0.17], a0 = o.from ?? -180, a1 = o.to ?? 180, lean = o.lean || [0, 0, 0], fr = o.front ?? 0.35; if (W.x < 0) W.negate();
  const fan = (t) => mix(a0, a1, t) * DEG, ahead = (t) => mix(1, fr, sst(0.25, 0.85, Math.cos(fan(t))));
  return k.sheet(Object.assign({ n: 10, closed: a1 - a0 >= 360, split: 0.6, m: 0.021, g: 0.55, lj: 0.12, sj: 0.12 }, o, { lift: (t) => (o.lift ?? 0.22) * ahead(t),
    at: (t) => { const f = fan(t), D = C.clone().multiplyScalar(Math.cos(r)).addScaledVector(U, Math.cos(f) * Math.sin(r)).addScaledVector(W, Math.sin(f) * Math.sin(r)), R = C.clone().multiplyScalar(-Math.sin(r)).addScaledVector(U, Math.cos(f) * Math.cos(r)).addScaledVector(W, Math.sin(f) * Math.cos(r)); return { a: Math.atan2(D.x, D.z) / DEG, e: Math.asin(clamp(D.y, -1, 1)) / DEG, f: [R.x + lean[0], R.y + lean[1], R.z + lean[2]], o: { flick: (o.flick || 0) * ahead(t), g: mix((o.g ?? 0.55) + 0.7, o.g ?? 0.55, ahead(t)) } }; },
    len: (t) => { const c = Math.cos(fan(t)); return c > 0 ? mix(L[1], L[0], c) : mix(L[1], L[2], -c); } }));
}
// the fringe: from above the forehead forward and down. part: where it divides (degrees, + the hero's left), or null: it all falls one
// way, by sweep. n: strips; open: how far to the side a divided one goes; near: how long it is beside the parting against L
function fringe(k, o = {}) {
  const n = o.n || 5, sp = o.spread || 60, L = o.len || 0.115, e0 = o.e ?? 62, q = Object.assign({ split: 0.42, sj: 0.12, m: 0.012, g: 1.5, lift: 0.3, h: 0.3, lj: 0.12, tip: 0.006, loose: 0.05, step: 0.0105, p1: 1.25 }, o);
  if (o.part === undefined || o.part === null) return k.sheet(Object.assign(q, { n, at: (t) => { const a = mix(-sp, sp, t); return { a, e: e0 - Math.abs(a) * 0.22, f: [(o.sweep || 0) + Math.sin(a * DEG) * 0.75, 0.1, 0.95] }; }, len: (t) => L * (1 + 0.3 * Math.abs(t * 2 - 1) ** 2) }));
  for (const s of [1, -1]) { const w = sp - s * o.part, m = Math.max(2, Math.round(n * w / (2 * sp))); k.sheet(Object.assign({}, q, { n: m, sweep: (o.bend ?? 0.45) * s, at: (t) => { const a = o.part + s * t * w; return { a, e: e0 - Math.abs(a) * 0.22, f: [s * (o.open ?? 0.55) * mix(0.55, 1, t) + Math.sin(a * DEG) * 0.6, 0.1, mix(0.95, 0.6, t)] }; }, len: (t) => L * mix(o.near ?? 0.94, 1.12, t) })); }
}
// down both sides from a parting that runs from the forehead over the top to the crown. L: how long; n: strips a side; fz: how far
// forward the first of them falls; vol: how full it stands. What grows over the ears is drawn behind the shoulders, out of the way of the arms
function curtain(k, o = {}) {
  const part = o.part ?? 0, L = o.len || 0.5, vol = o.vol || 0, lenOf = typeof L === 'function' ? L : (t) => L * (0.9 + 0.1 * Math.sin(t * PI));
  // tuck: on this side (1 the hero's left, -1 the right) it goes behind the ear
  for (const s of [1, -1]) { const q = s === o.tuck ? { from: 42, fz: -0.62 } : o; k.sheet(Object.assign({ n: 6, seam: true, split: 0.66, sj: 0.12, m: 0.02 + vol * 0.012, g: 1.25, lift: 0.12 + vol * 0.12, lj: 0.08, soft: 0.55, tip: 0.014, p1: 1.5, swj: 0.4 }, o, { len: lenOf, at: (t) => { const th = mix(q.from ?? 38, 118, t), back = th > 90; return { a: back ? 180 : part * (1 - sst(58, 90, th)), e: back ? 180 - th : th, f: [s * mix(1, -0.07, sst(0.45, 1, t)), -0.12, mix(q.fz ?? 0.15, -1, sst(0, 0.8, t))], o: { pull: [(o.pull || [0])[0], (o.pull || [0, 0])[1], (o.pull || [0, 0, 0])[2] - 0.34 * sst(0.1, 0.3, t) * (1 - sst(0.62, 1, t))] } }; } })); }
}
// what grows round the back of the head, hanging. a: from which side to which, e: how high it is rooted
const nape = (k, o = {}) => k.sheet(Object.assign({ n: 7, a: [94, 266], e: [8, 0], len: 0.1, lift: 0.12, g: 1, m: 0.009, split: 0.55, tip: 0.012, tail: true }, o, { flow: Array.isArray(o.flow) ? o.flow : o.flow === 'crown' ? (a) => [Math.sin(a * DEG) * 0.4, -1, Math.cos(a * DEG) * 0.4] : [0, -1, -0.12] }));
// combed off the forehead over the head to the back. L: from the forehead; high: how much higher it starts; lift: how it stands up over the brow
function slick(k, o = {}) {
  const line = hairline(o), sp = o.spread ?? 104, L = o.len || 0.26; return k.sheet(Object.assign({ n: 9, split: 0.66, sj: 0.14, m: 0.018, g: 0.1, lift: 0.24, lj: 0.14, pull: [0, -0.1, -0.9], tip: 0.02, swj: 0.5, tail: true }, o, { at: (t) => { const a = mix(-sp, sp, t); return { a, e: line(a) + 2, f: [Math.sin(a * DEG) * (o.fan ?? 0.12), mix(0.6, -0.1, Math.min(1, Math.abs(a) / 90)), -1] }; }, len: (t) => L * (1 - 0.3 * Math.abs(t * 2 - 1) ** 1.5) }));
}
// a long strand before each ear. A, B: how long on the hero's left and right; w: how many degrees of the head it takes
function forelocks(k, A = 0.2, B = A, o = {}) { const w = o.w || 17; for (const [s, len] of [[1, A], [-1, B]]) if (len) k.sheet(Object.assign({ n: 1, len, at: (t) => ({ a: s * mix(60, 60 + w, t), e: mix(33, 27, t), f: [s * 0.4, -0.5, 0.25 - t * 0.2] }), lift: 0.1, g: 1.5, m: 0.013, split: 0.3, step: 0.014, h: 0.42, hm: 0.009, swj: 0.6, tip: 0.008, loose: Math.min(0.4, len * 1.3) }, o)); }
// thick points, each a horn of hair with a broad foot, close enough for the feet to make one mass. T: [round, up, length, half width, how far it
// stands off the head 0 to 1] each; lean: [x, y, z] the way all of them are blown; mirror: the same again on the other side, not quite alike
function tufts(k, T, o = {}) {
  const lean = o.lean || [0, 0, 0], C = dirOf(180, o.ce ?? 66), one = (a, e, L, w, up) => { const N = dirOf(a, e), F = N.clone().addScaledVector(C, -N.dot(C)); if (F.lengthSq() < 1e-3) F.set(0, 0, 1); F.normalize().add(V(...lean)); F.addScaledVector(N, -F.dot(N)); if (F.lengthSq() < 1e-4) F.set(0, 1, 0); F.normalize(); const v = F.multiplyScalar(1 - up).addScaledVector(N, up);
    const bk = sst(0.15, 0.8, -N.z) * (o.fall ?? 1); if (bk) { const pl = o.pull || [0, 0, 0]; o = Object.assign({}, o, { g: (o.g ?? 0) + 1.15 * bk, pull: [pl[0] + Math.sin(a * DEG) * 0.3 * bk, pl[1] * (1 - bk), pl[2] * (1 - 0.8 * bk)] }); }
    const P = k.lock(scalp(a, e, -w * 0.3), v, Object.assign({ len: L, w: w * 1.22, th: w * (o.fat ?? 0.62), back: 0.8, g: 0, m: 0.004, root: 1, sharp: 0.84, seg: 7, tail: true, loose: 0.04, rx: side(k.jit(1)) * k.rnd(0.25, 0.5) }, o)); if (o.kids === 0) return;
    // the thinner ones: from a third of the way along it, to either side
    const s0 = side(k.jit(1)); for (const s of k.rnd() < (o.kids ?? 0.55) ? [s0, -s0] : [s0]) { const i = 2, T = P[i + 1].clone().sub(P[i]).normalize(), B = T.clone().cross(N).normalize(), at = P[i].clone().addScaledVector(B, s * w * 0.42), way = T.addScaledVector(B, s * k.rnd(0.24, 0.5)).addScaledVector(N, k.rnd(-0.12, 0.16)); k.lock(at, way, Object.assign({}, o, { len: L * k.rnd(0.46, 0.68), w: w * k.rnd(0.5, 0.66), th: w * (o.fat ?? 0.62) * 0.6, back: 0.8, g: o.g ?? 0, m: 0.004, root: 1, sharp: 0.84, seg: 6, tail: true, loose: o.loose ?? 0.04, rx: -s * 0.4 })); } };
  const base = o; for (const [a, e, L, w, up = 0.6] of T) { o = base; const j = o.jit ?? 1; one(a + k.jit(4) * j, e + k.jit(3) * j, L * (1 + k.jit(0.1) * j), w, up); if (o.mirror && Math.abs(a) > 3 && Math.abs(a) < 177) one(-a + k.jit(6) * j, e + k.jit(4) * j, L * (1 + k.jit(0.16) * j), w * (1 + k.jit(0.1) * j), up); }
}
// short, wild hair: its strips fork, and end in straight-sided points
const spiky = (k, fork = 0.8) => { k.fork = fork; k.spiky = true; };
// a shock of hair: points in three rings that stand off the head and droop. L: how long, w: half as wide; up: how far they stand off
const mop = (k, L, w, up, o = {}) => tufts(k, [[62, 24, 0.8, 0.95, 0.75], [92, 20, 0.85, 1, 0.8], [122, 18, 0.85, 1, 0.8], [152, 16, 0.8, 1, 0.7], [180, 18, 0.78, 1, 0.6], [14, 54, 0.95, 1, 0.9], [48, 48, 1.02, 1.05, 1], [84, 44, 1.05, 1.08, 1], [120, 42, 1.05, 1.08, 1], [158, 42, 1, 1.08, 0.9], [36, 74, 1.02, 1.05, 1.1], [110, 70, 1.05, 1.08, 1.05], [180, 68, 1, 1.08, 1], [0, 88, 1, 1.05, 1.15]].map(([a, e, l, q, u]) => [a, e, L * l, w * q, up * u]), Object.assign({ mirror: true, g: 0.4, fat: 0.55, sharp: 0.9, jit: 1.5, fall: 0 }, o));

// ── ways to wear it ──
// combed hair takes the shortest way over the head to where it is tied. (Aimed straight at a knot at the nape, it slid round the sides, and the back of the head was bare as a bathing cap)
const RING = Array.from({ length: 120 }, (_, i) => i * 3 - 180);
// n locks that come to a knot evenly from all sides, from the edge of what is tied (points along a closed line on the head). (Spaced evenly along the hairline instead, those of the
// forehead lay so far apart on the crown that the head showed through between them)
const gather = (k, knot, edge, n, m) => { const b = knot.clone().sub(CENTRE).normalize(), u = V(0, 1, 0).addScaledVector(b, -b.y); if (u.lengthSq() < 1e-3) u.set(0, 0, 1).addScaledVector(b, -b.z); u.normalize(); const w = b.clone().cross(u), at = edge.map((p) => { const d = p.clone().sub(CENTRE); return Math.atan2(d.dot(w), d.dot(u)); }), E = []; for (let i = 0; i < n; i++) { const t = (i + 0.5 + k.jit(0.2)) / n * PI * 2 - PI; let j = 0, m0 = 9; at.forEach((x, q) => { const e = Math.abs(Math.atan2(Math.sin(x - t), Math.cos(x - t))); if (e < m0) { m0 = e; j = q; } }); E.push(over(edge[j], knot, 10, m)); } E.push(E[0]); return E; };
const over = (from, to, rows, m) => { const a = from.clone().sub(CENTRE).normalize(), b = to.clone().sub(CENTRE), far = b.length(), w = a.angleTo(b.normalize()), s = Math.sin(w) || 1e-6, P = []; for (let j = 0; j <= rows; j++) { const t = j / rows, d = a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s).normalize(); P.push(CENTRE.clone().addScaledVector(d, mix(skull(Math.atan2(d.x, d.z) / DEG, Math.asin(clamp(d.y, -1, 1)) / DEG) + m * mix(0.12, 1, sst(0, 0.26, t)), far, sst(0.82, 1, t)))); } return P; };
const WEAR = {
  // falls from the crown on every side: the long strips on top, shorter ones that show in the gaps between their ends. len: from the crown to
  // the ears and on; vol: how full; flick: how far the ends turn out
  short(k, o = {}) {
    const L = o.len || 0.2, vol = o.vol ?? 0.4, fl = o.flick || 0, m = { curl: o.curl, sweep: o.sweep, wave: o.wave, pull: o.pull }, sp = o.split ?? 0.5; k.cap(o);
    nape(k, Object.assign({}, m, { a: [84, 276], e: [12, 5], len: Math.max(0.085, L - 0.13), n: 6, lift: 0.14, split: sp - 0.05, flick: fl }, o.low));
    nape(k, Object.assign({}, m, { a: [58, 302], e: [28, 40], len: L - 0.075, n: 8, lift: 0.12 + vol * 0.12, m: 0.015 + vol * 0.006, g: o.g ?? 0.8, split: sp, flow: 'crown', flick: fl }, o.mid));
    if (o.bangs !== null) fringe(k, Object.assign({ len: 0.118 }, o.bangs));
    whorl(k, Object.assign({}, m, { n: 10, L: [o.front ?? 0.165, L, L], g: o.g ?? 0.8, lift: 0.04 + vol * 0.06, r: 7, m: 0.021 + vol * 0.012, split: sp + 0.14, sj: 0.08, lean: o.lean, flick: fl * 0.7 }, o.top));
  },
  // long hair, parted
  long(k, o = {}) {
    const L = o.len || 0.55, m = { curl: o.wave, twist: o.twist, pull: o.pull, flick: o.flick }; k.cap(Object.assign({ off: 0.012 }, o));
    nape(k, Object.assign({}, m, { a: [88, 272], e: [16, 10], len: (t) => L * (0.72 + 0.14 * Math.sin(t * PI)), n: 8, lift: 0.1, g: 1.3, split: 0.74, m: 0.011, tail: false }, o.under));
    curtain(k, Object.assign({}, m, { part: o.part, len: (t) => L * mix(o.front ?? 0.86, 1.04, sst(0, 0.7, t)) * (o.top ?? 1), vol: o.vol }, o.over));
    if (o.bangs !== null) fringe(k, Object.assign({ part: o.part ?? 0, len: 0.13, n: 5, spread: 58, open: 1.2 }, o.bangs));
  },
  // combed off the forehead; what hangs at the back is as long as it likes
  back(k, o = {}) {
    k.cap(o); if (o.hang !== null) nape(k, Object.assign({ a: [82, 278], e: [16, 6], len: (o.len || 0.26) * 0.5, n: 8, lift: 0.16, flow: [0, -1, -0.5], g: 0.8, curl: o.curl }, o.hang));
    slick(k, Object.assign({}, o));
  },
  // gathered to a knot: all of it is combed there over the head
  up(k, knot, o = {}) {
    const line = hairline({ high: o.high ?? 3 }), n = o.n || 15, E = [], T = []; k.cap(Object.assign({ off: 0.006, high: o.high ?? 3 }, o));
    E.push(...gather(k, knot, RING.map((a) => scalp(a, line(a) + 3, 0)), n, o.m ?? 0.013)); for (let i = 0; i < n; i++) T.push(1);
    k.strips(E, 0.1, T.map(() => 1), { comb: true, closed: true, split: 0.98, sj: 0, unit: 0.17, h: 0.3, hm: 0.006, loose: 0, m: 0.013, soft: 0.55, swj: 0, tip: 0 });
    k.sheet({ a: [150, 210], n: 4, e: -46, len: 0.045, flow: [0, -1, -0.1], lift: 0.1, m: 0.005, split: 0.3, h: 0.3, step: 0.01 });      // what is too short to be tied
  },
};
// both halves of the head combed to a knot of their own, b: [the left one, the right one]
function pair(k, b) {
  const line = hairline({ high: 0 }); k.cap({ off: 0.007 }); for (const p of b) { const s = side(p.x), n = 13, edge = []; for (let a = 3; a <= 177; a += 3) edge.push(scalp(s * a, line(s * a) + 4, 0)); for (let e = line(180) + 6; e < 180 - line(0) - 6; e += 4) edge.push(e < 90 ? scalp(s * 178, e, 0) : scalp(s * 2, 180 - e, 0)); const E = gather(k, p, edge, n, 0.013); k.strips(E, 0.1, new Array(n).fill(1), { comb: true, closed: true, split: 0.98, sj: 0, unit: 0.17, h: 0.3, hm: 0.006, loose: 0, m: 0.013, soft: 0.55, swj: 0, tip: 0 }); }
}
// a full beard: from one sideburn along the jaw to the other, a second layer on the chin, a moustache. L: how long, W: how full
function beard(k, L, W = 1, o = {}) {
  const jaw = (a) => mix(-40 - (o.low || 0), 2, Math.pow(Math.min(1, Math.abs(a) / 82), 1.7)), step = Math.max(0.011, L / 13); k.sheet(Object.assign({ n: 9, at: (t) => { const a = mix(-82, 82, t); return { a, e: jaw(a), f: [-Math.sin(a * DEG) * 0.18, -1, 0.42] }; }, len: (t) => L * (0.34 + 0.66 * Math.sin(t * PI) ** 1.5), lift: 0.24 * W, g: 0.9, m: 0.012 * W, h: 0.4, hm: 0.012, split: 0.6, sj: 0.14, soft: 0.5, loose: 0.1, tip: 0.01, step, tail: true }, o));
  k.sheet({ n: 5, at: (t) => { const a = mix(-46, 46, t); return { a, e: -34 - (o.low || 0) - 8 * Math.cos(a * DEG * 1.9), f: [-Math.sin(a * DEG) * 0.12, -1, 0.7] }; }, len: (t) => L * (0.6 + 0.36 * Math.sin(t * PI)), lift: 0.4, g: 0.8, m: 0.021 * W, h: 0.4, hm: 0.012, split: o.split ?? 0.55, soft: 0.5, loose: 0.12, step, tail: true });
  for (const s of [-1, 1]) k.lock(K(s * 0.0025, o.tash ? 1.5535 : 1.551, 0.104), V(s, o.tash ? -0.16 : -0.02, 0.12), { len: o.tash ? o.tash[0] : 0.086, w: o.tash ? o.tash[1] : 0.0125, th: 0.011, g: 1, m: 0.008, loose: 0, seg: 8, root: 0.5, sharp: 2.2 });
}

// one entry a hero. tip: the colour the ends run to
export const STYLE = {
  // thrown to one side, white, ragged
  kael: { tip: ['#9fb2e6', 0.55], fn: (k) => { spiky(k); k.cap({ line: banded(-9) }); nape(k, { a: [84, 276], e: [10, 2], n: 6, len: 0.12, lift: 0.18, flick: 0.4, split: 0.4 });
    tufts(k, [[66, 22, 0.12, 0.037, 0.3], [94, 20, 0.132, 0.04, 0.32], [122, 18, 0.132, 0.04, 0.32], [152, 16, 0.124, 0.04, 0.28], [180, 18, 0.12, 0.04, 0.24], [50, 50, 0.13, 0.039, 0.38], [84, 44, 0.16, 0.042, 0.4], [120, 42, 0.16, 0.042, 0.4], [158, 42, 0.155, 0.042, 0.36], [36, 76, 0.13, 0.041, 0.46], [110, 70, 0.16, 0.042, 0.42], [180, 68, 0.155, 0.042, 0.4], [0, 86, 0.13, 0.04, 0.5]], { mirror: true, g: 0.55, fat: 0.55, sharp: 0.9, jit: 1.5, fall: 0, lean: [-0.55, 0, 0] });
    fringe(k, { sweep: -1.1, n: 4, len: 0.078, spread: 52, e: 60, m: 0.022, split: 0.3, lift: 0.5 }); k.lock(scalp(26, 60, 0.01), V(-0.5, -0.35, 0.8), { len: 0.125, w: 0.022, th: 0.012, g: 0.9, tail: true, loose: 0.05 }); } },
  nyra: { tip: ['#4a62c0', 0.4], fn: (k) => { WEAR.up(k, K(0.045, 1.565, -0.098), { high: 0 }); fringe(k, { part: -24, len: 0.135, n: 5, spread: 62, open: 1.1 }); forelocks(k, 0.15, 0.19); k.braid(null, null, { path: [[0.04, 1.57, -0.1], [0.1, 1.5, -0.085], [0.135, 1.465, 0.0], [0.128, 1.4, 0.105], [0.105, 1.28, 0.16], [0.09, 1.12, 0.168], [0.085, 1.0, 0.165]], r: 0.033, seg: 15, loose: 0.3 }); } },
  // drawn back off a high forehead, very long, streaming behind
  isolde: { high: 0.034, tip: ['#b4d4f6', 0.6], fn: (k) => { WEAR.long(k, { len: 0.72, part: -12, wave: 0.5, pull: [0, 0, -0.52], vol: 0.45, over: { from: 37, fz: -0.95, split: 0.4, sj: 0.2, lj: 0.2, wave: 0.6 }, bangs: { part: -12, len: 0.17, n: 2, spread: 40, open: 1.75, wave: 0.4 } });  } },
  pyra: { tip: ['#ffd24a', 0.95], fn: (k) => { spiky(k, 0.6); k.cap({ high: -7 }); const W = { high: -7, curl: 0.25, tail: true, loose: 0.3, wave: 0.55, wide: 0.027, h: 0.42 };
    nape(k, Object.assign({}, W, { a: [82, 278], e: [12, 0], n: 7, len: 0.28, lift: 0.18, flow: [0, -0.6, -1], g: 0.35, pull: [0, 0, -0.15], split: 0.34 })); nape(k, Object.assign({}, W, { a: [72, 288], e: [36, 44], n: 8, len: 0.34, lift: 0.12, flow: [0, -0.5, -1], g: 0.3, pull: [0, 0, -0.18], split: 0.4, m: 0.016 }));
    whorl(k, Object.assign({}, W, { from: 62, to: 298, n: 10, L: [0.27, 0.34, 0.4], lift: 0.05, r: 9, m: 0.024, split: 0.46, sj: 0.1, g: 0.5, pull: [0, 0, -0.14], tip: 0.03, flick: 0.12 })); slick(k, Object.assign({}, W, { len: 0.38, spread: 98, lift: 0.06, n: 11, g: 0.45, pull: [0, 0, -0.42], split: 0.44, m: 0.024, fan: 0.12, tip: 0.035 }));
    slick(k, Object.assign({}, W, { horn: true, len: 0.42, spread: 74, lift: 0.08, n: 8, g: 0.36, pull: [0, 0, -0.75], split: 0.38, m: 0.034, fan: 0.16, tip: 0.05, flick: 0.1 })); slick(k, Object.assign({}, W, { horn: true, len: 0.38, spread: 46, lift: 0.14, n: 5, g: 0.26, pull: [0, 0, -0.85], split: 0.3, m: 0.046, fan: 0.24, tip: 0.06, flick: 0.2 }));
    fringe(k, { part: -18, len: 0.095, n: 3, spread: 40, e: 58, split: 0.25, wave: 0.5 }); forelocks(k, 0.14, 0.14, { wave: 0.6 }); } },
  gale: { tip: ['#a8f4d8', 0.5], fn: (k) => { spiky(k, 0.6); k.cap({ line: banded(-9) }); const W = { high: -15, wave: 0.4, wide: 0.024, h: 0.42 };
    nape(k, Object.assign({}, W, { a: [80, 280], e: [12, 2], n: 8, len: 0.17, lift: 0.22, flow: [0.2, -0.8, -1], g: 0.6, flick: 0.3, split: 0.36 })); nape(k, Object.assign({}, W, { a: [72, 288], e: [36, 42], n: 9, len: 0.23, lift: 0.1, flow: [0.2, -0.7, -1], g: 0.7, split: 0.44, m: 0.016, flick: 0.25 }));
    whorl(k, Object.assign({}, W, { from: 62, to: 298, n: 10, L: [0.2, 0.24, 0.27], lift: 0.05, r: 9, m: 0.022, split: 0.5, sj: 0.1, g: 0.75, tip: 0.03, flick: 0.35, loose: 0.12, lean: [0.35, 0, 0] })); slick(k, Object.assign({}, W, { len: 0.27, spread: 96, lift: 0.06, n: 11, g: 0.65, pull: [0.24, 0, -0.32], split: 0.48, m: 0.024, tip: 0.03, fan: 0.1, flick: 0.2 }));
    slick(k, Object.assign({}, W, { len: 0.27, spread: 64, lift: 0.09, n: 8, g: 0.6, pull: [0.32, 0, -0.5], split: 0.4, m: 0.03, tip: 0.04, fan: 0.14, flick: 0.25 })); slick(k, Object.assign({}, W, { len: 0.21, spread: 38, lift: 0.14, n: 4, g: 0.5, pull: [0.42, 0, -0.55], split: 0.3, m: 0.038, tip: 0.045, fan: 0.22, flick: 0.35 }));
    fringe(k, { part: 14, len: 0.112, n: 4, spread: 52, m: 0.02 }); forelocks(k, 0.13, 0.13); } },
  ashka: { tip: ['skin', 0.36], fn: (k) => k.cap({ off: 0.006, high: 0, crop: true }) },
  dyna: { tip: ['#fff0a8', 0.5], fn: (k) => { spiky(k); k.cap({ off: 0.006 }); nape(k, { a: [86, 274], e: [2, -4], n: 7, len: 0.12, lift: 0.3, g: 0.6, flick: 0.8, split: 0.36 }); k.sheet({ a: [56, 304], n: 9, e: 21, len: 0.15, flow: [0, -1, -0.1], lift: 0.36, g: 0.7, flick: 0.9, split: 0.4, sj: 0.14, m: 0.018 }); fringe(k, { len: 0.085, e: 48, n: 5, sweep: 0.45, spread: 50, g: 1.2, step: 0.009 }); forelocks(k, 0.14, 0.14, { flick: 0.7 }); } },
  // shaved at the sides, the top thrown up and forward
  orin: { tip: ['#e07aff', 0.7], fn: (k) => { spiky(k, 0.6); k.cap({ off: 0.006 }); nape(k, { a: [96, 264], n: 7, e: [30, 24], len: 0.06, lift: 0.1, m: 0.007 }); whorl(k, { from: 84, to: 276, n: 7, L: [0.09, 0.085, 0.085], lift: 0.1, r: 6, m: 0.014, split: 0.5, g: 0.9 });
    k.sheet({ horn: true, n: 5, at: (t) => { const a = mix(-46, 40, t); return { a, e: 64 - Math.abs(a) * 0.2, f: [-0.55 + Math.sin(a * DEG) * 0.5, 0.35, 0.85] }; }, len: (t) => 0.115 * (1 - 0.2 * Math.abs(t * 2 - 1)), lift: 0.42, g: 0.75, split: 0.34, m: 0.02, h: 0.44, tip: 0.012, loose: 0.03, step: 0.0105 });
    tufts(k, [[6, 74, 0.115, 0.032, 0.6], [40, 70, 0.11, 0.032, 0.56], [90, 78, 0.105, 0.032, 0.56], [150, 76, 0.095, 0.031, 0.5], [74, 60, 0.085, 0.029, 0.46]], { mirror: true, lean: [-0.4, 0.22, 0.45], g: 0.06, fall: 0.2 }); fringe(k, { len: 0.07, e: 47, n: 4, spread: 34, sweep: -0.6, step: 0.0085, lift: 0.3, split: 0.3, sj: 0.2, lj: 0.3 }); } },
  // one smooth fall of silver
  mira: { tip: ['#e8ecff', 0.4], fn: (k) => WEAR.long(k, { len: 0.66, part: 10, pull: [0, 0, -0.04], under: { split: 0.86 }, over: { split: 0.84, soft: 0.7, n: 6, lj: 0.04 }, bangs: { part: 10, len: 0.15, n: 4, spread: 56, open: 1.25 } }) },
  bando: { tip: ['#a87048', 0.5], fn: (k) => { spiky(k); k.cap({ line: banded(-9) }); nape(k, { a: [82, 278], e: [10, 2], n: 7, len: 0.08, lift: 0.16 }); tufts(k, [[13, 33, 0.105, 0.031, 0.6], [40, 34, 0.105, 0.031, 0.58], [0, 50, 0.13, 0.035, 0.56], [30, 50, 0.135, 0.036, 0.56], [62, 48, 0.13, 0.036, 0.56], [20, 68, 0.15, 0.038, 0.66], [98, 50, 0.13, 0.037, 0.52], [136, 48, 0.13, 0.038, 0.5], [0, 86, 0.15, 0.038, 0.66], [180, 66, 0.14, 0.038, 0.54], [180, 44, 0.12, 0.036, 0.42]], { mirror: true, lean: [0.15, 0.25, -0.7], g: 0.05 }); } },
  sen: { fn: (k) => { const p = K(0, 1.775, -0.055); WEAR.up(k, p); k.bun(p.clone().add(V(0, 0.028, -0.004)), 0.034, { axis: [0, 1, -0.2] }); k.tail(p.clone().add(V(0, 0.05, -0.012)), V(0, 0.8, -0.5), { len: 0.1, r: 0.024, n: 5, g: 1.0, free: true, loose: 0.15, split: 0.3 }); fringe(k, { part: 4, len: 0.15, n: 2, spread: 24, open: 1.0, split: 0.3, step: 0.012 }); forelocks(k, 0.15, 0.18); } },
  vega: { tip: ['#6a4ae0', 0.5], fn: (k) => WEAR.long(k, { len: 0.74, part: 0, wave: 0.3, under: { split: 0.8 }, pull: [0, 0, -0.18], over: { split: 0.78, soft: 0.65, from: 41, fz: -0.5 }, bangs: { part: 0, len: 0.14, n: 4, spread: 54, open: 1.35 } }) },
  tessa: { tip: ['#ff9a5a', 0.45], fn: (k) => WEAR.short(k, { len: 0.235, vol: 0.5, flick: 0.5, split: 0.5, low: { len: 0.12, flick: 0.7 }, bangs: { part: -18, len: 0.126, n: 5 } }) },
  jax: { fn: (k) => { k.cap({ off: 0.006 }); nape(k, { a: [98, 262], n: 9, e: 20, len: 0.052, lift: 0.12, g: 1 }); } },
  // a crest of blades, shaved to the skin beside it
  ferra: { tip: ['#ff9aa8', 0.5], fn: (k) => { const n = 7, E = [], at = (t) => (t < 0.4 ? [0, mix(34, 90, t / 0.4)] : [180, mix(90, -16, (t - 0.4) / 0.6)]), L = []; for (let i = 0; i <= n; i++) { const [a, e] = at(i / n), N = dirOf(a, e), F = N.clone().add(V(0, 0.2, -0.34)).normalize(), P = []; for (let j = 0; j <= 13; j++) P.push(scalp(a, e, -0.008).addScaledVector(F, j * 0.019).add(V(0, 0, -0.0006 * j * j))); E.push(P); if (i < n) L.push(0.135 + 0.1 * Math.sin(Math.min(1, (i + 0.5) / n * 1.2) * PI)); } k.strips(E, 0.019, L, { split: 0.26, sj: 0.03, h: 0.8, hm: 0.024, th: 1, up: [1, 0, 0], soft: 0, line: 0.3, horn: true, p1: 1.05, p2: 1, sweep: 0.2, swj: 0.12, tip: 0, loose: 0.06 }); } },
  kiri: { fn: (k) => { const b = [1, -1].map((s) => K(s * 0.082, 1.752, -0.048)); pair(k, b); for (const p of b) k.bun(p.clone().addScaledVector(p.clone().sub(CENTRE).normalize(), 0.024), 0.047, { axis: [side(p.x), 0.8, -0.3] }); fringe(k, { part: 10, len: 0.112, n: 5, spread: 60, open: 0.9 }); forelocks(k, 0.22, 0.2); } },
  tarn: { fn: (k) => WEAR.short(k, { len: 0.155, vol: 0.15, g: 0.6, split: 0.5, front: 0.12, low: { len: 0.06 }, bangs: { len: 0.08, e: 54, sweep: 0.25, n: 6, step: 0.008 } }) },
  maren: { tip: ['#8fe6da', 0.6], fn: (k) => WEAR.long(k, { len: 0.66, part: 18, wave: 0.8, pull: [0, 0, -0.3], vol: 0.3, over: { wave: 0.35, from: 40, fz: -0.55 }, bangs: { part: 18, len: 0.145, n: 4, spread: 56, open: 1.25 } }) },
  yara: { tip: ['#e8a05a', 0.5], fn: (k) => { const p = K(0, 1.752, -0.098); WEAR.up(k, p, { high: -7 }); k.ball(p.clone().add(V(0, 0.008, -0.012)), 0.028, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.01, -0.02)), V(0, 0.55, -1), { len: 0.68, r: 0.066, n: 7, g: 0.8, curl: 0.35, wave: 0.3 }); forelocks(k, 0.17, 0.2, { w: 11 }); } },
  brann: { tip: ['#8a5a38', 0.4], fn: (k) => { k.cap(); nape(k, { a: [78, 282], len: 0.25, n: 8, e: [14, 8], g: 1.0, lift: 0.16, curl: 0.35, split: 0.62, wave: 0.2 }); nape(k, { a: [92, 268], len: 0.21, n: 6, e: [36, 30], g: 0.9, lift: 0.16, m: 0.019, split: 0.62, flow: [0, -1, -0.5] }); slick(k, { len: 0.29, lift: 0.16, split: 0.74, n: 8, g: 0.35, pull: [0, -0.2, -0.7], m: 0.024, tip: 0.012 }); beard(k, 0.085, 0.85, { low: 8, tash: [0.05, 0.0072] }); } },
  rook: { tip: ['#58e0d4', 0.6], fn: (k) => { spiky(k); k.cap({ line: banded(-9) }); nape(k, { a: [80, 280], e: [10, 2], n: 7, len: 0.1, lift: 0.18, flick: 0.4 }); nape(k, { a: [84, 276], e: [28, 30], n: 7, len: 0.115, lift: 0.24, flick: 0.5, g: 0.6, split: 0.36, m: 0.014 });
    tufts(k, [[14, 34, 0.088, 0.029, 0.56], [42, 34, 0.088, 0.029, 0.54], [0, 56, 0.105, 0.032, 0.52], [32, 54, 0.11, 0.033, 0.52], [64, 48, 0.11, 0.033, 0.48], [18, 74, 0.12, 0.035, 0.6], [100, 46, 0.11, 0.034, 0.44], [138, 48, 0.105, 0.034, 0.4], [0, 88, 0.12, 0.035, 0.62], [180, 66, 0.11, 0.034, 0.44], [180, 42, 0.1, 0.033, 0.34]], { mirror: true, lean: [0.7, 0.16, -0.25], g: 0.12 }); } },
  sable: { tip: ['#5a34b0', 0.6], fn: (k) => WEAR.long(k, { len: 0.8, part: 24, wave: 0.6, pull: [0, 0, -0.14], vol: 0.6, over: { wave: 0.3, n: 6, tuck: -1 }, bangs: { part: 24, len: 0.13, n: 4, spread: 58, open: 1.35 } }) },
  moro: { tip: ['#5a5e90', 0.4], fn: (k) => { const p = K(0, 1.77, -0.06); WEAR.up(k, p); k.bun(p.clone().add(V(0, 0.026, -0.006)), 0.033, { axis: [0, 1, -0.2] }); k.tail(p.clone().add(V(0, 0.045, -0.014)), V(0, 0.9, -0.6), { len: 0.12, r: 0.03, n: 5, g: 0.9, free: true, loose: 0.15, split: 0.3 }); fringe(k, { part: 26, len: 0.145, n: 3, spread: 54, open: 0.95 }); forelocks(k, 0.18, 0.21); } },
  pell: { tip: ['#8a2a6a', 0.5], fn: (k) => WEAR.short(k, { len: 0.21, vol: 0.7, curl: 0.5, flick: 0.5, split: 0.36, wave: 0.6, bangs: { len: 0.118, sweep: 0.4, n: 5, wave: 0.5 } }) },
  hollis: { fn: (k) => { nape(k, { a: [78, 282], n: 9, e: [16, 10], len: 0.115, lift: 0.1, split: 0.62, m: 0.01 }); beard(k, 0.33, 1.4, { split: 0.68, n: 8 }); } },
  kestra: { tip: ['#ff6a3a', 0.65], fn: (k) => { const p = K(0, 1.758, -0.095); WEAR.up(k, p, { high: 1 }); k.ball(p.clone().add(V(0, 0.01, -0.012)), 0.029, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.012, -0.02)), V(0, 0.7, -1), { len: 0.58, r: 0.082, n: 8, g: 0.75, curl: 0.6, wave: 0.55, split: 0.55, puff: 0.08 }); fringe(k, { part: 34, len: 0.15, n: 4, spread: 58, open: 1.15, near: 1.15, wave: 0.3, bend: 0.7 }); forelocks(k, 0, 0.2, { wave: 0.4 }); } },
  // a porcupine: the thickest spikes of all
  ivo: { fn: (k) => { k.cap({ off: 0.007 }); nape(k, { a: [84, 276], n: 8, e: [10, 2], len: 0.085, lift: 0.14, g: 0.6 });
    tufts(k, [[0, 46, 0.17, 0.05, 0.72], [44, 44, 0.175, 0.052, 0.72], [84, 34, 0.17, 0.052, 0.7], [124, 28, 0.165, 0.052, 0.62], [160, 22, 0.14, 0.048, 0.5], [0, 76, 0.215, 0.058, 0.9], [64, 66, 0.21, 0.058, 0.86], [122, 58, 0.205, 0.058, 0.76], [180, 60, 0.2, 0.058, 0.72], [180, 86, 0.22, 0.058, 0.88]], { mirror: true, lean: [0, 0.4, -0.55], fat: 0.78, sharp: 1.0, loose: 0.02, kids: 0, jit: 0.8, fall: 0.35 }); } },
  nami: { tip: ['#5ab4f0', 0.55], fn: (k) => { spiky(k); WEAR.short(k, { len: 0.265, vol: 0.5, flick: 0.2, g: 0.9, split: 0.44, low: { len: 0.17, flick: 0.3 }, bangs: { part: 28, len: 0.15, n: 5, split: 0.34, spread: 62 } }); forelocks(k, 0.2, 0.22, { wave: 0.3 }); } },
  lin: { tip: ['#3a4a78', 0.35], fn: (k) => WEAR.long(k, { len: 0.86, part: 4, under: { split: 0.9 }, over: { split: 0.86, soft: 0.7, lj: 0.04, from: 35, fz: -0.06, n: 7 }, bangs: null }) },
  thorne: { tip: ['#cfc4a8', 0.4], fn: (k) => { k.cap(); nape(k, { a: [92, 268], n: 8, e: [12, 8], len: 0.46, g: 1.3, lift: 0.06, split: 0.76, m: 0.012 }); slick(k, { len: 0.56, lift: 0.1, split: 0.52, g: 1.0, pull: [0, 0, -0.2], m: 0.019, n: 15, tip: 0.01, lj: 0.26, sj: 0.2, spread: 98, wide: 0.03, fork: 0.4, loose: 0.3 }); for (const s of [-1, 1]) { k.braid(null, null, { path: [[s * 0.092, 1.655, 0.03], [s * 0.112, 1.56, 0.035], [s * 0.118, 1.46, 0.085], [s * 0.112, 1.33, 0.152], [s * 0.105, 1.17, 0.166]], r: 0.02, seg: 14, loose: 0.25 }); k.braid(null, null, { path: [[s * 0.1, 1.64, -0.045], [s * 0.128, 1.53, -0.05], [s * 0.175, 1.44, -0.04], [s * 0.19, 1.3, -0.12], [s * 0.17, 1.14, -0.165]], r: 0.019, seg: 14, loose: 0.25 }); } } },
  ume: { tip: ['#dcffa8', 0.5], fn: (k) => { const p = K(0, 1.772, -0.062); WEAR.up(k, p, { high: 1 }); k.bun(p.clone().add(V(0, 0.03, -0.006)), 0.046, { axis: [0, 1, -0.3] }); k.tail(p.clone().add(V(0, 0.05, -0.02)), V(0, 0.5, -0.9), { len: 0.13, r: 0.03, n: 4, g: 0.9, free: true, loose: 0.2, split: 0.3 }); fringe(k, { part: 16, len: 0.12, n: 5, spread: 60, open: 1.0 }); forelocks(k, 0.29, 0.26, { curl: 0.7, wave: 0.6 }); } },
  isa: { fn: (k) => { const p = K(0, 1.765, -0.078); WEAR.up(k, p, { high: -7 }); k.bun(p.clone().add(V(0, 0.028, -0.014)), 0.048, { axis: [0, 1, -0.5] }); forelocks(k, 0.16, 0, { w: 8 }); } },
  mika: { tip: ['#b0a8ff', 0.6], fn: (k) => { const p = K(0, 1.768, -0.086); WEAR.up(k, p, { high: 1 }); k.ball(p.clone().add(V(0, 0.01, -0.012)), 0.031, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.015, -0.02)), V(0, 0.85, -1), { len: 0.8, r: 0.074, n: 7, g: 0.75, curl: 0.35, split: 0.62 }); fringe(k, { part: -14, len: 0.13, n: 4, spread: 58, open: 1.05 }); forelocks(k, 0.21, 0.24); } },
  // cropped, with a shaved line round it
  vex: { tip: ['skin', 0.75], fn: (k) => { spiky(k, 0.4); k.cap({ off: 0.005, crop: true, high: -10 }); tufts(k, [[0, 37, 0.056, 0.03, 0.42], [25, 38, 0.058, 0.03, 0.42], [49, 32, 0.05, 0.028, 0.36], [12, 53, 0.064, 0.033, 0.42], [42, 53, 0.062, 0.033, 0.4], [72, 44, 0.056, 0.031, 0.34], [0, 70, 0.066, 0.034, 0.42], [50, 70, 0.066, 0.034, 0.4], [100, 48, 0.06, 0.033, 0.32], [130, 46, 0.06, 0.033, 0.3], [160, 48, 0.06, 0.033, 0.3], [100, 70, 0.066, 0.034, 0.36], [160, 70, 0.066, 0.034, 0.34], [0, 88, 0.066, 0.034, 0.4]], { mirror: true, lean: [0.12, 0, 0.5], g: 0.25, fat: 0.42, kids: 0.3, loose: 0, jit: 1.3 }); } },
  zara: { tip: ['#4a3a5a', 0.35], fn: (k) => { k.cap({ off: 0.006 }); nape(k, { a: [88, 272], n: 7, e: 4, len: 0.125, lift: 0.12, split: 0.86 }); k.sheet({ a: [58, 302], n: 9, e: 24, len: 0.18, flow: [0, -1, 0], lift: 0.16, g: 1.0, flick: -0.45, m: 0.018, split: 0.86, soft: 0.65, lj: 0.04, sj: 0.04 }); fringe(k, { part: 26, len: 0.115, e: 52, n: 4, spread: 56, open: 0.95 }); forelocks(k, 0.17, 0.17); } },
  coda: { tip: ['#ff8ae0', 0.75], fn: (k) => WEAR.long(k, { len: 0.82, part: 0, wave: 0.7, pull: [0, 0, -0.3], vol: 0.5, over: { wave: 0.4, from: 40, fz: -0.55 }, bangs: { part: null, sweep: 0.2, len: 0.118, n: 5, spread: 58 } }) },
  vesna: { tip: ['#ff2a48', 0.6], fn: (k) => WEAR.long(k, { len: 0.54, part: 26, wave: 0.5, pull: [0, 0, -0.26], vol: 0.5, over: { wave: 0.35, split: 0.56, from: 40, fz: -0.5 }, bangs: { part: 26, len: 0.16, n: 4, spread: 58, open: 1.0 } }) },
  apis: { tip: ['#6a5644', 0.45], fn: (k) => { spiky(k); k.cap(); nape(k, { a: [82, 278], e: [10, 2], n: 7, len: 0.12, lift: 0.2, flick: 0.5, split: 0.4 }); fringe(k, { sweep: -0.6, n: 5, len: 0.128, spread: 66 }); mop(k, 0.145, 0.038, 0.24, { lean: [-0.35, -0.1, 0.05], g: 0.85 }); forelocks(k, 0.12, 0.12); } },
  lux: { tip: ['#8fd0ff', 0.7], fn: (k) => WEAR.long(k, { len: 0.72, part: -20, wave: 0.8, pull: [0, 0, -0.16], vol: 0.6, over: { wave: 0.5 }, bangs: { part: -20, len: 0.15, n: 4, spread: 58, open: 1.15 } }) },
  kova: { tip: ['#ffb03a', 0.65], fn: (k) => { spiky(k); k.cap(); nape(k, { a: [82, 278], e: [12, 2], n: 7, len: 0.17, lift: 0.22, flick: 0.4, split: 0.4, wave: 0.4, flow: [0, -1, -0.5] }); fringe(k, { len: 0.118, n: 5, sweep: 0.55, spread: 62 }); mop(k, 0.165, 0.04, 0.34, { lean: [0.15, -0.05, -0.8], g: 0.5, curl: 0.4 }); } },
  hart: { fn: (k) => { nape(k, { a: [68, 292], n: 11, e: 13, len: 0.075, lift: 0.12 }); } },
  elixa: { tip: ['#d6a8ff', 0.5], fn: (k) => { WEAR.up(k, K(0.045, 1.57, -0.1), { high: 0 }); fringe(k, { part: -20, len: 0.135, n: 4, spread: 58, open: 1.15 }); forelocks(k, 0.14, 0.18); k.braid(null, null, { path: [[0.04, 1.575, -0.1], [0.1, 1.5, -0.085], [0.138, 1.465, 0.0], [0.13, 1.4, 0.108], [0.105, 1.27, 0.162], [0.09, 1.1, 0.17], [0.085, 0.95, 0.17]], r: 0.036, seg: 16, loose: 0.3 }); } },
  opal: { tip: ['#ffc0e4', 0.6], fn: (k) => { const p = K(0.02, 1.752, -0.092); WEAR.up(k, p, { high: 1 }); k.bun(p.clone().addScaledVector(p.clone().sub(CENTRE).normalize(), 0.036), 0.062, { axis: [0.2, 0.7, -0.7], n: 6 }); for (const s of [-1, 1]) k.lock(p.clone().add(V(s * 0.02, 0.01, -0.03)), V(s * 0.6, 0.2, -1), { len: 0.11, w: 0.012, th: 0.008, g: 0.9, free: true, loose: 0.15 }); fringe(k, { part: null, len: 0.112, n: 6, spread: 62, e: 58, sweep: 0.75, split: 0.4 }); forelocks(k, 0.24, 0.18, { wave: 0.4 }); } },
  tarek: { fn: (k) => { nape(k, { a: [112, 248], n: 7, e: -2, len: 0.05, lift: 0.1 }); } },
  taro: { fn: (k) => { const p = K(0, 1.782, -0.05); WEAR.up(k, p, { high: 4 }); k.bun(p.clone().add(V(0, 0.022, -0.01)), 0.034, { axis: [0, 1, -0.2] }); k.lock(p.clone().add(V(0, 0.045, -0.02)), V(0, 0.4, 1), { len: 0.08, w: 0.024, th: 0.015, g: 0.4, free: true, even: true, loose: 0.05 }); } },
  rue: { fn: (k) => { k.cap({ off: 0.006 }); nape(k, { len: 0.075, n: 6, split: 0.8, m: 0.008 }); slick(k, { len: 0.25, lift: 0.06, m: 0.013, g: 0.7, pull: [0, -0.2, -0.1], split: 0.86, h: 0.22, n: 9, tip: 0, lj: 0.05 }); } },
  mako: { fn: (k) => { k.cap({ off: 0.005 }); slick(k, { len: 0.19, lift: 0.08, m: 0.009, g: 0.8, pull: [0, -0.2, -0.1], split: 0.88, h: 0.2, n: 8, tip: 0, lj: 0.04, spread: 80 }); } },
  sora: { tip: ['#ffb0c8', 0.6], fn: (k) => { spiky(k, 0.6); k.cap(); nape(k, { a: [84, 276], e: [10, 2], n: 6, len: 0.11, lift: 0.2, flick: 0.6, split: 0.4 }); fringe(k, { len: 0.122, sweep: 0.55, n: 5, spread: 64 });
    tufts(k, [[64, 24, 0.135, 0.036, 0.52], [100, 24, 0.14, 0.037, 0.5], [138, 26, 0.135, 0.037, 0.44], [172, 28, 0.125, 0.036, 0.4], [18, 60, 0.125, 0.035, 0.56], [58, 50, 0.15, 0.038, 0.62], [102, 50, 0.155, 0.039, 0.6], [146, 52, 0.145, 0.038, 0.52], [0, 84, 0.15, 0.038, 0.68], [76, 74, 0.155, 0.039, 0.7], [150, 78, 0.15, 0.039, 0.62]], { mirror: true, lean: [0.95, 0.1, -0.3], g: 0.42, fall: 0.35 }); } },
  ryo: { tip: ['#4a5068', 0.35], fn: (k) => { k.cap({ off: 0.007, high: -8 }); nape(k, { a: [72, 288], e: [18, 4], n: 9, len: 0.075, lift: 0.1, m: 0.008, split: 0.66 }); whorl(k, { from: 60, to: 300, n: 8, L: [0.12, 0.125, 0.12], lift: 0.05, r: 8, m: 0.015, split: 0.66, g: 0.9 }); slick(k, { high: -8, len: 0.18, spread: 66, n: 8, lift: 0.17, split: 0.66, m: 0.017, g: 0.55, pull: [-0.75, -0.1, -0.35], fan: -0.3, h: 0.4, tip: 0.004, loose: 0 }); fringe(k, { len: 0.078, e: 45, n: 4, spread: 46, sweep: 0.55, step: 0.0095, lift: 0.36, split: 0.26, sj: 0.3, lj: 0.5, g: 1.0, loose: 0.03, wide: 0.03 }); } },
  itsuki: { tip: ['#b8a8d8', 0.55], fn: (k) => WEAR.long(k, { len: 0.58, part: 14, wave: 0.8, pull: [0, 0, -0.36], vol: 0.8, flick: 0.35, under: { split: 0.5 }, over: { wave: 0.6, split: 0.46, from: 40, fz: -0.55 }, bangs: { part: 14, len: 0.145, n: 5, spread: 62, open: 0.95 } }) },
  itsuki2: { tip: ['#a86aff', 0.8], fn: (k) => WEAR.long(k, { len: 0.7, part: -12, wave: 0.9, pull: [0, 0.1, -0.34], vol: 1.0, flick: 0.5, under: { split: 0.44, wave: 0.6 }, over: { wave: 0.8, split: 0.4 }, bangs: { part: -12, len: 0.14, n: 5, spread: 62, open: 0.95, wave: 0.4 } }) },
};
const DONE = new Map();
// this hero's hair as one mesh in the rest pose, or null for a bare head, a hood or a helmet
export function hairFor(id) { const S = STYLE[id]; if (!S) return null; if (!DONE.has(id)) { const k = new Groom(id); HIGH = S.high || 0; S.fn(k); HIGH = 0; DONE.set(id, k.make()); } return { geo: DONE.get(id), tip: S.tip || null }; }
