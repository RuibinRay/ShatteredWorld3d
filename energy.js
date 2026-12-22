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
const STEPS = `
  uniform vec3 cCore, cLight, cDeep, cEdge; uniform float uOp, uAge, uT, uSeed, uA, uB;
  vec4 steps(float h){ if (h < 0.30) discard;
    vec3 c = h < 0.37 ? cEdge : mix(cDeep, cLight, smoothstep(0.50, 0.53, h)); c = mix(c, cCore, smoothstep(0.78, 0.82, h)); return vec4(c, uOp); }`;
const VERT = 'varying vec2 vUv; varying vec3 vN, vE; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';

const LUMPY = VERT.replace('void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0);', 'uniform float uSeed, uT; void main(){ vUv = uv; float q = sin(position.x * 5.0 + uSeed) * sin(position.y * 6.0 + uSeed * 2.0) * sin(position.z * 5.0 + uSeed * 3.0 + uT * 3.0); vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.32 * q), 1.0);');      // a burst is a lump, not a ball
// the four colours from one or three: the deep one is darker and richer, the core is pale but keeps the hue
export function shades(col) {
  const l = new THREE.Color(Array.isArray(col) ? col[0] : col), hs = {}; l.getHSL(hs);
  const light = new THREE.Color().setHSL(hs.h, Math.min(1, hs.s * 1.1), Math.min(0.62, hs.l)), deep = new THREE.Color().setHSL(hs.h, Math.min(1, hs.s * 1.1), Math.min(0.32, hs.l * 0.52));
  if (Array.isArray(col) && col.dark) return { core: new THREE.Color(0x15101f).lerp(light, 0.4), light: new THREE.Color(0x15101f).lerp(light, 0.14), deep: new THREE.Color(0x08060d), edge: light.clone().multiplyScalar(0.8) };      // shadow, void and ink: black with a lit edge
  return { core: light.clone().lerp(new THREE.Color(0xffffff), 0.72), light, deep, edge: deep.clone().multiplyScalar(0.28) };
}
const cache = new Map();
export function mat(kind, col, o = {}) {
  const s = shades(col), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: o.side ?? THREE.DoubleSide, vertexShader: kind === 'blob' ? LUMPY : VERT, fragmentShader: `varying vec2 vUv; varying vec3 vN, vE;${NOISE}${STEPS}${FRAG[kind]}`,
    uniforms: { cCore: { value: s.core }, cLight: { value: s.light }, cDeep: { value: s.deep }, cEdge: { value: s.edge }, uOp: { value: o.op ?? 1 }, uAge: { value: 0 }, uT: TIME, uSeed: { value: Math.random() * 60 }, uA: { value: o.a ?? 1 }, uB: { value: o.b ?? 1 } } });
  Object.defineProperty(m, 'opacity', { get: () => m.uniforms.uOp.value, set: (v) => { m.uniforms.uOp.value = v; } });      // so the game's own fades work on it
  m.userData.energy = true; m.userData.age = (f) => { m.uniforms.uAge.value = f; };
  return m;
}
export function redye(m, col) { const s = shades(col), u = m.uniforms; u.cCore.value = s.core; u.cLight.value = s.light; u.cDeep.value = s.deep; u.cEdge.value = s.edge; }
const FRAG = {
  // fire: tongues that climb and tear at the top
  flame: `void main(){ float y = vUv.y, n = noise(vec2(vUv.x * 7.0, y * 2.2 * uA - uT * 3.6 + uSeed), 7.0) * 0.62 + noise(vec2(vUv.x * 15.0, y * 4.5 * uA - uT * 6.0), 15.0) * 0.38;
    float h = n * 0.95 + 0.27 - y * 0.66 - uAge * uAge * 1.1; gl_FragColor = steps(h); }`,
  // water: long falling streaks, foam where it breaks at the top and the foot
  water: `void main(){ float y = vUv.y, n = noise(vec2(vUv.x * 9.0, y * 1.1 * uA - uT * 2.6 + uSeed), 9.0) * 0.7 + noise(vec2(vUv.x * 22.0, y * 2.6 * uA - uT * 4.2), 22.0) * 0.3;
    float foam = smoothstep(0.78, 1.0, y + n * 0.25) * 0.4 + smoothstep(0.16, 0.0, y) * 0.3; float h = 0.22 + n * 0.62 + foam - smoothstep(0.9, 1.02, y + (0.5 - n) * 0.35) * 0.9 - uAge * uAge * 1.0; gl_FragColor = steps(h); }`,
  // energy, wind, light: strands wound round, open between them, so what stands inside is seen
  strand: `void main(){ float y = vUv.y, tw = vUv.x * 15.0 + y * 5.0 * uA - uT * 4.0; float n = noise(vec2(tw, y * 1.3 * uA - uT * 3.0 + uSeed), 15.0) * 0.8 + noise(vec2(vUv.x * 5.0 + y * 1.5 - uT, y * 0.8 * uA - uT * 2.0), 5.0) * 0.4;
    float ends = smoothstep(0.0, 0.08, y) * smoothstep(1.0, 0.55, y); float h = n * 1.15 - 0.34 + (uB - 1.0) * 0.25 + (ends - 1.0) * 0.45 + (1.0 - y) * 0.12 - uAge * uAge * 0.9; gl_FragColor = steps(h); }`,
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
export const GEO = {
  plume: () => once('plume', () => lathe([[1.15, 0], [0.92, 0.12], [0.78, 0.3], [0.74, 0.5], [0.8, 0.7], [0.92, 0.88], [1.02, 1]])),      // a column that flares at the foot and the head
  tongue: () => once('tongue', () => lathe([[0.62, 0], [0.98, 0.14], [1, 0.3], [0.8, 0.55], [0.5, 0.78], [0.16, 1]])),      // a flame: fat below, a point above
  funnel: () => once('funnel', () => lathe([[0.16, 0], [0.2, 0.15], [0.32, 0.4], [0.55, 0.7], [0.95, 1]])),
  tube: () => once('tube', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); return g; }),
  ball: () => once('ball', () => new THREE.SphereGeometry(1, 18, 12)),
  ring: () => once('ring', () => ringGeo(0.55)), thin: () => once('thin', () => ringGeo(0.8)),
  quad: () => once('quad', () => new THREE.PlaneGeometry(2, 2)),
  spike: (i) => once('spike' + i % 4, () => crag('spike')), rock: (i) => once('rock' + i % 4, () => crag('rock')),
  shard: () => once('shard', () => { const g = lathe([[0.001, -0.5], [0.16, -0.2], [0.2, 0.05], [0.001, 0.72]], 6).toNonIndexed(); g.computeVertexNormals(); return g; }),
  surge: () => once('surge', surge),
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

// ───────── which way each fighting style's energy moves ─────────
const FIRE = new Set(['fire', 'magma', 'blast', 'curse', 'spirit']), WET = new Set(['water', 'slime', 'steam', 'blood', 'ink', 'alchemy', 'bubble']);
export const flowOf = (style) => (FIRE.has(style) ? 'flame' : WET.has(style) ? 'water' : 'strand');
export const isWet = (style) => WET.has(style), isFire = (style) => FIRE.has(style);

// ───────── the pieces, added to FX ─────────
const DARKSTYLE = new Set(['shadow', 'void', 'ink']);
export function install(FX, ribbonless) {
  Object.assign(FX.prototype, {
    // not drawn while it is on the lens, or between it and the hero in an ultimate's close shot (fx.near, set by the game)
    clear2(p, r) { const e = this.camera.position; return Math.hypot(e.x - p.x, e.z - p.z) > Math.max(r + 1.4, this.near || 0); },
    dye(c) { const out = Array.isArray(c) ? c : [c]; if (DARKSTYLE.has(this.style) && out.dark === undefined) { const q = [...out]; q.dark = true; return q; } return out; },
    // something bursting out of the ground: drawn energy ('cyl'), a cluster of jagged spikes ('cone') or lumps of rock ('box')
    column(at, h, r, color, life = 0.9, shape = 'cone', solid = 0x8a8478, o = {}) {      // o.flow: flame, water, strand or wind, whoever casts it; o.open: only its far side is drawn, so whoever stands in it shows
      const g = new THREE.Group(); g.position.copy(at); this.scene.add(g); if (h > 3 && this.big) this.big(g);
      if (shape === 'cyl') {
        const wind = o.flow ? o.flow === 'wind' : this.style === 'wind', flow = wind ? 'strand' : o.flow || (o.open && !isWet(this.style) ? 'flame' : flowOf(this.style)), side = o.open ? THREE.BackSide : flow === 'strand' ? THREE.DoubleSide : THREE.FrontSide, col = this.dye(color), T = life * 1.15, geo = flow === 'flame' ? GEO.tongue() : wind ? GEO.funnel() : GEO.plume();
        if (flow === 'flame') {      // a fire is several tongues of different heights. Round a hero (open) they stand behind, away from the camera
          const e = this.camera.position, back = Math.atan2(at.z - e.z, at.x - e.x), n = r > 0.5 ? (o.open ? 5 : 4) : 1, M0 = mat('flame', col, { a: Math.max(0.6, h / 5), op: 0.95, side: THREE.FrontSide }), T2 = [];
          for (let k = 0; k < n; k++) { const main = k === 0 && !o.open, a = o.open ? back + (k - 2) * 0.62 : k * 2.1 + Math.random(), d = main ? 0 : r * (o.open ? 0.95 : 0.8), m = mesh(geo, M0); m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.y = Math.random() * 6; g.add(m); T2.push([m, n === 1 || main ? 0.85 : o.open ? [0.42, 0.66, 0.85, 0.6, 0.46][k] : 0.36 + Math.random() * 0.3, n === 1 ? 1.1 : main ? 0.85 : 0.52, Math.random() * 6]); }
          this.add(T, (f, dt, q) => { g.visible = this.clear2(at, r * 1.3); const up = 1 - (1 - Math.min(1, f * 4.5)) ** 3; for (const [m, hh, w, ph] of T2) { m.scale.set(r * w, h * hh * up * (1 + 0.14 * Math.sin(q.t * 17 + ph)), r * w); m.rotation.y += dt * 3; } M0.userData.age(Math.max(0, (f - 0.4) / 0.6)); }, () => this.scene.remove(g));
          return g;
        }
        const out = mesh(geo, mat(flow, col, { a: Math.max(0.6, h / 7), op: 0.92, side })), inn = mesh(geo, mat(flow, col, { a: Math.max(0.6, h / 7), op: 0.95, side })), w = wind ? 1.9 : 1.25; if (wind) out.material.uniforms.uB.value = 1.7; g.add(out); if (flow === 'strand' || (r > 0.7 && !o.open)) g.add(inn);      // fire and water cover what is behind them, so their back faces and a small one's inner layer are not drawn: the slowest frames went from 38-50 ms back to 20
        this.add(T, (f, dt) => { g.visible = this.clear2(at, r * w); const up = 1 - (1 - Math.min(1, f * 4.5)) ** 3, wide = 1 + 0.25 * f; out.scale.set(r * w * wide, h * up, r * w * wide); inn.scale.set(r * w * 0.6 * wide, h * up * (flow === 'flame' ? 0.72 : 0.94), r * w * 0.6 * wide); out.rotation.y += dt * 3; inn.rotation.y -= dt * 4; const a = Math.max(0, (f - 0.4) / 0.6); out.material.userData.age(a); inn.material.userData.age(Math.min(1, a * 1.15)); }, () => this.scene.remove(g));
        return g;
      }
      const spike = shape === 'cone', key = `s${solid}${color}`, m = once(key, () => new THREE.MeshStandardMaterial({ color: solid, roughness: 0.55, emissive: color, emissiveIntensity: 0.22, flatShading: true, vertexColors: true })), inkM = once('ink', () => new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide }));
      const bits = [[0, 0, 1, 1]]; for (let k = 0; k < 4; k++) { const a = k * 1.571 + Math.random(); bits.push([Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, 0.34 + Math.random() * 0.3, 0.6]); }
      bits.forEach(([x, z, k, wide], i) => { const geo = spike ? GEO.spike(Math.random() * 4 | 0) : GEO.rock(Math.random() * 4 | 0), o = new THREE.Mesh(geo, m), e = new THREE.Mesh(geo, inkM), s = r * (spike ? 1.9 : 1.7) * wide; e.scale.set(1.07, 1.02, 1.07); o.add(e); o.position.set(x, -0.05, z); o.rotation.set(z / r * 0.45, Math.random() * 6, -x / r * 0.45); o.scale.set(s, h * k, s); o.castShadow = i === 0; g.add(o); });
      g.scale.y = 0.01;
      this.add(life, (f) => { g.visible = this.clear2(at, r); const up = Math.min(1, f * 7), dn = f > 0.78 ? (1 - f) / 0.22 : 1; g.scale.y = Math.max(0.01, up * (1 + 0.14 * Math.sin(Math.min(1, f * 4) * Math.PI)) * dn); }, () => { this.scene.remove(g); });
      return g;
    },
    // a beam: a drawn shell of racing streaks round a solid core, two strands wound round it, a torn flash at its mouth
    beamLine(a, b, color, width = 0.5, life = 0.5, coreColor = 0xffffff) {
      const d = b.clone().sub(a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), g = new THREE.Group(); g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.copy(q); this.scene.add(g);
      const thin = width < 0.8, shell = mesh(GEO.tube(), mat('beam', this.dye(color), { a: L * 0.25, op: 0.95 })), R = width * (thin ? 0.34 : 0.42); g.add(shell);
      const core = mesh(GEO.tube(), once('core' + color, () => new THREE.MeshBasicMaterial({ color: shades(this.dye(color)).core }))); if (!thin) g.add(core); const wound = width >= 1.1 ? mesh(GEO.tube(), mat('strand', this.dye(color), { a: L * 0.12, op: 0.9 }), 4) : null; if (wound) g.add(wound);
      this.add(life, (f) => { const k = f < 0.12 ? f / 0.12 : 1 - ((f - 0.12) / 0.88) ** 3, p = 1 + 0.1 * Math.sin(TIME.value * 60); shell.scale.set(R * k * p, L, R * k * p); core.scale.set(R * 0.3 * k, L, R * 0.3 * k); shell.material.userData.age(Math.max(0, (f - 0.55) / 0.45)); if (wound) { wound.scale.set(R * 1.75 * k, L, R * 1.75 * k); wound.material.userData.age(Math.max(0, (f - 0.3) / 0.7)); } }, () => this.scene.remove(g));
      return g;
    },
    // a shockwave with a hard front and torn streaks behind it
    ring(at, r0, r1, life = 0.6, color = 0xffe0b0, normal = V(0, 1, 0), width = 0.08) {
      const m = mesh(width >= 0.1 && r1 < 9 ? GEO.ring() : GEO.thin(), mat('ring', this.dye(color), { op: r1 > 9 ? 0.6 : 0.85, b: 2.2 })); m.position.copy(at); m.lookAt(at.clone().add(normal)); m.rotateZ(Math.random() * 6); m.scale.setScalar(r0); this.scene.add(m);
      this.add(life, (f) => { const e = 1 - (1 - f) ** 3; m.scale.setScalar(Math.max(0.01, r0 + (r1 - r0) * e)); m.material.userData.age(f); }, () => this.scene.remove(m));
    },
    // the flash of a hit: a torn star that faces the camera and opens from the middle, for a tenth of a second or two
    star(at, size, col, life = 0.2, points = 13) {
      const m = mesh(GEO.quad(), mat('star', this.dye(col), { a: points }), 5); m.position.copy(at); m.quaternion.copy(this.camera.quaternion); const roll = Math.random() * 6; m.scale.setScalar(size * 0.3); this.scene.add(m);
      this.add(life, (f) => { m.quaternion.copy(this.camera.quaternion); m.rotateZ(roll); m.scale.setScalar(size * (0.35 + 0.3 * (1 - (1 - f) ** 3))); m.material.userData.age(Math.max(0, (f - 0.25) / 0.75)); }, () => this.scene.remove(m));
    },
    // a ball of drawn fire, light or dust that swells and opens into holes
    puffball(at, size, col, life = 0.5, rise = 1.2, n = 4) {
      const c = this.dye(col);
      for (let i = 0; i < n; i++) { if (i === 0 && size > 2 && this.big) this.bigNext = true; const m = mesh(GEO.ball(), mat('blob', c, { b: 1, side: THREE.FrontSide }), 2), o = V(Math.random() * 2 - 1, Math.random() * 1.2 - 0.3, Math.random() * 2 - 1).multiplyScalar(i ? size * 0.65 : 0), s = size * (i ? 0.45 + Math.random() * 0.3 : 0.8), T = life * (0.75 + Math.random() * 0.4); m.position.copy(at).add(o); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); m.scale.setScalar(0.01); this.scene.add(m); if (this.bigNext) { this.bigNext = false; this.big(m); }
        this.add(T, (f, dt) => { m.visible = this.clear2(m.position, s * 2.2); m.scale.setScalar(s * (0.35 + 0.75 * (1 - (1 - f) ** 3))); m.position.addScaledVector(o, dt * 1.6 * (1 - f)); m.position.y += rise * dt; m.material.userData.age(f); }, () => this.scene.remove(m)); }
    },
    // the tail of something that flies: o.at() gives where it is now, or null when it is gone, and the tail then runs out
    comet(at, width, col, len = 0.3, life = 4) {
      const N = 14, P = [], pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setIndex(I);
      const m = mesh(g, mat('tail', this.dye(col), { op: 0.95 }), 2); m.frustumCulled = false; m.visible = false; this.scene.add(m); let gone = 0; const t = V(), s = V(), e = V(), q = V();
      const o = this.add(life, (f, dt) => {
        const p = gone ? null : at(); if (p) P.unshift([p.clone(), 0]); else gone += dt; for (const k of P) k[1] += dt; while (P.length && P[P.length - 1][1] > len) P.pop();
        if (P.length < 2) { m.visible = false; if (gone) o.t = o.life; return; } m.visible = true; m.material.userData.age(Math.min(1, gone / len));
        for (let i = 0; i < N; i++) { const x = i / (N - 1) * (P.length - 1), a = Math.min(P.length - 2, x | 0), k = x - a; q.lerpVectors(P[a][0], P[a + 1][0], k); t.copy(P[a][0]).sub(P[a + 1][0]).normalize(); s.copy(t).cross(e.copy(this.camera.position).sub(q).normalize()); if (s.lengthSq() < 0.03) s.set(0, 1, 0); s.normalize().multiplyScalar(width * 0.5 * (1 - 0.65 * i / N)); pos.set([q.x + s.x, q.y + s.y, q.z + s.z, q.x - s.x, q.y - s.y, q.z - s.z], i * 6); }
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
      else if (st === 'rock' || st === 'magma' || st === 'metal' || st === 'shield' || st === 'mech' || st === 'bone') this.shards(at, 11, size * 1.1, st === 'rock' ? 0x8a7a66 : st === 'magma' ? 0x3a2420 : st === 'bone' ? 0xe8e0d0 : 0x8a909c, col, true);
      else if (isWet(st)) { if (near) this.column(fl, size * 2, size * 0.75, Array.isArray(col) ? col[0] : col, 0.45, 'cyl'); this.puffball(at, size * 0.7, col, 0.35, -1.5, 5); }
      else if (st === 'wind' || st === 'feather' || st === 'kite' || st === 'ribbon') for (let k = 0; k < 3; k++) this.slash(at, k * 2.1 + Math.random(), size * 1.3, Math.random() * 2 - 1, Array.isArray(col) ? col[0] : col, 0.26, 2.2);
      else this.puffball(at, size * 0.8, col, 0.32, 0.6, 3);
    },
    // solid bits thrown out of a hit, falling and turning
    shards(at, n, size, solid, col, rock = false) {
      const m = once(`b${solid}`, () => new THREE.MeshStandardMaterial({ color: solid, roughness: 0.6, flatShading: true, emissive: solid, emissiveIntensity: 0.12 })), geo = rock ? GEO.rock(n) : GEO.shard();
      const I = new THREE.InstancedMesh(geo, m, n), Q = Array.from({ length: n }, () => ({ p: at.clone(), v: V(Math.random() * 2 - 1, 0.5 + Math.random(), Math.random() * 2 - 1).multiplyScalar(4 + size * 3), a: V(Math.random(), Math.random(), Math.random()).normalize(), w: 4 + Math.random() * 9, s: size * (0.14 + Math.random() * 0.24) })), M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V(); I.frustumCulled = false; this.scene.add(I);
      this.add(0.85, (f, dt, o) => { Q.forEach((b, i) => { b.v.y -= 20 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.06) { b.p.y = 0.06; b.v.multiplyScalar(0.4); b.v.y = Math.abs(b.v.y); } q.setFromAxisAngle(b.a, o.t * b.w); M.compose(b.p, q, sc.setScalar(b.s * (f > 0.7 ? (1 - f) / 0.3 : 1))); I.setMatrixAt(i, M); }); I.instanceMatrix.needsUpdate = true; }, () => { this.scene.remove(I); I.dispose(); });
    },
    // a travelling wave facing +Z, call userData.age(0..1) as it flies: water breaks as a real wave, everything else is a
    // blade of wind lying nearly flat, its middle leading (it stood upright like an arch and went over people's heads)
    crescent(color, width = 4, height = 1.6, wet = isWet(this.style) || isFire(this.style)) {
      const g = new THREE.Group(), c = this.dye(color); this.scene.add(g);
      if (wet) { const m = mesh(GEO.surge(), mat(isFire(this.style) ? 'flame' : 'water', c, { a: isFire(this.style) ? 0.7 : 1.6, op: 0.97 })); m.scale.set(width * 0.42, height * 0.6, height * 0.62); m.position.y = -1.25; g.add(m); g.userData.age = (f) => m.material.userData.age(Math.max(0, (f - 0.35) / 0.65)); return g; }
      const R = width * 0.5, parts = [[0, 0.24, 1], [0.7, -0.2, 0.74]].map(([y, roll, k]) => { const m = this.arc(c, R * k); m.rotation.set(-Math.PI / 2 - 0.32, 0, 0); const h = new THREE.Group(); h.add(m); h.rotation.z = roll; h.position.set(0, y - 0.7, -R * 0.55); g.add(h); return m; });
      g.userData.age = (f) => parts.forEach((m) => m.material.userData.age(f)); return g;
    },
    arc(col, R) { const m = mesh(GEO.arc(), mat('ring', col, { b: 1.3, op: 0.95 })); m.scale.setScalar(R); return m; },
    // one of everything, far under the floor, so its shader is ready before the first skill (a first use stalls the frame)
    warm() { const p = V(0, -80, 0), c = ['#ffffff', '#ffffff', '#888888'], n0 = this.scene.children.length; for (const st of ['fire', 'water', 'chi']) { this.style = st; this.column(p, 1, 1, c[0], 0.3, 'cyl'); } this.column(p, 1, 1, c[0], 0.3, 'cone'); this.beamLine(p, V(0, -70, 0), c[0], 1.2, 0.3); this.ring(p, 1, 2, 0.3, c[0]); this.star(p, 1, c, 0.3); this.puffball(p, 1, c, 0.3); this.shards(p, 2, 1, 0xffffff, c); this.slash(p, 0, 1, 0, c[0], 0.3); let y = -80; this.comet(() => V(0, y -= 0.1, 0), 1, c, 0.2, 0.3); this.style = ''; for (const o of this.scene.children.slice(n0)) o.traverse((k) => { k.frustumCulled = false; }); },
  });
}
