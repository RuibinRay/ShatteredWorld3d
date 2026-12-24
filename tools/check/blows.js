// do all four blows of J J J J land, for every hero, and where is the striking part when they do (metres short of the body; below 0: inside its edge)
const sw = window.__sw, out = {}; window.__manual = true; sw.setStage('courtyard'); const m = sw.meleeTest(); const v = Object.values(m); out.melee = [v.length, v.filter(q => q[0] === 4).length];
const c = sw.contactCheck(), W = [], F = []; let thr = 0; for (const id in c) for (const b of c[id]) { if (b[0] === 'far') continue; if (b[0] > 0.12) thr++; (b[1] ? W : F).push(b[0]); } const med = (a) => a.sort((x, y) => x - y)[a.length >> 1]; out.contact = { weapons: [W.length, med(W), Math.max(...W)], limbs: [F.length, med(F), Math.max(...F)], through: thr };
out.errs = window.__errs.slice(0, 3); return JSON.stringify(out);
