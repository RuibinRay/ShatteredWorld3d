# smoke.sh [save]: every skill of all heroes cast once, damage against damage.json (four browsers, about 1 minute)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; in_four smoke.js 'window.__part = [K, 4]' smoke; python "$CHECK/smoke.py" "$OUT" $1
