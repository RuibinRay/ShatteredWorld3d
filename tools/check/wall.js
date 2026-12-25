// a duel in a town (window.__town) with the opponent close to a wall, every skill of the heroes window.__who = [from, to]: does either
// fighter end inside a standing house, or stay in one for more than three frames? window.__only = ['blink'] and window.__reps = 6 for one kind, often
const sw = window.__sw, g = sw.g, st = window.__town, only = window.__only, ids = window.__ids || Object.keys(sw.HEROES).slice(...window.__who), out = { town: st, casts: 0, bad: [] }; window.__manual = true; sw.setStage(st);
let seed = 7, S = null; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };      // the same spots every time
const inside = (p, pad) => S.cols.some((c) => { if (!c.entry || !c.entry.alive || !c.solid || p.y >= c.h) return false; const dx = p.x - c.wx, dz = p.z - c.wz, C = Math.cos(c.b.yaw), N = Math.sin(c.b.yaw); return Math.abs(dx * C - dz * N) < c.hw + pad && Math.abs(dx * N + dz * C) < c.hd + pad; });
for (const id of ids) for (const s of Object.keys(sw.HEROES[id].skills)) {
  const kind = sw.HEROES[id].skills[s].kind; if (only && !only.includes(kind)) continue;
  for (let n = 0; n < (window.__reps || 1); n++) try {
    sw.start(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); g.phase = 'fight'; S = sw.stage; const [A, B] = g.P, big = S.buildings.filter((q) => q.top > 4 && q.cells.length > 8); let at = null;
    for (let k = 0; k < 400 && !at; k++) {
      const q = big[Math.floor(rnd() * big.length)], w = rnd() * 6.283, on = (u) => ({ x: q.x + Math.cos(w) * u, y: 0, z: q.z + Math.sin(w) * u }); let u = q.rad + 6; const e = on(u); if (Math.hypot(e.x, e.z) > 30 || inside(e, 0.5)) continue;
      while (u > 0 && !inside(on(u), 0.46)) u -= 0.1; const f = u + 0.12 + rnd() * 0.8; if (!inside(on(f), 0.45) && !inside(on(f + 4), 0.5)) at = [on(f + 4), on(f)];
    }
    if (!at) { out.bad.push(id + '.' + s + ': found no wall'); continue; }
    A.en = 300; A.pos.set(at[0].x, 0, at[0].z); B.pos.set(at[1].x, 0, at[1].z); A.face(B.pos); B.face(A.pos); sw.steps(4); A.trySkill(s); out.casts++; let stuck = 0;
    for (let i = 0; i < (s === 'ult' ? 400 : 260); i++) { sw.steps(1); if (A.pos.y < 1 && inside(A.pos, -0.3)) stuck++; if (i > 60 && A.state === 'move' && B.state === 'move') break; }
    const a = A.pos.y < 1 && inside(A.pos, -0.3), b = B.pos.y < 1 && inside(B.pos, -0.3); if (a || b || stuck > 3) out.bad.push(`${id}.${s} ${kind}: ${[a && 'the caster ends in a wall', b && 'the opponent ends in a wall', stuck > 3 && stuck + ' frames in a wall'].filter(Boolean).join(', ')}`);
  } catch (e) { out.bad.push(id + '.' + s + ' ERROR ' + String(e.stack || e).slice(0, 200)); }
}
if (window.__errs.length) out.bad.push('page error: ' + String(window.__errs[0]).slice(0, 200)); return JSON.stringify(out);
