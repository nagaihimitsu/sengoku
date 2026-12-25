"""Generate territory shapes, adjacency and recoloured roof layers from the map art.

Input : assets-src/map.png, src/data/territories.json (seed points per territory)
Output: src/data/map-shapes.json, src/assets/map.webp, src/assets/roof-*.png
Run   : npm run map   (needs numpy, scipy, pillow). Only needed when the art or the seeds change.
"""
import heapq, json, sys
import numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
CELL = 4            # map pixels per grid cell; borders are stair-stepped to suit the pixel art
MIN_BORDER = 6      # shared cells needed before two territories count as adjacent
SEA_ROUTES = [("okinomiya", "soukai"), ("okinomiya", "mizuguruma"), ("toudai", "soukai")]

img = Image.open(ROOT / "assets-src/map.png").convert("RGB")
W, H = img.size
px = np.asarray(img).astype(int)
defs = json.loads((ROOT / "src/data/territories.json").read_text())
r, g, b = px[..., 0], px[..., 1], px[..., 2]

# --- land / water -----------------------------------------------------------
water = (b > 170) & (b - r > 70) & (g > 90)
water = nd.median_filter(water.astype(np.uint8), 7).astype(bool)
disk = lambda n: np.hypot(*np.mgrid[-n:n + 1, -n:n + 1]) <= n
padded = np.pad(water, 40, mode="edge")
sea = nd.binary_opening(padded, disk(24))
sea = nd.binary_dilation(sea, disk(9)) & padded
sea = sea[40:-40, 40:-40]
gw, gh = W // CELL, H // CELL
small = lambda m: m[:gh * CELL, :gw * CELL].reshape(gh, CELL, gw, CELL).mean((1, 3))
land = small(~sea) > 0.5
land[:int(30 / CELL)] &= True
lab, n = nd.label(land)
seeds = [(i, int(x // CELL), int(y // CELL)) for i, d in enumerate(defs) for x, y in d["seeds"]]
for _, x, y in seeds:
    land[y - 2:y + 3, x - 2:x + 3] = True
land = nd.binary_opening(nd.binary_closing(land, iterations=2), iterations=2)
for _, x, y in seeds:
    land[y - 2:y + 3, x - 2:x + 3] = True

# --- grow territories; rivers are expensive to cross so borders tend to follow them -------
cost = 1 + 7 * small(water & ~sea) + nd.gaussian_filter(np.random.default_rng(3).random((gh, gw)), 3) * 1.5
own = np.full((gh, gw), -1)
dist = np.full((gh, gw), np.inf)
q = []
for i, x, y in seeds:
    dist[y, x] = 0
    heapq.heappush(q, (0, x, y, i))
while q:
    d, x, y, i = heapq.heappop(q)
    if own[y, x] >= 0:
        continue
    own[y, x] = i
    for dx, dy, l in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.41), (-1, 1, 1.41), (1, -1, 1.41), (-1, -1, 1.41)):
        u, v = x + dx, y + dy
        if 0 <= u < gw and 0 <= v < gh and land[v, u] and own[v, u] < 0:
            nd_ = d + l * cost[v, u]
            if nd_ < dist[v, u]:
                dist[v, u] = nd_
                heapq.heappush(q, (nd_, u, v, i))
# majority smoothing
for _ in range(3):
    votes = np.stack([nd.uniform_filter((own == i).astype(float), 7) for i in range(len(defs))])
    own = np.where(own >= 0, votes.argmax(0), -1)
# keep only sizeable pieces
for i in range(len(defs)):
    lab, n = nd.label(own == i)
    sizes = nd.sum(own == i, lab, range(1, n + 1))
    for k, s in enumerate(sizes):
        if s < 40:
            own[lab == k + 1] = -1

# --- adjacency ----------------------------------------------------------------
adj = {d["id"]: set() for d in defs}
count = {}
for A, B in ((own[:, :-1], own[:, 1:]), (own[:-1], own[1:])):
    m = (A != B) & (A >= 0) & (B >= 0)
    for p, s in zip(A[m], B[m]):
        k = (min(p, s), max(p, s))
        count[k] = count.get(k, 0) + 1
for (p, s), c in count.items():
    if c >= MIN_BORDER:
        adj[defs[p]["id"]].add(defs[s]["id"]); adj[defs[s]["id"]].add(defs[p]["id"])
for p, s in SEA_ROUTES:
    adj[p].add(s); adj[s].add(p)

# --- outlines -------------------------------------------------------------------
def outline(mask):
    m = np.pad(mask, 1)
    nxt = {}
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        X, Y = x - 1, y - 1
        if not m[y - 1, x]: nxt.setdefault((X, Y), []).append((X + 1, Y))
        if not m[y, x + 1]: nxt.setdefault((X + 1, Y), []).append((X + 1, Y + 1))
        if not m[y + 1, x]: nxt.setdefault((X + 1, Y + 1), []).append((X, Y + 1))
        if not m[y, x - 1]: nxt.setdefault((X, Y + 1), []).append((X, Y))
    out = []
    while nxt:
        start = next(iter(nxt)); p = start; loop = [p]
        while True:
            n_ = nxt[p].pop()
            if not nxt[p]: del nxt[p]
            p = n_
            if p == start: break
            loop.append(p)
        pts = [q_ for k, q_ in enumerate(loop)
               if not ((loop[k - 1][0] == q_[0] == loop[(k + 1) % len(loop)][0]) or (loop[k - 1][1] == q_[1] == loop[(k + 1) % len(loop)][1]))]
        out.append("M" + "L".join(f"{int(x) * CELL},{int(y) * CELL}" for x, y in pts) + "Z")
    return "".join(out)

shapes = {d["id"]: {"path": outline(own == i), "x": d["seeds"][0][0], "y": d["seeds"][0][1], "adjacent": sorted(adj[d["id"]])}
          for i, d in enumerate(defs)}
(ROOT / "src/data/map-shapes.json").write_text(json.dumps({"width": W, "height": H, "seaRoutes": SEA_ROUTES, "shapes": shapes}, ensure_ascii=False, indent=1))

# --- roof layers: the same buildings painted in every faction colour -------------
hsv = np.asarray(img.convert("HSV")).astype(int)
h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
# (colour in the art, x, y, w, h); a box only recolours pixels of its own original colour
ROOFS = [("b", 185, 90, 165, 145), ("b", 105, 474, 145, 90), ("b", 105, 440, 100, 40), ("b", 335, 620, 240, 120), ("b", 440, 735, 115, 50),
         ("b", 555, 665, 60, 45), ("b", 520, 765, 55, 45), ("r", 680, 220, 285, 245), ("r", 655, 380, 55, 50), ("r", 665, 620, 75, 45),
         ("r", 1015, 490, 65, 45), ("r", 670, 460, 45, 35), ("y", 1210, 65, 175, 145), ("y", 1165, 190, 80, 55), ("y", 1425, 140, 70, 55),
         ("y", 905, 605, 205, 165), ("y", 825, 738, 85, 60), ("y", 1265, 775, 90, 85), ("r", 1320, 772, 35, 45)]
boxes = {c: np.zeros((H, W), bool) for c in "bry"}
for c, x, y, w_, h_ in ROOFS:
    boxes[c][y:y + h_, x:x + w_] = True
blue = (h > 140) & (h < 165) & (s > 120) & (v > 60)
red = ((h < 9) | (h > 245)) & (s > 140) & (v > 90)
yellow = (h > 24) & (h < 38) & (s > 150) & (v > 120)
blue &= boxes["b"]; red &= boxes["r"]; yellow &= boxes["y"]
roof = blue | red | yellow
lum = (0.3 * r + 0.59 * g + 0.11 * b)
norm = np.zeros((H, W))
for m, lo, hi in ((blue, 60, 150), (red, 35, 115), (yellow, 100, 205)):
    norm = np.where(m, np.clip((lum - lo) / (hi - lo), 0, 1), norm)
ramps = {"red": [(92, 20, 30), (200, 40, 44), (246, 110, 84)], "blue": [(22, 48, 110), (36, 104, 206), (104, 182, 250)],
         "yellow": [(122, 74, 10), (226, 164, 24), (255, 226, 96)], "neutral": [(44, 36, 62), (104, 92, 128), (168, 158, 190)]}
for name, ramp in ramps.items():
    out = np.zeros((H, W, 4), np.uint8)
    for c in range(3):
        out[..., c] = np.interp(norm, [0, .5, 1], [q_[c] for q_ in ramp])
    out[..., 3] = roof * 255
    out[~roof] = 0
    Image.fromarray(out).quantize(64).save(ROOT / f"src/assets/roof-{name}.png", optimize=True)
img.save(ROOT / "src/assets/map.webp", quality=88, method=6)

if len(sys.argv) > 1:  # debug preview
    from PIL import ImageDraw
    rng = np.random.default_rng(1); cols = rng.integers(40, 255, (len(defs), 3))
    ov = np.asarray(img).copy()
    big = np.full((H, W), -1); big[:gh * CELL, :gw * CELL] = np.kron(own, np.ones((CELL, CELL), int))
    ov[big >= 0] = (ov[big >= 0] * .5 + cols[big[big >= 0]] * .5)
    im = Image.fromarray(ov.astype(np.uint8)); im.paste(Image.open(ROOT / "src/assets/roof-red.png").convert("RGBA"), (0, 0), Image.open(ROOT / "src/assets/roof-red.png").convert("RGBA"))
    dr = ImageDraw.Draw(im)
    for d in defs: dr.text(d["seeds"][0], d["id"], fill="white", stroke_width=2, stroke_fill="black")
    im.save(sys.argv[1])
for k, v_ in adj.items(): print(k, sorted(v_))
