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
import { HELMED, dress } from './gear.js';
import { Feet, armTo } from './feet.js';
import { faceTexture, showFace } from './face.js';
import { headOf, shapeOf, fitted } from './head.js';
import { mend, topOf, recollar, figure, figureOf, limbs, partOf, depthOf, under as trimmed, GIRTH } from './tailor.js';
import { costume, common, fineness, PAINT_DEF, PAINT_FRAG } from './paint.js';
import { Hand } from './hands.js';
import { hairFor } from './hair.js';
import { clothesFor } from './cloth.js';
const OLDW = location.search.includes('oldweapons');      // ?oldweapons: the box weapons of rounds 4 to 31, to compare
const OLDBODY = location.search.includes('oldbody');      // ?oldbody: the kit's one straight body, as it was modelled
const FLAT = location.search.includes('flat');      // ?flat: clothes in one flat colour each, as they were before the costumes were painted
const OLDHAIR = location.search.includes('oldhair') || OLDBODY;      // ?oldhair: the kit's eleven heads of hair
const CLOTH = !OLDBODY && !location.search.includes('oldcloth');      // ?oldcloth: the kit's tights, rubber boots and smooth skirts
const OLDFACE = location.search.includes('oldface');      // ?oldface: the kit's own few shapes for a face

const D = Math.PI / 180, SKIN = 0xe0b088;
// the pose channels: [name in the figure's state, key in a pose, index in that key or -1]
// what each one does is written at the top of poses.js
const CH = ['hy', 'pitch', 'yaw', 'lean', 'side', 'twist', 'hip', 'bend', 'head', 'nod', 'tL', 'tR', 'rL', 'rR', 'fL', 'fR', 'wL', 'wR'].map((k) => [k, k, -1]).concat(['aL', 'aR', 'lL', 'lR'].flatMap((k) => [0, 1, 2].map((i) => [k + i, k, i])));
const ZERO = [0, 0, 0], want = (p, key, i) => (i < 0 ? p[key] ?? 0 : (p[key] || ZERO)[i] || 0), LAYS = { wL: '_l', wR: '_r' };
// each channel is a spring, so a pose arrives with a little overshoot and settles. The head and the forearms are softer
// and come round late; the legs and the height are stiffer and barely overshoot.
const SOFT = { head: 0.6, nod: 0.7, wL: 0.8, wR: 0.8, fL: 0.8, fR: 0.8, aL2: 0.85, aR2: 0.85, lL0: 1.15, lR0: 1.15, lL1: 1.15, lR1: 1.15, hy: 1.1 };
const DAMP = { hy: 0.9, pitch: 0.9, yaw: 0.85, lL0: 0.85, lR0: 0.85, lL1: 0.85, lR1: 0.85, lL2: 0.9, lR2: 0.9 };
const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
// how far a raised arm keeps to the line straight ahead whatever the chest does: not at all hanging, wholly at shoulder height.
// A pose's arm numbers say where the arm goes from the hero's front (0 out = at the opponent, 90 forward = level); until
// 2026-12-24 the chest's turn and bend were added on top, and every straight punch, palm, throw and thrust went out sixty
// degrees to the side of its target
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), AHEAD = (a) => { const k = clamp((a - 15) / 50, 0, 1); return k * k * (3 - 2 * k) * (1 - 0.7 * clamp((a - 112) / 58, 0, 1)); };
// a weapon held in two hands: where along it (from the first hand) the second may hold, the hand slides between the two, and
// how near the pose must bring it before it takes hold
const GRIP2 = { aldric: [-0.24, -0.15, 0.6], nami: [-0.22, -0.13, 0.6], vesna: [0.24, 0.56, 0.6], ferra: [0.1, 0.36, 0.4], isolde: [0.2, 0.62, 0.36], orin: [0.2, 0.62, 0.36], vega: [0.2, 0.5, 0.3], maren: [0.55, 0.95, 0.4], lux: [0.2, 0.7, 0.4], hart: [0.2, 0.7, 0.4], isa: [0.14, 0.4, 0.26], nyra: [-0.13, -0.1, 0.34], mira: [-0.13, -0.1, 0.34], noct: [-0.13, -0.1, 0.34], convergence: [-0.14, -0.1, 0.34], sen: [-0.13, -0.1, 0.3], thorne: [-0.13, -0.1, 0.3] };
// the parts of a body that can touch the floor: a point on a bone and how thick the body is there
const RESTS = [['head', 0, 0.1, 0, 0.14], ['chest', 0, 0.14, 0, 0.13], ['spine', 0, 0.02, 0, 0.11], ['pelvis', 0, -0.02, -0.01, 0.12], ['upperarm_l', 0, 0, 0, 0.07], ['upperarm_r', 0, 0, 0, 0.07], ['forearm_l', 0, 0, 0, 0.05], ['forearm_r', 0, 0, 0, 0.05], ['hand_l', 0, -0.07, 0, 0.045], ['hand_r', 0, -0.07, 0, 0.045], ['shin_l', 0, 0, 0, 0.065], ['shin_r', 0, 0, 0, 0.065], ['foot_l', 0, -0.05, -0.04, 0.045], ['foot_r', 0, -0.05, -0.04, 0.045], ['foot_l', 0, -0.05, 0.12, 0.035], ['foot_r', 0, -0.05, 0.12, 0.035]];
// held this far up from where the forge puts the hand: a trident two and a half metres ahead of its owner went half a metre through whoever it struck
const HELD = { maren: 0.35 };
// how far a weapon is laid along the forearm when the pose does not say (LAY); what is worn on the fist rather than held always points along it (WORN)
const LAY = { katana: 30, blade: 30, greatsword: 26, great: 26, rapier: 60, stinger: 60, bonesword: 30, axe: 20, twin: 50, dagger: 50, sickle: 30, chain: 20, whip: 20, fan: 24, ribbon: 40, umbrella: 20, shuriken: 40, hammer: 26, club: 26 };
const WORN = { claw: 84, claws: 84, gauntlet: 90, tonfa: 90, mecharm: 90, needles: 74, cards: 50, gun: 0, twinguns: 90, flask: 0, bell: 20, puppet: 0, book: 0, lantern: 0, bow: 90, mirror: 20 };
const _m4 = new THREE.Matrix4(), _ea = new THREE.Euler(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), YUP = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0), ZAX = new THREE.Vector3(0, 0, 1);
let KIT = null, BONES = null; const PARTS = new Set();
// a coat's standing collar ended level with the jaw, and in a stance the jaw went down into it: in front it lies lower and open, behind it stands
function openCollars() {
  KIT.traverse((o) => {
    if (!o.isSkinnedMesh || !/^out_coat__/.test(o.name)) return; const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (y < 1.488 || Math.abs(P.getX(i)) > 0.115) continue; const u = Math.min(1, (y - 1.488) / 0.066), e = Math.max(0, Math.min(1, (z + 0.06) / 0.1)), f = e * e * (3 - 2 * e); P.setXYZ(i, P.getX(i) * (1 + u * (0.05 + 0.2 * f)), 1.488 + (y - 1.488) * (0.75 - 0.5 * f), z * (1 + u * (0.05 + 0.12 * f))); }
    P.needsUpdate = true; o.geometry.computeVertexNormals();
  });
  // the full mask hid the whole face: it ends under the nose and runs down to the jaw on either side, as in the roster art
  KIT.traverse((o) => {
    if (!o.isSkinnedMesh || !/^head_maskfull__/.test(o.name)) return; const P = o.geometry.attributes.position, cut = (x) => 1.588 - 0.075 * Math.pow(Math.min(1, Math.abs(x) / 0.082), 1.4);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), c = cut(x); if (y < c) P.setXYZ(i, x, c, P.getZ(i) - 0.004); }
    P.needsUpdate = true; o.geometry.computeVertexNormals();
  });
  // the tall collar was a tube up to the eyes, with a bar down each cheek: it stands behind the head to the ears, opens wide and falls to the breast in front
  KIT.traverse((o) => {
    if (!o.isSkinnedMesh || !/^ex_highcollar__/.test(o.name)) return; const P = o.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = Math.max(0, Math.min(1, (y - 1.455) / 0.165)), e = Math.max(0, Math.min(1, (z + 0.09) / 0.15)), f = e * e * (3 - 2 * e), wide = 1 + u * (0.28 + 0.42 * f); P.setXYZ(i, x * wide, 1.455 + (y - 1.455) * (0.74 - 0.42 * f), z * (1 + u * 0.22) + u * f * 0.012); }
    P.needsUpdate = true; o.geometry.computeVertexNormals();
  });
}
export async function loadKit(url) {
  try { const g = await new GLTFLoader().loadAsync(url); KIT = g.scene; KIT.traverse((o) => { if (o.isMesh) PARTS.add(o.name.split('__')[0]); if (o.isSkinnedMesh && o.name.startsWith('body__')) BONES = o.skeleton.bones.map((b) => b.name); }); if (!OLDBODY) { let skin = null; KIT.traverse((o) => { if (o.isSkinnedMesh && o.name === 'body__skin') skin = o.geometry; }); if (CLOTH) recollar(KIT); KIT.traverse((o) => { if (o.isSkinnedMesh && /^(out_|legs_|ex_(gloves|bandages))/.test(o.name)) mend(o.geometry, 9, /^out_(vest|jacket|gi|suit|kimono|robe|tailcoat|dress|armor)__(cloth|metal|white)/.test(o.name) ? skin : null, /__white/.test(o.name) ? 0.002 : 0.005); }); } hangSkirts(); roundFace(); if (!OLDBODY) openCollars(); loosen(); return PARTS.has('body'); } catch (e) { KIT = null; return false; }
}
// ── cloth and hair that follow the body (Ray, 2026-12-24) ──
// Every free end of the kit (a cape's hem, a coat's tails, a ponytail) carries how loose it is, 0 where it is sewn on to 1 at
// the tip, and what carries it: 0 the chest, 1 the hips, 2 the head. The body drags them: each of the three has one point on a
// spring that lags behind it (ModelFigure._sway), and the shader moves every loose vertex by its share of that, later towards
// the tip, so a cape streams in a run, swings on when the run stops and lies down again. No physics, one draw as before.
// On the side of the body that the cloth is pushed against it hardly moves: it does not go through the legs.
const LOOSE = [
  [/^ex_cape__/, 0, (x, y, z) => ((1.42 - y) / 1.08) ** 1.25], [/^out_cloak__/, 0.25, (x, y, z) => 0.95 * ((1.3 - y) / 0.98) ** 1.15], [/^ex_longscarf__/, 0, (x, y, z) => (1.38 - y) / 0.9], [/^ex_scarf__/, 0, (x, y, z) => 0.5 * (1.38 - y) / 0.36], [/^ex_poncho__/, 0, (x, y, z) => 0.32 * (1.36 - y) / 0.38],
  [/^out_(robe|kimono)__/, 1, (x, y, z) => 0.8 * (0.9 - y) / 0.86], [/^out_dress__/, 1, (x, y, z) => 0.55 * (0.92 - y) / 0.42], [/^out_coat__/, 1, (x, y, z) => 0.62 * (0.94 - y) / 0.42], [/^out_tailcoat__/, 1, (x, y, z) => 0.7 * (0.94 - y) / 0.47], [/^out_gi__/, 1, (x, y, z) => 0.1 * (0.93 - y) / 0.09],
  [/^ex_sash__/, 1, (x, y, z) => 0.38 * (0.98 - y) / 0.24], [/^ex_tail__/, 1, (x, y, z) => 0.6 * (-0.1 - z) / 0.45],
  [/^hair_long__/, 2, (x, y, z) => 0.55 * (1.58 - y) / 0.39], [/^hair_ponytail__/, 2, (x, y, z) => (z < -0.12 ? 0.55 * Math.hypot(y - 1.7, z + 0.12) / 0.4 : 0)], [/^hair_longponytail__/, 2, (x, y, z) => (z < -0.12 ? 0.85 * Math.hypot(y - 1.72, z + 0.12) / 0.74 : 0)],
  [/^hair_braid__/, 2, (x, y, z) => 0.6 * (1.5 - y) / 0.48], [/^hair_wild__/, 2, (x, y, z) => 0.5 * (Math.hypot(x, y - 1.62, z) - 0.15) / 0.36], [/^hair_spiky__/, 2, (x, y, z) => 0.1 * (Math.hypot(x, y - 1.62, z) - 0.15) / 0.1], [/^hair_flame__/, 2, (x, y, z) => 0.16 * (y - 1.74) / 0.2], [/^hair_mohawk__/, 2, (x, y, z) => 0.08 * (y - 1.74) / 0.12],
  [/^hair_(bob|short|bun|twinbuns|topknot)__/, 2, (x, y, z) => 0.07 * (1.62 - y) / 0.1], [/^ex_headband__/, 2, (x, y, z) => (z < -0.1 ? 0.5 * Math.hypot(y - 1.66, z + 0.1) / 0.24 : 0)], [/^ex_beard__/, 2, (x, y, z) => 0.06 * (1.52 - y) / 0.08], [/^head_veil__/, 2, (x, y, z) => 0.16 * (1.5 - y) / 0.15],
];
// a drawn face wants one clean line between light and shade, not a patch for every bump of the head: the front of the head
// takes most of its normals from an egg
function roundFace() {
  KIT.traverse((o) => { if (!o.isMesh || o.name !== 'head__skin' || o.geometry.userData.round) return; o.geometry.userData.round = true; const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, v = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(x) > 0.0935) continue; const k = Math.min(1, Math.max(0, (z - 0.005) / 0.03)) * 0.9; if (k <= 0) continue; v.set(N.getX(i), N.getY(i), N.getZ(i)); e.set(x / 0.0088, (y - 1.612) / 0.03, (z + 0.01) / 0.0125).normalize(); v.lerp(e, k).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
    N.needsUpdate = true; });
}
function loosen() {
  KIT.traverse((o) => { if (!o.isMesh || o.geometry.attributes.aLoose) return; const P = o.geometry.attributes.position, A = new Float32Array(P.count * 3), L = LOOSE.find(([re]) => re.test(o.name)), arm = o.isSkinnedMesh ? limbs(o).A : null;
    for (let i = 0; i < P.count; i++) { if (L) { const w = L[2](P.getX(i), P.getY(i), P.getZ(i)); A[i * 3] = w > 0 ? Math.min(1, w) : 0; A[i * 3 + 1] = L[1]; } if (arm) A[i * 3 + 2] = partOf(o.name, arm[i]); }
    o.geometry.setAttribute('aLoose', new THREE.BufferAttribute(A, 3)); });
}
// what hangs from the hips lies over the legs: each point of it is moved straight out from the middle of the body until it is clear of the
// thigh and the shin that are in its way, like a tent over them, and as far up as cloth of its length has to rise to get there
const SWAY_DEF = `attribute vec3 aLoose;
#ifdef SEWN
attribute vec3 aCut;
#endif
uniform vec3 uSw[6];
uniform float uSwT;
uniform vec3 uLg[7];
uniform vec3 uLr;
float gPush = 0.0;
vec3 clearOfLegs( vec3 p, vec3 rest, float az ) {
  vec2 d2 = p.xz - uLg[0].xz; float q = length( d2 ), need = 0.0; vec3 o = vec3( d2.x, 0.0, d2.y ) / max( q, 1e-4 ), ax = vec3( uLg[0].x, p.y, uLg[0].z );
  if ( az < 0.95 ) { float sg = rest.x > 0.0 ? 1.0 : -1.0; vec3 h = rest.x > 0.0 ? uLg[1] : uLg[4], k = rest.x > 0.0 ? uLg[2] : uLg[5], ft = rest.x > 0.0 ? uLg[3] : uLg[6]; float up = smoothstep( 0.3, 0.75, max( ( k.z - h.z ) / max( distance( k, h ), 1e-4 ), ( ft.z - h.z ) * 1.35 ) ) * smoothstep( 1.0, 0.8, rest.y ), a = max( 0.0, atan( sg * o.x, o.z ) );
    if ( up > 0.0 && a < 1.745 ) { a = mix( a, 1.047 + 0.4 * a, up ); o = vec3( sg * sin( a ), 0.0, cos( a ) ); p.xz = uLg[0].xz + o.xz * q; } }
  for ( int i = 0; i < 4; i ++ ) { vec3 a = i == 0 ? uLg[1] : i == 1 ? uLg[2] : i == 2 ? uLg[4] : uLg[5], b = i == 0 ? uLg[2] : i == 1 ? uLg[3] : i == 2 ? uLg[5] : uLg[6];
    vec3 u = b - a, w = ax - a; float bb = dot( o, u ), t = clamp( ( dot( u, w ) - bb * dot( o, w ) ) / max( dot( u, u ) - bb * bb, 1e-4 ), 0.0, 1.0 ), r = i == 0 || i == 2 ? mix( uLr.x, uLr.y, t ) : mix( uLr.y, uLr.z, t );
    vec3 c = a + u * t - ax; float al = dot( c, o ); vec3 l = c - o * al; l.y *= l.y > 0.0 ? 0.4 : 1.0; if ( al > 0.0 ) need = max( need, al + r - dot( l, l ) * 0.45 / r + max( 0.0, az - 1.0 ) * 0.1 ); }
  float len = max( 0.03, 1.04 - rest.y ), out1 = min( max( 0.0, need - q ), len * 0.84 ) * smoothstep( 1.0, 0.9, rest.y );
  gPush = smoothstep( 0.004, 0.035, out1 );
#ifdef SEWN
  out1 += gPush * ( 1.0 - aCut.z ) * 0.008;
#endif
  float rise = len - sqrt( max( 1e-5, len * len - out1 * out1 ) ); if ( az <= 1.0 ) rise = min( rise, max( 0.0, 0.925 - rest.y ) * 0.85 );
  p += o * out1; p.y += rise + max( 0.0, az - 1.0 ) * 0.14 * smoothstep( 0.02, 0.16, out1 ); return p; }
vec3 swayed( vec3 p, vec3 rest, vec3 al ) {
  vec3 s0 = al.y < 0.5 ? uSw[0] : al.y < 1.5 ? uSw[1] : uSw[2], s1 = al.y < 0.5 ? uSw[3] : al.y < 1.5 ? uSw[4] : uSw[5];
  vec3 s = mix( s0, s1, al.x * 0.85 ); float r = length( s.xz ), side = dot( normalize( rest.xz + vec2( 1e-4 ) ), s.xz / max( r, 1e-4 ) );
  float q = al.x * mix( 1.0, mix( 0.08, 1.0, smoothstep( -0.3, 0.65, side ) ), smoothstep( 0.02, 0.1, r ) );
  vec3 off = s * q; float fl = sin( uSwT * 13.0 + rest.y * 9.0 + rest.x * 4.0 ) * 0.09 * min( r, 0.6 ) + sin( uSwT * 1.9 + rest.y * 4.0 + rest.x * 2.0 ) * 0.022;
  vec2 n = normalize( rest.xz + vec2( 1e-4 ) ); off.xz += n * max( fl, -0.01 ) * al.x; off.y += 0.42 * dot( off.xz, off.xz ) / ( 0.22 + al.x );
  if ( al.y > 0.2 && al.y < 0.3 ) { float op = ( 0.05 + clamp( - s.z, 0.0, 0.7 ) ) * smoothstep( -0.06, 0.12, rest.z ) * al.x; off.x += sign( rest.x ) * op * 0.6; off.z -= op * 0.95; off.y += op * 0.12; }
  p += off; if ( uLr.x > 0.0 && al.y < 1.5 && al.z > 0.5 && al.z < 1.5 && rest.y < 1.0 ) p = clearOfLegs( p, rest, al.z ); return p; }
`;
// Cloth that has been moved faces another way than it was sewn: where two points a centimetre away along it have gone says which way (sewn cloth only: aCut.y is
// how fast it gets looser with the height). Without it a flap blown out behind a dash was lit as if it still hung down: pale all over, and its outline drawn beside it
const SWAY = `#include <skinning_vertex>
#ifdef USE_SKINNING
  #ifdef SEWN
    vec3 sewnN = dot( objectNormal, objectNormal ) > 1e-8 ? normalize( objectNormal ) : vec3( 0.0, 1.0, 0.0 );
  #endif
  if ( aLoose.x > 0.0 ) {
    gPush = 0.0; vec3 p0 = swayed( transformed, position, aLoose ); float push = gPush;
  #ifdef SEWN
    vec3 t1 = normalize( vec3( normal.z, 0.0, - normal.x ) + vec3( 1e-4, 0.0, 0.0 ) ), t2 = cross( normal, t1 ); const float e = 0.01;
    vec3 p1 = swayed( transformed + ( skinMatrix * vec4( t1, 0.0 ) ).xyz * e, position + t1 * e, aLoose ), p2 = swayed( transformed + ( skinMatrix * vec4( t2, 0.0 ) ).xyz * e, position + t2 * e, vec3( clamp( aLoose.x + aCut.y * t2.y * e, 0.0, 1.0 ), aLoose.yz ) );
    vec3 nn = cross( p1 - p0, p2 - p0 ); float ln = length( nn ); if ( ln > 1e-7 ) sewnN = nn / ln;
    // a leg pushes the cloth out smooth; the tilt each pleat had where it was sewn is put back, or the folds would vanish there
    if ( push > 0.0 ) { vec2 e0 = normalize( vec2( position.x * 0.6, position.z ) + vec2( 1e-4 ) ), n0 = normalize( normal.xz + vec2( 1e-4 ) ); float sn = clamp( e0.x * n0.y - e0.y * n0.x, -0.8, 0.8 ) * push, cn = sqrt( 1.0 - sn * sn ); sewnN.xz = vec2( sewnN.x * cn - sewnN.z * sn, sewnN.x * sn + sewnN.z * cn ); }
  #endif
    transformed = p0;
  }
  #if defined( SEWN ) && defined( INK )
    transformed += sewnN * uInk * ( aCut.x < - 0.5 ? max( 0.0, - 0.5 - aCut.x ) * 0.8 : 1.0 ); vInkN = normalize( normalMatrix * sewnN );
  #elif defined( SEWN )
    vNormal = normalize( normalMatrix * sewnN );
  #endif
#endif`;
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
// ── what cloth.js sews ── vCut: [how near a sewn edge, 1 at it and 0 a hand away; -; how deep in a fold: 1 the valley, -1 the ridge]
// a border along every hem, whatever way it runs; the lining on the inside; a fold is one hard dark shape, and on black cloth, where no shade shows, a light along its ridge
const SEWN_FRAG = `
  { float wz = fwidth( vCut.z ) * 0.7 + 1e-4;
    if ( uHem.w > 0.0 && vCut.x > 0.002 ) { float d = ( 1.0 - vCut.x ) * 0.1, wd = fwidth( d ) * 0.7 + 1e-5; diffuseColor.rgb = mix( uHem.rgb, diffuseColor.rgb, smoothstep( uHem.w - wd, uHem.w + wd, d ) ); diffuseColor.rgb *= 1.0 - 0.55 * smoothstep( uHem.w - wd, uHem.w + wd, d ) * ( 1.0 - smoothstep( uHem.w + 0.003 - wd, uHem.w + 0.003 + wd, d ) ); }
    if ( ! gl_FrontFacing ) diffuseColor.rgb = uLine.a > 0.5 ? uLine.rgb : diffuseColor.rgb * 0.5;
    float l = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); vec3 dk = mix( mix( diffuseColor.rgb * 0.34, vec3( 0.007, 0.003, 0.034 ), 0.25 ), mix( diffuseColor.rgb, vec3( 0.144, 0.144, 0.333 ), 0.62 ), smoothstep( 0.32, 0.52, l ) );
    if ( vCut.x < - 0.5 ) dk = diffuseColor.rgb * mix( vec3( 0.55, 0.5, 0.55 ), vec3( 0.84, 0.81, 0.9 ), smoothstep( 0.2, 0.7, l ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, dk, smoothstep( 0.5 - wz, 0.5 + wz, vCut.z ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb + vec3( 0.06, 0.067, 0.112 ) + diffuseColor.rgb * 0.5, ( 1.0 - smoothstep( 0.015, 0.09, l ) ) * smoothstep( 0.6 - wz, 0.6 + wz, - vCut.z ) );
  }`;
// the open edges of the kit's own clothes (tailor.js mend): a dark line on the edge, and the seam that holds it a finger further in
const RIM_FRAG = `
  if ( vRim > 0.002 ) { float d = ( 1.0 - vRim ) * 0.05, wd = fwidth( d ) * 0.7 + 1e-5, l = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ); vec3 dk = l < 0.04 ? diffuseColor.rgb + vec3( 0.05, 0.055, 0.09 ) : diffuseColor.rgb * 0.5;
    diffuseColor.rgb = mix( diffuseColor.rgb, dk, 0.8 * smoothstep( 0.0122 - wd, 0.0122 + wd, d ) * ( 1.0 - smoothstep( 0.0142 - wd, 0.0142 + wd, d ) ) * ( 1.0 - smoothstep( 0.0015, 0.004, wd ) ) );
    diffuseColor.rgb = mix( vec3( 0.006, 0.005, 0.012 ), diffuseColor.rgb, smoothstep( 0.0032 - wd, 0.0032 + wd, d ) ); }`;
export const kitParts = () => [...PARTS];

// what a look asks for, and the nearest part if the kit does not have it yet
// whose sleeveless top has which neck and front (tailor.js TOPS)
// skin that no one sees, arms included: [from, to, 1] in height. It stood in the seam between a sleeve and the coat
const SLEEVED = { nami: [[1.0, 1.475, 1]] };
const TOP = { kael: 'high', orin: 'high', ivo: 'high', tarek: 'high', tarn: 'tank', bando: 'vee', tessa: 'waist', gale: 'wrap', slick: 'open', kova: 'open' };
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
const BUILD = { slim: [0.9, 1.02, 0.9], heavy: [1.32, 1.0, 1.28], small: [0.86, 0.82, 0.86], tall: [1.04, 1.12, 1.04] };
// what the drawn design changes in a hero's look: Mako's face shows, behind glass (gear.js 'dome')
const REDO = { brakk: location.search.includes('nogear') ? {} : { sig: [] }, mako: { sig: ['ex_missilepod'], hairStyle: 'short', hair: '#2a2430' }, dune: { cloth: '#d9b981' } };
// bare above this height, though dressed in armour below it
const BARE = { brakk: 0.985 };
// parts of the kit a hero does without: a plume on one helmet of three, a visor where the face is behind glass
// a kit part in a colour of its own: Fenn's pale wolf, Corvin's beak of horn
const PARTCOL = { kiri: { out_kimono__lapel: '#c9243f' }, fenn: { head_wolfhood__cloth: '#dedaea', head_wolfhood__dark: '#8f88b4' }, corvin: { head_beakhood__dark: '#c98f62' }, fumi: { ex_pipes__metal: '#b07a3a' }, aldric: { ex_shoulderpads__trim: '#767a88', ex_belt__trim: '#6a4630', body__skin: '#2e2f38' }, garo: { body__skin: '#2a2d36' }, tor: { body__skin: '#22304a' } };
// what lies on the face and goes with its shape (head.js)
const ON_FACE = /^(face_|head_(mask|maskfull|masksmile|mouthmask|veil|wrap)__|ex_beard__)/;
// who wears the headband of gear.js, low on the brow: of the kit's only the knot behind and its two ends are left
const BROWBAND = new Set(location.search.includes('nogear') ? [] : ['kael', 'gale', 'bando', 'tarn', 'rook', 'hollis']); let KNOT = null;
function knotOf(geo) { if (KNOT) return KNOT; const g = (KNOT = geo.clone()), P = g.attributes.position, I = g.index, keep = []; for (let t = 0; t < I.count; t += 3) { const q = [0, 1, 2].map((k) => I.getX(t + k)); if (q.every((i) => P.getZ(i) < -0.1 && Math.abs(P.getX(i)) < 0.075)) keep.push(...q); } g.setIndex(keep); g.userData = Object.assign({}, geo.userData, { shared: true }); return g; }
// a head or a fist out of all proportion: Slick, and Bando's stretching arm
const BIGHEAD = { slick: 1.36 }, BIGFIST = { bando: { sfx: '_r', arm: 1.6, hand: 2.3 } };
// a face lost in the shade of its hood or behind a visor: only the eyes are drawn (face.js 'glow')
const SHADOW = new Set(['fenn', 'vesper', 'noct', 'convergence', 'aldric', 'garo', 'tor']);
const WITHOUT = { garo: ['head_helmet__trim', 'head_helmet__hair'], tor: ['head_helmet__trim', 'head_helmet__hair'] };
if (HELMED) for (const id of ['garo', 'tor', 'aldric']) (WITHOUT[id] ||= []).push('head_helmet__metal');      // gear.js makes theirs
// a hat pulled down over the brows: [part, down, forward, tipped forward (radians)]
const HAT = { jax: ['head_cowboy', 0.028, 0.006, 0.13] }, LOWERED = new Map();
const lowered = (geo, [, down, out, tip]) => { if (!LOWERED.has(geo)) { const g = geo.clone(); g.translate(0, -1.72, 0.02); g.rotateX(tip); g.translate(0, 1.72 - down, out - 0.02); g.userData = Object.assign({}, geo.userData, { shared: true }); LOWERED.set(geo, g); } return LOWERED.get(geo); };
const tipOf = (id, skin) => { const h = OLDHAIR ? null : hairFor(id); if (!h || !h.tip) return null; const c = h.tip[0] === 'skin' ? skin : new THREE.Color(h.tip[0]); return new THREE.Vector4(c.r, c.g, c.b, h.tip[0] === 'skin' ? -h.tip[1] : h.tip[1]); };
export const EXPRS = ['calm', 'angry', 'shout', 'hurt'];

export class ModelFigure {
// a body that nobody will show again: what was made for it alone leaves the graphics card (anything shared is simply sent again when next drawn)
  // everything painted for this body, so that it can be sent to the graphics card ahead of the first time it is seen
  pictures() { const o = this.own || {}; return [o.t, o.a, o.l, o.cape, o.st, o.sa, o.sl, this.faceTex].filter(Boolean); }
  dispose() { this.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.isMesh && !o.isSkinnedMesh && !o.geometry.userData.shared) o.geometry.dispose(); }); if (this.faceTex) this.faceTex.dispose(); }
  constructor(hero) {
    const L = Object.assign({}, hero.look, REDO[hero.id]), fxc = new THREE.Color(hero.fx[0]), ex = new Set(L.extras || []), outfit = (L.sig || []).includes('ex_poncho') && L.outfit === 'cloak' ? 'jacket' : L.outfit || 'gi';      // under a poncho: a shirt and trousers, not a cloak to the shins
    const skinC = new THREE.Color(L.skin || SKIN), hairC = new THREE.Color(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3)), lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
    if (lum(skinC) < 0.1 || Math.hypot(skinC.r - hairC.r, skinC.g - hairC.g, skinC.b - hairC.b) < 0.12) skinC.lerp(new THREE.Color(SKIN), OLDFACE ? 0.6 : 0.14);      // the drawn faces read on dark skin, so it stays dark
    // cel shading with an anime rim: a soft light along the silhouette, and on hair a shine band across the top (the
    // "angel ring"). Both are added in the toon shader, so every slot keeps its own colour and the outline is unchanged
    const rimC = new THREE.Color(hero.colorHi || 0xffffff).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(0.22);
    // what drags the cloth and the hair: six arrows (chest, hips, head; now, and a moment ago for the tips) and the time, shared by every material of this figure
    const SW = this.sw = { u: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) }, t: { value: Math.random() * 50 }, k: [[10.5, 0.28, (L.outfit === 'cloak' ? 0.125 : 0.09), 1.0, 0.95, 0.7], [13, 0.36, 0.036, 0.46, 0.7, 0.55], [13.5, 0.32, 0.046, 0.5, 0.45, 0.7]].map(([w, z, drag, max, len, g]) => ({ w, z, drag, max, len, g, p: new THREE.Vector3(), s: new THREE.Vector3(), v: new THREE.Vector3(), late: [], on: false })) };
    SW.lg = { value: [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Vector3()) }; SW.lr = { value: new THREE.Vector3() };
    const swaying = (sh) => { sh.uniforms.uSw = SW.u; sh.uniforms.uSwT = SW.t; sh.uniforms.uLg = SW.lg; sh.uniforms.uLr = SW.lr; sh.vertexShader = SWAY_DEF + sh.vertexShader.replace('#include <skinning_vertex>', SWAY); };
    const fig = OLDBODY ? null : figureOf(L, outfit), girth = new THREE.Vector2(...GIRTH[fig || 'm']);      // whose body it is (tailor.js)
    // o: { paint: { t, a, l } the painted sheets, mul: 1 when they only shade the colour, body: the bare skin, hair, metal, gloss, warm: the shade of skin }
    const toon = (c, hairBand = false, rim = 1, o = {}) => {
      const m = new THREE.MeshToonMaterial({ color: c, vertexColors: !!o.dyed }), k = new THREE.Color(c), l = lum(k), key = 'toon7' + (o.paint ? 'p' : '') + (hairBand ? 'h' : '') + (o.metal ? 'm' : '') + (o.cut ? 'c' : '') + (o.dyed ? 'd' : '');
      // the shade of a colour: skin goes to rose, everything else a little to violet, so that no shadow is grey
      const shade = o.warm ? new THREE.Color(0.6, 0.36, 0.33) : new THREE.Color(0.36, 0.34, 0.47).lerp(new THREE.Color(k.r, k.g, k.b).multiplyScalar(0.5 / Math.max(0.12, l)).lerp(new THREE.Color(0.4, 0.4, 0.4), 0.5), 0.3);
      const shine = k.clone().lerp(new THREE.Color(l < 0.1 ? 0x8f9ad0 : 0xffffff), l < 0.1 ? 0.42 : 0.5);
      m.onBeforeCompile = (sh) => {
        swaying(sh); sh.vertexShader = (o.cut ? '#define SEWN\n' : '') + 'varying vec3 vB;\nvarying float vP;\n' + (hairBand ? 'varying float vX;\n' : o.cut ? '' : 'attribute float aRim;\nvarying float vRim;\n') + (o.cut ? 'varying vec3 vCut;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vB = position; vP = aLoose.z;' + (hairBand || o.cut ? '' : ' vRim = aRim;') + (hairBand ? ' vX = aLoose.y;' : '') + (o.cut ? ' vCut = aCut;' : ''));
        const U = sh.uniforms; U.uRim = { value: rim === 1 ? rimC : rimC.clone().multiplyScalar(rim) }; U.uShade = { value: shade }; U.uShine = { value: shine }; U.uGloss = { value: o.gloss || 0 }; U.uBody = { value: o.body ? 1 : 0 }; if (hairBand) U.uTip = { value: o.tip || new THREE.Vector4() };
        if (o.cut) { U.uHem = { value: o.cut.hem || new THREE.Vector4(0, 0, 0, 0) }; U.uLine = { value: o.cut.line ? new THREE.Vector4(o.cut.line.r, o.cut.line.g, o.cut.line.b, 1) : new THREE.Vector4(0, 0, 0, 0) }; }
        if (o.paint) { U.uPT = { value: o.paint.t }; U.uPA = { value: o.paint.a }; U.uPL = { value: o.paint.l }; U.uMul = { value: o.mul ? 1 : 0 }; U.uEl = { value: girth }; }
        sh.fragmentShader = 'uniform vec3 uRim;\nuniform vec3 uShade;\nuniform vec3 uShine;\nuniform float uGloss;\nuniform float uBody;\nvarying vec3 vB;\nvarying float vP;\n' + (hairBand ? 'uniform vec4 uTip;\nvarying float vX;\n' : o.cut ? '' : 'varying float vRim;\n') + (o.cut ? 'uniform vec4 uHem;\nuniform vec4 uLine;\nvarying vec3 vCut;\n' : '') + (o.paint ? PAINT_DEF : '') + sh.fragmentShader
          // two clean edges between light and shade, a pixel wide at any distance
          .replace('#include <gradientmap_pars_fragment>', `vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
            float d = dot( normal, lightDirection ), w = fwidth( d ) * 0.8 + 0.004;
            return mix( uShade, mix( mix( uShade, vec3( 1.0 ), 0.56 ), vec3( 1.0 ), smoothstep( 0.3 - w, 0.3 + w, d ) ), smoothstep( -0.24 - w, -0.24 + w, d ) ); }`)
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.paint ? PAINT_FRAG : '') + (o.cut ? SEWN_FRAG : hairBand ? '' : RIM_FRAG) + (hairBand ? `
            if ( vP > 0.9 ) { float q = vP - 1.0, id = floor( q * 0.5 + 0.004 ), s = clamp( q - 2.0 * id, 0.0, 1.0 ), r = fract( sin( id * 12.9898 + 4.1 ) * 43758.5453 );
              if ( id > 10.5 && id < 11.5 ) { float n = fract( sin( dot( floor( vB * 420.0 ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
                diffuseColor.rgb = mix( diffuseColor.rgb, uTip.rgb, abs( uTip.a ) * ( 1.0 - smoothstep( 0.02, 0.5, s + ( n - 0.5 ) * 0.22 ) ) * 0.8 );
              } else if ( id > 5.5 && id < 6.5 ) { diffuseColor.rgb *= mix( 0.7, 0.92, smoothstep( 0.4, 0.75, dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ) );
              } else { float x0 = clamp( ( vX - 2.0 ) / 0.98, 0.0, 1.0 ), wx = fwidth( x0 ) * 2.0, cb = step( 11.5, id );
                if ( cb > 0.5 ) { float sub = min( floor( x0 * 3.0 ), 2.0 ); x0 = x0 * 3.0 - sub; wx *= 3.0; r = fract( sin( ( id * 3.0 + sub ) * 12.9898 + 4.1 ) * 43758.5453 ); }
                float x = x0 * 2.0 - 1.0, e = 1.0 - abs( x ), t = 1.0 - abs( x - 0.3 * ( r - 0.5 ) );
                diffuseColor.rgb = mix( diffuseColor.rgb, uTip.rgb, max( uTip.a, 0.0 ) * smoothstep( 0.5, 1.0, s ) ) * ( 0.92 + 0.14 * r ) * mix( 0.68, 1.0, smoothstep( 0.0, 0.34, s ) );
                float fine = ( 1.0 - smoothstep( 0.12, 0.4, wx ) ) * smoothstep( 0.3, 0.42, s ), l1 = abs( x - 0.62 * r + 0.18 - 0.1 * sin( s * 5.0 + id ) ), l2 = abs( x + 0.52 - 0.3 * r + 0.08 * sin( s * 4.0 - id ) );
                diffuseColor.rgb *= 1.0 - fine * 0.3 * max( 1.0 - smoothstep( 0.02, 0.05 + wx, l1 ), ( 1.0 - smoothstep( 0.015, 0.04 + wx, l2 ) ) * step( s, 0.86 ) );
                diffuseColor.rgb *= mix( mix( 0.62, 0.74, cb ), 1.0, smoothstep( 0.02, 0.1 + wx, e ) );
                if ( id > 8.5 && cb < 0.5 ) { float sx = r < 0.5 ? 0.34 : - 0.34, g = 1.0 - smoothstep( 0.0, 0.26, abs( s - 0.42 - 0.12 * r ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uShine, 0.45 * step( abs( x - sx ), 0.11 * g ) * step( 0.02, g ) );
                } else { float hd = max( step( id, 6.0 ), cb ), hy = hd > 0.5 ? vB.y : s, up = cb * 0.026, lo = hd > 0.5 ? 1.697 + up - 0.024 * t * ( 0.6 + 0.8 * r ) : 0.47 - 0.07 * t * ( 0.6 + 0.8 * r ), hi = hd > 0.5 ? 1.707 + up + 0.013 * t * fract( r * 7.31 ) : 0.51 + 0.045 * t * fract( r * 7.31 ), wh = fwidth( hy ) * 0.7 + 0.0004;
                diffuseColor.rgb = mix( diffuseColor.rgb, uShine, 0.55 * smoothstep( lo - wh, lo + wh, hy ) * ( 1.0 - smoothstep( hi - wh, hi + wh, hy ) ) * smoothstep( 0.04, 0.12, e ) ); } }
            } else { float a = atan( vB.x, vB.z + 0.01 ), s = sin( a * 31.0 + sin( vB.y * 26.0 + a * 3.0 ) * 1.4 ), z = abs( fract( a * 2.4 ) - 0.5 ) * 2.0, y = vB.y - 1.692 - z * 0.017;
              diffuseColor.rgb *= ( 1.0 - 0.2 * smoothstep( 0.5, 0.95, s ) ) * mix( 0.78, 1.0, smoothstep( 1.5, 1.68, vB.y ) );
              diffuseColor.rgb = mix( diffuseColor.rgb, uShine, 0.62 * smoothstep( 0.0, 0.0025, y ) * ( 1.0 - smoothstep( 0.008 + z * 0.012, 0.011 + z * 0.012, y ) ) ); }` : ''))
          .replace('#include <opaque_fragment>', `
          { vec3 nv = normalize( normal ), vd = normalize( vViewPosition ); float rim = 1.0 - clamp( dot( nv, vd ), 0.0, 1.0 );
            outgoingLight += uRim * smoothstep( 0.55, 0.85, rim ) * ( 0.35 + 0.65 * smoothstep( -0.3, 0.5, nv.y ) );
            vec3 rf = reflect( - vd, nv ); outgoingLight += uGloss * diffuseColor.rgb * ( smoothstep( 0.5, 0.56, rf.y ) - smoothstep( 0.72, 0.78, rf.y ) );` + (o.metal ? `
            outgoingLight *= mix( 0.7, 1.16, smoothstep( -0.35, 0.5, rf.y ) ); outgoingLight += ( 0.55 * diffuseColor.rgb + 0.1 ) * ( smoothstep( 0.42, 0.47, rf.y + rf.x * 0.35 ) - smoothstep( 0.6, 0.65, rf.y + rf.x * 0.35 ) );` : '') + ` }
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => key;
      return m;
    };
    const clothC = new THREE.Color(L.cloth || hero.color), trimC = new THREE.Color(L.trim || hero.colorHi), darkC = new THREE.Color(L.dark || 0x2c2e3c);
    const irisC = new THREE.Color(L.eye || hero.colorHi); if (lum(irisC) > 0.55) irisC.multiplyScalar(0.62);
    // long cloth: little rim light (between two legs in stride a robe's whole side turned pale with it), and drawn on the inside too (the far side of the skirt was missing, and the black of its outline showed there)
    const longCloth = ['robe', 'kimono', 'coat', 'dress', 'cloak'].includes(outfit) || (L.sig || []).includes('out_tailcoat');
    const deepOf = (part, poncho) => { let m = null; KIT.traverse((o) => { if (o.isSkinnedMesh && o.name.startsWith((poncho ? 'ex_poncho' : part) + '__') && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; }); const at = m ? depthOf(m, fig || 'm', build[0] / build[1]) : null, G = GIRTH[fig || 'm']; return at && cl && cl.depth ? (y, side) => { const d = cl.depth(y, side); return d ? clamp(d / G[1] * (build[0] / build[1]) * G[0] / 0.18, 0.7, 3.5) : at(y, side); } : at; }, build = BUILD[L.build] || [1, 1, 1];
    const robed = outfit === 'robe' || outfit === 'kimono', metalC = clothC.clone().lerp(new THREE.Color(0xaeb6c4), 0.22), bootC = trimC.clone().lerp(darkC, 0.5), tail = (L.sig || []).includes('out_tailcoat'), suit = (L.sig || []).includes('out_bodysuit');
    // this hero's own clothes (cloth.js). A letter or #hex to a colour, as in paint.js; a sparring shade wears the same, drained
    const fixed = { k: '#17151c', w: '#f4efe6', g: '#dba63c', s: '#c3ccd8', b: '#6a4630', r: '#d0283a' }, dye = (v) => { const q = v === 'c' ? clothC.clone() : v === 't' ? trimC.clone() : v === 'd' ? darkC.clone() : v === 'x' ? fxc.clone() : v === 'h' ? skinC.clone() : new THREE.Color(fixed[v] || v); if (hero.shade) { const g = 0.3 * q.r + 0.59 * q.g + 0.11 * q.b; q.setRGB(g, g, g * 1.1).multiplyScalar(0.5); } return q; };
    const cl = CLOTH ? clothesFor(hero, fig || 'm', BONES, dye) : null; this.cloth = cl;
    // the painted costume (paint.js): this hero's own sheets, and the plain folds and the lines of muscle that everybody shares
    const fem = L.gender === 'f', own = FLAT ? null : costume(hero, { cloth: clothC, trim: trimC, dark: darkC, metal: metalC, pants: robed ? clothC : darkC, boots: bootC, skin: skinC, deep: deepOf('out_' + (tail ? 'tailcoat' : suit ? 'bodysuit' : outfit), (L.sig || []).includes('ex_poncho')), deepCape: deepOf('ex_cape'), outfit: tail ? 'tailcoat' : suit ? 'bodysuit' : outfit, fem, cl, shirt: outfit !== 'cloak' && !tail && !suit && (L.shirt || (fem && ['vest', 'jacket', 'gi'].includes(outfit))) ? (L.shirt ? new THREE.Color(L.shirt) : Math.hypot(darkC.r - skinC.r, darkC.g - skinC.g, darkC.b - skinC.b) < 0.3 ? new THREE.Color(lum(darkC) > 0.2 ? 0x24222a : 0xe8e4da) : darkC) : null }), all = FLAT ? null : common(fem);
    this.own = own;
    const mine = own ? { paint: own } : {}, folds = all ? { paint: all.plain, mul: 1 } : {}, flesh = all ? { t: own.st || all.skin.t, a: own.sa || all.skin.a, l: own.sl || all.skin.l } : null;
    const slot = { skin: toon(skinC, false, 0.8, { warm: 1 }), hair: toon(hairC, true, 0.5, { tip: tipOf(hero.id, skinC) }), cloth: toon(clothC, false, longCloth ? 0.3 : 1, mine), trim: toon(trimC, false, 1, folds), lapel: toon(clothC.clone().lerp(new THREE.Color(0xffffff), 0.34), false, 1, folds), dark: toon(darkC, false, 1, folds), metal: toon(metalC, false, 0.8, Object.assign({ metal: 1 }, mine)),
      eye: new THREE.MeshBasicMaterial({ color: 0x17141c }), white: new THREE.MeshBasicMaterial({ color: 0xe6e2dc }), iris: new THREE.MeshBasicMaterial({ color: irisC }), mouth: new THREE.MeshBasicMaterial({ color: 0x5a1c24 }) };
    const sewnM = cl ? toon(clothC, false, longCloth ? 0.3 : 0.8, Object.assign({ cut: { hem: cl.band || (cl.skirted && own && own.hem) || null, line: cl.line } }, cl.cape && own && own.cape ? Object.assign({}, mine, { paint: Object.assign({}, mine.paint, { t: own.cape }) }) : mine)) : null, dyedM = cl ? toon(0xffffff, false, 0.8, { gloss: 0.22, dyed: 1, cut: { hem: cl.bandD, line: null } }) : null; if (cl) sewnM.side = dyedM.side = THREE.DoubleSide;
    if (longCloth) slot.cloth.side = THREE.DoubleSide; if (longCloth || ex.has('cape')) slot.trim.side = THREE.DoubleSide;
    const boots = toon(bootC, false, 1, Object.assign({ gloss: 0.3 }, mine)), pantsM = toon(darkC, false, 0.8, mine), bodyM = toon(skinC, false, 0.8, flesh ? { warm: 1, paint: flesh, mul: own.sl ? 0 : 1, body: 1 } : { warm: 1 }), capeM = toon(trimC, false, 0.3, own && own.cape ? { paint: { t: own.cape, a: own.a, l: own.l } } : folds), shirtM = toon(0xf0ebe2, false, 0.6, folds), faceLine = new THREE.MeshBasicMaterial({ color: 0x1c1820 });
    capeM.side = THREE.DoubleSide;
    this.mats = [...Object.values(slot), boots, pantsM, bodyM, capeM, shirtM, sewnM, dyedM].filter((m) => m && m.emissive); const tintMore = (m) => { this.mats.push(m); return m; };
    const inked = (w, sewn) => { const ink = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
    // the outline: the back faces of a copy pushed out 11 mm along its normals. Where a skirt is stretched between two legs its triangles lie
    // across their own normals, the copy is not pushed out of the cloth at all, and it showed there as a black patch: a face more than 75 degrees off its normal draws no ink
    // (the bones turn the normal: it is pushed out along the one it was modelled with, or a bent arm had its outline all on one side)
    ink.onBeforeCompile = (sh) => { swaying(sh); sh.uniforms.uInk = { value: w }; sh.vertexShader = (sewn ? '#define SEWN\n#define INK\n' : '') + 'uniform float uInk;\nattribute float aFlat;\nvarying vec3 vInkN;\nvarying vec3 vInkP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\n  vInkN = - transformedNormal;\n#ifndef SEWN\n  transformed += normalize( normal ) * uInk * ( 1.0 - aFlat );\n#endif\n#else\n  vInkN = vec3( 0.0, 0.0, -1.0 );\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n  vInkP = mvPosition.xyz;');
      sh.fragmentShader = 'varying vec3 vInkN;\nvarying vec3 vInkP;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if ( dot( normalize( vInkN ), normalize( cross( dFdx( vInkP ), dFdy( vInkP ) ) ) ) > -0.25 ) discard;'); };
    ink.customProgramCacheKey = () => (sewn ? 'inksewn' : 'inkout2'); return ink; }, ink = inked(0.0098);
    // the parts this hero wears
    const want = new Set(['body', 'head', 'legs_boots']), only = new Set();
    if ((L.sig || []).includes('ex_mawashi')) want.delete('legs_boots');
    const sumo = (L.sig || []).includes('ex_mawashi');
    if (outfit !== 'dress' && !(sumo && OLDBODY)) want.add('legs_pants');      // the wrestler of the roster art: bare chest, black trousers, a thick rope of straw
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
    if (cl) { want.delete('legs_boots'); want.delete('legs_pants'); for (const p of cl.no) want.delete(p); if (cl.cloak && outPart === 'out_cloak') want.delete(outPart); }
    const hidden = new Set([...want].flatMap((p) => HIDES[p] || [])); if (cl && cl.hood) hidden.add('hair');
    if (hidden.has('hair')) for (const p of [...want]) if (p.startsWith('hair_')) want.delete(p);
    const grown = OLDHAIR || hidden.has('hair') ? null : hairFor(hero.id);      // its own hair, lock by lock (hair.js)
    if (grown) { for (const p of [...want]) if (p.startsWith('hair_')) want.delete(p); want.delete('ex_beard'); }
    // the face: one of the set's four expressions shows at a time; the old single face if the kit has no sets
    const set = L.face || (L.gender === 'f' ? 'soft' : 'sharp'), faces = EXPRS.map((e) => 'face_' + set + '_' + e).filter((p) => PARTS.has(p)), drawn = !OLDFACE && !hidden.has('face');
    if (!hidden.has('face') && !drawn) for (const p of faces.length ? faces : ['face']) want.add(p);
    // a mask over the whole face is cast from the face under it (head.js) and painted by face.js: the kit's has two small holes for the eyes
    const cast = drawn && ['head_maskfull', 'head_masksmile'].some((p) => want.delete(p));
    this.faces = {}; this.eyeBits = []; this.blinking = false;
    const under = new Set();
    if (outfit === 'cloak' && !sigOut) under.add('out_coat__cloth');
    if (!sigOut && !(own && own.sl) && (outfit === 'cloak' || L.shirt || (fem && ['vest', 'jacket', 'gi'].includes(outfit)))) under.add('out_suit__white');      // (a shirt drawn on the body itself, paint.js, needs none)
    const near = Math.hypot(darkC.r - skinC.r, darkC.g - skinC.g, darkC.b - skinC.b) < 0.3, underM = tintMore(toon(L.shirt ? new THREE.Color(L.shirt) : outfit === 'cloak' ? clothC.clone().multiplyScalar(0.55) : near ? (lum(darkC) > 0.2 ? 0x24222a : 0xe8e4da) : darkC, false, 1, folds));
    const paleM = toon(0xeeeae2);     // a white mask or hat band lit like cloth: the unlit white face-paint glows under bloom
    const maskM = toon(Math.max(darkC.r, darkC.g, darkC.b) > 0.3 || Math.max(clothC.r, clothC.g, clothC.b) > 0.4 ? 0xf2efe8 : darkC);
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt);
    this.root.scale.set(...build); this.build = build;
    const inst = cloneSkinned(KIT); this.tilt.add(inst);
    this.b = {}; const outlines = [], drop = [];
    inst.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (!o.isMesh) return;
      const [part, s] = o.name.split('__'), isFace = part.startsWith('face');
      if ((!want.has(part) && !under.has(o.name)) || (WITHOUT[hero.id] || []).includes(o.name) || ([...only].some((q) => q.startsWith(part + '__')) && !only.has(o.name))) { drop.push(o); return; }
      if (fig && o.isSkinnedMesh && o.name === 'out_vest__cloth' && TOP[hero.id]) o.geometry = topOf(o, KIT.getObjectByName('body__skin'), TOP[hero.id]);
      if (fig && o.isSkinnedMesh) o.geometry = figure(o, fig, part === 'out_armor' ? BARE[hero.id] || 0 : 0);
      if (CLOTH && HAT[hero.id] && HAT[hero.id][0] === part) o.geometry = lowered(o.geometry, HAT[hero.id]);
      if (cl && o.isSkinnedMesh) { if (part.startsWith('out_') && cl.cut) o.geometry = trimmed(o, fig, cl.cut); else if (part === 'body') o.geometry = trimmed(o, fig, 0, (suit || outfit === 'coat' || TOP[hero.id] === 'high' ? [[1.0, 1.405]] : []).concat(SLEEVED[hero.id] || []).concat(cl.open ? (cl.bootTop ? [[-1, cl.bootTop - 0.02], [cl.legEnd + 0.03, 1.0]] : [[cl.legEnd + 0.03, 1.0]]) : [[-1, 1.0]])); }
      if (o.name === 'head__skin') o.geometry = headOf(hero.id, o.geometry).skin; else if (ON_FACE.test(o.name)) o.geometry = fitted(o.geometry, hero.id, o.name); else if (BROWBAND.has(hero.id) && /^ex_headband__/.test(o.name)) o.geometry = knotOf(o.geometry);
      o.material = under.has(o.name) ? underM : part === 'head' && SHADOW.has(hero.id) && !OLDFACE ? tintMore(toon(0x0b0910, false, 0.15)) : PARTCOL[hero.id] && PARTCOL[hero.id][o.name] ? tintMore(toon(PARTCOL[hero.id][o.name], false, 0.8)) : part === 'ex_headband' && L.band ? tintMore(toon(L.band, false, 1, folds)) : part === 'legs_boots' ? boots : part === 'legs_pants' ? (robed ? slot.cloth : pantsM) : part === 'body' ? bodyM : part === 'ex_cape' ? capeM : s === 'white' && part.startsWith('out_') ? shirtM : part === 'head_mask' ? maskM : s === 'white' && part.startsWith('head_') ? paleM : isFace && s === 'dark' ? faceLine : slot[s] || slot.cloth; o.castShadow = !isFace; o.frustumCulled = false;
      if (isFace && part !== 'face') { const e = part.split('_').pop(); (this.faces[e] ||= []).push(o); if (s === 'white' || s === 'iris') { o.userData.expr = e; this.eyeBits.push(o); } }
      if (o.isSkinnedMesh && !isFace) { if (/^head_veil/.test(o.name)) o.userData.ink = inked(0.004); outlines.push(o); }
    });
    for (const o of drop) o.parent.remove(o);
    if (grown) { let bd = null; inst.traverse((o) => { if (o.isSkinnedMesh && o.name.startsWith('body__')) bd = o; });
      const names = bd.skeleton.bones.map((b) => b.name); if (!grown.geo.attributes.skinIndex) grown.geo.userData.bones(names.indexOf('head'), names.indexOf('chest'));
      const h = new THREE.SkinnedMesh(grown.geo, slot.hair); h.name = 'grown__hair'; h.bind(bd.skeleton, bd.bindMatrix); h.position.copy(bd.position); h.quaternion.copy(bd.quaternion); h.scale.copy(bd.scale); h.castShadow = true; h.frustumCulled = false; const k = h.userData.ink = inked(0.0075); k.color.lerp(hairC.clone().multiplyScalar(Math.min(0.16, 0.022 / Math.max(0.01, lum(hairC)))), 0.75); bd.parent.add(h); outlines.push(h); this.hair = h; }
    if (cl) { let bd = null; inst.traverse((o) => { if (o.isSkinnedMesh && o.name.startsWith('body__')) bd = o; });
      for (const [geo, m, name] of [[cl.cloth, sewnM, 'sewn__cloth'], [cl.dyed, dyedM, 'sewn__dyed']]) { if (!geo.index.count) continue; const h = new THREE.SkinnedMesh(geo, m); h.name = name; h.bind(bd.skeleton, bd.bindMatrix); h.position.copy(bd.position); h.quaternion.copy(bd.quaternion); h.scale.copy(bd.scale); h.castShadow = true; h.frustumCulled = false; h.userData.ink = inked(0.0088, true); bd.parent.add(h); outlines.push(h); if (cl.skirted || cl.cloak || cl.dyed === geo) this.hung = h; }
      if (cl.skirted || cl.cloak) SW.lr.value.fromArray(cl.legs); }
    // the face, drawn (face.js): a thin mask over the front of the head, on the head's bone
    if (drawn && this.b.head) { let hd = null; KIT.traverse((o) => { if (o.name === 'head__skin') hd = o.geometry; });
      const m = toon(0xffffff, false, 0.5, { warm: 1 }); this.faceTex = m.map = faceTexture(hero, fineness() < 1); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; this.mats.push(m);
      const o = new THREE.Mesh(headOf(hero.id, hd).mask, m); o.frustumCulled = false; o.renderOrder = 1; o.receiveShadow = false; this.b.head.add(o); this.faceMesh = o; }
    if (cast) { let hd = null, sk = null; KIT.traverse((o) => { if (o.name === 'head__skin') hd = o.geometry; }); inst.traverse((o) => { if (o.isSkinnedMesh && o.name === 'head__skin') sk = o; }); const { plate } = headOf(hero.id, hd);
      if (plate) { const h = new THREE.SkinnedMesh(plate, paleM); h.name = 'cast__white'; h.bind(sk.skeleton, sk.bindMatrix); h.position.copy(sk.position); h.quaternion.copy(sk.quaternion); h.scale.copy(sk.scale); h.castShadow = true; h.frustumCulled = false; h.userData.ink = inked(0.006); sk.parent.add(h); outlines.push(h); } }
    this.expr = null; this.setExpr('calm');
    for (const o of outlines) { const ol = new THREE.SkinnedMesh(o.geometry, o.userData.ink || ink); ol.bind(o.skeleton, o.bindMatrix); ol.frustumCulled = false; o.parent.add(ol); ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); }
    // the shape seen through a wall (xray): the same parts once more in one flat colour with a dark edge, drawn only where something
    // stands at least 0.6 m nearer than they do. Drawn after the world and before the fighter, so a body never hides itself
    { const c = new THREE.Color(hero.color), hsl = c.getHSL({}); c.setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.min(0.62, Math.max(0.5, hsl.l))); const mk = (color, grow) => { const m = new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }); m.onBeforeCompile = (sh) => { swaying(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\n  transformed += normalize( objectNormal ) * ' + grow + ';\n#endif').replace('#include <project_vertex>', '#include <project_vertex>\n  vec4 nearer = mvPosition; nearer.xyz *= 1.0 - 0.6 / max( 1.0, length( mvPosition.xyz ) ); nearer = projectionMatrix * nearer; gl_Position.z = nearer.z / nearer.w * gl_Position.w;'); }; m.customProgramCacheKey = () => 'xray' + grow; return m; };
      const edge = mk(0x14121a, '0.05'), fill = mk(c, '0.004'); this.behind = [];
      for (const o of outlines) for (const [m, order] of [[edge, 1], [fill, 1.5]]) { const x = new THREE.SkinnedMesh(o.geometry, m); x.bind(o.skeleton, o.bindMatrix); x.frustumCulled = false; x.visible = false; x.renderOrder = order; x.userData.xray = true; o.parent.add(x); x.position.copy(o.position); x.quaternion.copy(o.quaternion); x.scale.copy(o.scale); this.behind.push(x); } }
    for (const k of ['upperarm_l', 'upperarm_r']) if (this.b[k]) this.b[k].rotation.order = 'XZY';
    if (this.b.spine && this.b.chest && this.b.neck && this.b.head) {
      const heavy = L.build === 'heavy', plate = outfit === 'armor';
      const sp = heavy ? (plate ? [1.1, 1.14] : [1.16, 1.5]) : [1, 1], ch = heavy ? (plate ? [1.16, 1.2] : [1.08, 1.16]) : fem ? [0.9, 1] : [1, 1];
      this.b.spine.scale.set(sp[0], 1, sp[1]); this.b.chest.scale.set(ch[0] / sp[0], 1, ch[1] / sp[1]); this.b.neck.scale.set(1 / ch[0], 1, 1 / ch[1]);
      const { wd, sz } = shapeOf(hero.id), hs = 1.16 * sz * (BIGHEAD[hero.id] || 1); if (heavy && !OLDBODY) this.b.head.scale.set(hs * wd * 0.835, hs, hs * 0.86); else this.b.head.scale.set(hs * wd, hs, hs);      // a big man's head is a tenth wider than another's, not a third
    }
    const huge = OLDBODY ? null : BIGFIST[hero.id]; if (huge && this.b['forearm' + huge.sfx]) { this.b['forearm' + huge.sfx].scale.set(huge.arm, 1, huge.arm); this.swell = { ['forearm' + huge.sfx]: huge.arm }; }
    // the few things the kit has no part for, on the head and chest
    const hb = this.b.head, cb = this.b.chest, put = (bone, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { if (!bone) return; const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; bone.add(o); return o; };
    if (hero.melee === 'claw' && !grown && !want.has('head_wolfhood')) for (const sd of [-1, 1]) put(hb, new THREE.ConeGeometry(0.05, 0.15, 4), L.hairStyle === 'hood' ? slot.cloth : slot.hair, sd * 0.075, 0.27, -0.005, 0, 0, -sd * 0.3);
    if (hero.style === 'feather' && OLDBODY) { put(hb, new THREE.ConeGeometry(0.034, 0.16, 4), toon(0x2a2a30), 0, 0.075, 0.15, Math.PI / 2 + 0.25); for (let k = -2; k <= 2; k++) put(cb, new THREE.BoxGeometry(0.06, 0.32, 0.016), toon(0x16141c), k * 0.07, -0.02, -0.15, -0.3, 0, k * 0.16); }
    if (ex.has('glasses')) for (const sd of [-1, 1]) put(hb, new THREE.TorusGeometry(0.027, 0.005, 4, 12), faceLine, sd * 0.04, 0.088, 0.1);
    if (ex.has('facepaint') && OLDFACE) for (const sd of [-1, 1]) put(hb, new THREE.BoxGeometry(0.009, 0.035, 0.006), slot.trim, sd * 0.058, 0.055, 0.086, 0, sd * 0.5, 0);
    // the weapon, in the hand as the code figure holds it
    const hi = new THREE.Color(L.weaponColor || L.trim || hero.colorHi), wp = hero.weapon, off = hero.offhand || 'none', two = ['twin', 'claw', 'claws', 'gauntlet', 'twinguns', 'tonfa', 'needles'].includes(wp);
    const FIST = [1.12, 0.62, 1.3], openStyle = ['palm', 'caster', 'throw', 'claw'].includes(hero.melee);
    const weapon = (kind, a, b, left) => (OLDW ? null : kind === 'scabbard' ? scabbardFor(hero, a, b) : kind === wp ? (left ? forgeLeft(hero, a, b) : forge(hero, a, b)) : null) || boxWeapon(kind, a, b);
    this.weapons = [];                                                  // everything held, either hand (game.js measures how far a blow's striking part reaches)
    const inHand = (bone, w) => { if (!bone) return; this.weapons.push(w); const k = new THREE.Group(); k.scale.set(1 / FIST[0], 1 / FIST[1], 1 / FIST[2]); k.position.y = -0.075; const lay = new THREE.Group(); lay.add(w); k.add(lay); bone.add(k); return lay; };
    this.lay = {};      // the wrist of each hand that holds something: { n: the group that turns, d: the weapon's own lay, worn: it never changes }
    const hold = (sfx, w, kind) => { const n = inHand(this.b['hand' + sfx], w); if (n) this.lay[sfx] = { n, d: OLDW ? 0 : WORN[kind] ?? LAY[kind] ?? 0, worn: OLDW || kind in WORN }; };
    this.kind = wp; this.held = { _r: !['none', 'bow', 'shield', 'kite'].includes(wp), _l: two || wp === 'bow' || (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) };
    if (!['none', 'bow', 'shield', 'kite'].includes(wp)) { const w = weapon(wp, hi, fxc); if (wp === 'gun') { w.scale.setScalar(1.3); w.rotation.x = OLDW ? -Math.PI / 2 : Math.PI / 2; } if (HELD[hero.id] && !OLDW) w.position.z -= HELD[hero.id]; hold('_r', w, wp); this.weapon = w; }      // a revolver big enough to read
    if (two) { const w = weapon(wp, hi, fxc, true); hold('_l', w, wp); this.weaponL = w; }
    if (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) hold('_l', weapon(off, hi, fxc, true), off);
    if ((off === 'scabbard' || hero.melee === 'iai') && this.b.pelvis) { const sc = weapon('scabbard', hi, fxc); sc.position.set(0.17, 0.02, -0.1); sc.rotation.set(0.5, Math.PI, 0); this.b.pelvis.add(sc); this.sheath = sc; }
    if ((wp === 'shield' || off === 'shield') && this.b.forearm_l && !OLDW) { const sd = shieldFor(hero, slot.metal.color, slot.trim.color); sd.position.set(0.1, -0.13, 0); this.b.forearm_l.add(sd); }
    else if ((wp === 'shield' || off === 'shield') && this.b.forearm_l) { const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), slot.metal); sd.rotation.z = Math.PI / 2; sd.position.set(0.09, -0.13, 0); sd.castShadow = true; this.b.forearm_l.add(sd); const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 6), slot.trim); boss.position.y = -0.02; sd.add(boss); }
    if (wp === 'bow' && this.b.hand_l && !OLDW) hold('_l', bowFor(hero, fxc), 'bow');
    else if (wp === 'bow' && this.b.hand_l) { const bw = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), toon(0x6a4a2c)); bw.rotation.set(0, Math.PI / 2, Math.PI / 2); inHand(this.b.hand_l, bw); }
    // a heavy build is more than a wider figure: mass on the bones, from the rest pose, in the outfit's own material.
    // A belly and a broad chest, thick upper arms and forearms, thighs and calves; a sumo's belly is bigger and bare.
    // Each piece is placed in rest-pose space (Y up, facing +Z) and carried by its bone, with its own ink shell
    if (L.build === 'heavy' && OLDBODY) {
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
    if (ex.has('goggles') && hb && L.hairStyle !== 'hood' && OLDBODY) {      // brass goggles pushed up on the forehead (Tessa, Dyna)
      this.root.updateMatrixWorld(true); const gg = new THREE.Group(), brass = toon(0xb8862a), glass = new THREE.MeshBasicMaterial({ color: 0x9fe0ff }), Q = new THREE.Vector3(0, 1.69, 0.07);
      for (const sd of [-1, 1]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.014, 6, 16), brass); rim.position.x = sd * 0.048; const ln = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), glass); ln.position.set(sd * 0.048, 0, 0.006); gg.add(rim, ln); }
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.013, 4, 24), toon(0x3a2a20)); strap.rotation.x = Math.PI / 2; strap.position.z = -0.08; gg.add(strap);
      this.root.localToWorld(Q); hb.worldToLocal(Q); gg.position.copy(Q); gg.rotation.x = -0.3; gg.scale.copy(this.root.getWorldScale(new THREE.Vector3())).divide(hb.getWorldScale(new THREE.Vector3())).multiplyScalar(1.45); hb.add(gg);
    }
    if (L.stripes && FLAT) {      // bands of a second colour round the torso: Apis's orange-and-black jumper
      this.root.updateMatrixWorld(true); const sm = toon(new THREE.Color(L.stripes)), BG = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true), rs = this.root.scale;
      for (const [bone, y, rx, rz] of [[this.b.chest, 1.34, 0.168, 0.13], [this.b.chest, 1.22, 0.16, 0.125], [this.b.spine, 1.1, 0.145, 0.115], [this.b.spine, 0.98, 0.15, 0.115]]) { if (!bone) continue;
        const o = new THREE.Mesh(BG, sm), Q = new THREE.Vector3(0, y, 0); this.root.localToWorld(Q); bone.worldToLocal(Q); o.position.copy(Q); const bs = new THREE.Vector3(); bone.getWorldScale(bs); o.scale.set(rx * rs.x / bs.x, 0.05 * rs.y / bs.y, rz * rs.z / bs.z); bone.add(o); }
    }
    dress(this, hero, L, fxc);      // this hero's own pieces over the outfit (gear.js)
    // the hands: closed round what they hold, open on those who strike or cast with the palm. gloves: all of the hand in one colour; half: the palm only, as a wrap or a fingerless glove
    this.hands = {};
    for (const [sfx, k] of [['_l', 1], ['_r', -1]]) { const bn = this.b['hand' + sfx]; if (!bn) continue; const shut = this.held[sfx] || !openStyle; if (shut) bn.scale.set(...FIST); if (huge && huge.sfx === sfx) { const k = huge.hand / huge.arm; bn.scale.set(bn.scale.x * k, bn.scale.y * huge.hand, bn.scale.z * k); } if (!fig) continue;
      const w = (own && own.hands && (own.hands[sfx[1]] || own.hands)) || {}, glove = w.glove ? toon(w.glove, false, 0.8, w.metal ? { metal: 1 } : {}) : ex.has('gloves') ? slot.dark : null, half = w.half ? toon(w.half, false, 0.8) : !w.bare && ex.has('bandages') ? slot.trim : null; for (const m of [glove, half]) if (m && !this.mats.includes(m)) this.mats.push(m); if (w.lit && glove) glove.userData.lit = glove.color.clone();
      if (w.glove && !own.hands.l) inst.traverse((o) => { if (o.name.startsWith('ex_gloves__')) o.material = glove; });
      this.hands[sfx] = new Hand(bn, k, glove || half || slot.skin, glove || slot.skin, { m: 1.06, f: 0.92, heavy: 1.26, plate: 1.26, sumo: 1.2 }[fig], shut ? FIST : [1, 1, 1], shut ? 'fist' : hero.melee === 'claw' ? 'claw' : 'open'); }
    this.cur = {}; this.vel = {}; for (const [id] of CH) { this.cur[id] = 0; this.vel[id] = 0; }
    // plant: what the feet do, set each frame by whoever moves the figure: 'stand', 'slide', 'run' or 'free' (feet.js).
    // look: { yaw, pitch, w }: where the eyes go, in radians from the way the root faces, and how much. grip2: the second hand on the shaft
    this.feet = new Feet(); this.plant = 'free'; this.look = null; this.lookK = 0; this.lookY = 0; this.lookX = 0; this.mv = { x: 0, z: 0, px: null, pz: 0, lx: 0, lz: 0 };
    this.grip2 = !OLDW && this.weapon ? GRIP2[hero.id] || null : null; this.gripK = 0; this.midK = 0;
    this.target = POSES.idle; this.rate = 14; this.t = Math.random() * 20;
    this.wide = L.build === 'heavy';
    this.bladed = ['blade', 'katana', 'great', 'greatsword', 'twin', 'spear', 'sickle', 'claw', 'claws', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon', 'staff', 'scythe', 'axe', 'whip', 'chain', 'rapier', 'stinger', 'tonfa', 'nunchaku', 'bonesword', 'umbrella', 'wheel'].includes(wp);
    // a weapon this long goes into the floor in any low pose: whoever has one carries it as they do standing (game.js braces for a stop, a leap, a landing)
    { const w = this.weapon, t = w && w.userData.tip; this.long = !!t && t.length() * w.scale.x > 1.25; }
    this.stance = stanceFor(hero); this.run = runFor(hero); this.win = winFor(hero);
    this.snap(this.stance);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  // where a channel is wanted now. A pose that says nothing about the wrist leaves the weapon as it is carried
  _want(p, id, key, i) { return LAYS[id] && p[id] === undefined ? (this.lay[LAYS[id]] ? this.lay[LAYS[id]].d : 0) : want(p, key, i); }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; for (const [id, key, i] of CH) { this.cur[id] = this._want(this.target, id, key, i); this.vel[id] = 0; } this._pose(0); }
  update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1); this.t += dt;
    const p = this.target, c = this.cur, v = this.vel, w0 = this.rate * 1.6, n = Math.min(8, Math.max(1, Math.ceil(dt * w0 / 0.6))), h = dt / n;
    for (let k = 0; k < n; k++) for (const [id, key, i] of CH) { const w = w0 * (SOFT[id] || 1); v[id] += (w * w * (this._want(p, id, key, i) - c[id]) - 2 * (DAMP[id] || 0.66) * w * v[id]) * h; c[id] += v[id] * h; }
    if (p.hard) { c.yaw = p.yaw || 0; v.yaw = 0; c.pitch = p.pitch || 0; v.pitch = 0; }      // a spin that is timed frame by frame is not left to lag behind on its spring: the foot was still a quarter turn away when the kick landed
    this._move(dt); this._pose(p === this.stance ? 1 : 0.25, dt);
  }
  // how the root moves, seen from the body: the body leans into a start and back against a stop
  _move(dt) {
    const m = this.mv, r = this.root, s = Math.sin(r.rotation.y), c = Math.cos(r.rotation.y); let vx = 0, vz = 0;
    if (m.px !== null) { const dx = (r.position.x - m.px) / dt, dz = (r.position.z - m.pz) / dt; if (Math.hypot(dx, dz) < 60) { vx = dx * c - dz * s; vz = dx * s + dz * c; } }
    const ax = clamp((vx - m.x) / dt, -45, 45), az = clamp((vz - m.z) / dt, -45, 45), on = this.plant === 'stand' || this.plant === 'run' ? 1 : 0, k = Math.min(1, dt * 11);
    m.lz += (clamp(az * 0.34, -11, 11) * on - m.lz) * k; m.lx += (clamp(-ax * 0.22, -7, 7) * on - m.lx) * k; m.x = vx; m.z = vz; m.px = r.position.x; m.pz = r.position.z;
  }
  // calm: 1 standing in the stance (the body breathes and shifts its weight), less in the middle of a move
  _pose(calm, dt = 0) {
    const c = this.cur, v = this.vel, b = this.b, t = this.t, mode = this.plant, feet = this.feet, set = (bone, x, y, z) => { if (bone) bone.rotation.set(x, y, z); };
    const br = Math.sin(t * 2.1) * calm, sway = Math.sin(t * 0.8) * calm, up = Math.abs(c.pitch) > 50 ? 0 : 1, m = this.mv;
    feet.place(this, dt, mode, this.target, this.rate);
    this.tilt.position.set(feet.sx, c.hy + 0.006 * br, feet.sz); this.tilt.rotation.set((c.pitch + (dt ? m.lz : 0)) * D, c.yaw * D, (c.lean + 1.1 * sway + (dt ? m.lx : 0)) * D);
    { this.midK += ((this.target.mid ? 1 : 0) - this.midK) * (dt ? Math.min(1, dt * 24) : 1); if (this.midK > 0.01) { const P = c.pitch * D; this.tilt.position.y += 0.95 * (1 - Math.cos(P)) * this.midK; this.tilt.position.z -= 0.95 * Math.sin(P) * this.midK; } }      // `mid`: turned over about the hips, not about the feet
    // the hips lead: a third of the chest's turn is theirs, and a running body turns them after the leading leg
    const bend = c.bend + 1.3 * br, twist = c.twist + 1.6 * sway, hipY = mode === 'run' ? clamp((c.lR0 - c.lL0) * 0.1, -14, 14) : clamp(twist * 0.32, -24, 24) + c.hip, hipX = clamp(bend * 0.14, -6, 8), hipZ = 1.4 * sway;
    set(b.pelvis, hipX * D, hipY * D, hipZ * D); set(b.spine, (bend - hipX) * 0.55 * D, (twist - hipY) * 0.5 * D, (c.side * 0.55 - hipZ * 0.6) * D); set(b.chest, (bend - hipX) * 0.45 * D, (twist - hipY) * 0.5 * D, (c.side * 0.45 - hipZ * 0.4) * D);
    feet.solve(this, dt, mode, this.stance01, this.toes);
    // the head and the neck: the pose's own turn, or on what the eyes are fixed on
    const L = this.look, k = Math.min(1, dt * 12); this.lookK += ((L ? L.w * up : 0) - this.lookK) * (dt ? k : 1);
    if (L) { const y = clamp(L.yaw / D - c.yaw - twist, -76, 76), x = clamp(3 - L.pitch / D - bend * 0.94 - c.pitch, -48, 40); this.lookY += (y - this.lookY) * (dt ? Math.min(1, dt * 16) : 1); this.lookX += (x - this.lookX) * (dt ? Math.min(1, dt * 16) : 1); }
    const q = this.lookK, hy = (c.head + 2.5 * Math.sin(t * 0.53) * calm) * (1 - q) + this.lookY * q, hx = -clamp(bend, -30, 40) * 0.4 * up * (1 - q) + this.lookX * q + c.nod;
    set(b.neck, hx * 0.35 * D, hy * 0.38 * D, -c.side * 0.2 * D); set(b.head, hx * 0.65 * D, hy * 0.62 * D, -c.side * 0.3 * D);
    _qc.copy(b.pelvis.quaternion).multiply(b.spine.quaternion).multiply(b.chest.quaternion).invert();      // out of the chest's turn and bend, back to the way the body faces
    for (const [key, sfx, sd] of [['L', '_l', 1], ['R', '_r', -1]]) {
      const a = 'a' + key, a0 = c[a + 0], a1 = c[a + 1] + 1.4 * br, a2 = c[a + 2], ua = b['upperarm' + sfx]; if (!ua) continue;
      ua.quaternion.setFromEuler(_ea.set(-a0 * D, -sd * (Math.min(15, Math.max(0, a2) * 0.14) + c['t' + key]) * D, sd * a1 * D, 'XZY')); const ah = AHEAD(a0); if (ah > 0) ua.quaternion.premultiply(_qa.identity().slerp(_qc, ah));
      // the forearm rolls (half in the forearm, half at the wrist), the wrist bends, and what the hand holds is laid along the arm
      const roll = -sd * c['r' + key] * D, L = this.lay[sfx], lay = L ? (L.worn ? L.d : c['w' + key]) : 0, own = L && !L.worn ? Math.min(34, lay * 0.4) : 0;
      if (b['forearm' + sfx]) b['forearm' + sfx].quaternion.setFromAxisAngle(XAX, -a2 * 0.86 * D).multiply(_qb.setFromAxisAngle(YUP, roll * 0.5));
      if (b['hand' + sfx]) b['hand' + sfx].quaternion.setFromAxisAngle(YUP, roll * 0.5).multiply(_qb.setFromAxisAngle(ZAX, -sd * c['f' + key] * D)).multiply(_qa.setFromAxisAngle(XAX, own * D + clamp((v[a + 0] + v[a + 2]) * D * 0.012, -0.5, 0.5)));
      if (L) L.n.rotation.x = (lay - own) * D;
      const H = this.hands && this.hands[sfx]; if (H && !this.held[sfx]) H.set(Math.abs(c['f' + key]) > 28 || (H.rest === 'open' && a0 > 58 && a2 < 70) ? 'palm' : H.rest);
    }
    if (this.sheath && this.weapon) this._sheathe(dt);
    this._lie(dt);
    if (this.grip2) this._second(dt);
    this._sway(dt);
  }
  // the cloth and the hair: one lagging point each for the chest, the hips and the head. It is dragged by how that part of the
  // body moves (running, turning, being thrown), falls straight when the body leans, and swings on when the body stops
  _sway(dt) {
    const S = this.sw, b = this.b; if (!S || !b.chest) return; if (this.hung && S.lr.value.x > 0) { const M = this.hung; M.updateWorldMatrix(true, false); _m4.copy(M.matrixWorld).invert(); b.foot_l.updateWorldMatrix(true, false); b.foot_r.updateWorldMatrix(true, false); ['pelvis', 'thigh_l', 'shin_l', 'foot_l', 'thigh_r', 'shin_r', 'foot_r'].forEach((n, i) => S.lg.value[i].setFromMatrixPosition(b[n].matrixWorld).applyMatrix4(_m4)); }
    S.t.value += dt; this.tilt.updateWorldMatrix(true, false); this.tilt.getWorldQuaternion(_qa).invert(); const rs = this.root.scale;
    [[b.chest, 0, 0.1, -0.14], [b.pelvis, 0, -0.1, -0.1], [b.head, 0, 0.06, -0.14]].forEach(([bone, x, y, z], i) => {
      const q = S.k[i]; bone.updateWorldMatrix(true, false); _va.set(x, y, z).applyMatrix4(bone.matrixWorld);
      if (!(dt > 0) || !q.on || q.p.distanceToSquared(_va) > 9) { q.on = true; q.p.copy(_va); if (!(dt > 0)) { q.s.set(0, 0, 0); q.v.set(0, 0, 0); q.late.length = 0; S.u.value[i].set(0, 0, 0); S.u.value[i + 3].set(0, 0, 0); return; } }
      if (dt < 0.004) { q.p.copy(_va); return; }
      _vb.copy(_va).sub(q.p).divideScalar(-dt).multiplyScalar(q.drag); q.p.copy(_va); _vb.y *= 0.6; if (_vb.length() > q.max) _vb.setLength(q.max);
      bone.getWorldQuaternion(_qb); _va.set(0, -1, 0).applyQuaternion(_qb); _vb.x -= _va.x * q.len * q.g * (1 - (this.lieK || 0)); _vb.z -= _va.z * q.len * q.g * (1 - (this.lieK || 0)); _vb.y += (-1 - _va.y) * q.len * q.g * (1 - (this.lieK || 0));
      const n = Math.max(1, Math.ceil(dt * q.w / 0.5)), h = dt / n; for (let k = 0; k < n; k++) { q.v.addScaledVector(_va.copy(_vb).sub(q.s).multiplyScalar(q.w * q.w).addScaledVector(q.v, -2 * q.z * q.w), h); q.s.addScaledVector(q.v, h); }
      const M = q.max * 1.25; if (q.s.length() > M) q.s.setLength(M);
      q.late.push(q.s.clone()); while (q.late.length > Math.max(2, Math.round(0.09 / dt))) q.late.shift();
      for (const [k, s] of [[i, q.s], [i + 3, q.late[0]]]) { const o = S.u.value[k].copy(s).applyQuaternion(_qa); o.x /= rs.x; o.y /= rs.y; o.z /= rs.z; }
    });
  }
  // lying, thrown down or getting up off the floor: whatever part of the body is lowest rests on it, however the body is turned
  _lie(dt) {
    const want = this.target.lie ? 1 : 0; this.lieK = (this.lieK || 0) + (want - (this.lieK || 0)) * (dt ? Math.min(1, dt * 26) : 1); if (this.lieK < 0.01) return;
    this.root.updateMatrixWorld(true); let low = 1e9; for (const [n, x, y, z, r] of RESTS) { const bn = this.b[n]; if (bn) low = Math.min(low, bn.localToWorld(_va.set(x, y, z)).y - r * (this.wide && n !== 'head' ? 1.35 : 1)); }
    this.tilt.position.y -= (low - this.root.getWorldPosition(_va).y) * this.lieK / this.root.scale.y;
  }
  // the blade in its scabbard: a pose with `sheath` puts the right hand on the hilt at the hip and the blade along the scabbard
  _sheathe(dt) {
    const want = this.target.sheath ? 1 : 0; this.sheathK = (this.sheathK || 0) + (want - (this.sheathK || 0)) * (dt ? Math.min(1, dt * (want ? 14 : 60)) : 1); if (this.sheathK < 0.02) return;
    this.root.updateMatrixWorld(true); const sc = this.sheath; sc.localToWorld(_va.set(0, 0, -0.42)); const p = _va.clone(), ax = sc.localToWorld(_va.set(0, 0, 0.6)).sub(p).normalize().clone(); armTo(this, '_r', p, ax, this.sheathK, true);
  }
  // the left hand on the shaft of a weapon held in two, when the pose brings it near enough
  _second(dt) {
    const w = this.weapon, h = this.b.hand_l; if (!w || !h) return; this.root.updateMatrixWorld(true); const [lo, hi, near] = this.grip2;
    h.localToWorld(_vb.set(0, -0.075, 0)); const z = clamp(w.worldToLocal(_va.copy(_vb)).z, lo, hi); w.localToWorld(_va.set(0, 0, z)); const d = _va.distanceTo(_vb), r = this.b.upperarm_l.getWorldPosition(_vb).distanceTo(_va);
    const want = this.target.one ? 0 : clamp((near + 0.14 - d) / 0.14, 0, 1) * clamp((0.66 - r) / 0.05, 0, 1); this.gripK += (want - this.gripK) * (dt ? Math.min(1, dt * 22) : 1);
    if (this.gripK > 0.01) armTo(this, '_l', _va.clone(), _vb.set(0, 0, 1).applyQuaternion(w.getWorldQuaternion(_qb)).clone(), this.gripK);
  }
  // the face's expression: calm, angry, shout or hurt (the game sets it from the fighter's state)
  // show the body through whatever stands before it, or stop
  xray(on) {
    if (on === !!this.xr) return; this.xr = on; for (const x of this.behind) x.visible = on;
    if (on && !this.ordered) { this.ordered = true; this.root.traverse((o) => { if (o.isMesh && !o.userData.xray && !o.material.transparent && o.renderOrder === 0) o.renderOrder = 2; }); }
  }
  setExpr(e) { if (this.faceTex) { if (e === this.expr) return; this.expr = e; if (!this.blinking) showFace(this.faceTex, e); return; } if (e === 'smile') e = 'calm'; if (e === this.expr || !this.faces[e]) return; this.expr = e; for (const [k, list] of Object.entries(this.faces)) for (const o of list) o.visible = k === e; if (this.blinking) this.blink(true, true); }
  // a blink: the whites and irises of the face showing go for a tenth of a second, leaving the lid lines
  blink(on, force) { if (on === this.blinking && !force) return; this.blinking = on; if (this.faceTex) { showFace(this.faceTex, on && this.expr !== 'hurt' && this.expr !== 'smile' ? 'blink' : this.expr); return; } for (const o of this.eyeBits) if (o.userData.expr === this.expr) o.visible = !on; }
  unspin() { if (this.cur.yaw > 180) this.cur.yaw -= 360; if (this.cur.pitch < -180) this.cur.pitch += 360; else if (this.cur.pitch > 180) this.cur.pitch -= 360; }
  // the frame a blow lands on: whatever the springs still owe the pose is paid at once, so the hit-stop holds the strike itself
  arrive(k = 0.9) { const p = this.target, c = this.cur, v = this.vel; for (const [id, key, i] of CH) { c[id] += (this._want(p, id, key, i) - c[id]) * k; v[id] *= 1 - 0.7 * k; } for (const f of this.feet.f) if (!f.on) f.w = 0; }
  // a knock: speed given to channels of the body at once (degrees a second); the pose pulls them back
  jolt(o) { for (const k in o) if (this.vel[k] !== undefined) this.vel[k] += o[k]; }
  // shoved: moved at once, so that a hit-stop holds it; the pose takes it back after
  shove(o) { for (const k in o) if (this.cur[k] !== undefined) this.cur[k] += o[k]; this.update(0.001); }
  hand(right = true) { const bone = this.b[right ? 'hand_r' : 'hand_l']; return bone ? bone.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.05, 0)) : this.root.position.clone().add(new THREE.Vector3(0, 1, 0)); }
  tint(color, amount) { for (const m of this.mats) { const lit = m.userData.lit; m.emissive.set(amount > 0 ? color : lit || 0x000000); m.emissiveIntensity = amount > 0 ? amount : lit ? 0.6 : 0; } }
}
