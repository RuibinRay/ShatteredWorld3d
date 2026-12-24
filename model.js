// model.js: a fighter made from the modelled kit (assets/fighter_kit.glb, built by tools/make_fighter_kit.py) instead of
// the code-built figure. One kit holds a smooth body, a head with a face, hair styles, outfits and extras, all skinned to
// one skeleton. A hero shows the parts its look asks for (data/looks.json, data/style.json), in its own colours, cel-shaded
// with an ink outline. It answers the same calls as Figure (setPose, snap, update, hand, tint, unspin), so the game does
// not care which one it has. The kit's bones all point straight up with no roll, so the pose angles go on as they are.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { POSES, weapon as boxWeapon, stanceFor, runFor, winFor } from './figure.js';
import { forge, forgeLeft, shieldFor, bowFor, scabbardFor } from './weapons.js';
import { dress } from './gear.js';
const OLDW = location.search.includes('oldweapons');      // ?oldweapons: the box weapons of rounds 4 to 31, to compare

const D = Math.PI / 180, SKIN = 0xe0b088;
// the pose channels: [name in the figure's state, key in a pose, index in that key or -1]
const CH = ['hy', 'pitch', 'yaw', 'lean', 'twist', 'bend', 'head', 'tL', 'tR'].map((k) => [k, k, -1]).concat(['aL', 'aR', 'lL', 'lR'].flatMap((k) => [0, 1, 2].map((i) => [k + i, k, i])));
const ZERO = [0, 0, 0], want = (p, key, i) => (i < 0 ? p[key] ?? 0 : (p[key] || ZERO)[i] || 0);
// each channel is a spring, so a pose arrives with a little overshoot and settles. The head and the forearms are softer
// and come round late; the legs and the height are stiffer and barely overshoot.
const SOFT = { head: 0.6, aL2: 0.85, aR2: 0.85, lL0: 1.15, lR0: 1.15, lL1: 1.15, lR1: 1.15, hy: 1.1 };
const DAMP = { hy: 0.9, pitch: 0.9, yaw: 0.85, lL0: 0.85, lR0: 0.85, lL1: 0.85, lR1: 0.85, lL2: 0.9, lR2: 0.9 };
const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
let KIT = null; const PARTS = new Set();
export async function loadKit(url) {
  try { const g = await new GLTFLoader().loadAsync(url); KIT = g.scene; KIT.traverse((o) => { if (o.isMesh) PARTS.add(o.name.split('__')[0]); }); hangSkirts(); return PARTS.has('body'); } catch (e) { KIT = null; return false; }
}
// Long skirts hang (round 25). With one leg forward and one back, a robe's cloth was stretched between the two thighs
// into a fan of faces: pale where the rim light caught them, black where the ink shell came through. It showed on 17
// heroes at every stride, from the side and from behind, which is where the game's camera is. For the four long outfits:
//   - shin and foot weights go to the thigh of the same side;
//   - from the hip down part of the thighs' weight goes to the pelvis, 30% at the front of the skirt and 62% at the back;
//   - under a robe or a kimono the trousers are drawn in the robe's own cloth (the material line in ModelFigure), so
//     where a knee presses through the hanging skirt it reads as the cloth lying over the leg.
// Tried first and dropped: 62% all round with dark trousers (a standing leg showed through the front of six
// ankle-length skirts, and the reviewer marked them down), and moving only the shin and foot weights (the fan stayed:
// it is made by the two thighs pulling apart, not by the shins).
function hangSkirts() {
  const done = new Set();
  KIT.traverse((o) => {
    if (!o.isSkinnedMesh || !/^out_(robe|kimono|coat|dress)__/.test(o.name) || done.has(o.geometry)) return;
    done.add(o.geometry);
    const names = o.skeleton.bones.map((bn) => bn.name), ix = (n) => names.indexOf(n);
    const up = new Map([[ix('shin_l'), ix('thigh_l')], [ix('foot_l'), ix('thigh_l')], [ix('shin_r'), ix('thigh_r')], [ix('foot_r'), ix('thigh_r')]]);
    const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight;
    const pel = ix('pelvis'), legs = [ix('thigh_l'), ix('thigh_r')], FRONT = 0.3, BACK = 0.62;
    if (!SI || !SW || pel < 0) return;
    for (let v = 0; v < P.count; v++) {
      const w = new Map();
      for (let k = 0; k < 4; k++) {
        const x = SW.getComponent(v, k); if (x <= 0) continue;
        let bn = SI.getComponent(v, k); if (up.has(bn)) bn = up.get(bn);
        w.set(bn, (w.get(bn) || 0) + x);
      }
      // below the hips part of the thighs' pull goes to the pelvis: a little at the front, most at the back
      const down = Math.min(1, Math.max(0, (0.9 - P.getY(v)) / 0.5)), back = Math.min(1, Math.max(0, 0.5 - P.getZ(v) / 0.12)), share = down * (FRONT + (BACK - FRONT) * back);
      if (share > 0) for (const bn of legs) { const x = w.get(bn); if (!x) continue; w.set(bn, x * (1 - share)); w.set(pel, (w.get(pel) || 0) + x * share); }
      const top = [...w.entries()].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((t, e) => t + e[1], 0) || 1;
      for (let k = 0; k < 4; k++) { SI.setComponent(v, k, top[k] ? top[k][0] : 0); SW.setComponent(v, k, top[k] ? top[k][1] / sum : 0); }
    }
    SI.needsUpdate = true; SW.needsUpdate = true;
  });
}
export const kitParts = () => [...PARTS];

// what a look asks for, and the nearest part if the kit does not have it yet
const HAIR = { short: ['hair_short'], spiky: ['hair_spiky'], long: ['hair_long'], ponytail: ['hair_ponytail'], bun: ['hair_bun'], topknot: ['hair_topknot'], bob: ['hair_bob'], braid: ['hair_braid'], mohawk: ['hair_mohawk'],
  hood: ['head_hood'], helmet: ['head_helmet'], hat: ['hair_short', 'head_hat'], widehat: ['hair_short', 'head_widehat'], mask: ['hair_short', 'head_mask'], horns: ['hair_spiky', 'head_horns'], bald: [] };
const NEAR = { hair_bun: 'hair_ponytail', hair_topknot: 'hair_ponytail', hair_bob: 'hair_short', hair_braid: 'hair_long', hair_mohawk: 'hair_spiky', hair_ponytail: 'hair_long', hair_spiky: 'hair_short', hair_long: 'hair_short',
  head_hood: 'hair_long', head_helmet: 'hair_short', out_kimono: 'out_robe', out_robe: 'out_coat', out_cloak: 'out_coat', out_jacket: 'out_gi', out_suit: 'out_jacket', out_dress: 'out_robe', out_vest: 'out_gi', out_gi: 'out_coat', out_armor: 'out_coat', ex_pauldron: 'ex_shoulderpads', ex_sash: 'ex_belt' };
const have = (p) => { for (let k = 0; k < 4 && p && !PARTS.has(p); k++) p = NEAR[p]; return p && PARTS.has(p) ? p : null; };
// round 9: signature parts (look.sig). A head_ part takes the place of the hair style's headgear unless it is worn on top of
// it; a hair_ part takes the place of the hair; out_ of the outfit; ex_ is added. A part the kit lacks changes nothing.
const ON_TOP = new Set(['head_veil', 'head_crown', 'head_mouthmask']);
// the kit's masks and the wrap show the eyes through slits, so only the visor hides the face (docs/sw3d_kit.md, round 9)
const HIDES = { head_wrap: ['hair'], head_visor: ['hair', 'face'], head_wolfhood: ['hair'], head_beakhood: ['hair'], head_hood: ['hair'], head_helmet: ['hair'] };
const SHORT_UNDER = new Set(['head_cowboy', 'head_tophat', 'head_capgoggles', 'head_crown']);
export const EXPRS = ['calm', 'angry', 'shout', 'hurt'];

export class ModelFigure {
  constructor(hero) {
    const L = hero.look || {}, fxc = new THREE.Color(hero.fx[0]), ex = new Set(L.extras || []), outfit = (L.sig || []).includes('ex_poncho') && L.outfit === 'cloak' ? 'jacket' : L.outfit || 'gi';      // under a poncho: a shirt and trousers, not a cloak to the shins
    const skinC = new THREE.Color(L.skin || SKIN), hairC = new THREE.Color(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3)), lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
    if (lum(skinC) < 0.1 || Math.hypot(skinC.r - hairC.r, skinC.g - hairC.g, skinC.b - hairC.b) < 0.12) skinC.lerp(new THREE.Color(SKIN), 0.6);
    // cel shading with an anime rim: a soft light along the silhouette, and on hair a shine band across the top (the
    // "angel ring"). Both are added in the toon shader, so every slot keeps its own colour and the outline is unchanged
    const rimC = new THREE.Color(hero.colorHi || 0xffffff).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(0.22);
    const toon = (c, hairBand = false) => {
      const m = new THREE.MeshToonMaterial({ color: c, gradientMap: RAMP });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uRim = { value: rimC }; sh.uniforms.uBand = { value: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.6).multiplyScalar(hairBand ? 0.32 : 0) };
        sh.fragmentShader = 'uniform vec3 uRim;\nuniform vec3 uBand;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
          { vec3 nv = normalize( normal ); float rim = 1.0 - clamp( dot( nv, normalize( vViewPosition ) ), 0.0, 1.0 );
            outgoingLight += uRim * smoothstep( 0.55, 0.85, rim );
            outgoingLight += uBand * smoothstep( 0.28, 0.42, nv.y ) * ( 1.0 - smoothstep( 0.5, 0.66, nv.y ) ); }
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'toonrim';
      return m;
    };
    const clothC = new THREE.Color(L.cloth || hero.color), trimC = new THREE.Color(L.trim || hero.colorHi), darkC = new THREE.Color(L.dark || 0x2c2e3c);
    const irisC = new THREE.Color(L.eye || hero.colorHi); if (lum(irisC) > 0.55) irisC.multiplyScalar(0.62);
    const slot = { skin: toon(skinC), hair: toon(hairC, true), cloth: toon(clothC), trim: toon(trimC), dark: toon(darkC), metal: toon(clothC.clone().lerp(new THREE.Color(0xaeb6c4), 0.22)),
      eye: new THREE.MeshBasicMaterial({ color: 0x17141c }), white: new THREE.MeshBasicMaterial({ color: 0xe6e2dc }), iris: new THREE.MeshBasicMaterial({ color: irisC }), mouth: new THREE.MeshBasicMaterial({ color: 0x5a1c24 }) };
    const boots = toon(trimC.clone().lerp(darkC, 0.5)), faceLine = new THREE.MeshBasicMaterial({ color: 0x1c1820 });
    this.mats = [...Object.values(slot), boots].filter((m) => m.emissive); const tintMore = (m) => { this.mats.push(m); return m; };
    const ink = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
    ink.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\n  transformed += normalize( objectNormal ) * 0.011;\n#endif'); };
    // the parts this hero wears
    const want = new Set(['body', 'head', 'legs_boots']), only = new Set();
    if ((L.sig || []).includes('ex_mawashi')) want.delete('legs_boots');
    const sumo = (L.sig || []).includes('ex_mawashi');
    if (outfit !== 'dress' && !sumo) want.add('legs_pants');
    let sigOut = false, hairParts = (HAIR[L.hairStyle || 'short'] || HAIR.short).map(have).filter(Boolean), outPart = outfit !== 'bare' ? have('out_' + outfit) : null;
    for (const q of L.sig || []) {
      const [p, objSlot] = q.split('__'); if (!PARTS.has(p)) continue;
      if (objSlot) only.add(q);
      if (p.startsWith('head_') && !ON_TOP.has(p)) hairParts = hairParts.filter((h) => !h.startsWith('head_'));
      if (SHORT_UNDER.has(p) && !(L.sig || []).some((x) => x.startsWith('hair_'))) hairParts = [...hairParts.filter((h) => !h.startsWith('hair_')), 'hair_short'];
      else if (p.startsWith('hair_')) hairParts = hairParts.filter((h) => !h.startsWith('hair_'));
      else if (p.startsWith('out_')) { outPart = null; sigOut = true; }
      want.add(p);
    }
    for (const q of hairParts) want.add(q);
    if (outPart) want.add(outPart);
    for (const e of ex) { const q = have('ex_' + e); if (q && !(sumo && e === 'belt')) want.add(q); }
    if (outfit === 'gi' || outfit === 'kimono') { const q = have('ex_sash'); if (q) want.add(q); }
    const hidden = new Set([...want].flatMap((p) => HIDES[p] || []));
    if (hidden.has('hair')) for (const p of [...want]) if (p.startsWith('hair_')) want.delete(p);
    // the face: one of the set's four expressions shows at a time; the old single face if the kit has no sets
    const set = L.face || (L.gender === 'f' ? 'soft' : 'sharp'), faces = EXPRS.map((e) => 'face_' + set + '_' + e).filter((p) => PARTS.has(p));
    if (!hidden.has('face')) for (const p of faces.length ? faces : ['face']) want.add(p);
    this.faces = {}; this.eyeBits = []; this.blinking = false;
    const under = new Set(), fem = L.gender === 'f';
    if (outfit === 'cloak' && !sigOut) under.add('out_coat__cloth');
    if (!sigOut && (outfit === 'cloak' || (fem && ['vest', 'jacket', 'gi'].includes(outfit)))) under.add('out_suit__white');
    const near = Math.hypot(darkC.r - skinC.r, darkC.g - skinC.g, darkC.b - skinC.b) < 0.3, underM = tintMore(toon(L.shirt ? new THREE.Color(L.shirt) : outfit === 'cloak' ? clothC.clone().multiplyScalar(0.55) : near ? (lum(darkC) > 0.2 ? 0x24222a : 0xe8e4da) : darkC));
    const paleM = toon(0xeeeae2);     // a white mask or hat band lit like cloth: the unlit white face-paint glows under bloom
    const maskM = toon(Math.max(darkC.r, darkC.g, darkC.b) > 0.3 || Math.max(clothC.r, clothC.g, clothC.b) > 0.4 ? 0xf2efe8 : darkC);
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt);
    const b = { slim: [0.9, 1.02, 0.9], heavy: [1.32, 1.0, 1.28], small: [0.86, 0.82, 0.86], tall: [1.04, 1.12, 1.04] }[L.build] || [1, 1, 1];
    this.root.scale.set(...b);
    const inst = cloneSkinned(KIT); this.tilt.add(inst);
    this.b = {}; const outlines = [], drop = [];
    inst.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (!o.isMesh) return;
      const [part, s] = o.name.split('__'), isFace = part.startsWith('face');
      if ((!want.has(part) && !under.has(o.name)) || ([...only].some((q) => q.startsWith(part + '__')) && !only.has(o.name))) { drop.push(o); return; }
      o.material = under.has(o.name) ? underM : part === 'legs_boots' ? boots : part === 'legs_pants' && (outfit === 'robe' || outfit === 'kimono') ? slot.cloth : part === 'head_mask' ? maskM : s === 'white' && part.startsWith('head_') ? paleM : isFace && s === 'dark' ? faceLine : slot[s] || slot.cloth; o.castShadow = !isFace; o.frustumCulled = false;
      if (isFace && part !== 'face') { const e = part.split('_').pop(); (this.faces[e] ||= []).push(o); if (s === 'white' || s === 'iris') { o.userData.expr = e; this.eyeBits.push(o); } }
      if (o.isSkinnedMesh && !isFace) outlines.push(o);
    });
    for (const o of drop) o.parent.remove(o);
    this.expr = null; this.setExpr('calm');
    for (const o of outlines) { const ol = new THREE.SkinnedMesh(o.geometry, ink); ol.bind(o.skeleton, o.bindMatrix); ol.frustumCulled = false; o.parent.add(ol); ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); }
    // the shape seen through a wall (xray): the same parts once more in one flat colour with a dark edge, drawn only where something
    // stands at least 0.6 m nearer than they do. Drawn after the world and before the fighter, so a body never hides itself
    { const c = new THREE.Color(hero.color), hsl = c.getHSL({}); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.min(0.62, Math.max(0.5, hsl.l))); const mk = (color, grow) => { const m = new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\n  transformed += normalize( objectNormal ) * ' + grow + ';\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n  vec4 nearer = mvPosition; nearer.xyz *= 1.0 - 0.6 / max( 1.0, length( mvPosition.xyz ) ); nearer = projectionMatrix * nearer; gl_Position.z = nearer.z / nearer.w * gl_Position.w;'); }; m.customProgramCacheKey = () => 'xray' + grow; return m; };
      const edge = mk(0x14121a, '0.05'), fill = mk(c, '0.004'); this.behind = [];
      for (const o of outlines) for (const [m, order] of [[edge, 1], [fill, 1.5]]) { const x = new THREE.SkinnedMesh(o.geometry, m); x.bind(o.skeleton, o.bindMatrix); x.frustumCulled = false; x.visible = false; x.renderOrder = order; x.userData.xray = true; o.parent.add(x); x.position.copy(o.position); x.quaternion.copy(o.quaternion); x.scale.copy(o.scale); this.behind.push(x); } }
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
    const weapon = (kind, a, b, left) => (OLDW ? null : kind === 'scabbard' ? scabbardFor(hero, a, b) : kind === wp ? (left ? forgeLeft(hero, a, b) : forge(hero, a, b)) : null) || boxWeapon(kind, a, b);
    this.weapons = [];                                                  // everything held, either hand (game.js measures how far a blow's striking part reaches)
    const inHand = (bone, w) => { if (!bone) return; this.weapons.push(w); const k = new THREE.Group(); k.scale.set(1 / FIST[0], 1 / FIST[1], 1 / FIST[2]); k.position.y = -0.075; k.add(w); bone.add(k); };
    this.kind = wp; this.held = { _r: !['none', 'bow', 'shield', 'kite'].includes(wp), _l: two || wp === 'bow' || (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) };
    if (!['none', 'bow', 'shield', 'kite'].includes(wp)) { const w = weapon(wp, hi, fxc); if (wp === 'gun') { w.scale.setScalar(1.3); w.rotation.x = OLDW ? -Math.PI / 2 : Math.PI / 2; } inHand(this.b.hand_r, w); this.weapon = w; }      // a revolver big enough to read
    if (two) { const w = weapon(wp, hi, fxc, true); inHand(this.b.hand_l, w); this.weaponL = w; }
    if (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) inHand(this.b.hand_l, weapon(off, hi, fxc));
    if ((off === 'scabbard' || hero.melee === 'iai') && this.b.pelvis) { const sc = weapon('scabbard', hi, fxc); sc.position.set(0.17, 0.02, -0.1); sc.rotation.set(0.5, Math.PI, 0); this.b.pelvis.add(sc); }
    if ((wp === 'shield' || off === 'shield') && this.b.forearm_l && !OLDW) { const sd = shieldFor(hero, slot.metal.color, slot.trim.color); sd.position.set(0.1, -0.13, 0); this.b.forearm_l.add(sd); }
    else if ((wp === 'shield' || off === 'shield') && this.b.forearm_l) { const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), slot.metal); sd.rotation.z = Math.PI / 2; sd.position.set(0.09, -0.13, 0); sd.castShadow = true; this.b.forearm_l.add(sd); const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), slot.trim); boss.position.y = -0.02; sd.add(boss); }
    if (wp === 'bow' && this.b.hand_l && !OLDW) inHand(this.b.hand_l, bowFor(hero, fxc));
    else if (wp === 'bow' && this.b.hand_l) { const bw = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), toon(0x6a4a2c)); bw.rotation.set(0, Math.PI / 2, Math.PI / 2); inHand(this.b.hand_l, bw); }
    // a heavy build is more than a wider figure: mass on the bones, from the rest pose, in the outfit's own material.
    // A belly and a broad chest, thick upper arms and forearms, thighs and calves; a sumo's belly is bigger and bare.
    // Each piece is placed in rest-pose space (Y up, facing +Z) and carried by its bone, with its own ink shell
    if (L.build === 'heavy') {
      this.root.updateMatrixWorld(true);
      const bare = outfit === 'bare', sumoB = (L.sig || []).includes('ex_mawashi'), armor = outfit === 'armor';
      const robed = ['robe', 'coat', 'cloak', 'dress', 'kimono'].includes(outfit), torsoM = bare ? slot.skin : armor ? slot.metal : slot.cloth, armM = bare || outfit === 'vest' ? slot.skin : slot.cloth, legM = sumoB ? slot.skin : robed ? slot.cloth : slot.dark;
      const inkR = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide }), sph = new THREE.SphereGeometry(1, 14, 10), P = new THREE.Vector3();
      const topG = new THREE.CylinderGeometry(1, 0.84, 2, 8), lowG = new THREE.CylinderGeometry(0.9, 0.7, 2, 8), boxG = new THREE.BoxGeometry(2, 2, 2), rereG = new THREE.CylinderGeometry(0.95, 0.8, 2, 8), mass = (bone, m, x, y, z, rx, ry, rz, geo) => { if (!bone) return; const plateT = armor && m === slot.metal && !geo; const o = new THREE.Mesh(geo || (plateT ? (bone === this.b.spine ? lowG : topG) : sph), m); if (plateT) { rx *= 0.86; ry *= 0.84; rz *= 0.66; } o.castShadow = true; bone.add(o); P.set(x, y, z); this.root.localToWorld(P); bone.worldToLocal(P); o.position.copy(P); const bs = new THREE.Vector3(); bone.getWorldScale(bs); const rs = this.root.scale; o.scale.set(rx * rs.x / bs.x, ry * rs.y / bs.y, rz * rs.z / bs.z); const e = new THREE.Mesh(o.geometry, inkR); e.scale.setScalar(1.07); o.add(e); };
      const belly = sumoB ? [0.27, 0.25, 0.24, 0.12] : [0.19, 0.19, 0.16, 0.07];
      mass(this.b.spine, torsoM, 0, 1.0, belly[3], belly[0], belly[1], belly[2]);
      mass(this.b.chest, torsoM, 0, 1.25, 0.04, 0.21, 0.14, 0.13);
      for (const sd of [-1, 1]) { const S = sd < 0 ? '_r' : '_l';
        if (armor) { mass(this.b['upperarm' + S], slot.metal, sd * 0.198, 1.28, 0, 0.075, 0.12, 0.075, rereG); mass(this.b['forearm' + S], slot.metal, sd * 0.21, 1.0, 0, 0.068, 0.1, 0.048, boxG); }      // plate on the arms, not stacked balls
        else { mass(this.b['upperarm' + S], armM, sd * 0.198, 1.28, 0, 0.08, 0.13, 0.08); mass(this.b['forearm' + S], armM, sd * 0.21, 1.02, 0, 0.065, 0.11, 0.065); }
        mass(this.b['thigh' + S], legM, sd * 0.1, 0.7, 0.02, 0.11, 0.19, 0.11); mass(this.b['shin' + S], legM, sd * 0.095, 0.32, -0.02, 0.075, 0.13, 0.075); }
      if (ex.has('beard') && L.hairStyle !== 'hood') { const bd = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 6), slot.hair); bd.rotation.x = Math.PI; if (hb) { hb.add(bd); P.set(0, 1.4, 0.09); this.root.localToWorld(P); hb.worldToLocal(P); bd.position.copy(P); } }      // a long beard to the chest (Hollis, Brann)
    }
    if (ex.has('goggles') && hb && L.hairStyle !== 'hood') {      // brass goggles pushed up on the forehead (Tessa, Dyna)
      this.root.updateMatrixWorld(true); const gg = new THREE.Group(), brass = toon(0xb8862a), glass = new THREE.MeshBasicMaterial({ color: 0x9fe0ff }), Q = new THREE.Vector3(0, 1.69, 0.07);
      for (const sd of [-1, 1]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.014, 6, 16), brass); rim.position.x = sd * 0.048; const ln = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), glass); ln.position.set(sd * 0.048, 0, 0.006); gg.add(rim, ln); }
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.013, 4, 24), toon(0x3a2a20)); strap.rotation.x = Math.PI / 2; strap.position.z = -0.08; gg.add(strap);
      this.root.localToWorld(Q); hb.worldToLocal(Q); gg.position.copy(Q); gg.rotation.x = -0.3; gg.scale.copy(this.root.getWorldScale(new THREE.Vector3())).divide(hb.getWorldScale(new THREE.Vector3())).multiplyScalar(1.45); hb.add(gg);
    }
    if (L.stripes) {      // bands of a second colour round the torso: Apis's orange-and-black jumper
      this.root.updateMatrixWorld(true); const sm = toon(new THREE.Color(L.stripes)), BG = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), rs = this.root.scale;
      for (const [bone, y, rx, rz] of [[this.b.chest, 1.34, 0.168, 0.13], [this.b.chest, 1.22, 0.16, 0.125], [this.b.spine, 1.1, 0.145, 0.115], [this.b.spine, 0.98, 0.15, 0.115]]) { if (!bone) continue;
        const o = new THREE.Mesh(BG, sm), Q = new THREE.Vector3(0, y, 0); this.root.localToWorld(Q); bone.worldToLocal(Q); o.position.copy(Q); const bs = new THREE.Vector3(); bone.getWorldScale(bs); o.scale.set(rx * rs.x / bs.x, 0.05 * rs.y / bs.y, rz * rs.z / bs.z); bone.add(o); }
    }
    dress(this, hero, L, fxc);      // this hero's own pieces over the outfit (gear.js)
    for (const sfx of ['_l', '_r']) if (this.b['hand' + sfx] && (this.held[sfx] || !openStyle)) this.b['hand' + sfx].scale.set(...FIST);
    this.cur = {}; this.vel = {}; for (const [id] of CH) { this.cur[id] = 0; this.vel[id] = 0; }
    this.target = POSES.idle; this.rate = 14; this.t = Math.random() * 20;
    this.bladed = ['blade', 'katana', 'great', 'greatsword', 'twin', 'spear', 'sickle', 'claw', 'claws', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon', 'staff', 'scythe', 'axe', 'whip', 'chain', 'rapier', 'stinger', 'tonfa', 'nunchaku', 'bonesword', 'umbrella', 'wheel'].includes(wp);
    this.stance = stanceFor(hero); this.run = runFor(hero); this.win = winFor(hero);
    this.snap(this.stance);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; for (const [id, key, i] of CH) { this.cur[id] = want(this.target, key, i); this.vel[id] = 0; } this._pose(0); }
  update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1); this.t += dt;
    const p = this.target, c = this.cur, v = this.vel, w0 = this.rate * 1.6, n = Math.min(8, Math.max(1, Math.ceil(dt * w0 / 0.6))), h = dt / n;
    for (let k = 0; k < n; k++) for (const [id, key, i] of CH) { const w = w0 * (SOFT[id] || 1); v[id] += (w * w * (want(p, key, i) - c[id]) - 2 * (DAMP[id] || 0.66) * w * v[id]) * h; c[id] += v[id] * h; }
    this._pose(p === this.stance ? 1 : 0.25);
  }
  // calm: 1 standing in the stance (the body breathes and shifts its weight), less in the middle of a move
  _pose(calm) {
    const c = this.cur, v = this.vel, b = this.b, t = this.t, set = (bone, x, y, z) => { if (bone) bone.rotation.set(x, y, z); };
    const br = Math.sin(t * 2.1) * calm, sway = Math.sin(t * 0.8) * calm, up = Math.abs(c.pitch) > 50 ? 0 : 1;
    this.tilt.position.y = c.hy + 0.006 * br; this.tilt.rotation.set(c.pitch * D, c.yaw * D, (c.lean + 1.1 * sway) * D);
    const bend = (c.bend + 1.3 * br) * D, twist = (c.twist + 1.6 * sway) * D;
    set(b.spine, bend * 0.55, twist * 0.55, 0); set(b.chest, bend * 0.45, twist * 0.45, 0);
    set(b.head, -Math.max(-30, Math.min(40, c.bend)) * 0.4 * D * up, (c.head + 2.5 * Math.sin(t * 0.53) * calm) * D, 0);
    for (const [key, sfx, m] of [['L', '_l', 1], ['R', '_r', -1]]) {
      const a = 'a' + key, l = 'l' + key, a0 = c[a + 0], a1 = c[a + 1] + 1.4 * br, a2 = c[a + 2], l0 = c[l + 0], l1 = c[l + 1], l2 = c[l + 2];
      set(b['upperarm' + sfx], -a0 * D, -m * (Math.min(15, Math.max(0, a2) * 0.14) + c['t' + key]) * D, m * a1 * D); set(b['forearm' + sfx], -a2 * 0.86 * D, 0, 0);
      set(b['hand' + sfx], Math.max(-0.5, Math.min(0.5, (v[a + 0] + v[a + 2]) * D * 0.012)), 0, 0);
      set(b['thigh' + sfx], -l0 * D, 0, m * l2 * D); set(b['shin' + sfx], l1 * D, 0, 0);
      set(b['foot' + sfx], Math.max(-0.9, Math.min(0.9, (l0 - l1) * D)), 0, 0);
    }
  }
  // the face's expression: calm, angry, shout or hurt (the game sets it from the fighter's state)
  // show the body through whatever stands before it, or stop
  xray(on) {
    if (on === !!this.xr) return; this.xr = on; for (const x of this.behind) x.visible = on;
    if (on && !this.ordered) { this.ordered = true; this.root.traverse((o) => { if (o.isMesh && !o.userData.xray && !o.material.transparent && o.renderOrder === 0) o.renderOrder = 2; }); }
  }
  setExpr(e) { if (e === this.expr || !this.faces[e]) return; this.expr = e; for (const [k, list] of Object.entries(this.faces)) for (const o of list) o.visible = k === e; if (this.blinking) this.blink(true, true); }
  // a blink: the whites and irises of the face showing go for a tenth of a second, leaving the lid lines
  blink(on, force) { if (on === this.blinking && !force) return; this.blinking = on; for (const o of this.eyeBits) if (o.userData.expr === this.expr) o.visible = !on; }
  unspin() { if (this.cur.yaw > 180) this.cur.yaw -= 360; if (this.cur.pitch < -180) this.cur.pitch += 360; }
  hand(right = true) { const bone = this.b[right ? 'hand_r' : 'hand_l']; return bone ? bone.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.05, 0)) : this.root.position.clone().add(new THREE.Vector3(0, 1, 0)); }
  tint(color, amount) { for (const m of this.mats) { m.emissive.set(amount > 0 ? color : 0x000000); m.emissiveIntensity = amount; } }
}
