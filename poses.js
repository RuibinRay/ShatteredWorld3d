// poses.js: every pose of the fighters, as data (Ray, 2026-12-24: "improve overall animation, including melee").
// Written afresh. In the poses before, the chest turned the wrong way in most blows: a right-hand punch landed with the right
// shoulder BACK, and the fist went out sixty degrees to the side of its target. From the side-on fight camera it looked right,
// which is why it stood for thirty rounds: judge a blow from above too (tools/poses.html).
//
// Channels, in degrees (hy in metres):
//   hy: the hips up or down. pitch, yaw, lean: the whole body, turned about its feet
//   lie: 1: the lowest part of the body rests on the floor, wherever the feet are
//   side: the spine bent sideways, to the hero's RIGHT (+), the hips staying where they are. mid: pitch turns about the hips, not the feet
//   twist: the chest turned to the hero's LEFT, so + brings the RIGHT shoulder forward. A right-handed blow winds up at -50 and
//     lands at +45. hip: the pelvis turned on top of the share it takes of the twist (a kick). bend: forward. head: turned left.
//     nod: the head tipped down (+) or thrown back (-)
//   aL, aR: [forward, out, elbow], from the way the hero FACES, not from the chest: [90, 0, 0] is straight ahead whatever the
//     chest does (model.js AHEAD). The opponent's middle is about 11 degrees inward of the shoulder's line: [90, -11, 0]
//   tL, tR: the upper arm turned in about its own length (75: the forearm of a hook lies level, across)
//   rL, rR: the forearm rolled in: 90 palm down, -80 palm up. fL, fR: the wrist bent back (-70: the palm strikes, fingers up)
//   wL, wR: a held weapon laid along the forearm: 0 it stands across the hand, 80 it carries the arm's line on. The blade's angle
//     above level is forward + 0.86 x elbow - w
//   lL, lR: [forward, knee, out]. up: 'R' or 'L', that foot is off the floor though it is low (a kick at the shin; a foot high in
//     the air is seen to be). one: true, a weapon held in two hands is in one for now
// A blow is w (wound up), s (the moment it lands) and, where it carries on further than the game's rule, f (gone through)
const D = Math.PI / 180;
// a step with the weight over the front foot, d deep (0 a step, 1 as far as the leg goes): the hips' height comes from the front leg
const lunge = (side, d, out = 7) => {
  const a = 28 + 36 * d, k = a + 5, hy = 0.09 - 0.9 + 0.4 * Math.cos(a * D) + 0.41 * Math.cos(5 * D), F = [a, k, out], B = [-24 - 16 * d, 26 - 12 * d, out + 5];
  return side === 'R' ? { hy, lR: F, lL: B } : { hy, lL: F, lR: B };
};
const R = (d, o) => ({ ...lunge('R', d), ...o }), L = (d, o) => ({ ...lunge('L', d), ...o });
// the feet of someone ready: the left ahead, knees bent
const G = (o) => ({ hy: -0.1, lL: [26, 36, 10], lR: [-22, 32, 12], ...o });
const PALM = { rR: 90, fR: -70 }, PALML = { rL: 90, fL: -70 }, PALMS = { ...PALM, ...PALML };

export const POSES = {
  // ── standing, moving, waiting ──
  idle: G({ twist: -30, bend: 9, aL: [60, 2, 88], aR: [46, -6, 124], tR: 12 }),
  run1: { hy: -0.08, bend: 28, aL: [-65, 14, 15], aR: [-70, 14, 15], lL: [55, 30, 0], lR: [-35, 75, 0] },
  run2: { hy: -0.08, bend: 28, aL: [-70, 14, 15], aR: [-65, 14, 15], lL: [-35, 75, 0], lR: [55, 30, 0] },
  // off the floor: thrown up off the back leg with a knee and an arm leading, drawn in at the top, then reaching for the floor
  spring: { hy: 0.02, bend: -6, nod: -8, twist: -28, aL: [140, 12, 28], aR: [-36, 30, 26], wR: 64, lL: [78, 100, 6], lR: [-28, 12, 8] },
  jump: { bend: 16, twist: -12, aL: [62, 46, 58], aR: [-6, 52, 54], wR: 60, lL: [84, 112, 8], lR: [42, 100, 8] },
  fall: { bend: 6, nod: 8, twist: 8, aL: [88, 62, 26], aR: [66, 74, 28], wR: 70, lL: [34, 26, 10], lR: [-18, 62, 12] },
  land: { hy: -0.26, bend: 24, nod: -6, aL: [30, 40, 50], aR: [-16, 40, 50], lL: [48, 76, 14], lR: [-4, 70, 14] },
  guard: G({ hy: -0.16, bend: 14, twist: -10, aL: [84, -18, 120], aR: [78, -22, 126], tL: 22, tR: 24, lL: [30, 42, 12], lR: [-22, 36, 14] }),
  // the same behind a weapon: the blade or the shaft stands across in front, both hands to it
  guardW: G({ hy: -0.16, bend: 10, twist: 6, aR: [62, -14, 74], wR: 18, rR: 30, aL: [70, -30, 92], tL: 30, lL: [30, 42, 12], lR: [-22, 36, 14] }),
  guardS: G({ hy: -0.2, bend: 14, twist: -30, aL: [36, 12, 106], tL: 76, aR: [24, 16, 96], lL: [32, 46, 12], lR: [-24, 40, 14] }),      // behind a shield
  dash: { hy: -0.2, pitch: 8, bend: 42, nod: -10, twist: -12, aL: [-48, 24, 22], aR: [-66, 20, 18], wR: 86, lL: [82, 74, 0], lR: [-56, 22, 0] },
  skid: { hy: -0.27, pitch: -13, bend: -8, nod: 8, twist: -34, aL: [72, 34, 36], aR: [-30, 54, 40], wR: 54, lL: [62, 14, 12], lR: [2, 88, 18] },      // a stop out of a run: the body still thrown back over the heels
  charge: { hy: -0.18, bend: 12, aL: [20, 36, 80], aR: [20, 36, 80], lL: [6, 42, 26], lR: [-2, 42, 26] },
  win: { nod: -12, twist: -8, aR: [172, 8, 14], aL: [16, 30, 76], lL: [6, 8, 9], lR: [-6, 8, 10] },
  win2: { hy: 0, twist: -14, bend: -4, aL: [34, -8, 112], tL: 62, aR: [30, -6, 104], tR: 66, lL: [8, 6, 12], lR: [-8, 6, 12] },          // arms crossed
  win3: { hy: -0.06, bend: -10, nod: -6, aL: [4, 84, 112], tL: -90, aR: [4, 84, 112], tR: -90, lL: [6, 14, 22], lR: [-6, 14, 22] },                    // both arms flexed

  // ── struck: thrown back, folded, turned by a hook from either side, driven down, lifted ──
  hurt: { bend: -30, nod: -20, twist: -24, hy: -0.13, aL: [34, 54, 52], aR: [-12, 62, 46], lL: [22, 34, 10], lR: [-26, 40, 12] },
  hurt2: { hy: -0.2, bend: 46, nod: 6, twist: 12, aL: [46, -12, 106], aR: [50, -16, 110], lL: [30, 52, 8], lR: [-14, 48, 10] },        // folded at the gut, arms over it
  hurtL: { hy: -0.15, bend: -4, lean: 24, twist: -50, head: -28, nod: 10, aL: [40, 62, 40], aR: [-20, 44, 70], lL: [14, 26, 18], lR: [-20, 34, 4] },
  hurtR: { hy: -0.15, bend: -4, lean: -24, twist: 50, head: 28, nod: 10, aL: [-20, 44, 70], aR: [40, 62, 40], lL: [-20, 34, 4], lR: [14, 26, 18] },
  hurtDown: { hy: -0.36, bend: 54, nod: 26, aL: [66, 40, 60], aR: [62, 44, 56], lL: [40, 82, 16], lR: [-6, 78, 16] },
  dazed: { hy: -0.12, bend: 24, nod: 26, aL: [14, 12, 22], aR: [10, 14, 18], wR: 40, lL: [22, 38, 12], lR: [-14, 40, 14] },               // out on their feet: the head and the arms hanging
  hurtUp: { hy: -0.09, bend: -34, nod: -34, aL: [-10, 74, 24], aR: [-24, 72, 26], lL: [26, 40, 12], lR: [-26, 26, 14] },
  // knocked off the floor, limp: arched and trailing on the way up, on the back with the limbs after it on the way down
  airUp: { mid: 1, pitch: -26, bend: -30, nod: -26, aL: [24, 52, 16], aR: [2, 60, 14], lL: [30, 28, 10], lR: [4, 46, 14] },
  airDn: { mid: 1, pitch: -74, bend: -4, nod: 12, aL: [66, 56, 14], aR: [52, 64, 18], lL: [54, 36, 12], lR: [28, 54, 14] },
  air: { bend: -26, nod: -8, aL: [16, 74, 34], aR: [-6, 80, 30], lL: [44, 52, 16], lR: [12, 62, 16] },
  // lying down. lie: whatever part of the body is lowest rests on the floor (model.js _lie), however it is turned; the pose only
  // says how it lies: on the back with a knee up, on the side, on the face
  down: { lie: 1, pitch: -90, twist: 10, bend: 4, head: 30, aL: [28, 78, 26], aR: [-8, 52, 40], lL: [40, 78, 10], lR: [2, 8, 16] },
  downS: { lie: 1, pitch: -92, twist: 38, hip: 30, bend: 24, head: 26, nod: 10, aL: [22, 66, 44], aR: [44, -26, 104], lL: [34, 72, 4], lR: [52, 90, 2] },      // crumpled, an arm over the ribs (both arms stood up like posts)
  downF: { lie: 1, pitch: 90, twist: -8, bend: -3, head: 64, nod: -6, aL: [166, 36, 44], aR: [4, 48, 30], lL: [8, 30, 18], lR: [0, 3, 12] },      // on the face, an arm by the head: with it straight down the body lay a hand above the floor
  // up again: on the hands with the knees drawn in, from the back and from the face; then over the feet
  rise: { lie: 1, pitch: -46, bend: 34, twist: 16, aL: [-52, 24, 10], aR: [-44, 26, 14], lL: [92, 126, 12], lR: [64, 112, 14] },
  riseF: { lie: 1, pitch: 58, bend: 6, nod: -26, aL: [96, 14, 16], aR: [92, 14, 20], lL: [84, 116, 10], lR: [10, 60, 10] },
  getup: { hy: -0.42, bend: 46, twist: 20, aL: [46, 16, 60], aR: [40, 20, 30], lL: [84, 124, 10], lR: [-10, 100, 10] },
  kip: { pitch: -40, hy: 0.06, bend: -18, nod: 14, aL: [150, 24, 30], aR: [150, 24, 30], lL: [18, 74, 12], lR: [6, 70, 12] },          // up in one spring: arched, off the hands, the hips thrown over the feet
  // thrown by a finisher. tuck = turning over backwards, airB = folded and shot back, twirl = spun upright with the arms flung
  // wide, crush = pinned folded under an overhead blow, airBack = flat on the back off the floor (a bounce)
  tuck: { bend: 40, nod: 20, aL: [40, 30, 100], aR: [50, 30, 100], lL: [80, 120, 8], lR: [70, 110, 8] },
  airB: { mid: 1, pitch: -44, bend: 40, nod: 26, aL: [76, 14, 18], aR: [66, 20, 26], lL: [50, 26, 9], lR: [32, 40, 12] },
  airL: { mid: 1, pitch: -96, bend: -26, nod: -22, twist: 10, aL: [146, 42, 18], aR: [110, 68, 28], lL: [22, 36, 13], lR: [-8, 58, 16] },      // laid out on the air, the arms trailing over the head
  twirl: { hy: 0.1, mid: 1, pitch: -46, lean: 30, bend: 14, nod: 20, aL: [30, 88, 16], aR: [0, 92, 20], lL: [20, 26, 12], lR: [-2, 52, 14] },
  crush: { hy: -0.5, bend: 58, nod: 24, aL: [60, 40, 90], aR: [70, 40, 96], lL: [40, 110, 14], lR: [-10, 100, 14] },
  airBack: { lie: 1, pitch: -88, bend: -20, nod: -22, aL: [-16, 62, 14], aR: [-6, 78, 22], lL: [16, 34, 14], lR: [-6, 44, 16] },      // the bounce: the hips lead, the head and the limbs hang
  airFront: { lie: 1, pitch: 86, bend: -16, nod: -20, aL: [120, 40, 30], aR: [100, 50, 24], lL: [-16, 40, 12], lR: [-8, 62, 14] },

  // ── bare hands ──
  // a straight right: drawn to the ribs, then the hip, the shoulder and the fist go through one line, off the right foot
  a1w: G({ twist: -48, bend: 6, aR: [-8, 12, 126], aL: [70, -2, 70] }),
  a1s: R(0.5, { twist: 46, bend: 12, aR: [90, -12, 2], rR: 70, aL: [38, 6, 122] }),
  // front kick, right: the knee comes up first, then the shin snaps out
  a3w: { hy: -0.02, twist: -16, bend: 4, aL: [62, 8, 98], aR: [34, 14, 108], lR: [86, 116, 4], lL: [2, 16, 9] },
  a3s: { hy: -0.01, twist: -20, hip: 34, bend: -18, aL: [56, 14, 96], aR: [-26, 32, 66], lR: [97, 3, 0], lL: [-8, 14, 10] },
  // both fists together overhead and down. With a weapon: the cleave
  a4w: { hy: 0.02, bend: -18, nod: -8, twist: -10, aR: [152, -6, 84], aL: [150, -10, 88], wR: 4, lL: [20, 26, 10], lR: [-20, 28, 12] },
  a4s: R(0.75, { twist: 12, bend: 38, aR: [62, -10, 24], aL: [60, -14, 28], wR: 86 }),
  a4f: R(0.8, { twist: 20, bend: 44, aR: [44, -14, 14], aL: [42, -16, 20], wR: 88 }),
  // the same two-handed blow with a blade: bent over it, the edge level across whoever it folded (cl), and from one knee (gc)
  clw: { hy: 0.02, bend: -18, nod: -8, twist: -10, aR: [152, -6, 84], aL: [150, -10, 88], wR: 4, lL: [20, 26, 10], lR: [-20, 28, 12] },
  cls: R(0.85, { twist: 18, bend: 40, aR: [60, -12, 22], aL: [58, -16, 28], wR: 68 }),
  clf: R(0.9, { twist: 24, bend: 50, aR: [38, -16, 12], aL: [36, -18, 18], wR: 84 }),
  gcw: { hy: 0.06, bend: -12, twist: -32, aR: [166, 10, 56], wR: 10, aL: [66, 2, 84], lL: [76, 108, 6], lR: [0, 12, 10] },
  gcs: { hy: -0.46, bend: 32, twist: 34, nod: -16, aR: [78, -6, 14], wR: 88, aL: [-40, 48, 60], lL: [88, 126, 10], lR: [-18, 104, 12] },
  gcf: { hy: -0.46, bend: 48, twist: 38, nod: -20, aR: [50, -8, 8], wR: 78, aL: [-44, 46, 60], lL: [90, 128, 10], lR: [-20, 104, 12] },
  // a hook: the elbow lifted level, the body turns it through
  hkw: G({ twist: -56, bend: 4, aR: [48, 64, 96], tR: 34, aL: [66, 0, 98] }),
  hks: R(0.6, { twist: 60, pitch: 8, lean: -9, bend: 6, aR: [92, 20, 88], tR: 78, aL: [44, 10, 122] }),
  hkf: R(0.55, { twist: 82, pitch: 6, bend: 8, aR: [88, -30, 100], tR: 74, aL: [44, 6, 118] }),
  // low, dug in under the ribs
  bdw: G({ hy: -0.22, twist: -50, bend: 22, aR: [-16, 12, 108], aL: [68, 2, 106], lL: [36, 56, 10], lR: [-16, 52, 12] }),
  bds: R(0.85, { twist: 44, pitch: 5, bend: 20, aR: [52, -8, 46], aL: [54, 4, 118] }),
  // from the knees up under the chin
  upw: { hy: -0.3, bend: 28, twist: -44, aR: [-12, 10, 92], aL: [66, 2, 100], wR: 40, lL: [46, 80, 10], lR: [-6, 70, 12] },
  ups: { hy: -0.05, pitch: 8, bend: -2, twist: 46, nod: -8, aR: [66, -11, 78], rR: -60, aL: [24, 16, 116], wR: 60, lL: [-20, 22, 10], lR: [24, 32, 8] },
  upf: { hy: 0.12, bend: -18, twist: 58, nod: -18, aR: [160, -10, 36], rR: -60, aL: [-10, 24, 100], wR: 70, lL: [-16, 14, 9], lR: [26, 40, 8] },
  // the back of the fist, whipped out from the far shoulder
  bfw: G({ twist: 50, bend: 6, aR: [80, -50, 112], tR: 40, aL: [30, 14, 104] }),
  bfs: R(0.55, { twist: 12, pitch: 9, bend: -4, aR: [94, -7, 6], rR: 30, aL: [20, 16, 108] }),
  bff: R(0.4, { twist: -44, bend: -6, aR: [92, 58, 8], rR: 40, aL: [30, 16, 104] }),
  // the elbow, driven across at head height
  elw: G({ twist: -48, bend: 4, aR: [34, 46, 138], tR: 30, aL: [70, -2, 86] }),
  els: R(0.75, { twist: 62, pitch: 13, bend: 10, aR: [88, 4, 146], tR: 80, aL: [36, 8, 122] }),
  elf: R(0.75, { twist: 86, pitch: 11, bend: 16, aR: [84, -28, 146], tR: 80, aL: [20, 14, 120] }),
  // swung from far behind with the whole weight after it
  hmw: G({ twist: -78, bend: -6, lean: 6, aR: [-16, 74, 46], aL: [76, 0, 62] }),
  hms: R(0.7, { twist: 48, bend: 20, aR: [94, 4, 36], tR: 56, aL: [-6, 30, 96] }),
  hmf: R(0.75, { twist: 86, bend: 30, lean: -6, aR: [70, -46, 50], tR: 56, aL: [-30, 34, 80] }),
  hbw: { bend: -26, nod: -14, hy: 0, aL: [-20, 32, 66], aR: [-20, 32, 66], lL: [14, 20, 9], lR: [-14, 20, 10] },                          // the head thrown back
  hbs: L(0.7, { pitch: 14, bend: 46, nod: 16, aL: [-54, 26, 34], aR: [-54, 26, 34] }),
  // open hands. Both palms: drawn to the hip, then out from the floor through the back leg
  pmw: G({ hy: -0.16, twist: -42, bend: 2, aR: [6, 8, 122], aL: [30, -30, 116], ...PALMS }),
  pms: L(0.7, { twist: 2, pitch: 9, bend: 12, aR: [86, -10, 6], aL: [86, -10, 6], ...PALMS }),
  phw: G({ hy: -0.2, twist: -46, bend: 12, aR: [0, 8, 112], aL: [66, 0, 88], ...PALM, lL: [34, 52, 10], lR: [-18, 46, 12] }),               // the heel of the palm, rising under the chin
  phs: R(0.45, { hy: -0.05, pitch: 9, twist: 44, bend: -4, nod: -6, aR: [98, -11, 12], ...PALM, aL: [20, 14, 112] }),
  phf: R(0.35, { hy: 0.02, pitch: 5, twist: 54, bend: -14, nod: -12, aR: [132, -10, 16], ...PALM, aL: [6, 18, 108] }),
  chw: G({ twist: -46, bend: -6, aR: [146, 22, 98], aL: [70, -4, 82] }),                                                                // the edge of the hand
  chs: R(0.6, { twist: 38, lean: -5, bend: 16, aR: [74, -8, 54], aL: [2, 24, 108] }),
  chf: R(0.6, { twist: 56, bend: 26, aR: [38, -36, 20], aL: [-4, 20, 104] }),
  fnw: G({ hy: -0.14, twist: -50, bend: 6, aR: [8, 6, 130], aL: [76, -8, 22] }),                                                        // the fingers, at a low point
  fns: R(0.65, { twist: 52, bend: 12, aR: [80, -9, 0], rR: 60, aL: [-26, 16, 104] }),
  rpm: R(0.7, { hy: -0.22, pitch: 7, bend: 12, twist: 4, nod: -10, aL: [48, -11, 50], aR: [52, -11, 48], ...PALMS }),                                       // two palms lifting them under the ribs, from low
  rpf: { hy: 0.08, bend: -16, twist: 6, nod: -14, aL: [146, -12, 24], aR: [150, -12, 20], rL: -80, rR: -80, lL: [-8, 12, 8], lR: [30, 52, 8] },
  // the left shoulder first, the arm folded in behind it
  brace: G({ hy: -0.12, twist: 28, bend: 10, aL: [50, 0, 116], aR: [20, 16, 80] }),
  shc: L(0.9, { twist: -74, pitch: 16, bend: 30, aL: [40, -34, 128], tL: 30, aR: [-36, 22, 66] }),
  // a shield driven forward off the left arm
  bsw: G({ hy: -0.12, twist: 34, bend: 10, aL: [8, 18, 104], tL: 78, aR: [14, 20, 88] }),
  bss: L(0.7, { twist: -46, pitch: 11, bend: 12, aL: [48, 8, 84], tL: 70, aR: [-24, 26, 84] }),
  bsf: L(0.7, { twist: -60, pitch: 9, bend: 18, aL: [60, 4, 66], tL: 64, aR: [-34, 28, 80] }),

  // ── legs ──
  k2w: { hy: -0.02, twist: 16, bend: 4, aR: [62, 8, 98], aL: [34, 14, 108], lL: [86, 116, 4], lR: [2, 16, 9] },
  k2s: { hy: -0.01, twist: 20, hip: -34, bend: -18, aR: [56, 14, 96], aL: [-26, 32, 66], lL: [97, 3, 0], lR: [-8, 14, 10] },
  lkw: { hy: -0.06, twist: -34, bend: 0, up: 'R', aL: [62, 6, 100], aR: [40, 16, 112], lR: [-24, 60, 18], lL: [8, 24, 10] },                      // a low kick at the shin
  lks: { hy: -0.09, twist: -22, hip: 44, lean: -10, bend: -8, up: 'R', aL: [60, 6, 104], aR: [-26, 40, 60], lR: [56, 6, -4], lL: [-8, 34, 12] },
  skw: { hy: 0, yaw: 36, twist: 10, bend: 2, aL: [58, 10, 104], aR: [54, 10, 104], lR: [84, 122, 16], lL: [-2, 16, 6] },                 // a side kick: the knee up, then the heel, the body side-on and leaning off it
  sks: { hy: -0.02, yaw: 78, lean: -8, side: -36, bend: 2, twist: -14, head: -60, aL: [56, 12, 104], aR: [6, 40, 40], lR: [6, 3, 88], lL: [-2, 14, -2] },
  knw: { hy: -0.03, bend: 4, twist: -8, aL: [98, -10, 34], aR: [98, -10, 34], lL: [12, 20, 9], lR: [-30, 46, 9] },                       // both hands take the head and pull it down onto the knee
  kns: { hy: 0.03, pitch: 14, bend: 2, twist: 0, hip: 26, aL: [52, 0, 92], aR: [52, 0, 92], lR: [92, 122, -4], lL: [-14, 10, 9] },
  rkw: { yaw: -46, twist: -20, hy: -0.08, aL: [56, 14, 98], aR: [40, 24, 100], lL: [14, 28, 10], lR: [-30, 76, 8] },                      // all the way round and through them
  rks: { yaw: 374, twist: -26, hip: 20, bend: -10, lean: -14, aL: [30, 46, 70], aR: [-24, 56, 44], lR: [96, 4, 14], lL: [-6, 18, 9] },
  akw: { hy: 0.03, bend: -14, twist: -10, aL: [56, 30, 70], aR: [10, 44, 50], lR: [152, 6, 2], lL: [-4, 10, 9] },                        // an axe kick: the leg up past the head, then the heel down
  aks: { hy: -0.04, bend: 4, twist: 4, hip: 20, aL: [40, 36, 70], aR: [-10, 44, 50], lR: [100, 4, 0], lL: [-8, 22, 9] },
  akf: { hy: -0.16, bend: 26, twist: 10, aL: [10, 40, 60], aR: [-30, 40, 40], lR: [36, 34, 4], lL: [-26, 44, 9] },
  stw: { hy: 0.02, bend: -8, aL: [40, 40, 74], aR: [40, 40, 74], lR: [86, 112, 6], lL: [0, 10, 9] },                                     // the knee up
  sts: { hy: -0.26, bend: 20, aL: [22, 72, 24], aR: [22, 72, 24], lR: [62, 58, 12], lL: [-24, 56, 16] },                                 // the stamp, arms flung wide
  sww: { hy: -0.32, bend: 26, twist: -30, aL: [56, 20, 80], aR: [10, 40, 70], lL: [70, 122, 8], lR: [0, 100, 14] },                       // a low sweep
  sws: { hy: -0.44, up: 'R', bend: 22, twist: -20, hip: 40, aL: [20, 50, 50], aR: [-36, 46, 30], lL: [84, 134, 6], lR: [84, 4, 4] },
  heel: { hy: 0.08, bend: -10, twist: 10, aL: [44, 60, 30], aR: [20, 66, 24], lR: [156, 2, 4], lL: [-10, 14, 9] },                        // a heel raised over the head, to come down (Ivo's Meteor Heel)
  dvw: { bend: -10, aL: [-10, 50, 40], aR: [-30, 50, 30], lL: [50, 110, 6], lR: [50, 110, 6] },                                          // a diving kick
  belly: { pitch: 58, bend: -30, nod: -34, aL: [24, 92, 16], aR: [24, 92, 16], lL: [-18, 34, 26], lR: [-18, 34, 26] },      // a wrestler in the air: arms and legs wide, belly first
  dvs: { bend: -22, pitch: 24, aL: [-20, 44, 40], aR: [-50, 40, 10], lL: [40, 120, 6], lR: [64, 2, 0] },
  fkick: { hy: 0.34, pitch: -16, mid: 1, bend: -2, twist: -20, hip: 20, aL: [60, 24, 80], aR: [-34, 46, 50], lR: [92, 4, 0], lL: [40, 124, 0] },    // a flying kick
  rhw: { yaw: -58, twist: -24, hy: -0.08, aL: [58, 14, 96], aR: [40, 26, 98], lL: [12, 26, 10], lR: [-30, 78, 8] },                       // a roundhouse to throw a wave: turned away
  rhs: { yaw: 194, twist: -30, bend: -14, lean: -14, aL: [20, 56, 50], aR: [-24, 60, 40], lR: [96, 4, 18], lL: [-6, 18, 9] },             // spun through, the leg out
  rhe: { yaw: 360, hy: -0.1, twist: -26, bend: 8, aL: [60, 4, 92], aR: [44, 0, 120], lL: [26, 34, 10], lR: [-22, 30, 12] },

  // ── a blade in the right hand (the left goes to the hilt by itself where it can reach) ──
  s1w: G({ twist: -50, bend: -2, aR: [146, 30, 70], wR: 6, aL: [74, -10, 70] }),                                                         // down from the right shoulder to the left hip
  s1s: R(0.6, { twist: 42, bend: 18, aR: [60, -8, 32], wR: 48, rR: -30, aL: [-14, 34, 80] }),
  s1f: R(0.65, { twist: 62, bend: 26, aR: [34, -48, 12], wR: 82, rR: -34, aL: [-26, 30, 76] }),
  s2w: { hy: -0.18, twist: 54, bend: 16, aR: [28, -52, 40], wR: 62, rR: 60, aL: [14, 16, 98], lL: [-18, 34, 12], lR: [32, 44, 10] },        // back up from the left hip
  s2s: L(0.6, { twist: -8, bend: 20, aR: [46, -10, 14], wR: 34, rR: 60, aL: [-24, 38, 66] }),
  s2f: L(0.3, { hy: -0.02, twist: -48, bend: -10, aR: [142, 46, 18], wR: 66, rR: 50, aL: [-24, 38, 66] }),
  s3w: G({ hy: -0.12, twist: -64, bend: 8, aR: [60, 72, 54], wR: 26, rR: -60, aL: [68, -20, 84] }),                                      // flat across, right to left
  s3s: R(0.7, { twist: 44, bend: 8, lean: -5, aR: [84, -6, 8], wR: 78, rR: -80, aL: [-34, 60, 36] }),
  s3f: R(0.6, { twist: 70, bend: 14, aR: [78, -66, 24], wR: 92, rR: -80, aL: [-28, 42, 60] }),
  lcw: G({ hy: -0.32, twist: -58, bend: 22, aR: [24, 62, 34], wR: 40, rR: -60, aL: [56, -4, 92], lL: [48, 80, 12], lR: [-10, 76, 16] }),   // at the shins, from a crouch
  lcs: { hy: -0.42, twist: 28, bend: 34, aR: [56, -10, 6], wR: 80, rR: -80, aL: [-10, 40, 70], lR: [78, 104, 10], lL: [-30, 76, 14] },
  lcf: { hy: -0.42, twist: 70, bend: 34, aR: [48, -64, 18], wR: 92, rR: -80, aL: [-30, 44, 60], lR: [80, 106, 10], lL: [-32, 74, 14] },
  rcw: G({ hy: -0.2, twist: -48, bend: 14, aR: [-18, 38, 24], wR: 66, rR: -90, aL: [62, -4, 90], lL: [34, 50, 10], lR: [-18, 46, 12] }),    // rising, from the right hip to the left shoulder
  rcs: R(0.45, { twist: 46, bend: -4, nod: -4, aR: [66, -12, 14], wR: 32, rR: -10, aL: [-18, 40, 66] }),
  rcf: R(0.25, { hy: 0.02, twist: 56, bend: -12, nod: -8, aR: [144, -40, 24], wR: 62, rR: -100, aL: [-26, 36, 66] }),
  tsw: G({ hy: -0.12, twist: -54, bend: 4, aR: [-34, 14, 72], wR: 30, aL: [70, -8, 34] }),                                              // a stab from the hip
  tss: R(0.55, { twist: 46, bend: 4, aR: [96, -4, 2], wR: 86, aL: [-34, 34, 66] }),
  lgs: R(1.05, { twist: 52, bend: 30, aR: [76, -4, 0], wR: 88, aL: [-74, 34, 14] }),                                                      // the same with the whole body thrown after it, down at the belly
  pbw: G({ twist: -36, hy: -0.08, aR: [40, 16, 124], wR: -10, aL: [66, 0, 96] }),                                                       // the hilt punched forward, the blade back over the shoulder
  pbs: R(0.5, { twist: 44, bend: 10, aR: [84, -12, 26], wR: -40, aL: [24, 14, 112] }),
  lpw: { hy: 0.34, bend: -16, twist: -22, nod: 8, aR: [164, 8, 60], wR: 6, aL: [90, 10, 70], lL: [44, 84, 8], lR: [-6, 70, 8] },            // a leaping cut: off the floor with the weapon overhead, then down with the whole body
  lps: { hy: 0.24, pitch: 22, bend: 20, twist: 26, aR: [72, -12, 6], wR: 78, aL: [-20, 34, 64], lL: [-20, 56, 8], lR: [-36, 74, 8] },        // still in the air at the hit
  lpf: { hy: -0.36, pitch: 0, bend: 40, twist: 40, nod: -14, aR: [38, -16, 10], wR: 66, aL: [-34, 38, 56], lL: [74, 88, 14], lR: [-34, 58, 12] },      // down on both feet, the weapon driven to the floor: until 2026-12-24 the leap hung tilted in the air after the hit
  // the quick-draw: right hand on the hilt at the left hip, low; then out from left to right
  iaw: { hy: -0.22, twist: 46, bend: 18, sheath: true, aR: [38, -52, 64], rR: 84, wR: 6, aL: [-4, 12, 84], lR: [36, 50, 10], lL: [-30, 36, 12] },
  lvs: R(0.5, { twist: 0, bend: 4, aR: [70, -2, 18], wR: 58, rR: 74, aL: [-16, 20, 84] }),
  lvf: R(0.75, { twist: -48, bend: 8, aR: [76, 70, 10], wR: 82, rR: 74, aL: [-20, 20, 84] }),
  ias: R(1.0, { twist: -12, bend: 24, aR: [78, 8, 4], wR: 82, rR: 74, aL: [-30, 26, 76] }),
  iaf: R(0.9, { twist: -58, bend: 8, aR: [84, 80, 6], wR: 84, rR: 74, aL: [-24, 24, 76] }),
  rsl: { yaw: 360, hy: 0, twist: 4, bend: 0, aR: [88, -4, 10], wR: 72, rR: 50, aL: [0, 40, 66], lL: [30, 40, 8], lR: [-18, 26, 9] },
  rsf: { yaw: 360, hy: 0.1, twist: -30, bend: -8, nod: -10, aR: [146, 38, 10], wR: 70, rR: 50, aL: [0, 40, 66], lL: [34, 64, 8], lR: [-10, 30, 9] },   // a turning cut upward
  // two blades or two claws: crossed, then cut apart through them
  xw: G({ hy: -0.14, bend: 14, twist: 0, aL: [78, -46, 74], aR: [78, -46, 74], wL: 60, wR: 60 }),
  xs: R(0.65, { pitch: 7, bend: 10, aL: [84, 6, 12], aR: [84, 6, 12], wL: 78, wR: 78 }),
  xf: R(0.6, { bend: 4, aL: [70, 78, 10], aR: [70, 78, 10], wL: 84, wR: 84 }),

  // ── a great weapon or a pole in two hands ──
  hsw: G({ hy: -0.14, twist: -70, bend: 6, aR: [46, 18, 116], wR: 6, rR: -34, aL: [70, -44, 92], lL: [30, 42, 12], lR: [-24, 40, 14] }),    // flat, from far behind
  hss: R(0.95, { twist: 44, bend: 12, aR: [66, -14, 30], wR: 86, rR: -80, aL: [62, -32, 48] }),
  hsf: R(0.7, { twist: 78, bend: 14, aR: [68, -50, 44], wR: 88, rR: -80, aL: [50, -14, 70] }),
  spw: G({ hy: -0.14, twist: -52, bend: 4, aR: [-34, 12, 78], wR: 30, aL: [74, -18, 26] }),                                              // a pole thrust level at the chest: the back hand drives, the front hand guides
  sps: L(0.75, { twist: 14, bend: 12, aR: [62, -6, 26], wR: 82, aL: [84, -20, 12] }),
  plw: G({ hy: -0.3, twist: -52, bend: 16, aR: [-34, 12, 66], wR: 34, aL: [64, -18, 30], lL: [46, 78, 12], lR: [-8, 72, 16] }),            // the same at the legs, from a crouch
  pls2: { hy: -0.4, twist: 14, bend: 26, aR: [50, -6, 18], wR: 80, aL: [68, -20, 14], lL: [78, 100, 10], lR: [-34, 66, 14] },
  spn: { yaw: 360, twist: 24, hy: -0.24, bend: 2, lean: -13, aR: [80, -12, 14], wR: 82, rR: -70, wL: 70, aL: [-24, 66, 28], lL: [46, 62, 16], lR: [-38, 26, 16] },   // a full turn, low and leaning out of it, the weapon out
  sbs: { yaw: 360, twist: -44, hy: -0.14, bend: -2, lean: 9, aR: [92, 24, 4], rR: 30, aL: [30, 44, 92], lL: [-26, 28, 14], lR: [34, 44, 12] },      // the same with nothing in the hand: the back of the fist, the side of the body to them

  // ── thrown, shot ──
  thw: L(0.3, { twist: -62, bend: -8, aR: [30, 74, 104], tR: -40, wR: 50, aL: [88, -8, 14] }),                                            // the arm cocked behind the ear, the other hand at the target
  ths: L(0.6, { twist: 44, bend: 20, aR: [92, -11, 6], aL: [-14, 22, 92], wR: 80 }),
  thf: L(0.65, { twist: 72, bend: 34, aR: [46, -40, 14], aL: [-34, 26, 80], wR: 80 }),
  tdw: L(0.2, { hy: 0.02, twist: -42, bend: -14, aR: [158, 14, 84], aL: [84, -4, 24] }),                                                 // overhand, down at them
  tds: L(0.5, { twist: 40, bend: 18, aR: [84, -12, 6], aL: [-16, 22, 86] }),
  tdf: L(0.6, { twist: 58, bend: 34, aR: [30, -28, 8], aL: [-34, 26, 76] }),
  ats: { hy: 0.3, pitch: 10, bend: 14, twist: 40, aR: [80, -12, 4], aL: [-24, 30, 78], lL: [40, 76, 8], lR: [-24, 70, 8] },               // from the top of a jump
  gnw: { hy: -0.03, twist: 30, bend: 0, aR: [54, 0, 76], aL: [16, 14, 74], lR: [18, 20, 8], lL: [-14, 16, 12] },                         // a gun raised, side-on like a duellist
  gns: { hy: -0.04, twist: 40, bend: 0, aR: [90, -9, 2], aL: [10, 14, 80], lR: [20, 22, 8], lL: [-14, 16, 12] },
  gnf: { hy: -0.02, twist: 34, bend: -8, aR: [112, -6, 26], aL: [10, 14, 80], lR: [18, 18, 8], lL: [-16, 18, 12] },                       // the kick of it
  hfw: G({ twist: 0, hy: -0.12, bend: 8, aR: [10, 10, 92], aL: [56, -30, 100], tL: 40 }),                                                // the hammer fanned: the gun at the hip, the left hand slapping across it
  hfs: G({ twist: 2, hy: -0.18, bend: 14, aR: [16, 0, 84], aL: [44, -46, 84], tL: 50, lL: [32, 44, 12], lR: [-26, 40, 14] }),
  bowdraw: { hy: -0.05, twist: -76, bend: 0, aL: [90, -4, 2], aR: [12, 84, 160], lL: [20, 18, 10], lR: [-18, 22, 14] },                   // a bow drawn: side-on, the bow arm straight at them, the string hand at the cheek
  bowjump: { hy: 1.3, mid: true, pitch: 12, twist: -76, bend: 16, nod: 12, aL: [56, -4, 2], aR: [-6, 84, 152], lL: [74, 98, 10], lR: [28, 112, 14] },      // off the ground, side-on, shooting down
  hang: { hy: 0.02, pitch: 10, bend: 8, nod: -22, aL: [172, 10, 8], aR: [172, 10, 8], lL: [34, 58, 6], lR: [-16, 62, 6] },      // both hands up to something that carries you
  bowup: { hy: -0.02, twist: -70, bend: -10, nod: -26, aL: [150, -6, 4], aR: [30, 92, 156], lL: [16, 14, 10], lR: [-14, 18, 14] },
  bwl: { hy: -0.05, twist: -80, bend: -2, aL: [90, -4, 2], aR: [-4, 88, 96], tR: -30, lL: [20, 18, 10], lR: [-18, 22, 14] },               // the arrow let go: the string hand flicks back

  // ── skills are cast with the body, not with a circle on the floor: wound up (w), let go (s) ──
  cast: R(0.4, { twist: 32, bend: 8, aR: [90, -9, 6], ...PALM, aL: [24, 18, 96] }),
  cast2: L(0.4, { bend: 10, aL: [86, -8, 12], aR: [86, -8, 12], ...PALMS }),
  castUp: { hy: 0.02, bend: -10, nod: -18, twist: 6, aR: [168, 4, 10], ...PALM, aL: [36, 24, 76], lL: [8, 12, 10], lR: [-8, 14, 11] },
  coil: { hy: -0.36, bend: 36, twist: -24, aL: [30, 16, 100], aR: [-36, 18, 98], lL: [60, 104, 10], lR: [-16, 88, 12] },                   // before a rush
  slw: { hy: 0.02, bend: -12, nod: -14, twist: -30, aR: [168, 6, 26], wR: 10, aL: [62, 0, 60], lL: [14, 18, 10], lR: [-14, 20, 12] },       // an arm to the sky
  sls: R(0.85, { twist: 38, bend: 40, aR: [62, -6, 8], wR: 66, aL: [-24, 34, 70] }),                                                      // and chopped down
  slf: R(0.85, { twist: 46, bend: 44, aR: [28, -20, 6], wR: 70, aL: [-34, 34, 66] }),
  gdw: { hy: 0.06, bend: -12, twist: -32, aR: [166, 10, 56], wR: 10, aL: [66, 2, 84], lL: [76, 108, 6], lR: [0, 12, 10] },                   // fist and knee up
  gds: { hy: -0.46, bend: 44, twist: 30, nod: -20, aR: [52, -4, 8], wR: 76, aL: [-34, 38, 74], lL: [88, 126, 10], lR: [-18, 104, 12] },     // the fist to the floor
  bmw: G({ hy: -0.22, twist: -52, bend: 10, aR: [-8, 8, 108], aL: [40, -34, 108], tL: 20, ...PALMS, lL: [38, 54, 12], lR: [-22, 48, 14] }),    // gathered at the hip
  exw: { hy: -0.34, bend: 42, nod: 16, aL: [66, -24, 128], aR: [66, -24, 128], tL: 20, tR: 20, lL: [46, 90, 14], lR: [-8, 86, 16] },         // curled in
  exs: { hy: 0.04, bend: -22, nod: -14, aL: [24, 90, 12], aR: [24, 90, 12], rL: -60, rR: -60, lL: [12, 16, 22], lR: [-12, 18, 22] },          // and burst open
  cuw: { hy: 0.04, bend: -14, nod: -20, aL: [164, 18, 24], aR: [164, 18, 24], ...PALMS, lL: [8, 12, 14], lR: [-8, 14, 14] },                  // both hands to the sky
  smw: { hy: -0.12, twist: 46, bend: 6, aR: [70, -52, 92], tR: 30, aL: [20, 14, 70], lL: [-18, 28, 12], lR: [28, 36, 9] },                   // an arm across the chest
  sms: R(0.4, { twist: -30, bend: 0, aR: [82, 44, 6], rR: 40, aL: [-6, 24, 80] }),                                                        // swept out: go
  grw: R(0.4, { twist: 34, bend: 6, aR: [90, -10, 2], rR: 70, aL: [20, 18, 86] }),                                                        // reach
  grs: G({ hy: -0.14, twist: -34, bend: 0, aR: [54, 10, 122], rR: -60, aL: [60, -4, 70] }),                                               // clench and pull
  pls: L(0.35, { hy: -0.16, twist: -56, bend: -10, aR: [-6, 24, 108], aL: [76, -8, 20] }),                                                // yank
  flex: { hy: 0.02, bend: -16, nod: -10, aL: [2, 82, 112], tL: -90, aR: [2, 82, 112], tR: -90, lL: [8, 12, 22], lR: [-8, 14, 22] },
  ult3: R(0.35, { twist: 38, bend: 4, aR: [92, -12, 0], aL: [-16, 22, 92] }),                                                             // point at them

  // ── ways of rushing, rising and bursting ──
  pnc: { hy: 0.22, pitch: 46, bend: -16, nod: -20, aL: [134, 26, 24], aR: [128, 30, 28], lL: [-34, 64, 12], lR: [-46, 74, 12] },              // a pounce, hands first
  drg: { hy: -0.16, bend: 34, twist: -34, aR: [-62, 20, 14], wR: 90, aL: [54, 6, 84], one: true, lL: [62, 52, 0], lR: [-52, 42, 0] },         // the weapon trailing behind
  vlt: { hy: 1.5, pitch: 24, mid: true, bend: 26, nod: -16, twist: -10, aL: [118, 0, 26], aR: [104, -4, 34], wR: 30, lL: [104, 70, 10], lR: [86, 92, 12] },         // both hands on the pole, legs swung over it
  vfl: { hy: 1.55, pitch: 330, mid: true, bend: 40, nod: 14, aL: [70, 30, 60], aR: [80, 30, 50], wL: 40, wR: 40, lL: [96, 112, 8], lR: [88, 116, 8] },      // a somersault, drawn in
  vls: { hy: 0.95, pitch: 16, bend: 34, nod: -14, twist: 30, aL: [66, 6, 40], aR: [54, -8, 6], wR: 84, wL: 80, lL: [70, 104, 10], lR: [8, 84, 10] },        // and down on them from above
  vld: { hy: -0.4, bend: 38, nod: -18, twist: 26, aL: [-30, 40, 60], aR: [58, -6, 8], wR: 80, wL: 70, lL: [84, 118, 12], lR: [-20, 96, 12] },                 // landed on one knee behind the blow
  spc: { hy: -0.18, bend: 26, twist: -40, aR: [-14, 12, 44], wR: 20, aL: [70, -18, 28], lL: [62, 52, 0], lR: [-52, 42, 0] },                 // a spear levelled, running
  gld: { hy: 0.24, bend: 12, aL: [-30, 38, 20], aR: [-30, 38, 20], rL: 60, rR: 60, lL: [12, 22, 4], lR: [-16, 44, 4] },                       // a glide a hand above the floor
  sld: { hy: -0.52, pitch: -32, bend: 12, twist: -10, aL: [-24, 44, 40], aR: [70, 4, 30], lR: [74, 6, 0], lL: [44, 112, 10] },                 // a slide, foot first
  lowrun: { hy: -0.3, bend: 40, twist: 40, sheath: true, aR: [38, -50, 66], rR: 84, wR: 6, aL: [-34, 16, 48], lL: [64, 60, 0], lR: [-50, 50, 0] },           // low, hand on the hilt
  flipw: { hy: -0.3, bend: 32, aL: [-40, 30, 60], aR: [-40, 30, 60], lL: [52, 104, 9], lR: [40, 100, 9] },                                 // the crouch before a flip
  flip: { pitch: -360, hy: 0.1, bend: -12, aL: [-30, 64, 30], aR: [-30, 64, 30], lR: [112, 4, 0], lL: [44, 104, 0] },                       // a backflip kick
  up2: { hy: 0.1, bend: -20, nod: -16, aR: [164, -4, 18], wR: 80, aL: [160, -4, 22], wL: 80, lL: [-10, 12, 9], lR: [30, 54, 8] },             // both hands up through them
};
// the same pose from the other side: left and right change places and the body turns the other way
const SIDES = [['aL', 'aR'], ['lL', 'lR'], ['tL', 'tR'], ['rL', 'rR'], ['fL', 'fR'], ['wL', 'wR']];
export const mirror = (p) => { const o = { ...p }; for (const [a, b] of SIDES) { if (p[b] !== undefined) o[a] = p[b]; else delete o[a]; if (p[a] !== undefined) o[b] = p[a]; else delete o[b]; } for (const k of ['twist', 'lean', 'side', 'head', 'hip', 'yaw']) if (p[k] !== undefined) o[k] = -p[k]; return o; };
for (const [to, from] of [['a2', 'a1'], ['hkL', 'hk'], ['hl', 'hm'], ['thL', 'th'], ['s1L', 's1'], ['bdL', 'bd'], ['upL', 'up']]) for (const k of ['w', 's', 'f']) if (POSES[from + k]) POSES[to + k] = mirror(POSES[from + k]);
Object.assign(POSES, { g2s: mirror(POSES.gns), ptw: POSES.spw, pts: POSES.sps });

// ───────── how a hero stands when nothing is happening (data/style.json `stance`) ─────────
export const STANCES = {
  fighter: { ...POSES.idle, aL: [44, 8, 82], aR: [26, 3, 112] },      // the fists at the collarbone: before the chin they hid the face
  reach: { ...POSES.idle, twist: -22, bend: 11, aL: [42, 10, 86], aR: [30, 16, 34] },      // Bando: the great fist hangs low and forward
  sword: { hy: -0.11, twist: 12, bend: 5, aR: [46, -16, 46], wR: 56, aL: [44, -26, 70], tL: 10, lR: [28, 38, 9], lL: [-24, 32, 14] },                        // both hands on the hilt, the point at the throat, the right foot ahead
  fence: { hy: -0.15, twist: 54, bend: 0, aR: [62, -4, 36], wR: 82, aL: [6, 72, 92], tL: -70, lR: [32, 42, 6], lL: [-22, 36, 26] },                          // a fencer on guard: side-on, the point out, the back hand up
  sheathed: { hy: -0.16, twist: 36, bend: 12, sheath: true, aR: [36, -50, 66], rR: 84, wR: 6, aL: [-2, 12, 82], lR: [30, 42, 10], lL: [-26, 34, 14] },                     // hand on the hilt
  heavy: { hy: -0.06, twist: -16, bend: 2, aR: [34, 12, 128], wR: -14, aL: [-8, 40, 108], tL: 58, one: true, lL: [18, 24, 13], lR: [-16, 22, 15] },              // the great weapon laid over the right shoulder, a fist on the hip
  low: { hy: -0.3, bend: 32, twist: -14, aL: [56, 16, 72], aR: [30, 24, 84], wR: 60, wL: 60, lL: [50, 86, 16], lR: [-10, 78, 18] },
  casual: { hy: -0.02, twist: -12, lean: 2, aL: [34, -8, 112], tL: 62, aR: [30, -6, 104], tR: 66, lL: [14, 14, 10], lR: [-8, 6, 14] },                         // arms crossed, the weight on the back leg
  casualArmed: { hy: -0.03, twist: -22, bend: 1, lean: 2, aR: [2, 14, 16], wR: 46, aL: [-6, 40, 108], tL: 58, one: true, lL: [18, 18, 10], lR: [-12, 8, 14] },  // the weapon low at the side, the free hand on the hip
  guard: { hy: -0.13, twist: -30, bend: 8, aL: [22, 14, 100], tL: 78, aR: [22, 14, 92], lL: [28, 38, 10], lR: [-22, 32, 13] },                                // behind the shield
  dancer: { hy: 0, twist: 30, bend: -3, aR: [68, 2, 46], aL: [-22, 40, 74], lR: [26, 18, 5], lL: [-20, 26, 14] },                                            // the weapon hand leads, the other trails
  caster: { hy: -0.03, twist: 20, bend: 1, aR: [66, 8, 60], rR: 40, aL: [12, 22, 62], lR: [16, 18, 8], lL: [-14, 16, 13] },
  brawl: { hy: -0.16, twist: -14, bend: 16, aL: [48, 18, 92], aR: [34, 20, 104], lL: [24, 42, 18], lR: [-18, 36, 20] },                                       // wide and hunched, fists low
  palm: { hy: -0.17, twist: -38, bend: 3, aL: [72, -4, 32], rL: 60, fL: -50, aR: [24, 4, 98], rR: -50, lL: [34, 46, 12], lR: [-24, 38, 16] },                    // lead palm out, rear hand at the waist
  kick: { hy: -0.04, twist: -44, bend: -2, aL: [52, 4, 100], aR: [40, 0, 122], lL: [28, 44, 6], lR: [-16, 18, 13] },                                          // side-on, the lead foot light
  spear: { hy: -0.12, twist: -40, bend: 6, aR: [-12, 12, 46], wR: 20, aL: [66, -18, 34], lL: [30, 40, 10], lR: [-26, 34, 14] },                               // the point at the enemy
  staff: { hy: -0.01, twist: 8, aR: [40, 14, 62], wR: 2, aL: [6, 14, 30], lR: [10, 10, 9], lL: [-8, 8, 12] },                                                 // the staff upright beside them
  twin: { hy: -0.13, twist: -26, bend: 7, aL: [58, 4, 60], wL: 60, aR: [34, 6, 100], wR: 40, lL: [28, 40, 12], lR: [-22, 34, 14] },                            // one blade ahead of the other
  blades: { hy: -0.27, bend: 27, twist: -20, aL: [30, 30, 40], wL: 74, aR: [6, 30, 74], wR: 62, lL: [48, 82, 16], lR: [-10, 74, 18] },                         // low, a blade in either hand and both of them below the chin (Tarek, Sable: theirs stood across the face)
  orb: { hy: -0.02, twist: 16, bend: -1, aR: [30, 26, 66], wR: 6, aL: [18, 58, 84], rL: -80, lR: [16, 16, 9], lL: [-12, 14, 12] },                              // the staff upright on one side, the other palm raised under what floats over it (Vega)
  bow: { hy: -0.04, twist: -40, bend: 2, aL: [54, 0, 14], aR: [18, 14, 84], lL: [20, 20, 10], lR: [-18, 20, 14] },                                            // an archer at rest: the bow held low and forward
  gun: { hy: -0.03, twist: 40, bend: -2, aR: [62, 4, 60], aL: [6, 18, 40], lR: [18, 18, 8], lL: [-14, 14, 14] },                                              // side-on, the revolver up by the shoulder's line
  thrower: { hy: -0.06, twist: -34, aR: [30, 30, 118], aL: [58, 2, 58], lL: [20, 26, 9], lR: [-18, 24, 13] },                                                 // the throwing hand cocked by the ear
};
