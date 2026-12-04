import sys, os
from PIL import Image, ImageDraw
names = sys.argv[2].split(","); out = sys.argv[1]
W, H = 480, 270; cols = 4
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * W, rows * (H + 18)), (16, 16, 20)); d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    im = Image.open(n + ".jpg").convert("RGB").resize((W, H)); x, y = (i % cols) * W, (i // cols) * (H + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 4, y + 3), n, fill=(240, 240, 240))
sheet.save(out, quality=85)
