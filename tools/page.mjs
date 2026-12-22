// page.mjs: drive a headless Chrome for tests and pictures when the app's Browser pane cannot (it lost WebGL on
// 2026-12-19 after another program filled the video memory). No packages: Node's own WebSocket and fetch.
//
//   1. start the browser once (it stays up):
//        "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --remote-debugging-port=9333
//            --user-data-dir=<a scratch folder> --window-size=1280,720 --no-first-run about:blank
//   2. node page.mjs nav <url>                 open a page and wait for window.__sw
//      node page.mjs eval <file.js> [seconds]  run the file's text as an async function body; prints what it returns
//      node page.mjs shot <out.jpg>            a screenshot of the page as shown, HUD included
//      node page.mjs size 1280 720            make the page that size (stills need 16:9)
//      node page.mjs errors                    console errors and exceptions since the page was opened (kept by eval)
const PORT = +(process.env.CDP_PORT || 9333), [, , cmd, arg, arg2] = process.argv;
import { readFileSync, writeFileSync } from 'node:fs';

const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const tab = tabs.find((t) => t.type === 'page');
if (!tab) { console.error('no page'); process.exit(2); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; waiting.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (body, seconds = 120) => {
  const r = await send('Runtime.evaluate', { expression: `(async () => { ${body} })()`, awaitPromise: true, returnByValue: true, timeout: seconds * 1000 });
  if (r.error) return 'CDP ERROR ' + JSON.stringify(r.error);
  if (r.result.exceptionDetails) return 'EXCEPTION ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  const v = r.result.result.value; return typeof v === 'string' ? v : JSON.stringify(v);
};
// the page keeps its own list of errors, so they survive between calls of this script
const HOOK = `if (!window.__errs) { window.__errs = []; addEventListener('error', (e) => window.__errs.push(String(e.message).slice(0, 300))); addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + String(e.reason).slice(0, 300))); const ce = console.error; console.error = (...a) => { window.__errs.push(a.map(String).join(' ').slice(0, 300)); ce.apply(console, a); }; }`;

if (cmd === 'nav') {
  await send('Page.enable'); await send('Page.navigate', { url: arg });
  await new Promise((r) => setTimeout(r, 800)); await send('Page.reload', { ignoreCache: true });      // or changed scripts come from the cache
  await new Promise((r) => setTimeout(r, 1500));
  let out = 'timeout';
  for (let k = 0; k < 120; k++) { await new Promise((r) => setTimeout(r, 500)); const v = await evalJs(`${HOOK} return window.__sw ? 'ready' : document.readyState;`, 10); if (v === 'ready') { out = 'ready after ' + (k + 1) * 0.5 + ' s'; break; } }
  console.log(out, await evalJs(`const c = document.createElement('canvas'), gl = c.getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return JSON.stringify({ gl: !!gl, gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, errs: window.__errs });`));
} else if (cmd === 'eval') {
  console.log(await evalJs(HOOK + '\n' + readFileSync(arg, 'utf8'), +(arg2 || 120)));
} else if (cmd === 'shot') {
  const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(arg, Buffer.from(r.result.data, 'base64')); console.log('saved', arg);
} else if (cmd === 'size') {                                         // size <width> <height> of the page itself (the window is made larger by its frame)
  const w = await send('Browser.getWindowForTarget'), want = [+arg, +arg2];
  for (let k = 0; k < 3; k++) { const inner = JSON.parse(await evalJs('return JSON.stringify([innerWidth, innerHeight]);')), b = (await send('Browser.getWindowForTarget')).result.bounds; if (inner[0] === want[0] && inner[1] === want[1]) break; await send('Browser.setWindowBounds', { windowId: w.result.windowId, bounds: { width: b.width + want[0] - inner[0], height: b.height + want[1] - inner[1] } }); await new Promise((r) => setTimeout(r, 400)); }
  console.log(await evalJs('return JSON.stringify([innerWidth, innerHeight, devicePixelRatio]);'));
} else if (cmd === 'errors') {
  console.log(await evalJs(`return JSON.stringify(window.__errs || []);`));
} else console.log('nav <url> | eval <file.js> [seconds] | shot <out.jpg> | errors');
ws.close();
