// the safety net, in the real frame loop: an effect that fails each frame and a town that fails in its own step must end alone, be
// reported, and leave the game running (one such error used to stop the picture for good). `bad` is empty when all is well.
const sw = window.__sw, g = sw.g, wait = (ms) => new Promise((r) => setTimeout(r, ms)), bad = []; sw.setStage('village'); sw.start('kael', 'brakk', { dummy: true }); window.__manual = false; await wait(400);
let ran = 0, ended = 0; const t0 = g.now; g.each(1, () => { throw new Error('test: an effect that fails'); }, () => ended++); g.each(0.5, () => { ran++; }); await wait(1200);
if (g.now - t0 < 0.3) bad.push('the game stopped at the effect that failed'); if (ran < 2) bad.push('the effect after it did not run'); if (ended !== 1) bad.push('its end was called ' + ended + ' times');
const st = sw.stage; st.step = () => { throw new Error('test: a town that fails'); }; const t1 = g.now; await wait(900); if (g.now - t1 < 0.2) bad.push('the game stopped at the town that failed'); delete st.step; await wait(200);
const seen = window.__errs.map(String); if (!seen.some((e) => e.includes('an effect that fails')) || !seen.some((e) => e.includes('a town that fails'))) bad.push('an error was not reported');
window.__manual = true; g.each(1, () => { throw new Error('test: by hand'); }); let got = ''; try { sw.steps(3); } catch (e) { got = e.message; } if (got !== 'test: by hand') bad.push('a test that steps by hand no longer gets the error');
return JSON.stringify({ ran, wentOn: +(g.now - t0).toFixed(1) + ' s', bad });
