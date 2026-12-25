"""Chimney drop: the sleigh and what pulls it, a street of houses with chimneys, and everything that gets in the way. Run: python art/drop.py
The houses have the measures of HOUSES in js/drop/sim.js: x along the street, looking towards +z, where the camera is. Whatever flies goes towards -z."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
from common import stripes, holly, bow, antler, fluff, pompom, carrot, gem_star
import shape

H = PI / 2; BRICK = .32
def box(w, h, d, colour, r=.06, seg=1): return shape.box(w, h, d, colour, r if r > .025 else 0, seg)
def toy(name, *parts, step=.012, back=True, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it. back=False leaves out what looks away from the street."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]
    if not back:
        q = P.reshape(-1, 3, 3); n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; m = q.mean(1); seen = np.repeat(~(((n[:, 2] * .6 + np.abs(n[:, 0]) * .8 < -.05) & (n[:, 2] < 0) & (m[:, 2] < .2)) | ((n[:, 1] < -.3) & (m[:, 1] < .1))), 3); P, N, I, sh = P[seen], N[seen], I[seen], sh[seen]; print(' ' * 14, len(P) // 3)
    shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def around(parts, at=(0, 0, 0)): return [p.put(rot=(0, PI, 0)).put(at) for p in flat(parts)]
def line(pts, r, colour, n=5, per=1, closed=False): return tube(pts, r, colour, n, 0 if closed else per, sharp=180, closed=closed)

# ---------- building bricks; everything looks towards +z ----------
def snow(w, h, d, seed=0, r=.16): return wobble(box(w, h, d, 'snow', r, 1 if w < 2 else 2), .05, 1.3, seed)
def window(x, y, w=.8, h=.95, z=0, frame='white', top=False, shutters=None, ledge=True):
    out = [box(w + .2, h + .2, .12, frame, .04).put((x, y, z)), box(w, h, .1, 'window', 0).put((x, y, z + .05)), box(.06, h, .1, frame, 0).put((x, y, z + .08)), box(w, .06, .1, frame, 0).put((x, y + h * .12, z + .08))]
    if top: out += [lathe([(0, 0), (w / 2 + .1, 0), (w / 2 + .1, .1), (0, .1)], frame, 14, 30, PI).put(rot=(H, 0, 0)).put((x, y + h / 2, z - .02), (0, 0, H)), lathe([(0, 0), (w / 2, 0), (w / 2, .1), (0, .1)], 'window', 12, 30, PI).put(rot=(H, 0, 0)).put((x, y + h / 2, z + .02), (0, 0, H))]
    if ledge: out += [snow(w + .34, .16, .34, x * 3 + y, .07).put((x, y - h / 2 - .1, z + .1))]
    if shutters: out += [box(w * .42, h + .12, .08, shutters, 0).put((x + s * (w * .5 + .1 + w * .21), y, z + .03)) for s in (-1, 1)]
    return out
def door(x, z, w=.95, h=1.7, colour='red', wreath=True):
    out = [box(w + .28, h + .16, .14, 'white', .05).put((x, h / 2 + .06, z)), box(w, h, .12, colour, .04).put((x, h / 2 + .02, z + .06)), ball(.06, 'gold', 7, 5).put((x + w * .34, h * .46, z + .16)), snow(w + .7, .2, .6, 3, .09).put((x, .06, z + .3))]
    if wreath: out += [tube([(x + .23 * math.sin(a), h * .68 + .23 * math.cos(a), z + .17) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .085, 'needle2', 5, 0, closed=True, sharp=50), *[ball(.045, 'berry', 5, 3).put((x + .23 * math.sin(a), h * .68 + .23 * math.cos(a), z + .25)) for a in (.6, 2.4, 4.4)]]
    return out + [snow(w + .6, .18, .5, 8, .08).put((x, h + .22, z + .16))]
def icicles(x0, x1, y, z, seed=1, step=.34):
    rnd = random.Random(seed); out = []; x = x0
    while x < x1: l = rnd.uniform(.14, .44); out.append(lathe([(0, -l), (.055, 0)], 'ice', 4, 60).put((x, y, z))); x += step * rnd.uniform(.7, 1.6)
    return out
def lights(pts, colours=('bulbr', 'bulby', 'bulbg', 'bulbb'), r=.085, sag=.16):
    """A string of fairy lights from point to point. They go on when the house has had its present."""
    out = []; k = 0
    for a, b in zip(pts, pts[1:]):
        a, b = np.array(a, float), np.array(b, float); n = max(2, int(np.linalg.norm(b - a) / .42))
        for i in range(n): t = i / n; p = a + (b - a) * t; p[1] -= sag * math.sin(PI * ((t * 2) % 1)); out.append(ball(r * 1.2, colours[k % len(colours)], 4, 2, (1, 1.25, 1)).put(tuple(p))); k += 1
    return out
def slab(pts, z0, z1, colour, r=.05): return plate(pts, z1 - z0, colour, r, 1).put((0, 0, (z0 + z1) / 2))
def thick(line_, t):
    """The outline of a layer t thick on top of a line from left to right, rounded at its ends."""
    p = [np.array(q, float) for q in line_]; up = []
    for k in range(len(p)): a, b = p[max(0, k - 1)], p[min(len(p) - 1, k + 1)]; d = (b - a) / np.linalg.norm(b - a); up.append(p[k] + np.array((-d[1], d[0])) * t * (1 if 0 < k < len(p) - 1 else .72))
    return [tuple(q) for q in p] + [tuple(q) for q in up[::-1]]
def along(w, top, eave, ridge, d, tile, seed=0):
    """A roof with its ridge along the street, half as wide as w at the eaves and top at the ridge: a big slope full of snow towards us."""
    out = []; v = lambda s, x, y, z: (x, y, z); rows = [(w, eave, d), (w - .04, eave + .2, d - .08), (top, ridge - .2, .34), (top - .16, ridge, 0)]
    def shell(grow, colour, lo=0, amp=0, cols=12):
        vs, f = [], []; prof = [(d + grow * .1, eave - .16 + lo), (d + grow * .7, eave + lo + grow * .4), (d * .52 + grow * .55, (eave + ridge) / 2 + grow * .75), (.32, ridge + grow * .75 - .14), (0, ridge + grow)]; prof = prof + [(-z, y) for z, y in prof[-2::-1]]
        for z, y in prof:
            t = max(0, min(1, (y - eave) / (ridge - eave))); h = w + (top - w) * t + grow * .35
            for i in range(cols + 1): q = i / cols * 2 - 1; vs.append((h * q, y, z))
        m = cols + 1
        for j in range(len(prof) - 1):
            for i in range(cols): f.append((j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i))
        for s in (0, cols): q = [j * m + s for j in range(len(prof))]; f.append(q if s else q[::-1])
        f.append([i for i in range(m)][::-1]); f.append([(len(prof) - 1) * m + i for i in range(m)]); s = Shape(vs, [q for q in f], colour, 40)
        if amp:
            rnd = random.Random(seed); bump = [rnd.uniform(-1, 1) for _ in range(40)]
            s = s.bend(lambda x, y, z: (x, y - (amp * (.55 + .45 * math.sin(x * 2.1 + seed) + .5 * bump[int((x + 20) * 1.7) % 40]) if abs(z) > d - .1 and y < eave + .2 else 0) + .05 * math.sin(x * 1.7 + z * 2 + seed), z))
        return s
    return [shell(-.02, tile, -.02), shell(.2, 'snow', .12, .2, 14)]
def across(w, eave, tip, peak, d, tile, seed=0):
    """A roof with its gable towards the street."""
    lo = [(-w - .06, eave - .14), (-tip, peak - .22), (tip, peak - .22), (w + .06, eave - .14)]; out = [slab(thick(lo, .16), -d, d + .14, tile, .03)]
    s = slab(thick([(-w - .02, eave + .06), (-w * .5 - tip * .5, (eave + peak) / 2 - .05), (-tip, peak - .1), (tip, peak - .1), (w * .5 + tip * .5, (eave + peak) / 2 - .05), (w + .02, eave + .06)], .26), -d - .05, d + .24, 'snow', .11); return out + [wobble(s, .05, 1.2, seed)]
def house_front(w, eave, d, colour, tip=None, peak=None):
    pts = [(-w, 0), (w, 0), (w, eave)] + ([(tip, peak - .25), (-tip, peak - .25)] if peak else []) + [(-w, eave)]; return slab(pts, -d, d, colour, .05)
def pot(x, top, half, base, kind='wide'):
    """A chimney. half: half the opening. You see from its shape what it is worth: brick is wide, candy is narrow, gold is worth most, and coal had better stay empty."""
    o = half + BRICK; h = top - base; out = []; wide = kind in ('wide', 'coal', 'gold')
    if wide:
        a, b = {'wide': ('brick', 'brick2'), 'coal': ('coal', 'iron'), 'gold': ('gold', 'brass')}[kind]; D = .95 if kind != 'gold' else .85
        for s in (-1, 1): out += [box(BRICK, h, 2 * D, a, .04).put((x + s * (o - BRICK / 2), base + h / 2, 0)), box(2 * half + .1, h, BRICK, a, .04).put((x, base + h / 2, s * (D - BRICK / 2)))]
        for k in range(int(h / .3)): # courses of brick that stick out a little, each its own way
            y = base + .2 + k * .3; rnd = random.Random(k * 7 + int(x * 10))
            if y > top - .4: break
            for j in range(3): q = (j - 1 + (.5 if k % 2 else 0)) * (2 * o / 3); q = max(-o + .3, min(o - .3, q)); out.append(box(.52 * o / 1.1, .2, .08, b if rnd.random() < .5 else a, 0).put((x + q, y, D)))
        for s in (-1, 1): out += [box(BRICK + .14, .3, 2 * D + .16, b, .05).put((x + s * (o - BRICK / 2 + .02), top - .17, 0)), box(2 * o + .1, .3, BRICK + .14, b, .05).put((x, top - .17, s * (D - BRICK / 2 + .02)))]
        if kind != 'coal':
            for s in (-1, 1): out += [wobble(box(BRICK + .2, .2, 2 * D + .24, 'snow', .09, 2), .04, 2, x + s).put((x + s * (o - BRICK / 2 + .03), top + .02, 0))]
            out += [wobble(box(2 * o, .2, BRICK + .2, 'snow', .09, 2), .05, 2, x).put((x, top + .02, -(D - BRICK / 2 + .03))), wobble(box(2 * o, .13, BRICK + .16, 'snow', .06, 2), .04, 2, x + 4).put((x, top - .03, D - BRICK / 2 + .03))]
        if kind == 'gold': out += [q.put((x, base + h * .52, D + .08)) for q in [gem_star(.42, .2, .22, 'white')]]
        out += [box(2 * half, .06, 2 * D - .5, 'lamp', 0).put((x, top - .42, 0))]
    else: # a stick of candy with a hole in it
        n = 12; out += [tube([(x, base - .3, 0), (x, base + h * .5, 0), (x, top - .1, 0)], o - .06, (['red'] * 2 + ['white'] * 2) * 3, n, 4, twist=max(.3, h * .22), caps=False, sharp=60), lathe([(o - .02, -.26), (o + .1, -.2), (o + .1, -.02), (o, .05), (half + .03, .04), (half, -.1), (half, -.5), (0, -.5)], ['white', 'white', 'white', 'white', 'white', 'dark', 'lamp'], n, 45).put((x, top, 0)), wobble(lathe([(o + .06, -.03), (o + .1, .06), (o - .02, .13), (half + .04, .08), (half + .04, 0)], 'snow', n, 180), .03, 2, x).put((x, top, 0))]
    return out
def ground(w, d=2.3, seed=0): return wobble(loft([(-d, 0, -.35, w + .1, .42, 3), (-.5, 0, -.3, w + .5, .62, 3), (d - .3, 0, -.32, w + .45, .55, 3), (d + .35, 0, -.42, w + .1, .4, 3)], 'snow', 20, 180), .06, .8, seed)

# ---------- the houses ----------
def cottage():
    w, d = 3.02, 1.7; out = [house_front(w, 2.75, d, 'paint'), box(2 * w + .16, .5, 2 * d + .16, 'stone', .06).put((0, .2, 0)), along(3.42, 2.82, 2.42, 4.78, 2.25, 'brick2', 1), pot(1.5, 6.4, 1.05, 4.2), ground(3.4)]
    for x in (-w, w): out += [box(.24, 2.6, .24, 'paint3', .04).put((x * .985, 1.4, d))]
    return out + [box(2 * w, .16, .1, 'paint3', .03).put((0, 2.45, d + .02)), window(-1.95, 1.42, .92, .95, d, shutters='paint2'), window(1.95, 1.42, .92, .95, d, shutters='paint2'), door(0, d, colour='paint2'), icicles(-3.2, 3.2, 2.2, 2.36, 4), lights([(-3.35, 2.42, 2.42), (-1.7, 2.42, 2.46), (0, 2.42, 2.46), (1.7, 2.42, 2.46), (3.35, 2.42, 2.42)]), ]
def igloo():
    R = 2.82; s = lathe([(R, -.2), (R, .5), (R * .955, 1.35), (R * .84, 2.05), (R * .66, 2.65), (R * .42, 3.08), (R * .2, 3.28), (0, 3.34)], 'snow', 26, 60); out = [s, ground(2.9, 2.4, 3)]
    for y, r in ((.62, 2.83), (1.28, 2.74), (1.9, 2.47), (2.48, 2.08)): out.append(line([(r * math.sin(a), y, r * math.cos(a)) for a in np.linspace(-1.75, 1.75, 17)], .04, 'yeti2', 4, 0))
    for j, (y0, y1, r0, r1) in enumerate(((.02, .62, 2.83, 2.83), (.62, 1.28, 2.83, 2.74), (1.28, 1.9, 2.74, 2.47), (1.9, 2.48, 2.47, 2.08))):
        for k in range(-3, 4):
            a = (k + (.5 if j % 2 else 0)) * .46
            if abs(a) > .42 or j > 2: out.append(line([(r0 * math.sin(a), y0, r0 * math.cos(a)), (r1 * math.sin(a), y1, r1 * math.cos(a))], .035, 'yeti2', 4, 0))
    arch = [(-.98, 0), (-.95, .7), (-.68, 1.24), (0, 1.5), (.68, 1.24), (.95, .7), (.98, 0)]; inner = [(.62, 0), (.6, .62), (.42, .95), (0, 1.12), (-.42, .95), (-.6, .62), (-.62, 0)]
    out += [slab(arch + inner, 1.9, 3.5, 'snow', .09), slab(inner[::-1], 2.4, 3.0, 'window', 0), wobble(slab(arch + [(.8, 0), (.77, .66), (.55, 1.08), (0, 1.3), (-.55, 1.08), (-.77, .66), (-.8, 0)], 3.3, 3.62, 'yeti2', .06), .02)]
    out += [lights([(1.02 * math.sin(a) if abs(a) < 1.4 else (1.02 if a > 0 else -1.02), 1.6 * max(0, math.cos(a)) + .1, 3.55) for a in np.linspace(-1.5, 1.5, 6)], sag=0), pot(0, 4.6, 1.0, 2.9)]
    return out + [tube([(1.9, .1, 2.6), (1.9, 2.2, 2.6)], .05, 'wood2', 6, 1), slab([(0, 0), (1.0, .28), (0, .56)], -.03, .03, 'paint2', .02).put((1.93, 1.6, 2.6))] # a flag by the door
def town():
    w, d = 2.1, 1.65; out = [house_front(w, 6.55, d, 'paint', .5, 9.2), box(2 * w + .16, .6, 2 * d + .16, 'stone', .06).put((0, .24, 0)), across(2.3, 6.42, .5, 9.18, d + .22, 'brick2', 5), pot(1.35, 10.4, .78, 7.4, 'slim'), ground(2.3, 2.3, 5)]
    for y in (2.55, 4.6, 6.5): out.append(box(2 * w + .12, .16, .16, 'white', .04).put((0, y, d)))
    for x in (-w, w): out.append(box(.22, 6.3, .2, 'paint3', .04).put((x * .98, 3.3, d)))
    for y in (3.6, 5.55): out += [window(x, y, .74, .98, d, top=False, shutters='paint2') for x in (-1.05, 1.05)]
    out += [window(-1.0, 1.55, 1.05, 1.05, d), door(.95, d, .9, 1.65, 'paint2'), lathe([(0, 0), (.44, 0), (.44, .1), (0, .1)], 'white', 16, 30).put((0, 7.55, d), (H, 0, 0)), lathe([(0, 0), (.33, 0), (.33, .13), (0, .13)], 'window', 14, 30).put((0, 7.55, d), (H, 0, 0))]
    return out + [icicles(-2.2, -1.0, 6.3, d + .3, 2, .3), icicles(1.3, 2.2, 6.3, d + .3, 9, .3), lights([(-2.3, 6.3, d + .34), (-1.4, 7.75, d + .4), (-.45, 9.12, d + .4), (.45, 9.12, d + .4), (1.4, 7.75, d + .4), (2.3, 6.3, d + .34)], sag=.05), lights([(-2.05, 2.62, d + .16), (0, 2.62, d + .16), (2.05, 2.62, d + .16)])]
def long():
    """The toy shop: a striped awning, a window full of toys, and a weathercock."""
    w, d = 4.92, 1.75; out = [house_front(w, 3.35, d, 'paint'), box(2 * w + .16, .5, 2 * d + .16, 'stone', .06).put((0, .2, 0)), along(5.32, 4.72, 3.02, 5.46, 2.3, 'brick2', 7), pot(-3, 7.0, 1.05, 4.9), pot(3, 7.3, .78, 4.9, 'slim'), ground(5.3, 2.4, 7)]
    for x in (-w, -2.0, 2.0, w): out.append(box(.24, 3.2, .22, 'paint3', .04).put((x * .985, 1.7, d)))
    out += [box(3.2, 1.75, .14, 'white', .05).put((0, 1.42, d)), box(2.95, 1.5, .12, 'window', .02, 1).put((0, 1.42, d + .05)), box(3.3, .3, .5, 'wood2', .06).put((0, .52, d + .2))]
    for k in range(9): x = (k - 4) * .4; out.append(wobble(box(.4, .07, 1.0, 'red' if k % 2 else 'white', .02, 1), 0).put((x, 2.52, d + .42), (.5, 0, 0))); out.append(lathe([(0, 0), (.2, 0), (.2, .06), (0, .06)], 'red' if k % 2 else 'white', 8, 30, PI).put(rot=(H, 0, 0)).put((x, 2.3, d + .84), (0, 0, -H)))
    toys = [ball(.24, 'red', 10, 7).put((-1.1, .95, d + .3)), ball(.2, 'wood', 9, 7).put((-.4, 1.2, d + .3)), blob([(-.4, .86, 0, .22), (-.56, 1.36, 0, .09), (-.24, 1.36, 0, .09)], 'wood', 160, .06).put((0, 0, d + .3)), *[ball(.03, 'eye', 5, 4).put((-.4 + s * .07, 1.24, d + .49)) for s in (-1, 1)], box(.42, .42, .3, 'green', .04).put((.3, .9, d + .3)), box(.1, .44, .32, 'gold', .01, 1).put((.3, .9, d + .3)), lathe([(.02, 0), (.2, .2), (.26, .32), (.05, .42), (.03, .56), (0, .57)], ['yellow', 'blue', 'red', 'red', 'gold'], 10, 40).put((1.0, .7, d + .32))]
    out += toys + [window(-3.45, 1.6, 1.05, 1.1, d, shutters='paint2'), door(3.4, d, 1.0, 1.85, 'paint2'), icicles(-5.1, -2, 2.8, 2.42, 4), icicles(2, 5.1, 2.8, 2.42, 6)]
    return out + [lights([(-5.25, 3.0, 2.5), (-3.5, 3.0, 2.54), (-1.75, 3.0, 2.54), (0, 3.0, 2.54), (1.75, 3.0, 2.54), (3.5, 3.0, 2.54), (5.25, 3.0, 2.5)]), weathercock()]
def weathercock():
    out = [tube([(0, 5.3, 0), (0, 6.9, 0)], .06, 'iron', 6, 1), tube([(-.55, 6.35, 0), (.55, 6.35, 0)], .035, 'iron', 5, 1), tube([(0, 6.35, -.5), (0, 6.35, .5)], .035, 'iron', 5, 1), ball(.12, 'gold', 8, 6).put((0, 6.6, 0)), wobble(ball(.3, 'snow', 10, 6, (1, .5, 1)), .04).put((0, 5.72, 0))]
    bird = [(-.62, .55), (-.74, .86), (-.5, .98), (-.42, .7), (-.18, .46), (.12, .5), (.26, .78), (.3, .98), (.46, .98), (.52, .8), (.66, .74), (.5, .66), (.44, .3), (.2, .06), (.04, 0), (-.04, 0), (-.3, .1), (-.5, .3)]; return out + [slab(bird, -.06, .06, 'gold', .03).put((0, 6.72, 0)), slab([(.28, .96), (.24, 1.12), (.34, 1.06), (.38, 1.18), (.44, 1.05), (.5, 1.1), (.46, .96)], -.05, .05, 'red', .02).put((0, 6.72, 0))]
def villa():
    w, d = 3.3, 1.75; out = [house_front(w, 5.15, d, 'paint'), box(2 * w + .2, .6, 2 * d + .2, 'stone', .06).put((0, .24, 0)), along(3.82, 2.82, 4.82, 7.46, 2.3, 'knit', 9), pot(-.9, 9.2, .85, 6.9, 'gold'), ground(3.8, 2.4, 9), box(2 * w + .24, .22, 2 * d + .24, 'white', .05).put((0, 2.8, 0)), box(2 * w + .24, .22, 2 * d + .24, 'white', .05).put((0, 4.78, 0))]
    for x in (-2.35, 2.35): out += [window(x, 1.62, .9, 1.2, d, shutters='paint2'), window(x, 3.85, .9, 1.05, d, shutters='paint2')]
    for x in (-1.15, 1.15): out += [tube([(x, .3, d + .62), (x, 2.5, d + .62)], .15, 'white', 10, 1), box(.42, .16, .42, 'white', .04).put((x, .4, d + .62)), box(.42, .16, .42, 'white', .04).put((x, 2.52, d + .62))]
    out += [door(0, d, 1.15, 1.95, 'darkred'), box(2.9, .2, 1.1, 'white', .05).put((0, 2.7, d + .4)), *[box(.08, .5, .08, 'white', .02, 1).put((x, 3.02, d + .86)) for x in np.linspace(-1.3, 1.3, 8)], box(2.8, .1, .16, 'gold', .03).put((0, 3.3, d + .86)), window(0, 3.8, 1.0, 1.2, d, ledge=False)]
    garland = [(-1.35, 3.3), (-.9, 3.08), (-.45, 3.3), (0, 3.08), (.45, 3.3), (.9, 3.08), (1.35, 3.3)]; out += [tube([(x, y, d + .96) for x, y in garland], .1, 'needle2', 6, 2, sharp=40), *[p.put((x, 3.32, d + 1.0), (H, 0, 0), .34) for x in (-1.35, -.45, .45, 1.35) for p in flat(bow(1, 'red', False))]]
    out += [icicles(-3.5, 3.5, 4.62, 2.42, 12), lights([(-3.75, 4.8, 2.5), (-1.9, 4.8, 2.54), (0, 4.8, 2.54), (1.9, 4.8, 2.54), (3.75, 4.8, 2.5)], ('bulby',))]
    return out
def grump():
    """Nobody is good in here: a crooked house with a face that does not like presents."""
    lean = lambda parts: [p.bend(lambda x, y, z: (x + .16 * math.sin(y * .55) * min(1, y / 3), y, z)) for p in flat(parts)]; w, d = 2.5, 1.6
    out = [house_front(w, 4.3, d, 'yetinose', .42, 7.6), across(2.82, 4.24, .45, 7.55, d + .2, 'coal', 11)[0], wobble(slab([(-2.1, 5.35), (-1.0, 6.55), (-.85, 6.75), (-1.1, 6.72), (-2.25, 5.5)], -1.5, 1.95, 'snow', .08), .05, 2), wobble(slab([(.75, 7.1), (1.6, 6.05), (1.72, 6.25), (.95, 7.25)], -1.2, 1.95, 'snow', .08), .05, 2, 4)]
    for s in (-1, 1): # eyes, and the brows over them
        out += [slab([(s * .5, 3.35), (s * 1.9, 3.75), (s * 1.85, 4.75), (s * .55, 4.45)][::s], d - .04, d + .06, 'coal', .03), slab([(s * .62, 3.5), (s * 1.75, 3.85), (s * 1.7, 4.55), (s * .66, 4.28)][::s], d + .02, d + .1, 'window', .01), ball(.2, 'dark', 9, 6, (1, 1, .4)).put((s * 1.02, 3.95, d + .12)), box(1.75, .3, .34, 'coal', .08).put((s * 1.15, 4.72, d + .16), (0, 0, s * .3))]
    mouth = [(-1.35, .35), (-1.3, 1.45), (-.75, 2.05), (0, 2.25), (.75, 2.05), (1.3, 1.45), (1.35, .35), (.95, .3), (.9, 1.2), (.5, 1.62), (0, 1.75), (-.5, 1.62), (-.9, 1.2), (-.95, .3)]; out += [slab([(-.95, .1), (.95, .1), (.9, 1.2), (.5, 1.62), (0, 1.75), (-.5, 1.62), (-.9, 1.2)], d - .02, d + .05, 'dark', .01), slab(mouth, d, d + .22, 'coal', .06)]
    for k in range(5): x = (k - 2) * .36; y = 1.72 - .3 * abs(k - 2) * .8; out.append(lathe([(0, -.42), (.15, 0), (0, .05)], 'cream', 6, 40).put((x, y, d + .1)))
    out += [lathe([(0, 0), (.3, .2), (.36, .6), (0, .9)], 'yetinose', 7, 40).put((0, 2.6, d + .05), (.35, 0, 0))]
    return lean(out) + [pot(1.2, 8.7, 1.0, 5.6, 'coal'), ground(2.8, 2.3, 11), *[tube([(x, 0, 2.4), (x + .1, 1.0, 2.45)], [.1, .05], 'bark', 5, 1) for x in (-2.6, -2.1, 2.1, 2.6)], tube([(-2.7, .6, 2.45), (-2, .7, 2.45)], .05, 'bark', 5, 1), tube([(2.0, .55, 2.45), (2.7, .75, 2.45)], .05, 'bark', 5, 1)]
def no(): return [box(.9, .5, .14, 'wood2', .04), letters('NO!', .42, .06, 'white', 0).put((0, 0, .1))]
def church():
    d = 1.7; out = [box(5.7, 4.3, 2 * d, 'paint', .06).put((-1.75, 2.1, 0)), ground(4.6, 2.4, 13), box(3.0, 9.4, 3.2, 'paint', .07).put((3, 4.6, .1)), box(3.2, .6, 3.4, 'stone', .06).put((3, .3, .1)), pot(-2.4, 7.7, .78, 5.6, 'slim')]
    out += [p.put((-1.72, 0, 0)) for p in along(2.94, 2.6, 3.92, 6.18, 2.2, 'brick2', 13)]
    out += [box(3.4, .26, 3.6, 'white', .06).put((3, 6.35, .1)), box(3.5, .3, 3.7, 'white', .06).put((3, 9.3, .1)), lathe([(2.42, 0), (2.3, .12), (1.45, 1.5), (.75, 2.75), (.12, 3.85), (0, 3.9)], 'mint', 4, 30).put((3, 9.4, .1), (0, PI / 4, 0)), wobble(lathe([(2.34, .06), (2.24, .32), (1.7, 1.2), (1.42, 1.4)], 'snow', 4, 40).put((3, 9.44, .1), (0, PI / 4, 0)), .06, 1.5, 3), ball(.17, 'gold', 9, 7).put((3, 13.3, .1)), snow(3.3, .3, 3.5, 5, .12).put((3, 9.5, .1))]
    out += [lathe([(0, 0), (.86, 0), (.86, .12), (0, .12)], 'white', 20, 30).put((3, 7.85, 1.7), (H, 0, 0)), lathe([(0, 0), (.72, 0), (.72, .15), (0, .15)], 'window', 20, 30).put((3, 7.85, 1.7), (H, 0, 0)), box(.09, .55, .05, 'black', .02, 1).put((3, 8.08, 1.9)), box(.42, .09, .05, 'black', .02, 1).put((3.18, 7.85, 1.9))]
    for x in (-3.7, -2.1, -.5): out += window(x, 1.85, .75, 1.35, d, top=True)
    out += [*[p.put((3, 0, 0)) for p in flat(door(0, 1.72, 1.25, 2.0, 'red'))], window(3, 4.6, .8, 1.3, 1.7, top=True), lights([(-4.6, 3.85, 2.4), (-3.1, 3.85, 2.44), (-1.6, 3.85, 2.44), (-.1, 3.85, 2.44), (1.3, 3.85, 2.4)]), lights([(1.35, 6.5, 2.0), (3, 6.5, 2.02), (4.65, 6.5, 2.0)]), icicles(-4.4, 1.0, 3.7, 2.3, 21)]
    return out
def mill():
    """Stands behind the line where the sleighs fly, so that its sails turn right there."""
    out = [lathe([(2.0, -.1), (1.95, .6), (1.72, 3), (1.42, 6), (1.3, 7.0)], ['stone', 'paint', 'paint', 'paint'], 10, 40), lathe([(1.45, 0), (1.5, .16), (1.2, .7), (.7, 1.3), (0, 1.62)], 'brick2', 12, 40).put((0, 6.95, 0)), wobble(lathe([(1.32, .66), (1.16, .98), (.72, 1.5), (0, 1.86)], 'snow', 12, 180), .05, 1.4).put((0, 6.95, 0)), lathe([(2.35, 2.5), (2.4, 2.62), (2.35, 2.72), (1.5, 2.74)], 'wood', 14, 40), wobble(lathe([(2.36, 2.72), (2.3, 2.86), (1.6, 2.9)], 'snow', 14, 180), .04, 1.5)]
    out += [tube([(2.3 * math.sin(a), 3.3, 2.3 * math.cos(a)) for a in np.linspace(-1.7, 1.7, 12)], .05, 'wood2', 5, 0), *[tube([(2.3 * math.sin(a), 2.7, 2.3 * math.cos(a)), (2.3 * math.sin(a), 3.3, 2.3 * math.cos(a))], .045, 'wood2', 5, 1) for a in np.linspace(-1.7, 1.7, 8)], tube([(0, 7.4, .9), (0, 7.4, 2.05)], .2, 'wood2', 8, 1)]
    for y, z, t in ((4.1, 1.62, -.1), (5.7, 1.46, -.1)): out += [p.put((0, y, z), (t, 0, 0)) for p in flat(window(0, 0, .62, .85, 0))]
    return out + [[p.put((0, 0, 1.86)) for p in flat(door(0, 0, .95, 1.6, 'paint2'))], ground(2.4, 2.2, 15), lights([(2.42 * math.sin(a), 2.6, 2.42 * math.cos(a)) for a in np.linspace(-1.5, 1.5, 7)], sag=.1)]
def sails():
    """Turn around the z axis; along +x is the first one."""
    out = [ball(.36, 'gold', 12, 8, (1, 1, .7)).put((0, 0, .1))]
    for k in range(4):
        one = [box(4.5, .16, .16, 'wood2', .03, 1).put((2.25, 0, 0))]; one += [box(.07, .92, .07, 'wood', 0).put((x, .36, .02)) for x in np.linspace(.95, 4.35, 8)] + [box(3.5, .07, .07, 'wood', 0).put((2.65, y, .02)) for y in (.8, .4)] + [box(3.4, .7, .04, 'red' if k % 2 else 'white', .01, 1).put((2.65, .42, -.03))] + lights([(1.0, .84, .08), (4.4, .84, .08)], sag=0)
        out += [p.put(rot=(0, 0, k * H)) for p in one]
    return out
def works():
    """The toy factory. Its smoke is warm, and lifts you."""
    d = 1.8; out = [box(10.8, 5.1, 2 * d, 'brick', .08).put((0, 2.5, 0)), box(11.0, .6, 2 * d + .2, 'stone', .06).put((0, .24, 0)), box(11.1, .3, 2 * d + .3, 'cream', .06).put((0, 5.0, 0)), snow(11.1, .4, 2 * d + .36, 17).put((0, 5.26, 0)), ground(5.5, 2.4, 17)]
    for x, top in ((-2.6, 8.4), (2.7, 9.8)): out += [tube([(x, 5, 0), (x, (5 + top) / 2, 0), (x, top - .1, 0)], [.9, .86, .82], (['red'] * 2 + ['white'] * 2) * 4, 16, 5, twist=(top - 5) * .2, caps=False), lathe([(.82, -.4), (.97, -.32), (.97, -.02), (.7, 0), (.66, -.4), (0, -.42)], ['gold', 'gold', 'gold', 'dark', 'dark'], 16, 40).put((x, top, 0)), wobble(lathe([(1.25, 0), (1.15, .25), (.8, .32)], 'snow', 14, 180), .05, 1.6, x).put((x, 5.35, 0))]
    for x in (-4.3, -2.6, 2.6, 4.3): out += window(x, 3.35, 1.15, 1.5, d, top=False)
    for x in (-4.3, 4.3): out += window(x, 1.35, 1.15, 1.0, d)
    gear = lambda x, y, r, c: [plate([(q * math.cos(a), q * math.sin(a)) for k in range(12) for a, q in ((k * PI / 6 - .13, r), (k * PI / 6 - .09, r * 1.2), (k * PI / 6 + .09, r * 1.2), (k * PI / 6 + .13, r))], .16, c, .03).put((x, y, d + .14)), ball(r * .3, 'iron', 9, 6, (1, 1, .6)).put((x, y, d + .24))]
    out += [box(2.6, 2.2, .2, 'cream', .06).put((0, 1.1, d)), box(2.2, 1.95, .16, 'paint2', .04).put((0, 1.0, d + .08)), *[box(2.2, .07, .06, 'paint3', 0).put((0, y, d + .18)) for y in (.45, .9, 1.35, 1.75)], gear(-.72, 3.55, .5, 'gold'), gear(.3, 3.9, .34, 'silver'), box(1.2, .9, .14, 'red', .05).put((.35, 2.95, d + .1)), box(.2, .92, .18, 'gold', .02).put((.35, 2.95, d + .1)), box(1.22, .2, .18, 'gold', .02).put((.35, 2.95, d + .1))]
    return out + [icicles(-5.2, 5.2, 4.85, d + .2, 30, .42), lights([(x, 4.8, d + .26) for x in np.linspace(-5.4, 5.4, 7)])]

# ---------- the sleigh: it flies towards -z, its middle is the origin, its runners are at -.86 ----------
def sleigh():
    hull = loft([(-.12, 0, -.28, .3, .14, 2.6), (.02, 0, -.32, .44, .28, 3), (.4, 0, -.34, .54, .33, 3.2), (1.0, 0, -.32, .58, .36, 3.4), (1.5, 0, -.2, .58, .46, 3.2), (1.8, 0, .02, .52, .5, 2.8), (1.93, 0, .2, .42, .36, 2.6)], 'paint', 16, 45).cut(loft([(.18, 0, .12, .36, .38, 3), (.8, 0, .1, .46, .46, 3.4), (1.62, 0, .2, .42, .4, 3)], 'darkred', 12)); out = [hull]
    for s in (-1, 1):
        out += [tube([(s * .5, -.8, 1.95), (s * .5, -.82, .9), (s * .5, -.8, -.05), (s * .5, -.6, -.42), (s * .5, -.3, -.46), (s * .5, -.2, -.26)], .055, 'gold', 7, 3), tube([(s * .5, -.8, 1.4), (s * .5, -.48, 1.32)], .04, 'gold', 6, 1), tube([(s * .5, -.8, .3), (s * .5, -.5, .36)], .04, 'gold', 6, 1)]
        out += [tube([(s * .3, -.12, -.12), (s * .47, -.04, .06), (s * .57, -.02, .42), (s * .61, .02, 1.0), (s * .6, .22, 1.5), (s * .55, .5, 1.82), (s * .44, .54, 1.95)], .05, 'gold', 6, 2, sharp=180), gem_star(.17, .08, .1).put((s * .6, -.24, .95), (0, H, 0))]
    out += [box(.8, .2, .42, 'velvet', .07).put((0, -.12, .95)), box(.86, .62, .14, 'velvet', .06).put((0, .15, 1.14), (.15, 0, 0))]
    # Somebody small, wrapped up warm, looking a little our way.
    out += [blob([(0, .1, .72, .34, 1, 1.05, .85), (0, .36, .73, .26)], 'paint2', 200, .07), fluff(.3, .07, n=12).put((0, -.08, .7)), tube([(.27 * math.sin(a), .56, .74 + .25 * math.cos(a)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .1, 'white', 7, 0, closed=True, sharp=180), tube([(.1, .55, .98), (.16, .42, 1.2), (.1, .46, 1.46)], [.08, .1, .07], 'white', 6, 2, flat_=.4, sharp=60)]
    for s in (-1, 1): out += [tube([(s * .24, .4, .72), (s * .37, .2, .5), (s * .22, .12, .22)], [.12, .11, .09], 'paint2', 7, 2, sharp=180), ball(.1, 'white', 7, 5).put((s * .21, .12, .18)), tube([(s * .2, .12, .14), (s * .26, .12, -.4), (s * .3, .14, -1.0)], .016, 'gold', 4, 1)]
    return out
def head():
    """Turns on the neck, at the origin; the hat goes on top. Looks towards -z."""
    out = [ball(.36, 'skin', 16, 11, (1, .94, .96)).put((0, .32, 0)), ball(.075, 'pink', 8, 6).put((0, .3, -.36)), *[ball(.085, 'pink', 7, 5, (1.1, .75, .4)).put((s * .2, .22, -.275), (0, -s * .6, 0)) for s in (-1, 1)], line([(-.12, .16, -.325), (-.05, .115, -.335), (.05, .115, -.335), (.12, .16, -.325)], .02, 'cloth', 4, 2)]
    for s in (-1, 1): out += [ball(.058, 'eye', 8, 6, (.85, 1.2, .6)).put((s * .13, .38, -.32)), ball(.018, 'white', 5, 3).put((s * .13 + .018, .405, -.355)), ball(.075, 'skin', 7, 5).put((s * .355, .3, 0))]
    return out
def arm():
    """Goes up when there is something to cheer about: from the shoulder at the origin, hanging down."""
    return [tube([(0, 0, 0), (0, -.17, -.02), (0, -.32, -.06)], [.11, .11, .1], 'paint2', 7, 2, sharp=180), ball(.11, 'white', 8, 6).put((0, -.38, -.07))]
def sack():
    """Full of presents. Stands on its bottom."""
    s = blob([(0, .3, 0, .4, 1.05, .95, .85), (0, .56, 0, .3)], 'wood', 200, .07); out = [s, tube([(.27 * math.sin(a), .74, .24 * math.cos(a)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .055, 'wood2', 5, 0, closed=True, sharp=180)]
    for x, y, z, c, r, q, t in ((-.12, .72, .02, 'green', 'white', .3, .3), (.14, .74, -.04, 'blue', 'gold', .27, -.4), (.02, .84, .1, 'purple', 'yellow', .24, .9)): out += [p.put((x, y, z), (.1, t, .16), q) for p in (box(1, 1, 1, c, .06, 1).put((0, .5, 0)), box(.2, 1.04, 1.04, r, 0).put((0, .5, 0)), box(1.04, 1.04, .2, r, 0).put((0, .5, 0)))]
    return out
def lantern():
    """Swings on a hook at the origin."""
    return [tube([(0, 0, 0), (0, -.12, 0)], .015, 'iron', 4, 1), lathe([(0, 0), (.13, -.09), (.12, -.13)][::-1], 'gold', 8, 40).put((0, -.1, 0)), lathe([(.09, -.4), (.105, -.24)], 'lamp', 8, 40), lathe([(0, -.45), (.12, -.44), (.12, -.39), (0, -.38)], 'gold', 8, 40)]
def deer(nose):
    """Without its legs. Stands on y = 0, looks towards -z, one and a quarter high."""
    k = .52; skin = join(ball(.5, 'deer', 14, 10, (.86, .92, 1.5)).put((0, 1.35, .1)), ball(.42, 'deer', 12, 9, (.92, 1, 1)).put((0, 1.46, -.5)), tube([(0, 1.5, -.62), (0, 1.86, -.86), (0, 2.12, -.98)], [.31, .22, .19], 'deer', 9, 2), ball(.33, 'deer', 12, 9, (.94, .95, 1.08)).put((0, 2.22, -1.1)), ball(.21, 'deer', 10, 7, (.98, .82, 1.35)).put((0, 2.1, -1.4))).fuse(.075, 520, 'deer')
    skin = skin.paint(lambda p, n, c: 'deer2' if (p[1] < 1.12 and abs(p[2]) < .8) or (p[2] < -1.42) or (n[1] < -.3 and p[2] < -.7) else c); out = [skin, ball(.17, 'fur', 8, 6, (1, 1, .8)).put((0, 1.64, .86))]
    for s in (-1, 1): out += [p.put((s * .08, 2.4, -1.02), (.15, 0, 0), .82) for p in [join(*antler(s), sharp=60).thin(150)]] + [ball(.12, 'deer', 7, 5, (1.7, .55, .9)).put((s * .35, 2.36, -.96), (0, 0, s * .3)), ball(.085, 'white', 8, 6, (.8, 1.1, .8)).put((s * .2, 2.31, -1.3)), ball(.055, 'eye', 7, 5).put((s * .235, 2.31, -1.35))]
    out += [ball(.15 if nose else .11, 'nose' if nose else 'eye', 10, 7).put((0, 2.13, -1.7)), tube([(.33 * math.sin(t), 1.74 + .14 * math.cos(t), -.74 - .29 * math.cos(t)) for t in np.linspace(0, 2 * PI, 10, endpoint=False)], .075, 'paint', 6, 0, closed=True, sharp=180), tube([(.46 * math.sin(t), 1.36 + .47 * math.cos(t), -.12) for t in np.linspace(0, 2 * PI, 12, endpoint=False)], .055, 'paint', 5, 0, closed=True, sharp=180)]
    for t in (-.8, 0, .8): out.append(ball(.085, 'gold', 7, 5).put((.34 * math.sin(t), 1.82, -1.04 + .1 * abs(t))))
    return [p.put(size=k) for p in flat(out)]
def leg():
    """From the hip at the origin, straight down; the knee is at -.27."""
    return [tube([(0, .04, 0), (0, -.27, 0), (0, -.52, 0)], [.1, .056, .042], 'deer', 6, 2, sharp=180), lathe([(.062, 0), (.05, .1), (0, .11)], 'hoof', 7, 45).put((0, -.6, -.01))]

# ---------- presents ----------
def gift(k):
    if k == 0: return [box(.5, .46, .5, 'paint', .05), box(.13, .48, .52, 'gold', .015, 1), box(.52, .48, .13, 'gold', .015, 1), [p.put((0, .23, 0), (0, .5, 0), .42) for p in flat(bow(1, 'gold'))]]
    if k == 1: return [lathe([(0, -.24), (.27, -.22), (.28, .1), (0, .1)], 'paint', 14, 40), lathe([(.3, .08), (.3, .2), (0, .22)], 'paint3', 14, 40), lathe([(.29, -.1), (.29, .02)], 'gold', 14, 40), [p.put((0, .21, 0), (0, .5, 0), .42) for p in flat(bow(1, 'gold'))]]
    return [box(.36, .66, .36, 'paint', .05), box(.1, .68, .38, 'white', .01, 1), box(.38, .1, .38, 'white', .01, 1), [p.put((0, .33, 0), (0, .5, 0), .38) for p in flat(bow(1, 'white'))]]
def lump(): return [wobble(ball(.26, 'coal', 8, 6), .12, 3, 4)]

# ---------- in the air ----------
def cloud():
    """In a bad mood. Looks towards +z."""
    out = [wobble(blob([(0, 0, 0, 1.05, 1.25, .8, .8), (-1.35, -.1, 0, .82, 1.1, .8, .85), (1.35, -.12, 0, .8, 1.15, .8, .85), (-.65, .5, -.05, .75), (.6, .52, 0, .82), (-2.05, -.3, 0, .5, 1.1, .8, 1), (2.05, -.32, 0, .48, 1.1, .8, 1)], 'stone2', 560, .11), .05, 1.2)]
    out = [s.paint(lambda p, n, c: 'yetinose' if n[1] < -.35 else 'stone' if n[1] > .45 else c) for s in out]
    for s in (-1, 1): out += [ball(.24, 'white', 11, 8, (1, 1.05, .6)).put((s * .42, .06, .8)), ball(.115, 'eye', 8, 6, (1, 1, .6)).put((s * .36, .02, .94)), box(.62, .16, .16, 'coal', .06).put((s * .44, .36, .9), (0, 0, s * .42))]
    return out + [line([(-.3, -.42, .8), (-.14, -.3, .86), (.14, -.3, .86), (.3, -.42, .8)], .055, 'coal', 6, 3)]
def bolt(): return [slab([(.1, 0), (.42, 0), (.18, -.62), (.44, -.62), (-.22, -1.7), (.02, -.86), (-.24, -.86)], -.07, .07, 'lamp', .03)]
def goose():
    """Without its wings, and with a scarf: it is cold up there."""
    body = blob([(0, 0, .1, .27, 1, .85, 1.3), (0, .02, -.2, .2), (0, .06, .42, .13, 1, .7, 1.4)], 'goose', 220, .05); return [body, tube([(0, .06, -.3), (0, .18, -.5), (0, .2, -.72)], [.11, .08, .07], 'goose', 8, 2, sharp=180), ball(.12, 'goose', 9, 7, (.95, 1, 1.1)).put((0, .22, -.78)), lathe([(.06, 0), (.045, .1), (0, .18)], 'orange', 7, 60).put((0, .2, -.87), (-H, 0, 0)), *[ball(.026, 'eye', 5, 4).put((s * .085, .26, -.84)) for s in (-1, 1)], tube([(.1 * math.sin(a), .15 + .1 * math.cos(a), -.55) for a in np.linspace(0, 2 * PI, 8, endpoint=False)], .045, 'cloth', 6, 0, closed=True, sharp=180), tube([(.05, .06, -.5), (.1, -.05, -.3)], [.04, .05], 'cloth', 5, 1, flat_=.4)]
def wing(colour, tip, l=.85, w=.24):
    """To the side of +x, from the shoulder at the origin."""
    return [slab([(0, -w * .7), (l * .35, -w), (l * .75, -w * .75), (l, w * .25), (l * .86, w * .5), (l * .74, w * .42), (l * .6, w * .95), (l * .46, w * .75), (l * .3, w * 1.2), (0, w)], -.03, .03, colour, .02).put(rot=(H, 0, 0)).paint(lambda p, n, c: tip if p[0] > l * .72 else c)]
def crow():
    """The thief, with his mask on."""
    body = blob([(0, 0, .05, .4, 1, .95, 1.15), (0, .34, -.3, .3)], 'hatblack', 260, .06); out = [body, *[slab([(-.1, 0), (.1, 0), (.14, .5), (0, .58), (-.14, .5)], -.03, .03, 'coal', .02).put(rot=(H, t, 0)).put((0, .02, .36)) for t in (-.35, 0, .35)], lathe([(.13, 0), (.1, .16), (0, .4)], 'yellow', 8, 60).put((0, .3, -.56), (-H - .1, 0, 0)), tube([(.29 * math.sin(a), .42 + .02 * math.cos(a), -.32 - .27 * math.cos(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .075, 'purple', 6, 0, closed=True, sharp=180)]
    return out + [q for s in (-1, 1) for q in (ball(.095, 'white', 9, 7).put((s * .14, .45, -.54)), ball(.045, 'eye', 6, 4).put((s * .125, .43, -.625)), tube([(s * .12, -.34, 0), (s * .14, -.5, -.06)], .03, 'yellow', 5, 1), ball(.07, 'yellow', 6, 4, (1, .5, 1.4)).put((s * .14, -.52, -.1)))]
def plane():
    """A toy aeroplane with a penguin in it. Its propeller is drawn by the game."""
    out = [loft([(-1.35, 0, .02, .3, .3, 2.2), (-1.2, 0, .02, .4, .4, 2.4), (-.5, 0, .04, .42, .44, 2.8), (.4, 0, .04, .36, .36, 2.6), (1.3, 0, .12, .14, .18, 2.2), (1.55, 0, .14, .07, .12, 2)], 'red', 14, 45), lathe([(0, 0), (.16, .03), (.13, .16), (0, .24)], 'gold', 10, 50).put((0, .02, -1.36), (-H, 0, 0)), box(3.6, .09, .72, 'cream', .04).put((0, .82, -.62)), box(3.3, .09, .66, 'cream', .04).put((0, -.22, -.55))]
    for s in (-1, 1): out += [tube([(s * 1.25, -.2, -.6), (s * 1.3, .82, -.66)], .035, 'wood', 5, 1), tube([(s * .3, .36, -.6), (s * .42, .82, -.66)], .035, 'wood', 5, 1), box(.7, .1, .74, 'red', .03).put((s * 1.42, .82, -.62)), box(.6, .1, .68, 'red', .03).put((s * 1.32, -.22, -.55)), tube([(s * .24, -.3, -.7), (s * .3, -.62, -.72)], .035, 'iron', 5, 1), lathe([(0, -.06), (.17, -.05), (.17, .05), (0, .06)], 'rubber', 12, 50).put((s * .33, -.64, -.72), (0, 0, H))]
    out += [box(1.2, .07, .42, 'cream', .03).put((0, .16, 1.32)), slab([(0, 0), (.5, .1), (.46, .62), (.2, .6)], -.04, .04, 'red', .03).put(rot=(0, -H, 0)).put((0, .16, 1.0))]
    return out + [ball(.24, 'black', 11, 8).put((0, .56, .12)), ball(.185, 'white', 10, 7, (1, 1, .6)).put((0, .54, -.02)), lathe([(.06, 0), (0, .15)], 'orange', 7, 60).put((0, .52, -.1), (-H, 0, 0)), *[ball(.075, 'gold', 8, 5, (1, 1, .5)).put((s * .1, .62, -.115)) for s in (-1, 1)], *[ball(.055, 'glass', 8, 5, (1, 1, .5)).put((s * .1, .62, -.135)) for s in (-1, 1)], tube([(.05, .36, .25), (.12, .42, .6), (.02, .36, .95)], [.07, .1, .05], 'green', 6, 2, flat_=.35)]
def balloon():
    """With a basket full of parcels under it: fresh presents."""
    n = 16; out = [lathe([(.16, -.62), (.3, -.5), (.62, -.12), (.78, .35), (.7, .78), (.42, 1.08), (0, 1.18)], 'red', n, 180, per=2).paint(lambda p, m, c: 'white' if int((math.atan2(p[0], p[2]) / (2 * PI) + 1) * 8 + .001) % 2 else 'red')]
    out += [box(.62, .4, .5, 'wood', .06).put((0, -1.22, 0)), box(.7, .1, .58, 'wood2', .04).put((0, -1.02, 0)), *[tube([(s * .29, -1.05, t * .23), (s * .16, -.58, t * .12)], .016, 'wood2', 4, 1) for s in (-1, 1) for t in (-1, 1)]]
    for x, y, c, r, q, t in ((-.15, -1.02, 'green', 'white', .28, .3), (.16, -1.02, 'blue', 'gold', .26, -.3), (0, -.98, 'yellow', 'red', .28, .8)): out += [p.put((x, y, .02), (0, t, 0), q) for p in (box(1, 1, 1, c, .06, 1).put((0, .5, 0)), box(.2, 1.04, 1.04, r, 0).put((0, .5, 0)), box(1.04, 1.04, .2, r, 0).put((0, .5, 0)))]
    return out
def flake():
    """The other one: a crystal ball with a snow cloud in it, on a ribbon of stars."""
    out = [lathe([(.3, -.92), (.42, -.86), (.34, -.7), (.26, -.62)], 'gold', 14, 45)]
    for k in range(6):
        a = k * PI / 3; arm_ = [box(.1, .64, .1, 'white', .03, 1).put((0, .34, 0)), *[box(.08, .26, .08, 'white', .02, 1).put((s * .1, .46, 0), (0, 0, -s * .8)) for s in (-1, 1)]]; out += [p.put(rot=(0, 0, a)) for p in arm_]
    return out + [ball(.13, 'bulbb', 9, 6)]

# ---------- down in the street ----------
def person(coat, hat, scarf, skin='skin', kind='kid'):
    """Waves with both arms, looks towards +z and up."""
    out = [lathe([(.36, 0), (.4, .08), (.33, .5), (.2, .86), (0, .92)], coat, 12, 60), fluff(.37, .06, n=12).put((0, .1, 0)), *[ball(.13, 'hoof', 7, 5, (1, .7, 1.3)).put((s * .15, -.02, .08)) for s in (-1, 1)]]; face = [ball(.31, skin, 13, 9).put((0, 1.12, 0)), ball(.06, 'pink', 6, 4).put((0, 1.12, .31)), *[ball(.045, 'eye', 6, 4).put((s * .11, 1.2, .275)) for s in (-1, 1)], ball(.085, 'dark', 8, 5, (1, 1, .4)).put((0, .99, .275))]
    out += face + [tube([(.2 * math.sin(a), .87, .2 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .085, scarf, 6, 0, closed=True, sharp=180)]
    if hat == 'bobble': out += [lathe([(.33, 1.2), (.34, 1.32), (.26, 1.5), (0, 1.6)], scarf, 12, 60), ball(.11, 'fur', 7, 5).put((0, 1.66, 0)), lathe([(.32, 1.18), (.37, 1.24), (.33, 1.32)], 'fur', 12, 180)]
    if hat == 'santa': out += [tube([(0, 1.26, 0), (0, 1.5, -.02), (.16, 1.66, -.05), (.32, 1.5, -.05)], [.32, .22, .12, .05], 'cloth', 10, 2, sharp=180), fluff(.31, .07, n=11).put((0, 1.28, 0)), ball(.09, 'fur', 7, 5).put((.33, 1.46, -.05))]
    if hat == 'bun': out += [ball(.325, 'silver', 12, 8, (1, 1, 1)).put((0, 1.17, -.05)), ball(.15, 'silver', 8, 6).put((0, 1.5, -.08)), *[line([(s * .11 + .075 * math.sin(a), 1.2 + .075 * math.cos(a), .31) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .014, 'gold', 4, 0, True) for s in (-1, 1)]]
    return out + [q for s in (-1, 1) for q in (tube([(s * .2, .74, 0), (s * .42, .94, .04), (s * .52, 1.3, .06)], [.1, .1, .08], coat, 7, 2, sharp=180), ball(.095, scarf, 7, 5).put((s * .53, 1.4, .06)))]
def penguin(): return [ball(.42, 'black', 14, 10, (.95, 1.2, .9)).put((0, .5, 0)), ball(.34, 'white', 12, 9, (.95, 1.15, .6)).put((0, .46, .18)), ball(.3, 'black', 12, 9).put((0, 1.08, 0)), ball(.21, 'white', 10, 7, (1.1, .9, .6)).put((0, 1.05, .16)), lathe([(.07, 0), (0, .17)], 'orange', 7, 60).put((0, 1.03, .27), (H, 0, 0)), *[ball(.042, 'eye', 6, 4).put((s * .1, 1.13, .275)) for s in (-1, 1)], *[ball(.13, 'orange', 7, 5, (1, .4, 1.5)).put((s * .18, 0, .12)) for s in (-1, 1)], *[tube([(s * .34, .78, 0), (s * .56, .9, .02), (s * .72, 1.12, .02)], [.1, .1, .04], 'black', 7, 2, flat_=.45) for s in (-1, 1)], tube([(.23 * math.sin(a), .86, .22 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .075, 'cloth', 6, 0, closed=True, sharp=180)]
def snowkid(): return [wobble(ball(.44, 'snow', 13, 9, (1, .9, 1)), .03, 2).put((0, .36, 0)), wobble(ball(.31, 'snow', 12, 8), .02, 2, 3).put((0, .98, 0)), [p.put(rot=(0, PI, 0)).put((0, .98, .24)) for p in flat([carrot(.065, .36)])], *[ball(.04, 'coal', 6, 4).put((s * .11, 1.07, .28)) for s in (-1, 1)], *[ball(.045, 'coal', 6, 4).put((0, y, .4)) for y in (.28, .5)], [lathe([(.3, 0), (.3, .05), (.2, .07), (.19, .32), (0, .33)], 'hatblack', 12, 45).put((.03, 1.22, 0), (0, 0, -.12)), lathe([(.2, .08), (.205, .15)], 'cloth', 12, 45).put((.03, 1.22, 0), (0, 0, -.12))], *[tube([(s * .3, .75, 0), (s * .6, 1.05, .04), (s * .72, 1.35, .04)], [.035, .03, .02], 'bark', 5, 1) for s in (-1, 1)]]
def lamppost(): return [lathe([(.2, 0), (.16, .15), (.07, .3), (.06, 2.7), (.1, 2.75), (.05, 2.85)], 'iron', 8, 40), lathe([(.13, 2.85), (.2, 3.25)], 'bulby', 6, 30), lathe([(.26, 3.24), (.12, 3.42), (0, 3.5)], 'iron', 6, 30), wobble(lathe([(.27, 3.27), (.16, 3.47), (0, 3.6)], 'snow', 8, 180), .02), [p.put((0, 2.55, .1), (H, 0, 0), .5) for p in flat(bow(1, 'red'))], lathe([(.5, -.2), (.4, .02), (0, .12)], 'snow', 9, 180)]
def fence():
    """Three metres of it, in the middle."""
    return [*[box(.16, .8, .08, 'white', .03, 1).put((x, .4, 0)) for x in np.linspace(-1.35, 1.35, 7)], *[box(3.0, .1, .06, 'white', .02, 1).put((0, y, -.05)) for y in (.25, .58)], *[ball(.12, 'snow', 5, 3, (1.1, .6, .9)).put((x, .82, 0)) for x in np.linspace(-1.35, 1.35, 7)]]
def johns(): return [slab([(-.32, 0), (.32, 0), (.33, -.35), (.36, -1.0), (.1, -1.0), (0, -.45), (-.1, -1.0), (-.36, -1.0), (-.33, -.35)], -.05, .05, 'red', .04), box(.2, .16, .04, 'darkred', .01, 1).put((0, -.2, .06)), *[ball(.03, 'white', 5, 3).put((x, -.14, .08)) for x in (-.07, .07)]]
def shirt(): return [slab([(-.28, 0), (.28, 0), (.62, -.24), (.5, -.42), (.3, -.3), (.32, -.85), (-.32, -.85), (-.3, -.3), (-.5, -.42), (-.62, -.24)], -.045, .045, 'white', .035), *[box(.62, .07, .1, 'blue', .01, 1).put((0, y, 0)) for y in (-.4, -.58, -.76)]]
def sock(): return [slab([(-.13, 0), (.13, 0), (.13, -.42), (.34, -.6), (.3, -.76), (.02, -.74), (-.13, -.55)], -.05, .05, 'green', .045), slab([(-.16, .02), (.16, .02), (.15, -.14), (-.15, -.14)], -.07, .07, 'white', .03), slab([(.2, -.52), (.34, -.6), (.3, -.76), (.14, -.755)], -.06, .06, 'red', .03)]

if __name__ == '__main__':
    only = sys.argv[1:]; W = dict(floor=0, rays=30, deep=.5, reach=.7)
    for name, make in dict(cottage=cottage, igloo=igloo, town=town, long=long, villa=villa, grump=grump, church=church, mill=mill, works=works).items(): toy('dr-' + name, make(), **W, step=.025, back=False, keep=.7)
    toy('dr-sails', sails(), rays=16, deep=.3, step=.025, back=False); toy('dr-sleigh', join(*flat(sleigh()), sharp=50).thin(1900), rays=32, deep=.5, step=.006); toy('dr-head', join(*flat(head()), sharp=60).thin(640), rays=24, deep=.35, step=.005); toy('dr-arm', arm(), rays=16, deep=.3, step=.005); toy('dr-sack', sack(), rays=24, deep=.5, step=.006); toy('dr-lantern', lantern(), rays=8, deep=.2, step=.005)
    toy('dr-deer', join(*flat(deer(False)), sharp=60).thin(1150), rays=32, deep=.5, step=.006); toy('dr-rudolph', join(*flat(deer(True)), sharp=60).thin(1150), rays=32, deep=.5, step=.006); toy('dr-leg', leg(), rays=16, deep=.3, step=.005)
    for k in range(3): toy(f'dr-gift{k}', join(*flat(gift(k)), sharp=40).thin(420), rays=24, deep=.4, step=.005)
    toy('dr-coal', lump(), rays=16, step=.01); toy('dr-cloud', cloud(), rays=32, deep=.45); toy('dr-bolt', bolt(), rays=8, deep=.1); toy('dr-goose', goose(), rays=24, deep=.4, step=.006); toy('dr-goosewing', wing('goose', 'stone'), rays=8, deep=.2, step=.006); toy('dr-crow', join(*flat(crow()), sharp=60).thin(760), rays=24, deep=.4, step=.006); toy('dr-crowwing', wing('hatblack', 'coal', 1.0, .34), rays=8, deep=.2, step=.006)
    toy('dr-plane', join(*flat(plane()), sharp=45).thin(1050), rays=32, deep=.5); toy('dr-balloon', balloon(), rays=24, deep=.4); toy('dr-flake', join(*flat(flake()), sharp=40).thin(420), rays=16, deep=.3, step=.008)
    for k, p in enumerate((person('red', 'bobble', 'blue'), person('purple', 'bun', 'cream'), penguin(), person('green', 'santa', 'yellow'), snowkid())): toy(f'dr-folk{k}', join(*flat(p), sharp=60).thin(520), floor=0, rays=24, deep=.45, step=.008)
    toy('dr-no', no(), rays=8, deep=.2); toy('dr-lamp', join(*flat(lamppost()), sharp=45).thin(380), floor=0, rays=16, deep=.4); toy('dr-fence', fence(), floor=0, rays=16, deep=.4)
    for n, p in (('johns', johns()), ('shirt', shirt()), ('sock', sock())): toy('dr-' + n, p, rays=8, deep=.2, step=.008)
    save('drop', steps=2047, turns=6)
