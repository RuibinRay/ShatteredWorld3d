// figure.js: a fighter built in code from the hero's two colours, with a weapon by fighting style, and posed by joint angles.
// The 2D game's heroes are simple two-colour sprites; this is the same idea in 3D. Faces +Z. Height about 1.85 m.
// Any rigged GLB can replace it later (see the wizard-controller skill); the game only calls setPose/update/attach points.
import * as THREE from 'three';

const D = Math.PI / 180;
const SKIN = 0xe0b088, DARK = 0x23242c, STEEL = 0xcfd6e2, WOOD = 0x6a4a2c;
const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.65, metalness: 0.05 }, o));
function box(w, h, d, m, x = 0, y = 0, z = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; return b; }
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// pose channels, in degrees. arms: [forward, out, elbow]; legs: [forward, knee, out]
export const POSES = {
  idle:   { hy: -0.06, twist: 28, bend: 6, head: -20, aL: [55, 12, 100], aR: [30, 14, 115], lL: [24, 28, 8], lR: [-20, 24, 8] },
  run1:   { hy: -0.08, bend: 28, aL: [-65, 14, 15], aR: [-70, 14, 15], lL: [55, 30, 0], lR: [-35, 75, 0] },
  run2:   { hy: -0.08, bend: 28, aL: [-70, 14, 15], aR: [-65, 14, 15], lL: [-35, 75, 0], lR: [55, 30, 0] },
  jump:   { bend: 8, aL: [20, 35, 40], aR: [20, 35, 40], lL: [60, 95, 6], lR: [25, 80, 6] },
  fall:   { bend: -6, aL: [60, 60, 30], aR: [60, 60, 30], lL: [20, 30, 12], lR: [-10, 40, 12] },
  guard:  { hy: -0.12, bend: 14, aL: [85, -28, 125], aR: [85, -28, 125], lL: [22, 32, 10], lR: [-24, 30, 10] },
  dash:   { hy: -0.16, bend: 48, aL: [-80, 18, 10], aR: [-80, 18, 10], lL: [60, 50, 0], lR: [-50, 40, 0] },
  hurt:   { bend: -24, head: 18, twist: -16, aL: [20, 50, 60], aR: [-10, 55, 50], lL: [10, 20, 8], lR: [-14, 26, 8] },
  air:    { bend: -30, head: 10, aL: [-30, 70, 30], aR: [-20, 75, 30], lL: [40, 50, 16], lR: [10, 60, 16] },
  down:   { pitch: -84, hy: -0.72, aL: [0, 70, 10], aR: [0, 70, 10], lL: [6, 8, 12], lR: [-4, 10, 12] },
  cast:   { hy: -0.05, twist: -24, bend: 6, aR: [92, 4, 6], aL: [40, 18, 95], lL: [-18, 20, 8], lR: [26, 30, 8] },
  cast2:  { hy: -0.08, bend: 10, aL: [86, -14, 14], aR: [86, -14, 14], lL: [22, 30, 14], lR: [-22, 28, 14] },
  castUp: { hy: 0.02, bend: -8, head: 14, aR: [172, 6, 6], aL: [30, 24, 70], lL: [6, 10, 10], lR: [-6, 10, 10] },
  charge: { hy: -0.16, bend: 12, aL: [14, 34, 70], aR: [14, 34, 70], lL: [0, 40, 26], lR: [0, 40, 26] },
  brace:  { hy: -0.1, twist: 40, bend: 8, aL: [70, -10, 120], aR: [10, 20, 60], lL: [26, 30, 8], lR: [-26, 26, 8] },
  win:    { head: 10, aR: [176, 10, 8], aL: [10, 20, 30], lL: [4, 6, 8], lR: [-4, 6, 8] },
  // attacks: wind-up (w) then strike (s); the game blends w -> s up to the hit frame and holds s after
  a1w: { twist: 38, bend: 8, aR: [-30, 30, 110], aL: [60, 14, 100], lL: [26, 30, 8], lR: [-22, 24, 8] },
  a1s: { twist: -42, bend: 12, hy: -0.06, aR: [92, 0, 4], aL: [20, 20, 110], lL: [-16, 22, 8], lR: [36, 34, 8] },
  a2w: { twist: -38, bend: 8, aL: [-30, 30, 110], aR: [60, 14, 100], lL: [-20, 24, 8], lR: [28, 30, 8] },
  a2s: { twist: 42, bend: 12, hy: -0.06, aL: [92, 0, 4], aR: [20, 20, 110], lL: [38, 34, 8], lR: [-18, 22, 8] },
  a3w: { twist: 30, bend: -6, aL: [40, 30, 90], aR: [20, 40, 90], lL: [10, 20, 8], lR: [-40, 100, 4] },
  a3s: { twist: -30, bend: -16, hy: 0.02, aL: [20, 50, 60], aR: [-20, 50, 50], lL: [-6, 14, 8], lR: [100, 4, 4] },
  a4w: { hy: 0.06, bend: -18, twist: 20, aR: [176, 10, 30], aL: [170, 10, 30], lL: [8, 14, 10], lR: [-10, 16, 10] },
  a4s: { hy: -0.2, bend: 40, twist: -10, aR: [50, -8, 10], aL: [50, -8, 10], lL: [40, 60, 10], lR: [-40, 50, 10] },
  s1w: { twist: 50, bend: 4, aR: [150, 30, 60], aL: [50, 10, 90], lL: [26, 30, 8], lR: [-22, 24, 8] },        // blade: down from the right shoulder
  s1s: { twist: -50, bend: 16, hy: -0.08, aR: [20, -40, 12], aL: [10, 30, 70], lL: [-16, 24, 8], lR: [38, 36, 8] },
  s2w: { twist: -50, bend: 10, aR: [10, -50, 30], aL: [30, 20, 80], lL: [-18, 24, 8], lR: [30, 30, 8] },       // back up from the left hip
  s2s: { twist: 46, bend: -4, hy: 0.02, aR: [140, 40, 10], aL: [10, 40, 60], lL: [34, 30, 8], lR: [-20, 22, 8] },
  s3w: { twist: 60, bend: 10, aR: [80, 70, 60], aL: [50, 10, 90], lL: [24, 28, 8], lR: [-22, 24, 8] },         // flat across
  s3s: { twist: -64, bend: 14, hy: -0.1, aR: [82, -50, 6], aL: [0, 40, 60], lL: [-20, 26, 8], lR: [40, 40, 8] },
  upw: { hy: -0.24, bend: 26, twist: 30, aR: [-20, 20, 100], aL: [50, 10, 100], lL: [30, 60, 10], lR: [-20, 60, 10] },   // launcher
  ups: { hy: 0.12, bend: -14, twist: -30, aR: [170, 4, 16], aL: [-20, 30, 40], lL: [-10, 10, 8], lR: [30, 50, 8] },
};

function weapon(kind, hi, fxc) {
  const g = new THREE.Group(), glow = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.25, metalness: 0.7, emissive: fxc, emissiveIntensity: 0.35 });
  const blade = (len, w, t) => { g.add(box(t, w, len, glow, 0, 0, len / 2 + 0.1)); g.add(box(0.03, 0.04, 0.22, mat(WOOD), 0, 0, -0.02)); g.add(box(0.14, 0.03, 0.03, mat(hi), 0, 0, 0.1)); };
  if (kind === 'blade') blade(0.95, 0.06, 0.02);
  else if (kind === 'great') blade(1.45, 0.18, 0.04);
  else if (kind === 'twin') blade(0.5, 0.05, 0.02);
  else if (kind === 'spear') { g.add(box(0.035, 0.035, 2.1, mat(WOOD), 0, 0, 0.5)); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 6), glow); tip.rotation.x = Math.PI / 2; tip.position.z = 1.7; g.add(tip); }
  else if (kind === 'hammer' || kind === 'club') { g.add(box(0.05, 0.05, 1.0, mat(WOOD), 0, 0, 0.4)); g.add(box(kind === 'hammer' ? 0.42 : 0.2, kind === 'hammer' ? 0.3 : 0.2, kind === 'hammer' ? 0.3 : 0.5, mat(kind === 'hammer' ? 0x6a6e78 : 0xe8e0d0), 0, 0, 0.95)); }
  else if (kind === 'claw') for (const x of [-0.04, 0, 0.04]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.3, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.22); g.add(c); }
  else if (kind === 'gun') { g.add(box(0.05, 0.1, 0.28, mat(0x30323a), 0, 0.02, 0.16)); g.add(box(0.04, 0.12, 0.05, mat(WOOD), 0, -0.06, 0.04)); }
  else if (kind === 'fan') { const f = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12, Math.PI * 0.2, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: hi, side: THREE.DoubleSide, roughness: 0.7 })); f.rotation.set(-Math.PI / 2, 0, 0); f.position.z = 0.05; f.castShadow = true; g.add(f); }
  else if (kind === 'sickle') { g.add(box(0.035, 0.035, 0.5, mat(WOOD), 0, 0, 0.2)); const s = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 4, 10, Math.PI), glow); s.position.set(0, 0.0, 0.45); s.rotation.y = Math.PI / 2; g.add(s); }
  else if (kind === 'shuriken') { for (let k = 0; k < 2; k++) { const b = box(0.02, 0.12, 0.9, glow, 0, 0, 0.3); b.rotation.x = k * Math.PI / 2; g.add(b); } }
  else if (kind === 'brush') { g.add(box(0.04, 0.04, 1.2, mat(WOOD), 0, 0, 0.4)); g.add(box(0.1, 0.1, 0.22, mat(0x15151a), 0, 0, 1.08)); }
  else if (kind === 'ribbon') { g.add(box(0.03, 0.03, 0.5, mat(WOOD), 0, 0, 0.2)); g.add(box(0.01, 0.1, 1.0, new THREE.MeshStandardMaterial({ color: hi, emissive: hi, emissiveIntensity: 0.3 }), 0, -0.1, 0.9)); }
  else if (kind === 'gauntlet') g.add(box(0.2, 0.2, 0.26, mat(0x70757f, { metalness: 0.6, roughness: 0.4 }), 0, 0, 0.02));
  return g;
}

export class Figure {
  constructor(hero) {
    const main = new THREE.Color(hero.color), hi = new THREE.Color(hero.colorHi), fxc = new THREE.Color(hero.fx[0]);
    const mMain = mat(main), mHi = mat(hi), mSkin = mat(SKIN), mDark = mat(DARK), mHair = mat(main.clone().multiplyScalar(0.35));
    this.root = new THREE.Group();
    this.tilt = grp(this.root);                                   // whole-body pitch (lying down) and height
    const hips = this.hips = grp(this.tilt, 0, 0.92, 0);
    hips.add(box(0.34, 0.18, 0.2, mDark, 0, 0, 0));
    hips.add(box(0.36, 0.07, 0.22, mHi, 0, 0.1, 0));                // the sash
    hips.add(box(0.1, 0.34, 0.02, mHi, 0.1, -0.14, 0.11));          // its tail
    const spine = this.spine = grp(hips, 0, 0.1, 0);
    spine.add(box(0.4, 0.46, 0.22, mMain, 0, 0.25, 0));
    spine.add(box(0.1, 0.44, 0.23, mHi, 0, 0.25, 0));               // a stripe down the chest and back
    spine.add(box(0.46, 0.08, 0.26, mHi, 0, 0.47, 0));              // shoulders
    const scarf = box(0.14, 0.5, 0.03, mHi, -0.08, 0.26, -0.15); scarf.rotation.x = -0.25; spine.add(scarf);
    const head = this.head = grp(spine, 0, 0.53, 0);
    head.add(box(0.23, 0.25, 0.23, mSkin, 0, 0.14, 0));
    head.add(box(0.25, 0.1, 0.25, mHair, 0, 0.26, -0.01));
    head.add(box(0.25, 0.14, 0.08, mHair, 0, 0.16, -0.1));
    head.add(box(0.24, 0.04, 0.24, mMain, 0, 0.2, 0.005));          // headband
    for (const x of [-0.055, 0.055]) head.add(box(0.035, 0.025, 0.01, mDark, x, 0.14, 0.118));
    const arm = (s) => {
      const sh = grp(spine, s * 0.27, 0.45, 0);
      sh.add(box(0.11, 0.3, 0.11, mMain, 0, -0.15, 0));
      const el = grp(sh, 0, -0.3, 0);
      el.add(box(0.1, 0.27, 0.1, mSkin, 0, -0.13, 0));
      el.add(box(0.115, 0.1, 0.115, mHi, 0, -0.2, 0));              // wrist wrap
      const hand = grp(el, 0, -0.31, 0);
      hand.add(box(0.1, 0.1, 0.1, mSkin));
      return { sh, el, hand };
    };
    const leg = (s) => {
      const th = grp(hips, s * 0.1, -0.04, 0);
      th.add(box(0.15, 0.44, 0.15, mDark, 0, -0.22, 0));
      const kn = grp(th, 0, -0.44, 0);
      kn.add(box(0.13, 0.4, 0.13, mDark, 0, -0.2, 0));
      kn.add(box(0.14, 0.14, 0.14, mHi, 0, -0.3, 0));               // shin wrap
      kn.add(box(0.13, 0.08, 0.25, mMain, 0, -0.42, 0.05));         // foot
      return { th, kn };
    };
    this.L = { ...arm(1), ...leg(1) }; this.R = { ...arm(-1), ...leg(-1) };
    this.kind = hero.weapon;
    if (hero.weapon !== 'none' && hero.weapon !== 'bow' && hero.weapon !== 'shield') { const w = weapon(hero.weapon, hi, fxc); this.R.hand.add(w); this.weapon = w; }
    if (hero.weapon === 'twin' || hero.weapon === 'claw' || hero.weapon === 'gauntlet') this.L.hand.add(weapon(hero.weapon, hi, fxc));
    if (hero.weapon === 'bow') { const b = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), mat(WOOD)); b.rotation.set(0, Math.PI / 2, Math.PI / 2); this.L.hand.add(b); }
    if (hero.weapon === 'shield') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 10), mat(0x8a909c, { metalness: 0.6, roughness: 0.4 })); s.rotation.z = Math.PI / 2; s.position.set(0.1, -0.1, 0); s.castShadow = true; this.L.el.add(s); s.add(box(0.06, 0.06, 0.5, mHi, 0, 0.03, 0)); }
    this.cur = {}; this.target = POSES.idle; this.rate = 14;
    this.bladed = ['blade', 'great', 'twin', 'spear', 'sickle', 'claw', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon'].includes(hero.weapon);
    this.snap(POSES.idle);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; this._apply(this.target, 1); }
  update(dt) { this._apply(this.target, Math.min(1, dt * this.rate)); }
  _apply(p, k) {
    const c = this.cur, ch = (key, i, v) => { const id = key + i; c[id] = (c[id] ?? v) + (v - (c[id] ?? v)) * k; return c[id]; };
    const s = (key, d = 0) => ch(key, '', p[key] ?? d), v = (key, i) => ch(key, i, (p[key] || [0, 0, 0])[i] || 0);
    this.tilt.position.y = s('hy'); this.tilt.rotation.x = s('pitch') * D;
    this.spine.rotation.set(s('bend') * D, s('twist') * D, 0);
    this.head.rotation.set(0, s('head') * D, 0);
    for (const [side, key, m] of [[this.L, 'L', 1], [this.R, 'R', -1]]) {
      side.sh.rotation.set(-v('a' + key, 0) * D, 0, m * v('a' + key, 1) * D);
      side.el.rotation.set(-v('a' + key, 2) * D, 0, 0);
      side.th.rotation.set(-v('l' + key, 0) * D, 0, m * v('l' + key, 2) * D);
      side.kn.rotation.set(v('l' + key, 1) * D, 0, 0);
    }
  }
  hand(right = true) { return (right ? this.R : this.L).hand.getWorldPosition(new THREE.Vector3()); }
  tint(color, amount) { this.root.traverse((o) => { if (o.isMesh && o.material.emissive) { o.material = o.userData.m0 || (o.userData.m0 = o.material); if (amount > 0) { o.material = o.userData.m1 || (o.userData.m1 = o.material.clone()); o.material.emissive.set(color); o.material.emissiveIntensity = amount; } } }); }
}
export const blend = (a, b, k) => { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[key] ?? (Array.isArray(b[key]) ? [0, 0, 0] : 0), y = b[key] ?? (Array.isArray(a[key]) ? [0, 0, 0] : 0); o[key] = Array.isArray(x) ? x.map((v, i) => v + ((y[i] || 0) - v) * k) : x + (y - x) * k; } return o; };
