// face.js: every hero's face, drawn (Ray, 2026-12-24: "overall improvement on character appearance design").
// The kit's faces were a few flat shapes: from the fight camera two dots. A face is now a drawing on a canvas, with lids,
// lashes, an iris that is lit from below, brows, a nose, a mouth, and what makes it that hero's (a scar, stubble, tiger marks,
// a glow under a hood). One sheet per hero holds six expressions; it is laid on the front of the head as a thin mask.
//   LOOK[id]: words, see `read`. kind: how the eyes and brows are built (KIND). Anything not said comes from the hero's look.
//   faceSheet(hero) -> { canvas, cells }: drawn once and kept. faceMask(headGeometry): the front of the head, with its uvs.
import * as THREE from 'three';

export const CELLS = ['calm', 'angry', 'shout', 'hurt', 'blink', 'smile'];      // three across, two down
const S = 320, X0 = -0.1, Y0 = 1.485, M = 0.2;      // pixels a cell; the piece of the head it covers, in metres (20 cm square)
const px = (x) => (x - X0) / M * S, py = (y) => S - (y - Y0) / M * S, sz = (m) => m / M * S;

// h: how far the eye opens (m), w: its width, tilt: how much the outer corner is raised, lid: how much of the iris the upper lid hides,
// brow: [thickness, height over the eye, slope (+ = angry)], ir: the iris's half width, m: the resting mouth
const KIND = {
  soft: { w: 0.05, h: 0.036, tilt: 0.002, lid: 0.12, brow: [0.0052, 0.013, -0.05], ir: 0.0165, m: 'smile' },
  sharp: { w: 0.051, h: 0.0265, tilt: 0.006, lid: 0.2, brow: [0.0064, 0.0095, 0.14], ir: 0.0145, m: 'line' },
  fierce: { w: 0.051, h: 0.025, tilt: 0.0085, lid: 0.24, brow: [0.0085, 0.006, 0.3], ir: 0.0132, m: 'frown' },
  stern: { w: 0.046, h: 0.0195, tilt: 0.002, lid: 0.28, brow: [0.0095, 0.0055, 0.16], ir: 0.0122, m: 'frown' },
  calm: { w: 0.051, h: 0.0245, tilt: 0.003, lid: 0.36, brow: [0.0055, 0.0125, 0.02], ir: 0.0155, m: 'line' },
  grin: { w: 0.05, h: 0.03, tilt: 0.004, lid: 0.14, brow: [0.007, 0.0115, 0.06], ir: 0.015, m: 'grin' },
  child: { w: 0.053, h: 0.043, tilt: 0.0, lid: 0.08, brow: [0.0045, 0.013, -0.08], ir: 0.0195, m: 'smile' },
};
// iris colour first, then: kind, m:<mouth>, lips:<colour>, shade:<eye shadow colour>, brow:<colour>, glow (lit eyes, no whites), and marks
const LOOK = {
  kael: '#28b8e0 sharp m:smirk', nyra: '#4f9ce6 sharp lips:#c77f86', fenn: '#b47aff fierce glow', isolde: '#7fc4ee calm lips:#c98a92 shade:#b9cdea', brakk: '#e0a030 stern scarbrow', pyra: '#ff8a1e fierce lips:#b8433a',
  gale: '#27b98a soft m:line', ashka: '#ff7a1e fierce lava lips:#7a3428', dyna: '#c98a1e grin freckles', vesper: '#ff3a50 sharp glow', orin: '#e04dff fierce m:smirk', mira: '#aab6d8 calm lips:#b98088', noct: '#5ad6c8 sharp glow oneeye',
  bando: '#7a9a2a grin', aldric: '#ffd86a stern glow', sen: '#a84a78 calm', vega: '#e8b030 calm shade:#7a3ab0 lips:#8a3a5a gem', tessa: '#5a9a5a sharp m:smirk freckles lips:#c4625a', jax: '#7f98a8 stern stubble scarcheek brim', ferra: '#5a88d8 fierce warpaint lips:#a8433a', kiri: '#c8324a soft m:line lips:#c8283c',
  tarn: '#3a86ff fierce', maren: '#2a9d8f calm lips:#a8584a', yara: '#d8a010 sharp freckles lips:#b8605a', brann: '#a8542a fierce scarbrow bags', rook: '#1fb0a2 grin', sable: '#9a6cff sharp shade:#3a1a5a lips:#8a4a6a', dune: '#f0c860 calm shade:#8a5a2a cowl', moro: '#8f95c8 sharp bags lids',
  pell: '#d84ab8 sharp', hollis: '#6a994e closed old', kestra: '#ff8a2a fierce lips:#c03038 shade:#b04a2a', ivo: '#ffb703 fierce scarbrow', nami: '#48c4ea sharp fangs gills lips:#5a88a0', lin: '#4fb6c8 calm lips:#c98a88', corvin: '#a04ae0 sharp glow oneeye', thorne: '#c8b860 sharp gaunt',
  ume: '#a86ae8 child blush', tarek: '#b08a2a stern stubble scarcheek', isa: '#b0304a calm shade:#d8425a lips:#c8283c flower', garo: '#dfe8f4 stern glow', mika: '#8fa0f0 sharp lips:#b06a88', oda: '#8a5a2a closed dot', convergence: '#ffffff calm glow cracks', vex: '#e63946 fierce odd:#5aa0ff',
  zara: '#d8a030 soft m:smirk lips:#c0202c mole shade:#7a3a2a', coda: '#e04aa8 child m:smile blush lips:#d8608a', vesna: '#e01020 sharp shade:#5a1020 lips:#8a1020 tear', apis: '#e8940a child m:grin blush', hex: '#80ffdb fierce lips:#4a5f5c shade:#2c4a4a stitches cowl', lux: '#35c0ee sharp shade:#d8a83a lips:#b8686a', fumi: '#d8a83a stern',
  slick: '#1f5a3a slime', kova: '#f0a020 fierce tiger fangs m:grin', hart: '#4a9a4a sharp', elixa: '#a05af0 child manic lips:#a8487a', tor: '#cfe8ff stern glow', opal: '#ee5aa8 child m:smile blush star lips:#d8608a', taro: '#6a4a2a stern', rue: '#c8323c soft', mako: '#ffb84a stern', sora: '#e8486a child plaster blush',
  ryo: '#6a4a34 calm', itsuki: '#ff2036 sharp m:smirk shade:#8a1626', itsuki2: '#b05aff fierce shade:#4a1a7a runes',
};
const C = (v) => new THREE.Color(v), css = (c, a = 1) => { const s = c.getStyle ? c : C(c); const q = s.clone().convertLinearToSRGB(); return `rgba(${Math.round(q.r * 255)},${Math.round(q.g * 255)},${Math.round(q.b * 255)},${a})`; }, mix = (a, b, k) => C(a).lerp(C(b), k);
const lum = (c) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

// hair over the whole forehead, or a hat: a shade below it
const FRINGE = new Set('kael bando dyna rook pell apis kova sora coda hart zara tarn vex jax tarek'.split(' '));
function read(hero) {
  const L = hero.look || {}, w = (LOOK[hero.id] || '').split(' '), o = { iris: C('#6a5a4a'), kind: L.face || (L.gender === 'f' ? 'soft' : 'sharp'), marks: new Set(), fem: L.gender === 'f' };
  w.forEach((t, i) => { if (!t) return; if (i === 0) { o.iris = C(t); return; } const [k, v] = t.split(':'); if (KIND[k]) o.kind = k; else if (v) o[k] = v; else o.marks.add(k); });
  o.K = Object.assign({}, KIND[o.kind] || KIND.sharp); o.skin = C(L.skin || 0xe0b088); o.hair = C(L.hair || '#2a2228'); o.dark = lum(o.skin) < 0.08;
  // the lines of a face are drawn in a deep shade of its skin, not in black: black lines are for the outline
  o.line = o.dark ? mix(o.skin, '#000000', 0.72) : mix(o.skin, '#2a0c14', 0.78); o.shadow = mix(o.skin, o.dark ? '#120608' : '#8a3a3e', 0.5); o.lash = mix(o.hair, '#120c14', lum(o.hair) > 0.25 ? 0.95 : 0.8);
  o.browC = o.brow ? C(o.brow) : lum(o.hair) > 0.42 ? mix(o.hair, '#5a5468', 0.55) : mix(o.hair, '#140c10', 0.35); if (Math.abs(lum(o.browC) - lum(o.skin)) < 0.05) o.browC = o.dark ? mix(o.browC, '#000000', 0.75) : mix(o.browC, '#1a0c10', 0.6);
  o.bald = /bald|mohawk/.test((hero.look || {}).hairStyle || ''); if (o.marks.has('glow')) o.glow = true; o.fringe = FRINGE.has(hero.id); return o;
}

// one drawn face. x: the canvas, already moved to its cell; e: the expression
function paint(x, o, e) {
  const K = o.K, F = o.fem, glow = o.glow, kid = o.kind === 'child', line = css(o.line), closed = o.marks.has('closed'), slime = o.marks.has('slime');
  const path = (pts, close) => { x.beginPath(); pts.forEach((p, i) => (i ? (p.length === 4 ? x.quadraticCurveTo(p[0], p[1], p[2], p[3]) : p.length === 6 ? x.bezierCurveTo(...p) : x.lineTo(p[0], p[1])) : x.moveTo(p[0], p[1]))); if (close) x.closePath(); };
  // a stroke that swells and tapers, as a brush makes it: points in metres, widths at the start, the middle and the end
  const brush = (P, w0, w1, w2, col) => { const q = []; for (let i = 0; i <= 16; i++) { const t = i / 16; let a; if (P.length === 3) { const u = 1 - t; a = [u * u * P[0][0] + 2 * u * t * P[1][0] + t * t * P[2][0], u * u * P[0][1] + 2 * u * t * P[1][1] + t * t * P[2][1]]; } else a = [P[0][0] + (P[1][0] - P[0][0]) * t, P[0][1] + (P[1][1] - P[0][1]) * t]; q.push([px(a[0]), py(a[1]), sz(t < 0.5 ? w0 + (w1 - w0) * t * 2 : w1 + (w2 - w1) * (t * 2 - 1)) / 2]); }
    x.beginPath(); const L = [], R = []; q.forEach((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(16, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; L.push([p[0] - dy / n * p[2], p[1] + dx / n * p[2]]); R.unshift([p[0] + dy / n * p[2], p[1] - dx / n * p[2]]); }); L.concat(R).forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fillStyle = col; x.fill(); };
  const blob = (cx, cy, r, col, a, sy = 1) => { x.save(); x.translate(px(cx), py(cy)); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, sz(r)); g.addColorStop(0, css(col, a)); g.addColorStop(1, css(col, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, sz(r), 0, 7); x.fill(); x.restore(); };
  const sh = (a) => css(o.shadow, a);

  // the shade of the hair on the forehead, and the hollow beside the nose
  if (!glow && o.fringe) { const g = x.createLinearGradient(0, py(1.683), 0, py(1.638)); g.addColorStop(0, sh(0.55)); g.addColorStop(1, sh(0)); x.fillStyle = g; x.fillRect(0, 0, S, py(1.638)); }
  if (o.marks.has('brim') || o.marks.has('cowl')) { const hat = o.marks.has('brim'), g = x.createLinearGradient(0, 0, S, 0), k = o.dark ? 0.62 : 0.5; g.addColorStop(0, sh(0)); g.addColorStop(0.16, sh(k)); g.addColorStop(0.84, sh(k)); g.addColorStop(1, sh(0)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(S, 0); if (hat) { x.lineTo(S, py(1.606)); x.quadraticCurveTo(px(0), py(1.588), 0, py(1.612)); } else { x.lineTo(S, py(1.62)); x.quadraticCurveTo(px(0.05), py(1.632), px(0.012), py(1.637)); x.quadraticCurveTo(px(-0.05), py(1.626), 0, py(1.6)); } x.closePath(); x.fill(); }
  if (glow) { blob(0, 1.6, 0.095, C('#05040a'), 0.92, 1.1); blob(0, 1.6, 0.11, C('#05040a'), 0.6, 1.0); }      // a face in the shadow of its hood or its visor
  if (o.marks.has('gaunt') || o.marks.has('bags')) for (const k of [-1, 1]) blob(k * 0.058, 1.552, 0.024, o.shadow, 0.4, 1.5);
  if (o.marks.has('blush') || (F && !glow && o.kind === 'soft')) for (const k of [-1, 1]) { blob(k * 0.054, 1.571, 0.017, C('#ff5a6a'), o.dark ? 0.2 : 0.32, 0.62); if (o.marks.has('blush')) for (let i = 0; i < 3; i++) brush([[k * (0.049 + i * 0.005), 1.5735], [k * (0.047 + i * 0.005), 1.568]], 0.0007, 0.001, 0.0006, css(C('#e8424e'), 0.55)); }
  if (o.marks.has('stubble')) { x.save(); x.beginPath(); x.ellipse(px(0), py(1.527), sz(0.056), sz(0.036), 0, 0, 7); x.clip(); blob(0, 1.52, 0.062, C('#1c1410'), 0.5, 0.72); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.fillStyle = 'rgba(24,16,12,0.5)'; for (let i = 0; i < 260; i++) { const a = (r() - 0.5) * 0.11, b = 1.492 + r() * 0.066; if (Math.abs(a) < 0.017 && b > 1.529 && b < 1.545) continue; x.fillRect(px(a), py(b), 1, 2); } x.restore(); }

  // ── eyes ──
  const angry = e === 'angry' || e === 'shout', hurt = e === 'hurt', shut = e === 'blink' || (e === 'smile') || closed;
  const open = e === 'shout' ? (kid || o.marks.has('manic') ? 1.05 : 0.92) : e === 'angry' ? 0.8 : 1, tilt = K.tilt + (angry ? 0.003 : hurt ? -0.002 : 0);
  if (slime) { slimeFace(x, o, e, { brush, blob, path }); return; }
  for (const k of [-1, 1]) {      // k = 1: the hero's left eye, on the right of the picture
    if (o.marks.has('oneeye') && k < 0) continue;
    const cx = k * 0.0385, cy = 1.598, w = K.w, h = K.h * open, X = (a) => px(cx + k * a), Y = (b) => py(cy + b), inn = -w / 2, out = w / 2, yi = -0.0035 - tilt * 0.35, yo = 0.0005 + tilt * 0.75, irisC = k < 0 && o.odd ? C(o.odd) : o.iris;
    const up = (dy = 0) => [[X(inn), Y(yi + dy * 0.3)], [X(inn + w * 0.16), Y(h * 0.6 + dy), X(w * 0.12), Y(h * 0.74 + dy), X(out), Y(yo + dy * 0.6)]], low = [[X(out - w * 0.1), Y(-h * 0.42), X(-w * 0.12), Y(-h * 0.5), X(inn), Y(yi)]];
    if (o.shade && !glow) { x.save(); path([[X(inn - 0.002), Y(yi)], [X(inn + w * 0.1), Y(h * 0.98), X(w * 0.2), Y(h * 1.16), X(out + 0.009), Y(yo + 0.006)], [X(w * 0.2), Y(h * 0.4), X(inn), Y(yi)]], true); x.fillStyle = css(o.shade, 0.62); x.fill(); x.restore(); }
    const isShut = shut || (hurt && k > 0);
    if (isShut && !glow) {      // closed: a curve, down when they sleep or smile up when they laugh
      const s = e === 'smile' ? 1 : hurt ? 0.2 : -1, y0 = hurt ? 0.0 : 0.001; brush([[cx + k * inn, cy + y0 - (s > 0 ? 0.003 : 0)], [cx, cy + y0 + s * h * 0.42], [cx + k * out, cy + y0 + tilt * 0.4 - (s > 0 ? 0.003 : 0)]], 0.0016, 0.0044, 0.0026, css(o.lash)); if (F && e !== 'smile') for (const q of [0.6, 0.85]) brush([[cx + k * out * q, cy + s * h * 0.12], [cx + k * (out * q + 0.006), cy + s * h * 0.12 - 0.005]], 0.002, 0.0014, 0.0004, css(o.lash));
      if (hurt) { brush([[cx + k * inn, cy + 0.007], [cx + k * (inn + 0.014), cy + 0.002]], 0.0008, 0.002, 0.0008, line); brush([[cx + k * inn, cy - 0.007], [cx + k * (inn + 0.014), cy - 0.002]], 0.0008, 0.002, 0.0008, line); }
    } else if (glow) {      // two lit slits in the dark
      const hh = (e === 'blink' ? 0.12 : e === 'hurt' ? 0.5 : 1) * h * 0.85; x.save(); x.shadowColor = css(irisC); x.shadowBlur = S * 0.05; for (let q = 0; q < 2; q++) { path([[X(inn), Y(yi)], [X(-w * 0.1), Y(hh * 0.95), X(out + 0.004), Y(yo + 0.006 + (angry ? 0.003 : 0))], [X(w * 0.05), Y(-hh * 0.55), X(inn), Y(yi)]], true); x.fillStyle = css(irisC); x.fill(); } x.shadowBlur = 0; path([[X(inn + 0.007), Y(yi + 0.0016)], [X(-w * 0.06), Y(hh * 0.56), X(out - 0.006), Y(yo + 0.0045)], [X(w * 0.03), Y(-hh * 0.2), X(inn + 0.007), Y(yi + 0.0016)]], true); x.fillStyle = css(mix(irisC, '#ffffff', 0.72)); x.fill(); x.restore();
    } else {
      x.save(); path([...up(), ...low], true); x.fillStyle = css(mix('#f3efee', o.skin, o.dark ? 0.12 : 0.05)); x.fill(); x.clip();
      // the iris: dark above where the lid shades it, bright below; two lights on the same side of both eyes
      const rx = K.ir * (o.marks.has('manic') ? 0.62 : hurt ? 0.86 : 1), ry = rx * (kid ? 1.28 : 1.2), ix = cx - k * 0.0012, iy = cy + h * (0.5 - K.lid) - ry * 0.5 + (angry ? 0.0005 : -0.0005), slit = o.marks.has('tiger') || o.marks.has('fangs');
      x.save(); x.translate(px(ix), py(iy)); const g = x.createLinearGradient(0, -sz(ry), 0, sz(ry)); g.addColorStop(0, css(mix(irisC, '#0a0612', 0.78))); g.addColorStop(0.42, css(mix(irisC, '#0a0612', 0.34))); g.addColorStop(0.75, css(irisC)); g.addColorStop(1, css(mix(irisC, '#ffffff', 0.45)));
      x.beginPath(); x.ellipse(0, 0, sz(rx), sz(ry), 0, 0, 7); x.fillStyle = g; x.fill(); x.lineWidth = sz(0.0016); x.strokeStyle = css(mix(irisC, '#08040e', 0.82)); x.stroke();
      x.beginPath(); x.ellipse(0, sz(ry * 0.5), sz(rx * 0.62), sz(ry * 0.36), 0, 0, 7); x.fillStyle = css(mix(irisC, '#ffffff', 0.5), 0.55); x.fill();
      x.beginPath(); x.ellipse(0, -sz(ry * 0.06), sz(rx * (slit ? 0.2 : 0.4)), sz(ry * (slit ? 0.74 : 0.46)), 0, 0, 7); x.fillStyle = css(mix(irisC, '#06030a', 0.93)); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.96)'; if (o.marks.has('star')) { const r = sz(rx * 0.46), a0 = -Math.PI / 2; x.beginPath(); for (let i = 0; i < 8; i++) { const a = a0 + i * Math.PI / 4, q = i % 2 ? r * 0.34 : r; x.lineTo(-sz(rx * 0.36) + Math.cos(a) * q, -sz(ry * 0.4) + Math.sin(a) * q); } x.fill(); } else { x.beginPath(); x.ellipse(-sz(rx * 0.36), -sz(ry * 0.4), sz(rx * 0.3), sz(ry * 0.25), -0.4, 0, 7); x.fill(); }
      x.beginPath(); x.ellipse(sz(rx * 0.4), sz(ry * 0.42), sz(rx * 0.14), sz(ry * 0.11), 0, 0, 7); x.fill(); x.restore();
      { const q = x.createLinearGradient(0, Y(h * 0.62), 0, Y(h * 0.12)); q.addColorStop(0, 'rgba(40,24,60,0.6)'); q.addColorStop(1, 'rgba(40,24,60,0)'); x.fillStyle = q; x.fillRect(X(inn) - S, Y(h), S * 2, sz(h)); } x.restore();
      // the lids: a brushed upper lash, heaviest past the middle, with a flick; a light lower line; the fold above
      const t = F ? 0.0066 : 0.0054; x.save(); path([[X(inn - 0.0012), Y(yi - 0.0006)], [X(inn + w * 0.14), Y(h * 0.6 + t * 0.75), X(w * 0.1), Y(h * 0.74 + t * 1.5), X(out + (F ? 0.0075 : 0.0032)), Y(yo + (F ? 0.0052 : 0.0008))], [X(out - w * 0.02), Y(yo + 0.0006)], [X(w * 0.12), Y(h * 0.74 - 0.0006), X(inn + w * 0.16), Y(h * 0.6 - 0.0004), X(inn), Y(yi)]], true); x.fillStyle = css(o.lash); x.fill(); x.restore();
      if (F) for (const [a, b, l] of [[0.33, 0.62, 0.0068], [0.44, 0.38, 0.0072]]) brush([[cx + k * w * a, cy + h * b * 0.8 + t * 0.3], [cx + k * (w * a + l), cy + h * b * 0.8 + t * 0.3 + l * 0.72]], 0.0028, 0.0018, 0.0004, css(o.lash));
      brush([[cx + k * (out - 0.0005), cy + yo - 0.001], [cx + k * w * 0.26, cy - h * 0.4], [cx - k * w * 0.1, cy - h * 0.45]], 0.0022, 0.0015, 0.0004, css(o.lash, 0.82));
      brush([[cx + k * (inn + 0.007), cy + h * 0.55 + 0.0055], [cx + k * w * 0.1, cy + h * 0.72 + 0.0085], [cx + k * (out - 0.001), cy + yo + 0.0085]], 0.0004, 0.0013, 0.0005, css(o.line, 0.62));
      if (o.marks.has('bags') || o.marks.has('old')) brush([[cx + k * (inn + 0.004), cy - h * 0.5 - 0.004], [cx + k * 0.002, cy - h * 0.5 - 0.0085], [cx + k * (out - 0.008), cy - h * 0.4 - 0.005]], 0.0005, 0.0014, 0.0004, css(o.line, 0.6));
    }
    // ── brow ── thick at the nose, thin at the temple; down and in when angry, up in the middle when hurt
    if (!glow) { const [bt, bh, bs] = K.brow, s = bs + (angry ? 0.3 : hurt ? -0.42 : e === 'smile' ? -0.12 : 0), base = cy + K.h * 0.55 + bh + 0.0045 - (angry ? 0.0045 : 0) + (e === 'smile' || hurt ? 0.002 : 0), th = bt * (F ? 0.95 : 1.24) * (o.marks.has('old') ? 1.7 : 1), x0 = 0.0125, x1 = 0.0655; brush([[k * x0, base - s * 0.02], [k * (x0 + x1) * 0.52, base + 0.0055 + s * 0.004], [k * x1, base + s * 0.03 - 0.0035]], th * 0.82, th * 1.05, 0.0009, css(o.browC));
      if (angry) brush([[k * 0.0055, base - 0.006], [k * 0.0075, base + 0.003]], 0.0004, 0.0015, 0.0004, css(o.line, 0.7)); }
  }

  // ── nose ── a small shadow on one side and the nostrils' line; no outline
  if (!glow) { if (!kid) brush([[0.0062, 1.586], [0.0088, 1.576], [0.0052, 1.5715]], 0.0004, F ? 0.0012 : 0.0019, 0.0005, sh(F ? 0.6 : 0.85)); x.save(); path([[px(-0.0048), py(1.5688)], [px(0), py(1.5632), px(0.0058), py(1.569)], [px(0.001), py(1.5664), px(-0.0048), py(1.5688)]], true); x.fillStyle = sh(0.95); x.fill(); x.restore(); }

  // ── mouth ──
  if (!glow) mouth(x, o, e, { brush, path, blob, line, sh });

  // ── marks ──
  const m = o.marks, col = (c, a = 1) => css(C(c), a);
  if (m.has('freckles')) for (const [a, b] of [[0.044, 1.577], [0.052, 1.573], [0.059, 1.579], [0.048, 1.567], [0.036, 1.572], [0.009, 1.58]]) for (const k of [-1, 1]) { x.fillStyle = sh(0.75); x.beginPath(); x.arc(px(k * a), py(b), sz(0.0012), 0, 7); x.fill(); }
  if (m.has('scarbrow')) { brush([[-0.03, 1.648], [-0.036, 1.626], [-0.034, 1.578]], 0.0008, 0.0032, 0.0006, css(mix(o.skin, o.dark ? '#c89a88' : '#c05a58', 0.7))); }
  if (m.has('scarcheek')) { brush([[0.066, 1.572], [0.052, 1.558], [0.034, 1.553]], 0.0006, 0.003, 0.0006, css(mix(o.skin, '#b04a48', 0.7))); for (const q of [0.3, 0.6]) brush([[0.066 - q * 0.032, 1.571 - q * 0.02 + 0.004], [0.064 - q * 0.032, 1.571 - q * 0.02 - 0.006]], 0.0006, 0.0014, 0.0004, css(mix(o.skin, '#b04a48', 0.7))); }
  if (m.has('warpaint')) for (const k of [-1, 1]) { path([[px(k * 0.016), py(1.584)], [px(k * 0.066), py(1.588)], [px(k * 0.058), py(1.572)], [px(k * 0.022), py(1.574)]], true); x.fillStyle = col('#c8202e', 0.9); x.fill(); }
  if (m.has('tiger')) for (const k of [-1, 1]) for (const [y, l, w] of [[1.576, 0.03, 0.0062], [1.56, 0.026, 0.0056], [1.545, 0.018, 0.0046]]) brush([[k * 0.073, y + 0.003], [k * (0.072 - l * 0.45), y + 0.002], [k * (0.076 - l), y - 0.003]], w * 0.12, w * 0.95, 0.0004, col('#2a140c', 0.92));
  if (m.has('tiger')) for (const k of [-1, 0, 1]) brush([[k * 0.012, 1.672], [k * 0.009, 1.655], [k * 0.005, 1.642]], 0.0048, 0.004, 0.0004, col('#2a140c', 0.92));
  if (m.has('lava')) for (const P of [[[0.078, 1.6], [0.062, 1.585], [0.056, 1.564]], [[0.062, 1.585], [0.05, 1.58], [0.044, 1.572]], [[0.056, 1.564], [0.062, 1.55], [0.056, 1.536]], [[-0.05, 1.67], [-0.044, 1.655], [-0.052, 1.64]]]) { brush(P, 0.0036, 0.0046, 0.0016, col('#ff5a10', 0.9)); brush(P, 0.0012, 0.0018, 0.0006, col('#ffe08a')); }
  if (m.has('cracks')) for (const P of [[[0.02, 1.675], [0.03, 1.64], [0.012, 1.62]], [[0.03, 1.64], [0.056, 1.632], [0.072, 1.612]], [[-0.07, 1.625], [-0.05, 1.57], [-0.06, 1.53]], [[-0.05, 1.57], [-0.02, 1.555], [-0.012, 1.53]], [[0.06, 1.58], [0.04, 1.55], [0.046, 1.512]]]) { brush(P, 0.003, 0.0048, 0.001, col('#8a4aff', 0.9)); brush(P, 0.001, 0.002, 0.0005, col('#efe0ff')); }
  if (m.has('runes')) for (const k of [-1, 1]) { brush([[k * 0.05, 1.58], [k * 0.058, 1.56], [k * 0.05, 1.535]], 0.0042, 0.003, 0.0005, col('#9d4edd')); brush([[k * 0.062, 1.584], [k * 0.07, 1.566], [k * 0.066, 1.546]], 0.0032, 0.0024, 0.0005, col('#9d4edd')); }
  if (m.has('gem')) { path([[px(0), py(1.66)], [px(0.0058), py(1.65)], [px(0), py(1.638)], [px(-0.0058), py(1.65)]], true); x.fillStyle = col('#ffd84a'); x.fill(); }
  if (m.has('dot')) { x.fillStyle = col('#c8323c'); x.beginPath(); x.arc(px(0), py(1.648), sz(0.0036), 0, 7); x.fill(); }
  if (m.has('flower')) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566; x.fillStyle = col('#d8283c'); x.beginPath(); x.ellipse(px(Math.cos(a) * 0.0042), py(1.648 - Math.sin(a) * 0.0042), sz(0.0034), sz(0.0022), a, 0, 7); x.fill(); }
  if (m.has('mole')) { x.fillStyle = col('#2a1216'); x.beginPath(); x.arc(px(0.024), py(1.545), sz(0.0014), 0, 7); x.fill(); }
  if (m.has('tear')) { brush([[-0.04, 1.584], [-0.0415, 1.56], [-0.04, 1.535]], 0.0022, 0.0028, 0.0036, col('#b80a18')); }
  if (m.has('gills')) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) brush([[k * (0.058 + i * 0.006), 1.56 + i * 0.003], [k * (0.054 + i * 0.006), 1.55 + i * 0.003], [k * (0.056 + i * 0.006), 1.539 + i * 0.003]], 0.0006, 0.0019, 0.0005, col('#2a5a7a'));
  if (m.has('stitches')) { brush([[0.02, 1.546], [0.044, 1.556], [0.066, 1.562]], 0.001, 0.0018, 0.001, col('#80ffdb', 0.9)); for (let i = 0; i < 5; i++) brush([[0.026 + i * 0.0088, 1.5535 + i * 0.003], [0.028 + i * 0.0088, 1.5425 + i * 0.003]], 0.0008, 0.0014, 0.0008, col('#80ffdb', 0.9)); }
  if (m.has('plaster')) { x.save(); x.translate(px(0.002), py(1.578)); x.rotate(-0.12); x.fillStyle = col('#f0d2b0'); x.strokeStyle = col('#8a5a48'); x.lineWidth = sz(0.0009); x.beginPath(); x.roundRect(-sz(0.0135), -sz(0.0045), sz(0.027), sz(0.009), sz(0.0035)); x.fill(); x.stroke(); x.fillStyle = col('#fff4e4'); x.fillRect(-sz(0.0045), -sz(0.0036), sz(0.009), sz(0.0072)); x.restore(); }
  if (m.has('old')) for (const y of [1.655, 1.664]) brush([[-0.03, y], [0, y + 0.0028], [0.03, y]], 0.0004, 0.0013, 0.0004, css(o.line, 0.55));
}

function mouth(x, o, e, { brush, path, blob, line, sh }) {
  const F = o.fem, kid = o.kind === 'child', y = 1.5365, fang = o.marks.has('fangs'), rest = o.m || o.K.m, lip = o.lips ? css(o.lips, 0.85) : null, manic = o.marks.has('manic');
  const cav = '#4a0f1a', teeth = '#f6f1ea', P = (a, b) => [px(a), py(b)];
  const openM = (w, up, dn, smile, tongue = true) => {      // an open mouth: the dark, the teeth above, the tongue below
    const s = smile * 0.006, shape = () => path([P(-w, y + s), [...P(0, y + up), ...P(w, y + s)], [...P(w * 0.78, y - dn), ...P(0, y - dn)], [...P(-w * 0.78, y - dn), ...P(-w, y + s)]], true);
    x.save(); shape(); x.fillStyle = cav; x.fill(); x.clip(); if (tongue) { x.fillStyle = '#d8626a'; x.beginPath(); x.ellipse(px(0), py(y - dn * 0.92), sz(w * 0.62), sz(dn * 0.46), 0, 0, 7); x.fill(); }
    x.fillStyle = teeth; path([P(-w, y + s + 0.01), P(w, y + s + 0.01), P(w * 0.86, y + s - 0.0022), [...P(0, y - 0.0012 + up * 0.35), ...P(-w * 0.86, y + s - 0.0022)]], true); x.fill();
    if (fang || o.marks.has('tiger')) for (const k of [-1, 1]) { path([P(k * w * 0.62, y + 0.004), P(k * w * 0.36, y + 0.004), P(k * w * 0.48, y - 0.0068)], true); x.fill(); }
    x.restore(); shape(); x.strokeStyle = lip || line; x.lineWidth = sz(lip ? 0.0028 : 0.0021); x.lineJoin = 'round'; x.stroke();
  };
  const gritted = (w, h, smile) => { const s = smile * 0.006, shape = () => path([P(-w, y + s), [...P(0, y + h * 0.55 + s * 0.2), ...P(w, y + s)], [...P(w * 0.7, y - h * 0.62), ...P(0, y - h * 0.56)], [...P(-w * 0.7, y - h * 0.62), ...P(-w, y + s)]], true);      // teeth shut
    x.save(); shape(); x.fillStyle = teeth; x.fill(); x.clip(); x.strokeStyle = 'rgba(90,40,50,0.55)'; x.lineWidth = sz(0.0011); x.beginPath(); x.moveTo(...P(-w, y + s * 0.6)); x.quadraticCurveTo(...P(0, y - 0.0006), ...P(w, y + s * 0.6)); for (let i = -3; i <= 3; i++) { x.moveTo(...P(i * w * 0.27, y + h)); x.lineTo(...P(i * w * 0.25, y - h)); } x.stroke(); x.restore(); shape(); x.strokeStyle = lip || line; x.lineWidth = sz(0.0022); x.lineJoin = 'round'; x.stroke(); if (fang || o.marks.has('tiger')) for (const k of [-1, 1]) { path([P(k * w * 0.7, y + h * 0.4), P(k * w * 0.42, y + h * 0.45), P(k * w * 0.55, y - h * 0.75)], true); x.fillStyle = '#ffffff'; x.fill(); x.strokeStyle = line; x.lineWidth = sz(0.0009); x.stroke(); } };
  const under = (w) => brush([[-w * 0.34, y - 0.0088], [0, y - 0.0104], [w * 0.34, y - 0.0088]], 0.0004, 0.0019, 0.0004, sh(0.75));
  const closedM = (w, bend, skew = 0) => {      // lips shut: one line, a little lip colour, the shade under the lower lip
    if (F || lip) { x.save(); path([P(-w * 0.62, y), [...P(-w * 0.2, y + 0.0052), ...P(0, y + 0.0034)], [...P(w * 0.2, y + 0.0052), ...P(w * 0.62, y)], [...P(0, y - 0.0088), ...P(-w * 0.62, y)]], true); x.fillStyle = lip || css(mix(o.skin, '#d8505a', 0.42), 0.75); x.fill(); x.restore(); }
    brush([[-w, y + bend * 0.006 - skew * 0.0008], [0, y - bend * 0.0048], [w, y + bend * 0.006 + skew * 0.0055]], 0.0008, 0.0021, 0.0012, line); if (skew) brush([[w, y + bend * 0.006 + skew * 0.0055 + 0.002], [w + 0.0026, y + bend * 0.006 + skew * 0.0045]], 0.0006, 0.0014, 0.0004, line); under(w); };
  if (e === 'shout') return openM(kid ? 0.0165 : F ? 0.0175 : 0.0215, 0.006, kid ? 0.016 : 0.019, manic ? 1 : 0.15);
  if (e === 'hurt') return gritted(F ? 0.014 : 0.0175, 0.0075, -0.7);
  if (e === 'angry') return F && !fang && o.kind !== 'fierce' ? closedM(0.0135, -0.75) : gritted(F ? 0.0145 : 0.0185, 0.0076, -0.25);
  if (e === 'smile') return rest === 'frown' || o.kind === 'stern' || (o.kind === 'calm' && !F) ? closedM(F ? 0.015 : 0.018, 0.9) : openM(kid ? 0.018 : 0.02, 0.0005, 0.014, 1.1);
  if (manic) return openM(0.021, 0.0004, 0.0125, 1.2);
  if (rest === 'grin') return gritted(kid ? 0.0185 : 0.0215, 0.0078, 1.25);
  if (rest === 'smirk') return closedM(F ? 0.0145 : 0.017, 0.35, 1);
  if (rest === 'smile') return closedM(kid ? 0.0125 : F ? 0.014 : 0.0165, 0.95);
  if (rest === 'frown') return closedM(F ? 0.0135 : 0.0175, -0.5);
  closedM(F ? 0.0128 : 0.0165, kid ? 0.6 : 0.12);
}

// Slick: a grin from ear to ear and two squeezed eyes, drawn in dark green
function slimeFace(x, o, e, { brush, path }) {
  const d = '#123a26', P = (a, b) => [px(a), py(b)], wide = e === 'shout' ? 1.25 : e === 'hurt' ? 0.75 : 1, y = 1.55;
  for (const k of [-1, 1]) { if (e === 'blink' || e === 'smile') { brush([[k * 0.018, 1.605], [k * 0.038, 1.62], [k * 0.06, 1.605]], 0.002, 0.005, 0.002, d); continue; } const s = e === 'hurt' ? -1 : 1; path([P(k * 0.014, 1.602 - s * 0.004), [...P(k * 0.036, 1.632), ...P(k * 0.064, 1.616)], [...P(k * 0.04, 1.59), ...P(k * 0.014, 1.602 - s * 0.004)]], true); x.fillStyle = '#f4ffe0'; x.fill(); x.lineWidth = sz(0.0034); x.strokeStyle = d; x.stroke(); x.fillStyle = d; x.beginPath(); x.ellipse(px(k * 0.037), py(1.608), sz(0.0042), sz(0.006), 0, 0, 7); x.fill(); brush([[k * 0.01, 1.614 + s * 0.002], [k * 0.034, 1.64], [k * 0.07, 1.632]], 0.006, 0.0075, 0.002, d); }
  const w = 0.062, h = 0.021 * wide, shape = () => path([P(-w, y + 0.012), [...P(0, y - 0.004), ...P(w, y + 0.012)], [...P(w * 0.72, y - h * 1.35), ...P(0, y - h * 1.35)], [...P(-w * 0.72, y - h * 1.35), ...P(-w, y + 0.012)]], true);
  x.save(); shape(); x.fillStyle = '#f7fbe8'; x.fill(); x.clip(); x.strokeStyle = d; x.lineWidth = sz(0.0018); x.beginPath(); for (let i = -4; i <= 4; i++) { x.moveTo(...P(i * 0.0135, y + 0.02)); x.lineTo(...P(i * 0.0125, y - 0.04)); } x.moveTo(...P(-w, y + 0.004)); x.quadraticCurveTo(...P(0, y - 0.02), ...P(w, y + 0.004)); x.stroke(); x.restore(); shape(); x.lineWidth = sz(0.0046); x.lineJoin = 'round'; x.strokeStyle = d; x.stroke();
  for (const k of [-1, 1]) brush([[k * 0.058, y + 0.02], [k * 0.068, y + 0.014], [k * 0.066, y + 0.004]], 0.001, 0.0034, 0.001, d);
}

const SHEETS = new Map();
// a sheet is painted a cell at a time, so it can be made ahead of need without a stall (faceStep: true once it is done).
// small: half the size, for the many who stand about in the open world
function sheetOf(hero, small) {
  const id = hero.id + (hero.shade ? '*' : '') + (small ? '~' : ''); if (SHEETS.has(id)) return SHEETS.get(id);
  const k = small ? 0.5 : 1, cv = document.createElement('canvas'); cv.width = S * 3 * k; cv.height = S * 2 * k;
  const s = { canvas: cv, src: new THREE.Source(cv), left: CELLS.map((e, i) => i), x: cv.getContext('2d', { willReadFrequently: true }), o: read(hero), k }; SHEETS.set(id, s); if (SHEETS.size > 90) SHEETS.delete(SHEETS.keys().next().value); return s;
}
function cell(s) { const i = s.left.shift(), x = s.x; x.save(); x.scale(s.k, s.k); x.beginPath(); x.rect((i % 3) * S, (i / 3 | 0) * S, S, S); x.clip(); x.translate((i % 3) * S, (i / 3 | 0) * S); paint(x, s.o, CELLS[i]); x.restore(); }
export function faceSheet(hero, small = false) { const s = sheetOf(hero, small); while (s.left.length) cell(s); return s; }
export function faceStep(hero, small = false) { const s = sheetOf(hero, small); if (s.left.length) cell(s); return !s.left.length; }
export function faceTexture(hero, small = false) { const S1 = faceSheet(hero, small), t = new THREE.CanvasTexture(S1.canvas); t.source = S1.src; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(1 / 3, 1 / 2); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
export function showFace(tex, e) { const i = Math.max(0, CELLS.indexOf(e)); tex.offset.set((i % 3) / 3, i < 3 ? 0.5 : 0); }

// the front of the head (not the ears), a millimetre and a half proud of it, in the head bone's own space
let MASK = null;
export function faceMask(head, bone) {
  if (MASK) return MASK;
  const P = head.attributes.position, N = head.attributes.normal, I = head.index, map = new Map(), pos = [], nor = [], uv = [], idx = [];
  const at = (i) => { if (map.has(i)) return map.get(i); const k = pos.length / 3; map.set(i, k); pos.push(P.getX(i) + N.getX(i) * 0.0014, P.getY(i) + N.getY(i) * 0.0014 - bone.y, P.getZ(i) + N.getZ(i) * 0.0014 - bone.z); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push((P.getX(i) - X0) / M, (P.getY(i) - Y0) / M); return k; };
  for (let t = 0; t < I.count; t += 3) { const q = [I.getX(t), I.getX(t + 1), I.getX(t + 2)]; if (q.every((i) => P.getZ(i) > 0.012 && Math.abs(P.getX(i)) < 0.0935 && P.getY(i) < Y0 + M && N.getZ(i) > -0.12) && !q.some((i) => Math.abs(P.getX(i)) > 0.0815 && P.getZ(i) < 0.03)) idx.push(...q.map(at)); }
  MASK = new THREE.BufferGeometry(); MASK.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); MASK.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); MASK.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); MASK.setIndex(idx); MASK.userData.shared = true; return MASK;
}
export { paint as paintFace, read as readFace, S as CELL };
