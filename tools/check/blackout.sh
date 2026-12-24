# blackout.sh: does any hero, in any pose or skill, make a picture that is black? (four parts, 2 to 3 minutes; blackout.sh body: 1 minute, the poses alone)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; in_four blackout.js "window.__part = [K, 4]; window.__what = '${1:-all}'" black; python - "$OUT" <<'P'
import json, sys
n = f = b = 0
for k in range(4):
    t = open(f'{sys.argv[1]}/black_{k}.json', encoding='utf-8').read()
    if '{' not in t: print(k, 'NO ANSWER', t[:300]); continue
    d = json.loads(t[t.index('{'):t.rindex('}') + 1]); n += d['heroes']; f += d['frames']; b += d['bad']; print(f"part {k}: {d['heroes']} heroes, {d['frames']} pictures, {d['bad']} black, {d['secs']} s, errors {d['errs']}")
    for w in d['black']: print('  ', w)
print(f'{n} heroes, {f} pictures, {b} black')
P
