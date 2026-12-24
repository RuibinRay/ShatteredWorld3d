// hands.js: hands with fingers (Ray, 2026-12-24: "overall improvement on character appearance design"). The kit's hands are mittens. A hand is
// now a palm, four fingers and a thumb, built once in each of its shapes and shared by everybody; it sits on the hand's bone, and
// the mitten under it is cut off (tailor.js). In the bone's own space: the fingers hang down -Y, the palm looks at the body,
// the thumb is in front (+Z), and a handle lies along +Z at y = -0.0465, through the middle of a closed hand.
//   shape: 'fist' (closed, or round a handle), 'open' (at rest), 'palm' (flat and spread: a strike, a cast), 'claw' (spread and hooked)
import * as THREE from 'three';

const D = Math.PI / 180, SHAPES = {
  fist: { off: 0.02, curl: [[84, 104, 62], [86, 104, 62], [88, 104, 62], [92, 104, 60]], fan: [0, 0, 0, 0], thumb: [[0.014, -0.02, 0.034], [-0.004, -0.046, 0.05], [-0.032, -0.064, 0.041], [-0.039, -0.069, 0.018]] },
  open: { off: 0.004, curl: [[12, 18, 14], [16, 22, 16], [20, 26, 18], [26, 30, 20]], fan: [4, 1, -2, -6], thumb: [[0.008, -0.02, 0.034], [-0.006, -0.046, 0.052], [-0.014, -0.071, 0.061], [-0.018, -0.089, 0.062]] },
  palm: { off: 0, curl: [[-6, 5, 4], [-6, 4, 4], [-6, 4, 4], [-6, 6, 4]], fan: [13, 4, -5, -15], thumb: [[0.004, -0.02, 0.034], [0.004, -0.04, 0.058], [0.002, -0.056, 0.079], [0.0, -0.066, 0.094]] },
  claw: { off: 0.004, curl: [[-10, 52, 46], [-8, 54, 48], [-6, 54, 48], [-4, 56, 46]], fan: [14, 4, -6, -16], thumb: [[0.008, -0.02, 0.034], [0.002, -0.042, 0.06], [-0.012, -0.062, 0.074], [-0.028, -0.074, 0.072]] },
};
const LONG = [[0.034, 0.024, 0.018], [0.038, 0.027, 0.019], [0.035, 0.025, 0.018], [0.028, 0.019, 0.016]], AT = [0.0315, 0.0105, -0.0105, -0.031], R0 = [0.0118, 0.0122, 0.0118, 0.0105];

// one hand of one shape: { geo (two groups: the palm, the fingers), ink }. k: 1 the left, -1 the right
function build(shape, k) {
  const S = SHAPES[shape], pos = [], idx = [], cut = [];
  const add = (g) => { const P = g.attributes.position, b = pos.length / 3; for (let i = 0; i < P.count; i++) pos.push(P.getX(i), P.getY(i), P.getZ(i)); const I = g.index; for (let i = 0; i < I.count; i++) idx.push(I.getX(i) + b); };
  const ball = (p, r, sx = 1, sy = 1, sz = 1, e = 1, n = 9, m = 6) => { const g = new THREE.SphereGeometry(1, n, m), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)].map((q) => Math.sign(q) * Math.abs(q) ** e); P.setXYZ(i, p.x + v[0] * r * sx, p.y + v[1] * r * sy, p.z + v[2] * r * sz); } add(g); };
  const bone = (a, b, ra, rb) => { const g = new THREE.CylinderGeometry(rb, ra, a.distanceTo(b), 7, 1, true), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); g.applyQuaternion(q); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); add(g); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), ox = S.off;
  // the palm: a rounded block, narrower at the wrist, with the ball of the thumb; a short sleeve of wrist closes the cut arm
  { const g = new THREE.SphereGeometry(1, 12, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)].map((q) => Math.sign(q) * Math.abs(q) ** 0.55), t = (1 - v[1]) / 2; P.setXYZ(i, ox * Math.min(1, t * 1.6) + v[0] * 0.0165, -0.043 + v[1] * 0.046, v[2] * (0.031 + 0.0125 * Math.min(1, t * 1.7))); } add(g); }
  bone(V(0, 0.02, 0), V(ox * 0.25, -0.016, 0), 0.0295, 0.0265); ball(V(ox * 0.6 - 0.006, -0.032, 0.022), 0.019, 0.85, 1.35, 0.95); cut.push(idx.length);
  for (let f = 0; f < 4; f++) { let p = V(ox, -0.084 + (f === 3 ? 0.007 : f === 0 ? 0.002 : 0), AT[f]), t = 0, r = R0[f]; const fan = S.fan[f] * D; ball(p, r * 1.1); for (let j = 0; j < 3; j++) { t += S.curl[f][j] * D; const l = LONG[f][j], q = p.clone().add(V(-Math.sin(t) * l, -Math.cos(t) * l * Math.cos(fan), Math.sin(fan) * l * Math.max(0, Math.cos(t)))), r2 = r * 0.9; bone(p, q, r, r2); ball(q, r2 * (j === 2 ? 1 : 1.02)); p = q; r = r2; } }
  { const T = S.thumb.map((p) => V(...p)); T.forEach((p, i) => { const r = [0.0145, 0.0132, 0.0122, 0.0108][i]; ball(p, r); if (i) bone(T[i - 1], p, [0.0145, 0.0132, 0.0122][i - 1], r); }); }
  if (k < 0) { for (let i = 0; i < pos.length; i += 3) pos[i] *= -1; for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const part = (a, b) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', geo.attributes.position); q.setAttribute('normal', geo.attributes.normal); q.setIndex(idx.slice(a, b)); q.userData.shared = true; return q; }, palm = part(0, cut[0]), fingers = part(cut[0], idx.length); geo.userData.shared = true;
  const N = geo.attributes.normal, ip = pos.map((v, i) => v + N.array[i] * 0.0052), ink = new THREE.BufferGeometry(); ink.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); ink.setAttribute('normal', N); ink.setIndex(idx); ink.userData.shared = true; return { geo, palm, fingers, ink };
}
const MADE = {}, get = (shape, k) => (MADE[shape + k] ||= build(shape, k)), INK = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
export class Hand {
  // palm, fingers: the two materials (one mesh when they are the same, else one each: a mesh with a list of materials
  // breaks everything in the game that copies or fades "the" material of a mesh); size: against a man's hand; scale: the bone's own scale, which is undone here
  constructor(bone, k, palm, fingers, size, scale, rest) {
    this.k = k; this.rest = rest; this.shape = null; this.node = new THREE.Group(); this.node.scale.set(size / scale[0], size / scale[1], size / scale[2]); this.mesh = new THREE.Mesh(undefined, palm); this.more = palm === fingers ? null : new THREE.Mesh(undefined, fingers); this.edge = new THREE.Mesh(undefined, INK); for (const m of [this.mesh, this.more, this.edge]) if (m) { m.castShadow = m !== this.edge; m.frustumCulled = false; this.node.add(m); } bone.add(this.node); this.set(rest);
  }
  set(shape) { if (shape === this.shape) return; this.shape = shape; const h = get(shape, this.k); this.mesh.geometry = this.more ? h.palm : h.geo; if (this.more) this.more.geometry = h.fingers; this.edge.geometry = h.ink; }
}
