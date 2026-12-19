// openworld.js: the open world's enemies and how one hero fights many of them (the map itself is stage_open.js).
// The duel code is left as it is: every skill still aims at one fighter, `c.foe`. This file gives the player a foe to
// aim at (the nearest enemy in front, or a point ahead when there is none), runs every enemy as the duel's own bot,
// and spreads a blow that lands to the enemies standing round it. It reaches the game through five of its calls
// (hit, ko, blast, wreck, stageHit), wrapped once here and passed straight through whenever the open world is off.
//   Shades: dark copies of the heroes, weak, that step out of the rifts. Champions: a rival hero at full strength.
//   Rifts: six of them. Each wakes when you come near, sends three packs, and closes when the last pack is beaten.
//   Keys on top of the fighting keys: G calls a pack now, F takes the next target, left / right arrows or a mouse
//   drag turn the camera when no enemy is targeted.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const VIOLET = ['#b26bff', '#f0d9ff', '#5a2ca0'], MAX_ALIVE = 7, LOCK = 19, UNLOCK = 27;
const blank = () => ({ move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, guard: false, charge: false, skill: null });
const IDLE = blank();
const pick = (list) => list[(Math.random() * list.length) | 0];
// marks on the ground and in the air, so an enemy is never taken for the hero (round 1's review): a ring under each, a
// crown over a champion, an arrow over the one you are aiming at
const RING = new THREE.RingGeometry(0.56, 0.74, 28), RING2 = new THREE.RingGeometry(0.92, 1.06, 32), GEM = new THREE.OctahedronGeometry(0.2, 0);
const flatMat = (color, opacity = 0.9) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const M_SHADE = flatMat(0xb26bff, 0.85), M_CHAMP = flatMat(0xffc23a, 0.95), M_AIM = flatMat(0xfff06a, 0.95), M_GOLD = new THREE.MeshBasicMaterial({ color: 0xffc23a }), M_YEL = new THREE.MeshBasicMaterial({ color: 0xfff06a });

export class OpenWorld {
  // c: { g, scene, fx, snd, camera, Fighter, HEROES, DATA, ROSTER, bot, stage(), houses, camDir, held, pressed, $, toast, sun, canvas }
  constructor(c) {
    this.c = c; this.on = false; this.foes = []; this.rifts = []; this.orbs = []; this.queue = []; this.pool = new Map(); this.shades = new Map();
    this.yaw = Math.PI / 2; this.free = { pos: V(), state: 'move' }; this.look = this.free; this.tgt = null; this.dummy = null; this.me = null;
    this.dragX = 0; this.dragging = false; this.stat = this.fresh();
    this.aim = new THREE.Mesh(GEM, M_YEL); this.aim.scale.set(1, 1.9, 1); this.aimRing = new THREE.Mesh(RING2, M_AIM); this.aimRing.rotation.x = -Math.PI / 2; this.aim.visible = this.aimRing.visible = false;
    this.patch(); this.dom(); this.pointer();
  }
  fresh() { return { kills: 0, champions: 0, closed: 0, falls: 0, relics: 0, packs: 0, spawned: 0, cycle: 0, wrecked: 0, t: 0, splash: 0, swept: 0 }; }

  // ───────── the five calls of the game that the open world listens to ─────────
  patch() {
    const g = this.c.g, self = this, hit0 = g.hit, ko0 = g.ko, blast0 = g.blast, wreck0 = g.wreck, stageHit0 = g.stageHit;
    this.hit0 = hit0;
    g.hit = function (att, def, dmg, o, at) { return self.on ? self.hit(this, att, def, dmg, o, at) : hit0.call(this, att, def, dmg, o, at); };
    g.ko = function (def, att, word) { return self.on ? self.ko(def, att) : ko0.call(this, def, att, word); };
    g.blast = function (at, r, power, quiet) { if (self.on) self.sweep(this, at, r); return blast0.call(this, at, r, power, quiet); };
    g.wreck = function (p, r, power) { if (self.on) self.sweep(this, p, r); return wreck0.call(this, p, r, power); };
    g.stageHit = function (p, r, soft) { if (self.on) self.sweep(this, p, r + 0.4); return stageHit0.call(this, p, r, soft); };
    // cracks in the ground fade sooner here: with eight fighters thrown about, the long-lived ones covered the streets in black
    const fx = this.c.fx, crack0 = fx.crack.bind(fx); fx.crack = (at, radius = 3, life = 14) => (self.on ? crack0(at, radius * 0.8, Math.min(life, 3)) : crack0(at, radius, life));
  }
  // a blow: an enemy's is weaker by its kind; yours that lands also strikes the enemies standing round the one it hit
  hit(gm, att, def, dmg, o = {}, at) {
    if (att.team === def.team) return 'miss';
    if (att.dmgK) dmg *= att.dmgK;
    // a shade's blow hurts but does not stop a skill you have begun (two at your back would never let one out); a champion's does
    if (def === this.me && def.state === 'cast' && att.kind === 'shade') def.armor = Math.max(def.armor, 0.05);
    // nor does it throw you: a flinch, no launch, no knockdown (seven of them kept a hero off their feet more than half the time)
    if (def === this.me && att.kind === 'shade') o = Object.assign({}, o, { stun: Math.min(o.stun || 20, 14), launch: false, down: false, ky: Math.min(o.ky || 0, 0), kx: (o.kx ?? 3) * 0.5 });
    const r = this.hit0.call(gm, att, def, dmg, o, at);
    if (r === 'hit' && def === this.me && att.kind === 'shade') this.restT = this.stat.t + 0.75;      // and the others hold off for a moment
    if (r === 'hit' && !o.splash && att.team === 0) {
      const R = o.heavy ? 3.4 : 2.3, so = Object.assign({}, o, { splash: true });
      for (const f of this.foes) if (f !== def && f.alive && Math.hypot(f.pos.x - def.pos.x, f.pos.z - def.pos.z) < R && Math.abs(f.pos.y - def.pos.y) < 2.5) { this.stat.splash++; this.hit0.call(gm, att, f, dmg * 0.7, so); }
    }
    return r;
  }
  // a skill's path: whatever it wrecks or blasts on its way also strikes the enemies there (the one it aims at is the skill's own business)
  sweep(gm, p, r) {
    const g = this.c.g, tag = g.tag; if (this.sweeping || !tag || !tag.c || tag.c.team !== 0 || g.phase !== 'fight') return;
    const c = tag.c; this.sweeping = true;
    try {
      for (const f of this.foes) {
        if (!f.alive || f === c.foe) continue;
        if (Math.hypot(f.pos.x - p.x, f.pos.z - p.z) > r + 0.7 || Math.abs(f.pos.y + 1 - p.y) > r + 2.2) continue;
        if (f.swId === tag.id && g.now - f.swT < 0.5) continue;
        f.swId = tag.id; f.swT = g.now; this.stat.swept++;
        this.hit0.call(g, c, f, g.skillDmg(c, tag.s) * (tag.slot === 'ult' ? 0.75 : 0.55), { skill: true, heavy: true, kx: 6, ky: 5, stun: 30, splash: true });
      }
    } finally { this.sweeping = false; }
  }
  // a knockout ends nothing here: an enemy is gone, you get up again
  ko(def, att) {
    const { g, fx, snd } = this.c; if (!def.alive) return;
    def.alive = false; def.hp = 0; def.state = 'dead'; def.atk = null; def.castId++;
    def.vel.copy(att && att.dirTo ? att.dirTo(def.pos) : V(0, 0, 1)).multiplyScalar(7).setY(8); def.onGround = false;
    if (def === this.me) {
      this.stat.falls++; this.deadT = 2.6; snd.play('ko'); g.impact('#ffffff', 80);
      const fed = this.rifts.filter((r) => r.state === 'open' && r.pack > 0).sort((a, b) => Math.hypot(a.x - def.pos.x, a.z - def.pos.z) - Math.hypot(b.x - def.pos.x, b.z - def.pos.z))[0];
      if (fed) fed.pack--;                                             // falling costs: the nearest open rift sends one of its packs again
      g.banner('DOWN', fed ? 'The rift feeds on your fall: a pack returns' : 'You rise again where you fell', '#ff8080', '', 2400);
      return;
    }
    def.deadT = 0; this.stat.kills++;
    const boss = def.kind === 'champion', at = def.center();
    fx.burst(at, boss ? def.hero.fx : VIOLET, boss ? 60 : 26, boss ? 12 : 8, [1.1, 0.08], 0.7, 2); fx.ring(at, 0.3, boss ? 9 : 4, 0.5, boss ? def.hero.fx[0] : VIOLET[0], UP, 0.08);
    snd.play('ko', { g: boss ? 1 : 0.45, p: boss ? 1 : 1.5 });
    if (this.me && this.me.alive) this.me.en = Math.min(this.me.enMax, this.me.en + (boss ? 80 : 16));
    if (boss) { this.stat.champions++; g.banner('CHAMPION DOWN', def.hero.name + ' falls', def.hero.color, '', 1800); g.impact('#ffffff', 80); if (!window.__manual) { g.timeScale = 0.3; setTimeout(() => { g.timeScale = 1; }, 520); } }
    if (boss || Math.random() < 0.3) this.orb(def.pos, boss ? 90 : 34);
  }

  // ───────── a round begins and ends ─────────
  begin() {
    const { g, $, snd } = this.c, S = this.c.stage(); this.clear();
    if (g.dummy || !S || !S.open) { this.on = false; return; }       // training and the tests: a plain duel on the open map
    this.on = true; this.S = S; this.O = S.open; this.stat = this.fresh();
    const [me, d] = g.P; this.me = me; this.dummy = d;
    me.team = 0; me.pos.set(this.O.spawn[0], 0, this.O.spawn[1]); this.yaw = Math.PI / 2; me.yaw = this.yaw;
    { const t0 = me.fig.tint.bind(me.fig); me.fig.tint = (col, a) => t0(col, a * 0.45); }      // struck: a paler flash than the duel's; in round 1's stills the hero went white among white-flashing enemies
    for (const ch of this.O.chests) { ch.got = false; ch.seen = false; }
    this.c.scene.add(this.aim, this.aimRing); $('banner').style.zoom = 0.62; $('banner').style.top = '19%';
    d.team = 9; d.alive = false; d.fig.root.visible = false; d.pos.set(me.pos.x + 9.5, 0, me.pos.z);
    this.tgt = null; this.look = this.free; this.free.pos.copy(d.pos); this.c.camDir.set(-1, 0, 0);
    this.deadT = 0; this.restT = 0; this.swingT = 0; this.smokeT = 0; this.callCd = 0; this.calls = 0; this.mapT = 0; this.place = null; this.scoutT = 3.2; this.doneT = 0;
    const ids = this.c.DATA.heroes.map((h) => h.id).filter((id) => id !== me.hero.id);
    this.cast = []; while (this.cast.length < 8 && ids.length) this.cast.push(ids.splice((Math.random() * ids.length) | 0, 1)[0]);     // this run's shades: eight heroes' copies
    this.rifts = this.O.rifts.map((o, i) => this.rift(o, i));
    this.box.style.display = 'block'; $('w0').style.visibility = $('w1').style.visibility = 'hidden'; this.frame(null);
    $('hint').innerHTML = '<b>G</b> call a pack &nbsp; <b>F</b> next target &nbsp; <b>&larr; &rarr;</b> or drag: look<br><b>Tab</b> keys &nbsp; <b>Esc</b> pause &nbsp; <b>M</b> sound';
    g.banner('THE SHATTERED VALE', 'Close the rifts. Break anything in your way.', '#d9b8ff', '', 2600); snd.play('gong');
    this.mapStatic();
  }
  // every enemy, rift and orb is taken away (a new round, or back to the hero select)
  clear() {
    const { scene, $ } = this.c;
    for (const f of this.foes) this.drop(f);
    if (this.dummy) { scene.remove(this.dummy.fig.root); scene.remove(this.dummy.ice); }
    for (const r of this.rifts) if (r.mesh) scene.remove(r.mesh);
    for (const o of this.orbs) scene.remove(o.mesh);
    scene.remove(this.aim, this.aimRing); $('banner').style.zoom = ''; $('banner').style.top = '';
    this.foes = []; this.rifts = []; this.orbs = []; this.queue = []; this.tgt = null; this.dummy = null; this.me = null; this.on = false;
    this.box.style.display = 'none'; for (const el of this.bars) el.style.display = 'none';
    if ($('w0')) { $('w0').style.visibility = $('w1').style.visibility = ''; $('sideB').style.visibility = ''; }
  }
  // a figure waiting in the pool for this hero, so a shade that comes back does not build its body again
  figure(hero) { const L = this.pool.get(hero); if (!L || !L.length) return null; const f = L.pop(); f.root.visible = true; f.root.scale.setScalar(1); f.tint(0, 0); if (f.unspin) f.unspin(); f.snap(f.stance); return f; }
  drop(f) { const { scene } = this.c; scene.remove(f.fig.root); scene.remove(f.ice); if (f.mark) scene.remove(f.mark); if (f.crown) scene.remove(f.crown); f.ice.geometry.dispose(); f.ice.material.dispose(); if (!this.pool.has(f.hero)) this.pool.set(f.hero, []); this.pool.get(f.hero).push(f.fig); }

  // ───────── enemies ─────────
  // a hero's shade: its body and skills, drained of colour, a streak of the hero's own colour left in the trim
  shade(id) {
    if (!this.shades.has(id)) { const h = this.c.HEROES[id]; this.shades.set(id, Object.assign({}, h, { name: 'Shade of ' + h.name, title: 'Rift-born', shade: true, look: Object.assign({}, h.look, { skin: '#7d7396', hair: '#17121f', cloth: '#2b2438', trim: h.color, dark: '#15121c', eye: '#ff4466', shirt: '#3a3048' }) })); }
    return this.shades.get(id);
  }
  // is this spot open ground? Not in a standing building, not outside the vale
  open(x, z, pad = 0.7) {
    if (Math.hypot(x, z) > this.O.R - 2) return false;
    for (const hs of this.c.houses) { if (!hs.alive) continue; const dx = x - hs.x, dz = z - hs.z, c = Math.cos(hs.yaw), s = Math.sin(hs.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < hs.hw + pad && Math.abs(lz) < hs.hd + pad) return false; }
    return true;
  }
  spot(x, z, r0, r1) { for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.open(px, pz)) return [px, pz]; } return [x, z]; }
  // n shades (and a champion) are on their way: one every third of a second, each out of its own tear in the air
  pack(x, z, n, champion, rift, level = 0) {
    this.stat.packs++;
    for (let i = 0; i < n; i++) this.queue.push({ t: this.stat.t + 0.25 + i * 0.34, x, z, id: pick(this.cast), kind: 'shade', rift, level });
    const ids = this.c.ROSTER.filter((id) => id !== this.me.hero.id); for (let c = 0; c < Number(champion); c++) this.queue.push({ t: this.stat.t + 0.5 + (n + c * 2) * 0.34, x, z, id: ids.splice((Math.random() * ids.length) | 0, 1)[0], kind: 'champion', rift, level });
  }
  spawn(q) {
    const { g, fx, snd, Fighter, HEROES } = this.c, boss = q.kind === 'champion', [x, z] = this.spot(q.x, q.z, 2.5, 6.5);
    const f = new Fighter(boss ? HEROES[q.id] : this.shade(q.id), 1);
    f.team = 1; f.kind = q.kind; f.rift = q.rift; f.foe = this.me; f.pos.set(x, 0, z); f.face(this.me.pos); f.spawnT = 0.55; f.invuln = 0.6; f.deadT = 0;
    const cyc = this.stat.cycle;
    if (boss) { f.hpMax = f.hp = 300 + 60 * cyc; f.dmgK = 0.85; f.diff = cyc ? 'hard' : 'normal'; f.fig.root.scale.setScalar(1.2); }
    else { f.hpMax = f.hp = 62 + 14 * cyc + 5 * q.level; f.enMax = 75; f.en = 30; f.dmgK = 0.7; f.diff = cyc > 1 ? 'normal' : 'easy'; }
    f.fig.root.position.copy(f.pos); f.fig.root.rotation.y = f.yaw;
    if (!f.fig.owTint) { const t0 = f.fig.tint.bind(f.fig); f.fig.tint = boss ? (col, a) => t0(col, a * 0.6) : (col, a) => t0(a > 0 ? 0xb26bff : 0, a * 0.75); f.fig.owTint = true; }      // a shade struck flashes violet, not white
    if (!boss && !f.fig.owNoShadow) { f.fig.root.traverse((o) => { o.castShadow = false; }); f.fig.owNoShadow = true; }      // a shade casts no shadow (its ring marks its feet): a third fewer draws with seven of them
    f.mark = new THREE.Mesh(RING, boss ? M_CHAMP : M_SHADE); f.mark.rotation.x = -Math.PI / 2; f.mark.scale.setScalar(boss ? 1.5 : 1); f.mark.visible = false; this.c.scene.add(f.mark);
    if (boss) { f.crown = new THREE.Mesh(GEM, M_GOLD); f.crown.scale.set(1.3, 1.3, 1.3); this.c.scene.add(f.crown); }
    this.foes.push(f); this.stat.spawned++;
    const at = V(x, 0.1, z), col = boss ? f.hero.fx : VIOLET;
    fx.bolt(V(x + (Math.random() - 0.5) * 2, 9, z + (Math.random() - 0.5) * 2), at, col[0], 0.35, boss ? 0.5 : 0.3, 2); fx.burst(V(x, 1, z), col, boss ? 40 : 18, 6, [0.9, 0.06], 0.5, 1.5); fx.ring(at, 0.3, boss ? 4.5 : 2.4, 0.4, col[0], UP, 0.07);
    snd.play('dash', { p: boss ? 0.6 : 1.3, g: 0.7, gap: 0.05 });
    if (boss) { g.banner('A CHAMPION', f.hero.name + ', ' + f.hero.title, f.hero.color, '', 1700); fx.shake = Math.max(fx.shake, 0.3); }
    return f;
  }
  // G: a pack ahead of you, now. Every fourth call brings a champion with it
  call() {
    if (this.callCd > 0 || !this.me.alive) return false;
    const fwd = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), [x, z] = this.spot(this.me.pos.x + fwd.x * 11, this.me.pos.z + fwd.z * 11, 0, 4);
    this.calls++; this.callCd = 1.2; this.pack(x, z, 3, this.calls % 4 === 0, null, this.calls >> 2); this.c.toast(this.calls % 4 === 0 ? 'A pack, and a champion' : 'A pack of Shades'); return true;
  }

  // ───────── rifts ─────────
  rift(o, i) {
    const grp = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: 0xc58cff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), dark = new THREE.MeshBasicMaterial({ color: 0x1c1228 });
    const sh = new THREE.Shape(); [[0, 0], [0.38, 1.2], [0.12, 2.2], [0.52, 3.4], [0.1, 4.7], [0, 6.2], [-0.14, 4.4], [-0.48, 3.2], [-0.1, 2.0], [-0.34, 1.0]].forEach(([x, y], k) => (k ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const geo = new THREE.ShapeGeometry(sh), tear = new THREE.Group();
    for (const a of [0, Math.PI / 2]) { const m = new THREE.Mesh(geo, glow); m.rotation.y = a; tear.add(m); }
    grp.add(tear);
    // dark shards round its foot, knee-high: taller ones stood between the camera and a fight at the rift
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), dark), s = 0.28 + ((k * 7 + i * 3) % 5) * 0.07; m.scale.set(s, s * (1.8 + (k % 3) * 0.4), s); m.position.set(Math.cos(a) * 2.0, s * 0.7, Math.sin(a) * 2.0); m.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); m.castShadow = true; grp.add(m); }
    grp.position.set(o.x, 0, o.z); this.c.scene.add(grp);
    const place = this.O.places.find((p) => p.id === o.place);
    grp.visible = !o.final; if (o.final) grp.scale.setScalar(1.5);
    return { x: o.x, z: o.z, place, mesh: grp, tear, glow, state: o.final ? 'sealed' : 'asleep', final: !!o.final, pack: 0, nextT: 0, i };
  }
  riftStep(r, dt) {
    const { g, fx, snd } = this.c, me = this.me, t = this.stat.t, d = Math.hypot(me.pos.x - r.x, me.pos.z - r.z);
    if (r.state === 'closed') return;
    // the Great Rift at the Crossroads stays sealed until every other rift is closed
    if (r.state === 'sealed') { if (this.rifts.every((q) => q === r || q.state === 'closed')) { r.state = 'asleep'; r.mesh.visible = true; g.banner('THE GREAT RIFT', 'It tears open at the Crossroads', '#ffd0ff', '', 3000); snd.play('gong', { p: 0.5 }); } return; }
    const mine = this.foes.filter((f) => f.rift === r && f.alive).length + this.queue.filter((q) => q.rift === r).length;
    if (r.state === 'asleep') {
      r.tear.scale.set(0.3, 0.3 + 0.03 * Math.sin(t * 2 + r.i), 0.3); r.glow.opacity = 0.35;
      if (d < 34 && me.alive && g.phase === 'fight') { r.state = 'open'; r.pack = 0; r.nextT = t + 0.6; g.banner('A RIFT OPENS', r.place.name, '#d9b8ff', '', 1900); snd.play('gong', { p: 0.7 }); fx.shake = Math.max(fx.shake, 0.3); fx.burst(V(r.x, 2.5, r.z), VIOLET, 50, 10, [1.2, 0.08], 0.8, 2); }
      return;
    }
    // open: it grows, crackles, and sends its packs one after another
    const k = 1 + 0.08 * Math.sin(t * 7 + r.i); r.tear.scale.set(k, 1 + 0.04 * Math.sin(t * 5), k); r.tear.rotation.y += dt * 0.6; r.glow.opacity = 0.75 + 0.2 * Math.sin(t * 9);
    if (d < 60 && Math.random() < dt * 14) fx.trail(V(r.x + (Math.random() - 0.5) * 1.6, Math.random() * 5.5, r.z + (Math.random() - 0.5) * 1.6), VIOLET, 0.6, 0.6);
    const cyc = this.stat.cycle, PACKS = r.final ? [[4 + cyc, 0], [4 + cyc, 1], [3 + cyc, 2]] : [[3 + cyc, 0], [4 + cyc, 0], [3 + cyc, 1]];
    if (r.pack < PACKS.length) {
      if (mine <= 1 && t > r.nextT && this.foes.filter((f) => f.alive).length + this.queue.length <= MAX_ALIVE - 2) { const [n, boss] = PACKS[r.pack]; this.pack(r.x, r.z, n, boss, r, r.pack); r.pack++; r.nextT = t + 2.2; }
    } else if (mine === 0 && t > r.nextT) {
      r.state = 'closed'; this.stat.closed++; this.c.scene.remove(r.mesh);
      const at = V(r.x, 2.5, r.z); fx.burst(at, VIOLET, 90, 16, [1.5, 0.1], 1.0, 3); fx.ring(V(r.x, 0.2, r.z), 0.5, 16, 0.9, VIOLET[0], UP, 0.12); fx.flash(at, 0xc58cff, 700, 0.5, 60); fx.shake = Math.max(fx.shake, 0.5); snd.play('perfect', { p: 0.6 });
      const left = this.rifts.filter((q) => q.state !== 'closed').length;
      g.banner(r.final ? 'THE GREAT RIFT IS CLOSED' : 'RIFT CLOSED', left ? `${this.rifts.length - left} of ${this.rifts.length}  ·  ${r.place.name} is safe` : 'The last one', '#bfffd0', '', 2200);
      if (me.alive) g.heal(me, me.hpMax * 0.4);
      if (!left) this.doneT = 3.2;
    }
  }

  // ───────── health dropped by the fallen ─────────
  orb(p, heal) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(heal > 50 ? 0.34 : 0.22, 0), new THREE.MeshBasicMaterial({ color: 0x7dffa0 }));
    m.position.set(p.x, 0.9, p.z); this.c.scene.add(m); this.orbs.push({ mesh: m, heal, t: 0, x: p.x, z: p.z });
  }

  // ───────── every tick, before the player moves: keys, the camera's heading, whom the player aims at ─────────
  pre(dt, live) {
    const { g, held, pressed, camDir } = this.c, me = this.me; this.stat.t += dt; this.callCd -= dt; g.clock = 99;
    if (live) { if (pressed.has('KeyG')) this.call(); if (pressed.has('KeyF')) this.next(); }
    // you fell: up again where you lay, the enemies thrown back
    if (!me.alive) { this.deadT -= dt; if (this.deadT <= 0 && me.onGround) this.rise(); }
    // the target: kept while it lives and stays near, else the nearest in front
    let t = this.tgt;
    if (t && (!t.alive || me.dist(t) > UNLOCK)) t = null;
    if (!t) t = this.nearest(LOCK);
    this.swingT -= dt; if (t !== this.tgt) { this.tgt = t; this.frame(t); this.swingT = 0.7; }
    if (t) { this.look = t; this.yaw = Math.atan2(-camDir.x, -camDir.z); }
    else {
      // no enemy: the camera stays behind you; arrows or a drag turn it, and it comes round slowly as you run sideways
      let turn = (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0);
      this.yaw += turn * 2.4 * dt - this.dragX * 0.006;
      if (!turn && !this.dragging && me.state === 'move') { const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw), lat = (me.vel.x * rx + me.vel.z * rz) / 6.4; this.yaw -= lat * 0.9 * dt; }
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      camDir.set(-fx, 0, -fz); this.free.pos.set(me.pos.x + fx * 9.5, 0, me.pos.z + fz * 9.5); this.look = this.free;
    }
    this.dragX = 0;
    // with no enemy to aim at, skills and blows go where the hero faces: a point nine and a half metres ahead
    const d = this.dummy; d.pos.set(me.pos.x + Math.sin(me.yaw) * 9.5, 0, me.pos.z + Math.cos(me.yaw) * 9.5);
    me.foe = t || d; g.P[1] = me.foe;
    this.aim.visible = this.aimRing.visible = !!t;
    if (t) { this.aim.position.set(t.pos.x, t.pos.y + (t.kind === 'champion' ? 3.25 : 2.6) + 0.1 * Math.sin(this.stat.t * 6), t.pos.z); this.aim.rotation.y += dt * 4; this.aimRing.position.set(t.pos.x, Math.min(t.pos.y, 0.4) + 0.08, t.pos.z); this.aimRing.scale.setScalar(t.kind === 'champion' ? 1.4 : 1); }
  }
  nearest(range, not) {
    const me = this.me, fwd = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); let best = null, bs = 1e9;
    for (const f of this.foes) { if (!f.alive || f === not) continue; const d = me.dist(f); if (d > range) continue; const to = me.dirTo(f.pos), s = d - (to.x * fwd.x + to.z * fwd.z) * 4; if (s < bs) { bs = s; best = f; } }
    return best;
  }
  // F: the next enemy out, by distance; after the farthest, the nearest again
  next() { const me = this.me, L = this.foes.filter((f) => f.alive && me.dist(f) < UNLOCK).sort((a, b) => me.dist(a) - me.dist(b)); if (L.length < 2 && L[0] === this.tgt) return; const t = L[(L.indexOf(this.tgt) + 1) % L.length]; if (t) { this.tgt = t; this.frame(t); this.swingT = 0.7; this.c.snd.play('tick'); } }
  // the target's name and health, top right
  frame(f) {
    const $ = this.c.$; $('sideB').style.visibility = f ? 'visible' : 'hidden'; if (!f) { $('pf1').style.visibility = 'hidden'; return; }      // the portrait sets its own visibility, so it is hidden by name
    $('sideB').style.setProperty('--c', f.hero.color); const img = $('pf1'); img.style.visibility = 'visible'; img.onerror = () => { img.style.visibility = 'hidden'; }; img.src = `assets/heroes/hero_${f.hero.id}.png`;
    $('nm1').textContent = f.hero.name; $('tt1').textContent = f.kind === 'champion' ? 'Champion  ·  ' + f.hero.title : f.hero.title;
    $('hp1').style.background = f.kind === 'champion' ? `linear-gradient(90deg, ${f.hero.color}, ${f.hero.colorHi})` : 'linear-gradient(90deg, #6a3fa0, #c58cff)'; $('combo1').style.setProperty('--c', f.hero.colorHi);
  }
  rise() {
    const { g, fx, snd } = this.c, me = this.me;
    me.alive = true; me.hp = me.hpMax; me.en = Math.max(me.en, 120); me.state = 'getup'; me.t = 0; me.invuln = 2.6; me.comboTaken = 0; me.burn = null; me.frozenT = 0; me.vel.set(0, 0, 0);
    fx.ring(me.pos.clone().setY(0.2), 0.5, 9, 0.6, me.hero.fx[0], UP, 0.12); fx.burst(me.center(), me.hero.fx, 50, 10, [1.2, 0.08], 0.7, 2); snd.play('heal');
    for (const f of this.foes) if (f.alive && me.dist(f) < 8) this.hit0.call(g, me, f, 6, { kx: 13, ky: 7, stun: 50, heavy: true, down: true, splash: true });
  }

  // ───────── every tick, after the player has moved: the enemies, the rifts, what is on the ground ─────────
  step(dt, live) {
    const { g, bot, fx } = this.c, me = this.me, S = this.S;
    // those on their way arrive, while there is room for them
    if (live && this.queue.length && this.queue[0].t <= this.stat.t && this.foes.filter((f) => f.alive).length < MAX_ALIVE) this.spawn(this.queue.shift());
    // who presses the attack: the nearest (and any champion); the rest stand off in a ring and wait their turn
    const alive = this.foes.filter((f) => f.alive).sort((a, b) => a.dist(me) - b.dist(me)); alive.forEach((f, i) => { f.rank = i; });
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i]; let inp = IDLE;
      if (f.spawnT > 0) { f.spawnT -= dt; const k = 1 - Math.max(0, f.spawnT) / 0.55, s = (f.kind === 'champion' ? 1.2 : 1) * (0.25 + 0.75 * k); f.fig.root.scale.set(s, s * (0.4 + 0.6 * k), s); }
      else if (live && f.alive && me.alive) {
        const keep = g.diff; g.diff = f.diff; inp = bot(f); g.diff = keep;
        const d = f.dist(me), to = f.dirTo(me.pos);
        if (d > 13) { inp = blank(); inp.move.copy(to); if (d > 22 && f.dashCd <= 0 && Math.random() < 0.06) inp.dash = true; }     // far off: come on (the duel's bot would stand and charge)
        else if (f.kind !== 'champion' && d < 7.5 && (f.rank >= (this.stat.cycle ? 2 : 1) + (alive[0].kind === 'champion' ? 1 : 0) || this.stat.t < this.restT)) {      // one shade presses at a time in the first round, two after
          const side = V(-to.z, 0, to.x).multiplyScalar(f.ai.strafe || 1); inp.atk = inp.launcher = inp.sweep = inp.dive = false; inp.guard = false; if (inp.skill && Math.random() > 0.25) inp.skill = null;
          inp.move.copy(side); if (d < 5.2) inp.move.addScaledVector(to, -0.8); else if (d > 6.6) inp.move.addScaledVector(to, 0.5); inp.move.normalize();
        }
        S.steer(f, inp);
      }
      f.update(dt, inp);
      f.mark.visible = f.alive && f.spawnT <= 0; f.mark.position.set(f.pos.x, Math.min(f.pos.y, 0.4) + 0.07, f.pos.z);
      if (f.crown) { f.crown.visible = f.alive; f.crown.position.set(f.pos.x, f.pos.y + 2.75 + 0.08 * Math.sin(this.stat.t * 4), f.pos.z); f.crown.rotation.y += dt * 2; }
      if (f.alive) f.en = Math.min(f.enMax, f.en + 3 * dt);
      else { f.deadT += dt; if (f.deadT > 1.3) { const k = Math.max(0, 1 - (f.deadT - 1.3) / 0.45); f.fig.root.scale.setScalar(k * (f.kind === 'champion' ? 1.2 : 1)); f.fig.root.position.y = f.pos.y - (1 - k) * 0.4; if (k <= 0) { fx.burst(f.center(), VIOLET, 10, 4, [0.6, 0.05], 0.4, 1); this.drop(f); this.foes.splice(i, 1); if (this.tgt === f) this.tgt = null; } } }
    }
    // no two bodies share a spot
    const all = [me, ...alive];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const A = all[i], B = all[j], dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.8 && Math.abs(A.pos.y - B.pos.y) < 1.5 && A.state !== 'cast' && B.state !== 'cast' && A.state !== 'dash' && B.state !== 'dash') { const k = (0.8 - d) / 2 / (d || 1); A.pos.x -= dx * k; A.pos.z -= dz * k; B.pos.x += dx * k; B.pos.z += dz * k; }
    }
    if (g.phase !== 'fight') return;
    for (const r of this.rifts) this.riftStep(r, dt);
    // scouts at the Crossroads, a few seconds in
    if (this.scoutT > 0 && (this.scoutT -= dt) <= 0) { this.pack(me.pos.x + 13, me.pos.z - 1, 2, false, null, 0); this.c.toast('Shades at the Crossroads'); }
    // every rift closed: the tally, then they open again, harder
    if (this.doneT > 0 && (this.doneT -= dt) <= 0) {
      const s = this.stat;
      if (!s.won) { s.won = true; g.banner('THE VALE HOLDS', `${s.kills} shades  ·  ${s.champions} champions  ·  ${Math.round(s.t)} s  ·  ${s.wrecked} buildings lost`, '#ffe08a', '', 5200); this.c.snd.play('win'); this.doneT = 9; }
      else { s.won = false; s.cycle++; for (const r of this.rifts) this.c.scene.remove(r.mesh); this.rifts = this.O.rifts.map((o, i) => this.rift(o, i)); g.banner('THE RIFTS RETURN', 'Stronger this time', '#d9b8ff', '', 2400); }
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; o.t += dt; o.mesh.position.y = 0.9 + 0.18 * Math.sin(o.t * 4); o.mesh.rotation.y += dt * 3;
      const got = me.alive && Math.hypot(me.pos.x - o.x, me.pos.z - o.z) < 1.7 && me.pos.y < 2.5;
      if (got) g.heal(me, o.heal);
      if (got || o.t > 22) { this.c.scene.remove(o.mesh); o.mesh.geometry.dispose(); o.mesh.material.dispose(); this.orbs.splice(i, 1); }
    }
    // relics: a chest broken open, by you or by anything else
    for (const ch of this.O.chests) {
      if (!ch.seen && Math.hypot(me.pos.x - ch.x, me.pos.z - ch.z) < 30) ch.seen = true;
      if (!ch.got && !ch.cell.alive) { ch.got = true; this.stat.relics++; me.hpMax += 20; me.en = Math.min(me.enMax, me.en + 100); if (me.alive) g.heal(me, 70); fx.burst(V(ch.x, 1, ch.z), ['#ffd24a', '#fff2b0', '#ff9a20'], 40, 8, [0.9, 0.06], 0.8, 3); this.c.toast(`Relic ${this.stat.relics} of ${this.O.chests.length}: +20 health for good`); }
    }
    // smoke stands over a building for a while after it comes down
    if ((this.smokeT -= dt) <= 0) {
      this.smokeT = 0.3; let n = 0;
      for (const b of S.buildings) { if (b.prop) continue; if (!b.down) { b.owSmoke = 0; continue; } if (!b.owSmoke) b.owSmoke = this.stat.t + 18; if (this.stat.t < b.owSmoke && Math.hypot(me.pos.x - b.x, me.pos.z - b.z) < 75) for (let j = 0; j < 1 && n < 5; j++, n++) fx.smoke.emit(V(b.x + (Math.random() - 0.5) * b.nx * 2.4, 0.6 + Math.random() * 1.5, b.z + (Math.random() - 0.5) * b.nz * 2.4), V((Math.random() - 0.5) * 0.8 + 0.5, 1.5 + Math.random() * 1.3, (Math.random() - 0.5) * 0.8), 2.4 + Math.random() * 1.4, [1.1, 3.0], [0.15, 0.14, 0.14, 0.42], [0.34, 0.33, 0.32, 0], 0.5, Math.random() - 0.5); }
    }
    // where you are
    const here = this.O.places.find((p) => Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < p.r) || null;
    if (here !== this.place) { this.place = here; if (here && this.stat.t > 4) this.c.toast(here.name); }
  }

  // what the camera must be able to see: you, and the one you are fighting
  seen() { return this.tgt ? [this.me, this.tgt] : [this.me]; }
  // the sun's shadow follows you (its map covers 72 m; the vale is 210 m across)
  light(sun) {
    const p = this.me.pos, sp = this.S.sky.sunPos, x = Math.round(p.x), z = Math.round(p.z);
    sun.position.set(sp[0] + x, sp[1], sp[2] + z); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld();
  }

  // ───────── on the glass: a line of tallies, a bar over every enemy, the map ─────────
  dom() {
    const mk = (tag, css, parent = document.body) => { const el = document.createElement(tag); el.style.cssText = css; parent.appendChild(el); return el; };
    this.box = mk('div', 'position:fixed;inset:0;pointer-events:none;display:none;z-index:3;font-family:inherit;color:#fff');
    this.line = mk('div', 'position:absolute;top:108px;left:50%;transform:translateX(-50%);font-size:12px;letter-spacing:1px;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;text-align:center', this.box);
    this.map = mk('canvas', 'position:absolute;right:14px;bottom:14px;width:176px;height:176px;border-radius:50%;border:2px solid rgba(255,255,255,.75);background:rgba(10,14,24,.72);box-shadow:0 2px 10px rgba(0,0,0,.6)', this.box);
    this.map.width = this.map.height = 352; this.base = document.createElement('canvas'); this.base.width = this.base.height = 352;
    this.bars = [];
  }
  bar(i) { if (!this.bars[i]) { const el = document.createElement('div'); el.style.cssText = 'position:absolute;height:5px;width:46px;transform:translate(-50%,-50%);background:rgba(8,10,16,.75);border:1px solid rgba(255,255,255,.8);border-radius:2px;overflow:hidden;display:none'; el.appendChild(document.createElement('i')).style.cssText = 'display:block;height:100%;background:#c58cff'; this.box.appendChild(el); this.bars[i] = el; } return this.bars[i]; }
  // buildings and roads, drawn again twice a second so what has fallen goes dark
  mapStatic() {
    const x = this.base.getContext('2d'), O = this.O, S = this.S, k = 352 / (O.R * 2 + 10), P = (v) => 176 + v * k;
    x.clearRect(0, 0, 352, 352); x.save(); x.beginPath(); x.arc(176, 176, 176, 0, 7); x.clip();
    x.fillStyle = 'rgba(60,92,48,.9)'; x.fillRect(0, 0, 352, 352);
    x.fillStyle = '#3f7fa3'; x.beginPath(); x.arc(P(O.lake.x), P(O.lake.z), O.lake.r * k, 0, 7); x.fill();
    x.strokeStyle = '#b79a6c'; x.lineCap = 'round'; for (const [a, b, c, d, w] of O.roads) { x.lineWidth = Math.max(1.6, w * k * 0.8); x.beginPath(); x.moveTo(P(a), P(b)); x.lineTo(P(c), P(d)); x.stroke(); }
    let down = 0;
    for (const b of S.buildings) {
      if (b.prop) continue; let any = false;
      for (const col of b.cols) { const up = col.entry && col.entry.alive; any = any || up; x.save(); x.translate(P(col.wx), P(col.wz)); x.rotate(-b.yaw); x.fillStyle = up ? (b.style === 'city' ? '#d8d2c4' : '#e6c98f') : 'rgba(30,24,22,.85)'; x.fillRect(-1.5 * k, -1.5 * k, 3 * k + 0.6, 3 * k + 0.6); x.restore(); }
      if (!any || b.down) down++;
    }
    x.restore(); this.stat.wrecked = down;
  }
  hud() {
    const { g, $, camera } = this.c, me = this.me, s = this.stat; if (!me) return;
    $('clk').textContent = s.kills; $('rnd').textContent = `KILLS   ·   RIFTS ${this.rifts.filter((r) => r.state === 'closed').length} / ${this.rifts.length}` + (s.cycle ? `   ·   ROUND ${s.cycle + 1}` : ''); $('clock').classList.remove('late');
    const near = this.foes.filter((f) => f.alive).length;
    this.line.textContent = `${this.place ? this.place.name.toUpperCase() : 'THE VALE'}   ·   ${near} ${near === 1 ? 'ENEMY' : 'ENEMIES'}   ·   ${s.wrecked} BUILDINGS DOWN   ·   RELICS ${s.relics} / ${this.O.chests.length}`;
    // a bar over every enemy that is near and in view
    let n = 0; const v = V();
    for (const f of this.foes) {
      if (!f.alive || f.spawnT > 0 || me.dist(f) > 48) continue;
      v.copy(f.pos).setY(f.pos.y + (f.kind === 'champion' ? 2.45 : 2.2)).project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      const el = this.bar(n++), boss = f.kind === 'champion';
      el.style.display = 'block'; el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'; el.style.width = boss ? '84px' : '46px'; el.style.height = boss ? '7px' : '5px';
      el.style.borderColor = f === this.tgt ? '#ffe066' : 'rgba(255,255,255,.8)'; el.firstChild.style.width = Math.max(0, f.hp / f.hpMax * 100) + '%'; el.firstChild.style.background = boss ? f.hero.color : '#c58cff';
    }
    for (let i = n; i < this.bars.length; i++) this.bars[i].style.display = 'none';
    // the map: north up, you in the middle of nothing: the whole vale, with you as an arrow on it
    if ((this.mapT -= 1 / 60) <= 0) { this.mapT = 0.5; this.mapStatic(); }
    const x = this.map.getContext('2d'), O = this.O, k = 352 / (O.R * 2 + 10), P = (q) => 176 + q * k, t = s.t;
    x.clearRect(0, 0, 352, 352); x.drawImage(this.base, 0, 0);
    for (const r of this.rifts) { if (r.state === 'sealed') continue; const px = P(r.x), pz = P(r.z), sz = r.state === 'open' ? 9 + 2 * Math.sin(t * 6) : 7; x.fillStyle = r.state === 'closed' ? 'rgba(160,160,160,.7)' : r.state === 'open' ? '#e9c8ff' : '#9a5ce0'; x.strokeStyle = '#1a1024'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, pz - sz); x.lineTo(px + sz * 0.7, pz); x.lineTo(px, pz + sz); x.lineTo(px - sz * 0.7, pz); x.closePath(); x.fill(); x.stroke(); }
    for (const o of this.orbs) { x.fillStyle = '#7dffa0'; x.fillRect(P(o.x) - 2, P(o.z) - 2, 4, 4); }
    for (const ch of O.chests) if (ch.seen && !ch.got) { x.fillStyle = '#ffd24a'; x.strokeStyle = '#3a2a08'; x.lineWidth = 1.5; x.fillRect(P(ch.x) - 4, P(ch.z) - 3, 8, 6); x.strokeRect(P(ch.x) - 4, P(ch.z) - 3, 8, 6); }
    for (const f of this.foes) { if (!f.alive) continue; x.fillStyle = f.kind === 'champion' ? '#ffb020' : '#ff4a4a'; x.beginPath(); x.arc(P(f.pos.x), P(f.pos.z), f.kind === 'champion' ? 6 : 4, 0, 7); x.fill(); }
    x.save(); x.translate(P(me.pos.x), P(me.pos.z)); x.rotate(-this.yaw + Math.PI); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  // a drag on the picture turns the camera
  pointer() {
    const cv = this.c.canvas;
    cv.addEventListener('pointerdown', () => { if (this.on) this.dragging = true; });
    addEventListener('pointerup', () => { this.dragging = false; });
    addEventListener('pointermove', (e) => { if (this.on && this.dragging) this.dragX += e.movementX || 0; });
    cv.addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); });
  }
  // for tests and pictures
  state() { const s = this.stat; return { on: this.on, t: +s.t.toFixed(1), kills: s.kills, champions: s.champions, closed: s.closed, relics: s.relics, falls: s.falls, packs: s.packs, spawned: s.spawned, splash: s.splash, swept: s.swept, cycle: s.cycle, wrecked: s.wrecked, alive: this.foes.filter((f) => f.alive).length, foes: this.foes.length, queue: this.queue.length, pooled: [...this.pool.values()].reduce((n, l) => n + l.length, 0), rifts: this.rifts.map((r) => r.state + ':' + r.pack), target: this.tgt ? this.tgt.hero.id : null, place: this.place ? this.place.id : null }; }
}
