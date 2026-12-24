"""Everything on and around the mini golf holes. Run: python art/golf.py
What balls bounce off has to look exactly as big as js/golf/courses.js says it is.
Hats, gifts, wheels and lanterns are put on in js/golf/models.js, so that each is sent only once."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape
from common import *

H = PI / 2
_box = box
def box(w, h, d, colour, r=.06, seg=1): return _box(w, h, d, colour, r, seg) # one bevel is enough here
def toy(name, *parts, step=.007, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def group(parts, at=(0, 0, 0), rot=(0, 0, 0), size=1): return [p.put(at, rot, size) for p in flat([parts])]
def wheel(r=.38, w=.16, rim='gold', disc='paint', spokes=5, n=12):
    """Stands upright, axle along z."""
    out = [lathe([(r * .74, -w * .4), (r, -w / 2), (r, w / 2), (r * .74, w * .4)], rim, n, 40), lathe([(0, -w * .7), (r * .22, -w * .6), (r * .22, w * .6), (0, w * .7)], rim, 6, 50), lathe([(0, -w * .16), (r * .8, -w * .16)], disc, n, 30), lathe([(r * .8, w * .16), (0, w * .16)], disc, n, 30)]
    out += [box(r * .15, r * .72, w * .62, rim, 0).put((0, r * .42, 0)).put(rot=(0, H, 0)).put(rot=(k * 2 * PI / spokes, 0, 0)).put(rot=(0, H, 0)) for k in range(spokes)]
    return group(out[:4], rot=(H, 0, 0)) + out[4:]
def lantern(s=1):
    return [box(.3 * s, .06 * s, .3 * s, 'iron', 0), box(.22 * s, .32 * s, .22 * s, 'window', 0).put((0, .19 * s, 0)), *[box(.035 * s, .34 * s, .035 * s, 'iron', 0).put((x * .125 * s, .19 * s, z * .125 * s)) for x in (-1, 1) for z in (-1, 1)], lathe([(.24 * s, .35 * s), (.2 * s, .4 * s), (.05 * s, .52 * s), (0, .54 * s)], 'iron', 8, 40), wobble(ball(.2 * s, 'snow', 7, 4, (1, .5, 1)), .02, 4).put((0, .47 * s, 0))]
def wall(w, h, d, rows, cols, inks, r=.05, seed=1):
    """A wall of blocks standing on y = 0, its front face exactly at z = -d / 2. Its joints are the darker core behind."""
    rnd = random.Random(seed); out = []
    for j in range(rows):
        cut = [0, *[(k + (.5 if j % 2 else 0) + rnd.uniform(-.08, .08)) / cols for k in range(0 if j % 2 else 1, cols)], 1]
        for a, b in zip(cut, cut[1:]):
            if b - a > .05: out.append(box((b - a) * w - .03, h / rows - .03, d, rnd.choice(inks), r, 1).put((-w / 2 + (a + b) / 2 * w, h * (j + .5) / rows, 0)))
    return out
def icicles(w, n, long, seed=3):
    rnd = random.Random(seed); return [lathe([(0, -long * rnd.uniform(.4, 1)), (.03, -long * .2), (.055, .02)], 'ice', 5, 180).put((-w / 2 + w * (k + .5) / n + rnd.uniform(-.04, .04), 0, 0)) for k in range(n)]
def gumdrop(r, colour): return lathe([(0, 0), (r, 0), (r * 1.04, r * .5), (r * .72, r * 1.25), (0, r * 1.5)], colour, 10, 180)


# ---------- the windmill: it stands from z = 0 (the side of the tee) to z = 3, the way through is 3 wide ----------
def foot():
    """Stone, exactly the block that balls bounce off: 3 by 3, its front at z = 0."""
    out = [box(2.94, 1.44, 2.94, 'stone2', 0).put((0, .72, 1.5))]
    for z, f, r in ((.09, 1, .045), (2.91, 2, 0)): out += group(wall(3, 1.5, .18, 3, 3, ['stone', 'stone', 'stone2', 'cream'], r, seed=f), (0, 0, z))
    for x in (-1.41, 1.41): out += group(wall(2.68, 1.5, .18, 3, 3, ['stone', 'stone2', 'stone', 'cream'], 0, seed=4 + int(x)), (x, 0, 1.5), (0, H, 0))
    return out + [box(3.12, .16, 3.12, 'wood2', .04).put((0, 1.56, 1.5)), wobble(_box(1.75, .3, 3.0, 'snow', .14, 2).round(1).thin(150), .07, 1.7).put((.72, 1.72, 1.5))]
def mill():
    out = []
    # The arch over the way through.
    arc = [(-1.5, 1.5)] + [(-1.5 * math.cos(a), 1.5 + .62 * math.sin(a)) for a in np.linspace(0, PI, 11)[1:-1]] + [(1.5, 1.5)]
    out.append(plate([(-2.15, 1.5), *arc, (2.15, 1.5), (2.05, 3.06), (-2.05, 3.06)], 2.8, 'ginger', .06).put((0, 0, 1.52)))
    for k in range(11):
        a = PI * (k + .5) / 11; out.append(box(.4, .34, .3, ['brick', 'brick2'][k % 2], .04, 1).put((-1.68 * math.cos(a), 1.5 + .8 * math.sin(a), .14), (0, 0, H - a)))
    out += [tube([(-2.1, 3.0, .1), (-1, 2.86, .08), (0, 3.0, .08), (1, 2.86, .08), (2.1, 3.0, .1)], .07, 'icing', 6, 3, sharp=180)]
    for s in (-1, 1): out.append(wobble(_box(.8, .2, 2.5, 'snow', .09, 2).round(1).thin(120), .05, 1.9, s).put((s * 1.72, 3.08, 1.6)))
    out += [group(gumdrop(.12, ['red', 'yellow', 'green', 'pink', 'blue', 'orange', 'red'][k]), ((k - 3) * .5, 2.62 + .05 * abs(k - 3), .14), (-H, 0, 0)) for k in range(7)]
    # A balcony with a railing of candy.
    C = (0, 0, 1.72); out += [lathe([(0, 3.02), (1.62, 3.02), (1.68, 3.08), (1.68, 3.16), (1.62, 3.2), (0, 3.2)], 'wood', 18, 35).put(C)]
    for x, y, z, a in ring(12, 1.58, 3.2, .1): out.append(tube([(x, y, z), (x, y + .5, z)], .05, ['red', 'red', 'white', 'white'], 4, 0, twist=1, caps=False).put(C))
    out.append(tube([(1.58 * math.sin(a), 3.72, 1.58 * math.cos(a)) for a in np.linspace(0, 2 * PI, 18, endpoint=False)], .065, 'icing', 5, 0, closed=True, sharp=180).put(C))
    # The tower: gingerbread with piping along its eight edges.
    lo, hi, y0, y1 = 1.42, 1.02, 3.2, 6.35; at = lambda y: lo + (hi - lo) * (y - y0) / (y1 - y0)
    out.append(lathe([(lo, y0), (at(4.2), 4.2), (at(5.3), 5.3), (hi, y1)], 'ginger', 8, 25).put(C, (0, PI / 8, 0)))
    for x, y, z, a in ring(8, 1, 0, PI / 8): out.append(tube([(x * lo, y0, z * lo), (x * hi, y1, z * hi)], .06, 'icing', 6, 0, caps=False, sharp=180).put(C))
    for y in (3.26, 5.5): out.append(tube([((at(y) + .015) * .98 * math.sin(a), y + .07 * (k % 2), (at(y) + .015) * .98 * math.cos(a)) for k, a in enumerate(np.linspace(0, 2 * PI, 24, endpoint=False))], .05, 'icing', 5, 0, closed=True, sharp=180).put(C))
    def window(y, r):
        w = [lathe([(r * 1.4, -.02), (r * 1.4, .07), (r, .09), (r, .03)], 'icing', 11, 50), lathe([(0, .035), (r * 1.05, .035)], 'window', 11, 30), box(r * 2, .05, .05, 'icing', 0).put((0, .06, 0)), box(.05, .05, r * 2, 'icing', 0).put((0, .06, 0))]
        return group(w, (0, y, -at(y) * math.cos(PI / 8)), (-H + .12, 0, 0))
    for turn, y in ((PI / 4, 4.55), (-PI / 4, 4.55), (H, 4.2), (-H, 4.2), (PI * .75, 4.6), (-PI * .75, 4.6), (0, 5.72)):
        out += [p.put(C) for p in group(window(y, .2 if turn == 0 else .27), rot=(0, turn, 0))]
    door = [lathe([(0, 0), (.36, 0), (.36, .62), (.25, .88), (0, .98)], 'choc', 12, 40).put(size=(1, 1, .25)), ball(.05, 'gold', 6, 5).put((.2, .45, -.1)), tube([(-.42, 0, -.03), (-.42, .64, -.03), (-.28, .96, -.03), (0, 1.09, -.03), (.28, .96, -.03), (.42, .64, -.03), (.42, 0, -.03)], .06, ['white', 'red'] * 3, 6, 2, twist=4)]
    for t in (0, PI): out += [p.put(C) for p in group([q.put((0, 3.2, -at(3.6) * math.cos(PI / 8) + .02)) for q in door], rot=(0, t, 0))]
    # The roof: red tiles under a thick layer of snow.
    out.append(lathe([(1.0, 6.3), (1.42, 6.16), (1.46, 6.24), (1.2, 6.62), (.78, 7.3), (.3, 8.0), (0, 8.2)], ['darkred', 'red', 'red', 'red', 'red', 'red'], 16, 40).put(C))
    n = 24; prof = [(1.2, 6.7, 1), (1.13, 6.86, .8), (.92, 7.18, .3), (.64, 7.62, .1), (.32, 8.08, 0), (.0, 8.36, 0)]; rnd = random.Random(4); low = [rnd.uniform(-.24, .16) if k % 2 else rnd.uniform(0, .2) for k in range(n)]
    out.append(lathe([(r, y) for r, y, w in prof], 'snow', n, 180).bend(lambda x, y, z: (x, y + low[int(round(math.atan2(x, z) / (2 * PI) * n)) % n] * 1.5 * max(0, (6.9 - y) / .2) if y < 6.9 else y, z)).put(C)); out.append(gem_star(.3, .14, .16).put((0, 8.55, 1.72)))
    out.append(lathe([(.42, 0), (.46, .1), (.36, .22), (.3, .5)], 'wood2', 12, 40).put(rot=(-H, 0, 0)).put((0, 4.05, .52)))
    return out
def sails():
    """Turn around z; a sail that hangs straight down just clears the felt."""
    out = [lathe([(0, .3), (.2, .28), (.34, .16), (.36, 0), (.3, -.14), (0, -.16)], 'gold', 14, 40).put(rot=(-H, 0, 0)), gem_star(.24, .11, .14, 'red').put((0, 0, -.3))]
    for k in range(4):
        arm = [tube([(0, 0, 0), (0, 3.92, 0)], [.115, .065], 'wood2', 6, 0)]; a0, a1, w0, w1 = .95, 3.86, .1, 1.02
        v, f, c, n = [], [], [], 8
        for j in range(n + 1):
            y = a0 + (a1 - a0) * j / n
            for side, z in ((w0, 0), ((w0 + w1) / 2, .13), (w1, .02)): v += [(side, y, z - .015), (side, y, z + .03)]
        for j in range(n):
            ink = 'cloth' if j % 2 == 0 else 'fur'; a, b = j * 6, j * 6 + 6
            for q in (0, 2): f += [[a + q, b + q, b + q + 2, a + q + 2], [a + q + 1, a + q + 3, b + q + 3, b + q + 1]]; c += [ink, ink]
            f += [[a + 4, b + 4, b + 5, a + 5], [a, a + 1, b + 1, b]]; c += [ink, ink]
        arm.append(Shape(v, f, c, 50)); arm += [tube([(w1, a0 - .04, .01), (w1, a1 + .04, .01)], .045, 'wood', 5, 0), *[box(w1 + .28, .075, .07, 'wood', .02, 1).put((w1 / 2 - .1, y, -.03)) for y in np.linspace(a0, a1, 5)], tube([(-.24, a0, 0), (-.24, a1, 0)], .035, 'wood', 5, 0)]
        out += group(arm, rot=(0, 0, k * H))
    return out


# ---------- the train, along x ----------
def engine():
    out = []; X = lambda s, *a: s.put(rot=(0, 0, -H)).put(*a) # stands a turned shape along x
    # The engine.
    out += [box(3.15, .2, 1.1, 'iron', .05).put((2.75, .66, 0)), X(lathe([(0, 0), (.56, 0), (.6, .06), (.6, 1.72), (.0, 1.72)], 'green', 16, 40), (2.05, 1.32, 0)), X(lathe([(.0, 0), (.62, 0), (.65, .05), (.65, .4), (.58, .47), (.3, .53), (0, .55)], 'black', 16, 35), (3.72, 1.32, 0)), X(lathe([(.36, 0), (.4, .03), (.34, .07), (.1, .1), (0, .1)], 'silver', 14, 40), (4.18, 1.32, 0))]
    for x in (2.3, 2.86, 3.42, 3.74): out.append(X(lathe([(.6, -.045), (.645, -.04), (.645, .04), (.6, .045)], 'gold', 16, 30), (x, 1.32, 0)))
    out += [lathe([(.2, 0), (.17, .12), (.16, .42), (.3, .66), (.36, .74), (.34, .8), (.26, .8), (.2, .7)], ['black', 'black', 'red', 'red', 'gold', 'gold', 'black'], 14, 40).put((3.86, 1.86, 0)), lathe([(.27, 0), (.24, .1), (.23, .26), (.15, .38), (0, .43)], 'gold', 12, 50).put((3.06, 1.86, 0)), lathe([(.07, 0), (.1, .12), (.05, .17), (.05, .24), (0, .26)], 'gold', 8, 50).put((2.5, 1.9, 0)), tube([(2.1, 1.98, .02), (2.1, 2.2, .02)], .05, 'gold', 6, 0)]
    # Cab, with a roof that hangs over and a driver's lamp inside.
    cab = plate([(-.6, 0), (.6, 0), (.6, 1.6), (-.6, 1.6)], 1.5, 'red', .06, 2, [[(-.3, .85), (.32, .85), (.32, 1.34), (-.3, 1.34)]]); out += [cab.put((1.5, .74, 0)), box(.62, .5, 1.36, 'window', .02).put((1.51, 1.84, 0)), box(1.24, .12, 1.56, 'gold', .04).put((1.5, 1.42, 0))]
    roof_ = loft([(z, 0, .16 * (1 - (z / .95) ** 2), .8, .075, 5) for z in np.linspace(-.95, .95, 7)], 'green', 12); out += [roof_.put((1.5, 2.4, 0)), wobble(loft([(z, 0, .16 * (1 - (z / .95) ** 2), .74 - .1 * abs(z), .1, 3) for z in np.linspace(-.86, .86, 7)], 'snow', 10, 180), .04, 2).put((1.46, 2.5, 0))]
    # Cow-catcher, buffer beam, lamp and a wreath with a bow.
    out += [box(.16, .3, 1.5, 'red', .04).put((4.2, .7, 0)), *[X(lathe([(.1, 0), (.1, .12), (.16, .13), (.16, .18), (0, .19)], 'silver', 10, 40), (4.26, .72, s * .52)) for s in (-1, 1)]]
    out += [tube([(4.24, .56, z * .62), (4.36, .34, z * .5), (4.6, .12, z * .3)], .05, 'gold', 5, 1) for z in np.linspace(-1, 1, 7)] + [box(.09, .09, 1.35, 'gold', .02).put((4.26, .56, 0)), box(.1, .08, .74, 'gold', .02).put((4.58, .13, 0))]
    out += [box(.24, .28, .26, 'iron', .04).put((4.1, 2.08, 0)), X(lathe([(.15, 0), (.17, .04), (.14, .1), (0, .12)], ['gold', 'lamp', 'lamp'], 12, 50), (4.2, 2.08, 0))]
    out += group([wobble(tube([(.3 * math.sin(a), .3 * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .085, 'holly', 6, 0, closed=True, sharp=30), .05, 5), *[ball(.05, 'berry', 6, 4).put((.3 * math.sin(a), .3 * math.cos(a), -.08)) for a in (.3, 1.7, 2.9, 4.1, 5.4)], group(bow(.5, 'red'), (0, -.3, -.1), (-H, 0, 0))], (4.34, 1.32, 0), (0, -H, 0))
    for s in (-1, 1): out += [box(1.86, .08, .06, 'silver', .02).put((2.78, .3, s * .86)), box(.34, .3, .3, 'iron', .05).put((4.0, .52, s * .66)), tube([(2.2, 1.62, s * .56), (3.9, 1.62, s * .6)], .03, 'gold', 5, 0)]
    return out
def wagon():
    """2.2 long, without its wheels."""
    return [box(2.2, .16, 1.3, 'iron', .04).put((0, .62, 0)), *[box(2.16, .44, .1, 'paint', .03).put((0, .94, s * .64)) for s in (-1, 1)], *[box(.1, .44, 1.3, 'paint', .03).put((s * 1.03, .94, 0)) for s in (-1, 1)], *[box(2.24, .07, .14, 'gold', .02).put((0, 1.18, s * .64)) for s in (-1, 1)], *[box(.14, .07, 1.36, 'gold', .02).put((s * 1.05, 1.18, 0)) for s in (-1, 1)], box(.5, .08, .12, 'iron', 0).put((1.25, .6, 0))]
def sleeper():
    """0.9 of track along x."""
    return [box(.3, .07, 2.05, 'wood2', .02, 1).put((0, .02, 0)), *[box(.92, .06, .09, 'steel', 0).put((0, .085, s * .72)) for s in (-1, 1)], *[box(.2, .05, .2, 'iron', 0).put((0, .06, s * .72)) for s in (-1, 1)]]
def tunnel():
    """Opens towards -x, at x = 0; the hill runs on to x = 13.7."""
    out = [group(wall(1.0, 1.7, .5, 4, 1, ['stone', 'stone2', 'stone'], .06, seed=5 + s), (0, -.1, s * 1.62), (0, H, 0)) for s in (-1, 1)]
    for k in range(13): a = PI * (k + .5) / 13; out.append(box(.62, .42, .46, ['stone', 'stone2', 'stone'][k % 3], .06).put((-.02, 1.6 + 1.62 * math.sin(a), 1.62 * math.cos(a)), (H - a, 0, 0)))
    out += [box(.74, .62, .5, 'cream', .06).put((-.06, 3.26, 0)), gem_star(.24, .11, .12).put((-.46, 3.28, 0), (0, H, 0))]
    hole = lathe([(1.5, 0), (1.5, 5), (0, 5.2)], 'dark', 14, 180).put(rot=(0, 0, -H)).put((.1, 1.5, 0)); hole.f = [q[::-1] for q in hole.f]; out.append(hole)
    n, m = 16, 8; v, f = [], []
    for i in range(m + 1):
        t = i / m; x = .1 + t * 13.6; r = 2.35 + .95 * math.sin(PI * min(1, t * 1.05 + .12)) - 1.6 * max(0, t - .8) / .2; h = 1.52 + .1 * math.sin(t * 7)
        for j in range(n + 1): a = PI * j / n; w = 1 + .06 * math.sin(a * 5 + i * 1.7) + .05 * math.sin(i * 2.3); v.append((x + (.12 * math.sin(a * 7) if i == 0 else 0), -.5 + (r * h * math.sin(a) ** .8 * w if 0 < j < n else 0), r * 1.22 * math.cos(a) * (1 + .1 * (1 - math.sin(a)))))
    for i in range(m):
        for j in range(n): a = i * (n + 1) + j; f.append((a + n + 1, a + n + 2, a + 1, a))
    out.append(Shape(v, f, 'snow', 180))
    # Snow around the mouth, so that the hill does not look hollow.
    ringo = []
    for j in range(n + 1): a = PI * j / n; ringo += [(-.02, 1.55 + 1.75 * math.sin(a) if 0 < j < n else -.3, 1.75 * math.cos(a)), tuple(v[j])]
    out.append(Shape(ringo, [(2 * j + 1, 2 * j + 3, 2 * j + 2, 2 * j) for j in range(n)], 'snow', 60))
    out.append(wobble(tube([(-.12, 1.5 + 2.12 * math.sin(a), 2.12 * math.cos(a)) for a in np.linspace(.35, PI - .35, 9)], [.12, .2, .26, .3, .32, .3, .26, .2, .12], 'snow', 8, 2, sharp=180), .07, 2))
    out += [p.put((-.3, 3.1 - .32 * abs(z) ** 1.6, z)) for z in (-1.1, -.7, -.35, .4, .75, 1.05) for p in icicles(.18, 1, .5, int(z * 20) + 40)]
    out += [box(.5, .07, .12, 'iron', 0).put((-.25, 1.4, s * 1.98)) for s in (-1, 1)]
    return out


# ---------- on the felt ----------
def bar():
    """Of the turning candy: 1.9 to either side. Two make a long one."""
    return tube([(0, .42, -1.9), (0, .42, 0), (0, .42, 1.9)], .35, (['red'] * 3 + ['white'] * 3) * 2, 12, 9, twist=1, caps=False, sharp=60)
def knob(): return lathe([(.35, -.02), (.4, .02), (.4, .12), (.29, .27), (0, .35)], 'gold', 12, 40).put(rot=(H, 0, 0)).put((0, .42, 0), size=(.94, .94, 1))
def hub(): return [lathe([(.38, 0), (.34, .06), (.34, .74), (.54, .84), (.56, .96), (.46, 1.04), (0, 1.08)], ['gold', 'gold', 'gold', 'green', 'gold', 'gold'], 14, 40), group(bow(1.15, 'red', False), (0, 1.04, 0)), ball(.15, 'gold', 8, 6).put((0, 1.32, 0))]
def pudding():
    out = [lathe([(.74, 0), (.92, .12), (1.0, .46), (.95, .74), (.8, 1.0), (.4, 1.2)], 'choc', 20, 180), icing(1.0, 9, low=.5, seed=2).put((0, .46, 0))]
    out.append(lathe([(1.13, .012), (1.09, .05), (.8, .07), (.6, .07)], 'cream', 22, 180, wave=lambda a, k: 1 + .035 * math.sin(a * 5) + .03 * math.sin(a * 3 + 1)))
    for k in range(11): a = k * 2.399; y = .16 + (k * .37 % .4); q = .94 + .06 * min(1, y * 2.2); out.append(ball(.075, 'choc2', 6, 4).put((q * math.sin(a), y, q * math.cos(a))))
    for s in (-1, 1): out += [ball(.15, 'white', 12, 8, (1, 1.18, .6)).put((s * .3, .56, -.93), (0, s * .3, 0)), ball(.085, 'eye', 10, 7, (1, 1.1, .6)).put((s * .285, .56, -1.015), (0, s * .3, 0)), ball(.028, 'lamp', 5, 4).put((s * .285 - .03, .61, -1.065)), ball(.1, 'pink', 8, 5, (1.2, .8, .4)).put((s * .55, .34, -.83), (0, s * .5, 0))]
    out += [tube([(-.16, .36, -.98), (0, .27, -.99), (.16, .36, -.98)], .032, 'choc2', 5, 3), group(holly(1.35), (0, 1.43, 0), (0, .4, 0))]; return out
def cane_post(): return [stripes([(0, 0, 0), (0, 2.5, 0)], .35, 12, 16, 1.7, caps=False), lathe([(.36, 0), (.42, .02), (.4, .09), (.35, .12)], 'gold', 14, 40), lathe([(.35, 0), (.45, .03), (.45, .16), (.35, .2), (.2, .24), (0, .25)], 'gold', 14, 40).put((0, 2.46, 0)), ball(.36, 'red', 14, 9).put((0, 2.98, 0)), wobble(ball(.3, 'snow', 10, 5, (1, .5, 1)), .03, 3).put((0, 3.22, 0))]
def snowman_post():
    """The bottom ball is 1 wide at the height of a golf ball."""
    out = [lathe([(.9, -.05), (1.0, .2), (1.03, .5), (.99, .82), (.84, 1.18), (.55, 1.48), (.0, 1.6)], 'snow', 18, 180), ball(.7, 'snow', 15, 9).put((0, 1.96, 0)), ball(.5, 'snow', 14, 9).put((0, 2.86, 0))]
    out += [carrot(.11, .6).put((0, 2.88, -.44)), *[ball(.075, 'coal', 8, 6).put((s * .18, 3.03, -.42)) for s in (-1, 1)], *[ball(.042, 'coal', 5, 3).put((.26 * math.sin(a), 2.81 - .17 * math.cos(a), -.49 + abs(a) * .07)) for a in (-.9, -.45, 0, .45, .9)], *[ball(.085, 'coal', 8, 6).put((0, y, z)) for y, z in ((2.24, -.63), (1.95, -.7), (1.66, -.66))]]
    out += [tube([(.52 * math.sin(a), 2.5 + .04 * math.sin(a * 2), .52 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .14, 'felt', 8, 1, closed=True, sharp=180), tube([(-.28, 2.5, -.48), (-.42, 2.14, -.76), (-.38, 1.7, -.82)], [.13, .17, .19], 'felt', 8, 3, flat_=.32, sharp=60)]
    for s in (-1, 1): out += [tube([(s * .55, 2.1, 0), (s * 1.0, 2.36 + s * .1, -.1), (s * 1.42, 2.72 + s * .2, -.12)], [.06, .05, .03], 'bark', 6, 2), tube([(s * 1.16, 2.5 + s * .13, -.1), (s * 1.24, 2.82 + s * .16, -.2)], [.035, .02], 'bark', 5, 1)]
    return out
def gift_block(w, d, h=1.5):
    """A wall wrapped as a gift: at the height of a ball exactly w by d."""
    n = max(1, round(w / 3.2)); out = [box(w, h - .3, d, 'paint', .05).put((0, (h - .3) / 2, 0)), box(w + .14, .36, d + .14, 'paint2', .07).put((0, h - .16, 0)), box(w + .05, h - .32, .5, 'gold', .02, 1).put((0, (h - .32) / 2, 0)), box(w + .2, .4, .5, 'gold', .03, 1).put((0, h - .15, 0))]
    for k in range(n):
        x = -w / 2 + w * (k + .5) / n; out += [box(.5, h - .32, d + .05, 'gold', .02, 1).put((x, (h - .32) / 2, 0)), box(.5, .4, d + .2, 'gold', .03, 1).put((x, h - .15, 0)), group(bow(1.35, 'gold'), (x, h + .03, 0), (0, .35 - k * .5, 0))]
    return out
def pit():
    """The chimney to roll into: a flat ring of bricks around a hole of 0.95."""
    out = []; n = 13
    for k in range(n): a = 2 * PI * k / n; out.append(box(.5, .26, .4, ['brick', 'brick2', 'brick'][k % 3], .05, 1).put((1.16 * math.sin(a), .0, 1.16 * math.cos(a)), (0, a, 0)))
    out += [lathe([(1.0, .06), (.96, .08), (.9, -.06)], 'brick2', 22, 40)]
    for a, w in ((.5, .5), (2.6, .7), (4.4, .45)): out.append(wobble(tube([(1.2 * math.sin(a + t), .13, 1.2 * math.cos(a + t)) for t in np.linspace(-w, w, 6)], [.06, .13, .17, .17, .13, .06], 'snow', 6, 2, flat_=1, sharp=180), .04, 3)); 
    return out
def arch_out():
    """Where the ball comes out again, towards +z. The mouth is at z = -0.75, everything else behind it."""
    out = [group(wall(.52, .8, .9, 3, 1, ['brick', 'brick2'], .05, seed=8 + s), (s * 1.0, 0, -1.2)) for s in (-1, 1)]
    for k in range(7): a = PI * (k + .5) / 7; out.append(box(.5, .38, .96, ['brick', 'brick2'][k % 2], .05, 1).put((-1.0 * math.cos(a), .78 + 1.0 * math.sin(a), -1.2), (0, 0, H - a)))
    out += [box(1.7, 1.6, .1, 'dark', 0).put((0, .8, -1.3)), box(1.0, 1.5, .7, 'brick', .05).put((0, 2.4, -1.25)), box(1.2, .2, .9, 'brick2', .05).put((0, 3.14, -1.25)), lathe([(.2, 0), (.24, .06), (.2, .36), (.24, .42), (.17, .42), (.15, .3)], 'brick2', 8, 50).put((-.22, 3.22, -1.25)), lathe([(.2, 0), (.24, .06), (.2, .26), (.24, .32), (.17, .32), (.15, .2)], 'brick2', 8, 50).put((.26, 3.22, -1.25))]
    for y in (1.95, 2.4, 2.85):
        for x in (-.28, .24): out.append(box(.4, .2, .74, 'brick2', 0).put((x + (.08 if y == 2.4 else 0), y, -1.25)))
    out += [wobble(tube([(-1.18 * math.cos(a), .82 + 1.24 * math.sin(a), -1.2) for a in np.linspace(.35, PI - .35, 8)], [.1, .22, .3, .34, .34, .3, .22, .1], 'snow', 8, 2, sharp=180), .06, 2), group(holly(1.5), (0, 1.98, -.66), (H, 0, 0))]; return out
def corner():
    """An ornament on top of the border, where two sides meet."""
    return [lathe([(.36, .62), (.41, .74), (.41, .84), (.3, .9), (.2, .94)], 'gold', 12, 40), lathe([(.17, .9), (.32, 1.03), (.37, 1.22), (.31, 1.42), (.17, 1.55), (0, 1.6)], 'paint', 12, 180), lathe([(.31, 1.44), (.27, 1.53), (.15, 1.63), (.0, 1.67)], 'snow', 12, 180, wave=lambda a, k: 1 + (.1 * math.sin(a * 3) if k == 0 else 0))]
def parcel():
    """A gift for further away."""
    out = [box(1, .8, 1, 'paint', .05).put((0, .4, 0)), box(.2, .84, 1.03, 'gold', 0).put((0, .4, 0)), box(1.03, .84, .2, 'gold', 0).put((0, .4, 0)), ball(.12, 'gold', 6, 4).put((0, .9, 0))]
    for s in (-1, 1): out += [tube([(0, .86, 0), (s * .24, 1.16, .05), (s * .5, 1.1, .08), (s * .42, .88, .05)], [.05, .13, .14, .05], 'gold', 4, 1, flat_=.3, caps=False, sharp=60), tube([(0, .84, 0), (s * .2, .84, -.2), (s * .36, .82, -.4)], [.05, .09, .1], 'gold', 4, 0, flat_=.2, sharp=60)]
    return out
def lump(): return wobble(ball(1, 'snow', 12, 6, (1, .32, .36)), .09, 1.6)
def ball_():
    """Radius 1. The zigzag band and the caps show it rolling."""
    n = 24; lat = [(90, 0), (80, 0), (66, 0), (62, 0), (46, 0), (24, 1), (13, 1), (-13, 1), (-24, 1), (-46, 0), (-62, 0), (-66, 0), (-80, 0), (-90, 0)]; inks = ['gold', 'paint', 'white', 'paint', 'paint', 'paint2', 'white', 'paint2', 'paint', 'paint', 'white', 'paint', 'gold']; v, f, c = [], [], []
    for t, w in lat:
        for i in range(n): e = math.radians(t) + w * .11 * (abs((i % 4) - 2) - 1); a = 2 * PI * i / n; v.append((math.cos(e) * math.sin(a), math.sin(e), math.cos(e) * math.cos(a)))
    for k in range(len(lat) - 1):
        for i in range(n): j = (i + 1) % n; f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j)); c.append(inks[k])
    return Shape(v, f, c, 180).through(('WELD', dict(merge_threshold=.0005)))
def rim(): return lathe([(1.17, -.03), (1.15, .025), (1.08, .055), (1.01, .04), (.99, -.03)], 'silver', 32, 60)
def pole(): return [tube([(0, -.6, 0), (0, 5.2, 0)], .07, ['white', 'white', 'white', 'red', 'red', 'red'], 6, 26, twist=5, caps=False, sharp=60), ball(.19, 'gold', 12, 8).put((0, 5.3, 0)), lathe([(.07, 0), (.13, .03), (.13, .1), (.07, .13)], 'gold', 10, 40).put((0, 5.06, 0))]


# ---------- around the hole ----------
def lamp():
    out = [lathe([(.26, .06), (.2, .16), (.1, .3), (.085, 1.2), (.12, 1.26), (.085, 1.34), (.07, 3.1), (.14, 3.2)], 'iron', 7, 45), *[tube([(0, 2.75, 0), (s * .32, 2.95, 0), (s * .52, 2.72, 0)], .035, 'iron', 4, 1, caps=False) for s in (-1, 1)], group(bow(.75, 'red'), (0, 2.42, -.08), (-H, 0, 0)), lathe([(.5, -.3), (.42, .04), (.2, .12)], 'snow', 9, 180)]; return out
def bench():
    out = [box(2.3, .07, .17, 'wood', .02, 1).put((0, .62, z)) for z in (-.3, -.1, .1)] + [box(2.3, .17, .07, 'wood', .02, 1).put((0, y, .3 + (y - .6) * .22)) for y in (.86, 1.1)]
    for s in (-1, 1): out += [tube([(s * .95, 0, -.36), (s * .95, .3, -.26), (s * .95, .58, -.3)], .05, 'iron', 5, 2), tube([(s * .95, 0, .42), (s * .95, .5, .22), (s * .95, 1.2, .44)], .05, 'iron', 5, 2), box(.08, .06, .66, 'iron', .02, 1).put((s * .95, .57, 0))]
    return out + [wobble(_box(1.5, .13, .5, 'snow', .06, 1).round(1).thin(90), .04, 2).put((-.3, .72, -.08)), wobble(_box(2.2, .1, .16, 'snow', .05, 1).round(1).thin(80), .03, 2).put((0, 1.23, .45))]
def fence():
    """2.4 long, along x."""
    out = [box(2.4, .11, .07, 'wood', .02, 1).put((0, y, .05)) for y in (.32, .72)]
    for k in range(5): x = -.96 + k * .48; out += [plate([(-.13, -.3), (.13, -.3), (.13, .86), (0, 1.04), (-.13, .86)], .08, 'wood', .02, 1).put((x, .02 * (k % 2), 0)), wobble(ball(.17, 'snow', 7, 4, (1, .55, .8)), .02, 3).put((x, .98, .01))]
    return out
def board():
    """The board with the name of the hole: the text goes on z = -0.09, 2.5 by 1.25."""
    out = [*[tube([(s * 1.0, -.5, .06), (s * 1.0, 2.5, .06)], .1, 'wood2', 7, 0) for s in (-1, 1)], box(2.8, 1.5, .12, 'wood', .05).put((0, 1.72, 0)), *[box(2.86, .13, .2, 'wood2', .04, 1).put((0, y, -.01)) for y in (1.0, 2.44)], *[box(.13, 1.5, .2, 'wood2', .04, 1).put((s * 1.4, 1.72, -.01)) for s in (-1, 1)]]
    return out + [wobble(_box(3.1, .24, .5, 'snow', .11, 2).round(1).thin(150), .05, 1.8).put((0, 2.62, 0)), *[p.put((x, 2.44, -.16)) for x in (-1.2, -.75, .5, 1.1) for p in icicles(.2, 1, .3, int(x * 10) + 30)], group(holly(1.3), (-1.3, 2.4, -.18), (-.9, 0, .3)), *[lathe([(.34, -.3), (.26, .06), (0, .16)], 'snow', 8, 180).put((s, 0, .06)) for s in (-1, 1)]]
def penguin():
    out = [lathe([(.26, .08), (.44, .16), (.56, .48), (.54, .82), (.4, 1.14), (.36, 1.3)], 'black', 14, 180, per=2), ball(.4, 'black', 14, 10, (1, .95, 1)).put((0, 1.5, 0)), ball(.5, 'white', 12, 8, (.84, 1.14, .54)).put((0, .63, -.37)), *[ball(.2, 'white', 9, 6, (1, 1.15, .5)).put((s * .15, 1.52, -.3), (0, s * .35, 0)) for s in (-1, 1)], *[ball(.055, 'eye', 7, 5).put((s * .13, 1.56, -.395)) for s in (-1, 1)], lathe([(.1, 0), (.07, .1), (0, .22)], 'orange', 8, 50).put((0, 1.42, -.36), (-H, 0, 0), (1.3, .8, 1))]
    for s in (-1, 1): out += [tube([(s * .5, 1.02, 0), (s * .74, .74, -.03), (s * .78, .42, -.06)], [.09, .15, .07], 'black', 7, 2, flat_=.4, sharp=180), ball(.2, 'orange', 8, 5, (.8, .35, 1.25)).put((s * .22, .06, -.2))]
    return out + [tube([(.4 * math.sin(a), 1.2 + .03 * math.sin(a * 2), .4 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .11, 'cloth', 7, 0, closed=True, sharp=180), tube([(.24, 1.18, -.36), (.32, .92, -.56), (.28, .62, -.6)], [.1, .13, .14], 'cloth', 6, 2, flat_=.35, sharp=60)]
def elf():
    out = [lathe([(.62, .5), (.6, .6), (.42, 1.05), (.3, 1.4)], 'felt', 14, 60, per=2), lathe([(.64, .46), (.7, .5), (.66, .6), (.56, .6)], 'fur', 14, 180), lathe([(.53, .82), (.56, .84), (.53, .94), (.49, .94)], 'black', 14, 40), box(.16, .15, .06, 'gold', .02).put((0, .88, -.55)), ball(.44, 'skin', 14, 9, (1, .96, .96)).put((0, 1.72, 0)), ball(.075, 'pink', 8, 6).put((0, 1.68, -.44)), *[ball(.055, 'eye', 7, 5).put((s * .15, 1.8, -.385)) for s in (-1, 1)], *[ball(.08, 'pink', 7, 4, (1.2, .8, .4)).put((s * .25, 1.64, -.35)) for s in (-1, 1)], tube([(-.12, 1.54, -.4), (0, 1.49, -.43), (.12, 1.54, -.4)], .02, 'darkred', 5, 2)]
    for s in (-1, 1): out += [tube([(s * .2, .5, 0), (s * .21, .14, 0)], .12, ['red', 'red', 'white', 'white'], 8, 2, twist=.01, sharp=60), tube([(s * .21, .1, .1), (s * .21, .1, -.24), (s * .21, .2, -.42), (s * .21, .32, -.4)], [.13, .13, .08, .03], 'felt', 7, 2, sharp=180)]
    out += [tube([(-.3, 1.3, 0), (-.62, 1.38, -.1), (-.78, 1.72, -.14)], [.13, .12, .1], 'felt', 7, 2, sharp=180), ball(.12, 'skin', 8, 6).put((-.8, 1.84, -.15)), tube([(.3, 1.3, 0), (.62, 1.08, -.1), (.66, .92, -.34)], [.13, .12, .1], 'felt', 7, 2, sharp=180), ball(.12, 'skin', 8, 6).put((.66, .9, -.44)), tube([(.66, 1.2, -.46), (.68, .1, -.5)], .035, 'silver', 6, 0), box(.1, .14, .34, 'silver', .04).put((.68, .07, -.62))]; return out
def sled():
    out = []
    for s in (-1, 1): out += [tube([(s * .5, .08, 1.0), (s * .5, .06, -.7), (s * .5, .2, -1.15), (s * .5, .55, -1.2), (s * .5, .62, -.98)], .05, 'gold', 6, 3), *[box(.07, .34, .07, 'gold', .01, 1).put((s * .5, .26, z)) for z in (-.6, .1, .8)]]
    out += [box(.24, .08, 2.0, 'red', .03, 1).put((x, .46, .08)) for x in (-.42, -.14, .14, .42)]; return out
def bulb(): return [lathe([(0, -.32), (.09, -.26), (.12, -.14), (.07, 0)], 'bulbr', 7, 180), lathe([(.06, -.02), (.06, .06), (0, .07)], 'iron', 6, 40)]


# ---------- lighter versions, for further away ----------
def pine():
    """For the woods in the distance."""
    out = [lathe([(.25, -.6), (.22, .7)], 'bark', 5, 50)]
    for q, (r, y, h, i) in enumerate([(1.5, .45, 1.6, 'needle3'), (1.22, 1.35, 1.5, 'needle3'), (.92, 2.2, 1.4, 'needle'), (.62, 3.0, 1.6, 'needle')]):
        tier = lathe([(r, y), (r * .6, y + h * .34), (0, y + h)], i, 10, 180, wave=lambda a, k, q=q: 1 + (.12 if k == 0 else -.2) * math.sin(a * 5)).paint(lambda m, n, c, q=q, y=y, h=h: 'snow' if m[1] > y + h * (.3 if q == 3 else .12) and math.sin(math.atan2(m[0], m[2]) * 2.5 + q * 2) > (-2 if q == 3 and m[1] > y + h * .5 else .1) else c); out.append(tier.put(rot=(0, q * .9, 0)))
    return out
def xmas_far():
    out = [lathe([(.42, -.35), (.26, 1)], 'bark', 6, 50)] + [boughs(y, r, h, n, c, turn=k * .37) for k, (y, r, h, n, c) in enumerate([(.95, 1.8, 1.9, 8, 'needle3'), (2.2, 1.4, 1.8, 7, 'needle'), (3.4, .95, 1.7, 6, 'needle2')])]; path = []
    for k in range(30): t = k / 29; a = t * 4.2 * 2 * PI; r = 1.7 * (1 - t) ** .92 + .1; path.append((r * math.sin(a), 1.0 + t * 3.7, r * math.cos(a)))
    out.append(tube(path, .055, 'gold', 4, 0, caps=False, sharp=180))
    for k in range(18): t = (k + .5) / 18; a = k * 2.399; r = 1.8 * (1 - t) ** .85 + .16; out.append(ball(.17 - t * .04, ['bulbr', 'gold', 'bulbb', 'bulby', 'bulbg'][k % 5], 6, 4).put((r * math.sin(a), .98 + t * 3.45, r * math.cos(a))))
    return out + [gem_star(.46, .21, .26).put((0, 5.42, 0))]
def house_far():
    p2 = lambda w, h: [box(w + .2, h + .2, .1, 'icing', 0), box(w, h, .14, 'window', 0), box(.06, h, .17, 'icing', 0), box(w, .06, .17, 'icing', 0)]
    out = [gable(3, 2, 2.6, 'ginger', .05), box(3.5, .35, 3.1, 'snow', .12, 1).put((0, .02, 0)), roof(3, 3.3, 3.5, 1).thin(200), roof(3, 3.3, 3.5, -1).thin(200), tube([(0, 3.54, -1.7), (0, 3.6, 0), (0, 3.54, 1.7)], .17, 'icing', 6, 0, sharp=180)]
    out += [lathe([(0, 0), (.44, 0), (.44, .95), (.28, 1.28), (0, 1.33)], 'choc', 8, 40).put((0, .1, -1.24), size=(1, 1, .22)), tube([(-.52, .12, -1.33), (-.52, .95, -1.33), (0, 1.5, -1.33), (.52, .95, -1.33), (.52, .12, -1.33)], .09, ['white', 'red'] * 2, 4, 3, twist=4, caps=False)]
    for x in (-1, 1): out += group(p2(.5, .56), (x, 1.12, -1.31)) + group(p2(.62, .6), (x * 1.51, 1.12, 0), (0, H, 0))
    out += [lathe([(.3, 0), (.3, .1), (0, .1)], 'icing', 10, 30).put(rot=(-H, 0, 0)).put((0, 2.42, -1.28)), lathe([(.21, 0), (.21, .14), (0, .14)], 'window', 10, 30).put(rot=(-H, 0, 0)).put((0, 2.42, -1.28))]
    for s in (-1, 1): out += [tube([(s * 1.45, .1, -1.36), (s * 1.45, 1.98, -1.36)], .13, ['red', 'red', 'white', 'white'], 4, 4, twist=1.4, caps=False)] + [ball(.14, ['red', 'yellow', 'green', 'pink'][(k + (s > 0) * 2) % 4], 6, 4).put((s * 1.82 * (k + .6) / 4.3, 3.68 - 1.7 * (k + .6) / 4.3, -1.6)) for k in range(4)]
    return out + [box(.56, 1.15, .56, 'brick', .03, 1).put((.85, 3.15, .5)), box(.76, .3, .76, 'snow', .11, 1).put((.85, 3.85, .5))]


if __name__ == '__main__':
    toy('mill', mill(), floor=1.5, reach=1.1, step=.01); toy('foot', foot(), floor=0, reach=.8, step=.01); toy('sails', sails(), deep=.4, step=.01); toy('engine', engine(), floor=0, reach=1.0); toy('wagon', wagon(), floor=0, reach=1.6); toy('wheel', wheel(), deep=.4); toy('sleeper', sleeper(), floor=0, rays=24); toy('tunnel', tunnel(), floor=-.1, reach=.8, step=.012)
    toy('bar', bar(), floor=0, reach=.7); toy('knob', knob(), deep=.3); toy('hub', hub(), floor=0); toy('pudding', pudding(), floor=0, deep=.5); toy('cane-post', cane_post(), floor=0, deep=.5); toy('snowman-post', snowman_post(), floor=0, deep=.5)
    toy('gift', gift_block(7.1, 2.6), floor=0, reach=.6); toy('pit', pit(), floor=0, reach=.8, step=.01); toy('arch', arch_out(), floor=0, step=.01); toy('corner', corner(), deep=.4); toy('parcel', parcel(), floor=0, rays=24); toy('lump', lump(), deep=.2, rays=24)
    toy('ball', ball_(), deep=.0, rays=8); toy('rim', rim(), deep=.3, rays=24); toy('pole', pole(), deep=.3, rays=24); toy('lantern', lantern(1.9), deep=.4)
    toy('lamp', lamp(), floor=0, reach=.8); toy('bench', bench(), floor=0); toy('fence', fence(), floor=0); toy('board', board(), floor=0); toy('penguin', penguin(), floor=0, deep=.5); toy('elf', elf(), floor=0, deep=.5); toy('sled', sled(), floor=0); toy('bulb', bulb(), deep=.1, rays=8)
    toy('pine', pine(), floor=0, deep=.5, rays=24); toy('xmas-far', xmas_far(), floor=0, deep=.5, step=.014); toy('house-far', house_far(), floor=0, step=.014)
    save('golf')
