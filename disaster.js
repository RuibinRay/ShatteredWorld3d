// disaster.js (2026-12-23): what an ultimate calls down, for the kinds that could not be seen. The giant swords, bells and palms
// hung above the top of the picture and were taken away on the frame they should have landed; the eclipse stood outside the
// shot; the storm was one solid column; the vortex was a fall of snow. Here each is staged for the camera that films it: a
// giant grows in the sky, hangs, comes down on the last beat and stands where it fell.
// Like staging.js nothing here deals damage: the ultimate in skills.js does, at the times it always did.
import * as THREE from 'three';
import { thing, avatar, strikeAt, spotIn, V, UP, rnd, ease, flat } from './skills.js';
import { aim, stand, toCam } from './staging.js';
import { mat, mesh, cloud, steam, GEO, isFire, isWet } from './energy.js';
import { inkM } from './skinkit.js';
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
  if (c.hero.id === 'tarn') { longRoad(g, c, t, at, T); return; } if (shape === 'ink') { skyword(g, at, col, T); return; }
  const fx = g.fx, own = OWN.has(c.hero.id), at0 = at; col = TONE[c.hero.id] || (c.hero.id === 'garo' ? Object.assign(['#ff7a32', '#ffe6b8', '#c02a08'], { hero: c.hero }) : col); if (g.cine && BACK[shape]) { const l = endLens(g.cine).lens; at = at.clone().addScaledVector(l.sub(at).setY(0).normalize(), -BACK[shape]); } if (shape === 'bolt') shape = 'fist'; if (shape === 'serpent') { dragon(g, c, t, at, col, T); return; } if (shape === 'bear') { beast(g, c, t, at, col, T, shape); return; }
  const s = SIZE[shape] || 9, low = s * (SUNK[shape] ?? 0.42) + (shape === 'bell' ? 2.25 : 0), hang = Math.max(low + 5, 8.8), fwd = c.dirTo(t.pos), m = thing(g, shape, col, 0.01); m.position.copy(at).setY(24); if (c.hero.id === 'garo') m.traverse((o) => { if (o.material && o.material.userData.beast) o.material.userData.beast.uHot.value.set(1.75, 0.5, 0.12); });
  fx.decal(at, s * 0.55, 0x0a0808, T + 1, 0.45);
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
    if (time < dive) { const a = 0.6 + time * 2.5, r = 6.4 - 1.0 * time / T, near2 = C(a) * lens.x + S(a) * lens.z; lens.lerp(toCam(g, at), 0.08); p.set(at.x + C(a) * r - lens.x * 4.4, 6.0 + S(time * 2.6) * 0.8 - 1.5 * near2, at.z + S(a) * r - lens.z * 4.4); from.copy(p); m.userData.bite = 0; m.userData.arc = s / r; }      // its ring lies behind the fighters, high at the back and low in front, so the whole dragon stays in the picture
    else if (after < 0) { const k = clamp((time - dive) / 0.5); m.userData.arc = s / 6 * (1 - clamp(k * 3)); p.copy(from).lerp(at, k * k).setY(from.y + S(k * 2.2) * 2 * (1 - k) + (-1 - from.y) * k * k * k); m.userData.bite = 0.9; }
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
// ───────── Isa: one word, brushed across the sky with a brush as long as a house; then it falls ─────────
// its five strokes: points along each (0 to 1, down the sheet) and how wide the brush is pressed there. last.js writes the same word on paper
export const STROKES = [[[[0.15, 0.315], [0.32, 0.292], [0.6, 0.276], [0.87, 0.29]], [0.085, 0.062, 0.062, 0.1]], [[[0.27, 0.485], [0.5, 0.47], [0.73, 0.475]], [0.075, 0.056, 0.085]], [[[0.5, 0.1], [0.505, 0.4], [0.5, 0.7], [0.5, 0.95]], [0.095, 0.078, 0.075, 0.03]], [[[0.485, 0.5], [0.4, 0.63], [0.27, 0.76], [0.11, 0.86]], [0.07, 0.066, 0.052, 0.01]], [[[0.52, 0.5], [0.62, 0.63], [0.75, 0.75], [0.84, 0.81], [0.93, 0.82]], [0.035, 0.062, 0.1, 0.115, 0.012]]];
const along = (A, u) => { const f = u * (A.length - 1), i = Math.min(A.length - 2, Math.floor(f)), k = f - i, q = (j) => A[Math.max(0, Math.min(A.length - 1, j))], cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); return Array.isArray(A[0]) ? [0, 1].map((e) => cr(q(i - 1)[e], q(i)[e], q(i + 1)[e], q(i + 2)[e])) : q(i) + (q(i + 1) - q(i)) * k; };
// red says ink or its pale rim, green says when the brush gets there: the word is drawn once, and shown as far as uK
let WORDS = null; export const skyWord = () => {
  if (WORDS) return WORDS; const N = 512, K = document.createElement('canvas'), x = K.getContext('2d'); K.width = K.height = N; x.globalCompositeOperation = 'destination-over';
  const run = (more, red) => STROKES.forEach(([P, W], i) => { for (let j = 0; j <= 90; j++) { const u = j / 90, p = along(P, u), w = along(W, u) * 0.56 * (1 + 0.07 * S(j * 1.9)) + more; x.fillStyle = `rgb(${red},${Math.round(20 + 225 * (i + u) / 5)},0)`; x.beginPath(); x.arc(p[0] * N, p[1] * N, w * N, 0, 7); x.fill(); } }); run(0, 255); run(0.013, 0);
  const T = new THREE.CanvasTexture(K); T.anisotropy = 4;
  return (WORDS = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMap: { value: T }, uK: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D uMap; uniform float uK; varying vec2 vUv; void main(){ vec4 q = texture2D(uMap, vUv); if (q.a < 0.5 || q.g > uK) discard; gl_FragColor = vec4(q.r > 0.5 ? vec3(0.010, 0.007, 0.014) : vec3(0.78, 0.72, 0.60), 1.0); }' }));
};
function skyword(g, at, col, T) {
  const M = skyWord(), m = new THREE.Mesh(GEO.quad(), M), b = thing(g, 'brush', col, 0.01), H = 8.4, tip = V(), X = V(), n = V(), BLOT = Object.assign(['#1a1026', '#5a4a70', '#050308'], { dark: true }); let next = 0; m.renderOrder = 1; b.userData.whole = true; m.position.y = b.position.y = -40; g.scene.add(m); g.fx.decal(at, 3.2, 0x08060c, T + 1, 0.6);
  g.each(T - 0.03, (time) => {
    const away = at.clone().sub(g.camPos()).setY(0).normalize(), fall = clamp((time - T + 0.36) / 0.33) ** 2, q = clamp((time - 0.06) / (T - 0.9)), i = Math.min(4, Math.floor(q * 5)), u = Math.min(1, q * 5 - i), p = along(STROKES[i][0], u), off = clamp((time - T + 0.82) / 0.3);
    M.uniforms.uK.value = q >= 1 ? 1.1 : (20 + 225 * (i + u) / 5) / 255 + 0.002; m.position.copy(at).addScaledVector(away, 12 - 10.2 * fall).setY(9.4 - 6.3 * fall); m.lookAt(g.camPos()); m.scale.setScalar(H * (1 - 0.55 * fall)); m.updateMatrixWorld();
    tip.set(p[0] * 2 - 1, 1 - p[1] * 2, 0.02).applyMatrix4(m.matrixWorld); X.setFromMatrixColumn(m.matrixWorld, 0).normalize(); n.setFromMatrixColumn(m.matrixWorld, 2).normalize();
    b.position.copy(tip).addScaledVector(X, 6 * off).add(V(0, 8 * off * off, 0)); stand(b, UP.clone().addScaledVector(X, 0.62 + 0.12 * S(time * 9)).addScaledVector(n, 0.45).normalize(), n); b.scale.setScalar(Math.max(0.01, 12.5 * Math.min(1, time * 6) * (1 - off)));
    if (time > next && q < 1) { next = time + 0.06; g.fx.puffball(tip.clone().addScaledVector(n, 0.2), 0.2 + Math.random() * 0.22, BLOT, 0.8, -5, 1, { kind: 'blob' }); }
  }, () => g.scene.remove(m, b));
}
// ───────── Tarn: the road unrolls to the horizon, and down it comes one great fist ─────────
// it comes from the far side, so it stands behind the two of them and shows its knuckles
export const roadDir = (fwd, cam) => fwd.clone().multiplyScalar(-0.24).addScaledVector(cam, 0.95).normalize();
function longRoad(g, c, t, at, T) {
  const B = TONE.tarn, L = g.cine ? endLens(g.cine).lens : g.camPos(), d = roadDir(c.dirTo(t.pos).setY(0).normalize(), L.clone().sub(at).setY(0).normalize()), sd = V(-d.z, 0, d.x), P = (s, x, y = 0.06) => at.clone().addScaledVector(d, -s).addScaledVector(sd, x).setY(y);
  const PT = [P(122, 25, 108), P(94, -17, 72), P(68, 12, 41), P(46, -6, 18), P(27, 0, 4.2), P(12.5, 0), P(-3.6, 0)], CV = new THREE.CatmullRomCurve3(PT), wide = (u, tn) => { const x = tn.clone().cross(UP).normalize(), y = at.clone().setY(3).sub(CV.getPointAt(u)).normalize(), z = tn.clone().cross(y), h = clamp(z.length() / 0.75), k = 1 - clamp((u - 0.52) / 0.24); z.normalize(); if (z.dot(x) < 0) z.negate(); return x.lerp(z, k * k * (3 - 2 * k) * h * h).normalize(); };
  const R = road(g, PT, 8.4, T + 0.95, { wide, out: 0.7, tone: [0xf4f8ff, 0x4d5b80, 0x5c6c94, 0x5c6c94, 0x4d5b80, 0xf4f8ff], stay: true }), LEN = R.line.getLength(), S0 = 13, m = thing(g, 'fist', B, 0.01), q = V(), tn = V(); m.userData.whole = true; m.position.copy(at).setY(-30); let next = 0;
  const put = (time) => { const near = ease(clamp((time - 0.12) / 0.95)), k = clamp((time - T + 0.45) / 0.42), s = S0 - 5 * k * k, go = (84 - 69 * near - 2 * clamp((time - 1.07) / 1.1)) * (1 - k * k) + 0.5 * s * k * k, u = clamp((LEN - 3.6 - go) / LEN); R.line.getPointAt(u, q); R.line.getTangentAt(u, tn); m.scale.setScalar(Math.max(0.01, s * clamp(time * 5))); aim(m, tn, UP); m.position.copy(q).setY(q.y + 0.36 * s + 0.12 * S(time * 6)); };
  for (let j = 0; j < 4; j++) { const o = [[-0.34, 0.2], [0.34, 0.2], [-0.4, -0.12], [0.4, -0.12]][j]; g.fx.comet(() => (m.position.y < 0 ? null : m.position.clone().addScaledVector(sd, o[0] * S0).add(V(0, o[1] * S0, 0)).addScaledVector(d, -0.2 * S0)), 0.9, B, 0.3, T - 0.1); }
  put(0.02); g.each(T - 0.03, (time) => { put(time); if (time < next) return; next = time + 0.05; for (const e of [-1, 1]) g.fx.dust(m.position.clone().addScaledVector(sd, e * 3.4).setY(Math.max(0.1, m.position.y - 0.34 * S0)), 2, 3); g.fx.shake = Math.max(g.fx.shake, 0.12); }, () => g.scene.remove(m));
}
// ───────── Lin: palms on every side of them, and the ring of hands closes a beat at a time ─────────
export function sphere(g, t, col, T) {
  const N = 40, M = []; for (let i = 0; i < N; i++) { const y = 0.98 - 1.22 * (i + 0.5) / N, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, m = thing(g, 'palm', col, 0.01, i > 2); m.position.y = -30; M.push([m, V(C(a) * r, y, S(a) * r), i]); } let beat = -1;
  g.each(T - 0.02, (time) => {
    const mid = t.center(), e = toCam(g, t.pos), eye = g.camPos(), u = time / (T - 0.25) * 5, b = Math.floor(u), k = ease(clamp((u - b) * 2.4)), R = 7.0 - 3.9 * Math.min(1, (b + k) / 5);
    for (const [m, d, i] of M) { m.position.copy(mid).addScaledVector(d, R); if (m.position.y < 0.5) m.position.y = 0.5; const s = 1.75 * ease(clamp(time * 3.2 - i * 0.035)) * clamp((0.5 - d.dot(e)) / 0.2) * clamp((m.position.distanceTo(eye) - 2.6) / 2); m.visible = s > 0.02; if (!m.visible) continue; m.scale.setScalar(s); stand(m, UP.clone().addScaledVector(d, -d.y).add(V(0.02, 0, 0)), d.clone().negate()); m.userData.tick(time + i); }
    if (b !== beat && b > 0) { beat = b; g.fx.ring(mid, R + 0.9, Math.max(0.8, R - 1.6), 0.32, col[0], e, 0.1); g.fx.star(mid, 2.4, col, 0.14, 11); g.fx.shake = Math.max(g.fx.shake, 0.25); }
  }, () => M.forEach(([m]) => g.scene.remove(m)));
}
// ───────── Sora: painted kites fill the sky, and one hand holds all their strings ─────────
export const KITES = [['#ff4a3a', '#ffd24a', '#ffffff'], ['#1f8cff', '#ffffff', '#ff4a3a'], ['#ffc02a', '#e8402a', '#fff2e0'], ['#2fbf74', '#fff2a8', '#ff8a3a'], ['#9a5aff', '#ff8ac0', '#fff2a8'], ['#ff5a9a', '#ffffff', '#1f8cff'], ['#18c0d4', '#ff5a4a', '#ffe070']];
export const painted = (i, hero) => { const q = KITES[i % 7]; return Object.assign([q[0], '#ffffff', q[2]], { hero, sail: q[1] }); };
export function kiteSky(g, c, at, T) {
  const L = Array.from({ length: 20 }, (_, i) => { const m = thing(g, 'kite', painted(i, c.hero), 0.01, i > 4); m.position.y = -30; return { m, u: (i * 0.618) % 1, h: 3.6 + 6.4 * ((i * 0.382 + 0.1) % 1), r: 6.5 + 7 * ((i * 0.77) % 1), s: 1.9 + (i % 4) * 0.45, line: i % 3 === 0 ? g.fx.tether('#fff6e0', 0.05, T) : null }; });
  g.each(T, (time, dt, f) => { const w = at.clone().sub(g.camPos()).setY(0).normalize(), a0 = Math.atan2(w.z, w.x), sd = V(-w.z, 0, w.x), dive = clamp((time - T + 0.3) / 0.3) ** 2; L.forEach((k, i) => { const a = a0 + (k.u - 0.5) * 2.9 + 0.16 * S(time * 0.9 + i * 1.7); k.m.position.set(at.x + C(a) * k.r * (1 - 0.5 * dive), k.h * (1 - 0.45 * dive) + S(time * 2.1 + i) * 0.45, at.z + S(a) * k.r * (1 - 0.5 * dive)); k.m.scale.setScalar(Math.max(0.01, k.s * ease(clamp(time * 2.6 - i * 0.06)))); stand(k.m, UP.clone().addScaledVector(sd, 0.45 * S(time * 1.3 + i * 2)), w.clone().negate().add(V(0, -0.35, 0))); if (k.m.userData.tick) k.m.userData.tick(time + i); if (k.line) k.line.set(c.fig.hand(), k.m.position); }); }, () => L.forEach((k) => g.scene.remove(k.m)));
}
// one of them folds and drops like a stone, nose first; the floor and its paint go up
export function kiteDive(g, c, at, i) {
  const q = KITES[i % 7], m = thing(g, 'kite', painted(i, c.hero), 0.01, true), away = at.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-away.z, 0, away.x), from = at.clone().addScaledVector(away, 3.2).addScaledVector(sd, (i % 2 ? 1 : -1) * (2 + (i % 3))).setY(at.y + 10.5), d = at.clone().sub(from).normalize(); m.position.copy(from);
  g.each(0.42, (time, dt, f) => { m.position.lerpVectors(from, at, f * f); m.scale.setScalar(2.3 * Math.min(1, 0.3 + f * 4)); stand(m, d, away.clone().negate()); if (m.userData.tick) m.userData.tick(time * 2); }, () => {
    g.scene.remove(m); const p = at.clone().setY(at.y + 0.5), P = [q[0], '#ffffff', q[1]]; g.fx.star(p, 3.6, P, 0.16, 11); g.fx.ring(at.clone().setY(at.y + 0.15), 0.4, 6, 0.4, q[0], UP, 0.1); g.fx.puffball(p, 0.9, ['#e6dcc6', '#ffffff', '#8a7f6a'], 0.55, 0.9, 3, { kind: 'puff' }); g.fx.shards(p, 7, 0.6, new THREE.Color(q[1]).getHex(), P); g.fx.crack(at, 3.8); g.fx.decal(at, 2.1, 0x15120f, 8, 0.4); g.fx.shake = Math.max(g.fx.shake, 0.4); g.blast(at, 9, 70, true); });
}
// ───────── Ryo: the great taiji turns in the sky over them. (On the floor, from down there, it was a white line) ─────────
export function skyTaiji(g, at, col, T) {
  const m = thing(g, 'taiji', col, 0.01), W = thing(g, 'orb', ['#ffffff', '#ffffff', '#cfd6e4'], 1.9), K = thing(g, 'orb', Object.assign(['#3a3a44', '#8a8a98', '#101014'], { dark: true }), 1.9), n = V(); m.userData.whole = true; m.position.y = W.position.y = K.position.y = -30;
  g.each(T, (time) => { const eye = g.camPos(), away = at.clone().sub(eye).setY(0).normalize(), fall = clamp((time - T + 0.32) / 0.32) ** 2, r = 4.3 * (1 - clamp((time - T + 0.5) / 0.5) ** 2), a = time * 3.1;
    m.position.copy(at).addScaledVector(away, 9 - 6.4 * fall).setY(8.2 - 4.7 * fall); m.scale.setScalar(Math.max(0.01, (13 - 6 * fall) * ease(clamp(time * 1.9)))); n.copy(eye).sub(m.position).normalize().add(V(0, -0.55 * (1 - fall), 0)); m.lookAt(n.add(m.position)); m.rotateZ(-0.4 - time * 1.5);
    W.position.set(at.x + C(a) * r, 1.9, at.z + S(a) * r); K.position.set(at.x - C(a) * r, 1.9, at.z - S(a) * r); g.fx.trail(W.position, ['#ffffff', '#ffffff', '#cfd6e4'], 1.3, 0.35); for (let k = 0; k < 2; k++) g.fx.smoke.emit(K.position.clone().add(V(rnd(0.5), rnd(0.5), rnd(0.5))), V(0, 0.4, 0), 0.5, [1.1, 0.2], [0.03, 0.03, 0.05, 0.8], [0.05, 0.05, 0.08, 0], 1, 0.2); }, () => g.scene.remove(m, W, K));
}
// ───────── Dune: the towers of the buried city push up through the sand all round the far side ─────────
export function risingCity(g, at, col, T) {
  const lens = endLens(g.cine).lens, a0 = Math.atan2(lens.z - at.z, lens.x - at.x);
  [[1.78, 5.8, 4.8], [2.2, 6.4, 7.6], [2.68, 5.2, 5.8], [3.14, 7.4, 9.6], [-2.66, 5.4, 6.8], [-2.16, 6.6, 8.4], [-1.75, 5.6, 4.6]].forEach(([a, r, h], i) => { const q = at.clone().add(V(C(a0 + a) * r, 0, S(a0 + a) * r)), m = thing(g, 'tower', col, h, i % 2 === 1), lean = V(S(i * 2.1), 0, C(i * 1.7)).multiplyScalar(0.15); m.userData.whole = true; m.position.copy(q).setY(-30); let next = 0;
    g.each(T, (time) => { const k = ease(clamp((time - 0.05 - i * 0.07) / 1.5)); stand(m, UP.clone().add(lean.clone().multiplyScalar(1.7 - k)), lens.clone().sub(q)); m.position.copy(q).setY(-h + 0.84 * h * k + (k < 1 ? S(time * 47 + i) * 0.04 : 0)); if (time > next && k < 1) { next = time + 0.1; g.fx.dust(q.clone().add(V(rnd(1.4), 0.1, rnd(1.4))), 3, 2.6); } }, () => g.scene.remove(m)); });
}
// ───────── Slick: they roll in from the far side, one after another, very pleased with themselves, and stick ─────────
export function ooze(g, c, t, at, col, T) {
  sea(g, at, col, T + 0.6, 12); const L = endLens(g.cine).lens, w = at.clone().sub(L).setY(0).normalize(), sd = V(-w.z, 0, w.x);
  [[0.95, 0.75, 4.0], [-1, 0.6, 4.5], [0.42, 1, 5.4], [-0.45, 1, 6.2]].forEach(([x, z, s], i) => g.after(0.05 + i * 0.32, () => { const o = sd.clone().multiplyScalar(x).addScaledVector(w, z).normalize(), m = thing(g, 'slime', col, s), life = T - 0.05 - i * 0.32, r1 = 2.4 + 0.36 * s; m.userData.whole = true; let hit = false; const put = (time) => { const k = clamp(time / 0.62), hop = Math.abs(S(k * Math.PI * 2)) * (1 - k), sq = k < 1 ? 1 + 0.28 * hop : 1 - 0.24 * S(Math.min(1, (time - 0.62) * 5) * Math.PI) + 0.04 * S(time * 11 + i); m.position.copy(at).addScaledVector(o, r1 + (19 - r1) * (1 - k)).setY(0.45 * s * sq + 1.6 * hop); m.lookAt(L.x * 0.55 + at.x * 0.45, m.position.y, L.z * 0.55 + at.z * 0.45); m.scale.set(s * (2 - sq), s * sq, s * (2 - sq)); m.userData.tick(time); if (k >= 1 && !hit) { hit = true; for (let j = 0; j < 3; j++) g.fx.column(m.position.clone().addScaledVector(sd, (j - 1) * 0.42 * s).setY(0), 1.2 + (j % 2) * 0.7, 0.6, col[0], 0.6, 'cyl', 0, { flow: 'water' }); g.fx.shake = Math.max(g.fx.shake, 0.35); } }; put(0); g.each(life, put, () => g.scene.remove(m)); }));
}
// ───────── copies of the hero, on their feet, as big as they are ─────────
// Rook's run over them, wave after wave. Rue's step in one by one, every one behind another mask, and dance round them
export function crowd(g, c, t, at, col, T) {
  const rook = c.hero.style === 'smoke', n = rook ? 12 : 9, M = Array.from({ length: n }, () => { const m = g.clone(c.hero, rook ? 'dash' : 'a1s', col); m.position.set(0, -30, 0); g.scene.add(m); return m; }), L = endLens(g.cine).lens, cam = L.clone().sub(at).setY(0).normalize(), fwd = c.dirTo(t.pos).setY(0).normalize(), pose = (m, k, p) => { if (m.userData.step === k) return; m.userData.step = k; const f = m.userData.fig; f.plant = 'free'; f.snap(p); }; g.flock = M;
  if (rook) { const cycle = 2.0, S1 = 11, V1 = 10.5, gone = M.map(() => 0); g.each(T, (time) => M.forEach((m, i) => { const u = time - i * (cycle / n), w = Math.floor(u / cycle), x = (u - w * cycle) * V1 - S1, lane = -0.75 - 0.72 * ((i * 5) % 6) + (i % 4 === 0 ? 1.2 : 0); m.visible = u > 0 && x < 9; if (!m.visible) { if (u > 0 && gone[i] !== w + 1) { gone[i] = w + 1; g.fx.puffball(m.position.clone().setY(0.9), 0.8, col, 0.45, 1.1, 1, { kind: 'puff' }); } return; } const hop = Math.abs(x) < 1.7 ? 0.75 * (1 - (x / 1.7) ** 2) : 0; m.position.copy(at).addScaledVector(fwd, x).addScaledVector(cam, lane).setY(at.y + hop); m.rotation.y = Math.atan2(fwd.x, fwd.z); pose(m, hop > 0 ? 9 : Math.floor(time * 9 + i) % 2, hop > 0 ? (i % 2 ? 'k2s' : 'a4s') : Math.floor(time * 9 + i) % 2 ? 'run1' : 'run2'); if (Math.random() < 0.2) g.fx.dust(m.position, 1, 0.9); }), () => M.forEach((m) => g.scene.remove(m))); return; }
  const G = Array.from({ length: 5 }, (_, i) => { const q = KITES[[1, 0, 5, 2, 4][i]], k = thing(g, 'disc', Object.assign([q[0], '#ffffff', q[1]], { hero: c.hero }), 0.01, true); k.userData.whole = true; k.position.y = -30; return k; });      // the great masks look on, in a row across the sky, and come together at the end
  g.each(T, (time) => { const e = g.camPos(), away = at.clone().sub(e).setY(0).normalize(), sd = V(-away.z, 0, away.x), shut = clamp((time - T + 0.4) / 0.4) ** 2; G.forEach((k, i) => { const x = (i - 2) * (1 - shut), s = (4.4 - Math.abs(i - 2) * 0.55) * ease(clamp((time - 0.1 - i * 0.13) * 3.4)); k.position.copy(at).addScaledVector(away, 9 - Math.abs(x) * 0.9).addScaledVector(sd, x * 4.5).setY(6.6 - 0.5 * Math.abs(x) - 2.6 * shut + 0.22 * S(time * 3 + i * 1.4)); k.lookAt(e); k.rotateZ(0.16 * S(time * 2.4 + i * 2.1)); k.scale.setScalar(Math.max(0.01, s)); }); }, () => G.forEach((k) => g.scene.remove(k)));
  const P = ['a1s', 'k2s', 'a3s', 'a2s', 'rks', 'a4s'], K = M.map((m, i) => { const q = KITES[i % 7], k = thing(g, 'disc', Object.assign([q[0], '#ffffff', q[1]], { hero: c.hero }), 0.01, i > 2); k.position.y = -30; return k; });
  g.each(T, (time) => { const eye = g.camPos(); M.forEach((m, i) => { const go = ease(clamp((time - i * 0.13) / 0.4)), a = i / n * TAU + time * 0.95, r = 2.7 + (i % 2) * 1.5 + 5 * (1 - go), w = V(C(a), 0, S(a)); m.position.copy(at).addScaledVector(w, r); m.visible = K[i].visible = go > 0 && m.position.distanceTo(eye) > 3.4; if (!m.visible) return; m.rotation.y = Math.atan2(-w.x, -w.z); const b = Math.floor(time * 3.2 + i * 0.7); pose(m, b, P[(b + i) % 6]); m.updateMatrixWorld(true); const h = m.userData.fig.b && m.userData.fig.b.head; if (h) h.getWorldPosition(K[i].position); else K[i].position.copy(m.position).setY(1.65); K[i].position.addScaledVector(w, -0.17).add(V(0, 0.09, 0)); K[i].scale.setScalar(0.46 * go); K[i].lookAt(K[i].position.clone().sub(w)); }); }, () => { M.forEach((m) => g.scene.remove(m)); K.forEach((k) => { if (k.visible) g.fx.shards(k.position.clone(), 6, 0.7, 0xf6eee6, col); g.scene.remove(k); }); });
}
// ───────── a jet of steam out of the floor or a valve: a point where it starts, wide and torn at its head. now: it stands there from its first frame ─────────
export function jetOf(g, at, dir, col, L, w, T, now) {
  const m = steam(g.fx.dye(col)); m.userData.fx = 1; m.quaternion.setFromUnitVectors(UP, dir); m.position.copy(at); g.scene.add(m);
  const put = (time) => { const k = now ? 1 : 1 - (1 - clamp(time * 6)) ** 3; m.scale.set(Math.max(0.01, w * (0.5 + 0.5 * k)), Math.max(0.01, L * k), 1); m.material.userData.age(clamp((time / T - 0.6) / 0.4)); }; put(0); g.each(T, put, () => g.scene.remove(m)); return m;
}
// every valve on the main goes, one after another, and the floor lets go too
export function meltdown(g, at, col, T) {
  const L = endLens(g.cine).lens, f = L.clone().sub(at).setY(0).normalize(), x0 = UP.clone().cross(f).normalize(), s = 4.5, o = at.clone().addScaledVector(f, -1.6), m = thing(g, 'steammain', col, s); m.userData.whole = true; m.position.copy(o).setY(-20);
  g.each(T, (time) => { stand(m, UP, f); m.position.copy(o).setY(0.3 - 5 * (1 - ease(clamp(time / 0.55))) + 0.035 * S(time * 80) * clamp(time - 0.5)); }, () => g.scene.remove(m));
  rain(g, T - 0.85, 11, (k) => g.after(0.5, () => { const i = (k * 3) % 5, a = Math.PI * (1 - (i + 0.5) / 5), d = x0.clone().multiplyScalar(C(a)).addScaledVector(UP, S(a)); jetOf(g, o.clone().addScaledVector(x0, C(a) * 0.95 * s * 1.2).setY(0.3 + S(a) * 0.82 * s * 1.2), d, col, 3.6, 1.1, 0.85); g.fx.shake = Math.max(g.fx.shake, 0.2); }));
}
// what a blast drives over the floor: cloud after cloud rolling out round the far half, low: dust, with a breath of their colour in it. (Strands of light stood there, and read as grass or splinters)
export function rolling(g, p, col, R = 6.8, T = 0.8) {
  const e = g.cine && g.cine.wide ? endLens(g.cine).lens : g.camPos(), a0 = Math.atan2(p.z - e.z, p.x - e.x), own = ['smoke', 'steam', 'spore', 'sand', 'salt'].includes(g.fx.style), a = new THREE.Color(col[0]).lerp(new THREE.Color(0xd8cdb8), own ? 0.42 : 0.76), tone = ['#' + a.getHexString(), '#ffffff', '#' + a.clone().multiplyScalar(0.4).getHexString()];
  for (let i = 0; i < 13; i++) { const an = a0 + (i / 12 - 0.5) * 4.1 + rnd(0.1), o = V(C(an), 0, S(an)), w = 0.8 + (i % 3) * 0.24, r1 = R * (0.84 + 0.08 * (i % 3)), m = cloud(tone); g.scene.add(m); const put = (f) => { const k = 1 - (1 - f) ** 2.4, s = w * (0.5 + k); m.position.copy(p).addScaledVector(o, 1.2 + (r1 - 1.2) * k).setY(0.42 * s); m.scale.set(s * 1.25, s * 0.8, s); m.material.userData.age(clamp((f - 0.45) / 0.55)); }; put(0.06); g.each(T, (time, dt, f) => put(0.06 + 0.94 * f), () => g.scene.remove(m)); }
}

// ───────── the storm: a lid of cloud and what comes out of it ─────────
export function storm({ g, at, col, T }) {
  const fx = g.fx, base = new THREE.Color(col[2]).lerp(new THREE.Color(0x3a3d52), 0.6), tone = ['#' + base.clone().lerp(new THREE.Color(0xffffff), 0.22).getHexString(), '#ffffff', '#' + base.clone().multiplyScalar(0.4).getHexString()];
  for (let i = 0; i < 15; i++) { const m = cloud(tone), a0 = i * 2.4, r = 0.8 + (i % 5) * 2.1, w = 1.9 + (i % 3) * 0.7; m.position.copy(at).setY(11); m.scale.setScalar(0.01); g.scene.add(m); g.each(T + 0.7, (time, dt, f) => { const k = ease(clamp(time * 2.4)), a = a0 + time * 0.9; m.position.set(at.x + C(a) * r * k, 11.2 + (i % 3) * 0.8, at.z + S(a) * r * k); m.scale.set(w * k * 1.5, w * k * 0.8, w * k * 1.5); m.material.userData.age(f > 0.8 ? (f - 0.8) * 5 : 0); }, () => g.scene.remove(m)); }
  rain(g, T - 0.25, 17, (k) => g.after(0.2, () => { const mid = k % 4 === 0, p = mid ? at.clone().add(V(rnd(0.6), 0, rnd(0.6))) : spot(at, 12, 3); fx.bolt(p.clone().add(V(rnd(3), 11.2, rnd(3))), p, col[0], mid ? 0.42 : 0.32, mid ? 1.15 : 0.45, mid ? 4 : 3); fx.flash(p.clone().setY(4), col[0], 160, 0.2, 45); fx.ring(p.clone().setY(0.15), 0.3, mid ? 6 : 3.4, 0.35, col[0], UP, 0.12); fx.star(p.clone().setY(0.6), mid ? 5 : 2.8, col, 0.16, 11); fx.embers(p, col, 12); if (mid) fx.crack(p, 3.5); g.blast(p, 4, 30, true); fx.shake = Math.max(fx.shake, mid ? 0.4 : 0.25); }));
}

// ───────── the eclipse: the dark disc stands behind them wherever the camera is ─────────
export function behind(g, shape, col, size, T, at, y = 8.4, far = 12) { const m = thing(g, shape, col, 0.01); m.position.copy(at).setY(-30); g.each(T, (time, dt, f) => { const away = at.clone().sub(g.camPos()).setY(0).normalize(); m.scale.setScalar(Math.max(0.01, size * ease(clamp(time * 2)) * (f > 0.93 ? (1 - f) / 0.07 : 1))); m.position.copy(at).addScaledVector(away, far).setY(y); m.lookAt(g.camPos()); if (shape === 'wheel') { m.rotateY(Math.PI / 2); m.rotateX(time * 1.6); } if (m.userData.tick) m.userData.tick(time); }, () => g.scene.remove(m)); return m; }
// the light goes out: a disc of their colour hangs behind the one who is hit, and a black one slides over it until only the rim burns
const DISC = new Map(), disc = (c, k = 1) => { const key = String(c) + k; if (!DISC.has(key)) DISC.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false })); return DISC.get(key); }, ROUND = new THREE.CircleGeometry(1, 56);
export const shutter = () => new THREE.ShaderMaterial({ uniforms: { uOff: { value: new THREE.Vector2(3, 0) } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec2 uOff; varying vec2 vP; void main(){ if (length(vP - uOff) > 0.99) discard; gl_FragColor = vec4(0.0024, 0.0018, 0.0033, 1.0); }' });
function goingOut(g, at, col, T, size = 5.2, y = 8.6, far = 13, wait = 0.25, over = T * 0.62) {
  const G = new THREE.Group(), put = (r, m, x, yy, z) => { const o = new THREE.Mesh(ROUND, m); o.scale.setScalar(r); o.position.set(x, yy, z); G.add(o); return o; }, lit = new THREE.Color(col[0]), hi = lit.clone().lerp(new THREE.Color(0xffffff), 0.28);
  put(1.05, disc(0x08060c), 0, 0, 0); put(1, disc('#' + lit.getHexString(), 0.95), 0, 0, 0.02); put(0.86, disc('#' + hi.getHexString(), 0.9), -0.06, 0.06, 0.03); for (const [x, yy, r] of [[-0.35, 0.3, 0.17], [0.2, -0.4, 0.22], [0.42, 0.28, 0.1], [-0.5, -0.25, 0.11], [0.02, 0.1, 0.08]]) put(r, disc('#' + lit.getHexString(), 0.72), x, yy, 0.04);
  const cover = new THREE.Mesh(ROUND, shutter()), rays = mesh(GEO.quad(), mat('star', g.fx.dye(col), { a: 23, op: 0.95 }), 1); rays.position.z = -0.05; cover.position.z = 0.08; G.add(rays, cover); G.position.copy(at).setY(-40); g.scene.add(G);
  g.each(T, (time, dt, f) => { const away = at.clone().sub(g.camPos()).setY(0).normalize(), k = ease(clamp((time - wait) / over)), full = clamp((k - 0.93) / 0.07); G.position.copy(at).addScaledVector(away, far).setY(y); G.lookAt(g.camPos()); G.scale.setScalar(Math.max(0.01, size * ease(clamp(time * 3)) * (f > 0.95 ? (1 - f) * 20 : 1))); cover.material.uniforms.uOff.value.set(2.4 * (1 - k), 0.5 * (1 - k)); rays.scale.setScalar(0.01 + full * (4.3 + 0.25 * S(time * 21))); rays.rotation.z = time * 0.5; rays.material.userData.age(0.12); }, () => g.scene.remove(G));
}
const NIGHT = Object.assign(['#39449e', '#a9b4ff', '#1a1e4c'], { hero: { style: 'chi', id: 'night' } });      // hands out of the dark: black on black they could not be told apart
export function eclipse({ g, c, t, at, col, shape, T }, swarm) {
  const fx = g.fx; if (shape === 'palm') goingOut(g, at, ['#cdd4fa', '#ffffff', '#8f9bec'], T, 8.6, 6.6, 15, T - 1.05, 0.8); else if (shape === 'bird' || shape === 'moon' || shape === 'bolt') goingOut(g, at, col, T); else behind(g, shape, col, shape === 'wheel' ? 8 : 4.2, T, at);
  if (shape === 'bird') { swarm({ g, t, col, shape, T }); rain(g, T - 0.6, 6, () => strikeAt(g, c, spot(at, 6, 1.5), col, '', false, 'feather', 2)); }
  else if (shape === 'palm') {      // hands come up all round out of the dark and close on them
    const pool = mesh(GEO.quad(), mat('pool', Object.assign([...col], { dark: true }), { b: 1.2 }), 2); pool.rotation.x = -Math.PI / 2; g.scene.add(pool); g.each(T, (time) => { pool.position.copy(at).setY(0.06); pool.scale.setScalar(0.5 + 8.5 * ease(clamp(time * 1.6))); }, () => g.scene.remove(pool));
    const cam = toCam(g, at), a0 = Math.atan2(-cam.z, -cam.x);      // behind them and to both sides, never between them and the lens
    for (let i = 0; i < 7; i++) { const a = a0 + (i - 3) * 0.62, r = 4.6 + (i % 2) * 1.1, out = V(C(a), 0, S(a)), s = 6.4 - Math.abs(i - 3) * 0.7, m = thing(g, 'nighthand', NIGHT, s, i > 3); m.userData.whole = true; m.traverse((o) => { if (o.userData.ink) { o.material = inkM(1.5); o.material.color.set('#aab4ff'); } else if (o.material && o.material.userData.beast) { o.material.color.setRGB(0.13, 0.12, 0.2); o.material.userData.beast.uRim.value.setRGB(0.02, 0.02, 0.05); } }); m.position.copy(at).setY(-20); g.each(T, (time) => { const k = ease(clamp((time - 0.15 - i * 0.1) * 3)), shut = clamp((time - T + 0.5) / 0.4); stand(m, UP.clone().addScaledVector(out, 0.3 - 1.5 * shut * shut).addScaledVector(V(-out.z, 0, out.x), 0.14 * S(time * 3 + i)), out.clone().negate()); m.position.copy(at).addScaledVector(out, r * (1 - 0.35 * shut)).setY(s * (-0.6 + 1.02 * k)); m.userData.tick(0.14 + 0.07 * S(time * 4 + i) + 0.4 * shut); }, () => g.scene.remove(m)); }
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
const offWay = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, u = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / Math.max(1e-4, dx * dx + dz * dz)); return Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u); };
export function sea(g, at, col, T, R = 13) { const m = mesh(GEO.quad(), mat('pool', g.fx.dye(col), { b: 1, a: 1.6 }), 2); m.rotation.x = -Math.PI / 2; m.position.copy(at).setY(0.055); g.scene.add(m); const N = g.cine, keep = N && N.cast && N.foe ? [hitLens(N.cast, N.foe, N.shot === 'tall').setY(0), N.cast.pos.clone().setY(0)] : []; g.each(T, (time, dt, f) => { m.scale.setScalar(0.5 + R * ease(clamp(time * 1.4))); m.material.userData.age(f > 0.9 ? (f - 0.9) * 8 : 0); if (Math.random() < 0.22) { const p = spot(at, R * 0.7, 2); if (keep.every((q) => q.distanceTo(p.clone().setY(0)) > 4.2) && (!keep.length || offWay(p, keep[0], N.foe.pos) > 2.6)) g.fx.column(p, 1.6 + Math.random(), 0.6, col[0], 0.5, 'cyl', 0, { flow: 'water' }); } }, () => g.scene.remove(m)); }
// waves that come in from the far side and the two flanks and break on them (they ran under the camera). The last has broken
// before the close shot of the caster: thirty metres wide, it rolled over the lens and hid them
export function flood({ g, at, col, T }, wave) {
  sea(g, at, col, T + 0.6, 12);
  [[0.9, 0.9], [-1, 0.8], [0.1, 1], [-0.35, 1]].forEach(([x, z], k) => g.after(0.1 + k * (T - 1.3) / 4, () => { const away = at.clone().sub(g.camPos()).setY(0).normalize(), sd = V(-away.z, 0, away.x), big = k === 3, from = at.clone().addScaledVector(sd, x * 20).addScaledVector(away, z * 24), dir = at.clone().sub(from).normalize(), L = from.distanceTo(at) - 1, m = g.fx.crescent(col[0], big ? 30 : 20, big ? 13 : 8); m.position.copy(from); m.rotation.y = Math.atan2(dir.x, dir.z); g.each(0.85, (time, dt, f) => { m.position.copy(from).addScaledVector(dir, L * f).setY(big ? 2.6 : 1.8); m.userData.age(f * 0.4); if (Math.random() < 0.7) g.fx.burst(m.position.clone().add(V(-dir.z, 0, dir.x).multiplyScalar(rnd(big ? 9 : 6))).setY(big ? 5 : 3.4), ['#ffffff', col[0], col[2]], 3, 6, [0.5, 0.06], 0.5, 3); }, () => { g.scene.remove(m); for (const q of ring(at, 5, 2.6, 0, k)) g.fx.column(q, big ? 6 : 3.2, 1.1, col[0], 0.7, 'cyl', 0, { flow: 'water' }); g.fx.shake = Math.max(g.fx.shake, 0.4); }); }));      // measured from where the lens is as each one starts
}
// the last blast: a drawn burst, a wall going out over the floor, and no fog over the one who was hit
const BARE = new Set(['noct', 'yara']);      // one line, one arrow: nothing else on the floor
export function boom(g, c, p, col, light) {      // light: something great stands there, and the clouds would hide it
  if (c.hero.id === 'noct') { g.fx.star(p.clone().setY(1.4), 4.5, col, 0.14, 13); return; }
  const fx = g.fx, st = c.hero.style, fire = isFire(st), back = p.clone().sub(g.cine && g.cine.wide ? endLens(g.cine).lens : g.camPos()).setY(0).normalize(), q = p.clone().addScaledVector(back, 2.8);
  fx.star(p.clone().setY(1.6), light ? 8.5 : 11, col, light ? 0.18 : 0.24, light ? 13 : 19); for (let i = 0; i < (light ? 0 : 7); i++) { const a = i * 2.4, r = 1 + (i % 3) * 1.3; g.after((i % 4) * 0.035, () => fx.puffball(q.clone().add(V(C(a) * r, 1.0 + (i % 3) * 1.25, S(a) * r)), 1.4 + (i % 3) * 0.4, col, 0.6 + (i % 3) * 0.12, 2.4, 1, { kind: 'blob', fire })); }
  if (fire || isWet(st) && st !== 'steam') fx.wall(p.clone().setY(0.02), 1.4, 6.5, 1.7, col, fire ? 'flame' : 'water', 0.7, true); else if (!BARE.has(c.hero.id)) rolling(g, p, col);      // only its far side, and it stops short of the lens (at 17 m it rolled over the camera)
}

// ───────── Lux: a road of six colours ─────────
// laid along a curve, six bands and a kerb of ink on each side, with a broken white line down the middle; it is rolled out from
// its far end. wide(u, along) gives the direction across it, so that it can lie flat or lean toward the lens
const BANDS = [0xff3a3a, 0xff9a26, 0xffe23c, 0x3fe06c, 0x3a98ff, 0x9a4cff];
let ROADM = null;      // the same two materials for every road: thrown away with it, their shaders were built anew in the middle of the ultimate
export function road(g, pts, w, T, { wide, out = 0.5, keep = 0.3, tone = BANDS, stay = false } = {}) {
  const line = new THREE.CatmullRomCurve3(pts), N = 150, pos = [], cols = [], idx = [], dash = [], edges = [-0.045, 0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1, 1.045], c0 = new THREE.Color(), a = V(0, 0, 0), up = V(0, 1, 0);
  for (let i = 0; i <= N; i++) { const u = i / N, p = line.getPointAt(u), tn = line.getTangentAt(u), x = wide ? wide(u, tn) : tn.clone().cross(up).normalize(), lift = x.clone().cross(tn).normalize().multiplyScalar(0.05); if (lift.y < 0) lift.negate();
    for (let b = 0; b < 8; b++) for (const e of [edges[b], edges[b + 1]]) { a.copy(p).addScaledVector(x, (e - 0.5) * w); if (b === 0 || b === 7) a.sub(lift); pos.push(a.x, a.y, a.z); c0.setHex(b === 0 || b === 7 ? 0x0b0b10 : tone[b - 1]); cols.push(c0.r, c0.g, c0.b); }
    if (i < N) for (let b = 0; b < 8; b++) { const o = i * 16 + b * 2, n = o + 16; idx.push(o, n, o + 1, o + 1, n, n + 1); }
    if (i < N && i % 4 < 2) { const p1 = line.getPointAt((i + 1) / N); for (const [q, s] of [[p, -1], [p1, -1], [p, 1], [p, 1], [p1, -1], [p1, 1]]) { a.copy(q).add(lift).addScaledVector(x, s * w * 0.022); dash.push(a.x, a.y, a.z); } } }
  const G = new THREE.Group(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dash, 3));
  const M = (ROADM ||= [new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false })]), m = new THREE.Mesh(geo, M[0]), d = new THREE.Mesh(dg, M[1]); m.frustumCulled = d.frustumCulled = false; G.add(m, d); G.userData.fx = stay ? 0 : 1; G.userData.whole = true; g.scene.add(G);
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
