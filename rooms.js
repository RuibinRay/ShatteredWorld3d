// What is inside a building, made only when a blade opens it: every 3 m cell of a standing town holds one plain solid block
// (roomCore in stagekit.js), which is cheap and never seen. A cut (slice in stages.js) swaps that block for this list of boxes
// and cuts them with the same plane, so floors, walls and furniture show their thickness.
import { CELL, PAL, lin, mix, mul } from './stagekit.js';

const T = 0.08;                                              // half a partition: the cell on the other side brings the other half
const PAPER = ['#d8c49a', '#9fb7a6', '#c98f78', '#8fa6bf', '#d9b36a', '#b79bb0', '#cfd3c4'].map(lin);
const CLOTH = ['#b3392f', '#2f7a72', '#d59b3a', '#3a4f86', '#8a4a86', '#5d8a45'].map(lin);
const BOARD = [lin('#a87b4c'), lin('#96693f'), lin('#b98a58')], LINEN = lin('#f2ead8'), WOOD = lin('#7a4f30'), WOODDK = lin('#52341f'), IRON = lin('#34343a'), CLAY = lin('#b5633f'), CUT = lin('#efe2c2');
const hash = (n) => { let h = (n * 2654435761) >>> 0; h ^= h >>> 15; h = (h * 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };

// The boxes of one cell in the building's own space: [x0, y0, z0, x1, y1, z1, colour, colour of its cut face].
// dirs: [dx, dz] per side. next(d) is the cell beside it on side d: null when there is none or it is broken
export function roomBoxes(c, dirs, next) {
  const [bx, by, bz] = c.box, cx = bx + 1.5, cz = bz + 1.5, h0 = hash(c.b.id * 97 + c.lv * 13 + 5), hc = hash(c.id + 31), out = [];
  const paper = mix(PAPER[h0 % PAPER.length], c.P.wall || PAL.plaster, 0.25), y0 = by + 0.22, y1 = by + CELL - 0.18, H = y1 - y0;
  const add = (x0, a, z0, x1, b, z1, col, cap) => { if (x1 - x0 > 0.01 && b - a > 0.01 && z1 - z0 > 0.01) out.push([x0, a, z0, x1, b, z1, col, cap || mix(col, CUT, 0.35)]); };
  // the room's own limits: a facade fills the outer quarter metre
  const lim = [bx, bx + 3, bz, bz + 3], side = dirs.map(([dx, dz], d) => {
    if (c.out[d]) { if (dx < 0) lim[0] += 0.25; if (dx > 0) lim[1] -= 0.25; if (dz < 0) lim[2] += 0.25; if (dz > 0) lim[3] -= 0.25; return 'skin'; }
    const n = next(d); if (!n) return 'gone'; return ['open', 'door', 'door', 'wall'][hash(Math.min(n.id, c.id) * 131 + Math.max(n.id, c.id)) % 4];
  });
  const [X0, X1, Z0, Z1] = lim;
  add(X0, by, Z0, X1, by + 0.16, Z1, WOODDK, lin('#8d6844'));      // joists
  for (let i = 0; i < 3; i++) add(X0, by + 0.16, Z0 + (Z1 - Z0) * i / 3, X1, y0, Z0 + (Z1 - Z0) * (i + 1) / 3, BOARD[(i + h0) % 3]);      // floorboards
  add(X0, y1, Z0, X1, by + CELL, Z1, WOODDK, lin('#8d6844'));
  dirs.forEach(([dx, dz], d) => {
    const s = side[d]; if (s === 'open' || s === 'gone') return;
    // u runs along the wall; a doorway is 1 m wide and 2.1 m high
    const w = (u0, a, u1, b) => dx ? add(dx < 0 ? X0 : X1 - T, a, cz + u0, dx < 0 ? X0 + T : X1, b, cz + u1, paper, CUT) : add(cx + u0, a, dz < 0 ? Z0 : Z1 - T, cx + u1, b, dz < 0 ? Z0 + T : Z1, paper, CUT);
    const lo = dx ? Z0 - cz : X0 - cx, hi = dx ? Z1 - cz : X1 - cx;
    if (s === 'door') { w(lo, y0, -0.5, y1); w(0.5, y0, hi, y1); w(-0.5, y0 + 2.1, 0.5, y1); } else w(lo, y0, hi, y1);
  });
  // furniture stands with its back to a wall that has no door: an outer one first
  const back = [0, 1, 2, 3].map((k) => (k + hc) % 4).sort((a, b) => ['skin', 'wall', 'door', 'open', 'gone'].indexOf(side[a]) - ['skin', 'wall', 'door', 'open', 'gone'].indexOf(side[b]))[0], [dx, dz] = dirs[back], wall = side[back] === 'skin' || side[back] === 'wall';
  // a box by its middle along the wall (u), its distance from the wall (v), and its size: along, up, away
  const put = (u, v, y, w, hh, d, col) => { const o = v + d / 2 + T; if (dx) { const x = dx < 0 ? X0 + o : X1 - o; add(x - d / 2, y0 + y, cz + u - w / 2, x + d / 2, y0 + y + hh, cz + u + w / 2, col); } else { const z = dz < 0 ? Z0 + o : Z1 - o; add(cx + u - w / 2, y0 + y, z - d / 2, cx + u + w / 2, y0 + y + hh, z + d / 2, col); } };
  const cloth = CLOTH[hc % CLOTH.length], kind = c.lv === 0 ? ['table', 'hearth', 'store', 'shelf'][hc % 4] : ['bed', 'bed', 'table', 'shelf', 'chest'][hc % 5];
  if (kind === 'bed' && wall) { put(0.2, 0, 0, 1.1, 0.95, 0.1, WOODDK); put(0.2, 0.1, 0.12, 1.0, 0.3, 1.8, WOOD); put(0.2, 0.12, 0.42, 0.9, 0.14, 0.45, LINEN); put(0.2, 0.55, 0.42, 1.02, 0.12, 1.34, cloth); put(-0.72, 0, 0, 0.4, 0.5, 0.4, WOOD); }
  else if (kind === 'shelf' && wall) { for (const s of [-1, 1]) put(s * 0.8, 0, 0, 0.08, 2.0, 0.34, WOODDK); for (let k = 0; k < 4; k++) { put(0, 0, 0.08 + k * 0.6, 1.52, 0.06, 0.34, WOOD); if (k < 3) for (let j = 0; j < 2; j++) put(-0.4 + j * 0.8, 0.03, 0.14 + k * 0.6, 0.5, 0.26 + 0.1 * ((k + j + hc) % 3), 0.24, CLOTH[(hc + k * 2 + j) % CLOTH.length]); } }
  else if (kind === 'hearth' && wall) { put(0, 0, 0, 1.4, 1.1, 0.5, PAL.stone); put(0, 0.5, 0.05, 0.8, 0.7, 0.03, IRON); put(0, 0, 1.1, 0.8, H - 1.1, 0.42, PAL.stoneDk); put(-1.0, 0, 0, 0.36, 0.5, 0.36, CLAY); }
  else if (kind === 'chest' && wall) { put(0, 0, 0, 1.1, 0.5, 0.55, WOOD); put(0, 0, 0.5, 1.16, 0.12, 0.6, WOODDK); put(0, 0.8, 0, 1.6, 0.03, 1.1, cloth); }
  else if (kind === 'store') { put(-0.5, 0.05, 0, 0.8, 0.7, 0.8, WOOD); put(0.5, 0.05, 0, 0.7, 0.6, 0.7, BOARD[0]); put(-0.4, 0.1, 0.7, 0.6, 0.5, 0.6, BOARD[2]); put(0.6, 1.0, 0, 0.6, 0.5, 0.5, LINEN); }
  else { put(0, 0.75, 0, 1.9, 0.03, 1.5, cloth); put(0, 1.05, 0.03, 0.2, 0.66, 0.5, WOODDK); put(0, 0.9, 0.69, 1.3, 0.08, 0.8, WOOD); for (const s of [-1, 1]) put(s * 0.95, 1.1, 0.03, 0.38, 0.42, 0.38, WOODDK); put(0.2, 1.2, 0.77, 0.24, 0.2, 0.24, CLAY); }
  return out;
}
// a box's twelve triangles, as corner numbers (bit 0 = x, bit 1 = y, bit 2 = z), counter-clockwise from outside
export const BOX = [[4, 5, 7], [4, 7, 6], [1, 0, 2], [1, 2, 3], [5, 1, 3], [5, 3, 7], [0, 4, 6], [0, 6, 2], [6, 7, 3], [6, 3, 2], [0, 1, 5], [0, 5, 4]];
