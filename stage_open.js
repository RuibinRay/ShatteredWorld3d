// stage_open.js: the Shattered Vale, an open world about 210 m across. Eight places on a road network: the Crossroads
// in the middle, Willowbrook to the west, the Lantern Quarter to the east, the Old Fort to the north, farms, a mill, a
// shrine and a fishing hamlet between them. Every building is made of the same breakable cells as the village and the
// city (stages.js), so every hero's attacks take it apart. Six rifts stand in it; openworld.js sends the enemies out of
// them. S is the StageWorld; the shapes come from stagekit.js. x runs east, z runs south, the front of a building is +z.
import * as THREE from 'three';
import { clouds, hills, PAL, lin, mul, mix, well, stall, tree, bush, lantern, bunting, glyph, groundCanvas, speckle, toonMat, roofPiece } from './stagekit.js';

const H = Math.PI / 2, R = 196, RV = 106, GR = 114;      // R: how far a hero may go; RV: the green Vale in the middle; GR: its painted ground
const WALLS = [PAL.plaster, PAL.plasterWarm, PAL.plaster, PAL.plasterRose, lin('#e9e0cf')];
const ROOFS = [PAL.tileTeal, PAL.tileRust, PAL.tileTeal, PAL.thatch, PAL.tilePlum];
const ACC = [PAL.red, PAL.teal, PAL.navy, PAL.gold, lin('#7a3e7d')];
const LOOKS = [
  { wall: PAL.brick, trim: PAL.stoneLt, trimDk: PAL.stone, stone: PAL.stoneDk, tile: PAL.tileSlate, accent: PAL.teal, awning: PAL.red, sign: PAL.navy, piers: true, shutters: true, roof: 'gable' },
  { wall: PAL.plasterWarm, trim: PAL.timber, trimDk: PAL.timberDk, stone: PAL.stone, tile: PAL.tileTeal, accent: PAL.red, awning: PAL.teal, sign: PAL.red, piers: true, shutters: true, roof: 'gable', frame: PAL.timberDk },
  { wall: PAL.brickTan, trim: PAL.cream, trimDk: PAL.stoneLt, stone: PAL.stone, tile: PAL.tileRust, accent: PAL.navy, awning: PAL.gold, sign: lin('#3d6b4a'), piers: true, shutters: false, roof: 'flat' },
  { wall: PAL.plasterBlue, trim: PAL.white, trimDk: PAL.stoneLt, stone: PAL.stoneDk, tile: PAL.tilePlum, accent: lin('#7a3e7d'), awning: lin('#7a3e7d'), sign: PAL.tilePlum, piers: false, shutters: true, roof: 'gable' },
  { wall: PAL.plasterRose, trim: PAL.stoneLt, trimDk: PAL.stone, stone: PAL.stone, tile: PAL.tileSlate, accent: PAL.teal, awning: PAL.navy, sign: PAL.teal, piers: true, shutters: true, roof: 'flat' },
  { wall: PAL.stoneLt, trim: PAL.stone, trimDk: PAL.stoneDk, stone: PAL.stoneDk, tile: PAL.tileRust, accent: PAL.red, awning: PAL.red, sign: PAL.timberDk, piers: true, shutters: false, roof: 'gable' },
];

// the places, for the map and the banner that names where you are
export const PLACES = [
  { id: 'cross', name: 'The Crossroads', x: 0, z: 0, r: 24 },
  { id: 'willow', name: 'Willowbrook', x: -62, z: 0, r: 30 },
  { id: 'quarter', name: 'The Lantern Quarter', x: 66, z: 0, r: 31 },
  { id: 'fort', name: 'The Old Fort', x: 0, z: -68, r: 22 },
  { id: 'farm', name: 'Harrow Farm', x: 38, z: 58, r: 24 },
  { id: 'mill', name: 'Miller\'s Rise', x: -64, z: -49, r: 20 },
  { id: 'shrine', name: 'The Blossom Shrine', x: 58, z: -58, r: 24 },
  { id: 'fisher', name: 'Fisher\'s Rest', x: -50, z: 76, r: 21 },
];
// where every hero lives (Ray, 2026-12-19: no attackers; each hero stands in a domain, to be talked to and challenged).
// openworld.js stands them in a ring round (x, z), from r0 outward, wherever the ground is open. Move a hero by moving its
// id to another list; a hero in no list is not in the world.
export const DOMAINS = [
  { place: 'cross', x: 0, z: 0, r0: 9, theme: 'wanderers and chancers', heroes: ['kael', 'tarn', 'jax', 'zara', 'bando', 'rue', 'dyna', 'rook'] },
  { place: 'willow', x: -62, z: 0, r0: 7, theme: 'beasts, gardens and craft', heroes: ['fenn', 'brann', 'kova', 'apis', 'ume', 'kiri', 'pell', 'coda', 'lin'] },
  { place: 'quarter', x: 66, z: 0, r0: 6.5, theme: 'machines, science and time', heroes: ['tessa', 'fumi', 'mako', 'ferra', 'vex', 'elixa', 'pyra', 'nyra', 'mira'] },
  { place: 'fort', x: 0, z: -66, r0: 6, theme: 'warriors and oaths', heroes: ['aldric', 'tor', 'hart', 'garo', 'ivo', 'taro', 'brakk', 'yara', 'tarek'] },
  { place: 'shrine', x: 58, z: -55, r0: 7, theme: 'sages and spirit', heroes: ['hollis', 'oda', 'ryo', 'sen', 'mika', 'lux', 'opal', 'isa', 'itsuki', 'itsuki2'] },
  { place: 'fisher', x: -50, z: 76, r0: 6, theme: 'water, ice and wind', heroes: ['maren', 'nami', 'isolde', 'slick', 'sora', 'gale'] },
  { place: 'farm', x: 37, z: 59, r0: 7, theme: 'earth, fire and storm', heroes: ['dune', 'sable', 'kestra', 'ashka', 'corvin', 'thorne'] },
  { place: 'mill', x: -64, z: -48, r0: 7, theme: 'shadow and the uncanny', heroes: ['vesper', 'noct', 'moro', 'hex', 'vesna', 'orin', 'vega', 'convergence'] },
];
// open ground kept clear of trees in the middle of each place (the rifts stood here until Ray had the attackers removed)
export const RIFTS = [
  { place: 'willow', x: -62, z: 1.5 }, { place: 'quarter', x: 66, z: -1.5 }, { place: 'farm', x: 37, z: 59 },
  { place: 'fort', x: 0, z: -66 }, { place: 'fisher', x: -50, z: 77 }, { place: 'shrine', x: 58, z: -52 }, { place: 'mill', x: -63, z: -46.5 },
  { place: 'cross', x: 0, z: -2.5, final: true },      // the Great Rift: sealed until the other seven are closed
];
const LAKE = { x: -88, z: 126, r: 48 };
// the eight themed regions round the Vale: a = the bearing of its middle in degrees (east 0, south 90, north -90)
export const REGIONS = [
  { id: 'frost', name: 'The Frost Reach', a: -90, ground: '#e4ecf2', theme: 'snow and ice' },
  { id: 'crystal', name: 'The Crystal Fields', a: -45, ground: '#b7a8d6', theme: 'crystal, light and stars' },
  { id: 'iron', name: 'The Iron Yards', a: 0, ground: '#7f766b', theme: 'scrap and machines' },
  { id: 'ember', name: 'The Ember Waste', a: 45, ground: '#57433f', theme: 'fire and ash' },
  { id: 'dune', name: 'The Dune Sea', a: 90, ground: '#d8be88', theme: 'sand and long roads' },
  { id: 'tide', name: 'The Tide Coast', a: 135, ground: '#a9c2a0', theme: 'water' },
  { id: 'mire', name: 'The Shadow Mire', a: 180, ground: '#5f6c52', theme: 'shadow and rot' },
  { id: 'storm', name: 'The Storm Heights', a: -135, ground: '#8d9296', theme: 'thunder and stone' },
];
// where each hero of the Vale stands: its own door or landmark. The heroes of the regions get theirs in build() (home()).
export const HOMES = {
  tarn: [-29, 6], rook: [15.5, 8.6], coda: [17, -7.2], rue: [-16.5, 7.8],
  kiri: [-50.4, -5.0], pell: [-73.6, -5.2], lin: [-82.8, -3.9], apis: [-57.9, 19.6],
  tessa: [66, -19.6], fumi: [78.5, 2.8], elixa: [53.5, -2.8],
  aldric: [0, -70.2], ivo: [-2.5, -66], garo: [-7, -69], hart: [-6, -60.5], tor: [0, -53.3], taro: [3.4, -68],
  sen: [48.3, -59.4], hollis: [58, -62], isa: [69.5, -69.6], mika: [67.7, -59.4], oda: [45, -70], ryo: [58, -43.4], itsuki: [72, -47.8], itsuki2: [63.5, -76.5],
  corvin: [62.5, 62], gale: [-64.4, -49], sora: [-50, 66.2],
};
// roads: [x0, z0, x1, z1, width]
const ROADS = [
  [-190, 0, 190, 0, 6.6], [0, -56, 0, 190, 5.6], [0, -82, 0, -188, 4.2], [58, -76, 126, -126, 3.6], [47, 67, 128, 128, 3.6], [-70, 40, -132, 104, 3.4], [-66, -58, -128, -128, 3.6], [-62, -30, -62, 30, 5.2], [66, -30, 66, 30, 6.6],
  [-40, 0, -62, -44, 3.4], [40, 0, 58, -46, 3.2], [0, 56, 34, 60, 3.6], [0, 70, -46, 74, 3.4], [58, -46, 58, -62, 3.0],
];

export function build(S) {
  const r = S.rand, FOOT = [], OCC = [], TREES = [], FZS = -68, OCC_HOME = [];
  S.sky = { bg: 0x8fb6d9, fog: 0xa9c4dc, sun: 0xffe2b8, sunPos: [-28, 46, 26], far: 0x6a9446 };
  S.testSpot = { a: [17, 0, -4.2], b: [17, 0, -7.4] };
  S.ultR = 15;
  S.open = { R, RV, spawn: [0, 4], places: PLACES, regions: REGIONS, domains: DOMAINS, homes: Object.assign({}, HOMES), lake: LAKE, roads: ROADS, chests: [], spar: [[9.5, 0, 10.5], [3.5, 0, FZS + 5]] };
  for (const id in HOMES) OCC_HOME.push(HOMES[id]);
  const keep = (b, pave) => { FOOT.push({ x: b.x, z: b.z, yaw: b.yaw, nx: b.nx, nz: b.nz, pave }); OCC.push({ x: b.x, z: b.z, r: Math.hypot(b.nx, b.nz) * 1.5 + 1.6 }); return b; };
  const nearRoad = (x, z, pad) => ROADS.some(([a, b, c, d, w]) => { const dx = c - a, dz = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a - dx * t, z - b - dz * t) < w / 2 + pad; });
  const free = (x, z, pad) => !nearRoad(x, z, pad) && !OCC.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + pad) && !RIFTS.some((o) => Math.hypot(x - o.x, z - o.z) < 9 + pad) && Math.hypot(x, z - 2) > 9 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 4 && !OCC_HOME.some((h) => Math.hypot(x - h[0], z - h[1]) < 2.2 + pad);

  // ───────── builders ─────────
  let nT = 0;
  // a timber house. h: { x, z, yaw, nx, nz, levels, shop, balcony, inn, granary, barn, hut, tile, wall, timber }
  const timber = (h) => {
    const i = nT++, wall = h.wall || (h.barn ? lin('#a8483a') : WALLS[i % WALLS.length]), tile = h.tile || (h.granary || h.hut ? PAL.thatch : h.barn ? PAL.tileRust : ROOFS[(i * 2 + 1) % ROOFS.length]), acc = ACC[(i * 3 + 1) % ACC.length];
    const P = { wall, timber: h.timber || (h.barn ? PAL.cream : PAL.timber), stone: i % 2 ? PAL.stone : PAL.stoneDk, tile, ridge: h.ridge || (tile === PAL.thatch ? PAL.timberDk : PAL.gold), accent: acc, gable: wall, trim: h.timber || PAL.timber, litChance: h.barn ? 0.05 : 0.3 };
    const mid = (h.nx - 1) >> 1;
    return keep(S.building(Object.assign({}, h, {
      style: 'timber', P,
      roof: { rise: h.rise || (h.granary ? 2.4 : 0.5 * h.nz * 1.5 + 0.75), over: tile === PAL.thatch ? 0.75 : 0.62, gable: 0.42 },
      feat: (ix, iz, lv, d, rr) => {
        if (h.granary) return lv === 0 && d === 3 ? 'door' : d === 3 ? 'window' : 'brace';
        if (h.barn) return lv === 0 && d === 3 && ix === mid ? 'door' : lv === 1 && d === 3 && ix === mid ? 'window' : (ix + iz + lv + d) % 2 ? 'brace' : 'plain';
        if (lv === 0) {
          if (d === 3) return ix === mid ? 'door' : h.shop ? 'shop' : rr() < 0.5 ? 'windowbox' : 'window';
          if (d === 2) return rr() < 0.45 ? 'window' : rr() < 0.5 ? 'brace' : 'plain';
          return rr() < 0.55 ? 'window' : 'brace';
        }
        if (d === 3) return ix === mid && h.balcony ? 'balcony' : 'windows2';
        return rr() < 0.6 ? 'window' : 'brace';
      },
      extra: (k, ix, iz, lv, c) => {
        if (h.more) h.more(k, ix, iz, lv);
        if (lv === h.levels && ix === h.nx - 1 && iz === 0 && i % 3 !== 2 && !h.granary && !h.barn && !h.hut) { const cx = (ix - (h.nx - 1) / 2) * 3 + 0.4, y = h.levels * 3; k.box(cx, y + 1.5, -h.nz * 1.5 + 1.7, 0.7, 2.6, 0.7, PAL.stone); k.box(cx, y + 2.85, -h.nz * 1.5 + 1.7, 0.86, 0.14, 0.86, PAL.stoneLt); }
        if (h.inn && lv === 1 && ix === h.nx - 1 && iz === h.nz - 1) { const x = (h.nx / 2) * 3 + 0.75, z = h.nz * 1.5 - 0.6; k.box(x - 0.35, 5.5, z, 0.9, 0.07, 0.07, PAL.iron); k.box(x, 4.95, z, 0.06, 0.9, 0.9, PAL.navy); k.box(x, 4.95, z, 0.03, 1.02, 1.02, PAL.gold); k.cyl(x + 0.05, 4.8, z, 0.2, 0.14, 0.3, 8, PAL.cream, { ink: false }); }
        if (lv === 0 && ix === 0 && iz === 0 && i % 2 === 0) { for (let a = 0; a < 3; a++) k.box(-h.nx * 1.5 - 0.42, 0.16 + a * 0.3, -h.nz * 1.5 + 1.1 + a * 0.16, 0.6, 0.28, 1.3 - a * 0.32, a % 2 ? PAL.woodLt : PAL.wood); }
        if (h.hut && lv === 0 && ix === h.nx - 1 && iz === h.nz - 1) { const x = h.nx * 1.5 + 0.5; for (let a = 0; a < 3; a++) k.box(x, 1.0 + a * 0.5, h.nz * 1.5 - 1.2, 0.05, 0.05, 2.0, PAL.rope, { ink: false }); for (const e of [-1, 1]) k.box(x, 1.1, h.nz * 1.5 - 1.2 + e * 1.0, 0.1, 2.2, 0.1, PAL.wood); }
      },
    })));
  };
  let nC = 0;
  // a town building of the Quarter. d: { x, z, yaw, nx, nz, levels }
  const town = (d) => {
    const n = ++nC, L = LOOKS[(n * 5 + (d.look || 0)) % LOOKS.length], levels = d.levels;
    const P = Object.assign({}, L, { ridge: PAL.timberDk, gable: L.wall, timber: L.trim, litChance: 0.42, roofFlat: mul(L.stone, 0.8), door: [PAL.navy, PAL.red, PAL.teal, PAL.timberDk][n % 4], shopwood: n % 2 ? PAL.timberDk : PAL.wood });
    const door = n % d.nx, hang = (n * 2 + 1) % d.nx, tall = levels >= 4;
    return keep(S.building({
      x: d.x, z: d.z, yaw: d.yaw, nx: d.nx, nz: d.nz, levels, style: 'city', P,
      roof: { kind: L.roof, rise: 1.9, over: 0.45, gable: 0.3 },
      feat: (ix, iz, lv, dd, rr) => {
        if (lv === 0) { if (dd === 3) return ix === door ? 'door' : 'shop'; if (dd === 2) return rr() < 0.5 ? 'blank' : 'window'; return rr() < 0.45 ? 'shop' : rr() < 0.5 ? 'door' : 'window'; }
        if (dd === 3) return (ix + lv) % 3 === 1 ? 'balcony' : (ix + lv) % 3 === 2 ? 'bay' : 'windows2';
        if (dd === 2) return rr() < 0.55 ? 'window' : 'blank';
        return rr() < 0.7 ? 'windows2' : 'window';
      },
      extra: (k, ix, iz, lv) => {
        const cx = (ix - (d.nx - 1) / 2) * 3, zf = d.nz * 1.5, y0 = lv * 3;
        if (lv === 1 && iz === d.nz - 1 && ix === hang) {
          k.box(cx + 1.2, y0 + 2.2, zf + 0.5, 0.07, 0.07, 1.0, PAL.iron); k.box(cx + 1.2, y0 + 1.5, zf + 0.62, 0.1, 1.1, 0.8, P.sign); k.box(cx + 1.2, y0 + 1.5, zf + 0.62, 0.06, 1.24, 0.94, PAL.gold);
          for (const s of [-1, 1]) { k.pushAt(cx + 1.2, 0, zf + 0.62, s * H); for (let j = 0; j < 2; j++) glyph(k, 0, y0 + 1.75 - j * 0.5, 0.06, 0.36, r, PAL.cream); k.pop(); }
        }
        if (tall && lv === 2 && iz === d.nz - 1 && ix === (hang + 1) % d.nx) { const col = PAL.cloth[(n + ix) % 5]; k.box(cx - 1.38, y0 + 1.0, zf + 0.2, 0.5, 4.6, 0.04, col); k.box(cx - 1.38, y0 + 3.34, zf + 0.2, 0.62, 0.08, 0.08, PAL.timberDk); for (let j = 0; j < 4; j++) glyph(k, cx - 1.38, y0 + 2.6 - j * 0.85, zf + 0.23, 0.34, r, PAL.cream); }
        if (lv === 0 && iz === d.nz - 1 && ix === door) for (const s of [-1, 1]) { k.cyl(cx + s * 1.05, 0, zf + 0.45, 0.2, 0.26, 0.42, 8, PAL.tileRust); k.blob(cx + s * 1.05, 0.75, zf + 0.45, 0.36, s > 0 ? PAL.leaf : PAL.leafDk); }
        if (lv === levels && L.roof === 'gable' && ix === 0 && iz === 0) { k.box(cx + 0.3, levels * 3 + 1.6, -zf + 1.9, 0.75, 2.4, 0.75, P.wall === PAL.brick ? PAL.brickDk : PAL.brick); k.box(cx + 0.3, levels * 3 + 2.85, -zf + 1.9, 0.9, 0.14, 0.9, PAL.stoneLt); }
      },
    }), true);
  };
  // stone work for the fort: a wall with a walk and merlons, a tower with a pointed roof
  const SP = { wall: PAL.stoneLt, trim: PAL.stone, trimDk: PAL.stoneDk, stone: PAL.stoneDk, tile: PAL.tileSlate, accent: PAL.red, piers: true, ridge: PAL.gold, timber: PAL.stone, litChance: 0.12, dust: lin('#b9b3a6'), room: mul(PAL.stone, 0.8) };
  const crenel = (k, RR, ix, iz) => { const xc = (ix - (RR.nx - 1) / 2) * 3, zc = (iz - (RR.nz - 1) / 2) * 3, y = RR.H; k.box(xc, y + 0.12, zc, 3, 0.24, 3, PAL.stoneDk); for (const sz of [-1, 1]) for (const dx of [-1, 0, 1]) k.box(xc + dx, y + 0.62, zc + sz * 1.3, 0.64, 0.76, 0.38, dx ? PAL.stoneLt : PAL.stone); };
  const spire = (tile) => (k, RR, ix, iz) => { const xc = (ix - (RR.nx - 1) / 2) * 3, zc = (iz - (RR.nz - 1) / 2) * 3, y = RR.H; k.box(xc, y + 0.15, zc, 3.5, 0.3, 3.5, PAL.stone); k.cyl(xc, y + 0.3, zc, 2.35, 0.1, 3.3, 8, tile, { turn: 0.39 }); k.cyl(xc, y + 3.5, zc, 0.07, 0.03, 1.1, 6, PAL.gold); };
  const wallRun = (x, z, yaw, nx, skip) => keep(S.building({ x, z, yaw, nx, nz: 1, levels: 1, style: 'city', P: SP, skip, roof: { kind: crenel, rise: 0.9 }, feat: (ix, iz, lv, d) => (d >= 2 && ix % 3 === 1 ? 'blank' : 'plain') }));
  const tower = (x, z, levels, tile = PAL.tileSlate, P = SP, extra) => keep(S.building({ x, z, yaw: 0, nx: 1, nz: 1, levels, style: 'city', P, extra, roof: { kind: spire(tile), rise: 4.4 }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'arch' : 'plain') : (lv + d) % 2 ? 'window' : 'plain') }));

  // ───────── the Crossroads: an inn, a smithy, a stable and a cottage where the two roads meet ─────────
  timber({ x: 17, z: -12, yaw: 0, nx: 3, nz: 2, levels: 2, balcony: true, inn: true });
  timber({ x: -15, z: -11.5, yaw: 0.06, nx: 2, nz: 2, levels: 1, shop: true, tile: PAL.tileSlate });
  timber({ x: -16.5, z: 12.5, yaw: Math.PI - 0.05, nx: 3, nz: 2, levels: 1, barn: true, wall: lin('#8a5e3a'), timber: PAL.timberDk });
  timber({ x: 15.5, z: 13, yaw: Math.PI + 0.08, nx: 2, nz: 2, levels: 2 });

  // ───────── Willowbrook: eleven houses round a green ─────────
  const VX = -62;
  for (const h of [
    { x: 11.5, z: -9.6, yaw: 0.04, nx: 3, nz: 2, levels: 1, shop: true }, { x: 20.6, z: -8.2, yaw: -0.12, nx: 2, nz: 2, levels: 2, balcony: true },
    { x: -11.6, z: -9.7, yaw: -0.05, nx: 3, nz: 2, levels: 2, balcony: true, inn: true }, { x: -20.8, z: -8.4, yaw: 0.14, nx: 2, nz: 2, levels: 1 },
    { x: -12.0, z: 9.7, yaw: Math.PI + 0.05, nx: 3, nz: 2, levels: 1 }, { x: -21.0, z: 8.2, yaw: Math.PI - 0.1, nx: 2, nz: 2, levels: 2 },
    { x: 20.4, z: 8.6, yaw: Math.PI + 0.08, nx: 2, nz: 2, levels: 2, balcony: true }, { x: 8.6, z: 19.6, yaw: -H, nx: 3, nz: 2, levels: 1, shop: true },
    { x: -7.6, z: 18.7, yaw: H - 0.05, nx: 2, nz: 2, levels: 1 }, { x: 7.7, z: -18.6, yaw: -H + 0.06, nx: 2, nz: 2, levels: 1 }, { x: -8.1, z: -19.2, yaw: H, nx: 3, nz: 2, levels: 1 },
  ]) timber(Object.assign({}, h, { x: VX + h.x }));

  // ───────── the Lantern Quarter: twelve town houses round a square, the clock tower at its north side ─────────
  const CX = 66, BL = [{ x: 12.5, z: 7, nx: 3, nz: 2, face: 'street' }, { x: 7, z: 15.5, nx: 3, nz: 2, face: 'cross' }, { x: 20.5, z: 7, nx: 2, nz: 2, face: 'street' }];
  const LV = { '1,1': [4, 3, 3], '1,-1': [3, 4, 2], '-1,1': [3, 2, 4], '-1,-1': [4, 3, 2] };
  for (const sx of [1, -1]) for (const sz of [1, -1]) BL.forEach((d, i) => town({ x: CX + sx * d.x, z: sz * d.z, yaw: d.face === 'street' ? (sz > 0 ? Math.PI : 0) : sx > 0 ? -H : H, nx: d.nx, nz: d.nz, levels: LV[sx + ',' + sz][i], look: i * 2 + (sx > 0 ? 0 : 3) }));
  const TL = 6, TH = TL * 3, TP = Object.assign({}, SP, { tile: PAL.tileTeal, litChance: 0.5 });
  const ngon = (n, rad, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * 6.2832) * rad, cy + Math.sin(i / n * 6.2832) * rad]);
  keep(S.building({
    x: CX, z: -24.5, yaw: 0, nx: 2, nz: 2, levels: TL, style: 'city', P: TP,
    feat: (ix, iz, lv, dd) => (lv === 0 ? (dd === 3 ? 'arch' : 'blank') : lv === TL - 1 ? 'blank' : (lv + dd) % 2 ? 'window' : 'blank'),
    roof: { rise: 7.6, kind: (k, RR, ix, iz) => {
      const sx = ix ? 1 : -1, sz = iz ? 1 : -1;
      k.box(sx * 2.65, TH + 1.2, sz * 2.65, 0.6, 2.4, 0.6, PAL.stoneLt); k.box(sx * 1.5, TH + 2.5, sz * 2.7, 3.0, 0.4, 0.5, PAL.red); k.box(sx * 2.7, TH + 2.5, sz * 1.5, 0.5, 0.4, 3.0, PAL.red);
      k.box(sx * 1.5, TH + 0.12, sz * 1.5, 3.0, 0.24, 3.0, PAL.stone);
      k.box(sx * 1.95, TH + 2.85, sz * 1.95, 3.9, 0.3, 3.9, PAL.gold); k.box(sx * 1.25, TH + 3.6, sz * 1.25, 2.5, 1.3, 2.5, PAL.tileTeal); k.box(sx * 0.6, TH + 4.9, sz * 0.6, 1.2, 1.3, 1.2, PAL.red); k.box(sx * 0.35, TH + 6.4, sz * 0.35, 0.7, 1.8, 0.7, PAL.tileTeal);
      if (ix === 0 && iz === 0) { k.cyl(0, TH + 1.1, 0, 0.75, 0.42, 1.0, 10, PAL.gold); k.cyl(0, TH + 7.3, 0, 0.09, 0.03, 1.5, 6, PAL.gold); k.blob(0, TH + 8.9, 0, 0.3, PAL.gold, { sy: 1 }); }
    } },
    extra: (k, ix, iz, lv) => {
      if (lv !== TL - 1) return;
      const face = (axis, at) => {
        const y = (TL - 1) * 3 + 1.45, s = Math.sign(at);
        k.prism(ngon(20, 1.42, 0, y), at, at + s * 0.1, PAL.cream, axis, { jit: 0 }); k.prism(ngon(20, 1.62, 0, y), at - s * 0.02, at + s * 0.06, PAL.gold, axis, { jit: 0 });
        const hand = (a, len, w) => { const u = Math.cos(a) * len / 2, v = y + Math.sin(a) * len / 2; if (axis === 'z') k.box(u, v, at + s * 0.14, w, len, 0.04, PAL.iron, { rz: a - H, ink: false, jit: 0 }); else k.box(at + s * 0.14, v, u, 0.04, len, w, PAL.iron, { rx: -(a - H), ink: false, jit: 0 }); };
        hand(2.3, 0.8, 0.12); hand(0.5, 1.15, 0.08);
      };
      if (ix === 1 && iz === 1) face('z', 3.0); if (ix === 0 && iz === 0) face('z', -3.0); if (ix === 1 && iz === 0) face('x', 3.0); if (ix === 0 && iz === 1) face('x', -3.0);
    },
  }), true);

  // ───────── the Old Fort: a square of wall with a gate to the south, four towers, a keep ─────────
  const FZ = -68;
  wallRun(0, FZ + 12, 0, 7, (ix) => ix >= 2 && ix <= 4); wallRun(0, FZ - 12, Math.PI, 7);
  wallRun(-12, FZ, -H, 7); wallRun(12, FZ, H, 7);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(sx * 12, FZ + sz * 12, 3, PAL.tileSlate, SP, (k, ix, iz, lv) => { if (lv === 2) { k.box(-sx * 1.56, 7.2, 0, 0.05, 2.6, 1.1, PAL.red, { jit: 0 }); k.box(-sx * 1.58, 7.6, 0, 0.03, 0.7, 0.7, PAL.gold, { ink: false, jit: 0 }); k.box(-sx * 1.6, 8.55, 0, 0.1, 0.1, 1.4, PAL.timberDk); } });
  keep(S.building({ x: 0, z: FZ - 6.5, yaw: 0, nx: 2, nz: 2, levels: 3, style: 'city', P: Object.assign({}, SP, { litChance: 0.4 }), roof: { kind: crenel, rise: 0.9 }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'arch' : 'blank') : d === 3 ? 'windows2' : (lv + d + ix) % 2 ? 'window' : 'blank') }));

  // ───────── Harrow Farm: two barns, the farmhouse, a granary, a windmill ─────────
  timber({ x: 27, z: 55, yaw: 0.25, nx: 3, nz: 2, levels: 2, barn: true });
  timber({ x: 47, z: 67, yaw: -1.25, nx: 2, nz: 2, levels: 2, barn: true });
  timber({ x: 41, z: 47.5, yaw: Math.PI - 0.2, nx: 2, nz: 2, levels: 1 });
  timber({ x: 29.5, z: 69, yaw: 0.6, nx: 1, nz: 1, levels: 2, granary: true });
  // a windmill: a round-shouldered tower, a cap, four sails on the side that faces +z
  const windmill = (x, z, yaw) => keep(S.building({
    x, z, yaw, nx: 1, nz: 1, levels: 3, style: 'timber', P: { wall: PAL.plaster, timber: PAL.timberDk, stone: PAL.stone, tile: PAL.thatch, ridge: PAL.timberDk, accent: PAL.navy, gable: PAL.plaster, trim: PAL.timberDk, litChance: 0.2 },
    feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'door' : 'brace') : d === 3 ? 'plain' : 'window'),
    roof: { rise: 6.2, kind: (k) => {
      k.cyl(0, 9, 0, 2.3, 1.4, 1.5, 8, PAL.thatch, { turn: 0.39 }); k.cyl(0, 10.5, 0, 1.4, 0.2, 0.9, 8, PAL.timberDk, { turn: 0.39 });
      k.box(0, 9.6, 1.9, 0.3, 0.3, 1.6, PAL.timberDk);
      for (let i = 0; i < 4; i++) { const a = 0.5 + i * H; k.box(Math.cos(a + H) * 3.1, 9.6 + Math.sin(a + H) * 3.1, 2.62, 0.16, 6.2, 0.1, PAL.timberDk, { rz: a, jit: 0 }); k.box(Math.cos(a + H) * 3.6 - Math.sin(a + H) * 0.55, 9.6 + Math.sin(a + H) * 3.6 + Math.cos(a + H) * 0.55, 2.66, 1.0, 4.6, 0.04, PAL.cream, { rz: a, jit: 0, ink: false }); }
    } },
  }));
  windmill(54, 45, 2.6);

  // ───────── Miller's Rise: the old mill, the miller's house, a granary ─────────
  windmill(-66, -52, 0.5);
  timber({ x: -55, z: -44, yaw: 2.5, nx: 2, nz: 2, levels: 2, balcony: true });
  timber({ x: -74.5, z: -42, yaw: 0.9, nx: 1, nz: 1, levels: 2, granary: true });

  // ───────── the Blossom Shrine: a red hall on the hilltop, two small shrines, gates on the path ─────────
  timber({ x: 58, z: -67, yaw: 0, nx: 3, nz: 2, levels: 1, timber: PAL.red, wall: PAL.cream, tile: PAL.tileTeal, rise: 3.0 });
  timber({ x: 47.5, z: -62, yaw: 0.5, nx: 1, nz: 1, levels: 1, timber: PAL.red, wall: PAL.cream, tile: PAL.tileTeal, rise: 2.2 });
  timber({ x: 68.5, z: -62, yaw: -0.5, nx: 1, nz: 1, levels: 1, timber: PAL.red, wall: PAL.cream, tile: PAL.tileTeal, rise: 2.2 });

  // ───────── Fisher's Rest: thatched huts by the lake ─────────
  for (const [x, z, nx, nz] of [[-42, 69, 2, 1], [-58.5, 70, 2, 2], [-41, 82, 2, 1], [-59, 83, 2, 1]]) timber({ x, z, yaw: Math.atan2(-50 - x, 76 - z), nx, nz, levels: 1, hut: true, wall: lin('#d9c9a3') });

  timber({ x: -66.5, z: 73, yaw: Math.atan2(-50 + 66.5, 76 - 73), nx: 2, nz: 2, levels: 1, barn: true, wall: lin('#b58a55'), timber: PAL.timberDk, tile: PAL.thatch });      // the boathouse
  timber({ x: -35.5, z: 77, yaw: Math.atan2(-50 + 35.5, 76 - 77), nx: 1, nz: 1, levels: 2, granary: true });      // the smokehouse
  timber({ x: -50, z: 63, yaw: 0, nx: 2, nz: 1, levels: 1, hut: true, wall: lin('#d9c9a3') });
  // Miller's Rise: a bakery, a sack shed, a wheelhouse on the mill pond
  timber({ x: -57, z: -59, yaw: -2.6, nx: 2, nz: 2, levels: 1, shop: true });
  timber({ x: -73, z: -59.5, yaw: 2.4, nx: 2, nz: 1, levels: 1, hut: true });
  timber({ x: -76.5, z: -50.5, yaw: 0, nx: 1, nz: 1, levels: 1, tile: PAL.tileSlate, more: (k, ix, iz, lv) => { if (lv !== 0) return; const ring = (rad) => Array.from({ length: 12 }, (_, j) => [Math.cos(j / 12 * 6.2832) * rad, 1.75 + Math.sin(j / 12 * 6.2832) * rad]); k.prism(ring(1.85), -2.0, -1.72, PAL.wood, 'x'); k.prism(ring(1.5), -2.02, -1.7, PAL.woodLt, 'x', { ink: false }); k.box(-1.86, 1.75, 0, 0.5, 0.3, 0.3, PAL.iron); for (let j = 0; j < 8; j++) { const a = j / 8 * 6.2832; k.box(-1.86, 1.75 + Math.sin(a) * 1.9, Math.cos(a) * 1.9, 0.5, 0.12, 0.5, PAL.timberDk, { rx: -a }); } } });
  // the Blossom Shrine: a bell tower, a treasury, a three-tiered pagoda
  const ShP = Object.assign({}, SP, { wall: PAL.cream, trim: PAL.red, trimDk: lin('#7d1c16'), stone: PAL.stone, accent: PAL.gold, litChance: 0.3, dust: lin('#e9dcc0'), room: lin('#8a5a48') });
  const eaves = (tile) => (k, ix, iz, lv) => { if (lv > 0) { k.box(0, lv * 3 + 0.05, 0, 4.5, 0.16, 4.5, tile); k.box(0, lv * 3 + 0.2, 0, 3.6, 0.16, 3.6, mul(tile, 0.85)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 2.25, lv * 3 + 0.2, sz * 2.25, 0.3, 0.3, 0.3, PAL.gold, { ink: false }); } };
  tower(72, -51, 3, PAL.tileTeal, ShP, eaves(PAL.tileTeal)); tower(45, -73, 2, PAL.tileTeal, ShP, eaves(PAL.tileTeal));
  timber({ x: 71, z: -72.5, yaw: -0.6, nx: 2, nz: 1, levels: 1, timber: PAL.red, wall: PAL.cream, tile: PAL.tileTeal, rise: 2.4 });

  // ───────── things that break and are not houses ─────────
  const stonePieces = [['block', PAL.stone], ['block', PAL.stoneDk], ['block', PAL.stone], ['beam', PAL.timber], ['beam', PAL.timber], ['tile', PAL.tileTeal], ['bit', PAL.stone], ['bit', PAL.stoneLt], ['plank', PAL.wood]];
  const prop = (o) => { OCC.push({ x: o.x, z: o.z, r: Math.max(o.hw, o.hd) + 0.6 }); return S.prop(o); };
  const aWell = (x, z, yaw) => prop({ x, z, yaw, hw: 1.15, hd: 1.15, h: 3.3, hp: 3, P: { wall: PAL.stone, tile: PAL.tileTeal, timber: PAL.timber, stone: PAL.stone, ridge: PAL.gold }, pieces: stonePieces, make: (k) => well(k, { stone: PAL.stone, timber: PAL.timber, tile: PAL.tileTeal, ridge: PAL.gold, wall: PAL.plaster }) });
  const aStall = (x, z, yaw, i) => { const col = PAL.cloth[i % 5]; prop({ x, z, yaw, hw: 1.3, hd: 1.05, h: 2.6, hp: 1, P: { wall: PAL.woodLt, tile: col, timber: PAL.wood, accent: col }, pieces: [['beam', PAL.wood], ['beam', PAL.wood], ['plank', col], ['plank', PAL.white], ['block', PAL.woodLt], ['plank', col], ['bit', PAL.red], ['bit', PAL.gold], ['bit', PAL.leaf], ['plank', PAL.wood]], make: (k, rr) => stall(k, col, rr) }); };
  const aTree = (x, z, h, kind) => { TREES.push([x, z]); const col = kind === 'blossom' ? PAL.blossom : kind === 'autumn' ? PAL.leafAutumn : kind === 'dark' ? PAL.leafDk : PAL.leaf; prop({ x, z, yaw: r() * 6, hw: 0.4, hd: 0.4, h: h + 1.4, hp: 2, lens: 2.4, P: { wall: col, timber: PAL.trunk, dust: mul(col, 0.9) }, pieces: [['beam', PAL.trunk], ['beam', PAL.trunk], ['block', PAL.trunk], ['bit', col], ['bit', col], ['bit', mul(col, 0.85)], ['bit', col], ['bit', col], ['plank', col], ['bit', col]], make: (k, rr) => tree(k, 0, 0, h, col, rr) }); };
  const aLamp = (x, z, yaw, iron) => prop({ x, z, yaw, hw: 0.2, hd: 0.2, h: 3.5, hp: 1, solid: false, lens: 2.5, P: { wall: PAL.iron, timber: iron ? PAL.iron : PAL.timberDk }, pieces: [['beam', iron ? PAL.iron : PAL.timberDk], ['bit', iron ? PAL.glassLit : PAL.red], ['bit', PAL.gold], ['plank', PAL.timberDk]],
    make: (k) => { if (iron) { k.cyl(0, 0, 0, 0.16, 0.11, 0.35, 6, PAL.iron); k.cyl(0, 0.35, 0, 0.065, 0.05, 2.9, 6, PAL.iron); k.box(0, 3.25, 0.28, 0.06, 0.06, 0.66, PAL.iron); k.box(0, 2.96, 0.56, 0.3, 0.44, 0.3, PAL.glassLit, { jit: 0 }); k.box(0, 3.22, 0.56, 0.42, 0.07, 0.42, PAL.iron); } else { k.cyl(0, 0, 0, 0.13, 0.09, 2.9, 6, PAL.wood); k.box(0, 2.9, 0.3, 0.09, 0.09, 0.8, PAL.wood); k.push(new THREE.Matrix4()); lantern(k, 0, 2.5, 0.62, PAL.red); k.pop(); } } });
  const hay = (x, z, s = 1) => prop({ x, z, yaw: r() * 6, hw: 1.1 * s, hd: 1.1 * s, h: 2.0 * s, hp: 1, P: { wall: PAL.thatch, timber: PAL.thatch, dust: lin('#d8c27a') }, pieces: [['bit', PAL.thatch], ['plank', PAL.thatch], ['bit', mul(PAL.thatch, 0.85)], ['plank', PAL.thatch], ['bit', PAL.thatch], ['bit', mul(PAL.thatch, 1.1)], ['plank', mul(PAL.thatch, 0.9)]], make: (k) => { k.cyl(0, 0, 0, 1.2 * s, 1.0 * s, 1.1 * s, 9, PAL.thatch); k.blob(0, 1.1 * s, 0, 1.05 * s, mul(PAL.thatch, 1.06), { sy: 0.8 }); } });
  const rock = (x, z, s = 1) => prop({ x, z, yaw: r() * 6, hw: 0.9 * s, hd: 0.8 * s, h: 1.5 * s, hp: 3, P: { wall: PAL.stone, timber: PAL.stoneDk, stone: PAL.stone, dust: lin('#9a958c') }, pieces: [['block', PAL.stone], ['block', PAL.stoneDk], ['bit', PAL.stone], ['bit', PAL.stoneLt], ['block', PAL.stone], ['bit', PAL.stoneDk]], make: (k) => { k.blob(0, 0.55 * s, 0, 0.95 * s, PAL.stone, { sy: 0.8 }); k.blob(0.6 * s, 0.3 * s, 0.3 * s, 0.55 * s, PAL.stoneDk, { sy: 0.8 }); } });
  const stoneLantern = (x, z) => prop({ x, z, yaw: 0, hw: 0.4, hd: 0.4, h: 2.1, hp: 2, solid: false, lens: 1.4, P: { wall: PAL.stoneLt, timber: PAL.stone, stone: PAL.stone }, pieces: [['block', PAL.stoneLt], ['block', PAL.stone], ['bit', PAL.glassLit], ['bit', PAL.stoneLt], ['bit', PAL.stone]], make: (k) => { k.box(0, 0.15, 0, 0.8, 0.3, 0.8, PAL.stone); k.cyl(0, 0.3, 0, 0.17, 0.14, 0.9, 6, PAL.stoneLt); k.box(0, 1.28, 0, 0.62, 0.14, 0.62, PAL.stone); k.box(0, 1.56, 0, 0.42, 0.42, 0.42, PAL.glassLit, { jit: 0 }); k.cyl(0, 1.78, 0, 0.56, 0.06, 0.4, 4, PAL.stoneDk, { turn: 0.785 }); } });
  // a gate of two red posts and two beams, on the shrine path
  const gate = (x, z, yaw) => prop({ x, z, yaw, hw: 2.6, hd: 0.35, h: 5.2, hp: 3, solid: false, lens: -1.6, P: { wall: PAL.red, timber: PAL.red, stone: PAL.stone, tile: PAL.timberDk }, pieces: [['beam', PAL.red], ['beam', PAL.red], ['beam', PAL.red], ['plank', PAL.timberDk], ['beam', PAL.red], ['block', PAL.stone], ['bit', PAL.red], ['plank', PAL.timberDk]], make: (k) => { for (const s of [-1, 1]) { k.cyl(s * 2.1, 0, 0, 0.3, 0.3, 0.4, 8, PAL.stone); k.cyl(s * 2.1, 0.4, 0, 0.2, 0.17, 4.3, 8, PAL.red); } k.box(0, 4.0, 0, 5.0, 0.26, 0.26, PAL.red); k.box(0, 4.75, 0, 6.2, 0.3, 0.4, PAL.red); k.box(0, 4.98, 0, 6.6, 0.16, 0.56, PAL.timberDk); k.box(0, 4.38, 0, 0.5, 0.6, 0.1, PAL.gold); } });
  // the waystone at the Crossroads, and a signpost
  prop({ x: -6.5, z: 7, yaw: 0.3, hw: 0.9, hd: 0.9, h: 4.2, hp: 4, P: { wall: PAL.stoneLt, timber: PAL.stone, stone: PAL.stone, tile: PAL.gold }, pieces: stonePieces, make: (k) => { k.box(0, 0.25, 0, 1.9, 0.5, 1.9, PAL.stone); k.box(0, 0.65, 0, 1.4, 0.3, 1.4, PAL.stoneLt); k.cyl(0, 0.8, 0, 0.5, 0.36, 2.9, 6, PAL.stoneLt); k.cyl(0, 3.7, 0, 0.62, 0.05, 0.6, 6, PAL.gold); for (let j = 0; j < 4; j++) glyph(k, 0, 2.9 - j * 0.5, 0.47, 0.34, r, PAL.red); } });
  prop({ x: 5.4, z: -5.6, yaw: 0, hw: 0.25, hd: 0.25, h: 3.2, hp: 1, solid: false, lens: 2.0, P: { wall: PAL.wood, timber: PAL.wood }, pieces: [['beam', PAL.wood], ['plank', PAL.woodLt], ['plank', PAL.woodLt], ['bit', PAL.wood]], make: (k) => { k.cyl(0, 0, 0, 0.11, 0.09, 3.0, 6, PAL.wood); for (let j = 0; j < 4; j++) k.box(0.55 * (j % 2 ? -1 : 1), 2.7 - j * 0.32, 0, 1.1, 0.22, 0.06, PAL.woodLt, { ry: j * 0.8 }); } });
  aWell(6.4, 7.2, 0.4); aStall(-6.6, -8.4, 0.2, 0); aStall(7.6, -8.8, -0.1, 2);
  // Willowbrook's well, market and lamps
  aWell(VX + 1.6, -6.6, 0.4);
  [[8.6, 8.4, 2.5], [12.8, 9.6, 2.9], [9.6, 12.6, 1.2]].forEach(([x, z, yaw], i) => aStall(VX + x, z, yaw, i + 1));
  for (const [x, z] of [[6.8, -5.4], [-6.6, -5.6], [-6.8, 5.6], [5.2, 6.4]]) aLamp(VX + x, z, Math.atan2(-x, -z), false);
  for (const [x, z] of [[-3.6, 7.4], [15.5, -15.5], [-15.0, -13.2], [-15.5, 15.2], [16.5, 16.5]]) aTree(VX + x, z, 4.6, x < 0 ? 'blossom' : 'leaf');
  // the Quarter's fountain, lamps and trees
  prop({ x: CX, z: 8.6, yaw: 0, hw: 1.7, hd: 1.7, h: 2.3, hp: 3, P: { wall: PAL.stoneLt, stone: PAL.stone, timber: PAL.stone, tile: lin('#3f7fa3') }, pieces: [['block', PAL.stoneLt], ['block', PAL.stone], ['block', PAL.stoneLt], ['slabB', PAL.stoneLt], ['block', PAL.stone], ['bit', lin('#7fc4e0')], ['bit', lin('#7fc4e0')], ['bit', PAL.stoneLt], ['bit', lin('#bfe6f5')], ['bit', PAL.stone]],
    make: (k) => { k.cyl(0, 0, 0, 1.75, 1.7, 0.55, 14, PAL.stoneLt); k.cyl(0, 0.55, 0, 1.82, 1.82, 0.1, 14, PAL.stone); k.cyl(0, 0.56, 0, 1.5, 1.5, 0.06, 14, lin('#3f7fa3'), { ink: false }); k.cyl(0, 0.5, 0, 0.3, 0.22, 1.2, 8, PAL.stoneLt); k.cyl(0, 1.7, 0, 0.3, 0.85, 0.14, 10, PAL.stone); k.cyl(0, 1.84, 0, 0.1, 0.06, 0.5, 6, PAL.gold); } });
  for (const [x, z] of [[4.2, 12.5], [-4.2, 12.5], [4.2, -12.5], [-4.2, -12.5], [24.5, 4.1], [-24.5, -4.1], [24.5, -4.1], [-24.5, 4.1]]) aLamp(CX + x, z, Math.atan2(-x, -z), true);
  for (const [x, z, kind] of [[7.4, -8.6, 'blossom'], [-7.4, 8.6, 'leaf'], [7.4, 8.6, 'autumn'], [-7.4, -8.6, 'leaf']]) aTree(CX + x, z, 4.2, kind);
  // the shrine's gates, lanterns and blossom
  gate(58, -47, 0); gate(58, -39.5, 0);
  for (const s of [-1, 1]) { stoneLantern(58 + s * 3.2, -57.5); stoneLantern(58 + s * 3.2, -43.4); }
  for (const [x, z] of [[49, -54], [67, -54], [45, -69], [71, -69], [52, -74], [64, -74]]) aTree(x, z, 4.8, 'blossom');
  // the farm's hay, the mill's sacks of it, rocks by the fort and the lake
  for (const [x, z, s] of [[33, 63.5, 1], [35.6, 65, 0.8], [21, 62, 1], [50, 56, 0.9], [58, 52, 1], [-60, -40, 0.9], [-70, -46, 1]]) hay(x, z, s);
  for (const [x, z, s] of [[-18, -52, 1.2], [19, -54, 1], [-22, -74, 1.4], [24, -80, 1.1], [-34, 84, 1.2], [-66, 88, 1], [-30, 64, 0.9], [84, 40, 1.2], [-88, 30, 1.1], [30, -30, 1], [-30, 30, 0.9], [-92, -24, 1.3]]) if (free(x, z, 1)) rock(x, z, s);
  // ───────── round 2: the country between the places (the review found it bare) ─────────
  // an orchard of small trees in rows
  const orchard = (cx, cz, yaw, nx, nz, kind) => { const c = Math.cos(yaw), sn = Math.sin(yaw); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const lx = (i - (nx - 1) / 2) * 4.2, lz = (j - (nz - 1) / 2) * 4.2; aTree(cx + lx * c + lz * sn, cz - lx * sn + lz * c, 3.0 + r() * 0.5, kind); } };
  orchard(-27, -18, 0.1, 3, 2, 'blossom'); orchard(24, -42, -0.4, 3, 3, 'blossom'); orchard(16, 43, 0.2, 3, 2, 'autumn'); orchard(72, 32, 0.5, 3, 2, 'leaf'); orchard(-80, 22, -0.2, 2, 3, 'autumn');
  // a tent: a ridge pole, two sloped cloths, a dark mouth
  const tent = (x, z, yaw, col) => prop({ x, z, yaw, hw: 1.5, hd: 1.3, h: 2.2, hp: 1, P: { wall: col, timber: PAL.wood, dust: mul(col, 0.9) }, pieces: [['plank', col], ['plank', col], ['beam', PAL.wood], ['plank', mul(col, 0.85)], ['bit', col], ['beam', PAL.wood], ['bit', PAL.rope]], make: (k) => { k.prism([[-1.3, 0], [1.3, 0], [0, 2.0]], -1.5, 1.5, col, 'x', { cap: mul(col, 0.8) }); k.box(1.52, 0.75, 0, 0.04, 1.4, 0.9, PAL.room, { ink: false }); k.box(0, 2.02, 0, 3.3, 0.09, 0.09, PAL.wood); for (const s of [-1, 1]) k.box(s * 1.6, 1.05, 0, 0.09, 2.1, 0.09, PAL.wood); } });
  const fire = (x, z) => prop({ x, z, yaw: 0, hw: 0.6, hd: 0.6, h: 0.9, hp: 1, solid: false, P: { wall: PAL.stoneDk, timber: PAL.timberDk, dust: lin('#3a3632') }, pieces: [['bit', PAL.stoneDk], ['bit', PAL.timberDk], ['bit', lin('#e07b28')], ['bit', PAL.stone]], make: (k, rr) => { for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28; k.box(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55, 0.3, 0.24, 0.26, mul(PAL.stone, 0.8 + rr() * 0.3), { ry: a }); } for (let j = 0; j < 3; j++) k.box(0, 0.2, 0, 0.12, 0.12, 0.9, PAL.timberDk, { ry: j * 1.05, rx: 0.3 }); k.blob(0, 0.5, 0, 0.26, lin('#f08a2c'), { ink: false, sy: 1.5, jit: 0 }); k.blob(0, 0.72, 0, 0.14, lin('#ffd24a'), { ink: false, sy: 1.5, jit: 0 }); } });
  // a travellers' camp north of the Crossroads, a woodcutters' camp to the south-west
  tent(-11, -34, 0.6, PAL.cloth[1]); tent(-16, -40, -0.9, PAL.cloth[2]); tent(-8, -42, 2.4, PAL.cloth[5]); fire(-12, -38.5);
  tent(-30, 36, 1.2, PAL.cloth[0]); tent(-36, 41, -0.4, PAL.cloth[3]); fire(-32, 40.5);
  timber({ x: -38, z: 33, yaw: 0.9, nx: 2, nz: 1, levels: 1, hut: true });
  for (let j = 0; j < 4; j++) { S.block([0.42, 0.42, 2.4], -27 + (j % 2) * 0.46, 0.22 + (j >> 1) * 0.42, 42, 0.3, PAL.trunk); }
  // wayside houses on the four roads
  timber({ x: -29, z: 10.5, yaw: Math.PI + 0.1, nx: 2, nz: 2, levels: 1 }); timber({ x: 28, z: -11, yaw: -0.08, nx: 2, nz: 2, levels: 2, balcony: true });
  timber({ x: 10.5, z: 33, yaw: -H + 0.1, nx: 2, nz: 2, levels: 1 }); timber({ x: -11, z: -24, yaw: H, nx: 2, nz: 1, levels: 1, hut: true });
  // a ruin: old columns and an arch, south of the fort and east of the south road
  const column = (x, z, hgt, broken) => prop({ x, z, yaw: r() * 6, hw: 0.5, hd: 0.5, h: hgt, hp: 2, lens: 1.2, P: { wall: PAL.stoneLt, timber: PAL.stone, stone: PAL.stone, dust: lin('#b9b3a6') }, pieces: [['block', PAL.stoneLt], ['block', PAL.stone], ['block', PAL.stoneLt], ['bit', PAL.stone], ['bit', PAL.stoneLt], ['block', PAL.stone]], make: (k) => { k.box(0, 0.15, 0, 1.1, 0.3, 1.1, PAL.stone); k.cyl(0, 0.3, 0, 0.4, 0.34, hgt - 0.6, 8, PAL.stoneLt); if (broken) k.cyl(0, hgt - 0.3, 0, 0.34, 0.2, 0.3, 6, PAL.stone, { turn: 0.5 }); else k.box(0, hgt - 0.15, 0, 1.0, 0.3, 1.0, PAL.stone); } });
  const arch = (x, z, yaw) => prop({ x, z, yaw, hw: 2.4, hd: 0.5, h: 4.6, hp: 3, solid: false, lens: -1.4, P: { wall: PAL.stoneLt, timber: PAL.stone, stone: PAL.stone, dust: lin('#b9b3a6') }, pieces: [['block', PAL.stoneLt], ['block', PAL.stone], ['slabA', PAL.stoneLt], ['block', PAL.stoneLt], ['block', PAL.stone], ['bit', PAL.stone], ['bit', PAL.stoneLt], ['slabB', PAL.stone]], make: (k) => { for (const s of [-1, 1]) { k.box(s * 2.0, 1.8, 0, 0.8, 3.6, 0.8, PAL.stoneLt); k.box(s * 2.0, 0.2, 0, 1.1, 0.4, 1.1, PAL.stone); } k.box(0, 3.95, 0, 4.9, 0.7, 0.85, PAL.stone); k.box(0, 4.42, 0, 5.3, 0.24, 1.0, PAL.stoneLt); k.box(0, 3.5, 0, 0.6, 0.5, 0.9, PAL.stoneLt); } });
  arch(14, -47, 0.4); for (const [x, z, hh, b] of [[10, -43, 3.8, false], [18.5, -43.5, 2.4, true], [20, -50, 3.8, false], [12, -52, 1.6, true], [16, -55, 3.2, true]]) column(x, z, hh, b);
  arch(18, 22, -0.5); for (const [x, z, hh, b] of [[22, 18, 3.4, false], [13.5, 26.5, 2.0, true], [24, 25, 3.0, true]]) column(x, z, hh, b);
  // standing stones in a ring, west of the lake track
  for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28 + 0.2, x = -22 + Math.cos(a) * 4.6, z = 86 + Math.sin(a) * 4.6, hh = 2.2 + (j % 3) * 0.7; prop({ x, z, yaw: -a, hw: 0.55, hd: 0.4, h: hh, hp: 3, lens: 1.0, P: { wall: PAL.stoneDk, timber: PAL.stone, stone: PAL.stoneDk, dust: lin('#8a857c') }, pieces: [['block', PAL.stoneDk], ['block', PAL.stone], ['slabB', PAL.stoneDk], ['bit', PAL.stone], ['bit', PAL.stoneDk]], make: (k, rr) => { k.box(0, hh / 2, 0, 0.95, hh, 0.6, mul(PAL.stoneDk, 0.9 + rr() * 0.25), { rz: (rr() - 0.5) * 0.12, rx: (rr() - 0.5) * 0.1 }); k.box(0, 0.12, 0, 1.2, 0.24, 0.9, PAL.stone); } }); }
  // the fort's yard: a well, tents, a training post or two
  aWell(-6, FZ + 4, 0.2); tent(6.5, FZ + 5.5, 2.2, PAL.cloth[0]); tent(7, FZ - 1, 1.4, PAL.cloth[3]);
  for (const [x, z] of [[-6.5, FZ - 3], [-3.5, FZ - 4.5]]) prop({ x, z, yaw: r() * 3, hw: 0.4, hd: 0.4, h: 2.0, hp: 1, solid: false, P: { wall: PAL.thatch, timber: PAL.wood }, pieces: [['beam', PAL.wood], ['bit', PAL.thatch], ['bit', PAL.thatch], ['plank', PAL.wood]], make: (k) => { k.cyl(0, 0, 0, 0.1, 0.09, 1.9, 6, PAL.wood); k.box(0, 1.45, 0, 1.3, 0.1, 0.1, PAL.wood); k.cyl(0, 0.9, 0, 0.3, 0.3, 0.75, 8, PAL.thatch); k.blob(0, 1.85, 0, 0.24, PAL.thatch); } });
  // Fisher's Rest: racks of drying fish, a jetty
  const rack = (x, z, yaw) => prop({ x, z, yaw, hw: 1.6, hd: 0.35, h: 2.1, hp: 1, solid: false, P: { wall: PAL.wood, timber: PAL.wood }, pieces: [['beam', PAL.wood], ['beam', PAL.wood], ['bit', lin('#b9c4cc')], ['bit', lin('#b9c4cc')], ['plank', PAL.rope]], make: (k) => { for (const s of [-1, 1]) { k.box(s * 1.5, 1.0, 0, 0.1, 2.0, 0.1, PAL.wood); } k.box(0, 1.95, 0, 3.2, 0.08, 0.08, PAL.wood); k.box(0, 1.2, 0, 3.0, 0.05, 0.05, PAL.rope, { ink: false }); for (let j = 0; j < 6; j++) { k.box(-1.25 + j * 0.5, 1.62, 0, 0.14, 0.5, 0.05, lin('#b9c4cc'), { ink: false }); k.box(-1.25 + j * 0.5, 0.92, 0, 0.14, 0.46, 0.05, lin('#9fb0ba'), { ink: false }); } } });
  rack(-46, 70, 0.3); rack(-53, 81, 1.3); rack(-44, 86.5, -0.4); rack(-62, 77.5, 0.9);
  prop({ x: -52.3, z: 90.3, yaw: Math.atan2(-1, -1), hw: 2.6, hd: 0.9, h: 0.8, hp: 2, solid: false, P: { wall: PAL.woodLt, timber: PAL.wood }, pieces: [['plank', PAL.woodLt], ['plank', PAL.woodLt], ['beam', PAL.wood], ['plank', PAL.wood], ['beam', PAL.wood]], make: (k) => { k.box(0, 0.55, 0, 5.2, 0.1, 1.7, PAL.woodLt); for (const sx of [-2.2, 0, 2.2]) for (const sz of [-0.75, 0.75]) k.cyl(sx, 0, sz, 0.1, 0.1, 0.9, 6, PAL.wood); } });
  // the shrine: more lanterns on the path, a third gate at the road
  gate(53.6, -34.5, -0.37); for (const s of [-1, 1]) { stoneLantern(58 + s * 3.2, -50.5); stoneLantern(58 + s * 5.5, -61.5); }
  // the mill: sacks and a cart; more hay
  hay(-52, -50, 0.8); hay(-70, -64, 1);
  // relics: ten chests tucked away. Break one open for what is in it (openworld.js)
  for (const [x, z, yaw] of [[21.5, -16.5, 0.4], [-7.5, FZ - 9, 0.4], [58, -73.5, 0], [-68, 79.5, 0.8], [-79.5, -53, 0.3], [22, 61, 1.2], [CX + 22.5, 13.5, 0.2], [16, -51.5, 2.1], [-22, 86, 0.5], [-39.5, 30, 0.9]]) {
    const b = S.prop({ x, z, yaw, hw: 0.55, hd: 0.4, h: 0.8, hp: 1, solid: false, P: { wall: PAL.wood, timber: PAL.gold, dust: lin('#e9c66a') }, pieces: [['plank', PAL.wood], ['plank', PAL.woodLt], ['bit', PAL.gold], ['bit', PAL.gold], ['bit', PAL.gold], ['plank', PAL.wood]], make: (k) => { k.box(0, 0.26, 0, 1.0, 0.52, 0.66, PAL.wood); k.box(0, 0.62, 0, 1.04, 0.22, 0.7, PAL.woodLt); for (const s of [-0.34, 0.34]) k.box(s, 0.38, 0, 0.1, 0.78, 0.72, PAL.gold); k.box(0, 0.44, 0.35, 0.16, 0.2, 0.05, PAL.gold); } });
    b.once = true; S.open.chests.push({ x, z, cell: b.cells[0] }); OCC.push({ x, z, r: 1.2 });
  }
  // ───────── round 4 (Ray: "make each hero in unique spot make open world map bigger differnet themed") ─────────
  // Eight themed regions ring the Vale, from 113 m out to 196 m. Each hero who lives out there has a home or a landmark
  // of its own; the hero stands in front of it, on the side toward the middle of the map.
  const ICE = lin('#bfe6f5'), SNOW = lin('#f2f6fa'), RUST = lin('#8a4a2a'), STEEL = lin('#6f7780'), BASALT = lin('#2e2a2c'), LAVA = lin('#ff7a1a'), SANDST = lin('#c9a66a'), CACT = lin('#5f9a52'), DEADW = lin('#3a2e2a'), NIGHT = lin('#2a2438');
  const CRYS = [lin('#b26bff'), lin('#6fd0ff'), lin('#ff8ad0'), lin('#8affc8'), lin('#ffe27a')], SHROOM = [lin('#c04a8a'), lin('#7a3e9a'), lin('#d9a441')];
  const PO = (deg, rad) => [Math.cos(deg * Math.PI / 180) * rad, Math.sin(deg * Math.PI / 180) * rad];
  const bits = (c, d) => [['bit', c], ['bit', d || mul(c, 0.8)], ['block', c], ['bit', c], ['slabB', d || c], ['bit', c]];
  const spike = (x, z, h, col, n = 3) => prop({ x, z, yaw: r() * 6, hw: 0.7, hd: 0.7, h, hp: 2, lens: 1.2, P: { wall: col, timber: mul(col, 0.7), stone: col, dust: mix(col, [1, 1, 1], 0.4) }, pieces: bits(col), make: (k, rr) => { for (let j = 0; j < n; j++) { const a = j * 2.2 + rr(), d = j ? 0.35 + rr() * 0.3 : 0, hh = h * (j ? 0.45 + rr() * 0.35 : 1); k.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, 0.36 - j * 0.04, 0.03, hh, 5, mul(col, 0.85 + rr() * 0.3), { turn: rr() * 3 }); } } });
  const deadTree = (x, z, h, col = DEADW) => prop({ x, z, yaw: r() * 6, hw: 0.35, hd: 0.35, h, hp: 2, lens: 1.6, P: { wall: col, timber: col, dust: mul(col, 1.5) }, pieces: [['beam', col], ['beam', col], ['plank', col], ['bit', col], ['beam', col]], make: (k, rr) => { k.cyl(0, 0, 0, 0.24, 0.12, h * 0.72, 6, col); for (let j = 0; j < 4; j++) { const a = j * 1.6 + rr(); k.box(Math.cos(a) * 0.55, h * (0.5 + j * 0.1), Math.sin(a) * 0.55, 0.1, 1.5, 0.1, col, { rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9 }); } } });
  const cactus = (x, z, h) => prop({ x, z, yaw: r() * 6, hw: 0.4, hd: 0.4, h, hp: 1, lens: 1.2, P: { wall: CACT, timber: CACT, dust: lin('#a9c27a') }, pieces: [['block', CACT], ['bit', CACT], ['bit', CACT], ['block', CACT]], make: (k) => { k.cyl(0, 0, 0, 0.3, 0.26, h, 8, CACT); k.blob(0, h, 0, 0.27, CACT); for (const s of [-1, 1]) { k.box(s * 0.5, h * 0.5, 0, 0.5, 0.2, 0.2, CACT); k.cyl(s * 0.72, h * 0.5, 0, 0.16, 0.15, h * 0.32, 6, CACT); } } });
  const scrap = (x, z, s = 1) => prop({ x, z, yaw: r() * 6, hw: 1.3 * s, hd: 1.1 * s, h: 1.6 * s, hp: 2, P: { wall: RUST, timber: STEEL, stone: STEEL, dust: lin('#6a4a3a') }, pieces: [['plank', RUST], ['block', STEEL], ['beam', STEEL], ['plank', RUST], ['bit', STEEL], ['bit', RUST], ['slabA', RUST]], make: (k, rr) => { for (let j = 0; j < 9; j++) k.box((rr() - 0.5) * 2 * s, 0.2 + rr() * 1.1 * s, (rr() - 0.5) * 1.6 * s, (0.4 + rr() * 0.9) * s, (0.2 + rr() * 0.5) * s, (0.4 + rr() * 0.8) * s, j % 3 ? mul(RUST, 0.7 + rr() * 0.5) : mul(STEEL, 0.8 + rr() * 0.3), { ry: rr() * 3, rz: (rr() - 0.5) * 0.8 }); k.cyl(0.4 * s, 0, 0.2 * s, 0.4 * s, 0.4 * s, 0.25, 10, PAL.iron); } });
  const rod = (x, z, h) => prop({ x, z, yaw: 0, hw: 0.25, hd: 0.25, h, hp: 1, solid: false, lens: 1.5, P: { wall: PAL.iron, timber: PAL.iron }, pieces: [['beam', PAL.iron], ['beam', PAL.iron], ['bit', PAL.gold]], make: (k) => { k.cyl(0, 0, 0, 0.3, 0.2, 0.4, 6, PAL.stoneDk); k.cyl(0, 0.4, 0, 0.07, 0.04, h - 0.8, 6, PAL.iron); k.blob(0, h - 0.3, 0, 0.16, PAL.gold); } });
  const grave = (x, z, yaw) => prop({ x, z, yaw, hw: 0.4, hd: 0.22, h: 1.15, hp: 1, solid: false, P: { wall: PAL.stone, timber: PAL.stoneDk, stone: PAL.stone }, pieces: [['block', PAL.stone], ['bit', PAL.stoneLt], ['bit', PAL.stone]], make: (k) => { k.box(0, 0.5, 0, 0.7, 1.0, 0.2, PAL.stone); k.box(0, 1.05, 0, 0.5, 0.16, 0.2, PAL.stoneLt); k.box(0, 0.08, 0.5, 0.8, 0.16, 1.2, lin('#4a4034'), { ink: false }); } });
  const mushroom = (x, z, s, col) => prop({ x, z, yaw: r() * 6, hw: 0.5 * s, hd: 0.5 * s, h: 1.5 * s, hp: 1, solid: false, P: { wall: col, timber: PAL.cream, dust: mul(col, 1.2) }, pieces: [['bit', col], ['bit', PAL.cream], ['bit', col], ['plank', col]], make: (k, rr) => { k.cyl(0, 0, 0, 0.2 * s, 0.15 * s, 1.0 * s, 7, PAL.cream); k.blob(0, 1.05 * s, 0, 0.75 * s, col, { sy: 0.5 }); for (let j = 0; j < 4; j++) k.blob(Math.cos(j * 1.7) * 0.4 * s, 1.3 * s, Math.sin(j * 1.7) * 0.4 * s, 0.1 * s, PAL.cream, { ink: false }); } });
  const pine = (x, z, h, col) => prop({ x, z, yaw: r() * 6, hw: 0.4, hd: 0.4, h, hp: 2, lens: 2.0, P: { wall: col, timber: PAL.trunk, dust: SNOW }, pieces: [['beam', PAL.trunk], ['bit', col], ['bit', SNOW], ['bit', col], ['plank', col], ['bit', SNOW]], make: (k) => { k.cyl(0, 0, 0, 0.2, 0.14, h * 0.3, 6, PAL.trunk); for (let j = 0; j < 3; j++) { k.cyl(0, h * (0.2 + j * 0.24), 0, 1.35 - j * 0.34, 0.06, h * 0.36, 7, col, { turn: j }); k.cyl(0, h * (0.36 + j * 0.24), 0, 0.7 - j * 0.18, 0.04, h * 0.2, 7, SNOW, { turn: j, ink: false }); } } });
  const block = (x, z, yaw, nx, nz, levels, P2, feat) => keep(S.building({ x, z, yaw, nx, nz, levels, style: 'city', P: Object.assign({}, SP, { roofFlat: PAL.stoneDk }, P2), roof: { kind: 'flat' }, feat: feat || ((ix, iz, lv, d) => (lv === 0 && d === 3 && ix === 0 ? 'door' : d === 3 ? 'windows2' : (ix + iz + lv + d) % 2 ? 'window' : 'blank')) }));
  const homes = S.open.homes;
  // one hero's place out in a region: `make` builds its landmark at (x, z) facing the middle of the map
  const home = (id, deg, rad, make, back = 5.5) => { const [hx, hz] = PO(deg, rad), [x, z] = PO(deg, rad + back); homes[id] = [hx, hz]; OCC.push({ x: hx, z: hz, r: 2.2 }); make(x, z, Math.atan2(-x, -z), hx, hz); };
  // things set round a spot, never between the hero and the path
  const ringOf = (x, z, n, r0, r1, fn) => { for (let j = 0, t = 0; j < n && t < n * 8; t++) { const a = r() * 6.28, d = r0 + r() * (r1 - r0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (Math.hypot(px, pz) > R - 5 || !free(px, pz, 1.2)) continue; fn(px, pz, j); j++; } };

  // the Frost Reach (north): snow, ice, pines
  const FROST = { wall: lin('#dfe9f0'), timber: lin('#4a5a6a'), tile: SNOW, ridge: ICE };
  home('isolde', -98, 150, (x, z, yaw) => { tower(x, z, 3, SNOW, Object.assign({}, SP, { wall: lin('#cfe0ea'), trim: ICE })); ringOf(x, z, 4, 4, 8, (a, b) => spike(a, b, 2.4 + r() * 2, ICE)); });
  home('nyra', -82, 172, (x, z, yaw) => { block(x, z, yaw, 2, 1, 1, { wall: lin('#aeb9c4'), trim: STEEL, accent: ICE }); ringOf(x, z, 3, 4, 8, (a, b) => spike(a, b, 3 + r() * 2, lin('#9fd6f2'), 4)); });
  home('yara', -78, 138, (x, z, yaw) => { timber(Object.assign({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true }, FROST)); ringOf(x, z, 3, 4, 8, (a, b) => pine(a, b, 5, PAL.leafDk)); });
  home('brann', -104, 178, (x, z, yaw) => { arch(x, z, yaw); ringOf(x, z, 4, 3, 7, (a, b) => rock(a, b, 1.5 + r() * 0.6)); });
  // the Crystal Fields (north-east): crystal, light, stars
  home('opal', -45, 135, (x, z) => { for (let j = 0; j < 6; j++) spike(x + Math.cos(j) * (1.5 + j * 0.5), z + Math.sin(j) * (1.5 + j * 0.5), 2.5 + (j % 3) * 1.4, CRYS[j % 5], 4); });
  home('lux', -56, 160, (x, z) => { spike(x, z, 8.5, lin('#fff2c0'), 5); ringOf(x, z, 4, 3, 7, (a, b, j) => spike(a, b, 2 + r() * 2, CRYS[j % 5])); });
  home('mira', -36, 158, (x, z, yaw) => { block(x, z, yaw, 2, 1, 2, { wall: PAL.plasterBlue, trim: PAL.white, accent: lin('#6fd0ff'), litChance: 0.8 }, (ix, iz, lv, d) => 'bay'); });
  home('vega', -48, 184, (x, z) => { tower(x, z, 3, PAL.navy, Object.assign({}, SP, { wall: lin('#3a3558'), trim: PAL.gold, litChance: 0.9 })); ringOf(x, z, 3, 4, 8, (a, b, j) => spike(a, b, 2 + r() * 2, CRYS[(j + 1) % 5])); });
  home('orin', -30, 136, (x, z, yaw) => { arch(x, z, yaw); spike(x + 3.4, z + 1, 3.4, CRYS[0]); spike(x - 3.4, z - 1, 3.0, CRYS[1]); });
  home('convergence', -60, 186, (x, z) => { prop({ x, z, yaw: 0.4, hw: 1.0, hd: 1.0, h: 7.5, hp: 5, lens: 1.5, P: { wall: NIGHT, timber: NIGHT, stone: NIGHT, dust: lin('#6a5a8a') }, pieces: bits(NIGHT, lin('#b26bff')), make: (k) => { k.box(0, 3.7, 0, 1.6, 7.4, 1.6, NIGHT); k.box(0, 7.5, 0, 0.9, 0.3, 0.9, lin('#b26bff'), { ink: false, jit: 0 }); k.box(0, 0.2, 0, 2.6, 0.4, 2.6, PAL.stoneDk); } }); });
  // the Iron Yards (east): scrap and machines
  const IRONP = { wall: lin('#6a5a52'), trim: STEEL, trimDk: PAL.iron, accent: RUST, roofFlat: lin('#3a3836') };
  home('mako', -6, 150, (x, z, yaw) => { block(x, z, yaw, 3, 2, 2, IRONP, (ix, iz, lv, d) => (lv === 0 && d === 3 ? 'arch' : 'blank')); scrap(x + 7, z + 3, 1.2); });
  home('ferra', 10, 140, (x, z) => { scrap(x, z, 2.0); ringOf(x, z, 4, 3.5, 8, (a, b) => scrap(a, b, 0.8 + r() * 0.5)); });
  home('vex', 14, 172, (x, z) => { tower(x, z, 3, PAL.iron, Object.assign({}, SP, IRONP)); rod(x + 4, z, 7); rod(x - 4, z + 1, 6); });
  home('kael', -14, 128, (x, z, yaw) => { timber({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true, wall: RUST, timber: PAL.iron, tile: STEEL }); scrap(x - 5, z + 2, 1); });
  home('bando', 2, 182, (x, z) => { tower(x, z, 2, RUST, Object.assign({}, SP, { wall: PAL.wood, trim: PAL.timberDk })); scrap(x + 5, z - 2, 0.9); });
  // the Ember Waste (south-east): fire and ash
  home('ashka', 45, 150, (x, z, yaw) => { timber({ x, z, yaw, nx: 2, nz: 2, levels: 1, barn: true, wall: PAL.brickDk, timber: PAL.iron, tile: BASALT }); spike(x + 6, z, 5.5, BASALT, 4); });
  home('pyra', 34, 168, (x, z, yaw) => { arch(x, z, yaw); for (const [dx, dz, hh, b] of [[4, 2, 3.4, false], [-4, 1, 2.0, true], [5, -3, 1.6, true], [-5, -3, 3.0, true]]) column(x + dx, z + dz, hh, b); });
  home('kestra', 56, 134, (x, z, yaw) => { timber({ x, z, yaw, nx: 1, nz: 1, levels: 1, timber: PAL.red, wall: lin('#3a2a2a'), tile: PAL.tileRust, rise: 2.4 }); ringOf(x, z, 3, 4, 8, (a, b) => deadTree(a, b, 4, BASALT)); });
  home('dyna', 58, 176, (x, z, yaw) => { timber({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true, wall: lin('#5a4a42'), tile: PAL.tileRust }); for (let j = 0; j < 5; j++) S.block([0.62, 0.86, 0.62], x + 4 + (j % 3) * 0.75, 0.43, z + 2 + (j > 2 ? 0.75 : 0), 0, j % 2 ? PAL.red : PAL.wood, true); });
  // the Dune Sea (south): sand and long roads
  home('dune', 92, 160, (x, z, yaw) => { block(x, z, yaw, 2, 1, 1, { wall: SANDST, trim: lin('#a98850'), accent: PAL.teal, roofFlat: lin('#b39058') }); ringOf(x, z, 3, 4, 8, (a, b) => rock(a, b, 1.2)); });
  home('jax', 80, 136, (x, z, yaw) => { timber({ x, z, yaw, nx: 2, nz: 2, levels: 2, balcony: true, shop: true, wall: lin('#c9a273'), tile: lin('#8a5e3a') }); ringOf(x, z, 3, 5, 9, (a, b) => cactus(a, b, 2.2 + r())); });
  home('zara', 100, 134, (x, z, yaw) => { tent(x, z, yaw + H, PAL.cloth[0]); tent(x + 4, z + 2, yaw, PAL.cloth[2]); cactus(x - 4, z + 1, 2.6); });
  home('tarek', 84, 182, (x, z) => { tower(x, z, 2, lin('#a98850'), Object.assign({}, SP, { wall: SANDST, trim: lin('#a98850') })); column(x + 4, z + 1, 3.4, false); column(x - 4, z - 1, 2.0, true); });
  // the Tide Coast (south-west): the lake's far shores
  home('maren', 141, 178, (x, z, yaw) => { timber({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true, wall: lin('#d9e6e0'), tile: PAL.tileTeal }); rack(x + 5, z, 0.4); }, 4.5);
  home('nami', 124.5, 170, (x, z, yaw) => { prop({ x, z, yaw: 0.5, hw: 3.4, hd: 1.3, h: 3.2, hp: 4, P: { wall: PAL.wood, timber: PAL.timberDk, dust: lin('#7a8f9a') }, pieces: [['plank', PAL.wood], ['plank', PAL.woodLt], ['beam', PAL.timberDk], ['plank', PAL.wood], ['beam', PAL.timberDk], ['bit', PAL.wood], ['plank', PAL.woodLt]], make: (k) => { k.box(0, 0.7, 0, 6.6, 1.4, 2.2, PAL.wood, { rz: 0.14 }); k.box(-2.2, 1.7, 0, 1.6, 0.9, 2.0, PAL.woodLt, { rz: 0.14 }); k.cyl(0.8, 1.2, 0, 0.14, 0.1, 4.2, 6, PAL.timberDk, { }); k.box(0.8, 3.6, 0, 0.1, 0.1, 2.6, PAL.timberDk); k.box(0.8, 2.9, 0.2, 0.04, 1.6, 1.8, PAL.cream, { ink: false }); } }); }, 4.5);
  home('slick', 119, 178, (x, z) => { rock(x, z, 1.8); rock(x + 2.4, z + 1, 1.2); rock(x - 2.2, z + 1.4, 1.1); }, 4);
  // the Shadow Mire (west): shadow and rot
  const MIREP = { wall: lin('#4a4450'), timber: lin('#1f1a22'), tile: lin('#2f2a3a'), ridge: lin('#7a5aa0') };
  home('moro', 180, 150, (x, z) => { for (let j = 0; j < 5; j++) column(x + Math.cos(j * 1.26) * 3.2, z + Math.sin(j * 1.26) * 3.2, 3 + (j % 3), j % 2 === 0); });
  home('noct', 168, 178, (x, z, yaw) => { arch(x, z, yaw); deadTree(x + 4.5, z, 5); deadTree(x - 4.5, z + 1, 4.2); });
  home('vesper', 192, 132, (x, z, yaw) => { timber(Object.assign({ x, z, yaw, nx: 2, nz: 2, levels: 1 }, MIREP)); ringOf(x, z, 3, 5, 9, (a, b) => deadTree(a, b, 4 + r() * 2)); });
  home('thorne', 196, 170, (x, z, yaw) => { for (let j = 0; j < 7; j++) grave(x - 4.5 + (j % 4) * 3, z + (j > 3 ? 3 : 0), yaw); deadTree(x, z - 3, 5.5, lin('#d9d2c0')); });
  home('ume', 172, 136, (x, z, yaw) => { timber(Object.assign({ x, z, yaw, nx: 1, nz: 1, levels: 1 }, MIREP)); ringOf(x, z, 6, 3, 8, (a, b, j) => mushroom(a, b, 1 + r() * 1.4, SHROOM[j % 3])); });
  home('vesna', 186, 186, (x, z) => { prop({ x, z, yaw: 0, hw: 1.6, hd: 1.1, h: 1.6, hp: 3, P: { wall: PAL.stoneDk, timber: PAL.red, stone: PAL.stoneDk }, pieces: bits(PAL.stoneDk, PAL.red), make: (k) => { k.box(0, 0.5, 0, 3.0, 1.0, 1.8, PAL.stoneDk); k.box(0, 1.06, 0, 3.3, 0.14, 2.1, PAL.stone); k.box(0, 1.15, 0, 2.4, 0.04, 1.2, PAL.red, { ink: false }); for (const s of [-1, 1]) k.cyl(s * 1.9, 0, 0, 0.16, 0.12, 2.4, 6, PAL.iron); } }); deadTree(x + 5, z + 1, 5); });
  home('hex', 200, 152, (x, z, yaw) => { tent(x, z, yaw + H, lin('#3a2a4a')); deadTree(x + 4, z + 1, 6, lin('#2a2030')); ringOf(x, z, 3, 3, 7, (a, b, j) => mushroom(a, b, 0.8, SHROOM[1])); });
  // the Storm Heights (north-west): thunder and stone
  home('brakk', -135, 150, (x, z) => { for (let j = 0; j < 6; j++) rock(x + Math.cos(j * 1.05) * 3.6, z + Math.sin(j * 1.05) * 3.6, 1.6 + (j % 2) * 0.7); });
  home('fenn', -124, 134, (x, z, yaw) => { arch(x, z, yaw); rock(x + 4, z + 1, 1.6); rock(x - 4, z, 1.4); });
  home('sable', -146, 172, (x, z) => { tower(x, z, 2, PAL.tileSlate, Object.assign({}, SP, { wall: lin('#8f9498') })); rod(x + 3.5, z, 9); rod(x - 3.5, z + 1, 8); rod(x, z + 4, 7); });
  home('kova', -128, 180, (x, z, yaw) => { tent(x, z, yaw + H, lin('#8a6a4a')); tent(x + 4, z - 2, yaw + 0.6, lin('#6a5238')); rock(x - 4, z + 1, 1.3); });
  // a relic chest in every region, a little way behind somebody's home
  for (const [deg, rad] of [[-98, 161], [-36, 168], [10, 150], [45, 161], [80, 147], [141, 187], [192, 142], [-146, 181]]) { const [x, z] = PO(deg, rad); const b = S.prop({ x, z, yaw: r() * 3, hw: 0.55, hd: 0.4, h: 0.8, hp: 1, solid: false, P: { wall: PAL.wood, timber: PAL.gold, dust: lin('#e9c66a') }, pieces: [['plank', PAL.wood], ['plank', PAL.woodLt], ['bit', PAL.gold], ['bit', PAL.gold], ['bit', PAL.gold], ['plank', PAL.wood]], make: (k) => { k.box(0, 0.26, 0, 1.0, 0.52, 0.66, PAL.wood); k.box(0, 0.62, 0, 1.04, 0.22, 0.7, PAL.woodLt); for (const s of [-0.34, 0.34]) k.box(s, 0.38, 0, 0.1, 0.78, 0.72, PAL.gold); k.box(0, 0.44, 0.35, 0.16, 0.2, 0.05, PAL.gold); } }); b.once = true; S.open.chests.push({ x, z, cell: b.cells[0] }); OCC.push({ x, z, r: 1.2 }); }
  // ───────── round 5 (Ray: "improve ... map design"): a landmark and a hamlet in every region ─────────
  // Until now a region was single homes and scattered props. Each now has one big thing to steer by and four houses of
  // its own make round it, all in breakable cells. place() takes the nearest open ground to where a thing is wanted.
  const place = (deg, rad, pad) => { for (let t = 0; t < 260; t++) { const d = Math.sqrt(t) * 2.1, a = t * 2.4, [px, pz] = PO(deg, rad), x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d, q = Math.hypot(x, z); if (q > 114 + pad && q < R - 2 - pad * 0.6 && free(x, z, pad)) { OCC.push({ x, z, r: pad * 0.55 }); return [x, z, Math.atan2(-x, -z)]; } } return null; };
  const spikes = (col, hs) => (k, RR, ix, iz) => { const xc = (ix - (RR.nx - 1) / 2) * 3, zc = (iz - (RR.nz - 1) / 2) * 3, e = Math.abs(ix - (RR.nx - 1) / 2) + Math.abs(iz - (RR.nz - 1) / 2), h = hs[Math.min(hs.length - 1, Math.round(e))]; k.box(xc, RR.H + 0.12, zc, 3.1, 0.24, 3.1, mul(col, 0.8)); k.cyl(xc, RR.H + 0.2, zc, 1.75, 0.05, h, 6, col, { turn: e }); };
  const tilt = (k, x, y, z, ax, az, fn) => { k.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ax, 0, az)).setPosition(x, y, z)); fn(); k.pop(); };
  const big = (x, z, yaw, hw, h, P, pcs, make, hp = 8) => prop({ x, z, yaw, hw, hd: hw, h, hp, lens: hw + 1, P, pieces: pcs.concat(pcs, pcs), make });
  const LAND = {
    frost: (x, z, yaw) => {      // the Winter Keep: an ice hall under a cluster of spires, four towers
      const P = Object.assign({}, SP, { wall: lin('#cfe3ee'), trim: ICE, trimDk: lin('#8fb9d0'), accent: lin('#3f7fb0'), litChance: 0.7 });
      keep(S.building({ x, z, yaw, nx: 3, nz: 3, levels: 3, style: 'city', P, roof: { kind: spikes(ICE, [9, 5.5, 3.4]), rise: 9 }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 && ix === 1 ? 'arch' : 'blank') : d === 3 || (ix + lv) % 2 ? 'windows2' : 'window') }));
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = Math.cos(yaw), q = Math.sin(yaw), u = a * 8.2, v = b * 8.2; tower(x + u * c + v * q, z - u * q + v * c, b > 0 ? 2 : 3, SNOW, P); }
    },
    crystal: (x, z, yaw) => {      // the Great Geode: a burst of crystals as high as a house, a star tower beside it
      big(x, z, yaw, 2.6, 15, { wall: CRYS[0], timber: CRYS[1], stone: CRYS[2], dust: lin('#e9d9ff') }, bits(CRYS[0], CRYS[1]), (k) => { for (let j = 0; j < 11; j++) { const a = j * 0.571, lean = j ? 0.3 + (j % 3) * 0.17 : 0, h = j ? 7 + (j * 37 % 6) : 15; tilt(k, Math.cos(a) * (j ? 1.3 : 0), -0.4, Math.sin(a) * (j ? 1.3 : 0), Math.sin(a) * lean, -Math.cos(a) * lean, () => { k.cyl(0, 0, 0, 0.55, 0.85, h * 0.72, 6, mul(CRYS[j % 5], 0.95)); k.cyl(0, h * 0.72, 0, 0.85, 0.03, h * 0.28, 6, mix(CRYS[j % 5], [1, 1, 1], 0.35)); }); } k.cyl(0, 0, 0, 3.2, 2.7, 0.5, 9, lin('#6a5a86')); });
      const c = Math.cos(yaw), q = Math.sin(yaw), P = Object.assign({}, SP, { wall: lin('#ded6f2'), trim: PAL.gold, accent: lin('#7a4ad0'), litChance: 0.9 });
      keep(S.building({ x: x + 8.5 * c, z: z - 8.5 * q, yaw, nx: 1, nz: 1, levels: 4, style: 'city', P, roof: { rise: 4, kind: (k) => { k.cyl(0, 12, 0, 2.4, 2.4, 0.3, 12, PAL.gold); k.blob(0, 12.7, 0, 2.0, lin('#7a5ad0'), { sy: 0.95, jit: 0 }); tilt(k, 0.3, 13.2, 0.9, 0.9, 0, () => k.cyl(0, 0, 0, 0.32, 0.46, 2.6, 8, PAL.gold)); } }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'arch' : 'plain') : 'windows2') }));
    },
    iron: (x, z, yaw) => {      // the Foundry: a hall, two stacks, a crane
      const c = Math.cos(yaw), q = Math.sin(yaw), W = (u, v) => [x + u * c + v * q, z - u * q + v * c];
      block(x, z, yaw, 4, 3, 3, Object.assign({}, IRONP, { litChance: 0.9 }), (ix, iz, lv, d) => (lv === 0 && d === 3 && (ix === 1 || ix === 2) ? 'arch' : lv === 1 ? 'windows2' : 'blank'));
      for (const u of [-3.4, 0.6]) { const [a, b] = W(u, -7.2); big(a, b, yaw, 1.2, 17, { wall: PAL.brickDk, timber: PAL.iron, stone: PAL.brick, dust: lin('#5a4a42') }, bits(PAL.brickDk, PAL.brick), (k) => { k.cyl(0, 0, 0, 1.5, 0.95, 15.5, 10, PAL.brickDk); k.cyl(0, 15.5, 0, 1.2, 1.2, 0.8, 10, PAL.iron); for (const y of [4, 8, 12]) k.cyl(0, y, 0, 1.45 - y * 0.03, 1.42 - y * 0.03, 0.4, 10, lin('#c9582a')); for (let j = 0; j < 4; j++) k.blob(0.6 + j * 1.3, 17.6 + j * 1.5, j * 0.4, 1.0 + j * 0.45, mul(lin('#8f8a88'), 1 - j * 0.03), { ink: false, jit: 0 }); }, 5); }
      const [a, b] = W(9.6, 2); big(a, b, yaw, 1.3, 14, { wall: lin('#d9a02a'), timber: PAL.iron, stone: PAL.iron, dust: RUST }, bits(lin('#d9a02a'), PAL.iron), (k) => { const Y = lin('#d9a02a'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 0.9, 6, sz * 0.9, 0.24, 12, 0.24, Y); for (let j = 0; j < 5; j++) for (const sz of [-1, 1]) k.box(0, 1.4 + j * 2.4, sz * 0.9, 2.5, 0.14, 0.14, Y, { rz: j % 2 ? 0.75 : -0.75 }); k.box(-3.6, 12.3, 0, 12.5, 0.7, 0.9, Y); k.box(3.2, 11.9, 0, 1.6, 1.5, 1.4, PAL.iron); k.box(0, 11.4, 0.2, 1.6, 1.5, 1.6, RUST); k.box(-8.4, 9.2, 0, 0.08, 5.6, 0.08, PAL.iron); k.box(-8.4, 6.0, 0, 1.5, 1.2, 1.5, STEEL); }, 5);
    },
    ember: (x, z, yaw) => {      // the Cinder Hall: black stone, lit from inside, thorns of basalt on the roof
      const P = Object.assign({}, SP, { wall: BASALT, trim: lin('#5a3428'), trimDk: lin('#1f1a1c'), stone: lin('#231e20'), accent: LAVA, litChance: 1 }), c = Math.cos(yaw), q = Math.sin(yaw);
      keep(S.building({ x, z, yaw, nx: 4, nz: 3, levels: 3, style: 'city', P, roof: { kind: spikes(lin('#3a3032'), [5.5, 7, 3.6, 2.6]), rise: 7 }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 && (ix === 1 || ix === 2) ? 'arch' : 'blank') : 'windows2') }));
      for (const u of [-1, 1]) big(x + u * 8.4 * c + 5 * q, z - u * 8.4 * q + 5 * c, yaw, 0.9, 5.6, { wall: BASALT, timber: PAL.iron, stone: BASALT, dust: LAVA }, bits(BASALT, LAVA), (k) => { k.cyl(0, 0, 0, 1.0, 0.6, 3.4, 6, BASALT); k.cyl(0, 3.4, 0, 0.7, 1.3, 0.8, 8, PAL.iron); k.blob(0, 4.5, 0, 0.95, LAVA, { sy: 0.9, ink: false, jit: 0 }); k.cyl(0, 4.4, 0, 0.6, 0.05, 1.7, 6, lin('#ffd24a'), { ink: false }); }, 3);
    },
    dune: (x, z, yaw) => {      // the Sun Steps: a stepped temple of three rings, one inside another
      const P = Object.assign({}, SP, { wall: SANDST, trim: lin('#a98850'), trimDk: lin('#8a6a3a'), accent: PAL.teal, roofFlat: lin('#d9b878'), litChance: 0.3 }), ring2 = (n, lv, hole, feat, roof) => keep(S.building({ x, z, yaw, nx: n, nz: n, levels: lv, style: 'city', P, skip: hole ? (ix, iz) => Math.abs(ix - (n - 1) / 2) <= (hole - 1) / 2 && Math.abs(iz - (n - 1) / 2) <= (hole - 1) / 2 : undefined, roof: roof || { kind: 'flat' }, feat }));
      ring2(5, 1, 3, (ix, iz, lv, d) => (d === 3 && ix === 2 ? 'arch' : 'blank')); ring2(3, 2, 1, (ix, iz, lv, d) => (lv === 1 && ix === 1 ? 'window' : 'plain'));
      ring2(1, 4, 0, (ix, iz, lv, d) => (lv === 3 ? 'arch' : 'plain'), { rise: 4, kind: (k) => { k.box(0, 12.15, 0, 3.6, 0.3, 3.6, PAL.gold); k.cyl(0, 12.3, 0, 2.2, 0.1, 2.0, 4, PAL.teal, { turn: 0.785 }); k.pushAt(0, 15.4, 0, 0); k.cyl(0, -0.9, 0, 0.1, 0.1, 0.9, 6, PAL.gold); k.blob(0, 0.9, 0, 0.95, PAL.gold, { sy: 1, jit: 0 }); for (let j = 0; j < 8; j++) { const a = j * 0.785; k.box(Math.cos(a) * 1.45, 0.9 + Math.sin(a) * 1.45, 0, 0.75, 0.2, 0.2, PAL.gold, { rz: a }); } k.pop(); } });
    },
    tide: (x, z, yaw) => {      // the lighthouse
      const P = Object.assign({}, SP, { wall: lin('#f2efe6'), trim: PAL.red, trimDk: lin('#8a2a24'), accent: PAL.red, litChance: 0.7 });
      keep(S.building({ x, z, yaw, nx: 1, nz: 1, levels: 5, style: 'city', P, extra: (k, ix, iz, lv) => { if (lv % 2 && lv < 5) k.box(0, lv * 3 + 0.5, 0, 3.24, 1.0, 3.24, PAL.red); }, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'door' : 'plain') : (lv + d) % 2 ? 'window' : 'plain'), roof: { rise: 6, kind: (k) => { k.box(0, 15.15, 0, 4.4, 0.3, 4.4, PAL.stoneDk); for (const [a, b, w, d] of [[0, 2.1, 4.3, 0.08], [0, -2.1, 4.3, 0.08], [2.1, 0, 0.08, 4.3], [-2.1, 0, 0.08, 4.3]]) k.box(a, 15.95, b, w, 0.08, d, PAL.iron); k.cyl(0, 15.3, 0, 1.25, 1.25, 1.9, 8, PAL.glassLit, { jit: 0 }); for (let j = 0; j < 4; j++) k.box(Math.cos(j * H + 0.785) * 1.3, 16.2, Math.sin(j * H + 0.785) * 1.3, 0.14, 1.9, 0.14, PAL.red); k.cyl(0, 17.2, 0, 1.75, 0.1, 1.9, 8, PAL.red); k.blob(0, 19.2, 0, 0.24, PAL.gold); } } }));
    },
    mire: (x, z, yaw) => {      // the Hollow Tree: dead, huge, hung with lanterns
      const B = lin('#4a3c40'), L2 = lin('#5a4a72');
      big(x, z, yaw, 2.4, 18, { wall: B, timber: DEADW, stone: B, dust: L2 }, [['beam', B], ['beam', DEADW], ['plank', B], ['block', B], ['bit', L2], ['beam', B]], (k) => {
        k.cyl(0, 0, 0, 2.9, 1.7, 5, 9, B); k.cyl(0, 5, 0, 1.7, 1.2, 5.5, 9, B); k.box(0, 1.7, 2.35, 1.5, 2.9, 0.8, lin('#120e14'), { ink: false, jit: 0 });
        for (let j = 0; j < 7; j++) { const a = j * 0.9; tilt(k, Math.cos(a) * 2.2, 0.5, Math.sin(a) * 2.2, Math.sin(a) * 1.15, -Math.cos(a) * 1.15, () => k.cyl(0, -0.4, 0, 0.62, 0.12, 3.4, 6, B)); }
        for (let j = 0; j < 8; j++) { const a = j * 0.785 + 0.3, y = 7 + (j % 4) * 1.2, ln = 0.75 + (j % 3) * 0.16, h = 5.5 + (j % 3) * 1.4; tilt(k, 0, y, 0, Math.sin(a) * ln, -Math.cos(a) * ln, () => { k.cyl(0, 0, 0, 0.62, 0.16, h, 6, B); }); const ex = Math.cos(a) * Math.sin(ln) * h, ez = Math.sin(a) * Math.sin(ln) * h, ey = y + Math.cos(ln) * h; k.blob(ex, ey, ez, 1.5 + (j % 3) * 0.4, mul(L2, 0.8 + (j % 3) * 0.14), { sy: 0.55 }); k.box(ex * 0.9, ey - 1.5, ez * 0.9, 0.05, 2.0, 0.05, PAL.iron, { ink: false }); k.blob(ex * 0.9, ey - 2.6, ez * 0.9, 0.32, lin('#b6ff8a'), { jit: 0 }); }
      });
    },
    storm: (x, z, yaw) => {      // the Thunder Spire: a tall tower crowned with rods, standing stones round it
      const P = Object.assign({}, SP, { wall: lin('#7f868c'), trim: lin('#4f565e'), accent: lin('#ffd84a'), litChance: 0.6 });
      keep(S.building({ x, z, yaw, nx: 2, nz: 2, levels: 5, style: 'city', P, feat: (ix, iz, lv, d) => (lv === 0 ? (d === 3 ? 'arch' : 'blank') : lv === 4 ? 'windows2' : (lv + d + ix) % 2 ? 'window' : 'blank'), roof: { rise: 8, kind: (k, RR, ix, iz) => { const xc = (ix - 0.5) * 3, zc = (iz - 0.5) * 3; k.box(xc, RR.H + 0.2, zc, 3.4, 0.4, 3.4, lin('#4f565e')); k.cyl(xc, RR.H + 0.4, zc, 1.7, 0.2, 4 + ix + iz, 6, PAL.tileSlate, { turn: 0.5 }); k.cyl(xc, RR.H + 4 + ix + iz, zc, 0.1, 0.04, 3.4, 5, PAL.gold); k.blob(xc, RR.H + 7.4 + ix + iz, zc, 0.24, lin('#ffe98a'), { jit: 0 }); } } }));
      for (let j = 0; j < 7; j++) { const a = j * 0.9; prop({ x: x + Math.cos(a) * 8, z: z + Math.sin(a) * 8, yaw: -a, hw: 0.5, hd: 0.8, h: 3.4, hp: 2, P: { wall: PAL.stone, timber: PAL.stoneDk, stone: PAL.stone }, pieces: bits(PAL.stone, PAL.stoneDk), make: (k) => { k.box(0, 1.6 + (j % 3) * 0.2, 0, 0.8, 3.2 + (j % 3) * 0.4, 1.5, mul(PAL.stone, 0.85 + (j % 3) * 0.08), { rz: ((j % 3) - 1) * 0.08 }); k.box(-0.42, 1.9, 0, 0.04, 1.2, 0.2, lin('#ffd84a'), { ink: false, jit: 0 }); } }); }
    },
  };
  // the houses of a region: four of its own make, their doors to the middle of the hamlet
  const CR = (col) => ({ wall: mix(col, [1, 1, 1], 0.62), trim: PAL.white, accent: col, litChance: 0.8 }), pointed = (col, h) => ({ kind: spikes(col, [h, h * 0.75]), rise: h });
  const HUTS = {
    frost: (x, z, yaw, j) => (j === 2 ? keep(S.building({ x, z, yaw, nx: 2, nz: 1, levels: 1, style: 'city', P: Object.assign({}, SP, { wall: lin('#d6e8f2'), trim: ICE, litChance: 0.9 }), roof: { rise: 2.4, kind: (k, RR, ix) => { k.blob((ix - 0.5) * 3, 3.0, 0, 2.15, SNOW, { sy: 0.8, jit: 0 }); } }, feat: (ix, iz, lv, d) => (d === 3 && ix === 0 ? 'arch' : 'blank') })) : timber(Object.assign({ x, z, yaw, nx: 2, nz: j ? 1 : 2, levels: j === 1 ? 2 : 1, shop: j === 0 }, FROST))),
    crystal: (x, z, yaw, j) => keep(S.building({ x, z, yaw, nx: 1 + (j % 2), nz: 1 + (j === 3), levels: 1 + (j < 2), style: 'city', P: Object.assign({}, SP, CR(CRYS[j])), roof: pointed(CRYS[j], 4.2 - j * 0.4), feat: (ix, iz, lv, d) => (lv === 0 && d === 3 && ix === 0 ? 'door' : d === 3 ? 'bay' : 'window') })),
    iron: (x, z, yaw, j) => (j % 2 ? timber({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true, wall: j === 1 ? RUST : lin('#5f6e78'), timber: PAL.iron, tile: STEEL, ridge: PAL.iron }) : block(x, z, yaw, 2, 2, 1 + (j === 0), Object.assign({}, IRONP, { wall: j ? lin('#7d5a46') : PAL.brickDk }))),
    ember: (x, z, yaw, j) => timber({ x, z, yaw, nx: 2, nz: 1 + (j % 2), levels: 1 + (j === 1), wall: j % 2 ? lin('#4a3a38') : lin('#6a4438'), timber: BASALT, tile: j % 2 ? lin('#8a3a22') : BASALT, rise: 2.8, shop: j === 0, ridge: lin('#c9582a') }),
    dune: (x, z, yaw, j) => (j === 3 ? timber({ x, z, yaw, nx: 2, nz: 1, levels: 1, hut: true, wall: lin('#e2c795'), tile: PAL.red, timber: PAL.wood }) : keep(S.building({ x, z, yaw, nx: 2, nz: 2 - (j % 2), levels: 1 + (j === 0), style: 'city', P: Object.assign({}, SP, { wall: j ? lin('#e2c795') : lin('#d8b27a'), trim: lin('#a98850'), accent: PAL.teal, roofFlat: lin('#c9a66a'), awning: PAL.red, sign: PAL.teal }), roof: j === 1 ? { rise: 2.6, kind: (k, RR, ix) => { k.box((ix - 0.5) * 3, 3.1, 0, 3.1, 0.2, 3.2, lin('#a98850')); if (ix === 0) k.blob(-1.5, 3.4, 0, 1.35, PAL.teal, { sy: 1, jit: 0 }); } } : { kind: 'flat' }, feat: (ix, iz, lv, d) => (lv === 0 && d === 3 ? (ix ? 'shop' : 'arch') : 'window') }))),
    tide: (x, z, yaw, j) => timber({ x, z, yaw, nx: 2, nz: 1, levels: 1 + (j === 0), hut: true, balcony: j === 0, wall: [lin('#d9e6e0'), lin('#8fc0c9'), lin('#f0c9a8'), lin('#e9e0a8')][j], tile: [PAL.tileTeal, PAL.tileRust, PAL.tileTeal, PAL.navy][j], timber: PAL.white }),
    mire: (x, z, yaw, j) => (j === 1 ? tower(x, z, 2, lin('#2f2a3a'), Object.assign({}, SP, { wall: lin('#4f4a56'), trim: lin('#2a2430'), litChance: 0.6 })) : timber(Object.assign({ x, z, yaw, nx: 1 + (j === 0), nz: 1, levels: 1 + (j === 2), rise: 3.4 }, MIREP, { litChance: 0.9 }))),
    storm: (x, z, yaw, j) => timber({ x, z, yaw, nx: 2, nz: 1 + (j === 0), levels: 1, wall: [lin('#a9adb0'), lin('#8f9498'), lin('#b8b2a6'), lin('#9aa0a4')][j], timber: lin('#4a4f56'), tile: j % 2 ? PAL.tileSlate : PAL.thatch, shop: j === 0 }),
  };
  const PADS = { frost: 13, crystal: 10, iron: 13, ember: 10.5, dune: 10.5, tide: 5, mire: 7, storm: 9.5 }, MARK = { frost: 'the Winter Keep', crystal: 'the Great Geode', iron: 'the Foundry', ember: 'the Cinder Hall', dune: 'the Sun Steps', tide: 'the Lighthouse', mire: 'the Hollow Tree', storm: 'the Thunder Spire' };
  S.open.marks = [];
  REGIONS.forEach((G) => {
    const at = place(G.a + (G.a === 180 ? 6 : G.a % 90 ? 4 : 8), 172, PADS[G.id]); if (at) { LAND[G.id](...at); S.open.marks.push({ x: at[0], z: at[1], name: MARK[G.id], id: G.id }); }
    const c = place(G.a - (G.a % 90 ? 8 : 9), 128, 10) || place(G.a - 10, 150, 8); if (!c) return;
    OCC.pop(); for (let j = 0; j < 4; j++) { const a = j * H + 0.785 + c[2], x = c[0] + Math.cos(a) * 8, z = c[1] + Math.sin(a) * 8; if (Math.hypot(x, z) < 116 || !free(x, z, 3.4)) continue; HUTS[G.id](x, z, Math.atan2(c[0] - x, c[1] - z), j); }
    S.open.marks.push({ x: c[0], z: c[1], hamlet: G.id }); OCC.push({ x: c[0], z: c[1], r: 3 });
  });

  // each region's own things scattered over it
  const FILL = { frost: (x, z, j) => (j % 3 ? pine(x, z, 4.5 + r() * 2, j % 2 ? PAL.leafDk : lin('#5f8f7a')) : spike(x, z, 1.8 + r() * 2.4, ICE)), crystal: (x, z, j) => spike(x, z, 1.6 + r() * 3.4, CRYS[j % 5], 3 + (j % 2)), iron: (x, z, j) => (j % 4 === 3 ? rod(x, z, 6 + r() * 3) : scrap(x, z, 0.7 + r() * 0.8)), ember: (x, z, j) => (j % 3 === 0 ? deadTree(x, z, 3.5 + r() * 2, BASALT) : spike(x, z, 1.5 + r() * 2.6, j % 2 ? BASALT : lin('#4a3030'), 4)), dune: (x, z, j) => (j % 3 === 0 ? rock(x, z, 0.9 + r() * 0.6) : j % 3 === 1 ? cactus(x, z, 1.8 + r() * 1.4) : column(x, z, 1.6 + r() * 2.2, true)), tide: (x, z, j) => (j % 2 ? rock(x, z, 0.8 + r() * 0.6) : aTree(x, z, 4 + r(), 'leaf')), mire: (x, z, j) => (j % 3 === 0 ? mushroom(x, z, 0.8 + r() * 1.2, SHROOM[j % 3]) : deadTree(x, z, 3.6 + r() * 2.6)), storm: (x, z, j) => (j % 4 === 3 ? rod(x, z, 6 + r() * 4) : rock(x, z, 1.0 + r() * 1.3)) };
  REGIONS.forEach((G) => { for (let j = 0, t = 0; j < 42 && t < 320; t++) { const [x, z] = PO(G.a - 21 + r() * 42, 118 + r() * 72); if (!free(x, z, 1.6)) continue; FILL[G.id](x, z, j); j++; } });

  // copses and single trees over the open country
  const KINDS = ['leaf', 'leaf', 'dark', 'autumn', 'leaf', 'dark', 'blossom'];
  for (const [cx, cz, n, rad] of [[-30, -28, 7, 9], [30, 28, 6, 8], [-28, 40, 7, 9], [28, -22, 5, 7], [-88, -36, 6, 8], [86, 46, 7, 9], [84, -44, 6, 8], [-86, 44, 6, 8], [-34, -84, 6, 8], [36, -88, 5, 8], [10, 90, 6, 9], [72, 78, 5, 8]]) {
    for (let i = 0, tries = 0; i < n && tries < 60; tries++) { const a = r() * 6.28, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.hypot(x, z) > RV - 4 || !free(x, z, 1.4)) continue; aTree(x, z, 4.2 + r() * 1.6, KINDS[(r() * KINDS.length) | 0]); i++; }
  }
  for (let i = 0, tries = 0; i < 22 && tries < 300; tries++) { const a = r() * 6.28, d = 20 + r() * (RV - 26), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 2.2)) continue; aTree(x, z, 4.4 + r() * 1.4, KINDS[(r() * KINDS.length) | 0]); i++; }

  // dry-stone walls in short runs beside the roads and round the fields: each run breaks on its own
  const stoneWall = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 4.2)), hw = L / n / 2, yaw = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; prop({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, yaw, hw, hd: 0.32, h: 1.05, hp: 2, P: { wall: PAL.stone, timber: PAL.stoneDk, stone: PAL.stone, dust: lin('#9a958c') }, pieces: [['block', PAL.stone], ['block', PAL.stoneDk], ['block', PAL.stoneLt], ['bit', PAL.stone], ['block', PAL.stone], ['bit', PAL.stoneDk], ['bit', PAL.stoneLt]],
      make: (k, rr) => { for (let c = 0; c < 2; c++) { let u = -hw; while (u < hw - 0.05) { const w = Math.min(hw - u, 0.55 + rr() * 0.5); k.box(u + w / 2, 0.24 + c * 0.47, (rr() - 0.5) * 0.06, w - 0.03, 0.46, 0.5 + rr() * 0.1, mul(PAL.stone, 0.82 + rr() * 0.3), { ry: (rr() - 0.5) * 0.08 }); u += w; } } for (let j = 0; j < 4; j++) k.box(-hw + (j + 0.5) * hw / 2, 1.0, 0, 0.5, 0.16, 0.42, mul(PAL.stoneLt, 0.9 + rr() * 0.15), { rz: (rr() - 0.5) * 0.2 }); } }); }
  };
  for (const [a, b, c, d] of [[-24, -4.9, -37, -4.9], [21, 5, 34, 5], [-4.6, 26, -4.6, 39], [4.6, -26, 4.6, -40], [42, 40, 54, 36], [6, 80, 12.5, 87], [56, 72, 72, 70], [-36, -12, -44, -26], [34, -10, 44, -24], [-30, 54, -40, 62], [78, 26, 92, 30], [-84, -14, -96, -18]]) stoneWall(a, b, c, d);
  // flags over the Quarter's streets and Willowbrook's green
  const flags = (a, b, sag) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), top = Math.max(a[1], b[1]); S.prop({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, yaw: Math.atan2(-dz, dx), hw: L / 2, hd: 0.3, h: top + 0.2, y0: top - sag - 0.6, hp: 1, solid: false, lens: 0.6 - L / 2, P: { wall: PAL.cloth[0], timber: PAL.rope }, pieces: [['plank', PAL.cloth[0]], ['plank', PAL.cloth[1]], ['bit', PAL.cloth[2]], ['bit', PAL.cloth[3]], ['plank', PAL.cloth[4]]], make: (k, rr) => bunting(k, [-L / 2, a[1], 0], [L / 2, b[1], 0], rr, sag) }); };
  flags([CX + 9, 6.4, 3.9], [CX + 9, 6.2, -3.9], 0.9); flags([CX - 9, 6.4, 3.9], [CX - 9, 6.2, -3.9], 0.9); flags([CX + 17, 6.8, 3.9], [CX + 17, 6.6, -3.9], 1.0); flags([CX - 17, 6.8, 3.9], [CX - 17, 6.6, -3.9], 1.0);
  flags([VX + 7.0, 5.6, -6.9], [VX - 6.2, 5.8, -6.9], 1.0);

  // ───────── loose things: fences, barrels, crates, carts, benches. Ordinary sleeping blocks ─────────
  const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.8)), yaw = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n; S.block([0.14, 1.0, 0.14], x0 + (x1 - x0) * t, 0.5, z0 + (z1 - z0) * t, yaw, PAL.wood); if (i < n) { const t2 = (i + 0.5) / n; for (const y of [0.45, 0.82]) S.block([L / n - 0.16, 0.09, 0.07], x0 + (x1 - x0) * t2, y, z0 + (z1 - z0) * t2, yaw, PAL.woodLt); } } };
  const barrel = (x, z) => S.block([0.62, 0.86, 0.62], x, 0.43, z, 0, PAL.wood, true);
  const crate = (x, z, s = 0.7, y = 0) => S.block([s, s, s], x, y + s / 2, z, r() * 0.3, r() < 0.5 ? PAL.woodLt : PAL.wood);
  const cart = (x, z, yaw) => { S.block([1.9, 0.14, 1.1], x, 0.62, z, yaw, PAL.woodLt); for (const s of [-1, 1]) S.block([0.8, 0.8, 0.12], x + s * 0.66 * Math.sin(yaw), 0.4, z + s * 0.66 * Math.cos(yaw), yaw, PAL.timberDk); S.block([0.6, 0.5, 0.6], x - 0.2, 0.95, z, yaw, PAL.gold); };
  const bench = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); S.block([1.7, 0.09, 0.44], x, 0.5, z, yaw, PAL.woodLt); for (const e of [-1, 1]) S.block([0.1, 0.44, 0.4], x + e * 0.7 * c, 0.225, z - e * 0.7 * s, yaw, PAL.iron); };
  fence(49, 50, 61, 50); fence(61, 50, 62, 60); fence(62, 60, 51, 61); fence(20, 66, 20, 74); fence(20, 74, 28, 76);        // the farm's paddock and yard
  fence(VX + 15.6, -4.9, VX + 23.4, -4.4); fence(VX - 16.6, -5.0, VX - 23.6, -4.2); fence(VX - 4.6, 15.2, VX - 4.6, 21.6);
  fence(-10, -18, -20, -18); fence(9, 18.5, 9, 26); fence(-52, -38, -46, -44);
  for (const [x, z] of [[21.6, -8.4], [22.3, -8.9], [-10.6, -8.4], [-11, 9.4], [VX + 6.6, -11.4], [VX - 16.0, 6.3], [VX + 15.2, 11.2], [CX + 9.6, 10.6], [CX - 10.4, -10.8], [CX + 18.4, 10.9], [24, 52.6], [43, 62], [-45, 73.5], [-55, 78], [-58, -47]]) barrel(x, z);
  for (const [x, z] of [[11.6, -8.2], [12.4, -8.7], [-19, 9.2], [VX + 11.0, 15.2], [VX + 6.4, 10.4], [VX - 9.0, 5.4], [CX + 2.6, 10.4], [CX - 11.2, 10.8], [CX + 12.2, -11.3], [31, 51.5], [45, 60.5], [-47, 80], [-62, -45], [3.6, -60], [-4.4, -61]]) crate(x, z);
  crate(12, -8.45, 0.55, 0.71); crate(VX - 9.4, 5.7, 0.55, 0.71);
  cart(-8.6, 4.2, 0.5); cart(VX + 16.6, 6.6, 0.5); cart(CX - 15.4, 3.6, 0.1); cart(34, 54, 1.2);
  bench(CX + 4.6, -8.2, 0.78); bench(CX - 4.6, -8.2, -0.78); bench(3.4, 9.4, 0.3);
  // boats pulled up at Fisher's Rest
  for (const [x, z, yaw] of [[-46, 86, 0.6], [-52.5, 86.5, -0.3]]) { S.block([2.6, 0.36, 0.95], x, 0.2, z, yaw, PAL.woodLt); S.block([2.2, 0.1, 0.6], x, 0.45, z, yaw, PAL.wood); }

  // ───────── scenery that does not break ─────────
  S.scenery((k, rr) => {
    clouds(k, rr, 16); // far hills, each in the colour of the region it stands behind (green ones stood behind the snow and the lava)
    { const reg = (a) => REGIONS[((Math.round((a * 180 / Math.PI + 90) / 45) % 8) + 8) % 8]; for (let row = 0; row < 2; row++) for (let i = 0, n = row ? 16 : 22; i < n; i++) { const a = i / n * 6.283 + rr() * 0.2 + row, d = (row ? 372 : 318) + rr() * 30, s = (row ? 74 : 48) + rr() * 28, c = lin(reg(a).ground); k.blob(Math.cos(a) * d, -s * 0.12, Math.sin(a) * d, s, row ? mix(c, lin('#8fa9c0'), 0.72) : mix(c, lin('#8fa9c0'), 0.35), { sy: (row ? 0.62 : 0.44) + rr() * 0.2, ink: false, jit: 0.03, shadow: false }); } }
    // the edge of the vale: two rows of trees and a hedge, open where the lake is
    const inLake = (x, z, pad = 0) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + pad;
    for (let i = 0; i < 150; i += 3) { const a = i / 150 * 6.2832 + rr() * 0.02, row = i % 2, d = RV + 4.6 + row * 4.2 + rr() * 1.6, x = Math.cos(a) * d, z = Math.sin(a) * d; if (inLake(x, z, 2) || nearRoad(x, z, 1.5)) continue; tree(k, x, z, 5 + rr() * 2.6, [PAL.leaf, PAL.leafDk, PAL.leafDk, PAL.leaf, PAL.leafAutumn][(rr() * 5) | 0], rr); }
    for (let i = 0; i < 180; i += 4) { const a = i / 180 * 6.2832, d = RV + 2.2 + rr() * 0.8, x = Math.cos(a) * d, z = Math.sin(a) * d; if (inLake(x, z, 1) || nearRoad(x, z, 0.5)) continue; bush(k, x, z, 0.9 + rr() * 0.5, rr() < 0.5 ? PAL.leaf : PAL.leafDk); }
    // a gate where each road leaves the vale, barred
    for (const [gx, gz] of [[RV + 3, 0], [-RV - 3, 0], [0, RV + 3]]) {
      k.pushAt(gx, 0, gz, gz ? 0 : H);
      for (const s of [-1, 1]) { k.box(s * 4.3, 2.4, 0, 0.5, 4.8, 0.5, PAL.red); k.box(s * 4.3, 0.25, 0, 0.8, 0.5, 0.8, PAL.stone); }
      k.box(0, 4.3, 0, 9.8, 0.36, 0.42, PAL.red); k.box(0, 5.0, 0, 11.2, 0.4, 0.6, PAL.timberDk);
      roofPiece(k.push(new THREE.Matrix4().makeScale(3.9, 1, 0.75)), { nx: 1, nz: 1, H: 5.2, rise: 0.9, over: 0.5, gable: 0.1, tile: PAL.tileTeal, ridge: PAL.gold, P: { timber: PAL.timberDk, wall: PAL.plaster } }, 0, 0); k.pop();
      k.pop();
    }
    // the lake's pier and reeds
    { const a = Math.atan2(LAKE.z, LAKE.x), dx = Math.cos(a), dz = Math.sin(a); k.pushAt(dx * 108, 0, dz * 108, -a + H); k.box(0, 0.5, 0, 2.2, 0.12, 16, PAL.woodLt); for (let j = 0; j < 6; j++) for (const s of [-1, 1]) k.cyl(s * 1.0, -0.2, -7 + j * 2.8, 0.11, 0.11, 1.1, 6, PAL.wood); k.pop(); }
    for (let i = 0; i < 46; i++) { const a = rr() * 6.28, x = LAKE.x + Math.cos(a) * (LAKE.r - 0.6 + rr() * 1.6), z = LAKE.z + Math.sin(a) * (LAKE.r - 0.6 + rr() * 1.6); if (Math.hypot(x, z) > 150) continue; for (let j = 0; j < 3; j++) k.box(x + (rr() - 0.5) * 0.6, 0.6, z + (rr() - 0.5) * 0.6, 0.05, 1.2 + rr() * 0.5, 0.05, PAL.leafDk, { ink: false, rz: (rr() - 0.5) * 0.2 }); }
    // grass tufts and flowers over the open ground, thicker toward the edge of the vale
    const BLOOM = [PAL.white, lin('#f2d04a'), lin('#e77fa0'), lin('#9c7be0'), lin('#f08a3c')];
    for (let i = 0; i < 620; i++) { const a = rr() * 6.28, d = 12 + Math.sqrt(rr()) * (RV + 4), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 0.4) || inLake(x, z, 1)) continue; const g = mul(rr() < 0.5 ? PAL.leaf : lin('#6fae48'), 0.9 + rr() * 0.3); for (let j = 0; j < 3; j++) k.box(x + (rr() - 0.5) * 0.3, 0.2, z + (rr() - 0.5) * 0.3, 0.07, 0.42 + rr() * 0.22, 0.05, g, { rz: (rr() - 0.5) * 0.7, ry: rr() * 3, ink: false, shadow: false, jit: 0 }); }
    for (let i = 0; i < 90; i++) { const a = rr() * 6.28, d = 14 + Math.sqrt(rr()) * (RV - 6), cx = Math.cos(a) * d, cz = Math.sin(a) * d, col = BLOOM[(rr() * BLOOM.length) | 0]; if (!free(cx, cz, 1.6) || inLake(cx, cz, 2)) continue; for (let j = 0; j < 7; j++) { const x = cx + (rr() - 0.5) * 2.6, z = cz + (rr() - 0.5) * 2.6; k.box(x, 0.16, z, 0.03, 0.32, 0.03, PAL.leafDk, { ink: false, shadow: false, jit: 0 }); k.blob(x, 0.36, z, 0.1, col, { ink: false, shadow: false, jit: 0 }); } }
    // milestones beside the roads
    for (const [x, z] of [[-30, 4.4], [30, -4.4], [3.9, 32], [-3.9, -30], [-3.9, 86], [92, 4.4], [-94, -4.4]]) { k.box(x, 0.45, z, 0.42, 0.9, 0.3, PAL.stoneLt); k.box(x, 0.94, z, 0.5, 0.1, 0.36, PAL.stone); }
    // the shrine hall's steps, low enough to walk over
    k.box(58, 0.07, -62.4, 8.4, 0.14, 2.0, PAL.stoneLt); k.box(58, 0.2, -63.0, 7.2, 0.14, 1.0, PAL.stone);
    // ripples on the lake and the mill pond, lily pads
    for (let i = 0; i < 60; i++) { const a = rr() * 6.28, d = LAKE.r - 1.5 - rr() * 16, x = LAKE.x + Math.cos(a) * d, z = LAKE.z + Math.sin(a) * d; if (Math.hypot(x, z) > 150) continue; k.box(x, 0.05, z, 1.2 + rr() * 2.4, 0.02, 0.09, lin('#a9d4e8'), { ry: rr() * 0.4, ink: false, shadow: false, jit: 0 }); if (i % 4 === 0) k.cyl(x + 1, 0.04, z + 0.8, 0.32, 0.32, 0.02, 7, lin('#5aa05a'), { ink: false, shadow: false }); }
    for (let i = 0; i < 6; i++) { const a = i * 1.05, d = 1 + rr() * 2.6; k.box(-81.5 + Math.cos(a) * d, 0.05, -50.5 + Math.sin(a) * d, 0.9 + rr(), 0.02, 0.08, lin('#a9d4e8'), { ink: false, shadow: false, jit: 0 }); }
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + rr() * 0.2; k.box(-81.5 + Math.cos(a) * 4.7, 0.16, -50.5 + Math.sin(a) * 4.7, 0.6 + rr() * 0.4, 0.32, 0.5, mul(PAL.stone, 0.8 + rr() * 0.3), { ry: -a }); }
    // crops standing in rows on the farm's fields, a scarecrow
    for (const [fx, fz, yaw, n, col] of [[64, 64, 0.1, 8, '#c9b458'], [22, 84, 0.3, 7, '#9cb04c'], [52, 84, -0.2, 7, '#c9b458']]) { k.pushAt(fx, 0, fz, yaw); for (let j = 0; j < n; j++) k.box(0, 0.16, -n + j * 2 + 1, 15, 0.32, 0.8, mul(lin(col), 0.9 + (j % 2) * 0.12), { ink: false }); k.pop(); }
    k.pushAt(64, 0, 64, 0.4); k.box(0, 1.1, 0, 0.1, 2.2, 0.1, PAL.wood); k.box(0, 1.6, 0, 1.5, 0.09, 0.09, PAL.wood); k.blob(0, 2.2, 0, 0.26, PAL.thatch); k.box(0, 1.5, 0, 0.5, 0.7, 0.24, PAL.red); k.pop();
    // the paths out through the regions, in the colour of each one's earth; pools of lava, of mire water, of meltwater
    const lane = (x0, z0, x1, z1, w, col) => { let t0 = 0; for (let t = 0; t <= 1; t += 0.02) { if (Math.hypot(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) > 112.5) { t0 = t; break; } } const ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0, L = Math.hypot(x1 - ax, z1 - az); k.box((ax + x1) / 2, 0.03, (az + z1) / 2, L, 0.03, w, col, { ry: -Math.atan2(z1 - az, x1 - ax), ink: false, shadow: false, jit: 0 }); };
    lane(0, 0, 190, 0, 6.2, lin('#6a6058')); lane(0, 0, -190, 0, 6.2, lin('#3a4234')); lane(0, 0, 0, 190, 5.4, lin('#c9ac74')); lane(0, -82, 0, -188, 4.2, lin('#c9d6e0'));
    lane(58, -76, 126, -126, 3.6, lin('#9f8fc4')); lane(47, 67, 128, 128, 3.6, lin('#2a2224')); lane(-70, 40, -132, 104, 3.4, lin('#c9b582')); lane(-66, -58, -128, -128, 3.6, lin('#75797c'));
    const pool = (x, z, rad, col) => k.cyl(x, 0.02, z, rad, rad, 0.02, 12, col, { ink: false, shadow: false, jit: 0.02, turn: rr() * 3 });
    for (let i = 0; i < 16; i++) { const [x, z] = PO(45 - 19 + rr() * 38, 122 + rr() * 66); if (free(x, z, 3)) { pool(x, z, 1.6 + rr() * 2.6, LAVA); pool(x, z, 0.8 + rr(), lin('#ffd24a')); } }
    for (let i = 0; i < 14; i++) { const [x, z] = PO(180 - 19 + rr() * 38, 122 + rr() * 66); if (free(x, z, 3)) pool(x, z, 2 + rr() * 3, lin('#3a2f52')); }
    for (let i = 0; i < 10; i++) { const [x, z] = PO(-90 - 19 + rr() * 38, 122 + rr() * 66); if (free(x, z, 3)) pool(x, z, 2 + rr() * 3, lin('#9fd6f2')); }
    for (let i = 0; i < 26; i++) { const [x, z] = PO(90 - 20 + rr() * 40, 120 + rr() * 70); k.box(x, 0.05, z, 7 + rr() * 9, 0.06, 0.5, lin('#e6d09c'), { ry: 0.3 + rr() * 0.3, ink: false, shadow: false, jit: 0 }); }
    // the ground of a region is not one colour: broad worn patches, a scatter of small things, posts along its road
    const PATCH = { frost: ['#f6fafc', '#cfdfe9'], crystal: ['#c7b9e2', '#a392c8'], iron: ['#8c8276', '#6c6258'], ember: ['#6a4f48', '#443432'], dune: ['#e3cc9a', '#cbae76'], tide: ['#b9cfa8', '#94b28e'], mire: ['#6d7a5a', '#4c5844'], storm: ['#9ca1a4', '#7c8286'] };
    const SMALL = { frost: (x, z) => k.blob(x, 0.02, z, 0.5 + rr() * 0.7, SNOW, { sy: 0.35, ink: false }), crystal: (x, z, j) => k.cyl(x, 0, z, 0.13, 0.02, 0.4 + rr() * 0.7, 4, CRYS[j % 5], { ink: false }), iron: (x, z, j) => k.box(x, 0.06, z, 0.3 + rr() * 0.5, 0.12, 0.2 + rr() * 0.3, j % 2 ? RUST : STEEL, { ry: rr() * 3, ink: false }), ember: (x, z, j) => (j % 3 ? k.cyl(x, 0, z, 0.3, 0.04, 0.4 + rr() * 0.6, 5, BASALT, { ink: false }) : k.box(x, 0.02, z, 1.4 + rr() * 2, 0.03, 0.12, LAVA, { ry: rr() * 3, ink: false, jit: 0, shadow: false })), dune: (x, z) => k.blob(x, 0, z, 0.9 + rr() * 1.4, lin('#dcc28c'), { sy: 0.16, ink: false }), tide: (x, z) => { for (let q = 0; q < 3; q++) k.box(x + rr() * 0.4, 0.3, z + rr() * 0.4, 0.07, 0.6 + rr() * 0.4, 0.05, lin('#5f9a58'), { rz: (rr() - 0.5) * 0.6, ink: false, shadow: false }); }, mire: (x, z, j) => (j % 3 ? k.box(x, 0.3, z, 0.06, 0.6 + rr() * 0.6, 0.05, lin('#8a8a4a'), { rz: (rr() - 0.5) * 0.7, ink: false, shadow: false }) : k.blob(x, 0.1, z, 0.16, lin('#b6ff8a'), { ink: false, jit: 0 })), storm: (x, z) => k.blob(x, 0.04, z, 0.25 + rr() * 0.35, PAL.stoneDk, { ink: false }) };
    REGIONS.forEach((G) => { for (let i = 0; i < 34; i++) { const [x, z] = PO(G.a - 21 + rr() * 42, 122 + rr() * 68); if (!inLake(x, z, 7)) k.cyl(x, 0.012, z, 3 + rr() * 5, 3 + rr() * 5, 0.004 + i * 0.00025, 16, mix(lin(PATCH[G.id][i % 2]), lin(G.ground), 0.35), { ink: false, shadow: false, jit: 0.02, turn: rr() * 3 }); } for (let i = 0; i < 130; i++) { const [x, z] = PO(G.a - 21.5 + rr() * 43, 117 + rr() * 76); if (free(x, z, 0.5)) SMALL[G.id](x, z, i); } });
    for (const [x0, z0, x1, z1, id] of [[118, 0, 188, 0, 'iron'], [-118, 0, -188, 0, 'mire'], [0, 118, 0, 188, 'dune'], [0, -118, 0, -186, 'frost'], [76, -90, 126, -126, 'crystal'], [84, 96, 128, 128, 'ember'], [-84, -84, -128, -128, 'storm']]) { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, GL = { iron: lin('#ffb04a'), mire: lin('#b6ff8a'), dune: lin('#ffe08a'), frost: lin('#9fe6ff'), crystal: lin('#e0a0ff'), ember: LAVA, storm: lin('#fff0a0') }[id];
      for (let d = 2, q = 0; d < L; d += 11, q++) { const sd = q % 2 ? 3.9 : -3.9, x = x0 + ux * d - uz * sd, z = z0 + uz * d + ux * sd; if (!free(x, z, -1.2) && OCC.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)) continue; k.box(x, 0.2, z, 0.5, 0.4, 0.5, PAL.stoneDk); k.box(x, 1.2, z, 0.16, 2.0, 0.16, id === 'iron' || id === 'storm' ? PAL.iron : DEADW); k.box(x, 2.35, z, 0.36, 0.46, 0.36, GL, { jit: 0 }); k.cyl(x, 2.58, z, 0.34, 0.04, 0.26, 4, PAL.timberDk, { turn: 0.785 }); } }
    // the edge of the world: a wall of low mountains, each in the colour of the region it closes
    k.far = true;
    // two rows: a broken front row of the region's own rock, a taller one behind it in a deeper shade
    for (let i = 0; i < 132; i++) { const row = i % 2, deg = i / 132 * 360 + rr() * 1.4, [x, z] = PO(deg, R + (row ? 20 : 10) + rr() * 6), G = REGIONS[((Math.round((deg + 90) / 45) % 8) + 8) % 8], g = lin(G.ground), s2 = (row ? 9 : 4.5) + rr() * (row ? 8 : 5), col = mul(G.id === 'frost' ? lin('#d3e4ee') : G.id === 'tide' ? lin('#7f9f86') : mix(g, PAL.stone, 0.12), (row ? 0.62 : 0.82) + rr() * 0.16);
      if (G.id === 'crystal' || G.id === 'frost' || G.id === 'ember') k.cyl(x, -1, z, s2 * 0.95, s2 * 0.12, s2 * (1.25 + rr() * 0.7), 6, col, { turn: rr() * 3 }); else if (G.id === 'storm' || G.id === 'iron') k.cyl(x, -1, z, s2, s2 * 0.72, s2 * (0.9 + rr() * 0.7), 7, col, { turn: rr() * 3 }); else k.blob(x, s2 * 0.15, z, s2, col, { sy: 0.75 + rr() * 0.4 }); }
    // slabs and ruts on the eight roads, so they read as roads and not as strips of colour
    for (const [x0, z0, x1, z1, w, col] of [[114, 0, 188, 0, 6.2, '#5a5048'], [-114, 0, -188, 0, 6.2, '#2f3a2a'], [0, 114, 0, 188, 5.4, '#b5975e'], [0, -114, 0, -186, 4.2, '#b0c2d0'], [78, -91, 126, -126, 3.6, '#8a79b2'], [82, 93, 128, 128, 3.6, '#463734'], [-84, -80, -128, -128, 3.6, '#62676b'], [-90, 60, -130, 102, 3.4, '#b39c68']]) { const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, ry = -Math.atan2(uz, ux), c = lin(col); for (let d = 1; d < L; d += 2.1) { const n = w > 5 ? 3 : 2; for (let q = 0; q < n; q++) { if (rr() < 0.22) continue; const o = ((q + 0.5) / n - 0.5) * w * 0.94 + (rr() - 0.5) * 0.3, e = d + (rr() - 0.5) * 0.5; k.box(x0 + ux * e - uz * o, 0.045, z0 + uz * e + ux * o, 1.7 + rr() * 0.3, 0.03, w / n * 0.86, mul(c, 0.88 + rr() * 0.3), { ry: ry + (rr() - 0.5) * 0.07, ink: false, shadow: false, jit: 0 }); } for (const sd of [-1, 1]) if (rr() < 0.55) k.blob(x0 + ux * d - uz * sd * (w / 2 + 0.25), 0.05, z0 + uz * d + ux * sd * (w / 2 + 0.25), 0.2 + rr() * 0.18, mul(c, 0.75), { ink: false }); } }
    // the lake: bands of shallows and foam along the shore, rows of waves, three small boats; it was one flat blue
    for (const [rad, col, y] of [[LAKE.r - 0.4, '#8fd0dc', 0.026], [LAKE.r - 4, '#5fb0c8', 0.031], [LAKE.r - 10, '#4a93b6', 0.036], [LAKE.r - 21, '#3a7ea6', 0.041]]) k.cyl(LAKE.x, y - 0.004, LAKE.z, rad, rad, 0.004, 40, lin(col), { ink: false, shadow: false, jit: 0 });
    for (let i = 0; i < 130; i++) { const a = i / 130 * 6.283 + rr() * 0.03, d = LAKE.r - 0.7 - rr() * 0.9, x = LAKE.x + Math.cos(a) * d, z = LAKE.z + Math.sin(a) * d; k.box(x, 0.06, z, 1.2 + rr() * 1.5, 0.05, 0.24, PAL.white, { ry: -a + H, ink: false, shadow: false, jit: 0 }); }
    for (let i = 0; i < 120; i++) { const a = rr() * 6.283, d = Math.sqrt(rr()) * (LAKE.r - 4), x = LAKE.x + Math.cos(a) * d, z = LAKE.z + Math.sin(a) * d, w = 1.4 + rr() * 3; k.box(x, 0.075, z, w, 0.05, 0.13, i % 3 ? lin('#a9d9ea') : PAL.white, { ry: 0.35 + rr() * 0.2, ink: false, shadow: false, jit: 0 }); if (i % 3 === 0) k.box(x + 0.5, 0.075, z + 0.4, w * 0.5, 0.05, 0.1, lin('#7fc0d8'), { ry: 0.35, ink: false, shadow: false, jit: 0 }); }
    for (const [dx, dz, ry, col] of [[-16, -12, 0.7, PAL.red], [10, 14, -0.5, PAL.cream], [20, -10, 1.9, PAL.tileTeal]]) { k.pushAt(LAKE.x + dx, 0, LAKE.z + dz, ry); k.box(0, 0.35, 0, 3.4, 0.6, 1.2, PAL.wood); k.box(2.0, 0.5, 0, 0.9, 0.5, 0.8, PAL.woodLt); k.cyl(0.2, 0.6, 0, 0.07, 0.05, 4.2, 5, PAL.timberDk); k.prism([[0.3, 1.2], [2.1, 1.2], [0.3, 4.5]], -0.03, 0.03, col, 'z', { jit: 0 }); k.pop(); }
    // the Storm Heights: a lid of dark cloud with lightning standing in it, and charged cracks in the rock
    for (let i = 0; i < 22; i++) { const [x, z] = PO(-135 - 19 + rr() * 38, 126 + rr() * 74); k.blob(x, 40 + rr() * 9, z, 9 + rr() * 8, mul(lin('#5b6472'), 0.8 + rr() * 0.35), { sy: 0.3, ink: false, jit: 0.03, shadow: false }); }
    for (let i = 0; i < 7; i++) { const [x, z] = PO(-135 - 17 + i * 5.6, 148 + (i * 31 % 44)); let px = x, py = 40; for (let q = 0; q < 6; q++) { const s2 = q % 2 ? 1 : -1; k.box(px + s2 * 0.7, py - 2.2, z, 0.34 - q * 0.03, 4.7, 0.2, lin('#fff0a0'), { rz: s2 * 0.32, ink: false, shadow: false, jit: 0 }); px += s2 * 1.4; py -= 4.4; } }
    for (let i = 0; i < 40; i++) { const [x, z] = PO(-135 - 20 + rr() * 40, 118 + rr() * 74); if (!free(x, z, 1)) continue; const ry = rr() * 3; k.box(x, 0.05, z, 1.8 + rr() * 1.6, 0.03, 0.12, lin('#ffe98a'), { ry, ink: false, shadow: false, jit: 0 }); k.box(x + 0.8, 0.05, z + 0.6, 1.2, 0.03, 0.09, lin('#ffe98a'), { ry: ry + 0.9, ink: false, shadow: false, jit: 0 }); }
    // beyond the edge, one skyline a region, seen from far inside the Vale through the haze
    const G0 = (deg, off, rad) => PO(deg + off, rad), cone = (x, z, rb, h, col, cap) => { k.cyl(x, -1, z, rb, rb * 0.06, h, 7, col, { turn: rr() * 3 }); if (cap) k.cyl(x, h * 0.6 - 1, z, rb * 0.4, rb * 0.05, h * 0.41, 7, cap, { turn: 0.4, ink: false }); };
    for (const [o, rad, rb, h] of [[-15, 236, 24, 52], [-6, 246, 30, 74], [5, 240, 26, 58], [14, 236, 20, 44]]) { const [x, z] = G0(-90, o, rad); cone(x, z, rb, h, lin('#9fc4d8'), SNOW); }
    for (let j = 0; j < 9; j++) { const [x, z] = G0(-45, -16 + j * 4, 226 + (j % 3) * 8), h = 28 + (j * 29 % 34); k.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((j % 3 - 1) * 0.16, 0, (j % 4 - 1.5) * 0.14)).setPosition(x, -2, z)); k.cyl(0, 0, 0, 4.2, 5.6, h * 0.75, 6, CRYS[j % 5]); k.cyl(0, h * 0.75, 0, 5.6, 0.1, h * 0.3, 6, mix(CRYS[j % 5], [1, 1, 1], 0.4)); k.pop(); }
    for (let j = 0; j < 7; j++) { const [x, z] = G0(0, -15 + j * 5, 226 + (j % 2) * 10), h = 34 + (j * 17 % 22); if (j % 3 === 1) { k.box(x, 12, z, 18, 24, 20, lin('#5a504a')); k.box(x, 26, z, 12, 5, 14, lin('#6a4a3a')); } k.cyl(x, 0, z, 3.6, 2.5, h, 9, j % 2 ? lin('#6a4438') : lin('#565c62')); k.cyl(x, h, z, 2.9, 2.9, 1.8, 9, lin('#c9582a')); for (let q = 0; q < 4; q++) k.blob(x + q * 3.4, h + 5 + q * 4.4, z + q, 3 + q * 1.5, lin('#7f7a7c'), { ink: false, jit: 0 }); }
    { const [x, z] = G0(45, 0, 250); k.cyl(x, -2, z, 58, 15, 62, 12, lin('#3a2c2c')); k.cyl(x, 59.6, z, 13.5, 13.5, 0.8, 12, LAVA, { ink: false, jit: 0 }); for (let j = 0; j < 7; j++) { const a = Math.PI * 1.25 + (j - 3) * 0.32, w = 1.1 + (j % 3) * 0.5; const dn = new THREE.Vector3(Math.cos(a) * 43, -62, Math.sin(a) * 43), LN = dn.length() * (0.5 + (j % 3) * 0.17); dn.normalize(); k.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * 15.2, 60.4, z + Math.sin(a) * 15.2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dn), new THREE.Vector3(1, 1, 1))); k.cyl(0, 0, 0, w, w * 1.5, LN * 0.55, 6, lin('#ffb03a'), { ink: false, jit: 0 }); k.cyl(0, LN * 0.55, 0, w * 1.5, 0.1, LN * 0.45, 6, LAVA, { ink: false, jit: 0 }); k.pop(); } for (let q = 0; q < 7; q++) k.blob(x + q * 5, 68 + q * 7, z - q * 2, 9 + q * 3, lin(q < 2 ? '#8a4a3a' : '#5a4c4e'), { ink: false, jit: 0 }); for (const o of [-15, 14]) { const [a, b] = G0(45, o, 232); cone(a, b, 20, 32, lin('#453434')); } }
    for (const [o, rad, w, h] of [[-13, 238, 32, 36], [-1, 256, 48, 58], [12, 236, 26, 30]]) { const [x, z] = G0(90, o, rad); k.cyl(x, -1, z, w, 0.4, h, 4, lin('#d2ac6c'), { turn: 0.785 + o * 0.02 }); k.cyl(x, h * 0.83 - 1, z, w * 0.175, 0.3, h * 0.18, 4, PAL.gold, { turn: 0.785 + o * 0.02, ink: false }); }
    for (let j = 0; j < 7; j++) { const [x, z] = G0(135, -16 + j * 5.3, 222 + (j % 3) * 9), h = 18 + (j * 23 % 20); k.cyl(x, -2, z, 8 + (j % 3) * 2, 5.5, h, 8, lin('#7f9a94'), { turn: j }); k.cyl(x, h - 2, z, 6.6, 5, 2.6, 8, lin('#6fae6a'), { turn: j }); }
    for (let j = 0; j < 8; j++) { const [x, z] = G0(180, -16 + j * 4.6, 222 + (j % 3) * 9), h = 30 + (j * 13 % 18), col = lin(j % 2 ? '#3a3040' : '#2f2834'); k.cyl(x, -2, z, 4, 1.6, h, 7, col); for (let q = 0; q < 4; q++) { const a = q * 1.6 + j; k.push(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)).setPosition(x, h * (0.55 + q * 0.11), z)); k.cyl(0, 0, 0, 1.3, 0.2, 13 - q * 1.4, 5, col); k.pop(); } if (j % 2) k.blob(x, h + 1, z, 8, lin('#4a3f5e'), { sy: 0.4 }); }
    for (let j = 0; j < 6; j++) { const [x, z] = G0(-135, -15 + j * 6, 230 + (j % 2) * 14), h = 32 + (j * 19 % 24), w = 11 + (j % 3) * 4; k.cyl(x, -2, z, w, w * 0.72, h * 0.6, 8, lin('#6f757a'), { turn: j }); k.cyl(x, h * 0.6 - 2, z, w * 0.66, w * 0.5, h * 0.42, 8, lin('#7f868c'), { turn: j + 1 }); k.blob(x + 4, h + 12, z, 15, lin('#5a626e'), { sy: 0.3, ink: false, jit: 0 }); if (j % 2) for (let q = 0; q < 4; q++) k.box(x + (q % 2 ? 1.6 : -1.6), h + 9 - q * 2.8, z, 0.8, 4.2, 0.8, lin('#ffe98a'), { rz: q % 2 ? 0.75 : -0.75, ink: false, jit: 0 }); }
    k.far = false;
  });
  // the lake, with ripples near its shore
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 64), toonMat({ vertexColors: false, color: 0x3f7fa3 })); water.rotation.x = -Math.PI / 2; water.position.set(LAKE.x, 0.014, LAKE.z); water.receiveShadow = true; S.add(water);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4.3, 28), toonMat({ vertexColors: false, color: 0x3f7fa3 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-81.5, 0.03, -50.5); pond.receiveShadow = true; S.add(pond);

  // ───────── the ground: grass, fields, roads, the paved Quarter, yards and footings ─────────
  const G = groundCanvas(GR * 2, 4096), x = G.x;
  x.fillStyle = '#6f9a48'; x.fillRect(-GR, -GR, GR * 2, GR * 2);
  for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * GR; x.fillStyle = ['rgba(118,164,80,0.35)', 'rgba(96,140,62,0.35)', 'rgba(132,170,84,0.3)'][i % 3]; x.beginPath(); x.ellipse(Math.cos(a) * d, Math.sin(a) * d, 6 + r() * 12, 4 + r() * 8, r() * 3, 0, 7); x.fill(); }
  speckle(G, 60000, ['#76a04e', '#6a9544', '#789f50', '#689343', '#7fa856'], r, GR, 0.08, 0.3);
  // the farm's fields and the lake's sand
  for (const [fx, fz, yaw, n, col] of [[64, 64, 0.1, 8, '#a48a52'], [22, 84, 0.3, 7, '#8f7a4a'], [52, 84, -0.2, 7, '#a48a52']]) { x.save(); x.translate(fx, fz); x.rotate(-yaw); x.fillStyle = col; x.fillRect(-8.4, -n - 0.4, 16.8, n * 2 + 0.8); x.restore(); }
  x.fillStyle = '#d9c692'; x.beginPath(); x.arc(LAKE.x, LAKE.z, LAKE.r + 5, 0, 7); x.fill(); x.fillStyle = '#c9b582'; x.beginPath(); x.arc(LAKE.x, LAKE.z, LAKE.r + 1.6, 0, 7); x.fill();
  x.fillStyle = '#e9e2c8'; x.beginPath(); x.arc(LAKE.x, LAKE.z, LAKE.r + 0.7, 0, 7); x.fill(); x.fillStyle = '#3f7fa3'; x.beginPath(); x.arc(LAKE.x, LAKE.z, LAKE.r + 0.3, 0, 7); x.fill();
  x.fillStyle = '#b09668'; x.beginPath(); x.arc(-81.5, -50.5, 5.6, 0, 7); x.fill();
  for (const [tx, tz] of TREES) { x.fillStyle = 'rgba(60,104,46,0.32)'; x.beginPath(); x.ellipse(tx + 0.5, tz + 0.4, 2.6, 2.1, 0.6, 0, 7); x.fill(); }
  // roads: packed earth with a paler crown and wheel ruts
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const pass of [0, 1, 2]) for (const [a, b, c, d, w] of ROADS) { x.strokeStyle = ['#9c8358', '#b79a6c', 'rgba(120,96,62,0.5)'][pass]; if (pass < 2) { x.lineWidth = w + (pass ? 0 : 0.7); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } else { const L = Math.hypot(c - a, d - b), nx = -(d - b) / L, nz = (c - a) / L; x.lineWidth = 0.18; for (const o of [-w * 0.19, w * 0.19]) { x.beginPath(); x.moveTo(a + nx * o, b + nz * o); x.lineTo(c + nx * o, d + nz * o); x.stroke(); } } }
  // yards: the Crossroads, Willowbrook's green, the fort's court, the farmyard, the shrine's court, the mill, the hamlet
  const yard = (cx, cz, rx, rz, col, rot = 0) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cz, rx, rz, rot, 0, 7); x.fill(); };
  yard(0, 0, 11, 11, '#b79a6c'); yard(VX, 0, 10.4, 10.4, '#b79a6c'); yard(VX + 11.2, 10.8, 6.4, 5.4, '#b79a6c', 0.5); yard(37, 59, 13, 9, '#a98f62', 0.2); yard(-64, -47, 9, 7, '#b09668', 0.4); yard(-50, 76, 10, 9, '#cdb98a');
  x.fillStyle = '#a7a08f'; x.fillRect(-10.5, FZ - 10.5, 21, 21);
  // the shrine's court: gravel in a soft shape, a flagged path up the middle
  yard(58, -60, 15, 17, '#c3bba6'); yard(58, -40, 4.5, 9, '#c3bba6');
  x.fillStyle = '#a9a290'; for (let j = 0; j < 22; j++) x.fillRect(56.6 + (j % 2) * 0.2, -33 - j * 1.4, 2.6, 1.15);
  // a patch of worn earth with a ragged edge: where feet and wheels have been
  const worn = (cx, cz, w, d, col, n) => { x.fillStyle = col; for (let j = 0; j < n; j++) { const a = r() * 6.28, e = 0.85 + r() * 0.3; x.beginPath(); x.ellipse(cx + Math.cos(a) * w * e, cz + Math.sin(a) * d * e, 1.2 + r() * 2.6, 0.8 + r() * 1.8, r() * 3, 0, 7); x.fill(); } };
  worn(CX, -2.5, 28, 27, '#9a9486', 150); worn(0, FZ, 13, 13, '#a7a08f', 60); worn(58, -60, 15, 17, '#c3bba6', 60);
  speckle(G, 2200, ['#b0946a', '#bda174', '#ae9266', '#ba9e70'], r, 11, 0.1, 0.3);
  // flagstone rings on the two greens
  for (const cx of [0, VX]) { x.strokeStyle = 'rgba(90,72,48,0.45)'; x.lineWidth = 0.09; for (const rad of [2.2, 4.4, 6.6, 8.8]) { x.beginPath(); x.arc(cx, 0, rad, 0, 7); x.stroke(); const n = Math.round(rad * 3.2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rad; x.beginPath(); x.moveTo(cx + Math.cos(a) * rad, Math.sin(a) * rad); x.lineTo(cx + Math.cos(a) * (rad + 2.2), Math.sin(a) * (rad + 2.2)); x.stroke(); } } x.fillStyle = 'rgba(214,196,150,0.55)'; x.beginPath(); x.arc(cx, 0, 2.2, 0, 7); x.fill(); }
  // the Quarter: paving, streets of setts, the square with a compass rose
  x.save(); x.translate(CX, 0);
  x.fillStyle = '#9a9486'; x.fillRect(-27, -28.5, 54, 52);
  x.fillStyle = '#8f8a7e'; x.fillRect(-27, -3.5, 54, 7); x.fillRect(-3.5, -20, 7, 43.5);
  x.strokeStyle = 'rgba(60,56,50,0.3)'; x.lineWidth = 0.06;
  for (let v = -3.5; v <= 3.5; v += 0.5) { x.beginPath(); x.moveTo(-27, v); x.lineTo(27, v); x.moveTo(v, -20); x.lineTo(v, 23.5); x.stroke(); }
  x.strokeStyle = '#6f6a60'; x.lineWidth = 0.24; for (const o of [-3.5, 3.5]) { x.beginPath(); x.moveTo(-27, o); x.lineTo(27, o); x.moveTo(o, -20); x.lineTo(o, 23.5); x.stroke(); }
  x.fillStyle = '#b3ad9e'; x.fillRect(-8.2, -8.2, 16.4, 16.4);
  x.strokeStyle = 'rgba(70,64,56,0.4)'; x.lineWidth = 0.07; for (let v = -8.2; v <= 8.2; v += 1.025) { x.beginPath(); x.moveTo(-8.2, v); x.lineTo(8.2, v); x.moveTo(v, -8.2); x.lineTo(v, 8.2); x.stroke(); }
  x.strokeStyle = '#7d3f31'; x.lineWidth = 0.4; x.strokeRect(-8, -8, 16, 16);
  x.fillStyle = '#c9c2b0'; x.beginPath(); x.arc(0, 0, 4.2, 0, 7); x.fill(); x.strokeStyle = '#7d3f31'; x.lineWidth = 0.24; x.beginPath(); x.arc(0, 0, 4.2, 0, 7); x.stroke(); x.beginPath(); x.arc(0, 0, 3.3, 0, 7); x.stroke();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, L = i % 2 ? 2.2 : 3.3, w = 0.5; x.fillStyle = i % 2 ? '#2c3e63' : '#a5553f'; x.beginPath(); x.moveTo(Math.cos(a) * L, Math.sin(a) * L); x.lineTo(Math.cos(a + H) * w, Math.sin(a + H) * w); x.lineTo(Math.cos(a - H) * w, Math.sin(a - H) * w); x.fill(); }
  x.fillStyle = '#d9a441'; x.beginPath(); x.arc(0, 0, 0.5, 0, 7); x.fill();
  x.restore();
  // every building stands on a footing; a town house on a pavement too
  for (const f of FOOT) { x.save(); x.translate(f.x, f.z); x.rotate(-f.yaw); const w = f.nx * 3, d = f.nz * 3; if (f.pave) { x.fillStyle = '#b8b2a4'; x.fillRect(-w / 2 - 0.9, -d / 2 - 0.9, w + 1.8, d + 1.8); x.strokeStyle = 'rgba(70,64,56,0.45)'; x.lineWidth = 0.08; x.strokeRect(-w / 2 - 0.9, -d / 2 - 0.9, w + 1.8, d + 1.8); x.fillStyle = '#8d877a'; } else { x.fillStyle = '#9d8c6c'; x.fillRect(-w / 2 - 0.35, -d / 2 - 0.35, w + 0.7, d + 0.7); x.fillStyle = '#8f7d5d'; } x.fillRect(-w / 2, -d / 2, w, d); x.restore(); }
  { const RS = [113, 120, 131, 146, 163, 181, 200, 236], SEG = 240, pos = [], col = [], idx = [], green = lin('#6f9a48');
    const at = (deg) => { const d0 = (((deg + 90 + 22.5) % 360) + 360) % 360, i = Math.floor(d0 / 45) % 8, f = d0 / 45 - Math.floor(d0 / 45), c = lin(REGIONS[i].ground); return f < 0.12 ? mix(lin(REGIONS[(i + 7) % 8].ground), c, 0.5 + f / 0.24) : f > 0.88 ? mix(c, lin(REGIONS[(i + 1) % 8].ground), (f - 0.88) / 0.24) : c; };
    RS.forEach((rad, j) => { for (let q = 0; q <= SEG; q++) { const deg = q / SEG * 360, a = deg * Math.PI / 180, c = j === 0 ? green : j === 1 ? mix(green, at(deg), 0.55) : at(deg), k2 = 0.93 + r() * 0.14; pos.push(Math.cos(a) * rad, 0.011, Math.sin(a) * rad); col.push(c[0] * k2, c[1] * k2, c[2] * k2); } });
    for (let j = 0; j < RS.length - 1; j++) for (let q = 0; q < SEG; q++) { const A = j * (SEG + 1) + q, B = A + SEG + 1, C = A + 1, D = B + 1; idx.push(A, C, B, C, D, B); }
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); og.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); og.setIndex(idx); og.computeVertexNormals();
    const om = new THREE.Mesh(og, toonMat()); om.receiveShadow = true; S.add(om); }
  const gm = new THREE.Mesh(new THREE.CircleGeometry(GR, 96), toonMat({ vertexColors: false, map: G.texture() }));
  gm.rotation.x = -Math.PI / 2; gm.position.y = 0.012; gm.receiveShadow = true; S.ground(gm);
}
