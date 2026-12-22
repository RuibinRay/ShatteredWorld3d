// shapes.js: the things skills throw, summon, drop and raise. One small builder per word of the vocabulary used in
// data/looks.json (written from the 2D game's own files). make(shape, col) returns a Group about 1 m across that faces +Z;
// group.userData.tick(time) moves its parts (wings beat, wheels roll, a serpent swims). col = [light, core, deep] hex.
import * as THREE from 'three';
import { mat as energy, GEO } from './energy.js';

const lit = (c, k = 1.35) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.color.multiplyScalar(k); return m; };
const halo = (c, o = 0.4) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const solid = (c, e = 0x000000, ei = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true, emissive: e, emissiveIntensity: ei, side: THREE.DoubleSide });
const M = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !mat.transparent; return m; };
const G = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), sph = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n), cyl = (r, h, n = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const ZZ = new THREE.Vector3(0, 0, 1), H = Math.PI / 2, STEEL = 0xd8dee8, DARKC = 0x22232b;
// drawn energy as a solid thing: a shared shape at a size, with a moving fire, water or strand on it (energy.js)
const E = (geo, kind, c, sx, sy = sx, sz = sx, x = 0, y = 0, z = 0, rx = 0, o = {}) => { const m = new THREE.Mesh(geo, energy(kind, c, o)); m.position.set(x, y, z); m.rotation.x = rx; m.scale.set(sx, sy, sz); m.renderOrder = 3; return m; };
const glowBall = (c, r) => { const g = G(E(GEO.ball(), 'blob', c, r, r, r, 0, 0, 0, 0, { b: 1.25 }), M(sph(r * 0.42), lit(new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.7), 1))); g.userData.tick = (t) => { g.children[0].rotation.set(t * 3, t * 4, 0); }; return g; };
const facet = (c, e = 0.16) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, flatShading: true, emissive: c, emissiveIntensity: e });
const shard = (m, s, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Mesh(GEO.shard(), m); o.scale.set(s, s, s); o.position.set(x, y, z); o.rotation.set(H, 0, ry); o.castShadow = true; return o; };
const capsule = (r, L, m, x, y, z, rz = 0) => M(new THREE.CapsuleGeometry(r, L, 3, 8), m, x, y, z, 0, 0, rz);
// ── creatures: built like small anime beasts, with heads, jaws, jointed legs and an ink outline ──
const ell = (rx, ry, rz, mat, x = 0, y = 0, z = 0, ax = 0) => { const m = M(sph(1, 12, 9), mat, x, y, z, ax); m.scale.set(rx, ry, rz); return m; };
function inked(g, k = 1.08) {                                 // a black back-face shell on every solid part: the cel outline the fighters have
  const mat = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide }), out = [];
  g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.ink) out.push(o); });
  for (const o of out) { const e = new THREE.Mesh(o.geometry, mat); e.scale.setScalar(k); e.userData.ink = true; o.add(e); }
  return g;
}
const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
// wolf, tiger, bear: a chest and hips, a neck, a head with a snout, a jaw that snaps, ears, glowing eyes, four legs with
// knees and paws, a tail. tick(t) gallops: the legs swing in pairs, the knees fold, the body pitches, the jaw bites
function beast(c, kind) {
  const bear = kind === 'bear', cat = kind === 'tiger', s = bear ? 1.25 : 1;
  const fur = solid(c[2], c[0], 0.3), pale = solid(new THREE.Color(c[2]).lerp(new THREE.Color(0xffffff), 0.45), c[0], 0.25), eye = lit(c[0], 2.2), tooth = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.4 });
  const g = new THREE.Group(), body = joint(g, 0, 0, 0);
  body.add(ell(0.2 * s, 0.22 * s, 0.3 * s, fur, 0, 0.02, 0.16), ell(0.17 * s, 0.18 * s, 0.26 * s, fur, 0, 0, -0.22 * s), ell(0.15 * s, 0.1 * s, 0.34 * s, pale, 0, -0.1 * s, 0));
  if (bear) body.add(ell(0.17, 0.12, 0.16, fur, 0, 0.24, 0.12));                                    // the hump
  if (kind === 'wolf') for (let i = 0; i < 4; i++) body.add(M(cone(0.05, 0.2, 4), fur, 0, 0.2 - i * 0.015, 0.3 - i * 0.14, -1.0));       // the mane
  if (cat) for (let i = 0; i < 5; i++) body.add(M(box(0.42, 0.04, 0.05), solid(0x15121a), 0, 0.05, 0.3 - i * 0.13, 0, 0, 0));          // stripes
  const neck = joint(body, 0, 0.12 * s, 0.4 * s); neck.add(ell(0.12 * s, 0.14 * s, 0.17 * s, fur, 0, 0, 0, -0.6));
  const head = joint(neck, 0, 0.08 * s, 0.14 * s);
  head.add(ell(0.13 * s, 0.12 * s, 0.14 * s, fur), M(cone((bear ? 0.08 : cat ? 0.07 : 0.06) * s, (bear ? 0.17 : cat ? 0.14 : 0.24) * s, 6), fur, 0, -0.02, (cat ? 0.15 : 0.18) * s, H), M(sph(0.03 * s, 6, 4), solid(0x15121a), 0, 0.0, (cat ? 0.22 : 0.29) * s));
  for (const x of [-1, 1]) { head.add(M(sph(0.026 * s, 6, 4), eye, x * 0.06 * s, 0.04 * s, 0.1 * s)); head.add(bear || cat ? M(sph(0.045 * s, 6, 4), fur, x * 0.09 * s, 0.11 * s, -0.02) : M(cone(0.045, 0.14, 4), fur, x * 0.07, 0.16, -0.01, -0.2, 0, -x * 0.2)); head.add(M(cone(0.012 * s, 0.06 * s, 4), tooth, x * 0.03 * s, -0.07 * s, 0.22 * s, Math.PI)); }
  const jaw = joint(head, 0, -0.06 * s, 0.03 * s); jaw.add(M(cone(0.05 * s, (cat ? 0.13 : 0.2) * s, 6), fur, 0, 0, 0.1 * s, H), M(box(0.08 * s, 0.02, 0.12 * s), new THREE.MeshBasicMaterial({ color: 0x6a1820 }), 0, 0.03, 0.08 * s));
  const legs = [[0.12, 0.3, 0], [-0.12, 0.3, 0.35], [0.12, -0.28, Math.PI], [-0.12, -0.28, Math.PI + 0.35]].map(([x, z, ph]) => {
    const hip = joint(body, x * s, -0.06, z * s); hip.add(ell(0.06 * s, 0.15, 0.07 * s, fur, 0, -0.12, 0));
    const knee = joint(hip, 0, -0.25, 0); knee.add(M(cyl(0.04 * s, 0.24, 6, 0.05 * s), fur, 0, -0.12, 0), M(sph(0.055 * s, 6, 4), pale, 0, -0.25, 0.03));
    return { hip, knee, ph, front: z > 0 };
  });
  const tail = joint(body, 0, 0.08, -0.44 * s), segs = [];
  let at = tail; for (let i = 0; i < 3; i++) { const sg = joint(at, 0, 0, i ? -0.14 : 0); sg.add(bear ? ell(0.06, 0.06, 0.06, fur) : cat ? M(cyl(0.025, 0.16, 5), i === 2 ? solid(0x15121a) : fur, 0, 0, -0.08, H) : ell(0.06 + i * 0.012, 0.06 + i * 0.01, 0.1, fur, 0, 0, -0.06)); segs.push(sg); at = sg; if (bear) break; }
  inked(g);
  g.userData.tick = (t) => {
    const w = t * 13;
    for (const l of legs) { const a = w + l.ph; l.hip.rotation.x = Math.sin(a) * 0.75; l.knee.rotation.x = (l.front ? -1 : 1) * Math.max(0, Math.sin(a + 0.9)) * 0.9; }
    body.rotation.x = Math.sin(w * 2) * 0.06; body.position.y = Math.abs(Math.sin(w)) * 0.06;
    neck.rotation.x = Math.sin(w * 2 + 0.5) * 0.08; jaw.rotation.x = Math.max(0, Math.sin(t * 9)) ** 3 * 0.6;
    segs.forEach((sg, i) => { sg.rotation.y = Math.sin(t * 8 - i * 0.6) * 0.3; sg.rotation.x = cat ? -0.3 + i * 0.25 : -0.5; });
  };
  return g;
}
// bird and bat: a body, a head (a beak, or a bat's ears), and wings in two panels that beat with a lag at the tip
function flyer(c, wide, bright) {
  if (bright) {                                               // the butterfly stays a flat bright thing
    const dark = lit(c[0], 1.2), g = G(M(cone(0.13, 0.6, 5), dark, 0, 0, 0, H), M(sph(0.06, 6, 4), lit(c[0], 2), 0, 0.02, 0.3));
    const wings = [1, -1].map((sd) => { const geo = new THREE.PlaneGeometry(0.8 * wide, 0.34); geo.translate(0.4 * wide * sd, 0, 0); const h = G(M(geo, new THREE.MeshBasicMaterial({ color: c[0], side: THREE.DoubleSide, toneMapped: false }), 0, 0, 0, -H)); g.add(h); return h; });
    g.userData.tick = (t) => { const a = Math.sin(t * 26) * 0.9; wings[0].rotation.z = a; wings[1].rotation.z = -a; }; return g;
  }
  const bat = wide > 1.1, plume = solid(c[2], c[0], 0.35), light = solid(new THREE.Color(c[2]).lerp(new THREE.Color(0xffffff), 0.4), c[0], 0.3), eye = lit(c[0], 2.2);
  const g = new THREE.Group(); g.add(ell(0.1, 0.1, 0.26, plume), ell(0.08, 0.07, 0.18, light, 0, -0.04, 0.04));
  const head = joint(g, 0, 0.06, 0.27); head.add(ell(0.075, 0.075, 0.08, plume));
  for (const x of [-1, 1]) { head.add(M(sph(0.018, 6, 4), eye, x * 0.045, 0.02, 0.05)); if (bat) head.add(M(cone(0.03, 0.1, 4), plume, x * 0.04, 0.08, -0.01, 0, 0, -x * 0.25)); }
  if (!bat) head.add(M(cone(0.03, 0.12, 5), solid(0xe8b040, 0xe8b040, 0.3), 0, -0.01, 0.1, H));
  const wingShape = (len, w0, w1) => { const sh = new THREE.Shape(); sh.moveTo(0, -w0 / 2); sh.lineTo(len, -w1 / 2); sh.lineTo(len, w1 / 2 * (bat ? 0.2 : 1)); sh.lineTo(0, w0 / 2); sh.closePath(); return new THREE.ShapeGeometry(sh); };
  const wm = solid(c[2], c[0], 0.4); wm.side = THREE.DoubleSide;
  const wings = [1, -1].map((sd) => {
    const root = joint(g, sd * 0.07, 0.03, 0.06), inner = new THREE.Mesh(wingShape(0.34 * wide, 0.26, 0.24), wm); inner.rotation.set(-H, 0, 0); if (sd < 0) inner.scale.x = -1; root.add(inner);
    const tip = joint(root, sd * 0.34 * wide, 0, 0), outer = new THREE.Mesh(wingShape(0.36 * wide, 0.24, bat ? 0.3 : 0.1), wm); outer.rotation.set(-H, 0, 0); if (sd < 0) outer.scale.x = -1; tip.add(outer);
    if (bat) for (let k = 0; k < 3; k++) tip.add(M(box(0.36 * wide, 0.012, 0.012), plume, sd * 0.18 * wide, 0, 0.08 - k * 0.08, 0, sd * (0.3 - k * 0.2), 0));
    return { root, tip, sd };
  });
  const tail = new THREE.Mesh(wingShape(0.22, 0.06, bat ? 0.04 : 0.2), wm); tail.rotation.set(-H, H, 0); tail.position.set(0, 0, -0.24); if (!bat) g.add(tail);
  inked(g, 1.1);
  g.userData.tick = (t) => { const a = Math.sin(t * 16), b = Math.sin(t * 16 - 0.9); for (const w of wings) { w.root.rotation.z = w.sd * a * 0.75; w.tip.rotation.z = w.sd * b * 0.55; } g.children[0].position.y = -a * 0.03; head.rotation.x = Math.sin(t * 5) * 0.1; };
  return g;
}
// shark and fish: a torpedo body, a pale belly, dorsal and side fins, a tail crescent, and a jaw of teeth that opens
function swimmer(c, sharp) {
  const skin = solid(sharp ? 0x5a7088 : c[2], c[0], 0.3), belly = solid(0xe8ecf0, c[0], 0.15), eye = lit(c[0], 2.2);
  const g = new THREE.Group(), body = joint(g, 0, 0, 0);
  body.add(ell(0.2, 0.22, 0.42, skin, 0, 0, 0.1), ell(0.15, 0.15, 0.32, skin, 0, 0.01, -0.34), ell(0.15, 0.1, 0.4, belly, 0, -0.1, 0.06));
  body.add(M(cone(0.13, 0.3, 3), skin, 0, 0.3, -0.02, -0.4), M(cone(0.07, 0.28, 3), skin, 0.22, -0.08, 0.14, 0.3, 0, -1.3), M(cone(0.07, 0.28, 3), skin, -0.22, -0.08, 0.14, 0.3, 0, 1.3));
  for (const x of [-1, 1]) { body.add(M(sph(0.028, 6, 4), eye, x * 0.13, 0.06, 0.4)); if (sharp) for (let k = 0; k < 3; k++) body.add(M(box(0.005, 0.1, 0.012), solid(0x2a3440), 0.17 * x, 0, 0.26 - k * 0.04)); }
  const tail = joint(body, 0, 0, -0.62); tail.add(M(cone(0.06, 0.34, 3), skin, 0, 0.14, -0.06, -0.7), M(cone(0.06, 0.26, 3), skin, 0, -0.1, -0.04, -2.4));
  const jaw = joint(body, 0, -0.08, 0.38); jaw.add(ell(0.13, 0.04, 0.14, skin, 0, 0, 0.06), M(box(0.16, 0.02, 0.12), new THREE.MeshBasicMaterial({ color: 0x6a1820 }), 0, 0.03, 0.06));
  if (sharp) for (let k = 0; k < 6; k++) { const a = (k / 5 - 0.5) * 2.2; jaw.add(M(cone(0.015, 0.05, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }), Math.sin(a) * 0.11, 0.05, 0.08 + Math.cos(a) * 0.08)); body.add(M(cone(0.015, 0.05, 4), new THREE.MeshStandardMaterial({ color: 0xffffff }), Math.sin(a) * 0.12, -0.06, 0.44 + Math.cos(a) * 0.05 - 0.05, Math.PI)); }
  inked(g);
  g.userData.tick = (t) => { tail.rotation.y = Math.sin(t * 14) * 0.6; body.rotation.y = Math.sin(t * 14 + 1.2) * 0.1; jaw.rotation.x = Math.max(0, Math.sin(t * 7)) ** 3 * 0.55; };
  return g;
}
// a dragon or serpent: a chain of scaled beads with back spines that swims, and a head with horns, whiskers and a jaw
function serpent(c) {
  const body = solid(c[2], c[0], 0.45), belly = solid(new THREE.Color(c[2]).lerp(new THREE.Color(0xffffff), 0.45), c[0], 0.3), horn = solid(0xf0e6c8, c[0], 0.3), g = new THREE.Group(), beads = [];
  for (let i = 0; i < 10; i++) { const b = joint(g, 0, 0, -i * 0.3), r = 0.25 - i * 0.017; b.add(ell(r, r * 0.9, r * 1.25, body), ell(r * 0.7, r * 0.5, r * 1.1, belly, 0, -r * 0.45, 0)); if (i % 2 === 1) b.add(M(cone(0.05, 0.22 - i * 0.012, 4), lit(c[0], 1.1), 0, r * 0.9, 0, -0.5)); beads.push(b); }
  const head = joint(g, 0, 0.02, 0.26);
  head.add(ell(0.2, 0.15, 0.24, body, 0, 0, 0.1), ell(0.13, 0.08, 0.18, body, 0, 0.0, 0.32));
  for (const x of [-1, 1]) { head.add(M(cone(0.035, 0.36, 5), horn, x * 0.11, 0.2, -0.02, -0.9, 0, -x * 0.25), M(sph(0.035, 6, 4), lit(c[0], 2.2), x * 0.11, 0.07, 0.26), M(cyl(0.008, 0.4, 4), horn, x * 0.13, -0.04, 0.38, 0.2, 0, x * 1.1)); }
  const jaw = joint(head, 0, -0.08, 0.12); jaw.add(ell(0.11, 0.04, 0.22, body, 0, 0, 0.12), M(box(0.12, 0.02, 0.2), new THREE.MeshBasicMaterial({ color: 0x6a1820 }), 0, 0.03, 0.12));
  for (let k = 0; k < 4; k++) head.add(M(cone(0.015, 0.06, 4), horn, (k - 1.5) * 0.05, -0.08, 0.44, Math.PI));
  inked(g);
  g.userData.tick = (t) => { beads.forEach((b, i) => { b.position.x = Math.sin(t * 8 - i * 0.7) * 0.2 * Math.min(1, i / 3); b.position.y = Math.cos(t * 6 - i * 0.6) * 0.12 * Math.min(1, i / 3); }); jaw.rotation.x = Math.max(0, Math.sin(t * 6)) ** 3 * 0.5; head.rotation.y = Math.sin(t * 4) * 0.15; };
  return g;
}
// a sickle: a wooden grip and a hooked steel blade, pointing +Z (Tarek's, on the end of his chain)
function sickle(c, x = 0, y = 0, z = 0) { const g = G(M(cyl(0.025, 0.22, 6), solid(0x6a4a2c), 0, 0, 0.05, H), M(new THREE.TorusGeometry(0.17, 0.028, 4, 14, Math.PI * 1.1), solid(STEEL, c[0], 0.6), 0, 0.12, 0.2, H, 0, 0.2)); g.position.set(x, y, z); return g; }
const spinZ = (g, s) => { g.userData.tick = (t) => { g.rotation.z = t * s; }; return g; };
const spinY = (g, s) => { g.userData.tick = (t) => { g.children.forEach((k) => { k.rotation.y = t * s; }); }; return g; };

const cres = {}; const CRES = (k) => cres[k] ||= (() => { const s = new THREE.Shape(), R = 0.6 * k; s.absarc(0, 0, R, -1.25, 1.25, false); s.absarc(-R * 0.42, 0, R * 1.18, 0.94, -0.94, true); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }); })();
let petalGeo = null; const PETAL = () => { if (petalGeo) return petalGeo; const sh = new THREE.Shape(); sh.moveTo(0, -0.2); sh.quadraticCurveTo(0.2, 0, 0, 0.22); sh.quadraticCurveTo(-0.2, 0, 0, -0.2); petalGeo = new THREE.ShapeGeometry(sh, 6); const p = petalGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) ** 2 * 1.6); petalGeo.computeVertexNormals(); return petalGeo; };
const B = {
  orb: (c) => glowBall(c, 0.36),
  dart: (c) => G(M(cone(0.07, 0.7, 4), lit(c[0]), 0, 0, 0.1, H), M(sph(0.2), halo(c[0], 0.3))),
  needle: (c) => G(M(cone(0.03, 0.9, 4), lit(c[0], 1.6), 0, 0, 0, H)),
  blade: (c) => { const e = facet(c[0], 0.35), f = solid(new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.6), c[0], 0.3), a = M(CRES(1), e, 0, 0, -0.1, 0, -H, 0), b = M(CRES(0.86), f, 0, 0, -0.02, 0, -H, 0); a.position.x = 0.02; b.position.x = -0.025; b.scale.z = 1.9; return G(a, b); },      // a solid crescent of light with an edge, leading with its belly
  sword: (c) => G(M(box(0.03, 0.12, 1.0), solid(STEEL, c[0], 0.8), 0, 0, 0.3), M(box(0.3, 0.05, 0.05), solid(c[2]), 0, 0, -0.22), M(box(0.05, 0.05, 0.24), solid(DARKC), 0, 0, -0.36), M(box(0.06, 0.2, 1.05), halo(c[0], 0.25), 0, 0, 0.3)),
  spear: (c) => G(M(cyl(0.025, 1.5, 5), solid(0x6a4a2c), 0, 0, -0.1, H), M(cone(0.08, 0.4, 5), solid(STEEL, c[0], 0.9), 0, 0, 0.82, H)),
  arrow: (c) => G(M(cyl(0.015, 0.9, 4), solid(0x6a4a2c), 0, 0, 0, H), M(cone(0.05, 0.18, 4), lit(c[0]), 0, 0, 0.52, H), M(box(0.14, 0.01, 0.16), lit(c[0]), 0, 0, -0.4), M(box(0.01, 0.14, 0.16), lit(c[0]), 0, 0, -0.4)),
  bullet: (c) => G(M(cyl(0.05, 0.22, 8), solid(0xc8962a, 0xc8962a, 0.35), 0, 0, -0.03, H), M(sph(0.05, 8, 6), lit(0xffe8b0, 1.3), 0, 0, 0.09), M(cone(0.05, 0.08, 8), solid(0xb07830, 0xc8962a, 0.3), 0, 0, 0.1, H), M(sph(0.12), halo(c[0], 0.2))),
  shuriken: (c) => spinZ(G(...[0, 1, 2, 3].map((k) => M(cone(0.1, 0.5, 3), solid(STEEL, c[0], 0.7), Math.cos(k * H) * 0.22, Math.sin(k * H) * 0.22, 0, 0, 0, k * H - H)), M(cyl(0.1, 0.05, 8), solid(DARKC), 0, 0, 0, H)), 22),
  card: (c) => spinZ(G(M(box(0.34, 0.5, 0.01), lit(0xffffff, 1.1)), M(box(0.2, 0.3, 0.014), lit(c[0]))), 9),
  paper: (c) => spinZ(G(M(box(0.3, 0.6, 0.01), lit(0xfff4d8, 1.0)), M(box(0.06, 0.4, 0.014), lit(c[2]))), 3),
  feather: (c) => G(M(cone(0.1, 0.6, 3), new THREE.MeshBasicMaterial({ color: c[2] }), 0, 0, 0, H), M(cyl(0.01, 0.6, 3), lit(c[0]), 0, 0, 0, H)),
  petal: (c) => spinZ(G(...[0, 1, 2].map((k) => { const o = M(PETAL(), new THREE.MeshStandardMaterial({ color: c[k === 1 ? 0 : 2], emissive: c[0], emissiveIntensity: 0.45, side: THREE.DoubleSide }), Math.cos(k * 2.1) * 0.12, Math.sin(k * 2.1) * 0.12, k * 0.08 - 0.08, 0.5, k, k * 2.1); return o; })), 8),
  leaf: (c) => spinZ(G(...[0, 1].map((k) => M(PETAL(), new THREE.MeshStandardMaterial({ color: c[k ? 2 : 0], emissive: c[2], emissiveIntensity: 0.3, side: THREE.DoubleSide }), k * 0.2 - 0.1, k * 0.12, k * 0.12, 0.6, k * 1.4, k * 2))), 6),
  bone: () => spinZ(G(M(cyl(0.05, 0.6, 6), solid(0xe8e0d0)), M(sph(0.09), solid(0xe8e0d0), 0.05, 0.3, 0), M(sph(0.09), solid(0xe8e0d0), -0.05, 0.3, 0), M(sph(0.09), solid(0xe8e0d0), 0.05, -0.3, 0), M(sph(0.09), solid(0xe8e0d0), -0.05, -0.3, 0)), 12),
  boulder: (c) => { const m = new THREE.MeshStandardMaterial({ color: 0x9a8a74, roughness: 0.7, flatShading: true, vertexColors: true, emissive: c[0], emissiveIntensity: 0.08 }), r = (i, s, x, y, z) => { const o = new THREE.Mesh(GEO.rock(i), m); o.scale.setScalar(s); o.position.set(x, y - s * 0.45, z); o.castShadow = true; return o; }; return spinZ(G(r(0, 0.95, 0, 0, 0), r(1, 0.3, 0.46, 0.3, 0), r(2, 0.24, -0.5, -0.2, 0.1), r(3, 0.2, 0.1, -0.54, -0.1)), 5); },
  crystal: (c) => { const m = facet(c[0]), p = facet(new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.45)); return G(shard(m, 0.95), shard(p, 0.55, 0.17, 0.06, -0.12, 0.5), shard(p, 0.5, -0.16, -0.05, -0.16, -0.6), shard(m, 0.36, 0.04, 0.19, -0.2, 0.2)); },
  iceshard: (c) => { const m = facet(0xa8dcf6), p = facet(0xd8f2ff); return spinZ(G(shard(m, 1.05), shard(p, 0.6, 0.18, 0.05, -0.2, 0.4), shard(p, 0.55, -0.14, 0.12, -0.24, -0.5), shard(m, 0.45, -0.02, -0.18, -0.16)), 6); },
  fireball: (c) => { const g = G(E(GEO.tongue(), 'flame', c, 0.4, 1.35, 0.4, 0, 0, 0.3, -H), E(GEO.ball(), 'blob', c, 0.36, 0.36, 0.36, 0, 0, 0, 0, { b: 1.35 }), M(sph(0.15), lit(0xfff0c8, 1))); g.userData.tick = (t) => { g.children[1].rotation.set(t * 5, 0, t * 3); }; return g; },
  bubble: (c) => G(M(sph(0.4, 14, 10), new THREE.MeshStandardMaterial({ color: c[0], transparent: true, opacity: 0.45, roughness: 0.05, emissive: c[0], emissiveIntensity: 0.5 })), M(sph(0.08), lit(0xffffff), 0.14, 0.16, 0.2)),
  flask: (c) => spinZ(G(M(sph(0.22), solid(c[0], c[0], 0.9), 0, -0.08, 0), M(cyl(0.07, 0.24, 6), solid(0xd8dee8), 0, 0.2, 0), M(cyl(0.08, 0.06, 6), solid(0x6a4a2c), 0, 0.34, 0)), 7),
  bomb: (c) => G(M(sph(0.28), solid(DARKC)), M(cyl(0.03, 0.14, 4), solid(0x6a4a2c), 0, 0.3, 0), M(sph(0.07), lit(c[0], 2.4), 0, 0.4, 0)),
  skull: (c) => G(M(sph(0.26), solid(0xe8e0d0, c[0], 0.3)), M(box(0.26, 0.14, 0.22), solid(0xe8e0d0), 0, -0.22, 0.06), M(sph(0.07), lit(c[0], 2), 0.1, 0.02, 0.22), M(sph(0.07), lit(c[0], 2), -0.1, 0.02, 0.22)),
  note: (c) => G(M(sph(0.14), lit(c[0]), 0, -0.2, 0), M(box(0.03, 0.5, 0.03), lit(c[0]), 0.12, 0.05, 0), M(box(0.18, 0.08, 0.03), lit(c[0]), 0.2, 0.26, 0), M(sph(0.3), halo(c[0], 0.2))),
  bell: (c) => G(M(cone(0.3, 0.5, 10), solid(0xc8962a, c[0], 0.5), 0, 0, 0, 0), M(sph(0.07), solid(DARKC), 0, -0.3, 0), M(sph(0.5), halo(c[0], 0.15))),
  wheel: (c) => { const g = G(G(M(new THREE.TorusGeometry(0.42, 0.08, 6, 16), solid(c[2], c[0], 0.9), 0, 0, 0, 0, H, 0), M(box(0.04, 0.8, 0.04), lit(c[0])), M(box(0.04, 0.04, 0.8), lit(c[0])), M(sph(0.5), halo(c[0], 0.2)))); g.userData.tick = (t) => { g.children[0].rotation.x = t * 14; }; return g; },
  disc: (c) => spinY(G(G(M(cyl(0.4, 0.04, 14), solid(STEEL, c[0], 0.8)), M(new THREE.TorusGeometry(0.4, 0.03, 4, 16), lit(c[0]), 0, 0, 0, H))), 20),
  coin: () => spinY(G(G(M(cyl(0.16, 0.03, 12), solid(0xe8b830, 0xe8b830, 0.6), 0, 0, 0, 0, 0, H))), 16),
  fist: (c) => { const m = solid(c[0], c[2], 0.3), w = solid(c[2], c[0], 0.25); return G(ell(0.27, 0.23, 0.25, m, 0, 0, 0.16), ...[-0.19, -0.065, 0.065, 0.19].map((x, k) => M(new THREE.CapsuleGeometry(0.068, 0.19, 3, 8), m, x, 0.05 - Math.abs(k - 1.4) * 0.018, 0.4 - Math.abs(k - 1.4) * 0.02)), M(new THREE.CapsuleGeometry(0.066, 0.2, 3, 8), m, 0.02, -0.15, 0.4, 0, 0, 1.35), M(cyl(0.17, 0.5, 10), w, 0, 0, -0.3, H), M(new THREE.TorusGeometry(0.18, 0.045, 6, 14), m, 0, 0, -0.1)); },
  palm: (c) => { const m = solid(c[0], c[0], 0.4); return G(ell(0.27, 0.29, 0.11, m, 0, -0.02, 0), ell(0.17, 0.16, 0.12, m, 0.04, -0.26, 0.01), ...[[-0.2, 0.36, 0.14, 0.12], [-0.07, 0.42, 0.2, 0.03], [0.07, 0.41, 0.19, -0.04], [0.2, 0.33, 0.12, -0.13]].map(([x, y, L, r]) => capsule(0.058, L, m, x, y, 0, r)), capsule(0.066, 0.16, m, 0.33, 0.02, 0.03, -0.75)); },
  chain: (c) => G(...[0, 1, 2, 3].map((k) => M(new THREE.TorusGeometry(0.1, 0.03, 4, 8), solid(STEEL, c[0], 0.5), 0, 0, -k * 0.2, 0, k % 2 ? H : 0, 0)), sickle(c, 0, 0, 0.18)),
  ribbon: (c) => { const g = G(...[0, 1, 2, 3, 4].map((k) => M(box(0.02, 0.16, 0.3), lit(c[0], 1.1), 0, 0, -k * 0.28))); g.userData.tick = (t) => g.children.forEach((m, k) => { m.position.x = Math.sin(t * 12 - k * 0.9) * 0.14; m.rotation.z = Math.cos(t * 12 - k * 0.9) * 0.8; }); return g; },
  ink: () => G(M(sph(0.3), new THREE.MeshBasicMaterial({ color: 0x0c0c12 })), M(sph(0.18), new THREE.MeshBasicMaterial({ color: 0x0c0c12 }), 0.22, 0.12, -0.2), M(sph(0.14), new THREE.MeshBasicMaterial({ color: 0x0c0c12 }), -0.2, -0.1, -0.34)),
  eye: (c) => G(M(sph(0.32, 14, 10), lit(0xffffff, 1.0)), M(sph(0.17), lit(c[0], 1.5), 0, 0, 0.22), M(sph(0.08), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 0, 0.34), M(sph(0.5), halo(c[0], 0.2))),
  clock: (c) => { const g = G(M(cyl(0.42, 0.05, 20), solid(0xf4ecd8, c[0], 0.4), 0, 0, 0, H), M(new THREE.TorusGeometry(0.42, 0.04, 4, 20), solid(0xc8962a, c[0], 0.5)), M(box(0.03, 0.3, 0.02), solid(DARKC), 0, 0.14, 0.04), M(box(0.02, 0.2, 0.02), solid(DARKC), 0.08, 0.04, 0.04, 0, 0, -1.1)); g.userData.tick = (t) => { g.children[2].rotation.z = -t * 12; }; return g; },
  // Dune's sand: a hand of sand that closes, a spike, a rolling mound; Ryo's taiji disc
  sandhand: (c) => {
    const sand = solid(0xd9b877, c[0], 0.15), dark = solid(0xb08a50, c[0], 0.1), g = new THREE.Group(), palm = joint(g, 0, 0, 0);
    palm.add(ell(0.26, 0.3, 0.1, sand, 0, 0, 0), ell(0.16, 0.22, 0.12, dark, 0, -0.34, 0));
    const fingers = [-0.18, -0.06, 0.06, 0.18].map((x, i) => { const f = joint(palm, x, 0.28, 0); f.add(ell(0.05, 0.16 + (i === 1 || i === 2 ? 0.03 : 0), 0.05, sand, 0, 0.14, 0)); const tip = joint(f, 0, 0.3, 0); tip.add(ell(0.045, 0.1, 0.045, sand, 0, 0.08, 0)); return [f, tip]; });
    const thumb = joint(palm, 0.27, 0.02, 0.02); thumb.add(ell(0.06, 0.14, 0.06, sand, 0.05, 0.1, 0, 0)); thumb.rotation.z = -0.7;
    inked(g);
    g.userData.tick = (t) => { const k = Math.min(1, t * 1.6); fingers.forEach(([f, tip]) => { f.rotation.x = k * 0.9; tip.rotation.x = k * 0.9; }); thumb.rotation.y = -k * 0.8; };
    return g;
  },
  sandspike: (c) => { const sand = solid(0xd9b877, c[0], 0.15), g = G(M(cone(0.16, 1.0, 7), sand, 0, 0, 0, H), M(cone(0.24, 0.3, 7), solid(0xb08a50), 0, 0, -0.45, H)); for (let k = 0; k < 3; k++) g.add(M(new THREE.TorusGeometry(0.13 - k * 0.03, 0.02, 4, 10), solid(0xb08a50), 0, 0, -0.2 + k * 0.2)); return inked(g); },
  dune: (c) => { const sand = solid(0xd9b877, c[0], 0.12), dome = M(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), sand); dome.scale.set(1.5, 0.55, 0.8); const g = G(dome); for (let k = 0; k < 4; k++) { const r = M(new THREE.TorusGeometry(0.55 - k * 0.1, 0.015, 3, 20, Math.PI), solid(0xb08a50), 0, 0.02 + k * 0.06, 0, -H); r.scale.set(1.45, 0.8, 1); g.add(r); } g.userData.tick = (t) => { dome.scale.y = 0.55 + Math.sin(t * 9) * 0.05; }; return g; },
  taiji: () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), R = 120, C = 128;
    x.fillStyle = '#f4f2ec'; x.beginPath(); x.arc(C, C, R, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#0e0c12'; x.beginPath(); x.arc(C, C, R, -Math.PI / 2, Math.PI / 2); x.arc(C, C + R / 2, R / 2, Math.PI / 2, -Math.PI / 2, true); x.arc(C, C - R / 2, R / 2, Math.PI / 2, -Math.PI / 2); x.fill();
    x.fillStyle = '#f4f2ec'; x.beginPath(); x.arc(C, C + R / 2, R / 7, 0, 7); x.fill(); x.fillStyle = '#0e0c12'; x.beginPath(); x.arc(C, C - R / 2, R / 7, 0, 7); x.fill();
    x.strokeStyle = '#0e0c12'; x.lineWidth = 6; x.beginPath(); x.arc(C, C, R, 0, 7); x.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const g = G(M(new THREE.CircleGeometry(0.5, 48), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
    g.userData.tick = (t) => { g.children[0].rotation.z = t * 2; }; return g;
  },
  clockhand: (c) => G(M(box(0.07, 0.03, 0.9), solid(0x2a2228, 0xc8962a, 0.25), 0, 0, 0.05), M(cone(0.1, 0.24, 4), solid(0xc8962a, 0xc8962a, 0.4), 0, 0, 0.6, H), M(new THREE.TorusGeometry(0.08, 0.02, 6, 14), solid(0xc8962a, 0xc8962a, 0.4), 0, 0, -0.42), M(sph(0.045), lit(c[0], 1.4), 0, 0, -0.42)),
  door: (c) => {                                            // Orin's rift door: a glowing frame round a black opening
    const frame = lit(c[0], 1.15), g = G(M(box(0.09, 1.5, 0.09), frame, -0.38, 0, 0), M(box(0.09, 1.5, 0.09), frame, 0.38, 0, 0), M(box(0.86, 0.09, 0.09), frame, 0, 0.75, 0), M(box(0.86, 0.06, 0.09), frame, 0, -0.75, 0), M(new THREE.PlaneGeometry(0.68, 1.42), new THREE.MeshBasicMaterial({ color: 0x0a0414, side: THREE.DoubleSide }), 0, 0, 0), M(new THREE.PlaneGeometry(0.9, 1.62), halo(c[0], 0.25), 0, 0, -0.03));
    g.userData.tick = (t) => { g.children[5].material.opacity = 0.18 + 0.1 * Math.sin(t * 8); }; return g;
  },
  mirror: (c) => G(M(box(0.5, 0.8, 0.02), lit(0xe8f4ff, 1.2)), M(box(0.58, 0.88, 0.015), solid(c[2], c[0], 0.5), 0, 0, -0.01)),
  moon: (c) => G(M(new THREE.TorusGeometry(0.34, 0.12, 8, 16, Math.PI * 1.2), lit(c[0], 1.3), 0, 0, 0, 0, 0, 1), M(sph(0.55), halo(c[0], 0.18))),
  sun: (c) => spinZ(G(M(sph(0.3), lit(0xffffff, 1.3)), M(sph(0.45), halo(c[0], 0.5)), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => M(cone(0.06, 0.3, 4), lit(c[0]), Math.cos(k * 0.785) * 0.55, Math.sin(k * 0.785) * 0.55, 0, 0, 0, k * 0.785 - H))), 2),
  star: (c) => spinZ(G(M(new THREE.OctahedronGeometry(0.3), lit(c[0], 1.6)), M(sph(0.5), halo(c[0], 0.25))), 6),
  lantern: (c) => G(M(box(0.3, 0.4, 0.3), lit(c[0], 1.3)), M(box(0.38, 0.06, 0.38), solid(DARKC), 0, 0.23, 0), M(box(0.38, 0.06, 0.38), solid(DARKC), 0, -0.23, 0), M(sph(0.5), halo(c[0], 0.2))),
  kite: (c) => { const face = lit(c[0], 1.0); face.side = THREE.DoubleSide; const g = G(M(new THREE.CircleGeometry(0.45, 4), face), M(box(0.03, 0.9, 0.03), solid(0x6a4a2c)), M(box(0.9 * 0.7, 0.03, 0.03), solid(0x6a4a2c)), ...[0, 1, 2, 3].map((k) => M(box(0.05, 0.14, 0.02), lit(c[2]), Math.sin(k) * 0.05, -0.5 - k * 0.16, 0, 0, 0, k * 0.4))); return g; },
  drone: (c) => { const g = G(M(box(0.4, 0.16, 0.5), solid(0x70757f, c[0], 0.4)), M(cyl(0.22, 0.02, 10), halo(c[0], 0.5), 0.3, 0.12, 0), M(cyl(0.22, 0.02, 10), halo(c[0], 0.5), -0.3, 0.12, 0), M(sph(0.07), lit(c[0], 2.2), 0, 0, 0.27)); return g; },
  gear: (c) => spinZ(G(M(new THREE.TorusGeometry(0.34, 0.1, 4, 8), solid(0x8a909c, c[0], 0.5)), M(cyl(0.12, 0.1, 8), solid(DARKC), 0, 0, 0, H)), 10),
  shield: (c) => G(M(cyl(0.5, 0.06, 10), solid(0x8a909c, c[0], 0.5), 0, 0, 0, H), M(sph(0.14), solid(c[0], c[0], 0.9), 0, 0, 0.06)),
  hammer: (c) => spinZ(G(M(cyl(0.04, 0.9, 6), solid(0x6a4a2c)), M(box(0.5, 0.3, 0.3), solid(0x6a6e78, c[0], 0.5), 0, 0.45, 0)), 10),
  wave: (c) => G(E(GEO.arc(), 'ring', c, 0.6, 0.6, 0.6, 0, 0, -0.3, -H, { b: 1.3 }), E(GEO.arc(), 'ring', c, 0.42, 0.42, 0.42, 0, 0.16, -0.3, -H, { b: 1.3 })),
  tornado: (c) => { const g = G(E(GEO.funnel(), 'strand', c, 0.85, 1.75, 0.85, 0, 0, 0, 0, { b: 1.9 }), E(GEO.funnel(), 'strand', c, 0.6, 1.65, 0.6, 0, 0, 0, 0, { b: 1.9 }), E(GEO.funnel(), 'strand', c, 1.1, 0.7, 1.1, 0, 0, 0, 0, { b: 1.4 })); g.userData.tick = (t) => g.children.forEach((m, k) => { m.rotation.y = -t * (9 - k * 2); m.rotation.z = Math.sin(t * 5 + k) * 0.06; }); return g; },
  bolt: (c) => {                                             // a jagged bolt about 1.8 m long that re-forks every frame
    const segs = [0, 1, 2, 3, 4, 5].map(() => M(box(0.11, 0.11, 1), lit(new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.35), 0.95))), glow = [0, 1, 2, 3, 4, 5].map(() => M(box(0.26, 0.26, 1), halo(c[0], 0.14)));      // in the hero's colour: a white core blooms into a block
    const g = G(...segs, ...glow), a = new THREE.Vector3(), b = new THREE.Vector3();
    const form = () => { let x = 0, y = 0; for (let i = 0; i < 6; i++) { a.set(x, y, -0.9 + i * 0.3); x = i === 5 ? 0 : (Math.random() - 0.5) * 0.55; y = i === 5 ? 0 : (Math.random() - 0.5) * 0.55; b.set(x, y, -0.6 + i * 0.3); for (const m of [segs[i], glow[i]]) { m.position.copy(a).lerp(b, 0.5); m.scale.z = a.distanceTo(b); m.quaternion.setFromUnitVectors(ZZ, b.clone().sub(a).normalize()); } } };
    g.userData.tick = form; form(); return g;
  },
  blackhole: (c) => {                                        // a black core, a rim of light round its edge, a disc of light spinning round it
    const core = M(sph(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: 0x030106 })), rim = M(sph(0.52, 20, 14), halo(c[0], 0.85)); rim.material.side = THREE.BackSide; rim.material.color.multiplyScalar(1.4);
    const disc = G(M(new THREE.RingGeometry(0.58, 1.05, 40), halo(c[0], 0.6)), M(new THREE.RingGeometry(0.5, 0.56, 40), halo(0xffffff, 0.8))); disc.rotation.x = -1.2;
    const g = G(rim, core, disc); core.renderOrder = 2; g.userData.tick = (t) => { disc.rotation.z = t * 3; }; return g;
  },
  beam: (c) => G(E(GEO.tube(), 'beam', c, 0.17, 1.3, 0.17, 0, 0, 0, H, { a: 4 }), M(cyl(0.05, 1.2, 8), lit(new THREE.Color(c[0]).lerp(new THREE.Color(0xffffff), 0.7), 1), 0, 0, 0, H)),
  flame: (c) => G(E(GEO.tongue(), 'flame', c, 0.36, 1.3, 0.36, 0, 0, 0.35, -H), E(GEO.tongue(), 'flame', c, 0.2, 0.9, 0.2, 0, 0, 0.3, -H)),
  smoke: (c) => { const g = G(...[[0.32, 0, 0, 0], [0.25, 0.2, 0.1, -0.24], [0.22, -0.18, 0.06, -0.42], [0.17, 0.05, 0.2, -0.6]].map(([r, x, y, z]) => E(GEO.ball(), 'blob', c, r, r, r, x, y, z, 0, { b: 1.2 }))); g.userData.tick = (t) => g.children.forEach((m, k) => m.rotation.set(t * (2 + k), t * 1.5, 0)); return g; },
  vine: (c) => G(...[0, 1, 2, 3, 4].map((k) => M(cyl(0.05, 0.3, 5), solid(0x3a6a2a, c[0], 0.3), Math.sin(k * 1.3) * 0.1, 0, -k * 0.26, H)), M(cone(0.08, 0.3, 4), solid(0x3a6a2a, c[0], 0.6), 0, 0, 0.26, H)),
  web: (c) => G(M(new THREE.RingGeometry(0.44, 0.47, 8), halo(0xffffff, 0.8)), M(new THREE.RingGeometry(0.24, 0.26, 8), halo(0xffffff, 0.8)), ...[0, 1, 2, 3].map((k) => M(box(0.94, 0.012, 0.012), halo(c[0], 0.9), 0, 0, 0, 0, 0, k * 0.785))),
  bird: (c) => flyer(c, 1, false), bat: (c) => flyer(c, 1.3, false), butterfly: (c) => flyer(c, 0.8, true),
  wolf: (c) => beast(c, 'wolf'), tiger: (c) => beast(c, 'tiger'), bear: (c) => beast(c, 'bear'),
  shark: (c) => swimmer(c, true), fish: (c) => swimmer(c, false), serpent,
  tortoise: (c) => {                                        // a domed shell with plates, a head on a neck, four flippers, a tail
    const shell = solid(0x5a6a3a, c[0], 0.3), plate = lit(c[0], 1.0), skin = solid(0x8a9a5a, c[0], 0.2), g = new THREE.Group();
    const dome = M(new THREE.SphereGeometry(0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 0, 0); dome.scale.set(1, 0.75, 1.15); g.add(dome, ell(0.46, 0.06, 0.52, skin, 0, 0, 0));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.add(M(new THREE.TorusGeometry(0.11, 0.012, 4, 6), plate, Math.cos(a) * 0.26, 0.22, Math.sin(a) * 0.3, -1.1 - Math.sin(a) * 0.3, 0, Math.cos(a) * 0.5)); }
    g.add(M(new THREE.TorusGeometry(0.12, 0.014, 4, 6), plate, 0, 0.33, 0, -H));
    const head = joint(g, 0, 0.06, 0.5); head.add(ell(0.07, 0.07, 0.14, skin, 0, 0, 0.02), ell(0.09, 0.08, 0.1, skin, 0, 0.03, 0.14)); for (const x of [-1, 1]) head.add(M(sph(0.018, 6, 4), lit(c[0], 2.2), x * 0.06, 0.06, 0.2));
    const legs = [[0.34, 0.3], [-0.34, 0.3], [0.34, -0.3], [-0.34, -0.3]].map(([x, z]) => { const j = joint(g, x, -0.02, z); j.add(ell(0.11, 0.05, 0.08, skin, Math.sign(x) * 0.06, -0.04, 0)); return j; });
    g.add(M(cone(0.04, 0.12, 5), skin, 0, 0, -0.58, -H));
    inked(g);
    g.userData.tick = (t) => { legs.forEach((l, i) => { l.rotation.y = Math.sin(t * 6 + i * 1.6) * 0.4; }); head.rotation.x = Math.sin(t * 3) * 0.12; };
    return g;
  },
  bee: (c) => { const bodyM = solid(0xf0c020, 0xf0c020, 0.5), bandM = solid(0x1a1a1a), wingM = halo(0xe8f0ff, 0.4); const g = G(...[0, 1, 2, 3, 4].map(() => { const b = G(M(sph(0.13, 8, 6), bodyM), M(new THREE.TorusGeometry(0.125, 0.035, 5, 12), bandM), M(box(0.3, 0.01, 0.13), wingM, 0.13, 0.11, 0), M(box(0.3, 0.01, 0.13), wingM, -0.13, 0.11, 0)); b.children[0].scale.set(1, 1, 1.45); return b; })); g.userData.tick = (t) => g.children.forEach((b, k) => b.position.set(Math.sin(t * 9 + k * 1.3) * 0.45, Math.cos(t * 11 + k * 2.1) * 0.32, Math.sin(t * 7 + k) * 0.45)); return g; },      // bigger, striped, with wings, so a bee reads as a bee
  puppet: (c) => {                                          // a solid wooden puppet on strings: jointed limbs that jerk, a painted face, the cross above
    const wood = solid(0xb08050, c[0], 0.25), cloth = solid(c[2], c[0], 0.35), g = new THREE.Group(), body = joint(g, 0, 0, 0);
    body.add(M(box(0.26, 0.34, 0.16), cloth, 0, 0, 0), M(sph(0.11, 10, 8), wood, 0, 0.3, 0), M(sph(0.02, 6, 4), lit(c[0], 2), 0.04, 0.32, 0.1), M(sph(0.02, 6, 4), lit(c[0], 2), -0.04, 0.32, 0.1));
    const limbs = [[0.17, 0.14, 0.28], [-0.17, 0.14, 0.28], [0.08, -0.18, 0.34], [-0.08, -0.18, 0.34]].map(([x, y, L], i) => { const j = joint(body, x, y, 0); j.add(M(box(0.07, L, 0.07), i < 2 ? cloth : wood, 0, -L / 2, 0), M(sph(0.045, 6, 4), wood, 0, -L, 0)); return j; });
    const cross = joint(g, 0, 0.95, 0); cross.add(M(box(0.5, 0.03, 0.04), wood), M(box(0.04, 0.03, 0.4), wood));
    const str = new THREE.MeshBasicMaterial({ color: 0xf0f0f0, toneMapped: false });
    for (const [x, y] of [[0.2, 0.14], [-0.2, 0.14], [0, 0.4]]) g.add(M(box(0.006, 0.95 - y, 0.006), str, x, (0.95 + y) / 2, 0));
    inked(g, 1.1); g.scale.setScalar(1.5);
    g.userData.tick = (t) => { limbs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + i * 1.7) * (i < 2 ? 0.9 : 0.5); l.rotation.z = (i % 2 ? -1 : 1) * Math.abs(Math.sin(t * 6 + i)) * 0.3; }); body.rotation.z = Math.sin(t * 5) * 0.12; body.position.y = Math.abs(Math.sin(t * 9)) * 0.05; cross.rotation.z = Math.sin(t * 5) * 0.15; };
    return g;
  },
  slime: (c) => { const g = G(M(sph(0.4, 10, 8), new THREE.MeshStandardMaterial({ color: c[0], transparent: true, opacity: 0.8, roughness: 0.1, emissive: c[0], emissiveIntensity: 0.4 })), M(sph(0.06), solid(DARKC), 0.12, 0.1, 0.34), M(sph(0.06), solid(DARKC), -0.12, 0.1, 0.34)); g.userData.tick = (t) => { const s = 1 + Math.sin(t * 12) * 0.18; g.children[0].scale.set(1 / s, s * 0.8, 1 / s); }; return g; },
  spider: (c) => { const g = G(M(sph(0.22), solid(DARKC, c[0], 0.4)), M(sph(0.14), solid(DARKC, c[0], 0.4), 0, 0, 0.26), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => M(box(0.5, 0.03, 0.03), solid(DARKC), (k < 4 ? 0.3 : -0.3), -0.08, (k % 4) * 0.14 - 0.2, 0, 0, k < 4 ? -0.5 : 0.5))); return g; },
};
export const SHAPES = Object.keys(B);
// solid things carry the same ink outline as the fighters and the beasts
const INKED = new Set(['blade', 'boulder', 'crystal', 'iceshard', 'palm', 'fist', 'spear', 'hammer', 'gear', 'shield', 'disc', 'skull', 'bone', 'bell', 'bomb', 'flask', 'sword', 'shuriken', 'needle', 'dart', 'lantern', 'coin', 'spider', 'drone', 'vine', 'wheel', 'clockhand', 'sandspike']);
export function make(shape, col) { const g = (B[shape] || B.orb)(col); g.userData.shape = B[shape] ? shape : 'orb'; if (INKED.has(shape) && !g.userData.inked) { inked(g, 1.09); g.userData.inked = true; } return g; }
export { sickle };
export const CREATURES = new Set(['bird', 'bat', 'butterfly', 'wolf', 'tiger', 'bear', 'shark', 'fish', 'serpent', 'tortoise', 'bee', 'puppet', 'slime', 'spider', 'drone']);
export const GROUND = new Set(['wolf', 'tiger', 'bear', 'tortoise', 'slime', 'spider', 'wheel', 'puppet']);      // these run along the floor
