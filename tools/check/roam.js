// the open world played as the heroes window.__who = [from, to]: run, sprint, jump, every skill at a standing house with nobody to aim
// at, a word with a neighbour, and with window.__duel a duel (your hero played by the hard bot) against the next hero of the list, so that all
// 65 together fight at every home on the map: a fault can sit in one house. `bad` lists
// what went wrong: a skill that did not start, never ended, broke nothing, or left the hero inside a house, under the floor or unseen.
// window.__ids = ['nami'] and window.__only = ['blink'] take only those heroes and kinds of skill
const sw = window.__sw, g = sw.g, ids = window.__ids || Object.keys(sw.HEROES).slice(...window.__who), only = window.__only, out = { heroes: ids.length, casts: 0, duels: [], bad: [] }; window.__manual = true; sw.setStage('world');
for (const id of ids) {
  const e0 = window.__errs.length;
  try {
    sw.start(id); sw.steps(6); const ow = sw.ow, me = g.P[0], S = sw.stage; if (!ow.on || ow.folk.length !== 64 || ow.folk.some((n) => n.hero.id === id)) out.bad.push(id + ': ' + ow.folk.length + ' neighbours');
    me.pos.set(0, 0, 4); ow.yaw = me.yaw = 0.35; let p = me.pos.clone(), top = 0; sw.key('KeyW'); sw.steps(60); const run = me.pos.distanceTo(p); p = me.pos.clone(); sw.key('KeyL'); sw.steps(60); const sprint = me.pos.distanceTo(p); sw.key('KeyL', false); sw.key('KeyW', false); sw.tap('Space'); sw.steps(50, () => { top = Math.max(top, me.pos.y); }); sw.steps(20); if (run < 4 || sprint < 8 || top < 1) out.bad.push(`${id}: runs ${run.toFixed(1)}, sprints ${sprint.toFixed(1)}, jumps ${top.toFixed(1)}`);
    const big = S.buildings.filter((q) => q.top > 4 && Math.hypot(q.x, q.z) < 120 && q.cells.length > 8), used = new Set(), broke = () => S.stat.broken + S.stat.chipped + S.stat.cuts; let j = 0;
    for (const s of Object.keys(me.hero.skills)) { if (only && !only.includes(me.hero.skills[s].kind)) continue;
      let at = null; for (let n = 0; n < big.length && !at; n++) { const q = big[(j * 7 + n) % big.length]; if (used.has(q) || q.cells.some((c) => !c.alive)) continue; for (let k = 0; k < 16 && !at; k++) { const w = k / 16 * 6.283, x = q.x + Math.cos(w) * (q.rad + 4.5), z = q.z + Math.sin(w) * (q.rad + 4.5); if (ow.open(x, z, 1.2)) at = { q, x, z }; } if (at) used.add(at.q); } j++; if (!at) { out.bad.push(id + '.' + s + ': no house left'); continue; }
      if (me.hero.skills[s].kind === 'counter') for (let n = 0; n < 60; n++) { const L = Math.hypot(at.q.x - at.x, at.q.z - at.z), x = at.x + (at.q.x - at.x) / L * 0.1, z = at.z + (at.q.z - at.z) / L * 0.1; if (!ow.open(x, z, 1.2)) break; at.x = x; at.z = z; }      // a counter reaches 5.5 m: close to the wall
      const face = () => { me.yaw = ow.yaw = Math.atan2(at.q.x - me.pos.x, at.q.z - me.pos.z); me.en = 300; me.cd = {}; me.hp = me.hpMax; }; me.pos.set(at.x, 0, at.z); me.vel.set(0, 0, 0); me.state = 'move'; face(); sw.steps(8); face();
      const n0 = broke(); me.trySkill(s); out.casts++; const began = me.state === 'cast'; let i = 0, low = 0; for (; i < 420; i++) { sw.steps(1); low = Math.min(low, me.pos.y); if (i > 30 && me.state !== 'cast') break; } sw.steps(40);
      const why = [!began && 'did not start', i >= 420 && 'never ended', !ow.open(me.pos.x, me.pos.z, -0.25) && me.pos.y < 1 && 'inside a house', !me.fig.root.visible && 'unseen', !(low > -0.1) && 'under the floor', me.pos.y > 25 && 'in the sky', broke() === n0 && 'broke nothing'].filter(Boolean); if (why.length) out.bad.push(`${id}.${s} ${me.hero.skills[s].kind}: ${why.join(', ')}`);
    }
    const far = (q) => Math.hypot(q.x, q.z), all = Object.keys(sw.HEROES), next = all[(all.indexOf(id) + 1) % 65], n = window.__duel ? ow.folk.find((q) => q.hero.id === next) : ow.folk.slice().sort((x, y) => far(x) - far(y))[0]; me.pos.set(n.x + Math.sin(n.yaw) * 1.8, 0, n.z + Math.cos(n.yaw) * 1.8); me.vel.set(0, 0, 0); me.state = 'move'; sw.steps(6); sw.tap('KeyE'); sw.steps(3); if (!ow.talk) out.bad.push(id + ': no talk');
    if (window.__duel) { g.diff = 'hard'; sw.tap('KeyC'); sw.steps(3); g.botP1 = true; let k = 0; for (; k < 5400 && ow.duel; k += 30) sw.steps(30); g.botP1 = false; sw.steps(60); const st = ow.state(); out.duels.push([id, n.hero.id, Math.round(k / 60) + ' s', st.wins ? 'won' : st.losses ? 'lost' : 'NO END']); if (!st.wins && !st.losses) out.bad.push(id + ': the duel with ' + n.hero.id + ' had no end'); }
  } catch (e) { out.bad.push(id + ' ERROR ' + String(e.stack || e).slice(0, 240)); }
  if (window.__errs.length > e0) out.bad.push(id + ' page error: ' + String(window.__errs[e0]).slice(0, 200));
}
return JSON.stringify(out);
