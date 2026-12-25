// openworld.js: who lives in the open world and what one hero does there (the map itself is stage_open.js).
// Ray, 2026-12-19: nobody attacks. Every hero stands in a domain; walk up, press E, talk, and challenge them if you
// like. The rest is for wrecking houses, looting and trying skills in peace.
//   Residents: the other 64 heroes, each at a spot of its own (stage_open.js: HOMES in the Vale, home() in the regions). They cannot be hurt and hurt nobody.
//   E beside one: a conversation (E again for more, C to challenge, Q to leave). A challenge is a duel there and then,
//   one against one with the duel's own bot; win or lose, they go back to their place and nobody else joins in.
//   Sparring shades: two dark copies of your own hero that never strike back and reform when beaten. F aims at one.
//   Loot: gold out of what you break (a fallen building, a broken prop), relic chests tucked away (+20 health for good).
// The duel code is left as it is: every skill still aims at one fighter, `c.foe`. This file gives the player a foe to
// aim at (the rival in a duel, a sparring shade picked with F, or a point ahead), and reaches the game through five
// of its calls (hit, ko, blast, wreck, stageHit) and fx.crack, wrapped once and passed straight through when it is off.
// Keys on top of the fighting keys: E talk, C challenge, Q leave, F aim at a sparring shade, arrows or a drag to look.
import * as THREE from 'three';
import { fullArt, setFace } from './portraits.js';
import { fineness } from './paint.js';
import { faceStep } from './face.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const VIOLET = ['#b26bff', '#f0d9ff', '#5a2ca0'], GOLDS = ['#ffd24a', '#fff2b0', '#ff9a20'], LOCK = 19, UNLOCK = 27, NEAR = 46, AHEAD = 82, FAR = 54, REACH = 3.2;
const blank = () => ({ move: V(), jump: false, atk: false, launcher: false, sweep: false, dive: false, dash: false, run: false, guard: false, charge: false, skill: null });
const IDLE = blank();
// marks: a ring under anyone you can strike, a marker over the one you are aiming at
const RING = new THREE.RingGeometry(0.56, 0.74, 28), RING2 = new THREE.RingGeometry(0.92, 1.06, 32), GEM = new THREE.OctahedronGeometry(0.2, 0);
const flatMat = (color, opacity = 0.9) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const M_SHADE = flatMat(0xb26bff, 0.85), M_RIVAL = flatMat(0xffc23a, 0.95), M_AIM = flatMat(0xfff06a, 0.95), M_YEL = new THREE.MeshBasicMaterial({ color: 0xfff06a }), M_COIN = new THREE.MeshBasicMaterial({ color: 0xffc83a }), M_HEAL = new THREE.MeshBasicMaterial({ color: 0x7dffa0 });

// ───────── what they say. {name} {title} {element} {energy} {ult} {place} are filled from the hero's own table ─────────
const SAY = {
  greet: ['{name}. Some call me {title}. You look like you have walked a long way.', 'Well met. {title}, they say. I just say {name}.', 'So you are the one knocking houses down? Ha. {name}. {title}.', '{place} is quiet today. It will not be if we fight. I am {name}.', 'I saw you coming a long way off. {name}. Stay a while.'],
  place: { cross: 'Every road in the vale crosses here. So does every rumour.', willow: 'Willowbrook mends what it breaks. Mostly. Try not to test that.', quarter: 'The clock in the Quarter has never been right. The tower still makes a fine target.', fort: 'These walls stood before the roads did. We train in what is left of them.', shrine: 'Speak softly past the gates. Shout all you like in a duel.', fisher: 'The lake keeps what falls in it. Chests too, they say, though I never found one in the water.', farm: 'The harvest is in. Nobody will mind a field or two flattened.', mill: 'Nobody climbs to the mill without a reason. What is yours?', vale: 'The Vale is green and easy. Walk out any road and it stops being either.', frost: 'Mind the ice. It holds until you swing at it.', crystal: 'Every crystal here rings a different note when it breaks. Try a few.', iron: 'Everything in the Yards was something else once. So was I.', ember: 'The ground is warm here. Stand still long enough and you will see why.', dune: 'The sand moves at night. The road does not, so keep to it.', tide: 'The water is shallow a long way out. Walk in. It will not mind.', mire: 'Things grow in the Mire that should not. I would not eat the bright ones.', storm: 'Count after the flash. If you get to two, you are standing in the wrong place.' },
  power: ['{element} is my way. {energy} is what it runs on, and there is never enough.', 'Ask anyone here what {element} does to a wall. Then ask about {ult}.', 'I keep my {energy} for one move: {ult}. You would remember it.', 'People fear {element}. They should fear whoever holds it.', 'Break a few houses if you need gold. I did, when I was learning {element}.'],
  dare: ['If it is a duel you want, say so. I will not hold back.', 'Fight me here, now. The loser pays for the next roof.', 'Draw when you are ready. I will show you why they call me {title}.', 'Nobody here will jump you. But ask me, and I will give you a fight.'],
  beaten: ['You fight well. Again, whenever you like.', 'I am still counting my bruises. Come back and I will return them.', 'A fair win. Next time I open with {ult}.'],
  won: ['Not today. Come back when you have broken a few more walls.', 'Close. Closer than you think. Ask me again.'],
};
const fill = (t, h, place) => { const out = t.replace(/\{(\w+)\}/g, (m, k) => ({ name: h.name, title: h.title, element: String(h.element).toLowerCase(), energy: h.energy || 'spirit', ult: (h.skills.ult && h.skills.ult.name) || 'my last move', place: place.name }[k] ?? m)); return out[0].toUpperCase() + out.slice(1); };

export class OpenWorld {
  // c: { g, scene, fx, snd, camera, Fighter, makeFigure, HEROES, DATA, bot, stage(), houses, camDir, held, pressed, $, toast, sun, canvas }
  constructor(c) {
    this.c = c; this.on = false; this.foes = []; this.folk = []; this.orbs = []; this.pool = new Map(); this.shades = new Map();
    this.yaw = Math.PI / 2; this.free = { pos: V(), state: 'move' }; this.look = this.free; this.tgt = null; this.dummy = null; this.me = null; this.duel = null; this.talk = null;
    this.dragX = 0; this.dragging = false; this.stat = this.fresh();
    this.aim = new THREE.Mesh(GEM, M_YEL); this.aim.scale.set(1, 1.9, 1); this.aimRing = new THREE.Mesh(RING2, M_AIM); this.aimRing.rotation.x = -Math.PI / 2; this.aim.visible = this.aimRing.visible = false;
    this.patch(); this.dom(); this.pointer();
  }
  fresh() { return { gold: 0, duels: 0, wins: 0, losses: 0, beaten: 0, met: 0, relics: 0, falls: 0, wrecked: 0, t: 0, splash: 0, swept: 0 }; }

  // ───────── the five calls of the game that the open world listens to ─────────
  patch() {
    const g = this.c.g, self = this, hit0 = g.hit, ko0 = g.ko, blast0 = g.blast, wreck0 = g.wreck, stageHit0 = g.stageHit;
    this.hit0 = hit0;
    g.hit = function (att, def, dmg, o, at) { return self.on ? self.hit(this, att, def, dmg, o, at) : hit0.call(this, att, def, dmg, o, at); };
    g.ko = function (def, att, word) { return self.on ? self.ko(def, att) : ko0.call(this, def, att, word); };
    g.blast = function (at, r, power, quiet) { if (self.on) self.sweep(this, at, r); return blast0.call(this, at, r, power, quiet); };
    g.wreck = function (p, r, power) { if (self.on) self.sweep(this, p, r); return wreck0.call(this, p, r, power); };
    g.stageHit = function (p, r, soft) { if (self.on) self.sweep(this, p, r + 0.4); return stageHit0.call(this, p, r, soft); };
    // cracks in the ground fade sooner here: the long-lived ones covered the streets in black
    const fx = this.c.fx, crack0 = fx.crack.bind(fx); fx.crack = (at, radius = 3, life = 14) => (self.on ? crack0(at, radius * 0.8, Math.min(life, 3)) : crack0(at, radius, life));
  }
  // a blow of yours that lands also strikes a sparring shade standing beside the one it hit
  hit(gm, att, def, dmg, o = {}, at) {
    if (att.team === def.team) return 'miss';
    const r = this.hit0.call(gm, att, def, dmg, o, at);
    if (r === 'hit' && !o.splash && att.team === 0) {
      const R = o.heavy ? 3.4 : 2.3, so = Object.assign({}, o, { splash: true });
      for (const f of this.foes) if (f !== def && f.alive && Math.hypot(f.pos.x - def.pos.x, f.pos.z - def.pos.z) < R && Math.abs(f.pos.y - def.pos.y) < 2.5) { this.stat.splash++; this.hit0.call(gm, att, f, dmg * 0.7, so); }
    }
    return r;
  }
  // a skill's path: whatever it wrecks or blasts on its way also strikes whoever of the foes stands there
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
  // a knockout ends a duel, nothing more: the rival goes home, you get up again
  ko(def, att) {
    const { g, fx, snd } = this.c; if (!def.alive) return;
    if (def.kind === 'spar') { def.hp = def.hpMax; fx.burst(def.center(), VIOLET, 30, 7, [0.9, 0.06], 0.5, 1.5); this.c.toast('The sparring shade reforms'); return; }
    def.alive = false; def.hp = 0; def.state = 'dead'; def.atk = null; def.castId++;
    def.vel.copy(att && att.dirTo ? att.dirTo(def.pos) : V(0, 0, 1)).multiplyScalar(7).setY(8); def.onGround = false;
    if (def === this.me) {
      this.stat.falls++; this.deadT = 2.6; snd.play('ko'); g.impact('#ffffff', 80);
      const d = this.duel; if (d) { this.stat.losses++; d.npc.said = 'won'; g.banner('DEFEATED', d.hero.name + ' wins this one. Ask again any time', d.hero.color, '', 2600); this.home(d); }
      else g.banner('DOWN', 'You rise again where you fell', '#ff8080', '', 2200);
      return;
    }
    // a rival beaten: gold, and the first time a little health for good
    def.deadT = 0; const n = def.npc, first = !n.beaten; n.beaten = true; n.said = 'beaten'; this.stat.wins++; if (first) this.stat.beaten++;
    const at = def.center(); fx.burst(at, def.hero.fx, 60, 12, [1.1, 0.08], 0.7, 2); fx.ring(at, 0.3, 9, 0.5, def.hero.fx[0], UP, 0.08); snd.play('ko');
    g.banner('VICTORY', `${def.hero.name} yields  ·  +${first ? 60 : 25} gold` + (first ? '  ·  +10 health for good' : ''), def.hero.color, '', 2600); g.impact('#ffffff', 80);
    this.stat.gold += first ? 60 : 25; if (first) this.me.hpMax += 10;
    if (!window.__manual) { g.timeScale = 0.3; setTimeout(() => { g.timeScale = 1; }, 520); }
  }

  // ───────── a round begins and ends ─────────
  begin() {
    const { g, $, snd } = this.c, S = this.c.stage(); this.clear();
    if (g.dummy || !S || !S.open) { this.on = false; return; }       // training and the tests: a plain duel on the open map
    this.on = true; this.S = S; this.O = S.open; this.stat = this.fresh();
    const [me, d] = g.P; this.me = me; this.dummy = d;
    me.team = 0; me.pos.set(this.O.spawn[0], 0, this.O.spawn[1]); this.yaw = Math.PI / 2; me.yaw = this.yaw;
    { const t0 = me.fig.tint.bind(me.fig); me.fig.tint = (col, a) => t0(col, a * 0.45); }      // struck: a paler flash than the duel's
    for (const ch of this.O.chests) { ch.got = false; ch.seen = false; }
    this.c.scene.add(this.aim, this.aimRing); $('banner').style.zoom = 0.62; $('banner').style.top = '19%';
    d.team = 9; d.alive = false; d.fig.root.visible = false; d.pos.set(me.pos.x + 9.5, 0, me.pos.z);
    this.tgt = null; this.look = this.free; this.free.pos.copy(d.pos); this.c.camDir.set(-1, 0, 0);
    this.deadT = 0; this.byHand = -9; this.swingT = 0; this.smokeT = 0; this.mapT = 0; this.talkT = 0; this.place = null; this.duel = null; this.talk = null; this.near = null;
    this.settle();
    // two sparring shades: your own hero, drained of colour, that never strike back
    for (const p of this.O.spar) this.spar(p);
    this.box.style.display = 'block'; $('w0').style.visibility = $('w1').style.visibility = 'hidden'; this.frame(null);
    $('hint').innerHTML = '<b>J</b> strike: walls, crates, trees, chests &nbsp; <b>L</b> dash, hold to sprint<br><b>Space</b> at a wall: climb &nbsp; <b>E</b> talk to a hero &nbsp; <b>&larr; &rarr;</b> or drag: look<br><b>F</b> aim at a sparring shade &nbsp; <b>Tab</b> keys &nbsp; <b>Esc</b> pause &nbsp; <b>M</b> sound';
    g.banner('THE SHATTERED VALE', 'Nobody here will attack you. Talk, challenge, break, loot.', '#d9b8ff', '', 3000); snd.play('gong');
    this.mapStatic();
  }
  // everyone and everything of the open world is taken away (a new round, or back to the hero select)
  clear() {
    const { scene, $ } = this.c;
    for (const f of this.foes) this.drop(f);
    for (const n of this.folk) if (n.fig) { scene.remove(n.fig.root); this.keep(n.hero, n.fig); n.fig = null; }
    if (this.dummy) { scene.remove(this.dummy.fig.root); scene.remove(this.dummy.ice); }
    for (const o of this.orbs) scene.remove(o.mesh);
    scene.remove(this.aim, this.aimRing); $('banner').style.zoom = ''; $('banner').style.top = '';
    this.foes = []; this.folk = []; this.orbs = []; this.tgt = null; this.dummy = null; this.me = null; this.duel = null; this.talk = null; this.on = false;
    this.box.style.display = 'none'; for (const el of this.bars) el.style.display = 'none'; for (const el of this.tags) el.style.display = 'none'; this.say.style.display = 'none'; this.ask.style.display = 'none';
    if ($('w0')) { $('w0').style.visibility = $('w1').style.visibility = ''; $('sideB').style.visibility = ''; }
  }
  // bodies are kept by hero, so one that comes back into view (or into a duel) is not built again
  keep(hero, fig) { if (!this.pool.has(hero)) this.pool.set(hero, []); this.pool.get(hero).push(fig); }
  figure(hero) { const L = this.pool.get(hero); if (!L || !L.length) return null; const f = L.pop(); f.root.visible = true; f.root.scale.set(...(f.build || [1, 1, 1])); f.tint(0, 0); if (f.unspin) f.unspin(); f.snap(f.stance); return f; }
  // a resident not seen yet is made before it comes into view, in small jobs: its face a look at a time, then the body in its clothes
  prepare(hero) {
    const { g, makeFigure } = this.c; if (!hero.look || (this.pool.get(hero) || []).length) return;
    for (let i = 0; i < 6; i++) g.soon(() => faceStep(hero, true));
    // the body, then its pictures to the graphics card one a frame, and only then is it ready to stand there
    g.soon(() => {
      if (!this.on || (this.pool.get(hero) || []).length || this.folk.some((n) => n.hero === hero && n.fig)) return;
      fineness(0.5); const f = makeFigure(hero); fineness(1); this.keep(hero, f);
      for (const t of f.pictures ? f.pictures() : []) g.soon(() => this.c.renderer.initTexture(t));
    });
  }
  drop(f) { const { scene } = this.c; scene.remove(f.fig.root); scene.remove(f.ice); if (f.mark) scene.remove(f.mark); if (f.trail) f.trail.dispose(); if (f.trail2) f.trail2.dispose(); f.ice.geometry.dispose(); f.ice.material.dispose(); this.keep(f.hero, f.fig); }

  // ───────── residents ─────────
  // every hero but your own stands at its own spot (stage_open.js: HOMES for the Vale, home() for the regions), moved
  // a step or two if something stands there, facing the middle of its place or, out in a region, the middle of the map
  settle() {
    const { HEROES } = this.c, mine = this.me.hero.id, O = this.O; let k = 0;
    for (const id in O.homes) {
      const hero = HEROES[id]; if (!hero || id === mine) continue;
      let [x, z] = O.homes[id];
      if (!this.open(x, z, 0.8)) search: for (let rad = 0.8; rad < 7; rad += 0.8) for (let a = 0; a < 6.28; a += 0.7) { const px = O.homes[id][0] + Math.cos(a) * rad, pz = O.homes[id][1] + Math.sin(a) * rad; if (this.open(px, pz, 0.8)) { x = px; z = pz; break search; } }
      const place = this.where(x, z) || { id: 'vale', name: 'The Vale' }, c = place.r ? place : { x: 0, z: 0 }, yaw = Math.atan2(c.x - x, c.z - z);
      this.folk.push({ hero, x, z, yaw, yaw0: yaw, place, fig: null, beaten: false, met: false, line: 0, said: null, k: k++ });
    }
  }
  // which place or region a point is in
  where(x, z) {
    const O = this.O, p = O.places.find((q) => Math.hypot(x - q.x, z - q.z) < q.r); if (p) return p;
    if (Math.hypot(x, z) < O.RV + 6) return null;
    const deg = Math.atan2(z, x) * 180 / Math.PI; return O.regions[((Math.round((deg + 90) / 45) % 8) + 8) % 8];
  }
  // a hero's shade: its body and skills, drained of colour, a streak of the hero's own colour left in the trim
  shade(id) {
    if (!this.shades.has(id)) { const h = this.c.HEROES[id]; this.shades.set(id, Object.assign({}, h, { name: 'Sparring Shade', title: 'It never strikes back', shade: true, look: Object.assign({}, h.look, { skin: '#7d7396', hair: '#17121f', cloth: '#2b2438', trim: h.color, dark: '#15121c', eye: '#ff4466', shirt: '#3a3048' }) })); }
    return this.shades.get(id);
  }
  spar(p) {
    const { Fighter, scene } = this.c, [x, z] = this.spot(p[0], p[2], 0, 3), f = new Fighter(this.shade(this.me.hero.id), 1);
    f.team = 1; f.kind = 'spar'; f.foe = this.me; f.pos.set(x, 0, z); f.home = V(x, 0, z); f.face(this.me.pos); f.deadT = 0;
    if (!f.fig.owTint) { const t0 = f.fig.tint.bind(f.fig); f.fig.tint = (col, a) => t0(a > 0 ? 0xb26bff : 0, a * 0.75); f.fig.owTint = true; }
    if (!f.fig.owNoShadow) { f.fig.root.traverse((o) => { o.castShadow = false; }); f.fig.owNoShadow = true; }
    f.mark = new THREE.Mesh(RING, M_SHADE); f.mark.rotation.x = -Math.PI / 2; scene.add(f.mark);
    this.foes.push(f); return f;
  }
  // is this spot open ground? Not in a standing building, not outside the vale
  open(x, z, pad = 0.7) {
    if (Math.hypot(x, z) > this.O.R - 2) return false;
    for (const hs of this.c.houses) { if (!hs.alive) continue; const dx = x - hs.x, dz = z - hs.z, c = Math.cos(hs.yaw), s = Math.sin(hs.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < hs.hw + pad && Math.abs(lz) < hs.hd + pad) return false; }
    return true;
  }
  spot(x, z, r0, r1) { for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (this.open(px, pz)) return [px, pz]; } return [x, z]; }

  // ───────── talking ─────────
  line(n) {
    const h = n.hero, k = n.k + h.name.length, from = (L, j = 0) => L[(k + j) % L.length];
    if (n.said) { const t = fill(from(SAY[n.said], n.line), h, n.place); n.said = null; return t; }
    const seq = [from(SAY.greet), SAY.place[n.place.id], from(SAY.power, n.line >> 2), from(SAY.dare, n.line >> 2)];
    return fill(seq[n.line % seq.length], h, n.place);
  }
  // E beside a resident: the panel opens on what they have to say
  speak(n) {
    const h = n.hero; this.talk = n; this.talkT = 0; if (!n.met) { n.met = true; this.stat.met++; } if (!n.said) n.line = 0;
    this.say.style.display = 'block'; this.say.style.borderColor = h.color;
    { const big = fullArt(h.id); this.sayImg.style.width = big ? '150px' : '76px'; this.sayImg.style.height = big ? '199px' : '76px'; this.sayImg.style.marginTop = big ? '-78px' : '0'; this.sayImg.style.border = big ? `2px solid ${h.color}` : 'none'; setFace(this.sayImg, h.id, big); } this.sayName.textContent = h.name; this.sayName.style.color = h.colorHi; this.sayTitle.textContent = `${h.title}  ·  ${n.place.name}` + (n.beaten ? '  ·  beaten' : '');
    this.sayText.textContent = this.line(n); this.c.snd.play('tick');
  }
  more() { const n = this.talk; if (!n) return; n.line++; this.sayText.textContent = this.line(n); this.c.snd.play('tick'); }
  shut() { this.talk = null; this.say.style.display = 'none'; }
  // the challenge: the resident steps out as a fighter, at full strength, and the two of you settle it there
  challenge(n = this.talk) {
    const { g, Fighter, fx, snd, scene } = this.c; if (!n || this.duel || !this.me.alive) return false;
    this.shut(); if (n.fig) { scene.remove(n.fig.root); this.keep(n.hero, n.fig); n.fig = null; }
    const f = new Fighter(n.hero, 1); f.team = 1; f.kind = 'rival'; f.npc = n; f.foe = this.me; f.pos.set(n.x, 0, n.z); f.face(this.me.pos); f.diff = g.diff; f.deadT = 0; f.invuln = 0.8; f.wait = 1.1;
    f.mark = new THREE.Mesh(RING, M_RIVAL); f.mark.rotation.x = -Math.PI / 2; f.mark.scale.setScalar(1.2); scene.add(f.mark);
    this.foes.push(f); this.duel = f; this.stat.duels++; this.tgt = f; this.frame(f); this.swingT = 0.7;
    this.me.hp = this.me.hpMax; this.me.en = Math.max(this.me.en, 100);
    g.banner('DUEL', `${this.me.hero.name}  vs  ${n.hero.name}`, n.hero.color, '', 1500); snd.play('fight'); fx.ring(V(n.x, 0.15, n.z), 0.4, 5, 0.5, n.hero.fx[0], UP, 0.1); return true;
  }
  // the duel is over (or you walked away): the rival is a resident again
  home(f) {
    const i = this.foes.indexOf(f); if (i >= 0) this.foes.splice(i, 1); this.drop(f);
    if (this.duel === f) this.duel = null; if (this.tgt === f) { this.tgt = null; this.frame(null); }
    f.npc.yaw = f.npc.yaw0;
  }

  // ───────── loot ─────────
  coin(x, z, value, heal) {
    const m = new THREE.Mesh(GEM, heal ? M_HEAL : M_COIN); m.scale.setScalar(value > 8 ? 1.5 : 1.05); m.position.set(x, 0.8, z); this.c.scene.add(m);
    this.orbs.push({ mesh: m, value, heal: !!heal, t: 0, x, z, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4 });
  }

  // ───────── every tick, before the player moves: keys, the camera's heading, whom the player aims at ─────────
  pre(dt, live, inp) {
    const { g, held, pressed, camDir } = this.c, me = this.me; this.stat.t += dt; g.clock = 99;
    // who is beside you, to talk to
    let near = null, nd = REACH;
    if (!this.duel && me.alive && live) for (const n of this.folk) { const d = Math.hypot(n.x - me.pos.x, n.z - me.pos.z); if (d < nd) { nd = d; near = n; } }
    this.near = near;
    if (live && inp) {
      if (this.talk) {
        // in a conversation the fighting keys rest; walking off ends it
        const walked = inp.move.lengthSq() > 0.02 && this.talkT > 0.4; this.talkT += dt;
        if (pressed.has('KeyC')) this.challenge(); else if (pressed.has('KeyE')) this.more(); else if (pressed.has('KeyQ') || pressed.has('Backspace') || walked || Math.hypot(this.talk.x - me.pos.x, this.talk.z - me.pos.z) > REACH + 1.5) this.shut();
        if (this.talk) { inp.move.set(0, 0, 0); inp.jump = inp.atk = inp.launcher = inp.sweep = inp.dive = inp.dash = inp.guard = inp.charge = false; inp.skill = null; }
      } else if (near) {
        inp.charge = false;                                             // E beside a hero is talk, not charge
        if (pressed.has('KeyE')) { this.speak(near); inp.move.set(0, 0, 0); } else if (pressed.has('KeyC')) this.challenge(near);
      }
      if (pressed.has('KeyF')) this.next();
    } else if (this.talk && !live) this.shut();
    if (!me.alive) { this.deadT -= dt; if (this.deadT <= 0 && me.onGround) this.rise(); }
    // the target: the rival while a duel lasts; a sparring shade only when F picked it, and only while you stay by it
    let t = this.duel && this.duel.alive ? this.duel : this.tgt;
    if (t && (!t.alive || this.foes.indexOf(t) < 0 || (t.kind === 'spar' && me.dist(t) > 16))) t = null;
    this.swingT -= dt; if (t !== this.tgt) { this.tgt = t; this.frame(t); this.swingT = 0.7; }
    if (t) { this.look = t; this.yaw = Math.atan2(-camDir.x, -camDir.z); }
    else {
      // nobody to fight: the camera stays behind you; arrows or a drag turn it, and it comes round slowly as you run sideways
      const turn = (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0);
      if (turn || this.dragging) this.byHand = g.now;      // the player looks round by hand: the camera beside a wall (game.js, wallCam) keeps out of it
      this.yaw += turn * 2.4 * dt - this.dragX * 0.006;
      if (!turn && !this.dragging && (me.state === 'move' || me.state === 'jump')) { const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw), lat = Math.max(-1.5, Math.min(1.5, (me.vel.x * rx + me.vel.z * rz) / 6.4)); this.yaw -= lat * 0.9 * dt; }
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      camDir.set(-fx, 0, -fz); this.free.pos.set(me.pos.x + fx * 9.5, 0, me.pos.z + fz * 9.5); this.look = this.free;
    }
    this.dragX = 0;
    // with nobody to aim at, skills and blows go where the hero faces: at the first building that way within 26 m, or a point 16 m ahead
    const d = this.dummy, sx = Math.sin(me.yaw), sz = Math.cos(me.yaw);
    if (me.state !== 'cast' && ((this.aimT = (this.aimT || 0) - dt) <= 0 || (inp && inp.skill))) { this.aimT = 0.1; this.aimD = this.ahead(sx, sz); }
    if (me.state !== 'cast') d.pos.set(me.pos.x + sx * this.aimD, 0, me.pos.z + sz * this.aimD);
    me.foe = t || d; g.P[1] = me.foe;
    this.aim.visible = this.aimRing.visible = !!t;
    if (t) { this.aim.position.set(t.pos.x, t.pos.y + 2.6 + 0.1 * Math.sin(this.stat.t * 6), t.pos.z); this.aim.rotation.y += dt * 4; this.aimRing.position.set(t.pos.x, Math.min(t.pos.y, 0.4) + 0.08, t.pos.z); }
  }
  // how far ahead the first standing thing over a man's height is, from 4 m to 26 m; 16 m if there is none
  ahead(sx, sz) {
    const p = this.me.pos; let best = 26.5;
    for (const hs of this.c.houses) {
      if (!hs.alive || hs.h < 1.8) continue; const dx = hs.x - p.x, dz = hs.z - p.z, along = dx * sx + dz * sz; if (along < 2 || along > 29) continue;
      const r = Math.max(hs.hw, hs.hd), off = Math.abs(dx * sz - dz * sx); if (off < r + 0.3 && along - r * 0.5 < best) best = along - r * 0.5;
    }
    return best > 26 ? 16 : Math.max(4, best);
  }
  // a blink goes to what it is aimed at, and with nobody to fight that is a point inside the next house: it is moved back to the open
  // ground before the wall, or the hero came out between the walls and could not walk away
  doorstep() { const d = this.dummy.pos, p = this.me.pos, dx = d.x - p.x, dz = d.z - p.z, L = Math.hypot(dx, dz); if (L < 0.1) return; let u = L; while (u > 0.3 && !this.open(p.x + dx / L * u, p.z + dz / L * u, 0.5)) u -= 0.2; d.x = p.x + dx / L * u; d.z = p.z + dz / L * u; }
  // F: aim at the nearest sparring shade (or let it go); in a duel the rival stays the target
  next() {
    if (this.duel) return; const me = this.me;
    if (this.tgt) { this.tgt = null; this.frame(null); return; }
    const t = this.foes.filter((f) => f.alive && f.kind === 'spar' && me.dist(f) < LOCK).sort((a, b) => me.dist(a) - me.dist(b))[0];
    if (t) { this.tgt = t; this.frame(t); this.swingT = 0.7; this.c.snd.play('tick'); } else this.c.toast('No sparring shade near: one stands at the Crossroads, one in the Old Fort');
  }
  // the target's name and health, top right
  frame(f) {
    const $ = this.c.$; $('sideB').style.visibility = f ? 'visible' : 'hidden'; if (!f) { $('pf1').style.visibility = 'hidden'; return; }
    $('sideB').style.setProperty('--c', f.hero.color); const img = $('pf1'); img.style.visibility = 'visible'; img.onerror = () => { img.style.visibility = 'hidden'; }; setFace(img, f.hero.id);
    $('nm1').textContent = f.hero.name; $('tt1').textContent = f.hero.title;
    $('hp1').style.background = f.kind === 'rival' ? `linear-gradient(90deg, ${f.hero.color}, ${f.hero.colorHi})` : 'linear-gradient(90deg, #6a3fa0, #c58cff)'; $('combo1').style.setProperty('--c', f.hero.colorHi);
  }
  rise() {
    const { fx, snd } = this.c, me = this.me;
    me.alive = true; me.hp = me.hpMax; me.en = Math.max(me.en, 120); me.state = 'getup'; me.t = 0; me.invuln = 2.6; me.comboTaken = 0; me.burn = null; me.frozenT = 0; me.vel.set(0, 0, 0);
    fx.ring(me.pos.clone().setY(0.2), 0.5, 9, 0.6, me.hero.fx[0], UP, 0.12); fx.burst(me.center(), me.hero.fx, 50, 10, [1.2, 0.08], 0.7, 2); snd.play('heal');
  }

  // ───────── every tick, after the player has moved: the residents, a duel if there is one, what lies on the ground ─────────
  step(dt, live) {
    const { g, bot, fx, scene, makeFigure } = this.c, me = this.me, S = this.S, t = this.stat.t;
    // residents near enough to see stand there, breathe, and turn to you when you come close; the rest are not drawn at all
    let made = 0; const now = performance.now();
    for (const n of this.folk) {
      if (this.duel && this.duel.npc === n) continue;
      const d = Math.hypot(n.x - me.pos.x, n.z - me.pos.z);
      if (d < AHEAD && !n.ready) { n.ready = true; this.prepare(n.hero); }
      // a body that is not ready yet: one a drawn frame at most (a slow frame holds several ticks, and four at once stopped it for 0.4 s)
      if (!n.fig && d < NEAR && ((this.pool.get(n.hero) || []).length || (window.__manual ? d < 14 || made++ < 1 : now - (this.madeAt || 0) > 45 && (this.madeAt = now)))) { fineness(0.5); n.fig = this.figure(n.hero) || makeFigure(n.hero); fineness(1); n.fig.plant = 'stand'; n.fig.root.position.set(n.x, 0, n.z); n.fig.root.rotation.y = n.yaw; n.fig.snap(n.fig.stance); scene.add(n.fig.root); }
      else if (n.fig && d > FAR) { scene.remove(n.fig.root); this.keep(n.hero, n.fig); n.fig = null; }
      if (!n.fig) continue;
      const want = d < 8 ? Math.atan2(me.pos.x - n.x, me.pos.z - n.z) : n.yaw0; let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * 5);
      const f = n.fig; f.setPose(f.stance, 9); if (f.setExpr) f.setExpr(this.talk === n ? 'shout' : 'calm');
      if (f.blink) { n.blinkT = (n.blinkT ?? 1 + Math.random() * 3) - dt; f.blink(n.blinkT > 0 && n.blinkT < 0.11); if (n.blinkT <= 0) n.blinkT = 2.2 + Math.random() * 3.2; }
      { const y = Math.atan2(me.pos.x - n.x, me.pos.z - n.z) - n.yaw, a = Math.atan2(Math.sin(y), Math.cos(y)); f.plant = 'stand'; f.look = d < 11 && Math.abs(a) < 1.5 ? { yaw: a, pitch: Math.atan2(me.pos.y - 0.05, Math.max(1, d)), w: 1 } : null; }      // their eyes follow you
      f.root.position.set(n.x, 0, n.z); f.root.rotation.y = n.yaw; f.update(dt);
      // you do not walk through them
      if (d < 0.75 && d > 1e-3 && me.state !== 'dash') { const k = (0.75 - d) / d; me.pos.x -= (n.x - me.pos.x) * k; me.pos.z -= (n.z - me.pos.z) * k; }
    }
    // the foes: the rival of a duel fights with the duel's own bot; a sparring shade stands and takes it
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i]; let inp = IDLE;
      if (f.kind === 'rival') {
        if ((f.wait -= dt) <= 0 && live && f.alive && me.alive) { const keep = g.diff; g.diff = f.diff; inp = bot(f); g.diff = keep; S.steer(f, inp); }
        if (f.alive && me.dist(f) > 60) { this.c.toast(f.hero.name + ' goes back: you walked away from the duel'); this.home(f); continue; }
      } else if (f.alive) { if (g.now - (f.hurtAt ?? -9) > 2.2) f.hp = Math.min(f.hpMax, f.hp + 200 * dt); if (f.state === 'move' && f.pos.distanceTo(f.home) > 6) { inp = blank(); inp.move.copy(f.dirTo(f.home)); } }
      f.update(dt, inp);
      f.mark.visible = f.alive; f.mark.position.set(f.pos.x, Math.min(f.pos.y, 0.4) + 0.07, f.pos.z);
      if (f.alive) f.en = Math.min(f.enMax, f.en + 3 * dt);
      else { f.deadT += dt; if (f.deadT > 1.6) this.home(f); }
    }
    // two bodies do not share a spot
    for (const f of this.foes) { if (!f.alive) continue; const dx = f.pos.x - me.pos.x, dz = f.pos.z - me.pos.z, d = Math.hypot(dx, dz); if (d < 0.8 && Math.abs(me.pos.y - f.pos.y) < 1.5 && me.state !== 'cast' && f.state !== 'cast' && me.state !== 'dash' && f.state !== 'dash') { const k = (0.8 - d) / 2 / (d || 1); me.pos.x -= dx * k; me.pos.z -= dz * k; f.pos.x += dx * k; f.pos.z += dz * k; } }
    if (g.phase !== 'fight') return;
    // relics: a chest broken open
    for (const ch of this.O.chests) {
      if (!ch.seen && Math.hypot(me.pos.x - ch.x, me.pos.z - ch.z) < 30) ch.seen = true;
      if (!ch.got && !ch.cell.alive) { ch.got = true; this.stat.relics++; this.stat.gold += 40; me.hpMax += 20; me.en = Math.min(me.enMax, me.en + 100); if (me.alive) g.heal(me, 70); fx.burst(V(ch.x, 1, ch.z), GOLDS, 40, 8, [0.9, 0.06], 0.8, 3); this.c.toast(`Relic ${this.stat.relics} of ${this.O.chests.length}: +20 health for good, +40 gold`); }
    }
    // what falls gives gold, and smoke stands over a fallen building for a moment. It builds itself again (stages.js), and may be broken and looted again
    if ((this.smokeT -= dt) <= 0) {
      this.smokeT = 0.3; let n = 0;
      for (const b of S.buildings) {
        if (b.prop) { const gone = !b.cells[0].alive; if (gone && !b.owLoot) { b.owLoot = true; if (!this.O.chests.some((c) => c.cell === b.cells[0]) && Math.random() < 0.4) this.coin(b.x, b.z, 2 + ((Math.random() * 3) | 0)); } else if (!gone) b.owLoot = false; continue; }
        if (!b.down) { b.owSmoke = 0; b.owLoot = false; continue; }
        if (!b.owLoot) { b.owLoot = true; const k = 3 + Math.min(5, b.cols.length); for (let j = 0; j < k; j++) this.coin(b.x + (Math.random() - 0.5) * b.nx * 2.6, b.z + (Math.random() - 0.5) * b.nz * 2.6, j ? 5 : 15); if (Math.random() < 0.35) this.coin(b.x, b.z, 30, true); }
        if (!b.owSmoke) b.owSmoke = t + 3;
        if (t < b.owSmoke && n < 5 && Math.hypot(me.pos.x - b.x, me.pos.z - b.z) < 75) { n++; fx.smoke.emit(V(b.x + (Math.random() - 0.5) * b.nx * 2.4, 0.6 + Math.random() * 1.5, b.z + (Math.random() - 0.5) * b.nz * 2.4), V((Math.random() - 0.5) * 0.8 + 0.5, 1.5 + Math.random() * 1.3, (Math.random() - 0.5) * 0.8), 2.4 + Math.random() * 1.4, [1.1, 3.0], [0.15, 0.14, 0.14, 0.42], [0.34, 0.33, 0.32, 0], 0.5, Math.random() - 0.5); }
      }
    }
    // gold and health on the ground: it scatters, then comes to you when you are near
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; o.t += dt;
      if (o.t < 0.5) { o.x += o.vx * dt; o.z += o.vz * dt; }
      const dx = me.pos.x - o.x, dz = me.pos.z - o.z, d = Math.hypot(dx, dz);
      if (o.t > 0.5 && d < 4.5 && me.alive) { const s = Math.min(d, (9 + 20 / (d + 0.5)) * dt); o.x += dx / (d || 1) * s; o.z += dz / (d || 1) * s; }
      o.mesh.position.set(o.x, 0.8 + 0.16 * Math.sin(o.t * 4 + i), o.z); o.mesh.rotation.y += dt * 3;
      const got = me.alive && d < 1.1 && o.t > 0.5 && me.pos.y < 2.5;
      if (got) { if (o.heal) g.heal(me, o.value); else { this.stat.gold += o.value; this.c.snd.play('tick', { p: 1.6, g: 0.5, gap: 0.04 }); } }
      if (got || o.t > 45) { this.c.scene.remove(o.mesh); this.orbs.splice(i, 1); }
    }
    // where you are
    const here = this.where(me.pos.x, me.pos.z);
    if (here !== this.place) { this.place = here; if (here && t > 4) this.c.toast(here.name + (here.theme ? ': ' + here.theme : '')); }
  }

  // what the camera must be able to see: you, and the one you are fighting
  seen() { return this.tgt ? [this.me, this.tgt] : [this.me]; }
  // everybody with a body: no house builds itself on top of one of them
  bodies() { return [this.me, ...this.foes, ...this.folk.map((n) => (n.pos ||= new THREE.Vector3(n.x, 0, n.z), n))].filter(Boolean); }
  // the sun's shadow follows you (its map covers 72 m; the vale is 212 m across)
  light(sun) {
    const p = this.me.pos, sp = this.S.sky.sunPos, x = Math.round(p.x), z = Math.round(p.z);
    sun.position.set(sp[0] + x, sp[1], sp[2] + z); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld();
  }

  // ───────── on the glass: tallies, names over heads, the talk panel, the map ─────────
  dom() {
    const mk = (tag, css, parent = document.body, text) => { const el = document.createElement(tag); el.style.cssText = css; if (text) el.innerHTML = text; parent.appendChild(el); return el; };
    this.box = mk('div', 'position:fixed;inset:0;pointer-events:none;display:none;z-index:3;font-family:inherit;color:#fff');
    this.line1 = mk('div', 'position:absolute;top:108px;left:50%;transform:translateX(-50%);font-size:12px;letter-spacing:1px;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;text-align:center', this.box);
    this.map = mk('canvas', 'position:absolute;right:14px;bottom:14px;width:176px;height:176px;border-radius:50%;border:2px solid rgba(255,255,255,.75);background:rgba(10,14,24,.72);box-shadow:0 2px 10px rgba(0,0,0,.6)', this.box);
    this.map.width = this.map.height = 352; this.base = document.createElement('canvas'); this.base.width = this.base.height = 352;
    // "E  talk to ..." when you stand beside someone
    this.ask = mk('div', 'position:absolute;left:50%;bottom:104px;transform:translateX(-50%);display:none;padding:6px 14px;border-radius:6px;background:rgba(10,14,24,.85);border:1px solid rgba(255,255,255,.35);font-size:14px;font-weight:700;white-space:nowrap', this.box);
    // the conversation
    this.say = mk('div', 'position:absolute;left:50%;bottom:104px;transform:translateX(-50%);display:none;width:min(680px,86vw);padding:12px 14px;border-radius:8px;background:rgba(10,14,24,.92);border:2px solid #fff;box-shadow:0 6px 24px rgba(0,0,0,.6);pointer-events:auto', this.box);
    const row = mk('div', 'display:flex;gap:12px;align-items:flex-start', this.say);
    this.sayImg = mk('img', 'width:76px;height:76px;object-fit:cover;border-radius:6px;image-rendering:pixelated;flex:none;background:#111', row); this.sayImg.onerror = () => { this.sayImg.style.visibility = 'hidden'; }; this.sayImg.onload = () => { this.sayImg.style.visibility = 'visible'; };
    const col = mk('div', 'flex:1;min-width:0', row);
    this.sayName = mk('b', 'font-size:19px;font-style:italic', col); this.sayTitle = mk('div', 'font-size:11px;opacity:.75;letter-spacing:1px;margin:1px 0 6px', col); this.sayText = mk('div', 'font-size:15px;line-height:1.4;min-height:42px', col);
    const btns = mk('div', 'display:flex;gap:8px;margin-top:8px;justify-content:flex-end', this.say), B = 'all:unset;cursor:pointer;padding:5px 12px;border-radius:5px;border:1px solid rgba(255,255,255,.35);font-size:13px;font-weight:700';
    mk('button', B, btns, '<span style="color:#ffd070">E</span> &nbsp;Go on').onclick = () => this.more();
    mk('button', B + ';background:#ffd070;color:#14161d', btns, 'C &nbsp;Challenge').onclick = () => this.challenge();
    mk('button', B, btns, '<span style="color:#ffd070">Q</span> &nbsp;Leave').onclick = () => this.shut();
    this.bars = []; this.tags = [];
  }
  bar(i) { if (!this.bars[i]) { const el = document.createElement('div'); el.style.cssText = 'position:absolute;height:5px;width:46px;transform:translate(-50%,-50%);background:rgba(8,10,16,.75);border:1px solid rgba(255,255,255,.8);border-radius:2px;overflow:hidden;display:none'; el.appendChild(document.createElement('i')).style.cssText = 'display:block;height:100%;background:#c58cff'; this.box.appendChild(el); this.bars[i] = el; } return this.bars[i]; }
  tag(i) { if (!this.tags[i]) { const el = document.createElement('div'); el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);font-size:12px;font-weight:800;font-style:italic;white-space:nowrap;text-shadow:0 1px 0 #000,0 0 5px #000;display:none'; this.box.appendChild(el); this.tags[i] = el; } return this.tags[i]; }
  // buildings and roads, drawn again twice a second so what has fallen goes dark
  mapStatic() {
    const x = this.base.getContext('2d'), O = this.O, S = this.S, k = 352 / (O.R * 2 + 10), P = (v) => 176 + v * k;
    x.clearRect(0, 0, 352, 352); x.save(); x.beginPath(); x.arc(176, 176, 176, 0, 7); x.clip();
    x.fillStyle = 'rgba(60,92,48,.9)'; x.fillRect(0, 0, 352, 352);
    for (const G of O.regions) { const a = G.a * Math.PI / 180; x.fillStyle = G.ground; x.globalAlpha = 0.6; x.beginPath(); x.moveTo(176, 176); x.arc(176, 176, 180, a - 0.3927, a + 0.3927); x.closePath(); x.fill(); } x.globalAlpha = 1;
    x.fillStyle = 'rgb(66,100,52)'; x.beginPath(); x.arc(176, 176, O.RV * k, 0, 7); x.fill();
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
    const { $, camera } = this.c, me = this.me, s = this.stat; if (!me) return;
    $('clk').textContent = s.gold; $('rnd').textContent = `GOLD   ·   RIVALS BEATEN ${s.beaten} / ${this.folk.length}`; $('clock').classList.remove('late');
    this.line1.textContent = `${this.place ? this.place.name.toUpperCase() : 'THE VALE'}   ·   ${s.wrecked} BUILDINGS DOWN   ·   RELICS ${s.relics} / ${this.O.chests.length}   ·   MET ${s.met} / ${this.folk.length}`;
    const v = V(); let n = 0, m = 0;
    // a bar over a rival or a sparring shade
    for (const f of this.foes) {
      if (!f.alive || me.dist(f) > 48) continue;
      v.copy(f.pos).setY(f.pos.y + 2.2).project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      const el = this.bar(n++), boss = f.kind === 'rival';
      el.style.display = 'block'; el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'; el.style.width = boss ? '84px' : '46px'; el.style.height = boss ? '7px' : '5px';
      el.style.borderColor = f === this.tgt ? '#ffe066' : 'rgba(255,255,255,.8)'; el.firstChild.style.width = Math.max(0, f.hp / f.hpMax * 100) + '%'; el.firstChild.style.background = boss ? f.hero.color : '#c58cff';
    }
    for (let i = n; i < this.bars.length; i++) this.bars[i].style.display = 'none';
    // a name over every resident within twenty metres
    for (const q of this.folk) {
      if (!q.fig || Math.hypot(q.x - me.pos.x, q.z - me.pos.z) > 20) continue;
      v.set(q.x, 2.2, q.z).project(camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
      const el = this.tag(m++); el.style.display = 'block'; el.style.left = (v.x * 0.5 + 0.5) * innerWidth + 'px'; el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + 'px'; el.style.color = q.hero.colorHi; el.textContent = q.hero.name + (q.beaten ? '  ✓' : ''); el.style.opacity = q === this.near ? 1 : 0.8;
    }
    for (let i = m; i < this.tags.length; i++) this.tags[i].style.display = 'none';
    const near = this.near && !this.talk ? this.near : null;
    this.ask.style.display = near ? 'block' : 'none'; if (near) this.ask.innerHTML = `<span style="color:#111;background:#ffd070;border-radius:3px;padding:0 6px;margin-right:8px">E</span>Talk to <span style="color:${near.hero.colorHi}">${near.hero.name}</span> <span style="opacity:.6;font-weight:400">· ${near.hero.title}</span>`;
    // the map: north up, the whole vale, you as an arrow on it
    if ((this.mapT -= 1 / 60) <= 0) { this.mapT = 0.5; this.mapStatic(); }
    const x = this.map.getContext('2d'), O = this.O, k = 352 / (O.R * 2 + 10), P = (q) => 176 + q * k;
    x.clearRect(0, 0, 352, 352); x.drawImage(this.base, 0, 0);
    for (const ch of O.chests) if (ch.seen && !ch.got) { x.fillStyle = '#ffd24a'; x.strokeStyle = '#3a2a08'; x.lineWidth = 1.5; x.fillRect(P(ch.x) - 4, P(ch.z) - 3, 8, 6); x.strokeRect(P(ch.x) - 4, P(ch.z) - 3, 8, 6); }
    for (const o of this.orbs) { x.fillStyle = o.heal ? '#7dffa0' : '#ffd24a'; x.fillRect(P(o.x) - 1.5, P(o.z) - 1.5, 3, 3); }
    for (const q of this.folk) { x.fillStyle = q.beaten ? 'rgba(255,255,255,.45)' : q.hero.color; x.strokeStyle = '#000'; x.lineWidth = 1; x.beginPath(); x.arc(P(q.x), P(q.z), 3, 0, 7); x.fill(); x.stroke(); }
    for (const f of this.foes) { if (!f.alive) continue; x.fillStyle = f.kind === 'rival' ? '#ffb020' : '#b26bff'; x.beginPath(); x.arc(P(f.pos.x), P(f.pos.z), f.kind === 'rival' ? 6 : 4, 0, 7); x.fill(); }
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
  state() { const s = this.stat; return { on: this.on, t: +s.t.toFixed(1), gold: s.gold, duels: s.duels, wins: s.wins, losses: s.losses, beaten: s.beaten, met: s.met, relics: s.relics, falls: s.falls, wrecked: s.wrecked, splash: s.splash, swept: s.swept, folk: this.folk.length, shown: this.folk.filter((n) => n.fig).length, foes: this.foes.map((f) => f.kind + ':' + f.hero.id + ':' + Math.round(f.hp)), duel: this.duel ? this.duel.hero.id : null, talk: this.talk ? this.talk.hero.id : null, near: this.near ? this.near.hero.id : null, orbs: this.orbs.length, pooled: [...this.pool.values()].reduce((n, l) => n + l.length, 0), target: this.tgt ? this.tgt.kind : null, place: this.place ? this.place.id : null }; }
}
