// props.js (2026-12-23): the objects the skills throw, drop and raise, each modelled as the real thing: a longsword with a
// guard and a pommel, a temple bell with its bosses, a pocket watch whose hands turn, a hand with five jointed fingers.
// They were a few boxes and cones each. Built with skinkit.js, so one object is two draw calls (the thing and its ink).
// prop(shape, col) returns a Group about 1 m across that faces +Z (upright things stand along +Y); col.hero, col.slot and
// col.name, when known, pick the hero's own version: Dyna's grenade is not her rocket, Kiri's star is paper.
import * as THREE from 'three';
import { DETAIL, Skin, SKIN, PLAIN, GLOSS, GLOW, METAL, WOOD, GEM, hide, body, mixc } from './skinkit.js';
import { mat as energy, GEO, mesh, TIME } from './energy.js';

const S0 = Math.sin, C0 = Math.cos, PI = Math.PI, TAU = PI * 2, sat = (v) => Math.max(0, Math.min(1, v)), cache = new Map(), once = (n, f) => { const k = DETAIL.k < 1 ? n + '~' : n; if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const lt = (c, k) => mixc(c, 0xffffff, k), dk = (c, k) => mixc(c, 0x08060c, k), NIGHT = 0x14121a, STEEL = 0xc6cedb, IRON = 0x6b7280, GOLD = 0xe9b83c, BRASS = 0xc9973a, BRONZE = 0xb07a2c, OAK = 0x8a5a32, LEATHER = 0x5a3a26, BONE = 0xf0e9d6, CREAM = 0xf7efdc;
const seeded = (n) => { let s = n * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
const styleOf = (c) => (c.hero && c.hero.style) || '', skinOf = (c) => (c.hero && c.hero.look && c.hero.look.skin) || '#d9a47c', clothOf = (c) => (c.hero && c.hero.look && c.hero.look.cloth) || c[2] || '#444a5a', trimOf = (c) => (c.hero && c.hero.look && c.hero.look.trim) || GOLD;

// ───────── outlines for plates ─────────
const circ = (r, n = 26, x = 0, y = 0, sx = 1, sy = 1) => Array.from({ length: n }, (_, i) => [x + C0(i / n * TAU) * r * sx, y + S0(i / n * TAU) * r * sy]);
const starO = (n, R, r, a0 = PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i / (n * 2) * TAU, q = i % 2 ? r : R; return [C0(a) * q, S0(a) * q]; });
const smooth = (P, sub = 4) => { const n = P.length, out = []; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n]; for (let k = 0; k < sub; k++) { const t = k / sub; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } return out; };
const rrect = (w, h, r, n = 4) => { const out = []; for (const [sx, sy, a] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let i = 0; i <= n; i++) { const t = a + i / n * PI / 2; out.push([sx * (w / 2 - r) + C0(t) * r, sy * (h / 2 - r) + S0(t) * r]); } return out; };
const gearO = (n, R, d, k = 0.52) => { const out = []; for (let i = 0; i < n; i++) for (const [f, r] of [[0, R - d], [0.14, R], [k - 0.02, R], [k + 0.12, R - d]]) { const a = (i + f) / n * TAU; out.push([C0(a) * r, S0(a) * r]); } return out; };
// a crescent: the outer edge of radius R from angle a0 to a1, the inner one bulging w at the middle
const cresO = (R, w, a0, a1, n = 18) => { const o = [], q = []; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t; o.push([C0(a) * R, S0(a) * R]); if (i && i < n) { const r = R - w * S0(t * PI) ** 0.75; q.push([C0(a) * r, S0(a) * r]); } } return [...o, ...q.reverse()]; };
const SUIT = { heart: smooth([[0, 0.07], [0.055, 0.125], [0.115, 0.09], [0.105, 0.01], [0.0, -0.12], [-0.105, 0.01], [-0.115, 0.09], [-0.055, 0.125]], 3), diamond: [[0, 0.14], [0.09, 0], [0, -0.14], [-0.09, 0]], spade: smooth([[0, 0.14], [0.06, 0.06], [0.115, -0.02], [0.08, -0.075], [0.022, -0.05], [0.045, -0.13], [-0.045, -0.13], [-0.022, -0.05], [-0.08, -0.075], [-0.115, -0.02], [-0.06, 0.06]], 2), club: smooth([[0, 0.14], [0.055, 0.1], [0.045, 0.035], [0.11, 0.04], [0.115, -0.03], [0.07, -0.07], [0.02, -0.035], [0.045, -0.13], [-0.045, -0.13], [-0.02, -0.035], [-0.07, -0.07], [-0.115, -0.03], [-0.11, 0.04], [-0.045, 0.035], [-0.055, 0.1]], 2) };

// ───────── moving parts ─────────
const Z1 = new THREE.Vector3(0, 0, 1), QQ = new THREE.Quaternion(), WHEEL = new THREE.Vector3(0.7, 0.6, -0.4).normalize();      // a flying disc turns in a tilted plane that holds its path, so it is seen as a disc from behind and from the side
const spinner = (rate, axis = WHEEL, bone = 'o') => { const Q0 = new THREE.Quaternion().setFromUnitVectors(Z1, axis); return (t, B) => B[bone].quaternion.copy(Q0).multiply(QQ.setFromAxisAngle(Z1, t * rate)); };
const tumble = (rx, ry, rz) => (t, B) => B.o.rotation.set(t * rx, t * ry, t * rz);
// a row of bones for something that streams: n bones from p along d; the wave runs down them
const row = (S, name, n, p, d, up) => { for (let i = 0; i < n; i++) S.bone(name + i, p[0] + d[0] * i, p[1] + d[1] * i, p[2] + d[2] * i, up); return (u) => { const f = sat(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), k = f - i; return { [name + i]: 1 - k, [name + (i + 1)]: k }; }; };
const stream = (B, name, n, t, ax, ay, rate, lag, grow = 1) => { for (let i = 0; i < n; i++) { const b = B[name + i], r = b.userData.rest, g = Math.min(1, i / (n - 1) * 1.6) ** grow, q = t * rate - i * lag; b.position.set(r.x + S0(q) * ax * g, r.y + S0(q * 0.8 + 1.3) * ay * g, r.z); b.rotation.set(-C0(q * 0.8 + 1.3) * ay * g * 2, -C0(q) * ax * g * 2, C0(q) * 0.35 * g); } };

// ───────── see-through and swirling skins ─────────
// glass: only its rim, a window of light and a faint tint are there. o: a how strong the tint, rim, film (soap colours)
const glass = (c, o = {}) => { const C = new THREE.Color(...mixc(c, c, 0)), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, uniforms: { uC: { value: C }, uOp: { value: 1 }, uA: { value: o.a ?? 0.14 }, uF: { value: o.film || 0 }, uT: TIME }, vertexShader: 'varying vec3 vN, vE, vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: `varying vec3 vN, vE, vP; uniform vec3 uC; uniform float uOp, uA, uF, uT;
  void main(){ vec3 n = normalize(vN), e = normalize(vE); float r = 1.0 - max(dot(n, e), 0.0), k = smoothstep(0.62, 0.72, r) * 0.55 + smoothstep(0.86, 0.9, r) * 0.45; vec3 c = mix(uC, vec3(1.0), 0.45 * k);
    if (uF > 0.0) c = mix(c, 0.6 + 0.4 * cos(6.28 * (r * 1.3 + vP.y * 0.6 + uT * 0.15 + vec3(0.0, 0.33, 0.67))), uF * smoothstep(0.35, 0.8, r));
    vec2 q = n.xy - vec2(-0.42, 0.46); float w = step(abs(q.x + q.y * 0.35), 0.13) * step(abs(q.y), 0.17) * step(0.018, abs(q.x + q.y * 0.35 + 0.02)); float w2 = step(length(n.xy - vec2(0.45, -0.5)), 0.09);
    gl_FragColor = vec4(mix(c, vec3(1.0), max(w, w2)), uOp * max(max(uA, k), max(w * 0.95, w2 * 0.7))); }` }); Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: (v) => { m.uniforms.uOp.value = v; } }); m.userData.glass = true; return m; };
// a whirl on a flat disc (uv from the middle): a rift, or the light falling into a black hole. o.hole: the radius left open
const whirl = (c, o = {}) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(...mixc(c, c, 0)) }, uD: { value: new THREE.Color(...mixc(o.deep ?? 0x0a0414, o.deep ?? 0x0a0414, 0)) }, uOp: { value: 1 }, uH: { value: o.hole || 0 }, uT: TIME }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vP; uniform vec3 uC, uD; uniform float uOp, uH, uT;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ float r = length(vP), a = atan(vP.y, vP.x); if (r < uH) discard; float s = a * 0.955 + log(r + 0.08) * 3.4 + uT * 2.6, v = 0.5 + 0.5 * sin(s * 3.0 + n(vec2(s * 1.4, r * 5.0)) * 3.2); v = v * 0.75 + n(vec2(r * 9.0 + uT * 1.5, s)) * 0.4; ${o.hole ? 'v *= smoothstep(1.0, 0.72, r); v += smoothstep(uH + 0.11, uH, r) * 0.6; if (v < 0.42) discard;' : ''}
    vec3 c = v > 0.86 ? mix(uC, vec3(1.0), 0.75) : v > 0.6 ? uC : v > 0.44 ? mix(uD, uC, 0.42) : uD; ${o.hole ? '' : 'c = mix(c, vec3(1.0), step(0.992, h(floor(vP * 60.0))));'} gl_FragColor = vec4(c, uOp); }` }); Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: (v) => { m.uniforms.uOp.value = v; } }); m.userData.whirl = true; return m; };
const add = (B, bone, geo, m, p, s, r = [0, 0, 0], order = 3) => { const o = mesh(geo, m, order); o.position.set(...p); o.scale.set(...(Array.isArray(s) ? s : [s, s, s])); o.rotation.set(...r); (B[bone] || B).add(o); return o; };
const FL = (c) => Object.assign([...c], { dark: c.dark });

// something flat that holds the z axis (a fin, a flight, a barb), turned round it
const fin = (S, roll, fn) => S.at([0, 0, 0], [0, 0, roll], 1, () => S.at([0, 0, 0], [0, PI / 2, 0], 1, fn));

// ───────── blades ─────────
function swordDef(A) {      // a knight's longsword: a fuller that glows, a guard with turned ends, a wire-bound grip, a wheel pommel
  const S = new Skin(); S.bone('o', 0, 0, 0);
  S.at([0, 0, 0], [0, PI / 2, 0], 1, () => { S.plate([[-0.94, 0.002], [-0.84, 0.062], [-0.4, 0.078], [0.06, 0.086], [0.06, -0.086], [-0.4, -0.078], [-0.84, -0.062]], 0.018, { bevel: 0.034, tag: METAL, c: (k) => (k ? 0xf4f8ff : STEEL), w: 'o' }); S.plate([[-0.7, 0.004], [-0.5, 0.015], [0.03, 0.018], [0.03, -0.018], [-0.5, -0.015], [-0.7, -0.004]], 0.021, { bevel: 0.002, tag: GLOW, c: A, ink: 0 }); });
  S.tube([[0, 0.3, -0.03, 0.03, 0.036, 'o'], [0, 0.24, -0.075, 0.028, 0.024, 'o'], [0, 0, -0.085, 0.04, 0.038, 'o'], [0, -0.24, -0.075, 0.028, 0.024, 'o'], [0, -0.3, -0.03, 0.03, 0.036, 'o']], { n: 8, sub: 3, c: GOLD, tag: METAL }); S.ball(0, 0, -0.082, 0.05, 0.034, 0.034, { c: A, tag: GEM });
  S.tube(Array.from({ length: 9 }, (_, i) => [0, 0, -0.12 - i * 0.032, i % 2 ? 0.026 : 0.031, i % 2 ? 0.03 : 0.036, 'o']), { n: 8, sub: 1, c: (u) => (Math.floor(u * 8.99) % 2 ? GOLD : LEATHER), tag: PLAIN }); S.at([0, 0, -0.43], [0, PI / 2, 0], 1, () => S.lathe([[-0.035, 0.03], [-0.028, 0.06], [0, 0.068], [0.028, 0.06], [0.035, 0.03]], { axis: 'z', c: GOLD, tag: METAL, n: 14 })); S.balls(0.034, 0, -0.43, 0.012, 0.03, 0.03, { c: A, tag: GEM, ink: 0.4 });
  return S.done();
}
function kunaiDef(o) {      // a leaf of dark steel, a wrapped grip, a ring, and a strip of cloth that streams
  const S = new Skin(); S.bone('o', 0, 0, 0); const w = row(S, 'c', 5, [0, 0, -0.44], [0, 0, -0.13], 'o');
  S.tube([[0, 0, -0.07, 0.03, 0.02, 'o'], [0, 0, 0.0, 0.052, 0.024, 'o'], [0, 0, 0.13, 0.12, 0.026, 'o'], [0, 0, 0.56, 0.002, 0.002, 'o']], { n: 4, sub: 1, hard: true, c: o.blade, tag: METAL }); S.tube(Array.from({ length: 7 }, (_, i) => [0, 0, -0.07 - i * 0.045, 0.026 + (i % 2) * 0.007, 0.026 + (i % 2) * 0.007, 'o']), { n: 8, sub: 1, c: (u) => (Math.floor(u * 6.99) % 2 ? o.wrap : NIGHT) }); S.ring([0, 0, -0.41], 0.055, 0.014, 0.014, { axis: 'x', m: 14, n: 6, c: o.blade, tag: METAL, w: 'o' });
  S.sheet(8, 2, (u, v) => [(v - 0.5) * (0.12 - 0.05 * u) + S0(u * 5) * 0.03, S0(u * 4) * 0.04, -0.45 - u * 0.52], { c: (u, v) => (u > 0.86 ? lt(o.cloth, 0.4) : o.cloth), w: (u) => w(u), tag: PLAIN });
  return S.done((t, B) => { stream(B, 'c', 5, t, 0.1, 0.07, 14, 0.9); B.o.rotation.z = t * 9; });
}
function needleDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'blood') { S.tube([[0, 0, -0.5, 0.004, 0.004], [0, 0, -0.32, 0.03, 0.03], [0, 0, -0.12, 0.05, 0.05], [0, 0, 0.16, 0.03, 0.03], [0, 0, 0.55, 0.002, 0.002]], { n: 7, sub: 2, c: 0xc4121c, tag: GEM }); for (const [x, y, z, r] of [[0.05, 0.03, -0.56, 0.024], [-0.04, -0.03, -0.64, 0.018], [0.02, -0.05, -0.74, 0.013]]) S.ball(x, y, z, r, r, r * 1.7, { c: 0xb00f18, tag: GLOSS, n: 6, ink: 0.6 }); }
  else if (k === 'pin') { S.tube([[0, 0, -0.42, 0.021, 0.021], [0, 0, 0.3, 0.019, 0.019], [0, 0, 0.52, 0.001, 0.001]], { n: 8, sub: 1, c: STEEL, tag: METAL }); S.ball(0, 0, -0.47, 0.13, 0.13, 0.13, { c: A, tag: GLOSS, n: 14, sub: 2 }); S.ball(0.05, 0.06, -0.44, 0.03, 0.03, 0.03, { c: 0xffffff, tag: GLOW, n: 7, ink: 0 }); S.ring([0, 0, -0.33], 0.026, 0.014, 0.02, { c: NIGHT, m: 10, n: 5 }); }
  else { S.tube([[0, 0, -0.5, 0.012, 0.02], [0, 0, -0.4, 0.014, 0.036], [0, 0, -0.28, 0.018, 0.02], [0, 0, 0.1, 0.017, 0.017], [0, 0, 0.55, 0.001, 0.001]], { n: 6, sub: 2, c: k === 'thread' ? 0xe6ecf6 : lt(A, 0.35), tag: k === 'thread' ? METAL : GLOW }); if (k === 'thread') { S.ball(0, 0, -0.41, 0.017, 0.012, 0.05, { c: NIGHT, tag: PLAIN, ink: 0 }); S.tube(Array.from({ length: 9 }, (_, i) => [S0(i * 0.9) * 0.05 * i / 8, C0(i * 1.1) * 0.05 * i / 8, -0.42 - i * 0.075, 0.007, 0.007]), { n: 4, sub: 2, c: A, tag: GLOW, ink: 0.4 }); } }
  return S.done();
}
function spearDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'bone') {      // a lance: a long tusk cut like a drill, broad a third of the way along and thin at both ends, a crown of ribs where it is broadest. (With a tail of vertebrae it was a spine lying on their back, its point the wrong way; with a cup at the hand the cup hid it)
    const R = (u) => 0.060 * Math.min(1, 0.28 + u * 2.6) * (1 - u) ** 0.7 * 1.25 + 0.003, D = 0x8f7a52, L = 1.62, Z0 = -0.62;
    S.tube(Array.from({ length: 16 }, (_, i) => { const u = i / 15; return [0, 0, Z0 + u * L, R(u) * 0.8, R(u) * 0.8]; }), { n: 10, sub: 2, c: D, tag: PLAIN });
    for (const a0 of [0, PI]) S.tube(Array.from({ length: 53 }, (_, i) => { const u = i / 52, a = a0 + u * TAU * 7, r = R(u); return [C0(a) * r * 0.86, S0(a) * r * 0.86, Z0 + u * (L - 0.03), r * 0.42 + 0.004, r * 0.36 + 0.004]; }), { n: 6, sub: 1, c: BONE, tag: PLAIN, ink: 0.6 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; S.spike([C0(a) * 0.06, S0(a) * 0.06, -0.06], [C0(a) * 0.14, S0(a) * 0.14, -0.26], 0.018, { c: BONE, tag: PLAIN, bend: [C0(a) * 0.04, S0(a) * 0.04, 0.03] }); }
    return S.done();
  }
  S.tube([[0, 0, -1.0, 0.022, 0.022], [0, 0, 0.45, 0.022, 0.022]], { n: 8, sub: 6, c: 0x7a3226, tag: WOOD }); for (const z of [-1.0, -0.55, 0.12, 0.42]) S.lathe([[z - 0.03, 0.03], [z, 0.036], [z + 0.03, 0.03]], { axis: 'z', n: 10, c: GOLD, tag: METAL });
  S.lathe([[0.42, 0.034], [0.5, 0.045], [0.6, 0.03]], { axis: 'z', n: 10, c: GOLD, tag: METAL }); S.at([0, 0, 0], [0, PI / 2, 0], 1, () => S.plate([[-1.06, 0.001], [-0.9, 0.07], [-0.72, 0.105], [-0.6, 0.075], [-0.56, 0.02], [-0.56, -0.02], [-0.6, -0.075], [-0.72, -0.105], [-0.9, -0.07]], 0.024, { bevel: 0.05, tag: METAL, c: (q) => (q ? 0xf6f9ff : STEEL) }));
  for (const s of [1, -1]) S.at([0, 0, 0.54], [0, PI / 2, 0], [1, s, 1], () => S.plate(smooth([[0.04, 0.03], [-0.04, 0.05], [-0.12, 0.17], [-0.17, 0.2], [-0.05, 0.19], [0.03, 0.1]], 2), 0.014, { bevel: 0.014, tag: METAL, c: GOLD })); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; S.spike([C0(a) * 0.03, S0(a) * 0.03, 0.42], [C0(a) * 0.13, S0(a) * 0.13, 0.2], 0.03, { c: i % 2 ? A : dk(A, 0.25), tag: PLAIN, flat: 0.6, bend: [C0(a) * 0.03, S0(a) * 0.03, 0.02] }); }
  return S.done();
}
function arrowDef(A) {
  const S = new Skin(); S.bone('o', 0, 0, 0); S.tube([[0, 0, -0.5, 0.014, 0.014], [0, 0, 0.42, 0.014, 0.014]], { n: 7, sub: 4, c: 0xc79a5c, tag: WOOD }); S.lathe([[-0.53, 0.019], [-0.47, 0.019]], { axis: 'z', n: 7, c: NIGHT });
  for (let k = 0; k < 2; k++) fin(S, k * PI / 2, () => S.plate([[-0.68, 0.001], [-0.5, 0.062], [-0.4, 0.105], [-0.42, 0.045], [-0.36, 0.016], [-0.36, -0.016], [-0.42, -0.045], [-0.4, -0.105], [-0.5, -0.062]], 0.011, { bevel: 0.026, tag: k ? METAL : GLOW, c: k ? GOLD : lt(A, 0.35) }));
  for (let k = 0; k < 3; k++) fin(S, k * TAU / 3 + 0.5, () => S.plate([[0.18, 0.012], [0.24, 0.085], [0.44, 0.105], [0.5, 0.09], [0.45, 0.012]], 0.005, { bevel: 0.003, c: k ? A : 0xfffbe8 }));
  return S.done((t, B) => { B.o.rotation.z = t * 14; });
}
function bladeDef(k, A, D) {      // a crescent that flies belly first: a keen pale edge, a dark spine
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'scythe') {      // Vesna's: a haft, and a long curved blade the colour of blood
    S.tube([[0, -0.62, -0.1, 0.026, 0.026], [0, 0, -0.02, 0.024, 0.024], [0, 0.6, -0.12, 0.024, 0.024]], { n: 8, sub: 5, c: 0x2b1a20, tag: WOOD }); for (const y of [-0.6, -0.1, 0.35]) S.lathe([[y - 0.03, 0.034], [y, 0.04], [y + 0.03, 0.034]], { n: 9, p: [0, 0, -0.05], c: 0x8a1f2c, tag: METAL });
    S.at([0, 0.58, -0.1], [0, -PI / 2, 0], 1, () => { const o = [], q = []; for (let i = 0; i <= 14; i++) { const s = i / 14, a = PI * 0.62 - s * 2.0; o.push([-0.1 + C0(a) * 0.5 + 0.32, -0.42 + S0(a) * 0.52]); if (i < 14) q.push([-0.1 + C0(a) * (0.5 - 0.17 * (1 - s) ** 0.6) + 0.32, -0.42 + S0(a) * (0.52 - 0.17 * (1 - s) ** 0.6)]); } S.plate([...o, ...q.reverse()], 0.016, { bevel: 0.035, tag: METAL, c: (q2) => (q2 ? 0xffc4c4 : 0xb3141f) }); });
    return S.done((t, B) => { B.o.rotation.x = t * 16; });
  }
  S.at([0, 0, -0.42], [0, -PI / 2, 0], 1, () => { S.plate(cresO(0.62, 0.3, -1.45, 1.45), 0.05, { bevel: 0.036, smooth: true, tag: k === 'dark' ? PLAIN : GEM, c: (q) => (q ? lt(A, k === 'dark' ? 0.35 : 0.5) : k === 'dark' ? 0x120e1c : A) }); S.plate(cresO(0.5, 0.13, -1.15, 1.15, 14), 0.062, { bevel: 0.02, smooth: true, tag: PLAIN, c: k === 'dark' ? 0x2a2440 : D, ink: 0 }); });
  return S.done();
}
function shurikenDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'paper') { for (let i = 0; i < 4; i++) S.at([0, 0, 0], [0, 0, i * PI / 2], 1, () => { S.plate([[0.0, 0.0], [0.17, 0.0], [0.17, 0.17], [0.02, 0.52]], 0.022, { bevel: 0.03, c: i % 2 ? A : 0xfffaf2, tag: SKIN }); S.plate([[0, 0], [0.17, 0.17], [0, 0.17]], 0.03, { bevel: 0.008, c: i % 2 ? dk(A, 0.18) : 0xe9e0d6, tag: SKIN, ink: 0 }); }); return S.done(spinner(20)); }
  if (k === 'giant') { for (let i = 0; i < 4; i++) S.at([0, 0, 0], [0, 0, i * PI / 2], 1, () => { S.plate(smooth([[0.06, 0.07], [0.2, 0.13], [0.42, 0.1], [0.62, -0.06], [0.44, -0.035], [0.22, -0.055], [0.07, -0.06]], 3), 0.022, { bevel: 0.034, tag: METAL, c: (q) => (q ? 0xf4f8ff : 0x7f8a9c) }); S.lathe([[-0.03, 0.02], [0.03, 0.02]], { axis: 'z', n: 7, p: [0.21, 0.035, 0], c: GOLD, tag: METAL }); }); S.ring([0, 0, 0], 0.095, 0.036, 0.034, { m: 22, c: 0x4a5262, tag: METAL }); S.ring([0, 0, 0], 0.095, 0.012, 0.042, { m: 22, c: A, tag: GLOW, ink: 0 }); return S.done(spinner(20)); }
  S.plate(starO(4, 0.52, 0.13), 0.022, { bevel: 0.055, holes: [circ(0.05, 12)], tag: METAL, c: (q) => (q ? 0xe8eef8 : 0x3a3f4e) }); S.ring([0, 0, 0], 0.075, 0.014, 0.027, { m: 16, n: 6, c: A, tag: GLOW, ink: 0.4 }); return S.done(spinner(22));
}

// ───────── things to throw ─────────
function bulletDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'rocket') {
    S.lathe([[-0.42, 0.1], [-0.36, 0.13], [0.16, 0.13], [0.3, 0.115], [0.42, 0.075], [0.5, 0.02]], { axis: 'z', n: 14, sub: 2, c: (u) => (u > 0.56 ? 0xe23a2e : u > 0.36 && u < 0.43 ? NIGHT : 0xeef1f4), tag: PLAIN }); S.lathe([[-0.5, 0.115], [-0.4, 0.075]], { axis: 'z', n: 12, c: IRON, tag: METAL });
    for (let i = 0; i < 4; i++) fin(S, i * PI / 2 + PI / 4, () => S.plate([[0.08, 0.1], [0.3, 0.3], [0.5, 0.31], [0.4, 0.1]], 0.012, { bevel: 0.012, c: A })); for (const s of [1, -1]) S.ball(s * 0.075, 0.075, 0.24, 0.022, 0.03, 0.03, { c: 0xffffff, ink: 0.3 }), S.ball(s * 0.082, 0.083, 0.262, 0.01, 0.014, 0.014, { c: NIGHT, ink: 0 });
    return S.done((t, B) => { B.o.rotation.z = t * 5; }, (g, B) => { const f = ['#ffb030', '#ffe8a0', '#ff5a10'], a = add(B, 'o', GEO.sheet(), energy('blaze', f, { a: 3, b: 2, fire: true }), [0, 0, -0.42], [0.21, 0.75, 1], [-PI / 2, 0, 0]); a.rotation.x = -PI / 2; });
  }
  S.lathe([[-0.2, 0.078], [-0.18, 0.086], [-0.13, 0.086], [-0.12, 0.078], [-0.07, 0.078], [-0.06, 0.086], [0.0, 0.086], [0.06, 0.08], [0.14, 0.055], [0.2, 0.02]], { axis: 'z', n: 14, sub: 2, c: (u) => (u > 0.72 ? 0xb8683a : u < 0.62 && u > 0.55 ? 0x7a4a26 : 0xd9a03a), tag: METAL }); S.ball(0, 0, -0.22, 0.07, 0.07, 0.03, { c: 0xffc04a, tag: GLOW, ink: 0.4 });
  return S.done((t, B) => { B.o.rotation.z = t * 20; });
}
function bombDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'mine') { S.lathe([[-0.17, 0.3], [-0.14, 0.36], [0.0, 0.38], [0.05, 0.34], [0.09, 0.2], [0.1, 0.12]], { n: 20, c: 0x3b4048, tag: METAL }); S.ring([0, -0.03, 0], 0.375, 0.02, 0.035, { axis: 'y', c: A, m: 24 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; S.spike([C0(a) * 0.33, 0.03, S0(a) * 0.33], [C0(a) * 0.52, 0.12, S0(a) * 0.52], 0.045, { c: IRON, tag: METAL }); } S.ball(0, 0.13, 0, 0.085, 0.085, 0.085, { c: 0xff3a2a, tag: GLOW, n: 12 }); return S.done((t, B) => { B.o.rotation.y = t * 2; }); }
  if (k === 'grenade') {
    for (let j = 0; j < 5; j++) { const y = -0.24 + j * 0.115, r = 0.24 * Math.sqrt(1 - ((y - 0.0) / 0.34) ** 2); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; S.at([C0(a) * r * 0.86, y, S0(a) * r * 0.86], [0, -a + PI / 2, 0], 1, () => S.plate(rrect(r * 0.7, 0.1, 0.02, 1), 0.05, { bevel: 0.018, wall: 0.03, c: 0x57683a })); } } S.lathe([[-0.3, 0.1], [-0.2, 0.19], [0, 0.215], [0.2, 0.19], [0.3, 0.1]], { n: 14, c: 0x2c3522 });
    S.lathe([[0.27, 0.09], [0.36, 0.085], [0.38, 0.06], [0.44, 0.06]], { n: 12, c: IRON, tag: METAL }); S.tube([[0.03, 0.44, 0, 0.012, 0.035], [0.14, 0.43, 0, 0.012, 0.035], [0.27, 0.3, 0, 0.012, 0.035], [0.31, 0.05, 0, 0.012, 0.03]], { n: 6, sub: 2, ref: [0, 1, 0], c: 0xb9c0c8, tag: METAL }); S.ring([-0.14, 0.41, 0], 0.07, 0.013, 0.013, { m: 14, n: 6, c: GOLD, tag: METAL });
    return S.done(tumble(9, 2, 0));
  }
  S.ball(0, -0.05, 0, 0.32, 0.32, 0.32, { n: 20, sub: 2, c: 0x23252f, tag: GLOSS }); S.lathe([[0.23, 0.11], [0.31, 0.11], [0.33, 0.085]], { n: 12, c: IRON, tag: METAL }); S.tube([[0, 0.3, 0, 0.02, 0.02], [0.03, 0.42, 0.01, 0.02, 0.02], [0.12, 0.49, 0.03, 0.018, 0.018], [0.2, 0.47, 0.05, 0.016, 0.016]], { n: 6, sub: 3, c: 0xcbb48a, tag: WOOD }); S.plate(starO(5, 0.1, 0.045), 0.01, { c: A, ink: 0 }); S.at([0, 0, 0.305], [0, 0, 0], 1, () => S.plate(starO(5, 0.13, 0.055), 0.016, { bevel: 0.01, c: A, ink: 0.3 }));
  return S.done(tumble(6, 0, 1.5), (g, B) => { add(B, 'o', GEO.ball(), energy('blob', ['#ffd050', '#fff4c0', '#ff6a10'], { b: 1.4 }), [0.23, 0.48, 0.06], 0.11); });
}
function flaskDef(k, L) {      // round for throwing, a cauldron for the big brew. L the drink
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'cauldron') { S.lathe([[-0.34, 0.16], [-0.3, 0.28], [-0.12, 0.4], [0.06, 0.4], [0.17, 0.35], [0.2, 0.36], [0.24, 0.4], [0.27, 0.385], [0.25, 0.35], [0.2, 0.33]], { n: 20, sub: 2, c: 0x33363f, tag: METAL, open: 'last' }); S.lathe([[0.2, 0.34], [0.225, 0.33]], { n: 18, c: dk(L, 0.12), tag: PLAIN, ink: 0 }); for (const [x, z, r] of [[0.1, 0.08, 0.08], [-0.13, 0.05, 0.06], [0.02, -0.15, 0.07], [0.2, -0.1, 0.045]]) S.ball(x, 0.24, z, r, r * 0.9, r, { c: lt(L, 0.12), tag: GLOSS, ink: 0.5 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; S.spike([C0(a) * 0.2, -0.28, S0(a) * 0.2], [C0(a) * 0.32, -0.5, S0(a) * 0.32], 0.055, { c: 0x33363f, tag: METAL }); } for (const s of [1, -1]) S.at([s * 0.42, 0.1, 0], [0, 0, 0], 1, () => S.ring([0, -0.06, 0], 0.08, 0.016, 0.016, { axis: 'x', c: GOLD, tag: METAL, m: 14, n: 6 })); S.tube([[0, -0.08, 0.41, 0.05, 0.02], [0, -0.16, 0.4, 0.05, 0.02]], { n: 6, c: L, tag: GLOW, ink: 0.4 }); return S.done(); }
  S.lathe([[-0.3, 0.06], [-0.29, 0.14], [-0.22, 0.22], [-0.1, 0.262], [0.0, 0.25], [0.01, 0.24]], { n: 18, sub: 2, c: L, tag: GEM, ink: 0 }); S.lathe([[0.01, 0.238], [0.018, 0.23]], { n: 18, c: lt(L, 0.5), tag: GLOW, ink: 0 }); for (const [x, y, z, r] of [[0.1, -0.12, 0.2, 0.03], [-0.12, -0.04, 0.19, 0.024], [0.02, -0.2, 0.19, 0.02], [-0.05, 0.06, 0.05, 0.03], [0.08, 0.11, -0.03, 0.022]]) S.ball(x, y, z, r, r, r, { c: lt(L, 0.6), tag: GLOW, n: 7, ink: 0.3 });
  S.lathe([[0.15, 0.17], [0.2, 0.115], [0.25, 0.08], [0.36, 0.076], [0.39, 0.1], [0.42, 0.096], [0.425, 0.07]], { n: 16, c: 0xcfe6f0, tag: GLOSS }); S.lathe([[0.4, 0.06], [0.42, 0.066], [0.51, 0.074], [0.52, 0.05]], { n: 10, c: 0xb98a56, tag: WOOD }); S.ring([0, 0.25, 0], 0.075, 0.012, 0.018, { axis: 'y', c: LEATHER, m: 14, n: 6 }); S.at([0.02, 0.08, 0.275], [-0.55, 0.05, 0.16], 1, () => { S.plate(rrect(0.15, 0.19, 0.015, 1), 0.007, { c: CREAM, tag: PLAIN }); S.plate(smooth([[0, 0.055], [0.036, -0.01], [0, -0.045], [-0.036, -0.01]], 3), 0.011, { c: L, tag: PLAIN, ink: 0 }); });
  return S.done(tumble(5, 1, 2), (g, B) => { add(B, 'o', once('flaskG', () => new THREE.LatheGeometry([[0.001, -0.325], [0.16, -0.315], [0.25, -0.235], [0.292, -0.1], [0.285, 0.0], [0.23, 0.12], [0.11, 0.2], [0.09, 0.24]].map((p) => new THREE.Vector2(...p)), 22)), glass(0xdff2ff, { a: 0.2 }), [0, 0, 0], 1); });
}
function cardDef(suit, A) {
  const S = new Skin(), red = suit === 'heart' || suit === 'diamond', c = red ? 0xd8202e : 0x17151c; S.bone('o', 0, 0, 0); S.plate(rrect(0.44, 0.64, 0.045), 0.007, { bevel: 0.004, c: 0xfffdf6 });
  for (const sd of [1, -1]) S.at([0, 0, sd * 0.008], [0, sd > 0 ? 0 : PI, 0], 1, () => { if (sd > 0) { S.at([0, 0, 0], [0, 0, 0], 1.35, () => S.plate(SUIT[suit], 0.003, { c, ink: 0 })); for (const s of [1, -1]) S.at([-0.155 * s, 0.235 * s, 0], [0, 0, s > 0 ? 0 : PI], 0.42, () => S.plate(SUIT[suit], 0.004, { c, ink: 0 })); } else { S.plate(rrect(0.37, 0.57, 0.03), 0.003, { c: A, ink: 0 }); S.plate(starO(4, 0.2, 0.075), 0.005, { c: 0xfffdf6, ink: 0 }); S.plate(circ(0.055, 14), 0.007, { c: A, ink: 0 }); } });
  return S.done(spinner(11, new THREE.Vector3(0.45, 0.35, -0.82).normalize()));
}
function planeDef(A) {      // a paper plane: two folded wings, a keel, a red stripe
  const S = new Skin(), W = 0xfdf8f0; S.bone('o', 0, 0, 0); for (const s of [1, -1]) { S.sheet(1, 1, (u, v) => (u < 0.5 ? [s * 0.012, 0.03, 0.55 - v * 1.05] : [s * (0.02 + 0.44 * v), 0.03 + 0.09 * v, 0.55 - v * 1.05]), { c: W, tag: SKIN, hard: true, thick: 0.006 }); S.sheet(1, 1, (u, v) => { const a = 0.22 + 0.13 * u; return [s * (0.02 + 0.44 * v) * a * 2, 0.034 + 0.09 * v * a * 2, 0.55 - v * 1.05]; }, { c: A, tag: SKIN, hard: true, thick: 0.009, ink: 0 }); } S.sheet(1, 1, (u, v) => [0, 0.03 - u * 0.17 * v, 0.55 - v * 1.05], { c: 0xe9e0d6, tag: SKIN, hard: true, thick: 0.01 });
  return S.done((t, B) => { B.o.rotation.set(S0(t * 7) * 0.12, 0, S0(t * 5) * 0.5); });
}
function featherDef(a, b, c) {
  const S = new Skin(); S.bone('o', 0, 0, 0); const y = (u) => 0.13 * S0(u * 2.4) - 0.04; S.tube([0, 0.25, 0.5, 0.75, 1].map((u) => [0, y(u), 0.55 - u * 1.15, 0.018 * (1.1 - u * 0.6), 0.016 * (1.1 - u * 0.6)]), { n: 6, sub: 2, c: CREAM, ink: 0.5 });
  for (const s of [1, -1]) S.sheet(20, 3, (u, v) => { const k = 0.02 + 0.86 * u, w = 0.155 * S0(Math.min(1, u * 1.18 + 0.05) * PI) ** 0.6 * (s > 0 ? 1 : 0.72) * (1 - 0.18 * ((u * 20) % 3 < 1 && v > 0.9 ? 1 : 0)); return [s * w * v, y(k) - 0.05 * v * v, 0.55 - k * 1.15 - w * v * 0.75]; }, { c: (u, v) => (u < 0.4 ? mixc(a, b, u / 0.4) : mixc(b, c, (u - 0.4) / 0.6)), tag: PLAIN, thick: 0.005 });
  return S.done((t, B) => { B.o.rotation.set(S0(t * 8) * 0.25, 0, t * 5); });
}
function petalDef(k, a, b) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  const petal = (r, w, notch, cup) => (u, v) => { const q = (v - 0.5) * 2, len = r * (1 - 0.34 * q * q * u) * (1 - notch * Math.exp(-((q / 0.2) ** 2)) * u); return [S0(u * 2.2 + 0.35) * w * q * 1.05, u * len, cup * u * u + q * q * cup * 0.5 * u]; };
  if (k === 'cherry') { for (const [x, y, z, rx, ry, rz, s] of [[0, 0, 0.1, 0.5, 0.4, 0, 1], [0.26, 0.16, -0.14, 1.2, 1.9, 1.7, 0.8], [-0.24, -0.1, -0.22, -0.7, 0.9, 3.6, 0.9]]) S.at([x, y, z], [rx, ry, rz], s, () => S.sheet(5, 6, petal(0.36, 0.15, 0.2, 0.1), { c: (u) => mixc(b, a, u), thick: 0.006 })); return S.done(tumble(5, 3, 7)); }
  // Ume's bloom: a wide flower of six spotted petals round a stinking heart
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 6; i++) S.at([0, 0, ring * 0.03], [0, 0, i / 6 * TAU + ring * 0.52], 1 - ring * 0.32, () => S.at([0, 0.06, 0], [0.35 + ring * 0.35, 0, 0], 1, () => S.sheet(7, 6, petal(0.5, 0.2, 0.0, 0.2), { c: (u, v) => { const q = Math.abs(S0(u * 11 + v * 9) * S0(v * 14 - u * 5)); return q > 0.74 && u > 0.3 ? (ring ? 0x8a4ad0 : 0x4a2490) : ring ? mixc(0x7a3ac8, 0xecd8ff, u) : mixc(b, a, u); }, thick: 0.01, ink: ring ? 0.25 : 0.7 })));
  for (let i = 0; i < 6; i++) S.at([0, 0, -0.05], [0, 0, (i + 0.5) / 6 * TAU], 1, () => S.sheet(6, 4, (u, v) => { const q = (v - 0.5) * 2; return [S0(u * PI) ** 0.8 * 0.13 * q, u * 0.66, 0.06 * u - Math.abs(q) * 0.03]; }, { c: (u, v) => mixc(0x35600f, 0xa6d82e, Math.abs(v - 0.5) < 0.1 ? 1 : u * 0.8), thick: 0.01 }));
  S.ball(0, 0, 0.09, 0.13, 0.13, 0.07, { c: 0x2c1248, n: 14 }); for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; S.tube([[C0(q) * 0.06, S0(q) * 0.06, 0.1, 0.01, 0.01], [C0(q) * 0.13, S0(q) * 0.13, 0.27, 0.007, 0.007]], { n: 4, sub: 1, c: 0xd8e86a, ink: 0.3 }); S.ball(C0(q) * 0.135, S0(q) * 0.135, 0.28, 0.026, 0.026, 0.026, { c: 0xffe04a, tag: GLOW, n: 6, ink: 0.5 }); }
  return S.done((t, B) => { B.o.rotation.z = t * 1.5; B.o.scale.setScalar(1 + S0(t * 6) * 0.05); });
}
const MAPLE = [[0, 0.5], [0.07, 0.3], [0.19, 0.36], [0.17, 0.2], [0.42, 0.26], [0.36, 0.13], [0.46, 0.04], [0.22, -0.04], [0.26, -0.15], [0.04, -0.13], [0.02, -0.38], [-0.02, -0.38], [-0.04, -0.13], [-0.26, -0.15], [-0.22, -0.04], [-0.46, 0.04], [-0.36, 0.13], [-0.42, 0.26], [-0.17, 0.2], [-0.19, 0.36], [-0.07, 0.3]];
function leafDef(k, a, b) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'maple') { S.plate(MAPLE, 0.012, { bevel: 0.02, c: (q, x, y) => (q ? b : a) }); for (const [x, y] of [[0, 0.44], [0.36, 0.22], [-0.36, 0.22], [0.22, -0.12], [-0.22, -0.12]]) S.tube([[0, -0.12, 0.014, 0.007, 0.004], [x, y, 0.014, 0.002, 0.003]], { n: 4, sub: 1, c: b, ink: 0 }); return S.done(tumble(3, 4, 6)); }
  for (const [x, y, z, rx, ry, rz, s] of [[0, 0, 0, 0.6, 0.3, 0, 1], [0.24, 0.2, -0.2, 1.4, 1.8, 2.0, 0.8], [-0.25, -0.12, -0.25, -0.5, 1.0, 4.0, 0.85]]) S.at([x, y, z], [rx, ry, rz], s, () => { S.sheet(7, 4, (u, v) => { const q = (v - 0.5) * 2; return [S0(u * PI) ** 0.8 * 0.13 * q, u * 0.52 - 0.2, Math.abs(q) * 0.05 + S0(u * 3) * 0.05]; }, { c: (u, v) => mixc(a, b, Math.abs(v - 0.5) < 0.1 ? 0.9 : u * 0.4), thick: 0.005 }); });
  return S.done(tumble(4, 3, 6));
}
function boneDef() {
  const S = new Skin(), c = (u, d, p) => mixc(BONE, 0xb7a684, Math.abs(p.y) > 0.3 ? 0.18 : 0); S.bone('o', 0, 0, 0); S.tube([[0, -0.36, 0, 0.1, 0.075], [0, -0.26, 0.0, 0.062, 0.056], [0.012, 0, 0.012, 0.047, 0.047], [0, 0.26, 0, 0.062, 0.056], [0, 0.36, 0, 0.1, 0.075]], { n: 10, sub: 4, c });
  for (const y of [1, -1]) for (const s of [1, -1]) S.ball(s * 0.075, y * 0.4, 0, 0.088, 0.08, 0.08, { c, n: 11 }); S.tube([[0.045, 0.1, 0.035, 0.005, 0.005], [0.03, 0.04, 0.052, 0.006, 0.006], [0.05, -0.03, 0.03, 0.004, 0.004]], { n: 4, sub: 2, c: 0x6a5c44, ink: 0 }); return S.done(spinner(12));
}
function skullDef(E) {
  const S = new Skin(), C = (u, d, p) => (p.y < -0.05 ? 0xe4d8bc : BONE), K = 0x15101c; S.bone('o', 0, 0, 0).bone('jaw', 0, -0.07, -0.02, 'o'); const o = { c: C, w: 'o' };
  S.tube([[0, 0.12, -0.3, 0.06, 0.06], [0, 0.125, -0.2, 0.19, 0.17], [0, 0.13, -0.04, 0.24, 0.215, 'o', 0.19], [0, 0.115, 0.1, 0.215, 0.195, 'o', 0.17], [0, 0.09, 0.19, 0.16, 0.14, 'o', 0.12], [0, 0.07, 0.225, 0.08, 0.07]], Object.assign({ n: 18, sub: 3 }, o)); S.tube([[0, -0.03, 0.05, 0.12, 0.09], [0, -0.05, 0.17, 0.115, 0.085], [0, -0.075, 0.235, 0.08, 0.055], [0, -0.08, 0.25, 0.03, 0.03]], Object.assign({ n: 14, sub: 2 }, o));
  S.both([[0.1, -0.02, 0.215, 0.025, 0.022], [0.165, -0.005, 0.16, 0.03, 0.026], [0.205, 0.01, 0.06, 0.024, 0.022], [0.2, 0.03, -0.04, 0.012, 0.012]], Object.assign({ n: 8, sub: 3 }, o)); S.both([[0.02, 0.105, 0.232, 0.018, 0.016], [0.09, 0.135, 0.216, 0.026, 0.022], [0.17, 0.11, 0.155, 0.018, 0.016]], Object.assign({ n: 7, sub: 3 }, o));
  S.balls(0.087, 0.045, 0.19, 0.062, 0.058, 0.045, { c: K, ink: 0, n: 12 }); S.balls(0.087, 0.045, 0.222, 0.027, 0.032, 0.018, { c: E, tag: GLOW, ink: 0, n: 9 }); S.spikes([0.014, -0.045, 0.248], [0.012, 0.03, 0.236], 0.02, { c: K, ink: 0, tag: PLAIN });
  for (const [bone, y, up] of [['o', -0.118, -1], ['jaw', -0.168, 1]]) for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3, x = S0(a) * 0.092, z = 0.13 + C0(a) * 0.105; S.tube([[x, y, z, 0.014, 0.011, bone], [x, y + up * 0.036, z, 0.012, 0.009, bone]], { n: 5, sub: 1, c: 0xfffaf0, tag: GLOSS, ink: 0.3, blunt: true }); }
  S.tube([[0.17, 0.0, 0.0], [0.168, -0.12, 0.03], [0.13, -0.195, 0.13], [0.05, -0.22, 0.215], [0, -0.222, 0.228], [-0.05, -0.22, 0.215], [-0.13, -0.195, 0.13], [-0.168, -0.12, 0.03], [-0.17, 0.0, 0.0]].map((p, i) => [...p, 0.022, i > 1 && i < 7 ? 0.036 : 0.028, 'jaw']), { n: 8, sub: 2, ref: [0, 0, 1], c: C });
  S.tube([[0.1, 0.31, -0.02, 0.005, 0.005], [0.12, 0.27, 0.06, 0.006, 0.006], [0.09, 0.25, 0.1, 0.005, 0.005], [0.12, 0.2, 0.15, 0.003, 0.003]], { n: 4, sub: 1, c: 0x6a5c44, ink: 0 });
  return S.done((t, B) => { B.jaw.rotation.x = 0.08 + Math.abs(S0(t * 11)) * 0.5; B.o.rotation.set(S0(t * 5) * 0.12, 0, S0(t * 7) * 0.12); }, (g, B) => { const f = [new THREE.Color(...mixc(E, E, 0)).getStyle(), '#ffffff', '#1f8a78']; add(B, 'o', GEO.sheet(), energy('blaze', f, { a: 5, b: 2, fire: true }), [0, 0.1, 0.16], [0.36, 1.25, 1], [-PI / 2 + 0.18, 0, 0], 2); });
}
function noteDef(A) {
  const S = new Skin(), K = 0x1c1826; S.bone('o', 0, 0, 0); for (const x of [-0.2, 0.2]) { S.at([x - 0.06, -0.26, 0], [0, 0, 0.35], 1, () => S.ball(0, 0, 0, 0.135, 0.1, 0.07, { c: K, tag: GLOSS, n: 14 })); S.tube([[x + 0.055, -0.24, 0, 0.018, 0.018], [x + 0.055, 0.3 + (x > 0 ? 0.07 : 0), 0, 0.018, 0.018]], { n: 6, sub: 1, c: K }); } S.plate([[-0.163, 0.2], [0.273, 0.27], [0.273, 0.4], [-0.163, 0.33]], 0.03, { bevel: 0.012, wall: 0.018, c: A, tag: GLOSS }); S.plate([[-0.163, 0.08], [0.273, 0.15], [0.273, 0.2], [-0.163, 0.13]], 0.028, { bevel: 0.01, wall: 0.016, c: A, tag: GLOSS });
  return S.done((t, B) => { B.o.rotation.set(0, S0(t * 5) * 0.6, S0(t * 8) * 0.25); });
}
function coinDef() { const S = new Skin(); S.bone('o', 0, 0, 0); S.plate(circ(0.27, 28), 0.024, { bevel: 0.006, wall: 0.018, smooth: true, c: GOLD, tag: METAL }); for (const s of [1, -1]) { S.ring([0, 0, s * 0.024], 0.235, 0.02, 0.012, { m: 28, n: 6, c: 0xffd95a, tag: METAL, ink: 0.3 }); S.at([0, 0, s * 0.024], [0, s > 0 ? 0 : PI, 0], 1, () => S.plate(starO(5, 0.16, 0.066), 0.016, { bevel: 0.016, c: 0xffe27a, tag: METAL, ink: 0.4 })); } return S.done((t, B) => { B.o.rotation.set(t * 17, 0.5, 0); }); }

// ───────── hands ─────────
// what a hand is made of, by who raises it
const FLESH = (c) => { const st = styleOf(c); if (st === 'taiji' && c.dark) return { key: 'yin', c: 0x0c0a12, paint: { kind: 0 }, arm: 0x0c0a12 }; if (c.dark || st === 'shadow') return { key: 'dark', c: 0x17131f, claw: 0x8a8fd0, paint: { kind: 0 } }; if (st === 'rock') return { key: 'rock', c: 0xa08d70, tag: SKIN, paint: { kind: 7, pale: 0x7a9a52 } }; if (st === 'sand') return { key: 'sand', c: 0xdcb878, tag: SKIN, paint: { kind: 7, pale: 0xb98f52 } }; if (st === 'chi' && c.hero && c.hero.id === 'gold') return { key: 'gold', c: 0xf0a01c, tag: METAL, paint: {} }; if (st === 'chi' && c.hero && c.hero.id === 'spirit') return { key: 'spirit', c: 0x4a8cf4, paint: {} }; if (st === 'chi' || st === 'light') return { key: 'chi' + c[0], c: lt(c[0], 0.2), tag: GEM, paint: {} }; if (st === 'taiji') return { key: 'taiji', c: 0xe6e0d2, cuff: 0x17151c, trim: 0xf6f3ea, paint: {} }; if (st === 'mech') return { key: 'mech' + trimOf(c), c: 0x9aa5b6, tag: METAL, cuff: 0x3a3f4e, trim: c.hero ? c.hero.color : c[0], paint: {} }; if (st === 'beast') return { key: 'beast', c: 0x6a2a22, tag: SKIN, claw: BONE, paint: { kind: 2, pale: 0x9a4a38 } }; const bareArm = !!(c.hero && c.hero.look && c.hero.look.outfit === 'bare'); return { key: skinOf(c) + clothOf(c) + (bareArm ? 'b' : ''), c: skinOf(c), cuff: bareArm ? 0 : st === 'impact' && c.hero && c.hero.id === 'ivo' ? 0xe8b23a : clothOf(c), trim: st === 'impact' ? (c.hero && c.hero.id === 'ivo' ? 0x8a5414 : GOLD) : trimOf(c), wrap: st === 'impact' && c.hero && c.hero.id === 'ivo' ? 0xf0c040 : 0, paint: {} }; };
// three turns of white tape round a bare wrist, and the end of the forearm behind it
const WRIST = (S, ax, k) => { S.lathe([[-0.92, 0.07], [-0.92, 0.155], [-0.88, 0.172], [-0.66, 0.16]], { axis: ax, n: 16, c: (u) => (u < 0.12 ? 0x8a7f70 : 0xf4eee0) }); for (let i = 0; i < 4; i++) S.ring(ax === 'z' ? [0, 0, -0.86 + i * 0.075] : [0, -0.86 + i * 0.075, 0], 0.158 - i * 0.004, 0.02, 0.036, { axis: ax, c: i % 2 ? 0xe2d9c6 : 0xf8f3e8, m: 18, n: 6, ink: 0.5 }); };
function palmDef(o, shut) {
  const S = new Skin(), P = { c: o.c, tag: o.tag ?? PLAIN, w: 'h' }, D = dk(o.c, 0.35), X = [-0.195, -0.066, 0.066, 0.195], Y = [0.2, 0.235, 0.23, 0.185], L = [0.35, 0.43, 0.42, 0.32], A = [0.12, 0.035, -0.045, -0.15]; S.bone('h', 0, 0, 0);
  X.forEach((x, i) => { S.bone('f' + i, x, Y[i] - 0.02, 0, 'h').bone('g' + i, x - S0(A[i]) * L[i] * 0.45, Y[i] + C0(A[i]) * L[i] * 0.45, 0.01, 'f' + i); }); S.bone('t', 0.2, -0.12, 0.03, 'h');
  S.tube([[0, -0.4, 0, 0.145, 0.105], [0, -0.28, 0, 0.17, 0.105], [0, -0.08, 0, 0.262, 0.092], [0, 0.12, -0.005, 0.275, 0.08], [0, 0.23, -0.01, 0.235, 0.062]], Object.assign({ n: 18, sub: 3, sq: 0.8 }, P)); S.ball(0.14, -0.15, 0.055, 0.115, 0.17, 0.062, Object.assign({ n: 12 }, P, { ink: 0 })); S.ball(-0.15, -0.16, 0.05, 0.09, 0.17, 0.055, Object.assign({ n: 12 }, P, { ink: 0 }));
  X.forEach((x, i) => { const a = A[i], l = L[i], at = (k, z, r, b) => [x - S0(a) * l * k, Y[i] + C0(a) * l * k, z, r, r * 0.92, b]; S.tube([at(-0.12, -0.004, 0.064, 'h'), at(0.1, 0.0, 0.062, { h: 0.4, ['f' + i]: 0.6 }), at(0.42, 0.004, 0.062, 'f' + i), at(0.5, 0.008, 0.057, { ['f' + i]: 0.5, ['g' + i]: 0.5 }), at(0.78, 0.02, 0.055, 'g' + i), at(1.0, 0.036, 0.042, 'g' + i)], Object.assign({ n: 10, sub: 3 }, P)); if (o.claw) S.spike(at(0.96, 0.034, 1).slice(0, 3), at(1.42, 0.13, 1).slice(0, 3), 0.042, { c: o.claw, w: 'g' + i }); else if (!o.tag) S.ball(x - S0(a) * l * 0.94, Y[i] + C0(a) * l * 0.94, -0.022, 0.034, 0.042, 0.02, { c: lt(o.c, 0.45), w: 'g' + i, ink: 0, tag: GLOSS });
    S.tube([[x - S0(a) * l * 0.48 - 0.045, Y[i] + C0(a) * l * 0.48, 0.05, 0.004, 0.004, 'f' + i], [x - S0(a) * l * 0.48 + 0.045, Y[i] + C0(a) * l * 0.48, 0.05, 0.004, 0.004, 'f' + i]], { n: 4, sub: 1, c: D, ink: 0 }); });
  S.tube([[0.16, -0.18, 0.03, 0.07, 0.062, 'h'], [0.27, -0.06, 0.055, 0.07, 0.062, { h: 0.4, t: 0.6 }], [0.37, 0.07, 0.075, 0.062, 0.056, 't'], [0.41, 0.2, 0.09, 0.043, 0.04, 't']], Object.assign({ n: 10, sub: 3 }, P, { w: undefined })); if (o.claw) S.spike([0.41, 0.19, 0.09], [0.45, 0.37, 0.17], 0.04, { c: o.claw, w: 't' });
  for (const Q of [[[-0.24, 0.08, 0.072], [-0.05, 0.11, 0.092], [0.14, 0.19, 0.075]], [[-0.23, -0.02, 0.085], [0.02, 0.03, 0.1], [0.24, 0.1, 0.078]], [[0.06, -0.3, 0.102], [0.02, -0.12, 0.112], [0.12, 0.03, 0.1], [0.24, 0.07, 0.078]]]) S.tube(Q.map((p) => [...p, 0.006, 0.006, 'h']), { n: 4, sub: 3, c: D, ink: 0 });
  if (o.cuff) { S.lathe([[-1.0, 0.1], [-1.0, 0.215], [-0.97, 0.236], [-0.72, 0.228], [-0.45, 0.2], [-0.42, 0.19], [-0.41, 0.15]], { n: 18, c: (u) => (u < 0.1 ? dk(o.cuff, 0.6) : o.cuff), w: 'h' }); S.ring([0, -0.43, 0], 0.19, 0.022, 0.03, { axis: 'y', c: o.trim, w: 'h', m: 22 }); S.ring([0, -0.97, 0], 0.232, 0.014, 0.024, { axis: 'y', c: o.trim, w: 'h', m: 22 }); } else if (o.arm) { S.tube([[0, -0.38, 0, 0.14, 0.1], [0, -0.7, 0, 0.13, 0.11], [0, -1.15, 0, 0.16, 0.13], [0, -1.5, 0, 0.05, 0.05]], Object.assign({ n: 16, sub: 3 }, P)); } else if (o.tag !== undefined || o.claw) S.tube([[0, -0.38, 0, 0.14, 0.1], [0, -0.62, 0, 0.12, 0.1], [0, -0.8, 0, 0.03, 0.03]], Object.assign({ n: 14, sub: 3 }, P)); else { S.tube([[0, -0.38, 0, 0.14, 0.1], [0, -0.62, 0, 0.14, 0.115]], Object.assign({ n: 14, sub: 2 }, P)); WRIST(S, 'y', 1); }
  return S.done((t, B) => { const k = shut ? sat(t * 1.7) : 0; for (let i = 0; i < 4; i++) { B['f' + i].rotation.x = shut ? k * 1.15 : -0.1 + S0(t * 7 + i * 0.5) * 0.07; B['g' + i].rotation.x = shut ? k * 1.35 : 0.06 + S0(t * 7 + i * 0.5 - 0.6) * 0.08; } B.t.rotation.set(k * 0.5, -k * 0.9, k * 0.3); });
}
function fistDef(o) {
  const S = new Skin(), P = { c: o.c, tag: o.tag ?? PLAIN }, X = [-0.186, -0.064, 0.062, 0.182], H = [0.0, 0.014, 0.01, -0.012]; S.bone('o', 0, 0, 0);
  S.tube([[0, 0, -0.42, 0.13, 0.105], [0, 0.0, -0.26, 0.15, 0.115], [0, 0.0, -0.08, 0.235, 0.15], [0, 0.005, 0.1, 0.25, 0.15], [0, 0.0, 0.2, 0.235, 0.13]], Object.assign({ n: 18, sub: 3, sq: 0.8 }, P));
  X.forEach((x, i) => { const h = H[i], z = 0.3 - Math.abs(i - 1.3) * 0.018; S.tube([[x, 0.115 + h, 0.02, 0.05, 0.045], [x, 0.125 + h, 0.2, 0.069, 0.06], [x, 0.075 + h, z, 0.071, 0.064], [x, -0.05 + h, z + 0.02, 0.066, 0.06], [x, -0.125 + h, z - 0.05, 0.062, 0.056], [x, -0.12 + h, z - 0.17, 0.052, 0.048]], Object.assign({ n: 10, sub: 3 }, P)); if (o.claw) S.spike([x, -0.12 + h, z - 0.02], [x, -0.26 + h, z + 0.12], 0.036, { c: o.claw }); if (o.wrap) S.tube([[x, 0.13 + h, 0.16, 0.073, 0.064], [x, 0.11 + h, 0.25, 0.076, 0.068]], { n: 10, sub: 1, c: o.wrap, tag: METAL, blunt: true }); });
  S.tube([[0.22, -0.02, -0.02, 0.07, 0.06], [0.27, -0.08, 0.13, 0.07, 0.062], [0.17, -0.145, 0.27, 0.064, 0.056], [0.02, -0.15, 0.31, 0.05, 0.045]], Object.assign({ n: 10, sub: 3 }, P));
  if (o.cuff) { S.lathe([[-0.98, 0.09], [-0.98, 0.2], [-0.95, 0.222], [-0.7, 0.212], [-0.42, 0.18], [-0.38, 0.13]], { axis: 'z', n: 18, c: (u) => (u < 0.1 ? dk(o.cuff, 0.6) : o.cuff) }); S.ring([0, 0, -0.42], 0.17, 0.022, 0.03, { c: o.trim, m: 22, tag: METAL }); S.ring([0, 0, -0.95], 0.218, 0.014, 0.026, { c: o.trim, m: 22, tag: METAL }); } else if (o.tag !== undefined || o.claw || o.arm) S.tube([[0, 0, -0.36, 0.13, 0.105], [0, 0, -0.62, 0.12, 0.1], [0, 0, -0.85, 0.03, 0.03]], Object.assign({ n: 14, sub: 3 }, P)); else { S.tube([[0, 0, -0.36, 0.13, 0.105], [0, 0, -0.62, 0.135, 0.115]], Object.assign({ n: 14, sub: 2 }, P)); WRIST(S, 'z', 1); }
  return S.done();
}

// ───────── a lance of light and black thorns ─────────
// Lux's lance: six rods of coloured light bound into one shaft, a gold guard at the hand and a long barbed point that runs from the six
// colours into white. +Z leads. The shaft (b, a metre long) and the point (h, 3.1 m) hang on joints of their own, so a skill draws it out to
// any length without stretching either end: b.scale.z = length - 3.1, h.position.z the same
const BOW = [0xff1c24, 0xff7a00, 0xffc800, 0x12c43e, 0x0a86ff, 0x7a24ff];
function lanceDef() {
  const S = new Skin(), six = (d, w = 0) => ((((Math.atan2(d.y, d.x) / TAU + w) % 1) + 1) % 1) * 6, rod = (u, d) => BOW[Math.floor(six(d, u * 0.4))], pale = (u, d) => mixc(BOW[Math.round(six(d)) % 6], 0xffffff, Math.min(1, 0.15 + u * 1.5)); S.bone('o', 0, 0, 0); S.bone('b', 0, 0, 0, 'o'); S.bone('h', 0, 0, 1, 'o');
  S.lathe(Array.from({ length: 13 }, (_, i) => [i / 12, 0.21 - 0.03 * i / 12]), { axis: 'z', n: 48, c: rod, tag: GLOW, w: 'b', blunt: true });
  S.lathe([[0.98, 0.17], [0.8, 0.44], [0.86, 0.46], [2.2, 0.3], [4.1, 0.004]], { axis: 'z', n: 24, sub: 2, c: pale, tag: GLOW, w: 'h' });
  S.lathe([[-0.1, 0.03], [-0.06, 0.26], [0.0, 0.33], [0.07, 0.3], [0.2, 0.22]], { axis: 'z', n: 22, sub: 2, c: GOLD, tag: METAL }); S.lathe([[-0.5, 0.03], [-0.47, 0.06], [-0.4, 0.045], [-0.08, 0.045]], { axis: 'z', n: 10, c: GOLD, tag: METAL });
  return S.done((t, B) => { B.o.rotation.z = t * 3; });
}
// five black thorns out of one root, smooth and bent, with a line of light along each: they stand up along +Y
function thornDef(seed, A) {
  const S = new Skin(), r = seeded(seed * 7 + 5); S.bone('o', 0, 0, 0);
  for (let i = 0; i < 5; i++) {
    const a = i ? i * TAU / 4 + r() * 0.8 : 0, h = i ? 0.42 + r() * 0.24 : 1, out = i ? 0.2 + r() * 0.12 : 0.05, w = i ? 0.06 : 0.095, bx = C0(a), bz = S0(a), curl = i ? 0.16 : 0.14, at = (u) => [bx * (0.05 * (i ? 1.6 : 0) + out * u + curl * S0(u * PI) * 0.6), -0.06 + h * u, bz * (0.05 * (i ? 1.6 : 0) + out * u + curl * S0(u * PI) * 0.6)], th = (u) => w * (1 - u ** 1.5) + 0.002;
    S.tube(Array.from({ length: 9 }, (_, k) => { const u = k / 8; return [...at(u), th(u), th(u)]; }), { n: 9, sub: 2, c: (u) => (u > 0.82 ? 0x3a2c5c : 0x100c18), tag: GLOSS });
    S.tube(Array.from({ length: 7 }, (_, k) => { const u = 0.14 + k / 6 * 0.8, p = at(u), q = th(u); return [p[0] + bx * q * 0.93 + (i ? 0 : q * 0.93), p[1], p[2] + bz * q * 0.93, 0.0085, 0.0085]; }), { n: 4, sub: 2, c: A, tag: GLOW, ink: 0 });
  }
  return S.done();
}
// one claw of shadow, a metre tall along +Y and bent toward +Z: broad where it leaves the dark, a line of light down its back and one on either flank
function nightclawDef(A) {
  const S = new Skin(), K = 0x0e0a18, at = (u) => [0, -0.05 + 1.02 * u, 0.40 * u ** 2.3 - 0.07 * S0(u * PI)], th = (u) => (0.105 + 0.085 * Math.max(0, 1 - u * 5)) * (1 - u ** 1.8) + 0.002; S.bone('o', 0, 0, 0);
  S.tube(Array.from({ length: 13 }, (_, k) => { const u = k / 12; return [...at(u), th(u), th(u)]; }), { n: 12, sub: 2, c: (u) => (u > 0.84 ? mixc(K, A, 0.55) : K), tag: GLOSS });
  for (const [x, z] of [[0, -0.95], [0.9, -0.2], [-0.9, -0.2]]) S.tube(Array.from({ length: 10 }, (_, k) => { const u = 0.08 + k / 9 * 0.84, p = at(u), q = th(u), w = z < -0.5 ? 0.015 : 0.010; return [p[0] + q * x, p[1], p[2] + q * z, w, w]; }), { n: 5, sub: 2, c: A, tag: GLOW, ink: 0 });
  return S.done();
}
// ───────── stone, ice, sand ─────────
function rockDef(seed, o) {
  const S = new Skin(), r = seeded(seed + 3); S.bone('o', 0, 0, 0); const c = (h, p) => mixc(dk(o.c, 0.3), lt(o.c, 0.16), sat(0.5 + h * 0.6 + (r() - 0.5) * 0.12));
  S.rock(0.46, r, { c, mix: o.moss ? (h) => 0.5 + (h - 0.55) * 1.4 : 0, s: [1 + r() * 0.15, 0.86, 1] }); for (const [x, y, z, q] of [[0.25, 0.17, -0.12, 0.36], [-0.27, -0.13, 0.08, 0.33], [0.06, -0.2, -0.26, 0.31]]) S.at([x + (r() - 0.5) * 0.1, y, z], [r() * 3, r() * 3, 0], [1, 0.85, 1], () => S.rock(q, r, { c }));
  return S.done(o.still ? undefined : tumble(5, 1.5, 0));
}
function gemsDef(k, cols, seed) {      // a cluster of six-sided crystals, or long jagged splinters of ice; the big one leads along +Z
  const S = new Skin(), r = seeded(seed + 1), ice = k === 'ice'; S.bone('o', 0, 0, 0);
  const one = (p, rot, h, w, c) => S.at(p, rot, 1, () => { const lean = ice ? (r() - 0.5) * 0.06 : 0, F = [0, 1, 2, 3, 4, 5].map(() => 0.82 + r() * 0.3); S.tube(ice ? [[0, 0, -0.3 * h, w * 0.35, w * 0.3], [0, 0, 0, w, w * 0.72], [lean, lean * 0.5, 0.3 * h, w * 0.8, w * 0.6], [lean * 2, lean, 0.78 * h, 0.002, 0.002]] : [[0, 0, -0.4 * h, w * 0.55, w * 0.55], [0, 0, -0.2 * h, w * 0.96, w * 0.96], [0, 0, 0.4 * h, w, w], [w * 0.12, 0, 0.7 * h, 0.004, 0.004]], { n: ice ? 5 : 6, sub: 1, hard: true, tag: GEM, c: (u, d) => { const f = F[Math.floor((Math.atan2(d.y, d.x) / TAU + 1) * 6) % 6]; return mixc(dk(c, 0.18), lt(c, 0.5), sat((f - 0.8) * 2.6 + (u > 0.9 ? 0.35 : 0))); } }); });
  one([0, 0, 0], [0, 0, 0.3], 1.05, ice ? 0.15 : 0.17, cols[0]); const n = ice ? 5 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + r(), t = 0.32 + r() * 0.35, q = ice ? 0.1 : 0.12; one([C0(a) * q, S0(a) * q, -0.16 - r() * 0.1], [-S0(a) * t, C0(a) * t, r() * 3], 0.45 + r() * 0.3, (ice ? 0.075 : 0.085) + r() * 0.03, cols[i % cols.length]); }
  return S.done(ice ? (t, B) => { B.o.rotation.z = t * 5; } : (t, B) => { B.o.rotation.z = t * 1.2; });
}
// one splinter broken off the dark: a crooked blade of black glass with its point along +Z, a pale face on it, barbs where it broke, and three chips that hang in its wake
function voidshardDef(A) {
  const S = new Skin(), K = 0x150b28, F = [mixc(K, A, 0.55), K, mixc(K, A, 0.2), lt(A, 0.35)]; S.bone('o', 0, 0, 0); S.bone('c', 0, 0, -0.5, 'o');
  const one = (p, rot, h, w, t, b, q0) => S.at(p, rot, 1, () => S.tube([[0, 0, -0.5 * h, w * 0.14, t * 0.14, b], [w * 0.3, 0, -0.27 * h, w * 0.72, t * 0.8, b], [-w * 0.18, 0, -0.02 * h, w, t, b], [w * 0.14, 0, 0.24 * h, w * 0.6, t * 0.7, b], [0, 0, 0.62 * h, 0.003, 0.003, b]], { n: 4, sub: 1, hard: true, tag: GEM, c: (u, d) => F[(q0 + (Math.floor((Math.atan2(d.y, d.x) / TAU + 1) * 4) % 4)) % 4] }));
  one([0, 0, 0.05], [0, 0, 0.2], 1.12, 0.15, 0.085, 'o', 0); one([0.10, 0.02, -0.20], [0.06, 2.72, 0.1], 0.42, 0.06, 0.04, 'o', 1); one([-0.10, -0.03, -0.10], [-0.05, -2.76, 0], 0.36, 0.055, 0.04, 'o', 2);
  one([0.12, 0.10, -0.66], [0.3, 0.2, 0.8], 0.2, 0.05, 0.03, 'c', 0); one([-0.10, 0.03, -0.78], [-0.2, 0.5, 0.2], 0.16, 0.04, 0.028, 'c', 1); one([0.03, -0.11, -0.90], [0.1, -0.4, 1.4], 0.13, 0.035, 0.024, 'c', 3);
  return S.done((t, B) => { B.o.rotation.z = 0.5 * S0(t * 5); B.c.rotation.z = t * 7; });
}
// a mouth in a shadow: two half rings of teeth lying open on the floor, hinged along X, the teeth of one between those of the other. userData.bite: 0 open, 1 shut
function mawDef(A) {
  const S = new Skin(), K = 0x0d0713, G0 = mixc(K, A, 0.32); S.bone('o', 0, 0, 0); S.bone('a', 0, 0, 0, 'o'); S.bone('b', 0, 0, 0, 'o');
  for (const [b, s] of [['a', 1], ['b', -1]]) {
    S.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * PI; return [C0(a) * 0.5, 0.02, S0(a) * 0.5 * s, 0.035, 0.05, b]; }), { n: 7, sub: 1, c: G0, tag: PLAIN, ref: [0, 1, 0] });
    for (let i = 0; i < 7; i++) { const a = (i + (s > 0 ? 0.30 : 0.72)) / 7.02 * PI, x = C0(a), z = S0(a) * s, h = i % 2 ? 0.30 : 0.40; S.spike([x * 0.5, 0.02, z * 0.5], [x * 0.40, h, z * 0.36], 0.058, { c: (u) => mixc(G0, 0xf4e6ee, Math.max(0, u - 0.25) * 1.3), w: b, tag: GLOSS, bend: [x * 0.05, 0, z * 0.05] }); }
  }
  return S.done((t, B, g) => { const k = g.userData.bite ?? 0.5 + 0.5 * S0(t * 6), a = 0.86 * k; B.a.rotation.x = -a; B.b.rotation.x = a; });
}
// one rib: it stands on the floor, rises along +Y and curls over toward +Z, its point coming down again
function ribDef() { const S = new Skin(), P = []; S.bone('o', 0, 0, 0); for (let i = 0; i <= 9; i++) { const u = i / 9, a = u * 2.35, r = 0.058 * (1 - u) ** 0.55 + 0.008; P.push([0, S0(a), (1 - C0(a)) * 0.54, r * 1.25, r * 0.9]); } S.tube(P, { n: 10, sub: 2, c: (u) => mixc(BONE, 0xb8a888, 0.5 * (1 - u)), tag: SKIN }); S.ball(0, 0.02, 0, 0.1, 0.07, 0.09, { c: 0xcabb9c, n: 10 }); return S.done(); }
// a tower of a city under the sand, one high: square with a stepped crown, round with a gallery and a dome, or a gate
function towerDef(k) {
  const S = new Skin(), W = 0xe0bd80, D = 0xb98f52, H = 0x2a1c12; S.bone('o', 0, 0, 0); const hole = (x, y, z, ry, w, h) => S.at([x, y, z], [0, ry, 0], 1, () => S.plate([[-w, -h], [w, -h], [w, h * 0.4], [w * 0.6, h], [0, h * 1.25], [-w * 0.6, h], [-w, h * 0.4]], 0.012, { c: H, wall: 0.01, ink: 0.4 }));
  if (k === 0) { S.lathe([[-0.05, 0.3], [0.6, 0.23], [0.602, 0.28], [0.66, 0.28], [0.662, 0.2], [0.78, 0.18], [0.782, 0.22], [0.82, 0.22], [0.822, 0.13], [0.94, 0.11], [0.942, 0.004]], { n: 4, hard: true, blunt: true, c: (u) => mixc(D, W, Math.min(1, u * 1.5)), tag: SKIN }); for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4; for (const [y, r] of [[0.2, 0.196], [0.42, 0.178], [0.72, 0.136]]) hole(S0(a) * r, y, C0(a) * r, a, 0.035, 0.06); } }
  else if (k === 1) { S.lathe([[-0.05, 0.19], [0.55, 0.13], [0.56, 0.2], [0.6, 0.2], [0.61, 0.12], [0.74, 0.12], [0.75, 0.155], [0.8, 0.165], [0.88, 0.12], [0.96, 0.03], [1.04, 0.006]], { n: 14, hard: true, c: (u) => mixc(D, W, Math.min(1, u * 1.6)), tag: SKIN }); for (let q = 0; q < 5; q++) { const a = q * TAU / 5 + 0.3; hole(S0(a) * 0.122, 0.67, C0(a) * 0.122, a, 0.025, 0.04); hole(S0(a) * 0.155, 0.3 + (q % 2) * 0.1, C0(a) * 0.155, a, 0.022, 0.045); } }
  else { for (const x of [-0.27, 0.27]) S.at([x, 0, 0], [0, PI / 4, 0], 1, () => S.lathe([[-0.05, 0.19], [0.62, 0.15], [0.622, 0.18], [0.68, 0.18], [0.682, 0.004]], { n: 4, hard: true, blunt: true, c: (u) => mixc(D, W, Math.min(1, u * 1.5)), tag: SKIN })); S.plate([[-0.4, 0.6], [0.4, 0.6], [0.4, 0.8], [0.28, 0.8], [0.28, 0.88], [0.14, 0.88], [0.14, 0.8], [-0.02, 0.8], [-0.02, 0.92], [-0.18, 0.86], [-0.18, 0.8], [-0.4, 0.78]], 0.1, { wall: 0.1, c: (q) => (q ? D : W), tag: SKIN }); for (const x of [-0.27, 0.27]) hole(x, 0.36, 0.115, 0, 0.03, 0.055); }
  return S.done();
}
// a brilliant-cut stone standing on its point
function diamondDef(c) { const S = new Skin(), A = [lt(c, 0.12), lt(c, 0.5), lt(c, 0.72), lt(c, 0.3)]; S.bone('o', 0, 0, 0); const F = (R, ry, cc) => S.at([0, 0, 0], [0, ry, 0], 1, () => S.lathe(R, { n: 8, hard: true, blunt: true, c: cc, tag: GEM })); F([[-0.62, 0.006], [-0.02, 0.5], [0.04, 0.5], [0.24, 0.3], [0.242, 0.004]], 0, (u, d) => A[Math.abs(Math.round((Math.atan2(d.z, d.x) / TAU + 1) * 8 + u * 3)) % 4]); return S.done(); }
// a brass main bent over like a gate, flanges along it and five valve wheels on its back
function mainDef() {
  const S = new Skin(), N = 13, at = (u) => { const a = PI * (1 - u); return [C0(a) * 0.95, S0(a) * 0.82, 0]; }; S.bone('o', 0, 0, 0); S.tube(Array.from({ length: N }, (_, i) => { const p = at(i / (N - 1)); return [p[0], p[1] - (i === 0 || i === N - 1 ? 0.12 : 0), 0, 0.085, 0.085]; }), { n: 14, sub: 2, c: BRASS, tag: METAL });
  for (let i = 0; i < 5; i++) { const u = (i + 0.5) / 5, p = at(u), a = PI * (1 - u) - PI / 2; S.at(p, [0, 0, a], 1, () => { S.lathe([[-0.05, 0.12], [0.05, 0.12]], { axis: 'x', n: 14, blunt: true, hard: true, c: 0xa8762a, tag: METAL }); S.lathe([[0.06, 0.04], [0.2, 0.03]], { n: 8, c: 0x8a6426, tag: METAL }); S.at([0, 0.2, 0], [0.5, 0, 0], 1, () => { S.ring([0, 0, 0], 0.105, 0.018, 0.018, { axis: 'y', m: 16, c: 0xc8362a, tag: PLAIN }); for (const q of [0, PI / 3, PI / 1.5]) S.tube([[C0(q) * -0.1, 0, S0(q) * -0.1, 0.012, 0.012], [C0(q) * 0.1, 0, S0(q) * 0.1, 0.012, 0.012]], { n: 5, sub: 1, c: 0xc8362a, tag: PLAIN }); }); }); }
  return S.done();
}
// a writing brush, its tip at the origin and its handle along +Y: hair full of ink, a collar of horn, bamboo with its joints, a red cord to hang it by
function brushDef() {
  const S = new Skin(); S.bone('o', 0, 0, 0); S.lathe([[0, 0.004], [0.05, 0.024], [0.13, 0.058], [0.21, 0.07], [0.29, 0.056], [0.33, 0.044]], { n: 18, sub: 2, c: (u) => (u < 0.7 ? 0x0c0912 : 0xe8dcc0), tag: GLOSS });
  S.lathe([[0.315, 0.044], [0.325, 0.056], [0.4, 0.052], [0.41, 0.04]], { n: 16, c: 0x3a2418, tag: GLOSS }); S.lathe([[0.4, 0.034], [0.63, 0.036], [0.64, 0.042], [0.66, 0.042], [0.67, 0.036], [0.9, 0.035], [0.91, 0.041], [0.93, 0.041], [0.94, 0.034], [1.13, 0.033], [1.15, 0.022], [1.16, 0.004]], { n: 12, c: 0xd2a45c, tag: SKIN });
  S.ring([0, 1.19, 0], 0.032, 0.008, 0.008, { axis: 'z', c: 0xc8362a, tag: PLAIN, m: 14 }); return S.done();
}
function sandspikeDef() { const S = new Skin(), c = (u) => mixc(0xb98f52, 0xf0d59a, u); S.bone('o', 0, 0, 0); const P = Array.from({ length: 13 }, (_, i) => { const u = i / 12, r = 0.21 * (1 - u) ** 0.8 + 0.004; return [S0(u * 9) * 0.03 * (1 - u), C0(u * 9) * 0.03 * (1 - u), -0.55 + u * 1.2, r * (i % 2 ? 1.08 : 0.9), r * (i % 2 ? 1.08 : 0.9)]; }); S.tube(P, { n: 12, sub: 2, c, tag: SKIN }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.spike([C0(a) * 0.17, S0(a) * 0.17, -0.52], [C0(a) * 0.3, S0(a) * 0.3, -0.12 - (i % 2) * 0.12], 0.08, { c: 0xcfa463, tag: SKIN, n: 7 }); } return S.done(); }
function duneDef() {      // a dune on the move: a long windward back, a sharp crest that leans over a steep face, ripples across it
  const S = new Skin(), pro = (u) => (u < 0.7 ? S0(u / 0.7 * PI / 2) ** 1.5 : Math.max(0, 1 - ((u - 0.7) / 0.3) ** 1.25)); S.bone('o', 0, 0, 0);
  S.sheet(22, 22, (u, v) => { const x = (v - 0.5) * 2, w = Math.cos(x * PI / 2) ** 0.8 * (1 + 0.08 * S0(x * 7)), h = pro(u) * w * 0.66; return [x * 0.95, h - 0.05, -0.78 + u * 1.16 + h * h * 0.62 - x * x * 0.32]; }, { c: (u, v) => mixc(u > 0.7 ? 0x9a7238 : 0xc89c58, 0xf6e0ac, u > 0.7 ? (1 - u) * 1.4 : pro(u)), tag: SKIN, thick: 0.03 });
  return S.done((t, B) => { B.o.scale.set(1, 1 + S0(t * 9) * 0.06, 1); });
}

// a wall of bedrock torn out of the ground, one high and two and a half across: six slabs side by side, layered, moss along the top, rubble at its foot
function slabDef() {
  const S = new Skin(), r = seeded(17); S.bone('o', 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const h = 1.04 - Math.abs(i - 2.5) * 0.09 + (r() - 0.5) * 0.14, q = 0.22 + r() * 0.03, O = [[-q, -0.12], [q, -0.12], [q + 0.02, h * 0.36], [q - 0.03, h * 0.7], [q - 0.06, h * 0.95], [0.02, h], [-q + 0.05, h * 0.9], [-q - 0.02, h * 0.5]];
    S.at([(i - 2.5) * 0.42, 0, (r() - 0.5) * 0.1], [(r() - 0.5) * 0.12, (r() - 0.5) * 0.3, (r() - 0.5) * 0.12], 1, () => S.plate(O, 0.15, { bevel: 0.05, wall: 0.08, tag: SKIN, mix: (k, x, y) => (y > h * 0.86 ? 0.95 : 0), c: (k, x, y) => mixc(0x6b5a46, 0xa8947a, sat(0.25 + y * 0.5 + (Math.floor(y * 7) % 2 ? 0.16 : 0))) }));
  }
  for (let i = 0; i < 7; i++) S.at([(i - 3) * 0.38 + (r() - 0.5) * 0.2, 0.02, (r() < 0.5 ? -1 : 1) * (0.2 + r() * 0.1)], [r() * 3, r() * 3, 0], 1, () => S.rock(0.1 + r() * 0.07, r, { c: (h) => mixc(0x5e4e3c, 0x9a876c, sat(0.5 + h * 0.6)) }));
  return S.done();
}
// a straw hive: rolls of straw one on another, a dark door, honey running down from it
function hiveDef() {
  const S = new Skin(), W = [0.1, 0.24, 0.34, 0.4, 0.43, 0.42, 0.37, 0.28], rows = []; S.bone('o', 0, 0, 0); W.forEach((q, i) => { const y = 0.42 - i * 0.115; rows.push([y + 0.05, q * 0.9], [y + 0.02, q], [y - 0.02, q], [y - 0.05, q * 0.9]); });
  S.lathe(rows, { n: 20, tag: SKIN, c: (u) => mixc(0xb9761a, 0xf6c654, 0.5 + 0.5 * C0(u * 8 * TAU)) }); S.ball(0, -0.06, 0.4, 0.1, 0.12, 0.05, { c: 0x1a0f08, n: 12 });
  for (const [x, h] of [[0.02, 0.24], [-0.07, 0.15], [0.09, 0.12]]) S.tube([[x, -0.14, 0.42, 0.03, 0.02], [x, -0.14 - h * 0.6, 0.41, 0.022, 0.016], [x, -0.14 - h, 0.37, 0.032, 0.022]], { n: 8, sub: 2, c: 0xffa81c, tag: GLOSS }); return S.done(tumble(7, 2, 0));
}
// a lance grown out of bone: a long cone with two ridges winding round it to the point. It leads along +Z
function drillDef() {
  const S = new Skin(), R = (u) => 0.115 * (1 - u) ** 0.8 + 0.004; S.bone('o', 0, 0, 0); S.tube(Array.from({ length: 9 }, (_, i) => { const u = i / 8; return [0, 0, -0.5 + u * 1.05, R(u) * 0.86, R(u) * 0.86]; }), { n: 12, sub: 2, c: (u) => mixc(0xcabb9c, 0xf6f0e0, u), tag: SKIN });
  for (const k of [0, PI]) S.tube(Array.from({ length: 25 }, (_, i) => { const u = i / 24, a = k + u * TAU * 2.6; return [C0(a) * R(u) * 0.95, S0(a) * R(u) * 0.95, -0.48 + u * 0.98, 0.03 * (1 - u) + 0.006, 0.026 * (1 - u) + 0.005]; }), { n: 6, sub: 1, c: 0xfffaf0, tag: SKIN });
  S.ring([0, 0, -0.47], 0.105, 0.035, 0.03, { c: 0xb8a686, n: 8, m: 16 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; S.spike([C0(a) * 0.1, S0(a) * 0.1, -0.46], [C0(a) * 0.24, S0(a) * 0.24, -0.6], 0.035, { c: 0xe8dfc8 }); } return S.done();
}

// ───────── bells, clocks, wheels, shields ─────────
function combDef() {      // a piece of honeycomb: seven cells, some of them full
  const S = new Skin(), R = 0.27; S.bone('o', 0, 0, 0);
  for (let i = 0; i < 7; i++) { const a = PI / 6 + (i - 1) * PI / 3, d = i ? R * 1.74 : 0; S.at([C0(a) * d, S0(a) * d, 0], [0, 0, 0], 1, () => { S.plate(circ(R, 6), 0.12, { holes: [circ(R * 0.76, 6)], bevel: 0.03, tag: GLOSS, c: (q) => (q ? 0xffd678 : 0xd68a1e) }); if (i % 3) S.plate(circ(R * 0.76, 6), 0.08, { bevel: 0.01, tag: GLOSS, c: 0xffa81c, ink: 0 }); }); }
  return S.done();
}
function bellDef() {
  const S = new Skin(), B1 = 0xb98232, B2 = 0x6f8f62, w = 'o'; S.bone('o', 0, 0.5, 0);
  S.lathe([[0.43, 0.04], [0.415, 0.15], [0.375, 0.225], [0.3, 0.268], [0.1, 0.298], [-0.16, 0.322], [-0.34, 0.35], [-0.42, 0.392], [-0.46, 0.4], [-0.47, 0.36]], { n: 28, sub: 2, c: (u, d, p) => (S0(p.y * 31 + d.x * 5) * S0(d.z * 6 + p.y * 9) > 0.62 ? B2 : B1), tag: METAL, w }); S.lathe([[-0.475, 0.355], [-0.468, 0.02]], { n: 22, c: 0x1c140c, w, ink: 0 });
  for (const [y, r] of [[0.27, 0.28], [0.03, 0.31], [-0.12, 0.322], [-0.36, 0.362]]) S.ring([0, y, 0], r, 0.014, 0.018, { axis: 'y', c: 0xe0b050, tag: METAL, m: 28, n: 6, w }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; S.tube([[0.27, 0.2], [0.03, 0.312], [-0.12, 0.325], [-0.36, 0.355]].map(([y, r], j) => { const q = j ? r : 0.283; return [C0(a) * q, y, S0(a) * q, 0.03, 0.012, w]; }), { n: 6, sub: 1, ref: [-S0(a), 0, C0(a)], c: 0xe0b050, tag: METAL }); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { if (i % 4 === 2) continue; const a = i / 16 * TAU, y = 0.215 - r * 0.062, q = 0.283 + r * 0.008; S.spike([C0(a) * q, y, S0(a) * q], [C0(a) * (q + 0.05), y, S0(a) * (q + 0.05)], 0.02, { c: 0xe8bc60, tag: METAL, w, n: 5, ink: 0.5 }); }
  for (let i = 0; i < 4; i++) { const a = i * PI / 2; S.at([C0(a) * 0.33, -0.235, S0(a) * 0.33], [0, -a + PI / 2, 0], 1, () => { S.plate(starO(8, 0.095, 0.062), 0.022, { bevel: 0.018, c: 0xf0cc78, tag: METAL }); S.ball(0, 0, 0.02, 0.03, 0.03, 0.018, { c: 0xe0b050, tag: METAL, ink: 0.3, w }); }); }
  S.tube([[0.13, 0.41, 0, 0.036, 0.036, w], [0.13, 0.52, 0, 0.034, 0.034, w], [0.06, 0.59, 0, 0.032, 0.032, w], [-0.06, 0.59, 0, 0.032, 0.032, w], [-0.13, 0.52, 0, 0.034, 0.034, w], [-0.13, 0.41, 0, 0.036, 0.036, w]], { n: 8, sub: 3, ref: [0, 0, 1], c: B1, tag: METAL }); for (const s of [1, -1]) { S.ball(s * 0.165, 0.46, 0, 0.05, 0.05, 0.045, { c: B1, tag: METAL, w }); S.spike([s * 0.17, 0.48, 0], [s * 0.25, 0.44, 0], 0.03, { c: B1, tag: METAL, w }); }
  return S.done((t, B) => { B.o.rotation.set(S0(t * 9) * 0.16, 0, S0(t * 9 + 1) * 0.1); });
}
function clockDef(A) {
  const S = new Skin(), w = 'o'; S.bone('o', 0, 0, 0).bone('m', 0, 0, 0.075, 'o').bone('h', 0, 0, 0.075, 'o'); S.lathe([[-0.085, 0.2], [-0.075, 0.36], [-0.03, 0.445], [0.03, 0.455], [0.06, 0.435], [0.075, 0.4], [0.05, 0.38]], { axis: 'z', n: 32, sub: 1, c: GOLD, tag: METAL, w, open: 'last' }); S.at([0, 0, 0.058], [0, 0, 0], 1, () => S.plate(circ(0.39, 32), 0.004, { c: CREAM, ink: 0, w })); S.at([0, 0, 0.062], [0, 0, 0], 1, () => S.plate(circ(0.2, 26), 0.004, { c: lt(A, 0.55), ink: 0, w }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, big = i % 3 === 0; S.at([S0(a) * 0.325, C0(a) * 0.325, 0.066], [0, 0, -a], 1, () => { for (const x of big ? [-0.022, 0, 0.022] : [0]) S.plate([[x - 0.007, -0.045], [x + 0.007, -0.045], [x + 0.007, 0.045], [x - 0.007, 0.045]], 0.004, { c: 0x2a2030, ink: 0, w }); }); }
  S.at([0, 0, 0.074], [0, 0, 0], 1, () => { S.plate(smooth([[0.012, -0.08], [0.016, 0.1], [0.032, 0.17], [0, 0.31], [-0.032, 0.17], [-0.016, 0.1], [-0.012, -0.08]], 2), 0.006, { c: 0x2a2030, w: 'm', ink: 0.3 }); S.plate(smooth([[0.014, -0.05], [0.018, 0.05], [0.045, 0.1], [0, 0.2], [-0.045, 0.1], [-0.018, 0.05], [-0.014, -0.05]], 2), 0.009, { c: 0x5a2030, w: 'h', ink: 0.3 }); }); S.ball(0, 0, 0.085, 0.03, 0.03, 0.016, { c: GOLD, tag: METAL, w, ink: 0.4 });
  S.lathe([[0.44, 0.045], [0.5, 0.045], [0.51, 0.06], [0.57, 0.06], [0.58, 0.04]], { n: 12, c: GOLD, tag: METAL, w }); S.ring([0, 0.65, 0], 0.085, 0.018, 0.018, { c: GOLD, tag: METAL, m: 18, n: 7, w }); for (let i = 0; i < 4; i++) S.at([0.06 + i * 0.075, 0.77 + S0(i) * 0.04, -i * 0.05], [i % 2 ? PI / 2 : 0, 0, -0.9], 1, () => S.ring([0, 0, 0], 0.045, 0.012, 0.012, { sy: 1.4, c: GOLD, tag: METAL, m: 12, n: 5, w }));
  return S.done((t, B) => { B.m.rotation.z = -t * 14; B.h.rotation.z = -t * 1.6; B.o.rotation.z = S0(t * 5) * 0.1; }, (g, B) => { add(B, 'o', once('dome', () => new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, PI / 2)), glass(0xffffff, { a: 0.05 }), [0, 0, 0.055], [0.39, 0.09, 0.39], [PI / 2, 0, 0]); });
}
function handOfClockDef(A) { const S = new Skin(); S.bone('o', 0, 0, 0); S.at([0, 0, 0], [0, PI / 2, 0], 1, () => S.at([0, 0, 0], [0, 0, 0], [-1, 1, 1], () => { S.plate(smooth([[0.72, 0.001], [0.56, 0.05], [0.44, 0.13], [0.33, 0.1], [0.28, 0.035], [0.0, 0.028], [-0.3, 0.036], [-0.3, -0.036], [0.0, -0.028], [0.28, -0.035], [0.33, -0.1], [0.44, -0.13], [0.56, -0.05]], 3), 0.028, { bevel: 0.022, holes: [circ(0.045, 12, 0.43, 0)], c: (k) => (k ? 0xffe08a : 0x2a2438), tag: METAL }); S.plate(circ(0.115, 22, -0.4, 0), 0.03, { bevel: 0.018, holes: [circ(0.055, 16, -0.4, 0)], c: GOLD, tag: METAL, smooth: true }); })); S.ball(0, 0, -0.4, 0.045, 0.045, 0.045, { c: A, tag: GLOW, n: 10 }); return S.done((t, B) => { B.o.rotation.z = t * 6; }); }
function gearDef(k, A, brass) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'saw') { const T = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, q = TAU / 18; T.push([C0(a) * 0.42, S0(a) * 0.42], [C0(a + q * 0.62) * 0.55, S0(a + q * 0.62) * 0.55], [C0(a + q * 0.78) * 0.45, S0(a + q * 0.78) * 0.45]); } S.plate(T, 0.016, { bevel: 0.016, holes: [circ(0.06, 14), ...[0, 1, 2, 3].map((i) => circ(0.045, 9, C0(i * PI / 2) * 0.25, S0(i * PI / 2) * 0.25))], c: (q) => (q ? 0xf6f9ff : 0x9aa5b6), tag: METAL }); S.ring([0, 0, 0], 0.13, 0.02, 0.026, { c: A, m: 22, tag: METAL }); return S.done(spinner(26)); }
  S.plate(gearO(12, 0.5, 0.1), 0.07, { bevel: 0.018, wall: 0.05, holes: [circ(0.1, 14), ...[0, 1, 2, 3, 4].map((i) => circ(0.075, 11, C0(i * TAU / 5) * 0.25, S0(i * TAU / 5) * 0.25))], c: (q) => (brass ? (q === 2 ? 0x7a4a1c : q ? 0xffdc94 : 0xd2943e) : q === 2 ? 0x6b7486 : q ? 0xd9e0ea : 0x8d97a8), tag: METAL }); for (const s of [1, -1]) { S.ring([0, 0, s * 0.07], 0.13, 0.026, 0.024, { c: A, m: 20, tag: METAL }); S.ring([0, 0, s * 0.07], 0.365, 0.013, 0.012, { c: brass ? 0x6a3c14 : 0x5a6272, m: 26, n: 6, tag: METAL, ink: 0.3 }); } return S.done(spinner(9));
}
function goldbarDef() { const S = new Skin(); S.bone('o', 0, 0, 0); S.tube([[-0.42, 0, 0, 0.2, 0.13], [-0.4, 0, 0, 0.24, 0.16], [0.4, 0, 0, 0.24, 0.16], [0.42, 0, 0, 0.2, 0.13]], { n: 4, sub: 1, sq: 1, ref: [0, 0.707, 0.707], hard: true, blunt: true, c: GOLD, tag: METAL }); S.at([0, 0.135, 0], [-PI / 2, 0, 0], 1, () => { S.plate(rrect(0.5, 0.16, 0.03), 0.012, { bevel: 0.01, c: 0xffe08a, tag: METAL, ink: 0.4 }); S.plate(starO(5, 0.06, 0.026), 0.02, { c: BRASS, ink: 0 }); }); return S.done(tumble(2, 3, 0)); }
function maskDef(A) { const S = new Skin(); S.bone('o', 0, 0, 0); S.sheet(12, 12, (u, v) => { const y = 0.5 - u, x = (v - 0.5) * 2, w = 0.36 * Math.sqrt(Math.max(0.02, 1 - (y * (y > 0 ? 1.75 : 1.95)) ** 2)) * (y < -0.1 ? 1 - (-0.1 - y) * 0.7 : 1); return [x * w, y * 1.05, 0.2 * (1 - x * x) + 0.05 * Math.exp(-((x / 0.2) ** 2) - ((y + 0.02) / 0.13) ** 2)]; }, { c: (u, v, s) => (s > 0 ? (v > 0.5 ? 0xfffaf4 : A) : 0x3a2a30), thick: 0.012 }); S.both([[0.06, 0.09, 0.2, 0.004, 0.004], [0.15, 0.12, 0.17, 0.05, 0.022], [0.24, 0.17, 0.1, 0.004, 0.004]], { n: 8, sub: 3, ref: [0, 1, 0], c: NIGHT, ink: 0 }); S.tube([[-0.15, -0.2, 0.17, 0.006, 0.006], [-0.06, -0.27, 0.195, 0.032, 0.016], [0.06, -0.27, 0.195, 0.032, 0.016], [0.17, -0.17, 0.155, 0.006, 0.006]], { n: 8, sub: 3, ref: [0, 1, 0], c: NIGHT, ink: 0 }); S.at([0.17, -0.06, 0.185], [0, 0.4, 0], 0.5, () => S.plate(SUIT.diamond, 0.012, { c: 0xd8364a, ink: 0 })); return S.done((t, B) => { B.o.rotation.set(0, S0(t * 5) * 0.5, S0(t * 4) * 0.12); }); }
function wheelDef(k, A, D) {      // it rolls: its axle lies along x
  const S = new Skin(), fire = k === 'fire', eng = k === 'engine'; S.bone('o', 0, 0, 0); S.at([0, 0, 0], [0, PI / 2, 0], 1, () => {
    S.ring([0, 0, 0], 0.44, eng ? 0.075 : 0.05, eng ? 0.075 : 0.05, { m: 30, n: 8, c: fire ? 0x3a1512 : eng ? 0x2a2836 : lt(A, 0.3), tag: eng || fire ? METAL : GEM }); S.ring([0, 0, 0], 0.44, 0.022, eng ? 0.085 : 0.06, { m: 30, n: 6, c: fire ? 0xffb03a : A, tag: GLOW, ink: 0 }); S.lathe([[-0.075, 0.06], [-0.05, 0.1], [0.05, 0.1], [0.075, 0.06]], { axis: 'z', n: 14, c: fire ? 0xe9a032 : eng ? 0x4a4658 : lt(A, 0.6), tag: METAL }); const n = eng ? 6 : 8;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; S.at([0, 0, 0], [0, 0, a], 1, () => S.plate(eng ? [[0.09, 0.05], [0.4, 0.02], [0.4, -0.02], [0.09, -0.05]] : smooth([[0.09, 0.022], [0.26, 0.04], [0.4, 0.016], [0.4, -0.016], [0.26, -0.04], [0.09, -0.022]], 2), 0.018, { bevel: 0.01, c: fire ? 0xe9a032 : eng ? 0x5a5570 : A, tag: METAL })); if (eng) S.at([C0(a + 0.5) * 0.44, S0(a + 0.5) * 0.44, 0], [0, 0, a + 0.5], 1, () => S.plate([[0.0, 0.07], [0.12, 0.05], [0.12, -0.05], [0, -0.07]], 0.09, { bevel: 0.02, wall: 0.06, c: 0x3a3648, tag: METAL })); } });
  return S.done((t, B) => { B.o.rotation.x = t * 13; }, fire || k === 'wind' ? (g, B) => { const f = fire ? ['#ff8a2a', '#ffe08a', '#e0301a'] : [new THREE.Color(...mixc(A, A, 0)).getStyle(), '#ffffff', new THREE.Color(...mixc(D, D, 0)).getStyle()]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, m = fire ? add(B, 'o', GEO.sheet(), energy('blaze', f, { a: 2, b: 2, fire }), [0, S0(a) * 0.43, C0(a) * 0.43], [0.17, 0.5, 1]) : add(B, 'o', GEO.tongue(), energy('strand', f, { a: 0.8 }), [0, S0(a) * 0.45, C0(a) * 0.45], [0.1, 0.3, 0.12]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, S0(a) * 0.75 + C0(a) * 0.65, C0(a) * 0.75 - S0(a) * 0.65).normalize()); } } : undefined);
}
function shieldDef(gold, A) {
  const S = new Skin(), O = smooth([[-0.36, 0.5], [0, 0.56], [0.36, 0.5], [0.42, 0.42], [0.42, 0.0], [0.33, -0.32], [0, -0.62], [-0.33, -0.32], [-0.42, 0.0], [-0.42, 0.42]], 3), sc = (k, o = O) => o.map(([x, y]) => [x * k, y * k]), F = gold ? 0xf4efe2 : 0x3f6485, R = gold ? GOLD : 0xd5dde8; S.bone('o', 0, 0, 0);
  S.plate(O, 0.05, { bevel: 0.03, wall: 0.03, c: R, tag: METAL }); for (const k of [1, -1]) { S.at([0, 0, k * 0.034], [0, k > 0 ? 0 : PI, 0], 1, () => { S.plate(sc(0.84), 0.034, { bevel: 0.05, c: F }); S.plate([[-0.045, 0.45], [0.045, 0.45], [0.045, 0.16], [0.32, 0.16], [0.32, 0.07], [0.045, 0.07], [0.045, -0.44], [-0.045, -0.44], [-0.045, 0.07], [-0.32, 0.07], [-0.32, 0.16], [-0.045, 0.16]], 0.046, { bevel: 0.01, c: gold ? GOLD : 0xeaf2fa, tag: METAL }); }); S.at([0, 0.115, k * 0.07], [0, k > 0 ? 0 : PI, 0], 1, () => { S.lathe([[0, 0.15], [0.03, 0.14], [0.06, 0.1], [0.08, 0.04]], { axis: 'z', n: 18, c: R, tag: METAL }); S.ball(0, 0, 0.075, 0.05, 0.05, 0.035, { c: A, tag: GEM, n: 10 }); }); }      // its back carries the arms too: whoever throws it sees that side (blank, it read as a gravestone)
  for (let i = 0; i < O.length; i += 3) S.ball(O[i][0] * 0.92, O[i][1] * 0.92, 0.05, 0.02, 0.02, 0.014, { c: lt(R, 0.4), tag: METAL, n: 6, ink: 0.4 });
  return S.done();
}

function magnetDef() {      // the poles lead along +Z, red and blue halves, bare steel tips
  const S = new Skin(), arm = (s, z0, z1, c, tag) => S.tube([[s * 0.24, 0, z0, 0.115, 0.1], [s * 0.24, 0, z1, 0.115, 0.1]], { n: 12, sub: 1, sq: 0.55, c, tag, blunt: true }); S.bone('o', 0, 0, 0);
  for (const [s, c] of [[1, 0xe23a48], [-1, 0x3a72e8]]) { arm(s, 0.06, 0.3, c, GLOSS); arm(s, 0.3, 0.46, 0xd6dde8, METAL); S.tube(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * PI / 2; return [s * C0(a) * 0.24, 0, 0.06 - S0(a) * 0.24, 0.1, 0.115]; }), { n: 12, sub: 2, sq: 0.55, ref: [0, 1, 0], c, tag: GLOSS, blunt: true }); }
  return S.done((t, B) => { B.o.rotation.z = S0(t * 9) * 0.25; }, (g, B) => { for (let i = 0; i < 4; i++) { const m = add(B, 'o', once('field' + i, () => new THREE.TorusGeometry(0.24, 0.02, 6, 22, PI)), energy('strand', i % 2 ? ['#5a9aff', '#e0ecff', '#1a3aa0'] : ['#ff5a66', '#ffe0e2', '#a01422'], { b: 2.4 }), [0, 0, 0.46], [1, 0.7 + i * 0.55, 1]); m.rotation.set(PI / 2, 0, 0); } });
}
// a core that pulls: an iron ball, red above and blue below, a steel band bolted round its middle and a steel pole at each end; the lines of its pull loop from one pole to the other. A plus and a minus say which is which
function lodeDef() {
  const S = new Skin(), R = 0.42, P = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => i / 8 * PI); S.bone('o', 0, 0, 0).bone('f', 0, 0, 0, 'o');
  S.ball(0, 0, 0, R, R, R, { n: 26, sub: 3, c: (u, d) => (d.y > 0 ? 0xe23a48 : 0x2f6af0), tag: GLOSS, w: 'o' }); S.ring([0, 0, 0], R + 0.005, 0.055, 0.03, { axis: 'y', m: 34, c: 0xc9d2de, tag: METAL, w: 'o' });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; S.ball(C0(a) * (R + 0.03), 0, S0(a) * (R + 0.03), 0.03, 0.03, 0.03, { c: 0x5a6272, tag: METAL, n: 7, ink: 0.3, w: 'o' }); }
  for (const k of [1, -1]) S.lathe([[k * 0.36, 0.17], [k * 0.45, 0.17], [k * 0.52, 0.12], [k * 0.53, 0.02]].sort((p, q) => p[0] - q[0]), { axis: 'y', n: 18, c: 0xdfe6ef, tag: METAL, w: 'o' });
  for (const z of [1, -1]) { S.at([0, 0.2 * 1, z * 0.375], [z > 0 ? -0.48 : 0.48, z > 0 ? 0 : PI, 0], 1, () => S.plate([[-0.03, 0.1], [0.03, 0.1], [0.03, 0.03], [0.1, 0.03], [0.1, -0.03], [0.03, -0.03], [0.03, -0.1], [-0.03, -0.1], [-0.03, -0.03], [-0.1, -0.03], [-0.1, 0.03], [-0.03, 0.03]], 0.012, { c: 0xffffff, tag: GLOW, ink: 0, w: 'o' })); S.at([0, -0.2, z * 0.375], [z > 0 ? 0.48 : -0.48, z > 0 ? 0 : PI, 0], 1, () => S.plate([[-0.1, 0.03], [0.1, 0.03], [0.1, -0.03], [-0.1, -0.03]], 0.012, { c: 0xffffff, tag: GLOW, ink: 0, w: 'o' })); }
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, big = i % 2; S.tube(P.map((t) => { const r = 0.1 + (big ? 0.78 : 0.6) * S0(t) ** 0.8, y = C0(t) * (big ? 0.74 : 0.6); return [C0(a) * r, y, S0(a) * r, 0.018, 0.018]; }), { n: 6, sub: 3, c: (u, d, p) => (p.y > 0 ? 0xff8a92 : 0x8ab4ff), tag: GLOW, ink: 0.5, w: 'f' }); }
  return S.done((t, B) => { B.f.rotation.y = t * 2.4; });
}
// a snowflake: six arms, two pairs of twigs on each
function flakeDef() {
  const S = new Skin(), bar = (x, w, l) => [[x, w], [x + l - w, w], [x + l, 0], [x + l - w, -w], [x, -w]]; S.bone('o', 0, 0, 0);
  for (let i = 0; i < 6; i++) S.at([0, 0, 0], [0, 0, i * PI / 3], 1, () => { S.plate(bar(0, 0.034, 0.5), 0.02, { c: 0xffffff, tag: GLOW, ink: 0.7 }); for (const [x, l] of [[0.2, 0.17], [0.32, 0.13]]) for (const k of [1, -1]) S.at([x, 0, 0], [0, 0, k * PI / 3], 1, () => S.plate(bar(0, 0.024, l), 0.018, { c: 0xe6f6ff, tag: GLOW, ink: 0.7 })); });
  return S.done((t, B) => { B.o.rotation.z = t * 1.6; });
}
// ───────── moons, stars, mirrors, doors ─────────
function moonDef(A, blood) {
  const S = new Skin(), R = 0.38, Q = [], N = 16; S.bone('o', 0, 0, 0); for (let i = 0; i <= N; i++) { const t = i / N, a = 0.95 + t * (TAU - 1.9), w = 0.17 * S0(t * PI) ** 0.8 + 0.004; Q.push([C0(a) * (R - w * 0.35), S0(a) * (R - w * 0.35), 0, w, w * 0.72]); } S.tube(Q, { n: 14, sub: 2, ref: [0, 0, 1].map((v, i) => [0, 0, 1][i]), c: (u, d, p) => { const q = S0(p.x * 21 + 1) * S0(p.y * 17 + 2) * S0(p.z * 19 + p.x * 9); return q > 0.38 ? dk(A, blood ? 0.42 : 0.16) : blood ? A : lt(A, 0.55); }, tag: PLAIN });
  for (const [a, r, q] of [[2.6, 0.33, 0.042], [3.3, 0.35, 0.055], [3.9, 0.31, 0.034], [2.1, 0.36, 0.03]]) S.ring([C0(a) * r, S0(a) * r, 0.108], q, 0.009, 0.012, { m: 12, n: 5, c: blood ? dk(A, 0.5) : lt(A, 0.8), ink: 0 }); S.at([0.24, 0.02, 0.02], [0, 0, 0.2], 1, () => S.plate(starO(4, 0.12, 0.034), 0.02, { bevel: 0.02, c: 0xfffbe0, tag: GLOW }));
  return S.done((t, B) => { B.o.rotation.z = t * 5; });
}
function starDef(A) { const S = new Skin(); S.bone('o', 0, 0, 0); for (const s of [1, -1]) { const P = starO(5, 0.5, 0.22), n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], H = 0.17 * s, up = i % 2; const G = S.part(), W = S.weights('o'), c = up ? lt(A, 0.5) : A; [[0, 0, H], [a[0], a[1], 0], [b[0], b[1], 0]].forEach((p) => G.put(new THREE.Vector3(...p), c, GEM, 0, [0, 0, 0], W)); G.F.push(0, 1, 2); G.normals(); G.K = [[0, 0, s], [a[0], a[1], s * 0.1], [b[0], b[1], s * 0.1]].map((v) => new THREE.Vector3(...v).normalize()); G.emit(s < 0, true, 1.3); } } S.ball(0, 0, 0, 0.1, 0.1, 0.2, { c: 0xffffff, tag: GLOW, ink: 0 }); return S.done((t, B) => { B.o.rotation.set(0.25 * S0(t * 4), t * 3, t * 4); }); }
function sunDef(A) {      // a bright disc, a band of flame round it, long curved rays that turn one way and short ones between that turn the other
  const S = new Skin(), Y = 0xffd84a, O = 0xff9a24; S.bone('o', 0, 0, 0).bone('r', 0, 0, 0, 'o').bone('q', 0, 0, 0, 'o');
  S.ball(0, 0, 0, 0.29, 0.29, 0.15, { n: 24, sub: 2, c: (u, d) => (d.x * -0.5 + d.y * 0.7 > 0.35 ? 0xfffbe2 : 0xfff0a8), tag: GLOW, w: 'o' }); S.ring([0, 0, 0], 0.305, 0.028, 0.05, { m: 30, n: 7, c: O, tag: GLOW, w: 'o' });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; S.at([0, 0, 0], [0, 0, a], 1, () => S.plate(smooth([[0.33, 0.085], [0.42, 0.075], [0.52, 0.02], [0.6, -0.09], [0.5, -0.045], [0.42, -0.045], [0.33, -0.06]], 3), 0.02, { bevel: 0.012, c: (k) => (k ? Y : O), tag: GLOW, w: 'r' })); S.at([0, 0, 0], [0, 0, a + 0.35], 1, () => S.plate(smooth([[0.33, 0.045], [0.46, 0.0], [0.33, -0.045]], 2), 0.014, { bevel: 0.01, c: 0xff6a1a, tag: GLOW, w: 'q' })); }
  return S.done((t, B) => { B.r.rotation.z = t * 1.8; B.q.rotation.z = -t * 1.2; const k = 1 + S0(t * 11) * 0.05; B.q.scale.set(k, k, 1); });
}
function mirrorDef(k, A) {
  const S = new Skin(); S.bone('o', 0, 0, 0);
  if (k === 'shard') { S.plate([[0.02, 0.56], [0.2, 0.16], [0.14, -0.3], [-0.04, -0.46], [-0.2, -0.08], [-0.12, 0.2]], 0.02, { bevel: 0.035, tag: SKIN, c: 0xbfe0f4 }); return S.done((t, B) => { B.o.rotation.set(-0.75 + S0(t * 9) * 0.3, 0.5 + S0(t * 7) * 0.5, t * 8); }); }
  S.plate(circ(0.37, 34, 0, 0.04, 1, 1.32), 0.02, { bevel: 0.01, tag: SKIN, c: 0x9fd0ee }); S.ring([0, 0.04, 0], 0.4, 0.04, 0.045, { sy: 1.31, m: 40, n: 8, c: 0xdfe6f2, tag: METAL }); S.ring([0, 0.04, 0.03], 0.365, 0.012, 0.018, { sy: 1.33, m: 36, n: 6, c: GOLD, tag: METAL, ink: 0.3 });
  for (const [x, y, r] of [[0, 0.62, 0.075], [0.13, 0.57, 0.05], [-0.13, 0.57, 0.05]]) S.ball(x, y, 0.01, r, r * 1.15, 0.045, { c: 0xdfe6f2, tag: METAL, n: 10 }); S.ball(0, 0.625, 0.045, 0.036, 0.042, 0.026, { c: A, tag: GEM, n: 9 }); for (const s of [1, -1]) S.tube([[s * 0.36, 0.3, 0.02, 0.03, 0.03], [s * 0.5, 0.22, 0.03, 0.028, 0.028], [s * 0.5, 0.06, 0.03, 0.024, 0.024], [s * 0.42, 0.02, 0.03, 0.01, 0.01]], { n: 7, sub: 3, c: 0xdfe6f2, tag: METAL }); S.lathe([[-0.5, 0.05], [-0.54, 0.07], [-0.6, 0.04], [-0.78, 0.05], [-0.82, 0.03]], { n: 10, c: 0xdfe6f2, tag: METAL });
  return S.done();
}
function doorDef(A) {      // Orin's rift door: carved posts, an arch, two leaves standing open, and somewhere else behind them
  const S = new Skin(), K = 0x3a2a52, w = 'o', L = 0x5a3c7c; S.bone('o', 0, 0, 0).bone('l', -0.36, 0, 0.03, 'o').bone('r', 0.36, 0, 0.03, 'o');
  for (const s of [1, -1]) { S.tube([[s * 0.45, -0.8, 0, 0.09, 0.09, w], [s * 0.45, -0.72, 0, 0.065, 0.065, w], [s * 0.45, 0.42, 0, 0.06, 0.06, w], [s * 0.45, 0.5, 0, 0.09, 0.09, w]], { n: 8, sub: 1, c: K, tag: PLAIN, blunt: true }); for (const y of [-0.4, 0.05]) S.ring([s * 0.45, y, 0], 0.064, 0.016, 0.022, { axis: 'y', m: 12, n: 6, c: GOLD, tag: METAL, w }); }
  S.tube(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [C0(a) * 0.45, 0.48 + S0(a) * 0.36, 0, 0.065, 0.075, w]; }), { n: 8, sub: 1, ref: [0, 0, 1], c: K, blunt: true }); S.at([0, 0.86, 0.03], [0, 0, 0], 1, () => { S.plate([[-0.08, -0.09], [0.08, -0.09], [0.11, 0.09], [-0.11, 0.09]], 0.09, { bevel: 0.02, wall: 0.06, c: GOLD, tag: METAL, w }); S.ball(0, 0, 0.09, 0.05, 0.05, 0.03, { c: A, tag: GLOW, w, n: 10 }); });
  for (const [b, s] of [['l', -1], ['r', 1]]) { const D = [[0, -0.78], [0.36, -0.78], [0.36, 0.78], [0.18, 0.7], [0, 0.48]].map(([x, y]) => [s * (0.36 - x), y]); S.at([0, 0, 0.03], [0, 0, 0], 1, () => { S.plate(D, 0.025, { bevel: 0.012, wall: 0.014, c: L, tag: WOOD, w: b }); S.plate(rrect(0.2, 0.42, 0.02).map(([x, y]) => [x + s * 0.18, y - 0.45]), 0.034, { bevel: 0.012, c: K, w: b, ink: 0.4 }); S.plate(rrect(0.2, 0.42, 0.02).map(([x, y]) => [x + s * 0.18, y + 0.08]), 0.034, { bevel: 0.012, c: K, w: b, ink: 0.4 }); S.ball(s * 0.05, -0.17, 0.05, 0.028, 0.028, 0.028, { c: GOLD, tag: METAL, w: b, n: 8 }); }); }
  return S.done((t, B) => { const k = sat(t * 4); B.l.rotation.y = -k * 1.95; B.r.rotation.y = k * 1.95; }, (g, B) => { const sh = once('arch', () => { const s = new THREE.Shape(); s.moveTo(-0.42, -0.78); s.lineTo(0.42, -0.78); s.lineTo(0.42, 0.48); s.absellipse(0, 0.48, 0.42, 0.34, 0, PI, false); return new THREE.ShapeGeometry(s, 14); }); add(B, 'o', sh, whirl(A), [0, 0, -0.01], 1, [0, 0, 0], 1); });
}
function totemDef(A) {      // Kael's thunder totem: a carved storm bird's face, horns, and a ball of lightning held between them
  const S = new Skin(), w = 'o', T = WOOD; S.bone('o', 0, 0, 0); S.lathe([[-0.62, 0.27], [-0.56, 0.27], [-0.54, 0.2], [-0.12, 0.19], [-0.1, 0.225], [0.3, 0.22], [0.34, 0.16]], { n: 12, c: (u, d, p) => (p.y < -0.52 ? 0x5a5f6a : 0x8a5630), tag: T }); for (const [y, c] of [[-0.48, 0x3f8a9a], [-0.18, 0xd8452e], [0.27, 0xf0c040]]) S.ring([0, y, 0], y > 0 ? 0.225 : 0.2, 0.014, 0.03, { axis: 'y', c, m: 18, n: 6 });
  S.tube([[0, 0.13, 0.17, 0.09, 0.075], [0, 0.1, 0.3, 0.07, 0.06], [0, 0.03, 0.41, 0.035, 0.035], [0, -0.03, 0.43, 0.008, 0.008]], { n: 8, sub: 2, c: 0xf0c040 }); S.both([[0.05, 0.17, 0.2, 0.01, 0.01], [0.11, 0.2, 0.19, 0.042, 0.03], [0.18, 0.24, 0.13, 0.008, 0.008]], { n: 8, sub: 3, ref: [0, 1, 0], c: A, tag: GLOW }); S.both([[0.03, 0.21, 0.225, 0.02, 0.018], [0.12, 0.27, 0.2, 0.03, 0.022], [0.21, 0.32, 0.12, 0.012, 0.012]], { n: 7, sub: 2, c: 0x2a2028 });
  for (const s of [1, -1]) { S.at([s * 0.19, -0.02, 0], [0, 0, 0], [s, 1, 1], () => { for (let i = 0; i < 4; i++) S.plate(smooth([[0, 0.05], [0.2 + i * 0.05, 0.16 - i * 0.03], [0.44 - i * 0.05, 0.2 - i * 0.12], [0.18, 0.02 - i * 0.04], [0, -0.03]], 2).map(([x, y]) => [x, y - i * 0.09]), 0.02, { bevel: 0.012, c: [0xd8452e, 0xf0c040, 0x3f8a9a, 0xf6efe0][i], w }); }); S.tube([[s * 0.12, 0.32, 0, 0.045, 0.045], [s * 0.22, 0.45, 0, 0.036, 0.036], [s * 0.18, 0.62, 0, 0.022, 0.022], [s * 0.1, 0.7, 0, 0.005, 0.005]], { n: 8, sub: 3, c: BONE, tag: GLOSS }); }
  return S.done(undefined, (g, B) => { add(B, 'o', GEO.ball(), energy('blob', [A, '#ffffff', '#c06a00'], { b: 1.3 }), [0, 0.56, 0], 0.13); });
}
function kiteDef(A, D, W) {
  const S = new Skin(), P = [[0, 0.6], [0.4, 0.16], [0, -0.6], [-0.4, 0.16]], C = W ? [A, W, A, W] : [A, 0xfffdf6, D, 0xfffdf6]; S.bone('o', 0, 0, 0); const w = row(S, 'k', 6, [0, -0.6, 0], [0, -0.16, -0.03], 'o'), z = (x, y) => -0.09 * (x / 0.4) ** 2;
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; S.sheet(3, 3, (u, v) => { const x = (a[0] + (b[0] - a[0]) * v) * u, y = 0.16 + (a[1] - 0.16 + (b[1] - a[1]) * v) * u; return [x, y, z(x, y) + 0.05 * u * (1 - u)]; }, { c: C[i], w: 'o', thick: 0.006 }); } S.tube([[0, 0.6, 0.0, 0.012, 0.012, 'o'], [0, 0.0, 0.03, 0.012, 0.012, 'o'], [0, -0.6, 0.0, 0.012, 0.012, 'o']], { n: 6, sub: 3, c: OAK }); S.tube([[-0.4, 0.16, -0.08, 0.012, 0.012, 'o'], [0, 0.16, 0.02, 0.012, 0.012, 'o'], [0.4, 0.16, -0.08, 0.012, 0.012, 'o']], { n: 6, sub: 3, ref: [0, 1, 0], c: OAK }); S.at([0, 0.16, 0.034], [0, 0, 0], 1, () => S.plate(circ(0.09, 18), 0.008, { c: D, w: 'o', ink: 0.4 }));
  S.tube(Array.from({ length: 6 }, (_, i) => [0, -0.6 - i * 0.16, -i * 0.03, 0.008, 0.008, 'k' + i]), { n: 4, sub: 2, c: 0xfffdf6, ink: 0.5 }); for (let i = 1; i < 6; i++) S.at([0, -0.6 - i * 0.16, -i * 0.03], [0, 0, 0.2 * (i % 2 ? 1 : -1)], 1, () => { for (const s of [1, -1]) S.plate([[0, 0.012], [s * 0.11, 0.055], [s * 0.11, -0.055], [0, -0.012]], 0.008, { c: i % 2 ? D : A, w: 'k' + i }); });
  return S.done((t, B) => { stream(B, 'k', 6, t, 0.16, 0.0, 7, 0.8); B.o.rotation.set(0.08 * S0(t * 5), 0, 0.12 * S0(t * 4)); });
}
function eyeDef(A) {
  const S = new Skin(), w = 'o'; S.bone('o', 0, 0, 0).bone('i', 0, 0, 0, 'o').bone('u', 0, 0, 0, 'o').bone('d', 0, 0, 0, 'o'); S.ball(0, 0, 0, 0.34, 0.34, 0.34, { n: 22, sub: 2, c: (u, d) => (Math.abs(S0(Math.atan2(d.y, d.x) * 7) * 1) > 0.965 && d.z < 0.8 ? 0xd86a6a : 0xf6f1ea), tag: GLOSS, w });
  S.at([0, 0, 0.3], [0, 0, 0], 1, () => { S.lathe([[0.0, 0.185], [0.035, 0.165], [0.05, 0.1]], { axis: 'z', n: 24, c: A, tag: GLOW, w: 'i', ink: 0.4 }); S.at([0, 0, 0.05], [0, 0, 0], 1, () => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; S.tube([[C0(a) * 0.06, S0(a) * 0.06, 0.002, 0.004, 0.004, 'i'], [C0(a) * 0.15, S0(a) * 0.15, -0.012, 0.009, 0.004, 'i']], { n: 4, sub: 1, c: dk(A, 0.45), ink: 0 }); } S.plate(smooth([[0, 0.115], [0.036, 0], [0, -0.115], [-0.036, 0]], 4), 0.012, { c: 0x08060c, w: 'i', ink: 0 }); }); S.ball(0.06, 0.07, 0.062, 0.03, 0.03, 0.012, { c: 0xffffff, tag: GLOW, w: 'i', ink: 0 }); });
  for (const [b, s] of [['u', 1], ['d', -1]]) S.sheet(12, 6, (u, v) => { const a = (u - 0.5) * PI * 0.98, e = s * (0.42 + v * 1.1), r = 0.385; return [S0(a) * C0(e) * r * 1.04, S0(e) * r, C0(a) * C0(e) * r]; }, { c: (u, v) => (v < 0.12 ? 0x08060c : 0x2a2038), w: b, thick: 0.016 }); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; S.spike([S0(a) * 0.36, 0.17, C0(a) * 0.36], [S0(a) * 0.52, 0.32, C0(a) * 0.5], 0.022, { c: NIGHT, tag: PLAIN, w: 'u', bend: [0, -0.03, 0.03] }); }
  return S.done((t, B) => { const q = t * 0.9 % 1, bl = q < 0.12 ? S0(q / 0.12 * PI) : 0; B.u.rotation.x = bl * 0.42; B.d.rotation.x = -bl * 0.35; B.i.rotation.set(S0(t * 7) * 0.12, C0(t * 5) * 0.16, 0); });
}

// ───────── long and streaming things ─────────
function sickleDef() {      // Tarek's kama, on the end of his chain: the point leads
  const S = new Skin(), o = [], q = []; S.bone('o', 0, 0, 0); S.tube([[0, -0.12, 0.02, 0.018, 0.02], [0, -0.02, 0.0, 0.02, 0.022], [0, 0.1, 0.0, 0.02, 0.022]], { n: 8, sub: 3, c: OAK, tag: WOOD }); for (let i = 0; i <= 12; i++) { const s = i / 12, a = PI * 0.92 - s * 2.35; o.push([C0(a) * 0.15, S0(a) * 0.15]); if (i < 12) { const r = 0.15 - 0.06 * (1 - s) ** 0.6; q.push([C0(a) * r, S0(a) * r]); } }
  S.at([0, 0.08, 0.13], [0, -PI / 2, 0], 1, () => S.plate([...o, ...q.reverse()], 0.009, { bevel: 0.018, c: (k) => (k ? 0xf6f9ff : 0xa9b4c6), tag: METAL })); S.lathe([[0.085, 0.028], [0.12, 0.028]], { n: 9, c: GOLD, tag: METAL }); return S.done();
}
function chainDef() { const S = new Skin(); S.bone('o', 0, 0, 0); for (let i = 0; i < 6; i++) S.at([0, 0, -0.55 + i * 0.16], [0, 0, i % 2 ? PI / 2 : 0], 1, () => S.ring([0, 0, 0], 0.062, 0.021, 0.021, { axis: 'y', sy: 1.7, m: 14, n: 6, c: 0x9aa3b2, tag: METAL })); return S.done(); }
const linkDef = () => { const S = new Skin(); S.bone('o', 0, 0, 0); S.ring([0, 0, 0], 0.085, 0.03, 0.03, { sy: 1.5, m: 16, n: 7, c: 0xa3acbb, tag: METAL }); return S.done(); };
const vertDef = () => { const S = new Skin(), c = (u, d, p) => (p.z < -0.05 ? 0xcfc2a2 : BONE); S.bone('o', 0, 0, 0); S.lathe([[-0.07, 0.095], [-0.05, 0.105], [0, 0.078], [0.05, 0.105], [0.07, 0.095]], { n: 12, c }); S.spike([0, 0, -0.08], [0, -0.05, -0.26], 0.042, { c, tag: PLAIN, n: 7 }); S.spikes([0.08, 0, -0.03], [0.21, -0.02, -0.08], 0.034, { c, tag: PLAIN, n: 6 }); return S.done(); };
function ribbonDef(k, a, b) {
  const S = new Skin(), n = 10; S.bone('o', 0, 0, 0); const w = row(S, 'r', n, [0, 0, 0.35], [0, 0, -0.17], 'o'), W = (u) => 0.11 * (k === 'script' ? 1 : S0(Math.min(1, u * 5 + 0.25) * PI / 2)) * (u > 0.86 && k !== 'script' ? (1 - u) * 7.1 + 0.02 : 1);
  S.sheet(26, 2, (u, v) => [(v - 0.5) * 2 * W(u) * C0(u * 7) , (v - 0.5) * 2 * W(u) * S0(u * 7) * (k === 'script' ? 0.3 : 1), 0.35 - u * 1.55], { c: (u, v, s) => (k === 'script' ? 0xfaf3e2 : s > 0 ? a : b), w: (u) => w(u), thick: 0.006 }); if (k === 'script') for (let i = 0; i < 9; i++) { const u = 0.06 + i * 0.1, z = 0.35 - u * 1.55, r = seeded(i + 5), at = (q) => [C0(u * 7) * q, S0(u * 7) * 0.3 * q]; for (let j = 0; j < 4; j++) { const p = at((r() - 0.5) * 0.15), q = at((r() - 0.5) * 0.15); for (const sd of [1, -1]) S.tube([[p[0] - S0(u * 7) * 0.012 * sd, p[1] + C0(u * 7) * 0.012 * sd, z + (r() - 0.5) * 0.1, 0.009, 0.004, w(u)], [q[0] - S0(u * 7) * 0.012 * sd, q[1] + C0(u * 7) * 0.012 * sd, z + (r() - 0.5) * 0.1, 0.009, 0.004, w(u)]], { n: 4, sub: 1, c: j ? 0x17131f : 0xc02238, ink: 0 }); } }
  return S.done((t, B) => stream(B, 'r', n, t, 0.2, 0.13, 13, 0.75, 0.7));
}
function vineDef(A) {
  const S = new Skin(), n = 8; S.bone('o', 0, 0, 0); row(S, 'v', n, [0, 0, 0.45], [0, 0, -0.2], 'o'); const G1 = 0x3f7a2e, at = (u) => { const f = u * (n - 1), i = Math.min(n - 2, Math.floor(f)), q = f - i; return { ['v' + i]: 1 - q, ['v' + (i + 1)]: q }; }, X = (u) => S0(u * 8) * 0.1, Y = (u) => C0(u * 6) * 0.07;
  S.tube(Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [X(u), Y(u), 0.5 - u * 1.45, 0.02 + 0.05 * u, 0.02 + 0.05 * u, at(u)]; }), { n: 9, sub: 3, c: (u, d) => (S0(u * 60 + Math.atan2(d.y, d.x) * 2) > 0.5 ? 0x2a5a22 : G1) }); S.tube([[X(0), Y(0), 0.5, 0.02, 0.02, 'v0'], [0.03, 0.12, 0.62, 0.018, 0.018, 'v0'], [0.02, 0.2, 0.52, 0.013, 0.013, 'v0'], [0.0, 0.13, 0.46, 0.006, 0.006, 'v0']], { n: 7, sub: 3, c: G1 });
  for (let i = 0; i < 15; i++) { const u = 0.05 + i / 16, a = i * 2.4, r = 0.02 + 0.05 * u, x = X(u), y = Y(u), z = 0.5 - u * 1.45; S.spike([x + C0(a) * r * 0.7, y + S0(a) * r * 0.7, z], [x + C0(a) * (r + 0.1), y + S0(a) * (r + 0.1), z + 0.06], 0.022, { c: 0xe8d9b0, w: at(u) }); if (i % 4 === 1) S.at([x + C0(a + 2) * r, y + S0(a + 2) * r, z], [0.6, a, a + 1], 0.55, () => S.sheet(5, 3, (p, v) => { const q = (v - 0.5) * 2; return [S0(p * PI) ** 0.8 * 0.13 * q, p * 0.42, Math.abs(q) * 0.05]; }, { c: (p, v) => (v > 0.3 && v < 0.7 ? lt(A, 0.3) : 0x5aa03a), w: at(u) })); }
  return S.done((t, B) => stream(B, 'v', n, t, 0.16, 0.14, 11, 0.8, 0.6));
}
function webDef(A) { const S = new Skin(), n = 9, T = (p, q, r, sag, c) => S.tube([[...p, r, r], [(p[0] + q[0]) / 2 * sag, (p[1] + q[1]) / 2 * sag, 0, r, r], [...q, r, r]], { n: 4, sub: 2, c, tag: GLOW, ink: 0.35 }); S.bone('o', 0, 0, 0); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; T([0, 0, 0], [C0(a) * 0.52, S0(a) * 0.52, 0], 0.008, 1, 0xffffff); for (const r of [0.13, 0.24, 0.36, 0.48]) T([C0(a) * r, S0(a) * r, 0], [C0(b) * r, S0(b) * r, 0], 0.006, 0.9, r > 0.4 ? A : 0xffffff); } return S.done((t, B) => { B.o.rotation.z = t * 0.6; }); }
function inkDef(A) {      // a splash of ink on the wing: a heavy head, drops torn off behind it
  const S = new Skin(), K = 0x0e0c14; S.bone('o', 0, 0, 0); S.tube([[0, 0, 0.36, 0.03, 0.03], [0, 0.0, 0.28, 0.17, 0.16], [0, 0, 0.1, 0.25, 0.24], [0.02, 0.01, -0.1, 0.17, 0.17], [-0.02, 0.0, -0.32, 0.075, 0.08], [0.0, 0.02, -0.62, 0.02, 0.02]], { n: 14, sub: 3, c: K, tag: GLOSS }); for (const [x, y, z, r, l] of [[0.2, 0.14, -0.12, 0.07, 0.12], [-0.19, 0.12, -0.22, 0.06, 0.12], [0.05, -0.2, -0.28, 0.065, 0.11], [0.15, -0.05, -0.52, 0.04, 0.08], [-0.12, -0.08, -0.6, 0.045, 0.09], [0.02, 0.13, -0.75, 0.03, 0.06]]) S.ball(x, y, z, r, r, l, { c: K, tag: GLOSS, n: 9 }); S.tube([[0.12, 0.16, 0.2, 0.004, 0.004], [0.17, 0.13, 0.06, 0.022, 0.012], [0.12, 0.13, -0.1, 0.004, 0.004]], { n: 6, sub: 2, c: A, tag: GLOW, ink: 0 });
  return S.done((t, B) => { const q = 1 + S0(t * 16) * 0.09; B.o.scale.set(1 / q, q, 1); B.o.rotation.z = t * 6; });
}
function taijiDef() { const S = new Skin(), R = 0.5, arc = (cx, cy, r, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + C0(a) * r, cy + S0(a) * r]; }); S.bone('o', 0, 0, 0); S.ring([0, 0, 0], R + 0.02, 0.028, 0.045, { m: 40, n: 8, c: GOLD, tag: METAL }); for (const [s, c, d] of [[1, 0xf7f4ec, 0x100d15], [-1, 0x100d15, 0xf7f4ec]]) S.at([0, 0, 0], [0, 0, s > 0 ? 0 : PI], 1, () => { S.plate([...arc(0, 0, R, -PI / 2, PI / 2, 26), ...arc(0, R / 2, R / 2, PI / 2, PI * 1.5, 14).slice(1), ...arc(0, -R / 2, R / 2, PI / 2, -PI / 2, 14).slice(1, -1)], 0.03, { c, ink: 0, tag: GLOSS }); S.plate(circ(R / 6.5, 18, 0, R / 2), 0.036, { c: d, ink: 0, tag: GLOSS }); }); return S.done((t, B) => { B.o.rotation.z = t * 2.4; }); }

// ───────── which one, for whom ─────────
const SUITS = ['spade', 'heart', 'diamond', 'club'], P0 = (o) => hide(Object.assign({ rimk: 0.3 }, o)), named = (c, re) => re.test(c.name || '');
let turnOf = 0; const nth = (n) => (turnOf = (turnOf + 1) % 9973) % n;      // no two alike in a row
const ROCKS = { magma: { c: 0x3a2723, paint: { vein: 0xff7a1e, veins: 1 } }, sand: { c: 0xd2ac6c, paint: {} }, rock: { c: 0x9a8468, paint: { pale: 0x6d8f4a }, moss: true }, magnet: { c: 0x59606e, paint: { vein: 0xe63946, veins: 0.9 } }, light: { c: 0xb9b0a0, paint: {} }, salt: { c: 0xb8a98c, paint: {} } };
const LIQUID = (c) => (named(c, /red/i) ? 0xe2283a : named(c, /blue/i) ? 0x2a7af0 : named(c, /green/i) ? 0x3ad05a : [0x9b5de5, 0x00d8bc, 0xfee440, 0xff5a8a][nth(4)]);
const hexOf = (v) => new THREE.Color(...mixc(v, v, 0)).getHexString();
const MAKE = {
  sword: (c) => body(once('sword' + c[0], () => swordDef(lt(c[0], 0.3))), P0({ rim: c[0] })),
  dart: (c) => { const k = c.dark || styleOf(c) === 'shadow', col = c.hero ? c.hero.color : c[0]; return body(once('kunai' + k + col, () => kunaiDef({ blade: k ? 0x3a3a4a : 0x8a94a6, wrap: k ? 0x8a2030 : dk(col, 0.2), cloth: col })), P0({ rim: c[0], rimk: 0.5 })); },
  needle: (c) => { const st = styleOf(c), k = st === 'blood' ? 'blood' : st === 'curse' ? 'pin' : st === 'string' ? 'thread' : 'light'; return body(once('needle' + k + c[0], () => needleDef(k, c[0])), P0({ rim: c[0], rimk: 0.4 })); },
  spear: (c) => { const k = styleOf(c) === 'bone' ? 'bone' : 'steel'; return body(once('spear' + k + c[2], () => spearDef(k, c.hero ? c.hero.color : c[0])), P0({ rim: c[0] })); },
  arrow: (c) => body(once('arrow' + c[0], () => arrowDef(c[0])), P0({ rim: c[0], rimk: 0.5 })),
  blade: (c) => { const k = styleOf(c) === 'blood' && named(c, /scythe/i) ? 'scythe' : c.dark ? 'dark' : 'light'; return body(once('blade' + k + c[0] + c[2], () => bladeDef(k, c[0], c[2])), P0({ rim: c[0], rimk: 0.45 })); },
  shuriken: (c) => { const st = styleOf(c), k = st === 'paper' ? 'paper' : c.hero && c.hero.id === 'garo' ? 'giant' : 'star', A = c.hero ? c.hero.color : c[0]; return body(once('shu' + k + A, () => shurikenDef(k, A)), P0({ kind: st === 'paper' ? 8 : 0, rim: c[0] })); },
  bullet: (c) => { const k = styleOf(c) === 'mech' || named(c, /rocket|missile/i) ? 'rocket' : 'slug', A = c.hero ? c.hero.color : c[0]; return body(once('bullet' + k + A, () => bulletDef(k, A)), P0({ rim: 0xffd080 })); },
  bomb: (c) => { if (styleOf(c) === 'mech') return MAKE.bullet(c); const k = named(c, /mine/i) ? 'mine' : named(c, /grenade|cluster/i) ? 'grenade' : 'round', A = c.hero ? c.hero.color : c[0]; return body(once('bomb' + k + A, () => bombDef(k, A)), P0({ rim: c[0] })); },
  flask: (c) => { const k = named(c, /cauldron/i) ? 'cauldron' : 'round', L = LIQUID(c); return body(once('flask' + k + L, () => flaskDef(k, L)), P0({ rim: L })); },
  card: (c) => { const s = SUITS[nth(4)]; return body(once('card' + s + c[2], () => cardDef(s, 0xc02238)), P0({ rim: c[1], rimk: 0.2 })); },
  paper: (c) => body(once('plane' + c[2], () => planeDef(c.hero ? c.hero.color : c[2])), P0({ kind: 8, rim: c[2], rimk: 0.2 })),
  feather: (c) => { const f = styleOf(c) === 'fire'; return body(once('feather' + f + c[2], () => (f ? featherDef(0xffe27a, 0xff7a1e, 0xb81e10) : featherDef(lt(c[2], 0.3), c[2], 0x0e0c14))), P0({ rim: c[0], rimk: 0.5 })); },
  petal: (c) => { const k = styleOf(c) === 'spore' ? 'bloom' : 'cherry'; return body(once('petal' + k + c[0], () => (k === 'bloom' ? petalDef(k, 0xb884f6, 0x5a2ab0) : petalDef(k, 0xffd3e0, 0xf48fb1))), P0({ rim: 0xffffff, rimk: 0.15 })); },
  leaf: (c) => { const k = styleOf(c) === 'petal' ? 'maple' : 'green'; return body(once('leaf' + k, () => (k === 'maple' ? leafDef(k, 0xe8502a, 0xffb03a) : leafDef(k, 0x6fd08a, 0x2a7a4a))), P0({ rim: 0xffffff, rimk: 0.15 })); },
  bone: () => body(once('bone', boneDef), P0({ rim: 0xffffff, rimk: 0.2 })),
  skull: (c) => body(once('skull' + c[0], () => skullDef(lt(c[0], 0.2))), P0({ rim: c[0], rimk: 0.4 })),
  note: (c) => body(once('note' + c[0], () => noteDef(c[0])), P0({ rim: c[0], rimk: 0.6 })),
  coin: () => body(once('coin', coinDef), P0({ rim: 0xfff0b0 })),
  palm: (c) => { const f = FLESH(c); return body(once('palm' + f.key, () => palmDef(f, false)), P0(Object.assign({ rim: c[0], rimk: f.key === 'dark' ? 0.9 : 0.35 }, f.paint))); },
  grip: (c) => { const f = FLESH(c); return body(once('grip' + f.key, () => palmDef(f, true)), P0(Object.assign({ rim: c[0], rimk: 0.3 }, f.paint))); },
  sandhand: (c) => { const f = FLESH(Object.assign([...c], { hero: { style: 'sand' } })); return body(once('sandhand', () => palmDef(f, true)), P0(Object.assign({ rim: c[0], rimk: 0.2 }, f.paint))); },
  fist: (c) => { const f = FLESH(c); return body(once('fist' + f.key, () => fistDef(f)), P0(Object.assign({ rim: c[0], rimk: f.key === 'dark' ? 0.9 : 0.35 }, f.paint))); },
  boulder: (c) => { const st = styleOf(c), o = ROCKS[st] || ROCKS.rock, i = nth(4); return body(once('rock' + (ROCKS[st] ? st : 'rock') + i, () => rockDef(i, o)), P0(Object.assign({ kind: 7, rim: c[0], rimk: 0.18, pale: 0x8a7a66 }, o.paint))); },
  crystal: (c) => { const st = styleOf(c), cols = st === 'crystal' ? [c[0], 0x8fe8c0, 0x8fc8f8] : st === 'prism' ? [0x4cc9f0, 0xf72585, 0xffca3a, 0x7ae060] : st === 'salt' ? [0xf4f0e6, 0xe6dcc6] : st === 'ice' ? [0x9fdcfa, 0xd8f4ff] : [c[0], c[2]], i = nth(3); return body(once('gem' + st + cols.join() + i, () => gemsDef('gem', cols, i)), P0({ rim: lt(c[0], 0.5), rimk: 0.5 })); },
  iceshard: (c) => { const i = nth(3); return body(once('ice' + i, () => gemsDef('ice', [0x9fdcfa, 0xdff6ff, 0x74c4ee], i)), P0({ rim: 0xffffff, rimk: 0.5 })); },
  voidshard: (c) => body(once('voidshard' + c[0], () => voidshardDef(c.hero ? c.hero.color : c[0])), P0({ rim: lt(c[0], 0.4), rimk: 0.7 })),
  maw: (c) => body(once('maw' + (c.hero ? c.hero.color : c[0]), () => mawDef(c.hero ? c.hero.color : c[0])), P0({ rim: c.hero ? c.hero.color : c[0], rimk: 0.9 })),
  rib: () => body(once('rib', ribDef), P0({ kind: 7, pale: 0xc8b898, rim: 0xffffff, rimk: 0.2 })),
  lance: (c) => body(once('lance', lanceDef), P0({ rim: 0xffffff, rimk: 0.3 })),
  nightclaw: (c) => body(once('nclaw' + c[0], () => nightclawDef(lt(c[2] || c[0], 0.25))), P0({ rim: c[2] || c[0], rimk: 0.8 })),
  thorn: (c) => { const i = nth(3); return body(once('thorn' + i + c[0], () => thornDef(i, lt(c[2] || c[0], 0.25))), P0({ rim: c[2] || c[0], rimk: 0.8 })); },
  tower: () => { const i = nth(3); return body(once('tower' + i, () => towerDef(i)), P0({ kind: 7, pale: 0xb98f52, rim: 0xfff0c8, rimk: 0.2 })); },
  diamond: (c) => body(once('diamond' + c[0], () => diamondDef(c[0])), P0({ rim: 0xffffff, rimk: 0.5 })),
  brush: () => body(once('brush', brushDef), P0({ rim: 0xfff0d8, rimk: 0.35 })),
  steammain: () => body(once('steammain', mainDef), P0({ rim: 0xfff0c8, rimk: 0.3 })),
  nighthand: (c) => body(once('nighthand', () => palmDef({ key: 'night', c: 0x39449e, claw: 0xaab4ff, paint: {} }, true)), P0({ rim: 0xa9b4ff, rimk: 0.8 })),
  slab: () => body(once('slab', slabDef), P0({ kind: 7, pale: 0x7f9a4a, rim: 0xffe8c0, rimk: 0.18 })),
  hive: () => body(once('hive', hiveDef), P0({ rim: 0xfff0b0, rimk: 0.35 })),
  drill: () => body(once('drill', drillDef), P0({ kind: 7, pale: 0xc8b898, rim: 0xffffff, rimk: 0.3 })),
  sandspike: () => body(once('sandspike', sandspikeDef), P0({ kind: 7, pale: 0xb98f52, rim: 0xfff0c8, rimk: 0.2 })),
  dune: () => body(once('dune', duneDef), P0({ kind: 12, rim: 0xfff0c8, rimk: 0.25 })),
  bell: (c) => body(once('bell', bellDef), P0({ rim: c[0], rimk: 0.4 })),
  comb: (c) => body(once('comb', combDef), P0({ rim: 0xffe6a0, rimk: 0.4 })),
  clock: (c) => body(once('clock' + c[0], () => clockDef(c[0])), P0({ rim: c[0] })),
  clockhand: (c) => body(once('chand' + c[0], () => handOfClockDef(c[0])), P0({ rim: 0xffe8a0, rimk: 0.4 })),
  gear: (c) => { const A = c.hero ? c.hero.color : c[0], b = !!(c.hero && c.hero.id === 'tessa'); return body(once('gear' + A + b, () => gearDef('gear', A, b)), P0({ rim: c[0] })); },
  disc: (c) => { const st = styleOf(c), A = c.hero ? c.hero.color : c[0]; return st === 'alchemy' ? body(once('goldbar', goldbarDef), P0({ rim: 0xfff0b0, rimk: 0.4 })) : st === 'mimic' ? body(once('mask' + A, () => maskDef(A)), P0({ rim: 0xffffff, rimk: 0.2 })) : body(once('saw' + A, () => gearDef('saw', st === 'metal' ? 0xe08a2a : A)), P0({ rim: c[0] })); },
  taiji: () => body(once('taiji', taijiDef), P0({ rim: 0xffffff, rimk: 0.2 })),
  wheel: (c) => { const st = styleOf(c), k = st === 'fire' ? 'fire' : st === 'void' ? 'engine' : 'wind'; return body(once('wheel' + k + c[0], () => wheelDef(k, c[0], c[2])), P0({ rim: c[0], rimk: 0.4 })); },
  shield: (c) => { const g = styleOf(c) === 'light'; return body(once('shield' + g + c[0], () => shieldDef(g, g ? 0xe8505a : 0x8fd0ff)), P0({ rim: c[0], rimk: 0.3 })); },
  magnet: () => body(once('magnet', magnetDef), P0({ rim: 0xffffff, rimk: 0.3 })),
  lode: () => body(once('lode', lodeDef), P0({ rim: 0xffffff, rimk: 0.3 })),
  flake: () => body(once('flake', flakeDef), P0({ rim: 0xffffff, rimk: 0.2 })),
  moon: (c) => { const A = styleOf(c) === 'blood' ? 0xd0202a : c[0]; return body(once('moon' + hexOf(A), () => moonDef(A, styleOf(c) === 'blood')), P0({ rim: styleOf(c) === 'blood' ? 0xff7a6a : 0xffffff, rimk: 0.4 })); },
  star: (c) => body(once('star' + c[0], () => starDef(lt(c[0], 0.12))), P0({ rim: 0xffffff, rimk: 0.4 })),
  sun: (c) => body(once('sun', sunDef), P0({ rim: c[0] })),
  mirror: (c) => { const k = named(c, /fan|kaleido/i) ? 'shard' : 'glass'; return body(once('mirror' + k + c[0], () => mirrorDef(k, 0x7ab8f0)), P0({ kind: 11, pale: 0xffffff, rim: 0xffffff, rimk: 0.35 })); },
  door: (c) => body(once('door' + c[0], () => doorDef(c[0])), P0({ rim: c[0], rimk: 0.7 })),
  lantern: (c) => body(once('totem' + c[0], () => totemDef(c[0])), P0({ rim: c[0], rimk: 0.4 })),
  kite: (c) => body(once('kite' + c[0] + c[2] + (c.sail || ''), () => kiteDef(c[0], c[2], c.sail)), P0({ rim: 0xffffff, rimk: 0.15 })),
  eye: (c) => { const A = styleOf(c) === 'feather' ? 0xe0304a : lt(c[0], 0.1); return body(once('eye' + hexOf(A), () => eyeDef(A)), P0({ rim: c[0], rimk: 0.5 })); },
  chain: (c) => { const g = body(once('chain', chainDef), P0({ rim: c[0] })), h = sickle(c); h.position.z = 0.5; h.scale.setScalar(1.6); g.add(h); return g; },
  ribbon: (c) => { const k = styleOf(c) === 'ink' ? 'script' : 'silk'; return body(once('ribbon' + k + c[0] + c[2], () => ribbonDef(k, c[0], c[2])), P0({ rim: 0xffffff, rimk: 0.25 })); },
  vine: (c) => body(once('vine' + c[0], () => vineDef(c[0])), P0({ rim: c[0], rimk: 0.35 })),
  web: (c) => body(once('web' + c[0], () => webDef(c[0])), P0({ rim: c[0] })),
  ink: (c) => body(once('ink' + c[1], () => inkDef(c[1])), P0({ rim: c[1], rimk: 0.7 })),
};
// Tarek's sickle by itself, for the end of a chain: about 0.3 m long
export const sickle = (c) => body(once('sickle', sickleDef), P0({ rim: c[0] }));
// one link of a chain or one bone of a spine as shared points, to be drawn many times over (skills.js links)
export const LINK = () => once('link', linkDef), VERT = () => once('vert', vertDef);
// a soap bubble, and a black hole with light falling into it: nothing solid in either
MAKE.bubble = (c) => { const g = new THREE.Group(), b = mesh(once('bub', () => new THREE.SphereGeometry(0.46, 32, 22)), glass(c[0], { a: 0.16, film: 0.75 }), 4), q = []; for (const [x, y, z, r] of [[0.3, -0.42, 0.1, 0.08], [-0.36, -0.36, -0.1, 0.06], [-0.16, 0.5, 0.12, 0.05]]) { const s = mesh(once('bub', null), glass(c[0], { a: 0.2, film: 0.6 }), 4); s.position.set(x, y, z); s.scale.setScalar(r / 0.46); g.add(s); q.push(s); } g.add(b); g.userData.tick = (t) => { const k = S0(t * 7) * 0.05; b.scale.set(1 + k, 1 - k, 1 + k * 0.6); q.forEach((s, i) => { s.position.y += S0(t * 6 + i * 2) * 0.004; }); }; return g; };
MAKE.blackhole = (c) => { const g = new THREE.Group(), core = mesh(once('hole', () => new THREE.SphereGeometry(0.4, 28, 18)), new THREE.MeshBasicMaterial({ color: 0x030106 }), 2), rim = mesh(once('hole2', () => new THREE.SphereGeometry(0.46, 28, 18)), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.5), side: THREE.BackSide, toneMapped: false }), 1), disc = mesh(once('acc', () => new THREE.RingGeometry(0.46, 1.05, 48, 4)), whirl(c[0], { hole: 0.47, deep: c.dark ? 0x140a24 : dk(c[2], 0.5) }), 3); disc.rotation.x = -1.15; const d2 = disc.clone(); d2.scale.setScalar(0.72); d2.rotation.set(-0.35, 0.5, 0); g.add(rim, core, disc, d2); g.userData.tick = (t) => { disc.rotation.z = t * 1.4; d2.rotation.z = -t * 2; g.rotation.z = S0(t * 2) * 0.12; }; return g; };
export const PROPS = new Set(Object.keys(MAKE));
export function prop(shape, col) { const g = MAKE[shape](col); g.userData.shape = shape; return g; }
