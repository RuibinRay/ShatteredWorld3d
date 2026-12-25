// does every skill damage a building? window.__towns = ['village', 'city'] with six heroes each, or ['world'] with the twelve
// (window.__half = 0 or 1 takes every other one of them: the open world is the slow one). window.__who = [from, to] takes those of
// all 65 instead, on every town named (everyone.sh)
const sw = window.__sw, out = {}, half = window.__half, who = window.__who; window.__manual = true;
for (const st of window.__towns) { sw.setStage(st); const w = sw.wreckTest(who ? Object.keys(sw.HEROES).slice(...who) : st === 'world' ? sw.ROSTER12.filter((_, i) => half === undefined || i % 2 === half) : sw.ROSTER12.slice(0, 6)); out[st] = [w.cast, w.miss, w.errors.slice(0, 2)]; }
out.errs = window.__errs.slice(0, 3); return JSON.stringify(out);
