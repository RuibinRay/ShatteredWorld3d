// leftovers go at once, a house comes back whole after half a minute (Ray, 2026-12-23)
const sw = window.__sw, g = sw.g, out = {}; window.__manual = true; const ID = window.__life || 'village';
sw.setStage(ID); sw.start('kael', 'brakk', { dummy: true, training: true }); sw.steps(5); const st = sw.stage, V = g.P[0].pos.constructor, [A, B] = g.P;
const far = () => { A.pos.set(0, 0, ID === 'world' ? 150 : 25); B.pos.set(2, 0, ID === 'world' ? 150 : 25); A.vel.set(0, 0, 0); };
const left = () => st.phys.length + st.fly.length + st.sink.length + st.hunks.length + st.slabs.length + st.queue.length + st.timed.length + st.cutQ.length;
const cols0 = st.cols.filter((c) => c.collider).length, bs = st.buildings.filter((b) => !b.prop && Math.hypot(b.x, b.z) < 60).slice(0, 8), props = st.buildings.filter((b) => b.prop && !b.once && Math.hypot(b.x, b.z) < 40).slice(0, 4);
const free0 = st.batches.map((q) => q.free.length).join();
const whole = () => { const M = st.main; let bad = 0, hid = 0; for (const c of st.cells) { if (!c.alive || c.geo !== M || c.orig || c.rising) bad++; else if (!c.col.cut) for (let i = c.v0 * 3; i < c.v1 * 3; i += 97) if (M.pos.array[i] !== M.pos0[i]) { hid++; break; } } let foot = 0; for (const k of st.cols) if (k.foot && M.pos.array[k.foot.v0 * 3 + 1] > -100) foot++; let soot = 0; for (const c of st.cells) for (let i = c.v0 * 3; i < c.v1 * 3; i += 191) if (M.col.array[i] !== M.col0[i]) { soot++; break; } return { bad, hid, foot, soot, stumps: st.stumps.length, dead: st.cols.filter((c) => !c.entry.alive).length, cols: st.cols.filter((c) => c.collider).length - cols0, hurt: st.hurts.size, rises: st.rises.length, homing: st.homing.length, bites: st.bites.length }; };
const clearT = (max = 12) => { let t = 0; while (t < max && (t < 0.4 || left())) { sw.steps(1); t += 1 / 60; } return +t.toFixed(2); };
far(); const tag = (kind, s = {}) => ({ id: 1000 + Math.random() * 1e6 | 0, c: A, s: Object.assign({ n: 1, shape: 'fist' }, s), slot: 'u', kind, hero: A.hero, small: false, blade: false, theme: 'giant' });
// one cut, one ground-floor punch each on several houses, then everything levelled
const T0 = st.t; st.cut(new V(bs[0].x, 1, bs[0].z), new V(1, 0, 0), 0.1, null, { hi: 0.45 }); out.cutGone = clearT(); out.afterCut = [bs[0].cells.filter((c) => c.alive).length, bs[0].cells.length, bs[0].down];
st.level(new V(bs[1].x, 2, bs[1].z), 9); out.levelGone = clearT(); out.levelDown = bs[1].down;
for (const b of bs.slice(2)) { for (const k of b.cols) if (Math.random() < 0.75) st.destroy(k.cells[0], new V(3, 2, 0)); } for (const b of props) st.destroy(b.cells[0], new V(3, 2, 0));
st.chip(new V(bs[2].x, 1, bs[2].z), 6, new V(1, 0, 0), 1); out.fallGone = clearT(); out.down = bs.filter((b) => b.down).length + ' of ' + bs.length; out.standingLow = st.buildings.filter((b) => b.down && b.cells.some((c) => c.alive)).length;
let first = 0, last = 0, seen = 0; const broken = st.hurts.size; for (let t = 0; t < 45 && st.hurts.size + st.rises.length; t += 1 / 60) { sw.steps(1); if (st.rises.length && !first) first = st.t - T0; seen = Math.max(seen, st.rises.length); if (st.rises.length) last = st.t - T0; }
out.back = { broken, first: +first.toFixed(1), last: +last.toFixed(1), atOnce: seen, rebuilt: st.stat.rebuilt }; sw.steps(60); out.whole = whole(); out.free = free0 === st.batches.map((q) => q.free.length).join();
// somebody stands in the lot: it waits; when they step off it comes
{ const b = bs[0]; st.level(new V(b.x, 2, b.z), 6); far(); clearT(); A.pos.set(b.x, 0, b.z); let t = 0; for (; t < 34; t += 1 / 60) { sw.steps(1); A.pos.set(b.x, 0, b.z); } out.waits = [!b.cells[0].alive, st.t - b.fixAt > 0]; far(); sw.steps(20); out.thenRises = !!b.rise || b.cells.every((c) => c.alive);
  // hit while it rises: it is a house at once, and breaks like one
  if (b.rise) { sw.steps(10); st.destroy(b.cols[0].cells[0], new V(2, 2, 0)); out.hitRise = [b.rise === null, st.rises.length, b.cells.filter((c) => !c.alive).length]; } }
sw.start('kael', 'brakk', { dummy: true, training: true }); sw.steps(3); out.newRound = whole(); out.errs = window.__errs.slice(0, 3); return JSON.stringify(out);
