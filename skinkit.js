// skinkit.js (2026-12-23): how the animals (creatures.js) and the objects (props.js) are made. An animal is one smooth skin over a few bones, built from
// cross-sections: a list of rings along the body, a leg, a fin or a feather, each with a place, a width and a height. Rings are
// joined through a curve, so a body has no seams and no ball joints. Fur, scales, stripes, feathers and scutes are drawn by the
// shader at the pixel, not by the mesh, so a small mesh still shows them sharp. It is lit in the fighters' own steps, with
// their ink outline and rim light. One animal is two draw calls (skin and ink); the old ones were about eighty.
// Objects use the same parts plus bevelled plates (a blade, a card, a gear) and drawn metal, wood and gem.
import * as THREE from 'three';
import { TIME } from './energy.js';
import { ramp } from './stagekit.js';

const lin = (hex) => (Array.isArray(hex) ? hex : new THREE.Color(hex).toArray());
export const mixc = (a, b, k) => { const p = lin(a), q = lin(b); return p.map((v, i) => v + (q[i] - v) * k); };
const val = (f, ...a) => (typeof f === 'function' ? f(...a) : f);
// tags: what a point is made of. SKIN has the animal's pattern, PLAIN only its own colour, GLOSS a highlight (teeth, claws, a beak, a wet nose), GLOW is lit from inside (eyes)
// METAL has a drawn horizon in it, WOOD a grain along its length, GEM lit and dark facets
export const SKIN = 0, PLAIN = 1, GLOSS = 2, GLOW = 3, METAL = 4, WOOD = 5, GEM = 6;

// how finely things are built: 1, or less for one of a swarm (fewer points round, fewer rings along)
export const DETAIL = { k: 1 };
export class Skin {
  constructor() { this.P = []; this.N = []; this.O = []; this.C = []; this.T = []; this.U = []; this.J = []; this.W = []; this.I = []; this.bones = []; this.id = {}; this.tris = 0; this.M = null; }
  // everything made inside fn is moved: place, turn (x, y, z in radians), size (a number or three; a negative one mirrors)
  at(p, r, s, fn) { const old = this.M, k = Array.isArray(s) ? s : [s ?? 1, s ?? 1, s ?? 1], m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), new THREE.Vector3(...k)); this.M = old ? old.clone().multiply(m) : m; this.NM = new THREE.Matrix3().getNormalMatrix(this.M); fn(this); this.M = old; if (old) this.NM = new THREE.Matrix3().getNormalMatrix(old); return this; }
  // a bone at a place in the resting body; the first one is the root
  bone(name, x, y, z, parent) { this.id[name] = this.bones.length; this.bones.push({ name, p: [x, y, z], up: parent === undefined ? -1 : this.id[parent] }); return this; }
  weights(w) { const out = new Float32Array(this.bones.length); if (typeof w === 'string') out[this.id[w]] = 1; else for (const k in w) out[this.id[k]] += w[k]; return out; }
  // path: [x, y, z, half width, half height, bone or {bone: weight}, half height below (as above if left out)]. o.ref: which way "width" points
  // o: n points round, sub steps between rings, ink how thick its outline is (1), c colour, mix 0 to 1 (over 0.5 is the pale colour), tag, sq squareness, blunt (flat ends), open: 'first' or 'last', an end left without a lid
  tube(path, o = {}) {
    const n = Math.max(3, Math.round((o.n || 10) * (DETAIL.k < 1 && (o.n || 10) > 5 ? DETAIL.k : 1))), sub = Math.max(1, Math.round((o.sub || 3) * DETAIL.k)), ref = new THREE.Vector3(...(o.ref || [1, 0, 0])), K = path.length, nb = this.bones.length;
    const pts = path.map((q) => new THREE.Vector3(q[0], q[1], q[2])), W = path.map((q) => this.weights(q[5] ?? o.w ?? this.bones[0].name)), rows = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), at = (i) => Math.max(0, Math.min(K - 1, i));
    for (let i = 0; i < K - 1; i++) for (let s = 0; s < (i === K - 2 ? sub + 1 : sub); s++) {
      const t = s / sub, A = at(i - 1), B = i, C = i + 1, D = at(i + 2), g = (f) => cr(f(A), f(B), f(C), f(D), t);
      const w = new Float32Array(nb); for (let k = 0; k < nb; k++) w[k] = W[B][k] * (1 - t) + W[C][k] * t;
      rows.push({ p: new THREE.Vector3(g((k) => pts[k].x), g((k) => pts[k].y), g((k) => pts[k].z)), ra: Math.max(0.0006, g((k) => path[k][3])), rb: Math.max(0.0006, g((k) => path[k][4])), rd: Math.max(0.0006, g((k) => path[k][6] ?? path[k][4])), w, u: (i + t) / (K - 1) });
    }
    const R = rows.length, part = this.part(), T = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), dir = new THREE.Vector3(), pos = part.pos, sq = o.sq || 1; let len = 0;
    const put = (p, row, d, uv) => part.put(p, val(o.c ?? 0xffffff, row.u, d, p), o.tag || 0, val(o.mix ?? 0, row.u, d, p), uv, row.w);
    for (let i = 0; i < R; i++) {
      const r = rows[i]; T.copy(rows[Math.min(R - 1, i + 1)].p).sub(rows[Math.max(0, i - 1)].p); if (T.lengthSq() < 1e-12) T.set(0, 0, 1); T.normalize(); if (o.along) T.set(...o.along);
      a.copy(ref).addScaledVector(T, -ref.dot(T)); if (a.lengthSq() < 1e-4) a.set(0, 0, 1).addScaledVector(T, -T.z); a.normalize(); b.crossVectors(T, a).normalize();
      if (i) len += r.p.distanceTo(rows[i - 1].p) / (o.flat ? 1 : Math.max(0.004, (r.ra + r.rb) * 0.5)) * (o.ul || 1);
      for (let j = 0; j < n; j++) {
        const t = (j / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), cx = Math.sign(c) * Math.abs(c) ** sq, sy = Math.sign(s) * Math.abs(s) ** sq;
        q.copy(r.p).addScaledVector(a, cx * r.ra).addScaledVector(b, sy * (sy > 0 ? r.rb : r.rd)); dir.set(0, 0, 0).addScaledVector(a, c * r.rb).addScaledVector(b, s * r.ra).normalize();
        put(q, r, dir, o.flat ? [len, c * r.ra, 0] : [len, c, s]);
      }
    }
    const e0 = pos.length; dir.copy(rows[0].p).sub(rows[1].p).normalize(); put(rows[0].p.clone().addScaledVector(dir, o.blunt ? 0 : Math.min(rows[0].ra, rows[0].rb) * 0.7), rows[0], dir, [0, 0, 0]);
    const e1 = e0 + 1; dir.copy(rows[R - 1].p).sub(rows[R - 2].p).normalize(); put(rows[R - 1].p.clone().addScaledVector(dir, o.blunt ? 0 : Math.min(rows[R - 1].ra, rows[R - 1].rb) * 0.7), rows[R - 1], dir, [len, 0, 0]);
    const F = part.F; for (let i = 0; i < R - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, A = i * n + j, B = i * n + k, C = A + n, D = B + n; F.push(A, B, C, B, D, C); }
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; if (o.open !== 'first') F.push(R * n, k, j); if (!o.open || o.open === 'first') F.push(R * n + 1, (R - 1) * n + j, (R - 1) * n + k); }
    let turn = 0; const N = part.normals(); for (let j = 0; j < n; j++) { const i = ((R >> 1) * n) + j; turn += N[i].dot(q.copy(pos[i]).sub(rows[R >> 1].p)); }
    return part.emit(turn < 0, o.hard, o.ink ?? 1);
  }
  // the points of one part, on their way into the skin: smooth ones are shared, hard ones get a facet each (the ink still leans on the smooth ones)
  part() {
    const S = this, A = { pos: [], F: [], c: [], t: [], uv: [], j: [], w: [], N: [] };
    A.put = (p, c, tag, mix, uv, w) => {
      A.pos.push(p.clone()); A.c.push(lin(c)); A.t.push([tag, mix]); A.uv.push(uv);
      const best = [...w].map((v, k) => [v, k]).filter((e) => e[0] > 0.001).sort((x, y) => y[0] - x[0]).slice(0, 4), sum = best.reduce((x, e) => x + e[0], 0) || 1; A.j.push([0, 1, 2, 3].map((k) => (best[k] ? best[k][1] : 0))); A.w.push([0, 1, 2, 3].map((k) => (best[k] ? best[k][0] / sum : 0)));
    };
    A.normals = () => { const x = new THREE.Vector3(), y = new THREE.Vector3(), { pos, F } = A; A.N = pos.map(() => new THREE.Vector3()); for (let i = 0; i < F.length; i += 3) { x.copy(pos[F[i + 1]]).sub(pos[F[i]]); y.copy(pos[F[i + 2]]).sub(pos[F[i]]); x.cross(y); for (let k = 0; k < 3; k++) A.N[F[i + k]].add(x); } for (const v of A.N) v.normalize(); return A.N; };
    A.emit = (flip, hard, ink = 1) => {
      const M = S.M, mir = M && M.determinant() < 0, P0 = new THREE.Vector3(), N0 = new THREE.Vector3(), K = A.K || A.N;
      const one = (i, n) => { P0.copy(A.pos[i]); N0.copy(n); if (M) { P0.applyMatrix4(M); N0.applyMatrix3(S.NM).normalize(); } S.P.push(P0.x, P0.y, P0.z); S.N.push(N0.x, N0.y, N0.z); N0.copy(K[i]); if (M) N0.applyMatrix3(S.NM).normalize(); S.O.push(N0.x * ink, N0.y * ink, N0.z * ink); S.C.push(...A.c[i]); S.T.push(...A.t[i]); S.U.push(...A.uv[i]); S.J.push(...A.j[i]); S.W.push(...A.w[i]); return S.P.length / 3 - 1; };
      if (flip) for (const v of A.N) v.negate();
      const tri = (i) => (flip ? [A.F[i], A.F[i + 2], A.F[i + 1]] : [A.F[i], A.F[i + 1], A.F[i + 2]]); S.tris += A.F.length / 3;
      if (hard) { const x = new THREE.Vector3(), y = new THREE.Vector3(); for (let i = 0; i < A.F.length; i += 3) { const f = tri(i); x.copy(A.pos[f[1]]).sub(A.pos[f[0]]); y.copy(A.pos[f[2]]).sub(A.pos[f[0]]); x.cross(y).normalize(); const w = x.clone(); S.I.push(...(mir ? [f[0], f[2], f[1]] : f).map((k) => one(k, w))); } return S; }
      const base = S.P.length / 3; A.pos.forEach((_, i) => one(i, A.N[i])); for (let i = 0; i < A.F.length; i += 3) { const f = tri(i); S.I.push(...(mir ? [f[0], f[2], f[1]] : f).map((k) => base + k)); } return S;
    };
    return A;
  }
  // a thin sheet with two faces: a wing's skin, a fold of paper, a petal. fn(u, v) gives the place, both from 0 to 1. o: c, mix, tag, w (all may depend on u, v), thick
  sheet(nu, nv, fn, o = {}) {
    const H = o.thick ?? 0.004, G = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) G.push(new THREE.Vector3(...fn(i / nu, j / nv)));
    const id = (i, j) => i * (nv + 1) + j, F = []; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) F.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
    for (const sd of [1, -1]) {
      const A = this.part(); A.pos = G; A.F = F; const N = A.normals(); A.pos = []; const at = []; G.forEach((p, k) => at.push(p.clone().addScaledVector(N[k], sd * H)));
      G.forEach((p, k) => { const u = Math.floor(k / (nv + 1)) / nu, v = (k % (nv + 1)) / nv; A.put(at[k], val(o.c ?? 0xffffff, u, v, sd), o.tag || 0, val(o.mix ?? 0, u, v, sd), [u, v, 0], this.weights(val(o.w ?? this.bones[0].name, u, v))); });
      A.normals(); A.emit(sd < 0, o.hard, o.ink ?? 1);
    }
    return this;
  }
  sheets(nu, nv, fn, o = {}) { const sw = (w) => (typeof w === 'string' ? w.replace(/L$/, 'R') : w && Object.fromEntries(Object.entries(w).map(([k, v]) => [k.replace(/L$/, 'R'), v]))); this.sheet(nu, nv, fn, o); return this.sheet(nu, nv, (u, v) => { const p = fn(u, v); return [-p[0], p[1], p[2]]; }, Object.assign({}, o, { w: typeof o.w === 'function' ? (u, v) => sw(o.w(u, v)) : sw(o.w), c: typeof o.c === 'function' ? (u, v, s) => o.c(u, v, -s) : o.c })); }
  // the same part on the other side: x mirrored, bones named ..L become ..R
  both(path, o = {}) {
    this.tube(path, o); const sw = (w) => (typeof w === 'string' ? w.replace(/L$/, 'R') : w && Object.fromEntries(Object.entries(w).map(([k, v]) => [k.replace(/L$/, 'R'), v])));
    const m = (f) => (typeof f === 'function' ? (u, d, p) => f(u, { x: -d.x, y: d.y, z: d.z }, { x: -p.x, y: p.y, z: p.z }) : f), q = Object.assign({}, o, { w: sw(o.w), c: m(o.c), mix: m(o.mix), ref: o.ref && [-o.ref[0], o.ref[1], o.ref[2]] });
    return this.tube(path.map((e) => [-e[0], e[1], e[2], e[3], e[4], sw(e[5]), e[6]]), q);
  }
  // a flat thing with a bevelled edge, drawn in x and y and facing z: a blade, a card, a gear. half: half its thickness; o.bevel: how far the edge
  // slopes in, o.wall: half the height of the straight side left between the two slopes (0 is a knife edge), o.holes, o.c(where, x, y): 0 the face, 1 the slope, 2 the side
  plate(out, half, o = {}) {
    const V2 = (p) => new THREE.Vector2(p[0], p[1]), wall = o.wall ?? 0, bev = o.bevel ?? 0, ccw = (P) => (THREE.ShapeUtils.area(P.map(V2)) < 0 ? [...P].reverse() : P), W = this.weights(o.w ?? this.bones[0].name), L = [ccw(out), ...(o.holes || []).map(ccw)];
    const norm = (P) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], e = [p[1] - a[1], a[0] - p[0]], f = [b[1] - p[1], p[0] - b[0]], u = Math.hypot(...e) || 1, v = Math.hypot(...f) || 1, n = [e[0] / u + f[0] / v, e[1] / u + f[1] / v], l = Math.hypot(...n) || 1, k = Math.max(0.35, l / 2); return [n[0] / l, n[1] / l, 1 / k]; });
    const col = (k, x, y) => val(o.c ?? 0xffffff, k, x, y), tag = (k) => val(o.tag ?? PLAIN, k), mix = (k, x, y) => val(o.mix ?? 0, k, x, y), sets = L.map((P, h) => { const n = norm(P), sg = h ? -1 : 1, b = h ? Math.min(bev, 0.012) : bev; return { P, n: n.map((e) => [e[0] * sg, e[1] * sg]), I: P.map((p, i) => [p[0] - n[i][0] * n[i][2] * b * sg, p[1] - n[i][1] * n[i][2] * b * sg]) }; });
    const tris = THREE.ShapeUtils.triangulateShape(sets[0].I.map(V2), sets.slice(1).map((e) => e.I.map(V2)));
    for (const sd of [1, -1]) {
      const A = this.part(); A.K = []; for (const e of sets) e.I.forEach((p, i) => { A.put(new THREE.Vector3(p[0], p[1], sd * half), col(0, p[0], p[1]), tag(0), mix(0, p[0], p[1]), [p[1] * 4, p[0], 0], W); A.K.push(new THREE.Vector3(e.n[i][0] * 0.6, e.n[i][1] * 0.6, sd * 0.8)); });
      for (const t of tris) A.F.push(...t); A.N = A.pos.map(() => new THREE.Vector3(0, 0, 1)); A.emit(sd < 0, false, o.ink ?? 1);
      if (bev > 0 || wall < half) for (const [h, e] of sets.entries()) { const B = this.part(), m = e.P.length; B.K = []; e.I.forEach((p, i) => { B.put(new THREE.Vector3(p[0], p[1], sd * half), col(1, p[0], p[1]), tag(1), mix(1, p[0], p[1]), [p[1] * 4, p[0], 0], W); B.K.push(new THREE.Vector3(e.n[i][0] * 0.6, e.n[i][1] * 0.6, sd * 0.8)); }); e.P.forEach((p, i) => { B.put(new THREE.Vector3(p[0], p[1], sd * wall), col(1, p[0], p[1]), tag(1), mix(1, p[0], p[1]), [p[1] * 4, p[0], 0], W); B.K.push(new THREE.Vector3(e.n[i][0], e.n[i][1], 0)); }); for (let i = 0; i < m; i++) { const j = (i + 1) % m; B.F.push(i, m + i, j, j, m + i, m + j); } B.normals(); B.emit((sd < 0) !== (h > 0), !o.smooth, o.ink ?? 1); }
    }
    if (wall > 0) for (const [h, e] of sets.entries()) { const B = this.part(), m = e.P.length; B.K = []; for (const z of [wall, -wall]) e.P.forEach((p, i) => { B.put(new THREE.Vector3(p[0], p[1], z), col(2, p[0], p[1]), tag(2), mix(2, p[0], p[1]), [p[1] * 4, p[0], 0], W); B.K.push(new THREE.Vector3(e.n[i][0], e.n[i][1], 0)); }); for (let i = 0; i < m; i++) { const j = (i + 1) % m; B.F.push(i, m + i, j, j, m + i, m + j); } B.normals(); B.emit(h > 0, !o.smooth, o.ink ?? 1); }
    return this;
  }
  // a ring: round o.axis (x, y or z), R across the middle, a and b its own half width (outward) and half height (along the axis)
  ring(c, R, a, b = a, o = {}) { const ax = o.axis || 'z', m = o.m || 28, Q = []; for (let i = 0; i <= m; i++) { const t = i / m * Math.PI * 2, u = Math.cos(t) * R * (o.sx || 1), v = Math.sin(t) * R * (o.sy || 1); Q.push([...(ax === 'z' ? [c[0] + u, c[1] + v, c[2]] : ax === 'y' ? [c[0] + u, c[1], c[2] + v] : [c[0], c[1] + u, c[2] + v]), b, a, o.w]); } return this.tube(Q, Object.assign({ n: 8, sub: 1, ref: ax === 'z' ? [0, 0, 1] : ax === 'y' ? [0, 1, 0] : [1, 0, 0], blunt: true, tag: PLAIN }, o)); }
  // turned on a lathe round an axis: rows of [how far along, radius]. The rings always face along the axis: a rim that folds back inside (a pot, a watch) used to flip the next ring over, and its triangles crossed the middle like a lid
  lathe(rows, o = {}) { const ax = o.axis || 'y', c = o.p || [0, 0, 0]; return this.tube(rows.map(([h, r]) => [c[0] + (ax === 'x' ? h : 0), c[1] + (ax === 'y' ? h : 0), c[2] + (ax === 'z' ? h : 0), r, r, o.w]), Object.assign({ n: 18, sub: 1, tag: PLAIN, ref: ax === 'x' ? [0, 1, 0] : [1, 0, 0], along: ax === 'x' ? [1, 0, 0] : ax === 'y' ? [0, 1, 0] : [0, 0, 1], blunt: true }, o)); }
  // a rock: a ball cut flat by many planes. rnd: its own random numbers, so a seed gives the same rock every time
  rock(r, rnd, o = {}) {
    const g = new THREE.IcosahedronGeometry(1, o.detail ?? 3), p = g.attributes.position, seen = new Map(), A = this.part(), W = this.weights(o.w ?? this.bones[0].name), cuts = Array.from({ length: o.cuts ?? 16 }, () => { const n = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(); return [n, 0.62 + rnd() * 0.3]; }), v = new THREE.Vector3(), S3 = o.s || [1, 1, 1];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = [v.x, v.y, v.z].map((e) => e.toFixed(3)).join(); let id = seen.get(k); if (id === undefined) { for (const [n, d] of cuts) { const e = v.dot(n); if (e > d) v.addScaledVector(n, d - e); } v.multiplyScalar(r * (1 + (rnd() - 0.5) * 0.03)); v.set(v.x * S3[0], v.y * S3[1], v.z * S3[2]); const h = v.y / r; id = A.pos.length; A.put(v, val(o.c ?? 0x8a7a66, h, v), o.tag || SKIN, val(o.mix ?? 0, h, v), [h, 0, 0], W); seen.set(k, id); } A.F.push(id); }
    A.normals(); return A.emit(false, true, o.ink ?? 1);
  }
  // an egg: an eye, a nose, a paw
  ball(x, y, z, rx, ry, rz, o = {}) { const A = []; for (let i = 0; i <= 6; i++) { const t = -1 + i / 3, k = Math.sqrt(Math.max(0.03, 1 - t * t)); A.push([x, y, z + t * rz * 0.97, rx * k, ry * k, o.w]); } return this.tube(A, Object.assign({ n: 8, sub: 1 }, o)); }
  balls(x, y, z, rx, ry, rz, o = {}) { this.ball(x, y, z, rx, ry, rz, o); return this.ball(-x, y, z, rx, ry, rz, Object.assign({}, o, { w: typeof o.w === 'string' ? o.w.replace(/L$/, 'R') : o.w })); }
  // a point: a tooth, a claw, a horn, a tuft of fur. From one place to another, thick at the first, bent toward o.bend on the way
  spike(p, q, r, o = {}) {
    const B = o.bend || [0, 0, 0], k = o.flat || 1, A = [0, 0.35, 0.7, 1].map((t) => [p[0] + (q[0] - p[0]) * t + B[0] * t * (1 - t) * 4, p[1] + (q[1] - p[1]) * t + B[1] * t * (1 - t) * 4, p[2] + (q[2] - p[2]) * t + B[2] * t * (1 - t) * 4, r * [1, 0.8, 0.46, 0.05][Math.round(t / 0.33)], r * k * [1, 0.8, 0.46, 0.05][Math.round(t / 0.33)], o.w]);
    return this.tube(A, Object.assign({ n: 5, sub: 1, tag: GLOSS, ink: Math.min(1, 0.25 + r * 22) }, o));
  }
  spikes(p, q, r, o = {}) { const f = (v) => [-v[0], v[1], v[2]]; this.spike(p, q, r, o); return this.spike(f(p), f(q), r, Object.assign({}, o, { bend: o.bend && f(o.bend), w: typeof o.w === 'string' ? o.w.replace(/L$/, 'R') : o.w })); }
  done(tick, extra) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', F(this.N, 3)); g.setAttribute('aO', F(this.O, 3)); g.setAttribute('color', F(this.C, 3)); g.setAttribute('aTM', F(this.T, 2)); g.setAttribute('aUV', F(this.U, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.J, 4)); g.setAttribute('skinWeight', F(this.W, 4)); g.setIndex(this.I);
    g.computeBoundingBox(); g.computeBoundingSphere(); const box = g.boundingBox.clone().expandByScalar(0.08), sphere = g.boundingSphere.clone(); sphere.radius *= 1.25;
    return { geo: g, bones: this.bones, inv: this.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.p[0], -b.p[1], -b.p[2])), tick, extra, box, sphere, tris: this.tris };
  }
}

// ───────── how it is painted ─────────
// uKind: 0 plain, 1 smooth hide (a shark), 2 fur, 3 fur with stripes, 4 scales, 5 small feathers, 6 scutes, 7 rock, 8 paper, 9 a butterfly's wing, 10 jelly, 11 a mirror's glass, 12 sand
const N3 = `
float h31(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
const PAINT = `
varying vec2 vTM; varying vec3 vQ; varying vec3 vAt; uniform float uKind, uT, uDark, uFreq; uniform vec3 uRim, uPale, uMark; uniform vec3 uHot; uniform vec4 uVein;
${N3}float edge(float e, float v) { float w = fwidth(v) * 0.75 + 1e-5; return smoothstep(e - w, e + w, v); }
// rows of overlapping rounded plates: x how near the rim of its plate a point is, y a number of its own for each plate
vec2 plates(vec2 g, float tall) { float row = floor(g.y); vec2 best = vec2(9.0, 0.0); for (int k = 0; k < 2; k++) { float r = row - float(k); vec2 q = vec2(g.x + 0.5 * mod(r, 2.0), g.y - r); float id = floor(q.x); vec2 f = vec2(q.x - id - 0.5, q.y / tall); float d = length(vec2(f.x * 1.15, f.y * 0.62)); if (d < 0.62) { best = vec2(d / 0.62, h31(vec3(id, r, 1.0))); break; } } return best; }
vec3 paint(vec3 c) {
  float m = vTM.y;
  if (uKind < 0.5) return mix(c, uPale, edge(0.5, m));
  if (uKind < 1.5) { c *= 0.94 + 0.12 * edge(0.52, n3(vAt * 9.0)); if (uFreq > 1.5 && abs(vAt.x) > 0.06) { float k = (0.43 - vAt.z - vAt.y * vAt.y * 3.0) / 0.027, id = floor(k + 0.5); if (id > -0.5 && id < 4.5 && abs(vAt.y + 0.002) < 0.07 - id * 0.004) { float d = abs(k - id) * 0.027; c *= 0.22 + 0.78 * edge(0.0042, d); m = m * edge(0.0042, d); } } return mix(c, uPale, edge(0.5, m + (n3(vAt * vec3(9.0, 5.0, 14.0)) - 0.5) * 0.16)); }
  float ang = atan(vQ.z, vQ.y);      // round the part; vQ.x runs along it
  if (uKind < 3.5) {      // fur lies back along the body: long thin strokes, and a ragged line where the pale belly begins
    float s = n3(vec3(vQ.y * 6.5, vQ.z * 6.5, vQ.x * 1.7)), s2 = n3(vec3(vQ.y * 13.0, vQ.z * 13.0, vQ.x * 2.6 + 7.0));
    vec3 q = mix(c, uPale, edge(0.5, m + (s - 0.5) * 0.5 + (s2 - 0.5) * 0.35));
    if (uKind > 2.5) { float w = n3(vec3(vQ.y * 1.6, vQ.z * 1.6, vQ.x * 0.7)), z = abs(fract(vQ.x * uFreq + (w - 0.5) * 0.9 + abs(vQ.y) * 0.16) - 0.5) * 2.0, gap = n3(vec3(vQ.y * 2.6 + 3.0, vQ.z * 2.6, floor(vQ.x * uFreq + (w - 0.5) * 0.9) * 3.1)); q = mix(q, uMark, (1.0 - edge(0.44 - clamp(m, 0.0, 1.0) * 0.3 + (s2 - 0.5) * 0.16, z)) * edge(0.36, gap)); }
    return q * (0.93 + 0.1 * edge(0.42, s) - 0.1 * edge(0.68, s2)); }
  if (uKind < 4.5) { if (m > 0.5) { float y = fract(vQ.x * uFreq * 0.5); return uPale * (0.72 + 0.28 * edge(0.16, y)); } vec2 p = plates(vec2(ang * 2.546 + 0.5, -vQ.x * uFreq), 1.5); return c * (p.x > 0.86 ? 0.42 : 0.84 + 0.28 * edge(0.5, 1.0 - p.x) + 0.1 * p.y); }
  if (uKind < 5.5) { vec3 q = mix(c, uPale, edge(0.5, m + (n3(vAt * 22.0) - 0.5) * 0.3)); vec2 p = plates(vec2(ang * 2.228 + 0.5, -vQ.x * uFreq), 1.7); return q * (p.x > 0.88 ? 0.66 : 0.95 + 0.1 * p.y); }
  if (uKind < 6.5) { if (m > 0.5) return uPale; vec2 g = vAt.xz * uFreq; const vec2 H = vec2(1.0, 1.7320508); vec2 a = mod(g, H) - H * 0.5, b = mod(g - H * 0.5, H) - H * 0.5, q = dot(a, a) < dot(b, b) ? a : b; q = abs(q); float d = max(dot(q, normalize(H)), q.x); return d > 0.445 ? c * 0.34 : c * (0.86 + 0.16 * step(0.5, fract(d * 7.0)) + 0.22 * edge(0.72, 1.0 - d)); }
  if (uKind < 7.5) { float f = n3(vAt * 5.0), k = n3(vAt * 13.0 + 4.0); c = mix(c, uPale, edge(0.5, m + (f - 0.5) * 0.6)); return c * (0.74 + 0.2 * edge(0.45, f) + 0.2 * edge(0.6, k)); }
  if (uKind > 11.5) { float r = n3(vec3(vAt.x * 2.4, 1.0, vAt.z * 2.4)), w = fract((vAt.z - vAt.y * 0.5) * 9.0 + sin(vAt.x * 4.0 + r * 5.0) * 0.45 + r * 1.4), g = n3(vAt * 60.0); return c * (0.94 + 0.12 * edge(0.55, w) - 0.16 * edge(0.86, w) + 0.10 * edge(0.72, g)); }      // sand: ripples the wind drew, a glint of grains
  if (uKind > 10.5) { float d = vAt.x * 0.9 + vAt.y * 0.55 + sin(uT * 0.9) * 0.22, k = edge(0.06, d) - edge(0.17, d) + edge(0.21, d) - edge(0.25, d); vec3 q = mix(c, uPale, 0.35 * edge(-0.12, vAt.y - vAt.x * 0.4)); return mix(q * (0.86 + 0.14 * edge(0.1, vAt.y)), uPale, clamp(k, 0.0, 1.0) * 0.85); }      // a mirror: sky above, two bars of light crossing it
  if (uKind > 9.5) { float b = n3(vAt * 7.0 + vec3(0.0, -uT * 0.5, 0.0)), d = n3(vAt * 15.0 + vec3(3.0, -uT * 0.8, 0.0)); return mix(c, uPale, edge(0.5, m)) * (0.9 + 0.12 * edge(0.6, b)) + uPale * 0.45 * (edge(0.80, d) - edge(0.86, d)); }
  if (uKind < 8.5) return mix(c, uPale, edge(0.5, m)) * (0.97 + 0.06 * n3(vAt * 40.0));
  float u = vQ.x, v = vQ.y, ray = abs(fract(v * 6.0) - 0.5) * 2.0, rim = 0.84 - 0.07 * abs(sin(v * 18.85)); vec3 q = mix(c, uPale, edge(0.42 + 0.1 * sin(v * 18.85), u) * (1.0 - edge(0.7, u)));      // a wing: bands, dark veins that meet at the root, a dark scalloped border, an eye
  q = mix(uMark, q, edge(0.09 / (0.35 + u), ray) * (1.0 - edge(rim, u))); float d = length(vec2((u - 0.62) * 1.6, v - uFreq)); return d < 0.17 ? (d < 0.055 ? vec3(1.0, 0.97, 0.85) : d < 0.1 ? uMark : uPale) : q;
}`;
// an opaque thing that fades is eaten away in bits (its opacity is how much is left), skin and outline alike; a see-through one (transparent = true) just thins
const EATEN = `
#ifdef OPAQUE
  if (opacity < 0.995) { float q = n3(vAt * 7.0) * 0.6 + n3(vAt * 17.0) * 0.4; if (q > opacity * 1.05 - 0.02) discard; }
#endif`;
export function inkM(k = 1) {
  const m = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => { sh.uniforms.uK = { value: 0.0085 * k }; sh.vertexShader = 'attribute vec3 aO; uniform float uK; varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAt = position; transformed += aO * uK;'); sh.fragmentShader = 'varying vec3 vAt;\n' + N3 + sh.fragmentShader.replace('#include <map_fragment>', EATEN + '\n#include <map_fragment>'); };
  m.customProgramCacheKey = () => 'beastInk'; m.userData.eat = true; return m;
}
export function hide(o) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp() }), C = (c) => new THREE.Color(...lin(c));
  const u = { uKind: { value: o.kind || 0 }, uT: TIME, uDark: { value: 0 }, uFreq: { value: o.freq || 1 }, uRim: { value: C(o.rim ?? 0xffffff).multiplyScalar(o.rimk ?? 0.35) }, uPale: { value: C(o.pale ?? 0xffffff) }, uMark: { value: C(o.mark ?? 0x15121a) }, uVein: { value: new THREE.Vector4(...lin(o.vein ?? 0xffffff), o.veins || 0) }, uHot: { value: new THREE.Vector3(1, 1, 1) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec2 aTM; attribute vec3 aUV; varying vec2 vTM; varying vec3 vQ; varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTM = aTM; vQ = aUV; vAt = position;');
    sh.fragmentShader = PAINT + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + EATEN + '\n  vec3 raw = vColor.rgb * uHot; if (vTM.x < 0.5) diffuseColor.rgb = paint(diffuseColor.rgb); else if (vTM.x > 4.5 && vTM.x < 5.5) { float g1 = n3(vec3(vQ.y * 5.0, vQ.z * 5.0, vQ.x * 0.35)), g2 = n3(vec3(vQ.y * 14.0, vQ.z * 14.0, vQ.x * 0.9)); diffuseColor.rgb *= 0.84 + 0.22 * edge(0.46, g1) - 0.16 * edge(0.66, g2); } diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.009, 0.02), uDark);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vTM.x < 0.5 && uKind > 1.5 && uKind < 3.5) { float a = n3(vec3(vQ.y * 8.0, vQ.z * 8.0, vQ.x * 1.9 + 3.0)) - 0.5, b = n3(vec3(vQ.y * 8.0 + 9.0, vQ.z * 8.0, vQ.x * 1.9)) - 0.5; normal = normalize(normal + vec3(a, b, 0.0) * 0.8); } else if (vTM.x < 0.5 && uKind > 6.5 && uKind < 7.5) { normal = normalize(normal + (vec3(n3(vAt * 6.0), n3(vAt * 6.0 + 5.0), n3(vAt * 6.0 + 11.0)) - 0.5) * 1.1); }')
      .replace('#include <opaque_fragment>', `  { vec3 nv = normalize(normal), ev = normalize(vViewPosition); float rim = 1.0 - max(dot(nv, ev), 0.0);
    outgoingLight += uRim * smoothstep(0.58, 0.8, rim) * (vTM.x > 2.5 ? 0.0 : 1.0);
    if (vTM.x > 1.5 && vTM.x < 2.5) { vec3 hv = normalize(ev + vec3(0.35, 0.8, 0.35)); outgoingLight += vec3(0.5) * smoothstep(0.93, 0.96, dot(nv, hv)); }
    if (uKind > 9.5 && uKind < 10.5 && vTM.x < 0.5) { float core = max(dot(nv, ev), 0.0); outgoingLight = mix(outgoingLight, uMark, 0.55 * smoothstep(0.45, 0.95, core)); outgoingLight += uPale * 0.55 * smoothstep(0.72, 0.8, rim); vec3 hv = normalize(ev + vec3(0.45, 0.9, 0.3)); outgoingLight = mix(outgoingLight, vec3(1.0), smoothstep(0.955, 0.968, dot(nv, hv))); }
    if (uVein.a > 0.0 && vTM.x < 0.5) { float e = abs(n3(vAt * 6.0 + vec3(0.0, uT * 0.3, uT * 0.5)) - 0.5) + abs(n3(vAt * 24.0) - 0.5) * 0.05, on = smoothstep(0.42, 0.55, n3(vAt * 3.0 - vec3(0.0, uT * 1.1, 0.0))); outgoingLight = mix(outgoingLight, uVein.rgb * 1.3, smoothstep(0.03, 0.017, e) * on * uVein.a); }
    if (vTM.x < 2.5 || vTM.x > 3.5) { float pk = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= min(1.0, (0.62 + 0.3 * (1.0 - exp(-max(0.0, pk - 0.62) * 1.6))) / max(pk, 0.62)); }
    if (vTM.x > 2.5 && vTM.x < 3.5) outgoingLight = raw * min(1.35, 0.8 / max(0.05, dot(raw, vec3(0.3, 0.59, 0.11))));
    else if (vTM.x > 3.5 && vTM.x < 4.5) { float s = nv.y * 0.55 + nv.x * 0.2 + 0.5; vec3 c = raw * (0.30 + 0.30 * edge(0.26, s) - 0.2 * edge(0.47, s) + 0.62 * edge(0.53, s) + 0.34 * edge(0.76, s)); c = mix(c, vec3(1.0), 0.75 * (edge(0.93, s) + smoothstep(0.90, 0.93, rim) * 0.4)); outgoingLight = mix(c * (0.55 + 0.45 * min(1.4, dot(outgoingLight, vec3(0.34)) / max(0.04, dot(raw, vec3(0.34))))), vec3(0.012, 0.009, 0.02), uDark) + uRim * 0.5 * smoothstep(0.62, 0.8, rim); }
    else if (vTM.x > 5.5) { float s = dot(nv, normalize(vec3(-0.45, 0.75, 0.5))) * 0.5 + 0.5; vec3 c = raw * (0.34 + 0.36 * edge(0.34, s) + 0.36 * edge(0.6, s)); c = mix(c, vec3(1.0), 0.62 * edge(0.82, s)); outgoingLight = mix(c, vec3(0.012, 0.009, 0.02), uDark) + mix(raw, uRim, 0.35) * 0.55 * smoothstep(0.5, 0.75, rim); } }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'beastHide'; m.userData.beast = u; m.userData.eat = true; return m;
}
// one animal out of a built skin: its own bones (so it moves by itself), the shared points
export function body(def, mat) {
  if (def.bones.length === 1) return still(def, mat);
  const g = new THREE.Group(), B = {}, bones = def.bones.map((b) => { const o = new THREE.Bone(), q = b.up < 0 ? [0, 0, 0] : def.bones[b.up].p; o.position.set(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]); o.userData.rest = o.position.clone(); B[b.name] = o; return o; });
  def.bones.forEach((b, i) => (b.up < 0 ? g : bones[b.up]).add(bones[i]));
  const sk = new THREE.Skeleton(bones, def.inv), I = new THREE.Matrix4(), mk = (m) => { const o = new THREE.SkinnedMesh(def.geo, m); o.bind(sk, I); o.boundingBox = def.box; o.boundingSphere = def.sphere; g.add(o); return o; };
  const skin = mk(mat); skin.castShadow = true; const ink = mk(inkM()); ink.userData.ink = true;
  g.addEventListener('removed', () => sk.dispose()); if (def.extra) def.extra(g, B, mat);
  g.userData.bones = B; g.userData.tick = (t) => def.tick(t, B, g); def.tick(0.13, B, g); return g;
}
// a thing with no joints: the same points without bones, in a group that may spin as a whole
export function still(def, mat) {
  const g = new THREE.Group(), r = new THREE.Group(), B = { [def.bones[0].name]: r }, skin = new THREE.Mesh(def.geo, mat), ink = new THREE.Mesh(def.geo, inkM()); r.userData.rest = new THREE.Vector3(); skin.castShadow = true; ink.userData.ink = true; r.add(skin, ink); g.add(r);
  if (def.extra) def.extra(g, B, mat); g.userData.bones = B; if (def.tick) { g.userData.tick = (t) => def.tick(t, B, g); def.tick(0.13, B, g); } return g;
}
