// energy.js (2026-12-22): one drawn look for everything a skill throws up. The world and the heroes are cel-shaded, but the
// effects were flat see-through cylinders, plain circles and pale puffs of light. Here energy is drawn the way the rest of
// the game is: a dark edge, a deep colour, the hero's colour and a bright core in clean steps, with a moving noise that
// tears its edge and eats it away as it ages. It covers instead of adding light, so it cannot bloom to white.
// Every material here shares one clock (TIME), moved by FX.update, so hit-stop and slow motion hold the fire still too.
import * as THREE from 'three';

export const TIME = { value: 0 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, w), b = mod(i.x + 1.0, w);
    return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), f.x), f.y); }`;
// the steps: h is how hot this point is. Under 0.3 nothing, then the dark edge, the deep colour, the colour, the core
// what comes near the lens is torn away (uN: how near, metres): a ring or a wall that ran past the camera covered the whole picture
export const NEAR = { value: 3 };
const STEPS = `
  uniform vec3 cCore, cLight, cDeep, cEdge; uniform float uOp, uAge, uT, uSeed, uA, uB, uN; varying float vD;
  float lens(){ return 1.0 - smoothstep(uN * 0.72, uN, vD); }
  vec4 steps(float h){ h -= lens() * 1.1; if (h < 0.30) discard;
    vec3 c = h < 0.37 ? cEdge : mix(cDeep, cLight, smoothstep(0.50, 0.53, h)); c = mix(c, cCore, smoothstep(0.78, 0.82, h)); return vec4(c, uOp); }`;
const VERT = 'varying vec2 vUv; varying vec3 vN, vE; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); vD = length(mv.xyz); gl_Position = projectionMatrix * mv; }';

const LUMPY = VERT.replace('void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);', 'uniform float uSeed, uT; void main(){ vUv = uv; float q = sin(position.x * 5.0 + uSeed) * sin(position.y * 6.0 + uSeed * 2.0) * sin(position.z * 5.0 + uSeed * 3.0 + uT * 3.0); vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.32 * q), 1.0);');      // a burst is a lump, not a ball
const PUFFY = LUMPY.replace('0.32 * q', '0.18 * q');
const RIMV = PUFFY.replace('uniform float uSeed, uT;', 'uniform float uSeed, uT, uAge, uN;').replace('gl_Position = projectionMatrix * mv; }', 'gl_Position = projectionMatrix * mv; if (uAge > 0.27 || distance(cameraPosition, (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz) < length(modelMatrix[0].xyz) * 1.15 + uN * 0.967) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }');      // the outline ball shows its inside: once the lens has torn the front of a cloud away, that inside was a dark dome over the whole picture; the same once age has eaten holes in it
// the four colours from one or three: the deep one is darker and richer, the core is pale but keeps the hue
// fire: warm fire runs from red through orange to a yellow heart, whatever single hue the hero has (a blue flame stays blue)
export function shades(col, fire) {
  if (col.pale) return { core: new THREE.Color(0xf0f4f8), light: new THREE.Color(0xdde6ef), deep: new THREE.Color(0xa6b5c6), edge: new THREE.Color(0x46525f) };      // steam: white in the light, blue-grey in the shade
  const l = new THREE.Color(Array.isArray(col) ? col[0] : col), hs = {}; l.getHSL(hs);
  const light = new THREE.Color().setHSL(hs.h, Math.min(1, hs.s * 1.1), Math.min(0.62, hs.l)), deep = new THREE.Color().setHSL(hs.h, Math.min(1, hs.s * 1.1), Math.min(0.32, hs.l * 0.52));
  if (fire && !(Array.isArray(col) && col.dark) && hs.s > 0.3 && (hs.h < 0.17 || hs.h > 0.93)) { const h = hs.h > 0.5 ? hs.h - 1 : hs.h, K = (a, b, c) => new THREE.Color().setHSL(a, b, c); return { core: K(0.135, 1, 0.72), light: K(Math.min(0.1, Math.max(0.055, h + 0.035)), 1, 0.52), deep: K(Math.min(0.045, Math.max(0.005, h - 0.02)), 0.95, 0.4), edge: K(0.99, 0.85, 0.1) }; }
  if (Array.isArray(col) && col.dark) return { core: new THREE.Color(0x15101f).lerp(light, 0.4), light: new THREE.Color(0x15101f).lerp(light, 0.14), deep: new THREE.Color(0x08060d), edge: light.clone().multiplyScalar(0.8) };      // shadow, void and ink: black with a lit edge
  return { core: light.clone().lerp(new THREE.Color(0xffffff), col.soft ? 0.2 : 0.72), light, deep, edge: deep.clone().multiplyScalar(0.28) };
}
const cache = new Map();
export function mat(kind, col, o = {}) {
  const s = shades(col, o.fire), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide, vertexShader: kind === 'blob' ? LUMPY : kind === 'rim' ? RIMV : kind === 'puff' ? PUFFY : VERT, fragmentShader: `varying vec2 vUv; varying vec3 vN, vE;${NOISE}${STEPS}${FRAG[kind]}`,
    uniforms: { cCore: { value: s.core }, cLight: { value: s.light }, cDeep: { value: s.deep }, cEdge: { value: s.edge }, uOp: { value: o.op ?? 1 }, uAge: { value: 0 }, uT: TIME, uSeed: { value: Math.random() * 60 }, uA: { value: o.a ?? 1 }, uB: { value: o.b ?? 1 }, uN: o.near || NEAR } });
  Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: (v) => { m.uniforms.uOp.value = v; } });      // so the game's own fades work on it
  m.userData.energy = true; m.userData.fire = o.fire; m.userData.age = (f) => { m.uniforms.uAge.value = f; };
  return m;
}
export function redye(m, col) { const s = shades(col, m.userData.fire), u = m.uniforms; u.cCore.value = s.core; u.cLight.value = s.light; u.cDeep.value = s.deep; u.cEdge.value = s.edge; }
const FRAG = {
  // fire: tongues that climb and tear at the top
  flame: `void main(){ float y = vUv.y, n = noise(vec2(vUv.x * 7.0, y * 2.2 * uA - uT * 3.6 + uSeed), 7.0) * 0.62 + noise(vec2(vUv.x * 15.0, y * 4.5 * uA - uT * 6.0), 15.0) * 0.38;
    float h = n * 0.95 + 0.27 - y * 0.66 - uAge * uAge * 1.1; gl_FragColor = steps(h); }`,
  // water: long falling streaks, foam where it breaks at the top and the foot
  water: `void main(){ float y = vUv.y, n = noise(vec2(vUv.x * 9.0, y * 1.1 * uA - uT * 2.6 + uSeed), 9.0) * 0.7 + noise(vec2(vUv.x * 22.0, y * 2.6 * uA - uT * 4.2), 22.0) * 0.3;
    float foam = smoothstep(0.78, 1.0, y + n * 0.25) * 0.4 + smoothstep(0.16, 0.0, y) * 0.3; float h = max(0.41, 0.22 + n * 0.62 + foam) - smoothstep(0.9, 1.02, y + (0.5 - n) * 0.35) * 0.9 - uAge * uAge * 1.0; gl_FragColor = steps(h); }`,
  // energy, wind, light: strands wound round, open between them, so what stands inside is seen
  strand: `void main(){ float y = vUv.y, tw = vUv.x * 15.0 + y * 5.0 * uA - uT * 4.0; float n = noise(vec2(tw, y * 1.3 * uA - uT * 3.0 + uSeed), 15.0) * 0.8 + noise(vec2(vUv.x * 5.0 + y * 1.5 - uT, y * 0.8 * uA - uT * 2.0), 5.0) * 0.4;
    float ends = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.55, y); float h = n * 1.15 - 0.34 + (uB - 1.0) * 0.25 + (ends - 1.0) * 0.45 + (1.0 - y) * 0.12 - uAge * uAge * 0.9; gl_FragColor = steps(h); }`,
  // wind: a few broad bands climbing round it, torn at their edges, open between them
  twist: `void main(){ float y = vUv.y, n = noise(vec2(vUv.x * 10.0 + y * 5.0 - uT * 4.0, y * 3.0 * uA - uT * 2.0 + uSeed), 10.0), f = noise(vec2(vUv.x * 26.0 + y * 13.0 - uT * 9.0, y * 2.0 * uA + uSeed), 26.0);
    float s = fract(vUv.x * 2.0 + y * 4.2 * uA - uT * 1.3 + (n - 0.5) * 0.3), band = smoothstep(0.0, 0.55, s) * smoothstep(1.0, 0.88, s); float h = 0.12 + band * 0.80 * uB + (f - 0.5) * 0.45 - smoothstep(0.84, 1.0, y + (n - 0.5) * 0.35) * 0.9 - smoothstep(0.1, 0.0, y) * 0.3 - uAge * uAge * 1.1; gl_FragColor = steps(h); }`,
  // a pool lying on the floor (on a square): a wandering bank with foam on it, veins of light that drift, ripples going out. uB: how runny it is (mud 0.3, water 1)
  pool: `void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x); float e = 0.90 + 0.05 * sin(a * 4.0 + uSeed) + 0.035 * sin(a * 7.0 + uSeed * 2.0 + uT * 1.2 * uB) - uAge * 0.9, d = e - r; if (d < 0.0) discard;
    vec2 q = p * 5.0 * uA; float n = noise(q + vec2(uT * 0.5 * uB, uSeed), 999.0), k = noise(q * 1.9 - vec2(uT * 0.7 * uB, uSeed), 999.0), vein = 1.0 - abs(n + k - 1.0) * 2.2, rip = sin(r * 26.0 * uA - uT * 6.0 * uB) * 0.5 + 0.5;
    float h = 0.42 + smoothstep(0.80, 0.98, vein) * 0.30 + rip * 0.09 + r * 0.05; if (d < 0.07) h = 0.86; if (d < 0.02) h = 0.33; gl_FragColor = steps(h + lens() * 1.1); }`,
  // one stroke of wind on a band (uv.x: 0 its tail, 1 its head): a point at each end, a bright upper edge, streaks inside
  gust: `void main(){ float x = vUv.x, y = vUv.y, w = pow(sin(clamp(x, 0.0, 1.0) * 3.14159), 0.55) * (0.35 + 0.65 * x), n = noise(vec2(x * 9.0 + uSeed, y * 5.0), 999.0), d = abs(y - 0.5) * 2.0; float e = w - d + (n - 0.5) * 0.3;
    float h = e < 0.02 ? 0.0 : min(0.46 + e * 0.5 + (y - 0.5) * 0.6 + (noise(vec2(x * 3.0 - uT * 5.0 + uSeed, y * 9.0), 999.0) - 0.5) * 0.35, 1.0); if (e >= 0.02 && e < 0.10) h = 0.33; gl_FragColor = steps(h - uAge * uAge); }`,
  // the stroke of a blade on a crescent (uv.x along it, uv.y 0 the belly's inside, 1 the keen edge): drawn from one end to the other, streaks torn off behind it, then eaten from where it began
  cut: `void main(){ float x = vUv.x, y = vUv.y, s = noise(vec2(x * 5.0 - uT * 2.0 + uSeed, y * 9.0), 999.0) * 0.7 + noise(vec2(x * 12.0 + uSeed, y * 22.0), 999.0) * 0.3;
    float h = 0.20 + y * y * 0.78 + (s - 0.5) * 0.55 * (1.15 - y); if (y > 0.93 && h > 0.37) h = 0.33; float head = 0.86 + uAge * 1.6, tail = (uAge - 0.3) * 1.5; h -= smoothstep(head - 0.06, head, x) * 2.0 + smoothstep(tail + 0.3, tail, x + (s - 0.5) * 0.4) * 1.4 * step(0.02, uAge); gl_FragColor = steps(h); }`,
  // silk: a trimmed edge, folds that run along it (uv.x along, uv.y across)
  silk: `void main(){ float x = vUv.x, y = abs(vUv.y * 2.0 - 1.0), f = sin(x * 26.0 - uT * 14.0 + uSeed); float h = y > 0.86 ? 0.33 : y > 0.64 ? 0.9 : mix(0.44, 0.62, step(-0.1, f)); h -= smoothstep(0.985, 1.0, x); gl_FragColor = steps(h - uAge * uAge); }`,
  // smoke, steam and dust: lit from above in two clean tones, and eaten into holes as it ages. The dark rim is a second, larger
  // ball drawn before every cloud (cloud, below), so a heap of them has one outline round the lot: each with its own looked like popcorn
  puff: `void main(){ vec3 n = normalize(vN); vec2 p = vUv * vec2(6.0, 4.0); float q = noise(p + vec2(0.0, uSeed - uT * 0.5), 6.0) * 0.7 + noise(p * 2.3 + vec2(0.0, uSeed), 13.8) * 0.3;
    float eat = uAge * 1.2 + lens() * 1.3; if (q < eat - 0.14) discard; float up = n.y * 0.46 - n.x * 0.16 + 0.5 + (q - 0.5) * 0.26; vec3 c = mix(cDeep, cLight, smoothstep(0.38, 0.44, up)); c = mix(c, mix(cLight, cCore, 0.7), smoothstep(0.70, 0.77, up)); if (q < eat - 0.09) c = cEdge; gl_FragColor = vec4(c, uOp); }`,
  rim: `void main(){ vec2 p = vUv * vec2(6.0, 4.0); float q = noise(p + vec2(0.0, uSeed - uT * 0.5), 6.0) * 0.7 + noise(p * 2.3 + vec2(0.0, uSeed), 13.8) * 0.3; if (q < uAge * 1.2 + lens() * 1.3 - 0.14) discard; gl_FragColor = vec4(cEdge, uOp); }`,
  // a beam: x runs along it (0 the hand, 1 the far end), streaks racing outward
  beam: `void main(){ float x = vUv.y * uA; float n = noise(vec2(vUv.x * 5.0, x * 0.35 - uT * 9.0 + uSeed), 5.0) * 0.7 + noise(vec2(vUv.x * 11.0, x * 0.9 - uT * 15.0), 11.0) * 0.3;
    float f = abs(dot(normalize(vN), normalize(vE))); float h = mix(0.18, 0.62, smoothstep(0.0, 0.75, f)) + (n - 0.5) * 0.75 - uAge * uAge * 0.9; gl_FragColor = steps(h); }`,
  // a burst: a ball of drawn fire or dust that opens into holes
  blob: `void main(){ vec2 p = vUv * vec2(7.0, 4.0); float n = noise(p + vec2(0.0, -uT * 1.2 + uSeed), 7.0) * 0.8 + noise(p * 2.0 + vec2(0.0, uSeed), 14.0) * 0.2; float f = abs(dot(normalize(vN), normalize(vE)));
    float h = 0.30 * uB + f * 0.32 + (n - 0.5) * 0.95 - uAge * uAge * 1.0; gl_FragColor = steps(h); }`,
  // a shockwave on a flat ring (uv.y: 0 inside, 1 the front): a hard front, torn streaks behind it, broken up by its end
  ring: `void main(){ float r = vUv.y, n = noise(vec2(vUv.x * 70.0, r * 1.2 - uAge * 2.0 + uSeed), 70.0) * 0.7 + noise(vec2(vUv.x * 22.0, uAge * 1.5 + uSeed), 22.0) * 0.3;
    float h = pow(r, uB) * 1.0 - (1.0 - r) * 0.2 + (n - 0.62) * (0.55 + uAge * 0.8) - uAge * 0.55; gl_FragColor = steps(h); }`,
  // the flash of a hit, on a square that faces the camera: a torn star that opens from the middle
  star: `void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = (atan(p.y, p.x) / 6.28319 + 0.5) * uA; float id = floor(a), t = 1.0 - abs(fract(a) - 0.5) * 2.0, len = hash(vec2(id, floor(uSeed))); len = 0.32 + 0.68 * len * len;      // needles of different lengths, wide at the middle and sharp at the end
    float reach = 0.13 + (len - 0.13) * pow(t, 2.6); float h = 0.30 + (reach - r) * 3.2; h = min(h, 1.0) - (1.0 - smoothstep(uAge * 0.9 - 0.2, uAge * 0.9, r)) * step(0.01, uAge) * 2.0; gl_FragColor = steps(h); }`,
  // the tail behind something that flies (uv.x: 0 the head, 1 the end; uv.y across)
  tail: `void main(){ float x = vUv.x, c = 1.0 - abs(vUv.y * 2.0 - 1.0); float n = noise(vec2(x * 7.0 - uT * 7.0 + uSeed, vUv.y * 3.5), 999.0) * 0.65 + noise(vec2(x * 16.0 - uT * 12.0, vUv.y * 7.0), 999.0) * 0.35;
    float h = c * 0.75 + 0.42 - x * 0.75 + (n - 0.5) * (0.35 + x * 0.9) - uAge * 1.0; gl_FragColor = steps(h); }`,
};

// ───────── shapes shared by every effect: built once, then only scaled ─────────
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const lathe = (P, n = 18) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
export const KINDS = Object.keys(FRAG);
export const GEO = {
  plume: () => once('plume', () => lathe([[1.15, 0], [0.92, 0.12], [0.78, 0.3], [0.74, 0.5], [0.8, 0.7], [0.92, 0.88], [1.02, 1]])),      // a column that flares at the foot and the head
  sliver: () => once('sliver', () => lathe([[0.001, -0.5], [0.42, -0.36], [0.84, -0.14], [1, 0], [0.84, 0.14], [0.42, 0.36], [0.001, 0.5]], 7)),      // a stroke: a point at each end
  tongue: () => once('tongue', () => lathe([[0.62, 0], [0.98, 0.14], [1, 0.3], [0.8, 0.55], [0.5, 0.78], [0.16, 1]])),      // a flame: fat below, a point above
  funnel: () => once('funnel', () => lathe([[0.16, 0], [0.2, 0.15], [0.32, 0.4], [0.55, 0.7], [0.95, 1]])),
  tube: () => once('tube', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); return g; }),
  ball: () => once('ball', () => new THREE.SphereGeometry(1, 28, 18)),
  ring: () => once('ring', () => ringGeo(0.55)), thin: () => once('thin', () => ringGeo(0.8)),
  quad: () => once('quad', () => new THREE.PlaneGeometry(2, 2)),
  spike: (i) => once('spike' + i % 4, () => crag('spike')), rock: (i) => once('rock' + i % 4, () => crag('rock')),
  shard: () => once('shard', () => { const g = lathe([[0.001, -0.5], [0.16, -0.2], [0.2, 0.05], [0.001, 0.72]], 6).toNonIndexed(); g.computeVertexNormals(); return g; }),
  crown: (k) => once('crown' + k, () => { const N = 60, P = [], U = [], I = [], teeth = 6 + k; for (let j = 0; j <= 5; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, t = Math.abs(Math.sin(a * teeth / 2 + k)), b = 0.72 + 0.28 * Math.sin(a * 3 + k * 2.1), H = (0.26 + 0.74 * t ** 1.4) * b, y = j / 5, r = (0.5 + 0.62 * y ** 1.5 * (0.5 + 0.5 * H)) * (1 + 0.06 * Math.sin(a * 5)); P.push(Math.cos(a) * r, y * H, Math.sin(a) * r); U.push(i / N, y); } for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; I.push(p, q, p + 1, q, q + 1, p + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }),
  surge: () => once('surge', surge),
  breath: () => once('breath', () => lathe([[0.03, 0], [0.13, 0.08], [0.3, 0.3], [0.52, 0.58], [0.8, 0.84], [0.92, 0.95], [0.7, 1.04]])),      // from the mouth: a point that opens into a bell
  wall: () => once('wall', () => { const g = new THREE.CylinderGeometry(1, 0.92, 1, 72, 1, true).translate(0, 0.5, 0), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 4); return g; }),      // a ring that stands up: a wall of fire or water going out from the middle
  cut: (span, thick) => { const q = Math.round(span * 5) / 5; return once('cut' + q + thick, () => { const g = new THREE.RingGeometry(1 - thick, 1, 44, 3, -q / 2, q), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)), a = (i % 45) / 44, w = Math.sin(a * Math.PI) ** 0.7, y = (r - 1 + thick) / thick, r2 = 1 - (1 - y) * thick * w; p.setXY(i, p.getX(i) / r * r2, p.getY(i) / r * r2); u.setXY(i, a, y); } return g; }); },      // a crescent of any length: thick in the middle, a point at each end
  arc: () => once('arc', () => { const g = new THREE.RingGeometry(0.42, 1, 40, 3, -Math.PI * 0.98, Math.PI * 0.96), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)), a = (i % 41) / 40, w = Math.sin(a * Math.PI), y = (r - 0.42) / 0.58, r2 = 1 - (1 - y) * 0.58 * w; p.setXY(i, p.getX(i) / r * r2, p.getY(i) / r * r2); u.setXY(i, a, y); } return g; }),      // a crescent: thick in the middle, a point at each end
};
function ringGeo(r0) { const g = new THREE.RingGeometry(r0, 1, 64, 2), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); u.setXY(i, (i % 65) / 64, (r - r0) / (1 - r0)); } return g; }
// a jagged spike or a lump of rock one unit high: the foot at y = 0. Flat facets; the tint goes from dark at the foot to pale at the tip
function crag(kind) {
  const R = () => Math.random() * 2 - 1, spike = kind === 'spike';
  const g = (spike ? new THREE.CylinderGeometry(0.02, 0.5, 1, 7, 4) : new THREE.IcosahedronGeometry(0.62, 1)).toNonIndexed(), p = g.attributes.position, seen = new Map(), lean = [R() * 0.16, R() * 0.16];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); let q = seen.get(k);
    if (!q) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = y + 0.5, j = spike ? 0.2 * (1 - h) + 0.03 : 0.12; q = spike ? [x * (1 + R() * 0.35) + lean[0] * h * h, y + 0.5 + (h > 0.05 && h < 0.95 ? R() * 0.07 : 0), z * (1 + R() * 0.35) + lean[1] * h * h] : [x * 0.9 + R() * j, (y * 0.85 + R() * j) + 0.45, z * 0.9 + R() * j]; seen.set(k, q); }
    p.setXYZ(i, ...q);
  }
  g.computeVertexNormals(); const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 3) { const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, t = 0.5 + 0.55 * h + R() * 0.1; for (let k = 0; k < 9; k++) c[i * 3 + k] = t; } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
// a breaking wave one unit high and two across, moving toward +Z: a back, a crest that curls over the front
function surge() {
  const nu = 22, nv = 12, P = [], U = [], I = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu * 2 - 1, v = j / nv, h = (1 - 0.72 * u * u) * (1 + 0.07 * Math.sin(u * 9)), a = v * 4.0, r = 0.55 * (1 - 0.38 * v);
    P.push(u * (1 - 0.06 * v), Math.max(0, 0.55 - r * Math.cos(a)) * h, (-r * Math.sin(a) + 0.12) * h - 0.45 * u * u); U.push(i / nu, v);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export const mesh = (geo, m, order = 3) => { const o = new THREE.Mesh(geo, m); o.renderOrder = order; return o; };
// one ball of a cloud with its share of the outline, which is drawn before any ball
export function cloud(col, o = {}) {
  const m = mesh(GEO.ball(), mat('puff', col, { side: THREE.FrontSide, ...o }), 2), e = mesh(GEO.ball(), mat('rim', col, { side: THREE.BackSide, ...o }), 1.5); e.material.uniforms = m.material.uniforms; e.scale.setScalar(1.075); m.add(e); return m;
}

// ───────── which way each fighting style's energy moves ─────────
const FIRE = new Set(['fire', 'magma', 'blast', 'curse', 'spirit']), WET = new Set(['water', 'slime', 'steam', 'blood', 'ink', 'alchemy', 'bubble']);
export const flowOf = (style) => (FIRE.has(style) ? 'flame' : WET.has(style) ? 'water' : 'strand');
export const isWet = (style) => WET.has(style), isFire = (style) => FIRE.has(style);

// ───────── the pieces, added to FX ─────────
const DARKSTYLE = new Set(['shadow', 'void', 'ink']), CLOUDY = new Set(['smoke', 'steam', 'sand', 'rock', 'salt', 'spore', 'mimic', 'beast']);
const PALE = Object.assign(['#d3dae4', '#eceff4', '#8592a4'], { pale: true });      // steam is white, whatever the hero's colour
export function install(FX, ribbonless) {
  Object.assign(FX.prototype, {
    // an effect that is part-way open in the frame it is made: the timers wait out the pause of a hit, and the frame drawn
    // meanwhile is the one that is seen longest. It used to show rings a hand wide and nothing else
    open(life, fn, done, head = 0.08) { fn(head, 0, { t: head * life }); return this.add(life, (f, dt, q) => fn(head + (1 - head) * f, dt, q), done); },
    // how near the lens a wide ring or wall round a point is torn away: up to whoever stands in the middle of it, so they show
    lensFor(at) { const d = this.camera.position.distanceTo(at); return d < 9.5 ? Math.max(NEAR.value, d - 0.6) : NEAR.value; },
    // not drawn while it is on the lens, or between it and the hero in an ultimate's close shot (fx.near, set by the game)
    clear2(p, r) { const e = this.camera.position; return Math.hypot(e.x - p.x, e.z - p.z) > Math.max(r + 1.4, this.near || 0); },
    dye(c) { if (this.style === 'steam') return PALE; const out = Array.isArray(c) ? c : [c]; if (DARKSTYLE.has(this.style) && out.dark === undefined) { const q = [...out]; q.dark = true; return q; } return out; },
    // something bursting out of the ground: drawn energy ('cyl'), a cluster of jagged spikes ('cone') or lumps of rock ('box')
    column(at, h, r, color, life = 0.9, shape = 'cone', solid = 0x8a8478, o = {}) {      // o.flow: flame, water, strand or wind, whoever casts it; o.open: only its far side is drawn, so whoever stands in it shows
      const g = new THREE.Group(); g.userData.fx = 1; g.position.copy(at); this.scene.add(g); if (h > 3 && this.big) this.big(g);
      if (shape === 'cyl' && !o.flow && (this.style === 'steam' || this.style === 'smoke' || this.style === 'mimic')) {      // steam and smoke go up in clouds that grow, not in a pipe. Round a hero they stand behind
        const n = h > 4 ? 5 : 3, off = o.open ? at.clone().sub(this.camera.position).setY(0).normalize().multiplyScalar(0.8 + r) : V(); for (let k = 0; k < n; k++) this.puffball(at.clone().add(off).add(V((Math.random() - 0.5) * r, h * 0.75 * (k + 0.35) / n, (Math.random() - 0.5) * r)), Math.min(1.5, r * (0.7 + 0.24 * k)), color, life * (0.75 + 0.1 * k), h * 0.35, 1, { kind: 'puff' });
        this.add(0.1, () => {}, () => this.scene.remove(g)); return g;
      }
      if (shape === 'cyl') {
        const wind = o.flow ? o.flow === 'wind' : this.style === 'wind', flow = wind ? 'twist' : o.flow || (o.open && !isWet(this.style) ? 'flame' : flowOf(this.style)), side = o.open ? THREE.BackSide : flow === 'strand' || wind ? THREE.DoubleSide : THREE.FrontSide, col = this.dye(color), T = life * 1.15, low = flow === 'water' && h < 3.4 && !o.open, geo = low ? GEO.crown((Math.random() * 3) | 0) : flow === 'flame' ? GEO.tongue() : wind ? GEO.funnel() : GEO.plume();
        if (flow === 'flame') {      // a fire is several tongues of different heights. Round a hero (open) they stand behind, away from the camera
          const e = this.camera.position, back = Math.atan2(at.z - e.z, at.x - e.x), n = r > 0.5 ? (o.open ? 5 : 4) : 1, M0 = mat('flame', col, { a: Math.max(0.6, h / 5), op: 0.95, side: THREE.FrontSide, fire: isFire(this.style) }), T2 = [];
          for (let k = 0; k < n; k++) { const main = k === 0 && !o.open, a = o.open ? back + (k - 2) * 0.62 : k * 2.1 + Math.random(), d = main ? 0 : r * (o.open ? 0.95 : 0.8), m = mesh(geo, M0); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.y = Math.random() * 6; g.add(m); T2.push([m, n === 1 || main ? 0.85 : o.open ? [0.42, 0.66, 0.85, 0.6, 0.46][k] : 0.36 + Math.random() * 0.3, n === 1 ? 1.1 : main ? 0.85 : 0.52, Math.random() * 6]); }
          this.open(T, (f, dt, q) => { g.visible = this.clear2(at, r * 1.3); const up = 1 - (1 - Math.min(1, f * 4.5)) ** 3; for (const [m, hh, w, ph] of T2) { m.scale.set(r * w, h * hh * up * (1 + 0.14 * Math.sin(q.t * 17 + ph)), r * w); m.rotation.y += dt * 3; } M0.userData.age(Math.max(0, (f - 0.4) / 0.6)); }, () => this.scene.remove(g));
          return g;
        }
        const out = mesh(geo, mat(flow, col, { a: Math.max(0.6, h / 7), op: 0.92, side: low ? THREE.DoubleSide : side })), inn = mesh(geo, mat(flow, col, { a: Math.max(0.6, h / 7), op: 0.95, side })), w = wind ? 1.9 : 1.25; if (wind) { out.material.uniforms.uA.value = inn.material.uniforms.uA.value = 1; inn.material.uniforms.uB.value = 1.15; } g.add(out); if (low) { this.open(T, (f, dt) => { g.visible = this.clear2(at, r * 1.4); const up = Math.sin(Math.min(1, f * 1.25 + 0.12) * Math.PI) ** 0.6, wide = r * (1.1 + 1.5 * f); out.scale.set(wide, Math.max(0.01, h * 1.15 * up), wide); out.rotation.y += dt * 0.6; out.material.userData.age(Math.max(0, (f - 0.45) / 0.55)); }, () => this.scene.remove(g)); return g; } if (flow === 'strand' || wind || (r > 0.7 && !o.open)) g.add(inn);      // fire and water cover what is behind them, so their back faces and a small one's inner layer are not drawn: the slowest frames went from 38-50 ms back to 20
        this.open(T, (f, dt) => { g.visible = this.clear2(at, r * w); const up = 1 - (1 - Math.min(1, f * 4.5)) ** 3, wide = 1 + 0.25 * f; out.scale.set(r * w * wide, h * up, r * w * wide); inn.scale.set(r * w * 0.6 * wide, h * up * (flow === 'flame' ? 0.72 : 0.94), r * w * 0.6 * wide); out.rotation.y += dt * 3; inn.rotation.y -= dt * 4; const a = Math.max(0, (f - 0.4) / 0.6); out.material.userData.age(a); inn.material.userData.age(Math.min(1, a * 1.15)); }, () => this.scene.remove(g));
        return g;
      }
      const spike = shape === 'cone', key = `s${solid}${color}`, m = once(key, () => new THREE.MeshStandardMaterial({ color: solid, roughness: 0.55, emissive: color, emissiveIntensity: 0.22, flatShading: true, vertexColors: true })), inkM = once('ink', () => new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide }));
      const bits = [[0, 0, 1, 1]]; for (let k = 0; k < 4; k++) { const a = k * 1.571 + Math.random(); bits.push([Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, 0.34 + Math.random() * 0.3, 0.6]); }
      bits.forEach(([x, z, k, wide], i) => { const geo = spike ? GEO.spike(Math.random() * 4 | 0) : GEO.rock(Math.random() * 4 | 0), o = new THREE.Mesh(geo, m), e = new THREE.Mesh(geo, inkM), s = r * (spike ? 1.9 : 1.7) * wide; e.scale.set(1.07, 1.02, 1.07); o.add(e); o.position.set(x, -0.05, z); o.rotation.set(z / r * 0.45, Math.random() * 6, -x / r * 0.45); o.scale.set(s, h * k, s); o.castShadow = i === 0; g.add(o); });
      g.scale.y = 0.01;
      this.open(life, (f) => { g.visible = this.clear2(at, r); const up = Math.min(1, f * 7), dn = f > 0.78 ? (1 - f) / 0.22 : 1; g.scale.y = Math.max(0.01, up * (1 + 0.14 * Math.sin(Math.min(1, f * 4) * Math.PI)) * dn); }, () => { this.scene.remove(g); });
      return g;
    },
    // a beam: a drawn shell of racing streaks round a solid core, two strands wound round it, a torn flash at its mouth
    beamLine(a, b, color, width = 0.5, life = 0.5, coreColor = 0xffffff, o = {}) {      // o.bare: no ball of light at its mouth (it comes out of something)
      const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), g = new THREE.Group(); g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.copy(q); this.scene.add(g);
      const thin = width < 0.8, shell = mesh(GEO.tube(), mat('beam', this.dye(color), { a: L * 0.25, op: 0.95 })), R = width * (thin ? 0.34 : 0.42); g.add(shell);
      const core = mesh(GEO.tube(), once('core' + color, () => new THREE.MeshBasicMaterial({ color: shades(this.dye(color)).core }))); if (!thin) g.add(core); const wound = width >= 1.1 ? mesh(GEO.tube(), mat('strand', this.dye(color), { a: L * 0.12, op: 0.9 }), 4) : null; if (wound) g.add(wound);
      const ball = thin || o.bare ? null : mesh(GEO.ball(), mat('blob', this.dye(color), { b: 1.5, side: THREE.FrontSide }), 4); if (ball) { ball.position.y = -L / 2; g.add(ball); }
      this.open(life, (f) => { const k = f < 0.12 ? f / 0.12 : 1 - ((f - 0.12) / 0.88) ** 3, p = 1 + 0.1 * Math.sin(TIME.value * 60); shell.scale.set(R * k * p, L, R * k * p); core.scale.set(R * 0.3 * k, L, R * 0.3 * k); if (ball) ball.scale.setScalar(Math.max(0.01, R * 1.08 * k * p)); shell.material.userData.age(Math.max(0, (f - 0.55) / 0.45)); if (wound) { wound.scale.set(R * 1.4 * k, L, R * 1.4 * k); wound.material.userData.age(Math.max(0, (f - 0.3) / 0.7)); } }, () => this.scene.remove(g));
      return g;
    },
    // the stroke of a cut: a long sliver with an ink edge and a bright heart, there at once and gone from its ends inward.
    // o.hold: a line that only waits there, thin, until the cut comes
    cutLine(a, b, life = 0.45, color = '#bfe6ff', width = 0.3, o = {}) {
      const d = b.clone().sub(a), L = d.length(), g = new THREE.Group(), S = shades(this.dye(color)), key = Array.isArray(color) ? color[0] : new THREE.Color(color).getHexString(), flat = (k, c, side) => once('slv' + k + (k === 'ink' ? '' : key + (this.dye(color).dark ? 'd' : '')), () => new THREE.MeshBasicMaterial({ color: c, side, transparent: true, depthWrite: false }));
      g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); this.scene.add(g);
      const parts = [[flat('ink', new THREE.Color(0x0a0a10), THREE.BackSide), 1, 1.01, 4, 0.055], [flat('l', S.light.clone(), THREE.FrontSide), 1, 1, 5, 0], [flat('c', S.core.clone(), THREE.FrontSide), 0.5, 0.9, 6, 0]].map(([m, w, l, n, e]) => { const p = mesh(GEO.sliver(), m, n); p.userData = { w, l, e }; g.add(p); return p; });
      this.open(life, (f) => { const open = Math.min(1, f / 0.14), k = o.hold ? 0.5 * open * (f > 0.9 ? (1 - f) * 10 : 1) : (f < 0.14 ? 0.5 + 0.9 * open : 1.4 * (1 - (f - 0.14) / 0.86) ** 1.4), len = L * (0.35 + 0.65 * open) * (o.hold ? 1 : 1 - 0.35 * Math.max(0, f - 0.5)); for (const p of parts) { const r = width * 0.5 * p.userData.w * k + p.userData.e * Math.min(1, k) + 0.0001; p.scale.set(r, len * p.userData.l, r); } }, () => this.scene.remove(g));
      if (o.hold) return; const hc = S.light; for (let i = 0; i < 50; i++) { const p = a.clone().lerp(b, 0.2 + 0.6 * Math.random()); this.sparks.emit(p, V(Math.random() * 5 - 2.5, Math.random() * 4, Math.random() * 5 - 2.5), 0.35 + Math.random() * 0.4, [0.1, 0.02], [1, 1, 1, 1], [hc.r, hc.g, hc.b, 0], 1); }
      this.shake = Math.max(this.shake, 0.15);
    },
    // a shockwave with a hard front and torn streaks behind it
    ring(at, r0, r1, life = 0.6, color = 0xffe0b0, normal = V(0, 1, 0), width = 0.08) {
      const m = mesh(width >= 0.1 && r1 < 9 ? GEO.ring() : GEO.thin(), mat('ring', this.dye(color), { op: r1 > 9 ? 0.6 : 0.85, b: 2.2 })); m.position.copy(at); m.lookAt(at.clone().add(normal)); m.rotateZ(Math.random() * 6); m.scale.setScalar(r0); this.scene.add(m);
      const wide = Math.max(r0, r1) > 5; if (wide) m.material.uniforms.uN = { value: 3 };
      this.open(life, (f) => { const e = 1 - (1 - f) ** 3; if (wide) m.material.uniforms.uN.value = this.lensFor(at); m.scale.setScalar(Math.max(0.01, r0 + (r1 - r0) * e)); m.material.userData.age(f); }, () => this.scene.remove(m));
    },
    // the flash of a hit: a torn star that faces the camera and opens from the middle, for a tenth of a second or two
    star(at, size, col, life = 0.2, points = 13, close = false) {
      size *= 0.7;
      const m = mesh(GEO.quad(), mat('star', this.dye(col), { a: points }), 5); m.position.copy(at).addScaledVector(V().copy(at).sub(this.camera.position).normalize(), close ? 0.3 : 1.0 + size * 0.12); m.quaternion.copy(this.camera.quaternion); const roll = Math.random() * 6; m.scale.setScalar(size * 0.3); this.scene.add(m);
      this.add(life, (f) => { m.quaternion.copy(this.camera.quaternion); m.rotateZ(roll); m.scale.setScalar(size * (0.35 + 0.3 * (1 - (1 - f) ** 3))); m.material.userData.age(Math.max(0, (f - 0.25) / 0.75)); }, () => this.scene.remove(m));
    },
    // a ball of drawn fire, light or dust that swells and opens into holes
    // smoke, steam, dust and spores are clouds with a lit top; everything else is a torn ball of its own light
    puffball(at, size, col, life = 0.5, rise = 1.2, n = 4, o = {}) {
      const c = this.dye(col), kind = o.kind || (CLOUDY.has(this.style) && !c.dark ? 'puff' : 'blob'), fire = o.fire ?? isFire(this.style);
      for (let i = 0; i < n; i++) { if (i === 0 && size > 2 && this.big) this.bigNext = true; const m = kind === 'puff' ? cloud(c) : mesh(GEO.ball(), mat(kind, c, { b: 1, side: THREE.FrontSide, fire }), 2), o = V(Math.random() * 2 - 1, Math.random() * 1.2 - 0.3, Math.random() * 2 - 1).multiplyScalar(i ? size * 0.65 : 0), s = size * (i ? 0.45 + Math.random() * 0.3 : 0.8), T = life * (0.75 + Math.random() * 0.4); m.userData.fx = 1; m.position.copy(at).add(o); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); m.scale.setScalar(0.01); this.scene.add(m); if (this.bigNext) { this.bigNext = false; this.big(m); }
        this.open(T, (f, dt) => { m.visible = this.clear2(m.position, s * 2.2); m.scale.setScalar(s * (0.35 + 0.75 * (1 - (1 - f) ** 3))); m.position.addScaledVector(o, dt * 1.6 * (1 - f)); m.position.y += rise * dt; m.material.userData.age(f); }, () => this.scene.remove(m)); }
    },
    // the tail of something that flies: o.at() gives where it is now, or null when it is gone, and the tail then runs out
    comet(at, width, col, len = 0.3, life = 4) {
      const N = 14, P = [], pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setIndex(I);
      const m = mesh(g, mat('tail', this.dye(col), { op: 0.95 }), 2); m.frustumCulled = false; m.visible = false; this.scene.add(m); let gone = 0; const t = V(), s = V(), e = V(), q = V();
      const o = this.add(life, (f, dt) => {
        const p = gone ? null : at(); if (p) P.unshift([p.clone(), 0]); else gone += dt; for (const k of P) k[1] += dt; while (P.length && P[P.length - 1][1] > len) P.pop();
        if (P.length < 2) { m.visible = false; if (gone) o.t = o.life; return; } m.visible = true; m.material.userData.age(Math.min(1, gone / len));
        for (let i = 0; i < N; i++) { const x = i / (N - 1) * (P.length - 1), a = Math.min(P.length - 2, x | 0), k = x - a; q.lerpVectors(P[a][0], P[a + 1][0], k); t.copy(P[a][0]).sub(P[a + 1][0]).normalize(); s.copy(t).cross(e.copy(this.camera.position).sub(q).normalize()); if (s.lengthSq() < 0.03) s.set(0, 1, 0); s.normalize().multiplyScalar(width * 0.5 * (1 - 0.65 * i / N) * Math.min(1, Math.sqrt(i / 2.2))); pos.set([q.x + s.x, q.y + s.y, q.z + s.z, q.x - s.x, q.y - s.y, q.z - s.z], i * 6); }
        g.attributes.position.needsUpdate = true;
      }, () => { this.scene.remove(m); g.dispose(); });
      return o;
    },
    // motes drawn in to a point that moves (the hand) while a skill is gathered
    gather(at, col, dur = 0.16, r = 1.5) {
      const c = new THREE.Color(Array.isArray(col) ? col[0] : col), a = [c.r, c.g, c.b];
      this.add(dur, () => { const p = at(); for (let k = 0; k < 4; k++) { const d = V(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(r * (0.6 + Math.random() * 0.4)); this.sparks.emit(p.clone().add(d), d.clone().multiplyScalar(-6), 0.16, [0.16, 0.05], [...a, 0.9], [...a, 0.9], 0); } });
    },
    // what each element leaves where it lands: fire keeps burning, ice stands in shards, rock flies, water splashes up
    remains(at, col, size = 1, dir = null) {
      const st = this.style, fl = at.clone().setY(0.02), near = at.y < 2.6, ang = (k, n) => k / n * 6.283 + Math.random() * 0.5, on = (k, n, r) => fl.clone().add(V(Math.cos(ang(k, n)) * r, 0, Math.sin(ang(k, n)) * r));
      if (isFire(st)) { this.puffball(at, size * 1.15, col, 0.42, 2.2, 4); for (let k = 0; k < 8; k++) this.smoke.emit(at, V(Math.random() * 3 - 1.5, 2 + Math.random() * 2, Math.random() * 3 - 1.5), 1.1, [size * 0.7, size * 2], [0.12, 0.1, 0.1, 0.6], [0.2, 0.18, 0.18, 0], 1.2, 0.4); if (near) for (let k = 0; k < 4; k++) this.column(on(k, 4, size * 0.9), size * (0.9 + Math.random() * 0.6), size * 0.3, Array.isArray(col) ? col[0] : col, 0.9 + Math.random() * 0.5, 'cyl'); }
      else if (st === 'ice' || st === 'crystal' || st === 'glass' || st === 'salt') { if (near) for (let k = 0; k < 5; k++) this.column(on(k, 5, size * 0.8), size * (0.8 + Math.random() * 0.8), size * 0.24, Array.isArray(col) ? col[0] : col, 1.3, 'cone', st === 'salt' ? 0xf0f0f0 : 0xcfefff); this.shards(at, 12, size, 0xdaf4ff, col); }
      else if (st === 'metal' || st === 'shield' || st === 'mech') { this.shards(at, 9, size * 0.8, 0xc4ccd8, col); this.embers(at, ['#ffffff', '#ffe2a0', '#ff9a30'], 22, 12); }      // steel strikes sparks; it does not crumble like a rock
      else if (st === 'rock' || st === 'magma' || st === 'bone') this.shards(at, 11, size * 1.1, st === 'rock' ? 0x8a7a66 : st === 'magma' ? 0x3a2420 : 0xe8e0d0, col, true);
      else if (isWet(st)) { if (near) this.column(fl, size * 2, size * 0.75, Array.isArray(col) ? col[0] : col, 0.45, 'cyl'); this.puffball(at, size * 0.7, col, 0.35, -1.5, 5); }
      else if (st === 'wind' || st === 'feather' || st === 'kite' || st === 'ribbon') for (let k = 0; k < 3; k++) this.slash(at, k * 2.1 + Math.random(), size * 1.3, Math.random() * 2 - 1, Array.isArray(col) ? col[0] : col, 0.26, 2.2);
      else this.puffball(at, size * 0.8, col, 0.32, 0.6, 3);
    },
    // solid bits thrown out of a hit, falling and turning
    shards(at, n, size, solid, col, rock = false) {
      const m = once(`b${solid}`, () => new THREE.MeshStandardMaterial({ color: solid, roughness: 0.6, flatShading: true, emissive: solid, emissiveIntensity: 0.12 })), geo = rock ? GEO.rock(n) : GEO.shard();
      const I = new THREE.InstancedMesh(geo, m, n), Q = Array.from({ length: n }, () => ({ p: at.clone(), v: V(Math.random() * 2 - 1, 0.5 + Math.random(), Math.random() * 2 - 1).multiplyScalar(4 + size * 3), a: V(Math.random(), Math.random(), Math.random()).normalize(), w: 4 + Math.random() * 9, s: size * (0.14 + Math.random() * 0.24), f: rock ? [0.5 + Math.random() * 0.35, 0.65 + Math.random() * 0.4] : [1, 1] })), M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(); for (const b of Q) b.p.addScaledVector(b.v, 0.055 + 0.05 * Math.random()); I.frustumCulled = false; this.scene.add(I);
      this.add(0.85, (f, dt, o) => { Q.forEach((b, i) => { b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.06) { b.p.y = 0.06; b.v.multiplyScalar(0.4); b.v.y = Math.abs(b.v.y); } q.setFromAxisAngle(b.a, o.t * b.w); { const k = b.s * (f > 0.7 ? (1 - f) / 0.3 : 1); M.compose(b.p, q, sc.set(k, k * b.f[0], k * b.f[1])); } I.setMatrixAt(i, M); }); I.instanceMatrix.needsUpdate = true; }, () => { this.scene.remove(I); I.dispose(); });
    },
    // a travelling wave facing +Z, call userData.age(0..1) as it flies: water breaks as a real wave, everything else is a
    // blade of wind lying nearly flat, its middle leading (it stood upright like an arch and went over people's heads)
    crescent(color, width = 4, height = 1.6, wet = isWet(this.style) || isFire(this.style)) {
      const g = new THREE.Group(), c = this.dye(color); this.scene.add(g);
      if (wet) { const m = mesh(GEO.surge(), mat(isFire(this.style) ? 'flame' : 'water', c, { a: isFire(this.style) ? 0.7 : 1.6, op: 0.97, fire: isFire(this.style) })); m.scale.set(width * 0.42, height * 0.6, height * 0.62); m.position.y = -1.25; g.add(m); g.userData.age = (f) => m.material.userData.age(Math.max(0, (f - 0.35) / 0.65)); return g; }
      // Three blades abreast, each turned to the eye with its belly leading: the middle one as tall as two men. (They lay in planes that
      // held the line of flight, so the camera behind the caster saw them from the edge: a hair of light for six heroes)
      const R = Math.max(1.6, Math.min(2.7, width * 0.27)), parts = [[0, 0, 1], [2.3, -1.2, 0.62], [-2.3, -1.2, 0.62]].map(([x, z, k]) => { const m = mesh(GEO.cut(2.3, 0.4), mat('cut', c), 5); m.material.userData.age(0.24); m.scale.setScalar(R * k); g.add(m); return [m, x, z, k]; }), X = V(), Y = V(), Z = V(), P = V(), D = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), cam = this.camera;
      g.userData.face = () => {
        Q.copy(g.quaternion).invert(); D.set(0, 0, 1).applyQuaternion(g.quaternion);
        for (const [m, x, z, k] of parts) { P.set(x, 0, z).applyQuaternion(g.quaternion).add(g.position); if (x) m.visible = P.distanceTo(cam.position) > 5; Z.copy(cam.position).sub(P).normalize(); X.copy(Z).addScaledVector(D, -Z.dot(D)).normalize(); Z.lerp(X, 0.35).normalize(); X.copy(D).addScaledVector(Z, -D.dot(Z)).normalize(); Y.copy(Z).cross(X); m.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)).premultiply(Q); m.position.set(x, 0, z).add(X.multiplyScalar(-0.72 * R * k).applyQuaternion(Q)); }
      };
      g.userData.age = (f) => parts.forEach(([m]) => { m.material.userData.age(0.24 + 0.05 * f); m.material.opacity = f > 0.7 ? (1 - f) / 0.3 : 1; }); g.userData.face(); return g;
    },
    // a swing: a keen crescent, its belly ahead (+Z of yaw). It used to be drawn the wrong way round, behind whoever swung, where it stood on the lens as a pale blot
    slash(at, yaw, radius, tilt, color, life = 0.2, arc = 2.6) {
      const m = mesh(GEO.cut(Math.min(4.4, arc * 1.2), 0.34), mat('cut', this.dye(color)), 5), h = new THREE.Group(), tip = new THREE.Group(), turn = Math.random() < 0.5 ? 1 : -1; m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); m.scale.set(radius, radius * turn, radius); tip.rotation.z = tilt; tip.add(m); h.position.copy(at); h.rotation.y = yaw; h.add(tip); this.scene.add(h); const z0 = m.rotation.z;
      this.add(Math.max(0.16, life * 1.15), (f) => { m.material.userData.age(f); m.rotation.z = z0 + turn * (f - 0.4) * 0.7; m.scale.set(radius * (0.94 + f * 0.14), radius * turn * (0.94 + f * 0.14), radius); }, () => this.scene.remove(h));
    },
    // a ring that stands up and runs outward: fire, water, wind or strands of light
    wall(at, r0, r1, h, color, kind = 'flame', life = 0.5, back = false) {      // back: only its far side, so it stands behind whoever is in it
      const c = this.dye(color), m = mesh(GEO.wall(), mat(kind, c, { a: kind === 'flame' ? 0.75 : 1, op: 0.95, fire: kind === 'flame' && isFire(this.style), side: back ? THREE.BackSide : THREE.DoubleSide, near: { value: 3 } }), 3); m.position.copy(at); m.rotation.y = Math.random() * 6; this.scene.add(m);
      this.open(life, (f) => { const e = 1 - (1 - f) ** 2.2, r = r0 + (r1 - r0) * e; m.material.uniforms.uN.value = this.lensFor(at); m.scale.set(r, h * Math.min(1, f * 5) * (1 - 0.35 * f), r); m.material.userData.age(Math.max(0, (f - 0.35) / 0.65)); }, () => this.scene.remove(m), 0.14);
      return m;
    },
    arc(col, R) { const m = mesh(GEO.arc(), mat('ring', col, { b: 1.3, op: 0.95 })); m.scale.setScalar(R); return m; },
    // one of everything, far under the floor, so its shader is ready before the first skill (a first use stalls the frame)
    warm() { const p = V(0, -80, 0), c = ['#ffffff', '#ffffff', '#888888'], n0 = this.scene.children.length; for (const st of ['fire', 'water', 'chi', 'wind']) { this.style = st; this.column(p, 1, 1, c[0], 0.3, 'cyl'); } this.style = 'smoke'; this.puffball(p, 1, c, 0.3); this.style = 'fire'; this.wall(p, 1, 2, 1, c[0], 'flame', 0.3); for (const kind of ['silk', 'pool']) { const k = mesh(GEO.quad(), mat(kind, c)); k.position.copy(p); this.scene.add(k); this.add(0.3, () => {}, () => this.scene.remove(k)); } this.style = 'chi'; this.column(p, 1, 1, c[0], 0.3, 'cone'); this.beamLine(p, V(0, -70, 0), c[0], 1.2, 0.3); this.ring(p, 1, 2, 0.3, c[0]); this.star(p, 1, c, 0.3); this.puffball(p, 1, c, 0.3); this.shards(p, 2, 1, 0xffffff, c); this.slash(p, 0, 1, 0, c[0], 0.3); let y = -80; this.comet(() => V(0, y -= 0.1, 0), 1, c, 0.2, 0.3); this.style = ''; for (const o of this.scene.children.slice(n0)) o.traverse((k) => { k.frustumCulled = false; }); },
  });
}
