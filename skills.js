// skills.js: the 3D form of every skill. Each attack skill of the 2D game has, in heroes.json, a "kind" (how it reaches the
// enemy), a "shape" (the thing it throws, summons, drops or raises: shapes.js), a hit count and side effects. A kind is
// staged here once; the shape, the hero's colours and the numbers make each hero's version its own.
// g is the game (game.js): g.fx, g.after, g.each, g.hit, g.blast, g.now, g.sky, g.impact. c casts, t is the target.
import * as THREE from 'three';
import { make, CREATURES, GROUND, sickle } from './shapes.js';
import { redye, isFire, isWet } from './energy.js';
import { RUSHM, RISEM, AREAM, STYLES } from './figure.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const ease = (f) => 1 - (1 - f) ** 3, rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const flat = (v) => v.clone().setY(0);
const SKYBOLT = new Set(['bolt', 'light', 'prism', 'singularity', 'void', 'star']);       // styles whose strikes are bolts (moon, time and taiji strike with a column of light: their bolts were invisible until round 13, and read as lightning that is not theirs)
const SOLID = { rock: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], crystal: [0xbfe8ff, 'cone'], ice: [0xcfefff, 'cone'], bone: [0xe8e0d0, 'cone'], salt: [0xf0f0f0, 'box'], magma: [0x4a2a20, 'cone'], sand: [0xd9b877, 'cone'], thorns: [0x3a5a2a, 'cone'], spore: [0x6a8a4a, 'cone'], shield: [0x8a909c, 'box'] };
const DEFAULT = { shot: 'orb', summon: 'bird', strike: 'bolt', pillar: 'crystal', wave: 'wave', field: 'orb', hold: 'eye', pull: 'chain', airshot: 'orb' };
// sizes: hand-sized things (a bullet, a card, a dart) stay small; the heavy skills are massive and knock the stage down
const RAINBOW = ['#ff3030', '#ff9a20', '#ffe840', '#30ff60', '#3090ff', '#a040ff'];
const SMALL = new Set(['bullet', 'dart', 'needle', 'arrow', 'card', 'feather', 'petal', 'leaf', 'coin', 'note', 'bee', 'flask', 'bomb', 'shuriken', 'chain', 'bone']);
const DARKS = new Set(['gravity', 'singularity', 'void']), INKY = new Set(['shadow', 'void', 'ink', 'singularity', 'gravity']);
const NOAV = new Set(['orb', 'beam', 'blade', 'wave', 'bolt']);        // shown by other means than a big copy of the thing
// the hero's own version of a shape: gravity and void heroes throw black holes, lightning heroes throw real bolts
const sig = (shape, h) => (shape === 'orb' && DARKS.has(h.style) ? 'blackhole' : h.style === 'bolt' && (shape === 'dart' || shape === 'orb') ? 'bolt' : shape === 'puppet' && (h.style === 'smoke' || h.style === 'mimic') ? 'clone' : shape === 'mirror' && h.style === 'void' ? 'door' : h.style === 'time' && (shape === 'dart' || shape === 'clock') ? 'clockhand' : h.style === 'sand' && shape === 'palm' ? 'sandhand' : h.style === 'sand' && shape === 'spear' ? 'sandspike' : h.style === 'taiji' && shape === 'disc' ? 'taiji' : shape);
const shapeOf = (s, h) => sig(s.shape || DEFAULT[s.kind] || 'orb', h || {});
const rgb = (hex) => new THREE.Color(hex).toArray();
const RUSH = { sword: 'ias', iai: 'ias', great: 'hss', twin: 'xs', spear: 'sps', kick: 'a3s', palm: 'pms', caster: 'pms', brawl: 'hbs', hammer: 'hss', fist: 'a1s', claw: 'xs', gun: 'a3s', throw: 'a1s', sweep: 'hss' };      // the pose a hero rushes in: a thrust, a kick, a palm, a shoulder
// things that stay joined to the hand while they fly: [line width, jaggedness, from the hand (1) or from where it was thrown (0)]
const TETHER = { chain: [0.3, 0, 1], kite: [0.09, 0, 1], ribbon: [0.3, 0, 1], fist: [0.5, 0, 1], palm: [0.4, 0, 1], vine: [0.3, 0, 1], web: [0.1, 0, 1], bullet: [0.13, 0, 0], arrow: [0.1, 0, 0], needle: [0.08, 0, 0], dart: [0.08, 0, 0], bolt: [0.42, 0.36, 1] };

// a thing made big keeps its shape but not its full glow: a halo sphere at three times the size is a white dome over
// the frame. Big things are also listed in g.bigs, so the frame can shrink one that sits on the lens or on a fighter
const dimHalo = (m, sc) => m.traverse((o) => { if (!o.material) return; if (o.material.blending === THREE.AdditiveBlending && o.geometry && o.geometry.type === 'SphereGeometry' && o.material.side !== THREE.BackSide) o.material.opacity *= Math.max(0.2, 1.2 / sc); else if (sc >= 6 && o.material.isMeshBasicMaterial && o.material.toneMapped === false && o.material.blending !== THREE.AdditiveBlending) o.material.color.multiplyScalar(0.6); });      // and a giant's glowing face (a mirror, a lantern) is toned down
// shadow, void and ink are drawn in true black: light added to a frame can only brighten it, so the dark skills' things are
// switched to ordinary blending in near-black, keeping a faint edge of the hero's colour (and lit eyes)
const DARKSTYLE = new Set(['shadow', 'void', 'ink']), DARKNAME = /black|shadow|dark|night|void|shade|ink|eclipse|lights out|null|unseen/i, LIGHTNAME = /light|sun|star|dawn/i;
function darken(m, col) {
  if (m.userData.shape === 'ink' || m.userData.shape === 'door') return;      // ink is already black (tinting turned Isa's ink red); a door's frame is light
  const tint = new THREE.Color(col[0]);
  m.traverse((o) => {
    const mt = o.material; if (!mt || o.userData.ink) return;
    if (mt.userData.energy) { redye(mt, Object.assign([...col], { dark: true })); return; }
    if (mt.blending === THREE.AdditiveBlending) { mt.blending = THREE.NormalBlending; mt.color.set(0x07050c).lerp(tint, 0.14); mt.opacity = Math.min(0.88, mt.opacity * 1.6 + 0.2); }
    else if (mt.isMeshBasicMaterial) { if (!(o.geometry && o.geometry.type === 'SphereGeometry' && o.scale.x < 0.1)) mt.color.set(0x0a0710).lerp(tint, 0.18); }
    else if (mt.isMeshStandardMaterial) { mt.color.set(0x0c0a12); mt.emissive = tint.clone(); mt.emissiveIntensity = 0.35; }
  });
}
function fade(g, m, life, from = 1) { g.each(life, (time, dt, f) => { m.traverse((o) => { if (o.material) o.material.opacity = from * Math.min(1, (1 - f) / 0.4); }); }, () => g.scene.remove(m)); }      // solid for most of its life, then gone
// Dune: a ribbon of sand that spirals up round a point and falls back, in sand-coloured smoke (it reads on any floor)
function sandSwirl(g, at, r = 1.6, h = 4, n = 70, life = 0.7) {
  for (let i = 0; i < n; i++) { const a = i * 0.45, k = i / n, p = at.clone().add(V(Math.cos(a) * r * (1 - k * 0.4), 0.2 + k * h, Math.sin(a) * r * (1 - k * 0.4))); g.fx.smoke.emit(p, V(-Math.sin(a) * 4, 1.5 + Math.random(), Math.cos(a) * 4), life * (0.7 + Math.random() * 0.5), [0.35, 1.1], [0.66, 0.5, 0.27, 0.9], [0.62, 0.48, 0.28, 0], 1.2, rnd(0.6)); }
}
// a chain or a whip: real links (oval rings, every other one turned a quarter) or vertebrae, sagging a little between two
// moving ends. ends() returns [a, b], or [null] when it is over
const LINKGEO = new THREE.TorusGeometry(0.1, 0.032, 6, 10), VERTGEO = new THREE.CylinderGeometry(0.08, 0.11, 0.13, 7);
function links(g, life, ends, kind, col, thick = 1) {
  const bone = kind === 'bone', n = 22, mat = bone ? new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.5, emissive: new THREE.Color(col[0]), emissiveIntensity: 0.12 }) : new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.7, roughness: 0.35, emissive: new THREE.Color(col[0]), emissiveIntensity: 0.25 });
  const parts = Array.from({ length: n }, () => { const m = new THREE.Mesh(bone ? VERTGEO : LINKGEO, mat); m.castShadow = true; m.visible = false; g.scene.add(m); return m; });
  const q = new THREE.Quaternion(), tw = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
  const hook = bone ? null : sickle(col, 0, 0, 0); if (hook) { hook.scale.setScalar(3.4 * Math.sqrt(thick)); hook.visible = false; g.scene.add(hook); }      // Tarek's sickle on the end
  const place = () => { const [a, b] = ends(); if (!a) { parts.forEach((p) => { p.visible = false; }); if (hook) hook.visible = false; return false; }
    const d = b.clone().sub(a), L = d.length(), k = Math.max(4, Math.min(n, Math.round(L / ((bone ? 0.22 : 0.26) * thick)))); q.setFromUnitVectors(UP, d.clone().normalize());
    parts.forEach((p, i) => { p.visible = i < k; if (i >= k) return; const f = (i + 0.5) / k; p.position.copy(a).addScaledVector(d, f); p.position.y -= Math.sin(f * Math.PI) * Math.min(0.5, L * 0.03); p.quaternion.copy(q); if (!bone && i % 2) p.quaternion.multiply(tw); if (bone) p.scale.setScalar(1 + 0.25 * Math.sin(i * 1.7)); else p.scale.set(1.25 * thick, 1.7 * thick, 1.25 * thick); });
    if (hook) { hook.visible = true; hook.position.copy(b); hook.lookAt(b.clone().add(d)); }
  };
  place(); g.each(life, place, () => { parts.forEach((p) => g.scene.remove(p)); if (hook) g.scene.remove(hook); });
}
function thing(g, shape, col, scale = 1) {
  if (shape === 'clone' && col.hero) { const m = g.clone(col.hero, 'dash', col); g.scene.add(m); return m; }      // a copy of the hero, at the hero's own size
  const m = make(shape, col); m.scale.setScalar(scale); if (col.dark) darken(m, col); if (scale >= 1.5) { dimHalo(m, scale * 1.5); (g.bigs ||= []).push(m); } g.scene.add(m); return m; }      // the closer skill camera: even a middling thing can sit on the lens
// a stretched arm from the hand to what it throws, solid, in the hero's skin: Bando's rope arm
const ARMGEO = new THREE.CylinderGeometry(1, 1, 1, 8);
function limb(g, c, life, ends, r = 0.17) {
  const m = new THREE.Mesh(ARMGEO, new THREE.MeshStandardMaterial({ color: (c.hero.look && c.hero.look.skin) || '#c99a74', roughness: 0.7 })); m.castShadow = true; m.visible = false; g.scene.add(m);
  g.each(life, () => { const [a, b] = ends(); if (!a) { m.visible = false; return false; } const d = b.clone().sub(a), L = d.length(); m.visible = L > 0.4; m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(r, L, r); m.quaternion.setFromUnitVectors(UP, d.normalize()); }, () => { g.scene.remove(m); });
}
// a big copy of the skill's thing that goes with the body for a while: the bear with Brann, the tiger with Kova
// placed at once as well as each frame: timers wait out the hit-stop, and a thing not yet placed stands in the middle of the floor
const FLAT = new Set(['kite', 'door', 'taiji', 'mirror', 'card', 'paper', 'clock', 'palm', 'web', 'moon', 'sun']);
function avatar(g, shape, col, sc, life, place) { const m = thing(g, shape, col, sc); place(m, 0, 0); if (FLAT.has(shape)) m.lookAt(g.camPos()); g.each(life, (time, dt, f) => { place(m, time, f); if (FLAT.has(shape)) m.lookAt(g.camPos()); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; }
// black smoke where a shadow, void or ink hero's skill lands: light alone cannot draw dark
function ink(g, c, at, n = 18, size = 1.6) { if (!INKY.has(c.hero.style)) return; n = Math.round(n * 1.8); size *= 1.4; for (let i = 0; i < n; i++) g.fx.smoke.emit(at.clone().add(V(rnd(1), rnd(0.8), rnd(1))), V(rnd(4), 1 + Math.random() * 3, rnd(4)), 1.0 + Math.random() * 0.7, [size * 0.6, size * 1.8], [0.02, 0.01, 0.04, 0.95], [0.04, 0.03, 0.07, 0], 1.6, rnd(0.6)); }
// the body goes with the skill: a short dash toward (or away from) the target while it is cast, smashing what it passes
function lunge(g, c, dir, dist, dur, id) {
  if (dist <= 0.2) return; const from = c.pos.clone();
  g.each(dur, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(from).addScaledVector(dir, dist * ease(f)); c.pos.y = y; g.fx.trail(c.center(), c.hero.fx, 0.8, 0.25); if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1); g.wreck(c.center(), 1.8, 30); });
}
const RINGS = new Set(['iceshard', 'crystal', 'boulder', 'blade', 'bomb', 'note', 'star', 'bone', 'spear', 'petal', 'leaf', 'shuriken', 'card', 'feather', 'needle', 'dart', 'arrow', 'mirror', 'sword']);
// what an area skill shows besides its rings: its things thrown out all round, or one giant copy over the hero
function areaSign(g, c, shape, col, R, life) {
  const fwd = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), at = c.pos.clone();
  if (RINGS.has(shape)) for (let k = 0; k < 8; k++) { const a = k * 0.785, d = V(Math.cos(a), 0, Math.sin(a)); avatar(g, shape, col, 1.9, 0.5, (m, time, f) => { m.position.copy(at).addScaledVector(d, 3 + (R - 3) * ease(f)).setY(at.y + 1.2 + Math.sin(f * 3.1) * 1.5); m.lookAt(m.position.clone().add(d)); }); }
  else if (shape === 'bolt') for (let k = 0; k < 8; k++) g.after(k * 0.04, () => { const a = Math.random() * 6.28, r = 2 + Math.random() * R * 0.7, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); g.fx.bolt(p.clone().add(V(rnd(3), 30, rnd(3))), p, col[0], 0.3, 0.28, 2); g.fx.flash(p.clone().setY(3), col[0], 90, 0.15, 30); });
  else if (shape === 'tornado') avatar(g, 'tornado', [col[2], col[1], col[2]], 5, life, (m) => { m.position.copy(c.pos); });
  else if (shape === 'flame') for (let k = 0; k < 8; k++) g.after(k * 0.03, () => { const a = k * 0.785, q = at.clone().add(V(Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5)); if (q.distanceTo(g.camPos()) < 7) return; g.fx.column(q, 5.4, 0.9, col[0], 0.6, 'cyl'); });
  else if (shape === 'smoke') for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28; g.fx.smoke.emit(at.clone().add(V(Math.cos(a) * 2, 0.6, Math.sin(a) * 2)), V(Math.cos(a) * 9, 1 + Math.random() * 2, Math.sin(a) * 9), 1 + Math.random() * 0.6, [1.5, 4], [0.85, 0.85, 0.88, 0.6], [0.9, 0.9, 0.92, 0], 2.2, rnd(0.5)); }
  else if (shape === 'blackhole') avatar(g, 'blackhole', col, 3, life, (m, time, f) => { m.position.copy(at).addScaledVector(fwd, 1.5).setY(at.y + 5.5); m.scale.setScalar(3 * Math.min(1, f * 5)); });
  else if (!NOAV.has(shape) && !SMALL.has(shape)) avatar(g, shape, col, CREATURES.has(shape) ? 3.4 : 4.2, life, (m, time, f) => { m.position.copy(at).addScaledVector(fwd, 1.4).setY(at.y + 1 + 3.8 * Math.min(1, f * 5)); m.lookAt(m.position.clone().add(CREATURES.has(shape) ? fwd.clone().add(V(0, 0.8, 0)) : fwd)); });
}
// a beast that lands rakes: three claw marks across the target in its colour, and a snap of white at the jaw
const BITERS = new Set(['wolf', 'tiger', 'bear', 'shark', 'serpent', 'bat', 'bird', 'fish', 'spider']);
function claws(g, at, dir, col, sc) {
  const yaw = Math.atan2(dir.x, dir.z);
  for (let k = -1; k <= 1; k++) g.after(0.02 * (k + 1), () => g.fx.slash(at.clone().add(V(0, k * 0.32, 0)), yaw + 0.25, 0.9 + sc * 0.25, 0.8 + k * 0.08, col[0], 0.26, 1.3));
  g.fx.burst(at, ['#ffffff', col[0], col[2]], 14, 7, [0.5, 0.05], 0.25, 0.5);
}
// something that flies and hits: any shape. It homes, leaves a trail in the hero's colours, and bursts on what it meets
function projectile(g, c, t, o) {
  const fx = g.fx, m = o.mesh, p = o.from.clone(), v = o.dir.clone().multiplyScalar(o.speed), ground = o.ground, sc = o.scale || 1;
  if (ground) { p.y = m.userData.shape === 'clone' ? 0 : 0.5 * sc; v.y = 0; v.setLength(o.speed); }
  m.position.copy(p); m.lookAt(p.clone().add(v));
  let done = false; const kind0 = m.userData.shape;
  if (kind0 !== 'bolt' && kind0 !== 'clone') fx.comet(() => (done ? null : p), kind0 === 'bullet' ? 0.16 : (SMALL.has(kind0) ? 0.55 : 0.85) * o.r * 1.5 + 0.12, o.col, kind0 === 'bullet' ? 0.1 : 0.2 + sc * 0.03, o.life + 0.5);      // the tail: a drawn ribbon, where there was a string of pale puffs
  const end = (impact) => { if (done) return; done = true; g.scene.remove(m); fx.burst(p, o.col, impact ? (o.big ? 40 : 22) : 8, o.big ? 12 : 8, [o.big ? 1.5 : 1.0, 0.05], 0.4); if (impact) { if (o.c) fx.style = o.c.hero.style; fx.star(p, o.big ? 3.4 + sc : 2.4, o.col, o.big ? 0.24 : 0.16); if (o.big) fx.remains(p.clone(), o.col, 0.55 + sc * 0.3); if (BITERS.has(m.userData.shape)) claws(g, p.clone(), v.clone(), o.col, sc); fx.embers(p, o.col, o.big ? 24 : 10); fx.ring(p, 0.2, 1.3 * sc, 0.24, o.col[0], g.camDir(p), 0.06); if (o.big) { fx.ring(p.clone().setY(0.2), 0.4, 2.2 * sc, 0.4, o.col[0]); fx.crack(p.clone().setY(0), sc * 1.3); fx.dust(p.clone().setY(0), 6, 2); fx.shake = Math.max(fx.shake, 0.2); if (o.c) ink(g, o.c, p, 22, 2); } g.blast(p, o.big ? 1.6 + sc * 1.3 : Math.max(3.4, 2 + sc * 0.7), o.big ? 10 + sc * 11 : 18, true); } };      // a small thing still chips what is behind it
  g.each(o.life, (time, dt) => {
    if (done) return false;
    if (o.homing && t.alive) { const want = t.center().sub(p); if (ground) want.y = 0; v.lerp(want.normalize().multiplyScalar(o.speed), Math.min(1, o.homing * dt)).setLength(o.speed); }
    p.addScaledVector(v, dt); if (ground) { p.y = (m.userData.shape === 'clone' ? 0 : 0.5 * sc) + Math.abs(Math.sin(time * 14)) * 0.15; const dz = t.alive ? Math.hypot(t.pos.x - p.x, t.pos.z - p.z) : 99; if (dz < 5) p.y += Math.sin(Math.min(1, (5 - dz) / 5) * Math.PI) * 0.7 * sc; }      // the last metres: a pounce
    m.position.copy(p); m.lookAt(p.clone().add(v));
    if (m.userData.tick) m.userData.tick(time);
    if (m.userData.shape === 'bolt' || m.userData.shape === 'bullet') fx.trail(p, o.col, m.userData.shape === 'bullet' ? 0.12 : 0.25, 0.15); else if (Math.random() < 0.35) fx.trail(p, o.col, o.r * 0.8); if (ground && Math.random() < 0.4) fx.dust(p.clone().setY(0.1), 1, 0.8);      // a bolt's glow trail hid its jags
    if (p.y < 0.12 && m.userData.shape !== 'clone') { end(true); return false; }      // a clone runs on the floor: the floor is not what it hits
    if (g.stageHit(p, o.r)) { end(true); return false; }
    if (t.alive && p.distanceTo(t.center()) < o.r + 0.8) { const r = g.hit(c, t, o.dmg, o.opts, p); if (r !== 'miss') { end(true); return false; } }
  }, () => end(false));
  return m;
}
const strikeAt = (g, c, at, col, style, big, shape) => {
  const tip = at.clone();
  const fx = g.fx, obj = shape && !['bolt', 'beam', 'orb'].includes(shape), fall = big ? 0.32 : 0.24;
  if (obj) {                                                          // the thing itself comes down, large
    const cr = CREATURES.has(shape), sc = cr ? (big ? 3.6 : 2.8) : shape === 'boulder' ? (big ? 4.6 : 3.4) : big ? 7.5 : 5, m = thing(g, shape, col, sc), from = at.clone().add(V(rnd(3), cr ? 8 : 16, rnd(3))), rest = at.clone().setY(at.y + sc * 0.42);
    m.position.copy(from); m.lookAt(at);
    g.each(fall, (time, dt, f) => { m.position.lerpVectors(from, rest, f * f); tip.copy(m.position); if (m.userData.tick) m.userData.tick(time); }, () => { m.rotation.set(0, Math.random() * 6, 0); g.each(0.55, (t2, dt, f) => { m.position.y = rest.y - f * f * sc * 0.5; if (m.userData.tick) m.userData.tick(t2); }, () => g.scene.remove(m)); });
  } else if (SKYBOLT.has(style) || shape === 'bolt') { for (let k = 0; k < 3; k++) g.after(k * 0.14, () => fx.bolt(at.clone().add(V(rnd(6), 45, rnd(6))), at.clone().add(V(rnd(0.6), 0, rnd(0.6))), col[0], 0.5, (big ? 1.0 : 0.7) * (k ? 0.45 : 1), k ? 1 : 3)); if (big) for (let k = 0; k < 2; k++) fx.bolt(at.clone().add(V(rnd(10), 40, rnd(10))), at.clone().add(V(rnd(2.5), 0, rnd(2.5))), col[0], 0.6, 0.26, 2); }      // three strokes in a row, so the bolt is there for most of a second
  else fx.beamLine(at.clone().setY(40), at, col[0], big ? 2.8 : 1.6, 0.35, col[0]);
  if (obj) { let dn = false; g.after(fall, () => { dn = true; }); fx.comet(() => (dn ? null : tip), big ? 1.6 : 1.1, col, 0.22, 1.2); }
  g.after(obj ? fall - 0.01 : 0, () => {
    fx.style = c.hero.style; fx.star(at.clone().setY(at.y + 0.9), big ? 7 : 4.6, col, 0.26, 17); fx.remains(at.clone().setY(at.y + 0.6), col, big ? 2.1 : 1.4);
    fx.burst(at.clone().setY(at.y + 0.5), col, big ? 24 : 14, big ? 16 : 11, [1.2, 0.1], 0.5, 2.5);
    fx.embers(at, col, big ? 44 : 22); fx.ring(at.clone().setY(at.y + 0.15), 0.4, big ? 12 : 7, 0.4, col[0], UP, 0.12); fx.dust(at, big ? 16 : 8, 2.6);
    fx.flash(at.clone().setY(at.y + 3), col[0], big ? 260 : 140, 0.3, 40); fx.decal(at, big ? 5 : 3, 0x15120f, 10, 0.5); fx.crack(at, big ? 6.2 : 3.8); ink(g, c, at.clone().setY(1), big ? 30 : 16, 2.4);
    fx.shake = Math.max(fx.shake, big ? 0.5 : 0.28); g.blast(at, big ? 9 : 5.5, big ? 70 : 34, true);
  });
};
const columnAt = (g, at, col, style, h, r, shape) => {
  const fx = g.fx;
  if (style === 'sand') sandSwirl(g, at, r * 1.4, h * 0.8);
  if (shape === 'smoke') { for (let i = 0; i < 40; i++) fx.smoke.emit(at.clone().add(V(rnd(r), 0.3, rnd(r))), V(rnd(1.5), 4 + Math.random() * h, rnd(1.5)), 0.9 + Math.random() * 0.5, [0.8, 2.6], [0.82, 0.82, 0.85, 0.55], [0.9, 0.9, 0.92, 0], 1.4, rnd(0.5)); }
  else if (['flame', 'bubble', 'wave', 'beam', 'tornado', 'bolt'].includes(shape)) { fx.column(at, h * (shape === 'tornado' ? 0.9 : 1.15), r * (shape === 'tornado' ? 0.7 : 1), col.dark ? col : col[0], 0.9, 'cyl', 0, { flow: { flame: 'flame', bubble: 'water', wave: isFire(style) ? 'flame' : 'water', tornado: 'wind' }[shape] }); fx.burst(at.clone().setY(1), col, 6, 9, [0.7, 0.1], 0.6, 6); }
  else if (shape && !['crystal', 'iceshard', 'boulder', 'bone', 'orb', 'vine'].includes(shape)) {       // the thing itself rises out of the floor
    const m = thing(g, shape, col, h * 0.62); m.position.copy(at); if (shape !== 'sandhand') m.rotation.x = -Math.PI / 2;      // a sand hand is built fingers up
    g.each(0.85, (time, dt, f) => { const up = Math.min(1, f * 6), dn = f > 0.75 ? (1 - f) / 0.25 : 1; m.position.y = at.y + (h * 0.6 * up - h * 0.3) * dn; if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m));
  } else { const [solid, shp] = shape === 'vine' ? [0x3a5a2a, 'cone'] : shape === 'boulder' ? [0x8a7a66, 'box'] : shape === 'bone' ? [0xe8e0d0, 'cone'] : SOLID[style] || [0x30303a, 'cone']; (g.bigs ||= []).push(fx.column(at, h, r, col[0], 0.9, shp, solid)); }
  fx.dust(at, 8, 2); fx.embers(at, col, 14, 9); fx.crack(at, r * 2.4 + 1); g.blast(at, r + 2.6, 32, true);
};

function taijiEclipse(g, c, t, total, col, opts) {
  const W = thing(g, 'orb', ['#ffffff', '#ffffff', '#dfe4ff'], 2.4), B = thing(g, 'blackhole', ['#ffffff', '#ffffff', '#ffffff'], 1.3);
  g.each(1.05, (time, dt, f) => { const a = time * 9, r = 2.6 * (1 - ease(f)), m = t.center(); W.position.copy(m).add(V(Math.cos(a) * r, 0.6 + Math.sin(time * 6) * 0.3, Math.sin(a) * r)); B.position.copy(m).add(V(-Math.cos(a) * r, 0.6 - Math.sin(time * 6) * 0.3, -Math.sin(a) * r)); if (B.userData.tick) B.userData.tick(time); g.fx.trail(W.position, ['#ffffff', '#ffffff', '#ffffff'], 0.6, 0.3); ink(g, c, B.position, 2, 0.8); },
    () => { g.scene.remove(W); g.scene.remove(B); const m = t.center(); g.fx.burst(m, ['#ffffff', '#ffffff', '#e8ecff'], 30, 12, [1.2, 0.1], 0.4); for (let i = 0; i < 24; i++) g.fx.smoke.emit(m.clone(), V(rnd(6), rnd(4) + 1, rnd(6)), 0.8, [0.6, 1.6], [0.04, 0.03, 0.06, 0.9], [0.05, 0.04, 0.08, 0], 1.8, rnd(0.6)); g.fx.ring(m, 0.3, 6, 0.4, 0xffffff, g.camDir(m), 0.12); g.wreck(m, 4, 50); g.fx.shake = Math.max(g.fx.shake, 0.4); if (t.alive && c.dist(t) < 40) g.hit(c, t, total, opts({ kx: 6, ky: 6, stun: 40, heavy: true }), m); });
}
// where a skill set down 'ahead' lands: on the target up to 20 m off, else 20 m that way (it used to be always 7 m ahead, whoever stood where)
const aheadOf = (c, t) => c.pos.clone().addScaledVector(c.dirTo(t.pos), Math.min(20, c.dist(t)));
// what a ground blast kicks up all round, in the hero's own element: spikes of ice, slabs of rock, tongues of fire, jets of water
const LONG = new Set(['crystal', 'iceshard', 'dart', 'spear', 'needle', 'arrow']);      // seen end-on when turned to the camera, so these stand up instead
const SPIKY = { ice: [0xcfefff, 'cone'], crystal: [0xbfe8ff, 'cone'], glass: [0xdff4ff, 'cone'], salt: [0xf0f0f0, 'box'], rock: [0x8a7a66, 'box'], impact: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], shield: [0x8a909c, 'box'], bone: [0xe8e0d0, 'cone'], magma: [0x4a2a20, 'cone'], mech: [0x8a909c, 'box'], beast: [0x8a7a66, 'box'], gravity: [0x4a4458, 'box'], spore: [0x6a8a4a, 'cone'] };
function kick(g, c, at, col, r, wait = 0) {
  const st = c.hero.style, solid = SPIKY[st], n = solid ? 7 : 6, a0 = Math.random() * 6;
  g.after(wait, () => { for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, q = V(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); if (q.distanceTo(g.camPos()) < 6) continue; g.fx.style = st; if (solid) g.fx.column(q, 1.2 + r * 0.12 + Math.random() * 0.8, 0.5, col[0], 0.7, solid[1], solid[0]); else if (st === 'bolt') g.fx.bolt(q, q.clone().add(V(rnd(0.8), 2 + Math.random() * 1.6, rnd(0.8))), col[0], 0.3, 0.16, 1); else if (isFire(st) || isWet(st) || st === 'wind') g.fx.column(q, 1.8 + r * 0.16 + Math.random(), 0.55, col.dark ? col : col[0], 0.6, 'cyl'); else g.fx.puffball(q.setY(0.6), 0.8, col, 0.4, 1.4, 2); } });
}
// and what a wave or a beam leaves along its path
function furrow(g, c, p, dir, col) {
  const st = c.hero.style, solid = SPIKY[st], q = V(p.x + rnd(0.7), 0, p.z + rnd(0.7)); if (q.distanceTo(g.camPos()) < 3.5) return; g.fx.style = st;
  if (solid) g.fx.column(q, 0.9 + Math.random() * 0.9, 0.36, col[0], 0.8, solid[1], solid[0]); else if (isFire(st)) g.fx.column(q, 1.2 + Math.random(), 0.4, col[0], 0.6, 'cyl'); else if (isWet(st)) g.fx.puffball(q.setY(0.3), 0.55, col, 0.35, 0.6, 2); else g.fx.dust(q, 1, 1);
}
export const KINDS = {
  shot({ g, c, t, s, n, per, col, opts }) {
    const fan = n <= 5, shape = shapeOf(s, c.hero), big = !SMALL.has(shape), sc = (s.scale || 1) * (big && shape !== 'bolt' ? 2.8 : 2.0);
    c.lock(0.34 + (fan ? 0 : n * 0.07), c.hero.weapon === 'bow' ? 'bowdraw' : 'm_shot');      // Yara draws her bow
    for (let i = 0; i < n; i++) g.after(0.12 + (fan ? 0 : i * 0.07), () => {
      if (!c.casting()) return;
      const from = c.fig.hand(), dir = t.center().sub(from).normalize();
      if (fan && n > 1) dir.applyAxisAngle(UP, (i - (n - 1) / 2) * 0.17);
      g.fx.star(from, big ? 2.2 : 1.4, col, 0.14, 11); g.fx.burst(from, col, 5, 4, [0.4, 0.05], 0.25, 0.3);
      const pm = projectile(g, c, t, { mesh: thing(g, shape, col, sc), scale: sc, big, c, from, dir, speed: 34, r: 0.34 * sc, life: 2.4, homing: n > 1 ? 2 : 1, col, dmg: per, ground: GROUND.has(shape), opts: opts({ kx: 5, ky: 1.5, stun: 24, heavy: n === 1 }) });
      if (shape === 'bullet') { const fl = thing(g, 'sun', ['#ffb040', '#ffe0a0', '#ff7a10'], 0.4); fl.position.copy(from).addScaledVector(dir, 0.4); fl.lookAt(g.camPos()); g.fx.flash(from, 0xffa040, 14, 0.1, 6); g.each(0.16, (time, dt, f) => { fl.scale.setScalar(0.4 * (1 - f * 0.7)); }, () => g.scene.remove(fl)); }
      if (shape === 'bolt') g.each(0.7, () => { if (!pm.parent) return false; if (Math.random() < 0.5) g.fx.bolt(c.fig.hand(), pm.position.clone(), col[0], 0.06, 0.16, 0); g.fx.bolt(pm.position.clone(), pm.position.clone().add(V(rnd(1.8), rnd(1.4), rnd(1.8))), col[0], 0.06, 0.13, 0); });      // forks off the bolt every frame: a bolt flying away from the camera is foreshortened, its forks are not
      if (shape === 'fist') limb(g, c, 2.4, () => (pm.parent ? [c.fig.hand(), pm.position.clone().addScaledVector(dir, -0.3 * sc)] : [null]), 0.2);
      else if (shape === 'chain' || shape === 'bone') links(g, 2.4, () => (pm.parent ? [c.fig.hand(), pm.position.clone()] : [null]), shape, col);
      else if (TETHER[shape]) { const [w, jag, hand] = TETHER[shape], rope = g.fx.tether(col[0], w, 2.4, jag); g.each(2.4, () => { if (!pm.parent) { rope.t = Math.max(rope.t, rope.life - 0.3); return false; } rope.set(hand ? c.fig.hand() : from, pm.position); }); }
    });
  },
  airshot({ g, c, t, s, n, per, col, opts }) {                       // U in the air: thrown down at them, the caster hanging a moment
    c.lock(0.4, 'm_airshot'); c.vel.set(0, 3.5, 0);
    for (let i = 0; i < n; i++) g.after(0.08 + i * 0.09, () => {
      if (!c.casting()) return; c.vel.y = Math.max(c.vel.y, 1.5);
      const from = c.fig.hand(), dir = t.center().add(V(rnd(0.8), 0, rnd(0.8))).sub(from).normalize(), sc = (s.scale || 1) * 1.1;
      projectile(g, c, t, { mesh: thing(g, shapeOf(s, c.hero), col, sc), scale: sc, from, dir, speed: 44, r: 0.46, life: 1.8, homing: 1.5, col, dmg: per, opts: opts({ kx: 3, ky: 1, stun: 22 }) });
    });
  },
  rush({ g, c, t, s, n, per, col, opts }) {
    const dir = c.dirTo(t.pos), dist = Math.min(48, c.dist(t)), multi = n >= 4, shape = s.shape ? shapeOf(s, c.hero) : null;
    const dur = 0.14 + dist / 80, go = Math.max(0, dist - 1.5), start = c.pos.clone(), id = c.castId;
    c.lock(dur + (multi ? n * 0.075 + 0.2 : 0.22), 'm_rush'); c.armor = Math.max(c.armor, dur + 0.1);
    const line = g.fx.tether(col[0], 0.06, dur + 0.3), y0 = c.pos.y + 1.05;
    const [travel, arrive] = RUSHM[c.hero.melee] || ['dash', RUSH[c.hero.melee] || 'a1s'], hits = (STYLES[c.hero.melee] || STYLES.fist).map((h) => h[1]);
    g.after(0.07, () => { if (c.casting(id)) c.pose(travel, 40); });
    let met = false, metAt = 0;
    const life = dur + (multi ? n * 0.075 + 0.2 : 0.22);
    if (shape && !NOAV.has(shape) && !SMALL.has(shape)) {                 // the thing charges ahead of the body: a tiger, a bear, a fist, a shield, a spear
      const beast = CREATURES.has(shape), av = avatar(g, shape, col, beast ? 2.6 : 2.3, life, (m, time) => {
        const lead = met ? 1.6 + (time - metAt) * 14 : 1.6; m.position.copy(c.pos).addScaledVector(dir, lead).setY(c.pos.y + (GROUND.has(shape) ? 0.95 : 1.3));
        m.lookAt(m.position.clone().add(dir)); if (met && time - metAt > 0.25) m.visible = false;
        if (Math.random() < 0.6) g.fx.trail(m.position, col, 1.6, 0.3);
      });
      if (shape === 'fist') limb(g, c, life, () => (av.visible ? [c.fig.hand(), av.position.clone().addScaledVector(dir, -0.6)] : [null]), 0.24);
      if (shape === 'chain') links(g, life, () => (av.visible ? [c.fig.hand(), av.position.clone()] : [null]), 'chain', col);
    }
    const meet = () => {
      met = true; metAt = g.now - t0; if (!multi && c.casting(id)) c.pose(arrive, 54);
      g.fx.ring(t.center(), 0.3, 2, 0.18, col[0], dir, 0.08); g.fx.star(t.center(), 3.6, col, 0.2); g.fx.remains(t.center(), col, 0.9); g.blast(t.center(), 4, 40, true); ink(g, c, t.center());
      for (let k = 0; k < n; k++) g.after(k * 0.075, () => {
        if (!c.casting(id)) return;
        const last = k === n - 1;
        if (multi) { c.fig.unspin(); c.pose(last ? arrive : hits[k % 3], 40); }
        if (multi) g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.5 : -0.5), 1.2, (k % 2 ? 1 : -1) * 0.9, col[0], 0.12, 1.6);
        if (c.dist(t) < 4.4) g.hit(c, t, per, opts({ kx: last ? 10 : 0.6, ky: last ? 4.5 : 0.6, stun: last ? 34 : 22, heavy: last, down: last, small: true, noflash: true }));
      });
    };
    const t0 = g.now;
    g.each(dur, (time, dt, f) => {
      if (!c.casting(id)) return false;
      const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, go * ease(f)); c.pos.y = y; c.vel.set(0, 0, 0);
      g.wreck(c.center().addScaledVector(dir, 0.8), 2.4, 46);              // the body goes through what is in the way
      if (shape === 'bolt' && Math.random() < 0.35) g.fx.bolt(c.center().add(V(rnd(1.6), 1.2 + Math.random() * 1.5, rnd(1.6))), c.center().addScaledVector(dir, 1.2 + Math.random()).add(V(rnd(0.6), rnd(0.8), rnd(0.6))), col[0], 0.12, 0.22, 1);
      line.set(start.clone().setY(y0), c.center().addScaledVector(dir, -0.4)); g.fx.trail(c.center().addScaledVector(dir, -0.9), col, 0.45, 0.2);
      if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1);
      if (!met && flat(c.pos).distanceTo(flat(t.pos)) < 2.1 && Math.abs(c.pos.y - t.pos.y) < 2.4) meet();
    });
    g.fx.dust(c.pos, 8, 1.4);
  },
  palm({ g, c, t, total, col, opts }) {                              // J + I: a palm of force that leaves the hand and flies nine metres (it used to reach 3.6)
    const id = c.castId, dir = c.dirTo(t.pos); c.lock(0.42, 'm_palm');
    g.after(0.1, () => {
      if (!c.casting(id)) return;
      const at = c.center().addScaledVector(dir, 1.3), m = thing(g, 'palm', col, 3.0); m.position.copy(at); m.lookAt(at.clone().add(dir));
      let done = false; const FAR = 9; for (const k of [1, 4, 7]) g.after(k * 0.03, () => g.wreck(at.clone().addScaledVector(dir, k + 1), 3.2, 46));
      const meet = () => { done = true; if (Math.abs(t.pos.y - c.pos.y) < 3) g.hit(c, t, total, opts({ kx: 15, ky: 4, stun: 40, heavy: true, down: true }), t.center()); };
      g.each(0.3, (time, dt, f) => { m.position.copy(at).addScaledVector(dir, f * (FAR - 1.3)); m.scale.setScalar(3.0 + f * 1.6); 
        if (!done) { const rel = flat(t.pos).sub(flat(at)), al = rel.dot(dir), sd = Math.abs(rel.x * dir.z - rel.z * dir.x); if (al < f * (FAR - 1.3) + 1.2 && al > -2 && sd < 2.4) meet(); } if (f > 0.75) m.scale.multiplyScalar(1 - (f - 0.75) * 3); }, () => g.scene.remove(m));
      let gone = false; g.after(0.3, () => { gone = true; }); g.fx.comet(() => (gone ? null : m.position), 2.6, col, 0.16, 1); g.fx.star(at, 3.2, col, 0.16);
      g.fx.ring(at, 0.3, 2.2, 0.18, col[0], dir, 0.08); ink(g, c, at); g.fx.burst(at, col, 12, 12, [0.8, 0.1], 0.4, 0.5); g.fx.shake = Math.max(g.fx.shake, 0.3);
    });
  },
  rise({ g, c, t, s, n, per, col, opts }) {
    const shape = s.shape ? shapeOf(s, c.hero) : null, show = shape && !['orb', 'beam', 'blade', 'wave'].includes(shape);
    const id = c.castId, d = c.dist(t), dir = c.dirTo(t.pos), start = c.pos.clone(), step = Math.min(18, Math.max(0, d - 1.2)), run = 0.12 + Math.max(0, step - 8) * 0.009;      // it used to stand still if they were more than 10 m off
    const [crouch, up] = c.hero.style === 'impact' && shape === 'sun' ? ['upw', 'heel'] : RISEM[c.hero.melee] || ['upw', 'ups'];
    c.lock(0.48 + run, crouch); c.armor = Math.max(c.armor, 0.3);
    g.each(run, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, step * f); c.pos.y = y; g.fx.trail(c.center(), col, 1.1); });
    g.after(run + 0.01, () => {
      if (!c.casting(id)) return;
      c.pose(up, up === 'flip' || up === 'rsl' ? 16 : 30); c.vel.set(0, 13.5, 0); c.onGround = false;
      const flock = show && ['leaf', 'petal', 'ribbon', 'feather', 'card', 'paper', 'note'].includes(shape); if (shape !== 'bolt' && !flock) g.fx.column(c.pos.clone().addScaledVector(dir, 0.4), 7, show ? 0.8 : 1.0, col.dark ? col : col[0], show ? 0.5 : 0.6, 'cyl', 0, { open: true }); g.fx.dust(c.pos, 12, 1.8); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 6.5, 0.35, col[0]); g.wreck(c.pos.clone().setY(1), 2.8, 40);
      if (show && shape === 'bolt') for (let k = 0; k < 4; k++) g.after(k * 0.06, () => g.fx.bolt(c.center().add(V(rnd(3), 28, rnd(3))), c.center().add(V(rnd(0.5), 0.5, rnd(0.5))), col[0], 0.2, 0.26, 2));
      else if (show && ['leaf', 'petal', 'ribbon', 'feather', 'card', 'paper', 'note'].includes(shape)) for (let k = 0; k < 6; k++) avatar(g, shape, col, 0.5, 0.6, (m, time) => { const a = k * 1.047 + time * 9; m.position.copy(c.pos).add(V(Math.cos(a) * 1.1, 0.4 + k * 0.3 + time * 2, Math.sin(a) * 1.1)); });
      else if (show) { const fly = ['bird', 'bat', 'butterfly', 'kite'].includes(shape); avatar(g, shape, col, CREATURES.has(shape) ? 2.4 : 2.0, 0.6, (m, time) => { m.position.copy(c.pos).addScaledVector(dir, fly ? 0 : 0.9).setY(c.pos.y + (fly ? -0.2 : 0.6)); m.lookAt(m.position.clone().add(fly ? dir : dir.clone().add(V(0, 1.1, 0)))); }); }
      for (let k = 0; k < n; k++) g.after(k * 0.08, () => { if (c.casting(id) && c.dist(t) < 4.4) { g.fx.slash(t.center(), c.yaw, 1.9, 1.4, col[0]); g.hit(c, t, per, opts({ kx: 0.4, ky: 13, stun: 46, launch: true, heavy: k === n - 1 })); } });
    });
  },
  dive({ g, c, t, total, col, opts }) {                              // I in the air: fall on them; the landing bursts
    const id = c.castId, to = flat(t.pos).add(c.dirTo(t.pos).multiplyScalar(-0.8)), from = c.pos.clone();
    c.lock(0.7, 'm_dive'); c.armor = Math.max(c.armor, 0.4);
    g.each(0.22, (time, dt, f) => { if (!c.casting(id)) return false; c.pos.lerpVectors(from, to, f * f); c.vel.set(0, -1, 0); for (let k = 0; k < 2; k++) g.fx.trail(c.center().add(V(0, k * 0.6, 0)), col, 1.2); });
    g.after(0.23, () => {
      if (!c.casting(id)) return; c.pos.y = 0; c.onGround = true; c.pose('gds', 50);
      const at = c.pos.clone(); g.fx.ring(at.clone().setY(0.2), 0.5, 10, 0.45, col[0], UP, 0.12); g.fx.star(at.clone().setY(0.8), 6, col, 0.22, 17); g.fx.remains(at.clone().addScaledVector(c.dirTo(t.pos), 1.2).setY(0.6), col, 1.6); kick(g, c, at, col, 4.5); g.fx.dust(at, 20, 2.8); g.fx.embers(at, col, 34, 14); g.fx.crack(at, 6); ink(g, c, at, 24, 2.2);
      g.fx.flash(at.clone().setY(4), col[0], 90, 0.3, 40); g.fx.shake = Math.max(g.fx.shake, 0.5); g.blast(at, 10, 55, true);
      if (c.dist(t) < 8.5 && t.pos.y < 3) g.hit(c, t, total, opts({ kx: 9, ky: 6, stun: 40, heavy: true, down: true }), t.center());
    });
  },
  strike({ g, c, t, s, n, per, col, opts }) {
    c.lock(c.hero.weapon === 'bow' ? 0.95 : 0.5, c.hero.weapon === 'bow' ? 'bowup' : 'm_strike');
    if (c.hero.weapon === 'bow') g.each(0.95, () => { const v = c.pos.clone().sub(g.camPos()).setY(0).normalize(); let sd = V(-v.z, 0, v.x); if (sd.dot(c.dirTo(t.pos)) < 0) sd.negate(); c.face(c.pos.clone().add(sd)); });      // side-on to the camera, not her back
    if (c.hero.weapon === 'bow') g.after(0.12, () => avatar(g, 'arrow', col, 3.4, 0.45, (m, time, f) => { m.position.copy(c.center()).add(V(0, 1 + f * 22, 0)); g.fx.trail(m.position, col, 0.5, 0.3); m.lookAt(m.position.clone().add(UP)); }));      // the arrow loosed straight up first
    if (c.hero.style === 'taiji' && shapeOf(s, c.hero) === 'orb') { taijiEclipse(g, c, t, per * n, col, opts); return; }      // Ryo: a white orb and a black orb close on them
    const at0 = (s.where === 'ahead' ? aheadOf(c, t) : t.pos.clone()).setY(0), shape = shapeOf(s, c.hero), late = !['bolt', 'beam', 'orb'].includes(shape) ? 0.15 : 0;
    g.fx.mark(at0.clone().setY(0.06), 5.2, col[0], 0.5 + n * 0.16);
    for (let i = 0; i < n; i++) g.after(0.42 + i * 0.16, () => {
      const at = i === 0 ? at0 : flat(t.pos).add(V(rnd(1.2), 0, rnd(1.2)));
      const last = i === n - 1; strikeAt(g, c, at, col, c.hero.style, last, shape);
      g.after(late ? (last ? 0.31 : 0.23) : 0, () => { if (flat(t.pos).distanceTo(at) < 5 && t.pos.y < 6) g.hit(c, t, per, opts({ kx: last ? 5 : 0.5, ky: last ? 5 : 1, stun: last ? 40 : 24, heavy: last }), at); });
    });
  },
  pillar({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_pillar');
    const m = Math.max(5, Math.min(8, n + 3)) + Math.min(5, Math.floor(c.dist(t) / 7)), from = c.pos.clone().addScaledVector(c.dirTo(t.pos), 2.2).setY(0), to = flat(t.pos), shape = shapeOf(s, c.hero);
    let hits = 0;
    g.fx.dust(c.pos, 8); g.fx.shake = Math.max(g.fx.shake, 0.25); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 4, 0.3, col[0]);
    for (let i = 0; i < m; i++) g.after(0.14 + i * 0.07, () => {
      const last = i === m - 1;
      const at = s.where === 'target' ? to.clone().add(V(Math.cos(i * 2.4) * (last ? 0 : 1.8), 0, Math.sin(i * 2.4) * (last ? 0 : 1.8))) : from.clone().lerp(to, i / (m - 1));
      columnAt(g, at, col, c.hero.style, last ? 8.8 : 3.8 + i * 0.45, last ? 2.0 : 1.1, shape); if (last) ink(g, c, at.clone().setY(2), 26, 2.4);
      if (hits < 2 && flat(t.pos).distanceTo(at) < (last ? 4.6 : 3.2) && t.pos.y < 5) { hits++; g.hit(c, t, total / 2, opts({ kx: 1, ky: last ? 12 : 5, stun: 40, launch: last, heavy: true }), at); }
    });
  },
  wave({ g, c, t, s, n, total, col, opts }) {
    c.lock(c.fig.bladed ? 0.42 : 0.5, c.fig.bladed ? 'm_slashwave' : 'm_wave');
    const m = Math.min(n, 4), per = total / m, id = c.castId, shape = shapeOf(s, c.hero), rider = !['wave', 'blade', 'orb'].includes(shape) || (col.dark && shape === 'blade') || c.hero.style === 'sand';
    lunge(g, c, c.dirTo(t.pos), Math.min(6, c.dist(t) - 3), 0.15, id);
    for (let k = 0; k < m; k++) g.after(0.14 + k * 0.22, () => {
      if (!c.casting(id) && k > 0) return;
      const dir = c.dirTo(t.pos), p = c.pos.clone().setY(0.1).addScaledVector(dir, 1.4), sc = (s.scale || 1) * (shape === 'tornado' ? 1.5 : 3.0);
      const mesh = rider ? thing(g, c.hero.style === 'sand' ? 'dune' : shape, col, c.hero.style === 'sand' ? 3.4 : sc) : g.fx.crescent(col[0], 9 + k * 1.2, 4.2);
      mesh.rotation.y = Math.atan2(dir.x, dir.z); let hitDone = false, nextK = 0;
      if (c.fig.bladed) g.fx.slash(c.center(), c.yaw, 2.4, 0.2, col[0]);
      g.each(1.9, (time, dt, f) => {
        p.addScaledVector(dir, 35 * dt); mesh.position.copy(p).setY(rider ? (shape === 'tornado' ? 0 : GROUND.has(shape) ? 0.5 * sc : 1.2) : 1.3); if (time > nextK) { nextK = time + 0.06; furrow(g, c, p, dir, col); }
        if (rider) { if (mesh.userData.tick) mesh.userData.tick(time); } else { mesh.scale.setScalar(1 + f * 0.5); mesh.userData.age(f); }
        g.fx.dust(p, 1, 1.4); if (c.hero.style === 'sand' && Math.random() < 0.5) sandSwirl(g, p.clone(), 1.6, 2.5, 6, 0.6); if (Math.random() < 0.4) g.fx.trail(p.clone().setY(0.4).add(V(rnd(1.5), 0, rnd(1.5))), col, 0.8);
        g.wreck(p.clone().setY(1.2), 3.4, 42);
        const rel = flat(t.pos).sub(flat(p)), along = rel.dot(dir), side = Math.abs(rel.x * dir.z - rel.z * dir.x);
        if (!hitDone && Math.abs(along) < 1.8 && side < 5.6 && t.pos.y < 4.2) { const r = g.hit(c, t, per, opts({ kx: 7, ky: 3.5, stun: 30, heavy: k === m - 1, down: k === m - 1 }), t.center()); if (r !== 'miss') hitDone = true; }
      }, () => g.scene.remove(mesh));
    });
  },
  beam({ g, c, t, s, n, total, col, opts }) {
    const m = Math.max(2, Math.min(n, 6)), dur = 0.5 + m * 0.07, id = c.castId, shape = shapeOf(s, c.hero);
    c.lock(dur + 0.3, 'm_beam');
    g.after(0.2, () => {
      if (!c.casting(id)) return;
      const a = c.center().addScaledVector(c.dirTo(t.pos), 0.8), dir = t.center().sub(a).normalize(), b = a.clone().addScaledVector(dir, 95);
      const prism = c.hero.style === 'prism'; if (!prism) g.fx.beamLine(a, b, col[0], 1.6, dur, col[0]); g.fx.flash(a.clone().setY(a.y + 2.5), col[0], 40, dur, 30); g.fx.shake = Math.max(g.fx.shake, 0.4);
      lunge(g, c, dir.clone().setY(0).normalize().negate(), 1.3, dur, id);                       // the beam pushes the body back
      if (prism) { const side = V(-dir.z, 0, dir.x); RAINBOW.forEach((h, i) => { const o = side.clone().multiplyScalar((i - 2.5) * 0.45).add(V(0, (i - 2.5) * 0.3, 0)); g.fx.beamLine(a.clone().add(o), b.clone().add(o.clone().multiplyScalar(9)), h, 0.7, dur, h); }); }      // bands apart, thin halos: overlapping colours add up to white      // Lux: the light split into its colours
      for (const w of [0, dur * 0.5]) g.after(w, () => { for (let k = 2; k < 95; k += 4) g.wreck(a.clone().addScaledVector(dir, k), 3.0, 55); });       // it cuts through whatever stands in its line
      if (!['beam', 'wave', 'orb'].includes(shape)) for (let k = 0; k < 4; k++) g.after(k * dur / 4, () => avatar(g, shape, col, 2.2, 0.7, (o, time, f) => { o.position.copy(a).addScaledVector(dir, 2 + f * 40); o.lookAt(o.position.clone().add(dir)); }));
      for (let k = 1; k < 5; k++) g.fx.ring(a.clone().addScaledVector(dir, k * 3), 0.3, 2 + k * 0.3, dur * 0.8, col[0], dir, 0.08);
      { const mouth = a.clone().addScaledVector(dir, 0.5), far = a.clone().addScaledVector(dir, Math.min(95, c.dist(t) + 0.6)); for (let k = 0; k * 0.1 < dur; k++) g.after(k * 0.1, () => { if (!c.casting(id)) return; g.fx.star(mouth, prism ? 2.6 : 3.2, col, 0.14, 13); g.fx.puffball(far.clone().add(V(rnd(0.6), rnd(0.6), rnd(0.6))), 1.0, prism ? [RAINBOW[k % 6]] : col, 0.3, 1, 2); furrow(g, c, a.clone().addScaledVector(dir, 3 + k * 4).setY(0), dir, col); }); g.after(dur * 0.8, () => g.fx.remains(far, col, 1.3)); }      // a torn flash at its mouth, a boil where it strikes
      g.blast(a.clone().addScaledVector(dir, Math.min(95, c.dist(t))), 3.5, 22, true);
      for (let k = 0; k < m; k++) g.after(k * dur / m, () => {
        if (!c.casting(id)) return;
        const rel = t.center().sub(a), along = rel.dot(dir), off = rel.clone().addScaledVector(dir, -along).length();
        if (along > 0 && along < 95 && off < 3) g.hit(c, t, total / m, opts({ kx: 3, ky: 0.6, stun: 22, heavy: k === m - 1 }), t.center());
      });
    });
  },
  area({ g, c, t, s, n, total, col, opts }) {
    const m = Math.min(n, 4), R = 16, id = c.castId, shape = s.shape ? shapeOf(s, c.hero) : null;
    if (c.dist(t) > 4.5) lunge(g, c, c.dirTo(t.pos), Math.min(11, c.dist(t) - 3), 0.2, id);              // in among them first
    const [gather, burst] = AREAM[c.hero.melee] || ['exw', 'exs'];
    c.lock(0.5 + m * 0.2, 'm_area'); c.pose(gather, 26); c.armor = Math.max(c.armor, 0.3);
    for (let k = 0; k < m; k++) g.after(0.2 + k * 0.22, () => {
      if (!c.casting(id)) return;
      const at = c.pos.clone(); c.fig.unspin(); c.pose(burst, burst === 'spn' ? 30 : 54); if (k === 0 && shape) areaSign(g, c, shape, col, R, 0.3 + m * 0.22); ink(g, c, c.center(), 30, 2.6); if (k < m - 1) g.after(0.12, () => { if (c.casting(id)) { c.fig.unspin(); c.pose(gather, 30); } });
      g.fx.crack(at, 4 + k, 12); g.fx.ring(at.clone().setY(at.y + 0.2), 0.6, R + k, 0.45, col[0], UP, 0.1); g.fx.ring(at.clone().setY(at.y + 1.2), 0.4, R * 0.6, 0.35, col[0], UP, 0.06);
      kick(g, c, at, col, 5 + k * 1.5); kick(g, c, at, col, 10 + k * 1.5, 0.09); g.fx.embers(at, col, 30, 14); g.fx.dust(at, 12, 2.4);
      g.fx.flash(c.center().setY(at.y + 3.5), col[0], 60, 0.35, 40); g.fx.shake = Math.max(g.fx.shake, 0.5); g.blast(at, R, 50, true);
      if (c.dist(t) < R + k && Math.abs(t.pos.y - c.pos.y) < 3.6) g.hit(c, t, total / m, opts({ kx: 9, ky: 5, stun: 34, heavy: true, down: k === m - 1 }), t.center());
    });
  },
  field({ g, c, t, s, total, col, opts }) {
    c.lock(0.45, 'm_field');
    const dur = Math.min(8, s.secs || 4), follow = s.where === 'self' || !s.where, R = follow ? 9 : 8, shape = shapeOf(s, c.hero);
    const at = follow ? c.pos.clone() : s.where === 'ahead' ? aheadOf(c, t) : t.pos.clone();
    at.y = 0;
    const rune = g.fx.mark(at.clone().setY(0.07), R, col[0], dur), ticks = Math.round(dur / 0.5);
    const things = follow ? [0, 1, 2, 3].map(() => thing(g, shape, col, (s.scale || 1) * 1.1)) : [thing(g, shape, col, (s.scale || 1) * (SMALL.has(shape) ? 2 : 3))];
    let next = 0.3;
    things.forEach((o) => o.position.set(at.x, follow ? c.pos.y + 1.1 : 1.6, at.z));
    g.each(dur, (time) => {
      if (follow) { at.copy(c.pos).setY(0); rune.mesh.position.copy(at).setY(0.07); }
      things.forEach((o, i) => {
        if (follow) { const a = time * 4.5 + i * 1.571; const q = 4.6 + 1.6 * Math.sin(time * 1.7 + i); o.position.set(at.x + Math.cos(a) * q, c.pos.y + 1.1 + Math.sin(time * 3 + i) * 0.3, at.z + Math.sin(a) * q); o.rotation.y = -a; }
        else { o.position.set(at.x, 1.6 + Math.sin(time * 2.5) * 0.25, at.z); o.rotation.y = time * 1.5; }
        if (o.userData.tick) o.userData.tick(time);
      });
      for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, r = R * Math.sqrt(Math.random()); g.fx.trail(V(at.x + Math.cos(a) * r, 0.2 + Math.random() * 2, at.z + Math.sin(a) * r), col, 0.8, 0.6); }
      if (time >= next) { next += 0.5; g.wreck(at.clone().setY(1), R, 18); if (!follow) g.fx.ring(at.clone().setY(0.2), 0.3, R, 0.4, col[0], UP, 0.05); if (flat(t.pos).distanceTo(at) < R && t.pos.y < 3.6) g.hit(c, t, total * 1.2 / ticks, opts({ kx: 0.4, ky: 0.4, stun: 14, soft: true }), t.center()); }
    }, () => things.forEach((o) => g.scene.remove(o)));
  },
  summon({ g, c, t, s, n, total, col, opts }) {
    const shape = shapeOf(s, c.hero), clone = shape === 'clone', m = clone ? Math.max(4, Math.min(n + 2, 6)) : Math.min(Math.max(n, 2), 6), sc = (s.scale || 1) * (SMALL.has(shape) ? 1.5 : 2.1);
    c.lock(0.4 + m * 0.05, 'm_summon');
    for (let i = 0; i < m; i++) g.after(0.1 + i * 0.14, () => {
      const side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)).multiplyScalar((i % 2 ? 1 : -1) * (1 + i * 0.4));
      const from = c.pos.clone().add(side).setY(clone ? c.pos.y : c.pos.y + 1.4 + (i % 3) * 0.4);
      g.fx.burst(from, col, 12, 4, [0.8, 0.05], 0.35);
      projectile(g, c, t, { mesh: thing(g, shape, col, sc), scale: sc, big: !SMALL.has(shape), c, from, dir: c.dirTo(t.pos).add(side.multiplyScalar(0.3)).setY(clone ? 0 : 0.25).normalize(), speed: clone ? 16 : 24, r: clone ? 0.9 : 0.5 * sc, life: 3.8, homing: 4.5, ground: GROUND.has(shape) || clone, col, dmg: total / m, opts: opts({ kx: 2.5, ky: 1, stun: 22 }) });
    });
  },
  hold({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_hold');
    const mark = thing(g, shapeOf(s, c.hero), col, (s.scale || 1) * (LONG.has(shapeOf(s, c.hero)) ? 1.7 : 3));
    g.fx.mark(t.pos.clone().setY(0.06), 2.0, col[0], 0.6);
    mark.position.copy(t.pos).setY(t.pos.y + 3.2);
    g.each(1.5, (time) => { mark.position.copy(t.pos).setY(t.pos.y + 3.2 + Math.sin(time * 4) * 0.1); mark.lookAt(g.camPos()); if (LONG.has(mark.userData.shape)) mark.rotateX(-Math.PI / 2 + 0.25); if (mark.userData.tick) mark.userData.tick(time); }, () => g.scene.remove(mark));
    g.after(0.36, () => {
      g.wreck(t.center(), 2.5, 24);
      if (c.dist(t) > 70) return;
      const r = g.hit(c, t, total * 0.4, opts({ kx: 0, ky: 0, stun: 80, fx: [...new Set([...(opts().fx), 'stun'])] }), t.center());
      if (r !== 'hit') return;
      g.fx.column(t.pos.clone(), 4, 1.5, col.dark ? col : col[0], 1.7, 'cyl', 0, { open: true }); g.fx.star(t.center(), 3.6, col, 0.2); g.wreck(t.center(), 3.5, 36); const m = Math.max(3, Math.min(n, 6));
      for (let k = 1; k <= m; k++) g.after(k * 0.3, () => { if (t.alive) { g.damage(c, t, total * 0.6 / m); g.fx.burst(t.center(), col, 10, 3, [0.8, 0.05], 0.4, 1); } });
    });
  },
  pull({ g, c, t, s, total, col, opts }) {
    const id = c.castId; c.lock(0.75, 'm_pull');
    g.after(0.15, () => {
      if (!c.casting(id) || c.dist(t) > 60) return;
      g.wreck(t.center().addScaledVector(c.dirTo(t.pos), 1.5), 3, 34);
      const shape = shapeOf(s, c.hero);
      if (shape === 'fist') limb(g, c, 0.9, () => [c.fig.hand(), t.center()], 0.22); else if (shape === 'chain' || shape === 'bone') links(g, 0.9, () => [c.fig.hand(), t.center()], shape, col); else { const rope = g.fx.tether(col[0], 0.36, 0.95); g.each(0.9, () => { rope.set(c.fig.hand(), t.center()); }); }
      const head = thing(g, shape, col, 1.8); head.position.copy(t.center()); g.each(0.45, () => { head.position.copy(t.center()); }, () => g.scene.remove(head));
      if (g.hit(c, t, total * 0.3, opts({ kx: 0, ky: 0, stun: 44 }), t.center()) !== 'hit') return;
      const from = t.pos.clone(), to = c.pos.clone().addScaledVector(c.dirTo(t.pos), 1.5);
      g.each(0.3, (time, dt, f) => { t.pos.lerpVectors(from, to, ease(f)); t.vel.set(0, 0, 0); g.fx.trail(t.center(), col, 1); g.wreck(t.center(), 1.8, 30); });
      g.after(0.36, () => { if (!c.casting(id)) return; c.pose('a4s', 30); g.fx.slash(t.center(), c.yaw, 2.2, 1.2, col[0]); g.wreck(t.center(), 3, 40); g.hit(c, t, total * 0.7, opts({ kx: 10, ky: 4, stun: 36, heavy: true, down: true }), t.center()); });
    });
  },
  counter({ g, c, s, total, col }) {
    c.lock(0.95, 'brace');
    c.counter = { until: g.now + 0.9, total, cost: s.cost }; g.wreck(c.center(), 5.5, 30);
    const ward = thing(g, 'shield', col, 1.6); ward.children.forEach((k) => { k.material = k.material.clone(); k.material.transparent = true; k.material.opacity = 0.5; });
    g.each(0.9, () => { ward.position.copy(c.center()).addScaledVector(V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.8); ward.rotation.y = c.yaw; ward.visible = !!c.counter; if (c.counter) g.fx.trail(c.center().add(V(rnd(0.7), rnd(0.6), rnd(0.7))), col, 0.5); }, () => g.scene.remove(ward));
    g.after(0.92, () => { if (c.counter) c.counter = null; });      // (it used to give back 60% of its energy price when nothing struck it; a skill has no price now)
  },
  blink({ g, c, t, n, total, col, opts }) {
    const id = c.castId, m = Math.min(n, 5); c.lock(0.5 + m * 0.07, 'dash'); c.invuln = Math.max(c.invuln, 0.25);
    g.fx.puffball(c.center(), 1.3, col, 0.36, 0.8, 5); g.fx.star(c.center(), 3, col, 0.16); c.fig.root.visible = false; g.wreck(c.center(), 3, 30);
    if (['shadow', 'smoke', 'mimic', 'void'].includes(c.hero.style)) { const ghost = g.clone(c.hero, 'dash', col); ghost.position.copy(c.pos); ghost.rotation.y = c.yaw; g.scene.add(ghost); fade(g, ghost, 0.7, 0.85); }      // an afterimage left where they stood
    g.after(0.15, () => {
      c.fig.root.visible = true;
      if (!c.casting(id)) return;
      const dir = c.dirTo(t.pos); c.pos.copy(t.pos).addScaledVector(dir, 1.4); c.pos.y = t.pos.y; c.face(t.pos);
      g.fx.puffball(c.center().addScaledVector(dir, 0.6), 1.0, col, 0.3, 0.8, 4); g.wreck(t.center(), 3.5, 40);
      for (let k = 0; k < m; k++) g.after(0.03 + k * 0.07, () => { if (!c.casting(id)) return; const last = k === m - 1; c.pose(last ? 'a4s' : ['s1s', 's2s', 's3s'][k % 3], 30); g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.6 : -0.6), 2.1, k % 2 ? 1 : -1, col[0]); if (c.dist(t) < 3.4) g.hit(c, t, total / m, opts({ kx: last ? 8 : 0.4, ky: last ? 4 : 0.6, stun: last ? 34 : 22, heavy: last, down: last })); });
    });
  },
  buff({ g, c, s, col }) {
    c.lock(0.5, 'm_buff');
    const awaken = s.slot === 'awaken', secs = awaken ? 15 : s.slot === 'mode' ? 10 : 0;
    g.fx.embers(c.pos, col, 26, 9); g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 0.5, 6, 0.5, col[0], UP, 0.12); g.fx.column(c.pos.clone(), secs ? 5 : 4.2, c.hero.style === 'mimic' ? 0.8 : 1.05, col.dark ? col : col[0], secs ? 1.1 : 0.8, 'cyl', 0, { open: true }); kick(g, c, c.pos, col, 3.2);
    if (c.hero.style === 'mimic') for (const sd of [-1, 1]) { const cp = g.clone(c.hero, 'a3s', col), side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); cp.position.copy(c.pos).addScaledVector(side, sd * 1.6); cp.rotation.y = c.yaw; g.scene.add(cp); fade(g, cp, 1.4); } g.blast(c.pos.clone().setY(1), 5, 40, true);      // Rue's copies of herself
    if (secs) { c.buff = { until: g.now + secs, dmg: awaken ? 1.4 : 1.3, armor: awaken }; } else g.heal(c, c.hpMax * 0.12);
  },
  // The ultimate, in three beats. 1: the day goes out in the hero's colour, a close-up, runes on the floor and in the sky.
  // 2: the hero's own disaster (THEMES, from data/looks.json), seen from high and wide. 3: one white frame, the great
  // blast, three shockwaves, every pillar thrown down, and the day comes back. 47% of the target's health.
  ult({ g, c, t, s, col }) {
    const total = t.hpMax * 0.47, theme = (c.hero.ult && c.hero.ult.theme) || 'storm', shape = (c.hero.ult && c.hero.ult.shape) || 'bolt', T1 = 1.25, T2 = 2.6, a0 = rgb(col[0]), a2 = rgb(col[2]);
    c.lock(T1 + T2 + 0.5, 'm_ult'); c.invuln = Math.max(c.invuln, T1 + T2 + 0.5);
    g.cine = { who: c, cast: c, foe: t, t0: g.now, until: g.now + T1, name: s.name }; g.sky(1, c.hero.color); g.bars(true);
    g.banner(s.name, c.hero.name, c.hero.color, 'assets/heroes/ult_' + c.hero.id + '.png');
    g.snd.play('ult'); g.snd.duck(T1 + T2 + 0.9, 0.3);
    for (let k = 0; k < 4; k++) g.after(k * 0.25, () => g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 3.2, 0.4, 0.5, col[0], UP, 0.05));      // rings closing in on the caster (a light column here filled the close-up with white)
    g.fx.mark(V(t.pos.x, 0.08, t.pos.z), 13, col[0], T1 + T2); g.fx.mark(V(t.pos.x, 0.08, t.pos.z), 7, col[0], T1 + T2);
    g.each(T1, () => { for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 5, at0 = c.center().add(V(Math.cos(a) * r, rnd(2), Math.sin(a) * r)); if (at0.distanceTo(g.camPos()) < 3.4) continue; g.fx.glow.emit(at0, V(-Math.cos(a) * r * 2, 1, -Math.sin(a) * r * 2), 0.45, [0.5, 0.05], [...a0, 0.5], [...a2, 0], 0.5); } });
    g.after(T1, () => {
      g.cine = { who: t, cast: c, foe: t, t0: g.now, until: g.now + T2 + 0.6, wide: true, high: true };
      g.snd.play('ultsky');
      const landed = c.dist(t) < 130 && t.alive && t.invuln <= 0, blocked = landed && t.guarding() ? 0.5 : 1, at = flat(t.pos), hits = 12;
      if (landed) { t.stunT = Math.max(t.stunT, T2 + 0.2); t.state = 'hurt'; t.vel.set(0, 0, 0); }
      (THEMES[theme] || THEMES.storm)({ g, c, t, at, col, shape: sig(shape, c.hero), T: T2 });
      if (!['giant', 'eclipse', 'meteor', 'swarm', 'timestop'].includes(theme) && !NOAV.has(shape) && !SMALL.has(shape) && c.hero.style !== 'sand') {      // Dune's sign hung over the spikes and the hand      // the hero's sign, giant, over the disaster
        const fly = CREATURES.has(shape) && !GROUND.has(shape), dir = c.dirTo(t.pos);
        avatar(g, shape, col, fly ? 7 : 8, T2, (m, time, f) => {
          if (fly) { const a = time * 1.6; m.position.set(at.x + Math.cos(a) * 7, 9 + Math.sin(time * 2) * 0.8, at.z + Math.sin(a) * 7); m.lookAt(at.x + Math.cos(a + 0.3) * 7, 9, at.z + Math.sin(a + 0.3) * 7); }
          else { m.position.copy(at).addScaledVector(dir, 9).setY(7 + Math.min(1, f * 4) * 3); m.lookAt(g.camPos()); }
        });
      }
      for (let k = 0; k < hits; k++) g.after(0.25 + k * (T2 - 0.4) / hits, () => { if (landed && t.alive && g.phase === 'fight') { g.damage(c, t, total * blocked / hits, true); g.snd.play('heavy', { gap: 0.1, g: 0.7 }); g.fx.hitSpark(t.center(), col, k % 3 === 0); t.stunT = Math.max(t.stunT, 0.5); } });
      g.after(T2, () => {                                              // the last beat
        const p = flat(t.pos); g.negative(80); g.after(0.08, () => g.impact('#ffffff', 60));
        g.snd.play('bigboom');
        const own = FINALE[c.hero.style === 'prism' ? 'prism' : shape] || LAST[theme]; if (own) own(g, c, t, p, col, shape === 'bolt' || shape === 'beam' ? 'star' : sig(shape, c.hero));
        else { const bs = shape === 'bolt' || shape === 'beam' ? 'star' : sig(shape, c.hero), cl = bs === 'clone', big = thing(g, bs, col, 2); big.position.copy(p).setY(cl ? 0 : 3); if (cl) big.position.add(V(-c.dirTo(t.pos).z, 0, c.dirTo(t.pos).x).multiplyScalar(4.5)); big.lookAt(cl ? g.camPos().setY(0) : g.camPos()); g.each(1.1, (time, dt, f) => { if (cl) { big.scale.setScalar(2.6 + 1.4 * ease(f)); } else { big.scale.setScalar(6 + 18 * ease(f)); big.position.y = 5 + f * 5; } if (big.userData.tick) big.userData.tick(time); big.traverse((o) => { if (o.material && o.material.transparent !== undefined) { o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity, 1 - f ** 3); } }); }, () => g.scene.remove(big)); }
        for (let k = 0; k < 40; k++) g.fx.smoke.emit(p.clone().add(V(rnd(4), 0.5, rnd(4))), V(rnd(5), 2 + Math.random() * 4, rnd(5)), 2.5 + Math.random() * 2, [3, 9], [0.2, 0.2, 0.22, 0.6], [0.3, 0.3, 0.32, 0], 1.2, rnd(0.5));
        for (let k = 0; k < 3; k++) g.after(k * 0.12, () => g.fx.ring(p.clone().setY(0.3 + k * 0.6), 1, 26 + k * 8, 0.9, col[0], UP, 0.06));
        g.fx.burst(p.clone().setY(2), col, 110, 28, [2.2, 0.2], 0.9, 4, 0.16); g.fx.embers(p, col, 110, 28); if (!own) g.fx.column(p, 24, 1.1, col[0], 0.4, 'cyl'); g.fx.decal(p, 9, 0x100d0a, 20, 0.6); g.fx.crack(p, 12, 25);
        g.fx.flash(p.clone().setY(8), col[0], 280, 0.5, 120); g.fx.shake = 1.2; g.blast(p, 36, 150, true); ink(g, c, p.clone().setY(2), 60, 4);
        if (landed && t.alive) t.launch(c.dirTo(t.pos).multiplyScalar(10).setY(11));
        g.after(0.5, () => { g.sky(0); g.bars(false); });
      });
    });
  },
};

// the last beat by the kind of disaster (2026-12-22): 47 heroes used to end on the same tall light column with their sign
// over it. Each kind now ends in its own shape; the hero's sign is in most of them, but never as a column
const around = (p, n, r, y = 0, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832 + turn; return p.clone().add(V(Math.cos(a) * r, y, Math.sin(a) * r)); });
const grow = (g, shape, col, size, life, place) => { const m = thing(g, shape, col, 0.01); place(m, 0); g.each(life, (time, dt, f) => { m.scale.setScalar(Math.max(0.01, size * ease(Math.min(1, f * 3)) * (f > 0.75 ? (1 - f) / 0.25 : 1))); place(m, f); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; };
const clearOf = (c, q) => Math.hypot(q.x - c.pos.x, q.z - c.pos.z) > 5;      // nothing big springs up beside the caster: the last shot is taken over their shoulder
const LAST = {
  storm(g, c, t, p, col) { for (let w = 0; w < 3; w++) g.after(w * 0.16, () => around(p, 3 + w, 4 + w * 4, 0, w).forEach((q) => { g.fx.bolt(q.clone().add(V(rnd(5), 40, rnd(5))), q, col[0], 0.4, 0.4, 2); g.fx.ring(q.clone().setY(0.2), 0.3, 5, 0.5, col[0], UP, 0.1); })); g.fx.bolt(p.clone().setY(60), p, col[0], 0.8, 1.0, 5); },
  slashes(g, c, t, p, col) { const v = p.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-v.z, 0, v.x), m = p.clone().setY(3.4); [[1, 0.75], [1, -0.75], [1, 0.05]].forEach(([x, y], k) => g.after(k * 0.07, () => { const d = sd.clone().multiplyScalar(x).add(V(0, y, 0)).normalize(), A = m.clone().addScaledVector(d, -13), B = m.clone().addScaledVector(d, 13); g.fx.beamLine(A, B, col[0], 1.3, 0.75, col[1]); g.fx.cutLine(A, B, 0.9); })); },
  swarm(g, c, t, p, col, shape) { around(p, 12, 15).forEach((q, k) => { const m = thing(g, shape, col, 2.6), dir = p.clone().sub(q).normalize(); g.each(0.95, (time, dt, f) => { m.position.copy(q).addScaledVector(dir, 13 * ease(Math.min(1, f * 1.5))).setY(Math.sin(Math.min(1, f * 1.5) * Math.PI) * 4 + (f > 0.67 ? (f - 0.67) * 26 : 0)); m.lookAt(p.x, m.position.y + (f > 0.67 ? 6 : 0), p.z); if (m.userData.tick) m.userData.tick(time + k); }, () => g.scene.remove(m)); }); },
  freeze(g, c, t, p, col) { [[7, 2.2, 8], [11, 5.4, 6], [15, 9, 4]].forEach(([n, r, h], w) => g.after(w * 0.08, () => around(p, n, r, 0, w).filter((q) => clearOf(c, q)).forEach((q) => g.fx.column(q, h * (0.8 + Math.random() * 0.5), 1.1, col[0], 1.0, 'cone', 0xd8f4ff)))); g.fx.column(p, 13, 2.2, col[0], 1.1, 'cone', 0xeefaff); g.after(0.75, () => g.fx.embers(p.clone().setY(3), ['#ffffff', '#dff4ff', '#9fd8ff'], 120, 26)); },
  quake(g, c, t, p, col, shape) { for (let w = 0; w < 4; w++) g.after(w * 0.11, () => { around(p, 6 + w * 3, 2 + w * 3.4, 0, w * 0.5).filter((q) => clearOf(c, q)).forEach((q) => columnAt(g, q, col, c.hero.style, 7.5 - w * 1.3, 1.5, shape === 'star' ? 'boulder' : shape)); g.fx.shake = 1.1; }); },
  meteor(g, c, t, p, col, shape) { grow(g, shape === 'star' ? 'boulder' : shape, col, 7, 1.0, (m, f) => { m.position.copy(p).add(V(5, 14, -5).multiplyScalar((1 - Math.min(1, f * 5)))).setY(1.5 + 14 * (1 - Math.min(1, f * 5))); m.lookAt(p); }); g.after(0.18, () => around(p, 9, 5).forEach((q, k) => g.after(k * 0.03, () => { g.fx.explosion(q.setY(0.6), 1.5); g.fx.embers(q, col, 26, 20); }))); },
  vortex(g, c, t, p, col, shape) { if (shape === 'tornado') { for (let k = 0; k < 3; k++) grow(g, 'tornado', col, k ? 5 : 9, 1.05, (m, f) => { const a = k * 2.1 + f * 5; m.position.copy(p).add(V(Math.cos(a) * (k ? 7 : 0), 0, Math.sin(a) * (k ? 7 : 0))); }); return; } const o = thing(g, DARKS.has(c.hero.style) ? 'blackhole' : 'orb', col, 1), y = p.clone().setY(4.5); o.position.copy(y); g.each(0.95, (time, dt, f) => { o.scale.setScalar(f < 0.55 ? 1 + 9 * ease(f / 0.55) : Math.max(0.05, 10 * (1 - (f - 0.55) / 0.45) ** 2)); if (o.userData.tick) o.userData.tick(time); for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, r = 5 + Math.random() * 9; g.fx.trail(y.clone().add(V(Math.cos(a) * r, rnd(3), Math.sin(a) * r)), col, 1.4, 0.4); } }, () => g.scene.remove(o)); for (let k = 0; k < 3; k++) g.after(0.1 + k * 0.12, () => g.fx.ring(y, 13 - k * 2, 1, 0.45, col[0], V(rnd(0.5), 1, rnd(0.5)).normalize(), 0.12)); g.after(0.55, () => g.fx.ring(y, 1, 30, 0.6, col[1], UP, 0.12)); },
  inferno(g, c, t, p, col) { for (let k = 0; k < 18; k++) g.after(k * 0.035, () => { const a = k * 0.7, r = 1.5 + k * 0.62, q = p.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); g.fx.column(q, 13 - k * 0.45, 1.7, col[0], 0.6, 'cone'); g.fx.explosion(q.clone().setY(0.8), 0.9); g.fx.embers(q, col, 24, 18); }); },
  barrage(g, c, t, p, col, shape) { const m0 = p.clone().setY(2); around(p, 10, 9).forEach((q, k) => g.after(k * 0.04, () => { const d = m0.clone().sub(q).normalize(), m = thing(g, shape === 'star' ? 'fist' : shape, col, 3.4); q.setY(1 + (k % 3) * 1.6); g.each(0.4, (time, dt, f) => { m.position.lerpVectors(q, m0, ease(f)); m.lookAt(m0); }, () => g.scene.remove(m)); g.after(0.26, () => { g.fx.ring(m0, 0.4, 6, 0.35, col[0], d, 0.14); g.fx.burst(m0, col, 22, 16, [1.4, 0.1], 0.4, 2); }); })); },
  giant(g, c, t, p, col, shape) { grow(g, shape === 'star' ? 'fist' : shape, col, CREATURES.has(shape) ? 8 : 12, 1.15, (m, f) => { m.position.copy(p).setY(CREATURES.has(shape) ? 1 : 4.5 + 3 * (1 - Math.min(1, f * 6))); if (FLAT.has(shape)) m.lookAt(g.camPos()); }); around(p, 10, 7.5).filter((q) => clearOf(c, q)).forEach((q, k) => g.after(0.08 + (k % 5) * 0.03, () => { g.fx.column(q, 4 + (k % 3) * 1.5, 1.2, col[0], 0.8, 'cone', 0x8a8478); g.fx.dust(q, 6, 2.6); })); },
  timestop(g, c, t, p, col) { const m = p.clone().setY(0.35); for (let k = 0; k < 12; k++) g.after(k * 0.03, () => { const a = k / 12 * 6.2832, d = V(Math.sin(a), 0, Math.cos(a)); g.fx.beamLine(m.clone().addScaledVector(d, 9), m.clone().addScaledVector(d, k % 3 ? 11 : 13), col[0], k % 3 ? 0.7 : 1.3, 0.8, col[1]); }); g.after(0.4, () => { const v = p.clone().sub(g.camPos()).setY(0).normalize(), d = V(-v.z, 0.35, v.x).normalize(), c0 = p.clone().setY(2.6); g.fx.beamLine(c0.clone().addScaledVector(d, -18), c0.clone().addScaledVector(d, 18), col[0], 1.5, 0.6, '#ffffff'); g.fx.cutLine(c0.clone().addScaledVector(d, -18), c0.clone().addScaledVector(d, 18), 0.8); }); },
  flood(g, c, t, p, col) { around(p, 8, 5).concat(around(p, 12, 10, 0, 0.3)).forEach((q, k) => g.after((k > 7 ? 0.16 : 0) + (k % 4) * 0.02, () => { g.fx.column(q, k > 7 ? 7 : 12, 1.4, col[0], 0.8, 'cyl', 0x9fe0ff); g.fx.burst(q.clone().setY(k > 7 ? 6 : 10), col, 14, 9, [1.4, 0.1], 0.7, 2); })); },
  eclipse(g, c, t, p, col, shape) { const y = p.clone().setY(6.5), o = thing(g, 'blackhole', col, 7); o.position.copy(y); g.each(1.05, (time, dt, f) => { o.scale.setScalar(7 * (1 + 0.25 * ease(f)) * (f > 0.8 ? (1 - f) / 0.2 + 0.01 : 1)); if (o.userData.tick) o.userData.tick(time); }, () => g.scene.remove(o)); const n = g.camPos().sub(y).normalize(), a = V(-n.z, 0, n.x).normalize(), b = a.clone().cross(n).normalize(); for (let k = 0; k < 14; k++) { const q = k / 14 * 6.2832, d = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); g.fx.beamLine(y.clone().addScaledVector(d, 8), y.clone().addScaledVector(d, k % 2 ? 15 : 22), col[0], k % 2 ? 0.6 : 1.1, 0.95, col[1]); } },
};

// the last beat of an ultimate, for heroes whose sign over a column read as a plain column (round 21)
const FINALE = {
  prism(g, c, t, p, col) {      // Lux: six coloured beams from all round meet on a spinning crystal
    RAINBOW.forEach((h, i) => { const a = i * 1.047; g.fx.beamLine(p.clone().add(V(Math.cos(a) * 22, 16, Math.sin(a) * 22)), p.clone().setY(2.2), h, 1.6, 1.2, h); });
    g.after(0.25, () => { const s = thing(g, 'crystal', col, 3); s.position.copy(p).setY(2.4); g.each(0.85, (time, dt, f) => { s.rotation.y = time * 4; s.scale.setScalar(3 + f * 2); }, () => g.scene.remove(s)); });
  },
  wave(g, c, t, p, col) {      // Maren: one great wave runs through them
    const v = p.clone().sub(g.camPos()).setY(0).normalize(), d = V(-v.z, 0, v.x), side = v, w = g.fx.crescent(col[0], 26, 13, true); w.rotation.y = Math.atan2(d.x, d.z);      // across the camera's view, so it is in the picture
    g.each(1.0, (time, dt, f) => { w.position.copy(p).addScaledVector(d, -4 + f * 12).setY(1.2); w.userData.age(f); if (Math.random() < 0.6) g.fx.burst(w.position.clone().addScaledVector(side, rnd(7)).setY(3), col, 10, 10, [1.2, 0.1], 0.6, 6); }, () => g.scene.remove(w));
  },
  bullet(g, c, t, p, col) {      // Jax: six shots from six sides, each a tracer and a slug
    for (let k = 0; k < 6; k++) g.after(k * 0.03, () => { const a = k * 1.047 + 0.5, from = p.clone().add(V(Math.cos(a) * 16, 6, Math.sin(a) * 16)), to = p.clone().add(V(rnd(1), 1.2, rnd(1)));
      g.fx.beamLine(from, to, '#ffb040', 0.7, 0.7, '#ffb040'); const sl = thing(g, 'bullet', col, 7); sl.position.copy(to).addScaledVector(from.clone().sub(to).normalize(), 2.5); sl.lookAt(from); g.each(0.7, () => {}, () => g.scene.remove(sl));
      g.fx.burst(to, col, 16, 12, [1, 0.1], 0.4, 3); g.fx.ring(p.clone().setY(0.3), 9 - k * 1.2, 1.2, 0.7, '#ff3030', UP, 0.1); });
  },
  chain(g, c, t, p, col) {      // Tarek: six heavy chains from six sides bind them
    for (let k = 0; k < 6; k++) { const a = k * 1.047, o = p.clone().add(V(Math.cos(a) * 12, 7, Math.sin(a) * 12)); links(g, 1.1, () => [o, t.center()], 'chain', col, 2.2); }
  },
  arrow(g, c, t, p, col) {      // Yara: a giant arrow crosses the stage through them
    const d = c.dirTo(t.pos), from = p.clone().addScaledVector(d, -9).setY(2.5), to = p.clone().addScaledVector(d, 14).setY(2.5), ar = thing(g, 'arrow', col, 10);
    g.fx.beamLine(from.clone().addScaledVector(d, -14), to, col[0], 1.2, 1.2, col[0]);
    g.each(1.2, (time, dt, f) => { ar.position.lerpVectors(from, to, f); ar.lookAt(to); }, () => g.scene.remove(ar));
  },
};

// each ultimate's own disaster, T seconds long, around the point `at`
// the hero's own thing, large, crossing the target again and again: blades for a storm of cuts, fists for a barrage
const pass = (g, t, col, shape, T, n, sc0) => { for (let k = 0; k < n; k++) g.after(k * (T - 0.4) / n, () => { const a = k * 2.4 + rnd(0.4), d = V(Math.cos(a), rnd(0.15), Math.sin(a)), mid = t.center().setY(t.pos.y + 1.6), m = thing(g, shape, col, sc0); m.position.copy(mid).addScaledVector(d, -8); g.each(0.34, (time, dt, f) => { m.position.copy(mid).addScaledVector(d, -8 + 16 * f); m.lookAt(m.position.clone().add(d)); if (m.userData.tick) m.userData.tick(time); g.fx.trail(m.position, col, 1.8, 0.4); }, () => g.scene.remove(m)); }); };
const rain = (g, T, n, fn) => { for (let k = 0; k < n; k++) g.after(k * T / n, () => fn(k)); };
const spot = (at, r) => at.clone().add(V(rnd(r), 0, rnd(r)));
const THEMES = {
  meteor({ g, c, at, col, shape, T }) { rain(g, T - 0.2, 14, (k) => strikeAt(g, c, spot(at, k % 3 ? 7 : 2), col, '', true, shape === 'bolt' ? 'boulder' : shape)); },
  giant({ g, at, col, shape, T }) {
    const cr = CREATURES.has(shape), S0 = cr ? 6.5 : 10.5, m = thing(g, shape === 'bolt' ? 'fist' : shape, col, S0), from = at.clone().add(V(2, cr ? 9 : 14, -2)); m.position.copy(from); m.lookAt(at);      // in the picture from the first moment, and coming down
    g.fx.decal(at, 7, 0x0a0808, T + 1, 0.45);
    g.each(T, (time, dt, f) => { m.position.lerpVectors(from, at.clone().setY(cr ? 2.6 : 4.5), f ** 1.3); m.scale.setScalar(S0 + f * (cr ? 1.5 : 3)); if (m.userData.tick) m.userData.tick(time); for (let k = 0; k < 3; k++) g.fx.trail(m.position.clone().add(V(rnd(4), rnd(4), rnd(4))), col, 3, 0.6); }, () => g.scene.remove(m));
    rain(g, T, 6, () => g.fx.ring(at.clone().setY(0.2), 12, 1, 0.5, col[0], UP, 0.05));
  },
  storm({ g, at, col, T }) { g.fx.beamLine(at.clone().setY(70), at, col[0], 2.2, T); rain(g, T - 0.2, 20, (k) => { const p = spot(at, k % 4 ? 12 : 2); g.fx.bolt(p.clone().add(V(rnd(8), 50, rnd(8))), p, col[0], 0.35, k % 4 ? 0.35 : 0.6, 3); g.fx.flash(p.clone().setY(4), col[0], 200, 0.2, 50); g.fx.ring(p.clone().setY(0.15), 0.3, 5, 0.35, col[0]); g.fx.embers(p, col, 14); g.blast(p, 4, 30, true); g.fx.shake = Math.max(g.fx.shake, 0.35); }); },
  slashes({ g, c, t, col, shape, T }) { if (c.hero.style === 'void' && Object.values(c.hero.skills).some((k) => k.shape === 'mirror')) for (let k = 0; k < 6; k++) { const a = k * 1.047; avatar(g, 'door', col, 3.2, T, (m, time, f) => { m.position.copy(t.pos).add(V(Math.cos(a) * 5, 2.4 + Math.min(1, f * 6) * 0.2, Math.sin(a) * 5)); }); } if (c.hero.style === 'shadow') for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4, cp = g.clone(c.hero, ['a4s', 's2s', 'a3s', 's1s', 'a4s', 's2s'][k], col); cp.position.copy(t.pos).add(V(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)); cp.lookAt(t.pos.x, cp.position.y, t.pos.z); g.scene.add(cp); fade(g, cp, T); } pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'sword' : shape, T, 8, 7); rain(g, T - 0.3, 16, (k) => { const a = Math.random() * 6.28, d = V(Math.cos(a), rnd(0.25), Math.sin(a)), mid = t.center(); g.fx.cutLine(mid.clone().addScaledVector(d, -18), mid.clone().addScaledVector(d, 18), 0.4); g.fx.slash(mid, a, 6, rnd(1.4), col[0], 0.22); g.wreck(mid.clone().addScaledVector(d, 8), 4, 40); if (k % 4 === 3) g.impact(col[0], 40); c.fig.root.visible = k % 2 === 0; }); g.after(T - 0.2, () => { c.fig.root.visible = true; }); },      // Vesper: copies of her striking from all round      // Orin: doors open all round
  barrage({ g, c, t, col, shape, T }) { if (shape === 'bullet') { avatar(g, 'sun', ['#fff4c0', '#ffffff', '#ffb030'], 4.5, T, (m) => { m.position.copy(t.pos).add(V(0, 8.5, 0)).addScaledVector(c.dirTo(t.pos), 14); }); g.fx.mark(t.pos.clone().setY(0.08), 3.2, 0xff2a2a, T); const red = 0xff2a2a; g.each(T, (time) => { if (Math.random() < 0.25) { const m = t.center(); g.fx.ring(m, 1.6, 1.2, 0.12, red, g.camDir(m), 0.08); } }); for (let k = 0; k < 2; k++) { const m = t.center(), sd = V(-c.dirTo(t.pos).z, 0, c.dirTo(t.pos).x); g.fx.beamLine(m.clone().addScaledVector(k ? UP : sd, -4), m.clone().addScaledVector(k ? UP : sd, 4), red, 0.45, T, red); } } pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'fist' : shape, T, 10, 3.4); const home = c.pos.clone(); rain(g, T - 0.3, 18, (k) => { const a = k * 2.4; c.pos.copy(t.pos).add(V(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6)); c.face(t.pos); c.pose(['a1s', 'a2s', 'a3s', 'a4s'][k % 4], 40); g.fx.slash(t.center(), c.yaw, 2.4, rnd(1.2), col[0]); g.fx.burst(t.center(), col, 14, 9, [0.9, 0.05], 0.3); g.fx.ring(t.center(), 0.2, 3.5, 0.25, col[0], c.dirTo(t.pos), 0.1); }); g.after(T - 0.25, () => c.pos.copy(home)); },      // Jax: a noon sun, red crosshairs on them
  timestop({ g, t, at, col, T }) { g.impact('#cfd8ff', 200); const marks = []; rain(g, T * 0.45, 8, (k) => { const a = k * 0.785 + rnd(0.15), d = V(Math.cos(a), rnd(0.3), Math.sin(a)), mid = t.center(), A = mid.clone().addScaledVector(d, -14), B = mid.clone().addScaledVector(d, 14); marks.push([A, B]); g.fx.beamLine(A, B, col[0], 0.8, T * 0.72 - k * T * 0.45 / 8 + 0.05, 0xffffff); g.fx.ring(mid, 0.2, 2, 0.5, 0xffffff, d, 0.03); }); g.after(T * 0.72, () => { g.impact('#ffffff', 60); marks.forEach(([a, b]) => { g.fx.cutLine(a, b, 0.7); g.wreck(a.clone().lerp(b, 0.2), 4, 50); g.wreck(a.clone().lerp(b, 0.8), 4, 50); }); g.fx.burst(t.center(), col, 80, 18, [1.8, 0.1], 0.6); }); const clock = thing(g, 'clock', col, 9); clock.position.set(at.x, 12, at.z - 6); g.each(T, (time) => clock.userData.tick(time * 3), () => g.scene.remove(clock)); },
  beam({ g, c, t, at, col, shape, T }) { if (shape === 'arrow') { const a = c.center(), d = t.center().sub(a).setY(0).normalize(), from = a.clone().addScaledVector(d, -4), to = a.clone().addScaledVector(d, 90); g.fx.beamLine(from, to, col[0], 2.2, T, 0xfff2c8); avatar(g, 'arrow', col, 9, T, (m, time, f) => { m.position.copy(a).addScaledVector(d, 3 + f * 30).setY(a.y + 0.6); m.lookAt(m.position.clone().add(d)); }); rain(g, T, 10, (k) => { const p = a.clone().addScaledVector(d, 4 + k * 6); g.fx.ring(p, 0.4, 4, 0.4, col[0], d, 0.1); g.wreck(p, 4, 50); }); return; }      // Yara: sideways, not a column
    const prism = c.hero.style === 'prism'; if (!prism) g.fx.beamLine(at.clone().setY(70), at, col[0], 7, T, col[0]); if (prism) RAINBOW.forEach((h, i) => { const a = i * 1.047, o = V(Math.cos(a) * 4, 0, Math.sin(a) * 4); g.fx.beamLine(at.clone().add(o.clone().multiplyScalar(3)).setY(60), at.clone().add(o), h, 2.2, T, h); }); rain(g, T, 12, () => { g.fx.ring(at.clone().setY(0.2), 1, 14, 0.5, col[0], UP, 0.06); g.fx.burst(at.clone().setY(1), col, 30, 14, [1.6, 0.1], 0.5, 6); g.fx.embers(at, col, 20, 16); g.blast(at, 8, 26, true); g.fx.shake = Math.max(g.fx.shake, 0.4); }); g.fx.flash(at.clone().setY(6), col[0], 400, T, 90); },
  vortex({ g, c, t, at, col, shape, T }) {
    if (shape === 'chain') for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4; links(g, T, () => [at.clone().add(V(Math.cos(a) * 11, 4, Math.sin(a) * 11)), t.center()], 'chain', col, 2.2); } if (shape === 'taiji') avatar(g, 'taiji', col, 14, T, (m, time, f) => { m.position.copy(at).setY(0.25); m.rotation.set(-Math.PI / 2, 0, time * 1.5); m.scale.setScalar(14 * Math.min(1, f * 4)); }); const core = at.clone().setY(7), hole = shape === 'orb' || DARKS.has(c.hero.style), orb = thing(g, hole ? 'blackhole' : 'orb', col, 1), a0 = rgb(col[0]); orb.position.copy(core); if (shape === 'chain' || shape === 'tornado') orb.visible = false; if (shape === 'tornado') for (let k = 0; k < 2; k++) avatar(g, 'tornado', [col[2], col[1], col[2]], 6, T, (m, time) => { const a = time * 1.4 + k * Math.PI; m.position.set(at.x + Math.cos(a) * 6, 0, at.z + Math.sin(a) * 6); g.wreck(m.position.clone().setY(2), 4, 30); }); g.each(T, (time, dt, f) => { orb.scale.setScalar(hole ? 2 + f * 6 : 2 + f * 9); if (orb.userData.tick) orb.userData.tick(time); for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = 10 + Math.random() * 14, p = core.clone().add(V(Math.cos(a) * r, rnd(5), Math.sin(a) * r)); g.fx.glow.emit(p, V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * 1.1).addScaledVector(core.clone().sub(p).normalize(), r * 1.5), 0.8, [0.6, 0.05], [...a0, 0.7], [1, 1, 1, 0], 1.2); } if (Math.random() < 0.2) g.blast(core, 26, -14, true); }, () => g.scene.remove(orb)); },      // Ryo: the great taiji turns under them
  flood({ g, at, col, T }) { rain(g, T - 0.6, 4, (k) => { const dir = V(Math.cos(k * 1.57 + 0.5), 0, Math.sin(k * 1.57 + 0.5)), p = at.clone().addScaledVector(dir, -30), m = g.fx.crescent(col[0], k === 3 ? 48 : 36, k === 3 ? 16 : 10); m.rotation.y = Math.atan2(dir.x, dir.z); g.each(1.3, (time, dt, f) => { p.addScaledVector(dir, 46 * dt); m.position.copy(p).setY(k === 3 ? 3 : 2); m.visible = p.distanceTo(g.camPos()) > (k === 3 ? 13 : 10); m.userData.age(f); for (let j = 0; j < 6; j++) { const q = p.clone().add(V(-dir.z, 0, dir.x).multiplyScalar(rnd(14))); g.fx.trail(q.setY(Math.random() * 4), col, 2.4, 0.6); } g.blast(p.clone().setY(1), 5, 20, true); }, () => g.scene.remove(m)); }); },
  swarm({ g, t, col, shape, T }) { const flock = Array.from({ length: shape === 'clone' ? 12 : 26 }, (_, i) => ({ m: thing(g, CREATURES.has(shape) || shape === 'clone' ? shape : 'bird', col, 2.4), a: i * 0.9, h: 0.5 + (i % 7) * 0.9, r: 2 + (i % 5) * 1.6, s: 3 + (i % 4) })); flock.forEach((b) => b.m.position.set(t.pos.x + Math.cos(b.a) * b.r * 1.2, t.pos.y + b.h, t.pos.z + Math.sin(b.a) * b.r * 1.2)); g.each(T, (time, dt, f) => { flock.forEach((b) => { const a = b.a + time * b.s, r = b.r * (1.2 - f * 0.7); const p = V(t.pos.x + Math.cos(a) * r, t.pos.y + b.h, t.pos.z + Math.sin(a) * r); b.m.lookAt(p); b.m.position.copy(p); if (b.m.userData.tick) b.m.userData.tick(time); if (Math.random() < 0.3) g.fx.trail(p, col, 0.8, 0.3); }); }, () => flock.forEach((b) => g.scene.remove(b.m))); },
  quake({ g, c, at, col, shape, T }) {
    if (c.hero.style === 'sand') { shape = 'sandspike'; { const v = at.clone().sub(g.camPos()).setY(0).normalize(), off = V(-v.z, 0, v.x).multiplyScalar(5.5); avatar(g, 'sandhand', col, 5.5, T, (m, time, f) => { m.position.copy(at).add(off).setY(-4.5 + Math.min(1, f * 3) * 4.5); }); } g.each(T, () => { if (Math.random() < 0.3) sandSwirl(g, at.clone(), 4, 6, 10, 0.8); }); } rain(g, T - 0.2, 18, (k) => { const a = k * 2.4, r = 1 + (k % 6) * 1.5, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); columnAt(g, p, col, c.hero.style, 5 + (k % 4) * 2.2, 1.1 + (k % 3) * 0.45, shape === 'bolt' ? 'boulder' : shape); g.fx.shake = Math.max(g.fx.shake, 0.4); g.fx.decal(p, 2.4, 0x15120f, 14, 0.7); }); },      // beside the spikes, toward the side of the picture
  freeze({ g, c, t, at, col, T }) { rain(g, T * 0.7, 16, (k) => { const a = k * 2.4, r = 1.5 + (k % 5) * 1.7, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (c && flat(c.pos).distanceTo(p) < 4.2) return;      // not in front of the shot over the caster's shoulder
    g.fx.column(p, 5 + (k % 4) * 2.1, 1.2 + (k % 3) * 0.4, col[0], T - k * 0.1, 'cone', 0xd8f4ff); g.wreck(p.clone().setY(2), 3, 40); g.fx.dust(p, 4, 1.6); }); t.frozenT = Math.max(t.frozenT, T); g.after(T - 0.15, () => { g.fx.embers(t.center(), ['#ffffff', '#ffffff', '#bfe8ff'], 80, 22); }); },
  eclipse({ g, t, at, col, shape, T }) { if (CREATURES.has(shape)) THEMES.swarm({ g, t, col, shape, T }); const m = thing(g, shape === 'bolt' ? 'moon' : shape, col, 16); m.position.set(at.x, 14, at.z - 9); m.lookAt(g.camPos()); g.each(T, (time) => { m.position.y = 13 - time * 1.5; if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); rain(g, T - 0.3, 12, () => { const p = spot(at, 5); g.fx.beamLine(p.clone().setY(50), p, col[2], 1.6, 0.4); g.fx.burst(p.clone().setY(1), col, 26, 9, [1.4, 0.1], 0.5, 3); g.fx.ring(p.clone().setY(0.2), 0.3, 6, 0.4, col[0]); g.blast(p, 4, 26, true); }); },
  inferno({ g, at, col, T }) { rain(g, T - 0.2, 22, (k) => { const a = k * 2.4, r = (k % 7) * 1.7, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); g.fx.column(p, 11 + (k % 3) * 5, 1.5, col[0], 0.7, 'cyl'); g.fx.burst(p.clone().setY(1), col, 14, 8, [1.3, 0.2], 0.7, 9, 0.22); g.fx.embers(p, col, 16, 12); if (k % 3 === 0) { g.fx.explosion(p, 0.9); g.blast(p, 5, 30, true); } }); },
};

const lum = (h) => { const k = new THREE.Color(h); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b; };
const unpale = (col) => { if (lum(col[0]) <= 0.62) return col; const a = new THREE.Color(col[0]).lerp(new THREE.Color(col[2]), 0.4), L = 0.3 * a.r + 0.59 * a.g + 0.11 * a.b; if (L > 0.55) a.multiplyScalar(0.55 / L); return ['#' + a.getHexString(), col[1], col[2]]; };      // a colour this pale blooms to white and hides everyone: toward the hero's deep colour, and no brighter than mid
export function castSkill(g, c, slot) {
  const s = c.hero.skills[slot]; if (!s) return false;
  const t = c.foe, n = Math.max(1, Math.min(12, s.n || 1)), total = g.skillDmg(c, s), col = [...unpale(s.col || c.hero.fx)];
  if (c.hero.style === 'impact') { col[0] = '#ffb428'; col[1] = '#ffe08a'; col[2] = '#ff7a1a'; g.each(0.7, () => { for (const r of [true, false]) g.fx.trail(c.fig.hand(r), col, 0.9, 0.35); }); }      // Ivo was all white: gold, like the bands on his forearms
  col.hero = c.hero; col.dark = (DARKSTYLE.has(c.hero.style) || DARKNAME.test(s.name || '')) && !LIGHTNAME.test(s.name || '');      // a copy: these marks must not stick to the hero's shared colours      // a skill may have its own element's colours (data/skillcolors.json)
  const opts = (o = {}) => Object.assign({ stun: 26, kx: 4, ky: 2, heavy: false, fx: s.fx || [], skill: true }, o);
  c.face(t.pos); c.castId++;
  g.fx.style = c.hero.style; g.fx.big = (m) => (g.bigs ||= []).push(m);
  if (slot !== 'ult') { g.snd.cast(s.kind, { p: c.hero.pitch || 1 }); g.fx.gather(() => c.fig.hand(), col, 0.16); }
  g.fx.dust(c.pos, 3, 0.9);
  if (c.hero.style === 'kite' && slot !== 'ult') { const k = thing(g, 'kite', col, 3.4), rope = g.fx.tether('#f4f0e6', 0.05, 1.5); g.each(1.5, (time) => { k.position.copy(c.pos).add(V(Math.sin(c.yaw) * 1.2 + Math.cos(c.yaw) * 1.8, 3.6 + Math.sin(time * 3) * 0.3, Math.cos(c.yaw) * 1.2 - Math.sin(c.yaw) * 1.8)); k.lookAt(g.camPos()); rope.set(c.fig.hand(), k.position); }, () => g.scene.remove(k)); }
  (KINDS[s.kind] || KINDS.shot)({ g, c, t, s: Object.assign({ slot }, s), n, per: total / n, total, col, opts });
  if ((s.fx || []).includes('heal')) g.heal(c, c.hpMax * 0.08);
  if ((s.fx || []).includes('armor')) c.armor = Math.max(c.armor, 1.0);
  return true;
}
