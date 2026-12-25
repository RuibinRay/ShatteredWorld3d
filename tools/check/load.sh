# load.sh [port]: does every file parse, has a comment swallowed code, does the page really start, can figures be built? Run after every edit, before anything else
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; export CDP_PORT=${1:-$((9332 + WIDE))}; bad=0
for f in "$GAME"/*.js; do node --check --input-type=module < "$f" || { echo "BAD $f"; bad=1; }; done
python "$CHECK/swallow.py" "$GAME" ${BEFORE:+"$BEFORE"}
open_page && ok=yes || ok=no; echo "page starts: $ok, errors: $(page errors)"
[ $ok = yes ] && echo "figures: $(page eval "$CHECK/figures.js")"; [ $ok = yes ] && [ $bad = 0 ]
