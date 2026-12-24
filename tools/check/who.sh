# who.sh <hero> <f|b|h> <x,y> [x,y]...: which part of a hero draws these places in the picture (front, back or head; x and y as fractions, 0,0 the top left)? The picture itself is shots/who_<hero>_<f|b|h>.jpg
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; export CDP_PORT="${CDP_PORT:-9333}"; ID=$1; PIC=$2; shift 2; PTS=""; for q in "$@"; do PTS="$PTS[$q],"; done
run who.js "window.__who = { id: '$ID', pic: '$PIC', pts: [${PTS%,}] }" | python -c "
import json, sys
t = sys.stdin.read()
if '{' not in t: print(t[:400]); raise SystemExit(1)
d = json.loads(t[t.index('{'):t.rindex('}') + 1]); print(d['parts'], 'parts, errors', d['errs'])
for r in d['out']:
    print(r['at'], 'rgb', r['rgb']); [print('    ', x) for x in r['drawnBy'] or ['nothing of the hero: the stage, or what they carry at rest']]"
