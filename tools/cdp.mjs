// cdp.mjs: drive the game in a headless Chrome over the DevTools protocol, for tests and stills when the app's browser
// pane cannot (it lost WebGL once, and one call there may not run longer than 45 s). Needs Node 22 or newer.
//
// Start the browser first, with an empty throwaway profile and sync off (run it in the background, stop it after):
//   "C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=9377
//       --user-data-dir=<a scratch folder> --no-first-run --disable-sync --disable-extensions --mute-audio
//       --disable-background-timer-throttling --disable-renderer-backgrounding about:blank
// Not Edge: with a new profile Edge signs in with the Windows account by itself.
//
//   node cdp.mjs run <url> <file.js>   size the page to 1280x720 at 1.25 (a 1600x900 canvas), load it, wait for
//                                      window.__sw, set __manual, then evaluate the file as one expression (it may be
//                                      an async function call) and print what it returns. No time limit.
//   node cdp.mjs nav <url>             load a page
//   node cdp.mjs eval <file.js>        evaluate in the page as it stands
// Keep each long job in one `run`: if node is stopped, the page goes on running what it was given and answers nothing
// else until it is done.
const PORT = process.env.CDP_PORT || 9377;
const [cmd, arg] = process.argv.slice(2);
const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = list.find((t) => t.type === 'page');
if (!page) { console.error('no page target'); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const waiting = new Map(), events = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } else if (d.method) events.push(d); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
if (cmd === 'run') {       // node cdp.mjs run <url> <file.js>: size the page, load it, wait for the game, evaluate the file, all on one connection
  const fs = await import('node:fs'); const src = fs.readFileSync(process.argv[4], 'utf8');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.25, mobile: false });
  await send('Page.navigate', { url: arg });
  for (let i = 0; i < 300 && !events.some((e) => e.method === 'Page.loadEventFired'); i++) await new Promise((r) => setTimeout(r, 100));
  const boot = "(async () => { for (let i = 0; i < 200 && !window.__sw; i++) await new Promise((r) => setTimeout(r, 150)); if (!window.__sw) return 'not loaded'; window.__manual = true; await new Promise((r) => setTimeout(r, 1200)); return __sw.renderer.domElement.width + 'x' + __sw.renderer.domElement.height; })()";
  const b = await send('Runtime.evaluate', { expression: boot, awaitPromise: true, returnByValue: true });
  console.log('canvas', b.result?.result?.value);
  const r = await send('Runtime.evaluate', { expression: src, awaitPromise: true, returnByValue: true, timeout: 3600000 });
  if (r.result && r.result.exceptionDetails) console.log('EXCEPTION', JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  else console.log(typeof r.result?.result?.value === 'string' ? r.result.result.value : JSON.stringify(r.result?.result?.value));
  const errs = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  console.log('console errors:', errs.length, errs.length ? JSON.stringify(errs.slice(0, 3).map((e) => e.params.exceptionDetails?.exception?.description || e.params.args?.map((a) => a.value || a.description).join(' '))).slice(0, 900) : '');
} else if (cmd === 'nav') {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.25, mobile: false });
  await send('Page.navigate', { url: arg });
  for (let i = 0; i < 300 && !events.some((e) => e.method === 'Page.loadEventFired'); i++) await new Promise((r) => setTimeout(r, 100));
  console.log('loaded', arg);
} else if (cmd === 'eval') {
  const fs = await import('node:fs'); const src = fs.readFileSync(arg, 'utf8');
  const r = await send('Runtime.evaluate', { expression: src, awaitPromise: true, returnByValue: true, timeout: 1200000 });
  if (r.result && r.result.exceptionDetails) console.log('EXCEPTION', JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  else console.log(typeof r.result?.result?.value === 'string' ? r.result.result.value : JSON.stringify(r.result?.result?.value));
  const errs = events.filter((e) => e.method === 'Runtime.exceptionThrown' || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
  if (errs.length) console.log('CONSOLE ERRORS', errs.length, JSON.stringify(errs.slice(0, 3).map((e) => e.params.exceptionDetails?.exception?.description || e.params.args?.map((a) => a.value || a.description).join(' '))).slice(0, 900));
}
ws.close(); process.exit(0);
