// trail.js: the stroke a blow leaves behind it. It follows what really swings: the edge of the weapon in the hand, or the
// fist or foot that strikes. (Until now a blow drew a ready-made arc in front of the chest, whatever the arm did.)
// The body moves in 60 poses a second and a swing takes three or four of them, so the path between two poses is filled
// in on a curve. Drawn as a cel: a bright band at the outer edge, the hero's colour inside, cut off hard as it ages.
import * as THREE from 'three';
const MAX = 120, SUB = 8, LIFE = 0.17;
const VERT = `attribute float aAge; attribute float aSide; varying float vA; varying float vS; void main() { vA = aAge; vS = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform vec3 uCol; uniform vec3 uHi; uniform float uGain; uniform float uStreak; varying float vA; varying float vS;
void main() { float k = 1.0 - vA; float s = uStreak > 0.5 ? 1.0 - abs(2.0 * vS - 1.0) : vS; if (uStreak > 0.5 && s < 0.08 + 0.8 * vA) discard; float inner = 1.0 - k * (0.55 + 0.45 * uGain); if (uStreak < 0.5 && s < inner) discard;            // the stroke narrows to its outer edge as it ages
  float band = uStreak > 0.5 ? step(0.62 + 0.3 * vA, s) : step(1.0 - 0.26 * k, s); vec3 c = mix(uCol, uHi, band); float a = mix(0.62, 0.95, band) * smoothstep(0.0, 0.25, k); gl_FragColor = vec4(c, a); #include <colorspace_fragment>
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
  // With no inner end (a fist, a foot) it is a streak along the path, turned to the camera
  push(a, b, mid) {
    const p = { a: a && a.clone(), b: b.clone(), m: mid.clone(), t: this.t }, L = this.pts, n = L.length, q = L[n - 1]; this.m.material.uniforms.uStreak.value = a ? 0 : 1;
    if (q && this.t - q.t < 0.05) for (let k = 1; k < SUB; k++) { const f = k / SUB, m = q.m.clone().lerp(p.m, f), arc = (x, y) => { const u = x.clone().sub(q.m), v = y.clone().sub(p.m), lu = u.length(), lv = v.length(); u.divideScalar(lu || 1); v.divideScalar(lv || 1); const th = Math.acos(Math.max(-1, Math.min(1, u.dot(v)))), sn = Math.sin(th); if (sn < 0.05) return x.clone().lerp(y, f); return u.multiplyScalar(Math.sin((1 - f) * th) / sn).addScaledVector(v, Math.sin(f * th) / sn).multiplyScalar(lu + (lv - lu) * f).add(m); }; L.push({ a: p.a && q.a ? arc(q.a, p.a) : null, b: arc(q.b, p.b), m, t: q.t + (p.t - q.t) * f }); }
    L.push(p); this.m.visible = true;
  }
  update(dt, eye) {
    this.t += dt; if (!this.m.visible) return;
    while (this.pts.length && this.t - this.pts[0].t > LIFE) this.pts.shift(); while (this.pts.length > MAX) this.pts.shift();
    const n = this.pts.length; if (!n) { this.m.visible = false; return; } if (n < 2) { this.g.setDrawRange(0, 0); return; }      // one point alone waits for the next
    this.pts.forEach((p, i) => { let A = p.a, B = p.b; if (!A) { const u = this.pts[Math.max(0, i - 1)].b, v = this.pts[Math.min(n - 1, i + 1)].b; _s.copy(v).sub(u).cross(_e.copy(eye).sub(p.b)); if (_s.lengthSq() < 1e-8) _s.set(0, 1, 0); _s.setLength(0.27); A = _p.copy(p.b).sub(_s); B = _r.copy(p.b).add(_s); } this.P.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6); this.A[i * 2] = this.A[i * 2 + 1] = (this.t - p.t) / LIFE; });
    this.g.setDrawRange(0, (n - 1) * 6); this.g.attributes.position.needsUpdate = this.g.attributes.aAge.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
// the striking part of a figure this frame: r is what strikeReach found for the blow ({ weapon, wi, bone })
export function strikeLine(fig, r) {
  const w = r && r.weapon ? fig.weapons[r.wi || 0] : null;
  if (w && w.userData.tip) { fig.root.updateMatrixWorld(true); _a.copy(w.userData.base).lerp(w.userData.tip, 0.18); _b.copy(w.userData.tip); { const L = _b.distanceTo(w.userData.base); if (L < 0.6) { _d.copy(_b).sub(w.userData.base).normalize(); _b.addScaledVector(_d, 0.14); _a.addScaledVector(_d, -0.12); } } w.localToWorld(_a); w.localToWorld(_b);      // claws, knives and fans are short: their stroke is drawn a little longer than they are
    return [_a, _b]; }
  const b = fig.b && r && fig.b[r.bone]; if (!b) return null;
  fig.root.updateMatrixWorld(true); b.getWorldPosition(_b); return [null, _b];
}
