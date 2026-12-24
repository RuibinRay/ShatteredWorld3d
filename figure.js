// figure.js: a fighter built in code, cel-shaded with an ink outline, and posed by joint angles. Faces +Z, about 1.8 m.
// Each hero's body comes from hero.look (data/looks.json, written from the 2D game's own files): skin, hair and its style,
// outfit, build, extras, and the cloth, trim and dark colours; the weapon comes from the fighting style.
// Rounded parts (capsules, spheres, tapered tubes), a head a little large, hands and feet a little large: the first figure
// was all boxes and read as a toy. Any rigged GLB can replace this later; the game only calls setPose / update / hand.
import * as THREE from 'three';
import { POSES, STANCES } from './poses.js';
export { POSES, STANCES };

const D = Math.PI / 180;
const SKIN = 0xe0b088, DARK = 0x2c2e3c, STEEL = 0xcfd6e2, WOOD = 0x6a4a2c;
const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
const INK = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
const mat = (c, o = {}) => { const { metalness, roughness, ...rest } = o; return new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: RAMP }, rest)); };       // three flat tones, like a cel
// a part: the mesh and, round it, the same shape a little bigger, drawn inside out in ink (the outline)
function part(geo, m, x = 0, y = 0, z = 0, line = 1.07) { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; if (line) { const o = new THREE.Mesh(geo, INK); o.scale.setScalar(line); b.add(o); } return b; }
function box(w, h, d, m, x = 0, y = 0, z = 0, line = 1.07) { return part(new THREE.BoxGeometry(w, h, d), m, x, y, z, line); }
const cap = (r, len, m, x = 0, y = 0, z = 0) => part(new THREE.CapsuleGeometry(r, len, 4, 10), m, x, y, z);
const ball = (r, m, x = 0, y = 0, z = 0, line = 1.07) => part(new THREE.SphereGeometry(r, 14, 10), m, x, y, z, line);
const tube = (rTop, rBot, h, m, x = 0, y = 0, z = 0, n = 12, open = false) => part(new THREE.CylinderGeometry(rTop, rBot, h, n, 1, open), m, x, y, z);
const coneP = (r, h, m, x = 0, y = 0, z = 0, n = 6) => part(new THREE.ConeGeometry(r, h, n), m, x, y, z);
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// the poses and the stances are data in poses.js

export function weapon(kind, hi, fxc) {
  const g = new THREE.Group(), glow = new THREE.MeshToonMaterial({ color: STEEL, gradientMap: RAMP, emissive: fxc, emissiveIntensity: 0.3 });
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
  // round 4: every weapon the roster carries (data/style.json)
  const rod = (len, r = 0.022, z0 = -0.2, m = mat(WOOD)) => { const c = part(new THREE.CylinderGeometry(r, r, len, 6), m, 0, 0, z0 + len / 2); c.rotation.x = Math.PI / 2; g.add(c); return c; };
  const steel = mat(0xaeb6c4);
  if (kind === 'katana') blade(1.0, 0.055, 0.018);
  else if (kind === 'greatsword') blade(1.5, 0.2, 0.045);
  else if (kind === 'rapier') { blade(1.05, 0.025, 0.02); g.add(part(new THREE.TorusGeometry(0.07, 0.012, 4, 10), mat(hi), 0, 0, 0.1, 0)); }
  else if (kind === 'stinger') { const st = coneP(0.065, 0.95, new THREE.MeshToonMaterial({ color: 0xffa020, gradientMap: RAMP, emissive: 0xff8a10, emissiveIntensity: 0.45 }), 0, 0, 0.6, 8); st.rotation.x = Math.PI / 2; g.add(st); for (let k = 0; k < 3; k++) g.add(box(0.12 - k * 0.025, 0.12 - k * 0.025, 0.035, mat(0x1a1a1a), 0, 0, 0.26 + k * 0.16)); g.add(box(0.03, 0.04, 0.22, mat(WOOD), 0, 0, -0.02)); }      // Apis: an amber stinger, banded black
  else if (kind === 'bonesword') { g.add(box(0.05, 0.13, 1.05, mat(0xece4d2), 0, 0, 0.62)); for (let k = 0; k < 4; k++) g.add(coneP(0.05, 0.14, mat(0xece4d2), 0, 0.1, 0.3 + k * 0.24, 4)); g.add(box(0.04, 0.05, 0.22, mat(0x3a2c24), 0, 0, -0.02)); }
  else if (kind === 'claws') for (const x of [-0.045, 0, 0.045]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.34, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.24); g.add(c); }
  else if (kind === 'twinguns') { g.add(box(0.05, 0.1, 0.28, mat(0x30323a), 0, 0.02, 0.16)); g.add(box(0.04, 0.12, 0.05, mat(WOOD), 0, -0.06, 0.04)); }
  else if (kind === 'staff') { rod(1.9, 0.024, -0.75); g.add(ball(0.075, glow, 0, 0, 1.2)); g.add(part(new THREE.TorusGeometry(0.11, 0.014, 4, 12), mat(hi), 0, 0, 1.2, 0)); }
  else if (kind === 'scythe') { rod(1.9, 0.024, -0.7); const b = part(new THREE.TorusGeometry(0.42, 0.03, 4, 12, Math.PI * 0.7), glow, 0, -0.38, 1.15, 0); b.rotation.set(0, Math.PI / 2, 0.3); g.add(b); }
  else if (kind === 'axe') { rod(1.0, 0.026, -0.15); g.add(box(0.03, 0.34, 0.3, steel, 0, 0.14, 0.74)); g.add(box(0.035, 0.1, 0.1, mat(hi), 0, -0.04, 0.74)); }
  else if (kind === 'whip' || kind === 'chain') { rod(0.3, 0.026, -0.1); for (let k = 0; k < 7; k++) g.add(ball(kind === 'chain' ? 0.035 : 0.022, kind === 'chain' ? steel : mat(hi), Math.sin(k * 0.9) * 0.07, -k * 0.035, 0.26 + k * 0.13, 1.1)); if (kind === 'chain') g.add(coneP(0.06, 0.18, glow, 0, -0.28, 1.2, 4)); }
  else if (kind === 'needles') for (const x of [-0.035, 0, 0.035]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.36, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.22); g.add(c); }
  else if (kind === 'cards') for (let k = -1; k <= 1; k++) { const c = box(0.11, 0.004, 0.17, mat(k ? 0xf6f2e6 : hi), k * 0.05, 0, 0.14, 1.06); c.rotation.y = -k * 0.3; g.add(c); }
  else if (kind === 'bell') { rod(0.3, 0.02, -0.1); const b = coneP(0.11, 0.2, mat(0xc8962a), 0, -0.06, 0.26, 10); b.rotation.x = 0; g.add(b); }
  else if (kind === 'flask') { g.add(ball(0.075, glow, 0, 0, 0.1)); g.add(tube(0.025, 0.025, 0.08, mat(0xd8dee8), 0, 0.08, 0.1, 6)); }
  else if (kind === 'wheel') { const w = part(new THREE.TorusGeometry(0.42, 0.045, 5, 16), glow, 0, 0, 0.5, 1.05); w.rotation.y = Math.PI / 2; g.add(w); g.add(box(0.03, 0.03, 0.84, mat(hi), 0, 0, 0.5)); g.add(box(0.03, 0.84, 0.03, mat(hi), 0, 0, 0.5)); }
  else if (kind === 'umbrella') { rod(1.0, 0.02, -0.15); const c = coneP(0.3, 0.3, mat(hi), 0, 0, 0.8, 10); c.rotation.x = Math.PI / 2; g.add(c); }
  else if (kind === 'tonfa') { g.add(box(0.045, 0.045, 0.6, mat(0x3a2c24), 0, 0.06, -0.12)); g.add(box(0.04, 0.12, 0.04, mat(0x3a2c24), 0, 0, 0.02)); }
  else if (kind === 'nunchaku') { g.add(box(0.04, 0.04, 0.34, mat(WOOD), 0, 0, 0.14)); g.add(box(0.04, 0.34, 0.04, mat(WOOD), 0, -0.22, 0.36)); g.add(ball(0.02, steel, 0, -0.03, 0.34, 0)); }
  else if (kind === 'mecharm') g.add(box(0.26, 0.26, 0.34, mat(0x70757f), 0, 0, 0.03)), g.add(box(0.1, 0.1, 0.12, glow, 0, 0.12, 0.05, 0));
  else if (kind === 'puppet') { g.add(box(0.3, 0.02, 0.03, mat(WOOD), 0, 0, 0.06)); g.add(box(0.03, 0.02, 0.3, mat(WOOD), 0, 0, 0.06)); }
  else if (kind === 'book') { g.add(box(0.2, 0.05, 0.26, mat(hi), 0, 0, 0.1)); g.add(box(0.18, 0.04, 0.24, mat(0xf4ecd8), 0.012, 0, 0.1, 0)); }
  else if (kind === 'lantern') { rod(0.22, 0.014, -0.02); g.add(box(0.13, 0.17, 0.13, glow, 0, -0.14, 0.22)); }
  else if (kind === 'mirror') { const m = tube(0.2, 0.2, 0.025, mat(0xdfeeff), 0, 0, 0.3, 14); m.rotation.z = Math.PI / 2; g.add(m); rod(0.2, 0.02, -0.05); }
  else if (kind === 'hourglass') { g.add(coneP(0.09, 0.16, glow, 0, 0.08, 0.1, 8)); const c = coneP(0.09, 0.16, glow, 0, -0.08, 0.1, 8); c.rotation.x = Math.PI; g.add(c); }
  else if (kind === 'dagger') blade(0.36, 0.045, 0.018);
  else if (kind === 'scabbard') g.add(box(0.035, 0.07, 0.9, mat(0x26202a), 0, 0, 0.2));
  return g;
}

function hair(head, style, mHair, mCloth, mTrim, mDark, r) {
  const top = (m = mHair, k = 1.1, tilt = -0.3) => { const c = part(new THREE.SphereGeometry(r * k, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), m, 0, 0.16, -0.008); c.rotation.x = tilt; head.add(c); return c; };
  const y = 0.16;
  if (style === 'bald') return;
  if (style === 'hood') { const h = part(new THREE.SphereGeometry(r * 1.22, 16, 12, Math.PI * 0.62, Math.PI * 1.76), mCloth, 0, y + 0.015, -0.012); h.material.side = THREE.DoubleSide; head.add(h); const pk = coneP(0.09, 0.22, mCloth, 0, y + 0.13, -0.19, 6); pk.rotation.x = -0.9; head.add(pk); const cowl = part(new THREE.CylinderGeometry(0.13, 0.27, 0.16, 12, 1, true), mCloth, 0, y - 0.19, -0.01, 1.04); cowl.material.side = THREE.DoubleSide; head.add(cowl); head.add(box(r * 1.5, 0.05, 0.03, mDark, 0, y + 0.1, r * 0.86, 0)); const brim = part(new THREE.TorusGeometry(r * 1.08, 0.035, 5, 14, Math.PI * 1.25), mCloth, 0, y + 0.02, r * 0.5, 1.05); brim.rotation.z = -Math.PI * 0.125; head.add(brim); for (const s of [-1, 1]) head.add(box(0.07, 0.3, 0.09, mCloth, s * r * 0.9, y - 0.16, r * 0.45)); return; }
  if (style === 'helmet') { top(mat(0x9aa2b0), 1.12, -0.1); head.add(box(0.03, 0.14, 0.26, mTrim, 0, y + 0.19, -0.02)); head.add(box(0.3, 0.05, 0.05, mat(0x9aa2b0), 0, y + 0.03, 0.14)); return; }
  top();
  head.add(box(r * 1.5, 0.05, 0.06, mHair, 0, y + 0.085, r * 0.82, 1.05));                                  // the fringe
  if (style === 'spiky') for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, s = coneP(0.05, 0.2, mHair, Math.cos(a) * 0.09, y + 0.15, Math.sin(a) * 0.09 - 0.02, 4); s.rotation.set(Math.sin(a) * 0.7 - 0.3, 0, -Math.cos(a) * 0.7); head.add(s); }
  else if (style === 'long') { const bk = part(new THREE.CylinderGeometry(r * 0.98, r * 0.7, 0.62, 10, 1, false, Math.PI * 0.5, Math.PI), mHair, 0, y - 0.24, -0.02); head.add(bk); for (const s of [-1, 1]) { head.add(box(0.05, 0.36, 0.08, mHair, s * r * 0.96, y - 0.1, 0.03)); const lock = box(0.06, 0.34, 0.05, mHair, s * r * 0.8, y - 0.36, r * 0.55); lock.rotation.z = s * 0.12; head.add(lock); } }
  else if (style === 'bob') { head.add(box(r * 2.05, 0.2, 0.1, mHair, 0, y - 0.03, -r * 0.8)); for (const s of [-1, 1]) head.add(box(0.05, 0.2, 0.2, mHair, s * r * 0.98, y - 0.02, -0.01)); }
  else if (style === 'ponytail') { head.add(ball(0.06, mTrim, 0, y + 0.13, -r * 0.95)); const t = coneP(0.085, 0.4, mHair, 0, y + 0.02, -r * 1.42, 6); t.rotation.x = Math.PI + 0.75; head.add(t); const t2 = coneP(0.07, 0.42, mHair, 0, y - 0.3, -r * 1.6, 6); t2.rotation.x = Math.PI + 0.12; head.add(t2); }
  else if (style === 'bun') head.add(ball(0.075, mHair, 0, y + 0.1, -r * 1.02));
  else if (style === 'topknot') { head.add(ball(0.06, mHair, 0, y + r * 1.12, -0.03)); head.add(box(0.13, 0.03, 0.03, mTrim, 0, y + r * 1.02, -0.03)); }
  else if (style === 'braid') { for (let k = 0; k < 8; k++) head.add(ball(0.062 - k * 0.004, mHair, Math.sin(k * 1.6) * 0.012, y - 0.02 - k * 0.085, -r * 1.02 - k * 0.012)); head.add(ball(0.035, mTrim, 0, y - 0.72, -r * 1.12)); for (const s of [-1, 1]) head.add(box(0.04, 0.2, 0.06, mHair, s * r * 0.95, y - 0.03, 0.04)); }
  else if (style === 'mohawk') for (let k = 0; k < 5; k++) { const s = coneP(0.04, 0.2, mTrim, 0, y + 0.17 - Math.abs(k - 2) * 0.012, 0.1 - k * 0.055, 4); head.add(s); }
  else if (style === 'hat') { head.add(tube(0.2, 0.2, 0.025, mCloth, 0, y + 0.1, 0, 14)); head.add(tube(0.12, 0.13, 0.11, mCloth, 0, y + 0.16, 0, 12)); head.add(tube(0.132, 0.132, 0.03, mTrim, 0, y + 0.125, 0, 12)); }
  else if (style === 'widehat') { const h = coneP(0.34, 0.16, mat(0xd8c48a), 0, y + 0.17, 0, 14); head.add(h); }
  else if (style === 'mask') head.add(box(r * 1.9, 0.1, 0.1, mDark, 0, y - 0.07, r * 0.62, 1.04));
  else if (style === 'horns') for (const s of [-1, 1]) { const h = coneP(0.035, 0.2, mat(0xe8e0d0), s * 0.1, y + 0.17, 0.02, 5); h.rotation.z = -s * 0.45; head.add(h); }
}

export class Figure {
  constructor(hero) {
    const L = hero.look || {}, fxc = new THREE.Color(hero.fx[0]), ex = new Set(L.extras || []), outfit = L.outfit || 'gi', fem = L.gender === 'f';
    const skinC = new THREE.Color(L.skin || SKIN), hairC = new THREE.Color(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3)), lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
    if (lum(skinC) < 0.1 || Math.hypot(skinC.r - hairC.r, skinC.g - hairC.g, skinC.b - hairC.b) < 0.12) skinC.lerp(new THREE.Color(SKIN), 0.6);      // a face must not be the colour of the hair, nor black
    const mCloth = mat(L.cloth || hero.color), mTrim = mat(L.trim || hero.colorHi), mSkin = mat(skinC), mDark = mat(L.dark || DARK), mHair = mat(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3));
    const mEye = new THREE.MeshBasicMaterial({ color: 0x17141c }), mWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bare = outfit === 'bare', sleeves = !['vest', 'bare', 'gi'].includes(outfit), skirt = ['robe', 'kimono', 'dress', 'coat', 'cloak'].includes(outfit), mTop = bare ? mSkin : mCloth;
    const sw = fem ? 0.21 : 0.245;                                 // half the shoulder width
    this.root = new THREE.Group();
    this.tilt = grp(this.root);
    const b = { slim: [0.86, 1.02, 0.86], heavy: [1.38, 1.0, 1.32], small: [0.84, 0.8, 0.84], tall: [1.04, 1.14, 1.04] }[L.build] || [1, 1, 1];      // body types that read apart at a glance
    this.root.scale.set(...b);
    const hips = this.hips = grp(this.tilt, 0, 0.9, 0);
    const pel = tube(0.15, fem ? 0.165 : 0.15, 0.17, mDark, 0, 0, 0); pel.scale.z = 0.72; hips.add(pel);
    const belt = tube(0.158, 0.158, 0.06, mTrim, 0, 0.08, 0); belt.scale.z = 0.74; hips.add(belt);
    if (ex.has('sash') || outfit === 'gi' || outfit === 'kimono') hips.add(box(0.07, 0.3, 0.02, mTrim, 0.09, -0.1, 0.115));
    if (skirt) { const open = outfit === 'coat' || outfit === 'cloak'; const sk = part(new THREE.CylinderGeometry(0.17, outfit === 'dress' ? 0.3 : 0.25, outfit === 'dress' ? 0.42 : 0.6, 12, 1, true, open ? Math.PI * 0.62 : 0, open ? Math.PI * 1.76 : Math.PI * 2), mCloth, 0, outfit === 'dress' ? -0.2 : -0.3, 0, 1.04); sk.material.side = THREE.DoubleSide; sk.scale.z = 0.78; hips.add(sk); }
    if (ex.has('tail')) { const t = coneP(0.06, 0.6, mHair, 0, -0.1, -0.3, 5); t.rotation.x = -2.2; hips.add(t); }
    const spine = this.spine = grp(hips, 0, 0.1, 0);
    const torso = tube(sw - 0.045, 0.14, 0.44, mTop, 0, 0.23, 0); torso.scale.z = fem ? 0.66 : 0.62; spine.add(torso);
    const fz = 0.118 * (fem ? 1.05 : 1);
    if (['gi', 'kimono', 'robe'].includes(outfit)) for (const s of [-1, 1]) { const lap = box(0.05, 0.36, 0.02, mTrim, s * 0.045, 0.27, fz, 1.03); lap.rotation.z = -s * 0.26; spine.add(lap); }     // crossed lapels
    if (['coat', 'jacket', 'cloak'].includes(outfit)) { for (const s of [-1, 1]) { const col = box(0.1, 0.11, 0.03, mCloth, s * 0.075, 0.45, 0.06); col.rotation.set(-0.3, 0, -s * 0.5); spine.add(col); } spine.add(box(0.012, 0.36, 0.012, mDark, 0, 0.22, fz + 0.004, 0)); for (let k = 0; k < 3; k++) spine.add(ball(0.014, mTrim, 0.03, 0.34 - k * 0.1, fz + 0.006, 0)); }
    if (outfit === 'vest') { spine.add(box(0.11, 0.4, 0.012, mSkin, 0, 0.25, fz, 0)); for (const s of [-1, 1]) spine.add(box(0.02, 0.4, 0.016, mTrim, s * 0.06, 0.25, fz + 0.004, 0)); }
    if (outfit === 'suit') { spine.add(box(0.12, 0.2, 0.012, mat(0xf2efe8), 0, 0.36, fz, 0)); spine.add(box(0.03, 0.22, 0.014, mTrim, 0, 0.33, fz + 0.006, 0)); }
    if (outfit === 'dress' || outfit === 'robe') spine.add(tube(0.15, 0.16, 0.06, mTrim, 0, 0.04, 0, 12));
    if (outfit === 'armor') { const pl = tube(sw - 0.03, 0.15, 0.3, mat(0x9aa2b0), 0, 0.3, 0.01); pl.scale.z = 0.7; spine.add(pl); spine.add(box(0.08, 0.26, 0.03, mTrim, 0, 0.3, 0.125)); }
    if (outfit === 'suit' || outfit === 'jacket') spine.add(box(0.035, 0.26, 0.02, mTrim, 0, 0.24, 0.128, 1.03));
    spine.add(tube(0.05, 0.055, 0.08, mSkin, 0, 0.475, 0, 8));                                      // the neck
    for (const s of [-1, 1]) spine.add(ball(outfit === 'armor' || ex.has('shoulderpads') || ex.has('pauldron') ? 0.105 : 0.075, outfit === 'armor' || ex.has('shoulderpads') || ex.has('pauldron') ? mTrim : mTop, s * sw, 0.42, 0));
    if (ex.has('scarf')) { const sc = tube(0.085, 0.095, 0.07, mTrim, 0, 0.46, 0, 10); spine.add(sc); const tl = box(0.1, 0.44, 0.025, mTrim, -0.07, 0.24, -0.15); tl.rotation.x = -0.3; spine.add(tl); }
    if (ex.has('cape') || outfit === 'cloak') { const cp = box(sw * 2.1, 0.86, 0.025, ex.has('cape') ? mTrim : mCloth, 0, 0.0, -0.17); cp.rotation.x = -0.14; spine.add(cp); }
    if (ex.has('quiver')) { const q = tube(0.05, 0.05, 0.4, mat(0x6a4a2c), 0.08, 0.3, -0.14, 6); q.rotation.z = 0.4; spine.add(q); }
    if (ex.has('backpack')) spine.add(box(0.26, 0.3, 0.12, mDark, 0, 0.26, -0.18));
    if (ex.has('wings')) for (const s of [-1, 1]) { const w = box(0.5, 0.26, 0.02, mTrim, s * 0.36, 0.36, -0.16); w.rotation.set(0, s * 0.5, s * 0.5); spine.add(w); }
    const head = this.head = grp(spine, 0, 0.5, 0), r = 0.162;
    const skull = ball(r, mSkin, 0, 0.16, 0); skull.scale.set(1, 1.03, 0.98); head.add(skull);
    for (const s of [-1, 1]) {                                     // the face: eyes with a light in them, brows that mean it
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mEye); eye.scale.set(0.9, 1.25, 0.4); eye.position.set(s * 0.058, 0.165, r * 0.93); head.add(eye);
      const li = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), mWhite); li.position.set(s * 0.058 + 0.01, 0.18, r * 0.97); head.add(li);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.012), mEye); brow.position.set(s * 0.058, 0.212, r * 0.93); brow.rotation.z = -s * 0.32; head.add(brow);
    }
    hair(head, L.hairStyle || 'short', mHair, mCloth, mTrim, mDark, r);
    if (hero.melee === 'claw') for (const s of [-1, 1]) { const ear = coneP(0.055, 0.15, L.hairStyle === 'hood' ? mCloth : mHair, s * 0.09, 0.33, -0.02, 4); ear.rotation.z = -s * 0.25; head.add(ear); }
    if (hero.style === 'feather') { const beak = coneP(0.035, 0.13, mat(0x2a2a30), 0, 0.19, r * 1.2, 4); beak.rotation.x = Math.PI / 2 + 0.4; head.add(beak); for (let k = -2; k <= 2; k++) { const fe = box(0.07, 0.34, 0.02, mat(0x16141c), k * 0.085, 0.14, -0.2); fe.rotation.set(-0.35, 0, k * 0.16); spine.add(fe); } }
    if (L.build === 'heavy' && outfit !== 'armor') { const belly = ball(0.21, mTop, 0, 0.13, 0.06); belly.scale.set(1.05, 0.95, 0.9); spine.add(belly); }
    if (ex.has('headband')) { const hb = tube(r * 1.03, r * 1.03, 0.035, mTrim, 0, 0.22, 0, 14); hb.scale.z = 0.98; head.add(hb); const t = box(0.035, 0.24, 0.012, mTrim, 0.05, 0.12, -r * 1.06); t.rotation.x = -0.4; head.add(t); }
    if (ex.has('beard')) head.add(box(0.14, 0.09, 0.06, mHair, 0, 0.045, r * 0.66, 1.04));
    if (ex.has('goggles')) for (const s of [-1, 1]) head.add(part(new THREE.TorusGeometry(0.035, 0.012, 5, 10), mDark, s * 0.058, 0.25, r * 0.86, 0));
    if (ex.has('glasses')) for (const s of [-1, 1]) head.add(part(new THREE.TorusGeometry(0.036, 0.007, 4, 10), mDark, s * 0.058, 0.165, r * 0.98, 0));
    if (ex.has('eyepatch')) head.add(box(0.07, 0.06, 0.012, mDark, 0.058, 0.165, r * 0.97, 0));
    if (ex.has('facepaint')) for (const s of [-1, 1]) head.add(box(0.012, 0.05, 0.008, mTrim, s * 0.1, 0.12, r * 0.86, 0));
    if (ex.has('earrings')) for (const s of [-1, 1]) head.add(ball(0.014, mat(0xe8b830), s * r * 0.98, 0.1, 0, 0));
    const arm = (s) => {
      const sh = grp(spine, s * sw, 0.42, 0);
      sh.add(cap(0.058, 0.2, sleeves || outfit === 'gi' ? mTop : mSkin, 0, -0.15, 0));
      const el = grp(sh, 0, -0.3, 0);
      el.add(cap(0.05, 0.19, sleeves && outfit !== 'jacket' ? mTop : mSkin, 0, -0.13, 0));
      if (outfit === 'kimono' || outfit === 'robe') { const sl = part(new THREE.CylinderGeometry(0.07, 0.13, 0.26, 8, 1, true), mCloth, 0, -0.13, 0, 1.04); sl.material.side = THREE.DoubleSide; el.add(sl); }
      if (ex.has('bandages') || ex.has('gloves') || outfit === 'gi' || outfit === 'vest') el.add(tube(0.058, 0.055, 0.1, ex.has('gloves') ? mDark : mTrim, 0, -0.21, 0, 8));
      const hand = grp(el, 0, -0.31, 0);
      hand.add(ball(0.062, ex.has('gloves') ? mDark : mSkin));
      return { sh, el, hand };
    };
    const leg = (s) => {
      const th = grp(hips, s * 0.095, -0.04, 0);
      th.add(cap(0.078, 0.28, outfit === 'dress' ? mSkin : mDark, 0, -0.21, 0));
      const kn = grp(th, 0, -0.44, 0);
      kn.add(cap(0.062, 0.26, outfit === 'dress' ? mSkin : mDark, 0, -0.19, 0));
      kn.add(tube(0.07, 0.066, 0.15, mTrim, 0, -0.3, 0, 8));                                       // the boot's cuff
      const foot = cap(0.062, 0.14, mCloth, 0, -0.415, 0.055); foot.rotation.x = Math.PI / 2; kn.add(foot);
      return { th, kn };
    };
    this.L = { ...arm(1), ...leg(1) }; this.R = { ...arm(-1), ...leg(-1) };
    const hi = new THREE.Color(L.weaponColor || L.trim || hero.colorHi);
    const wp = hero.weapon, off = hero.offhand || 'none', two = ['twin', 'claw', 'claws', 'gauntlet', 'twinguns', 'tonfa', 'needles'].includes(wp);
    this.kind = wp;
    if (!['none', 'bow', 'shield', 'kite'].includes(wp)) { const w = weapon(wp, hi, fxc); this.R.hand.add(w); this.weapon = w; }
    if (two) this.L.hand.add(weapon(wp, hi, fxc));
    if (wp === 'bow') { const bw = part(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), mat(WOOD), 0, 0, 0, 0); bw.rotation.set(0, Math.PI / 2, Math.PI / 2); this.L.hand.add(bw); }
    if (wp === 'shield' || off === 'shield') { const sd = tube(0.42, 0.42, 0.05, mat(0x8a909c), 0.1, -0.1, 0, 10); sd.rotation.z = Math.PI / 2; this.L.el.add(sd); sd.add(box(0.06, 0.06, 0.5, mTrim, 0, 0.03, 0, 0)); }
    if (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) this.L.hand.add(weapon(off, hi, fxc));
    if (off === 'scabbard' || hero.melee === 'iai') { const sc = weapon('scabbard', hi, fxc); sc.position.set(0.17, 0.02, -0.1); sc.rotation.set(0.5, Math.PI, 0); hips.add(sc); }
    this.cur = {}; this.target = POSES.idle; this.rate = 14;
    this.bladed = ['blade', 'katana', 'great', 'greatsword', 'twin', 'spear', 'sickle', 'claw', 'claws', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon', 'staff', 'scythe', 'axe', 'whip', 'chain', 'rapier', 'stinger', 'tonfa', 'nunchaku', 'bonesword', 'umbrella', 'wheel'].includes(wp);
    this.stance = stanceFor(hero); this.run = runFor(hero); this.win = winFor(hero);
    this.snap(this.stance);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; this._apply(this.target, 1); }
  update(dt) { this._apply(this.target, Math.min(1, dt * this.rate)); }
  _apply(p, k) {
    const c = this.cur, ch = (key, i, v) => { const id = key + i; c[id] = (c[id] ?? v) + (v - (c[id] ?? v)) * k; return c[id]; };
    const s = (key, d = 0) => ch(key, '', p[key] ?? d), v = (key, i) => ch(key, i, (p[key] || [0, 0, 0])[i] || 0);
    this.tilt.position.y = s('hy'); this.tilt.rotation.set(s('pitch') * D, s('yaw') * D, s('lean') * D);
    this.spine.rotation.set(s('bend') * D, s('twist') * D, 0);
    this.head.rotation.set(0, s('head') * D, 0);
    for (const [side, key, m] of [[this.L, 'L', 1], [this.R, 'R', -1]]) {
      side.sh.rotation.set(-v('a' + key, 0) * D, 0, m * v('a' + key, 1) * D);
      side.el.rotation.set(-v('a' + key, 2) * D, 0, 0);
      side.th.rotation.set(-v('l' + key, 0) * D, 0, m * v('l' + key, 2) * D);
      side.kn.rotation.set(v('l' + key, 1) * D, 0, 0);
    }
  }
  unspin() { if ((this.cur.yaw || 0) > 180) this.cur.yaw -= 360; if ((this.cur.pitch || 0) < -180) this.cur.pitch += 360; }                // after a full turn or a flip, do not turn back
  hand(right = true) { return (right ? this.R : this.L).hand.getWorldPosition(new THREE.Vector3()); }
  tint(color, amount) { this.root.traverse((o) => { if (o.isMesh && o.material.emissive) { o.material = o.userData.m0 || (o.userData.m0 = o.material); if (amount > 0) { o.material = o.userData.m1 || (o.userData.m1 = o.material.clone()); o.material.emissive.set(color); o.material.emissiveIntensity = amount; } } }); }
}
// the stance a hero stands in: the one their data names, made particular by how they fight
const STANCE_BY = { fighter: { brawl: 'brawl', palm: 'palm', kick: 'kick' }, casual: { gun: 'gun', throw: 'thrower', spear: 'staff', brawl: 'brawl', palm: 'palm' }, caster: { spear: 'staff' }, sword: { spear: 'spear' }, dancer: { twin: 'twin', kick: 'kick' } };
const STANCE_OF = { bando: 'reach', tarek: 'blades', sable: 'blades', vega: 'orb', orin: 'spear' };
const stand = (hero) => STANCE_OF[hero.id] ? STANCES[STANCE_OF[hero.id]] : hero.weapon === 'bow' ? STANCES.bow : hero.weapon === 'rapier' || hero.weapon === 'stinger' ? STANCES.fence : STANCES[(STANCE_BY[hero.stance] || {})[hero.melee] || (hero.stance === 'casual' && hero.weapon && hero.weapon !== 'none' ? 'casualArmed' : hero.stance)] || POSES.idle;
// under a cloak the feet stay closer: in the wide stances a knee stood out through the cloth
const closer = (P) => ({ ...P, hy: (P.hy || 0) * 0.45, lL: P.lL.map((v) => v * 0.55), lR: P.lR.map((v) => v * 0.55) }), CLOAKED = {};
export const stanceFor = (hero) => { const P = stand(hero); return hero.look && hero.look.outfit === 'cloak' && P.lL && P.lR ? (CLOAKED[hero.id] ||= closer(P)) : P; };
// ───────── runs (round 25, Ray: "unique running for each, don't have to look like ninja") ─────────
// A run is two poses the body swings between (left foot forward, right foot forward), made by one of the gaits below
// from a few numbers, plus how fast the legs turn over (rate), how much the hips bounce (bob) and how far the body
// rocks from side to side (sway). RUN_OF gives every hero a gait and their own numbers, so no two run alike.
// k = 1: left foot forward. legs(k, forward, back, front knee, back knee, out); pump: arms swinging against the legs.
const legs = (k, f, b, kf, kb, out = 0) => ({ lL: k > 0 ? [f, kf, out] : [-b, kb, out], lR: k > 0 ? [-b, kb, out] : [f, kf, out] });
const pump = (k, amp, el, out = 10, back = 0.8) => ({ aR: k > 0 ? [amp, out, el] : [-amp * back, out, el * 0.9], aL: k > 0 ? [-amp * back, out, el * 0.9] : [amp, out, el] });
const oneArm = (k, amp, el, out = 10) => (k > 0 ? [-amp * 0.8, out, el * 0.9] : [amp, out, el]);          // the left arm alone, when the right one carries something
const GAITS = {
  // a sprinter: leaning in, elbows square, arms driving
  sprint: (k, o) => ({ hy: -0.07, bend: o.lean ?? 24, twist: k * (o.tw ?? 16), head: -k * 8, ...legs(k, o.st ?? 58, 38, o.kf ?? 28, 82), ...pump(k, o.amp ?? 56, o.el ?? 96) }),
  // the ninja run, both arms trailing: kept for the real ninja only
  ninja: (k, o) => ({ hy: -0.08, bend: o.lean ?? 28, twist: k * 8, aL: [-65 - k * 5, 16, 18], aR: o.blade ? [-56 + k * 5, 20, 16] : [-68 + k * 5, 14, 15], wR: o.blade ? 88 : 0, ...legs(k, 58, 38, 30, 82) }),
  // an easy jog, upright
  jog: (k, o) => ({ hy: -0.05, bend: o.lean ?? 12, twist: k * 12, head: -k * 6, ...legs(k, o.st ?? 46, 30, 30, 70), ...pump(k, o.amp ?? 38, o.el ?? 88) }),
  // a swordsman: the blade held low and back in the right hand, the left hand forward for balance
  samurai: (k, o) => ({ hy: -0.15, bend: o.lean ?? 30, twist: -16 + k * 8, aR: [-58 + k * 6, 24, 14], wR: 92, aL: k > 0 ? [8, -6, 84] : [40, -10, 66], ...legs(k, 56, 36, 34, 80) }),
  // quick-draw: very low, the right hand at the hilt, the left on the sheath
  iai: (k, o) => ({ hy: -0.2, bend: 38, twist: 40 + k * 6, sheath: true, aR: [36 + k * 4, -50, 66], rR: 84, wR: 6, aL: [-40 - k * 4, 16, 44], ...legs(k, 56, 36, 40, 70) }),
  // a great weapon carried on the shoulder, the free arm working
  shoulder: (k, o) => ({ hy: -0.08, bend: Math.min(o.lean ?? 18, 20), twist: k * 8 - 6, aR: [34 + k * 3, 12, 128], wR: -14, one: true, aL: oneArm(k, o.amp ?? 38, 78, 12), ...legs(k, o.st ?? 46, 30, 34, 70, 4) }),
  // a great blade dragged behind, the body turned and thrown forward
  drag: (k, o) => ({ hy: -0.1, bend: o.lean ?? 20, twist: -22 + k * 8, aR: [-54 + k * 3, 20, 16], wR: 90, one: true, aL: oneArm(k, 40, 76, 12), ...legs(k, 54, 34, 32, 78) }),
  // a spear held level in both hands at the hip
  spear: (k, o) => ({ hy: -0.1, bend: o.lean ?? 16, twist: -36 + k * 4, aR: [-12, 13, 46], wR: 22, aL: [66, -18, 34], ...legs(k, 52, 34, 30, 78) }),
  // a staff carried upright in the right hand
  staff: (k, o) => ({ hy: -0.03, bend: o.lean ?? 12, twist: k * 8 + 2, aR: [36 + k * 5, 18, 64], wR: 4, one: true, aL: oneArm(k, 30, 62, 10), ...legs(k, 44, 28, 28, 66) }),
  // not running at all: carried over the ground, legs trailing, hands open at the sides
  float: (k, o) => ({ hy: o.hy ?? 0.1, bend: o.lean ?? 18, twist: k * 4, aL: [-22 - k * 4, 30, 22], aR: [-22 + k * 4, 30, 22], lL: [-6 + k * 7, 34 + k * 6, 5], lR: [-18 - k * 7, 44 - k * 6, 5] }),
  // small quick steps under a still body, arms folded
  glide: (k, o) => ({ hy: -0.02, bend: o.lean ?? 8, twist: k * 4, aL: [34, -8, 112], tL: 62, aR: [30, -6, 104], tR: 66, ...legs(k, o.st ?? 26, 18, 22, 40) }),
  // a boxer: fists by the chin, shoulders rolling
  boxer: (k, o) => ({ hy: -0.08, bend: o.lean ?? 16, twist: k * 14, head: -k * 10, aL: [80 + k * 6, -22, 120], aR: [78 - k * 6, -22, 124], ...legs(k, o.st ?? 44, 28, 32, 66) }),
  // a heavy man: short stomping steps, elbows out
  stomp: (k, o) => ({ hy: -0.1, bend: o.lean ?? 14, twist: k * 12, ...legs(k, o.st ?? 42, 26, 40, 56, 10), ...pump(k, o.amp ?? 30, 72, 34) }),
  // on all fours, nearly: hands reaching for the ground in turn
  beast: (k, o) => ({ hy: o.hy ?? -0.2, bend: o.lean ?? 56, twist: k * 12, head: o.head ?? -6, aL: k > 0 ? [92, 16, 22] : [-34, 22, 46], aR: k > 0 ? [-34, 22, 46] : [92, 16, 22], ...legs(k, 74, 46, 52, 92, 4) }),
  // a bear's charge: bent double, arms wide to grab
  bear: (k, o) => ({ hy: -0.16, bend: o.lean ?? 28, twist: k * 10, aL: [60 - k * 16, 44, 50], aR: [60 + k * 16, 44, 50], ...legs(k, 50, 30, 44, 70, 10) }),
  // a dancer: long leaps, arms carried out to the sides
  dancer: (k, o) => ({ hy: 0, bend: o.lean ?? -2, twist: k * 14, head: -k * 8, aL: [-18 - k * 34, 62, 18], aR: [o.fan ? 60 : -18 + k * 34, o.fan ? 20 : 62, o.fan ? 40 : 18], ...legs(k, o.st ?? 60, 44, 20, 90) }),
  // a child skipping: knees up, straight arms swinging wide
  skip: (k, o) => ({ hy: 0, bend: 4, twist: k * 10, ...legs(k, 52, 16, 62, 58), ...pump(k, 68, 18, 20, 1) }),
  // pattering: tiny fast steps, elbows tucked, hands in front
  patter: (k, o) => ({ hy: -0.03, bend: o.lean ?? 10, twist: k * 5, aL: [22 + k * 6, 6, 100], aR: [22 - k * 6, 6, 100], ...legs(k, o.st ?? 30, 20, 26, 48) }),
  // a gunslinger's lope: one hand on the hat brim, the gun hand loose at the side
  stroll: (k, o) => ({ hy: -0.03, bend: 6, twist: k * 8 + 6, aL: [122, 26, 128], aR: [-12 + k * 12, 12, 26], ...legs(k, 42, 28, 24, 60) }),
  // hunched and creeping, hands hanging ahead
  creep: (k, o) => ({ hy: -0.18, bend: o.lean ?? 46, head: -4, twist: k * 6, aL: [36 - k * 18, 10, 30], aR: [36 + k * 18, 10, 30], ...legs(k, 46, 30, 50, 70) }),
  // wrapped in a cloak: one hand holding it shut at the chest, the other hidden behind
  shroud: (k, o) => ({ hy: -0.14, bend: o.lean ?? 34, twist: -8 + k * 5, aL: [22, -22, 96], aR: [-30 + k * 6, 6, 60], ...legs(k, 50, 32, 40, 74) }),
  // arms swept back and wide, like wings
  wings: (k, o) => ({ hy: -0.1, bend: o.lean ?? 38, aL: [-50 + k * 4, o.out ?? 50, 10], aR: [-50 - k * 4, o.out ?? 50, 10], wL: 84, wR: 84, ...legs(k, 56, 36, 30, 84) }),
  // arms straight out to the sides, banking into each step
  soar: (k, o) => ({ hy: -0.04, bend: 30, aL: [-10, 78 + k * 8, 4], aR: [-10, 78 - k * 8, 4], ...legs(k, 60, 40, 24, 88) }),
  // a steam engine: elbows locked to the ribs, forearms driving like pistons
  piston: (k, o) => ({ hy: -0.08, bend: 8, twist: k * 6, aR: k > 0 ? [50, 4, 110] : [-10, 4, 110], aL: k > 0 ? [-10, 4, 110] : [50, 4, 110], ...legs(k, 40, 26, 36, 56, 8) }),
  // a wrestler's sliding advance: knees wide, hips low, palms thrusting in turn
  sumo: (k, o) => ({ hy: -0.16, bend: 16, twist: k * 22, head: -k * 12, lL: k > 0 ? [56, 60, 24] : [-22, 40, 24], lR: k > 0 ? [-22, 40, 24] : [56, 60, 24], aR: k > 0 ? [82, 10, 18] : [48, 16, 104], aL: k > 0 ? [48, 16, 104] : [82, 10, 18] }),
  // behind a shield: the shield arm leading, the body turned in behind it
  shield: (k, o) => ({ hy: -0.1, bend: 20, twist: -26 + k * 9, steady: 1, aL: [34, 8, 108], tL: 78, aR: [-14 + k * 34, 20, 76], ...legs(k, 58, 38, 34, 78, 6) }),
  // a fencer's advance: side on, the point leading, the back hand up
  fencer: (k, o) => ({ hy: -0.1, bend: o.lean ?? 6, twist: 44 + k * 4, aR: [-4 + k * 4, 10, 22], wR: 8, aL: [-28, 44, 100], ...legs(k, o.st ?? 46, 30, 30, 60) }),
  // a puppet: knees jerked high, elbows and wrists hanging from strings
  marionette: (k, o) => ({ hy: 0.02, bend: -4, twist: k * 6, lean: k * 4, aL: [40 + k * 30, 50, 100], aR: [40 - k * 30, 50, 100], ...legs(k, 74, 6, 82, 24) }),
  // sliding rather than stepping: low, loose arms out for balance
  slide: (k, o) => ({ hy: -0.34, bend: 30, twist: k * 16, aL: [10 - k * 30, 60, 20], aR: [10 + k * 30, 60, 20], lL: k > 0 ? [70, 96, 12] : [-30, 20, 12], lR: k > 0 ? [-30, 20, 12] : [70, 96, 12] }),
  // very long loose strides, long arms swinging straight
  lope: (k, o) => ({ hy: -0.04, bend: 14, twist: k * 14, head: -k * 8, ...legs(k, 68, 46, 20, 90), ...pump(k, 60, 20, 14, 1) }),
  // one hand held up and steady with what it carries, the other arm doing the running
  carry: (k, o) => ({ hy: -0.04, bend: o.lean ?? 10, twist: k * 8, head: -k * 4, aR: [o.up ?? 70, 24, o.el ?? 110], aL: oneArm(k, 34, 72, 10), ...legs(k, o.st ?? 44, 28, 30, 66) }),
  // an archer: the bow held forward and low in the left hand, the right arm driving
  bow: (k, o) => ({ hy: -0.06, bend: 20, twist: -14 + k * 17, head: -k * 8, aL: [34 - k * 26, 8, 34], aR: k > 0 ? [52, 12, 92] : [-44, 12, 84], ...legs(k, 56, 36, 28, 80) }),
  // not a run but a long fast stride: upright, arms still, nothing hurried
  stride: (k, o) => ({ hy: 0, bend: o.lean ?? 4, twist: k * 6, aL: [-12 - k * 8, 10, 12], aR: [-12 + k * 8, 12, 14], ...legs(k, 40, 28, 8, 36) }),
  // low and even: one palm ahead, one at the waist, changing with each step
  taiji: (k, o) => ({ hy: -0.14, bend: 6, twist: k * 16, head: -k * 12, aL: k > 0 ? [70, -6, 36] : [16, 4, 92], aR: k > 0 ? [16, 4, 92] : [70, -6, 36], ...legs(k, 40, 26, 40, 56, 6) }),
  // open palms: one reaching ahead, one drawn back behind the hip
  palms: (k, o) => ({ hy: -0.12, bend: 24, twist: k * 20, head: -k * 14, aL: k > 0 ? [-44, 22, 28] : [66, 0, 30], aR: k > 0 ? [66, 0, 30] : [-44, 22, 28], ...legs(k, 56, 36, 32, 80) }),
  // two blades crossed low in front
  cross: (k, o) => ({ hy: -0.2, bend: 36, twist: k * 8, aL: [50 + k * 6, -20, 60], aR: [50 - k * 6, -20, 64], ...legs(k, 56, 36, 36, 84) }),
  // two blades held out and back, the body low between them
  blades: (k, o) => ({ hy: -0.14, bend: 28, twist: k * 20, head: -k * 10, aL: [-26 - k * 24, 40, 24 + k * 10], aR: [-26 + k * 24, 40, 24 - k * 10], wL: 84, wR: 84, ...legs(k, 60, 40, 28, 88) }),
  // prowling low, the chain hand swinging wide
  prowl: (k, o) => ({ hy: -0.36, bend: 48, twist: 10 + k * 8, head: -8, aR: [20 + k * 24, 46, 60], aL: [58, 24, 40], ...legs(k, 62, 30, 84, 92, 12) }),
  // one arm much heavier than the other: it hangs forward and the body leans after it
  lopsided: (k, o) => ({ hy: -0.1, bend: 18, lean: -7, twist: -10 + k * 6, aR: [22 + k * 8, 16, 22], aL: oneArm(k, 40, 80, 14), ...legs(k, 44, 28, 38, 60, 8) }),
  // a big fist leading, cocked by the ribs
  gauntlet: (k, o) => ({ hy: -0.08, bend: 22, twist: -14 + k * 10, aR: [34 + k * 10, 10, 104], aL: oneArm(k, 50, 90, 10), ...legs(k, 56, 36, 30, 80) }),
  // hands clasped behind the back, as an old master runs
  master: (k, o) => ({ hy: -0.04, bend: 12, twist: k * 5, aL: [-30, -14, 72], aR: [-30, -14, 72], ...legs(k, 36, 24, 30, 50, 4) }),
  // a cartoon dash: leaning back, elbows wide, knees coming up
  scamper: (k, o) => ({ hy: 0, bend: -8, twist: k * 12, head: -k * 6, ...legs(k, 64, 20, 70, 50), ...pump(k, 44, 104, 44) }),
  // a sprinter's drill: bolt upright, the knee driven to hip height
  highknee: (k, o) => ({ hy: 0.02, bend: 2, twist: k * 10, ...legs(k, 88, 10, 100, 30), ...pump(k, 74, 92, 8, 1) }),
  // chest out and chin up, straight arms swinging low
  proud: (k, o) => ({ hy: 0, bend: -6, twist: k * 16, head: -k * 10, ...legs(k, 56, 36, 20, 76), ...pump(k, 46, 16, 16, 1) }),
  // hands low and open at the sides
  lowhands: (k, o) => ({ hy: -0.03, bend: o.lean ?? 8, twist: k * 8, head: -k * 4, aL: [-6 - k * 18, 18, 30], aR: [-6 + k * 18, 18, 30], ...legs(k, o.st ?? 40, 26, 26, 56) }),
  // a sword point carried low ahead of the leading foot
  lowblade: (k, o) => ({ hy: -0.12, bend: 26, twist: 8 + k * 8, aR: [14 + k * 6, 18, 34], wR: 50, aL: oneArm(k, 44, 80, 10), ...legs(k, 56, 36, 32, 80) }),
};
// every hero's run: [gait, its numbers]. rate: how fast the legs turn over (1 = the old run), bob: hip bounce in
// metres (0.05), sway: side rock in degrees (3), quiet: no footfalls or dust (those who float)
const RUN_OF = {
  kael: ['sprint', { lean: 28, amp: 62, rate: 1.1 }], nyra: ['samurai', { lean: 32 }], fenn: ['beast', {}], isolde: ['staff', { lean: 8, rate: 1.05 }],
  brakk: ['stomp', { lean: 16, rate: 0.85, bob: 0.07, sway: 6 }], pyra: ['carry', { up: 58, el: 70, lean: 16, rate: 1.05 }], gale: ['soar', { rate: 1.1, bob: 0.08, sway: 9 }],
  ashka: ['boxer', { lean: 26, st: 50, rate: 1.05 }], dyna: ['scamper', { bob: 0.09, rate: 1.15 }], vesper: ['ninja', { rate: 1.15, blade: true }],
  orin: ['float', { hy: 0.14, lean: 12, quiet: true, bob: 0.02, sway: 2, rate: 0.5 }], mira: ['samurai', { lean: 18, rate: 0.95, bob: 0.03 }], noct: ['shroud', { rate: 1.1, bob: 0.03 }],
  bando: ['lope', { rate: 0.8, bob: 0.09, sway: 5 }], aldric: ['shoulder', { lean: 14, rate: 0.85, bob: 0.06, sway: 5 }], sen: ['iai', { rate: 1.15, bob: 0.02 }],
  vega: ['float', { hy: 0.2, lean: 6, quiet: true, bob: 0.03, sway: 1, rate: 0.4 }], tessa: ['fencer', { rate: 1.1, bob: 0.04 }], jax: ['stroll', { rate: 0.85, bob: 0.04, sway: 4 }],
  ferra: ['shoulder', { lean: 20, st: 54, amp: 52, rate: 1.1 }], kiri: ['patter', { rate: 1.7, bob: 0.02, sway: 1 }], tarn: ['highknee', { rate: 1.25, bob: 0.09 }],
  maren: ['spear', { lean: 14, bob: 0.04 }], yara: ['bow', { rate: 1.1 }], brann: ['bear', { rate: 0.9, bob: 0.07, sway: 7 }],
  rook: ['cross', { rate: 1.2, bob: 0.03 }], sable: ['wings', { lean: 50, out: 30, rate: 1.3, bob: 0.02, sway: 2 }], dune: ['glide', { lean: 4, st: 30, rate: 1.1, bob: 0.01, sway: 1 }],
  moro: ['creep', { rate: 0.95, bob: 0.03, sway: 5 }], pell: ['marionette', { rate: 1.15, bob: 0.09, sway: 0 }], hollis: ['master', { rate: 1.2, bob: 0.03, sway: 4 }],
  kestra: ['dancer', { fan: true, st: 54, rate: 1.05, bob: 0.07 }], ivo: ['boxer', { lean: 8, st: 38, rate: 1.35, bob: 0.09, sway: 2 }], nami: ['drag', { rate: 0.9, bob: 0.05 }],
  lin: ['palms', { rate: 1.1, bob: 0.03 }], corvin: ['wings', { rate: 1.05, bob: 0.06, sway: 6 }], thorne: ['lowblade', { rate: 1, bob: 0.04 }],
  ume: ['lowhands', { rate: 1.2, bob: 0.06, sway: 4 }], tarek: ['prowl', { rate: 0.95, bob: 0.02, sway: 5 }], isa: ['carry', { up: 84, el: 96, st: 32, lean: 6, rate: 1.45, bob: 0.02 }],
  garo: ['stomp', { lean: 26, st: 48, amp: 22, rate: 0.9, bob: 0.06 }], mika: ['blades', { rate: 1.2, bob: 0.04 }], oda: ['carry', { up: 96, el: 80, lean: 6, st: 36, rate: 0.9, bob: 0.06, sway: 8 }],
  convergence: ['stride', { rate: 0.8, bob: 0.015, sway: 1 }], vex: ['gauntlet', { rate: 1.05 }], zara: ['carry', { up: 112, el: 126, lean: 4, rate: 1, bob: 0.07, sway: 5 }],
  coda: ['dancer', { st: 52, lean: -6, rate: 0.95, bob: 0.07 }], vesna: ['shoulder', { lean: 20, st: 56, amp: 30, rate: 1.15, bob: 0.03 }], apis: ['fencer', { st: 34, lean: 12, rate: 1.6, bob: 0.02 }],
  hex: ['shroud', { lean: 44, rate: 0.9, bob: 0.02, sway: 4 }], lux: ['spear', { lean: 6, rate: 1.05, bob: 0.06 }], fumi: ['piston', { rate: 1.3, bob: 0.07, sway: 2 }],
  slick: ['slide', { rate: 0.75, bob: 0.01, sway: 13 }], kova: ['beast', { hy: -0.24, lean: 64, head: -20, rate: 1.15, bob: 0.08 }], hart: ['spear', { lean: 22, rate: 1.15 }],
  elixa: ['carry', { up: 62, el: 100, st: 32, lean: 8, rate: 1.35, bob: 0.01, sway: 1 }], tor: ['shield', { rate: 0.9, bob: 0.06 }], opal: ['lowhands', { lean: 2, st: 34, rate: 1.1, bob: 0.03, sway: 2 }],
  taro: ['sumo', { rate: 1.05, bob: 0.05, sway: 13 }], rue: ['jog', { amp: 28, lean: 6, st: 40, rate: 1, bob: 0.04 }], mako: ['lopsided', { rate: 0.85, bob: 0.07, sway: 4 }],
  sora: ['skip', { rate: 1.05, bob: 0.12, sway: 4 }], ryo: ['taiji', { rate: 0.85, bob: 0.01, sway: 2 }], itsuki: ['proud', { rate: 1.1, bob: 0.05 }],
  itsuki2: ['float', { hy: 0.08, lean: 26, quiet: true, bob: 0.02, sway: 2, rate: 0.45 }],
};
export function runFor(hero) {
  const [gait, o] = RUN_OF[hero.id] || [hero.stance === 'heavy' ? 'shoulder' : hero.melee === 'claw' ? 'beast' : 'jog', {}];
  const run = [GAITS[gait](-1, o), GAITS[gait](1, o)];
  // under a long skirt the legs take shorter steps and the rear knee stays low: nobody strides in a kimono, and the back
  // of the skirt follows the thigh only (model.js hangSkirts), so a heel kicked high would come out through the cloth
  const long = LONG.includes(hero.look && hero.look.outfit);
  if (long) for (const p of run) for (const L of ['lL', 'lR']) { const v = p[L]; if (!v) continue; if (v[0] < 0) { v[0] = Math.max(v[0], -30); v[1] = Math.min(v[1], 34); } else { v[0] = Math.min(v[0], 50); v[1] = Math.min(v[1], 60); } }
  // how the legs go (runPose): off the floor altogether, sliding on it, or striding
  { const p = run[1].lL, q = run[1].lR; run.ground = gait === 'float' || o.quiet ? 'free' : gait === 'slide' ? 'slide' : 'run'; run.leg = { f: p[0], kf: p[1], b: -q[0], kb: q[1], out: p[2] }; }
  run.gait = gait; run.rate = (o.rate ?? 1) * (long ? 1.08 : 1); run.bob = o.bob ?? 0.05; run.sway = o.sway ?? 3; run.quiet = !!o.quiet;
  return run;
}
const LONG = ['robe', 'coat', 'dress', 'kimono'];
// how many turns of the legs (two steps each) a second at v metres a second: at a walk about one, at a run two, flat out three
export const cadence = (v, R) => (v < 7.2 ? 0.75 + 0.165 * v : 1.94 + (v - 7.2) * 0.093) * (R.rate || 1);
// one leg through one turn: it comes down ahead of the body (u = 0), carries it until the toes push off behind (u = S), the
// heel goes up, the knee comes through bent and high, and the shin reaches out for the next step. Before 2026-12-24 a run
// swung both legs between two poses like scissors: the knees never came through and both feet slid along the floor
const swing = (L, S, u, out) => {
  const on = u < S, off = [-0.8 * L.b, 14], land = [Math.min(34, L.f * 0.6), Math.min(34, 8 + L.kf * 0.5)];
  if (on) { const k = u / S; out[0] = land[0] + (off[0] - land[0]) * k; out[1] = land[1] + (off[1] - land[1]) * k + 26 * Math.sin(k * Math.PI); out[3] = 0; return true; }
  const q = (u - S) / (1 - S), K = [[-0.18, 8, 24], [0, off[0], off[1]], [0.26, -0.3 * L.b, Math.min(122, L.kb + 24)], [0.56, L.f * 1.2, Math.max(L.kb + 12, L.kf)], [0.83, L.f * 1.1, L.kf + 20], [1, land[0], land[1]], [1.2, 6, 40]];
  let i = 1; while (i < K.length - 3 && q > K[i + 1][0]) i++;
  const A = K[i - 1], B = K[i], C = K[i + 1], E = K[i + 2], h = C[0] - B[0], t = (q - B[0]) / h, t2 = t * t, t3 = t2 * t;
  for (let n = 1; n < 3; n++) { const m0 = (C[n] - A[n]) / (C[0] - A[0]) * h, m1 = (E[n] - B[n]) / (E[0] - B[0]) * h; out[n - 1] = (2 * t3 - 3 * t2 + 1) * B[n] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * C[n] + (t3 - t2) * m1; }
  out[1] = Math.max(4, out[1]); out[3] = q < 0.5 ? 44 * (1 - q / 0.5) : -14 * Math.sin((q - 0.5) / 0.5 * Math.PI); return false;      // the toes: pointed as the foot leaves, pulled up as it comes through
};
// a moment of a hero's run. phase: radians, a turn is two steps (the right foot lands at 0, the left at half a turn). v: metres
// a second. sprint: 0..1. Returns a pose with `on` (is the left, the right foot on the floor) and `toes` (their pitch) for feet.js
export function runPose(R, phase, v = 7.2, sprint = 0) {
  const sw = Math.sin(phase), p = blend(R[0], R[1], 0.5 + (0.5 + 0.13 * sprint) * sw), u = phase / (Math.PI * 2), fr = (x) => x - Math.floor(x), bob = R.bob ?? 0.05; p.lean = (p.lean || 0) + (R.sway ?? 3) * sw;
  // the shoulders go against the hips and the arms with them, whatever they carry: in half the gaits the trunk and both arms were still
  { const t = (n) => (R[n].twist || 0), more = Math.max(0, 26 - (t(1) - t(0))) / 2, F = (n, k) => (R[n][k] || NIL)[0]; if (R.ground === 'run') { p.twist = (p.twist || 0) + more * sw; p.hip = (p.hip || 0) - 6 * sw; for (const [k, d] of [['aR', 1], ['aL', -1]]) if (p[k] && !(k === 'aL' && R[0].steady) && Math.abs(F(1, k) - F(0, k)) < 18) p[k] = [p[k][0] + 12 * sw * d, p[k][1], p[k][2] + 7 * sw * d]; } }
  if (R.ground !== 'run') { p.hy = (p.hy || 0) + bob * (1 - Math.abs(sw)); p.on = p.toes = null; return p; }
  const S = Math.min(0.46, Math.max(0.12, 0.84 * cadence(v, R) / Math.max(v, 1))), l = [0, 0, 0, 0], r = [0, 0, 0, 0], a = swing(R.leg, S, fr(u + 0.5), l), b = swing(R.leg, S, fr(u), r);
  p.lL = [l[0], l[1], R.leg.out]; p.lR = [r[0], r[1], R.leg.out]; p.on = [a ? 1 : 0, b ? 1 : 0]; p.toes = [l[3], r[3]];
  p.hy = (p.hy || 0) + bob * (0.3 - 0.75 * Math.cos(2 * (phase - Math.PI * S)));      // lowest over the foot that carries, highest between two steps
  return p;
}
export const RUN_GAITS = Object.keys(GAITS);
export const winFor = (hero) => (['heavy', 'guard'].includes(hero.stance) || hero.melee === 'brawl' ? 'win3' : ['casual', 'caster'].includes(hero.stance) ? 'win2' : 'win');
// ───────── blows (round 28, Ray: "Different blows") ─────────
// Until now 65 heroes shared 15 combos, and the light ones threw the same straight thrust three times. A combo is now
// four blows picked for the hero from the library below (COMBO_OF), so no two heroes throw the same four.
// A blow is [wind-up pose, strike pose, tilt of the arc, extra]. Extra: spin (a full turn), far (reach, for thrown and
// cast blows), fast (a quicker snap), left (it leaves the left hand), react (how the struck fighter takes it).
const DOWN = { react: 'hurtDown' }, UPR = { react: 'hurtUp' };
export const BLOWS = {
  // bare hands
  jab: ['a1w', 'a1s', 0.2], cross: ['a2w', 'a2s', -0.2], hook: ['hkw', 'hks', 0.7], hookL: ['hkLw', 'hkLs', -0.7], body: ['bdw', 'bds', 0.1, { react: 'hurt2' }], bodyL: ['bdLw', 'bdLs', -0.1, { react: 'hurt2' }],
  upper: ['upw', 'ups', 1.5, UPR], backfist: ['bfw', 'bfs', 0.6], elbow: ['elw', 'els', -0.3], haymaker: ['hmw', 'hms', 0.6], haymakerL: ['hlw', 'hls', -0.6],
  headbutt: ['hbw', 'hbs', 1.4, { react: 'hurt' }], smash: ['a4w', 'a4s', 1.45, DOWN], palms: ['pmw', 'pms', 0, { react: 'hurt' }], palmheel: ['phw', 'phs', 1.4, UPR], chop: ['chw', 'chs', 0.95],
  finger: ['fnw', 'fns', 0, { react: 'hurt2', fast: 1 }], claws: ['xw', 'xs', 0], shoulder: ['brace', 'shc', 0.1, { react: 'hurt' }], bash: ['bsw', 'bss', 0.1, { react: 'hurt' }],
  bashup: ['upLw', 'upLs', -1.5, UPR], spinback: ['bfw', 'sbs', 0.1, { spin: 1, react: 'hurtR' }], liftpalms: ['pmw', 'rpm', 1.4, UPR], pounce: ['flipw', 'pnc', 0.3, DOWN],
  // legs
  frontkick: ['a3w', 'a3s', 1.2, { react: 'hurt2' }], frontkickL: ['k2w', 'k2s', -1.2, { react: 'hurt2' }], lowkick: ['lkw', 'lks', 0.3, { react: 'hurt2' }], sidekick: ['skw', 'sks', 0.1, { react: 'hurt' }],
  knee: ['knw', 'kns', 1.4, { react: 'hurt2' }], spinkick: ['rkw', 'rks', 0.1, { spin: 1 }], axe: ['akw', 'aks', 1.5, DOWN], stamp: ['stw', 'sts', 1.4, DOWN], flykick: ['flipw', 'fkick', 0.2, { react: 'hurt' }], sweep: ['sww', 'sws', 0.2, { react: 'hurt2' }],
  // a blade or a shaft
  cutdown: ['s1w', 's1s', 0.9], cutup: ['s2w', 's2s', -0.9], flat: ['s3w', 's3s', 0.12, { react: 'hurtL' }], riser: ['rcw', 'rcs', -1.1, UPR], stab: ['tsw', 'tss', 0, { react: 'hurt2', fast: 1 }], lunge: ['tsw', 'lgs', 0, { react: 'hurt', far: 0.6 }],
  cleave: ['clw', 'cls', 1.45, DOWN], wide: ['hsw', 'hss', 0.1, { react: 'hurtL' }], whirl: ['hsw', 'spn', 0.05, { spin: 1, react: 'hurtL' }], pommel: ['pbw', 'pbs', 0.2, { react: 'hurt' }], leftcut: ['s1Lw', 's1Ls', -0.9],
  draw: ['iaw', 'lvs', 0.1, { fast: 1 }], draw2: ['iaw', 'lcs', -0.2, { fast: 1, react: 'hurt2' }], drawfar: ['iaw', 'ias', 0.05, { fast: 1, far: 1.5 }], risecut: ['s2w', 'rsl', -1.2, { spin: 1, react: 'hurtUp' }],
  slam: ['slw', 'sls', 1.4, DOWN], ground: ['gcw', 'gcs', 1.5, DOWN], thrust: ['ptw', 'pts', 0, { react: 'hurt' }], lowthrust: ['plw', 'pls2', 0.05, { react: 'hurt2' }], lowcut: ['lcw', 'lcs', 0.1, { react: 'hurt2' }], leapcut: ['lpw', 'lps', 1.45, DOWN],
  // thrown, shot and cast: these reach
  shoot: ['gnw', 'gns', 0, { far: 4 }], shootL: ['gnw', 'g2s', 0, { far: 4, left: 1 }], fanfire: ['hfw', 'hfs', 0, { far: 5, fan: 1 }], bowshot: ['bowdraw', 'bwl', 0, { far: 3.5, left: 1, proj: 'arrow', react: 'hurt' }], throw: ['thw', 'ths', 0, { far: 3.5 }], throwL: ['thLw', 'thLs', 0, { far: 3.5, left: 1 }], throwfar: ['hsw', 'hss', 0.1, { far: 4 }],
  throwdown: ['tdw', 'tds', 1.3, { far: 3.5, react: 'hurtDown' }], spinthrow: ['thw', 'spn', 0.05, { far: 3.5, spin: 1 }], throwlob: ['bdw', 'phs', 1.3, { far: 3.5, react: 'hurtUp' }], airthrow: ['lpw', 'ats', 1.2, { far: 3.5, react: 'hurtDown' }],
  cast1: ['a1w', 'a1s', 0, { far: 1.5 }], cast2: ['a2w', 'a2s', 0, { far: 1.5, left: 1 }], castpalm: ['pmw', 'pms', 0, { far: 2 }], castburst: ['exw', 'exs', 0, { far: 2 }], castup: ['slw', 'sls', 1.4, { far: 2, react: 'hurtDown' }],
  castsweep: ['smw', 'sms', 0.3, { far: 2 }], castpoint: ['grs', 'ult3', 0, { far: 2 }], castpull: ['grw', 'grs', 0, { far: 2, react: 'hurt2' }],
  caststamp: ['stw', 'sts', 1.4, { far: 2, react: 'hurtDown' }], castraise: ['charge', 'cuw', 1.4, { far: 2, react: 'hurtUp' }],
};
// the part of the body that strikes, by blow. Whatever is not named here lands with the weapon in the right hand, or the fist
// where there is none. Without it the reach was taken from whichever part stood farthest forward, and for a straight right
// that was the left hand of the guard: the lunge and the stroke that is drawn both followed the wrong hand
export const PART = {
  cross: 'hand_l', hookL: 'hand_l', bodyL: 'hand_l', haymakerL: 'hand_l', bashup: 'hand_l', leftcut: 'hand_l', shootL: 'hand_l', throwL: 'hand_l', cast2: 'hand_l', bowshot: 'hand_l',
  elbow: 'forearm_r', headbutt: 'head', shoulder: 'upperarm_l', bash: 'shield',
  frontkick: 'foot_r', lowkick: 'foot_r', sidekick: 'foot_r', spinkick: 'foot_r', axe: 'foot_r', stamp: 'foot_r', flykick: 'foot_r', sweep: 'foot_r', frontkickL: 'foot_l', knee: 'shin_r', caststamp: 'foot_r',
};
// every hero's four blows. Check: `__sw.comboCheck()` lists any two heroes with the same four
const COMBO_OF = {
  // bare fists
  kael: ['jab', 'body', 'knee', 'upper'], dyna: ['jab', 'backfist', 'frontkick', 'smash'], bando: ['jab', 'upper', 'haymaker', 'smash'], rook: ['elbow', 'backfist', 'lowkick', 'spinkick'],
  ivo: ['jab', 'body', 'hookL', 'axe'], vex: ['body', 'upper', 'sidekick', 'smash'], slick: ['backfist', 'lowkick', 'headbutt', 'stamp'], rue: ['cross', 'hookL', 'knee', 'upper'],
  // open hands
  gale: ['palmheel', 'chop', 'sidekick', 'palms'], hollis: ['chop', 'liftpalms', 'spinback', 'stamp'], lin: ['finger', 'chop', 'sweep', 'palmheel'], oda: ['palmheel', 'backfist', 'headbutt', 'palms'],
  taro: ['palms', 'palmheel', 'shoulder', 'stamp'], ryo: ['chop', 'lowkick', 'elbow', 'liftpalms'], itsuki: ['jab', 'palmheel', 'frontkick', 'palms'], itsuki2: ['palmheel', 'elbow', 'spinkick', 'palms'],
  // brawlers
  brakk: ['haymaker', 'body', 'upper', 'smash'], ashka: ['hook', 'bodyL', 'knee', 'haymaker'], brann: ['claws', 'haymakerL', 'stamp', 'smash'], dune: ['backfist', 'upper', 'knee', 'smash'],
  fumi: ['body', 'knee', 'upper', 'palms'], tor: ['bash', 'frontkick', 'bashup', 'shoulder'],
  // casters
  pyra: ['castraise', 'cast1', 'spinkick', 'castburst'], vega: ['thrust', 'riser', 'lowcut', 'castpalm'], moro: ['castsweep', 'castraise', 'castpull', 'caststamp'], pell: ['castpull', 'caststamp', 'cast2', 'castraise'],
  ume: ['castpalm', 'castraise', 'castsweep', 'castburst'], opal: ['caststamp', 'castpalm', 'castpoint', 'castraise'],
  // swords and what is held like one
  nyra: ['cutdown', 'lowcut', 'riser', 'cleave'], vesper: ['stab', 'lowkick', 'cutup', 'risecut'], mira: ['cutup', 'lowcut', 'stab', 'whirl'], noct: ['stab', 'whirl', 'riser', 'cleave'],
  tessa: ['riser', 'lowcut', 'frontkick', 'lunge'], ferra: ['wide', 'frontkick', 'riser', 'ground'], corvin: ['flat', 'frontkick', 'whirl', 'leapcut'], thorne: ['wide', 'cutdown', 'frontkick', 'cleave'],
  isa: ['cutup', 'stab', 'slam', 'riser'], convergence: ['lowcut', 'stab', 'whirl', 'cleave'], apis: ['stab', 'lowkick', 'lunge', 'riser'],
  // spears and staffs
  isolde: ['lowthrust', 'riser', 'whirl', 'slam'], orin: ['cutup', 'thrust', 'frontkick', 'slam'], maren: ['wide', 'lowthrust', 'riser', 'slam'], lux: ['lowthrust', 'thrust', 'cutup', 'whirl'], hart: ['lowthrust', 'wide', 'thrust', 'cleave'],
  // sweeping weapons: fan, chain, ribbon, kite, paper
  kiri: ['chop', 'wide', 'sidekick', 'whirl'], kestra: ['flat', 'lowcut', 'spinkick', 'whirl'], tarek: ['slam', 'wide', 'lowkick', 'whirl'], coda: ['cutup', 'lowcut', 'risecut', 'whirl'], sora: ['backfist', 'sidekick', 'upper', 'spinkick'],
  // great weapons
  aldric: ['cleave', 'riser', 'whirl', 'ground'], nami: ['wide', 'riser', 'cleave', 'whirl'], garo: ['riser', 'wide', 'shoulder', 'ground'], vesna: ['riser', 'lowcut', 'wide', 'whirl'], mako: ['cleave', 'wide', 'upper', 'ground'],
  // thrown things
  zara: ['throw', 'throwL', 'frontkick', 'throwfar'], hex: ['throw', 'sidekick', 'airthrow', 'throwfar'], elixa: ['throwlob', 'sidekick', 'throwdown', 'castburst'],
  // claws, kicks, twin blades, the quick-draw and the gun
  fenn: ['haymaker', 'lowkick', 'pounce', 'claws'], kova: ['claws', 'lowkick', 'haymaker', 'flykick'], tarn: ['frontkick', 'lowkick', 'spinkick', 'axe'], yara: ['bowshot', 'lowkick', 'spinkick', 'flykick'],
  sable: ['leftcut', 'lowcut', 'claws', 'whirl'], mika: ['leftcut', 'stab', 'spinkick', 'claws'], sen: ['draw', 'cutup', 'draw2', 'drawfar'], jax: ['shoot', 'pommel', 'frontkick', 'fanfire'],
};
// a hero's combo as blows; a hero without an entry keeps their style's four
export function comboFor(hero, bladed) {
  const names = COMBO_OF[hero.id];
  if (!names) return STYLES[hero.melee] || STYLES[bladed ? 'sword' : 'fist'];
  const list = names.map((n) => BLOWS[n]); list.names = names; return list;
}
export const comboNames = (id) => COMBO_OF[id] || null;
// by fighting style: [the pose a rush travels in, the pose it arrives in]; [crouch, rise]; [gather, burst] for a blast around the body
export const RUSHM = { sword: ['lowrun', 'ias'], iai: ['lowrun', 'ias'], great: ['drg', 'hss'], hammer: ['drg', 'a4s'], twin: ['xw', 'xs'], spear: ['spc', 'sps'], kick: ['fkick', 'a3s'], palm: ['coil', 'pms'], caster: ['gld', 'pms'], brawl: ['shc', 'hbs'], fist: ['dash', 'a1s'], claw: ['pnc', 'xs'], gun: ['sld', 'a3s'], throw: ['dash', 'a1s'], sweep: ['drg', 'spn'] };
export const RISEM = { sword: ['s2w', 'rsl'], iai: ['iaw', 'rsl'], great: ['upw', 'up2'], hammer: ['upw', 'up2'], twin: ['xw', 'rsl'], spear: ['spw', 'up2'], kick: ['flipw', 'flip'], palm: ['pmw', 'rpm'], caster: ['exw', 'castUp'], brawl: ['upw', 'ups'], fist: ['upw', 'ups'], claw: ['flipw', 'up2'], gun: ['flipw', 'flip'], throw: ['upw', 'ups'], sweep: ['s2w', 'rsl'] };
export const AREAM = { sword: ['hsw', 'spn'], iai: ['iaw', 'spn'], great: ['a4w', 'gds'], hammer: ['a4w', 'gds'], twin: ['xw', 'spn'], spear: ['slw', 'gds'], kick: ['stw', 'sts'], palm: ['exw', 'exs'], caster: ['cuw', 'exs'], brawl: ['a4w', 'a4s'], fist: ['gdw', 'gds'], claw: ['exw', 'xs'], gun: ['gnw', 'spn'], throw: ['exw', 'exs'], sweep: ['hsw', 'spn'] };
// the four hits of J J J J for each way of fighting: [wind-up pose, strike pose, tilt of the arc, extra]
// extra: spin (a full turn), far (the hit reaches: guns, thrown things, bursts), fast (a quicker snap)
export const STYLES = {
  fist: [['a1w', 'a1s', 0.2], ['a2w', 'a2s', -0.2], ['hmw', 'hms', 0.1], ['a4w', 'a4s', 1.45]],
  kick: [['a3w', 'a3s', 1.2], ['k2w', 'k2s', -1.2], ['rkw', 'rks', 0.1, { spin: 1 }], ['akw', 'aks', 1.5]],
  palm: [['a1w', 'a1s', 0.2], ['elw', 'els', -0.3], ['a2w', 'a2s', 0.2], ['pmw', 'pms', 0]],
  brawl: [['hmw', 'hms', 0.2], ['hlw', 'hls', -0.2], ['hbw', 'hbs', 1.4], ['a4w', 'a4s', 1.45]],
  claw: [['hmw', 'hms', 0.5], ['hlw', 'hls', -0.5], ['xw', 'xs', 0], ['upw', 'ups', 1.5]],
  sword: [['s1w', 's1s', 0.9], ['s2w', 's2s', -0.9], ['s3w', 's3s', 0.12], ['a4w', 'a4s', 1.45]],
  iai: [['iaw', 'ias', 0.1, { fast: 1 }], ['s2w', 's2s', -0.9, { fast: 1 }], ['iaw', 'ias', -0.25, { fast: 1 }], ['iaw', 'ias', 0.05, { fast: 1, far: 1.5 }]],
  great: [['a4w', 'a4s', 1.45], ['hsw', 'hss', 0.1], ['hsw', 'spn', 0.05, { spin: 1 }], ['gdw', 'gds', 1.5]],
  twin: [['a1w', 'a1s', 0.4], ['a2w', 'a2s', -0.4], ['xw', 'xs', 0], ['xw', 'spn', 0.1, { spin: 1 }]],
  spear: [['spw', 'sps', 0], ['spw', 'sps', 0.15], ['hsw', 'hss', 0.1], ['a4w', 'a4s', 1.45]],
  hammer: [['a4w', 'a4s', 1.45], ['hsw', 'hss', 0.1], ['upw', 'ups', 1.5], ['gdw', 'gds', 1.5]],
  gun: [['gnw', 'gns', 0, { far: 4 }], ['gnw', 'g2s', 0, { far: 4 }], ['a3w', 'a3s', 1.2], ['gnw', 'gns', 0, { far: 5 }]],
  sweep: [['hsw', 'hss', 0.15], ['s2w', 's2s', -0.9], ['s1w', 's1s', 0.9], ['hsw', 'spn', 0.05, { spin: 1 }]],
  caster: [['a1w', 'a1s', 0, { far: 1.5 }], ['a2w', 'a2s', 0, { far: 1.5 }], ['pmw', 'pms', 0, { far: 2 }], ['exw', 'exs', 0, { far: 2 }]],
  throw: [['thw', 'ths', 0, { far: 3.5 }], ['a2w', 'a2s', 0], ['thw', 'ths', 0, { far: 3.5 }], ['hsw', 'hss', 0.1, { far: 4 }]],
};
// a move: [time in seconds, pose, how fast the body goes to it]. The game plays one while a skill is cast.
export const MOVES = {
  m_shot: [[0, 'thw', 26], [0.11, 'ths', 44], [0.3, 'idle', 10]],
  m_airshot: [[0, 'thw', 34], [0.07, 'ths', 44]],
  m_rush: [[0, 'coil', 34], [0.07, 'dash', 44]],
  m_palm: [[0, 'pmw', 36], [0.1, 'pms', 54]],
  m_dive: [[0, 'dvw', 30], [0.05, 'dvs', 40]],
  m_strike: [[0, 'slw', 22], [0.36, 'sls', 46]],
  m_pillar: [[0, 'gdw', 28], [0.12, 'gds', 52]],
  m_wave: [[0, 'rhw', 30], [0.12, 'rhs', 22], [0.36, 'rhe', 26]],
  m_slashwave: [[0, 's3w', 32], [0.12, 's3s', 54]],
  m_beam: [[0, 'bmw', 22], [0.18, 'pms', 54]],
  m_area: [[0, 'exw', 26], [0.18, 'exs', 54]],
  m_field: [[0, 'gdw', 28], [0.14, 'gds', 46], [0.32, 'flex', 14]],
  m_summon: [[0, 'smw', 28], [0.1, 'sms', 44]],
  m_hold: [[0, 'grw', 26], [0.34, 'grs', 54]],
  m_pull: [[0, 'thw', 32], [0.13, 'ths', 46], [0.33, 'pls', 44]],
  m_buff: [[0, 'exw', 20], [0.2, 'flex', 44]],
  m_ult: [[0, 'exw', 12], [0.5, 'flex', 12], [0.95, 'ult3', 30], [1.25, 'slw', 12], [3.5, 'sls', 40]],
};
// the pose a blow carries on to after it lands. Where poses.js has one written (s1s -> s1f: a cut goes right through) that is it;
// otherwise the strike pushed a quarter further along the way it came from the wind-up (body turn, lean and the arms; elbows
// never bend backwards; a spin or a flip is left as it is)
const THRU = { rpm: 'rpf', rsl: 'rsf' };
export const follow = (w, s, k = 0.25, name) => {
  const own = typeof name === 'string' && (THRU[name] ? POSES[THRU[name]] : name.endsWith('s') && POSES[name.slice(0, -1) + 'f']); if (own) return own;
  const o = Object.assign({}, s);
  for (const key of ['twist', 'bend', 'lean', 'head']) if (s[key] !== undefined || w[key] !== undefined) o[key] = (s[key] || 0) + ((s[key] || 0) - (w[key] || 0)) * k;
  o.hy = (s.hy || 0) - 0.02;
  for (const key of ['aL', 'aR']) { const a = s[key], b = w[key]; if (!a) continue; const d = b ? [a[0] - b[0], a[1] - b[1], a[2] - b[2]] : [0, 0, 0]; o[key] = [a[0] + d[0] * k * 0.4, a[1] + d[1] * k * 0.4, Math.max(0, a[2] + d[2] * k * 0.3)]; }
  return o;
};
// what is not a number (a foot held up, one hand, the sword sheathed) changes over half-way, and so does a wrist that only one of the two poses speaks of
const NIL = [0, 0, 0];
export const blend = (a, b, k) => {
  const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = a[key], q = b[key], one = p ?? q;
    if ((typeof one !== 'number' && !Array.isArray(one)) || ((key === 'wL' || key === 'wR') && (p === undefined || q === undefined))) { const v = k < 0.5 ? p : q; if (v !== undefined) o[key] = v; continue; }
    const x = p ?? (Array.isArray(q) ? NIL : 0), y = q ?? (Array.isArray(p) ? NIL : 0);
    o[key] = Array.isArray(x) ? x.map((v, i) => v + ((y[i] || 0) - v) * k) : x + (y - x) * k;
  }
  return o;
};
