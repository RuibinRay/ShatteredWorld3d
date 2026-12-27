// staging.js (2026-12-23): what a skill's thing DOES once it is made. Ray: "improve each skill's appearance. For example,
// Nami's shark should look like an actual shark". A real shark was made (creatures.js) and then nobody saw it: a shot
// crosses seven metres in a fifth of a second, and on the frame it struck it was taken away and a white star drawn over the
// place. Here a thing goes on for half a second in its own way: a shark hangs on and shakes, an arrow stays stuck and
// quivers, a flask breaks, a saw grinds, a sword stands in the floor point down, vines and hands come up out of it.
// Nothing here deals damage or moves a fighter: the kinds in skills.js do that, at the times they always did.
import * as THREE from 'three';
import { thing, avatar, links, through, V, UP, rnd, ease, flat } from './skills.js';      // (skills.js imports this file too: these are only used once a skill is cast)
import { CREATURES } from './shapes.js';
import { mat, mesh, cloud, blaze, gush, gout, GEO, isFire, isWet } from './energy.js';

const SET = (...a) => new Set(a), TAU = Math.PI * 2, S = Math.sin, C = Math.cos, clamp = (x) => Math.max(0, Math.min(1, x));
const CLOUD = SET('smoke', 'steam', 'sand', 'salt', 'mimic', 'spore'), FLYERS = SET('bird', 'bat', 'butterfly', 'bee'), SWIM = SET('shark', 'fish');
// points its +Z along d and turns its flat side (+Y) to face: a sword stood on its point shows its width, not its edge
export const aim = (m, d, face) => { const z = d.clone().normalize(), y = face.clone().addScaledVector(z, -face.dot(z)); if (y.lengthSq() < 1e-4) y.set(1, 0, 0); y.normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); return m; };
// stands a thing built upright (its height along +Y, its face +Z) on a line, leaning
export const stand = (m, up, face) => { const y = up.clone().normalize(), z = face.clone().addScaledVector(y, -face.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); return m; };
export const toCam = (g, at) => g.camPos().sub(at).setY(0).normalize();
// how far out from a point a thing may go along d (level) before it is on the lens: r, or less on the camera's side
export const room = (g, at, d, r, keep = 2.7) => { const e = g.camPos().sub(at).setY(0), L2 = e.lengthSq(), k = d.x * e.x + d.z * e.z, off = L2 - k * k; if (k <= 0 || off > keep * keep) return r; return Math.min(r, Math.max(0.7, k - Math.sqrt(keep * keep - off))); };

// ───────── what a thrown thing does where it strikes ─────────
const BITE = SET('wolf', 'tiger', 'bear', 'shark', 'serpent', 'bat', 'fish', 'spider', 'bird', 'tortoise', 'butterfly', 'bee'), STICK = SET('arrow', 'dart', 'needle', 'spear', 'sword', 'feather', 'card', 'paper', 'iceshard', 'clockhand', 'bone', 'petal', 'leaf', 'blade', 'sandspike', 'note'), PRESS = SET('fist', 'palm', 'sandhand', 'shield', 'magnet', 'puppet'), SPIN = SET('gear', 'disc', 'wheel', 'taiji', 'shuriken');
// These break or go off, but not in the instant they touch: for a tenth of a second (and through the pause of the hit) they are seen whole
// against whoever they struck. They used to be gone in that very frame, which is the one that is looked at longest
const BREAK = { boulder: 0x8a7a66, flask: 0xdff4ff, mirror: 0xdaf4ff, crystal: 0, bell: 0xb98232, lantern: 0xc07a3a, skull: 0xe8e0d0 };
const GONE = SET('orb', 'fireball', 'sun', 'bolt', 'bullet', 'beam', 'flame', 'smoke', 'wave', 'blackhole', 'bomb', 'clone', 'tornado', 'cradle');
const st0 = (col) => (col.hero ? col.hero.style : '');
export function settle(g, m, { c, t, hit, p, v, col, sc }) {
  const fx = g.fx, shape = m.userData.shape, s0 = m.scale.x, gone = () => g.scene.remove(m);
  if (shape === 'clone') {      // it strikes, goes on past them and is smoke two metres behind (it went up in smoke over their face)
    const f = m.userData.fig, d = v.clone().setY(0).normalize(), sd = V(d.z, 0, -d.x), k = (g.cloneTurn = ((g.cloneTurn || 0) + 1) % 4), q0 = m.position.clone(), foot = t.pos.clone().setY(0).addScaledVector(d, -0.95).addScaledVector(sd, [0.35, -0.5, 0.1, 0.6][k]); if (f && f.snap) { f.plant = 'free'; f.snap(['a3s', 'a1s', 'hbs', 'a4s'][k]); }
    m.position.copy(foot); g.each(0.34, (time) => { const e = clamp((time - 0.1) / 0.24); m.position.copy(foot).addScaledVector(d, 0.25 * clamp(time / 0.05) + 2.6 * e * e).addScaledVector(sd, (k % 2 ? -1 : 1) * 0.8 * e); }, () => { gone(); fx.puffball(m.position.clone().setY(0.9), 0.75, col, 0.4, 1, 4, { kind: 'puff' }); }); return;
  }
  const dir = v.clone().normalize(), side = V(dir.z, 0, -dir.x), q0 = m.quaternion.clone(), tick = m.userData.tick, off = hit ? p.clone().sub(t.center()) : null, at = () => (off ? t.center().add(off) : p.clone());
  const rocket = shape === 'bullet' && (st0(col) === 'mech' || /rocket|missile/i.test(col.name || '')), goes = shape === 'bomb' || rocket;
  if (BREAK[shape] !== undefined || goes) {
    g.each(0.1, (time) => { const k = Math.min(1, time / 0.05); m.position.copy(at()).addScaledVector(dir, 0.08 + 0.2 * k); m.quaternion.copy(q0); m.scale.set(s0 * (1 + 0.08 * k), s0 * (1 + 0.08 * k), s0 * (1 - 0.14 * k)); }, () => {
      const q = m.position.clone(); gone();
      if (goes) { fx.puffball(q, 1.0 + sc * 0.3, ['#ffb030', '#ffe0a0', '#ff5a10'], 0.5, 1.6, 6, { kind: 'blob', fire: true }); fx.shards(q, 10, 0.8, 0x4a4e5c, col, true); fx.embers(q, ['#fff2c0', '#ffd070', '#ff9030'], 24, 12); return; }
      fx.shards(q, 18, 0.55 + sc * 0.32, BREAK[shape] || col[0], col, shape === 'boulder' || shape === 'bell');
      if (shape === 'flask' && !m.userData.dry) { const m = gush(fx.dye(col), 7, { order: 4 }), cm = toCam(g, q); m.userData.fx = 1; g.scene.add(m); play(g, m, 0.42, (time, dt, f) => { m.position.copy(q).addScaledVector(cm, 0.2).add(V(0, -0.75, 0)); m.scale.set(1.5 * (0.6 + 0.5 * f), 1.9 * S(Math.min(1, f * 1.1 + 0.15) * Math.PI) ** 0.6, 1); m.material.userData.age(clamp((f - 0.5) * 2)); }); fx.column(q.clone().setY(0), 1.0, 0.7, col[0], 0.55, 'cyl', 0, { flow: 'water' }); fx.decal(q.clone().setY(0.03), 2.0, new THREE.Color(col[0]).getHex(), 5, 0.7); }
      if (shape === 'boulder') fx.dust(q, 10, 2);
    });
    return;
  }
  if (GONE.has(shape)) { gone(); return; }
  if (BITE.has(shape)) {
    const swim = SWIM.has(shape), fly = FLYERS.has(shape), HANG = hit ? 0.32 : 0.02, END = HANG + 0.28; let splashed = false;
    g.each(END, (time, dt) => {
      if (time < HANG) { m.userData.bite = 0.1 + 0.9 * Math.abs(C(time * 25)); if (tick) tick(time * 1.5); m.position.copy(at()).addScaledVector(side, S(time * 60) * 0.06 * sc); m.quaternion.copy(q0); m.rotateZ(S(time * 46) * (fly ? 0.1 : 0.24)); }
      else { const k = (time - HANG) / 0.28; m.userData.bite = 0; m.userData.dive = 0; if (tick) tick(time * 1.5); m.position.addScaledVector(dir, 12 * dt); m.position.y += (swim ? 3 - 26 * k : fly ? 10 : 6 - 15 * k) * dt; m.quaternion.copy(q0); m.rotateX(swim ? -0.3 + k * 1.5 : fly ? -0.7 : -0.55 + k * 1.2); m.scale.setScalar(Math.max(0.001, s0 * (1 - k ** 3))); if (swim && k > 0.55 && !splashed) { splashed = true; fx.column(m.position.clone().setY(0), 1.6 + sc * 0.5, 0.5 + sc * 0.16, col[0], 0.5, 'cyl', 0, { flow: 'water' }); } }
    }, () => { gone(); if (!swim) fx.burst(m.position, col, 6, 3, [0.4, 0.05], 0.25); });
    return;
  }
  if (STICK.has(shape)) { const deep = hit ? 0.2 * sc : 0.1 * sc; g.each(0.62, (time) => { const k = clamp((time - 0.46) / 0.16); m.position.copy(at()).addScaledVector(dir, deep * Math.min(1, time * 20)); m.quaternion.copy(q0); m.rotateX(S(time * 70) * 0.18 * Math.exp(-time * 9)); m.scale.setScalar(Math.max(0.001, s0 * (1 - k * k))); }, gone); return; }
  if (shape === 'slime' || shape === 'ink') { g.each(0.5, (time) => { const k = clamp(time / 0.08), e = clamp((time - 0.32) / 0.18), w = s0 * (1 + 0.55 * k + 0.12 * S(time * 34) * Math.exp(-time * 6)) * (1 - e * e); m.position.copy(at()).addScaledVector(dir, 0.35).add(V(0, -time * 0.9, 0)); m.scale.set(Math.max(0.001, w), Math.max(0.001, w), Math.max(0.001, s0 * (1 - 0.62 * k) * (1 - e))); }, gone); fx.burst(p, col, 14, 7, [0.6, 0.08], 0.5, 1); return; }      // it flattens on what it hits and runs down
  if (PRESS.has(shape)) { const home = shape === 'fist' || shape === 'shield'; g.each(home ? 0.4 : 0.32, (time) => { const push = clamp(time / 0.06), back = clamp((time - 0.17) / (home ? 0.23 : 0.15)); m.position.copy(at()).addScaledVector(dir, 0.4 * push); if (home && back > 0) m.position.lerp(c.fig.hand(), back * back); m.scale.setScalar(Math.max(0.001, s0 * (1 + 0.14 * push) * (home ? 1 - 0.7 * back * back : 1 - back * back))); if (shape === 'puppet' && tick) tick(time * 2); }, gone); return; }      // a fist is pulled back to the hand like rubber, a shield flies home
  if (SPIN.has(shape)) { g.each(0.44, (time) => { const k = clamp((time - 0.32) / 0.12); if (tick) tick(3 + time * 2.4); m.position.copy(at()).addScaledVector(dir, 0.3).add(V(rnd(0.05), rnd(0.05), rnd(0.05))); if (k === 0) fx.embers(m.position, ['#ffffff', '#ffe2a0', '#ff9a30'], 2, 8); m.scale.setScalar(Math.max(0.001, s0 * (1 - k * k))); }, gone); return; }
  { const u = V(-dir.x * 3 + rnd(2), 5 + Math.random() * 2, -dir.z * 3 + rnd(2)); g.each(0.5, (time, dt, f) => { u.y -= 16 * dt; m.position.addScaledVector(u, dt); m.rotateX(dt * 13); m.rotateY(dt * 8); m.scale.setScalar(Math.max(0.001, s0 * (1 - f * f))); }, gone); }
}
// how wide and how long a tail (metres, seconds): none on an animal or a man, a thin streak behind steel, a full one behind fire and light
const STREAK = SET('dart', 'needle', 'arrow', 'spear', 'shuriken', 'card', 'paper', 'feather', 'coin', 'bone', 'leaf', 'petal', 'disc', 'note', 'sword', 'clockhand', 'kite', 'gear', 'magnet', 'chain', 'ribbon', 'web', 'vine', 'bullet', 'blade'), HEAVY = SET('boulder', 'crystal', 'iceshard', 'fist', 'palm', 'shield', 'mirror', 'flask', 'skull', 'star', 'moon', 'bomb', 'bell', 'puppet', 'cradle', 'slime', 'ink');
export const tailOf = (shape, r, sc) => (CREATURES.has(shape) || shape === 'clone' || shape === 'bolt' ? null : STREAK.has(shape) ? [0.12 + 0.05 * sc, 0.13] : HEAVY.has(shape) ? [0.12 + 0.55 * r, 0.17] : [0.1 + 1.0 * r, 0.24]);
// what an animal kicks up as it comes: a shark's bow wave, sparks from a storm hound's feet, a burning floor under a fire serpent
export function wake(g, c, shape, p, v, col, sc) {
  const fx = g.fx, st = c.hero.style, low = p.y < 3, f = p.clone().setY(0.02); if (p.distanceTo(g.camPos()) < 3) return;
  if (SWIM.has(shape)) { if (low) fx.column(f, 0.4 + sc * 0.17, 0.24 + sc * 0.08, col[0], 0.36, 'cyl', 0, { flow: 'water' }); fx.burst(p, ['#dff6ff', col[0], col[2]], 3, 3, [0.24, 0.04], 0.3, 1.5); }
  else if (st === 'bolt') fx.bolt(p.clone().add(V(rnd(0.5), -0.1, rnd(0.5))), f.add(V(rnd(1.3), 0, rnd(1.3))), col[0], 0.13, 0.1, 0);
  else if (isFire(st)) { if (low) fx.column(f, 0.8 + sc * 0.3, 0.3, col[0], 0.42, 'cyl'); fx.embers(p, col, 3, 3); }
  else if (st === 'rock') { fx.dust(f, 2, 1.1); if (low) fx.column(f.add(V(rnd(0.8), 0, rnd(0.8))), 0.7 + Math.random() * 0.6, 0.3, col[0], 0.5, 'box', 0x8a7a66); }
  else if (st === 'ice') { if (low) fx.column(f.add(V(rnd(0.5), 0, rnd(0.5))), 0.6 + Math.random() * 0.6, 0.2, col[0], 0.6, 'cone', 0xcfefff); fx.embers(p, ['#ffffff', '#dff4ff', '#9fd8ff'], 2, 2); }
  else { fx.embers(p, col, 2, 2); if (low && !FLYERS.has(shape)) fx.dust(f, 1, 0.9); }
}
// a swarm comes with more than the few that strike: small copies that wheel round the line of flight and go on past
export function escort(g, c, t, shape, col, n, sc) {
  const from = c.center();
  for (let i = 0; i < n; i++) { const m = thing(g, shape, col, sc * (0.7 + Math.random() * 0.4), true), a0 = i * 2.4, w = 0.1 + i * 0.05, T = 0.85, q = V(), last = V(); m.position.copy(from); m.visible = false; const beat = Math.random() * 3;
    g.each(T + w, (time) => { const f = (time - w) / T; if (f < 0) return; m.visible = true; const to = t.center(), d = to.clone().sub(from), u = d.clone().normalize(), sd = V(u.z, 0, -u.x), k = Math.min(1.45, f * 1.7), r = 0.35 + 1.5 * Math.abs(1 - k), a = a0 + time * 7; last.copy(m.position); q.copy(from).addScaledVector(d, k).addScaledVector(sd, C(a) * r).add(V(0, S(a) * r * 0.7 + 0.3 + Math.max(0, k - 1) * 5, 0)); m.position.copy(q); if (q.distanceToSquared(last) > 1e-5) m.lookAt(q.clone().multiplyScalar(2).sub(last)); if (m.userData.tick) m.userData.tick(time + beat); }, () => g.scene.remove(m)); }
}

// ───────── a strike: how each thing comes down, and stands where it landed ─────────
const RAINS = { needle: 8, arrow: 7, dart: 7, feather: 9, leaf: 9, petal: 9, bone: 6 }, POINT = SET('sword', 'spear', 'clockhand', 'iceshard', 'crystal', 'sandspike', 'bullet'), FOOT = { bell: 0.475, tortoise: 0.36, boulder: 0.42, puppet: 0.5, note: 0.45, disc: 0.2, shuriken: 0.4, gear: 0.14, skull: 0.35, lantern: 0.5 };
export function drop(g, c, at, col, big, shape, fall, tip, few = 1) {
  const fx = g.fx, STAY = 0.62, cam = toCam(g, at), name = col.name || '';
  const down = (m, from, rest, o = {}) => {      // falls from one place to another, then stands there (o.stay poses it) and shrinks away
    const s0 = m.scale.x, w = o.wait || 0; m.position.copy(from); if (o.lead) tip.copy(from); if (o.pose) o.pose(m);
    g.each(fall + w, (time) => { const q = clamp((time - w) / fall); m.position.lerpVectors(from, rest, q * q); if (o.lead) tip.copy(m.position); if (o.fly) o.fly(m, time); }, () => { m.position.copy(rest); g.each(STAY, (t2) => { if (o.stay) o.stay(m, t2); const k = clamp((t2 - STAY + 0.15) / 0.15); if (k > 0) m.scale.setScalar(Math.max(0.001, s0 * (1 - k * k))); }, () => g.scene.remove(m)); });
    return m;
  };
  if (RAINS[shape]) {      // a rain of them, one large in the middle, all left standing in the floor
    const n = Math.max(3, Math.round((RAINS[shape] + (big ? 3 : 0)) / few)), R = big ? 2.7 : 1.9;
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? R * Math.sqrt(i / n) : 0, s = (big ? 2.3 : 1.9) * (i ? 0.75 + Math.random() * 0.35 : 1.6), m = thing(g, shape, col, s, i > 0), lean = V(rnd(0.24), -1, rnd(0.24)).normalize(), rest = at.clone().add(V(C(a) * r, s * 0.32, S(a) * r)); down(m, rest.clone().addScaledVector(lean, -14 - Math.random() * 4), rest, { lead: !i, wait: i * 0.012, pose: () => aim(m, lean, cam), stay: (o, t2) => { aim(m, lean.clone().add(V(S(t2 * 60) * 0.07 * Math.exp(-t2 * 9), 0, 0)), cam); } }); }
    return;
  }
  if (POINT.has(shape)) { const s = big ? 6 : 4.2, m = thing(g, shape, col, s), rest = at.clone().setY(at.y + s * 0.36), lean = V(rnd(0.12), -1, rnd(0.12)); down(m, rest.clone().add(V(0, 16, 0)), rest, { lead: true, pose: () => aim(m, lean, cam), stay: (o, t2) => aim(m, lean.clone().add(V(S(t2 * 50) * 0.04 * Math.exp(-t2 * 8), 0, 0)), cam) }); return; }
  if (shape === 'card') {      // a house of cards comes down round them, each leaning on the next
    for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.3, out = V(C(a), 0, S(a)), s = big ? 5 : 3.8, m = thing(g, 'card', col, s), rest = at.clone().addScaledVector(out, s * 0.33).setY(at.y + s * 0.3), up = out.clone().multiplyScalar(-0.5).add(UP); down(m, rest.clone().add(V(0, 14 + i, 0)), rest, { lead: !i, wait: i * 0.01, pose: () => stand(m, up, out), stay: (o, t2) => { const k = clamp((t2 - 0.3) / 0.2); stand(m, UP.clone().addScaledVector(out, -0.5 + 2.2 * k * k), out); } }); }
    return;
  }
  if (shape === 'mirror' || shape === 'door') {      // a hall of mirrors closes round them; a door opens at their back
    const ring = /hall|barrage/i.test(name), n = ring ? 5 : 1, s = shape === 'door' ? (ring ? 1.9 : 2.5) : ring ? 3.6 : 4.4, foot = shape === 'door' ? 0.8 : 0.56;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.6, out = ring ? V(C(a), 0, S(a)) : cam.clone().negate(), m = thing(g, shape, col, 0.01), pos = at.clone().addScaledVector(out, ring ? 3.1 : 1.3); m.position.copy(pos); stand(m, UP, out.clone().negate());
      g.each(fall + STAY, (time) => { const up = clamp((time - i * 0.02) / (fall * 0.9)), k = clamp((time - fall - STAY + 0.15) / 0.15), q = s * (1 - (1 - up) ** 3) * (1 - k * k); m.scale.set(Math.max(0.001, q), Math.max(0.001, q), Math.max(0.001, q)); m.position.copy(pos).setY(at.y + foot * q); if (!i) tip.copy(m.position); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); }
    return;
  }
  if (shape === 'chain') { const t0 = g.now; for (let i = 0; i < 5; i++) { const a = i * 1.257, q = at.clone().add(V(C(a) * 1.9, 0.1, S(a) * 1.9)), top = q.clone().add(V(C(a) * 2.6, 15, S(a) * 2.6)); links(g, fall + STAY, () => [top, top.clone().lerp(q, clamp((g.now - t0) / fall) ** 2)], 'chain', col, 1.5); } return; }      // five chains come down and hook the floor all round
  if (FLYERS.has(shape)) {      // a bird stoops: wings tucked, through them, and up and away
    const fwd = flat(at).sub(flat(c.pos)); if (fwd.lengthSq() < 0.1) fwd.set(0, 0, 1); fwd.normalize(); const s = big ? 3.2 : 2.5, m = thing(g, shape, col, s), from = at.clone().addScaledVector(fwd, -10).setY(at.y + 13), low = at.clone().setY(at.y + 1.2); m.position.copy(from); m.lookAt(low); m.userData.dive = 1;
    g.each(fall, (time, dt, f) => { m.position.lerpVectors(from, low, f * f); tip.copy(m.position); if (m.userData.tick) m.userData.tick(time); }, () => { g.each(STAY, (t2, dt, f) => { m.userData.dive = Math.max(0, 1 - f * 4); const d = fwd.clone().multiplyScalar(17).add(V(0, 2 + 26 * f, 0)); m.position.addScaledVector(d, dt); m.lookAt(m.position.clone().add(d)); if (m.userData.tick) m.userData.tick(t2 * 1.6); if (f > 0.75) m.scale.setScalar(Math.max(0.001, s * (1 - (f - 0.75) * 4))); }, () => g.scene.remove(m)); });
    return;
  }
  if (shape === 'kite') {      // the kite glides over and lets three bombs go
    const sd = V(-cam.z, 0, cam.x), k = thing(g, 'kite', col, 3.6), T = fall + STAY; k.position.copy(at).addScaledVector(sd, -9).setY(at.y + 6.5); g.each(T, (time, dt, f) => { k.position.copy(at).addScaledVector(sd, -9 + 18 * f).setY(at.y + 6.2 + S(time * 6) * 0.3); stand(k, UP.clone().addScaledVector(sd, 0.5), cam); if (k.userData.tick) k.userData.tick(time); }, () => g.scene.remove(k));
    for (let i = 0; i < 3; i++) { const m = thing(g, 'bomb', col, 1.5), q = at.clone().addScaledVector(sd, (i - 1) * 1.6).setY(at.y + 0.4), from = q.clone().addScaledVector(sd, -4).setY(at.y + 6); m.position.copy(from); g.each(fall, (time, dt, f) => { m.position.lerpVectors(from, q, f).setY(from.y + (q.y - from.y) * f * f); if (i === 1) tip.copy(m.position); m.rotation.x = time * 9; }, () => { g.scene.remove(m); fx.puffball(q, 1.5, col, 0.4, 1.4, 3, { kind: 'blob', fire: true }); }); }
    return;
  }
  if (shape === 'blade') { const s = big ? 4.4 : 3.4, m = thing(g, 'blade', col, s), sd = V(-cam.z, 0, cam.x), rest = at.clone().setY(at.y + s * 0.13); down(m, rest.clone().add(V(0, 13, 0)), rest, { lead: true, pose: () => aim(m, V(0, -1, 0), sd), stay: (o, t2) => aim(m, V(S(t2 * 46) * 0.05 * Math.exp(-t2 * 8), -1, 0), sd) }); return; }      // a crescent drops edge first and stands in the floor
  if (shape === 'palm' || shape === 'fist' || shape === 'sandhand') { const s = big ? 5 : 3.8, m = thing(g, shape, col, s), fwd = V(S(c.yaw), 0, C(c.yaw)), rest = at.clone().setY(at.y + s * (shape === 'fist' ? 0.4 : 0.16)); down(m, rest.clone().add(V(0, 14, 0)), rest, { lead: true, pose: () => (shape === 'fist' ? aim(m, V(0, -1, 0), fwd) : stand(m, fwd, V(0, -1, 0))) }); return; }      // a hand comes down flat, a fist knuckles first
  const cr = CREATURES.has(shape), s = cr ? (big ? 3.6 : 2.8) : shape === 'boulder' ? (big ? 4.6 : 3.4) : shape === 'gear' ? (big ? 6 : 4.4) : shape === 'disc' ? (big ? 5 : 3.8) : big ? 5.4 : 4, m = thing(g, shape, col, s), rest = at.clone().addScaledVector(cam, -s * (shape === 'bell' ? 0 : cr ? 0.52 : { boulder: 0.44, gear: 0.12 }[shape] ?? 0.22)).setY(at.y + s * (FOOT[shape] ?? 0.42)), base = new THREE.Quaternion();
  if (shape === 'gear') { aim(m, UP, cam); base.copy(m.quaternion); } else if (cr) { m.rotation.y = c.yaw + Math.PI; base.copy(m.quaternion); } else { stand(m, UP, shape === 'shuriken' ? cam.clone().add(V(0.4, 0, 0)) : cam); base.copy(m.quaternion); }
  down(m, rest.clone().add(V(0, cr ? 8 : 15, 0)), rest, { lead: true, fly: (o, time) => { o.quaternion.copy(base); if (o.userData.tick) o.userData.tick(time); }, stay: (o, t2) => { o.quaternion.copy(base); if (shape === 'gear') { o.rotateZ(t2 * 15); if (t2 < 0.42) fx.embers(at.clone().add(V(rnd(2), 0.4, rnd(2))), ['#ffffff', '#ffe2a0', '#ff9a30'], 2, 9); } else if (o.userData.tick && shape !== 'bell') o.userData.tick(fall + t2); else if (shape === 'bell') o.rotateZ(S(t2 * 22) * 0.12 * Math.exp(-t2 * 4)); } });      // a gear comes down flat, like a press, and goes on turning
}

// ───────── what comes up out of the floor. Returns true when it drew the thing itself ─────────
const SANDY = ['#c9985a', '#d9b070', '#8a6234'], c0 = (col) => (col.hero ? col.hero.style : '');
const SIT = {}, sit = (m) => (SIT[m.userData.shape] ??= (() => { const p = m.position.clone(), k = m.scale.x; m.position.set(0, 0, 0); m.scale.setScalar(1); m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m, true); m.position.copy(p); m.scale.setScalar(k); return -b.min.y; })());      // how far under its own middle a thing reaches, as it is turned now (measured once a kind)
export function raise(g, at, col, h, r, shape) {
  const fx = g.fx, LIFE = 0.95, up = (f) => 1 - (1 - clamp(f * 6)) ** 3, dn = (f) => (f > 0.78 ? (1 - f) / 0.22 : 1), cam = toCam(g, at), tall = h > 7;
  if (shape === 'vine') { for (let i = 0; i < (tall ? 5 : 3); i++) { const s = h * (i ? 0.36 + Math.random() * 0.16 : 0.62), a = i * 2.1 + rnd(0.4), lean = V(C(a) * (i ? 0.42 : 0.1), 1, S(a) * (i ? 0.42 : 0.1)).normalize(), m = thing(g, 'vine', col, s, i > 1), foot = at.clone().add(V(C(a) * r * (i ? 0.6 : 0), 0, S(a) * r * (i ? 0.6 : 0))); aim(m, lean, cam); m.position.copy(foot).setY(-9); g.each(LIFE, (time, dt, f) => { m.position.copy(foot).addScaledVector(lean, s * (-0.55 + 1.45 * up(f) * dn(f))); if (m.userData.tick) m.userData.tick(time * 1.3 + i); }, () => g.scene.remove(m)); } return true; }      // thorned vines, whipping
  if (shape === 'petal') { for (let i = 0; i < (tall ? 3 : 1); i++) { const s = h * (i ? 0.24 : 0.46), a = i * 2.6 + 0.8, m = thing(g, 'petal', col, 0.01), foot = at.clone().add(V(C(a) * r * (i ? 1.5 : 0), 0, S(a) * r * (i ? 1.5 : 0))); aim(m, UP.clone().addScaledVector(cam, 0.55), V(1, 0, 0)); const low = sit(m) - 0.06; m.position.copy(foot); g.each(LIFE, (time, dt, f) => { m.scale.setScalar(Math.max(0.01, s * up(f) * dn(f))); m.position.copy(foot).setY(low * m.scale.x); }, () => g.scene.remove(m)); } return true; }      // a corpse flower opens
  if (c0(col) === 'sand' && /maw/i.test(col.name || '')) { if (!tall) { fx.puffball(at.clone().setY(0.4), 0.9, SANDY, 0.5, 1.2, 2, { kind: 'puff' }); return true; } for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, out = V(C(a), 0, S(a)), m = thing(g, 'sandspike', col, 4.2, i > 2), foot = at.clone().addScaledVector(out, 2.9); m.position.copy(foot).setY(-9); g.each(LIFE, (time, dt, f) => { const shut = clamp((time - 0.16) / 0.16), lean = 0.55 - 1.15 * shut * shut; aim(m, UP.clone().addScaledVector(out, lean), out); m.position.copy(foot).setY(4.2 * (-0.5 + 0.86 * up(f) * dn(f))); }, () => g.scene.remove(m)); } return true; }      // teeth of sand all round that snap shut
  if (shape === 'fist' && col.dark) { fx.column(at, h, r, col[0], LIFE, 'cone', 0x17131f); return true; }      // Moro's night spikes
  if (shape === 'palm' || shape === 'bell' || shape === 'clock' || shape === 'mirror' || shape === 'lantern') { const s = h * (shape === 'palm' ? 0.56 : 0.5), m = thing(g, shape, col, s, !tall), foot = { bell: 0.475, clock: 0.5, mirror: 0.56 }[shape] ?? 0.42; stand(m, UP, cam); m.position.copy(at).setY(-9); g.each(LIFE, (time, dt, f) => { m.position.y = at.y + s * (-0.9 + (0.9 + foot) * up(f) * dn(f)); if (shape !== 'palm' && m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return true; }      // built upright: a hand reaching up, a bell mouth down
  if (shape === 'smoke') { const pale = Object.assign(['#e6ebf2', '#ffffff', '#93a0b0'], { pale: true }); for (let k = 0; k < 6; k++) g.after(k * 0.03, () => fx.puffball(at.clone().setY(at.y + 0.3 + k * h * 0.13), r * (0.5 + k * 0.15), pale, 0.42 + k * 0.05, 4.2, k > 3 ? 3 : 2, { kind: 'puff' })); fx.burst(at.clone().setY(0.5), ['#ffffff', '#ffffff', col[0]], 8, 8, [0.35, 0.05], 0.5, 9); return true; }      // a geyser: hard white jets that open into a cloud
  if (shape === 'star') { for (let i = 0; i < (tall ? 4 : 2); i++) { const a = i * 2.3 + rnd(0.5), s = (0.6 + Math.random() * 0.7) * (tall ? 1.5 : 1), top = h * (0.35 + Math.random() * 0.5), m = thing(g, 'boulder', col, s, true), q = at.clone().add(V(C(a) * r * 1.2, 0, S(a) * r * 1.2)), w = 1 + Math.random() * 3; m.position.copy(q); g.each(LIFE, (time, dt, f) => { const u = Math.min(1, f * 2.2), dn2 = f > 0.7 ? ((f - 0.7) / 0.3) ** 2 : 0; m.position.copy(q).setY(top * (1 - (1 - u) ** 2.4) * (1 - dn2)); m.rotation.set(time * w, time * 1.3, i); }, () => { g.scene.remove(m); fx.dust(q, 2, 1.2); }); } fx.column(at, h, r * 0.8, col[0], LIFE, 'cyl', 0, { flow: 'strand' }); if (tall) { const m = thing(g, 'star', col, 3); m.position.copy(at).setY(1); g.each(LIFE, (time, dt, f) => { m.position.y = at.y + 1 + (h - 1) * (1 - (1 - f) ** 2); m.lookAt(g.camPos()); m.scale.setScalar(Math.max(0.01, 3 * dn(f))); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); } return true; }      // things fall upward: slabs of the floor float off it
  if (shape === 'bone') { const side = V(-cam.z, 0, cam.x), s = Math.min(4.4, h * 0.5); for (let j = 0; j < (tall ? 2 : 1); j++) for (const e of [1, -1]) { const inn = side.clone().multiplyScalar(-e), foot = at.clone().addScaledVector(side, e * s * 0.6).addScaledVector(cam, -j * 1.1), m = thing(g, 'rib', col, s, true); m.position.copy(foot).setY(-20); g.each(LIFE, (time, dt, f) => { const k = up(f) * dn(f), wide = 0.55 * (1 - clamp((time - 0.08) / 0.18) ** 2); stand(m, UP.clone().addScaledVector(inn, -wide), inn.clone().addScaledVector(UP, wide)); m.position.copy(foot).setY(at.y - s * 1.05 * (1 - k)); }, () => g.scene.remove(m)); } return true; }      // ribs that come up in pairs and shut (they were pale spikes)
  if (shape === 'crystal' && c0(col) === 'crystal') { for (let i = 0; i < (tall ? 3 : 2); i++) { const s = h * (i ? 0.3 : 0.5), a = i * 2.3 + rnd(0.5), d = V(C(a) * (i ? 0.6 : 0.12), 1, S(a) * (i ? 0.6 : 0.12)).normalize(), foot = at.clone().add(V(C(a) * r * (i ? 0.7 : 0), 0, S(a) * r * (i ? 0.7 : 0))), m = thing(g, 'crystal', col, 0.01, i > 0); m.position.copy(foot).setY(-20); g.each(LIFE, (time, dt, f) => { const k = up(f) * dn(f); m.scale.setScalar(Math.max(0.01, s * k)); aim(m, d, cam); m.position.copy(foot).setY(at.y + 0.4 * s * k - 0.1); }, () => g.scene.remove(m)); } return true; }      // Opal's cut stones
  if (shape === 'tornado') return true;      // one whirlwind runs the whole line (skills.js, pillar)
  return false;
}

// ───────── a blast round the caster ─────────
export const SLAM = SET('fist', 'shield', 'slime', 'bell', 'wheel', 'gear', 'magnet');
// brought down from above with the hit (it used to rise over the hero's head, facing away)
export function slam(g, c, shape, col, hitAt = 0.2) {
  const s = { fist: 4.4, shield: 3.6, slime: 3.6, bell: 4, wheel: 3.6, gear: 5, magnet: 4 }[shape], foot = { fist: 0.42, shield: 0.5, slime: 0.36, bell: 0.475, wheel: 0.8, gear: 0.16, magnet: 0.4 }[shape], m = thing(g, shape, col, s), fx = g.fx, T = hitAt + 0.62; let landed = null, way = 0; m.position.copy(c.pos).setY(-20);
  g.each(T, (time) => {
    const fwd = V(S(c.yaw), 0, C(c.yaw)), sd = V(fwd.z, 0, -fwd.x), at = landed || c.pos.clone().addScaledVector(fwd, 2.5).addScaledVector(sd, way ||= sd.dot(toCam(g, c.pos)) > 0 ? -1.35 : 1.35), k = clamp(time / hitAt), t2 = Math.max(0, time - hitAt), cam = toCam(g, at), end = clamp((time - T + 0.16) / 0.16); m.position.copy(at).setY(at.y + s * foot + 8 * (1 - k * k));
    if (shape === 'fist') aim(m, V(0, -1, 0), fwd); else if (shape === 'gear') { aim(m, UP, cam); m.rotateZ(time * 16); } else if (shape === 'wheel') { stand(m, UP, fwd.clone().add(cam)); } else if (shape === 'magnet') aim(m, V(0, -1, 0), cam); else stand(m, UP, shape === 'shield' ? fwd : cam);
    const sq = shape === 'slime' && t2 > 0 ? 1 - 0.35 * Math.exp(-t2 * 7) * C(t2 * 24) : 1, q = Math.max(0.001, s * (1 - end * end)); m.scale.set(q / Math.sqrt(sq), q * sq, q / Math.sqrt(sq)); if (m.userData.tick && shape !== 'gear') m.userData.tick(time);
    if (k >= 1 && !landed) { landed = at.clone(); fx.crack(at.clone().setY(0), 4.5, 12); fx.dust(at.clone().setY(0.2), 12, 2.4); fx.shards(at.clone().setY(0.3), 10, 1.1, 0x8a8478, col, true); }
  }, () => g.scene.remove(m));
}
// what runs outward over the floor: a wall of fire or water, a ring of lightning, a bank of steam, waves of sound
export function ringOut(g, c, at, col, R, k, shape) {
  const fx = g.fx, st = c.hero.style, q = at.clone().setY(at.y + 0.02);
  if (shape === 'flame' || isFire(st)) fx.wall(q, 1.4, R * 0.85, 2.9, col, 'flame', 0.6);
  else if (shape === 'wave' && (isWet(st) || /flood|tide/i.test(col.name || ''))) fx.wall(q, 1.2, R * 0.9, 3.4, col, 'water', 0.7);
  else if (st === 'bolt' || shape === 'bolt') for (let i = 0; i < 12; i++) g.after((i % 4) * 0.045, () => { const a = i / 12 * TAU + k, r = 3 + (i % 3) * 2.6, p = q.clone().add(V(C(a) * r, 0, S(a) * r)); if (p.distanceTo(g.camPos()) < 5) return; fx.bolt(p.clone().add(V(rnd(1.5), 11, rnd(1.5))), p, col[0], 0.34, 0.26, 1); fx.ring(p, 0.2, 1.8, 0.3, col[0]); });
  else if (shape === 'boulder') { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fx.dust(q.clone().add(V(C(a) * 3, 0, S(a) * 3)), 2, 2.2); } fx.wall(q, 1, R * 0.6, 1.1, col, 'strand', 0.4); }      // a stamp: dust and stones, no clouds
  else if (CLOUD.has(st) || shape === 'smoke') for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + rnd(0.15), d = V(C(a), 0, S(a)); if (d.dot(toCam(g, q)) > 0.3) continue; const m = cloud(fx.dye(col)), w = 0.62 + Math.random() * 0.4, far = room(g, q, d, 1 + R * 0.72, 3.6); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); g.scene.add(m); play(g, m, 0.85, (time, dt, f) => { m.position.copy(q).addScaledVector(d, Math.min(far, 1 + (R * 0.72) * ease(f))).setY(q.y + 0.5 + f * 1.2 + (i % 3) * 0.35); m.scale.setScalar(w * (0.6 + 1.5 * ease(f))); m.material.userData.age(f); }, 0.14); }
  else if (st === 'sound' || st === 'chi' || shape === 'note') for (let i = 0; i < 4; i++) { const go = () => fx.ring(at.clone().setY(at.y + 0.35 + i * 0.6), 0.6, R * (0.66 - i * 0.12), 0.5, col[0], UP, 0.12); if (i) g.after(i * 0.055, go); else go(); }
  else if (st === 'gravity' || st === 'void' || st === 'singularity') {      // everything is pressed flat: a dark dish in the floor, lines of force straight down, hoops closing in (it was a dome that filled the picture)
    const m = mesh(GEO.quad(), mat('pool', Object.assign([...fx.dye(col)], { dark: true }), { b: 1.6 }), 2); m.rotation.x = -Math.PI / 2; m.position.copy(q).setY(q.y + 0.05); g.scene.add(m); g.each(0.75, (time, dt, f) => { m.scale.setScalar(0.5 + 8.5 * ease(Math.min(1, f * 2.2))); m.material.userData.age(Math.max(0, (f - 0.6) / 0.4)); }, () => g.scene.remove(m));
    for (let i = 0; i < 12; i++) g.after((i % 4) * 0.05, () => { const a = i / 12 * TAU, r = 2.6 + (i % 3) * 2, p = q.clone().add(V(C(a) * r, 0, S(a) * r)); if (p.distanceTo(g.camPos()) < 5) return; fx.slash(p.clone().setY(3.2), a, 3, 1.57, col[0], 0.22, 1.1); fx.ring(p.setY(q.y + 0.12), 1.2, 0.1, 0.3, col[0]); }); for (let i = 0; i < 3; i++) g.after(i * 0.09, () => fx.ring(q.clone().setY(q.y + 0.25), 9 - i, 0.5, 0.35, col[0], UP, 0.1));
  }
  else fx.wall(q, 1, R * 0.75, st === 'wind' ? 2.6 : 1.5, col, st === 'wind' ? 'twist' : 'strand', 0.5);
}

// ───────── a field: what fills it ─────────
const LOOSE = SET('petal', 'leaf', 'feather', 'card', 'paper', 'note', 'coin'), GROWS = { petal: 1.5, crystal: 1.7, iceshard: 1.6 };
// returns a list of { m, put(time, at) }, or null when the plain staging does
export function fill(g, c, shape, col, R, follow) {
  if (shape === 'clock' && !follow) { const s = R * 1.75, m = thing(g, 'clock', col, 1); m.scale.set(s, s, 1.6); m.rotation.x = -Math.PI / 2; m.traverse((o) => { if (!o.material) return; if (o.material.userData.glass) o.visible = false; else if (o.material.color && o.material.vertexColors) o.material.color.setRGB(0.6, 0.54, 0.44); }); return [{ m, put: (time, at) => { const k = 1 - (1 - clamp(time * 4)) ** 3; m.scale.set(s * k + 0.01, s * k + 0.01, 1.6); m.position.copy(at).setY(0.16); if (m.userData.tick) m.userData.tick(0.6 + time * 0.3); } }]; }      // a clock face lies on the floor and everything on it slows
  if (c.hero.style === 'bolt' && (shape === 'bolt' || shape === 'orb') && !follow) { const m = mesh(GEO.ball(), mat('strand', g.fx.dye(col), { b: 1.4 }), 3), k = mesh(GEO.ball(), mat('blob', g.fx.dye(col), { b: 1.5, side: THREE.FrontSide }), 3); m.add(k); k.scale.setScalar(0.62); g.scene.add(m); let next = 0; return [{ m, put: (time, at) => { const w = 1.7 * (1 - (1 - clamp(time * 5)) ** 3) * (1 + 0.07 * S(time * 31)); m.scale.setScalar(Math.max(0.01, w)); m.position.copy(at).setY(2.1 + S(time * 2.4) * 0.3); m.rotation.y = time * 3; if (time > next) { next = time + 0.09; for (let i = 0; i < 2; i++) { const a = Math.random() * TAU, r = R * (0.4 + Math.random() * 0.6), q = at.clone().add(V(C(a) * r, 0.05, S(a) * r)); g.fx.bolt(m.position.clone(), q, col[0], 0.14, 0.13, 1); } } } }]; }      // a ball of lightning that keeps striking the ground round it
  if (shape === 'palm' && follow) { const n = 9; return Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = 2.2 + (i % 3) * 2.1, s = 1.7 + (i % 3) * 0.45, m = thing(g, 'palm', col, s, i > 2), per = 1.7, ph = i * 0.37; return { m, put: (time, at) => { const f = ((time + ph) % per) / per, up = f < 0.15 ? f / 0.15 : f > 0.8 ? (1 - f) / 0.2 : 1; stand(m, UP.clone().add(V(-C(a) * 0.35, 0, -S(a) * 0.35)), V(-C(a), 0, -S(a))); const q = room(g, at, V(C(a), 0, S(a)), r, 4.4); m.position.copy(at).add(V(C(a) * q, s * (-0.62 + 1.04 * Math.max(0, up)) + 0.06 * S(time * 9 + i), S(a) * q)); } }; }); }      // hands of shadow reach up out of the floor
  if (shape === 'ink' && !follow) { const m = new THREE.Mesh(STRIP(), new THREE.MeshBasicMaterial({ map: script(), side: THREE.DoubleSide, color: 0xe8e2d4 })), q = mesh(GEO.quad(), mat('pool', Object.assign(['#5a3a7a', '#2c2140', '#0a0710'], { dark: true }), { b: 0.4 }), 2); q.rotation.x = -Math.PI / 2; const G = new THREE.Group(); G.add(m, q); g.scene.add(G); return [{ m: G, put: (time, at) => { const k = 1 - (1 - clamp(time * 4)) ** 3; m.scale.set(R * 0.92 * k + 0.01, 2.2, R * 0.92 * k + 0.01); m.position.y = 0.45 + 0.1 * S(time * 3); m.rotation.y = time * 0.9; q.scale.setScalar(R * 1.0 * k + 0.01); q.position.y = 0.05; G.position.copy(at); } }]; }      // the seal: a pool of ink with the binding written round it
  if (shape === 'wave' && (!follow || isWet(c.hero.style))) {      // a pool, not a wave standing in the middle: water with small waves going round, mud with bubbles that swell and burst, honey with comb in it
    const name = col.name || '', honey = /honey/i.test(name), thick = honey || /mud|slick|tar|sap/i.test(name), mud = thick && !honey, tone = mud ? ['#8a6234', '#c9a070', '#5a3a1c'] : col, m = mesh(GEO.quad(), mat('pool', g.fx.dye(tone), { b: thick ? 0.3 : 1 }), 2), n = honey ? 6 : thick ? 8 : 4, out = [{ m, put: (time, at) => { m.scale.setScalar(R * (1 - (1 - clamp(time * 3.2)) ** 3) + 0.01); m.position.copy(at).setY(0.055); } }]; m.rotation.x = -Math.PI / 2; g.scene.add(m);
    for (let i = 0; i < n; i++) { const k = mud ? cloud(g.fx.dye(tone)) : thing(g, honey ? 'comb' : 'wave', col, 0.01, i > 1), a0 = i * 2.4, r = R * (thick ? 0.72 * Math.sqrt((i + 0.6) / n) : 0.5 + 0.14 * (i % 2)), s = honey ? 1.9 + (i % 3) * 0.5 : thick ? 0.5 + (i % 3) * 0.2 : 1.5; if (mud) g.scene.add(k);
      out.push({ m: k, put: (time, at) => { const g0 = clamp((time - i * 0.05) * 4); if (honey) { k.scale.setScalar(Math.max(0.01, s * g0)); k.position.copy(at).add(V(C(a0) * r, s * (-0.55 + 0.75 * g0) + 0.05 * S(time * 1.5 + i), S(a0) * r)); k.rotation.set(-0.25, a0 * 1.7, 0.5 * S(i * 3)); } else if (thick) { const f = (time * 0.7 + i * 0.37) % 1, up = S(Math.min(1, f * 1.25) * Math.PI * 0.5); k.visible = f < 0.8; k.scale.set(Math.max(0.01, s * g0 * up), Math.max(0.01, s * g0 * up * 0.75), Math.max(0.01, s * g0 * up)); k.position.copy(at).add(V(C(a0) * r, 0.05, S(a0) * r)); } else { const a = a0 + time * 1.5; k.scale.setScalar(Math.max(0.01, s * g0)); k.position.copy(at).add(V(C(a) * r, 0.45 * s, S(a) * r)); k.rotation.y = -a; if (k.userData.tick) k.userData.tick(time); } } }); }
    return out;
  }
  if (shape === 'web' && !follow) { const s = R * 1.8, m = thing(g, 'web', col, 1); m.rotation.x = -Math.PI / 2; return [{ m, put: (time, at) => { m.scale.setScalar(s * (1 - (1 - clamp(time * 4)) ** 3) + 0.01); m.position.copy(at).setY(0.12); } }]; }      // the web is spread on the ground
  if (shape === 'smoke') { let next = 0; return [{ m: null, put: (time, at) => { while (next <= time) { next += 0.045; const a = Math.random() * TAU, r = R * 0.62 * Math.sqrt(Math.random()), p = at.clone().add(V(C(a) * r, 0.25 + Math.random() * 0.45, S(a) * r)); if (p.distanceTo(g.camPos()) > 5) g.fx.puffball(p, 0.7 + Math.random() * 0.55, col, 1.2, 0.35, 1, { kind: 'puff' }); } } }]; }      // a bank of mist, not one ball
  if (GROWS[shape] && !(follow && LOOSE.has(shape)) && c.hero.style !== 'petal') { const n = 10; return Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = R * 0.82 * Math.sqrt((i + 0.4) / n), s = GROWS[shape] * (0.7 + Math.random() * 0.6) * (i ? 1 : 1.7), m = thing(g, shape, col, 0.01, i > 2), lean = V(rnd(0.3), 1, rnd(0.3)).normalize(), w = i * 0.035, face = V(1, 0, rnd(1)); aim(m, UP, face); const low = shape === 'petal' ? sit(m) - 0.04 : 0.4; return { m, put: (time, at) => { const k = 1 - (1 - clamp((time - w) * 5)) ** 3; m.scale.setScalar(Math.max(0.01, s * k * (1 + 0.05 * S(time * 5 + i)))); aim(m, lean, face); const q = room(g, at, V(C(a), 0, S(a)), r, 3); m.position.copy(at).add(V(C(a) * q, s * k * low, S(a) * q)); } }; }); }      // a bed of flowers, a field of crystals
  if (LOOSE.has(shape)) { const n = 14; return Array.from({ length: n }, (_, i) => { const m = thing(g, shape, col, shape === 'card' ? 1.5 : 1.15, i > 1), r = 1.6 + (i % 5) * 0.95, y = 0.4 + (i % 4) * 0.62, sp = 3.4 - r * 0.25, ph = i * 2.4; return { m, put: (time, at) => { const a = ph + time * sp, q = room(g, at, V(C(a), 0, S(a)), r, 3); m.position.copy(at).add(V(C(a) * q, y + S(time * 3 + i) * 0.3, S(a) * q)); m.rotation.set(0.3 * S(time * 4 + i), -a + (shape === 'card' ? Math.PI / 2 : 0), 0.4 * C(time * 3 + i)); if (m.userData.tick) m.userData.tick(time + i); } }; }); }      // a storm of them wheeling round
  return null;
}

// ───────── a hold: what has hold of them. Returns whether the cage of light is drawn as well ─────────
let SCRIPT = null, STRIPGEO = null;
const STRIP = () => (STRIPGEO ||= new THREE.CylinderGeometry(1, 1, 0.3, 40, 1, true));
function script() {      // a strip of paper with a binding written on it: strokes of a brush, not real letters
  if (SCRIPT) return SCRIPT; const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = '#f3e8cc'; x.fillRect(0, 0, 1024, 96); x.fillStyle = '#15101c'; x.fillRect(0, 0, 1024, 9); x.fillRect(0, 87, 1024, 9); x.strokeStyle = '#15101c'; x.lineCap = 'round'; let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 17; i++) { const X = 30 + i * 60; for (let k = 0; k < 5; k++) { x.lineWidth = 3 + R() * 5; x.beginPath(); const a = X + R() * 34 - 17, b = 20 + R() * 54; x.moveTo(a, b); x.quadraticCurveTo(a + R() * 24 - 12, b + R() * 24 - 12, X + R() * 34 - 17, 20 + R() * 54); x.stroke(); } if (i % 4 === 3) { x.fillStyle = '#c0203a'; x.beginPath(); x.arc(X, 48, 15, 0, 7); x.fill(); } }
  SCRIPT = new THREE.CanvasTexture(cv); SCRIPT.colorSpace = THREE.SRGBColorSpace; SCRIPT.wrapS = THREE.RepeatWrapping; SCRIPT.anisotropy = 4; return SCRIPT;
}
export function bind(g, c, t, shape, col, life, o) {
  const fx = g.fx, spun = [], run = (T, fn, done) => g.each(T, (time, dt, f) => { if (o.off) { done(); return false; } return fn(time, dt, f); }, done);
  if (shape === 'bubble') { const m = thing(g, 'bubble', col, 0.01); run(life, (time) => { const k = 1 - (1 - clamp(time * 5)) ** 3, w = 1 + 0.05 * S(time * 9); m.scale.set(3.1 * k * w + 0.01, 3.1 * k / w + 0.01, 3.1 * k * w + 0.01); m.position.copy(t.center()).add(V(0, 0.15 + S(time * 3) * 0.08, 0)); if (m.userData.tick) m.userData.tick(time); if (Math.random() < 0.35) fx.embers(t.center(), ['#ffffff', '#dff6ff', col[0]], 1, 1.2); }, () => { g.scene.remove(m); fx.burst(t.center(), ['#ffffff', col[0], col[2]], 16, 6, [0.35, 0.04], 0.35, 1); }); return false; }      // round them, with nothing else in the way
  if (shape === 'ribbon') {      // paper strips written with a binding wind round them and draw tight
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(STRIP(), new THREE.MeshBasicMaterial({ map: script(), side: THREE.DoubleSide, color: 0xe8e2d4 })); m.position.copy(t.center()); g.scene.add(m); spun.push(m); }
    run(life, (time, dt, f) => { const k = 1 - (1 - clamp(time * 3.4)) ** 3; spun.forEach((m, i) => { const r = 3.2 - 2.35 * k + 0.05 * S(time * 8 + i), s = f > 0.88 ? (1 - f) / 0.12 : 1; m.scale.set(r * s, 1, r * s); m.position.copy(t.pos).add(V(0, 0.45 + i * 0.42, 0)); m.rotation.set(0.24 * S(i * 2.1), (i % 2 ? -1 : 1) * (time * (5 - 3.4 * k)) + i, 0.22 * C(i * 1.7)); }); }, () => { spun.forEach((m) => { g.scene.remove(m); }); });
    return false;
  }
  if (shape === 'flame') {      // a black fire that stands on them and does not go out: tall at their back, low in front, so that they can be seen burning
    const L = [[0, -0.95, 3.0], [-1.0, -0.25, 1.9], [1.0, -0.3, 1.7], [-0.55, 0.75, 0.85], [0.5, 0.8, 0.75]].map(([x, z, s], i) => ({ x, z, s, m: thing(g, 'flame', col, 0.01, i > 1) })); let next = 0;
    run(life, (time, dt, f) => { const cm = toCam(g, t.pos), sd = V(-cm.z, 0, cm.x), k = (1 - (1 - clamp(time * 4)) ** 3) * (f > 0.85 ? (1 - f) / 0.15 : 1); L.forEach((q, i) => { q.m.scale.setScalar(Math.max(0.01, q.s * k * (1 + 0.08 * S(time * 17 + i * 2)))); q.m.position.copy(t.pos).addScaledVector(sd, q.x).addScaledVector(cm, q.z).setY(t.pos.y + q.s * k * 0.36); aim(q.m, V(0, -1, 0), cm); if (q.m.userData.tick) q.m.userData.tick(time + i * 0.3); }); if (time > next) { next = time + 0.07; fx.embers(t.pos.clone().add(V(rnd(0.7), 0.3, rnd(0.7))), [col[0], '#b070ff', col[2]], 2, 5); } }, () => L.forEach((q) => g.scene.remove(q.m)));
    return false;
  }
  if (shape === 'dart') { const m = thing(g, 'dart', col, 2.6), cam = toCam(g, t.pos), q = t.pos.clone().addScaledVector(cam, 0.7).setY(0.72); fx.decal(t.pos.clone().setY(0.03), 2.6, 0x08060c, life, 0.95); aim(m, V(0.12, -1, 0.1), cam); m.position.copy(q).setY(9); run(life, (time, dt, f) => { m.position.copy(q).setY(q.y + 8 * (1 - clamp(time / 0.3) ** 2)); if (f > 0.9) m.scale.setScalar(Math.max(0.01, 26 * (1 - f))); }, () => g.scene.remove(m)); return true; }      // the knife goes into their shadow, not into them
  if (shape === 'crystal') { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, out = V(C(a), 0, S(a)), m = thing(g, 'crystal', col, 0.01, i > 2), s = (2.3 + (i % 3) * 0.45) * (out.dot(toCam(g, t.pos)) > 0.1 ? 0.5 : 1.1); aim(m, UP.clone().addScaledVector(out, -0.2), out); run(life, (time, dt, f) => { const k = (1 - (1 - clamp((time - i * 0.02) * 5)) ** 3) * (f > 0.9 ? (1 - f) * 10 : 1); m.scale.setScalar(Math.max(0.01, s * k)); m.position.copy(t.pos).addScaledVector(out, 1.12).setY(t.pos.y + s * (-0.2 + 0.55 * k)); }, () => g.scene.remove(m)); } return false; }      // a cell of crystal grows up round them, low on the near side so they are seen in it
  if (shape === 'blade' || shape === 'needle') {      // Hemorrhage: spikes of their own blood come out all round
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.55 * S(i * 1.9), d = V(C(a), y, S(a)).normalize(), m = thing(g, 'needle', col, 0.01, i > 1), s = 1.7 + (i % 3) * 0.5; aim(m, d, UP); run(life, (time, dt, f) => { const k = clamp((time - 0.34 - (i % 3) * 0.1) * 9); m.visible = k > 0; m.scale.setScalar(Math.max(0.01, s * k * (f > 0.9 ? (1 - f) * 10 : 1))); m.position.copy(t.center()).addScaledVector(d, 0.25 + 0.42 * s * k); }, () => g.scene.remove(m)); }
    return false;
  }
  return null;
}

// ───────── a power-up: the hero's own element comes up round them and their own sign stands behind them for a moment (130 of these used the same column) ─────────
const HARD = { ice: [0xcfefff, 'cone'], crystal: [0xbfe8ff, 'cone'], glass: [0xdff4ff, 'cone'], salt: [0xf0f0f0, 'box'], rock: [0x8a7a66, 'box'], impact: [0x8a7a66, 'box'], metal: [0x8a909c, 'box'], shield: [0x8a909c, 'box'], bone: [0xe8e0d0, 'cone'], magma: [0x4a2a20, 'cone'], mech: [0x8a909c, 'box'], gravity: [0x4a4458, 'box'], sand: [0xd9b877, 'cone'] };
const NOSIGN = SET('bolt', 'flame', 'smoke', 'tornado', 'clone', 'beam'), TALL = SET('sword', 'spear', 'arrow', 'needle', 'bone', 'bullet', 'dart', 'blade');
export function powerUp(g, c, s, sign, col, secs, big) {
  const fx = g.fx, st = c.hero.style, at = c.pos.clone(), q = at.clone().setY(at.y + 0.02), T = big ? 1.3 : 1.0, back = () => c.pos.clone().sub(g.camPos()).setY(0).normalize(), bk = back(), sd = V(-bk.z, 0, bk.x), arcAt = (k, n, r) => q.clone().addScaledVector(bk, r * C((k / (n - 1) - 0.5) * 2.4)).addScaledVector(sd, r * S((k / (n - 1) - 0.5) * 2.4));
  for (let i = 0; i < (big ? 4 : 3); i++) g.after(i * 0.09, () => fx.ring(c.pos.clone().setY(c.pos.y + 0.25 + i * 0.55), 0.4, (big ? 3 : 2.3) - i * 0.35, 0.36, col[0], UP, 0.12));
  if (isFire(st)) fx.column(at, big ? 5 : 4, 1.0, col[0], T, 'cyl', 0, { open: true });
  else if (st === 'bolt' || st === 'light' || st === 'prism') for (let i = 0; i < (big ? 7 : 4); i++) g.after(i * 0.08, () => { const p = arcAt(i % 4, 4, 1.7 + (i % 2) * 0.8); fx.bolt(p.clone().add(V(rnd(2), 14, rnd(2))), p, col[0], 0.28, big ? 0.32 : 0.22, 2); fx.ring(p, 0.2, 1.4, 0.25, col[0]); });
  else if (HARD[st]) for (let k = 0; k < 5; k++) { const [solid, form] = HARD[st]; fx.column(arcAt(k, 5, 1.75), (big ? 2.7 : 1.9) * (1 - Math.abs(k - 2) * 0.17), 0.42, col[0], T, form, solid); }
  else if (sign === 'clone') fx.dust(at, 8, 1.5);      // two copies step out of them: nothing in front of that
  else if (st === 'steam' || CLOUD.has(st)) for (let k = 0; k < 6; k++) g.after(k * 0.05, () => fx.puffball(arcAt(k, 6, 1.3).setY(at.y + 0.5 + (k % 3) * 0.6), 0.75, col, 0.6, 2, 1, { kind: 'puff' }));
  else if (isWet(st)) fx.wall(q, 1.1, 2.2, big ? 1.3 : 0.95, col, 'water', T * 0.8);
  else if (st === 'shadow' || st === 'void' || st === 'singularity') { const m = mesh(GEO.quad(), mat('pool', Object.assign([...fx.dye(col)], { dark: true }), { b: 1.4 }), 2); m.rotation.x = -Math.PI / 2; g.scene.add(m); g.each(T + 0.3, (time, dt, f) => { m.position.copy(c.pos).setY(c.pos.y + 0.05); m.scale.setScalar(0.3 + 2.8 * ease(Math.min(1, f * 3))); m.material.userData.age(Math.max(0, (f - 0.7) / 0.3)); }, () => g.scene.remove(m)); }
  else fx.wall(q, 0.9, 1.8, big ? 3 : 2.4, col, st === 'wind' || st === 'feather' || st === 'petal' || st === 'kite' || st === 'paper' ? 'twist' : 'strand', T * 0.85, true);
  if (sign === 'clone') { for (const k of [-1, 1]) { const m = thing(g, 'clone', col), o = V(C(c.yaw), 0, -S(c.yaw)); g.each(T, (time, dt, f) => { m.position.copy(c.pos).addScaledVector(o, k * 1.7 * ease(Math.min(1, f * 4))); m.rotation.y = c.yaw; }, () => { g.scene.remove(m); fx.puffball(m.position.clone().setY(1), 0.7, col, 0.35, 1, 3, { kind: 'puff' }); }); } }
  else if (sign && !NOSIGN.has(sign)) {
    const cr = CREATURES.has(sign), fly = FLYERS.has(sign) || SWIM.has(sign), w = (big ? 3.3 : 2.6) * (cr ? 1 : 0.9), m = thing(g, sign, col, 0.01), fwd = V(S(c.yaw), 0, C(c.yaw)); m.userData.bite = 0;
    g.each(T + 0.25, (time, dt, f) => { const k = clamp(time * 6), over = 1 + 0.22 * S(k * Math.PI) , e = clamp((1 - f) * 5), b = back(); m.scale.setScalar(Math.max(0.01, w * (1 - (1 - k) ** 3) * over * e)); m.position.copy(c.pos).addScaledVector(b, cr ? 1.9 : 1.7).addScaledVector(fwd, 1.1).setY(c.pos.y + (fly ? 2.1 : TALL.has(sign) ? w * 0.55 : cr ? w * 0.42 : w * 0.5 + 0.3) + 0.06 * S(time * 5));
      if (cr) { m.lookAt(m.position.clone().add(fwd).addScaledVector(b, -0.7).add(V(0, fly ? 0 : 0.18, 0))); m.userData.bite = time > 0.2 && time < 0.75 ? 0.5 + 0.5 * S(time * 22) : 0; } else if (TALL.has(sign)) aim(m, UP, b.clone().negate()); else m.lookAt(g.camPos().setY(m.position.y)); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m));
  }
  if (!secs) return;
  const A = blaze(fx.dye(col), 11, { b: 0.6, order: 1 }), end = () => { g.scene.remove(A); }; A.visible = false; g.scene.add(A);      // while it lasts a fire of their colour burns all round them, drawn behind them and open in the middle
  g.each(secs, (time, dt, f) => { if (!c.buff) { end(); return false; } A.visible = c.fig.root.visible && c.state !== 'down'; const p = 1 + 0.06 * S(time * 13); A.position.copy(c.pos).addScaledVector(toCam(g, c.pos), -0.32); A.scale.set((big ? 1.2 : 1.0) * p, (big ? 3.1 : 2.6) * Math.min(1, time * 4) / p, 1); A.material.userData.age(f > 0.94 ? (f - 0.94) * 14 : 0); }, end);
}

// ───────── gone from one place and there in another, each in their own way ─────────
export function vanish(g, c, col, at, back) {      // back: this is where they come out
  const fx = g.fx, st = c.hero.style, floor = at.clone().setY(0.03), n = back ? 3 : 5;
  if (st === 'bolt') { for (let i = 0; i < (back ? 3 : 5); i++) fx.bolt(at.clone().add(V(rnd(0.4), 4 + Math.random() * 6, rnd(0.4))), floor.clone().add(V(rnd(1), 0, rnd(1))), col[0], 0.22, 0.2, 2); fx.ring(floor.setY(0.15), 0.3, 3, 0.3, col[0]); }
  else if (st === 'glass' || c.hero.id === 'rue') { fx.shards(at, back ? 12 : 20, 1.0, 0xdaf4ff, col); fx.star(at, 2.6, ['#ffffff', '#ffffff', col[0]], 0.16, 9); }
  else if (st === 'wind' || st === 'feather' || st === 'petal') { fx.column(at.clone().setY(0), 3, 0.7, col[0], 0.45, 'cyl', 0, { flow: 'wind' }); for (let i = 0; i < 2; i++) fx.slash(at, i * 3 + rnd(1), 1.5, rnd(0.7), col[0], 0.24, 2.8); }
  else if (isWet(st) && st !== 'steam') { fx.column(floor, 3, 0.8, col[0], 0.5, 'cyl', 0, { flow: 'water' }); fx.burst(at, ['#dff6ff', col[0], col[2]], 18, 6, [0.4, 0.05], 0.5, 3); }
  else if (st === 'void' || st === 'singularity' || st === 'gravity') { const m = thing(g, 'blackhole', col, 0.01), k0 = back ? 0.7 : 1.1; m.position.copy(at); g.each(0.42, (time, dt, f) => { m.scale.setScalar(Math.max(0.01, k0 * S(f * Math.PI))); m.position.copy(at); if (m.userData.tick) m.userData.tick(time * 2); }, () => g.scene.remove(m)); fx.ring(at, 2.4, 0.2, 0.3, col[0], g.camDir(at), 0.1); }
  else fx.puffball(at, back ? 0.8 : 1.15, col, back ? 0.34 : 0.55, 0.9, n, { kind: 'puff' });
}

// ───────── out of the mouth or the hand: a breath of fire, steam, frost or salt ─────────
export function breath(g, c, a, dir, col, dur, kind) {
  const fx = g.fx, D = c.dist(c.foe) + 8, L = Math.max(17, Math.min(46, D)), W0 = 2.7 * Math.sqrt(L / 17), q = new THREE.Quaternion().setFromUnitVectors(UP, dir), G = new THREE.Group(), steam = kind === 'steam', cloudy = steam || kind === 'salt', c0 = c.pos.clone(), hand = () => a.clone().add(c.pos).sub(c0); G.position.copy(a).addScaledVector(dir, -0.2); G.quaternion.copy(q); g.scene.add(G);      // hand: the breath pushes whoever lets it go backwards, and it comes from where their hands are now
  const HAZE = Object.assign(['#bfe4f8', '#ffffff', '#6fb0dc'], { dark: false }), skins = (steam ? [[0.4, 0], [0.24, 2]] : []).map(([w, turn]) => { const m = mesh(GEO.breath(), mat('twist', fx.dye(col), { a: 1.1, op: 0.97, b: 1.1 }), 3 + (turn ? 1 : 0)); m.userData.w = w; m.rotation.y = turn; G.add(m); return m; });
  g.each(dur, (time, dt, f) => { const k = 1 - (1 - clamp(time * 6)) ** 3, e = f > 0.75 ? (f - 0.75) / 0.25 : 0; G.position.copy(hand()).addScaledVector(dir, -0.2); skins.forEach((m, i) => { m.scale.set(W0 * m.userData.w * (0.6 + 0.4 * k), L * k, W0 * m.userData.w * (0.6 + 0.4 * k)); m.rotation.y += dt * (i ? -7 : 5); m.material.userData.age(e); }); }, () => g.scene.remove(G));
  // fire is one drawn stream from the hand to past whoever is burnt, a second one behind it out of step, gouts racing along it, and it takes hold of them. (It was one closed cone, then loose flames that looked like petals)
  if (kind === 'flame') {
    [[1, 1, 3, 6], [1.2, 0.84, 2, 5]].forEach(([w, l, order, n]) => { const m = gout(fx.dye(col), n, { order }); m.userData.fx = 1; m.position.copy(a); m.quaternion.copy(q); m.scale.setScalar(0.05); g.scene.add(m); g.each(dur + 0.2, (time) => { const k = 1 - (1 - clamp(time * 4.5)) ** 2; m.position.copy(hand()); m.scale.set(W0 * 0.8 * w * (0.45 + 0.55 * k), Math.max(0.05, L * l * k), 1); m.material.userData.age(clamp((time - dur + 0.12) / 0.3)); }, () => g.scene.remove(m)); });
    for (let i = 0; i < 5; i++) g.after(0.05 + i / 5 * dur * 0.8, () => { const t0 = g.now, d = dir.clone().add(V(rnd(0.05), rnd(0.035) + 0.01, rnd(0.05))).normalize(); fx.comet(() => { const e = (g.now - t0) / 0.42; return e > 1 ? null : a.clone().addScaledVector(d, 0.8 + (L - 2) * e); }, 0.8 + 0.25 * (i % 3), fx.dye(col), 0.17, 0.75); });
    g.after(0.2, () => { const p = c.foe.pos, r = p.clone().sub(a).setY(0), h = V(dir.x, 0, dir.z).normalize(), s = r.dot(h); if (s > 0 && s < L && r.addScaledVector(h, -s).length() < 1.8 && p.y < 1.5) fx.column(p.clone().setY(0), 2.7, 1.05, col[0], Math.max(0.5, dur), 'cyl', 0, { flow: 'flame', open: true }); });
  }
  // three breaths of cold, each further than the last: cloud rolling out in a ring that stays open in the middle, so whoever stands in it is seen, snowflakes going with it, and ice standing up on both sides where a breath ends
  if (kind === 'frost') {
    const sd = V(dir.z, 0, -dir.x).normalize(), up = sd.clone().cross(dir).normalize(), T3 = Math.min(0.22, dur * 0.3), ringAt = (s, an, r) => a.clone().addScaledVector(dir, s).addScaledVector(sd, C(an) * r).addScaledVector(up, S(an) * r); if (up.y < 0) up.negate();
    for (let b = 0; b < 3; b++) { const far = L * [0.42, 0.68, 0.95][b], T1 = 0.42 + 0.08 * b;
      for (let i = 0; i < 11; i++) g.after(b * T3 + (i % 3) * 0.025, () => { const m = cloud(HAZE), an = i / 11 * 6.283 + b * 0.5, r1 = 1.25 + 0.3 * (i % 3), w = 0.72 + 0.16 * (i % 3), lag = 0.82 + 0.06 * (i % 4); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); m.position.copy(a); m.scale.setScalar(0.05); g.scene.add(m); g.each(T1, (time, dt, f) => { const s = 0.4 + (far - 0.4) * lag * (1 - (1 - f) ** 1.7); m.position.copy(ringAt(s, an, r1 * Math.min(1.25, s / 5.5))); if (m.position.y < 0.25) m.position.y = 0.25; const who = c.foe.center(), eye = g.camPos(), l = who.clone().sub(eye), n = l.length(), q = m.position.clone().sub(eye), z = q.dot(l.divideScalar(n)), off = q.addScaledVector(l, -z).length(), open = z > n + 0.4 ? 1 : clamp((off - 0.75) / 1.1); m.scale.setScalar(w * (0.25 + 0.85 * Math.min(1, s / 6)) * (0.12 + 0.88 * open)); m.material.userData.age(f ** 2.4); }, () => g.scene.remove(m)); });
      for (let i = 0; i < 5; i++) g.after(b * T3 + i * 0.03, () => { const m = thing(g, 'flake', col, 0.7, true), an = i * 2.5 + b, r1 = 0.75 + 0.25 * (i % 3), sc = 0.55 + 0.2 * (i % 3); m.userData.fx = 1; m.position.copy(a); g.each(T1 + 0.12, (time, dt, f) => { const s = 0.6 + far * (1 - (1 - f) ** 1.5); m.position.copy(ringAt(s, an + f * 2.6, r1 * Math.min(1.3, 0.25 + s / 6))); m.lookAt(g.camPos()); if (m.userData.tick) m.userData.tick(time * 3 + i); m.scale.setScalar(sc * Math.min(1, time * 12) * (f > 0.8 ? (1 - f) * 5 + 0.001 : 1)); }, () => g.scene.remove(m)); });
      g.after(b * T3 + 0.16, () => { for (const e of [-1, 1]) for (let i = 0; i < 2; i++) fx.column(a.clone().addScaledVector(dir, far * (0.72 + 0.14 * i)).addScaledVector(sd, e * (1.5 + 0.7 * i)).setY(0), 1.0 + 0.4 * b - 0.3 * i, 0.3, col[0], 0.8, 'cone', 0xcfefff); });
    }
    for (let k = 0; k < 6; k++) { const t0 = g.now, an = k * 1.047; fx.comet(() => { const q = ((g.now - t0) * 2.1 + k * 0.167) % 1; return g.now - t0 > dur ? null : ringAt(0.4 + L * 0.8 * q, an + q * 3, 0.15 + 1.5 * Math.min(1, q * 2.4)); }, 0.17, HAZE, 0.12, dur + 0.2); }
  }
  const puffs = steam ? 14 : cloudy ? 26 : kind === 'frost' ? 0 : 5; for (let i = 0; i < puffs; i++) g.after(i / puffs * dur * 0.85, () => {      // clouds of it rolling out, each growing as it goes
    const m = kind === 'flame' ? mesh(GEO.ball(), mat('blob', fx.dye(col), { side: THREE.FrontSide, fire: true }), 2) : cloud(fx.dye(col)), d = dir.clone().add(V(rnd(0.09), rnd(0.07), rnd(0.09))).addScaledVector(UP, steam ? 0.06 + 0.05 * (i % 2) : 0).normalize(), w = steam ? 0.46 + 0.2 * (i % 3) : cloudy ? 1 : 0.6; m.rotation.set(Math.random() * 6, Math.random() * 6, 0); const a1 = hand(); m.position.copy(a1); m.scale.setScalar(0.05); g.scene.add(m);
    g.each(0.6, (time, dt, f) => { m.position.copy(a1).addScaledVector(d, 0.5 + (L - 1) * f ** 0.8); m.scale.setScalar(w * (0.2 + W0 * 0.62 * f)); m.material.userData.age(f ** 2.2); }, () => g.scene.remove(m)); });
  if (kind === 'salt') for (let i = 0; i < 9; i++) g.after(i * dur * 0.09, () => { const m = thing(g, 'crystal', Object.assign(['#f4f4f4', '#ffffff', '#c8c8d0'], { hero: col.hero }), 0.8 + Math.random() * 0.5, true), d = dir.clone().add(V(rnd(0.12), rnd(0.08), rnd(0.12))).normalize(); m.position.copy(a); m.lookAt(a.clone().add(d)); g.each(0.45, (time, dt, f) => { m.position.copy(a).addScaledVector(d, 0.8 + (L + 5) * f); m.rotateZ(dt * 9); }, () => g.scene.remove(m)); });
  fx.star(a, 2.4, col, 0.14, 9);
}
// a ribbon or a whip of water that cracks out from the hand in long waves
export function lash(g, c, t, col, dur, water) {
  const N = 40, pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) { const x = i / (N - 1); uv.set([x, 0, x, 1], i * 4); if (i < N - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); geo.setIndex(I);
  const m = mesh(geo, mat('silk', g.fx.dye(col)), 4), dir = c.dirTo(t.pos), side = V(dir.z, 0, -dir.x), P = Array.from({ length: N }, () => V()), T = V(), E = V(), W = V(), far = Math.min(60, c.dist(t) + 5); m.frustumCulled = false; g.scene.add(m);
  const fit = (time, f) => {
    const a = c.fig.hand(), to = t.center(), aimed = to.clone().sub(a).normalize(), L = far * ease(clamp(time * 5.5)), eye = g.camPos();
    P.forEach((p, i) => { const x = i / (N - 1), w = (0.12 + 1.25 * x * (1 - 0.35 * x)) * (1 - 0.35 * f), ph = x * 9 - time * 22; p.copy(a).addScaledVector(aimed, x * L).addScaledVector(side, S(ph) * w).add(V(0, C(ph * 0.8 + 1) * w * 0.8 + 0.3 * x, 0)); });
    P.forEach((p, i) => { T.copy(P[Math.min(N - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); W.copy(T).cross(E.copy(eye).sub(p).normalize()); if (W.lengthSq() < 0.02) W.set(0, 1, 0); const x = i / (N - 1), wide = (water ? 0.62 : 0.46) * Math.min(1, 0.25 + x * 5) * (1 - x ** 6) + 0.015; W.normalize().multiplyScalar(wide * 0.5 * (0.72 + 0.28 * Math.abs(C(x * 11 - time * 8)))); pos.set([p.x + W.x, p.y + W.y, p.z + W.z, p.x - W.x, p.y - W.y, p.z - W.z], i * 6); });
    geo.attributes.position.needsUpdate = true; m.material.userData.age(f > 0.8 ? (f - 0.8) * 4 : 0);
    if (water && Math.random() < 0.8) g.fx.burst(P[(Math.random() * N) | 0], ['#dff6ff', col[0], col[2]], 2, 2.5, [0.3, 0.04], 0.35, 0.5); else if (Math.random() < 0.5) g.fx.embers(P[(N * 0.4 + Math.random() * N * 0.6) | 0], col, 1, 2);
  };
  fit(0, 0); g.each(dur, (time, dt, f) => fit(time, f), () => { g.scene.remove(m); geo.dispose(); });
}
// one of many quick blows: a spear, a fist or a palm that shoots in from where the body stands and is gone
export function jab(g, t, shape, col, dir, k) {
  const side = V(dir.z, 0, -dir.x), o = side.clone().multiplyScalar([0, 0.75, -0.7, 0.35, -0.4, 0.8][k % 6]).add(V(0, [0.1, 0.55, 0.35, -0.45, -0.3, 0][k % 6], 0)), m = thing(g, shape, col, shape === 'spear' ? 2.2 : 1.55), at = t.center().add(o), from = at.clone().addScaledVector(dir, -1.15); m.position.copy(from); m.lookAt(at);
  g.each(0.2, (time, dt, f) => { const q = f < 0.4 ? ease(f / 0.4) : 1 - 0.35 * (f - 0.4); m.position.lerpVectors(from, at.clone().addScaledVector(dir, 0.3), q); m.scale.setScalar(Math.max(0.01, (shape === 'spear' ? 2.2 : 1.55) * Math.min(1, 0.35 + f * 3) * (f > 0.7 ? (1 - f) / 0.3 : 1))); }, () => g.scene.remove(m));
}
// a thing that moves by itself for a while, in place in the very frame it is made (`lead` seconds into its movement): the timers
// wait out the pause of a hit, and the frame drawn meanwhile is the one that is seen longest
export const play = (g, m, T, put, lead = 0.05) => { put(lead, 0, lead / T); g.each(T - lead, (time, dt) => put(time + lead, dt, (time + lead) / T), () => g.scene.remove(m)); return m; };
// ───────── what a blast round the caster shows. Called once, on the first blast ─────────
const THROWN = SET('iceshard', 'crystal', 'boulder', 'bomb', 'note', 'star', 'bone', 'spear', 'petal', 'leaf', 'shuriken', 'card', 'feather', 'needle', 'dart', 'arrow', 'mirror', 'sword', 'gear');
export function burstOf(g, c, shape, col, R, life, once) {
  const fx = g.fx, fwd = V(S(c.yaw), 0, C(c.yaw)), at = c.pos.clone(), wheel = shape === 'gear' && !once, away = at.clone().sub(g.camPos()).setY(0).normalize();
  if (shape === 'taiji') { const m = thing(g, 'taiji', col, 0.01); m.rotation.x = -Math.PI / 2; play(g, m, life + 0.5, (time, dt, f) => { m.scale.setScalar(Math.max(0.01, 13 * (1 - (1 - clamp(time * 5)) ** 3) * (f > 0.85 ? (1 - f) / 0.15 : 1))); m.rotation.z = -time * 5; m.position.copy(c.pos).setY(c.pos.y + 0.14); }, 0.09); return; }      // the great disc turns under everyone
  if (SLAM.has(shape) && !wheel) { if (shape === 'bell') ringOut(g, c, at, col, R, 0, 'note'); return; }      // it came down with the blast (slam, started with the cast)
  if (THROWN.has(shape) || wheel) {
    const n = 10, solid = shape === 'boulder' || wheel;
    for (let k = 0; k < n; k++) {
      const a = wheel ? k / n * TAU : Math.atan2(away.z, away.x) + ((k + 0.5) / n - 0.5) * 4.1, d = V(C(a), 0, S(a)), s = solid ? 1.7 : 1.5, m = thing(g, shape, col, s, k % 2 === 1), T = wheel ? life + 0.35 : 0.6;
      play(g, m, T, (time, dt, f) => {
        if (wheel) { const b = a + time * 7, r = room(g, c.pos, V(C(b), 0, S(b)), 3 + 3.5 * Math.abs(S(time * 3)), 3); m.position.copy(c.pos).add(V(C(b) * r, 1.2 + 0.7 * S(b * 2), S(b) * r)); if (m.userData.tick) m.userData.tick(time * 2); m.rotation.y = -b; }
        else { m.position.copy(at).addScaledVector(d, 1.8 + (R - 4) * ease(f)).setY(at.y + (solid ? 0.6 + S(f * 3.1) * 2.6 : 1.1 + S(f * 3.1) * 0.7)); m.lookAt(m.position.clone().add(d).add(V(0, solid ? 0 : 0.25 - 0.5 * f, 0))); if (solid) m.rotateX(time * 9); }
        m.scale.setScalar(Math.max(0.01, s * (f > 0.8 ? (1 - f) * 5 : 1) * Math.max(0.3, clamp((m.position.distanceTo(g.camPos()) - 1.8) / 3.4))));
      }, 0.02);
    }
  }
  if (shape === 'blade') {      // two great sweeps of a scythe of blood: the haft points out from her hands, the blade goes first, and the stroke stands in the air after it
    const s = 4.2, sweep = (turn, y, T) => { const m = thing(g, 'blade', col, s); play(g, m, T, (time, dt, f) => { const a = c.yaw + turn * (-1.9 + 3.8 * ease(f)), d = V(S(a), 0, C(a)); stand(m, d.clone().setY(0.1 + 0.16 * turn), V(C(a) * turn, 0, -S(a) * turn)); m.position.copy(c.pos).addScaledVector(d, 0.6 * s).setY(c.pos.y + y); m.scale.setScalar(s * (f > 0.85 ? (1 - f) / 0.15 : 1) + 0.01); }, 0.07); };
    sweep(1, 1.5, 0.4); fx.slash(c.center(), c.yaw, 5.2, 0.4, col[0], 0.45, 3.6); g.after(0.24, () => { sweep(-1, 1.1, 0.42); fx.slash(c.center(), c.yaw + Math.PI, 5.2, -0.4, col[0], 0.45, 3.6); });
    return;
  }
  if (CREATURES.has(shape)) {      // the beast stands up a little ahead of them, on the far side (behind them it stood on the lens), and roars
    const sd = V(fwd.z, 0, -fwd.x), side = sd.dot(away) < 0 ? sd.negate() : sd, s = 3.0, m = thing(g, shape, col, s), base = c.pos.clone().addScaledVector(side, 2.3).addScaledVector(fwd, 2.1); m.userData.bite = 0;
    play(g, m, life + 0.65, (time, dt, f) => { const k = 1 - (1 - clamp(time * 7)) ** 3, e = f > 0.85 ? (1 - f) / 0.15 : 1; m.position.copy(base).addScaledVector(fwd, -0.55 * k).setY(c.pos.y + s * (0.36 + 0.13 * k)); m.lookAt(m.position.clone().addScaledVector(fwd, 1).add(V(0, 1.15 * k, 0))); m.scale.setScalar(Math.max(0.01, s * (0.55 + 0.45 * k) * e)); m.userData.bite = 0.45 + 0.55 * Math.abs(S(time * 13)); if (m.userData.tick) m.userData.tick(time * 0.6); }, 0.07);
    for (let i = 0; i < 4; i++) { const go = () => fx.ring(base.clone().addScaledVector(fwd, 1.6 + i * 1.1).setY(c.pos.y + 2.4), 0.5, 1.9 + i * 0.75, 0.45, col[0], fwd, 0.1); if (i) g.after(i * 0.07, go); else go(); }
    return;
  }
  if (shape === 'tornado') {      // a wall of wind that turns round whoever stands in it, tall from the first moment, then flies apart
    const q = at.clone().setY(at.y + 0.02); const m = fx.wall(q, 2.1, 4.3, 4.2, col, 'twist', 1.0); m.material.uniforms.uB.value = 0.74; fx.wall(q, 2.6, R * 0.55, 1.2, col, 'twist', 0.6); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; fx.dust(q.clone().add(V(C(a) * 2.6, 0, S(a) * 2.6)), 1, 1.8); }
    return;
  }
  if (shape === 'wave' && c.hero.style === 'sound') {      // each blow on the floor sends rings of sound out both ways
    const n = once ? 1 : 3; for (let b = 0; b < n; b++) for (let i = 0; i < 5; i++) for (const way of [1, -1]) { const go = () => fx.ring(c.center().addScaledVector(fwd, way * (1.3 + i * 1.5)), 0.5 + i * 0.3, 1.5 + i * 0.55, 0.42, col[0], fwd, 0.12); if (b + i) g.after(b * 0.22 + i * 0.045, go); else go(); }
  }
  ringOut(g, c, at, col, R, 0, shape);
}
// the line a body leaves when it charges: a streak in its own element, where everyone had the same thin beam
// Energy flows behind whoever is made of it. Someone who runs with a blade, a spear or bare fists leaves thin lines in the
// air and dust on the floor: the thick tail looked like a tongue of raw meat behind a spearman
const FLOWS = SET('fire', 'magma', 'blast', 'curse', 'water', 'slime', 'ink', 'blood', 'bubble', 'alchemy', 'shadow', 'void', 'gravity', 'singularity', 'bolt'), LIT = SET('light', 'chi', 'sound', 'moon', 'prism', 'taiji', 'time', 'crystal', 'glass', 'ice');      // the second keep their colour, everyone else's lines are pale: moved air
const LINES = [[0.02, 1.08, 0.2, 0.17], [0.42, 1.5, 0.13, 0.13], [-0.44, 1.3, 0.15, 0.18], [0.5, 0.78, 0.14, 0.15], [-0.38, 0.5, 0.18, 0.12], [0.2, 0.3, 0.14, 0.1]];      // to the side, height, width, seconds
export function streak(g, c, col, dur, id) {
  const fx = g.fx, st = c.hero.style, glow = FLOWS.has(st), pale = LIT.has(st) ? col : [new THREE.Color(col[0]).lerp(new THREE.Color('#ffffff'), 0.72).getStyle(), '#ffffff', '#6f7480']; let over = false, next = 0; const last = c.center(); g.after(dur, () => { over = true; });
  if (glow) fx.comet(() => (over ? null : c.center().setY(c.pos.y + 0.95)), 1.25, col, 0.2, dur + 0.5);
  else for (const [x, y, w, len] of LINES) fx.comet(() => (over ? null : c.pos.clone().add(V(C(c.yaw) * x, y, -S(c.yaw) * x))), w, pale, len, dur + 0.4);
  g.each(dur, (time) => { if (!c.casting(id)) { over = true; return false; } if (time < next) return; next = time + 0.045; const p = c.center();
    if (st === 'bolt') { fx.bolt(last.clone(), p.clone(), col[0], 0.22, 0.2, 2); last.copy(p); }
    else if (st === 'ice') fx.column(p.clone().setY(0), 0.7 + Math.random() * 0.9, 0.24, col[0], 0.7, 'cone', 0xcfefff);
    else if (isFire(st)) fx.column(p.clone().setY(0), 0.9 + Math.random() * 0.6, 0.32, col[0], 0.45, 'cyl');
    else if (isWet(st)) fx.burst(p, ['#dff6ff', col[0], col[2]], 5, 4, [0.35, 0.05], 0.4, 1.5);
    else if (st === 'salt') { fx.burst(p.clone().setY(1.5), ['#ffffff', '#fff6d5', '#ffffff'], 10, 6, [0.13, 0.05], 0.5, 1.5); fx.dust(c.pos, 2, 1.2); }      // a handful of salt thrown up, as before a bout
    else if (CLOUD.has(st)) fx.puffball(p, 0.6, col, 0.4, 0.4, 1, { kind: 'puff' });
    else { fx.embers(p, col, 2, 3); fx.dust(c.pos, 1, 1.1); } });
}
export const airOf = (c, col) => (LIT.has(c.hero.style) ? col : [new THREE.Color(col[0]).lerp(new THREE.Color('#ffffff'), 0.72).getStyle(), '#ffffff', '#6f7480']);
// a handful of a thing thrown apart: scraps of paper, petals
export function scatter(g, at, shape, col, n, speed, sc) {
  for (let i = 0; i < n; i++) { const m = thing(g, shape, col, sc * (0.7 + Math.random() * 0.6), true), v = V(rnd(1), 0.35 + Math.random() * 0.9, rnd(1)).normalize().multiplyScalar(speed * (0.6 + Math.random() * 0.7)), w = V(rnd(9), rnd(9), rnd(9)), s0 = m.scale.x; m.position.copy(at); m.rotation.set(rnd(3), rnd(3), rnd(3));
    g.each(0.55 + Math.random() * 0.35, (time, dt, f) => { v.y -= 5 * dt; v.multiplyScalar(1 - 1.8 * dt); m.position.addScaledVector(v, dt); if (m.position.y < 0.08) m.position.y = 0.08; m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt; m.scale.setScalar(Math.max(0.01, s0 * (f > 0.7 ? (1 - f) / 0.3 : 1))); }, () => g.scene.remove(m)); }
}
// ───────── what goes with a charge that has no beast or shield running ahead of it (these showed a streak and nothing else) ─────────
// A chain, a ribbon or a great sword goes round whoever swings it; a kick drives rings of air ahead; a double bursts into scraps
export function charge(g, c, t, s, shape, col, dir, start, go, dur, life, id) {
  const fx = g.fx, t0 = g.now, ang = () => (g.now - t0) * 19, on = () => c.casting(id), air = airOf(c, col);
  if (shape === 'chain') { const tip = () => { if (!on()) return null; const d = V(C(ang()), 0, S(ang())), r = room(g, c.pos, d, 3.1, 4.2); return c.center().addScaledVector(d, r).add(V(0, 0.15, 0)); }; links(g, life, () => { const p = tip(); return p ? [c.fig.hand(), p] : [null]; }, 'chain', col, 1.15); fx.comet(tip, 0.55, air, 0.2, life); return true; }
  if (shape === 'ribbon') { for (let k = 0; k < 3; k++) fx.comet(() => { if (!on()) return null; const a = -ang() * 0.9 + k * TAU / 3, r = 1.3 + 0.35 * k; return c.pos.clone().add(V(C(a) * r, 0.45 + k * 0.6 + 0.2 * S(a * 1.3), S(a) * r)); }, 0.42, [col[0], '#ffffff', col[2]], 0.3, life + 0.3); return true; }
  if (shape === 'paper') { scatter(g, start.clone().setY(start.y + 1.1).addScaledVector(dir, 0.5), 'paper', col, 18, 5, 0.5); return false; }
  if (shape === 'wave' || shape === 'beam' || shape === null) { for (let i = 0; i < 4; i++) g.after(dur * (0.1 + i * 0.22), () => { if (on()) fx.ring(c.center().addScaledVector(dir, 0.9), 0.3, 0.95 + 0.18 * i, 0.26, air, dir, 0.1); }); return false; }
  return false;
}
// and the mark it leaves on whoever it meets: a blade one long clean line, the bell's stroke first nothing and then everything
export function cutPast(g, c, t, s, shape, col, dir, start) {
  const fx = g.fx, name = s.name || '', at = t.center(), side = V(dir.z, 0, -dir.x), line = (p, d, L, life, w, o) => fx.cutLine(p.clone().addScaledVector(d, -L), p.clone().addScaledVector(d, L), life, col, w, o);
  if (/after the bell/i.test(name)) { line(at, dir.clone().setY(0.05), 4.5, 0.3, 0.14, { hold: true }); for (let i = 0; i < 3; i++) g.after(0.32 + i * 0.05, () => { const p = t.center(); line(p, dir.clone().multiplyScalar([1, 0.45, 0.35][i]).add(V(0, [0.12, 0.8, -0.75][i], 0)).addScaledVector(side, [0, 0.5, 0.5][i]).normalize(), 3.6, 0.5, 0.17); if (i === 0) { fx.star(p, 4, col, 0.2, 11); scatter(g, p, 'petal', col, 16, 7, 1.1); } }); return; }
  if (shape === 'beam') { fx.cutLine(start.clone().setY(start.y + 0.95).addScaledVector(dir, 0.8), at.clone().setY(start.y + 0.95).addScaledVector(dir, 7), 0.45, ['#ffffff', '#ffffff', '#9fb0cc'], 0.16); fx.star(at, 4, ['#ffffff', '#ffffff', '#cfd8ea'], 0.22, 13); return; }
  if (shape === 'blade' || shape === 'paper') { line(at.clone().addScaledVector(dir, 2.4), dir.clone().setY(0.12).normalize(), 4.6, 0.42, shape === 'paper' ? 0.13 : 0.17); if (c.hero.style === 'petal') scatter(g, at, 'petal', col, 12, 6, 1.0); }
}
// ───────── the blow of someone who was elsewhere a moment ago. Returns whether it was drawn (else: the stroke of a blade) ─────────
export function ambush(g, c, t, s, shape, col, k, m, from) {
  const fx = g.fx, name = s.name || '', at = t.center(), last = k === m - 1, d = c.dirTo(t.pos), side = V(d.z, 0, -d.x), air = airOf(c, col);
  if (shape === 'eye') { const e = thing(g, 'eye', col, 1.7), p = at.clone().add(V(0, 1.75, 0)).addScaledVector(side, 0.9); play(g, e, 0.62, (time, dt, f) => { const shut = f < 0.45 ? 1 : Math.max(0.02, 1 - (f - 0.45) / 0.3); e.position.copy(p); e.lookAt(g.camPos()); e.scale.set(1.7, 1.7 * shut, 1.7); if (f > 0.76) e.visible = false; }, 0.02); fx.cutLine(at.clone().add(V(0, 1.5, 0)).addScaledVector(d, -0.45), at.clone().add(V(0, -1.05, 0)).addScaledVector(d, 0.2), 0.4, col, 0.13); return true; }      // the lights go out over them, and the blade comes down
  if (/flash step/i.test(name)) { const a = from.clone().setY(from.y + 0.2), b = c.center(); fx.cutLine(a, b.clone().addScaledVector(b.clone().sub(a).normalize(), 1.6), 0.45, col, 0.15); fx.cutLine(at.clone().addScaledVector(side, -2).add(V(0, 1.3, 0)), at.clone().addScaledVector(side, 2).add(V(0, -0.9, 0)), 0.36, col, 0.18); return true; }      // the whole way they came is one cut
  if (/sink step/i.test(name)) { raise(g, t.pos.clone().setY(0), col, 5.4, 1, 'palm'); fx.star(at, 2.6, col, 0.16, 9); return true; }      // a hand of shadow comes up out of the floor with the elbow and lifts them
  if (/soul swap/i.test(name)) { for (const w of [0, 1]) { const A = w ? from.clone() : at.clone(), B = w ? at.clone() : from.clone(), t0 = g.now, T = 0.42; fx.comet(() => { const f = (g.now - t0) / T; return f > 1 ? null : A.clone().lerp(B, f).add(V(0, 1.5 * S(f * Math.PI), 0)).addScaledVector(side, (w ? 1 : -1) * 1.1 * S(f * Math.PI)); }, 0.75, col, 0.24, 1); const sk = thing(g, 'skull', col, 1.5); play(g, sk, T, (time, dt, f) => { sk.position.copy(A).lerp(B, f).add(V(0, 1.5 * S(f * Math.PI), 0)).addScaledVector(side, (w ? 1 : -1) * 1.1 * S(f * Math.PI)); sk.lookAt(B); sk.scale.setScalar(Math.max(0.01, 1.5 * (f > 0.8 ? (1 - f) * 5 : 1))); }, 0.03); } fx.star(at, 2.6, col, 0.16, 9); return true; }      // two souls pass each other in the air
  if (shape === 'mirror') { const gl = thing(g, 'mirror', col, 2.7), p = at.clone().addScaledVector(d, -0.9); play(g, gl, 0.3, (time) => { gl.position.copy(p).setY(1.45); gl.lookAt(p.clone().add(d).setY(1.45)); }, 0.02); g.after(0.27, () => { fx.shards(p, 26, 1.1, 0xdaf4ff, col); fx.star(p, 3, ['#ffffff', '#ffffff', col[0]], 0.16, 11); }); return true; }      // out of a glass that stands behind them, and it breaks
  if (/kick/i.test(s.desc || '') || !c.fig.bladed) {      // a kick or an elbow has no edge: the air bursts where it lands, now on one side, now on the other
    const way = d.clone().multiplyScalar(k % 2 ? -1 : 1), p = at.clone().add(V(0, k % 2 ? 0.25 : -0.05, 0)); fx.star(p, last ? 4 : 3, col, 0.18, 11); fx.ring(p, 0.3, last ? 2.6 : 1.8, 0.3, air, way, 0.12);
    for (let i = 0; i < 3; i++) { const o = side.clone().multiplyScalar((i - 1) * 0.35).add(V(0, (i - 1) * 0.3, 0)); fx.cutLine(p.clone().add(o).addScaledVector(way, -1.6), p.clone().add(o).addScaledVector(way, 1.5 + 0.5 * i), 0.24, air, 0.1); }
    if (last && m > 1) fx.column(t.pos.clone().setY(0), 4.4, 0.9, col[0], 0.6, 'cyl', 0, { flow: 'wind' }); return true;
  }
  return false;
}
// a magnet pulls: hoops of the field close along the line from them to the hand
export function attract(g, c, t, col, dur) {
  const m = thing(g, 'magnet', col, 1.5), place = () => { const h = c.fig.hand(), d = t.center().sub(h).normalize(); m.position.copy(h).addScaledVector(d, 0.75); aim(m, d, UP); }; place(); g.each(dur, place, () => g.scene.remove(m));
  for (let k = 0; k < 9; k++) g.after(k * dur * 0.08, () => { const a = t.center(), b = c.fig.hand(), d = b.clone().sub(a).normalize(), f = (k % 3) / 3 + 0.08; g.fx.ring(a.lerp(b, f), 1.5 - f * 0.7, 0.35, 0.26, k % 2 ? '#e8463c' : col[0], d, 0.12); });
}
// a doorway folds the ground between them: one opens behind the target, the other in front of the caster
export function fold(g, c, t, shape, col, dur) {
  const mk = (who, sgn) => { const m = thing(g, shape, col, 0.01), d = c.dirTo(t.pos), at = who.pos.clone().addScaledVector(d, sgn * 1.3); m.position.copy(at); g.each(dur, (time, dt, f) => { const k = (1 - (1 - clamp(time * 7)) ** 3) * (f > 0.82 ? (1 - f) / 0.18 : 1); m.scale.setScalar(Math.max(0.01, 1.7 * k)); m.position.copy(at).setY(who.pos.y + 1.36 * k); m.lookAt(m.position.clone().addScaledVector(d, -sgn)); if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); }; mk(t, 1); mk(c, 1);
}
// kite strings drawn tight: three hair-thin lines that cut
export function strings(g, c, t, col, dur) {
  const ropes = [-1, 0, 1].map((k) => [k, g.fx.tether(k ? '#f4f0e6' : col[0], 0.035, dur)]), far = t.center().sub(c.center()).setY(0).normalize(), side = V(far.z, 0, -far.x), L = c.dist(t) + 6;
  g.each(dur, (time) => { const h = c.fig.hand(), k0 = 1 - (1 - clamp(time * 7)) ** 3; for (const [k, r] of ropes) { const e = h.clone().addScaledVector(far, L * k0).addScaledVector(side, k * (1.6 - 1.2 * clamp(time * 3))).setY(h.y + k * 0.9 * C(time * 22) * Math.exp(-time * 3)); r.set(h, e); } });
  const m = t.center(); for (let i = 0; i < 3; i++) g.after(0.12 + i * dur * 0.2, () => { const d = side.clone().multiplyScalar(i % 2 ? 1 : -1).add(V(0, [0.5, -0.4, 0.1][i], 0)).normalize(); g.fx.slash(m, Math.atan2(far.x, far.z) + 0.3 * (i - 1), 1.7, Math.atan2(d.y, i % 2 ? 1 : -1), '#f4f0e6', 0.2, 2.6); });
}
