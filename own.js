// own.js (2026-12-24): a picture of its own for each skill that shared one. Sixteen kinds stage 389 skills, so two skills of
// one hero with the same kind and the same thing came out the same: three of Rook's were the same four copies running in,
// Jax's trick shot was his quick shot. OWN['hero.slot'] says what such a skill draws instead (the hooks are in skills.js).
// Looks only: nothing here hits, moves a fighter or changes a time. Every timer comes from g, so a new round clears it.
import * as THREE from 'three';
import { thing, avatar, links, limb, through, backcut, V, UP, rnd, ease } from './skills.js';      // (skills.js imports this file too: these are only used once a skill is cast)
import { aim, stand, toCam, room, play, scatter, raise, jab, breath, burstOf, ringOut, bind } from './staging.js';
import { mat, mesh, cloud, GEO } from './energy.js';

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x)), grow = (x) => 1 - (1 - clamp(x)) ** 3;
const left = (f, k = 0.15) => (f > 1 - k ? Math.max(0.001, (1 - f) / k) : 1);      // how much of a thing is left at the end of its life
const STEAM = Object.assign(['#d3dae4', '#eceff4', '#8592a4'], { pale: true }), GOLD = ['#ffb703', '#ffe08a', '#ff7a1a'];
const PETAL = ['#ff8fb4', '#ffe0ea', '#d23c70'], WHITE = ['#ffffff', '#ffffff', '#cfd8ea'], AIR = ['#dfe8f0', '#ffffff', '#7c8896'], SALT = ['#ffffff', '#fff6d5', '#e8e0d0'], ROCK = 0x8a7a66;
const sideOf = (d) => V(d.z, 0, -d.x), yawOf = (d) => Math.atan2(d.x, d.z);
const farOf = (g, at, d) => { const s = sideOf(d); return s.dot(g.camPos().sub(at)) > 0 ? s.negate() : s; };      // to the side, away from the camera: what stands there never covers the two of them
const flat = (v) => v.clone().setY(0);
// an empty thing that flies and strikes for the game while the skill draws what is seen
const ghost = (g, shape, at) => { const m = new THREE.Group(); m.userData.shape = shape; m.userData.fx = 1; m.userData.ghost = at || true; g.scene.add(m); return m; };
const copy = (g, hero, pose, col, at, yaw) => { const m = g.clone(hero, pose, col); if (at) m.position.copy(at); m.rotation.y = yaw || 0; g.scene.add(m); return m; };
const see = (m, a) => { for (const q of m.userData.fig.own) q.opacity = a; };
const lit = (m, k) => { for (const q of m.userData.fig.own) if (q.emissive) { q.emissive.set(0xffffff); q.emissiveIntensity = k; } };
const puffs = (g, at, col, n = 3, size = 0.55, spread = 0.5) => { for (let i = 0; i < n; i++) g.fx.puffball(at.clone().add(V(rnd(spread), rnd(0.2), rnd(spread))), size, col, 0.42, 0.8, 1, { kind: 'puff' }); };
const ink = (g, a, b, col, w = 0.12, life = 0.4, hold = true) => g.fx.cutLine(a, b, life, col, w, { hold });

// a running copy whose place is drawn by the skill: place(copy, p, time) while it runs, strike(copy, p, hit) once it is there
function runner(g, hero, col, place, strike) {
  let there = false; const m = copy(g, hero, 'dash', col), w = ghost(g, 'clone', (p, hit, v) => { there = true; strike(m, p, hit, v); });
  const off = () => { if (!there) g.scene.remove(m); }; m.visible = false;
  g.each(4, (time) => { if (!w.parent) { off(); return false; } m.visible = true; place(m, w.position, time); }, off); return w;
}
const stride = (m, time, k = 0) => { const f = m.userData.fig, n = Math.floor(time * 9 + k) % 2; if (m.userData.step !== n) { m.userData.step = n; f.plant = 'free'; f.snap(n ? 'run1' : 'run2'); } };
const strike = (m, pose) => { m.userData.step = -1; const f = m.userData.fig; f.plant = 'free'; f.snap(pose); };
const smokeOut = (g, m, col, y = 0.8) => { g.scene.remove(m); puffs(g, m.position.clone().setY(m.position.y + y), col, 3, 0.55, 0.3); };

// the stroke of a kick or an elbow: thin lines of air through the place, a small star
function kickMark(g, c, t, col, way, big = false, w = 0.06) {
  const p = t.center(), sd = sideOf(way); g.fx.star(p, big ? 3.2 : 2.2, col, 0.16, 11, true);
  for (let i = 0; i < 5; i++) { const o = sd.clone().multiplyScalar((i - 2) * 0.2).add(V(0, ((i * 2) % 5 - 2) * 0.17, 0)); ink(g, p.clone().add(o).addScaledVector(way, -1.1 - (i % 3) * 0.4), p.clone().add(o).addScaledVector(way, 1.1 + (i % 2) * 0.6), col, w, 0.26); }
}
// the floor thrown up all round: slabs that tip outward, none of them on the lens
function heave(g, at, col, rows, solid = ROCK, form = 'box') {
  rows.forEach(([r, n, h], k) => { for (let i = 0; i < n; i++) { const a = (i + (k % 2) * 0.5) / n * TAU, d = V(C(a), 0, S(a)), q = at.clone().addScaledVector(d, r).setY(0), e = g.camPos(); if (Math.hypot(q.x - e.x, q.z - e.z) < 4.6) continue; const m = g.fx.column(q, h * (0.8 + Math.random() * 0.4), 0.42 + 0.1 * r * 0.4, col[0], 0.85, form, solid); m.rotation.set(d.z * 0.42, a, -d.x * 0.42, 'XZY'); } });
}
// one thing of many thrown out over the floor in a ring, on the far side and to both hands: never at the lens
function throwOut(g, c, shape, col, n, R, sc, T = 0.6, low = 1.1) {
  const at = c.pos.clone(), away = at.clone().sub(g.camPos()).setY(0).normalize();
  for (let k = 0; k < n; k++) { const a = Math.atan2(away.z, away.x) + ((k + 0.5) / n - 0.5) * 3.9, d = V(C(a), 0, S(a)), m = thing(g, shape, col, sc, k % 2 === 1); play(g, m, T, (time, dt, f) => { m.position.copy(at).addScaledVector(d, 1.6 + R * ease(f)).setY(at.y + low + S(f * 3.1) * 0.7); m.lookAt(m.position.clone().add(d)); if (m.userData.tick) m.userData.tick(time); m.scale.setScalar(sc * left(f, 0.2)); }, 0.08); }
}

// a flat round thing seen as what it is: turned to the camera as it flies, spinning in its own plane (a star on its edge is a line)
function facing(g, shape, col, sc, spin = 18, turn = 0.4) {
  const w = new THREE.Group(), m = thing(g, shape, col, 1), B = m.userData.bones; w.add(m); w.scale.setScalar(sc); w.userData.shape = shape; w.userData.fx = 1; if (B && B.o) B.o.rotation.set(0, 0, 0);
  w.userData.tick = (time) => { m.lookAt(g.camPos()); m.rotateY(turn); m.rotateZ(time * spin); }; g.scene.add(w); return w;
}
// the same thing with a shape of its own: a thicker arrow, a slimmer spear
function wrap(g, shape, col, x, y, z) { const w = new THREE.Group(), m = thing(g, shape, col, 1); w.add(m); m.scale.set(x, y, z); w.userData.shape = shape; w.userData.fx = 1; w.userData.tick = m.userData.tick; g.scene.add(w); return w; }
// many blows at once: a fan of the same thing, each going in and out in its own time, all of them at one place
function flurry(g, c, t, dir, col, shape, n, T, scale, spread = 0.75) {
  const sd = sideOf(dir); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4, o = sd.clone().multiplyScalar(C(a) * spread).add(V(0, S(a) * spread * 0.8, 0)), m = wrap(g, shape, col, ...scale), ph = i / n; m.position.copy(c.center()); play(g, m, T, (time, dt, f) => { const k = (time * 5.5 + ph) % 1, go = k < 0.35 ? ease(k / 0.35) : 1 - (k - 0.35) / 0.65, at = t.center().addScaledVector(o, 0.55), from = c.center().add(V(0, 0.15, 0)).addScaledVector(o, 1.1).addScaledVector(dir, 0.35); m.position.copy(from).lerp(at.addScaledVector(dir, -0.35), 0.15 + 0.85 * go); m.lookAt(m.position.clone().add(t.center().addScaledVector(o, 0.55).sub(from))); m.scale.setScalar(left(f, 0.2)); }, 0.03 + ph * 0.02); }
}
// a bullet that goes round a corner: it is drawn along a bent line while the game's own flies straight
const bank = (way) => ({
  mesh: ({ g, col }) => ghost(g, 'bullet', (p, hit) => { g.fx.star(p, 2.2, col, 0.14, 9, true); g.fx.embers(p, ['#ffffff', '#ffe2a0', '#ff9a30'], 12, 8); }),
  fly: ({ g, c, t, pm, i, from, col }) => {
    const goal = t.center(), D = Math.max(1, from.distanceTo(goal)), d = goal.clone().sub(from).normalize(), sd = farOf(g, from, d), P = [from.clone(), ...way(i).map(([f, x, y]) => from.clone().lerp(goal, f).addScaledVector(sd, x).add(V(0, y, 0))), goal], L = P.slice(1).map((p, k) => p.distanceTo(P[k])), all = L.reduce((x, y) => x + y, 0), ropes = L.map(() => g.fx.tether('#ffc24a', 0.075, 0.9)), slug = thing(g, 'bullet', col, 1.7), seen = new Set(); slug.position.copy(from);
    const put = () => { const gone = !pm.parent; let s = (gone ? 1 : clamp(1 - pm.position.distanceTo(goal) / D)) * all; for (let k = 0; k < L.length; k++) { if (s <= 0) break; const f = clamp(s / L[k]), q = P[k].clone().lerp(P[k + 1], f); ropes[k].set(P[k], q); slug.position.copy(q); slug.lookAt(q.clone().add(P[k + 1]).sub(P[k])); if (f >= 1 && k < L.length - 1 && !seen.has(k)) { seen.add(k); const b = P[k + 1]; g.fx.star(b, 1.9, ['#ffd070', '#ffffff', '#ff7a1a'], 0.22, 9); g.fx.ring(b, 0.15, 0.9, 0.3, '#ffc24a', g.camDir(b), 0.12); g.fx.embers(b, ['#ffffff', '#ffe2a0', '#ff9a30'], 14, 7); } s -= L[k]; } return !gone; };
    put(); g.each(2.4, () => { if (put()) return; g.scene.remove(slug); for (const r of ropes) r.t = Math.max(r.t, r.life - 0.32); return false; }, () => g.scene.remove(slug)); return true;
  },
});

// one stroke of a wide brush on the floor, from a to wherever it is drawn: solid where the brush is, dry streaks where it began
let BRUSH = null;
function brush() {
  if (BRUSH) return BRUSH; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 128); let q = 11; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
  x.filter = 'blur(1.1px)'; x.fillStyle = '#fff'; const w = [R() * 6, R() * 6, R() * 6];
  for (let y = 4; y < 124; y++) { const e = Math.min(1, Math.min(y - 4, 123 - y) / 26), n = S(y * 0.21 + w[0]) * 0.5 + S(y * 0.47 + w[1]) * 0.3 + S(y * 1.13 + w[2]) * 0.2, a = 34 + (1 - e) ** 2 * 70 + n * 26 + (y % 5 === 0 ? 40 * R() : 0), b = 506 - (1 - e) ** 2 * 80 + n * 6; x.fillRect(a, y, b - a, 1.4); }
  x.fillStyle = '#000'; for (let i = 0; i < 26; i++) { const y = 8 + R() * 112, a = 20 + R() * 60, l = 50 + R() * 200 * (i % 3 ? 0.6 : 1); x.beginPath(); x.moveTo(a, y - 1.3); x.lineTo(a + l, y); x.lineTo(a, y + 1.3); x.fill(); }
  BRUSH = new THREE.CanvasTexture(cv); BRUSH.anisotropy = 4; return BRUSH;
}
function stroke(g, a, dir, wide, life) {
  const m = new THREE.Mesh(GEO.quad(), new THREE.MeshBasicMaterial({ color: 0x0a0710, alphaMap: brush(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); let to = a.clone(); m.userData.fx = 1; m.renderOrder = 1; m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dir.z, dir.x)); m.visible = false; g.scene.add(m);
  g.each(life, (time, dt, f) => { const L = Math.max(0.05, to.distanceTo(a)); m.visible = L > 0.3; m.scale.set(L * 0.5, wide * 0.5, 1); m.position.copy(a).lerp(to, 0.5).setY(0.035); m.material.opacity = 0.95 * left(f, 0.3); }, () => g.scene.remove(m)); return (p) => { to = p.clone().setY(a.y); };
}

// a thing that flies as itself and then does something of its own where it strikes: at(thing, place, struck, way)
const flies = (g, shape, col, sc, at) => { const m = thing(g, shape, col, 1), w = ghost(g, shape, (p, hit, v) => { g.scene.add(m); m.position.copy(p); m.quaternion.copy(w.quaternion); m.scale.setScalar(sc); at(m, p, hit, v.clone().normalize()); }); w.add(m); m.position.set(0, 0, 0); w.scale.setScalar(sc); w.userData.tick = m.userData.tick; return w; };
// built here out of plain forms, with their ink edge: a mushroom, a prism
let INKB = null; const part = (geo, color, edge = 1.07) => { const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color })), e = new THREE.Mesh(geo, INKB ||= new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide })); e.scale.setScalar(edge); m.add(e); m.castShadow = true; return m; };
const KEPT = {}, kept = (k, make) => (KEPT[k] ||= make());
// steam let out of a hole: round clouds that leave the floor small and fast and open as they climb. (A column of it looked like ice)
function jet(g, at, h, r, life = 0.9, n = 7) {
  const e = g.camPos(); if (Math.hypot(at.x - e.x, at.z - e.z) < 3.8) return; const G = new THREE.Group(), B = Array.from({ length: n }, (_, i) => { const m = cloud(g.fx.dye(STEAM)); m.userData.o = [i / n, rnd(1), rnd(1)]; m.rotation.set(rnd(3), rnd(3), 0); G.add(m); return m; }); G.userData.fx = 1; G.position.copy(at).setY(0.05); g.scene.add(G);
  play(g, G, life, (time, dt, f) => { const up = grow(time * 5), end = clamp((f - 0.65) / 0.35); for (const m of B) { const [ph, x, z] = m.userData.o, q = (ph + time * 1.6) % 1; m.position.set(x * r * 0.4 * q, h * up * q ** 0.85, z * r * 0.4 * q); m.scale.setScalar(Math.max(0.01, r * (0.3 + 0.95 * q ** 0.8) * up)); m.material.userData.age(Math.max(end, clamp((q - 0.8) / 0.2) * 0.75)); } });
  g.fx.ring(at.clone().setY(0.1), 0.2, 1.3, 0.35, '#e6edf4'); g.fx.dust(at, 3, 1.4);
}
// a smoke bomb: it goes out low on all sides and one ball climbs
const SMOG = ['#5d5870', '#a29cb4', '#25212e'], smog = (g, at, col = SMOG, k = 1) => { const q = at.clone().setY(at.y + 0.3); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; g.fx.puffball(q.clone().add(V(C(a) * 0.8 * k, 0, S(a) * 0.8 * k)), 0.62 * k, col, 0.75, 0.3, 1, { kind: 'puff' }); } g.fx.puffball(q.clone().setY(at.y + 0.9), 0.8 * k, col, 0.85, 0.9, 1, { kind: 'puff' }); };
// a black pool that opens in the floor and closes again
const NIGHT = Object.assign(['#4a3a7a', '#8a7fd0', '#0a0710'], { dark: true }), pool = (g, at, r, T, col = NIGHT) => { const m = mesh(GEO.quad(), mat('pool', col, { b: 0.4 }), 2); m.userData.fx = 1; m.rotation.x = -Math.PI / 2; g.scene.add(m); play(g, m, T, (time, dt, f) => { m.position.copy(at).setY(0.06); m.scale.setScalar(Math.max(0.01, r * grow(time * 8) * left(f, 0.3))); }); };
// one great bird instead of a flock on one spot; it strikes, opens its wings over them and climbs away. The others strike without being drawn
const oneBird = (sc) => ({ summon: ({ g, t, col }) => ({ mesh: (i) => (i ? ghost(g, 'bird', (p) => g.fx.burst(p, col, 10, 6, [0.3, 0.05], 0.35, 1)) : flies(g, 'bird', col, sc, (m, p, hit, d) => {
  const far = farOf(g, p, d), cm = toCam(g, t.pos), a = p.clone(); play(g, m, 1.0, (time, dt, f) => { const k = grow(time * 3.2); m.position.copy(a).addScaledVector(far, 0.9 * k).addScaledVector(d, 0.5 * k).add(V(0, 1.15 * k + 1.7 * time * time, 0)); aim(m, UP.clone().multiplyScalar(0.55 + 0.5 * k).addScaledVector(d, 0.55 * (1 - k) + 0.12), cm); if (m.userData.tick) m.userData.tick(0.05 + 0.05 * S(time * 9)); m.scale.setScalar(sc * (1 + 0.35 * k) * left(f, 0.2)); }, 0.02);
  g.fx.star(p, 3, col, 0.16, 13, true); g.fx.burst(p, col, 22, 9, [0.4, 0.05], 0.5, 2); })) }) });
// an arm wound up like a spring, one metre long: scale z to stretch it
const spring = () => kept('spring', () => [0.07, 0.092].map((r) => { class H extends THREE.Curve { getPoint(q, o = new THREE.Vector3()) { const a = q * TAU * 4, w = 0.2 * Math.min(1, q * 9, (1 - q) * 9); return o.set(C(a) * w, S(a) * w, q); } } return new THREE.TubeGeometry(new H(), 110, r, 8); }));
const mushroom = () => { const G = new THREE.Group(), st = part(kept('stem', () => new THREE.CylinderGeometry(0.1, 0.16, 0.62, 10).translate(0, 0.31, 0)), '#e6e2bc', 1.08), cap = part(kept('cap', () => new THREE.SphereGeometry(0.46, 18, 9, 0, TAU, 0, Math.PI * 0.56)), '#8a4fc8', 1.05); cap.position.y = 0.5; G.add(st, cap); for (let i = 0; i < 6; i++) { const a = i * 2.4, b = 0.35 + (i % 3) * 0.33, d = new THREE.Mesh(kept('dot', () => new THREE.SphereGeometry(0.075, 8, 6)), kept('dotm', () => new THREE.MeshToonMaterial({ color: '#d8f29a' }))); d.position.set(C(a) * S(b), C(b), S(a) * S(b)).multiplyScalar(0.44); cap.add(d); } G.userData.cap = cap; G.userData.fx = 1; return G; };

// once a thrown thing has struck: fn(where)
// a flask bursts: bits of its glass fly, and what it held splashes out as a crown
const glass = (g, p, col, pane) => { g.fx.shards(p, 12, 0.8, pane, col); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = V(C(a), 0.9, S(a)).normalize(); ink(g, p.clone().addScaledVector(d, 0.35), p.clone().addScaledVector(d, 1.9 + 0.5 * (i % 2)), col, 0.36, 0.3); } };
const struck = (g, pm, fn) => g.each(3, () => { if (pm.parent) return; fn(pm.position.clone()); return false; });
const SANDS = ['#d9b070', '#f0d9a0', '#8a6234'], RAYS = ['#ff4a4a', '#ff9a2a', '#ffe14a', '#4ade6a', '#3aa8ff', '#9a5aff'];

export const OWN = {
  // ───────── Rue: she is a mirror. What she copies is seen: the enemy's own self, standing beside her ─────────
  'rue.u': { power: (o) => double(o, 1) },
  'rue.si': { power: (o) => double(o, 3) },
  'rue.i': {      // they step out of glasses that stand in the air, and the glass breaks behind them
    summon: ({ g, c, t, col, m }) => {
      const d = c.dirTo(t.pos), far = farOf(g, c.pos, d);
      for (let i = 0; i < Math.min(3, m); i++) { const p = c.pos.clone().addScaledVector(d, 1.0 + i * 0.5).addScaledVector(far, 0.9 + i * 1.0).setY(1.35), gl = thing(g, 'mirror', col, 0.01); play(g, gl, 0.42, (time, dt, f) => { gl.position.copy(p); gl.lookAt(p.clone().add(d)); gl.scale.setScalar(2.3 * grow(time * 9)); }); g.after(0.4, () => g.fx.shards(p, 12, 0.8, 0xdaf4ff, col)); }
      return { mesh: (i) => { const lane = far.clone().multiplyScalar([0.9, 1.7, 1.3, 2.1, 0.7][i % 5]); return runner(g, t.hero, col, (q, p, time) => { stride(q, time, i); q.position.copy(p).setY(0).addScaledVector(lane, Math.max(0.7, 1 - time * 1.2)); q.rotation.y = yawOf(c.dirTo(t.pos)); }, (q, p, hit) => { const k = i % 4, at = t.pos.clone().setY(0).addScaledVector(d, [-0.8, 0.5, -1.0, 1.1][k]).addScaledVector(far, [0.85, 1.25, 0.3, 0.45][k]); strike(q, ['a3s', 'a1s', 'hbs', 'a4s'][k]); q.position.copy(at); q.rotation.y = yawOf(d); g.each(0.36, (time) => { q.position.copy(at).addScaledVector(d, 0.3 * clamp(time / 0.05)); }, () => { g.scene.remove(q); g.fx.shards(q.position.clone().setY(1), 9, 0.7, 0xdaf4ff, col); }); }); } };
    },
  },

  // ───────── Rook: three ways of being many ─────────
  'rook.u': {      // two lanes, one on each side of them; they strike from both sides at once
    summon: ({ g, c, t, col }) => {
      const d = c.dirTo(t.pos), far = farOf(g, c.pos, d); return { mesh: (i) => { const k = i % 2 ? -1 : 1, lane = [1.0, -0.95, 1.9, 0.35][i % 4]; return runner(g, c.hero, col, (m, p, time) => { stride(m, time, i); m.position.copy(p).setY(0).addScaledVector(far, lane * Math.min(1, 0.3 + time * 4)); m.rotation.y = yawOf(d); if (Math.random() < 0.3) g.fx.dust(m.position, 1, 0.9); }, (m) => { strike(m, i > 1 ? 'a4s' : 'a1s'); const at = t.pos.clone().setY(0).addScaledVector(far, k * 1.15).addScaledVector(d, i > 1 ? 0.55 : -0.25), way = flat(t.pos).sub(at).normalize(); g.each(0.42, (time) => { m.position.copy(at).addScaledVector(way, 0.22 * clamp(time / 0.05)); m.rotation.y = yawOf(way); }, () => smokeOut(g, m, col)); }); } };
    },
  },
  'rook.i': {      // each one leaps, and they come down on top of one another
    summon: ({ g, c, t, col, m: n }) => {
      const d = c.dirTo(t.pos), sd = sideOf(d), D = Math.max(2, c.dist(t)); return { mesh: (i) => runner(g, c.hero, col, (m, p) => { const f = clamp(1 - flat(p).distanceTo(flat(t.pos)) / D), up = f < 0.62; if (m.userData.step !== (up ? 1 : 0)) { m.userData.step = up ? 1 : 0; m.userData.fig.plant = 'free'; m.userData.fig.snap(up ? 'jump' : 'dvs'); } m.position.copy(p).setY(2.1 * S(clamp(f * 1.02) * Math.PI) ** 0.8 + 0.9 * f).addScaledVector(sd, ((i % 3) - 1) * 0.5 * (1 - f)); m.rotation.y = yawOf(d); }, (m) => {
        strike(m, ['gds', 'dvs', 'a3s', 'gds', 'dvs', 'gds'][i % 6]); const T = 0.26 + (n - i) * 0.14, q = V([0, 0.5, -0.5, 0.2, -0.3, 0][i % 6], 0.55 + i * 0.32, [-0.35, 0, 0.1, 0.3, -0.2, 0][i % 6]); g.fx.dust(t.pos, 5, 1.4); g.each(T, (time) => { m.position.copy(t.pos).add(q).setY(Math.max(0, t.pos.y + q.y - 0.3 * clamp(time / 0.08))); }, () => smokeOut(g, m, col, 0.6)); }) };
    },
  },
  'rook.si': {      // they catch hold all round, turn, and throw
    summon: ({ g, c, t, col }) => {
      const d = c.dirTo(t.pos), sd = sideOf(d); let t0 = 0; return { mesh: (i) => { const k = i % 2 ? 1 : -1; return runner(g, c.hero, col, (m, p, time) => { stride(m, time, i); m.position.copy(p).setY(0).addScaledVector(sd, k * (0.7 + 0.5 * (i >> 1))); m.rotation.y = yawOf(d); }, (m) => {
        if (!t0) { t0 = g.now; g.fx.wall(t.pos.clone().setY(0.05), 1.5, 2.6, 0.7, AIR, 'twist', 0.75); } strike(m, 'pms'); const a0 = i / 4 * TAU; g.each(Math.max(0.2, 0.7 - (g.now - t0)), () => { const a = a0 + (g.now - t0) * 13, q = V(C(a), 0, S(a)); m.position.copy(t.pos).setY(0).addScaledVector(q, 1.2); m.rotation.y = yawOf(q.negate()); }, () => { smokeOut(g, m, col); if (i === 0) g.fx.column(t.pos.clone().setY(0), 4.2, 0.8, AIR[0], 0.5, 'cyl', 0, { flow: 'wind' }); }); }); } };
    },
  },
  'rook.su': {      // what they strike at is only a copy of him: it stands there a moment longer and goes up in smoke
    gone: ({ g, c, col }) => { const m = copy(g, c.hero, 'guard', col, c.pos, c.yaw); g.fx.ring(c.pos.clone().setY(0.1), 0.3, 1.5, 0.3, col[0]); g.each(0.6, () => {}, () => smokeOut(g, m, col)); }, come: ({ g, c, col }) => puffs(g, c.pos.clone().addScaledVector(toCam(g, c.pos), -0.8).setY(0.5), col, 3, 0.5, 0.4),
    blow: ({ g, c, t, col, k, last }) => kickMark(g, c, t, col, c.dirTo(t.pos).multiplyScalar(k % 2 ? -1 : 1), last),
  },
  // ───────── Ryo: he goes as light. White figures of him are left standing along the way ─────────
  'ryo.su': {
    rush: ({ g, c, t, dir, start, go, dur }) => {
      const yaw = yawOf(dir); ['dash', 'pms', 'a3s'].forEach((pose, i) => { const f = 0.14 + i * 0.29; g.after(dur * f, () => { const m = copy(g, c.hero, pose, WHITE, start.clone().addScaledVector(dir, go * ease(f)), yaw); lit(m, 0.75); g.each(0.62, (time, dt, q) => see(m, 0.85 * (1 - q) ** 0.7), () => g.scene.remove(m)); }); });
      for (const y of [0.55, 1.25]) g.fx.comet(() => (c.casting() && g.now < T0 + dur ? c.pos.clone().setY(c.pos.y + y) : null), 0.16, WHITE, 0.2, dur + 0.4); const T0 = g.now;
      return { quiet: true, meet: () => { const at = t.center(), p = thing(g, 'palm', Object.assign([...WHITE], { hero: c.hero }), 1.9); play(g, p, 0.36, (time, dt, f) => { p.position.copy(at).addScaledVector(dir, 0.3 + 0.75 * grow(time * 10)).setY(at.y + 0.1); p.lookAt(p.position.clone().add(dir)); p.scale.setScalar(2.3 * left(f, 0.3)); }); g.fx.star(at, 3.2, WHITE, 0.18, 13); g.fx.embers(at, WHITE, 20, 9); } };
    },
  },

  // ───────── Sable: the way he went is a bolt that ran along the floor ─────────
  'sable.su': {
    blow: ({ g, c, t, col, k, m, last, from }) => {
      const at = t.center(), d = c.dirTo(t.pos), sd = sideOf(d);
      if (k === 0) { const a = from.clone().setY(from.y + 0.1), b = at.clone(), P = [0, 0.22, 0.45, 0.7, 1].map((f, i) => a.clone().lerp(b, f).addScaledVector(sd, i % 4 ? (i % 2 ? 0.95 : -0.95) : 0).setY(0.5 + (i % 2) * 0.5)); for (let i = 1; i < P.length; i++) g.fx.bolt(P[i - 1], P[i], col[0], 0.42, 0.24, 1); for (const p of P.slice(1, 4)) { g.fx.ring(p.clone().setY(0.1), 0.2, 1.1, 0.3, col[0]); g.fx.embers(p, col, 5, 5); } }
      const s = k % 2 ? 1 : -1; ink(g, at.clone().addScaledVector(sd, -1.7 * s).add(V(0, 1.1, 0)), at.clone().addScaledVector(sd, 1.7 * s).add(V(0, -0.8, 0)), col, 0.11, 0.34); if (last) g.fx.star(at, 2.6, col, 0.16, 11, true);
    },
  },

  // ───────── Vesper: stars big enough to be seen as stars, smoke at his feet and not over the cut ─────────
  'vesper.u': { mesh: ({ g, col }) => facing(g, 'shuriken', col, 1.8, 22) },
  'vesper.su': { gone: ({ g, c }) => { pool(g, c.pos, 1.2, 0.5); smog(g, c.pos); }, come: ({ g, c }) => smog(g, c.pos.clone().addScaledVector(toCam(g, c.pos), -0.9), SMOG, 0.8) },
  'vesper.si': {      // a knife in their shadow: the shadow is drawn out long over the floor, the knife stands in its heart, and threads run back to whoever it belongs to
    bind: ({ g, t, col, life, B }) => {
      const cm = toCam(g, t.pos), sd = V(-cm.z, 0, cm.x), way = cm.clone().multiplyScalar(0.5).addScaledVector(sd, 0.85).normalize(), feet = t.pos.clone().setY(0.045), heart = feet.clone().addScaledVector(way, 2.35).setY(0), dart = thing(g, 'dart', col, 2.5), T = [0, 1, 2].map(() => g.fx.tether('#1c1426', 0.05, life)), lean = V(-way.x * 0.35, -1, -way.z * 0.35);
      const sh = new THREE.Mesh(kept('shade', () => { const q = new THREE.Shape(); [[-0.2, 0], [-0.3, 1.35], [-0.62, 1.2], [-1.05, 1.75], [-0.95, 1.95], [-0.42, 2.35], [-0.42, 2.75], [-0.2, 2.9], [-0.27, 3.2], [0, 3.42], [0.27, 3.2], [0.2, 2.9], [0.42, 2.75], [0.42, 2.35], [0.95, 1.95], [1.05, 1.75], [0.62, 1.2], [0.3, 1.35], [0.2, 0], [0.06, 1.0], [-0.06, 1.0]].forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); return new THREE.ShapeGeometry(q).rotateX(-Math.PI / 2).rotateY(Math.PI); }), new THREE.MeshBasicMaterial({ color: 0x0a0712, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      sh.userData.fx = 1; sh.renderOrder = 1; sh.position.copy(feet); sh.rotation.y = yawOf(way); sh.scale.set(1, 1, 0.01); g.scene.add(sh); aim(dart, lean, cm); dart.position.copy(heart).setY(9); const off = () => { g.scene.remove(sh); g.scene.remove(dart); for (const r of T) r.t = r.life; }; let hit = false;
      g.each(life, (time, dt, f) => { if (B.off) { off(); return false; } const k = clamp(time / 0.16), end = f > 0.88 ? (1 - f) / 0.12 : 1; sh.position.copy(t.pos).setY(0.045); sh.scale.set(1, 1, Math.max(0.01, 1.0 * grow(time * 6) * end)); dart.position.copy(heart).addScaledVector(lean, -8 * (1 - k)).setY(Math.max(0.78, 0.78 + 8 * (1 - k))); dart.scale.setScalar(Math.max(0.01, 2.5 * end)); if (k >= 1 && !hit) { hit = true; g.fx.star(heart.clone().setY(0.3), 2, col, 0.16, 9); g.fx.dust(heart, 4, 1.2); g.fx.crack(heart, 1.4); } const a = heart.clone().setY(0.95), b = t.fig && t.fig.b; for (let i = 0; i < 3; i++) { const e = b ? b[['hand_l', 'hand_r', 'spine'][i]].getWorldPosition(V()) : t.center(); T[i].set(k < 1 ? e : a, e); } }, off);
      return false;
    },
  },
  // ───────── Dyna: the charge is shaped. All of it goes one way, out of her hand ─────────
  'dyna.si': {
    area: ({ g, c, t, col, k }) => {
      if (k) return; const d = c.dirTo(t.pos), a = c.fig.hand().addScaledVector(d, 0.2).setY(c.pos.y + 1.15), fire = ['#ffb030', '#ffe0a0', '#ff5a10'], q = new THREE.Quaternion().setFromUnitVectors(UP, d), L = Math.min(9, c.dist(t) + 3.4), far = farOf(g, a, d);
      for (const [w, turn, o] of [[1, 0, 3], [0.6, 2, 4]]) { const m = mesh(GEO.breath(), mat('flame', g.fx.dye(fire), { a: 1.3, op: 0.97, fire: true, b: 1.1, side: THREE.BackSide }), o); m.quaternion.copy(q); m.position.copy(a); g.scene.add(m); play(g, m, 0.5, (time, dt, f) => { const g0 = grow(time * 9); m.scale.set(1.9 * w * (0.5 + 0.5 * g0), L * g0, 1.9 * w * (0.5 + 0.5 * g0)); m.rotateY(dt * (turn ? -6 : 5)); m.material.userData.age(clamp((f - 0.4) / 0.6)); }, 0.07); }      // only its far side: whoever stands in it is seen
      for (let i = 0; i < 6; i++) { const p = a.clone().addScaledVector(d, 1.8 + i * 0.9).addScaledVector(far, 0.7 + i * 0.12).add(V(0, rnd(0.5), 0)); g.after(i * 0.02, () => g.fx.puffball(p, 0.45 + i * 0.1, fire, 0.42, 1, 1, { kind: 'blob', fire: true })); }
      for (let i = 0; i < 3; i++) g.fx.ring(a.clone().addScaledVector(d, 0.8 + i * 1.3), 0.4, 1.3 + i * 0.65, 0.32, '#ffd9a0', d, 0.1); g.fx.star(a.clone().addScaledVector(d, 0.4), 3.0, fire, 0.16, 13); g.fx.shards(a.clone().addScaledVector(d, 2.2), 12, 0.7, 0x4a4e5c, fire, true);
      for (let i = 0; i < 5; i++) g.fx.dust(a.clone().addScaledVector(d, i * 1.6).setY(0.1), 3, 1.8);
    },
  },
  // ───────── Sora: she stands on the kite on the way up, and lets it go point first on the way down ─────────
  'sora.su': {
    nokite: true,
    rise: ({ g, c, col, dir }) => {
      c.pose('gld', 40); const m = thing(g, 'kite', col, 2.8), rope = g.fx.tether('#f4f0e6', 0.03, 0.8), nose = dir.clone().add(V(0, 0.5, 0)).normalize(); m.userData.whole = true;
      play(g, m, 0.75, (time, dt, f) => { m.position.copy(c.pos).addScaledVector(dir, 0.15).setY(c.pos.y + 0.12 + 0.045 * Math.max(0, c.vel.y) + 0.05 * S(time * 16)); stand(m, nose, UP.clone().addScaledVector(toCam(g, c.pos), 0.85)); m.scale.setScalar(2.8 * grow(0.4 + time * 6) * left(f)); if (m.userData.tick) m.userData.tick(time); rope.set(c.fig.hand(true), m.position.clone().addScaledVector(nose, 1.35)); });
      for (let i = 0; i < 3; i++) g.after(i * 0.07, () => g.fx.ring(c.pos.clone().setY(c.pos.y + 0.1), 0.4, 1.7 + i * 0.4, 0.34, AIR[0], UP, 0.12)); g.fx.column(c.pos.clone().setY(0), 3.2, 0.9, AIR[0], 0.5, 'cyl', 0, { flow: 'wind' });
    },
  },
  'sora.si': {
    nokite: true,
    rise: ({ g, c, t, col, dir }) => {
      const m = thing(g, 'kite', col, 2.7), from = c.pos.clone().addScaledVector(dir, -0.4).setY(c.pos.y + 4.2), sd = farOf(g, c.pos, dir), DOWN = 0.24; let hit = false;
      play(g, m, 0.95, (time, dt, f) => { const k = clamp(time / DOWN) ** 2, to = t.pos.clone().addScaledVector(dir, 0.35).setY(1.15), d = to.clone().sub(from).normalize(); m.position.copy(from).lerp(to, k); stand(m, d.clone(), toCam(g, m.position)); if (k >= 1) m.rotateZ(0.06 * S(time * 60) * Math.exp(-(time - DOWN) * 9)); m.scale.setScalar(2.7 * left(f, 0.2)); if (k >= 1 && !hit) { hit = true; const q = to.clone().setY(0.1); g.fx.ring(q, 0.4, 3.6, 0.4, col[0]); g.fx.dust(q, 12, 2.2); g.fx.crack(q, 2.6); g.fx.star(to, 3.2, col, 0.16, 11, true); } else if (k < 1) g.fx.trail(m.position, col, 0.5, 0.3); });
      for (const e of [-0.5, 0.5]) g.fx.comet(() => (hit || !m.parent ? null : m.position.clone().addScaledVector(sd, e)), 0.14, AIR, 0.22, 0.5);
    },
  },

  // ───────── Elixa: a red one, a blue one and a green one; the pot stands behind them and boils over ─────────
  'elixa.i': {
    fill: ({ g, col, R, at }) => {
      const pot = thing(g, 'flask', col, 0.01), pool = mesh(GEO.quad(), mat('pool', g.fx.dye(col), { b: 0.4 }), 2), p = at.clone().addScaledVector(toCam(g, at), -2.7), out = []; pool.rotation.x = -Math.PI / 2; pool.userData.fx = 1; g.scene.add(pool); let next = 0;
      out.push({ m: pool, put: (time, q) => { pool.scale.setScalar(R * 0.8 * grow(time * 2.4) + 0.01); pool.position.copy(q).setY(0.055); } }, { m: pot, put: (time) => { const s = 3.0 * grow(time * 5); pot.scale.setScalar(Math.max(0.001, s)); pot.position.copy(p).setY(0.5 * s); pot.rotation.set(0.05 * S(time * 17), 0.3, 0.06 * S(time * 13)); if (time < next) return; next = time + 0.07; const a = Math.random() * TAU, q = p.clone().add(V(C(a) * 0.36 * s, 0.76 * s, S(a) * 0.36 * s)); g.fx.puffball(q, 0.3 + Math.random() * 0.3, col, 0.55, 0.9, 1, { kind: 'blob' }); g.fx.burst(q, col, 3, 3, [0.4, 0.06], 0.6, 3); } });
      for (let i = 0; i < 9; i++) { const m = thing(g, 'bubble', col, 0.01, i > 1), a = i * 2.4, r = 1.0 + (i % 4) * 1.15, ph = i * 0.31; out.push({ m, put: (time, q) => { const f = (time * 0.65 + ph) % 1, k = room(g, q, V(C(a), 0, S(a)), r, 4); m.scale.setScalar(Math.max(0.001, (0.45 + (i % 3) * 0.2) * clamp(f * 5) * (f > 0.92 ? 0 : 1))); m.position.copy(q).add(V(C(a) * k, 0.1 + f * 2.3, S(a) * k)); } }); } return out;
    },
  },
  'elixa.si': { tint: (col, i) => Object.assign([['#ff4a3a', '#ffc0b0', '#a01818'], ['#3a9cff', '#cfeaff', '#1848b0'], ['#4fd848', '#d6ffc0', '#1c7a2a']][i % 3].slice(), { hero: col.hero, slot: col.slot, name: ['Red', 'Blue', 'Green'][i % 3] + ' flask' }) },

  // ───────── Opal: a straight wall across the way, and flowers that open ─────────
  'opal.su': {
    pillar: ({ g, c, t, col, at, i, m: n, last, to }) => {
      const d = c.dirTo(t.pos), sd = sideOf(d); if (i !== Math.max(1, n - 5)) { if (i % 2 || last) return true; const m = thing(g, 'crystal', col, 0.01, true); aim(m, UP.clone().addScaledVector(sd, i % 4 ? 0.4 : -0.4), toCam(g, at)); play(g, m, 0.6, (time, dt, f) => { const s = 1.1 * grow(time * 9) * left(f, 0.3); m.scale.setScalar(s); m.position.copy(at).setY(0.3 * s); }); return true; }
      for (let j = 0; j < 7; j++) { const o = j - 3, m = thing(g, 'crystal', col, 0.01, j % 2 > 0), h = 3.6 - Math.abs(o) * 0.32, p = to.clone().addScaledVector(sd, o * 0.92).addScaledVector(d, 1.05 + 0.15 * (j % 2)); aim(m, UP.clone().addScaledVector(sd, o * 0.05), d.clone().negate()); play(g, m, 1.35, (time, dt, f) => { const s = h * grow((time - Math.abs(o) * 0.02) * 8) * left(f, 0.12); m.scale.set(s * 0.8, s * 0.8, s); m.position.copy(p).setY(0.3 * s); }); }
      g.fx.dust(to, 12, 2.4); g.fx.ring(to.clone().setY(0.15), 0.5, 4.5, 0.4, col[0]);
      return true;
    },
  },
  'opal.i': {
    pillar: ({ g, col, at, i, m: n, last }) => {
      if (!last && (n - 1 - i) % 2) return true; const big = last ? 2.5 : 1.5, N = last ? 9 : 6;
      for (let j = 0; j < N; j++) { const mid = j === 0, a = j / (N - 1) * TAU, out = V(C(a), 0, S(a)), m = thing(g, 'crystal', col, 0.01, j > 1), h = big * (mid ? 1.2 : 1); play(g, m, last ? 1.0 : 0.75, (time, dt, f) => { const k = grow((time - 0.02) * 7), open = grow((time - 0.1) * 5), s = h * k * left(f); aim(m, UP.clone().addScaledVector(out, mid ? 0 : 0.15 + 0.95 * open), out); m.scale.set(s * 0.8, s * 0.8, s); m.position.copy(at).addScaledVector(out, mid ? 0 : 0.3 * big * open).setY(s * (mid ? 0.42 : 0.3)); }); }
      g.fx.dust(at, 5, 1.6); g.fx.embers(at.clone().setY(0.6), col, 10, 6); return true;
    },
  },

  // ───────── Noct: the cut hangs in the air, shut like an eye, and opens ─────────
  'noct.su': {
    strike: ({ g, c, t, col, at, i, fall }) => {
      const cam = toCam(g, at), sd = V(-cam.z, 0, cam.x), p = at.clone().setY(1.35), d = sd.clone().multiplyScalar(i % 2 ? -1 : 1).add(V(0, 0.75, 0)).normalize(), L = 2.6;
      ink(g, p.clone().addScaledVector(d, -L), p.clone().addScaledVector(d, L), col, 0.07, fall + 0.1);
      g.after(fall * 0.8, () => { const m = mesh(GEO.sliver(), new THREE.MeshBasicMaterial({ color: 0x05030a }), 4), e = mesh(GEO.sliver(), new THREE.MeshBasicMaterial({ color: new THREE.Color(col[0]).lerp(new THREE.Color('#ffffff'), 0.25), side: THREE.BackSide }), 3); m.add(e); e.scale.set(1.35, 1.03, 1.35); m.quaternion.setFromUnitVectors(UP, d); m.position.copy(p); m.userData.fx = 1; g.scene.add(m); play(g, m, 0.6, (time, dt, f) => { const w = 0.05 + 0.5 * S(clamp(f * 1.02) * Math.PI) ** 0.7; m.scale.set(w, L * 2, w); }); g.fx.embers(p, col, 12, 8); g.fx.star(p, 2.4, col, 0.14, 9, true); });
    },
  },

  // ───────── Sen: one draw is one clean line, a crescent of air behind it, and petals ─────────
  'sen.u': {
    rush: ({ g, c, t, col, dir }) => ({ quiet: true, meet: () => { const at = t.center(); ink(g, at.clone().addScaledVector(dir, -2.6).setY(at.y - 0.25), at.clone().addScaledVector(dir, 6).setY(at.y + 0.35), ['#ffffff', '#ffffff', col[2]], 0.1, 0.5); through(g, c, t, 3.1, -0.5, '#ff6f9c', 0.42, 3.1); for (let i = 0; i < 6; i++) scatter(g, at.clone().addScaledVector(dir, 0.5 + i * 0.7).add(V(rnd(0.4), rnd(0.5), rnd(0.4))), 'petal', PETAL, 3, 5, 0.95); g.fx.star(at, 2.4, PETAL, 0.14, 9, true); } }),
    streak: true,
  },

  // ───────── Pell: the doll hangs low on its strings; the iron box flies open and shuts on them ─────────
  'sen.si': {      // the bell rings first, and then the cuts are there: strokes of a wet brush, one after another
    streak: true,
    rush: ({ g, c, t, dir }) => ({ quiet: true, meet: () => { const at = t.center(), far = farOf(g, at, dir), B = Object.assign(['#1c1218', '#3a2430', '#000000'], { soft: true }), b = thing(g, 'bell', GOLD, 1.5), q = at.clone().addScaledVector(far, 1.5).addScaledVector(dir, 0.7).setY(at.y + 1.55);
      play(g, b, 0.8, (time, dt, f) => { b.position.copy(q); b.lookAt(g.camPos()); b.rotateZ(0.5 * S(time * 17) * (1 - f)); b.scale.setScalar(1.5 * grow(time * 14 + 0.3) * left(f, 0.2)); }); for (let i = 0; i < 3; i++) g.after(i * 0.07, () => g.fx.ring(q, 0.5, 1.5 + i * 0.5, 0.34, GOLD[0], g.camPos().sub(q).normalize(), 0.1));
      [[0.55, -1], [-0.75, 0.7], [1.3, 0.15], [-0.2, -0.6], [0.3, 1.1], [-1.1, -0.2]].forEach(([y, s], i) => g.after(i * 0.03, () => { const d = dir.clone().multiplyScalar(0.6).addScaledVector(far, s).add(V(0, y, 0)).normalize(), m = at.clone().addScaledVector(dir, 0.35).add(V(0, rnd(0.25), 0)); ink(g, m.clone().addScaledVector(d, -1.9), m.clone().addScaledVector(d, 2.3), B, 0.15, 0.6, false); if (i % 2) scatter(g, m, 'petal', PETAL, 3, 5, 0.9); })); g.fx.star(at, 2.4, PETAL, 0.16, 9, true); } }),
  },
  'pell.u': {
    summon: ({ g, c, t, col }) => { const d = c.dirTo(t.pos), far = farOf(g, c.pos, d); return { mesh: (i) => { let there = 0; const w = ghost(g, 'puppet', () => { there = g.now; g.fx.star(t.center(), 2.2, col, 0.15, 9, true); }), m = thing(g, 'puppet', col, 1.7), rope = [0, 1].map(() => g.fx.tether('#f4f0ff', 0.022, 1.4)); play(g, m, 1.4, (time) => { if (there) { const k = g.now - there; m.position.copy(t.pos).addScaledVector(d, -0.75 + 0.35 * clamp(k / 0.06)).addScaledVector(far, i ? -0.55 : 0.5).setY(t.pos.y + 1.0 + 0.05 * S(k * 40)); m.scale.setScalar(1.7 * clamp((0.62 - k) / 0.12) + 0.001); } else m.position.copy(w.position).setY(1.05 + 0.14 * S(time * 16)).addScaledVector(far, i ? -0.55 : 0.5); m.rotation.set(0.3, yawOf(d), 0.12 * S(time * 18)); if (m.userData.tick) m.userData.tick(time * 1.8); rope.forEach((r, j) => r.set(c.fig.hand(!j), m.position.clone().add(V(0, 0.75, 0)))); }); return w; } }; },
  },
  'pell.i': {
    summon: ({ g, c, t, col }) => ({
      mesh: (i) => {
        if (i) return ghost(g, 'cradle', (p, hit) => { if (hit) { g.fx.shards(t.center(), 9, 0.5, 0x8f98a8, col, true); g.fx.shake = Math.max(g.fx.shake, 0.22); } });
        const w = ghost(g, 'cradle', () => { there = true; }), m = thing(g, 'cradle', col, 2.5), d = c.dirTo(t.pos), at0 = c.pos.clone(); let there = false, t0 = 0; m.userData.shut = 0;
        const put = (time) => { if (!there) m.position.copy(w.position).setY(1.32).addScaledVector(farOf(g, c.pos, d), 0.4 * Math.max(0, 1 - time * 4)); else { t0 ||= g.now; m.position.copy(t.pos).addScaledVector(d, 0.42).setY(1.3 + 0.05 * S(time * 50) * Math.exp(-(g.now - t0) * 6)); } m.userData.shut = there ? 0.42 * grow((g.now - t0) * 9) + 0.58 * clamp((g.now - t0 - 0.42) / 0.12) : 0; m.rotation.set(0, yawOf(d.clone().negate()), there ? 0.05 * S(time * 44) * Math.exp(-(g.now - t0) * 5) : 0); m.scale.setScalar(2.5 * Math.min(1, 0.35 + time * 6)); if (m.userData.tick) m.userData.tick(time); };
        const cam = toCam(g, at0), ropes = [-1, 1].map(() => g.fx.tether('#f4f0ff', 0.025, 1.5)); g.each(1.5, (time, dt, f) => { put(time); ropes.forEach((r, j) => r.set(m.position.clone().add(V((j ? 0.5 : -0.5) * cam.z, 0.9, (j ? -0.5 : 0.5) * cam.x)), c.fig.hand(!j).add(V(0, 0, 0)))); if (t0 && g.now - t0 > 0.75) m.scale.multiplyScalar(Math.max(0.01, 1 - (g.now - t0 - 0.75) * 6)); }, () => g.scene.remove(m)); return w;
      },
    }),
  },
  'pell.si': {      // the doll goes up on its strings beside him and the needles come out of it in a fan
    start: ({ g, c, t, col }) => {
      const m = thing(g, 'puppet', col, 1.7), d = c.dirTo(t.pos), far = farOf(g, c.pos, d), at = c.pos.clone().addScaledVector(far, 0.95).addScaledVector(d, 0.9); play(g, m, 1.15, (time, dt, f) => { m.position.copy(at).setY(1.2 + 0.75 * grow(time * 6)); m.lookAt(t.center()); m.scale.setScalar(1.7 * grow(0.5 + time * 8) * left(f)); if (m.userData.tick) m.userData.tick(time * 1.6); }); 
      for (let i = 0; i < 9; i++) g.after(0.1 + i * 0.07, () => { const a = (i - 4) * 0.13 * (i % 2 ? 1 : -1), e = d.clone().applyAxisAngle(UP, a).setY(0.05 * ((i % 3) - 1)), n = thing(g, 'needle', col, 2.1, true), p = m.position.clone(); play(g, n, 0.34, (time) => { n.position.copy(p).addScaledVector(e, 30 * time); n.lookAt(n.position.clone().add(e)); }); });
    },
    mesh: ({ g, col }) => thing(g, 'needle', col, 2.2),
  },

  // ───────── Taro: hands and salt. He shoves, he takes hold from above, he stamps, he lands ─────────
  'taro.u': {      // the great palm goes in over his shoulder on the far side: his own is seen under it
    streak: true,
    rush: ({ g, c, t, col, dir }) => ({ quiet: true, hit: (k, last) => { const far = farOf(g, t.center(), dir), at = t.center().addScaledVector(far, last ? 1.25 : 0.9).addScaledVector(dir, last ? 0.55 : 0.35).add(V(0, last ? 0.6 : 0.35, 0)), sc = last ? 2.3 : 1.5, m = thing(g, 'palm', col, sc); play(g, m, last ? 0.42 : 0.26, (time, dt, f) => { m.position.copy(at).addScaledVector(dir, -1.0 + 0.95 * grow(time * 9)).add(V(0, -0.2 * sc, 0)); m.lookAt(m.position.clone().add(dir)); m.scale.setScalar(sc * left(f, 0.3)); }); g.fx.burst(t.center(), SALT, 10, 7, [0.16, 0.05], 0.45, 1.5); g.fx.ring(t.center().addScaledVector(dir, 0.3), 0.3, last ? 2.0 : 1.2, 0.3, AIR[0], dir, 0.12); if (last) g.fx.star(t.center(), 2.8, SALT, 0.16, 11, true); } }),
  },
  'taro.su': {      // a hand comes over from behind, closes on them and goes back over his shoulder with them
    streak: true,
    rush: ({ g, c, t, col, dir }) => ({ quiet: true, meet: () => { const at = t.center(), m = thing(g, 'palm', col, 2.7), far = farOf(g, at, dir); play(g, m, 0.72, (time, dt, f) => { const dn = grow(time * 9), up = clamp((time - 0.22) / 0.42); m.position.copy(at).addScaledVector(dir, 0.75 - 3.0 * up).addScaledVector(far, 0.85).setY(at.y + 2.35 - 1.05 * dn + 2.3 * S(up * Math.PI * 0.7)); stand(m, dir.clone().multiplyScalar(-0.75 + 0.3 * up).add(V(0, -0.55, 0)), dir.clone().negate().add(V(0, -0.9, 0))); m.scale.setScalar(2.7 * left(f, 0.2)); }, 0.09); for (const r of [0.8, 1.3]) g.fx.ring(at.clone().setY(at.y + 0.35), r + 0.7, r, 0.3, col[0], UP, 0.12); g.fx.burst(at, SALT, 14, 6, [0.16, 0.05], 0.5, 2); } }),
  },
  'taro.i': {
    area: ({ g, c, col, k, at }) => { if (k) return; heave(g, at, col, [[2.3, 9, 0.8], [4.4, 13, 1.35], [6.8, 15, 0.9]]); g.fx.wall(at.clone().setY(at.y + 0.03), 1.0, 5.5, 0.9, SALT, 'strand', 0.55); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.fx.dust(at.clone().add(V(C(a) * 2.4, 0.1, S(a) * 2.4)), 2, 2.0); } g.fx.burst(at.clone().setY(at.y + 0.6), SALT, 40, 9, [0.18, 0.05], 0.7, 4); },
  },
  'taro.si': {      // arms and legs wide, belly first: the ring he left in the floor, salt, and the whole of him arriving at once
    rise: ({ g, c, t, col, dir }) => { c.pose('belly', 40); const q = c.pos.clone().setY(0.05); heave(g, q, col, [[1.5, 8, 0.7]]); g.fx.burst(q.clone().setY(0.4), SALT, 34, 8, [0.18, 0.05], 0.7, 5); return { hit: (k) => { const p = t.center().addScaledVector(dir, -0.4); g.fx.star(p, k ? 2.2 : 3.4, SALT, 0.18, 13, true); g.fx.burst(p, SALT, 22, 8, [0.18, 0.05], 0.5, 1.5); for (let i = 0; i < 2; i++) g.fx.ring(p.clone().addScaledVector(dir, i * 0.5), 0.6, 1.7 + i * 0.7, 0.34, '#fff2cc', dir, 0.16); } }; },
  },
  // ───────── Brakk: the shock runs both ways along the floor; the wall is one slab of bedrock ─────────
  'brakk.su': {
    area: ({ g, c, t, col, k, at }) => { if (k) return; const d = c.dirTo(t.pos), sd = sideOf(d), e = g.camPos(); for (const way of [1, -1]) for (let i = 0; i < 6; i++) { const q = at.clone().addScaledVector(d, way * (1.5 + i * 1.15)).setY(0); if (Math.hypot(q.x - e.x, q.z - e.z) < 4.8) continue; const h = 0.9 + i * 0.32; for (const s of [0.5, -0.5]) { const m = g.fx.column(q.clone().addScaledVector(sd, s * (0.7 + i * 0.1)), h * (0.85 + Math.random() * 0.3), 0.42 + i * 0.05, col[0], 0.9, 'box', ROCK); m.rotation.set(0, yawOf(d), -s * 0.75); } g.fx.dust(q, 3, 1.9); if (i % 2) g.fx.shards(q.clone().setY(0.6), 5, 0.6, ROCK, col, true); } },
  },
  'brakk.si': {
    wave: ({ g, col, dir }) => { const m = thing(g, 'slab', col, 2.35), yaw = yawOf(dir), sd = sideOf(dir); let next = 0; return { m, put: (p, time, f) => { const up = grow(0.3 + time * 7), dn = clamp((f - 0.45) / 0.2); m.position.copy(p).setY(-2.5 * (1 - up) - 2.6 * dn * dn); m.rotation.set(0.14, yaw, 0.02 * S(time * 60)); if (time >= next) { next = time + 0.045; for (const x of [-2.2, 0, 2.2]) g.fx.dust(p.clone().addScaledVector(sd, x).setY(0.1), 1, 1.7); g.fx.shards(p.clone().addScaledVector(sd, rnd(2.4)).setY(0.4), 2, 0.6, ROCK, col, true); } } }; },
  },

  // ───────── Fumi: a line of steam along the floor where he went, and four jets that go up round them ─────────
  'fumi.su': {
    rush: ({ g, c, t, col, dir, start, go, dur }) => { for (let i = 0; i < 7; i++) g.after(dur * i / 7, () => g.fx.puffball(start.clone().addScaledVector(dir, go * ease(i / 7)).add(V(rnd(0.25), 0.25, rnd(0.25))), 0.42 + 0.03 * i, STEAM, 0.5, 0.7, 1, { kind: 'puff' })); return { quiet: true, meet: () => { const far = farOf(g, t.pos, dir), at = t.center(); for (const [x, z, h] of [[0.95, 0.5, 3.4], [-0.1, 1.3, 2.6]]) jet(g, t.pos.clone().addScaledVector(far, x).addScaledVector(dir, z).setY(0), h, 0.55, 0.7, 6); g.fx.star(at, 2.8, STEAM, 0.16, 11, true); g.fx.burst(at, ['#ffffff', '#ffffff', '#c8d4e0'], 18, 8, [0.3, 0.05], 0.45, 2); g.fx.ring(t.pos.clone().setY(0.12), 0.4, 3.2, 0.4, '#e6edf4'); } }; },
    streak: true,
  },
  'fumi.si': {      // jet after jet out of the floor, and the tallest at their back
    pillar: ({ g, c, t, at, i, last, to }) => { const d = c.dirTo(t.pos), far = farOf(g, at, d); if (last) { jet(g, to.clone().addScaledVector(d, 0.8).addScaledVector(far, 0.5), 5.4, 0.95, 1.0, 9); return true; } jet(g, at.clone().addScaledVector(far, i % 2 ? 1.5 : 0.1), 2.0 + 0.25 * i, 0.5, 0.9, 5); return true; },
  },
  // ───────── Ashka: one geyser, or a crater with lava standing up out of its rim ─────────
  'ashka.su': {
    pillar: ({ g, col, i, m: n, to }) => { if (i !== Math.max(1, n - 5)) return true; const q = to.clone(), hot = ['#ff7a1a', '#ffe08a', '#b8200a']; g.fx.column(q, 8.2, 1.5, col[0], 1.25, 'cyl', 0, { flow: 'flame' }); g.fx.column(q, 6.2, 0.75, '#ffb52a', 1.15, 'cyl', 0, { flow: 'flame' }); for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, d = V(C(a), 0, S(a)), m = g.fx.column(q.clone().addScaledVector(d, 1.75), 0.8 + (j % 3) * 0.35, 0.45, '#ff5a1f', 1.2, 'cone', 0x3a2019); m.rotation.set(d.z * 0.45, a, -d.x * 0.45, 'XZY'); } g.fx.shards(q.clone().setY(1.2), 20, 1.0, 0x4a2a20, hot, true); for (let j = 0; j < 6; j++) g.fx.puffball(q.clone().add(V(rnd(1.6), 2.5 + j * 0.9, rnd(1.6))), 0.42, hot, 0.7, 1.5, 1, { kind: 'blob', fire: true }); g.fx.ring(q.clone().setY(0.12), 0.5, 4.2, 0.45, col[0]); return true; },
  },
  'ashka.si': {
    pillar: ({ g, c, t, col, i, last, to }) => {
      const d = c.dirTo(t.pos), sd = sideOf(d), e = g.camPos(), hot = (q, h, r) => { if (Math.hypot(q.x - e.x, q.z - e.z) < 6.2) return; g.fx.column(q, h, r, col[0], 1.0, 'cyl', 0, { flow: 'flame' }); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + i, o = V(C(a), 0, S(a)), m = g.fx.column(q.clone().addScaledVector(o, r * 1.35), 0.55 + 0.1 * h, r * 0.7, '#ff5a1f', 1.0, 'cone', 0x3a2019); m.rotation.set(o.z * 0.4, a, -o.x * 0.4, 'XZY'); } };
      if (last) { hot(to.clone(), 5.6, 1.2); return true; } if (i > 5) return true; const a = 0.42 + i * 0.46; for (const s of [1, -1]) hot(c.pos.clone().addScaledVector(d, C(a) * 3.5).addScaledVector(sd, S(a) * s * 3.5).setY(0), i ? 2.0 + 0.25 * i : 1.2, i ? 0.5 : 0.42); return true;
    },
  },

  // ───────── Thorne: three loose shards of bone, and a lance that drills ─────────
  'thorne.u': { mesh: ({ g, col }) => thing(g, 'bone', col, 2.0), fly: () => true },
  'thorne.si': {      // a lance of bone twice as long as an arm, level at the hip, turning
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => { const m = wrap(g, 'spear', col, 1, 1, 1), near = farOf(g, c.pos, dir).negate(); m.userData.whole = true; let k0 = 0; play(g, m, life + 0.3, (time, dt, f) => { if (met() && !k0) k0 = g.now; const tip = met() ? t.center().addScaledVector(dir, 0.55 + 0.6 * grow((g.now - k0) * 6)) : c.pos.clone().addScaledVector(dir, 2.2).setY(c.pos.y + 1.0); tip.addScaledVector(near, 0.12); m.position.copy(tip).addScaledVector(dir, -1.35); m.lookAt(tip.clone().add(dir)); m.rotateZ(time * 9); m.scale.setScalar(2.7 * left(f, 0.2)); }); return { quiet: true, hit: (k, last) => { const p = t.center(); if (last) { g.fx.star(p, 2.8, col, 0.16, 11, true); g.fx.shards(p.clone().addScaledVector(dir, 0.8), 9, 0.5, 0xe8dfc8, col, true); } g.fx.ring(p.clone().addScaledVector(dir, 0.35), 0.25, 1.0 + k * 0.35, 0.28, '#efe6cc', dir, 0.14); } }; },
  },
  // ───────── Convergence: the Engine itself, turning behind whoever wears it, throwing light and shards ─────────
  'convergence.si': {
    area: ({ g, c, t, col, k }) => {
      if (k) return; const w = thing(g, 'wheel', col, 1), T = 0.95, b0 = c.pos.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-b0.z, 0, b0.x), o = c.pos.clone().addScaledVector(b0, 3.2).setY(c.pos.y + 1.9), LIT = ['#e6d4ff', '#ffffff', '#9a5cf0'];
      play(g, w, T, (time, dt, f) => { w.position.copy(o); w.lookAt(g.camPos()); w.rotateY(Math.PI / 2); if (w.userData.tick) w.userData.tick(time * 0.45); w.scale.setScalar(2.9 * grow(0.45 + time * 6) * left(f)); }, 0.08);
      g.fx.star(o.clone().addScaledVector(b0, 0.3), 5.5, LIT, 0.4, 15);      // the Engine is lit from behind and throws its light out between the spokes
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.13, e = sd.clone().multiplyScalar(C(a)).add(V(0, S(a), 0)); if (e.y < -0.6) continue; const m = mesh(GEO.sliver(), mat('beam', LIT, { a: 1.4, op: 0.95 }), 2); m.userData.fx = 1; m.quaternion.setFromUnitVectors(UP, e); g.scene.add(m); const L = i % 2 ? 3.4 : 5.2; play(g, m, 0.7, (time, dt, f) => { const q = grow(time * 7); m.position.copy(o).addScaledVector(b0, 0.15).addScaledVector(e, 1.5 + L * 0.5 * q); m.scale.set(0.26, Math.max(0.01, L * q), 0.26); m.material.userData.age(clamp((f - 0.5) / 0.5)); }, 0.03 + (i % 3) * 0.02); }
      throwOut(g, c, 'crystal', Object.assign(['#b48cff', '#ffffff', '#5a2aa8'], { hero: col.hero, name: col.name }), 7, 10, 1.05, 0.65, 0.9);
    },
  },
  // ───────── Kiri: what stood there was folded paper ─────────
  'kiri.su': {
    streak: true,
    rush: ({ g, c, t, col, dir, start, dur, go }) => { const spot = start.clone().addScaledVector(dir, Math.min(2.6, go * 0.45)), m = copy(g, c.hero, 'dash', ['#efe9e2', '#ffffff', '#ff4d6d'], spot, yawOf(dir)); lit(m, 0.12); let torn = false; const tear = () => { if (torn) return; torn = true; g.scene.remove(m); for (let i = 0; i < 4; i++) scatter(g, spot.clone().add(V(rnd(0.2), 0.45 + i * 0.4, rnd(0.2))), 'paper', col, 5, 3.4, 0.55); }; g.each(dur * 0.9, () => {}, tear); return { quiet: true, meet: () => { const p = t.center(); ink(g, p.clone().addScaledVector(dir, -2.0).setY(p.y - 0.3), p.clone().addScaledVector(dir, 3.6).setY(p.y + 0.4), ['#ffffff', '#ffffff', '#ff4d6d'], 0.1, 0.45); scatter(g, p.clone().addScaledVector(dir, 0.6), 'paper', col, 9, 5, 0.55); g.fx.star(p, 2.3, col, 0.14, 9, true); } }; },
  },
  'kiri.si': {
    fill: ({ g, c, col }) => Array.from({ length: 18 }, (_, i) => { const m = thing(g, 'paper', col, 0.72, i > 1), r = 1.9 + (i % 5) * 0.6, y = 0.35 + (i % 6) * 0.42, sp = 5.2 - r * 0.55, ph = i * 2.4; return { m, put: (time, at) => { const a = ph + time * sp, q = room(g, at, V(C(a), 0, S(a)), r, 4.2); m.position.copy(at).add(V(C(a) * q, y + 0.12 * S(time * 5 + i), S(a) * q)); m.lookAt(m.position.clone().add(V(-S(a), 0.1, C(a)))); m.rotateZ(-0.6); } }; }),
  },

  // ───────── Bando: both arms, or one arm wound round them ─────────
  'bando.su': {      // both arms out, one to the shoulder and one to the hip, and he lets go of the floor
    pull: ({ g, c, t, col }) => { const d = c.dirTo(t.pos), sd = sideOf(d); for (const R of [true, false]) { const s = c.fig.hand(R).sub(c.center()).dot(sd) > 0 ? 1 : -1, end = () => t.center().addScaledVector(sd, s * 0.34).add(V(0, R ? 0.5 : -0.42, 0)); limb(g, c, 0.72, () => [c.fig.hand(R), end()], 0.12); const m = thing(g, 'fist', col, 0.82); play(g, m, 0.72, () => { m.position.copy(end()); m.lookAt(m.position.clone().add(d).addScaledVector(sd, -s * 0.5)); }); } g.fx.star(t.center(), 2.2, col, 0.14, 9, true); for (let i = 0; i < 2; i++) g.fx.ring(t.center().add(V(0, i ? -0.42 : 0.5, 0)).addScaledVector(d, -0.2), 0.2, 0.8, 0.28, col[0], d, 0.14); },
  },
  'bando.i': {      // the arm is wound up like a spring, and then it is let go
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => {
      const skin = (c.hero.look || {}).skin || '#c99a74', [a, b] = spring(), G = new THREE.Group(), arm = new THREE.Mesh(a, new THREE.MeshToonMaterial({ color: skin })), e = new THREE.Mesh(b, INKB ||= new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide })), f0 = thing(g, 'fist', col, 1), near = farOf(g, c.pos, dir).negate(); arm.add(e); arm.castShadow = true; G.add(arm); G.userData.fx = 1; G.userData.whole = true; g.scene.add(G); G.add(f0); let k0 = 0;
      play(g, G, life + 0.3, (time, dt, f) => { if (met() && !k0) k0 = g.now; const s = c.center().addScaledVector(near, 0.42).add(V(0, 0.18, 0)), u = k0 ? clamp((g.now - k0) * 9) : 0, back = s.clone().addScaledVector(dir, 0.55).addScaledVector(near, 0.35), end = back.lerp(t.center().addScaledVector(near, 0.62).add(V(0, 0.12, 0)).addScaledVector(dir, 0.1), ease(u)), L = Math.max(0.35, end.distanceTo(s)); G.position.copy(s); G.lookAt(end); arm.scale.set(1.5 - 0.35 * u, 1.5 - 0.35 * u, L); arm.rotation.z = -time * 26 * (1 - u); f0.position.set(0, 0, L + 0.12); f0.scale.setScalar(1.3 * left(f, 0.15)); });
      return { quiet: true, hit: (k, last) => { const p = t.center(); g.fx.star(p, last ? 3.2 : 1.8, col, 0.14, 11, true); if (last) for (let i = 0; i < 2; i++) g.fx.ring(p.clone().addScaledVector(dir, 0.4 + i * 0.7), 0.4, 1.5 + i * 0.7, 0.32, col[0], dir, 0.13); } };
    },
  },
  'bando.si': {
    pull: ({ g, c, t, col }) => { const L0 = c.hero.look || {}, skin = new THREE.MeshToonMaterial({ color: L0.skin || '#c99a74' }), line = new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide }), ring = (COIL ||= new THREE.TorusGeometry(0.62, 0.125, 10, 30)), out = (COIL2 ||= new THREE.TorusGeometry(0.62, 0.148, 10, 30)), G = new THREE.Group(); G.userData.fx = 1; const R = [0, 1, 2].map((i) => { const m = new THREE.Mesh(ring, skin); m.add(new THREE.Mesh(out, line)); m.castShadow = true; G.add(m); return m; }); g.scene.add(G);
      play(g, G, 0.85, (time, dt, f) => { G.position.copy(t.pos); R.forEach((m, i) => { const k = grow((time - i * 0.03) * 9); m.position.y = 0.42 + i * 0.235; m.rotation.set(Math.PI / 2 + 0.16 * (i % 2 ? 1 : -1), 0, time * 6 + i); m.scale.setScalar(Math.max(0.001, (1.7 - 0.72 * k) * (f > 0.88 ? (1 - f) / 0.12 : 1))); }); }, 0.09); limb(g, c, 0.8, () => [c.fig.hand(), t.pos.clone().add(V(0, 0.95, 0)).addScaledVector(c.dirTo(t.pos), -0.6)], 0.14); const h = thing(g, 'fist', col, 0.95), sd = farOf(g, t.pos, c.dirTo(t.pos)); play(g, h, 0.8, () => { h.position.copy(t.pos).add(V(0, 0.4, 0)).addScaledVector(sd, -0.6); h.lookAt(t.center()); }); g.fx.star(t.center(), 2.2, col, 0.14, 9, true); },
  },

  // ───────── Lin: a low turning wall at her back; a hundred palms opened like a fan; one palm ─────────
  'lin.su': {
    area: ({ g, c, col, k, at }) => { if (k) return; const q = at.clone().setY(at.y + 0.03); g.fx.wall(q, 1.7, 3.1, 1.5, col, 'twist', 0.85, true); for (let i = 0; i < 4; i++) { const t0 = g.now; g.fx.comet(() => { const f = g.now - t0; if (f > 0.75) return null; const a = i * TAU / 4 + f * 13, r = 1.7 + 0.5 * f; return c.pos.clone().add(V(C(a) * r, 0.45 + i * 0.32, S(a) * r)); }, 0.2, [col[2], '#ffffff', '#1f6f80'], 0.26, 1.1); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fx.dust(q.clone().add(V(C(a) * 2.3, 0, S(a) * 2.3)), 1, 1.5); } g.fx.ring(c.center(), 0.6, 2.7, 0.4, col[2], UP, 0.1); },
  },
  'lin.i': {      // the palms open round her like a fan and go in one after another; small enough that both are seen between them
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => { const N = 13, sd = sideOf(dir); let k0 = 0; for (let i = 0; i < N; i++) { const a = (i / (N - 1) - 0.5) * 4.0, r = i % 2 ? 1.75 : 1.25, o = sd.clone().multiplyScalar(S(a) * r).add(V(0, C(a) * r * 0.85 + 0.35, 0)), m = thing(g, 'palm', col, 0.62, i > 1), ph = ((i * 4) % N) / N; play(g, m, life + 0.15, (time, dt, f) => { if (met() && !k0) k0 = g.now; const h = c.center().addScaledVector(dir, -0.15).add(o); let go = 0; if (k0) { const k = ((g.now - k0) * 3.6 + ph) % 1; go = k < 0.3 ? ease(k / 0.3) : Math.max(0, 1 - (k - 0.3) / 0.5); } m.position.copy(h).lerp(t.center().addScaledVector(o, 0.42).addScaledVector(dir, -0.45), go); m.lookAt(m.position.clone().add(dir)); m.scale.setScalar(0.62 * grow(0.3 + time * 8) * left(f, 0.2)); }); } return { quiet: true, hit: (k, last) => { g.fx.star(t.center().add(V(rnd(0.4), rnd(0.5), rnd(0.4))), last ? 2.8 : 1.3, col, 0.13, 9, true); if (last) g.fx.ring(t.center(), 0.4, 2.6, 0.32, col[2], dir, 0.14); } }; },
  },
  'lin.si': {
    rush: ({ g, c, t, col, dir }) => ({ quiet: true, meet: () => { const at = t.center(), m = thing(g, 'palm', col, 3.6); play(g, m, 0.6, (time, dt, f) => { m.position.copy(at).addScaledVector(dir, 0.35 + 1.0 * grow(time * 6)).setY(at.y - 0.1); m.lookAt(m.position.clone().add(dir)); m.scale.setScalar(3.6 * grow(0.5 + time * 7) * left(f, 0.3)); }); for (let i = 0; i < 3; i++) g.fx.ring(at.clone().addScaledVector(dir, 0.6 + i * 0.9), 0.5, 1.5 + i * 0.75, 0.4, col[2], dir, 0.12); g.fx.star(at, 3.2, col, 0.16, 13, true); g.fx.embers(at, col, 18, 9); } }),
    streak: true,
  },

  // ───────── Nyra: a ring of thin blades stands up out of the floor and leans away from her ─────────
  'nyra.u': {
    area: ({ g, c, col, k, at }) => { if (k) return; for (const [n, r0, s0, lean, w] of [[11, 1.9, 1.35, 0.5, 0], [15, 3.4, 2.1, 0.75, 0.03]]) for (let i = 0; i < n; i++) { const a = (i + (w ? 0.5 : 0)) / n * TAU, out = V(C(a), 0, S(a)), r = room(g, at, out, r0, 4.4), s = s0 * (0.85 + 0.3 * ((i * 7) % 5) / 5) * (r < r0 - 0.2 ? 0.55 : 1), m = thing(g, 'iceshard', col, 0.01, i > 1); aim(m, UP.clone().addScaledVector(out, lean), out); play(g, m, 0.75, (time, dt, f) => { const q = s * grow((time - w) * 9 + 0.2) * left(f, 0.2); m.scale.set(q * 0.72, q * 0.72, q); m.position.copy(at).addScaledVector(out, r).setY(at.y + 0.28 * q); }, 0.07); } g.fx.ring(at.clone().setY(0.1), 0.6, 4.4, 0.4, col[0]); },
  },

  // ───────── Jax: a bullet that banks once off nothing, and one that will not stop ─────────
  'jax.su': bank(() => [[0.5, 2.3, 1.7]]),
  'jax.wo': bank((i) => [[[0.3, 1.7, 0.6], [0.66, -0.9, 1.5]], [[0.36, 0.4, 2.0], [0.7, 1.9, 0.3]], [[0.42, -1.2, 0.2], [0.72, 1.1, 1.9]]][i % 3]),

  // ───────── Hart: a fan of points, all of them in one place ─────────
  'hart.i': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, dur }) => ({ quiet: true, meet: () => flurry(g, c, t, dir, col, 'spear', 9, Math.max(0.5, life - dur + 0.1), [0.85, 0.85, 2.2], 0.95), hit: (k, last) => { g.fx.star(t.center().add(V(rnd(0.35), rnd(0.45), rnd(0.35))), last ? 2.8 : 1.2, col, 0.12, 9, true); if (last) ink(g, t.center().addScaledVector(dir, -1), t.center().addScaledVector(dir, 5), col, 0.12, 0.35); } }),
  },
  // ───────── Ivo: twelve fists, gold at the knuckles ─────────
  'ivo.i': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, dur }) => ({ quiet: true, meet: () => flurry(g, c, t, dir, col, 'fist', 7, Math.max(0.5, life - dur + 0.1), [0.78, 0.78, 0.78], 1.45), hit: (k, last) => { const p = t.center().add(V(rnd(0.4), rnd(0.5), rnd(0.4))); g.fx.star(p, last ? 3.2 : 1.4, ['#ffd24a', '#ffffff', '#ff8a1a'], 0.12, 9, true); if (last) g.fx.ring(p, 0.4, 2.6, 0.32, '#ffc02a', dir, 0.14); } }),
  },
  'ivo.si': {      // the sun is at his back: he comes down out of it
    rise: ({ g, c, col, dir }) => { const far = farOf(g, c.pos, dir), m = thing(g, 'sun', col, 2.7); m.userData.whole = true; play(g, m, 0.62, (time, dt, f) => { m.position.copy(c.pos).addScaledVector(dir, 0.35).addScaledVector(far, 1.5).setY(c.pos.y + 0.95); m.lookAt(g.camPos()); m.rotateZ(time * 5); m.scale.setScalar(2.7 * grow(0.4 + time * 7) * left(f, 0.25)); }); g.fx.column(c.pos.clone().addScaledVector(dir, 0.4).setY(0), 3.6, 0.8, col[0], 0.5, 'cyl', 0, { flow: 'flame' }); return {}; },
  },

  // ───────── Aldric: the floor splits along a line, slabs thrown up on both sides, light in the crack ─────────
  'aldric.u': {
    wave: ({ g, c, col, dir, p }) => { const m = new THREE.Group(), sd = sideOf(dir), from = p.clone().setY(0.07), rope = g.fx.tether('#ffd84a', 0.42, 1.9), rope2 = g.fx.tether('#fff6d0', 0.16, 1.9); m.userData.fx = 1; g.scene.add(m); let next = 0; return { m, put: (q, time) => { const a = q.clone().addScaledVector(dir, -Math.min(9, q.distanceTo(from))).setY(0.07), b = q.clone().setY(0.07); rope.set(a, b); rope2.set(a.clone().setY(0.09), b.clone().setY(0.09)); if (time < next) return; next = time + 0.034; for (const s of [1, -1]) { const w = g.fx.column(q.clone().addScaledVector(sd, s * (0.72 + Math.random() * 0.25)).setY(0), 1.0 + Math.random() * 0.9, 0.42, '#c8a040', 0.75, 'box', ROCK); w.rotation.set(0, yawOf(dir) + rnd(0.2), -s * 0.55); } g.fx.dust(q.clone().setY(0.1), 1, 1.6); if (Math.random() < 0.4) g.fx.shards(q.clone().setY(0.5), 3, 0.5, ROCK, col, true); } }; },
  },

  // ───────── Brann: claws, a bear on all fours, a bear that stands up behind them and closes its arms ─────────
  'brann.u': {
    streak: true,
    rush: ({ g, c, t, dir }) => ({ quiet: true, hit: (k, last) => { const at = t.center(), s = k % 2 ? 1 : -1, sd = sideOf(dir), red = ['#e0262e', '#ffd8c8', '#7a0c14']; for (let j = -1; j <= 1; j++) { const o = V(0, j * 0.34, 0); ink(g, at.clone().add(o).addScaledVector(sd, -1.5 * s).add(V(0, 0.85, 0)).addScaledVector(dir, -0.25), at.clone().add(o).addScaledVector(sd, 1.4 * s).add(V(0, -0.8, 0)).addScaledVector(dir, 0.15), red, 0.2, 0.42); } g.fx.star(at, last ? 2.8 : 2, red, 0.15, 9, true); g.fx.embers(at, red, 10, 7); } }),
  },
  'brann.i': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => {
      const far = farOf(g, c.pos, dir), m = thing(g, 'bear', col, 2.9), rocks = Array.from({ length: 6 }, (_, i) => [thing(g, 'boulder', ['#8a7a66', '#c8b89a', '#4a3c2c'], 0.75 + (i % 3) * 0.25, i > 1), i]); let k0 = 0; play(g, m, life + 0.3, (time, dt, f) => { if (met() && !k0) k0 = g.now; m.position.copy(c.pos).addScaledVector(dir, 1.5 + (k0 ? 1.0 * clamp((g.now - k0) / 0.12) : 0)).addScaledVector(far, 0.95).setY(1.02); m.lookAt(m.position.clone().add(dir).addScaledVector(far, -0.25)); m.userData.bite = k0 ? 0.3 + 0.7 * Math.abs(C(time * 24)) : 0.4; if (m.userData.tick) m.userData.tick(time * 1.3); m.scale.setScalar(2.9 * left(f, 0.2)); });
      rocks.forEach(([r, i]) => { const s = r.scale.x, w = [1.9, -1.0, 2.6, 0.2, -1.5, 1.2][i], h = [0.3, 0.9, 1.2, 1.7, 0.4, 0.7][i]; play(g, r, life + 0.35, (time, dt, f) => { r.position.copy(c.pos).addScaledVector(dir, 0.2 + ((i * 3) % 5) * 0.6).addScaledVector(far, w).setY(0.35 * s + Math.abs(S(time * 11 + i * 1.7)) * h); r.rotation.set(time * 11, i, time * 5); r.scale.setScalar(s * left(f, 0.25)); }); }); return { meet: () => { g.fx.dust(t.pos, 12, 2.4); g.fx.shards(t.center(), 12, 0.7, ROCK, col, true); } };
    },
  },
  'brann.si': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, dur }) => ({ quiet: true, meet: () => { const m = thing(g, 'bear', col, 2.6), back = dir.clone(); m.userData.bite = 0; let sq = 0; m.userData.squeeze = () => { sq = 1; }; HUG = m; play(g, m, Math.max(0.75, life - dur + 0.4), (time, dt, f) => { sq = Math.max(0, sq - dt * 9); m.position.copy(t.pos).addScaledVector(back, 0.85 - 0.12 * sq).setY(1.28); m.lookAt(m.position.clone().addScaledVector(back, -1).add(V(0, 1.45 - 0.35 * sq, 0))); m.userData.bite = 0.35 + 0.5 * Math.abs(S(time * 9)); const k = 2.6 * grow(0.5 + time * 7) * left(f, 0.2); m.scale.set(k * (1 - 0.08 * sq), k, k); }); g.fx.dust(t.pos, 10, 2); }, hit: (k, last) => { if (HUG && HUG.userData.squeeze) HUG.userData.squeeze(); g.fx.star(t.center(), last ? 3 : 1.7, col, 0.14, 9, true); for (const y of [-0.3, 0.3]) g.fx.ring(t.center().add(V(0, y, 0)), 1.1, 0.55, 0.2, col[1], UP, 0.12); } }),
  },

  // ───────── Yara: an arrow you can see; the vault shot is loosed from the air ─────────
  'yara.u': { mesh: ({ g, col }) => wrap(g, 'arrow', col, 2.6, 2.6, 3.7) },
  'yara.si': { mesh: ({ g, col }) => wrap(g, 'arrow', col, 2.1, 2.1, 2.9) },
  'yara.su': {
    start: ({ g, c }) => { c.pose('bowjump', 60); g.after(0.02, () => { if (c.casting()) c.pose('bowjump', 60); }); const at = c.pos.clone(); for (let i = 0; i < 2; i++) g.fx.ring(at.clone().setY(0.15 + i * 0.5), 0.3, 1.5 - i * 0.4, 0.4, AIR[0], UP, 0.12); g.fx.dust(at, 8, 1.6); },
    mesh: ({ g, col }) => wrap(g, 'arrow', col, 2.6, 2.6, 3.4),
    fly: ({ g, t, pm, col }) => { let done = false; g.each(1.2, () => { if (done || pm.parent) return; done = true; const q = t.pos.clone().setY(0.12); g.fx.ring(q, 0.3, 2.6, 0.4, col[2]); g.fx.crack(q, 2.2); }); return true; },
  },

  // ───────── Slick: a puddle that slides, and a blob that has them up to the chest ─────────
  'slick.su': {
    rush: ({ g, c, t, col, dir, life }) => { const m = thing(g, 'slime', col, 1), pool = mesh(GEO.quad(), mat('pool', g.fx.dye(col), { b: 0.7 }), 2); pool.rotation.x = -Math.PI / 2; pool.userData.fx = 1; g.scene.add(pool); const lie = () => { if (c.casting()) c.pose('sld', 60); }; lie(); g.after(0.08, lie); play(g, m, life + 0.2, (time, dt, f) => { const k = left(f, 0.25); m.position.copy(c.pos).addScaledVector(dir, 0.45).setY(0.36); m.rotation.y = yawOf(dir); m.scale.set(2.5 * k, 0.75 * k, 3.1 * k); }); play(g, pool, life + 0.5, (time, dt, f) => { pool.position.copy(c.pos).setY(0.05); pool.scale.setScalar(1.9 * left(f, 0.3)); }); for (const s of [0.5, -0.5]) g.fx.comet(() => (m.parent ? c.pos.clone().addScaledVector(sideOf(dir), s).setY(0.16) : null), 0.45, col, 0.28, life + 0.4); return { quiet: true, meet: () => { lie(); g.fx.burst(t.pos.clone().setY(0.5), col, 24, 7, [0.55, 0.06], 0.5, 3.5); g.fx.star(t.center(), 2.2, col, 0.14, 9, true); } }; },
  },
  'slick.i': {
    rush: ({ g, c, t, col, dir, life, met }) => { const m = thing(g, 'slime', col, 2.4); m.userData.whole = true; let k0 = 0, sq = 0; BLOB = () => { sq = 1; }; play(g, m, life + 0.35, (time, dt, f) => { if (met() && !k0) k0 = g.now; sq = Math.max(0, sq - dt * 7); const k = k0 ? grow((g.now - k0) * 8) : 0, e = left(f, 0.2); const cm = toCam(g, t.pos); m.position.copy(c.pos).addScaledVector(dir, 1.5).lerp(t.pos.clone().addScaledVector(cm, -2.1 + 0.3 * sq), k).setY(k0 ? 0.95 : 1.05 + 0.18 * Math.abs(S(time * 16))); if (k0) m.rotation.set(0, yawOf(cm), 0.1 * S(time * 22)); else m.rotation.set(0, yawOf(dir), 0); m.scale.set((2.4 + 0.9 * k + 0.5 * sq) * e, (2.4 - 0.45 * k - 0.5 * sq) * e, (2.4 + 0.9 * k + 0.5 * sq) * e); if (m.userData.tick && !k0) m.userData.tick(time); }); return { quiet: true, hit: (k, last) => { BLOB(); g.fx.burst(t.pos.clone().setY(1.2), col, last ? 26 : 12, 6, [0.5, 0.06], 0.5, 3); if (last) g.fx.star(t.center(), 2.8, col, 0.15, 9, true); } }; },
  },

  // ───────── Oda: sound has no edge. Hoops of it, each wider than the last ─────────
  'oda.u': {
    wave: ({ g, c, col, dir, p }) => { const m = new THREE.Group(), from = p.clone(); m.userData.fx = 1; g.scene.add(m); let next = 0; return { m, put: (q, time) => { if (time < next) return; next = time + 0.034; const D = q.distanceTo(from), r = Math.min(3.0, 0.65 + D * 0.24); g.fx.ring(q.clone().setY(1.25), r * 0.72, r, 0.42, D % 2.4 < 1.2 ? col[0] : col[2], dir, 0.15); if (Math.random() < 0.3) g.fx.dust(q.clone().setY(0.1), 1, 1.4); } }; },
  },

  'oda.si': {      // it hangs behind the bearer and swings; the sound goes out, and the sky answers
    area: ({ g, c, col, k, at }) => {
      const cm = toCam(g, at), sd = V(-cm.z, 0, cm.x), q = at.clone().addScaledVector(cm, -2.8).addScaledVector(sd, -1.1).setY(at.y + 2.2); if (k === 0) { const m = thing(g, 'bell', col, 2.9); m.userData.whole = true; play(g, m, 1.15, (time, dt, f) => { m.position.copy(q); stand(m, UP.clone().addScaledVector(sd, 0.36 * S(time * 12) * Math.exp(-time * 1.3)), cm); m.scale.setScalar(2.9 * grow(0.3 + time * 8) * left(f)); }, 0.1); for (const [x, z] of [[-3.4, 1.4], [3.1, 2.2], [0.3, 4.4]]) { const p = at.clone().addScaledVector(sd, x).addScaledVector(cm, -z).setY(0); g.fx.bolt(p.clone().add(V(rnd(1.5), 12, rnd(1.5))), p, '#ffc83a', 0.5, 0.26, 2); g.fx.ring(p.clone().setY(0.12), 0.2, 1.4, 0.35, '#ffd070'); } }
      for (let i = 0; i < 3; i++) g.after(i * 0.07, () => { g.fx.ring(q, 0.9, 2.2 + i * 0.8, 0.45, i % 2 ? col[2] : col[0], cm, 0.12); g.fx.ring(at.clone().setY(at.y + 0.15 + i * 0.5), 0.6, 4.8 - i * 0.8, 0.45, i % 2 ? col[2] : col[0], UP, 0.12); });
    },
  },

  // ───────── Apis: one bee; a hive thrown and broken; the queen ─────────
  'apis.u': { summon: ({ g, col }) => ({ mesh: (i) => thing(g, 'bee', col, i ? 1.4 : 2.1) }) },
  'apis.i': {
    summon: ({ g, c, t, col }) => {
      const from = c.fig.hand(), d = c.dirTo(t.pos), far = farOf(g, t.pos, d), hive = thing(g, 'hive', col, 1.75), land = t.pos.clone().addScaledVector(d, -0.55).addScaledVector(far, -0.75).setY(0.62), F = 0.3; let down = false;
      play(g, hive, 1.35, (time, dt, f) => { const k = clamp(time / F); if (k < 1) { hive.position.copy(from).lerp(land, k).add(V(0, 2.0 * S(k * Math.PI), 0)); if (hive.userData.tick) hive.userData.tick(time); } else { if (!down) { down = true; if (hive.userData.bones && hive.userData.bones.o) hive.userData.bones.o.rotation.set(0, 0, 0); g.fx.shards(land, 16, 0.6, 0xd89a2a, col, true); g.fx.puffball(land, 0.6, ['#ffb52a', '#ffe6a0', '#a85a10'], 0.4, 0.6, 3, { kind: 'blob' }); g.fx.decal(land.clone().setY(0.03), 1.5, 0xf0a020, 3, 0.85); } hive.position.copy(land); hive.lookAt(g.camPos().setY(land.y)); hive.rotateZ(0.42 + 0.05 * S(time * 40) * Math.exp(-(time - F) * 6)); hive.scale.setScalar(1.75 * left(f)); } });
      for (let i = 0; i < 14; i++) { const b = thing(g, 'bee', col, 0.85 + (i % 3) * 0.25, true), a0 = i * 2.4; b.position.set(0, -20, 0); g.each(1.5, (time) => { const k = time - F - i * 0.025; if (k < 0) return; const a = a0 + k * 7, r = Math.min(1.5, 0.3 + k * 3.2) + 0.25 * S(k * 9 + i), at = land.clone().lerp(t.center(), clamp(k * 3)), q = at.clone().add(V(C(a) * r, 0.35 + S(a * 1.3) * 0.55 + 0.3 * clamp(k * 3), S(a) * r)); b.lookAt(q.clone().multiplyScalar(2).sub(b.position)); b.position.copy(q); if (b.userData.tick) b.userData.tick(time); }, () => g.scene.remove(b)); }
      return { mesh: () => thing(g, 'bee', col, 1.2) };
    },
  },
  'apis.si': {
    summon: ({ g, c, t, col }) => { const m = thing(g, 'bee', col, 0.01), d = c.dirTo(t.pos), far = farOf(g, c.pos, d); play(g, m, 1.5, (time, dt, f) => { const k = grow(time * 4), go = clamp((time - 0.75) / 0.5); m.position.copy(c.pos).addScaledVector(d, 2.6 + 2.6 * go).addScaledVector(far, 2.1 * (1 - go)).setY(c.pos.y + 0.9 + 1.5 * k + 0.12 * S(time * 6)); m.lookAt(t.center().add(V(0, 0.8, 0))); m.scale.setScalar(3.6 * k * left(f)); if (m.userData.tick) m.userData.tick(time); }); for (let i = 0; i < 3; i++) g.after(i * 0.1, () => g.fx.ring(c.pos.clone().setY(c.pos.y + 0.2 + i * 0.55), 0.4, 1.7 - i * 0.25, 0.4, '#ffc02a', UP, 0.16)); for (let i = 0; i < 7; i++) { const k = thing(g, 'comb', col, 0.34, true), a = i / 7 * TAU; play(g, k, 0.9, (time, dt, f) => { const b = a + time * 4, r = room(g, c.pos, V(C(b), 0, S(b)), 1.05, 4.2); k.position.copy(c.pos).add(V(C(b) * r, 0.3 + time * 1.9, S(b) * r)); k.rotation.y = -b; k.scale.setScalar(0.34 * left(f, 0.3)); }); } g.fx.embers(c.pos, ['#ffc02a', '#fff1b8', '#a85a10'], 16, 6); return { flock: true, mesh: () => thing(g, 'bee', col, 1.5) }; },
  },

  // ───────── Kova: all three at once, each in its own colour and at its own height ─────────
  'kova.si': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => {
      const far = farOf(g, c.pos, dir), H = col.hero, dye = (a, name) => Object.assign(a, { hero: H, name, slot: col.slot }), tiger = thing(g, 'tiger', col, 2.6), eagle = thing(g, 'bird', dye(['#78aeec', '#c4e2ff', '#1b3476'], 'Eagle Dive'), 2.5), shell = thing(g, 'tortoise', dye(['#35a056', '#d6ffd0', '#0d3520'], 'Tortoise Shell'), 1.8); let k0 = 0, fell = false;
      const since = () => { if (met() && !k0) k0 = g.now; return k0 ? g.now - k0 : -1; };
      play(g, tiger, life + 0.35, (time, dt, f) => { const k = since(); tiger.position.copy(c.pos).addScaledVector(dir, 1.5 + (k > 0 ? Math.min(0.6, k * 5) : 0)).addScaledVector(far, 0.95).setY(1.0); tiger.lookAt(tiger.position.clone().add(dir).addScaledVector(far, -0.3)); tiger.userData.bite = k >= 0 ? 0.3 + 0.7 * Math.abs(C(time * 25)) : 0.3; if (tiger.userData.tick) tiger.userData.tick(time * 1.3); tiger.scale.setScalar(2.6 * left(f, 0.2)); });
      play(g, eagle, life + 0.45, (time, dt, f) => { const k = since(), e = clamp((k - 0.05) * 7); eagle.position.copy(c.pos).addScaledVector(dir, 1.3 + 0.7 * e).addScaledVector(far, 0.35).setY(3.1 - 1.0 * e + (k > 0.3 ? (k - 0.3) * 9 : 0)); eagle.lookAt(eagle.position.clone().add(dir).add(V(0, k >= 0 && k < 0.3 ? -0.5 : 0.25, 0))); if (eagle.userData.tick) eagle.userData.tick(time * 1.2); eagle.scale.setScalar(2.5 * left(f, 0.2)); });
      play(g, shell, life + 0.45, (time, dt, f) => { const k = since(), up = clamp(k * 6); shell.position.copy(c.pos).addScaledVector(dir, 1.1).addScaledVector(far, -0.75).setY(0.75).lerp(t.pos.clone().addScaledVector(far, -0.35).setY(k < 0 ? 0.75 : 0.7 + 1.9 * S(up * Math.PI)), k < 0 ? 0 : up); shell.rotation.set(k < 0 || up < 1 ? time * 13 : 0, yawOf(dir), 0); shell.scale.setScalar(1.8 * left(f, 0.2)); if (up >= 1 && !fell) { fell = true; g.fx.crack(t.pos.clone().setY(0), 2.4); g.fx.dust(t.pos, 9, 2); } });
      return { quiet: true, hit: (k) => { const cc = [col, eagle.userData.col || ['#78aeec', '#ffffff', '#1b3476'], ['#35a056', '#d6ffd0', '#0d3520']][k % 3]; g.fx.star(t.center().add(V(0, [0, 0.4, -0.3][k % 3], 0)), 2.4, cc, 0.15, 9, true); } };
    },
  },

  // ───────── Coda: ribbons thin enough to be ribbons; notes that ring out and none of them on the lens ─────────
  'coda.su': {
    streak: true,
    rush: ({ g, c, t, col, life, id }) => { const t0 = g.now; for (let k = 0; k < 6; k++) g.fx.comet(() => { if (!c.casting(id)) return null; const a = -(g.now - t0) * 17 + k * TAU / 6, r = 1.0 + 0.16 * (k % 3); return c.pos.clone().add(V(C(a) * r, 0.35 + k * 0.28 + 0.16 * S(a * 1.4), S(a) * r)); }, 0.17, [[col[0], '#ffffff', '#a02a78'], [col[2], '#ffffff', '#4a1a8a'], ['#ffd6ee', '#ffffff', col[0]]][k % 3], 0.34, life + 0.3); return { quiet: true, hit: (k, last) => { through(g, c, t, 1.7, (k % 2 ? 1 : -1) * 0.7, col[0], 0.28, 2.6, k % 2 ? 0.4 : -0.4); g.fx.star(t.center(), last ? 2.6 : 1.6, col, 0.14, 9, true); } }; },
  },
  'coda.si': {
    area: ({ g, c, col, k, at }) => { const q = at.clone().setY(at.y + 0.3); g.fx.ring(q, 0.6, 3 + k * 1.3, 0.55, k % 2 ? col[2] : col[0], UP, 0.14); g.fx.ring(q.clone().setY(at.y + 1.3), 0.5, 2.2 + k * 1.1, 0.5, k % 2 ? col[0] : col[2], UP, 0.1); if (k === 0) { const away = at.clone().sub(g.camPos()).setY(0).normalize(); for (let i = 0; i < 9; i++) { const a = Math.atan2(away.z, away.x) + ((i + 0.5) / 9 - 0.5) * 3.7, d = V(C(a), 0, S(a)), m = thing(g, 'note', i % 2 ? Object.assign([col[2], '#ffffff', col[0]], { hero: col.hero }) : col, 1.25, i > 1); play(g, m, 1.1, (time, dt, f) => { m.position.copy(at).addScaledVector(d, 1.4 + 6.5 * ease(f)).setY(at.y + 1.1 + (i % 3) * 0.5 + 0.35 * S(time * 9 + i)); m.lookAt(g.camPos()); m.rotateZ(0.3 * S(time * 8 + i)); m.scale.setScalar(1.25 * left(f, 0.25)); }, 0.12); } } },
  },

  // ───────── Vex: a core that hangs over them and takes in every loose piece of iron ─────────
  'vex.si': {
    fill: ({ g, col, R }) => { const core = thing(g, 'magnet', col, 1), out = [{ m: core, put: (time, at) => { core.scale.setScalar(3.0 * grow(time * 5)); core.position.copy(at).setY(3.5 + 0.12 * S(time * 5)); core.lookAt(g.camPos().setY(3.5)); core.rotateZ(Math.PI + 0.25 * S(time * 7)); } }]; let next = 0; out.push({ m: null, put: (time, at) => { if (time < next) return; next = time + 0.16; g.fx.ring(at.clone().setY(0.4 + ((time * 6) % 3) * 0.75), 3.0, 0.6, 0.42, (time * 6) % 2 < 1 ? '#e63946' : '#a8dadc', UP, 0.12); } });
      for (let i = 0; i < 10; i++) { const m = thing(g, 'gear', col, 0.55 + (i % 3) * 0.2, i > 1), ph = i / 10; out.push({ m, put: (time, at) => { const f = (time * 0.75 + ph) % 1, a = i * 2.4 + f * 5, r = room(g, at, V(C(a), 0, S(a)), (R * 0.72) * (1 - f) + 0.6, 3.6); m.position.copy(at).add(V(C(a) * r, 0.4 + 2.6 * f * f, S(a) * r)); m.rotation.set(time * 7 + i, time * 5, 0); } }); } return out; },
  },

  // ───────── Nami: out of a low mist, one short cut of water ─────────
  'nami.su': {
    come: ({ g, c, dir }) => puffs(g, c.pos.clone().addScaledVector(dir, 0.8).setY(0.3), Object.assign(['#cfe6f2', '#ffffff', '#7fa8c0'], { pale: true }), 5, 0.6, 0.9),
    blow: ({ g, c, t, col }) => { backcut(g, c, t, 2.0, -0.8, col[2], 0.3, 2.6); const at = t.center(); g.fx.burst(at, ['#dff6ff', col[0], col[2]], 18, 6, [0.4, 0.05], 0.45, 2); g.fx.star(at, 2.2, col, 0.14, 9, true); },
  },

  // ───────── Isa: one stroke of a brush as wide as a street, wet behind it ─────────
  'isa.su': {
    wave: ({ g, col, dir, p: from }) => { const m = g.fx.crescent(Object.assign(['#3a2a50', '#ef476f', '#0a0710'], { dark: true }), 8.4, 3.0), sd = sideOf(dir), P = Object.assign(['#5a3a7a', '#2c2140', '#0a0710'], { dark: true }), line = stroke(g, from.clone(), dir, 3.9, 2.2); m.rotation.y = yawOf(dir); let next = 0; return { m, put: (p, time, f) => { m.position.copy(p).setY(1.3); m.scale.setScalar(1 + f * 0.4); m.userData.age(f); line(p); if (time < next) return; next = time + 0.05; g.fx.burst(p.clone().addScaledVector(sd, rnd(2.5)).setY(0.6), P, 4, 5, [0.5, 0.06], 0.45, 3); } }; },
  },

  // ───────── Garo: the great star is a wall you can see, and a wheel you can see turn ─────────
  'garo.u': { mesh: ({ g, col, i }) => facing(g, 'shuriken', col, 1.7, i ? -20 : 20) },
  'garo.wo': { mesh: ({ g, col, i }) => facing(g, 'shuriken', col, 1.7, i ? -20 : 20) },
  'garo.su': {
    counter: ({ g, c, col, on }) => { const w = new THREE.Group(), m = thing(g, 'shuriken', col, 1), B = m.userData.bones; if (B && B.o) B.o.rotation.set(0, 0, 0); w.add(m); w.userData.fx = 1; g.scene.add(w); play(g, w, 0.92, (time, dt, f) => { w.visible = on(); const d = V(S(c.yaw), 0, C(c.yaw)), e = g.camPos().sub(c.center()).setY(0).normalize(), out = d.clone().multiplyScalar(0.75).addScaledVector(farOf(g, c.pos, d), 0.25), n = d.clone().addScaledVector(e, 0.95).normalize(); w.position.copy(c.center()).addScaledVector(out, 1.35); w.lookAt(w.position.clone().add(n)); m.rotation.set(0, 0, time * 15); w.scale.setScalar(2.5 * grow(0.2 + time * 8) * left(f, 0.12)); if (on() && Math.random() < 0.5) g.fx.embers(w.position.clone().add(V(rnd(1), rnd(1), rnd(1))), ['#ffffff', '#ffe2a0', '#ff9a30'], 1, 5); }); g.fx.ring(c.center(), 0.4, 2.2, 0.3, col[0], g.camDir(c.center()), 0.08); },
  },
  'garo.i': {
    wave: ({ g, col, dir }) => { const w = new THREE.Group(), m = thing(g, 'shuriken', col, 1), B = m.userData.bones; if (B && B.o) B.o.rotation.set(0, 0, 0); w.add(m); w.userData.fx = 1; g.scene.add(w); w.scale.setScalar(2.9); let next = 0; return { m: w, put: (p, time, f) => { const e = g.camPos().sub(p).setY(0).normalize(), sd = sideOf(dir); if (sd.dot(e) < 0) sd.negate(); w.position.copy(p).setY(1.3); w.lookAt(w.position.clone().add(sd.multiplyScalar(0.8).addScaledVector(e, 0.75)).add(V(0, 0.12, 0))); m.rotation.set(0, 0, -time * 22); w.scale.setScalar(2.9 * left(f, 0.1)); g.fx.embers(p.clone().setY(0.12), ['#ffffff', '#ffe2a0', '#ff9a30'], 3, 7); if (time < next) return; next = time + 0.05; g.fx.decal(p.clone().setY(0.02), 0.45, 0x15120f, 4, 0.6); g.fx.dust(p.clone().setY(0.1), 1, 1.2); } }; },
  },

  // ───────── Fenn: every bolt at once, in the instant his hands meet ─────────
  'fenn.su': {
    area: ({ g, c, col, k, at }) => { if (k) return; const e = g.camPos(), hue = col.hero.color, C1 = [hue, '#ffffff', '#5a3cc0']; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, r = i % 2 ? 2.5 : 4.4, p = at.clone().add(V(C(a) * r, 0, S(a) * r)); if (Math.hypot(p.x - e.x, p.z - e.z) < 4.8) continue; g.fx.bolt(p.clone().add(V(rnd(1.6), 12, rnd(1.6))), p, hue, 0.55, i % 2 ? 0.34 : 0.26, 2); g.fx.ring(p.clone().setY(0.12), 0.2, 1.5, 0.35, hue); g.fx.crack(p, 1.1); } g.fx.star(c.center().add(V(S(c.yaw) * 0.5, 0.35, C(c.yaw) * 0.5)), 3.4, C1, 0.2, 15); for (let i = 0; i < 3; i++) g.after(i * 0.05, () => g.fx.ring(at.clone().setY(at.y + 0.3 + i * 0.5), 0.6, 4.6 - i * 0.8, 0.4, hue, UP, 0.12)); },
  },

  // ───────── Mira: a hall of glasses round their back, and her own reflection left standing ─────────
  'mira.si': {
    strike: ({ g, c, t, col, i, n, last, at, fall }) => {
      const N = 5, T = 0.16 * n + 0.75, away = at.clone().sub(g.camPos()).setY(0).normalize(), a0 = Math.atan2(away.z, away.x), spot = (j) => { const a = a0 + (j - (N - 1) / 2) * 0.72, d = V(C(a), 0, S(a)); return [at.clone().addScaledVector(d, 2.9), d]; };
      if (i === 0) { HALL = []; for (let j = 0; j < N; j++) { const [p, d] = spot(j), m = thing(g, 'mirror', col, 0.01); HALL.push(m); play(g, m, T, (time, dt, f) => { const s = 3.1 * grow((time - Math.abs(j - 2) * 0.02) * 7); m.scale.setScalar(Math.max(0.001, s)); m.position.copy(p).setY(0.56 * s); stand(m, UP, d.clone().negate()); if (m.userData.tick) m.userData.tick(time); }); g.after(T - 0.03, () => g.fx.shards(p.clone().setY(1.6), 14, 1.0, 0xdaf4ff, col)); } }
      g.after(fall * 0.7, () => { const [p] = spot([0, 4, 1, 3][i % 4]), q = p.clone().setY(1.7), z = t.center(); g.fx.beamLine(q, z, '#22d3ee', 0.5, 0.34, '#bff4ff'); g.fx.star(q, 1.8, ['#ffffff', '#ffffff', '#22d3ee'], 0.16, 9); g.fx.star(z, last ? 3.2 : 2.0, ['#ffffff', '#ffffff', '#22d3ee'], 0.16, 11, true); g.fx.shards(z, last ? 14 : 5, 0.6, 0xdaf4ff, col); });
    },
  },
  'mira.su': {
    fill: ({ g, c, t, col, at, dur }) => { const d = c.dirTo(t.pos), far = farOf(g, c.pos, d), cm = toCam(g, at), p = at.clone().addScaledVector(d, 1.7).addScaledVector(far, 2.3), gl = thing(g, 'mirror', col, 0.01), her = copy(g, c.hero, 'a2s', ['#bfe8ff', '#ffffff', '#22d3ee'], p, yawOf(d)), out = []; lit(her, 0.35); let broke = false; const TB = Math.max(1.4, dur - 0.5);
      out.push({ m: gl, put: (time) => { const s = 2.9 * grow(time * 5); if (time > TB && !broke) { broke = true; gl.visible = false; her.visible = false; g.fx.shards(p.clone().setY(1.3), 34, 1.2, 0xdaf4ff, col); g.fx.star(p.clone().setY(1.2), 4, ['#ffffff', '#ffffff', col[0]], 0.2, 13); } gl.scale.setScalar(Math.max(0.001, s)); gl.position.copy(p).setY(0.56 * s); stand(gl, UP, cm); if (gl.userData.tick) gl.userData.tick(time); } }, { m: her, put: (time) => { see(her, 0.9); const k = grow((time - 0.15) * 2.6); her.position.copy(p).addScaledVector(cm, 0.1 + 0.95 * k).addScaledVector(far, 0.25 * k); } });
      for (let i = 0; i < 7; i++) { const m = thing(g, 'mirror', Object.assign([...col], { hero: col.hero, name: 'kaleido' }), 0.6, true), a0 = i * 0.9; out.push({ m, put: (time, q) => { const a = a0 + time * 3, r = room(g, q, V(C(a), 0, S(a)), 2.5, 3.8); m.position.copy(q).add(V(C(a) * r, 0.8 + 0.5 * S(a * 2), S(a) * r)); m.rotation.set(time * 2, -a, time * 3); } }); } return out; },
  },

  // ───────── Kael: one totem planted in the floor, and what comes near it is struck from its top ─────────
  'kael.su': {
    fill: ({ g, c, t, col, R, at }) => {
      const d = c.dirTo(t.pos), foot = at.clone().addScaledVector(d, 1.5).addScaledVector(farOf(g, c.pos, d), 1.7).setY(0), cm = toCam(g, foot), s = 3.0, m = thing(g, 'lantern', col, s), top = foot.clone().setY(s * 0.86); let next = 0.3, stroke = 9, arc = 0, to = null; stand(m, UP, cm.clone().addScaledVector(d, 0.35)); g.fx.crack(foot, 2.6, 9);
      return [{ m, put: (time) => {
        const k = grow(time * 6); m.position.copy(foot).setY(s * (0.42 - 0.95 * (1 - k))); if (m.userData.tick) m.userData.tick(time); if (k < 0.9) { g.fx.dust(foot, 1, 1.4); return; }
        if (time >= next) { next += 0.5; stroke = 0; to = null; } if (time > arc) { arc = time + 0.09; g.fx.bolt(top.clone().add(V(rnd(0.5), rnd(0.2), rnd(0.5))), top.clone().add(V(rnd(0.9), 0.3 + rnd(0.5), rnd(0.9))), col[0], 0.1, 0.1, 0); }
        if (stroke < 3 && time >= next - 0.5 + stroke * 0.14) { const hot = flat(t.pos).distanceTo(flat(c.pos)) < R && t.pos.y < 3.6, q = hot ? t.center() : (to ||= foot.clone().addScaledVector(d, 2 + Math.random() * 2).add(V(rnd(2.5), 0.05, rnd(2.5)))); g.fx.bolt(top.clone(), q, col[0], 0.2, stroke ? 0.2 : 0.34, stroke ? 1 : 3); if (!stroke) { g.fx.star(top, 1.9, col, 0.16, 9); g.fx.star(q, 1.9, col, 0.16, 9, true); if (hot) g.fx.ring(t.pos.clone().setY(0.1), 0.3, 1.8, 0.3, col[0]); } stroke++; }
      } }];
    },
  },
  // ───────── Dyna: three mines thrown out on the floor, and one after the other goes off under whoever is near ─────────
  'dyna.su': {
    fill: ({ g, c, t, col, R, at }) => {
      const d = c.dirTo(t.pos), far = farOf(g, c.pos, d), out = []; let next = 0.3, n = 0;
      [[2.9, -0.7], [3.9, 1.7], [1.5, 2.5]].forEach(([a, b], i) => { const m = thing(g, 'bomb', col, 1.45, i > 0), q = at.clone().addScaledVector(d, a).addScaledVector(far, b).setY(0.24); let beep = 0.35 + i * 0.12; out.push({ m, put: (time) => { const f = clamp(time * 3.6 - i * 0.12), hop = m.userData.hop !== undefined ? Math.max(0, 0.5 * S(Math.min(1, (time - m.userData.hop) * 5) * Math.PI)) : 0; m.position.copy(at).addScaledVector(d, 0.6).setY(1.1).lerp(q, f); m.position.y += 1.5 * S(f * Math.PI) + hop; m.rotation.set(0, f * 7, 0); if (m.userData.tick) m.userData.tick(time); if (f >= 1 && time > beep) { beep = time + 0.45; g.fx.ring(q.clone().setY(0.1), 0.25, 1.5, 0.3, '#ff3b30', UP, 0.14); } } }); });
      out.push({ m: null, put: (time) => { if (time < next) return; next += 0.5; if (!(flat(t.pos).distanceTo(flat(c.pos)) < R && t.pos.y < 3.6)) return; out[n++ % 3].m.userData.hop = time; const p = t.pos.clone(); g.fx.puffball(p.clone().setY(p.y + 0.5), 0.8, ['#ffb030', '#ffe0a0', '#ff5a10'], 0.42, 1.4, 4, { kind: 'blob', fire: true }); g.fx.shards(p, 6, 0.9, 0x6a5a4a, col, true); g.fx.dust(p, 3, 1.6); } }); return out;
    },
  },
  // ───────── Moro: his shadow runs out over the floor, and two hands of it have hold of whoever stands there ─────────
  'moro.i': {
    fill: ({ g, c, t, col, R, at }) => {
      const D = Object.assign(['#3b2a5e', '#241a3c', '#07050c'], { dark: true }), q = mesh(GEO.quad(), mat('pool', D, { b: 0.5 }), 2), a0 = Math.atan2(-toCam(g, at).z, -toCam(g, at).x), out = [{ m: q, put: (time, p) => { q.position.copy(p).setY(0.05); q.scale.setScalar(R * 0.92 * grow(time * 3.2) + 0.01); } }]; q.rotation.x = -Math.PI / 2; q.userData.fx = 1; g.scene.add(q);
      for (let i = 0; i < 7; i++) { const a = a0 + (i - 3) * 0.58, u = V(C(a), 0, S(a)), r = 2.7 + (i % 2) * 2.3, s = 1.7 + (i % 3) * 0.45, m = thing(g, 'palm', col, s, i > 1), per = 1.7, ph = i * 0.41; out.push({ m, put: (time, p) => { const f = ((time + ph) % per) / per, up = f < 0.15 ? f / 0.15 : f > 0.8 ? (1 - f) / 0.2 : 1; stand(m, UP.clone().addScaledVector(u, -0.35), u.clone().negate()); m.position.copy(p).addScaledVector(u, r).setY(s * (-0.62 + 1.04 * Math.max(0, up)) + 0.06 * S(time * 9 + i)); } }); }
      for (const w of [-1, 1]) { const s = 2.2, m = thing(g, 'palm', col, s, w > 0); let k = 0; out.push({ m, put: (time) => { const p = t.pos, cm = toCam(g, p), sd = V(-cm.z, 0, cm.x).multiplyScalar(w), on = flat(p).distanceTo(flat(c.pos)) < R && p.y < 1.5 && time > 0.12; k += ((on ? 1 : 0) - k) * 0.3; const grip = 0.13 * Math.abs(S(time * 6.3)); stand(m, UP.clone().addScaledVector(sd, -0.42), sd.clone().negate().addScaledVector(cm, 0.25)); m.position.copy(p).addScaledVector(sd, 1.0 - grip).addScaledVector(cm, -0.3).setY(p.y + s * (0.36 - 0.95 * (1 - k))); m.visible = k > 0.03; } }); }
      return out;
    },
  },
  // ───────── Vega: a black star comes down over the place and everything under it weighs ten times as much ─────────
  'vega.su': {
    area: ({ g, c, t, col, k, at }) => {
      if (k) return; const cm = toCam(g, at), mid = at.clone().lerp(t.pos, 0.6).setY(0), e = g.camPos(), hole = thing(g, 'blackhole', col, 0.01), away = mid.clone().addScaledVector(cm, -2.8);
      play(g, hole, 0.95, (time, dt, f) => { hole.scale.setScalar(Math.max(0.01, 2.5 * grow(time * 8) * left(f, 0.2))); hole.position.copy(away).setY(4.6 - 1.7 * grow(time * 5)); if (hole.userData.tick) hole.userData.tick(time); }, 0.09);
      for (let i = 0; i < 6; i++) { const go = () => { const p = t.pos.clone(); g.fx.ring(p.setY(p.y + 3.3 - i * 0.58), 2.5 - i * 0.06, 1.75, 0.36, i % 2 ? '#ffffff' : col[0], UP, 0.1); }; if (i) g.after(i * 0.03, go); else go(); }      // the weight coming down on them, ring under ring
      for (const [r, n, h] of [[3.0, 10, 0.75], [4.6, 13, 1.15]]) for (let i = 0; i < n; i++) { const a = (i + (n % 2) * 0.5) / n * TAU, u = V(C(a), 0, S(a)), p = mid.clone().addScaledVector(u, r); if (Math.hypot(p.x - e.x, p.z - e.z) < 4.6) continue; const m = g.fx.column(p, h * (0.8 + Math.random() * 0.4), 0.55, col[0], 0.95, 'box', 0x5a5266); m.rotation.set(-u.z * 0.5, a, u.x * 0.5, 'XZY'); }      // the floor sinks: its slabs lean in, where a blast makes them lean out
      for (let i = 0; i < 3; i++) g.after(i * 0.09, () => g.fx.ring(mid.clone().setY(0.12), 6.4 - i * 1.2, 0.8, 0.4, col[0], UP, 0.12)); g.fx.crack(mid, 6, 12); g.fx.star(t.center(), 2.6, col, 0.15, 11, true);
    },
  },
  // ───────── Tor: the shield goes in edge past the lens, so that it is seen who it struck ─────────
  'tor.su': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, met }) => { const far = farOf(g, c.pos, dir), m = thing(g, 'shield', col, 0.01); let t1 = null; play(g, m, life + 0.16, (time, dt, f) => { if (met() && t1 === null) t1 = time; const k = t1 === null ? 0 : 0.6 + 0.4 * grow((time - t1) * 9); if (t1 === null) m.position.copy(c.pos).addScaledVector(dir, 1.2).addScaledVector(far, 0.4); else m.position.copy(t.pos).addScaledVector(dir, -0.2 + 0.5 * k).addScaledVector(far, 0.25 + 0.75 * k); m.position.y = c.pos.y + 1.0; stand(m, UP, dir.clone().addScaledVector(far, -1.1 * k)); m.scale.setScalar(2.1 * grow(0.35 + time * 8) * left(f, 0.2)); });
      return { quiet: true, meet: () => { const p = t.center(); g.fx.star(p, 3.4, ['#ffffff', '#ffffff', col[0]], 0.17, 13, true); for (let i = 0; i < 3; i++) g.fx.ring(p.clone().addScaledVector(dir, 0.3 + i * 0.6), 0.3, 1.3 + i * 0.5, 0.34, col[0], dir, 0.12); g.fx.embers(p, ['#ffffff', '#ffe2a0', '#ff9a30'], 16, 9); g.fx.dust(t.pos, 6, 1.6); } }; },
  },
  // ───────── thrown things turned to the lens, or as large as what they are called ─────────
  'tessa.u': {      // the watch flies open and stops on them: its hands stand still, and so do they
    mesh: ({ g, t, col }) => { const w = facing(g, 'clock', col, 1.45, 7, 0.35); w.userData.ghost = (p, hit) => { if (!hit) return; const m = thing(g, 'clock', col, 2.0); play(g, m, 0.75, (time, dt, f) => { const cm = toCam(g, t.pos), sd = sideOf(cm); m.position.copy(t.center()).addScaledVector(cm, -0.75).add(V(0, 0.35, 0)); m.lookAt(m.position.clone().add(cm).addScaledVector(sd, 0.12)); m.scale.setScalar(2.3 * grow(0.5 + time * 9) * left(f, 0.2)); }, 0.03); g.fx.star(t.center(), 2.4, col, 0.15, 9, true); for (let i = 0; i < 2; i++) g.fx.ring(t.center(), 0.5, 2.0 + i * 0.7, 0.4, col[0], toCam(g, t.pos), 0.1); g.fx.shards(t.center(), 6, 0.5, 0xffe08a, col); }; return w; },
  },
  'kiri.u': { mesh: ({ g, col, i }) => facing(g, 'shuriken', col, 1.5, i % 2 ? -18 : 18, 0.5) },
  'ferra.u': { mesh: ({ g, col, i }) => facing(g, 'disc', col, 1.9, i ? -26 : 26, 0.35) },
  'kestra.u': { mesh: ({ g, col }) => thing(g, 'fireball', col, 1.2) },
  'elixa.u': {      // red burns, blue freezes
    mesh: ({ g, col }) => thing(g, 'flask', col, 2.1), fly: ({ g, t, pm }) => { struck(g, pm, (p) => { glass(g, p, ['#ff5a2a', '#ffe0a0', '#a01808'], '#ffb0a0'); g.fx.puffball(p, 1.5, ['#ff5a2a', '#ffe0a0', '#a01808'], 0.5, 1.6, 5, { kind: 'blob', fire: true }); g.fx.column(t.pos.clone().setY(0), 3.4, 1.0, '#ff5a2a', 0.8, 'cyl', 0, { flow: 'flame', open: true }); g.fx.embers(p, ['#ffe0a0', '#ff8a3a', '#e02a1a'], 22, 8); g.fx.decal(t.pos.clone().setY(0.03), 1.6, 0x5a1208, 3, 0.7); }); return false; },
  },
  'elixa.su': {
    mesh: ({ g, col }) => thing(g, 'flask', col, 2.1), fly: ({ g, t, pm }) => { struck(g, pm, (p) => { glass(g, p, ['#6ac0ff', '#ffffff', '#1848b0'], '#cfeaff'); const cm = toCam(g, t.pos); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3, o = V(C(a), 0, S(a)), nr = o.dot(cm) > 0.2, m = g.fx.column(t.pos.clone().addScaledVector(o, 0.95).setY(0), nr ? 0.5 : 1.2 + (i % 3) * 0.55, nr ? 0.2 : 0.3, '#7fc8ff', 1.0, 'cone', 0xbfe8ff); m.rotation.set(o.z * 0.35, a, -o.x * 0.35, 'XZY'); } g.fx.embers(p, ['#ffffff', '#cfeeff', '#6ab8ff'], 24, 6); g.fx.ring(t.pos.clone().setY(0.1), 0.3, 2.6, 0.4, '#9fdcff'); }); return false; },
  },
  'vesna.u': { mesh: ({ g, col }) => wrap(g, 'needle', col, 2.3, 2.3, 3.4) },

  // ───────── Tarn: a cone of wind on one foot; a hundred of him; thin lines from side to side ─────────
  'tarn.u': {      // the air wound round the foot that goes in, and only the foot
    streak: true,
    rush: ({ g, c, t, dir, life }) => { const m = mesh(GEO.breath(), mat('twist', AIR, { a: 1.1, op: 0.95, b: 1.1 }), 3), q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().negate()), foot = () => { const b = c.fig.b; if (!b || !b.foot_r) return c.center(); const l = b.foot_l.getWorldPosition(V()), r = b.foot_r.getWorldPosition(V()); return l.dot(dir) > r.dot(dir) ? l : r; }; m.userData.fx = 1; g.scene.add(m); play(g, m, life + 0.12, (time, dt, f) => { m.quaternion.copy(q); m.rotateY(time * 14); m.position.copy(foot()).addScaledVector(dir, 0.35); m.scale.set(0.42, 1.25 * grow(0.3 + time * 6), 0.42); m.material.userData.age(clamp((f - 0.6) / 0.4)); }); return { quiet: true, meet: () => { const p = t.center(); g.fx.star(p, 3, AIR, 0.17, 13, true); for (let i = 0; i < 3; i++) g.fx.ring(p.clone().addScaledVector(dir, 0.2 + i * 0.7), 0.3, 1.2 + i * 0.55, 0.34, AIR[0], dir, 0.12); g.fx.dust(t.pos, 6, 1.6); } }; },
  },
  'tarn.i': {
    streak: true,
    rush: ({ g, c, t, col, dir, life, dur }) => { const sd = sideOf(dir), pose = ['a3s', 'fkick', 'rhs', 'a4s']; return { quiet: true, meet: () => { const T = Math.max(0.5, life - dur + 0.12); for (let i = 0; i < 4; i++) { const m = copy(g, c.hero, pose[i], AIR, null, yawOf(dir)); lit(m, 0.3); const s = [1, -1, 1, -1][i], out = [0.85, 0.85, 1.6, 0.2][i], bk = [0, 0.1, 0.55, 0.9][i]; g.each(T, (time, dt, f) => { m.position.copy(c.pos).addScaledVector(sd, s * out).addScaledVector(dir, -bk + 0.28 * Math.abs(S(time * 21 + i * 1.6))); see(m, 0.7 * left(f, 0.25)); }, () => g.scene.remove(m)); m.position.copy(c.pos).addScaledVector(sd, s * out).addScaledVector(dir, -bk); see(m, 0.7); } }, hit: (k, last) => { const p = t.center().add(V(0, [0.4, -0.2, 0.1, 0.55, -0.4][k % 5], 0)).addScaledVector(sd, [0.2, -0.25, 0, 0.3, -0.1][k % 5]); for (let j = 0; j < 3; j++) { const o = V(0, (j - 1) * 0.13, 0); ink(g, c.center().add(o).addScaledVector(sd, [0.2, -0.25, 0, 0.3, -0.1][k % 5] * 2), p.clone().add(o).addScaledVector(dir, 0.6), AIR, 0.05, 0.2); } g.fx.star(p, last ? 3 : 1.4, AIR, 0.13, 9, true); if (last) g.fx.ring(p, 0.4, 2.8, 0.34, col[2], dir, 0.12); } }; },
  },
  'tarn.si': { blow: ({ g, c, t, k, last }) => { kickMark(g, c, t, AIR, c.dirTo(t.pos).multiplyScalar(k % 2 ? -1 : 1), last, 0.05); if (last) g.fx.column(t.pos.clone().setY(0), 4.2, 0.8, AIR[0], 0.55, 'cyl', 0, { flow: 'wind' }); } },

  // ───────── Dune: a hole that walks, and a dune the size of a house ─────────
  'dune.i': {
    wave: ({ g, col, dir }) => { const G = new THREE.Group(), sand = ['#d2a25e', '#f0d59a', '#7a5628'], a = mesh(GEO.quad(), mat('pool', sand, { b: 1.2, a: 1.4 }), 2), b = mesh(GEO.wall(), mat('twist', sand, { a: 1, op: 0.95 }), 3); a.rotation.x = -Math.PI / 2; G.add(a, b); G.userData.fx = 1; g.scene.add(G); let next = 0; return { m: G, put: (p, time, f) => { const k = grow(0.4 + time * 6) * left(f, 0.2); G.position.copy(p).setY(0.05); a.scale.setScalar(3.1 * k); a.rotation.z = -time * 9; b.scale.set(1.9 * k, 0.75 * k, 1.9 * k); b.rotation.y = -time * 12; if (time < next) return; next = time + 0.05; g.fx.dust(p.clone().add(V(rnd(1.8), 0.1, rnd(1.8))), 1, 1.5); g.fx.burst(p.clone().add(V(rnd(1.4), 0.3, rnd(1.4))), sand, 4, 5, [0.2, 0.05], 0.5, 4); } }; },
  },
  'dune.si': {
    wave: ({ g, col, dir }) => { const m = thing(g, 'dune', col, 1); m.rotation.y = yawOf(dir); const sd = sideOf(dir), sand = ['#d2a25e', '#f0d59a', '#7a5628']; let next = 0; return { m, put: (p, time, f) => { const k = grow(0.35 + time * 5) * left(f, 0.25); m.position.copy(p).addScaledVector(dir, -0.9).setY(-0.1); m.scale.set(5.2 * k, 4.9 * k * (1 + 0.05 * S(time * 12)), 4.4 * k); if (time < next) return; next = time + 0.05; for (const x of [-3.4, -1.2, 1.2, 3.4]) g.fx.dust(p.clone().addScaledVector(sd, x).addScaledVector(dir, 1.2).setY(0.2), 1, 1.8); g.fx.burst(p.clone().addScaledVector(sd, rnd(3.5)).setY(2.6 * k), sand, 5, 5, [0.2, 0.05], 0.55, 2); } }; },
  },

  // ───────── Maren: a low sea that runs out, with nothing standing on it ─────────
  'maren.i': {
    wave: ({ g, col, dir, k }) => { const m = g.fx.crescent(col[0], 8.6 + k, 2.3, true), sd = sideOf(dir); m.rotation.y = yawOf(dir); let next = 0; return { m, put: (p, time, f) => { m.position.copy(p).setY(m.userData.face ? 1.0 : 0.9); m.scale.setScalar(1 + f * 0.4); if (m.userData.face) m.userData.face(); if (m.userData.age) m.userData.age(f); if (time < next) return; next = time + 0.05; g.fx.burst(p.clone().addScaledVector(sd, rnd(3)).setY(0.7), ['#dff6ff', col[0], col[2]], 5, 5, [0.4, 0.05], 0.45, 3); g.fx.column(p.clone().addScaledVector(sd, rnd(2.5)).addScaledVector(dir, -1).setY(0), 0.8 + Math.random() * 0.5, 0.4, col[2], 0.4, 'cyl', 0, { flow: 'water' }); } }; },
  },

  // ───────── the thing a skill is named after, seen whole at the moment it strikes ─────────
  'hex.u': {      // the skull does not burst on them: it goes by, turns round at their shoulder and snaps
    mesh: ({ g, t, col }) => flies(g, 'skull', col, 1.7, (m, p, hit, d) => { if (!hit) { g.scene.remove(m); g.fx.shards(p, 10, 0.5, 0xe8e0d0, col); return; } const cm = toCam(g, t.pos), far = farOf(g, t.center(), d), a = p.clone(), to = cm.clone().multiplyScalar(0.7).addScaledVector(far, -0.7).add(V(0, -0.12, 0)); play(g, m, 0.7, (time, dt, f) => { const k = grow(time * 7); m.position.copy(a).lerp(t.center().addScaledVector(far, 0.95).addScaledVector(cm, -0.25).add(V(0, 0.7 + 0.06 * S(time * 9), 0)), k); m.lookAt(m.position.clone().add(to)); if (m.userData.tick) m.userData.tick(0.3 + time * 3); m.scale.setScalar(1.7 * (1 + 0.2 * k) * left(f, 0.2)); }, 0.02); }),
  },
  'sable.u': {      // the kunai is steel: it sticks in them, and the charge on it runs down into the floor
    mesh: ({ g, t, col }) => flies(g, 'dart', col, 2.6, (m, p, hit, d) => { if (!hit) { g.scene.remove(m); return; } const o = p.clone().sub(t.pos), q0 = m.quaternion.clone(), cm = toCam(g, t.pos); play(g, m, 0.62, (time, dt, f) => { m.position.copy(t.pos).add(o).addScaledVector(d, -0.55).addScaledVector(cm, 0.18); m.quaternion.copy(q0); m.scale.setScalar(2.6 * left(f, 0.15)); }, 0.02); for (let i = 0; i < 6; i++) g.after(i * 0.07, () => { const a = i * 1.7, b = m.position.clone(); g.fx.bolt(b, t.pos.clone().add(V(C(a) * 1.5, 0.05, S(a) * 1.5)), col[0], 0.09, 0.2, 1); g.fx.bolt(b, b.clone().add(V(rnd(1.3), rnd(0.9), rnd(1.3))), col[0], 0.06, 0.16, 0); }); g.fx.star(p, 2, col, 0.14, 9, true); }),
    fly: ({ g, pm, col }) => { g.fx.comet(() => (pm.parent ? pm.position.clone() : null), 0.14, col, 0.14, 1.4); return true; },
  },
  'pyra.i': {      // the sun itself comes up behind them, and three loops of its fire stand out from the rim
    mesh: ({ g, t, col }) => flies(g, 'sun', col, 1.5, (m, p, hit) => { const bk = toCam(g, t.pos).negate(), sd = V(-bk.z, 0, bk.x), q = () => (hit ? t.center() : p).clone().addScaledVector(bk, 1.1).add(V(0, 0.5, 0)), t0 = g.now, T = 0.8; play(g, m, T, (time, dt, f) => { m.position.copy(q()); m.lookAt(g.camPos()); m.rotateZ(time * 1.6); m.scale.setScalar((1.5 + 2.7 * grow(time * 6)) * left(f, 0.22)); }, 0.02); for (let i = 0; i < 3; i++) g.fx.comet(() => { const f = (g.now - t0) / T; if (f > 0.8) return null; const a = i * TAU / 3 + f * 6, r = 1.55 + 0.75 * S(f * 9 + i * 2); return q().addScaledVector(sd, C(a) * r).add(V(0, S(a) * r, 0)); }, 0.26, ['#ff9a2a', '#ffe08a', '#d8260a'], 0.24, 1); g.fx.embers(p, ['#fff2c0', '#ffc050', '#ff6a1a'], 26, 9); }),
  },
  'kestra.si': {      // the phoenix rises at her back with its wings open, wider than the two of them; the fire is only under its feet
    rise: ({ g, c, t, col, dir }) => { const m = thing(g, 'bird', col, 3.6); m.userData.whole = true; play(g, m, 0.95, (time, dt, f) => { const cm = toCam(g, c.pos); m.position.copy(c.pos).addScaledVector(cm, -1.3).addScaledVector(dir, 0.5).setY(c.pos.y + 2.3); aim(m, UP.clone().addScaledVector(dir, 0.35), cm); if (m.userData.tick) m.userData.tick(0.05 + 0.035 * S(time * 8)); m.scale.setScalar(3.6 * grow(0.4 + time * 6) * left(f, 0.2)); }); g.fx.column(c.pos.clone().setY(0), 1.7, 0.6, col[0], 0.45, 'cyl', 0, { open: true }); return { hit: (k, last) => { const p = t.center(); g.fx.star(p, last ? 3 : 1.8, col, 0.15, 11, true); if (last) { g.fx.ring(p, 0.4, 2.4, 0.34, col[0], dir, 0.14); g.fx.burst(p, ['#ffe08a', '#ff8a2a', '#c8200a'], 20, 8, [0.3, 0.05], 0.5, 2); } } }; },
  },
  'hollis.u': {      // a hand of rock taller than he is goes past them on the far side
    mesh: ({ g, col }) => flies(g, 'palm', col, 2.7, (m, p, hit, d) => { const far = farOf(g, p, d), q0 = m.quaternion.clone(), b = p.clone(); play(g, m, 0.55, (time, dt, f) => { m.position.copy(b).addScaledVector(d, 0.6 * grow(time * 7)).addScaledVector(far, 0.75 * grow(time * 9)).setY(b.y - 0.05); m.quaternion.copy(q0); m.scale.setScalar(2.7 * left(f, 0.25)); }, 0.02); g.fx.shards(p, 14, 0.9, ROCK, col, true); g.fx.dust(p.clone().setY(0.1), 8, 2); }),
  },
  'brakk.u': {      // twice as wide as whoever throws it; it stops against them for a moment and then it is rubble
    mesh: ({ g, col }) => flies(g, 'boulder', col, 3.2, (m, p, hit, d) => { const far = farOf(g, p, d), b = p.clone(), q0 = m.quaternion.clone(); let out = false; play(g, m, 0.36, (time, dt, f) => { m.position.copy(b).addScaledVector(d, -0.45 + 0.2 * grow(time * 9)).addScaledVector(far, 0.7).add(V(0, 0.2, 0)); m.quaternion.copy(q0); m.scale.setScalar(3.2); if (f >= 0.86 && !out) { out = true; g.fx.shards(m.position.clone(), 22, 1.6, ROCK, col, true); g.fx.dust(m.position.clone().setY(0.2), 14, 2.6); } }, 0.02); }),
  },
  'slick.u': {      // it lands on them, looks round, pleased with itself, and slides down
    mesh: ({ g, t, col }) => flies(g, 'slime', col, 1.5, (m, p, hit, d) => { const b = p.clone(); play(g, m, 0.72, (time, dt, f) => { const w = 0.16 * S(time * 34) * Math.exp(-time * 6), cm = toCam(g, t.pos); m.position.copy(hit ? t.center() : b).addScaledVector(d, -0.3).add(V(0, 0.42 - 0.75 * time, 0)); m.lookAt(m.position.clone().add(cm).addScaledVector(d, -0.3)); m.scale.set(1.75 * (1 + w), 1.35 * (1 - w), 1.35).multiplyScalar(left(f, 0.2)); }, 0.02); g.fx.burst(p, col, 16, 8, [0.3, 0.05], 0.5, 2); g.fx.decal(t.pos.clone().setY(0.03), 1.4, 0x3fae76, 3, 0.7); }),
  },
  'slick.si': {      // each half is a whole one again: they come hopping, bump into them from both sides and grin
    summon: ({ g, c, t, col }) => ({ mesh: (i) => flies(g, 'slime', col, 1.25, (m) => { const d = c.dirTo(t.pos), sd = sideOf(d), k = i % 2 ? 1 : -1, foot = t.pos.clone().setY(0).addScaledVector(sd, k * 0.95).addScaledVector(d, -0.15 + (i >> 1) * 0.5); play(g, m, 0.8, (time, dt, f) => { const h = Math.abs(S(time * 11)), cm = toCam(g, t.pos); m.position.copy(foot).addScaledVector(sd, -k * 0.25 * h).setY(0.42 + 0.75 * h); m.lookAt(m.position.clone().add(cm).addScaledVector(sd, -k * 0.5)); const w = 0.22 * (0.5 - h); m.scale.set(1.25 * (1 + w), 1.25 * (1 - w), 1.25 * (1 + w)).multiplyScalar(left(f, 0.2)); }, 0.02); g.fx.burst(foot.clone().setY(0.4), col, 8, 5, [0.25, 0.05], 0.4, 1.5); }) }),
  },
  'ume.u': {      // puffballs: they come up, swell and let go of their spores one after another as long as the field lasts
    fill: ({ g }) => Array.from({ length: 11 }, (_, i) => { const a = i * 2.4 + 0.5, r = 1.9 + (i % 4) * 1.3, m = mushroom(), s = 1.15 + (i % 3) * 0.45, ph = i * 0.31; let n0 = -1; g.scene.add(m); return { m, put: (time, at) => { const q = (time + ph) / 1.2, f = q % 1, n = Math.floor(q), sw = f > 0.72 ? 1 + 0.4 * S((f - 0.72) / 0.28 * Math.PI) : 1 + 0.05 * S(time * 5 + i), D = room(g, at, V(C(a), 0, S(a)), r, 3.4); m.position.copy(at).add(V(C(a) * D, 0, S(a) * D)); m.scale.setScalar(Math.max(0.01, s * grow((time + 0.12 - i * 0.02) * 5))); m.userData.cap.scale.set(sw, 2 - sw, sw); m.rotation.y = a; if (n !== n0) { if (n0 >= 0) { const p = m.position.clone().setY(0.75 * s); g.fx.embers(p, ['#e4ff9a', '#b8e04a', '#7aa820'], 14, 3); g.fx.puffball(p.setY(1.0 * s), 0.36, ['#cfe88a', '#f0ffc4', '#6f8f2a'], 0.9, 0.7, 2, { kind: 'puff' }); } n0 = n; } } }; }),
  },
  'dune.u': {      // one lance of sand, longer than the two of them: it leaves the floor three strides before them and stands out past their shoulder
    pillar: ({ g, c, t, col, at, i, m, to }) => { if (i !== m - 4) { if (i < m - 4) g.fx.dust(at, 4, 1.4); return true; } const d = c.dirTo(t.pos), far = farOf(g, to, d), up = d.clone().multiplyScalar(0.8).add(V(0, 0.6, 0)).normalize(), L = 6.4, w = new THREE.Group(), n = thing(g, 'sandspike', col, 1), foot = to.clone().addScaledVector(d, -3.4).addScaledVector(far, 0.55).setY(-0.5); w.userData.whole = true; w.userData.fx = 1; n.position.set(0, 0, 0); n.scale.set(0.62, 1, 0.62); w.add(n); g.scene.add(w); stand(w, up, toCam(g, foot)); w.scale.setScalar(L); play(g, w, 1.1, (time, dt, f) => { w.position.copy(foot).addScaledVector(up, L * (-0.45 + 0.95 * grow(time * 7) * (f > 0.84 ? (1 - f) / 0.16 : 1))); }, 0.05); const q = foot.clone().addScaledVector(d, 0.7).setY(0.1); g.fx.shards(q, 14, 0.7, 0xd0a868, SANDS, true); g.fx.dust(q, 10, 1.8); g.fx.crack(q, 2.2); for (let k = 0; k < 5; k++) { const a = k * 1.257; g.fx.puffball(q.clone().add(V(C(a) * 0.8, 0.15, S(a) * 0.8)), 0.42, SANDS, 0.7, 0.5, 1, { kind: 'puff' }); } return true; },
  },
  'tarek.u': {      // it is a lash: a wave runs down the chain to the hook. (Hook Pull is the same chain drawn tight)
    fly: ({ g, c, t, pm, dir, col }) => { const end = pm.position.clone(), sd = farOf(g, end, dir), t0 = g.now; let t1 = 0; links(g, 1.8, () => { if (pm.parent) end.copy(pm.position); else { t1 ||= g.now; if (g.now - t1 > 0.45) return [null]; end.copy(t.center()); } return [c.fig.hand(), end]; }, 'chain', col, 1.2, (p, f, L) => { const w = S(f * Math.PI) * Math.min(1, L * 0.15), ph = (g.now - t0) * 15; p.addScaledVector(sd, w * S(f * 6 - ph)); p.y += 0.25 * w + w * 0.85 * C(f * 6 - ph); }); return true; },
  },
  'tarek.su': {
    pull: ({ g, c, t, col }) => { const d = c.dirTo(t.pos); links(g, 0.85, () => [c.fig.hand(), t.center().addScaledVector(d, 0.1)], 'chain', col, 1.9); g.fx.star(t.center(), 2.6, ['#ffffff', '#ffe2a0', '#ff9a30'], 0.16, 11, true); for (let i = 0; i < 3; i++) { const o = V(0, (i - 1) * 0.3, 0); ink(g, t.center().add(o).addScaledVector(d, 1.5), t.center().add(o).addScaledVector(d, -0.4), AIR, 0.06, 0.3); } },
  },
  'mira.i': {      // a glass prism stands in the air before her: one white ray goes in, and it comes out as a fan of colours
    beam: ({ g, t, a, dir, dur }) => {
      const P = a.clone().addScaledVector(dir, 2.0).add(V(0, 0.15, 0)), cm = toCam(g, P), G = new THREE.Group(), body = part(kept('prism', () => new THREE.CylinderGeometry(0.72, 0.72, 0.55, 3)), '#a9cdf2', 1.06), face = new THREE.Mesh(kept('pane', () => new THREE.CylinderGeometry(0.5, 0.5, 0.6, 3)), kept('panem', () => new THREE.MeshToonMaterial({ color: '#eaf5ff' }))); G.add(body, face); G.userData.fx = 1; g.scene.add(G); stand(G, cm, UP); G.position.copy(P); const q0 = G.quaternion.clone();
      play(g, G, dur + 0.25, (time, dt, f) => { G.quaternion.copy(q0); G.rotateY(0.12 * S(time * 3)); G.scale.setScalar(Math.max(0.01, grow(0.4 + time * 8) * left(f, 0.15))); });
      g.fx.beamLine(a, P, '#dfeaff', 0.5, dur, '#ffffff'); const D = t.center().sub(P), L = D.length(), far = farOf(g, P, dir);
      RAYS.forEach((h, i) => { const k = 2.5 - i, e = t.center().add(V(0, k * 0.34, 0)).addScaledVector(far, 0.15 * k), w = e.sub(P).normalize(); g.fx.beamLine(P.clone().addScaledVector(w, 0.35), P.clone().addScaledVector(w, L + 7), h, 0.5, dur, h, { bare: true }); });
      g.fx.star(P, 2.6, ['#ffffff', '#eaf2ff', '#8fb4ff'], 0.25, 13);
    },
  },
  'pell.su': {      // a poison mist: soft, knee high, thickest at the edge, creeping round; now and then a bubble of it rises and bursts
    fill: ({ g, R }) => { const m = new THREE.Group(); let next = 0, pop = 0.3; return [{ m, put: (time, at) => { if (time < next) return; next = time + 0.03; const e = g.camPos(); for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, r = R * Math.sqrt(0.05 + 0.72 * Math.random()), q = at.clone().add(V(C(a) * r, 0.18 + Math.random() * 0.25, S(a) * r)); if (Math.hypot(q.x - e.x, q.z - e.z) < 4.2) continue; const k = 0.75 + Math.random() * 0.5; g.fx.smoke.emit(q, V(-S(a) * 0.7, 0.12, C(a) * 0.7), 1.5 + Math.random() * 0.6, [1.0 * k, 2.3 * k], i % 2 ? [0.34, 0.08, 0.48, 0.85] : [0.5, 0.17, 0.66, 0.7], [0.26, 0.05, 0.38, 0], 0.4, rnd(0.5)); }
      if (time > pop) { pop = time + 0.22; const a = Math.random() * TAU, r = 1.4 + Math.random() * (R - 2.4), q = at.clone().add(V(C(a) * r, 0.5, S(a) * r)); if (Math.hypot(q.x - e.x, q.z - e.z) > 5) g.fx.puffball(q, 0.22 + Math.random() * 0.14, ['#a04cc4', '#e6b8f6', '#4a1260'], 0.55, 1.3, 1, { kind: 'blob' }); } } }]; },
  },
  'zara.si': {      // the whole hand is laid down behind them: ten, knave, queen, king and ace, opened like a fan
    mesh: ({ g, t, col, i, n }) => flies(g, 'card', col, 1.5, (m, p) => { const a = p.clone(), A = (i - (n - 1) / 2) * 0.36; play(g, m, 1.0, (time, dt, f) => { const cm = toCam(g, t.pos), sd = V(cm.z, 0, -cm.x), k = grow(time * 6), up = UP.clone().multiplyScalar(C(A)).addScaledVector(sd, S(A)); m.position.copy(a).lerp(t.pos.clone().addScaledVector(cm, -0.95 - i * 0.05).setY(t.pos.y + 0.55).addScaledVector(up, 1.55), k); stand(m, up, cm); m.scale.setScalar((1.5 + 1.0 * k) * left(f, 0.18)); }, 0.02); }),
  },
  'mako.su': {      // the thrusters burn behind him, where thrusters are
    streak: true,
    rush: ({ g, c, t, dir, life }) => { const sd = sideOf(dir), HOT = ['#ffb030', '#fff0b0', '#ff5a10']; for (const k of [-1, 1]) { const m = mesh(GEO.breath(), mat('flame', g.fx.dye(HOT), { a: 1.4, op: 0.97, fire: true, b: 1.1 }), 3), w = dir.clone().negate().add(V(0, -0.12, 0)).addScaledVector(sd, k * 0.1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP, w); m.userData.fx = 1; g.scene.add(m); play(g, m, life + 0.22, (time, dt, f) => { m.quaternion.copy(q); m.rotateY(time * 9 * k); m.position.copy(c.center()).addScaledVector(dir, -0.28).addScaledVector(sd, k * 0.22).add(V(0, 0.18, 0)); m.scale.set(0.5, 2.5 * grow(0.4 + time * 8) * (0.88 + 0.12 * S(time * 70)), 0.5); m.material.userData.age(clamp((f - 0.65) / 0.35)); }); } return { quiet: true, meet: () => { const p = t.center(); g.fx.star(p, 3.2, HOT, 0.17, 13, true); g.fx.ring(p.clone().addScaledVector(dir, 0.3), 0.4, 2.0, 0.32, '#ffd9a0', dir, 0.14); g.fx.shards(p, 8, 0.5, 0x6a7080, HOT, true); } }; },
  },
  'gale.su': {      // straight up: long streaks of air, hoop after hoop climbing, leaves going with it. (Cyclone is the one that turns)
    pillar: ({ g, col, at, i, m, to }) => { if (i !== m - 4) { if (i < m - 4) { g.fx.dust(at, 4, 1.4); g.fx.ring(at.clone().setY(0.1), 0.2, 1.1, 0.3, col[0]); } return true; } const q = to.clone().setY(0), cm = toCam(g, q); g.fx.column(q, 7.5, 1.35, col, 0.9, 'cyl', 0, { flow: 'strand', open: true }); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, o = V(C(a), 0, S(a)); if (o.dot(cm) > 0.75) continue; const p = q.clone().addScaledVector(o, 1.05 + (i % 3) * 0.3); g.after((i % 4) * 0.05, () => ink(g, p.clone().setY(0.2 + (i % 3) * 0.5), p.clone().setY(3.6 + (i % 4) * 0.9), AIR, 0.07, 0.42)); } for (let i = 0; i < 5; i++) g.after(i * 0.07, () => g.fx.ring(q.clone().setY(0.3 + i * 1.05), 0.7, 1.75 - i * 0.12, 0.34, col[0], UP, 0.15)); scatter(g, q.clone().setY(0.6), 'leaf', col, 10, 10, 0.55); g.fx.dust(q, 12, 2.2); return true; },
  },
  'kael.si': {      // the lightning goes up with him: out of the floor behind and beside him and past him into the sky
    rise: ({ g, c, t, col }) => { for (let i = 0; i < 10; i++) g.after(i * 0.045, () => { const cm = toCam(g, c.pos), a = Math.atan2(cm.z, cm.x) + 1.8 + ((i * 3) % 10) / 9 * 2.7, o = V(C(a), 0, S(a)), q = c.pos.clone().setY(0.05).addScaledVector(o, 1.7), k = i % 3 ? 0.07 : 0.12; g.fx.bolt(q, c.pos.clone().addScaledVector(o, 0.9).add(V(0, 4.4 + (i % 3), 0)), col[0], k, 0.3, 1); g.fx.star(q, 0.8, col, 0.14, 7); }); g.fx.ring(c.pos.clone().setY(0.12), 0.4, 3.0, 0.4, col[0]); return { hit: (k, last) => { const p = t.center(); g.fx.star(p, last ? 3 : 1.7, col, 0.15, 11, true); for (let i = 0; i < 2; i++) g.fx.bolt(p, p.clone().add(V(rnd(1.4), 1.2 + Math.random(), rnd(1.4))), col[0], 0.08, 0.18, 1); if (last) g.fx.ring(p, 0.4, 2.4, 0.34, col[0], UP, 0.13); } }; },
  },
  'isolde.i': oneBird(1.9),
  'itsuki2.i': oneBird(1.9),
  'isolde.si': {      // the spire comes up at their back and throws them; nothing stands before them but knee-high ice
    pillar: ({ g, c, t, at, i, m, last, to }) => { const d = c.dirTo(t.pos), far = farOf(g, to, d), ICE = 0xbfe4f5; if (i === m - 4) { const q = to.clone().addScaledVector(d, 1.25).addScaledVector(far, 0.9).setY(0); g.fx.column(q, 9.5, 1.1, '#7fd8ff', 1.35, 'cone', ICE); g.fx.column(q.clone().addScaledVector(d, -0.5).addScaledVector(far, 1.7), 5.2, 0.7, '#7fd8ff', 1.3, 'cone', ICE); g.fx.column(q.clone().addScaledVector(d, 1.5).addScaledVector(far, 0.3), 3.6, 0.55, '#7fd8ff', 1.25, 'cone', ICE); }
      if (!last) { if (i < m - 4) g.fx.column(at.clone().addScaledVector(far, i % 2 ? 0.9 : 0.1).setY(0), 0.7 + i * 0.22, 0.26, '#7fd8ff', 0.85, 'cone', ICE); return true; } const cm = toCam(g, to); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, o = V(C(a), 0, S(a)), n = g.fx.column(to.clone().addScaledVector(o, 1.35).setY(0), o.dot(cm) > 0.2 ? 0.45 : 0.95, 0.22, '#7fd8ff', 1.0, 'cone', ICE); n.rotation.set(o.z * 0.4, a, -o.x * 0.4, 'XZY'); } g.fx.embers(to.clone().setY(1), ['#ffffff', '#dff4ff', '#9fd8ff'], 22, 6); return true; },
  },
  'moro.su': {      // the floor opens black under him, he goes down into it, and comes up out of another
    gone: ({ g, c, col }) => { pool(g, c.pos, 1.6, 0.6); const m = copy(g, c.hero, 'charge', col, c.pos, c.yaw), y = c.pos.y; g.each(0.32, (time, dt, f) => { m.position.y = y - 2.1 * f * f; }, () => g.scene.remove(m)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.fx.trail(c.pos.clone().add(V(C(a) * 0.9, 0.2, S(a) * 0.9)), col, 0.5, 0.5); } },
    come: ({ g, c }) => { pool(g, c.pos, 1.8, 0.75); smog(g, c.pos.clone().addScaledVector(toCam(g, c.pos), -0.9), ['#3a3458', '#6f66a8', '#0f0c18'], 0.7); },
  },
  'dyna.i': {      // a rocket a man could ride, on its own smoke
    mesh: ({ g, col }) => thing(g, 'bullet', col, 4.6),
    fly: ({ g, pm, dir, from }) => { let next = 0; g.each(2.6, (time) => { if (!pm.parent) return false; if (time < next) return; next = time + 0.014; const p = pm.position.clone().addScaledVector(dir, -1.0); if (p.distanceTo(from) < 0.9) return; for (let k = 0; k < 2; k++) g.fx.puffball(p.clone().addScaledVector(dir, -0.28 * k).add(V(rnd(0.12), rnd(0.12), rnd(0.12))), 0.42 + 0.08 * k, ['#c8c4bc', '#f0ece2', '#6a665e'], 0.8, 0.45, 1, { kind: 'puff' }); g.fx.puffball(p.clone().addScaledVector(dir, 0.3), 0.2, ['#ffb030', '#ffe0a0', '#ff5a10'], 0.16, 0, 1, { kind: 'blob', fire: true }); }); return true; },
  },
};
let COIL = null, COIL2 = null, HUG = null, BLOB = () => {}, HALL = [];

// Rue's copies: whoever stands across from her steps out beside her, dressed as they are and pale as a mask, and does what they do
function double({ g, c, t, col }, n) {
  const d = c.dirTo(t.pos), far = farOf(g, c.pos, d), cm = toCam(g, t.pos), one = n < 2, PANE = ['#d8f4ff', '#ffffff', '#8fb8d8'];
  // one: it steps out of the glass beside her. Three: glasses stand round the enemy, and out of each comes the enemy
  const spots = one ? [[c.pos.clone().addScaledVector(d, 1.55).addScaledVector(far, 1.0), d]] : [[-1.5, -0.75], [1.35, -1.05], [0.15, -1.75]].map(([x, z]) => { const q = t.pos.clone().addScaledVector(d, x).addScaledVector(cm, z); return [q, flat(t.pos).sub(flat(q)).normalize()]; }), T = one ? 1.05 : 1.2;
  spots.forEach(([q, w], i) => g.after(i * 0.06, () => {
    const at = q.setY(0), glass = thing(g, 'mirror', PANE, one ? 1.9 : 1.6), m = copy(g, t.hero, 'charge', WHITE, at, yawOf(w)); lit(m, 0.03); let hit = false;
    play(g, glass, T, (time, dt, f) => { glass.position.copy(at).addScaledVector(w, -0.75).setY(1.15); stand(glass, UP, w); glass.scale.setScalar((one ? 1.9 : 1.6) * grow(0.35 + time * 8) * left(f, 0.25)); });
    g.fx.shards(at.clone().addScaledVector(w, -0.6).setY(1.1), 9, 0.5, 0xdaf4ff, PANE);
    g.each(T, (time, dt, f) => { see(m, left(f, 0.15)); if (time > 0.2 && !hit) { hit = true; strike(m, ['a4s', 'a1s', 'a3s'][i]); g.fx.star(at.clone().addScaledVector(w, one ? 0.95 : 0.8).setY(1.25), 1.7, col, 0.14, 9, true); } m.position.copy(at).addScaledVector(w, -0.6 + 0.6 * grow(time * 9) + (hit ? 0.35 * grow((time - 0.2) * 9) : 0)); }, () => { g.scene.remove(m); g.fx.shards(m.position.clone().setY(1), 12, 0.6, 0xdaf4ff, PANE); });
  }));
}
