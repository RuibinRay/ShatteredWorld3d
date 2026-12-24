# sheet.py <out folder> <name> <spec>...: writes the jobs of sheet.sh for four browsers.
# spec: hero.slot[@t1,t2,..] or kind:<kind>[@t..] for every skill of a kind; cols=, cw= (width of a cell), stage=
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); H = json.load(open(os.path.join(HERE, '../../heroes.json'), encoding='utf-8'))['heroes']
S = sys.argv.pop(1) + '/'
T={'shot':[.3],'airshot':[.3],'rush':[.2,.42],'rise':[.3,.55],'strike':[.62,.95],'pillar':[.45,.75],'wave':[.32,.62],'beam':[.35,.6],'area':[.16,.34],'field':[.5,1.4],'summon':[.4,.62],'hold':[.5,1.0],'pull':[.3,.5],'counter':[.3],'blink':[.1,.3],'buff':[.35],'ult':[1.0,2.4,3.95],'palm':[.2],'dive':[.3]}
EXTRA={'ju':'rush','ji':'palm','wu':'rise','au':'airshot','ai':'dive'}
for h in H:
    for k,v in EXTRA.items(): h['skills'].setdefault(k,{'name':k,'kind':v,'shape':(h['skills'].get('u') or {}).get('shape')})
name=sys.argv[1]; items=[]; opt=dict(a.split('=') for a in sys.argv[2:] if '=' in a and ':' not in a.split('=')[0]); 
for a in sys.argv[2:]:
    if '=' in a: continue
    spec,_,tt=a.partition('@'); t=[float(x) for x in tt.split(',')] if tt else None
    if spec.startswith('kind:'):
        k=spec[5:]
        for h in H:
            for sl,s in h['skills'].items():
                if s.get('kind')==k and sl not in ('ju','ji','wu','au','ai','mode','awaken') or (k=='ult' and sl=='ult'): items.append([h['id'],sl,t or T.get(k,[.4]),s.get('name','')+' ['+str(s.get('shape'))+']'])
    else:
        hid,sl=spec.split('.'); s=next(h for h in H if h['id']==hid)['skills'][sl]; k='ult' if sl=='ult' else s.get('kind'); items.append([hid,sl,t or T.get(k,[.4]),s.get('name','')+' ['+str(s.get('shape'))+']'])
n=4; per=-(-len(items)//n); cols=int(opt.get('cols',4)); cw=int(opt.get('cw',480)); stage=opt.get('stage','courtyard')
for q in range(n):
    part=items[q*per:(q+1)*per]
    js='const sw = window.__sw; window.__manual = true; const L = '+json.dumps(part)+''';
const cols = %d, cw = %d, ch = Math.round(cw * 9 / 16), cells = L.reduce((a, l) => a + l[2].length, 0), rows = Math.ceil(cells / cols); if (!cells) return 'none';
if (sw.g.stageId !== '%s') sw.setStage('%s'); const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = rows * ch; const x = cv.getContext('2d'); x.font = '600 15px system-ui'; let i = 0; const errs = [], t0 = performance.now();
for (const [id, slot, times, nm] of L) { try {
  sw.start(id, id === 'brakk' ? 'kael' : 'brakk', { dummy: true }); sw.advance(0.3); const [A, B] = sw.g.P; A.en = 300; A.pos.set(-3.5, 0, 0); B.pos.set(3.5, 0, 0); sw.advance(0.1); if (slot === 'au' || slot === 'ai') { A.pos.y = 2.2; A.onGround = false; } A.trySkill(slot); let at = 0;
  for (const t of times) { sw.advance(t - at); at = t; const X = (i %% cols) * cw, Y = Math.floor(i / cols) * ch; x.drawImage(sw.renderer.domElement, X, Y, cw, ch); x.fillStyle = 'rgba(0,0,0,.62)'; x.fillRect(X, Y, Math.min(cw, 14 + x.measureText(id + '.' + slot + ' ' + nm + ' ' + t).width), 21); x.fillStyle = '#fff'; x.fillText(id + '.' + slot + ' ' + nm + ' ' + t, X + 7, Y + 16); i++; }
  await new Promise((r) => setTimeout(r, 0));
} catch (e) { errs.push(id + '.' + slot + ' ' + String(e.stack || e).slice(0, 200)); i++; } }
const bin = atob(cv.toDataURL('image/jpeg', 0.88).split(',')[1]), arr = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k); const st = await fetch('http://127.0.0.1:%s/%s_%d.jpg', { method: 'POST', body: arr }).then((r) => r.status);
return cells + ' cells, ' + Math.round((performance.now() - t0) / 1000) + ' s, saved ' + st + ' ' + JSON.stringify(errs) + JSON.stringify(window.__errs.slice(0, 3));'''%(cols,cw,stage,stage,os.environ.get('SHOTS','4196'),name,q)
    open(S+f'sheet_{q}.js','w',encoding='utf-8').write(js)
print(len(items),'skills',per,'each')
