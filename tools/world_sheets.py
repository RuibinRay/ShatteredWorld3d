"""Labelled review sheets for the open world (the Shattered Vale) from the stills in bon3d/sw3d/shots.

    python bon3d/sw3d/tools/world_sheets.py [suffix]        (suffix: _r1, _r2 ... ; default _r1)

Reads   shots/wp_*.jpg   the places, from a free camera (the map, the eight places, the tower, the edge, the country)
        shots/wf_b*.jpg  a bot playing: stills taken by the game's own camera in the middle of fights
        shots/wd_*.jpg   two places before, while and after they are wrecked
        shots/wh_*.jpg   screenshots with the HUD, and the heroes beside their shades
Writes  pictures/world_places<suffix>.jpg, world_fight<suffix>.jpg, world_wreck<suffix>.jpg, world_hud_*<suffix>.jpg,
        world_shades<suffix>.jpg. Every panel carries its own label.
"""
import os, sys, glob
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'shots')
OUT = os.path.join(HERE, '..', 'pictures')
SUF = sys.argv[1] if len(sys.argv) > 1 else '_r1'


def font(size):
    for name in ('arialbd.ttf', 'arial.ttf', 'DejaVuSans-Bold.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def sheet(items, cols, out, w=640, h=360):
    """items: [(file stem, label)]"""
    items = [(s, l) for s, l in items if os.path.exists(os.path.join(SHOTS, s + '.jpg'))]
    rows = (len(items) + cols - 1) // cols
    W = Image.new('RGB', (cols * w, rows * h), (16, 18, 24))
    d = ImageDraw.Draw(W)
    f = font(max(13, w // 36))
    for i, (stem, label) in enumerate(items):
        im = Image.open(os.path.join(SHOTS, stem + '.jpg')).convert('RGB').resize((w, h), Image.LANCZOS)
        x, y = (i % cols) * w, (i // cols) * h
        W.paste(im, (x, y))
        tw = d.textlength(label, font=f)
        d.rectangle([x, y, x + tw + 14, y + f.size + 10], fill=(0, 0, 0))
        d.text((x + 7, y + 4), label, fill=(255, 224, 138), font=f)
        d.rectangle([x, y, x + w - 1, y + h - 1], outline=(16, 18, 24), width=2)
    path = os.path.join(OUT, out + SUF + '.jpg')
    W.save(path, quality=88)
    print(out + SUF + '.jpg', W.size, len(items), 'panels')


sheet([('wp_map', 'The whole vale from above (fog off): 212 m across'), ('wp_cross', 'The Crossroads'), ('wp_willow', 'Willowbrook'),
       ('wp_quarter', 'The Lantern Quarter'), ('wp_fort', 'The Old Fort'), ('wp_farm', 'Harrow Farm'),
       ('wp_shrine', 'The Blossom Shrine'), ('wp_fisher', "Fisher's Rest"), ('wp_mill', "Miller's Rise"),
       ('wp_tower', 'In the Quarter, eye level'), ('wp_edge', 'The east gate at the edge'), ('wp_country', 'West road, eye level'),
       ('wp_country2', 'North road: the ruin and the fort'), ('wp_country3', 'South road, eye level'), ('wp_country4', 'Toward the standing stones and the lake')], 3, 'world_places')
FIGHT = 'wf_c' if SUF != '_r1' else 'wf_b'      # round 1's stills were wf_b; later rounds' are wf_c
fights = sorted(glob.glob(os.path.join(SHOTS, FIGHT + '*.jpg')), key=lambda p: int(os.path.basename(p)[4:-4]))[:12]
sheet([(os.path.basename(p)[:-4], 'Bot run, still %d (game camera)' % (i + 1)) for i, p in enumerate(fights)], 3, 'world_fight')
sheet([('wp_quarter', 'Quarter: standing'), ('wd_quarter_mid', 'Quarter: one ultimate and two skills in'), ('wd_quarter_flat', 'Quarter: after eight ultimates'),
       ('wp_willow', 'Willowbrook: standing'), ('wd_willow_mid', 'Willowbrook: one ultimate and two skills in'), ('wd_willow_flat', 'Willowbrook: after eight ultimates')], 3, 'world_wreck')
for stem, label, out in (('wh_fight', 'Screenshot with the HUD: a pack at the Quarter rift', 'world_hud_fight'), ('wh_roam', 'Screenshot with the HUD: running into Willowbrook', 'world_hud_roam'), ('wh_shades', 'Heroes and their shades, in pairs', 'world_shades')):
    # a screenshot keeps its whole picture: the label goes on a strip under it, not over the HUD
    src = os.path.join(SHOTS, stem + '.jpg')
    if not os.path.exists(src):
        continue
    im = Image.open(src).convert('RGB').resize((1280, 720), Image.LANCZOS)
    W = Image.new('RGB', (1280, 760), (0, 0, 0)); W.paste(im, (0, 0))
    ImageDraw.Draw(W).text((10, 726), label, fill=(255, 224, 138), font=font(22))
    W.save(os.path.join(OUT, out + SUF + '.jpg'), quality=88); print(out + SUF + '.jpg', W.size)
