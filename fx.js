// fx.js: spell effects for Game City's wizard mode, learned in the practice lab (2026-12-04). Our own code.
//   Particles: GPU billboards. Each particle's path is worked out in the shader from where and when it was born
//   (p = p0 + v0*(1-e^-kt)/k + g*t^2/2), so the CPU only writes a particle once, into a ring buffer.
//   Two systems: 'glow' adds light (fire, sparks, magic), 'smoke' blends normally (smoke, dust, mist).
//   Plus: lightning bolts (jagged ribbons), rune circles (painted on a canvas), shockwave rings, flashes, decals,
//   a fireball core, ice shards, a black orb with a rim, a blade arc for cuts, camera shake.
import * as THREE from 'three';
import { install, TIME, shades } from './energy.js';

const VERT = `
attribute vec3 aP0; attribute vec3 aV0; attribute vec4 aTime; attribute vec4 aCol0; attribute vec4 aCol1; attribute vec2 aSize;
uniform float uTime; uniform vec3 uGravity; uniform vec3 uCamRight; uniform vec3 uCamUp;
varying vec4 vCol; varying vec2 vUv; varying float vSeed;
void main(){
  float t0 = aTime.x, life = aTime.y, drag = aTime.z, spin = aTime.w;
  float age = uTime - t0;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float k = max(drag, 0.0001);
  vec3 p = aP0 + aV0 * (1.0 - exp(-k * age)) / k + 0.5 * uGravity * age * age;
  float f = age / life;
  vCol = mix(aCol0, aCol1, f);
  vCol.a *= smoothstep(0.0, 0.15, f) * (1.0 - smoothstep(0.7, 1.0, f));      // fade in while they spread, so a burst is never one white point
  float s = mix(aSize.x, aSize.y, f);
  float a = spin * age + aP0.x * 7.0;
  vec2 c = position.xy; c = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));
  vec3 w = p + (uCamRight * c.x + uCamUp * c.y) * s;
  vUv = position.xy + 0.5; vSeed = fract(aP0.y * 13.1 + aP0.z * 7.7);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FRAG = `
varying vec4 vCol; varying vec2 vUv; varying float vSeed;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec2 q = vUv - 0.5; float r = length(q) * 2.0;
  float puff = 0.55 + 0.45 * noise(vUv * 4.0 + vSeed * 20.0);           // a ragged edge, so puffs are not plain discs
  float a = smoothstep(1.0, 0.25, r / puff);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol.rgb, vCol.a * a);
}`;

// flakes: what flies off a blow or trails behind a thing, drawn like the rest of the game (these were soft round lamps of light). A flat
// lozenge that points along its flight, with a lighter heart: long while it is fast, a small diamond when it has slowed
const FLAKEV = VERT.replace('float a = spin * age + aP0.x * 7.0;', 'vec2 dv = vec2(dot(aV0, uCamRight), dot(aV0, uCamUp)); float sp = length(dv), el = clamp(sp * 0.13, 0.0, 1.0) * exp(-k * age * 0.5); vec2 u = sp > 0.01 ? dv / sp : vec2(1.0, 0.0);')
  .replace('vec2 c = position.xy; c = vec2(c.x * cos(a) - c.y * sin(a), c.x * sin(a) + c.y * cos(a));', 'vec2 c = position.xy * vec2(1.05 + 1.7 * el, 0.52 - 0.24 * el); c = u * c.x + vec2(-u.y, u.x) * c.y;');
const FLAKE = `
varying vec4 vCol; varying vec2 vUv; varying float vSeed;
void main(){
  vec2 q = abs(vUv - 0.5) * 2.0; float r = pow(q.x, 1.25) + pow(q.y, 1.25);
  if (r > 1.0 || vCol.a < 0.03) discard;
  gl_FragColor = vec4(mix(vCol.rgb, vec3(0.9), 0.6 * step(r, 0.26)), min(1.0, vCol.a * 3.0));
}`;
export class Particles {
  constructor(scene, { max = 20000, additive = true, gravity = [0, 0, 0], drawn = false } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = (n) => new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage);
    this.attr = { aP0: A(3), aV0: A(3), aTime: A(4), aCol0: A(4), aCol1: A(4), aSize: A(2) };
    for (const [k, a] of Object.entries(this.attr)) g.setAttribute(k, a);
    for (let i = 0; i < max; i++) this.attr.aTime.array[i * 4] = -1e9;       // all dead at the start
    g.instanceCount = max;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: drawn ? FLAKEV : VERT, fragmentShader: drawn ? FLAKE : FRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uGravity: { value: new THREE.Vector3(...gravity) }, uCamRight: { value: new THREE.Vector3() }, uCamUp: { value: new THREE.Vector3() } },
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 3 : 2;
    scene.add(this.mesh);
    this.max = max; this.next = 0; this.time = 0; this.dirty = false;
  }
  // one particle: p position, v velocity, life seconds, size [start, end] metres, colours [r,g,b,a] start and end
  emit(p, v, life, size, c0, c1, drag = 0, spin = 0) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    const A = this.attr;
    A.aP0.array.set([p.x, p.y, p.z], i * 3); A.aV0.array.set([v.x, v.y, v.z], i * 3);
    A.aTime.array.set([this.time, life, drag, spin], i * 4);
    A.aCol0.array.set(c0, i * 4); A.aCol1.array.set(c1, i * 4); A.aSize.array.set(size, i * 2);
    this.dirty = true;
  }
  reset() { const a = this.attr.aTime; for (let i = 0; i < this.max; i++) a.array[i * 4] = -1e9; a.needsUpdate = true; }      // every particle gone at once
  update(dt, camera) {
    this.time += dt;
    this.mat.uniforms.uTime.value = this.time;
    const e = camera.matrixWorld.elements;
    this.mat.uniforms.uCamRight.value.set(e[0], e[1], e[2]);
    this.mat.uniforms.uCamUp.value.set(e[4], e[5], e[6]);
    if (this.dirty) { for (const a of Object.values(this.attr)) a.needsUpdate = true; this.dirty = false; }
  }
}

const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const sphere = (r) => { const v = new THREE.Vector3(rnd(), rnd(), rnd()); while (v.lengthSq() > 1 || v.lengthSq() < 0.01) v.set(rnd(), rnd(), rnd()); return v.normalize().multiplyScalar(r); };

// ───────── a rune circle painted on a canvas: rings, trigrams, ticks, glyph strokes (original design) ─────────
export function runeTexture(seed = 1, color = '#9fe8ff') {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'); x.translate(S / 2, S / 2);
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = color; x.fillStyle = color; x.lineCap = 'round'; x.shadowColor = color; x.shadowBlur = 10;
  const ring = (R, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke(); };
  ring(246, 5); ring(228, 2); ring(150, 3); ring(132, 1.5); ring(60, 3);
  for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2, L = k % 6 ? 8 : 16; x.lineWidth = 2; x.beginPath(); x.moveTo(Math.cos(a) * 228, Math.sin(a) * 228); x.lineTo(Math.cos(a) * (228 - L), Math.sin(a) * (228 - L)); x.stroke(); }
  for (let k = 0; k < 8; k++) {                                   // eight trigrams of three bars, broken or whole
    x.save(); x.rotate(k / 8 * Math.PI * 2);
    for (let b = 0; b < 3; b++) {
      const yy = -205 + b * 14; x.lineWidth = 6;
      if (r() < 0.5) { x.beginPath(); x.moveTo(-22, yy); x.lineTo(22, yy); x.stroke(); }
      else { x.beginPath(); x.moveTo(-22, yy); x.lineTo(-5, yy); x.moveTo(5, yy); x.lineTo(22, yy); x.stroke(); }
    }
    x.restore();
  }
  for (let k = 0; k < 16; k++) {                                  // glyph strokes between the middle rings
    x.save(); x.rotate((k + 0.5) / 16 * Math.PI * 2); x.translate(0, -180); x.lineWidth = 3;
    x.beginPath(); x.moveTo(-8, -12); x.lineTo(8, -12); x.moveTo(0, -12); x.lineTo(0, 12);
    if (r() < 0.6) { x.moveTo(-8, 4); x.lineTo(8, 10); } else { x.arc(0, 4, 7, 0, Math.PI); }
    x.stroke(); x.restore();
  }
  x.lineWidth = 3; x.beginPath();                                  // a star and a hexagon in the middle
  for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2; x.lineTo(Math.cos(a) * 132, Math.sin(a) * 132); } x.stroke();
  x.beginPath(); for (let k = 0; k <= 5; k++) { const a = (k * 2) / 5 * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(a) * 130, Math.sin(a) * 130); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Effect materials are not disposed when an effect ends: disposing the last user of a shader deletes the compiled program,
// and the next effect of that kind compiles it again (a draw stall of 150 to 900 ms on Windows). Geometry is still freed.
let RAYQ = null;
export class FX {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera;
    this.glow = new Particles(scene, { max: 12000, additive: true, gravity: [0, 0, 0] });
    this.flakes = new Particles(scene, { max: 9000, additive: false, gravity: [0, -3, 0], drawn: true });
    this.sparks = new Particles(scene, { max: 8000, additive: true, gravity: [0, -9.8, 0] });
    this.smoke = new Particles(scene, { max: 12000, additive: false, gravity: [0, 0.6, 0] });
    this.live = [];                                    // timed things: { t, life, update(f, dt), done() }
    this.shake = 0;
    this.flash(new THREE.Vector3(0, -50, 0), 0x000000, 0, 0.001);      // makes the six lent lights now, so the first flash of a fight compiles nothing
    this.runeTex = [runeTexture(3, '#9fe8ff'), runeTexture(11, '#ffb85a'), runeTexture(29, '#ff5a5a'), runeTexture(41, '#b98cff')];
  }
  add(life, update, done) { const o = { t: 0, life, update, done }; this.live.push(o); return o; }
  update(dt) {
    this.clock = (this.clock || 0) + dt; TIME.value += dt;
    LASTEYE = this.camera.position;
    for (const m of RIBBONS) { let r = m; while (r.parent) r = r.parent; if (r.isScene) { m.userData.seen = true; m.userData.fit(this.camera.position); } else if (m.userData.seen || m.userData.age > 3) RIBBONS.delete(m); else m.userData.age = (m.userData.age || 0) + 1; }      // strips fitted before the frame is drawn; one whose group has left the scene is dropped (a strip inside a removed group still has a parent)
    for (const p of [this.glow, this.sparks, this.smoke, this.flakes]) p.update(dt, this.camera);
    for (const o of [...this.live]) {
      o.t += dt;
      const f = Math.min(1, o.t / o.life);
      o.update && o.update(f, dt, o);
      if (o.t >= o.life) { o.done && o.done(); this.live.splice(this.live.indexOf(o), 1); }
    }
    this.shake *= Math.pow(0.02, dt);
  }
  applyShake(camera) {                                   // call after placing the camera each frame
    if (this.shake < 0.002) return;
    camera.position.x += rnd(this.shake); camera.position.y += rnd(this.shake); camera.position.z += rnd(this.shake);
  }

  // ── pieces every spell is made of ──
  // a flash of light. Six lights live in the scene for good and are lent out: adding and removing lights changes the
  // light count, and every lit material then compiles its shader again (a stall of up to a second at an ultimate)
  flash(at, color = 0xffaa55, power = 500, life = 0.4, reach = 60) {
    { const q = new THREE.Color(color), l = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; power *= Math.max(0.3, 1 - l * 0.8); const top = reach > 60 ? 90 : 26; power = top * (1 - Math.exp(-power / (top * 2.2))); }      // a pale colour lights the floor far more than a deep one: Nyra, Lux and Kael turned it white
    if (!this.lights) { this.lights = Array.from({ length: 6 }, () => { const L = new THREE.PointLight(0xffffff, 0, 60, 1.6); L.userData.until = 0; this.scene.add(L); return L; }); this.clock = 0; }
    const L = this.lights.reduce((a, b) => (a.userData.until <= b.userData.until ? a : b)), mine = {};
    L.userData.owner = mine; L.userData.until = this.clock + life; L.color.set(color); L.distance = reach; L.position.copy(at); L.intensity = power;
    this.add(life, (f) => { if (L.userData.owner === mine) L.intensity = power * (1 - f) ** 2; }, () => { if (L.userData.owner === mine) L.intensity = 0; });
  }
  rune(at, radius, texIndex = 0, life = 1.5, normal = new THREE.Vector3(0, 1, 0), spin = 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.runeTex[texIndex], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.copy(at); m.lookAt(at.clone().add(normal)); m.renderOrder = 4;
    this.scene.add(m);
    const o = this.add(life, (f, dt) => {
      const open = Math.min(1, f * 5), close = f > 0.85 ? (1 - f) / 0.15 : 1;
      m.scale.setScalar(radius * 2 * (0.6 + 0.4 * (1 - (1 - open) ** 3)));
      m.material.opacity = open * close;
      m.rotateZ(dt * spin);
      m.material.color.setScalar((this.runeGain ?? 1) * (1.5 + 0.5 * Math.sin(f * 40)));
    }, () => { this.scene.remove(m); m.geometry.dispose(); });
    o.mesh = m;
    return o;
  }
  ring(at, r0, r1, life = 0.6, color = 0xffe0b0, normal = new THREE.Vector3(0, 1, 0), width = 0.08) {    // a shockwave: thin and faint reads as air, thick reads as a plate
    const m = new THREE.Mesh(new THREE.RingGeometry(1 - width, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.copy(at); m.lookAt(at.clone().add(normal)); this.scene.add(m);
    this.add(life, (f) => { const e = 1 - (1 - f) ** 3; m.scale.setScalar(r0 + (r1 - r0) * e); m.material.opacity = (1 - f) ** 1.5 * (this.ringGain ?? 0.7); }, () => this.scene.remove(m));
  }
  // the lines a drawn page puts round a blow: wedges from the rim that point at it, its middle left clear, for a few frames
  rays(at, r = 3.2, life = 0.13, light = 0xffffff, dark = 0x14121a) {
    const m = new THREE.Mesh(RAYQ ||= new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uR: { value: r }, uT: { value: 0 }, uS: { value: Math.random() * 90 }, uL: { value: new THREE.Color(light) }, uD: { value: new THREE.Color(dark) } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'uniform float uR; varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * uR, 0.0, 0.0)); }',
      fragmentShader: 'uniform float uT; uniform float uS; uniform vec3 uL; uniform vec3 uD; varying vec2 vP; float h(float n) { return fract(sin(n * 78.233 + uS) * 43758.5453); }\nvoid main() { float d = length(vP); if (d > 1.0) discard; float s = (atan(vP.y, vP.x) / 6.28318 + 0.5) * 58.0, i = floor(s), k = h(i); if (k < 0.42) discard; float a = 0.5 + 0.3 * h(i + 7.0) + 0.22 * uT, w = (d - a) / (1.0 - a); if (w < 0.0 || abs(fract(s) - 0.5) > 0.42 * w * (1.0 - smoothstep(0.9, 1.0, d))) discard; gl_FragColor = vec4(mix(uD, uL, step(0.7, k)), 0.9 * (1.0 - uT)); }' }));
    m.position.copy(at); m.frustumCulled = false; m.renderOrder = 9; this.scene.add(m); this.add(life, (f) => { m.material.uniforms.uT.value = f; }, () => this.scene.remove(m));
  }
  decal(at, radius, color = 0x1a1410, life = 20, alpha = 0.85) {                    // a scorch or frost mark on the ground
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; x.beginPath(); x.arc(64 + rnd(50), 64 + rnd(50), Math.random() * 8, 0, 7); x.fill(); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ color, alphaMap: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.rotation.x = -Math.PI / 2; m.position.copy(at).y += 0.02; this.scene.add(m);
    this.add(life, (f) => { m.material.opacity = f < 0.8 ? alpha : alpha * (1 - f) / 0.2; }, () => this.scene.remove(m));
  }
  // lightning from a to b. Readable at a distance: a core in the bolt's own colour (a white core blooms into a smear),
  // a dark edge under it so it shows against a pale sky or floor, a soft glow, and a flicker that never drops below 60%
  bolt(a, b, color = 0xbfe6ff, life = 0.35, width = 0.35, branches = 3) {
    const pts = zig(a, b), group = new THREE.Group(), core = shades(color).core;
    const parts = [];
    const mk = (P, w, kind) => { const m = ribbon(P, w, color); if (kind === 'dark') { m.material.blending = THREE.NormalBlending; m.material.color.set(0x0a0812); m.renderOrder = 2; } else if (kind === 'core') { m.material.blending = THREE.NormalBlending; m.material.color.copy(core); m.renderOrder = 4; } else { if (kind === 'body') m.material.blending = THREE.NormalBlending; m.material.color.copy(kind === 'body' ? shades(color).light : new THREE.Color(color)); m.renderOrder = 3; } group.add(m); parts.push([m, kind === 'dark' ? 0.7 : kind === 'body' ? 0.95 : kind === 'core' ? 0.95 : 0.2]); };
    mk(pts, width * 1.8, 'dark'); mk(pts, width * 2.4, 'glow'); mk(pts, width * 1.15, 'body'); mk(pts, width * 0.5, 'core');
    for (let k = 0; k < branches; k++) {
      const i = 2 + Math.floor(Math.random() * (pts.length - 4));
      const s = pts[i], dir = b.clone().sub(a).normalize().add(sphere(0.8)).normalize(), P = zig(s, s.clone().addScaledVector(dir, a.distanceTo(b) * 0.2));
      mk(P, width * 0.9, 'dark'); mk(P, width * 0.5, 'core');
    }
    this.scene.add(group);
    this.add(life, (f) => { const on = f < 0.15 || (f > 0.3 && f < 0.45) || (f > 0.6 && f < 0.7) ? 1 : 0.6, k = on * Math.sqrt(1 - f); for (const [m, o] of parts) m.material.opacity = o * k; },
      () => { this.scene.remove(group); group.traverse((o) => o.geometry && o.geometry.dispose()); });
  }
  explosion(at, size = 1) {
    this.flash(at.clone().setY(at.y + 2.5), 0xffb060, 220 * size, 0.45, 40 * size);            // physical units: hundreds, not thousands
    this.ring(at.clone().setY(at.y + 0.2), 0.5, 14 * size, 0.7, 0xffd8a0);
    this.puffball(at.clone().setY(at.y + 0.6 * size), 2.6 * size, ['#ff8a28', '#ffe0a0', '#c02808'], 0.65, 3, 7, { kind: 'blob', fire: true });
    for (let i = 0; i < 40 * size; i++) {                              // the fireball: hot, fast, slowing hard
      const v = sphere(8 + Math.random() * 14).multiplyScalar(size); v.y = Math.abs(v.y) * 0.8 + 2;
      this.flakes.emit(at, v, 0.5 + Math.random() * 0.6, [0.34 * Math.sqrt(size) + 0.08, 0.04], i % 3 ? [1.0, 0.42, 0.06, 1] : [1.0, 0.8, 0.35, 1], [0.7, 0.08, 0.01, 1], 2.4);
    }
    for (let i = 0; i < 180 * size; i++) {                              // sparks thrown out under gravity
      const v = sphere(10 + Math.random() * 18).multiplyScalar(size); v.y = Math.abs(v.y) + 4;
      this.sparks.emit(at, v, 1.0 + Math.random() * 1.2, [0.18, 0.05], [1.0, 0.85, 0.5, 1], [1.0, 0.4, 0.1, 0], 0.4);
    }
    for (let i = 0; i < 70 * size; i++) {                               // smoke after, slow and dark
      const v = sphere(3 + Math.random() * 5).multiplyScalar(size); v.y = Math.abs(v.y) + 1.5;
      const g = 0.18 + Math.random() * 0.12;
      this.smoke.emit(at.clone().add(sphere(1.5 * size)), v, 3 + Math.random() * 3, [3 * size, 9 * size], [g, g, g, 0.75], [g * 1.4, g * 1.4, g * 1.4, 0], 1.2, rnd(0.5));
    }
    this.decal(at, 5 * size);
    this.shake = Math.max(this.shake, 0.6 * size);
  }
  fireball(at) {                                                         // a ball you hold: returns an object to move and grow
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; void main(){ float f = dot(vN, vV); float core = pow(max(f,0.0), 3.0); vec3 c = mix(vec3(0.7,0.15,0.02), vec3(1.1,0.55,0.15), core); gl_FragColor = vec4(c * (0.75 + 0.25 * sin(uT * 20.0 + f * 9.0)), 0.3 + 0.45 * core); }',
    }));
    core.position.copy(at); this.scene.add(core);
    const light = new THREE.PointLight(0xff8a30, 60, 30, 1.6); core.add(light);
    const fb = { core, size: 0.3, alive: true };
    this.add(1e9, (f, dt, o) => {
      if (!fb.alive) { o.t = o.life; return; }
      core.material.uniforms.uT.value += dt;
      core.scale.setScalar(fb.size);
      light.intensity = 40 + fb.size * 80;
      for (let i = 0; i < 6; i++) this.glow.emit(core.position.clone().add(sphere(fb.size * 0.7)), sphere(1.5).add(new THREE.Vector3(0, 2.5, 0)), 0.45, [fb.size * 1.1, 0.1], [1, 0.4, 0.08, 0.2], [0.8, 0.1, 0.02, 0], 1.5, rnd(3));
    }, () => { this.scene.remove(core); });
    return fb;
  }
  lightning(at, from = null) {
    const top = from || at.clone().add(new THREE.Vector3(rnd(6), 60, rnd(6)));
    this.bolt(top, at, 0xcfeaff, 0.45, 0.4, 4);
    this.flash(at.clone().setY(at.y + 4), 0xbfe0ff, 300, 0.3, 50);
    this.ring(at.clone().setY(at.y + 0.15), 0.3, 6, 0.4, 0xbfe6ff);
    for (let i = 0; i < 120; i++) { const v = sphere(6 + Math.random() * 8); v.y = Math.abs(v.y) + 2; this.sparks.emit(at, v, 0.6 + Math.random() * 0.6, [0.12, 0.03], [0.8, 0.95, 1, 1], [0.4, 0.6, 1, 0], 0.5); }
    this.decal(at, 2.2, 0x101418);
    this.shake = Math.max(this.shake, 0.35);
  }
  frost(at, dir) {                                                       // a fan of ice shards out of the ground, mist rolling off
    const shards = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.1, metalness: 0.0, transparent: true, opacity: 0.85, emissive: 0x2a6a90, emissiveIntensity: 0.6 });
    const d = dir.clone().setY(0).normalize(), side = new THREE.Vector3(-d.z, 0, d.x);
    for (let i = 0; i < 26; i++) {
      const s = 1 + Math.random() * 10, w = (Math.random() - 0.5) * s * 0.7;
      const h = (2.6 - s * 0.12) * (0.6 + Math.random() * 0.8);
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.45 + Math.random() * 0.5, h * 1.7, 5), mat);
      m.position.copy(at).addScaledVector(d, s).addScaledVector(side, w);
      m.rotation.set(rnd(0.5), Math.random() * 6, rnd(0.5)); m.userData.h = h; m.scale.y = 0.01;
      m.userData.delay = s * 0.04;
      shards.add(m);
    }
    this.scene.add(shards);
    this.add(4, (f, dt, o) => {
      for (const m of shards.children) { const k = Math.min(1, Math.max(0, (o.t - m.userData.delay) / 0.15)); m.scale.y = Math.max(0.01, k); m.position.y = at.y + m.userData.h * 0.85 * k - 0.3; }
      if (f > 0.75) mat.opacity = 0.85 * (1 - f) / 0.25;
      if (o.t < 0.6) for (let i = 0; i < 6; i++) this.smoke.emit(at.clone().addScaledVector(d, Math.random() * 10).add(new THREE.Vector3(rnd(2), 0.3, rnd(2))), new THREE.Vector3(rnd(1), 0.4, rnd(1)), 2.5, [1.5, 4], [0.8, 0.9, 1, 0.12], [0.9, 0.95, 1, 0], 0.8);
    }, () => this.scene.remove(shards));
    this.decal(at.clone().addScaledVector(d, 5), 6, 0xcfe6f4, 8, 0.4);
  }
  bladeArc(center, normal, radius = 30, life = 0.35) {                     // the visible stroke of a cut: a thin bright crescent sweeping the plane
    const geo = new THREE.RingGeometry(radius * 0.96, radius, 96, 1, 0, Math.PI);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.copy(center); m.lookAt(center.clone().add(normal)); this.scene.add(m);
    this.add(life, (f) => { m.rotateZ(0.25); m.material.opacity = (1 - f) * 2.5; m.material.color.setRGB(2.2, 2.4, 2.6); }, () => this.scene.remove(m));
  }
  cutLine(a, b, life = 0.45, color = 0xbfe6ff) {                                           // the stroke of a cut: a hot thin line across the world, sparks along it
    const P = []; for (let i = 0; i <= 24; i++) P.push(a.clone().lerp(b, i / 24));
    const core = ribbon(P, 0.12, 0xffffff), halo = ribbon(P, 0.9, color), dark = ribbon(P, 0.55, 0x000000), hc = new THREE.Color(color); dark.material.blending = THREE.NormalBlending; dark.renderOrder = 2; core.renderOrder = halo.renderOrder = 4;
    halo.material.opacity = 0.35;
    this.scene.add(dark, core, halo);
    for (let i = 0; i < 200; i++) { const p = a.clone().lerp(b, Math.random()); this.sparks.emit(p, sphere(2.5).add(new THREE.Vector3(0, 1.5, 0)), 0.5 + Math.random() * 0.5, [0.1, 0.02], [1, 1, 1, 1], [hc.r, hc.g, hc.b, 0], 1); }
    this.add(life, (f) => { core.material.opacity = 1 - f; halo.material.opacity = 0.35 * (1 - f); dark.material.opacity = 0.6 * (1 - f); }, () => { this.scene.remove(core, halo, dark); });
    this.shake = Math.max(this.shake, 0.15);
  }
  voidOrb(at, life = 4) {                                                // a black orb with a bright rim and a disc of dust falling in
    const orb = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 24), new THREE.ShaderMaterial({
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float r = 1.0 - max(dot(vN, vV), 0.0); vec3 c = vec3(0.7,0.4,1.6) * pow(r, 4.0) * 3.0; gl_FragColor = vec4(c, 1.0); }',
    }));
    orb.position.copy(at); this.scene.add(orb);
    this.rune(at.clone().setY(at.y - 2.5), 9, 3, life, new THREE.Vector3(0, 1, 0), -0.8);
    this.add(life, (f, dt) => {
      orb.scale.setScalar(Math.min(1, f * 6) * (1 + 0.05 * Math.sin(f * 60)));
      for (let i = 0; i < 25; i++) {                                     // dust spiralling in: born on a ring, sent round and inward
        const a = Math.random() * Math.PI * 2, R = 8 + Math.random() * 8;
        const p = at.clone().add(new THREE.Vector3(Math.cos(a) * R, rnd(1), Math.sin(a) * R));
        const v = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(R * 1.2).addScaledVector(at.clone().sub(p).normalize(), R * 1.6);
        this.glow.emit(p, v, 0.9, [0.35, 0.05], [0.7, 0.5, 1, 0.9], [1, 0.8, 1, 0], 1.5);
      }
    }, () => { this.scene.remove(orb); this.explosion(at, 0.6); });
  }
}

// a drawn bolt: long straight strokes with hard corners. Midpoint displacement (jag) halves its kinks at every step, so a thick bolt came out as a noodle
function zig(a, b) {
  const L = a.distanceTo(b), n = Math.max(5, Math.min(16, Math.round(L / 0.95))), d = b.clone().sub(a).normalize(), u = sphere(1).cross(d).normalize(), w = d.clone().cross(u), out = [a.clone()]; let s = 1;
  for (let i = 1; i < n; i++) { const k = (i + (Math.random() - 0.5) * 0.7) / n, amp = Math.min(1.9, L / n * 0.6) * (0.55 + 0.75 * Math.random()); s = Math.random() < 0.8 ? -s : s; out.push(a.clone().lerp(b, k).addScaledVector(u, s * amp).addScaledVector(w, (i % 4 < 2 ? 1 : -1) * amp * 0.8)); }
  out.push(b.clone()); out.taper = out.map((_, i) => i === 0 ? 0.5 : i === n ? 0.12 : (0.45 + 0.75 * Math.random()) * (1.15 - 0.45 * i / n)); return out;
}
function jag(a, b, depth, amp) {                                         // midpoint displacement: a crooked line
  let pts = [a.clone(), b.clone()];
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const m = pts[i].clone().lerp(pts[i + 1], 0.5).add(sphere(amp * Math.pow(0.55, d)));
      next.push(m, pts[i + 1]);
    }
    pts = next;
  }
  return pts;
}
// A flat strip through points, turned to face the camera. Its shape is fitted in FX.update, every step, before anything is
// drawn: fitted only in onBeforeRender (as it was), three uploads the new shape a frame late, so a strip is invisible on its
// first frame, and a still drawn one frame after a skill showed no lightning, no cut line and no rope at all
const RIBBONS = new Set();
export function ribbon(P, w, color) {
  const n = P.length, pos = new Float32Array(n * 6), idx = [];
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.material.color.multiplyScalar(1.6);
  m.frustumCulled = false;
  const t = new THREE.Vector3(), sd = new THREE.Vector3(), e = new THREE.Vector3();
  m.userData.fit = (eye) => {
    for (let i = 0; i < n; i++) {
      t.copy(P[Math.min(i + 1, n - 1)]).sub(P[Math.max(i - 1, 0)]).normalize();
      sd.copy(t).cross(e.copy(eye).sub(P[i]).normalize()).normalize().multiplyScalar(w / 2 * (P.taper ? P.taper[i] : 1));
      pos.set([P[i].x + sd.x, P[i].y + sd.y, P[i].z + sd.z, P[i].x - sd.x, P[i].y - sd.y, P[i].z - sd.z], i * 6);
    }
    g.attributes.position.needsUpdate = true;
  };
  m.onBeforeRender = (r, s, cam) => m.userData.fit(cam.position);
  if (LASTEYE) m.userData.fit(LASTEYE);
  RIBBONS.add(m);
  return m;
}
let LASTEYE = null;

// ───────── additions for Shattered Worlds 3D: effects in a hero's own three colours ─────────
export const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const runeCache = new Map();
// lessons from the tutorial digest (docs/sw3d_vfx_lessons.md): a dark copy under every bright shape so it reads on a bright
// stage, and stretched triangles on every hit
const under = (m, k = 1.08, o = 0.38) => { const d = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0x0a0810, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); d.scale.setScalar(k); d.position.z = -0.02; d.renderOrder = 1; m.renderOrder = 3; m.add(d); return d; };
const crackTex = [];
// one shader for arcs that should look cut out of energy: the angle round the arc scrolls a noise, the outer edge is hot,
// both ends taper, and uAge (0 to 1) raises a threshold that eats the shape away from its tail
function erodeMat(color, inner, outer, mid, half) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: shades(color).light }, uDeep: { value: shades(color).deep }, uCore: { value: shades(color).core }, uAge: { value: 0 }, uIn: { value: inner }, uOut: { value: outer }, uMid: { value: mid }, uHalf: { value: half }, uSeed: { value: Math.random() * 40 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uColor, uDeep, uCore; uniform float uAge, uIn, uOut, uMid, uHalf, uSeed;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float ang = atan(vP.y, vP.x), r = clamp((length(vP) - uIn) / (uOut - uIn), 0.0, 1.0), d = abs(ang - uMid) / uHalf;
        float n = noise(vec2(ang * 5.0 - uAge * 7.0 + uSeed, r * 2.5)) * 0.65 + noise(vec2(ang * 13.0 + uSeed, r * 6.0 - uAge * 3.0)) * 0.35;
        float shape = smoothstep(0.0, 0.5, r) * smoothstep(1.0, 0.94, r) * smoothstep(1.0, 0.45, d);
        float cut = smoothstep(uAge * 1.25 - 0.15, uAge * 1.25 + 0.12, n * 0.7 + r * 0.45);
        float a = shape * cut * (1.0 - uAge * uAge);
        if (a < 0.01) discard;
        float h = r * 0.8 + (n - 0.5) * 0.5; vec3 c = mix(mix(uDeep, uColor, smoothstep(0.36, 0.42, h)), uCore, smoothstep(0.74, 0.80, h));      // drawn in steps, covering what is behind it: added light washed the blow out
        gl_FragColor = vec4(c, smoothstep(0.06, 0.3, a) * 0.95);
      }`,
  });
}
const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0.35, 0, 0.5, 0.35, 0, 0, 1.6, 0], 3));
const glowMat = (color, opacity = 1, mul = 1.25) => { const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); m.color.multiplyScalar(mul); return m; };
Object.assign(FX.prototype, {
  // a puff of light in the hero's colours: c = [light, core, deep] hex strings
  burst(at, c, n = 30, speed = 8, size = [0.6, 0.05], life = 0.5, up = 1.5) {
    const tones = [rgb(c[0]), rgb(c[1] || c[0]), rgb(c[2] || c[0])], s = 0.07 + 0.11 * size[0];
    for (let i = 0; i < n; i++) { const v = sphere(speed * (0.4 + Math.random() * 0.6)), q = tones[i % 4 === 3 ? 0 : i % 4]; v.y = v.y * 0.6 + up; this.flakes.emit(at.clone().addScaledVector(v, 0.05), v, life * (0.6 + Math.random() * 0.7), [s * (0.6 + Math.random() * 0.8), 0.03], [...q, 1], [...q, 1], 3); }
  },
  embers(at, c, n = 20, speed = 9) { const a = rgb(c[1]), b = rgb(c[0]); for (let i = 0; i < n; i++) { const v = sphere(speed * (0.5 + Math.random() * 0.5)); v.y = Math.abs(v.y) + 2; this.sparks.emit(at, v, 0.5 + Math.random() * 0.5, [0.12, 0.02], [...a, 1], [...b, 0], 0.6); } },
  trail(at, c, size = 0.5, life = 0.35) { const a = rgb(c[Math.random() < 0.5 ? 0 : 2] || c[0]); this.flakes.emit(at.clone().add(sphere(size * 0.4)), sphere(0.8), life * 1.3, [0.07 + size * 0.11, 0.02], [...a, 1], [...a, 1], 1); },
  dust(at, n = 10, size = 1.2) { for (let i = 0; i < n; i++) { const v = sphere(2.5); v.y = Math.abs(v.y) * 0.5 + 0.3; const g = 0.55 + Math.random() * 0.15; this.smoke.emit(at.clone().add(sphere(0.4)), v, 0.9 + Math.random() * 0.6, [size * 0.5, size * 1.8], [g, g * 0.95, g * 0.85, 0.35], [g, g, g, 0], 1.5, rnd(0.6)); } },
  // close: a blow of the hand or the weapon in it. The star stands on the place it touches, just behind it, and no ring goes round
  hitSpark(at, c, heavy, close) {
    this.burst(at, c, heavy ? 10 : 6, heavy ? 9 : 6, [heavy && !close ? 0.5 : 0.32, 0.05], 0.24, 0.5, 0.28);
    this.embers(at, c, heavy ? 16 : 6, heavy ? 10 : 7);
    if (heavy && !close) this.ring(at, 0.2, 1.7, 0.18, c[0], this.camera.position.clone().sub(at).normalize(), 0.12);
    this.shake = Math.max(this.shake, heavy ? 0.25 : 0.08);
    this.star(at, close ? (heavy ? 2.9 : 1.9) : heavy ? 3.6 : 2.0, c, heavy ? 0.22 : 0.14, heavy ? 15 : 9, close);
    const n = heavy ? (close ? 3 : 4) : 2, cam = this.camera.position.clone().sub(at).normalize(), a0 = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {                                    // the hit kit's triangles: thin, stretched, gone in a fifth of a second
      const m = new THREE.Mesh(TRI, glowMat(i % 2 || close ? c[0] : 0xffffff, 1, close ? 1 : 1.3)), L = (close ? (heavy ? 0.85 : 0.5) : heavy ? 1.5 : 0.85) * (0.7 + Math.random() * 0.6);
      m.position.copy(at).addScaledVector(cam, close ? -0.3 : -0.9); m.lookAt(at.clone().add(cam)); m.rotateZ(a0 + i / n * 6.283 + rnd(0.3)); this.scene.add(m);
      this.add(0.16 + Math.random() * 0.08, (f) => { m.scale.set((close ? 0.085 : 0.16) * (1 - f) + 0.02, L * (0.45 + f), 1); m.material.opacity = 1 - f * f; }, () => { this.scene.remove(m); });
    }
  },
  // the visible arc of a swing: a crescent in the swing's plane, drawn with the eroding shader (hot leading edge, a tail
  // that noise eats away as it ages) over a dark copy so it reads on a bright floor
  slash(at, yaw, radius, tilt, color, life = 0.2, arc = 2.6) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius * 0.5, radius, 36, 4, -arc / 2, arc), erodeMat(color, radius * 0.5, radius, 0, arc / 2));
    const holder = new THREE.Group(); holder.position.copy(at); holder.rotation.y = yaw; this.scene.add(holder);
    m.rotation.set(-Math.PI / 2, 0, Math.PI / 2);                    // flat, opening forward (+Z)
    const dk = under(m, 1.04, 0.3);
    const tip = new THREE.Group(); tip.rotation.z = tilt; tip.add(m); holder.add(tip);
    this.add(life, (f) => { m.material.uniforms.uAge.value = f; dk.material.opacity = 0.3 * (1 - f) ** 2; m.rotation.z = Math.PI / 2 - (f - 0.5) * 1.4; m.scale.setScalar(0.9 + f * 0.25); }, () => { this.scene.remove(holder); m.geometry.dispose(); });
  },
  orb(color, r = 0.35) {                                             // a glowing ball to move about: returns the mesh
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), glowMat(color, 0.55)));
    this.scene.add(g); return g;
  },
  column(at, h, r, color, life = 0.9, shape = 'cone', solid = 0x8a8478) {       // something bursting out of the ground
    const geo = shape === 'box' ? new THREE.BoxGeometry(r * 1.6, h, r * 1.6) : shape === 'cyl' ? new THREE.CylinderGeometry(r, r, h, 12, 1, true) : new THREE.ConeGeometry(r, h, 6);
    const m = new THREE.Mesh(geo, shape === 'cyl' ? glowMat(color, 0.18) : new THREE.MeshStandardMaterial({ color: solid, roughness: 0.6, emissive: color, emissiveIntensity: 0.45, flatShading: true }));
    m.position.copy(at); m.rotation.y = Math.random() * 3; m.castShadow = shape !== 'cyl'; this.scene.add(m);
    this.add(life, (f) => { const up = Math.min(1, f * 6), dn = f > 0.75 ? (1 - f) / 0.25 : 1; m.scale.y = Math.max(0.01, up * dn); m.position.y = at.y + h / 2 * up * dn - 0.05; if (m.material.transparent) m.material.opacity = 0.18 * dn; }, () => { this.scene.remove(m); geo.dispose(); });
    return m;
  },
  beamLine(a, b, color, width = 0.5, life = 0.5, coreColor = 0xffffff) {      // coreColor: a coloured core for a rainbow band (a white core turns every band white)
    const d = b.clone().sub(a), L = d.length();
    const mk = (w, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, L, 10, 1, true), glowMat(color, op)); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); this.scene.add(m); return m; };
    const core = mk(width * 0.16, 0.9), halo = mk(width * 0.8, 0.2), white = new THREE.Color(coreColor).getHex() === 0xffffff; core.material.color.set(coreColor).multiplyScalar(white ? 1.3 : 1); if (!white) { core.material.blending = THREE.NormalBlending; core.material.toneMapped = true; halo.material.opacity = 0.07; }      // a coloured core is drawn solid, not added: added light blooms to white      // a thick white core washed the whole frame out
    this.add(life, (f) => { const k = f < 0.15 ? f / 0.15 : 1 - (f - 0.15) / 0.85; core.scale.set(k, 1, k); halo.scale.set(0.6 + k * 0.6, 1, 0.6 + k * 0.6); halo.material.opacity = (white ? 0.2 : 0.07) * k; }, () => { this.scene.remove(core, halo); });
  },
  clear() { for (const o of this.live) { try { o.done && o.done(); } catch (e) { /* already gone */ } } this.live = []; this.shake = 0; for (const p of [this.glow, this.sparks, this.smoke, this.flakes]) p.reset(); },     // between rounds: take every effect off the stage
  runeIn(at, radius, color, life = 1.5, spin = 1, normal = new THREE.Vector3(0, 1, 0)) {      // a rune circle in any colour
    const key = String(color);
    if (!runeCache.has(key)) runeCache.set(key, runeTexture(7 + runeCache.size * 13, typeof color === 'string' ? color : '#' + new THREE.Color(color).getHexString()));
    const keep = this.runeTex[0]; this.runeTex[0] = runeCache.get(key);
    const o = this.rune(at, radius, 0, life, normal, spin); this.runeTex[0] = keep; return o;
  },
  crescent(color, width = 4, height = 1.6) {                         // a travelling wave: returns a group facing +Z; call group.userData.age(0..1) as it flies
    const R = width * 0.5, m = new THREE.Mesh(new THREE.RingGeometry(R * 0.78, R, 32, 4, Math.PI * 0.12, Math.PI * 0.76), erodeMat(color, R * 0.78, R, Math.PI / 2, Math.PI * 0.38));
    const dk = under(m, 1.04, 0.28); m.scale.y = height / R; const g = new THREE.Group(); m.position.y = -width * 0.2 * m.scale.y; g.add(m); this.scene.add(g);
    g.userData.age = (f) => { m.material.uniforms.uAge.value = f * 0.85; dk.material.opacity = 0.28 * (1 - f); };
    return g;
  },
  // a line that follows two moving ends: a chain, a whip, a stretched arm, a tracer, or (jagged) a bolt from the hand
  tether(color, width = 0.14, life = 0.5, jagged = 0) {
    const P = []; for (let i = 0; i <= 10; i++) P.push(new THREE.Vector3());
    const S = shades(color), layer = (w, c, k) => { const q = ribbon(P, w, c); q.material.blending = THREE.NormalBlending; q.material.toneMapped = true; q.material.color.copy(new THREE.Color(c)); q.renderOrder = k; q.visible = false; this.scene.add(q); return q; }, dk = layer(width * 1.5 + 0.035, 0x0b0a12, 2), m = layer(width, S.light, 3), hot = jagged ? layer(width * 0.42, S.core, 4) : null, all = hot ? [dk, m, hot] : [dk, m];
    const o = this.add(life, (f) => { const k = f > 0.7 ? (1 - f) / 0.3 : 1; for (const q of all) q.material.opacity = k; }, () => this.scene.remove(...all));
    o.set = (a, b) => { for (const q of all) q.visible = true; for (let i = 0; i <= 10; i++) { P[i].copy(a).lerp(b, i / 10); if (jagged && i > 0 && i < 10) P[i].add(sphere(jagged)); } };
    return o;
  },
  // cracks left in the floor where something heavy landed: they stay a while
  crack(at, radius = 3, life = 14) {
    if (!crackTex.length) for (let v = 0; v < 3; v++) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = '#0c0a08'; x.lineCap = 'round';
      for (let k = 0; k < 11; k++) { let a = k / 11 * 6.283 + rnd(0.25), px = 128, py = 128, w = 5; x.beginPath(); x.moveTo(px, py); for (let st = 0; st < 7; st++) { a += rnd(0.5); px += Math.cos(a) * 17; py += Math.sin(a) * 17; x.lineWidth = w; x.lineTo(px, py); x.stroke(); x.beginPath(); x.moveTo(px, py); w *= 0.78; if (st === 3 && k % 2) { const b = a + 0.9; x.lineWidth = w * 0.7; x.lineTo(px + Math.cos(b) * 26, py + Math.sin(b) * 26); x.stroke(); x.beginPath(); x.moveTo(px, py); } } }
      x.fillStyle = '#0c0a08'; x.beginPath(); x.arc(128, 128, 9, 0, 7); x.fill(); crackTex.push(new THREE.CanvasTexture(c));
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: crackTex[Math.random() * 3 | 0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28); m.position.copy(at).setY(0.03); this.scene.add(m);
    this.add(life, (f) => { m.material.opacity = f < 0.04 ? f / 0.04 : f > 0.8 ? (1 - f) / 0.2 : 1; }, () => { this.scene.remove(m); m.geometry.dispose(); });
  },
  // a plain mark on the floor (a ring and a fainter one inside): where a strike will land, the edge of a zone
  mark(at, radius, color, life = 1, normal = new THREE.Vector3(0, 1, 0)) {
    const g = new THREE.Group(), a = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 72), glowMat(color, 0.7, 1.0)), b = new THREE.Mesh(new THREE.RingGeometry(0.606, 0.615, 48), glowMat(color, 0.35, 1.0)), d = new THREE.Mesh(new THREE.CircleGeometry(1, 40), glowMat(color, 0.06, 1.0));
    g.add(a, b, d); g.position.copy(at); g.lookAt(at.clone().add(normal)); g.scale.setScalar(radius); this.scene.add(g);
    const o = this.add(life, (f) => { const k = Math.min(1, f * 8) * (f > 0.85 ? (1 - f) / 0.15 : 1); a.material.opacity = 0.8 * k; b.material.opacity = 0.35 * k * (0.7 + 0.3 * Math.sin(f * 50)); d.material.opacity = 0.06 * k; b.scale.setScalar(0.8 + 0.5 * ((f * 3) % 1)); }, () => { this.scene.remove(g); });
    o.mesh = g; return o;
  },
  line(a, b, color, width = 0.12, life = 0.3) {                      // a rope, a thread, a pull
    const P = []; for (let i = 0; i <= 12; i++) P.push(a.clone().lerp(b, i / 12));
    const m = ribbon(P, width, color); this.scene.add(m); this.add(life, (f) => { m.material.opacity = 1 - f; }, () => this.scene.remove(m)); return P;
  },
});
install(FX);
