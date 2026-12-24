// hair.js: every hero's own hair, grown lock by lock (Ray, 2026-12-24: "overall improvement on character appearance design").
// The kit has eleven heads of hair for 65 heroes: the spiky one read as a paper crown, the long and short ones had one
// saw-tooth fringe between them, and none was the hair of the roster art. Here a lock is a strand: it leaves the scalp in
// some direction, falls, is pushed out of the head, the neck and the shoulders, and gets a body that ends in a point. A
// style is a few rows of locks; STYLE has one entry a hero, read off the roster art (assets/heroes/hero_<id>.png).
// Everything is in the kit's rest pose (Y up, +Z the hero's front, +X the hero's left) and hangs on the head's bone; long
// hair hands over to the chest on its way down. One mesh a head, built once and shared by every copy of that hero.
import * as THREE from 'three';

const PI = Math.PI, DEG = PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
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
function pushOut(p, m) {
  _d.subVectors(p, CENTRE); const r = _d.length() || 1e-6, e = Math.asin(clamp(_d.y / r, -1, 1)) / DEG, a = Math.atan2(_d.x, _d.z) / DEG;
  if (e > -62) { const k = skull(a, e) + m; if (r < k) p.copy(CENTRE).addScaledVector(_d, k / r); }
  if (p.y < TRUNK[0][0]) { let i = 1; while (i < TRUNK.length - 1 && TRUNK[i][0] > p.y) i++; const A = TRUNK[i - 1], B = TRUNK[i], t = clamp((A[0] - p.y) / (A[0] - B[0]), 0, 1), w = mix(A[1], B[1], t) + m, d = mix(p.z > 0 ? A[2] : A[3], p.z > 0 ? B[2] : B[3], t) + m, q = Math.hypot(p.x / w, p.z / d); if (q < 1) { const k = 1 / Math.max(q, 0.05); p.x *= k; p.z *= k; } }
}

export class Groom {
  constructor(seed) { this.s = 0; for (const ch of seed) this.s = (this.s * 31 + ch.charCodeAt(0)) >>> 0; this.pos = []; this.idx = []; this.loose = []; this.n = 0; this.id = 0; }
  rnd(a = 0, b = 1) { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return a + (b - a) * (this.s / 4294967296); }
  jit(k) { return this.rnd(-k, k); }
  // one lock. p: where it leaves the head, v: which way. o: { len, w: half its width, th: its thickness, g: how fast it falls,
  // pull: [x, y, z] a steady drift, flick: the tip lifts off, m: how far it keeps off the skin, seg, loose: how much it swings, blunt }
  lock(p, v, o = {}) {
    const L = o.len || 0.1, n = o.seg || (L > 0.3 ? 11 : L > 0.16 ? 8 : 6), h = L / n, d = v.clone().normalize(), q = p.clone(), P = [p.clone()], g = o.g ?? 1, m = o.m ?? 0.009, pull = o.pull || [0, 0, 0], out = V(0, 0, 0), was = V(0, 0, 0);
    for (let i = 1; i <= n; i++) {
      const s = i / n; d.x += pull[0] * h * 10; d.y += (pull[1] - g) * h * 10; d.z += pull[2] * h * 10;
      if (o.flick && s > 0.55) { out.subVectors(q, CENTRE); if (q.y < 1.5) out.y = 0; out.normalize(); d.addScaledVector(out, o.flick * h * 10); d.y += o.flick * 0.6 * h * 10; }
      if (o.curl) { const a = s * o.curl * PI * 2 + (o.phase || 0); d.x += Math.cos(a) * 0.5 * h * 10; d.z += Math.sin(a) * 0.35 * h * 10; }
      if (o.aim) { out.subVectors(o.aim, q); const far = out.length(); if (far > 0.02) d.lerp(out.divideScalar(far), 0.55); }
      d.normalize(); was.copy(q); q.addScaledVector(d, h); if (o.free !== true) pushOut(q, m + (o.rise || 0) * s); d.subVectors(q, was); if (d.lengthSq() < 1e-10) d.set(0, -1, 0); d.normalize(); q.copy(was).addScaledVector(d, h); P.push(q.clone());
    }
    this.tube(P, o); return P;
  }
  // a body round a line of points: a flat lens with a ridge along its outer side, widest near the root, ending in a point
  tube(P, o = {}) {
    const n = P.length - 1, W = o.w || 0.02, H = o.th || W * 0.5, T = V(0, 0, 0), N = V(0, 0, 0), B = V(0, 0, 0), base = this.n, loose = o.loose ?? clamp(P[0].distanceTo(P[n]) * 1.5 - 0.06, 0, 0.6), id = this.id++, shade = id % 6;
    const RIM = [[-1, 0], [-0.55, 0.72], [0, 1], [0.55, 0.72], [1, 0], [0, -0.5]], K = RIM.length;
    for (let i = 0; i < n; i++) {
      const s = i / n; T.subVectors(P[i + 1], P[Math.max(0, i - 1)]).normalize(); N.subVectors(P[i], CENTRE); if (P[i].y < 1.54) { const k = clamp((1.54 - P[i].y) / 0.08, 0, 1); N.y *= 1 - k; if (Math.hypot(N.x, N.z) < 0.01) N.z = -1; } if (o.up) N.set(...o.up); N.normalize(); N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-6) N.set(0, 0, 1).addScaledVector(T, -T.z); N.normalize(); B.crossVectors(T, N).normalize();
      if (o.turn) { const c = Math.cos(o.turn), si = Math.sin(o.turn), n0 = N.clone(); N.multiplyScalar(c).addScaledVector(B, si); B.multiplyScalar(c).addScaledVector(n0, -si); }
      const k = Math.min(1, (o.root ?? 0.62) + s * 1.9) * (o.even ? Math.pow(1 - Math.pow(s, 6), 0.5) : Math.pow(1 - Math.pow(s, o.sharp || 1.7), 0.85)), w = W * k, t = H * Math.min(1, 0.7 + s * 2) * Math.pow(1 - Math.pow(s, 2.4), 0.8);
      for (const [x, y] of RIM) { this.pos.push(P[i].x + B.x * x * w + N.x * y * t, P[i].y + B.y * x * w + N.y * y * t, P[i].z + B.z * x * w + N.z * y * t); this.loose.push(loose * s ** 1.4, 2, 1 + shade * 2 + s * 0.98); }
    }
    this.pos.push(P[n].x, P[n].y, P[n].z); this.loose.push(loose, 2, 1 + shade * 2 + 0.98); this.n += n * K + 1;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < K; j++) { const a = base + i * K + j, b = base + i * K + (j + 1) % K; this.idx.push(a, b, a + K, b, b + K, a + K); }
    for (let j = 0; j < K; j++) this.idx.push(base + (n - 1) * K + j, base + (n - 1) * K + (j + 1) % K, base + n * K);
    if (o.shut) { for (let j = 1; j < K - 1; j++) this.idx.push(base, base + j + 1, base + j); }
  }
  // rows of locks. a: [from, to] round the head (0 the front, 90 the hero's left ear, 180 the back), n of them, e: how high they are
  // rooted (a number, or [at both ends, in the middle]). flow: 'out' from the crown, or a direction [x, y, z] the hair is combed in;
  // lift: 0 flat on the head to 1 straight up off it; jit: how untidy
  row(o) {
    const [a0, a1] = o.a, n = o.n || 6, jit = o.jit ?? 1;
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0.5, a = mix(a0, a1, t) + this.jit(4) * jit, e = (Array.isArray(o.e) ? mix(o.e[0], o.e[1], Math.sin(t * PI)) : o.e) + this.jit(3) * jit, N = dirOf(a, e), f = o.flow === 'out' ? N.clone().addScaledVector(this.crown || dirOf(180, 62), -N.dot(this.crown || dirOf(180, 62))).normalize() : typeof o.flow === 'function' ? o.flow(a, e, t) : o.flow || [0, -1, 0], F = f.isVector3 ? f.clone() : V(...f);
      F.x += this.jit(0.16) * jit; F.z += this.jit(0.12) * jit; F.addScaledVector(N, -F.dot(N)); if (F.lengthSq() < 1e-5) F.set(0, -1, 0); F.normalize();
      const lift = clamp((o.lift ?? 0.25) + this.jit(0.07) * jit, 0, 1), v = F.multiplyScalar(1 - lift).addScaledVector(N, lift), len = (typeof o.len === 'function' ? o.len(t, a, e) : o.len || 0.1) * (1 + this.jit(0.14) * jit), w = (typeof o.w === 'function' ? o.w(t, a) : o.w || 0.022) * (1 + this.jit(0.3) * Math.min(1, jit));
      this.lock(scalp(a, e, o.off ?? 0.002), v, Object.assign({}, o, { len, w, th: o.th ? o.th : undefined, phase: this.rnd(0, 6) }));
    }
    return this;
  }
  // the hair that lies on the head under the locks. line(a): how low it comes at each side; off: how thick it is
  cap(o = {}) {
    const n = 36, rows = 7, base = this.n, line = o.line || hairline(o), off = o.off ?? 0.009;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const a = i / n * 360 - 180, lo = line(a), t = j / rows, e = mix(lo, 90, t ** 0.9), k = j === 0 ? -0.004 : off * Math.min(1, 0.55 + j * 0.3) * (o.vol ? 1 + o.vol * Math.sin(t * PI * 0.8) : 1), p = scalp(a, e, k); this.pos.push(p.x, p.y, p.z); this.loose.push(0, 2, 13.15 + t * 0.2); }
    this.n += (rows + 1) * n; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, b = base + j * n + (i + 1) % n; this.idx.push(a, b, a + n, b, b + n, a + n); }
    return this;
  }
  ball(p, r, o = {}) { const g = new THREE.SphereGeometry(1, 12, 9), P = g.attributes.position, I = g.index, s = o.s || [1, 1, 1], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), q = V(0, 0, 0), base = this.n, shade = this.id++ % 6; for (let i = 0; i < P.count; i++) { q.set(P.getX(i) * r * s[0], P.getY(i) * r * s[1], P.getZ(i) * r * s[2]).applyMatrix4(m).add(p); this.pos.push(q.x, q.y, q.z); this.loose.push(o.loose || 0, 2, 1 + shade * 2 + 0.25 + 0.3 * (0.5 - P.getY(i) * 0.5)); } for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i)); this.n += P.count; return this; }
  // a gathered tail from p in direction v: a round body of locks. A braid is the same line with knots along it
  tail(p, v, o = {}) {
    const L = o.len || 0.4, n = o.n || 7, r = o.r || 0.035;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + 0.4, side = V(0, 0, 0).crossVectors(v, V(0, 1, 0.2)).normalize(), up = V(0, 0, 0).crossVectors(side, v).normalize(), off = side.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r), q = p.clone().addScaledVector(off, 0.5), d = v.clone().addScaledVector(off, o.spread ?? 6);
      this.lock(q, d, Object.assign({ w: r * 0.78, th: r * 0.6, g: 0.55, m: 0.02 + (i % 3) * 0.008, loose: 0.7, seg: 10, sharp: 2.6 }, o, { len: L * (1 + this.jit(0.12)), up: null, phase: i })); }
    return this;
  }
  braid(p, v, o = {}) {
    const seg = o.seg || 14, r = o.r || 0.026, line = o.path && new THREE.CatmullRomCurve3(o.path.map((q) => V(...q))), L = line ? line.getLength() : o.len || 0.45, h = L / seg, d = (v || V(0, -1, 0)).clone().normalize(), P = line ? line.getSpacedPoints(seg) : [p.clone()], q = P[0].clone(), was = V(0, 0, 0), pull = o.pull || [0, 0, 0];
    if (!line) for (let i = 1; i <= seg; i++) { d.x += pull[0] * h * 10; d.y += (pull[1] - (o.g ?? 0.9)) * h * 10; d.z += pull[2] * h * 10; d.normalize(); was.copy(q); q.addScaledVector(d, h); pushOut(q, o.m ?? 0.026); d.subVectors(q, was).normalize(); q.copy(was).addScaledVector(d, h); P.push(q.clone()); }
    const N = V(0, 0, 0), B = V(0, 0, 0), T = V(0, 0, 0), M = new THREE.Matrix4(), e = new THREE.Euler();
    for (let i = 0; i < seg; i++) { const s = i / seg; T.subVectors(P[i + 1], P[i]).normalize(); N.copy(P[i]).sub(CENTRE); N.y = 0; if (N.lengthSq() < 1e-5) N.z = -1; N.normalize().addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
      const k = r * (1 - 0.35 * s) * (i === 0 ? 0.8 : 1), sd = i % 2 ? 1 : -1; M.makeBasis(B, T, N); e.setFromRotationMatrix(M); const c = P[i].clone().lerp(P[i + 1], 0.5).addScaledVector(B, sd * k * 0.42); this.ball(c, k, { s: [0.92, 1.25, 0.78], r: [e.x, e.y, e.z], loose: (o.loose ?? 0.5) * s ** 1.3 }); }
    const end = P[seg], tip = P[seg - 1]; for (let k = -1; k <= 1; k++) this.lock(end.clone(), V(0, 0, 0).subVectors(end, tip).add(V(k * h * 0.35, 0, 0)), { len: r * 3.4, w: r * 0.55, g: 0.4, m: 0.02, loose: o.loose ?? 0.5, seg: 5 });
    return P;
  }
  // a knot of hair at p: a ball with locks wound over it
  bun(p, r, o = {}) {
    this.ball(p, r, { s: o.s || [1, 0.92, 1] });
    const n = o.n || 5, ax = (o.axis ? V(...o.axis) : V(0, 1, -0.35)).normalize(), u = V(0, 0, 0).crossVectors(ax, V(1, 0.1, 0)).normalize(), w = V(0, 0, 0).crossVectors(ax, u);
    for (let i = 0; i < n; i++) { const P = [], a0 = i / n * PI * 2; for (let j = 0; j <= 7; j++) { const t = j / 7, a = a0 + t * 2.3, h = mix(-0.62, 0.72, t) * r, q = Math.sqrt(Math.max(0.05, 1 - (h / r) ** 2 * 0.95)) * r * 1.05; P.push(p.clone().addScaledVector(u, Math.cos(a) * q).addScaledVector(w, Math.sin(a) * q).addScaledVector(ax, h)); }
      this.tubeAbout(P, p, { w: r * 0.36, th: r * 0.2, loose: 0, root: 0.4 }); }
    return this;
  }
  tubeAbout(P, c, o) { const keep = CENTRE.clone(); CENTRE.copy(c); this.tube(P, o); CENTRE.copy(keep); }
  make() {
    const g = new THREE.BufferGeometry(), n = this.n, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals(); g.setAttribute('aLoose', new THREE.Float32BufferAttribute(this.loose, 3));
    g.userData = { shared: true, bones(head, chest) { for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i), k = clamp((y - 1.16) / 0.32, 0, 1); SI[i * 4] = head; SI[i * 4 + 1] = chest; SW[i * 4] = k; SW[i * 4 + 1] = 1 - k; } g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); } };
    return g;
  }
}
// how low the hair comes round the head: the forehead, the temples, a sideburn before the ear, the nape. high: a higher forehead
function hairline(o = {}) { const T = [[0, 40 + (o.high || 0)], [28, 41 + (o.high || 0)], [48, 34 + (o.high || 0) * 0.6], [66, 16], [80, o.burn ?? 0], [94, 6], [110, 2], [124, -16], [144, -38], [180, o.nape ?? -52]]; return (a) => { a = Math.abs(a); let i = 1; while (i < T.length - 1 && T[i][0] < a) i++; return mix(T[i - 1][1], T[i][1], clamp((a - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), 0, 1)); }; }

// ── ways to wear it ──
const K = (x, y, z) => V(x, y, z), side = (k) => (k < 0 ? -1 : 1);
// bangs: from above the forehead forward and down. part: where they divide (degrees, + the hero's left); sweep: all to one side
function bangs(k, o = {}) {
  const n = o.n || 7, sp = o.spread || 56, L = o.len || 0.085, part = o.part ?? null;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = mix(-sp, sp, t) + k.jit(3), e = 53 - Math.abs(a) * 0.17 + k.jit(2), s = part === null ? (o.sweep || 0) : side(a - part) * (o.open ?? 0.85), x = s + Math.sin(a * DEG) * 0.35 + k.jit(0.12), far = part === null ? Math.abs(a) / sp : Math.min(1, Math.abs(a - part) / sp);
    k.lock(scalp(a, e, 0.004), V(x, 0.12, 0.95), { len: L * (0.82 + 0.5 * far) * (1 + k.jit(0.1)), w: (o.w || 0.021) * (1 + k.jit(0.12)), g: o.g ?? 1.5, m: 0.011 + (i % 2) * 0.004, pull: [s * 0.5, 0, 0.1], loose: 0.06, flick: o.flick, seg: 7, curl: o.curl, phase: i }); }
}
// one long lock before each ear. L, R: how long on the hero's left and right
function forelocks(k, L = 0.2, R = L, o = {}) { for (const [s, len] of [[1, L], [-1, R]]) if (len) for (let i = 0; i < (o.n || 2); i++) k.lock(scalp(s * (62 + i * 13), 30 - i * 4, 0.004), V(s * 0.55, -0.3, 0.35 - i * 0.2), Object.assign({ len: len * (1 - i * 0.16), w: 0.019, th: 0.012, g: 1.5, m: 0.013, loose: Math.min(0.4, len * 1.4) }, o, { phase: i + s })); }
const WEAR = {
  // falls from the crown on every side
  short(k, o = {}) {
    const L = o.len || 0.08, q = { w: o.w || 0.022, lift: o.lift ?? 0.22, g: o.g ?? 0.9, jit: o.jit ?? 1, flick: o.flick, curl: o.curl, flow: o.flow || 'out' }; k.cap(o);
    k.row(Object.assign({}, q, { a: [-170, 145], n: 8, e: 76, len: L * 1.35, m: 0.02, w: q.w * 1.25 })); k.row(Object.assign({}, q, { a: [62, 298], n: 9, e: 50, len: L * 1.3, m: 0.017, w: q.w * 1.3 })); k.row(Object.assign({}, q, { a: [78, 282], n: 9, e: 24, len: L * 1.1, m: 0.012, w: q.w * 1.2, lift: q.lift * 0.8 })); k.row(Object.assign({}, q, { a: [112, 248], n: 7, e: -2, len: L * 0.9, m: 0.008, flow: [0, -1, -0.12], lift: q.lift * 0.45, w: q.w * 1.1 }));
    for (const s of [-1, 1]) k.lock(scalp(s * 74, 24, 0.003), V(s * 0.3, -1, 0.1), { len: o.burn2 || 0.055, w: 0.016, th: 0.008, m: 0.008, loose: 0 });
    if (o.bangs !== null) bangs(k, Object.assign({ len: L * 1.05 }, o.bangs));
  },
  // combed back off the forehead
  back(k, o = {}) {
    const L = o.len || 0.13, back = o.pull || [0, -0.15, -1.0], q = { w: o.w || 0.027, lift: o.lift ?? 0.3, g: o.g ?? 0.2, jit: o.jit ?? 1, flick: o.flick ?? 0.4, curl: o.curl, pull: back }; k.cap(o); const f = o.flow || [0, 0.35, -1];
    k.row(Object.assign({}, q, { a: [-68, 68], n: 8, e: [22, 45], len: L * 1.35, flow: f, m: 0.016 })); k.row(Object.assign({}, q, { a: [-104, 104], n: 8, e: [34, 66], len: L * 1.3, flow: f, m: 0.024, lift: q.lift * 0.9 })); k.row(Object.assign({}, q, { a: [-160, 160], n: 6, e: 82, len: L * 1.2, flow: f, m: 0.026, lift: q.lift * 0.8 }));
    k.row(Object.assign({}, q, { a: [84, 276], n: 10, e: 42, len: L * 1.1, flow: [0, -0.35, -1], m: 0.018, lift: q.lift * 0.75, g: q.g + 0.3 })); k.row(Object.assign({}, q, { a: [86, 274], n: 10, e: 16, len: L, flow: [0, -0.7, -0.8], m: 0.012, lift: q.lift * 0.6, g: q.g + 0.4 })); k.row(Object.assign({}, q, { a: [118, 242], n: 7, e: -8, len: L * 0.8, flow: [0, -1, -0.4], m: 0.009, lift: q.lift * 0.5, g: q.g + 0.5 }));
  },
  // long hair, parted. part: degrees; len: from the crown; wave: how much it curls
  long(k, o = {}) {
    const L = o.len || 0.5, part = o.part ?? 0, j = o.jit ?? 0.7, q = { g: o.g ?? 1.3, jit: j, curl: o.wave, th: o.th || 0.013, pull: o.pull, sharp: 2.4, flick: o.flick }; k.cap(Object.assign({ off: 0.012 }, o));
    const over = (a) => { const s = side(((a - part + 540) % 360) - 180); return [s * 0.9, -0.1, Math.abs(a) < 90 ? -0.25 : -0.5]; };
    k.row(Object.assign({}, q, { a: [part - 150, part - 8], n: 7, e: 74, len: L * (o.top ?? 0.72), w: 0.04, lift: 0.08, flow: over, m: 0.021 })); k.row(Object.assign({}, q, { a: [part + 8, part + 150], n: 7, e: 74, len: L * (o.top ?? 0.72), w: 0.04, lift: 0.08, flow: over, m: 0.023 }));
    k.row(Object.assign({}, q, { a: [84, 276], n: 13, e: 44, len: (t) => L * (0.86 + 0.14 * Math.sin(t * PI)), w: 0.034, lift: 0.12, flow: [0, -1, -0.12], m: 0.017 })); k.row(Object.assign({}, q, { a: [92, 268], n: 11, e: 16, len: (t) => L * (0.8 + 0.12 * Math.sin(t * PI)), w: 0.032, lift: 0.1, flow: [0, -1, -0.1], m: 0.01 }));
    for (const s of [-1, 1]) k.lock(scalp(s * 80, 26, 0.004), V(s * 0.4, -1, -0.15), { len: L * 0.7, w: 0.026, th: 0.013, g: 1.3, m: 0.013, curl: o.wave, sharp: 2.2 });
    if (o.bangs !== null) bangs(k, Object.assign({ part, len: 0.11, n: 6, spread: 50, open: 1.1 }, o.bangs));
  },
  // gathered to a knot: every lock is combed to it over the head
  up(k, knot, o = {}) {
    k.cap(Object.assign({ off: 0.007, high: o.high ?? 3 }, o)); const kn = knot.clone(), n = o.n || 22;
    for (let i = 0; i < n; i++) { const a = -180 + (i + 0.5) / n * 360, e = hairline({ high: o.high ?? 3 })(a) + 5, p = scalp(a, e, 0.002); k.lock(p, kn.clone().sub(p), { len: p.distanceTo(kn) * 1.12, w: 0.021, th: 0.0075, g: 0, m: 0.007 + (i % 2) * 0.003, aim: kn, loose: 0, seg: 7, root: 0.8, sharp: 3 }); }
    k.row({ a: [152, 208], n: 5, e: -48, len: 0.042, w: 0.011, th: 0.006, lift: 0.12, g: 0.6, m: 0.006 });      // what is too short to be tied
  },
};

// one entry a hero. tip: the colour the ends run to; ink: how thick the outline is
export const STYLE = {
  kael: { tip: ['#9fb2e6', 0.55], fn: (k) => WEAR.short(k, { len: 0.105, lift: 0.42, jit: 1.5, g: 0.75, flick: 0.35, bangs: { len: 0.105, sweep: -0.5, n: 8, w: 0.023 } }) },
  nyra: { tip: ['#4a62c0', 0.4], fn: (k) => { WEAR.up(k, K(0.045, 1.565, -0.098), { high: 0 }); bangs(k, { part: -26, len: 0.125, n: 7, spread: 54, open: 1.0, w: 0.024 }); forelocks(k, 0.15, 0.17); k.braid(null, null, { path: [[0.04, 1.57, -0.1], [0.1, 1.5, -0.085], [0.135, 1.465, 0.0], [0.128, 1.4, 0.105], [0.105, 1.28, 0.16], [0.09, 1.12, 0.168], [0.085, 1.0, 0.165]], r: 0.031, seg: 16, loose: 0.3 }); } },
  isolde: { tip: ['#b4d4f6', 0.6], fn: (k) => WEAR.long(k, { top: 0.95, len: 0.62, part: -14, jit: 0.6, pull: [0, 0, -0.12], wave: 0.5, bangs: { part: -14, len: 0.13, n: 5, spread: 44, open: 1.3, w: 0.025 } }) },
  pyra: { tip: ['#ffd24a', 0.95], fn: (k) => { WEAR.back(k, { len: 0.21, lift: 0.4, g: 0, flick: 0.25, jit: 1.5, curl: 1.0, w: 0.031, flow: [0, 0.5, -1], pull: [0, 0.05, -0.8] }); k.row({ a: [100, 260], n: 9, e: 6, len: 0.26, w: 0.028, lift: 0.2, flow: [0, -0.7, -0.8], g: 0.35, curl: 1.1, jit: 1.4, flick: 0.4 }); forelocks(k, 0.12, 0.12, { curl: 0.8 }); } },
  gale: { tip: ['#a8f4d8', 0.55], fn: (k) => { WEAR.back(k, { len: 0.14, lift: 0.34, jit: 1.2, flick: 0.6, w: 0.028 }); bangs(k, { part: 12, len: 0.1, n: 5, spread: 46, open: 1.0 }); forelocks(k, 0.12, 0.12); } },
  ashka: { fn: (k) => k.cap({ off: 0.0055, high: 2 }) },
  dyna: { tip: ['#fff0a8', 0.5], fn: (k) => { k.cap({ off: 0.006 }); k.row({ a: [58, 302], n: 14, e: 20, len: 0.14, w: 0.024, lift: 0.34, flow: [0, -1, -0.1], g: 0.8, jit: 1.6, flick: 0.9 }); k.row({ a: [96, 264], n: 9, e: -4, len: 0.1, w: 0.022, lift: 0.3, g: 0.8, jit: 1.5, flick: 0.8 }); bangs(k, { len: 0.075, n: 6, sweep: 0.35, spread: 52, g: 1.2 }); forelocks(k, 0.13, 0.13, { flick: 0.8 }); } },
  orin: { tip: ['#e07aff', 0.7], fn: (k) => { k.cap({ off: 0.006 }); const up = [-0.25, 0.75, 0.45]; k.row({ a: [-46, 46], n: 7, e: 50, len: 0.115, w: 0.022, lift: 0.62, flow: up, g: -0.05, jit: 1.2 }); k.row({ a: [-80, 80], n: 7, e: 66, len: 0.125, w: 0.023, lift: 0.7, flow: up, g: -0.05, jit: 1.2 }); k.row({ a: [100, 260], n: 7, e: 68, len: 0.1, w: 0.022, lift: 0.62, flow: [0, 0.4, -0.6], g: 0.1, jit: 1.2 }); k.row({ a: [110, 250], n: 8, e: 44, len: 0.065, w: 0.018, lift: 0.4, flow: [0, -0.5, -0.8], jit: 1 }); } },
  mira: { tip: ['#e8ecff', 0.4], fn: (k) => WEAR.long(k, { top: 1, len: 0.62, part: 6, jit: 0.35, bangs: { part: 6, len: 0.14, n: 6, spread: 48, open: 1.2 } }) },
  bando: { tip: ['#a87048', 0.5], fn: (k) => { WEAR.short(k, { len: 0.105, lift: 0.52, jit: 1.6, g: 0.35, flick: 0.4, flow: (a, e) => [Math.sin(a * DEG) * 0.6, 0.6, -0.9], bangs: { len: 0.07, sweep: 0.3, n: 6, g: 1.1 } }); } },
  sen: { fn: (k) => { const p = K(0, 1.775, -0.055); WEAR.up(k, p); k.bun(p.clone().add(V(0, 0.028, -0.004)), 0.032, { axis: [0, 1, -0.2] }); for (let i = 0; i < 4; i++) k.lock(p.clone().add(V(0, 0.05, -0.01)), V((i - 1.5) * 0.4, 0.8, -0.5), { len: 0.075, w: 0.01, g: 1.0, free: true, loose: 0.15 }); k.lock(scalp(16, 48), V(0.35, 0.2, 1), { len: 0.15, w: 0.014, g: 1.4, m: 0.012, loose: 0.12 }); k.lock(scalp(-14, 48), V(-0.4, 0.2, 1), { len: 0.13, w: 0.013, g: 1.4, m: 0.012, loose: 0.12 }); forelocks(k, 0.15, 0.17, { n: 1 }); } },
  vega: { tip: ['#6a4ae0', 0.5], fn: (k) => WEAR.long(k, { len: 0.7, part: 0, jit: 0.45, wave: 0.35, bangs: { part: 0, len: 0.13, n: 6, spread: 46, open: 1.25 } }) },
  tessa: { tip: ['#ff9a5a', 0.45], fn: (k) => WEAR.short(k, { len: 0.105, lift: 0.3, jit: 1.2, flick: 0.6, bangs: { part: -20, len: 0.1, n: 7, open: 0.9 } }) },
  jax: { fn: (k) => { k.row({ a: [72, 288], n: 13, e: 12, len: 0.075, w: 0.02, lift: 0.18, jit: 1.1 }); k.row({ a: [112, 248], n: 8, e: -10, len: 0.055, w: 0.02, lift: 0.15, jit: 1.1 }); } },
  ferra: { tip: ['#ff9aa8', 0.5], fn: (k) => { for (let i = 0; i < 9; i++) { const t = i / 8, a = t < 0.42 ? 0 : 180, e = t < 0.42 ? mix(42, 90, t / 0.42) : mix(90, -2, (t - 0.42) / 0.58), N = dirOf(a, e), L = 0.105 + 0.075 * Math.sin(Math.min(1, t * 1.25) * PI) + 0.02; k.lock(scalp(a, e, -0.006), N.clone().add(V(0, 0.22, -0.42)), { len: L, w: 0.03, th: 0.011, g: 0, pull: [0, 0, -0.18], up: [1, 0, 0], free: true, loose: 0.08, root: 1, sharp: 1.5 }); } } },
  kiri: { fn: (k) => { const b = [1, -1].map((s) => K(s * 0.082, 1.752, -0.048)); k.cap({ off: 0.008 }); for (const p of b) for (let i = 0; i < 11; i++) { const s = side(p.x), a = s * (12 + i * 16.5), e = hairline({ high: 0 })(a) + 6, q = scalp(a, e, 0.002); k.lock(q, p.clone().sub(q), { len: q.distanceTo(p) * 1.1, w: 0.02, th: 0.0075, g: 0, m: 0.008, aim: p, loose: 0, root: 0.8, sharp: 3 }); } for (const p of b) k.bun(p.clone().addScaledVector(p.clone().sub(CENTRE).normalize(), 0.022), 0.044, { axis: [side(p.x), 0.8, -0.3] }); bangs(k, { part: 10, len: 0.092, n: 7, spread: 52, open: 0.8 }); forelocks(k, 0.2, 0.18); } },
  tarn: { fn: (k) => WEAR.short(k, { len: 0.045, lift: 0.34, jit: 1.1, w: 0.017, g: 0.5, bangs: { len: 0.045, sweep: 0.2, n: 7, w: 0.016, g: 0.7 } }) },
  maren: { tip: ['#8fe6da', 0.6], fn: (k) => WEAR.long(k, { len: 0.62, part: 16, wave: 0.9, jit: 0.8, pull: [0, 0, -0.06], bangs: { part: 16, len: 0.135, n: 6, spread: 50, open: 1.15 } }) },
  yara: { tip: ['#e8a05a', 0.5], fn: (k) => { const p = K(0, 1.752, -0.098); WEAR.up(k, p, { high: 1 }); k.ball(p.clone().add(V(0, 0.008, -0.012)), 0.026, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.01, -0.02)), V(0, 0.55, -1), { len: 0.66, r: 0.034, n: 8, g: 0.8, wave: 0.3 }); bangs(k, { part: 18, len: 0.12, n: 5, spread: 50, open: 1.15 }); forelocks(k, 0.18, 0.2); } },
  brann: { tip: ['#8a5a38', 0.4], fn: (k) => { WEAR.back(k, { len: 0.17, lift: 0.2, g: 0.35, jit: 1.1, w: 0.033, flick: 0.15 }); k.row({ a: [84, 276], n: 13, e: 8, len: 0.27, w: 0.031, lift: 0.18, g: 1.1, jit: 1.2, flow: [0, -1, -0.15], m: 0.014 }); beard(k, 0.17, 1.1); } },
  rook: { tip: ['#58e0d4', 0.6], fn: (k) => WEAR.short(k, { len: 0.1, lift: 0.55, jit: 1.5, g: 0.3, flick: 0.4, bangs: { len: 0.075, sweep: -0.35, n: 7, g: 0.9 } }) },
  sable: { tip: ['#5a34b0', 0.6], fn: (k) => WEAR.long(k, { len: 0.72, part: 22, wave: 0.7, jit: 0.8, pull: [0, 0, -0.1], vol: 0.5, bangs: { part: 22, len: 0.15, n: 6, spread: 52, open: 1.05, w: 0.025 } }) },
  moro: { tip: ['#5a5e90', 0.4], fn: (k) => { const p = K(0, 1.77, -0.06); WEAR.up(k, p); k.bun(p.clone().add(V(0, 0.026, -0.006)), 0.031, { axis: [0, 1, -0.2] }); for (let i = 0; i < 5; i++) k.lock(p.clone().add(V(0, 0.045, -0.012)), V((i - 2) * 0.35, 0.9, -0.6), { len: 0.09, w: 0.012, g: 0.9, free: true, loose: 0.15 }); bangs(k, { part: 24, len: 0.13, n: 5, spread: 46, open: 0.95 }); forelocks(k, 0.17, 0.2, { n: 1 }); } },
  pell: { tip: ['#8a2a6a', 0.5], fn: (k) => WEAR.short(k, { len: 0.095, lift: 0.42, jit: 1.7, g: 0.6, curl: 0.9, flick: 0.5, bangs: { len: 0.085, sweep: 0.3, n: 7, curl: 0.8 } }) },
  hollis: { fn: (k) => { k.row({ a: [84, 276], n: 14, e: 6, len: 0.07, w: 0.022, lift: 0.16, jit: 1.1 }); k.row({ a: [104, 256], n: 10, e: -14, len: 0.06, w: 0.022, lift: 0.16, jit: 1.1 }); beard(k, 0.3, 1.35); } },
  kestra: { tip: ['#ff6a3a', 0.65], fn: (k) => { const p = K(0, 1.758, -0.095); WEAR.up(k, p, { high: 1 }); k.ball(p.clone().add(V(0, 0.01, -0.012)), 0.027, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.012, -0.02)), V(0, 0.7, -1), { len: 0.56, r: 0.04, n: 9, g: 0.75, curl: 0.9, spread: 8 }); bangs(k, { part: -16, len: 0.105, n: 6, spread: 50, open: 0.95 }); forelocks(k, 0.16, 0.14, { curl: 0.7 }); } },
  ivo: { fn: (k) => { k.cap({ off: 0.007 }); const up = (a, e) => [Math.sin(a * DEG) * 0.75, 0.55, -0.55 + Math.cos(a * DEG) * 0.35]; k.row({ a: [-58, 58], n: 7, e: [38, 50], len: (t) => 0.13 + 0.05 * Math.sin(t * PI), w: 0.034, th: 0.024, lift: 0.72, flow: up, g: 0, jit: 0.8 }); k.row({ a: [-96, 96], n: 7, e: [38, 72], len: 0.2, w: 0.037, th: 0.027, lift: 0.78, flow: up, g: 0, jit: 0.8 }); k.row({ a: [100, 260], n: 7, e: 60, len: 0.2, w: 0.037, th: 0.027, lift: 0.72, flow: up, g: 0, jit: 0.8 }); k.row({ a: [84, 276], n: 9, e: 30, len: 0.155, w: 0.034, th: 0.022, lift: 0.62, flow: up, g: 0, jit: 0.8 }); k.row({ a: [106, 254], n: 9, e: 6, len: 0.075, w: 0.021, th: 0.01, lift: 0.16, flow: [0, -1, -0.3], g: 0.5, jit: 0.8 }); } },
  nami: { tip: ['#5ab4f0', 0.55], fn: (k) => WEAR.short(k, { len: 0.135, lift: 0.3, jit: 1.3, g: 0.9, flick: 0.45, w: 0.025, bangs: { part: 24, len: 0.125, n: 7, open: 0.85, w: 0.024 } }) },
  lin: { tip: ['#3a4a78', 0.35], fn: (k) => WEAR.long(k, { top: 1, len: 0.78, part: -8, jit: 0.3, bangs: { part: -8, len: 0.15, n: 6, spread: 46, open: 1.2 } }) },
  thorne: { tip: ['#cfc4a8', 0.4], fn: (k) => { WEAR.back(k, { len: 0.16, lift: 0.12, g: 0.6, jit: 0.7, w: 0.026, flick: 0 }); k.row({ a: [98, 262], n: 11, e: 10, len: 0.44, w: 0.03, lift: 0.08, g: 1.3, jit: 0.7, m: 0.012 }); for (const s of [-1, 1]) { k.braid(null, null, { path: [[s * 0.092, 1.655, 0.03], [s * 0.112, 1.56, 0.035], [s * 0.118, 1.46, 0.085], [s * 0.112, 1.33, 0.152], [s * 0.105, 1.17, 0.166]], r: 0.0175, seg: 15, loose: 0.25 }); k.braid(null, null, { path: [[s * 0.1, 1.64, -0.045], [s * 0.128, 1.53, -0.05], [s * 0.175, 1.44, -0.04], [s * 0.19, 1.3, -0.12], [s * 0.17, 1.14, -0.165]], r: 0.0165, seg: 15, loose: 0.25 }); } } },
  ume: { tip: ['#dcffa8', 0.5], fn: (k) => { const p = K(0, 1.772, -0.062); WEAR.up(k, p, { high: 1 }); k.bun(p.clone().add(V(0, 0.03, -0.006)), 0.043, { axis: [0, 1, -0.3] }); for (let i = 0; i < 4; i++) k.lock(p.clone().add(V(0, 0.05, -0.01)), V((i - 1.5) * 0.6, 0.6, -0.8), { len: 0.11, w: 0.013, g: 0.9, free: true, loose: 0.2 }); bangs(k, { part: 16, len: 0.105, n: 6, spread: 52, open: 0.95 }); forelocks(k, 0.27, 0.24, { curl: 0.9, w: 0.022 }); k.row({ a: [150, 210], n: 3, e: -20, len: 0.13, w: 0.016, lift: 0.2, g: 0.9 }); } },
  isa: { fn: (k) => { const p = K(0, 1.765, -0.078); WEAR.up(k, p, { high: 1 }); k.bun(p.clone().add(V(0, 0.028, -0.014)), 0.045, { axis: [0, 1, -0.5] }); bangs(k, { part: 12, len: 0.1, n: 6, spread: 50, open: 0.9 }); forelocks(k, 0.17, 0.17); } },
  mika: { tip: ['#b0a8ff', 0.6], fn: (k) => { const p = K(0, 1.768, -0.086); WEAR.up(k, p, { high: 1 }); k.ball(p.clone().add(V(0, 0.01, -0.012)), 0.029, { s: [1.1, 0.8, 0.9] }); k.tail(p.clone().add(V(0, 0.015, -0.02)), V(0, 0.85, -1), { len: 0.72, r: 0.04, n: 9, g: 0.75, curl: 0.4 }); bangs(k, { part: -14, len: 0.115, n: 6, spread: 50, open: 1.0 }); forelocks(k, 0.19, 0.22); } },
  vex: { fn: (k) => WEAR.short(k, { len: 0.038, lift: 0.3, jit: 1, w: 0.016, g: 0.6, off: 0.007, burn2: 0.035, bangs: { len: 0.034, sweep: 0.15, n: 8, w: 0.014, g: 0.5 } }) },
  zara: { tip: ['#4a3a5a', 0.35], fn: (k) => { k.cap({ off: 0.006 }); k.row({ a: [66, 294], n: 15, e: 22, len: 0.15, w: 0.026, lift: 0.16, g: 1.0, jit: 0.6, flick: -0.5, m: 0.014 }); k.row({ a: [90, 270], n: 11, e: 2, len: 0.105, w: 0.025, lift: 0.12, g: 1.0, jit: 0.6 }); bangs(k, { part: 26, len: 0.105, n: 6, spread: 52, open: 0.9 }); forelocks(k, 0.15, 0.15); } },
  coda: { tip: ['#ff8ae0', 0.75], fn: (k) => WEAR.long(k, { len: 0.74, part: 0, wave: 0.8, jit: 0.8, pull: [0, 0, -0.1], bangs: { part: null, sweep: 0.12, len: 0.088, n: 8, spread: 54 } }) },
  vesna: { tip: ['#ff2a48', 0.6], fn: (k) => WEAR.long(k, { len: 0.5, part: 24, wave: 0.6, jit: 1.0, pull: [0, 0, -0.08], vol: 0.4, bangs: { part: 24, len: 0.145, n: 6, spread: 52, open: 0.95, w: 0.025 } }) },
  apis: { tip: ['#5a4a3a', 0.35], fn: (k) => { WEAR.short(k, { len: 0.1, lift: 0.14, jit: 1.0, g: 1.2, flick: 0.45, w: 0.025, bangs: { len: 0.09, sweep: -0.45, n: 8, w: 0.022 } }); k.row({ a: [96, 264], n: 9, e: -8, len: 0.07, w: 0.022, lift: 0.12, jit: 1, flick: 0.5 }); forelocks(k, 0.1, 0.1, { n: 1 }); } },
  lux: { tip: ['#8fd0ff', 0.7], fn: (k) => WEAR.long(k, { len: 0.66, part: -20, wave: 0.9, jit: 0.9, pull: [0, 0, -0.12], vol: 0.5, bangs: { part: -20, len: 0.14, n: 6, spread: 52, open: 1.1, w: 0.025 } }) },
  kova: { tip: ['#ffb03a', 0.65], fn: (k) => { WEAR.short(k, { len: 0.125, lift: 0.46, jit: 1.7, g: 0.6, flick: 0.6, w: 0.025, bangs: { len: 0.09, sweep: 0.45, n: 7, g: 1.1 } }); k.row({ a: [104, 256], n: 8, e: -8, len: 0.15, w: 0.024, lift: 0.3, jit: 1.6, flick: 0.7 }); } },
  hart: { fn: (k) => { k.row({ a: [70, 290], n: 14, e: 14, len: 0.06, w: 0.019, lift: 0.14, jit: 0.9 }); k.row({ a: [108, 252], n: 9, e: -8, len: 0.05, w: 0.019, lift: 0.12, jit: 0.9 }); } },
  elixa: { tip: ['#d6a8ff', 0.5], fn: (k) => { WEAR.up(k, K(0.045, 1.57, -0.1), { high: 0 }); bangs(k, { part: -20, len: 0.12, n: 6, spread: 52, open: 1.05 }); forelocks(k, 0.13, 0.17); k.braid(null, null, { path: [[0.04, 1.575, -0.1], [0.1, 1.5, -0.085], [0.138, 1.465, 0.0], [0.13, 1.4, 0.108], [0.105, 1.27, 0.162], [0.09, 1.1, 0.17], [0.085, 0.95, 0.17]], r: 0.034, seg: 17, loose: 0.3 }); } },
  opal: { tip: ['#ffc0e4', 0.6], fn: (k) => { const b = [1, -1].map((s) => K(s * 0.088, 1.7, -0.078)); k.cap({ off: 0.008 }); for (const p of b) for (let i = 0; i < 11; i++) { const s = side(p.x), a = s * (12 + i * 16.5), e = hairline({ high: 0 })(a) + 6, q = scalp(a, e, 0.002); k.lock(q, p.clone().sub(q), { len: q.distanceTo(p) * 1.1, w: 0.02, th: 0.0075, g: 0, m: 0.008, aim: p, loose: 0, root: 0.8, sharp: 3 }); } for (const p of b) k.bun(p.clone().addScaledVector(p.clone().sub(CENTRE).normalize(), 0.026), 0.05, { axis: [side(p.x), 0.6, -0.5] }); bangs(k, { part: -22, len: 0.12, n: 7, spread: 54, open: 0.95, w: 0.024 }); forelocks(k, 0.22, 0.16, { curl: 0.5 }); } },
  tarek: { fn: (k) => { k.row({ a: [66, 294], n: 15, e: 6, len: 0.05, w: 0.019, lift: 0.12, jit: 0.9 }); k.row({ a: [108, 252], n: 9, e: -14, len: 0.05, w: 0.019, lift: 0.1, jit: 0.9 }); } },
  taro: { fn: (k) => { const p = K(0, 1.782, -0.05); WEAR.up(k, p, { high: 4 }); k.bun(p.clone().add(V(0, 0.022, -0.01)), 0.034, { axis: [0, 1, -0.2] }); k.lock(p.clone().add(V(0, 0.045, -0.02)), V(0, 0.4, 1), { len: 0.075, w: 0.021, th: 0.014, g: 0.4, free: true, even: true, loose: 0.05 }); } },
  rue: { fn: (k) => k.cap({ off: 0.006 }) },
  mako: { fn: (k) => WEAR.back(k, { len: 0.07, lift: 0.12, jit: 0.8, g: 0.3, w: 0.02, flick: 0.1 }) },
  sora: { tip: ['#ffb0c8', 0.6], fn: (k) => WEAR.short(k, { len: 0.12, lift: 0.46, jit: 1.6, g: 0.55, flick: 0.55, w: 0.023, bangs: { len: 0.1, sweep: 0.4, n: 8 } }) },
  ryo: { fn: (k) => { WEAR.short(k, { len: 0.05, lift: 0.28, jit: 0.9, w: 0.018, g: 0.6, burn2: 0.04, bangs: null }); k.row({ a: [-50, 50], n: 8, e: 48, len: 0.07, w: 0.019, lift: 0.5, flow: [0.35, 0.9, -0.1], g: 0.25, jit: 0.9 }); k.row({ a: [-70, 70], n: 7, e: 62, len: 0.07, w: 0.02, lift: 0.35, flow: [0.3, 0.5, -0.7], g: 0.3, jit: 0.9 }); } },
  itsuki: { tip: ['#b8a8d8', 0.55], fn: (k) => WEAR.long(k, { len: 0.52, part: 14, wave: 1.0, jit: 1.5, pull: [0, 0, -0.16], vol: 0.6, flick: 0.35, bangs: { part: 14, len: 0.13, n: 7, spread: 54, open: 0.8, w: 0.022 } }) },
  itsuki2: { tip: ['#a86aff', 0.8], fn: (k) => WEAR.long(k, { len: 0.62, part: -12, wave: 1.1, jit: 1.7, pull: [0, 0.1, -0.24], vol: 0.7, flick: 0.5, bangs: { part: -12, len: 0.125, n: 7, spread: 54, open: 0.8, w: 0.022 } }) },
};
// a full beard: locks from the jaw down the chest, and a moustache. L: how long, W: how broad
function beard(k, L, W = 1) {
  k.row({ a: [-76, 76], n: 11, e: [-14, -36], len: (t) => L * (0.42 + 0.58 * Math.sin(t * PI)), w: 0.021 * W, th: 0.014, lift: 0.3, flow: [0, -1, 0.35], g: 0.9, jit: 0.8, m: 0.01, loose: 0.1, sharp: 2.4 }); k.row({ a: [-48, 48], n: 7, e: [-30, -44], len: (t) => L * (0.55 + 0.45 * Math.sin(t * PI)), w: 0.022 * W, th: 0.015, lift: 0.4, flow: [0, -1, 0.5], g: 0.8, jit: 0.8, m: 0.018, loose: 0.12, sharp: 2.4 });
  for (const s of [-1, 1]) k.lock(K(s * 0.006, 1.561, 0.104), V(s * 1, 0.1, 0.16), { len: 0.075, w: 0.0125, th: 0.011, g: 1.1, m: 0.008, loose: 0, seg: 6 });
}
const DONE = new Map();
// this hero's hair as one mesh in the rest pose, or null for a bare head, a hood or a helmet
export function hairFor(id) { const S = STYLE[id]; if (!S) return null; if (!DONE.has(id)) { const k = new Groom(id); S.fn(k); DONE.set(id, k.make()); } return { geo: DONE.get(id), tip: S.tip || null }; }
