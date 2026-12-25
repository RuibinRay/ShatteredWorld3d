// whole matches (best of three) between two hard bots in the town window.__town, pairs window.__pairs = [from, to] of 33, so that every
// hero fights in both towns, against someone else in each. `bad`: no end, under the floor, a position that is no number, unseen, a camera in the ground
const sw = window.__sw, g = sw.g, cam = sw.camera, st = window.__town, ids = Object.keys(sw.HEROES), out = { town: st, matches: [], bad: [] }; window.__manual = true; sw.setStage(st);
for (let k = window.__pairs[0]; k < window.__pairs[1]; k++) {
  const p = st === 'village' ? ids[(2 * k) % 65] : ids[k % 65], q = st === 'village' ? ids[(2 * k + 1) % 65] : ids[(k + 32) % 65], who = p + ' v ' + q, e0 = window.__errs.length, m = { low: 0, cam: 0, nan: 0, unseen: 0, ph: 0, broke: 0 };
  try {
    g.diff = 'hard'; sw.start(p, q, { botP1: true }); sw.steps(2); let n = 0, rounds = 1; const T = () => sw.stage.stat.broken + sw.stage.stat.cuts;
    for (; n < 60 * 330 && g.phase !== 'over'; n += 6) {
      if (g.phase === 'ko') g.koAt = performance.now() - 4000; const r = g.round; m.broke = Math.max(m.broke, T()); sw.steps(6); if (g.round !== r) rounds++;
      if (g.phase === 'fight') for (const f of g.P) { m.low = Math.min(m.low, f.pos.y); if (![f.pos.x, f.pos.y, f.pos.z].every(Number.isFinite)) m.nan++; if (!f.fig.root.visible && f.state !== 'cast') m.unseen++; }
      m.ph = Math.max(m.ph, g.physMs || 0); if (!(cam.position.y > 0.15) || !Number.isFinite(cam.position.x + cam.position.z)) m.cam++;
    }
    out.matches.push(`${who}: ${rounds} rounds, ${Math.round(n / 60)} s, skills ${g.stats.map((x) => x.skills).join(' and ')}, ${m.broke} broken in a round, physics ${m.ph.toFixed(0)} ms at most`);
    const why = [g.phase !== 'over' && 'no end (' + g.phase + ')', !(m.low > -0.1) && 'under the floor ' + m.low.toFixed(2), m.nan && 'NaN', m.unseen > 2 && 'unseen ' + m.unseen, m.cam && 'camera ' + m.cam].filter(Boolean); if (why.length) out.bad.push(who + ': ' + why.join(', '));
  } catch (e) { out.bad.push(who + ' ERROR ' + String(e.stack || e).slice(0, 240)); }
  if (window.__errs.length > e0) out.bad.push(who + ' page error: ' + String(window.__errs[e0]).slice(0, 200));
}
g.botP1 = false; return JSON.stringify(out);
