# sheet.sh <name> [cols=6] [cw=330] [stage=courtyard] <hero.slot@t1,t2 | kind:<kind>@t1,t2>...: pictures of skills at chosen moments, on one sheet
# FRESH=1 after an edit (or the pages keep the old code); the sheet lands in shots/<name>.jpg
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"; python "$CHECK/sheet.py" "$OUT" "$@" || exit 1
for k in 0 1 2 3; do ( export CDP_PORT=$((9333 + k % WIDE)); echo 'return !!(window.__sw && window.__sw.g && window.__sw.setStage)' > "$OUT/ready_$CDP_PORT.js"
if [ -n "$FRESH" ] || ! page eval "$OUT/ready_$CDP_PORT.js" 2>/dev/null | grep -q true; then page size 1600 900 > /dev/null; open_page; fi; echo "$k: $(page eval "$OUT/sheet_$k.js" 110)" ) & [ $(((k + 1) % WIDE)) = 0 ] && wait; done; wait
python - "$GAME/shots" "$1" <<'P'
import os, sys, time
from PIL import Image
base = os.path.join(sys.argv[1], sys.argv[2]); parts = [Image.open(f'{base}_{k}.jpg') for k in range(4) if os.path.exists(f'{base}_{k}.jpg') and time.time() - os.path.getmtime(f'{base}_{k}.jpg') < 200]
if not parts: sys.exit('no pictures: is shot_receiver.py running on port 4196?')
out = Image.new('RGB', (parts[0].width, sum(p.height for p in parts))); y = 0
for p in parts: out.paste(p, (0, y)); y += p.height
out.save(base + '.jpg', quality=88); print(base + '.jpg', out.size)
P
