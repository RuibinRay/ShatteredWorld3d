// A plain blow (J) that meets no fighter strikes what stands there: a wall, a tree, a crate, a chest, a pillar (Ray, 2026-12-25).
// Until then a blow that found nobody was over: walls and chests needed a skill.
//   standing(f, range, wide)  what stands before somebody who strikes. game.js asks when a blow begins and there is nobody to fight:
//                             the body then turns to the thing, steps up to it and aims at its height, as it does with a fighter
//   strike(f, a)              the blow lands. game.js asks at that moment, and only if the blow has found no fighter
// What becomes of a town's wall or tree is in stages.js (facing, knock). The courtyard's pillars, shrines and low walls, and the towns'
// crates, barrels, benches and rails, are physics blocks and are dealt with here.
// How much a thing takes: a wall, a pillar or a shrine a whole J J J J (three points: half a one for a light blow, one and a half for the
// last); a crate or a chest goes at the first blow, a tree at the second. A fight is not touched by any of this.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), R = Math.random;
const _h = V(), _l = V(), _p = V(), _s = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color(), ONE = V(1, 1, 1);
const STRONG = new Set(['great', 'hammer', 'brawl']);      // their last blow goes on into what is behind
const FULL = 3, MARKS = 40, CHIPS = 72, SHARP = new Set(['card', 'paper', 'shuriken', 'feather', 'blade', 'sword', 'dart', 'needle', 'arrow', 'disc', 'wheel', 'kite', 'moon', 'gear', 'spear', 'bone']);      // SHARP: what is thrown and sticks or slices; anything else that leaves a hand scorches

// ───────── the mark a blow leaves on a wall ─────────
// a crack of a fist or a foot, the gash of a blade, the hole of a bullet, the scorch of something cast. Three of each, drawn once
const MAPS = {};
function map(kind, v) {
  const key = kind + v; if (MAPS[key]) return MAPS[key];
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), rn = (k) => (R() - 0.5) * 2 * k; x.lineCap = x.lineJoin = 'round';
  const DARK = 'rgba(18,13,10,0.92)', LIP = 'rgba(255,241,216,0.5)';
  // one crack: a jagged line that thins as it runs out, with a pale lip on the side the light comes from
  const ray = (a, r0, r1, w) => { const P = [[128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0]], n = 6; for (let i = 1; i <= n; i++) { const r = r0 + (r1 - r0) * i / n, b = a + rn(0.16) * (i > 1 ? 1 : 0.3); P.push([128 + Math.cos(b) * r, 128 + Math.sin(b) * r]); } for (const [st, o, k] of [[LIP, -2.2, 0.8], [DARK, 0, 1]]) for (let i = 0; i < n; i++) { x.strokeStyle = st; x.lineWidth = Math.max(0.8, w * k * (1 - i / n)); x.beginPath(); x.moveTo(P[i][0] + o, P[i][1] + o); x.lineTo(P[i + 1][0] + o, P[i + 1][1] + o); x.stroke(); } return P; };
  const pit = (r, jag) => { const P = []; for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283, q = r * (1 + rn(jag)); P.push([128 + Math.cos(a) * q, 128 + Math.sin(a) * q]); } const go = (o) => { x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0] + o, p[1] + o) : x.moveTo(p[0] + o, p[1] + o))); x.closePath(); }; x.fillStyle = LIP; go(-3); x.fill(); x.fillStyle = DARK; go(0); x.fill(); x.fillStyle = 'rgba(70,52,38,0.8)'; x.beginPath(); x.arc(128 + r * 0.2, 128 + r * 0.24, r * 0.5, 0, 7); x.fill(); };
  if (kind === 'crack') { const n = 8 + (v % 2), a0 = R() * 6; for (let i = 0; i < n; i++) { const P = ray(a0 + i / n * 6.283 + rn(0.24), 20, i % 2 ? 76 + R() * 22 : 104 + R() * 20, i % 2 ? 6 : 8); if (i % 3 === 0) { const q = P[3], a = Math.atan2(q[1] - 128, q[0] - 128) + (R() < 0.5 ? 0.9 : -0.9); x.strokeStyle = DARK; x.lineWidth = 2.6; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[0] + Math.cos(a) * 24, q[1] + Math.sin(a) * 24); x.stroke(); } } pit(25, 0.24); }
  else if (kind === 'gash') { const up = [], dn = []; for (let i = 0; i <= 22; i++) { const u = i / 22, w = 10 * Math.sin(Math.PI * u) ** 0.65, bow = 7 * Math.sin(Math.PI * u) * (v - 1); up.push([10 + 236 * u, 128 + bow - w + rn(1.6)]); dn.push([10 + 236 * u, 128 + bow + w * 0.8 + rn(1.6)]); } const go = (o) => { x.beginPath(); up.forEach((p, i) => (i ? x.lineTo(p[0], p[1] + o) : x.moveTo(p[0], p[1] + o))); for (const p of dn.slice().reverse()) x.lineTo(p[0], p[1] + o); x.closePath(); }; x.fillStyle = LIP; go(4); x.fill(); go(-2.5); x.fill(); x.fillStyle = DARK; go(0); x.fill(); x.strokeStyle = DARK; for (let i = 0; i < 7; i++) { const p = R() < 0.5 ? up[3 + (R() * 17 | 0)] : dn[3 + (R() * 17 | 0)], s = p[1] < 128 ? -1 : 1; x.lineWidth = 2.4; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] + rn(9), p[1] + s * (9 + R() * 15)); x.stroke(); } }
  else if (kind === 'hole') { for (let i = 0; i < 6; i++) ray(i + R(), 13, 38 + R() * 24, 4.6); pit(17, 0.16); }
  else { const G = x.createRadialGradient(128, 128, 8, 128, 128, 112); G.addColorStop(0, 'rgba(14,10,9,0.95)'); G.addColorStop(0.45, 'rgba(24,17,14,0.7)'); G.addColorStop(1, 'rgba(30,22,18,0)'); x.fillStyle = G; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 26; i++) { const a = R() * 6.283, r = 40 + R() * 62; x.fillStyle = `rgba(16,11,9,${0.25 + R() * 0.35})`; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + R() * 10, 0, 7); x.fill(); } for (let i = 0; i < 6; i++) ray(i + R(), 16, 60 + R() * 36, 5); pit(14, 0.3); }
  return (MAPS[key] = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
}
const PLANE = new THREE.PlaneGeometry(2, 2);

export class Knock {
  // o: scene, g, fx, snd, pieces (the loose blocks), stage() (the town, or null in the courtyard), mat (what the courtyard's blocks are drawn with), after (seconds until they come back), touchLine(fig, aim)
  constructor(o) { Object.assign(this, o); this.marks = []; this.shakes = []; this.chips = []; this.n = this.landed = 0; this.last = null; }      // n: blows that struck something, landed: those that have arrived (what is thrown takes a moment)
  clear() { for (const m of this.marks) this.scene.remove(m.m); this.marks = []; this.shakes = []; this.chips = []; if (this.pool) { this.scene.remove(this.pool); this.pool.count = 0; } }

  // the nearest thing before f: no further than `range` from the middle of the body, no further round than `wide` from where they face.
  // Not what hangs overhead, not what lies under the feet, not a block that has already come loose. way: another direction than the body's
  standing(f, range, wide, way) {
    const st = this.stage(), y = f.pos.y + 1.05, dx = way ? way.x : Math.sin(f.yaw), dz = way ? way.z : Math.cos(f.yaw), was = f.thing && this.g.now - f.thingT < 1.5 ? f.thing : null; let T = st ? st.facing(f.pos, dx, dz, range, wide, was && was.c) : null;      // was: a combo stays on what it began with
    for (const p of this.pieces) {
      if (p.st !== 0 || p.held) continue; const X = p.home.x - f.pos.x, Z = p.home.z - f.pos.z, far = range + p.big; if (X * X + Z * Z > far * far) continue;
      _h.set(p.dim[0] / 2, p.dim[1] / 2, p.dim[2] / 2); _l.copy(_h).negate(); _p.set(-X, y - p.home.y, -Z).applyQuaternion(_q.copy(p.q0).invert()).clamp(_l, _h).applyQuaternion(p.q0);
      const qx = _p.x + X, qz = _p.z + Z, qy = _p.y + p.home.y, d = Math.hypot(qx, qz), dy = Math.abs(qy - y); if (d > range || dy > 0.95 || (p.owner && qy < y - 0.5)) continue;
      const a = d < 0.12 ? 0 : Math.acos(clamp((qx * dx + qz * dz) / d, -1, 1)); if (a > wide) continue; const s = d + (Math.abs(X * dz - Z * dx) < p.big * 0.75 || d < 0.12 ? 0 : 0.6 + a * 1.5) + dy * 0.4 - (was && was.p && p.owner && p.owner === was.p.owner ? 1.2 : 0); if (T && s >= T.s) continue;      // what they face comes before what stands at their side
      const tall = p.owner ? [f.pos.y + 0.35, f.pos.y + 2.1] : [p.home.y - p.dim[1] / 2, p.home.y + p.dim[1] / 2];
      T = { p, s, d, x: f.pos.x + qx, z: f.pos.z + qz, y0: tall[0], y1: tall[1], n: d < 0.12 ? V(-dx, 0, -dz) : V(-qx / d, 0, -qz / d) };
    }
    if (T) { T.y0 = Math.max(T.y0, f.pos.y); T.y1 = Math.max(T.y0 + 0.15, Math.min(T.y1, f.pos.y + 2.3)); T.line = [V(T.x, T.y0, T.z), V(T.x, T.y1, T.z)]; }
    return T;
  }
  there(T) { return T.c ? T.c.alive : T.p.st === 0; }

  // an error in here ends the blow and not the game (survive in game.js)
  strike(f, a) { try { return this.blow(f, a); } catch (e) { this.survive(e); return false; } }
  blow(f, a) {
    const { g, fx, snd } = this, st = this.stage(), dive = a.kind === 'dive', style = f.hero.melee, shot = a.kind === 'combo' && a.ex.far && (style === 'gun' || style === 'throw' || style === 'caster' || a.ex.proj);
    let T = a.mark && this.there(a.mark) ? a.mark : null; if (T && Math.hypot(T.x - f.pos.x, T.z - f.pos.z) > a.touch + 0.35) T = null;
    if (!T && dive && st) T = st.under(f.pos);                         // a dive onto a roof goes through it
    T ||= this.standing(f, a.touch, dive ? 1.2 : 0.6); if (!T) return false;
    const heavy = !!a.d.heavy || a.kind === 'launcher' || dive || (a.kind === 'combo' && a.i === a.n - 1), n = T.n, dir = V(Math.sin(f.yaw), 0, Math.cos(f.yaw)); let at;
    if (T.down) at = f.pos.clone();
    else if (a.aim && !shot) {
      // the bones where the blow has put them now, and then the last bit of the way: whatever strikes is set on the face of the thing
      const F = f.fig; if (F.vel) for (const k in F.vel) F.vel[k] *= 0.2; F.update(0.001); const L = this.touchLine(F, a.aim), tip = L ? L[1] : f.center();
      const gap = (tip.x - T.x) * n.x + (tip.z - T.z) * n.z, room = (f.pos.x - T.x) * n.x + (f.pos.z - T.z) * n.z - 0.47, go = gap > 0.02 ? Math.min(gap, 0.5, Math.max(0, room)) : gap < -0.12 ? Math.max(gap, -0.35) : 0;
      // in a fight nobody is moved: only the mark goes where the wall is
      if (go && a.lone) f.pos.addScaledVector(n, -go);
      if (go) tip.addScaledVector(n, -go);
      T.gap = gap - go; at = tip.addScaledVector(n, -T.gap);
    } else { const h = f.fig.hand(!(a.ex.left)); at = V(T.x, a.kind === 'sweep' ? f.pos.y + 0.35 : a.kind === 'launcher' ? f.pos.y + 1.2 : h.y, T.z); }
    { const ox = at.x - T.x, oz = at.z - T.z, o = Math.hypot(ox, oz), w = T.wide || 0.9; if (o > w && !T.down) { at.x = T.x + ox / o * w; at.z = T.z + oz / o * w; } } if (!T.down) at.y = clamp(at.y, T.y0 + 0.07, Math.max(T.y0 + 0.08, T.y1 - 0.07));
    if (T.c) st.look(T.c.b, f); f.thing = T; f.thingT = g.now; f.thingI = a.kind === 'combo' && f.onGround ? a.i : -1; f.thingAt = f.pos.clone(); f.thingYaw = f.yaw; this.n++; const col = f.hero.meleeCol || f.hero.fx, strong = STRONG.has(style) || (f.hero.look && f.hero.look.build === 'heavy'), edge = f.fig.bladed && (!a.aim || a.aim.weapon) && !shot, wood = T.c ? st.woody(T.c) : !!st || !!(T.p.owner && T.p.owner.hw);
    const land = () => {
      if (!this.there(T)) return; const broke = T.c ? st.knock(T, at, dir, heavy, strong) : this.block(T, at, dir, heavy); this.last = { T, at, broke, heavy, f, a }; this.landed++;
      const out = at.clone().addScaledVector(n, 0.14); fx.hitSpark(out, col, heavy, true); if (heavy) fx.ring(out, 0.25, 2.1, 0.24, col[0], T.down ? V(0, 1, 0) : n, 0.06); if (!st) fx.dust(out, heavy ? 6 : 3, 0.9);
      if (!broke && !T.down) this.mark(T, at, shot ? (style === 'gun' ? 'hole' : SHARP.has(a.ex.proj || f.hero.meleeShape) ? 'gash' : 'burn') : edge ? 'gash' : 'crack', heavy, a.tilt);
      snd.play(broke && wood ? 'splinter' : wood ? 'wood' : 'stone', { p: (heavy ? 0.82 : 1) * (0.92 + R() * 0.18), g: heavy ? 1.25 : 1 }); if (!st || !broke) fx.shake = Math.max(fx.shake, heavy ? 0.2 : 0.07);
    };
    const wait = shot && style !== 'gun' ? 0.13 * T.d / Math.max(1, a.reach) : 0; if (wait > 0.02) g.after(wait, land); else land();
    // how it feels to whoever struck: a short stop and a step back off a wall that held. In a fight with somebody else about, nothing stops
    if (a.lone && !shot) { g.freeze = Math.max(g.freeze, heavy ? 0.07 : 0.035); g.shaken = null; g.stopFx = true; }
    if (f.onGround && !shot && !dive && a.lone) { const k = this.there(T) ? -1.5 : 1.8; f.vel.x += dir.x * k; f.vel.z += dir.z * k; }
    else if (!f.onGround && !dive && a.lone && a.i < a.n - 1) f.vel.y = Math.max(f.vel.y, 4.6);
    return true;
  }

  // ───────── physics blocks ─────────
  block(T, at, dir, heavy) {
    const p = T.p, o = p.owner, st = this.stage(), g = this.g;
    if (st) { this.splinter(p, dir, heavy); return true; }
    this.shed(at, T.n, p, heavy ? 8 : 4, heavy);
    if (o) { if (g.now - (o.dentT ?? -99) > this.after) o.dent = 0; o.dentT = g.now; o.dent = (o.dent || 0) + (heavy ? 1.5 : 0.5); if (o.dent < FULL - 0.05) { this.shake(o, p, at, dir, heavy); return false; } o.dent = 0; if (o.hw) g.blast(at.clone().addScaledVector(dir, 0.3), 3.4, 40, true); else this.topple(o, p, dir); return true; }
    // a low wall: the brick that was struck is knocked out of it, by a heavy blow those round it too
    for (const q of p.G.parts.includes(p) && p.G.parts.length > 1 ? p.G.parts : this.pieces) {
      if (q.st > 1 || q.owner || q.held) continue; const t = q.body.translation(), L = Math.hypot(t.x - p.home.x, t.y - p.home.y, t.z - p.home.z); if (q !== p && (!heavy || L > 1.5)) continue; const k = (heavy ? 9.5 : 7.5) * (q === p ? 1 : 1 - L / 2.2), s = ((t.x - at.x) * dir.z - (t.z - at.z) * dir.x) * 1.6;
      q.body.wakeUp(); q.body.setLinvel({ x: dir.x * k + dir.z * s, y: 1.6 + R() * 1.6, z: dir.z * k - dir.x * s }, true); q.body.setAngvel({ x: dir.z * 3 + R() - 0.5, y: (R() - 0.5) * 5, z: -dir.x * 3 + R() - 0.5 }, true);
    }
    return true;
  }
  // a pillar that has had enough: the drum that was struck is knocked out from under the rest, and what stood on it goes over like a felled
  // tree, away from whoever struck it. What is below stays as a stump until the pillar stands again
  topple(o, p, dir) {
    const g = this.g, w = 1.55; o.alive = false; p.G.fixAt = g.now + this.after; p.G.hitT = g.now;
    for (const q of p.G.parts) {
      if (q.st > 1 || q.held) continue; const h = q.home.y - p.home.y; q.body.wakeUp(); if (h < -0.05) continue; const v = h < 0.05 ? 6.5 : 0.9 + w * h, a = h < 0.05 ? 2.4 : w;
      q.body.setLinvel({ x: dir.x * v, y: h < 0.05 ? 0.6 : 0.3, z: dir.z * v }, true); q.body.setAngvel({ x: dir.z * a, y: (R() - 0.5) * 0.5, z: -dir.x * a }, true);
    }
    this.snd.play('crumble', { gap: 0.3, p: 0.8 + R() * 0.4 }); this.fx.dust(V(o.x, p.home.y, o.z), 12, 2.2); this.fx.shake = Math.max(this.fx.shake, 0.25);
  }
  // a crate, a barrel, a bench: it bursts into planks where it stands, and comes back with the others
  splinter(p, dir, heavy) {
    const b = p.body, t = b.translation(), r = b.rotation(), G = p.G, g = this.g; p.st = 2; p.t = 9; p.at = V(t.x, t.y, t.z); p.q = new THREE.Quaternion(r.x, r.y, r.z, r.w); b.setEnabled(false); if (!G.fixAt) G.fixAt = g.now + this.after; G.hitT = g.now;
    for (const q of this.pieces) if (q !== p && q.st === 0 && q.home.y > p.home.y && Math.hypot(q.home.x - p.home.x, q.home.z - p.home.z) < p.big + q.big) q.body.wakeUp();      // what stood on it falls
    if (p.mesh.instanceColor) p.mesh.getColorAt(p.index, _c); else _c.set(0x8a6a44); this.stage().planks(p.at, p.q, p.dim, [_c.r, _c.g, _c.b], dir, heavy);
  }
  // chips of stone in the courtyard, where there is no town to lend its debris
  shed(at, n, p, k, heavy) {
    if (!this.pool) { const G = new THREE.TetrahedronGeometry(0.11, 0); this.pool = new THREE.InstancedMesh(G, this.mat, CHIPS); this.pool.castShadow = this.pool.receiveShadow = true; this.pool.frustumCulled = false; this.pool.setColorAt(0, _c.set(0xffffff)); this.pool.count = 0; }
    if (p.mesh.instanceColor) p.mesh.getColorAt(p.index, _c); else _c.set(0xb8b0a0); const col = _c.clone();
    for (let i = 0; i < k; i++) { const v = n.clone().multiplyScalar(2 + R() * (heavy ? 5 : 3.5)).addScaledVector(V(-n.z, 0, n.x), (R() < 0.5 ? -1 : 1) * (1 + R() * 4)).setY(1.5 + R() * 4.5); this.chips.push({ p: at.clone().add(V((R() - 0.5) * 0.3, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3)), v, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), w: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), s: 0.6 + R() * (heavy ? 1.3 : 0.8), t: 0, col: col.clone().multiplyScalar(0.8 + R() * 0.35) }); }
    if (this.chips.length > CHIPS) this.chips.splice(0, this.chips.length - CHIPS); if (!this.pool.parent) this.scene.add(this.pool);
  }
  // the blocks give a little under the blow and come back: a pillar sways, a wall shudders where it was struck
  shake(o, p, at, dir, heavy) { for (const q of p.G.parts) { if (q.st !== 0) continue; const k = o.hw ? 1 - Math.hypot(q.home.x - at.x, (q.home.y - at.y) * 0.8, q.home.z - at.z) / 2.2 : 0.35 + q.home.y / 5; if (k > 0) { this.shakes = this.shakes.filter((s) => s.p !== q); this.shakes.push({ p: q, d: dir, k: k * (heavy ? 0.075 : 0.045), t: 0 }); } } }

  mark(T, at, kind, heavy, tilt) {
    if (T.c && T.c.b.prop) return; const m = new THREE.Mesh(PLANE, map(kind, R() * 3 | 0)), inset = T.c ? (T.foot && at.y < T.foot ? 0.014 : -0.05) : 0.014, small = T.p && T.p.owner && !T.p.owner.hw ? 0.72 : 1;
    m.position.copy(at).addScaledVector(T.n, inset); m.lookAt(_p.copy(m.position).add(T.n)); m.rotateZ(kind === 'gash' ? (tilt ?? 0.6) * 0.8 + (R() - 0.5) * 0.3 : R() * 6.283); m.scale.setScalar((kind === 'hole' ? 0.34 : kind === 'gash' ? 0.8 : 0.52) * (heavy ? 1.4 : 0.9 + R() * 0.3) * small);
    m.renderOrder = 1; this.scene.add(m); this.marks.push({ m, T, t: 0 }); if (this.marks.length > MARKS) this.scene.remove(this.marks.shift().m);
  }

  step(dt) {
    for (let i = this.marks.length - 1; i >= 0; i--) { const k = this.marks[i], c = k.T.c; k.t += dt; if (c ? !c.alive || c.hp >= c.hp0 : k.T.p.st !== 0 || k.t > this.after) { this.scene.remove(k.m); this.marks.splice(i, 1); } else if (c) k.m.visible = c.shown; }
    if (this.shakes.length) {
      const dirty = new Set();
      this.shakes = this.shakes.filter((s) => { const p = s.p; if (p.st !== 0) return false; s.t += dt; const on = s.t < 0.22, k = on ? s.k * Math.exp(-s.t * 13) * Math.cos(s.t * 62) : 0; p.mesh.setMatrixAt(p.index, _m.compose(_p.copy(p.home).addScaledVector(s.d, k), p.q0, ONE)); dirty.add(p.mesh); return on; });
      dirty.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    }
    if (this.chips.length) {
      this.chips = this.chips.filter((k) => { k.t += dt; k.v.y -= 24 * dt; k.p.addScaledVector(k.v, dt); if (k.p.y < 0.05 && k.v.y < 0) { k.p.y = 0.05; k.v.y *= -0.3; k.v.x *= 0.5; k.v.z *= 0.5; } k.q.premultiply(_q.setFromAxisAngle(k.w, dt * 11)); return k.t < 0.9; });
      this.chips.forEach((k, i) => { this.pool.setMatrixAt(i, _m.compose(k.p, k.q, _s.setScalar(k.s * Math.min(1, (0.9 - k.t) * 5)))); this.pool.setColorAt(i, k.col); }); this.pool.count = this.chips.length; this.pool.instanceMatrix.needsUpdate = this.pool.instanceColor.needsUpdate = true;
    }
  }
}
