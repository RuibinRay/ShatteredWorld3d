// tailor.js: what is done to the modelled kit in the browser, before anybody wears it (Ray, 2026-12-24: "overall improvement on
// character appearance design"). The kit has one body, and it was a tube: as wide at the waist as at the chest, calves no
// thicker than ankles, and every opening of the clothes cut in a zigzag along the triangles of the body underneath.
//   mend(geometry)            every open edge is drawn into a smooth line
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
// cut: everything above this height that is not an arm is left out (a bare chest over an armoured skirt)
export function figure(o, kind, cut = 0) {
  const F = FIG[kind], src = o.geometry; if (/^out_cloak/.test(o.name)) return flared(src); if (!F || FREE.test(o.name)) return src;
  const done = (src.userData.fig ||= {}), as = kind + (cut || ''); if (done[as]) return done[as];
  const g = src.clone(), P = g.attributes.position, { A } = limbs(o), skirt = /^out_/.test(o.name), loose = /^ex_/.test(o.name), belt = /^ex_mawashi/.test(o.name);      // the wrestler's belt was modelled round a big belly already: it is let out a little, not by the body's own share
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = x < 0 ? -1 : 1, a = A[i]; if (y > 1.56) continue;
    // as the torso
    let near = 1; if (loose) near = 1 - sst(1.25, 1.75, Math.hypot(x / 0.18, z / 0.1)); const s = belt ? 1.46 : 1 + (F.side(y) - 1) * near, front = z > 0; const wide = F.hip && /^out_/.test(o.name) ? 1 + (/^out_(armor|gi|jacket|suit|vest)__/.test(o.name) ? 0.12 : 0.17) * sst(0.96, 0.8, y) : 1; let tx = x * s * wide, tz = z * wide * (belt ? (front ? 1.05 : 1.02) : 1 + ((front ? F.fz(y) : F.bz(y)) - 1) * near);
    const fwd = clamp(z / 0.07, 0, 1); if (F.belly) tz += F.belly[0] * bell(y, F.belly[1], F.belly[2]) * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2)) * fwd * (belt ? 1 : near); if (F.chest) tz += F.chest * bell(y, 1.29, 0.1) * Math.sqrt(Math.max(0, 1 - (x / 0.21) ** 2)) * fwd * near;
    if (F.bust) tz += F.bust * bell(Math.abs(x), 0.066, 0.052) * bell(y, 1.262, 0.056) * fwd * near;
    // as an arm
    if (a > 0) { const c = k * armX(y), f = F.arm(y); tx += (c + (x - c) * f - tx) * a; tz += (z * f - tz) * a; }
    // as a leg: only what fits the leg itself; a skirt keeps to the torso
    else if (!skirt && y < 0.93) { const l = 1 - sst(0.83, 0.93, y), hip = (F.hip || 0) * sst(0.2, 0.6, y), c = k * 0.095, f = F.leg(y), q = c + k * hip + (x - c) * f, lx = k * Math.max(Math.abs(x) < 0.004 ? 0 : 0.003, k * q), lz = z * f - (F.calf || 0) * bell(y, 0.36, 0.08) * clamp(-z / 0.04, 0, 1); tx += (lx - tx) * l; tz += (lz - tz) * l; }
    P.setXYZ(i, tx, y, tz);
  }
  if (MITTEN.test(o.name)) { const I = g.index, keep = []; for (let q = 0; q < I.count; q += 3) { const v = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (!v.every((i) => A[i] > 0.5 && P.getY(i) < 0.872)) keep.push(...v); } g.setIndex(keep); }
  if (cut) { const I = g.index, keep = []; for (let q = 0; q < I.count; q += 3) { const v = [I.getX(q), I.getX(q + 1), I.getX(q + 2)]; if (!v.every((i) => P.getY(i) > (A[i] < 0.5 ? cut : 1.13))) keep.push(...v); } g.setIndex(keep); }
  g.computeVertexNormals(); g.userData.limb = src.userData.limb; g.boundingBox = g.boundingSphere = null; return (done[as] = g);
}

// an open edge follows the triangles of the body it was cut from, up and down by two centimetres. Its rim, and the ring next to
// it, are each drawn into a smooth line
export function mend(geo, rounds = 9) {
  if (geo.userData.mended) return; geo.userData.mended = true;
  const P = geo.attributes.position, I = geo.index, key = new Map(), id = new Int32Array(P.count), all = []; for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`; if (!key.has(k)) { key.set(k, all.length); all.push([]); } id[i] = key.get(k); all[id[i]].push(i); }
  const E = new Map(); for (let t = 0; t < I.count; t += 3) { const q = [0, 1, 2].map((k) => id[I.getX(t + k)]); for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], c = q[(k + 2) % 3], s = a < b ? a * 1e6 + b : b * 1e6 + a, e = E.get(s); if (e) e.n++; else E.set(s, { n: 1, a, b, c }); } }
  const next = new Map(), bad = new Set(); for (const e of E.values()) if (e.n === 1) { if (next.has(e.a)) bad.add(e.a); next.set(e.a, e); }
  const seen = new Set(), pt = (v) => { const i = all[v][0]; return [P.getX(i), P.getY(i), P.getZ(i)]; }, put = (v, p) => { for (const i of all[v]) P.setXYZ(i, p[0], p[1], p[2]); };
  const smooth = (ring) => { if (ring.length < 6) return; let p = ring.map(pt); const n = p.length; for (let r = 0; r < rounds; r++) for (const w of [0.5, -0.52]) p = p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; return q.map((v, k) => v + w * ((a[k] + b[k]) / 2 - v)); }); ring.forEach((v, i) => put(v, p[i])); };
  for (const s of next.keys()) {
    if (seen.has(s) || bad.has(s)) continue; const rim = [], inner = []; let v = s, ok = true;
    for (let k = 0; k < 4000; k++) { const e = next.get(v); if (!e || bad.has(v)) { ok = false; break; } seen.add(v); rim.push(v); if (inner[inner.length - 1] !== e.c) inner.push(e.c); v = e.b; if (v === s) break; }
    if (!ok || v !== s) continue; const R = new Set(rim), I2 = inner.filter((q, i) => !R.has(q) && inner.indexOf(q) === i);
    smooth(rim); if (I2.length > rim.length * 0.6) smooth(I2);
  }
  P.needsUpdate = true;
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
