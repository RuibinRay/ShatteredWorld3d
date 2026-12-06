// model.js: a fighter made from the modelled kit (assets/fighter_kit.glb, built by tools/make_fighter_kit.py) instead of
// the code-built figure. One kit holds a smooth body, a head with a face, hair styles, outfits and extras, all skinned to
// one skeleton. A hero shows the parts its look asks for (data/looks.json, data/style.json), in its own colours, cel-shaded
// with an ink outline. It answers the same calls as Figure (setPose, snap, update, hand, tint, unspin), so the game does
// not care which one it has. The kit's bones all point straight up with no roll, so the pose angles go on as they are.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { POSES, STANCES, weapon } from './figure.js';

const D = Math.PI / 180, SKIN = 0xe0b088;
const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
let KIT = null; const PARTS = new Set();
export async function loadKit(url) {
  try { const g = await new GLTFLoader().loadAsync(url); KIT = g.scene; KIT.traverse((o) => { if (o.isMesh) PARTS.add(o.name.split('__')[0]); }); return PARTS.has('body'); } catch (e) { KIT = null; return false; }
}
export const kitParts = () => [...PARTS];

// what a look asks for, and the nearest part if the kit does not have it yet
const HAIR = { short: ['hair_short'], spiky: ['hair_spiky'], long: ['hair_long'], ponytail: ['hair_ponytail'], bun: ['hair_bun'], topknot: ['hair_topknot'], bob: ['hair_bob'], braid: ['hair_braid'], mohawk: ['hair_mohawk'],
  hood: ['head_hood'], helmet: ['head_helmet'], hat: ['hair_short', 'head_hat'], widehat: ['hair_short', 'head_widehat'], mask: ['hair_short', 'head_mask'], horns: ['hair_spiky', 'head_horns'], bald: [] };
const NEAR = { hair_bun: 'hair_ponytail', hair_topknot: 'hair_ponytail', hair_bob: 'hair_short', hair_braid: 'hair_long', hair_mohawk: 'hair_spiky', hair_ponytail: 'hair_long', hair_spiky: 'hair_short', hair_long: 'hair_short',
  head_hood: 'hair_long', head_helmet: 'hair_short', out_kimono: 'out_robe', out_robe: 'out_coat', out_cloak: 'out_coat', out_jacket: 'out_gi', out_suit: 'out_jacket', out_dress: 'out_robe', out_vest: 'out_gi', out_gi: 'out_coat', out_armor: 'out_coat', ex_pauldron: 'ex_shoulderpads', ex_sash: 'ex_belt' };
const have = (p) => { for (let k = 0; k < 4 && p && !PARTS.has(p); k++) p = NEAR[p]; return p && PARTS.has(p) ? p : null; };

export class ModelFigure {
  constructor(hero) {
    const L = hero.look || {}, fxc = new THREE.Color(hero.fx[0]), ex = new Set(L.extras || []), outfit = L.outfit || 'gi';
    const skinC = new THREE.Color(L.skin || SKIN), hairC = new THREE.Color(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3)), lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
    if (lum(skinC) < 0.1 || Math.hypot(skinC.r - hairC.r, skinC.g - hairC.g, skinC.b - hairC.b) < 0.12) skinC.lerp(new THREE.Color(SKIN), 0.6);
    const toon = (c) => new THREE.MeshToonMaterial({ color: c, gradientMap: RAMP });
    const clothC = new THREE.Color(L.cloth || hero.color), trimC = new THREE.Color(L.trim || hero.colorHi), darkC = new THREE.Color(L.dark || 0x2c2e3c);
    const slot = { skin: toon(skinC), hair: toon(hairC), cloth: toon(clothC), trim: toon(trimC), dark: toon(darkC), metal: toon(clothC.clone().lerp(new THREE.Color(0xaeb6c4), 0.22)),
      eye: new THREE.MeshBasicMaterial({ color: 0x17141c }), white: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
    const boots = toon(trimC.clone().lerp(darkC, 0.5)), faceLine = new THREE.MeshBasicMaterial({ color: 0x1c1820 });
    this.mats = [...Object.values(slot), boots].filter((m) => m.emissive);
    const ink = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
    ink.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\n  transformed += normalize( objectNormal ) * 0.011;\n#endif'); };
    // the parts this hero wears
    const want = new Set(['body', 'head', 'face', 'legs_boots']);
    if (outfit !== 'dress') want.add('legs_pants');
    for (const p of HAIR[L.hairStyle || 'short'] || HAIR.short) { const q = have(p); if (q) want.add(q); }
    if (outfit !== 'bare') { const q = have('out_' + outfit); if (q) want.add(q); }
    for (const e of ex) { const q = have('ex_' + e); if (q) want.add(q); }
    if (outfit === 'gi' || outfit === 'kimono') { const q = have('ex_sash'); if (q) want.add(q); }
    const under = new Set(), fem = L.gender === 'f';
    if (outfit === 'cloak') under.add('out_jacket__cloth');
    if (outfit === 'cloak' || (fem && ['vest', 'jacket', 'gi'].includes(outfit))) under.add('out_suit__white');
    const maskM = toon(Math.max(darkC.r, darkC.g, darkC.b) > 0.3 ? 0xf2efe8 : darkC);
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt);
    const b = { slim: [0.9, 1.02, 0.9], heavy: [1.32, 1.0, 1.28], small: [0.86, 0.82, 0.86], tall: [1.04, 1.12, 1.04] }[L.build] || [1, 1, 1];
    this.root.scale.set(...b);
    const inst = cloneSkinned(KIT); this.tilt.add(inst);
    this.b = {}; const outlines = [], drop = [];
    inst.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (!o.isMesh) return;
      const [part, s] = o.name.split('__');
      if (!want.has(part) && !under.has(o.name)) { drop.push(o); return; }
      o.material = under.has(o.name) ? slot.dark : part === 'legs_boots' ? boots : part === 'head_mask' ? maskM : part === 'face' && s === 'dark' ? faceLine : slot[s] || slot.cloth; o.castShadow = part !== 'face'; o.frustumCulled = false;
      if (o.isSkinnedMesh && part !== 'face') outlines.push(o);
    });
    for (const o of drop) o.parent.remove(o);
    for (const o of outlines) { const ol = new THREE.SkinnedMesh(o.geometry, ink); ol.bind(o.skeleton, o.bindMatrix); ol.frustumCulled = false; o.parent.add(ol); ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); }
    for (const k of ['upperarm_l', 'upperarm_r']) if (this.b[k]) this.b[k].rotation.order = 'XZY';
    if (this.b.spine && this.b.chest && this.b.neck && this.b.head) {
      const heavy = L.build === 'heavy', plate = outfit === 'armor';
      const sp = heavy ? (plate ? [1.1, 1.14] : [1.16, 1.5]) : [1, 1], ch = heavy ? (plate ? [1.16, 1.2] : [1.08, 1.16]) : fem ? [0.9, 1] : [1, 1];
      this.b.spine.scale.set(sp[0], 1, sp[1]); this.b.chest.scale.set(ch[0] / sp[0], 1, ch[1] / sp[1]); this.b.neck.scale.set(1 / ch[0], 1, 1 / ch[1]);
      this.b.head.scale.setScalar(1.16);
    }
    // the few things the kit has no part for, on the head and chest
    const hb = this.b.head, cb = this.b.chest, put = (bone, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { if (!bone) return; const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; bone.add(o); return o; };
    if (hero.melee === 'claw') for (const sd of [-1, 1]) put(hb, new THREE.ConeGeometry(0.05, 0.15, 4), L.hairStyle === 'hood' ? slot.cloth : slot.hair, sd * 0.075, 0.27, -0.005, 0, 0, -sd * 0.3);
    if (hero.style === 'feather') { put(hb, new THREE.ConeGeometry(0.034, 0.16, 4), toon(0x2a2a30), 0, 0.075, 0.15, Math.PI / 2 + 0.25); for (let k = -2; k <= 2; k++) put(cb, new THREE.BoxGeometry(0.06, 0.32, 0.016), toon(0x16141c), k * 0.07, -0.02, -0.15, -0.3, 0, k * 0.16); }
    if (ex.has('glasses')) for (const sd of [-1, 1]) put(hb, new THREE.TorusGeometry(0.027, 0.005, 4, 12), faceLine, sd * 0.04, 0.088, 0.1);
    if (ex.has('facepaint')) for (const sd of [-1, 1]) put(hb, new THREE.BoxGeometry(0.009, 0.035, 0.006), slot.trim, sd * 0.058, 0.055, 0.086, 0, sd * 0.5, 0);
    // the weapon, in the hand as the code figure holds it
    const hi = new THREE.Color(L.weaponColor || L.trim || hero.colorHi), wp = hero.weapon, off = hero.offhand || 'none', two = ['twin', 'claw', 'claws', 'gauntlet', 'twinguns', 'tonfa', 'needles'].includes(wp);
    const FIST = [1.12, 0.62, 1.3], openStyle = ['palm', 'caster', 'throw', 'claw'].includes(hero.melee);
    const inHand = (bone, w) => { if (!bone) return; const k = new THREE.Group(); k.scale.set(1 / FIST[0], 1 / FIST[1], 1 / FIST[2]); k.position.y = -0.075; k.add(w); bone.add(k); };
    this.kind = wp; this.held = { _r: !['none', 'bow', 'shield', 'kite'].includes(wp), _l: two || wp === 'bow' || (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) };
    if (!['none', 'bow', 'shield', 'kite'].includes(wp)) { const w = weapon(wp, hi, fxc); inHand(this.b.hand_r, w); this.weapon = w; }
    if (two) inHand(this.b.hand_l, weapon(wp, hi, fxc));
    if (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) inHand(this.b.hand_l, weapon(off, hi, fxc));
    if ((off === 'scabbard' || hero.melee === 'iai') && this.b.pelvis) { const sc = weapon('scabbard', hi, fxc); sc.position.set(0.17, 0.02, -0.1); sc.rotation.set(0.5, Math.PI, 0); this.b.pelvis.add(sc); }
    if ((wp === 'shield' || off === 'shield') && this.b.forearm_l) { const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), slot.metal); sd.rotation.z = Math.PI / 2; sd.position.set(0.09, -0.13, 0); sd.castShadow = true; this.b.forearm_l.add(sd); const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), slot.trim); boss.position.y = -0.02; sd.add(boss); }
    if (wp === 'bow' && this.b.hand_l) { const bw = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), toon(0x6a4a2c)); bw.rotation.set(0, Math.PI / 2, Math.PI / 2); inHand(this.b.hand_l, bw); }
    for (const sfx of ['_l', '_r']) if (this.b['hand' + sfx] && (this.held[sfx] || !openStyle)) this.b['hand' + sfx].scale.set(...FIST);
    this.cur = {}; this.target = POSES.idle; this.rate = 14;
    this.bladed = ['blade', 'katana', 'great', 'greatsword', 'twin', 'spear', 'sickle', 'claw', 'claws', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon', 'staff', 'scythe', 'axe', 'whip', 'chain', 'rapier', 'tonfa', 'nunchaku', 'bonesword', 'umbrella', 'wheel'].includes(wp);
    this.stance = STANCES[hero.stance] || POSES.idle;
    this.snap(this.stance);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; this._apply(this.target, 1); }
  update(dt) { this._apply(this.target, Math.min(1, dt * this.rate)); }
  _apply(p, k) {
    const c = this.cur, ch = (key, i, v) => { const id = key + i; c[id] = (c[id] ?? v) + (v - (c[id] ?? v)) * k; return c[id]; };
    const s = (key, d = 0) => ch(key, '', p[key] ?? d), v = (key, i) => ch(key, i, (p[key] || [0, 0, 0])[i] || 0), b = this.b, set = (bone, x, y, z) => { if (bone) bone.rotation.set(x, y, z); };
    this.tilt.position.y = s('hy'); this.tilt.rotation.set(s('pitch') * D, s('yaw') * D, s('lean') * D);
    const bend = s('bend') * D, twist = s('twist') * D;
    set(b.spine, bend * 0.55, twist * 0.55, 0); set(b.chest, bend * 0.45, twist * 0.45, 0);
    set(b.head, 0, s('head') * D, 0);
    for (const [key, sfx, m] of [['L', '_l', 1], ['R', '_r', -1]]) {
      const a0 = v('a' + key, 0), a1 = v('a' + key, 1), a2 = v('a' + key, 2), l0 = v('l' + key, 0), l1 = v('l' + key, 1), l2 = v('l' + key, 2);
      set(b['upperarm' + sfx], -a0 * D, -m * Math.min(15, Math.max(0, a2) * 0.14) * D, m * a1 * D); set(b['forearm' + sfx], -a2 * 0.86 * D, 0, 0);
      set(b['thigh' + sfx], -l0 * D, 0, m * l2 * D); set(b['shin' + sfx], l1 * D, 0, 0);
      set(b['foot' + sfx], Math.max(-0.9, Math.min(0.9, (l0 - l1) * D)), 0, 0);      // the sole stays near level
    }
  }
  unspin() { if ((this.cur.yaw || 0) > 180) this.cur.yaw -= 360; }
  hand(right = true) { const bone = this.b[right ? 'hand_r' : 'hand_l']; return bone ? bone.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.05, 0)) : this.root.position.clone().add(new THREE.Vector3(0, 1, 0)); }
  tint(color, amount) { for (const m of this.mats) { m.emissive.set(amount > 0 ? color : 0x000000); m.emissiveIntensity = amount; } }
}
