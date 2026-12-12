"""move_strip.py: film strips of body moves, one row per hero, to check motion frame by frame.

    python bon3d/sw3d/tools/move_strip.py <kind> <id,id,...> [frames]

Reads shots/mv_<kind>_<id>_<n>.jpg (made in the page with __sw.still(id, slot, t, name, true)) and writes
shots/strip_<kind>.jpg. Each frame is cropped to the middle of the picture, where the close camera keeps the caster.
"""
import os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); SH = os.path.join(os.path.dirname(HERE), "shots")
kind, ids = sys.argv[1], sys.argv[2].split(","); n = int(sys.argv[3]) if len(sys.argv) > 3 else 4
W, H = 300, 300
sheet = Image.new("RGB", (n * W, len(ids) * (H + 16)), (16, 16, 20)); d = ImageDraw.Draw(sheet)
for r, i in enumerate(ids):
    for k in range(n):
        p = os.path.join(SH, f"mv_{kind}_{i}_{k}.jpg")
        if not os.path.exists(p): continue
        im = Image.open(p).convert("RGB"); w, h = im.size; s = int(h * 0.92)
        im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).resize((W, H))
        sheet.paste(im, (k * W, r * (H + 16) + 16))
    d.text((4, r * (H + 16) + 2), f"{i}: {kind}", fill=(240, 240, 240))
out = os.path.join(SH, f"strip_{kind}.jpg"); sheet.save(out, quality=85); print(out)
