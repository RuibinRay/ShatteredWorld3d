// figure.js: a fighter built in code, cel-shaded with an ink outline, and posed by joint angles. Faces +Z, about 1.8 m.
// Each hero's body comes from hero.look (data/looks.json, written from the 2D game's own files): skin, hair and its style,
// outfit, build, extras, and the cloth, trim and dark colours; the weapon comes from the fighting style.
// Rounded parts (capsules, spheres, tapered tubes), a head a little large, hands and feet a little large: the first figure
// was all boxes and read as a toy. Any rigged GLB can replace this later; the game only calls setPose / update / hand.
import * as THREE from 'three';

const D = Math.PI / 180;
const SKIN = 0xe0b088, DARK = 0x2c2e3c, STEEL = 0xcfd6e2, WOOD = 0x6a4a2c;
const RAMP = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
const INK = new THREE.MeshBasicMaterial({ color: 0x14121a, side: THREE.BackSide });
const mat = (c, o = {}) => { const { metalness, roughness, ...rest } = o; return new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: RAMP }, rest)); };       // three flat tones, like a cel
// a part: the mesh and, round it, the same shape a little bigger, drawn inside out in ink (the outline)
function part(geo, m, x = 0, y = 0, z = 0, line = 1.07) { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = true; if (line) { const o = new THREE.Mesh(geo, INK); o.scale.setScalar(line); b.add(o); } return b; }
function box(w, h, d, m, x = 0, y = 0, z = 0, line = 1.07) { return part(new THREE.BoxGeometry(w, h, d), m, x, y, z, line); }
const cap = (r, len, m, x = 0, y = 0, z = 0) => part(new THREE.CapsuleGeometry(r, len, 4, 10), m, x, y, z);
const ball = (r, m, x = 0, y = 0, z = 0, line = 1.07) => part(new THREE.SphereGeometry(r, 14, 10), m, x, y, z, line);
const tube = (rTop, rBot, h, m, x = 0, y = 0, z = 0, n = 12, open = false) => part(new THREE.CylinderGeometry(rTop, rBot, h, n, 1, open), m, x, y, z);
const coneP = (r, h, m, x = 0, y = 0, z = 0, n = 6) => part(new THREE.ConeGeometry(r, h, n), m, x, y, z);
function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// pose channels, in degrees. arms: [forward, out, elbow]; legs: [forward, knee, out]
export const POSES = {
  idle:   { hy: -0.1, twist: 32, bend: 8, head: -26, aL: [48, 4, 96], aR: [18, 6, 122], lL: [26, 36, 10], lR: [-22, 32, 12] },
  run1:   { hy: -0.08, bend: 28, aL: [-65, 14, 15], aR: [-70, 14, 15], lL: [55, 30, 0], lR: [-35, 75, 0] },
  run2:   { hy: -0.08, bend: 28, aL: [-70, 14, 15], aR: [-65, 14, 15], lL: [-35, 75, 0], lR: [55, 30, 0] },
  jump:   { bend: 8, aL: [20, 35, 40], aR: [20, 35, 40], lL: [60, 95, 6], lR: [25, 80, 6] },
  fall:   { bend: -6, aL: [60, 60, 30], aR: [60, 60, 30], lL: [20, 30, 12], lR: [-10, 40, 12] },
  guard:  { hy: -0.12, bend: 14, aL: [85, -28, 125], aR: [85, -28, 125], lL: [22, 32, 10], lR: [-24, 30, 10] },
  dash:   { hy: -0.16, bend: 48, aL: [-80, 18, 10], aR: [-80, 18, 10], lL: [60, 50, 0], lR: [-50, 40, 0] },
  hurt:   { bend: -36, head: 24, twist: -20, hy: -0.03, aL: [10, 62, 50], aR: [-24, 66, 40], lL: [14, 24, 8], lR: [-24, 30, 8] },
  air:    { bend: -30, head: 10, aL: [-30, 70, 30], aR: [-20, 75, 30], lL: [40, 50, 16], lR: [10, 60, 16] },
  // (round 30: the body turns about its feet, so lying down needs the feet a hand above the floor. At hy -0.72 a fighter who
  // was knocked down or knocked out lay under the floor and could not be seen, since the first round)
  down:   { pitch: -84, hy: 0.12, aL: [0, 70, 10], aR: [0, 70, 10], lL: [6, 8, 12], lR: [-4, 10, 12] },
  cast:   { hy: -0.05, twist: -24, bend: 6, aR: [92, 4, 6], aL: [40, 18, 95], lL: [-18, 20, 8], lR: [26, 30, 8] },
  cast2:  { hy: -0.08, bend: 10, aL: [86, -14, 14], aR: [86, -14, 14], lL: [22, 30, 14], lR: [-22, 28, 14] },
  castUp: { hy: 0.02, bend: -8, head: 14, aR: [172, 6, 6], aL: [30, 24, 70], lL: [6, 10, 10], lR: [-6, 10, 10] },
  charge: { hy: -0.16, bend: 12, aL: [14, 34, 70], aR: [14, 34, 70], lL: [0, 40, 26], lR: [0, 40, 26] },
  brace:  { hy: -0.1, twist: 40, bend: 8, aL: [70, -10, 120], aR: [10, 20, 60], lL: [26, 30, 8], lR: [-26, 26, 8] },
  win:    { head: 10, aR: [176, 10, 8], aL: [10, 20, 30], lL: [4, 6, 8], lR: [-4, 6, 8] },
  // a bow drawn: side-on, the bow arm straight at the target, the string hand pulled back to the cheek (Yara)
  bowdraw: { hy: -0.04, twist: 62, bend: 2, head: -52, aL: [90, -4, 4], aR: [86, 26, 152], lL: [22, 16, 12], lR: [-18, 20, 12] },
  bowup:   { hy: -0.02, twist: 74, bend: -10, head: 30, aL: [158, -4, 4], aR: [150, 22, 150], lL: [14, 12, 10], lR: [-12, 14, 10] },
  // attacks: wind-up (w) then strike (s); the game blends w -> s up to the hit frame and holds s after
  a1w: { twist: 56, bend: 8, aR: [-30, 30, 110], aL: [60, 14, 100], lL: [26, 30, 8], lR: [-22, 24, 8] },
  a1s: { twist: -58, bend: 14, hy: -0.1, aR: [92, 0, 4], aL: [20, 20, 110], lL: [-16, 22, 8], lR: [36, 34, 8] },
  a2w: { twist: -56, bend: 8, aL: [-30, 30, 110], aR: [60, 14, 100], lL: [-20, 24, 8], lR: [28, 30, 8] },
  a2s: { twist: 58, bend: 14, hy: -0.1, aL: [92, 0, 4], aR: [20, 20, 110], lL: [38, 34, 8], lR: [-18, 22, 8] },
  a3w: { twist: 30, bend: -6, aL: [40, 30, 90], aR: [20, 40, 90], lL: [10, 20, 8], lR: [-40, 100, 4] },
  a3s: { twist: -30, bend: -16, hy: 0.02, aL: [20, 50, 60], aR: [-20, 50, 50], lL: [-6, 14, 8], lR: [100, 4, 4] },
  a4w: { hy: 0.06, bend: -18, twist: 20, aR: [176, 10, 30], aL: [170, 10, 30], lL: [8, 14, 10], lR: [-10, 16, 10] },
  a4s: { hy: -0.2, bend: 40, twist: -10, aR: [50, -8, 10], aL: [50, -8, 10], lL: [40, 60, 10], lR: [-40, 50, 10] },
  s1w: { twist: 50, bend: 4, aR: [150, 30, 60], aL: [50, 10, 90], lL: [26, 30, 8], lR: [-22, 24, 8] },        // blade: down from the right shoulder
  s1s: { twist: -50, bend: 16, hy: -0.08, aR: [20, -40, 12], aL: [10, 30, 70], lL: [-16, 24, 8], lR: [38, 36, 8] },
  s2w: { twist: -50, bend: 10, aR: [10, -50, 30], aL: [30, 20, 80], lL: [-18, 24, 8], lR: [30, 30, 8] },       // back up from the left hip
  s2s: { twist: 46, bend: -4, hy: 0.02, aR: [140, 40, 10], aL: [10, 40, 60], lL: [34, 30, 8], lR: [-20, 22, 8] },
  s3w: { twist: 60, bend: 10, aR: [80, 70, 60], aL: [50, 10, 90], lL: [24, 28, 8], lR: [-22, 24, 8] },         // flat across
  s3s: { twist: -64, bend: 14, hy: -0.1, aR: [82, -50, 6], aL: [0, 40, 60], lL: [-20, 26, 8], lR: [40, 40, 8] },
  sww: { hy: -0.3, bend: 24, twist: 30, aL: [40, 30, 80], aR: [20, 40, 80], lL: [70, 120, 6], lR: [10, 100, 10] },                      // a low sweep
  sws: { hy: -0.42, bend: 16, twist: -50, aL: [10, 60, 40], aR: [-30, 50, 30], lL: [80, 130, 0], lR: [86, 4, 34] },
  dvw: { bend: -10, aL: [-30, 50, 30], aR: [-30, 50, 30], lL: [50, 110, 6], lR: [50, 110, 6] },                                 // a diving kick
  dvs: { bend: -26, pitch: 24, aL: [-50, 40, 10], aR: [-50, 40, 10], lL: [40, 120, 6], lR: [64, 2, 0] },
  // skills are cast with the body, not with a circle on the floor: a wind-up (w) and a release (s) for each kind.
  // Proportions from measuring Unreal's template moveset (docs/sw3d_moves.md): the chest sweeps about 120 degrees between
  // wind-up and release, the hips drop 6 to 13 cm on a blow and 30 to 40 on a heavy one, and the wind-up is a third of the move.
  thw: { hy: -0.08, twist: 62, bend: -8, aR: [-70, 44, 105], aL: [78, 6, 20], lL: [34, 30, 8], lR: [-32, 34, 8] },                   // throw: arm cocked, lead hand at the target
  ths: { hy: -0.14, twist: -58, bend: 24, aR: [84, -12, 4], aL: [-34, 30, 70], lL: [-22, 26, 8], lR: [44, 44, 8] },
  coil: { hy: -0.32, bend: 38, aL: [-44, 20, 95], aR: [-44, 20, 95], lL: [54, 95, 10], lR: [-20, 84, 10] },                          // before a rush
  pmw: { hy: -0.16, twist: 58, bend: 6, aR: [-34, 18, 124], aL: [10, -36, 118], lL: [32, 36, 8], lR: [-28, 32, 8] },                  // both hands drawn to the hip
  pms: { hy: -0.18, twist: -32, bend: 16, aR: [88, -8, 4], aL: [88, -8, 4], lL: [-24, 28, 8], lR: [46, 46, 8] },                      // and thrust
  slw: { hy: 0.04, bend: -14, twist: 24, aR: [176, 8, 8], aL: [24, 30, 44], lL: [10, 12, 10], lR: [-10, 12, 10] },                    // an arm to the sky
  sls: { hy: -0.2, bend: 34, twist: -36, aR: [38, -12, 6], aL: [-26, 40, 56], lL: [34, 54, 10], lR: [-32, 44, 10] },                  // and chopped down
  gdw: { hy: 0.06, bend: -12, twist: 30, aR: [172, 10, 44], aL: [44, 30, 84], lR: [74, 104, 6], lL: [0, 8, 8] },                      // fist and knee up
  gds: { hy: -0.44, bend: 48, twist: -24, aR: [52, -6, 8], aL: [-32, 42, 74], lL: [84, 124, 10], lR: [-22, 104, 10] },                // fist to the floor
  rhw: { yaw: -70, twist: 50, hy: -0.08, aL: [44, 30, 92], aR: [24, 40, 92], lL: [10, 22, 8], lR: [-34, 84, 4] },                     // roundhouse: turn away
  rhs: { yaw: 190, twist: -36, bend: -16, lean: -14, aL: [10, 62, 40], aR: [-24, 62, 40], lR: [96, 4, 22], lL: [-6, 16, 8] },         // spin through, leg out
  rhe: { yaw: 360, hy: -0.06, twist: 28, bend: 6, aL: [55, 12, 100], aR: [30, 14, 115], lL: [24, 28, 8], lR: [-20, 24, 8] },
  bmw: { hy: -0.2, twist: 60, bend: 10, aR: [-14, 10, 112], aL: [28, -34, 112], lL: [36, 42, 12], lR: [-32, 38, 12] },                // gather at the hip
  exw: { hy: -0.32, bend: 42, aL: [62, -22, 132], aR: [62, -22, 132], lL: [42, 84, 14], lR: [-10, 84, 14] },                          // curl in
  exs: { hy: 0.05, bend: -24, head: 0, aL: [8, 98, 8], aR: [8, 98, 8], lL: [10, 14, 24], lR: [-10, 14, 24] },                         // and burst open
  smw: { hy: -0.08, twist: 46, aR: [64, -54, 104], aL: [10, 22, 44], lL: [26, 28, 8], lR: [-22, 26, 8] },                             // arm across the chest
  sms: { hy: -0.05, twist: -34, aR: [74, 62, 4], aL: [-12, 30, 54], lL: [-12, 18, 10], lR: [24, 24, 10] },                            // swept out: go
  grw: { hy: -0.05, twist: -22, aR: [92, 10, 2], aL: [12, 24, 64], lL: [-14, 18, 8], lR: [22, 24, 8] },                               // reach
  grs: { hy: -0.12, twist: 34, bend: 8, aR: [54, 22, 124], aL: [12, 24, 64], lL: [24, 30, 8], lR: [-22, 28, 8] },                     // clench and pull
  pls: { hy: -0.12, twist: 64, bend: -10, aR: [-24, 30, 104], aL: [72, 0, 16], lL: [30, 30, 8], lR: [-30, 34, 8] },                   // yank
  flex: { hy: 0.03, bend: -16, head: 0, aL: [22, 82, 112], aR: [22, 82, 112], lL: [6, 10, 22], lR: [-6, 10, 22] },
  ult3: { hy: -0.06, twist: -34, bend: 4, aR: [92, 0, 0], aL: [-32, 30, 84], lL: [-18, 20, 10], lR: [30, 30, 10] },                   // point at them
  // round 4: melee by style. Each hero fights one of the STYLES below with their own weapon.
  k2w: { twist: -30, bend: -6, aL: [20, 40, 90], aR: [40, 30, 90], lR: [10, 20, 8], lL: [-40, 100, 4] },                       // left front kick
  k2s: { twist: 30, bend: -16, hy: 0.02, aR: [20, 50, 60], aL: [-20, 50, 50], lR: [-6, 14, 8], lL: [100, 4, 4] },
  rkw: { yaw: -50, twist: 40, hy: -0.06, aL: [44, 30, 92], aR: [24, 40, 92], lL: [10, 22, 8], lR: [-34, 84, 4] },              // spinning kick, all the way round
  rks: { yaw: 310, twist: -30, bend: -16, lean: -12, aL: [10, 62, 40], aR: [-24, 62, 40], lR: [96, 4, 22], lL: [-6, 16, 8] },
  akw: { bend: -22, hy: 0.04, aL: [30, 40, 60], aR: [30, 40, 60], lR: [150, 8, 0], lL: [-6, 10, 8] },                           // axe kick: the leg up, then down
  aks: { bend: 30, hy: -0.2, aL: [-30, 40, 40], aR: [-30, 40, 40], lR: [36, 6, 0], lL: [-30, 50, 8] },
  elw: { twist: 54, hy: -0.06, aR: [50, 70, 140], aL: [50, 14, 100], lL: [26, 30, 8], lR: [-24, 26, 8] },                        // elbow
  els: { twist: -72, hy: -0.16, bend: 12, aR: [84, 30, 150], aL: [10, 26, 100], lL: [-22, 26, 8], lR: [46, 46, 8] },
  hmw: { twist: 84, bend: -10, aR: [-44, 84, 56], aL: [64, 18, 94], lL: [30, 30, 8], lR: [-28, 30, 8] },                         // haymaker, right then left
  hms: { twist: -84, bend: 22, hy: -0.14, aR: [72, -34, 38], aL: [-24, 40, 84], lL: [-20, 26, 8], lR: [44, 44, 8] },
  hlw: { twist: -84, bend: -10, aL: [-44, 84, 56], aR: [64, 18, 94], lL: [-26, 30, 8], lR: [30, 30, 8] },
  hls: { twist: 84, bend: 22, hy: -0.14, aL: [72, -34, 38], aR: [-24, 40, 84], lL: [44, 44, 8], lR: [-20, 26, 8] },
  hbw: { bend: -30, hy: 0.02, aL: [-34, 40, 60], aR: [-34, 40, 60], lL: [10, 14, 8], lR: [-10, 14, 8] },                         // headbutt
  hbs: { bend: 54, hy: -0.18, aL: [-64, 30, 30], aR: [-64, 30, 30], lL: [34, 44, 8], lR: [-32, 34, 8] },
  hsw: { twist: 84, hy: -0.1, aR: [72, 62, 28], aL: [82, -42, 62], lL: [30, 34, 10], lR: [-28, 32, 10] },                        // two-handed flat swing
  hss: { twist: -84, hy: -0.16, bend: 10, aR: [82, -52, 8], aL: [72, -72, 42], lL: [-22, 28, 10], lR: [46, 46, 10] },
  spn: { yaw: 360, twist: -60, hy: -0.14, bend: 10, aR: [74, 52, 26], aL: [30, 40, 84], lL: [24, 36, 14], lR: [-22, 34, 14] },                // a full turn, arms out
  xw: { hy: -0.1, bend: 10, aL: [84, -52, 62], aR: [84, -52, 62], lL: [26, 32, 8], lR: [-24, 30, 8] },                           // blades crossed, then cut apart
  xs: { hy: -0.14, bend: 16, aL: [58, 74, 8], aR: [58, 74, 8], lL: [-20, 28, 8], lR: [44, 44, 8] },
  spw: { twist: 62, hy: -0.1, aR: [-34, 20, 104], aL: [62, -22, 62], lL: [34, 34, 8], lR: [-30, 34, 8] },                         // spear thrust
  sps: { twist: -44, hy: -0.18, bend: 14, aR: [84, -10, 6], aL: [86, -22, 18], lL: [-26, 28, 8], lR: [52, 50, 8] },
  gnw: { twist: 20, aR: [60, 10, 70], aL: [20, 20, 60], lL: [16, 20, 8], lR: [-14, 18, 8] },                                      // gun: raise, fire with a kick back
  gns: { twist: -24, bend: -6, aR: [96, 0, 0], aL: [30, 20, 70], lL: [-10, 16, 8], lR: [18, 20, 8] },
  g2s: { twist: 24, bend: -6, aL: [96, 0, 0], aR: [30, 20, 70], lL: [18, 20, 8], lR: [-10, 16, 8] },
  iaw: { hy: -0.2, twist: 64, bend: 16, aR: [30, -50, 70], aL: [10, 10, 80], lL: [40, 44, 10], lR: [-36, 40, 10] },               // quick-draw: hand on the hilt, low
  ias: { hy: -0.14, twist: -70, bend: 8, aR: [84, 64, 4], aL: [-20, 30, 60], lL: [-24, 28, 10], lR: [50, 48, 10] },
  getup: { hy: -0.4, bend: 44, aL: [40, 20, 60], aR: [-20, 30, 60], lL: [80, 120, 10], lR: [-10, 100, 10] },
  // round 8: authored motion for the modelled body. Ways of rushing, rising and bursting that differ by fighting style.
  hurt2: { hy: -0.16, bend: 48, head: -16, twist: 22, aL: [40, 14, 110], aR: [50, 16, 116], lL: [20, 40, 8], lR: [-14, 42, 10] },      // folded at the gut, arms over it
  // round 30: thrown by a finisher. tuck = turning over backwards, airB = folded and shot back, twirl = spun upright with the
  // arms flung wide, crush = pinned folded under an overhead blow, airBack = flat on the back off the floor (a bounce)
  tuck: { bend: 40, head: -20, aL: [40, 30, 100], aR: [50, 30, 100], lL: [80, 120, 8], lR: [70, 110, 8] },
  airB: { pitch: -38, bend: 46, head: -12, aL: [74, 30, 20], aR: [84, 30, 20], lL: [72, 30, 10], lR: [60, 44, 10] },
  twirl: { hy: 0.1, pitch: -12, lean: 22, bend: -10, head: 20, aL: [20, 100, 8], aR: [10, 96, 12], lL: [24, 30, 26], lR: [-34, 56, 20] },
  crush: { hy: -0.5, bend: 58, head: -30, aL: [60, 40, 90], aR: [70, 40, 96], lL: [40, 110, 14], lR: [-10, 100, 14] },
  airBack: { pitch: -84, hy: 0.12, bend: -14, head: 10, aL: [70, 50, 20], aR: [60, 56, 24], lL: [50, 30, 14], lR: [30, 50, 14] },
  // round 26: a reaction for the blow that landed. With hurt (thrown back) and hurt2 (folded) that makes six
  hurtL: { hy: -0.06, bend: -10, lean: 26, twist: -52, head: 56, aL: [-10, 74, 30], aR: [40, 30, 70], lL: [8, 20, 16], lR: [-20, 28, 6] },
  hurtR: { hy: -0.06, bend: -10, lean: -26, twist: 52, head: -56, aL: [40, 30, 70], aR: [-10, 74, 30], lL: [-20, 28, 6], lR: [8, 20, 16] },
  hurtDown: { hy: -0.36, bend: 54, head: -26, aL: [60, 44, 60], aR: [60, 44, 60], lL: [36, 80, 16], lR: [-6, 76, 16] },
  hurtUp: { hy: 0.1, bend: -40, head: 36, aL: [-30, 80, 14], aR: [-40, 76, 18], lL: [10, 4, 8], lR: [-10, 6, 8] },
  win2: { hy: 0, twist: 16, bend: -4, head: -12, aL: [36, -34, 112], aR: [38, -30, 108], lL: [8, 6, 12], lR: [-8, 6, 12] },          // arms crossed
  win3: { hy: -0.06, bend: -10, head: 6, aL: [34, 86, 118], aR: [34, 86, 118], lL: [6, 14, 22], lR: [-6, 14, 22] },                   // both arms flexed
  fkick: { hy: 0.34, pitch: -16, bend: -8, twist: -34, aL: [-34, 54, 40], aR: [34, 44, 64], lR: [90, 4, 0], lL: [34, 124, 0] },        // a flying kick
  shc: { hy: -0.2, twist: 76, bend: 38, head: -40, aL: [34, -30, 132], aR: [-44, 22, 64], lL: [54, 52, 0], lR: [-48, 42, 0] },         // shoulder first
  pnc: { hy: 0.22, pitch: 46, bend: -16, head: 0, aL: [134, 26, 24], aR: [128, 30, 28], lL: [-34, 64, 12], lR: [-46, 74, 12] },        // a pounce, hands first
  drg: { hy: -0.16, bend: 36, twist: 44, aR: [-74, 22, 18], aL: [44, 10, 92], lL: [62, 52, 0], lR: [-52, 42, 0] },                     // the weapon trailing behind
  spc: { hy: -0.18, bend: 28, twist: 36, aR: [6, 12, 34], aL: [70, -22, 30], lL: [62, 52, 0], lR: [-52, 42, 0] },                      // spear levelled, running
  gld: { hy: 0.24, bend: 12, aL: [-34, 36, 18], aR: [-34, 36, 18], lL: [12, 22, 4], lR: [-16, 44, 4] },                                // a glide a hand above the floor
  sld: { hy: -0.52, pitch: -32, bend: 12, aL: [-24, 44, 40], aR: [64, 10, 30], lR: [74, 6, 0], lL: [44, 112, 10] },                    // a slide, foot first
  lowrun: { hy: -0.3, bend: 44, twist: 50, aR: [20, -40, 80], aL: [-50, 20, 30], lL: [64, 60, 0], lR: [-50, 50, 0] },                  // low, hand on the hilt
  flipw: { hy: -0.26, bend: 30, aL: [-40, 30, 60], aR: [-40, 30, 60], lL: [50, 96, 8], lR: [30, 100, 8] },                             // crouch before a flip
  flip: { pitch: -360, hy: 0.1, bend: -12, aL: [-30, 64, 30], aR: [-30, 64, 30], lR: [112, 4, 0], lL: [44, 104, 0] },                  // backflip kick
  rsl: { yaw: 360, hy: 0.1, twist: 46, bend: -8, aR: [150, 40, 8], aL: [10, 44, 60], lL: [30, 60, 8], lR: [-10, 30, 8] },              // a turning cut upward
  up2: { hy: 0.12, bend: -22, aR: [172, 6, 14], aL: [166, 10, 18], lL: [-10, 10, 8], lR: [28, 54, 8] },                                // both hands up through them
  rpm: { hy: 0.1, bend: -18, twist: -20, aL: [150, -14, 22], aR: [156, -10, 16], lL: [-8, 10, 8], lR: [34, 60, 8] },                    // two palms lifting
  cuw: { hy: 0.05, bend: -16, head: 12, aL: [170, 20, 20], aR: [170, 20, 20], lL: [6, 10, 14], lR: [-6, 10, 14] },                      // both hands to the sky
  stw: { hy: 0.04, bend: -10, aL: [40, 40, 70], aR: [40, 40, 70], lR: [84, 108, 6], lL: [0, 8, 8] },                                   // knee up
  sts: { hy: -0.3, bend: 20, aL: [10, 74, 20], aR: [10, 74, 20], lR: [30, 60, 20], lL: [-20, 50, 20] },                                // stamp, arms flung wide
  upw: { hy: -0.24, bend: 26, twist: 30, aR: [-20, 20, 100], aL: [50, 10, 100], lL: [30, 60, 10], lR: [-20, 60, 10] },   // launcher
  heel: { hy: 0.1, bend: -12, twist: 20, aL: [40, 70, 20], aR: [40, 70, 20], lR: [158, 2, 6], lL: [-12, 14, 8] },      // a heel raised over the head, to come down (Ivo's Meteor Heel)
  ups: { hy: 0.12, bend: -14, twist: -30, aR: [170, 4, 16], aL: [-20, 30, 40], lL: [-10, 10, 8], lR: [30, 50, 8] },
};

export function weapon(kind, hi, fxc) {
  const g = new THREE.Group(), glow = new THREE.MeshToonMaterial({ color: STEEL, gradientMap: RAMP, emissive: fxc, emissiveIntensity: 0.3 });
  const blade = (len, w, t) => { g.add(box(t, w, len, glow, 0, 0, len / 2 + 0.1)); g.add(box(0.03, 0.04, 0.22, mat(WOOD), 0, 0, -0.02)); g.add(box(0.14, 0.03, 0.03, mat(hi), 0, 0, 0.1)); };
  if (kind === 'blade') blade(0.95, 0.06, 0.02);
  else if (kind === 'great') blade(1.45, 0.18, 0.04);
  else if (kind === 'twin') blade(0.5, 0.05, 0.02);
  else if (kind === 'spear') { g.add(box(0.035, 0.035, 2.1, mat(WOOD), 0, 0, 0.5)); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.36, 6), glow); tip.rotation.x = Math.PI / 2; tip.position.z = 1.7; g.add(tip); }
  else if (kind === 'hammer' || kind === 'club') { g.add(box(0.05, 0.05, 1.0, mat(WOOD), 0, 0, 0.4)); g.add(box(kind === 'hammer' ? 0.42 : 0.2, kind === 'hammer' ? 0.3 : 0.2, kind === 'hammer' ? 0.3 : 0.5, mat(kind === 'hammer' ? 0x6a6e78 : 0xe8e0d0), 0, 0, 0.95)); }
  else if (kind === 'claw') for (const x of [-0.04, 0, 0.04]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.3, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.22); g.add(c); }
  else if (kind === 'gun') { g.add(box(0.05, 0.1, 0.28, mat(0x30323a), 0, 0.02, 0.16)); g.add(box(0.04, 0.12, 0.05, mat(WOOD), 0, -0.06, 0.04)); }
  else if (kind === 'fan') { const f = new THREE.Mesh(new THREE.CircleGeometry(0.5, 12, Math.PI * 0.2, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: hi, side: THREE.DoubleSide, roughness: 0.7 })); f.rotation.set(-Math.PI / 2, 0, 0); f.position.z = 0.05; f.castShadow = true; g.add(f); }
  else if (kind === 'sickle') { g.add(box(0.035, 0.035, 0.5, mat(WOOD), 0, 0, 0.2)); const s = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 4, 10, Math.PI), glow); s.position.set(0, 0.0, 0.45); s.rotation.y = Math.PI / 2; g.add(s); }
  else if (kind === 'shuriken') { for (let k = 0; k < 2; k++) { const b = box(0.02, 0.12, 0.9, glow, 0, 0, 0.3); b.rotation.x = k * Math.PI / 2; g.add(b); } }
  else if (kind === 'brush') { g.add(box(0.04, 0.04, 1.2, mat(WOOD), 0, 0, 0.4)); g.add(box(0.1, 0.1, 0.22, mat(0x15151a), 0, 0, 1.08)); }
  else if (kind === 'ribbon') { g.add(box(0.03, 0.03, 0.5, mat(WOOD), 0, 0, 0.2)); g.add(box(0.01, 0.1, 1.0, new THREE.MeshStandardMaterial({ color: hi, emissive: hi, emissiveIntensity: 0.3 }), 0, -0.1, 0.9)); }
  else if (kind === 'gauntlet') g.add(box(0.2, 0.2, 0.26, mat(0x70757f, { metalness: 0.6, roughness: 0.4 }), 0, 0, 0.02));
  // round 4: every weapon the roster carries (data/style.json)
  const rod = (len, r = 0.022, z0 = -0.2, m = mat(WOOD)) => { const c = part(new THREE.CylinderGeometry(r, r, len, 6), m, 0, 0, z0 + len / 2); c.rotation.x = Math.PI / 2; g.add(c); return c; };
  const steel = mat(0xaeb6c4);
  if (kind === 'katana') blade(1.0, 0.055, 0.018);
  else if (kind === 'greatsword') blade(1.5, 0.2, 0.045);
  else if (kind === 'rapier') { blade(1.05, 0.025, 0.02); g.add(part(new THREE.TorusGeometry(0.07, 0.012, 4, 10), mat(hi), 0, 0, 0.1, 0)); }
  else if (kind === 'stinger') { const st = coneP(0.065, 0.95, new THREE.MeshToonMaterial({ color: 0xffa020, gradientMap: RAMP, emissive: 0xff8a10, emissiveIntensity: 0.45 }), 0, 0, 0.6, 8); st.rotation.x = Math.PI / 2; g.add(st); for (let k = 0; k < 3; k++) g.add(box(0.12 - k * 0.025, 0.12 - k * 0.025, 0.035, mat(0x1a1a1a), 0, 0, 0.26 + k * 0.16)); g.add(box(0.03, 0.04, 0.22, mat(WOOD), 0, 0, -0.02)); }      // Apis: an amber stinger, banded black
  else if (kind === 'bonesword') { g.add(box(0.05, 0.13, 1.05, mat(0xece4d2), 0, 0, 0.62)); for (let k = 0; k < 4; k++) g.add(coneP(0.05, 0.14, mat(0xece4d2), 0, 0.1, 0.3 + k * 0.24, 4)); g.add(box(0.04, 0.05, 0.22, mat(0x3a2c24), 0, 0, -0.02)); }
  else if (kind === 'claws') for (const x of [-0.045, 0, 0.045]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.34, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.24); g.add(c); }
  else if (kind === 'twinguns') { g.add(box(0.05, 0.1, 0.28, mat(0x30323a), 0, 0.02, 0.16)); g.add(box(0.04, 0.12, 0.05, mat(WOOD), 0, -0.06, 0.04)); }
  else if (kind === 'staff') { rod(1.9, 0.024, -0.75); g.add(ball(0.075, glow, 0, 0, 1.2)); g.add(part(new THREE.TorusGeometry(0.11, 0.014, 4, 12), mat(hi), 0, 0, 1.2, 0)); }
  else if (kind === 'scythe') { rod(1.9, 0.024, -0.7); const b = part(new THREE.TorusGeometry(0.42, 0.03, 4, 12, Math.PI * 0.7), glow, 0, -0.38, 1.15, 0); b.rotation.set(0, Math.PI / 2, 0.3); g.add(b); }
  else if (kind === 'axe') { rod(1.0, 0.026, -0.15); g.add(box(0.03, 0.34, 0.3, steel, 0, 0.14, 0.74)); g.add(box(0.035, 0.1, 0.1, mat(hi), 0, -0.04, 0.74)); }
  else if (kind === 'whip' || kind === 'chain') { rod(0.3, 0.026, -0.1); for (let k = 0; k < 7; k++) g.add(ball(kind === 'chain' ? 0.035 : 0.022, kind === 'chain' ? steel : mat(hi), Math.sin(k * 0.9) * 0.07, -k * 0.035, 0.26 + k * 0.13, 1.1)); if (kind === 'chain') g.add(coneP(0.06, 0.18, glow, 0, -0.28, 1.2, 4)); }
  else if (kind === 'needles') for (const x of [-0.035, 0, 0.035]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.36, 4), glow); c.rotation.x = Math.PI / 2; c.position.set(x, 0, 0.22); g.add(c); }
  else if (kind === 'cards') for (let k = -1; k <= 1; k++) { const c = box(0.11, 0.004, 0.17, mat(k ? 0xf6f2e6 : hi), k * 0.05, 0, 0.14, 1.06); c.rotation.y = -k * 0.3; g.add(c); }
  else if (kind === 'bell') { rod(0.3, 0.02, -0.1); const b = coneP(0.11, 0.2, mat(0xc8962a), 0, -0.06, 0.26, 10); b.rotation.x = 0; g.add(b); }
  else if (kind === 'flask') { g.add(ball(0.075, glow, 0, 0, 0.1)); g.add(tube(0.025, 0.025, 0.08, mat(0xd8dee8), 0, 0.08, 0.1, 6)); }
  else if (kind === 'wheel') { const w = part(new THREE.TorusGeometry(0.42, 0.045, 5, 16), glow, 0, 0, 0.5, 1.05); w.rotation.y = Math.PI / 2; g.add(w); g.add(box(0.03, 0.03, 0.84, mat(hi), 0, 0, 0.5)); g.add(box(0.03, 0.84, 0.03, mat(hi), 0, 0, 0.5)); }
  else if (kind === 'umbrella') { rod(1.0, 0.02, -0.15); const c = coneP(0.3, 0.3, mat(hi), 0, 0, 0.8, 10); c.rotation.x = Math.PI / 2; g.add(c); }
  else if (kind === 'tonfa') { g.add(box(0.045, 0.045, 0.6, mat(0x3a2c24), 0, 0.06, -0.12)); g.add(box(0.04, 0.12, 0.04, mat(0x3a2c24), 0, 0, 0.02)); }
  else if (kind === 'nunchaku') { g.add(box(0.04, 0.04, 0.34, mat(WOOD), 0, 0, 0.14)); g.add(box(0.04, 0.34, 0.04, mat(WOOD), 0, -0.22, 0.36)); g.add(ball(0.02, steel, 0, -0.03, 0.34, 0)); }
  else if (kind === 'mecharm') g.add(box(0.26, 0.26, 0.34, mat(0x70757f), 0, 0, 0.03)), g.add(box(0.1, 0.1, 0.12, glow, 0, 0.12, 0.05, 0));
  else if (kind === 'puppet') { g.add(box(0.3, 0.02, 0.03, mat(WOOD), 0, 0, 0.06)); g.add(box(0.03, 0.02, 0.3, mat(WOOD), 0, 0, 0.06)); }
  else if (kind === 'book') { g.add(box(0.2, 0.05, 0.26, mat(hi), 0, 0, 0.1)); g.add(box(0.18, 0.04, 0.24, mat(0xf4ecd8), 0.012, 0, 0.1, 0)); }
  else if (kind === 'lantern') { rod(0.22, 0.014, -0.02); g.add(box(0.13, 0.17, 0.13, glow, 0, -0.14, 0.22)); }
  else if (kind === 'mirror') { const m = tube(0.2, 0.2, 0.025, mat(0xdfeeff), 0, 0, 0.3, 14); m.rotation.z = Math.PI / 2; g.add(m); rod(0.2, 0.02, -0.05); }
  else if (kind === 'hourglass') { g.add(coneP(0.09, 0.16, glow, 0, 0.08, 0.1, 8)); const c = coneP(0.09, 0.16, glow, 0, -0.08, 0.1, 8); c.rotation.x = Math.PI; g.add(c); }
  else if (kind === 'dagger') blade(0.36, 0.045, 0.018);
  else if (kind === 'scabbard') g.add(box(0.035, 0.07, 0.9, mat(0x26202a), 0, 0, 0.2));
  return g;
}

function hair(head, style, mHair, mCloth, mTrim, mDark, r) {
  const top = (m = mHair, k = 1.1, tilt = -0.3) => { const c = part(new THREE.SphereGeometry(r * k, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), m, 0, 0.16, -0.008); c.rotation.x = tilt; head.add(c); return c; };
  const y = 0.16;
  if (style === 'bald') return;
  if (style === 'hood') { const h = part(new THREE.SphereGeometry(r * 1.22, 16, 12, Math.PI * 0.62, Math.PI * 1.76), mCloth, 0, y + 0.015, -0.012); h.material.side = THREE.DoubleSide; head.add(h); const pk = coneP(0.09, 0.22, mCloth, 0, y + 0.13, -0.19, 6); pk.rotation.x = -0.9; head.add(pk); const cowl = part(new THREE.CylinderGeometry(0.13, 0.27, 0.16, 12, 1, true), mCloth, 0, y - 0.19, -0.01, 1.04); cowl.material.side = THREE.DoubleSide; head.add(cowl); head.add(box(r * 1.5, 0.05, 0.03, mDark, 0, y + 0.1, r * 0.86, 0)); const brim = part(new THREE.TorusGeometry(r * 1.08, 0.035, 5, 14, Math.PI * 1.25), mCloth, 0, y + 0.02, r * 0.5, 1.05); brim.rotation.z = -Math.PI * 0.125; head.add(brim); for (const s of [-1, 1]) head.add(box(0.07, 0.3, 0.09, mCloth, s * r * 0.9, y - 0.16, r * 0.45)); return; }
  if (style === 'helmet') { top(mat(0x9aa2b0), 1.12, -0.1); head.add(box(0.03, 0.14, 0.26, mTrim, 0, y + 0.19, -0.02)); head.add(box(0.3, 0.05, 0.05, mat(0x9aa2b0), 0, y + 0.03, 0.14)); return; }
  top();
  head.add(box(r * 1.5, 0.05, 0.06, mHair, 0, y + 0.085, r * 0.82, 1.05));                                  // the fringe
  if (style === 'spiky') for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, s = coneP(0.05, 0.2, mHair, Math.cos(a) * 0.09, y + 0.15, Math.sin(a) * 0.09 - 0.02, 4); s.rotation.set(Math.sin(a) * 0.7 - 0.3, 0, -Math.cos(a) * 0.7); head.add(s); }
  else if (style === 'long') { const bk = part(new THREE.CylinderGeometry(r * 0.98, r * 0.7, 0.62, 10, 1, false, Math.PI * 0.5, Math.PI), mHair, 0, y - 0.24, -0.02); head.add(bk); for (const s of [-1, 1]) { head.add(box(0.05, 0.36, 0.08, mHair, s * r * 0.96, y - 0.1, 0.03)); const lock = box(0.06, 0.34, 0.05, mHair, s * r * 0.8, y - 0.36, r * 0.55); lock.rotation.z = s * 0.12; head.add(lock); } }
  else if (style === 'bob') { head.add(box(r * 2.05, 0.2, 0.1, mHair, 0, y - 0.03, -r * 0.8)); for (const s of [-1, 1]) head.add(box(0.05, 0.2, 0.2, mHair, s * r * 0.98, y - 0.02, -0.01)); }
  else if (style === 'ponytail') { head.add(ball(0.06, mTrim, 0, y + 0.13, -r * 0.95)); const t = coneP(0.085, 0.4, mHair, 0, y + 0.02, -r * 1.42, 6); t.rotation.x = Math.PI + 0.75; head.add(t); const t2 = coneP(0.07, 0.42, mHair, 0, y - 0.3, -r * 1.6, 6); t2.rotation.x = Math.PI + 0.12; head.add(t2); }
  else if (style === 'bun') head.add(ball(0.075, mHair, 0, y + 0.1, -r * 1.02));
  else if (style === 'topknot') { head.add(ball(0.06, mHair, 0, y + r * 1.12, -0.03)); head.add(box(0.13, 0.03, 0.03, mTrim, 0, y + r * 1.02, -0.03)); }
  else if (style === 'braid') { for (let k = 0; k < 8; k++) head.add(ball(0.062 - k * 0.004, mHair, Math.sin(k * 1.6) * 0.012, y - 0.02 - k * 0.085, -r * 1.02 - k * 0.012)); head.add(ball(0.035, mTrim, 0, y - 0.72, -r * 1.12)); for (const s of [-1, 1]) head.add(box(0.04, 0.2, 0.06, mHair, s * r * 0.95, y - 0.03, 0.04)); }
  else if (style === 'mohawk') for (let k = 0; k < 5; k++) { const s = coneP(0.04, 0.2, mTrim, 0, y + 0.17 - Math.abs(k - 2) * 0.012, 0.1 - k * 0.055, 4); head.add(s); }
  else if (style === 'hat') { head.add(tube(0.2, 0.2, 0.025, mCloth, 0, y + 0.1, 0, 14)); head.add(tube(0.12, 0.13, 0.11, mCloth, 0, y + 0.16, 0, 12)); head.add(tube(0.132, 0.132, 0.03, mTrim, 0, y + 0.125, 0, 12)); }
  else if (style === 'widehat') { const h = coneP(0.34, 0.16, mat(0xd8c48a), 0, y + 0.17, 0, 14); head.add(h); }
  else if (style === 'mask') head.add(box(r * 1.9, 0.1, 0.1, mDark, 0, y - 0.07, r * 0.62, 1.04));
  else if (style === 'horns') for (const s of [-1, 1]) { const h = coneP(0.035, 0.2, mat(0xe8e0d0), s * 0.1, y + 0.17, 0.02, 5); h.rotation.z = -s * 0.45; head.add(h); }
}

export class Figure {
  constructor(hero) {
    const L = hero.look || {}, fxc = new THREE.Color(hero.fx[0]), ex = new Set(L.extras || []), outfit = L.outfit || 'gi', fem = L.gender === 'f';
    const skinC = new THREE.Color(L.skin || SKIN), hairC = new THREE.Color(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3)), lum = (c) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
    if (lum(skinC) < 0.1 || Math.hypot(skinC.r - hairC.r, skinC.g - hairC.g, skinC.b - hairC.b) < 0.12) skinC.lerp(new THREE.Color(SKIN), 0.6);      // a face must not be the colour of the hair, nor black
    const mCloth = mat(L.cloth || hero.color), mTrim = mat(L.trim || hero.colorHi), mSkin = mat(skinC), mDark = mat(L.dark || DARK), mHair = mat(L.hair || new THREE.Color(hero.color).multiplyScalar(0.3));
    const mEye = new THREE.MeshBasicMaterial({ color: 0x17141c }), mWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bare = outfit === 'bare', sleeves = !['vest', 'bare', 'gi'].includes(outfit), skirt = ['robe', 'kimono', 'dress', 'coat', 'cloak'].includes(outfit), mTop = bare ? mSkin : mCloth;
    const sw = fem ? 0.21 : 0.245;                                 // half the shoulder width
    this.root = new THREE.Group();
    this.tilt = grp(this.root);
    const b = { slim: [0.86, 1.02, 0.86], heavy: [1.38, 1.0, 1.32], small: [0.84, 0.8, 0.84], tall: [1.04, 1.14, 1.04] }[L.build] || [1, 1, 1];      // body types that read apart at a glance
    this.root.scale.set(...b);
    const hips = this.hips = grp(this.tilt, 0, 0.9, 0);
    const pel = tube(0.15, fem ? 0.165 : 0.15, 0.17, mDark, 0, 0, 0); pel.scale.z = 0.72; hips.add(pel);
    const belt = tube(0.158, 0.158, 0.06, mTrim, 0, 0.08, 0); belt.scale.z = 0.74; hips.add(belt);
    if (ex.has('sash') || outfit === 'gi' || outfit === 'kimono') hips.add(box(0.07, 0.3, 0.02, mTrim, 0.09, -0.1, 0.115));
    if (skirt) { const open = outfit === 'coat' || outfit === 'cloak'; const sk = part(new THREE.CylinderGeometry(0.17, outfit === 'dress' ? 0.3 : 0.25, outfit === 'dress' ? 0.42 : 0.6, 12, 1, true, open ? Math.PI * 0.62 : 0, open ? Math.PI * 1.76 : Math.PI * 2), mCloth, 0, outfit === 'dress' ? -0.2 : -0.3, 0, 1.04); sk.material.side = THREE.DoubleSide; sk.scale.z = 0.78; hips.add(sk); }
    if (ex.has('tail')) { const t = coneP(0.06, 0.6, mHair, 0, -0.1, -0.3, 5); t.rotation.x = -2.2; hips.add(t); }
    const spine = this.spine = grp(hips, 0, 0.1, 0);
    const torso = tube(sw - 0.045, 0.14, 0.44, mTop, 0, 0.23, 0); torso.scale.z = fem ? 0.66 : 0.62; spine.add(torso);
    const fz = 0.118 * (fem ? 1.05 : 1);
    if (['gi', 'kimono', 'robe'].includes(outfit)) for (const s of [-1, 1]) { const lap = box(0.05, 0.36, 0.02, mTrim, s * 0.045, 0.27, fz, 1.03); lap.rotation.z = -s * 0.26; spine.add(lap); }     // crossed lapels
    if (['coat', 'jacket', 'cloak'].includes(outfit)) { for (const s of [-1, 1]) { const col = box(0.1, 0.11, 0.03, mCloth, s * 0.075, 0.45, 0.06); col.rotation.set(-0.3, 0, -s * 0.5); spine.add(col); } spine.add(box(0.012, 0.36, 0.012, mDark, 0, 0.22, fz + 0.004, 0)); for (let k = 0; k < 3; k++) spine.add(ball(0.014, mTrim, 0.03, 0.34 - k * 0.1, fz + 0.006, 0)); }
    if (outfit === 'vest') { spine.add(box(0.11, 0.4, 0.012, mSkin, 0, 0.25, fz, 0)); for (const s of [-1, 1]) spine.add(box(0.02, 0.4, 0.016, mTrim, s * 0.06, 0.25, fz + 0.004, 0)); }
    if (outfit === 'suit') { spine.add(box(0.12, 0.2, 0.012, mat(0xf2efe8), 0, 0.36, fz, 0)); spine.add(box(0.03, 0.22, 0.014, mTrim, 0, 0.33, fz + 0.006, 0)); }
    if (outfit === 'dress' || outfit === 'robe') spine.add(tube(0.15, 0.16, 0.06, mTrim, 0, 0.04, 0, 12));
    if (outfit === 'armor') { const pl = tube(sw - 0.03, 0.15, 0.3, mat(0x9aa2b0), 0, 0.3, 0.01); pl.scale.z = 0.7; spine.add(pl); spine.add(box(0.08, 0.26, 0.03, mTrim, 0, 0.3, 0.125)); }
    if (outfit === 'suit' || outfit === 'jacket') spine.add(box(0.035, 0.26, 0.02, mTrim, 0, 0.24, 0.128, 1.03));
    spine.add(tube(0.05, 0.055, 0.08, mSkin, 0, 0.475, 0, 8));                                      // the neck
    for (const s of [-1, 1]) spine.add(ball(outfit === 'armor' || ex.has('shoulderpads') || ex.has('pauldron') ? 0.105 : 0.075, outfit === 'armor' || ex.has('shoulderpads') || ex.has('pauldron') ? mTrim : mTop, s * sw, 0.42, 0));
    if (ex.has('scarf')) { const sc = tube(0.085, 0.095, 0.07, mTrim, 0, 0.46, 0, 10); spine.add(sc); const tl = box(0.1, 0.44, 0.025, mTrim, -0.07, 0.24, -0.15); tl.rotation.x = -0.3; spine.add(tl); }
    if (ex.has('cape') || outfit === 'cloak') { const cp = box(sw * 2.1, 0.86, 0.025, ex.has('cape') ? mTrim : mCloth, 0, 0.0, -0.17); cp.rotation.x = -0.14; spine.add(cp); }
    if (ex.has('quiver')) { const q = tube(0.05, 0.05, 0.4, mat(0x6a4a2c), 0.08, 0.3, -0.14, 6); q.rotation.z = 0.4; spine.add(q); }
    if (ex.has('backpack')) spine.add(box(0.26, 0.3, 0.12, mDark, 0, 0.26, -0.18));
    if (ex.has('wings')) for (const s of [-1, 1]) { const w = box(0.5, 0.26, 0.02, mTrim, s * 0.36, 0.36, -0.16); w.rotation.set(0, s * 0.5, s * 0.5); spine.add(w); }
    const head = this.head = grp(spine, 0, 0.5, 0), r = 0.162;
    const skull = ball(r, mSkin, 0, 0.16, 0); skull.scale.set(1, 1.03, 0.98); head.add(skull);
    for (const s of [-1, 1]) {                                     // the face: eyes with a light in them, brows that mean it
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mEye); eye.scale.set(0.9, 1.25, 0.4); eye.position.set(s * 0.058, 0.165, r * 0.93); head.add(eye);
      const li = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), mWhite); li.position.set(s * 0.058 + 0.01, 0.18, r * 0.97); head.add(li);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.012), mEye); brow.position.set(s * 0.058, 0.212, r * 0.93); brow.rotation.z = -s * 0.32; head.add(brow);
    }
    hair(head, L.hairStyle || 'short', mHair, mCloth, mTrim, mDark, r);
    if (hero.melee === 'claw') for (const s of [-1, 1]) { const ear = coneP(0.055, 0.15, L.hairStyle === 'hood' ? mCloth : mHair, s * 0.09, 0.33, -0.02, 4); ear.rotation.z = -s * 0.25; head.add(ear); }
    if (hero.style === 'feather') { const beak = coneP(0.035, 0.13, mat(0x2a2a30), 0, 0.19, r * 1.2, 4); beak.rotation.x = Math.PI / 2 + 0.4; head.add(beak); for (let k = -2; k <= 2; k++) { const fe = box(0.07, 0.34, 0.02, mat(0x16141c), k * 0.085, 0.14, -0.2); fe.rotation.set(-0.35, 0, k * 0.16); spine.add(fe); } }
    if (L.build === 'heavy' && outfit !== 'armor') { const belly = ball(0.21, mTop, 0, 0.13, 0.06); belly.scale.set(1.05, 0.95, 0.9); spine.add(belly); }
    if (ex.has('headband')) { const hb = tube(r * 1.03, r * 1.03, 0.035, mTrim, 0, 0.22, 0, 14); hb.scale.z = 0.98; head.add(hb); const t = box(0.035, 0.24, 0.012, mTrim, 0.05, 0.12, -r * 1.06); t.rotation.x = -0.4; head.add(t); }
    if (ex.has('beard')) head.add(box(0.14, 0.09, 0.06, mHair, 0, 0.045, r * 0.66, 1.04));
    if (ex.has('goggles')) for (const s of [-1, 1]) head.add(part(new THREE.TorusGeometry(0.035, 0.012, 5, 10), mDark, s * 0.058, 0.25, r * 0.86, 0));
    if (ex.has('glasses')) for (const s of [-1, 1]) head.add(part(new THREE.TorusGeometry(0.036, 0.007, 4, 10), mDark, s * 0.058, 0.165, r * 0.98, 0));
    if (ex.has('eyepatch')) head.add(box(0.07, 0.06, 0.012, mDark, 0.058, 0.165, r * 0.97, 0));
    if (ex.has('facepaint')) for (const s of [-1, 1]) head.add(box(0.012, 0.05, 0.008, mTrim, s * 0.1, 0.12, r * 0.86, 0));
    if (ex.has('earrings')) for (const s of [-1, 1]) head.add(ball(0.014, mat(0xe8b830), s * r * 0.98, 0.1, 0, 0));
    const arm = (s) => {
      const sh = grp(spine, s * sw, 0.42, 0);
      sh.add(cap(0.058, 0.2, sleeves || outfit === 'gi' ? mTop : mSkin, 0, -0.15, 0));
      const el = grp(sh, 0, -0.3, 0);
      el.add(cap(0.05, 0.19, sleeves && outfit !== 'jacket' ? mTop : mSkin, 0, -0.13, 0));
      if (outfit === 'kimono' || outfit === 'robe') { const sl = part(new THREE.CylinderGeometry(0.07, 0.13, 0.26, 8, 1, true), mCloth, 0, -0.13, 0, 1.04); sl.material.side = THREE.DoubleSide; el.add(sl); }
      if (ex.has('bandages') || ex.has('gloves') || outfit === 'gi' || outfit === 'vest') el.add(tube(0.058, 0.055, 0.1, ex.has('gloves') ? mDark : mTrim, 0, -0.21, 0, 8));
      const hand = grp(el, 0, -0.31, 0);
      hand.add(ball(0.062, ex.has('gloves') ? mDark : mSkin));
      return { sh, el, hand };
    };
    const leg = (s) => {
      const th = grp(hips, s * 0.095, -0.04, 0);
      th.add(cap(0.078, 0.28, outfit === 'dress' ? mSkin : mDark, 0, -0.21, 0));
      const kn = grp(th, 0, -0.44, 0);
      kn.add(cap(0.062, 0.26, outfit === 'dress' ? mSkin : mDark, 0, -0.19, 0));
      kn.add(tube(0.07, 0.066, 0.15, mTrim, 0, -0.3, 0, 8));                                       // the boot's cuff
      const foot = cap(0.062, 0.14, mCloth, 0, -0.415, 0.055); foot.rotation.x = Math.PI / 2; kn.add(foot);
      return { th, kn };
    };
    this.L = { ...arm(1), ...leg(1) }; this.R = { ...arm(-1), ...leg(-1) };
    const hi = new THREE.Color(L.weaponColor || L.trim || hero.colorHi);
    const wp = hero.weapon, off = hero.offhand || 'none', two = ['twin', 'claw', 'claws', 'gauntlet', 'twinguns', 'tonfa', 'needles'].includes(wp);
    this.kind = wp;
    if (!['none', 'bow', 'shield', 'kite'].includes(wp)) { const w = weapon(wp, hi, fxc); this.R.hand.add(w); this.weapon = w; }
    if (two) this.L.hand.add(weapon(wp, hi, fxc));
    if (wp === 'bow') { const bw = part(new THREE.TorusGeometry(0.55, 0.02, 4, 14, Math.PI), mat(WOOD), 0, 0, 0, 0); bw.rotation.set(0, Math.PI / 2, Math.PI / 2); this.L.hand.add(bw); }
    if (wp === 'shield' || off === 'shield') { const sd = tube(0.42, 0.42, 0.05, mat(0x8a909c), 0.1, -0.1, 0, 10); sd.rotation.z = Math.PI / 2; this.L.el.add(sd); sd.add(box(0.06, 0.06, 0.5, mTrim, 0, 0.03, 0, 0)); }
    if (['dagger', 'gun', 'flask', 'lantern', 'book'].includes(off) && !two) this.L.hand.add(weapon(off, hi, fxc));
    if (off === 'scabbard' || hero.melee === 'iai') { const sc = weapon('scabbard', hi, fxc); sc.position.set(0.17, 0.02, -0.1); sc.rotation.set(0.5, Math.PI, 0); hips.add(sc); }
    this.cur = {}; this.target = POSES.idle; this.rate = 14;
    this.bladed = ['blade', 'katana', 'great', 'greatsword', 'twin', 'spear', 'sickle', 'claw', 'claws', 'fan', 'shuriken', 'brush', 'hammer', 'club', 'ribbon', 'staff', 'scythe', 'axe', 'whip', 'chain', 'rapier', 'stinger', 'tonfa', 'nunchaku', 'bonesword', 'umbrella', 'wheel'].includes(wp);
    this.stance = stanceFor(hero); this.run = runFor(hero); this.win = winFor(hero);
    this.snap(this.stance);
  }
  setPose(p, rate = 14) { this.target = typeof p === 'string' ? POSES[p] : p; this.rate = rate; }
  snap(p) { this.target = typeof p === 'string' ? POSES[p] : p; this._apply(this.target, 1); }
  update(dt) { this._apply(this.target, Math.min(1, dt * this.rate)); }
  _apply(p, k) {
    const c = this.cur, ch = (key, i, v) => { const id = key + i; c[id] = (c[id] ?? v) + (v - (c[id] ?? v)) * k; return c[id]; };
    const s = (key, d = 0) => ch(key, '', p[key] ?? d), v = (key, i) => ch(key, i, (p[key] || [0, 0, 0])[i] || 0);
    this.tilt.position.y = s('hy'); this.tilt.rotation.set(s('pitch') * D, s('yaw') * D, s('lean') * D);
    this.spine.rotation.set(s('bend') * D, s('twist') * D, 0);
    this.head.rotation.set(0, s('head') * D, 0);
    for (const [side, key, m] of [[this.L, 'L', 1], [this.R, 'R', -1]]) {
      side.sh.rotation.set(-v('a' + key, 0) * D, 0, m * v('a' + key, 1) * D);
      side.el.rotation.set(-v('a' + key, 2) * D, 0, 0);
      side.th.rotation.set(-v('l' + key, 0) * D, 0, m * v('l' + key, 2) * D);
      side.kn.rotation.set(v('l' + key, 1) * D, 0, 0);
    }
  }
  unspin() { if ((this.cur.yaw || 0) > 180) this.cur.yaw -= 360; if ((this.cur.pitch || 0) < -180) this.cur.pitch += 360; }                // after a full turn or a flip, do not turn back
  hand(right = true) { return (right ? this.R : this.L).hand.getWorldPosition(new THREE.Vector3()); }
  tint(color, amount) { this.root.traverse((o) => { if (o.isMesh && o.material.emissive) { o.material = o.userData.m0 || (o.userData.m0 = o.material); if (amount > 0) { o.material = o.userData.m1 || (o.userData.m1 = o.material.clone()); o.material.emissive.set(color); o.material.emissiveIntensity = amount; } } }); }
}
// how a hero stands when nothing is happening (data/style.json `stance`)
export const STANCES = {
  fighter: POSES.idle,
  sword: { hy: -0.1, twist: 30, bend: 6, head: -24, aR: [24, 4, 30], aL: [34, -18, 44], lL: [28, 36, 10], lR: [-24, 30, 12] },                  // the point at the enemy's throat, knees bent
  sheathed: { hy: -0.14, twist: 44, bend: 12, head: -30, aR: [24, -44, 74], aL: [6, 8, 84], lL: [34, 38, 10], lR: [-30, 34, 10] },
  heavy: { hy: -0.04, twist: 16, head: -10, aR: [150, 20, 96], aL: [14, 16, 30], lL: [16, 16, 12], lR: [-14, 16, 12] },
  low: { hy: -0.3, bend: 34, twist: 12, head: 0, aL: [40, 30, 70], aR: [36, 30, 70], lL: [50, 84, 16], lR: [-10, 76, 16] },
  casual: { hy: -0.02, twist: 18, lean: -3, head: -16, aL: [34, -8, 112], tL: 62, aR: [30, -6, 104], tR: 66, lL: [14, 12, 10], lR: [-10, 6, 14] },      // arms crossed, weight on the back leg (tL, tR: the upper arm turned in; only the modelled body has it)
  casualArmed: { hy: -0.03, twist: 26, bend: 2, lean: -3, head: -22, aR: [8, 14, 16], aL: [-10, 38, 112], tL: 60, lL: [18, 16, 10], lR: [-14, 8, 14] },  // the weapon low at the side, the free hand on the hip
  guard: { hy: -0.12, twist: -34, bend: 10, head: 24, aL: [70, -16, 100], aR: [20, 24, 80], lL: [-20, 28, 10], lR: [26, 32, 10] },
  dancer: { hy: 0.02, twist: -30, bend: -4, head: 26, aR: [64, 10, 52], aL: [-34, 34, 64], lR: [30, 12, 4], lL: [-22, 34, 10] },                 // the weapon hand leads, the other trails
  caster: { hy: -0.02, twist: 22, head: -16, aR: [84, 16, 50], aL: [10, 20, 40], lL: [14, 14, 8], lR: [-12, 14, 8] },
  brawl: { hy: -0.14, twist: 14, bend: 16, head: -10, aL: [38, 26, 96], aR: [26, 30, 104], lL: [20, 34, 18], lR: [-18, 32, 18] },              // wide and hunched, fists low
  palm: { hy: -0.16, twist: 40, bend: 4, head: -34, aL: [70, -6, 36], aR: [16, 4, 92], lL: [34, 40, 12], lR: [-26, 36, 14] },                  // lead palm out, rear hand at the waist
  kick: { hy: -0.02, twist: 52, bend: -4, head: -44, aL: [48, 8, 108], aR: [18, 16, 118], lL: [26, 44, 6], lR: [-18, 14, 10] },                // side on, the lead foot light
  spear: { hy: -0.1, twist: 42, bend: 8, head: -34, aR: [-6, 16, 30], aL: [58, -22, 40], lL: [32, 34, 10], lR: [-28, 30, 12] },                // point at the enemy
  staff: { hy: 0, twist: 14, head: -10, aR: [34, 20, 64], aL: [6, 10, 20], lL: [8, 8, 8], lR: [-8, 8, 10] },                                   // the staff upright beside them
  twin: { hy: -0.12, twist: 26, bend: 8, head: -20, aL: [46, 8, 62], aR: [26, 14, 88], lL: [26, 34, 12], lR: [-22, 30, 12] },                  // both blades up, one ahead of the other
  bow: { hy: -0.03, twist: 40, bend: 2, head: -30, aL: [52, -6, 12], aR: [24, 18, 70], lL: [20, 16, 10], lR: [-18, 18, 10] },                     // an archer at rest: the bow held low and forward
  gun: { hy: -0.02, twist: 48, bend: -2, head: -42, aR: [30, 34, 130], aL: [6, 14, 30], lL: [16, 12, 8], lR: [-14, 12, 12] },                    // side on, the revolver held out at them (it was at his chest)
  thrower: { hy: -0.04, twist: 30, head: -24, aR: [24, 20, 110], aL: [44, 8, 60], lL: [18, 20, 8], lR: [-16, 18, 10] },                        // the throwing hand cocked by the ear
};
// the stance a hero stands in: the one their data names, made particular by how they fight
const STANCE_BY = { fighter: { brawl: 'brawl', palm: 'palm', kick: 'kick' }, casual: { gun: 'gun', throw: 'thrower', spear: 'staff', brawl: 'brawl', palm: 'palm' }, caster: { spear: 'staff' }, sword: { spear: 'spear' }, dancer: { twin: 'twin', kick: 'kick' } };
export const stanceFor = (hero) => hero.weapon === 'bow' ? STANCES.bow : STANCES[(STANCE_BY[hero.stance] || {})[hero.melee] || (hero.stance === 'casual' && hero.weapon && hero.weapon !== 'none' ? 'casualArmed' : hero.stance)] || POSES.idle;
// ───────── runs (round 25, Ray: "unique running for each, don't have to look like ninja") ─────────
// A run is two poses the body swings between (left foot forward, right foot forward), made by one of the gaits below
// from a few numbers, plus how fast the legs turn over (rate), how much the hips bounce (bob) and how far the body
// rocks from side to side (sway). RUN_OF gives every hero a gait and their own numbers, so no two run alike.
// k = 1: left foot forward. legs(k, forward, back, front knee, back knee, out); pump: arms swinging against the legs.
const legs = (k, f, b, kf, kb, out = 0) => ({ lL: k > 0 ? [f, kf, out] : [-b, kb, out], lR: k > 0 ? [-b, kb, out] : [f, kf, out] });
const pump = (k, amp, el, out = 10, back = 0.8) => ({ aR: k > 0 ? [amp, out, el] : [-amp * back, out, el * 0.9], aL: k > 0 ? [-amp * back, out, el * 0.9] : [amp, out, el] });
const oneArm = (k, amp, el, out = 10) => (k > 0 ? [-amp * 0.8, out, el * 0.9] : [amp, out, el]);          // the left arm alone, when the right one carries something
const GAITS = {
  // a sprinter: leaning in, elbows square, arms driving
  sprint: (k, o) => ({ hy: -0.07, bend: o.lean ?? 24, twist: k * (o.tw ?? 16), head: -k * 8, ...legs(k, o.st ?? 58, 38, o.kf ?? 28, 82), ...pump(k, o.amp ?? 56, o.el ?? 96) }),
  // the ninja run, both arms trailing: kept for the real ninja only
  ninja: (k, o) => ({ hy: -0.08, bend: o.lean ?? 28, aL: [-65 - k * 3, 14, 15], aR: o.blade ? [34 + k * 3, 6, 118] : [-68 + k * 3, 14, 15], ...legs(k, 55, 35, 30, 75) }),
  // an easy jog, upright
  jog: (k, o) => ({ hy: -0.05, bend: o.lean ?? 12, twist: k * 12, head: -k * 6, ...legs(k, o.st ?? 46, 30, 30, 70), ...pump(k, o.amp ?? 38, o.el ?? 88) }),
  // a swordsman: the blade held low and back in the right hand, the left hand forward for balance
  samurai: (k, o) => ({ hy: -0.15, bend: o.lean ?? 30, twist: 18 + k * 8, head: -16, aR: [-42 + k * 6, 26, 22], aL: k > 0 ? [8, -6, 84] : [34, -10, 66], ...legs(k, 56, 36, 34, 80) }),
  // quick-draw: very low, the right hand at the hilt, the left on the sheath
  iai: (k, o) => ({ hy: -0.2, bend: 38, twist: 40 + k * 6, head: -34, aR: [20 + k * 4, -40, 80], aL: [-48 - k * 4, 20, 32], ...legs(k, 56, 36, 40, 70) }),
  // a great weapon carried on the shoulder, the free arm working
  shoulder: (k, o) => ({ hy: -0.08, bend: Math.min(o.lean ?? 18, 20), twist: k * 8 + 4, aR: [146 + k * 3, 30, 98], aL: oneArm(k, o.amp ?? 38, 78, 12), ...legs(k, o.st ?? 46, 30, 34, 70, 4) }),
  // a great blade dragged behind, the body turned and thrown forward
  drag: (k, o) => ({ hy: -0.1, bend: o.lean ?? 20, twist: 14 + k * 6, head: -12, aR: [30 + k * 3, -14, 60], aL: [42 - k * 3, -30, 70], ...legs(k, 54, 34, 32, 78) }),
  // a spear held level in both hands at the hip
  spear: (k, o) => ({ hy: -0.1, bend: o.lean ?? 16, twist: 42 + k * 4, head: -34, aR: [-6, 16, 30], aL: [58, -22, 40], ...legs(k, 52, 34, 30, 78) }),
  // a staff carried upright in the right hand
  staff: (k, o) => ({ hy: -0.03, bend: o.lean ?? 12, twist: k * 8 + 6, head: -k * 4, aR: [34 + k * 5, 20, 64], aL: oneArm(k, 30, 62, 10), ...legs(k, 44, 28, 28, 66) }),
  // not running at all: carried over the ground, legs trailing, hands open at the sides
  float: (k, o) => ({ hy: o.hy ?? 0.1, bend: o.lean ?? 18, twist: k * 4, aL: [-22 - k * 4, 30, 22], aR: [-22 + k * 4, 30, 22], lL: [-6 + k * 7, 34 + k * 6, 5], lR: [-18 - k * 7, 44 - k * 6, 5] }),
  // small quick steps under a still body, arms folded
  glide: (k, o) => ({ hy: -0.02, bend: o.lean ?? 8, twist: k * 4, aL: [34, -8, 112], tL: 62, aR: [30, -6, 104], tR: 66, ...legs(k, o.st ?? 26, 18, 22, 40) }),
  // a boxer: fists by the chin, shoulders rolling
  boxer: (k, o) => ({ hy: -0.08, bend: o.lean ?? 16, twist: k * 14, head: -k * 10, aL: [80 + k * 6, -22, 120], aR: [78 - k * 6, -22, 124], ...legs(k, o.st ?? 44, 28, 32, 66) }),
  // a heavy man: short stomping steps, elbows out
  stomp: (k, o) => ({ hy: -0.1, bend: o.lean ?? 14, twist: k * 12, ...legs(k, o.st ?? 42, 26, 40, 56, 10), ...pump(k, o.amp ?? 30, 72, 34) }),
  // on all fours, nearly: hands reaching for the ground in turn
  beast: (k, o) => ({ hy: o.hy ?? -0.34, bend: o.lean ?? 52, head: o.head ?? 0, aL: k > 0 ? [84, 20, 30] : [-40, 24, 40], aR: k > 0 ? [-40, 24, 40] : [84, 20, 30], ...legs(k, 70, 40, 70, 80, 4) }),
  // a bear's charge: bent double, arms wide to grab
  bear: (k, o) => ({ hy: -0.16, bend: o.lean ?? 28, twist: k * 10, aL: [60 - k * 16, 44, 50], aR: [60 + k * 16, 44, 50], ...legs(k, 50, 30, 44, 70, 10) }),
  // a dancer: long leaps, arms carried out to the sides
  dancer: (k, o) => ({ hy: 0, bend: o.lean ?? -2, twist: k * 14, head: -k * 8, aL: [-18 - k * 34, 62, 18], aR: [o.fan ? 60 : -18 + k * 34, o.fan ? 20 : 62, o.fan ? 40 : 18], ...legs(k, o.st ?? 60, 44, 20, 90) }),
  // a child skipping: knees up, straight arms swinging wide
  skip: (k, o) => ({ hy: 0, bend: 4, twist: k * 10, ...legs(k, 52, 16, 62, 58), ...pump(k, 68, 18, 20, 1) }),
  // pattering: tiny fast steps, elbows tucked, hands in front
  patter: (k, o) => ({ hy: -0.03, bend: o.lean ?? 10, twist: k * 5, aL: [22 + k * 6, 6, 100], aR: [22 - k * 6, 6, 100], ...legs(k, o.st ?? 30, 20, 26, 48) }),
  // a gunslinger's lope: one hand on the hat brim, the gun hand loose at the side
  stroll: (k, o) => ({ hy: -0.03, bend: 6, twist: k * 8 + 6, aL: [122, 26, 128], aR: [-12 + k * 12, 12, 26], ...legs(k, 42, 28, 24, 60) }),
  // hunched and creeping, hands hanging ahead
  creep: (k, o) => ({ hy: -0.18, bend: o.lean ?? 46, head: -4, twist: k * 6, aL: [36 - k * 18, 10, 30], aR: [36 + k * 18, 10, 30], ...legs(k, 46, 30, 50, 70) }),
  // wrapped in a cloak: one hand holding it shut at the chest, the other hidden behind
  shroud: (k, o) => ({ hy: -0.14, bend: o.lean ?? 34, twist: 10 + k * 5, aL: [22, -22, 96], aR: [-30 + k * 6, 6, 60], ...legs(k, 50, 32, 40, 74) }),
  // arms swept back and wide, like wings
  wings: (k, o) => ({ hy: -0.1, bend: o.lean ?? 38, aL: [-50 + k * 4, o.out ?? 50, 10], aR: [-50 - k * 4, o.out ?? 50, 10], ...legs(k, 56, 36, 30, 84) }),
  // arms straight out to the sides, banking into each step
  soar: (k, o) => ({ hy: -0.04, bend: 30, aL: [-10, 78 + k * 8, 4], aR: [-10, 78 - k * 8, 4], ...legs(k, 60, 40, 24, 88) }),
  // a steam engine: elbows locked to the ribs, forearms driving like pistons
  piston: (k, o) => ({ hy: -0.08, bend: 8, twist: k * 6, aR: k > 0 ? [50, 4, 110] : [-10, 4, 110], aL: k > 0 ? [-10, 4, 110] : [50, 4, 110], ...legs(k, 40, 26, 36, 56, 8) }),
  // a wrestler's sliding advance: knees wide, hips low, palms thrusting in turn
  sumo: (k, o) => ({ hy: -0.3, bend: 10, twist: k * 12, lL: k > 0 ? [34, 74, 34] : [-8, 66, 34], lR: k > 0 ? [-8, 66, 34] : [34, 74, 34], aR: k > 0 ? [82, 10, 18] : [48, 16, 104], aL: k > 0 ? [48, 16, 104] : [82, 10, 18] }),
  // behind a shield: the shield arm leading, the body turned in behind it
  shield: (k, o) => ({ hy: -0.12, bend: 22, twist: -30 + k * 4, head: 24, aL: [70, -16, 100], aR: [-28 + k * 10, 20, 72], ...legs(k, 46, 30, 36, 68, 6) }),
  // a fencer's advance: side on, the point leading, the back hand up
  fencer: (k, o) => ({ hy: -0.1, bend: o.lean ?? 6, twist: 44 + k * 4, head: -38, aR: [-8 + k * 4, 10, 18], aL: [-34, 34, 96], ...legs(k, o.st ?? 46, 30, 30, 60) }),
  // a puppet: knees jerked high, elbows and wrists hanging from strings
  marionette: (k, o) => ({ hy: 0.02, bend: -4, twist: k * 6, lean: k * 4, aL: [40 + k * 30, 50, 100], aR: [40 - k * 30, 50, 100], ...legs(k, 74, 6, 82, 24) }),
  // sliding rather than stepping: low, loose arms out for balance
  slide: (k, o) => ({ hy: -0.34, bend: 30, twist: k * 16, aL: [10 - k * 30, 60, 20], aR: [10 + k * 30, 60, 20], lL: k > 0 ? [70, 96, 12] : [-30, 20, 12], lR: k > 0 ? [-30, 20, 12] : [70, 96, 12] }),
  // very long loose strides, long arms swinging straight
  lope: (k, o) => ({ hy: -0.04, bend: 14, twist: k * 14, head: -k * 8, ...legs(k, 68, 46, 20, 90), ...pump(k, 60, 20, 14, 1) }),
  // one hand held up and steady with what it carries, the other arm doing the running
  carry: (k, o) => ({ hy: -0.04, bend: o.lean ?? 10, twist: k * 8, head: -k * 4, aR: [o.up ?? 70, 24, o.el ?? 110], aL: oneArm(k, 34, 72, 10), ...legs(k, o.st ?? 44, 28, 30, 66) }),
  // an archer: the bow held forward and low in the left hand, the right arm driving
  bow: (k, o) => ({ hy: -0.06, bend: 20, twist: 16 + k * 8, head: -14, aL: [52, -6, 14], aR: k > 0 ? [48, 12, 92] : [-40, 12, 84], ...legs(k, 56, 36, 28, 80) }),
  // not a run but a long fast stride: upright, arms still, nothing hurried
  stride: (k, o) => ({ hy: 0, bend: o.lean ?? 4, twist: k * 6, aL: [-12 - k * 8, 10, 12], aR: [-12 + k * 8, 12, 14], ...legs(k, 40, 28, 8, 36) }),
  // low and even: one palm ahead, one at the waist, changing with each step
  taiji: (k, o) => ({ hy: -0.14, bend: 6, twist: k * 16, head: -k * 12, aL: k > 0 ? [70, -6, 36] : [16, 4, 92], aR: k > 0 ? [16, 4, 92] : [70, -6, 36], ...legs(k, 40, 26, 40, 56, 6) }),
  // open palms: one reaching ahead, one drawn back behind the hip
  palms: (k, o) => ({ hy: -0.12, bend: 24, twist: k * 20, head: -k * 14, aL: k > 0 ? [-44, 22, 28] : [66, 0, 30], aR: k > 0 ? [66, 0, 30] : [-44, 22, 28], ...legs(k, 56, 36, 32, 80) }),
  // two blades crossed low in front
  cross: (k, o) => ({ hy: -0.2, bend: 36, twist: k * 8, aL: [50 + k * 6, -20, 60], aR: [50 - k * 6, -20, 64], ...legs(k, 56, 36, 36, 84) }),
  // two blades held out and back, the body low between them
  blades: (k, o) => ({ hy: -0.16, bend: 30, twist: k * 12, aL: [-30 - k * 6, 48, 20], aR: [-30 + k * 6, 48, 20], ...legs(k, 60, 40, 28, 88) }),
  // prowling low, the chain hand swinging wide
  prowl: (k, o) => ({ hy: -0.36, bend: 48, twist: 10 + k * 8, head: -8, aR: [20 + k * 24, 46, 60], aL: [58, 24, 40], ...legs(k, 62, 30, 84, 92, 12) }),
  // one arm much heavier than the other: it hangs forward and the body leans after it
  lopsided: (k, o) => ({ hy: -0.1, bend: 18, lean: -7, twist: -10 + k * 6, aR: [22 + k * 8, 16, 22], aL: oneArm(k, 40, 80, 14), ...legs(k, 44, 28, 38, 60, 8) }),
  // a big fist leading, cocked by the ribs
  gauntlet: (k, o) => ({ hy: -0.08, bend: 22, twist: -14 + k * 10, aR: [34 + k * 10, 10, 104], aL: oneArm(k, 50, 90, 10), ...legs(k, 56, 36, 30, 80) }),
  // hands clasped behind the back, as an old master runs
  master: (k, o) => ({ hy: -0.04, bend: 12, twist: k * 5, aL: [-30, -14, 72], aR: [-30, -14, 72], ...legs(k, 36, 24, 30, 50, 4) }),
  // a cartoon dash: leaning back, elbows wide, knees coming up
  scamper: (k, o) => ({ hy: 0, bend: -8, twist: k * 12, head: -k * 6, ...legs(k, 64, 20, 70, 50), ...pump(k, 44, 104, 44) }),
  // a sprinter's drill: bolt upright, the knee driven to hip height
  highknee: (k, o) => ({ hy: 0.02, bend: 2, twist: k * 10, ...legs(k, 88, 10, 100, 30), ...pump(k, 74, 92, 8, 1) }),
  // chest out and chin up, straight arms swinging low
  proud: (k, o) => ({ hy: 0, bend: -6, twist: k * 16, head: -k * 10, ...legs(k, 56, 36, 20, 76), ...pump(k, 46, 16, 16, 1) }),
  // hands low and open at the sides
  lowhands: (k, o) => ({ hy: -0.03, bend: o.lean ?? 8, twist: k * 8, head: -k * 4, aL: [-6 - k * 18, 18, 30], aR: [-6 + k * 18, 18, 30], ...legs(k, o.st ?? 40, 26, 26, 56) }),
  // a sword point carried low ahead of the leading foot
  lowblade: (k, o) => ({ hy: -0.12, bend: 26, twist: 12 + k * 8, head: -10, aR: [14 + k * 6, 20, 28], aL: oneArm(k, 44, 80, 10), ...legs(k, 56, 36, 32, 80) }),
};
// every hero's run: [gait, its numbers]. rate: how fast the legs turn over (1 = the old run), bob: hip bounce in
// metres (0.05), sway: side rock in degrees (3), quiet: no footfalls or dust (those who float)
const RUN_OF = {
  kael: ['sprint', { lean: 28, amp: 62, rate: 1.1 }], nyra: ['samurai', { lean: 32 }], fenn: ['beast', {}], isolde: ['staff', { lean: 8, rate: 1.05 }],
  brakk: ['stomp', { lean: 16, rate: 0.85, bob: 0.07, sway: 6 }], pyra: ['carry', { up: 58, el: 70, lean: 16, rate: 1.05 }], gale: ['soar', { rate: 1.1, bob: 0.08, sway: 9 }],
  ashka: ['boxer', { lean: 26, st: 50, rate: 1.05 }], dyna: ['scamper', { bob: 0.09, rate: 1.15 }], vesper: ['ninja', { rate: 1.15, blade: true }],
  orin: ['float', { hy: 0.14, lean: 12, quiet: true, bob: 0.02, sway: 2, rate: 0.5 }], mira: ['samurai', { lean: 18, rate: 0.95, bob: 0.03 }], noct: ['shroud', { rate: 1.1, bob: 0.03 }],
  bando: ['lope', { rate: 0.8, bob: 0.09, sway: 5 }], aldric: ['shoulder', { lean: 14, rate: 0.85, bob: 0.06, sway: 5 }], sen: ['iai', { rate: 1.15, bob: 0.02 }],
  vega: ['float', { hy: 0.2, lean: 6, quiet: true, bob: 0.03, sway: 1, rate: 0.4 }], tessa: ['fencer', { rate: 1.1, bob: 0.04 }], jax: ['stroll', { rate: 0.85, bob: 0.04, sway: 4 }],
  ferra: ['shoulder', { lean: 20, st: 54, amp: 52, rate: 1.1 }], kiri: ['patter', { rate: 1.7, bob: 0.02, sway: 1 }], tarn: ['highknee', { rate: 1.25, bob: 0.09 }],
  maren: ['spear', { lean: 14, bob: 0.04 }], yara: ['bow', { rate: 1.1 }], brann: ['bear', { rate: 0.9, bob: 0.07, sway: 7 }],
  rook: ['cross', { rate: 1.2, bob: 0.03 }], sable: ['wings', { lean: 50, out: 30, rate: 1.3, bob: 0.02, sway: 2 }], dune: ['glide', { lean: 4, st: 30, rate: 1.1, bob: 0.01, sway: 1 }],
  moro: ['creep', { rate: 0.95, bob: 0.03, sway: 5 }], pell: ['marionette', { rate: 1.15, bob: 0.09, sway: 0 }], hollis: ['master', { rate: 1.2, bob: 0.03, sway: 4 }],
  kestra: ['dancer', { fan: true, st: 54, rate: 1.05, bob: 0.07 }], ivo: ['boxer', { lean: 8, st: 38, rate: 1.35, bob: 0.09, sway: 2 }], nami: ['drag', { rate: 0.9, bob: 0.05 }],
  lin: ['palms', { rate: 1.1, bob: 0.03 }], corvin: ['wings', { rate: 1.05, bob: 0.06, sway: 6 }], thorne: ['lowblade', { rate: 1, bob: 0.04 }],
  ume: ['lowhands', { rate: 1.2, bob: 0.06, sway: 4 }], tarek: ['prowl', { rate: 0.95, bob: 0.02, sway: 5 }], isa: ['carry', { up: 84, el: 96, st: 32, lean: 6, rate: 1.45, bob: 0.02 }],
  garo: ['stomp', { lean: 26, st: 48, amp: 22, rate: 0.9, bob: 0.06 }], mika: ['blades', { rate: 1.2, bob: 0.04 }], oda: ['carry', { up: 96, el: 80, lean: 6, st: 36, rate: 0.9, bob: 0.06, sway: 8 }],
  convergence: ['stride', { rate: 0.8, bob: 0.015, sway: 1 }], vex: ['gauntlet', { rate: 1.05 }], zara: ['carry', { up: 112, el: 126, lean: 4, rate: 1, bob: 0.07, sway: 5 }],
  coda: ['dancer', { st: 52, lean: -6, rate: 0.95, bob: 0.07 }], vesna: ['shoulder', { lean: 20, st: 56, amp: 30, rate: 1.15, bob: 0.03 }], apis: ['fencer', { st: 34, lean: 12, rate: 1.6, bob: 0.02 }],
  hex: ['shroud', { lean: 44, rate: 0.9, bob: 0.02, sway: 4 }], lux: ['spear', { lean: 6, rate: 1.05, bob: 0.06 }], fumi: ['piston', { rate: 1.3, bob: 0.07, sway: 2 }],
  slick: ['slide', { rate: 0.75, bob: 0.01, sway: 13 }], kova: ['beast', { hy: -0.4, lean: 60, head: -20, rate: 1.15 }], hart: ['spear', { lean: 22, rate: 1.15 }],
  elixa: ['carry', { up: 62, el: 100, st: 32, lean: 8, rate: 1.35, bob: 0.01, sway: 1 }], tor: ['shield', { rate: 0.9, bob: 0.06 }], opal: ['lowhands', { lean: 2, st: 34, rate: 1.1, bob: 0.03, sway: 2 }],
  taro: ['sumo', { rate: 1.1, bob: 0.01, sway: 7 }], rue: ['jog', { amp: 28, lean: 6, st: 40, rate: 1, bob: 0.04 }], mako: ['lopsided', { rate: 0.85, bob: 0.07, sway: 4 }],
  sora: ['skip', { rate: 1.05, bob: 0.12, sway: 4 }], ryo: ['taiji', { rate: 0.85, bob: 0.01, sway: 2 }], itsuki: ['proud', { rate: 1.1, bob: 0.05 }],
  itsuki2: ['float', { hy: 0.08, lean: 26, quiet: true, bob: 0.02, sway: 2, rate: 0.45 }],
};
export function runFor(hero) {
  const [gait, o] = RUN_OF[hero.id] || [hero.stance === 'heavy' ? 'shoulder' : hero.melee === 'claw' ? 'beast' : 'jog', {}];
  const run = [GAITS[gait](-1, o), GAITS[gait](1, o)];
  // under a long skirt the legs take shorter steps and the rear knee stays low: nobody strides in a kimono, and the back
  // of the skirt follows the thigh only (model.js hangSkirts), so a heel kicked high would come out through the cloth
  const long = LONG.includes(hero.look && hero.look.outfit);
  if (long) for (const p of run) for (const L of ['lL', 'lR']) { const v = p[L]; if (!v) continue; if (v[0] < 0) { v[0] = Math.max(v[0], -30); v[1] = Math.min(v[1], 34); } else { v[0] = Math.min(v[0], 50); v[1] = Math.min(v[1], 60); } }
  run.gait = gait; run.rate = (o.rate ?? 1) * (long ? 1.08 : 1); run.bob = o.bob ?? 0.05; run.sway = o.sway ?? 3; run.quiet = !!o.quiet;
  return run;
}
const LONG = ['robe', 'coat', 'dress', 'kimono'];
export const RUN_GAITS = Object.keys(GAITS);
export const winFor = (hero) => (['heavy', 'guard'].includes(hero.stance) || hero.melee === 'brawl' ? 'win3' : ['casual', 'caster'].includes(hero.stance) ? 'win2' : 'win');
// ───────── blows (round 28, Ray: "Different blows") ─────────
// Until now 65 heroes shared 15 combos, and the light ones threw the same straight thrust three times. A combo is now
// four blows picked for the hero from the library below (COMBO_OF), so no two heroes throw the same four.
// A blow is [wind-up pose, strike pose, tilt of the arc, extra]. Extra: spin (a full turn), far (reach, for thrown and
// cast blows), fast (a quicker snap), left (it leaves the left hand), react (how the struck fighter takes it).
Object.assign(POSES, {
  // a hook: the arm stays bent and the body turns it through
  hkw: { twist: 64, bend: 4, aR: [70, 80, 92], aL: [58, 14, 104], lL: [26, 30, 8], lR: [-22, 24, 8] },
  hks: { twist: -78, bend: 6, hy: -0.08, aR: [106, -26, 96], aL: [24, 24, 112], lL: [-18, 24, 8], lR: [38, 36, 8] },
  // a blow to the body, low and dug in
  bdw: { hy: -0.18, twist: 54, bend: 18, aR: [-24, 16, 104], aL: [56, 10, 110], lL: [30, 40, 8], lR: [-24, 36, 8] },
  bds: { hy: -0.24, twist: -56, bend: 26, aR: [52, -6, 74], aL: [22, 24, 112], lL: [-18, 30, 8], lR: [40, 48, 8] },
  // a backfist: the arm across the chest, then whipped out
  bfw: { twist: -58, bend: 6, aR: [72, -52, 112], aL: [30, 20, 100], lL: [-18, 24, 8], lR: [28, 30, 8] },
  bfs: { twist: 44, bend: -4, hy: -0.04, aR: [86, 44, 8], aL: [14, 30, 100], lL: [30, 30, 8], lR: [-18, 22, 8] },
  // a low kick at the shin
  lkw: { twist: 40, bend: -4, aL: [50, 16, 104], aR: [30, 30, 104], lL: [6, 22, 8], lR: [-34, 70, 8] },
  lks: { twist: -56, bend: -8, lean: 10, hy: -0.06, aL: [30, 40, 80], aR: [-10, 50, 70], lL: [-4, 26, 8], lR: [52, 14, 26] },
  // a side kick: the knee chambered, then the heel driven out with the body leaning away
  skw: { twist: 60, bend: -4, hy: 0.02, aL: [50, 20, 100], aR: [40, 30, 100], lL: [0, 12, 8], lR: [70, 112, 20] },
  sks: { twist: -84, lean: -22, bend: -6, aL: [20, 50, 70], aR: [60, 30, 30], lL: [-4, 14, 8], lR: [84, 2, 40] },
  // a knee: both hands take the head and pull it down onto it
  knw: { hy: -0.04, bend: 8, aL: [104, 12, 44], aR: [104, 12, 44], lL: [10, 16, 8], lR: [-30, 40, 8] },
  kns: { hy: 0.08, bend: 22, aL: [56, 14, 104], aR: [56, 14, 104], lL: [-8, 10, 8], lR: [98, 118, 0] },
  // the heel of the palm, rising under the chin
  phw: { hy: -0.18, twist: 52, bend: 12, aR: [-14, 12, 116], aL: [52, 8, 100], lL: [30, 40, 8], lR: [-26, 36, 8] },
  phs: { hy: 0.04, twist: -42, bend: -10, aR: [116, -4, 18], aL: [10, 26, 100], lL: [-14, 16, 8], lR: [30, 24, 8] },
  // a knife-hand chop, down and across
  chw: { twist: 44, bend: -6, aR: [152, 24, 96], aL: [54, 10, 96], lL: [24, 28, 8], lR: [-22, 24, 8] },
  chs: { twist: -46, bend: 14, hy: -0.1, aR: [44, -34, 16], aL: [10, 28, 96], lL: [-16, 24, 8], lR: [38, 36, 8] },
  // a finger thrust at a low point, the other hand drawn back to the hip
  fnw: { hy: -0.14, twist: 62, bend: 6, aR: [8, 8, 132], aL: [70, -6, 30], lL: [30, 36, 8], lR: [-26, 32, 8] },
  fns: { hy: -0.18, twist: -62, bend: 10, aR: [74, -8, 0], aL: [-34, 22, 96], lL: [-22, 28, 8], lR: [46, 44, 8] },
  // (round 31: a thrust's strike is nearly square-on (twist -14) with the arm turned so the blade lies along the line to the
  // target (tR). Measured before: the point ended 1.06 m to the left of the target and 0.47 m forward. From the side-on fight
  // camera that cannot be seen, which is why it stood since round 28)
  // a stab from the hip. The blade lies across the hand, so it points forward only while the hand is low: forward
  // angle plus 0.86 of the elbow is near 0 in both poses
  tsw: { hy: -0.1, twist: 54, bend: 4, aR: [-42, 12, 44], aL: [62, -4, 36], lL: [30, 34, 8], lR: [-26, 30, 8] },
  tss: { hy: -0.22, twist: -14, tR: 24, bend: 14, aR: [22, -8, 0], aL: [-40, 30, 64], lL: [-28, 24, 8], lR: [58, 56, 8] },
  // the same stab with the whole body thrown after it
  lgs: { hy: -0.32, twist: -14, tR: 24, bend: 22, aR: [30, -8, 0], aL: [-56, 34, 30], lL: [-40, 14, 8], lR: [70, 74, 8] },
  // a rising cut from the right hip to the left shoulder
  rcw: { twist: 52, bend: 10, hy: -0.12, aR: [-4, 52, 22], aL: [40, 10, 90], lL: [26, 34, 8], lR: [-24, 30, 8] },
  rcs: { twist: -44, bend: -8, hy: 0.04, aR: [146, -36, 24], aL: [0, 40, 60], lL: [-18, 22, 8], lR: [34, 30, 8] },
  // the hilt punched forward, the blade back over the shoulder
  pbw: { twist: 34, hy: -0.04, aR: [36, 22, 124], aL: [50, 10, 100], lL: [22, 28, 8], lR: [-20, 24, 8] },
  pbs: { twist: -40, hy: -0.1, bend: 10, aR: [78, -4, 112], aL: [10, 26, 100], lL: [-16, 24, 8], lR: [36, 36, 8] },
  // a shield driven forward off the left arm
  bsw: { hy: -0.12, twist: -44, bend: 10, aL: [44, -12, 124], aR: [20, 24, 80], lL: [-20, 28, 10], lR: [26, 32, 10] },
  bss: { hy: -0.16, twist: 36, bend: 14, aL: [86, -12, 36], aR: [-10, 30, 80], lL: [38, 40, 10], lR: [-24, 28, 10] },
  // a spear thrust from a deep crouch, at the legs
  // (round 28b: the hand stays at the hip in both, or the shaft stands up instead of pointing at the target)
  plw: { twist: 62, hy: -0.28, bend: 16, aR: [-40, 16, 50], aL: [50, -22, 62], lL: [40, 56, 8], lR: [-34, 50, 8] },
  pls2: { twist: -14, tR: 21, hy: -0.4, bend: 24, aR: [14, -10, 0], aL: [72, -22, 18], lL: [-30, 34, 8], lR: [60, 74, 8] },
  // a spear thrust at the chest with the shaft level: the hand at the hip, the lead hand guiding
  ptw: { twist: 60, hy: -0.1, bend: 4, aR: [-46, 14, 48], aL: [58, -16, 40], lL: [34, 34, 8], lR: [-30, 34, 8] },
  pts: { twist: -14, tR: 21, hy: -0.2, bend: 12, aR: [24, -8, 0], aL: [70, -20, 30], lL: [-28, 26, 8], lR: [56, 52, 8] },
  // a cut at the shins from a deep crouch, the blade level and low
  lcw: { hy: -0.26, twist: 56, bend: 18, aR: [-20, 50, 16], aL: [40, 10, 90], lL: [34, 50, 8], lR: [-28, 44, 8] },
  lcs: { hy: -0.42, twist: -66, bend: 26, aR: [8, -44, 0], aL: [-10, 40, 60], lL: [-26, 40, 8], lR: [56, 78, 8] },
  // round 29: a leaping cut. Off the floor with the weapon overhead, then down with the whole body. A floor-length cloak
  // cannot crouch (it sinks into a heap), but it can leave the ground
  lpw: { hy: 0.34, bend: -16, twist: 24, aR: [172, 10, 24], aL: [60, 30, 60], lL: [34, 76, 6], lR: [-6, 64, 6] },
  lps: { hy: 0.24, pitch: 26, bend: 18, twist: -34, aR: [44, -20, 6], aL: [-30, 40, 50], lL: [-16, 50, 8], lR: [-40, 70, 8] },      // still in the air at the hit: landed, it read as any other down-cut
  ats: { hy: 0.3, pitch: 14, bend: 12, twist: -40, aR: [64, -12, 4], aL: [-30, 30, 70], lL: [10, 70, 6], lR: [-30, 80, 6] },          // a throw from the top of a jump
  // an overhead throw: the arm cocked behind the head, then whipped forward and down. The body stays up (the sky-chop `sls`
  // folds to the knees, which read as a stumble on a robe)
  tdw: { hy: 0.04, bend: -14, twist: 40, aR: [164, 16, 74], aL: [70, 6, 20], lL: [20, 16, 8], lR: [-22, 26, 8] },
  tds: { hy: -0.08, bend: 18, twist: -44, aR: [58, -12, 4], aL: [-30, 30, 70], lL: [-18, 22, 8], lR: [34, 34, 8] },
  // round 31, guns and the bow. Fanning the hammer: the gun held at the hip, the left hand slapping across it
  hfw: { twist: 22, hy: -0.1, bend: 8, aR: [8, 12, 96], aL: [34, -24, 112], lL: [28, 30, 10], lR: [-26, 28, 10] },
  hfs: { twist: -8, hy: -0.16, bend: 14, aR: [12, 8, 90], aL: [62, -44, 96], lL: [32, 36, 10], lR: [-30, 32, 10] },
  // the arrow let go: the string hand flicks back past the ear
  bwl: { hy: -0.04, twist: 66, bend: 0, head: -52, aL: [90, -4, 4], aR: [70, 64, 70], lL: [22, 16, 12], lR: [-18, 20, 12] },
  // a level cut at the waist (the quick-draw's first)
  lvs: { hy: -0.16, twist: -64, bend: 10, aR: [18, -46, 0], aL: [-20, 30, 60], lL: [-22, 28, 10], lR: [46, 44, 10] },
});
// the same pose thrown from the other side: left and right limbs change places and the body turns the other way
const mirror = (p) => { const o = Object.assign({}, p); [o.aL, o.aR] = [p.aR, p.aL]; [o.lL, o.lR] = [p.lR, p.lL]; for (const k of ['twist', 'lean', 'head']) if (p[k] !== undefined) o[k] = -p[k]; for (const k of ['aL', 'aR', 'lL', 'lR']) if (o[k] === undefined) delete o[k]; return o; };
for (const [name, from] of [['hkL', 'hk'], ['thL', 'th'], ['s1L', 's1'], ['bdL', 'bd'], ['upL', 'up']]) { POSES[name + 'w'] = mirror(POSES[from + 'w']); POSES[name + 's'] = mirror(POSES[from + 's']); }
const DOWN = { react: 'hurtDown' }, UPR = { react: 'hurtUp' };
export const BLOWS = {
  // bare hands
  jab: ['a1w', 'a1s', 0.2], cross: ['a2w', 'a2s', -0.2], hook: ['hkw', 'hks', 0.7], hookL: ['hkLw', 'hkLs', -0.7], body: ['bdw', 'bds', 0.1, { react: 'hurt2' }], bodyL: ['bdLw', 'bdLs', -0.1, { react: 'hurt2' }],
  upper: ['upw', 'ups', 1.5, UPR], backfist: ['bfw', 'bfs', 0.6], elbow: ['elw', 'els', -0.3], haymaker: ['hmw', 'hms', 0.6], haymakerL: ['hlw', 'hls', -0.6],
  headbutt: ['hbw', 'hbs', 1.4, { react: 'hurt' }], smash: ['a4w', 'a4s', 1.45, DOWN], palms: ['pmw', 'pms', 0, { react: 'hurt' }], palmheel: ['phw', 'phs', 1.4, UPR], chop: ['chw', 'chs', 0.95],
  finger: ['fnw', 'fns', 0, { react: 'hurt2', fast: 1 }], claws: ['xw', 'xs', 0], shoulder: ['brace', 'shc', 0.1, { react: 'hurt' }], bash: ['bsw', 'bss', 0.1, { react: 'hurt' }],
  bashup: ['upLw', 'upLs', -1.5, UPR], spinback: ['bfw', 'spn', 0.1, { spin: 1 }], liftpalms: ['pmw', 'rpm', 1.4, UPR], pounce: ['flipw', 'pnc', 0.3, DOWN],
  // legs
  frontkick: ['a3w', 'a3s', 1.2, { react: 'hurt2' }], frontkickL: ['k2w', 'k2s', -1.2, { react: 'hurt2' }], lowkick: ['lkw', 'lks', 0.3, { react: 'hurt2' }], sidekick: ['skw', 'sks', 0.1, { react: 'hurt' }],
  knee: ['knw', 'kns', 1.4, { react: 'hurt2' }], spinkick: ['rkw', 'rks', 0.1, { spin: 1 }], axe: ['akw', 'aks', 1.5, DOWN], stamp: ['stw', 'sts', 1.4, DOWN], flykick: ['flipw', 'fkick', 0.2, { react: 'hurt' }], sweep: ['sww', 'sws', 0.2, { react: 'hurt2' }],
  // a blade or a shaft
  cutdown: ['s1w', 's1s', 0.9], cutup: ['s2w', 's2s', -0.9], flat: ['s3w', 's3s', 0.12], riser: ['rcw', 'rcs', -1.1, UPR], stab: ['tsw', 'tss', 0, { react: 'hurt2', fast: 1 }], lunge: ['tsw', 'lgs', 0, { react: 'hurt', far: 0.6 }],
  cleave: ['a4w', 'a4s', 1.45, DOWN], wide: ['hsw', 'hss', 0.1], whirl: ['hsw', 'spn', 0.05, { spin: 1 }], pommel: ['pbw', 'pbs', 0.2, { react: 'hurt' }], leftcut: ['s1Lw', 's1Ls', -0.9],
  draw: ['iaw', 'lvs', 0.1, { fast: 1 }], draw2: ['iaw', 'lcs', -0.2, { fast: 1, react: 'hurt2' }], drawfar: ['iaw', 'ias', 0.05, { fast: 1, far: 1.5 }], risecut: ['s2w', 'rsl', -1.2, { spin: 1, react: 'hurtUp' }],
  slam: ['slw', 'sls', 1.4, DOWN], ground: ['gdw', 'gds', 1.5, DOWN], thrust: ['ptw', 'pts', 0, { react: 'hurt' }], lowthrust: ['plw', 'pls2', 0.05, { react: 'hurt2' }], lowcut: ['lcw', 'lcs', 0.1, { react: 'hurt2' }], leapcut: ['lpw', 'lps', 1.45, DOWN],
  // thrown, shot and cast: these reach
  shoot: ['gnw', 'gns', 0, { far: 4 }], shootL: ['gnw', 'g2s', 0, { far: 4, left: 1 }], fanfire: ['hfw', 'hfs', 0, { far: 5, fan: 1 }], bowshot: ['bowdraw', 'bwl', 0, { far: 3.5, left: 1, proj: 'arrow', react: 'hurt' }], throw: ['thw', 'ths', 0, { far: 3.5 }], throwL: ['thLw', 'thLs', 0, { far: 3.5, left: 1 }], throwfar: ['hsw', 'hss', 0.1, { far: 4 }],
  throwdown: ['tdw', 'tds', 1.3, { far: 3.5, react: 'hurtDown' }], spinthrow: ['thw', 'spn', 0.05, { far: 3.5, spin: 1 }], throwlob: ['bdw', 'phs', 1.3, { far: 3.5, react: 'hurtUp' }], airthrow: ['lpw', 'ats', 1.2, { far: 3.5, react: 'hurtDown' }],
  cast1: ['a1w', 'a1s', 0, { far: 1.5 }], cast2: ['a2w', 'a2s', 0, { far: 1.5, left: 1 }], castpalm: ['pmw', 'pms', 0, { far: 2 }], castburst: ['exw', 'exs', 0, { far: 2 }], castup: ['slw', 'sls', 1.4, { far: 2, react: 'hurtDown' }],
  castsweep: ['smw', 'sms', 0.3, { far: 2 }], castpoint: ['grs', 'ult3', 0, { far: 2 }], castpull: ['grw', 'grs', 0, { far: 2, react: 'hurt2' }],
  caststamp: ['stw', 'sts', 1.4, { far: 2, react: 'hurtDown' }], castraise: ['charge', 'cuw', 1.4, { far: 2, react: 'hurtUp' }],
};
// every hero's four blows. Check: `__sw.comboCheck()` lists any two heroes with the same four
const COMBO_OF = {
  // bare fists
  kael: ['jab', 'body', 'hook', 'upper'], dyna: ['jab', 'backfist', 'frontkick', 'smash'], bando: ['jab', 'upper', 'haymaker', 'smash'], rook: ['elbow', 'backfist', 'lowkick', 'spinkick'],
  ivo: ['jab', 'body', 'hookL', 'axe'], vex: ['body', 'upper', 'sidekick', 'smash'], slick: ['backfist', 'lowkick', 'headbutt', 'stamp'], rue: ['cross', 'hookL', 'knee', 'upper'],
  // open hands
  gale: ['palmheel', 'chop', 'sidekick', 'palms'], hollis: ['chop', 'liftpalms', 'spinback', 'stamp'], lin: ['finger', 'chop', 'sweep', 'palmheel'], oda: ['palmheel', 'backfist', 'headbutt', 'palms'],
  taro: ['palms', 'palmheel', 'shoulder', 'stamp'], ryo: ['chop', 'palms', 'lowkick', 'palmheel'], itsuki: ['jab', 'palmheel', 'frontkick', 'palms'], itsuki2: ['palmheel', 'elbow', 'spinkick', 'palms'],
  // brawlers
  brakk: ['haymaker', 'body', 'upper', 'smash'], ashka: ['hook', 'bodyL', 'knee', 'haymaker'], brann: ['claws', 'haymakerL', 'stamp', 'smash'], dune: ['backfist', 'upper', 'knee', 'smash'],
  fumi: ['body', 'knee', 'upper', 'palms'], tor: ['bash', 'frontkick', 'bashup', 'shoulder'],
  // casters
  pyra: ['castraise', 'cast1', 'spinkick', 'castburst'], vega: ['thrust', 'castraise', 'whirl', 'castpalm'], moro: ['castsweep', 'castraise', 'castpull', 'caststamp'], pell: ['castpull', 'caststamp', 'cast2', 'castraise'],
  ume: ['castpalm', 'castraise', 'castsweep', 'castburst'], opal: ['caststamp', 'castpalm', 'castpoint', 'castraise'],
  // swords and what is held like one
  nyra: ['cutdown', 'lowcut', 'riser', 'cleave'], vesper: ['stab', 'lowkick', 'cutup', 'risecut'], mira: ['cutup', 'lowcut', 'stab', 'whirl'], noct: ['stab', 'whirl', 'riser', 'cleave'],
  tessa: ['riser', 'lowcut', 'frontkick', 'lunge'], ferra: ['wide', 'frontkick', 'riser', 'ground'], corvin: ['flat', 'frontkick', 'whirl', 'leapcut'], thorne: ['wide', 'cutdown', 'frontkick', 'cleave'],
  isa: ['cutup', 'stab', 'slam', 'riser'], convergence: ['lowcut', 'stab', 'whirl', 'cleave'], apis: ['stab', 'lunge', 'lowkick', 'riser'],
  // spears and staffs
  isolde: ['lowthrust', 'riser', 'whirl', 'slam'], orin: ['cutup', 'thrust', 'frontkick', 'slam'], maren: ['thrust', 'lowthrust', 'wide', 'slam'], lux: ['lowthrust', 'thrust', 'cutup', 'whirl'], hart: ['lowthrust', 'wide', 'thrust', 'cleave'],
  // sweeping weapons: fan, chain, ribbon, kite, paper
  kiri: ['chop', 'wide', 'sidekick', 'whirl'], kestra: ['flat', 'lowcut', 'spinkick', 'whirl'], tarek: ['slam', 'wide', 'lowkick', 'whirl'], coda: ['cutup', 'lowcut', 'risecut', 'whirl'], sora: ['wide', 'frontkick', 'slam', 'whirl'],
  // great weapons
  aldric: ['cleave', 'wide', 'whirl', 'ground'], nami: ['wide', 'riser', 'cleave', 'whirl'], garo: ['wide', 'whirl', 'shoulder', 'ground'], vesna: ['riser', 'lowcut', 'wide', 'whirl'], mako: ['cleave', 'wide', 'upper', 'ground'],
  // thrown things
  zara: ['throw', 'throwL', 'frontkick', 'throwfar'], hex: ['throw', 'sidekick', 'airthrow', 'throwfar'], elixa: ['throwlob', 'sidekick', 'throwdown', 'castburst'],
  // claws, kicks, twin blades, the quick-draw and the gun
  fenn: ['haymaker', 'lowkick', 'pounce', 'claws'], kova: ['claws', 'lowkick', 'haymaker', 'flykick'], tarn: ['frontkick', 'lowkick', 'spinkick', 'axe'], yara: ['bowshot', 'sidekick', 'knee', 'flykick'],
  sable: ['leftcut', 'lowcut', 'claws', 'whirl'], mika: ['leftcut', 'stab', 'spinkick', 'claws'], sen: ['draw', 'cutup', 'draw2', 'drawfar'], jax: ['shoot', 'pommel', 'frontkick', 'fanfire'],
};
// a hero's combo as blows; a hero without an entry keeps their style's four
export function comboFor(hero, bladed) {
  const names = COMBO_OF[hero.id];
  if (!names) return STYLES[hero.melee] || STYLES[bladed ? 'sword' : 'fist'];
  const list = names.map((n) => BLOWS[n]); list.names = names; return list;
}
export const comboNames = (id) => COMBO_OF[id] || null;
// by fighting style: [the pose a rush travels in, the pose it arrives in]; [crouch, rise]; [gather, burst] for a blast around the body
export const RUSHM = { sword: ['lowrun', 'ias'], iai: ['lowrun', 'ias'], great: ['drg', 'hss'], hammer: ['drg', 'a4s'], twin: ['xw', 'xs'], spear: ['spc', 'sps'], kick: ['fkick', 'a3s'], palm: ['coil', 'pms'], caster: ['gld', 'pms'], brawl: ['shc', 'hbs'], fist: ['dash', 'a1s'], claw: ['pnc', 'xs'], gun: ['sld', 'a3s'], throw: ['dash', 'a1s'], sweep: ['drg', 'spn'] };
export const RISEM = { sword: ['s2w', 'rsl'], iai: ['iaw', 'rsl'], great: ['upw', 'up2'], hammer: ['upw', 'up2'], twin: ['xw', 'rsl'], spear: ['spw', 'up2'], kick: ['flipw', 'flip'], palm: ['pmw', 'rpm'], caster: ['exw', 'castUp'], brawl: ['upw', 'ups'], fist: ['upw', 'ups'], claw: ['flipw', 'up2'], gun: ['flipw', 'flip'], throw: ['upw', 'ups'], sweep: ['s2w', 'rsl'] };
export const AREAM = { sword: ['hsw', 'spn'], iai: ['iaw', 'spn'], great: ['a4w', 'gds'], hammer: ['a4w', 'gds'], twin: ['xw', 'spn'], spear: ['slw', 'gds'], kick: ['stw', 'sts'], palm: ['exw', 'exs'], caster: ['cuw', 'exs'], brawl: ['a4w', 'a4s'], fist: ['gdw', 'gds'], claw: ['exw', 'xs'], gun: ['gnw', 'spn'], throw: ['exw', 'exs'], sweep: ['hsw', 'spn'] };
// the four hits of J J J J for each way of fighting: [wind-up pose, strike pose, tilt of the arc, extra]
// extra: spin (a full turn), far (the hit reaches: guns, thrown things, bursts), fast (a quicker snap)
export const STYLES = {
  fist: [['a1w', 'a1s', 0.2], ['a2w', 'a2s', -0.2], ['hmw', 'hms', 0.1], ['a4w', 'a4s', 1.45]],
  kick: [['a3w', 'a3s', 1.2], ['k2w', 'k2s', -1.2], ['rkw', 'rks', 0.1, { spin: 1 }], ['akw', 'aks', 1.5]],
  palm: [['a1w', 'a1s', 0.2], ['elw', 'els', -0.3], ['a2w', 'a2s', 0.2], ['pmw', 'pms', 0]],
  brawl: [['hmw', 'hms', 0.2], ['hlw', 'hls', -0.2], ['hbw', 'hbs', 1.4], ['a4w', 'a4s', 1.45]],
  claw: [['hmw', 'hms', 0.5], ['hlw', 'hls', -0.5], ['xw', 'xs', 0], ['upw', 'ups', 1.5]],
  sword: [['s1w', 's1s', 0.9], ['s2w', 's2s', -0.9], ['s3w', 's3s', 0.12], ['a4w', 'a4s', 1.45]],
  iai: [['iaw', 'ias', 0.1, { fast: 1 }], ['s2w', 's2s', -0.9, { fast: 1 }], ['iaw', 'ias', -0.25, { fast: 1 }], ['iaw', 'ias', 0.05, { fast: 1, far: 1.5 }]],
  great: [['a4w', 'a4s', 1.45], ['hsw', 'hss', 0.1], ['hsw', 'spn', 0.05, { spin: 1 }], ['gdw', 'gds', 1.5]],
  twin: [['a1w', 'a1s', 0.4], ['a2w', 'a2s', -0.4], ['xw', 'xs', 0], ['xw', 'spn', 0.1, { spin: 1 }]],
  spear: [['spw', 'sps', 0], ['spw', 'sps', 0.15], ['hsw', 'hss', 0.1], ['a4w', 'a4s', 1.45]],
  hammer: [['a4w', 'a4s', 1.45], ['hsw', 'hss', 0.1], ['upw', 'ups', 1.5], ['gdw', 'gds', 1.5]],
  gun: [['gnw', 'gns', 0, { far: 4 }], ['gnw', 'g2s', 0, { far: 4 }], ['a3w', 'a3s', 1.2], ['gnw', 'gns', 0, { far: 5 }]],
  sweep: [['hsw', 'hss', 0.15], ['s2w', 's2s', -0.9], ['s1w', 's1s', 0.9], ['hsw', 'spn', 0.05, { spin: 1 }]],
  caster: [['a1w', 'a1s', 0, { far: 1.5 }], ['a2w', 'a2s', 0, { far: 1.5 }], ['pmw', 'pms', 0, { far: 2 }], ['exw', 'exs', 0, { far: 2 }]],
  throw: [['thw', 'ths', 0, { far: 3.5 }], ['a2w', 'a2s', 0], ['thw', 'ths', 0, { far: 3.5 }], ['hsw', 'hss', 0.1, { far: 4 }]],
};
// a move: [time in seconds, pose, how fast the body goes to it]. The game plays one while a skill is cast.
export const MOVES = {
  m_shot: [[0, 'thw', 26], [0.11, 'ths', 44], [0.3, 'idle', 10]],
  m_airshot: [[0, 'thw', 34], [0.07, 'ths', 44]],
  m_rush: [[0, 'coil', 34], [0.07, 'dash', 44]],
  m_palm: [[0, 'pmw', 36], [0.1, 'pms', 54]],
  m_dive: [[0, 'dvw', 30], [0.05, 'dvs', 40]],
  m_strike: [[0, 'slw', 22], [0.36, 'sls', 46]],
  m_pillar: [[0, 'gdw', 28], [0.12, 'gds', 52]],
  m_wave: [[0, 'rhw', 30], [0.12, 'rhs', 22], [0.36, 'rhe', 26]],
  m_slashwave: [[0, 's3w', 32], [0.12, 's3s', 54]],
  m_beam: [[0, 'bmw', 22], [0.18, 'pms', 54]],
  m_area: [[0, 'exw', 26], [0.18, 'exs', 54]],
  m_field: [[0, 'gdw', 28], [0.14, 'gds', 46], [0.32, 'flex', 14]],
  m_summon: [[0, 'smw', 28], [0.1, 'sms', 44]],
  m_hold: [[0, 'grw', 26], [0.34, 'grs', 54]],
  m_pull: [[0, 'thw', 32], [0.13, 'ths', 46], [0.33, 'pls', 44]],
  m_buff: [[0, 'exw', 20], [0.2, 'flex', 44]],
  m_ult: [[0, 'exw', 12], [0.5, 'flex', 12], [0.95, 'ult3', 30], [1.25, 'slw', 12], [3.5, 'sls', 40]],
};
// the pose a blow carries on to after it lands: the strike pushed a quarter further along the way it came from the
// wind-up (body turn, lean and the arms; elbows never bend backwards; a spin or a flip is left as it is)
export const follow = (w, s, k = 0.25) => {
  const o = Object.assign({}, s);
  for (const key of ['twist', 'bend', 'lean', 'head']) if (s[key] !== undefined || w[key] !== undefined) o[key] = (s[key] || 0) + ((s[key] || 0) - (w[key] || 0)) * k;
  o.hy = (s.hy || 0) - 0.03;
  for (const key of ['aL', 'aR']) { const a = s[key], b = w[key]; if (!a) continue; const d = b ? [a[0] - b[0], a[1] - b[1], a[2] - b[2]] : [0, 0, 0]; o[key] = [a[0] + d[0] * k, a[1] + d[1] * k * 0.5, Math.max(0, a[2] + d[2] * k * 0.5)]; }
  return o;
};
export const blend = (a, b, k) => { const o = {}; for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[key] ?? (Array.isArray(b[key]) ? [0, 0, 0] : 0), y = b[key] ?? (Array.isArray(a[key]) ? [0, 0, 0] : 0); o[key] = Array.isArray(x) ? x.map((v, i) => v + ((y[i] || 0) - v) * k) : x + (y - x) * k; } return o; };
