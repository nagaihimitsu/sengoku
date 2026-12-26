"""Prepare the supplied map art for the game. The circles and roads painted in the art ARE the board.

Input : assets-src/map.png, src/data/territories.json (circles and castles), src/data/roads.json (connections)
Output: src/data/map-shapes.json (the painted road between each pair, building boxes), src/assets/map.webp, roof-*.png
Run   : npm run map   (needs numpy, scipy, pillow). Only needed when the art, the spaces or the roads change.
"""
import heapq, json, sys
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
CELL = 4
img = Image.open(ROOT / "assets-src/map.png").convert("RGB")
W, H = img.size
px = np.asarray(img).astype(int)
r, g, b = px[..., 0], px[..., 1], px[..., 2]
spaces = {t["id"]: t for t in json.loads((ROOT / "src/data/territories.json").read_text())}
roads = json.loads((ROOT / "src/data/roads.json").read_text())

# --- follow the painted roads: road-coloured pixels are cheap, everything else is expensive ---
road = (abs(r - 236) < 22) & (abs(g - 206) < 24) & (abs(b - 142) < 34)
gw, gh = W // CELL, H // CELL
small = lambda m: m[:gh * CELL, :gw * CELL].reshape(gh, CELL, gw, CELL).mean((1, 3))
water = nd.binary_opening((b > 170) & (b - r > 70), iterations=3)
cost = 1 + 9 * (1 - np.clip(small(nd.binary_dilation(road, iterations=1)) * 1.6, 0, 1)) + 14 * small(water)

def trace(a, c, via=None):
    """via is given where the art shows no complete road: a straight link through those points."""
    if via is not None:
        return "M" + "L".join(f"{x} {y}" for x, y in [(spaces[a]["x"], spaces[a]["y"]), *via, (spaces[c]["x"], spaces[c]["y"])])
    s, e = [(int(t["x"] // CELL), int(t["y"] // CELL)) for t in (spaces[a], spaces[c])]
    dist, prev, q = {s: 0}, {}, [(0, s)]
    while q:
        d, p = heapq.heappop(q)
        if p == e: break
        if d > dist[p]: continue
        for dx, dy, l in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.41), (-1, 1, 1.41), (1, -1, 1.41), (-1, -1, 1.41)):
            n = (p[0] + dx, p[1] + dy)
            if 0 <= n[0] < gw and 0 <= n[1] < gh:
                v = d + l * cost[n[1], n[0]]
                if v < dist.get(n, 1e9): dist[n], prev[n] = v, p; heapq.heappush(q, (v, n))
    pts = [e]
    while pts[-1] != s: pts.append(prev[pts[-1]])
    p = np.array(pts[::-1], float) * CELL + CELL / 2
    p[0], p[-1] = (spaces[a]["x"], spaces[a]["y"]), (spaces[c]["x"], spaces[c]["y"])
    p = nd.gaussian_filter1d(p, 2.2, axis=0, mode="nearest")
    p[0], p[-1] = (spaces[a]["x"], spaces[a]["y"]), (spaces[c]["x"], spaces[c]["y"])
    keep = p[::4] if len(p) > 8 else p
    if tuple(keep[-1]) != tuple(p[-1]): keep = np.vstack([keep, p[-1]])
    return "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in keep)

# --- buildings that change colour with their owner: (territory, colour in the art, x, y, w, h) ---
BUILDINGS = [("aomine", "b", 185, 90, 165, 145), ("shiomi", "b", 105, 474, 145, 90), ("shiomi", "b", 105, 440, 100, 40),
             ("soukai", "b", 335, 620, 240, 120), ("soukai", "b", 440, 735, 115, 50), ("soukai", "b", 555, 665, 60, 45), ("soukai", "b", 520, 765, 55, 45),
             ("tengen", "r", 680, 220, 285, 245), ("n32", "r", 655, 380, 48, 50), ("n46", "r", 665, 620, 75, 45), ("n35", "r", 1015, 490, 65, 45),
             ("kinrei", "y", 1210, 65, 175, 145), ("n8", "y", 1165, 190, 80, 55), ("n11", "y", 1425, 140, 70, 55),
             ("hinomiya", "y", 905, 605, 205, 165), ("n58", "y", 825, 738, 85, 60), ("n60", "y", 1265, 775, 90, 85), ("n60", "r", 1320, 772, 35, 45)]
boxes = {c: np.zeros((H, W), bool) for c in "bry"}
for _, c, x, y, w_, h_ in BUILDINGS: boxes[c][y:y + h_, x:x + w_] = True
hsv = np.asarray(img.convert("HSV")).astype(int)
h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
lab, n = nd.label(nd.binary_opening((b > 170) & (b - r > 70), iterations=2))
big = np.flatnonzero(nd.sum(np.ones_like(lab), lab, range(n + 1)) > 3000)  # lake, sea and river, never a roof
sea = nd.binary_dilation(np.isin(lab, big[big > 0]), iterations=4)
blue = (h > 128) & (h < 168) & (s > 105) & (v > 60) & boxes["b"] & ~sea
red = ((h < 14) | (h > 240)) & (s > 125) & (v > 70) & boxes["r"]
yellow = (h > 22) & (h < 41) & (s > 125) & (v > 100) & boxes["y"]
roof = blue | red | yellow
lum = 0.3 * r + 0.59 * g + 0.11 * b
norm = np.zeros((H, W))
for m, lo, hi in ((blue, 60, 150), (red, 35, 115), (yellow, 100, 205)):
    norm = np.where(m, np.clip((lum - lo) / (hi - lo), 0, 1), norm)
ramps = {"red": [(92, 20, 30), (200, 40, 44), (246, 110, 84)], "blue": [(22, 48, 110), (36, 104, 206), (104, 182, 250)],
         "yellow": [(122, 74, 10), (226, 164, 24), (255, 226, 96)], "black": [(12, 13, 18), (44, 47, 58), (112, 118, 136)],
         "neutral": [(52, 50, 66), (118, 116, 136), (190, 188, 204)]}
for name, ramp in ramps.items():
    out = np.zeros((H, W, 4), np.uint8)
    for c in range(3): out[..., c] = np.interp(norm, [0, .5, 1], [q[c] for q in ramp])
    out[..., 3] = 255
    out[~roof] = 0
    Image.fromarray(out).quantize(64).save(ROOT / f"src/assets/roof-{name}.png", optimize=True)
img.save(ROOT / "src/assets/map.webp", quality=90, method=6)

shapes = {"width": W, "height": H, "roads": [{"a": q[0], "b": q[1], "path": trace(*q), "painted": len(q) == 2} for q in roads],
          "buildings": [{"t": t, "x": x, "y": y, "w": w_, "h": h_} for t, _, x, y, w_, h_ in BUILDINGS]}
(ROOT / "src/data/map-shapes.json").write_text(json.dumps(shapes, indent=0))
if len(sys.argv) > 1:  # preview for checking the board against the art
    d = ImageDraw.Draw(img)
    for q in shapes["roads"]:
        d.line([tuple(map(float, p.split())) for p in q["path"][1:].split("L")], fill="red", width=3)
    for t in spaces.values(): d.ellipse((t["x"] - 7, t["y"] - 7, t["x"] + 7, t["y"] + 7), fill="blue" if t["kind"] == "circle" else "black")
    img.save(sys.argv[1])
