// window.__town: a hero comes down over the middle of every column of every house in a duel, once by falling and once by a dive kick. Nobody may end
// up between the walls. Prints for each way: how many tries, how many ended inside a house, and where; `roofs`: how many roofs the dives met, how many of
// those gave way (all of them should), and which did not
const sw = window.__sw, g = sw.g, K = g.knock, out = {}; window.__manual = true; sw.setStage(window.__town || 'village');
for (const how of ['fall', 'dive']) {
  let n = 0, met = 0, through = 0; const bad = [], held = []; sw.start('kael', 'sen', { dummy: true, training: true }); sw.steps(4); const [A, B] = g.P, st = sw.stage;
  for (const b of st.buildings) {
    if (b.prop || b.down || Math.hypot(b.x, b.z) > 27) continue;
    for (const k of b.cols) {
      const c = k.cells.filter((q) => q.alive).pop(); if (!c) continue; const p = b.world(k.cx, 0, k.cz), r = Math.hypot(p.x, p.z) || 1; if (r > 27) continue; n++;
      B.pos.set(-p.x / r * 14, 0, -p.z / r * 14); B.vel.set(0, 0, 0); B.state = 'move'; B.hp = 240;
      A.pos.set(p.x, c.box[4] + 1.2, p.z); A.vel.set(0, -1, 0); A.state = 'jump'; A.onGround = false; A.atk = null; A.out = null; A.yaw = Math.atan2(B.pos.x - p.x, B.pos.z - p.z); const t0 = g.now, l0 = K.landed; sw.steps(1);
      if (how === 'dive') { sw.key('KeyS', true); sw.tap('KeyJ'); sw.steps(1); sw.key('KeyS', false); }
      for (let s = 0; s < 120 && !A.onGround; s++) sw.steps(1); sw.steps(40);
      if (how === 'dive' && A.roofT >= t0) { met++; if (K.landed > l0 && K.last.T.down && K.last.broke) through++; else held.push(b.id + ':' + b.cols.indexOf(k)); }
      if (!g.room(A.pos, 0.2)) bad.push(b.id + ':' + b.cols.indexOf(k) + ' at ' + A.pos.x.toFixed(1) + ' ' + A.pos.y.toFixed(1) + ' ' + A.pos.z.toFixed(1));
    }
  }
  out[how] = [n, bad.length, ...bad.slice(0, 5)]; if (how === 'dive') out.roofs = [met, through, ...held.slice(0, 6)];
}
return JSON.stringify(out);
