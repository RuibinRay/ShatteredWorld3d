// trail.js: the stroke a blow leaves behind it. It follows what really swings: the edge of the weapon in the hand, or the
// fist or foot that strikes. (Until now a blow drew a ready-made arc in front of the chest, whatever the arm did.)
// The body moves in 60 poses a second and a swing takes three or four of them, so the path between two poses is filled
// in on a curve, and the whole stroke is then smoothed: each curve was right by itself, and where two met there was a corner.
// Drawn as a cel: a bright band at the outer edge, the hero's colour inside, cut off hard as it ages.
import * as THREE from 'three';
const MAX = 120, SUB = 8, LIFE = 0.17, SOFT = 10;
const VERT = `attribute float aAge; attribute float aSide; varying float vA; varying float vS; void main() { vA = aAge; vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform vec3 uCol; uniform vec3 uHi; uniform float uGain; uniform float uStreak; varying float vA; varying float vS;
void main() { float k = 1.0 - vA; float s = uStreak > 0.5 ? 1.0 - abs(2.0 * vS - 1.0) : vS; if (uStreak > 0.5 && s < 0.06 + 0.5 * vA) discard; float inner = 1.0 - k * (0.55 + 0.45 * uGain); if (uStreak < 0.5 && s < inner) discard;            // the stroke narrows to its outer edge as it ages
  if (uStreak > 0.5 && s > 0.2 && s < 0.4) discard;
  float band = uStreak > 0.5 ? step(0.7, s) : step(1.0 - 0.26 * k, s); vec3 c = mix(uCol, uHi, band); float a = mix(0.34, 0.88, band) * smoothstep(0.0, 0.25, k) * mix(0.45, 1.0, smoothstep(0.0, 0.3, vA)); gl_FragColor = vec4(c, a); #include <colorspace_fragment>
}`;
const _s = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Vector3();
export class SwingTrail {
  constructor(scene, col) {
    this.scene = scene; this.pts = []; this.t = 0; this.on = false;
    const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(MAX * 6); this.A = new Float32Array(MAX * 2); const S = new Float32Array(MAX * 2), I = [];
    for (let i = 0; i < MAX; i++) { S[i * 2] = 0; S[i * 2 + 1] = 1; if (i < MAX - 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAge', new THREE.BufferAttribute(this.A, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSide', new THREE.BufferAttribute(S, 1)); g.setIndex(I);
    const hi = new THREE.Color(col[1] || '#ffffff').lerp(new THREE.Color('#ffffff'), 0.35);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG.replace('; #include', ';\n#include'), uniforms: { uCol: { value: new THREE.Color(col[0]) }, uHi: { value: hi }, uGain: { value: 1 }, uStreak: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 3; scene.add(this.m);
  }
  // one pose of the swing: where the inner and the outer end of the striking part are, and the body it swings round.
  // Between two poses each end goes round that middle on an arc, as an arm does; straight lines gave the stroke corners.
  // With no inner end (a fist, a foot) it is a streak along the path, turned to the camera: a point at the old end, `half` wide
  // where the fist is, and nothing while the hand is still against the body (it was a band half a metre wide across the chest)
  push(a, b, mid, half = 0.13) {
    this.half = half;
    const p = { a: a && a.clone(), b: b.clone(), m: mid.clone(), t: this.t }, L = this.pts, n = L.length, q = L[n - 1]; this.m.material.uniforms.uStreak.value = a ? 0 : 1;
    if (q && this.t - q.t < 0.05) for (let k = 1; k < SUB; k++) { const f = k / SUB, m = q.m.clone().lerp(p.m, f), arc = (x, y) => { const u = x.clone().sub(q.m), v = y.clone().sub(p.m), lu = u.length(), lv = v.length(); u.divideScalar(lu || 1); v.divideScalar(lv || 1); const th = Math.acos(Math.max(-1, Math.min(1, u.dot(v)))), sn = Math.sin(th); if (sn < 0.05) return x.clone().lerp(y, f); return u.multiplyScalar(Math.sin((1 - f) * th) / sn).addScaledVector(v, Math.sin(f * th) / sn).multiplyScalar(lu + (lv - lu) * f).add(m); }; L.push({ a: p.a && q.a ? arc(q.a, p.a) : null, b: arc(q.b, p.b), m, t: q.t + (p.t - q.t) * f }); }
    L.push(p); this.m.visible = true;
  }
  update(dt, eye) {
    this.t += dt; if (!this.m.visible) return;
    while (this.pts.length && this.t - this.pts[0].t > LIFE) this.pts.shift(); while (this.pts.length > MAX) this.pts.shift();
    const n = this.pts.length; if (!n) { this.m.visible = false; return; } if (n < 2) { this.g.setDrawRange(0, 0); return; }      // one point alone waits for the next
    this.pts.forEach((p, i) => { let A = p.a, B = p.b; if (!A) { const u = this.pts[Math.max(0, i - 1)].b, v = this.pts[Math.min(n - 1, i + 1)].b; _s.copy(v).sub(u).cross(_e.copy(eye).sub(p.b)); if (_s.lengthSq() < 1e-8) _s.set(0, 1, 0); { const far = Math.hypot(p.b.x - p.m.x, p.b.z - p.m.z), near = this.half > 0.15 ? 1 : Math.min(1, Math.max(0, (far - 0.24) / 0.26)); _s.setLength(Math.max(1e-4, this.half * near * Math.min(1, i / (n - 1) * 1.5))); } A = _p.copy(p.b).sub(_s); B = _r.copy(p.b).add(_s); }
      // where the blade is, the stroke is a thread: it lay over the very place that was struck
      else { const u = i / (n - 1), q = Math.min(1, u / 0.55), z = Math.max(0, (u - 0.55) / 0.45); A = _p.copy(B).lerp(A, q * (2 - q) * (1 - 0.78 * z * z * (3 - 2 * z))); } this.P.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); this.A[i * 2] = this.A[i * 2 + 1] = (this.t - p.t) / LIFE; });
    const P = this.P; for (let k = 0; k < SOFT; k++) for (let c = 0; c < 6; c++) { let was = P[c]; for (let i = 1; i < n - 1; i++) { const o = i * 6 + c, here = P[o]; P[o] = 0.25 * was + 0.5 * here + 0.25 * P[o + 6]; was = here; } }      // its two ends stay where they are: on the weapon, and where it began
    this.g.setDrawRange(0, (n - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.aAge.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
// the striking part of a figure this frame: r is what strikeReach found for the blow ({ weapon, wi, bone })
// span: how much of a long blade counts, from its tip. Aiming looks at 60 cm of it, the stroke is drawn with 44
export function strikeLine(fig, r, span = 0.6) {
  const w = r && r.weapon ? fig.weapons[r.wi || 0] : null;
  if (w && w.userData.tip) { fig.root.updateMatrixWorld(true); _a.copy(w.userData.base).lerp(w.userData.tip, Math.max(0.18, 1 - span / Math.max(0.1, w.userData.base.distanceTo(w.userData.tip)))); _b.copy(w.userData.tip); { const L = _b.distanceTo(w.userData.base); if (L < 0.6) { _d.copy(_b).sub(w.userData.base).normalize(); _b.addScaledVector(_d, 0.14); _a.addScaledVector(_d, -0.12); } } w.localToWorld(_a); w.localToWorld(_b);      // claws, knives and fans are short: their stroke is drawn a little longer than they are; of a blade of two metres only the last 45 cm draw, or the stroke is a sheet that hides whoever it strikes
    return [_a, _b]; }
  const b = fig.b && r && fig.b[r.bone]; if (!b) return null;
  fig.root.updateMatrixWorld(true); b.getWorldPosition(_b); return [null, _b];
}

// two dark marks left on the floor by feet that slide: thrown back by a blow, braking out of a sprint, pushed on a guard
const SKID = 48, STAY = 2.6;
export class Scuff {
  constructor(scene) {
    this.t = 0; this.rows = [[], []]; const g = this.g = new THREE.BufferGeometry(), I = []; this.P = new Float32Array(SKID * 2 * 6); this.A = new Float32Array(SKID * 2 * 2).fill(1);
    for (let r = 0; r < 2; r++) for (let i = 0; i < SKID - 1; i++) { const a = (r * SKID + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aAge', new THREE.BufferAttribute(this.A, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: 'attribute float aAge; varying float vA; void main() { vA = aAge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float vA; void main() { if (vA >= 1.0) discard; gl_FragColor = vec4(0.11, 0.09, 0.08, 0.5 * (1.0 - vA * vA)); }', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 }));
    this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m);
  }
  // k: which foot; brk: a new mark begins here
  push(k, x, y, z, brk) { const L = this.rows[k], q = L[L.length - 1]; if (!brk && q && !q.end && Math.hypot(x - q.x, z - q.z) < 0.06) return; if (brk && q) q.end = true; L.push({ x, y, z, t: this.t, end: false }); if (L.length > SKID) L.shift(); this.m.visible = true; }
  stop() { for (const L of this.rows) if (L.length) L[L.length - 1].end = true; }
  update(dt) {
    this.t += dt; if (!this.m.visible) return; let live = 0;
    for (let r = 0; r < 2; r++) { const L = this.rows[r]; while (L.length && this.t - L[0].t > STAY) L.shift(); live += L.length;
      for (let i = 0, s = 0; i < L.length; i++) { let e = i, n = 0; while (e < L.length - 1 && !L[e].end) { n += Math.hypot(L[e + 1].x - L[e].x, L[e + 1].z - L[e].z); e++; } for (s = i; s <= e; s++) L[s].ok = n > 0.35; i = e; }      // shorter than that it is a stain, not a mark
      for (let i = 0; i < SKID; i++) { const o = (r * SKID + i), p = L[Math.min(i, L.length - 1)]; if (!p) { this.A[o * 2] = this.A[o * 2 + 1] = 1; continue; }
        const a = i > 0 && i < L.length && !L[i - 1].end ? L[i - 1] : p, b = i < L.length - 1 && !p.end ? L[i + 1] : p; let dx = b.x - a.x, dz = b.z - a.z; const n = Math.hypot(dx, dz) || 1, w = a === p || b === p ? 0.02 : 0.055; dx = dx / n * w; dz = dz / n * w;
        this.P.set([p.x - dz, p.y, p.z + dx, p.x + dz, p.y, p.z - dx], o * 6); const cut = i >= L.length || !p.ok; this.A[o * 2] = this.A[o * 2 + 1] = cut ? 1 : (this.t - p.t) / STAY; } 
      for (let i = 0; i < Math.min(SKID - 1, L.length - 1); i++) if (L[i].end) { const o = (r * SKID + i + 1) * 2; this.P.copyWithin(o * 3, (o - 2) * 3, o * 3); } }
    this.m.visible = live > 0; this.g.attributes.position.needsUpdate = this.g.attributes.aAge.needsUpdate = true;
  }
}
