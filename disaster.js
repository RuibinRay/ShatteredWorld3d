// disaster.js (2026-12-23): what an ultimate calls down, for the kinds that could not be seen. The giant swords, bells and palms
// hung above the top of the picture and were taken away on the frame they should have landed; the eclipse stood outside the
// shot; the storm was one solid column; the vortex was a fall of snow. Here each is staged for the camera that films it: a
// giant grows in the sky, hangs, comes down on the last beat and stands where it fell.
// Like staging.js nothing here deals damage: the ultimate in skills.js does, at the times it always did.
import * as THREE from 'three';
import { thing, avatar, strikeAt, spotIn, V, UP, rnd, ease, flat } from './skills.js';
import { aim, stand, toCam } from './staging.js';
import { mat, mesh, GEO, isFire } from './energy.js';
import { hitLens, endLens } from './ult.js';

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, clamp = (x) => Math.max(0, Math.min(1, x)), DOWN = new THREE.Vector3(0, -1, 0);      // (nothing from skills.js may be used while this file loads: it is loaded first)
const rain = (g, T, n, fn) => { for (let k = 0; k < n; k++) g.after(k * T / n, () => fn(k)); };
const ring = (p, n, r, y = 0, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return p.clone().add(V(C(a) * r, y, S(a) * r)); });
const spot = (at, r, r0 = 0) => { const a = Math.random() * TAU, q = r0 + (r - r0) * Math.sqrt(Math.random()); return at.clone().add(V(C(a) * q, 0, S(a) * q)); };
export const TALL = new Set(['giant', 'storm', 'eclipse', 'vortex', 'flood', 'meteor', 'beam']), MID = new Set(['slashes', 'barrage', 'timestop', 'swarm']);      // which shot the wide camera takes: low with the sky in it, or in the middle distance

// a thing that lies on the floor is seen along its face, where the light on a silhouette would turn all of it white
export const lying = (m) => { m.traverse((o) => { const u = o.material && o.material.userData.beast; if (u) { u.uRim.value.setRGB(0, 0, 0); o.material.color.setScalar(0.6); } }); return m; };

// ───────── the giants ─────────
const SIZE = { sword: 13, gear: 10, fist: 8.5, shuriken: 10, bell: 8, palm: 10, bullet: 9, sun: 7.5, ink: 6.5, tortoise: 8 }, SUNK = { sword: 0.36, gear: 0.16, fist: 0.4, shuriken: 0.42, bell: 0.475, palm: 0.16, bullet: 0.32, sun: 0.4, ink: 0.3, tortoise: 0.36 };
// how far behind the one who is hit it lands, seen from the last shot: over them it hid them; and whose last beat is not the landing (last.js)
const BACK = { tortoise: 6.4, sun: 4.4, gear: 3.3, bullet: 2.4, shuriken: 2.4, sword: 1.5 }, OWN = new Set(['tarn', 'taro', 'isa']), TONE = { tarn: Object.assign(['#3f86ff', '#e0eeff', '#1a3f9a'], { hero: { style: 'chi', id: 'spirit' } }), taro: Object.assign(['#ffc83a', '#fff0b0', '#c87a10'], { hero: { style: 'chi', id: 'gold' } }) };
export { TONE };
const HERALDS = new Set(['sword', 'gear', 'shuriken', 'palm', 'fist', 'bullet']), STAYS = 1.05, SLAM = 0.3;
export function giant({ g, c, t, at, col, shape, T }) {
  const fx = g.fx, own = OWN.has(c.hero.id), at0 = at; col = TONE[c.hero.id] || (c.hero.id === 'garo' ? Object.assign(['#ff7a32', '#ffe6b8', '#c02a08'], { hero: c.hero }) : col); if (g.cine && BACK[shape]) { const l = endLens(g.cine).lens; at = at.clone().addScaledVector(l.sub(at).setY(0).normalize(), -BACK[shape]); } if (shape === 'bolt') shape = 'fist'; if (shape === 'serpent') { dragon(g, c, t, at, col, T); return; } if (shape === 'bear') { beast(g, c, t, at, col, T, shape); return; }
  const s = SIZE[shape] || 9, low = s * (SUNK[shape] ?? 0.42) + (shape === 'bell' ? 2.25 : 0), hang = Math.max(low + 5, 8.8), fwd = c.dirTo(t.pos), m = thing(g, shape, col, 0.01); m.position.copy(at).setY(24); if (c.hero.id === 'garo') m.traverse((o) => { if (o.material && o.material.userData.beast) o.material.userData.beast.uHot.value.set(1.75, 0.5, 0.12); });
  fx.decal(at, s * 0.55, 0x0a0808, T + 1, 0.45); if (shape === 'ink') strokes(g, at, col, T);
  const pose = (time) => { const cam = toCam(g, at); if (shape === 'sword') aim(m, DOWN, UP.clone().cross(cam)); else if (shape === 'bullet') aim(m, DOWN, cam); else if (shape === 'gear') { aim(m, UP, cam); m.rotateZ(time * 7); } else if (shape === 'fist') aim(m, DOWN, fwd); else if (shape === 'palm') stand(m, UP.clone().cross(cam).addScaledVector(UP, 0.2), DOWN.clone().addScaledVector(cam, 0.35)); else if (shape === 'sun') { m.lookAt(g.camPos()); m.rotateZ(time * 0.7); } else if (shape === 'shuriken') { stand(m, cam.addScaledVector(UP, 0.25), UP); m.rotateY((down ? spun : time) * 13); if (!down) spun = time; } else stand(m, UP, cam); };      // a throwing star lies flat in its own space: its axle to the camera
  let down = false, spun = 0;
  g.each(own ? T - 0.03 : T + STAYS, (time) => {      // far off and small, then hanging there and swelling, then all at once
    const near = ease(clamp(time / 0.6)), k = clamp((time - T + SLAM) / SLAM), after = Math.max(0, time - T), end = clamp((after - STAYS + 0.2) / 0.2), y0 = 24 - (24 - hang) * near - 0.9 * clamp(time / T), y = y0 + (low - y0) * k * k;
    m.scale.setScalar(Math.max(0.01, s * (0.2 + 0.8 * near) * (1 - end * end))); m.position.set(at.x + S(after * 62) * 0.14 * Math.exp(-after * 6) * (down ? 1 : 0), y, at.z); pose(time);
    if (m.userData.tick && (shape !== 'bell' || down)) m.userData.tick(shape === 'bell' ? after * 1.5 : time); if (shape === 'bell' && down) m.rotateZ(S(after * 16) * 0.1 * Math.exp(-after * 2));
    if (!down && time > 0.4 && Math.random() < 0.5) fx.embers(m.position.clone().add(V(rnd(s * 0.3), -s * 0.3, rnd(s * 0.3))), col, 2, 3);
    if (k >= 1 && !down && !own) { down = true; fx.shards(at.clone().setY(0.6), 16, 2.2, 0x8a8478, col, true); if (shape === 'bell') for (let i = 0; i < 5; i++) g.after(i * 0.12, () => fx.ring(at.clone().setY(1.2 + i * 0.5), 2, 17, 0.7, col[0], UP, 0.12)); }
  }, () => g.scene.remove(m));
  if (HERALDS.has(shape)) rain(g, T - 0.9, 6, (k) => g.after(0.25, () => strikeAt(g, c, spotIn(g, at0, 7, 3, 2.6), col, '', false, shape, 3)));      // smaller ones fall first
  else rain(g, T - 0.5, 14, () => { const q = spot(at, 7, 2); fx.dust(q, 1, 1.2); fx.embers(q, col, 3, 3); });      // the floor feels it coming
  if (shape === 'sun') g.after(T * 0.5, () => ring(at, 9, 5.5).forEach((q, k) => g.after(k * 0.05, () => fx.column(q, 2.6 + (k % 3), 0.8, col[0], T * 0.55, 'cyl'))));
}
// a paper dragon wheels in the sky, dives into the floor and comes up out of it
function dragon(g, c, t, at, col, T) {
  const m = thing(g, 'serpent', col, 0.01), s = 5.2, p = V(), last = V(), dive = T - 0.5, from = V(), d = V(); let lens = toCam(g, at), up = null; m.position.copy(at).setY(14);
  g.each(T + STAYS, (time) => {
    const near = ease(clamp(time / 0.5)), after = time - T; last.copy(m.position);
    if (time < dive) { const a = 0.6 + time * 2.5, r = 6.4 - 1.0 * time / T, near2 = C(a) * lens.x + S(a) * lens.z; lens.lerp(toCam(g, at), 0.08); p.set(at.x + C(a) * r - lens.x * 4.4, 6.0 + S(time * 2.6) * 0.8 - 1.5 * near2, at.z + S(a) * r - lens.z * 4.4); from.copy(p); m.userData.bite = 0; }      // its ring lies behind the fighters, high at the back and low in front, so the whole dragon stays in the picture
    else if (after < 0) { const k = clamp((time - dive) / 0.5); p.copy(from).lerp(at, k * k).setY(from.y + S(k * 2.2) * 2 * (1 - k) + (-1 - from.y) * k * k * k); m.userData.bite = 0.9; }
    else { const k = clamp(after / 0.8), a = 1.12 - 0.75 * k; if (!up) up = [c.dirTo(t.pos).setY(0).normalize(), toCam(g, at)]; d.copy(up[0]).multiplyScalar(C(a)).addScaledVector(UP, S(a)); m.position.copy(at).addScaledVector(up[1], -1.5).setY(0).addScaledVector(d, 2.6 + 6.5 * ease(k)); m.userData.bite = 0.3 + 0.6 * Math.abs(S(time * 14 + 1)); }
    if (up) aim(m, d, up[0].clone().multiplyScalar(-1).addScaledVector(up[1], 0.25)); else m.position.copy(p); m.scale.setScalar(Math.max(0.01, s * near * (1 - clamp((after - STAYS + 0.25) / 0.25) ** 2))); if (!up && p.distanceToSquared(last) > 1e-5) m.lookAt(p.clone().multiplyScalar(2).sub(last)); if (m.userData.tick) m.userData.tick(time);
  }, () => g.scene.remove(m));
}
// a beast as tall as a house gets up behind them, rears and comes down
function beast(g, c, t, at, col, T, shape) {
  const m = thing(g, shape, col, 0.01), s = 6.6, fwd = c.dirTo(t.pos), low = s * 0.42; m.position.copy(at);
  g.each(T + STAYS, (time) => {
    const up = ease(clamp(time / 0.7)), rear = clamp((time - 0.7) / 0.5) * (1 - clamp((time - T + 0.28) / 0.28) ** 2), after = Math.max(0, time - T), end = clamp((after - STAYS + 0.2) / 0.2);
    m.scale.setScalar(Math.max(0.01, s * up * (1 - end * end))); m.position.copy(at).addScaledVector(fwd, 4.6 - 2.2 * clamp((time - T + 0.28) / 0.28)).setY(low * up + 1.9 * rear + S(after * 55) * 0.1 * Math.exp(-after * 6)); m.lookAt(m.position.clone().sub(fwd)); m.rotateX(-0.75 * rear); m.userData.bite = rear > 0.5 ? 0.6 + 0.4 * S(time * 13) : after > 0 ? 0.2 : 0; if (m.userData.tick) m.userData.tick(time * 0.6);
  }, () => g.scene.remove(m));
  rain(g, T - 0.4, 14, () => { const p = spot(at, 9, 2).setY(5 + Math.random() * 5); g.fx.embers(p, ['#ffffff', '#dff4ff', col[0]], 4, 3); });
}
// Isa writes one last word on the floor, stroke by stroke, and the ink falls on it
function strokes(g, at, col, T) {
  const cam = toCam(g, at), a0 = Math.atan2(cam.x, cam.z), dark = Object.assign([...col], { dark: true }), L = [[0, -3.4, 0, 5.6], [0.2, 1, 1.5708, 6.6], [-2.8, 1.6, 2.35, 4], [2.9, 1.7, 0.8, 4.2], [-0.4, -6.4, 0.5, 1.6]], G = new THREE.Group(); G.position.copy(at).setY(0.09); G.rotation.y = a0; g.scene.add(G);
  const M = L.map(([x, z, a, len]) => { const m = mesh(GEO.quad(), mat('tail', dark, { op: 1 }), 2), h = new THREE.Group(); m.rotation.x = -Math.PI / 2; h.add(m); h.position.set(x, 0, z); h.rotation.y = -a; m.scale.set(0.01, 1.35, 1); m.userData.len = len; G.add(h); return m; });
  g.each(T + STAYS, (time) => M.forEach((m, i) => { const k = ease(clamp((time - 0.15 - i * 0.36) / 0.3)); m.scale.x = Math.max(0.01, m.userData.len * k); m.position.x = -m.userData.len * (1 - k); m.material.userData.age(-0.25 + 0.9 * clamp((time - T - STAYS + 0.3) / 0.3)); }), () => g.scene.remove(G));
}

// ───────── the storm: a lid of cloud and what comes out of it ─────────
export function storm({ g, at, col, T }) {
  const fx = g.fx, base = new THREE.Color(col[2]).lerp(new THREE.Color(0x3a3d52), 0.6), tone = ['#' + base.clone().lerp(new THREE.Color(0xffffff), 0.22).getHexString(), '#ffffff', '#' + base.clone().multiplyScalar(0.4).getHexString()];
  for (let i = 0; i < 15; i++) { const m = mesh(GEO.ball(), mat('puff', tone, { side: THREE.FrontSide }), 2), a0 = i * 2.4, r = 0.8 + (i % 5) * 2.1, w = 1.9 + (i % 3) * 0.7; m.rotation.set(i, i * 2, 0); m.position.copy(at).setY(11); m.scale.setScalar(0.01); g.scene.add(m); g.each(T + 0.7, (time, dt, f) => { const k = ease(clamp(time * 2.4)), a = a0 + time * 0.9; m.position.set(at.x + C(a) * r * k, 11.2 + (i % 3) * 0.8, at.z + S(a) * r * k); m.scale.set(w * k * 1.5, w * k * 0.8, w * k * 1.5); m.material.userData.age(f > 0.8 ? (f - 0.8) * 5 : 0); }, () => g.scene.remove(m)); }
  rain(g, T - 0.25, 17, (k) => g.after(0.2, () => { const mid = k % 4 === 0, p = mid ? at.clone().add(V(rnd(0.6), 0, rnd(0.6))) : spot(at, 12, 3); fx.bolt(p.clone().add(V(rnd(3), 11.2, rnd(3))), p, col[0], mid ? 0.42 : 0.32, mid ? 1.15 : 0.45, mid ? 4 : 3); fx.flash(p.clone().setY(4), col[0], 160, 0.2, 45); fx.ring(p.clone().setY(0.15), 0.3, mid ? 6 : 3.4, 0.35, col[0], UP, 0.12); fx.star(p.clone().setY(0.6), mid ? 5 : 2.8, col, 0.16, 11); fx.embers(p, col, 12); if (mid) fx.crack(p, 3.5); g.blast(p, 4, 30, true); fx.shake = Math.max(fx.shake, mid ? 0.4 : 0.25); }));
}

// ───────── the eclipse: the dark disc stands behind them wherever the camera is ─────────
export function behind(g, shape, col, size, T, at, y = 8.4, far = 12) { const m = thing(g, shape, col, 0.01); m.position.copy(at).setY(-30); g.each(T, (time, dt, f) => { const away = at.clone().sub(g.camPos()).setY(0).normalize(); m.scale.setScalar(Math.max(0.01, size * ease(clamp(time * 2)) * (f > 0.93 ? (1 - f) / 0.07 : 1))); m.position.copy(at).addScaledVector(away, far).setY(y); m.lookAt(g.camPos()); if (shape === 'wheel') { m.rotateY(Math.PI / 2); m.rotateX(time * 1.6); } if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; }
// the light goes out: a disc of their colour hangs behind the one who is hit, and a black one slides over it until only the rim burns
const DISC = new Map(), disc = (c, k = 1) => { const key = String(c) + k; if (!DISC.has(key)) DISC.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false })); return DISC.get(key); }, ROUND = new THREE.CircleGeometry(1, 56);
function goingOut(g, at, col, T, size = 5.2, y = 8.6, far = 13) {
  const G = new THREE.Group(), put = (r, m, x, yy, z) => { const o = new THREE.Mesh(ROUND, m); o.scale.setScalar(r); o.position.set(x, yy, z); G.add(o); return o; }, lit = new THREE.Color(col[0]), hi = lit.clone().lerp(new THREE.Color(0xffffff), 0.28);
  put(1.05, disc(0x08060c), 0, 0, 0); put(1, disc('#' + lit.getHexString(), 0.95), 0, 0, 0.02); put(0.86, disc('#' + hi.getHexString(), 0.9), -0.06, 0.06, 0.03); for (const [x, yy, r] of [[-0.35, 0.3, 0.17], [0.2, -0.4, 0.22], [0.42, 0.28, 0.1], [-0.5, -0.25, 0.11], [0.02, 0.1, 0.08]]) put(r, disc('#' + lit.getHexString(), 0.72), x, yy, 0.04);
  const cover = put(0.99, disc(0x07060b), 2.4, 0.5, 0.08), rays = mesh(GEO.quad(), mat('star', g.fx.dye(col), { a: 23, op: 0.95 }), 1); rays.position.z = -0.05; G.add(rays); G.position.copy(at).setY(-40); g.scene.add(G);
  g.each(T, (time, dt, f) => { const away = at.clone().sub(g.camPos()).setY(0).normalize(), k = ease(clamp((time - 0.25) / (T * 0.62))), full = clamp((k - 0.93) / 0.07); G.position.copy(at).addScaledVector(away, far).setY(y); G.lookAt(g.camPos()); G.scale.setScalar(Math.max(0.01, size * ease(clamp(time * 3)) * (f > 0.95 ? (1 - f) * 20 : 1))); cover.position.set(2.4 * (1 - k), 0.5 * (1 - k), 0.08); rays.scale.setScalar(0.01 + full * (4.3 + 0.25 * S(time * 21))); rays.rotation.z = time * 0.5; rays.material.userData.age(0.12); }, () => g.scene.remove(G));
}
const NIGHT = Object.assign(['#39449e', '#a9b4ff', '#1a1e4c'], { hero: { style: 'chi', id: 'night' } });      // hands out of the dark: black on black they could not be told apart
export function eclipse({ g, c, t, at, col, shape, T }, swarm) {
  const fx = g.fx; if (shape === 'bird' || shape === 'palm' || shape === 'moon' || shape === 'bolt') goingOut(g, at, col, T); else behind(g, shape, col, shape === 'wheel' ? 8 : 4.2, T, at);
  if (shape === 'bird') { swarm({ g, t, col, shape, T }); rain(g, T - 0.6, 6, () => strikeAt(g, c, spot(at, 6, 1.5), col, '', false, 'feather', 2)); }
  else if (shape === 'palm') {      // hands come up all round out of the dark and close on them
    const pool = mesh(GEO.quad(), mat('pool', Object.assign([...col], { dark: true }), { b: 1.2 }), 2); pool.rotation.x = -Math.PI / 2; g.scene.add(pool); g.each(T, (time) => { pool.position.copy(at).setY(0.06); pool.scale.setScalar(0.5 + 8.5 * ease(clamp(time * 1.6))); }, () => g.scene.remove(pool));
    const cam = toCam(g, at), a0 = Math.atan2(-cam.z, -cam.x);      // behind them and to both sides, never between them and the lens
    for (let i = 0; i < 7; i++) { const a = a0 + (i - 3) * 0.62, r = 4.6 + (i % 2) * 1.1, out = V(C(a), 0, S(a)), s = 6.4 - Math.abs(i - 3) * 0.7, m = thing(g, 'palm', NIGHT, s, i > 3); m.traverse((o) => { if (o.material && o.material.userData.beast) o.material.color.setRGB(0.4, 0.42, 0.62); }); m.position.copy(at).setY(-20); g.each(T, (time) => { const k = ease(clamp((time - 0.15 - i * 0.1) * 3)), shut = clamp((time - T + 0.5) / 0.4); stand(m, UP.clone().addScaledVector(out, 0.3 - 1.5 * shut * shut).addScaledVector(V(-out.z, 0, out.x), 0.14 * S(time * 3 + i)), out.clone().negate()); m.position.copy(at).addScaledVector(out, r * (1 - 0.35 * shut)).setY(s * (-0.6 + 1.02 * k)); }, () => g.scene.remove(m)); }
  } else if (shape === 'moon') { rain(g, T - 0.6, 7, () => strikeAt(g, c, spot(at, 6), col, '', false, 'needle', 2)); behindDrips(g, at, col, T); }
  else rain(g, T - 0.3, 9, (k) => { const p = spotIn(g, at, 6.5, 1.4, 1.8); fx.style = 'void'; fx.column(p, 4 + (k % 3) * 1.6, 0.8, col[0], 0.9, 'cone', 0x17131f); fx.bolt(p.clone().setY(9), p, col[0], 0.3, 0.3, 3); fx.ring(p.clone().setY(0.2), 0.3, 5, 0.4, col[0]); g.blast(p, 4, 26, true); });
}
function behindDrips(g, at, col, T) { const m = mesh(GEO.quad(), mat('pool', g.fx.dye(col), { b: 0.6 }), 2); m.rotation.x = -Math.PI / 2; m.position.copy(at).setY(0.055); g.scene.add(m); g.each(T + 0.4, (time, dt, f) => { m.scale.setScalar(0.4 + 7.5 * ease(clamp(time * 0.7))); m.material.userData.age(f > 0.85 ? (f - 0.85) * 5 : 0); }, () => g.scene.remove(m)); }      // a pool of blood spreads under them

// ───────── the vortex: the floor itself is torn up and drawn in ─────────
export function rubble(g, n, T, at, core, tone, geo, spin = 1) {      // slabs that lift off the floor, wheel round and go in; two draws for all of them
  const M0 = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.7, flatShading: true, vertexColors: !!geo.attributes.color, emissive: tone, emissiveIntensity: 0.1 }), A = new THREE.InstancedMesh(geo, M0, n), B = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b0b10, side: THREE.BackSide }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), sc = V();
  A.frustumCulled = B.frustumCulled = false; A.castShadow = true; g.scene.add(A, B); const Q = Array.from({ length: n }, (_, i) => ({ a: i * 2.4, r: 5 + Math.random() * 8, w: 0.32 + Math.random() * 0.7, ph: Math.random(), per: 1.0 + Math.random() * 0.5, sp: 2.2 + Math.random() * 1.6 }));
  const put = (time) => { const eye = g.camPos(); Q.forEach((b, i) => { const f = ((time / b.per) + b.ph) % 1, k = f * f, r = b.r * (1 - k) + 0.3, a = b.a + (time * b.sp + k * 5) * spin; p.set(core.x + C(a) * r, 0.2 + (core.y - 0.2) * k ** 0.7, core.z + S(a) * r); e.set(time * 3 + i, time * 2, i); sc.setScalar(b.w * Math.min(1, f * 6) * (f > 0.85 ? (1 - f) / 0.15 : 1) * clamp((p.distanceTo(eye) - 2.6) / 1.6) + 0.001); M.compose(p, q.setFromEuler(e), sc); A.setMatrixAt(i, M); M.compose(p, q, sc.multiplyScalar(1.1)); B.setMatrixAt(i, M); }); A.instanceMatrix.needsUpdate = B.instanceMatrix.needsUpdate = true; };
  put(0); g.each(T, put, () => { g.scene.remove(A, B); A.dispose(); B.dispose(); });
}
export function whirl(g, at, core, col, T, R = 7) { const fx = g.fx; rain(g, T - 0.2, 20, (k) => { const f = k / 20; fx.slash(core.clone().add(V(0, rnd(1.2), 0)), k * 1.9, R * (1.05 - 0.45 * f), rnd(0.45), col[0], 0.34, 3.4); if (k % 4 === 0) fx.ring(at.clone().setY(0.2), 11, 1.5, 0.5, col[0], UP, 0.08); }); }

// ───────── Tor: a wall of shields closes in, a step at a time ─────────
export function phalanx({ g, at, col, T }) {
  const fx = g.fx, n = 9, s = 3.4, W = Array.from({ length: n }, (_, i) => { const m = thing(g, 'shield', col, s, i > 2); m.position.copy(at).setY(-20); return m; }), steps = 4, R = (time) => { const u = time / (T - 0.25) * steps, i = Math.floor(u), k = ease(clamp((u - i) * 3.2)); return 11.5 - 8.6 * Math.min(1, (i + k) / steps); }; let last = -1;
  g.each(T + 0.9, (time, dt, f) => { const r = time < T ? R(time) : 2.9, a0 = 0.2, end = clamp((time - T - 0.7) / 0.2); W.forEach((m, i) => { const a = i / n * TAU + a0, out = V(C(a), 0, S(a)); stand(m, UP.clone().addScaledVector(out, time < T ? 0.1 : -0.25), out); m.scale.setScalar(Math.max(0.01, s * Math.min(1, time * 5) * (1 - end * end))); m.position.copy(at).addScaledVector(out, r).setY(0.5 * s); }); const st = Math.floor(time / (T - 0.25) * steps); if (st !== last && time < T) { last = st; fx.shake = Math.max(fx.shake, 0.4); W.forEach((m) => fx.dust(m.position.clone().setY(0.1), 2, 1.6)); fx.ring(at.clone().setY(0.2), 12 - st * 2.2, 3, 0.35, col[0], UP, 0.08); } }, () => W.forEach((m) => g.scene.remove(m)));
}

// ───────── Tessa: a clock face under everything, its hands caught in the air ─────────
export function clocks({ g, t, at, col, T }) {
  const fx = g.fx, m = lying(thing(g, 'clock', col, 1)), stop = T * 0.5; m.rotation.x = -Math.PI / 2; m.traverse((o) => { if (!o.material) return; if (o.material.userData.glass) o.visible = false; else if (o.material.color && o.material.vertexColors) o.material.color.setRGB(0.5, 0.45, 0.37); });      // (its glass, seen from the floor, was a white sheet over half the picture)
  m.position.copy(at).setY(0.1); m.scale.set(0.01, 0.01, 0.7);
  g.each(T + 0.5, (time, dt, f) => { const k = ease(clamp(time * 2.4)) * (f > 0.93 ? (1 - f) / 0.07 : 1); m.scale.set(21 * k + 0.01, 21 * k + 0.01, 0.7); if (m.userData.tick) m.userData.tick(time < stop ? time * 9 : stop * 9); }, () => g.scene.remove(m));
  g.after(stop, () => { g.impact('#cfd8ff', 90); fx.ring(at.clone().setY(1), 14, 0.5, 0.5, col[0], UP, 0.12); });
  for (let i = 0; i < 12; i++) { const h = thing(g, 'clockhand', col, 0.01, i > 3), a = i / 12 * TAU, out = V(C(a), 0, S(a)), y = 1.6 + (i % 3) * 1.5, go = T - 0.42 + (i % 4) * 0.03; h.position.copy(at).setY(-20); g.each(T + 0.25, (time) => { const k = clamp((time - 0.1 - i * 0.07) * 6), q = clamp((time - go) / 0.13), mid = t.center(), from = at.clone().addScaledVector(out, 6.4).setY(y), d = mid.clone().sub(from).normalize(); h.scale.setScalar(Math.max(0.01, 3.2 * k)); h.position.copy(from).lerp(mid.clone().addScaledVector(d, -1.1), q * q).add(V(0, time < stop ? S(time * 9 + i) * 0.12 : 0, 0)); aim(h, d, UP); if (time < stop) h.rotateZ(time * 6); }, () => g.scene.remove(h)); }      // twelve hands come round them, stop with the clock, and strike together
}
// ───────── Mira: seven mirrors, one ray thrown between them, then all of them break ─────────
// They stand round the far side in an arc: a full ring put one on the lens of the closing shot, between it and her
export function mirrors({ g, c, t, at, col, T }) {
  const e0 = g.cine ? endLens(g.cine).lens : c.pos, fx = g.fx, away = Math.atan2(at.z - e0.z, at.x - e0.x), P = Array.from({ length: 7 }, (_, k) => { const a = away + (k - 3) * 0.52; return at.clone().add(V(C(a) * 6, 2.4, S(a) * 6)); }), M = P.map((p, i) => { const m = thing(g, 'mirror', col, 0.01, i > 2); m.position.copy(p); m.lookAt(at.x, 2.4, at.z); return m; });
  g.each(T, (time) => M.forEach((m, i) => { const k = ease(clamp((time - i * 0.1) * 4)); m.scale.setScalar(Math.max(0.01, 4.3 * k)); m.position.y = -2 + 4.4 * k; }), () => M.forEach((m, i) => { g.scene.remove(m); fx.shards(P[i], 14, 1.9, 0xdaf4ff, col); fx.star(P[i], 4, col, 0.16, 11); }));
  for (let i = 0; i < 7; i++) g.after(0.85 + i * 0.13, () => { const a = P[(i * 3) % 7], b = P[(i * 3 + 3) % 7]; fx.beamLine(a, b, col[0], 0.7, T - 0.85 - i * 0.13, '#ffffff'); fx.star(b.clone(), 2.6, col, 0.16, 9); fx.ring(t.center(), 0.3, 2.4, 0.25, col[0], g.camDir(t.center()), 0.08); });
}
// petals wheel round a still blade: Sen
export function petals(g, at, shape, col, T, n = 22) { for (let i = 0; i < n; i++) { const m = thing(g, shape, col, 0.01, i > 2), r = 2.5 + (i % 6) * 1.25, y = 0.8 + (i % 5) * 1.0, sp = 2.6 - r * 0.12, ph = i * 2.4; m.position.copy(at).setY(-20); g.each(T, (time, dt, f) => { const a = ph + time * sp; m.scale.setScalar(Math.max(0.01, (0.9 + (i % 3) * 0.3) * Math.min(1, time * 3) * (f > 0.9 ? (1 - f) * 10 : 1))); m.position.set(at.x + C(a) * r, y + S(time * 2 + i) * 0.5, at.z + S(a) * r); m.rotation.set(time * 2 + i, -a, 0.6 * C(time * 3 + i)); if (m.userData.tick) m.userData.tick(time + i); }, () => g.scene.remove(m)); } }
// water over the whole floor for the sharks. No spout comes up where the lens of the last two shots will stand
export function sea(g, at, col, T, R = 13) { const m = mesh(GEO.quad(), mat('pool', g.fx.dye(col), { b: 1, a: 1.6 }), 2); m.rotation.x = -Math.PI / 2; m.position.copy(at).setY(0.055); g.scene.add(m); const N = g.cine, keep = N && N.cast && N.foe ? [hitLens(N.cast, N.foe, N.shot === 'tall').setY(0), N.cast.pos.clone().setY(0)] : []; g.each(T, (time, dt, f) => { m.scale.setScalar(0.5 + R * ease(clamp(time * 1.4))); m.material.userData.age(f > 0.9 ? (f - 0.9) * 8 : 0); if (Math.random() < 0.22) { const p = spot(at, R * 0.7, 2); if (keep.every((q) => q.distanceTo(p.clone().setY(0)) > 4.2)) g.fx.column(p, 1.6 + Math.random(), 0.6, col[0], 0.5, 'cyl', 0, { flow: 'water' }); } }, () => g.scene.remove(m)); }
// waves that come in from the far side and the two flanks and break on them (they ran under the camera). The last has broken
// before the close shot of the caster: thirty metres wide, it rolled over the lens and hid them
export function flood({ g, at, col, T }, wave) {
  sea(g, at, col, T + 0.6, 12);
  [[0.9, 0.9], [-1, 0.8], [0.1, 1], [-0.35, 1]].forEach(([x, z], k) => g.after(0.1 + k * (T - 1.3) / 4, () => { const away = at.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-away.z, 0, away.x), big = k === 3, from = at.clone().addScaledVector(sd, x * 20).addScaledVector(away, z * 24), dir = at.clone().sub(from).normalize(), L = from.distanceTo(at) - 1, m = g.fx.crescent(col[0], big ? 30 : 20, big ? 13 : 8); m.position.copy(from); m.rotation.y = Math.atan2(dir.x, dir.z); g.each(0.85, (time, dt, f) => { m.position.copy(from).addScaledVector(dir, L * f).setY(big ? 2.6 : 1.8); m.userData.age(f * 0.4); if (Math.random() < 0.7) g.fx.burst(m.position.clone().add(V(-dir.z, 0, dir.x).multiplyScalar(rnd(big ? 9 : 6))).setY(big ? 5 : 3.4), ['#ffffff', col[0], col[2]], 3, 6, [0.5, 0.06], 0.5, 3); }, () => { g.scene.remove(m); for (const q of ring(at, 5, 2.6, 0, k)) g.fx.column(q, big ? 6 : 3.2, 1.1, col[0], 0.7, 'cyl', 0, { flow: 'water' }); g.fx.shake = Math.max(g.fx.shake, 0.4); }); }));      // measured from where the lens is as each one starts
}
// the last blast: a drawn burst, a wall going out over the floor, and no fog over the one who was hit
export function boom(g, c, p, col, light) {      // light: something great stands there, and the clouds would hide it
  const fx = g.fx, st = c.hero.style, fire = isFire(st), back = p.clone().sub(g.cine && g.cine.wide ? endLens(g.cine).lens : g.camPos()).setY(0).normalize(), q = p.clone().addScaledVector(back, 2.8);
  fx.star(p.clone().setY(1.6), light ? 8.5 : 11, col, light ? 0.18 : 0.24, light ? 13 : 19); for (let i = 0; i < (light ? 0 : 7); i++) { const a = i * 2.4, r = 1 + (i % 3) * 1.3; g.after((i % 4) * 0.035, () => fx.puffball(q.clone().add(V(C(a) * r, 1.0 + (i % 3) * 1.25, S(a) * r)), 1.4 + (i % 3) * 0.4, col, 0.6 + (i % 3) * 0.12, 2.4, 1, { kind: 'blob', fire })); }
  fx.wall(p.clone().setY(0.02), 1.2, 6.5, 1.7, col, fire ? 'flame' : st === 'wind' ? 'twist' : 'strand', 0.6, true);      // only its far side, and it stops short of the lens (at 17 m it rolled over the camera)
}

// ───────── Lux: a road of six colours ─────────
// laid along a curve, six bands and a kerb of ink on each side, with a broken white line down the middle; it is rolled out from
// its far end. wide(u, along) gives the direction across it, so that it can lie flat or lean toward the lens
const BANDS = [0xff3a3a, 0xff9a26, 0xffe23c, 0x3fe06c, 0x3a98ff, 0x9a4cff];
let ROADM = null;      // the same two materials for every road: thrown away with it, their shaders were built anew in the middle of the ultimate
export function road(g, pts, w, T, { wide, out = 0.5, keep = 0.3 } = {}) {
  const line = new THREE.CatmullRomCurve3(pts), N = 90, pos = [], cols = [], idx = [], dash = [], edges = [-0.045, 0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1, 1.045], c0 = new THREE.Color(), a = V(0, 0, 0), up = V(0, 1, 0);
  for (let i = 0; i <= N; i++) { const u = i / N, p = line.getPointAt(u), tn = line.getTangentAt(u), x = wide ? wide(u, tn) : tn.clone().cross(up).normalize(), lift = x.clone().cross(tn).normalize().multiplyScalar(0.05); if (lift.y < 0) lift.negate();
    for (let b = 0; b < 8; b++) for (const e of [edges[b], edges[b + 1]]) { a.copy(p).addScaledVector(x, (e - 0.5) * w); if (b === 0 || b === 7) a.sub(lift); pos.push(a.x, a.y, a.z); c0.setHex(b === 0 || b === 7 ? 0x0b0b10 : BANDS[b - 1]); cols.push(c0.r, c0.g, c0.b); }
    if (i < N) for (let b = 0; b < 8; b++) { const o = i * 16 + b * 2, n = o + 16; idx.push(o, n, o + 1, o + 1, n, n + 1); }
    if (i < N && i % 4 < 2) { const p1 = line.getPointAt((i + 1) / N); for (const [q, s] of [[p, -1], [p1, -1], [p, 1], [p, 1], [p1, -1], [p1, 1]]) { a.copy(q).add(lift).addScaledVector(x, s * w * 0.022); dash.push(a.x, a.y, a.z); } } }
  const G = new THREE.Group(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dash, 3));
  const M = (ROADM ||= [new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false })]), m = new THREE.Mesh(geo, M[0]), d = new THREE.Mesh(dg, M[1]); m.frustumCulled = d.frustumCulled = false; G.add(m, d); G.userData.fx = 1; G.userData.whole = true; g.scene.add(G);
  const show = (f0, f1) => { const s0 = Math.floor(N * f0), s1 = Math.ceil(N * f1); geo.setDrawRange(s0 * 48, Math.max(0, s1 - s0) * 48); const n = dash.length / 3 / N; dg.setDrawRange(Math.floor(s0 * n / 6) * 6, Math.max(0, Math.floor((s1 - s0) * n / 6)) * 6); };
  show(0, out ? 0.02 : 1); g.each(T, (time) => { show(clamp((time - T + keep) / keep), out ? ease(clamp(time / out)) : 1); }, () => { g.scene.remove(G); geo.dispose(); dg.dispose(); });
  return { line, group: G };
}
// the ultimate: it comes down out of the far sky in one bend and ends under the one who is hit. Cut stones of each colour race down it, and beams of every colour cross the picture from both sides
export function rainbow({ g, t, at, T }) {
  const L = endLens(g.cine).lens, away = at.clone().sub(L).setY(0).normalize(), sd = V(-away.z, 0, away.x), P = (a, b, y) => at.clone().addScaledVector(away, a).addScaledVector(sd, b).setY(y);
  const R = road(g, [P(58, 34, 34), P(40, 4, 25), P(27, -9, 15.5), P(15, -2, 7), P(7.5, 2.2, 2.4), P(2.6, 0.9, 0.3), P(-1.0, -0.6, 0.06), P(-4.6, -3.4, 0.05)], 5.2, T + 0.1, { out: 0.55 }), hex = (h) => '#' + h.toString(16).padStart(6, '0');
  for (let i = 0; i < 14; i++) g.after(0.4 + i * 0.14, () => { if (0.4 + i * 0.14 > T - 0.45) return; const b = i % 6, h = hex(BANDS[b]), m = thing(g, 'crystal', [h, '#ffffff', h], 1.25, i > 2), off = (b - 2.5) / 6 * 5.2; let was = R.line.getPointAt(0.12); m.userData.fx = 1;
    g.each(0.42, (time, dt, f) => { const u = 0.12 + 0.72 * f, p = R.line.getPointAt(u), tn = R.line.getTangentAt(u), x = tn.clone().cross(V(0, 1, 0)).normalize(); p.addScaledVector(x, off * (1 - f)).add(V(0, 0.75, 0)); m.position.copy(p); aim(m, tn, V(0, 1, 0)); m.rotateZ(time * 14); m.scale.setScalar(1.25); g.fx.trail(p, [h, '#ffffff', h], 1, 0.3); was = p; }, () => { g.scene.remove(m); g.fx.star(t.center(), 2.6, [h, '#ffffff', h], 0.16, 11); g.fx.burst(t.center(), [h, '#ffffff', h], 12, 9, [0.4, 0.05], 0.4, 2); }); });
  for (let i = 0; i < 9; i++) g.after(0.55 + i * 0.2, () => { if (0.55 + i * 0.2 > T - 0.5) return; const h = hex(BANDS[(i * 5) % 6]), e = toCam(g, t.pos), x = V(-e.z, 0, e.x), d = x.multiplyScalar(i % 2 ? 1 : -1).add(V(0, (i % 3 - 1) * 0.32, 0)).normalize(), q = t.center().addScaledVector(e, -0.6); g.fx.beamLine(q.clone().addScaledVector(d, -24), q.clone().addScaledVector(d, 24), h, 0.75, 0.3, h, { bare: true }); });
}
