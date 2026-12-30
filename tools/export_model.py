"""Turns the design tool's part export (built.json) into the two small files the site loads.
python export_model.py built.json ../assets/model"""
import base64, json, sys, numpy as np
d = json.load(open(sys.argv[1])); out = sys.argv[2]
blob = bytearray(); shapes = {}; bodies = []
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return o
for b in d["bodies"]:
    s = d["shapes"][b["shape"]]; key = b["shape"] + b["color"]
    if key not in shapes:
        p = np.frombuffer(base64.b64decode(s["positions"]), "<f4").reshape(-1, 3); n = np.frombuffer(base64.b64decode(s["normals"]), "<f4").reshape(-1, 3)
        i = np.frombuffer(base64.b64decode(s["indices"]), "<u4")
        lo, hi = p.min(0), p.max(0); size = float((hi - lo).max())
        q = np.round((p - lo) / size * 65535).astype("<u2"); q = np.hstack([q, np.zeros((len(q), 1), "<u2")])
        m = np.round(n * 127).astype("i1"); m = np.hstack([m, np.zeros((len(m), 1), "i1")])
        c = np.zeros((len(p), 4), "u1")
        for f in s["faces"]:       # which way counts are given (indices or triangles) is checked below
            h = (f.get("color") or b["color"]).lstrip("#"); v = i[f["first"]*K:(f["first"]+f["count"])*K] if (K := 3 if sum(g["count"] for g in s["faces"]) * 3 == len(i) else 1) else None
            c[v] = [int(h[k:k+2], 16) for k in (0, 2, 4)] + [255]
        assert (c[:, 3] == 255).all()
        shapes[key] = dict(n=len(p), t=len(i), lo=[round(float(x), 4) for x in lo], size=size, p=put(q), m=put(m), c=put(c), i=put(i.astype("<u2")))
    bodies.append(dict(id=b["id"].split("#")[1], name=b["path"][-1], g=round(b["grams"], 2), s=list(shapes).index(key), m=[round(x, 5) for x in b["matrix"]]))
open(out + "/robot.bin", "wb").write(blob); json.dump(dict(shapes=list(shapes.values()), bodies=bodies), open(out + "/robot.json", "w"), separators=(",", ":"))
print(len(blob), len(bodies), len(shapes), sum(b["g"] for b in bodies))
