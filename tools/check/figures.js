// six figures of very different builds, and a copy of one: time to build each, or what broke
const sw = window.__sw, { ModelFigure } = await import('./model.js'), out = [], all = Object.values(sw.HEROES);
for (const id of ['kael', 'mako', 'hollis', 'corvin', 'nami', 'brakk']) { try { const t = performance.now(); new ModelFigure(all.find((h) => h.id === id)); out.push(id + ' ' + Math.round(performance.now() - t) + ' ms'); } catch (e) { out.push(id + ' BROKEN ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } }
try { sw.g.clone(all.find((h) => h.id === 'rook'), 'dash'); out.push('clone ok'); } catch (e) { out.push('CLONE BROKEN ' + e.message); }
return JSON.stringify(out);
