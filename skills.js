// skills.js: the 3D form of every skill. Each of the 2D game's 325 attack skills is given a "kind" (how it reaches the enemy)
// in heroes.json; a kind is staged here once, in the hero's own colours, with the skill's own damage, hit count and effects.
// g is the game (game.js): g.fx, g.after, g.each, g.hit, g.blast, g.now. c is the caster, t the target (both Fighters).
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const ease = (f) => 1 - (1 - f) ** 3;
const flat = (v) => v.clone().setY(0);
const SKY = new Set(['bolt', 'light', 'prism', 'moon', 'time', 'taiji', 'singularity', 'void', 'star']);       // styles whose strikes are bolts
const SOLID = { rock: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], crystal: [0xbfe8ff, 'cone'], ice: [0xcfefff, 'cone'], bone: [0xe8e0d0, 'cone'], salt: [0xf0f0f0, 'box'], magma: [0x4a2a20, 'cone'], sand: [0xd9b877, 'cone'], thorns: [0x3a5a2a, 'cone'], spore: [0x6a8a4a, 'cone'], shield: [0x8a909c, 'box'] };

// something that flies and hits: an orb by default, or any mesh (o.mesh)
function projectile(g, c, t, o) {
  const fx = g.fx, m = o.mesh || fx.orb(o.col[0], o.r);
  const p = o.from.clone(), v = o.dir.clone().multiplyScalar(o.speed);
  m.position.copy(p);
  let done = false;
  const end = (impact) => { if (done) return; done = true; g.scene.remove(m); fx.burst(p, o.col, impact ? 18 : 8, 7, [0.8, 0.05], 0.4); if (impact) g.blast(p, 2.5, 14, true); };
  g.each(o.life, (time, dt) => {
    if (done) return false;
    if (o.homing && t.alive) { const want = t.center().sub(p).normalize().multiplyScalar(o.speed); v.lerp(want, Math.min(1, o.homing * dt)).setLength(o.speed); }
    p.addScaledVector(v, dt); m.position.copy(p);
    if (o.spin) m.rotation.y += dt * o.spin;
    if (o.face) m.lookAt(p.clone().add(v));
    if (o.tick) o.tick(m, time, dt);
    fx.trail(p, o.col, o.r * 1.6);
    if (p.y < 0.12) { end(true); return false; }
    if (g.stageHit(p, o.r)) { end(true); return false; }
    if (t.alive && p.distanceTo(t.center()) < o.r + 0.75) { const r = g.hit(c, t, o.dmg, o.opts, p); if (r !== 'miss') { end(true); return false; } }
  }, () => end(false));
  return m;
}
function creature(g, col) {                                     // a little flying helper: body and two beating wings
  const grp = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: col[2] }), lit = new THREE.MeshBasicMaterial({ color: col[0], toneMapped: false });
  lit.color.multiplyScalar(1.6);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 5), dark); body.rotation.x = Math.PI / 2; grp.add(body);
  const wing = (s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), new THREE.MeshBasicMaterial({ color: col[2], side: THREE.DoubleSide })); w.geometry.translate(0.35 * s, 0, 0); w.rotation.x = -Math.PI / 2; const h = new THREE.Group(); h.add(w); grp.add(h); return h; };
  grp.userData.wings = [wing(1), wing(-1)];
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), lit); eye.position.z = 0.3; grp.add(eye);
  g.scene.add(grp); return grp;
}
const strikeAt = (g, c, at, col, style, big) => {
  const fx = g.fx;
  if (SKY.has(style)) fx.bolt(at.clone().add(V((Math.random() - 0.5) * 6, 45, (Math.random() - 0.5) * 6)), at, col[0], 0.35, big ? 0.5 : 0.3, 3);
  else fx.beamLine(at.clone().setY(40), at, col[0], big ? 1.4 : 0.8, 0.35);
  fx.burst(at.clone().setY(at.y + 0.5), col, big ? 40 : 22, big ? 12 : 8, [1.2, 0.1], 0.5, 2);
  fx.embers(at, col, big ? 30 : 14); fx.ring(at.clone().setY(at.y + 0.15), 0.4, big ? 7 : 4, 0.4, col[0]);
  fx.flash(at.clone().setY(at.y + 3), col[0], big ? 260 : 140, 0.3, 40); fx.decal(at, big ? 3 : 1.8, 0x15120f, 10, 0.7);
  fx.shake = Math.max(fx.shake, big ? 0.4 : 0.2); g.blast(at, big ? 5 : 3, big ? 40 : 18, true);
};
const columnAt = (g, at, col, style, h, r) => {
  const [solid, shape] = SOLID[style] || [0x30303a, 'cone'];
  g.fx.column(at, h, r, col[0], 0.9, shape, solid); g.fx.dust(at, 6, 1.4); g.fx.embers(at, col, 8, 7); g.blast(at, r + 1.2, 16, true);
};

export const KINDS = {
  shot({ g, c, t, n, per, col, opts }) {
    const fan = n <= 5;
    c.lock(0.34 + (fan ? 0 : n * 0.07), 'cast');
    for (let i = 0; i < n; i++) g.after(0.12 + (fan ? 0 : i * 0.07), () => {
      if (!c.casting()) return;
      const from = c.fig.hand(), dir = t.center().sub(from).normalize();
      if (fan && n > 1) dir.applyAxisAngle(UP, (i - (n - 1) / 2) * 0.17);
      g.fx.burst(from, col, 6, 3, [0.5, 0.05], 0.25, 0.3);
      projectile(g, c, t, { from, dir, speed: 30, r: 0.34, life: 1.6, homing: n > 1 ? 1.8 : 0.8, col, dmg: per, opts: opts({ kx: 5, ky: 1.5, stun: 24, heavy: n === 1 }) });
    });
  },
  rush({ g, c, t, n, per, col, opts }) {
    const dir = c.dirTo(t.pos), dist = Math.min(18, c.dist(t)), multi = n >= 4;
    const dur = 0.14 + dist / 50, go = multi ? Math.max(0, dist - 1.3) : dist + 2.4, start = c.pos.clone(), id = c.castId;
    c.lock(dur + (multi ? n * 0.075 + 0.2 : 0.22), 'dash'); c.armor = Math.max(c.armor, dur + 0.1);
    let met = false;
    const meet = () => {
      met = true;
      for (let k = 0; k < n; k++) g.after(k * 0.075, () => {
        if (!c.casting(id)) return;
        const last = k === n - 1;
        if (multi) c.fig.setPose(['a1s', 'a2s', 'a3s'][k % 3], 30);
        g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.5 : -0.5), 1.5, (k % 2 ? 1 : -1) * 0.9, col[0]);
        if (c.dist(t) < 3.2) g.hit(c, t, per, opts({ kx: last ? 9 : 0.6, ky: last ? 4 : 0.6, stun: last ? 34 : 22, heavy: last, down: last }));
      });
    };
    g.each(dur, (time, dt, f) => {
      if (!c.casting(id)) return false;
      const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, go * ease(f)); c.pos.y = y; c.vel.set(0, 0, 0);
      g.fx.trail(c.center(), col, 1.1); g.fx.trail(c.center().addScaledVector(dir, -0.6), col, 0.8);
      if (!met && flat(c.pos).distanceTo(flat(t.pos)) < 1.9 && Math.abs(c.pos.y - t.pos.y) < 2.2) meet();
    });
    g.fx.dust(c.pos, 6);
  },
  rise({ g, c, t, n, per, col, opts }) {
    const id = c.castId, d = c.dist(t), dir = c.dirTo(t.pos), start = c.pos.clone(), step = d < 8 ? Math.max(0, d - 1.2) : 0;
    c.lock(0.6, 'upw'); c.armor = Math.max(c.armor, 0.3);
    g.each(0.12, (time, dt, f) => { if (!c.casting(id)) return false; const y = c.pos.y; c.pos.copy(start).addScaledVector(dir, step * f); c.pos.y = y; g.fx.trail(c.center(), col, 0.9); });
    g.after(0.13, () => {
      if (!c.casting(id)) return;
      c.fig.setPose('ups', 30); c.vel.set(0, 13.5, 0); c.onGround = false;
      g.fx.column(c.pos.clone().addScaledVector(dir, 0.8), 5, 0.7, col[0], 0.5, 'cyl'); g.fx.dust(c.pos, 8);
      for (let k = 0; k < n; k++) g.after(k * 0.08, () => { if (c.casting(id) && c.dist(t) < 3) { g.fx.slash(t.center(), c.yaw, 1.4, 1.4, col[0]); g.hit(c, t, per, opts({ kx: 0.4, ky: 13, stun: 46, launch: true, heavy: k === n - 1 })); } });
    });
  },
  strike({ g, c, t, s, n, per, col, opts }) {
    c.lock(0.5, 'castUp');
    const at0 = (s.where === 'ahead' ? c.pos.clone().addScaledVector(c.dirTo(t.pos), 6) : t.pos.clone()).setY(0);
    g.fx.runeIn(at0.clone().setY(0.06), 2.2, col[0], 0.5 + n * 0.16, 3);
    for (let i = 0; i < n; i++) g.after(0.42 + i * 0.16, () => {
      const at = i === 0 ? at0 : flat(t.pos).add(V((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6));
      const last = i === n - 1; strikeAt(g, c, at, col, c.hero.style, last);
      if (flat(t.pos).distanceTo(at) < 2.1 && t.pos.y < 4.5) g.hit(c, t, per, opts({ kx: last ? 5 : 0.5, ky: last ? 5 : 1, stun: last ? 40 : 24, heavy: last }), at);
    });
  },
  pillar({ g, c, t, s, n, total, col, opts }) {
    c.lock(0.55, 'a4s');
    const m = Math.max(4, Math.min(7, n + 2)), from = c.pos.clone().addScaledVector(c.dirTo(t.pos), 2.2).setY(0), to = flat(t.pos), id = c.castId;
    let hits = 0;
    g.fx.dust(c.pos, 8); g.fx.shake = Math.max(g.fx.shake, 0.2);
    for (let i = 0; i < m; i++) g.after(0.14 + i * 0.075, () => {
      const last = i === m - 1;
      const at = s.where === 'target' ? to.clone().add(V(Math.cos(i * 2.4) * (last ? 0 : 1.3), 0, Math.sin(i * 2.4) * (last ? 0 : 1.3))) : from.clone().lerp(to, i / (m - 1));
      columnAt(g, at, col, c.hero.style, last ? 4.6 : 2.2 + i * 0.25, last ? 1.1 : 0.6);
      if (hits < 2 && flat(t.pos).distanceTo(at) < (last ? 2.1 : 1.5) && t.pos.y < 3.5) { hits++; g.hit(c, t, total / 2, opts({ kx: 1, ky: last ? 12 : 5, stun: 40, launch: last, heavy: true }), at); }
    });
  },
  wave({ g, c, t, n, total, col, opts }) {
    c.lock(0.42, c.fig.bladed ? 's3s' : 'cast');
    const m = Math.min(n, 4), per = total / m, id = c.castId;
    for (let k = 0; k < m; k++) g.after(0.14 + k * 0.22, () => {
      if (!c.casting(id) && k > 0) return;
      const dir = c.dirTo(t.pos), mesh = g.fx.crescent(col[0], 4.4 + k * 0.6, 2.2), p = c.pos.clone().setY(0.1).addScaledVector(dir, 1.2);
      mesh.rotation.y = Math.atan2(dir.x, dir.z); let hitDone = false;
      if (c.fig.bladed) g.fx.slash(c.center(), c.yaw, 1.8, 0.2, col[0]);
      g.each(1.25, (time, dt, f) => {
        p.addScaledVector(dir, 25 * dt); mesh.position.copy(p).setY(1.1); mesh.scale.setScalar(1 + f * 0.5);
        mesh.children[0].material.opacity = 0.75 * (1 - f * f);
        if (Math.random() < 0.7) g.fx.dust(p, 1, 1.2); g.fx.trail(p.clone().setY(0.9), col, 1.4);
        g.stageHit(p.clone().setY(1), 1.6, true);
        const rel = flat(t.pos).sub(flat(p)), along = rel.dot(dir), side = Math.abs(rel.x * dir.z - rel.z * dir.x);
        if (!hitDone && Math.abs(along) < 1.2 && side < 2.5 && t.pos.y < 2.8) { const r = g.hit(c, t, per, opts({ kx: 7, ky: 3.5, stun: 30, heavy: k === m - 1, down: k === m - 1 }), t.center()); if (r !== 'miss') hitDone = true; }
      }, () => g.scene.remove(mesh));
    });
  },
  beam({ g, c, t, n, total, col, opts }) {
    const m = Math.max(2, Math.min(n, 6)), dur = 0.45 + m * 0.06, id = c.castId;
    c.lock(dur + 0.3, 'cast2');
    g.fx.runeIn(c.center().addScaledVector(c.dirTo(t.pos), 0.9), 1.1, col[0], dur + 0.2, 4, c.dirTo(t.pos));
    g.after(0.2, () => {
      if (!c.casting(id)) return;
      const a = c.center().addScaledVector(c.dirTo(t.pos), 0.8), dir = t.center().sub(a).normalize(), b = a.clone().addScaledVector(dir, 46);
      g.fx.beamLine(a, b, col[0], 0.7, dur); g.fx.flash(a.clone().setY(a.y + 2.5), col[0], 80, dur, 30); g.fx.shake = Math.max(g.fx.shake, 0.3);
      for (let k = 0; k < 30; k++) g.fx.trail(a.clone().lerp(b, Math.random()), col, 1.2, 0.5);
      g.blast(a.clone().addScaledVector(dir, Math.min(46, c.dist(t))), 3, 20, true);
      for (let k = 0; k < m; k++) g.after(k * dur / m, () => {
        if (!c.casting(id)) return;
        const rel = t.center().sub(a), along = rel.dot(dir), off = rel.clone().addScaledVector(dir, -along).length();
        if (along > 0 && along < 46 && off < 1.25) g.hit(c, t, total / m, opts({ kx: 3, ky: 0.6, stun: 22, heavy: k === m - 1 }), t.center());
      });
    });
  },
  area({ g, c, t, n, total, col, opts }) {
    const m = Math.min(n, 4), R = 6.5, id = c.castId;
    c.lock(0.5 + m * 0.2, 'charge'); c.armor = Math.max(c.armor, 0.3);
    for (let k = 0; k < m; k++) g.after(0.2 + k * 0.22, () => {
      if (!c.casting(id)) return;
      const at = c.pos.clone(); c.fig.setPose('a4s', 30);
      g.fx.ring(at.clone().setY(at.y + 0.2), 0.6, R + k, 0.45, col[0], UP, 0.1); g.fx.burst(c.center(), col, 40, 11, [1.2, 0.1], 0.5, 1.5); g.fx.embers(at, col, 24, 12); g.fx.dust(at, 10, 2);
      g.fx.flash(c.center().setY(at.y + 3.5), col[0], 120, 0.35, 40); g.fx.shake = Math.max(g.fx.shake, 0.4); g.blast(at, R, 34, true);
      if (c.dist(t) < R + k && Math.abs(t.pos.y - c.pos.y) < 3.2) g.hit(c, t, total / m, opts({ kx: 9, ky: 5, stun: 34, heavy: true, down: k === m - 1 }), t.center());
    });
  },
  field({ g, c, t, s, total, col, opts }) {
    c.lock(0.34, 'castUp');
    const dur = Math.min(8, s.secs || 4), R = 3.6, follow = s.where === 'self' || !s.where;
    const at = follow ? c.pos.clone() : s.where === 'ahead' ? c.pos.clone().addScaledVector(c.dirTo(t.pos), 6) : t.pos.clone();
    at.y = 0;
    const rune = g.fx.runeIn(at.clone().setY(0.07), R, col[0], dur, 1.2), ticks = Math.round(dur / 0.5), orbs = follow ? [0, 1, 2].map(() => g.fx.orb(col[0], 0.26)) : [];
    let next = 0.3;
    g.each(dur, (time, dt) => {
      if (follow) { at.copy(c.pos).setY(0); rune.mesh.position.copy(at).setY(0.07); }
      orbs.forEach((o, i) => { const a = time * 5 + i * 2.094; o.position.set(at.x + Math.cos(a) * 1.7, c.pos.y + 1.1 + Math.sin(time * 3 + i) * 0.3, at.z + Math.sin(a) * 1.7); });
      for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28, r = R * Math.sqrt(Math.random()); g.fx.trail(V(at.x + Math.cos(a) * r, 0.2 + Math.random() * 1.6, at.z + Math.sin(a) * r), col, 0.7, 0.6); }
      if (time >= next) { next += 0.5; if (flat(t.pos).distanceTo(at) < R && t.pos.y < 3.2) g.hit(c, t, total * 1.2 / ticks, opts({ kx: 0.4, ky: 0.4, stun: 14, soft: true }), t.center()); }
    }, () => orbs.forEach((o) => g.scene.remove(o)));
  },
  summon({ g, c, t, n, total, col, opts }) {
    const m = Math.min(Math.max(n, 2), 6);
    c.lock(0.4 + m * 0.05, 'cast2');
    for (let i = 0; i < m; i++) g.after(0.1 + i * 0.14, () => {
      const side = V(Math.cos(c.yaw), 0, -Math.sin(c.yaw)).multiplyScalar((i % 2 ? 1 : -1) * (0.8 + i * 0.3));
      const from = c.pos.clone().add(side).setY(c.pos.y + 1.4 + (i % 3) * 0.4), mesh = creature(g, col);
      g.fx.burst(from, col, 8, 3, [0.6, 0.05], 0.3);
      projectile(g, c, t, { mesh, from, dir: c.dirTo(t.pos).add(side.multiplyScalar(0.3)).setY(0.25).normalize(), speed: 16, r: 0.45, life: 3.2, homing: 4.5, face: true, col, dmg: total / m,
        tick: (ms, time) => { const a = Math.sin(time * 28) * 0.9; ms.userData.wings[0].rotation.z = a; ms.userData.wings[1].rotation.z = -a; }, opts: opts({ kx: 2.5, ky: 1, stun: 22 }) });
    });
  },
  hold({ g, c, t, n, total, col, opts }) {
    c.lock(0.55, 'cast');
    const mark = g.fx.runeIn(t.center().setY(t.pos.y + 2.7), 1.3, col[0], 0.5, 6);
    g.each(0.36, () => { mark.mesh.position.copy(t.pos).setY(t.pos.y + 2.7); });
    g.after(0.36, () => {
      if (c.dist(t) > 34) return;
      const r = g.hit(c, t, total * 0.4, opts({ kx: 0, ky: 0, stun: 80, fx: [...new Set([...(opts().fx), 'stun'])] }), t.center());
      if (r !== 'hit') return;
      g.fx.column(t.pos.clone(), 3, 0.9, col[0], 1.3, 'cyl'); const m = Math.max(3, Math.min(n, 6));
      for (let k = 1; k <= m; k++) g.after(k * 0.3, () => { if (t.alive) { g.damage(c, t, total * 0.6 / m); g.fx.burst(t.center(), col, 8, 3, [0.7, 0.05], 0.4, 1); } });
    });
  },
  pull({ g, c, t, total, col, opts }) {
    const id = c.castId; c.lock(0.75, 'cast');
    g.after(0.15, () => {
      if (!c.casting(id) || c.dist(t) > 26) return;
      g.fx.line(c.fig.hand(), t.center(), col[0], 0.14, 0.45);
      if (g.hit(c, t, total * 0.3, opts({ kx: 0, ky: 0, stun: 44 }), t.center()) !== 'hit') return;
      const from = t.pos.clone(), to = c.pos.clone().addScaledVector(c.dirTo(t.pos), 1.5);
      g.each(0.3, (time, dt, f) => { t.pos.lerpVectors(from, to, ease(f)); t.vel.set(0, 0, 0); g.fx.trail(t.center(), col, 0.8); });
      g.after(0.36, () => { if (!c.casting(id)) return; c.fig.setPose('a4s', 30); g.fx.slash(t.center(), c.yaw, 1.6, 1.2, col[0]); g.hit(c, t, total * 0.7, opts({ kx: 9, ky: 4, stun: 36, heavy: true, down: true }), t.center()); });
    });
  },
  counter({ g, c, s, total, col }) {
    c.lock(0.95, 'brace');
    c.counter = { until: g.now + 0.9, total, cost: s.cost };
    g.fx.runeIn(c.pos.clone().setY(c.pos.y + 0.06), 1.5, col[0], 0.9, -5);
    g.each(0.9, () => { if (c.counter) g.fx.trail(c.center().add(V((Math.random() - 0.5) * 1.4, Math.random() - 0.3, (Math.random() - 0.5) * 1.4)), col, 0.5); });
    g.after(0.92, () => { if (c.counter) { c.counter = null; c.en = Math.min(c.enMax, c.en + s.cost * 0.6); } });
  },
  blink({ g, c, t, n, total, col, opts }) {
    const id = c.castId, m = Math.min(n, 5); c.lock(0.5 + m * 0.07, 'dash'); c.invuln = Math.max(c.invuln, 0.25);
    g.fx.burst(c.center(), col, 24, 6, [0.9, 0.05], 0.35); c.fig.root.visible = false;
    g.after(0.15, () => {
      c.fig.root.visible = true;
      if (!c.casting(id)) return;
      const dir = c.dirTo(t.pos); c.pos.copy(t.pos).addScaledVector(dir, 1.4); c.pos.y = t.pos.y; c.face(t.pos);
      g.fx.burst(c.center(), col, 24, 6, [0.9, 0.05], 0.35);
      for (let k = 0; k < m; k++) g.after(0.03 + k * 0.07, () => { if (!c.casting(id)) return; const last = k === m - 1; c.fig.setPose(last ? 'a4s' : ['s1s', 's2s', 's3s'][k % 3], 30); g.fx.slash(t.center(), c.yaw + (k % 2 ? 0.6 : -0.6), 1.5, k % 2 ? 1 : -1, col[0]); if (c.dist(t) < 3) g.hit(c, t, total / m, opts({ kx: last ? 8 : 0.4, ky: last ? 4 : 0.6, stun: last ? 34 : 22, heavy: last, down: last })); });
    });
  },
  buff({ g, c, s, col }) {
    c.lock(0.5, 'charge');
    const awaken = s.slot === 'awaken', secs = awaken ? 15 : s.slot === 'mode' ? 10 : 0;
    g.fx.runeIn(c.pos.clone().setY(c.pos.y + 0.06), 2.4, col[0], 1.2, 4); g.fx.burst(c.center(), col, 50, 9, [1.2, 0.1], 0.6, 3); g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2), 0.5, 5, 0.5, col[0]);
    if (secs) { c.buff = { until: g.now + secs, dmg: awaken ? 1.4 : 1.3, armor: awaken }; } else g.heal(c, c.hpMax * 0.12);
  },
  // the ultimate: the world dims, a close-up, then a long barrage worth 47% of the target's health
  ult({ g, c, t, s, col }) {
    const total = t.hpMax * 0.47, hits = 12, id = c.castId;
    c.lock(3.4, 'castUp'); c.invuln = Math.max(c.invuln, 3.4);
    g.cine = { who: c, until: g.now + 1.1, name: s.name };
    g.banner(s.name, c.hero.name, c.hero.color);
    for (let k = 0; k < 2; k++) g.fx.runeIn(c.pos.clone().setY(c.pos.y + 0.1 + k * 2.6), 3 - k * 1.2, col[0], 1.3, k % 2 ? -3 : 3);
    g.fx.burst(c.center(), col, 24, 6, [0.8, 0.1], 0.8, 3, 0.12);
    g.each(1.1, () => { g.fx.trail(c.center().add(V((Math.random() - 0.5) * 5, Math.random() * 4 - 1, (Math.random() - 0.5) * 5)), col, 0.9, 0.5); });
    g.after(1.1, () => {
      g.cine = { who: t, until: g.now + 2.1, wide: true };
      let landed = c.dist(t) < 60 && t.alive && t.invuln <= 0;
      const blocked = landed && t.guarding() ? 0.5 : 1;
      if (landed) { t.stunT = Math.max(t.stunT, 2.1); t.state = 'hurt'; t.vel.set(0, 0, 0); }
      for (let k = 0; k < hits; k++) g.after(k * 0.15, () => {
        const last = k === hits - 1, at = flat(t.pos).add(last ? V() : V((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
        if (k % 3 === 2) { g.fx.slash(t.center(), Math.random() * 6.28, 3, (Math.random() - 0.5) * 2.4, col[0], 0.22); g.fx.burst(t.center(), col, 20, 9, [1, 0.1], 0.4); } else strikeAt(g, c, at, col, c.hero.style, last);
        if (landed && t.alive) { g.damage(c, t, total * blocked / hits, true); t.stunT = Math.max(t.stunT, 0.4); }
        if (last) { g.fx.explosion(at, 1.6); g.fx.ring(at.clone().setY(0.3), 1, 18, 0.8, col[0]); g.blast(at, 12, 70, true); if (landed && t.alive) { t.launch(c.dirTo(t.pos).multiplyScalar(9).setY(9)); } }
      });
    });
  },
};

export function castSkill(g, c, slot) {
  const s = c.hero.skills[slot]; if (!s) return false;
  const t = c.foe, n = Math.max(1, Math.min(12, s.n || 1)), total = g.skillDmg(c, s), col = c.hero.fx;
  const opts = (o = {}) => Object.assign({ stun: 26, kx: 4, ky: 2, heavy: false, fx: s.fx || [], skill: true }, o);
  c.face(t.pos); c.castId++;
  g.fx.runeIn(c.pos.clone().setY(c.pos.y + 0.05), 1.3, col[0], 0.5, 5);
  (KINDS[s.kind] || KINDS.shot)({ g, c, t, s: Object.assign({ slot }, s), n, per: total / n, total, col, opts });
  if ((s.fx || []).includes('heal')) g.heal(c, c.hpMax * 0.08);
  if ((s.fx || []).includes('armor')) c.armor = Math.max(c.armor, 1.0);
  return true;
}
