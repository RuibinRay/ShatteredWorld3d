# smoke.py <folder of answers> [save]: joins the four parts and compares every damage number with damage.json
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); base = os.path.join(here, 'damage.json'); dmg, cast, zero, bad = {}, 0, [], []
for k in range(4):
    text = open(os.path.join(sys.argv[1], f'smoke_{k}.json'), encoding='utf-8').read()
    if '{' not in text: bad.append(text[:300]); continue
    d = json.loads(text[text.index('{'):text.rindex('}') + 1]); dmg.update(d['dmg']); cast += d['cast']; zero += d['zero']; bad += d['errors'] + d['errs']
print(f'{cast} casts, {len(bad)} errors, no damage: {zero}')
for b in bad: print('  ', b)
if 'save' in sys.argv[2:]: json.dump(dmg, open(base, 'w', encoding='utf-8'), indent=0, sort_keys=True); print('saved', len(dmg), 'numbers')
elif os.path.exists(base):
    old = json.load(open(base, encoding='utf-8')); diff = [(k, v, dmg.get(k)) for k, v in old.items() if abs(v - (dmg.get(k) or 0)) > 0.11]
    print(f'{len(old)} damage numbers, {len(diff)} differ from damage.json')
    for d in sorted(diff, key=lambda d: -abs(d[1] - (d[2] or 0)))[:40]: print('  ', *d)
sys.exit(1 if bad else 0)
