"""Builds the stage pictures of the village and the city from stills in bon3d/sw3d/shots (docs/sw3d_stages.md).
    python bon3d/sw3d/tools/stage_sheets.py [suffix]
Needs p_<stage>_<intact|mid|flat>_<fight|air>.jpg and vh_<hero>.jpg / ch_<hero>.jpg, all 16:9, shot by the page
(the capture steps are in the sw3d skill). Writes pictures/stage_<stage>_<state><suffix>.jpg and heroes12_<stage><suffix>.jpg."""
import os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, "..", "shots")
OUT = os.path.join(HERE, "..", "pictures")
SUF = sys.argv[1] if len(sys.argv) > 1 else ""
HEROES = [("isolde", "Isolde: ice pillars up through the floors"), ("nami", "Nami: greatsword, the top cut off"), ("brakk", "Brakk: boulders crater the roof"),
          ("fenn", "Fenn: lightning burst levels what is near"), ("brann", "Brann: bear rush punches through"), ("opal", "Opal: crystal pillars through the building"),
          ("maren", "Maren: water beam cuts a slot"), ("vega", "Vega: the black hole pulls the block in"), ("tor", "Tor: shield rush opens a doorway"),
          ("sen", "Sen: iai cut, the top slides off"), ("kestra", "Kestra: fire wave trenches and scorches"), ("fumi", "Fumi: steam burst levels the front")]


def font(size):
    for name in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def label(d, x, y, text, f):
    w = d.textlength(text, font=f)
    d.rectangle([x, y, x + w + 14, y + f.size + 10], fill=(12, 14, 22))
    d.text((x + 7, y + 4), text, fill=(255, 224, 138), font=f)


def load(name):
    p = os.path.join(SHOTS, name + ".jpg")
    im = Image.open(p).convert("RGB")
    if abs(im.width / im.height - 16 / 9) > 0.03:
        raise SystemExit(f"{name}: not 16:9 ({im.size}); set the pane to 1280x720 and shoot again")
    return im


def pair(stage, state, title):
    a, b = load(f"p_{stage}_{state}_fight"), load(f"p_{stage}_{state}_air")
    w = 1280; h = w * 9 // 16
    S = Image.new("RGB", (w * 2 + 6, h), (12, 14, 22))
    S.paste(a.resize((w, h), Image.LANCZOS), (0, 0)); S.paste(b.resize((w, h), Image.LANCZOS), (w + 6, 0))
    d = ImageDraw.Draw(S); f = font(22)
    label(d, 10, 10, f"{title}: the fight camera", f); label(d, w + 16, 10, f"{title}: from above", f)
    out = os.path.join(OUT, f"stage_{stage}_{state}{SUF}.jpg"); S.save(out, quality=88); print(out, S.size)


def heroes(stage, prefix, title):
    w = 800; h = w * 9 // 16; cols = 4
    S = Image.new("RGB", (cols * w + (cols - 1) * 4, 3 * h + 2 * 4 + 44), (12, 14, 22))
    d = ImageDraw.Draw(S); d.text((10, 8), title, fill=(255, 255, 255), font=font(24))
    f = font(17)
    for i, (hid, text) in enumerate(HEROES):
        x, y = (i % cols) * (w + 4), 44 + (i // cols) * (h + 4)
        S.paste(load(prefix + hid).resize((w, h), Image.LANCZOS), (x, y)); label(d, x + 6, y + 6, text, f)
    out = os.path.join(OUT, f"heroes12_{stage}{SUF}.jpg"); S.save(out, quality=86); print(out, S.size)


def fight(stage, prefix, title):
    names = [n for n in (f"{prefix}_{i}" for i in range(8)) if os.path.exists(os.path.join(SHOTS, n + ".jpg"))][:6]
    if len(names) < 3:
        return
    w = 1066; h = w * 9 // 16
    S = Image.new("RGB", (3 * w + 8, 2 * h + 4 + 44), (12, 14, 22))
    d = ImageDraw.Draw(S); d.text((10, 8), title, fill=(255, 255, 255), font=font(24))
    for i, n in enumerate(names):
        S.paste(load(n).resize((w, h), Image.LANCZOS), ((i % 3) * (w + 4), 44 + (i // 3) * (h + 4)))
    out = os.path.join(OUT, f"fight_{stage}{SUF}.jpg"); S.save(out, quality=86); print(out, S.size)


fight("village", "vbot", "Willowbrook Village: one bot-against-bot match, a still every nine seconds (the fight camera)")
fight("city", "cbot", "Lantern Quarter: one bot-against-bot match, a still every nine seconds (the fight camera)")
for stage, name in (("village", "Willowbrook Village"), ("city", "Lantern Quarter")):
    for state, word in (("intact", "intact"), ("mid", "mid-destruction"), ("flat", "flattened")):
        pair(stage, state, f"{name}, {word}")
heroes("village", "vh_", "The twelve heroes, each breaking the same village house with one skill")
heroes("city", "ch_", "The twelve heroes, each breaking the same city building with one skill")
