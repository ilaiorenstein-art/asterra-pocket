"""Author the built-in asset packs for Asterra Pocket (original Gen-3-style pixel art).

Every object uses ONE shared 15-colour palette (PAL below), so any mix of pack things on a map fits the
single palette slot the build gives phone things. Light from the top-left, hard ramp steps, selective
outline (dark on the shadow side, darkest material shade on the lit side).

    python make_packs.py            -> ../packs.js  (+ previews in ./pack_preview.png)
"""
import json, os, sys
import numpy as np
sys.path.insert(0, r"C:\Users\spide\.claude\skills\gba-pixel-art\scripts")
import paint as PT
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAL = ["#98c8b8",                                   # 0 see-through
       "#a4e66a", "#62b441", "#398b31", "#205a29",  # 1-4 leaf greens light -> dark
       "#e6bd7b", "#a4734a", "#6a4129",             # 5-7 wood
       "#eeeee6", "#b4b4ac", "#7b7b7b",             # 8-10 stone
       "#f65a52", "#ffd541", "#ffffff",             # 11-13 accents
       "#4a7bc5",                                   # 14 blue
       "#312931"]                                   # 15 outline
GREEN, WOOD, STONE = [1, 2, 3, 4], [5, 6, 7], [8, 9, 10]
DARKER = {1: 2, 2: 3, 3: 4, 4: 4, 5: 6, 6: 7, 7: 7, 8: 9, 9: 10, 10: 10, 11: 7, 12: 6, 13: 9, 14: 4}

class Art:
    def __init__(self, w, h):
        self.c = PT.Pix(w, h, alpha=True); self.w, self.h = w, h
        self.idx = np.zeros((h, w), np.uint8)
    def fill(self, mask, k): self.idx[mask] = k
    def shade(self, mask, cx, cy, rx, ry, ramp, bias=0.0):
        """lit top-left: value from a dome normal; ramp light -> dark, hard steps"""
        nx, ny = (self.c.X - cx) / rx, (self.c.Y - cy) / ry
        v = np.clip(0.5 + bias - 0.5 * nx - 0.6 * ny - 0.2 * (nx ** 2 + ny ** 2), 0, 1)
        k = np.clip(np.floor((1 - v) * len(ramp)), 0, len(ramp) - 1).astype(int)
        self.idx[mask] = np.array(ramp)[k[mask]]
    def px(self, x, y, k):
        if 0 <= x < self.w and 0 <= y < self.h: self.idx[y, x] = k
    def outline(self):
        op = self.idx > 0; out = self.idx.copy()
        for y in range(self.h):
            for x in range(self.w):
                if not op[y, x]: continue
                t = lambda xx, yy: not (0 <= xx < self.w and 0 <= yy < self.h) or not op[yy, xx]
                if t(x + 1, y) or t(x, y + 1): out[y, x] = 15                    # shadow side: outline colour
                elif t(x - 1, y) or t(x, y - 1): out[y, x] = DARKER.get(self.idx[y, x], 15)   # lit side: dark tone
        self.idx = out
    def thin(self):   # remove doubled L-corners in the outline (pixel-perfect lines)
        for y in range(1, self.h - 1):
            for x in range(1, self.w - 1):
                if self.idx[y, x] != 15: continue
                for dx, dy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
                    if self.idx[y, x + dx] == 15 and self.idx[y + dy, x] == 15 and self.idx[y + dy, x + dx] in (0,):
                        pass
        return self

def canopy(a, blobs, ramp=GREEN):
    m = np.zeros((a.h, a.w), bool)
    for (x0, y0, x1, y1) in blobs: m |= a.c.ellipse((x0, y0, x1, y1))
    ys, xs = np.nonzero(m); cx, cy = xs.mean() + .5, ys.mean() + .5
    a.shade(m, cx - 2, cy - 2, (xs.max() - xs.min()) / 1.6, (ys.max() - ys.min()) / 1.6, ramp, bias=.05)
    # leaf clumps: each blob gets its own lit rim so the canopy reads as bunches, not one ball
    for (x0, y0, x1, y1) in blobs:
        b = a.c.ellipse((x0, y0, x1, y1)); bx, by = (x0 + x1) / 2, (y0 + y1) / 2
        rim = b & ~a.c.ellipse((x0 + 1.2, y0 + 1.6, x1 + .4, y1 + .6))
        lit = rim & (a.c.Y < by) & (a.c.X < bx + 1)
        a.idx[lit & (a.idx >= 2)] -= 1
        dark = b & ~a.c.ellipse((x0 - .2, y0 - .4, x1 - 1.0, y1 - 1.6)) & (a.c.Y > by)
        a.idx[dark & (a.idx > 0) & (a.idx < 4)] += 1
    return m

def round_tree():
    a = Art(32, 32)
    trunk = a.c.poly([(12.5, 21), (19.5, 21), (20, 31), (12, 31)])
    a.shade(trunk, 13, 24, 6, 8, WOOD)
    a.fill(a.c.poly([(17.5, 21), (19.5, 21), (20, 31), (17.8, 31)]), 7)
    canopy(a, [(3, 6, 17, 19), (13, 4, 29, 18), (2, 12, 15, 24), (17, 11, 30, 24), (8, 0, 24, 13), (8, 12, 24, 25)])
    for x, y in ((10, 5), (11, 5), (10, 6), (19, 7), (20, 7), (6, 11), (7, 11)): a.px(x, y, 1)
    a.outline(); return a

def pine_tree():
    a = Art(32, 48)
    trunk = a.c.poly([(13.5, 38), (18.5, 38), (19, 47), (13, 47)]); a.shade(trunk, 14, 41, 4, 6, WOOD)
    a.fill(a.c.poly([(16.8, 38), (18.5, 38), (19, 47), (17, 47)]), 7)
    tiers = ((0, 15, 6), (6, 24, 9.5), (13, 33, 12.5), (20, 41, 15))
    for (top, bot, half) in tiers:
        pts = [(16, top)]
        n = 4   # jagged branch tips down each side
        for i in range(1, n + 1):
            t = i / n; y = top + (bot - top) * t; w = half * t
            pts.append((16 + w, y)); pts.append((16 + w * .62, y - (bot - top) / n * .35))
        pts = pts[:-1] + [(16 + half, bot), (16 - half, bot)]
        for i in range(n, 0, -1):
            t = i / n; y = top + (bot - top) * t; w = half * t
            if i < n: pts.append((16 - w, y))
            pts.append((16 - w * .62, y - (bot - top) / n * .35))
        m = a.c.poly(pts)
        a.shade(m, 12, (top + bot) / 2 - 3, half * .9, (bot - top) / 1.3, GREEN, bias=.0)
        a.idx[m & (a.c.Y > bot - 2.2)] = 4
    for x, y in ((14, 4), (13, 12), (12, 13), (11, 21), (10, 22), (9, 30)): a.px(x, y, 1)
    a.outline(); return a

def bush():
    a = Art(16, 16)
    canopy(a, [(0.5, 5, 9, 15.5), (6, 4, 15.5, 15.5), (3, 1.5, 13, 11)])
    a.px(5, 4, 1); a.px(6, 4, 1); a.px(9, 7, 1)
    a.outline(); return a

def flowers():
    a = Art(16, 16)
    for (x, y, k) in ((3, 4, 11), (10, 2, 12), (7, 9, 11), (12, 10, 13), (2, 12, 12)):
        for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)): a.px(x + dx, y + dy, k)
        a.px(x, y, 12 if k != 12 else 5)
        a.px(x + 1, y + 2, 3); a.px(x + 1, y + 3, 3)   # stem + leaf
        a.px(x + 2, y + 3, 2)
    return a

def boulder():
    a = Art(16, 16)
    m = a.c.ellipse((0.5, 2.5, 15.5, 15.4)); a.shade(m, 7, 8, 7.5, 6.5, STONE)
    a.fill(a.c.line([(9, 6), (8, 9), (10, 11)], 1) & m, 10)
    a.px(4, 5, 13); a.px(5, 5, 8); a.px(4, 6, 8)
    a.outline(); return a

def big_rock():
    a = Art(32, 32)
    m = a.c.poly([(3, 30), (2, 20), (7, 9), (15, 4), (24, 6), (30, 16), (30, 30)])
    a.shade(m, 14, 15, 14, 13, STONE)
    face = a.c.poly([(17, 13), (30, 16), (30, 30), (19, 30)]) & m; a.idx[face & (a.idx == 8)] = 9; a.idx[face & (a.idx == 9) & (a.c.X > 25)] = 10
    a.fill(a.c.line([(15, 5), (17, 13), (19, 30)], 1) & m, 10)
    a.fill(a.c.line([(7, 18), (12, 21)], 1) & m, 10)
    for x, y in ((9, 10), (10, 10), (9, 11), (16, 7)): a.px(x, y, 13)
    a.outline(); return a

def stump():
    a = Art(16, 16)
    side = a.c.poly([(2, 7), (14, 7), (15, 15), (1, 15)]); a.shade(side, 5, 11, 7, 5, WOOD)
    for x in (5, 9, 12): a.fill(a.c.line([(x, 9), (x, 15)], 1) & side, 7)
    top = a.c.ellipse((1.5, 3, 14.5, 10)); a.fill(top, 5)
    a.fill(a.c.ellipse((4, 4.6, 12, 8.6)) & ~a.c.ellipse((5, 5.4, 11, 7.8)), 6); a.px(8, 6, 6)
    a.outline(); return a

def sign():
    a = Art(16, 16)
    post = a.c.poly([(6.5, 9), (9.5, 9), (9.5, 16), (6.5, 16)]); a.fill(post, 6); a.fill(a.c.poly([(8.5, 9), (9.5, 9), (9.5, 16), (8.5, 16)]), 7)
    board = a.c.poly([(1, 1), (15, 1), (15, 10), (1, 10)]); a.fill(board, 5)
    a.fill(a.c.poly([(1, 8), (15, 8), (15, 10), (1, 10)]), 6)
    for y in (4, 6): a.fill(a.c.line([(4, y), (12, y)], 1), 7)
    a.outline(); return a

def fence():
    a = Art(16, 16)
    for y0 in (5, 10): a.fill(a.c.poly([(0, y0), (16, y0), (16, y0 + 2.5), (0, y0 + 2.5)]), 5); a.fill(a.c.poly([(0, y0 + 1.6), (16, y0 + 1.6), (16, y0 + 2.5), (0, y0 + 2.5)]), 6)
    for x0 in (1, 11):
        p = a.c.poly([(x0, 2), (x0 + 4, 2), (x0 + 4, 16), (x0, 16)]); a.fill(p, 5)
        a.fill(a.c.poly([(x0 + 3, 2), (x0 + 4, 2), (x0 + 4, 16), (x0 + 3, 16)]), 6)
        a.px(x0 + 1, 2, 8)
    a.outline(); return a

def barrel():
    a = Art(16, 16)
    body = a.c.poly([(2.5, 3), (13.5, 3), (14.5, 8), (13.5, 15.5), (2.5, 15.5), (1.5, 8)])
    a.shade(body, 6, 9, 7, 10, WOOD, bias=.1)
    for x in (5.5, 10): a.fill(a.c.line([(x, 4), (x, 15)], 1) & body, 6)
    for y in (5.5, 12): a.fill(a.c.line([(1, y), (15, y)], 1.3) & body, 10)
    top = a.c.ellipse((2.5, 0.8, 13.5, 5.2)); a.fill(top, 6); a.fill(a.c.ellipse((4, 1.6, 12, 4.4)), 5)
    a.outline(); return a

def crate():
    a = Art(16, 16)
    box = a.c.poly([(1, 3), (15, 3), (15, 16), (1, 16)]); a.fill(box, 5)
    a.fill(a.c.poly([(1, 3), (15, 3), (15, 5), (1, 5)]), 5)
    a.fill(a.c.line([(2, 15), (14, 5)], 1.4) & box, 6); a.fill(a.c.line([(2, 5), (14, 15)], 1.4) & box, 6)
    a.fill(a.c.poly([(1, 3), (15, 3), (15, 5.5), (1, 5.5)]) | a.c.poly([(1, 13.5), (15, 13.5), (15, 16), (1, 16)]), 6)
    a.fill(a.c.poly([(12.5, 3), (15, 3), (15, 16), (12.5, 16)]) & box, 7)
    a.px(2, 4, 5); a.px(3, 4, 5)
    a.outline(); return a

def lamp():
    a = Art(16, 32)
    pole = a.c.poly([(6.5, 10), (9.5, 10), (9.5, 31), (6.5, 31)]); a.fill(pole, 10); a.fill(a.c.poly([(6.5, 10), (7.5, 10), (7.5, 31), (6.5, 31)]), 9)
    a.fill(a.c.poly([(4, 28), (12, 28), (12, 32), (4, 32)]), 10)
    glass = a.c.poly([(3.5, 3), (12.5, 3), (11, 10), (5, 10)]); a.fill(glass, 12); a.fill(a.c.poly([(9, 3), (12.5, 3), (11, 10), (9, 10)]), 5)
    a.fill(a.c.poly([(2, 1), (14, 1), (12.5, 3.5), (3.5, 3.5)]), 10); a.px(5, 5, 13); a.px(5, 6, 13)
    a.outline(); return a

def mailbox():
    a = Art(16, 16)
    a.fill(a.c.poly([(6.5, 9), (9.5, 9), (9.5, 16), (6.5, 16)]), 6)
    box = a.c.ellipse((2, 1, 14, 9)) | a.c.poly([(2, 5), (14, 5), (14, 11), (2, 11)])
    a.shade(box, 6, 5, 6, 5, [14, 14, 4]); a.idx[box & (a.c.X < 5) & (a.c.Y < 6)] = 14
    a.fill(a.c.poly([(11, 2), (12.5, 2), (12.5, 6), (11, 6)]), 11)
    a.outline(); return a

def palm():
    a = Art(32, 48)
    trunk = a.c.line([(16, 16), (17.5, 28), (16.5, 38), (14.5, 47)], 4.2)
    a.shade(trunk, 14, 30, 4, 18, WOOD)
    for y in range(19, 47, 3): a.fill(a.c.line([(12, y), (20, y + 1)], 1) & trunk, 7)
    def frond(pts, wid):
        m = a.c.line(pts, wid); a.idx[m] = 2
        a.idx[m & ~a.c.line([(x, y - .9) for x, y in pts], wid * .5)] = 3
        a.idx[a.c.line([(x, y - .7) for x, y in pts[:-1]], 1) & m] = 1
    frond([(16, 13), (9, 9), (3, 12), (0.5, 18)], 4.5)
    frond([(16, 13), (23, 9), (29, 12), (31.5, 18)], 4.5)
    frond([(16, 13), (11, 5), (5, 3), (2, 6)], 4)
    frond([(16, 13), (21, 5), (27, 3), (30, 6)], 4)
    frond([(16, 13), (13, 18), (8, 23), (7, 27)], 3.6)
    frond([(16, 13), (19, 18), (24, 23), (25, 27)], 3.6)
    frond([(16, 12), (15.5, 6), (16.5, 1)], 3.6)
    a.fill(a.c.ellipse((13, 11, 17, 15)), 6); a.fill(a.c.ellipse((16, 12, 20, 16)), 7); a.px(14, 12, 5)
    a.outline(); return a

def umbrella():
    a = Art(32, 32)
    a.fill(a.c.poly([(15, 10), (17, 10), (17, 31), (15, 31)]), 8)
    top = a.c.poly([(1, 14), (8, 5), (16, 2), (24, 5), (31, 14)])
    for i, k in enumerate((11, 13, 11, 13, 11)):
        x0 = 1 + i * 6
        a.fill(top & (a.c.X >= x0) & (a.c.X < x0 + 6.01), k)
    a.idx[top & (a.c.Y > 11) & (a.idx == 13)] = 8; a.idx[top & (a.c.Y > 11) & (a.idx == 11)] = 11
    a.outline(); return a

PACKS = [
    ("nature", "🌲 Nature", "Trees, bushes, rocks and flowers", [
        ("Round tree", round_tree), ("Pine tree", pine_tree), ("Bush", bush), ("Flowers", flowers),
        ("Boulder", boulder), ("Big rock", big_rock), ("Tree stump", stump)]),
    ("town", "🏘️ Town", "Signs, fences, barrels, lamps", [
        ("Sign", sign), ("Fence", fence), ("Barrel", barrel), ("Crate", crate), ("Street lamp", lamp), ("Mailbox", mailbox)]),
    ("beach", "🏖️ Beach", "Palm trees and sunshades", [("Palm tree", palm), ("Sunshade", umbrella), ("Boulder", boulder)]),
]

out, prev = [], []
for pid, title, blurb, items in PACKS:
    arts = []
    for name, fn in items:
        a = fn()
        arts.append({"name": name, "w": a.w, "h": a.h, "pal": PAL, "pix": "".join("%x" % v for v in a.idx.flatten())})
        prev.append(a)
    out.append({"id": pid, "title": title, "blurb": blurb, "art": arts})
open(os.path.join(HERE, "..", "packs.js"), "w", encoding="utf-8").write(
    "// generated by tools/make_packs.py - original Gen-3-style art, one shared palette\nconst PACKS = " + json.dumps(out, ensure_ascii=False) + ";\n")
# preview sheet at 4x on grass + white
S = 4; W = sum(a.w + 4 for a in prev) + 4; H = 52
sheet = Image.new("RGB", (W * S, H * 2 * S), (88, 184, 88))
rgb = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in PAL]
x = 4
for a in prev:
    for band, bg in ((0, None), (1, (248, 248, 248))):
        im = Image.new("RGB", (a.w, a.h), bg or (120, 200, 96))
        px = im.load()
        for yy in range(a.h):
            for xx in range(a.w):
                if a.idx[yy, xx]: px[xx, yy] = rgb[a.idx[yy, xx]]
        sheet.paste(im.resize((a.w * S, a.h * S), Image.NEAREST), (x * S, (band * H + 2) * S))
    x += a.w + 4
sheet.save(os.path.join(HERE, "pack_preview.png"))
print("packs:", [(p["id"], len(p["art"])) for p in out])
