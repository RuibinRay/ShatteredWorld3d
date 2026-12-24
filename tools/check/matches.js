// hard bot matches: seconds a round, skills, clashes, worst physics
const sw = window.__sw, out = []; window.__manual = true; const g = sw.g;
for (const [st, a, b] of [['courtyard', 'kael', 'garo'], ['courtyard', 'nyra', 'jax'], ['courtyard', 'sen', 'tor'], ['village', 'isolde', 'brann'], ['city', 'vega', 'fenn']]) { sw.setStage(st); g.diff = 'hard'; g.clashes = 0; sw.start(a, b, { botP1: true }); sw.steps(2); let t = 0, ph = 0; const rounds = []; let r = g.round, t0 = 0; for (; t < 9000 && g.phase === 'fight'; t++) { sw.steps(1); ph = Math.max(ph, g.physMs); } out.push([st, a, b, +(t / 60).toFixed(0) + ' s', g.phase, 'skills ' + g.stats.map(q => q.skills), 'clash ' + g.clashes, 'phys ' + ph.toFixed(1)]); } g.botP1 = false;
return JSON.stringify([out, window.__errs.slice(0, 3)]);
