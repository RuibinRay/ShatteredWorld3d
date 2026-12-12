// shapes.js: the things skills throw, summon, drop and raise. One small builder per word of the vocabulary used in
// data/looks.json (written from the 2D game's own files). make(shape, col) returns a Group about 1 m across that faces +Z;
// group.userData.tick(time) moves its parts (wings beat, wheels roll, a serpent swims). col = [light, core, deep] hex.
import * as THREE from 'three';

const lit = (c, k = 1.35) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.color.multiplyScalar(k); return m; };
const halo = (c, o = 0.4) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const solid = (c, e = 0x000000, ei = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, flatShading: true, emissive: e, emissiveIntensity: ei, side: THREE.DoubleSide });
const M = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = !mat.transparent; return m; };
const G = (...kids) => { const g = new THREE.Group(); kids.forEach((k) => g.add(k)); return g; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), sph = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 6) => new THREE.ConeGeometry(r, h, n), cyl = (r, h, n = 8, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const ZZ = new THREE.Vector3(0, 0, 1), H = Math.PI / 2, STEEL = 0xd8dee8, DARKC = 0x22232b;
const glowBall = (c, r) => G(M(sph(r * 0.5), lit(0xffffff, 1.2)), M(sph(r, 12, 10), halo(c[0], 0.5)));
function quad(c, big, cat) {                                   // a four-legged beast: wolf, tiger, bear
  const s = big ? 1.35 : 1, body = solid(c[2], c[0], 0.35), g = G(M(box(0.34 * s, 0.34 * s, 0.9), body, 0, 0, 0), M(box(0.3 * s, 0.3 * s, 0.34), body, 0, 0.12, 0.6));
  g.add(M(cone(0.07, 0.16, 4), body, 0.1, 0.34, 0.6), M(cone(0.07, 0.16, 4), body, -0.1, 0.34, 0.6), M(box(0.16, 0.14, 0.22), body, 0, 0.04, 0.84));
  for (const x of [-0.07, 0.07]) g.add(M(sph(0.035, 6, 4), lit(c[0], 2), x, 0.18, 0.78));
  const legs = [[0.13, 0.32], [-0.13, 0.32], [0.13, -0.32], [-0.13, -0.32]].map(([x, z]) => { const h = new THREE.Group(); h.position.set(x * s, -0.12, z); h.add(M(box(0.1 * s, 0.4, 0.1 * s), body, 0, -0.2, 0)); g.add(h); return h; });
  const tail = M(cat ? cyl(0.03, 0.6, 5) : cone(0.08, 0.5, 5), body, 0, 0.1, -0.65, -H * 0.7); g.add(tail);
  g.userData.tick = (t) => { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 18 + (i % 3 ? Math.PI : 0)) * 0.9; }); g.position.y += 0; tail.rotation.z = Math.sin(t * 9) * 0.4; };
  return g;
}
function flyer(c, wide, bright) {                              // bird, bat, butterfly: a body and two beating wings
  const dark = bright ? lit(c[0], 1.2) : new THREE.MeshBasicMaterial({ color: c[2], side: THREE.DoubleSide }), g = G(M(cone(0.13, 0.6, 5), dark, 0, 0, 0, H), M(sph(0.06, 6, 4), lit(c[0], 2), 0, 0.02, 0.3));
  const wings = [1, -1].map((s) => { const geo = new THREE.PlaneGeometry(0.8 * wide, 0.34); geo.translate(0.4 * wide * s, 0, 0); const h = G(M(geo, new THREE.MeshBasicMaterial({ color: bright ? c[0] : c[2], side: THREE.DoubleSide, toneMapped: !bright }), 0, 0, 0, -H)); g.add(h); return h; });
  g.userData.tick = (t) => { const a = Math.sin(t * 26) * 0.9; wings[0].rotation.z = a; wings[1].rotation.z = -a; };
  return g;
}
function swimmer(c, sharp) {                                   // shark or fish
  const body = solid(sharp ? 0x5a7088 : c[2], c[0], 0.3), g = G(M(sph(0.3, 8, 6), body)); g.children[0].scale.set(0.7, 0.75, 2.2);
  g.add(M(cone(0.16, 0.42, 4), body, 0, 0.3, -0.05, -0.5), M(cone(0.09, 0.3, 4), body, 0.24, -0.05, 0.1, 0, 0, -1.2), M(cone(0.09, 0.3, 4), body, -0.24, -0.05, 0.1, 0, 0, 1.2));
  const tail = G(M(cone(0.2, 0.5, 4), body, 0, 0, -0.2, -H)); tail.position.z = -0.6; tail.scale.x = 0.3; g.add(tail);
  for (const x of [-0.1, 0.1]) g.add(M(sph(0.035, 6, 4), lit(c[0], 2), x, 0.08, 0.52));
  if (sharp) g.add(M(cone(0.16, 0.2, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, -0.08, 0.56, H));
  g.userData.tick = (t) => { tail.rotation.y = Math.sin(t * 16) * 0.6; g.children[0].rotation.y = Math.sin(t * 16 + 1) * 0.08; };
  return g;
}
function serpent(c) {                                          // a dragon or snake: a chain of beads that swims
  const body = solid(c[2], c[0], 0.5), g = new THREE.Group(), beads = [];
  for (let i = 0; i < 9; i++) { const m = M(sph(0.26 - i * 0.022, 8, 6), body, 0, 0, -i * 0.36); beads.push(m); g.add(m); if (i % 2 === 0 && i) g.add(M(cone(0.06, 0.24, 4), lit(c[0]), 0, 0.26 - i * 0.02, -i * 0.36)); }
  const head = G(M(box(0.4, 0.3, 0.56), body, 0, 0, 0.3), M(cone(0.05, 0.34, 4), lit(c[0]), 0.13, 0.26, 0.12, -0.5), M(cone(0.05, 0.34, 4), lit(c[0]), -0.13, 0.26, 0.12, -0.5), M(sph(0.05, 6, 4), lit(0xffffff, 2), 0.13, 0.1, 0.5), M(sph(0.05, 6, 4), lit(0xffffff, 2), -0.13, 0.1, 0.5)); g.add(head);
  g.userData.tick = (t) => { beads.forEach((b, i) => { b.position.x = Math.sin(t * 10 - i * 0.7) * 0.16 * (i / 4); b.position.y = Math.cos(t * 7 - i * 0.6) * 0.1 * (i / 4); }); };
  return g;
}
const spinZ = (g, s) => { g.userData.tick = (t) => { g.rotation.z = t * s; }; return g; };
const spinY = (g, s) => { g.userData.tick = (t) => { g.children.forEach((k) => { k.rotation.y = t * s; }); }; return g; };

const B = {
  orb: (c) => glowBall(c, 0.36),
  dart: (c) => G(M(cone(0.07, 0.7, 4), lit(c[0]), 0, 0, 0.1, H), M(sph(0.2), halo(c[0], 0.3))),
  needle: (c) => G(M(cone(0.03, 0.9, 4), lit(c[0], 1.6), 0, 0, 0, H)),
  blade: (c) => { const g = G(M(new THREE.RingGeometry(0.42, 0.55, 20, 1, -1.0, 2.0), halo(c[0], 0.9), 0, 0, 0, 0, H, 0)); g.children[0].material.color.multiplyScalar(1.3); return g; },
  sword: (c) => G(M(box(0.03, 0.12, 1.0), solid(STEEL, c[0], 0.8), 0, 0, 0.3), M(box(0.3, 0.05, 0.05), solid(c[2]), 0, 0, -0.22), M(box(0.05, 0.05, 0.24), solid(DARKC), 0, 0, -0.36), M(box(0.06, 0.2, 1.05), halo(c[0], 0.25), 0, 0, 0.3)),
  spear: (c) => G(M(cyl(0.025, 1.5, 5), solid(0x6a4a2c), 0, 0, -0.1, H), M(cone(0.08, 0.4, 5), solid(STEEL, c[0], 0.9), 0, 0, 0.82, H)),
  arrow: (c) => G(M(cyl(0.015, 0.9, 4), solid(0x6a4a2c), 0, 0, 0, H), M(cone(0.05, 0.18, 4), lit(c[0]), 0, 0, 0.52, H), M(box(0.14, 0.01, 0.16), lit(c[0]), 0, 0, -0.4), M(box(0.01, 0.14, 0.16), lit(c[0]), 0, 0, -0.4)),
  bullet: (c) => G(M(cyl(0.05, 0.3, 6), lit(c[0], 1.8), 0, 0, 0, H), M(sph(0.16), halo(c[0], 0.35))),
  shuriken: (c) => spinZ(G(...[0, 1, 2, 3].map((k) => M(cone(0.1, 0.5, 3), solid(STEEL, c[0], 0.7), Math.cos(k * H) * 0.22, Math.sin(k * H) * 0.22, 0, 0, 0, k * H - H)), M(cyl(0.1, 0.05, 8), solid(DARKC), 0, 0, 0, H)), 22),
  card: (c) => spinZ(G(M(box(0.34, 0.5, 0.01), lit(0xffffff, 1.1)), M(box(0.2, 0.3, 0.014), lit(c[0]))), 9),
  paper: (c) => spinZ(G(M(box(0.3, 0.6, 0.01), lit(0xfff4d8, 1.0)), M(box(0.06, 0.4, 0.014), lit(c[2]))), 3),
  feather: (c) => G(M(cone(0.1, 0.6, 3), new THREE.MeshBasicMaterial({ color: c[2] }), 0, 0, 0, H), M(cyl(0.01, 0.6, 3), lit(c[0]), 0, 0, 0, H)),
  petal: (c) => spinZ(G(M(sph(0.16, 6, 4), lit(c[0], 1.1))), 8),
  leaf: (c) => spinZ(G(M(sph(0.2, 6, 4), lit(c[0], 1.0))), 6),
  bone: () => spinZ(G(M(cyl(0.05, 0.6, 6), solid(0xe8e0d0)), M(sph(0.09), solid(0xe8e0d0), 0.05, 0.3, 0), M(sph(0.09), solid(0xe8e0d0), -0.05, 0.3, 0), M(sph(0.09), solid(0xe8e0d0), 0.05, -0.3, 0), M(sph(0.09), solid(0xe8e0d0), -0.05, -0.3, 0)), 12),
  boulder: (c) => spinZ(G(M(new THREE.IcosahedronGeometry(0.45, 0), solid(0x8a7a66, c[0], 0.15))), 5),
  crystal: (c) => G(M(new THREE.OctahedronGeometry(0.3), solid(c[0], c[0], 0.9), 0, 0, 0, H)),
  iceshard: (c) => G(M(cone(0.14, 0.9, 4), solid(0xd8f4ff, c[0], 0.7), 0, 0, 0, H), M(sph(0.26), halo(c[0], 0.25))),
  fireball: (c) => G(M(sph(0.2), lit(0xffffff, 1.2)), M(sph(0.36, 12, 10), halo(c[0], 0.55)), M(cone(0.3, 0.9, 8), halo(c[2], 0.35), 0, 0, -0.5, -H)),
  bubble: (c) => G(M(sph(0.4, 14, 10), new THREE.MeshStandardMaterial({ color: c[0], transparent: true, opacity: 0.45, roughness: 0.05, emissive: c[0], emissiveIntensity: 0.5 })), M(sph(0.08), lit(0xffffff), 0.14, 0.16, 0.2)),
  flask: (c) => spinZ(G(M(sph(0.22), solid(c[0], c[0], 0.9), 0, -0.08, 0), M(cyl(0.07, 0.24, 6), solid(0xd8dee8), 0, 0.2, 0), M(cyl(0.08, 0.06, 6), solid(0x6a4a2c), 0, 0.34, 0)), 7),
  bomb: (c) => G(M(sph(0.28), solid(DARKC)), M(cyl(0.03, 0.14, 4), solid(0x6a4a2c), 0, 0.3, 0), M(sph(0.07), lit(c[0], 2.4), 0, 0.4, 0)),
  skull: (c) => G(M(sph(0.26), solid(0xe8e0d0, c[0], 0.3)), M(box(0.26, 0.14, 0.22), solid(0xe8e0d0), 0, -0.22, 0.06), M(sph(0.07), lit(c[0], 2), 0.1, 0.02, 0.22), M(sph(0.07), lit(c[0], 2), -0.1, 0.02, 0.22)),
  note: (c) => G(M(sph(0.14), lit(c[0]), 0, -0.2, 0), M(box(0.03, 0.5, 0.03), lit(c[0]), 0.12, 0.05, 0), M(box(0.18, 0.08, 0.03), lit(c[0]), 0.2, 0.26, 0), M(sph(0.3), halo(c[0], 0.2))),
  bell: (c) => G(M(cone(0.3, 0.5, 10), solid(0xc8962a, c[0], 0.5), 0, 0, 0, 0), M(sph(0.07), solid(DARKC), 0, -0.3, 0), M(sph(0.5), halo(c[0], 0.15))),
  wheel: (c) => { const g = G(G(M(new THREE.TorusGeometry(0.42, 0.08, 6, 16), solid(c[2], c[0], 0.9), 0, 0, 0, 0, H, 0), M(box(0.04, 0.8, 0.04), lit(c[0])), M(box(0.04, 0.04, 0.8), lit(c[0])), M(sph(0.5), halo(c[0], 0.2)))); g.userData.tick = (t) => { g.children[0].rotation.x = t * 14; }; return g; },
  disc: (c) => spinY(G(G(M(cyl(0.4, 0.04, 14), solid(STEEL, c[0], 0.8)), M(new THREE.TorusGeometry(0.4, 0.03, 4, 16), lit(c[0]), 0, 0, 0, H))), 20),
  coin: () => spinY(G(G(M(cyl(0.16, 0.03, 12), solid(0xe8b830, 0xe8b830, 0.6), 0, 0, 0, 0, 0, H))), 16),
  fist: (c) => G(M(box(0.5, 0.46, 0.5), solid(c[2], c[0], 0.45), 0, 0, 0.2), M(box(0.52, 0.12, 0.2), solid(c[0], c[0], 0.6), 0, 0.12, 0.42), M(cyl(0.2, 0.6, 8), solid(c[2], c[0], 0.3), 0, 0, -0.3, H), M(sph(0.55), halo(c[0], 0.18), 0, 0, 0.2)),
  palm: (c) => G(M(box(0.5, 0.56, 0.12), halo(c[0], 0.75), 0, 0, 0), ...[-0.18, -0.06, 0.06, 0.18].map((x) => M(box(0.09, 0.34, 0.1), halo(c[0], 0.75), x, 0.42, 0)), M(box(0.1, 0.24, 0.1), halo(c[0], 0.75), 0.32, 0.05, 0, 0, 0, -0.6)),
  chain: (c) => G(...[0, 1, 2, 3].map((k) => M(new THREE.TorusGeometry(0.1, 0.03, 4, 8), solid(STEEL, c[0], 0.5), 0, 0, -k * 0.2, 0, k % 2 ? H : 0, 0)), M(cone(0.1, 0.3, 4), solid(STEEL, c[0], 0.8), 0, 0, 0.22, H)),
  ribbon: (c) => { const g = G(...[0, 1, 2, 3, 4].map((k) => M(box(0.02, 0.16, 0.3), lit(c[0], 1.1), 0, 0, -k * 0.28))); g.userData.tick = (t) => g.children.forEach((m, k) => { m.position.x = Math.sin(t * 12 - k * 0.9) * 0.14; m.rotation.z = Math.cos(t * 12 - k * 0.9) * 0.8; }); return g; },
  ink: () => G(M(sph(0.3), new THREE.MeshBasicMaterial({ color: 0x0c0c12 })), M(sph(0.18), new THREE.MeshBasicMaterial({ color: 0x0c0c12 }), 0.22, 0.12, -0.2), M(sph(0.14), new THREE.MeshBasicMaterial({ color: 0x0c0c12 }), -0.2, -0.1, -0.34)),
  eye: (c) => G(M(sph(0.32, 14, 10), lit(0xffffff, 1.0)), M(sph(0.17), lit(c[0], 1.5), 0, 0, 0.22), M(sph(0.08), new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, 0, 0.34), M(sph(0.5), halo(c[0], 0.2))),
  clock: (c) => { const g = G(M(cyl(0.42, 0.05, 20), solid(0xf4ecd8, c[0], 0.4), 0, 0, 0, H), M(new THREE.TorusGeometry(0.42, 0.04, 4, 20), solid(0xc8962a, c[0], 0.5)), M(box(0.03, 0.3, 0.02), solid(DARKC), 0, 0.14, 0.04), M(box(0.02, 0.2, 0.02), solid(DARKC), 0.08, 0.04, 0.04, 0, 0, -1.1)); g.userData.tick = (t) => { g.children[2].rotation.z = -t * 12; }; return g; },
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
  wave: (c) => G(M(new THREE.RingGeometry(0.5, 0.62, 20, 1, 0.3, 2.5), halo(c[0], 0.8), 0, -0.3, 0)),
  tornado: (c) => { const g = G(...[0, 1, 2, 3, 4].map((k) => M(new THREE.CylinderGeometry(0.2 + k * 0.14, 0.12 + k * 0.14, 0.34, 10, 1, true), halo(c[0], 0.4), 0, k * 0.34, 0))); g.userData.tick = (t) => g.children.forEach((m, k) => { m.rotation.y = t * (10 - k); m.position.x = Math.sin(t * 6 + k) * 0.06 * k; }); return g; },
  bolt: (c) => {                                             // a jagged bolt about 1.8 m long that re-forks every frame
    const segs = [0, 1, 2, 3, 4, 5].map(() => M(box(0.12, 0.12, 1), lit(c[0], 1.1))), glow = [0, 1, 2, 3, 4, 5].map(() => M(box(0.3, 0.3, 1), halo(c[0], 0.3)));      // in the hero's colour: a white core blooms into a block
    const g = G(...segs, ...glow), a = new THREE.Vector3(), b = new THREE.Vector3();
    const form = () => { let x = 0, y = 0; for (let i = 0; i < 6; i++) { a.set(x, y, -0.9 + i * 0.3); x = i === 5 ? 0 : (Math.random() - 0.5) * 0.55; y = i === 5 ? 0 : (Math.random() - 0.5) * 0.55; b.set(x, y, -0.6 + i * 0.3); for (const m of [segs[i], glow[i]]) { m.position.copy(a).lerp(b, 0.5); m.scale.z = a.distanceTo(b); m.quaternion.setFromUnitVectors(ZZ, b.clone().sub(a).normalize()); } } };
    g.userData.tick = form; form(); return g;
  },
  blackhole: (c) => {                                        // a black core, a rim of light round its edge, a disc of light spinning round it
    const core = M(sph(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: 0x030106 })), rim = M(sph(0.52, 20, 14), halo(c[0], 0.85)); rim.material.side = THREE.BackSide; rim.material.color.multiplyScalar(1.4);
    const disc = G(M(new THREE.RingGeometry(0.58, 1.05, 40), halo(c[0], 0.6)), M(new THREE.RingGeometry(0.5, 0.56, 40), halo(0xffffff, 0.8))); disc.rotation.x = -1.2;
    const g = G(rim, core, disc); core.renderOrder = 2; g.userData.tick = (t) => { disc.rotation.z = t * 3; }; return g;
  },
  beam: (c) => G(M(cyl(0.08, 1.2, 8), lit(0xffffff, 1.2), 0, 0, 0, H), M(cyl(0.2, 1.3, 8), halo(c[0], 0.4), 0, 0, 0, H)),
  flame: (c) => G(M(cone(0.22, 0.7, 7), halo(c[0], 0.8), 0, 0, -0.1, -H), M(sph(0.16), lit(0xffffff, 1.1), 0, 0, 0.12), M(cone(0.32, 1.0, 7), halo(c[2], 0.3), 0, 0, -0.3, -H)),
  smoke: (c) => G(M(sph(0.3), new THREE.MeshBasicMaterial({ color: c[2], transparent: true, opacity: 0.7 })), M(sph(0.22), new THREE.MeshBasicMaterial({ color: c[2], transparent: true, opacity: 0.6 }), 0.2, 0.1, -0.24), M(sph(0.2), new THREE.MeshBasicMaterial({ color: c[2], transparent: true, opacity: 0.5 }), -0.18, 0.06, -0.42)),
  vine: (c) => G(...[0, 1, 2, 3, 4].map((k) => M(cyl(0.05, 0.3, 5), solid(0x3a6a2a, c[0], 0.3), Math.sin(k * 1.3) * 0.1, 0, -k * 0.26, H)), M(cone(0.08, 0.3, 4), solid(0x3a6a2a, c[0], 0.6), 0, 0, 0.26, H)),
  web: (c) => G(M(new THREE.RingGeometry(0.44, 0.47, 8), halo(0xffffff, 0.8)), M(new THREE.RingGeometry(0.24, 0.26, 8), halo(0xffffff, 0.8)), ...[0, 1, 2, 3].map((k) => M(box(0.94, 0.012, 0.012), halo(c[0], 0.9), 0, 0, 0, 0, 0, k * 0.785))),
  bird: (c) => flyer(c, 1, false), bat: (c) => flyer(c, 1.3, false), butterfly: (c) => flyer(c, 0.8, true),
  wolf: (c) => quad(c, false, false), tiger: (c) => quad(c, false, true), bear: (c) => quad(c, true, false),
  shark: (c) => swimmer(c, true), fish: (c) => swimmer(c, false), serpent,
  tortoise: (c) => G(M(sph(0.45, 8, 6), solid(0x6a7a4a, c[0], 0.3), 0, 0.1, 0), M(box(0.2, 0.18, 0.26), solid(0x8a9a5a), 0, 0, 0.5), ...[[0.34, 0.26], [-0.34, 0.26], [0.34, -0.26], [-0.34, -0.26]].map(([x, z]) => M(box(0.16, 0.2, 0.16), solid(0x8a9a5a), x, -0.16, z))),
  bee: (c) => { const g = G(...[0, 1, 2, 3, 4].map(() => G(M(sph(0.08, 6, 4), solid(0xf0c020, 0xf0c020, 0.6)), M(box(0.18, 0.01, 0.08), halo(0xffffff, 0.6), 0, 0.06, 0)))); g.userData.tick = (t) => g.children.forEach((b, k) => b.position.set(Math.sin(t * 9 + k * 1.3) * 0.3, Math.cos(t * 11 + k * 2.1) * 0.22, Math.sin(t * 7 + k) * 0.3)); return g; },
  puppet: (c) => { const m = new THREE.MeshStandardMaterial({ color: c[2], transparent: true, opacity: 0.8, emissive: c[0], emissiveIntensity: 0.5 }); const g = G(M(box(0.3, 0.4, 0.18), m, 0, 0, 0), M(box(0.2, 0.2, 0.2), m, 0, 0.32, 0), M(box(0.1, 0.36, 0.1), m, 0.22, 0, 0.12, -1), M(box(0.1, 0.36, 0.1), m, -0.22, 0, 0.12, -1), M(box(0.11, 0.4, 0.11), m, 0.09, -0.4, -0.1, 0.5), M(box(0.11, 0.4, 0.11), m, -0.09, -0.4, 0.1, -0.5)); g.scale.setScalar(1.6); return g; },
  slime: (c) => { const g = G(M(sph(0.4, 10, 8), new THREE.MeshStandardMaterial({ color: c[0], transparent: true, opacity: 0.8, roughness: 0.1, emissive: c[0], emissiveIntensity: 0.4 })), M(sph(0.06), solid(DARKC), 0.12, 0.1, 0.34), M(sph(0.06), solid(DARKC), -0.12, 0.1, 0.34)); g.userData.tick = (t) => { const s = 1 + Math.sin(t * 12) * 0.18; g.children[0].scale.set(1 / s, s * 0.8, 1 / s); }; return g; },
  spider: (c) => { const g = G(M(sph(0.22), solid(DARKC, c[0], 0.4)), M(sph(0.14), solid(DARKC, c[0], 0.4), 0, 0, 0.26), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => M(box(0.5, 0.03, 0.03), solid(DARKC), (k < 4 ? 0.3 : -0.3), -0.08, (k % 4) * 0.14 - 0.2, 0, 0, k < 4 ? -0.5 : 0.5))); return g; },
};
export const SHAPES = Object.keys(B);
export function make(shape, col) { const g = (B[shape] || B.orb)(col); g.userData.shape = B[shape] ? shape : 'orb'; return g; }
export const CREATURES = new Set(['bird', 'bat', 'butterfly', 'wolf', 'tiger', 'bear', 'shark', 'fish', 'serpent', 'tortoise', 'bee', 'puppet', 'slime', 'spider', 'drone']);
export const GROUND = new Set(['wolf', 'tiger', 'bear', 'tortoise', 'slime', 'spider', 'wheel', 'puppet']);      // these run along the floor
