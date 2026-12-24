// tailor.js: what is done to the modelled kit in the browser, before anybody wears it (Ray, 2026-12-24: "overall improvement on
// character appearance design"). The kit has one body, and it was a tube: as wide at the waist as at the chest, calves no
// thicker than ankles, and every opening of the clothes cut in a zigzag along the triangles of the body underneath.
//   mend(geometry)            every open edge is drawn into a smooth line, and no layer dips into the skin
//   topOf(mesh, body, cut)    a sleeveless top cut from the body's own surface, with the neck and the front its hero wears
//   figure(geometry, name, f) a copy of a part for a figure (FIG): 'm', 'f', 'heavy', 'plate' (a heavy in armour), 'sumo'.
//                             One field moves the body and everything worn on it alike, so no layer comes through another
//   partOf(name, a)           what a vertex dresses, for the painted costumes (paint.js): 1 the torso, 2 an arm, 3 a leg
// Rest pose, metres: Y up, facing +Z, the hero's left is +X. The arms hang at armX(y), a leg's middle is x = 0.095.
import * as THREE from 'three';

export const armX = (y) => 0.19 + Math.max(0, 1.42 - y) * (0.025 / 0.54);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, bell = (v, m, s) => Math.exp(-((v - m) * (v - m)) / (s * s));
// a table [height, value], read with a smooth line through its points
const table = (T) => (y) => { if (y <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (y <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * sst(T[i - 1][0], T[i][0], y); return T[T.length - 1][1]; };
// side: how much wider or narrower the torso is at each height; fz, bz: the same for the front and the back; arm, leg: how thick;
// belly, chest: cloth and flesh pushed forward (m); bust; hip: how far the thighs stand apart (m); calf: how far the calf bulges back (m)
const FIG = {
  m: { side: [[0.86, 1], [0.93, 0.98], [1.0, 0.9], [1.07, 0.83], [1.13, 0.84], [1.2, 0.91], [1.28, 0.99], [1.36, 1.05], [1.42, 1.06], [1.48, 1.02], [1.53, 1]], fz: [[0.9, 1], [1.05, 0.94], [1.2, 1.02], [1.32, 1.12], [1.42, 1.06], [1.5, 1]], bz: [[0.86, 1.04], [0.95, 1.02], [1.06, 0.92], [1.2, 1.02], [1.34, 1.12], [1.44, 1.06], [1.52, 1]],
    arm: [[0.84, 1], [0.91, 0.88], [0.97, 1.0], [1.05, 1.18], [1.12, 1.02], [1.16, 1.0], [1.25, 1.2], [1.33, 1.16], [1.4, 1.17], [1.47, 1.03]], leg: [[0.08, 1], [0.16, 0.92], [0.24, 0.98], [0.36, 1.18], [0.46, 1.0], [0.52, 0.98], [0.62, 1.08], [0.74, 1.12], [0.83, 1.06], [0.92, 1]], calf: 0.008 },
  f: { side: [[0.84, 1.06], [0.91, 1.05], [0.98, 0.95], [1.06, 0.75], [1.11, 0.735], [1.17, 0.8], [1.25, 0.92], [1.33, 0.97], [1.4, 0.97], [1.47, 0.97], [1.53, 1]], fz: [[0.86, 0.96], [0.96, 0.94], [1.07, 0.86], [1.2, 0.94], [1.36, 0.98], [1.5, 1]], bz: [[0.8, 1.02], [0.9, 1.12], [0.98, 1.04], [1.08, 0.86], [1.2, 0.92], [1.34, 0.98], [1.5, 1]],
    arm: [[0.84, 0.92], [0.91, 0.78], [0.98, 0.86], [1.06, 0.98], [1.14, 0.84], [1.25, 0.94], [1.33, 0.92], [1.4, 0.94], [1.47, 0.97]], leg: [[0.08, 0.95], [0.16, 0.84], [0.24, 0.92], [0.36, 1.12], [0.46, 0.94], [0.52, 0.92], [0.62, 1.04], [0.74, 1.13], [0.83, 1.1], [0.92, 1.04]], calf: 0.007, bust: 0.026 },
  heavy: { side: [[0.86, 1.06], [0.95, 1.1], [1.05, 1.1], [1.15, 1.08], [1.28, 1.12], [1.38, 1.12], [1.46, 1.03], [1.53, 1]], fz: [[0.86, 1], [1.5, 1]], bz: [[0.86, 1.1], [1.0, 1.05], [1.3, 1.2], [1.42, 1.12], [1.52, 1]],
    arm: [[0.84, 1], [0.91, 1.14], [0.98, 1.34], [1.06, 1.56], [1.14, 1.36], [1.25, 1.62], [1.34, 1.5], [1.41, 1.36], [1.48, 1.06]], leg: [[0.08, 1.05], [0.15, 1.12], [0.24, 1.24], [0.36, 1.46], [0.47, 1.24], [0.55, 1.26], [0.68, 1.4], [0.8, 1.34], [0.92, 1.1]], calf: 0.012, belly: [0.068, 1.0, 0.13], chest: 0.036, hip: 0.018 },
  plate: { side: [[0.86, 1.05], [0.95, 1.02], [1.05, 0.96], [1.14, 1.0], [1.28, 1.12], [1.38, 1.14], [1.46, 1.03], [1.53, 1]], fz: [[0.86, 1], [1.5, 1]], bz: [[0.86, 1.08], [1.0, 1.0], [1.3, 1.2], [1.42, 1.12], [1.52, 1]],
    arm: [[0.84, 1], [0.91, 1.12], [0.98, 1.28], [1.06, 1.46], [1.14, 1.28], [1.25, 1.5], [1.34, 1.42], [1.41, 1.32], [1.48, 1.06]], leg: [[0.08, 1.05], [0.15, 1.12], [0.24, 1.22], [0.36, 1.4], [0.47, 1.22], [0.55, 1.24], [0.68, 1.34], [0.8, 1.28], [0.92, 1.08]], calf: 0.01, belly: [0.014, 1.02, 0.13], chest: 0.042, hip: 0.014 },
};
// a wrestler: a barrel of a belly that hangs over the belt, a heavy chest, a neck as wide as the jaw, thighs like trunks
FIG.sumo = Object.assign({}, FIG.heavy, { belly: [0.27, 1.07, 0.18], chest: 0.1, hip: 0.045, side: [[0.8, 1.5], [0.9, 1.86], [0.98, 2.02], [1.06, 2.02], [1.16, 1.8], [1.28, 1.42], [1.38, 1.26], [1.46, 1.2], [1.5, 1.32], [1.56, 1.22]], bz: [[0.82, 1.6], [0.92, 1.8], [1.0, 1.76], [1.1, 1.6], [1.3, 1.4], [1.42, 1.24], [1.5, 1.24], [1.56, 1.16]], fz: [[0.86, 1], [1.42, 1], [1.5, 1.2], [1.56, 1.16]],
  arm: [[0.84, 1], [0.91, 1.2], [0.98, 1.5], [1.06, 1.78], [1.14, 1.58], [1.25, 1.9], [1.34, 1.74], [1.41, 1.5], [1.48, 1.12]], leg: [[0.08, 1.12], [0.15, 1.28], [0.24, 1.48], [0.36, 1.76], [0.47, 1.5], [0.55, 1.6], [0.68, 1.9], [0.8, 1.9], [0.92, 1.6]] });
for (const k in FIG) { const f = FIG[k]; for (const q of ['side', 'fz', 'bz', 'arm', 'leg']) f[q] = table(f[q]); }
// a skinny or a small body: a share of the man's figure, thinner in the limb (the root's scale makes the rest of the difference)
export const figureOf = (L, outfit) => ((L.sig || []).includes('ex_mawashi') ? 'sumo' : L.build === 'heavy' ? (outfit === 'armor' ? 'plate' : 'heavy') : L.gender === 'f' ? 'f' : 'm');

const ARM = /^(upperarm|forearm|hand)_/, LEG = /^(thigh|shin|foot)_/, FREE = /^(ex_(cape|poncho|longscarf|pipes|missilepod|tail)|out_cloak|hair_|head_|face_)/;      // these hang off the body or sit on the head: they keep their shape
// how much of each vertex is arm and how much is leg, from the joints it is tied to
export function limbs(o) {
  if (o.geometry.userData.limb) return o.geometry.userData.limb;
  const n = o.skeleton.bones.map((b) => b.name), isA = n.map((q) => ARM.test(q)), isL = n.map((q) => LEG.test(q)), J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight, A = new Float32Array(J.count), G = new Float32Array(J.count);
  for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w <= 0) continue; const j = J.getComponent(i, k); if (isA[j]) A[i] += w; else if (isL[j]) G[i] += w; }
  return (o.geometry.userData.limb = { A, G });
}
const MITTEN = /^(body__skin|ex_gloves__|ex_bandages__)/;      // the hands of these are cut off at the wrist: hands.js puts real ones there
// a cloak falls wider the lower it goes: the kit's hung straight, and in a wide stance a knee stood out through it
const flared = (src) => { if (src.userData.flared) return src.userData.flared; const g = src.clone(), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.05) continue; const k = 1 + 0.36 * Math.min(1, (1.05 - y) / 0.95) ** 1.1; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals(); g.userData = { shared: true }; return (src.userData.flared = g); };
// where a point of the kit's one body goes on a figure. a: how much it belongs to an arm; how: { skirt: it hangs from the torso and never fits a leg,
// loose: something worn over it, that keeps its own shape further out, belt: the wrestler's, wide: how much further a skirt stands off a heavy man's hips }
const NOHOW = {};
export function field(kind, x, y, z, a = 0, how = NOHOW) {
  const F = FIG[kind], k = x < 0 ? -1 : 1, front = z > 0, belt = how.belt;
  // as the torso
  let near = 1; if (how.loose) near = 1 - sst(1.25, 1.75, Math.hypot(x / 0.18, z / 0.1)); const s = belt ? 1.46 : 1 + (F.side(y) - 1) * near, wide = how.wide ? 1 + how.wide * sst(0.96, 0.8, y) : 1; let tx = x * s * wide, tz = z * wide * (belt ? (front ? 1.05 : 1.02) : 1 + ((front ? F.fz(y) : F.bz(y)) - 1) * near);
  const fwd = clamp(z / 0.07, 0, 1); if (F.belly) tz += F.belly[0] * bell(y, F.belly[1], F.belly[2]) * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2)) * fwd * (belt ? 1 : near); if (F.chest) tz += F.chest * bell(y, 1.29, 0.1) * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2)) * fwd * near;
  if (F.bust) tz += F.bust * bell(Math.abs(x), 0.066, 0.052) * bell(y, 1.262, 0.056) * fwd * near;
  // as an arm
  if (a > 0) { const c = k * armX(y), f = F.arm(y); tx += (c + (x - c) * f - tx) * a; tz += (z * f - tz) * a; }
  // as a leg: only what fits the leg itself; a skirt keeps to the torso
  else if (!how.skirt && y < 0.93) { const l = 1 - sst(0.83, 0.93, y), hip = (F.hip || 0) * sst(0.2, 0.6, y), c = k * 0.095, f = F.leg(y), q = c + k * hip + (x - c) * f, lx = k * Math.max(Math.abs(x) < 0.004 ? 0 : 0.003, k * q), lz = z * f - (F.calf || 0) * bell(y, 0.36, 0.08) * clamp(-z / 0.04, 0, 1); tx += (lx - tx) * l; tz += (lz - tz) * l; }
  return [tx, y, tz];
}
// how far to the side of the kit's leg a figure's leg stands
export const legX = (kind, y) => 0.095 + (FIG[kind].hip || 0) * sst(0.2, 0.6, y);
// cut: everything above this height that is not an arm is left out (a bare chest over an armoured skirt)
export function figure(o, kind, cut = 0) {
  const F = FIG[kind], src = o.geometry; if (/^out_cloak/.test(o.name)) return flared(src); if (!F || FREE.test(o.name)) return src;
  const done = (src.userData.fig ||= {}), as = kind + (cut || ''); if (done[as]) return done[as];
  const g = src.clone(), P = g.attributes.position, { A } = limbs(o), skirt = /^out_/.test(o.name), loose = /^ex_/.test(o.name), belt = /^ex_mawashi/.test(o.name);      // the wrestler's belt was modelled round a big belly already: it is let out a little, not by the body's own share
  const how = { skirt, loose, belt, wide: F.hip && skirt ? (/^out_(armor|gi|jacket|suit|vest)__/.test(o.name) ? 0.12 : 0.17) : 0 };
  for (let i = 0; i < P.count; i++) { if (P.getY(i) > 1.56) continue; const q = field(kind, P.getX(i), P.getY(i), P.getZ(i), A[i], how); P.setXYZ(i, q[0], q[1], q[2]); }
  if (MITTEN.test(o.name)) { const I = g.index, keep = []; for (let q = 0; q < I.count; q += 3) { const v = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (!v.every((i) => A[i] > 0.5 && P.getY(i) < 0.872)) keep.push(...v); } g.setIndex(keep); }
  if (cut) { const I = g.index, keep = []; for (let q = 0; q < I.count; q += 3) { const v = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (!v.every((i) => P.getY(i) > (A[i] < 0.5 ? cut : 1.13))) keep.push(...v); } g.setIndex(keep); }
  g.computeVertexNormals(); g.userData.limb = src.userData.limb; g.boundingBox = g.boundingSphere = null; return (done[as] = g);
}

// an open edge follows the triangles of the body it was cut from, up and down by two centimetres. Its rim, and the ring next to
// it, are each drawn into a smooth line
export function mend(geo, rounds = 9, body = null, off = 0) {
  if (geo.userData.mended) return; geo.userData.mended = true;
  const P = geo.attributes.position, I = geo.index, key = new Map(), id = new Int32Array(P.count), all = []; for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; if (!key.has(k)) { key.set(k, all.length); all.push([]); } id[i] = key.get(k); all[id[i]].push(i); }
  // the sides of the triangles: one that only a single triangle has is on an open edge. No walk along the edge: where two edges touch at a point (the vest's do) a walk loses its way
  const E = new Map(), near = all.map(() => new Set()); for (let t = 0; t < I.count; t += 3) { const q = [0, 1, 2].map((k) => id[I.getX(t + k)]); for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (a === b) continue; const s = a < b ? a * 1e6 + b : b * 1e6 + a; E.set(s, (E.get(s) || 0) + 1); near[a].add(b); near[b].add(a); } }
  const rim = new Map(), sides = [], put = (a, b) => (rim.get(a) || rim.set(a, []).get(a)).push(b); for (const [s, n] of E) if (n === 1) { const a = Math.floor(s / 1e6), b = s % 1e6; put(a, b); put(b, a); sides.push([a, b]); }
  const nearest = new Float32Array(P.count); if (!sides.length) return;
  const p = all.map((L) => [P.getX(L[0]), P.getY(L[0]), P.getZ(L[0])]);
  const relax = (who, of, n) => { for (let r = 0; r < n; r++) for (const w of [0.5, -0.52]) { const q = who.map((v) => { const L = of(v), m = [0, 0, 0]; for (const u of L) for (let k = 0; k < 3; k++) m[k] += p[u][k] / L.length; return p[v].map((c, k) => c + w * (m[k] - c)); }); who.forEach((v, i) => { p[v] = q[i]; }); } };
  relax([...rim.keys()].filter((v) => rim.get(v).length > 1), (v) => rim.get(v), rounds);
  // the two rows of triangles beside it follow
  const row = new Set(); for (const v of rim.keys()) for (const u of near[v]) if (!rim.has(u)) row.add(u); for (const v of [...row]) for (const u of near[v]) if (!rim.has(u)) row.add(u); const beside = new Map([...row].map((v) => [v, [...near[v]]])); relax([...row], (v) => beside.get(v), 4);
  // no layer dips into the skin: near its edges a vest lay a few millimetres inside the chest, and what showed was the saw's edge where the two surfaces cross
  if (body && off) { const skin = skinNear(body); for (let v = 0; v < all.length; v++) { const q = p[v]; if (q[1] < 0.97) continue; const h = skin(q[0], q[1], q[2]); if (!h) continue; const d = (q[0] - h[0]) * h[3] + (q[1] - h[1]) * h[4] + (q[2] - h[2]) * h[5], want = off * (rim.has(v) ? 1 : 0.72); if (d < want) for (let k = 0; k < 3; k++) q[k] += h[3 + k] * (want - d); } }
  for (let v = 0; v < all.length; v++) for (const i of all[v]) P.setXYZ(i, p[v][0], p[v][1], p[v][2]);
  // aRim: how near the open edge, 1 on it and 0 five centimetres away. The shader draws the edge and its seam from this (model.js, RIM_FRAG)
  const S = sides.map(([a, b]) => { const A = p[a], B = p[b], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; return [A, d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9]; });
  for (const v of [...rim.keys(), ...row]) { let best = 0.0025; if (rim.has(v)) best = 0; else for (const [A, d, l] of S) { const x = p[v][0] - A[0], y = p[v][1] - A[1], z = p[v][2] - A[2], k = Math.max(0, Math.min(1, (x * d[0] + y * d[1] + z * d[2]) / l)), q = (x - k * d[0]) ** 2 + (y - k * d[1]) ** 2 + (z - k * d[2]) ** 2; if (q < best) best = q; } const n = 1 - Math.sqrt(best) / 0.05; for (const i of all[v]) nearest[i] = n; }
  geo.setAttribute('aRim', new THREE.BufferAttribute(nearest, 1)); P.needsUpdate = true;
}
// the nearest point of the bare body within three centimetres, on its triangles and not only at their corners: [x, y, z, and the way out of the skin there]
let SKIN = null;
function skinNear(geo) {
  if (SKIN && SKIN.geo === geo) return SKIN.f; const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index, G = new Map(), C = 0.03, k = (a, b, c) => (a + 64) * 65536 + (b + 64) * 256 + (c + 64), q = (v) => Math.floor(v / C), T = [], A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3();
  for (let t = 0; t < I.count; t += 3) { const [i, j, l] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, j); D.fromBufferAttribute(P, l); if (Math.max(A.y, B.y, D.y) < 0.9) continue; const lo = [0, 1, 2].map((c) => q(Math.min(A.getComponent(c), B.getComponent(c), D.getComponent(c)))), hi = [0, 1, 2].map((c) => q(Math.max(A.getComponent(c), B.getComponent(c), D.getComponent(c)))), n = T.length; T.push({ tri: new THREE.Triangle(A.clone(), B.clone(), D.clone()), v: [i, j, l], seen: -1 }); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const s = k(x, y, z); (G.get(s) || G.set(s, []).get(s)).push(n); } }
  let turn = 0; const p = new THREE.Vector3(), c = new THREE.Vector3(), best = new THREE.Vector3(), w = new THREE.Vector3(), n = new THREE.Vector3();
  const f = (x, y, z) => { turn++; p.set(x, y, z); let d2 = 0.0009, at = null; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const L = G.get(k(q(x) + a, q(y) + b, q(z) + e)); if (L) for (const i of L) { const t = T[i]; if (t.seen === turn) continue; t.seen = turn; t.tri.closestPointToPoint(p, c); const d = c.distanceToSquared(p); if (d < d2) { d2 = d; at = t; best.copy(c); } } } if (!at) return null; at.tri.getBarycoord(best, w); n.set(0, 0, 0); at.v.forEach((v, i) => { const s = w.getComponent(i); n.x += N.getX(v) * s; n.y += N.getY(v) * s; n.z += N.getZ(v) * s; }); n.normalize(); return [best.x, best.y, best.z, n.x, n.y, n.z]; };
  SKIN = { geo, f }; return f;
}
// ── tops cut from the body itself ── The kit's vest was made of whole triangles of the body: its edges ran in saw teeth and at the collar bone it was a single point wide. These are the
// same surface, a finger off the skin, cut along exact lines where they cross its triangles, with an edge that turns in to the skin.
// v: the opening at the neck [how low it reaches, half its width at the top, its shape: 1 a V, 0.5 round]; open: worn open, half the gap [at the hem, at the breast]; x: how far out it lies on the shoulder
const TOPS = { high: { x: 0.15 }, tank: { v: [1.352, 0.08, 0.5], x: 0.124, back: 1 }, vee: { v: [1.3, 0.07, 1], x: 0.152 }, waist: { v: [1.175, 0.088, 0.85], x: 0.14 }, wrap: { v: [1.19, 0.078, 0.95], x: 0.146 }, open: { v: [1.12, 0.088, 0.6], open: [0.036, 0.05], x: 0.15 } }, CUTTOPS = new Map();
// the points of a part, one for each place, with what they are tied to; and the same triangles cut along a line, a field that is more than 0 on the side that stays
function welded(geo, arm) {
  const P = geo.attributes.position, N = geo.attributes.normal, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, key = new Map(), id = new Int32Array(P.count), V = [];
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; if (!key.has(k)) { key.set(k, V.length); const w = []; for (let q = 0; q < 4; q++) if (SW.getComponent(i, q) > 0) w.push([SI.getComponent(i, q), SW.getComponent(i, q)]); V.push({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [0, 0, 0], w, a: arm[i] }); } const v = V[(id[i] = key.get(k))]; v.n[0] += N.getX(i); v.n[1] += N.getY(i); v.n[2] += N.getZ(i); }
  for (const v of V) { const l = Math.hypot(...v.n) || 1; v.n = v.n.map((c) => c / l); } return { V, id };
}
function clip(Q, J, line) {
  const F = Q.map((v) => { const f = line(v.p); return Math.abs(f) < 0.0008 ? 0 : f; }), out = [], made = new Map(), K = [], whole = (i) => { if (!made.has(i)) { made.set(i, out.length); out.push(Q[i]); } return made.get(i); };
  const cutAt = (i, j) => { if (i > j) [i, j] = [j, i]; const k = i + '_' + j; if (!made.has(k)) { const t = F[i] / (F[i] - F[j]), a = Q[i], b = Q[j], l = (u, v) => u.map((c, q) => c + (v[q] - c) * t), n = l(a.n, b.n), m = Math.hypot(...n) || 1, W = new Map(); for (const [q, s] of a.w) W.set(q, s * (1 - t)); for (const [q, s] of b.w) W.set(q, (W.get(q) || 0) + s * t); made.set(k, out.length); out.push({ p: l(a.p, b.p), n: n.map((c) => c / m), w: [...W], a: a.a + (b.a - a.a) * t }); } return made.get(k); };
  for (let t = 0; t < J.length; t += 3) { const v = [J[t], J[t + 1], J[t + 2]]; if (v.every((i) => F[i] <= 0)) continue; const R = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (F[a] >= 0) R.push(whole(a)); if ((F[a] > 0 && F[b] < 0) || (F[a] < 0 && F[b] > 0)) R.push(cutAt(a, b)); } for (let k = 1; k + 1 < R.length; k++) if (R[0] !== R[k] && R[k] !== R[k + 1] && R[0] !== R[k + 1]) K.push(R[0], R[k], R[k + 1]); }
  return [out, K];
}
// four ties a point, adding up to 1
const tied = (Q) => Q.map((v) => { const w = v.w.slice().sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((q, r) => q + r[1], 0); return { p: v.p, n: v.n, w: w.map(([j, q]) => [j, q / s]) }; });
// ── crossed collars ── The cloth under a collar's band ended in saw teeth that showed inside the band. It is cut back to the middle of the band (how high that runs, by the angle round the
// neck from the front), and the kimono, whose own lapels stopped at the collar bone, gets the band of the training suit, which goes all the way round the neck
const NECK = [[0.9, 1.476], [1.05, 1.485], [1.5, 1.493], [3.15, 1.499]], BANDS = { gi: table([[0, 1.243], [0.15, 1.264], [0.3, 1.316], [0.45, 1.364], [0.6, 1.415], [0.75, 1.451], ...NECK]), robe: table([[0, 1.284], [0.15, 1.3], [0.3, 1.352], [0.45, 1.391], [0.6, 1.432], [0.75, 1.466], ...NECK]) };
export function recollar(kit) {
  const get = (n) => kit.getObjectByName(n), band = get('out_gi__trim'), kim = get('out_kimono__cloth');
  for (const [n, line] of [['out_gi__cloth', BANDS.gi], ['out_kimono__cloth', BANDS.gi], ['out_robe__cloth', BANDS.robe]]) {
    const o = get(n); if (!o) continue; const { V, id } = welded(o.geometry, limbs(o).A), I = o.geometry.index, up = V.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; let J = [], Q = V;
    for (let t = 0; t < I.count; t += 3) { const v = [0, 1, 2].map((k) => id[I.getX(t + k)]); if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; J.push(...v); up[root(v[1])] = root(v[0]); up[root(v[2])] = root(v[0]); }
    // the pieces it is made of: one of less than two hundred points at the breast is a lapel of its own
    const size = new Map(), low = new Map(); V.forEach((v, i) => { const r = root(i); size.set(r, (size.get(r) || 0) + 1); low.set(r, Math.min(low.get(r) ?? 9, v.p[1])); }); J = J.filter((_, k) => { const r = root(J[k - (k % 3)]); return !(size.get(r) < 200 && low.get(r) > 1.1); });
    [Q, J] = clip(Q, J, ([x, y, z]) => (y < 1.2 || Math.abs(x) > 0.16 ? 1 : line(Math.abs(Math.atan2(x, z + 0.012))) - y)); Q = tied(Q);
    const g = new THREE.BufferGeometry(), si = new Uint16Array(Q.length * 4), sw = new Float32Array(Q.length * 4); Q.forEach((v, i) => v.w.forEach(([j, s], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = s; }));
    g.setAttribute('position', new THREE.Float32BufferAttribute(Q.flatMap((v) => v.p), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q.flatMap((v) => v.n), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(J); o.geometry = g;
  }
  if (!band || !kim) return; const g = band.geometry.clone(), P = g.attributes.position, N = g.attributes.normal; g.userData = {}; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * 0.002, P.getY(i) + N.getY(i) * 0.002, P.getZ(i) + N.getZ(i) * 0.002);
  const b = new THREE.SkinnedMesh(g, kim.material); b.name = 'out_kimono__lapel'; b.bind(kim.skeleton, kim.bindMatrix); b.position.copy(kim.position); b.quaternion.copy(kim.quaternion); b.scale.copy(kim.scale); kim.parent.add(b);
}
export function topOf(o, body, cut, hem = 1.0) {
  if (CUTTOPS.has(cut)) return CUTTOPS.get(cut); const T = TOPS[cut], g0 = body.geometry, I = g0.index, { V, id } = welded(g0, limbs(body).A);
  // the lines it is cut along, one after the other, each a field that is more than 0 inside the cloth: the ring round the neck, the hem, the armhole, the front. One field for all of
  // them together would bend each line wherever another one is near
  const X = table([[1.262, 0.24], [1.276, 0.158], [1.292, 0.137], [1.32, 0.127], [1.37, 0.128 - (0.15 - T.x) * 0.5], [1.42, T.x - 0.007], [1.47, T.x]]), ring = table([[0, 0.083], [0.8, 0.08], [1.5, 0.073], [2.3, T.back ? 0.074 : 0.066], [3.15, T.back ? 0.071 : 0.061]]);
  const lines = [([x, y, z]) => (y < 1.36 ? 1 : Math.hypot(x, z + 0.012) - ring(Math.atan2(Math.abs(x), z + 0.012))), ([, y]) => y - hem, ([x, y]) => (y < 1.262 ? 1 : X(y) - Math.abs(x))];
  if (T.v || T.open) lines.push(([x, y, z]) => { if (z < -0.012) return 1; let w = 0; if (T.v && y > T.v[0]) w = T.v[1] * Math.pow(Math.min(1, (y - T.v[0]) / (1.462 - T.v[0])), T.v[2]); if (T.open) w = Math.max(w, mix2(T.open[0], T.open[1], sst(1.0, 1.28, y))); return w > 0 ? Math.abs(x) - w * sst(-0.012, 0.034, z) : Math.abs(x) + 0.02; });
  let Q = V, J = []; for (let t = 0; t < I.count; t += 3) { const v = [0, 1, 2].map((k) => id[I.getX(t + k)]); if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2] && v.every((i) => (V[i].a < 0.75 || V[i].p[1] > 1.31) && V[i].p[1] > hem - 0.06 && V[i].p[1] < 1.53)) J.push(...v); }
  for (const line of lines) [Q, J] = clip(Q, J, line);
  Q = tied(Q);
  // which sides only one triangle has: the edge, in the order its triangle runs
  const D = new Set(), one = (a, b) => a * 65536 + b; for (let t = 0; t < J.length; t += 3) for (let k = 0; k < 3; k++) D.add(one(J[t + k], J[t + (k + 1) % 3])); const rim = []; for (const s of D) { const a = Math.floor(s / 65536), b = s % 65536; if (!D.has(one(b, a))) rim.push([a, b]); }
  const off = (y) => 0.011 + 0.013 * sst(1.12, 1.0, y), n0 = Q.length, at = (v, d) => v.p.map((c, k) => c + v.n[k] * d), pos = Q.map((v) => at(v, off(v.p[1]))), near = new Float32Array(n0 * 2), S = rim.map(([a, b]) => { const A = pos[a], B = pos[b], d = B.map((c, k) => c - A[k]); return [A, d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9]; }), onRim = new Set(rim.flat());
  for (let i = 0; i < n0; i++) { if (onRim.has(i)) { near[i] = 1; continue; } let best = 0.0025; for (const [A, d, l] of S) { const x = pos[i][0] - A[0], y = pos[i][1] - A[1], z = pos[i][2] - A[2], k = clamp((x * d[0] + y * d[1] + z * d[2]) / l, 0, 1), q = (x - k * d[0]) ** 2 + (y - k * d[1]) ** 2 + (z - k * d[2]) ** 2; if (q < best) best = q; } near[i] = 1 - Math.sqrt(best) / 0.05; }
  const all = Q.slice(); const inner = new Map(), skin = (a) => { if (!inner.has(a)) { inner.set(a, pos.length); near[pos.length] = 1; pos.push(at(Q[a], 0.0005)); all.push(Q[a]); } return inner.get(a); }; for (const [a, b] of rim) J.push(a, skin(a), b, b, skin(a), skin(b));
  const g = new THREE.BufferGeometry(), si = new Uint16Array(all.length * 4), sw = new Float32Array(all.length * 4), lo = new Float32Array(all.length * 3); all.forEach((v, i) => { v.w.forEach(([j, s], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = s; }); lo[i * 3 + 2] = 1; });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat(), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aLoose', new THREE.BufferAttribute(lo, 3)); g.setAttribute('aRim', new THREE.BufferAttribute(near.slice(0, pos.length), 1)); g.setIndex(J); g.computeVertexNormals(); g.userData = { mended: true }; CUTTOPS.set(cut, g); return g;
}
const mix2 = (a, b, t) => a + (b - a) * t;
// a copy of a part without what lies under other clothes: triangles wholly below `from` (a coat's own skirt, cut off at the belt) or wholly inside one of `hidden`
// (heights: bare legs in trousers) are left out. Arms stay, but for a `hidden` whose third number is 1
// kind: whose figure it is (a copy of a geometry shares its notes with the first, so the figure has to be in the name)
export function under(o, kind, from, hidden) {
  const src = o.geometry, key = kind + (from || 0) + '|' + (hidden || []).join('|'), done = (src.userData.under ||= {}); if (done[key]) return done[key]; const { A } = limbs(o), g = src.clone(), P = g.attributes.position, I = g.index, keep = [], ys = (i) => P.getY(i);
  for (let q = 0; q < I.count; q += 3) { const v = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (hidden && hidden.some(([a, b, arms]) => arms && v.every((i) => ys(i) > a && ys(i) < b))) continue; if (v.every((i) => A[i] < 0.4)) { if (from && v.every((i) => ys(i) < from)) continue; if (hidden && hidden.some(([a, b]) => v.every((i) => ys(i) > a && ys(i) < b))) continue; } keep.push(...v); }
  g.setIndex(keep); g.userData = { limb: src.userData.limb, shared: true }; return (done[key] = g);
}
// 0 not painted, 1 the torso, 2 an arm (between them along the shoulder), 3 a leg. The bare body is told its legs from its arms in the shader
export const partOf = (name, a) => (/^legs_/.test(name) ? 3 : /^(out_|body|ex_(gloves|bandages|armguards|gauntlet|mawashi|sash|belt|highcollar|cape|poncho|scarf|longscarf|shoulderpads))/.test(name) ? 1 + a : 0);
// how round a figure is where the costume is painted on it: half its width and half its depth
export const GIRTH = { m: [0.18, 0.1], f: [0.165, 0.1], heavy: [0.2, 0.15], plate: [0.2, 0.125], sumo: [0.29, 0.22] };
// how much further from the body's middle a part stands than the ellipse its costume is painted round, at a height, in front (1) or behind (-1)
// wide: how much broader than tall this hero's build draws everything. A print is made narrower by the whole of it, so that a crest is round on every back
export function depthOf(o, kind, wide = 1) {
  const P = figure(o, kind).attributes.position, seen = new Map(); return (y, side) => { const k = side * Math.round(y * 40); if (seen.has(k)) return seen.get(k); let m = 0, n = 0; for (const r of [0.05, 0.1, 0.18]) { if (n) break; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < r + 0.01 && Math.abs(P.getY(i) - y) < r && P.getZ(i) * side > 0.02) { m += Math.abs(P.getZ(i)); n++; } } const v = clamp((n ? m / n / GIRTH[kind][1] : 1) * wide * GIRTH[kind][0] / 0.18, 0.7, 3.5); seen.set(k, v); return v; };
}
