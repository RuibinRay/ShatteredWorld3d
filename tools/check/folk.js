// the peaceful side of the open world, by its keys: walk up to each of the 64 neighbours, E to talk, E for the next line four times, walk
// off to end it; then open every relic chest, one with a plain blow (J), the next with a skill. `bad` lists a neighbour who cannot be reached or does not
// speak, a line that is empty or has a hole in it, a talk that does not end, a chest that does not break or does not pay.
const sw = window.__sw, g = sw.g, out = { met: 0, lines: 0, chests: 0, bad: [] }; window.__manual = true; const e0 = window.__errs.length; let most = 0; out.slow = [];
sw.setStage('world'); sw.start(window.__hero || 'kael'); sw.steps(6); const ow = sw.ow, me = g.P[0];
const put = (x, z, tx, tz) => { me.pos.set(x, 0, z); me.vel.set(0, 0, 0); me.state = 'move'; me.hp = me.hpMax; me.en = 300; me.cd = {}; ow.yaw = me.yaw = Math.atan2(tx - x, tz - z); };
const spot = (x, z, r, first) => { for (let k = 0; k < 24; k++) { const w = first + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.262, px = x + Math.sin(w) * r, pz = z + Math.cos(w) * r; if (ow.open(px, pz, 0.45)) return [px, pz]; } return null; };
for (const n of ow.folk) {
  const id = n.hero.id;
  try {
    const p = spot(n.x, n.z, 1.8, n.yaw); if (!p) { out.bad.push(id + ': nowhere to stand beside'); continue; } put(p[0], p[1], n.x, n.z); sw.steps(4);
    if (!ow.near) { out.bad.push(id + ': not near'); continue; } if (ow.near !== n) out.bad.push(id + ': ' + ow.near.hero.id + ' is nearer');
    sw.tap('KeyE'); sw.steps(3); if (!ow.talk) { out.bad.push(id + ': no talk'); continue; } if (ow.talk !== n) continue; out.met++; const said = new Set();
    for (let k = 0; k < 5; k++) { const t = ow.sayText.textContent; if (!t || t.length < 4 || /undefined|null|NaN|\[object|\$\{/.test(t)) out.bad.push(id + ' line ' + k + ': "' + t + '"'); said.add(t); sw.tap('KeyE'); sw.steps(2); } out.lines += said.size; if (said.size < 2) out.bad.push(id + ': says only one thing');
    sw.steps(30); sw.key('KeyS'); sw.steps(20); sw.key('KeyS', false); if (ow.talk) { out.bad.push(id + ': the talk does not end'); ow.shut(); }
  } catch (e) { out.bad.push(id + ' ERROR ' + String(e.stack || e).slice(0, 200)); }
}
if (ow.stat.met !== 64) out.bad.push('the counter says ' + ow.stat.met + ' met');
for (const [c, ch] of ow.O.chests.entries()) {
  const where = 'chest ' + Math.round(ch.x) + ' ' + Math.round(ch.z);
  try {
    const p = spot(ch.x, ch.z, 3, Math.atan2(-ch.x, -ch.z)); if (!p) { out.bad.push(where + ': nowhere to stand beside'); continue; } put(p[0], p[1], ch.x, ch.z); sw.steps(4); const h0 = me.hpMax, r0 = ow.stat.relics; let k = 0;
    if (c % 2 === 0) { for (; k < 3 && !ch.got; k++) { sw.tap('KeyJ'); for (let i = 0; i < 40 && !ch.got; i++) sw.steps(1); } out.mostBlows = Math.max(out.mostBlows || 0, k); if (ch.got) out.byBlows = (out.byBlows || 0) + 1; else out.bad.push(where + ': three plain blows do not open it'); k = 0; }
    const all = Object.keys(me.hero.skills); for (; k < all.length && !ch.got; k++) { put(p[0], p[1], ch.x, ch.z); sw.steps(4); me.trySkill(all[k]); for (let i = 0; i < 200 && !ch.got; i++) sw.steps(1); for (let i = 0; i < 300 && me.state === 'cast'; i++) sw.steps(1); } most = Math.max(most, k); if (k > 1) out.slow.push(where + ' ' + k);
    if (!ch.got) out.bad.push(where + ': no skill opens it'); else { out.chests++; if (me.hpMax !== h0 + 20 || ow.stat.relics !== r0 + 1) out.bad.push(where + ': pays ' + (me.hpMax - h0) + ' health, counts ' + (ow.stat.relics - r0)); }
  } catch (e) { out.bad.push(where + ' ERROR ' + String(e.stack || e).slice(0, 200)); }
}
out.of = ow.O.chests.length; out.mostSkills = most; if (window.__errs.length > e0) out.bad.push('page error: ' + String(window.__errs[e0]).slice(0, 200));
return JSON.stringify(out);
