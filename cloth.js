// cloth.js: clothes cut for each hero (Ray, 2026-12-24: "Hair and clothes"). The kit had one pair of tights, one pair of rubber boots
// and smooth cones for every robe, coat and cloak, and all 65 wore them. Here each hero's own are cut from numbers, when the hero is made:
//   CUTS   trousers. A cut says how far the cloth stands off the leg at each height, where it ends and where it lies in folds
//   SHOE   boots, shoes, sandals, wraps, plate: the shape of a foot, a shaft, a sole, and what is sewn, laced or strapped on
//   drape  coat tails, skirts, robes, cloaks: a sheet from the belt or the neck to its hem, in pleats, open where it is worn open
//   cowl, sleeves, girdle: rolls of cloth round the neck, wide or rolled-up sleeves, sashes and belts
//   WEAR   who wears what
// Rest pose, metres: Y up, facing +Z, the hero's left is +X. Everything is cut on the kit's one body and then moved to the hero's
// own figure by tailor.js (field), like the parts of the kit, so no layer comes through another.
// A fold is a row (or a column) of points at the bottom of its valley, so its line is clean however few points there are. Each point says
// how deep in a fold it lies, and the shader (model.js, 'cut') draws whatever is deeper than half as one hard dark shape, as ink would.
// Attributes: aLoose (model.js: how loose, what drags it, which painted sheet), aCut: [how near a sewn edge, 1 at it and 0 a hand away;
// how fast it gets looser with the height (made at the end); how deep in a fold: 1 the valley, 0 the slope, -1 the ridge], color: what is dyed and not painted.
import * as THREE from 'three';
import { field, legX, armX } from './tailor.js';

const PI = Math.PI, TAU = PI * 2, RAD = PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// a table [at, value or values...], read with a smooth line through its points
const tab = (T) => (y) => { const n = T.length, pick = (r) => (r.length > 2 ? r.slice(1) : r[1]); if (y <= T[0][0]) return pick(T[0]); for (let i = 1; i < n; i++) if (y <= T[i][0]) { const t = sst(T[i - 1][0], T[i][0], y), A = T[i - 1], B = T[i]; return A.length > 2 ? A.slice(1).map((v, k) => mix(v, B[k + 1], t)) : mix(A[1], B[1], t); } return pick(T[n - 1]); };
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), seedOf = (id) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 2147483646; return h + 1; }, pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
// the outline of a fold, from one valley (t = 0) to the next (t = 1): sharp in the valley, round on the ridge. -1 to 1
const ridge = (t) => 2 * Math.pow(Math.abs(Math.sin(PI * t)), 0.75) - 1;
const stout = (kind) => kind === 'heavy' || kind === 'plate' || kind === 'sumo';

// what is being sewn: points, what carries each of them, and the faces between them
class Cut {
  constructor() { this.n = 0; this.P = []; this.J = []; this.W = []; this.L = []; this.E = []; this.C = []; this.I = []; this.centre = []; this.lit = []; }
  // one point. w: [bone, share, bone, share ...] by number; l: aLoose; e: aCut; c: its colour
  v(x, y, z, w, l, e, c) {
    let t = 0; for (let k = 1; k < w.length; k += 2) t += w[k]; for (let k = 0; k < 4; k++) { const i = k * 2; if (i < w.length) { this.J.push(w[i]); this.W.push(w[i + 1] / t); } else { this.J.push(0); this.W.push(0); } }
    this.P.push(x, y, z); this.L.push(l ? l[0] : 0, l ? l[1] : 0, l ? l[2] : 0); this.E.push(e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0); this.C.push(c ? c.r : 1, c ? c.g : 1, c ? c.b : 1); return this.n++;
  }
  // rows of points joined into a sheet. The rows go down and the points in a row go from the front by the hero's left to the back; ring: the
  // last joins the first; flip: the mirror image (a right leg)
  sheet(R, ring, flip) { for (let j = 0; j + 1 < R.length; j++) { const A = R[j], B = R[j + 1], n = A.length; for (let i = 0; i < (ring ? n : n - 1); i++) { const k = (i + 1) % n, a = A[i], b = A[k], c = B[i], d = B[k]; if (flip) this.I.push(a, b, c, b, d, c); else this.I.push(a, c, b, b, c, d); } } }
  cap(row, centre, flip) { const n = row.length; for (let i = 0; i < n; i++) { const k = (i + 1) % n; if (flip) this.I.push(row[i], row[k], centre); else this.I.push(row[k], row[i], centre); } }
  make(dyed) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setIndex(this.I); g.computeVertexNormals();
    // where the two halves of a pair of trousers meet, one smooth surface
    const N = g.attributes.normal; for (const i of this.centre) { const y = N.getY(i), z = N.getZ(i), l = Math.hypot(y, z); if (l > 0.02) N.setXYZ(i, 0, y / l, z / l); else N.setXYZ(i, 0, -1, 0); }
    // fur is lit as one mass, the way the form under it faces: with a light and a shade for every tuft it looked like torn paper
    for (const [i, x, y, z] of this.lit) N.setXYZ(i, x, y, z);
    // a point no face says the way of still gets one: without it the pixel there is no number, and the glow spreads that over the whole picture, which goes black for a frame
    for (let i = 0; i < this.n; i++) if (!(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) > 0.5)) N.setXYZ(i, 0, 1, 0);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.W, 4)); g.setAttribute('aLoose', new THREE.Float32BufferAttribute(this.L, 3)); g.setAttribute('aCut', new THREE.Float32BufferAttribute(this.E, 3));
    // how fast it gets looser with the height, for the shader to know which way moved cloth faces
    { const n = this.n, up = new Float32Array(n), dn = new Float32Array(n), I = this.I, P = this.P, L = this.L, E = g.attributes.aCut; const edge = (a, b) => { const dy = P[b * 3 + 1] - P[a * 3 + 1], q = (L[b * 3] - L[a * 3]) * dy, y2 = dy * dy; up[a] += q; up[b] += q; dn[a] += y2; dn[b] += y2; }; for (let i = 0; i < I.length; i += 3) { edge(I[i], I[i + 1]); edge(I[i + 1], I[i + 2]); edge(I[i + 2], I[i]); } for (let i = 0; i < n; i++) E.setY(i, dn[i] > 1e-7 ? clamp(up[i] / dn[i], -6, 2) : 0); }
    if (dyed) g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.userData.shared = true; return g;
  }
}

// ── trousers ──
// how far a man's leg, with a little air round it, stands off its middle (x = 0.095): [height, front, back, outside, inside]. The skin is 8 mm further in
const LEG = tab([[0.03, 0.05, 0.05, 0.044, 0.044], [0.12, 0.05, 0.052, 0.044, 0.044], [0.17, 0.048, 0.06, 0.049, 0.049], [0.22, 0.051, 0.067, 0.053, 0.053], [0.27, 0.055, 0.073, 0.057, 0.057], [0.32, 0.059, 0.077, 0.061, 0.061], [0.37, 0.061, 0.078, 0.062, 0.062], [0.42, 0.062, 0.075, 0.061, 0.061], [0.47, 0.064, 0.068, 0.061, 0.061], [0.52, 0.068, 0.07, 0.064, 0.065], [0.57, 0.071, 0.074, 0.066, 0.068], [0.62, 0.076, 0.082, 0.069, 0.074], [0.67, 0.08, 0.088, 0.071, 0.079], [0.72, 0.083, 0.091, 0.071, 0.083], [0.77, 0.084, 0.093, 0.07, 0.086], [0.82, 0.085, 0.097, 0.069, 0.091], [0.87, 0.088, 0.106, 0.068, 0.095], [0.92, 0.091, 0.106, 0.066, 0.095], [0.97, 0.087, 0.098, 0.057, 0.095], [1.02, 0.083, 0.084, 0.043, 0.095], [1.06, 0.083, 0.082, 0.043, 0.095]]);
// a cut: ease: how far the cloth stands off that, by height (the height is measured up from the end of the leg, 0, to the belt, 1);
// end: where it ends when it is worn over the boot; fold: [from, to, how far apart, how deep], in shares of the same way up: cloth pushed
// together into rings; pleat: [how many, how deep at the hem], pressed in from the end to the hip; ring: how many points round
const CUTS = {
  tight: { ease: [[0, -0.005], [1, -0.003]], fold: [] },
  slim: { ease: [[0, 0.0], [0.3, 0.004], [0.6, 0.003], [1, 0]], fold: [[0.02, 0.16, 0.036, 0.003], [0.24, 0.38, 0.038, 0.003], [0.7, 0.84, 0.05, 0.0026]] },
  straight: { ease: [[0, 0.026], [0.25, 0.019], [0.45, 0.012], [0.7, 0.007], [1, 0]], end: 0.075, fold: [[0.01, 0.24, 0.046, 0.0068], [0.42, 0.56, 0.05, 0.0045], [0.76, 0.88, 0.056, 0.0034]] },
  loose: { ease: [[0, 0.03], [0.09, 0.036], [0.3, 0.025], [0.55, 0.018], [0.8, 0.009], [1, 0.001]], fold: [[0.01, 0.26, 0.046, 0.008], [0.3, 0.46, 0.052, 0.0058], [0.7, 0.86, 0.06, 0.0046]] },
  baggy: { ease: [[0, 0.036], [0.1, 0.058], [0.3, 0.052], [0.55, 0.036], [0.8, 0.017], [1, 0.002]], fold: [[0.01, 0.34, 0.062, 0.0115], [0.36, 0.58, 0.07, 0.0088], [0.7, 0.88, 0.074, 0.0062]] },
  // wide trousers of thin cloth: they hang in long folds from the hip and are gathered at the boot
  silk: { ease: [[0, 0.03], [0.08, 0.056], [0.28, 0.056], [0.55, 0.042], [0.8, 0.02], [1, 0.002]], fold: [[0.01, 0.17, 0.062, 0.0105], [0.44, 0.56, 0.1, 0.0062]], pleat: [10, 0.0085], ring: 40 },
  hakama: { ease: [[0, 0.096], [0.3, 0.074], [0.55, 0.052], [0.8, 0.026], [0.95, 0.004], [1, 0]], end: 0.085, fold: [], pleat: [12, 0.014], ring: 48 },
  flare: { ease: [[0, 0.054], [0.16, 0.034], [0.34, 0.008], [0.5, 0.001], [1, 0]], end: 0.045, fold: [[0.38, 0.5, 0.042, 0.0034], [0.74, 0.88, 0.054, 0.003]], pleat: [8, 0.006] },
  breeches: { ease: [[0, -0.002], [0.28, 0.0], [0.42, 0.012], [0.62, 0.036], [0.8, 0.028], [1, 0.001]], fold: [[0.26, 0.46, 0.046, 0.006], [0.7, 0.88, 0.06, 0.005]] },
  shorts: { ease: [[0, 0.022], [0.4, 0.014], [1, 0.001]], end: 0.63, fold: [[0.05, 0.5, 0.06, 0.0034]] },
};
// a point of the kit's leg: th from the front (0) by the outside (a quarter turn) to the back. Above the crotch the two legs are the halves of one
// body: the innermost point of a leg goes to the middle, and its neighbours (step away) to the middle of the front and of the back
function legPoint(th, y, step) {
  const [f, b, o, i] = LEG(y), s = Math.sin(th), c = Math.cos(th), lx = 0.095 + s * (s > 0 ? o : i), lz = c * (c > 0 ? f : b), h = sst(0.79, 0.88, y); if (h <= 0) return [lx, lz];
  const W = 0.095 + o, t = th > PI * 1.5 + 1e-6 ? th - TAU : th, front = t <= PI / 2, u = Math.max(0, ((front ? t + PI / 2 : PI * 1.5 - t) / PI - step) / (1 - step)), hx = W * Math.sin(u * PI / 2), hz = Math.abs(t - PI * 1.5) < 1e-6 ? 0 : (front ? f : -b) * Math.pow(Math.max(0, 1 - (hx / W) ** 2.4), 1 / 2.4);
  return [mix(lx, hx, h), mix(lz, hz, h)];
}
// a trouser leg on this figure at a height, before any ease: at each of n points round it [x, z, and the way out from the leg]
function legRing(kind, y, n) {
  const P = []; for (let j = 0; j < n; j++) { const [x, z] = legPoint(j / n * TAU, y, 2 / n), q = field(kind, x, y, z); P.push([q[0], q[2]]); }
  return P.map((p, j) => { const a = P[(j + n - 1) % n], b = P[(j + 1) % n]; let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (y > 0.83 && p[0] < 0.002) { nx = 0; nz = Math.sign(p[1]) || 0; } return [p[0], p[1], nx, nz]; });
}
// read by the centimetre and in between
const RINGS = new Map(), ringOf = (kind, i, n) => { const k = kind + '|' + n + '|' + i; let r = RINGS.get(k); if (!r) RINGS.set(k, r = legRing(kind, i / 100, n)); return r; };
const PHASE = [0, 0.14, 0.34, 0.6, 0.86];
// spec: { cut, end, wide: more or less ease, deep: deeper or flatter folds, seed }; top: how high the boot is (tucked trousers go into it)
export function trousers(C, kind, bone, spec, top) {
  const T = CUTS[spec.cut] || CUTS.slim, N = T.ring || 32, over = spec.end ?? T.end, tucked = over === undefined, y0 = tucked ? top : over, Y1 = 1.045, H = Y1 - y0, wide = spec.wide ?? 1, big = stout(kind) ? (kind === 'sumo' ? 1.5 : 1.25) : 1, r = rng(spec.seed || 5), Ea = tab(T.ease), ease = (y) => Ea(clamp((y - y0) / H, 0, 1)) * wide * big, loose = T.ease[0][1] * wide > 0.012, PL = T.pleat, dp = (spec.deep ?? 1) * big, up = (t) => y0 + t * H;
  // where the leg is, d further out than its ease, at point j and height y
  const at = (j, y, d) => { const q = clamp(y, 0, 1.06) * 100, i = Math.floor(q), f = q - i, A = ringOf(kind, i, N)[j], B = ringOf(kind, Math.min(106, i + 1), N)[j], x0 = mix(A[0], B[0], f), s = Math.sin(j / N * TAU), e0 = ease(y), e = (e0 > 0 ? e0 * (1 - 0.4 * Math.max(0, -s)) : e0) + d; let x = x0 + mix(A[2], B[2], f) * e; const z = mix(A[1], B[1], f) + mix(A[3], B[3], f) * e; x = y > 0.86 ? (x0 < 0.002 ? 0 : Math.max(0.001, x)) : Math.max(0.004, x); return [x, z]; };
  const [pel, spi] = ['pelvis', 'spine'].map(bone);
  for (const leg of [0, 1]) {
    const k = leg ? -1 : 1, th0 = bone(leg ? 'thigh_r' : 'thigh_l'), th1 = bone(leg ? 'thigh_l' : 'thigh_r'), sh = bone(leg ? 'shin_r' : 'shin_l');
    const carry = (x, y) => { const p = sst(0.8, 0.985, y), sp = sst(0.97, 1.05, y) * 0.6, kn = 1 - sst(0.45, 0.558, y), own = mix(1, 0.5 + 0.5 * sst(0, 0.04, x), sst(0.78, 0.86, y)); return kn > 0 ? [sh, kn, th0, 1 - kn] : [pel, p * (1 - sp), spi, p * sp, th0, (1 - p) * own, th1, (1 - p) * (1 - own)]; };
    // the rows from the belt down: each a height, a depth and a shade at every angle. In a fold the rows lie along it: it wanders up and down, and is deep on one side of the leg and dies out on the other
    const rows = [], plain = (a, b, step) => { const n = Math.max(1, Math.ceil((a - b) / step)); for (let i = 0; i < n; i++) { const y = a + (b - a) * i / n; rows.push([() => y, () => 0, () => 0]); } };
    let y = Y1; for (const [a, b, lam, deep] of [...T.fold].sort((p, q) => q[1] - p[1])) {
      const z0 = up(a), z1 = Math.min(up(b), y - 0.01), n = Math.max(1, Math.round((z1 - z0) / (lam * big))), L = (z1 - z0) / n, A = deep * dp, M = [], W = []; for (let q = 0; q <= n; q++) { M.push(q * 2.6 + r() * 1.2 + leg * PI); const s0 = r() * TAU, s1 = r() * TAU, e = q === 0 || q === n ? 0 : 1; W.push((th) => e * (0.27 * Math.sin(th + s0) + 0.12 * Math.sin(2 * th + s1))); }
      plain(y, z1, 0.034);
      for (let q = 0; q < n; q++) for (const p of PHASE) { const s0 = (th) => clamp(0.18 + 0.95 * (0.5 + 0.5 * Math.cos(th - M[q])), 0, 1) * (q === 0 ? 0.6 : 1), s1 = (th) => clamp(0.18 + 0.95 * (0.5 + 0.5 * Math.cos(th - M[q + 1])), 0, 1), R = ridge(p); rows.push([(th) => z1 - L * (q + p + mix(W[q](th), W[q + 1](th), p)), (th) => A * R * mix(s0(th), s1(th), p), (th) => (p === 0 ? s0(th) : p < 0.2 ? 0.3 * s0(th) : p > 0.8 ? 0.3 * s1(th) : -R * mix(s0(th), s1(th), p)) * Math.min(1, 0.72 + A * 45)]); }
      y = z0;
    }
    plain(y, y0 + 0.004, PL ? 0.05 : 0.034);
    const pleat = (j, y) => { if (!PL) return [0, 0]; const t = j / N * PL[0], p = t - Math.floor(t + 1e-6), e = 1 - sst(0.35, 0.97, (y - y0) / H), R = ridge(p); return [PL[1] * big * e * R, p < 0.01 ? Math.min(1, e * (PL[1] > 0.01 ? 1.15 : 0.9)) : p < 0.3 || p > 0.7 ? 0.1 * e : -R * e]; };
    const lay = (yf, df, zf, flat) => { const row = []; for (let j = 0; j < N; j++) { const th = j / N * TAU, yy = yf(th), [pd, pz] = pleat(j, yy), [x, z] = at(j, Math.max(yy, y0 * (tucked ? 1 : 0)), df(th) + (flat ? 0 : pd)), w = carry(x, yy), hang = PL ? 0.3 * (1 - clamp((yy - y0) / H, 0, 1)) ** 1.5 : 0, i = C.v(k * x, yy, z, w, [hang, 1, 3], [!tucked && yy < y0 + 0.1 ? 1 - clamp((yy - y0) / 0.1, 0, 1) : 0, 0, zf(th) || pz]); if (x === 0) C.centre.push(i); row.push(i); } return row; };
    const R = rows.map((q) => lay(...q)), c = (v) => () => v;
    if (tucked) { const e = ease(y0); R.push(lay(c(y0 + 0.004), c(0), c(0))); if (loose) { R.push(lay(c(y0 - 0.013), c(-0.004), c(0.2))); R.push(lay(c(y0 - 0.012), c(-e - 0.004), c(1))); } R.push(lay(c(y0 - 0.02), c(-Math.max(0, e) - 0.006), c(1))); R.push(lay(c(y0 - 0.06), c(-Math.max(0, e) - 0.006), c(1))); }
    else { R.push(lay(c(y0), c(0), c(0))); R.push(lay(c(y0 + 0.001), c(-0.007), c(0.9), true)); R.push(lay(c(y0 + 0.05), c(-0.009), c(1), true)); }
    C.sheet(R, true, leg === 1);
  }
  // how far the trousers stand off the line of the leg, for what is worn over them (gear.js): [front, outside, back, inside]
  const girth = (y) => { const c = legX(kind, y), q = [0, N / 4, N / 2, N * 0.75].map((j) => at(j, clamp(y, y0, 1), 0)); return [q[0][1], q[1][0] - c, -q[2][1], c - q[3][0]]; };
  return { girth, y0, tucked };
}

// ── boots, shoes, sandals, wraps, plate ──
// a foot in slices: at each height how far a shoe reaches to the toe and to the heel, and half its width
const FOOT = tab([[0, 0.184, 0.074, 0.049], [0.02, 0.191, 0.079, 0.053], [0.034, 0.19, 0.081, 0.053], [0.046, 0.181, 0.081, 0.052], [0.058, 0.16, 0.08, 0.05], [0.07, 0.131, 0.078, 0.048], [0.084, 0.1, 0.074, 0.046], [0.1, 0.076, 0.068, 0.044], [0.12, 0.06, 0.061, 0.042], [0.15, 0.052, 0.058, 0.044]]);
const SIZE = { m: 1, f: 0.93, heavy: 1.12, plate: 1.12, sumo: 1.14 }, TURN = 28;
// how wide a foot is along its length, 0 the heel, 1 the toes
const PLAN = tab([[0, 0.86], [0.2, 0.86], [0.42, 0.83], [0.68, 1.05], [0.85, 1.02], [1, 0.95]]);
// presets: what a kind of footwear is made of. top: how high the shaft goes; sole: how thick; heel: how far the arch is off the ground;
// toe: round, point, square, split; cuff: band, vee, lip, pad, clamp, fold, fur, none; lace, cap (a toe cap), wrapped (bands of cloth), sandal (a cloth foot on a straw sole), lames (plate over the foot)
const SHOE = {
  boot: { top: 0.3, sole: 0.02, heel: 0.012, toe: 'round', cuff: 'band' }, tall: { top: 0.43, sole: 0.018, heel: 0.016, toe: 'round', cuff: 'band', slim: 1 }, work: { top: 0.25, sole: 0.032, heel: 0.01, toe: 'square', cuff: 'pad', lace: 'k', cap: 1, lug: 1 },
  high: { top: 0.18, sole: 0.026, heel: 0, toe: 'round', cuff: 'pad', lace: 'w', cap: 1, slab: 1 }, low: { top: 0.115, sole: 0.026, heel: 0, toe: 'round', cuff: 'pad', lace: 'w', slab: 1 }, cowboy: { top: 0.34, sole: 0.016, heel: 0.022, toe: 'point', cuff: 'vee' },
  tabi: { top: 0.27, sole: 0.012, heel: 0, toe: 'split', cuff: 'none' }, zori: { top: 0.15, sole: 0.02, heel: 0, toe: 'split', cuff: 'none', sandal: 1 }, flat: { top: 0.1, sole: 0.014, heel: 0, toe: 'round', cuff: 'none', slab: 1 }, plate: { top: 0.3, sole: 0.016, heel: 0.008, toe: 'point', cuff: 'none', lames: 1 },
  fur: { top: 0.32, sole: 0.02, heel: 0, toe: 'round', cuff: 'fur', wide: 0.008 }, rain: { top: 0.31, sole: 0.024, heel: 0.01, toe: 'round', cuff: 'lip', wide: 0.009 }, wrap: { top: 0.3, sole: 0.012, heel: 0, toe: 'split', cuff: 'none', wrapped: 1 }, heel: { top: 0.4, sole: 0.016, heel: 0.026, toe: 'point', cuff: 'band', slim: 1 },
  bare: { top: 0.08, sole: 0, bare: 1 }, space: { top: 0.32, sole: 0.04, heel: 0, toe: 'square', cuff: 'clamp', wide: 0.012, lug: 1 },
};
const footwear = (spec) => Object.assign({}, SHOE[spec.k] || SHOE.boot, spec);
export function boots(C, kind, bone, spec, ink) {
  const o = footwear(spec), Z = SIZE[kind] || 1, hue = (v, d) => ink(v === undefined ? d : v), pair = [hue(o.c, 't'), hue(o.c2 || o.c, 't')], sole = hue(o.s, 'k'), trim = hue(o.r, 'g'), big = stout(kind) ? 1.2 : 1;
  const top = o.top, wide = (o.wide || 0) - (o.slim ? 0.003 : 0), S0 = o.sole, seed = rng(o.seed || 9);
  const shaft = (y) => { const q = Math.max(0.12, y), [f, b, w, i] = LEG(q), F = field(kind, 0.095 + w, q, 0), c = legX(kind, y), k = (F[0] - c) / w; return [f * k + wide - 0.001, b * k + wide - 0.001, w * k + wide - 0.001, i * k + wide - 0.001, c - 0.095]; };
  // one point of the shoe's surface. a: from the front (0) by the outside to the back; y: its height, e: further out. Returns [x, y, z, the way out in x and in z, how far along the foot]
  const pt = (a, y, e = 0) => {
    const s = Math.sin(a), c = Math.cos(a), [f, b, w] = FOOT(Math.min(y, 0.15)), h = sst(0.1, 0.165, y), zc = (f - b) / 2 * Z, L = (f + b) / 2 * Z; let z = zc + L * pw(c, 0.82), x = w * Z * pw(s, 0.86); const t = clamp((z + b * Z) / (L * 2), 0, 1); x *= PLAN(t);
    if (o.toe === 'point' && t > 0.7) { x *= 1 - 0.62 * ((t - 0.7) / 0.3) ** 1.5; z += 0.026 * sst(0.72, 1, t) * (1 - sst(0.03, 0.09, y)); } else if (o.toe === 'square' && t > 0.8) x *= 1 + 0.14 * sst(0.8, 1, t); x -= 0.007 * Z * sst(0.5, 1, t);
    if (h > 0) { const [sf, sb, so, si, dx] = shaft(y); x = mix(x, s * (s > 0 ? so : si) + dx, h); z = mix(z, c * (c > 0 ? sf : sb), h); }
    const B2 = L * L * (1 - h) + w * w * 1.4 * h, gz = (z - zc * (1 - h)) / B2, gx = x / (w * w), nl = Math.hypot(gx, gz) || 1, nx = gx / nl, nz = gz / nl; return [x + nx * e, y, z + nz * e, nx, nz, t];
  };
  for (const leg of [0, 1]) {
    const main = pair[leg], dark = main.clone().multiplyScalar(0.3), k = leg ? -1 : 1, flip = leg === 1, ft = bone(leg ? 'foot_r' : 'foot_l'), sh = bone(leg ? 'shin_r' : 'shin_l'), w = (y) => { const q = 1 - sst(0.06, 0.15, y); return q > 0.999 ? [ft, 1] : q < 0.001 ? [sh, 1] : [ft, q, sh, 1 - q]; };
    const put = (p, col, shade = 0, wy = p[1]) => C.v(k * (0.095 + p[0]), p[1], p[2], w(wy), null, [0, 0, shade], col), lift = (t, y) => (y < 0.1 ? 0.007 * sst(0.8, 1, t) * (1 - y / 0.1) : 0);
    // a ring of points round the shoe: y, e and shade may change with the angle
    const at = (v, a) => (typeof v === 'function' ? v(a) : v), ring = (y, e, col, shade = 0, fn) => { const row = []; for (let j = 0; j < TURN; j++) { const a = j / TURN * TAU, p = pt(a, at(y, a), at(e, a)); p[1] += lift(p[5], p[1]); if (fn) fn(p, a); row.push(put(p, col, at(shade, a))); } return row; };
    // a strip laid round part of the shoe or all of it, between two heights
    const strip = (a0, a1, y0, y1, e, col, n, thick = 0.004) => { const full = a1 - a0 > 6.2, N = n || Math.max(3, Math.round((a1 - a0) / TAU * TURN)), R = [[], [], [], []]; for (let j = 0; j <= N - (full ? 1 : 0); j++) { const a = a0 + (a1 - a0) * j / N, u = clamp(at(y1, a), 0.004, 1), d = clamp(at(y0, a), 0.002, 1), E = at(e, a); R[0].push(put(pt(a, u, E - thick - 0.002), col)); R[1].push(put(pt(a, u, E), col)); R[2].push(put(pt(a, d, E), col)); R[3].push(put(pt(a, d, E - thick - 0.002), col, 0.7)); } C.sheet(R, full, flip); if (!full) for (const q of [0, R[0].length - 1]) { const A = R.map((r) => r[q]); if ((q === 0) !== flip) C.I.push(A[0], A[2], A[1], A[0], A[3], A[2]); else C.I.push(A[0], A[1], A[2], A[0], A[2], A[3]); } };
    // a small block standing on the surface: a buckle, a stud, a tread
    const block = (a, y, e, wd, ht, dp, col) => { const p = pt(a, y, e), tx = -p[4], tz = p[3], c8 = []; for (const [d, sx, sy] of [[-dp, -1, -1], [-dp, 1, -1], [-dp, 1, 1], [-dp, -1, 1], [dp, -1, -1], [dp, 1, -1], [dp, 1, 1], [dp, -1, 1]]) c8.push([p[0] + p[3] * d - tx * sx * wd, p[1] + sy * ht, p[2] + p[4] * d - tz * sx * wd]); for (const q of [[4, 5, 6, 7], [0, 3, 2, 1], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3]]) { const v = q.map((i) => put(c8[i], col, 0, p[1])); if (flip) C.I.push(v[0], v[2], v[1], v[0], v[3], v[2]); else C.I.push(v[0], v[1], v[2], v[0], v[2], v[3]); } };
    const buckle = (a, y, e, col, q = 1) => { block(a, y, e + 0.003, 0.013 * q, 0.012 * q, 0.003, col); block(a, y, e + 0.006, 0.007 * q, 0.0065 * q, 0.002, dark); };
    // over the foot from side to side, at a distance z along it: how high the instep is there, and a band laid over it
    const inst = (z) => { let lo = 0.02, hi = 0.15; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (FOOT(m)[0] * Z > z) lo = m; else hi = m; } return lo; };
    const arch = (z0, z1, e, col, y0 = S0, n = 9) => { const R = [[], [], [], []]; for (let j = 0; j <= n; j++) { const u = (j / n - 0.5) * 2, s = Math.sin(u * PI / 2), c = Math.cos(u * PI / 2); [[z1, e - 0.006], [z1, e], [z0, e], [z0, e - 0.006]].forEach(([z, q], r) => { const h = inst(Math.min(z, 0.186 * Z)), t = clamp((z + 0.08 * Z) / (0.27 * Z), 0, 1), ww = 0.0525 * Z * PLAN(t) * (t > 0.86 ? 1 - 0.55 * ((t - 0.86) / 0.14) ** 2 : 1) * (o.toe === 'point' && t > 0.7 ? 1 - 0.55 * ((t - 0.7) / 0.3) ** 1.5 : 1), y = y0 + (h + 0.008 - y0) * Math.pow(c, 0.62); R[r].push(put([s * (ww + q) - 0.007 * Z * sst(0.5, 1, t), y + q * c, z], col, r === 0 || r === 3 ? 0.7 : 0, 0)); }); } C.sheet(R, false, !flip); };

    if (o.bare) { // toes on a bare foot
      for (let i = 0; i < 5; i++) { const q = i / 4, r = mix(0.0135, 0.0085, Math.min(1, q * 1.6)) * Z, cx = mix(-0.033, 0.036, q) * Z, cz = (0.168 - 0.034 * q * q - (i === 0 ? 0.002 : 0)) * Z, R = []; for (let a = 0; a <= 4; a++) { const row = [], al = a / 4 * PI; for (let j = 0; j < 7; j++) { const be = j / 7 * TAU; row.push(put([cx + Math.sin(al) * Math.sin(be) * r, 0.013 + Math.sin(al) * Math.cos(be) * r * 0.95, cz + Math.cos(al) * r * 1.7], main, 0, 0)); } R.push(row); } C.sheet(R, true, !flip); }
      continue;
    }
    // the sole: it stands a little further out than the shoe. The heel is what is left when the arch is cut away under it
    if (S0 > 0) {
      const out = o.lug ? 0.008 : o.sandal ? 0.007 : 0.005, under = (p) => { const t = p[5]; p[1] += (o.heel || 0) * sst(0.3, 0.36, t) * (1 - sst(0.5, 0.66, t)); }, R = [ring(S0 + 0.001, -0.004, sole, 0.8), ring(S0, out, sole), ring(0.004, out, sole, 0, under), ring(0.0005, out - 0.006, sole, 0.4, under)]; C.sheet(R, true, flip); C.cap(R[3], put([0, (o.heel || 0) * 0.6, 0.05], sole, 0.4, 0), !flip);
      if (o.slab) strip(0, TAU, S0 * 0.35, S0 * 0.62, out + 0.0012, trim, TURN, 0.001);
      if (o.lug) for (let i = 0; i < 12; i++) block(i / 12 * TAU + 0.12, 0.008, out + 0.001, 0.009, 0.007, 0.004, sole);
    }
    // the upper: the rows from the top of the shaft down over the foot, with soft folds at the ankle or bands of cloth. [height, further out, shade]
    const sockC = o.sandal ? hue(o.sock, 'w') : main, rows = [], s = [seed() * 6, seed() * 6, seed() * 6], c = (v) => () => v, vee = (a) => 0.03 * Math.cos(a * 2) - 0.012; let y = top;
    if (o.wrapped) { const n = Math.max(2, Math.round((top - 0.085) / 0.034)), L = (top - 0.085) / n, W = []; for (let q = 0; q <= n; q++) { const m = q * 2.1 + s[0], h = q === 0 || q === n ? 0 : 0.009; W.push((a) => h * Math.cos(a - m)); } for (let q = 0; q < n; q++) for (const [p, e, z] of [[0, 0.0015, q ? 1 : 0], [0.14, 0.0034, 0.25], [0.9, 0.0075, -0.4], [0.97, 0.007, 0]]) rows.push([(a) => top - L * (q + p) + mix(W[q](a), W[q + 1](a), p), c(e), c(z)]); y = 0.085; }
    else { if (o.cuff === 'vee') { rows.push([(a) => top + vee(a), c(0), c(0)], [(a) => top - 0.05 + vee(a) * 0.4, c(0), c(0)]); y = top - 0.08; } while (y > 0.205) { rows.push([c(y), c(0), c(0)]); y -= 0.03; } if (y > 0.09) { const y2 = y, lo = 0.086, n = Math.max(1, Math.round((y - lo) / 0.03)), L = (y - lo) / n, A = o.lames || o.sandal || o.stiff ? 0 : 0.0036 * big; for (let q = 0; q < n; q++) for (const p of [0, 0.2, 0.55, 0.82]) { const m = (a) => 0.35 + 0.65 * Math.abs(Math.cos(a / 2 + s[q % 3])); rows.push([(a) => y2 - L * (q + p) + (q ? 0.006 * Math.cos(a - s[1] - q * 2) * (1 - p) : 0), (a) => A * ridge(p) * m(a), (a) => (A && q && p === 0 ? 0.92 * m(a) : A && p === 0.2 ? 0.2 : 0)]); } const y1 = lo; for (const v of [y1]) rows.push([c(v), c(0), c(0)]); y = y1; } }
    y = Math.min(y, 0.085) - 0.012; while (y > S0 + 0.006) { rows.push([c(y), c(0), c(0)]); y -= 0.012; } rows.push([c(S0 + 0.001), c(0), c(0)]);
    const split = o.toe === 'split' ? (p) => { if (p[1] < 0.06) { const g = Math.exp(-(((p[0] + 0.02 * Z) / 0.006) ** 2)) * sst(0.8, 0.97, p[5]); p[2] -= 0.02 * Z * g; } } : null, R = rows.map(([a, b, z]) => ring(a, b, sockC, z, split)); C.sheet(R, true, flip);
    { const hi = o.cuff === 'vee' ? (a) => top + vee(a) : top, I = [ring(hi, 0, dark, 1), ring(hi, -0.006, dark, 1), ring(Math.max(0.05, top - 0.05), -0.009, dark, 1)]; C.sheet(I, true, !flip); }
    // the edge of the shaft
    if (o.cuff === 'band') strip(0, TAU, top - 0.02 * big, top + 0.003, 0.004, trim); if (o.cuff === 'vee') strip(0, TAU, (a) => top + vee(a) - 0.016, (a) => top + vee(a) + 0.003, 0.004, trim);
    if (o.cuff === 'lip') strip(0, TAU, top - 0.008, top + 0.004, 0.006, trim);
    if (o.cuff === 'pad') { strip(0, TAU, top - 0.024, top + 0.004, 0.006, main); strip(0, TAU, top - 0.028, top - 0.024, 0.003, dark); }
    if (o.cuff === 'clamp') { strip(0, TAU, top - 0.03, top + 0.006, 0.011, trim); strip(0, TAU, 0.14, 0.165, 0.009, trim); for (const a of [0.9, -0.9, PI]) block(a, top - 0.012, 0.013, 0.012, 0.02, 0.005, sole); }
    if (o.cuff === 'fold') { const d = o.fold || 0.055, B = []; for (const [yy, e, z] of [[top, -0.004, 0], [top + 0.004, 0.003, 0], [top, 0.011, 0], [top - d * 0.5, 0.016, 0], [top - d, 0.021, 0], [top - d, 0.006, 1]]) B.push(ring((a) => yy - (yy < top - 0.01 ? 0.012 * Math.cos(a) * (top - yy) / d : 0), e * big, trim, z)); C.sheet(B, true, flip); }
    if (o.cuff === 'fur') { const fur = hue(o.fur, 'w'), B = []; for (const [yy, e, z] of [[top + 0.012, -0.006, 0], [top + 0.02, 0.006, 0], [top + 0.006, 0.02, 0], [top - 0.02, 0.024, 0], [top - 0.046, 0.017, 0.1], [top - 0.034, 0.002, 1]]) B.push(ring(yy, e * big, fur, z, (p, a) => { const j = Math.round(a / TAU * TURN), q = Math.sin(j * 12.9898 + yy * 517 + leg) * 0.5; p[0] += p[3] * 0.006 * q; p[2] += p[4] * 0.006 * q; p[1] += yy < top - 0.03 ? (j % 2 ? -0.014 : 0.007) + 0.006 * q : 0.004 * q; })); C.sheet(B, true, flip); }
    // what is sewn, laced or strapped on
    if (o.cap) arch(0.128 * Z, 0.19 * Z, 0.0045, hue(o.cap === 1 ? o.r : o.cap, 'g'));
    if (o.wrapped) for (let i = 0; i < 4; i++) arch((0.05 + i * 0.026) * Z, (0.05 + i * 0.026 + 0.022) * Z, 0.004 + (i % 2) * 0.0015, main);
    if (o.lace) { const lc = hue(o.lace, 'w'), n = Math.max(2, Math.round((top - 0.085) / 0.022)); for (let i = 0; i < n; i++) { const v = 0.086 + (i + 0.4) * (top - 0.03 - 0.086) / n, q = (a) => 0.007 * (i % 2 ? 1 : -1) * Math.sin(a * 2.4); strip(-0.62, 0.62, (a) => v - 0.003 + q(a), (a) => v + 0.003 + q(a), 0.0055, lc, 5, 0.003); } for (const z of [0.1, 0.075]) arch(z * Z, (z + 0.007) * Z, 0.004, lc, inst(z * Z) - 0.016, 5); }
    for (const [v, col, q = 1] of o.straps || []) { const cc = hue(col, 'b'); if (v < 0.09) arch((0.125 - v) * Z, (0.125 - v + 0.02 * q) * Z, 0.005, cc); else strip(0, TAU, v - 0.0095 * q, v + 0.0095 * q, 0.0055, cc); if (o.buckle) { if (v >= 0.09) buckle(1.0, v, 0.006, hue(o.buckle, 'g'), q); else block(1.35, 0.045, 0.012, 0.009, 0.01, 0.004, hue(o.buckle, 'g')); } }
    if (o.cross) { const cc = hue(o.cross, 'b'); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const v = 0.14 + i * (top - 0.19) / 3, h = (top - 0.19) / 3; strip(-1.5, 1.5, (a) => v + h * (0.5 + d * a / 3) - 0.005, (a) => v + h * (0.5 + d * a / 3) + 0.005, 0.0065, cc, 8, 0.003); } }
    if (o.sandal) { const cc = hue(o.r, 'r'); for (const d of [-1, 1]) { const R2 = [[], []]; for (let i = 0; i <= 6; i++) { const t = i / 6, z = mix(0.142, 0.035, t) * Z, x = (-0.018 + d * mix(0, 0.05, Math.pow(t, 0.8))) * Z, v = mix(inst(0.14 * Z) + 0.012, S0 + 0.012, t ** 1.6); R2[0].push(put([x - d * 0.007, v + 0.006, z + 0.004], cc, 0, 0)); R2[1].push(put([x + d * 0.007, v + 0.003, z - 0.004], cc, 0, 0)); } C.sheet(R2, false, d > 0 !== flip); } }
    if (o.lames) { const n = 4; for (let i = 0; i < n; i++) { const z0 = mix(0.045, 0.135, i / n) * Z; arch(z0, z0 + 0.03 * Z, 0.012 - i * 0.0018, i % 2 ? trim : main, S0 + 0.002, 9); } arch(0.135 * Z, 0.186 * Z, 0.004, main, S0 + 0.002, 9); strip(0, TAU, 0.125, 0.155, 0.007, main); strip(0, TAU, 0.158, 0.172, 0.0095, trim); block(PI / 2, 0.14, 0.01, 0.014, 0.014, 0.005, trim); block(-PI / 2, 0.14, 0.01, 0.014, 0.014, 0.005, trim); }
    if (o.claw) { const cc = hue(o.claw, 'w'); for (const [x, z] of [[-0.03, 0.17], [-0.002, 0.182], [0.026, 0.168]]) { const tip = put([x * Z * 1.1, 0.004, (z + 0.055) * Z], cc, 0, 0), row = []; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; row.push(put([(x + Math.cos(a) * 0.0105) * Z, 0.026 + Math.sin(a) * 0.012, (z - 0.01) * Z], cc, 0, 0)); } C.cap(row, tip, flip); } }
    if (o.spur) { const cc = hue(o.spur, 's'); strip(PI - 1.3, PI + 1.3, 0.05, 0.06, 0.007, cc, 9, 0.003); const row = [], m1 = put([0, 0.056, -0.125 * Z], cc, 0, 0); for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, q = j % 2 ? 0.024 : 0.012; row.push(put([0.002, 0.056 + Math.sin(a) * q, -0.125 * Z + Math.cos(a) * q], cc, 0, 0)); } C.cap(row, m1, flip); }
    if (o.bow) { const cc = hue(o.bow, 'w'); for (const d of [-1, 1]) block(d * 0.45, 0.115, 0.012, 0.014, 0.011, 0.004, cc); block(0, 0.115, 0.012, 0.006, 0.007, 0.006, trim); }
    if (o.spike) { const cc = hue(o.spike, 'x'); for (const [a, v] of [[0, top - 0.06], [1.2, top - 0.05], [-1.2, top - 0.05], [PI, 0.2]]) { const p = pt(a, v, 0.004), row = [], tip = put([p[0] + p[3] * 0.06, v + 0.035, p[2] + p[4] * 0.06], cc, 0, v); for (let j = 0; j < 5; j++) { const b = j / 5 * TAU; row.push(put([p[0] - p[4] * Math.cos(b) * 0.014, v + Math.sin(b) * 0.018, p[2] + p[3] * Math.cos(b) * 0.014], cc, 0, v)); } C.cap(row, tip, !flip); } }
  }
  const girth = (y) => { const c = legX(kind, y) - 0.095, q = [0, 1, 2, 3].map((i) => pt(i * PI / 2, clamp(y, 0.1, top), 0.004)); return [q[0][2], q[1][0] - c, -q[2][2], c - q[3][0]]; };
  return { top: o.bare ? 0 : top, open: !!o.bare, girth };
}

// ── long cloth: coat tails, skirts, robes, cloaks ──
// how far a dressed body stands off its middle: [height, to the side, front, back]
const HIPS = tab([[0.8, 0.186, 0.112, 0.128], [0.86, 0.186, 0.112, 0.13], [0.9, 0.182, 0.112, 0.128], [0.95, 0.172, 0.112, 0.122], [1.0, 0.159, 0.108, 0.109], [1.05, 0.148, 0.102, 0.097], [1.1, 0.141, 0.099, 0.09]]);
// the same for a cloak, from the neck over the shoulders and the arms that hang under it
const CAPE = tab([[0.3, 0.3, 0.175, 0.195], [0.95, 0.292, 0.168, 0.185], [1.15, 0.284, 0.158, 0.174], [1.3, 0.274, 0.146, 0.162], [1.37, 0.258, 0.132, 0.15], [1.41, 0.23, 0.12, 0.137], [1.44, 0.182, 0.108, 0.124], [1.465, 0.13, 0.095, 0.108], [1.485, 0.098, 0.083, 0.094], [1.505, 0.084, 0.074, 0.084]]);
const SKIRT = { skirt: true, wide: 0 }, SKIRTH = { skirt: true, wide: 0.17 }, ACROSS = [0, 0.13, 0.32, 0.5, 0.68, 0.87], white = new THREE.Color(1, 1, 1);
// o: { y: where it hangs from, hem: how low it goes in front, back: and behind, out: [side, front, back] how far it stands off at the hem, curve: how it gets there
// (1 a straight cone, more: close to the hips and wide at the hem), open: [at the belt, at the hem] half the opening in front, in degrees (none: a closed skirt;
// a negative number: one side is lapped over the other), turn: the opening is that far round to the hero's left, pleats, deep: how deep they are at the hem,
// gather: how much of that at the belt already, edge: even, torn, points; tear: how deep; loose: how much it swings; from: 'neck' a cloak, 'back' a cape; col: dyed, not painted; seed }
export function drape(C, kind, bone, o, col) {
  const r = rng(o.seed || 11), neck = !!o.from, big = stout(kind), y0 = o.y ?? (neck ? 1.505 : 1.03), hem = o.hem, back = o.back ?? hem, out = o.out || [0.1, 0.07, 0.12], curve = o.curve ?? 1.15, open = o.open || null, n = o.pleats ?? 14, deep = (o.deep ?? 0.02) * (big ? 1.1 : 1), gather = o.gather ?? 0.15, turn = (o.turn || 0) * RAD;
  const lap = open && open[0] < 0, ring = !open, M = o.rows || Math.max(7, Math.min(20, Math.round((y0 - Math.min(hem, back)) / 0.058))), gap = (v) => (open ? mix(open[0], open[1], Math.pow(v, 1.15)) * RAD : 0);
  // the valleys: where along the sheet, how far down each begins, how deep it is, how it leans. An open sheet has its two free edges in place of the first and the last
  const V = []; for (let k = 0; k <= n; k++) V.push({ u: ring || (k > 0 && k < n) ? (k + (r() - 0.5) * (o.even ? 0.12 : 0.5)) / n : k / n, v0: o.even ? 0 : r() ** 1.5 * 0.42, k: 0.66 + r() * 0.44, d: ring || (k > 0 && k < n) ? (r() - 0.5) * (o.even ? 0.04 : 0.24) / n : 0, edge: !ring && (k === 0 || k === n) }); if (ring) V[n] = Object.assign({}, V[0], { u: V[0].u + 1 });
  const depth = (v) => deep * (gather + (1 - gather) * Math.pow(v, 1.25)), str = (q, v) => (q.edge ? 0.35 : q.k) * (gather + (1 - gather) * sst(q.v0, Math.min(1, q.v0 + 0.55), v));
  const cols = []; for (let k = 0; k < n; k++) for (const p of ACROSS) cols.push([k, p]); if (!ring) cols.push([n - 1, 1]); const NC = cols.length;
  const uOf = (c, v) => { const [k, p] = cols[c], a = V[k], b = V[k + 1]; return mix(a.u + a.d * v, b.u + b.d * v, p); };
  // the hem: how far short of its full length each column is
  const tear = o.tear ?? 0.08, teeth = cols.map(([k, p], c) => { const x = r(); if (o.edge === 'torn') return tear * (c % 2 ? 0.45 + 0.55 * x : 0.25 * x); if (o.edge === 'points') return tear * (0.55 + 0.6 * Math.abs(Math.sin(k * 2.7 + 1))) * Math.pow(1 - Math.sin(PI * p), 0.85); return 0; });
  const hemAt = (c, a, z) => mix(hem, back, 0.5 - 0.5 * Math.cos(a)) + teeth[c] - (o.edge ? 0 : 0.007 * z), H = neck ? CAPE : HIPS, low = neck ? 1.34 : y0, fat = big ? 1.14 : kind === 'f' ? 0.95 : 1;
  const rows = []; if (neck) for (const y of [1.505, 1.488, 1.468, 1.445, 1.418, 1.385, 1.34]) if (y <= y0 + 0.001) rows.push(y); for (let j = neck ? 1 : 0; j <= M; j++) rows.push(['v', j / M]);
  // one point of the sheet: [x, y, z, how far down between the belt (or the shoulder) and the hem, angle, wave, strength, the way out in x and in z]
  const spot = (c, q) => {
    const sh = typeof q === 'number', v = sh ? 0 : q[1], g = gap(v), u = uOf(c, v), a0 = ring ? u * TAU : lap ? g + u * (TAU - 2 * g) : g + u * (TAU - 2 * g), a = a0 + turn, [k, p] = cols[c], st = mix(str(V[k], v), str(V[k + 1], v), p), w = ridge(p) * st, y = sh ? q : mix(low, hemAt(c, a, w), v), [hs, hf, hb] = H(neck ? y : Math.max(0.8, y)), s = Math.sin(a), cs = Math.cos(a), x = hs * pw(s, 0.94), z = (cs > 0 ? hf : hb) * pw(cs, 0.94);
    const P = neck ? [x * fat, y, z * (big ? 1.2 : 1)] : field(kind, x, Math.max(0.8, y), z, 0, big ? SKIRTH : SKIRT); let nx = P[0] / (hs * hs), nz = P[2] / ((cs > 0 ? hf : hb) ** 2); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const far = Math.pow(v, curve), e = far * (s * s * out[0] + cs * cs * (cs > 0 ? out[1] : out[2])) * (big ? 1.1 : 1) + (sh ? 0 : depth(v) * w) + (lap ? (u < 0.5 ? 0.009 : -0.002) * Math.min(1, v * 8 + 0.3) * sst(0.36, 0.5, Math.abs(u - 0.5)) : 0) + (o.lift || 0); return [P[0] + nx * e, y, P[2] + nz * e, v, a, w, st, nx, nz, g, u];
  };
  const [pel, spi, che, nec, ul, ur, tl, tr] = ['pelvis', 'spine', 'chest', 'neck', 'upperarm_l', 'upperarm_r', 'thigh_l', 'thigh_r'].map(bone);
  const carry = (x, y, z) => {
    if (o.from === 'back') { const sp = 1 - sst(1.0, 1.3, y), pe = 1 - sst(0.7, 0.98, y); return [che, 1 - sp, spi, sp * (1 - pe), pel, sp * pe]; }
    if (neck) { const nk = sst(1.465, 1.51, y) * 0.5, sp = 1 - sst(1.12, 1.32, y), pe = 1 - sst(0.9, 1.1, y), arm = 0.56 * sst(0.13, 0.225, Math.abs(x)) * sst(1.02, 1.22, y) * (1 - sst(1.44, 1.49, y)), body = 1 - arm - nk; return [x > 0 ? ul : ur, arm, nec, nk, che, body * (1 - sp), pe > 0.5 ? pel : spi, body * sp]; }
    const sp = sst(0.985, 1.06, y), hang = sst(0.93, 0.62, y) * mix(0.42, 0.24, clamp(0.5 - z / 0.24, 0, 1)), left = sst(-0.07, 0.07, x); return [pel, (1 - hang) * (1 - sp), spi, sp, tl, hang * left, tr, hang * (1 - left)];
  };
  const lo = o.loose ?? (neck ? 0.95 : 0.6), tall = low - Math.min(hem, back), spring = o.from === 'back' ? 0 : neck ? 0.25 : 1, parts = !neck && open && open[0] > 0 && open[1] >= 13 ? 0.85 : 1, put = (x, y, z, v, near, shade) => C.v(x, y, z, carry(x, y, z), [v > 0 ? Math.min(1, lo * Math.pow(v, 1.2) * Math.min(1, tall / 0.6)) : 0, spring, parts], [near, 0, shade], col || white);
  const row = (q, dn = 0, dy = 0, dark = null) => {
    const A = []; for (let c = 0; c < NC; c++) { const [x, y, z, v, a, w, st, nx, nz, g, u] = spot(c, q), p = cols[c][1], dh = typeof q === 'number' ? 1 : (1 - v) * (low - y) / Math.max(0.02, v || 1), rad = Math.hypot(x, z), side = ring ? 1 : Math.min(u, 1 - u) * (TAU - 2 * g) * rad, near = 1 - clamp(Math.min(dh, side) / 0.1, 0, 1), fold = p === 0 || p === 1 ? (V[cols[c][0] + (p ? 1 : 0)].edge ? 0 : Math.min(1, st * 1.35)) : p < 0.2 || p > 0.8 ? 0.3 * st : -w;
      if (!ring && c === 0) A.push(put(x - nx * 0.007 + nz * 0.005, y, z - nz * 0.007 - nx * 0.005, v, 1, 0.9)); A.push(put(x + nx * dn, y + dy, z + nz * dn, v, near, dark ?? fold * (deep > 0.006 ? 1 : 0.7))); if (!ring && c === NC - 1) A.push(put(x - nx * 0.007 - nz * 0.005, y, z - nz * 0.007 + nx * 0.005, v, 1, 0.9)); }
    return A;
  };
  const R = rows.map((q) => row(q)); R.push(row(rows[rows.length - 1], -0.008, 0.002, 0.9)); C.sheet(R, ring, false);
  // how deep it stands off the middle, for the crest on the back: half the depth at a height, in front (1) or behind (-1)
  const mid = Math.round(NC / 2), depthAt = (y, side) => { const v = clamp((low - y) / (low - (side > 0 ? hem : back)), 0, 1); return Math.abs(spot(side > 0 ? 1 : mid, ['v', v])[2]); };
  // the outermost point near an angle at a height: [x, z, how far out]; nothing where the sheet does not reach
  const lines = new Map(), spotAt = (a, y) => { const h = mix(hem, back, 0.5 - 0.5 * Math.cos(a)); if (y > y0 || y < h - 0.01) return null; const v = clamp((low - y) / (low - h), 0, 1), k = Math.round(v * 30); if (!lines.has(k)) lines.set(k, cols.map((_, c) => { const p = spot(c, ['v', k / 30]); return [p[0], p[2], Math.hypot(p[0], p[2]), p[4]]; })); let m = null; for (const p of lines.get(k)) { const d = Math.abs(p[3] - a) % TAU; if (Math.min(d, TAU - d) < 0.2 && (!m || p[2] > m[2])) m = p; } return m; };
  return { depthAt, spotAt, y0, hem: (hem + back) / 2 };
}
// ── a cowl ── a wide scarf of the cloak's own cloth that lies in rolls round the neck and over the shoulders. o: { wide: how far over the shoulders, 1; dip: how low it hangs in front, rolls, point: it ends in a point on the chest, torn, low: how much lower all of it lies }
const WOUND = tab([[0, 1.498, 0.066, 0.062, 0.066], [0.14, 1.528, 0.086, 0.086, 0.088], [0.34, 1.52, 0.114, 0.112, 0.112], [0.62, 1.482, 0.137, 0.13, 0.128], [0.85, 1.446, 0.142, 0.132, 0.134], [1, 1.424, 0.128, 0.116, 0.122]]);
const PATH = tab([[0, 1.5, 0.07, 0.066, 0.07], [0.12, 1.532, 0.082, 0.084, 0.084], [0.26, 1.528, 0.108, 0.11, 0.108], [0.45, 1.485, 0.15, 0.135, 0.132], [0.7, 1.438, 0.205, 0.15, 0.156], [1, 1.392, 0.252, 0.158, 0.172]]);
export function cowl(C, kind, bone, o, col) {
  const r = rng(o.seed || 5), q0 = o.wide ?? 1, dip = o.dip ?? 0.07, s = [r() * 6, r() * 6, r() * 6, r() * 6], N = 44, rolls = o.rolls || 4, fat = stout(kind) ? 1.14 : kind === 'f' ? 0.94 : 1, [che, nec, ul, ur] = ['chest', 'neck', 'upperarm_l', 'upperarm_r'].map(bone), R = [];
  const line = []; for (let q = 0; q < rolls; q++) for (const p of [0, 0.15, 0.4, 0.68, 0.88]) line.push([q, p]); line.push([rolls, 0], [rolls, 0.001]);
  for (const [q, p] of line) { const row = [], last = q === rolls; for (let i = 0; i < N; i++) { const a = i / N * TAU, sn = Math.sin(a), cs = Math.cos(a), fr = Math.max(0, cs) ** 1.6, W = (k) => (k === 0 || k === rolls ? 0 : 0.2 * Math.sin(a + s[k % 4]) + 0.13 * Math.sin(2 * a + s[(k + 1) % 4]) + 0.12 * fr), v = clamp((q + p + mix(W(q), W(q + 1), p)) / rolls, 0, 1), [y, sd, f, b] = (o.wound ? WOUND : PATH)(v), w = mix(1, q0, v), m = (k) => (k === 0 || k === rolls ? 0.25 : 0.45 + 0.55 * Math.abs(Math.cos(a / 2 + s[k % 4]))), st = mix(m(q), m(q + 1), p), e = last ? -0.002 : (o.deep || 0.0135) * ridge(p) * st, x = sd * w * mix(1, o.side ?? 1, sst(0.1, 0.6, v) * sn ** 4) * pw(sn, 0.95) * fat, z = (cs > 0 ? f : b) * w * pw(cs, 0.95) * fat, l = Math.hypot(x, z) || 1;
      const yy = y - (o.low || 0) - fr * dip * v ** 0.9 - (o.point ? 0.12 * Math.max(0, cs) ** 9 * v ** 1.5 : 0) - 0.012 * Math.max(0, -cs) * v + (o.torn ? 0.022 * v ** 6 * (i % 2) * (0.5 + 0.5 * Math.sin(i * 2.4 + s[2])) : 0) + (last && p > 0 ? 0.003 : 0), k = sst(1.45, 1.52, yy) * 0.55, arm = 0.4 * sst(0.16, 0.24, Math.abs(x)) * sst(0.5, 0.9, v), inn = last && p > 0 ? -0.01 : 0; row.push(C.v(x + x / l * (e * 0.7 + inn), yy + e * 0.75, z + z / l * (e * 0.8 + inn) + 0.004, [che, 1 - k - arm, nec, k, x > 0 ? ul : ur, arm], [0.05 * v, 0, 1], [clamp(1 - (1 - v) * 2.4, 0, 1), 0, last ? (p > 0 ? 1 : 0) : p === 0 ? (q ? st * 1.15 : 0) : p < 0.2 || p > 0.8 ? 0.3 * st : -ridge(p) * st], col || white)); } R.push(row); }
  C.sheet(R, true, false);
}
// ── a collar ── round the root of the neck. o: { h: how tall; open: half the gap in front, in degrees; out: how far it leans out; fold: turned down over the top like a shirt's; point: how long its tips are }
export function collar(C, kind, bone, o, col) {
  const [che, nec] = ['chest', 'neck'].map(bone), N = 30, h = o.h ?? 0.05, g = (o.open ?? 20) * RAD, out = o.out ?? 0.012, tip = o.point ?? 0.012, R = [];
  // k: how far up it, r: further out than its root, low: lower than its root, near: how near its free edge
  const row = (k, r, low, near, share) => { const Q = []; for (let i = 0; i <= N; i++) { const a = g + i / N * (TAU - 2 * g), sn = Math.sin(a), cs = Math.cos(a), f = 0.5 + 0.5 * cs, end = Math.max(0, 1 - Math.min(i, N - i) / 5) ** 1.4, y0 = 1.474 - 0.03 * sst(0.4, 1, f), e = r + (o.fold && low ? 0.022 * end + 0.012 * sst(0.5, 1, f) : k * end * 0.006), x = sn * (0.077 + e), z = cs * (0.078 + e) - 0.006, y = y0 + (o.fold ? k * h * (1 - 0.25 * end) - low * (1 + tip / 0.02 * end) : k * h * (1 - 0.3 * end) + k * tip * end), P = field(kind, x, y, z, 0); Q.push(C.v(P[0], P[1], P[2], [che, 1 - share, nec, share], [0, 0, 1], [near, 0, 0], col || white)); } R.push(Q); };
  if (o.fold) { row(0, -0.006, 0.004, 0.6, 0.3); row(1, -0.004, 0, 0.7, 0.5); row(1, 0.004, 0, 0.7, 0.5); row(0.45, 0.013, 0, 0.85, 0.4); row(0, 0.019, 0.014, 1, 0.2); }
  else { row(0, -0.005, 0.018, 1 - h / 0.1, 0.35); row(1, out - 0.004, 0, 1, 0.55); row(1, out, 0, 1, 0.55); row(0.5, out * 0.4, 0, 1 - h / 0.2, 0.45); row(0, 0, 0.02, 1 - h / 0.1, 0.3); }
  C.sheet(R, false, false);
}
// ── a mantle ── tiers of feathers or tufts of fur over the shoulders, each tier lying on the next. o: { tiers; n: how many in a tier; from, step, len: where along MANT the first begins, how far apart
// they are and how long one is; lift: how far the tips stand out; fur: 1 small forked tufts, 2 down of all lengths; spots; fat: how much wider, over thick clothes; open: half the gap in front, in degrees; dip: how much lower in front; c, c2: the colours of the top tier and the last }
const MANT = tab([[0, 1.5, 0.076, 0.072, 0.074], [0.15, 1.497, 0.104, 0.1, 0.1], [0.35, 1.474, 0.158, 0.136, 0.136], [0.6, 1.434, 0.214, 0.154, 0.16], [0.85, 1.372, 0.254, 0.168, 0.178], [1.1, 1.3, 0.276, 0.178, 0.192], [1.4, 1.2, 0.288, 0.186, 0.204]]);
// the same over the back of a hood that is an animal's skin (head: 1)
const PELT = tab([[0, 1.822, 0.02, 0.02, 0.02], [0.14, 1.806, 0.056, 0.05, 0.1], [0.3, 1.772, 0.086, 0.08, 0.152], [0.46, 1.72, 0.121, 0.1, 0.174], [0.66, 1.64, 0.132, 0.09, 0.168], [0.86, 1.55, 0.124, 0.09, 0.154], [1.0, 1.48, 0.13, 0.1, 0.147], [1.25, 1.41, 0.2, 0.12, 0.16]]);
// ── fur ── slim tufts, each a strip that runs out into a point and bends a little to one side, in tiers over a smooth layer of the same shape. o: as for a mantle; n: tufts in a tier
function furs(C, kind, bone, o, col, col2) {
  const rnd = rng(o.seed || 9), T = o.tiers || 4, n = o.n || 40, OVER = o.head ? PELT : MANT, fat = (stout(kind) ? 1.16 : kind === 'f' ? 0.94 : 1) * (o.fat || 1), [hea, che, nec, ul, ur] = ['head', 'chest', 'neck', 'upperarm_l', 'upperarm_r'].map(bone), g = (o.open || 0) * RAD, span = TAU - 2 * g, step = o.step ?? 0.14, len = o.len ?? 0.34, from = o.from || 0, at = [0, 0.28, 0.56, 0.8, 1], wide = [0.86, 1, 0.76, 0.42, 0.04];
  // which way the form faces there, tilted a little up: every tuft is lit by that and not by itself
  const way = (v, sn, cs) => { const [y0, s0, f0, b0] = OVER(v - 0.06), [y1, s1, f1, b1] = OVER(v + 0.06), d0 = cs > 0 ? f0 : b0, d1 = cs > 0 ? f1 : b1, dr = Math.hypot(s1 * sn, d1 * cs) - Math.hypot(s0 * sn, d0 * cs), dy = y1 - y0, hx = sn / s1, hz = cs / d1, h = Math.hypot(hx, hz) || 1, l = Math.hypot(dr, dy) || 1, N = [hx / h * -dy / l, dr / l + 0.42, hz / h * -dy / l], m = Math.hypot(...N); return N.map((e) => e / m); };
  const put = (a, v, e, loose, cut, c) => { const sn = Math.sin(a), cs = Math.cos(a), [y, sd, f, b] = OVER(v), end = g ? sst(0.5, 0, Math.min(a - g, TAU - g - a)) : 0, x = sd * pw(sn, 0.95) * fat, z = (cs > 0 ? f : b) * pw(cs, 0.95) * fat, l = Math.hypot(x, z) || 1, yy = y - (o.dip || 0) * Math.max(0, cs) ** 2 * v + e * 0.6 - end * 0.03 * v, k = sst(1.46, 1.52, yy) * 0.5, arm = 0.5 * sst(0.17, 0.26, Math.abs(x)); const i = C.v(x + x / l * e, yy, z + z / l * e + (o.head ? -0.004 : 0.002), o.head ? [hea, 1] : [che, 1 - k - arm, nec, k, x > 0 ? ul : ur, arm], [loose, o.head ? 2 : 0, 1], cut, c); C.lit.push([i, ...way(v, sn, cs)]); return i; };
  const N = Math.max(24, Math.round(n * 0.8)), low = from + (T - 1) * step + len * 0.4, R = []; for (let j = 0; j <= 6; j++) { const row = []; for (let i = 0; i < N + (g ? 1 : 0); i++) row.push(put(g + i / N * span, mix(from, low, j / 6), 0.003, 0, [-0.62, 0, 1], (col2 || col))); R.push(row); } C.sheet(R, !g, false);
  for (let t = T - 1; t >= 0; t--) for (let i = 0; i < n; i++) {
    const c = col.clone().lerp(col2 || col, T > 1 ? t / (T - 1) : 0).multiplyScalar(0.96 + 0.08 * rnd()), W = span / n * 0.5 * (0.95 + 0.5 * rnd()), a0 = clamp(g + (i + 0.5 + (t % 2) * 0.5 + (rnd() - 0.5) * 0.5) / n * span, g + (g ? W : 0), TAU - g + (g ? -W : 1)), v0 = from + t * step + (rnd() - 0.5) * 0.4 * step * (t ? 1 : 0), L = len * (0.74 + 0.5 * rnd()), bend = (rnd() - 0.5) * 1.5 * span / n, up = (o.lift ?? 0.02) * (0.55 + 0.9 * rnd()), Q = [];
    for (let j = 0; j < 5; j++) { const q = at[j], v = v0 + L * q, a = a0 + bend * q * q, w = W * wide[j], e = 0.005 + 0.003 * (T - 1 - t) + up * q * q, ink = -1 + 0.42 * q, z = q === 0 ? 1 : q < 0.3 ? 0.3 : -0.4; Q.push([put(a + w, v, e - 0.002, 0.05 * q * v, [ink, 0, z], c), put(a, v, e + 0.004 * (1 - q), 0.05 * q * v, [ink, 0, z], c), put(a - w, v, e - 0.002, 0.05 * q * v, [ink, 0, z], c)].reverse()); }
    C.sheet(Q, false, false);
  }
}
export function mantle(C, kind, bone, o, col, col2) {
  if (o.fur === 1) return furs(C, kind, bone, o, col, col2);
  const rnd = rng(o.seed || 9), T = o.tiers || 3, n = o.n || 22, OVER = o.head ? PELT : MANT, hea = bone('head'), fat = (stout(kind) ? 1.16 : kind === 'f' ? 0.94 : 1) * (o.fat || 1), [che, nec, ul, ur] = ['chest', 'neck', 'upperarm_l', 'upperarm_r'].map(bone), g = (o.open || 0) * RAD, N = n * 4, step = o.step ?? 0.24, len = o.len ?? 0.42;
  for (let t = T - 1; t >= 0; t--) { const R = [], J = Array.from({ length: n + 1 }, () => (o.fur ? 0.72 + 0.56 * rnd() : 0.9 + 0.2 * rnd())), M = Array.from({ length: n + 1 }, () => [rnd() * 2 - 1, 0.62 + 0.3 * rnd(), 0.86 + 0.26 * rnd(), 0.55 + 0.9 * rnd()]), c = col.clone().lerp(col2 || col, T > 1 ? t / (T - 1) : 0), dark = c.clone().multiplyScalar(0.8);
    for (const q of [0, 0.35, 0.7, 1]) { const row = []; for (let i = 0; i < N + (g ? 1 : 0); i++) { const u = i / 4 + (t % 2) * 0.5, one = Math.floor(u) % n, p = u % 1, a = (g ? g + i / N * (TAU - 2 * g) : u / n * TAU), sn = Math.sin(a), cs = Math.cos(a), tip = 1 - (o.fur ? 0.42 : 0.58) * Math.abs(2 * p - 1) ** 1.5, end = g ? Math.max(0, 1 - Math.min(i, N - i) / 6) : 0, v = (o.from || 0) + t * step + len * q * (q === 1 ? tip * J[one] : q * 0.2 + 0.8), [y, sd, f, b] = OVER(v);
        const lift = (o.lift ?? 0.02) * q * q * tip, e = 0.004 + 0.004 * (T - 1 - t) + lift + (q ? (p === 0 ? -0.003 : p === 0.5 ? 0.0035 : 0.001) : 0), x = sd * pw(sn, 0.95) * fat, z = (cs > 0 ? f : b) * pw(cs, 0.95) * fat, l = Math.hypot(x, z) || 1, yy = y - (o.dip || 0) * Math.max(0, cs) ** 2 * v + e * 0.6 - end * 0.03 * v, k = sst(1.46, 1.52, yy) * 0.5, arm = 0.5 * sst(0.17, 0.26, Math.abs(x));
        row.push(C.v(x + x / l * e, yy, z + z / l * e + (o.head ? -0.004 : 0.002), o.head ? [hea, 1] : [che, 1 - k - arm, nec, k, x > 0 ? ul : ur, arm], [0.06 * q * v, o.head ? 2 : 0, 1], [0, 0, p === 0 ? (o.fur ? 0.46 + 0.2 * q : q === 0 ? 0.3 : 0.55 + 0.45 * q) : p === 0.5 ? -0.9 * q : 0], o.spots && q > 0.3 && q < 1 && Math.sin(one * 2.7 + t * 1.9) > 0.35 ? dark.clone().multiplyScalar(0.62) : q === 1 ? c : dark)); } R.push(row); }
    C.sheet(R, !g, false); }
}
// ── sleeves ── from y0 down to y1 on the arm. r: [at the top, at the end] how far they stand off the arm; drop: how far the end hangs down when the arm is raised; pleats, deep; rings: folds across, fold: how deep; roll: turned back at the end by that much; only: 'l' or 'r'
export function sleeves(C, kind, bone, o, col) {
  const rnd = rng(o.seed || 3), y0 = o.y0 ?? 1.16, y1 = o.y1 ?? 0.92, n = o.pleats ?? 7, N = n * 4, deep = o.deep ?? 0.006, G = o.rings || 0, A = o.fold ?? 0.006;
  for (const leg of [0, 1]) { if (o.only && o.only !== (leg ? 'r' : 'l')) continue; const k = leg ? -1 : 1, [ua, fa, ha] = [leg ? 'upperarm_r' : 'upperarm_l', leg ? 'forearm_r' : 'forearm_l', leg ? 'hand_r' : 'hand_l'].map(bone), s = [rnd() * 6, rnd() * 6], R = [];
    const at = (a, y, v, e) => { const c0 = armX(y), sn = Math.sin(a), cs = Math.cos(a), B = field(kind, c0 + 0.03, y, 0, 1)[0] - c0, F = field(kind, c0, y, 0.034, 1)[2], q = mix(o.r[0], o.r[1], Math.pow(v, o.curve ?? 1.3)) + e; return [c0 + sn * (B + q), y, cs * (F + q + (o.drop || 0) * v ** 1.5 * Math.max(0, -cs) ** 1.2)]; };
    const w = (y) => { const f = 1 - sst(1.1, 1.18, y), h = 1 - sst(0.86, 0.91, y); return [ua, 1 - f, fa, f * (1 - h), ha, f * h]; };
    // a row: v how far down the sleeve, e further out, yy where it lies when it is turned back, near the edge, its shade
    const row = (vf, ef, zf, yf, near = 0, flat) => { const Q = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, v = vf(a), y = mix(y0, y1, v), p = (i % 4) / 4, pl = flat ? 0 : v ** 0.7, P = at(a, y, v, ef(a) + deep * pl * ridge(p)), yy = yf ? yf(y) : y; Q.push(C.v(k * P[0], yy, P[2], w(yy), [0, 0, 2], [near || 1 - clamp((yy - y1) / 0.1, 0, 1), 0, zf(a) || (flat ? 0 : (p === 0 ? 1 : p === 0.5 ? -0.8 : 0) * pl * Math.min(1, deep / 0.006))], col || white)); } return Q; }, c = (x) => () => x;
    if (G) { for (let q = 0; q < G; q++) for (const p of PHASE) { const m = (a) => (q ? 0.25 + 0.8 * (0.5 + 0.5 * Math.cos(a - q * 2.5 - s[0])) : 0.2), W = (g) => (a) => (g === 0 || g === G ? 0 : 0.25 * Math.sin(a + s[1] + g)); R.push(row((a) => (q + p + mix(W(q)(a), W(q + 1)(a), p)) / G, (a) => A * ridge(p) * m(a), (a) => (p === 0 ? m(a) * 1.1 : p < 0.2 || p > 0.8 ? 0.3 : -ridge(p) * m(a)))); } R.push(row(c(1), c(0), c(0))); }
    else { const M = Math.max(3, Math.round((y0 - y1) / 0.04)); for (let j = 0; j <= M; j++) R.push(row(c(j / M), c(0), c(0))); }
    if (o.roll) { R.push(row(c(1), c(0.006), c(0), (y) => y - 0.004, 1, true)); R.push(row(c(1), c(0.013), c(0), (y) => y + 0.004, 1, true)); R.push(row(c(1), c(0.013), c(0), (y) => y + o.roll, 0.7, true)); R.push(row(c(1), c(0), c(1), (y) => y + o.roll, 0.7, true)); } else { R.push(row(c(1), c(-0.006), c(0.95), (y) => y + 0.002, 1)); R.push(row(c(1 - Math.min(0.08, (y0 - y1) * 0.6) / (y0 - y1)), c(-0.009), c(1), null, 0.2)); }
    C.sheet(R, true, leg === 1); }
}
// ── a girdle ── a sash wound round the waist in rolls, or a flat belt. o: { y0, y1: from and to, rolls: 0 a belt, out, c, buckle: its colour, plate: a big square one, knot: an angle where it is tied, its ends hanging, studs }
export function girdle(C, kind, bone, o, hue, over) {
  const y0 = o.y0 ?? 0.965, y1 = o.y1 ?? 1.045, main = hue(o.c ?? 't'), n = o.rolls || 0, N = 40, rnd = rng(o.seed || 21), s = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6], big = stout(kind), out = o.out ?? 0.012, [pel, spi] = ['pelvis', 'spine'].map(bone), w = (y) => { const q = sst(0.985, 1.06, y); return [pel, 1 - q, spi, q]; };
  const round = new Map(), seam = (a, y) => { const k = Math.round(a / TAU * 36) + '|' + Math.round(y * 200); if (!round.has(k)) { const m = over(Math.round(a / TAU * 36) / 36 * TAU, y); round.set(k, m ? m[2] : 0); } return round.get(k); };
  const at = (a, y, e) => { const [hs, hf, hb] = HIPS(y), sn = Math.sin(a), cs = Math.cos(a), P = field(kind, hs * pw(sn, 0.94), y, (cs > 0 ? hf : hb) * pw(cs, 0.94), 0, big ? SKIRTH : SKIRT); let nx = P[0] / (hs * hs), nz = P[2] / ((cs > 0 ? hf : hb) ** 2); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const p = [P[0] + nx * (out + e), y, P[2] + nz * (out + e), nx, nz], sk = over && seam(a, y); if (sk) { const r = Math.hypot(p[0], p[2]), R = sk + (n ? (big ? 0.012 : 0.008) : 0.004) + (n ? (e + 0.008) * 0.85 : e); if (r < R) { p[0] *= R / r; p[2] *= R / r; } } return p; };
  const put = (p, c, z = 0, near = 0, loose = 0) => C.v(p[0], p[1], p[2], w(p[1]), over && p[1] < 1 ? [0.0002, 1, 1.07] : [loose, 1, loose ? 1 : 0], [near, 0, z], c), ring = (yf, ef, zf, c) => { const A = []; for (let i = 0; i < N; i++) { const a = i / N * TAU, y = yf(a); A.push(put(at(a, y, ef(a)), c, zf(a))); } return A; }, k0 = (x) => () => x, R = [];
  const tilt = (a) => (o.tilt || 0) * Math.sin(a + 0.6);
  R.push(ring((a) => y1 + tilt(a), k0(-0.014), k0(0.8), main)); if (n) { for (let q = 0; q < n; q++) for (const p of [0, 0.16, 0.45, 0.8]) { const W = (g) => (a) => (g === 0 || g === n ? 0 : 0.26 * Math.sin(a + s[g % 4]) + 0.12 * Math.sin(3 * a + s[(g + 1) % 4])), m = (a) => 0.55 + 0.45 * Math.cos(a - s[q % 4]); R.push(ring((a) => y1 + tilt(a) - (y1 - y0) * (q + p + mix(W(q)(a), W(q + 1)(a), p)) / n, k0(0.008 * ridge(p)), (a) => (p === 0 && q ? 0.4 + 0.65 * m(a) : p === 0.16 || p === 0.8 ? 0.25 : p ? -0.8 : 0), main)); } R.push(ring((a) => y0 + tilt(a), k0(-0.004), k0(0), main)); }
  else R.push(ring((a) => y1 + tilt(a), k0(0), k0(0), main), ring((a) => y0 + tilt(a), k0(0), k0(0), main)); R.push(ring((a) => y0 + tilt(a), k0(-0.016), k0(0.9), main)); C.sheet(R, true, false);
  // blocks on it: a buckle, studs
  const block = (a, y, e, wd, ht, dp, c) => { const p = at(a, y, e), tx = p[4], tz = -p[3], q8 = []; for (const [d, sx, sy] of [[-dp, -1, -1], [-dp, 1, -1], [-dp, 1, 1], [-dp, -1, 1], [dp, -1, -1], [dp, 1, -1], [dp, 1, 1], [dp, -1, 1]]) q8.push([p[0] + p[3] * d + tx * sx * wd, y + sy * ht, p[2] + p[4] * d + tz * sx * wd]); for (const q of [[4, 5, 6, 7], [0, 3, 2, 1], [0, 1, 5, 4], [3, 7, 6, 2], [1, 2, 6, 5], [0, 4, 7, 3]]) { const v = q.map((i) => put(q8[i], c)); C.I.push(v[0], v[1], v[2], v[0], v[2], v[3]); } }, ym = (y0 + y1) / 2, h = (y1 - y0) / 2;
  if (o.buckle) { const c = hue(o.buckle), z = o.plate ? 1.5 : 1; block(0, ym, 0.006, 0.03 * z, h * 1.25, 0.005, c); block(0, ym, 0.011, 0.018 * z, h * 0.68, 0.002, c.clone().multiplyScalar(0.3)); block(0, ym, 0.012, 0.004, h * 0.9, 0.002, c); }
  if (o.studs) for (let i = 1; i < 12; i++) block(i / 12 * TAU, ym, 0.002, 0.006, 0.006, 0.004, hue(o.studs)); if (o.loops) for (const a of [0.7, -0.7, 1.7, -1.7, 2.7, -2.7]) block(a, ym, 0.004, 0.009, h * 1.2, 0.003, hue(o.loops));
  // where it is tied: a knot and two ends that hang and swing
  if (o.knot !== undefined) { const a0 = o.knot * RAD; block(a0, ym, 0.016, 0.022, h * 0.75, 0.016, main); for (const [d, len, wd] of [[-0.07, o.tail ?? 0.3, 0.03], [0.09, (o.tail ?? 0.3) * 0.76, 0.027]]) { const Q = []; let last = 0; for (let i = 0; i <= 9; i++) { const t = i / 9, y = ym - t * len, aa = a0 + d * (0.4 + t), p = at(aa, Math.max(0.8, y), 0.02 + 0.05 * t + 0.007 * Math.sin(t * 9 + s[0])), sk = over && over(aa, y), tx = p[4], tz = -p[3], wq = wd * (0.55 + 0.6 * t), A = []; if (sk && sk[2] + 0.014 > Math.hypot(p[0], p[2])) { const f = (sk[2] + 0.014) / Math.hypot(p[0], p[2]); p[0] *= f; p[2] *= f; } if (i && Math.hypot(p[0], p[2]) < last) { const f = last / Math.hypot(p[0], p[2]); p[0] *= f; p[2] *= f; } last = Math.hypot(p[0], p[2]); for (const [u, e, z] of [[-1, 0, 0], [-0.2, 0.007, -0.6], [0, 0, 0.95], [0.25, 0.007, -0.6], [1, 0, 0]]) { const P = [p[0] + tx * wq * u + p[3] * e * (1 - t * 0.3), y - (i === 9 ? 0.02 * u : 0), p[2] + tz * wq * u + p[4] * e]; A.push(C.v(P[0], P[1], P[2], [pel, 1], [0.0002 + 0.75 * t, 1, big ? 1.42 : 1.26], [0, 0, z * Math.min(1, t * 1.6 + 0.3)], main)); } Q.push(A); } C.sheet(Q, false, false); } }
}
// ── a hood ── two halves with a seam over the head: an edge that stands out over the brow and comes together at the throat, a corner at the back of the crown, folds that run from the temples down
// to the nape. Its foot goes down inside the scarf. o: { brow: how far the edge stands out, 1; corner: how sharp the back of the crown is, 1; wide, 1; torn }
// five lines from the edge to the back of the neck: along the foot, the jaw, the temples, beside the crown, the seam: [out to the side, height, forward]
const HOOD = [
  [[0.05, 1.468, 0.102], [0.08, 1.464, 0.084], [0.106, 1.46, 0.045], [0.116, 1.458, 0], [0.108, 1.456, -0.055], [0.076, 1.454, -0.105], [0.03, 1.452, -0.135]],
  [[0.1, 1.546, 0.108], [0.115, 1.543, 0.082], [0.127, 1.54, 0.034], [0.131, 1.536, -0.022], [0.122, 1.528, -0.078], [0.088, 1.512, -0.13], [0.034, 1.498, -0.156]],
  [[0.119, 1.654, 0.116], [0.129, 1.652, 0.084], [0.137, 1.65, 0.03], [0.139, 1.645, -0.036], [0.13, 1.632, -0.102], [0.094, 1.606, -0.153], [0.036, 1.574, -0.176]],
  [[0.076, 1.746, 0.14], [0.088, 1.757, 0.104], [0.097, 1.768, 0.036], [0.099, 1.766, -0.046], [0.092, 1.742, -0.126], [0.064, 1.69, -0.176], [0.026, 1.636, -0.189]],
  [[0, 1.782, 0.166], [0, 1.806, 0.122], [0, 1.826, 0.04], [0, 1.826, -0.056], [0, 1.808, -0.15], [0, 1.738, -0.206], [0, 1.65, -0.206]]];
export function hood(C, kind, bone, o, col) {
  const r = rng(o.seed || 3), [hea, nec, che] = ['head', 'neck', 'chest'].map(bone), wide = (o.wide ?? 1) * (stout(kind) ? 1.05 : 1), brow = o.brow ?? 1, low = o.low ?? 1, LOW = [0.046, 0.026, 0.006, 0, 0, 0, 0], sharp = o.corner ?? 1, lines = HOOD.map((L, k) => new THREE.CatmullRomCurve3(L.map(([x, y, z], i) => new THREE.Vector3(x * wide, y - low * (k === 4 ? LOW[i] : k === 3 ? LOW[i] * 0.55 : 0) + (k === 4 && i === 4 ? 0.012 * (sharp - 1) : 0), z + (i < 2 && k > 1 ? (brow - 1) * 0.05 * (2 - i) / 2 : 0) + low * (k === 4 ? LOW[i] * 0.4 : k === 3 ? LOW[i] * 0.2 : 0) - (k === 4 && i === 4 ? 0.016 * (sharp - 1) : 0))), false, 'catmullrom', 0.5));
  // the folds of one half, from the foot to the seam: where each lies at the edge and at the nape, how deep it is, where it begins
  const F = [[0, 0, 0.5, 0], [0.2, 0.24, 0.8 + 0.2 * r(), 0.12 + 0.1 * r()], [0.4, 0.5, 0.85 + 0.15 * r(), 0.02 + 0.08 * r()], [0.66, 0.74, 0.55 + 0.3 * r(), 0.24 + 0.14 * r()], [1, 1, 0.5, 0]], bend = [0, 0.03 * (r() - 0.5), 0.05 * (r() - 0.5), 0.05 * (r() - 0.5), 0], where = (q, v) => mix(F[q][0], F[q][1], v) + bend[q] * Math.sin(v * PI * 1.4), power = (q, v) => (q === 0 ? 0 : q === 4 ? 0.42 : F[q][2] * sst(F[q][3], F[q][3] + 0.34, v));
  const T = []; for (let q = 0; q < 4; q++) for (const p of [0, 0.14, 0.38, 0.66, 0.88]) T.push([q, p]); T.push([4, 0]);
  const curves = new Map(), arch = (v) => { if (!curves.has(v)) { const P = lines.map((L) => L.getPoint(v)); curves.set(v, new THREE.CatmullRomCurve3([...P, ...P.slice(0, 4).reverse().map((p) => new THREE.Vector3(-p.x, p.y, p.z))], false, 'catmullrom', 0.5)); } return curves.get(v); }, p = new THREE.Vector3(), n = new THREE.Vector3();
  const row = (v, inn, shade, seam) => { const A = [], half = (i, sg) => { const [q, k] = T[i], b = Math.min(q + 1, 4), t = q === 4 ? 1 : mix(where(q, v), where(b, v), k), st = q === 4 ? power(4, v) : mix(power(q, v), power(b, v), k), w = q === 4 ? -1 : ridge(k) * st; arch(v).getPoint(t / 2, p); p.x = Math.max(0, p.x); n.set(p.x, (p.y - 1.6) * 0.62, p.z + 0.02).normalize(); if (seam) p.x = 0;
      const e = (q === 4 ? 0.003 : 0.011 * w) - inn, x = (p.x + n.x * e) * sg, y = p.y + n.y * e, z = p.z + n.z * e, h = sst(1.455, 1.55, y), tail = 0.1 * sst(0.55, 1, v) * sst(1.56, 1.7, y); A.push(C.v(x, y, z, [hea, h, nec, (1 - h) * 0.55, che, (1 - h) * 0.45], [tail, 2, 1], [1 - clamp(v * 3.6, 0, 1), 0, shade ?? (q === 4 ? 0.62 : k === 0 ? st : k < 0.2 || k > 0.8 ? 0.28 * st : -ridge(k) * st)], col || white)); };
    for (let i = 0; i < T.length; i++) half(i, 1); for (let i = T.length - 2; i >= 0; i--) half(i, -1); return A; };
  C.sheet([row(0.1, 0.016, 0.9), row(0.004, 0.012, 0), ...[0, 0.045, 0.11, 0.2, 0.31, 0.42, 0.53, 0.64, 0.75, 0.86, 0.94, 1].map((v) => row(v, 0)), row(1, 0, null, true)], false, false);
}

// ── who wears what ──
// l: [the cut of the trousers, { c: their colour, ... }]; f: what is on the feet; d: the long cloth, sheet by sheet (dye: a colour of its own, not the painted
// costume's); w: a cowl; n: a collar; m: a mantle of feathers or fur; s: sleeves; g: sashes and belts; cut: the kit's own coat or robe is cut off below this height; line: the lining; hem: [colour, width] of a
// border; no: parts of the kit and pieces of gear.js that these take the place of
// Colours: c cloth, t trim, d dark, k black, w white, g gold, s silver, b leather, r red, x the hero's glow, h skin, or #hex
const COAT = 1.0, WEAR = {
  kael: { l: ['loose', { c: '#2b2f3e' }], f: { k: 'high', c: '#c42f3c', r: '#f4efe6', s: '#e9e4da' }, d: [{ hem: 0.68, back: 0.64, out: [0.05, 0.035, 0.07], open: [3, 24], pleats: 9, deep: 0.012, edge: 'points', tear: 0.13, loose: 0.5 }], no: 'ex_bandages knee', w: { c: 't', wound: 1, wide: 1.02, low: 0.012, dip: 0.05, rolls: 3, deep: 0.012 } },
  nyra: { l: ['tight', { c: 'c' }], f: { k: 'heel', c: '#cdd4e4', r: 'g', s: '#23283a', top: 0.5 }, no: 'greave' },
  fenn: { m: [{ tiers: 4, n: 40, from: 0.04, step: 0.13, len: 0.34, lift: 0.028, fur: 1, dip: 0.04, fat: 1.1, c: '#d4cfe2', c2: '#b4adca' }, { head: 1, tiers: 6, n: 17, from: 0.2, step: 0.14, len: 0.36, lift: 0.024, fur: 1, open: 84, c: '#dcd7e8', c2: '#bcb6d0' }], l: ['slim', { c: '#17154c' }], f: { k: 'plate', c: '#33309a', r: 't', claw: 'w', cuff: 'fur', fur: '#dedaea', top: 0.27 }, no: 'greave' },
  isolde: { cut: COAT, l: ['slim', { c: '#1a236c' }], f: { k: 'heel', c: '#dff2ff', r: '#8fb8e8', top: 0.42 }, d: [{ hem: 0.17, back: 0.11, out: [0.13, 0.07, 0.18], open: [2, 26], pleats: 13, deep: 0.024 }], s: [{ y0: 1.06, y1: 0.905, r: [0.004, 0.04], pleats: 6, deep: 0.003, roll: 0.055 }], line: '#141a52', no: 'tasset' },
  brakk: { l: ['loose', { c: '#2c2826' }], f: { k: 'plate', c: '#6e6a62', r: '#8d867c', toe: 'square', top: 0.28 } },
  pyra: { l: ['slim', { c: '#2a1420' }], f: { k: 'heel', c: '#8a1a36', r: 'g', top: 0.46 }, d: [{ hem: 0.5, back: 0.3, out: [0.08, 0.04, 0.15], open: [8, 52], pleats: 11, deep: 0.02, edge: 'points', tear: 0.1, dye: '#3a0f1e' }], hemD: ['#ff7a1e', 0.012], no: 'ex_bandages greave' },
  gale: { l: ['loose', { c: '#c9d8c4' }], f: { k: 'wrap', c: '#efe9dc', s: 'b', top: 0.32 }, d: [{ hem: 0.4, back: 0.26, out: [0.09, 0.05, 0.16], open: [6, 40], pleats: 12, deep: 0.024, gather: 0.35, loose: 0.85 }], g: [{ y0: 0.95, y1: 1.07, rolls: 3, c: '#a9c48a', knot: 38, tail: 0.42 }], no: 'ex_bandages ex_sash ex_belt knee', w: { c: 't', wound: 1, wide: 1.02, low: 0.014, dip: 0.055, rolls: 3, deep: 0.012 } },
  ashka: { l: ['slim', { c: '#1c1618' }], f: { k: 'plate', c: '#2a2024', r: 'x', top: 0.3 } },
  dyna: { l: ['baggy', { c: '#8a7448' }], f: { k: 'work', c: '#5a3a28', r: '#e07a2a', lace: 'g', top: 0.26 }, no: 'knee' },
  vesper: { cut: COAT, l: ['slim', { c: '#10162a' }], f: { k: 'tabi', c: '#1a2038', s: 'k', top: 0.3 }, d: [{ hem: 0.14, back: 0.06, out: [0.1, 0.09, 0.17], pleats: 15, deep: 0.026, edge: 'torn', tear: 0.07, loose: 0.7 }, { from: 'neck', hem: 0.96, back: 0.86, out: [0.04, 0.04, 0.05], open: [18, 34], pleats: 14, deep: 0.018, edge: 'torn', tear: 0.16 }], h: { corner: 0.7, low: 0.8 }, no: 'greave ex_belt kunai head_hood' },
  orin: { n: { h: 0.062, open: 26, out: 0.02, point: 0.03 }, l: ['loose', { c: '#1c1830' }], f: { k: 'boot', c: '#2a1f4a', r: 't', top: 0.24 }, no: 'ex_bandages' },
  mira: { cut: COAT, l: ['slim', { c: '#1d1a24' }], f: { k: 'heel', c: '#17151c', r: 's', top: 0.44 }, d: [{ hem: 0.2, back: 0.13, out: [0.11, 0.06, 0.15], open: [3, 24], pleats: 12, deep: 0.022 }], line: '#2e2a34' },
  noct: { l: ['slim', { c: '#101a1e' }], f: { k: 'boot', c: '#17282c', r: 'x', top: 0.34, straps: [[0.2, '#2c4a50'], [0.27, '#2c4a50']], buckle: 's' }, d: [{ from: 'neck', hem: 0.24, back: 0.12, out: [0.07, 0.05, 0.13], open: [24, 44], pleats: 17, deep: 0.03, edge: 'torn', tear: 0.06 }], w: { wide: 1.0, dip: 0.08, rolls: 4 }, h: { corner: 1.5, brow: 1.15, low: 0.8 }, no: 'head_hood', line: '#0a1214' },
  bando: { n: { fold: 1, h: 0.032, open: 30, point: 0.03 }, l: ['straight', { c: '#2c2a3a' }], f: { k: 'high', c: '#b6e84a', r: '#f4efe6', s: '#f4efe6', lace: '#27475a' }, no: 'ex_bandages knee' },
  aldric: { w: { c: '#8e0f1a', wound: 1, wide: 1.12, side: 0.74, dip: 0.012, rolls: 3, deep: 0.015, low: 0.042 }, l: ['slim', { c: '#343641' }], f: { k: 'plate', c: '#757a88', r: '#c9a45a', top: 0.3 }, d: [{ from: 'back', y: 1.468, hem: 0.3, back: 0.16, out: [0.1, 0.05, 0.24], open: [104, 82], pleats: 10, deep: 0.03, lift: 0.03, loose: 0.95, edge: 'torn', tear: 0.11 }], hem: ['g', 0.012], no: 'ex_cape' },
  sen: { cut: COAT, l: ['hakama', { c: '#b3a5d4' }], f: { k: 'zori', s: 'b', r: '#ff4f93' }, g: [{ y0: 0.96, y1: 1.055, c: '#2a2438', rolls: 2, out: 0.014, knot: 178, tail: 0.24 }], no: 'ex_sash beltcord' },
  vega: { cut: COAT, l: ['slim', { c: '#3a1468' }], f: { k: 'zori', s: 'g', r: 'g', sock: 'h' }, d: [{ hem: 0.05, back: 0.03, out: [0.13, 0.1, 0.17], pleats: 19, deep: 0.032, gather: 0.42 }], s: [{ y0: 1.3, y1: 0.99, r: [0.012, 0.062], pleats: 6, deep: 0.007, drop: 0.13 }], g: [{ y0: 0.98, y1: 1.05, c: 'g', rolls: 2, knot: 8, tail: 0.4 }], no: 'ex_belt', line: '#2a0f4a' },
  tessa: { n: { fold: 1, h: 0.034, open: 14, point: 0.036, c: '#f2ece2' }, l: ['breeches', { c: '#26222b' }], f: { k: 'tall', c: '#6a3826', r: '#8a5434', s: '#2a1c16', toe: 'round', top: 0.45, straps: [[0.16, 'b'], [0.36, 'b']], buckle: 'g' }, no: 'knee' },
  jax: { l: ['straight', { c: '#2a2420' }], f: { k: 'cowboy', c: '#6a3f24', r: 'g', s: '#2a1c16', spur: 'g' }, no: '' },
  ferra: { l: ['slim', { c: '#1a2560' }], f: { k: 'plate', c: '#2f6fd0', r: 'r', top: 0.3 } },
  kiri: { cut: COAT, l: ['slim', { c: '#e6dfd2' }], f: { k: 'zori', s: 'b', r: 't' }, d: [{ hem: 0.1, back: 0.07, out: [0.09, 0.07, 0.13], open: [-14, 13], turn: 26, pleats: 12, deep: 0.02, gather: 0.25 }], s: [{ y0: 1.16, y1: 0.9, r: [0.006, 0.062], pleats: 6, deep: 0.006, drop: 0.11 }], g: [{ y0: 0.945, y1: 1.085, c: 't', rolls: 4, out: 0.014, knot: 180, tail: 0.36 }], line: '#b01a40', no: 'ex_sash beltcord cranes' },
  tarn: { l: ['shorts', { c: '#17181f' }], f: { k: 'low', c: '#f4efe6', r: '#2a5fd0', s: '#e9e4da', lace: '#2a5fd0' }, no: 'ex_bandages knee greave' },
  maren: { cut: COAT, l: ['slim', { c: '#1c5a58' }], f: { k: 'heel', c: '#e8f4f0', r: 't', top: 0.4 }, d: [{ hem: 0.17, back: 0.11, out: [0.12, 0.07, 0.16], open: [3, 24], pleats: 12, deep: 0.022 }], s: [{ y0: 1.12, y1: 0.91, r: [0.006, 0.06], pleats: 6, deep: 0.004, drop: 0.09 }], line: '#1f6f66' },
  yara: { l: ['slim', { c: '#33291d' }], f: { k: 'tall', c: '#7a5432', r: '#5a3a22', s: '#2a1c14', cuff: 'fold', fold: 0.06, top: 0.43, straps: [[0.13, 'b']], buckle: 'g' }, d: [{ hem: 0.75, back: 0.72, out: [0.1, 0.07, 0.1], open: [2, 9], pleats: 8, deep: 0.012, loose: 0.3 }], g: [{ y0: 0.96, y1: 1.08, c: 't', rolls: 4, out: 0.014 }], no: 'ex_sash knee' },
  brann: { m: { tiers: 5, n: 44, from: 0.01, step: 0.125, len: 0.36, lift: 0.034, fur: 1, open: 14, dip: 0.09, fat: 1.15, c: '#e2c8a8', c2: '#cbab86' }, cut: COAT, l: ['baggy', { c: '#3a2a24' }], f: { k: 'fur', c: '#5a3626', fur: '#c9a98a', s: '#2a1a14', top: 0.33, cross: '#3a2418' }, d: [{ hem: 0.5, back: 0.44, out: [0.09, 0.05, 0.12], open: [6, 26], pleats: 9, deep: 0.018 }], g: [{ y0: 0.94, y1: 1.06, c: 't', rolls: 4, out: 0.006, knot: 74, tail: 0.34 }], hem: ['#c9a98a', 0.045], no: 'ex_furcollar ex_sash ex_belt buckle', line: '#2a1612' },
  rook: { cut: 0.98, l: ['loose', { c: '#22303a' }], f: { k: 'wrap', c: '#3f8c96', s: 'k', top: 0.4 }, d: [{ hem: 0.5, back: 0.36, out: [0.07, 0.04, 0.12], open: [4, 34], pleats: 9, deep: 0.018, edge: 'points', tear: 0.1 }], s: [{ y0: 1.2, y1: 1.05, r: [0.012, 0.024], pleats: 5, deep: 0.004, roll: 0.05 }], g: [{ y0: 0.965, y1: 1.05, c: 't', rolls: 2, knot: 44, tail: 0.36 }], line: '#163f47', no: 'greave knee ex_belt ex_sash' },
  sable: { l: ['tight', { c: '#17101f' }], f: { k: 'heel', c: '#5a2e9a', r: 't', top: 0.56 }, no: 'greave', w: { c: 't', wound: 1, wide: 1.05, dip: 0.05, rolls: 4, deep: 0.011 } },
  dune: { w: { wide: 1.12, dip: 0.17, rolls: 5, deep: 0.022 }, l: ['loose', { c: '#5a3626' }], f: { k: 'wrap', c: '#e8d2a4', s: 'b', top: 0.36 }, d: [{ from: 'neck', hem: 0.42, back: 0.24, out: [0.07, 0.05, 0.13], open: [10, 30], turn: 24, pleats: 14, deep: 0.028, edge: 'torn', tear: 0.05 }], line: '#7a5630', h: { brow: 1.05, low: 1.15 }, no: 'ex_scarf ex_belt beltcord head_hood' },
  moro: { cut: COAT, l: ['slim', { c: '#17182a' }], f: { k: 'boot', c: '#1a1c30', r: 't', top: 0.34 }, d: [{ hem: 0.2, back: 0.07, out: [0.13, 0.06, 0.2], open: [6, 40], pleats: 12, deep: 0.026, edge: 'points', tear: 0.2, loose: 0.8 }], s: [{ y0: 1.17, y1: 1.02, r: [0.006, 0.018], pleats: 5, deep: 0.003, roll: 0.05 }], line: '#1c1e36' },
  pell: { cut: COAT, l: ['slim', { c: '#241228' }], f: { k: 'boot', c: '#2a1030', r: 'g', top: 0.2, toe: 'point', heel: 0.012 }, d: [{ hem: 0.13, back: 0.08, out: [0.14, 0.07, 0.2], open: [4, 30], pleats: 12, deep: 0.024 }], g: [{ y0: 0.99, y1: 1.04, c: 'k', buckle: 's', plate: 1 }], line: '#5a1040' },
  hollis: { cut: COAT, l: ['loose', { c: '#3a3a2a' }], f: { k: 'flat', c: '#3a3226', s: '#c9b48a', r: '#3a3226' }, d: [{ hem: 0.12, back: 0.08, out: [0.11, 0.08, 0.13], pleats: 18, deep: 0.032, gather: 0.5 }], s: [{ y0: 1.2, y1: 0.98, r: [0.014, 0.085], pleats: 7, deep: 0.008, drop: 0.12 }], g: [{ y0: 0.94, y1: 1.08, c: '#cfc7ae', rolls: 4, out: 0.008 }], no: 'ex_sash', line: '#39452f' },
  kestra: { l: ['slim', { c: '#2a0f1a' }], f: { k: 'heel', c: '#a62146', r: 'g', top: 0.46 }, s: [{ y0: 1.32, y1: 0.95, r: [0.004, 0.034], pleats: 8, deep: 0.007, curve: 0.55, rings: 0 }], no: 'greave' },
  ivo: { l: ['baggy', { c: '#e3ab3f' }], f: { k: 'wrap', c: '#1d1b22', s: 'k', top: 0.24 }, no: 'ex_bandages knee greave' },
  nami: { cut: COAT, l: ['slim', { c: '#0a1550' }], f: { k: 'tall', c: '#0e2470', r: 't', top: 0.4 }, d: [{ hem: 0.24, back: 0.17, out: [0.13, 0.08, 0.16], open: [2, 22], pleats: 11, deep: 0.024 }], line: '#0a1550', no: 'tasset' },
  lin: { cut: 0.98, l: ['straight', { c: '#7f86ae' }], d: [{ hem: 0.13, back: 0.09, out: [0.13, 0.1, 0.17], open: [2, 12], pleats: 15, deep: 0.03, gather: 0.42 }], f: { k: 'zori', s: 'b', r: 'k' }, g: [{ y0: 0.955, y1: 1.05, c: '#8a90b8', rolls: 2, knot: 10, tail: 0.3 }], s: [{ y0: 1.27, y1: 0.98, r: [0.012, 0.07], pleats: 7, deep: 0.009, drop: 0.12 }], no: 'ex_belt ex_sash' },
  corvin: { m: { tiers: 4, n: 24, from: 0.04, step: 0.27, len: 0.5, lift: 0.022, c: '#4a2f7e', c2: '#241640' }, l: ['slim', { c: '#17101f' }], f: { k: 'boot', c: '#1d1530', r: 't', top: 0.34, claw: '#c98f62' }, d: [{ from: 'neck', hem: 0.24, back: 0.1, out: [0.08, 0.05, 0.15], open: [20, 42], pleats: 18, deep: 0.03, edge: 'points', tear: 0.13 }], line: '#3a1458' },
  thorne: { cut: COAT, l: ['slim', { c: '#1d0f14' }], f: { k: 'tall', c: '#2a1018', r: 't', top: 0.44, straps: [[0.17, 't', 0.8], [0.26, 't', 0.8], [0.34, 't', 0.8]] }, d: [{ hem: 0.12, back: 0.05, out: [0.16, 0.07, 0.23], open: [5, 36], pleats: 13, deep: 0.028, edge: 'torn', tear: 0.12, loose: 0.75 }], line: '#a3202e' },
  ume: { l: ['slim', { c: '#221a30' }], f: { k: 'work', c: '#4a3324', r: 't', s: '#241a14', lace: 't', top: 0.2, lug: 0 }, d: [{ hem: 0.65, back: 0.62, out: [0.12, 0.09, 0.12], open: [1, 6], pleats: 8, deep: 0.01, loose: 0.25 }], g: [{ y0: 1.0, y1: 1.05, c: '#17362a', buckle: 'g' }], no: 'ex_belt knee' },
  tarek: { n: { h: 0.046, open: 24, out: 0.012, point: 0.004 }, l: ['loose', { c: '#1f1c1f' }], f: { k: 'boot', c: '#4a2c1c', r: 'g', top: 0.36, straps: [[0.14, 'b'], [0.22, 'b'], [0.3, 'b']], buckle: 'g' }, no: 'knee tasset' },
  isa: { cut: COAT, l: ['hakama', { c: '#ddd8cf' }], f: { k: 'zori', s: 'b', r: 'r' }, d: [{ hem: 0.36, back: 0.32, out: [0.1, 0.07, 0.11], open: [-6, 24], turn: 24, pleats: 11, deep: 0.02 }], s: [{ y0: 1.16, y1: 0.93, r: [0.006, 0.06], pleats: 6, deep: 0.006, drop: 0.1 }], g: [{ y0: 0.945, y1: 1.075, c: '#c22a46', rolls: 4, out: 0.014, knot: 178, tail: 0.34 }], line: '#c8a8a8', no: 'ex_sash beltcord' },
  garo: { l: ['slim', { c: '#2c3038' }], f: { k: 'plate', c: '#8a92a0', r: '#c8d0dc', toe: 'square', top: 0.3 } },
  mika: { l: ['tight', { c: 'c' }], f: { k: 'heel', c: '#2a2460', r: 't', top: 0.52 }, no: 'greave' },
  oda: { cut: COAT, l: ['loose', { c: '#33261c' }], f: { k: 'zori', s: '#c9a868', r: 'b', sock: 'h' }, d: [{ hem: 0.42, back: 0.36, out: [0.1, 0.07, 0.12], pleats: 13, deep: 0.03, gather: 0.45, edge: 'torn', tear: 0.06 }], s: [{ y0: 1.3, y1: 1.05, r: [0.014, 0.055], pleats: 7, deep: 0.008, drop: 0.05 }], g: [{ y0: 0.95, y1: 1.05, c: '#ecd9a4', rolls: 3, out: 0.008, knot: -8, tail: 0.32 }], no: 'ex_sash beltcord', line: '#8a4a1a' },
  convergence: { l: ['slim', { c: '#0c0914' }], f: { k: 'plate', c: '#17122a', r: 'x', top: 0.32 }, d: [{ from: 'neck', hem: 0.26, back: 0.1, out: [0.08, 0.05, 0.15], open: [24, 46], pleats: 16, deep: 0.03, edge: 'torn', tear: 0.2 }], w: { wide: 1.05, dip: 0.08, rolls: 4, torn: 1 }, h: { corner: 1.4, brow: 1.2, low: 0.7 }, no: 'head_hood', line: '#3a1a6a' },
  vex: { l: ['straight', { c: '#23212c' }], f: { k: 'work', c: '#d8303c', c2: '#3f7fd8', r: '#c3ccd8', s: 'k', lace: 'w', top: 0.3 }, no: 'greave' },
  zara: { cut: COAT, l: ['slim', { c: '#17151c' }], f: { k: 'heel', c: '#17151c', r: 'g', top: 0.36 }, d: [{ hem: 0.3, back: 0.16, out: [0.08, 0.02, 0.13], open: [78, 112], pleats: 7, deep: 0.018 }], line: 'g', no: '' },
  coda: { cut: COAT, l: ['tight', { c: '#fbf4f8' }], f: { k: 'heel', c: '#f15bb5', r: 'w', top: 0.2, bow: 'w' }, d: [{ hem: 0.68, back: 0.66, out: [0.17, 0.15, 0.16], pleats: 15, deep: 0.03, gather: 0.3, even: 1, loose: 0.4 }, { hem: 0.645, back: 0.625, out: [0.13, 0.11, 0.12], pleats: 17, deep: 0.022, gather: 0.2, even: 1, loose: 0.35, lift: -0.012, dye: '#fff0f8' }], line: '#a82a78', no: '' },
  vesna: { cut: COAT, l: ['slim', { c: '#1a0a10' }], f: { k: 'heel', c: '#17070c', r: 'r', top: 0.44 }, d: [{ hem: 0.1, back: 0.04, out: [0.14, 0.07, 0.21], open: [4, 32], pleats: 13, deep: 0.028 }], line: '#b8101e', no: 'tasset' },
  apis: { l: ['slim', { c: '#1d1b1d' }], f: { k: 'boot', c: '#e0901a', r: '#fff1b8', top: 0.24, cuff: 'pad', lace: 'k' }, no: 'greave' },
  hex: { cut: COAT, l: ['slim', { c: '#121c2c' }], f: { k: 'wrap', c: '#4a608a', s: 'k', top: 0.34 }, d: [{ hem: 0.2, back: 0.14, out: [0.08, 0.06, 0.12], open: [-8, 22], turn: 20, pleats: 13, deep: 0.024, edge: 'torn', tear: 0.08 }, { from: 'neck', hem: 0.4, back: 0.2, out: [0.07, 0.05, 0.14], open: [30, 52], pleats: 15, deep: 0.028, edge: 'torn', tear: 0.13 }], w: { wide: 1.05, dip: 0.08, rolls: 4 }, h: { corner: 1.6, low: 1.95, brow: 1.2 }, no: 'head_hood', hem: ['x', 0.008], line: '#0d1524' },
  lux: { l: ['tight', { c: '#2f52c4' }], f: { k: 'heel', c: '#f0b43a', r: 'w', top: 0.48 }, no: 'greave' },
  fumi: { l: ['baggy', { c: '#565864' }], f: { k: 'work', c: '#2c2a30', r: 'g', s: 'k', lace: '#8a8a94', top: 0.28 }, no: 'greave' },
  slick: { l: ['loose', { c: '#17302a' }], f: { k: 'flat', c: '#8fe05a', s: '#6ac040', r: '#b8f07a', top: 0.13 }, no: '' },
  kova: { m: { tiers: 4, n: 38, from: 0.02, step: 0.13, len: 0.38, lift: 0.028, fur: 1, open: 38, fat: 1.1, c: '#f8f0e0', c2: '#e6dcc8' }, l: ['baggy', { c: '#a08c68' }], f: { k: 'wrap', c: '#4a3a30', s: 'b', top: 0.26 }, no: 'knee' },
  hart: { cut: COAT, l: ['breeches', { c: '#24341a' }], f: { k: 'tall', c: '#241c18', r: 'b', top: 0.45 }, d: [{ hem: 0.5, back: 0.46, out: [0.09, 0.06, 0.11], open: [2, 14], pleats: 9, deep: 0.014, loose: 0.4 }], g: [{ y0: 0.985, y1: 1.045, c: 'b', buckle: 'g' }], no: 'ex_belt greave tasset', line: '#1c3a24' },
  elixa: { cut: COAT, l: ['slim', { c: '#3a2a5a' }], f: { k: 'rain', c: '#9b5de5', r: 'w', s: '#4a2a80' }, d: [{ hem: 0.3, back: 0.25, out: [0.11, 0.07, 0.13], open: [4, 24], pleats: 10, deep: 0.018 }], line: '#b99be8', no: '' },
  tor: { l: ['slim', { c: '#26364a' }], f: { k: 'plate', c: '#4a6c98', r: '#9fc0e8', toe: 'square', top: 0.3 } },
  opal: { l: ['straight', { c: '#f09ac8' }], f: { k: 'boot', c: '#f4f1fa', r: 't', top: 0.24, spike: 'x' }, g: [{ y0: 0.965, y1: 1.055, c: 't', rolls: 3 }], no: 'ex_sash greave' },
  taro: { l: ['loose', { c: '#1d1c20', end: 0.12 }], f: { k: 'bare', c: 'h' } },
  rue: { l: ['flare', { c: '#e0505a' }], f: { k: 'heel', c: '#2c161c', r: 'w', top: 0.2 }, no: '' },
  mako: { l: ['straight', { c: '#3a404c', wide: 1.2, end: 0.3 }], f: { k: 'space', c: '#f28420', r: '#e4e2ee', s: '#3a404c' } },
  sora: { cut: COAT, l: ['slim', { c: '#1d2440' }], f: { k: 'rain', c: '#f4f1ea', r: '#ff5a8a', s: '#3a4a80', wide: 0.014, straps: [[0.17, '#ff5a8a']], buckle: 's', top: 0.28 }, d: [{ hem: 0.62, back: 0.58, out: [0.17, 0.14, 0.17], open: [1, 5], pleats: 11, deep: 0.018, curve: 0.95, loose: 0.4 }], w: { wide: 1.02, low: 0.018, dip: 0.07, rolls: 2 }, line: '#2b4aa0', no: 'ex_belt' },
  ryo: { cut: 0.98, l: ['hakama', { c: '#1d1c22' }], f: { k: 'zori', s: 'b', r: 'k' }, d: [{ hem: 0.83, back: 0.81, out: [0.045, 0.03, 0.04], open: [-8, 2], pleats: 8, deep: 0.009, loose: 0.25 }], g: [{ y0: 0.965, y1: 1.045, c: 'k', rolls: 2, knot: 0, tail: 0.3 }], s: [{ y0: 1.24, y1: 1.06, r: [0.012, 0.03], pleats: 6, deep: 0.005, roll: 0.045 }], no: 'ex_belt ex_sash greave' },
  itsuki: { cut: COAT, l: ['slim', { c: '#2c2a38' }], f: { k: 'tall', c: '#1a1420', r: 'r', top: 0.45, straps: [[0.15, '#3a2a34'], [0.24, '#3a2a34'], [0.33, '#3a2a34']], buckle: 's' }, d: [{ hem: 0.13, back: 0.04, out: [0.24, 0.08, 0.3], open: [4, 46], pleats: 12, deep: 0.034, curve: 1.3, loose: 0.8 }], line: '#c41636', no: 'greave' },
  itsuki2: { cut: COAT, l: ['slim', { c: '#241c34' }], f: { k: 'tall', c: '#17101f', r: 't', top: 0.45, straps: [[0.15, '#3a2a4a'], [0.24, '#3a2a4a'], [0.33, '#3a2a4a']], buckle: 's' }, d: [{ hem: 0.14, back: 0.04, out: [0.24, 0.08, 0.3], open: [4, 46], pleats: 12, deep: 0.034, curve: 1.3, edge: 'points', tear: 0.12, loose: 0.8 }], line: '#7a2ad0', no: 'greave' },
};
const DONE = new Map();
// this hero's own clothes, sewn once. kind: whose body (tailor.js FIG); bones: the names of the skeleton's joints in order; ink: a letter or #hex to a colour
//   cloth: what the painted costume covers (trousers, skirts, cloaks, sleeves); dyed: what has its own colours (boots, belts); pants: the trousers' colour;
//   closed: above this height a leg under a closed skirt is dyed like the skirt, so that a thigh that presses through it reads as the cloth lying over it;
//   girth(y): how far a dressed leg stands off its middle; depth(y, side): the same for a skirt; hem, line, cut: see above; no: a set of words
const BUCKLE = { kael: 'g', pyra: 'k', maren: 'g', nami: 'g', elixa: 'g', itsuki: 'g', itsuki2: 'g' };
export function clothesFor(hero, kind, bones, ink) {
  const id = hero.id + '|' + kind + (hero.shade ? '*' : ''); if (DONE.has(id)) return DONE.get(id); let W = WEAR[hero.id]; if (!W) { DONE.set(id, null); return null; }
  // a belt over a coat is sewn with it, so that the coat never comes through
  if (!W.g && (W.d || []).some((o) => !o.from) && (hero.look.extras || []).includes('belt') && !/ex_belt/.test(W.no || '')) W = Object.assign({}, W, { g: [{ y0: 0.984, y1: 1.048, c: 't', buckle: BUCKLE[hero.id] || 's' }], no: (W.no || '') + ' ex_belt' });
  const bone = (n) => bones.indexOf(n), P = new Cut(), D = new Cut(), seed = seedOf(hero.id), own = (o, i = 0) => Object.assign({ seed: seed + i * 977 }, o);
  const shoes = boots(D, kind, bone, own(W.f), ink), legs = trousers(P, kind, bone, own(Object.assign({ cut: W.l[0] }, W.l[1])), shoes.top || 0.12), long = (W.d || []).map((o, i) => { const c = o.dye ? ink(o.dye) : null; return drape(c ? D : P, kind, bone, own(o, i + 1), c); });
  // where the outside of the skirt is, for the ends of a sash that hang over it
  const over = (a, y) => { let m = null; for (const q of long) { const p = q.spotAt(a, y); if (p && (!m || p[2] > m[2])) m = p; } return m; };
  if (W.w) cowl(W.w.c ? D : P, kind, bone, own(W.w, 5), W.w.c ? ink(W.w.c) : null); if (W.h) hood(P, kind, bone, own(W.h, 21)); if (W.n) collar(W.n.c ? D : P, kind, bone, W.n, W.n.c ? ink(W.n.c) : null); (W.m ? [].concat(W.m) : []).forEach((o, i) => mantle(D, kind, bone, own(o, 3 + i * 30), ink(o.c), ink(o.c2 || o.c))); (W.s || []).forEach((o, i) => sleeves(o.dye ? D : P, kind, bone, own(o, 7 + i), o.dye ? ink(o.dye) : null)); (W.g || []).forEach((o, i) => girdle(D, kind, bone, own(o, 11 + i), ink, over));
  const skirt = long.find((q, i) => !W.d[i].dye), band = (h) => (h ? new THREE.Vector4(...ink(h[0]).toArray(), h[1]) : null);
  const out = { skirtAt: long.length ? over : null, cloth: P.make(false), dyed: D.make(true), pants: W.l[1].c, legEnd: legs.y0, over: !legs.tucked, open: shoes.open || legs.y0 > 0.5, bootTop: shoes.top, cut: W.cut || ((W.w && !W.w.wound) || (W.d || []).some((o) => o.from === 'neck') ? COAT : 0), cloak: (W.d || []).some((o) => o.from), cape: (W.d || []).some((o) => o.from === 'back'), closed: (W.d || []).reduce((m, o) => (!o.from && !o.open && !o.dye && o.hem < 0.56 ? Math.max(m, Math.max(o.hem, o.back ?? o.hem) + (o.edge ? (o.tear ?? 0.08) * 1.2 : 0) + 0.06) : m), 0), skirted: !!skirt, hood: !!W.h, hem: skirt ? skirt.hem : null, band: band(W.hem), bandD: band(W.hemD), line: W.line ? ink(W.line) : null, no: new Set((W.no || '').split(' ').filter(Boolean)), depth: (y, side) => { let d = 0; long.forEach((q, i) => { if (!W.d[i].dye && y < q.y0 - 0.02 && y > q.hem) d = Math.max(d, q.depthAt(y, side)); }); return d; },
    // how thick a dressed leg is at the hip, the knee and the ankle: a long skirt is held off it by that much
    legs: [[0.7, 0.84], [0.44, 0.6], [0.24, 0.42]].map(([a, b]) => { let m = 0; for (let y = a; y <= b; y += 0.02) m = Math.max(m, ...legs.girth(Math.max(y, legs.y0))); return m + (stout(kind) ? 0.03 : 0.016) + (W.l[0] === 'hakama' ? 0.024 : 0); }),
    girth: (y) => (y < shoes.top - 0.01 && (legs.tucked || y < legs.y0) ? shoes.girth(y) : legs.girth(y)) };
  DONE.set(id, out); return out;
}
export { WEAR as CLOTHES };
