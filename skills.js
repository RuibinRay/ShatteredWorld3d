// skills.js: the 3D form of every skill. Each attack skill of the 2D game has, in heroes.json, a "kind" (how it reaches the
// enemy), a "shape" (the thing it throws, summons, drops or raises: shapes.js), a hit count and side effects. A kind is
// staged here once; the shape, the hero's colours and the numbers make each hero's version its own.
// g is the game (game.js): g.fx, g.after, g.each, g.hit, g.blast, g.now, g.sky, g.impact. c casts, t is the target.
import * as THREE from 'three';
import { make, CREATURES, GROUND } from './shapes.js';
import { RUSHM, RISEM, AREAM, STYLES } from './figure.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const ease = (f) => 1 - (1 - f) ** 3, rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const flat = (v) => v.clone().setY(0);
const SKYBOLT = new Set(['bolt', 'light', 'prism', 'moon', 'time', 'taiji', 'singularity', 'void', 'star']);       // styles whose strikes are bolts
const SOLID = { rock: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], crystal: [0xbfe8ff, 'cone'], ice: [0xcfefff, 'cone'], bone: [0xe8e0d0, 'cone'], salt: [0xf0f0f0, 'box'], magma: [0x4a2a20, 'cone'], sand: [0xd9b877, 'cone'], thorns: [0x3a5a2a, 'cone'], spore: [0x6a8a4a, 'cone'], shield: [0x8a909c, 'box'] };
const DEFAULT = { shot: 'orb', summon: 'bird', strike: 'bolt', pillar: 'crystal', wave: 'wave', field: 'orb', hold: 'eye', pull: 'chain', airshot: 'orb' };
const shapeOf = (s) => s.shape || DEFAULT[s.kind] || 'orb';
const rgb = (hex) => new THREE.Color(hex).toArray();
const RUSH = { sword: 'ias', iai: 'ias', great: 'hss', twin: 'xs', spear: 'sps', kick: 'a3s', palm: 'pms', caster: 'pms', brawl: 'hbs', hammer: 'hss', fist: 'a1s', claw: 'xs', gun: 'a3s', throw: 'a1s', sweep: 'hss' };      // the pose a hero rushes in: a thrust, a kick, a palm, a shoulder
// things that stay joined to the hand while they fly: [line width, jaggedness, from the hand (1) or from where it was thrown (0)]
const TETHER = { chain: [0.3, 0, 1], kite: [0.09, 0, 1], ribbon: [0.3, 0, 1], fist: [0.5, 0, 1], palm: [0.4, 0, 1], vine: [0.3, 0, 1], web: [0.1, 0, 1], bullet: [0.13, 0, 0], arrow: [0.1, 0, 0], needle: [0.08, 0, 0], dart: [0.08, 0, 0], bolt: [0.42, 0.36, 1] };

function thing(g, shape, col, scale = 1) { const m = make(shape, col); m.scale.setScalar(scale); g.scene.add(m); return m; }
// something that flies and hits: any shape. It homes, leaves a trail in the hero's colours, and bursts on what it meets
function projectile(g, c, t, o) {
  const fx = g.fx, m = o.mesh, p = o.from.clone(), v = o.dir.clone().multiplyScalar(o.speed), ground = o.ground, sc = o.scale || 1;
  if (ground) { p.y = 0.5 * sc; v.y = 0; v.setLength(o.speed); }
  m.position.copy(p); m.lookAt(p.clone().add(v));
  let done = false;
  const end = (impact) => { if (done) return; done = true; g.scene.remove(m); fx.burst(p, o.col, impact ? 22 : 8, 8, [1.0, 0.05], 0.4); if (impact) { fx.embers(p, o.col, 10); fx.ring(p, 0.2, 2.6 * sc, 0.3, o.col[0], g.camDir(p), 0.1); g.blast(p, 2.5, 14, true); } };
  g.each(o.life, (time, dt) => {
    if (done) return false;
    if (o.homing && t.alive) { const want = t.center().sub(p); if (ground) want.y = 0; v.lerp(want.normalize().multiplyScalar(o.speed), Math.min(1, o.homing * dt)).setLength(o.speed); }
    p.addScaledVector(v, dt); if (ground) p.y = 0.5 * sc + Math.abs(Math.sin(time * 14)) * 0.15;
    m.position.copy(p); m.lookAt(p.clone().add(v));
    if (m.userData.tick) m.userData.tick(time);
    fx.trail(p, o.col, o.r * 1.5); fx.trail(p.clone().addScaledVector(v, -0.02), o.col, o.r * 1.1, 0.5); if (ground && Math.random() < 0.4) fx.dust(p.clone().setY(0.1), 1, 0.8);
    if (p.y < 0.12) { end(true); return false; }
    if (g.stageHit(p, o.r)) { end(true); return false; }
    if (t.alive && p.distanceTo(t.center()) < o.r + 0.8) { const r = g.hit(c, t, o.dmg, o.opts, p); if (r !== 'miss') { end(true); return false; } }
  }, () => end(false));
  return m;
}
const strikeAt = (g, c, at, col, style, big, shape) => {
  const fx = g.fx, obj = shape && !['bolt', 'beam', 'orb'].includes(shape), fall = big ? 0.32 : 0.24;
  if (obj) {                                                          // the thing itself comes down, large
    const sc = big ? 5 : 3.4, m = thing(g, shape, col, sc), from = at.clone().add(V(rnd(3), 16, rnd(3))), rest = at.clone().setY(at.y + sc * 0.42);
    m.position.copy(from); m.lookAt(at);
    g.each(fall, (time, dt, f) => { m.position.lerpVectors(from, rest, f * f); if (m.userData.tick) m.userData.tick(time); fx.trail(m.position, col, 1.4); }, () => { m.rotation.set(0, Math.random() * 6, 0); g.each(0.55, (t2, dt, f) => { m.position.y = rest.y - f * f * sc * 0.5; if (m.userData.tick) m.userData.tick(t2); }, () => g.scene.remove(m)); });
  } else if (SKYBOLT.has(style) || shape === 'bolt') fx.bolt(at.clone().add(V(rnd(6), 45, rnd(6))), at, col[0], 0.35, big ? 0.6 : 0.34, 3);
  else fx.beamLine(at.clone().setY(40), at, col[0], big ? 1.8 : 1.0, 0.35);
  g.after(obj ? fall - 0.01 : 0, () => {
    fx.burst(at.clone().setY(at.y + 0.5), col, big ? 46 : 26, big ? 13 : 9, [1.4, 0.1], 0.5, 2);
    fx.embers(at, col, big ? 34 : 16); fx.ring(at.clone().setY(at.y + 0.15), 0.4, big ? 9 : 5, 0.4, col[0]); fx.dust(at, big ? 10 : 5, 2);
    fx.flash(at.clone().setY(at.y + 3), col[0], big ? 260 : 140, 0.3, 40); fx.decal(at, big ? 3.6 : 2.2, 0x15120f, 10, 0.5); fx.crack(at, big ? 4.5 : 2.8);
    fx.shake = Math.max(fx.shake, big ? 0.45 : 0.22); g.blast(at, big ? 6 : 3.4, big ? 40 : 18, true);
  });
};
const columnAt = (g, at, col, style, h, r, shape) => {
  const fx = g.fx;
  if (['flame', 'bubble', 'wave', 'beam', 'smoke', 'tornado', 'bolt'].includes(shape)) { fx.column(at, h * 1.3, r * 1.3, col[0], 0.8, 'cyl'); fx.burst(at.clone().setY(1), col, 24, 9, [1.2, 0.1], 0.6, 6); }
  else if (shape && !['crystal', 'iceshard', 'boulder', 'bone', 'orb', 'vine'].includes(shape)) {       // the thing itself rises out of the floor
    const m = thing(g, shape, col, h * 0.62); m.position.copy(at); m.rotation.x = -Math.PI / 2;
    g.each(0.85, (time, dt, f) => { const up = Math.min(1, f * 6), dn = f > 0.75 ? (1 - f) / 0.25 : 1; m.position.y = at.y + (h * 0.6 * up - h * 0.3) * dn; if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m));
  } else { const [solid, shp] = shape === 'vine' ? [0x3a5a2a, 'cone'] : shape === 'boulder' ? [0x8a7a66, 'box'] : shape === 'bone' ? [0xe8e0d0, 'cone'] : SOLID[style] || [0x30303a, 'cone']; fx.column(at, h, r, col[0], 0.9, shp, solid); }
  fx.dust(at, 6, 1.6); fx.embers(at, col, 10, 8); fx.crack(at, r * 2.4 + 1); g.blast(at, r + 1.4, 16, true);
};

export const KINDS = {
  shot({ g, c, t, s, n, per, col, opts }) {
    const fan = n <= 5, shape = shapeOf(s), sc = (s.scale || 1) * 2.0;
    c.lock(0.34 + (fan ? 0 : n * 0.07), 'm_shot');
    for (let i = 0; i < n; i++) g.after(0.12 + (fan ? 0 : i * 0.07), () => {
      if (!c.casting()) return;
      const from = c.fig.hand(), dir = t.center().sub(from).normalize();
      if (fan && n > 1) dir.applyAxisAngle(UP, (i - (n - 1) / 2) * 0.17);
      g.fx.burst(from, col, 8, 4, [0.6, 0.05], 0.25, 0.3);
      const pm = projectile(g, c, t, { mesh: thing(g, shape, col, sc), scale: sc, from, dir, speed: 24, r: 0.34 * sc, life: 2.4, homing: n > 1 ? 2 : 1, col, dmg: per, ground: GROUND.has(shape), opts: opts({ kx: 5, ky: 1.5, stun: 24, heavy: n === 1 }) });
      if (TETHER[shape]) { const [w, jag, hand] = TETHER[shape], rope = g.fx.tether(col[0], w, 2.4, jag); g.each(2.4, () => { if (!pm.parent) { rope.t = Math.max(rope.t, rope.life - 0.3); return false; } rope.set(hand ? c.fig.hand() : from, pm.position); }); }
    });
  },
  airshot({ g, c, t, s, n, per, col, opts }) {                       // U in the air: thrown down at them, the caster hanging a moment
    c.lock(0.4, 'm_airshot'); c.vel.set(0, 3.5, 0);
    for (let i = 0; i < n; i++) g.after(0.08 + i * 0.09, () => {
      if (!c.casting()) return; c.vel.y = Math.max(c.vel.y, 1.5);
      const from = c.fig.hand(), dir = t.center().add(V(rnd(0.8), 0, rnd(0.8))).sub(from).normalize(), sc = (s.scale || 1) * 1.1;
      projectile(g, c, t, { mesh: thing(g, shapeOf(s), col, sc), scale: sc, from, dir, speed: 36, r: 0.42, life: 1.2, homing: 1.5, col, dmg: per, opts: opts({ kx: 3, ky: 1, stun: 22 }) });
    });
  },
  rush({ g, c, t, n, per, col, opts }) {
    const dir = c.dirTo(t.pos), dist = Math.min(26, c.dist(t)), multi = n >= 4;
    const dur = 0.14 + dist / 60, go = Math.max(0, dist - 1.5), start = c.pos.clone(), id = c.castId;
    c.lock(dur + (multi ? n * 0.075 + 0.2 : 0.22), 'm_rush'); c.armor = Math.max(c.armor, dur + 0.1);
    const line = g.fx.tether(col[0], 0.14, dur + 0.3), y0 = c.pos.y + 1.05;
    const [travel, arrive] = RUSHM[c.hero.melee] || ['dash', RUSH[c.hero.melee] || 'a1s'], hits = (STYLES[c.hero.melee] || STYLES.fist).map((h) => h[1]);
    g.after(0.07, () => { if (c.casting(id)) c.pose(travel, 40); });
    let met = false;
    const meet = () => {
      met = true; if (!multi && c.casting(id)) c.pose(arrive, 54);
      for (let k = 0; k < n; k++) g.after(k * 0.075, () => {
        if (!c.casting(id)) return;
        const last = k === n - 1;
        if (multi) { c.fig.unspin(); c.pose(last ? arrive : hits[k % 3], 40); }
        if (multi) g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.5 : -0.5), 1.2, (k % 2 ? 1 : -1) * 0.9, col[0], 0.12, 1.6);
        if (c.dist(t) < 3.6) g.hit(c, t, per, opts({ kx: last ? 10 : 0.6, ky: last ? 4.5 : 0.6, stun: last ? 34 : 22, heavy: last, down: last, small: true, noflash: true }));
      });
    };
    g.each(dur, (time, dt, f) => {
      if (!c.casting(id)) return false;
      const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, go * ease(f)); c.pos.y = y; c.vel.set(0, 0, 0);
      line.set(start.clone().setY(y0), c.center().addScaledVector(dir, -0.4)); g.fx.trail(c.center().addScaledVector(dir, -0.9), col, 0.45, 0.2);
      if (Math.random() < 0.5) g.fx.dust(c.pos, 1, 1);
      if (!met && flat(c.pos).distanceTo(flat(t.pos)) < 2.1 && Math.abs(c.pos.y - t.pos.y) < 2.4) meet();
    });
    g.fx.dust(c.pos, 8, 1.4);
  },
  palm({ g, c, t, total, col, opts }) {                              // J + I: a point-blank burst
    const id = c.castId, dir = c.dirTo(t.pos); c.lock(0.42, 'm_palm');
    g.after(0.1, () => {
      if (!c.casting(id)) return;
      const at = c.center().addScaledVector(dir, 1.3), m = thing(g, 'palm', col, 2.2); m.position.copy(at); m.lookAt(at.clone().add(dir));
      g.each(0.25, (time, dt, f) => { m.position.copy(at).addScaledVector(dir, f * 2.5); m.scale.setScalar(2.2 + f * 1.5); m.children.forEach((k) => { k.material.opacity = 0.75 * (1 - f); }); }, () => g.scene.remove(m));
      g.fx.ring(at, 0.3, 4.5, 0.3, col[0], dir, 0.12); g.fx.burst(at, col, 30, 10, [1.1, 0.1], 0.4, 0.5); g.fx.shake = Math.max(g.fx.shake, 0.3);
      if (c.dist(t) < 3.6) g.hit(c, t, total, opts({ kx: 15, ky: 4, stun: 40, heavy: true, down: true }), t.center());
    });
  },
  rise({ g, c, t, n, per, col, opts }) {
    const id = c.castId, d = c.dist(t), dir = c.dirTo(t.pos), start = c.pos.clone(), step = d < 10 ? Math.max(0, d - 1.2) : 0;
    const [crouch, up] = RISEM[c.hero.melee] || ['upw', 'ups'];
    c.lock(0.6, crouch); c.armor = Math.max(c.armor, 0.3);
    g.each(0.12, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, step * f); c.pos.y = y; g.fx.trail(c.center(), col, 1.1); });
    g.after(0.13, () => {
      if (!c.casting(id)) return;
      c.pose(up, up === 'flip' || up === 'rsl' ? 16 : 30); c.vel.set(0, 13.5, 0); c.onGround = false;
      g.fx.column(c.pos.clone().addScaledVector(dir, 0.8), 7, 1.0, col[0], 0.5, 'cyl'); g.fx.dust(c.pos, 10, 1.6); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 5, 0.35, col[0]);
      for (let k = 0; k < n; k++) g.after(k * 0.08, () => { if (c.casting(id) && c.dist(t) < 3.4) { g.fx.slash(t.center(), c.yaw, 1.9, 1.4, col[0]); g.hit(c, t, per, opts({ kx: 0.4, ky: 13, stun: 46, launch: true, heavy: k === n - 1 })); } });
    });
  },
  dive({ g, c, t, total, col, opts }) {                              // I in the air: fall on them; the landing bursts
    const id = c.castId, to = flat(t.pos).add(c.dirTo(t.pos).multiplyScalar(-0.8)), from = c.pos.clone();
    c.lock(0.7, 'm_dive'); c.armor = Math.max(c.armor, 0.4);
    g.each(0.22, (time, dt, f) => { if (!c.casting(id)) return false; c.pos.lerpVectors(from, to, f * f); c.vel.set(0, -1, 0); for (let k = 0; k < 2; k++) g.fx.trail(c.center().add(V(0, k * 0.6, 0)), col, 1.2); });
    g.after(0.23, () => {
      if (!c.casting(id)) return; c.pos.y = 0; c.onGround = true; c.pose('gds', 50);
      const at = c.pos.clone(); g.fx.ring(at.clone().setY(0.2), 0.5, 7.5, 0.45, col[0], UP, 0.1); g.fx.burst(c.center(), col, 28, 12, [1.1, 0.1], 0.45, 2, 0.14); g.fx.dust(at, 14, 2.4); g.fx.embers(at, col, 24, 12); g.fx.crack(at, 4.5);
      g.fx.flash(at.clone().setY(4), col[0], 90, 0.3, 40); g.fx.shake = Math.max(g.fx.shake, 0.45); g.blast(at, 6, 34, true);
      if (c.dist(t) < 6 && t.pos.y < 3) g.hit(c, t, total, opts({ kx: 9, ky: 6, stun: 40, heavy: true, down: true }), t.center());
    });
  },
  strike({ g, c, t, s, n, per, col, opts }) {
    c.lock(0.5, 'm_strike');
    const at0 = (s.where === 'ahead' ? c.pos.clone().addScaledVector(c.dirTo(t.pos), 7) : t.pos.clone()).setY(0), shape = shapeOf(s), late = !['bolt', 'beam', 'orb'].includes(shape) ? 0.15 : 0;
    g.fx.mark(at0.clone().setY(0.06), 3.0, col[0], 0.5 + n * 0.16);
    for (let i = 0; i < n; i++) g.after(0.42 + i * 0.16, () => {
      const at = i === 0 ? at0 : flat(t.pos).add(V(rnd(1.2), 0, rnd(1.2)));
      const last = i === n - 1; strikeAt(g, c, at, col, c.hero.style, last, shape);
      g.after(late ? (last ? 0.31 : 0.23) : 0, () => { if (flat(t.pos).distanceTo(at) < 2.9 && t.pos.y < 5) g.hit(c, t, per, opts({ kx: last ? 5 : 0.5, ky: last ? 5 : 1, stun: last ? 40 : 24, heavy: last }), at); });
    });
  },
  pillar({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_pillar');
    const m = Math.max(5, Math.min(8, n + 3)), from = c.pos.clone().addScaledVector(c.dirTo(t.pos), 2.2).setY(0), to = flat(t.pos), shape = shapeOf(s);
    let hits = 0;
    g.fx.dust(c.pos, 8); g.fx.shake = Math.max(g.fx.shake, 0.25); g.fx.ring(c.pos.clone().setY(0.2), 0.4, 4, 0.3, col[0]);
    for (let i = 0; i < m; i++) g.after(0.14 + i * 0.07, () => {
      const last = i === m - 1;
      const at = s.where === 'target' ? to.clone().add(V(Math.cos(i * 2.4) * (last ? 0 : 1.8), 0, Math.sin(i * 2.4) * (last ? 0 : 1.8))) : from.clone().lerp(to, i / (m - 1));
      columnAt(g, at, col, c.hero.style, last ? 6.5 : 2.8 + i * 0.35, last ? 1.5 : 0.8, shape);
      if (hits < 2 && flat(t.pos).distanceTo(at) < (last ? 2.8 : 1.9) && t.pos.y < 4) { hits++; g.hit(c, t, total / 2, opts({ kx: 1, ky: last ? 12 : 5, stun: 40, launch: last, heavy: true }), at); }
    });
  },
  wave({ g, c, t, s, n, total, col, opts }) {
    c.lock(c.fig.bladed ? 0.42 : 0.5, c.fig.bladed ? 'm_slashwave' : 'm_wave');
    const m = Math.min(n, 4), per = total / m, id = c.castId, shape = shapeOf(s), rider = !['wave', 'blade', 'orb'].includes(shape);
    for (let k = 0; k < m; k++) g.after(0.14 + k * 0.22, () => {
      if (!c.casting(id) && k > 0) return;
      const dir = c.dirTo(t.pos), p = c.pos.clone().setY(0.1).addScaledVector(dir, 1.4), sc = (s.scale || 1) * 2.2;
      const mesh = rider ? thing(g, shape, col, sc) : g.fx.crescent(col[0], 6 + k * 0.8, 2.8);
      mesh.rotation.y = Math.atan2(dir.x, dir.z); let hitDone = false;
      if (c.fig.bladed) g.fx.slash(c.center(), c.yaw, 2.4, 0.2, col[0]);
      g.each(1.5, (time, dt, f) => {
        p.addScaledVector(dir, 26 * dt); mesh.position.copy(p).setY(rider ? (GROUND.has(shape) || shape === 'tornado' ? 0.5 * sc : 1.2) : 1.3);
        if (rider) { if (mesh.userData.tick) mesh.userData.tick(time); } else { mesh.scale.setScalar(1 + f * 0.5); mesh.userData.age(f); }
        g.fx.dust(p, 1, 1.4); g.fx.trail(p.clone().setY(0.9), col, 1.7); g.fx.trail(p.clone().setY(0.4).add(V(rnd(1.5), 0, rnd(1.5))), col, 1.0);
        g.stageHit(p.clone().setY(1), 1.8, true);
        const rel = flat(t.pos).sub(flat(p)), along = rel.dot(dir), side = Math.abs(rel.x * dir.z - rel.z * dir.x);
        if (!hitDone && Math.abs(along) < 1.4 && side < 3.3 && t.pos.y < 3.2) { const r = g.hit(c, t, per, opts({ kx: 7, ky: 3.5, stun: 30, heavy: k === m - 1, down: k === m - 1 }), t.center()); if (r !== 'miss') hitDone = true; }
      }, () => g.scene.remove(mesh));
    });
  },
  beam({ g, c, t, n, total, col, opts }) {
    const m = Math.max(2, Math.min(n, 6)), dur = 0.5 + m * 0.07, id = c.castId;
    c.lock(dur + 0.3, 'm_beam');
    g.after(0.2, () => {
      if (!c.casting(id)) return;
      const a = c.center().addScaledVector(c.dirTo(t.pos), 0.8), dir = t.center().sub(a).normalize(), b = a.clone().addScaledVector(dir, 60);
      g.fx.beamLine(a, b, col[0], 1.2, dur); g.fx.flash(a.clone().setY(a.y + 2.5), col[0], 90, dur, 30); g.fx.shake = Math.max(g.fx.shake, 0.35);
      for (let k = 0; k < 40; k++) g.fx.trail(a.clone().lerp(b, Math.random() * 0.6), col, 1.4, 0.5);
      for (let k = 1; k < 5; k++) g.fx.ring(a.clone().addScaledVector(dir, k * 3), 0.3, 2 + k * 0.3, dur * 0.8, col[0], dir, 0.08);
      g.blast(a.clone().addScaledVector(dir, Math.min(60, c.dist(t))), 3.5, 22, true);
      for (let k = 0; k < m; k++) g.after(k * dur / m, () => {
        if (!c.casting(id)) return;
        const rel = t.center().sub(a), along = rel.dot(dir), off = rel.clone().addScaledVector(dir, -along).length();
        if (along > 0 && along < 60 && off < 1.6) g.hit(c, t, total / m, opts({ kx: 3, ky: 0.6, stun: 22, heavy: k === m - 1 }), t.center());
      });
    });
  },
  area({ g, c, t, n, total, col, opts }) {
    const m = Math.min(n, 4), R = 8.5, id = c.castId;
    const [gather, burst] = AREAM[c.hero.melee] || ['exw', 'exs'];
    c.lock(0.5 + m * 0.2, 'm_area'); c.pose(gather, 26); c.armor = Math.max(c.armor, 0.3);
    for (let k = 0; k < m; k++) g.after(0.2 + k * 0.22, () => {
      if (!c.casting(id)) return;
      const at = c.pos.clone(); c.fig.unspin(); c.pose(burst, burst === 'spn' ? 30 : 54); if (k < m - 1) g.after(0.12, () => { if (c.casting(id)) { c.fig.unspin(); c.pose(gather, 30); } });
      g.fx.crack(at, 4 + k, 12); g.fx.ring(at.clone().setY(at.y + 0.2), 0.6, R + k, 0.45, col[0], UP, 0.1); g.fx.ring(at.clone().setY(at.y + 1.2), 0.4, R * 0.6, 0.35, col[0], UP, 0.06);
      g.fx.burst(c.center(), col, 26, 13, [1.2, 0.1], 0.45, 1.5); g.fx.embers(at, col, 30, 14); g.fx.dust(at, 12, 2.4);
      g.fx.flash(c.center().setY(at.y + 3.5), col[0], 120, 0.35, 40); g.fx.shake = Math.max(g.fx.shake, 0.45); g.blast(at, R, 34, true);
      if (c.dist(t) < R + k && Math.abs(t.pos.y - c.pos.y) < 3.6) g.hit(c, t, total / m, opts({ kx: 9, ky: 5, stun: 34, heavy: true, down: k === m - 1 }), t.center());
    });
  },
  field({ g, c, t, s, total, col, opts }) {
    c.lock(0.45, 'm_field');
    const dur = Math.min(8, s.secs || 4), R = 5, follow = s.where === 'self' || !s.where, shape = shapeOf(s);
    const at = follow ? c.pos.clone() : s.where === 'ahead' ? c.pos.clone().addScaledVector(c.dirTo(t.pos), 7) : t.pos.clone();
    at.y = 0;
    const rune = g.fx.mark(at.clone().setY(0.07), R, col[0], dur), ticks = Math.round(dur / 0.5);
    const things = follow ? [0, 1, 2, 3].map(() => thing(g, shape, col, (s.scale || 1) * 0.9)) : [thing(g, shape, col, (s.scale || 1) * 2)];
    let next = 0.3;
    g.each(dur, (time) => {
      if (follow) { at.copy(c.pos).setY(0); rune.mesh.position.copy(at).setY(0.07); }
      things.forEach((o, i) => {
        if (follow) { const a = time * 4.5 + i * 1.571; o.position.set(at.x + Math.cos(a) * 2.6, c.pos.y + 1.1 + Math.sin(time * 3 + i) * 0.3, at.z + Math.sin(a) * 2.6); o.rotation.y = -a; }
        else { o.position.set(at.x, 1.6 + Math.sin(time * 2.5) * 0.25, at.z); o.rotation.y = time * 1.5; }
        if (o.userData.tick) o.userData.tick(time);
      });
      for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = R * Math.sqrt(Math.random()); g.fx.trail(V(at.x + Math.cos(a) * r, 0.2 + Math.random() * 2, at.z + Math.sin(a) * r), col, 0.8, 0.6); }
      if (time >= next) { next += 0.5; if (!follow) g.fx.ring(at.clone().setY(0.2), 0.3, R, 0.4, col[0], UP, 0.05); if (flat(t.pos).distanceTo(at) < R && t.pos.y < 3.6) g.hit(c, t, total * 1.2 / ticks, opts({ kx: 0.4, ky: 0.4, stun: 14, soft: true }), t.center()); }
    }, () => things.forEach((o) => g.scene.remove(o)));
  },
  summon({ g, c, t, s, n, total, col, opts }) {
    const m = Math.min(Math.max(n, 2), 6), shape = shapeOf(s), sc = (s.scale || 1) * 1.5;
    c.lock(0.4 + m * 0.05, 'm_summon');
    for (let i = 0; i < m; i++) g.after(0.1 + i * 0.14, () => {
      const side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)).multiplyScalar((i % 2 ? 1 : -1) * (1 + i * 0.4));
      const from = c.pos.clone().add(side).setY(c.pos.y + 1.4 + (i % 3) * 0.4);
      g.fx.burst(from, col, 12, 4, [0.8, 0.05], 0.35);
      projectile(g, c, t, { mesh: thing(g, shape, col, sc), scale: sc, from, dir: c.dirTo(t.pos).add(side.multiplyScalar(0.3)).setY(0.25).normalize(), speed: 17, r: 0.5 * sc, life: 3.4, homing: 4.5, ground: GROUND.has(shape), col, dmg: total / m, opts: opts({ kx: 2.5, ky: 1, stun: 22 }) });
    });
  },
  hold({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'm_hold');
    const mark = thing(g, shapeOf(s), col, (s.scale || 1) * 2.2);
    g.fx.mark(t.pos.clone().setY(0.06), 2.0, col[0], 0.6);
    g.each(1.5, (time) => { mark.position.copy(t.pos).setY(t.pos.y + 3.2 + Math.sin(time * 4) * 0.1); mark.lookAt(g.camPos()); if (mark.userData.tick) mark.userData.tick(time); }, () => g.scene.remove(mark));
    g.after(0.36, () => {
      if (c.dist(t) > 40) return;
      const r = g.hit(c, t, total * 0.4, opts({ kx: 0, ky: 0, stun: 80, fx: [...new Set([...(opts().fx), 'stun'])] }), t.center());
      if (r !== 'hit') return;
      g.fx.column(t.pos.clone(), 4, 1.2, col[0], 1.3, 'cyl'); const m = Math.max(3, Math.min(n, 6));
      for (let k = 1; k <= m; k++) g.after(k * 0.3, () => { if (t.alive) { g.damage(c, t, total * 0.6 / m); g.fx.burst(t.center(), col, 10, 3, [0.8, 0.05], 0.4, 1); } });
    });
  },
  pull({ g, c, t, s, total, col, opts }) {
    const id = c.castId; c.lock(0.75, 'm_pull');
    g.after(0.15, () => {
      if (!c.casting(id) || c.dist(t) > 34) return;
      const rope = g.fx.tether(col[0], 0.36, 0.95); g.each(0.9, () => { rope.set(c.fig.hand(), t.center()); });
      const head = thing(g, shapeOf(s), col, 1.3); head.position.copy(t.center()); g.each(0.45, () => { head.position.copy(t.center()); }, () => g.scene.remove(head));
      if (g.hit(c, t, total * 0.3, opts({ kx: 0, ky: 0, stun: 44 }), t.center()) !== 'hit') return;
      const from = t.pos.clone(), to = c.pos.clone().addScaledVector(c.dirTo(t.pos), 1.5);
      g.each(0.3, (time, dt, f) => { t.pos.lerpVectors(from, to, ease(f)); t.vel.set(0, 0, 0); g.fx.trail(t.center(), col, 1); });
      g.after(0.36, () => { if (!c.casting(id)) return; c.pose('a4s', 30); g.fx.slash(t.center(), c.yaw, 2.2, 1.2, col[0]); g.hit(c, t, total * 0.7, opts({ kx: 10, ky: 4, stun: 36, heavy: true, down: true }), t.center()); });
    });
  },
  counter({ g, c, s, total, col }) {
    c.lock(0.95, 'brace');
    c.counter = { until: g.now + 0.9, total, cost: s.cost };
    const ward = thing(g, 'shield', col, 1.6); ward.children.forEach((k) => { k.material = k.material.clone(); k.material.transparent = true; k.material.opacity = 0.5; });
    g.each(0.9, () => { ward.position.copy(c.center()).addScaledVector(V(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.8); ward.rotation.y = c.yaw; ward.visible = !!c.counter; if (c.counter) g.fx.trail(c.center().add(V(rnd(0.7), rnd(0.6), rnd(0.7))), col, 0.5); }, () => g.scene.remove(ward));
    g.after(0.92, () => { if (c.counter) { c.counter = null; c.en = Math.min(c.enMax, c.en + s.cost * 0.6); } });
  },
  blink({ g, c, t, n, total, col, opts }) {
    const id = c.castId, m = Math.min(n, 5); c.lock(0.5 + m * 0.07, 'dash'); c.invuln = Math.max(c.invuln, 0.25);
    g.fx.burst(c.center(), col, 30, 7, [1.0, 0.05], 0.35); g.fx.column(c.pos.clone(), 3, 0.6, col[0], 0.3, 'cyl'); c.fig.root.visible = false;
    g.after(0.15, () => {
      c.fig.root.visible = true;
      if (!c.casting(id)) return;
      const dir = c.dirTo(t.pos); c.pos.copy(t.pos).addScaledVector(dir, 1.4); c.pos.y = t.pos.y; c.face(t.pos);
      g.fx.burst(c.center(), col, 30, 7, [1.0, 0.05], 0.35); g.fx.column(c.pos.clone(), 3, 0.6, col[0], 0.3, 'cyl');
      for (let k = 0; k < m; k++) g.after(0.03 + k * 0.07, () => { if (!c.casting(id)) return; const last = k === m - 1; c.pose(last ? 'a4s' : ['s1s', 's2s', 's3s'][k % 3], 30); g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.6 : -0.6), 2.1, k % 2 ? 1 : -1, col[0]); if (c.dist(t) < 3.4) g.hit(c, t, total / m, opts({ kx: last ? 8 : 0.4, ky: last ? 4 : 0.6, stun: last ? 34 : 22, heavy: last, down: last })); });
    });
  },
  buff({ g, c, s, col }) {
    c.lock(0.5, 'm_buff');
    const awaken = s.slot === 'awaken', secs = awaken ? 15 : s.slot === 'mode' ? 10 : 0;
    g.fx.burst(c.center(), col, 50, 9, [1.2, 0.1], 0.6, 3); g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 0.5, 6, 0.5, col[0]); g.fx.column(c.pos.clone(), 9, 1.2, col[0], 0.7, 'cyl');
    if (secs) { c.buff = { until: g.now + secs, dmg: awaken ? 1.4 : 1.3, armor: awaken }; } else g.heal(c, c.hpMax * 0.12);
  },
  // The ultimate, in three beats. 1: the day goes out in the hero's colour, a close-up, runes on the floor and in the sky.
  // 2: the hero's own disaster (THEMES, from data/looks.json), seen from high and wide. 3: one white frame, the great
  // blast, three shockwaves, every pillar thrown down, and the day comes back. 47% of the target's health.
  ult({ g, c, t, s, col }) {
    const total = t.hpMax * 0.47, theme = (c.hero.ult && c.hero.ult.theme) || 'storm', shape = (c.hero.ult && c.hero.ult.shape) || 'bolt', T1 = 1.25, T2 = 2.6, a0 = rgb(col[0]), a2 = rgb(col[2]);
    c.lock(T1 + T2 + 0.5, 'm_ult'); c.invuln = Math.max(c.invuln, T1 + T2 + 0.5);
    g.cine = { who: c, until: g.now + T1, name: s.name }; g.sky(1, c.hero.color); g.bars(true);
    g.banner(s.name, c.hero.name, c.hero.color, 'assets/heroes/ult_' + c.hero.id + '.png');
    for (let k = 0; k < 4; k++) g.after(k * 0.25, () => g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 3.2, 0.4, 0.5, col[0], UP, 0.05));      // rings closing in on the caster (a light column here filled the close-up with white)
    g.fx.mark(V(t.pos.x, 0.08, t.pos.z), 13, col[0], T1 + T2); g.fx.mark(V(t.pos.x, 0.08, t.pos.z), 7, col[0], T1 + T2);
    g.each(T1, () => { for (let k = 0; k < 3; k++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 5; g.fx.glow.emit(c.center().add(V(Math.cos(a) * r, rnd(2), Math.sin(a) * r)), V(-Math.cos(a) * r * 2, 1, -Math.sin(a) * r * 2), 0.45, [0.5, 0.05], [...a0, 0.5], [...a2, 0], 0.5); } });
    g.after(T1, () => {
      g.cine = { who: t, until: g.now + T2 + 0.6, wide: true, high: true };
      const landed = c.dist(t) < 80 && t.alive && t.invuln <= 0, blocked = landed && t.guarding() ? 0.5 : 1, at = flat(t.pos), hits = 12;
      if (landed) { t.stunT = Math.max(t.stunT, T2 + 0.2); t.state = 'hurt'; t.vel.set(0, 0, 0); }
      (THEMES[theme] || THEMES.storm)({ g, c, t, at, col, shape, T: T2 });
      for (let k = 0; k < hits; k++) g.after(0.25 + k * (T2 - 0.4) / hits, () => { if (landed && t.alive && g.phase === 'fight') { g.damage(c, t, total * blocked / hits, true); g.fx.hitSpark(t.center(), col, k % 3 === 0); t.stunT = Math.max(t.stunT, 0.5); } });
      g.after(T2, () => {                                              // the last beat
        const p = flat(t.pos); g.negative(80); g.after(0.08, () => g.impact('#ffffff', 60));
        { const big = thing(g, shape === 'bolt' || shape === 'beam' ? 'star' : shape, col, 2); big.position.copy(p).setY(3); big.lookAt(g.camPos()); g.each(1.1, (time, dt, f) => { big.scale.setScalar(5 + 13 * ease(f)); big.position.y = 5 + f * 5; if (big.userData.tick) big.userData.tick(time); big.traverse((o) => { if (o.material && o.material.transparent !== undefined) { o.material.transparent = true; o.material.opacity = Math.min(o.material.opacity, 1 - f ** 3); } }); }, () => g.scene.remove(big)); }
        for (let k = 0; k < 40; k++) g.fx.smoke.emit(p.clone().add(V(rnd(4), 0.5, rnd(4))), V(rnd(5), 2 + Math.random() * 4, rnd(5)), 2.5 + Math.random() * 2, [3, 9], [0.2, 0.2, 0.22, 0.6], [0.3, 0.3, 0.32, 0], 1.2, rnd(0.5));
        for (let k = 0; k < 3; k++) g.after(k * 0.12, () => g.fx.ring(p.clone().setY(0.3 + k * 0.6), 1, 26 + k * 8, 0.9, col[0], UP, 0.06));
        g.fx.burst(p.clone().setY(2), col, 110, 28, [2.2, 0.2], 0.9, 4, 0.16); g.fx.embers(p, col, 110, 28); g.fx.column(p, 24, 1.1, col[0], 0.4, 'cyl'); g.fx.decal(p, 9, 0x100d0a, 20, 0.6); g.fx.crack(p, 12, 25);
        g.fx.flash(p.clone().setY(8), col[0], 280, 0.5, 120); g.fx.shake = 1.1; g.blast(p, 30, 95, true);
        if (landed && t.alive) t.launch(c.dirTo(t.pos).multiplyScalar(10).setY(11));
        g.after(0.5, () => { g.sky(0); g.bars(false); });
      });
    });
  },
};

// each ultimate's own disaster, T seconds long, around the point `at`
// the hero's own thing, large, crossing the target again and again: blades for a storm of cuts, fists for a barrage
const pass = (g, t, col, shape, T, n, sc) => { for (let k = 0; k < n; k++) g.after(k * (T - 0.4) / n, () => { const a = k * 2.4 + rnd(0.4), d = V(Math.cos(a), rnd(0.15), Math.sin(a)), mid = t.center().setY(t.pos.y + 1.6), m = thing(g, shape, col, sc); g.each(0.34, (time, dt, f) => { m.position.copy(mid).addScaledVector(d, -11 + 22 * f); m.lookAt(m.position.clone().add(d)); if (m.userData.tick) m.userData.tick(time); g.fx.trail(m.position, col, 1.8, 0.4); }, () => g.scene.remove(m)); }); };
const rain = (g, T, n, fn) => { for (let k = 0; k < n; k++) g.after(k * T / n, () => fn(k)); };
const spot = (at, r) => at.clone().add(V(rnd(r), 0, rnd(r)));
const THEMES = {
  meteor({ g, c, at, col, shape, T }) { rain(g, T - 0.2, 14, (k) => strikeAt(g, c, spot(at, k % 3 ? 7 : 2), col, '', true, shape === 'bolt' ? 'boulder' : shape)); },
  giant({ g, at, col, shape, T }) {
    const m = thing(g, shape === 'bolt' ? 'fist' : shape, col, 11), from = at.clone().add(V(2, 13, -2)); m.position.copy(from); m.lookAt(at);      // in the picture from the first moment, and coming down
    g.fx.decal(at, 7, 0x0a0808, T + 1, 0.45);
    g.each(T, (time, dt, f) => { m.position.lerpVectors(from, at.clone().setY(4.5), f ** 1.3); m.scale.setScalar(11 + f * 3); if (m.userData.tick) m.userData.tick(time); for (let k = 0; k < 3; k++) g.fx.trail(m.position.clone().add(V(rnd(4), rnd(4), rnd(4))), col, 3, 0.6); }, () => g.scene.remove(m));
    rain(g, T, 6, () => g.fx.ring(at.clone().setY(0.2), 12, 1, 0.5, col[0], UP, 0.05));
  },
  storm({ g, at, col, T }) { g.fx.beamLine(at.clone().setY(70), at, col[0], 3, T); rain(g, T - 0.2, 20, (k) => { const p = spot(at, k % 4 ? 12 : 2); g.fx.bolt(p.clone().add(V(rnd(8), 50, rnd(8))), p, col[0], 0.35, k % 4 ? 0.5 : 0.9, 4); g.fx.flash(p.clone().setY(4), col[0], 200, 0.2, 50); g.fx.ring(p.clone().setY(0.15), 0.3, 5, 0.35, col[0]); g.fx.embers(p, col, 14); g.blast(p, 4, 30, true); g.fx.shake = Math.max(g.fx.shake, 0.35); }); },
  slashes({ g, c, t, col, shape, T }) { pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'sword' : shape, T, 8, 5); rain(g, T - 0.3, 16, (k) => { const a = Math.random() * 6.28, d = V(Math.cos(a), rnd(0.25), Math.sin(a)), mid = t.center(); g.fx.cutLine(mid.clone().addScaledVector(d, -18), mid.clone().addScaledVector(d, 18), 0.4); g.fx.slash(mid, a, 4.5, rnd(1.4), col[0], 0.22); if (k % 4 === 3) g.impact(col[0], 40); c.fig.root.visible = k % 2 === 0; }); g.after(T - 0.2, () => { c.fig.root.visible = true; }); },
  barrage({ g, c, t, col, shape, T }) { pass(g, t, col, ['bolt', 'beam', 'orb'].includes(shape) ? 'fist' : shape, T, 10, 3.6); const home = c.pos.clone(); rain(g, T - 0.3, 18, (k) => { const a = k * 2.4; c.pos.copy(t.pos).add(V(Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6)); c.face(t.pos); c.pose(['a1s', 'a2s', 'a3s', 'a4s'][k % 4], 40); g.fx.slash(t.center(), c.yaw, 2.4, rnd(1.2), col[0]); g.fx.burst(t.center(), col, 14, 9, [0.9, 0.05], 0.3); g.fx.ring(t.center(), 0.2, 3.5, 0.25, col[0], c.dirTo(t.pos), 0.1); }); g.after(T - 0.25, () => c.pos.copy(home)); },
  timestop({ g, t, at, col, T }) { g.impact('#cfd8ff', 200); const marks = []; rain(g, T * 0.6, 12, () => { const a = Math.random() * 6.28, d = V(Math.cos(a), rnd(0.3), Math.sin(a)), mid = t.center(); marks.push([mid.clone().addScaledVector(d, -14), mid.clone().addScaledVector(d, 14)]); g.fx.ring(mid, 0.2, 2, 0.5, 0xffffff, d, 0.03); }); g.after(T * 0.72, () => { g.impact('#ffffff', 60); marks.forEach(([a, b]) => g.fx.cutLine(a, b, 0.7)); g.fx.burst(t.center(), col, 60, 14, [1.4, 0.1], 0.6); }); const clock = thing(g, 'clock', col, 9); clock.position.set(at.x, 12, at.z - 6); g.each(T, (time) => clock.userData.tick(time * 3), () => g.scene.remove(clock)); },
  beam({ g, at, col, T }) { g.fx.beamLine(at.clone().setY(70), at, col[0], 7, T); g.fx.beamLine(at.clone().setY(70), at, 0xffffff, 2.4, T); rain(g, T, 12, () => { g.fx.ring(at.clone().setY(0.2), 1, 14, 0.5, col[0], UP, 0.06); g.fx.burst(at.clone().setY(1), col, 30, 14, [1.6, 0.1], 0.5, 6); g.fx.embers(at, col, 20, 16); g.blast(at, 8, 26, true); g.fx.shake = Math.max(g.fx.shake, 0.4); }); g.fx.flash(at.clone().setY(6), col[0], 400, T, 90); },
  vortex({ g, at, col, T }) { const core = at.clone().setY(7), orb = thing(g, 'orb', col, 1), a0 = rgb(col[0]); orb.position.copy(core); g.each(T, (time, dt, f) => { orb.scale.setScalar(2 + f * 9); for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = 10 + Math.random() * 14, p = core.clone().add(V(Math.cos(a) * r, rnd(5), Math.sin(a) * r)); g.fx.glow.emit(p, V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * 1.1).addScaledVector(core.clone().sub(p).normalize(), r * 1.5), 0.8, [0.6, 0.05], [...a0, 0.7], [1, 1, 1, 0], 1.2); } if (Math.random() < 0.2) g.blast(core, 26, -14, true); }, () => g.scene.remove(orb)); },
  flood({ g, at, col, T }) { rain(g, T - 0.6, 4, (k) => { const dir = V(Math.cos(k * 1.57 + 0.5), 0, Math.sin(k * 1.57 + 0.5)), p = at.clone().addScaledVector(dir, -30), m = g.fx.crescent(col[0], 34, 9); m.rotation.y = Math.atan2(dir.x, dir.z); g.each(1.3, (time, dt, f) => { p.addScaledVector(dir, 46 * dt); m.position.copy(p).setY(4); m.userData.age(f); for (let j = 0; j < 6; j++) { const q = p.clone().add(V(-dir.z, 0, dir.x).multiplyScalar(rnd(14))); g.fx.trail(q.setY(Math.random() * 4), col, 2.4, 0.6); } g.blast(p.clone().setY(1), 5, 20, true); }, () => g.scene.remove(m)); }); },
  swarm({ g, t, col, shape, T }) { const flock = Array.from({ length: 26 }, (_, i) => ({ m: thing(g, CREATURES.has(shape) ? shape : 'bird', col, 1.6), a: i * 0.9, h: 0.5 + (i % 7) * 0.9, r: 2 + (i % 5) * 1.6, s: 3 + (i % 4) })); g.each(T, (time, dt, f) => { flock.forEach((b) => { const a = b.a + time * b.s, r = b.r * (1.2 - f * 0.7); const p = V(t.pos.x + Math.cos(a) * r, t.pos.y + b.h, t.pos.z + Math.sin(a) * r); b.m.lookAt(p); b.m.position.copy(p); if (b.m.userData.tick) b.m.userData.tick(time); if (Math.random() < 0.3) g.fx.trail(p, col, 0.8, 0.3); }); }, () => flock.forEach((b) => g.scene.remove(b.m))); },
  quake({ g, c, at, col, shape, T }) { rain(g, T - 0.2, 18, (k) => { const a = k * 2.4, r = 1 + (k % 6) * 2.2, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); columnAt(g, p, col, c.hero.style, 5 + (k % 4) * 2.2, 1.2 + (k % 3) * 0.5, shape === 'bolt' ? 'boulder' : shape); g.fx.shake = Math.max(g.fx.shake, 0.4); g.fx.decal(p, 2.4, 0x15120f, 14, 0.7); }); },
  freeze({ g, t, at, col, T }) { rain(g, T * 0.7, 16, (k) => { const a = k * 2.4, r = 1.5 + (k % 5) * 2.4, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); g.fx.column(p, 4 + (k % 4) * 2, 1 + (k % 3) * 0.4, col[0], T - k * 0.1, 'cone', 0xd8f4ff); g.fx.dust(p, 4, 1.6); }); t.frozenT = Math.max(t.frozenT, T); g.after(T - 0.15, () => { g.fx.embers(t.center(), ['#ffffff', '#ffffff', '#bfe8ff'], 80, 22); }); },
  eclipse({ g, t, at, col, shape, T }) { if (CREATURES.has(shape)) THEMES.swarm({ g, t, col, shape, T }); const m = thing(g, shape === 'bolt' ? 'moon' : shape, col, 12); m.position.set(at.x, 13, at.z - 9); m.lookAt(g.camPos()); g.each(T, (time) => { m.position.y = 13 - time * 1.5; if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); rain(g, T - 0.3, 12, () => { const p = spot(at, 5); g.fx.beamLine(p.clone().setY(50), p, col[2], 1.6, 0.4); g.fx.burst(p.clone().setY(1), col, 26, 9, [1.4, 0.1], 0.5, 3); g.fx.ring(p.clone().setY(0.2), 0.3, 6, 0.4, col[0]); g.blast(p, 4, 26, true); }); },
  inferno({ g, at, col, T }) { rain(g, T - 0.2, 22, (k) => { const a = k * 2.4, r = (k % 7) * 1.7, p = at.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); g.fx.column(p, 8 + (k % 3) * 4, 1.3, col[0], 0.7, 'cyl'); g.fx.burst(p.clone().setY(1), col, 26, 8, [1.6, 0.2], 0.7, 9, 0.22); g.fx.embers(p, col, 16, 12); if (k % 3 === 0) { g.fx.explosion(p, 0.9); g.blast(p, 5, 30, true); } }); },
};

export function castSkill(g, c, slot) {
  const s = c.hero.skills[slot]; if (!s) return false;
  const t = c.foe, n = Math.max(1, Math.min(12, s.n || 1)), total = g.skillDmg(c, s), col = s.col || c.hero.fx;      // a skill may have its own element's colours (data/skillcolors.json)
  const opts = (o = {}) => Object.assign({ stun: 26, kx: 4, ky: 2, heavy: false, fx: s.fx || [], skill: true }, o);
  c.face(t.pos); c.castId++;
  g.fx.dust(c.pos, 3, 0.9);
  (KINDS[s.kind] || KINDS.shot)({ g, c, t, s: Object.assign({ slot }, s), n, per: total / n, total, col, opts });
  if ((s.fx || []).includes('heal')) g.heal(c, c.hpMax * 0.08);
  if ((s.fx || []).includes('armor')) c.armor = Math.max(c.armor, 1.0);
  return true;
}
