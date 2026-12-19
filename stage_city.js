// stage_city.js: the Lantern Quarter, shop streets under a clock tower.
// The fight circle is 27 m: a paved square 17 m across, a main street along x and a cross street along z (the north
// arm closed by the clock tower), four blocks of four buildings each, two to five storeys. A canal rings the quarter;
// the city beyond it is scenery. S is the StageWorld (stages.js); the shapes come from stagekit.js.
import * as THREE from 'three';
import { clouds, hills, PAL, lin, mul, mix, tree, lantern, bunting, glyph, groundCanvas, speckle, toonMat } from './stagekit.js';

const H = Math.PI / 2, HILL = [lin('#8f9c8a'), lin('#a3b1c6')];
// six looks; a building takes one by its place
const LOOKS = [
  { wall: PAL.brick, trim: PAL.stoneLt, trimDk: PAL.stone, stone: PAL.stoneDk, tile: PAL.tileSlate, accent: PAL.teal, awning: PAL.red, sign: PAL.navy, piers: true, shutters: true, roof: 'gable' },
  { wall: PAL.plasterWarm, trim: PAL.timber, trimDk: PAL.timberDk, stone: PAL.stone, tile: PAL.tileTeal, accent: PAL.red, awning: PAL.teal, sign: PAL.red, piers: true, shutters: true, roof: 'gable', frame: PAL.timberDk },
  { wall: PAL.brickTan, trim: PAL.cream, trimDk: PAL.stoneLt, stone: PAL.stone, tile: PAL.tileRust, accent: PAL.navy, awning: PAL.gold, sign: lin('#3d6b4a'), piers: true, shutters: false, roof: 'flat' },
  { wall: PAL.plasterBlue, trim: PAL.white, trimDk: PAL.stoneLt, stone: PAL.stoneDk, tile: PAL.tilePlum, accent: lin('#7a3e7d'), awning: lin('#7a3e7d'), sign: PAL.tilePlum, piers: false, shutters: true, roof: 'gable' },
  { wall: PAL.plasterRose, trim: PAL.stoneLt, trimDk: PAL.stone, stone: PAL.stone, tile: PAL.tileSlate, accent: PAL.teal, awning: PAL.navy, sign: PAL.teal, piers: true, shutters: true, roof: 'flat' },
  { wall: PAL.stoneLt, trim: PAL.stone, trimDk: PAL.stoneDk, stone: PAL.stoneDk, tile: PAL.tileRust, accent: PAL.red, awning: PAL.red, sign: PAL.timberDk, piers: true, shutters: false, roof: 'gable' },
];
// the four buildings of a block, for the block in the +x +z corner; the others are its mirror images
const BLOCK = [
  { x: 13.5, z: 7, nx: 3, nz: 2, face: 'street' }, { x: 7, z: 15.5, nx: 3, nz: 2, face: 'cross' },
  { x: 16, z: 15, nx: 3, nz: 2, face: 'street' }, { x: 22.5, z: 7, nx: 2, nz: 2, face: 'street' },
];
const LEVELS = { '1,1': [4, 3, 5, 3], '1,-1': [3, 4, 4, 2], '-1,1': [3, 2, 4, 3], '-1,-1': [4, 3, 3, 2] };
const ngon = (n, r, cx = 0, cy = 0, turn = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * 6.2832 + turn) * r, cy + Math.sin(i / n * 6.2832 + turn) * r]);
// a quarter of a square roof: the base a x a at y0 narrowing to b x b at y1, in the corner (sx, sz) of the middle
function quarter(k, sx, sz, a, b, y0, y1, col) {
  const B = [[0, y0, 0], [sx * a, y0, 0], [sx * a, y0, sz * a], [0, y0, sz * a]], T = [[0, y1, 0], [sx * b, y1, 0], [sx * b, y1, sz * b], [0, y1, sz * b]];
  const F = [[B[0], B[1], B[2], B[3]], [T[3], T[2], T[1], T[0]], [B[1], T[1], T[2], B[2]], [B[2], T[2], T[3], B[3]], [B[0], T[0], T[1], B[1]], [B[3], T[3], T[0], B[0]]];
  // seen from outside, a mirrored quarter turns the other way
  k.solid(sx * sz < 0 ? F.map((f) => f.slice().reverse()) : F, (f) => (f < 2 ? mul(col, 0.8) : col));
}

export function build(S) {
  const r = S.rand;
  S.sky = { bg: 0x9fb8d8, fog: 0xc0cad9, sun: 0xffd9a8, sunPos: [-20, 50, 15], far: 0x8f8a7c };
  S.testSpot = { a: [13.5, 0, -1], b: [13.5, 0, 2.3] };
  S.ultR = 17;

  let n = 0;
  for (const sx of [1, -1]) for (const sz of [1, -1]) BLOCK.forEach((d, i) => {
    const L = LOOKS[(n * 5 + i * 2 + (sx > 0 ? 0 : 3)) % LOOKS.length]; n++;
    const levels = LEVELS[sx + ',' + sz][i], yaw = d.face === 'street' ? (sz > 0 ? Math.PI : 0) : sx > 0 ? -H : H;
    const P = Object.assign({}, L, { ridge: PAL.timberDk, gable: L.wall, timber: L.trim, litChance: 0.42, roofFlat: mul(L.stone, 0.8), door: [PAL.navy, PAL.red, PAL.teal, PAL.timberDk][n % 4], shopwood: n % 2 ? PAL.timberDk : PAL.wood });
    const door = (n + i) % d.nx, hang = (n * 2 + 1) % d.nx, tall = levels >= 4;
    S.building({
      x: sx * d.x, z: sz * d.z, yaw, nx: d.nx, nz: d.nz, levels, style: 'city', P,
      roof: { kind: L.roof, rise: 1.9, over: 0.45, gable: 0.3 },
      feat: (ix, iz, lv, dd, rr) => {
        if (lv === 0) { if (dd === 3) return ix === door ? 'door' : 'shop'; if (dd === 2) return rr() < 0.5 ? 'blank' : 'window'; return rr() < 0.45 ? 'shop' : rr() < 0.5 ? 'door' : 'window'; }
        if (dd === 3) return (ix + lv) % 3 === 1 ? 'balcony' : (ix + lv) % 3 === 2 ? 'bay' : 'windows2';
        if (dd === 2) return rr() < 0.55 ? 'window' : 'blank';
        return rr() < 0.7 ? 'windows2' : 'window';
      },
      extra: (k, ix, iz, lv, c, out) => {
        const cx = (ix - (d.nx - 1) / 2) * 3, zf = d.nz * 1.5;
        // a hanging signboard over the pavement, a tall cloth banner, plants by the door, a chimney
        const y0 = lv * 3;
        if (lv === 1 && iz === d.nz - 1 && ix === hang) {
          k.box(cx + 1.2, y0 + 2.2, zf + 0.5, 0.07, 0.07, 1.0, PAL.iron); k.box(cx + 1.2, y0 + 1.5, zf + 0.62, 0.1, 1.1, 0.8, P.sign); k.box(cx + 1.2, y0 + 1.5, zf + 0.62, 0.06, 1.24, 0.94, PAL.gold);
          for (const s of [-1, 1]) { k.pushAt(cx + 1.2, 0, zf + 0.62, s * H); for (let j = 0; j < 2; j++) glyph(k, 0, y0 + 1.75 - j * 0.5, 0.06, 0.36, r, PAL.cream); k.pop(); }
        }
        if (tall && lv === 2 && iz === d.nz - 1 && ix === (hang + 1) % d.nx) { const col = PAL.cloth[(n + ix) % 5]; k.box(cx - 1.38, y0 + 1.0, zf + 0.2, 0.5, 4.6, 0.04, col); k.box(cx - 1.38, y0 + 3.34, zf + 0.2, 0.62, 0.08, 0.08, PAL.timberDk); for (let j = 0; j < 4; j++) glyph(k, cx - 1.38, y0 + 2.6 - j * 0.85, zf + 0.23, 0.34, r, PAL.cream); }
        if (lv === 0 && iz === d.nz - 1 && ix === door) for (const s of [-1, 1]) { k.cyl(cx + s * 1.05, 0, zf + 0.45, 0.2, 0.26, 0.42, 8, PAL.tileRust); k.blob(cx + s * 1.05, 0.75, zf + 0.45, 0.36, s > 0 ? PAL.leaf : PAL.leafDk); }
        if (lv === levels && L.roof === 'gable' && ix === 0 && iz === 0) { k.box(cx + 0.3, levels * 3 + 1.6, -zf + 1.9, 0.75, 2.4, 0.75, P.wall === PAL.brick ? PAL.brickDk : PAL.brick); k.box(cx + 0.3, levels * 3 + 2.85, -zf + 1.9, 0.9, 0.14, 0.9, PAL.stoneLt); for (const s of [-1, 1]) k.cyl(cx + 0.3 + s * 0.18, levels * 3 + 2.9, -zf + 1.9, 0.11, 0.09, 0.34, 6, PAL.tileRust, { ink: false }); }
      },
    });
  });

  // ───────── the clock tower: six storeys of stone, a clock on every side, an open belfry, a tiered roof ─────────
  const TP = { wall: PAL.stoneLt, trim: PAL.stone, trimDk: PAL.stoneDk, stone: PAL.stoneDk, tile: PAL.tileTeal, accent: PAL.red, piers: true, ridge: PAL.gold, timber: PAL.stone, litChance: 0.5, dust: lin('#b9b3a6') };
  const TL = 6, TH = TL * 3;
  S.building({
    x: 0, z: -13.2, yaw: 0, nx: 2, nz: 2, levels: TL, style: 'city', P: TP,
    feat: (ix, iz, lv, dd) => (lv === 0 ? (dd === 3 ? 'arch' : 'blank') : lv === TL - 1 ? 'blank' : (lv + dd) % 2 ? 'window' : 'blank'),
    roof: { kind: (k, R, ix, iz) => {
      const sx = ix ? 1 : -1, sz = iz ? 1 : -1;
      // the belfry: a pier at the outer corner, a beam, then two roofs one over the other and a spire
      k.box(sx * 2.65, TH + 1.2, sz * 2.65, 0.6, 2.4, 0.6, PAL.stoneLt); k.box(sx * 1.5, TH + 2.5, sz * 2.7, 3.0, 0.4, 0.5, PAL.red); k.box(sx * 2.7, TH + 2.5, sz * 1.5, 0.5, 0.4, 3.0, PAL.red);
      k.box(sx * 1.5, TH + 0.12, sz * 1.5, 3.0, 0.24, 3.0, PAL.stone);
      k.box(sx * 1.5, TH + 0.55, sz * 2.86, 3.0, 0.1, 0.1, PAL.iron); k.box(sx * 2.86, TH + 0.55, sz * 1.5, 0.1, 0.1, 3.0, PAL.iron);
      quarter(k, sx, sz, 4.0, 3.0, TH + 2.7, TH + 2.95, PAL.gold); quarter(k, sx, sz, 3.9, 1.3, TH + 2.95, TH + 4.5, PAL.tileTeal);
      quarter(k, sx, sz, 1.1, 1.1, TH + 4.5, TH + 5.3, PAL.red); quarter(k, sx, sz, 2.3, 0.12, TH + 5.3, TH + 7.9, PAL.tileTeal);
      // the curled corner of each roof
      k.prism([[0, 0], [1.0, 0], [1.25, 0.6]], -0.14, 0.14, PAL.gold, 'z', { m: new THREE.Matrix4().makeRotationY(Math.atan2(-sz, sx)).setPosition(sx * 3.45, TH + 2.9, sz * 3.45) });
      if (ix === 0 && iz === 0) { k.cyl(0, TH + 1.1, 0, 0.75, 0.42, 1.0, 10, PAL.gold); k.cyl(0, TH + 2.1, 0, 0.1, 0.1, 0.5, 6, PAL.iron); k.cyl(0, TH + 7.8, 0, 0.09, 0.03, 1.5, 6, PAL.gold); k.blob(0, TH + 8.5, 0, 0.3, PAL.gold, { sy: 1 }); }
    } },
    extra: (k, ix, iz, lv, c, out) => {
      if (lv !== TL - 1) { if (lv === 0 && ix === 1 && iz === 1) for (const s of [-1, 1]) lantern(k, s * 1.5, 2.6, 3.3, PAL.red); return; }
      // the clock: one whole face on each side, owned by one of the two cells it lies across
      const face = (axis, at) => {
        const y = (TL - 1) * 3 + 1.45, s = Math.sign(at);
        k.prism(ngon(20, 1.42, 0, y), at, at + s * 0.1, PAL.cream, axis, { jit: 0 }); k.prism(ngon(20, 1.62, 0, y), at - s * 0.02, at + s * 0.06, PAL.gold, axis, { jit: 0 });
        for (let j = 0; j < 12; j++) { const a = j / 12 * 6.2832, u = Math.cos(a) * 1.16, v = y + Math.sin(a) * 1.16; if (axis === 'z') k.box(u, v, at + s * 0.12, 0.09, 0.26, 0.03, PAL.iron, { rz: a - H, ink: false, jit: 0 }); else k.box(at + s * 0.12, v, u, 0.03, 0.26, 0.09, PAL.iron, { rx: -(a - H), ink: false, jit: 0 }); }
        const hand = (a, len, w) => { const u = Math.cos(a) * len / 2, v = y + Math.sin(a) * len / 2; if (axis === 'z') k.box(u, v, at + s * 0.14, w, len, 0.04, PAL.iron, { rz: a - H, ink: false, jit: 0 }); else k.box(at + s * 0.14, v, u, 0.04, len, w, PAL.iron, { rx: -(a - H), ink: false, jit: 0 }); };
        hand(2.3, 0.8, 0.12); hand(0.5, 1.15, 0.08);
      };
      if (ix === 1 && iz === 1) face('z', 3.0); if (ix === 0 && iz === 0) face('z', -3.0); if (ix === 1 && iz === 0) face('x', 3.0); if (ix === 0 && iz === 1) face('x', -3.0);
    },
  });

  // ───────── things in the street that break ─────────
  // the fountain at the south side of the square
  S.prop({ x: 0, z: 7.4, yaw: 0, hw: 1.7, hd: 1.7, h: 2.3, hp: 3, P: { wall: PAL.stoneLt, stone: PAL.stone, timber: PAL.stone, tile: lin('#3f7fa3') }, pieces: [['block', PAL.stoneLt], ['block', PAL.stone], ['block', PAL.stoneLt], ['slabB', PAL.stoneLt], ['block', PAL.stone], ['bit', lin('#7fc4e0')], ['bit', lin('#7fc4e0')], ['bit', PAL.stoneLt], ['bit', lin('#bfe6f5')], ['bit', PAL.stone]],
    make: (k) => { k.cyl(0, 0, 0, 1.75, 1.7, 0.55, 14, PAL.stoneLt); k.cyl(0, 0.55, 0, 1.82, 1.82, 0.1, 14, PAL.stone); k.cyl(0, 0.56, 0, 1.5, 1.5, 0.06, 14, lin('#3f7fa3'), { ink: false }); k.cyl(0, 0.5, 0, 0.3, 0.22, 1.2, 8, PAL.stoneLt); k.cyl(0, 1.7, 0, 0.3, 0.85, 0.14, 10, PAL.stone); k.cyl(0, 1.84, 0, 0.72, 0.72, 0.04, 10, lin('#5fa3c4'), { ink: false }); k.cyl(0, 1.84, 0, 0.1, 0.06, 0.5, 6, PAL.gold); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(Math.cos(a) * 0.95, 1.2, Math.sin(a) * 0.95, 0.07, 1.25, 0.07, lin('#bfe6f5'), { rz: -Math.cos(a) * 0.22, rx: Math.sin(a) * 0.22, ink: false, jit: 0 }); } } });
  // street lamps and trees in stone planters
  // lamps stand off the main street, where the fight camera spends its time
  for (const [x, z] of [[3.9, 12.5], [-3.9, 12.5], [3.9, 21], [-3.9, 21], [4.2, -18.5], [-4.2, -18.5], [26.2, 3.9], [-26.2, -3.9]]) {
    S.prop({ x, z, yaw: Math.atan2(-x, -z), hw: 0.2, hd: 0.2, h: 3.6, hp: 1, solid: false, lens: 2.5, P: { wall: PAL.iron, timber: PAL.iron }, pieces: [['beam', PAL.iron], ['bit', PAL.glassLit], ['bit', PAL.iron], ['plank', PAL.iron]],
      make: (k) => { k.cyl(0, 0, 0, 0.16, 0.11, 0.35, 6, PAL.iron); k.cyl(0, 0.35, 0, 0.065, 0.05, 2.9, 6, PAL.iron); k.box(0, 3.25, 0.28, 0.06, 0.06, 0.66, PAL.iron); k.box(0, 2.96, 0.56, 0.3, 0.44, 0.3, PAL.glassLit, { jit: 0 }); k.box(0, 3.22, 0.56, 0.42, 0.07, 0.42, PAL.iron); k.box(0, 2.72, 0.56, 0.2, 0.05, 0.2, PAL.iron); } });
  }
  for (const [x, z, col] of [[7.2, -8.4, PAL.blossom], [-7.2, 8.4, PAL.leaf], [7.2, 8.4, PAL.leafAutumn], [-7.2, -8.4, PAL.leaf], [24.6, -3.2, PAL.leaf], [-24.6, 3.2, PAL.leafAutumn], [3.2, 24.8, PAL.leaf]]) {
    S.prop({ x, z, yaw: 0.3, hw: 0.75, hd: 0.75, h: 5.2, hp: 2, lens: 2.2, P: { wall: col, timber: PAL.trunk, stone: PAL.stoneLt, dust: mul(col, 0.9) }, pieces: [['beam', PAL.trunk], ['block', PAL.stoneLt], ['block', PAL.stone], ['bit', col], ['bit', col], ['bit', mul(col, 0.85)], ['bit', col], ['plank', col], ['bit', col], ['bit', col]],
      make: (k, rr) => { k.box(0, 0.25, 0, 1.5, 0.5, 1.5, PAL.stoneLt); k.box(0, 0.5, 0, 1.3, 0.06, 1.3, lin('#5a4630'), { ink: false }); tree(k, 0, 0, 4.2, col, rr); } });
  }

  // a line of flags between two points: it comes down with whatever is blasted near it
  const flags = (a, b, sag) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), top = Math.max(a[1], b[1]); S.prop({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, yaw: Math.atan2(-dz, dx), hw: L / 2, hd: 0.3, h: top + 0.2, y0: top - sag - 0.6, hp: 1, solid: false, lens: 0.6 - L / 2, P: { wall: PAL.cloth[0], timber: PAL.rope }, pieces: [['plank', PAL.cloth[0]], ['plank', PAL.cloth[1]], ['bit', PAL.cloth[2]], ['bit', PAL.cloth[3]], ['plank', PAL.cloth[4]]], make: (k, rr) => bunting(k, [-L / 2, a[1], 0], [L / 2, b[1], 0], rr, sag) }); };
  flags([9.2, 6.4, 3.9], [9.2, 6.2, -3.9], 0.9);
  flags([-9.2, 6.4, 3.9], [-9.2, 6.2, -3.9], 0.9);
  flags([3.9, 6.2, 10.8], [-3.9, 6.4, 10.8], 0.9);
  flags([19.6, 7.2, 3.9], [19.6, 7.0, -3.9], 1.1);
  flags([-19.6, 7.2, 3.9], [-19.6, 7.0, -3.9], 1.1);

  // loose things, ordinary sleeping blocks: crates, barrels, benches, cafe tables, a cart
  const barrel = (x, z) => S.block([0.62, 0.86, 0.62], x, 0.43, z, 0, PAL.wood, true);
  const crate = (x, z, s = 0.7, y = 0) => S.block([s, s, s], x, y + s / 2, z, r() * 0.3, r() < 0.5 ? PAL.woodLt : PAL.wood);
  const bench = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); S.block([1.7, 0.09, 0.44], x, 0.5, z, yaw, PAL.woodLt); for (const e of [-1, 1]) S.block([0.1, 0.44, 0.4], x + e * 0.7 * c, 0.225, z - e * 0.7 * s, yaw, PAL.iron); };
  const table = (x, z) => { S.block([0.14, 0.72, 0.14], x, 0.36, z, 0, PAL.iron); S.block([0.95, 0.06, 0.95], x, 0.76, z, 0.3, PAL.white); for (const [dx, dz] of [[0.85, 0], [-0.85, 0.1]]) S.block([0.42, 0.46, 0.42], x + dx, 0.23, z + dz, 0.2, PAL.wood); };
  for (const [x, z] of [[9.6, 10.6], [10.3, 11.2], [-10.4, -10.8], [19.4, 10.9], [-19.2, -10.8], [-9.4, 11.0], [10.6, -10.9], [11.3, -11.4]]) barrel(x, z);
  for (const [x, z] of [[2.6, 9.8], [-11.2, 10.8], [-10.7, 11.6], [19.0, -10.8], [-22.6, 10.9], [12.2, 11.3], [-12.0, -10.8]]) crate(x, z);
  crate(-10.95, 11.2, 0.55, 0.71);
  bench(4.6, -8.2, 0.78); bench(-4.6, -8.2, -0.78); bench(7.4, 4.4, H); bench(-7.4, -4.4, H);
  table(5.2, 4.6); table(-5.4, 4.9); table(-5.0, -4.8);
  S.block([2.0, 0.14, 1.1], -15.4, 0.62, 3.4, 0.1, PAL.woodLt); for (const s of [-1, 1]) S.block([0.8, 0.8, 0.12], -15.4 + s * 0.66 * Math.sin(0.1), 0.4, 3.4 + s * 0.66 * Math.cos(0.1), 0.1, PAL.timberDk); S.block([0.6, 0.5, 0.6], -15.7, 0.95, 3.4, 0.1, PAL.red); S.block([0.5, 0.4, 0.5], -14.9, 0.9, 3.4, 0.1, PAL.teal);

  // ───────── scenery that does not break ─────────
  S.scenery((k, rr) => {
    clouds(k, rr, 14); hills(k, rr, HILL[0], HILL[1]);
    // flags across the streets where they leave the square
        
    // the quay round the quarter: a kerb, a rail, the canal, the far bank
    const N = 120;
    for (let i = 0; i < N; i++) {
      const a = (i + 0.5) / N * Math.PI * 2, bridge = [0, H, Math.PI, -H].some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.14);
      k.pushAt(Math.cos(a) * 29.4, 0, Math.sin(a) * 29.4, -a + H);
      k.box(0, 0.2, 0, 1.6, 0.4, 0.5, PAL.stoneLt);
      if (!bridge) { k.box(0, 0.95, 0, 1.6, 0.07, 0.07, PAL.iron); k.box(0, 0.62, 0, 1.6, 0.05, 0.05, PAL.iron, { ink: false }); if (i % 2 === 0) k.box(0.7, 0.68, 0, 0.09, 0.62, 0.09, PAL.iron); }
      k.pop();
      k.pushAt(Math.cos(a) * 35.4, 0, Math.sin(a) * 35.4, -a + H); k.box(0, 0.3, 0, 1.95, 0.6, 0.6, PAL.stone); k.pop();
    }
    for (let i = 0; i < 40; i++) { const a = rr() * 6.28, d = 30.4 + rr() * 4; k.pushAt(Math.cos(a) * d, 0, Math.sin(a) * d, -a + H); k.box(0, 0.05, 0, 1.4 + rr() * 2, 0.02, 0.08, lin('#a9d4e8'), { ink: false, jit: 0 }); k.pop(); }
    // a bridge where each street crosses the canal, lamps at its ends
    for (const g of [0, H, Math.PI, -H]) {
      k.pushAt(Math.cos(g) * 32.4, 0, Math.sin(g) * 32.4, -g + H);
      k.box(0, 0.22, 0, 7.6, 0.44, 7.0, PAL.stoneLt); k.box(0, 0.47, 0, 6.6, 0.06, 7.0, lin('#9a9486'), { ink: false });
      for (const s of [-1, 1]) { k.box(s * 3.65, 0.85, 0, 0.36, 0.9, 7.0, PAL.stone); k.box(s * 3.65, 1.34, 0, 0.5, 0.12, 7.2, PAL.stoneLt); for (const e of [-1, 1]) { k.box(s * 3.65, 1.2, e * 3.3, 0.6, 2.4, 0.6, PAL.stone); k.box(s * 3.65, 2.65, e * 3.3, 0.34, 0.5, 0.34, PAL.glassLit, { jit: 0 }); k.box(s * 3.65, 2.94, e * 3.3, 0.5, 0.08, 0.5, PAL.iron); } }
      k.pop();
    }
    // the city beyond the canal: blocks of houses, greyed by distance, and three far towers
    const haze = lin('#b9c2cf');
    const block = (x, z, yaw, w, d, h, L, flat) => {
      const wall = mix(L.wall, haze, 0.3), trim = mix(L.trim, haze, 0.3), tile = mix(L.tile, haze, 0.25);
      k.pushAt(x, 0, z, yaw); k.box(0, h / 2, 0, w, h, d, wall); k.box(0, 0.4, 0, w + 0.1, 0.8, d + 0.1, mix(L.stone, haze, 0.3));
      const nf = Math.floor(h / 3), nb = Math.max(2, Math.floor(w / 2.2)), acc = mix(L.accent, haze, 0.3), aw = mix(L.awning, haze, 0.25);
      for (let f = 0; f < nf; f++) {
        k.box(0, f * 3 + 2.95, d / 2 + 0.03, w + 0.1, 0.16, 0.14, trim, { ink: false });
        for (let b = 0; b < nb; b++) {
          const x = -w / 2 + (b + 0.5) * w / nb, lit = rr() < 0.3;
          if (f === 0) { k.box(x, 1.25, d / 2 + 0.02, w / nb - 0.5, 1.9, 0.06, mix(PAL.glassDark, haze, 0.2), { ink: false, jit: 0.03 }); k.box(x, 2.45, d / 2 + 0.5, w / nb - 0.3, 0.08, 1.0, b % 2 ? aw : mix(PAL.white, haze, 0.2), { rx: 0.35, ink: false, jit: 0 }); continue; }
          k.box(x, f * 3 + 1.5, d / 2 + 0.02, 1.2, 1.8, 0.05, trim, { ink: false, jit: 0 });
          k.box(x, f * 3 + 1.55, d / 2 + 0.04, 0.9, 1.5, 0.05, lit ? PAL.glassLit : mix(PAL.glassDark, haze, 0.25), { ink: false, jit: 0.03 });
          if (L.shutters) for (const sd of [-1, 1]) k.box(x + sd * 0.62, f * 3 + 1.55, d / 2 + 0.04, 0.26, 1.5, 0.04, acc, { ink: false, jit: 0 });
        }
      }
      for (const sd of [-1, 1]) k.box(sd * (w / 2 - 0.12), h / 2, d / 2 + 0.03, 0.3, h, 0.12, trim, { ink: false });
      if (!flat) { k.box(w * 0.25, h + d * 0.2 + 0.9, 0, 0.9, 2.2, 0.9, mix(PAL.brickDk, haze, 0.3)); }
      if (flat) { k.box(0, h + 0.35, 0, w + 0.3, 0.7, d + 0.3, trim); } else k.prism([[-d / 2 - 0.4, h], [d / 2 + 0.4, h], [0, h + d * 0.32]], -w / 2 - 0.3, w / 2 + 0.3, tile, 'x');
      k.pop();
    };
    for (let i = 0; i < 44; i++) {
      const a = (i + 0.5) / 44 * Math.PI * 2 + 0.07, ring = i % 2, d = 41 + ring * 11 + rr() * 3; if ([0, H, Math.PI, -H].some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.1)) continue;
      block(Math.cos(a) * d, Math.sin(a) * d, -a - H, 7 + rr() * 4, 7 + rr() * 2, (ring ? 12 : 8) + Math.floor(rr() * 4) * 3, LOOKS[i % LOOKS.length], i % 3 === 1);
    }
    for (const [a, d, h] of [[0.6, 72, 30], [2.5, 78, 36], [4.4, 70, 26]]) { const x = Math.cos(a) * d, z = Math.sin(a) * d, c = mix(PAL.stoneLt, haze, 0.5); k.box(x, h / 2, z, 6, h, 6, c); k.prism(ngon(4, 5.6, 0, 0, 0.785).map(([u, v]) => [u, v]), h, h + 0.6, mix(PAL.gold, haze, 0.4), 'y', { m: new THREE.Matrix4().setPosition(x, 0, z) }); k.cyl(x, h + 0.6, z, 4.2, 0.2, 7, 4, mix(PAL.tileTeal, haze, 0.4), { turn: 0.785 }); }
    // trees along the far bank
    for (let i = 0; i < 26; i++) { const a = rr() * 6.28, d = 36.6 + rr() * 2.5; tree(k, Math.cos(a) * d, Math.sin(a) * d, 4 + rr() * 2, mix(rr() < 0.3 ? PAL.leafAutumn : PAL.leaf, haze, 0.2), rr); }
  });
  // the canal's water: a flat ring just above the ground
  const water = new THREE.Mesh(new THREE.RingGeometry(29.7, 35.2, 96), toonMat({ vertexColors: false, color: 0x3f7fa3 })); water.rotation.x = -Math.PI / 2; water.position.y = 0.02; water.receiveShadow = true; S.add(water);
  const far = new THREE.Mesh(new THREE.RingGeometry(35.2, 110, 64), toonMat({ vertexColors: false, color: 0x979184 })); far.rotation.x = -Math.PI / 2; far.position.y = 0.015; far.receiveShadow = true; S.add(far);

  // ───────── the ground: paving, a square with a compass rose, pavements, footings ─────────
  const G = groundCanvas(60, 2048), x = G.x;
  x.fillStyle = '#9a9486'; x.fillRect(-30, -30, 60, 60);
  speckle(G, 5000, ['#9f998b', '#959083', '#9d978a', '#969084'], r, 30, 0.15, 0.5);
  // streets: setts in rows, a darker gutter line each side
  x.fillStyle = '#8f8a7e'; x.fillRect(-30, -3.5, 60, 7); x.fillRect(-3.5, -30, 7, 60);
  x.strokeStyle = 'rgba(60,56,50,0.35)'; x.lineWidth = 0.035;
  for (let v = -3.5; v <= 3.5; v += 0.35) { x.beginPath(); x.moveTo(-30, v); x.lineTo(30, v); x.moveTo(v, -30); x.lineTo(v, 30); x.stroke(); }
  for (let u = -30; u < 30; u += 0.55) for (let v = -3.5; v < 3.5; v += 0.35) { const o = (Math.round(v / 0.35) % 2) * 0.27; x.beginPath(); x.moveTo(u + o, v); x.lineTo(u + o, v + 0.35); x.moveTo(v, u + o); x.lineTo(v + 0.35, u + o); x.stroke(); }
  x.strokeStyle = '#6f6a60'; x.lineWidth = 0.22; for (const o of [-3.5, 3.5]) { x.beginPath(); x.moveTo(-30, o); x.lineTo(30, o); x.moveTo(o, -30); x.lineTo(o, 30); x.stroke(); }
  // the square: big flags, a border, a compass rose in the middle
  x.fillStyle = '#b3ad9e'; x.fillRect(-8.6, -8.6, 17.2, 17.2);
  x.strokeStyle = 'rgba(70,64,56,0.4)'; x.lineWidth = 0.05; for (let v = -8.6; v <= 8.6; v += 1.075) { x.beginPath(); x.moveTo(-8.6, v); x.lineTo(8.6, v); x.moveTo(v, -8.6); x.lineTo(v, 8.6); x.stroke(); }
  speckle(G, 900, ['#b8b2a3', '#aea899', '#b9b3a4'], r, 8.5, 0.3, 0.9);
  x.strokeStyle = '#7d3f31'; x.lineWidth = 0.4; x.strokeRect(-8.4, -8.4, 16.8, 16.8);
  x.fillStyle = '#c9c2b0'; x.beginPath(); x.arc(0, 0, 4.2, 0, 7); x.fill(); x.strokeStyle = '#7d3f31'; x.lineWidth = 0.22; x.beginPath(); x.arc(0, 0, 4.2, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 3.3, 0, 7); x.stroke();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 2.2 : 3.3, w = 0.5; x.fillStyle = i % 2 ? '#2c3e63' : '#a5553f'; x.beginPath(); x.moveTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + H) * w, Math.sin(a + H) * w); x.lineTo(Math.cos(a - H) * w, Math.sin(a - H) * w); x.fill(); }
  x.fillStyle = '#d9a441'; x.beginPath(); x.arc(0, 0, 0.5, 0, 7); x.fill();
  // every building stands on a pavement and a footing
  for (const sx of [1, -1]) for (const sz of [1, -1]) BLOCK.forEach((d) => { const w = d.face === 'street' ? d.nx * 3 : d.nz * 3, dp = d.face === 'street' ? d.nz * 3 : d.nx * 3; x.fillStyle = '#b8b2a4'; x.fillRect(sx * d.x - w / 2 - 0.9, sz * d.z - dp / 2 - 0.9, w + 1.8, dp + 1.8); x.strokeStyle = 'rgba(70,64,56,0.45)'; x.lineWidth = 0.06; x.strokeRect(sx * d.x - w / 2 - 0.9, sz * d.z - dp / 2 - 0.9, w + 1.8, dp + 1.8); x.fillStyle = '#8d877a'; x.fillRect(sx * d.x - w / 2, sz * d.z - dp / 2, w, dp); });
  x.fillStyle = '#b8b2a4'; x.fillRect(-4, -17.2, 8, 8); x.fillStyle = '#8d877a'; x.fillRect(-3, -16.2, 6, 6);
  // drains and stains
  for (let i = 0; i < 60; i++) { const a = r() * 6.28, d = r() * 29; x.fillStyle = `rgba(50,46,40,${0.05 + r() * 0.08})`; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.6 + r() * 1.6, 0.3 + r() * 0.8, r() * 3, 0, 7); x.fill(); }
  const gm = new THREE.Mesh(new THREE.CircleGeometry(30, 72), toonMat({ vertexColors: false, map: G.texture() }));
  gm.rotation.x = -Math.PI / 2; gm.position.y = 0.012; gm.receiveShadow = true; S.ground(gm);
}
