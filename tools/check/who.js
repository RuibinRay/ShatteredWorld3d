// which part of a hero draws a place in the picture? window.__who = { id, pic: 'f' | 'b' | 'h', pts: [[x, y], ...] as fractions of the picture }
// Hides one mesh at a time, draws again and reads the pixels: the shader's own cloth and folds count, which a ray through the scene would miss
const sw = window.__sw, g = sw.g, { id, pic, pts } = window.__who; window.__manual = true; sw.setStage('courtyard'); const R = sw.renderer, W = 1600, H = 900;
const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true });
const L = sw.HEROES[id].look || {}, b = L.build === 'heavy' ? 1.08 : L.build === 'tall' ? 1.12 : L.build === 'small' ? 0.86 : 1;
sw.start(id, id === 'kael' ? 'nyra' : 'kael', { dummy: true }); const [A, B] = g.P; A.blinkT = B.blinkT = 9; A.pos.set(0, 0, 0); B.pos.set(0, 0, 13); sw.advance(0.9); A.pos.set(0, 0, 0); sw.advance(0.05);
const p = A.pos, at = (a, r, y) => [p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r], hd = A.fig.b.head.getWorldPosition(A.pos.clone()); hd.y += 0.1; hd.z += 0.02;
const [from, to] = pic === 'f' ? [at(0.45, 4.5 * b, 1.1 * b), [p.x, 0.93 * b, p.z]] : pic === 'b' ? [at(Math.PI + 0.4, 4.5 * b, 1.2 * b), [p.x, 0.93 * b, p.z]] : [[hd.x + Math.sin(0.3) * 1.45, hd.y + 0.05, hd.z + Math.cos(0.3) * 1.45], [hd.x, hd.y - 0.01, hd.z]];
const shot = async () => { await sw.view(from, to, 30, null); cx.drawImage(R.domElement, 0, 0, W, H); return pts.map(([x, y]) => [...cx.getImageData(Math.round(x * W), Math.round(y * H), 1, 1).data].slice(0, 3)); };
const base = await shot(), out = pts.map((pt, i) => ({ at: pt, rgb: base[i], drawnBy: [] })), parts = []; A.fig.root.traverse((o) => { if (o.isMesh && o.visible) parts.push(o); });
for (const m of parts) { m.visible = false; const q = await shot(); m.visible = true; out.forEach((r, i) => { if (q[i].reduce((s, v, k) => s + Math.abs(v - base[i][k]), 0) > 14) r.drawnBy.push([m.name || m.type, 'on ' + (m.parent && m.parent.name), m.material.color ? '#' + m.material.color.getHexString() : '', m.material.side === 1 ? 'outline' : '', 'without it ' + q[i]].filter(Boolean).join(', ')); }); }
if (window.__shots !== false) await sw.view(from, to, 30, 'who_' + id + '_' + pic);
return JSON.stringify({ parts: parts.length, out, errs: window.__errs.slice(0, 2) });
