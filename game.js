// game.js: Shattered Worlds 3D, a first playable. One hero against a bot in a temple courtyard whose pillars and walls break.
// The heroes, their combos and their skills come from the 2D game's own tables (heroes.json, made by tools/make_heroes.py).
// Keys: W A S D move, J attack (J J J J), Space or K jump, L dash, Shift guard, E charge, U / I / O skills, Shift+U / Shift+I
// the alternate and big skills, Shift+J launcher, Shift+O power mode, P ultimate.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import RAPIER from 'rapier';
import { FX } from './fx.js';
import { Figure, POSES, MOVES, STYLES, blend } from './figure.js';
import { make } from './shapes.js';
import { loadKit, ModelFigure, kitParts } from './model.js';
import { castSkill } from './skills.js';

await RAPIER.init();
const GOLD = ['#ffb428', '#ffe08a', '#ff7a1a'];
const DATA = await (await fetch('./heroes.json', { cache: 'no-store' })).json();      // the browser kept an old copy, so new looks and colours did not show
// moves every hero has on top of the 2D kit, in their own element: J+U, J+I, W+U, and U and I in the air
for (const h of DATA.heroes) {
  const k = h.skills, e = h.energy || 'Spirit', sh = (k.u && k.u.shape) || 'orb';
  k.ju = k.ju || { id: 'ju', name: e + ' Fist', kind: 'rush', cost: 20, dmg: 15, n: 1, cd: 60, fx: ['knockdown'], shape: sh, desc: 'J + U: a rushing blow wrapped in ' + h.element.toLowerCase() + '.' };
  k.ji = k.ji || { id: 'ji', name: e + ' Palm', kind: 'palm', cost: 30, dmg: 20, n: 1, cd: 90, fx: ['knockdown'], shape: sh, desc: 'J + I: a point-blank burst that throws them across the floor.' };
  k.wu = k.wu || { id: 'wu', name: 'Rising ' + e, kind: 'rise', cost: 25, dmg: 9, n: 2, cd: 80, fx: ['launch'], shape: sh, desc: 'W + U: a rising strike that takes them into the air.' };
  k.au = { id: 'au', name: e + ' Rain', kind: 'airshot', cost: 25, dmg: Math.min(12, ((k.u && k.u.dmg) || 12) * 0.6), n: 3, cd: 70, fx: [], shape: sh, desc: 'U in the air: three shots thrown down at them.' };
  k.ai = { id: 'ai', name: 'Falling ' + e, kind: 'dive', cost: 50, dmg: 26, n: 1, cd: 150, fx: ['knockdown'], shape: sh, desc: 'I in the air: drop on them; the landing bursts.' };
}
const HEROES = Object.fromEntries(DATA.heroes.map((h) => [h.id, h]));
const Q = new URLSearchParams(location.search);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), flat = (v) => v.clone().setY(0);
const PX = 22, KX = 2.7, KY = 1.8, GRAV = 30, ARENA = 27, HP = 240, ULT_COST = 300;     // 22 px of the 2D game = 1 m
const $ = (id) => document.getElementById(id);

// ───────── picture ─────────
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7d9cc8); scene.fog = new THREE.Fog(0x8fa8cc, 70, 330);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 900);
const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x55604a, 1.0); scene.add(hemi);
const SKY0 = new THREE.Color(0x7d9cc8), FOG0 = new THREE.Color(0x8fa8cc);
const sun = new THREE.DirectionalLight(0xffe6c4, 2.4); sun.position.set(-30, 46, 24); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, far: 140 }); scene.add(sun);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.5, 0.94));
composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
// the modelled kit if it is there (add ?code to the address for the old code-built figures)
const HAS_KIT = !Q.has('code') && await loadKit('./assets/fighter_kit.glb');
const makeFigure = (hero) => (HAS_KIT ? new ModelFigure(hero) : new Figure(hero));
const fx = new FX(scene, camera); fx.runeGain = 0.6; fx.ringGain = 0.45;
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
  }
});

let world; const pieces = [], pillars = [], houses = [], batches = new Map();
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = V(), ONE = V(1, 1, 1);
function piece(size, pos, rotY, tint, owner, drum) {
  const key = size.join('x') + (drum ? 'd' : '');
  if (!batches.has(key)) { const m = new THREE.InstancedMesh(drum ? new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], 12) : new THREE.BoxGeometry(...size), stoneMat, 400); m.count = 0; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); batches.set(key, m); }
  const mesh = batches.get(key), index = mesh.count++;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(rotY.isQuaternion ? rotY : new THREE.Quaternion().setFromAxisAngle(UP, rotY)).setCanSleep(true));
  world.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2).setDensity(2.2).setFriction(0.8), body);
  body.sleep(); mesh.setColorAt(index, new THREE.Color(tint));
  const p = { body, mesh, index, owner }; pieces.push(p); return p;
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
  batches.clear(); pieces.length = 0; pillars.length = 0; houses.length = 0;
  world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.integrationParameters.numSolverIterations = 4;
  world.createCollider(RAPIER.ColliderDesc.cuboid(300, 0.5, 300).setTranslation(0, -0.5, 0).setFriction(0.9));
  for (let i = 0; i < 10; i++) {                                    // ten pillars of stone drums round the floor
    const a = i / 10 * 6.283 + 0.31, x = Math.cos(a) * 17, z = Math.sin(a) * 17, pl = { x, z, r: 0.85, h: 6.4, alive: true };
    for (let k = 0; k < 7; k++) { const g = 0.72 + Math.random() * 0.14; piece([1.3, 0.8, 1.3], V(x, 0.4 + k * 0.8, z), 0, new THREE.Color(g, g * 0.97, g * 0.9), pl, true); }
    piece([1.7, 0.4, 1.7], V(x, 5.8, z), -a, new THREE.Color(0.62, 0.2, 0.16), pl); pillars.push(pl);
  }
  for (let w = 0; w < 4; w++) {                                     // four low walls of brick, to be thrown through
    const a = w / 4 * 6.283 + 0.9, cx = Math.cos(a) * 23, cz = Math.sin(a) * 23, tx = -Math.sin(a), tz = Math.cos(a);
    for (let c = 0; c < 4; c++) for (let s = 0; s < 6; s++) { const o = (s - 2.5 + (c % 2) * 0.5) * 1.22, g = 0.5 + Math.random() * 0.12; piece([1.2, 0.5, 0.5], V(cx + tx * o, 0.25 + c * 0.5, cz + tz * o), -a, new THREE.Color(g * 1.35, g * 0.72, g * 0.55), null); }
  }
  for (let k = 0; k < 4; k++) house(k * Math.PI / 2, 24.5);        // four shrines at the edge, between the walls: skills knock them down
  for (const m of batches.values()) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  syncPieces(true);
}
function syncPieces(all) {
  const dirty = new Set();
  for (const p of pieces) { if (!all && p.body.isSleeping()) continue; const t = p.body.translation(), r = p.body.rotation(); p.mesh.setMatrixAt(p.index, tmpM.compose(tmpP.set(t.x, t.y, t.z), tmpQ.set(r.x, r.y, r.z, r.w), ONE)); dirty.add(p.mesh); }
  dirty.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
}

// ───────── the game: time, timers, hits ─────────
const g = {
  scene, fx, now: 0, freeze: 0, timeScale: 1, timers: [], phase: 'select', round: 1, wins: [0, 0], cine: null, P: [], diff: Q.get('diff') || 'normal', texts: [],
  after(sec, fn) { this.timers.push({ at: this.now + sec, fn }); },
  each(dur, fn, done) { this.timers.push({ t0: this.now, dur, fn, done }); },
  runTimers(dt) {
    const list = this.timers; this.timers = [];
    for (const t of list) {
      if (t.at !== undefined) { if (this.now >= t.at) t.fn(); else this.timers.push(t); continue; }
      const time = this.now - t.t0, f = Math.min(1, time / t.dur);
      if (t.fn(time, dt, f) === false) continue;
      if (time >= t.dur) { t.done && t.done(); } else this.timers.push(t);
    }
  },
  skillDmg(c, s) { const n = Math.max(1, s.n || 1); return Math.min(HP * 0.3, s.dmg * Math.min(4, 1 + 0.45 * (n - 1)) * Math.sqrt(c.hero.tune || 1) * 1.1) * (c.buff ? c.buff.dmg : 1); },   // the 2D number is one hit's damage; more hits add less each, and no skill short of the ultimate takes more than 30%
  heal(c, x) { c.hp = Math.min(c.hpMax, c.hp + x); fx.burst(c.center(), ['#9dffb0', '#ffffff', '#3ad06a'], 20, 4, [0.6, 0.05], 0.7, 3); this.text(c, '+' + Math.round(x), '#8dffa0'); },
  text(who, str, color = '#fff', big = false) { this.texts.push({ p: who.center().add(V((Math.random() - 0.5) * 0.6, 0.9, 0)), str, color, big, t: 0 }); },
  banner(a, b = '', color = '#fff', art = '') { const el = $('banner'); el.innerHTML = (art ? `<img src="${art}" onerror="this.remove()">` : '') + `<b style="color:${color}">${a}</b><span>${b}</span>`; el.classList.toggle('art', !!art); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); },
  damage(att, def, dmg, quiet) { if (!def.alive) return; def.hp -= dmg; att.en = Math.min(att.enMax, att.en + dmg * 0.3); this.text(def, String(Math.max(1, Math.round(dmg))), '#ffd070'); if (!quiet) fx.hitSpark(def.center(), att.hero.fx, false); if (def.hp <= 0) this.ko(def, att); },
  hit(att, def, dmg, o = {}, at) {
    if (!def.alive || def.invuln > 0 || this.phase !== 'fight') return 'miss';
    at = at || def.center().lerp(att.center(), 0.25);
    if (def.counter && this.now < def.counter.until) {              // a braced counter: the hit meets nothing, the answer comes from behind
      const k = def.counter; def.counter = null; fx.burst(def.center(), def.hero.fx, 30, 7, [1, 0.05], 0.4);
      def.pos.copy(att.pos).addScaledVector(def.dirTo(att.pos), 1.4); def.face(att.pos); def.castId++; def.lock(0.4, 'a4s'); def.invuln = 0.4;
      fx.slash(att.center(), def.yaw, 1.8, 1.2, def.hero.fx[0]); this.text(def, 'COUNTER', '#fff', true);
      this.after(0.06, () => this.hit(def, att, k.total, { kx: 9, ky: 5, stun: 40, heavy: true, down: true, fx: [] })); return 'block';
    }
    const toAtt = def.dirTo(att.pos), facing = toAtt.x * Math.sin(def.yaw) + toAtt.z * Math.cos(def.yaw) > 0.1;
    const back = def.backT < 9 && def.onGround && (def.state === 'move') && def.inp && def.inp.move.dot(toAtt) < -0.45;       // walking away from the blow blocks it, as in the 2D game's S
    if (((def.state === 'guard' && facing) || back) && !o.unblockable) {
      if (back) { def.blockT = 0.3; def.face(att.pos); def.vel.set(0, 0, 0); }
      if (back ? def.backT < 0.15 : def.guardT < 0.15) {
        fx.ring(at, 0.2, 3, 0.3, 0xffffff, camera.position.clone().sub(at).normalize(), 0.1); fx.burst(at, ['#ffffff', '#ffffff', '#bfe6ff'], 16, 7, [0.6, 0.05], 0.3);
        this.text(def, 'PERFECT', '#bfe6ff', true); def.en = Math.min(def.enMax, def.en + 20); this.freeze = 0.1;
        if (att.dist(def) < 3.6 && att.armor <= 0) { att.atk = null; att.castId++; att.state = 'hurt'; att.stunT = 0.8; att.fig.setPose('hurt', 30); }
        return 'perfect';
      }
      def.hp -= dmg * 0.2; def.en -= dmg * 0.5; def.vel.addScaledVector(toAtt, -3); fx.burst(at, ['#ffffff', '#dfe8ff', '#8fa8cc'], 8, 5, [0.5, 0.05], 0.25); fx.shake = Math.max(fx.shake, 0.06);
      if (def.en < 0) { def.en = 0; def.state = 'hurt'; def.stunT = 1.0; this.text(def, 'GUARD BREAK', '#ff8080', true); }
      if (def.hp <= 0) this.ko(def, att);
      return 'block';
    }
    const scale = Math.max(0.35, 0.93 ** def.comboTaken), dealt = dmg * scale * (att.buff && !o.skill ? att.buff.dmg : 1);
    def.comboTaken++; def.hp -= dealt; att.combo++; att.comboT = 1.6; if (!o.noflash) def.flashT = o.heavy ? 0.07 : 0.045;
    att.en = Math.min(att.enMax, att.en + dealt * 0.45); def.en = Math.min(def.enMax, def.en + dealt * 0.2);
    fx.hitSpark(at, att.hero.fx, !!o.heavy && !o.small); this.wreck(at, o.heavy ? 3 : 1.8, o.heavy ? 42 : 20); this.text(def, String(Math.max(1, Math.round(dealt))), o.heavy ? '#ffb040' : '#ffe9a8', !!o.heavy);      // a blow knocks what stands behind them
    this.freeze = Math.max(this.freeze, o.soft ? 0 : o.heavy ? 0.09 : 0.045);
    const armored = def.armor > 0 || (def.buff && def.buff.armor);
    if (!armored) {
      const dir = flat(def.pos).sub(flat(att.pos)); if (dir.lengthSq() < 0.01) dir.set(Math.sin(att.yaw), 0, Math.cos(att.yaw)); dir.normalize();
      def.atk = null; def.castId++; def.counter = null; def.lockT = 0; def.fig.root.visible = true;
      const kx = (o.kx ?? 3), ky = (o.ky ?? 0);
      if (o.launch || o.down || ky > 6 || !def.onGround) { const fall = Math.max(0.3, 1 - 0.1 * def.comboTaken); def.state = 'air'; def.vel.copy(dir).multiplyScalar(kx).setY(Math.max(ky, 4.5) * (o.launch ? 1 : fall)); def.onGround = false; def.pos.y = Math.max(def.pos.y, 0.06); def.stunT = 0; }
      else { def.state = 'hurt'; def.stunT = Math.max(0.2, (o.stun || 20) / 60); def.vel.copy(dir).multiplyScalar(kx); }
      const e = o.fx || [];
      if (def.statusLock <= 0) {
        if (e.includes('freeze')) { def.frozenT = 1.3; def.stunT = Math.max(def.stunT, 1.3); def.state = 'hurt'; def.vel.set(0, 0, 0); def.statusLock = 4; }
        else if (e.includes('stun')) { def.stunT = Math.max(def.stunT, 1.1); if (def.onGround) { def.state = 'hurt'; def.vel.set(0, 0, 0); } def.statusLock = 4; }
      }
      if (e.includes('burn')) def.burn = { n: 4, next: this.now + 0.5, by: att };
      if (e.includes('slow')) def.slowT = 3;
    }
    if (def.hp <= 0) this.ko(def, att);
    return 'hit';
  },
  blast(at, r, power, quiet) {                                     // wake and throw the stage's pieces; a pillar that loses pieces stops being a wall
    for (const p of pieces) {
      const t = p.body.translation(), d = V(t.x - at.x, t.y - at.y, t.z - at.z), L = d.length();
      if (L > r + 0.8) continue;
      const k = power * (1 - L / (r + 0.8)) * p.body.mass() / Math.max(L, 0.6) * 0.5;
      d.normalize(); d.y += 0.5; p.body.wakeUp(); p.body.applyImpulse({ x: d.x * k, y: d.y * k, z: d.z * k }, true);
      p.body.applyTorqueImpulse({ x: (Math.random() - 0.5) * k * 0.3, y: (Math.random() - 0.5) * k * 0.3, z: (Math.random() - 0.5) * k * 0.3 }, true);
      if (p.owner && p.owner.alive) { p.owner.alive = false; fx.dust(V(p.owner.x, 1.5, p.owner.z), 14, 2.4); fx.shake = Math.max(fx.shake, 0.25); }
    }
    if (!quiet) fx.explosion(at, r / 6);
  },
  stageHit(p, r, soft) {
    for (const pl of pillars) if (pl.alive && p.y < pl.h && Math.hypot(p.x - pl.x, p.z - pl.z) < r + pl.r) { this.blast(V(pl.x, Math.max(0.8, p.y), pl.z).lerp(p, 0.5), 2.6, 26, true); return !soft; }
    for (const hs of houses) if (p.y < hs.h + r) { const L = toHouse(hs, p); if (Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) { this.blast(p, 3.6 + r, 44, true); fx.dust(p.clone().setY(Math.max(0.3, p.y - 1)), 8, 2.4); return !soft; } }
    return false;
  },
  // knock down what stands near p: the heavy skills call this along their whole path, so a wave or a beam cuts through a shrine
  wreck(p, r, power) { for (const pl of pillars) if (pl.alive && Math.hypot(p.x - pl.x, p.z - pl.z) < r + pl.r) { this.blast(p, r, power, true); return true; } for (const hs of houses) { const L = toHouse(hs, p); if (p.y < hs.h + r && Math.abs(L.x) < hs.hw + r && Math.abs(L.z) < hs.hd + r) { this.blast(p, r, power, true); return true; } } return false; },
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
    if (a.kind === 'combo' && (style === 'gun' || style === 'throw' || style === 'caster') && a.ex.far) {
      const from = f.fig.hand(a.s !== POSES.g2s), to = f.foe.center();
      fx.burst(from, col, 10, 5, [0.7, 0.05], 0.18, 0.3, 0.3);
      if (style === 'gun') { fx.line(from, from.clone().add(to.clone().sub(from).setLength(Math.min(a.reach + 1, from.distanceTo(to) + 0.5))), col[0], 0.07, 0.12); fx.flash(from, col[0], 60, 0.12, 12); }
      else { const m = make(f.hero.meleeShape && f.hero.meleeShape !== 'none' ? f.hero.meleeShape : 'orb', col), dir = to.clone().sub(from).normalize(); m.scale.setScalar(0.6); scene.add(m); this.each(0.14, (t, dt, k) => { m.position.copy(from).addScaledVector(dir, k * a.reach); m.lookAt(m.position.clone().add(dir)); if (m.userData.tick) m.userData.tick(t); fx.trail(m.position, col, 0.5, 0.2); }, () => scene.remove(m)); }
      return;
    }
    const at = f.center().add(V(fwd.x * 0.5, 0.1, fwd.z * 0.5));
    if (f.fig.bladed || a.kind !== 'combo') fx.slash(at, f.yaw, a.reach * 0.95, tilt, col[0]);
    else fx.slash(at.addScaledVector(fwd, 0.3), f.yaw, Math.min(1.5, a.reach * 0.7), tilt, col[0], 0.14, 1.7);
    if (a.ex.spin) fx.ring(f.pos.clone().setY(f.pos.y + 1), 0.4, a.reach + 0.6, 0.25, col[0], UP, 0.07);
    const hitAt = f.center().add(V(fwd.x * (0.8 + a.reach * 0.4), 0.1, fwd.z * (0.8 + a.reach * 0.4)));
    if (a.kind === 'combo' && !f.fig.bladed) fx.ring(hitAt, 0.1, 1.2 + (a.i === 3 ? 1.2 : 0), 0.18, col[0], fwd, 0.09);      // an unarmed blow pushes a ring of air ahead of the fist
    if (a.kind === 'combo' && a.i === 3) {                                // the fourth hit: a white inner arc, a ring along the floor, dust
      fx.slash(f.center().add(V(fwd.x * 0.5, 0.1, fwd.z * 0.5)), f.yaw, a.reach * 0.7, tilt, 0xffffff, 0.15, 2.0);
      fx.ring(f.pos.clone().setY(f.pos.y + 0.12), 0.3, a.reach + 1.8, 0.3, col[0], UP, 0.1); fx.dust(f.pos, 6, 1.4);
    }
    for (let k = 0; k < 4; k++) fx.trail(at.clone().add(V((Math.random() - 0.5) * a.reach, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * a.reach)), col, 0.5, 0.25);
  },
  // the last hit of the combo is the hero's own: their thing goes through the target (Nami's shark, Fenn's wolf, Corvin's crow)
  finisher(f, t) {
    const shape = f.hero.meleeShape, col = f.hero.meleeCol || f.hero.fx; if (!shape || shape === 'none') return;
    const m = make(shape, col), dir = f.dirTo(t.pos), from = f.center().addScaledVector(dir, 0.4), far = 4.5; m.scale.setScalar(1.7); scene.add(m);
    this.each(0.24, (time, dt, k) => { m.position.copy(from).addScaledVector(dir, k * far); m.position.y += Math.sin(k * Math.PI) * 0.5; m.lookAt(m.position.clone().add(dir)); if (m.userData.tick) m.userData.tick(time * 2); fx.trail(m.position, col, 1.0, 0.3); fx.trail(m.position.clone().addScaledVector(dir, -0.5), col, 0.7, 0.3); }, () => { scene.remove(m); fx.burst(m.position, col, 16, 7, [0.9, 0.05], 0.35); });
    fx.ring(t.center(), 0.3, 3.2, 0.3, col[0], dir, 0.1);
  },
  // a copy of a hero in a pose, tinted in a colour: Rook's and Rue's clones, Vesper's afterimages. Its own materials, so it can fade
  clone(hero, pose = 'dash', col) {
    const f = makeFigure(hero), tint = new THREE.Color(col ? col[0] : hero.color); f.snap(pose);
    f.root.traverse((o) => { if (!o.isMesh || !o.material) return; o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 1; if (o.material.emissive) { o.material.emissive = tint.clone(); o.material.emissiveIntensity = 0.3; } o.castShadow = false; });      // solid, with its outline: a see-through copy read as a ghost
    f.root.userData.shape = 'clone'; f.root.userData.fig = f; return f.root;
  },
  camDir(p) { return camera.position.clone().sub(p).normalize(); }, camPos() { return camera.position.clone(); },
  ko(def, att) {
    if (!def.alive) return; def.alive = false; def.hp = 0; def.state = 'dead'; def.atk = null; def.castId++;
    def.vel.copy(att.dirTo(def.pos)).multiplyScalar(8).setY(9); def.onGround = false;
    this.phase = 'ko'; this.timeScale = 0.25; this.impact('#ffffff', 80); this.banner('K.O.', att.hero.name + ' takes the round', att.hero.color); this.wins[att.idx]++;
    fx.ring(def.center(), 0.5, 14, 0.9, att.hero.fx[0], UP, 0.1); fx.burst(def.center(), att.hero.fx, 60, 12, [1.4, 0.1], 0.9, 2);
    this.koAt = performance.now(); att.winT = 0;
  },
};

// ───────── a fighter ─────────
class Fighter {
  constructor(hero, idx) {
    Object.assign(this, { hero, idx, pos: V(idx ? 6 : -6, 0, 0), vel: V(), yaw: idx ? -Math.PI / 2 : Math.PI / 2, hpMax: HP, hp: HP, enMax: 300, en: 100, state: 'move', t: 0, onGround: true, jumps: 0,
      atk: null, cds: {}, inp: null, backT: 9, blockT: 0, stunT: 0, invuln: 0, armor: 0, lockT: 0, castId: 0, counter: null, buff: null, slowT: 0, burn: null, frozenT: 0, statusLock: 0, guardT: 0, dashCd: 0, comboTaken: 0, combo: 0, comboT: 0, alive: true, atkSeq: 0, phase: 0, foe: null });
    this.fig = makeFigure(hero); scene.add(this.fig.root);
    this.ice = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.45, roughness: 0.1, emissive: 0x4080a0, emissiveIntensity: 0.4 }));
    this.ice.visible = false; scene.add(this.ice);
  }
  center() { return this.pos.clone().setY(this.pos.y + 1.05); }
  dist(o) { return this.pos.distanceTo(o.pos); }
  dirTo(p) { const d = V(p.x - this.pos.x, 0, p.z - this.pos.z); return d.lengthSq() < 1e-4 ? V(Math.sin(this.yaw), 0, Math.cos(this.yaw)) : d.normalize(); }
  face(p) { const d = this.dirTo(p); this.yaw = Math.atan2(d.x, d.z); }
  lock(sec, pose) { this.state = 'cast'; this.lockT = sec; this.lockMax = sec; this.ultLock = pose === 'm_ult'; this.atk = null; if (MOVES[pose]) this.anim = { keys: MOVES[pose], t: 0, i: -1 }; else { this.anim = null; this.fig.setPose(pose, 24); } }      // castId is raised by whoever starts the cast (castSkill), so timers made before or after the lock agree
  pose(p, rate = 30) { this.anim = { keys: [], t: 0, i: -1 }; this.fig.setPose(p, rate); }               // a skill takes the body over mid-move
  casting(id) { return this.state === 'cast' && (id === undefined || id === this.castId); }
  guarding() { return this.state === 'guard'; }
  launch(v) { this.vel.copy(v); this.onGround = false; this.state = this.alive ? 'air' : 'dead'; }
  free() { return this.state === 'move' || this.state === 'jump' || this.state === 'guard' || this.state === 'charge'; }
  trySkill(slot) {
    if (!this.onGround && slot === 'u') slot = 'au'; else if (!this.onGround && slot === 'i') slot = 'ai';      // U and I are different moves in the air
    const s = this.hero.skills[slot]; if (!s || (this.cds[slot] || 0) > 0) return false;
    const cost = slot === 'ult' ? ULT_COST : (s.cost || (slot === 'mode' ? 100 : 25));
    if (this.en < cost) { if (this.idx === 0) $('slots').classList.add('low'), setTimeout(() => $('slots').classList.remove('low'), 200); return false; }
    this.en -= cost; this.cds[slot] = slot === 'ult' ? 1 : Math.max(0.5, (s.cd || 60) / 60);
    return castSkill(g, this, slot);
  }
  startAttack(kind, i = 0) {
    const air = !this.onGround, list = kind === 'launcher' ? [DATA.launcher] : kind === 'sweep' ? [DATA.sweep] : kind === 'dive' ? [DIVE] : air ? DATA.air : this.hero.combo, d = list[Math.min(i, list.length - 1)], f = this.foe;
    const bl = this.fig.bladed, names = kind === 'launcher' ? ['up'] : kind === 'sweep' ? ['sw'] : kind === 'dive' ? ['dv'] : bl ? ['s1', 's2', 's3', 'a4'] : ['a1', 'a2', 'a3', 'a4'], nm = names[Math.min(i, names.length - 1)];
    const st = kind === 'combo' && !air ? (STYLES[this.hero.melee] || STYLES[bl ? 'sword' : 'fist'])[Math.min(i, 3)] : null, ex = (st && st[3]) || {};      // each hero's own way of fighting
    const reach = (d.box[0] + d.box[2]) / PX + 0.6 + (ex.far || 0);
    this.fig.unspin();
    if (this.dist(f) < 9) this.face(f.pos);
    const gap = this.dist(f) - reach * 0.8;
    this.atk = { d, i, n: list.length, kind, t: 0, hitDone: false, swung: false, queued: false, w: st ? POSES[st[0]] : POSES[nm + 'w'], s: st ? POSES[st[1]] : POSES[nm + 's'], tilt: st ? st[2] : null, ex, reach, lunge: this.onGround && gap > 0 && gap < 3.2 ? gap : 0 };
    this.state = 'attack'; this.atkSeq++;
    if (air && kind !== 'dive') this.vel.y = Math.max(this.vel.y, 2.5);
    if (kind === 'dive') this.atk.dir = this.dirTo(f.pos);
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
    if (this.flashT > 0) { this.flashT -= dt; if (!this.lit) { this.lit = true; this.fig.tint(0xffffff, 0.4); } } else if (this.lit) { this.lit = false; this.fig.tint(0, 0); }      // struck: white for a few frames
    { const away = inp.move.lengthSq() > 0.02 && inp.move.dot(this.dirTo(f.pos)) < -0.45; this.backT = away ? this.backT + dt : 9; if (!away) this.backT = 9; else if (this.backT > 9) this.backT = 0; }     // holding away from them is a guard; just pressed, a perfect one
    const want = inp.move, moving = want.lengthSq() > 0.02;
    // leaving states
    if (this.state === 'hurt') { this.stunT -= dt; if (this.stunT <= 0) { this.state = this.onGround ? 'move' : 'jump'; this.comboTaken = 0; } }
    else if (this.state === 'air' && this.onGround) {                  // thrown down: one bounce if it was hard, then a slide, then up
      const hard = this.landV < -9 || Math.hypot(this.vel.x, this.vel.z) > 5;
      fx.dust(this.pos, hard ? 12 : 6, hard ? 2 : 1.4); fx.shake = Math.max(fx.shake, hard ? 0.22 : 0.1);
      if (hard && !this.bounced) { this.bounced = true; this.vel.x *= 0.55; this.vel.z *= 0.55; this.vel.y = Math.min(5.5, -this.landV * 0.32 + 2); this.onGround = false; this.pos.y = 0.05; fx.crack(this.pos, 1.6, 8); fx.ring(this.pos.clone().setY(0.15), 0.3, 2.6, 0.3, 0xffffff, UP, 0.06); }
      else { this.state = 'down'; this.t = 0; this.vel.x *= 0.6; this.vel.z *= 0.6; this.bounced = false; }
    }
    else if (this.state === 'down' && this.t > 0.55) { this.state = 'getup'; this.t = 0; this.invuln = 0.5; }
    else if (this.state === 'getup' && this.t > 0.26) { this.state = 'move'; this.comboTaken = 0; }
    else if (this.state === 'cast') { this.lockT -= dt; if (this.lockT <= 0) this.state = this.onGround ? 'move' : 'jump'; }
    else if (this.state === 'dash' && this.t > 0.17) { this.vel.multiplyScalar(0.3); this.state = this.onGround ? 'move' : 'jump'; }
    else if (this.state === 'guard' && (!inp.guard || !this.onGround)) this.state = 'move';
    else if (this.state === 'charge' && !inp.charge) this.state = 'move';
    else if (this.state === 'jump' && this.onGround) this.state = 'move';
    // acting
    const cancel = this.state === 'attack' && this.atk && this.atk.hitDone;
    const early = this.state === 'attack' && this.atk && this.atk.t < 0.16 && (inp.skill === 'ju' || inp.skill === 'ji');     // J and U pressed together: the J that started gives way
    const dashOut = inp.dash && this.state === 'cast' && !this.ultLock && this.dashCd <= 0 && this.lockMax - this.lockT > 0.24;      // a skill that has gone out can be dashed out of
    if (dashOut) { this.castId++; this.state = this.onGround ? 'move' : 'jump'; this.lockT = 0; this.fig.unspin && this.fig.unspin(); }
    if (this.free() || cancel || early) {
      if (inp.skill && this.trySkill(inp.skill)) { /* the skill took over */ }
      else if (inp.dash && this.dashCd <= 0) {
        const d = moving ? want.clone().normalize() : V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        this.state = 'dash'; this.t = 0; this.atk = null; this.vel.copy(d).multiplyScalar(19); this.invuln = 0.2; this.dashCd = 0.55; this.yaw = Math.atan2(d.x, d.z); fx.dust(this.pos, 5); fx.burst(this.center(), this.hero.fx, 8, 3, [0.7, 0.05], 0.25, 0.3);
      }
      else if (cancel && this.atk.kind === 'launcher' && inp.jump) { this.atk = null; this.vel.y = 12.5; this.jumps = 1; this.onGround = false; this.state = 'jump'; fx.dust(this.pos, 4); }     // the launcher that hit is cancelled by a jump: follow them up
      else if (this.free()) {
        if (inp.jump && (this.onGround || this.jumps < 2)) { this.vel.y = this.jumps ? 10.5 : 11.5; this.jumps++; this.onGround = false; this.state = 'jump'; fx.dust(this.pos, 4); }
        else if (inp.launcher && this.onGround) this.startAttack('launcher');
        else if (inp.sweep && this.onGround) this.startAttack('sweep');
        else if (inp.dive && !this.onGround && this.pos.y > 0.8) this.startAttack('dive');
        else if (inp.atk) this.startAttack('combo', 0);
        else if (inp.guard && this.onGround && this.state !== 'guard') { this.state = 'guard'; this.guardT = 0; }
        else if (inp.charge && this.onGround && this.state === 'move' && !moving) this.state = 'charge';
      }
    }
    // each state's own work
    if (this.state === 'attack' && this.atk) {
      const a = this.atk, d = a.d; a.t += dt; const fr = a.t * 60;
      if (inp.atk && fr > 2) a.queued = true;
      if (a.kind === 'dive') { this.vel.copy(a.dir).multiplyScalar(13).setY(-17); fx.trail(this.center(), this.hero.fx, 0.8, 0.25); if (this.onGround && fr > 3) { fx.dust(this.pos, 8, 1.6); this.atk = null; this.state = 'move'; } }
      if (!this.atk) { /* the dive landed */ } else {
      this.fig.setPose(fr < d.hitAt ? blend(a.w, a.s, Math.max(0, fr / d.hitAt) ** 2) : a.s, a.ex.fast ? 54 : 34);
      if (fr < d.hitAt && a.lunge) this.pos.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), a.lunge / (d.hitAt / 60) * dt);
      if (fr >= d.hitAt && !a.swung) { a.swung = true; g.swing(this, a); }
      if (!a.hitDone && fr >= d.hitAt && fr <= d.hitEnd + 1) {
        const to = f.pos.clone().sub(this.pos), ahead = to.x * Math.sin(this.yaw) + to.z * Math.cos(this.yaw), dy = Math.abs(to.y);
        if (flat(to).length() < a.reach && ahead > -0.3 && dy < 1.9) {
          const last = (a.kind === 'combo' && a.i === a.n - 1) || a.kind === 'sweep' || a.kind === 'dive', lau = a.kind === 'launcher', air = a.kind === 'combo' && !this.onGround;
          const r = g.hit(this, f, d.dmg * (this.hero.tune > 1 ? 1 + (this.hero.tune - 1) * 0.5 : 1), { kx: (d.kx || 1) * KX * (last ? 0.8 : 0.45), ky: lau ? 13 : air ? (a.i === a.n - 1 ? -9 : 5.5) : d.ky ? -d.ky * KY : 0, stun: d.stun + 6, heavy: !!d.heavy || lau || a.kind === 'dive', down: !!d.down || a.kind === 'sweep' || a.kind === 'dive', launch: lau });
          if (r !== 'miss') { a.hitDone = true; if (r === 'hit' && a.kind === 'combo' && a.i === a.n - 1 && this.onGround) g.finisher(this, f); if (air && a.i < a.n - 1) this.vel.y = Math.max(this.vel.y, 5.5); if (!this.fig.bladed) fx.burst(f.center(), this.hero.fx, 6, 4, [0.5, 0.05], 0.2, 0.2); }
        }
      }
      const next = a.queued && a.i < a.n - 1 && a.kind === 'combo';
      if ((a.hitDone && next && fr >= d.hitEnd + 1) || fr >= d.dur) { if (next) this.startAttack('combo', a.i + 1); else { this.atk = null; this.fig.unspin(); this.state = this.onGround ? 'move' : 'jump'; } }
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
      if (this.chargeT > 0.28) { this.chargeT = 0; fx.ring(this.pos.clone().setY(0.12), 2.6, 0.5, 0.3, this.hero.fx[0], UP, 0.05); fx.shake = Math.max(fx.shake, 0.04); if (!this.charged) { this.charged = true; fx.crack(this.pos, 1.8, 6); fx.dust(this.pos, 8, 1.6); } }
    } else this.charged = false;
    // moving
    const ctl = this.state === 'move' || this.state === 'jump', speed = 6.4 * (this.slowT > 0 ? 0.55 : 1) * (this.buff ? 1.12 : 1);
    if (ctl) {
      const k = Math.min(1, dt * (this.onGround ? 14 : 4));
      this.vel.x += (want.x * speed - this.vel.x) * k; this.vel.z += (want.z * speed - this.vel.z) * k;
      const targetYaw = moving ? Math.atan2(want.x, want.z) : (this.dist(f) < 14 && this.onGround ? Math.atan2(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : this.yaw);
      let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * (moving ? 16 : 7));
    } else if (this.state !== 'dash' && this.onGround) { const k = Math.min(1, dt * (this.state === 'down' ? 3.2 : 9)); this.vel.x *= 1 - k; this.vel.z *= 1 - k; if (this.state === 'down' && Math.hypot(this.vel.x, this.vel.z) > 1.5 && Math.random() < 0.4) fx.dust(this.pos, 1, 1); }
    if (!this.onGround && this.state !== 'dash') this.vel.y -= GRAV * dt;
    if (this.state === 'dash') this.vel.y = 0;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { this.pos.y = 0; if (!this.onGround) { this.onGround = true; this.jumps = 0; this.landV = this.vel.y; } this.vel.y = Math.max(0, this.vel.y); }
    const r = Math.hypot(this.pos.x, this.pos.z); if (r > ARENA) { this.pos.x *= ARENA / r; this.pos.z *= ARENA / r; }
    for (const pl of pillars) if (pl.alive && this.pos.y < pl.h) {
      const dx = this.pos.x - pl.x, dz = this.pos.z - pl.z, d = Math.hypot(dx, dz);
      if (d < pl.r + 0.45 && d > 1e-3) {
        if ((this.state === 'air' || this.state === 'hurt' || this.state === 'dead') && Math.hypot(this.vel.x, this.vel.z) > 6) { g.blast(V(pl.x, this.pos.y + 1, pl.z), 2.6, 30, true); if (this.alive) g.damage(f, this, 5, true); this.vel.x *= 0.4; this.vel.z *= 0.4; }
        else { const k = (pl.r + 0.45) / d; this.pos.x = pl.x + dx * k; this.pos.z = pl.z + dz * k; }
      }
    }
    for (const hs of houses) if (hs.alive && this.pos.y < hs.h) {         // a standing shrine is solid; thrown into it hard, you go through it
      const L = toHouse(hs, this.pos), ox = hs.hw + 0.45 - Math.abs(L.x), oz = hs.hd + 0.45 - Math.abs(L.z);
      if (ox <= 0 || oz <= 0) continue;
      if ((this.state === 'air' || this.state === 'hurt' || this.state === 'dead' || this.state === 'dash') && Math.hypot(this.vel.x, this.vel.z) > 6) { g.blast(this.center(), 3.2, 46, true); fx.dust(this.pos, 10, 2.2); if (this.alive && this.state !== 'dash') g.damage(f, this, 6, true); this.vel.x *= 0.6; this.vel.z *= 0.6; }
      else { if (ox < oz) L.x += Math.sign(L.x || 1) * ox; else L.z += Math.sign(L.z || 1) * oz; const w = fromHouse(hs, L); this.pos.x = w.x; this.pos.z = w.z; }
    }
    // the pose and the body
    const sp = Math.hypot(this.vel.x, this.vel.z), fig = this.fig;
    if (this.state === 'move') { if (sp > 1) { this.phase += dt * sp * 1.9; const sw = Math.sin(this.phase), rp = blend(fig.run[0], fig.run[1], 0.5 + 0.5 * sw); rp.hy = (rp.hy || 0) + 0.05 * (1 - Math.abs(sw)); rp.lean = 3 * sw; fig.setPose(rp, 30); if (Math.random() < dt * 6) fx.dust(this.pos, 1, 0.7); } else fig.setPose(fig.stance, 10); }
    else if (this.state === 'jump') fig.setPose(this.vel.y > 0 ? 'jump' : 'fall', 14);
    else if (this.state === 'guard') fig.setPose('guard', 26);
    if (this.blockT > 0 && this.state === 'move') fig.setPose('guard', 40);
    else if (this.state === 'dash') { fig.setPose('dash', 30); fx.trail(this.center(), this.hero.fx, 0.9, 0.25); }
    else if (this.state === 'charge') fig.setPose('charge', 14);
    else if (this.state === 'hurt') { if (this.hp < (this.hpSeen ?? this.hp)) this.hurtK = !this.hurtK; fig.setPose(this.hurtK ? 'hurt2' : 'hurt', 30); }
    else if (this.state === 'air') fig.setPose('air', 20);
    else if (this.state === 'down' || this.state === 'dead') fig.setPose(this.onGround ? 'down' : 'air', 16);
    else if (this.state === 'getup') fig.setPose('getup', 20);
    else if (this.state === 'win') fig.setPose(fig.win || 'win', 8);
    if (fig.blink) { this.blinkT = (this.blinkT ?? 1 + Math.random() * 3) - dt; fig.blink(this.blinkT > 0 && this.blinkT < 0.11); if (this.blinkT <= 0) this.blinkT = 2.2 + Math.random() * 3.2; }      // blinks every two to five seconds
    if (fig.setExpr) { const st = this.state, ult = this.anim && this.anim.keys === MOVES.m_ult; fig.setExpr(['hurt', 'air', 'down', 'dead', 'getup'].includes(st) ? 'hurt' : ult || st === 'charge' ? 'shout' : ['attack', 'cast', 'dash', 'guard'].includes(st) ? (this.atk && this.atk.i === 3 ? 'shout' : 'angry') : 'calm'); }
    this.hpSeen = this.hp;
    fig.update(dt); fig.root.position.copy(this.pos); fig.root.rotation.y = this.yaw;
    if (this.state === 'charge') { fig.root.position.x += (Math.random() - 0.5) * 0.02; fig.root.position.z += (Math.random() - 0.5) * 0.02; }
    this.ice.visible = this.frozenT > 0; if (this.ice.visible) this.ice.position.copy(this.pos).setY(this.pos.y + 1);
  }
}
const NONE = { move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, guard: false, charge: false, skill: null };
const DIVE = { dur: 70, hitAt: 3, hitEnd: 68, box: [0, -40, 30, 40], dmg: 11, kx: 2, stun: 30, down: true };

// ───────── input: the keyboard for player one, a bot for player two ─────────
const held = new Set(), pressed = new Set();
addEventListener('keydown', (e) => { if (!e.repeat) pressed.add(e.code); held.add(e.code); if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
const camFwd = V(0, 0, -1);
let wAt = -9, jAt = -9;                                             // when W and J were last pressed: W then J at once is the launcher, J with U or I the J+ moves
function keyboard() {
  const me = g.P[0], sh = held.has('ShiftLeft') || held.has('ShiftRight'), tap = (c) => pressed.has(c), right = V(-camFwd.z, 0, camFwd.x), m = V();
  const w = held.has('KeyW'), sd = held.has('KeyS'), now = performance.now();
  if (tap('KeyW')) wAt = now; if (tap('KeyJ')) jAt = now;
  if (w) m.add(camFwd); if (sd) m.sub(camFwd); if (held.has('KeyD')) m.add(right); if (held.has('KeyA')) m.sub(right);
  if (m.lengthSq() > 0) m.normalize();
  const low = sd || sh, wj = now - wAt < 220, withJ = held.has('KeyJ') || now - jAt < 140, air = me && !me.onGround;
  let skill = null;
  if (tap('KeyU')) skill = withJ && !air ? 'ju' : low ? 'su' : w && !air ? 'wu' : 'u';
  else if (tap('KeyI')) skill = withJ && !air ? 'ji' : low ? 'si' : w && me && me.en >= ULT_COST ? 'ult' : 'i';
  else if (tap('KeyO')) skill = low ? 'mode' : 'wo'; else if (tap('KeyP')) skill = 'ult'; else if (tap('KeyH')) skill = 'su'; else if (tap('KeyY')) skill = 'si';
  const j = tap('KeyJ');
  return { move: m, jump: tap('Space') || tap('KeyK'), atk: j && !sh && !(wj && !air) && !(sd && true), launcher: j && (sh || wj) && !air, sweep: j && sd && !sh && !air, dive: j && sd && air, dash: tap('KeyL'), guard: sh && !skill && !j, charge: held.has('KeyE'), skill };
}
const RANGED = new Set(['shot', 'strike', 'pillar', 'wave', 'beam', 'summon', 'hold', 'pull', 'field']), CLOSE = new Set(['rush', 'rise', 'area', 'blink', 'counter', 'buff', 'palm']);
const DIFF = { easy: { guard: 0.12, skill: 0.25, react: 0.45, combo: 2 }, normal: { guard: 0.4, skill: 0.6, react: 0.25, combo: 4 }, hard: { guard: 0.75, skill: 1.1, react: 0.12, combo: 4 } };
function bot(me) {
  const o = me.foe, ai = me.ai || (me.ai = { seq: 0, guardT: 0, think: 0, strafe: 1, press: 0, want: 0, plan: 'close', planT: 0 }), D = DIFF[g.diff] || DIFF.normal;
  const inp = { move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, guard: false, charge: false, skill: null }, d = me.dist(o), dt = 1 / 60;
  if (!o.alive || !me.alive) return inp;
  ai.think -= dt; ai.guardT -= dt; ai.press -= dt; ai.planT -= dt;
  if (o.atkSeq !== ai.seq) { ai.seq = o.atkSeq; if (d < 3.6 && Math.random() < D.guard) ai.guardT = 0.45; }       // sees a swing coming
  if (o.state === 'cast' && d < 12 && ai.think <= 0 && Math.random() < D.guard * 0.6) { if (Math.random() < 0.5) ai.guardT = 0.6; else { inp.dash = true; ai.strafe *= -1; } ai.think = D.react; }
  if (ai.guardT > 0 && me.onGround) { inp.guard = true; return inp; }
  const to = me.dirTo(o.pos), side = V(-to.z, 0, to.x).multiplyScalar(ai.strafe);
  if (!me.onGround && me.pos.y > 1.5 && d < 7 && ai.think <= 0) { ai.think = 0.4; if (Math.random() < 0.5) inp.dive = true; else inp.skill = Math.random() < 0.5 ? 'u' : 'i'; return inp; }
  const ready = (set) => ['u', 'su', 'i', 'si', 'wo'].filter((s) => me.hero.skills[s] && set.has(me.hero.skills[s].kind) && (me.cds[s] || 0) <= 0 && me.en >= (me.hero.skills[s].cost || 25));
  if (ai.planT <= 0) { ai.planT = 1.2 + Math.random() * 1.6; ai.plan = Math.random() < 0.7 ? 'close' : 'range'; if (Math.random() < 0.3) ai.strafe *= -1; }
  if (me.en >= ULT_COST && o.hp < o.hpMax * 0.55 && d < 30 && ai.think <= 0) { inp.skill = 'ult'; ai.think = 0.5; return inp; }
  if (me.state === 'attack' && me.atk) {                              // in a combo: keep pressing, then cancel into a skill
    if (me.atk.hitDone && me.atk.i >= 2 && Math.random() < D.skill * 0.06) { const s = ready(CLOSE).concat(ready(RANGED)); if (s.length) inp.skill = s[Math.random() * s.length | 0]; }
    if (me.atk.hitDone && me.atk.i >= 1 && !inp.skill && Math.random() < D.skill * 0.02 && me.en >= 30) inp.skill = Math.random() < 0.5 ? 'ju' : 'ji';
    if (ai.press <= 0 && me.atk.i < D.combo - 1) { inp.atk = true; ai.press = 0.12; }
    return inp;
  }
  if (d > 9 || ai.plan === 'range') {
    if (ai.think <= 0 && Math.random() < D.skill * 0.05) { const s = ready(RANGED); if (s.length) { inp.skill = s[Math.random() * s.length | 0]; ai.think = 0.6; return inp; } }
    if (d > 16 && me.en < 80 && o.state !== 'cast') { inp.charge = true; return inp; }
    inp.move.copy(ai.plan === 'close' || d > 13 ? to : side).addScaledVector(side, ai.plan === 'close' ? 0.25 : 0.5).normalize();      // a bot that means to close in walks in; it used to circle at ten metres and never attack a player who stood still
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
function clearFighters() { for (const f of g.P) { scene.remove(f.fig.root); scene.remove(f.ice); } g.P = []; }
function newRound() {
  const [a, b] = g.heroes; clearFighters(); buildStage();
  for (const t of g.timers) { try { t.done && t.done(); } catch (e) { /* its fighter is gone */ } } fx.clear();
  g.P = [new Fighter(HEROES[a], 0), new Fighter(HEROES[b], 1)]; g.P[0].foe = g.P[1]; g.P[1].foe = g.P[0];
  g.timers = []; g.freeze = 0; g.timeScale = 1; g.cine = null; g.bars(false); g.sky(0); g.dim = 0.01; g.skyStep(1); g.phase = 'intro'; g.introT = 1.3; g.clock = 99;
  g.banner('ROUND ' + g.round, 'Fight!'); hudNames(); camPos.set(0, 5, 17); camLook.set(0, 1.2, 0);
}
function startMatch(a, b, o = {}) {
  g.heroes = [HEROES[a] ? a : 'kael', HEROES[b] ? b : 'sen']; g.round = 1; g.wins = [0, 0]; if (o.diff) g.diff = o.diff; g.botP1 = !!o.botP1; g.dummy = !!o.dummy;
  $('select').style.display = 'none'; $('hud').style.display = 'block'; newRound();
}
function tick(dt) {
  if (g.phase === 'select') { fx.update(dt); return; }
  if (g.freeze > 0) { g.freeze -= dt; return; }                        // hit-stop: the world holds still; keys pressed meanwhile are kept for the next step
  g.now += dt;
  const fighting = g.phase === 'fight', [A, B] = g.P;
  if (g.phase === 'intro') { g.introT -= dt; if (g.introT <= 0) g.phase = 'fight'; }
  const iA = fighting && !g.cineLock() ? (g.botP1 ? bot(A) : keyboard()) : NONE, iB = fighting && !g.cineLock() && !g.dummy ? bot(B) : NONE;
  pressed.clear();
  A.update(dt, iA); B.update(dt, iB);
  const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);          // two bodies do not share a spot
  if (d < 0.8 && Math.abs(A.pos.y - B.pos.y) < 1.5 && A.state !== 'cast' && B.state !== 'cast' && A.state !== 'dash' && B.state !== 'dash') { const k = (0.8 - d) / 2 / (d || 1); A.pos.x -= dx * k; A.pos.z -= dz * k; B.pos.x += dx * k; B.pos.z += dz * k; }
  g.runTimers(dt);
  { const t0 = performance.now(); world.timestep = dt; world.step(); syncPieces(false); g.physMs = performance.now() - t0; }      // g.physMs: the last physics step, for tests
  fx.update(dt); g.skyStep(dt);
  if (fighting) { g.clock -= dt; A.en = Math.min(A.enMax, A.en + 3 * dt); B.en = Math.min(B.enMax, B.en + 3 * dt); if (g.clock <= 0) { const lose = A.hp / A.hpMax < B.hp / B.hpMax ? A : B; lose.hp = 0; g.ko(lose, lose.foe); } }
  if (g.phase === 'ko' && performance.now() - g.koAt > 900) g.timeScale = 1;
  if (g.phase === 'ko' && performance.now() - g.koAt > 3200) {
    const w = g.wins[0] >= 2 ? 0 : g.wins[1] >= 2 ? 1 : -1;
    if (w >= 0) { g.phase = 'over'; g.P[w].state = 'win'; g.banner(g.P[w].hero.name + ' WINS', 'Enter: new match   R: again', g.P[w].hero.color); }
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
      for (const f of g.P) {                                        // between the camera and a fighter: shrink it so the fighter shows
        const c = f.center(), ab = clrC.copy(c).sub(camera.position), L2 = ab.lengthSq(), t = Math.max(0, Math.min(1, p.clone().sub(camera.position).dot(ab) / L2));
        if (t > 0.05 && t < 0.92) { const off = camera.position.clone().addScaledVector(ab, t).distanceTo(p); k = Math.min(k, Math.max(0.45, off / r)); }
      }
      if (k < 0.999) { kept.push([m, m.scale.clone()]); m.scale.multiplyScalar(k); }
    }
  }
  // the ultimate's wide shot cuts away pillars standing near the lens, as fighting games do: a cap at the bottom of the
  // frame hid the disaster in 27 ultimates, and stepping the orbit round only moved where it showed
  const hid = [];
  if (g.cine && g.cine.wide && g.now < g.cine.until) for (const p of pieces) {
    if (!p.owner || p.owner.hw) continue;
    const t = p.body.translation(); if (Math.hypot(t.x - camera.position.x, t.z - camera.position.z) > 10) continue;
    const mtx = new THREE.Matrix4(); p.mesh.getMatrixAt(p.index, mtx); hid.push([p, mtx]); p.mesh.setMatrixAt(p.index, ZEROM); p.mesh.instanceMatrix.needsUpdate = true;
  }
  composer.render();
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
let castK = 0;      // while a skill is cast the camera swings out to the side, so what crosses between the fighters is seen across the picture
function cameraStep(dt) {
  if (g.phase === 'select') { const a = performance.now() / 9000; camera.position.set(Math.cos(a) * 30, 9, Math.sin(a) * 30); camera.lookAt(0, 3, 0); return; }
  const [A, B] = g.P, p = A.pos, q = B.pos;
  const d = flat(p).sub(flat(q)), sep = d.length(); if (sep > 0.8) camDir.lerp(d.normalize(), Math.min(1, dt * 2.5)).normalize();
  let want, look, fov = 50;
  if (g.cine && g.now < g.cine.until) {
    const w = g.cine.who, a = g.now * 0.9;
    if (g.cine.wide) { const R = g.cine.high ? 17 : 11; want = w.pos.clone().add(V(Math.cos(a * 0.5) * R, g.cine.high ? 9.5 : 6, Math.sin(a * 0.5) * R)); for (let k = 0; k < 16 && !clearOfStage(want, 4.2); k++) { const b = a * 0.5 + (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2) * 0.22; want.set(w.pos.x + Math.cos(b) * R, want.y, w.pos.z + Math.sin(b) * R); } look = w.center().setY(g.cine.high ? 3.4 : w.pos.y + 1); fov = g.cine.high ? 56 : 46; }      // the ultimate's wide shot: back far enough that its giants stay off the lens
    else { const fwd = V(Math.sin(w.yaw), 0, Math.cos(w.yaw)); want = w.center().addScaledVector(fwd, 3.4).add(V(fwd.z * 1.2, -0.3, -fwd.x * 1.2)); look = w.center().setY(w.pos.y + 1.35); fov = 36; }
  } else {
    castK += ((A.state === 'cast' || B.state === 'cast' ? 1 : 0) - castK) * Math.min(1, dt * (A.state === 'cast' || B.state === 'cast' ? 9 : 2.2));
    const side = V(camDir.z, 0, -camDir.x), back = 3.5 + Math.min(8, sep * 0.3);
    want = p.clone().addScaledVector(camDir, back).addScaledVector(side, 1.35).setY(2.0 + sep * 0.09 + p.y * 0.6);
    look = p.clone().lerp(q, 0.42).setY(1.25 + (p.y + q.y) * 0.3);
    // the skill camera (Ray, round 15: "closer skill camera"): while a skill is cast it comes in to the side of the two
    // fighters, about 6.5 m from the middle of them at 7 m apart, so the caster, the target and what crosses between
    // them fill the picture. Past 18 m apart it stays out wide
    const k = castK * (sep < 18 ? 1 : Math.max(0, 1 - (sep - 18) / 6));
    if (k > 0.001) {
      const mid = p.clone().lerp(q, 0.5), cw = mid.clone().addScaledVector(camDir, sep * 0.5 + 1.2).addScaledVector(side, 2.2 + sep * 0.35).setY(2.2 + sep * 0.05 + p.y * 0.6);
      want.lerp(cw, k); look.lerp(mid.setY(1.35 + (p.y + q.y) * 0.3), k); fov = 50 - 3 * k;
    }
    const r = Math.hypot(want.x, want.z); if (r > ARENA + 12) { want.x *= (ARENA + 12) / r; want.z *= (ARENA + 12) / r; }
    if (r > 19) want.y += Math.min(2.2, (r - 19) * 0.4);                 // over the low walls at the edge
    for (const hs of houses) if (hs.alive) for (let k = 0; k <= 8; k++) {   // a shrine between the camera and you: rise over its roof
      const t = k / 8, L = toHouse(hs, { x: want.x + (p.x - want.x) * t, z: want.z + (p.z - want.z) * t });
      if (Math.abs(L.x) < hs.hw + 0.8 && Math.abs(L.z) < hs.hd + 0.8) { want.y = Math.max(want.y, hs.h + 1.5 - t * 3); break; }
    }
    for (const pl of pillars) if (pl.alive) {                              // a pillar between the camera and you: step the camera round it
      const ax = p.x - want.x, az = p.z - want.z, L2 = ax * ax + az * az, t = Math.max(0, Math.min(1, ((pl.x - want.x) * ax + (pl.z - want.z) * az) / L2));
      const ox = want.x + ax * t - pl.x, oz = want.z + az * t - pl.z, d = Math.hypot(ox, oz);
      if (d < 1.6 && t < 0.97) { const k = (1.9 - d) / (d || 1) * (1 - t * 0.5); want.x += (d ? ox : -az) * k; want.z += (d ? oz : ax) * k; }
    }
  }
  camPos.lerp(want, Math.min(1, dt * 6)); camLook.lerp(look, Math.min(1, dt * 9));
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();
  camera.position.copy(camPos); camera.lookAt(camLook);
  camFwd.copy(flat(camLook).sub(flat(camPos))).normalize();
  sun.target.position.set(0, 0, 0);
  fx.applyShake(camera); camera.rotateZ((Math.random() * 2 - 1) * Math.min(1, fx.shake) ** 2 * 0.05);      // the shake turns the camera too, by the square of its strength
}

// ───────── the HUD ─────────
const SLOTS = [['u', 'U'], ['su', '⇧U'], ['i', 'I'], ['si', '⇧I'], ['wo', 'O'], ['mode', '⇧O'], ['ult', 'P']];
function hudNames() {
  g.P.forEach((f, i) => { $('n' + i).innerHTML = `<img src="assets/heroes/hero_${f.hero.id}.png" onerror="this.remove()"><b>${f.hero.name}</b> <i>${f.hero.title}</i>`; $('hp' + i).style.background = `linear-gradient(90deg, ${f.hero.color}, ${f.hero.colorHi})`; $('w' + i).textContent = '●'.repeat(g.wins[i]) + '○'.repeat(2 - g.wins[i]); });
  $('slots').innerHTML = SLOTS.map(([s, k]) => { const sk = g.P[0].hero.skills[s]; return sk ? `<div class="slot" id="s_${s}" title="${sk.desc.replace(/"/g, '&quot;')}"><em>${k}</em><b>${sk.name}</b><span>${s === 'ult' ? 'full' : sk.cost || ''} · ${sk.kind}</span><s></s><u></u></div>` : ''; }).join('');
}
const pool = [];
function hud() {
  if (g.phase === 'select' || !g.P.length) return;
  g.P.forEach((f, i) => { $('hp' + i).style.width = Math.max(0, f.hp / f.hpMax * 100) + '%'; $('en' + i).style.width = f.en / f.enMax * 100 + '%'; $('en' + i).classList.toggle('full', f.en >= ULT_COST); });
  $('clock').textContent = Math.max(0, Math.ceil(g.clock));
  const me = g.P[0];
  for (const [s] of SLOTS) { const el = $('s_' + s); if (!el) continue; const sk = me.hero.skills[s], cd = Math.max(0, me.cds[s] || 0), cost = s === 'ult' ? ULT_COST : sk.cost || 0; el.classList.toggle('no', me.en < cost); el.lastChild.style.height = Math.min(100, cd / Math.max(0.5, (sk.cd || 60) / 60) * 100) + '%'; el.children[3].textContent = cd > 0.05 ? cd.toFixed(1) : ''; if (el._cd > 0.05 && cd <= 0.05) { el.classList.remove('ready'); void el.offsetWidth; el.classList.add('ready'); } el._cd = cd; }
  const c = Math.max(g.P[0].combo, 0); $('combo').textContent = c > 1 ? c + ' HITS' : ''; $('combo').style.opacity = c > 1 ? 1 : 0;
  for (const el of pool) el.style.display = 'none';
  g.texts = g.texts.filter((t) => (t.t += 1 / 60) < 0.8);
  g.texts.slice(-14).forEach((t, i) => {
    const el = pool[i] || (pool[i] = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'num' })));
    const v = t.p.clone().setY(t.p.y + t.t * 1.4).project(camera); if (v.z > 1) return;
    el.style.display = 'block'; el.textContent = t.str; el.style.color = t.color; el.style.fontSize = (t.big ? 30 : 20) + 'px'; el.style.opacity = 1 - (t.t / 0.8) ** 3;
    el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px';
  });
}
function buildSelect() {
  const grid = $('grid'); let pick = [];
  grid.innerHTML = DATA.heroes.map((h) => `<button data-id="${h.id}" style="--c:${h.color};--h:${h.colorHi};background-image:linear-gradient(180deg, transparent 45%, rgba(8,10,18,.92)), url(assets/heroes/hero_${h.id}.png)"><b>${h.name}</b><span>${h.element}</span></button>`).join('');
  const say = () => { $('pickline').textContent = pick.length === 0 ? 'Choose your hero' : `${HEROES[pick[0]].name} against… (choose the opponent, or press Enter for a random one)`; };
  grid.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pick.push(b.dataset.id); b.classList.add('on'); if (pick.length === 2) { startMatch(pick[0], pick[1]); pick = []; grid.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); } say(); };
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && g.phase === 'select' && pick.length === 1) { const ids = DATA.heroes.map((h) => h.id); startMatch(pick[0], ids[Math.random() * ids.length | 0]); pick = []; grid.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); say(); }
    else if (e.code === 'Enter' && g.phase === 'over') showSelect();
    else if (e.code === 'KeyR' && (g.phase === 'over' || e.shiftKey) && g.heroes) startMatch(...g.heroes);
    else if (e.code === 'Escape' && g.phase !== 'select') showSelect();
    else if (e.code === 'F1' || e.code === 'Tab') $('help').classList.toggle('show');
  });
  $('diff').onchange = (e) => { g.diff = e.target.value; }; $('diff').value = g.diff; say();
}
function showSelect() { g.phase = 'select'; clearFighters(); $('select').style.display = 'flex'; $('hud').style.display = 'none'; $('banner').classList.remove('show'); }

// ───────── the loop ─────────
let last = performance.now(), acc = 0;
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  if (!window.__manual) { acc += real; let n = 0; while (acc >= 1 / 60 && n < 4) { tick(1 / 60 * g.timeScale); acc -= 1 / 60; n++; } cameraStep(real); draw(); hud(); }
  requestAnimationFrame(frame);
}
buildSelect(); buildStage();
window.__sw = {
  g, HEROES, start: startMatch, kit: HAS_KIT, kitParts, renderer,
  advance(sec, fight = true) { window.__manual = true; if (fight && g.phase === 'intro') { g.introT = 0; g.phase = 'fight'; } const n = Math.round(sec * 60); const t0 = performance.now(); for (let i = 0; i < n; i++) { tick(1 / 60 * g.timeScale); cameraStep(1 / 60); } g.tickMs = performance.now() - t0; draw(); g.drawMs = performance.now() - t0 - g.tickMs; hud(); return n; },
  // a still of one skill: the hero casts it at a standing dummy 7 m away and the picture is taken `at` seconds in
  async still(id, slot, at = 0.6, name, close = false) { startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); this.advance(0.3); const A = g.P[0]; A.en = 300; A.pos.set(-3.5, 0, 0); g.P[1].pos.set(3.5, 0, 0); this.advance(0.1); if (slot === 'j') { for (let k = 0; k < 4; k++) { this.tap('KeyJ'); this.advance(0.16); } } else A.trySkill(slot); this.advance(at); if (close) { const f = V(Math.sin(A.yaw), 0, Math.cos(A.yaw)); camera.fov = 40; camera.updateProjectionMatrix(); camera.position.copy(A.pos).addScaledVector(f, 3.0).add(V(f.z * 2.6, 1.5, -f.x * 2.6)); camera.lookAt(A.pos.clone().setY(A.pos.y + 1.0)); draw(); } return this.save(name || id + '_' + slot); },
  // one hero's review set: look, melee, four skills and the ultimate, saved as r_<id>_0 .. r_<id>_7
  async review(id) {
    { const cv = renderer.domElement; if (Math.abs(cv.width / cv.height - 16 / 9) > 0.03) throw new Error('review stills need a 16:9 page (resize the pane to 1280x720 first), got ' + cv.width + 'x' + cv.height); }      // round 13's first sheets were shot in a portrait pane and squashed
    const T = { shot: 0.3, rush: 0.22, rise: 0.42, strike: 0.8, pillar: 0.55, wave: 0.5, beam: 0.42, area: 0.3, field: 1.2, summon: 0.6, hold: 0.6, pull: 0.3, blink: 0.3, counter: 0.4, buff: 0.4 }, k = HEROES[id].skills, out = [];
    await this.lineup([id], 'r_' + id + '_0'); camera.fov = 50; camera.updateProjectionMatrix();
    startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); this.advance(0.3); g.P[0].pos.set(-1.6, 0, 0); g.P[1].pos.set(1.6, 0, 0); this.advance(0.1); for (let i = 0; i < 3; i++) { this.tap('KeyJ'); this.advance(0.17); } this.tap('KeyJ'); this.advance(0.12); await this.save('r_' + id + '_1');
    let n = 2; for (const s of ['u', 'su', 'i', 'si', 'wo']) { if (!k[s] || n > 5) continue; await this.still(id, s, T[k[s].kind] || 0.4, 'r_' + id + '_' + n); out.push(s + ':' + k[s].kind); n++; }
    await this.still(id, 'ult', 2.4, 'r_' + id + '_6'); await this.still(id, 'ult', 3.95, 'r_' + id + '_7'); return out.join(' ');
  },
  // heroes standing in a row, close up: to judge the figures
  async lineup(ids, name = 'lineup', pose = 'idle', expr = null, close = false) {
    window.__manual = true; showSelect(); $('select').style.display = 'none'; buildStage(); for (const t of g.timers) { try { t.done && t.done(); } catch (e) { /* gone */ } } g.timers = []; fx.clear(); g.sky(0); g.dim = 0.01; g.skyStep(1); const figs = ids.map((id, i) => { const f = makeFigure(HEROES[id]); f.root.position.set((i - (ids.length - 1) / 2) * (close ? 0.55 : 1.15), 0, 0); f.root.rotation.y = -0.5; f.snap(pose === 'idle' ? f.stance : pose); if (expr && f.setExpr) f.setExpr(expr); if (close) f.root.rotation.y = 0; scene.add(f.root); return f; });
    const w = ids.length * 1.15; camera.fov = close ? 14 : 30; camera.updateProjectionMatrix(); camera.position.set(close ? 0 : w * 0.12, close ? 1.6 : 1.5, close ? 1.25 + ids.length * 0.75 : Math.max(4.6, w * 1.25)); camera.lookAt(0, close ? 1.55 : 0.98, 0); composer.render();      // close: faces only, looking straight at them
    const r = await this.save(name); figs.forEach((f) => scene.remove(f.root)); return r;
  },
  key(code, down = true) { if (down) { held.add(code); pressed.add(code); } else held.delete(code); },
  tap(code) { pressed.add(code); },
  state() { return { phase: g.phase, round: g.round, wins: g.wins, clock: +g.clock?.toFixed(1), P: g.P.map((f) => ({ hero: f.hero.id, hp: +f.hp.toFixed(1), en: +f.en.toFixed(0), state: f.state, pos: f.pos.toArray().map((v) => +v.toFixed(2)), combo: f.combo })), awake: pieces.filter((p) => !p.body.isSleeping()).length, pillars: pillars.filter((p) => p.alive).length, houses: houses.filter((h) => h.alive).length, pieces: pieces.length, live: fx.live.length, timers: g.timers.length }; },
  save(name) { const bin = atob(renderer.domElement.toDataURL('image/jpeg', 0.86).split(',')[1]), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return fetch('http://127.0.0.1:4193/' + name + '.jpg', { method: 'POST', body: arr }).then((r) => r.status).catch((e) => String(e)); },      // toDataURL is immediate; toBlob waits on a hidden page (2 s a still)
  // every skill cast at a target standing in front of a shrine: did any block of a shrine move? (Ray: every skill must damage buildings)
  wreckTest(ids, slots = ['u', 'su', 'i', 'si', 'wo', 'mode', 'ult', 'ju', 'ji', 'wu']) {
    const out = { cast: 0, miss: [], errors: [] };
    for (const id of ids || DATA.heroes.map((h) => h.id)) for (const s of slots) {
      if (!HEROES[id].skills[s]) continue;
      try {
        startMatch(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); g.phase = 'fight'; const [A, B] = g.P; A.en = 300; A.pos.set(16.5, 0, 0.3); B.pos.set(19.8, 0, 0.3); A.face(B.pos); g.botP1 = false;
        A.trySkill(s); out.cast++;
        let hit = false; const n = (s === 'ult' ? 5 : 3) * 60;
        for (let i = 0; i < n && !hit; i++) { g.now += 1 / 60; A.update(1 / 60, NONE); B.update(1 / 60, NONE); g.runTimers(1 / 60); fx.update(1 / 60); world.timestep = 1 / 60; world.step(); if (i % 6 === 5) hit = pieces.some((p) => p.owner && p.owner.hw && !p.body.isSleeping()); }
        if (!hit) out.miss.push(id + '.' + s + ':' + HEROES[id].skills[s].kind);
      } catch (e) { out.errors.push(id + '.' + s + ': ' + String(e.stack || e).slice(0, 200)); }
    }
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
if (Q.get('p1')) startMatch(Q.get('p1'), Q.get('p2') || 'sen', { botP1: Q.has('bots') });
requestAnimationFrame(frame);
