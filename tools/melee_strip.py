"""melee_strip.py: lays out the stills from __sw.meleeStrip(id) as one sheet, a row a hero. Twelve panels a row: the four
blows of J J J J, each at its wind-up (w), at contact (c) and in its follow-through (f), then the struck fighter thrown (a)
and down (d) after the fourth.

    python bon3d/sw3d/tools/melee_strip.py <out name> <id,id,...>      -> shots/<out name>.jpg
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); SHOTS = os.path.join(os.path.dirname(HERE), "shots")
name, ids = sys.argv[1], sys.argv[2].split(",")
W, H = 250, 218
try: font = ImageFont.truetype("arialbd.ttf", 15)
except OSError: font = ImageFont.load_default()
sheet = Image.new("RGB", (70 + 14 * W, 22 + len(ids) * (H + 4)), (16, 16, 20)); d = ImageDraw.Draw(sheet)
for k in range(4):
    for j, lab in enumerate(("wind-up", "contact", "follow-through")):
        d.text((70 + (k * 3 + j) * W + 6, 3), f"blow {k + 1}: {lab}", fill=(255, 220, 120) if j == 1 else (200, 200, 210), font=font)
for j, lab in enumerate(("thrown", "down")):      # round 30: the struck fighter after the fourth blow, the camera on them
    d.text((70 + (12 + j) * W + 6, 3), f"blow 4: {lab}", fill=(160, 230, 255), font=font)
for r, i in enumerate(ids):
    y = 22 + r * (H + 4); d.text((4, y + H // 2), i, fill=(255, 220, 120), font=font)
    for k in range(4):
        for j, ph in enumerate("wcf"):
            p = os.path.join(SHOTS, f"ms_{i}_{k}_{ph}.jpg")
            if not os.path.exists(p): continue
            im = Image.open(p).convert("RGB"); w, h = im.size
            cw = int(h * 0.62 * W / H); c = im.crop((w // 2 - cw // 2, int(h * 0.22), w // 2 + cw // 2, int(h * 0.84))).resize((W, H))
            sheet.paste(c, (70 + (k * 3 + j) * W, y))
    for j, ph in enumerate("ad"):
        p = os.path.join(SHOTS, f"ms_{i}_3_{ph}.jpg")
        if not os.path.exists(p): continue
        im = Image.open(p).convert("RGB"); w, h = im.size
        cw = int(h * 0.62 * W / H); c = im.crop((w // 2 - cw // 2, int(h * 0.22), w // 2 + cw // 2, int(h * 0.84))).resize((W, H))
        sheet.paste(c, (70 + (12 + j) * W, y))
out = os.path.join(SHOTS, name + ".jpg"); sheet.save(out, quality=88); print(out, sheet.size)
