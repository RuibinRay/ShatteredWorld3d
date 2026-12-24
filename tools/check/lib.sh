# lib.sh: paths and the few things every check needs. Use: . "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
CHECK="$(cd "$(dirname "${BASH_SOURCE[0]}")" && (pwd -W 2>/dev/null || pwd))"; GAME="${CHECK%/tools/check}"; OUT="${SW3D_OUT:-$GAME/shots/check}"; mkdir -p "$OUT"
URL="http://localhost:${GP:-4197}/sw3d/index.html?shots=${SHOTS:-4196}"
page() { node "$CHECK/../page.mjs" "$@"; }
# open_page: load the game in the browser on $CDP_PORT, at 1600 x 900 (stills need 16:9), and wait until it can be driven
open_page() { page size 1600 900 > /dev/null; echo 'return !!(window.__sw && window.__sw.g && window.__sw.setStage)' > "$OUT/ready_$CDP_PORT.js"; page nav "$URL" > /dev/null; for i in $(seq 1 60); do page eval "$OUT/ready_$CDP_PORT.js" 2>/dev/null | grep -q true && return 0; sleep 0.6; done; return 1; }
# run <script.js> <setup text>: the script on a fresh page, after the setup; prints what it returns
run() { open_page || { echo "the page did not start"; return 1; }; if [ -n "$2" ]; then echo "$2; return 1" > "$OUT/setup_$CDP_PORT.js"; page eval "$OUT/setup_$CDP_PORT.js" > /dev/null; fi; page eval "$CHECK/$1" 280; }
# in_four <script.js> <setup with K for the part> <name>: four quarters, each in a browser of its own; answers in $OUT/<name>_<k>.json
# BROWSERS=2 uses two browsers, one quarter after another: a page takes about 1.5 GB, and a full memory makes every check slow and wrong
WIDE=${BROWSERS:-4}
in_four() { for k in 0 1 2 3; do ( export CDP_PORT=$((9333 + k % WIDE)); run "$1" "${2//K/$k}" > "$OUT/$3_$k.json" 2>&1 ) & [ $(((k + 1) % WIDE)) = 0 ] && wait; done; wait; }
