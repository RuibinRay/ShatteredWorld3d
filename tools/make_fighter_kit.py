"""make_fighter_kit.py: the modelled, rigged anime fighter kit for Shattered Worlds 3D, built in Blender from this one script.

    blender -b --factory-startup --python-exit-code 1 -P bon3d/sw3d/tools/make_fighter_kit.py -- [options]
    blender -b --factory-startup --python-exit-code 1 -P bon3d/sw3d/tools/make_fighter_kit.py -- --verify

Writes bon3d/sw3d/assets/fighter_kit.glb and review sheets in bon3d/sw3d/shots/kit/. Contract and notes: docs/sw3d_kit.md.
Options: --sheets abcdefgh (which review sheets: a body, b hair and headgear, c outfits, d poses, e extras, f mixes,
g face sets, h signature parts; "none" for no pictures), --no-export, --only out_coat,ex_ (build the base and only these parts, for a quick look),
--keep-going (carry on when a part fails to build), --sheets z --zoom "parts;view;x,y,z;span;A|..." (close looks).
--verify reads the written GLB back in and prints what it holds.

Space: metres, Z up, the figure faces -Y, its left side is +X, feet on Z = 0, 1.75 m to the top of the skull.
One armature `rig`; every bone points straight up with roll 0 and is 0.1 m long, so each joint rests unrotated in the GLB.
Every mesh is `<part>__<slot>` with one material named after the slot. Weights are worked out from where a point is
(weights()), never from automatic weights. Clothes that lie on the body are copies of the body's own faces pushed out
along the normals and they carry the same weights as the skin under them, so the skin cannot poke through in a pose.
"""
import bpy, bmesh, math, sys, os, json, struct, random
import numpy as np
from math import sin, cos, radians, hypot, sqrt, pi
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
HERE = os.path.dirname(os.path.abspath(__file__))
SW3D = os.path.dirname(HERE)
OUT_GLB = os.path.join(SW3D, "assets", "fighter_kit.glb")
SHOTS = os.path.join(SW3D, "shots", "kit")
os.makedirs(SHOTS, exist_ok=True)


def argval(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV and ARGV.index(name) + 1 < len(ARGV) else default


SHEETS = argval("--sheets", "abcdefgh")
SLOT_COL = {"skin": "#e0b088", "hair": "#2a2030", "cloth": "#3a5a9a", "trim": "#e8d8a0", "dark": "#2c2e3c", "metal": "#aeb6c4", "eye": "#17141c", "white": "#ffffff",
            "iris": "#3f78c8", "mouth": "#7a2232"}

# ------------------------------------------------------------------------------------------------------------ small maths


def sst(a, b, x):
    if a == b:
        return 1.0 if x >= b else 0.0
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def spow(v, e):
    return math.copysign(abs(v) ** e, v)


def sind(a):
    return sin(radians(a))


def cosd(a):
    return cos(radians(a))


def catmull(pts, n):
    """n + 1 points along a Catmull-Rom curve through pts."""
    pts = [Vector(p) for p in pts]
    m = len(pts) - 1
    out = []
    for k in range(n + 1):
        u = k / n * m
        i = min(int(u), m - 1)
        t = u - i
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, m)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    return out


# ------------------------------------------------------------------------------------------------------------ the skeleton

BONES = [("pelvis", (0, 0, 0.92), None), ("spine", (0, 0, 1.02), "pelvis"), ("chest", (0, 0, 1.20), "spine"), ("neck", (0, 0, 1.45), "chest"), ("head", (0, 0, 1.52), "neck")]
for _s, _g in (("l", 1), ("r", -1)):
    BONES += [("upperarm_" + _s, (_g * 0.19, 0, 1.42), "chest"), ("forearm_" + _s, (_g * 0.203, 0, 1.14), "upperarm_" + _s), ("hand_" + _s, (_g * 0.215, 0, 0.88), "forearm_" + _s),
              ("thigh_" + _s, (_g * 0.095, 0, 0.90), "pelvis"), ("shin_" + _s, (_g * 0.095, 0, 0.50), "thigh_" + _s), ("foot_" + _s, (_g * 0.095, 0, 0.09), "shin_" + _s)]
BONE_NAMES = [b[0] for b in BONES]


def arm_x(z):
    """x of the arm's centre line: the arm hangs 2.6 degrees out from straight down so the hand clears the hip."""
    return 0.19 + max(0.0, 1.42 - z) * (0.025 / 0.54)


def make_rig():
    rig = bpy.data.objects.new("rig", bpy.data.armatures.new("rig"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, at, parent in BONES:
        b = rig.data.edit_bones.new(name)
        b.head, b.tail, b.roll = at, (at[0], at[1], at[2] + 0.1), 0.0
        b.use_connect = False
        if parent:
            b.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


# ------------------------------------------------------------------------------------------------------------ weights by position

ARMPIT = 1.335
XG_Z = [0.60, 0.86, 0.93, 1.00, 1.07, 1.14, 1.22, 1.29, 1.345]
XG_X = [0.185, 0.182, 0.172, 0.158, 0.142, 0.1445, 0.1457, 0.1455, 0.148]


def arm_factor(ax, z):
    """0 on the torso, 1 on the arm. Below the armpit the two are apart and the change is sharp; over the shoulder it is a
    4 cm blend across a line from the armpit to the base of the neck."""
    if z < ARMPIT:
        s = ax - float(np.interp(z, XG_Z, XG_X))
        b = 0.004 + 0.036 * sst(ARMPIT - 0.10, ARMPIT, z)
    else:
        dx, dz = 0.128 - 0.148, 1.475 - ARMPIT
        s = ((ax - 0.148) * dz - (z - ARMPIT) * dx) / hypot(dx, dz)
        b = 0.045
    return sst(-b, b, s) * (1 - sst(1.50, 1.56, z))


_WCACHE = {}


def weights(p, mode="body", xs=None):
    """Joint weights for a point of the rest pose. mode: body (everything), torso (no arms), skirt (no arms, legs share
    the cloth between them, no feet), drape (torso by height only), cloak (drape, with the arms lifting the sides).
    xs: the x that decides left leg or right, when p is the nearest point of the body and not the cloth's own."""
    key = (mode, round(p[0], 4), round(p[1], 4), round(p[2], 4), xs)
    if key in _WCACHE:
        return _WCACHE[key]
    x, y, z = p
    ax = abs(x)
    out = {}
    wa = 0.0
    if mode == "body":
        wa = arm_factor(ax, z)
    elif mode == "cloak":
        wa = 0.65 * sst(0.06, 0.26, ax) * sst(0.90, 1.32, z)
    if wa > 0:
        s = "l" if x > 0 else "r"
        if mode == "cloak":
            out["upperarm_" + s] = wa
        else:
            e1, e2 = sst(1.09, 1.19, z), sst(0.845, 0.915, z)
            out["upperarm_" + s] = wa * e1
            out["forearm_" + s] = wa * (1 - e1) * e2
            out["hand_" + s] = wa * (1 - e1) * (1 - e2)
    rest = 1 - wa
    if rest > 0:
        wl = 0.0
        if mode in ("body", "torso", "skirt"):
            band = 0.03 if mode == "skirt" else 0.012
            sl = sst(-band, band, x if xs is None else xs)
            k = lerp(0.6, 0.3, sst(-0.03, 0.05, y))
            wl = sst(-0.045, 0.045, (0.845 + k * ax - z) / sqrt(1 + k * k))
        if wl > 0:
            k1 = sst(0.45, 0.55, z)
            ft = 0.0 if mode == "skirt" else sst(-0.03, 0.03, (0.09 - z) + max(0.0, -y - 0.05))
            for s, sh in (("l", sl), ("r", 1 - sl)):
                if sh > 0:
                    out["thigh_" + s] = rest * wl * sh * k1
                    out["shin_" + s] = rest * wl * sh * (1 - k1) * (1 - ft)
                    out["foot_" + s] = rest * wl * sh * (1 - k1) * ft
        rt = rest * (1 - wl)
        if rt > 0:
            t1, t2 = (sst(0.82, 1.14, z), sst(1.06, 1.40, z)) if mode in ("drape", "cloak") else (sst(0.96, 1.08, z), sst(1.13, 1.27, z))
            t3 = sst(1.42, 1.49, z) * (1 - sst(0.06, 0.11, hypot(x, y - 0.01)))
            t4 = sst(1.485, 1.555, z)
            out["pelvis"] = rt * (1 - t1)
            out["spine"] = rt * t1 * (1 - t2)
            out["chest"] = rt * t1 * t2 * (1 - t3)
            out["neck"] = rt * t1 * t2 * t3 * (1 - t4)
            out["head"] = rt * t1 * t2 * t3 * t4
    out = {k: v for k, v in out.items() if v > 0.004}
    if len(out) > 4:
        out = dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])
    tot = sum(out.values())
    out = {k: v / tot for k, v in out.items()}
    _WCACHE[key] = out
    return out


HEAD_W = {"head": 1.0}

# ------------------------------------------------------------------------------------------------------------ mesh builder


class MB:
    """Points and faces being put together. Each point carries how it is weighted: a dict of joints, or (mode, position)
    to be worked out by weights() from that position."""

    def __init__(self, mode="body", fixed=None):
        self.v, self.f, self.w = [], [], []
        self.mode, self.fixed = mode, fixed
        self.drop = set()        # points on rows that are taken out again to save triangles

    def add(self, p, w=None):
        p = Vector(p)
        self.v.append(p)
        self.w.append(w if w is not None else (self.fixed if self.fixed else (self.mode, tuple(p))))
        return len(self.v) - 1

    def ring(self, pts, w=None):
        return [self.add(p, w) for p in pts]

    def bridge(self, a, b, closed=True):
        n = len(a)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            self.f.append((a[i], a[j], b[j], b[i]))

    def fan(self, loop, c):
        n = len(loop)
        for i in range(n):
            self.f.append((loop[i], loop[(i + 1) % n], c))

    def extend(self, o):
        k = len(self.v)
        self.drop |= {i + k for i in o.drop}
        self.v += o.v
        self.w += o.w
        self.f += [tuple(i + k for i in f) for f in o.f]
        return self

    def tris(self):
        return sum(len(f) - 2 for f in self.f)

    def normals(self):
        V = np.array([tuple(p) for p in self.v], dtype=float)
        N = np.zeros_like(V)
        for f in self.f:
            p = V[list(f)]
            n = np.zeros(3)
            for i in range(len(f)):
                a, b = p[i], p[(i + 1) % len(f)]
                n += np.cross(a, b)
            for i in f:
                N[i] += n
        L = np.linalg.norm(N, axis=1)
        L[L < 1e-12] = 1
        return N / L[:, None]

    def flip(self):
        self.f = [tuple(reversed(f)) for f in self.f]

    def orient_closed(self):
        vol = 0.0
        for f in self.f:
            for i in range(1, len(f) - 1):
                vol += self.v[f[0]].dot(self.v[f[i]].cross(self.v[f[i + 1]]))
        if vol < 0:
            self.flip()
        return self

    def orient_open(self, ref=None):
        """Faces turned to look away from ref (a point, or by default the body's upright axis at the face's height)."""
        tot = 0.0
        for f in self.f:
            c = sum((self.v[i] for i in f), Vector()) / len(f)
            n = Vector()
            for i in range(len(f)):
                n += self.v[f[i]].cross(self.v[f[(i + 1) % len(f)]])
            r = Vector(ref) if ref is not None else Vector((0, 0.005, c.z))
            tot += n.dot(c - r)
        if tot < 0:
            self.flip()
        return self

    def solidify(self, t):
        """Give an open sheet a thickness t inwards (against its normals), closed round its edges."""
        N = self.normals()
        n0 = len(self.v)
        for i in range(n0):
            self.v.append(self.v[i] - Vector(N[i]) * t)
            self.w.append(self.w[i])
        edges = {}
        for f in self.f:
            for i in range(len(f)):
                a, b = f[i], f[(i + 1) % len(f)]
                edges[(a, b)] = edges.get((a, b), 0) + 1
        inner = [tuple(i + n0 for i in reversed(f)) for f in self.f]
        rim = [(b, a, a + n0, b + n0) for (a, b) in edges if (b, a) not in edges]
        self.f += inner + rim
        return self

    def compact(self):
        used = sorted({i for f in self.f for i in f})
        if len(used) == len(self.v):
            return self
        m = {o: k for k, o in enumerate(used)}
        self.drop = {m[i] for i in self.drop if i in m}
        self.v = [self.v[i] for i in used]
        self.w = [self.w[i] for i in used]
        self.f = [tuple(m[i] for i in f) for f in self.f]
        return self

    def moved(self, M):
        self.v = [M @ p for p in self.v]
        self.w = [w if isinstance(w, dict) else (w[0], tuple(p)) for w, p in zip(self.w, self.v)]
        if M.to_3x3().determinant() < 0:
            self.flip()
        return self


def grid(fn, nu, nv, closed_u=False, mode="body", fixed=None, inside=None):
    """A sheet of nu x nv faces through fn(u, v), u and v from 0 to 1. Faces whose corners are all inside(u, v) are left out."""
    mb = MB(mode, fixed)
    cu = nu if closed_u else nu + 1
    idx = [[mb.add(fn(i / nu, j / nv)) for i in range(cu)] for j in range(nv + 1)]
    ins = [[bool(inside and inside(i / nu, j / nv)) for i in range(cu)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            k = (i + 1) % cu
            if ins[j][i] and ins[j][k] and ins[j + 1][i] and ins[j + 1][k]:
                continue
            mb.f.append((idx[j][i], idx[j][k], idx[j + 1][k], idx[j + 1][i]))
    return mb.compact()


def tube(rings, mode="body", fixed=None, closed=True, cap0=None, cap1=None):
    """A loft through rings of points. cap0 / cap1: a point to close that end with a fan."""
    mb = MB(mode, fixed)
    idx = [mb.ring(r) for r in rings]
    for a, b in zip(idx, idx[1:]):
        mb.bridge(a, b, closed)
    if cap0 is not None:
        mb.fan(list(reversed(idx[0])), mb.add(cap0))
    if cap1 is not None:
        mb.fan(idx[-1], mb.add(cap1))
    return mb


def lathe(profile, n=16, centre=(0, 0), sx=1.0, sy=1.0, mode="body", fixed=None):
    """Turn a closed (r, z) outline round the upright axis through centre. Points with r = 0 become poles."""
    mb = MB(mode, fixed)
    rows = []
    for r, z in profile:
        if r <= 1e-6:
            rows.append(mb.add((centre[0], centre[1], z)))
        else:
            rows.append(mb.ring([(centre[0] + r * sx * sin(2 * pi * k / n), centre[1] - r * sy * cos(2 * pi * k / n), z) for k in range(n)]))
    m = len(rows)
    for i in range(m):
        a, b = rows[i], rows[(i + 1) % m]
        if isinstance(a, int) and isinstance(b, int):
            continue
        if isinstance(a, int):
            mb.fan(b, a)
            mb.f[-n:] = [tuple(reversed(f)) for f in mb.f[-n:]]
        elif isinstance(b, int):
            mb.fan(a, b)
        else:
            mb.bridge(a, b)
    return mb.orient_closed()


def superellipsoid(c, radii, e1=1.0, e2=1.0, nu=12, nv=7, mode="body", fixed=None, M=None):
    """A rounded shape: e = 1 is an ellipsoid, small e a box with soft corners. M turns it about its own centre."""
    mb = MB(mode, fixed)
    rows = []
    for j in range(nv + 1):
        v = -pi / 2 + pi * j / nv
        if j in (0, nv):
            rows.append(mb.add((0, 0, radii[2] * spow(sin(v), e1))))
        else:
            rows.append(mb.ring([(radii[0] * spow(cos(v), e1) * spow(cos(2 * pi * k / nu), e2), radii[1] * spow(cos(v), e1) * spow(sin(2 * pi * k / nu), e2), radii[2] * spow(sin(v), e1)) for k in range(nu)]))
    for a, b in zip(rows, rows[1:]):
        if isinstance(a, int):
            mb.fan(list(reversed(b)), a)
        elif isinstance(b, int):
            mb.fan(a, b)
        else:
            mb.bridge(a, b)
    T = Matrix.Translation(Vector(c)) @ (M.to_4x4() if M is not None else Matrix.Identity(4))
    mb.v = [T @ p for p in mb.v]
    mb.w = [(mb.fixed if mb.fixed else (mb.mode, tuple(p))) for p in mb.v]
    return mb.orient_closed()


def lock_prof(s):
    w = (0.35 + 0.65 * sst(0.0, 0.3, s)) * max(0.0, 1 - s ** 2.2) ** 0.75
    return w, max(w, 0.0) ** 0.8


def lock(path, w, t, sides=6, nhint=None, prof=lock_prof, flat=0.5, fixed=HEAD_W, mode="body"):
    """A chunky tapered lock along path: a lens-shaped section w wide and t thick (half sizes) that closes to a point."""
    mb = MB(mode, fixed)
    path = [Vector(p) for p in path]
    n = len(path)
    rings, prev = [], None
    for i, p in enumerate(path[:-1]):
        T = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        N = Vector(nhint) if nhint is not None else p - Vector((0, 0.005, min(p.z, 1.64)))
        N = N - T * N.dot(T)
        if N.length < 1e-3:
            N = prev if prev is not None else Vector((0, -1, 0))
        N.normalize()
        prev = N
        B = T.cross(N)
        wf, tf = prof(i / (n - 1))
        ring = []
        for k in range(sides):
            a = 2 * pi * k / sides
            ring.append(p + B * (w * wf * cos(a)) + N * (t * tf * sin(a) * (1.0 if sin(a) >= 0 else flat)))
        rings.append(mb.ring(ring))
    for a, b in zip(rings, rings[1:]):
        mb.bridge(a, b)
    mb.fan(rings[-1], mb.add(path[-1]))
    mb.fan(list(reversed(rings[0])), mb.add(path[0] - (path[1] - path[0]) * 0.3))
    return mb.orient_closed()


def ribbon(path, normals, w, t, sink=0.004, mode="body", fixed=None, taper=None):
    """A flat band along path, lying on a surface whose normals are given: w half wide, t proud of the surface."""
    mb = MB(mode, fixed)
    path = [Vector(p) for p in path]
    n = len(path)
    rings = []
    for i, p in enumerate(path):
        T = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        N = Vector(normals[i]) if not isinstance(normals, Vector) else normals
        N = (N - T * N.dot(T)).normalized()
        B = T.cross(N)
        ww = w * (taper(i / (n - 1)) if taper else 1.0)
        rings.append(mb.ring([p - B * ww - N * sink, p - B * ww * 0.8 + N * t, p + B * ww * 0.8 + N * t, p + B * ww - N * sink]))
    for a, b in zip(rings, rings[1:]):
        mb.bridge(a, b)
    mb.fan(rings[-1], mb.add(path[-1]))
    mb.fan(list(reversed(rings[0])), mb.add(path[0]))
    return mb.orient_closed()


# ------------------------------------------------------------------------------------------------------------ subdivision


def subdivide(V, F, T, levels=1):
    """Catmull-Clark once. Face tags ride through as material indices."""
    me = bpy.data.meshes.new("cage")
    me.from_pydata([tuple(p) for p in V], [], F)
    for i in range(8):
        me.materials.append(bpy.data.materials.new("tag%d" % i))
    for p, t in zip(me.polygons, T):
        p.material_index = t
    me.update()
    ob = bpy.data.objects.new("cage", me)
    bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new("s", "SUBSURF")
    m.levels = m.render_levels = levels
    m.use_limit_surface = False
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bm = bmesh.new()
    bm.from_mesh(me2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    bm.verts.ensure_lookup_table()
    Vo = [v.co.copy() for v in bm.verts]
    No = [v.normal.copy() for v in bm.verts]
    Fo = [tuple(v.index for v in f.verts) for f in bm.faces]
    To = [f.material_index for f in bm.faces]
    bm.free()
    bpy.data.objects.remove(ob, do_unlink=True)
    for mat in list(bpy.data.materials):
        if mat.name.startswith("tag"):
            bpy.data.materials.remove(mat)
    return Vo, No, Fo, To


# ------------------------------------------------------------------------------------------------------------ the body

TORSO, DELT, ARM, HAND, LEG, FOOT, NECK = range(7)
ARC = [18, 54, 90, 126, 162]
NA = [0, 22, 45, 60, 75, 90, 105, 120, 135, 158, 180]
CH = [0, 33, 63, 90, 117, 147, 180]
LA = [-45, 0, 45, 90, 135, 180, 225, 270]
AA = [-40, 12, 51, 90, 129, 168, 220, 270]
C8, C12 = 1 / cos(pi / 8), 1 / cos(pi / 12)


def build_body():
    V, F, T = [], [], []

    def add(p):
        V.append(Vector(p))
        return len(V) - 1

    def ring(pts):
        return [add(p) for p in pts]

    def bridge(a, b, tag, skip=()):
        n = len(a)
        for i in range(n):
            if i in skip:
                continue
            j = (i + 1) % n
            F.append((a[i], a[j], b[j], b[i]))
            T.append(tag(i) if callable(tag) else tag)

    def fan(loop, c, tag):
        for i in range(len(loop)):
            F.append((loop[i], loop[(i + 1) % len(loop)], c))
            T.append(tag)

    def mirror_half(half):
        return half + [(-x, y, z) for (x, y, z) in half[-2:0:-1]]

    def sh_ring(z, yf, yb, xi, xj, yjf, yjb, cx, rx, ry, zarc=0.0):
        half = [(0, yf, z), (xi, yf * 0.97, z), (xj, yjf, z)]
        half += [(cx + rx * sind(a), -ry * cosd(a), z + zarc * sind(a)) for a in ARC]
        half += [(xj, yjb, z), (xi, yb, z), (0, yb * 0.96, z)]
        return ring(mirror_half(half))

    def neck_ring(z, r, yc):
        return ring(mirror_half([(r * sind(a), yc - r * cosd(a), z) for a in NA]))

    # neck and shoulders: one ring of 20 from the top of the neck down to the armpits
    n0 = neck_ring(1.575, 0.042, 0.006)
    fan(n0, add((0, 0.006, 1.585)), NECK)
    n1 = neck_ring(1.530, 0.043, 0.008)
    r5 = neck_ring(1.486, 0.049, 0.010)
    r4 = sh_ring(1.460, -0.056, 0.072, 0.050, 0.094, -0.045, 0.055, 0.113, 0.030, 0.031, -0.005)
    r3 = sh_ring(1.436, -0.080, 0.088, 0.068, 0.130, -0.062, 0.066, 0.172, 0.045, 0.045, -0.016)
    r2 = sh_ring(1.392, -0.100, 0.092, 0.072, 0.143, -0.074, 0.068, 0.191, 0.050, 0.052, -0.006)
    r1 = sh_ring(1.345, -0.105, 0.090, 0.072, 0.148, -0.062, 0.058, 0.196, 0.048, 0.050)
    bridge(n0, n1, NECK)
    bridge(n1, r5, NECK)
    bridge(r5, r4, TORSO)
    delt = lambda i: DELT if (2 <= i <= 7 or 12 <= i <= 17) else TORSO
    bridge(r4, r3, delt)
    bridge(r3, r2, delt)
    bridge(r2, r1, delt)
    bl, br = add((0.150, 0.0, 1.318)), add((-0.150, 0.0, 1.318))

    # the arms: loops of 8 from the armpit ring down to the finger tips
    for sg, loop in ((1, [r1[2], r1[3], r1[4], r1[5], r1[6], r1[7], r1[8], bl]), (-1, [r1[18], r1[17], r1[16], r1[15], r1[14], r1[13], r1[12], br])):
        rows = [(1.290, 0.045, 0.047, 0.000, 0.0), (1.210, 0.040, 0.043, 0.002, 0.2), (1.180, 0.037, 0.040, 0.002, 0.4), (1.140, 0.036, 0.038, 0.002, 0.6), (1.100, 0.038, 0.040, 0.000, 0.8),
                (1.030, 0.037, 0.039, -0.002, 1.0), (0.950, 0.030, 0.034, -0.002, 1.0), (0.900, 0.0245, 0.031, -0.002, 1.0)]
        prev = loop
        for z, rx, ry, yc, tw in rows:
            ang = [lerp(a, b, tw) for a, b in zip(AA, LA)]
            cur = ring([(sg * (arm_x(z) + rx * C8 * sind(a)), yc - ry * C8 * cosd(a), z) for a in ang])
            bridge(prev, cur, ARM)
            prev = cur
        hand = [(0.865, 0.019, 0.040, -0.003, 0.0), (0.825, 0.0185, 0.046, -0.005, 0.0), (0.780, 0.0165, 0.045, -0.007, -0.002), (0.735, 0.014, 0.041, -0.009, -0.005), (0.705, 0.011, 0.033, -0.010, -0.009)]
        hr = []
        for z, rx, ry, yc, xs in hand:
            cur = ring([(sg * (arm_x(z) + xs + rx * 1.05 * spow(sind(a), 2 / 2.6)), yc - ry * 1.04 * spow(cosd(a), 2 / 2.6), z) for a in LA])
            hr.append(cur)
        bridge(prev, hr[0], HAND)
        bridge(hr[0], hr[1], HAND, skip=(0, 1))
        for a, b in zip(hr[1:], hr[2:]):
            bridge(a, b, HAND)
        fan(hr[-1], add((sg * (arm_x(0.69) - 0.011), -0.010, 0.690)), HAND)
        # the thumb grows out of the front edge of the palm
        hole = [hr[0][0], hr[0][1], hr[0][2], hr[1][2], hr[1][1], hr[1][0]]
        c0 = sum((V[i] for i in hole), Vector()) / 6
        d1, d2, d3 = Vector((-sg * 0.004, -0.018, -0.008)), Vector((-sg * 0.008, -0.036, -0.036)), Vector((-sg * 0.008, -0.042, -0.052))
        t1 = ring([c0 + (V[i] - c0) * 0.74 + d1 for i in hole])
        t2 = ring([c0 + (V[i] - c0) * 0.52 + d2 for i in hole])
        bridge(hole, t1, HAND)
        bridge(t1, t2, HAND)
        fan(t2, add(c0 + d3), HAND)

    # chest, waist and hips: loops of 12
    def ch_ring(z, W, yf, yb, n):
        yc, D = (yf + yb) / 2, (yb - yf) / 2
        return [(W * C12 * spow(sind(a), 2 / n), yc - D * spow(cosd(a), 2 / n), z) for a in CH]

    prev = [r1[0], r1[1], r1[2], bl, r1[8], r1[9], r1[10], r1[11], r1[12], br, r1[18], r1[19]]
    for z, W, yf, yb, n in [(1.290, 0.139, -0.109, 0.088, 2.5), (1.220, 0.131, -0.099, 0.080, 2.5), (1.140, 0.121, -0.086, 0.071, 2.4), (1.070, 0.116, -0.080, 0.068, 2.3), (1.010, 0.127, -0.083, 0.080, 2.3),
                            (0.950, 0.146, -0.088, 0.098, 2.4), (0.900, 0.155, -0.090, 0.106, 2.5), (0.866, 0.156, -0.084, 0.101, 2.5)]:
        half = ch_ring(z, W, yf, yb, n)
        cur = ring(half + [(-x, y, zz) for (x, y, zz) in half[-2:0:-1]])
        bridge(prev, cur, TORSO)
        prev = cur
    crotch = add((0, 0.004, 0.842))

    # the legs: loops of 8 from the hips to the soles
    for sg, loop in ((1, [prev[0], prev[1], prev[2], prev[3], prev[4], prev[5], prev[6], crotch]), (-1, [prev[0], prev[11], prev[10], prev[9], prev[8], prev[7], prev[6], crotch])):
        cur0 = loop
        for z, cx, rx, ry, yc in [(0.790, 0.088, 0.070, 0.082, 0.004), (0.680, 0.091, 0.064, 0.073, 0.004), (0.560, 0.094, 0.052, 0.057, 0.002), (0.500, 0.095, 0.048, 0.052, 0.000), (0.440, 0.095, 0.046, 0.051, 0.004),
                                  (0.350, 0.095, 0.048, 0.056, 0.010), (0.220, 0.095, 0.039, 0.044, 0.008), (0.130, 0.095, 0.033, 0.038, 0.004)]:
            cur = ring([(sg * (cx + rx * C8 * sind(a)), yc - ry * C8 * cosd(a), z) for a in LA])
            bridge(cur0, cur, LEG)
            cur0 = cur
        for z, cx, rx, ry, yc in [(0.085, 0.095, 0.040, 0.080, -0.028), (0.045, 0.097, 0.047, 0.122, -0.055), (0.014, 0.097, 0.049, 0.127, -0.056), (0.000, 0.097, 0.046, 0.121, -0.056)]:
            cur = ring([(sg * (cx + rx * 1.05 * spow(sind(a), 2 / 2.7)), yc - ry * 1.03 * spow(cosd(a), 2 / 2.7), z) for a in LA])
            bridge(cur0, cur, FOOT)
            cur0 = cur
        fan(cur0, add((sg * 0.097, -0.056, 0.0)), FOOT)

    Vo, No, Fo, To = subdivide(V, F, T)
    z0 = min(p.z for p in Vo)
    Vo = [Vector((p.x, p.y, p.z - z0)) for p in Vo]
    return Vo, No, Fo, To


# ------------------------------------------------------------------------------------------------------------ the head


def build_head():
    V, F, T = [], [], []
    n = 16

    def hring(z, W, yf, yb, e, tp):
        yc, D = (yf + yb) / 2, (yb - yf) / 2
        out = []
        for k in range(n):
            a = 2 * pi * k / n
            s, c = sin(a), cos(a)
            x = W * 1.02 * spow(s, 2 / e) * (1 - tp * max(0.0, c) ** 1.5)
            out.append(Vector((x, yc - D * spow(c, 2 / e), z)))
        return out

    rows = [(1.500, 0.016, -0.076, -0.040, 2.0, 0.0), (1.514, 0.037, -0.086, 0.005, 2.0, 0.45), (1.532, 0.056, -0.093, 0.045, 2.1, 0.40), (1.555, 0.071, -0.097, 0.072, 2.2, 0.26), (1.578, 0.081, -0.100, 0.090, 2.3, 0.13),
            (1.605, 0.086, -0.100, 0.102, 2.3, 0.05), (1.635, 0.089, -0.101, 0.108, 2.3, 0.0), (1.665, 0.089, -0.099, 0.109, 2.2, 0.0), (1.695, 0.083, -0.092, 0.103, 2.1, 0.0), (1.722, 0.069, -0.074, 0.089, 2.0, 0.0),
            (1.743, 0.045, -0.046, 0.062, 2.0, 0.0)]
    idx = []
    for r in rows:
        pts = hring(*r)
        if abs(r[0] - 1.578) < 1e-6:
            pts[0].y -= 0.011      # the nose
            pts[0].z -= 0.004
        idx.append([len(V) + i for i in range(n)])
        V += pts
    for a, b in zip(idx, idx[1:]):
        for i in range(n):
            j = (i + 1) % n
            F.append((a[i], a[j], b[j], b[i]))
            T.append(0)
    V.append(Vector((0, -0.060, 1.494)))
    V.append(Vector((0, 0.008, 1.754)))
    for i in range(n):
        j = (i + 1) % n
        F.append((idx[0][j], idx[0][i], len(V) - 2))
        F.append((idx[-1][i], idx[-1][j], len(V) - 1))
        T += [0, 0]
    Vo, No, Fo, To = subdivide(V, F, T)
    top = max(p.z for p in Vo)
    Vo = [Vector((p.x, p.y, p.z + (1.75 - top))) for p in Vo]
    return Vo, No, Fo


def bvh_of(V, F):
    return BVHTree.FromPolygons([tuple(p) for p in V], [tuple(f) for f in F])


# ------------------------------------------------------------------------------------------------------------ scene state

RIG = None
MATS = {}
PARTS = {}        # name -> object
BODY = HEADS = None
BV = BN = BF = BT = BC = None      # the body: points, normals, faces, tags, face centres
BVH_BODY = BVH_TORSO = BVH_HEAD = None
SUP_T = SUP_A = None
HC = Vector((0, 0.005, 1.64))
Y0 = 0.005


class Src:
    """A finished surface that shells are lifted from: the body, or the head."""

    def __init__(self, V, N, F, fixed=None):
        self.V, self.N, self.F, self.fixed = V, N, F, fixed
        self.C = [sum((V[i] for i in f), Vector()) / len(f) for f in F]
        self.adj = {}
        for f in F:
            for k in range(len(f)):
                a, b = f[k], f[(k + 1) % len(f)]
                self.adj.setdefault(a, set()).add(b)
                self.adj.setdefault(b, set()).add(a)


def mat(slot):
    if slot not in MATS:
        m = bpy.data.materials.new(slot)
        m.use_nodes = True
        h = SLOT_COL[slot].lstrip("#")
        rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
        b = m.node_tree.nodes.get("Principled BSDF")
        b.inputs["Base Color"].default_value = (*lin, 1)
        b.inputs["Roughness"].default_value = 0.8
        b.inputs["Metallic"].default_value = 0.6 if slot == "metal" else 0.0
        m.diffuse_color = (*lin, 1)
        MATS[slot] = m
    return MATS[slot]


def make_obj(name, mb):
    mb.compact()
    slot = name.split("__")[1]
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(p) for p in mb.v], [], mb.f)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat(slot))
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = RIG
    md = ob.modifiers.new("Armature", "ARMATURE")
    md.object = RIG
    groups = {}
    for i, w in enumerate(mb.w):
        if not isinstance(w, dict):
            w = weights(w[1], w[0], *w[2:])
        for b, x in w.items():
            if b not in groups:
                groups[b] = ob.vertex_groups.new(name=b)
            groups[b].add([i], x, "REPLACE")
    if mb.drop:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.dissolve_edges(bm, edges=[e for e in bm.edges if e.verts[0].index in mb.drop and e.verts[1].index in mb.drop], use_verts=True)
        bm.to_mesh(me)
        bm.free()
        me.update()
    PARTS[name] = ob
    return ob


def scalp(az, el, off=0.0):
    d = Vector((sind(az) * cosd(el), -cosd(az) * cosd(el), sind(el)))
    hit = BVH_HEAD.ray_cast(HC + d * 0.6, -d)
    return (hit[0] if hit[0] is not None else HC + d * 0.1) + d * off


def front_hit(x, z, bvh=None):
    hit = (bvh or BVH_BODY).ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
    return (hit[0], hit[1]) if hit[0] is not None else (None, None)


def axis_pt(az, r, z):
    return Vector((r * sind(az), Y0 - r * cosd(az), z))


def ray_in(az, z, bvh=None):
    """Where a level ray aimed at the body's upright axis from direction az first meets the surface."""
    d = Vector((sind(az), -cosd(az), 0))
    hit = (bvh or BVH_TORSO).ray_cast(Vector((0, Y0, z)) + d * 1.5, -d)
    if hit[0] is None:
        return None, None
    n = hit[1] if hit[1].dot(d) > 0 else -hit[1]
    return hit[0], n


def ray_r(az, z, bvh=None):
    p, _ = ray_in(az, z, bvh)
    return hypot(p.x, p.y - Y0) if p is not None else 0.0


def sup(az, z, dz=0.035, arms=False):
    """How far the body reaches from its axis towards az, in the slab z +- dz (arms left out unless asked)."""
    A = SUP_A if arms else SUP_T
    sel = np.abs(A[:, 2] - z) < dz
    if not sel.any():
        return 0.0
    return float(np.max(A[sel, 0] * sind(az) - (A[sel, 1] - Y0) * cosd(az)))


def surf_path(pts, off, n=18, bvh=None):
    """A path on the torso through (az, z) control points, lifted off by off. Gives points and normals."""
    P, N = [], []
    for c in catmull([Vector((a, z, 0)) for a, z in pts], n):
        loc, nor = ray_in(c.x, c.y, bvh)
        if loc is None:
            continue
        nor = (nor + Vector((sind(c.x), -cosd(c.x), 0))).normalized()
        P.append(loc + nor * off)
        N.append(nor)
    return P, N


def drop_path(pts, off, n=18, bvh=None):
    """A path laid on the body: each control point (position, direction it faces) is dropped onto the surface."""
    cp = catmull([Vector(p) for p, _ in pts], n)
    cn = catmull([Vector(q) for _, q in pts], n)
    P, N = [], []
    for p, q in zip(cp, cn):
        q = q.normalized()
        hit = (bvh or BVH_BODY).ray_cast(p + q * 0.4, -q)
        P.append((hit[0] if hit[0] is not None else p) + q * off)
        N.append(q)
    return P, N


def band(zc, h, o_in, o_out, cols=24, bvh=None, mode="torso", fixed=None, bev=0.004, R=None):
    """A belt round the upright axis: centre height zc (a number or a function of az), half height h, from o_in to
    o_out off the surface it circles (or off radius R(az))."""
    zf = zc if callable(zc) else (lambda az: zc)
    azs = [360 * k / cols for k in range(cols)]
    if R is None:
        rr = [max(ray_r(az, zf(az) + dz, bvh) for dz in (-h, 0, h)) for az in azs]
        rr = [max(rr[k], 0.5 * (rr[k - 1] + rr[(k + 1) % cols])) for k in range(cols)]
    else:
        rr = [R(az) for az in azs]
    prof = [(o_in, -h), (o_out - bev, -h), (o_out, -h + bev), (o_out, h - bev), (o_out - bev, h), (o_in, h)]
    mb = MB(mode, fixed)
    rings = [mb.ring([axis_pt(az, rr[k] + o, zf(az) + dz) for k, az in enumerate(azs)]) for o, dz in prof]
    for i in range(len(prof)):
        mb.bridge(rings[i], rings[(i + 1) % len(prof)])
    return mb.orient_closed()


_HIP = {}


def hip_r(az):
    """The widest the hips and the tops of the thighs reach towards az."""
    k = round(az % 360, 1)
    if k not in _HIP:
        _HIP[k] = max(ray_r(az, z) for z in (0.80, 0.84, 0.88, 0.91, 0.94))
    return _HIP[k]


def skirt_r(az, z):
    s = ray_r(az, z) if z > 0.86 else 0.0
    return lerp(s, max(s, hip_r(az)), sst(1.0, 0.92, z))


def hang(hem, off, rows):
    """Rows for cloth that hangs out from under a top's hem: it starts inside the top and leaves it below the hem."""
    return [(hem + 0.035, off - 0.003), (hem, off + 0.001)] + rows


def skirt(rows, cols=24, gap=None, t=0.006, mode="skirt", pleat=None, az_from=None, az_to=None):
    """Cloth hanging from the waist. rows: (z, flare) from the top down; gap(z): half the front opening in degrees."""

    def fn(u, v):
        f = v * (len(rows) - 1)
        j = min(int(f), len(rows) - 2)
        z, fl = lerp(rows[j][0], rows[j + 1][0], f - j), lerp(rows[j][1], rows[j + 1][1], f - j)
        if az_from is not None:
            az = lerp(az_from, az_to, u)
        else:
            a0 = gap(z) if gap else 0.0
            az = a0 + (360 - 2 * a0) * u
        return axis_pt(az, skirt_r(az, z) + fl + (pleat(az, z) if pleat else 0.0), z)

    mb = grid(fn, cols, len(rows) - 1, closed_u=gap is None and az_from is None, mode=mode)
    if mode == "skirt":     # the cloth turns with the skin nearest to it, so a lifted thigh carries it and does not come through
        mb.w = [("skirt", tuple(BVH_TORSO.find_nearest(p)[0]), round(p.x, 4)) for p in mb.v]
    return mb.orient_open().solidify(t)


# ------------------------------------------------------------------------------------------------------------ shells on a surface


def _shifted(rows):
    return [z + ((rows[i - 1] - z) - (z - rows[i + 1])) / 8 for i, z in enumerate(rows) if 0 < i < len(rows) - 1]


ARM_ROWS = _shifted([1.345, 1.290, 1.210, 1.180, 1.140, 1.100, 1.030, 0.950, 0.900, 0.865])
CHEST_ROWS = _shifted([1.345, 1.290, 1.220, 1.140, 1.070, 1.010, 0.950, 0.900, 0.866, 0.80])


def mid_row(p):
    """True for a body point on a row that subdivision added half way between two rows of the cage, on the arms and
    the trunk below the armpits. A garment can leave those rows out and still follow the skin."""
    if p.z > 1.30:
        return False
    rows = ARM_ROWS if is_arm(p) else CHEST_ROWS
    return p.z > rows[-1] and min(abs(p.z - z) for z in rows) > 0.009


def shell(mb, src, faces, disp, opened=(), gap=None, tuck=0, thin=False):
    """Copy faces of src into mb pushed out by disp(i, p, n) (a vector). Points keep the weights of the skin under them.
    Edges are closed down to the skin (tuck = how many rows further in the closing ring lies: 0 straight under the edge).
    opened: faces left out for a front opening; the edge points beside them are moved onto x = +-gap(z)."""
    V, N, F = src.V, src.N, src.F
    wof = (lambda i: src.fixed) if src.fixed else (lambda i: ("body", tuple(V[i])))
    used = sorted({i for fi in faces for i in F[fi]})
    opn = {i for fi in opened for i in F[fi]}
    m = {}
    for i in used:
        p, n = V[i], N[i]
        if i in opn and gap is not None and abs(p.x) > 1e-4 and gap(p.z) > 0.002:
            q, qn = front_hit(math.copysign(gap(p.z), p.x), p.z)
            if q is not None:
                p, n = q, (qn if qn.y < 0 else -qn)
        m[i] = mb.add(p + disp(i, p, n), wof(i))
    edges = {}
    for fi in faces:
        f = F[fi]
        mb.f.append(tuple(m[i] for i in f))
        for k in range(len(f)):
            edges[(f[k], f[(k + 1) % len(f)])] = 1
    border = [(a, b) for (a, b) in edges if (b, a) not in edges]
    bset = {a for e in border for a in e}
    tk = tuck if callable(tuck) else (lambda i: tuck)
    depth = {i: 0 for i in bset}
    if any(tk(i) for i in bset):
        front, us = list(bset), set(used)
        while front:
            nxt = []
            for a in front:
                for b in src.adj[a]:
                    if b in us and b not in depth:
                        depth[b] = depth[a] + 1
                        nxt.append(b)
            front = nxt
    tv = {}
    for a in bset:
        cur = a
        for _ in range(tk(a)):
            cand = [b for b in src.adj[cur] if depth.get(b, -1) == depth[cur] + 1]
            if not cand:
                break
            cur = max(cand, key=lambda b: (V[b] - V[cur]).length)
        tv[a] = mb.add(V[cur] + N[cur] * (-0.002 if cur == a else 0.003), wof(a))
    for a, b in border:
        mb.f.append((m[b], m[a], tv[a], tv[b]))
    if thin:
        mb.drop |= {m[i] for i in used if i not in bset and mid_row(V[i])}
    return m


def pick(tags, zmin=-9, zmax=9, cond=None):
    return [fi for fi in range(len(BF)) if BT[fi] in tags and zmin < BC[fi].z < zmax and (cond is None or cond(BC[fi]))]


def top(mb, hem, sleeve=None, off=0.012, vgap=None, delt=True, disp=None, tuck=0, cond=None, thin=True):
    """A garment on the upper body: the torso above hem, the shoulder caps if delt, the arms down to sleeve.
    vgap(z): half the width of a front opening."""
    kept, opened = [], []
    for fi in range(len(BF)):
        t, c = BT[fi], BC[fi]
        if not ((t == TORSO and c.z > hem) or (t == DELT and delt) or (t == ARM and sleeve is not None and c.z > sleeve)):
            continue
        if cond is not None and not cond(c, t):
            continue
        if vgap is not None and t == TORSO and c.y < 0 and abs(c.x) < vgap(c.z):
            opened.append(fi)
        else:
            kept.append(fi)
    base = disp or (lambda i, p, n: n * off)

    def flared(i, p, n):
        return base(i, p, n) + (n * 0.005 * sst(hem + 0.06, hem + 0.005, p.z) if not is_arm(p) else Vector())

    return shell(mb, BODY, kept, flared, opened=opened, gap=vgap, tuck=tuck, thin=thin)


def leg_radial(p):
    d = Vector((p.x - math.copysign(0.095, p.x), p.y, 0))
    return d.normalized() if d.length > 1e-6 else Vector((0, 0, 0))


def arm_radial(p):
    d = Vector((p.x - math.copysign(arm_x(p.z), p.x), p.y, 0))
    return d.normalized() if d.length > 1e-6 else Vector((0, 0, 0))


def is_arm(p):
    return abs(p.x) > float(np.interp(p.z, XG_Z, XG_X)) and p.z < 1.345


def lapel(mb, pts, off, w=0.014, t=0.006, n=20, mirror=False, mode="body", taper=None):
    if mirror:
        pts = [(-a, z) for a, z in pts]
    P, N = surf_path(pts, off, n)
    mb.extend(ribbon(P, N, w, t, mode=mode, taper=taper))


# ------------------------------------------------------------------------------------------------------------ body, head, face


def part_body():
    mb = MB()
    for p in BV:
        mb.add(p)
    mb.f = list(BF)
    make_obj("body__skin", mb)


def part_head():
    mb = MB(fixed=HEAD_W)
    for p in HEADS.V:
        mb.add(p)
    mb.f = list(HEADS.F)
    for sg in (1, -1):
        M = Matrix.Rotation(radians(-sg * 24), 3, "Z") @ Matrix.Rotation(radians(sg * 8), 3, "Y")
        mb.extend(superellipsoid((sg * 0.0885, 0.020, 1.592), (0.009, 0.019, 0.031), 1.0, 1.0, 8, 6, fixed=HEAD_W, M=M))
    make_obj("head__skin", mb)


def decal(pts2, lift, mb, inner=0.55):
    """A flat raised shape on the face: pts2 is its outline in (x, z), seen from the front."""
    cx = sum(p[0] for p in pts2) / len(pts2)
    cz = sum(p[1] for p in pts2) / len(pts2)

    def put(x, z, l):
        q, n = front_hit(x, z, BVH_HEAD)
        if n.y > 0:
            n = -n
        return mb.add(q + n * l)

    c = put(cx, cz, lift)
    r1 = [put(cx + (x - cx) * inner, cz + (z - cz) * inner, lift) for x, z in pts2]
    r2 = [put(x, z, lift) for x, z in pts2]
    r3 = [put(x, z, -0.004) for x, z in pts2]
    k = len(mb.f)
    mb.fan(r1, c)
    mb.bridge(r2, r1)
    mb.bridge(r3, r2)
    a, b, cc = (mb.v[i] for i in mb.f[k][:3])
    if (b - a).cross(cc - a).y > 0:
        mb.f[k:] = [tuple(reversed(f)) for f in mb.f[k:]]


def stroke(pts2, widths, lift, mb, n=10):
    """A tapering line on the face through pts2 (x, z); widths are half widths at each point."""
    path = catmull([Vector((x, 0, z)) for x, z in pts2], n)
    ws = np.interp(np.linspace(0, 1, n + 1), np.linspace(0, 1, len(widths)), widths)
    top_, bot = [], []
    for i, p in enumerate(path):
        t = (path[min(i + 1, n)] - path[max(i - 1, 0)]).normalized()
        nn = Vector((-t.z, 0, t.x))
        top_.append((p.x + nn.x * ws[i], p.z + nn.z * ws[i]))
        bot.append((p.x - nn.x * ws[i], p.z - nn.z * ws[i]))
    decal(top_ + bot[::-1], lift, mb, inner=0.5)


def part_face():
    eye, white, dark = MB(fixed=HEAD_W), MB(fixed=HEAD_W), MB(fixed=HEAD_W)
    ez = 1.597
    for sg in (1, -1):
        cx = sg * 0.0375
        iris = []
        for k in range(14):
            a = 2 * pi * k / 14
            iris.append((cx + 0.0140 * spow(cos(a), 2 / 2.5), ez + min(0.0165, 0.0215 * spow(sin(a), 2 / 2.5))))
        decal(iris, 0.0012, eye)
        stroke([(cx - sg * 0.0185, ez + 0.0095), (cx - sg * 0.009, ez + 0.0185), (cx + sg * 0.004, ez + 0.0208), (cx + sg * 0.016, ez + 0.0170), (cx + sg * 0.0228, ez + 0.0070)], [0.0013, 0.0033, 0.0040, 0.0035, 0.0010], 0.0022, dark)
        stroke([(cx - sg * 0.021, ez + 0.0345), (cx - sg * 0.002, ez + 0.0425), (cx + sg * 0.021, ez + 0.0395)], [0.0034, 0.0030, 0.0010], 0.0016, dark)
        decal([(cx - 0.0050 + 0.0046 * cos(2 * pi * k / 8), ez + 0.0072 + 0.0052 * sin(2 * pi * k / 8)) for k in range(8)], 0.0024, white)
        decal([(cx + 0.0056 + 0.0022 * cos(2 * pi * k / 6), ez - 0.0095 + 0.0024 * sin(2 * pi * k / 6)) for k in range(6)], 0.0024, white)
    stroke([(-0.0115, 1.5395), (0.0, 1.5375), (0.0115, 1.5395)], [0.0007, 0.0017, 0.0007], 0.0016, dark, n=8)
    make_obj("face__eye", eye)
    make_obj("face__white", white)
    make_obj("face__dark", dark)


# ------------------------------------------------------------------------------------------------------------ legs


def part_pants():
    mb = MB()

    def disp(i, p, n):
        loose = 0.006 * sst(0.80, 0.60, p.z) * sst(0.10, 0.20, p.z) if abs(p.x) > 0.02 and p.z < 0.82 else 0.0
        return n * (0.009 + 0.003 * sst(0.9, 0.7, p.z)) + leg_radial(p) * loose

    shell(mb, BODY, pick((TORSO,), zmax=1.055) + pick((LEG,), zmin=0.105), disp)
    make_obj("legs_pants__dark", mb)


def part_boots():
    mb = MB()

    def disp(i, p, n):
        d = n * (0.019 + 0.008 * sst(0.255, 0.30, p.z))
        if p.z < 0.035:
            d += Vector((n.x, n.y, 0)) * 0.007 * sst(0.035, 0.018, p.z)      # the welt of the sole
        if p.z + d.z < -0.006:
            d.z = -0.006 - p.z
        return d

    shell(mb, BODY, pick((FOOT,)) + pick((LEG,), zmax=0.31), disp)
    make_obj("legs_boots__trim", mb)


# ------------------------------------------------------------------------------------------------------------ hair


def hairline(az):
    a = abs(((az + 180) % 360) - 180)
    return float(np.interp(a, [0, 45, 65, 80, 100, 120, 180], [42, 40, 20, 2, -5, -30, -40]))


def hair_cap(off=0.007, cols=24, rows=6, line=hairline):
    mb = MB(fixed=HEAD_W)
    rim = mb.ring([scalp(360 * k / cols, line(360 * k / cols) - 5, -0.004) for k in range(cols)])
    prev = rim
    for j in range(rows):
        cur = mb.ring([scalp(360 * k / cols, lerp(line(360 * k / cols), 90, j / rows), off) for k in range(cols)])
        mb.bridge(prev, cur)
        prev = cur
    mb.fan(prev, mb.add(scalp(0, 90, off)))
    return mb.orient_open(HC)


def slock(az0, el0, az1, el1, w=0.022, t=0.010, off0=0.004, off1=0.012, tip=0.03, out=0.0, drop=0.01, side=0.0, n=4, rings=7, **kw):
    """A lock that lies on the scalp from (az0, el0) to (az1, el1), then leaves it: tip metres on, out from the head,
    drop down, side sideways."""
    pts = [scalp(lerp(az0, az1, s), lerp(el0, el1, s), lerp(off0, off1, s ** 0.6)) for s in np.linspace(0, 1, n + 1)]
    T = (pts[-1] - pts[-2]).normalized()
    O = (pts[-1] - HC).normalized()
    S = T.cross(O)
    end = pts[-1] + T * tip + O * out + Vector((0, 0, -drop)) + S * side
    mid = (pts[-1] + end) / 2 + O * (out * 0.3)
    return lock(catmull(pts + [mid, end], rings), w, t, **kw)


def flock(pts, w, t, rings=8, **kw):
    """A lock through free points."""
    return lock(catmull(pts, rings), w, t, **kw)


def bangs(mb, azs, el=28, w=0.024, sweep=0.010, drop=0.014, jag=0.0, seed=1, tip=0.034):
    rnd = random.Random(seed)
    for az in azs:
        j = rnd.uniform(-jag, jag)
        mb.extend(slock(az * 0.45, 74, az, el + j * 300, w=w, t=0.011, off1=0.013, tip=tip + j, out=0.003, drop=drop, side=sweep))


def sideburns(mb, w=0.020, length=0.040):
    for sg in (1, -1):
        mb.extend(slock(sg * 62, 62, sg * 78, 4, w=w, t=0.010, tip=length, drop=length * 0.7, out=0.002))


def swept_back(mb, to_el, w=0.032, azs=(20, 55, 90, 125, 158)):
    """Locks combed from the hairline to a point at the back of the head (az 180, to_el)."""
    for a in azs:
        for sg in (1, -1):
            mb.extend(slock(sg * a, hairline(a) + 5, sg * lerp(a, 180, 0.85), to_el, w=w, t=0.010, off0=0.008, off1=0.011, tip=0.012, drop=0.0, prof=lambda s: (0.55 + 0.45 * sin(pi * min(1.0, s * 1.1)), 1.0 - 0.6 * s)))
    mb.extend(slock(0, hairline(0) + 5, 0, 89, w=w, t=0.010, off0=0.008, off1=0.011, tip=0.012, drop=0.0))


def hair_short():
    mb = hair_cap()
    bangs(mb, [-54, -36, -18, 0, 18, 36, 54], jag=0.012)
    sideburns(mb)
    for sg in (1, -1):
        mb.extend(slock(sg * 92, 66, sg * 103, 6, w=0.024, t=0.011, tip=0.030, out=0.010, side=-sg * 0.012))
        mb.extend(slock(sg * 122, 68, sg * 126, -24, w=0.027, t=0.012, tip=0.030, out=0.014))
        mb.extend(slock(sg * 152, 70, sg * 153, -30, w=0.028, t=0.012, tip=0.032, out=0.016))
        mb.extend(slock(sg * 40, 86, sg * 70, 50, w=0.026, t=0.012, off1=0.018, tip=0.03, out=0.012))
        mb.extend(slock(sg * 150, 86, sg * 135, 48, w=0.026, t=0.012, off1=0.018, tip=0.03, out=0.014))
    mb.extend(slock(180, 72, 180, -32, w=0.028, t=0.012, tip=0.034, out=0.016))
    mb.extend(slock(180, 88, 180, 50, w=0.028, t=0.013, off1=0.018, tip=0.03, out=0.014))
    make_obj("hair_short__hair", mb)


def spike(az, el, length, w=0.034, up=0.5, back=0.3, sides=6):
    base = scalp(az, el, -0.012)
    d = (scalp(az, el, 0.05) - base).normalized()
    d = (d + Vector((0, back, up))).normalized()
    side = Vector((0, 0, 1)).cross(d)
    if side.length < 0.1:
        side = Vector((1, 0, 0))
    mid = base + d * length * 0.55 + Vector((0, 0, 0.012))
    return lock([base, base + d * length * 0.25, mid, base + d * length], w, w * 0.8, sides=sides, flat=1.0, nhint=side.normalized().cross(d), prof=lambda s: (max(0.0, 1 - s ** 1.4), max(0.0, 1 - s ** 1.4)))


def hair_spiky():
    mb = hair_cap(off=0.010)
    rnd = random.Random(7)
    for el, azs, L in ((66, (0, 72, 144, 216, 288), 0.105), (38, (36, 108, 180, 252, 324), 0.125), (8, (70, 110, 150, 210, 250, 290), 0.115), (-22, (140, 180, 220), 0.095)):
        for az in azs:
            mb.extend(spike(az + rnd.uniform(-6, 6), el, L * rnd.uniform(0.85, 1.15), up=0.55 if el > 20 else 0.15, back=0.35 if el > 20 else 0.2))
    mb.extend(spike(0, 86, 0.11, up=0.9, back=0.25))
    bangs(mb, [-46, -22, 4, 28, 50], el=30, w=0.022, jag=0.02, sweep=-0.012, drop=0.02, tip=0.045, seed=3)
    sideburns(mb, length=0.05)
    make_obj("hair_spiky__hair", mb)


def hair_long():
    mb = hair_cap()
    bangs(mb, [-52, -30, -10, 10, 30, 52], el=26, jag=0.008, sweep=0.006, drop=0.018)
    for k, az in enumerate((108, 126, 144, 162, 180, 198, 216, 234, 252)):
        a2 = 180 + (az - 180) * 0.5
        hang = [axis_pt(a2, r, z) + Vector((0, 0.015, 0)) for z, r in ((1.53, 0.128), (1.42, 0.140), (1.30, 0.132), (1.19 + 0.02 * ((k * 5) % 3), 0.122))]
        mb.extend(flock([scalp(lerp(180, az, 0.85), 76, 0.004), scalp(az, 42, 0.014), scalp(az, 6, 0.016)] + hang, 0.036, 0.015, rings=10, prof=lambda s: ((0.5 + 0.5 * sst(0, 0.2, s)) * max(0.0, 1 - s ** 5) ** 0.7, 1.0 - 0.5 * s)))
    for sg in (1, -1):
        mb.extend(slock(sg * 86, 70, sg * 96, 20, w=0.030, t=0.012, tip=0.03, out=0.008))
        pts = [scalp(sg * 62, 60, 0.004), scalp(sg * 73, 28, 0.014), scalp(sg * 77, 0, 0.015), (sg * 0.094, -0.060, 1.54), (sg * 0.100, -0.092, 1.46), (sg * 0.097, -0.116, 1.38), (sg * 0.092, -0.120, 1.30), (sg * 0.089, -0.116, 1.235)]
        mb.extend(flock(pts[:-1], 0.030, 0.014, rings=10, prof=lambda s: ((0.5 + 0.5 * sst(0, 0.2, s)) * max(0.0, 1 - s ** 4) ** 0.7, 1.0 - 0.4 * s)))
    make_obj("hair_long__hair", mb)


def tail_prof(s):
    w = (0.45 + 0.55 * sst(0.0, 0.25, s)) * max(0.0, 1 - s ** 3) ** 0.7
    return w, w


def hair_ponytail():
    mb = hair_cap()
    swept_back(mb, 48)
    bangs(mb, [-44, -18, 12, 40], el=30, w=0.022, jag=0.012, sweep=0.012, drop=0.018)
    sideburns(mb, length=0.055)
    t0 = scalp(180, 48, 0.006)
    mb.extend(lathe([(0, -0.012), (0.024, -0.012), (0.030, 0.0), (0.024, 0.012), (0, 0.012)], 8, fixed=HEAD_W).moved(Matrix.Translation(t0 + Vector((0, 0.012, 0.008))) @ Matrix.Rotation(radians(-50), 4, "X")))
    for dx, k, w in ((0.0, 1.0, 0.042), (0.026, 0.9, 0.026), (-0.026, 0.84, 0.026)):
        pts = [t0, t0 + Vector((dx * 0.4, 0.045, 0.035)), (dx, 0.195, 1.705), (dx * 1.2, 0.222, 1.60), (dx * 1.3, 0.205, lerp(1.60, 1.47, k)), (dx * 1.2, 0.178, lerp(1.60, 1.37, k)), (dx, 0.158, lerp(1.60, 1.30, k))]
        mb.extend(flock(pts, w, w * 0.8, rings=11, sides=8, flat=0.9, prof=tail_prof))
    make_obj("hair_ponytail__hair", mb)


def hair_bun():
    mb = hair_cap()
    swept_back(mb, 40)
    bangs(mb, [-40, -14, 14, 40], el=31, w=0.022, jag=0.01, sweep=-0.008, drop=0.016)
    sideburns(mb, length=0.065)
    c = scalp(180, 40, 0.034)
    mb.extend(superellipsoid(c, (0.052, 0.048, 0.050), 1.0, 1.0, 12, 7, fixed=HEAD_W))
    for k in range(6):
        a = 60 * k
        p = [c + Vector((0.050 * cosd(a + 40 * s) * cosd(70 * s - 20), 0.047 * (0.25 + 0.8 * sind(70 * s - 20)), 0.050 * sind(a + 40 * s) * cosd(70 * s - 20))) for s in np.linspace(0, 1, 5)]
        mb.extend(lock(p, 0.016, 0.008, nhint=None, fixed=HEAD_W))
    mb.extend(lathe([(0, -0.008), (0.03, -0.008), (0.035, 0.0), (0.03, 0.008), (0, 0.008)], 10, fixed=HEAD_W).moved(Matrix.Translation(scalp(180, 40, 0.004)) @ Matrix.Rotation(radians(-48), 4, "X")))
    make_obj("hair_bun__hair", mb)


def hair_topknot():
    mb = hair_cap()
    for a in (15, 48, 82, 118, 152):
        for sg in (1, -1):
            mb.extend(slock(sg * a, hairline(a) + 5, sg * a, 84, w=0.034, t=0.010, off0=0.008, off1=0.011, tip=0.012, drop=0.0, prof=lambda s: (0.55 + 0.45 * sin(pi * min(1.0, s * 1.1)), 1.0 - 0.6 * s)))
    mb.extend(slock(180, hairline(180) + 5, 180, 84, w=0.034, t=0.010, off0=0.008, off1=0.011, tip=0.012, drop=0.0))
    sideburns(mb, length=0.035)
    top_ = scalp(180, 80, 0.0)
    mb.extend(lathe([(0, -0.004), (0.020, -0.004), (0.022, 0.014), (0.019, 0.030), (0, 0.030)], 8, centre=(top_.x, top_.y), fixed=HEAD_W).moved(Matrix.Translation((0, 0, top_.z))))
    k = top_ + Vector((0, 0, 0.030))
    mb.extend(flock([k, k + Vector((0, -0.012, 0.024)), k + Vector((0, 0.022, 0.042)), k + Vector((0, 0.058, 0.030)), k + Vector((0, 0.082, 0.004))], 0.026, 0.022, rings=8, sides=8, flat=0.9, prof=tail_prof))
    make_obj("hair_topknot__hair", mb)


def hair_bob():
    mb = hair_cap()
    bangs(mb, [-56, -40, -24, -8, 8, 24, 40, 56], el=27, w=0.022, sweep=0.0, drop=0.022, tip=0.03)
    for az in (72, 94, 116, 138, 160, 180, 200, 222, 244, 266, 288):
        low = 1.505 if 100 < az < 260 else 1.515
        hang = [Vector((0.110 * sind(az), 0.012 - 0.124 * cosd(az), 1.585)), Vector((0.112 * sind(az), 0.012 - 0.126 * cosd(az), 1.545)), Vector((0.092 * sind(az), 0.012 - 0.106 * cosd(az), low))]
        mb.extend(flock([scalp(lerp(180, az, 0.9), 78, 0.004), scalp(az, 45, 0.015), scalp(az, max(hairline(az), 5) + 4, 0.018)] + hang, 0.034, 0.016, rings=9, prof=lambda s: ((0.5 + 0.5 * sst(0, 0.2, s)) * max(0.0, 1 - s ** 6) ** 0.6, 1.0 - 0.35 * s)))
    make_obj("hair_bob__hair", mb)


def hair_braid():
    mb = hair_cap()
    swept_back(mb, -12, azs=(25, 60, 95, 130))
    bangs(mb, [-48, -24, 0, 24, 48], el=29, jag=0.01, sweep=-0.006, drop=0.016)
    sideburns(mb, length=0.06)
    path = catmull([scalp(180, -14, 0.004), (0, 0.128, 1.535), (0, 0.142, 1.43), (0, 0.142, 1.31), (0, 0.136, 1.19), (0, 0.130, 1.10)], 26)
    rings = []
    for i, p in enumerate(path):
        s = i / 26
        ph = s * 13 * pi
        r = 0.027 * (0.70 + 0.30 * abs(sin(ph))) * (1.0 - 0.35 * s) * (0.6 + 0.4 * sst(0, 0.08, s))
        cx = 0.007 * math.copysign(1, sin(ph)) * abs(sin(ph)) ** 0.5
        rings.append([Vector((p.x + cx + r * 1.2 * sin(2 * pi * k / 8), p.y - r * 0.85 * cos(2 * pi * k / 8), p.z)) for k in range(8)])
    mb.extend(tube(rings, fixed=HEAD_W, cap0=path[0], cap1=path[-1]).orient_closed())
    e = path[-1]
    mb.extend(flock([e + Vector((0, 0, 0.02)), e + Vector((0, 0.004, -0.03)), e + Vector((0, 0.01, -0.075))], 0.022, 0.018, rings=5, sides=8, flat=0.9, prof=lambda s: (0.6 + 0.4 * sin(pi * s) if s < 0.5 else max(0.0, 1 - (2 * s - 1) ** 2), 0.6 + 0.4 * sin(pi * s) if s < 0.5 else max(0.0, 1 - (2 * s - 1) ** 2))))
    make_obj("hair_braid__hair", mb)


def hair_mohawk():
    mb = MB(fixed=HEAD_W)
    strip = lambda az: float(np.interp(abs(((az + 180) % 360) - 180), [0, 28, 60, 120, 152, 180], [40, 62, 74, 74, 30, -30]))
    mb.extend(hair_cap(off=0.006, line=strip))
    for phi, L in ((38, 0.075), (56, 0.105), (74, 0.125), (92, 0.135), (110, 0.130), (128, 0.115), (146, 0.095), (166, 0.07), (188, 0.05)):
        az, el = (0, phi) if phi <= 90 else (180, 180 - phi)
        base = scalp(az, el, -0.012)
        d = (Vector((0, -cosd(phi), sind(phi))) + Vector((0, 0.35, 0.25))).normalized()
        mb.extend(lock([base, base + d * L * 0.3, base + d * L * 0.62 + Vector((0, 0.006, 0)), base + d * L + Vector((0, 0.02, 0))], 0.034, 0.013, sides=6, flat=1.0, nhint=(1, 0, 0), prof=lambda s: (max(0.0, 1 - s ** 1.6), max(0.0, 1 - s ** 2))))
    make_obj("hair_mohawk__hair", mb)


# ------------------------------------------------------------------------------------------------------------ headgear


def head_shape(rows, cols, inside=None, snap=None, keel=0.0):
    """A sheet round the head through rows of (z, half width, front depth, back depth); the top row should be small."""

    def fn(u, v):
        f = v * (len(rows) - 1)
        j = min(int(f), len(rows) - 2)
        z, rx, yf, yb = (lerp(rows[j][k], rows[j + 1][k], f - j) for k in range(4))
        az = 360 * u
        if snap is not None:
            az, z2 = snap(az, z)
            if z2 != z:
                f = float(np.interp(z2, [r[0] for r in rows], range(len(rows))))
                j = min(int(f), len(rows) - 2)
                z, rx, yf, yb = (lerp(rows[j][k], rows[j + 1][k], f - j) for k in range(4))
        s, c = sind(az), cosd(az)
        ry = yf if c > 0 else yb
        r = 1.0 / sqrt((s / rx) ** 2 + (c / ry) ** 2) * (1 + keel * max(0.0, c) ** 6)
        return Vector((r * s, 0.010 - r * c, z))

    mb = grid(fn, cols, len(rows) - 1, closed_u=True, fixed=HEAD_W, inside=inside)
    top_ = [i for i in range(len(mb.v)) if abs(mb.v[i].z - rows[-1][0]) < 1e-6]
    mb.fan(top_, mb.add((0, 0.010, rows[-1][0] + 0.002)))
    return mb


def head_hood():
    rows = [(1.422, 0.205, 0.132, 0.142), (1.452, 0.168, 0.128, 0.136), (1.495, 0.127, 0.130, 0.132), (1.540, 0.121, 0.144, 0.140), (1.585, 0.126, 0.154, 0.148), (1.630, 0.130, 0.160, 0.154), (1.675, 0.130, 0.158, 0.160),
            (1.715, 0.123, 0.148, 0.162), (1.752, 0.106, 0.126, 0.156), (1.784, 0.079, 0.092, 0.140), (1.806, 0.043, 0.048, 0.104), (1.816, 0.004, 0.004, 0.050)]
    AZH, ZC, ZH = 46.0, 1.602, 0.114

    def e(az, z):
        a = ((az + 180) % 360) - 180
        return hypot(a / AZH, (z - ZC) / ZH)

    def snap(az, z):
        a = ((az + 180) % 360) - 180
        d = e(az, z)
        if d < 1.0:
            if d < 1e-6:
                return az, z
            return a / d, ZC + (z - ZC) / d
        return az, z

    zs = [r[0] for r in rows]
    mb = head_shape(rows, 28, inside=lambda u, v: e(360 * u, float(np.interp(v * (len(rows) - 1), range(len(rows)), zs))) < 1.0, snap=snap)
    mb.orient_open(HC).solidify(0.009)
    make_obj("head_hood__cloth", mb)


def head_hat():
    prof = [(0, 1.822), (0.055, 1.820), (0.092, 1.806), (0.104, 1.770), (0.108, 1.722), (0.112, 1.708), (0.150, 1.700), (0.196, 1.704), (0.202, 1.699), (0.196, 1.693), (0.150, 1.690), (0.104, 1.694), (0.060, 1.700), (0, 1.700)]
    mb = lathe(prof, 20, centre=(0, 0.008), sx=1.0, sy=1.13, fixed=HEAD_W)
    mb.moved(Matrix.Translation((0, 0, 1.70)) @ Matrix.Rotation(radians(-7), 4, "X") @ Matrix.Translation((0, 0, -1.70)))
    mb.extend(band(1.722, 0.011, -0.004, 0.006, cols=20, fixed=HEAD_W, R=lambda az: 0.108 / sqrt(sind(az) ** 2 + (cosd(az) / 1.13) ** 2)).moved(Matrix.Translation((0, 0.003, 1.70)) @ Matrix.Rotation(radians(-7), 4, "X") @ Matrix.Translation((0, 0, -1.70))))
    make_obj("head_hat__cloth", mb)


def head_widehat():
    prof = [(0, 1.828), (0.050, 1.816), (0.335, 1.672), (0.342, 1.664), (0.330, 1.660), (0.052, 1.790), (0, 1.798)]
    mb = lathe(prof, 24, centre=(0, 0.008), fixed=HEAD_W)
    mb.extend(lathe([(0.070, 1.742), (0.092, 1.742), (0.098, 1.752), (0.092, 1.775), (0.070, 1.790)], 16, centre=(0, 0.008), fixed=HEAD_W))
    make_obj("head_widehat__trim", mb)


def head_mask():
    mb = MB(fixed=HEAD_W)
    faces = [fi for fi, c in enumerate(HEADS.C) if c.z < 1.590 and c.y < 0.042]
    shell(mb, HEADS, faces, lambda i, p, n: n * (0.006 + 0.004 * sst(0.03, 0.0, abs(p.x)) * sst(1.60, 1.57, p.z)))
    make_obj("head_mask__dark", mb)


def head_helmet():
    rows = [(1.468, 0.100, 0.112, 0.116), (1.505, 0.103, 0.118, 0.120), (1.550, 0.107, 0.124, 0.124), (1.588, 0.110, 0.127, 0.128), (1.612, 0.112, 0.128, 0.130), (1.660, 0.113, 0.127, 0.133), (1.705, 0.108, 0.120, 0.130),
            (1.745, 0.092, 0.102, 0.116), (1.778, 0.064, 0.070, 0.086), (1.798, 0.030, 0.032, 0.045), (1.806, 0.003, 0.003, 0.010)]
    nr = len(rows) - 1

    def inside(u, v):
        a = ((360 * u + 180) % 360) - 180
        return abs(a) < 62 and 3 / nr - 1e-6 <= v <= 4 / nr + 1e-6

    mb = head_shape(rows, 28, inside=inside, keel=0.07)
    mb.orient_open(HC).solidify(0.010)
    for z in (1.577, 1.623):
        mb.extend(band(z, 0.007, -0.003, 0.006, cols=28, fixed=HEAD_W, R=lambda az: 1.0 / sqrt((sind(az) / 0.111) ** 2 + (cosd(az) / (0.1275 if cosd(az) > 0 else 0.129)) ** 2) * (1 + 0.07 * max(0.0, cosd(az)) ** 6)).moved(Matrix.Translation((0, 0.005, 0))))
    make_obj("head_helmet__metal", mb)
    crest = MB(fixed=HEAD_W)

    def fn(u, v):
        phi = lerp(-48, 128, u)
        base = Vector((0, 0.012 + 0.124 * sind(phi), 1.665 + 0.140 * cosd(phi)))
        d = Vector((0, sind(phi), cosd(phi)))
        h = 0.075 * sin(pi * u) ** 0.6 + 0.012
        return base + d * (h * v - 0.008) + Vector((0, 0.03 * v * u, 0))

    g = grid(fn, 12, 2, fixed=HEAD_W)
    g.orient_open((-1, 0, 1.7))
    g.v = [p + Vector((0.008, 0, 0)) for p in g.v]
    g.solidify(0.016)
    crest.extend(g)
    make_obj("head_helmet__trim", crest)


def head_horns():
    mb = MB(fixed=HEAD_W)
    for sg in (1, -1):
        b = scalp(sg * 62, 50, -0.012)
        o = (b - HC).normalized()
        pts = [b, b + o * 0.045 + Vector((0, 0, 0.012)), b + o * 0.085 + Vector((0, -0.012, 0.050)), b + o * 0.095 + Vector((0, -0.035, 0.100)), b + o * 0.080 + Vector((0, -0.060, 0.150))]
        mb.extend(flock(pts, 0.024, 0.024, rings=8, sides=8, flat=1.0, prof=lambda s: (max(0.0, 1 - s ** 1.3) * 0.9 + 0.1 * (1 - s), max(0.0, 1 - s ** 1.3) * 0.9 + 0.1 * (1 - s)), fixed=HEAD_W))
    make_obj("head_horns__white", mb)


# ------------------------------------------------------------------------------------------------------------ outfits


def vee(z_low, slope, z_top=1.50, wmax=0.2):
    return lambda z: min(wmax, slope * (z - z_low)) if z_low < z < z_top else -1.0


def cuff_tuck(k):
    return lambda i: k if is_arm(BV[i]) else 0


def out_gi():
    mb = MB()

    def disp(i, p, n):
        return n * 0.012 + (arm_radial(p) * 0.014 * sst(1.33, 1.21, p.z) if is_arm(p) else Vector())

    top(mb, 0.99, sleeve=1.205, vgap=vee(1.215, 0.25), disp=disp, tuck=cuff_tuck(2))
    mb.extend(skirt(hang(0.99, 0.012, [(0.95, 0.019), (0.90, 0.025), (0.845, 0.032)]), t=0.005, cols=20))
    make_obj("out_gi__cloth", mb)
    tr = MB()
    lapel(tr, [(180, 1.500), (125, 1.497), (80, 1.488), (52, 1.468), (33, 1.39), (14, 1.30), (0, 1.225), (-13, 1.13), (-24, 1.035)], 0.013, w=0.015, n=26)
    lapel(tr, [(-180, 1.500), (-125, 1.497), (-80, 1.488), (-52, 1.468), (-33, 1.39), (-14, 1.30), (-3, 1.245)], 0.010, w=0.015, n=20)
    make_obj("out_gi__trim", tr)


def collar(z0, z1, r0, r1, a0=24, cols=18, t=0.006, mode="body", lean=0.0):
    """A standing collar open at the front: from height z0 to z1, r0 to r1 off the neck's axis."""
    def fn(u, v):
        az = lerp(a0, 360 - a0, u)
        r = lerp(r0, r1, v) * (1.0 + 0.12 * max(0.0, -cosd(az)))
        return Vector((r * sind(az), 0.012 - r * cosd(az) + lean * v, lerp(z0, z1, v) + 0.012 * max(0.0, -cosd(az)) * v))
    return grid(fn, cols, 2, mode=mode).orient_open((0, 0.01, (z0 + z1) / 2)).solidify(t)


def button(mb, x, z, off, r=0.011, mode="body"):
    q, n = front_hit(x, z)
    M = n.to_track_quat("Z", "Y").to_matrix()
    mb.extend(superellipsoid(q + n * off, (r, r, 0.005), 1.0, 1.0, 6, 3, mode=mode, M=M))


def out_coat():
    mb = MB()
    top(mb, 0.985, sleeve=0.905, disp=lambda i, p, n: n * (0.013 + (0.006 * sst(0.965, 0.945, p.z) if is_arm(p) else 0.0)), tuck=cuff_tuck(0))
    mb.extend(skirt(hang(0.985, 0.013, [(0.94, 0.021), (0.87, 0.028), (0.76, 0.037), (0.64, 0.047), (0.52, 0.055)]), gap=lambda z: lerp(2.5, 17, sst(1.0, 0.52, z)), t=0.006, cols=20))
    mb.extend(collar(1.462, 1.535, 0.066, 0.082, a0=26, cols=14))
    make_obj("out_coat__cloth", mb)
    tr = MB()
    P = [Vector((0.090 * sind(a) * (1.0 + 0.12 * max(0.0, -cosd(a))), 0.012 - 0.090 * cosd(a) * (1.0 + 0.12 * max(0.0, -cosd(a))), 1.535 + 0.012 * max(0.0, -cosd(a)))) for a in np.linspace(26, 334, 16)]
    N = [Vector((p.x, p.y - 0.012, 0)).normalized() for p in P]
    tr.extend(ribbon(P, N, 0.007, 0.004, sink=0.010))
    lapel(tr, [(-9, 1.455), (-8, 1.30), (-8, 1.15), (-7, 1.03)], 0.012, w=0.006, t=0.005, n=12)
    for z in (1.37, 1.27, 1.17, 1.07):
        for x in (-0.050, 0.030):
            button(tr, x, z, 0.014)
    make_obj("out_coat__trim", tr)


def out_armor():
    mb = MB()
    top(mb, 1.03, delt=False, disp=lambda i, p, n: n * (0.016 + 0.008 * sst(-0.02, -0.08, p.y) * sst(1.14, 1.26, p.z) * sst(1.45, 1.36, p.z)))
    for sg in (1, -1):
        M = Matrix.Rotation(radians(sg * 22), 3, "Y")
        mb.extend(superellipsoid((sg * 0.212, 0.0, 1.432), (0.096, 0.100, 0.060), 0.75, 1.0, 12, 6, fixed={"chest": 0.5, "upperarm_" + ("l" if sg > 0 else "r"): 0.5}, M=Matrix.Rotation(radians(sg * 28), 3, "Y")))
        mb.extend(superellipsoid((sg * 0.228, 0.0, 1.365), (0.062, 0.074, 0.050), 0.85, 1.0, 10, 5, fixed={"upperarm_" + ("l" if sg > 0 else "r"): 1.0}, M=Matrix.Rotation(radians(sg * 12), 3, "Y")))
    shell(mb, BODY, pick((ARM,), zmin=0.915, zmax=1.095), lambda i, p, n: n * (0.012 + 0.006 * sst(1.04, 1.09, p.z)))
    for a, b in ((7, 83), (97, 173), (187, 263), (277, 353)):
        mb.extend(skirt([(1.035, 0.012), (0.96, 0.026), (0.87, 0.034), (0.775, 0.038)], cols=5, az_from=a, az_to=b, t=0.008))
    make_obj("out_armor__metal", mb)
    tr = MB()
    tr.extend(band(1.045, 0.016, 0.004, 0.026))
    tr.extend(band(1.474, 0.012, 0.004, 0.024, cols=20, mode="body"))
    for sg in (1, -1):
        tr.extend(superellipsoid((sg * 0.268, -0.01, 1.468), (0.014, 0.014, 0.012), fixed={"chest": 0.5, "upperarm_" + ("l" if sg > 0 else "r"): 0.5}, nu=8, nv=4))
    lapel(tr, [(0, 1.44), (0, 1.30), (0, 1.17), (0, 1.07)], 0.022, w=0.007, t=0.006, n=10)
    make_obj("out_armor__trim", tr)


def wide_sleeve(amount, z_top=1.30, z_end=0.94):
    def disp(i, p, n):
        d = n * 0.013
        if is_arm(p):
            r = arm_radial(p)
            s = sst(z_top, z_end + 0.03, p.z)
            inward = r.x * math.copysign(1, p.x)
            d += r * amount * s * (1.0 if inward > -0.2 else 0.25) * (0.55 + 0.45 * abs(r.y))
        return d
    return disp


def out_robe():
    mb = MB()
    top(mb, 0.99, sleeve=0.935, vgap=vee(1.27, 0.22), disp=wide_sleeve(0.055), tuck=cuff_tuck(4))
    rows = hang(0.99, 0.013, [(0.94, 0.021), (0.86, 0.029), (0.72, 0.039), (0.60, 0.047), (0.52, 0.052), (0.44, 0.057), (0.31, 0.066), (0.16, 0.077), (0.035, 0.085)])
    mb.extend(skirt(rows, t=0.006, cols=18))
    make_obj("out_robe__cloth", mb)
    tr = MB()
    tr.extend(band(0.055, 0.022, -0.004, 0.006, mode="skirt", cols=18, R=lambda az: skirt_r(az, 0.05) + 0.084))
    lapel(tr, [(180, 1.498), (120, 1.495), (75, 1.486), (50, 1.466), (30, 1.40), (13, 1.33), (0, 1.275)], 0.014, w=0.012, n=11)
    lapel(tr, [(-180, 1.498), (-120, 1.495), (-75, 1.486), (-50, 1.466), (-30, 1.40), (-13, 1.33), (0, 1.275)], 0.014, w=0.012, n=11)
    make_obj("out_robe__trim", tr)


def out_vest():
    mb = MB()
    top(mb, 1.00, delt=False, vgap=lambda z: 0.034 + 0.048 * sst(1.26, 1.46, z), off=0.012)
    make_obj("out_vest__cloth", mb)


def out_kimono():
    mb = MB()
    top(mb, 0.99, sleeve=0.955, vgap=vee(1.21, 0.25), disp=wide_sleeve(0.075, z_top=1.33, z_end=0.955), tuck=cuff_tuck(4))
    mb.extend(skirt(hang(0.99, 0.013, [(0.94, 0.019), (0.86, 0.023), (0.72, 0.027), (0.60, 0.031), (0.52, 0.034), (0.44, 0.036), (0.30, 0.039), (0.125, 0.043)]), t=0.006, cols=18))
    lapel(mb, [(180, 1.500), (125, 1.497), (80, 1.488), (52, 1.468), (33, 1.39), (14, 1.30), (0, 1.22), (-10, 1.14)], 0.014, w=0.015, n=15)
    lapel(mb, [(-52, 1.468), (-33, 1.39), (-14, 1.30), (-3, 1.24)], 0.011, w=0.015, n=7)
    make_obj("out_kimono__cloth", mb)
    tr = MB(mode="torso")
    tr.extend(band(1.075, 0.058, 0.004, 0.030, bev=0.008, cols=20))
    tr.extend(superellipsoid((0, Y0 + ray_r(180, 1.075) + 0.045, 1.080), (0.095, 0.030, 0.060), 0.5, 0.5, 12, 6, mode="torso"))
    make_obj("out_kimono__trim", tr)


def out_cloak():
    env = {}

    def E(az):
        k = round(az, 2)
        if k not in env:
            env[k] = max(sup(az, z, arms=True) for z in (1.0, 1.1, 1.2, 1.3, 1.4))
        return env[k]

    rows = [(1.520, 0.00, 0.0), (1.508, 0.20, 0.0), (1.494, 0.45, 0.0), (1.474, 0.70, 0.0), (1.442, 0.88, 0.0), (1.39, 0.97, 0.0), (1.32, 1.0, 0.003), (1.20, 1.0, 0.010), (1.02, 1.0, 0.020), (0.84, 1.0, 0.030), (0.66, 1.0, 0.040),
            (0.48, 1.0, 0.050), (0.32, 1.0, 0.058)]

    def fn(u, v):
        f = v * (len(rows) - 1)
        j = min(int(f), len(rows) - 2)
        z, k, fl = (lerp(rows[j][i], rows[j + 1][i], f - j) for i in range(3))
        a0 = float(np.interp(z, [0.32, 1.2, 1.44, 1.52], [30, 15, 12, 24]))
        az = lerp(a0, 360 - a0, u)
        r = lerp(0.078, E(az) + 0.026, k) + fl + 0.008 * cosd(az * 7) * sst(1.40, 0.8, z)
        return axis_pt(az, r, z)

    mb = grid(fn, 28, len(rows) - 1, mode="cloak").orient_open().solidify(0.010)
    mb.extend(superellipsoid((0, -0.092, 1.455), (0.020, 0.012, 0.020), mode="cloak", nu=8, nv=4))
    make_obj("out_cloak__cloth", mb)


def out_jacket():
    mb = MB()

    def disp(i, p, n):
        o = 0.014
        if is_arm(p):
            o += 0.009 * sst(1.115, 1.10, p.z)
        elif p.z < 1.09:
            o += 0.005
        return n * o

    top(mb, 1.045, sleeve=1.065, vgap=lambda z: 0.026 + 0.055 * sst(1.30, 1.47, z), disp=disp)
    mb.extend(collar(1.462, 1.512, 0.068, 0.088, a0=38, t=0.007, lean=0.004))
    make_obj("out_jacket__cloth", mb)


def out_suit():
    mb = MB()
    g = vee(1.165, 0.30, wmax=0.085)
    top(mb, 0.925, sleeve=0.905, vgap=g, disp=lambda i, p, n: n * 0.014, tuck=cuff_tuck(0))
    for sg in (1, -1):
        lapel(mb, [(sg * 150, 1.497), (sg * 100, 1.492), (sg * 62, 1.474), (sg * 40, 1.40), (sg * 20, 1.29), (sg * 5, 1.19)], 0.015, w=0.019, t=0.005, n=18, taper=lambda s: 0.55 + 0.45 * sin(pi * min(1.0, s * 1.3)) if s > 0.3 else 0.75)
    mb.extend(skirt(hang(0.925, 0.014, [(0.895, 0.019), (0.865, 0.021)]), gap=lambda z: lerp(1.0, 7.0, sst(0.96, 0.865, z)), t=0.005, cols=16))
    make_obj("out_suit__cloth", mb)
    sh = MB()
    shell(sh, BODY, pick((TORSO,), zmin=1.15, cond=lambda c: c.y < 0.0 and abs(c.x) < 0.080), lambda i, p, n: n * 0.006)
    sh.extend(collar(1.468, 1.508, 0.058, 0.064, a0=16, t=0.005))
    make_obj("out_suit__white", sh)
    tie = MB()
    P, N = [], []
    for z in np.linspace(1.452, 1.185, 12):
        q, n = front_hit(0.0, z)
        P.append(q + n * 0.010)
        N.append(n)
    tie.extend(ribbon(P, N, 0.021, 0.005, taper=lambda s: 0.5 + 0.5 * s if s < 0.86 else 0.93 * (1 - (s - 0.86) / 0.14) + 0.05))
    q, n = front_hit(0.0, 1.455)
    tie.extend(superellipsoid(q + n * 0.012, (0.016, 0.010, 0.014), 0.7, 0.7, 8, 4))
    for z in (1.12, 1.05):
        button(tie, 0.012, z, 0.021, r=0.010)
    make_obj("out_suit__trim", tie)


def out_dress():
    mb = MB()
    top(mb, 0.99, delt=False, off=0.010)
    mb.extend(skirt(hang(0.99, 0.010, [(0.95, 0.024), (0.88, 0.044), (0.80, 0.066), (0.70, 0.090), (0.60, 0.110), (0.515, 0.124)]), t=0.006, cols=20, pleat=lambda az, z: 0.010 * cosd(az * 8) * sst(0.98, 0.6, z)))
    make_obj("out_dress__cloth", mb)


# ------------------------------------------------------------------------------------------------------------ extras


def ex_cape():
    env = {}

    def E(az):
        k = round(az, 2)
        if k not in env:
            env[k] = max(sup(az, z, arms=True) for z in (1.0, 1.1, 1.2, 1.3, 1.4))
        return env[k]

    rows = [(1.512, 0.10, 0.0), (1.497, 0.42, 0.0), (1.478, 0.82, 0.0), (1.44, 1.0, 0.0), (1.34, 1.0, 0.004), (1.18, 1.0, 0.012), (1.00, 1.0, 0.022), (0.82, 1.0, 0.032), (0.64, 1.0, 0.042), (0.47, 1.0, 0.052), (0.34, 1.0, 0.058)]

    def fn(u, v):
        f = v * (len(rows) - 1)
        j = min(int(f), len(rows) - 2)
        z, k, fl = (lerp(rows[j][i], rows[j + 1][i], f - j) for i in range(3))
        az = lerp(84, 276, u)
        r = lerp(0.082, E(az) + 0.046, k) + fl + 0.011 * cosd(az * 9) * sst(1.42, 0.9, z)
        return axis_pt(az, r, z)

    mb = grid(fn, 18, len(rows) - 1, mode="drape").orient_open().solidify(0.011)
    for sg in (1, -1):
        P, N = drop_path([((sg * 0.105, 0.060, 1.50), (0, 0.5, 1)), ((sg * 0.110, 0.0, 1.50), (0, 0, 1)), ((sg * 0.106, -0.052, 1.48), (0, -0.5, 1)), ((sg * 0.100, -0.085, 1.43), (0, -1, 0.3))], 0.030, n=10)
        mb.extend(ribbon(P, N, 0.018, 0.006, sink=0.012, mode="torso"))
        mb.extend(superellipsoid(P[-1] + Vector((0, -0.004, -0.004)), (0.022, 0.012, 0.022), mode="torso", nu=8, nv=4))
    make_obj("ex_cape__trim", mb)


def ex_scarf():
    mb = MB()
    prof = [(0.083 + 0.037 * cos(a), 1.488 + 0.031 * sin(a)) for a in np.linspace(0, 2 * pi, 9)[:-1]]
    mb.extend(lathe(prof, 20, centre=(0, 0.010), sy=1.08))
    P = catmull([(0.020, 0.105, 1.495), (0.032, 0.150, 1.44), (0.036, 0.152, 1.30), (0.030, 0.146, 1.16), (0.040, 0.150, 1.02)], 12)
    mb.extend(ribbon(P, Vector((0.1, 1, 0.05)).normalized(), 0.036, 0.008, sink=0.006, mode="drape", taper=lambda s: 0.8 + 0.2 * s))
    P = catmull([(-0.020, 0.105, 1.495), (-0.045, 0.146, 1.45), (-0.060, 0.146, 1.36), (-0.066, 0.142, 1.27)], 8)
    mb.extend(ribbon(P, Vector((-0.15, 1, 0.05)).normalized(), 0.032, 0.008, sink=0.006, mode="drape", taper=lambda s: 0.8 + 0.2 * s))
    make_obj("ex_scarf__trim", mb)


def ex_shoulderpads():
    mb = MB()
    for sg in (1, -1):
        w = {"chest": 0.5, "upperarm_" + ("l" if sg > 0 else "r"): 0.5}
        mb.extend(superellipsoid((sg * 0.214, 0.0, 1.436), (0.100, 0.108, 0.072), 0.8, 1.0, 12, 7, fixed=w, M=Matrix.Rotation(radians(sg * 24), 3, "Y")))
        mb.extend(lathe([(0.100, -0.012), (0.112, -0.012), (0.116, 0.0), (0.112, 0.012), (0.100, 0.012)], 12, sy=1.08, fixed=w).moved(Matrix.Translation((sg * 0.214, 0.0, 1.436)) @ Matrix.Rotation(radians(sg * 24), 4, "Y") @ Matrix.Translation((0, 0, -0.012))))
    make_obj("ex_shoulderpads__trim", mb)


def ex_belt():
    mb = MB(mode="torso")
    mb.extend(band(1.022, 0.023, 0.003, 0.028))
    r = ray_r(0, 1.022) + 0.028
    mb.extend(superellipsoid(axis_pt(0, r, 1.022), (0.030, 0.010, 0.030), 0.45, 0.45, 12, 6, mode="torso"))
    mb.extend(superellipsoid(axis_pt(0, r + 0.008, 1.022), (0.017, 0.006, 0.017), 0.6, 0.6, 8, 4, mode="torso"))
    make_obj("ex_belt__trim", mb)


def ex_sash():
    mb = MB(mode="torso")
    mb.extend(band(lambda az: 1.025 + 0.012 * sind(az), 0.042, 0.003, 0.031, bev=0.012))
    k = axis_pt(52, ray_r(52, 1.03) + 0.040, 1.035)
    mb.extend(superellipsoid(k, (0.034, 0.030, 0.034), 0.8, 0.8, 10, 6, mode="torso"))
    o = Vector((sind(52), -cosd(52), 0))
    for dx, low, w in ((0.012, 0.74, 0.030), (-0.022, 0.80, 0.026)):
        side = Vector((cosd(52), sind(52), 0)) * dx
        P = catmull([k + side, k + side + o * 0.018 + Vector((0, 0, -0.07)), k + side * 1.6 + o * 0.022 + Vector((0, 0, -0.17)), k + side * 2.2 + o * 0.030 + Vector((0, 0, low - k.z))], 9)
        mb.extend(ribbon(P, o, w, 0.007, sink=0.005, mode="skirt", taper=lambda s: 0.7 + 0.3 * s))
    make_obj("ex_sash__trim", mb)


def ex_headband():
    mb = MB(fixed=HEAD_W)
    mb.extend(band(1.688, 0.015, 0.002, 0.016, cols=24, bvh=BVH_HEAD, fixed=HEAD_W))
    k = Vector((0.0, Y0 + ray_r(180, 1.688, BVH_HEAD) + 0.020, 1.688))
    mb.extend(superellipsoid(k, (0.020, 0.014, 0.018), 0.8, 0.8, 8, 4, fixed=HEAD_W))
    for sg, ln in ((1, 1.0), (-1, 0.8)):
        P = catmull([k, k + Vector((sg * 0.018, 0.035, -0.012)), k + Vector((sg * 0.040, 0.075, -0.060)) * ln, k + Vector((sg * 0.052, 0.100, -0.135)) * ln, k + Vector((sg * 0.070, 0.118, -0.210)) * ln], 9)
        mb.extend(ribbon(P, Vector((sg * 0.5, 0.6, 0.6)).normalized(), 0.013, 0.004, sink=0.004, fixed=HEAD_W, taper=lambda s: 0.8 + 0.4 * s))
    make_obj("ex_headband__trim", mb)


def ex_gloves():
    mb = MB()
    shell(mb, BODY, pick((HAND,)) + pick((ARM,), zmax=0.96), lambda i, p, n: n * (0.006 + 0.007 * sst(0.905, 0.925, p.z)))
    make_obj("ex_gloves__dark", mb)


def ex_bandages():
    mb = MB()
    shell(mb, BODY, pick((ARM,), zmin=0.915, zmax=1.105) + pick((HAND,), zmin=0.80, cond=lambda c: c.y > -0.052), lambda i, p, n: n * (0.006 + 0.003 * (0.5 + 0.5 * sin(p.z * 2 * pi / 0.046 + p.y * 30))))
    make_obj("ex_bandages__trim", mb)


def ex_beard():
    mb = MB(fixed=HEAD_W)
    faces = [fi for fi, c in enumerate(HEADS.C) if c.y < 0.035 and c.z < min(1.60, 1.533 + 1.6 * max(0.0, abs(c.x) - 0.034))]

    def disp(i, p, n):
        chin = sst(0.060, 0.0, abs(p.x)) * sst(1.545, 1.505, p.z)
        return n * (0.008 + 0.006 * chin) + Vector((0, -0.010, -0.034)) * chin
    shell(mb, HEADS, faces, disp)
    for sg in (1, -1):
        mb.extend(flock([(sg * 0.002, -0.106, 1.553), (sg * 0.016, -0.104, 1.551), (sg * 0.030, -0.097, 1.544), (sg * 0.040, -0.090, 1.532)], 0.0065, 0.006, rings=6, nhint=(0, -1, 0), flat=0.6, prof=lambda s: (max(0.0, 1 - s ** 2.5) ** 0.7, max(0.0, 1 - s ** 2.5) ** 0.7)))
    make_obj("ex_beard__hair", mb)


def ex_goggles():
    mb = MB(fixed=HEAD_W)
    mb.extend(band(1.712, 0.012, 0.004, 0.026, cols=24, bvh=BVH_HEAD, fixed=HEAD_W))
    for sg in (1, -1):
        c = Vector((sg * 0.038, Y0 - ray_r(sg * 20, 1.712, BVH_HEAD) * cosd(20) - 0.034, 1.714))
        M = Matrix.Translation(c) @ Matrix.Rotation(radians(sg * 14), 4, "Z") @ Matrix.Rotation(radians(78), 4, "X")
        mb.extend(lathe([(0, 0.016), (0.022, 0.016), (0.031, 0.012), (0.033, -0.012), (0, -0.012)], 12, fixed=HEAD_W).moved(M))
    q = Vector((0, Y0 - ray_r(0, 1.712, BVH_HEAD) - 0.034, 1.714))
    mb.extend(superellipsoid(q, (0.014, 0.008, 0.010), 0.7, 0.7, 6, 4, fixed=HEAD_W))
    make_obj("ex_goggles__dark", mb)


def ex_tail():
    w = {"pelvis": 1.0}
    pts = [(0, 0.070, 0.935), (0, 0.160, 0.905), (0, 0.270, 0.830), (0, 0.380, 0.790), (0, 0.470, 0.840), (0, 0.515, 0.940), (0, 0.510, 1.040)]
    mb = flock(pts, 0.058, 0.058, rings=14, sides=8, flat=1.0, nhint=(1, 0, 0), fixed=w, prof=lambda s: ((0.38 + 0.62 * sst(0.0, 0.55, s)) * max(0.0, 1 - s ** 4) ** 0.6, (0.38 + 0.62 * sst(0.0, 0.55, s)) * max(0.0, 1 - s ** 4) ** 0.6))
    make_obj("ex_tail__hair", mb)


def ex_quiver():
    w = {"chest": 1.0}
    mb = MB(fixed=w)
    M = Matrix.Translation((-0.015, 0.168, 1.265)) @ Matrix.Rotation(radians(24), 4, "Y") @ Matrix.Rotation(radians(-6), 4, "X")
    mb.extend(lathe([(0, -0.25), (0.036, -0.25), (0.046, -0.235), (0.052, 0.20), (0.057, 0.205), (0.057, 0.22), (0.047, 0.22), (0.044, 0.19), (0, 0.19)], 10, fixed=w).moved(M))
    for dx, dy, h in ((0.014, 0.008, 0.36), (-0.016, 0.004, 0.33), (0.002, -0.016, 0.345), (-0.004, 0.02, 0.31)):
        mb.extend(lathe([(0, 0.10), (0.005, 0.10), (0.005, h - 0.07), (0.015, h - 0.06), (0.015, h - 0.01), (0.004, h), (0, h)], 5, centre=(dx, dy), fixed=w).moved(M))
    mb.extend(band(lambda az: 1.305 - 0.168 * sind(az) + 0.02 * cosd(az), 0.015, 0.003, 0.024, cols=28, mode="torso", fixed=None))
    make_obj("ex_quiver__dark", mb)


def ex_backpack():
    w = {"chest": 0.7, "spine": 0.3}
    mb = MB(fixed=w)
    mb.extend(superellipsoid((0, 0.190, 1.275), (0.118, 0.072, 0.155), 0.55, 0.6, 14, 8, fixed=w))
    mb.extend(superellipsoid((0, 0.205, 1.385), (0.122, 0.070, 0.060), 0.6, 0.6, 12, 6, fixed=w))
    mb.extend(superellipsoid((0, 0.262, 1.225), (0.075, 0.022, 0.060), 0.5, 0.5, 10, 5, fixed=w))
    for sg in (1, -1):
        P, N = drop_path([((sg * 0.095, 0.130, 1.40), (0, 1, 0.3)), ((sg * 0.105, 0.060, 1.50), (0, 0.5, 1)), ((sg * 0.110, 0.0, 1.50), (0, 0, 1)), ((sg * 0.108, -0.055, 1.48), (0, -0.6, 1)), ((sg * 0.104, -0.100, 1.40), (0, -1, 0.2)),
                          ((sg * 0.110, -0.110, 1.30), (0, -1, 0)), ((sg * 0.125, -0.095, 1.20), (sg * 0.5, -1, 0)), ((sg * 0.145, -0.02, 1.15), (sg * 1, -0.2, 0)), ((sg * 0.125, 0.090, 1.16), (sg * 0.5, 1, 0))], 0.026, n=22, bvh=BVH_TORSO)
        mb.extend(ribbon(P, N, 0.016, 0.006, sink=0.012, mode="torso"))
    make_obj("ex_backpack__dark", mb)


# ------------------------------------------------------------------------------------------------------------ added 2026-12-12: shared helpers
# Everything from here to BUILDERS was added after the first kit. It only adds parts; nothing above changes.


def hang_w(p, z_hi=1.52, z_lo=1.42):
    """Weights for a head part that hangs below the neck: all head above z_hi, the trunk by height (drape) below z_lo."""
    h = sst(z_lo, z_hi, p[2])
    if h >= 0.999:
        return HEAD_W
    out = {"head": h} if h > 0.004 else {}
    for k, v in weights((p[0], p[1], min(p[2], 1.44)), "drape").items():
        out[k] = out.get(k, 0.0) + v * (1 - h)
    out = {k: v for k, v in out.items() if v > 0.004}
    if len(out) > 4:
        out = dict(sorted(out.items(), key=lambda kv: -kv[1])[:4])
    t = sum(out.values())
    return {k: v / t for k, v in out.items()}


def rehang(mb, **kw):
    mb.w = [hang_w(tuple(p), **kw) for p in mb.v]
    return mb


def fixw(mb, w):
    mb.w = [w] * len(mb.v)
    return mb


def polar_grid(azs, zs, rf, holes=None, closed=True, warp=None, fixed=None, mode="body", cap=None):
    """A sheet through radius rf(az, z) from the upright axis. azs ascending degrees (closed: round the back to the first),
    zs ascending. holes(i, j) leaves out the cell azs[i]..azs[i+1] x zs[j]..zs[j+1]; warp(az, z) moves a grid point;
    cap: the height of a point the top row is fanned to."""
    mb = MB(mode, fixed)
    idx = []
    for z in zs:
        row = []
        for az in azs:
            a, zz = warp(az, z) if warp else (az, z)
            row.append(mb.add(axis_pt(a, rf(a, zz), zz)))
        idx.append(row)
    nc = len(azs) if closed else len(azs) - 1
    for j in range(len(zs) - 1):
        for i in range(nc):
            k = (i + 1) % len(azs)
            if holes and holes(i, j):
                continue
            mb.f.append((idx[j][i], idx[j][k], idx[j + 1][k], idx[j + 1][i]))
    if cap is not None:
        mb.fan(idx[-1], mb.add((0, Y0, cap)))
    return mb.compact()


def frame_rings(path, radii, sides=10, up=(0, 0, 1)):
    """Rings round a path, each square to it; radii[i] is r or (half width, half thickness)."""
    rings, prev = [], None
    n = len(path)
    for i, p in enumerate(path):
        T = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        N = prev if prev is not None else Vector(up)
        N = N - T * N.dot(T)
        if N.length < 1e-4:
            N = Vector((1, 0, 0)) - T * T.x
        N.normalize()
        prev = N
        B = T.cross(N)
        rw, rt = radii[i] if isinstance(radii[i], tuple) else (radii[i], radii[i])
        rings.append([p + B * (rw * cos(2 * pi * k / sides)) + N * (rt * sin(2 * pi * k / sides)) for k in range(sides)])
    return rings


def pipe(path, radii, sides=10, fixed=None, mode="body", cap0=True, cap1=True, up=(0, 0, 1)):
    path = [Vector(p) for p in path]
    return tube(frame_rings(path, radii, sides, up), mode=mode, fixed=fixed, cap0=path[0] if cap0 is True else cap0, cap1=path[-1] if cap1 is True else cap1).orient_closed()


def arm_r(sg, z, a, default=0.038):
    """How far the arm's skin is from the arm's centre line at height z, towards angle a (degrees, 0 = +x side outward)."""
    c = Vector((sg * arm_x(z), 0.0, z))
    d = Vector((sg * cosd(a), -sind(a), 0))
    hit = BVH_BODY.ray_cast(c, d, 0.2)
    return hit[3] if hit[0] is not None else default


def arm_hoop(sg, z, h, o_in, o_out, sides=16, fixed=None):
    """A closed hoop round the arm at height z: h half height, o_in to o_out off the skin."""
    mb = MB("body", fixed)
    rs = [max(arm_r(sg, z + dz, 360 * k / sides) for dz in (-h, 0, h)) for k in range(sides)]
    prof = [(o_in, -h), (o_out, -h), (o_out, h), (o_in, h)]
    rings = []
    for o, dz in prof:
        rings.append(mb.ring([Vector((sg * arm_x(z) + sg * (rs[k] + o) * cosd(360 * k / sides), -(rs[k] + o) * sind(360 * k / sides), z + dz)) for k in range(sides)]))
    for i in range(4):
        mb.bridge(rings[i], rings[(i + 1) % 4])
    return mb.orient_closed()


def arm_axis_w(sg, keep):
    """Weights taken on the arm's centre line at a point's height, kept to the named joints."""
    def f(p):
        w = weights((sg * arm_x(p[2]), 0.0, p[2]), "body")
        w = {k: v for k, v in w.items() if k in keep}
        if not w:
            w = {keep[0]: 1.0}
        t = sum(w.values())
        return {k: v / t for k, v in w.items()}
    return f


# ------------------------------------------------------------------------------------------------------------ face sets with expressions
# Six sets x four expressions, each a part face_<set>_<expr>. Thin raised shapes laid on the head from the front, their
# edges turned into the head, at these heights off the skin so layers never fight:
FL = dict(white=0.0008, mouth=0.0008, iris=0.0016, teeth=0.0016, pupil=0.0022, catch=0.0028, line=0.0034)
FEZ, FMZ, FCX = 1.597, 1.538, 0.0375       # eye line, mouth line, eye centre x
EXPRS = ["calm", "angry", "shout", "hurt"]


def fput(mb, x, z, l, bvh=None):
    hit = (bvh or BVH_HEAD).ray_cast(Vector((x, -1.0, z)), Vector((0, 1, 0)))
    if hit[0] is None:
        raise ValueError("a face shape is off the surface at x %.4f z %.4f" % (x, z))
    n = hit[1] if hit[1].y < 0 else -hit[1]
    return mb.add(hit[0] + n * l)


def _dedupe(seq, cyclic=True):
    out = []
    for i in seq:
        if not out or out[-1] != i:
            out.append(i)
    while cyclic and len(out) > 1 and out[0] == out[-1]:
        out.pop()
    return out


def _face_to_viewer(mb, k0, k1):
    """Turn the faces added since k0 round if the top faces k0..k1 look away from the viewer (+y)."""
    tot = 0.0
    for f in mb.f[k0:k1]:
        for i in range(len(f)):
            tot += mb.v[f[i]].cross(mb.v[f[(i + 1) % len(f)]]).y
    if tot > 0:
        mb.f[k0:] = [tuple(reversed(f)) for f in mb.f[k0:]]


def ffill(mb, top, bot, lift, rows=1, bvh=None, sink=-0.004):
    """A raised shape between two outlines (top over bot, both left to right, the same count); ends may meet in a point."""
    n = len(top)
    G = [[None] * n for _ in range(rows + 1)]
    xz = {}
    for i in range(n):
        a, b = top[i], bot[i]
        if hypot(a[0] - b[0], a[1] - b[1]) < 1e-6:
            k = fput(mb, a[0], a[1], lift, bvh)
            xz[k] = a
            for r in range(rows + 1):
                G[r][i] = k
        else:
            for r in range(rows + 1):
                t = r / rows
                q = (lerp(a[0], b[0], t), lerp(a[1], b[1], t))
                k = fput(mb, q[0], q[1], lift, bvh)
                xz[k] = q
                G[r][i] = k
    k0 = len(mb.f)
    for r in range(rows):
        for i in range(n - 1):
            q = _dedupe([G[r][i], G[r][i + 1], G[r + 1][i + 1], G[r + 1][i]])
            if len(q) >= 3:
                mb.f.append(tuple(q))
    k1 = len(mb.f)
    loop = [G[0][i] for i in range(n)] + [G[r][n - 1] for r in range(1, rows + 1)] + [G[rows][i] for i in range(n - 2, -1, -1)] + [G[r][0] for r in range(rows - 1, 0, -1)]
    loop = _dedupe(loop)
    sk = {a: fput(mb, xz[a][0], xz[a][1], sink, bvh) for a in loop}
    for a, b in zip(loop, loop[1:] + loop[:1]):
        mb.f.append((b, a, sk[a], sk[b]))
    _face_to_viewer(mb, k0, k1)


def fpoly(mb, pts, lift, ring=True, bvh=None, sink=-0.004, inner=0.55):
    """A raised star-shaped polygon on the face, fanned from its centre (ring: one more row for a large shape)."""
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    k0 = len(mb.f)
    c = fput(mb, cx, cz, lift, bvh)
    r2 = [fput(mb, x, z, lift, bvh) for x, z in pts]
    if ring:
        r1 = [fput(mb, cx + (x - cx) * inner, cz + (z - cz) * inner, lift, bvh) for x, z in pts]
        mb.fan(r1, c)
        mb.bridge(r2, r1)
    else:
        mb.fan(r2, c)
    k1 = len(mb.f)
    r3 = [fput(mb, x, z, sink, bvh) for x, z in pts]
    mb.bridge(r3, r2)
    _face_to_viewer(mb, k0, k1)


def fstroke(mb, pts, widths, lift, n=None, closed=False, bvh=None, sink=-0.004):
    """A line laid on the face: a flat strip through pts (x, z) with half widths, its two edges turned into the surface.
    n: resample an open line to n segments along a smooth curve; closed: a ring (pts used as given)."""
    if n and not closed:
        P = [(p.x, p.z) for p in catmull([Vector((x, 0, z)) for x, z in pts], n)]
    else:
        P = [tuple(p) for p in pts]
    m = len(P)
    ws = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(widths)), widths) if len(widths) > 1 else [widths[0]] * m
    T, B = [], []
    for i in range(m):
        a, b = (P[i - 1], P[(i + 1) % m]) if closed else (P[max(i - 1, 0)], P[min(i + 1, m - 1)])
        t = Vector((b[0] - a[0], b[1] - a[1]))
        t = t.normalized() if t.length > 1e-9 else Vector((1, 0))
        T.append((P[i][0] - t.y * ws[i], P[i][1] + t.x * ws[i]))
        B.append((P[i][0] + t.y * ws[i], P[i][1] - t.x * ws[i]))
    k0 = len(mb.f)
    ti = [fput(mb, x, z, lift, bvh) for x, z in T]
    bi = [fput(mb, x, z, lift, bvh) for x, z in B]
    segs = m if closed else m - 1
    for i in range(segs):
        j = (i + 1) % m
        mb.f.append((bi[i], bi[j], ti[j], ti[i]))
    k1 = len(mb.f)
    ts = [fput(mb, x, z, sink, bvh) for x, z in T]
    bs = [fput(mb, x, z, sink, bvh) for x, z in B]
    for i in range(segs):
        j = (i + 1) % m
        mb.f.append((ti[i], ti[j], ts[j], ts[i]))
        mb.f.append((bs[i], bs[j], bi[j], bi[i]))
    if not closed:
        mb.f.append((ti[0], ts[0], bs[0], bi[0]))
        mb.f.append((bi[-1], bs[-1], ts[-1], ti[-1]))
    _face_to_viewer(mb, k0, k1)


def hull2(pts):
    P = sorted(set((round(p[0], 7), round(p[1], 7)) for p in pts))
    if len(P) < 3:
        return P

    def cr(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in P:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(P):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def clip2(subj, clip):
    """subj cut to the inside of the convex, counter-clockwise polygon clip (Sutherland-Hodgman)."""
    def ins(p, a, b):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0

    def cut(p, q, a, b):
        den = (p[0] - q[0]) * (a[1] - b[1]) - (p[1] - q[1]) * (a[0] - b[0])
        t = ((p[0] - a[0]) * (a[1] - b[1]) - (p[1] - a[1]) * (a[0] - b[0])) / den
        return (p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]))
    out = list(subj)
    for i in range(len(clip)):
        a, b = clip[i], clip[(i + 1) % len(clip)]
        src, out = out, []
        if not src:
            break
        s = src[-1]
        for e in src:
            if ins(e, a, b):
                if not ins(s, a, b):
                    out.append(cut(s, e, a, b))
                out.append(e)
            elif ins(s, a, b):
                out.append(cut(s, e, a, b))
            s = e
    res = []
    for p in out:
        if not res or hypot(p[0] - res[-1][0], p[1] - res[-1][1]) > 0.0006:
            res.append(p)
    while len(res) > 2 and hypot(res[0][0] - res[-1][0], res[0][1] - res[-1][1]) < 0.0006:
        res.pop()
    return res


def ellipse2(c, rx, rz, n, e=2.4):
    return [(c[0] + rx * spow(cos(2 * pi * k / n), 2 / e), c[1] + rz * spow(sin(2 * pi * k / n), 2 / e)) for k in range(n)]


# per set: eye half width w; upper and lower lid as (u, dz) from the inner corner (u 0) to the outer (u 1); iris (half
# width, half height, x out, z); pupil size; catch-lights (x, z, half width, half height, in iris radii); lash half widths
# along the lid; flick past the outer corner; lower lid line (from u, half width); brows (x out from the eye centre, z)
# at inner, middle, outer and their half widths; mouths by expression.
FACE_SETS = {
    "soft": dict(w=0.0190, up=[(0, -0.003), (0.12, 0.0095), (0.36, 0.0180), (0.62, 0.0200), (0.86, 0.0140), (1, 0.0005)],
                 lo=[(0, -0.003), (0.22, -0.0105), (0.50, -0.0150), (0.80, -0.0115), (1, 0.0005)],
                 iris=(0.0126, 0.0168, 0.0, -0.0015), pupil=0.46, catch=[(-0.40, 0.42, 0.36, 0.30), (0.42, -0.52, 0.18, 0.15)],
                 lash=[0.0006, 0.0024, 0.0031, 0.0029, 0.0013], flick=(0.0045, 0.0030), lower=(0.45, 0.0006),
                 brow=[(-0.019, 0.0355), (0.000, 0.0440), (0.021, 0.0395)], browW=[0.0013, 0.0017, 0.0006],
                 mouth=dict(calm=("line", 0.0085, 0.0018, 0.0011), angry=("line", 0.0072, -0.0030, 0.0014),
                            shout=("open", 0.016, 0.0045, 0.003, 0.021, 0.75, 0.0032, 0.0, 0.0, 6), hurt=("open", 0.020, 0.003, 0.0075, 0.0125, 0.30, 0.0026, 0.0024, 0.0, 6))),
    "sharp": dict(w=0.0215, up=[(0, -0.0015), (0.10, 0.0070), (0.45, 0.0105), (0.80, 0.0125), (0.93, 0.0100), (1, 0.0030)],
                  lo=[(0, -0.0015), (0.30, -0.0072), (0.65, -0.0078), (1, 0.0030)],
                  iris=(0.0102, 0.0128, 0.0005, 0.0), pupil=0.48, catch=[(-0.38, 0.35, 0.30, 0.26)],
                  lash=[0.0008, 0.0028, 0.0034, 0.0034, 0.0020], flick=(0.0060, 0.0028), lower=(0.55, 0.0006),
                  brow=[(-0.0175, 0.0255), (0.002, 0.0305), (0.0235, 0.0355)], browW=[0.0021, 0.0018, 0.0006],
                  mouth=dict(calm=("line", 0.0085, 0.0, 0.0011), angry=("line", 0.0075, -0.0028, 0.0014),
                             shout=("open", 0.016, 0.0045, 0.003, 0.020, 0.75, 0.0032, 0.0, 0.0, 6), hurt=("open", 0.020, 0.003, 0.0075, 0.0125, 0.30, 0.0026, 0.0024, 0.0, 6))),
    "fierce": dict(w=0.0200, up=[(0, -0.0035), (0.15, 0.0015), (0.50, 0.0080), (0.82, 0.0095), (1, 0.0025)],
                   lo=[(0, -0.0035), (0.35, -0.0072), (0.72, -0.0068), (1, 0.0025)],
                   iris=(0.0078, 0.0090, 0.0010, -0.0005), pupil=0.50, catch=[(-0.35, 0.35, 0.35, 0.30)],
                   lash=[0.0012, 0.0030, 0.0036, 0.0034, 0.0020], flick=(0.0045, 0.0018), lower=(0.40, 0.0007),
                   brow=[(-0.0140, 0.0185), (0.004, 0.0270), (0.0245, 0.0330)], browW=[0.0040, 0.0036, 0.0016],
                   mouth=dict(calm=("line", 0.0125, -0.0018, 0.0015), angry=("teeth", 0.020, 0.004, 0.004, 0.011, 0.4, 0.0, 6),
                              shout=("open", 0.020, 0.005, 0.004, 0.024, 0.75, 0.0036, 0.0030, 0.0, 6), hurt=("open", 0.021, 0.003, 0.008, 0.013, 0.30, 0.0028, 0.0026, 0.0, 6))),
    "stern": dict(w=0.0165, up=[(0, -0.0010), (0.18, 0.0065), (0.55, 0.0095), (0.88, 0.0060), (1, 0.0010)],
                  lo=[(0, -0.0010), (0.40, -0.0062), (0.80, -0.0050), (1, 0.0010)],
                  iris=(0.0074, 0.0088, 0.0, 0.0), pupil=0.50, catch=[(-0.35, 0.35, 0.32, 0.28)],
                  lash=[0.0008, 0.0024, 0.0030, 0.0028, 0.0014], flick=(0.0020, 0.0006), lower=(0.35, 0.0006),
                  brow=[(-0.0190, 0.0240), (0.001, 0.0258), (0.0220, 0.0258)], browW=[0.0034, 0.0034, 0.0024],
                  bags=(0.12, 0.82, -0.0058, 0.0006), frown=True,
                  mouth=dict(calm=("line", 0.0160, -0.0006, 0.0014), angry=("line", 0.0140, -0.0035, 0.0017),
                             shout=("open", 0.020, 0.005, 0.004, 0.022, 0.70, 0.0034, 0.0, 0.0, 6), hurt=("open", 0.022, 0.003, 0.008, 0.013, 0.30, 0.0028, 0.0026, 0.0, 7))),
    "calm": dict(w=0.0185, up=[(0, -0.0020), (0.15, 0.0030), (0.50, 0.0058), (0.85, 0.0042), (1, 0.0)],
                 lo=[(0, -0.0020), (0.30, -0.0112), (0.60, -0.0135), (0.85, -0.0090), (1, 0.0)],
                 iris=(0.0112, 0.0145, 0.0, -0.0032), pupil=0.45, catch=[(-0.40, 0.05, 0.30, 0.24)],
                 lash=[0.0008, 0.0026, 0.0032, 0.0030, 0.0014], flick=(0.0030, 0.0005), lower=(0.50, 0.0005),
                 crease=[(0.12, 0.0100), (0.50, 0.0150), (0.88, 0.0105)],
                 brow=[(-0.0180, 0.0405), (0.000, 0.0475), (0.0220, 0.0435)], browW=[0.0012, 0.0015, 0.0006],
                 mouth=dict(calm=("line", 0.0130, 0.0035, 0.0011), angry=("line", 0.0080, -0.0026, 0.0013),
                            shout=("open", 0.015, 0.0045, 0.003, 0.019, 0.75, 0.0030, 0.0, 0.0, 6), hurt=("open", 0.019, 0.003, 0.007, 0.012, 0.30, 0.0025, 0.0023, 0.0, 6))),
    "grin": dict(w=0.0190, up=[(0, -0.0020), (0.15, 0.0115), (0.45, 0.0190), (0.75, 0.0175), (1, 0.0020)],
                 lo=[(0, -0.0020), (0.25, -0.0125), (0.55, -0.0155), (0.85, -0.0100), (1, 0.0020)],
                 iris=(0.0058, 0.0068, 0.0, 0.0), pupil=0.55, catch=[(-0.45, 0.45, 0.35, 0.32)],
                 lash=[0.0006, 0.0022, 0.0028, 0.0028, 0.0014], flick=(0.0045, 0.0040), lower=(0.15, 0.0006),
                 brow=[(-0.0170, 0.0360), (0.002, 0.0420), (0.0235, 0.0480)], browW=[0.0014, 0.0016, 0.0006],
                 mouth=dict(calm=("teeth", 0.046, 0.004, -0.016, 0.040, 0.9, 0.0035, 9), angry=("teeth", 0.032, 0.006, 0.004, 0.016, 0.5, 0.0030, 7),
                            shout=("open", 0.036, 0.006, -0.004, 0.034, 0.8, 0.0060, 0.0050, 0.0040, 8), hurt=("teeth", 0.030, 0.004, 0.006, 0.014, 0.35, 0.0030, 7))),
}
# brow changes by expression: inner, middle and outer height, inner end towards the nose, thickness
BROW_EX = {"calm": (0, 0, 0, 0, 1.0), "angry": (-0.0075, -0.0030, 0.0015, -0.0020, 1.2), "shout": (0.0095, 0.0065, 0.0025, -0.0025, 1.0), "hurt": (0.0105, 0.0035, -0.0035, -0.0020, 1.05)}


def face_eye(F, ex, sg, M, n=8):
    cx = sg * FCX
    w = F["w"]
    uk = np.linspace(0, 1, n + 1)
    X = cx + sg * (-w + 2 * w * uk)
    if ex == "hurt":         # squeezed shut: a ">" bent towards the nose
        pts = [(cx + sg * w * 0.85, FEZ + 0.0085), (cx + sg * w * 0.15, FEZ + 0.0040), (cx - sg * w * 0.55, FEZ + 0.0005), (cx + sg * w * 0.15, FEZ - 0.0030), (cx + sg * w * 0.75, FEZ - 0.0062)]
        fstroke(M["eye"], pts, [0.0009, 0.0024, 0.0029, 0.0024, 0.0009], FL["line"], n=10)
        fstroke(M["dark"], [(cx - sg * w * 0.2, FEZ + 0.0150), (cx + sg * w * 0.3, FEZ + 0.0175), (cx + sg * w * 0.8, FEZ + 0.0140)], [0.0003, 0.0007, 0.0003], FL["line"], n=5)
        return

    def curve(cp):
        c = catmull([Vector((u, dz, 0)) for u, dz in cp], 40)
        return np.interp(uk, [p.x for p in c], [p.y for p in c])
    U, L = curve(F["up"]), curve(F["lo"])
    k_iris = 1.0
    if ex == "angry":
        L2 = L * 0.8 + 0.0012 * np.sin(pi * uk)
        U = L2 + (U - L) * (0.42 + 0.30 * uk)
        L = L2
    elif ex == "shout":
        U = U + 0.0035 * np.sin(pi * uk) ** 0.8
        L = L - 0.0018 * np.sin(pi * uk)
        k_iris = 0.8
    top = [(X[i], FEZ + U[i]) for i in range(n + 1)]
    bot = [(X[i], FEZ + L[i]) for i in range(n + 1)]
    ffill(M["white"], top, bot, FL["white"], rows=3)
    H = hull2(top + bot[-2:0:-1])
    hc = (sum(p[0] for p in H) / len(H), sum(p[1] for p in H) / len(H))
    H = [(hc[0] + (p[0] - hc[0]) * 0.97, hc[1] + (p[1] - hc[1]) * 0.97) for p in H]
    ir, irz, ix, iz = F["iris"]
    ir, irz = ir * k_iris, irz * k_iris
    ic = (cx + sg * ix, FEZ + iz)
    I = clip2(ellipse2(ic, ir, irz, 14), H)
    if len(I) >= 3:
        fpoly(M["iris"], I, FL["iris"])
    Pp = clip2(ellipse2(ic, ir * F["pupil"], irz * F["pupil"], 10), H)
    if len(Pp) >= 3:
        fpoly(M["eye"], Pp, FL["pupil"], ring=False)
    for dx, dz, rx, rz in F["catch"]:
        C = clip2(ellipse2((ic[0] + dx * ir, ic[1] + dz * irz), rx * ir, rz * irz, 7, e=2.0), H)
        if len(C) >= 3:
            fpoly(M["white"], C, FL["catch"], ring=False)
    lw = np.interp(uk, np.linspace(0, 1, len(F["lash"])), F["lash"])
    path = [(X[i], FEZ + U[i] + lw[i] * 0.55) for i in range(n + 1)]
    fl = F["flick"]
    path.append((X[-1] + sg * fl[0], FEZ + U[-1] + fl[1]))
    fstroke(M["eye"], path, list(lw) + [0.0004], FL["line"], n=9)
    u0, lt = F["lower"]
    lp = [(X[i], FEZ + L[i] - lt * 0.5) for i in range(n + 1) if uk[i] >= u0 - 1e-9]
    if len(lp) >= 2:
        fstroke(M["dark"], lp, [lt * 0.3, lt, lt * 0.7], FL["line"], n=5)
    if F.get("crease"):
        cp = [(cx + sg * (-w + 2 * w * u), FEZ + dz + (0.0015 if ex == "shout" else 0.0)) for u, dz in F["crease"]]
        fstroke(M["dark"], cp, [0.0003, 0.0006, 0.0003], FL["line"], n=5)
    if F.get("bags"):
        a, b, dz, th = F["bags"]
        bp = [(X[i], FEZ + L[i] + dz) for i in range(n + 1) if a - 1e-9 <= uk[i] <= b + 1e-9]
        fstroke(M["dark"], bp, [th * 0.3, th, th * 0.3], FL["line"], n=5)


def face_brow(F, ex, sg, M):
    cx = sg * FCX
    d = BROW_EX[ex]
    b = [list(p) for p in F["brow"]]
    b[0][1] += d[0]
    b[1][1] += d[1]
    b[2][1] += d[2]
    b[0][0] += d[3]
    b[1][0] += d[3] * 0.5
    if ex == "hurt":         # worried: the inner end always ends up above the outer end, whatever the set's own slant
        b[0][1] = max(b[0][1], b[2][1] + 0.007)
        b[1][1] = max(b[1][1], (b[0][1] + b[2][1]) / 2 + 0.002)
    fstroke(M["dark"], [(cx + sg * dx, FEZ + dz) for dx, dz in b], [x * d[4] for x in F["browW"]], FL["line"], n=6)


def _mouth_shape(w, a, c, depth, flat, n):
    t = np.linspace(-1, 1, n + 1)
    top = FMZ + a - c * t ** 2
    bot = (FMZ + a - c) - depth * np.clip(1 - t ** 2, 0, 1) ** flat
    return w * t, top, bot


def _zig(t, t0, t1, nt, amp):
    ph = (t - t0) / (t1 - t0) * nt
    return amp * (1 - np.abs(2 * (ph - np.floor(ph)) - 1))


def _outline(M, X, top, bot, th=0.0011):
    poly = [(X[i], top[i]) for i in range(len(X))] + [(X[i], bot[i]) for i in range(len(X) - 2, 0, -1)]
    fstroke(M["dark"], poly, [th], FL["line"], closed=True)


def face_mouth(spec, M):
    kind = spec[0]
    if kind == "line":
        _, w, curve, th = spec
        pts = [(-w, FMZ + curve), (-w * 0.5, FMZ + curve * 0.28), (0, FMZ), (w * 0.5, FMZ + curve * 0.28), (w, FMZ + curve)]
        fstroke(M["dark"], pts, [th * 0.35, th * 0.9, th, th * 0.9, th * 0.35], FL["line"], n=8)
    elif kind == "open":
        _, w, a, c, depth, flat, up, lo, zig, nt = spec
        X, top, bot = _mouth_shape(w, a, c, depth, flat, 12)
        ffill(M["mouth"], list(zip(X, top)), list(zip(X, bot)), FL["mouth"], rows=2)
        tt = np.linspace(-0.80, 0.80, 2 * nt + 1 if zig else 7)
        T = FMZ + a - c * tt ** 2 - 0.0002
        Bm = (FMZ + a - c) - depth * np.clip(1 - tt ** 2, 0, 1) ** flat
        if up:
            Bu = np.maximum(T - up - (_zig(tt, -0.8, 0.8, nt, zig) if zig else 0.0), Bm + 0.0012)
            ffill(M["white"], list(zip(w * tt, T)), list(zip(w * tt, Bu)), FL["teeth"])
        if lo:
            Tl = np.minimum(Bm + 0.0002 + lo + (_zig(tt + 0.8 / nt, -0.8, 0.8, nt, zig) if zig else 0.0), T - 0.0012)
            ffill(M["white"], list(zip(w * tt, Tl)), list(zip(w * tt, Bm + 0.0002)), FL["teeth"])
        _outline(M, X, top, bot)
    elif kind == "teeth":       # clenched or grinning teeth, white all over, with the line where the rows meet
        _, w, a, c, depth, flat, zig, nt = spec
        X, top, bot = _mouth_shape(w, a, c, depth, flat, 16 if zig else 12)
        ffill(M["white"], list(zip(X, top)), list(zip(X, bot)), FL["teeth"], rows=3 if depth > 0.02 else 2)
        tm = np.linspace(-0.88, 0.88, 2 * nt + 1 if zig else 7)
        mid = ((FMZ + a - c * tm ** 2) + ((FMZ + a - c) - depth * np.clip(1 - tm ** 2, 0, 1) ** flat)) / 2
        if zig:
            mid = mid + (_zig(tm, -0.88, 0.88, nt, zig) - zig / 2)
            fstroke(M["dark"], list(zip(w * tm, mid)), [0.0005, 0.0008, 0.0008, 0.0005], FL["line"])
        else:
            fstroke(M["dark"], list(zip(w * tm, mid)), [0.0004, 0.0007, 0.0007, 0.0004], FL["line"], n=8)
            for ts in (-0.55, -0.2, 0.2, 0.55):
                zt = FMZ + a - c * ts ** 2
                zb = (FMZ + a - c) - depth * (1 - ts ** 2) ** flat
                fstroke(M["dark"], [(w * ts, zt - 0.0006), (w * ts * 1.02, (zt + zb) / 2), (w * ts * 1.04, zb + 0.0006)], [0.0003, 0.0004, 0.0003], FL["line"])
        _outline(M, X, top, bot)


def face_set(name):
    F = FACE_SETS[name]

    def build():
        for ex in EXPRS:
            M = {s: MB(fixed=HEAD_W) for s in ("white", "iris", "eye", "dark", "mouth")}
            for sg in (1, -1):
                face_eye(F, ex, sg, M)
                face_brow(F, ex, sg, M)
            if F.get("frown"):
                for s in (1, -1):
                    lift = 0.002 if ex == "angry" else 0.0
                    fstroke(M["dark"], [(s * 0.0048, FEZ + 0.0205 - lift), (s * 0.0036, FEZ + 0.0265), (s * 0.0042, FEZ + 0.0315)], [0.0004, 0.0007, 0.0004], FL["line"], n=4)
            face_mouth(F["mouth"][ex], M)
            for s, mb in M.items():
                if mb.f:
                    make_obj("face_%s_%s__%s" % (name, ex, s), mb)
    build.__name__ = "face_" + name
    return build


FACE_BUILDERS = [face_set(n) for n in FACE_SETS]


# ------------------------------------------------------------------------------------------------------------ signature parts A: headgear

HAT_TILT = Matrix.Translation((0, 0, 1.70)) @ Matrix.Rotation(radians(-7), 4, "X") @ Matrix.Translation((0, 0, -1.70))      # as head_hat


def head_cowboy():
    rx, ry, yc = 0.111, 0.127, 0.008

    def base_r(az):
        return 1.0 / sqrt((sind(az) / rx) ** 2 + (cosd(az) / ry) ** 2)

    def pinch(az, v):
        a = abs(((az + 180) % 360) - 180)
        return 1 - 0.24 * math.exp(-((a - 38) / 20) ** 2) * v ** 2 - 0.05 * v ** 2

    def crease(x, y, f):
        return -0.038 * math.exp(-(x / 0.026) ** 2) * (0.45 + 0.55 * (1 - f)) * (1 - 0.6 * sst(0.06, 0.12, abs(y - yc)) * f)

    mb = MB(fixed=HEAD_W)
    cols = 24
    rows = []
    for v in (0.0, 0.35, 0.7, 1.0):
        z = 1.700 + 0.100 * v
        rows.append(mb.ring([Vector((base_r(360 * k / cols) * pinch(360 * k / cols, v) * sind(360 * k / cols), yc - base_r(360 * k / cols) * pinch(360 * k / cols, v) * cosd(360 * k / cols), z)) for k in range(cols)]))
    for f in (0.72, 0.42, 0.14):
        pts = []
        for k in range(cols):
            az = 360 * k / cols
            r = base_r(az) * pinch(az, 1.0) * f
            x, y = r * sind(az), yc - r * cosd(az)
            pts.append(Vector((x, y, 1.800 + 0.012 * (1 - f * f) + crease(x, y, f))))
        rows.append(mb.ring(pts))
    for a, b in zip(rows, rows[1:]):
        mb.bridge(a, b)
    mb.fan(rows[-1], mb.add((0, yc, 1.812 + crease(0, yc, 0))))
    mb.orient_open(HC).solidify(0.005)

    def brim(u, v):
        az = 360 * u
        r = lerp(base_r(az) * 0.94, 1.0 / sqrt((sind(az) / 0.205) ** 2 + (cosd(az) / 0.238) ** 2), v)
        z = 1.700 + 0.060 * v ** 2.2 * sind(az) ** 2 - 0.012 * v * cosd(az) ** 2
        return Vector((r * sind(az), yc - r * cosd(az), z))
    mb.extend(grid(brim, 32, 4, closed_u=True, fixed=HEAD_W).orient_open((0, yc, 1.90)).solidify(0.005))
    mb.moved(HAT_TILT)
    make_obj("head_cowboy__trim", mb)
    bd = band(1.716, 0.012, -0.003, 0.004, cols=24, fixed=HEAD_W, R=lambda az: base_r(az) * pinch(az, 0.16)).moved(Matrix.Translation((0, yc - Y0, 0)))
    make_obj("head_cowboy__dark", bd.moved(HAT_TILT))


def head_tophat():
    prof = [(0, 1.950), (0.108, 1.950), (0.114, 1.946), (0.113, 1.90), (0.110, 1.82), (0.108, 1.74), (0.110, 1.712), (0.150, 1.703), (0.170, 1.711), (0.174, 1.705), (0.168, 1.697), (0.150, 1.692),
            (0.106, 1.698), (0.06, 1.700), (0, 1.700)]
    mb = lathe(prof, 24, centre=(0, 0.008), sx=1.0, sy=1.13, fixed=HEAD_W)
    for i, p in enumerate(mb.v):         # the brim curls up at the sides
        r = hypot(p.x, (p.y - 0.008) / 1.13)
        if r > 0.12 and p.z < 1.72:
            s = p.x / max(r, 1e-6)
            mb.v[i] = Vector((p.x, p.y, p.z + 0.026 * s * s * ((r - 0.12) / 0.054) ** 2))
    make_obj("head_tophat__dark", mb.moved(HAT_TILT))
    bd = band(1.735, 0.016, -0.003, 0.004, cols=24, fixed=HEAD_W, R=lambda az: 0.1085 / sqrt(sind(az) ** 2 + (cosd(az) / 1.13) ** 2)).moved(Matrix.Translation((0, 0.008 - Y0, 0)))
    make_obj("head_tophat__trim", bd.moved(HAT_TILT))


def head_capgoggles():
    rows = [(1.668, 0.110, 0.126, 0.130), (1.700, 0.111, 0.126, 0.134), (1.735, 0.105, 0.118, 0.130), (1.770, 0.086, 0.096, 0.112), (1.797, 0.052, 0.058, 0.074), (1.811, 0.006, 0.006, 0.012)]
    mb = head_shape(rows, 24).orient_open(HC).solidify(0.006)

    def cap_r(az, z=1.668):
        r = rows[0]
        s, c = sind(az), cosd(az)
        return 1.0 / sqrt((s / r[1]) ** 2 + (c / (r[2] if c > 0 else r[3])) ** 2)

    def peak(u, v):
        az = lerp(-62, 62, u)
        r0 = cap_r(az, 1.680) - 0.003
        reach = 0.072 * max(0.0, cosd(az * 1.35)) ** 0.7 + 0.004
        r = r0 + reach * v
        return Vector((r * sind(az), 0.010 - r * cosd(az), 1.683 - 0.008 * v - 0.003 * v * v))
    mb.extend(grid(peak, 16, 3, fixed=HEAD_W).orient_open((0, 0.0, 1.9)).solidify(0.005))
    make_obj("head_capgoggles__trim", mb)
    dk, wh = MB(fixed=HEAD_W), MB(fixed=HEAD_W)
    dk.extend(band(1.712, 0.010, -0.002, 0.005, cols=24, fixed=HEAD_W, R=lambda az: 1.0 / sqrt((sind(az) / 0.1085) ** 2 + (cosd(az) / (0.122 if cosd(az) > 0 else 0.132)) ** 2)).moved(Matrix.Translation((0, 0.010 - Y0, 0))))
    for sg in (1, -1):
        az = sg * 19
        r = 1.0 / sqrt((sind(az) / 0.1085) ** 2 + (cosd(az) / 0.122) ** 2)
        p = Vector((r * sind(az), 0.010 - r * cosd(az), 1.716))
        nrm = Vector((sind(az), -cosd(az), 0.18)).normalized()
        M = Matrix.Translation(p + nrm * 0.006) @ nrm.to_track_quat("Z", "Y").to_matrix().to_4x4()
        dk.extend(lathe([(0, 0.008), (0.018, 0.008), (0.019, 0.020), (0.027, 0.018), (0.029, -0.006), (0, -0.006)], 12, fixed=HEAD_W).moved(M))
        wh.extend(lathe([(0, 0.013), (0.0182, 0.013), (0.0182, 0.0092), (0, 0.0092)], 12, fixed=HEAD_W).moved(M))
    c = Vector((0, 0.010 - 0.122, 1.716)) + Vector((0, -1, 0.18)).normalized() * 0.010
    dk.extend(superellipsoid(c, (0.012, 0.007, 0.008), 0.7, 0.7, 6, 4, fixed=HEAD_W))
    make_obj("head_capgoggles__dark", dk)
    make_obj("head_capgoggles__white", wh)


HOOD_ROWS = [(1.422, 0.205, 0.132, 0.142), (1.452, 0.168, 0.128, 0.136), (1.495, 0.127, 0.130, 0.132), (1.540, 0.121, 0.144, 0.140), (1.585, 0.126, 0.154, 0.148), (1.630, 0.130, 0.160, 0.154), (1.675, 0.130, 0.158, 0.160),
             (1.715, 0.123, 0.148, 0.162), (1.752, 0.106, 0.126, 0.156), (1.784, 0.079, 0.092, 0.140), (1.806, 0.043, 0.048, 0.104), (1.816, 0.004, 0.004, 0.050)]
HOOD_AZH, HOOD_ZC, HOOD_ZH = 46.0, 1.602, 0.114


def hood_pt(az, z):
    """A point of head_hood's surface (the same rows) at az and height z."""
    rows = HOOD_ROWS
    f = float(np.interp(z, [r[0] for r in rows], range(len(rows))))
    j = min(int(f), len(rows) - 2)
    rx, yf, yb = (lerp(rows[j][k], rows[j + 1][k], f - j) for k in (1, 2, 3))
    s, c = sind(az), cosd(az)
    r = 1.0 / sqrt((s / rx) ** 2 + (c / (yf if c > 0 else yb)) ** 2)
    return Vector((r * s, 0.010 - r * c, z))


def hood_rim(th):
    """The face opening's edge at angle th (0 at the top, 90 at the left cheek)."""
    return hood_pt(HOOD_AZH * sind(th), HOOD_ZC + HOOD_ZH * cosd(th))


def hood_sheet(cols=24):
    """head_hood's sheet (same rows and face opening), with fewer columns."""
    rows = HOOD_ROWS

    def e(az, z):
        a = ((az + 180) % 360) - 180
        return hypot(a / HOOD_AZH, (z - HOOD_ZC) / HOOD_ZH)

    def snap(az, z):
        a = ((az + 180) % 360) - 180
        d = e(az, z)
        if 1e-6 < d < 1.0:
            return a / d, HOOD_ZC + (z - HOOD_ZC) / d
        return az, z
    zs = [r[0] for r in rows]
    return head_shape(rows, cols, inside=lambda u, v: e(360 * u, float(np.interp(v * (len(rows) - 1), range(len(rows)), zs))) < 1.0, snap=snap).orient_open(HC)


def head_wolfhood():
    cl = rehang(hood_sheet(24).solidify(0.005), z_hi=1.50, z_lo=1.43)
    for sg in (1, -1):
        b = hood_pt(sg * 34, 1.770)
        o = (b - HC).normalized()
        path = [b - o * 0.012, b + o * 0.004 + Vector((0, 0.004, 0.030)), b + o * 0.014 + Vector((0, 0.010, 0.064)), b + o * 0.022 + Vector((0, 0.016, 0.094))]
        cl.extend(lock(path, 0.031, 0.011, sides=6, flat=1.0, nhint=(0, -1, 0), prof=lambda s: (max(0.0, 1 - s) ** 0.85, max(0.0, 1 - s) ** 0.6)))
    sn = [Vector((0, -0.070, 1.772)), Vector((0, -0.140, 1.766)), Vector((0, -0.200, 1.753)), Vector((0, -0.245, 1.736)), Vector((0, -0.262, 1.726))]
    cl.extend(flock(sn, 0.064, 0.050, rings=8, sides=10, flat=0.6, nhint=(0, 0, 1), prof=lambda s: (1 - 0.62 * s ** 0.9, 1 - 0.58 * s ** 0.9)))
    make_obj("head_wolfhood__cloth", cl)
    ln = hood_sheet(24)
    N = ln.normals()
    ln.v = [p - Vector(N[i]) * 0.0058 for i, p in enumerate(ln.v)]
    ln.flip()
    rehang(ln, z_hi=1.50, z_lo=1.43)
    for sg in (1, -1):
        b = hood_pt(sg * 34, 1.770)
        o = (b - HC).normalized()
        path = [b + o * 0.004 + Vector((0, -0.007, 0.012)), b + o * 0.010 + Vector((0, -0.004, 0.040)), b + o * 0.017 + Vector((0, 0.002, 0.070))]
        ln.extend(lock(path, 0.018, 0.0035, sides=6, flat=1.0, nhint=(0, -1, 0), prof=lambda s: (max(0.0, 1 - s) ** 0.8, 1.0)))
    ln.extend(superellipsoid((0, -0.262, 1.742), (0.017, 0.012, 0.011), 1.0, 1.0, 8, 5, fixed=HEAD_W))
    for sg in (1, -1):        # slanted eyes on the sides of the snout
        M = Matrix.Rotation(radians(-sg * 30), 3, "Z") @ Matrix.Rotation(radians(sg * 22), 3, "Y")
        ln.extend(superellipsoid((sg * 0.040, -0.150, 1.795), (0.013, 0.007, 0.005), 0.8, 0.8, 8, 4, fixed=HEAD_W, M=M))
    make_obj("head_wolfhood__dark", ln)
    fg = MB(fixed=HEAD_W)
    for k, th in enumerate(range(-90, 91, 18)):
        p = hood_rim(th)
        inward = hood_pt(HOOD_AZH * sind(th) * 0.8, HOOD_ZC + HOOD_ZH * cosd(th) * 0.8)
        d = (inward - p).normalized()
        d = (d + Vector((0, 0, -0.6))).normalized()
        o = (p - HC).normalized()
        L = 0.022 if k % 2 == 0 else 0.016
        fg.extend(lock([p + o * 0.001 - d * 0.004, p + d * L * 0.45 + o * 0.002, p + d * L], 0.0058, 0.0042, sides=4, flat=1.0, nhint=tuple(o), prof=lambda s: (max(0.0, 1 - s) ** 0.8, max(0.0, 1 - s) ** 0.8)))
    make_obj("head_wolfhood__white", fg)


def head_beakhood():
    cl = rehang(hood_sheet(24).solidify(0.008), z_hi=1.50, z_lo=1.43)
    for k in range(20):
        th = 18 * k
        p = hood_rim(th)
        far = hood_pt(HOOD_AZH * sind(th) * 1.45, HOOD_ZC + HOOD_ZH * cosd(th) * 1.45)
        d = (far - p).normalized()
        o = (p - HC).normalized()
        L = 0.050 if k % 2 else 0.040
        cl.extend(lock([p - d * 0.008 + o * 0.003, p + d * L * 0.4 + o * 0.009, p + d * L + o * 0.006], 0.013, 0.0028, sides=4, flat=1.0, nhint=tuple(o),
                       prof=lambda s: ((0.45 + 0.55 * sin(pi * min(1.0, 0.15 + s))) * max(0.0, 1 - s ** 3), 1.0)))
    rehang(cl, z_hi=1.50, z_lo=1.43)
    make_obj("head_beakhood__cloth", cl)
    bk = [Vector((0, -0.088, 1.768)), Vector((0, -0.160, 1.752)), Vector((0, -0.215, 1.722)), Vector((0, -0.250, 1.688)), Vector((0, -0.264, 1.660))]
    make_obj("head_beakhood__dark", flock(bk, 0.044, 0.046, rings=9, sides=8, flat=0.55, nhint=(0, 0, 1), prof=lambda s: (max(0.0, 1 - s) ** 0.8, max(0.0, 1 - s) ** 0.95)))


def plate_r(off, dil=(8, 0.012), zmin=1.503):
    cache = {}

    def raw(a, z):
        k = (round(a, 2), round(z, 4))
        if k not in cache:
            cache[k] = ray_r(a, max(z, zmin), BVH_HEAD)
        return cache[k]

    def rf(az, z):
        return max(raw(az + da, z + dz) for da in (-dil[0], 0, dil[0]) for dz in (-dil[1], 0, dil[1])) + off
    return rf


def mask_round(az, z, zs):
    """Round a face plate's outline: the bottom row rises and the top row drops towards the sides."""
    a = min(1.0, abs(az) / 84)
    z = z + 0.030 * a ** 2 * max(0.0, 1 - (z - zs[0]) / 0.04)
    return z - 0.024 * a ** 2.5 * max(0.0, 1 - (zs[-1] - z) / 0.03)


def head_maskfull():
    azs = [-84, -70, -56, -44, -37, -30, -22, -14, -8, 0, 8, 14, 22, 30, 37, 44, 56, 70, 84]
    zs = [1.500, 1.515, 1.535, 1.555, 1.572, 1.586, 1.594, 1.604, 1.616, 1.632, 1.650, 1.668, 1.685]
    js = zs.index(1.594)

    def holes(i, j):
        return j == js and 8 <= abs(azs[i]) <= 37 and 8 <= abs(azs[i + 1]) <= 37 and azs[i] * azs[i + 1] > 0

    def warp(az, z):
        a = abs(az)
        if 8 <= a <= 37 and z in (1.594, 1.604):
            tilt = 0.0035 * (a - 8) / 29
            if a in (8, 37):
                return az, 1.599 + (0.0007 if z > 1.6 else -0.0007) + tilt
            return az, z + tilt + (0.0012 if z > 1.6 else -0.0008) * sin(pi * (a - 8) / 29)
        return az, mask_round(az, z, zs)
    mb = polar_grid(azs, zs, plate_r(0.010), holes=holes, closed=False, warp=warp, fixed=HEAD_W).orient_open(HC).solidify(0.005)
    make_obj("head_maskfull__white", mb)


def head_masksmile():
    azs = [-84, -68, -52, -40, -28.5, -22, -15.5, -8, 0, 8, 15.5, 22, 28.5, 40, 52, 68, 84]
    zs = [1.505, 1.522, 1.540, 1.558, 1.574, 1.586, 1.597, 1.608, 1.622, 1.640, 1.660, 1.678]
    R, MR = 0.0118, pi / 180 * 0.100

    def holes(i, j):
        return zs[j] in (1.586, 1.597) and {abs(azs[i]), abs(azs[i + 1])} in ({15.5, 22}, {22, 28.5}) and azs[i] * azs[i + 1] > 0

    def warp(az, z):
        a, s = abs(az), math.copysign(1, az)
        if a in (15.5, 22, 28.5) and z in (1.586, 1.597, 1.608) and not (a == 22 and z == 1.597):
            dx, dz = (a - 22) * MR, z - 1.597
            d = hypot(dx, dz)
            return s * (22 + dx / d * R / MR), 1.597 + dz / d * R
        return az, mask_round(az, z, zs)
    sheet = polar_grid(azs, zs, plate_r(0.010), holes=holes, closed=False, warp=warp, fixed=HEAD_W).orient_open(HC)
    bvh = bvh_of(sheet.v, sheet.f)
    make_obj("head_masksmile__white", sheet.solidify(0.005))
    dk = MB(fixed=HEAD_W)
    t = np.linspace(-1, 1, 15)
    w = 0.040
    top = [(w * x, 1.541 + 0.014 * x * x) for x in t]
    bot = [(w * x, 1.555 - 0.025 * (1 - x * x) ** 0.85) for x in t]
    ffill(dk, top, bot, 0.0008, rows=2, bvh=bvh, sink=-0.003)
    for sg in (1, -1):
        cx = sg * 22 * MR
        fstroke(dk, [(cx - sg * 0.012, 1.580), (cx, 1.5755), (cx + sg * 0.012, 1.580)], [0.0006, 0.0013, 0.0006], 0.0008, n=6, bvh=bvh, sink=-0.003)
        fstroke(dk, [(cx - sg * 0.011, 1.617), (cx + sg * 0.002, 1.6215), (cx + sg * 0.013, 1.617)], [0.0006, 0.0015, 0.0006], 0.0008, n=6, bvh=bvh, sink=-0.003)
    make_obj("head_masksmile__dark", dk)


def wrap_rf(off=0.010):
    cache = {}

    def raw(a, z):
        k = (round(a % 360, 2), round(z, 4))
        if k not in cache:
            r = ray_r(a, z, BVH_HEAD) if z >= 1.497 else 0.0
            if z <= 1.535:
                r = max(r, ray_r(a, z, BVH_TORSO))
            e = abs(((a + 180) % 360) - 180)        # the ears are not in the head surface the rays meet
            r = max(r, 0.106 * sst(66, 86, e) * sst(132, 112, e) * sst(1.545, 1.562, z) * sst(1.642, 1.626, z))
            cache[k] = r
        return cache[k]

    def env(az, z):
        return max(raw(az + da, z + dz) for da in (-6, 0, 6) for dz in (0.0, 0.012, 0.024, 0.036)) + off

    def rf(az, z):       # above 1.712 the wrap closes over the crown as a round dome
        if z > 1.712:
            return env(az, 1.712) * sqrt(max(0.0, 1 - ((z - 1.712) / 0.057) ** 2))
        return env(az, z)
    return rf


def head_wrap():
    azs = [0, 10, 20, 30, 40, 52, 66, 82, 100, 120, 140, 160, 180, 200, 220, 240, 260, 278, 294, 308, 320, 330, 340, 350]
    zs = [1.470, 1.500, 1.530, 1.558, 1.578, 1.590, 1.606, 1.622, 1.650, 1.680, 1.706, 1.728, 1.746, 1.760]
    js = zs.index(1.590)
    rf = wrap_rf()

    def slit(a):
        a = ((a + 180) % 360) - 180
        return abs(a) <= 40

    def holes(i, j):
        return j == js and slit(azs[i]) and slit(azs[(i + 1) % len(azs)]) and not (azs[i] == 40)

    def warp(az, z):
        a = abs(((az + 180) % 360) - 180)
        if z in (1.590, 1.606) and a <= 40:
            if a == 40:
                return az, 1.598 + (0.0007 if z > 1.6 else -0.0007)
            return az, z + (0.0015 if z > 1.6 else -0.0005) * cosd(a * 2.2)
        return az, z
    mb = polar_grid(azs, zs, rf, holes=holes, closed=True, warp=warp, fixed=HEAD_W, cap=1.769).orient_open(HC).solidify(0.004)
    for zc, h, tilt, ph in ((1.648, 0.016, 0.010, 0), (1.694, 0.016, -0.010, 40), (1.566, 0.012, 0.005, 200), (1.510, 0.020, -0.012, 40)):
        zf = (lambda zc, tilt, ph: (lambda az: zc + tilt * sind(az + ph)))(zc, tilt, ph)
        mb.extend(band(zf, h, -0.004, 0.005, cols=20, fixed=HEAD_W, bev=0.004, R=(lambda zf: (lambda az: rf(az, zf(az)) + 0.001))(zf)))
    k = axis_pt(180, rf(180, 1.630) + 0.008, 1.630)
    mb.extend(superellipsoid(k, (0.024, 0.016, 0.019), 0.8, 0.8, 8, 5, fixed=HEAD_W))
    for sg, L in ((1, 1.0), (-1, 0.8)):
        P = catmull([k, k + Vector((sg * 0.014, 0.020, -0.035)), k + Vector((sg * 0.030, 0.030, -0.110)) * 1.0, k + Vector((sg * 0.045, 0.036, -0.190 * L))], 9)
        mb.extend(rehang(ribbon(P, Vector((sg * 0.2, 1, 0.15)).normalized(), 0.016, 0.004, sink=0.004, fixed=HEAD_W, taper=lambda s: 1.0 - 0.3 * s), z_hi=1.52, z_lo=1.44))
    make_obj("head_wrap__cloth", mb)


def head_visor():
    rows = [(1.470, 0.098, 0.106, 0.110), (1.500, 0.106, 0.120, 0.118), (1.545, 0.112, 0.130, 0.124), (1.590, 0.116, 0.134, 0.128), (1.640, 0.118, 0.134, 0.132), (1.690, 0.115, 0.129, 0.132), (1.735, 0.104, 0.116, 0.123),
            (1.772, 0.082, 0.092, 0.101), (1.800, 0.050, 0.056, 0.063), (1.814, 0.006, 0.006, 0.008)]
    mb = head_shape(rows, 28).orient_open(HC).solidify(0.008)

    def hr(az, z):
        f = float(np.interp(z, [r[0] for r in rows], range(len(rows))))
        j = min(int(f), len(rows) - 2)
        rx, yf, yb = (lerp(rows[j][k], rows[j + 1][k], f - j) for k in (1, 2, 3))
        return 1.0 / sqrt((sind(az) / rx) ** 2 + (cosd(az) / (yf if cosd(az) > 0 else yb)) ** 2)
    for sg in (1, -1):
        M = Matrix.Translation((sg * (hr(90, 1.60) - 0.002), 0.010, 1.600)) @ Matrix.Rotation(radians(sg * 90), 4, "Y")
        mb.extend(lathe([(0, 0.016), (0.026, 0.016), (0.034, 0.008), (0.036, -0.004), (0, -0.004)], 14, fixed=HEAD_W).moved(M))
    make_obj("head_visor__metal", mb)

    def visor(u, v):
        az = lerp(-104, 104, u)
        z = lerp(1.574, 1.628, v)
        r = hr(az, z) + 0.008 + 0.010 * cosd(az * 0.8) ** 2 * sin(pi * v) ** 0.5
        return Vector((r * sind(az), 0.010 - r * cosd(az), z))
    make_obj("head_visor__trim", grid(visor, 24, 3, fixed=HEAD_W).orient_open(HC).solidify(0.010))


def veil_rf(zlo):
    """Each column of the veil hangs on the convex hull of the face, neck and chest seen from the side, down to zlo(az)."""
    hull = {}

    def column(az):
        k = round(az, 3)
        if k not in hull:
            pts = []
            for z in np.arange(1.62, zlo(az) - 0.02, -0.005):
                r = ray_r(az, z, BVH_HEAD) if z >= 1.497 else 0.0
                if z <= 1.535:
                    r = max(r, ray_r(az, z, BVH_TORSO))
                pts.append((z, r + 0.006))
            up = []
            for p in pts:      # upper hull in (z, r): the cloth lies on the outside
                while len(up) >= 2 and ((up[-1][0] - up[-2][0]) * (p[1] - up[-2][1]) - (up[-1][1] - up[-2][1]) * (p[0] - up[-2][0])) <= 0:
                    up.pop()
                up.append(p)
            hull[k] = ([p[0] for p in reversed(up)], [p[1] for p in reversed(up)])
        return hull[k]

    def rf(az, z):
        zz, rr = column(az)
        return float(np.interp(z, zz, rr))
    return rf


def head_veil():
    def top(az):
        a = abs(az)
        return 1.578 - 0.013 * sst(0, 38, a) + 0.010 * sst(56, 84, a)

    def bot(az):
        a = abs(az)
        return lerp(1.335, 1.505, (a / 84) ** 1.5) + 0.010 * cosd(az * 7) * (1 - a / 84)

    rf = veil_rf(bot)

    def fn(u, v):
        az = lerp(-84, 84, u)
        z = lerp(top(az), bot(az), v)
        r = rf(az, z) + 0.004 * sind(180 * v) * (1 - abs(az) / 84)
        if z > 1.405:       # inside head_hood's throat: keep clear of the hood's inner face (9 mm cloth + 4 mm)
            r = min(r, (hood_pt(az, z) - Vector((0, Y0, z))).length - 0.013)
        return axis_pt(az, r, z)
    mb = grid(fn, 18, 10, fixed=HEAD_W).orient_open((0, 0.01, 1.5)).solidify(0.003)
    make_obj("head_veil__cloth", rehang(mb, z_hi=1.50, z_lo=1.42))


def head_crown():
    c, zb = Vector((0, 0.010, 0)), 1.733

    def fn(u, v):
        az = 360 * u
        f = (5 * u) % 1.0
        h = 0.024 + 0.026 * (1 - abs(2 * f - 1)) ** 1.4
        r = 0.060 + 0.007 * v
        return Vector((r * sind(az), c.y - r * cosd(az), zb + h * v))
    mb = grid(fn, 40, 3, closed_u=True, fixed=HEAD_W).orient_open((0, c.y, 1.70)).solidify(0.004)
    mb.extend(band(zb + 0.007, 0.006, -0.003, 0.004, cols=40, fixed=HEAD_W, bev=0.002, R=lambda az: 0.061).moved(Matrix.Translation((0, c.y - Y0, 0))))
    for k in range(5):
        az = 360 * (k + 0.5) / 5
        mb.extend(superellipsoid((0.067 * sind(az), c.y - 0.067 * cosd(az), zb + 0.052), (0.0065, 0.0065, 0.0065), 1.0, 1.0, 8, 4, fixed=HEAD_W))
        mb.extend(superellipsoid((0.065 * sind(az + 36), c.y - 0.065 * cosd(az + 36), zb + 0.008), (0.006, 0.006, 0.006), 0.6, 0.6, 6, 4, fixed=HEAD_W))
    make_obj("head_crown__trim", mb.moved(Matrix.Translation((0, c.y, zb)) @ Matrix.Rotation(radians(-9), 4, "X") @ Matrix.Translation((0, -c.y, -zb))))


def head_hornsbig():
    mb = MB(fixed=HEAD_W)
    for sg in (1, -1):
        b = scalp(sg * 58, 36, -0.018)
        pts = [b, b + Vector((sg * 0.040, 0.000, 0.034)), Vector((sg * 0.140, 0.020, 1.760)), Vector((sg * 0.168, 0.110, 1.800)), Vector((sg * 0.158, 0.210, 1.790)), Vector((sg * 0.128, 0.285, 1.752))]
        mb.extend(flock(pts, 0.034, 0.030, rings=15, sides=10, flat=1.0, prof=lambda s: (max(0.0, 1 - s ** 1.15) * 0.92 + 0.08 * (1 - s), max(0.0, 1 - s ** 1.15) * 0.92 + 0.08 * (1 - s))))
    make_obj("head_hornsbig__dark", mb)


def head_mouthmask():
    mb = MB(fixed=HEAD_W)
    faces = [fi for fi, c in enumerate(HEADS.C) if c.z < 1.566 and c.y < 0.018]
    shell(mb, HEADS, faces, lambda i, p, n: n * (0.008 + 0.004 * sst(0.045, 0.0, abs(p.x)) * sst(1.50, 1.53, p.z)))
    for z, w in ((1.552, 0.030), (1.538, 0.034), (1.524, 0.032)):
        P, N = [], []
        for x in np.linspace(-w, w, 9):
            q, n = front_hit(float(x), z, BVH_HEAD)
            n = n if n.y < 0 else -n
            P.append(q + n * (0.009 + 0.004 * sst(0.045, 0.0, abs(float(x))) * sst(1.50, 1.53, z)))
            N.append(n)
        mb.extend(ribbon(P, N, 0.0028, 0.0035, sink=0.002, fixed=HEAD_W))
    make_obj("head_mouthmask__metal", mb)


# ------------------------------------------------------------------------------------------------------------ signature parts B: hair


def hair_wild():
    mb = hair_cap(off=0.009)
    bangs(mb, [-50, -30, -10, 10, 30, 50], el=22, w=0.026, jag=0.02, sweep=0.006, drop=0.026, tip=0.050, seed=5)
    for az, el, L in ((0, 82, 0.10), (52, 62, 0.11), (-52, 62, 0.11), (140, 68, 0.10), (-140, 68, 0.10)):
        mb.extend(spike(az, el, L, w=0.036, up=0.35, back=0.6))
    for sg in (1, -1):
        mb.extend(slock(sg * 80, 62, sg * 96, 2, w=0.030, t=0.012, tip=0.045, out=0.020, drop=0.030, side=-sg * 0.010))
        mb.extend(slock(sg * 104, 60, sg * 116, -8, w=0.032, t=0.012, tip=0.050, out=0.030, drop=0.034))

    def wild(s):
        w = (0.55 + 0.45 * sst(0.0, 0.2, s)) * max(0.0, 1 - s ** 3) ** 0.6
        return w, 1.0 - 0.5 * s
    for k, az in enumerate((128, 146, 163, 180, 197, 214, 232)):
        a2 = 180 + (az - 180) * 1.55
        zend = 1.15 + 0.035 * ((k * 7) % 3)
        pts = [scalp(lerp(180, az, 0.8), 74, 0.004), scalp(az, 40, 0.015), scalp(az, 4, 0.020)]
        for z, r in ((1.50, 0.140), (1.40, 0.162), (1.29, 0.182), (zend, 0.212)):
            p = axis_pt(a2, r, z)
            p.y = max(p.y, 0.118 + 0.01 * (1.5 - z))
            pts.append(p)
        pts[-1] = pts[-1] + Vector((0.025 * (1 if k % 2 else -1), 0.02, 0.0))
        mb.extend(flock(pts, 0.054, 0.018, rings=10, prof=wild))
    for az in (150, 180, 210):
        pts = [scalp(az, 60, 0.012), scalp(az, 20, 0.024), axis_pt(az, 0.150, 1.52) + Vector((0, 0.02, 0)), axis_pt(180 + (az - 180) * 2.2, 0.225, 1.37) + Vector((0, 0.03, 0))]
        mb.extend(flock(pts, 0.040, 0.015, rings=7, prof=wild))
    make_obj("hair_wild__hair", rehang(mb, z_hi=1.52, z_lo=1.42))


def hair_flame():
    mb = hair_cap(off=0.010)
    rnd = random.Random(23)

    def flame(s):
        w = (0.62 + 0.38 * sin(pi * min(1.0, s * 1.3))) * max(0.0, 1 - s) ** 0.8
        return w, w * 0.8
    for az in (-64, -40, -16, 8, 32, 56, 84, 112, 140, 165, 195, 220, 248, 276):
        a = abs(((az + 180) % 360) - 180)
        e0 = hairline(az) + 4 if a < 90 else 30
        tip_h = 1.83 + 0.04 * (1 - a / 180) + rnd.uniform(-0.02, 0.02)
        k = 0.085 + 0.035 * (a / 180)
        tip = Vector((sind(az) * k, Y0 - cosd(az) * k + 0.030, tip_h))
        p1, p2 = scalp(az, e0, 0.004), scalp(az, min(e0 + 22, 80), 0.014)
        p3 = scalp(az * 0.85, min(e0 + 40, 86), 0.030)
        side = Vector((cosd(az), sind(az), 0)) * (0.016 * rnd.choice((-1, 1)))
        mid = (p3 + tip) / 2 + side
        mb.extend(flock([p1, p2, p3, mid, tip], 0.040, 0.014, rings=9, prof=flame))
    mb.extend(flock([scalp(0, 74, 0.004), scalp(0, 88, 0.02), Vector((0, 0.03, 1.84)), Vector((0.014, 0.045, 1.89)), Vector((-0.004, 0.06, 1.94))], 0.044, 0.015, rings=9, prof=flame))
    sideburns(mb, length=0.045)
    make_obj("hair_flame__hair", mb)


def hair_twinbuns():
    mb = hair_cap()
    bangs(mb, [-48, -28, -8, 12, 32, 52], el=28, w=0.023, jag=0.010, sweep=0.006, drop=0.018)
    for sg in (1, -1):
        c = scalp(sg * 76, 58, 0.030)
        o = (c - HC).normalized()
        e1 = o.cross(Vector((0, 1, 0))).normalized()
        e2 = o.cross(e1).normalized()
        mb.extend(superellipsoid(c, (0.040, 0.040, 0.040), 1.0, 1.0, 12, 7, fixed=HEAD_W))
        for k in range(4):
            a0 = 90 * k
            p = [c + (e1 * cosd(a0 + 60 * s) + e2 * sind(a0 + 60 * s)) * 0.041 * cosd(-15 + 85 * s) + o * 0.041 * sind(-15 + 85 * s) for s in np.linspace(0, 1, 5)]
            mb.extend(lock(p, 0.014, 0.007, fixed=HEAD_W))
        M = Matrix.Translation(scalp(sg * 76, 58, 0.003)) @ o.to_track_quat("Z", "Y").to_matrix().to_4x4()
        mb.extend(lathe([(0, -0.006), (0.026, -0.006), (0.031, 0.0), (0.026, 0.006), (0, 0.006)], 10, fixed=HEAD_W).moved(M))
        for a in (100, 135, 170):
            mb.extend(slock(sg * a, hairline(a) + 6, sg * 80, 52, w=0.032, t=0.010, off0=0.008, off1=0.012, tip=0.010, drop=0.0, prof=lambda s: (0.55 + 0.45 * sin(pi * min(1.0, s * 1.1)), 1.0 - 0.6 * s)))
        pts = [scalp(sg * 62, 58, 0.004), scalp(sg * 72, 28, 0.014), scalp(sg * 78, 2, 0.015), Vector((sg * 0.094, -0.050, 1.545)), Vector((sg * 0.090, -0.058, 1.498))]
        mb.extend(flock(pts, 0.026, 0.012, rings=9, prof=lambda s: ((0.5 + 0.5 * sst(0, 0.2, s)) * max(0.0, 1 - s ** 4) ** 0.7, 1.0 - 0.4 * s)))
    sideburns(mb, length=0.030)
    make_obj("hair_twinbuns__hair", mb)


def hair_longponytail():
    mb = hair_cap()
    swept_back(mb, 60)
    bangs(mb, [-44, -18, 12, 40], el=30, w=0.022, jag=0.012, sweep=0.012, drop=0.018)
    sideburns(mb, length=0.050)
    t0 = scalp(180, 60, 0.006)
    mb.extend(lathe([(0, -0.012), (0.024, -0.012), (0.030, 0.0), (0.024, 0.012), (0, 0.012)], 8, fixed=HEAD_W).moved(Matrix.Translation(t0 + Vector((0, 0.010, 0.010))) @ Matrix.Rotation(radians(-35), 4, "X")))
    for dx, zend, w in ((0.0, 0.985, 0.044), (0.026, 1.06, 0.028), (-0.026, 1.11, 0.028)):
        pts = [t0, t0 + Vector((dx * 0.4, 0.045, 0.032)), Vector((dx, 0.205, 1.748)), Vector((dx * 1.2, 0.236, 1.655)), Vector((dx * 1.3, 0.218, 1.505)), Vector((dx * 1.2, 0.188, 1.36)), Vector((dx, 0.166, 1.22)), Vector((dx * 0.8, 0.155, zend))]
        mb.extend(flock(pts, w, w * 0.8, rings=15, sides=8, flat=0.9, prof=tail_prof))
    make_obj("hair_longponytail__hair", rehang(mb, z_hi=1.60, z_lo=1.46))


def hair_lump():
    mb = MB(fixed=HEAD_W)
    rnd = random.Random(31)
    for el, n in ((86, 1), (68, 6), (50, 9), (32, 10), (14, 9), (-4, 7)):
        for k in range(n):
            az = 360 * k / n + rnd.uniform(-9, 9) + el * 0.7
            a = abs(((az + 180) % 360) - 180)
            if el < hairline(az) + 6 or (el < 20 and a < 75):
                continue
            r = rnd.uniform(0.022, 0.036) * (0.8 if el < 10 else 1.0)
            o = (scalp(az, el, 0.01) - HC).normalized()
            c = scalp(az, el, -r * 0.42)
            mb.extend(superellipsoid(c, (r, r * 0.95, r * 0.72), 1.0, 1.0, 9, 5, fixed=HEAD_W, M=o.to_track_quat("Z", "Y").to_matrix()))
    for az, L in ((-40, 0.020), (14, 0.028), (52, 0.018)):
        el = hairline(az) + 3
        p = scalp(az, el, 0.002)
        mb.extend(superellipsoid(p + Vector((0, 0, -L * 0.45)), (0.010, 0.0065, L), 1.0, 1.0, 8, 6, fixed=HEAD_W, M=Matrix.Rotation(radians(-12), 3, "X")))
    make_obj("hair_lump__skin", mb)


# ------------------------------------------------------------------------------------------------------------ signature parts C: body


def ex_poncho():
    env = {}

    def E(az):
        k = round(az, 2)
        if k not in env:
            env[k] = max(sup(az, z, arms=True) for z in (1.0, 1.1, 1.2, 1.3, 1.4))
        return env[k]
    rows = [(1.508, 0.00, 0.0), (1.496, 0.22, 0.0), (1.478, 0.52, 0.0), (1.452, 0.80, 0.0), (1.410, 0.95, 0.004), (1.350, 1.0, 0.014), (1.250, 1.0, 0.032), (1.150, 1.0, 0.052), (1.060, 1.0, 0.070), (0.960, 1.0, 0.086)]

    def hem(az):         # longer at the front and back, a point at each
        return 1.075 - 0.095 * abs(cosd(az)) ** 2.2

    def at(az, z):
        f = float(np.interp(z, [r[0] for r in reversed(rows)], [len(rows) - 1 - i for i in range(len(rows))]))
        j = min(int(f), len(rows) - 2)
        k, fl = lerp(rows[j][1], rows[j + 1][1], f - j), lerp(rows[j][2], rows[j + 1][2], f - j)
        return axis_pt(az, lerp(0.078, E(az) + 0.032, k) + fl + 0.008 * cosd(az * 6) * sst(1.40, 1.05, z), z)

    def fn(u, v):
        az = 360 * u
        return at(az, lerp(rows[0][0], hem(az), v))
    mb = grid(fn, 28, 10, closed_u=True, mode="cloak").orient_open().solidify(0.008)
    make_obj("ex_poncho__cloth", mb)
    tr = MB(mode="cloak")
    tr.extend(band(lambda az: hem(az) + 0.012, 0.012, -0.004, 0.006, cols=28, mode="cloak", R=lambda az: (at(az, hem(az) + 0.012) - Vector((0, Y0, hem(az) + 0.012))).length))
    P, N = [], []
    for k in range(49):
        az = 360 * k / 48
        z = hem(az) + 0.052 + (0.014 if k % 2 else -0.014)
        p = at(az, z)
        n = Vector((sind(az), -cosd(az), 0.25)).normalized()
        P.append(p + n * 0.003)
        N.append(n)
    tr.extend(ribbon(P, N, 0.0045, 0.003, sink=0.004, mode="cloak"))
    tr.extend(band(1.497, 0.007, -0.004, 0.006, cols=18, mode="cloak", R=lambda az: 0.081 + 0.004))
    make_obj("ex_poncho__trim", tr)


def ex_mawashi():
    mb = MB(mode="torso")
    mb.extend(band(0.930, 0.058, 0.004, 0.046, cols=28, bev=0.014))
    q = axis_pt(180, ray_r(180, 0.95) + 0.062, 0.950)
    mb.extend(superellipsoid(q, (0.060, 0.030, 0.050), 0.7, 0.7, 12, 6, mode="torso"))
    for dz in (-0.03, 0.03):
        mb.extend(superellipsoid(q + Vector((0, 0.012, dz)), (0.034, 0.018, 0.020), 0.8, 0.8, 8, 5, mode="torso"))
    fl = skirt([(0.925, 0.032), (0.880, 0.038), (0.800, 0.046), (0.725, 0.052)], cols=8, az_from=-26, az_to=26, t=0.008)
    mb.extend(fl)
    pth = [Vector((0, -0.088, 0.905)), Vector((0, -0.058, 0.858)), Vector((0, -0.002, 0.828)), Vector((0, 0.064, 0.852)), Vector((0, 0.108, 0.905))]
    st = pipe(catmull(pth, 10), [(0.050 * (1 - 0.45 * sin(pi * s)), 0.011) for s in np.linspace(0, 1, 11)], sides=8, mode="skirt", up=(0, 0, 1))
    st.w = [("skirt", tuple(BVH_TORSO.find_nearest(p)[0]), 0.0) for p in st.v]
    mb.extend(st)
    make_obj("ex_mawashi__cloth", mb)


def ex_furcollar():
    rnd = random.Random(41)
    cols, sides = 36, 10
    bumps = [rnd.uniform(-1, 1) for _ in range(cols * sides)]
    mb = MB()
    rings = []
    for i in range(cols):
        az = 360 * i / cols
        a = abs(((az + 180) % 360) - 180)
        R = lerp(0.098, 0.125, sst(30, 90, a)) - 0.012 * sst(120, 180, a)
        zc = lerp(1.440, 1.476, sst(10, 80, a))
        c = Vector((R * sind(az), 0.006 - R * cosd(az), zc))
        o = Vector((sind(az), -cosd(az), 0))
        ring = []
        for k in range(sides):
            ph = 2 * pi * k / sides
            rr = 0.044 * (1 + 0.16 * bumps[i * sides + k]) * (1 + 0.10 * sin(ph * 3 + az * 0.21))
            ring.append(c + o * (rr * 1.15 * cos(ph) + 0.006) + Vector((0, 0, rr * sin(ph) + 0.004)))
        rings.append(mb.ring(ring))
    for i in range(cols):
        mb.bridge(rings[i], rings[(i + 1) % cols])
    mb.w = [weights((p.x, p.y, min(p.z, 1.44)), "body") for p in mb.v]
    make_obj("ex_furcollar__trim", mb.orient_closed())


def ex_pipes():
    w = {"chest": 0.7, "spine": 0.3}
    mb = MB(fixed=w)
    mb.extend(superellipsoid((0, 0.150, 1.235), (0.105, 0.060, 0.100), 0.5, 0.55, 14, 8, fixed=w))
    for dx, ztop, lean in ((-0.058, 1.80, -0.02), (0.0, 1.88, 0.0), (0.058, 1.80, 0.02)):
        path = [Vector((dx, 0.160, 1.30)), Vector((dx, 0.168, 1.50)), Vector((dx + lean * 0.5, 0.185, 1.66)), Vector((dx + lean, 0.215, ztop))]
        P = catmull(path, 10)
        r = [0.016] * 9 + [0.019, 0.023]
        mb.extend(pipe(P, r, sides=10, fixed=w, cap1=P[-1] + (P[-1] - P[-2]).normalized() * -0.012))
        for z in (1.42, 1.62):
            q = catmull(path, 40)
            p = min(q, key=lambda v: abs(v.z - z))
            mb.extend(lathe([(0, -0.008), (0.021, -0.008), (0.023, 0.0), (0.021, 0.008), (0, 0.008)], 10, centre=(p.x, p.y), fixed=w).moved(Matrix.Translation((0, 0, p.z))))
    mb.extend(superellipsoid((0, 0.168, 1.42), (0.075, 0.010, 0.010), 0.4, 0.4, 8, 4, fixed=w))
    for sg in (1, -1):
        P, N = drop_path([((sg * 0.095, 0.130, 1.40), (0, 1, 0.3)), ((sg * 0.105, 0.060, 1.50), (0, 0.5, 1)), ((sg * 0.110, 0.0, 1.50), (0, 0, 1)), ((sg * 0.108, -0.055, 1.48), (0, -0.6, 1)), ((sg * 0.104, -0.100, 1.40), (0, -1, 0.2)),
                          ((sg * 0.110, -0.110, 1.30), (0, -1, 0)), ((sg * 0.125, -0.095, 1.20), (sg * 0.5, -1, 0)), ((sg * 0.145, -0.02, 1.15), (sg * 1, -0.2, 0)), ((sg * 0.120, 0.090, 1.16), (sg * 0.5, 1, 0))], 0.026, n=20, bvh=BVH_TORSO)
        mb.extend(ribbon(P, N, 0.014, 0.005, sink=0.012, mode="torso"))
    make_obj("ex_pipes__metal", mb)


def ex_missilepod():
    w = {"chest": 0.75, "upperarm_r": 0.25}
    mt, dk = MB(fixed=w), MB(fixed=w)
    c = Vector((-0.192, 0.004, 1.565))
    M = Matrix.Rotation(radians(-6), 3, "Y")
    mt.extend(superellipsoid(c, (0.060, 0.086, 0.052), 0.3, 0.3, 14, 8, fixed=w, M=M))
    mt.extend(superellipsoid((-0.180, 0.010, 1.490), (0.026, 0.030, 0.034), 0.5, 0.5, 8, 5, fixed=w))
    mt.extend(superellipsoid((-0.192, 0.004, 1.620), (0.040, 0.050, 0.006), 0.4, 0.4, 8, 4, fixed=w, M=M))
    Rx = Matrix.Rotation(radians(90), 4, "X")
    for dx in (-0.026, 0.026):
        for dz in (-0.022, 0.022):
            p = Vector((c.x + dx, c.y - 0.086, c.z + dz))
            mt.extend(lathe([(0.0155, 0.014), (0.023, 0.014), (0.024, 0.004), (0.022, -0.006), (0.0155, -0.006)], 12, fixed=w).moved(Matrix.Translation(p) @ Rx))
            dk.extend(lathe([(0, 0.004), (0.0158, 0.004), (0.0158, -0.004), (0, -0.004)], 12, fixed=w).moved(Matrix.Translation(p) @ Rx))
    make_obj("ex_missilepod__metal", mt)
    make_obj("ex_missilepod__dark", dk)


def ex_longscarf():
    mb = MB()
    prof = [(0.083 + 0.037 * cos(a), 1.488 + 0.031 * sin(a)) for a in np.linspace(0, 2 * pi, 9)[:-1]]
    mb.extend(lathe(prof, 20, centre=(0, 0.010), sy=1.08))
    for sg, ph in ((1, 0.0), (-1, 1.3)):
        ctrl = [(sg * 0.022, 0.108, 1.492), (sg * 0.034, 0.148, 1.44), (sg * 0.044, 0.162, 1.30), (sg * 0.050, 0.160, 1.12), (sg * 0.058, 0.168, 0.94), (sg * 0.066, 0.178, 0.76), (sg * 0.074, 0.188, 0.60), (sg * 0.080, 0.196, 0.48)]
        P = catmull([Vector(p) + Vector((0.008 * sin(ph + i * 1.4), 0.006 * sin(ph + i * 1.1), 0)) * (i / 7) for i, p in enumerate(ctrl)], 22)
        mb.extend(ribbon(P, Vector((sg * 0.12, 1, 0.04)).normalized(), 0.034, 0.007, sink=0.006, mode="drape", taper=lambda s: 0.85 + 0.15 * s if s < 0.95 else 1.0 - (s - 0.95) * 6))
    make_obj("ex_longscarf__trim", mb)


def ex_gauntlet():
    sg = -1
    wf = arm_axis_w(sg, ["forearm_r", "hand_r"])
    tr, mt = MB(), MB()
    zs = [1.108, 1.085, 1.040, 0.980, 0.925, 0.890, 0.872]
    rads = [(0.058, 0.062), (0.064, 0.068), (0.060, 0.064), (0.056, 0.060), (0.052, 0.057), (0.050, 0.055), (0.046, 0.050)]
    rings = [[Vector((sg * arm_x(z) + rw * cos(2 * pi * k / 14), -0.002 - rt * sin(2 * pi * k / 14), z)) for k in range(14)] for z, (rw, rt) in zip(zs, rads)]
    inner = [[Vector((sg * arm_x(zs[0] - 0.012) + rads[0][0] * 0.82 * cos(2 * pi * k / 14), -0.002 - rads[0][1] * 0.82 * sin(2 * pi * k / 14), zs[0] - 0.012)) for k in range(14)]]
    tr.extend(tube(inner + rings, cap0=Vector((sg * arm_x(1.09), -0.002, 1.09)), cap1=Vector((sg * arm_x(0.866), -0.004, 0.866))).orient_closed())
    hc = Vector((sg * (arm_x(0.785) + 0.004), -0.012, 0.786))
    tr.extend(superellipsoid(hc, (0.040, 0.066, 0.100), 0.55, 0.6, 14, 8))
    tips = [p for p in BV if p.x < -0.15 and p.z < 0.87]
    tt = min(tips, key=lambda p: p.y)
    base = Vector((sg * arm_x(0.84) + 0.012, -0.050, 0.842))
    tr.extend(lock([base, (base + tt) / 2 + Vector((0, -0.010, 0)), tt + Vector((0.002, -0.012, -0.006))], 0.026, 0.022, sides=8, flat=1.0, fixed=None, mode="body", nhint=(1, 0, 0), prof=lambda s: (0.9 - 0.25 * s, 0.9 - 0.25 * s)))
    for z, h in ((1.066, 0.016), (1.004, 0.016), (0.942, 0.016)):
        k = (z - 0.92) / 0.18
        rw, rt = lerp(0.053, 0.062, k) + 0.004, lerp(0.058, 0.066, k) + 0.004
        bands = [[Vector((sg * arm_x(zz) + (rw + o) * cos(2 * pi * j / 14), -0.002 - (rt + o) * sin(2 * pi * j / 14), zz)) for j in range(14)] for o, zz in ((-0.006, z - h), (0.0, z - h), (0.004, z + h * 0.2), (0.0, z + h), (-0.006, z + h))]
        mt.extend(tube(bands, cap0=Vector((sg * arm_x(z - h), -0.002, z - h)), cap1=Vector((sg * arm_x(z + h), -0.002, z + h))).orient_closed())
    for i in range(4):
        mt.extend(superellipsoid((hc.x + sg * 0.034, hc.y + (i - 1.5) * 0.024, 0.722), (0.012, 0.011, 0.014), 0.5, 0.5, 8, 5))
    mt.extend(superellipsoid((hc.x + sg * 0.040, hc.y, 0.790), (0.010, 0.050, 0.064), 0.45, 0.5, 10, 6))
    mt.extend(superellipsoid((sg * arm_x(1.10), 0.062, 1.105), (0.034, 0.014, 0.036), 0.6, 0.6, 10, 6))
    for mb in (tr, mt):
        mb.w = [wf(tuple(p)) for p in mb.v]
    make_obj("ex_gauntlet__trim", tr)
    make_obj("ex_gauntlet__metal", mt)


def ex_highcollar():
    a0, z0, z1, r0, r1 = 40, 1.442, 1.612, 0.080, 0.122

    def fn(u, v):
        az = lerp(a0, 360 - a0, u)
        r = lerp(r0, r1, v ** 1.2) * (1.0 + 0.10 * max(0.0, -cosd(az)))
        return Vector((r * sind(az), 0.012 - r * cosd(az), lerp(z0, z1, v) + 0.010 * max(0.0, -cosd(az)) * v))
    cl = fixw(grid(fn, 22, 3).orient_open((0, 0.012, 1.52)).solidify(0.006), {"chest": 1.0})
    make_obj("ex_highcollar__cloth", cl)
    tr = MB(fixed={"chest": 1.0})
    P = [fn(u, 1.0) for u in np.linspace(0, 1, 23)]
    N = [Vector((p.x, p.y - 0.012, 0.25)).normalized() for p in P]
    tr.extend(ribbon(P, N, 0.007, 0.004, sink=0.007, fixed={"chest": 1.0}))
    for u in (0.0, 1.0):
        P = [fn(u, v) for v in np.linspace(0.08, 0.98, 8)]
        az = lerp(a0, 360 - a0, u)
        nrm = Vector((sind(az), -cosd(az), 0)).normalized()
        tr.extend(ribbon(P, nrm, 0.005, 0.004, sink=0.007, fixed={"chest": 1.0}))
    make_obj("ex_highcollar__trim", tr)


def ex_armguards():
    dk, tr = MB(), MB()
    shell(dk, BODY, pick((ARM,), zmin=0.92, zmax=1.095), lambda i, p, n: n * (0.010 + 0.004 * sst(0.94, 1.0, p.z) * sst(1.09, 1.03, p.z)))
    for sg in (1, -1):
        for z in (1.050, 0.955):
            h = arm_hoop(sg, z, 0.008, 0.008, 0.018)
            h.w = [weights((sg * arm_x(p.z), 0.0, p.z), "body") for p in h.v]
            tr.extend(h)
    make_obj("ex_armguards__dark", dk)
    make_obj("ex_armguards__trim", tr)


# ------------------------------------------------------------------------------------------------------------ signature parts D: outfits


def out_bodysuit():
    mb = MB()
    faces = pick((TORSO,), zmin=0.975) + pick((DELT,)) + pick((ARM,), zmin=0.905) + pick((NECK,), zmax=1.528)
    shell(mb, BODY, faces, lambda i, p, n: n * 0.006, tuck=cuff_tuck(0), thin=True)
    make_obj("out_bodysuit__cloth", mb)
    tr = MB()
    for sg in (1, -1):
        lapel(tr, [(sg * 44, 1.445), (sg * 26, 1.33), (sg * 15, 1.18), (sg * 11, 1.02)], 0.0062, w=0.0024, t=0.0018, n=9)
        lapel(tr, [(sg * 136, 1.445), (sg * 155, 1.30), (sg * 166, 1.12), (sg * 170, 1.02)], 0.0062, w=0.0024, t=0.0018, n=9)
        P, N = drop_path([((sg * (arm_x(z) + 0.06), 0.0, z), (sg, 0, 0.0 if z < 1.36 else 0.8)) for z in (1.43, 1.32, 1.18, 1.04, 0.93)], 0.0062, n=10)
        tr.extend(ribbon(P, N, 0.0024, 0.0018, sink=0.003))
        ring = [Vector((sg * arm_x(0.912) + sg * (arm_r(sg, 0.912, a) + 0.0062) * cosd(a), -(arm_r(sg, 0.912, a) + 0.0062) * sind(a), 0.912)) for a in range(0, 390, 30)]
        tr.extend(ribbon(ring, [Vector((sg * cosd(a), -sind(a), 0)) for a in range(0, 390, 30)], 0.0030, 0.0018, sink=0.003))
    nr = [Vector((0.050 * sind(a), 0.008 - 0.050 * cosd(a), 1.522)) for a in range(0, 390, 30)]
    tr.extend(ribbon(nr, [Vector((sind(a), -cosd(a), 0)) for a in range(0, 390, 30)], 0.0035, 0.0018, sink=0.003))
    make_obj("out_bodysuit__trim", tr)


def out_tailcoat():
    mb = MB()
    g = vee(1.165, 0.30, wmax=0.085)
    top(mb, 0.975, sleeve=0.905, vgap=g, disp=lambda i, p, n: n * 0.014, tuck=cuff_tuck(0))
    rows = [(1.012, 0.011), (0.975, 0.016), (0.93, 0.021), (0.84, 0.027), (0.72, 0.034), (0.60, 0.040), (0.47, 0.045)]
    for sgn in (1, -1):
        def fn(u, v, sgn=sgn):
            f = v * (len(rows) - 1)
            j = min(int(f), len(rows) - 2)
            z, fl = lerp(rows[j][0], rows[j + 1][0], f - j), lerp(rows[j][1], rows[j + 1][1], f - j)
            a0 = lerp(104, 150, sst(0.97, 0.47, z))
            az = lerp(a0, 177.5, u) if sgn > 0 else lerp(360 - a0, 182.5, u)
            return axis_pt(az, skirt_r(az, z) + fl, z)
        tl = grid(fn, 5, len(rows) - 1, mode="skirt")
        tl.w = [("skirt", tuple(BVH_TORSO.find_nearest(p)[0]), round(p.x, 4)) for p in tl.v]
        mb.extend(tl.orient_open().solidify(0.006))
    make_obj("out_tailcoat__cloth", mb)
    tr = MB()
    for sg in (1, -1):
        lapel(tr, [(sg * 150, 1.497), (sg * 100, 1.492), (sg * 62, 1.474), (sg * 40, 1.40), (sg * 20, 1.29), (sg * 5, 1.19)], 0.015, w=0.020, t=0.005, n=12, taper=lambda s: 0.55 + 0.45 * sin(pi * min(1.0, s * 1.3)) if s > 0.3 else 0.75)
        for z in (1.125, 1.035):
            button(tr, sg * 0.038, z, 0.017, r=0.009)
    make_obj("out_tailcoat__trim", tr)
    sh = MB()
    shell(sh, BODY, pick((TORSO,), zmin=1.15, cond=lambda c: c.y < 0.0 and abs(c.x) < 0.080), lambda i, p, n: n * 0.006)
    sh.extend(collar(1.468, 1.508, 0.058, 0.064, a0=16, t=0.005))
    make_obj("out_tailcoat__white", sh)


SIG_BUILDERS = [head_cowboy, head_tophat, head_capgoggles, head_wolfhood, head_beakhood, head_maskfull, head_masksmile, head_wrap, head_visor, head_veil, head_crown, head_hornsbig, head_mouthmask,
                hair_wild, hair_flame, hair_twinbuns, hair_longponytail, hair_lump,
                ex_poncho, ex_mawashi, ex_furcollar, ex_pipes, ex_missilepod, ex_longscarf, ex_gauntlet, ex_highcollar, ex_armguards,
                out_bodysuit, out_tailcoat]


BUILDERS = [part_body, part_head, part_face, part_pants, part_boots,
            hair_short, hair_spiky, hair_long, hair_ponytail, hair_bun, hair_topknot, hair_bob, hair_braid, hair_mohawk,
            head_hood, head_hat, head_widehat, head_mask, head_helmet, head_horns,
            out_gi, out_coat, out_armor, out_robe, out_vest, out_kimono, out_cloak, out_jacket, out_suit, out_dress,
            ex_cape, ex_scarf, ex_shoulderpads, ex_belt, ex_sash, ex_headband, ex_gloves, ex_bandages, ex_beard, ex_goggles, ex_tail, ex_quiver, ex_backpack] + FACE_BUILDERS + SIG_BUILDERS
FIRST_PARTS = ["body", "head", "face", "legs_pants", "legs_boots", "hair_short", "hair_spiky", "hair_long", "hair_ponytail", "hair_bun", "hair_topknot", "hair_bob", "hair_braid", "hair_mohawk",
               "head_hood", "head_hat", "head_widehat", "head_mask", "head_helmet", "head_horns", "out_gi", "out_coat", "out_armor", "out_robe", "out_vest", "out_kimono", "out_cloak", "out_jacket",
               "out_suit", "out_dress", "ex_cape", "ex_scarf", "ex_shoulderpads", "ex_belt", "ex_sash", "ex_headband", "ex_gloves", "ex_bandages", "ex_beard", "ex_goggles", "ex_tail", "ex_quiver", "ex_backpack"]

# ------------------------------------------------------------------------------------------------------------ checks and export


def inside_out(me):
    """How many closed pieces of a mesh have their faces turned inwards (a closed piece must enclose a positive volume)."""
    bm = bmesh.new()
    bm.from_mesh(me)
    seen, bad = set(), 0
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        stack, isle = [f0], []
        seen.add(f0.index)
        while stack:
            f = stack.pop()
            isle.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        if all(len(e.link_faces) == 2 for f in isle for e in f.edges):
            vol = 0.0
            for f in isle:
                vs = [v.co for v in f.verts]
                for i in range(1, len(vs) - 1):
                    vol += vs[0].dot(vs[i].cross(vs[i + 1]))
            bad += vol < 0
    bm.free()
    return bad


def check():
    print("\n== bones (name, head, parent)")
    for b in RIG.data.bones:
        up = (b.tail_local - b.head_local).normalized()
        print("  %-11s head (%+.3f, %+.3f, %+.3f)  parent %-10s length %.3f up %.3f connect %s" % (b.name, *b.head_local, b.parent.name if b.parent else "-", b.length, up.z, b.use_connect))
        M = b.matrix_local.to_3x3()
        assert abs(M[0][0] - 1) < 1e-5 and abs(M[2][1] - 1) < 1e-5 and abs(M[1][2] + 1) < 1e-5, "bone %s is not straight up with roll 0" % b.name
    assert [b.name for b in RIG.data.bones] and set(b.name for b in RIG.data.bones) == set(BONE_NAMES) and len(RIG.data.bones) == 17
    print("\n== meshes (triangles, material, most joints on a point, weight sum min..max, open edges, modifiers)")
    per_part, bad = {}, []
    for name in sorted(PARTS):
        ob = PARTS[name]
        me = ob.data
        tris = sum(len(p.vertices) - 2 for p in me.polygons)
        nb, lo, hi = 0, 9, 0
        for v in me.vertices:
            ws = [g.weight for g in v.groups if g.weight > 0]
            nb, lo, hi = max(nb, len(ws)), min(lo, sum(ws)), max(hi, sum(ws))
        ec = {}
        for p in me.polygons:
            for k in p.edge_keys:
                ec[k] = ec.get(k, 0) + 1
        opn = sum(1 for c in ec.values() if c == 1)
        mods = [m.type for m in ob.modifiers]
        inward = inside_out(me)
        part = name.split("__")[0]
        per_part[part] = per_part.get(part, 0) + tris
        print("  %-24s %5d  %-6s joints %d  sum %.4f..%.4f  open edges %3d  inside-out pieces %d  %s%s" % (name, tris, me.materials[0].name, nb, lo, hi, opn, inward, mods, "" if me.shape_keys is None else " SHAPE KEYS"))
        if nb > 4 or lo < 0.999 or hi > 1.001 or mods != ["ARMATURE"] or len(me.materials) != 1 or me.materials[0].name != name.split("__")[1] or inward or me.shape_keys is not None or ob.parent != RIG:
            bad.append(name)
    core = sum(per_part.get(k, 0) for k in ("body", "head", "face"))
    print("\n== parts (triangles per part name)")

    def flag(k, n):
        if k.startswith("face_"):
            return "  OVER 1200" if n >= 1200 else ""
        if k not in ("body", "head", "face") and n >= 3000:
            return "  OVER 3000"
        if k not in FIRST_PARTS and not k.startswith("face_") and not 300 <= n <= 2500:
            return "  (outside 300..2500)"
        return ""
    for k in sorted(per_part):
        print("  %-20s %5d%s%s" % (k, per_part[k], "" if k in FIRST_PARTS else "  new", flag(k, per_part[k])))
    print("  body + head + face = %d (limit 9000)" % core)
    fs = [v for k, v in per_part.items() if k.startswith("face_")]
    if fs:
        print("  face sets: %d parts, %d to %d triangles (limit 1200 each)" % (len(fs), min(fs), max(fs)))
    newp = [k for k in per_part if k not in FIRST_PARTS and not k.startswith("face_")]
    print("  signature parts: %d, %d triangles in all" % (len(newp), sum(per_part[k] for k in newp)))
    missing = [k for k in FIRST_PARTS if k not in per_part]
    if missing and not argval("--only"):
        print("  MISSING first-kit parts: " + ", ".join(missing))
        bad.append("missing parts")
    if any(v >= 1200 for v in fs):
        bad.append("face over 1200")
    print("  part names: " + ", ".join(sorted(per_part)))
    zs = [v.co.z for v in PARTS["head__skin"].data.vertices]
    bz = [v.co.z for v in PARTS["body__skin"].data.vertices]
    print("  skull top %.4f  chin %.4f  soles %.4f" % (max(zs), min(zs), min(bz)))
    if bad:
        print("  FAILED: " + ", ".join(bad))
    return not bad and core < 9000 and all(v < 3000 for k, v in per_part.items() if k not in ("body", "head", "face"))


def read_glb(path):
    with open(path, "rb") as fh:
        fh.seek(12)
        n = struct.unpack("<I", fh.read(4))[0]
        fh.read(4)
        return json.loads(fh.read(n))


def export():
    for o in bpy.context.scene.objects:
        o.select_set(o == RIG or o.name in PARTS)
    bpy.context.view_layer.objects.active = RIG
    known = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    wanted = dict(filepath=OUT_GLB, export_format="GLB", export_apply=False, export_yup=True, use_selection=True, export_skins=True, export_animations=False, export_morph=False,
                  export_materials="EXPORT", export_normals=True, export_texcoords=False, export_tangents=False, export_cameras=False, export_lights=False, export_all_influences=False,
                  export_def_bones=False, export_rest_position_armature=True)
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})
    report_glb(OUT_GLB)


def report_glb(path):
    gl = read_glb(path)
    nodes = gl["nodes"]
    print("\n== %s (%.0f kB)" % (os.path.basename(path), os.path.getsize(path) / 1024))
    print("  skins: %d  joints: %s" % (len(gl.get("skins", [])), [nodes[j]["name"] for j in gl["skins"][0]["joints"]] if gl.get("skins") else "-"))
    rest = [nodes[j].get("rotation", [0, 0, 0, 1]) for j in gl["skins"][0]["joints"]] if gl.get("skins") else []
    print("  every joint rests unrotated: %s" % all(abs(abs(q[3]) - 1) < 1e-5 for q in rest))
    for j in (gl["skins"][0]["joints"] if gl.get("skins") else []):
        nd = nodes[j]
        if nd["name"] in ("pelvis", "head", "upperarm_l", "hand_l", "thigh_l", "foot_l"):
            print("    %-11s local translation %s" % (nd["name"], [round(t, 3) for t in nd.get("translation", [0, 0, 0])]))
    js = set(gl["skins"][0]["joints"]) if gl.get("skins") else set()
    print("  other nodes: %s" % [nd["name"] for i, nd in enumerate(nodes) if "mesh" not in nd and i not in js])
    mats = [m["name"] for m in gl.get("materials", [])]
    print("  materials: %s" % mats)
    ok, split = True, 0
    for nd in nodes:
        if "mesh" in nd:
            mesh = gl["meshes"][nd["mesh"]]
            prims = mesh["primitives"]
            at = prims[0]["attributes"]
            has = "JOINTS_0" in at and "WEIGHTS_0" in at and "skin" in nd
            extra = [k for k in at if k not in ("POSITION", "NORMAL", "JOINTS_0", "WEIGHTS_0")]
            ok &= has and len(prims) == 1
            nv = gl["accessors"][at["POSITION"]]["count"]
            src = len(PARTS[nd["name"]].data.vertices) if nd["name"] in PARTS else nv
            split += nv - src
            print("  node %-24s mesh %-24s prims %d  material %-6s skin %s  JOINTS_0 %s  WEIGHTS_0 %s  points %5d (%+d split)  %s" % (nd["name"], mesh["name"], len(prims), mats[prims[0]["material"]], "skin" in nd, "JOINTS_0" in at, "WEIGHTS_0" in at, nv, nv - src, extra or ""))
    print("  every mesh skinned with one primitive: %s   points split by the export (split normals): %d   images: %d  textures: %d" % (ok, split, len(gl.get("images", [])), len(gl.get("textures", []))))
    mb_ = os.path.getsize(path) / 1024 / 1024
    print("  file size %.2f MB (limit 5)%s   meshes %d" % (mb_, "  OVER 5 MB" if mb_ >= 5 else "", sum(1 for nd in nodes if "mesh" in nd)))


# ------------------------------------------------------------------------------------------------------------ pictures

AX3 = {"x": Vector((1, 0, 0)), "y": Vector((0, 0, 1)), "z": Vector((0, -1, 0))}      # a three.js axis, in Blender
POSE_A = {"upperarm_r": [("x", -90)], "upperarm_l": [("z", 80)], "forearm_l": [("x", -100)], "thigh_r": [("x", -70)], "shin_r": [("x", 90)]}
POSE_B = {"spine": [("x", 30), ("y", 45)], "head": [("y", 40)], "upperarm_l": [("x", -40)], "forearm_l": [("x", -100)], "upperarm_r": [("x", -40)], "forearm_r": [("x", -100)], "thigh_l": [("x", -35)], "shin_l": [("x", 50)]}
VIEWS = {"front": (0, -1, 0), "back": (0, 1, 0), "left": (1, 0, 0), "right": (-1, 0, 0), "f34": (0.64, -0.77, 0.12), "b34": (-0.64, 0.77, 0.15), "f34r": (-0.64, -0.77, 0.12), "top34": (0.5, -0.7, 0.55), "b34l": (0.64, 0.77, 0.15),
         "low34": (0.6, -0.75, -0.3)}


def set_pose(pose=None):
    """pose: {joint: [(axis, degrees), ...]} in three.js axes, first turn outermost, the way the game sets bone.rotation."""
    pose = pose or {}
    for pb in RIG.pose.bones:
        R = Matrix.Identity(3)
        for axis, deg in pose.get(pb.name, []):
            R = R @ Matrix.Rotation(radians(deg), 3, AX3[axis])
        B = pb.bone.matrix_local.to_3x3()
        pb.matrix_basis = (B.inverted() @ R @ B).to_4x4()
    bpy.context.view_layer.update()


def flat_mat(name, col):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    e = m.node_tree.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = col
    o = m.node_tree.nodes.new("ShaderNodeOutputMaterial")
    m.node_tree.links.new(e.outputs[0], o.inputs[0])
    return m


def setup_render():
    """The pictures only: two flat tones and an ink hull pushed out along the normals, the way the game draws, with
    back faces culled so a wrong-way face shows as a hole."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes["Background"]
    bg2 = nt.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = (0.03, 0.03, 0.03, 1)
    bg2.inputs[0].default_value = (0.52, 0.56, 0.62, 1)
    lp = nt.nodes.new("ShaderNodeLightPath")
    mx = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
    nt.links.new(bg.outputs[0], mx.inputs[1])
    nt.links.new(bg2.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes["World Output"].inputs[0])
    sc.world = w
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.clip_start, cam.data.clip_end = 0.1, 30
    sc.collection.objects.link(cam)
    sc.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.14
    sun.data.angle = radians(1)
    sun.data.use_shadow = False
    sc.collection.objects.link(sun)
    sun.parent = cam
    sun.rotation_euler = (radians(42), radians(-38), 0)
    ink = flat_mat("ink", (0.02, 0.02, 0.03, 1))
    ink.use_backface_culling = True
    for slot, m in MATS.items():
        col = tuple(m.diffuse_color)
        nt = m.node_tree
        nt.nodes.clear()
        d = nt.nodes.new("ShaderNodeBsdfDiffuse")
        d.inputs[0].default_value = (1, 1, 1, 1)
        s2 = nt.nodes.new("ShaderNodeShaderToRGB")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "CONSTANT"
        ramp.color_ramp.elements[0].color = (0.50, 0.48, 0.60, 1)
        ramp.color_ramp.elements[1].position = 0.20
        ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
        mix = nt.nodes.new("ShaderNodeMixRGB")
        mix.blend_type = "MULTIPLY"
        mix.inputs[0].default_value = 1.0
        mix.inputs[2].default_value = col
        e = nt.nodes.new("ShaderNodeEmission")
        o = nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(d.outputs[0], s2.inputs[0])
        nt.links.new(s2.outputs[0], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], mix.inputs[1])
        nt.links.new(mix.outputs[0], e.inputs[0])
        nt.links.new(e.outputs[0], o.inputs[0])
        m.use_backface_culling = True
    for name, ob in PARTS.items():
        if name.startswith("face__") or name.startswith("face_"):
            continue
        ob.data.materials.append(ink)
        md = ob.modifiers.new("ink", "SOLIDIFY")
        md.thickness = 0.004
        md.offset = 1.0
        md.use_flip_normals = True
        md.use_rim = False
        md.material_offset = 1
    txt = bpy.data.objects.new("label", bpy.data.curves.new("label", "FONT"))
    sc.collection.objects.link(txt)
    txt.data.materials.append(flat_mat("label", (1, 1, 1, 1)))
    txt.parent = cam
    return cam, txt


def render_sheet(fname, panels, cols, size=1100):
    """panels: dict(show=[part names], view, at=(x, y, z), span=metres from top to bottom, pose, label)."""
    sc = bpy.context.scene
    cam, txt = CAM
    rows = (len(panels) + cols - 1) // cols
    pw, ph = size // cols, size // rows
    sheet = np.zeros((ph * rows, pw * cols, 4), dtype=np.float32)
    sheet[..., 3] = 1
    tmp = os.path.join(SHOTS, "_panel.png")
    for k, pn in enumerate(panels):
        show = pn["show"]
        for name, ob in PARTS.items():
            on = name.split("__")[0] in show
            if on != (ob.name in sc.collection.objects):
                (sc.collection.objects.link if on else sc.collection.objects.unlink)(ob)
        set_pose(pn.get("pose"))
        d = Vector(VIEWS[pn.get("view", "front")]).normalized()
        cam.location = Vector(pn.get("at", (0, 0, 0.9))) + d * 6
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        span = pn.get("span", 2.0)
        vis_w, vis_h = span * pw / ph, span
        cam.data.ortho_scale = max(vis_w, vis_h)
        sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = pw, ph, 100
        txt.data.body = pn.get("label", "")
        txt.data.size = vis_h * 0.045 * min(1.0, 1.5 * pw / ph)
        txt.location = (-vis_w / 2 + vis_h * 0.015, vis_h / 2 - vis_h * 0.05, -1.0)
        sc.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(tmp)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(ph, pw, 4)
        bpy.data.images.remove(img)
        r, c = k // cols, k % cols
        sheet[(rows - 1 - r) * ph:(rows - r) * ph, c * pw:(c + 1) * pw] = px
        sheet[(rows - 1 - r) * ph:(rows - r) * ph, c * pw:c * pw + 2, :3] = 0.1
        sheet[(rows - 1 - r) * ph:(rows - 1 - r) * ph + 2, c * pw:(c + 1) * pw, :3] = 0.1
    out = bpy.data.images.new("sheet", pw * cols, ph * rows, alpha=False)
    out.pixels.foreach_set(sheet.ravel())
    out.filepath_raw = os.path.join(SHOTS, fname)
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(out)
    set_pose(None)
    if os.path.exists(tmp):
        os.remove(tmp)
    print("  wrote " + os.path.join(SHOTS, fname))


BASE = ["body", "head", "face"]
LEGS = ["legs_pants", "legs_boots"]
HAIRS = ["hair_short", "hair_spiky", "hair_long", "hair_ponytail", "hair_bun", "hair_topknot", "hair_bob", "hair_braid", "hair_mohawk"]
GEAR = ["head_hood", "head_hat", "head_widehat", "head_mask", "head_helmet", "head_horns"]
OUTFITS = ["out_gi", "out_coat", "out_armor", "out_robe", "out_vest", "out_kimono", "out_cloak", "out_jacket", "out_suit", "out_dress"]
HEROES = [("hood, mask, coat, scarf, gloves", ["head_hood", "head_mask", "out_coat", "ex_scarf", "ex_gloves", "ex_belt"] + LEGS),
          ("helmet, armor, cape, gloves", ["head_helmet", "out_armor", "ex_cape", "ex_gloves"] + LEGS),
          ("topknot, gi, sash, bandages", ["hair_topknot", "out_gi", "ex_sash", "ex_bandages"] + LEGS),
          ("long hair, robe, belt, shoulderpads", ["hair_long", "out_robe", "ex_belt", "ex_shoulderpads", "legs_boots"]),
          ("spiky, jacket, goggles, gloves, belt", ["hair_spiky", "out_jacket", "ex_goggles", "ex_gloves", "ex_belt"] + LEGS),
          ("ponytail, dress, sash, headband", ["hair_ponytail", "out_dress", "ex_sash", "ex_headband", "legs_boots"]),
          ("braid, vest, bandages, quiver, tail", ["hair_braid", "out_vest", "ex_bandages", "ex_quiver", "ex_tail", "ex_belt"] + LEGS),
          ("wide hat, cloak, beard", ["hair_short", "head_widehat", "out_cloak", "ex_beard", "ex_belt"] + LEGS),
          ("bob, suit", ["hair_bob", "out_suit"] + LEGS),
          ("mohawk, bare chest, shoulderpads, backpack", ["hair_mohawk", "ex_shoulderpads", "ex_backpack", "ex_belt", "ex_bandages"] + LEGS),
          ("bun, kimono", ["hair_bun", "out_kimono", "legs_boots"]),
          ("hat over short hair, coat, cape, belt", ["head_hat", "hair_short", "out_coat", "ex_cape", "ex_belt"] + LEGS)]


def sheets():
    have = {n.split("__")[0] for n in PARTS}
    full = dict(at=(0, 0, 0.90), span=1.95)
    tall = full
    if "a" in SHEETS:
        show = BASE + ["hair_short"]
        render_sheet("a_body.png", [dict(show=show, view=v, label="bare body: " + v, **tall) for v in ("front", "left", "back")], 3)
        render_sheet("a_body_close.png", [dict(show=show, view="front", at=(0, 0, 1.60), span=0.5, label="head front"), dict(show=show, view="f34", at=(0, 0, 1.60), span=0.5, label="head 3/4"),
                                          dict(show=show, view="left", at=(0, 0, 1.60), span=0.5, label="head side"), dict(show=BASE, view="f34", at=(0, 0, 1.60), span=0.5, label="head, no hair"),
                                          dict(show=show, view="f34", at=(0, 0, 1.25), span=0.75, label="torso 3/4"), dict(show=show, view="f34", at=(0.2, 0, 0.82), span=0.4, label="left hand"),
                                          dict(show=show, view="f34", at=(0, -0.05, 0.12), span=0.6, label="feet"), dict(show=show + LEGS, view="f34", label="pants + boots", **full),
                                          dict(show=show + LEGS, view="b34", label="pants + boots, back", **full)], 3)
    if "b" in SHEETS:
        hs = [h for h in HAIRS if h in have]
        for tag, view in (("front", "f34"), ("back", "b34l"), ("side", "left")):
            render_sheet("b_hair_%s.png" % tag, [dict(show=BASE + [h], view=view, at=(0, 0.02, 1.52), span=0.78, label=h) for h in hs], 3)
        gs = [g for g in GEAR if g in have]
        pn = []
        for g in gs:
            extra = ["hair_short"] if g in ("head_mask", "head_horns") else []
            pn += [dict(show=BASE + [g] + extra, view="f34", at=(0, 0.0, 1.60), span=0.72, label=g), dict(show=BASE + [g] + extra, view="b34l", at=(0, 0.0, 1.60), span=0.72, label=g + " back")]
        if pn:
            render_sheet("b_headgear.png", pn, 4)
    if "c" in SHEETS:
        for o in OUTFITS:
            if o not in have:
                continue
            show = BASE + ["hair_short", o] + (["legs_boots"] if o == "out_dress" else LEGS)
            pose = dict(at=(0, -0.2, 0.95), span=2.0)
            render_sheet("c_%s.png" % o, [dict(show=show, view="front", label=o + ": front", **tall), dict(show=show, view="left", label="left", **tall), dict(show=show, view="back", label="back", **tall),
                                          dict(show=show, view="front", pose=POSE_A, label="pose A front", **pose), dict(show=show, view="left", pose=POSE_A, label="pose A left", **pose),
                                          dict(show=show, view="f34r", pose=POSE_B, label="pose B", **pose)], 3)
    if "d" in SHEETS:
        for tag, extra in (("bare", []), ("pants", LEGS + ["hair_long"])):
            show = BASE + (["hair_short"] if not extra else []) + extra
            render_sheet("d_pose_%s.png" % tag, [dict(show=show, view="front", pose=POSE_A, at=(0, -0.2, 1.0), span=2.0, label="pose A: arm fwd 90, arm side 80 + elbow 100, thigh 70 + knee 90"),
                                                 dict(show=show, view="left", pose=POSE_A, at=(0, -0.2, 1.0), span=2.0, label="pose A: left side"),
                                                 dict(show=show, view="front", pose=POSE_B, at=(0, -0.2, 1.0), span=2.0, label="pose B: spine fwd 30 + twist 45, head 40, guard"),
                                                 dict(show=show, view="right", pose=POSE_B, at=(0, -0.2, 1.0), span=2.0, label="pose B: right side")], 2)
        show = BASE + ["hair_short"]
        render_sheet("d_pose_close.png", [dict(show=show, view="front", pose=POSE_A, at=(0, -0.1, 1.36), span=0.9, label="pose A shoulders front"), dict(show=show, view="back", pose=POSE_A, at=(0, -0.1, 1.36), span=0.9, label="pose A shoulders back"),
                                          dict(show=show, view="top34", pose=POSE_A, at=(0, -0.1, 1.36), span=0.9, label="pose A from above"), dict(show=show, view="left", pose=POSE_A, at=(0, -0.2, 0.75), span=0.9, label="pose A hip and knee"),
                                          dict(show=show, view="f34", pose=POSE_B, at=(0, -0.1, 1.3), span=0.9, label="pose B torso"), dict(show=show, view="b34", pose=POSE_B, at=(0, -0.1, 1.3), span=0.9, label="pose B back")], 3)
    if "e" in SHEETS:
        show = BASE + ["hair_short"] + LEGS
        up = dict(at=(0, 0, 1.25), span=0.95)
        hd = dict(at=(0, 0.02, 1.60), span=0.62)
        e1 = [("ex_cape", "b34", full), ("ex_cape", "f34", full), ("ex_scarf", "b34", up), ("ex_scarf", "f34", up), ("ex_shoulderpads", "f34", up), ("ex_belt", "f34", dict(at=(0, 0, 1.0), span=0.6)),
              ("ex_sash", "f34", dict(at=(0, 0, 0.95), span=0.7)), ("ex_headband", "b34l", hd), ("ex_headband", "f34", hd)]
        e2 = [("ex_gloves", "f34", dict(at=(0.2, 0, 0.86), span=0.42)), ("ex_bandages", "f34", dict(at=(0.2, 0, 0.98), span=0.5)), ("ex_beard", "f34", hd), ("ex_goggles", "f34", hd), ("ex_tail", "left", dict(at=(0, 0.2, 0.95), span=0.95)),
              ("ex_quiver", "b34", up), ("ex_quiver", "f34", up), ("ex_backpack", "b34", up), ("ex_backpack", "f34", up)]
        for tag, lst in (("1", e1), ("2", e2)):
            pn = [dict(show=show + [n], view=v, label=n, **kw) for n, v, kw in lst if n in have]
            if pn:
                render_sheet("e_extras_%s.png" % tag, pn, 3)
    if "z" in SHEETS:       # close looks at whatever is being worked on: --zoom "part,part;view;x,y,z;span;pose|..."
        pn = []
        for spec in argval("--zoom", "").split("|"):
            if spec:
                parts, view, at, span, pose = (spec.split(";") + ["", "", "", "", ""])[:5]
                pn.append(dict(show=BASE + parts.split(","), view=view or "front", at=tuple(float(v) for v in at.split(",")) if at else (0, 0, 0.9), span=float(span or 1.95), pose={"A": POSE_A, "B": POSE_B}.get(pose), label=parts[:40] + " " + view + " " + pose))
        if pn:
            render_sheet("z_zoom.png", pn, 2 if len(pn) > 1 else 1)
    if "f" in SHEETS:
        for k in range(0, len(HEROES), 4):
            pn = [dict(show=BASE + [p for p in parts if p in have], view="f34", label=lab, **tall) for lab, parts in HEROES[k:k + 4]]
            render_sheet("f_mix_%d.png" % (k // 4 + 1), pn, 2)
        pn = [dict(show=BASE + [p for p in parts if p in have], view="f34r", pose=POSE_B if i % 2 else POSE_A, label=lab, at=(0, -0.2, 0.95), span=2.0) for i, (lab, parts) in enumerate(HEROES[:4])]
        render_sheet("f_mix_posed.png", pn, 2)
    if "g" in SHEETS:
        sheets_faces(have)
    if "h" in SHEETS:
        sheets_sig(have)


NOFACE = ["body", "head"]
NEW_HAIRS = ["hair_wild", "hair_flame", "hair_twinbuns", "hair_longponytail", "hair_lump"]
# what each signature part is shown with, how it is framed (head, hair or body), and what it hides in the game
SIG = [("head_cowboy", ["hair_short"], "head"), ("head_tophat", ["hair_short"], "head"), ("head_capgoggles", ["hair_short"], "head"), ("head_wolfhood", [], "head"),
       ("head_beakhood", [], "head"), ("head_maskfull", ["hair_short"], "head"), ("head_masksmile", ["hair_short"], "head"), ("head_wrap", [], "head"), ("head_visor", [], "head"),
       ("head_veil", ["head_hood"], "head"), ("head_crown", ["hair_short"], "head"), ("head_hornsbig", ["hair_spiky"], "head"), ("head_mouthmask", ["hair_short"], "head"),
       ("hair_wild", ["out_gi"] + LEGS, "hair"), ("hair_flame", ["out_jacket"] + LEGS, "head"), ("hair_twinbuns", ["out_kimono", "legs_boots"], "head"), ("hair_longponytail", ["out_gi"] + LEGS, "hair"),
       ("hair_lump", ["out_vest"] + LEGS, "head"), ("ex_poncho", ["hair_short", "out_gi"] + LEGS, "body"), ("ex_mawashi", ["hair_topknot", "legs_boots"], "body"),
       ("ex_furcollar", ["hair_long", "out_coat"] + LEGS, "body"), ("ex_pipes", ["hair_short", "out_jacket"] + LEGS, "body"), ("ex_missilepod", ["hair_short", "out_armor"] + LEGS, "body"),
       ("ex_longscarf", ["hair_spiky", "out_gi"] + LEGS, "body"), ("ex_gauntlet", ["hair_short", "out_jacket"] + LEGS, "body"), ("ex_highcollar", ["hair_short", "out_coat"] + LEGS, "body"),
       ("ex_armguards", ["hair_topknot", "out_gi"] + LEGS, "body"), ("out_bodysuit", ["hair_ponytail"] + LEGS, "body"), ("out_tailcoat", ["hair_short"] + LEGS, "body")]
HIDES_FACE = {"head_visor"}


def sheets_faces(have):
    sets = [s for s in FACE_SETS if "face_%s_calm" % s in have]
    close = dict(at=(0, -0.05, 1.605), span=0.25)
    for s in sets:
        pn = []
        for e in EXPRS:
            fp = "face_%s_%s" % (s, e)
            if fp not in have:
                continue
            pn += [dict(show=NOFACE + [fp], view="front", label=fp, **close), dict(show=NOFACE + [fp, "hair_short"], view="front", label="with hair", **close),
                   dict(show=NOFACE + [fp], view="f34", label="3/4", **close), dict(show=NOFACE + [fp, "hair_short"], view="f34", label="3/4 with hair", **close)]
        render_sheet("g_face_%s.png" % s, pn, 4, size=1600)
    pn = [dict(show=NOFACE + ["face_%s_%s" % (s, e), "hair_short"], view="front", label="%s %s" % (s, e), **close) for e in EXPRS for s in sets]
    if pn:
        render_sheet("g_faces_all.png", pn, len(sets), size=1800)
    test = "face_soft_shout" if "face_soft_shout" in have else None
    if test:
        hairs = [h for h in HAIRS + NEW_HAIRS if h in have]
        pn = [dict(show=NOFACE + [test, h], view="f34", at=(0, 0.0, 1.60), span=0.42, label=h) for h in hairs]
        render_sheet("g_faces_hair.png", pn, 5, size=1600)
        gear = [(g, ["hair_short"] if g in ("head_mask", "head_horns", "head_hat", "head_widehat") else []) for g in GEAR if g in have]
        gear += [(p, c) for p, c, k in SIG if k == "head" and p.startswith("head_") and p in have]
        pn = [dict(show=NOFACE + [test, g] + [c for c in comp if c in have], view="f34", at=(0, 0.0, 1.60), span=0.46, label=g) for g, comp in gear]
        render_sheet("g_faces_gear.png", pn, 5, size=1700)


def sheets_sig(have):
    rows = [r for r in SIG if r[0] in have]
    for k in range(0, len(rows), 3):
        pn = []
        for part, comp, kind in rows[k:k + 3]:
            show = (NOFACE if part in HIDES_FACE else BASE) + [part] + [c for c in comp if c in have]
            if kind == "head":
                near, far = dict(at=(0, 0.0, 1.58), span=0.62), dict(at=(0, -0.12, 1.42), span=0.95)
            elif kind == "hair":
                near, far = dict(at=(0, 0.02, 1.36), span=1.0), dict(at=(0, -0.15, 1.25), span=1.3)
            else:
                near, far = dict(at=(0, 0, 0.92), span=1.95), dict(at=(0, -0.2, 0.95), span=2.0)
            pn += [dict(show=show, view="front", label=part + ": front", **near), dict(show=show, view="left", label="side", **near),
                   dict(show=show, view="b34" if kind != "body" else "back", label="back", **near), dict(show=show, view="f34", pose=POSE_A, label="pose A", **far),
                   dict(show=show, view="b34" if kind == "hair" else "f34r", pose=POSE_B, label="pose B", **far)]
        render_sheet("h_sig_%d.png" % (k // 3 + 1), pn, 5, size=1600)


# ------------------------------------------------------------------------------------------------------------ run


def main():
    global RIG, BODY, HEADS, BV, BN, BF, BT, BC, BVH_BODY, BVH_TORSO, BVH_HEAD, SUP_T, SUP_A, CAM
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if "--verify" in ARGV:
        bpy.ops.import_scene.gltf(filepath=OUT_GLB)
        print("\n== re-import of " + OUT_GLB)
        for o in sorted(bpy.context.scene.objects, key=lambda o: o.name):
            if o.type == "ARMATURE":
                print("  armature %s: %d bones: %s" % (o.name, len(o.data.bones), [b.name for b in o.data.bones]))
            elif o.type == "MESH":
                print("  mesh %-24s tris %5d  material %-6s groups %2d  armature modifier %s" % (o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), o.data.materials[0].name if o.data.materials else "-", len(o.vertex_groups), any(m.type == "ARMATURE" for m in o.modifiers)))
        report_glb(OUT_GLB)
        return
    RIG = make_rig()
    BV, BN, BF, BT = build_body()
    BODY = Src(BV, BN, BF)
    BC = BODY.C
    BVH_BODY = bvh_of(BV, BF)
    BVH_TORSO = bvh_of(BV, [f for f, t in zip(BF, BT) if t in (TORSO, DELT, NECK, LEG, FOOT)])
    limb = {i for f, t in zip(BF, BT) if t in (ARM, HAND) for i in f} - {i for f, t in zip(BF, BT) if t not in (ARM, HAND) for i in f}
    SUP_A = np.array([tuple(p) for p in BV])
    SUP_T = np.array([tuple(p) for i, p in enumerate(BV) if i not in limb])
    HV, HN, HF = build_head()
    HEADS = Src(HV, HN, HF, fixed=HEAD_W)
    BVH_HEAD = bvh_of(HV, HF)
    only = argval("--only")
    for b in BUILDERS:
        if only and b.__name__ not in ("part_body", "part_head", "part_face", "part_pants", "part_boots", "hair_short") and not any(b.__name__.startswith(o) for o in only.split(",")):
            continue
        try:
            b()
        except Exception:
            import traceback
            traceback.print_exc()
            print("BUILD FAILED: " + b.__name__)
            if "--keep-going" not in ARGV:
                raise
    ok = check()
    if "--no-export" not in ARGV:
        export()
    if SHEETS and SHEETS != "none":
        CAM = setup_render()
        sheets()
    if not ok:
        raise SystemExit("the kit fails its own checks")


main()
