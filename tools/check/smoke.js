// every skill of a quarter of the heroes, once: window.__part = [k, of]
const sw = window.__sw, [k, of] = window.__part, ids = Object.keys(sw.HEROES), n = Math.ceil(ids.length / of), t0 = performance.now(); window.__manual = true; sw.setStage('courtyard');
const a = sw.smoke(ids.slice(k * n, k * n + n)); return JSON.stringify({ cast: a.cast, errors: a.errors.slice(0, 6), zero: a.zero, dmg: a.dmg, s: Math.round((performance.now() - t0) / 1000), errs: window.__errs.slice(0, 3) });
