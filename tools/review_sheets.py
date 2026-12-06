"""review_sheets.py: one picture per hero for scoring. Left: the 2D game's roster portrait and ultimate art (what the hero
should look like). Right: eight stills from the 3D game (look, melee, four skills, the ultimate twice), made by
__sw.review(id) in the page. Also writes data/review_facts.json for the reviewer.

    python bon3d/sw3d/tools/review_sheets.py [out folder, default shots/rank]
"""
import json, os, sys
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); SW = os.path.dirname(HERE)
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SW, "shots", "rank"); os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(SW, "heroes.json"), encoding="utf-8"))
W, H, LW = 400, 225, 262
facts = {}
for h in D["heroes"]:
    i = h["id"]; k = h["skills"]; slots = [s for s in ("u", "su", "i", "si", "wo") if s in k][:4]
    labels = ["look", "melee (4th hit of J J J J)"] + [f"{s.upper()}: {k[s]['name']} ({k[s]['kind']}, {k[s].get('shape', '-')})" for s in slots] + ["ultimate, 2.4 s in", "ultimate, the last blast"]
    sheet = Image.new("RGB", (LW + 4 * W, 2 * (H + 18)), (16, 16, 20)); d = ImageDraw.Draw(sheet)
    for n, name in enumerate(("hero_", "ult_")):
        p = os.path.join(SW, "assets", "heroes", name + i + ".png")
        if os.path.exists(p):
            im = Image.open(p).convert("RGB"); s = min(LW / im.width, (H + 10) / im.height); im = im.resize((int(im.width * s), int(im.height * s)), Image.NEAREST)
            sheet.paste(im, ((LW - im.width) // 2, 18 + n * (H + 18)))
    d.text((4, 3), f"{h['name']} ({i}): 2D roster art", fill=(255, 220, 120)); d.text((4, H + 21), "2D ultimate art", fill=(255, 220, 120))
    for n in range(8):
        p = os.path.join(SW, "shots", f"r_{i}_{n}.jpg"); x, y = LW + (n % 4) * W, (n // 4) * (H + 18)
        if os.path.exists(p):
            sheet.paste(Image.open(p).convert("RGB").resize((W, H)), (x, y + 18))
        d.text((x + 4, y + 3), labels[n] if n < len(labels) else "", fill=(240, 240, 240))
    sheet.save(os.path.join(OUT, i + ".jpg"), quality=84)
    facts[i] = {"name": h["name"], "title": h["title"], "element": h["element"], "weapon": h["weapon"], "look": h.get("look"), "ult": h.get("ult"),
                "skills": {s: {"name": k[s]["name"], "kind": k[s]["kind"], "shape": k[s].get("shape"), "desc": k[s]["desc"]} for s in slots + ["ult"] if s in k}}
json.dump(facts, open(os.path.join(SW, "data", "review_facts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(facts), "sheets in", OUT)
