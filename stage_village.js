// stage_village.js: Willowbrook, a village of timber and plaster houses round a plaza with a well and a market.
// The fight circle is 27 m: a plaza about 9.5 m in radius, a main street along x and a cross street along z, the
// houses in the four quarters between them. S is the StageWorld (stages.js); the shapes come from stagekit.js.
import * as THREE from 'three';
import { clouds, hills, PAL, lin, mul, mix, well, stall, tree, bush, lantern, bunting, lampPost, roofPiece, groundCanvas, speckle, cobbles, toonMat } from './stagekit.js';

const H = Math.PI / 2, HILL = [lin('#6f9a63'), lin('#8fa9c0')];
// wall, roof and accent sets; every house takes one of each
const WALLS = [PAL.plaster, PAL.plasterWarm, PAL.plaster, PAL.plasterRose, lin('#e9e0cf')];
const ROOFS = [PAL.tileTeal, PAL.tileRust, PAL.tileTeal, PAL.thatch, PAL.tilePlum];
const ACC = [PAL.red, PAL.teal, PAL.navy, PAL.gold, lin('#7a3e7d')];

// x, z, yaw (the front faces local +z), columns across and deep, storeys, and what is special
const HOUSES = [
  { x: 11.5, z: -9.6, yaw: 0.04, nx: 3, nz: 2, levels: 1, shop: true },
  { x: 20.6, z: -8.2, yaw: -0.12, nx: 2, nz: 2, levels: 2, balcony: true },
  { x: 7.7, z: -18.6, yaw: -H + 0.06, nx: 2, nz: 2, levels: 1 },
  { x: -11.6, z: -9.7, yaw: -0.05, nx: 3, nz: 2, levels: 2, balcony: true, inn: true },
  { x: -20.8, z: -8.4, yaw: 0.14, nx: 2, nz: 2, levels: 1 },
  { x: -8.1, z: -19.2, yaw: H, nx: 3, nz: 2, levels: 1 },
  { x: -17.2, z: -17.6, yaw: 0.5, nx: 1, nz: 1, levels: 2, granary: true },
  { x: -12.0, z: 9.7, yaw: Math.PI + 0.05, nx: 3, nz: 2, levels: 1 },
  { x: -21.0, z: 8.2, yaw: Math.PI - 0.1, nx: 2, nz: 2, levels: 2 },
  { x: -7.6, z: 18.7, yaw: H - 0.05, nx: 2, nz: 2, levels: 1 },
  { x: 20.4, z: 8.6, yaw: Math.PI + 0.08, nx: 2, nz: 2, levels: 2, balcony: true },
  { x: 8.6, z: 19.6, yaw: -H, nx: 3, nz: 2, levels: 1, shop: true },
  { x: 16.6, z: 17.0, yaw: Math.PI - 0.22, nx: 2, nz: 2, levels: 1 },
];
const STALLS = [[8.6, 8.4, 2.5], [12.8, 9.6, 2.9], [9.6, 12.6, 1.2], [13.6, 13.2, 3.6]];
const TREES = [[-3.6, 7.4, 5.2, 'blossom'], [15.5, -15.5, 4.6, 'leaf'], [-15.0, -13.2, 4.4, 'leaf'], [-15.5, 15.2, 4.8, 'autumn'], [23.5, -1.2, 4.2, 'leaf'], [-24.6, 0.9, 4.4, 'leaf'], [2.4, 24.4, 4.6, 'autumn'], [-2.2, -24.6, 4.5, 'leaf'], [23.0, 14.0, 4.0, 'blossom']];

export function build(S) {
  const r = S.rand;
  S.sky = { bg: 0x8fb6d9, fog: 0xa9c4dc, sun: 0xffe2b8, sunPos: [-28, 44, 26] };
  // where the wreck test stands its pair: the target a step in front of the first house, the caster behind it on the plaza side
  S.testSpot = { a: [11.5, 0, -1.6], b: [11.5, 0, -4.9] };
  // the ultimate's last blast levels this far: a block of the village
  S.ultR = 14;

  HOUSES.forEach((h, i) => {
    const wall = WALLS[i % WALLS.length], tile = h.granary ? PAL.thatch : ROOFS[(i * 2 + 1) % ROOFS.length], acc = ACC[(i * 3 + 1) % ACC.length];
    const P = { wall, timber: PAL.timber, stone: i % 2 ? PAL.stone : PAL.stoneDk, tile, ridge: tile === PAL.thatch ? PAL.timberDk : PAL.gold, accent: acc, gable: wall, trim: PAL.timber, litChance: 0.3 };
    const mid = (h.nx - 1) >> 1;
    S.building(Object.assign({}, h, {
      style: 'timber', P,
      roof: { rise: h.granary ? 2.4 : 0.5 * h.nz * 1.5 + 0.75, over: tile === PAL.thatch ? 0.75 : 0.62, gable: 0.42 },
      feat: (ix, iz, lv, d, rr) => {
        if (h.granary) return lv === 0 && d === 3 ? 'door' : d === 3 ? 'window' : 'brace';
        if (lv === 0) {
          if (d === 3) return ix === mid ? 'door' : h.shop ? 'shop' : rr() < 0.5 ? 'windowbox' : 'window';
          if (d === 2) return rr() < 0.45 ? 'window' : rr() < 0.5 ? 'brace' : 'plain';
          return rr() < 0.55 ? 'window' : 'brace';
        }
        if (d === 3) return ix === mid && h.balcony ? 'balcony' : 'windows2';
        return rr() < 0.6 ? 'window' : 'brace';
      },
      extra: (k, ix, iz, lv, c) => {
        // a chimney on some roofs, a hanging sign on the inn, firewood by a wall
        if (lv === h.levels && ix === h.nx - 1 && iz === 0 && i % 3 !== 2 && !h.granary) { const cx = (ix - (h.nx - 1) / 2) * 3 + 0.4, y = h.levels * 3; k.box(cx, y + 1.5, -h.nz * 1.5 + 1.7, 0.7, 2.6, 0.7, PAL.stone); k.box(cx, y + 2.85, -h.nz * 1.5 + 1.7, 0.86, 0.14, 0.86, PAL.stoneLt); }
        if (h.inn && lv === 1 && ix === h.nx - 1 && iz === h.nz - 1) { const x = (h.nx / 2) * 3 + 0.75, z = h.nz * 1.5 - 0.6; k.box(x - 0.35, 5.5, z, 0.9, 0.07, 0.07, PAL.iron); k.box(x, 4.95, z, 0.06, 0.9, 0.9, PAL.navy); k.box(x, 4.95, z, 0.03, 1.02, 1.02, PAL.gold); k.cyl(x + 0.05, 4.8, z, 0.2, 0.14, 0.3, 8, PAL.cream, { ink: false }); }
        if (lv === 0 && ix === 0 && iz === 0 && i % 2 === 0) { for (let a = 0; a < 3; a++) k.box(-h.nx * 1.5 - 0.42, 0.16 + a * 0.3, -h.nz * 1.5 + 1.1 + a * 0.16, 0.6, 0.28, 1.3 - a * 0.32, a % 2 ? PAL.woodLt : PAL.wood); }
      },
    }));
  });

  // the well, the market, the trees, lamps: breakable things that are not houses
  const stonePieces = [['block', PAL.stone], ['block', PAL.stoneDk], ['block', PAL.stone], ['beam', PAL.timber], ['beam', PAL.timber], ['tile', PAL.tileTeal], ['bit', PAL.stone], ['bit', PAL.stoneLt], ['plank', PAL.wood]];
  S.prop({ x: 1.6, z: -6.6, yaw: 0.4, hw: 1.15, hd: 1.15, h: 3.3, hp: 3, P: { wall: PAL.stone, tile: PAL.tileTeal, timber: PAL.timber, stone: PAL.stone, ridge: PAL.gold }, pieces: stonePieces, make: (k) => well(k, { stone: PAL.stone, timber: PAL.timber, tile: PAL.tileTeal, ridge: PAL.gold, wall: PAL.plaster }) });
  STALLS.forEach(([x, z, yaw], i) => {
    const col = PAL.cloth[i % 5];
    S.prop({ x, z, yaw, hw: 1.3, hd: 1.05, h: 2.6, hp: 1, P: { wall: PAL.woodLt, tile: col, timber: PAL.wood, accent: col }, pieces: [['beam', PAL.wood], ['beam', PAL.wood], ['plank', col], ['plank', PAL.white], ['block', PAL.woodLt], ['plank', col], ['bit', PAL.red], ['bit', PAL.gold], ['bit', PAL.leaf], ['plank', PAL.wood]], make: (k, rr) => stall(k, col, rr) });
  });
  TREES.forEach(([x, z, h, kind]) => {
    const col = kind === 'blossom' ? PAL.blossom : kind === 'autumn' ? PAL.leafAutumn : PAL.leaf;
    S.prop({ x, z, yaw: r() * 6, hw: 0.4, hd: 0.4, h: h + 1.4, hp: 2, lens: 2.4, P: { wall: col, timber: PAL.trunk, dust: mul(col, 0.9) }, pieces: [['beam', PAL.trunk], ['beam', PAL.trunk], ['block', PAL.trunk], ['bit', col], ['bit', col], ['bit', mul(col, 0.85)], ['bit', col], ['bit', col], ['plank', col], ['bit', col]], make: (k, rr) => tree(k, 0, 0, h, col, rr) });
  });
  for (const [x, z] of [[6.8, -5.4], [-6.6, -5.6], [-6.8, 5.6], [5.2, 6.4], [25.2, 3.9], [-25.4, -3.9], [3.8, 24.6], [-3.9, -23.2]]) {
    S.prop({ x, z, yaw: Math.atan2(-x, -z), hw: 0.2, hd: 0.2, h: 3.4, hp: 1, solid: false, lens: 2.5, P: { wall: PAL.iron, timber: PAL.timberDk }, pieces: [['beam', PAL.timberDk], ['bit', PAL.red], ['bit', PAL.gold], ['plank', PAL.timberDk]], make: (k) => { k.cyl(0, 0, 0, 0.13, 0.09, 2.9, 6, PAL.wood); k.box(0, 2.9, 0.3, 0.09, 0.09, 0.8, PAL.wood); k.push(new THREE.Matrix4()); lantern(k, 0, 2.5, 0.62, PAL.red); k.pop(); } });
  }

  // a line of flags between two points: it comes down with whatever is blasted near it
  const flags = (a, b, sag) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), top = Math.max(a[1], b[1]); S.prop({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, yaw: Math.atan2(-dz, dx), hw: L / 2, hd: 0.3, h: top + 0.2, y0: top - sag - 0.6, hp: 1, solid: false, lens: 0.6 - L / 2, P: { wall: PAL.cloth[0], timber: PAL.rope }, pieces: [['plank', PAL.cloth[0]], ['plank', PAL.cloth[1]], ['bit', PAL.cloth[2]], ['bit', PAL.cloth[3]], ['plank', PAL.cloth[4]]], make: (k, rr) => bunting(k, [-L / 2, a[1], 0], [L / 2, b[1], 0], rr, sag) }); };
  flags([7.0, 5.6, -6.9], [-6.2, 5.8, -6.9], 1.0);
  flags([8.4, 3.0, 8.0], [13.4, 3.2, 12.8], 0.5);

  // loose things: fences, barrels, crates, a cart. Ordinary sleeping blocks, as in the courtyard
  const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.5)), yaw = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i <= n; i++) { const t = i / n; S.block([0.14, 1.0, 0.14], x0 + (x1 - x0) * t, 0.5, z0 + (z1 - z0) * t, yaw, PAL.wood); if (i < n) { const t2 = (i + 0.5) / n; for (const y of [0.45, 0.82]) S.block([L / n - 0.16, 0.09, 0.07], x0 + (x1 - x0) * t2, y, z0 + (z1 - z0) * t2, yaw, PAL.woodLt); } } };
  fence(15.6, -4.9, 23.4, -4.4); fence(-16.6, -5.0, -23.6, -4.2); fence(-17.4, 5.0, -24.0, 4.2); fence(4.4, -22.0, 4.4, -15.4); fence(-4.6, 15.2, -4.6, 21.6);
  const barrel = (x, z) => { S.block([0.62, 0.86, 0.62], x, 0.43, z, 0, PAL.wood, true); };
  const crate = (x, z, s = 0.7, y = 0) => { S.block([s, s, s], x, y + s / 2, z, r() * 0.3, r() < 0.5 ? PAL.woodLt : PAL.wood); };
  for (const [x, z] of [[6.6, -11.4], [7.3, -11.9], [-5.9, -12.8], [-16.0, 6.3], [11.6, 6.0], [15.2, 11.2], [15.9, 11.7], [-4.9, 12.2], [24.0, 5.0]]) barrel(x, z);
  for (const [x, z] of [[11.0, 15.2], [11.9, 15.7], [6.4, 10.4], [-9.0, 5.4], [-9.8, 6.0], [17.0, -5.6], [-14.2, -4.9], [2.6, -9.2]]) crate(x, z);
  crate(11.45, 15.45, 0.55, 0.71); crate(-9.4, 5.7, 0.55, 0.71);
  // a hand cart by the market
  S.block([1.9, 0.14, 1.1], 16.6, 0.62, 6.6, 0.5, PAL.woodLt); for (const s of [-1, 1]) S.block([0.8, 0.8, 0.12], 16.6 + s * 0.66 * Math.sin(0.5), 0.4, 6.6 + s * 0.66 * Math.cos(0.5), 0.5, PAL.timberDk); S.block([0.6, 0.5, 0.6], 16.4, 0.95, 6.5, 0.5, PAL.gold); S.block([0.5, 0.4, 0.5], 17.1, 0.9, 6.9, 0.5, PAL.red);

  // ───────── scenery that does not break ─────────
  S.scenery((k, rr) => {
    clouds(k, rr, 14); hills(k, rr, HILL[0], HILL[1]);
    // the palisade round the village, with a gate where each street leaves
    const gates = [0, H, Math.PI, -H];
    for (let i = 0; i < 228; i++) {
      const a = i / 228 * Math.PI * 2; if (gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.16)) continue;
      const hh = 2.5 + rr() * 0.5; S.post(Math.cos(a) * 28.6, Math.sin(a) * 28.6, () => { k.cyl(Math.cos(a) * 28.6, 0, Math.sin(a) * 28.6, 0.19, 0.17, hh, 6, mul(PAL.wood, 0.8 + rr() * 0.3)); k.cyl(Math.cos(a) * 28.6, hh, Math.sin(a) * 28.6, 0.17, 0.02, 0.35, 6, PAL.woodLt, { ink: false }); });
    }
    for (const g of gates) {
      k.pushAt(Math.cos(g) * 28.6, 0, Math.sin(g) * 28.6, -g + H);
      for (const s of [-1, 1]) { k.box(s * 4.3, 2.4, 0, 0.5, 4.8, 0.5, PAL.red); k.box(s * 4.3, 0.25, 0, 0.8, 0.5, 0.8, PAL.stone); }
      k.box(0, 4.3, 0, 9.8, 0.36, 0.42, PAL.red); k.box(0, 5.0, 0, 11.2, 0.4, 0.6, PAL.timberDk);
      roofPiece(k.push(new THREE.Matrix4().makeScale(3.9, 1, 0.75)), { nx: 1, nz: 1, H: 5.2, rise: 0.9, over: 0.5, gable: 0.1, tile: PAL.tileTeal, ridge: PAL.gold, P: { timber: PAL.timberDk, wall: PAL.plaster } }, 0, 0); k.pop();
      for (const s of [-1, 1]) lantern(k, s * 3.5, 3.5, 0.5, PAL.red);
      k.pop();
    }
    // a line of flags over the plaza and the market
     
    // the country beyond: fields, hedges, trees, far farmsteads
    for (let i = 0; i < 90; i++) { const a = rr() * 6.28, d = 33 + rr() * 60; if (Math.abs(Math.sin(a)) < 0.09 && d < 60) continue; const kind = rr(); tree(k, Math.cos(a) * d, Math.sin(a) * d, 4 + rr() * 3, kind < 0.12 ? PAL.blossom : kind < 0.3 ? PAL.leafAutumn : kind < 0.65 ? PAL.leaf : PAL.leafDk, rr); }
    for (let i = 0; i < 40; i++) { const a = rr() * 6.28, d = 30.5 + rr() * 26; bush(k, Math.cos(a) * d, Math.sin(a) * d, 0.7 + rr() * 0.7, rr() < 0.5 ? PAL.leaf : PAL.leafDk); }
    const farm = (x, z, yaw, w, tile) => { k.pushAt(x, 0, z, yaw); k.box(0, 1.5, 0, w, 3, 5, PAL.plaster); k.box(0, 0.25, 0, w + 0.1, 0.5, 5.1, PAL.stone); for (const s of [-1, 1]) k.box(s * (w / 2 - 0.1), 1.5, 2.52, 0.2, 3, 0.1, PAL.timber); k.box(0, 2.9, 2.52, w, 0.2, 0.1, PAL.timber); k.box(0, 1.1, 2.53, 1, 2.1, 0.06, PAL.wood); k.box(w * 0.3, 1.7, 2.53, 0.9, 0.9, 0.06, PAL.glassDark); k.prism([[-3.2, 2.9], [3.2, 2.9], [0, 5.3]], -w / 2 - 0.4, w / 2 + 0.4, tile, 'x'); k.pop(); };
    for (const [x, z, yaw, w, t] of [[38, -30, 0.4, 7, PAL.tileRust], [46, 24, -0.6, 8, PAL.thatch], [-40, 28, 2.2, 7, PAL.tileTeal], [-44, -26, 1.1, 8, PAL.thatch], [18, 42, 3.0, 7, PAL.tileRust], [-14, -44, 0.2, 7, PAL.tileTeal], [62, -6, 1.4, 8, PAL.thatch], [-62, 8, -1.2, 7, PAL.tileRust]]) farm(x, z, yaw, w, t);
    // field strips
    for (const [x, z, yaw, c] of [[44, -8, 0.1, '#c9b458'], [-46, -4, -0.1, '#9cb04c'], [30, 40, 0.8, '#c9b458'], [-28, -38, 0.7, '#b8a04a']]) { k.pushAt(x, 0, z, yaw); for (let j = 0; j < 7; j++) k.box(0, 0.06, -6 + j * 2, 16, 0.12 + (j % 2) * 0.1, 1.6, mul(lin(c), 0.9 + (j % 2) * 0.12), { ink: false }); k.pop(); }
  });

  // ───────── the ground: grass, dirt streets, a packed plaza, the houses' footings ─────────
  const G = groundCanvas(72, 2048), x = G.x;
  x.fillStyle = '#6f9a48'; x.fillRect(-36, -36, 72, 72);
  speckle(G, 2600, ['#76a04e', '#6a9544', '#789f50', '#689343'], r, 36, 0.12, 0.45);
  x.strokeStyle = '#b79a6c'; x.lineCap = 'round';
  x.lineWidth = 7.4; x.beginPath(); x.moveTo(-36, 0); x.lineTo(36, 0); x.stroke();
  x.lineWidth = 6.4; x.beginPath(); x.moveTo(0, -36); x.lineTo(0, 36); x.stroke();
  x.fillStyle = '#b79a6c'; x.beginPath(); x.arc(0, 0, 10.2, 0, 7); x.fill();
  x.lineWidth = 2.6; for (const [a, b, c, d] of [[8.6, 8.4, 13.6, 13.2], [12.8, 9.6, 9.6, 12.6], [7.7, -18.6, 3, -18.6], [-8.1, -19.2, -3, -19.2], [-7.6, 18.7, -3, 18.7], [8.6, 19.6, 3, 19.6], [16.6, 17, 14, 14], [-17.2, -17.6, -12, -14]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
  x.fillStyle = '#b79a6c'; x.beginPath(); x.ellipse(11.2, 10.8, 6.4, 5.4, 0.5, 0, 7); x.fill();
  speckle(G, 1500, ['#b0946a', '#bda174', '#ae9266', '#ba9e70'], r, 36, 0.1, 0.3);
  // the grass comes back over the edges of the dirt
  x.fillStyle = '#6f9a48'; for (let i = 0; i < 900; i++) { const a = r() * 6.28, d = 10 + r() * 26, px = Math.cos(a) * d, pz = Math.sin(a) * d; if (Math.abs(px) > 3.4 + r() * 0.8 && Math.abs(pz) > 3.6 + r() * 0.8 && Math.hypot(px, pz) > 10.4) continue; if (Math.abs(px) < 3 && Math.abs(pz) < 3.2) continue; if (Math.hypot(px, pz) < 9.8) continue; if (Math.abs(Math.abs(px) - 3.5) > 0.5 && Math.abs(Math.abs(pz) - 3.6) > 0.5 && Math.abs(Math.hypot(px, pz) - 10.2) > 0.5) continue; x.fillRect(px, pz, 0.3 + r() * 0.5, 0.2 + r() * 0.3); }
  // the plaza: a ring of flagstones
  x.strokeStyle = 'rgba(90,72,48,0.5)'; x.lineWidth = 0.07; for (const rad of [2.2, 4.4, 6.6, 8.8]) { x.beginPath(); x.arc(0, 0, rad, 0, 7); x.stroke(); const n = Math.round(rad * 3.2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rad; x.beginPath(); x.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); x.lineTo(Math.cos(a) * (rad + 2.2), Math.sin(a) * (rad + 2.2)); x.stroke(); } }
  x.fillStyle = 'rgba(214,196,150,0.55)'; x.beginPath(); x.arc(0, 0, 2.2, 0, 7); x.fill();
  // wheel ruts on the streets
  x.strokeStyle = 'rgba(120,96,62,0.55)'; x.lineWidth = 0.16; for (const o of [-1.1, 1.1]) { x.beginPath(); x.moveTo(-36, o); x.lineTo(-10.5, o); x.moveTo(10.5, o); x.lineTo(36, o); x.moveTo(o, -36); x.lineTo(o, -10.5); x.moveTo(o, 10.5); x.lineTo(o, 36); x.stroke(); }
  // each house stands on a stone footing a little wider than its walls
  for (const h of HOUSES) { x.save(); x.translate(h.x, h.z); x.rotate(-h.yaw); x.fillStyle = '#9d8c6c'; x.fillRect(-h.nx * 1.5 - 0.35, -h.nz * 1.5 - 0.35, h.nx * 3 + 0.7, h.nz * 3 + 0.7); x.fillStyle = '#8f7d5d'; x.fillRect(-h.nx * 1.5, -h.nz * 1.5, h.nx * 3, h.nz * 3); x.fillStyle = '#a39c8e'; x.fillRect(-0.8, h.nz * 1.5 + 0.35, 1.6, 1.1); x.restore(); }
  const gm = new THREE.Mesh(new THREE.CircleGeometry(36, 72), toonMat({ vertexColors: false, map: G.texture() }));
  gm.rotation.x = -Math.PI / 2; gm.position.y = 0.012; gm.receiveShadow = true;
  // CircleGeometry's own uv covers the square round it, x right and z down, as the canvas was drawn
  S.ground(gm);
}
