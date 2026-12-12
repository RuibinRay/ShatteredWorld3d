"""make_heroes.py: turn the 2D game's own hero and skill tables into the 3D game's heroes.json, estimating a 3D
"kind" for every skill from its description. Also writes docs/sw3d_skills.md, the table to check the estimates by eye.

    python bon3d/sw3d/tools/make_heroes.py

Input:  bon3d/sw3d/data/sw_data.json (dumped from the running 2D game: SW.data.heroes, abilities, combat, skillfx styles;
        see docs/sw3d.md for how to dump it again).
A skill's kind can be fixed by hand in OVERRIDE below; everything else is guessed from the words of its description.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
SW3D = os.path.dirname(HERE)
ROOT = os.path.dirname(os.path.dirname(SW3D))
d = json.load(open(os.path.join(SW3D, "data", "sw_data.json"), encoding="utf-8"))
H, A, C = d["heroes"], d["abilities"], d["combat"]
STYLE, BY_HERO = d["skillfx"]["STYLE"], d["skillfx"]["BY_HERO"]
CD, CD_FOR, TUNE = d["moves"]["CD"], d["moves"]["CD_FOR"], d.get("tune") or {}

SLOT = {"W + U": "wu", "U": "u", "S + U": "su", "I": "i", "S + I": "si", "W + O": "wo", "W + I (full energy)": "ult", "S + O": "mode", "O (awakening full)": "awaken"}
SLOT_CD = {"wu": 80, "u": CD["u"], "su": CD["su"], "i": CD["i"], "si": CD["si"], "wo": 360, "ult": 0, "mode": 0, "awaken": 0}
SLOT_DEFAULT = {"wu": "rise", "u": "shot", "su": "rush", "i": "strike", "si": "area", "wo": "field", "ult": "ult", "mode": "buff", "awaken": "buff"}
NUM = {"two": 2, "twice": 2, "double": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10, "twelve": 12, "hundred": 12, "thousand": 14}

# ordered: the first rule whose words appear decides the kind
RULES = [
    ("counter", r"\bbrace\b|counter|whatever strikes|parr(y|ies)|reflect|turn(s)? it back|sends? it back|next hit that|absorb"),
    ("blink", r"teleport|appear(s)? behind|reappear|vanish|step through|blink|swap places|trade places|through a door|door opens"),
    ("pull", r"\bpull|reel|\bdrag|yank|haul|draws? (them|it|everything|enemies)|suck|hook(s|ed)?\b|lasso|tether|magnet"),
    ("hold", r"cannot move|can't move|frozen|freez|\bpin(s|ned)?\b|\bbind|bound\b|\broot|holds? (them|everyone|it)|stops? time|time stops|slow(s|ed)? (them|enemies|everything)|asleep|paraly|web\b|cocoon|cage|trap(s|ped)?\b|seal(s|ed)?\b"),
    ("summon", r"crow|wol(f|ves)|hound|falcon|eagle|hawk|\bbee|hive|swarm|puppet|clone|copy of|copies|double\b|beast|bear\b|dragon|shark|serpent|snake|doll|\bbird|spirit|ghost|summon|call(s)? (a|an|the|his|her)|turret|drone|mech\b|kite"),
    ("strike", r"lightning strikes|strikes? the nearest|from the sky|from above|rain(s)? (down|of)|\bfalls?\b on|drops? (on|a|an|from)|meteor|comet|hammers?\b|bolt(s)? (hit|strike|fall)|crash(es)? down|descend|the sky"),
    ("pillar", r"pillar|column|spike|fang|geyser|erupt|out of the ground|from the ground|under (them|the enemy|the nearest)|spire|stalagm|wall of|raises? a wall|thorn|root(s)? burst|tomb|coffin"),
    ("rise", r"uppercut|rising (cut|kick|slash|strike|lightning)|carr(y|ies) .* into the air|into the air|launch|throws? (them|the enemy|enemies) up|knocks? .* up|skyward|upward"),
    ("beam", r"\bbeam|\bray\b|laser|lance of light|stream of|jet of|breath(es)? (fire|flame|frost|out)|cone of|flamethrower|spray"),
    ("rush", r"\bdash|\brush|charge(s)? (forward|in|through|ahead)|lunge|pass(es)? through|cut(s)? through|tackle|shoulder|\bleap|flying kick|dive|slam(s)? into|barrel|roll(s)? (forward|through)|spin(s|ning)? (forward|through)|step in|flurry|combo of|strikes? (three|four|five|six|seven|eight|nine|ten) times|\bstab|thrust|pounce|sprint"),
    ("wave", r"\bwave|crescent|shockwave|sweep(s)?\b|both sides|\bgust|slash(es)? (fly|travel|out)|arc of|along the ground|tidal|flood|rolling|ripple|\bcrack(s)? (the|along)|fissure|quake|tremor"),
    ("field", r"for \d+ ?s\b|for a (while|long|moment)|whirl(s)? around|around (him|her|them|you)\b|aura|\bzone|\bpool|cloud|\bmist|fog|plant(s)? a|totem|\bmine|linger|keeps? burning|again and again|orbit|circle(s)? (him|her|you)|storm of|ring of|dome|garden|field of|puddle|patch"),
    ("area", r"burst|explod|explosion|\bblast|nova|everything (near|close|around)|nearby|stomp|ground slam|slams? the ground|shatter|detonat|pulse|roar|shout|scream|clap"),
    ("shot", r"throw|fire(s)?\b|shoot|dart|bolt|shot|arrow|fireball|shuriken|card|hurl|toss|fling|launches? a|spit|kunai|knife|knives|needle|bullet|orb|ball of|disc|blade(s)? (fly|out)|feather|petal|shard"),
]
OVERRIDE = {                                   # read by hand where the words mislead
    "thunder_totem": "field", "ball_lightning": "field", "storm_pierce": "rush", "rising_storm": "rise", "breaker_rush": "rush", "spark_dart": "shot",
    "element_bolt": "shot", "element_step": "rush", "element_pillar": "strike", "five_seals": "pillar", "wheel_turns": "wave",
    "draw": "rush", "falling_leaf": "rise", "three_breaths": "wave", "after_the_bell": "rush", "petal_storm": "field",
    "crow_volley": "summon", "crows_due": "counter", "black_flame": "hold", "moon_gaze": "hold", "murder_of_crows": "summon",
}


KINDS_FILE = os.path.join(SW3D, "data", "kinds.json")          # every attack skill read and classified one by one (2026-12-04); wins over the word rules
READ = json.load(open(KINDS_FILE, encoding="utf-8")) if os.path.exists(KINDS_FILE) else {}
LOOKS_FILE = os.path.join(SW3D, "data", "looks.json")          # how each hero is built, each skill's shape and each ultimate's theme (2026-12-04, from the 2D source)
LOOKS = json.load(open(LOOKS_FILE, encoding="utf-8")) if os.path.exists(LOOKS_FILE) else {}
def _opt(name):
    p = os.path.join(SW3D, "data", name)
    return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
STYLE_IN, COLS = _opt("style.json"), _opt("skillcolors.json")       # weapons and melee styles from the roster art; per-skill colours
FACES = _opt("faces.json")                                         # round 9: face set and signature parts from the modelled kit


def kind_of(aid, slot, desc):
    if slot in ("ult", "mode", "awaken"):
        return SLOT_DEFAULT[slot], "slot"
    if aid in READ:
        return READ[aid]["kind"], "read"
    if aid in OVERRIDE:
        return OVERRIDE[aid], "by hand"
    t = desc.lower()
    for k, rx in RULES:
        m = re.search(rx, t)
        if m:
            return k, m.group(0).strip()
    return SLOT_DEFAULT[slot], "slot default"


def count_of(desc):
    t = desc.lower()
    for w, n in NUM.items():
        if re.search(r"\b" + w + r"\b", t):
            return n
    m = re.search(r"\b(\d+) (hits|times|shots|bolts|blades|cuts|crows|wolves)", t)
    return int(m.group(1)) if m else 1


def seconds_of(desc):
    m = re.search(r"for (\d+) ?s\b", desc.lower())
    return int(m.group(1)) if m else 0


def weapon_of(h):
    c, e = h["combo"], h.get("element", "").lower()
    for key, w in (("greatsword", "great"), ("spear", "spear"), ("longbow", "bow"), ("twin blades", "twin"), ("chain sickle", "sickle"), ("giant shuriken", "shuriken"), ("shield", "shield"),
                   ("fan", "fan"), ("blade", "blade"), ("quick-draw", "blade"), ("gunslinger", "gun"), ("bone", "club"), ("mech", "gauntlet"), ("sumo", "none"), ("cards", "none"), ("ink", "brush"),
                   ("ribbon", "ribbon"), ("kite", "none"), ("puppets", "none")):
        if key in e:
            return w
    return {"blade": "blade", "iai": "blade", "great": "great", "dagger": "twin", "claw": "claw", "heavy": "club", "maul": "hammer"}.get(c, "none")


heroes, rows, kinds = [], [], {}
for hid in d["heroOrder"]:
    h = H[hid]
    st = STYLE.get(BY_HERO.get(hid, ""), {"c": [h["colorHi"], "#ffffff", h["color"]]})
    combo = C.get(h["combo"]) or C["fist"]
    skills = {}
    ids = list(h["kit"]) + [a for a in A if False]
    for aid in h["kit"]:
        a = A.get(aid)
        if not a or a.get("input") not in SLOT:
            continue
        slot = SLOT[a["input"]]
        if slot in skills:
            continue
        kind, why = kind_of(aid, slot, a.get("desc", ""))
        s = {"id": aid, "name": a["name"], "cost": a.get("cost", 0), "dmg": a.get("dmg", 0), "desc": a.get("desc", ""), "kind": kind,
             "n": count_of(a.get("desc", "")), "secs": seconds_of(a.get("desc", "")), "cd": CD_FOR.get(aid, SLOT_CD[slot])}
        if aid in READ and slot not in ("ult", "mode", "awaken"):
            s["n"] = READ[aid].get("n", s["n"]); s["fx"] = READ[aid].get("fx", [])
            if READ[aid].get("where"):
                s["where"] = READ[aid]["where"]
        skills[slot] = s
        kinds[kind] = kinds.get(kind, 0) + 1
        rows.append((h["name"], a["input"].replace(" (full energy)", "").replace(" (awakening full)", ""), a["name"], kind, why, a.get("dmg", 0), a.get("cost", 0), a.get("desc", "").replace("|", "/")))
    lk = LOOKS.get(hid, {})
    for sl, sk in skills.items():                                      # the shape of each skill, read from the 2D game's own files
        e = lk.get("skills", {}).get(sk["id"])
        if e:
            sk["shape"] = e["shape"]; sk["scale"] = e.get("scale", 1)
    sty, sc = STYLE_IN.get(hid, {}), COLS.get(hid, {})                 # round 4: weapon, way of fighting, and skills with their own element's colours
    look = dict(lk.get("look") or {}); look.update(sty.get("look") or {})
    if sty.get("weaponColor"):
        look["weaponColor"] = sty["weaponColor"]
    if FACES.get(hid):
        look["face"] = FACES[hid]["face"]; look["sig"] = FACES[hid]["sig"]
    ult = dict(lk.get("ult") or {})
    for sl, sk in skills.items():
        e = (sc.get("skills") or {}).get(sk["id"])
        if e:
            sk["col"] = e["col"]
            if e.get("shape"):
                sk["shape"] = e["shape"]
    if sc.get("ult"):
        for k2 in ("theme", "shape"):
            if sc["ult"].get(k2):
                ult[k2] = sc["ult"][k2]
        if sc["ult"].get("col") and "ult" in skills:
            skills["ult"]["col"] = sc["ult"]["col"]
    extra = {k2: sty[k2] for k2 in ("offhand", "melee", "meleeShape", "stance", "finisher") if sty.get(k2)}
    if sc.get("aura"):
        extra["aura"] = sc["aura"]
    if sc.get("melee"):
        extra["meleeCol"] = sc["melee"].get("col")
        if sc["melee"].get("shape"):
            extra["meleeShape"] = sc["melee"]["shape"]
    heroes.append({
        **extra,
        "look": look or None, "ult": ult or None,
        "id": hid, "name": h["name"], "title": h.get("title", ""), "element": h.get("element", ""), "energy": h.get("energy", "Energy"),
        "color": h["color"], "colorHi": h["colorHi"], "style": BY_HERO.get(hid, ""), "fx": st["c"], "weapon": sty.get("weapon") or weapon_of(h), "tune": TUNE.get(hid, 1),
        "combo": [{k: a[k] for k in ("dur", "hitAt", "hitEnd", "box", "dmg", "kx", "ky", "stun", "heavy", "down") if k in a} for a in combo],
        "skills": skills,
    })
base = {k: {kk: C[k][kk] for kk in ("dur", "hitAt", "hitEnd", "box", "dmg", "kx", "ky", "stun") if kk in C[k]} for k in ("launcher", "sweep") if isinstance(C.get(k), dict)}
air = C.get("air")
out = {"heroes": heroes, "launcher": base.get("launcher"), "sweep": base.get("sweep"), "air": air if isinstance(air, (list, dict)) else None, "styles": {k: v["c"] for k, v in STYLE.items()}}
json.dump(out, open(os.path.join(SW3D, "heroes.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

KIND_3D = {
    "shot": "Projectile(s) in the hero's element flying at the locked target (count from the text; a fan when more than one)",
    "rush": "The hero dashes through the target with a trail and hits on the way",
    "rise": "An uppercut that lifts hero and target into the air for an air combo",
    "strike": "Hits called down from the sky onto the target, with a ground ring as warning",
    "pillar": "Columns or fangs bursting from the ground in a row toward the target",
    "wave": "A wide crescent or ground wave travelling out from the hero",
    "beam": "A held beam from the hero's hand to the target",
    "area": "A burst around the hero that throws everything near away",
    "field": "A zone that stays and keeps hitting (around the hero, or planted)",
    "summon": "Helpers in the hero's element that home in on the target one after another",
    "hold": "The target is held in place (cannot move) and takes damage over time",
    "pull": "The target is dragged to the hero, then struck",
    "counter": "The hero braces; if hit in the window, appears behind the attacker and strikes",
    "blink": "The hero vanishes and reappears behind the target with a strike",
    "buff": "A timed power-up on the hero (aura, more damage or speed)",
    "ult": "The ultimate: close-up, the world dims, a long barrage in the hero's element worth 47% of the target's health",
}
with open(os.path.join(ROOT, "docs", "sw3d_skills.md"), "w", encoding="utf-8") as f:
    f.write("# Shattered Worlds 3D: every skill and its estimated 3D form\n\n")
    f.write("Made by `bon3d/sw3d/tools/make_heroes.py` from the 2D game's own tables. `kind` is an estimate from the words of the\n")
    f.write("description (the `why` column shows the words that decided it). Fix a wrong one in `OVERRIDE` in that script and run it again.\n\n")
    f.write("## The 3D kinds\n\n| Kind | Skills | What it is in 3D |\n|---|---|---|\n")
    for k, n in sorted(kinds.items(), key=lambda x: -x[1]):
        f.write(f"| {k} | {n} | {KIND_3D[k]} |\n")
    f.write("\n## Every hero\n\n| Hero | Key (2D) | Skill | Kind | Why | Dmg | Cost | 2D description |\n|---|---|---|---|---|---|---|---|\n")
    for r in rows:
        f.write("| " + " | ".join(str(x) for x in r) + " |\n")
print(len(heroes), "heroes;", len(rows), "skills;", kinds)
print("slot default:", sum(1 for r in rows if r[4] == "slot default"))
for r in rows:
    if r[4] == "slot default":
        print("  ", r[0], r[1], r[2], "->", r[3], "|", r[7][:110])
