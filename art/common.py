"""Hats, trees, houses and gifts: toys that every game uses. Run: python art/common.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *


# ---------- small things that come back everywhere ----------
def pompom(r, colour='fur', seed=0): return wobble(ball(r, colour, 12, 8), r * .22, 3.2 / r, seed)
def fluff(r, t, colour='fur', seed=0, n=22): return wobble(tube([(r * math.sin(a), 0, r * math.cos(a)) for a in np.linspace(0, 2 * PI, n, endpoint=False)], t, colour, 7, 0, closed=True, sharp=180), t * .42, 3.4, seed)
def leaf(length=.5, colour='holly'):
    """A holly leaf, pointing along +x, curling down a little."""
    top = [(0, 0), (.16, .10), (.24, .22), (.36, .13), (.5, .26), (.64, .13), (.78, .18), (1, 0)]; out = top + [(x, -y) for x, y in top[-2:0:-1]]
    return plate([(x * length, y * length) for x, y in out], .035 * length + .012, colour, .008, 1).put(rot=(PI / 2, 0, 0)).bend(lambda x, y, z: (x, y - (x / length) ** 2 * length * .22 + abs(z) * .35, z))
def holly(s=1, berries=3):
    return [leaf(.5 * s).put(rot=(0, .35, .1)), leaf(.5 * s).put(rot=(0, PI - .35, -.1)), *[ball(.085 * s, 'berry', 8, 6).put((.09 * s * math.sin(k * 2.1), .06 * s, .09 * s * math.cos(k * 2.1))) for k in range(berries)]]
def bow(s=1, colour='gold', tails=True):
    """A ribbon tied in a bow, lying on y = 0, loops along x."""
    out = [box(.2 * s, .17 * s, .2 * s, colour, .06 * s).put((0, .1 * s, 0))]
    for d in (-1, 1):
        out.append(tube([(0, .1 * s, 0), (d * .2 * s, .3 * s, .02 * s), (d * .52 * s, .42 * s, .04 * s), (d * .66 * s, .24 * s, .02 * s), (d * .42 * s, .1 * s, 0), (d * .1 * s, .08 * s, 0)], [.06 * s, .13 * s, .17 * s, .17 * s, .13 * s, .06 * s], colour, 6, 2, flat_=.22, caps=False, sharp=50))
        if tails: out.append(tube([(0, .08 * s, 0), (d * .2 * s, .07 * s, -.26 * s), (d * .42 * s, .03 * s, -.44 * s)], [.05 * s, .1 * s, .12 * s], colour, 6, 2, flat_=.2, sharp=50))
    return out
def carrot(r, length): return lathe([(0, 0), (r * .8, .02 * length), (r, .1 * length), (r * .78, .4 * length), (r * .7, .42 * length), (r * .48, .7 * length), (r * .4, .72 * length), (0, length)], 'orange', 9, 50).put(rot=(-PI / 2 - .06, 0, 0))
def tophat(r, h, band='cloth'):
    return [lathe([(0, 0), (r * 1.62, 0), (r * 1.7, .05 * h), (r * 1.62, .1 * h), (r * 1.02, .12 * h), (r, .16 * h), (r * .96, .6 * h), (r * 1.06, .97 * h), (r * .98, 1.02 * h), (0, h)], 'hatblack', 18, 45), lathe([(r * 1.0, .13 * h), (r * 1.06, .15 * h), (r * 1.04, .36 * h), (r * .97, .38 * h)], band, 18, 45)]
def stripes(path, r, n=12, per=3, turns=1.0, a='white', b='red', caps=True):
    """A stick of candy."""
    return tube(path, r, ([b] * (n // 4) + [a] * (n // 4)) * 2, n, per, twist=turns, caps=caps, sharp=60)


# ---------- hats: they stand on y = 0 and fit a head of about 0.6 ----------
def antler(s, colour='antler'):
    beam = [(s * .3, .1, 0), (s * .46, .5, .06), (s * .8, .86, .1), (s * .86, 1.32, -.06)]
    return [tube(beam, [.105, .09, .075, .035], colour, 7, 3), tube([(s * .5, .55, .06), (s * .34, .9, -.06), (s * .36, 1.2, -.1)], [.07, .06, .03], colour, 6, 2), tube([(s * .78, .84, .1), (s * 1.08, .98, .02), (s * 1.2, 1.24, -.08)], [.065, .055, .028], colour, 6, 2)]
HATS = {
    'santa': lambda: [fluff(.6, .17, seed=1).put((0, .06, 0)), tube([(0, 0, 0), (0, .42, .02), (.04, .82, .04), (.3, 1.12, .03), (.62, .98, 0), (.78, .72, -.02)], [.6, .54, .36, .235, .15, .085], 'cloth', 14, 3, sharp=180, caps=False).bend(lambda x, y, z: (x * (1 + .05 * math.sin(y * 13)), y, z * (1 + .05 * math.sin(y * 13)))), pompom(.215, seed=3).put((.8, .56, -.02))],
    'reindeer': lambda: [antler(-1), antler(1), ball(.235, 'nose', 14, 10).put((0, -.25, -1.0)), *[ball(.17, 'deer', 9, 6, (1.7, .55, 1)).put((s * .62, .06, .06), (0, 0, s * .35)) for s in (-1, 1)], *[ball(.1, 'deer2', 8, 5, (1.8, .5, 1)).put((s * .64, .075, -.02), (.4, 0, s * .35)) for s in (-1, 1)]],
    'star': lambda: [lathe([(.4, 0), (.44, .06), (.34, .13), (.14, .19), (0, .2)], 'gold', 14, 40), tube([(.13 * math.sin(k * 1.05), .17 + k * .0145, .13 * math.cos(k * 1.05)) for k in range(31)], .035, 'silver', 5, 0, sharp=180), gem_star(.62, .3, .34).put((0, .98, 0))],
    'snowman': lambda: [ball(.54, 'snow', 18, 12, (1, .93, 1)).put((0, .4, 0)), carrot(.105, .55).put((0, .42, -.48)), *[ball(.075, 'coal', 8, 6).put((s * .19, .58, -.455)) for s in (-1, 1)], *[ball(.042, 'coal', 6, 4).put((.3 * math.sin(a), .4 - .2 * math.cos(a), -.535 + abs(a) * .09)) for a in (-.95, -.5, 0, .5, .95)], [p.put((0, .79, 0), (.05, 0, .12)) for p in flat(tophat(.31, .56))], [p.put((.3, 1.03, -.15), (0, .6, .9), .55) for p in flat(holly())]],
    'crown': lambda: [crown_band(.6, .34, 6), ball(.54, 'velvet', 14, 8, (1, .72, 1)).put((0, .22, 0))],
    'pudding': lambda: [ball(.67, 'choc', 18, 12, (1, .92, 1)).put((0, .36, 0)), icing(.69, 7).put((0, .36, 0)), *[ball(.055, 'choc2', 6, 4).put((.655 * math.sin(a) * math.cos(e), .36 + .6 * math.sin(e), .655 * math.cos(a) * math.cos(e))) for a, e in [(.4, -.2), (1.5, -.35), (2.4, -.1), (3.3, -.3), (4.2, -.15), (5.2, -.35), (6, -.25)]], [p.put((0, 1.0, 0)) for p in flat(holly(.95))]],
    'elf': lambda: [tube([(0, 0, 0), (0, .5, 0), (.04, .95, .05), (.02, 1.3, .2), (-.12, 1.42, .42)], [.58, .5, .3, .15, .07], ['felt'] * 14, 14, 3, sharp=180, caps=False), elf_collar(.62, 8), ball(.13, 'gold', 10, 8).put((-.15, 1.4, .5)), *[tube([(s * .5, -.12, .04), (s * .84, -.02, .04), (s * 1.2, .16, .02)], [.1, .19, .03], 'skin', 8, 3, flat_=.45, sharp=180) for s in (-1, 1)]],
    'bobble': lambda: [lathe([(.52, -.02), (.63, .02), (.665, .14), (.64, .27), (.57, .3)], 'white', 28, 180, wave=lambda a, k: 1 + (.022 if round(a / (2 * PI) * 28) % 2 else -.022)), lathe([(.59, .26), (.585, .42), (.565, .5), (.545, .56), (.47, .72), (.3, .88), (.0, .95)], ['knit', 'white', 'white', 'knit', 'knit', 'knit'], 28, 180, wave=lambda a, k: 1 + (.014 if round(a / (2 * PI) * 28) % 2 else -.014)), pompom(.25, 'fur', 5).put((0, 1.08, 0))],
}
def gem_star(r1, r2, thick, colour='gold'):
    """A star with ridges, like the one on the tree."""
    o = star(5, r1, r2); v = [(x, y, 0) for x, y in o] + [(0, 0, -thick / 2), (0, 0, thick / 2)]; n = len(o); f = [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]
    return Shape(v, f, colour, 20).bevel(.028, 2, 15)
def crown_band(r, h, points, jewels=True):
    n = points * 8; tip = lambda a: abs(math.cos(a * points / 2)); v, f = [], []
    rows = [(1.0, 0), (1.05, .03), (1.05, .1), (1.0, .14), (1.02, .5), (1.09, 1), (1.045, 1.0), (.965, .5), (.95, .1), (.95, 0)]
    for k, (q, t) in enumerate(rows):
        for i in range(n): a = 2 * PI * i / n; y = t * h if t <= .5 else h * (.62 + 1.15 * tip(a) ** 1.7) * (1 if t == 1 else .5); v.append((r * q * math.sin(a), y, r * q * math.cos(a)))
    for k in range(len(rows)):
        for i in range(n): j = (i + 1) % n; b = (k + 1) % len(rows); f.append((k * n + i, k * n + j, b * n + j, b * n + i))
    out = [Shape(v, f, 'gold', 50)]
    for k, (x, y, z, a) in enumerate(ring(points, r * 1.1)): out.append(ball(.085, 'gold', 9, 6).put((x, h * 1.83, z)))
    if jewels:
        for k, (x, y, z, a) in enumerate(ring(points * 2, r * 1.03)): out.append(ball(.075 if k % 2 else .1, ['bulbr', 'white', 'bulbg', 'white', 'bulbb', 'white'][k % 6], 8, 6, (1, 1, .6)).put((x, h * .34, z), (0, a, 0)))
    return out
def icing(r, drips, colour='icing', low=.18, seed=0):
    """Icing over the top of a ball of size r, running down in drips."""
    n = drips * 7; rnd = random.Random(seed + 3); long = [rnd.uniform(.5, 1) for _ in range(drips)]; v, f = [], []; rows = 4
    def edge(i): k = i // 7; t = (i % 7) / 7; w = .5 - .5 * math.cos(2 * PI * t); return PI / 2 - low + w * .42 * long[k]
    for j in range(rows + 1):
        for i in range(n):
            e = edge(i) * min(j, rows) / rows; q = r * (1.0 + .055 * (1 if j < rows - 1 else .75)); a = 2 * PI * i / n; v.append((q * math.sin(e) * math.sin(a), q * math.cos(e) * .93, q * math.sin(e) * math.cos(a)))
    for i in range(n): e = edge(i) + .02; a = 2 * PI * i / n; q = r * .97; v.append((q * math.sin(e) * math.sin(a), q * math.cos(e) * .93, q * math.sin(e) * math.cos(a)))
    for j in range(rows + 1):
        for i in range(n): k = (i + 1) % n; f.append((j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k))
    return Shape(v, f, colour, 180)
def elf_collar(r, points):
    out = []; n = points * 4
    for t, colour, off in ((.0, 'yellow', 0), (.05, 'cloth', PI / points)):
        v, f = [], []; rows = [(1.0, .14, 0), (1.06 + t, .08, 0), (1.12 + t, -.02, 1), (1.05 + t, -.035, 1), (.95, .02, 0)]
        for q, y, low in rows:
            for i in range(n): a = 2 * PI * i / n + off; w = abs((i % 4) / 2 - 1); v.append((r * (q + low * w * .14) * math.sin(a), y + (.12 if t == 0 else .15) - low * w * .23, r * (q + low * w * .14) * math.cos(a)))
        for k in range(len(rows)):
            for i in range(n): j = (i + 1) % n; b = (k + 1) % len(rows); f.append((k * n + i, b * n + i, b * n + j, k * n + j))
        out.append(Shape(v, f, colour, 40))
    return out


# ---------- scenery ----------
def boughs(y, r, h, points, colour, droop=.26, turn=0, thick=.1):
    """One layer of a fir: branches that stick out and hang a little."""
    n = points * 2; v, f = [], []; rows = [(.16, .1, 0), (.62, -.04, .35), (1.0, -droop, 1), (.985, -droop + thick, .95), (.62, .24 * h, .55), (.3, .62 * h, .25), (.0, h, 0)]
    for q, dy, w in rows[:-1]:
        for i in range(n): a = PI * i / points + turn; e = 1 if i % 2 == 0 else 1 - .3 * w; v.append((r * q * e * math.sin(a), y + dy * 1.0 + (0 if i % 2 == 0 else .16 * w * h * .4), r * q * e * math.cos(a)))
    v.append((0, y + h, 0)); m = len(rows) - 1
    for k in range(m - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    for i in range(n): f.append(((m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n))
    return Shape(v, f, colour, 34)
def snowed(y, r, h, points, turn=0, cover=.82):
    """Snow lying on such a layer."""
    n = points * 2; v, f = [], []; rows = [(cover, -.17, 1), (cover * .97, .02, .95), (.6, .3 * h, .5), (.3, .68 * h, .2)]
    for q, dy, w in rows:
        for i in range(n): a = PI * i / points + turn; e = 1 if i % 2 == 0 else 1 - .42 * w; v.append((r * q * e * math.sin(a), y + dy + (0 if i % 2 == 0 else .18 * w * h * .4) + .05, r * q * e * math.cos(a)))
    v.append((0, y + h * 1.04 + .05, 0)); m = len(rows)
    for k in range(m - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    for i in range(n): f.append(((m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n))
    return Shape(v, f, 'snow', 60)
def trunk(r, h): return lathe([(r * 1.5, -.35), (r * 1.15, 0), (r * .9, h * .5), (r * .8, h)], 'bark', 8, 50)
def tree(): return [trunk(.27, 1), boughs(.95, 1.55, 1.5, 8, 'needle3'), snowed(.95, 1.55, 1.5, 8, 0, .84), boughs(2.0, 1.2, 1.4, 7, 'needle', turn=.3), snowed(2.0, 1.2, 1.4, 7, .3, .82), boughs(3.0, .85, 1.5, 6, 'needle2', turn=.1), snowed(3.0, .85, 1.55, 6, .1, .88)]
def xmas():
    layers = [(.95, 1.8, 1.7, 10, 'needle3'), (1.95, 1.48, 1.6, 9, 'needle'), (2.9, 1.14, 1.5, 8, 'needle'), (3.8, .8, 1.35, 7, 'needle2')]; out = [trunk(.3, 1)]
    for k, (y, r, h, n, c) in enumerate(layers): out.append(boughs(y, r, h, n, c, turn=k * .37))
    path = []
    for k in range(56): t = k / 55; a = t * 5.2 * 2 * PI; y = 1.0 + t * 3.75; r = 1.66 * (1 - t) ** .92 + .1; path.append((r * math.sin(a), y - .08 * math.cos(a * 4), r * math.cos(a)))
    out.append(tube(path, .055, 'gold', 5, 1, sharp=180)); rnd = random.Random(5)
    for k in range(26):
        t = (k + .5) / 26; a = k * 2.399; y = .98 + t * 3.45; r = 1.78 * (1 - t) ** .85 + .16; q = .15 - t * .035; c = ['bulbr', 'gold', 'bulbb', 'bulby', 'bulbg'][k % 5]
        out.append(ball(q, c, 9, 6).put((r * math.sin(a), y, r * math.cos(a)))); out.append(lathe([(q * .35, 0), (q * .35, q * .4), (0, q * .45)], 'gold', 6, 40).put((r * math.sin(a), y + q * .9, r * math.cos(a))))
    out.append(gem_star(.46, .21, .26).put((0, 5.42, 0))); return out
def gable(w, h, d, colour, r=.06): return plate([(-w / 2, 0), (w / 2, 0), (w / 2, h), (0, h + w * .46), (-w / 2, h)], d, colour, r)
def roof(w, d, lift, side):
    """Half a roof of icing, thick and scalloped along its edge."""
    L = w * .5 * 1.36 + .32; n = 6; edge = [(L, d / 2)]
    for k in range(n): z = d / 2 - d * (k + .5) / n; edge += [(L + .17, z + d / n * .28), (L + .2, z), (L + .17, z - d / n * .28), (L - .02, z - d / n * .5)]
    p = plate([(0, d / 2), *edge, (0, -d / 2)], .26, 'icing', .1, 2).put(rot=(PI / 2, 0, 0)); return p.put(rot=(0, 0, -.743)).put((0, lift, 0), size=(side, 1, 1))
def pane(w, h, z): return [box(w + .2, h + .2, .12, 'icing', .05).put((0, 0, z + .02)), box(w, h, .12, 'window', .03).put((0, 0, z - .02)), box(.06, h, .14, 'icing', .02).put((0, 0, z - .03)), box(w, .06, .14, 'icing', .02).put((0, 0, z - .03))]
def house():
    out = [gable(3, 2, 2.6, 'ginger', .07), box(3.5, .35, 3.1, 'snow', .15).put((0, .02, 0)), roof(3, 3.3, 3.5, 1), roof(3, 3.3, 3.5, -1), tube([(0, 3.52, -1.7), (0, 3.6, 0), (0, 3.52, 1.7)], [.16, .2, .16], 'icing', 8, 2, sharp=180)]
    out += [lathe([(0, 0), (.44, 0), (.44, .95), (.4, 1.12), (.28, 1.28), (0, 1.33)], 'choc', 14, 40).put((0, .1, -1.24), size=(1, 1, .22)), ball(.055, 'gold', 7, 5).put((.24, .72, -1.36)), tube([(-.52, .12, -1.33), (-.52, .95, -1.33), (-.36, 1.34, -1.33), (0, 1.52, -1.33), (.36, 1.34, -1.33), (.52, .95, -1.33), (.52, .12, -1.33)], .085, ['white', 'red'] * 4, 8, 3, twist=5, sharp=60)]
    for x in (-1, 1): out += [p.put((x, 1.12, -1.32)) for p in flat(pane(.5, .56, 0))]
    out += [p.put((0, 2.42, -1.3)) for p in (lathe([(0, 0), (.3, 0), (.3, .1), (0, .1)], 'icing', 16, 30).put(rot=(-PI / 2, 0, 0)), lathe([(0, 0), (.21, 0), (.21, .13), (0, .13)], 'window', 14, 30).put(rot=(-PI / 2, 0, 0)))]
    for s in (-1, 1): out += [p.put((s * 1.52, 1.12, 0), (0, -s * PI / 2, 0)) for p in flat(pane(.62, .6, 0))]
    for s in (-1, 1): # candy at the corners, gumdrops along the gable
        out.append(stripes([(s * 1.45, .1, -1.36), (s * 1.45, 1.98, -1.36)], .13, 8, 5, 1.6))
        for k in range(4): t = (k + .6) / 4.3; out.append(lathe([(0, -.03), (.13, 0), (.135, .07), (.09, .17), (0, .2)], ['red', 'yellow', 'green', 'pink'][(k + (s > 0) * 2) % 4], 8, 180).put((s * 1.82 * t, 3.62 - 1.7 * t, -1.6), (-.35, 0, -s * .75)))
    out += [box(.56, 1.15, .56, 'brick', .04).put((.85, 3.15, .5)), box(.7, .16, .7, 'brick2', .04).put((.85, 3.72, .5)), wobble(box(.76, .24, .76, 'snow', .11, 3), .05, 2).put((.85, 3.88, .5))]
    return out
def snowman():
    out = [wobble(ball(.96, 'snow', 18, 12, (1.03, .9, 1.03)), .06, 1.4, 2).put((0, .74, 0)), wobble(ball(.68, 'snow', 16, 11), .045, 1.8, 5).put((0, 1.93, 0)), ball(.48, 'snow', 16, 11).put((0, 2.8, 0)), lathe([(1.35, -.3), (1.25, 0), (.9, .16), (0, .2)], 'snow', 14, 180)]
    out += [carrot(.11, .62).put((0, 2.83, -.42)), *[ball(.07, 'coal', 8, 6).put((s * .17, 2.97, -.41)) for s in (-1, 1)], *[ball(.04, 'coal', 6, 4).put((.25 * math.sin(a), 2.76 - .17 * math.cos(a), -.475 + abs(a) * .07)) for a in (-.9, -.45, 0, .45, .9)], *[ball(.08, 'coal', 8, 6).put((0, y, z)) for y, z in ((2.2, -.62), (1.94, -.68), (1.66, -.64))]]
    out += [tube([(.5 * math.sin(a), 2.44 + .04 * math.sin(a * 2), .5 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .135, ['cloth'] * 8, 8, 1, closed=True, sharp=180), tube([(.28, 2.44, -.46), (.4, 2.1, -.74), (.36, 1.66, -.8)], [.13, .16, .18], 'cloth', 8, 3, flat_=.32, sharp=60), box(.36, .12, .12, 'white', .03).put((.355, 1.72, -.8), (0, 0, .08))]
    for s in (-1, 1): out += [tube([(s * .55, 2.05, 0), (s * 1.0, 2.3, -.05), (s * 1.5, 2.55, -.02)], [.06, .05, .03], 'bark', 6, 2), tube([(s * 1.22, 2.42, -.04), (s * 1.36, 2.68, -.12)], [.035, .02], 'bark', 5, 1), tube([(s * 1.3, 2.46, -.03), (s * 1.58, 2.4, -.12)], [.032, .018], 'bark', 5, 1)]
    out += [[p.put((.02, 3.16, .02), (.06, 0, -.1)) for p in flat(tophat(.34, .62))], [p.put((-.3, 3.35, -.2), (0, 2.4, 1.1), .6) for p in flat(holly())]]; return out
def cane():
    path = [(0, -.2, 0), (0, 1.2, 0), (0, 2.6, 0), (0, 3.7, 0), (.13, 4.3, 0), (.62, 4.66, 0), (1.12, 4.36, 0), (1.26, 3.85, 0)]
    return [stripes(path, .205, 12, 3, 3.1), [p.put((0, 2.75, -.2), (-PI / 2, 0, 0), 1.0) for p in flat(bow(1, 'green'))], lathe([(.62, -.25), (.52, .02), (.3, .14), (0, .18)], 'snow', 10, 180)]
def present(w, h, d, colour, ribbon, tie=1.0, lid=True):
    out = [box(w, h, d, colour, .05).put((0, h / 2, 0))]
    if lid: out.append(box(w * 1.07, h * .24, d * 1.07, colour, .05).put((0, h * .92, 0)))
    H = h * 1.04 if lid else h; q = 1.09 if lid else 1.03
    for a, b in ((w * .17, d * q), (w * q, d * .17)): out += [box(a, H + .04, b, ribbon, .025, 1).put((0, H / 2 + .015, 0))]
    out += [p.put((0, H + .01, 0), (0, .5, 0), tie) for p in flat(bow(1, ribbon))]; return out
def lolly():
    """A swirl on a stick: the stripes bend because the corners do."""
    n, m = 24, 6; v, f, c = [], [], []; prof = [(0, .16), (.3, .17), (.58, .15), (.8, .09), (.92, 0), (.8, -.09), (.58, -.15), (.3, -.17), (0, -.16)]
    for r, z in prof:
        for i in range(n): a = 2 * PI * i / n + r * 1.9 * (1 if z >= 0 else 1); v.append((r * math.sin(a), 3.2 + r * math.cos(a), -z))
    for k in range(len(prof) - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j)); c.append(['pink', 'white', 'pink', 'white', 'yellow', 'white'][(i // 2) % 6] if n == 24 else 'pink')
    s = Shape(v, f, c, 180); s = s.through(('WELD', dict(merge_threshold=.0005)))
    return [s, tube([(0, -.2, 0), (0, 2.4, 0)], .085, 'white', 8, 1), [p.put((0, 2.26, -.08), (-PI / 2, 0, 0), .8) for p in flat(bow(1, 'red'))], lathe([(.45, -.2), (.38, .02), (0, .12)], 'snow', 9, 180)]


if __name__ == '__main__':
    palette()
    for k, make in HATS.items(): toy('hat-' + k, make(), rays=40, keep=1 if k == 'pudding' else .75, far=.25)
    toy('tree', tree(), floor=0, deep=.55, keep=.7, far=.24); toy('xmas', xmas(), floor=0, deep=.5, keep=.5, far=.14); toy('house', house(), floor=0, keep=.6, far=.15); toy('snowman', snowman(), floor=0, deep=.5, keep=.55, far=.15); toy('cane', cane(), floor=0, deep=.45, keep=.65, far=.2)
    toy('present', present(1.6, 1.3, 1.6, 'red', 'gold'), floor=0, deep=.5); toy('present2', present(1.7, 1.0, 1.4, 'green', 'white'), floor=0, deep=.5); toy('present3', present(1.2, 1.5, 1.2, 'purple', 'yellow'), floor=0, deep=.5); toy('lolly', lolly(), floor=0, deep=.45)
    save('common')
