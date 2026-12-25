// every house and every prop of window.__town hit once, near the ground, by the blow window.__verb: 'level' (an area skill), 'cut' (a blade) or
// 'punch' (which cannot reach a string of flags hung over the street). Which raise an error, which are not harmed at all? With window.__back = 1 it then waits until everything has built itself again
const sw = window.__sw, g = sw.g, ID = window.__town, verb = window.__verb || 'level'; window.__manual = true; sw.setStage(ID); sw.start('kael', 'brakk', { dummy: true, training: true }); sw.steps(5);
const st = sw.stage, V = g.P[0].pos.constructor, [A, B] = g.P, out = { town: ID, verb, houses: 0, props: 0, untouched: [], bad: [] }, far = ID === 'world' ? 194 : 29; A.pos.set(0, 0, far); B.pos.set(2, 0, far); const t0 = performance.now();
const where = (b) => (b.prop ? 'prop ' : 'house ') + Math.round(b.x) + ' ' + Math.round(b.z), n = () => st.stat.broken + st.stat.chipped + st.stat.cuts;
for (const b of st.buildings) {
  if (Math.hypot(b.x - A.pos.x, b.z - A.pos.z) < b.rad + 3) continue; b.prop ? out.props++ : out.houses++;
  // one that the blow on its neighbour has just struck is not cut again in the same moment: it gets a second try two seconds later
  const blow = () => {
    const live = b.cells.filter((c) => c.alive).length, hp = () => b.cells.reduce((s, c) => s + (c.alive ? c.hp : 0), 0), h0 = hp(), c0 = n(); if (!live) return true;
    const k = b.cols.find((q) => q.cells[0].alive) || b.cols.find((q) => q.cells.some((c) => c.alive)), at = new V(k.wx, Math.min(1.5, b.top * 0.5), k.wz), dir = new V(b.x - 0.01, 0, b.z).sub(new V(k.wx, 0, k.wz)); if (dir.lengthSq() < 0.05) dir.set(1, 0, 0); dir.normalize();
    if (verb === 'cut') st.cut(at, dir, 3.4, null, { hi: 0.42 }) || st.punch(at, dir, 0.7, 2.5); else if (verb === 'punch') st.punch(at, dir, 1.2, 2.6) || st.chip(at, 2, dir.clone().multiplyScalar(9)); else st.level(at, Math.max(b.rad, b.top * 0.5) + 1);
    sw.steps(3); return n() !== c0 || hp() !== h0;
  };
  try { if (!blow()) { sw.steps(120); if (!blow()) out.untouched.push(where(b)); } } catch (e) { out.bad.push(where(b) + ': ' + String(e).slice(0, 120)); }
}
try { sw.steps(240); if (window.__back) { let t = 0; for (; t < 260 && st.hurts.size + st.rises.length; t += 0.5) sw.steps(30); sw.steps(60); out.backAfter = Math.round(t) + 4 + ' s'; const M = st.main; out.notBack = st.buildings.filter((b) => !b.once && b.cells.some((c) => !c.alive || c.geo !== M || c.rising)).map(where); } } catch (e) { out.bad.push('afterwards: ' + String(e.stack || e).slice(0, 300)); }
out.secs = Math.round((performance.now() - t0) / 1000); out.untouched = [out.untouched.length, ...out.untouched.slice(0, 12)]; out.bad = [out.bad.length, ...out.bad.slice(0, 14)]; if (out.notBack) out.notBack = [out.notBack.length, ...out.notBack.slice(0, 12)]; out.errs = window.__errs.slice(0, 3); return JSON.stringify(out);
