// stagekit.js: the building kit of the village and the city (docs/sw3d_stages.md).
// Everything is made in code at load: a Kit collects convex solids (boxes, prisms, cylinders, blobs) into one big
// vertex-coloured mesh, and remembers which run of vertices belongs to which cell, so a cell can be taken out of the
// mesh the moment it is destroyed. The generators below (wall faces, roofs, props) are what a stage file calls.
// Local frame of a building: x across, z toward its front, y up; a column is 3 x 3 m, a storey 3 m.
import * as THREE from 'three';

export const CELL = 3;
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// colours are kept as linear [r, g, b]
export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

export class Kit {
  constructor(seed = 1) {
    this.P = []; this.N = []; this.C = []; this.O = []; this.I = [];
    // two smaller lists of the same triangles: the parts that get an ink shell, and the parts big enough to cast a shadow
    this.IK = []; this.IS = [];
    this.M = new THREE.Matrix4(); this.stack = []; this.cell = null; this.rand = rng(seed); this.jit = 0.05;
  }
  get verts() { return this.P.length / 3; }
  push(m) { this.stack.push(this.M.clone()); this.M.multiply(m); return this; }
  pushAt(x, y, z, ry = 0) { return this.push(_m.makeRotationY(ry).setPosition(x, y, z)); }
  pop() { this.M.copy(this.stack.pop()); return this; }
  // everything added between begin and end belongs to that cell
  begin(cell) { cell.v0 = this.verts; cell.i0 = this.I.length; cell.parts = []; this.cell = cell; }
  end() { const c = this.cell; c.v1 = this.verts; c.i1 = this.I.length; this.cell = null; }
  // one convex solid: faces are lists of [x, y, z] corners, counter-clockwise seen from outside
  solid(faces, col, o = {}) {
    if (this.far) o = Object.assign({}, o, { ink: false, shadow: false });      // far scenery: set kit.far and nothing added is inked or casts a shadow
    const j = 1 + (this.rand() * 2 - 1) * (o.jit ?? this.jit), v0 = this.verts, i0 = this.I.length;
    const M = o.m ? _m.copy(this.M).multiply(o.m) : this.M, acc = new Map(), keys = [];
    for (let f = 0; f < faces.length; f++) {
      const pts = faces[f], c = typeof col === 'function' ? col(f) : col;
      _a.set(...pts[0]).applyMatrix4(M); _b.set(...pts[1]).applyMatrix4(M); _c.set(...pts[2]).applyMatrix4(M);
      _n.copy(_b).sub(_a).cross(_c.sub(_a)).normalize();
      const base = this.verts;
      for (const p of pts) {
        _v.set(...p).applyMatrix4(M);
        this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(c[0] * j, c[1] * j, c[2] * j);
        const key = Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500);
        let a = acc.get(key); if (!a) { a = [0, 0, 0]; acc.set(key, a); }
        a[0] += _n.x; a[1] += _n.y; a[2] += _n.z; keys.push(a);
      }
      for (let k = 1; k < pts.length - 1; k++) this.I.push(base, base + k, base + k + 1);
    }
    // the outline's direction at each corner: the mean of the faces that meet there, so the ink shell has no gaps
    const flat = o.ink === false;
    for (const a of keys) { const L = Math.hypot(a[0], a[1], a[2]) || 1; this.O.push(flat ? 0 : a[0] / L, flat ? 0 : a[1] / L, flat ? 0 : a[2] / L); }
    { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const f of faces) for (const p of f) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); } const d = [x1 - x0, y1 - y0, z1 - z0].sort((a, b) => b - a); if (o.shadow !== false && d[1] >= 0.5 && d[0] * d[1] >= 0.45) for (let i = i0; i < this.I.length; i++) this.IS.push(this.I[i]);
      // a part thinner than 10 cm both ways (a glazing bar, a baluster) gets no ink shell: it only thickened into a blot
      if (!flat && d[1] >= 0.1) for (let i = i0; i < this.I.length; i++) this.IK.push(this.I[i]); }
    if (this.cell) this.cell.parts.push(i0, this.I.length);
    return v0;
  }
  // a box by its middle and size; o.rx / ry / rz turn it about its middle; o.top, o.side colour faces
  box(x, y, z, w, h, d, col, o = {}) {
    const a = w / 2, b = h / 2, c = d / 2;
    const F = [
      [[-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c]], [[a, -b, -c], [-a, -b, -c], [-a, b, -c], [a, b, -c]],
      [[a, -b, c], [a, -b, -c], [a, b, -c], [a, b, c]], [[-a, -b, -c], [-a, -b, c], [-a, b, c], [-a, b, -c]],
      [[-a, b, c], [a, b, c], [a, b, -c], [-a, b, -c]], [[-a, -b, -c], [a, -b, -c], [a, -b, c], [-a, -b, c]],
    ];
    const m = new THREE.Matrix4();
    if (o.rx || o.ry || o.rz) m.makeRotationFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'));
    m.setPosition(x, y, z);
    const cf = o.top ? (f) => (f === 4 ? o.top : col) : col;
    return this.solid(F, cf, Object.assign({}, o, { m }));
  }
  // a flat outline (points [u, v], counter-clockwise) pushed out along an axis: 'x' uses (z, y), 'z' uses (x, y), 'y' uses (x, z)
  prism(pts, t0, t1, col, axis = 'z', o = {}) {
    let ar = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; ar += p[0] * q[1] - q[0] * p[1]; }
    if (ar < 0) pts = pts.slice().reverse();
    const P3 = axis === 'x' ? (p, t) => [t, p[1], p[0]] : axis === 'y' ? (p, t) => [p[0], t, p[1]] : (p, t) => [p[0], p[1], t];
    const lo = pts.map((p) => P3(p, t0)), hi = pts.map((p) => P3(p, t1)), n = pts.length, F = [];
    // (u, v, axis) is right-handed only for 'z'; a prism pushed backwards is mirrored once more
    const rev = (axis !== 'z') !== (t1 < t0);
    if (!rev) { F.push(hi.slice()); F.push(lo.slice().reverse()); for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([lo[i], lo[k], hi[k], hi[i]]); } }
    else { F.push(hi.slice().reverse()); F.push(lo.slice()); for (let i = 0; i < n; i++) { const k = (i + 1) % n; F.push([hi[i], hi[k], lo[k], lo[i]]); } }
    return this.solid(F, typeof col === 'function' ? col : (f) => (f === 0 || f === 1 ? (o.cap || col) : col), o);
  }
  // an upright cylinder or cone (r1 is the top radius), standing on y
  cyl(x, y, z, r0, r1, h, seg, col, o = {}) {
    const F = [], bot = [], top = [];
    for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2 + (o.turn || 0); bot.push([x + Math.cos(a) * r0, y, z + Math.sin(a) * r0]); top.push([x + Math.cos(a) * Math.max(r1, 0.001), y + h, z + Math.sin(a) * Math.max(r1, 0.001)]); }
    F.push(top.slice().reverse()); F.push(bot.slice());
    for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; F.push([bot[k], bot[i], top[i], top[k]]); }
    return this.solid(F, typeof col === 'function' ? col : (f) => (f === 0 ? (o.top || col) : col), o);
  }
  // a lumpy ball for leaves and bushes
  blob(x, y, z, r, col, o = {}) {
    const g = Kit.ICO || (Kit.ICO = (() => { const ic = new THREE.IcosahedronGeometry(1, 0), p = ic.attributes.position, T = []; for (let i = 0; i < p.count; i += 3) T.push([0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)])); return T; })());
    const sy = o.sy || 0.8, tw = this.rand() * 6.28, cs = Math.cos(tw), sn = Math.sin(tw);
    const F = g.map((t) => t.map((p) => [x + (p[0] * cs - p[2] * sn) * r, y + p[1] * r * sy, z + (p[0] * sn + p[2] * cs) * r]));
    const dark = mul(col, o.jit === 0 ? 0.93 : 0.8);
    return this.solid(F, (f) => (F[f][0][1] + F[f][1][1] + F[f][2][1] < (y - r * sy * 0.2) * 3 ? dark : col), o);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.Float32BufferAttribute(this.P, 3); pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pos); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    const col = new THREE.Float32BufferAttribute(this.C, 3); col.setUsage(THREE.DynamicDrawUsage); g.setAttribute('color', col);
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(this.O, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(this.I, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    // the ink shell and the shadow use the same points with their own, shorter, lists of triangles
    const sub = (idx, names) => { const q = new THREE.BufferGeometry(); for (const nm of names) q.setAttribute(nm, g.attributes[nm]); q.setIndex(new THREE.Uint32BufferAttribute(idx, 1)); q.boundingSphere = g.boundingSphere; return q; };
    g.userData.ink = sub(this.IK, ['position', 'aOut']); g.userData.shadow = sub(this.IS, ['position']);
    return g;
  }
}

// ───────── materials: three flat steps of light, colour by vertex, and an ink shell from the same geometry ─────────
let RAMP = null;
export function ramp() {
  if (RAMP) return RAMP;
  const d = new Uint8Array([120, 120, 120, 255, 196, 196, 196, 255, 255, 255, 255, 255]);
  RAMP = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true; return RAMP;
}
export const toonMat = (o = {}) => new THREE.MeshToonMaterial(Object.assign({ vertexColors: true, gradientMap: ramp() }, o));
// the outline: back faces pushed out along aOut by a constant width on screen (uK = metres per metre of distance)
export function inkMat(color = 0x1a1410) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uCol: { value: new THREE.Color(color) }, uK: { value: 0.0026 } }]),
    vertexShader: `attribute vec3 aOut;
uniform float uK;
#include <common>
#include <fog_pars_vertex>
void main() {
  #ifdef USE_INSTANCING
    mat4 mi = modelViewMatrix * instanceMatrix;
  #else
    mat4 mi = modelViewMatrix;
  #endif
  vec4 mv = mi * vec4(position, 1.0);
  float w = clamp(-mv.z * uK, 0.012, 0.085);
  #ifdef USE_INSTANCING
    w /= max(0.001, length(instanceMatrix[0].xyz));
  #endif
  vec4 mvPosition = mi * vec4(position + aOut * w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform vec3 uCol;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(uCol, 1.0);
  #include <fog_fragment>
  #include <colorspace_fragment>
}`,
  });
}

// a surface that can go away and come back: uGone, 0 to 1, eats it by noise; above the height uLine it is not there yet. Both edges glow in uHue.
// Three materials that share those numbers: the toon skin, its ink shell and its shadow
const BITE = `varying vec3 vAt; uniform float uGone; uniform float uLine; uniform vec3 uHue;
float h31(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float bite() { float n = n3(vAt * 2.1) * 0.62 + n3(vAt * 5.7) * 0.38, a = uGone > 0.0 ? n - uGone * 1.05 : 1.0, b = uLine + (n - 0.5) * 0.5 - vAt.y; if (a < 0.0 || b < 0.0) discard; return max(1.0 - smoothstep(0.0, 0.07, a), 1.0 - smoothstep(0.0, 0.17, b)); }
vec3 heat(float h) { return mix(uHue, vec3(1.0, 0.93, 0.72), smoothstep(0.55, 1.0, h)); }
`;
export function biteMats() {
  const u = { uGone: { value: 0 }, uLine: { value: 1e6 }, uHue: { value: new THREE.Color('#ffdf9a') } };
  const patch = (key, glow) => (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vAt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAt = position;'); sh.fragmentShader = BITE + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  float hot = bite();'); if (glow) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '  outgoingLight = mix(outgoingLight, heat(hot), smoothstep(0.0, 0.35, hot));\n#include <opaque_fragment>'); };
  const skin = toonMat(); skin.onBeforeCompile = patch('skin', true); skin.customProgramCacheKey = () => 'biteSkin';
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = patch('shade', false); shade.customProgramCacheKey = () => 'biteShade';
  const ink = inkMat(); Object.assign(ink.uniforms, u);
  ink.vertexShader = 'varying vec3 vAt;\n' + ink.vertexShader.replace('void main() {', 'void main() {\n  vAt = position;'); ink.fragmentShader = BITE + ink.fragmentShader.replace('void main() {', 'void main() {\n  float hot = bite();').replace('vec4(uCol, 1.0)', 'vec4(mix(uCol, heat(hot), smoothstep(0.0, 0.35, hot)), 1.0)');
  return { u, skin, ink, shade };
}

// ───────── palettes ─────────
export const PAL = {
  timber: lin('#4a3324'), timberDk: lin('#33231a'), plaster: lin('#efe3c6'), plasterWarm: lin('#e8d3a8'), plasterRose: lin('#e6c4b0'), plasterBlue: lin('#cfd8dc'),
  stone: lin('#8f8a80'), stoneDk: lin('#6c675f'), stoneLt: lin('#b9b3a6'), brick: lin('#a5553f'), brickDk: lin('#7d3f31'), brickTan: lin('#b98a62'),
  tileTeal: lin('#2f6e62'), tileRust: lin('#a9452f'), tileSlate: lin('#4d5b73'), tilePlum: lin('#6a4762'), thatch: lin('#b9954c'),
  red: lin('#b3261e'), gold: lin('#d9a441'), teal: lin('#2c7a73'), navy: lin('#2c3e63'), cream: lin('#f3ead2'), white: lin('#f2efe6'),
  glassLit: lin('#ffd27a'), glassDay: lin('#7fb0c9'), glassDark: lin('#2d3f55'), room: lin('#6b5648'), roomFloor: lin('#b39a72'),
  leaf: lin('#4f8f3c'), leafDk: lin('#3c7436'), leafAutumn: lin('#d9822b'), blossom: lin('#f1a7b5'), trunk: lin('#5a3f2c'),
  cloth: [lin('#b3261e'), lin('#2c7a73'), lin('#d9a441'), lin('#2c3e63'), lin('#7a3e7d'), lin('#f2efe6')],
  iron: lin('#2b2b30'), wood: lin('#8a5e3a'), woodLt: lin('#b58a55'), rope: lin('#c9b27a'),
};

// ───────── a wall face of a cell, built in the face's own frame: x across (3 m), y up from the cell's floor, +z outward.
// The facade lives in the outer quarter metre (z 1.25 .. 1.5).
// f: { style: 'timber' | 'city', feat, lv, top (the storey under the roof), P (palette of the building), lit, r (random) }
export function wallFace(k, f) {
  const P = f.P, feat = f.feat, base = f.lv === 0 ? P.foot ?? 0.45 : 0, H = CELL, r = f.r;
  if (f.style === 'timber') {
    if (base) k.box(0, base / 2, 1.37, 3.0, base, 0.26, P.stone);
    k.box(0, base + (H - base) / 2, 1.33, 2.98, H - base, 0.18, P.wall);
    for (const s of [-1, 1]) k.box(s * 1.41, base + (H - base) / 2, 1.42, 0.18, H - base, 0.16, P.timber);
    k.box(0, H - 0.11, 1.42, 3.0, 0.22, 0.17, P.timber);
    if (!base) k.box(0, 0.1, 1.44, 3.0, 0.2, 0.2, P.timber);
    if (feat === 'brace') { k.box(-0.7, base + 1.25, 1.42, 0.14, 2.9, 0.14, P.timber, { rz: 0.5 }); k.box(0.7, base + 1.25, 1.42, 0.14, 2.9, 0.14, P.timber, { rz: -0.5 }); }
    if (feat === 'plain') k.box(0, base + (H - base) * 0.52, 1.42, 2.7, 0.14, 0.14, P.timber);
    if (feat === 'window' || feat === 'windowbox') window1(k, 0, base + 1.25 + (base ? 0 : 0.3), 1.2, 1.15, P, f, feat === 'windowbox');
    if (feat === 'windows2') { window1(k, -0.68, 1.5, 0.82, 1.2, P, f, false, true); window1(k, 0.68, 1.5, 0.82, 1.2, P, f, false, true); }
    if (feat === 'door') door1(k, P, f, base);
    if (feat === 'shop') shopFront(k, P, f, base);
    if (feat === 'balcony') { window1(k, 0, 1.45, 1.0, 1.7, P, f, false, true); balcony(k, P, 2.6); }
  } else {
    // city: brick or plaster between corner piers, a string course on top of every storey
    k.box(0, H / 2, 1.33, 2.98, H, 0.18, P.wall);
    if (base) k.box(0, base / 2, 1.39, 3.0, base, 0.22, P.stone);
    if (P.piers) for (const s of [-1, 1]) k.box(s * 1.4, H / 2, 1.41, 0.2, H, 0.14, P.trim);
    k.box(0, H - 0.09, 1.43, 3.0, 0.18, 0.2, P.trim);
    if (f.top) k.box(0, H - 0.3, 1.41, 3.0, 0.14, 0.16, P.trimDk || P.trim);
    if (feat === 'windows2') { for (const s of [-1, 1]) window2(k, s * 0.68, 1.42, 0.78, 1.55, P, f); }
    if (feat === 'window') window2(k, 0, 1.42, 1.1, 1.6, P, f);
    if (feat === 'balcony') { window2(k, 0, 1.4, 1.25, 1.9, P, f, true); balcony(k, P, 2.7, true); }
    if (feat === 'bay') { for (const s of [-1, 0, 1]) window2(k, s * 0.86, 1.45, 0.62, 1.6, P, f); }
    if (feat === 'shop') shopFront(k, P, f, base);
    if (feat === 'door') door1(k, P, f, base, true);
    if (feat === 'blank') { k.box(0, 1.5, 1.43, 1.5, 1.7, 0.04, mul(P.wall, 0.9)); }
    if (feat === 'arch') { k.box(0, 1.25, 1.44, 1.7, 2.5, 0.06, PAL.room); for (const s of [-1, 1]) k.box(s * 0.95, 1.25, 1.46, 0.22, 2.5, 0.12, P.trim); k.box(0, 2.6, 1.46, 2.12, 0.24, 0.12, P.trim); }
  }
}
const pane = (f) => (f.lit ? PAL.glassLit : f.r() < 0.5 ? PAL.glassDay : PAL.glassDark);
// a village window: frame, lattice, pane, shutters, sometimes a flower box
function window1(k, x, y, w, h, P, f, box, slim) {
  const z = 1.43, fr = 0.09;
  k.box(x, y, z, w, h, 0.04, pane(f), { jit: 0.02 });
  k.box(x, y + h / 2 + fr / 2, z + 0.04, w + fr * 2, fr, 0.1, P.timber); k.box(x, y - h / 2 - fr / 2, z + 0.05, w + fr * 2 + 0.1, fr, 0.14, P.timber);
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + fr / 2), y, z + 0.04, fr, h, 0.1, P.timber);
  k.box(x, y, z + 0.03, 0.045, h, 0.05, P.timber); k.box(x, y, z + 0.03, w, 0.045, 0.05, P.timber);
  if (!slim) for (const s of [-1, 1]) { k.box(x + s * (w / 2 + fr + 0.2), y, z + 0.03, 0.36, h + 0.06, 0.05, P.accent); k.box(x + s * (w / 2 + fr + 0.2), y, z + 0.06, 0.26, 0.05, 0.03, mul(P.accent, 0.7)); }
  if (box) { k.box(x, y - h / 2 - 0.28, z + 0.14, w + 0.2, 0.2, 0.24, PAL.wood); for (let i = 0; i < 5; i++) k.blob(x - w / 2 + 0.1 + i * w / 4.4, y - h / 2 - 0.1, z + 0.14, 0.13, i % 2 ? PAL.red : PAL.leaf, { ink: false }); }
}
// a city window: stone surround, sill, lintel, two lights
function window2(k, x, y, w, h, P, f, tall) {
  const z = 1.43;
  k.box(x, y, z, w, h, 0.04, pane(f), { jit: 0.02 });
  k.box(x, y + h / 2 + 0.07, z + 0.05, w + 0.24, 0.14, 0.12, P.trim); k.box(x, y - h / 2 - 0.05, z + 0.06, w + 0.3, 0.1, 0.16, P.trim);
  for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.05), y, z + 0.04, 0.1, h, 0.1, P.trim);
  k.box(x, y, z + 0.03, 0.05, h, 0.05, P.frame || P.trim); k.box(x, y + h * 0.18, z + 0.03, w, 0.05, 0.05, P.frame || P.trim);
  if (!tall && P.shutters && f.r() < 0.6) for (const s of [-1, 1]) k.box(x + s * (w / 2 + 0.27), y, z + 0.03, 0.3, h, 0.05, P.accent);
}
function balcony(k, P, w, iron) {
  const y = 0.55, d = 0.62, c = iron ? PAL.iron : P.timber;
  k.box(0, y - 0.06, 1.5 + d / 2, w, 0.12, d, iron ? P.trim : P.timber);
  for (const s of [-1, 1]) k.box(s * (w / 2 - 0.08), y - 0.3, 1.5 + d * 0.4, 0.12, 0.4, d * 0.8, c, { rx: 0.5 });
  k.box(0, y + 0.82, 1.5 + d - 0.04, w, 0.08, 0.08, c);
  for (const s of [-1, 1]) k.box(s * (w / 2 - 0.04), y + 0.82, 1.5 + d / 2, 0.08, 0.08, d, c);
  const n = Math.round(w / 0.24);
  for (let i = 0; i <= n; i++) k.box(-w / 2 + 0.04 + i * (w - 0.08) / n, y + 0.4, 1.5 + d - 0.04, 0.05, 0.8, 0.05, c);
}
function door1(k, P, f, base, city) {
  const z = 1.43, w = 1.15, h = 2.15, r = f.r;
  k.box(0, h / 2, z, w, h, 0.05, city ? P.door || PAL.navy : PAL.wood);
  for (const s of [-1, 1]) k.box(s * (w / 2 + 0.08), h / 2, z + 0.05, 0.16, h, 0.14, city ? P.trim : P.timber);
  k.box(0, h + 0.09, z + 0.05, w + 0.42, 0.18, 0.16, city ? P.trim : P.timber);
  k.box(0, 0.06, 1.72, w + 0.5, 0.12, 0.46, P.stone);
  for (const s of [-1, 1]) for (const yy of [0.62, 1.5]) k.box(s * 0.27, yy, z + 0.035, 0.4, 0.68, 0.02, mul(city ? P.door || PAL.navy : PAL.wood, 0.78));
  k.box(0.42, 1.05, z + 0.06, 0.07, 0.07, 0.06, PAL.gold);
  if (!city) {
    // a split curtain over the door and a lantern beside it
    const c = P.accent;
    for (let i = 0; i < 3; i++) k.box(-0.4 + i * 0.4, h - 0.28, z + 0.12, 0.37, 0.56, 0.03, c);
    k.box(0, h + 0.02, z + 0.13, 1.3, 0.05, 0.05, P.timber);
    lantern(k, 1.0, 2.2, 1.66, r() < 0.5 ? PAL.red : PAL.cream);
  } else { k.box(0, h + 0.45, z + 0.02, w, 0.5, 0.04, pane(f)); lamp(k, -0.95, 2.35, 1.5); }
}
export function lantern(k, x, y, z, col) {
  k.box(x, y + 0.36, z - 0.12, 0.05, 0.05, 0.3, PAL.timberDk);
  k.cyl(x, y - 0.24, z, 0.1, 0.16, 0.1, 8, PAL.iron); k.cyl(x, y - 0.14, z, 0.16, 0.16, 0.34, 8, col, { jit: 0 }); k.cyl(x, y + 0.2, z, 0.16, 0.1, 0.08, 8, PAL.iron);
  k.box(x, y - 0.32, z, 0.03, 0.14, 0.03, PAL.gold);
}
function lamp(k, x, y, z) { k.box(x, y, z + 0.14, 0.05, 0.05, 0.3, PAL.iron); k.box(x, y - 0.2, z + 0.28, 0.2, 0.3, 0.2, PAL.glassLit, { jit: 0 }); k.box(x, y - 0.03, z + 0.28, 0.26, 0.05, 0.26, PAL.iron); }
// a shopfront: stall riser, a wide window with mullions and goods behind it, a striped awning, a signboard
function shopFront(k, P, f, base) {
  const z = 1.43, r = f.r, aw = P.awning || PAL.cloth[(r() * 5) | 0], aw2 = PAL.white;
  k.box(0, 0.4, z + 0.03, 2.5, 0.8, 0.1, P.shopwood || PAL.wood);
  k.box(0, 1.45, z, 2.4, 1.3, 0.04, PAL.glassDay, { jit: 0.02 });
  for (const x of [-1.2, -0.4, 0.4, 1.2]) k.box(x, 1.45, z + 0.04, 0.07, 1.3, 0.08, P.shopwood || PAL.wood);
  k.box(0, 2.13, z + 0.04, 2.5, 0.08, 0.1, P.shopwood || PAL.wood); k.box(0, 0.83, z + 0.07, 2.6, 0.07, 0.2, P.shopwood || PAL.wood);
  // goods on the sill
  for (let i = 0; i < 5; i++) { const c = PAL.cloth[(r() * 6) | 0]; if (r() < 0.5) k.cyl(-0.95 + i * 0.47, 0.87, z + 0.1, 0.1, 0.07, 0.2 + r() * 0.15, 7, c, { ink: false }); else k.box(-0.95 + i * 0.47, 0.98, z + 0.1, 0.22, 0.22, 0.14, c, { ink: false }); }
  // the awning: five stripes sloping out
  for (let i = 0; i < 6; i++) k.box(-1.25 + i * 0.5, 2.32, 1.93, 0.5, 0.05, 1.0, i % 2 ? aw : aw2, { rx: 0.42, jit: 0.02 });
  for (let i = 0; i < 6; i++) k.box(-1.25 + i * 0.5, 2.06, 2.38, 0.5, 0.16, 0.03, i % 2 ? aw : aw2, { jit: 0.02 });
  for (const s of [-1, 1]) k.box(s * 1.46, 2.3, 1.93, 0.04, 0.04, 1.05, PAL.iron, { rx: 0.42 });
  // the signboard, with three strokes of an invented script
  const sc = P.sign || PAL.navy;
  k.box(0, 2.72, z + 0.1, 2.3, 0.44, 0.08, sc); k.box(0, 2.72, z + 0.12, 2.42, 0.56, 0.05, PAL.gold);
  for (let i = 0; i < 4; i++) glyph(k, -0.75 + i * 0.5, 2.72, z + 0.155, 0.3, r, PAL.cream);
}
// one mark of an invented script: a few strokes in a square
export function glyph(k, x, y, z, s, r, col) {
  const n = 2 + ((r() * 3) | 0);
  for (let i = 0; i < n; i++) { const hz = r() < 0.5, o = (r() - 0.5) * s * 0.7; k.box(x + (hz ? 0 : o), y + (hz ? o : 0), z, hz ? s * (0.5 + r() * 0.4) : s * 0.13, hz ? s * 0.13 : s * (0.5 + r() * 0.4), 0.02, col, { ink: false, jit: 0 }); }
}
// what a missing neighbour shows: the cell as a room in section (floor slab, dark room, ceiling beam). inset[4] = metres kept
// clear on -x, +x, -z, +z (0.25 where a facade stands, 0 where another cell touches)
export function roomCore(k, x, y, z, P, inset = [0, 0, 0, 0], h = CELL) {
  const x0 = x - 1.5 + inset[0], x1 = x + 1.5 - inset[1], z0 = z - 1.5 + inset[2], z1 = z + 1.5 - inset[3], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  k.box(cx, y + 0.11, cz, w, 0.22, d, P.floor || PAL.roomFloor, { ink: false });
  k.box(cx, y + 0.22 + (h - 0.4) / 2, cz, w, h - 0.4, d, P.room || PAL.room, { ink: false, jit: 0.1 });
  k.box(cx, y + h - 0.09, cz, w, 0.18, d, P.beam || PAL.timberDk, { ink: false });
}

// ───────── roofs. A gabled roof with its ridge along x; every column gets its own piece. ─────────
// R: { nx, nz, H (wall top), rise, over (eave), gable (overhang at the ends), tile, ridge, P }
export const roofY = (R, z) => { const D = R.nz * 1.5, a = Math.abs(z); return a <= D ? R.H + R.rise * (1 - a / D) : R.H - (a - D) * 0.12; };
export function roofPiece(k, R, ix, iz) {
  const D = R.nz * 1.5, W = R.nx * 1.5, xc = (ix - (R.nx - 1) / 2) * 3, zc = (iz - (R.nz - 1) / 2) * 3, th = 0.16, P = R.P;
  let x0 = xc - 1.5, x1 = xc + 1.5, z0 = zc - 1.5, z1 = zc + 1.5;
  const endL = ix === 0, endR = ix === R.nx - 1;
  if (endL) x0 -= R.gable; if (endR) x1 += R.gable;
  // the slope is cut where it bends: at the ridge and at the wall line
  const cuts = [z0 - (iz === 0 ? R.over : 0), z1 + (iz === R.nz - 1 ? R.over : 0)];
  for (const c of [-D, 0, D]) if (c > cuts[0] + 0.01 && c < cuts[cuts.length - 1] - 0.01) cuts.splice(cuts.length - 1, 0, c);
  cuts.sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], ya = roofY(R, a), yb = roofY(R, b);
    k.prism([[a, ya - th], [b, yb - th], [b, yb], [a, ya]], x0, x1, R.tile, 'x', { cap: mul(R.tile, 0.8) });
    // tile ribs running down the slope
    const n = Math.round((x1 - x0) / 0.5);
    for (let j = 0; j < n; j++) { const xa = x0 + (j + 0.5) * (x1 - x0) / n; k.prism([[a, ya], [b, yb], [b, yb + 0.07], [a, ya + 0.07]], xa - 0.07, xa + 0.07, mul(R.tile, 0.86), 'x', { ink: false }); }
  }
  // rafter ends under the eaves
  for (const s of [-1, 1]) if ((s < 0 && iz === 0) || (s > 0 && iz === R.nz - 1)) for (let j = 0; j < 4; j++) k.box(xc - 1.125 + j * 0.75, R.H - 0.14, s * (D + R.over * 0.45), 0.12, 0.12, R.over * 0.9, P.timber, { ink: false });
  // the ridge, where this column holds it
  if (z0 < 0.01 && z1 > -0.01) {
    k.box((x0 + x1) / 2, R.H + R.rise + 0.1, 0, x1 - x0, 0.26, 0.34, R.ridge);
    for (const [end, sx, xe] of [[endL, -1, x0], [endR, 1, x1]]) if (end) k.prism([[xe - sx * 0.7, R.H + R.rise + 0.2], [xe + sx * 0.05, R.H + R.rise + 0.2], [xe + sx * 0.2, R.H + R.rise + 0.78]], -0.13, 0.13, R.ridge, 'z');
  }
  // the gable wall under the end of the roof
  for (const [end, xe] of [[endL, xc - 1.5 + 0.13], [endR, xc + 1.5 - 0.13]]) if (end) {
    const a = Math.max(z0, -D), b = Math.min(z1, D), pts = [[a, R.H], [b, R.H]];
    if (a < 0 && b > 0) pts.push([b, roofY(R, b) - th - 0.02], [0, roofY(R, 0) - th - 0.02], [a, roofY(R, a) - th - 0.02]); else pts.push([b, roofY(R, b) - th - 0.02], [a, roofY(R, a) - th - 0.02]);
    k.prism(pts, xe - 0.1, xe + 0.1, P.gable || P.wall, 'x');
    const so = xe < xc ? -1 : 1;
    if (a < 0 && b > 0) { k.box(xe + so * 0.12, R.H + (R.rise - th) / 2, 0, 0.1, R.rise - th, 0.16, P.timber); if (R.rise > 1.5) k.box(xe + so * 0.13, R.H + R.rise * 0.36, 0, 0.06, 0.5, 0.5, PAL.glassDark, { ink: false }); }
    // barge boards along the slope
    const xo = xe < xc ? x0 : x1;
    for (let i = 0; i < cuts.length - 1; i++) { const a2 = cuts[i], b2 = cuts[i + 1]; k.prism([[a2, roofY(R, a2) - 0.3], [b2, roofY(R, b2) - 0.3], [b2, roofY(R, b2) - 0.02], [a2, roofY(R, a2) - 0.02]], xo - 0.06, xo + 0.06, P.timber, 'x'); }
  }
  // corners curl up
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (((sx < 0 && endL) || (sx > 0 && endR)) && ((sz < 0 && iz === 0) || (sz > 0 && iz === R.nz - 1))) {
    const xe = sx < 0 ? x0 : x1, ze = sz * (D + R.over), y = roofY(R, ze);
    k.prism([[ze, y], [ze - sz * 1.0, roofY(R, ze - sz * 1.0) + 0.02], [ze + sz * 0.12, y + 0.5]], xe - sx * 0.02, xe - sx * 0.3, R.ridge, 'x');
  }
}
// a flat roof with a parapet and things on it
export function flatRoofPiece(k, R, ix, iz, r) {
  const xc = (ix - (R.nx - 1) / 2) * 3, zc = (iz - (R.nz - 1) / 2) * 3, P = R.P, H = R.H;
  k.box(xc, H + 0.1, zc, 3, 0.2, 3, P.roofFlat || PAL.stoneDk);
  const edge = [[ix === 0, -1, 0], [ix === R.nx - 1, 1, 0], [iz === 0, 0, -1], [iz === R.nz - 1, 0, 1]];
  for (const [on, sx, sz] of edge) if (on) { k.box(xc + sx * 1.4, H + 0.5, zc + sz * 1.4, sx ? 0.22 : 3.1, 0.8, sz ? 0.22 : 3.1, P.wall); k.box(xc + sx * 1.42, H + 0.94, zc + sz * 1.42, sx ? 0.34 : 3.2, 0.12, sz ? 0.34 : 3.2, P.trim); }
  const t = r();
  if (t < 0.25) { k.cyl(xc, H + 0.5, zc, 0.75, 0.75, 1.3, 10, PAL.wood); k.cyl(xc, H + 1.8, zc, 0.85, 0.05, 0.5, 10, PAL.tileSlate); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) k.box(xc + a, H + 0.35, zc + b, 0.1, 0.5, 0.1, PAL.iron, { ink: false }); }
  else if (t < 0.5) { k.box(xc - 0.4, H + 0.75, zc + 0.3, 0.7, 1.3, 0.7, P.brickC || PAL.brickDk); k.box(xc - 0.4, H + 1.45, zc + 0.3, 0.84, 0.12, 0.84, PAL.stoneLt); for (const s of [-1, 1]) k.cyl(xc - 0.4 + s * 0.17, H + 1.5, zc + 0.3, 0.1, 0.08, 0.3, 6, PAL.tileRust, { ink: false }); }
  else if (t < 0.7) { k.box(xc, H + 0.55, zc, 1.5, 0.7, 1.1, PAL.stoneLt); k.box(xc, H + 0.95, zc, 1.3, 0.1, 0.9, PAL.glassDay, { rx: 0.2 }); }
  else if (t < 0.85) { for (let i = 0; i < 3; i++) k.box(xc - 0.8 + i * 0.8, H + 0.42, zc - 0.3, 0.5, 0.45, 0.5, PAL.wood); k.blob(xc + 0.6, H + 0.6, zc + 0.6, 0.45, PAL.leaf); }
}

// ───────── small things for streets ─────────
export function tree(k, x, z, h, col, r) {
  k.cyl(x, 0, z, 0.26, 0.16, h * 0.55, 7, PAL.trunk);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + r() * 0.6, rr = i === 0 ? 0 : 0.9 + r() * 0.4; k.blob(x + Math.cos(a) * rr, h * 0.62 + (i === 0 ? 0.7 : r() * 0.5), z + Math.sin(a) * rr, 1.05 + r() * 0.45, i % 3 === 2 ? mul(col, 0.88) : col); }
}
export function bush(k, x, z, s, col) { k.blob(x, s * 0.5, z, s, col); k.blob(x + s * 0.7, s * 0.4, z + s * 0.3, s * 0.7, mul(col, 0.9)); }
export function lampPost(k, x, z, r) {
  k.cyl(x, 0, z, 0.14, 0.1, 0.3, 6, PAL.iron); k.cyl(x, 0.3, z, 0.06, 0.05, 3.1, 6, PAL.iron);
  k.box(x, 3.3, z + 0.3, 0.06, 0.06, 0.7, PAL.iron); k.box(x, 3.02, z + 0.6, 0.3, 0.42, 0.3, PAL.glassLit, { jit: 0 }); k.box(x, 3.27, z + 0.6, 0.4, 0.07, 0.4, PAL.iron);
}
// a line of little flags between two points
export function bunting(k, a, b, r, sag = 0.7) {
  const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.6)), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag; k.prism([[-0.16, 0], [0.16, 0], [0, -0.34]], -0.01, 0.01, PAL.cloth[i % 5], 'z', { m: new THREE.Matrix4().makeRotationY(yaw + Math.PI / 2).setPosition(x, y, z), ink: false, jit: 0 }); }
}
// a well: stone ring, two posts, a little roof, a bucket
export function well(k, P) {
  k.cyl(0, 0, 0, 1.05, 1.0, 0.85, 12, P.stone); k.cyl(0, 0.85, 0, 1.12, 1.12, 0.12, 12, PAL.stoneLt); k.cyl(0, 0.9, 0, 0.78, 0.78, 0.08, 12, lin('#27485e'), { ink: false });
  for (const s of [-1, 1]) k.box(s * 0.95, 1.45, 0, 0.16, 2.0, 0.16, P.timber);
  k.box(0, 2.3, 0, 2.2, 0.12, 0.12, P.timber);
  k.box(0, 1.9, 0, 0.03, 0.8, 0.03, PAL.rope, { ink: false }); k.cyl(0, 1.3, 0, 0.16, 0.2, 0.3, 8, PAL.wood);
  const R = { nx: 1, nz: 1, H: 2.42, rise: 0.7, over: 0.25, gable: 0.1, tile: P.tile, ridge: P.ridge, P };
  k.push(new THREE.Matrix4().makeScale(0.78, 1, 0.62)); roofPiece(k, R, 0, 0); k.pop();
}
// a market stall: four poles, a striped cloth roof, a counter with goods
export function stall(k, col, r) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 1.15, 1.15 + (sz < 0 ? 0.2 : 0), sz * 0.8, 0.1, 2.3 + (sz < 0 ? 0.4 : 0), 0.1, PAL.wood);
  for (let i = 0; i < 6; i++) k.box(-1.1 + i * 0.44, 2.48, 0, 0.44, 0.05, 2.1, i % 2 ? col : PAL.white, { rx: 0.2, jit: 0.02 });
  for (let i = 0; i < 6; i++) k.box(-1.1 + i * 0.44, 2.16, 1.03, 0.44, 0.22, 0.03, i % 2 ? col : PAL.white, { jit: 0.02 });
  k.box(0, 0.45, 0.45, 2.3, 0.9, 0.9, PAL.woodLt); k.box(0, 0.93, 0.45, 2.5, 0.07, 1.05, PAL.wood);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const c = [PAL.red, PAL.gold, PAL.leaf, lin('#e07b28'), lin('#7a3e7d')][(r() * 5) | 0]; k.blob(-0.85 + i * 0.57, 1.08, 0.25 + j * 0.42, 0.2, c, { ink: false }); }
  k.box(-0.9, 0.2, -0.5, 0.5, 0.4, 0.5, PAL.wood); k.box(0.9, 0.3, -0.45, 0.45, 0.6, 0.45, PAL.woodLt);
}
// where a column stood: its stone footing, clean, so it is plain that a house belongs here (it builds itself again: stages.js)
export function footing(k, x, z, P, sides) {
  const stone = P.stone || PAL.stone;
  k.box(x, 0.0, z, 3.0, 0.05, 3.0, mul(stone, 0.8), { ink: false, shadow: false });
  [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([sx, sz], d) => { if (sides[d]) k.box(x + sx * 1.4, 0.05, z + sz * 1.4, sx ? 0.2 : 3.0, 0.1, sz ? 0.2 : 3.0, stone, { shadow: false }); });
}
// The heap of rubble that used to lie there drew from the town's own random numbers. The same draws are still taken, or every window, tree
// and barrel built after the first house would change
export function spend(k, sides, r, tall = 0) {
  const n = (c) => { while (c-- > 0) r(); }; let parts = 14 - 1 - sides.filter((s) => s).length;      // the kit's own numbers (a shade for every part) as well, less those the footing took
  for (const on of sides) if (on) for (let u = -1.45; u < 1.3;) { const w = 0.45 + r() * 0.8; n(3); const t = r(); n((t < 0.7 ? 2 : 0) + (t < 0.42 ? 1 : 0)); parts += (t < 0.7) + (t < 0.42); u = Math.min(1.45, u + w); }
  n(11 * 9 + 3 * 6);
  if (tall && r() < tall && sides.some((s) => s)) { n(8); parts += 2; }
  while (parts-- > 0) k.rand();
}
// a thin frame on the ground round the lots [x, z, half width, half depth, which sides] of a building at (bx, bz): it will stand here again in a moment
export function frame(bx, bz, yaw, lots) {
  const P = [], I = [], cs = Math.cos(yaw), sn = Math.sin(yaw), at = (x, z) => P.push(bx + x * cs + z * sn, 0.1, bz - x * sn + z * cs);
  for (const [x, z, hw, hd, sides] of lots) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([sx, sz], d) => {
    if (!sides[d]) return; const n = P.length / 3, w = 0.16;
    if (sx) { at(x + sx * hw, z - hd - w); at(x + sx * hw, z + hd + w); at(x + sx * (hw + w), z + hd + w); at(x + sx * (hw + w), z - hd - w); } else { at(x - hw - w, z + sz * hd); at(x + hw + w, z + sz * hd); at(x + hw + w, z + sz * (hd + w)); at(x - hw - w, z + sz * (hd + w)); }
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; m.visible = false; return m;
}

// clouds: a few flat-bottomed heaps, far off and high
export function clouds(k, r, n = 14, col = [1.0, 1.0, 1.0]) {
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + r() * 0.4, d = 170 + r() * 110, y = 46 + r() * 44, s = 11 + r() * 9, x = Math.cos(a) * d, z = Math.sin(a) * d;
    k.pushAt(x, y, z, -a);
    for (let j = 0; j < 6; j++) { const o = (j - 2.5) * s * 0.8, hgt = 1 - Math.abs(j - 2.5) / 3.2; k.blob(o, s * 0.2 * hgt, (r() - 0.5) * s * 0.5, s * (0.55 + 0.4 * hgt), col, { sy: 0.42, ink: false, jit: 0, shadow: false }); }
    k.pop();
  }
}
// far hills in two rows, rounded, the nearer row greener and the farther bluer: in place of the courtyard's cone mountains
export function hills(k, r, near, far) {
  for (let row = 0; row < 2; row++) { const n = row ? 16 : 20; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.2 + row, d = (row ? 330 : 240) + r() * 40, s = (row ? 70 : 46) + r() * 30; k.blob(Math.cos(a) * d, -s * 0.12, Math.sin(a) * d, s, row ? far : near, { sy: (row ? 0.62 : 0.42) + r() * 0.2, ink: false, jit: 0.03, shadow: false }); } }
}

// ───────── ground paint: a canvas the stage draws its streets on. 1 unit = 1 m, the origin in the middle ─────────
export function groundCanvas(size, px) {
  const c = document.createElement('canvas'); c.width = c.height = px; const x = c.getContext('2d'), s = px / size;
  x.translate(px / 2, px / 2); x.scale(s, s);
  return { c, x, size, texture() { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; } };
}
export function speckle(G, n, cols, r, rmax, s0 = 0.08, s1 = 0.3) {
  for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * rmax, s = s0 + r() * (s1 - s0); G.x.fillStyle = cols[(r() * cols.length) | 0]; G.x.fillRect(Math.cos(a) * d, Math.sin(a) * d, s, s * (0.6 + r() * 0.8)); }
}
export function cobbles(G, x0, z0, x1, z1, step, col, r) {
  G.x.strokeStyle = col; G.x.lineWidth = 0.04;
  for (let z = z0, row = 0; z < z1; z += step * 0.62, row++) for (let x = x0 + (row % 2) * step / 2; x < x1; x += step) { G.x.strokeRect(x + (r() - 0.5) * 0.05, z, step * 0.92, step * 0.56); }
}
