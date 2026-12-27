// skills.js: the 3D form of every skill. Each attack skill of the 2D game has, in heroes.json, a "kind" (how it reaches the
// enemy), a "shape" (the thing it throws, summons, drops or raises: shapes.js), a hit count and side effects. A kind is
// staged here once; the shape, the hero's colours and the numbers make each hero's version its own.
// g is the game (game.js): g.fx, g.after, g.each, g.hit, g.blast, g.now, g.sky, g.impact. c casts, t is the target.
import * as THREE from 'three';
import { make, CREATURES, GROUND, sickle } from './shapes.js';
import { LINK, VERT } from './props.js';
import { hide, inkM } from './skinkit.js';
import { redye, isFire, isWet } from './energy.js';
import { RUSHM, RISEM, AREAM, STYLES } from './figure.js';
import { settle, tailOf, wake, escort, drop, raise, SLAM, slam, fill, bind, vanish, breath, lash, jab, aim, burstOf, streak, attract, fold, strings, powerUp, charge, cutPast, ambush, airOf, room, toCam } from './staging.js';
import { sphere, kiteSky, kiteDive, skyTaiji, risingCity, ooze, crowd, jetOf, meltdown, rainbow, giant, storm, eclipse, rubble, whirl, phalanx, clocks, mirrors, petals, sea, flood, behind, boom, lying, TALL, MID } from './disaster.js';      // what an ultimate calls down
import { OWN } from './own.js';      // a skill's own picture, for those that shared one
import { five, ENDS } from './last.js';      // the one thing an ultimate ends on, for the heroes who shared an ending
import { GEO } from './energy.js';
import { closeTo, offLens, endLens, hitLens, ultMoves } from './ult.js';      // what each thing does once it is made

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const ease = (f) => 1 - (1 - f) ** 3, rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const flat = (v) => v.clone().setY(0);
export { thing, avatar, links, limb, strikeAt, V, UP, rnd, ease, flat };
// the place r metres from the target at angle a, or the nearest one round them where no wall stands: a skill that sets the hero down beside someone who has their back to a house set them down in the house
const beside = (g, t, a, r) => { const at = (q) => V(t.pos.x + Math.cos(q) * r, t.pos.y, t.pos.z + Math.sin(q) * r); return at(a + ([0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, 3.1].find((o) => g.room(at(a + o))) || 0)); };
const NONE = {}, own = (c, s) => OWN[c.hero.id + '.' + s.slot] || NONE;      // what a skill draws in its own way (own.js): looks only, never a hit, a time or a step
const SKYBOLT = new Set(['bolt', 'light', 'prism', 'singularity', 'void', 'star']);       // styles whose strikes are bolts (moon, time and taiji strike with a column of light: their bolts were invisible until round 13, and read as lightning that is not theirs)
const SOLID = { rock: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], crystal: [0xbfe8ff, 'cone'], ice: [0xcfefff, 'cone'], bone: [0xe8e0d0, 'cone'], salt: [0xf0f0f0, 'box'], magma: [0x4a2a20, 'cone'], sand: [0xd9b877, 'cone'], thorns: [0x3a5a2a, 'cone'], spore: [0x6a8a4a, 'cone'], shield: [0x8a909c, 'box'] };
const DEFAULT = { shot: 'orb', summon: 'bird', strike: 'bolt', pillar: 'crystal', wave: 'wave', field: 'orb', hold: 'eye', pull: 'chain', airshot: 'orb' };
// sizes: hand-sized things (a bullet, a card, a dart) stay small; the heavy skills are massive and knock the stage down
const RAINBOW = ['#ff3030', '#ff9a20', '#ffe840', '#30ff60', '#3090ff', '#a040ff'];
const SMALL = new Set(['bullet', 'dart', 'needle', 'arrow', 'card', 'feather', 'petal', 'leaf', 'coin', 'note', 'bee', 'flask', 'bomb', 'shuriken', 'chain', 'bone']);
const DARKS = new Set(['gravity', 'singularity', 'void']), INKY = new Set(['shadow', 'void', 'ink', 'singularity', 'gravity']);
const NOAV = new Set(['orb', 'beam', 'blade', 'wave', 'bolt']);        // shown by other means than a big copy of the thing
// the hero's own version of a shape: gravity and void heroes throw black holes, lightning heroes throw real bolts
const sig = (shape, h, s) => (s && /after the bell/i.test(s.name || '') ? 'blade' : s && /vanguard/i.test(s.name || '') ? 'shield' : shape === 'orb' && DARKS.has(h.style) ? 'blackhole' : h.style === 'bolt' && (shape === 'dart' || shape === 'orb') ? 'bolt' : shape === 'puppet' && (h.style === 'smoke' || h.style === 'mimic') ? 'clone' : shape === 'mirror' && h.style === 'void' ? 'door' : h.style === 'time' && (shape === 'dart' || (shape === 'clock' && s && ['shot', 'strike', 'rush'].includes(s.kind))) ? 'clockhand' : shape === 'puppet' && s && /cradle/i.test(s.name || '') ? 'cradle' : shape === 'wave' && h.style === 'magnet' ? 'magnet' : shape === 'wave' && h.style === 'mech' ? 'fist' : h.style === 'sand' && shape === 'palm' ? 'sandhand' : h.style === 'sand' && shape === 'spear' ? 'sandspike' : h.style === 'taiji' && shape === 'disc' ? 'taiji' : shape);
// the thing a hero's ordinary blow throws or ends on, in their own version of it (a shadow hand, a taiji disc, a porcelain mask), as their skills have it
export const blowCol = (h) => Object.assign([...(h.meleeCol || h.fx)], { hero: h, name: '', dark: DARKSTYLE.has(h.style) });
export const blowThing = (h, shape, col) => { const m = make(sig(shape, h), col); if (col.dark) darken(m, col); return m; };
const shapeOf = (s, h) => sig(s.shape || DEFAULT[s.kind] || 'orb', h || {}, s);
const rgb = (hex) => new THREE.Color(hex).toArray();
const RUSH = { sword: 'ias', iai: 'ias', great: 'hss', twin: 'xs', spear: 'sps', kick: 'a3s', palm: 'pms', caster: 'pms', brawl: 'hbs', hammer: 'hss', fist: 'a1s', claw: 'xs', gun: 'a3s', throw: 'a1s', sweep: 'hss' };      // the pose a hero rushes in: a thrust, a kick, a palm, a shoulder
// things that stay joined to the hand while they fly: [line width, jaggedness, from the hand (1) or from where it was thrown (0)]
const TETHER = { kite: [0.03, 0, 1], ribbon: [0.1, 0, 1], vine: [0.2, 0, 1], web: [0.05, 0, 1], bullet: [0.05, 0, 0], bolt: [0.15, 0.36, 1] };      // (a palm, an arrow and a needle fly free: their lines read as laser beams)

// a thing made big keeps its shape but not its full glow: a halo sphere at three times the size is a white dome over
// the frame. Big things are also listed in g.bigs, so the frame can shrink one that sits on the lens or on a fighter
const dimHalo = (m, sc) => m.traverse((o) => { if (!o.material) return; if (o.material.blending === THREE.AdditiveBlending && o.geometry && o.geometry.type === 'SphereGeometry' && o.material.side !== THREE.BackSide) o.material.opacity *= Math.max(0.2, 1.2 / sc); else if (sc >= 6 && o.material.isMeshBasicMaterial && o.material.toneMapped === false && o.material.blending !== THREE.AdditiveBlending) o.material.color.multiplyScalar(0.6); });      // and a giant's glowing face (a mirror, a lantern) is toned down
// shadow, void and ink are drawn in true black: light added to a frame can only brighten it, so the dark skills' things are
// switched to ordinary blending in near-black, keeping a faint edge of the hero's colour (and lit eyes)
const DARKSTYLE = new Set(['shadow', 'void', 'ink']), DARKNAME = /black|shadow|dark|night|void|shade|ink|eclipse|lights out|null|unseen/i, LIGHTNAME = /light|sun|star|dawn/i;
const OWNDARK = new Set(['ink', 'door', 'blade', 'dart', 'palm', 'fist', 'eye', 'blackhole', 'spider', 'cradle', 'puppet', 'shuriken', 'clone', 'flame', 'smoke', 'orb', 'magnet']);      // these are already drawn dark for a dark skill (tinting turned Isa's ink red)
function darken(m, col) {
  if (OWNDARK.has(m.userData.shape)) return;
  const tint = new THREE.Color(col[0]);
  m.traverse((o) => {
    const mt = o.material; if (!mt || o.userData.ink) return;
    const b = mt.userData.beast; if (b) { b.uDark.value = 0.72; b.uRim.value.copy(tint).multiplyScalar(0.9); return; }      // an animal or an object: near-black, its rim in the hero's colour
    if (mt.userData.energy) { redye(mt, Object.assign([...col], { dark: true })); return; }
    if (!mt.color) return;
    if (mt.blending === THREE.AdditiveBlending) { mt.blending = THREE.NormalBlending; mt.color.set(0x07050c).lerp(tint, 0.14); mt.opacity = Math.min(0.88, mt.opacity * 1.6 + 0.2); }
    else if (mt.isMeshBasicMaterial) { if (!(o.geometry && o.geometry.type === 'SphereGeometry' && o.scale.x < 0.1)) mt.color.set(0x0a0710).lerp(tint, 0.18); }
    else if (mt.isMeshStandardMaterial) { mt.color.set(0x0c0a12); mt.emissive = tint.clone(); mt.emissiveIntensity = 0.35; }
  });
}
function fade(g, m, life, from = 1) { g.each(life, (time, dt, f) => { m.traverse((o) => { if (o.material) o.material.opacity = from * Math.min(1, (1 - f) / 0.4); }); }, () => g.scene.remove(m)); }      // solid for most of its life, then gone
// Dune: a ribbon of sand that spirals up round a point and falls back, in sand-coloured smoke (it reads on any floor)
const SANDY = ['#c9985a', '#d9b070', '#8a6234'], SANDS = Object.assign(['#c9985a', '#e8cf9a', '#8a6234'], { soft: true });
function sandSwirl(g, at, r = 1.6, h = 4, n = 70, life = 0.7) {      // a sand devil: bands of sand winding up, a cloud at its foot (it was a string of pale dots)
  if (n > 9) g.fx.column(at, h, r * 0.42, SANDS, life, 'cyl', 0, { flow: 'wind' });
  g.fx.puffball(at.clone().add(V(rnd(r * 0.5), 0.4, rnd(r * 0.5))), n > 9 ? 0.8 : 0.5, SANDY, life * 0.8, 1.2, n > 9 ? 3 : 1, { kind: 'puff' }); g.fx.burst(at.clone().setY(at.y + 0.5), SANDY, n > 9 ? 10 : 2, 5, [0.16, 0.05], 0.5, 3);
}
// a chain or a whip: real links (oval rings, every other one turned a quarter) or vertebrae, sagging a little between two
// moving ends. ends() returns [a, b], or [null] when it is over
const _b1 = new THREE.Vector3();
function links(g, life, ends, kind, col, thick = 1, bend = null) {      // bend(p, f, L) moves a link out of the straight line, f along it
  const bone = kind === 'bone', n = 40, def = bone ? VERT() : LINK(), mk = (m) => { const I = new THREE.InstancedMesh(def.geo, m, n); I.frustumCulled = false; I.count = 0; g.scene.add(I); return I; }, skin = mk(hide({ rim: col[0], rimk: 0.4 })), ink = mk(inkM(0.8)); skin.castShadow = true;
  const step = (bone ? 0.2 : 0.21) * thick * 1.15, sc = 1.15 * thick, M = new THREE.Matrix4(), p = V(), q0 = new THREE.Quaternion(), q = new THREE.Quaternion(), sz = V(), FWD = V(0, 0, 1);
  const hook = bone ? null : sickle(col); if (hook) { hook.scale.setScalar(3.4 * Math.sqrt(thick)); hook.visible = false; g.scene.add(hook); }      // Tarek's sickle on the end
  const place = () => { const [a, b] = ends(); if (!a) { skin.count = ink.count = 0; if (hook) hook.visible = false; return false; }
    const d = b.clone().sub(a), L = d.length(), u = d.clone().normalize(), k = Math.max(3, Math.min(n, Math.round(L / step))), gap = L / k / step; q0.setFromUnitVectors(bone ? FWD : UP, u);
    for (let i = 0; i < k; i++) { const f = (i + 0.5) / k; p.copy(a).addScaledVector(d, f); p.y -= Math.sin(f * Math.PI) * Math.min(0.5, L * 0.03); if (bend) { _b1.copy(a).addScaledVector(d, f + 0.02); bend(_b1, f + 0.02, L); bend(p, f, L); q0.setFromUnitVectors(bone ? FWD : UP, _b1.sub(p).normalize()); } q.copy(q0); if (!bone) q.multiply(_tw.setFromAxisAngle(UP, i % 2 ? 1.5708 : 0)); else q.multiply(_tw.setFromAxisAngle(FWD, Math.sin(i * 0.5) * 0.5)); const w = sc * (bone ? 1 + 0.25 * Math.sin(i * 1.7) : 1); sz.set(w, bone ? w : w * Math.max(1, gap), bone ? w * Math.max(1, gap) : w); M.compose(p, q, sz); skin.setMatrixAt(i, M); ink.setMatrixAt(i, M); }
    skin.count = ink.count = k; skin.instanceMatrix.needsUpdate = ink.instanceMatrix.needsUpdate = true;
    if (hook) { hook.visible = true; hook.position.copy(b); hook.lookAt(b.clone().add(d)); }
  };
  const gone = () => { for (const I of [skin, ink]) { g.scene.remove(I); I.dispose(); } if (hook) g.scene.remove(hook); }; place(); g.each(life, () => { if (place() === false) { gone(); return false; } }, gone);
}
const _tw = new THREE.Quaternion();
// lite: a coarser copy, for one of a swarm
function thing(g, shape, col, scale = 1, lite = false) {
  if (shape === 'clone' && col.hero) { const m = g.clone(col.hero, 'dash', col); g.scene.add(m); return m; }      // a copy of the hero, at the hero's own size
  const m = make(shape, col, lite); m.userData.fx = 1; m.scale.setScalar(scale); if (col.dark) darken(m, col); if (scale >= 1.5) { dimHalo(m, scale * 1.5); if (!lite || scale >= 2.4) (g.bigs ||= []).push(m); } g.scene.add(m); return m; }      // the closer skill camera: even a middling thing can sit on the lens
// a cut that goes through someone: the belly of the stroke crosses them. Centred on them it passed a good metre behind their back
export const through = (g, c, t, r, tilt, color, life, arc, turn = 0) => { const y = c.yaw + turn; g.fx.slash(t.center().addScaledVector(V(Math.sin(y), 0, Math.cos(y)), 0.75 - r), y, r, tilt, color, life, arc); };
// a stretched arm from the hand to what it throws, solid, in the hero's skin: Bando's rope arm
const ARMGEO = new THREE.CylinderGeometry(1, 0.8, 1, 14, 1, false), BANDGEO = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false), ARMINK = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide });
// it starts inside the hand and thickens toward the fist, closed at both ends, with the hero's band at the wrist (it was an open pipe with a dark mouth)
// after a step through the air the caster stands beyond them and cuts back toward the lens: the crescent stays on the caster's side of them
export const backcut = (g, c, t, r, tilt, color, life, arc, turn = 0) => { const y = c.yaw + turn; g.fx.slash(t.center().addScaledVector(V(Math.sin(y), 0, Math.cos(y)), -0.35 - r), y, r, tilt, color, life, arc); };
function limb(g, c, life, ends, r = 0.17) {
  const L0 = c.hero.look || {}, m = new THREE.Group(), arm = new THREE.Mesh(ARMGEO, new THREE.MeshToonMaterial({ color: L0.skin || '#c99a74' })), e = new THREE.Mesh(ARMGEO, ARMINK), band = new THREE.Mesh(BANDGEO, new THREE.MeshToonMaterial({ color: L0.trim || L0.cloth || c.hero.color })), e2 = new THREE.Mesh(BANDGEO, ARMINK); arm.castShadow = true; m.add(arm, e, band, e2); m.visible = false; g.scene.add(m);
  const put = () => { const [a, b] = ends(); if (!a) { g.scene.remove(m); return false; } const d = b.clone().sub(a), L = d.length() + 0.12, w = r * Math.max(0.75, 1.12 - L * 0.012); m.visible = L > 0.5; m.quaternion.setFromUnitVectors(UP, d.normalize()); m.position.copy(a).addScaledVector(d, -0.12); arm.position.y = e.position.y = L / 2; arm.scale.set(w, L, w); e.scale.set(w + 0.022, L + 0.03, w + 0.022); band.position.y = e2.position.y = L - 0.16; band.scale.set(w * 1.2, 0.2, w * 1.2); e2.scale.set(w * 1.2 + 0.022, 0.235, w * 1.2 + 0.022); };
  if (put() === false) return; g.each(life, put, () => { g.scene.remove(m); });
}
// a big copy of the skill's thing that goes with the body for a while: the bear with Brann, the tiger with Kova
// placed at once as well as each frame: timers wait out the hit-stop, and a thing not yet placed stands in the middle of the floor
const FLAT = new Set(['kite', 'door', 'taiji', 'mirror', 'card', 'paper', 'clock', 'palm', 'web', 'moon', 'sun']);
function avatar(g, shape, col, sc, life, place) { const m = thing(g, shape, col, sc); place(m, 0, 0); if (FLAT.has(shape)) m.lookAt(g.camPos()); g.each(life, (time, dt, f) => { place(m, time, f); if (FLAT.has(shape)) m.lookAt(g.camPos()); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; }
// black smoke where a shadow, void or ink hero's skill lands: light alone cannot draw dark
function ink(g, c, at, n = 18, size = 1.6) {      // drawn clouds of black with a lit rim, a little behind the place they mark (they were soft black fog over the hero). A skill of another element (Itsuki Awakened's steam, fire and wood) leaves none
  if (!INKY.has(c.hero.style) || c.noInk) return; const f0 = c.hero.fx, col = Object.assign([f0[0], f0[1], f0[2]], { dark: true }), off = at.clone().sub(g.cine && g.cine.wide ? endLens(g.cine).lens : g.camPos()).setY(0).normalize(), m = Math.max(2, Math.min(7, Math.round(n / 5)));
  for (let k = 0; k < m; k++) g.after(k * 0.02, () => g.fx.puffball(at.clone().addScaledVector(off, 0.5 + 0.3 * size).add(V(rnd(size), rnd(0.5) * size * 0.6, rnd(size))), 0.32 * size + 0.12, col, 0.5 + Math.random() * 0.25, 1.4, 1, { kind: 'puff' }));
}
// the body goes with the skill: a short dash toward (or away from) the target while it is cast, smashing what it passes
function lunge(g, c, dir, dist, dur, id) {
  const t0 = g.now;
  if (dist <= 0.2) return; const from = c.pos.clone(); if (dist > 2) for (const [y, w] of [[0.55, 0.12], [1.15, 0.2]]) g.fx.comet(() => (c.casting(id) && g.now - t0 < dur ? c.pos.clone().setY(c.pos.y + y) : null), w, airOf(c, c.hero.fx), 0.16, dur + 0.3);
  g.each(dur, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(from).addScaledVector(dir, dist * ease(f)); c.pos.y = y; if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1); g.wreck(c.center(), 1.8, 30); });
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
  const fx = g.fx, m = o.mesh, p = o.from.clone(), v = o.dir.clone().multiplyScalar(o.speed), ground = o.ground, sc = o.scale || 1, kind0 = m.userData.shape, animal = CREATURES.has(kind0), man = kind0 === 'clone', ghost = m.userData.ghost, tail = ghost || m.userData.notail ? null : tailOf(kind0, o.r, sc), energy = !!tail && tail[1] > 0.2;
  if (ground) { p.y = man ? 0 : 0.5 * sc; v.y = 0; v.setLength(o.speed); }
  m.position.copy(p); m.lookAt(p.clone().add(v));
  let done = false, nextW = 0.03;
  if (tail) fx.comet(() => (done ? null : p), tail[0], o.col, tail[1], o.life + 0.5);      // the tail: a full one behind fire and light, a thin streak behind steel, none on an animal (it hid Nami's shark)
  const end = (impact, hit) => {
    if (done) return; done = true;
    if (!impact) { g.scene.remove(m); fx.burst(p, o.col, 8, 8, [1.0, 0.05], 0.4); return; }
    fx.style = c.hero.style; if (ghost) { g.scene.remove(m); if (typeof ghost === 'function') ghost(p.clone(), hit, v.clone()); } else settle(g, m, { c, t, hit, p: p.clone(), v: v.clone(), col: o.col, sc });      // it bites and hangs on, sticks, breaks, grinds or bounces (staging.js)
    if (!ghost) { fx.burst(p, o.col, energy ? (o.big ? 30 : 16) : 8, o.big ? 12 : 8, [energy ? (o.big ? 1.1 : 0.8) : 0.4, 0.05], 0.36);      // solid things throw sparks, not a ball of light that hides them
    fx.star(p, energy ? (o.big ? 3.2 + sc : 2.4) : o.big ? 2.7 : 1.8, o.col, energy && o.big ? 0.22 : 0.13, 9);
    if (o.big) fx.remains(energy ? p.clone() : p.clone().addScaledVector(g.camDir(p), -1.1), o.col, (0.55 + sc * 0.3) * (energy ? 1 : animal ? 0.5 : 0.7));
    if (BITERS.has(kind0)) claws(g, p.clone(), v.clone(), o.col, sc);
    fx.embers(p, o.col, o.big ? 24 : 10); if (energy && o.big) fx.ring(p, 0.2, 1.2 * sc, 0.22, o.col[0], g.camDir(p), 0.06); }
    if (o.big) { fx.ring(p.clone().setY(0.2), 0.4, (energy ? 2.1 : 1.4) * sc, 0.4, o.col[0]); fx.crack(p.clone().setY(0), sc * 1.3); fx.dust(p.clone().setY(0), 6, 2); fx.shake = Math.max(fx.shake, 0.2); ink(g, c, p, 16, 1.6); }
    g.blast(p, o.big ? 1.6 + sc * 1.3 : Math.max(3.4, 2 + sc * 0.7), o.big ? 10 + sc * 11 : 18, true);      // a small thing still chips what is behind it
  };
  g.each(o.life, (time, dt) => {
    if (done) return false;
    if (o.homing && t.alive) { const want = t.center().sub(p); if (ground) want.y = 0; v.lerp(want.normalize().multiplyScalar(o.speed), Math.min(1, o.homing * dt)).setLength(o.speed); }
    p.addScaledVector(v, dt); if (ground) { p.y = (man ? 0 : 0.5 * sc) + Math.abs(Math.sin(time * 14)) * 0.15; const dz = t.alive ? Math.hypot(t.pos.x - p.x, t.pos.z - p.z) : 99; if (dz < 5) p.y += Math.sin(Math.min(1, (5 - dz) / 5) * Math.PI) * 0.7 * sc; }      // the last metres: a pounce
    m.position.copy(p); m.lookAt(p.clone().add(v));
    if (m.userData.tick) m.userData.tick(time);
    if (ghost) { /* it draws itself */ } else if (animal) { if (time >= nextW) { nextW = time + 0.06; fx.style = c.hero.style; wake(g, c, kind0, p, v, o.col, sc); } } else if (kind0 === 'bolt') fx.trail(p, o.col, 0.25, 0.15); else if (energy && Math.random() < 0.35) fx.trail(p, o.col, o.r * 0.8);      // what an animal kicks up: a bow wave, sparks, a burning floor
    if (ground && !ghost && Math.random() < 0.4) fx.dust(p.clone().setY(0.1), 1, 0.8);
    if (p.y < 0.12 && !man) { end(true); return false; }      // a clone runs on the floor: the floor is not what it hits
    if (g.stageHit(p, o.r)) { end(true); return false; }
    if (t.alive && p.distanceTo(t.center()) < o.r + 0.8) { const r = g.hit(c, t, o.dmg, o.opts, p); if (r !== 'miss') { end(true, true); return false; } }
  }, () => end(false));
  return m;
}
const CLEAN = new Set(['mirror', 'door', 'card', 'kite', 'chain']);      // these come down without a tail
const strikeAt = (g, c, at, col, style, big, shape, few = 1, draw = null) => {
  const fx = g.fx, tip = at.clone().setY(at.y + 16), obj = shape && !['bolt', 'beam', 'orb'].includes(shape), fall = big ? 0.32 : 0.24;
  let hush = false; if (draw) hush = draw({ at, big, fall, tip }) !== 'loud'; else if (obj) {      // the thing itself comes down, large, and stands where it landed (staging.js)
    drop(g, c, at, col, big, shape, fall, tip, few);
    if (!CREATURES.has(shape) && !CLEAN.has(shape)) { let dn = false; g.after(fall, () => { dn = true; }); fx.comet(() => (dn ? null : tip), big ? 0.9 : 0.6, col, 0.13, 1.2); }
  } else if (SKYBOLT.has(style) || shape === 'bolt') { fx.skybolt(at.clone().setY(at.y + 0.02), 17, big ? 1.6 : 0.85, col, big ? 0.6 : 0.36); if (big) { g.after(0.2, () => fx.skybolt(at.clone().add(V(rnd(0.9), 0.02, rnd(0.9))), 17, 0.8, col, 0.4)); for (let k = 0; k < 6; k++) g.after(0.12 + k * 0.08, () => { const a = Math.random() * 6.28, b = a + 1.2 + Math.random() * 1.6, q = (v, y) => at.clone().add(V(Math.cos(v) * 0.75, y, Math.sin(v) * 0.75)); fx.bolt(q(a, 0.3 + Math.random() * 0.8), q(b, 1.0 + Math.random() * 0.9), col[0], 0.1, 0.09, 0); }); } }      // drawn bolts; the great one is followed by a second stroke and by sparks that run over whoever it hit
  else fx.beamLine(at.clone().setY(40), at, col[0], big ? 2.8 : 1.6, 0.35, col[0]);
  g.after(obj ? fall - 0.01 : 0, () => {
    if (hush) { fx.style = c.hero.style; fx.embers(at, col, 14); fx.dust(at, 4, 1.6); fx.shake = Math.max(fx.shake, big ? 0.4 : 0.2); g.blast(at, big ? 9 : 5.5, big ? 70 : 34, true); return; }
    fx.style = shape === 'bolt' ? 'bolt' : c.hero.style; fx.star(at.clone().setY(at.y + (obj ? 0.5 : 0.9)), obj ? (big ? 4.2 : 2.8) : big ? 7 : 4.6, col, obj ? 0.16 : 0.24, 9); fx.remains(at.clone().setY(at.y + 0.6), col, (big ? 2.1 : 1.4) * (obj ? 0.6 : 1)); if (shape === 'bullet' || shape === 'bomb') fx.puffball(at.clone().setY(at.y + 1), 1.5, ['#ffb030', '#ffe0a0', '#ff5a10'], 0.5, 1.6, 5, { kind: 'blob', fire: true });
    fx.burst(at.clone().setY(at.y + 0.5), col, big ? 24 : 14, big ? 16 : 11, [1.2, 0.1], 0.5, 2.5);
    fx.embers(at, col, big ? 44 : 22); fx.ring(at.clone().setY(at.y + 0.15), 0.4, big ? 12 : 7, 0.4, col[0], UP, 0.12); fx.dust(at, fx.calm ? 3 : big ? 16 : 8, 2.6);
    fx.flash(at.clone().setY(at.y + 3), col[0], big ? 260 : 140, 0.3, 40); fx.decal(at, big ? 3.2 : 2.1, 0x15120f, 8, 0.42); fx.crack(at, big ? 6.2 : 3.8); ink(g, c, at.clone().setY(1), big ? 24 : 12, 2);
    fx.shake = Math.max(fx.shake, big ? 0.5 : 0.28); g.blast(at, big ? 9 : 5.5, big ? 70 : 34, true);
  });
};
const columnAt = (g, at, col, style, h, r, shape, draw = null) => {
  const fx = g.fx;
  if (style === 'sand') sandSwirl(g, at, r * 1.3, h * 0.55, h > 7 ? 70 : 5);
  const own = draw && draw() !== false; if (own) { /* the skill draws its own */ }
  else if (raise(g, at, col, h, r, shape)) { /* a vine, a flower, a hand, a bell: it comes up by itself (staging.js) */ }
  else if (['flame', 'bubble', 'wave', 'beam', 'tornado', 'bolt'].includes(shape)) { fx.column(at, h * (shape === 'tornado' ? 0.9 : 1.15), r * (shape === 'tornado' ? 0.7 : 1), col.dark ? col : col[0], 0.9, 'cyl', 0, { flow: { flame: 'flame', bubble: 'water', wave: isFire(style) ? 'flame' : 'water', tornado: 'wind' }[shape] }); fx.burst(at.clone().setY(1), col, 6, 9, [0.7, 0.1], 0.6, 6); }
  else if (shape && !['crystal', 'iceshard', 'boulder', 'bone', 'orb', 'vine'].includes(shape)) {       // the thing itself rises out of the floor
    const m = thing(g, shape, col, h * 0.62); m.position.copy(at); if (shape !== 'sandhand') aim(m, UP, g.camPos().sub(at).setY(0));      // a sand hand is built fingers up
    g.each(0.85, (time, dt, f) => { const up = Math.min(1, f * 6), dn = f > 0.75 ? (1 - f) / 0.25 : 1; m.position.y = at.y + (h * 0.6 * up - h * 0.3) * dn; if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m));
  } else { const [solid, shp] = shape === 'vine' ? [0x3a5a2a, 'cone'] : shape === 'boulder' ? [style === 'sand' ? 0xcfa564 : 0x8a7a66, 'box'] : shape === 'bone' ? [0xe8e0d0, 'cone'] : SOLID[style] || [0x30303a, 'cone']; (g.bigs ||= []).push(fx.column(at, h, r, col[0], 0.9, shp, solid)); }
  fx.dust(at, own ? 1 : 8, own ? 1.2 : 2); fx.embers(at, col, own ? 6 : 14, 9); if (style !== 'wind') fx.crack(at, r * 2.4 + 1); g.blast(at, r + 2.6, 32, true);      // what a skill draws itself had a white haze standing in front of it
};

function taijiEclipse(g, c, t, total, col, opts) {
  const W = thing(g, 'orb', ['#ffffff', '#ffffff', '#dfe4ff'], 2.4), B = thing(g, 'blackhole', ['#ffffff', '#ffffff', '#ffffff'], 1.3);
  g.each(1.05, (time, dt, f) => { const a = time * 9, r = 2.3 * (1 - f ** 5), m = t.center(); W.position.copy(m).add(V(Math.cos(a) * r, 0.6 + Math.sin(time * 6) * 0.3, Math.sin(a) * r)); B.position.copy(m).add(V(-Math.cos(a) * r, 0.6 - Math.sin(time * 6) * 0.3, -Math.sin(a) * r)); if (B.userData.tick) B.userData.tick(time); g.fx.trail(W.position, ['#ffffff', '#ffffff', '#ffffff'], 0.6, 0.3); ink(g, c, B.position, 2, 0.8); },
    () => { g.scene.remove(W); g.scene.remove(B); const m = t.center(); g.fx.burst(m, ['#ffffff', '#ffffff', '#e8ecff'], 30, 12, [1.2, 0.1], 0.4); for (let i = 0; i < 24; i++) g.fx.smoke.emit(m.clone(), V(rnd(6), rnd(4) + 1, rnd(6)), 0.8, [0.6, 1.6], [0.04, 0.03, 0.06, 0.9], [0.05, 0.04, 0.08, 0], 1.8, rnd(0.6)); g.fx.ring(m, 0.3, 6, 0.4, 0xffffff, g.camDir(m), 0.12); g.wreck(m, 4, 50); g.fx.shake = Math.max(g.fx.shake, 0.4); if (t.alive && c.dist(t) < 40) g.hit(c, t, total, opts({ kx: 6, ky: 6, stun: 40, heavy: true }), m); });
}
// where a skill set down 'ahead' lands: on the target up to 20 m off, else 20 m that way (it used to be always 7 m ahead, whoever stood where)
const aheadOf = (c, t) => c.pos.clone().addScaledVector(c.dirTo(t.pos), Math.min(20, c.dist(t)));
// what a ground blast kicks up all round, in the hero's own element: spikes of ice, slabs of rock, tongues of fire, jets of water
const LONG = new Set(['crystal', 'iceshard', 'dart', 'spear', 'needle', 'arrow']);      // seen end-on when turned to the camera, so these stand up instead
const SPIKY = { ice: [0xcfefff, 'cone'], crystal: [0xbfe8ff, 'cone'], glass: [0xdff4ff, 'cone'], salt: [0xf0f0f0, 'box'], rock: [0x8a7a66, 'box'], impact: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], shield: [0x8a909c, 'box'], bone: [0xe8e0d0, 'cone'], magma: [0x4a2a20, 'cone'], mech: [0x8a909c, 'box'], beast: [0x8a7a66, 'box'], gravity: [0x4a4458, 'box'], spore: [0x6a8a4a, 'cone'] };
function kick(g, c, at, col, r, wait = 0) {
  const st = c.hero.style, solid = SPIKY[st], n = solid ? 7 : 6, a0 = Math.random() * 6;
  g.after(wait, () => { for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283, q = V(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); if (q.distanceTo(g.camPos()) < 6) continue; g.fx.style = st; if (solid) g.fx.column(q, 1.2 + r * 0.12 + Math.random() * 0.8, 0.5, col[0], 0.7, solid[1], solid[0]); else if (st === 'bolt') g.fx.bolt(q, q.clone().add(V(rnd(0.8), 2 + Math.random() * 1.6, rnd(0.8))), col[0], 0.3, 0.16, 1); else if (isFire(st) || isWet(st) || st === 'smoke' || st === 'mimic') g.fx.column(q, 1.6 + r * 0.14 + Math.random(), 0.5, col.dark ? col : col[0], 0.6, 'cyl'); else for (const w of [1.2, -1.2]) g.fx.slash(q.clone().setY(0.7), a * -1 + 1.57 + rnd(0.4), 1.1 + Math.random() * 0.5, w, col.dark ? col : col[0], 0.36, 2.0); } });      // tongues of fire, jets of water, puffs of steam, twists of light
}
// and what a wave or a beam leaves along its path
function furrow(g, c, p, dir, col) {
  const st = c.hero.style, solid = SPIKY[st], q = V(p.x + rnd(0.7), 0, p.z + rnd(0.7)); if (q.distanceTo(g.camPos()) < 3.5) return; g.fx.style = st;
  if (solid) g.fx.column(q, 0.9 + Math.random() * 0.9, 0.36, col[0], 0.8, solid[1], solid[0]); else if (isFire(st)) g.fx.column(q, 1.2 + Math.random(), 0.4, col[0], 0.6, 'cyl'); else if (isWet(st)) g.fx.puffball(q.setY(0.3), 0.55, col, 0.35, 0.6, 2); else g.fx.dust(q, 1, 1);
}
const FLOCK = { bee: 14, bird: 5, bat: 7, butterfly: 8, fish: 6 };
const DRAWN = { shark: [4.2, 4.8], wolf: [2.4, 3], bird: [1.8, 2.6], slime: [1.4, 2.0], shield: [1.4, 1.7], palm: [1.8, 2.3], fist: [1.5, 1.9], skull: [1.8, 2.2], disc: [1.5, 2.0], shuriken: [1.5, 2.0], boulder: [2.0, 2.6], mirror: [1.8, 2.2], arrow: [2.2, 2.6], dart: [2.0, 2.4], needle: [1.9, 2.4] }, drawn = (shape, sc) => { const d = DRAWN[shape]; return d ? Math.max(d[0], Math.min(d[1], sc)) : sc; };
const JABS = new Set(['spear', 'fist', 'palm']);
export const KINDS = {
  shot({ g, c, t, s, n, per, col, opts }) {
    const O = own(c, s), fan = n <= 5, shape = shapeOf(s, c.hero), big = !SMALL.has(shape), sc = (s.scale || 1) * (big && shape !== 'bolt' ? 2.8 : 2.0);
    c.lock(0.34 + (fan ? 0 : n * 0.07), c.hero.weapon === 'bow' ? 'bowdraw' : 'm_shot'); if (O.start) O.start({ g, c, t, s, col });      // Yara draws her bow
    for (let i = 0; i < n; i++) g.after(0.12 + (fan ? 0 : i * 0.07), () => {
      if (!c.casting()) return;
      const from = c.fig.hand(), dir = t.center().sub(from).normalize();
      if (fan && n > 1) dir.applyAxisAngle(UP, (i - (n - 1) / 2) * 0.17);
      const C1 = O.tint ? O.tint(col, i) : col; g.fx.star(from, big ? 2.2 : 1.4, C1, 0.14, 11); g.fx.burst(from, C1, 5, 4, [0.4, 0.05], 0.25, 0.3);
      const pm = projectile(g, c, t, { mesh: O.mesh ? O.mesh({ g, c, t, s, col: C1, i, n, sc, from, dir }) : thing(g, shape, C1, drawn(shape, sc)), scale: sc, big, c, from, dir, speed: 34, r: 0.34 * sc, life: 2.4, homing: n > 1 ? 2 : 1, col: C1, dmg: per, ground: GROUND.has(shape), opts: opts({ kx: 5, ky: 1.5, stun: 24, heavy: n === 1 }) });
      if (shape === 'bullet') { const fl = thing(g, 'sun', ['#ffb040', '#ffe0a0', '#ff7a10'], 0.4); fl.position.copy(from).addScaledVector(dir, 0.4); fl.lookAt(g.camPos()); g.fx.flash(from, 0xffa040, 14, 0.1, 6); g.each(0.16, (time, dt, f) => { fl.scale.setScalar(0.4 * (1 - f * 0.7)); }, () => g.scene.remove(fl)); }
      if (O.fly && O.fly({ g, c, t, s, pm, i, n, from, dir, col: C1, sc })) return;
      if (shape === 'bolt') g.each(0.7, () => { if (!pm.parent) return false; if (Math.random() < 0.5) g.fx.bolt(c.fig.hand(), pm.position.clone(), col[0], 0.06, 0.16, 0); g.fx.bolt(pm.position.clone(), pm.position.clone().add(V(rnd(1.8), rnd(1.4), rnd(1.8))), col[0], 0.06, 0.13, 0); });      // forks off the bolt every frame: a bolt flying away from the camera is foreshortened, its forks are not
      if (shape === 'fist' && c.hero.id === 'bando') limb(g, c, 2.4, () => (pm.parent ? [c.fig.hand(), pm.position.clone().addScaledVector(dir, -0.3 * sc)] : [null]), 0.2);
      else if (shape === 'chain' || shape === 'bone') links(g, 2.4, () => (pm.parent ? [c.fig.hand(), pm.position.clone()] : [null]), shape, col);
      else if (TETHER[shape]) { const [w, jag, hand] = TETHER[shape], rope = g.fx.tether(col[0], w, 2.4, jag); g.each(2.4, () => { if (!pm.parent) { rope.t = Math.max(rope.t, rope.life - 0.3); return false; } rope.set(hand ? c.fig.hand() : from, pm.position); }); }
    });
  },
  airshot({ g, c, t, s, n, per, col, opts }) {                       // U in the air: thrown down at them, the caster hanging a moment
    c.lock(0.4, 'm_airshot'); c.vel.set(0, 3.5, 0);
    for (let i = 0; i < n; i++) g.after(0.08 + i * 0.09, () => {
      if (!c.casting()) return; c.vel.y = Math.max(c.vel.y, 1.5);
      const from = c.fig.hand(), dir = t.center().add(V(rnd(0.8), 0, rnd(0.8))).sub(from).normalize(), sc = (s.scale || 1) * 1.1;
      projectile(g, c, t, { mesh: thing(g, shapeOf(s, c.hero), col, drawn(shapeOf(s, c.hero), sc)), scale: sc, from, dir, speed: 44, r: 0.46, life: 1.8, homing: 1.5, col, dmg: per, opts: opts({ kx: 3, ky: 1, stun: 22 }) });
    });
  },
  rush({ g, c, t, s, n, per, col, opts }) {
    const O = own(c, s), dir = c.dirTo(t.pos), dist = Math.min(48, c.dist(t)), multi = n >= 4, shape = s.shape ? shapeOf(s, c.hero) : null;
    const dur = 0.14 + dist / 80, go = Math.max(0, dist - 1.5), start = c.pos.clone(), id = c.castId;
    c.lock(dur + (multi ? n * 0.075 + 0.2 : 0.22), 'm_rush'); c.armor = Math.max(c.armor, dur + 0.1);
    if (!O.rush || O.streak) streak(g, c, col, dur, id);
    const vault = /vault/i.test(s.name || ''), skewer = /skewer|lance/i.test(s.name || ''), pierce = shape === 'spear' && !vault && !skewer && !multi, [travel, arrive] = vault ? (c.hero.weapon === 'spear' ? ['vlt', 'vls'] : ['vfl', 'vls']) : RUSHM[c.hero.melee] || ['dash', RUSH[c.hero.melee] || 'a1s'], hits = (STYLES[c.hero.melee] || STYLES.fist).map((h) => h[1]);
    g.after(0.07, () => { if (c.casting(id)) c.pose(travel, 40); });
    let met = false, metAt = 0;
    const life = dur + (multi ? n * 0.075 + 0.2 : 0.22);
    const R = O.rush ? O.rush({ g, c, t, s, n, shape, col, dir, start, go, dur, life, id, met: () => met, multi }) || NONE : null, drew = !!R || (!vault && charge(g, c, t, s, shape, col, dir, start, go, dur, life, id)), whirl = shape === 'sword' && multi;
    if (shape && !drew && !NOAV.has(shape) && !SMALL.has(shape) && shape !== 'paper') {                 // the thing charges ahead of the body: a tiger, a bear, a fist, a shield, a spear
      const beast = CREATURES.has(shape), size = beast ? 2.6 : skewer ? 3.3 : pierce ? 2.9 : 2.3, foot = start.clone().addScaledVector(dir, go * 0.42), av = avatar(g, shape, col, size, life + (vault ? 0.12 : 0), (m, time) => {
        if (vault) { const f = Math.min(1, time / dur), lean = dir.clone().multiplyScalar(-0.62 + 1.35 * ease(f)).setY(1).normalize(), up = lean.clone().multiplyScalar(1.02 * size); m.position.copy(foot).add(up); m.lookAt(m.position.clone().sub(lean)); return; }      // the pole stands planted, point down, and swings over with them
        if (whirl) { const a = time * 19, d = V(Math.sin(a), 0, Math.cos(a)); m.position.copy(c.pos).addScaledVector(d, 0.85 * size).setY(c.pos.y + 1.15); aim(m, d, UP); return; }      // spun round with the body, not flown ahead of it
        if (skewer) { const on = met ? t.center() : c.pos.clone().addScaledVector(dir, 2.1).setY(c.pos.y + 1.15), up = dir.clone().setY(met ? Math.min(0.34, (time - metAt) * 2) : 0.06).normalize(); m.position.copy(on).addScaledVector(up, met ? -0.55 : 0); m.lookAt(m.position.clone().add(up)); m.rotateZ(time * 26); return; }      // whoever it meets stays on the point
        const lead = met ? 1.6 + (time - metAt) * 14 : 1.6; m.position.copy(c.pos).addScaledVector(dir, lead).setY(c.pos.y + (GROUND.has(shape) ? 0.95 : 1.3));
        m.lookAt(m.position.clone().add(dir)); if (met && time - metAt > 0.25) m.visible = false; if (beast) m.userData.bite = met ? 0.2 + 0.8 * Math.abs(Math.cos(time * 25)) : undefined;
      });
      if (whirl) g.fx.comet(() => (av.parent && c.casting(id) ? c.pos.clone().setY(c.pos.y + 1.15).addScaledVector(av.position.clone().sub(c.pos).setY(0).normalize(), size * 1.3) : null), 0.7, col, 0.2, life);
      if (skewer || pierce) g.fx.comet(() => (av.visible && av.parent ? av.position.clone().addScaledVector(dir, size * 0.5) : null), 0.5, col, 0.16, life + 0.3);
      if (shape === 'fist' && c.hero.id === 'bando') limb(g, c, life, () => (av.visible ? [c.fig.hand(), av.position.clone().addScaledVector(dir, -0.6)] : [null]), 0.24);
    }
    const meet = () => {
      met = true; metAt = g.now - t0; if (!multi && c.casting(id)) c.pose(arrive, 54);
      if (R) { if (R.meet) R.meet(); }
      if (pierce && !R) g.fx.cutLine(c.center().addScaledVector(dir, -1), t.center().addScaledVector(dir, 6.5), 0.42, col, 0.18);      // the thrust goes on far past them
      if (!R && !vault && !multi) cutPast(g, c, t, s, shape, col, dir, start);
      if (vault) { through(g, c, t, 2.3, 1.35, col, 0.3, 3); g.after(0.1, () => { if (c.casting(id)) { c.fig.unspin(); c.pose('vld', 44); g.fx.dust(c.pos, 8, 1.6); } }); }      // and he comes down with the blow
      if (!R || !R.quiet) { g.fx.star(t.center(), 3, col, 0.16, 9); g.fx.remains(t.center(), col, 0.7); ink(g, c, t.center()); } g.blast(t.center(), 4, 40, true);
      for (let k = 0; k < n; k++) g.after(k * 0.075, () => {
        if (!c.casting(id)) return;
        const last = k === n - 1;
        if (multi) { c.fig.unspin(); c.pose(last ? arrive : hits[k % 3], 40); }
        if (R) { if (R.hit) R.hit(k, last); } else if (multi && JABS.has(shape)) jab(g, t, shape, col, dir, k); else if (multi) through(g, c, t, 1.6, (k % 2 ? 1 : -1) * 0.9, col[0], 0.18, 2.4, k % 2 ? 0.4 : -0.4);      // a hundred thrusts are spears, a rain of palms is palms
        if (c.dist(t) < 4.4) g.hit(c, t, per, opts({ kx: last ? 10 : 0.6, ky: last ? 4.5 : 0.6, stun: last ? 34 : 22, heavy: last, down: last, small: true, noflash: true }));
      });
    };
    const t0 = g.now;
    g.each(dur, (time, dt, f) => {
      if (!c.casting(id)) return false;
      const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, go * ease(f)); c.pos.y = y; c.vel.set(0, 0, 0);
      g.wreck(c.center().addScaledVector(dir, 0.8), 2.4, 46);              // the body goes through what is in the way
      if (shape === 'bolt' && Math.random() < 0.35) g.fx.bolt(c.center().add(V(rnd(1.6), 1.2 + Math.random() * 1.5, rnd(1.6))), c.center().addScaledVector(dir, 1.2 + Math.random()).add(V(rnd(0.6), rnd(0.8), rnd(0.6))), col[0], 0.12, 0.22, 1);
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
      let gone = false; g.after(0.3, () => { gone = true; }); g.fx.comet(() => (gone ? null : m.position), 1.3, col, 0.14, 1); g.fx.star(at, 3.2, col, 0.16);
      g.fx.ring(at, 0.3, 2.2, 0.18, col[0], dir, 0.08); ink(g, c, at); g.fx.burst(at, col, 12, 12, [0.8, 0.1], 0.4, 0.5); g.fx.shake = Math.max(g.fx.shake, 0.3);
    });
  },
  rise({ g, c, t, s, n, per, col, opts }) {
    const O = own(c, s), shape = s.shape ? shapeOf(s, c.hero) : null, show = shape && !['orb', 'beam', 'blade', 'wave'].includes(shape);
    const id = c.castId, d = c.dist(t), dir = c.dirTo(t.pos), start = c.pos.clone(), step = Math.min(18, Math.max(0, d - 1.2)), run = 0.12 + Math.max(0, step - 8) * 0.009;      // it used to stand still if they were more than 10 m off
    const [crouch, up] = c.hero.style === 'impact' && shape === 'sun' ? ['upw', 'heel'] : RISEM[c.hero.melee] || ['upw', 'ups'];
    c.lock(0.48 + run, crouch); c.armor = Math.max(c.armor, 0.3);
    const t0 = g.now; for (const [y, w] of [[0.5, 0.08], [1.1, 0.13]]) g.fx.comet(() => (c.casting(id) && g.now - t0 < run + 0.5 ? c.pos.clone().setY(c.pos.y + y) : null), w, airOf(c, col), 0.2, run + 0.7);      // the run up, and the leap out of it
    g.each(run, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, step * f); c.pos.y = y; if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1); });
    g.after(run + 0.01, () => {
      if (!c.casting(id)) return;
      c.pose(up, up === 'flip' || up === 'rsl' ? 16 : 30); c.vel.set(0, 13.5, 0); c.onGround = false;
      const flock = show && ['leaf', 'petal', 'ribbon', 'feather', 'card', 'paper', 'note'].includes(shape); const R = O.rise ? O.rise({ g, c, t, s, n, col, dir, id }) || NONE : null; if (shape !== 'bolt' && !flock && !R) g.fx.column(c.pos.clone().addScaledVector(dir, 0.4), 7, show ? 0.8 : 1.0, col.dark ? col : col[0], show ? 0.5 : 0.6, 'cyl', 0, { open: true }); g.fx.dust(c.pos, 12, 1.8); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 6.5, 0.35, col[0]); g.wreck(c.pos.clone().setY(1), 2.8, 40);
      if (R) { /* the skill draws its own */ } else if (show && shape === 'bolt') for (let k = 0; k < 4; k++) g.after(k * 0.06, () => g.fx.bolt(c.center().add(V(rnd(3), 28, rnd(3))), c.center().add(V(rnd(0.5), 0.5, rnd(0.5))), col[0], 0.2, 0.26, 2));
      else if (show && ['leaf', 'petal', 'ribbon', 'feather', 'card', 'paper', 'note'].includes(shape)) for (let k = 0; k < 6; k++) avatar(g, shape, col, 0.5, 0.6, (m, time) => { const a = k * 1.047 + time * 9; m.position.copy(c.pos).add(V(Math.cos(a) * 1.1, 0.4 + k * 0.3 + time * 2, Math.sin(a) * 1.1)); });
      else if (show && shape !== 'kite') { const fly = ['bird', 'bat', 'butterfly'].includes(shape); avatar(g, shape, col, CREATURES.has(shape) ? 2.4 : 2.0, 0.6, (m, time) => { m.position.copy(c.pos).addScaledVector(dir, fly ? 0 : 0.9).setY(c.pos.y + (fly ? -0.2 : 0.6)); m.lookAt(m.position.clone().add(fly ? dir : dir.clone().add(V(0, 1.1, 0)))); }); }
      for (let k = 0; k < n; k++) g.after(k * 0.08, () => { if (c.casting(id) && c.dist(t) < 4.4) { if (R && R.hit) R.hit(k, k === n - 1); else through(g, c, t, 1.9, 1.4, col[0]); g.hit(c, t, per, opts({ kx: 0.4, ky: 13, stun: 46, launch: true, heavy: k === n - 1 })); } });
    });
  },
  dive({ g, c, t, total, col, opts }) {                              // I in the air: fall on them; the landing bursts
    const id = c.castId, to = flat(t.pos).add(c.dirTo(t.pos).multiplyScalar(-0.8)), from = c.pos.clone();
    c.lock(0.7, 'm_dive'); c.armor = Math.max(c.armor, 0.4);
    g.each(0.22, (time, dt, f) => { if (!c.casting(id)) return false; c.pos.lerpVectors(from, to, f * f); c.vel.set(0, -1, 0); }); { const t0 = g.now; g.fx.comet(() => (c.casting(id) && g.now - t0 < 0.24 ? c.center() : null), 0.9, col, 0.16, 0.5); }
    g.after(0.23, () => {
      if (!c.casting(id)) return; c.pos.y = 0; c.onGround = true; c.pose('gds', 50);
      const at = c.pos.clone(); g.fx.ring(at.clone().setY(0.2), 0.5, 10, 0.45, col[0], UP, 0.12); g.fx.star(at.clone().setY(0.8), 6, col, 0.22, 17); g.fx.remains(at.clone().addScaledVector(c.dirTo(t.pos), 1.0).addScaledVector(g.camDir(at).setY(0), -1.9).setY(0.6), col, 1.2); kick(g, c, at, col, 4.5); g.fx.dust(at, 20, 2.8); g.fx.embers(at, col, 34, 14); g.fx.crack(at, 6); ink(g, c, at, 24, 2.2);
      g.fx.flash(at.clone().setY(4), col[0], 90, 0.3, 40); g.fx.shake = Math.max(g.fx.shake, 0.5); g.blast(at, 10, 55, true);
      if (c.dist(t) < 8.5 && t.pos.y < 3) g.hit(c, t, total, opts({ kx: 9, ky: 6, stun: 40, heavy: true, down: true }), t.center());
    });
  },
  strike({ g, c, t, s, n, per, col, opts }) {
    const O = own(c, s);
    c.lock(c.hero.weapon === 'bow' ? 0.95 : 0.5, c.hero.weapon === 'bow' ? 'bowup' : 'm_strike');
    if (c.hero.weapon === 'bow') g.each(0.95, () => { const v = c.pos.clone().sub(g.camPos()).setY(0).normalize(); let sd = V(-v.z, 0, v.x); if (sd.dot(c.dirTo(t.pos)) < 0) sd.negate(); c.face(c.pos.clone().add(sd)); });      // side-on to the camera, not her back
    if (c.hero.weapon === 'bow') g.after(0.12, () => avatar(g, 'arrow', col, 3.4, 0.45, (m, time, f) => { m.position.copy(c.center()).add(V(0, 1 + f * 22, 0)); g.fx.trail(m.position, col, 0.5, 0.3); m.lookAt(m.position.clone().add(UP)); }));      // the arrow loosed straight up first
    if (c.hero.style === 'taiji' && shapeOf(s, c.hero) === 'orb') { taijiEclipse(g, c, t, per * n, col, opts); return; }      // Ryo: a white orb and a black orb close on them
    const at0 = (s.where === 'ahead' ? aheadOf(c, t) : t.pos.clone()).setY(0), shape = shapeOf(s, c.hero), late = !['bolt', 'beam', 'orb'].includes(shape) ? 0.15 : 0;
    g.fx.mark(at0.clone().setY(0.06), 5.2, col[0], 0.5 + n * 0.16);
    for (let i = 0; i < n; i++) g.after(0.42 + i * 0.16, () => {
      const at = i === 0 ? at0 : flat(t.pos).add(V(rnd(1.2), 0, rnd(1.2)));
      const last = i === n - 1; strikeAt(g, c, at, col, c.hero.style, last, shape, n > 2 ? 2 : 1, O.strike ? (q) => O.strike({ g, c, t, s, col, i, n, last, ...q }) : null);
      g.after(late ? (last ? 0.31 : 0.23) : 0, () => { if (flat(t.pos).distanceTo(at) < 5 && t.pos.y < 6) g.hit(c, t, per, opts({ kx: last ? 5 : 0.5, ky: last ? 5 : 1, stun: last ? 40 : 24, heavy: last }), at); });
    });
  },
  pillar({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_pillar'); const O = own(c, s);
    const m = Math.max(5, Math.min(8, n + 3)) + Math.min(5, Math.floor(c.dist(t) / 7)), from = c.pos.clone().addScaledVector(c.dirTo(t.pos), 2.2).setY(0), to = flat(t.pos), shape = shapeOf(s, c.hero);
    let hits = 0; if (shape === 'tornado' && !O.pillar) { const W = thing(g, 'tornado', [col[2], col[1], col[2]], 2), T = 0.14 + (m - 1) * 0.07; W.position.copy(from); g.each(T + 0.75, (time) => { const k = Math.min(1, Math.max(0, time - 0.08) / (T - 0.08)), e = Math.max(0, (time - T - 0.5) / 0.25); W.position.copy(from).lerp(to, k); W.scale.setScalar(Math.max(0.01, (2 + 2.6 * k) * (1 - e * e))); W.userData.tick(time); }, () => g.scene.remove(W)); }
    g.fx.dust(c.pos, 8); g.fx.shake = Math.max(g.fx.shake, 0.25); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 4, 0.3, col[0]);
    for (let i = 0; i < m; i++) g.after(0.14 + i * 0.07, () => {
      const last = i === m - 1;
      const at = s.where === 'target' ? to.clone().add(V(Math.cos(i * 2.4) * (last ? 0 : 1.8), 0, Math.sin(i * 2.4) * (last ? 0 : 1.8))) : from.clone().lerp(to, i / (m - 1));
      columnAt(g, at, col, c.hero.style, last ? 8.8 : 3.8 + i * 0.45, last ? 2.0 : 1.1, shape, O.pillar ? () => O.pillar({ g, c, t, s, col, at, i, m, last, from, to }) : null); if (last) ink(g, c, at.clone().setY(2), 26, 2.4);
      if (hits < 2 && flat(t.pos).distanceTo(at) < (last ? 4.6 : 3.2) && t.pos.y < 5) { hits++; g.hit(c, t, total / 2, opts({ kx: 1, ky: last ? 12 : 5, stun: 40, launch: last, heavy: true }), at); }
    });
  },
  wave({ g, c, t, s, n, total, col, opts }) {
    c.lock(c.fig.bladed ? 0.42 : 0.5, c.fig.bladed ? 'm_slashwave' : 'm_wave');
    const O = own(c, s), m = Math.min(n, 4), per = total / m, id = c.castId, shape = shapeOf(s, c.hero), rider = !['wave', 'blade', 'orb'].includes(shape) || c.hero.style === 'sand';
    lunge(g, c, c.dirTo(t.pos), Math.min(6, c.dist(t) - 3), 0.15, id);
    for (let k = 0; k < m; k++) g.after(0.14 + k * 0.22, () => {
      if (!c.casting(id) && k > 0) return;
      const dir = c.dirTo(t.pos), p = c.pos.clone().setY(0.1).addScaledVector(dir, 1.4), sc = (s.scale || 1) * (shape === 'tornado' ? 1.25 : 3.0);
      const W = O.wave ? O.wave({ g, c, t, s, col, k, m, dir, p, sc }) : null, mesh = W ? W.m : rider ? thing(g, c.hero.style === 'sand' ? 'dune' : shape, col, c.hero.style === 'sand' ? 3.4 : sc) : g.fx.crescent(col.dark ? col : col[0], 9 + k * 1.2, 4.2);
      mesh.rotation.y = Math.atan2(dir.x, dir.z); let hitDone = false, nextK = 0;
      if (c.fig.bladed && !O.wave) g.fx.slash(c.center().addScaledVector(dir, 0.3), c.yaw, 2.2, k % 2 ? -0.85 : 0.85, col[0], 0.22);
      g.each(1.9, (time, dt, f) => {
        p.addScaledVector(dir, 35 * dt); if (W) W.put(p, time, f, dt); else mesh.position.copy(p).setY(rider ? (shape === 'tornado' || c.hero.style === 'sand' ? 0 : GROUND.has(shape) ? 0.5 * sc : 1.2) : mesh.userData.face ? 1.55 : 1.3); if (mesh.userData.face) mesh.userData.face(); if (time > nextK && !W) { nextK = time + 0.06; furrow(g, c, p, dir, col); }
        if (W) { /* it moves itself */ } else if (rider) { if (mesh.userData.tick) mesh.userData.tick(time); } else { mesh.scale.setScalar(1 + f * 0.5); mesh.userData.age(f); }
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
      const O = own(c, s), mine = !!O.beam && O.beam({ g, c, t, s, a, b, dir, col, dur, id }) !== false, st = c.hero.style, prism = st === 'prism' && !mine, gas = mine ? null : shape === 'flame' || isFire(st) ? 'flame' : st === 'steam' ? 'steam' : st === 'ice' ? 'frost' : st === 'salt' ? 'salt' : null, whip = !mine && shape === 'ribbon', thread = !mine && shape === 'kite', ray = !gas && !whip && !thread && !mine;
      if (gas) breath(g, c, a, dir, col, dur, gas); else if (whip) lash(g, c, t, col, dur, isWet(st)); else if (thread) strings(g, c, t, col, dur);      // a breath of fire, a jet of steam, a whip of water, a kite's strings: only light is a beam
      const gate = ray && st === 'void' ? thing(g, 'door', col, 0.01) : null; if (gate) { gate.position.copy(a).setY(c.pos.y); gate.lookAt(gate.position.clone().add(dir.clone().setY(0))); g.each(dur + 0.12, (time, dt, f) => { const k = Math.min(1, time * 9) * (f > 0.85 ? (1 - f) / 0.15 : 1); gate.scale.setScalar(Math.max(0.01, 1.25 * k)); gate.position.copy(a).addScaledVector(dir, 0.35).setY(c.pos.y + 1.0 * k); gate.userData.tick(time); }, () => g.scene.remove(gate)); }      // the lance comes out of a gate
      if (ray && !prism) g.fx.beamLine(gate ? a.clone().addScaledVector(dir, 0.35) : a, b, col[0], 1.6, dur, col[0], { bare: !!gate }); g.fx.flash(a.clone().setY(a.y + 2.5), col[0], 40, dur, 30); g.fx.shake = Math.max(g.fx.shake, 0.4);
      lunge(g, c, dir.clone().setY(0).normalize().negate(), 1.3, dur, id);                       // the beam pushes the body back
      if (prism) {      // white light goes into a crystal and comes out in six colours: one slim beam, three beams high, straight and low, or a lance of all of them wound together
        const side = V(-dir.z, 0, dir.x), up = side.clone().cross(dir).normalize(), px = a.clone().addScaledVector(dir, 0.9), glass = thing(g, 'crystal', col, 1.1), kind = /split/i.test(s.name || '') ? 'split' : /lance/i.test(s.name || '') ? 'lance' : 'one'; if (up.y < 0) up.negate();
        glass.position.copy(px); aim(glass, UP, side); g.each(dur, (time) => { glass.rotation.y = time * 3; }, () => g.scene.remove(glass)); g.fx.beamLine(c.fig.hand(), px, '#ffffff', 0.5, dur, '#ffffff');
        RAINBOW.forEach((h, i) => {
          let p0, p1, w = 0.7;
          if (kind === 'split') { const j = Math.floor(i / 2) - 1, o = up.clone().multiplyScalar(((i % 2) - 0.5) * 0.36), d2 = dir.clone().addScaledVector(up, -j * 0.2).addScaledVector(side, j * 0.12).normalize(); p0 = px.clone().addScaledVector(o, 0.6); p1 = px.clone().addScaledVector(d2, 60).add(o); if (p1.y < 0.3) p1.copy(px).addScaledVector(d2, (px.y - 0.3) / Math.max(0.01, -d2.y)); w = 0.75; }
          else if (kind === 'lance') { const q = i / 6 * 6.283, at = (r, a2) => side.clone().multiplyScalar(Math.cos(a2) * r).addScaledVector(up, Math.sin(a2) * r); p0 = px.clone().add(at(0.42, q)); p1 = px.clone().addScaledVector(dir, 60).add(at(0.95, q + 2.7)); w = 1.05; }
          else { const o = side.clone().multiplyScalar((i - 2.5) * 0.05).addScaledVector(up, (2.5 - i) * 0.17); p0 = px.clone().addScaledVector(o, 0.4); p1 = b.clone().add(o.clone().multiplyScalar(5)); w = 0.6; }
          g.fx.beamLine(p0, p1, h, w, dur, h, { bare: kind === 'lance' });
        });
      }
      for (const w of [0, dur * 0.5]) g.after(w, () => { for (let k = 2; k < 95; k += 4) g.wreck(a.clone().addScaledVector(dir, k), 3.0, 55); });       // it cuts through whatever stands in its line
      if (ray && !['beam', 'wave', 'orb'].includes(shape)) for (let k = 0; k < 4; k++) g.after(k * dur / 4, () => avatar(g, shape, col, 2.2, 0.7, (o, time, f) => { o.position.copy(a).addScaledVector(dir, 2 + f * 40); o.lookAt(o.position.clone().add(dir)); }));
      if (ray) for (let k = 1; k < 5; k++) g.fx.ring(a.clone().addScaledVector(dir, k * 3), 0.3, 2 + k * 0.3, dur * 0.8, col[0], dir, 0.08);
      { const mouth = a.clone().addScaledVector(dir, 0.5), far = a.clone().addScaledVector(dir, Math.min(95, c.dist(t) + 0.6)); for (let k = 0; k * 0.1 < dur; k++) g.after(k * 0.1, () => { if (!c.casting(id)) return; if (ray) g.fx.star(mouth, prism ? 2.6 : 3, col, 0.14, 9); if (!whip && !thread && !mine) g.fx.puffball(far.clone().add(V(rnd(0.6), rnd(0.6), rnd(0.6))), 1.0, prism ? [RAINBOW[k % 6]] : col, 0.3, 1, 2); furrow(g, c, a.clone().addScaledVector(dir, 3 + k * 4).setY(0), dir, col); }); g.after(dur * 0.8, () => g.fx.remains(far, col, 1.3)); }      // a torn flash at its mouth, a boil where it strikes
      g.blast(a.clone().addScaledVector(dir, Math.min(95, c.dist(t))), 3.5, 22, true);
      for (let k = 0; k < m; k++) g.after(k * dur / m, () => {
        if (!c.casting(id)) return;
        const rel = t.center().sub(a), along = rel.dot(dir), off = rel.clone().addScaledVector(dir, -along).length();
        if (along > 0 && along < 95 && off < 3) g.hit(c, t, total / m, opts({ kx: 3, ky: 0.6, stun: 22, heavy: k === m - 1 }), t.center());
      });
    });
  },
  area({ g, c, t, s, n, total, col, opts }) {
    const O = own(c, s), m = Math.min(n, 4), R = 16, id = c.castId, shape = s.shape ? shapeOf(s, c.hero) : null;
    if (c.dist(t) > 4.5) lunge(g, c, c.dirTo(t.pos), Math.min(11, c.dist(t) - 3), 0.2, id);              // in among them first
    const [gather, burst] = shape === 'tornado' ? ['exw', 'spn'] : AREAM[c.hero.melee] || ['exw', 'exs'];
    c.lock(0.5 + m * 0.2, 'm_area'); c.pose(gather, 26); c.armor = Math.max(c.armor, 0.3); if (O.area ? O.slam : SLAM.has(shape) && !(shape === 'gear' && m > 1)) slam(g, c, shape, col, 0.2);      // the thing comes down with the blast
    for (let k = 0; k < m; k++) g.after(0.2 + k * 0.22, () => {
      if (!c.casting(id)) return;
      const at = c.pos.clone(); c.fig.unspin(); c.pose(burst, burst === 'spn' ? 30 : 54); if (O.area) O.area({ g, c, t, s, col, R, k, m, at, id }); else { if (k === 0) burstOf(g, c, shape || 'orb', col, R, 0.3 + m * 0.22, m === 1); ink(g, c, c.center(), 30, 2.6); } if (k < m - 1) g.after(0.12, () => { if (c.casting(id)) { c.fig.unspin(); c.pose(gather, 30); } });
      g.fx.crack(at, 4 + k, 12); if (!O.area) { g.fx.ring(at.clone().setY(at.y + 0.2), 0.6, R + k, 0.45, col[0], UP, 0.1); kick(g, c, at, col, 5 + k * 1.5); kick(g, c, at, col, 10 + k * 1.5, 0.09); } g.fx.embers(at, col, 30, 14); g.fx.dust(at, 12, 2.4);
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
    const O = own(c, s), F = O.fill ? O.fill({ g, c, t, s, col, R, follow, at, dur }) : fill(g, c, shape, col, R, follow); if (F) for (const q of F) q.put(0, at);      // a clock lying on the floor, a bed of flowers, hands reaching up (staging.js)
    const things = F ? [] : follow ? (shape === 'moon' ? [0, 1] : [0, 1, 2, 3]).map(() => thing(g, shape, col, (s.scale || 1) * (shape === 'moon' ? 2 : 1.3))) : [thing(g, shape, col, (s.scale || 1) * (SMALL.has(shape) ? 2 : 3))];
    let next = 0.3;
    things.forEach((o) => o.position.set(at.x, follow ? c.pos.y + 1.1 : 1.6, at.z));
    g.each(dur, (time) => {
      if (follow) { at.copy(c.pos).setY(0); rune.mesh.position.copy(at).setY(0.07); }
      if (F) for (const q of F) q.put(time, at);
      things.forEach((o, i) => {
        if (follow) { const a = time * 4.5 + i * Math.PI * 2 / things.length + (things.length === 2 ? 2.2 : 0.7), d = V(Math.cos(a), 0, Math.sin(a)), near = d.dot(toCam(g, at)), q = room(g, at, d, 2.75, 4.2); o.userData.s0 ??= o.scale.x; o.scale.setScalar(o.userData.s0 * (near > 0 ? 1 - 0.5 * near : 1)); o.position.set(at.x + d.x * q, c.pos.y + 1.2 - 0.85 * near, at.z + d.z * q); if (shape === 'moon' || shape === 'disc') { o.lookAt(g.camPos()); o.rotateZ(time * 7); } else o.rotation.y = -a; }
        else { o.position.set(at.x, 1.6 + Math.sin(time * 2.5) * 0.25, at.z); o.rotation.y = time * 1.5; }
        if (o.userData.tick) o.userData.tick(time);
      });
      for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28, r = R * Math.sqrt(Math.random()); g.fx.trail(V(at.x + Math.cos(a) * r, 0.2 + Math.random() * 2, at.z + Math.sin(a) * r), col, 0.26, 0.8); }
      if (time >= next) { next += 0.5; g.wreck(at.clone().setY(1), R, 18); if (!follow) g.fx.ring(at.clone().setY(0.2), 0.3, R, 0.4, col[0], UP, 0.05); if (flat(t.pos).distanceTo(at) < R && t.pos.y < 3.6) g.hit(c, t, total * 1.2 / ticks, opts({ kx: 0.4, ky: 0.4, stun: 14, soft: true }), t.center()); }
    }, () => { things.forEach((o) => g.scene.remove(o)); if (F) for (const q of F) if (q.m) g.scene.remove(q.m); });
  },
  summon({ g, c, t, s, n, total, col, opts }) {
    const shape = shapeOf(s, c.hero), clone = shape === 'clone', m = clone ? Math.max(4, Math.min(n + 2, 6)) : Math.min(Math.max(n, 2), 6), sc = (s.scale || 1) * (SMALL.has(shape) ? 1.5 : 2.1);
    c.lock(0.4 + m * 0.05, 'm_summon'); const O = own(c, s), Z = O.summon ? O.summon({ g, c, t, s, n, m, col, sc, id: c.castId }) || NONE : null; if (Z ? Z.flock : FLOCK[shape]) escort(g, c, t, shape, col, FLOCK[shape], sc * 0.8);
    for (let i = 0; i < m; i++) g.after(0.1 + i * 0.14, () => {
      const side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)).multiplyScalar((i % 2 ? 1 : -1) * (1 + i * 0.4));
      const from = c.pos.clone().add(side).setY(clone ? c.pos.y : c.pos.y + 1.4 + (i % 3) * 0.4);
      if (!Z) g.fx.burst(from, col, 12, 4, [0.8, 0.05], 0.35);
      projectile(g, c, t, { mesh: Z && Z.mesh ? Z.mesh(i) : thing(g, shape, col, shape === 'shark' ? drawn(shape, sc) : sc), scale: sc, big: !SMALL.has(shape), c, from, dir: c.dirTo(t.pos).add(side.multiplyScalar(0.3)).setY(clone ? 0 : 0.25).normalize(), speed: clone ? 16 : 24, r: clone ? 0.9 : 0.5 * sc, life: 3.8, homing: 4.5, ground: GROUND.has(shape) || clone, col, dmg: total / m, opts: opts({ kx: 2.5, ky: 1, stun: 22 }) });
    });
  },
  hold({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_hold');
    const shape = shapeOf(s, c.hero), B = { off: false }, O = own(c, s), cage = O.bind ? O.bind({ g, c, t, s, col, life: 1.5, B }) : bind(g, c, t, shape, col, 1.5, B);      // a bubble round them, script wound round them, a knife in their shadow (staging.js); null: a sign over their head
    g.fx.mark(t.pos.clone().setY(0.06), 2.0, col[0], 0.6);
    if (cage === null) { const mark = thing(g, shape, col, (s.scale || 1) * (LONG.has(shape) ? 1.7 : shape === 'eye' ? 1.7 : 3)), hi = shape === 'eye' ? 2.95 : 3.2; mark.position.copy(t.pos).setY(t.pos.y + hi); g.each(1.5, (time) => { mark.position.copy(t.pos).setY(t.pos.y + hi + Math.sin(time * 4) * 0.1); mark.lookAt(g.camPos()); if (LONG.has(mark.userData.shape)) mark.rotateX(-Math.PI / 2 + 0.25); if (mark.userData.tick) mark.userData.tick(time); }, () => g.scene.remove(mark)); }
    g.after(0.36, () => {
      g.wreck(t.center(), 2.5, 24);
      if (c.dist(t) > 70) { B.off = true; return; }
      const r = g.hit(c, t, total * 0.4, opts({ kx: 0, ky: 0, stun: 80, fx: [...new Set([...(opts().fx), 'stun'])] }), t.center());
      if (r !== 'hit') { B.off = true; return; }
      if (cage !== false) g.fx.column(t.pos.clone(), 4, 1.5, col.dark ? col : col[0], 1.7, 'cyl', 0, { open: true }); g.fx.star(t.center(), 2.8, col, 0.15, 9); g.wreck(t.center(), 3.5, 36); const m = Math.max(3, Math.min(n, 6));
      for (let k = 1; k <= m; k++) g.after(k * 0.3, () => { if (t.alive) { g.damage(c, t, total * 0.6 / m); g.fx.burst(t.center(), col, 10, 3, [0.8, 0.05], 0.4, 1); } });
    });
  },
  pull({ g, c, t, s, total, col, opts }) {
    const id = c.castId; c.lock(0.75, 'm_pull');
    g.after(0.15, () => {
      if (!c.casting(id) || c.dist(t) > 60) return;
      g.wreck(t.center().addScaledVector(c.dirTo(t.pos), 1.5), 3, 34);
      const shape = shapeOf(s, c.hero), O = own(c, s);
      if (O.pull) O.pull({ g, c, t, s, col });
      else if (shape === 'fist') { limb(g, c, 0.9, () => [c.fig.hand(), t.center()], 0.22); const head = thing(g, shape, col, 1.8); head.position.copy(t.center()); g.each(0.45, () => { head.position.copy(t.center()); head.lookAt(t.center().multiplyScalar(2).sub(c.center())); }, () => g.scene.remove(head)); }
      else if (shape === 'chain' || shape === 'bone') links(g, 0.9, () => [c.fig.hand(), t.center()], shape, col);      // the hook is on the chain already
      else if (shape === 'magnet') attract(g, c, t, col, 0.9);
      else fold(g, c, t, shape, col, 0.85);
      if (g.hit(c, t, total * 0.3, opts({ kx: 0, ky: 0, stun: 44 }), t.center()) !== 'hit') return;
      const from = t.pos.clone(), to = c.pos.clone().addScaledVector(c.dirTo(t.pos), 1.5);
      g.each(0.3, (time, dt, f) => { t.pos.lerpVectors(from, to, ease(f)); t.vel.set(0, 0, 0); g.fx.trail(t.center(), col, 1); g.wreck(t.center(), 1.8, 30); });
      g.after(0.36, () => { if (!c.casting(id)) return; c.pose('a4s', 30); through(g, c, t, 2.2, 1.2, col[0]); g.wreck(t.center(), 3, 40); g.hit(c, t, total * 0.7, opts({ kx: 10, ky: 4, stun: 36, heavy: true, down: true }), t.center()); });
    });
  },
  counter({ g, c, s, total, col }) {
    c.lock(0.95, 'brace');
    c.counter = { until: g.now + 0.9, total, cost: s.cost }; g.wreck(c.center(), 5.5, 30);
    const O = own(c, s); if (O.counter) { O.counter({ g, c, s, col, on: () => !!c.counter }); g.after(0.92, () => { if (c.counter) c.counter = null; }); return; }
    const shape = shapeOf(s, c.hero), bird = shape === 'bird', wall = shape === 'shield' && /phalanx/i.test(s.name || ''), n = bird ? 5 : wall ? 3 : 1, sc = bird ? 1.1 : wall ? 1.9 : shape === 'shuriken' ? 2.4 : 2.3, W = Array.from({ length: n }, () => thing(g, shape, col, sc));      // a wall of three shields, a great wheel, one tall shield, or crows circling low
    const put = (time) => { const on = !!c.counter, open = Math.min(1, time * 9 + 0.05); W.forEach((m, i) => { m.visible = on; if (bird) { const a = time * 5 + i * 1.2566, q = room(g, c.pos, V(Math.cos(a), 0, Math.sin(a)), 1.8, 4.4); m.position.copy(c.center()).add(V(Math.cos(a) * q, 0.3 + Math.sin(time * 4 + i * 2) * 0.5, Math.sin(a) * q)); m.rotation.set(0, -a, -0.35); } else { const a = c.yaw + (i - (n - 1) / 2) * 0.85, d = V(Math.sin(a), 0, Math.cos(a)); m.position.copy(c.center()).addScaledVector(d, shape === 'shuriken' ? 1.15 : 1.0).setY(c.pos.y + (wall ? 1.15 : 1.25)); m.rotation.set(0, a, shape === 'shuriken' ? time * 16 : 0); } m.scale.setScalar(sc * open); if (m.userData.tick && shape !== 'shuriken') m.userData.tick(time); }); };
    put(0); g.fx.ring(c.center(), 0.4, 2.6, 0.3, col[0], g.camDir(c.center()), 0.08);
    g.each(0.9, (time) => { put(time); if (c.counter) g.fx.trail(c.center().add(V(rnd(0.7), rnd(0.6), rnd(0.7))), col, 0.5); }, () => W.forEach((m) => g.scene.remove(m)));
    g.after(0.92, () => { if (c.counter) c.counter = null; });      // (it used to give back 60% of its energy price when nothing struck it; a skill has no price now)
  },
  blink({ g, c, t, s, n, total, col, opts }) {
    const id = c.castId, m = Math.min(n, 5), from = c.center(), shape = s.shape ? shapeOf(s, c.hero) : null, O = own(c, s); c.lock(0.5 + m * 0.07, 'dash'); c.invuln = Math.max(c.invuln, 0.25);
    if (O.gone) O.gone({ g, c, t, s, col, from }); else vanish(g, c, col, c.center(), false); c.fig.root.visible = false; g.wreck(c.center(), 3, 30);
    if (!O.gone && ['shadow', 'smoke', 'mimic', 'void'].includes(c.hero.style)) { const ghost = g.clone(c.hero, 'dash', col); ghost.position.copy(c.pos); ghost.rotation.y = c.yaw; g.scene.add(ghost); fade(g, ghost, 0.7, 0.85); }      // an afterimage left where they stood
    g.after(0.15, () => {
      c.fig.root.visible = true;
      if (!c.casting(id)) return;
      const way = c.dirTo(t.pos), e = toCam(g, t.pos), dir = V(e.z, 0, -e.x); if (dir.dot(way) < 0) dir.negate(); dir.multiplyScalar(0.9).addScaledVector(way, 0.6).normalize();      // behind them, but out to the side the camera has free: straight behind, nobody saw who it was
      if (!t.alive) dir.copy(way).negate(); else dir.copy(beside(g, t, Math.atan2(dir.z, dir.x), 1.4)).sub(t.pos).setY(0).normalize();      // nobody there (the open world): before the house the skill is aimed at, facing it, so that its wall is what is struck
      c.pos.copy(t.pos).addScaledVector(dir, 1.4); c.face(t.pos);
      if (O.come) O.come({ g, c, t, s, col, from, dir }); else vanish(g, c, col, c.center().addScaledVector(dir, 0.6), true); g.wreck(t.center(), 3.5, 40);
      for (let k = 0; k < m; k++) g.after(0.03 + k * 0.07, () => { if (!c.casting(id)) return; const last = k === m - 1; c.pose(last ? 'a4s' : ['s1s', 's2s', 's3s'][k % 3], 30); if (O.blow) O.blow({ g, c, t, s, col, k, m, last, from }); else if (!ambush(g, c, t, s, shape, col, k, m, from)) { const cross = c.hero.weapon === 'katana' && shape === 'blade'; backcut(g, c, t, c.hero.weapon === 'greatsword' ? 2.6 : 2.1, c.hero.weapon === 'greatsword' ? 1.3 : -0.9, col[0], 0.26, 2.8, -0.2); if (cross) backcut(g, c, t, 2.1, 0.9, col[0], 0.26, 2.8, 0.2); } if (c.dist(t) < 3.4) g.hit(c, t, total / m, opts({ kx: last ? 8 : 0.4, ky: last ? 4 : 0.6, stun: last ? 34 : 22, heavy: last, down: last })); });
    });
  },
  buff({ g, c, t, s, col }) {
    c.lock(0.5, 'm_buff'); const O = own(c, s);
    const awaken = s.slot === 'awaken', secs = awaken ? 15 : s.slot === 'mode' ? 10 : 0, u = c.hero.ult && c.hero.ult.shape;
    if (secs) c.buff = { until: g.now + secs, dmg: awaken ? 1.4 : 1.3, armor: awaken }; g.fx.embers(c.pos, col, 26, 9); g.fx.dust(c.pos, 8, 1.8); if (!O.power) g.fx.star(c.center(), awaken ? 5 : 3.6, col, 0.2, 13);
    if (O.power) O.power({ g, c, t, s, col }); else powerUp(g, c, s, c.hero.style === 'mimic' ? 'clone' : s.shape ? shapeOf(s, c.hero) : c.hero.style === 'void' ? 'door' : c.hero.style === 'prism' ? 'crystal' : sig(u || 'star', c.hero), col, secs, awaken); g.blast(c.pos.clone().setY(1), 5, 40, true);
    if (!secs) g.heal(c, c.hpMax * 0.12);
  },
  // The ultimate, in three beats. 1: the day goes out in the hero's colour, a close-up, runes on the floor and in the sky.
  // 2: the hero's own disaster (THEMES, from data/looks.json), seen from high and wide. 3: one white frame, the great
  // blast, three shockwaves, every pillar thrown down, and the day comes back. 47% of the target's health.
  ult({ g, c, t, s, col }) {
    const total = t.hpMax * 0.47, theme = (c.hero.ult && c.hero.ult.theme) || 'storm', shape = (c.hero.ult && c.hero.ult.shape) || 'bolt', T1 = 1.25, T2 = 2.6, a0 = rgb(col[0]), a2 = rgb(col[2]);
    c.lock(T1 + T2 + 0.5, 'm_ult'); c.invuln = Math.max(c.invuln, T1 + T2 + 0.5);
    g.cine = { who: c, cast: c, foe: t, t0: g.now, until: g.now + T1, name: s.name }; g.sky(1, c.hero.color); g.bars(true); g.fx.calm = true;
    g.banner(s.name, c.hero.name, c.hero.color, 'assets/heroes/ult_' + c.hero.id + '.png');
    g.snd.play('ult'); g.snd.duck(T1 + T2 + 0.9, 0.3);
    for (let k = 0; k < 4; k++) g.after(k * 0.25, () => g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 3.2, 0.4, 0.5, col[0], UP, 0.05));      // rings closing in on the caster (a light column here filled the close-up with white)
    g.each(T1, () => { for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 5, at0 = c.center().add(V(Math.cos(a) * r, rnd(2), Math.sin(a) * r)); if (at0.distanceTo(g.camPos()) < 3.4) continue; g.fx.glow.emit(at0, V(-Math.cos(a) * r * 2, 1, -Math.sin(a) * r * 2), 0.45, [0.5, 0.05], [...a0, 0.5], [...a2, 0], 0.5); } });
    g.after(T1, () => {
      g.cine = { who: t, cast: c, foe: t, t0: g.now, until: g.now + T2 + 0.6, wide: true, high: true, shot: shape === 'arrow' ? 'line' : TALL.has(theme) ? 'tall' : MID.has(theme) ? 'mid' : 'high', gap: closeTo(c, theme) };
      g.snd.play('ultsky');
      const landed = c.dist(t) < 130 && t.alive && t.invuln <= 0, blocked = landed && t.guarding() ? 0.5 : 1, at = flat(t.pos), hits = 12;
      if (landed) { t.stunT = Math.max(t.stunT, T2 + 0.2); t.state = 'hurt'; t.vel.set(0, 0, 0); }
      const was = new Set(g.scene.children);
      (THEMES[theme] || THEMES.storm)({ g, c, t, at, col, shape: sig(shape, c.hero), T: T2 });
      if (theme === 'slashes' && shape === 'moon') behind(g, 'moon', col, 8, T2, at, 7.6, 13);
      if (theme === 'freeze' && CREATURES.has(shape)) { const e = endLens(g.cine).lens, a1 = Math.atan2(at.z - e.z, at.x - e.x), pt = (time) => { const a = a1 + 1.25 * Math.sin(time * 1.9 - 1.2); return V(at.x + Math.cos(a) * 5.6, 4.7 + Math.sin(time * 2) * 0.5, at.z + Math.sin(a) * 5.6); }; avatar(g, shape, col, 5.0, T2, (m, time) => { const q = pt(time); m.position.copy(q); aim(m, pt(time + 0.05).sub(q).normalize(), UP); }); }      // Isolde's bird sweeps to and fro behind the ice (it wheeled over the top of the picture)
      for (let k = 0; k < hits; k++) g.after(0.25 + k * (T2 - 0.4) / hits, () => { if (landed && t.alive && g.phase === 'fight') { g.damage(c, t, total * blocked / hits, true); g.snd.play('heavy', { gap: 0.1, g: 0.7 }); g.fx.hitSpark(t.center(), col, k % 3 === 0); t.stunT = Math.max(t.stunT, 0.5); } });
      // for the last blow the hero goes in: it lands on them, and the two of them fill the picture (they used to stand seven metres apart in it)
      g.after(T2 - 0.5, () => { const gap = closeTo(c, theme), far = c.dist(t), way = c.dirTo(t.pos).setY(0).normalize(); if (far > gap + 0.2 && far < 40 && c.state === 'cast') { const from = c.pos.clone(), y = from.y; g.each(0.44, (time, dt, f) => { if (c.state !== 'cast') return false; c.pos.copy(from).addScaledVector(way, (far - gap) * ease(f)).setY(y); c.face(t.pos); if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1); }); } });
      g.after(T2, () => {                                              // the last beat
        if (ENDS[c.hero.id]) for (const o of [...g.scene.children]) if (o.userData.fx && !was.has(o)) g.scene.remove(o);      // the floor is cleared for the one thing it ends on: the storm before it stood in front of it
        const p = flat(t.pos); g.negative(80); g.after(0.08, () => g.impact('#ffffff', 60));
        g.snd.play('bigboom');
        const own = ENDS[c.hero.id] || (theme === 'giant' ? LAST.giant : null) || FINALE[c.hero.style === 'prism' || c.hero.style === 'taiji' ? c.hero.style : shape] || LAST[theme]; if (own) own(g, c, t, p, col, shape === 'bolt' || shape === 'beam' ? 'star' : sig(shape, c.hero));
        else { const bs = shape === 'bolt' || shape === 'beam' ? 'star' : sig(shape, c.hero), cl = bs === 'clone', big = thing(g, bs, col, 2); big.position.copy(p).setY(cl ? 0 : 3); if (cl) big.position.add(V(-c.dirTo(t.pos).z, 0, c.dirTo(t.pos).x).multiplyScalar(4.5)); big.lookAt(cl ? g.camPos().setY(0) : g.camPos()); g.each(1.1, (time, dt, f) => { if (cl) { big.scale.setScalar(2.6 + 1.4 * ease(f)); } else { big.scale.setScalar(6 + 18 * ease(f)); big.position.y = 5 + f * 5; } if (big.userData.tick) big.userData.tick(time); big.traverse((o) => { if (o.material && o.material.transparent !== undefined) { o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity, 1 - f ** 3); } }); }, () => g.scene.remove(big)); }
        boom(g, c, p, col, !!ENDS[c.hero.id] || theme === 'giant' || shape === 'shield'); for (let k = 0; k < 12; k++) g.fx.smoke.emit(p.clone().add(V(rnd(6), 0.5, rnd(6))), V(rnd(5), 1 + Math.random() * 2, rnd(5)), 1.6 + Math.random(), [2, 5], [0.2, 0.2, 0.22, 0.6], [0.3, 0.3, 0.32, 0], 1.2, rnd(0.5));
        g.fx.ring(p.clone().setY(0.25), 1, 6, 0.5, col[0], UP, 0.05);
        g.fx.burst(p.clone().setY(2), col, 40, 26, [0.8, 0.1], 0.7, 4, 0.16); g.fx.embers(p, col, 110, 28); g.fx.decal(p, 9, 0x100d0a, 20, 0.6); g.fx.crack(p, 12, 25);
        g.fx.flash(p.clone().setY(8), col[0], 90, 0.4, 60); g.fx.shake = 1.2; g.blast(p, 36, 150, true); if (!ENDS[c.hero.id]) ink(g, c, p.clone().setY(2), 60, 4);
        if (landed && t.alive) t.launch(c.dirTo(t.pos).multiplyScalar(10).setY(11));
        g.after(0.5, () => { g.sky(0); g.bars(false); g.fx.calm = false; });
      });
    });
  },
};

// the last beat by the kind of disaster (2026-12-22): 47 heroes used to end on the same tall light column with their sign
// over it. Each kind now ends in its own shape; the hero's sign is in most of them, but never as a column. The eighteen heroes
// of the swarm, the slashes, the barrage and Sen's held breath each end on one great thing of their own (last.js)
const around = (p, n, r, y = 0, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832 + turn; return p.clone().add(V(Math.cos(a) * r, y, Math.sin(a) * r)); });
const grow = (g, shape, col, size, life, place) => { const m = thing(g, shape, col, 0.01); place(m, 0); g.each(life, (time, dt, f) => { m.scale.setScalar(Math.max(0.01, size * ease(Math.min(1, f * 3)) * (f > 0.75 ? (1 - f) / 0.25 : 1))); place(m, f); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; };
// nothing big springs up beside the caster, on the lens of any shot of the ultimate, or between it and the one who is hit (ult.js: a petal four metres wide filled half of Ume's picture)
const open = (g, c, t, q, r = 2.2) => offLens(g.cine, q, r);
const LAST = {
  storm(g, c, t, p, col) { for (let w = 0; w < 3; w++) g.after(w * 0.16, () => around(p, 3 + w, 4 + w * 4, 0, w).forEach((q) => { g.fx.bolt(q.clone().add(V(rnd(5), 40, rnd(5))), q, col[0], 0.4, 0.4, 2); g.fx.ring(q.clone().setY(0.2), 0.3, 5, 0.5, col[0], UP, 0.1); })); g.fx.bolt(p.clone().setY(60), p, col[0], 0.8, 1.0, 5); },
  freeze(g, c, t, p, col) { [[7, 2.2, 8], [11, 5.4, 6], [15, 9, 4]].forEach(([n, r, h], w) => g.after(w * 0.08, () => around(p, n, r, 0, w).filter((q) => open(g, c, t, q, 3)).forEach((q) => g.fx.column(q, h * (0.8 + Math.random() * 0.5), 1.1, col[0], 1.0, 'cone', 0xd8f4ff)))); g.fx.column(p, 13, 2.2, col[0], 1.1, 'cone', 0xeefaff); g.after(0.75, () => g.fx.embers(p.clone().setY(3), ['#ffffff', '#dff4ff', '#9fd8ff'], 120, 26)); },
  quake(g, c, t, p, col, shape) { for (let w = 0; w < 4; w++) g.after(w * 0.11, () => { around(p, 6 + w * 3, 2 + w * 3.4, 0, w * 0.5).filter((q) => open(g, c, t, q, shape === 'petal' ? 4.5 : 3)).forEach((q) => columnAt(g, q, col, c.hero.style, (shape === 'petal' ? 5 : 7.5) - w * (shape === 'petal' ? 0.6 : 1.3), 1.5, shape === 'star' ? 'boulder' : shape)); g.fx.shake = 1.1; }); },
  meteor(g, c, t, p, col, shape) { grow(g, shape === 'star' ? 'boulder' : shape, col, 7, 1.0, (m, f) => { m.position.copy(p).add(V(5, 14, -5).multiplyScalar((1 - Math.min(1, f * 5)))).setY(1.5 + 14 * (1 - Math.min(1, f * 5))); m.lookAt(p); }); g.after(0.18, () => around(p, 9, 5).forEach((q, k) => g.after(k * 0.03, () => { g.fx.explosion(q.setY(0.6), 1.5); g.fx.embers(q, col, 26, 20); }))); },
  vortex(g, c, t, p, col, shape) { if (shape === 'tornado') { for (let k = 0; k < 3; k++) grow(g, 'tornado', col, k ? 5 : 9, 1.05, (m, f) => { const a = k * 2.1 + f * 5; m.position.copy(p).add(V(Math.cos(a) * (k ? 7 : 0), 0, Math.sin(a) * (k ? 7 : 0))); }); return; } const o = thing(g, DARKS.has(c.hero.style) ? 'blackhole' : 'orb', col, 1), y = p.clone().setY(4.5); o.position.copy(y); g.each(0.95, (time, dt, f) => { o.scale.setScalar(f < 0.55 ? 1 + 9 * ease(f / 0.55) : Math.max(0.05, 10 * (1 - (f - 0.55) / 0.45) ** 2)); if (o.userData.tick) o.userData.tick(time); for (let k = 0; k < 4; k++) { const a = Math.random() * 6.28, r = 5 + Math.random() * 9; g.fx.trail(y.clone().add(V(Math.cos(a) * r, rnd(3), Math.sin(a) * r)), col, 1.4, 0.4); } }, () => g.scene.remove(o)); for (let k = 0; k < 3; k++) g.after(0.1 + k * 0.12, () => g.fx.ring(y, 13 - k * 2, 1, 0.45, col[0], V(rnd(0.5), 1, rnd(0.5)).normalize(), 0.12)); g.after(0.55, () => g.fx.ring(y, 1, 30, 0.6, col[1], UP, 0.12)); },
  inferno(g, c, t, p, col) { for (let k = 0; k < 18; k++) g.after(k * 0.035, () => { const a = k * 0.7, r = 1.5 + k * 0.62, q = p.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (!open(g, c, t, q, 3)) return; if (c.hero.style === 'steam') g.fx.column(q, 7, 1.4, col[0], 0.6, 'cyl'); else g.fx.column(q, 11 - k * 0.4, 1.6, col[0], 0.7, k % 3 ? 'cyl' : 'cone', 0x3a2420); g.fx.explosion(q.clone().setY(0.8), 0.9); g.fx.embers(q, col, 24, 18); }); },
  giant(g, c, t, p, col) { const l = endLens(g.cine).lens.sub(p).setY(0).normalize(); around(p, 14, 6.4).filter((q) => q.clone().sub(p).setY(0).normalize().dot(l) < 0.1).forEach((q, k) => g.after(0.04 + (k % 5) * 0.03, () => { g.fx.column(q, 1.3 + (k % 3) * 0.8, 0.75, col[0], 0.8, 'cone', 0x8a8478); g.fx.dust(q, 6, 2.6); })); },      // the giant itself has just landed and stands there (disaster.js)
  timestop(g, c, t, p, col) { g.fx.shards(p.clone().setY(0.35), 18, 2.4, 0xf4ead0, col); g.fx.star(p.clone().setY(2), 9, col, 0.4, 12); },
  flood(g, c, t, p, col, shape) { if (shape === 'shield') { const m = thing(g, 'shield', col, 8), y0 = 4; m.position.copy(p).setY(18); g.each(1.05, (time, dt, f) => { const k = Math.min(1, time / 0.14); m.position.copy(p).setY(18 + (y0 - 18) * k * k); m.rotation.set(0, Math.atan2(g.camPos().x - p.x, g.camPos().z - p.z) + 0.35, 0); m.scale.setScalar(Math.max(0.01, 8 * (f > 0.85 ? (1 - f) / 0.15 : 1))); }, () => g.scene.remove(m)); g.after(0.14, () => { g.fx.shards(p.clone().setY(0.5), 16, 2.2, 0x8a8478, col, true); g.fx.embers(p, ['#ffffff', '#ffe2a0', '#ff9a30'], 60, 20); g.fx.dust(p, 16, 3); }); return; } around(p, 8, 5).concat(around(p, 12, 10, 0, 0.3)).filter((q) => open(g, c, t, q, 2.6)).forEach((q, k) => g.after((k > 7 ? 0.16 : 0) + (k % 4) * 0.02, () => { g.fx.column(q, k > 7 ? 7 : 12, 1.4, col[0], 0.8, 'cyl', 0x9fe0ff); g.fx.burst(q.clone().setY(k > 7 ? 6 : 10), col, 14, 9, [1.4, 0.1], 0.7, 2); })); },
  eclipse(g, c, t, p, col, shape) { const y = p.clone().setY(6.5), o = thing(g, 'blackhole', col, 7); o.position.copy(y); g.each(1.05, (time, dt, f) => { o.scale.setScalar(7 * (1 + 0.25 * ease(f)) * (f > 0.8 ? (1 - f) / 0.2 + 0.01 : 1)); if (o.userData.tick) o.userData.tick(time); }, () => g.scene.remove(o)); },
};

// the last beat of an ultimate, for heroes whose sign over a column read as a plain column (round 21)
const FINALE = {
  prism(g, c, t, p, col) {      // Lux: six coloured beams from all round meet on a spinning crystal
    RAINBOW.forEach((h, i) => { const a = i * 1.047; g.fx.beamLine(p.clone().add(V(Math.cos(a) * 22, 16, Math.sin(a) * 22)), p.clone().setY(2.2), h, 1.6, 1.2, h); });
    g.after(0.25, () => { const s = thing(g, 'crystal', col, 3); s.position.copy(p).setY(2.4); g.each(0.85, (time, dt, f) => { s.rotation.y = time * 4; s.scale.setScalar(3 + f * 2); }, () => g.scene.remove(s)); });
  },
  taiji(g, c, t, p, col) {      // Ryo: the white half and the black half close on them from both sides and burst
    const v = p.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-v.z, 0, v.x), y = p.clone().setY(1.8), hv = [['#ffffff', '#ffffff', '#cfd6e4'], Object.assign(['#3a3a44', '#8a8a98', '#101014'], { dark: true })];
    hv.forEach((h, i) => { const k = i ? 1 : -1; g.fx.puffball(y.clone().addScaledVector(sd, k * 1.7), 2.6, h, 0.8, 1.4, 6, { kind: 'blob', fire: false }); for (let j = 0; j < 3; j++) g.after(j * 0.05, () => g.fx.slash(y.clone().setY(1.2 + j), Math.atan2(sd.x * k, sd.z * k), 6 + j, 0.5 - j * 0.5, h, 0.5, 3)); });
  },
  wave(g, c, t, p, col) {      // Maren: one great wave runs through them
    const v = p.clone().sub(g.camPos()).setY(0).normalize(), d = V(-v.z, 0, v.x), side = v, w = g.fx.crescent(col[0], 26, 13, true); w.rotation.y = Math.atan2(d.x, d.z);      // across the camera's view, so it is in the picture
    g.each(1.0, (time, dt, f) => { w.position.copy(p).addScaledVector(d, -4 + f * 12).setY(1.2); w.userData.age(f); if (Math.random() < 0.6) g.fx.burst(w.position.clone().addScaledVector(side, rnd(7)).setY(3), col, 10, 10, [1.2, 0.1], 0.6, 6); }, () => g.scene.remove(w));
  },
  bullet(g, c, t, p, col) {      // Jax: six shots from six sides, each a tracer and a slug
    for (let k = 0; k < 6; k++) g.after(k * 0.03, () => { const a = k * 1.047 + 0.5, from = p.clone().add(V(Math.cos(a) * 16, 6, Math.sin(a) * 16)), to = p.clone().add(V(rnd(1), 1.2, rnd(1)));
      g.fx.beamLine(from, to, '#ffb040', 0.7, 0.7, '#ffb040'); const sl = thing(g, 'bullet', col, 7); sl.position.copy(to).addScaledVector(from.clone().sub(to).normalize(), 2.5); sl.lookAt(from); g.each(0.7, () => {}, () => g.scene.remove(sl));
      g.fx.burst(to, col, 16, 12, [1, 0.1], 0.4, 3); });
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
const pass = (g, t, col, shape, T, n, sc0) => { for (let k = 0; k < n; k++) g.after(k * (T - 0.4) / n + (sc0 >= 6 ? 0.15 : 0), () => { const big = sc0 >= 6, cm = toCam(g, t.pos), a = big ? Math.atan2(cm.x, -cm.z) + (k % 2) * Math.PI + rnd(0.45) : k * 2.4 + rnd(0.4), d = V(Math.cos(a), rnd(0.15), Math.sin(a)), mid = t.center().setY(t.pos.y + 1.6).addScaledVector(cm, big ? -2.8 : 0), m = thing(g, shape, col, sc0); m.position.copy(mid).addScaledVector(d, -8); g.each(0.34, (time, dt, f) => { m.position.copy(mid).addScaledVector(d, -8 + 16 * f); if (shape === 'moon') { m.lookAt(g.camPos()); m.rotateZ(time * 14); } else m.lookAt(m.position.clone().add(d)); if (m.userData.tick) m.userData.tick(time); g.fx.trail(m.position, col, 1.8, 0.4); }, () => g.scene.remove(m)); }); };
// Bando's hundred hands: each comes at the end of an arm from far off on the other side, stops on them and springs back (they flew through as loose fists)
const arms = (g, c, t, col, T, n) => { for (let k = 0; k < n; k++) g.after(k * (T - 0.5) / n, () => { const e = toCam(g, t.pos), a = Math.atan2(-e.z, -e.x) + (k % 2 ? 1 : -1) * (0.35 + 1.15 * ((k * 0.618) % 1)), out = V(Math.cos(a), 0.12 + 0.5 * ((k * 0.382) % 1), Math.sin(a)).normalize(), m = thing(g, 'fist', col, 2.3), life = 0.85, tip = V(), from = t.center().addScaledVector(out, 11); const put = (f) => { const u = f < 0.3 ? ease(f / 0.3) : f < 0.62 ? 1 : 1 - ease((f - 0.62) / 0.38); tip.lerpVectors(from, t.center().addScaledVector(out, 1.05), u); m.position.copy(tip); m.lookAt(tip.clone().sub(out)); }; put(0); g.each(life, (time, dt, f) => { put(f); if (f > 0.3 && !m.userData.met) { m.userData.met = true; g.fx.star(t.center().addScaledVector(out, 0.5), 2.6, col, 0.14, 11); } }, () => g.scene.remove(m)); limb(g, c, life, () => [from, tip.clone().addScaledVector(out, 0.85)], 0.34); }); };
// Ivo's: gold fists out of the sky on every side but the lens's, each in, a blow, and back
const fists = (g, t, col, T, n) => { for (let k = 0; k < n; k++) g.after(k * (T - 0.5) / n, () => { const e = toCam(g, t.pos), a = Math.atan2(-e.z, -e.x) + (k % 2 ? 1 : -1) * (0.15 + 1.5 * ((k * 0.618) % 1)), out = V(Math.cos(a), 0.08 + 0.85 * ((k * 0.382) % 1), Math.sin(a)).normalize(), m = thing(g, 'fist', col, 2.2, k % 3 > 0); const put = (f) => { const u = f < 0.36 ? ease(f / 0.36) : 1 - 0.85 * ease((f - 0.36) / 0.64); m.position.copy(t.center()).addScaledVector(out, 8.2 - 6.9 * u); m.lookAt(t.center()); m.scale.setScalar(Math.max(0.01, 2.2 * Math.min(1, 0.35 + f * 6) * (f > 0.86 ? (1 - f) / 0.14 : 1))); }; put(0); g.each(0.62, (time, dt, f) => { put(f); if (f > 0.36 && !m.userData.met) { m.userData.met = true; g.fx.star(t.center().addScaledVector(out, 0.5), 2.4, col, 0.13, 11); } }, () => g.scene.remove(m)); }); };
const rain = (g, T, n, fn) => { for (let k = 0; k < n; k++) g.after(k * T / n, () => fn(k)); };
const spot = (at, r) => at.clone().add(V(rnd(r), 0, rnd(r)));
// a place r from the middle that no shot of the ultimate looks through
export function spotIn(g, at, r, r0 = 0, w = 2.4) { let q = at; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.2832, d = r0 + (r - r0) * Math.sqrt(Math.random()); q = at.clone().add(V(Math.cos(a) * d, 0, Math.sin(a) * d)); if (offLens(g.cine, q, w)) break; } return q; }
const THEMES = {
  meteor({ g, c, t, at, col, shape, T }) {
    if (c.hero.id === 'itsuki') {      // the five come in turn, each where nothing is between it and the lens, and stay
      const e = endLens(g.cine).lens.sub(at).setY(0), a0 = Math.atan2(e.z, e.x), turn = (a) => V(Math.cos(a0 + a), 0, Math.sin(a0 + a)); for (let k = 0; k < 5; k++) g.after(0.1 + k * 0.36, () => { five(g, at, turn, T - 0.15 - k * 0.36, [k], 1.25); g.fx.shake = Math.max(g.fx.shake, 0.4); g.blast(at, 8, 30, true); }); return;
    }
    if (c.hero.style === 'kite') { kiteSky(g, c, at, T); rain(g, T - 0.2, 14, (k) => kiteDive(g, c, spotIn(g, at, k % 3 ? 7 : 2, k % 3 ? 2 : 0.8, 2.4), k)); return; }
    rain(g, T - 0.2, 14, (k) => strikeAt(g, c, spotIn(g, at, k % 3 ? 7 : 2, k % 3 ? 2 : 0.8, 2.4), col, '', true, shape === 'bolt' ? 'boulder' : shape, 3)); },
  giant, storm,
  slashes({ g, c, t, col, shape, T }) { const home = c.pos.clone(), ghosts = c.hero.style === 'shadow'; if (c.hero.style === 'void' && Object.values(c.hero.skills).some((k) => k.shape === 'mirror')) for (let k = 0; k < 6; k++) { const a = k * 1.047; avatar(g, 'door', col, 3.2, T, (m, time, f) => { m.position.copy(t.pos).add(V(Math.cos(a) * 5, 2.4 + Math.min(1, f * 6) * 0.2, Math.sin(a) * 5)); }); } if (c.hero.style === 'shadow') for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4, cp = g.clone(c.hero, ['a4s', 's2s', 'a3s', 's1s', 'a4s', 's2s'][k], col); cp.position.copy(t.pos).add(V(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)); cp.lookAt(t.pos.x, cp.position.y, t.pos.z); g.scene.add(cp); fade(g, cp, T); } pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'sword' : shape, T, 8, 7); rain(g, T - 0.3, 16, (k) => { const a = Math.random() * 6.28, d = V(Math.cos(a), rnd(0.25), Math.sin(a)), mid = t.center(); { const L = k > 11 ? 3 : 10; g.fx.cutLine(mid.clone().addScaledVector(d, -L), mid.clone().addScaledVector(d, L), 0.4, col[0], 0.34); } g.fx.slash(mid, a, 6, rnd(1.4), col[0], 0.22); g.wreck(mid.clone().addScaledVector(d, 8), 4, 40); if (k % 4 === 3) g.impact(col[0], 40); if (ghosts) c.fig.root.visible = k % 2 === 0 || k > 12; else if (k < 14 && k % 2 === 0) { const e = toCam(g, t.pos), b = Math.atan2(e.z, e.x) + (k % 4 ? 1.35 : -1.35) + rnd(0.3); g.fx.puffball(c.center(), 0.3, col, 0.2, 0, 1); c.pos.copy(beside(g, t, b, 1.7)).setY(home.y); c.face(t.pos); c.pose(['a4s', 's2s', 'a3s', 's1s'][(k >> 1) % 4], 40); } }); g.after(T - 0.62, () => { c.fig.root.visible = true; if (ghosts) return; c.pos.copy(home); c.face(t.pos); if (c.state === 'cast') { const keys = ultMoves(c.hero), shut = 1.25 + T - 0.62; c.anim = { keys, t: shut, i: keys.filter((q) => q[0] < shut).length - 1 }; } }); },      // Vesper: copies of her striking from all round. Orin: doors open all round. The caster flickers in and out, and stands there from the closing shot on (six heroes were missing from it)
  barrage({ g, c, t, col, shape, T }) { if (shape === 'bullet') { avatar(g, 'sun', ['#fff4c0', '#ffffff', '#ffb030'], 4.5, T, (m) => { m.position.copy(t.pos).add(V(0, 8.5, 0)).addScaledVector(c.dirTo(t.pos), 14); }); g.fx.mark(t.pos.clone().setY(0.08), 3.2, 0xff2a2a, T); const red = 0xff2a2a; g.each(T, (time) => { if (Math.random() < 0.25) { const m = t.center(); g.fx.ring(m, 1.6, 1.2, 0.12, red, g.camDir(m), 0.08); } }); for (let k = 0; k < 2; k++) { const m = t.center(), sd = V(-c.dirTo(t.pos).z, 0, c.dirTo(t.pos).x); g.fx.beamLine(m.clone().addScaledVector(k ? UP : sd, -4), m.clone().addScaledVector(k ? UP : sd, 4), red, 0.45, T, red); } } if (c.hero.id === 'bando') arms(g, c, t, col, T, 15); else if (c.hero.id === 'lin') sphere(g, t, col, T); else if (c.hero.id === 'ivo') fists(g, t, col, T, 24); else pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'fist' : shape, T, 10, 3.4); const home = c.pos.clone(), shut = 1.25 + T - 0.62; rain(g, T - 0.3, 18, (k) => { const a = k * 2.4; if (k < 15 && shape !== 'bullet') { c.pos.copy(beside(g, t, a, 1.6)); c.face(t.pos); c.pose(['a1s', 'a2s', 'a3s', 'a4s'][k % 4], 40); } through(g, c, t, 2.4, rnd(1.2), col[0]); g.fx.burst(t.center(), col, 14, 9, [0.9, 0.05], 0.3); g.fx.ring(t.center(), 0.2, 3.5, 0.25, col[0], c.dirTo(t.pos), 0.1); }); g.after(T - 0.62, () => { c.pos.copy(home); c.face(t.pos); if (c.state === 'cast') { const keys = ultMoves(c.hero); c.anim = { keys, t: shut, i: keys.filter((q) => q[0] < shut).length - 1 }; } }); },      // Jax: a noon sun, red crosshairs on them. The body is home again for the closing shot, and lands its own last blow in it (it jumped round the target eight times a second, half out of the picture)
  timestop({ g, c, t, at, col, T }) { if (c.hero.style === 'time') { clocks({ g, t, at, col, T }); return; } petals(g, at, 'petal', ['#ffd3e0', '#ffffff', '#f48fb1'], T); g.impact('#cfd8ff', 200); const marks = []; rain(g, T * 0.45, 8, (k) => { const a = k * 0.785 + rnd(0.15), d = V(Math.cos(a), rnd(0.3), Math.sin(a)), mid = t.center(), A = mid.clone().addScaledVector(d, -14), B = mid.clone().addScaledVector(d, 14); marks.push([A, B]); g.fx.cutLine(A, B, T * 0.72 - k * T * 0.45 / 8 + 0.05, col[0], 0.22, { hold: true }); g.fx.ring(mid, 0.2, 2, 0.5, 0xffffff, d, 0.03); }); g.after(T * 0.72, () => { g.impact('#ffffff', 60); marks.forEach(([a, b]) => { g.fx.cutLine(a, b, 0.7, col[0], 0.5); g.wreck(a.clone().lerp(b, 0.2), 4, 50); g.wreck(a.clone().lerp(b, 0.8), 4, 50); }); g.fx.burst(t.center(), col, 80, 18, [1.8, 0.1], 0.6); }); },      // Tessa's clock; Sen's eight lines, seen before they are felt, in a storm of petals
  beam({ g, c, t, at, col, shape, T }) { if (shape === 'arrow') { const a = c.center(), d = t.center().sub(a).setY(0).normalize(), from = a.clone().addScaledVector(d, -4), to = a.clone().addScaledVector(d, 90); g.fx.beamLine(from, to, col[0], 0.7, T, 0xfff2c8); for (let k = 0; k < 15; k++) { const big = k % 3 === 0, sd = V(-d.z, 0, d.x), off = big ? 0 : (k % 3 === 1 ? 1 : -1) * (1.2 + (k % 4) * 0.7), y = big ? 1.5 : 1 + (k % 4) * 1.1; g.after(k * (T - 0.6) / 15, () => avatar(g, 'arrow', col, big ? 7.5 : 3.6, 0.6, (m, time, f) => { m.position.copy(a).addScaledVector(sd, off).addScaledVector(d, -7 + f * 22).setY(c.pos.y + y); aim(m, d, UP); if (Math.random() < 0.6) g.fx.trail(m.position, col, big ? 1.4 : 0.6, 0.25); })); } rain(g, T, 10, (k) => { const p = a.clone().addScaledVector(d, 4 + k * 6); g.fx.ring(p, 0.4, 4, 0.4, col[0], d, 0.1); g.wreck(p, 4, 50); }); return; }      // Yara: sideways, not a column
    const prism = c.hero.style === 'prism'; if (!prism) g.fx.beamLine(at.clone().setY(70), at, col[0], 7, T, col[0]); if (prism) rainbow({ g, t, at, T }); rain(g, T, 12, () => { g.fx.ring(at.clone().setY(0.2), 1, 14, 0.5, col[0], UP, 0.06); g.fx.burst(at.clone().setY(1), col, 30, 14, [1.6, 0.1], 0.5, 6); g.fx.embers(at, col, 20, 16); g.blast(at, 8, 26, true); g.fx.shake = Math.max(g.fx.shake, 0.4); }); g.fx.flash(at.clone().setY(6), col[0], 400, T, 90); },
  vortex({ g, c, t, at, col, shape, T }) {
    if (shape === 'chain') for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4; links(g, T, () => [at.clone().add(V(Math.cos(a) * 11, 4, Math.sin(a) * 11)), t.center()], 'chain', col, 2.2); } if (shape === 'taiji') skyTaiji(g, at, col, T); const core = at.clone().setY(shape === 'chain' ? 1.4 : 6), metal = c.hero.style === 'magnet' || shape === 'chain'; if (shape !== 'chain' && shape !== 'taiji') rubble(g, 26, T, at, core, metal ? 0xaab4c4 : 0x9a9184, metal ? GEO.shard() : GEO.rock(1)); if (shape !== 'taiji') whirl(g, at, core, col, T, shape === 'chain' ? 5 : 7); const hole = shape === 'orb' || DARKS.has(c.hero.style), orb = thing(g, hole ? 'blackhole' : 'orb', col, 1), a0 = rgb(col[0]); orb.position.copy(core); if (shape === 'chain' || shape === 'tornado' || shape === 'taiji') orb.visible = false; if (shape === 'star') { orb.visible = false; const mg = thing(g, 'magnet', col, 1); mg.position.copy(core); g.each(T, (time, dt, f) => { mg.position.copy(core); mg.scale.setScalar(3.4 + 2.2 * f); aim(mg, V(0, -1, 0), g.camPos().sub(core).setY(0).normalize()); }, () => g.scene.remove(mg)); } if (shape === 'tornado') for (let k = 0; k < 3; k++) avatar(g, 'tornado', [col[2], col[1], col[2]], k ? 4.4 : 8, T, (m, time) => { const a = time * 1.4 + k * Math.PI, r = k ? 8 : 0; m.position.set(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); g.wreck(m.position.clone().setY(2), 4, 30); }); g.each(T, (time, dt, f) => { orb.scale.setScalar(hole ? 1.6 + f * 3.4 : 1.6 + f * 3.2); if (orb.userData.tick) orb.userData.tick(time); if (Math.random() < 0.2) g.blast(core, 26, -14, true); }, () => g.scene.remove(orb)); },      // Ryo: the great taiji turns under them
  flood(o) { if (o.c.hero.style === 'slime') { ooze(o.g, o.c, o.t, o.at, o.col, o.T); return; } (o.shape === 'shield' ? phalanx : flood)(o); },
  swarm({ g, c, t, at, col, shape, T }) { if (shape === 'clone' && c) { crowd(g, c, t, at || flat(t.pos), col, T); return; } if (shape === 'shark') sea(g, at || flat(t.pos), col, T + 0.9); const flock = Array.from({ length: shape === 'clone' ? 12 : 16 }, (_, i) => ({ m: thing(g, CREATURES.has(shape) || shape === 'clone' || shape === 'skull' ? shape : 'bird', col, 2.4, true), a: i * 0.9, h: 0.5 + (i % 7) * 0.9, r: 2 + (i % 5) * 1.6, s: 3 + (i % 4) })); flock.forEach((b) => b.m.position.set(t.pos.x + Math.cos(b.a) * b.r * 1.2, t.pos.y + b.h, t.pos.z + Math.sin(b.a) * b.r * 1.2)); g.each(T, (time, dt, f) => { const eye = g.camPos(); flock.forEach((b) => { const a = b.a + time * b.s, r = b.r * (1.2 - f * 0.7); const p = V(t.pos.x + Math.cos(a) * r, t.pos.y + b.h, t.pos.z + Math.sin(a) * r); b.m.lookAt(p); b.m.position.copy(p); b.m.scale.setScalar(2.4 * Math.max(0.001, Math.min(1, (p.distanceTo(eye) - 3.6) / 2.6))); if (b.m.userData.tick) b.m.userData.tick(time); if (Math.random() < 0.3) g.fx.trail(p, col, 0.8, 0.3); }); }, () => flock.forEach((b) => g.scene.remove(b.m))); g.flock = flock.map((b) => b.m); },
  quake({ g, c, t, at, col, shape, T }) {
    if (shape === 'petal') { const e = endLens(g.cine).lens.sub(at).setY(0).normalize(), a0 = Math.atan2(-e.z, -e.x); for (let k = 0; k < 14; k++) { const t0 = 0.05 + k * 0.085; g.after(t0, () => { const a = a0 + (((k * 5) % 12) / 11 - 0.5) * 4.4, r = 2.5 + (k % 4) * 1.5, q = at.clone().add(V(Math.cos(a) * r, 0.5 + 0.12 * (k % 3), Math.sin(a) * r)), s = 2.5 + (k % 3) * 0.6; if (!open(g, c, t, q, 2.4)) return; const d = e.clone().multiplyScalar(0.75).addScaledVector(UP, 0.7).normalize(); avatar(g, 'petal', col, s, T - t0, (m, time, f) => { m.position.copy(q); aim(m, d, UP); m.rotateZ(k * 1.3); m.scale.setScalar(s * Math.max(0.02, ease(Math.min(1, time / 0.35))) * (f > 0.93 ? Math.max(0.01, (1 - f) / 0.07) : 1)); }); }); } }
    const sand = c.hero.style === 'sand'; if (sand) { shape = 'sandspike'; risingCity(g, at, col, T); } rain(g, T - 0.2, 18, (k) => { const a = k * 2.4, r = 1 + (k % 6) * 1.5, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (!open(g, c, t, p, shape === 'petal' ? 2.6 : 3.2)) return; if (sand) { g.fx.dust(p, 8, 2.4); g.fx.crack(p, 3.4 + (k % 3)); g.blast(p, 3.7 + (k % 3) * 0.45, 32, true); } else columnAt(g, p, col, c.hero.style, 5 + (k % 4) * (shape === 'petal' ? 0.6 : 2.2), 1.1 + (k % 3) * 0.45, shape === 'bolt' ? 'boulder' : shape); g.fx.shake = Math.max(g.fx.shake, 0.4); g.fx.decal(p, 2.4, 0x15120f, 14, 0.7); }); },      // beside the spikes, toward the side of the picture
  freeze({ g, c, t, at, col, shape, T }) { if (shape === 'mirror') { t.frozenT = Math.max(t.frozenT, T); mirrors({ g, c, t, at, col, T }); return; } rain(g, T * 0.7, 16, (k) => { const a = k * 2.4, r = 1.5 + (k % 5) * 1.7, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (!open(g, c, t, p, 3)) return;      // not in front of the shot over the caster's shoulder
    if (c.hero.style === 'crystal') { const s = 2.6 + (k % 4) * 0.9, m = thing(g, 'crystal', col, 0.01, k > 3), d = V(rnd(0.5), 1, rnd(0.5)).normalize(), life = T - k * 0.1; m.position.copy(p).setY(-9); g.each(life, (time, dt, f) => { const u = ease(Math.min(1, time * 6)); m.scale.setScalar(Math.max(0.01, s * u * (f > 0.94 ? (1 - f) / 0.06 : 1))); aim(m, d, V(1, 0, 0)); m.position.copy(p).setY(0.4 * s * u - 0.1); }, () => g.scene.remove(m)); g.wreck(p.clone().setY(2), 3, 40); g.fx.dust(p, 4, 1.6); return; }      // Opal's are cut stones, not ice
    g.fx.column(p, 5 + (k % 4) * 2.1, 1.2 + (k % 3) * 0.4, col[0], T - k * 0.1, 'cone', 0xd8f4ff); g.wreck(p.clone().setY(2), 3, 40); g.fx.dust(p, 4, 1.6); }); t.frozenT = Math.max(t.frozenT, T); g.after(T - 0.15, () => { g.fx.embers(t.center(), ['#ffffff', '#ffffff', '#bfe8ff'], 80, 22); }); },
  eclipse(o) { eclipse(o, THEMES.swarm); },
  inferno({ g, c, at, col, T }) { if (c.hero.style === 'steam') { meltdown(g, at, col, T); rain(g, T - 0.2, 14, (k) => { const away = at.clone().sub(g.camPos()).setY(0).normalize(), a = Math.atan2(away.z, away.x) + rnd(1.5), r = (k % 5) * 1.5, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); jetOf(g, p, V(rnd(0.16), 1, rnd(0.16)).normalize(), col, 6.5 + (k % 3) * 1.6, 1.7, 1.15); g.fx.puffball(p.clone().setY(0.5), 0.9, col, 0.9, 0.7, 2, { kind: 'puff' }); g.fx.embers(p, ['#ffb648', '#ffe0a0', '#ff7a1a'], 12, 11); if (k % 4 === 0) { g.fx.puffball(p.clone().setY(1), 1.8, ['#ffb030', '#ffe0a0', '#ff5a10'], 0.5, 1.6, 4, { kind: 'blob', fire: true }); g.blast(p, 5, 30, true); g.fx.shake = Math.max(g.fx.shake, 0.35); } }); return; } rain(g, T - 0.2, 22, (k) => { const a = k * 2.4, r = 1.6 + (k % 7) * 1.6, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); if (!open(g, c, null, p, 2.6)) return; g.fx.column(p, 11 + (k % 3) * 5, 1.5, col[0], 0.7, 'cyl'); g.fx.burst(p.clone().setY(1), col, 14, 8, [1.3, 0.2], 0.7, 9, 0.22); g.fx.embers(p, col, 16, 12); if (k % 3 === 0) { g.fx.explosion(p, 0.9); g.blast(p, 5, 30, true); } }); },
};

const lum = (h) => { const k = new THREE.Color(h); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b; };
const unpale = (col) => { if (lum(col[0]) <= 0.62) return col; const a = new THREE.Color(col[0]).lerp(new THREE.Color(col[2]), 0.4), L = 0.3 * a.r + 0.59 * a.g + 0.11 * a.b; if (L > 0.55) a.multiplyScalar(0.55 / L); return ['#' + a.getHexString(), col[1], col[2]]; };      // a colour this pale blooms to white and hides everyone: toward the hero's deep colour, and no brighter than mid
export function castSkill(g, c, slot) {
  const s = c.hero.skills[slot]; if (!s) return false;
  const t = c.foe, n = Math.max(1, Math.min(12, s.n || 1)), total = g.skillDmg(c, s), col = [...unpale(s.col || c.hero.fx)];
  if (c.hero.style === 'impact') { col[0] = '#ffb428'; col[1] = '#ffe08a'; col[2] = '#ff7a1a'; g.each(0.7, () => { for (const r of [true, false]) g.fx.trail(c.fig.hand(r), col, 0.9, 0.35); }); }      // Ivo was all white: gold, like the bands on his forearms
  col.hero = c.hero; col.slot = slot; col.name = s.name || ''; col.dark = (DARKSTYLE.has(c.hero.style) || DARKNAME.test(s.name || '')) && !LIGHTNAME.test(s.name || '');      // a copy: these marks must not stick to the hero's shared colours      // a skill may have its own element's colours (data/skillcolors.json)
  const opts = (o = {}) => Object.assign({ stun: 26, kx: 4, ky: 2, heavy: false, fx: s.fx || [], skill: true }, o);
  c.face(t.pos); c.castId++; c.noInk = !!s.col && !col.dark;
  g.fx.style = c.hero.style; g.fx.big = (m) => (g.bigs ||= []).push(m);
  if (slot !== 'ult') { g.snd.cast(s.kind, { p: c.hero.pitch || 1 }); g.fx.gather(() => c.fig.hand(), col, 0.16); }
  g.fx.dust(c.pos, 3, 0.9);
  if (c.hero.style === 'kite' && slot !== 'ult' && !(OWN[c.hero.id + '.' + slot] || NONE).nokite) { const k = thing(g, 'kite', col, 2.0), rope = g.fx.tether('#f4f0e6', 0.025, 1.5), put = (time) => { const f = V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), sd = V(f.z, 0, -f.x), e = c.pos.clone().sub(g.camPos()).setY(0); if (sd.dot(e) < 0) sd.negate(); k.position.copy(c.pos).addScaledVector(f, 2.3).addScaledVector(sd, 1.5).setY(c.pos.y + 2.45 + Math.sin(time * 3) * 0.2); k.lookAt(g.camPos()); rope.set(c.fig.hand(), k.position); }; put(0); g.each(1.5, put, () => g.scene.remove(k)); }
  (KINDS[s.kind] || KINDS.shot)({ g, c, t, s: Object.assign({ slot }, s), n, per: total / n, total, col, opts });
  if ((s.fx || []).includes('heal')) g.heal(c, c.hpMax * 0.08);
  if ((s.fx || []).includes('armor')) c.armor = Math.max(c.armor, 1.0);
  return true;
}
