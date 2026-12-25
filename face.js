// face.js: every hero's face, drawn (Ray, 2026-12-24: "overall improvement on character appearance design", then "Different faces").
// The first drawn faces came from seven kinds of eyes and three small closed mouths, on one head: 65 heroes looked calm in the same way.
// Now each hero has their own eyes, brows, nose and mouth, and rests with the look they have in the roster art (assets/heroes/ult_<id>.png):
// a scowl, a toothy grin, half-shut eyes. The other five expressions are worked out from that hero's own features.
// One sheet per hero holds six expressions; it is laid on the front of that hero's head as a thin mask (head.js makes the head and the mask).
//   FACE[id] = 'key:value ... words', lengths in millimetres. Keys:
//   i the iris, i2 the other eye's (the one on the left of the picture)      e the eye: shape (EYE), how wide, how far open, how much the outer corner is raised
//   at where the eyes sit: further apart than most (+) or closer, higher (+) or lower
//   ir half the iris's width, lid how much of it the upper lid hides, p the pupil: round, slit, tiny, ring, disc, star, blank (none), g where they look: across, up
//   l the upper lashes: how thick, how far they flick out, how many stand up; u: how strong the lower ones are
//   b the brow: kind (BROW), how thick, how high over the eye, how far it rises to its corner, how far it falls after it; bc its colour
//   n the nose: small, neat, line, broad, hook, bulb, snub      m the mouth at rest: kind, half its width, how much it bends up; lip the lips: colour, how full
//   sh eye shadow, mad the mouth in a fight, win the look of a winner, words: see `marks`, and glow, eyes, lit, closed, slime, crop (a cropped beard),
//   porcelain (a white mask over the whole face, head.js: its mouth never moves; the kind cut is a grin cut out of it), wings (the paint on Pell's),
//   hinge (a puppet's jaw, that drops when he shouts), merry (at rest they laugh with their eyes shut), veil (only the eyes show, so they do more), gloom (the shade of a deep hood), strap (the shade under a headband),
//   jaws (a mouth of light in the dark, open when they shout)
//   faceSheet(hero) -> { canvas }: drawn once and kept.
import * as THREE from 'three';
import { FIELD, shapeOf } from './head.js';

export const CELLS = ['calm', 'angry', 'shout', 'hurt', 'blink', 'smile'];      // three across, two down
const S = 384, [X0, Y0, M] = FIELD;      // pixels a cell; the piece of the head it covers, in metres (20 cm square)
const px = (x) => (x - X0) / M * S, py = (y) => S - (y - Y0) / M * S, sz = (m) => m / M * S;

// the two handles of the upper lid's curve, from the inner corner to the outer (place across, height), the two of the lower lid, from the outer corner back, and
// the upper lid's share of the opening
const EYE = {
  round: [0.1, 1.38, 0.74, 1.5, 0.8, 1.38, 0.28, 1.38, 0.58],
  almond: [0.18, 1.12, 0.64, 1.56, 0.82, 1.1, 0.34, 1.42, 0.62],
  narrow: [0.12, 1.2, 0.72, 1.48, 0.76, 1.2, 0.3, 1.3, 0.6],
  flat: [0.03, 1.45, 0.86, 1.4, 0.82, 1.4, 0.24, 1.4, 0.42],
  droop: [0.08, 1.5, 0.6, 1.36, 0.88, 1.42, 0.42, 1.2, 0.58],
  cat: [0.28, 0.8, 0.72, 1.8, 0.7, 0.95, 0.24, 1.5, 0.64],
  wedge: [0.14, 0.5, 0.56, 1.86, 0.82, 1.3, 0.3, 1.28, 0.58],
  sly: [0.16, 1.2, 0.7, 1.52, 0.76, 0.85, 0.24, 0.85, 0.72],
};
// how thick a brow is at its inner end, at a third, at its corner and at its tip; where it begins and ends; how sharp its corner is
const BROW = {
  slash: [[0.94, 1, 0.66, 0.06], 0.0112, 0.0645, 1], bold: [[0.86, 1.06, 0.98, 0.12], 0.0106, 0.0635, 1], bushy: [[0.9, 1.08, 1, 0.3], 0.0096, 0.0635, 1],
  soft: [[0.62, 1, 0.68, 0.1], 0.0135, 0.0635, 0], thin: [[0.72, 1, 0.72, 0.14], 0.013, 0.066, 0], short: [[0.86, 1, 0.86, 0.4], 0.0135, 0.0445, 0], tick: [[1, 0.9, 0.5, 0.06], 0.013, 0.068, 1],
};
const FACE = {
  kael: 'i:#28b8e0 e:wedge,49,25,4 at:0,-1 ir:12.6 lid:.16 l:5,3,0 b:slash,8.6,5,8,3 n:broad m:frown,12.5,-.35 mad:grit win:smirk strap',
  nyra: 'i:#5fb4f2 e:droop,51,18.5,3 at:-1,0.5 ir:12.4 lid:.48 g:0,-1.2 l:7.2,8,2 b:thin,5.6,8.5,5.5,2 n:neat m:lips,11,-.12 lip:#c77f86,.6 sh:#7c9cc8 mad:shut win:cold',
  fenn: 'i:#b47aff e:cat,55,15,14 at:0,1 glow slit jaws',
  isolde: 'i:#7fc4ee e:almond,51,18,3 at:-.5,3 ir:12.6 lid:.52 l:6.6,8,2 b:thin,4.8,11,5,3 n:neat m:lips,11.5,-.2 lip:#c98a92,.6 sh:#9fb8e2 mad:shut win:cold',
  brakk: 'i:#e0a030 e:flat,45,17,4 at:0,2 ir:8.8 lid:.26 b:bushy,10,3.5,9,4 n:broad m:frown,18,-.6 mad:grit win:proud deep furrow fold scarbrow veil',
  pyra: 'i:#ffa21e e:flat,49.5,15,9 at:-1.5,1.5 ir:10.4 lid:.34 l:6.6,7,1 b:bold,10.6,2.8,11.5,4 bc:#5e1a10 n:line m:part,16,-.7 lip:#a8483a,.4 mad:grit win:smirk furrow lit',
  gale: 'i:#27b98a e:wedge,49,25,3 ir:12.8 lid:.14 l:5,3,0 b:bold,9.6,5,7.5,3 n:line m:line,15,-.3 mad:grit win:smile strap',
  ashka: 'i:#ff7a1e e:almond,54,23,7 at:2,3 ir:13 lid:.24 l:7,6,1 b:slash,10,4,11,3 n:broad m:lips,16,-.35 lip:#8e3a30,1.2 mad:grit win:cold lava',
  dyna: 'i:#c98a1e e:almond,51,23.5,8 at:2,-2 ir:12.8 lid:.36 l:6.6,6,2 b:slash,7.8,4.4,9.5,3 n:snub m:grin,23,1.1 mad:grin win:beam freckles',
  vesper: 'i:#ff3a50 e:flat,40,10.5,3 at:-2,1 glow',
  orin: 'i:#e04dff e:wedge,47,18,5 at:-1,3 ir:11 lid:.24 b:bold,11,3.5,9.5,4 n:line m:frown,16.5,-.7 mad:grit win:smirk deep furrow cleft lit',
  mira: 'i:#aab6d8 e:almond,49,23,3 ir:12.5 lid:.3 l:6,6,1 b:thin,4,11,4,2 n:neat m:lips,11,-.15 lip:#c2606e,.8 mad:shut win:cold',
  noct: 'i:#5ad6c8 e:wedge,46,17,7 at:-3,0 glow oneeye ray',
  bando: 'i:#7a9a2a e:wedge,47,25,3 at:1.5,0 ir:10.8 lid:.1 b:bold,11,6,6,3 n:broad m:grin,25,.9 mad:grit win:beam fold strap',
  aldric: 'i:#ffd86a e:flat,48,11,3 glow',
  sen: 'i:#a84a78 e:droop,50,15.5,3 at:-0.5,0 ir:11 lid:.44 l:5.4,6,0 b:thin,6,9.5,5,2 n:neat m:line,11.5,.1 mad:part win:cold lit',
  vega: 'i:#e8b030 e:almond,52,22,4 at:1,0 ir:13 lid:.4 l:6.6,7,2 b:thin,5.6,10,3.5,3 n:broad m:lips,13.5,.15 lip:#9a3a68,1.15 sh:#7a3ab0 mad:part win:smile gem lit',
  tessa: 'i:#5a9a5a e:sly,51,20,7 at:1,-1.5 ir:13 lid:.32 l:6.6,7,2 b:slash,8,5.5,8,3 n:small m:smirk,15,.5 lip:#c4625a,1 mad:grit win:smirk cock freckles',
  jax: 'i:#7f98a8 e:flat,46,15,1 at:-1,0 ir:9 lid:.38 b:bushy,9.6,3.5,6,3 n:hook m:line,16,-.35 mad:grit win:smirk deep crow fold crop scarcheek brim',
  ferra: 'i:#5a88d8 e:wedge,49,19,6 at:.5,3 ir:12 lid:.22 l:6,5,1 b:slash,9.4,4.5,9.5,3 n:neat m:lips,13.5,-.6 lip:#a8433a,.85 mad:grit win:smirk warpaint lit',
  kiri: 'i:#c8324a e:almond,51,21,9 at:0,-1.5 ir:12.8 lid:.24 l:7,9,2 b:thin,5.2,9,7,2 n:small m:smirk,11,.5 lip:#c8283c,.85 sh:#d86a70 mad:sneer win:smirk',
  tarn: 'i:#3a86ff e:flat,47,21,3 at:1,0 ir:11 lid:.2 b:bold,10.4,5,7,3 n:broad m:frown,15.5,-.5 mad:snarl win:grin strap',
  maren: 'i:#2a9d8f e:almond,53,19.5,6 at:1.5,0 ir:12.4 lid:.3 l:7,8,2 b:bold,7.6,6.5,6,3 n:broad m:lips,14.5,0 lip:#b45444,1.1 mad:shut win:smile',
  yara: 'i:#e6c23a e:droop,54,17,1 at:3,0 ir:11.6 lid:.34 l:6.4,4,1 b:soft,7.6,6.5,4.5,2 n:broad m:line,15,.1 mad:shut win:smile freckles lit',
  brann: 'i:#a8542a e:wedge,44,16,4 at:-1.5,2 ir:8.8 lid:.22 b:bushy,13,3,9,4 n:bulb m:frown,17,-.6 mad:grit win:laugh deep furrow crow bags lit',
  rook: 'i:#1fb0a2 e:wedge,49,27,4 at:0.5,-1 ir:13 lid:.08 l:5,3,0 b:slash,8.8,7,5,3 n:line m:grin,23,1 mad:grin win:beam strap cock',
  sable: 'i:#9a6cff e:cat,53,20.5,10 ir:12.8 lid:.24 l:8,9,2 b:slash,6.4,5,10,3 n:small m:line,10,0 lip:#8a4a6a,.6 sh:#5a2a8a mad:shut win:smile veil',
  dune: 'i:#f0c860 e:almond,53,21,5 ir:12.6 lid:.26 l:7.6,9,2 b:slash,6,7,6.5,3 n:neat m:lips,13,0 lip:#a8584a,.8 mad:shut win:cold kohl cowl veil',
  moro: 'i:#8f95c8 e:flat,47,17,2 at:-2.5,1.5 ir:7.4 lid:.16 p:tiny b:slash,7.2,6,11,3 n:line m:frown,13.5,-.55 mad:frown win:cold bags deep',
  pell: 'i:#e85ac4 e:cat,52,19,10 ir:9.6 lid:.2 l:5,9,0 b:slash,7.6,6,11,0 n:line m:line,12.5,-.1 porcelain wings hinge',
  hollis: 'i:#6a994e e:narrow,42,12,5 at:-1,1 ir:7.4 lid:.38 b:bushy,13.5,3,11,4 bc:#878d7e n:bulb m:line,14,.1 mad:frown win:laugh old crow bags strap',
  kestra: 'i:#8fc8d4 e:wedge,51.5,17.5,10 at:0.5,-1.5 ir:11 lid:.22 l:7.4,6,1 b:bold,11,2.8,13,3.5 bc:#7c1420 n:small m:frown,12.5,-.7 lip:#c03038,.5 mad:grit win:smirk furrow',
  ivo: 'i:#ffb703 e:wedge,45,18,5 at:-1,0 ir:9 lid:.2 b:bushy,11,3.5,10,4 n:broad m:snarl,19,0 mad:snarl win:grin deep furrow scarbrow fangs',
  nami: 'i:#48c4ea e:cat,53,21,9 at:-1.5,1.5 ir:13 lid:.22 p:slit l:7,7,1 b:slash,7.6,4.5,11,3 n:neat m:lips,12.5,-.35 lip:#4f7f9c,.8 mad:snarl win:cold gills fangs',
  lin: 'i:#8fd8e4 e:almond,53,20.5,8 at:0.5,1 ir:12.2 lid:.26 l:7.4,8,2 b:thin,5.6,8.5,7.5,2 n:neat m:part,12,-.1 lip:#c0646e,.8 sh:#7fa6b4 mad:shut win:cold',
  corvin: 'i:#b45aff e:cat,51,19,7 at:-2,1 ir:11 lid:.2 l:6,7,0 b:slash,7.4,5,10,3 n:line m:lips,14,-.25 lip:#7e6290,.75 mad:frown win:smirk kohl hollow shine lit gloom',
  thorne: 'i:#d8b83a e:narrow,49,15,6 at:-1.5,2 ir:9.4 lid:.3 l:6.4,5,0 b:bold,9.4,3.2,10.5,3.5 bc:#8a7a82 n:hook m:line,16,-.4 sh:#8a3040 mad:grit win:cold deep',
  ume: 'i:#a86ae8 e:almond,53,31,5 at:3,-3.5 ir:15.6 lid:.24 l:6.4,5,3 b:short,6.8,6,8,2 n:snub m:grin,19,1.05 mad:grit win:beam blush',
  tarek: 'i:#b08a2a e:flat,48,17,3 at:-1.5,1 ir:9.4 lid:.3 g:4.5,0 b:slash,8.6,6,5,3 n:hook m:frown,17,-.45 mad:grin win:smirk fold stubble scarcheek',
  isa: 'i:#4a6684 e:narrow,49,13.5,6 at:-0.5,0 ir:10.4 lid:.36 l:6,7,1 b:thin,5.6,6.2,6.5,3 n:neat m:lips,8.5,-.25 lip:#c8202e,1 sh:#d0607a mad:shut win:cold flower',
  garo: 'i:#5a6e96 e:flat,50,17.5,11 at:0.5,-1 ir:10.2 lid:.28 l:9,3,0 eyes veil',
  mika: 'i:#8fa0f0 e:wedge,52,20,8 at:-0.5,-1 ir:12.8 lid:.24 l:7,8,2 b:tick,7,4.2,11,3 n:neat m:lips,12,-.35 lip:#c0588a,.85 mad:shut win:smile',
  oda: 'i:#5a3a1a e:narrow,47,13.5,4 at:1.5,1.5 ir:8 lid:.34 b:bold,11,5,7,4 n:broad m:line,17,-.25 mad:part win:proud deep dot',
  convergence: 'i:#ffffff i2:#c79aff e:sly,50,20,11 glow cracks jaws',
  vex: 'i:#e63946 i2:#5aa0ff e:wedge,48,19,5 at:-1.5,2.5 ir:11 lid:.16 p:ring b:slash,9,3.5,9.5,3 n:line m:line,14.5,-.2 mad:grit win:cold deep disc',
  zara: 'i:#d8a030 e:sly,51,22,8 at:0,0.5 ir:13 lid:.16 l:6.6,8,2 b:slash,6.8,8,5.5,3 n:neat m:smirk,17.5,.75 lip:#c0202c,1 sh:#7a3a2a mad:smirk win:wink cock mole',
  coda: 'i:#e04aa8 e:round,53,38,1 at:2,-3 ir:16.6 lid:.04 l:6,6,3 b:soft,6.4,10,3.5,3 n:small m:laugh,17,1.05 lip:#d8608a,.5 mad:pout win:laugh blush merry',
  vesna: 'i:#e01020 e:narrow,52,15.5,7 at:-2,2 ir:11 lid:.38 l:8,8,2 b:thin,5.6,6,8.5,3 n:neat m:lips,11.5,-.4 lip:#8a1020,1.05 sh:#5a1020 mad:sneer win:cold tear lit bags',
  apis: 'i:#e8940a e:almond,51,29,5 at:1.5,-1.5 ir:14 lid:.1 l:6,6,2 b:bold,7.6,7.5,4.5,3 n:broad m:grin,22,1.05 mad:grit win:beam blush',
  hex: 'i:#80ffdb e:cat,51,16,8 at:-1.5,-1 ir:10.6 lid:.16 p:blank l:6.6,7,1 u:1 b:slash,6.6,4,11,3 n:neat m:lips,12.5,-.5 lip:#48605c,1 sh:#2c4a4a mad:shut win:smirk stitches gloom shine',
  lux: 'i:#35c0ee e:almond,54,19.5,4 at:1.5,-0.5 ir:12.2 lid:.46 l:8,9,3 u:1 b:thin,5,8,5.5,2 n:neat m:lips,10.5,-.05 lip:#b8686a,.5 sh:#d8a83a mad:shut win:smile jewel',
  fumi: 'i:#d8a83a e:flat,46,18,6 ir:8.6 lid:.26 b:bushy,12,3.5,9,3 bc:#e8e2d6 n:broad m:frown,16,-.5 mad:frown win:proud deep furrow veil',
  slick: 'i:#1f5a3a slime',
  kova: 'i:#f0a020 e:wedge,48,20,6 ir:11 lid:.16 p:slit b:slash,9.4,4.4,9.5,3 n:line m:line,16,.05 mad:snarl win:grin tiger kohl',
  hart: 'i:#4a9a4a e:flat,50,19,7 at:-1.5,1 ir:9.4 lid:.26 g:3,0 l:6,6,0 b:slash,8.8,3.6,8,3 n:hook m:line,15.5,-.1 mad:shut win:smirk brim',
  elixa: 'i:#a05af0 e:round,53,41,1 at:2.5,0 ir:9.4 lid:-.32 p:tiny l:6,5,1 b:thin,6,7,7,3 n:neat m:laugh,19,1 lip:#a8487a,.7 mad:grit win:laugh',
  tor: 'i:#4f8fd8 e:wedge,48,19.5,9 at:0,-3.5 ir:11.6 lid:.24 l:8,3,0 eyes veil',
  opal: 'i:#ee5aa8 e:almond,53,23,6 at:2,-2 ir:13 lid:.24 p:star l:8,9,3 b:slash,6,7.5,6,2 n:small m:smirk,12.5,.5 lip:#d8608a,.5 mad:frown win:beam blush',
  taro: 'i:#6a4a2a e:flat,48,20,4 at:-2.5,2 ir:6.8 lid:.1 p:tiny b:bold,12.5,4,10,5 n:bulb m:frown,18,-.7 mad:grit win:proud deep furrow fold wrinkle',
  rue: 'i:#ff3646 e:sly,51,20,8 ir:9.4 lid:.18 l:4.4,5,0 b:thin,0,9,5,3 n:line m:cut,20,1 porcelain',
  mako: 'i:#ffb84a e:narrow,47,18,4 ir:10 lid:.22 b:bold,10,4,8,4 n:line m:frown,15.5,-.4 mad:grit win:smirk deep crow fold stubble',
  sora: 'i:#e8486a e:round,51,35,3 at:1.5,-3 ir:14.6 lid:.06 l:5,4,1 b:short,6.4,8.5,4,1 n:snub m:beam,20,1 mad:grin win:laugh plaster blush fang',
  ryo: 'i:#6a4a34 e:wedge,48,24,3 at:0,2.5 ir:10.6 lid:.08 b:bold,10,4,8.5,3 n:line m:line,14,-.15 mad:grit win:smile deep',
  itsuki: 'i:#ff2036 e:narrow,50,17.5,8 at:-1,1 ir:11 lid:.3 p:slit l:6.4,6,0 b:slash,7.6,3.6,11,3 n:neat m:frown,11.5,-.4 sh:#8a1626 mad:frown win:cold lit shine',
  itsuki2: 'i:#b05aff e:wedge,51,18,10 at:-1,1 ir:11 lid:.16 p:blank l:6,7,0 b:slash,7.6,4,12,3 n:line m:sneer,14,0 sh:#4a1a7a mad:snarl win:cold runes fangs shine kohl lit',
};
const C = (v) => new THREE.Color(v), css = (c, a = 1) => { const s = c.getStyle ? c : C(c); const q = s.clone().convertLinearToSRGB(); return `rgba(${Math.round(q.r * 255)},${Math.round(q.g * 255)},${Math.round(q.b * 255)},${a})`; }, mix = (a, b, k) => C(a).lerp(C(b), k);
const lum = (c) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// hair over the whole forehead, or a hat: a shade below it
const FRINGE = new Set('kael bando dyna rook pell apis kova sora coda hart zara tarn vex tarek'.split(' '));
function read(hero) {
  const L = hero.look || {}, w = (FACE[hero.id] || (L.gender === 'f' ? 'i:#6a5a4a e:almond,50,26,4 ir:13 lid:.2 l:6,6,2 b:soft,5,10,3,2 n:neat m:lips,12,0' : 'i:#6a5a4a e:narrow,47,20,3 ir:11 lid:.2 b:slash,7,7,5,3 n:line m:line,14,0')).split(' '), q = {}, o = { marks: new Set(), fem: L.gender === 'f' };
  for (const t of w) { const i = t.indexOf(':'); if (i < 0) o.marks.add(t); else q[t.slice(0, i)] = t.slice(i + 1).split(','); } const num = (k, d) => (q[k] || d).map(Number), mm = (v) => v / 1000;
  o.iris = C((q.i || ['#6a5a4a'])[0]); o.iris2 = q.i2 ? C(q.i2[0]) : o.iris; const [es, ew, eh, et] = q.e || ['narrow', 47, 20, 3]; o.eye = EYE[es] || EYE.narrow; o.w = mm(+ew); o.h = mm(+eh); o.tilt = mm(+et); o.ir = mm(num('ir', [12])[0]); o.lid = num('lid', [0.2])[0]; o.pupil = (q.p || ['round'])[0]; o.gaze = num('g', [0, 0]).map(mm); const [ax, ay] = num('at', [0, 0]); o.ex = EX + mm(ax); o.ey = EY + mm(ay);
  const [lt, lf, ln] = num('l', o.fem ? [6, 6, 2] : [4.8, 2.6, 0]); o.lash = { t: mm(lt), f: mm(lf), n: ln }; o.under = num('u', [o.fem ? 0.6 : 0.3])[0]; const [bk, bt, bg, br, bf] = q.b || ['slash', 7, 7, 5, 3]; o.brow = { kind: bk, t: mm(+bt), gap: mm(+bg), rise: mm(+br), fall: mm(+bf) }; o.nose = (q.n || ['neat'])[0];
  const [mk, mw, mb] = q.m || ['line', 13, 0]; o.mouth = { kind: mk, w: mm(+mw), bend: +mb }; o.lip = q.lip ? [C(q.lip[0]), +(q.lip[1] || 0.7)] : null; o.mad = (q.mad || ['grit'])[0]; o.win = (q.win || ['smile'])[0]; o.shade = q.sh ? C(q.sh[0]) : null;
  o.skin = o.marks.has('porcelain') ? C('#e6e1da') : C(L.skin || 0xe0b088); o.hair = C(L.hair || '#2a2228'); o.dark = lum(o.skin) < 0.08; o.head = shapeOf(hero.id); o.kid = o.head.type === 'girl' && o.h > 0.03;
  // the lines of a face are drawn in a deep shade of its skin, not in black: black lines are for the outline
  o.line = o.dark ? mix(o.skin, '#000000', 0.78) : mix(o.skin, '#2a0c14', 0.82); o.shadow = mix(o.skin, o.dark ? '#120608' : '#8a3a3e', o.dark ? 0.6 : 0.5); o.lashC = mix(o.hair, '#120c14', lum(o.hair) > 0.25 ? 0.95 : 0.8);
  o.browC = q.bc ? C(q.bc[0]) : lum(o.hair) > 0.42 ? mix(o.hair, '#5a5468', 0.55) : mix(o.hair, '#140c10', 0.45); if (!q.bc && Math.abs(lum(o.browC) - lum(o.skin)) < 0.05) o.browC = o.dark ? mix(o.browC, '#000000', 0.75) : mix(o.browC, '#1a0c10', 0.6);
  o.fringe = FRINGE.has(hero.id); return o;
}

// ── brushes ── all points are places on the face, in metres
const bez = (a, b, c, d, t) => { const u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t; return [a[0] * p + b[0] * q + c[0] * r + d[0] * s, a[1] * p + b[1] * q + c[1] * r + d[1] * s]; };
const run = (n, f, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n)), both = (f) => { f(-1); f(1); };
// a point d to the left of a line at t (the upper lid's outside, the lower lid's too: it is drawn the other way round)
const beside = (f, t, d) => { const a = f(Math.max(0, t - 0.02)), b = f(Math.min(1, t + 0.02)), p = f(t), x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [p[0] - y / l * d, p[1] + x / l * d]; };
// a smooth line through points
const smooth = (P, loop = false, n = 6) => { const L = P.length, at = (i) => (loop ? P[(i + L) % L] : P[clamp(i, 0, L - 1)]), out = []; for (let i = 0; i < (loop ? L : L - 1); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let j = 0; j < n; j++) { const t = j / n, u = t * t, v = u * t; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * v))); } } if (!loop) out.push(P[L - 1]); return out; };
const mirror = (P) => P.concat(P.slice().reverse().filter((p) => p[0] !== 0).map((p) => [-p[0], p[1]]));      // from the hero's right to the middle, and the same back
function brushes(x) {
  const shape = (pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1])))); x.closePath(); };
  const fill = (pts, col) => { shape(pts); x.fillStyle = col; x.fill(); }, inside = (pts, draw) => { x.save(); shape(pts); x.clip(); draw(); x.restore(); }, edge = (pts, w, col) => { shape(pts); x.lineWidth = sz(w); x.lineJoin = 'round'; x.strokeStyle = col; x.stroke(); };
  // a stroke that swells and tapers, as a brush makes it: w(t) wide along the points of L
  const stroke = (L, w, col) => { const n = L.length - 1, a = [], b = []; L.forEach((p, i) => { const q = L[Math.max(0, i - 1)], r = L[Math.min(n, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1, k = w(i / n) / 2; a.push([p[0] - dy / l * k, p[1] + dx / l * k]); b.unshift([p[0] + dy / l * k, p[1] - dx / l * k]); }); fill(a.concat(b), col); };
  const swell = (a, b, c) => (t) => (t < 0.5 ? lerp(a, b, t * 2) : lerp(b, c, t * 2 - 1)), brush = (Q, a, b, c, col) => stroke(Q.length === 2 ? run(4, (t) => [lerp(Q[0][0], Q[1][0], t), lerp(Q[0][1], Q[1][1], t)]) : Q.length === 3 ? run(14, (t) => bez(Q[0], [lerp(Q[0][0], Q[1][0], 2 / 3), lerp(Q[0][1], Q[1][1], 2 / 3)], [lerp(Q[2][0], Q[1][0], 2 / 3), lerp(Q[2][1], Q[1][1], 2 / 3)], Q[2], t)) : smooth(Q), swell(a, b, c), col);
  const dot = (a, b, r, col, sy = 1, rot = 0) => { x.beginPath(); x.ellipse(px(a), py(b), sz(r), sz(r * sy), rot, 0, 7); x.fillStyle = col; x.fill(); };
  const blob = (a, b, r, col, al, sy = 1) => { x.save(); x.translate(px(a), py(b)); x.scale(1, sy); const g = x.createRadialGradient(0, 0, 0, 0, 0, sz(r)); g.addColorStop(0, css(col, al)); g.addColorStop(1, css(col, 0)); x.fillStyle = g; x.beginPath(); x.arc(0, 0, sz(r), 0, 7); x.fill(); x.restore(); };
  return { x, fill, inside, edge, stroke, brush, dot, blob };
}

// where the middle of an eye is on most faces (o.ex, o.ey: this hero's)
const EY = 1.598, EX = 0.0385;
// what an expression does to this hero's own face: how far the eyes open, how much the brows sink and slant, which mouth
function moodOf(o, e) {
  const m = { open: 1, dy: 0, rise: 0, tilt: 0, pinch: 0, iris: 1, shut: [0, 0], cock: o.marks.has('cock') ? 1 : 0, mouth: o.mouth.kind, furrow: 0, hurt: false };
  const v = o.marks.has('veil');
  if (e === 'angry') Object.assign(m, { open: v ? 0.68 : 0.82, dy: -0.0032, rise: 0.006, tilt: v ? 0.0052 : 0.0026, pinch: v ? 0.7 : 0.48, iris: 0.92, cock: 0, mouth: o.mad, furrow: 1 });
  const tall = clamp((o.h - 0.028) / 0.01, 0, 1); if (e === 'angry' && tall) { m.open = lerp(m.open, 0.6, tall); m.pinch = lerp(m.pinch, 0.86, tall); m.tilt += 0.0045 * tall; m.dy -= 0.0082 * tall; m.rise += 0.003 * tall; }
  if (e === 'shout') Object.assign(m, { open: v ? 1.38 : 1.07, dy: v ? 0.001 : -0.0022, rise: 0.0056, tilt: v ? 0.003 : 0.0018, pinch: 0.3, iris: v ? 0.7 : 0.82, cock: 0, mouth: 'yell', furrow: 1 });
  if (e === 'hurt') Object.assign(m, { open: 0.8, dy: 0.0015, iris: 0.86, cock: 0, mouth: 'hurt', furrow: 0.6, hurt: true, shut: [0, 2] });
  if (e === 'blink') m.shut = [-1, -1];
  if (e === 'smile') Object.assign(m, { beam: { shut: [1, 1], dy: 0.003, rise: -0.003, mouth: 'beam' }, laugh: { shut: [1, 1], dy: 0.0032, rise: -0.003, mouth: 'laugh' }, smile: { open: 0.92, dy: 0.0022, rise: -0.003, mouth: 'smile' }, grin: { open: 0.9, dy: 0.001, rise: -0.001, mouth: 'grin' }, smirk: { open: 0.86, cock: 1, mouth: 'smirk' }, wink: { shut: [0, 1], cock: 1, mouth: 'smirk' }, cold: { open: 0.84, mouth: 'cold' }, proud: { shut: [-1, -1], dy: 0.0015, mouth: 'proud' } }[o.win] || {});
  if (v && !o.marks.has('eyes') && e === 'smile') m.shut = [1, 1]; if (o.marks.has('merry') && e === 'calm') m.shut = [1, 1]; if (o.marks.has('closed') && (e === 'calm' || e === 'smile')) m.shut = [-1, -1]; if (o.marks.has('porcelain')) Object.assign(m, { mouth: o.mouth.kind, furrow: 0, cock: 0 }); return m;
}

// one drawn face. x: the canvas, already moved to its cell; e: the expression
function paint(x, o, e) {
  const T = brushes(x), { fill, brush, blob, dot } = T, has = (w) => o.marks.has(w), sh = (a) => css(o.shadow, a), hid = has('glow') || has('eyes'), m = moodOf(o, e);
  // ── shade ── the hair's on the forehead, a hat's, a hood's; a face lost in the dark of its hood or visor
  if (!hid && o.fringe) { const g = x.createLinearGradient(0, py(1.683), 0, py(1.638)); g.addColorStop(0, sh(0.55)); g.addColorStop(1, sh(0)); x.fillStyle = g; x.fillRect(0, 0, S, py(1.638)); }
  if (has('gloom')) { x.fillStyle = css(mix(o.shadow, '#120a26', 0.6), 0.3); x.fillRect(0, 0, S, S); const g = x.createLinearGradient(0, py(1.69), 0, py(1.578)); g.addColorStop(0, css('#0c0818', 0.86)); g.addColorStop(0.5, css('#0c0818', 0.55)); g.addColorStop(1, css('#0c0818', 0)); x.fillStyle = g; x.fillRect(0, 0, S, S); }
  if (has('strap')) fill([[-0.1, 1.66], [0.1, 1.66], ...run(14, (t) => [lerp(0.1, -0.1, t), 1.6285 + 0.004 * Math.abs(t * 2 - 1) ** 2])], sh(0.62));
  if (has('cowl')) { const g = x.createLinearGradient(0, py(1.675), 0, py(1.617)); g.addColorStop(0, sh(o.dark ? 0.7 : 0.62)); g.addColorStop(0.45, sh(0.42)); g.addColorStop(1, sh(0)); x.fillStyle = g; x.fillRect(0, 0, S, py(1.617)); }
  if (has('brim')) { const hat = has('brim'), g = x.createLinearGradient(0, 0, S, 0), k = o.dark ? 0.62 : 0.5; g.addColorStop(0, sh(0)); g.addColorStop(0.16, sh(k)); g.addColorStop(0.84, sh(k)); g.addColorStop(1, sh(0)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(S, 0); if (hat) { x.lineTo(S, py(1.606)); x.quadraticCurveTo(px(0), py(1.588), 0, py(1.612)); } else { x.lineTo(S, py(1.62)); x.quadraticCurveTo(px(0.05), py(1.632), px(0.012), py(1.637)); x.quadraticCurveTo(px(-0.05), py(1.626), 0, py(1.6)); } x.closePath(); x.fill(); }
  if (has('band')) fill([[-0.1, 1.69], [0.1, 1.69], [0.1, 1.592], ...run(12, (t) => [lerp(0.085, -0.085, t), 1.588 - 0.006 * Math.sin(Math.PI * t) + (t > 0.44 && t < 0.56 ? 0.008 : 0)]), [-0.1, 1.592]], css(mix(o.skin, '#1c0a1c', 0.78), 0.72));
  if (hid) { blob(0, 1.6, 0.095, C('#05040a'), 0.92, 1.1); blob(0, 1.6, 0.11, C('#05040a'), 0.6, 1.0); }
  if (has('hollow')) both((k) => fill(smooth([[k * 0.084, 1.582], [k * 0.066, 1.57], [k * 0.049, 1.552], [k * 0.0525, 1.541], [k * 0.066, 1.551], [k * 0.082, 1.568]], true), sh(o.fem ? 0.26 : 0.4)));
  if (has('bags')) both((k) => blob(k * 0.036, 1.58, 0.02, o.shadow, 0.5, 0.42));
  if (has('blush')) both((k) => { blob(k * 0.055, 1.571, 0.017, C('#ff5a6a'), o.dark ? 0.24 : 0.34, 0.62); for (let i = 0; i < 3; i++) brush([[k * (0.05 + i * 0.005), 1.5735], [k * (0.048 + i * 0.005), 1.568]], 0.0007, 0.001, 0.0006, css(C('#e8424e'), 0.55)); });
  if (has('stubble')) { const w = 0.05; x.save(); x.beginPath(); x.ellipse(px(0), py(1.525), sz(w + 0.012), sz(0.036), 0, 0, 7); x.clip(); blob(0, 1.518, 0.066, C('#1c1410'), 0.5, 0.7); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.fillStyle = 'rgba(24,16,12,0.5)'; for (let i = 0; i < 300; i++) { const a = (r() - 0.5) * 0.12, b = 1.49 + r() * 0.066; if (Math.abs(a) < o.mouth.w && b > 1.529 && b < 1.545) continue; x.fillRect(px(a), py(b), 1.2, 2.4); } x.restore(); }
  if (has('crop')) {
    const q = 0.004, side = [[0.1, 1.655], [0.0895, 1.655], [0.0868, 1.622], [0.0832, 1.6], [0.0768, 1.581], [0.0668, 1.5675], [0.0525, 1.5595], [0.0375, 1.555], [0.024, 1.5535], [0.012, 1.5562], [0, 1.5545]], P = [...smooth(side), ...smooth(side).reverse().map(([a, b]) => [-a, b]), [-0.1, 1.484], [0.1, 1.484]], col = mix(o.hair, o.skin, 0.12); let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const u of [0.0042, 0.0026, 0.001, -0.0008]) fill(P.map(([a, b]) => [a, b > 1.5 ? b + u : b]), css(col, 0.22)); const E = smooth(side).slice(20); for (let i = 0; i < E.length; i++) both((k) => { const [a, b] = E[i], l = 0.0035 + r() * q; if (a > 0.022) brush([[k * a, b - 0.003], [k * (a + 0.0012 - 0.003 * r()), b + l * 0.7]], 0.0022, 0.0014, 0.0003, css(col, 0.4)); }); x.fillStyle = css(mix(o.hair, '#000000', 0.4), 0.42);
    T.inside(P, () => { for (let i = 0; i < 520; i++) x.fillRect(px((r() - 0.5) * 0.18), py(1.485 + r() * 0.12), 1.3, 3.2); }); x.save(); x.globalCompositeOperation = 'destination-out'; dot(0, o.head.my - 0.0008, o.mouth.w * 1.12 + 0.001, '#000', 0.46); x.restore();
  }
  if (has('wings')) both((k) => fill(smooth([[k * 0.0135, 1.5945], [k * 0.026, 1.6125], [k * 0.05, 1.6235], [k * 0.086, 1.6455], [k * 0.077, 1.6135], [k * 0.0665, 1.5905], [k * 0.05, 1.576], [k * 0.032, 1.5785]], true), 'rgba(178,58,150,0.86)'));
  if (has('slime')) { slimeFace(o, e, T); return; }
  both((k) => { if (has('oneeye') && k < 0) return; eye(o, e, k, T, m); if (!hid) brow(o, k, T, m); });
  if (!hid) { nose(o, T); mouth(o, e, T, m); }
  marks(o, e, T, m);
}

function eye(o, e, k, T, m) {      // k = 1: the hero's left eye, on the right of the picture
  const { x, fill, inside, edge, stroke, brush, dot } = T, has = (w) => o.marks.has(w), glow = has('glow'), dim = has('eyes'), shut = m.shut[k < 0 ? 0 : 1], w = o.w, h = o.h * m.open, tilt = o.tilt + m.tilt, [a1, b1, a2, b2, c1, d1, c2, d2, U] = o.eye, hu = h * U, hl = h * (1 - U), inn = -w / 2, out = w / 2, yi = -0.002 - tilt * 0.45, yo = tilt * 0.55, irisC = k < 0 ? o.iris2 : o.iris, lash = css(o.lashC), sh = (a) => css(o.shadow, a);
  const at = ([a, b]) => [k * (o.ex + a), o.ey + b], up = (t) => bez([inn, yi], [inn + w * a1, yi * 0.5 + hu * b1 * (1 - m.pinch)], [inn + w * a2, yo * 0.5 + hu * b2], [out, yo], t), low = (t) => bez([out, yo], [inn + w * c1, yo * 0.5 - hl * d1], [inn + w * c2, yi * 0.5 - hl * d2], [inn, yi], t), lid = [...run(18, up), ...run(16, low)].map(at);
  const thick = (t) => o.lash.t * (0.3 + 0.7 * sst(0, 0.62, t));
  if (dim && e === 'smile') { const L = run(16, (t) => at([lerp(inn, out, t), 0.0115 * Math.sin(Math.PI * t) - 0.0045])); x.save(); x.shadowColor = css(o.iris); x.shadowBlur = S * 0.03; stroke(L, (t) => 0.002 + 0.0056 * Math.sin(Math.PI * t), css(mix(o.iris, '#ffffff', 0.35))); x.restore(); stroke(L, (t) => 0.001 + 0.003 * Math.sin(Math.PI * t), css(mix(o.iris, '#ffffff', 0.82))); return; }
  if (glow) {      // a lit shape in the dark: with no brow and no mouth to see, the shape itself is angry, wide, hurt or laughing
    const lit = (draw) => { x.save(); x.shadowColor = css(irisC); x.shadowBlur = S * 0.05; draw(css(irisC), 1); draw(css(irisC), 1); x.restore(); draw(css(mix(irisC, '#ffffff', 0.72)), 0.5); };
    if (e === 'smile') { const L = run(16, (t) => at([lerp(inn, out, t), 0.0125 * Math.sin(Math.PI * t) - 0.005 + tilt * 0.3 * t])); lit((c, q) => stroke(L, (t) => (0.0022 + 0.0062 * Math.sin(Math.PI * t)) * q, c)); return; }
    const [op, sl] = { calm: [1, 0], angry: [0.74, 0.3], shout: [1.6, 0.2], hurt: [k > 0 ? 0.24 : 0.85, -0.3], blink: [0.12, 0] }[e], cy = o.ey + (yi + yo) / 2, q = lid.map(([a, b]) => [a, cy + (b - cy) * op + (Math.abs(a) - o.ex) * sl]), mid = [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
    lit((c, w1) => fill(w1 === 1 ? q : q.map(([a, b]) => [lerp(mid[0], a, 0.72), lerp(mid[1], b, 0.6)]), c));
    // a shout sets them alight
    if (e === 'shout') { const y1 = yo + w * 0.1; x.save(); x.shadowColor = css(irisC); x.shadowBlur = S * 0.04; brush([at([out - 0.008, y1 - 0.001]), at([out + 0.006, y1 + 0.008]), at([out + 0.009, y1 + 0.026])], 0.0085, 0.0062, 0.0004, css(irisC)); brush([at([out - 0.017, y1 + 0.004]), at([out - 0.008, y1 + 0.011]), at([out - 0.006, y1 + 0.022])], 0.006, 0.0042, 0.0004, css(irisC)); x.restore(); } return;
  }
  const c0 = (t) => at([lerp(inn + 0.002, out - 0.001, t), lerp(yi, yo, t) + (shut > 0 ? hu * 0.62 * Math.sin(Math.PI * t) - 0.002 : -Math.max(hl, 0.007) * 0.55 * Math.sin(Math.PI * t))]);
  if (!dim && shut && shut !== 2) { const col = has('kohl') ? css(mix(o.lashC, '#0a060e', 0.4), 0.85) : o.shade ? css(o.shade, 0.55) : has('deep') ? sh(0.5) : null; if (col) fill([...run(12, c0), ...run(12, (t) => { const p = c0(t); return [p[0], p[1] + 0.001 + 0.0095 * Math.sin(Math.PI * Math.pow(t, 0.9))]; }, 1, 0)], col); }
  if (!dim && !shut) {
    // the hollow under a heavy brow, dark paint, eye shadow
    if (has('deep')) { const [Wb, x0, x1] = BROW[o.brow.kind], by = browAt(o, k, m); fill([...run(8, (t) => [k * (lerp(x0, x1, t) + o.ex - EX), by(t)], 0, 0.8), ...run(8, (t) => at(up(t)), 0.9, 0), [k * 0.0105, 1.587], [k * 0.0068, 1.6]], css(o.shadow, 0.55)); }
    if (has('kohl')) fill([...run(14, (t) => at(beside(up, t, 0.003 + 0.0055 * sst(0, 0.7, t)))), at([out + 0.013, yo + 0.0095]), ...run(14, (t) => at(beside(low, t, 0.0062 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)))))], css(mix(o.lashC, '#0a060e', 0.4), 0.9));
    else if (o.shade) fill([...run(12, (t) => at(up(t))), ...run(12, (t) => at(beside(up, t, thick(t) + 0.0012 + 0.0078 * Math.sin(Math.PI * Math.pow(t, 1.25)))), 1, 0)], css(o.shade, 0.6));
  }
  const hole = has('porcelain') ? '#140a12' : null; if (hole && shut) { const c = o.ey + (yi + yo) / 2; fill(lid.map(([a, b]) => [a, c + (b - c) * (shut === 2 ? 0.6 : 1)]), hole); return; }
  if (shut === 2) {      // screwed up against a blow: the lids meet at the nose
    const c = (a, b) => at([a, b]); brush([c(out, 0.009), c(0, 0.0066), c(inn + 0.005, -0.001)], 0.002, 0.006, 0.0034, lash); brush([c(out - 0.004, -0.0095), c(0.002, -0.0066), c(inn + 0.005, -0.001)], 0.0012, 0.0044, 0.003, lash); return;
  }
  if (shut) {      // closed: a curve, down when they sleep, up when they laugh
    stroke(run(16, c0), (t) => lerp(0.0014, 0.0054, Math.sin(Math.PI * Math.pow(t, 0.75))) + 0.0008, lash);
    if (o.lash.n) for (const t of [0.72, 0.9]) { const p = c0(t); brush([p, [p[0] + k * 0.0055, p[1] - (shut > 0 ? -0.001 : 0.0045)]], 0.0026, 0.0016, 0.0004, lash); } return;
  }
  const blaze = has('lit') && e === 'shout', white = blaze ? mix(irisC, '#ffffff', 0.55) : dim ? C('#e4eaf2') : mix('#f5f1f0', o.skin, o.dark ? 0.1 : 0.04);
  if (blaze) { x.save(); x.shadowColor = css(irisC); x.shadowBlur = S * 0.06; fill(lid, css(irisC)); fill(lid, css(irisC)); x.restore(); }
  fill(lid, hole || css(white));
  inside(lid, () => {
    const top = Math.max(up(0.45)[1], up(0.6)[1]), rx = o.ir * m.iris, ry = rx * (o.pupil === 'tiny' ? 1.04 : o.kid ? 1.24 : 1.17), ix = k * (o.ex - 0.0008) + o.gaze[0], iy = o.ey + top + (o.lid * 2 - 1) * ry + o.gaze[1] - (m.hurt ? 0.001 : 0);
    if (blaze) { dot(ix, iy, rx * 0.9, css(mix(irisC, '#ffffff', 0.1), 0.55), 1.1); dot(ix, iy, rx * 0.45, 'rgba(255,255,255,0.95)', 1.1); } else iris(o, k, T, ix, iy, rx, ry, irisC);
    // the shade of the upper lid on the eye
    const g = x.createLinearGradient(0, py(o.ey + top), 0, py(o.ey + top - Math.min(h * 0.5, 0.009))); g.addColorStop(0, 'rgba(38,22,58,0.62)'); g.addColorStop(1, 'rgba(38,22,58,0)'); if (!blaze) { x.fillStyle = g; x.fillRect(px(k * o.ex) - sz(w), py(o.ey + top) - 20, sz(w * 2), sz(h * 0.6) + 20); }
  });
  if (dim) both((s) => { if (s !== k) return; const I = at([inn - 0.004, yi - 0.004]), P = at([inn + w * 0.3, yi + hu * 0.75]), Q = at([out + 0.004, yo + 0.008]); fill([I, P, Q, [Q[0], Q[1] + 0.012], [P[0], P[1] + 0.012], [I[0], I[1] + 0.012]], css(o.lashC)); });
  // the lids: a brushed upper lash, heaviest past the middle, with a flick; a light lower line; the fold above
  const f = o.lash.f, tip = at([out + f, yo + f * 0.55 + tilt * 0.15]); fill([...run(18, (t) => at(up(t))), tip, ...run(18, (t) => at(beside(up, t, thick(t))), 1, 0)], lash);
  for (let i = 0; i < o.lash.n; i++) { const t = 0.9 - i * 0.15, p = beside(up, t, thick(t) * 0.6), q = beside(up, t, thick(t) + 0.0058), d = [q[0] - p[0] + 0.0036, q[1] - p[1]]; brush([at(p), at([p[0] + d[0] * 0.6, p[1] + d[1] * 0.45]), at([p[0] + d[0], p[1] + d[1]])], 0.0034, 0.0022, 0.0004, lash); }
  stroke(run(12, (t) => at(low(t)), 0, 0.72), (t) => lerp(0.0014 + 0.0022 * o.under, 0.0004, t), css(o.lashC, dim ? 1 : 0.88)); if (o.under >= 1) for (const t of [0.14, 0.3, 0.46]) { const p = low(t), q = beside(low, t, 0.0052); brush([at(p), at([q[0] + 0.0012, q[1]])], 0.0018, 0.0012, 0.0004, lash); }
  if (!dim && !hole && !has('deep') && o.brow.gap > 0.0045) stroke(run(14, (t) => at(beside(up, t, thick(t) + 0.0036 + 0.0012 * Math.sin(Math.PI * t))), 0.16, 0.94), (t) => 0.0004 + 0.0011 * Math.sin(Math.PI * t), css(o.line, 0.6));
  if (has('bags') || has('old')) brush([at([inn + 0.004, -hl - 0.0035]), at([0.002, -hl - 0.0085]), at([out - 0.008, -hl - 0.0035])], 0.0005, 0.0015, 0.0004, css(o.line, 0.62));
  if (has('crow')) for (const [a, b] of [[0.0035, 0.005], [0.001, -0.0008], [-0.003, -0.0062]]) brush([at([out + 0.0065, yo + a]), at([out + 0.0145, yo + b * 1.5])], 0.0014, 0.0011, 0.0004, css(o.line, 0.62));
}
// the iris: dark above where the lid shades it, bright below; two lights on the same side of both eyes
function iris(o, k, T, ix, iy, rx, ry, c) {
  const { x, dot } = T, kind = o.marks.has('disc') && k > 0 ? 'disc' : o.pupil, el = (a, b, w, h, col, rot = 0) => { x.beginPath(); x.ellipse(sz(a), -sz(b), sz(w), sz(h), rot, 0, 7); x.fillStyle = col; x.fill(); };
  x.save(); if (o.marks.has('shine')) { x.shadowColor = css(c); x.shadowBlur = S * 0.045; } x.translate(px(ix), py(iy));
  if (kind === 'disc') { el(0, 0, rx * 0.98, rx * 0.98, css(c)); x.shadowBlur = 0; x.lineWidth = sz(0.0015); x.strokeStyle = css(mix(c, '#200408', 0.7)); x.stroke(); el(-rx * 0.34, rx * 0.36, rx * 0.2, rx * 0.2, css(mix(c, '#ffffff', 0.7))); x.restore(); return; }
  const g = x.createLinearGradient(0, -sz(ry), 0, sz(ry)); g.addColorStop(0, css(mix(c, '#0a0612', 0.76))); g.addColorStop(0.42, css(mix(c, '#0a0612', 0.32))); g.addColorStop(0.75, css(c)); g.addColorStop(1, css(mix(c, '#ffffff', 0.45))); el(0, 0, rx, ry, g); x.shadowBlur = 0; x.beginPath(); x.ellipse(0, 0, sz(rx), sz(ry), 0, 0, 7); x.lineWidth = sz(0.0016); x.strokeStyle = css(mix(c, '#08040e', 0.82)); x.stroke();
  if (kind === 'blank') { el(0, ry * 0.05, rx * 0.72, ry * 0.7, css(mix(c, '#ffffff', 0.62), 0.9)); x.restore(); return; }
  const ink = css(mix(c, '#06030a', 0.93)); if (kind !== 'tiny') el(0, -ry * 0.5, rx * 0.62, ry * 0.36, css(mix(c, '#ffffff', 0.5), 0.55));
  if (kind === 'ring') { for (const [r, w] of [[0.74, 0.0011], [0.5, 0.0015]]) { x.beginPath(); x.arc(0, 0, sz(rx * r), 0, 7); x.lineWidth = sz(w); x.strokeStyle = css(mix(c, '#04101e', 0.75)); x.stroke(); } for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; x.beginPath(); x.moveTo(Math.cos(a) * sz(rx * 0.5), Math.sin(a) * sz(rx * 0.5)); x.lineTo(Math.cos(a) * sz(rx * 0.92), Math.sin(a) * sz(rx * 0.92)); x.stroke(); } el(0, 0, rx * 0.26, rx * 0.26, css(mix(c, '#ffffff', 0.85))); x.restore(); return; }
  if (kind === 'slit') el(0, ry * 0.04, rx * 0.19, ry * 0.76, ink); else if (kind === 'tiny') el(0, 0, rx * 0.56, ry * 0.56, ink); else el(0, ry * 0.06, rx * 0.41, ry * 0.46, ink);
  const lit = 'rgba(255,255,255,0.96)'; if (kind === 'star') { const r = sz(rx * 0.48); x.fillStyle = lit; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * 0.34 : r; x.lineTo(-sz(rx * 0.36) + Math.cos(a) * q, -sz(ry * 0.38) + Math.sin(a) * q); } x.fill(); } else el(-rx * 0.36, ry * 0.38, rx * (kind === 'tiny' ? 0.22 : 0.3), ry * (kind === 'tiny' ? 0.2 : 0.25), lit, -0.4); if (kind !== 'tiny') el(rx * 0.4, -ry * 0.42, rx * 0.14, ry * 0.11, lit);
  x.restore();
}

// where the middle of a brow runs: t from the nose to the temple
function browAt(o, k, m) {
  const b = o.brow, tc = 0.64, sharp = BROW[b.kind][3], up = m.cock && k > 0 ? 1 : 0; let rise = m.hurt ? -0.0045 : Math.min(Math.max(b.rise, 0.0152), b.rise + m.rise * (b.rise > 0.0065 ? 0.75 : 1)); if (up) rise -= 0.0015;
  const y0 = o.ey + o.h * o.eye[8] * 0.94 + b.gap + b.t * 0.5 - rise * 0.52 + m.dy + (up ? 0.0042 : 0); return (t) => (t < tc ? y0 + rise * (sharp ? t / tc : Math.sin(t / tc * Math.PI / 2)) : y0 + rise - b.fall * Math.pow((t - tc) / (1 - tc), sharp ? 1 : 1.6));
}
function brow(o, k, T, m) {
  const { fill, stroke, brush } = T, [W, x0, x1] = BROW[o.brow.kind], y = browAt(o, k, m), th = (t) => { const q = t * 3, X = [0, 0.33, 0.64, 1], i = t < X[1] ? 0 : t < X[2] ? 1 : 2; return o.brow.t * lerp(W[i], W[i + 1], (t - X[i]) / (X[i + 1] - X[i])); }, col = css(o.browC), at = (t, d = 0) => [k * (lerp(x0, x1, t) + o.ex - EX), y(t) + d];
  stroke(run(22, (t) => at(t)), th, col);
  if (o.brow.kind === 'bushy') for (const [t, a, l] of [[0.03, 84, 0.24], [0.13, 58, 0.26], [0.26, 48, 0.28], [0.39, 42, 0.3], [0.52, 36, 0.34], [0.65, 30, 0.42], [0.78, 22, 0.56], [0.92, 10, 0.72]]) { const w = o.brow.t * l, p = at(t, th(t) * 0.22), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), u = Math.min(1, t + 0.17); fill([at(Math.max(0, t - 0.08), 0), [p[0] + k * w * c, p[1] + w * s + th(t) * 0.2], at(u, th(u) * 0.3), at(u, -th(u) * 0.3)], col); }
  // the skin pushed together between two angry brows
  if (m.furrow && !o.kid) brush([[k * 0.0056, y(0) - 0.0052], [k * 0.0074, y(0) + 0.0036]], 0.0004, 0.0017 * m.furrow, 0.0004, css(o.line, 0.72));
}

function nose(o, T) {
  const { fill, stroke, brush, dot, blob } = T, [, nw, up] = o.head.n, y = 1.5735 + up, w = nw * 0.86, sh = (a) => css(o.shadow, a), ln = (a) => css(o.line, a), kind = o.nose, light = (a, b, r, al) => blob(a, b, r * 2, mix(o.skin, '#ffffff', 0.75), Math.min(1, al * 1.5), 1.15);
  const under = (a, d, al) => fill(smooth([[-a, y - 0.004], [-a * 0.45, y - d * 0.86], [0, y - d], [a * 0.45, y - d * 0.86], [a, y - 0.004], [a * 0.35, y - d * 0.62], [-a * 0.35, y - d * 0.62]], true), sh(al)), holes = (a, r, al) => both((k) => dot(k * a, y - 0.0063, r, ln(al), 0.5, k * -0.35)), wings = (a, wd) => both((k) => brush([[k * a * 0.84, y + 0.0042], [k * a * 1.16, y - 0.001], [k * a * 0.8, y - 0.0062]], 0.0006, wd * 1.3, 0.0009, ln(0.85)));
  if (kind === 'snub') { holes(0.0033, 0.0014, 0.8); light(-0.0012, y + 0.0014, 0.0017, 0.6); return; }
  if (kind === 'small') { brush([[-0.0042, y - 0.0056], [0.0004, y - 0.009], [0.005, y - 0.0054]], 0.0006, 0.0028, 0.0006, ln(0.85)); light(-0.0012, y + 0.0016, 0.0015, 0.5); return; }
  if (kind === 'neat') { fill(smooth([[0.0036, y + 0.013], [0.0074, y + 0.001], [w * 0.98, y - 0.0044], [0.0032, y - 0.0028]], true), sh(0.72)); under(w * 0.92, 0.0088, 0.95); holes(w * 0.42, 0.0019, 0.85); return; }
  if (kind === 'broad') { fill(smooth([[0.0052, 1.6], [0.0066, 1.588], [w * 0.8, y - 0.001], [w * 0.5, y - 0.003], [0.0034, 1.584]], true), sh(0.34)); under(w * 0.9, 0.0088, 0.62); wings(w, 0.0022); holes(w * 0.45, 0.0026, 0.85); light(-0.0018, y + 0.0012, 0.0022, 0.22); return; }
  if (kind === 'bulb') { const r = w * 0.62; blob(0, y - 0.0005, w * 1.25, C('#c8382e'), o.dark ? 0.16 : 0.26, 0.9); fill(smooth([[0.0056, 1.602], [0.0074, 1.588], [r, y + 0.002], [r * 0.92, y - 0.005], [r * 0.4, y - 0.0024], [0.0036, 1.586]], true), sh(0.42)); wings(w, 0.0026); brush([[-r, y - 0.0012], [-r * 0.55, y - 0.0088], [0, y - 0.0098], [r * 0.55, y - 0.0088], [r, y - 0.0012]], 0.0006, 0.0026, 0.0006, ln(0.82)); holes(w * 0.62, 0.002, 0.8); light(-r * 0.32, y + 0.0028, 0.003, 0.42); return; }
  // a straight or a hooked one: a side in the shade from the brow to the wing, and its line
  const hook = kind === 'hook', L = hook ? [[0.0072, 1.608], [0.0104, 1.594], [0.0078, 1.583], [0.0092, y + 0.0012], [w * 1.02, y - 0.0042]] : [[0.0076, 1.608], [0.0056, 1.594], [0.0064, 1.583], [0.0078, y + 0.0015], [w * 0.98, y - 0.0038]], R = smooth(L);
  fill([...R, [w * 0.62, y - 0.0066], [0.0022, y - 0.0048], [0.0034, y + 0.004], [0.0026, 1.592]], sh(o.dark ? 0.6 : 0.46)); stroke(R, (t) => lerp(0.0009, hook ? 0.0034 : 0.0028, sst(0.1, 0.9, t)), ln(0.8)); under(w * 0.9, hook ? 0.0112 : 0.009, 0.9); holes(w * 0.46, 0.0019, 0.8); brush([[-w * 0.92, y + 0.0018], [-w * 1.06, y - 0.0018], [-w * 0.8, y - 0.0056]], 0.0004, 0.0015, 0.0005, ln(0.6));
}

const CAVE = '#4a0f1a', TEETH = '#f6f1ea';
function mouth(o, e, T, m) {
  const { x, fill, inside, edge, stroke, brush, dot } = T, y = o.head.my, W = o.mouth.w * (o.kid ? 1.2 : o.fem ? 1.36 : 1.24), B = o.mouth.bend, ln = (a = 1) => css(o.line, a), has = (w) => o.marks.has(w), fangs = has('fangs') || has('tiger'), lipC = o.lip && o.lip[0], full = o.lip ? o.lip[1] : 0, sh = (a) => css(o.shadow, a), men = !o.fem;
  if (has('hinge')) {
    const w = W * 0.8, d = e === 'shout' ? 0.0185 : e === 'angry' || e === 'hurt' ? 0.0062 : 0, c = e === 'smile' ? 0.0048 : e === 'calm' ? 0.0008 : -0.0012; both((k) => brush([[k * w, y + c], [k * w * 1.05, y - 0.014], [k * w * 0.94, y - 0.036]], 0.0013, 0.0017, 0.0007, ln(0.9)));
    if (d) { const P = [[-w, y + 0.0035 + c], [0, y + 0.0052], [w, y + 0.0035 + c], [w * 1.03, y - d], [0, y - d - 0.0016], [-w * 1.03, y - d]]; fill(P, '#140a12'); inside(P, () => { if (d > 0.01) { fill([[-w, y + 0.008], [w, y + 0.008], [w, y - 0.0006], [-w, y - 0.0006]], '#d9d2ca'); fill([[-w * 1.1, y - d - 0.004], [w * 1.1, y - d - 0.004], [w * 1.1, y - d + 0.0036], [-w * 1.1, y - d + 0.0036]], '#d9d2ca'); } }); edge(P, 0.0018, ln()); }
    else stroke(smooth([[-w, y + c], [0, y - c * 0.7], [w, y + c]]), (t) => lerp(0.0016, 0.0036, Math.sin(Math.PI * t)), ln()); return;
  }
  const below = (w, d = 0.0092) => brush([[-w * 0.36, y - d], [0, y - d - 0.0017], [w * 0.36, y - d]], 0.0004, 0.0021, 0.0004, sh(0.8));
  // shut: one line, thick in the middle; skew: the corner on the right of the picture is pulled up
  const shut = (w, bend, skew = 0) => {
    const c = bend * 0.0068, a = [-w, y + c - skew * 0.0012], b = [w, y + c + skew * 0.0062];
    if (lipC) { const f = full; fill(smooth([[-w * 0.64, y + c * 0.35], [-w * 0.24, y + 0.0047 * f], [0, y + 0.0033 * f], [w * 0.24, y + 0.0047 * f + skew * 0.0012], [w * 0.64, y + c * 0.35 + skew * 0.003], [w * 0.3, y - 0.0064 * f], [0, y - 0.0077 * f], [-w * 0.3, y - 0.0064 * f]], true), css(lipC, 0.9)); dot(-w * 0.16, y - 0.0042 * f, 0.0021, css(mix(lipC, '#ffffff', 0.6), 0.5), 0.5); }
    stroke(smooth([a, [-w * 0.42, y + c * 0.12 - 0.0004], [0, y - c * 0.42], [w * 0.42, y + c * 0.12 + skew * 0.0012], b]), (t) => lerp(0.0014, 0.0042, Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06))), ln());
    if (skew > 0.2) { brush([[w - 0.0006, y + c + skew * 0.0062 + 0.0028], [w + 0.0038, y + c + skew * 0.0062 - 0.0006], [w + 0.0026, y + c + skew * 0.0062 - 0.0044]], 0.0007, 0.0027, 0.0007, ln(0.9)); } else if (bend < -0.3) both((k) => brush([[k * (w - 0.0006), y + c + 0.0008], [k * (w + 0.0026), y + c - 0.0036]], 0.0021, 0.0016, 0.0005, ln(0.85)));
    below(w, lipC ? 0.0077 * full + 0.0028 : 0.0088);
  };
  // lips: the upper with its bow, the lower fuller; gap: how far they are parted
  const lips = (w, bend, gap = 0, skew = 0) => {
    const f = full || 0.7, c = bend * 0.0066, g = gap / 2, L = lipC || mix(o.skin, '#d8505a', 0.42), lean = (P) => P.map(([a, b]) => [a, b + (a > 0 ? skew * 0.0068 * Math.pow(a / w, 1.5) : skew * 0.0012 * a / w)]), hf = (P) => mirror(P); fill(smooth(lean(hf([[-w, y + c], [-w * 0.55, y + 0.0032 * f + c * 0.4 + g], [-w * 0.22, y + 0.0058 * f + g], [0, y + 0.0042 * f + g]]).concat([[w * 0.45, y + 0.0004 + g * 0.6], [0, y - 0.0012 + g], [-w * 0.45, y + 0.0004 + g * 0.6]])), true), css(mix(L, o.line, 0.26), 0.96));
    fill(smooth(lean(hf([[-w * 0.93, y + c * 0.7], [-w * 0.52, y - 0.0057 * f - g], [0, y - 0.0079 * f - g]]).concat([[w * 0.45, y - g * 0.6], [0, y - 0.0012 - g], [-w * 0.45, y - g * 0.6]])), true), css(L, 0.95)); dot(-w * 0.2, y - 0.0045 * f - g, 0.0024, css(mix(L, '#ffffff', 0.62), 0.55), 0.5);
    if (gap) { const hole = smooth([[-w * 0.8, y + c * 0.5], [-w * 0.35, y + g], [0, y + g - 0.0006], [w * 0.35, y + g], [w * 0.8, y + c * 0.5], [w * 0.35, y - g], [0, y - g - 0.0004], [-w * 0.35, y - g]], true); fill(hole, CAVE); inside(hole, () => fill([[-w * 0.6, y + g + 0.002], [w * 0.6, y + g + 0.002], [w * 0.5, y + g * 0.1], [-w * 0.5, y + g * 0.1]], TEETH)); }
    else stroke(smooth(lean([[-w * 1.03, y + c - 0.0002], [-w * 0.45, y + 0.0004], [0, y - 0.0013], [w * 0.45, y + 0.0004], [w * (skew ? 1.12 : 1.03), y + c - 0.0002 + skew * 0.0008]])), (t) => 0.0012 + 0.0023 * Math.sin(Math.PI * t), ln()); if (bend < -0.3) both((k) => brush([[k * w, y + c], [k * (w + 0.0022), y + c - 0.003]], 0.0012, 0.001, 0.0004, ln(0.7))); if (skew) brush([[w * 1.1, y + c + skew * 0.0112], [w * 1.1 + 0.0032, y + c + skew * 0.0078], [w * 1.1 + 0.0018, y + c + skew * 0.0038]], 0.0004, 0.0016, 0.0004, ln(0.8)); below(w, 0.0079 * f + 0.003 + g);
  };
  // teeth together: a line above, a line below, from left to right
  const teeth = (top, low, o2 = {}) => {
    const P = [...smooth(top), ...smooth(low).reverse()], w = top[top.length - 1][0] - top[0][0], cx = (top[top.length - 1][0] + top[0][0]) / 2; fill(P, TEETH); inside(P, () => { const n = o2.n || 7; for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * 0.94, a = cx + w * u * (1 - 0.1 * Math.abs(u)); stroke([[a, y + 0.016], [a * 0.97, y - 0.018]], () => 0.0009, 'rgba(90,40,50,0.5)'); } const mid = smooth(top.map((p, i) => [p[0], (p[1] + low[Math.min(low.length - 1, i)][1]) / 2 - 0.0002])); stroke(mid, () => 0.0013, 'rgba(90,40,50,0.62)'); both((k) => T.blob(cx + k * w * 0.5, y + (k > 0 ? top[top.length - 1][1] - y : top[0][1] - y), 0.008, C(CAVE), 0.75)); });
    if (fangs || o2.fang) for (const k of [-1, 1]) { const a = cx + k * w * 0.27, i = Math.round((0.5 + k * 0.27) * (top.length - 1)), t = top[i][1]; fill([[a - 0.0026, t + 0.0004], [a + 0.0026, t + 0.0004], [a - k * 0.0002, t - 0.0096]], '#ffffff'); edge([[a - 0.0026, t + 0.0004], [a + 0.0026, t + 0.0004], [a - k * 0.0002, t - 0.0096]], 0.0009, ln()); }
    edge(P, lipC ? 0.0036 : 0.003, lipC ? css(mix(lipC, o.line, 0.3)) : ln());
  };
  const grin = (w, s = 1) => { const h = w / 0.023; teeth([[-w, y + 0.0062 * s], [-w * 0.55, y + 0.0016], [0, y + 0.0004], [w * 0.55, y + 0.0016], [w, y + 0.0062 * s]], [[-w * 0.95, y + 0.0036 * s], [-w * 0.56, y - 0.0082 * h], [0, y - 0.0116 * h], [w * 0.56, y - 0.0082 * h], [w * 0.95, y + 0.0036 * s]]); both((k) => brush([[k * (w - 0.001), y + 0.0062 * s + 0.0034], [k * (w + 0.0034), y + 0.0062 * s], [k * (w + 0.0024), y + 0.0062 * s - 0.004]], 0.0005, 0.0017, 0.0005, ln(0.8))); below(w, 0.0116 * h + 0.0034); };
  const grit = (w) => { const h = w / 0.018; teeth([[-w, y - 0.0014], [-w * 0.55, y + 0.0042 * h], [0, y + 0.005 * h], [w * 0.55, y + 0.0042 * h], [w, y - 0.0014]], [[-w * 0.94, y - 0.0058 * h], [-w * 0.5, y - 0.0078 * h], [0, y - 0.0074 * h], [w * 0.5, y - 0.0078 * h], [w * 0.94, y - 0.0058 * h]]); below(w, 0.0116 * h); };
  // one side of the lip pulled up off the teeth
  const snarl = (w) => { const h = w / 0.019; teeth([[-w * 0.92, y - 0.0016], [-w * 0.45, y + 0.0014], [0, y + 0.0038 * h], [w * 0.5, y + 0.0086 * h], [w, y + 0.0062 * h]], [[-w * 0.86, y - 0.0052 * h], [-w * 0.42, y - 0.0078 * h], [w * 0.06, y - 0.0082 * h], [w * 0.56, y - 0.0062 * h], [w * 0.98, y - 0.0004]], { fang: men }); brush([[w * 0.62, 1.566], [w * 1.12, 1.556], [w * 1.3, 1.542]], 0.0005, 0.0019, 0.0005, ln(0.75)); below(w, 0.0112 * h); };
  const sneer = (w) => { teeth([[-w * 0.86, y - 0.0004], [-w * 0.3, y - 0.0008], [w * 0.2, y + 0.0014], [w * 0.66, y + 0.0046], [w * 1.12, y + 0.0084]], [[-w * 0.8, y - 0.0016], [-w * 0.3, y - 0.0058], [w * 0.24, y - 0.0064], [w * 0.72, y - 0.0026], [w * 1.1, y + 0.0064]], { n: 6 }); brush([[w * 1.1, y + 0.0112], [w * 1.12 + 0.0036, y + 0.0078], [w * 1.12 + 0.0024, y + 0.004]], 0.0005, 0.0017, 0.0005, ln(0.8)); below(w, 0.0098); };
  // open: the dark, the teeth above (and below, in a big mouth), the tongue
  const open = (w, rise, dn, smile, two) => {
    const s = smile * 0.0066, P = [...smooth([[-w, y + s], [-w * 0.5, y + rise * 0.82 + s * 0.24], [0, y + rise], [w * 0.5, y + rise * 0.82 + s * 0.24], [w, y + s]]), ...smooth([[w, y + s], [w * 0.84, y - dn * 0.62], [w * 0.42, y - dn * 0.96], [0, y - dn], [-w * 0.42, y - dn * 0.96], [-w * 0.84, y - dn * 0.62], [-w, y + s]])]; fill(P, CAVE);
    inside(P, () => { dot(0, y - dn * 0.92, w * 0.62, '#d8626a', dn * 0.44 / (w * 0.62)); const t = Math.min(0.0058, dn * 0.34); fill([[-w, y + s + 0.012], [w, y + s + 0.012], ...smooth([[w * 0.92, y + s - 0.0016], [w * 0.5, y + rise * 0.82 + s * 0.2 - t], [0, y + rise - t * 1.06], [-w * 0.5, y + rise * 0.82 + s * 0.2 - t], [-w * 0.92, y + s - 0.0016]])], TEETH); if (two) fill(smooth([[-w * 0.62, y - dn * 0.76], [0, y - dn * 0.84], [w * 0.62, y - dn * 0.76], [w * 0.5, y - dn * 1.2], [-w * 0.5, y - dn * 1.2]], true), TEETH); if (fangs || has('fang')) for (const k of [-1, 1]) { if (has('fang') && !fangs && k < 0) continue; const t0 = y + rise * 0.8 + s * 0.24; fill([[k * w * 0.62, t0], [k * w * 0.32, t0 + 0.001], [k * w * 0.47, t0 - 0.0112]], TEETH); } });
    edge(P, lipC ? 0.0038 : 0.0032, lipC ? css(mix(lipC, o.line, 0.2)) : ln()); below(w * 0.9, dn + 0.0032);
  };
  // the grin of a theatre mask: a black crescent, no teeth
  const cut = (w) => { const P = [...smooth([[-w, y + 0.0112], [-w * 0.52, y + 0.0036], [0, y + 0.0012], [w * 0.52, y + 0.0036], [w, y + 0.0112]]), ...smooth([[w, y + 0.0112], [w * 0.78, y - 0.0004], [w * 0.4, y - 0.0076], [0, y - 0.0096], [-w * 0.4, y - 0.0076], [-w * 0.78, y - 0.0004], [-w, y + 0.0112]])]; fill(P, '#140a12'); both((k) => brush([[k * (w - 0.0008), y + 0.0148], [k * (w + 0.003), y + 0.0112], [k * (w + 0.0022), y + 0.0068]], 0.0005, 0.002, 0.0005, ln(0.8))); below(w * 0.9, 0.0134); };
  const small = o.kid || (o.fem && W < 0.0125), yell = clamp(W * 1.18, small ? 0.0155 : 0.0168, 0.0235);
  switch (m.mouth) {
    case 'yell': return open(yell, 0.0072, small ? 0.0172 : 0.0212, 0.12, men && !o.kid);
    case 'hurt': return grit(clamp(W, 0.013, 0.0175));
    case 'beam': return open(Math.max(W, 0.0165), 0.0006, 0.0136, 1.15);
    case 'laugh': return open(clamp(W * 1.08, 0.0185, 0.0225), 0.0012, 0.0192, 1.25);
    case 'grin': return grin(Math.max(W, 0.0195), e === 'calm' || e === 'blink' ? Math.max(0.75, B) : 1);
    case 'grit': return grit(clamp(W * 1.06, 0.0135, 0.0205));
    case 'snarl': return snarl(clamp(W * 1.04, 0.0145, 0.0205));
    case 'sneer': return sneer(clamp(W * 1.1, 0.0135, 0.017));
    case 'part': return lips(e === 'calm' || e === 'blink' ? W : W * 1.06, e === 'angry' ? -0.45 : B, e === 'angry' ? 0.0052 : 0.0034);
    case 'cut': return cut(W);
    case 'lips': return lips(W, B);
    case 'smile': return full > 0.6 ? lips(W * 1.08, 0.85) : shut(W * 1.12, 0.95);
    case 'smirk': if (full >= 0.6) return lips(W, 0.1, 0, e === 'calm' || e === 'blink' ? Math.max(0.6, B * 1.6) : 1.1); return shut(W, e === 'angry' ? 0.05 : 0.12, e === 'calm' || e === 'blink' ? Math.max(0.5, B * 1.8) : 1);
    case 'pout': return shut(0.0088, -0.75);
    case 'proud': return shut(W, 0.35);
    case 'cold': return o.mouth.kind === 'lips' || o.mouth.kind === 'part' ? lips(W * 1.04, 0.4) : shut(W, 0.35, 0.35);
    case 'frown': return shut(W, e === 'angry' ? Math.min(B, -0.6) - 0.2 : B);
    default: return e === 'angry' ? (full > 0.6 ? lips(W * 0.96, -0.72) : shut(W, -0.72)) : shut(W, B);
  }
}

function marks(o, e, T, m) {
  const { x, fill, brush, blob, dot, edge } = T, w = o.marks, col = (c, a = 1) => css(C(c), a), ln = (a) => css(o.line, a), sh = (a) => css(o.shadow, a), iris = (a) => css(o.iris, a), wide = Math.max(o.mouth.w, m.mouth === 'yell' ? 0.019 : 0), nw = o.head.n[1];
  if (w.has('fold')) both((k) => brush([[k * (nw * 0.86 + 0.0034), 1.5695], [k * (Math.max(wide, nw) + 0.0088), 1.5545], [k * (wide + 0.0102), 1.5375]], 0.0007, 0.0028, 0.0007, ln(0.7)));
  if (w.has('furrow') && !m.furrow) both((k) => brush([[k * 0.0054, 1.6085], [k * 0.0072, 1.6185]], 0.0004, 0.0016, 0.0004, ln(0.66)));
  if (w.has('cleft')) brush([[0.0002, 1.5125], [-0.0004, 1.5065]], 0.0005, 0.0017, 0.0005, ln(0.6));
  if (w.has('wrinkle') || w.has('old')) for (const [y, a] of [[1.6545, 0.03], [1.664, 0.025]]) brush([[-a, y], [-a * 0.4, y + 0.0026], [0, y + 0.001], [a * 0.4, y + 0.0026], [a, y]], 0.0004, 0.0015, 0.0004, ln(0.55));
  if (w.has('freckles')) for (const [a, b] of [[0.044, 1.577], [0.052, 1.573], [0.059, 1.579], [0.048, 1.567], [0.036, 1.572], [0.012, 1.58]]) both((k) => dot(k * a, b, 0.0014, sh(0.85)));
  if (w.has('scarbrow')) brush([[-0.03, 1.65], [-0.036, 1.626], [-0.034, 1.574]], 0.0008, 0.0036, 0.0006, css(mix(o.skin, o.dark ? '#c89a88' : '#c05a58', 0.75)));
  if (w.has('scarcheek')) { const c = css(mix(o.skin, '#b04a48', 0.75)); brush([[0.066, 1.572], [0.052, 1.558], [0.036, 1.553]], 0.0006, 0.0033, 0.0006, c); for (const q of [0.3, 0.6]) brush([[0.066 - q * 0.032, 1.571 - q * 0.02 + 0.004], [0.064 - q * 0.032, 1.571 - q * 0.02 - 0.006]], 0.0006, 0.0015, 0.0004, c); }
  if (w.has('warpaint')) both((k) => fill([[k * 0.015, 1.5845], [k * 0.069, 1.589], [k * 0.06, 1.571], [k * 0.021, 1.5735]], col('#c8202e', 0.92)));
  if (w.has('tiger')) { both((k) => { for (const [y, l, q] of [[1.576, 0.031, 0.0066], [1.56, 0.027, 0.006], [1.545, 0.019, 0.005]]) brush([[k * 0.074, y + 0.003], [k * (0.073 - l * 0.45), y + 0.002], [k * (0.077 - l), y - 0.003]], q * 0.12, q * 0.95, 0.0004, col('#2a140c', 0.94)); }); for (const k of [-1, 0, 1]) brush([[k * 0.012, 1.672], [k * 0.009, 1.655], [k * 0.005, 1.642]], 0.0048, 0.004, 0.0004, col('#2a140c', 0.94)); }
  if (w.has('lava')) for (const P of [[[0.078, 1.6], [0.062, 1.585], [0.056, 1.564]], [[0.062, 1.585], [0.05, 1.58], [0.044, 1.572]], [[0.056, 1.564], [0.062, 1.55], [0.056, 1.536]], [[-0.05, 1.67], [-0.044, 1.655], [-0.052, 1.64]], [[-0.076, 1.57], [-0.064, 1.562], [-0.062, 1.546]]]) { brush(P, 0.0038, 0.005, 0.0016, col('#ff5a10', 0.92)); brush(P, 0.0012, 0.002, 0.0006, col('#ffe08a')); }
  if (w.has('cracks')) for (const P of [[[0.02, 1.675], [0.03, 1.64], [0.012, 1.62]], [[0.03, 1.64], [0.056, 1.632], [0.072, 1.612]], [[-0.07, 1.625], [-0.05, 1.57], [-0.06, 1.53]], [[-0.05, 1.57], [-0.02, 1.555], [-0.012, 1.53]], [[0.06, 1.58], [0.04, 1.55], [0.046, 1.512]]]) { brush(P, 0.003, 0.005, 0.001, col('#8a4aff', 0.9)); brush(P, 0.001, 0.0021, 0.0005, col('#efe0ff')); }
  if (w.has('runes')) both((k) => { brush([[k * 0.05, 1.58], [k * 0.058, 1.56], [k * 0.05, 1.535]], 0.0044, 0.0032, 0.0005, col('#9d4edd')); brush([[k * 0.062, 1.584], [k * 0.07, 1.566], [k * 0.066, 1.546]], 0.0034, 0.0026, 0.0005, col('#9d4edd')); });
  if (w.has('gem')) { fill([[0, 1.661], [0.0064, 1.65], [0, 1.637], [-0.0064, 1.65]], col('#ffd84a')); edge([[0, 1.661], [0.0064, 1.65], [0, 1.637], [-0.0064, 1.65]], 0.0011, col('#7a4a10')); }
  if (w.has('dot')) dot(0, 1.65, 0.0038, col('#c8323c'));
  if (w.has('flower')) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566; dot(Math.cos(a) * 0.0046, 1.649 - Math.sin(a) * 0.0046, 0.0036, col('#d8283c'), 0.66, a); }
  if (w.has('mole')) dot(0.0215, 1.5475, 0.0016, col('#2a1216'));
  if (w.has('tear')) { brush([[-0.04, 1.584], [-0.0415, 1.56], [-0.04, 1.533]], 0.0022, 0.003, 0.0038, col('#b80a18')); }
  if (w.has('gills')) both((k) => { for (let i = 0; i < 3; i++) brush([[k * (0.058 + i * 0.0065), 1.561 + i * 0.003], [k * (0.054 + i * 0.0065), 1.55 + i * 0.003], [k * (0.056 + i * 0.0065), 1.538 + i * 0.003]], 0.0006, 0.0023, 0.0005, col('#2a5a7a')); });
  if (w.has('stitches')) { const q = col('#80ffdb', 0.95); brush([[0.024, 1.547], [0.044, 1.556], [0.066, 1.562]], 0.001, 0.002, 0.001, q); for (let i = 0; i < 5; i++) brush([[0.028 + i * 0.0086, 1.5545 + i * 0.0026], [0.03 + i * 0.0086, 1.5435 + i * 0.0026]], 0.0009, 0.0016, 0.0009, q); }
  if (w.has('plaster')) { x.save(); x.translate(px(0.002), py(1.582)); x.rotate(-0.12); x.fillStyle = col('#f0d2b0'); x.strokeStyle = col('#8a5a48'); x.lineWidth = sz(0.0011); x.beginPath(); x.roundRect(-sz(0.0145), -sz(0.0048), sz(0.029), sz(0.0096), sz(0.0036)); x.fill(); x.stroke(); x.fillStyle = col('#fff4e4'); x.fillRect(-sz(0.0048), -sz(0.0038), sz(0.0096), sz(0.0076)); x.restore(); }
  // Lux: a facet of blue glass under one eye; Fenn: a splinter of light from an eye down the cheek; Noct: the edge of a face, caught by the light
  if (w.has('jewel')) { fill([[-0.0475, 1.5755], [-0.0295, 1.5755], [-0.0375, 1.558]], col('#18b8ea')); fill([[-0.0475, 1.5755], [-0.0385, 1.5755], [-0.0375, 1.558]], col('#9fecff')); edge([[-0.0475, 1.5755], [-0.0295, 1.5755], [-0.0375, 1.558]], 0.001, col('#0a4a78')); }
  if (w.has('shard')) { x.save(); x.shadowColor = iris(1); x.shadowBlur = S * 0.05; fill(smooth([[-0.046, 1.592], [-0.034, 1.586], [-0.036, 1.566], [-0.043, 1.531], [-0.055, 1.56], [-0.0565, 1.582]], true), css(mix(o.iris, '#ffffff', 0.7))); x.restore(); }
  if (w.has('ray')) { x.save(); x.shadowColor = iris(1); x.shadowBlur = S * 0.04; for (const [P, q] of [[[[0.058, 1.664], [0.068, 1.65], [0.0745, 1.631]], 0.0047], [[[0.0768, 1.619], [0.0775, 1.604], [0.075, 1.589]], 0.0061], [[[0.0725, 1.578], [0.065, 1.558], [0.052, 1.536]], 0.0055], [[[0.0455, 1.528], [0.036, 1.5165], [0.024, 1.5095]], 0.0041], [[[0.0035, 1.5815], [0.0085, 1.574], [0.003, 1.5695]], 0.0033], [[[-0.004, 1.5405], [0.005, 1.5395], [0.0125, 1.5425]], 0.0030]]) brush(P, 0.0005, q, 0.0005, iris(0.9)); x.restore(); }
  if (w.has('jaws')) {
    const W1 = 0.026, h = e === 'shout' ? 0.03 : e === 'angry' || e === 'hurt' ? 0.0105 : 0, y0 = 1.541; x.save(); x.shadowColor = iris(1); x.shadowBlur = S * 0.03;
    if (!h) brush([[-W1 * 0.8, y0 + (e === 'smile' ? 0.008 : 0.003)], [0, y0 - 0.005], [W1 * 0.8, y0 + (e === 'smile' ? 0.008 : 0.003)]], 0.0006, 0.0024, 0.0006, iris(0.72));
    else { const up = (t) => y0 + 0.007 * Math.abs(t) ** 1.6, dn = (t) => up(t) - h * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.4)), n = 7, P = [], Z = (f, s) => { for (let i = 0; i < n; i++) { const a = -1 + 2 * i / n, b = a + 2 / n, m0 = (a + b) / 2; fill([[a * W1, f(a) + s * 0.002], [b * W1, f(b) + s * 0.002], [m0 * W1, f(m0) - s * h * (i % 2 ? 0.36 : 0.52)]], '#07050d'); } }; for (let i = 0; i <= 20; i++) P.push([(-1 + i / 10) * W1, up(-1 + i / 10)]); for (let i = 20; i >= 0; i--) P.push([(-1 + i / 10) * W1, dn(-1 + i / 10)]); fill(P, iris(0.95)); x.shadowBlur = 0; fill(P.map(([a, b]) => [a * 0.8, lerp(y0 - h * 0.45, b, 0.6)]), css(mix(o.iris, '#ffffff', 0.55))); Z(up, 1); Z(dn, -1); }
    x.restore();
  }
}

// Slick: slanted eyes with a pinprick in each, a brow pushed into folds, and a mouth from ear to ear: open and laughing, its teeth clenched in a fight
function slimeFace(o, e, T) {
  const { fill, brush, stroke, dot, edge, inside } = T, d = '#0f3320', g = '#3f8a4a', wide = e === 'shout' ? 1.35 : e === 'hurt' ? 0.72 : 1, y = 1.549, shut = e === 'blink' || e === 'smile', mad = e === 'angry' || e === 'shout' ? 1 : 0;
  for (const [a, b, r] of [[-0.05, 1.664, 0.0085], [-0.034, 1.6745, 0.0045], [0.062, 1.659, 0.006], [0.024, 1.671, 0.0095], [0.043, 1.6785, 0.0038], [-0.0665, 1.5735, 0.0042], [0.0735, 1.5775, 0.0048]]) { dot(a, b, r, css(C(g), 0.42)); dot(a + r * 0.1, b - r * 0.12, r * 0.78, '#cfe86a'); dot(a - r * 0.32, b + r * 0.34, r * 0.26, '#fbfff0'); }
  both((k) => { if (shut) brush([[k * 0.014, 1.6], [k * 0.036, 1.616], [k * 0.066, 1.612]], 0.002, 0.0062, 0.002, d);
    else if (e === 'hurt' && k > 0) { brush([[0.064, 1.614], [0.038, 1.606], [0.018, 1.6]], 0.002, 0.0056, 0.002, d); brush([[0.06, 1.592], [0.038, 1.596], [0.018, 1.6]], 0.0016, 0.004, 0.002, d); }
    else { const lid = smooth([[k * 0.0135, 1.5945 - mad * 0.001], [k * 0.034, 1.6145], [k * 0.0665, 1.6285 + mad * 0.002], [k * 0.06, 1.606], [k * 0.038, 1.5905]], true, 8); fill(lid, '#f2ffd8'); edge(lid, 0.0036, d); dot(k * 0.034, 1.6035, 0.0036, d, 1.1); }
    brush([[k * 0.0085, 1.6035 - mad * 0.002], [k * 0.032, 1.625], [k * 0.073, 1.643 + mad * 0.003]], 0.0085, 0.0095, 0.0026, d); brush([[k * 0.005, 1.6], [k * 0.0065, 1.622]], 0.0006, 0.0026, 0.0006, d); });
  const w = 0.0645, open = e !== 'angry' && e !== 'hurt', h = open ? (e === 'shout' ? 0.0325 : e === 'smile' ? 0.0305 : 0.0275) : 0.0205 * wide, up = open ? 0.004 : 0, top = smooth([[-w, y + 0.0165 + up], [-w * 0.6, y + 0.0045 + up], [0, y - 0.001 + up], [w * 0.6, y + 0.0045 + up], [w, y + 0.0165 + up]]), low = smooth([[-w * 0.97, y + 0.012 + up], [-w * 0.62, y - h * 0.78], [0, y - h * 1.28], [w * 0.62, y - h * 0.78], [w * 0.97, y + 0.012 + up]]), P = [...top, ...low.slice().reverse()];
  const on = (L, a) => { let i = 1; while (i < L.length - 1 && L[i][0] < a) i++; return lerp(L[i - 1][1], L[i][1], clamp((a - L[i - 1][0]) / (L[i][0] - L[i - 1][0] || 1), 0, 1)); };
  if (open) {
    fill(P, '#07150d'); inside(P, () => {
      dot(0, y - h * 1.22, 0.026, '#4fae5a', 0.36);
      const row = (L, n, hi, s) => { const W = w * 0.93, b = 2 * W / n; for (let i = 0; i < n; i++) { const a = -W + b * (i + 0.5), q = Math.abs(a / w), t = hi * (1 - 0.42 * q * q), g = b * 0.46, y0 = (p) => on(L, clamp(p, -w * 0.96, w * 0.96)) + s * 0.004; const Z = smooth([[a - g, y0(a - g)], [a - g * 0.96, y0(a - g) - s * (0.004 + t * 0.62)], [a - g * 0.42, y0(a) - s * (0.004 + t)], [a + g * 0.42, y0(a) - s * (0.004 + t)], [a + g * 0.96, y0(a + g) - s * (0.004 + t * 0.62)], [a + g, y0(a + g)]], true, 4); fill(Z, '#fbfff0'); edge(Z, 0.0011, d); } };
      row(top, 9, 0.0128, 1); row(low, 7, 0.0082, -1);
    });
  } else { fill(P, '#e9efa0'); inside(P, () => { for (let i = -5; i <= 5; i++) { const a = i * 0.0122; stroke([[a, y + 0.03], [a * 0.94, y - 0.05]], () => 0.002, d); } stroke(top.map((p) => [p[0], lerp(p[1], on(low, p[0]), 0.52)]), () => 0.0024, d); }); }
  edge(P, 0.0048, d);
  both((k) => brush([[k * 0.06, y + 0.0235], [k * 0.071, y + 0.0165], [k * 0.069, y + 0.006]], 0.001, 0.0042, 0.001, d)); dot(-0.004, 1.5795, 0.0018, d, 0.6); dot(0.004, 1.5795, 0.0018, d, 0.6);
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
export { paint as paintFace, read as readFace, S as CELL };
