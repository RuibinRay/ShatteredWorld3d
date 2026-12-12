"""Compare two GLBs: every mesh node of the old file must be in the new one with byte-identical attributes and indices,
and the skin joints and their transforms must be the same. Usage: python glb_compare.py old.glb new.glb"""
import json, struct, sys


def load(path):
    with open(path, "rb") as fh:
        data = fh.read()
    n = struct.unpack("<I", data[12:16])[0]
    gl = json.loads(data[20:20 + n])
    off = 20 + n
    bn = struct.unpack("<I", data[off:off + 4])[0]
    bin_ = data[off + 8:off + 8 + bn]
    return gl, bin_


SIZE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
CS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}


def acc_bytes(gl, b, i):
    a = gl["accessors"][i]
    bv = gl["bufferViews"][a["bufferView"]]
    el = SIZE[a["type"]] * CS[a["componentType"]]
    stride = bv.get("byteStride", el)
    start = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    return b"".join(b[start + k * stride:start + k * stride + el] for k in range(a["count"])), a["componentType"], a["type"]


def main(old, new):
    g0, b0 = load(old)
    g1, b1 = load(new)
    j0 = [g0["nodes"][j]["name"] for j in g0["skins"][0]["joints"]]
    j1 = [g1["nodes"][j]["name"] for j in g1["skins"][0]["joints"]]
    print("joints same order:", j0 == j1)
    for j in g0["skins"][0]["joints"]:
        nd0 = g0["nodes"][j]
        nd1 = next(n for n in g1["nodes"] if n.get("name") == nd0["name"])
        for k in ("translation", "rotation", "scale"):
            if nd0.get(k) != nd1.get(k):
                print("  JOINT DIFFERS", nd0["name"], k, nd0.get(k), nd1.get(k))
    ib0 = acc_bytes(g0, b0, g0["skins"][0]["inverseBindMatrices"])
    ib1 = acc_bytes(g1, b1, g1["skins"][0]["inverseBindMatrices"])
    print("inverse bind matrices same:", ib0 == ib1)
    m1 = {n["name"]: n for n in g1["nodes"] if "mesh" in n}
    bad = 0
    names0 = [n["name"] for n in g0["nodes"] if "mesh" in n]
    for name in names0:
        n0 = next(n for n in g0["nodes"] if n.get("name") == name)
        if name not in m1:
            print("  MISSING", name)
            bad += 1
            continue
        n1 = m1[name]
        p0 = g0["meshes"][n0["mesh"]]["primitives"][0]
        p1 = g1["meshes"][n1["mesh"]]["primitives"][0]
        diffs = []
        for k in ("POSITION", "NORMAL", "JOINTS_0", "WEIGHTS_0"):
            if acc_bytes(g0, b0, p0["attributes"][k]) != acc_bytes(g1, b1, p1["attributes"][k]):
                diffs.append(k)
        if acc_bytes(g0, b0, p0["indices"]) != acc_bytes(g1, b1, p1["indices"]):
            diffs.append("indices")
        for k in ("translation", "rotation", "scale"):
            if n0.get(k) != n1.get(k):
                diffs.append("node " + k)
        mat0 = g0["materials"][p0["material"]]["name"]
        mat1 = g1["materials"][p1["material"]]["name"]
        if mat0 != mat1:
            diffs.append("material")
        if diffs:
            bad += 1
            print("  DIFFERS", name, diffs)
    new_names = [n for n in m1 if n not in names0]
    print("old meshes: %d, new file meshes: %d, added: %d, changed or missing: %d" % (len(names0), len(m1), len(new_names), bad))


main(sys.argv[1], sys.argv[2])
