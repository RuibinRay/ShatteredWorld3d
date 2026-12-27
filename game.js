// game.js: Shattered Worlds 3D, a first playable. One hero against a bot in a temple courtyard whose pillars and walls break.
// The heroes, their combos and their skills come from the 2D game's own tables (heroes.json, made by tools/make_heroes.py).
// Keys: W A S D move, J attack (J J J J), Space or K jump, L dash, Shift guard, E charge, U / I / O skills, Shift+U / Shift+I
// the alternate and big skills, Shift+J launcher, Shift+O power mode, P ultimate.
import { NEAR } from './energy.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import RAPIER from 'rapier';
import { FX } from './fx.js';
import { Figure, POSES, MOVES, STYLES, blend, follow, comboFor, comboNames, BLOWS, PART, runPose, cadence } from './figure.js';
import { make } from './shapes.js';
import { loadKit, ModelFigure, kitParts } from './model.js';
import { castSkill as castSkillRaw, blowCol, blowThing } from './skills.js';
import { Sound } from './sound.js';
import { STAGES, ROSTER12, StageWorld, tagFor } from './stages.js';
import { frame as lotFrame } from './stagekit.js';
import { OpenWorld } from './openworld.js';
import { Warm } from './warm.js';
import { SwingTrail, Scuff, strikeLine } from './trail.js';
import { Knock } from './knock.js';
import { Sign } from './sign.js';
import { ultMoves, ultCam, heightCam } from './ult.js';
import { fineness } from './paint.js';
import { pullK, pullBack, cutPoints, chooseSwing, hiddenBy, besideWall, blocked, WALL, ROUND, SPIN } from './cutcam.js';
const camDirWas = new THREE.Vector3(0, 0, 1);
import { HD, faceArt, fullArt, pixelArt, setFace } from './portraits.js';

await RAPIER.init();
const GOLD = ['#ffb428', '#ffe08a', '#ff7a1a'];
const snd = new Sound();
const newStats = () => ({ dmg: 0, hits: 0, best: 0, perfect: 0, skills: 0 });
const DATA = await (await fetch('./heroes.json', { cache: 'no-store' })).json();      // the browser kept an old copy, so new looks and colours did not show
// moves every hero has on top of the 2D kit, in their own element: J+U, J+I, W+U, and U and I in the air
for (const h of DATA.heroes) {
  const k = h.skills, e = h.energy || 'Spirit', sh = (k.u && k.u.shape) || 'orb';
  k.ju = k.ju || { id: 'ju', name: e + ' Fist', kind: 'rush', cost: 20, dmg: 15, n: 1, cd: 60, fx: ['knockdown'], shape: sh, desc: 'J + U: a rushing blow wrapped in ' + h.element.toLowerCase() + '.' };
  k.ji = k.ji || { id: 'ji', name: e + ' Palm', kind: 'palm', cost: 30, dmg: 20, n: 1, cd: 90, fx: ['knockdown'], shape: sh, desc: 'J + I: a burst from the palm, 9 m far, that throws them across the floor.' };
  k.wu = k.wu || { id: 'wu', name: 'Rising ' + e, kind: 'rise', cost: 25, dmg: 9, n: 2, cd: 80, fx: ['launch'], shape: sh, desc: 'W + U: a rising strike that takes them into the air.' };
  k.au = { id: 'au', name: e + ' Rain', kind: 'airshot', cost: 25, dmg: Math.min(12, ((k.u && k.u.dmg) || 12) * 0.6), n: 3, cd: 70, fx: [], shape: sh, desc: 'U in the air: three shots thrown down at them.' };
  k.ai = { id: 'ai', name: 'Falling ' + e, kind: 'dive', cost: 50, dmg: 26, n: 1, cd: 150, fx: ['knockdown'], shape: sh, desc: 'I in the air: drop on them; the landing bursts.' };
}
const HEROES = Object.fromEntries(DATA.heroes.map((h) => [h.id, h]));
// each hero's blows sound a little higher or lower, so two fighters are told apart by ear
for (const h of DATA.heroes) { let k = 0; for (const ch of h.id) k = (k * 31 + ch.charCodeAt(0)) % 997; h.pitch = 0.86 + (k % 29) / 100; }
const Q = new URLSearchParams(location.search);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), flat = (v) => v.clone().setY(0);
const PX = 22, KX = 2.7, KY = 1.8, GRAV = 30, HP = 240, ULT_COST = 300; let ARENA = 27;     // 22 px of the 2D game = 1 m
// Round 30 (Ray: "all skills don't waste energy, just have cooldown"): a skill costs no energy. What it used to cost is added
// to its cooldown instead (CD_PER_ENERGY seconds for each point), or the cheap ones could be thrown without a pause: the 2D
// game's cooldowns were set with the energy price beside them (U: 0.2 to 1.25 s). Energy is now the ultimate's bar and the
// guard's. S + O (10 s of +30% damage) cost a third of the bar and had no cooldown of its own: it gets CD_MODE.
// `?cdper=0` in the address plays with the 2D game's cooldowns alone.
const CD_PER_ENERGY = +(new URLSearchParams(location.search).get('cdper') ?? 0.03), CD_MIN = 1, CD_MODE = 20;
// Round 30 (Ray: "Finisher knockdown"): how the fourth blow of J J J J throws its target, by the blow that landed. Speeds in
// m/s before the juggle decay: flip = sent up and over backwards, spin = corkscrewed away, slam = driven into the floor face
// first, blow = folded and shot straight back
// (second pass: the slam pins its target crushed under the blow for `pin` seconds, then they bounce off the floor on their back.
// Thrown face first at once, they hung as a stiff plank against the attacker)
const COPYCATS = new Set(['rook', 'rue']), CLOUDY = new Set(['smoke', 'tornado', 'flame', 'fireball', 'boulder', 'bear', 'bell', 'gear', 'palm', 'tortoise']);      // whose finisher is struck again by a copy of themselves; and things so broad they come in smaller
const FALLS = { flip: { vx: 4.5, vy: 13 }, spin: { vx: 9, vy: 9.5 }, slam: { vx: 2.4, vy: 4.6, pin: 0.16 }, blow: { vx: 11.5, vy: 6.5 } };
const wrapDeg = (a) => ((a + 180) % 360 + 360) % 360 - 180;
const unwind = (f) => { if (f.fall && !f.fall.landed) { const c = f.fig.cur; c.yaw = wrapDeg(c.yaw || 0); c.pitch = wrapDeg(c.pitch || 0); } f.fall = null; };      // struck again while turning over in the air: drop the whole turns
// Round 31 (Ray: "Blades and Jax", then "think about guns and other weapons"): a blow should land with the part that strikes.
// strikeReach measures, in the pose a fighter is drawn in, how far in front of them the part that strikes is (figure.js PART):
// the tip of the weapon in that hand, or the hand, foot, knee or head itself. A Fighter takes it once for each of its four blows
// (snapped to the strike pose), and the lunge stops where that part meets the body: a weapon's tip at the middle of the
// target, a hand or foot at its surface. Before, every blow stopped at 72% of its reach: a greatsword went half a metre
// through and out the other side, and a fist stopped half a metre short.
const OLDSTOP = location.search.includes('oldstop');      // `?oldstop`: every blow stops at 72% of its reach, as before round 31 (to measure against)
const _sc = V(), _sd = V(), MITT = { hand_l: [0, -0.1, 0], hand_r: [0, -0.1, 0], foot_l: [0, -0.04, 0.12], foot_r: [0, -0.04, 0.12], shin_l: [0, 0, 0.07], shin_r: [0, 0, 0.07], forearm_r: [0, 0, -0.03], head: [0, 0.12, 0.1], upperarm_l: [0.06, 0, 0] };
function strikeReach(fig, part = 'hand_r') {
  if (!fig.b || !fig.b.hand_r) return null;
  fig.root.updateMatrixWorld(true); const shield = part === 'shield'; if (shield) part = 'forearm_l';
  const o = fig.root.getWorldPosition(V()), q = fig.root.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(q), sd = V(1, 0, 0).applyQuaternion(q), bone = fig.b[part] ? part : 'hand_r';
  const p = fig.b[bone].localToWorld(V(...(MITT[bone] || [0, 0, 0]))), out = { far: p.clone().sub(o).dot(fw), weapon: false, bone, wi: 0, x: p.clone().sub(o).dot(sd), y: p.y - o.y };
  if (shield) { out.far += 0.1; return out; }
  const held = fig.lay && fig.lay[bone === 'hand_r' ? '_r' : bone === 'hand_l' ? '_l' : ''], w = held && held.n.children[0];
  if (w && !(fig.kind === 'bow')) {
    let far = -9; const tip = w.userData.tip; if (tip) { w.localToWorld(_sc.copy(tip)); far = _sd.copy(_sc).sub(o).dot(fw); }
    else w.traverse((m) => { if (!m.isMesh || !m.geometry) return; const ge = m.geometry; if (!ge.boundingBox) ge.computeBoundingBox(); const b = ge.boundingBox; for (let k = 0; k < 8; k++) { _sd.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld); const d = _sd.clone().sub(o).dot(fw); if (d > far) { far = d; _sc.copy(_sd); } } });
    if (far > out.far + 0.02) Object.assign(out, { far, weapon: true, wi: Math.max(0, fig.weapons.indexOf(w)), x: _sc.clone().sub(o).dot(sd), y: _sc.y - o.y });
  }
  return out;
}
// The same blow struck lower or higher, k from -1 to 1: the hips, the back and the limb that strikes go together. Every blow was
// posed at one height, and whoever is struck is still bent over from the blow before: until 2026-12-24 a hook went over the head
// in 17 of 27 combos. Fighter.update picks k while the blow is on its way, so that it lands on the head or the chest that is there
const level = (p, part, k) => {
  if (Math.abs(k) < 0.02) return p; const q = Object.assign({}, p), dn = Math.max(0, -k), d = 26 * k, mv = (n) => { if (p[n]) q[n] = [p[n][0] + d, p[n][1], p[n][2]]; };
  q.hy = (p.hy || 0) - 0.15 * dn; q.bend = (p.bend || 0) + 16 * dn - 8 * Math.max(0, k);
  if (/foot|shin/.test(part)) mv(/_l$/.test(part) ? 'lL' : 'lR'); else if (/hand|forearm|shield/.test(part)) { const l = /_l$|shield/.test(part), a = p[l ? 'aL' : 'aR'], b = p[l ? 'aR' : 'aL']; mv(l ? 'aL' : 'aR'); if (a && b && !p.one && Math.abs(a[0] - b[0]) < 40) mv(l ? 'aR' : 'aL'); }
  return q;
};
const STRIKES = new Map();
// The body of a fighter as a line from the floor under them through the hips, the back and the neck to the crown, where it is now
const spineOf = (f) => { const P = [f.pos.clone()], b = f.fig.b; f.fig.root.updateMatrixWorld(true); for (const n of ['pelvis', 'spine', 'chest', 'neck', 'head']) if (b[n]) P.push(b[n].getWorldPosition(V())); const h = P[P.length - 1]; P.push(b.head.localToWorld(V(0, 0.2, 0)).sub(h).setLength(0.17).add(h)); return P; };
const nearSpine = (P, p) => { let m = 9, at = P[0]; for (let i = 0; i + 1 < P.length; i++) { const e = P[i + 1].clone().sub(P[i]), w = Math.max(0, Math.min(1, p.clone().sub(P[i]).dot(e) / Math.max(1e-6, e.lengthSq()))), q = e.multiplyScalar(w).add(P[i]), d = p.distanceTo(q); if (d < m) { m = d; at = q; } } return [at, m]; };
// the middle of the body at a height; of someone bent double, the part that is nearer to whoever strikes
const bodyAt = (P, y, from) => { let best = null, m = 1e9; for (let i = P.length - 2; i >= 0; i--) { const a = P[i], b = P[i + 1], lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y); if (y < lo || y > hi) continue; const q = a.clone().lerp(b, Math.abs(b.y - a.y) < 1e-4 ? 0.5 : (y - a.y) / (b.y - a.y)), d = Math.hypot(q.x - from.x, q.z - from.z); if (d < m - 0.05) { m = d; best = q; } } return best || (y > P[1].y ? P.reduce((a, b) => (b.y > a.y ? b : a)) : P[0]).clone(); };
// the part of a figure that strikes, now: from where on the blade it cuts to its tip, or the front of the fist, the foot, the knee
const touchLine = (fig, r) => { if (r.weapon) { const L = strikeLine(fig, r); if (L) return [L[0] ? L[0].clone() : null, L[1].clone()]; } fig.root.updateMatrixWorld(true); const b = fig.b[r.bone]; return b ? [null, b.localToWorld(V(...(MITT[r.bone] || [0, 0, 0])))] : null; };
const SKIN = 0.16;
const cdOf = (slot, s) => slot === 'ult' ? 1 : slot === 'mode' ? CD_MODE : Math.max(CD_MIN, (s.cd || 60) / 60 + (s.cost || 25) * CD_PER_ENERGY);
const $ = (id) => document.getElementById(id);

// ───────── picture ─────────
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });      // ask for the fast graphics card where the browser lets a page choose
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
// the graphics context can be taken away (another program filling the video memory did it once): the page starts again
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (window.__manual) return; let again = true; try { again = Date.now() - +(sessionStorage.getItem('sw3d_lost') || 0) > 120000; sessionStorage.setItem('sw3d_lost', Date.now()); } catch (err) { /* private mode */ } const t = document.getElementById('toast'); if (t) { t.textContent = again ? 'The graphics were lost: starting again' : 'The graphics were lost again. Close other programs that use the graphics card, then press F5'; t.classList.add('on'); } if (again) setTimeout(() => location.reload(), 1500); });      // once in two minutes at most: a card that keeps dropping the page must not reload it for ever
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7d9cc8); scene.fog = new THREE.Fog(0x8fa8cc, 70, 330);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 900);
const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x55604a, 1.0); scene.add(hemi);
const SKY0 = new THREE.Color(0x7d9cc8), FOG0 = new THREE.Color(0x8fa8cc);
const sun = new THREE.DirectionalLight(0xffe6c4, 2.4); sun.position.set(-30, 46, 24); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, far: 140 }); scene.add(sun);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.5, 0.94); composer.addPass(bloom);
// one pixel that is no number was spread over the whole picture by the glow, and that frame was black. The glow takes such a pixel for black; tools/check/blackout.sh lets it through, to find what makes it
{ const hp = bloom.materialHighPassFilter; hp.uniforms.uGuard = { value: 1 }; hp.fragmentShader = hp.fragmentShader.replace('void main() {', 'uniform float uGuard;\nvoid main() {').replace(/(vec4 texel = texture2D\( tDiffuse, vUv \);)/, '$1 if ( uGuard > 0.5 ) texel = min( max( texel, vec4( 0.0 ) ), vec4( 400.0 ) );'); }
// The last pass can cut the picture in two along a line and push what is above it sideways (g.slip: Noct's last blow). While nothing asks for it, it changes nothing
const outPass = new OutputPass(), SLIP = { uCut: { value: new THREE.Vector4(0.5, 0.5, 1, 0) }, uSlip: { value: new THREE.Vector4(0, 0, 1.78, 0) }, uEdge: { value: new THREE.Color(0x7ff0e0) } }; Object.assign(outPass.uniforms, SLIP);
outPass.material.fragmentShader = outPass.material.fragmentShader.replace('varying vec2 vUv;', 'varying vec2 vUv; uniform vec4 uCut; uniform vec4 uSlip; uniform vec3 uEdge;').replace('gl_FragColor = texture2D( tDiffuse, vUv );', `
  vec2 here = vUv; float line = 0.0, glow = 0.0, gone = 0.0;
  if ( uSlip.y > 0.0 ) { vec2 k = vec2( uSlip.z, 1.0 ), q = ( vUv - uCut.xy ) * k; float s = dot( q, vec2( - uCut.w, uCut.z ) );
    if ( s > 0.0 ) { here = ( q - uCut.zw * uSlip.x ) / k + uCut.xy; if ( here.x < 0.0 || here.x > 1.0 || here.y > 1.0 ) gone = 1.0; }
    line = 1.0 - smoothstep( uSlip.y * 0.5, uSlip.y, abs( s ) ); glow = exp( - abs( s ) / ( uSlip.y * 6.0 ) ); }
  gl_FragColor = texture2D( tDiffuse, here );
  if ( uSlip.y > 0.0 ) gl_FragColor.rgb = mix( gl_FragColor.rgb * ( 1.0 - uSlip.w ) * ( 1.0 - gone ) + uEdge * glow * 0.35, uEdge + 0.35, line );`);
composer.addPass(outPass);
addEventListener('resize', () => { setPicture(PIC.level, true); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
// ───────── how sharp the picture is (round 27) ─────────
// On a laptop's built-in graphics the frame is bound by how many pixels are filled: measured on Intel UHD at 1600 x 900,
// a city frame took 55 ms, 47 ms at a pixel ratio of 1.0, and 32 ms at 0.85 with the bloom at half size and a 1024
// shadow map. So the picture has levels, and 'auto' steps down while most frames of a fight run late, and back up when
// none do. Level 0 is what every earlier round drew; tests and stills always use it (fullPicture).
const PIC = { level: 0, mode: 'auto', scales: [1, 0.85, 0.72, 0.6], n: 0, slow: 0, hold: 0, ups: 0, told: false };
try { const o = JSON.parse(localStorage.getItem('sw3d_picture') || '{}'); if (['auto', 'sharp', 'fast'].includes(o.mode)) PIC.mode = o.mode; if (PIC.mode === 'auto' && o.level > 0 && o.level < 3) PIC.level = o.level; } catch (e) { /* private mode: defaults */ }
function setPicture(level, quiet) {
  level = Math.max(0, Math.min(PIC.scales.length - 1, level)); PIC.level = level;
  const pr = Math.min(devicePixelRatio, 1.5) * PIC.scales[level];
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  if (level > 0) bloom.setSize(innerWidth * pr / 2, innerHeight * pr / 2);
  const sm = level > 0 ? 1024 : 2048;
  if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (!quiet) { try { localStorage.setItem('sw3d_picture', JSON.stringify({ mode: PIC.mode, level })); } catch (e) { /* private mode */ } }
}
const fullPicture = () => { if (PIC.level) setPicture(0, true); };
function pictureMode(mode) { PIC.mode = mode; PIC.n = PIC.slow = PIC.ups = 0; PIC.hold = 0; setPicture(mode === 'fast' ? 3 : mode === 'sharp' ? 0 : Math.min(PIC.level, 2)); }
// called once a drawn frame with the real time it took: 90 frames of a fight are counted, then the level may move
function pictureAuto(real) {
  if (PIC.mode !== 'auto' || g.phase !== 'fight' || g.paused || document.hidden) { PIC.n = PIC.slow = 0; return; }
  PIC.n++; PIC.hold -= real; if (real > 0.0215) PIC.slow++;
  if (PIC.n < 90) return;
  const late = PIC.slow / PIC.n; PIC.n = PIC.slow = 0;
  if (late > 0.6 && PIC.level < 2) { setPicture(PIC.level + 1); PIC.hold = 12; if (!PIC.told) { PIC.told = true; toast('Picture softened to keep the fight smooth (Esc: Picture)'); } }
  else if (late < 0.05 && PIC.level > 0 && PIC.hold <= 0 && PIC.ups < 2) { PIC.ups++; setPicture(PIC.level - 1); PIC.hold = 20; }
}
if (PIC.mode === 'fast') PIC.level = 3;
if (PIC.level) setPicture(PIC.level, true);
// the modelled kit if it is there (add ?code to the address for the old code-built figures)
const HAS_KIT = !Q.has('code') && await loadKit('./assets/fighter_kit.glb');
const makeFigure = (hero) => (ow && ow.figure(hero)) || (HAS_KIT ? new ModelFigure(hero) : new Figure(hero));      // ow: the open world keeps the bodies of its fallen enemies to use again
const fx = new FX(scene, camera); fx.runeGain = 0.6; fx.ringGain = 0.45; fx.warm();
{ const boom = fx.explosion.bind(fx); fx.explosion = (at, size = 1) => { snd.play('boom', { g: Math.min(1, 0.35 + size * 0.4), p: 1.35 - Math.min(0.55, size * 0.2), gap: 0.12 }); return boom(at, size); }; }
for (const h of DATA.heroes) { if (h.aura) { h.fx = h.aura; continue; } const a = new THREE.Color(h.fx[0]).lerp(new THREE.Color(h.color), 0.55); h.fx = ['#' + a.getHexString(), h.fx[1], h.color]; }     // effects in the hero's own strong colour: the 2D game's pale highlights turn to white under bloom

// ───────── the stage: a temple courtyard. The floor and far scenery stay; pillars and walls are pieces that break ─────────
function tiles() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#8f897b'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const g = 128 + Math.random() * 26 | 0; x.fillStyle = `rgb(${g + 12},${g + 6},${g - 6})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
  for (let k = 0; k < 500; k++) { x.fillStyle = `rgba(40,36,30,${Math.random() * 0.12})`; x.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 3, 64), new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.9 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grass = new THREE.Mesh(new THREE.CircleGeometry(420, 48), new THREE.MeshStandardMaterial({ color: 0x5c7f3c, roughness: 1 }));
grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; grass.receiveShadow = true; scene.add(grass);
const curb = new THREE.Mesh(new THREE.TorusGeometry(ARENA + 3, 0.35, 6, 64), new THREE.MeshStandardMaterial({ color: 0xb8b2a4, roughness: 0.8 }));
curb.rotation.x = Math.PI / 2; curb.position.y = 0.1; scene.add(curb);
for (let i = 0; i < 14; i++) {                                    // far mountains, for depth
  const a = i / 14 * 6.283 + 0.3, r = 300 + (i % 3) * 50, h = 45 + (i * 37 % 50);
  const m = new THREE.Mesh(new THREE.ConeGeometry(50 + (i * 13 % 40), h, 7), new THREE.MeshStandardMaterial({ color: 0x5f7390, roughness: 1, flatShading: true }));
  m.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r); scene.add(m);
}
const TEMPLES = [];
new GLTFLoader().load('./assets/temples.glb', (gltf) => {         // the temples of the wizard lab, set round the courtyard as scenery
  const put = { t_hall: [0, -52, 0], t_gate: [0, 46, 0], t_pagoda: [-50, -20, 0], t_pavilion: [44, 12, 0] }, groups = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.isMesh) { const k = Object.keys(put).find((p) => o.name.startsWith(p)); if (k) (groups[k] = groups[k] || []).push(o); } });
  for (const [k, list] of Object.entries(groups)) {
    const grp = new THREE.Group(), box = new THREE.Box3();
    list.forEach((o) => box.expandByObject(o));
    const c = box.getCenter(V());
    list.forEach((o) => { o.castShadow = o.receiveShadow = true; grp.attach(o); });
    grp.position.set(put[k][0] - c.x, -box.min.y - 1.9, put[k][1] - c.z); scene.add(grp);
    TEMPLES.push(grp); grp.visible = stageId !== 'city' && !STAGES[stageId].open;
  }
});

// ───────── stages (branch sw3d-stages): the courtyard below is the default; ?stage=village or city, or the picker on the
// hero select screen, stands a town from stages.js in its place. All 65 heroes play on every stage (Ray, 2026-12-24); ROSTER12 is the twelve the towns were first tuned on, and ?roster12 brings that short list back.
let stageId = 'courtyard', stage = null, ow = null, owMade = null;      // ow: the open world's enemies (openworld.js), there only on a stage marked open
try { const o = JSON.parse(localStorage.getItem('sw3d_opts') || '{}'); if (STAGES[o.stage]) stageId = o.stage; } catch (e) { /* private mode */ }
if (Q.get('stage')) stageId = STAGES[Q.get('stage')] ? Q.get('stage') : 'courtyard';
const stageCache = {}, inRoster = (h) => !Q.has('roster12') || stageId === 'courtyard' || ROSTER12.includes(h.id);
// a cast on a town carries who cast it, so each kind of skill breaks a building in its own way
const castSkill = (gm, c, slot) => castSkillRaw(stage ? tagFor(gm, c, slot) : gm, c, slot);
function stageBuild() {
  const court = stageId === 'courtyard';
  floor.visible = curb.visible = court; for (const o of TEMPLES) o.visible = stageId !== 'city' && !STAGES[stageId].open; for (const o of scene.children) if (o.geometry && o.geometry.type === 'ConeGeometry') o.visible = court;
  if (stage && stage.id !== stageId) { stage.unload(); stage = null; }
  ARENA = STAGES[stageId].arena || 27; if (ow && !STAGES[stageId].open) { ow.clear(); ow = null; }
  const sk = court ? null : (stageCache[stageId] ||= new StageWorld({ scene, RAPIER, g, fx, snd, camera, houses, piece, world: () => world, bodies }, stageId)).sky;
  SKY0.set(sk ? sk.bg : 0x7d9cc8); FOG0.set(sk ? sk.fog : 0x8fa8cc); sun.color.set(sk ? sk.sun : 0xffe6c4); sun.position.set(...(sk ? sk.sunPos : [-30, 46, 24]));
  if (g.dim < 0.02) { scene.background.copy(SKY0); scene.fog.color.copy(FOG0); }
  grass.material.color.set(sk && sk.far ? sk.far : 0x5c7f3c);
  if (court) return false;
  stage = stageCache[stageId]; stage.load();
  for (const m of batches.values()) { m.material = stage.pieceMat; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  if (STAGES[stageId].open) ow = owMade ||= new OpenWorld({ g, scene, renderer, fx, snd, camera, Fighter, makeFigure, HEROES, DATA, bot, stage: () => stage, houses, camDir, held, pressed, $, toast, sun, canvas: renderer.domElement });
  syncPieces(true); return true;
}

let world; const pieces = [], pillars = [], houses = [], groups = [], batches = new Map(), bodies = () => (ow && ow.on ? ow.bodies() : g.P);
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = V(), ONE = V(1, 1, 1);
function piece(size, pos, rotY, tint, owner, drum, grp) {
  const key = size.join('x') + (drum ? 'd' : '');
  if (!batches.has(key)) { const m = new THREE.InstancedMesh(drum ? new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], 12) : new THREE.BoxGeometry(...size), stoneMat, 400); m.count = 0; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); batches.set(key, m); }
  const mesh = batches.get(key), index = mesh.count++;
  const q = rotY.isQuaternion ? rotY : new THREE.Quaternion().setFromAxisAngle(UP, rotY), body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(q).setCanSleep(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setDensity(2.2).setFriction(0.8), body);
  body.sleep(); mesh.setColorAt(index, new THREE.Color(tint));
  const G = grp || (owner ? owner.grp ||= { owner } : {}); if (!G.parts) { G.parts = []; G.fixAt = G.hitT = 0; groups.push(G); }
  const p = { body, mesh, index, owner, r: Math.max(size[0], size[1], size[2]) / 2, dim: size, big: Math.hypot(size[0], size[1], size[2]) / 2, home: pos.clone(), q0: q.clone(), G, st: 0, t: 0, low: 0 }; G.parts.push(p); pieces.push(p); return p;
}
// a two-storey shrine of loose blocks: plinth, red columns, cream walls with a door, red beams, green eaves and roof.
// Every block is a physics piece, so a skill that reaches it knocks it down. Its front (+z) faces the middle.
function house(a, R) {
  const cx = Math.cos(a) * R, cz = Math.sin(a) * R, yaw = Math.atan2(-Math.cos(a), -Math.sin(a)), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const h = { x: cx, z: cz, yaw, hw: 3.9, hd: 3.15, h: 7.9, alive: true };
  const qy = new THREE.Quaternion().setFromAxisAngle(UP, yaw), e = new THREE.Euler();
  const tint = (c, v = 0.06) => { const k = 1 - v + Math.random() * v * 2; return new THREE.Color(c[0] * k, c[1] * k, c[2] * k); };
  const P = (size, lx, ly, lz, col, rx = 0, rz = 0, drum = false) => piece(size, V(cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy), qy.clone().multiply(new THREE.Quaternion().setFromEuler(e.set(rx, 0, rz))), tint(col, drum || col === RED ? 0.03 : 0.06), h, drum);
  const WALL = [0.86, 0.8, 0.68], RED = [0.62, 0.16, 0.12], ROOF = [0.14, 0.34, 0.29], STONE = [0.6, 0.58, 0.54], GOLD = [0.75, 0.6, 0.25];
  // no two blocks overlap: a block that starts inside another is thrown out hard the moment it wakes
  for (const x of [-1, 1]) for (const z of [-1, 1]) P([3.8, 0.4, 3.05], x * 1.9, 0.2, z * 1.525, STONE);                     // plinth, 7.6 x 6.1
  for (const [x, z] of [[-3.2, -2.45], [3.2, -2.45], [-3.2, 2.45], [3.2, 2.45], [-1.6, 2.45], [1.6, 2.45]]) for (let k = 0; k < 3; k++) P([0.55, 1.0, 0.55], x, 0.9 + k, z, RED, 0, 0, true);
  for (let c = 0; c < 3; c++) {                                     // walls between the columns, a metre a course; the front has a door two courses tall
    const y = 0.9 + c;
    for (const x of [-2.194, -0.731, 0.731, 2.194]) P([1.46, 1.0, 0.3], x, y, -2.45, WALL);
    for (const x of [-2.4, 2.4]) P([1.04, 1.0, 0.3], x, y, 2.45, WALL);
    if (c === 2) P([2.64, 1.0, 0.3], 0, y, 2.45, WALL);
    for (const z of [-1.45, 0, 1.45]) for (const x of [-3.2, 3.2]) P([0.3, 1.0, 1.44], x, y, z, WALL);
  }
  for (const s of [-1, 1]) { P([2.97, 0.35, 0.42], s * 1.49, 3.6, -2.45, RED); P([2.97, 0.35, 0.42], s * 1.49, 3.6, 2.45, RED); P([0.42, 0.35, 2.74], -3.2, 3.6, s * 1.38, RED); P([0.42, 0.35, 2.74], 3.2, 3.6, s * 1.38, RED); }
  for (const s of [-1, 1]) P([3.39, 0.25, 4.9], s * 1.7, 3.9, 0, STONE);                                                // the upper floor, on the beams
  for (const s of [-1, 1]) { P([4.28, 0.18, 1.7], s * 2.15, 3.65, -3.3, ROOF, -0.42); P([4.28, 0.18, 1.7], s * 2.15, 3.65, 3.3, ROOF, 0.42); P([1.7, 0.18, 4.2], s * 4.25, 3.65, 0, ROOF, 0, -s * 0.42); }    // eaves
  for (const [x, z] of [[-2.35, -1.75], [2.35, -1.75], [-2.35, 1.75], [2.35, 1.75]]) for (let k = 0; k < 2; k++) P([0.45, 1.0, 0.45], x, 4.525 + k, z, RED, 0, 0, true);
  for (let c = 0; c < 2; c++) {
    const y = 4.525 + c;
    for (const x of [-1.417, 0, 1.417]) { P([1.41, 1.0, 0.25], x, y, -1.75, WALL); P([1.41, 1.0, 0.25], x, y, 1.75, WALL); }
    for (const z of [-0.763, 0.763]) for (const x of [-2.35, 2.35]) P([0.25, 1.0, 1.52], x, y, z, WALL);
  }
  for (const s of [-1, 1]) { P([4.3, 0.3, 0.36], 0, 6.2, s * 1.75, RED); P([0.36, 0.3, 3.12], s * 2.35, 6.2, 0, RED); }
  for (const s of [-1, 1]) for (const x of [-2.133, 0, 2.133]) P([2.12, 0.2, 3.2], x, 6.61, s * 1.515, ROOF, s * 0.55);    // the roof, two slopes on the beams
  for (const s of [-1, 1]) P([3.28, 0.3, 0.38], s * 1.65, 7.74, 0, GOLD);                                                // the ridge
  houses.push(h);
}
const toHouse = (hs, p) => { const dx = p.x - hs.x, dz = p.z - hs.z, c = Math.cos(hs.yaw), s = Math.sin(hs.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; };     // world to the shrine's own x (across) and z (front)
const fromHouse = (hs, L) => { const c = Math.cos(hs.yaw), s = Math.sin(hs.yaw); return { x: hs.x + L.x * c + L.z * s, z: hs.z - L.x * s + L.z * c }; };
function buildStage() {
  for (const m of batches.values()) { scene.remove(m); m.geometry.dispose(); }
  batches.clear(); pieces.length = 0; pillars.length = 0; houses.length = 0; groups.length = 0;
  world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.integrationParameters.numSolverIterations = 4;
  world.createCollider(RAPIER.ColliderDesc.cuboid(300, 0.5, 300).setTranslation(0, -0.5, 0).setFriction(0.9));
  if (stageBuild()) return;
  for (let i = 0; i < 10; i++) {                                    // ten pillars of stone drums round the floor
    const a = i / 10 * 6.283 + 0.31, x = Math.cos(a) * 17, z = Math.sin(a) * 17, pl = { x, z, r: 0.85, h: 6.4, alive: true };
    for (let k = 0; k < 7; k++) { const g = 0.72 + Math.random() * 0.14; piece([1.3, 0.8, 1.3], V(x, 0.4 + k * 0.8, z), 0, new THREE.Color(g, g * 0.97, g * 0.9), pl, true); }
    piece([1.7, 0.4, 1.7], V(x, 5.8, z), -a, new THREE.Color(0.62, 0.2, 0.16), pl); pillars.push(pl);
  }
  for (let w = 0; w < 4; w++) {                                     // four low walls of brick, to be thrown through
    const a = w / 4 * 6.283 + 0.9, cx = Math.cos(a) * 23, cz = Math.sin(a) * 23, tx = -Math.sin(a), tz = Math.cos(a), grp = {};
    for (let c = 0; c < 4; c++) for (let s = 0; s < 6; s++) { const o = (s - 2.5 + (c % 2) * 0.5) * 1.22, g = 0.5 + Math.random() * 0.12; piece([1.2, 0.5, 0.5], V(cx + tx * o, 0.25 + c * 0.5, cz + tz * o), -a, new THREE.Color(g * 1.35, g * 0.72, g * 0.55), null, false, grp); }
  }
  for (let k = 0; k < 4; k++) house(k * Math.PI / 2, 24.5);        // four shrines at the edge, between the walls: skills knock them down
  for (const m of batches.values()) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  syncPieces(true);
}
function syncPieces(all) {
  const dirty = new Set();
  for (const p of pieces) { if (p.st > 1 || (!all && p.body.isSleeping())) continue; const t = p.body.translation(), r = p.body.rotation(); p.mesh.setMatrixAt(p.index, tmpM.compose(tmpP.set(t.x, t.y, t.z), tmpQ.set(r.x, r.y, r.z, r.w), ONE)); dirty.add(p.mesh); }
  dirty.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
}
// Loose blocks (the courtyard's pillars, shrines and walls; crates, barrels and rails in the towns) are cleared away and come back as the
// houses do (stages.js; Ray, 2026-12-23). A block knocked out of its place shrinks away a moment after it comes to rest; half a
// minute after the first one went they fly back, the lowest first. st: 0 in place, 1 loose, 2 going, 3 gone, 4 flying back
const BACK = { after: 30, calm: 4, low: 0.2, go: 0.2, fly: 0.45 }, bM = new THREE.Matrix4(), bS = V();
function stepPieces(dt) {
  const dirty = new Set(), put = (p, at, q, k) => { p.mesh.setMatrixAt(p.index, bM.compose(at, q, bS.setScalar(Math.max(1e-4, k)))); dirty.add(p.mesh); };
  for (const p of pieces) {
    if (p.st === 0) {
      if (p.body.isSleeping()) continue; const t = p.body.translation(); if ((t.x - p.home.x) ** 2 + (t.y - p.home.y) ** 2 + (t.z - p.home.z) ** 2 < 0.09) continue;
      p.st = 1; p.t = p.low = 0; const G = p.G; if (!G.fixAt) G.fixAt = g.now + BACK.after; G.hitT = g.now;
      if (G.owner && !G.all && G.parts.reduce((n, q) => n + (q.st > 0), 0) > G.parts.length * 0.35) { G.all = true; for (const q of G.parts) if (q.st === 0) { q.st = 1; q.t = q.low = 0; q.body.wakeUp(); } }      // a third of it is loose: the rest comes down with it, not one block after another
    } else if (p.st === 1) {
      p.t += dt; const v = p.body.linvel(), t = p.body.translation(); if (p.t > 0.4 && (p.body.isSleeping() || v.x * v.x + v.y * v.y + v.z * v.z < 5 || t.y < p.r + 0.35)) p.low += dt;
      if (p.low > BACK.low || p.t > 3) { const r = p.body.rotation(); p.st = 2; p.t = 0; p.at = V(t.x, t.y, t.z); p.q = new THREE.Quaternion(r.x, r.y, r.z, r.w); p.body.setEnabled(false); }
    } else if (p.st === 2) { p.t += dt; put(p, p.at, p.q, 1 - p.t / BACK.go); if (p.t >= BACK.go) p.st = 3; }
    else if (p.st === 4) {
      p.t += dt; const u = p.t / BACK.fly; if (u < 0) continue; if (u >= 1) { p.st = 5; put(p, p.home, p.q0, 1); if (Math.random() < 0.25) fx.dust(p.home, 1, 0.8); continue; }
      const e = u * u * (3 - 2 * u), at = p.at.clone().lerp(p.home, e); at.y += Math.sin(u * Math.PI) * 0.8; put(p, at, p.q.clone().slerp(p.q0, e), p.whole ? 1 : Math.min(1, u * 4));
    }
  }
  for (const G of groups) {
    if (!G.fixAt || g.now < G.fixAt - 1.4) continue;
    if (G.back) {                                                      // all of them are home: they become solid again in one step, or the first would fall through the gap the next has not filled
      if (G.parts.some((p) => p.st === 4)) continue;
      for (const p of G.parts) if (p.st === 5 || p.held) { p.st = 0; p.held = false; p.body.setEnabled(true); p.body.setTranslation(p.home, false); p.body.setRotation(p.q0, false); p.body.setLinvel(ZERO3, false); p.body.setAngvel(ZERO3, false); }
      for (const p of G.parts) p.body.sleep();
      G.back = G.all = false; G.fixAt = 0; if (G.owner) { G.owner.alive = true; G.owner.dent = 0; snd.play('thud', { gap: 0.1, p: 1.1, g: 0.7 }); } continue;
    }
    const lit = G.owner && g.now < G.fixAt; if (lit) { if (!G.lit) { G.lit = true; const o = G.owner, m = lotFrame(o.x, o.z, o.yaw || 0, [[0, 0, o.hw || 0.9, o.hd || 0.9, [1, 1, 1, 1]]]); m.visible = true; scene.add(m); g.each(1.6, (time) => { m.material.opacity = (0.35 + 0.35 * Math.sin(time * 9)) * Math.min(1, time * 3); }, () => scene.remove(m)); } continue; }
    if (g.now < G.fixAt || g.now - G.hitT < BACK.calm || (g.cine && g.now < g.cine.until) || G.parts.some((p) => p.st === 1 || p.st === 2)) continue;
    if (bodies().some((f) => G.parts.some((p) => p.st === 3 && Math.hypot(f.pos.x - p.home.x, f.pos.z - p.home.z) < p.r + 0.8))) continue;      // somebody stands where it goes
    G.back = true; G.lit = false; const top = Math.max(...G.parts.map((p) => p.home.y)), c = G.owner || G.parts[0].home;
    for (const p of G.parts) {
      const b = p.body, t = b.translation(), r = b.rotation(); p.whole = p.st === 0; if (p.whole && Math.hypot(t.x - p.home.x, t.y - p.home.y, t.z - p.home.z) < 0.004) { b.setEnabled(false); p.held = true; continue; }      // it stays where it is, and is held there: what it stands on may be flying home, and then a shrine that had lost six blocks came down by itself
      if (p.whole) { p.at = V(t.x, t.y, t.z); p.q = new THREE.Quaternion(r.x, r.y, r.z, r.w); b.setEnabled(false); } else { const o = V(p.home.x - c.x, 0, p.home.z - c.z); if (o.lengthSq() < 0.05) o.set(Math.random() - 0.5, 0, Math.random() - 0.5); o.normalize(); p.at = p.home.clone().addScaledVector(o, 1.2 + Math.random() * 3).setY(0.15); p.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)); }
      p.st = 4; p.t = -(p.home.y / Math.max(1, top)) * Math.min(1.1, top * 0.16) - Math.random() * 0.1;
    }
    if (G.owner) { snd.play('build', { gap: 0.15, p: 0.95 + Math.random() * 0.2, g: 0.8 }); fx.embers(V(c.x, 0.4, c.z), ['#fff6d8', '#ffdf9a', '#ffb648'], 24, 6); fx.dust(V(c.x, 0.3, c.z), 8, 2); }
  }
  dirty.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
}
const ZERO3 = { x: 0, y: 0, z: 0 };

// an error in one effect or in the town ends that and not the game: it is reported and play goes on. Tests step by hand and get it thrown at them
const survive = (e) => { if (window.__manual) throw e; reportError(e); };
// ───────── the game: time, timers, hits ─────────
const g = {
  scene, fx, snd, paused: false, training: false, dummyMode: 0, stats: [newStats(), newStats()], matchT: 0, now: 0, freeze: 0, timeScale: 1, timers: [], phase: 'select', round: 1, wins: [0, 0], cine: null, P: [], diff: Q.get('diff') || 'normal', texts: [],
  after(sec, fn) { this.timers.push({ at: this.now + sec, fn }); },
  each(dur, fn, done) { this.timers.push({ t0: this.now, dur, fn, done }); },
  runTimers(dt) {
    const list = this.timers; this.timers = [];
    for (const t of list) { let last = false; try {
      if (t.at !== undefined) { if (this.now >= t.at) t.fn(); else this.timers.push(t); continue; }
      const time = this.now - t.t0, f = Math.min(1, time / t.dur);
      if (t.fn(time, dt, f) === false) continue;
      if (time >= t.dur) { last = true; t.done && t.done(); } else this.timers.push(t);
    } catch (e) { if (!last) try { t.done && t.done(); } catch (_) { /* it was half made */ } survive(e); } }
  },
  skillDmg(c, s) { const n = Math.max(1, s.n || 1); return Math.min(HP * 0.3, s.dmg * Math.min(4, 1 + 0.45 * (n - 1)) * Math.sqrt(c.hero.tune || 1) * 1.1) * (c.buff ? c.buff.dmg : 1); },   // the 2D number is one hit's damage; more hits add less each, and no skill short of the ultimate takes more than 30%
  heal(c, x) { c.hp = Math.min(c.hpMax, c.hp + x); snd.play('heal'); fx.burst(c.center(), ['#9dffb0', '#ffffff', '#3ad06a'], 20, 4, [0.6, 0.05], 0.7, 3); this.text(c, '+' + Math.round(x), '#8dffa0'); },
  text(who, str, color = '#fff', big = false) { this.texts.push({ p: who.center().add(V((Math.random() - 0.5) * 0.6, 0.9, 0)), str, color, big, t: 0 }); },
  banner(a, b = '', color = '#fff', art = '', ms = 2400) { const el = $('banner'); el.style.setProperty('--d', ms + 'ms'); el.innerHTML = (art ? `<img src="${art}" onerror="this.remove()">` : '') + `<b style="color:${color}">${a}</b><span>${b}</span>`; el.classList.toggle('art', !!art); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); },
  damage(att, def, dmg, quiet) { if (!def.alive) return; def.hp -= dmg; def.hurtAt = this.now; this.stats[att.idx].dmg += dmg; if (!quiet) snd.play('hit', { p: att.hero.pitch, g: 0.6 }); att.en = Math.min(att.enMax, att.en + dmg * 0.3); this.text(def, String(Math.max(1, Math.round(dmg))), '#ffd070'); if (!quiet) fx.hitSpark(def.center(), att.hero.fx, false); if (def.hp <= 0) this.ko(def, att); },
  hit(att, def, dmg, o = {}, at) { this.fx.style = att.hero.style; if (def.sign) def.sign.stow(); if (att.sign) att.sign.stow();
    if (!def.alive || def.invuln > 0 || this.phase !== 'fight') return 'miss';
    at = at || def.center().lerp(att.center(), 0.25);
    if (def.counter && this.now < def.counter.until) {              // a braced counter: the hit meets nothing, the answer comes from behind
      const k = def.counter; def.counter = null; fx.burst(def.center(), def.hero.fx, 30, 7, [1, 0.05], 0.4);
      def.pos.copy(att.pos).addScaledVector(def.dirTo(att.pos), 1.4); def.face(att.pos); def.castId++; def.lock(0.4, 'a4s'); def.invuln = 0.4;
      fx.slash(att.center(), def.yaw, 1.8, 1.2, def.hero.fx[0]); this.text(def, 'COUNTER', '#fff', true); snd.play('perfect', { p: 0.8 });
      this.after(0.06, () => this.hit(def, att, k.total, { kx: 9, ky: 5, stun: 40, heavy: true, down: true, fx: [] })); return 'block';
    }
    // two blows that meet: neither lands. Steel or fists ring, both are thrown back a step, and whoever is quicker goes on
    if (!o.skill && att.atk && def.atk && def.state === 'attack' && !def.atk.hitDone && !o.clash) {
      const a = def.atk, fr = a.t * 60; if (fr > a.d.hitAt - 5 && fr < a.d.hitEnd + 1 && def.onGround && att.onGround && def.dirTo(att.pos).dot(V(Math.sin(def.yaw), 0, Math.cos(def.yaw))) > 0.5) {
        const m = def.center().lerp(att.center(), 0.5).add(V(0, 0.2, 0)), dir = att.dirTo(def.pos); a.hitDone = true; this.clashes = (this.clashes || 0) + 1;
        def.vel.copy(dir).multiplyScalar(5); att.vel.copy(dir).multiplyScalar(-5); this.freeze = 0.13; this.stopFx = true; this.shaken = null; this.punch = this.now; fx.shake = Math.max(fx.shake, 0.3);
        fx.ring(m, 0.2, 4.2, 0.32, 0xffffff, this.camDir(m), 0.1); fx.burst(m, ['#ffffff', '#ffe9a8', '#ffb040'], 34, 11, [0.7, 0.04], 0.35, 1.2); fx.embers(m, ['#fff2c0', '#ffd070', '#ff9030'], 26, 11); fx.flash(m, 0xfff0d0, 40, 0.12, 14); fx.dust(def.pos, 4, 1); fx.dust(att.pos, 4, 1);
        this.text(def, 'CLASH', '#ffffff', true); snd.play('block', { p: 1.35 }); snd.play('perfect', { p: 1.5, g: 0.5 }); return 'clash';
      }
    }
    const toAtt = def.dirTo(att.pos), facing = toAtt.x * Math.sin(def.yaw) + toAtt.z * Math.cos(def.yaw) > 0.1;
    const back = def.backT < 9 && def.onGround && (def.state === 'move') && def.inp && def.inp.move.dot(toAtt) < -0.45;       // walking away from the blow blocks it, as in the 2D game's S
    if (((def.state === 'guard' && facing) || back) && !o.unblockable) {
      if (back) { def.blockT = 0.3; def.face(att.pos); def.vel.set(0, 0, 0); }
      if (back ? def.backT < 0.15 : def.guardT < 0.15) {
        fx.ring(at, 0.2, 3, 0.3, 0xffffff, camera.position.clone().sub(at).normalize(), 0.1); fx.burst(at, ['#ffffff', '#ffffff', '#bfe6ff'], 16, 7, [0.6, 0.05], 0.3);
        this.text(def, 'PERFECT', '#bfe6ff', true); snd.play('perfect'); this.stats[def.idx].perfect++; def.en = Math.min(def.enMax, def.en + 20); this.freeze = 0.1;
        if (att.dist(def) < 3.6 && att.armor <= 0) { att.atk = null; att.castId++; att.state = 'hurt'; att.stunT = 0.8; att.fig.setPose('hurt', 30); }
        return 'perfect';
      }
      def.hp -= dmg * 0.2; def.en -= dmg * 0.5; def.hurtAt = this.now; snd.play('block', { p: 0.9 + Math.random() * 0.2 }); def.vel.addScaledVector(toAtt, -3); def.guardHit = 0.24; if (def.fig.shove) def.fig.shove({ bend: -13, hy: -0.05, aL0: -14, aR0: -14, aL2: 10, aR2: 10, nod: 8, twist: -7 }); fx.burst(at, ['#ffffff', '#dfe8ff', '#8fa8cc'], 8, 5, [0.5, 0.05], 0.25); fx.shake = Math.max(fx.shake, 0.06);
      if (def.en < 0) { def.en = 0; def.state = 'hurt'; def.stunT = 1.0; this.text(def, 'GUARD BREAK', '#ff8080', true); snd.play('break'); }
      if (def.hp <= 0) this.ko(def, att);
      return 'block';
    }
    const scale = Math.max(0.35, 0.93 ** def.comboTaken), dealt = dmg * scale * (att.buff && !o.skill ? att.buff.dmg : 1);
    def.comboTaken++; def.hp -= dealt; att.combo++; att.comboT = 1.6; def.hurtAt = this.now;
    { const S = this.stats[att.idx]; S.dmg += dealt; S.hits++; S.best = Math.max(S.best, att.combo); att.comboDmg = (att.combo > 1 ? att.comboDmg || 0 : 0) + dealt; }
    snd.play(o.heavy ? 'heavy' : att.fig.bladed && !o.skill ? 'cut' : 'hit', { p: att.hero.pitch });
    if (!o.noflash) def.flashT = o.heavy ? 0.07 : 0.045;
    att.en = Math.min(att.enMax, att.en + dealt * 0.45); def.en = Math.min(def.enMax, def.en + dealt * 0.2);
    const land = () => { fx.hitSpark(at, att.hero.fx, !!o.heavy && !o.small, !o.skill); this.wreck(at, o.heavy ? 3 : 1.8, o.heavy ? 42 : 20); }; this.text(def, String(Math.max(1, Math.round(dealt))), o.heavy ? '#ffb040' : '#ffe9a8', !!o.heavy);      // a blow knocks what stands behind them
    this.freeze = Math.max(this.freeze, o.soft ? 0 : o.stop ?? (o.heavy ? 0.09 : 0.045)); this.shaken = def; def.react = o.react || null; this.stopFx = o.stop !== undefined;
    const armored = def.armor > 0 || (def.buff && def.buff.armor);
    if (!armored) {
      const dir = flat(def.pos).sub(flat(att.pos)); if (dir.lengthSq() < 0.01) dir.set(Math.sin(att.yaw), 0, Math.cos(att.yaw)); dir.normalize();
      def.atk = null; def.castId++; def.counter = null; def.lockT = 0; def.fig.root.visible = true;
      const kx = (o.kx ?? 3), ky = (o.ky ?? 0);
      if (o.launch || o.down || ky > 6 || !def.onGround) { const fall = Math.max(0.3, 1 - 0.1 * def.comboTaken); def.state = 'air'; def.vel.copy(dir).multiplyScalar(kx).setY(Math.max(ky, 4.5) * (o.launch ? 1 : fall)); def.onGround = false; def.pos.y = Math.max(def.pos.y, 0.06); def.stunT = 0;
        unwind(def); const kind = o.last && o.down ? (o.react === 'hurtUp' ? 'flip' : o.react === 'hurtDown' ? 'slam' : o.spin || o.react === 'hurtL' || o.react === 'hurtR' ? 'spin' : 'blow') : null;
        if (kind === 'slam') { def.vel.set(0, 0, 0); def.fall = { kind, t: 0, T: 2 * (FALLS.slam.pin + FALLS.slam.vy / GRAV), dir: dir.clone(), bounced: false, landed: true }; fx.crack(def.pos, 1.8, 9); fx.shake = Math.max(fx.shake, 0.2); }
        else if (kind) { const F = FALLS[kind], up = F.vy * Math.max(0.55, fall); def.vel.copy(dir).multiplyScalar(F.vx).setY(up); def.fall = { kind, t: 0, T: Math.max(0.2, 2 * up / GRAV), side: Math.random() < 0.5 ? 1 : -1, landed: false, hold: 0.06, held: blend(def.fig.stance, POSES[kind === 'flip' ? 'hurtUp' : kind === 'spin' ? (o.react === 'hurtR' ? 'hurtR' : 'hurtL') : 'hurt2'], 1.35) }; }      // the blow is seen on the body first: until 2026-12-24 whoever a finisher struck was in the air in the very frame it landed
        else if (o.trip) def.fall = { kind: 'trip', t: 0, T: Math.max(0.25, 2 * def.vel.y / GRAV), landed: false };      // the legs taken from under them
      }
      else { def.state = 'hurt'; unwind(def); def.stunT = Math.max(0.2, (o.stun || 20) / 60); def.vel.copy(dir).multiplyScalar(kx); }
      def.reactPose = o.stagger && o.react && def.state === 'hurt' ? blend(def.fig.stance, POSES[o.react], 1.4) : null;      // the third blow staggers: the same reaction, a third further
      const e = o.fx || [];
      if (def.statusLock <= 0) {
        if (e.includes('freeze')) { def.frozenT = 1.3; def.stunT = Math.max(def.stunT, 1.3); def.state = 'hurt'; def.vel.set(0, 0, 0); def.statusLock = 4; }
        else if (e.includes('stun')) { def.stunT = Math.max(def.stunT, 1.1); if (def.onGround) { def.state = 'hurt'; def.vel.set(0, 0, 0); } def.statusLock = 4; }
      }
      if (e.includes('burn')) def.burn = { n: 4, next: this.now + 0.5, by: att };
      if (e.includes('slow')) def.slowT = 3;
    }
    if (def.hp <= 0) this.ko(def, att);
    if (!armored && this.freeze > 0.02 && def.posture) { def.posture(0.034); def.heldAt = this.now; }
    if (!armored && def.fig.shove) { const p = o.heavy ? 1.5 : 1, dir = flat(def.pos).sub(flat(att.pos)).normalize(), z = dir.x * Math.sin(def.yaw) + dir.z * Math.cos(def.yaw), x = dir.x * Math.cos(def.yaw) - dir.z * Math.sin(def.yaw), gut = o.react === 'hurt2' ? -1 : 1; def.fig.shove({ bend: z * 13 * p * gut, nod: z * 12 * p * gut, lean: -x * 10 * p, twist: (def.hurtK ? -1 : 1) * 7 * p, aL0: 8 * p, aL1: 12 * p, aR1: 12 * p }); }      // past the reaction itself, the way the blow went: the hit-stop holds them there
    if (o.meet) at = this.meet(att, def, o.meet) || at; land();
    return 'hit';
  },
  blast(at, r, power, quiet) {                                     // wake and throw the stage's pieces; a pillar that loses pieces stops being a wall
    if (stage) stage.blast(at, r, power, this.tag);
    for (const p of pieces) {
      if (p.st > 1 || p.held) continue; const t = p.body.translation(), d = V(t.x - at.x, t.y - at.y, t.z - at.z), L = d.length();
      if (L > r + 0.8) continue;
      const k = power * (1 - L / (r + 0.8)) * p.body.mass() / Math.max(L, 0.6) * 0.5;
      d.normalize(); d.y += 0.5; p.body.wakeUp(); p.body.applyImpulse({ x: d.x * k, y: d.y * k, z: d.z * k }, true);
      p.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * k * 0.3, y: (Math.random() - 0.5) * k * 0.3, z: (Math.random() - 0.5) * k * 0.3 }, true);
      if (p.owner && p.owner.alive) { p.owner.alive = false; p.G.fixAt = this.now + BACK.after; p.G.hitT = this.now; snd.play('crumble', { gap: 0.3, p: 0.8 + Math.random() * 0.4 }); fx.dust(V(p.owner.x, 1.5, p.owner.z), 14, 2.4); fx.shake = Math.max(fx.shake, 0.25); }
    }
    if (!quiet) fx.explosion(at, r / 6);
  },
  stageHit(p, r, soft) {
    for (const pl of pillars) if (pl.alive && p.y < pl.h && Math.hypot(p.x - pl.x, p.z - pl.z) < r + pl.r) { this.blast(V(pl.x, Math.max(0.8, p.y), pl.z).lerp(p, 0.5), 2.6, 26, true); return !soft; }
    for (const hs of houses) if (hs.alive && p.y < hs.h + r) { const L = toHouse(hs, p); if (Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) { this.blast(p, 3.6 + r, 44, true); fx.dust(p.clone().setY(Math.max(0.3, p.y - 1)), 8, 2.4); return !soft; } }
    return false;
  },
  // knock down what stands near p: the heavy skills call this along their whole path, so a wave or a beam cuts through a shrine
  wreck(p, r, power) { for (const pl of pillars) if (pl.alive && Math.hypot(p.x - pl.x, p.z - pl.z) < r + pl.r) { this.blast(p, r, power, true); return true; } for (const hs of houses) { const L = toHouse(hs, p); if (p.y < hs.h + r && Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) { this.blast(p, r, power, true); return true; } } return false; },
  // is there room for a body at p, or does a pillar or a house stand there? 0.46 m is what Fighter.update keeps clear
  room(p, r = 0.46) { for (const pl of pillars) if (pl.alive && p.y < pl.h && Math.hypot(p.x - pl.x, p.z - pl.z) < pl.r + r) return false; for (const hs of houses) if (hs.alive && p.y < hs.h) { const L = toHouse(hs, p); if (Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) return false; } return true; },
  // the nearest open ground round p, for somebody on a roof or inside a house
  wayOut(p) { const q = V(); for (let r = 0.5; r < 14; r += 0.5) for (let k = 0; k < 20; k++) { q.set(p.x + Math.cos(k * Math.PI / 10) * r, 0, p.z + Math.sin(k * Math.PI / 10) * r); if (Math.hypot(q.x, q.z) < ARENA - 0.6 && this.room(q, 0.5)) return q; } return null; },
  // the sky for an ultimate: day turns to dusk in the hero's colour, and back
  dim: 0, dimTo: 0, dimCol: new THREE.Color(0x101020),
  sky(k, color) { this.dimTo = k; if (color) this.dimCol.set(color).multiplyScalar(0.16).add(new THREE.Color(0x06060c)); },
  skyStep(dt) { if (Math.abs(this.dim - this.dimTo) < 0.002) return; this.dim += (this.dimTo - this.dim) * Math.min(1, dt * 5); scene.background.lerpColors(SKY0, this.dimCol, this.dim); scene.fog.color.lerpColors(FOG0, this.dimCol, this.dim); hemi.intensity = 1.0 - 0.7 * this.dim; sun.intensity = 2.4 - 1.8 * this.dim; },
  negative(ms = 70) { const c = renderer.domElement; c.style.filter = 'invert(1) contrast(1.4)'; setTimeout(() => { c.style.filter = ''; }, ms); },      // the 2D game's negative impact frame
  bars(on) { document.body.classList.toggle('cine', on); },
  impact(color = '#ffffff', ms = 90) { const el = $('flash'); el.style.transition = 'none'; el.style.background = color; el.style.opacity = 0.9; requestAnimationFrame(() => { el.style.transition = `opacity ${ms * 3}ms ease-out`; el.style.opacity = 0; }); },
  // the look of one swing, by weapon and style: an arc for anything swung, a shot line for a gun, a burst for bare hands
  swing(f, a) {
    const col = f.hero.meleeCol || f.hero.fx, fwd = V(Math.sin(f.yaw), 0, Math.cos(f.yaw)), tilt = (a.tilt ?? [0.9, -0.9, 0.12, 1.45][a.i % 4]) * (a.kind === 'launcher' ? 1.6 : 1), style = f.hero.melee;
    snd.play(style === 'gun' && a.ex.far ? 'gun' : f.fig.bladed ? 'blade' : 'swing', { p: f.hero.pitch * (0.9 + (a.i || 0) * 0.07) });
    if (a.kind === 'combo' && (style === 'gun' || style === 'throw' || style === 'caster' || a.ex.proj) && a.ex.far) {      // shot, thrown or cast: it leaves the hand (a.ex.proj: a blow that carries its own missile, the bow's arrow)
      const from = f.fig.hand(!(a.ex.left || a.s === POSES.g2s)), W = a.mark, to = W ? V(W.x, Math.max(W.y0 + 0.1, Math.min(W.y1 - 0.1, f.pos.y + 1.15)), W.z) : f.foe.center(), way = W ? Math.min(a.reach, from.distanceTo(to)) : a.reach;
      fx.burst(from, col, 10, 5, [0.7, 0.05], 0.18, 0.3, 0.3);
      if (style === 'gun' && !a.ex.proj) {                               // round 31: the flash lit the gunman and the target white (power 60, 12 m). A small one at the muzzle, and the fanned shots are three tracers
        const end = (dy) => from.clone().add(to.clone().setY(to.y + dy).sub(from).setLength(Math.min(a.reach + 1, from.distanceTo(to) + 0.5)));
        fx.line(from, end(0), col[0], 0.07, 0.12); fx.flash(from, col[0], 9, 0.07, 3);
        if (a.ex.fan) for (const [k, dy] of [[1, 0.35], [2, -0.3]]) this.after(0.05 * k, () => { const h = f.fig.hand(true); fx.line(h, end(dy), col[0], 0.06, 0.1); fx.flash(h, col[0], 7, 0.06, 3); fx.burst(h, col, 5, 4, [0.5, 0.05], 0.14, 0.3, 0.3); });
      }
      else { const m = blowThing(f.hero, a.ex.proj || (f.hero.meleeShape && f.hero.meleeShape !== 'none' ? f.hero.meleeShape : 'orb'), blowCol(f.hero)), dir = to.clone().sub(from).normalize(); m.scale.setScalar(a.ex.proj ? 1.4 : 0.6); if (a.ex.proj) fx.line(from, to, col[0], 0.05, 0.2); scene.add(m); this.each(0.14, (t, dt, k) => { m.position.copy(from).addScaledVector(dir, k * way); m.lookAt(m.position.clone().add(dir)); if (m.userData.tick) m.userData.tick(t); fx.trail(m.position, col, 0.5, 0.2); }, () => scene.remove(m)); }
      return;
    }
    const at = f.center().add(V(fwd.x * 0.5, 0.1, fwd.z * 0.5));
    const real = a.kind === 'combo' && f.fig.b && f.onGround && f.fig.bladed;            // a blow of the combo leaves the stroke of its own weapon or limb (trail.js); the ready-made arc is for the launcher, the sweep and blows in the air
    if (real) { /* drawn by the trail */ }
    else if (f.fig.bladed || a.kind !== 'combo') fx.slash(at, f.yaw, a.reach * 0.95, tilt, col[0]);
    else if (!f.onGround || !f.fig.b) fx.slash(at.addScaledVector(fwd, 0.3), f.yaw, Math.min(1.5, a.reach * 0.7), tilt, col[0], 0.14, 1.7);      // a fist or a foot on the ground: its own streak (trail.js) and nothing laid over the arm
    if (a.ex.spin) fx.ring(f.pos.clone().setY(f.pos.y + 1), 0.4, a.reach + 0.6, 0.25, col[0], UP, 0.07);
    if (a.kind === 'combo' && a.i === 3) {                                // the fourth hit: once the blow has been seen, a ring along the floor and dust
      if (!real && !f.onGround) fx.slash(f.center().add(V(fwd.x * 0.5, 0.1, fwd.z * 0.5)), f.yaw, a.reach * 0.7, tilt, col[1], 0.12, 1.5);
      if (f.onGround) this.after(0.03, () => { fx.ring(f.pos.clone().setY(f.pos.y + 0.12), 0.3, a.reach + 1.4, 0.3, col[0], UP, 0.07); fx.dust(f.pos, 6, 1.4); });
    }
    for (let k = 0; k < 4; k++) fx.trail(at.clone().add(V((Math.random() - 0.5) * a.reach, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * a.reach)), col, 0.5, 0.25);
  },
  // where a blow touches them: along the part that strikes, the place nearest the upright middle of the body, brought out to
  // its skin. The star of a hit used to stand a quarter of the way between the two of them, a metre from the blade that landed
  contact(f, a) {
    const A = a.aim || (a.kind === 'combo' && f.onGround && !(a.ex.far > 1) && f.strike && f.strike[a.i]), d = f.foe; if (!A || !d.fig.b || !d.fig.b.head) return undefined;
    if (f.fig.vel) for (const k in f.fig.vel) f.fig.vel[k] *= 0.2; f.fig.update(0.001);      // the bones where the blow has put them, now: they were still those of the frame before
    const n = this.touching(f, d, A); if (!n) return undefined; a.near = n.m; return this.skinAt(n, d, A);
  },
  // the place along whatever strikes that is nearest to the body it strikes, and the place on that body's middle line
  touching(f, d, A) {
    const L = touchLine(f.fig, A); if (!L) return null; const B = spineOf(d), o = { m: 9, p: null, q: null };
    for (let i = 0; i <= 10; i++) { const x = (L[0] || L[1]).clone().lerp(L[1], i / 10), n = nearSpine(B, x); if (n[1] < o.m) { o.m = n[1]; o.p = x; o.q = n[0]; } }
    return o;
  },
  skinAt(n, d, A) { const out = n.p.clone().sub(n.q), skin = A.weapon ? 0.05 : d.fig.wide ? 0.24 : SKIN; return out.lengthSq() > 1e-6 ? n.q.clone().addScaledVector(out.normalize(), Math.max(0.12, Math.min(skin, n.m))) : n.q.clone(); },
  // The hit-stop holds the one who is struck already thrown into the reaction, so the head was a foot away from the fist that hit it.
  // Whoever strikes goes that last bit with them, and the star stands where the two touch
  meet(f, d, a) {
    const A = a.aim, n = A && d.fig.b && d.fig.b.head && this.touching(f, d, A); if (!n) return undefined;
    const skin = A.weapon ? 0.05 : d.fig.wide ? 0.24 : SKIN, go = V(n.q.x - n.p.x, 0, n.q.z - n.p.z), far = go.length();
    if (n.m > skin && far > 0.02) { go.multiplyScalar(Math.min(0.5, n.m - skin, far) / far); const was = f.dist(d); f.pos.add(go); if (f.dist(d) < 0.62 && f.dist(d) < was) f.pos.sub(go); else { n.p.add(go); n.m = n.p.distanceTo(n.q); } }
    return this.skinAt(n, d, A);
  },
  // where the striking hand or foot of a blow is now
  strikeAt(f, a) { const r = f.strike && f.strike[a.i], L = r && strikeLine(f.fig, r); return L ? L[1].clone() : null; },
  // the last hit of the combo is the hero's own: their thing goes through the target (Nami's shark, Fenn's wolf, Corvin's crow)
  finisher(f, t) {
    this.punch = this.now; fx.rays(t.center().lerp(f.center(), 0.3).add(V(0, 0.1, 0)), 3.6, 0.2); if (!window.__manual && this.phase === 'fight') this.slowT = 0.2;
    // a timer waits out the hit-stop: until 2026-12-24 the shark, the clock or the ring stood in front of the blow while it landed
    this.after(0.05, () => {
      if (!f.fig.root.parent || !t.fig.root.parent) return;
      const shape = f.hero.meleeShape, col = f.hero.meleeCol || f.hero.fx, dir = f.dirTo(t.pos); fx.ring(t.center(), 0.3, 2.4, 0.3, col[0], dir, 0.07); if (!shape || shape === 'none') return;
      const right = V(dir.z, 0, -dir.x), sd = right.dot(camera.position.clone().sub(f.pos)) > 0 ? -1 : 1, copy = COPYCATS.has(f.hero.id);
      // it comes in from the side away from the camera and goes with the body it threw, behind it: never between them and the eye
      const m = copy ? this.clone(f.hero, f.blows[3] ? f.blows[3][1] : 'a4s', col) : blowThing(f.hero, shape, blowCol(f.hero)), from = f.center().addScaledVector(dir, 0.5).addScaledVector(right, sd * 1.3), low = shape === 'palm' ? -0.35 : 0, to = () => t.center().setY(t.pos.y + 0.78 + low).addScaledVector(dir, copy ? -0.9 : 0.5).addScaledVector(right, sd * (copy ? 0.35 : 0.9)), way = dir.clone();
      // a disc, a card, a mirror, a mask: turned to the camera, or it is a plank seen from the side
      const flat = ['taiji', 'disc', 'mirror', 'card', 'paper', 'clock', 'kite', 'moon', 'sun', 'star', 'palm', 'shuriken', 'gear'].includes(m.userData.shape || shape), face = () => m.lookAt(m.position.clone().add(camera.position.clone().sub(m.position).normalize().multiplyScalar(1.3).add(way)));
      if (copy) { from.y = f.pos.y; m.rotation.y = Math.atan2(dir.x, dir.z); } else m.scale.setScalar(CLOUDY.has(shape) ? 0.9 : 1.35); if (!copy) from.y = f.pos.y + 0.9 + low;
      m.position.copy(from); if (flat) face(); else if (!copy) m.lookAt(from.clone().add(way)); scene.add(m);
      this.each(0.26, (time, dt, k) => { const q = to(); if (copy) q.y = t.pos.y * 0.7; m.position.copy(from).lerp(q, 1 - (1 - k) ** 2); if (!copy) m.position.y += Math.sin(k * Math.PI) * 0.2; if (flat) face(); else if (!copy) m.lookAt(m.position.clone().add(way)); if (m.userData.tick) m.userData.tick(time * 2); fx.trail(m.position.clone().setY(m.position.y + (copy ? 1 : 0)), col, 0.8, 0.26); }, () => { scene.remove(m); fx.burst(m.position.clone().setY(m.position.y + (copy ? 1 : 0)), col, 12, 6, [0.7, 0.05], 0.3); });
    });
  },
  // a copy of a hero in a pose, tinted in a colour: Rook's and Rue's clones, Vesper's afterimages. Its own materials, so it can fade
  // Copies are kept and handed out again once they have left the scene: twelve built at once held a frame for a quarter of a second
  clone(hero, pose = 'dash', col) {
    let L = COPIES.get(hero); if (!L) COPIES.set(hero, L = []); let f = L.find((q) => !q.root.parent); if (!f) { f = this.copy(hero); if (L.length < 14) L.push(f); }
    const tint = new THREE.Color(col ? col[0] : hero.color), r = f.root; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); r.scale.set(...(f.build || [1, 1, 1])); r.visible = true;
    f.plant = POSES[pose] && !(POSES[pose].hy > 0.14) && pose !== 'dash' ? 'stand' : 'free'; f.snap(pose); if (f.setExpr) f.setExpr('angry');
    for (const mt of f.own) { mt.opacity = 1; if (mt.emissive) { mt.emissive.copy(tint); mt.emissiveIntensity = hero.style === 'mimic' ? 0.05 : 0.3; } } return r;
  },
  copy(hero) {
    const f = makeFigure(hero); f.own = [];
    f.root.traverse((o) => { if (!o.isMesh || !o.material) return; const was = o.material; o.material = was.clone(); if (Object.hasOwn(was, 'onBeforeCompile')) { o.material.onBeforeCompile = was.onBeforeCompile; o.material.customProgramCacheKey = was.customProgramCacheKey; } o.material.transparent = true; if (o.material.emissive) o.material.emissive = o.material.emissive.clone(); f.own.push(o.material); o.castShadow = false; });      // solid, with its outline: a see-through copy read as a ghost
    f.root.userData.shape = 'clone'; f.root.userData.fig = f; return f;
  },
  camDir(p) { return camera.position.clone().sub(p).normalize(); }, camPos() { return camera.position.clone(); },
  ko(def, att, word = 'K.O.') {
    if (!def.alive) return;
    if (this.training) { def.hp = Math.max(def.hp, 1); return; }
    snd.play('ko'); snd.duck(2.6, 0.3);
    def.alive = false; def.hp = 0; def.state = 'dead'; def.atk = null; def.castId++;
    def.vel.copy(att.dirTo(def.pos)).multiplyScalar(8).setY(9); def.onGround = false;
    this.phase = 'ko'; this.timeScale = 0.25; this.impact('#ffffff', 80); this.banner(word, att.hero.name + ' takes the round', att.hero.color, '', 3000); this.wins[att.idx]++;
    fx.ring(def.center(), 0.5, 14, 0.9, att.hero.fx[0], UP, 0.1); fx.burst(def.center(), att.hero.fx, 60, 12, [1.4, 0.1], 0.9, 2);
    this.koAt = performance.now(); att.winT = 0;
  },
};

// ───────── how fast a fighter goes (Ray, 2026-12-22: "make sprint and dash longer and faster") ─────────
// Before: one run of 6.4 m/s, no sprint, and a dash of 3.2 m (19 m/s for 0.17 s). `roam` is the open world with no duel on.
//   run, top: metres a second, plain and at a full sprint (L held after a dash, or W pressed twice); ramp: seconds to the top
//   dash, dashT: the dash's speed and length in seconds; chase: a dash aimed at the foe goes on as far as this to reach them
const PACE = { duel: { run: 7.2, top: 13, ramp: 0.35, dash: 32, dashT: 0.21, chase: 12, jump: [11.5, 10.5] }, roam: { run: 8, top: 20, ramp: 0.7, dash: 42, dashT: 0.26, chase: 0, jump: [14, 13] } };
const paceOf = (f) => (ow && ow.on && !ow.duel && f === g.P[0] ? PACE.roam : PACE.duel);

// plain blows on what stands there: walls, trees, crates, chests, pillars (knock.js)
const knock = g.knock = new Knock({ scene, g, fx, snd, pieces, stage: () => stage, mat: stoneMat, after: BACK.after, touchLine: (fig, r) => touchLine(fig, r), survive });

// ───────── a fighter ─────────
const SIGNED = !location.search.includes('nosign'), ACTS = new Set(['attack', 'cast', 'hurt', 'air', 'down', 'dead', 'getup', 'dash', 'charge']);      // `?nosign`: without what each hero carries at rest (sign.js)
class Fighter {
  constructor(hero, idx) {
    Object.assign(this, { hero, idx, pos: V(idx ? 6 : -6, 0, 0), vel: V(), yaw: idx ? -Math.PI / 2 : Math.PI / 2, hpMax: HP, hp: HP, enMax: 300, en: 100, state: 'move', t: 0, onGround: true, jumps: 0,
      atk: null, cds: {}, inp: null, backT: 9, blockT: 0, stunT: 0, invuln: 0, armor: 0, lockT: 0, castId: 0, counter: null, buff: null, slowT: 0, burn: null, frozenT: 0, statusLock: 0, guardT: 0, dashCd: 0, sprint: 0, dashT: 0.21, dashVy: 0, comboTaken: 0, combo: 0, comboT: 0, alive: true, atkSeq: 0, phase: 0, foe: null });
    this.fig = makeFigure(hero); scene.add(this.fig.root); this.sign = SIGNED && this.fig.b ? new Sign(hero, this.fig, fx) : null; this.blows = comboFor(hero, this.fig.bladed); this.fig.plant = 'stand'; if (!STRIKES.has(hero.id)) STRIKES.set(hero.id, this.blows.map((b, i) => { const P = typeof b[1] === 'string' ? POSES[b[1]] : b[1], nm = (this.blows.names || [])[i], part = PART[nm] || 'hand_r', flex = Math.abs(P.yaw || 0) < 60 && Math.abs(P.pitch || 0) < 50, own = (p) => { if (!p) return null; const q = this.fig.root.worldToLocal(p.clone()), k = this.fig.root.scale.x; return [q.x * k, q.y * k, q.z * k]; };
      const at = (k) => { this.fig.snap(flex ? level(P, part, k) : P); const r = strikeReach(this.fig, PART[nm]); return r && Object.assign(r, { L: (touchLine(this.fig, r) || []).map(own) }); }, r = at(0); if (r && r.L.length) { const lo = at(-1), hi = at(1); r.aim = { part, flex, weapon: r.weapon, bone: r.bone, wi: r.wi, P: [lo.L, r.L, hi.L] }; } return r; })); this.strike = STRIKES.get(hero.id); this.fig.snap(this.fig.stance);      // the four blows of J J J J, this hero's own (figure.js COMBO_OF)
    // what the hands do in a guard, in the air and on the floor depends on what they hold: a shaft or a blade stands across in front, a fist covers
    const lay = this.fig.lay && this.fig.lay._r; this.steel = !!(this.fig.bladed && lay && !lay.worn && hero.weapon !== 'bow'); this.light = hero.look && hero.look.build !== 'heavy' && ['kick', 'claw', 'fist', 'gun', 'twin', 'iai', 'sword', 'throw', 'sweep'].includes(hero.melee);
    this.guardPose = hero.offhand === 'shield' || hero.weapon === 'shield' || hero.stance === 'guard' ? POSES.guardS : this.steel ? POSES.guardW : POSES.guard;
    this.ice = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45, roughness: 0.1, emissive: 0x4080a0, emissiveIntensity: 0.4 }));
    this.ice.visible = false; scene.add(this.ice);
  }
  center() { return this.pos.clone().setY(this.pos.y + 1.05); }
  dist(o) { return this.pos.distanceTo(o.pos); }
  dirTo(p) { const d = V(p.x - this.pos.x, 0, p.z - this.pos.z); return d.lengthSq() < 1e-4 ? V(Math.sin(this.yaw), 0, Math.cos(this.yaw)) : d.normalize(); }
  face(p) { const d = this.dirTo(p); this.yaw = Math.atan2(d.x, d.z); }
  lock(sec, pose) { this.state = 'cast'; this.lockT = sec; this.lockMax = sec; this.ultLock = pose === 'm_ult'; this.atk = null; if (MOVES[pose]) this.anim = { keys: this.ultLock ? ultMoves(this.hero) : MOVES[pose], t: 0, i: -1 }; else { this.anim = null; this.fig.setPose(pose, 24); } }      // castId is raised by whoever starts the cast (castSkill), so timers made before or after the lock agree
  pose(p, rate = 30) { this.anim = { keys: [], t: 0, i: -1 }; this.fig.setPose(p, rate); }               // a skill takes the body over mid-move
  casting(id) { return this.state === 'cast' && (id === undefined || id === this.castId); }
  guarding() { return this.state === 'guard'; }
  // thrown by a finisher: the body's pose in the air. Once it has touched the floor (a bounce) it keeps the way it lies
  // (on that first touch update() takes the whole turns out of the body's angles, or it would turn back on the floor)
  fallPose() {
    const F = this.fall, k = Math.max(0, Math.min(1, (F.t - (F.hold || 0)) / F.T));
    if (F.kind === 'slam') return F.bounced ? POSES.airBack : POSES.crush;
    if (F.landed) return F.kind === 'spin' ? POSES.airFront : POSES.airBack;      // a bounce: flat on the back; out of a spin, on the face
    if (F.kind === 'trip') { const e = Math.min(1, k * 1.7), s = e * (2 - e); return { lie: 1, pitch: -90 * s, bend: 26 * (1 - s), nod: 14, aL: [40 + 50 * s, 60, 30], aR: [20 + 50 * s, 66, 24], lL: [64 - 16 * s, 24, 10], lR: [48, 40 - 20 * s, 14] }; }
    if (F.kind === 'flip') { const p = -444 * k, e = Math.max(0, Math.min(1, (k - 0.75) / 0.25)), s = e * e * (3 - 2 * e); return Object.assign({}, POSES.tuck, { pitch: p, hy: 0.95 * (1 - Math.cos(p * Math.PI / 180)) * (1 - s) + 0.12 * s }); }      // the body turns about its feet: lift it by what a turn about the hips would, or the head swings through the floor
    if (F.kind === 'spin') return Object.assign({}, POSES.twirl, { yaw: F.side * 720 * k ** 0.68 });      // upright, arms flung wide, two turns; three quarters of the way round at the half-way point so a still shows the arms
    const e = Math.sin(Math.min(1, k * 1.5) * Math.PI / 2); return blend(POSES.airB, POSES.airL, e);      // folded round the blow, then laid out limp behind it
  }
  launch(v) { this.vel.copy(v); this.onGround = false; this.state = this.alive ? 'air' : 'dead'; }
  free() { return this.state === 'move' || this.state === 'jump' || this.state === 'guard' || this.state === 'charge'; }
  trySkill(slot) {
    if (!this.onGround && slot === 'u') slot = 'au'; else if (!this.onGround && slot === 'i') slot = 'ai';      // U and I are different moves in the air
    const s = this.hero.skills[slot]; if (!s || (this.cds[slot] || 0) > 0) return false;
    const cost = slot === 'ult' ? ULT_COST : 0;                        // only the ultimate spends the bar
    if (this.en < cost) { if (this.idx === 0 && !g.botP1) { $('slots').classList.add('low'); setTimeout(() => $('slots').classList.remove('low'), 200); snd.play('deny'); } return false; }
    this.en -= cost; this.cds[slot] = cdOf(slot, s); g.stats[this.idx].skills++;
    if (s.kind === 'blink' && ow && ow.on && this.foe === ow.dummy) ow.doorstep();
    return castSkill(g, this, slot);
  }
  // which of the four blows a press of J begins. In a fight the first, unless it came while the last blow was still under way: the 2D game's rule. At a wall nobody is in a hurry, and with that rule
  // calm presses were four first blows, which leave it standing: there the next press goes on where the last blow left off, for most of a second, unless they have walked on or turned to something else
  goesOn() {
    const f = this.foe; if (!this.onGround || !(this.thingI >= 0) || g.now - this.thingT > 0.8 || (f.alive && this.dist(f) < 9)) return 0; const turn = this.yaw - this.thingYaw;
    return Math.cos(turn) > 0.82 && Math.hypot(this.pos.x - this.thingAt.x, this.pos.z - this.thingAt.z) < 1.6 ? (this.thingI + 1) % this.hero.combo.length : 0;
  }
  startAttack(kind, i = 0, from = null) {
    const air = !this.onGround, list = kind === 'launcher' ? [DATA.launcher] : kind === 'sweep' ? [DATA.sweep] : kind === 'dive' ? [DIVE] : air ? DATA.air : this.hero.combo, d = list[Math.min(i, list.length - 1)], f = this.foe;
    const bl = this.fig.bladed, names = kind === 'launcher' ? [this.steel ? 'rc' : 'up'] : kind === 'sweep' ? [this.steel ? 'lc' : 'sw'] : kind === 'dive' ? ['dv'] : bl ? ['s1', 's2', 's3', 'a4'] : ['a1', 'a2', 'a3', 'a4'], nm = names[Math.min(i, names.length - 1)];
    const st = kind === 'combo' && !air ? this.blows[Math.min(i, 3)] : null, ex = (st && st[3]) || {};      // each hero's own four blows
    const reach = (d.box[0] + d.box[2]) / PX + 0.6 + (ex.far || 0);
    const sr = st && !ex.far && this.strike ? this.strike[Math.min(i, 3)] : null, big = this.fig.root.scale.x > 1.2 ? 1.08 : 0.92;      // where the lunge stops: the striking part on the body, never nearer than two bodies can stand, never past the blow's reach
    const girth = f && f.fig && f.fig.wide ? 0.13 : 0, stop = sr && !OLDSTOP ? Math.max(big + girth * 0.5, Math.min(reach * 0.93, sr.weapon ? sr.far - 0.05 + girth * 0.4 : sr.far + 0.25 + girth)) : reach * 0.72;      // a heavy body is met sooner
    this.fig.unspin();
    // nobody to strike within 9 m: the blow is for what stands before them, if anything does. It turns to it, steps up to it and aims at its height
    // Where it looks: the way the player pushes; else, in a combo, the spot the last blow struck (each blow turns the body its own way); else straight ahead
    const lone = !f.alive || this.dist(f) >= 9, arm = ex.far ? reach : sr ? sr.far : this.steel ? 1.6 : 0.95, push = kind !== 'sweep' && this.inp && this.inp.move.lengthSq() > 0.02 ? this.inp.move.clone().setY(0).normalize() : null;
    const way = push || (i > 0 && this.thing && g.now - this.thingT < 1.5 && Math.hypot(this.thing.x - this.pos.x, this.thing.z - this.pos.z) > 0.5 ? this.dirTo(this.thing) : null);
    let mark = lone && kind !== 'dive' && g.phase === 'fight' ? knock.standing(this, arm + (ex.far ? 0 : air ? 1.1 : 1.9), push ? 0.6 : 0.95, way) : null;
    if (lone && !mark && kind === 'sweep' && g.phase === 'fight') mark = knock.standing(this, arm + 0.6, 3.2);      // S turns them towards the camera as they sweep: whatever is nearest, all round
    // roaming with nobody near, `foe` is a stand-in that nobody sees (openworld.js): its body is not kept where it stands, and a blow aimed at it carried the hero up to four metres to the side or backwards. A blow at nobody is struck on the spot
    const nobody = !mark && !!(ow && ow.on) && f === ow.dummy;
    if (mark) { if (mark.c) stage.look(mark.c.b, this); if (air || kind !== 'combo') this.face(mark); }
    else if (!nobody && this.dist(f) < 9) { const d = this.dirTo(f.pos); if (!(kind === 'combo' && i > 0 && d.x * Math.sin(this.yaw) + d.z * Math.cos(this.yaw) > 0.78)) this.face(f.pos); }      // the later blows of a combo turn from the one before: they are aimed (aimBlow)
    const gap = this.dist(f) - reach * 0.8, sn = st ? st[1] : nm + 's', loft = air && kind === 'combo' ? (p) => aloft(p, i) : (p) => p, w = loft(POSES[st ? st[0] : nm + 'w']), S = loft(POSES[sn]), turns = Math.abs(S.yaw || 0) > 200 || Math.abs(S.pitch || 0) > 100;
    // round 26: the slide toward the target follows it through the wind-up (lunge, lungeLeft), and the body
    // comes from the last blow's follow-through (from) and carries on into this one's (ft)
    this.atk = { d, i, n: list.length, kind, t: 0, hitDone: false, swung: false, queued: false, w, s: S, ft: loft(follow(w, S, st && this.onGround ? 0.42 : 0.25, sn)), from, spin: turns, tilt: st ? st[2] : null, ex, reach, stop, aim: sr && !OLDSTOP && this.onGround ? sr.aim : null, k: 0, go: 0, least: big * 0.84 + girth * 0.6, s0: null, ft0: null,
      lunge: this.onGround && !nobody && gap < (this.sprint > 0.5 ? 5 : 3.4), lungeLeft: this.sprint > 0.5 ? 5.4 : 3.8, backLeft: OLDSTOP ? 0 : sr && sr.weapon ? 1.3 : 0.5, lone, mark, nobody, touch: arm + (ex.far ? 0 : 0.5), struck: false };
    if (mark) Object.assign(this.atk, { lunge: this.onGround, lungeLeft: ex.far ? 0 : 2.1, backLeft: ex.far ? 0 : sr && sr.weapon ? 1.3 : 0.5, least: 0.5, stop: ex.far ? 99 : sr ? Math.max(0.5, sr.far) : arm });
    if (mark && air && !ex.far) { const v = Math.min(9, Math.max(0, mark.d - arm) * 60 / d.hitAt), q = this.dirTo(mark); this.vel.x = q.x * v; this.vel.z = q.z * v; }      // in the air there is no stepping up to it: the body drifts in
    this.state = 'attack'; this.atkSeq++;
    if (air && kind !== 'dive') this.vel.y = Math.max(this.vel.y, 2.5);
    if (kind === 'dive') this.atk.dir = this.dirTo(f.pos);
  }
  // where a blow is going: at the body as it is bent at that moment, not at the spot it stands on. The height first (level), the
  // place on the blade that is at that height, then how far there is to go (go) and how far to the side the hand or the tip is (off).
  // Until 2026-12-24 half of all blows landed more than 35 cm from the middle of whoever they struck
  aimBlow(a, f, dt) {
    const W = a.mark, B = W ? W.line : spineOf(f), top = Math.max(...B.map((p) => p.y)) - 0.08, lo = Math.min(top, (W ? W.y0 : f.pos.y) + 0.3), A = a.aim, Y = this.pos.y, mix = (p, q, w) => p.map((v, i) => v + (q[i] - v) * w), pt = (L, u) => (L[0] ? mix(L[0], L[1], u) : L[1]);
    const at = (k, u) => mix(pt(A.P[1], u), pt(A.P[k < 0 ? 0 : 2], u), Math.abs(k)); let u = 1, off = 9;
    for (const v of A.weapon ? [1, 0.85, 0.7, 0.55, 0.4] : [1]) { const y = Y + at(0, v)[1], m = Math.abs(Math.max(lo, Math.min(top, y)) - y); if (m < off - 0.02) { off = m; u = v; } }
    const y0 = Y + at(0, u)[1], dy = Math.max(lo, Math.min(top, y0)) - y0, den = Y + at(dy < 0 ? -1 : 1, u)[1] - y0, k = A.flex && Math.abs(dy) > 0.03 && den * dy > 0 && Math.abs(den) > 0.04 ? Math.sign(dy) * Math.min(1, dy / den) : 0;
    a.k += (k - a.k) * Math.min(1, dt * 24); if (A.flex) { a.s0 ||= a.s; a.ft0 ||= a.ft; a.s = level(a.s0, A.part, a.k); a.ft = level(a.ft0, A.part, a.k * 0.8); }
    const S = at(a.k, u), T = a.T = bodyAt(B, Y + S[1], this.pos); a.off = Math.max(-0.5, Math.min(0.5, Math.atan2(S[0], S[2])));
    a.go = Math.hypot(T.x - this.pos.x, T.z - this.pos.z) - Math.hypot(S[0], S[2]) - (A.weapon ? (u > 0.95 ? -0.06 : 0) : W ? 0 : f.fig.wide ? 0.24 : SKIN);
  }
  // the body this frame: the pose its state asks for, what its feet do on the floor (feet.js) and what its eyes are on. A blow
  // that lands calls it once more for the one who is struck, so that the hit-stop holds them already knocked out of shape
  posture(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), fig = this.fig, st = this.state, f = this.foe; let plant = this.onGround ? 'stand' : 'free'; fig.stance01 = fig.toes = null; this.landT = (this.landT || 0) - dt; this.brakeT = (this.brakeT || 0) - dt;
    if (st === 'move') {
      if (sp > 1 && (this.going || sp > 9)) {                          // each hero's own run (figure.js RUN_OF, runPose): the legs' turns, the bounce and the rock of the body
        const R = fig.run, S = this.sprint; this.phase = (this.phase + dt * cadence(sp, R) * Math.PI * 2) % (Math.PI * 200); this.runT = (this.runT || 0) + dt; this.runV = sp;
        const sw = Math.sin(this.phase), rp = runPose(R, this.phase, sp, S);
        if (S > 0.02) { rp.bend = (rp.bend || 0) + Math.max(0, Math.min(14, 40 - (rp.bend || 0))) * S; rp.head = (rp.head || 0) - 8 * S; rp.hy = (rp.hy || 0) - 0.03 * S; rp.lean = (rp.lean || 0) - Math.max(-16, Math.min(16, (this.bank || 0) * 6)); }
        plant = R.ground; if (plant === 'run') { fig.stance01 = rp.on; fig.toes = rp.toes; }
        if ((sw > 0) !== this.stepSide) { this.stepSide = sw > 0; if (!R.quiet) { snd.play('step', { g: this.idx ? 0.6 : 1, p: 0.8 + Math.random() * 0.4, gap: 0.08 }); if (S > 0.3 || Math.random() < 0.4) fx.dust(this.pos.clone().add(V(Math.cos(this.yaw) * (sw > 0 ? -0.1 : 0.1), 0, -Math.sin(this.yaw) * (sw > 0 ? -0.1 : 0.1))), S > 0.5 ? 3 : 1, 0.6 + 0.5 * S); } }
        fig.setPose(rp, 26 + 40 * Math.min(1, this.runT / 0.2));
        if (S > 0.5 && Math.random() < dt * 26) { const c = this.center(), k = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), q = c.add(V(k.z * (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, -k.x * (Math.random() - 0.5) * 1.5)); fx.line(q.clone().addScaledVector(k, -0.4), q.clone().addScaledVector(k, -1.6 - 1.6 * S), '#ffffff', 0.014, 0.16); }      // wind past the body
      } else {
        if (this.runT > 0.2 && this.runV > 5) { this.brakeT = 0.14 + 0.012 * Math.min(14, this.runV); if (this.runV > 9) { fx.dust(this.pos, 6, 1.2); snd.play('step', { g: 1.6, p: 0.6 }); } }      // a stop out of a run: the heels go in and the body is thrown back over them
        this.runT = 0; if (this.landT > 0) fig.setPose(this.carry('land'), 34); else if (this.brakeT > 0) { fig.setPose(this.carry('skid'), 30); plant = 'slide'; } else fig.setPose(fig.stance, 10);
      }
    } else this.runT = 0;
    this.guardHit = (this.guardHit || 0) - dt;
    if (st === 'jump') this.leap(dt);
    else if (st === 'guard') { fig.setPose(this.guardPose, this.guardHit > 0 ? 9 : 26); if (sp > 1.2) plant = 'slide'; }      // a blow on the guard moves it, and it comes back slowly
    if (this.blockT > 0 && st === 'move') { fig.setPose(this.guardPose, this.guardHit > 0 ? 10 : 40); plant = sp > 1.5 ? 'slide' : 'stand'; fig.stance01 = fig.toes = null; }
    else if (st === 'dash') { fig.setPose('dash', 30); plant = 'free'; fx.trail(this.center(), this.hero.fx, 0.9, 0.25); }
    else if (st === 'charge') fig.setPose('charge', 14);
    else if (st === 'hurt') {      // struck: thrown into the reaction at once, then gathering themselves back towards their stance as the stun runs out; dazed on their feet if it is a long one
      if (this.hp < (this.hpSeen ?? this.hp)) this.hurtK = !this.hurtK; if (this.stunT > (this.stunSeen || 0) + 1e-4) this.hurtS = this.stunT;
      const base = this.reactPose || (typeof this.react === 'string' ? POSES[this.react] : this.react) || POSES[this.hurtK ? 'hurt2' : 'hurt'], q = Math.max(0, 1 - this.stunT / Math.max(0.12, this.hurtS || 0.3)), e = Math.max(0, Math.min(1, (q - 0.35) / 0.65)), dazed = this.hurtS > 0.9 && this.frozenT <= 0 ? Math.min(1, (this.hurtS - this.stunT) * 2) : 0;
      let p = this.frozenT > 0 || e <= 0 ? base : blend(base, fig.stance, e * e * 0.8); if (dazed) p = Object.assign(blend(base, POSES.dazed, dazed), { lean: 7 * Math.sin(g.now * 4.3) * dazed, twist: 10 * Math.sin(g.now * 2.9) * dazed });
      fig.setPose(p, q < 0.2 ? 46 : 24); if (this.onGround && sp > 1.5) { plant = 'slide'; if (sp > 4 && Math.random() < dt * 34) fx.dust(this.pos, 1, 0.8); } }
    else if (st === 'air' || st === 'down' || st === 'dead') {
      const F = this.fall; plant = 'free';
      if (F && st !== 'down') F.t += dt;
      if (F && F.kind === 'slam' && !F.bounced && F.t >= FALLS.slam.pin && st !== 'down') { F.bounced = true; this.bounced = true; this.vel.copy(F.dir).multiplyScalar(FALLS.slam.vx).setY(FALLS.slam.vy); this.onGround = false; this.pos.y = 0.05; fx.crack(this.pos, 1.6, 8); fx.ring(this.pos.clone().setY(0.15), 0.3, 2.6, 0.3, 0xffffff, UP, 0.06); fx.dust(this.pos, 6, 1.1); snd.play('thud', { g: 1 }); }
      if (F && F.held && F.t <= F.hold) { fig.setPose(F.held, 90); plant = 'stand'; }
      else if (F && (!this.onGround || (F.kind === 'slam' && !F.bounced))) { fig.setPose(this.fallPose(), 60); if (F.kind === 'slam' && !F.bounced) plant = 'stand'; }
      else if (!this.onGround) { const q = Math.max(0, Math.min(1, (7 - this.vel.y) / 17)); fig.setPose(blend(POSES.airUp, POSES.airDn, q), 22); }      // limp: arched on the way up, on the back on the way down
      else fig.setPose(st === 'air' ? 'airBack' : F && F.kind === 'spin' ? 'downF' : F && F.kind === 'slam' ? 'downS' : 'down', 20);
    }
    else if (st === 'getup') { const face = this.fall && this.fall.kind === 'spin'; fig.setPose(this.t < 0.11 ? (face ? 'riseF' : this.light ? 'kip' : 'rise') : this.carry(this.light ? 'land' : 'getup'), 34); if (this.t < 0.11) plant = 'free'; }      // pushed up off the hands, sat up, or sprung up; then over the feet
    else if (st === 'win') fig.setPose(fig.win || 'win', 8);
    // turned right round or over, or off the floor on purpose: the feet go with the pose, and only the one that stands is kept on the floor
    { const T = fig.target || {}, c = fig.cur || {}, over = Math.abs(T.pitch || 0) > 45 || Math.abs(c.pitch || 0) > 45, round = Math.abs(T.yaw || 0) > 100 || Math.abs(c.yaw || 0) > 100;
      if (plant === 'stand' && (over || round || (T.hy || 0) > 0.14 || (st === 'cast' && fig.mv && Math.hypot(fig.mv.x, fig.mv.z) > 8))) { plant = 'free'; if (round && !over && !((T.hy || 0) > 0.14)) fig.stance01 = [T.lL && T.lL[0] > 62 ? 0 : 1, T.lR && T.lR[0] > 62 ? 0 : 1]; }
      fig.plant = plant;
      // the eyes: on the opponent while they are ahead and near enough to matter
      const sees = f && f.pos && !over && !round && ['move', 'guard', 'charge', 'attack', 'cast', 'jump'].includes(st); fig.look = null;
      if (sees) { const dx = f.pos.x - this.pos.x, dz = f.pos.z - this.pos.z, d = Math.hypot(dx, dz), y = Math.atan2(dx, dz) - this.yaw, a = Math.atan2(Math.sin(y), Math.cos(y)); if (d < (st === 'cast' ? 40 : 18) && d > 0.3 && Math.abs(a) < 1.75) fig.look = { yaw: a, pitch: Math.atan2(f.pos.y - this.pos.y - 0.12, Math.max(1, d)), w: st === 'cast' ? 0.7 : st === 'move' && sp > 1 ? 0.8 : 1 }; } }
    if (fig.blink) { this.blinkT = (this.blinkT ?? 1 + Math.random() * 3) - dt; fig.blink(this.blinkT > 0 && this.blinkT < 0.11); if (this.blinkT <= 0) this.blinkT = 2.2 + Math.random() * 3.2; }      // blinks every two to five seconds
    if (fig.setExpr) { const ult = this.anim && this.ultLock; fig.setExpr(['hurt', 'air', 'down', 'dead', 'getup'].includes(st) ? 'hurt' : st === 'win' ? 'smile' : ult || st === 'charge' ? 'shout' : ['attack', 'cast', 'dash', 'guard'].includes(st) ? (this.atk && this.atk.i === 3 ? 'shout' : 'angry') : 'calm'); }
    this.hpSeen = this.hp; this.stunSeen = st === 'hurt' ? this.stunT : 0; fig.root.position.copy(this.pos); fig.root.rotation.y = this.yaw; fig.update(dt);      // the root first: the feet hold their place against it
    // feet that slide leave their marks on the floor, and a little dust
    if (fig.feet) { const slides = plant === 'slide' && this.onGround && sp > 1.6 && fig.run.ground !== 'slide', y = this.pos.y + 0.022; if (slides) fig.feet.f.forEach((f, k) => { if (f.on && f.lift < 0.02) (this.scuff ||= new Scuff(scene)).push(k, f.X, y, f.Z, !this.slid); }); else if (this.slid && this.scuff) this.scuff.stop(); this.slid = slides; }
  }
  // a long weapon is carried through a stop, a leap and a landing the way it is carried standing
  carry(name) { const p = POSES[name]; if (!this.fig.long) return p; return (this.carried ||= {})[name] ||= Object.assign({}, p, ...['aR', 'wR', 'rR', 'tR', 'one'].filter((k) => this.fig.stance[k] !== undefined).map((k) => ({ [k]: this.fig.stance[k] }))); }
  // off the floor by their own jump: thrown up, drawn in, reaching down, leaning the way they go. The second jump of a light fighter turns over once in the air, a blade's turns round, the rest draw their knees up
  leap(dt) {
    const fig = this.fig, j = this.leapT = this.jumps > 1 && this.jumpN === this.jumps ? (this.leapT || 0) + dt : 0; this.jumpN = this.jumps;
    const T = 0.44, k = Math.min(1, j / T), e = k * k * (3 - 2 * k);
    if (this.light && this.jumps > 1 && j < T) { fig.setPose(this.steel ? Object.assign({}, POSES.jump, { yaw: 360 * e, twist: -20, aL: [30, 60, 40], aR: [40, 66, 20], wR: 70 }) : Object.assign({}, POSES.tuck, { pitch: 360 * e, mid: 1 }), 70); this.over = true; }
    else { if (this.over) { this.over = false; fig.unspin && fig.unspin(); } const vy = this.vel.y, up = vy > (this.jumps > 1 ? 8 : 5.5), dn = vy < -4; fig.setPose(Object.assign({}, this.carry(up ? 'spring' : dn ? 'fall' : 'jump'), { pitch: fig.mv ? Math.max(-9, Math.min(13, fig.mv.z * 1.1)) : 0 }), up ? 30 : 15); }
  }
  update(dt, inp) {
    const f = this.foe;
    this.t += dt; this.invuln -= dt; this.armor -= dt; this.dashCd -= dt; this.slowT -= dt; this.frozenT -= dt; this.statusLock -= dt; this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    for (const k in this.cds) this.cds[k] -= dt;
    if (this.buff && g.now > this.buff.until) this.buff = null;
    if (this.hero.style === 'impact' && this.state === 'attack') for (const r of [true, false]) fx.trail(this.fig.hand(r), GOLD, 0.7, 0.3);      // Ivo's gold-bound fists leave gold
    if (this.buff && Math.random() < 0.5) fx.trail(this.center().add(V((Math.random() - 0.5) * 0.8, Math.random() * 1.4 - 0.8, (Math.random() - 0.5) * 0.8)), this.hero.fx, 0.5, 0.5);
    if (this.burn && g.now >= this.burn.next && this.alive) { this.burn.next += 0.5; g.damage(this.burn.by, this, 2.5, true); fx.burst(this.center(), ['#ff9a40', '#ffd24a', '#ff4d1f'], 8, 2, [0.6, 0.05], 0.5, 2.5); if (--this.burn.n <= 0) this.burn = null; }
    if (!this.alive) inp = NONE;
    this.inp = inp; this.blockT -= dt;
    // round 26: a key pressed up to a quarter second before it can act is kept (J), a fifth of a second for skills and the dash
    if (inp.atk) this.bufAtk = 0.25; else this.bufAtk = (this.bufAtk || 0) - dt;
    if (inp.skill) { this.bufSkill = inp.skill; this.bufSkillT = 0.2; } else this.bufSkillT = (this.bufSkillT || 0) - dt;
    if (inp.launcher) this.bufLau = 0.25; else this.bufLau = (this.bufLau || 0) - dt;      // W and J during a dash: the launcher comes out of it
    if (inp.dash) this.bufDash = 0.2; else this.bufDash = (this.bufDash || 0) - dt;
    if (this.flashT > 0) { this.flashT -= dt; if (!this.lit) { this.lit = true; this.fig.tint(0xffffff, 0.4); } } else if (this.lit) { this.lit = false; this.fig.tint(0, 0); }      // struck: white for a few frames
    { const away = inp.move.lengthSq() > 0.02 && this.sprint < 0.3 && inp.move.dot(this.dirTo(f.pos)) < -0.45; this.backT = away ? this.backT + dt : 9; if (!away) this.backT = 9; else if (this.backT > 9) this.backT = 0; }     // holding away from them is a guard; just pressed, a perfect one (a sprint away is a sprint, not a guard)
    const want = inp.move, moving = want.lengthSq() > 0.02, pace = paceOf(this);
    // the sprint builds up while the key is held and the body is free to run, and drops away faster than it came
    { const on = inp.run && moving && this.slowT <= 0 && (this.state === 'move' || this.state === 'jump'); if (on) this.sprint = Math.min(1, this.sprint + dt / pace.ramp); else if (this.state !== 'dash' && !(this.state === 'jump' && moving)) this.sprint = Math.max(0, this.sprint - dt / (this.state === 'attack' ? 0.5 : 0.18)); }
    // leaving states
    if (this.state === 'hurt') { this.stunT -= dt; if (this.stunT <= 0) { this.state = this.onGround ? 'move' : 'jump'; this.comboTaken = 0; } }
    else if (this.state === 'air' && this.onGround && this.fall && this.fall.kind === 'slam' && !this.fall.bounced) { /* pinned under the blow: the pose code lets them go */ }
    else if (this.state === 'air' && this.onGround) {                  // thrown down: one bounce if it was hard, then a slide, then up
      const hard = this.landV < -9 || Math.hypot(this.vel.x, this.vel.z) > 5;
      fx.dust(this.pos, hard ? 7 : 4, hard ? 1.15 : 0.9); fx.shake = Math.max(fx.shake, hard ? 0.22 : 0.1); snd.play('thud', { g: hard ? 1 : 0.6 });
      if (hard && !this.bounced) { this.bounced = true; this.vel.x *= 0.55; this.vel.z *= 0.55; this.vel.y = Math.min(5.5, -this.landV * 0.32 + 2); this.onGround = false; this.pos.y = 0.05; fx.crack(this.pos, 1.6, 8); fx.ring(this.pos.clone().setY(0.15), 0.3, 2.6, 0.3, 0xffffff, UP, 0.06); }
      else { this.state = 'down'; this.t = 0; this.vel.x *= 0.6; this.vel.z *= 0.6; this.bounced = false; }
    }
    else if (this.state === 'down' && this.t > 0.55) { this.state = 'getup'; this.t = 0; this.invuln = 0.5; }
    else if (this.state === 'getup' && this.t > 0.26) { this.state = 'move'; this.comboTaken = 0; this.fall = null; }
    else if (this.state === 'cast') { this.lockT -= dt; if (this.lockT <= 0) this.state = this.onGround ? 'move' : 'jump'; }
    else if (this.state === 'dash' && (this.t > this.dashT || (this.dashAt && this.dashAt.alive && Math.hypot(this.dashAt.pos.x - this.pos.x, this.dashAt.pos.z - this.pos.z) < 1.5))) {      // out of the dash: straight into a sprint if the key is still down; arrived at the one it was aimed at, a stop in reach of a blow
      const met = this.dashAt && this.t <= this.dashT, on = inp.run && moving && !met; if (!moving && !met) this.brakeT = 0.24; this.sprint = on ? Math.max(this.sprint, 0.6) : 0; const v = met ? 1 : on ? pace.run + (pace.top - pace.run) * this.sprint : pace.run;
      const L = Math.hypot(this.vel.x, this.vel.z) || 1; this.vel.x *= v / L; this.vel.z *= v / L; this.vel.y = this.dashVy > 0 ? 3 : 0; this.dashVy = 0; this.dashAt = null; this.state = this.onGround ? 'move' : 'jump';
    }
    else if (this.state === 'guard' && (!inp.guard || !this.onGround)) this.state = 'move';
    else if (this.state === 'charge' && !inp.charge) this.state = 'move';
    else if (this.state === 'jump' && this.onGround) { this.state = 'move'; this.landT = Math.min(0.2, 0.08 + Math.max(0, -this.landV) * 0.006); if (this.over) { this.over = false; this.fig.unspin(); } snd.play('step', { g: 1.8, p: 0.8 }); }
    // acting
    const cancel = this.state === 'attack' && this.atk && this.atk.hitDone;
    const early = this.state === 'attack' && this.atk && this.atk.t < 0.16 && (inp.skill === 'ju' || inp.skill === 'ji');     // J and U pressed together: the J that started gives way
    const dashOut = inp.dash && this.state === 'cast' && !this.ultLock && this.dashCd <= 0 && this.lockMax - this.lockT > 0.24;      // a skill that has gone out can be dashed out of
    if (dashOut) { this.castId++; this.state = this.onGround ? 'move' : 'jump'; this.lockT = 0; this.fig.unspin && this.fig.unspin(); }
    if (this.free() || cancel || early) {
      const sk = inp.skill || (this.bufSkillT > 0 ? this.bufSkill : null), took = sk ? (this.bufSkillT = 0, this.trySkill(sk)) : false;
      if (took) { this.bufAtk = 0; this.bufDash = 0; }
      else if ((inp.dash || this.bufDash > 0) && this.dashCd <= 0) { this.bufDash = 0; this.bufAtk = 0;
        let d = moving ? want.clone().normalize() : V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); const gap = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z), at = pace.chase && f.alive && gap > 1.6 && gap < pace.chase && d.dot(this.dirTo(f.pos)) > 0.8;
        // a dash at the foe is a chase: it turns onto them, runs on until it arrives, and goes up after them if they are in the air
        this.dashAt = at ? f : null; this.dashT = at ? Math.max(0.1, Math.min(0.4, gap / pace.dash + 0.02)) : pace.dashT; this.dashVy = 0; if (at) { d = this.dirTo(f.pos); const up = f.pos.y - this.pos.y; if (up > 1.2) { this.dashVy = Math.min(22, up / this.dashT); this.onGround = false; this.jumps = Math.max(1, this.jumps); } }
        this.state = 'dash'; this.t = 0; this.atk = null; this.vel.copy(d).multiplyScalar(pace.dash); this.invuln = 0.22; this.dashCd = 0.5; snd.play('dash', { p: this.hero.pitch }); this.yaw = Math.atan2(d.x, d.z); fx.dust(this.pos, 8, 1.4); fx.burst(this.center(), this.hero.fx, 8, 3, [0.7, 0.05], 0.25, 0.3); fx.ring(this.center().addScaledVector(d, -0.3), 0.3, 2.4, 0.22, this.hero.fx[0], d, 0.05);
      }
      else if (cancel && this.atk.kind === 'launcher' && inp.jump) { this.atk = null; this.vel.y = 12.5; this.jumps = 1; this.onGround = false; this.state = 'jump'; fx.dust(this.pos, 4); snd.play('jump', { p: 1.2 }); }     // the launcher that hit is cancelled by a jump: follow them up
      else if (this.free()) {
        const kick = !this.onGround && this.jumps >= 2 && g.now - (this.wallAt ?? -9) < 0.2 && (this.kicks || 0) < 4;      // open world: Space against a wall kicks off it upwards, up to four times
        if (inp.jump && (this.onGround || this.jumps < 2 || kick)) { if (kick) this.kicks++; else if (this.onGround) this.kicks = 0; this.vel.y = pace.jump[this.jumps ? 1 : 0]; this.jumps++; this.onGround = false; this.state = 'jump'; fx.dust(this.pos, 4); snd.play('jump', { p: this.jumps > 1 ? 1.25 : 1 }); }
        else if ((inp.launcher || this.bufLau > 0) && this.onGround) { this.bufLau = 0; this.startAttack('launcher'); }
        else if (inp.sweep && this.onGround) this.startAttack('sweep');
        else if (inp.dive && !this.onGround && this.pos.y > 0.8) this.startAttack('dive');
        else if (this.bufAtk > 0) { this.bufAtk = 0; this.startAttack('combo', this.goesOn()); }
        else if (inp.guard && this.onGround && this.state !== 'guard') { this.state = 'guard'; this.guardT = 0; }
        else if (inp.charge && this.onGround && this.state === 'move' && !moving) this.state = 'charge';
      }
    }
    // each state's own work
    if (this.state === 'attack' && this.atk) {
      const a = this.atk, d = a.d; a.t += dt; const fr = a.t * 60;
      if (a.kind !== 'combo' || a.i >= a.n - 1) this.bufAtk = 0;        // nothing follows the last blow: a J pressed during it is not kept
      else if (this.bufAtk > 0 && !a.queued) { a.queued = true; this.bufAtk = 0; }
      if (a.kind === 'dive') { this.vel.copy(a.dir).multiplyScalar(13).setY(-17); fx.trail(this.center(), this.hero.fx, 0.8, 0.25); if ((this.onGround || g.now - (this.roofT ?? -9) < 0.04) && fr > 3) { fx.dust(this.pos, 8, 1.6); if (!a.hitDone && g.phase === 'fight') knock.strike(this, a); this.atk = null; this.state = this.onGround ? 'move' : 'jump'; if (!this.onGround) this.vel.set(0, 0, 0); } }
      if (!this.atk) { /* the dive landed */ } else {
      if (a.aim && !a.nobody && (a.mark || (f && f.fig.b && f.fig.b.head)) && fr <= d.hitAt) this.aimBlow(a, f, dt);
      { // three parts to a blow: in from the last one's follow-through, the strike, and on into its own follow-through
        const p = fr / d.hitAt, lead = a.from ? 0.4 : 0.3; let pose;        // round 28: the strike pose is reached 60% of the way to the hit and the body is driven hard onto it, so the blow lands in its pose (a light blow has 4 frames, and the body used to be half-way)
        if (fr < d.hitAt) pose = p < lead ? (a.from ? blend(a.from, a.w, p / lead) : a.w) : blend(a.w, a.s, Math.min(1, (p - lead) / (1 - lead) / 0.6) ** 2);
        else {
          pose = blend(a.s, a.ft, Math.sin(Math.min(1, (fr - d.hitAt) / Math.max(4, d.hitEnd - d.hitAt + 3)) * Math.PI / 2));
          const rest = (fr - d.hitEnd - 3) / Math.max(1, d.dur - d.hitEnd - 3);
          if (rest > 0 && !a.queued && !a.spin) pose = blend(pose, this.fig.stance, Math.min(1, rest) ** 2 * 0.7);
        }
        if (a.spin) pose = Object.assign({}, pose, { hard: 1 });
        this.fig.setPose(pose, fr > d.hitAt - 2.6 && fr < d.hitAt + 1.5 ? 90 : a.ex.fast ? 54 : 34);
      }
      if (fr < d.hitAt && a.lunge && this.onGround) {                      // turn with the target and close on it, wherever it has gone since the blow began
        const T = a.aim && a.T, W = a.mark, to = T ? this.dirTo(T) : V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), apart = W ? Math.hypot(W.x - this.pos.x, W.z - this.pos.z) : this.dist(f);
        if (apart < 9) { let turn = Math.atan2((T || W || f.pos).x - this.pos.x, (T || W || f.pos).z - this.pos.z) - (T ? a.off : 0) - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw += Math.max(-12 * dt, Math.min(12 * dt, turn)); }
        const left = Math.max(1, Math.ceil(d.hitAt - fr)), all = T ? Math.min(apart - a.least, Math.max(apart - a.reach * 0.93, a.go)) : apart - a.stop, want = all / left, step = want >= 0 ? Math.min(want, a.lungeLeft) : Math.max(want, -a.backLeft);      // what is left of the gap, shared over the frames left: it arrives on the last one. Too close for the weapon: a short step back
        if (step) { this.pos.addScaledVector(T ? to : V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), step); if (step > 0) a.lungeLeft -= step; else a.backLeft += step; }
      }
      if (fr >= d.hitAt && !a.swung) { a.swung = true; if (this.fig.arrive && a.kind !== 'dive') this.fig.arrive(); g.swing(this, a); }
      if (!a.hitDone && fr >= d.hitAt && fr <= d.hitEnd + 1) {
        const to = f.pos.clone().sub(this.pos), ahead = to.x * Math.sin(this.yaw) + to.z * Math.cos(this.yaw), dy = Math.abs(to.y);
        if (flat(to).length() < a.reach && ahead > -0.3 && dy < 1.9) {
          const last = (a.kind === 'combo' && a.i === a.n - 1) || a.kind === 'sweep' || a.kind === 'dive', lau = a.kind === 'launcher', air = a.kind === 'combo' && !this.onGround, tl = a.tilt ?? 0;
          const r = g.hit(this, f, d.dmg * (this.hero.tune > 1 ? 1 + (this.hero.tune - 1) * 0.5 : 1), { kx: (d.kx || 1) * KX * (last ? 0.8 : 0.45), ky: lau ? 13 : air ? (a.i === a.n - 1 ? -9 : 5.5) : d.ky ? -d.ky * KY : 0, stun: d.stun + 6, heavy: !!d.heavy || lau || a.kind === 'dive', down: !!d.down || a.kind === 'sweep' || a.kind === 'dive', launch: lau,
            stop: a.kind === 'combo' && this.onGround ? (last ? 0.11 : a.i === a.n - 2 ? 0.06 : 0.04) : undefined, last: last && a.kind === 'combo' && this.onGround, trip: a.kind === 'sweep', spin: !!a.spin, stagger: a.kind === 'combo' && this.onGround && a.i === a.n - 2, meet: a.aim && a.kind === 'combo' && this.onGround ? a : null, react: lau ? 'hurtUp' : a.kind !== 'combo' ? null : a.ex.react ? a.ex.react : Math.abs(tl) > 1.3 ? (HEAVYHIT.has(this.hero.melee) || this.fig.bladed ? 'hurtDown' : 'hurtUp') : tl > 0.45 ? 'hurtL' : tl < -0.45 ? 'hurtR' : a.i % 2 ? 'hurt2' : 'hurt' }, g.contact(this, a));
          if (r !== 'miss') { a.hitDone = true; if (this.onGround && a.kind === 'combo' && r === 'hit' && !a.ex.far) { this.vel.x += Math.sin(this.yaw) * 2.6; this.vel.z += Math.cos(this.yaw) * 2.6; } if (r === 'hit' && a.kind === 'combo' && a.i === a.n - 1 && this.onGround) g.finisher(this, f); if (air && a.i < a.n - 1) this.vel.y = Math.max(this.vel.y, 5.5); if (!this.fig.bladed) fx.burst(f.center(), this.hero.fx, 6, 4, [0.5, 0.05], 0.2, 0.2); }
        }
      }
      if (!a.hitDone && !a.struck && a.kind !== 'dive' && fr >= d.hitAt && fr <= d.hitEnd + 1 && g.phase === 'fight' && knock.strike(this, a)) { a.struck = true; if (a.lone) a.hitDone = true; }      // no fighter there: what stands there is struck. With nobody to fight the next blow, a skill or a dash follows as after any blow that landed
      const next = a.queued && a.i < a.n - 1 && a.kind === 'combo';
      if ((a.hitDone && next && fr >= d.hitEnd + 1) || fr >= d.dur) { if (next) { const ft = Object.assign({}, a.ft); delete ft.yaw; delete ft.pitch; this.startAttack('combo', a.i + 1, ft); } else { this.atk = null; this.fig.unspin(); this.state = this.onGround ? 'move' : 'jump'; } }
      }
    }
    if (this.state === 'cast' && this.anim) { const a = this.anim; a.t += dt; while (a.i + 1 < a.keys.length && a.keys[a.i + 1][0] <= a.t) { a.i++; this.fig.setPose(a.keys[a.i][1], a.keys[a.i][2]); } }
    else if (this.anim) { this.anim = null; this.fig.unspin(); }
    if (this.state === 'guard') { this.guardT += dt; this.face(f.pos); }
    if (this.state === 'charge') {                                     // charging: energy drawn in from all round, the floor answering in pulses
      this.en = Math.min(this.enMax, this.en + 85 * dt); this.chargeT = (this.chargeT || 0) + dt;
      const c0 = new THREE.Color(this.hero.fx[0]).toArray(), ctr = this.center();
      for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 1.8 + Math.random() * 1.6, p = ctr.clone().add(V(Math.cos(a) * r, Math.random() * 2 - 1, Math.sin(a) * r)); fx.glow.emit(p, ctr.clone().sub(p).multiplyScalar(2.6), 0.36, [0.34, 0.04], [...c0, 0.55], [1, 1, 1, 0], 0.2); }
      if (Math.random() < 0.5) fx.sparks.emit(this.pos.clone().add(V((Math.random() - 0.5) * 2, 0.05, (Math.random() - 0.5) * 2)), V(0, 9 + Math.random() * 5, 0), 0.5, [0.1, 0.02], [...c0, 1], [...c0, 0], 0.2);
      if (this.chargeT > 0.28) { this.chargeT = 0; snd.play('charge', { p: 0.8 + this.en / this.enMax * 0.7 }); fx.ring(this.pos.clone().setY(0.12), 2.6, 0.5, 0.3, this.hero.fx[0], UP, 0.05); fx.shake = Math.max(fx.shake, 0.04); if (!this.charged) { this.charged = true; fx.crack(this.pos, 1.8, 6); fx.dust(this.pos, 8, 1.6); } }
    } else this.charged = false;
    // moving
    const ctl = this.state === 'move' || this.state === 'jump', speed = (pace.run + (pace.top - pace.run) * this.sprint) * (this.slowT > 0 ? 0.55 : 1) * (this.buff ? 1.12 : 1);
    if (ctl) {
      const k = Math.min(1, dt * (this.onGround ? 14 : 4));
      this.vel.x += (want.x * speed - this.vel.x) * k; this.vel.z += (want.z * speed - this.vel.z) * k;
      const targetYaw = moving ? Math.atan2(want.x, want.z) : (this.dist(f) < 14 && this.onGround ? Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : this.yaw);
      let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const y0 = this.yaw; this.yaw += dy * Math.min(1, dt * (moving ? 16 - 5 * this.sprint : 7)); this.bank = (this.bank || 0) + ((this.yaw - y0) / dt * this.sprint - (this.bank || 0)) * Math.min(1, dt * 8);      // bank: how hard a sprint is turning, for the lean of the body
    } else if (this.state !== 'dash' && this.onGround) { const k = Math.min(1, dt * (this.state === 'down' ? 3.2 : 9)); this.vel.x *= 1 - k; this.vel.z *= 1 - k; if (this.state === 'down' && Math.hypot(this.vel.x, this.vel.z) > 1.5 && Math.random() < 0.4) fx.dust(this.pos, 1, 1); }
    const held = this.state === 'air' && this.fall && this.fall.held && this.fall.t < this.fall.hold;      // struck by a finisher: still on the blow
    if (!this.onGround && this.state !== 'dash' && !held) this.vel.y -= GRAV * dt;
    if (this.state === 'dash') this.vel.y = this.dashVy;
    const px = this.pos.x, pz = this.pos.z; if (!held) this.pos.addScaledVector(this.vel, dt);
    // the open world's hero can stand on what stands there: roofs, walls, crates (stage.top gives the height of a roof at a point)
    const climb = ow && ow.on && this === g.P[0] && stage && stage.top; let base = 0;
    if (climb) { const y = stage.top(this.pos.x, this.pos.z); if (y > 0.25 && this.pos.y >= y - 0.7 && this.vel.y <= 0.01) base = y; if (this.onGround && this.pos.y > base + 0.02) { if (this.pos.y - base < 0.7) this.pos.y = base; else { this.onGround = false; this.jumps = Math.max(1, this.jumps); if (this.state === 'move' || this.state === 'guard' || this.state === 'charge') this.state = 'jump'; } } }
    this.base = base;
    // in a duel a roof is no place to fight on: whoever comes down on one slides off it to the nearest open ground, and whoever is inside a house is
    // out of it in a moment. Until 2026-12-25 they fell through the roof and could stand between the walls for the rest of the round
    if (stage && !climb && !held && this.state !== 'cast' && this.state !== 'dash') {
      let up = false; if (!this.onGround && this.vel.y <= 0) { const y = stage.top(this.pos.x, this.pos.z); if (y > 1.2 && this.pos.y <= y && this.pos.y > y - 0.12 + this.vel.y * dt * 1.6) { up = true; this.pos.y = y; this.vel.y = 0; this.roofT = g.now; } }
      if (up || !g.room(this.pos, 0.12)) { this.inT = (this.inT || 0) + dt; if (!this.out && (up || this.inT > 0.15)) this.out = g.wayOut(this.pos); } else { this.inT = 0; if (this.out && g.room(this.pos, 0.42)) this.out = null; }
      if (this.out) { const dx = this.out.x - this.pos.x, dz = this.out.z - this.pos.z, L = Math.hypot(dx, dz), k = Math.min(L, 7 * dt); if (L < 0.05) this.out = null; else { this.pos.x += dx / L * k; this.pos.z += dz / L * k; if (!this.onGround) { this.vel.x = dx / L * 2; this.vel.z = dz / L * 2; } if (up && Math.random() < 0.3) fx.dust(this.pos, 1, 0.7); } }
    } else this.out = null;
    if (this.pos.y <= base) { this.pos.y = base; if (!this.onGround) { this.onGround = true; this.jumps = 0; this.landV = this.vel.y; if (this.fall && !this.fall.landed) { this.fall.landed = true; const c = this.fig.cur; c.yaw = wrapDeg(c.yaw || 0); c.pitch = wrapDeg(c.pitch || 0); } } this.vel.y = Math.max(0, this.vel.y); }
    const r = Math.hypot(this.pos.x, this.pos.z); if (r > ARENA) { this.pos.x *= ARENA / r; this.pos.z *= ARENA / r; }
    for (const pl of pillars) if (pl.alive && this.pos.y < pl.h) {
      const dx = this.pos.x - pl.x, dz = this.pos.z - pl.z, d = Math.hypot(dx, dz);
      if (d < pl.r + 0.45 && d > 1e-3) {
        if ((this.state === 'air' || this.state === 'hurt' || this.state === 'dead') && Math.hypot(this.vel.x, this.vel.z) > 6) { g.blast(V(pl.x, this.pos.y + 1, pl.z), 2.6, 30, true); if (this.alive) g.damage(f, this, 5, true); this.vel.x *= 0.4; this.vel.z *= 0.4; }
        else { const k = (pl.r + 0.45) / d; this.pos.x = pl.x + dx * k; this.pos.z = pl.z + dz * k; }
      }
    }
    for (const hs of houses) if (hs.alive && this.pos.y < hs.h && !this.out) {         // a standing shrine is solid; thrown into it hard, you go through it
      const L = toHouse(hs, this.pos), ox = hs.hw + 0.45 - Math.abs(L.x), oz = hs.hd + 0.45 - Math.abs(L.z);
      if (ox <= 0 || oz <= 0) continue;
      if (climb) {                                                     // on its roof, or stepping onto it: no wall. Pressed against it in the air with the top within reach: over the edge
        const e = fromHouse(hs, { x: Math.max(-hs.hw + 0.1, Math.min(hs.hw - 0.1, L.x)), z: Math.max(-hs.hd + 0.1, Math.min(hs.hd - 0.1, L.z)) }), y = stage.top(e.x, e.z), up = y - this.pos.y;
        if (y > 0 && up < 0.7) continue;
        if (!this.onGround) this.wallAt = g.now;
        if (y > 0 && this.state === 'jump' && moving && up < 2.6 && this.vel.y < 9 && (hs.x - this.pos.x) * want.x + (hs.z - this.pos.z) * want.z > 0) { this.vel.y = Math.max(this.vel.y, Math.sqrt(2 * GRAV * (up + 0.5))); fx.dust(this.pos, 3, 0.8); }
        if (y > 0 && this.sprint > 0.55 && this.onGround && up < 2.5 && !(hs.col && hs.col.b.prop && up < 1.3) && (hs.x - this.pos.x) * want.x + (hs.z - this.pos.z) * want.z > 0) { this.vel.y = Math.sqrt(2 * GRAV * (up + 0.45)); this.onGround = false; this.state = 'jump'; this.jumps = 1; fx.dust(this.pos, 5, 1); snd.play('jump', { p: 1.15 }); }      // at a sprint a low wall is vaulted
        if (this.sprint > 0.55 && this.onGround && hs.col && hs.col.b.prop) { g.blast(this.center().add(V(Math.sin(this.yaw) * 0.8, -0.3, Math.cos(this.yaw) * 0.8)), 1.3, 26, true); snd.play('crumble', { gap: 0.15, g: 0.6, p: 1.3 }); this.sprint *= 0.93; if (!hs.alive) continue; }      // a full sprint goes through a fence, a crate or a barrel
      }
      if ((this.state === 'air' || this.state === 'hurt' || this.state === 'dead' || this.state === 'dash') && Math.hypot(this.vel.x, this.vel.z) > 6) { g.blast(this.center(), 3.2, 46, true); fx.dust(this.pos, 10, 2.2); if (this.alive && this.state !== 'dash') g.damage(f, this, 6, true); this.vel.x *= 0.6; this.vel.z *= 0.6; }
      else { if (ox < oz) L.x += Math.sign(L.x || 1) * ox; else L.z += Math.sign(L.z || 1) * oz; const w = fromHouse(hs, L); this.pos.x = w.x; this.pos.z = w.z; }
    }
    if (climb && this.sprint > 0.1 && Math.hypot(this.pos.x - px, this.pos.z - pz) < Math.hypot(this.vel.x, this.vel.z) * dt * 0.35) { this.sprint = Math.max(0, this.sprint - dt * 6); this.vel.x *= 0.7; this.vel.z *= 0.7; }      // run head-on into a wall: the sprint is over
    this.going = moving; if (this.heldAt === g.now && g.freeze > 0) this.fig.root.position.copy(this.pos); else this.posture(dt); const fig = this.fig; if (this.sign) this.sign.update(dt, !!this.atk || ACTS.has(this.state), Math.hypot(this.vel.x, this.vel.z), camera.position);      // struck in this very tick: the body stays as the blow left it, or it has moved on from the star when the hit-stop holds the picture
    // the stroke of a blow, drawn from what really swings (trail.js): from a little before the hit to a little after it
    { const a = this.state === 'attack' && this.atk, fr = a ? a.t * 60 : 0, r = a ? (a.kind === 'combo' && this.onGround && this.strike ? this.strike[a.i] : { weapon: !!(fig.weapons && fig.weapons.length && fig.bladed), wi: 0, bone: 'hand_r' }) : this.state === 'cast' && this.ultLock && this.anim && this.lockMax - this.lockT > 1.2 ? (this.strike && this.strike[0]) : null;
      if (r && fig.b && (!a || (fr > a.d.hitAt - 5 && fr < a.d.hitAt + 7 && !a.ex.far))) { const L = strikeLine(fig, r, 0.44); if (L) (this.trail ||= new SwingTrail(scene, this.hero.meleeCol || this.hero.fx)).push(L[0], L[1], this.center().add(V(0, 0.15, 0)), r.bone && r.bone.startsWith('foot') ? 0.18 : 0.13); }
      if (this.scuff) this.scuff.update(dt);
      if (this.trail) this.trail.update(dt, camera.position); }
    if (this.state === 'charge') { fig.root.position.x += (Math.random() - 0.5) * 0.02; fig.root.position.z += (Math.random() - 0.5) * 0.02; }
    this.ice.visible = this.frozenT > 0; if (this.ice.visible) this.ice.position.copy(this.pos).setY(this.pos.y + 1);
  }
}
// a blow struck in the air: the legs tuck and trail under the body, they do not stand in a lunge
const LOFT = [{ lL: [58, 88, 8], lR: [-14, 66, 10] }, { lL: [-14, 66, 10], lR: [58, 88, 8] }, { lL: [50, 96, 8], lR: [6, 84, 10] }, { lL: [-10, 78, 8], lR: [-26, 92, 10] }];
const aloft = (p, i) => { const o = Object.assign({}, p, LOFT[i % 4], { hy: 0.02 }); if (p.lR && p.lR[0] > 80) { o.lR = p.lR; o.lL = [22, 84, 8]; } else if (p.lL && p.lL[0] > 80) { o.lL = p.lL; o.lR = [22, 84, 8]; } delete o.up; return o; };
const NONE = { move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, run: false, guard: false, charge: false, skill: null };
const HEAVYHIT = new Set(['great', 'hammer', 'brawl', 'spear']);      // an overhead blow from these drives the target down; from the rest it lifts them
const DIVE = { dur: 70, hitAt: 3, hitEnd: 68, box: [0, -40, 30, 40], dmg: 11, kx: 2, stun: 30, down: true };

// ───────── input: the keyboard for player one, a bot for player two ─────────
const held = new Set(), pressed = new Set();
addEventListener('keydown', (e) => { snd.wake(); if (!e.repeat) pressed.add(e.code); held.add(e.code); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('pointerdown', () => snd.wake());
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
const camFwd = V(0, 0, -1);
let wAt = -9999, jAt = -9999, runOn = false;                                             // when W and J were last pressed: W then J at once is the launcher, J with U or I the J+ moves
function keyboard() {
  const me = g.P[0], sh = held.has('ShiftLeft') || held.has('ShiftRight'), tap = (c) => pressed.has(c), right = V(-camFwd.z, 0, camFwd.x), m = V();
  const w = held.has('KeyW'), sd = held.has('KeyS'), now = performance.now();
  if (tap('KeyW')) { if (now - wAt < 280) runOn = true; wAt = now; } if (tap('KeyJ')) jAt = now;
  if (w) m.add(camFwd); if (sd) m.sub(camFwd); if (held.has('KeyD')) m.add(right); if (held.has('KeyA')) m.sub(right);
  if (m.lengthSq() > 0) m.normalize(); else runOn = false;               // W twice: a sprint until you stop
  const low = sd || sh, wj = now - wAt < 220, withJ = held.has('KeyJ') || now - jAt < 140, air = me && !me.onGround;
  let skill = null;
  if (tap('KeyU')) skill = withJ && !air ? 'ju' : low ? 'su' : w && !air ? 'wu' : 'u';
  else if (tap('KeyI')) skill = withJ && !air ? 'ji' : low ? 'si' : w && me && me.en >= ULT_COST ? 'ult' : 'i';
  else if (tap('KeyO')) skill = low ? 'mode' : 'wo'; else if (tap('KeyP')) skill = 'ult'; else if (tap('KeyH')) skill = 'su'; else if (tap('KeyY')) skill = 'si';
  const j = tap('KeyJ');
  return { move: m, jump: tap('Space') || tap('KeyK'), atk: j && !sh && !(wj && !air) && !(sd && true), launcher: j && (sh || wj) && !air, sweep: j && sd && !sh && !air, dive: j && sd && air, dash: tap('KeyL'), run: runOn || held.has('KeyL'), guard: sh && !skill && !j, charge: held.has('KeyE'), skill };
}
const RANGED = new Set(['shot', 'strike', 'pillar', 'wave', 'beam', 'summon', 'hold', 'pull', 'field']), CLOSE = new Set(['rush', 'rise', 'area', 'blink', 'counter', 'buff', 'palm']);
const LONG = new Set(['rush', 'rise', 'area', 'blink']);      // the close skills that now carry the body to someone 16 m off
const DIFF = { easy: { guard: 0.12, skill: 0.25, react: 0.45, combo: 2 }, normal: { guard: 0.4, skill: 0.6, react: 0.25, combo: 4 }, hard: { guard: 0.75, skill: 1.1, react: 0.12, combo: 4 } };
function bot(me) {
  const o = me.foe, ai = me.ai || (me.ai = { seq: 0, guardT: 0, think: 0, strafe: 1, press: 0, want: 0, plan: 'close', planT: 0 }), D = DIFF[g.diff] || DIFF.normal;
  const inp = { move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, run: false, guard: false, charge: false, skill: null }, d = me.dist(o), dt = 1 / 60;
  if (!o.alive || !me.alive) return inp;
  ai.think -= dt; ai.guardT -= dt; ai.press -= dt; ai.planT -= dt;
  if (o.atkSeq !== ai.seq) { ai.seq = o.atkSeq; if (d < 3.6 && Math.random() < D.guard) ai.guardT = 0.45; }       // sees a swing coming
  if (o.state === 'cast' && d < 12 && ai.think <= 0 && Math.random() < D.guard * 0.6) { if (Math.random() < 0.5) ai.guardT = 0.6; else { inp.dash = true; ai.strafe *= -1; } ai.think = D.react; }
  if (ai.guardT > 0 && me.onGround) { inp.guard = true; return inp; }
  const to = me.dirTo(o.pos), side = V(-to.z, 0, to.x).multiplyScalar(ai.strafe);
  if (!me.onGround && me.pos.y > 1.5 && d < 7 && ai.think <= 0) { ai.think = 0.4; if (Math.random() < 0.5) inp.dive = true; else inp.skill = Math.random() < 0.5 ? 'u' : 'i'; return inp; }
  const ready = (set) => ['u', 'su', 'i', 'si', 'wo'].filter((s) => me.hero.skills[s] && set.has(me.hero.skills[s].kind) && (me.cds[s] || 0) <= 0);
  if (ai.planT <= 0) { ai.planT = 1.2 + Math.random() * 1.6; ai.plan = Math.random() < 0.7 ? 'close' : 'range'; if (Math.random() < 0.3) ai.strafe *= -1; }
  if (me.en >= ULT_COST && o.hp < o.hpMax * 0.55 && d < 30 && ai.think <= 0) { inp.skill = 'ult'; ai.think = 0.5; return inp; }
  if (me.state === 'attack' && me.atk) {                              // in a combo: keep pressing, then cancel into a skill
    if (me.atk.hitDone && me.atk.i >= 2 && Math.random() < D.skill * 0.06) { const s = ready(CLOSE).concat(ready(RANGED)); if (s.length) inp.skill = s[Math.random() * s.length | 0]; }
    if (me.atk.hitDone && me.atk.i >= 1 && !inp.skill && Math.random() < D.skill * 0.02) inp.skill = Math.random() < 0.5 ? 'ju' : 'ji';
    if (ai.press <= 0 && me.atk.i < D.combo - 1) { inp.atk = true; ai.press = 0.12; }
    return inp;
  }
  if (d > 9 || ai.plan === 'range') {
    if (ai.think <= 0 && Math.random() < D.skill * 0.05) { const s = ready(RANGED); if (s.length) { inp.skill = s[Math.random() * s.length | 0]; ai.think = 0.6; return inp; } }
    if (d > 16 && me.en < 80 && o.state !== 'cast') { inp.charge = true; return inp; }
    inp.move.copy(ai.plan === 'close' || d > 13 ? to : side).addScaledVector(side, ai.plan === 'close' ? 0.25 : 0.5).normalize();      // a bot that means to close in walks in; it used to circle at ten metres and never attack a player who stood still
    inp.run = ai.plan === 'close' && d > 7; if (ai.plan === 'close' && d < 12 && me.dashCd <= 0 && Math.random() < 0.02) inp.dash = true;      // it runs you down
    if (ai.think <= 0 && d < 16 && Math.random() < D.skill * 0.03) { const s = ready(LONG); if (s.length) { inp.skill = s[Math.random() * s.length | 0]; ai.think = 0.6; return inp; } }
    if (d < 5 && ai.plan === 'range') inp.move.copy(to).multiplyScalar(-1).addScaledVector(side, 0.6).normalize();
  } else if (d > 2.4) {
    inp.move.copy(to).addScaledVector(side, 0.35).normalize();
    if (d > 5 && me.dashCd <= 0 && Math.random() < 0.03) inp.dash = true;
    if (ai.think <= 0 && d < 9 && Math.random() < D.skill * 0.03) { const s = ready(CLOSE); if (s.length) { inp.skill = s[Math.random() * s.length | 0]; ai.think = 0.6; } }
  } else if (ai.press <= 0 && o.state !== 'down') {
    if (!o.onGround && Math.random() < 0.3) inp.jump = true; else if (Math.random() < 0.12) inp.launcher = true; else if (Math.random() < 0.08) inp.sweep = true; else inp.atk = true;
    ai.press = D.react;
  }
  return inp;
}

// ───────── a match ─────────
// small jobs done one a frame while playing (never in a test, which makes things when it needs them): bodies and copies ahead of need
const JOBS = [], COPIES = new Map(), COPYN = { rook: 12, rue: 6, vesper: 6, ryo: 3, tarn: 4, kiri: 1, mira: 1 }; g.soon = (fn) => { JOBS.push(fn); };
function warmCopies() {
  for (const [h, L] of COPIES) if (!g.P.some((f) => f.hero === h)) { for (const f of L) if (f.dispose) f.dispose(); COPIES.delete(h); }      // last match's copies go
  for (const f of g.P) if (f.hero.id === 'rue') { const h = g.P[1 - f.idx].hero; for (let i = 0; i < 5; i++) g.soon(() => { let L = COPIES.get(h); if (!L) COPIES.set(h, L = []); if (L.length < 5) L.push(g.copy(h)); }); }      // Rue's doubles are of whoever she fights
  for (const f of g.P) { const h = f.hero, n = COPYN[h.id] || (['shadow', 'smoke', 'mimic', 'void'].includes(h.style) ? 1 : 0); for (let i = 0; i < n; i++) g.soon(() => { let L = COPIES.get(h); if (!L) COPIES.set(h, L = []); if (L.length < n) L.push(g.copy(h)); }); }
}
const INTRO = 2.0, GUARD = Object.assign({}, NONE, { guard: true });
function clearFighters() { for (const f of g.P) { scene.remove(f.fig.root); if (!ow && f.fig.dispose) f.fig.dispose(); scene.remove(f.ice); if (f.trail) f.trail.dispose(); } if (ow) ow.clear(); g.P = []; }
function newRound() {
  const [a, b] = g.heroes; clearFighters(); knock.clear(); buildStage();
  for (const t of g.timers) { try { t.done && t.done(); } catch (e) { /* its fighter is gone */ } } fx.clear();
  g.P = [new Fighter(HEROES[a], 0), new Fighter(HEROES[b], 1)]; g.P[0].foe = g.P[1]; g.P[1].foe = g.P[0];
  g.timers = []; JOBS.length = 0; warmCopies(); g.freeze = 0; g.timeScale = 1; g.cine = null; g.slip = null; g.bars(false); g.sky(0); g.dim = 0.01; g.skyStep(1); g.phase = 'intro'; g.introT = INTRO; g.fightCalled = false; g.clock = 99; g.clockSaid = 99;
  const final = g.wins[0] === 1 && g.wins[1] === 1;
  g.banner(g.training ? 'TRAINING' : final ? 'FINAL ROUND' : 'ROUND ' + g.round, HEROES[a].name + '  vs  ' + HEROES[b].name, '#fff', '', INTRO * 1000 - 450); snd.play('gong');
  hudNames(); camPos.set(0, 5, 17); camLook.set(0, 1.2, 0); camera.fov = 50; camera.updateProjectionMatrix(); g.snapCam = !window.__manual;
  if (ow) ow.begin();                                               // the open world: one hero, enemies out of the rifts
}
// o: diff, botP1 (a bot plays player one: watch mode), dummy (player two stands still), training (no clock, no knockout, energy and health come back)
function startMatch(a, b, o = {}) {
  g.heroes = [HEROES[a] ? a : 'kael', HEROES[b] ? b : 'sen']; g.round = 1; g.wins = [0, 0]; if (o.diff) g.diff = o.diff; g.botP1 = !!o.botP1; g.dummy = !!o.dummy; g.training = !!o.training;
  g.dummyMode = 0; g.paused = false; g.stats = [newStats(), newStats()]; g.matchT = 0;
  selPreview(null); showPanel(null); $('help').classList.remove('show'); $('select').style.display = 'none'; $('hud').style.display = 'block'; $('hud').classList.remove('done'); snd.music('fight'); newRound();
}
const rematch = () => startMatch(g.heroes[0], g.heroes[1], { botP1: g.botP1, dummy: g.dummy, training: g.training });
function nextFoe() { const ids = DATA.heroes.filter(inRoster).map((h) => h.id).filter((id) => id !== g.heroes[0] && id !== g.heroes[1]); startMatch(g.heroes[0], ids[Math.random() * ids.length | 0], { botP1: g.botP1, dummy: g.dummy, training: g.training }); }
function tick(dt) {
  if (g.phase === 'select') { fx.update(dt); selStep(dt); return; }
  if (g.freeze > 0) {                                                  // hit-stop: the world holds still and the struck fighter shudders; keys pressed meanwhile are kept for the next step
    g.freeze -= dt;
    if (g.stopFx) fx.update(dt);                                       // through a melee blow's stop the sparks and arcs live on while the bodies hold: the arc of a finisher stood at full white over the hero for the whole stop
    if (g.shaken && g.shaken.fig && g.P.includes(g.shaken)) {
      const s = g.shaken, r = s.fig.root.position; r.x = s.pos.x + (Math.random() - 0.5) * 0.07; r.z = s.pos.z + (Math.random() - 0.5) * 0.07;
      if (s.flashT > 0) { s.flashT -= dt; if (s.flashT <= 0 && s.lit) { s.lit = false; s.fig.tint(0, 0); } }      // the white flash runs out inside the stop: held for all of it, the struck fighter was a white shape and no reaction showed
    }
    return;
  }
  g.now += dt;
  const fighting = g.phase === 'fight', [A, B] = g.P;
  if (g.phase === 'intro') {
    g.introT -= dt;
    if (g.introT <= 0.5 && !g.fightCalled) { g.fightCalled = true; g.banner('FIGHT!', '', '#ffd070', '', 900); snd.play('fight'); }
    if (g.introT <= 0) g.phase = 'fight';
  }
  const live = fighting && !g.cineLock(), open = ow && ow.on;
  const iA = live ? (g.botP1 ? bot(A) : keyboard()) : NONE;
  const iB = live && !open ? (g.dummy ? (g.dummyMode === 2 ? bot(B) : g.dummyMode === 1 ? GUARD : NONE) : bot(B)) : NONE;
  if (stage && live) { if (g.botP1) stage.steer(A, iA); if (!g.dummy || g.dummyMode === 2) stage.steer(B, iB); }
  if (open) ow.pre(dt, live, live && !g.botP1 ? iA : null);      // it may take the keys away: E beside a hero is talk, not charge
  pressed.clear();
  A.update(dt, iA); if (open) ow.step(dt, live); else B.update(dt, iB);
  const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);          // two bodies do not share a spot
  if (!open && d < 0.8 && Math.abs(A.pos.y - B.pos.y) < 1.5 && A.state !== 'cast' && B.state !== 'cast' && A.state !== 'dash' && B.state !== 'dash') { const k = (0.8 - d) / 2 / (d || 1); A.pos.x -= dx * k; A.pos.z -= dz * k; B.pos.x += dx * k; B.pos.z += dz * k; }
  g.runTimers(dt);
  { const t0 = performance.now(); world.timestep = dt; world.step(); const t1 = performance.now(); syncPieces(false); const t2 = performance.now(); stepPieces(dt); const t3 = performance.now(); g.physMs = t3 - t0; g.physCut = [t1 - t0, t2 - t1, t3 - t2]; g.world = world; }      // g.physMs: the last physics step, for tests; physCut: the engine, the pictures of the blocks, clearing them away
  if (stage) { const t0 = performance.now(); try { stage.step(dt); } catch (e) { survive(e); } g.stageMs = performance.now() - t0; } try { knock.step(dt); } catch (e) { survive(e); }
  fx.update(dt); g.skyStep(dt);
  if (fighting) {
    g.matchT += dt; A.en = Math.min(A.enMax, A.en + 3 * dt); B.en = Math.min(B.enMax, B.en + 3 * dt);
    if (g.training) {                                                  // training: energy comes back fast, health after 2.5 s without a hit
      for (const f of [A, B]) { if (f.state !== 'cast') f.en = Math.min(f.enMax, f.en + 150 * dt); if (g.now - (f.hurtAt ?? -9) > 2.5) f.hp = Math.min(f.hpMax, f.hp + 160 * dt); }
    } else {
      g.clock -= dt;
      const c = Math.ceil(g.clock); if (c <= 10 && c > 0 && c !== g.clockSaid) { g.clockSaid = c; snd.play('tick', { p: 0.7, g: 2.5 }); }
      if (g.clock <= 0) { const lose = A.hp / A.hpMax < B.hp / B.hpMax ? A : B; lose.hp = 0; g.ko(lose, lose.foe, 'TIME UP'); }
    }
  }
  if (g.phase === 'ko' && performance.now() - g.koAt > 900) g.timeScale = 1;
  if (g.phase === 'ko' && performance.now() - g.koAt > 3200) {
    const w = g.wins[0] >= 2 ? 0 : g.wins[1] >= 2 ? 1 : -1;
    if (w >= 0) { g.phase = 'over'; g.P[w].state = 'win'; showOver(w); }
    else { g.round++; newRound(); }
  }
}
g.cineLock = () => g.cine && g.now < g.cine.until && !g.cine.wide;

// ───────── what is drawn: a big thing on the lens or in front of a fighter shrinks for that frame only ─────────
const clrP = V(), clrC = V(), clrBox = new THREE.Box3(), clrS = new THREE.Sphere();
function draw() {
  const kept = [];
  if (g.bigs && g.bigs.length) {
    g.bigs = g.bigs.filter((m) => m.parent);
    for (const m of g.bigs) {
      if (!m.visible) continue;
      clrBox.setFromObject(m).getBoundingSphere(clrS);                 // its true size and middle: a dragon's head is not where its body is
      const r = Math.max(clrS.radius, 0.01), p = clrS.center, d = camera.position.distanceTo(p);
      let k = Math.min(1, Math.max(0.25, (d - 2.5) / r));
      if (!m.userData.whole) for (const f of g.P) {                 // between the camera and a fighter: shrink it so the fighter shows (whole: it has been placed so that nobody is behind it)
        const c = f.center(), ab = clrC.copy(c).sub(camera.position), L2 = ab.lengthSq(), t = Math.max(0, Math.min(1, p.clone().sub(camera.position).dot(ab) / L2));
        if (t > 0.05 && t < 0.92) { const off = camera.position.clone().addScaledVector(ab, t).distanceTo(p); k = Math.min(k, Math.max(0.45, off / r)); }
      }
      if (k < 0.999) { kept.push([m, m.scale.clone()]); m.scale.multiplyScalar(k); }
    }
  }
  // the ultimate's wide shot cuts away pillars standing near the lens, as fighting games do: a cap at the bottom of the
  // frame hid the disaster in 27 ultimates, and stepping the orbit round only moved where it showed
  // Loose stone is cut away too (round 25): a fallen pillar cap lay on the lens and filled the frame in a bot match.
  // A piece of something no longer standing is not drawn while it is on the lens or between the camera and player one.
  const hid = [], wideCut = g.cine && g.cine.wide && g.now < g.cine.until;
  if (g.phase !== 'select' && g.P.length) {
    const cp = camera.position, ab = clrC.copy(g.P[0].center()).sub(cp), L2 = ab.lengthSq();
    for (const p of pieces) {
      if (p.st > 1) continue; const t = p.body.translation(), dx = t.x - cp.x, dy = t.y - cp.y, dz = t.z - cp.z;
      let cut = false;
      if (wideCut && p.owner && !p.owner.hw && Math.hypot(dx, dz) <= 10) cut = true;
      else if (!(p.owner && p.owner.alive)) {
        const d2 = dx * dx + dy * dy + dz * dz, near = 2 + p.r * 1.2;
        if (d2 < near * near) cut = true;
        else if (d2 < L2) {
          const k = (dx * ab.x + dy * ab.y + dz * ab.z) / L2;
          if (k > 0.04 && k < 0.9) { const ox = dx - ab.x * k, oy = dy - ab.y * k, oz = dz - ab.z * k, off = 0.7 + p.r; if (ox * ox + oy * oy + oz * oz < off * off) cut = true; }
        }
      }
      if (!cut) continue;
      const mtx = new THREE.Matrix4(); p.mesh.getMatrixAt(p.index, mtx); hid.push([p, mtx]); p.mesh.setMatrixAt(p.index, ZEROM); p.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  if (stage) { const who = ow && ow.on ? ow.seen() : g.P, s = g.pullK > 0 && stage.shot; stage.preDraw(camera, s ? [...who, { pos: s.block ? s.block.clone().setY(s.block.y - 1) : V(s.b.x, 1.5, s.b.z) }] : who, g.phase); }      // nothing between the camera and a cut either
  // a fighter behind a falling block or a roof is drawn through it in one flat colour, for as long as a cut is shown or blocks are in the air
  if (stage) { const on = g.phase !== 'select' && !(g.cine && g.now < g.cine.until) && (ghost.on || stage.slabs.length > 0); for (const f of g.P) if (f.fig.xray) f.fig.xray(on); }
  if (g.slip) { const q = g.slip, a = clrP.copy(q.at).project(camera), x = a.x * 0.5 + 0.5, y = a.y * 0.5 + 0.5, b = clrC.copy(q.at).add(q.dir).project(camera); let dx = (b.x * 0.5 + 0.5 - x) * camera.aspect, dy = b.y * 0.5 + 0.5 - y; const L = (Math.hypot(dx, dy) || 1) * (dx < 0 ? -1 : 1); SLIP.uCut.value.set(x, y, dx / L, dy / L); SLIP.uSlip.value.set(q.x, q.w, camera.aspect, q.dark); SLIP.uEdge.value.set(q.col); } else SLIP.uSlip.value.y = 0;
  composer.render();
  if (stage) stage.postDraw();
  for (const [m, s] of kept) m.scale.copy(s);
  for (const [p, mtx] of hid) { p.mesh.setMatrixAt(p.index, mtx); p.mesh.instanceMatrix.needsUpdate = true; }
}
const ZEROM = new THREE.Matrix4().makeScale(0, 0, 0);

// ───────── the camera: behind you, both fighters in view ─────────
// is a camera spot clear of standing pillars and shrines? The ultimate's wide orbit at 17 m sits on the pillar ring, and a
// pillar's red cap filled the bottom of the frame: the orbit steps round to the nearest clear angle
function clearOfStage(p, r) {
  for (const pl of pillars) if (pl.alive && Math.hypot(p.x - pl.x, p.z - pl.z) < r) return false;
  for (const hs of houses) if (hs.alive) { const L = toHouse(hs, p); if (Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) return false; }
  return true;
}
const camPos = V(0, 5, 17), camLook = V(0, 1.2, 0), camDir = V(-1, 0, 0);
const CUTCAM = new URLSearchParams(location.search).get('cutcam') !== '0', ghost = { on: false, pos: V(), look: V(), w: V(), l: V() };      // ghost: where the camera would be without the pull; W goes by it
let leapK = 0, runK = 0, castK = 0;      // while a skill is cast the camera swings out to the side, so what crosses between the fighters is seen across the picture
// the camera beside somebody who strikes a house, a tree or anything else that is taller than they are, with nobody near (cutcam.js): a, how far it has gone round them; k, how much of its own place it has taken; to, where that is; T, the wall
const wallAt = { a: 0, k: 0, to: null, T: null, hitT: -9, next: 0, tight: false };
function wallCam(A, B, sep, want, look, dt, may) {
  const W = wallAt, p = A.pos, tall = (q) => (q && !q.down && (q.c ? !q.c.b.prop || q.c.box[4] > 2.2 : q.p.owner && q.p.owner.hw) ? q : null);
  // the one this blow is for, or the last one struck; for a second after that it stays, also when the next blow goes for a crate beside it
  let T = tall(A.atk && A.atk.mark); if (T) W.hitT = g.now; else if (A.thing && g.now - A.thingT < 1.1 && (T = tall(A.thing))) W.hitT = A.thingT; else if (W.T && g.now - W.hitT < 1.1) T = W.T;
  const on = may && T && (!B.alive || sep >= 8.5) && ['move', 'attack', 'jump'].includes(A.state) && p.y < 3;
  const from = Math.atan2(want.x - p.x, want.z - p.z);
  if (on && (W.T !== T || g.now > W.next)) {
    // another wall, or the place is no longer good: look again. The wall that is struck may be gone by then
    // a place in the open; in a lane too narrow for that, one from which only the struck house itself is clear (a house that stands in the camera's way is not drawn)
    const open = (q) => g.room(q, 0.5) && !(stage && stage.buildings.some((b) => !b.prop && blocked(b, q, p))), clear = (q) => !!T.c && !blocked(T.c.b, q, p) && T.c.b.cols.every((k) => !k.cells.some((c) => c.alive) || Math.hypot(k.wx - q.x, k.wz - q.z) > Math.max(k.hw, k.hd) + 1.9);
    const sin = W.to === null ? 0 : Math.sin(W.to), cos = W.to === null ? 0 : Math.cos(W.to), still = W.to !== null && sin * T.n.x + cos * T.n.z > 0.1 && (W.tight ? clear : open)(V(p.x + sin * WALL, 0, p.z + cos * WALL));
    W.next = g.now + 0.3; W.T = T; if (!still) { W.tight = false; W.to = besideWall(p, T.n, want, open, from + W.a); if (W.to === null) { W.to = besideWall(p, T.n, want, clear, from + W.a); W.tight = true; } }
  }
  // the goal is the same direction by the nearest way from where the camera is, there and back
  const go = on && W.to !== null, raw = go ? W.to - from : 0, goal = raw + 2 * Math.PI * Math.round((W.a - raw) / (2 * Math.PI)), most = ROUND * dt;
  W.a += Math.max(-most, Math.min(most, (goal - W.a) * Math.min(1, dt * 14))); W.k += ((go ? 1 : 0) - W.k) * Math.min(1, dt * 6);
  if (!go && Math.abs(W.a - goal) < 0.02 && W.k < 0.02) { W.a = W.k = 0; W.to = W.T = null; return 0; }
  const D = Math.hypot(want.x - p.x, want.z - p.z), r = D + (WALL - D) * W.k, X = W.T;
  want.set(p.x + Math.sin(from + W.a) * r, want.y + (p.y + 1.9 - want.y) * W.k, p.z + Math.cos(from + W.a) * r); if (X) look.lerp(V(p.x * 0.45 + X.x * 0.55, p.y + 1.35, p.z * 0.45 + X.z * 0.55), W.k);
  return Math.max(W.k, Math.min(1, Math.abs(W.a - 2 * Math.PI * Math.round(W.a / (2 * Math.PI)))), 0.01);
}
function cameraStep(dt) {
  if (g.phase === 'select') {                                         // the hero under the cursor stands in the right half, a shrine behind
    const dist = 6.2, wide = 2 * Math.tan(15 * Math.PI / 180) * dist * camera.aspect, sh = wide * 0.295;
    if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); }
    camera.position.set(SEL_AT.x - dist, 0.86, SEL_AT.z - sh); camera.lookAt(SEL_AT.x, 0.86, SEL_AT.z - sh); return;
  }
  const A = g.P[0], B = ow && ow.on ? ow.look : g.P[1], p = A.pos, q = B.pos;      // the open world looks at the one you are fighting, or ahead of you
  const d = flat(p).sub(flat(q)), sep = d.length(); if (sep > 0.8) camDir.lerp(d.normalize(), Math.min(1, dt * (ow && ow.on && ow.swingT > 0 ? 8 : 2.5))).normalize();      // a new target in the open world: the camera comes round fast
  fx.smoke.mesh.visible = true; let want, look, fov = 50, ultShot = null; fx.near = 0; NEAR.value = 3; if (g.lit) { g.lit = false; hemi.intensity = 1.0 - 0.7 * g.dim; sun.intensity = 2.4 - 1.8 * g.dim; }
  if (g.phase === 'over' && !window.__manual) {                        // the winner, from the front, in the right half; the results are on the left
    const w = g.P.find((f) => f.state === 'win') || A, t = (performance.now() - (g.overAt || 0)) / 1000, dist = 4.6; fov = 40;
    const sh = 2 * Math.tan(20 * Math.PI / 180) * dist * camera.aspect * 0.24;
    for (let k = 0; k < 8; k++) {
      const a = w.yaw + 0.3 * Math.sin(t * 0.4) + 0.2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.7, f = V(Math.sin(a), 0, Math.cos(a)), r = V(f.z, 0, -f.x);
      want = w.pos.clone().addScaledVector(f, dist).addScaledVector(r, -sh).setY(w.pos.y + 1.3); look = w.pos.clone().addScaledVector(r, -sh).setY(w.pos.y + 1.05);
      if (clearOfStage(want, 1.2)) break;
    }
  } else if (g.cine && g.cine.t0 !== undefined && g.now < g.cine.until && (ultShot = ultCam(g.cine, g.now))) {      // an ultimate's close shots (ult.js); a change of shot is a cut, not a glide
    fx.near = ['low', 'side', 'face', 'blow'].includes(ultShot.id) ? ultShot.want.distanceTo(ultShot.look) + 1.5 : 0; NEAR.value = 1.2; want = ultShot.want; look = ultShot.look; fov = ultShot.fov; hemi.intensity = 1.15; sun.intensity = 2.2; g.lit = true; fx.smoke.mesh.visible = ultShot.id === 'back';      // no smoke between the lens and the hero; the sky goes dark for an ultimate; the hero in the close shots does not
  } else if (g.cine && g.now < g.cine.until) {
    const w = g.cine.who, a = g.now * 0.9;
    if (g.cine.wide) { hemi.intensity = 0.95; sun.intensity = 1.75; g.lit = true; }      // only the sky goes dark: with the lamps down too, twenty ultimates were specks on a black floor
    if (g.cine.wide && g.cine.t0 !== undefined && g.cine.shot !== 'line' && w !== g.cine.cast) { const q = heightCam(g.cine, g.now - g.cine.t0, (p) => clearOfStage(p, 1.8)); want = q.want; look = q.look; fov = q.fov; NEAR.value = 2.2; }
    else if (g.cine.wide) { const sh = g.cine.shot, R = sh === 'tall' ? 18 : sh === 'mid' ? 12.5 : g.cine.high ? 17 : 11; want = w.pos.clone().add(V(Math.cos(a * 0.5) * R, sh === 'tall' ? 5.6 : sh === 'mid' ? 5.8 : g.cine.high ? 9.5 : 6, Math.sin(a * 0.5) * R)); if (sh === 'line') { const f = V(Math.sin(g.cine.cast.yaw), 0, Math.cos(g.cine.cast.yaw)), m = g.cine.cast.pos.clone().lerp(w.pos, 0.6); want.copy(m).add(V(f.z, 0, -f.x).multiplyScalar(8.5)).addScaledVector(f, 1.5).setY(2.3); }      // a shot across the whole stage is seen from the side
      for (let k = 0; k < 16 && sh !== 'line' && !clearOfStage(want, 4.2); k++) { const b = a * 0.5 + (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2) * 0.22; want.set(w.pos.x + Math.cos(b) * R, want.y, w.pos.z + Math.sin(b) * R); } look = (sh === 'line' ? g.cine.cast.pos.clone().lerp(w.pos, 0.6) : w.center()).setY(sh === 'line' ? 2.2 : sh === 'tall' ? 5.3 : sh === 'mid' ? 2.4 : g.cine.high ? 3.4 : w.pos.y + 1); fov = sh === 'tall' ? 58 : sh === 'mid' || sh === 'line' ? 52 : g.cine.high ? 56 : 46; }      // tall: low, with the sky in it, for what comes from above      // the ultimate's wide shot: back far enough that its giants stay off the lens
    else { const fwd = V(Math.sin(w.yaw), 0, Math.cos(w.yaw)); want = w.center().addScaledVector(fwd, 3.4).add(V(fwd.z * 1.2, -0.3, -fwd.x * 1.2)); look = w.center().setY(w.pos.y + 1.35); fov = 36; }
  } else {
    castK += ((A.state === 'cast' || B.state === 'cast' ? 1 : 0) - castK) * Math.min(1, dt * (A.state === 'cast' || B.state === 'cast' ? 9 : 2.2));
    const side = V(camDir.z, 0, -camDir.x), back = 3.5 + Math.min(8, sep * 0.3);
    want = p.clone().addScaledVector(camDir, back).addScaledVector(side, 1.35).setY(2.0 + sep * 0.09 + p.y * 0.6);
    look = p.clone().lerp(q, 0.42).setY(1.25 + (p.y + q.y) * 0.3);
    if (ow && ow.on && !ow.tgt) { want.copy(p).addScaledVector(camDir, 5.1).addScaledVector(side, 0.85).setY(2.35 + p.y); look.copy(p).addScaledVector(camDir, -4).setY(1.35 + p.y * 0.97); }      // roaming: closer behind you, and up onto the roofs with you
    // the skill camera (Ray, round 15: "closer skill camera"): while a skill is cast it comes in to the side of the two
    // fighters, about 6.5 m from the middle of them at 7 m apart, so the caster, the target and what crosses between
    // them fill the picture. Past 18 m apart it stays out wide
    const k = castK * (sep < 18 ? 1 : Math.max(0, 1 - (sep - 18) / 6));
    if (k > 0.001) {
      const up = Math.min(5, Math.max(p.y, q.y)), mid = p.clone().lerp(q, 0.5), cw = mid.clone().addScaledVector(camDir, sep * 0.5 + 1.2 + up * 0.45).addScaledVector(side, 2.2 + sep * 0.35 + up * 0.45).setY(2.2 + sep * 0.05 + p.y * 0.6);
      want.lerp(cw, k); look.lerp(mid.setY(1.35 + (p.y + q.y) * 0.3 + Math.max(0, up - 0.4) * 0.24), k); fov = 50 - 3 * k; leapK = Math.min(1, up);
    }
    // a finisher or a clash: for half a second the camera steps in to the side of the two of them, so the blow is seen across the picture
    { const e = g.now - (g.punch ?? -9), h = e < 0 || e > 0.75 || k > 0.3 || window.__manual === 'still' ? 0 : Math.min(1, e / 0.08) * Math.min(1, (0.75 - e) / 0.35); if (h > 0) { const mid = p.clone().lerp(q, 0.5), D = 3.9 + sep * 0.35; want.lerp(mid.clone().addScaledVector(side, D * 0.86).addScaledVector(camDir, D * 0.5).setY(1.35 + p.y * 0.6), h * 0.8); look.lerp(mid.setY(1.15 + (p.y + q.y) * 0.35), h * 0.8); fov -= 6 * h; g.punchK = h; } else g.punchK = 0; }
    const r = Math.hypot(want.x, want.z); if (r > ARENA + 12) { want.x *= (ARENA + 12) / r; want.z *= (ARENA + 12) / r; }
    if (r > 19 && !STAGES[stageId].open) want.y += Math.min(2.2, (r - 19) * 0.4);                 // over the low walls at the edge
    for (const hs of houses) if (hs.alive && !hs.cell) for (let k = 0; k <= 8; k++) {   // a shrine between the camera and you: rise over its roof
      const t = k / 8, L = toHouse(hs, { x: want.x + (p.x - want.x) * t, z: want.z + (p.z - want.z) * t });
      if (Math.abs(L.x) < hs.hw + 0.8 && Math.abs(L.z) < hs.hd + 0.8) { want.y = Math.max(want.y, hs.h + 1.5 - t * 3); break; }
    }
    for (const pl of pillars) if (pl.alive) {                              // a pillar between the camera and you: step the camera round it
      const ax = p.x - want.x, az = p.z - want.z, L2 = ax * ax + az * az, t = Math.max(0, Math.min(1, ((pl.x - want.x) * ax + (pl.z - want.z) * az) / L2));
      const ox = want.x + ax * t - pl.x, oz = want.z + az * t - pl.z, d = Math.hypot(ox, oz);
      if (d < 1.6 && t < 0.97) { const k = (1.9 - d) / (d || 1) * (1 - t * 0.5); want.x += (d ? ox : -az) * k; want.z += (d ? oz : ax) * k; }
    }
  }
  // a skill has just cut a building (Ray: "Pull it back"): the camera steps back and turns until the cut and the fighters are in the picture (cutcam.js)
  let pull = 0; const shot = stage && stage.shot, base = (g.cutcam ?? CUTCAM) && shot && !ultShot && !(g.cine && g.now < g.cine.until) && g.phase !== 'over' ? pullK(shot, g.now, stage.slabs) : 0;
  if (base > 0) {
    const roam = ow && ow.on && !ow.tgt, body = (f) => [f.pos.clone().setY(f.pos.y + 1.95), f.pos.clone().setY(f.pos.y + 0.05)], me = body(A), both = roam ? me : [...me, ...body(B)], fov1 = fov + 5, mid = p.clone().lerp(q, roam ? 0 : 0.5);
    const pick = () => { const near = stage.buildings.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 45); shot.next = g.now + 0.25; let c = null; for (const two of roam ? [false] : [true, false]) if ((c = chooseSwing(shot, want, look, two ? both : me, fov1, camera.aspect, two ? mid : p, near, shot.cam ? shot.a : null))) { c.two = two; break; } return c; };
    if (shot.cam === undefined) { shot.cam = pick(); if (shot.cam) [shot.a, shot.up] = g.pullK > 0.3 ? g.pullAt : [0, 0]; }      // with both fighters, with the player alone, or (no place shows the cut and the player) no pull; a second cut goes on from where the first one left the camera
    if (shot.cam) {
      const c = shot.cam, e = Math.min(1, dt * 14), go = ROUND * dt; shot.a += Math.max(-go, Math.min(go, (c.a - shot.a) * e)); shot.up += Math.max(-5 * go, Math.min(5 * go, (c.up - shot.up) * e));
      g.pullAt = [shot.a * base, shot.up * base]; const seen = c.two ? both : me, r = pullBack(want, look, [...seen, ...cutPoints(shot, want)], fov1, camera.aspect, shot.a * base, c.two ? mid : p, shot.up * base, undefined, base);
      if (g.now >= shot.next) { shot.next = g.now + 0.1; if (base === 1 && hiddenBy(shot, r.pos, seen)) shot.cam = pick() || c; }      // a rush went through the house: look from another side
      if (!ghost.on) { ghost.on = true; ghost.pos.copy(camPos); ghost.look.copy(camLook); } ghost.w.copy(want); ghost.l.copy(look); want.copy(r.pos); look.lerp(r.look, base); fov += 5 * base; pull = base;
    }
  }
  let beside = 0;
  if (!pull) {
    const w = want.clone(), l = look.clone(), k = wallCam(A, B, sep, want, look, dt, (g.cutcam ?? CUTCAM) && !ultShot && !(g.cine && g.now < g.cine.until) && g.phase === 'fight' && !(ow && ow.on && ow.byHand > g.now - 1.5));
    if (k > 0) { if (!ghost.on) { ghost.on = true; ghost.pos.copy(camPos); ghost.look.copy(camLook); } ghost.w.copy(w); ghost.l.copy(l); beside = k; }
  } else { wallAt.a = wallAt.k = 0; wallAt.to = wallAt.T = null; }
  if (ghost.on && !pull && !beside) { ghost.w.copy(want); ghost.l.copy(look); }
  g.pullK = pull; pull = Math.max(pull, beside);
  if (g.phase === 'intro' && !window.__manual) {                       // the round opens on a sweep round the two fighters into the fighting view
    const e = Math.max(0, g.introT / INTRO) ** 2, mid = p.clone().lerp(q, 0.5), v = want.clone().sub(mid), a = e * 1.7, cs = Math.cos(a), sn = Math.sin(a);
    want.set(mid.x + (v.x * cs - v.z * sn) * (1 + 0.15 * e), want.y + 1.0 * e, mid.z + (v.x * sn + v.z * cs) * (1 + 0.15 * e));
    if (g.snapCam) { g.snapCam = false; camPos.copy(want); camLook.copy(look); }
  }
  { const id = ultShot ? ultShot.id : g.cine && g.cine.wide && g.cine.t0 !== undefined && g.now < g.cine.until ? 'wide' : null; if (id && id !== g.shotId) { camPos.copy(want); camLook.copy(look); camera.fov = fov; } g.shotId = id; }
  { const S = ultShot || (g.cine && g.now < g.cine.until) || g.phase === 'over' ? 0 : A.state === 'dash' ? 1 : A.sprint || 0; runK += (S - runK) * Math.min(1, dt * 5); if (S || runK > 0.01) { const roam = ow && ow.on && !ow.duel; fov += (roam ? 13 : 5) * runK; if (roam) { want.addScaledVector(camDir, 0.8 * runK); want.y -= 0.25 * runK; } } }      // speed: the view widens
  if (ow && ow.on && !ow.tgt && runK > 0.01) { const q = Math.min(1, runK) * 0.8 * dt; camPos.x += A.vel.x * q; camPos.z += A.vel.z * q; camLook.x += A.vel.x * q; camLook.z += A.vel.z * q; }      // carried along at speed, or a sprint would leave the camera metres behind
  { const k = Math.min(1, dt * (6 + 5 * runK + 6 * (g.punchK || 0) + 6 * pull)), m = camPos.distanceTo(want) * k; camPos.lerp(want, pull > 0 && m > 40 * dt ? k * 40 * dt / m : k); }      // toward a cut no faster than 40 m/s, or it is a jump
  if (pull > 0) { const dx = camPos.x - p.x, dz = camPos.z - p.z, d = Math.hypot(dx, dz); if (d < 3 && camPos.y < p.y + 4) { camPos.x = p.x + (d > 0.01 ? dx / d : camDir.x) * 3; camPos.z = p.z + (d > 0.01 ? dz / d : camDir.z) * 3; } }      // round the player, not through them
  camLook.lerp(look, Math.min(1, dt * (9 + 5 * runK + 2 * pull + 9 * leapK))); leapK = 0;
  // while the camera shows a cut, and on its way back, the view turns no faster than an eye can follow: a second cut or a dash through the other fighter whipped it round at up to 2000 degrees a second. Twice as fast while you are at the edge of the picture or out of it
  if (ghost.on && !(g.cine && g.now < g.cine.until)) { const d = camLook.clone().sub(camPos), L = d.length(), an = d.divideScalar(L || 1).angleTo(camDirWas), off = p.clone().setY(p.y + 1).sub(camPos).normalize().angleTo(camDirWas), most = SPIN * (off > 0.6 ? 2 : 1) * Math.PI / 180 * dt; if (an > most && an > 1e-4) { d.sub(camDirWas).multiplyScalar(most / an).add(camDirWas).normalize(); camLook.copy(camPos).addScaledVector(d, L); } }
  camDirWas.copy(camLook).sub(camPos).normalize();
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();
  camera.position.copy(camPos); camera.lookAt(camLook);
  camFwd.copy(flat(camLook).sub(flat(camPos))).normalize();
  if (ghost.on) {                                                      // the turn toward a cut is for the eyes only: W still means what it meant, until the camera is back
    ghost.pos.lerp(ghost.w, Math.min(1, dt * (6 + 5 * runK))); ghost.look.lerp(ghost.l, Math.min(1, dt * (9 + 5 * runK))); camFwd.copy(flat(ghost.look).sub(flat(ghost.pos))).normalize();
    if (!pull && (ghost.pos.distanceTo(camPos) < 0.2 || (g.cine && g.now < g.cine.until) || g.phase !== 'fight')) ghost.on = false;
  }
  if (ow && ow.on && !ow.tgt) camFwd.set(Math.sin(ow.yaw), 0, Math.cos(ow.yaw));      // roaming with no enemy: W is straight ahead, not toward the point the camera looks at from its place at your shoulder
  sun.target.position.set(0, 0, 0); if (ow && ow.on) ow.light(sun);
  fx.applyShake(camera); camera.position.y = Math.max(camera.position.y, 0.32); camera.rotateZ((Math.random() * 2 - 1) * Math.min(1, fx.shake) ** 2 * 0.05);      // the shake turns the camera too, by the square of its strength
}

// ───────── the HUD ─────────
const DUMMY = ['stands', 'guards', 'fights back'];
const SLOTS = [['u', 'U'], ['su', 'S+U'], ['i', 'I'], ['si', 'S+I'], ['wo', 'O'], ['mode', 'S+O'], ['ult', 'P']];
function hudNames() {
  g.P.forEach((f, i) => {
    $(i ? 'sideB' : 'sideA').style.setProperty('--c', f.hero.color);
    const img = $('pf' + i); img.style.visibility = 'visible'; img.onerror = () => { img.style.visibility = 'hidden'; }; setFace(img, f.hero.id, heroImg(f.hero.id));
    $('nm' + i).textContent = f.hero.name; $('tt' + i).textContent = f.hero.title;
    $('hp' + i).style.background = `linear-gradient(90deg, ${f.hero.color}, ${f.hero.colorHi})`;
    $('combo' + i).style.setProperty('--c', f.hero.colorHi);
  });
  $('rnd').textContent = g.training ? 'TRAINING · DUMMY ' + DUMMY[g.dummyMode].toUpperCase() : g.wins[0] === 1 && g.wins[1] === 1 ? 'FINAL ROUND' : 'ROUND ' + g.round;
  $('slots').style.setProperty('--c', g.P[0].hero.color);
  $('slots').innerHTML = SLOTS.map(([s, k]) => { const sk = g.P[0].hero.skills[s]; return sk ? `<div class="slot" id="s_${s}" title="${sk.desc.replace(/"/g, '&quot;')}"><em>${k}</em><b>${sk.name}</b><span>${s === 'ult' ? 'full bar' : +cdOf(s, sk).toFixed(1) + ' s'} · ${sk.kind}</span><s></s><u></u></div>` : ''; }).join('');
  $('hint').innerHTML = '<b>Tab</b> keys &nbsp; <b>Esc</b> pause &nbsp; <b>M</b> sound' + (g.training ? ' &nbsp; <b>T</b> dummy' : '');
}
const pool = [];
function hud() {
  if (g.phase === 'select' || !g.P.length) return;
  const me = g.P[0], fighting = g.phase === 'fight';
  g.P.forEach((f, i) => {
    const pct = Math.max(0, f.hp / f.hpMax * 100);
    $('hp' + i).style.width = pct + '%'; $('gh' + i).style.width = pct + '%'; $('hb' + i).classList.toggle('low', pct < 25 && f.alive);      // the white bar behind follows late: the health just lost
    $('en' + i).style.width = f.en / f.enMax * 100 + '%'; $('en' + i).classList.toggle('full', f.en >= ULT_COST);
    const tags = [];
    if (f.buff) tags.push(['POWER ' + Math.max(1, Math.ceil(f.buff.until - g.now)), '#ffe066']);
    if (f.burn) tags.push(['BURN', '#ff8a3c']);
    if (f.frozenT > 0) tags.push(['FROZEN', '#9fe0ff']);
    if (f.slowT > 0) tags.push(['SLOW', '#b9a0ff']);
    if (f.armor > 0) tags.push(['ARMOR', '#d0d6e0']);
    if (f.state === 'hurt' && f.stunT > 0.6 && f.frozenT <= 0) tags.push(['STUN', '#ffe9a8']);
    const html = tags.map(([t, c]) => `<span style="--t:${c}">${t}</span>`).join('');
    if (html !== f.hudTags) { f.hudTags = html; $('tg' + i).innerHTML = html; }
    const c = f.combo, el = $('combo' + i);
    if (c > 1 && c !== f.hudCombo) { el.innerHTML = `<b>${c}<small>HITS</small></b><span>${Math.round(f.comboDmg || 0)} damage</span>`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    el.style.opacity = c > 1 ? 1 : 0; f.hudCombo = c;
  });
  if (g.winsShown !== g.wins.join()) { g.winsShown = g.wins.join(); for (const i of [0, 1]) $('w' + i).innerHTML = [0, 1].map((k) => `<s class="${g.wins[i] > k ? 'on' : ''}"></s>`).join(''); }      // the round pips, as soon as a round is won
  $('clk').textContent = g.phase === 'over' ? '' : g.training ? '∞' : Math.max(0, Math.ceil(g.clock)); $('clock').classList.toggle('late', !g.training && g.clock < 10.5);
  for (const [s] of SLOTS) { const el = $('s_' + s); if (!el) continue; const sk = me.hero.skills[s], cd = Math.max(0, me.cds[s] || 0), cost = s === 'ult' ? ULT_COST : 0; el.classList.toggle('no', me.en < cost || cd > 0.05); el.lastChild.style.height = Math.min(100, cd / cdOf(s, sk) * 100) + '%'; el.children[3].textContent = cd > 0.05 ? cd.toFixed(1) : ''; if (el._cd > 0.05 && cd <= 0.05) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready'); if (!g.botP1) snd.play('ready'); } el._cd = cd; }
  const full = me.en >= ULT_COST;
  $('ultcue').classList.toggle('on', full && fighting && !g.botP1);
  if (full && !me.wasFull && fighting && !g.botP1) snd.play('full');
  me.wasFull = full;
  if (!g.botP1) {                                                      // a red edge when you are struck, and while your health is low
    if (me.hp < (me.hudHp ?? me.hp) - 0.5) g.vigT = 0.3;
    me.hudHp = me.hp; g.vigT = Math.max(0, (g.vigT || 0) - 1 / 60);
    const low = me.alive && me.hp < me.hpMax * 0.25 ? 0.3 + 0.14 * Math.sin(performance.now() / 170) : 0;
    $('vig').style.opacity = Math.max(low, g.vigT * 1.8).toFixed(2);
  }
  for (const el of pool) el.style.display = 'none';
  g.texts = g.texts.filter((t) => (t.t += 1 / 60) < 0.8);
  g.texts.slice(-14).forEach((t, i) => {
    const el = pool[i] || (pool[i] = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'num' })));
    const v = t.p.clone().setY(t.p.y + t.t * 1.4).project(camera); if (v.z > 1) return;
    el.style.display = 'block'; el.textContent = t.str; el.style.color = t.color; el.style.fontSize = (t.big ? 30 : 20) + 'px'; el.style.opacity = 1 - (t.t / 0.8) ** 3;
    el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
  });
}

// ───────── panels: pause, results, a line of news ─────────
function showPanel(id, shade = false) {
  for (const p of ['pause', 'over']) $(p).classList.toggle('show', p === id);
  $('shade').classList.toggle('show', !!id && shade);
}
let toastT = 0;
function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1500); }
function syncSound() { $('sndbtn').textContent = snd.vol.muted ? 'Sound off' : 'Sound on'; $('vsfx').value = snd.vol.sfx; $('vmus').value = snd.vol.music; $('pics').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === PIC.mode)); $('picnote').textContent = PIC.mode === 'auto' ? ['full sharpness now', 'softened one step', 'softened two steps', 'softest'][PIC.level] : ''; }
function setPause(on) {
  if (g.paused === on) return;
  g.paused = on; held.clear(); pressed.clear(); snd.play('pause'); syncSound();
  if (on) $('pausesub').textContent = g.training ? 'Training' : `Round ${g.round}  ·  ${g.wins[0]} – ${g.wins[1]}  ·  ${g.diff} bot`;
  else $('help').classList.remove('show');
  showPanel(on ? 'pause' : null, true);
}
function showOver(w) {
  const [A, B] = g.P, S = g.stats, win = g.P[w];
  $('ovwin').textContent = win.hero.name + ' wins'; $('ovwin').style.color = win.hero.colorHi;
  $('ovsub').textContent = `${g.wins[0]} – ${g.wins[1]}  ·  ${g.diff} bot  ·  ${Math.round(g.matchT)} s of fighting`;
  const rows = [['DAMAGE', 'dmg'], ['HITS', 'hits'], ['BEST COMBO', 'best'], ['PERFECT GUARDS', 'perfect'], ['SKILLS', 'skills']];
  $('ovtab').innerHTML = `<tr><th style="color:${A.hero.colorHi}">${A.hero.name}</th><th></th><th style="color:${B.hero.colorHi}">${B.hero.name}</th></tr>`
    + rows.map(([lab, k]) => { const a = Math.round(S[0][k]), b = Math.round(S[1][k]); return `<tr><td class="${a > b ? 'best' : ''}">${a}</td><td>${lab}</td><td class="${b > a ? 'best' : ''}">${b}</td></tr>`; }).join('');
  g.overAt = performance.now(); $('vig').style.opacity = 0; $('rnd').textContent = 'MATCH OVER'; $('over').style.setProperty('--c', win.hero.color);
  $('hud').classList.add('done'); showPanel('over'); snd.music('menu'); snd.play(w === 0 || g.botP1 ? 'win' : 'lose');
}

// ───────── hero select: the grid on the left, the hero under the cursor standing on the right ─────────
const SEL_AT = V(13, 0, 0), COLS = 10;
const sel = { cur: 0, pick: [], mode: 'versus', fig: null, figs: new Map(), id: null, cheerT: 0, t: 0, tiles: [] };
try { const o = JSON.parse(localStorage.getItem('sw3d_opts') || '{}'); if (o.mode) sel.mode = o.mode; if (o.diff && !Q.get('diff')) g.diff = o.diff; if (HEROES[o.last]) sel.cur = DATA.heroes.findIndex((h) => h.id === o.last); } catch (e) { /* private mode: defaults */ }
const saveOpts = (last) => { try { const o = JSON.parse(localStorage.getItem('sw3d_opts') || '{}'); localStorage.setItem('sw3d_opts', JSON.stringify(Object.assign(o, { mode: sel.mode, diff: g.diff, stage: stageId }, last ? { last } : {}))); } catch (e) { /* private mode */ } };
// the heroes offered on this stage, as places in the grid
const rosterIdx = () => DATA.heroes.map((h, i) => i).filter((i) => inRoster(DATA.heroes[i]));
function selNav(d) { const ok = rosterIdx(), at = Math.max(0, ok.indexOf(sel.cur)), cols = ok.length < 20 ? 6 : COLS, to = Math.abs(d) === 1 ? at + d : d < 0 ? (at >= cols ? at - cols : at) : Math.min(ok.length - 1, at + cols); selMove(ok[Math.max(0, Math.min(ok.length - 1, to))]); }
function setStage(id, quiet) {
  if (!STAGES[id]) return; const changed = id !== stageId; stageId = id;
  $('grid').classList.toggle('few', rosterIdx().length < 20); sel.tiles.forEach((b, i) => { b.style.display = inRoster(DATA.heroes[i]) ? '' : 'none'; });
  $('stages').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.s === id)); $('stagenote').textContent = STAGES[id].note;
  if (sel.pick.length && !inRoster(HEROES[sel.pick[0]])) { sel.pick = []; sel.tiles.forEach((t) => t.classList.remove('p1')); }
  if (!inRoster(DATA.heroes[sel.cur])) selMove(rosterIdx()[0], true);
  if (changed && g.phase === 'select') { buildStage(); if (!quiet) snd.play('tick'); saveOpts(); }
}
// the way the hero stands on the select screen: the turn at which its own weapon, arms and shoulder pieces are off its face
// (three points of the face, seen from the select camera, over the whole swing of the body to and fro)
function clearTurn(f) {
  if (f.turn !== undefined || !f.b || !f.b.head) return f.turn ?? 0.3;
  const eye = V(SEL_AT.x - 6.2, 0.86, SEL_AT.z - 12.4 * Math.tan(Math.PI / 12) * 1.78 * 0.295), ray = new THREE.Raycaster(), things = [], N = {}, ofHead = (o) => { for (; o; o = o.parent) if (o === f.b.head) return true; return false; };
  f.root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.visible && o.geometry && o.material.side !== THREE.BackSide && !ofHead(o)) things.push(o); });
  const hidden = (k) => {
    if (N[k] !== undefined) return N[k]; N[k] = 0; f.root.rotation.y = -Math.PI / 2 + k * 0.3; f.root.updateMatrixWorld(true);
    const arm = ['_l', '_r'].flatMap((s) => { const P = ['upperarm', 'forearm', 'hand'].map((n) => f.b[n + s] && f.b[n + s].getWorldPosition(V())); return P.every(Boolean) ? [P[1], P[2], P[1].clone().lerp(P[2], 0.5), P[0].clone().lerp(P[1], 0.6)] : []; });
    for (const [x, y] of [[-0.035, 0.12], [0.035, 0.12], [0, 0.05]]) { const p = f.b.head.localToWorld(V(x, y, 0.1)), d = p.clone().sub(eye), L = d.length(); d.normalize(); ray.set(eye, d); ray.near = L - 1.8; ray.far = L - 0.03; if (ray.intersectObjects(things, false).length || arm.some((q) => { const w = q.clone().sub(eye), a = w.dot(d); return a < L - 0.04 && w.addScaledVector(d, -a).length() < 0.07; })) N[k]++; }
    return N[k];
  };
  let best = 1, low = 99; for (const c of [1, 0, 2, -1, -2, 3]) { const n = hidden(c - 1) + 2 * hidden(c) + hidden(c + 1); if (n < low) { low = n; best = c; } }
  f.turnHid = low; return (f.turn = best * 0.3);
}
function selPreview(id) {
  if (sel.fig) { scene.remove(sel.fig.root); sel.fig = null; }
  sel.id = id; if (!id) return;
  let f = sel.figs.get(id);
  if (!f) { f = makeFigure(HEROES[id]); sel.figs.set(id, f); if (sel.figs.size > 14) { const old = sel.figs.keys().next().value; if (sel.figs.get(old).dispose) sel.figs.get(old).dispose(); sel.figs.delete(old); } }
  f.plant = 'slide'; f.root.position.copy(SEL_AT); f.snap(f.stance); f.update(0.016); f.root.rotation.y = -Math.PI / 2 + clearTurn(f); if (f.setExpr) f.setExpr('calm');
  scene.add(f.root); sel.fig = f; if (SIGNED && f.b) f.sign ||= new Sign(HEROES[id], f, fx);
}
function selStep(dt) {
  const f = sel.fig; if (!f) return;
  sel.t += dt; sel.cheerT -= dt;
  f.setPose(sel.cheerT > 0 ? (f.win || 'win') : f.stance, 9); if (f.setExpr) f.setExpr(sel.cheerT > 0 ? 'smile' : 'calm'); if (f.blink) { sel.blinkT = (sel.blinkT ?? 2) - dt; f.blink(sel.blinkT > 0 && sel.blinkT < 0.11); if (sel.blinkT <= 0) sel.blinkT = 2.2 + Math.random() * 3.2; }
  f.root.rotation.y = -Math.PI / 2 + (f.turn ?? 0.3) + 0.32 * Math.sin(sel.t * 0.5); f.update(dt); if (f.sign) f.sign.update(dt, sel.cheerT > 0, 0, camera.position);
}
function selCard(id) {
  const h = HEROES[id], k = h.skills, card = $('card'), p1 = sel.pick.length ? HEROES[sel.pick[0]] : null;
  card.style.setProperty('--c', h.color); card.style.setProperty('--h', h.colorHi);
  $('cvs').innerHTML = p1 ? `<b style="color:${p1.colorHi}">${p1.name.toUpperCase()}</b> &nbsp;VS` : sel.mode === 'watch' ? 'FIRST FIGHTER' : 'PLAYER 1';
  $('cname').textContent = h.name; $('ctitle').textContent = h.title;
  { const big = fullArt(id), im = $('cport'); im.style.display = big ? 'block' : 'none'; if (big) im.src = big; }
  const wp = h.weapon && h.weapon !== 'none' ? h.weapon : h.melee;
  $('cchips').innerHTML = [h.element, wp].filter(Boolean).map((x) => `<span>${String(x).toUpperCase()}</span>`).join('');
  $('cskills').innerHTML = [['u', 'U'], ['su', 'S+U'], ['i', 'I'], ['si', 'S+I'], ['wo', 'O'], ['mode', 'S+O']].filter(([s]) => k[s]).map(([s, key]) => `<div><em>${key}</em>${k[s].name}<span>${k[s].kind}</span></div>`).join('')
    + (k.ult ? `<div class="ult"><em>P</em>${k.ult.name}<span>ultimate${h.ult && h.ult.theme ? ' · ' + h.ult.theme : ''}</span></div>` : '');
}
function selSay() {
  const p1 = sel.pick.length ? HEROES[sel.pick[0]] : null;
  $('pickline').innerHTML = p1 ? `<b>${p1.name}</b> against… choose the opponent, or <b>R</b> for a random one` : sel.mode === 'training' ? 'Training: choose your hero, then a sparring partner' : sel.mode === 'watch' ? 'Watch: choose two fighters and the bots play' : 'Choose your hero';
  $('modes').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === sel.mode));
  $('diffs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.d === g.diff));
  $('rand').textContent = p1 ? 'Random opponent' : 'Random hero';
}
function selMove(i, quiet) {
  i = Math.max(0, Math.min(DATA.heroes.length - 1, i));
  const id = DATA.heroes[i].id; if (i === sel.cur && sel.id === id) return;
  sel.cur = i; sel.tiles.forEach((b, k) => b.classList.toggle('cur', k === i));
  clearTimeout(sel.due); if (sel.figs.has(id) || window.__manual) selPreview(id); else sel.due = setTimeout(() => { if (g.phase === 'select' && DATA.heroes[sel.cur].id === id) selPreview(id); }, 90);      // a body never shown before is made only once the cursor rests: sweeping across the grid built every hero on the way
  selCard(id); if (!quiet) snd.play('tick');
}
function selConfirm(id = DATA.heroes[sel.cur].id) {
  snd.play('pick', { p: sel.pick.length ? 1.25 : 1 }); sel.cheerT = 0.9;
  sel.pick.push(id);
  if (sel.pick.length === 2 || (STAGES[stageId].open && sel.mode !== 'training')) {      // the open world takes one hero
    const [a, b] = sel.pick; sel.pick = []; sel.tiles.forEach((t) => t.classList.remove('p1'));
    saveOpts(a);
    startMatch(a, b, { diff: g.diff, botP1: sel.mode === 'watch', dummy: sel.mode === 'training', training: sel.mode === 'training' });
  } else { sel.tiles[DATA.heroes.findIndex((h) => h.id === id)].classList.add('p1'); selSay(); selCard(DATA.heroes[sel.cur].id); }
}
function selRandom() { const ok = rosterIdx(), i = ok[Math.random() * ok.length | 0]; selMove(i, true); selConfirm(DATA.heroes[i].id); }
function selBack() { if (!sel.pick.length) return; sel.pick = []; sel.tiles.forEach((t) => t.classList.remove('p1')); snd.play('back'); selSay(); selCard(DATA.heroes[sel.cur].id); }
// a hero the 2D game has no roster picture for gets one taken of their 3D figure (Convergence, Itsuki awakened)
const PORT = {}, heroImg = (id) => PORT[id] || faceArt(id);
function snapPortrait(id) {
  const f = makeFigure(HEROES[id]), ps = new THREE.Scene(), pc = new THREE.PerspectiveCamera(20, 1, 0.1, 20), cvs = renderer.domElement, pr = renderer.getPixelRatio(), S = Math.min(cvs.width, cvs.height, 320);
  ps.background = new THREE.Color(HEROES[id].color).multiplyScalar(0.2); ps.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.3));
  const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(-2, 3, 4); ps.add(dl);
  f.plant = 'stand'; f.root.rotation.y = 0.4; f.snap(f.stance); ps.add(f.root); f.update(0.016); pc.position.set(0.2, 1.52, 3.0); pc.lookAt(0, 1.4, 0);
  renderer.setRenderTarget(null); renderer.setViewport(0, 0, S / pr, S / pr); renderer.render(ps, pc);
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; cv.getContext('2d').drawImage(cvs, 0, cvs.height - S, S, S, 0, 0, 128, 128);
  renderer.setViewport(0, 0, cvs.width / pr, cvs.height / pr);
  return cv.toDataURL('image/jpeg', 0.86);
}
function buildSelect() {
  const grid = $('grid');
  grid.innerHTML = DATA.heroes.map((h, i) => `<button data-i="${i}" style="--c:${h.color};--h:${h.colorHi};background-image:linear-gradient(180deg, transparent 42%, rgba(8,10,18,.94)), url(${fullArt(h.id) || pixelArt(h.id)})${HD.has(h.id) ? ';image-rendering:auto' : ''}"><b>${h.name}</b><span>${h.element}</span></button>`).join('');
  sel.tiles = [...grid.querySelectorAll('button')];
  DATA.heroes.forEach((h, i) => { const im = new Image(); im.onerror = () => { try { PORT[h.id] = snapPortrait(h.id); sel.tiles[i].style.backgroundImage = `linear-gradient(180deg, transparent 42%, rgba(8,10,18,.94)), url(${PORT[h.id]})`; } catch (e) { /* no picture: the tile stays plain */ } }; im.src = fullArt(h.id) || pixelArt(h.id); });
  grid.onmouseover = (e) => { const b = e.target.closest('button'); if (b) selMove(+b.dataset.i); };
  grid.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; selMove(+b.dataset.i, true); selConfirm(); };
  $('modes').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sel.mode = b.dataset.m; snd.play('tick'); selSay(); selCard(DATA.heroes[sel.cur].id); };
  $('diffs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; g.diff = b.dataset.d; snd.play('tick'); selSay(); };
  $('stages').onclick = (e) => { const b = e.target.closest('button'); if (b) setStage(b.dataset.s); };
  setStage(stageId, true);
  $('rand').onclick = selRandom;
  $('sndbtn').onclick = () => { snd.mute(); syncSound(); };
  $('vsfx').oninput = (e) => { snd.setVol('sfx', +e.target.value); snd.play('hit', { gap: 0.1 }); };
  $('vmus').oninput = (e) => snd.setVol('music', +e.target.value);
  $('pics').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pictureMode(b.dataset.p); snd.play('tick'); syncSound(); };
  $('pResume').onclick = () => setPause(false); $('pRestart').onclick = rematch; $('pQuit').onclick = showSelect; $('pKeys').onclick = () => $('help').classList.toggle('show');
  $('oAgain').onclick = rematch; $('oNext').onclick = nextFoe; $('oSel').onclick = showSelect;
  addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.blur(); });      // or Space and Enter would press the last button again
  addEventListener('keydown', (e) => { if (!e.repeat || g.phase === 'select') menuKey(e.code, e.shiftKey); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !window.__manual && g.phase === 'fight' && !g.botP1) setPause(true); });
  syncSound(); selSay();
}
// every key that is not a fighting key, from the keyboard or a gamepad
function menuKey(c, shift) {
  if (c === 'KeyM') { toast(snd.mute() ? 'Sound off' : 'Sound on'); syncSound(); return; }
  if (c === 'Tab' || c === 'F1') { $('help').classList.toggle('show'); return; }
  if (g.phase === 'select') {
    if (c === 'ArrowLeft' || c === 'KeyA') selNav(-1); else if (c === 'ArrowRight' || c === 'KeyD') selNav(1);
    else if (c === 'ArrowUp' || c === 'KeyW') selNav(-COLS); else if (c === 'ArrowDown' || c === 'KeyS') selNav(COLS);
    else if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3' || c === 'Digit4') setStage(Object.keys(STAGES)[+c.slice(5) - 1]);
    else if (c === 'Enter' || c === 'Space' || c === 'KeyJ') selConfirm(); else if (c === 'KeyR') selRandom(); else if (c === 'Backspace' || c === 'Escape' || c === 'KeyL') selBack();
    return;
  }
  if (g.phase === 'over') { if (c === 'Enter' || c === 'Escape') showSelect(); else if (c === 'KeyR' || c === 'Space') rematch(); else if (c === 'KeyN') nextFoe(); return; }
  if (g.paused) { if (c === 'Escape') setPause(false); else if (c === 'KeyR') rematch(); else if (c === 'KeyQ') showSelect(); return; }
  if (c === 'Escape' && (g.phase === 'intro' || g.phase === 'fight')) setPause(true);
  else if (c === 'KeyR' && shift && g.heroes) rematch();
  else if (c === 'KeyT' && g.training) { g.dummyMode = (g.dummyMode + 1) % 3; toast('Dummy ' + DUMMY[g.dummyMode]); $('rnd').textContent = 'TRAINING · DUMMY ' + DUMMY[g.dummyMode].toUpperCase(); }
}
function showSelect() {
  g.phase = 'select'; g.paused = false; clearFighters(); showPanel(null); $('help').classList.remove('show');
  $('select').style.display = 'flex'; $('hud').style.display = 'none'; $('banner').classList.remove('show'); $('vig').style.opacity = 0; document.body.classList.remove('cine');
  if (window.__manual) return;                                        // a test: no preview figure, no music
  for (const t of g.timers) { try { t.done && t.done(); } catch (e) { /* its fighter is gone */ } }
  g.timers = []; fx.clear(); g.cine = null; g.slip = null; g.timeScale = 1; g.freeze = 0; g.sky(0); g.dim = 0.01; g.skyStep(1); buildStage();
  snd.music('menu'); const id = DATA.heroes[sel.cur].id; sel.tiles.forEach((b, k) => b.classList.toggle('cur', k === sel.cur)); selPreview(id); selCard(id); selSay();
}

// ───────── a gamepad plays as the keyboard does: its buttons press the same keys ─────────
const PAD = [[0, 'Space'], [2, 'KeyJ'], [1, 'KeyL'], [3, 'KeyU'], [5, 'KeyI'], [7, 'KeyO'], [4, 'ShiftLeft'], [6, 'KeyE'], [8, 'KeyP'], [11, 'KeyP'], [9, 'Escape'], [12, 'KeyW'], [13, 'KeyS'], [14, 'KeyA'], [15, 'KeyD']];
const padHeld = new Set();
function padPoll() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [], gp = [...list].find((p) => p && p.connected);
  const on = new Set();
  if (gp) {
    for (const [b, code] of PAD) if (gp.buttons[b] && gp.buttons[b].pressed) on.add(code);
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if (y < -0.45) on.add('KeyW'); if (y > 0.45) on.add('KeyS'); if (x < -0.45) on.add('KeyA'); if (x > 0.45) on.add('KeyD');
  }
  for (const c of on) if (!padHeld.has(c)) { padHeld.add(c); held.add(c); pressed.add(c); snd.wake(); menuKey(c, on.has('ShiftLeft')); }
  for (const c of [...padHeld]) if (!on.has(c)) { padHeld.delete(c); held.delete(c); }
}

// ?perf: frames a second, the physics step and the town's debris, in a corner (branch sw3d-stages)
const PERF = Q.has('perf') ? document.body.appendChild(Object.assign(document.createElement('div'), { id: 'perf', style: 'position:fixed;left:8px;bottom:8px;z-index:9;font:12px/1.4 monospace;background:rgba(0,0,0,.65);color:#9f9;padding:4px 8px;white-space:pre;pointer-events:none' })) : null;
const perfLog = { n: 0, sum: 0, worst: 0, phys: 0, physMax: 0, stageMax: 0, awakeMax: 0, calls: 0, tris: 0, all: { frames: 0, sum: 0, worst: 0, physMax: 0, stageMax: 0, awakeMax: 0, over16: 0, over33: 0 } };
if (PERF) renderer.info.autoReset = false;
function perf(real) {
  const L = perfLog, ms = real * 1000, st = stage ? stage.stats() : null, awake = (st ? st.awake : 0) + pieces.reduce((n, p) => n + (p.st > 1 || p.body.isSleeping() ? 0 : 1), 0), A = L.all;
  L.n++; L.sum += ms; L.worst = Math.max(L.worst, ms); L.phys += g.physMs || 0; L.physMax = Math.max(L.physMax, g.physMs || 0); L.stageMax = Math.max(L.stageMax, g.stageMs || 0); L.awakeMax = Math.max(L.awakeMax, awake);
  L.calls = renderer.info.render.calls; L.tris = renderer.info.render.triangles; renderer.info.reset();
  A.frames++; A.sum += ms; A.worst = Math.max(A.worst, ms); A.physMax = Math.max(A.physMax, g.physMs || 0); A.stageMax = Math.max(A.stageMax, g.stageMs || 0); A.awakeMax = Math.max(A.awakeMax, awake); if (ms > 16.9) A.over16++; if (ms > 33.5) A.over33++;
  if (L.n < 30) return;
  PERF.textContent = `${(1000 * L.n / L.sum).toFixed(0)} fps   worst frame ${L.worst.toFixed(1)} ms\nphysics ${(L.phys / L.n).toFixed(1)} ms (max ${L.physMax.toFixed(1)})   debris step max ${L.stageMax.toFixed(1)} ms\nawake ${awake} (max ${L.awakeMax})` + (st ? `   bodies ${st.phys}  flying ${st.fly}  going ${st.going}\ncells ${st.standing}/${st.cells}  buildings ${st.buildings}` : '') + `\ndraw calls ${L.calls}   triangles ${(L.tris / 1000).toFixed(0)}k`;
  L.n = 0; L.sum = 0; L.worst = 0; L.phys = 0; L.physMax = 0; L.stageMax = 0; L.awakeMax = 0;
}

// ───────── the loop ─────────
let last = performance.now(), acc = 0;
// every shader built ahead of the fight (warm.js); ?cold leaves it out
const WARM = Q.has('cold') || !HAS_KIT ? null : new Warm({ g, scene, fx, renderer, composer, camera, HEROES, figure: (h) => { fineness(0.5); try { return makeFigure(h); } finally { fineness(1); } }, copy: (h) => { fineness(0.5); try { return g.copy(h); } finally { fineness(1); } } });
function frame(now) {
  requestAnimationFrame(frame);      // asked for first: an error further down costs this one frame. It used to be the last line, and one error stopped the picture for good
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  if (!window.__manual) {
    padPoll();
    if (g.paused) pressed.clear();
    else { acc += real; let n = 0; while (acc >= 1 / 60 && n < 4) { acc -= 1 / 60; n++; tick(1 / 60 * (g.slowT > 0 && g.phase === 'fight' ? 0.35 : g.timeScale)); } g.slowT = (g.slowT || 0) - real; cameraStep(real); }
    // things made ahead: a few milliseconds' worth a frame (small jobs go together, a big one alone)
    if (JOBS.length && !g.paused) { const T = performance.now(); try { do JOBS.shift()(); while (JOBS.length && performance.now() - T < 5); } catch (e) { console.error('a job made ahead failed', e); } } else if (WARM && !WARM.done && !g.paused) WARM.step();
    draw(); hud(); if (ow && ow.on) ow.hud(); pictureAuto(real); if (PERF) perf(real);
  }
}
buildSelect(); buildStage();
window.__sw = { clearTurn, SEL_AT, warm: WARM,
  POSES, strikeReach,
  g, HEROES, start: startMatch, kit: HAS_KIT, kitParts, renderer, snd, sel, menuKey, padPoll, showSelect, setStage, STAGES, ROSTER12, camera, camFwd, scene,
  get stage() { return stage; }, get stageId() { return stageId; }, get ow() { return ow; }, perfLog, composer, bloom, sun, PIC, setPicture, pictureMode, pictureAuto,
  // n whole frames (tick, camera, draw) at the picture level now set: for measuring what a level costs
  raw(n = 1) { window.__manual = true; if (g.phase === 'intro') { g.introT = 0; g.phase = 'fight'; } for (let i = 0; i < n; i++) { const t0 = performance.now(); tick(1 / 60 * g.timeScale); cameraStep(1 / 60); g.tickMs = performance.now() - t0; draw(); g.drawMs = performance.now() - t0 - g.tickMs; } },
  // n ticks without drawing, calling fn(i) after each: for measuring a step at a time
  steps(n, fn) { window.__manual = true; fullPicture(); if (g.phase === 'intro') { g.introT = 0; g.phase = 'fight'; } for (let i = 0; i < n; i++) { tick(1 / 60 * g.timeScale); cameraStep(1 / 60); if (fn) fn(i); } },
  // a still from a free camera, for stage pictures: from p, looking at q
  async view(p, q, fov = 50, name = 'view') { window.__manual = true; fullPicture(); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...p); camera.lookAt(...q); camera.updateMatrixWorld(); for (const P of [fx.glow, fx.flakes, fx.sparks, fx.smoke]) P.update(0, camera); for (const f of g.P || []) if (f && f.sign) f.sign.place(camera.position); draw(); return name ? this.save(name) : 0; },      // the particles turn to the camera of this picture: they stood edge-on, still facing the game's own
  advance(sec, fight = true) { window.__manual = true; fullPicture(); if (fight && g.phase === 'intro') { g.introT = 0; g.phase = 'fight'; } const n = Math.round(sec * 60); const t0 = performance.now(); for (let i = 0; i < n; i++) { tick(1 / 60 * g.timeScale); cameraStep(1 / 60); } g.tickMs = performance.now() - t0; draw(); g.drawMs = performance.now() - t0 - g.tickMs; hud(); return n; },
  // a still of one skill: the hero casts it at a standing dummy 7 m away and the picture is taken `at` seconds in
  async still(id, slot, at = 0.6, name, close = false) { startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); this.advance(0.3); const A = g.P[0]; A.en = 300; A.pos.set(-3.5, 0, 0); g.P[1].pos.set(3.5, 0, 0); this.advance(0.1); if (slot === 'j') { for (let k = 0; k < 4; k++) { this.tap('KeyJ'); this.advance(0.16); } } else A.trySkill(slot); this.advance(at); if (close) { const f = V(Math.sin(A.yaw), 0, Math.cos(A.yaw)); camera.fov = 40; camera.updateProjectionMatrix(); camera.position.copy(A.pos).addScaledVector(f, 3.0).add(V(f.z * 2.6, 1.5, -f.x * 2.6)); camera.lookAt(A.pos.clone().setY(A.pos.y + 1.0)); draw(); } return this.save(name || id + '_' + slot); },
  // one hero's review set: look, melee, four skills and the ultimate, saved as r_<id>_0 .. r_<id>_7
  async review(id) {
    { const cv = renderer.domElement; if (Math.abs(cv.width / cv.height - 16 / 9) > 0.03) throw new Error('review stills need a 16:9 page (resize the pane to 1280x720 first), got ' + cv.width + 'x' + cv.height); }      // round 13's first sheets were shot in a portrait pane and squashed
    const T = { shot: 0.3, rush: 0.22, rise: 0.42, strike: 0.8, pillar: 0.55, wave: 0.5, beam: 0.42, area: 0.3, field: 1.2, summon: 0.6, hold: 0.6, pull: 0.3, blink: 0.3, counter: 0.4, buff: 0.4 }, k = HEROES[id].skills, out = [];
    await this.lineup([id], 'r_' + id + '_0'); camera.fov = 50; camera.updateProjectionMatrix();
    await this.meleeStill(id);
    let n = 2; for (const s of ['u', 'su', 'i', 'si', 'wo']) { if (!k[s] || n > 5) continue; await this.still(id, s, T[k[s].kind] || 0.4, 'r_' + id + '_' + n); out.push(s + ':' + k[s].kind); n++; }
    await this.still(id, 'ult', 2.4, 'r_' + id + '_6'); await this.still(id, 'ult', 3.95, 'r_' + id + '_7'); return out.join(' ');
  },
  // the melee panel of the review sheet alone: the fourth blow of J J J J, six frames into its contact
  async meleeStill(id) {
    startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); this.advance(0.3); g.P[0].pos.set(-1.6, 0, 0); g.P[1].pos.set(1.6, 0, 0); this.advance(0.1); { let k = 0; this.tap('KeyJ'); for (let i = 0; i < 300; i++) { this.advance(1 / 60); const a = g.P[0].atk; if (!a) { if (i > 40) break; continue; } if (a.i < 3 && !a.queued && a.t > 0.02) this.tap('KeyJ'); if (a.i >= 3 && a.hitDone && ++k >= 6) break; } } return this.save('r_' + id + '_1');      // round 26: the still is taken six frames into the fourth blow's contact, whatever the combo's timing (it was a fixed 0.63 s, which caught the third blow)
  },
  // heroes standing in a row, close up: to judge the figures
  async lineup(ids, name = 'lineup', pose = 'idle', expr = null, close = false, turn = 0) {
    window.__manual = true; fullPicture(); showSelect(); selPreview(null); $('select').style.display = 'none'; buildStage(); for (const t of g.timers) { try { t.done && t.done(); } catch (e) { /* gone */ } } g.timers = []; fx.clear(); g.sky(0); g.dim = 0.01; g.skyStep(1); const figs = ids.map((id, i) => { const f = makeFigure(HEROES[id]); f.root.position.set((i - (ids.length - 1) / 2) * (close ? 0.55 : 1.15), 0, 0); f.root.rotation.y = pose === 'run' || pose === 'run2' ? -1.0 : -0.5; if (pose === 'run' || pose === 'run2') { const rp = runPose(f.run, pose === 'run' ? 1.45 : 4.6, 7.2, 0); f.plant = f.run.ground === 'run' ? 'free' : f.run.ground; f.stance01 = rp.on; f.toes = rp.toes; f.snap(rp); } else { f.plant = typeof pose === 'string' && POSES[pose] && (POSES[pose].hy > 0.14 || Math.abs(POSES[pose].pitch || 0) > 45) ? 'free' : 'stand'; f.snap(pose === 'idle' ? f.stance : pose); } if (expr && f.setExpr) f.setExpr(expr); if (close) f.root.rotation.y = 0; f.root.rotation.y += turn; scene.add(f.root); return f; });
    const w = ids.length * 1.15; camera.fov = close ? 14 : 30; camera.updateProjectionMatrix(); camera.position.set(close ? 0 : w * 0.12, close ? 1.6 : 1.5, close ? 1.25 + ids.length : Math.max(4.6, w * 1.25)); camera.lookAt(0, close ? 1.55 : 0.98, 0); composer.render();      // close: faces only, looking straight at them
    const r = await this.save(name); figs.forEach((f) => scene.remove(f.root)); return r;
  },
  key(code, down = true) { if (down) { held.add(code); pressed.add(code); } else held.delete(code); },
  tap(code) { pressed.add(code); },
  state() { return { phase: g.phase, round: g.round, wins: g.wins, clock: +g.clock?.toFixed(1), P: g.P.map((f) => ({ hero: f.hero.id, hp: +f.hp.toFixed(1), en: +f.en.toFixed(0), state: f.state, pos: f.pos.toArray().map((v) => +v.toFixed(2)), combo: f.combo })), awake: pieces.filter((p) => p.st < 2 && !p.body.isSleeping()).length, gone: pieces.filter((p) => p.st > 1).length, pillars: pillars.filter((p) => p.alive).length, houses: houses.filter((h) => h.alive).length, pieces: pieces.length, live: fx.live.length, timers: g.timers.length, stage: stage ? stage.stats() : null }; },
  save(name) { const bin = atob(renderer.domElement.toDataURL('image/jpeg', 0.86).split(',')[1]), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return fetch('http://127.0.0.1:' + (+Q.get('shots') || 4193) + '/' + name + '.jpg', { method: 'POST', body: arr }).then((r) => r.status).catch((e) => String(e)); },      // toDataURL is immediate; toBlob waits on a hidden page (2 s a still)
  // every skill cast at a target standing in front of a shrine: did any block of a shrine move? (Ray: every skill must damage buildings)
  wreckTest(ids, slots = ['u', 'su', 'i', 'si', 'wo', 'mode', 'ult', 'ju', 'ji', 'wu']) {
    const out = { cast: 0, miss: [], errors: [] };
    for (const id of ids || DATA.heroes.map((h) => h.id)) for (const s of slots) {
      if (!HEROES[id].skills[s]) continue;
      try {
        startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); g.phase = 'fight'; const [A, B] = g.P; A.en = 300; A.pos.set(16.5, 0, 0.3); B.pos.set(19.8, 0, 0.3); if (stage) { A.pos.set(...stage.testSpot.a); B.pos.set(...stage.testSpot.b); } A.face(B.pos); g.botP1 = false;
        A.trySkill(s); out.cast++;
        let hit = false; const n = (s === 'ult' ? 5 : 3) * 60;
        for (let i = 0; i < n && !hit; i++) { g.now += 1 / 60; A.update(1 / 60, NONE); B.update(1 / 60, NONE); g.runTimers(1 / 60); fx.update(1 / 60); world.timestep = 1 / 60; world.step(); if (stage) stage.step(1 / 60); else if (i % 6 === 5) hit = pieces.some((p) => p.owner && p.owner.hw && !p.body.isSleeping()); }
        if (stage) { const st = stage.stat; hit = st.broken + st.chipped + st.cuts > 0; (out.did ||= {})[id + '.' + s] = HEROES[id].skills[s].kind + ': ' + Object.entries(st.verbs).map(([k, v]) => k + ' x' + v).join(', ') + ' | ' + st.broken + ' broken, ' + st.chipped + ' chipped' + (st.cuts ? ', ' + st.cuts + ' cut' : '') + (st.collapsed ? ', ' + st.collapsed + ' fell' : ''); }
        if (!hit) out.miss.push(id + '.' + s + ':' + HEROES[id].skills[s].kind);
      } catch (e) { out.errors.push(id + '.' + s + ': ' + String(e.stack || e).slice(0, 200)); }
    }
    return out;
  },
  // twelve stills of J J J J against a standing target, seen from the side: each blow at its wind-up, at contact and in
  // its follow-through, saved as ms_<id>_<blow>_<w|c|f>.jpg (tools/melee_strip.py lays them out, one row a hero)
  async meleeStrip(id) {
    startMatch(id, id === 'ryo' ? 'kael' : 'ryo', { dummy: true }); this.advance(0.3); const [A, B] = g.P;
    const s0 = A.strike && A.strike[0], half = s0 && s0.weapon && s0.far > 1.65 ? Math.min(3.2, s0.far + 0.25) / 2 : 0.9;      // a long weapon starts from its own distance: from 1.8 m a greatsword's first blow would begin inside the target
    A.pos.set(-half, 0, 0); B.pos.set(half, 0, 0); this.advance(0.1);
    const shot = (name) => { const mid = A.pos.clone().lerp(B.pos, 0.5), z = 6.4 * Math.max(1, (A.dist(B) + 1.3) / 3.1); camera.fov = 30; camera.updateProjectionMatrix(); camera.position.set(mid.x, 1.45, mid.z + z); camera.lookAt(mid.x, 1.05, mid.z); draw(); return this.save(name); };      // pulled back when the two stand far apart, so both stay in the strip's crop
    let blow = 0, stage = 0, n = 0; pressed.add('KeyJ');
    for (let i = 0; i < 400 && blow < 4; i++) {
      tick(1 / 60); const a = A.atk;
      if (!a) { if (blow > 0 || i > 30) break; continue; }
      const fr = a.t * 60; if (a.i > blow) { blow = a.i; stage = 0; }
      if (a.i === blow && !a.queued && fr > 1 && blow < 3) pressed.add('KeyJ');
      if (stage === 0 && fr >= a.d.hitAt * 0.4) { await shot(`ms_${id}_${blow}_w`); stage = 1; n++; }
      else if (stage === 1 && a.hitDone) { B.fig.tint(0, 0); B.lit = false; await shot(`ms_${id}_${blow}_c`); stage = 2; n++; }
      else if (stage === 2 && fr >= (blow === 3 ? a.d.hitEnd + 3 : a.d.hitEnd)) { await shot(`ms_${id}_${blow}_f`); stage = 3; n++; if (blow === 3) break; }      // a chained blow hands over one frame after its last active one
    }
    // round 30: two more stills of the one who was struck, the camera on them: thrown (half-way through the fall) and down
    const shotB = (name, low) => { const hd = B.fig.b && B.fig.b.head ? B.fig.b.head.getWorldPosition(V()) : B.pos, cx = (B.pos.x + hd.x) / 2; camera.fov = 30; camera.updateProjectionMatrix(); camera.position.set(cx, low ? 1.2 : 1.45, B.pos.z + 6.4); camera.lookAt(cx, low ? 0.7 : 1.05, B.pos.z); draw(); return this.save(name); };
    if (blow === 3) { let st = 0; for (let i = 0; i < 240 && st < 2; i++) { tick(1 / 60); if (st === 0 && (B.fall ? B.fall.t >= B.fall.T * 0.5 : i > 12)) { await shotB(`ms_${id}_3_a`); st = 1; n++; } else if (st === 1 && ((B.state === 'down' && B.t > 0.42) || (B.state === 'dead' && B.onGround) || i > 200)) { await shotB(`ms_${id}_3_d`, true); st = 2; n++; } } }
    return n;
  },
  // round 31: where each blow's striking part is when it lands. Per hero and blow: [metres past the middle of the target (a weapon
  // should be near 0, a hand or foot near -0.25: at the surface), 'w' for a weapon, the gap between the two fighters]. The fighters
  // start `dist` apart, so the lunge sets the spacing as it does in a fight
  contactCheck(ids, dist = 3.0) {
    const out = {};
    for (const id of ids || DATA.heroes.map((h) => h.id)) {
      startMatch(id, id === 'ryo' ? 'kael' : 'ryo', { dummy: true }); this.advance(0.3); const [A, B] = g.P; A.pos.set(-dist / 2, 0, 0); B.pos.set(dist / 2, 0, 0); this.advance(0.1);
      let blow = 0, got = -1; const row = []; pressed.add('KeyJ');
      for (let i = 0; i < 400 && blow < 4; i++) {
        const pre = spineOf(B); tick(1 / 60); const a = A.atk; if (!a) { if (blow > 0 || i > 30) break; continue; }
        const fr = a.t * 60; if (a.i > blow) blow = a.i;
        if (a.i === blow && !a.queued && fr > 1 && blow < 3) pressed.add('KeyJ');
        if (a.hitDone && got < blow) { got = blow; if (a.ex.far) row.push(['far']); else { const r = strikeReach(A.fig, PART[(A.blows.names || [])[blow]]), d = A.dist(B); const off = (P) => { let m = 9; const L = r && touchLine(A.fig, r); if (L) for (let u = 0; u <= 12; u++) m = Math.min(m, nearSpine(P, (L[0] || L[1]).clone().lerp(L[1], u / 12))[1]); return +m.toFixed(2); };
          row.push(r ? [+(r.far - d).toFixed(2), r.weapon ? 'w' : '', +d.toFixed(2), +(A.pos.y + r.y - Math.max(...pre.map((p) => p.y))).toFixed(2), +(a.near || 9).toFixed(2), off(spineOf(B))] : ['?']); } if (blow === 3) break; }
      }
      out[id] = row;
    }
    return out;
  },
  // heroes whose four blows are the same as another's (round 28: there should be none), and blows nobody uses
  comboCheck() { const by = {}; for (const h of DATA.heroes) { const n = comboNames(h.id); (by[n ? n.join(' ') : 'style:' + h.melee] ||= []).push(h.id); } const used = new Set(DATA.heroes.flatMap((h) => comboNames(h.id) || [])); return { shared: Object.entries(by).filter(([, v]) => v.length > 1), without: DATA.heroes.filter((h) => !comboNames(h.id)).map((h) => h.id), unused: Object.keys(BLOWS).filter((b) => !used.has(b)), blows: Object.keys(BLOWS).length, missingPose: Object.entries(BLOWS).filter(([, b]) => !POSES[b[0]] || !POSES[b[1]]).map(([k]) => k) }; },
  // J pressed `presses` times, `gap` seconds apart, against a target `dist` metres off that stands, walks away ('back',
  // which is also a guard) or circles ('side'): per hero [blows that touched (hit or blocked), damage, seconds, hits that hurt].
  // Steps the fight as tick() does, hit-stop included, without drawing (round 26: combo fluency)
  meleeTest(ids, o = {}) {
    const { dist = 1.6, mode = 'stand', gap = 0.16, presses = 4 } = o, out = {}, dt = 1 / 60;
    for (const id of ids || DATA.heroes.map((h) => h.id)) {
      startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); g.phase = 'fight'; g.botP1 = false;
      const [A, B] = g.P; A.pos.set(-dist / 2, 0, 0); B.pos.set(dist / 2, 0, 0); A.face(B.pos); B.face(A.pos);
      let t = 0, next = mode === 'stand' ? 0 : 0.3, n = 0, idle = 0, touched = 0, waiting = false; const hp0 = B.hp;
      for (let i = 0; i < 480; i++) {
        t += dt; if (n < presses && t >= next) { waiting = true; next = t + gap; n++; }
        if (g.freeze > 0) { g.freeze -= dt; continue; }
        g.now += dt;
        const away = B.dirTo(A.pos).multiplyScalar(-1), walk = B.state === 'move' && mode !== 'stand';
        const iA = Object.assign({}, NONE, { atk: waiting }), iB = walk ? Object.assign({}, NONE, { move: mode === 'back' ? away : V(-away.z, 0, away.x) }) : NONE;
        waiting = false;
        A.update(dt, iA); B.update(dt, iB); g.runTimers(dt); fx.update(dt);
        if (A.atk && A.atk.hitDone && !A.atk.seen) { A.atk.seen = true; touched++; }
        if (n >= presses && A.state !== 'attack' && ++idle > 24) break;
      }
      out[id] = [touched, Math.round(hp0 - B.hp), +t.toFixed(2), g.stats[0].hits];
    }
    return out;
  },
  // how far each kind of skill reaches: up to `per` skills of a kind cast at a standing target from each distance, on a floor
  // with nothing on it. Per kind: the farthest distance that did damage, and the distances that did none
  reachTest(per = 3, dists = [2, 5, 8, 11, 14, 17, 20, 24, 28, 33, 38, 44, 50]) {
    const by = {}, out = {}; for (const h of DATA.heroes) for (const s in h.skills) { const k = h.skills[s] && h.skills[s].kind; if (!k || k === 'buff' || k === 'counter' || s === 'awaken') continue; const key = k === 'strike' || k === 'field' ? k + ':' + (h.skills[s].where || 'target') : k; const L = (by[key] ||= []); if (L.length < per && !L.some((q) => q[0] === h.id)) L.push([h.id, s]); }
    for (const key in by) out[key] = by[key].map(([id, s]) => {
      let far = 0; const miss = [];
      for (const d of dists) {
        startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); g.phase = 'fight'; const [A, B] = g.P; for (const q of pillars.concat(houses)) q.alive = false;
        A.en = 300; A.pos.set(-d / 2, 0, 0); B.pos.set(d / 2, 0, 0); A.face(B.pos); if (s === 'au' || s === 'ai') { A.pos.y = 3; A.onGround = false; A.state = 'jump'; }
        const hp0 = B.hp, n = (s === 'ult' ? 5 : key.startsWith('field') ? 5 : 4) * 60; A.trySkill(s === 'au' ? 'u' : s === 'ai' ? 'i' : s);
        for (let i = 0; i < n && B.hp === hp0; i++) { g.now += 1 / 60; A.update(1 / 60, NONE); B.update(1 / 60, NONE); g.runTimers(1 / 60); fx.update(1 / 60); }
        if (B.hp < hp0) far = d; else miss.push(d);
      }
      return id + '.' + s + ' ' + far + (miss.length ? ' (missed ' + miss.join(' ') + ')' : '');
    });
    return out;
  },
  // every skill of the given heroes cast once against a standing target: catches errors and measures the damage each one did
  smoke(ids, slots = ['u', 'su', 'i', 'si', 'wo', 'mode', 'ult', 'ju', 'ji', 'wu']) {
    const out = { cast: 0, errors: [], zero: [], dmg: {} };
    for (const id of ids || DATA.heroes.map((h) => h.id)) for (const s of slots) {
      if (!HEROES[id].skills[s]) continue;
      try {
        startMatch(id, id === 'brakk' ? 'kael' : 'brakk'); g.phase = 'fight'; const [A, B] = g.P; A.en = 300; A.pos.set(-3, 0, 0); B.pos.set(3, 0, 0); g.botP1 = false;
        const hp0 = B.hp, keep = bot; A.trySkill(s); out.cast++;
        const n = (s === 'ult' ? 5 : HEROES[id].skills[s].kind === 'field' ? 5 : 2.6) * 60;
        for (let i = 0; i < n; i++) { g.now += 1 / 60; A.update(1 / 60, NONE); B.update(1 / 60, NONE); g.runTimers(1 / 60); fx.update(1 / 60); if (g.phase !== 'fight') break; }
        const dealt = +(hp0 - B.hp).toFixed(1); out.dmg[id + '.' + s] = dealt;
        if (dealt <= 0 && !['buff', 'counter'].includes(HEROES[id].skills[s].kind)) out.zero.push(id + '.' + s + ':' + HEROES[id].skills[s].kind);
      } catch (e) { out.errors.push(id + '.' + s + ': ' + String(e.stack || e).slice(0, 260)); }
    }
    return out;
  },
};
if (Q.get('p1')) startMatch(Q.get('p1'), Q.get('p2') || 'sen', { botP1: Q.has('bots'), training: Q.has('training'), dummy: Q.has('training') }); else showSelect();
requestAnimationFrame(frame);
