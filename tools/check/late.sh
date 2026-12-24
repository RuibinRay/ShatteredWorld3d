# late.sh: which shaders are still built in the middle of a fight once warm.js is done? (four browsers, about 2 minutes)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; in_four late.js 'window.__part = [K, 4]; window.__sec = 200' late; python - "$OUT" <<'P'
import json, sys
seen = {}
for k in range(4):
    t = open(f'{sys.argv[1]}/late_{k}.json', encoding='utf-8').read()
    if '{' not in t: print(k, 'NO ANSWER', t[:300]); continue
    d = json.loads(t[t.index('{'):t.rindex('}') + 1]); print(f"part {k}: {d['heroes']} of {d['of']} heroes, {d['warmed']} shaders ready after {d['warmS']} s, {d['programs']} at the end, {len(d['late'])} late, errors {d['errs']}")
    for who, ms, label in d['late']: seen.setdefault(label, []).append(f'{who} {ms} ms')
print(len(seen), 'different late shaders')
for label, who in sorted(seen.items()): print('  ', label, '|', ', '.join(who[:3]))
P
