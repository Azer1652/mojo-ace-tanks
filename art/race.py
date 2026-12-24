"""The race and the kart race: cars, drivers, what stands along the road and what is in the gift boxes. Run: python art/race.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import common
from common import bow, holly, fluff, pompom, stripes, tophat, gem_star, carrot, icing


# ---------- the car: faces -z, wheels at x = ±.98, z = -1.05 and 1, all of radius .44 ----------
def guard(z, w=.47, r=.57, a0=-.35, a1=2.75, colour='paint', n=8):
    """A mudguard: a curved sheet over a wheel, thicker at its edges."""
    v, f = [], []; rows = [(-w / 2, r - .05), (-w / 2, r), (-w * .3, r + .055), (0, r + .075), (w * .3, r + .055), (w / 2, r), (w / 2, r - .05), (0, r + .02)]
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        for x, q in rows: v.append((x, .42 + q * math.sin(a), z - q * math.cos(a)))
    m = len(rows)
    for k in range(n):
        for i in range(m): j = (i + 1) % m; f.append((k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i))
    f += [list(range(m))[::-1], [n * m + i for i in range(m)]]; return Shape(v, f, colour, 50)
def lamp(r=.17):
    return [lathe([(0, .3), (r * .55, .26), (r * .95, .12), (r * 1.08, .02), (r * 1.08, -.03), (r * .92, -.05)], 'silver', 10, 50).put(rot=(PI / 2, 0, 0)), lathe([(r * .94, 0), (r * .8, .05), (r * .4, .085), (0, .095)], 'lamp', 10, 180).put(rot=(-PI / 2, 0, 0))]
def car():
    rings = [(-1.84, 0, .64, .2, .12, 2.2), (-1.79, 0, .645, .33, .2, 2.4), (-1.62, 0, .66, .47, .28, 2.8), (-1.25, 0, .69, .57, .335, 3), (-.75, 0, .74, .63, .375, 3.1), (-.35, 0, .77, .67, .41, 3.1), (.1, 0, .77, .7, .41, 3.1), (.6, 0, .77, .71, .41, 3), (1.05, 0, .78, .69, .41, 2.8), (1.4, 0, .8, .6, .37, 2.5), (1.62, 0, .82, .45, .28, 2.3), (1.72, 0, .83, .24, .15, 2.1)]
    body = loft(rings, 'paint', 20, 50); body.c = ['white' if k < 220 and k % 20 == 4 else c for k, c in enumerate(body.c)]  # a stripe over the middle
    well = loft([(-.4, 0, 1.3, .3, .3, 2.6), (-.28, 0, 1.28, .47, .42, 2.8), (.1, 0, 1.25, .53, .47, 3), (.6, 0, 1.25, .53, .47, 3), (.88, 0, 1.3, .42, .4, 2.6)], 'dark', 16, 50)
    body = body.cut(well)
    out = [body]
    # The edge of the cockpit, a little windscreen, the seat.
    rim = [(.5 * math.cos(a), 1.155 + .03 * math.cos(2 * a), .24 + .66 * math.sin(a)) for a in np.linspace(0, 2 * PI, 16, endpoint=False)]; out.append(tube(rim, .06, 'paint3', 5, 1, closed=True, sharp=180))
    glass = [(.5 * math.sin(a), 0, -.02 - .56 * math.cos(a)) for a in np.linspace(-1.05, 1.05, 9)]
    v = [(x * q, y, z + dz) for y, q, dz in ((1.13, 1, 0), (1.44, .93, .14)) for x, _, z in glass]; n = len(glass); pane = Shape(v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], 'glass', 180); back = Shape(pane.v + np.array([0, 0, .025]), [q[::-1] for q in pane.f], 'glass', 180)
    out += [pane, back, tube([(x * .93, 1.45, z + .15) for x, _, z in glass], .03, 'gold', 5, 1, sharp=180)]
    out += [box(.78, .62, .16, 'velvet', .07).put((0, 1.12, .84), (-.2, 0, 0)), tube([(-.36, 1.42, .92), (0, 1.5, .94), (.36, 1.42, .92)], .07, 'velvet', 6, 2, sharp=180)]
    # The nose: a grille, a star on it, two headlamps and a candy bumper.
    out += [lathe([(.0, .0), (.27, 0), (.33, .03), (.33, .08), (.26, .1)], 'silver', 14, 40).put((0, .65, -1.74), (-PI / 2, 0, 0), (1.15, 1, .72))]
    for k in range(-2, 3): out.append(box(.035, .36 - abs(k) * .05, .05, 'iron', 0).put((k * .105, .65, -1.85)))
    out += [gem_star(.12, .055, .07).put((0, .98, -1.66), (-.5, 0, 0)), stripes([(-.66, .4, -1.72), (-.4, .4, -1.9), (0, .4, -1.95), (.4, .4, -1.9), (.66, .4, -1.72)], .09, 8, 2, 2.2)]
    for s in (-1, 1): out += [[p.put((s * .5, .93, -1.5)) for p in flat(lamp())], tube([(s * .5, .92, -1.4), (s * .38, .78, -1.32)], .05, 'silver', 5, 0, caps=False)]
    # Mudguards with running boards between them.
    for s in (-1, 1): out += [guard(-1.05).put((s * .98, 0, 0)), guard(1.0, .5, .58).put((s * .99, 0, 0)), loft([(-.62, 0, .47, .15, .045, 4), (.5, 0, .47, .15, .045, 4)], 'paint2', 8, 40).put((s * .86, 0, 0))]
    # The tail: this is what everyone behind you sees.
    out += [stripes([(-.72, .42, 1.58), (-.4, .42, 1.78), (0, .42, 1.84), (.4, .42, 1.78), (.72, .42, 1.58)], .085, 8, 2, 2.2)]
    for s in (-1, 1):
        out += [lathe([(.085, 0), (.095, .3), (.13, .42), (.135, .5), (.1, .5), (.085, .38)], 'silver', 8, 45).put((s * .4, .6, 1.42), (PI / 2 - .08, 0, 0)), lathe([(.1, 0), (0, .001)], 'dark', 10).put((s * .4, .575, 1.83), (PI / 2, 0, 0))]
        out += [lathe([(.13, 0), (.13, .05), (.1, .07)], 'gold', 10, 40).put((s * .56, .97, 1.4), (PI / 2, 0, 0)), lathe([(.1, .05), (.08, .1), (0, .12)], 'bulbr', 10, 180).put((s * .56, .97, 1.4), (PI / 2, 0, 0))]
        out += [box(.07, .42, .24, 'paint2', 0).put((s * .5, 1.36, 1.38), (.2, 0, 0)), plate([(-.2, -.13), (.23, -.17), (.26, .2), (-.12, .15)], .06, 'white', .02, 1).put((s * .93, 1.64, 1.45), (0, -PI / 2, 0))]
    wing = loft([(-.92, .02, .0, .24, .03, 2.4), (-.46, 0, 0, .26, .055, 2.4), (0, 0, 0, .26, .06, 2.4), (.46, 0, 0, .26, .055, 2.4), (.92, .02, 0, .24, .03, 2.4)], 'paint', 8, 60).put((0, 0, 0), (0, PI / 2, 0)).bend(lambda x, y, z: (x, y + .04 * (x / .9) ** 2, z)).put((0, 1.62, 1.45), (.16, 0, 0))
    out.append(wing.paint(lambda p, n, c: 'white' if abs(abs(p[0]) - .69) < .24 else c)); return out


# ---------- the driver, of gingerbread ----------
def squiggle(pts, r=.035, colour='icing', per=2): return tube(pts, r, colour, 4, per, sharp=180, caps=.4)
def driver():
    head = ball(.6, 'ginger', 15, 10).bend(lambda x, y, z: (x * 1.05, y * .97, z * .84)).put((0, 1.99, .24))
    belly = ball(.46, 'ginger', 12, 7).bend(lambda x, y, z: (x * (1.02 - .18 * y), y * 1.12, z * .74)).put((0, 1.2, .38)); out = [head, belly]
    on = lambda x, y, d=0: (x, 1.99 + y, .24 - .84 * math.sqrt(max(0, .36 - (x / 1.05) ** 2 - (y / .97) ** 2)) - d)  # on the front of the face
    behind = lambda x, y, d=.0: (x, 1.99 + y, .24 + .84 * math.sqrt(max(0, .36 - (x / 1.05) ** 2 - (y / .97) ** 2)) + d)
    for s in (-1, 1):
        x, y, z = on(s * .21, .07); out += [ball(.115, 'icing', 9, 5, (1, 1.12, .5)).put((x, y, z)), ball(.068, 'eye', 7, 5, (1, 1.15, .7)).put((x - s * .012, y - .008, z - .05)), ball(.024, 'white', 4, 3).put((x - s * .012 + .022, y + .034, z - .098))]
        x, y, z = on(s * .36, -.11); out.append(ball(.075, 'pink', 7, 4, (1.2, .85, .35)).put((x, y, z + .01), (0, s * -.55, 0)))
        out.append(squiggle([on(s * (.12 + .06 * k), .245 + .035 * math.sin(k * PI / 3), .005) for k in range(4)], .024))
    out += [squiggle([on(.2 * math.sin(a), -.09 - .13 * math.cos(a), .008) for a in np.linspace(-1.25, 1.25, 7)], .027, 'icing', 0), ball(.055, 'berry', 6, 4).put(on(0, -.03, .01))]
    # Icing round the back of the head, and buttons.
    for w, y0 in ((.42, -.2), (.3, -.36)): out.append(squiggle([behind(w * math.sin(a), y0 + .05 * (1 if k % 2 else -1), .004) for k, a in enumerate(np.linspace(-1.2, 1.2, 9))], .03, 'icing', 0))
    x, y, z = behind(0, .1); out.append(squiggle([behind(.05 * (1 + k * .4) * math.cos(k * .72), .12 + .05 * (1 + k * .4) * math.sin(k * .72), .004) for k in range(14)], .028, 'icing', 0))
    out += [ball(.055, c, 7, 5, (1, 1, .6)).put((0, yy, zz)) for c, yy, zz in (('red', 1.36, .055), ('green', 1.18, .04))]
    # Arms to the wheel, and the wheel.
    for s in (-1, 1):
        out += [tube([(s * .34, 1.42, .32), (s * .56, 1.3, .1), (s * .47, 1.27, -.14), (s * .29, 1.32, -.24)], [.13, .135, .12, .13], 'ginger', 7, 2, sharp=180)]
        out += [squiggle([(s * (.53 + .02 * k), 1.43 - .012 * k + (.03 if k % 2 else -.02), .22 - .055 * k) for k in range(5)], .024, 'icing', 0)]
    out += [tube([(.29 * math.cos(a), 1.3 + .25 * math.sin(a), -.3 + .13 * math.sin(a)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)], .042, ['white', 'red'] * 2, 4, 1, closed=True, sharp=180, twist=2), ball(.07, 'gold', 6, 4).put((0, 1.3, -.3)), tube([(0, 1.3, -.3), (0, 1.14, -.42)], .04, 'iron', 5, 1)]
    # A scarf in the player's colour, with its ends flying behind.
    out.append(tube([(.4 * math.sin(a), 1.56 + .03 * math.sin(3 * a), 0.32 + .36 * math.cos(a)) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], [.115, .13] * 5, 'paint', 7, 1, closed=True, sharp=180))
    for s, L in ((-1, 1), (1, .8)):
        t = tube([(s * .14, 1.56, .66), (s * .2, 1.74, .86), (s * .28, 1.86, 1.16 * L), (s * .36, 1.8, 1.5 * L), (s * .46, 1.9, 1.86 * L)], [.09, .12, .15, .165, .175], 'paint', 5, 2, flat_=.24, sharp=60); far = max(p[2] for p in t.v); out.append(t.paint(lambda p, n, c, far=far: 'white' if .12 < far - p[2] < .32 else c))
    return out


def tyre():
    n = 24; w = lambda a, k: 1 + (.0 if round(a / (2 * PI) * n) % 2 else -.045) * (3 <= k <= 4)
    out = [lathe([(.29, -.15), (.36, -.18), (.415, -.16), (.44, -.115), (.44, .115), (.415, .16), (.36, .18), (.29, .15)], 'rubber', n, 40, wave=lambda a, k: 1 - (.05 if k in (3, 4) and int(a / (2 * PI) * n + .5) % 3 == 0 else 0))]
    for s in (-1, 1): # a peppermint: the stripes bend
        m = 16; v, f, c = [], [], []; prof = [(.3, .135), (.24, .165), (.14, .185), (.06, .19)]
        for r, y in prof:
            for i in range(m): a = 2 * PI * i / m + (r - .06) * 2.6; v.append((r * math.sin(a), s * y, r * math.cos(a)))
        for k in range(len(prof) - 1):
            for i in range(m): j = (i + 1) % m; q = (k * m + i, k * m + j, (k + 1) * m + j, (k + 1) * m + i); f.append(q if s > 0 else q[::-1]); c.append('red' if (i // 2) % 2 else 'white')
        out += [Shape(v, f, c, 180), lathe([(.09, .17), (.09, .2), (.05, .225), (0, .23)], 'gold', 8, 50).put(size=(1, s, 1))]
    return [p.put(rot=(0, 0, PI / 2)) for p in out]
def key():
    loop = lambda s: tube([(s * .03, 0, .38), (s * .2, .14, .4), (s * .42, .17, .45), (s * .52, 0, .47), (s * .42, -.17, .45), (s * .2, -.14, .4)], .075, 'gold', 7, 2, closed=True, flat_=.75, sharp=180)
    return [lathe([(.06, -.18), (.06, .3), (.1, .32), (.1, .44), (0, .47)], 'gold', 8, 45).put(rot=(PI / 2, 0, 0)), loop(-1), loop(1), lathe([(.13, 0), (.13, .05), (.08, .07)], 'brass', 10, 40).put((0, 0, .02), (PI / 2, 0, 0))]


# ---------- along the road ----------
def gatepost():
    """One side of the start gate: a candy pillar on a drum, with a golden ball and snow."""
    return [lathe([(1.15, -.6), (1.05, .1), (1.0, .5), (.82, .62), (.78, .8), (.56, .9)], 'green', 16, 40), lathe([(1.02, .2), (1.08, .26), (1.06, .36), (1.0, .4)], 'gold', 16, 40), stripes([(0, .8, 0), (0, 10.4, 0)], .46, 12, 14, 4), lathe([(.5, 10.2), (.72, 10.3), (.74, 10.5), (.5, 10.62), (.3, 10.7)], 'gold', 14, 40), ball(.62, 'gold', 14, 9).put((0, 11.2, 0)), common.snowed(11.45, .55, .4, 6), [p.put((0, 9.6, -.5), (-PI / 2, 0, 0), 2.1) for p in flat(bow(1, 'red'))], wobble(lathe([(1.9, -.6), (1.6, 0), (1.15, .3), (.9, .42)], 'snow', 14, 180), .12, .8, 3)]
def gatebeam():
    """The board between them, 16 wide, with bulbs around it and icicles below. The writing goes in the middle: 15 by 2.6, at z = ±.2."""
    out = [box(16.4, 3.2, .34, 'green', .12).put((0, 6.6, 0)), box(15.2, 2.7, .37, 'cream', .04, 1).put((0, 6.6, 0))]; rnd = random.Random(4)
    for k in range(18): x = -7.65 + k * .9; out += [ball(.13, ['bulby', 'bulbr', 'bulbg', 'bulbb'][k % 4], 6, 4).put((x, y, z)) for y in (8.02, 5.18) for z in (-.24, .24)]
    top = tube([(x, 8.24 + .1 * math.sin(x * 1.7), 0) for x in np.linspace(-8.2, 8.2, 18)], [.2] + [.3 + .07 * math.sin(k * 2.3) for k in range(16)] + [.2], 'snow', 8, 1, sharp=180); out.append(top)
    for k in range(24): x = -7.7 + k * .67 + rnd.uniform(-.15, .15); L = rnd.uniform(.3, .85); out.append(lathe([(0, 5.0 - L), (.09, 5.02)], 'ice', 4, 180).put((x, 0, 0)))
    out += [gem_star(1.05, .5, .6).put((0, 9.0, 0)), [p.put((s * 4.6, 8.35, -.1), (0, 0, 0), 2.2) for s in (-1, 1) for p in [join(*flat(holly())).thin(260)]]]; return out
def board():
    """The frame of an arrow board, whose picture is 2.8 by 1.4 with its middle at y = 1.7."""
    out = [box(3.1, .16, .16, 'wood', .04, 1).put((0, y, .1)) for y in (.92, 2.48)] + [box(.16, 1.7, .16, 'wood', .04, 1).put((s * 1.47, 1.7, .1)) for s in (-1, 1)] + [box(2.9, 1.5, .07, 'wood2', 0).put((0, 1.7, .13))]
    for s in (-1, 1): out += [stripes([(s * 1.0, -.9, .24), (s * 1.0, 2.6, .24)], .1, 8, 5, 2.2)]
    out.append(tube([(x, 2.6 + .05 * math.sin(x * 3), .1) for x in np.linspace(-1.55, 1.55, 8)], [.08, .15, .17, .14, .18, .15, .16, .08], 'snow', 7, 1, sharp=180)); return out
def lantern():
    """Stands on the snow wall. The lamp is white: every one gets its own colour in the game."""
    return [stripes([(0, -.7, 0), (0, 1.15, 0)], .075, 8, 3, 1.8), lathe([(.2, 1.12), (.22, 1.18), (.2, 1.24), (.1, 1.26)], 'gold', 8, 40), lathe([(.13, 1.24), (.27, 1.36), (.3, 1.52), (.24, 1.68), (.12, 1.76)], 'lamp', 10, 180), lathe([(.3, 1.7), (.24, 1.82), (.08, 1.92), (.05, 2.0), (0, 2.02)], 'gold', 8, 40), lathe([(.31, 1.73), (.26, 1.86), (.1, 1.97), (0, 2.0)], 'snow', 8, 180).put((0, .03, 0))]
def penguin():
    out = [lathe([(0, 0), (.3, .02), (.46, .2), (.5, .5), (.42, .9), (.33, 1.12)], 'black', 12, 180, per=2), ball(.37, 'black', 12, 8).put((0, 1.32, 0)), ball(.42, 'white', 12, 8, (.9, 1.22, .6)).put((0, .55, -.27)), ball(.27, 'white', 10, 6, (1.05, .85, .5)).put((0, 1.3, -.24)), carrot(.1, .3).put((0, 1.27, -.36))]
    for s in (-1, 1): out += [ball(.05, 'eye', 6, 4).put((s * .13, 1.4, -.36)), ball(.17, 'orange', 7, 4, (1, .4, 1.4)).put((s * .2, .04, -.14)), tube([(s * .36, 1.02, 0), (s * .66, 1.18, -.02), (s * .86, 1.5, -.04)], [.1, .12, .05], 'black', 6, 2, flat_=.45, sharp=180)]
    out += [tube([(.34 * math.sin(a), 1.08, .34 * math.cos(a)) for a in np.linspace(0, 2 * PI, 9, endpoint=False)], .1, 'cloth', 6, 1, closed=True, sharp=180), lathe([(.36, 1.5), (.35, 1.62), (.2, 1.82), (0, 1.88)], 'knit', 10, 180), pompom(.12).put((0, 1.92, 0))]; return out
def elf():
    out = [lathe([(.0, .5), (.4, .5), (.42, .58), (.3, .98), (.24, 1.2)], 'felt', 12, 45), lathe([(.35, .82), (.36, .9), (.3, .92)], 'gold', 12, 40), ball(.36, 'skin', 12, 9).put((0, 1.5, 0)), ball(.07, 'pink', 6, 4).put((0, 1.46, -.36))]
    for s in (-1, 1): out += [ball(.045, 'eye', 6, 4).put((s * .12, 1.55, -.33)), tube([(s * .15, .55, 0), (s * .15, .1, 0)], .09, ['white', 'red'], 6, 1, twist=0), tube([(s * .15, .07, .08), (s * .15, .07, -.18), (s * .15, .2, -.34)], [.1, .1, .04], 'cloth', 6, 2, sharp=180), tube([(s * .26, 1.12, 0), (s * .52, 1.36, -.05), (s * .58, 1.76, -.08)], [.08, .08, .07], 'felt', 6, 2), ball(.09, 'cream', 7, 5).put((s * .59, 1.84, -.08)), tube([(s * .3, 1.5, 0), (s * .52, 1.6, .02)], [.09, .02], 'skin', 5, 1, flat_=.5)]
    out += [tube([(0, 1.7, 0), (0, 1.98, .02), (.05, 2.2, .1), (-.06, 2.3, .25)], [.35, .24, .12, .05], 'cloth', 10, 2, sharp=180, caps=False), lathe([(.33, 1.62), (.4, 1.68), (.4, 1.78), (.32, 1.82)], 'fur', 10, 180), ball(.07, 'gold', 6, 5).put((-.08, 2.32, .29))]; return out
def fan():
    """A snowman who came to watch: simpler than the one in common.py, because there are many."""
    return [ball(.52, 'snow', 11, 8, (1.05, .9, 1.05)).put((0, .4, 0)), ball(.37, 'snow', 10, 7).put((0, 1.06, 0)), ball(.27, 'snow', 10, 7).put((0, 1.56, 0)), carrot(.06, .34).put((0, 1.57, -.24)), *[ball(.04, 'coal', 5, 4).put((s * .1, 1.65, -.23)) for s in (-1, 1)], *[ball(.045, 'coal', 5, 4).put((0, y, -.35)) for y in (1.2, 1.0)], tube([(.27 * math.sin(a), 1.34, .27 * math.cos(a)) for a in np.linspace(0, 2 * PI, 8, endpoint=False)], .085, 'cloth', 6, 1, closed=True, sharp=180), [p.put((0, 1.76, 0), (.05, 0, .1)) for p in (lathe([(0, 0), (.3, 0), (.3, .05), (.19, .06), (.2, .34), (0, .35)], 'hatblack', 10, 45), lathe([(.2, .06), (.2, .13)], 'cloth', 10, 45))],
            *[tube([(s * .3, 1.12, 0), (s * .6, 1.4, 0), (s * .74, 1.78, -.04)], [.035, .03, .015], 'bark', 4, 1) for s in (-1, 1)], tube([(.52, .95, -.1), (.52, 1.95, -.1)], .02, 'gold', 4, 1), plate([(0, 0), (.42, .13), (0, .27)], .03, 'red', 0).put((.53, 1.66, -.1), (0, .2, 0))]


# ---------- near the start, and what each track is known by ----------
def awning(w, d, y, a='red', b='white', slope=.5):
    """A striped cloth roof with a wavy edge."""
    n = 10; v, f, c = [], [], []; rows = [(d / 2, .55), (0, .28 + slope * .2), (-d * .42, .0), (-d / 2, -.12), (-d / 2 - .02, -.42)]
    for z, h in rows:
        for i in range(n * 2 + 1): x = -w / 2 + w * i / (n * 2); v.append((x, y + h - (.13 * (i % 2 == 0) if h < -.3 else 0), z))
    m = n * 2 + 1
    for k in range(len(rows) - 1):
        for i in range(m - 1): f.append((k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i)); c.append(a if (i // 2) % 2 else b)
    top = Shape(v, f, c, 50); return [top, Shape(top.v - np.array([0, .07, 0]), [q[::-1] for q in f], c, 50)]
def stall(kind=0):
    """A market stall, open towards -z."""
    a, b = [('red', 'white'), ('green', 'cream'), ('blue', 'white')][kind]; out = [box(4, .16, 2.4, 'wood2', .03, 1).put((0, .08, 0)), box(3.8, 1.05, .16, 'wood', .04, 1).put((0, .66, -1.0)), box(4.1, .14, .8, 'wood2', .05, 1).put((0, 1.24, -.95)), box(3.8, 2.5, .12, 'wood2', 0).put((0, 1.4, 1.1)), *awning(4.6, 3.0, 2.75, a, b)]
    for s in (-1, 1): out += [stripes([(s * 1.95, 0, -1.1), (s * 1.95, 2.75, -1.1)], .1, 8, 4, 2), box(.14, 3.1, .14, 'wood', 0).put((s * 1.95, 1.55, 1.05)), box(.1, 1.0, 2.0, 'wood', 0).put((s * 1.95, .62, 0))]
    out.append(wobble(loft([(-2.25, 0, 0, .34, .1, 2.2), (-1.2, .05, .03, .62, .17, 2.4), (0, 0, .03, .66, .2, 2.4), (1.2, .04, .03, .6, .17, 2.4), (2.25, 0, 0, .34, .1, 2.2)], 'snow', 10, 180).put(rot=(0, PI / 2, 0)), .07, 1.2, kind).put((0, 3.26, .85), (-.2, 0, 0)))
    for k in range(7): x = -1.95 + k * .65; out.append(ball(.1, ['bulby', 'bulbr', 'bulbg', 'bulbb'][k % 4], 6, 4).put((x, 2.3 + .1 * math.cos(k * PI / 1.5), -1.5)))
    if kind == 0:
        for k in range(5): out.append(ball(.21, ['pink', 'yellow', 'red', 'mint', 'purple'][k], 9, 6, (1, .8, 1)).put((-1.4 + k * .7, 1.44, -1.0)))
        out += [lathe([(.3, 1.3), (.34, 1.7), (.3, 1.72), (.27, 1.4), (0, 1.38)], 'glass', 10, 40).put((s * 1.0, 0, -.68)) for s in (-1, 1)]
    if kind == 1:
        out += [lathe([(.18, 1.3), (.2, 1.55), (.17, 1.56), (.16, 1.5), (0, 1.5)], ['red', 'white', 'choc', 'choc'], 8, 40).put((x, 0, -1.05)) for x in (-1.5, -1.1, -.7)] + [lathe([(.42, 1.3), (.5, 1.45), (.48, 1.95), (.3, 2.05), (0, 2.1)], 'brass', 12, 45).put((.9, 0, -.8)), tube([(.9, 1.55, -1.28), (.9, 1.5, -1.5), (.9, 1.4, -1.52)], .05, 'brass', 5, 1)]
    if kind == 2:
        for k in range(4): out += [p.put((-1.35 + k * .9, 1.31, -.95), (0, k * .5, 0), .42) for p in (box(1.2, 1, 1.2, ['red', 'green', 'purple', 'yellow'][k], .05, 1).put((0, .5, 0)), box(.24, 1.03, 1.24, 'gold', 0).put((0, .5, 0)), box(1.24, 1.03, .24, 'gold', 0).put((0, .5, 0)))]
    return out
def stand():
    """Three steps for whoever comes to watch, 9 wide, facing -z: rows at z = -1, .1, 1.2 and y = .55, 1.15, 1.75."""
    out = []
    for k in range(3): out += [box(9, .18, 1.1, 'wood', .04, 1).put((0, .46 + k * .6, -1 + k * 1.1)), box(8.9, .5 + k * .6, .1, ['red', 'cream', 'green'][k], 0).put((0, .2 + k * .3, -1.5 + k * 1.1))]
    for s in (-1, 1): out += [box(.18, 3.6, .18, 'wood2', 0).put((s * 4.4, 1.8, 1.7)), box(.18, 3.2, .18, 'wood2', 0).put((s * 4.4, 1.6, -1.4))]
    out += awning(9.6, 4.2, 3.4, 'green', 'cream', .7); out.append(wobble(loft([(-4.7, 0, 0, .4, .1, 2.2), (-2.4, .05, .04, .8, .2, 2.4), (0, 0, .04, .8, .24, 2.4), (2.4, .04, .04, .8, .2, 2.4), (4.7, 0, 0, .4, .1, 2.2)], 'snow', 10, 180).put(rot=(0, PI / 2, 0)), .1, .8, 3).put((0, 4.0, 1.2), (-.2, 0, 0)))
    for k in range(13): out.append(ball(.13, ['bulby', 'bulbr', 'bulbg', 'bulbb'][k % 4], 6, 4).put((-4.5 + k * .75, 2.82 + .1 * math.cos(k * PI / 2), -2.1)))
    return out
def biscuit():
    """A gingerbread man as tall as a house, waving."""
    pts = [(0, 11.2, 2.35), (0, 7.2, 1.9), (0, 5.6, 2.2), (-1.3, 7.6, 1.1), (-3.2, 8.4, 1.05), (-4.6, 9.8, 1.15), (1.3, 7.6, 1.1), (3.2, 6.9, 1.05), (4.6, 6.0, 1.15), (-1.2, 3.4, 1.35), (-1.9, 1.2, 1.4), (1.2, 3.4, 1.35), (1.9, 1.2, 1.4)]
    links = [(0, 1), (1, 2), (1, 3), (3, 4), (4, 5), (1, 6), (6, 7), (7, 8), (2, 9), (9, 10), (2, 11), (11, 12)]; discs = [lathe([(0, -.5), (r * .92, -.5), (r, -.38), (r, .38), (r * .92, .5), (0, .5)], 'ginger', 20, 40).put((x, y, 0), (PI / 2, 0, 0)) for x, y, r in pts]
    for a, b in links:
        (x, y, r), (u, w, q) = pts[a], pts[b]; d = math.atan2(w - y, u - x); L = math.hypot(u - x, w - y); discs.append(plate([(0, -r * .9), (L, -q * .9), (L, q * .9), (0, r * .9)], 1, 'ginger', 0).put((x, y, 0), (0, 0, d)))
    out = [join(*discs).fuse(.22, 1000, 'ginger')]; z = -.62
    line = lambda pts, r=.16, c='icing': tube([(x, y, z) for x, y in pts], r, c, 6, 2, sharp=180)
    out += [line([(1.35 * math.sin(a), 11.0 - .95 * math.cos(a)) for a in np.linspace(-1.2, 1.2, 8)]), *[ball(.36, 'icing', 10, 7, (1, 1.15, .5)).put((s * .85, 11.7, z)) for s in (-1, 1)], *[ball(.2, 'eye', 8, 6, (1, 1.1, .6)).put((s * .85, 11.65, z - .17)) for s in (-1, 1)], *[ball(.32, c, 10, 7, (1, 1, .6)).put((0, y, z)) for c, y in (('red', 8.1), ('green', 6.9), ('yellow', 5.7))]]
    for (x, y), a in (((-4.5, 9.7), .75), ((4.5, 6.05), -.72), ((-1.85, 1.6), 0), ((1.85, 1.6), 0)): out.append(line([(x + (k - 3) * .3 * math.cos(a) - (.2 if k % 2 else -.2) * math.sin(a), y + (k - 3) * .3 * math.sin(a) + (.2 if k % 2 else -.2) * math.cos(a)) for k in range(7)], .11))
    out += [[p.put((0, 9.35, -.75), (-PI / 2, 0, 0), 2.6) for p in flat(bow(1, 'red', False))], [p.put((.3, 13.2, 0), (0, 0, -.14), 2.2) for p in [join(*flat(common.HATS['santa']()), sharp=180).thin(420)]], wobble(lathe([(5.5, -1), (4.4, .1), (2.4, .7), (0, .8)], 'snow', 18, 180), .3, .3, 2)]; return out
def icecastle():
    out = []; spire = lambda x, z, r, h, top=1.0: [lathe([(r * 1.15, -1), (r * 1.1, .3), (r, .8), (r * .92, h), (r * 1.15, h + .25), (r * 1.2, h + .7)], 'ice', 10, 30).put((x, 0, z)), lathe([(r * 1.3, h + .65), (r * .8, h + 1.4 * top), (r * .3, h + 2.7 * top), (0, h + 3.8 * top)], 'sky', 10, 40).put((x, 0, z)), ball(.2, 'lamp', 7, 5).put((x, h + 3.9 * top, z)), lathe([(r * 1.32, h + .72), (r * .95, h + 1.25 * top), (r * .7, h + 1.65 * top)], 'snow', 10, 180).put((x, .06, z))]
    out += [spire(0, 1, 2.1, 9, 1.4), spire(-4, 0, 1.4, 6), spire(4, 0, 1.4, 6), spire(-2.4, 3, 1.1, 7.6), spire(2.4, 3, 1.1, 7.6)]
    out += [box(8, 4.2, 1.4, 'ice', .12, 1).put((0, 1.6, -.2))] + [box(.8, .9, 1.5, 'ice', .1, 1).put((x, 4.1, -.2)) for x in (-2.4, -1.2, 0, 1.2, 2.4)]
    out += [lathe([(0, 0), (1.15, 0), (1.15, 1.7), (1, 2.2), (.6, 2.65), (0, 2.8)], 'window', 14, 40).put((0, 0, -.86), size=(1, 1, .1)), tube([(-1.25, 0, -.95), (-1.25, 1.75, -.95), (-.7, 2.7, -.95), (0, 3.0, -.95), (.7, 2.7, -.95), (1.25, 1.75, -.95), (1.25, 0, -.95)], .17, 'snow', 6, 2, sharp=180)]
    for x, y, z in ((0, 6.2, -1.06), (0, 8.1, -.98), (-4, 4.3, -1.36), (4, 4.3, -1.36), (-2.4, 6.2, 1.93), (2.4, 6.2, 1.93)): out.append(lathe([(0, -.45), (.28, -.45), (.28, .2), (0, .55)], 'window', 8, 40).put((x, y, z), size=(1, 1, .4)))
    rnd = random.Random(2)
    for k in range(9): a = k * .7 + .3; out.append(lathe([(.5, -.5), (.42, rnd.uniform(.6, 1.4)), (0, rnd.uniform(1.8, 3.4))], 'ice', 6, 20).put((7 * math.sin(a), 0, 1 + 5 * math.cos(a)), (rnd.uniform(-.25, .25), 0, rnd.uniform(-.25, .25))))
    out.append(wobble(lathe([(9, -1.2), (7.6, -.1), (5.6, .35), (0, .4)], 'snow', 18, 180), .35, .3, 5).put((0, 0, 1))); return out
def reindeer(pose=0, nose=True):
    """Runs towards -z. Two poses that follow each other look like a gallop. Stands on y = 0."""
    a = [(.75, -.35), (.95, -.1), (-.7, .3), (-.95, .05)] if pose == 0 else [(-.55, .45), (-.35, .65), (.55, -.45), (.3, -.7)]
    skin = join(ball(.5, 'deer', 14, 10, (.86, .92, 1.5)).put((0, 1.35, .1)), ball(.42, 'deer', 12, 9, (.92, 1, 1)).put((0, 1.46, -.5)), tube([(0, 1.5, -.62), (0, 1.86, -.86), (0, 2.12, -.98)], [.31, .22, .19], 'deer', 9, 2), ball(.29, 'deer', 12, 9, (.92, .95, 1.1)).put((0, 2.2, -1.1)), ball(.2, 'deer', 10, 7, (.95, .82, 1.4)).put((0, 2.1, -1.38))).fuse(.075, 560, 'deer')
    skin = skin.paint(lambda p, n, c: 'deer2' if (p[1] < 1.12 and abs(p[2]) < .8) or (p[2] < -1.4) or (n[1] < -.3 and p[2] < -.7) else c); out = [skin, ball(.15, 'fur', 8, 6, (1, 1, .8)).put((0, 1.62, .84))]
    for k, (swing, knee) in enumerate(a):
        s = -1 if k % 2 == 0 else 1; z = -.46 if k < 2 else .5; x = s * .25; mz = z - .52 * math.sin(swing); my = 1.16 - .52 * math.cos(swing); fz = mz - .56 * math.sin(swing + knee); fy = my - .56 * math.cos(swing + knee)
        out += [tube([(x, 1.24, z), (x, my, mz), (x, fy + .1, fz)], [.17, .1, .065], 'deer', 6, 2, sharp=180), lathe([(.1, 0), (.085, .16), (0, .17)], 'hoof', 7, 45).put((x, fy, fz), (swing + knee, 0, 0))]
    for s in (-1, 1):
        out += [p.put((s * .06, 2.36, -1.04), (.15, 0, 0), .78) for p in [join(*common.antler(s), sharp=60).thin(170)]]; out += [ball(.11, 'deer', 7, 5, (1.7, .55, .9)).put((s * .32, 2.34, -.98), (0, 0, s * .3)), ball(.05, 'eye', 7, 5).put((s * .2, 2.27, -1.31)), ball(.018, 'white', 4, 3).put((s * .215, 2.29, -1.35))]
    out += [ball(.12 if nose else .085, 'nose' if nose else 'eye', 10, 7).put((0, 2.13, -1.68)), tube([(.3 * math.sin(t), 1.76 + .14 * math.cos(t), -.74 - .27 * math.cos(t)) for t in np.linspace(0, 2 * PI, 10, endpoint=False)], .06, 'cloth', 6, 1, closed=True, sharp=180)]
    for t in (-.8, 0, .8): out.append(ball(.07, 'gold', 7, 5).put((.32 * math.sin(t), 1.86, -1.02 + .1 * abs(t))) if t else ball(.085, 'gold', 7, 5).put((0, 1.86, -1.04)))
    return out
def sleigh():
    """Father Christmas's sleigh, full of gifts, behind two reindeer, taking off over a snowdrift. Goes towards -z."""
    hull = loft([(-1.7, 0, 1.6, .5, .28, 2.6), (-1.5, 0, 1.45, .78, .5, 3), (-.9, 0, 1.3, .92, .6, 3.2), (.2, 0, 1.28, .98, .66, 3.4), (1.2, 0, 1.4, .98, .78, 3.2), (1.7, 0, 1.75, .9, .85, 2.8), (1.95, 0, 2.1, .75, .6, 2.6)], 'red', 16, 45).cut(loft([(-1.3, 0, 2.2, .55, .7, 3), (0, 0, 2.05, .8, .85, 3.4), (1.5, 0, 2.2, .75, .7, 3)], 'darkred', 12))
    out = [hull]
    for s in (-1, 1):
        out += [tube([(s * .85, .12, 2.0), (s * .85, .1, 0), (s * .85, .12, -1.6), (s * .85, .5, -2.3), (s * .85, 1.05, -2.35), (s * .85, 1.2, -2.0)], .08, 'gold', 7, 3), tube([(s * .85, .1, 1.1), (s * .85, .85, 1.0)], .055, 'gold', 6, 1), tube([(s * .85, .1, -.9), (s * .85, .85, -.8)], .055, 'gold', 6, 1), tube([(s * .5, 1.86, -1.72), (s * .8, 1.98, -1.45), (s * .97, 1.92, -.8), (s * 1.02, 1.92, .2), (s * 1.02, 2.16, 1.1), (s * .94, 2.58, 1.65), (s * .72, 2.66, 1.98)], .075, 'gold', 6, 2, sharp=180)]
    sack = blob([(0, 2.3, 1.0, .72), (.1, 2.8, 1.0, .5), (.05, 3.15, 1.02, .22)], 'wood', 420, .12); out += [sack, tube([(.28 * math.sin(t) + .05, 3.05, 1.02 + .28 * math.cos(t)) for t in np.linspace(0, 2 * PI, 8, endpoint=False)], .06, 'gold', 5, 1, closed=True)]
    for (x, y, z, c, r, q) in ((-.5, 1.85, .35, 'green', 'white', .55), (.5, 1.85, .3, 'blue', 'gold', .5), (0, 2.0, .2, 'purple', 'yellow', .42)): out += [p.put((x, y, z), (0, x, .1), q) for p in (box(1, 1, 1, c, .05, 1).put((0, .5, 0)), box(.2, 1.03, 1.03, r, 0).put((0, .5, 0)), box(1.03, 1.03, .2, r, 0).put((0, .5, 0)))]
    who = [blob([(0, 2.1, -.45, .55, 1, 1.1, .85), (0, 1.75, -.5, .55)], 'cloth', 300, .1), ball(.33, 'skin', 11, 8).put((0, 2.95, -.45)), wobble(blob([(0, 2.72, -.66, .24), (0, 2.5, -.7, .2), (-.17, 2.78, -.6, .15), (.17, 2.78, -.6, .15)], 'fur', 220, .07), .03, 4), ball(.07, 'pink', 6, 4).put((0, 2.95, -.78)), *[ball(.035, 'eye', 5, 4).put((s * .12, 3.03, -.75)) for s in (-1, 1)], [p.put((0, 3.14, -.45), (0, 0, 0), .56) for p in common.HATS['santa']()], tube([(.45, 2.35, -.5), (.85, 2.7, -.6), (.95, 3.2, -.65)], [.16, .15, .13], 'cloth', 7, 2), fluff(.13, .05, n=9).put((.95, 3.22, -.65)), ball(.12, 'white', 7, 5).put((.96, 3.36, -.66)), tube([(-.45, 2.35, -.5), (-.6, 2.05, -.95), (-.3, 2.0, -1.2)], [.16, .15, .12], 'cloth', 7, 2)]
    tilt = lambda parts: [p.put((0, 1.5, 0), (.24, 0, 0)) for p in flat(parts)]; deer = [join(*flat(reindeer(pose, x < 0)), sharp=60).thin(950).put((x, 0.1, z)) for x, z, pose in ((-.72, -4.2, 0), (.72, -4.4, 1))]
    reins = [tube([(s * .4, 2.0, -1.2), (s * .6, 1.75, -2.6), (s * .72, 1.7, -4.0)], .025, 'gold', 4, 2) for s in (-1, 1)]
    return tilt([join(*flat(out)).thin(1700), join(*flat(who), sharp=60).thin(1000), deer, reins]) + [wobble(lathe([(5, -1.4), (4, .2), (2.6, 1.0), (1.2, 1.45), (0, 1.5)], 'snow', 16, 180), .3, .35, 8).put((0, 0, .6), size=(.8, 1, 1.2))]
def ferris():
    """The still part of the big wheel: legs, a ticket booth. Its axle is at y = 9."""
    out = [wobble(lathe([(6.5, -1.2), (5.6, .1), (3.5, .3), (0, .35)], 'snow', 16, 180), .2, .3, 4)]
    for z in (-1.15, 1.15):
        for s in (-1, 1): out.append(stripes([(s * 3.6, 0, z * 1.5), (0, 9, z)], .24, 10, 7, 4))
        out += [lathe([(.75, 0), (.75, .2), (.5, .3), (0, .32)], 'gold', 16, 40).put((0, 9, z), (PI / 2 * np.sign(z), 0, 0)), tube([(-1.8, 4.5, z * 1.25), (1.8, 4.5, z * 1.25)], .12, 'gold', 6, 1)]
    out += [p.put((5.2, 0, -1.6), (0, .3, 0), .8) for p in flat(stall(0)[:4])] + [p.put((5.2, 0, -1.6), (0, .3, 0), .8) for p in awning(4.6, 3, 2.75, 'purple', 'yellow')]; return out
def bigwheel():
    """The part that turns, around z."""
    R = 7.4; out = []
    for z in (-.85, .85):
        out += [tube([(R * math.sin(a), R * math.cos(a), z) for a in np.linspace(0, 2 * PI, 24, endpoint=False)], .13, 'gold', 4, 1, closed=True, sharp=180), tube([(R * .62 * math.sin(a), R * .62 * math.cos(a), z) for a in np.linspace(0, 2 * PI, 16, endpoint=False)], .08, 'red', 4, 1, closed=True, sharp=180)]
        for k in range(8): a = k * PI / 4; out.append(tube([(0, 0, z), (R * math.sin(a), R * math.cos(a), z)], .09, 'white', 4, 0, caps=False))
        for k in range(20): a = k * PI / 10; out.append(ball(.17, ['bulby', 'bulbr', 'bulbg', 'bulbb'][k % 4], 5, 3).put((R * math.sin(a), R * math.cos(a), z * 1.16)))
    out.append(lathe([(.4, -1.1), (.4, 1.1)], 'gold', 10).put(rot=(PI / 2, 0, 0))); return out
def gondola():
    """Hangs from the wheel: its bar is at the origin. White takes the colour of the cabin."""
    return [tube([(0, 0, -.85), (0, 0, .85)], .07, 'gold', 5, 0), *[tube([(0, 0, z), (0, -.95, z * .8)], .05, 'gold', 5, 0) for z in (-.6, .6)], lathe([(0, -2.1), (.55, -2.05), (.82, -1.75), (.86, -1.35), (.76, -1.35), (.6, -1.7), (0, -1.72)], 'white', 14, 45), tube([(.84 * math.sin(a), -1.33, .84 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .06, 'gold', 5, 1, closed=True), lathe([(1.0, -.72), (.6, -.4), (.1, -.22), (0, -.2)], 'white', 14, 40), lathe([(.98, -.78), (1.03, -.7), (.98, -.68)], 'gold', 14, 40), ball(.24, 'skin', 8, 6).put((.2, -1.12, .1)), ball(.22, 'ginger', 8, 6).put((-.28, -1.15, -.08))]


# ---------- in the gift boxes of the kart race ----------
def mark(size, deep, colour): return letters('?', size, deep, colour, .03)
def gift():
    """Its middle is the origin."""
    out = [box(1.66, 1.34, 1.66, 'blue', .07, 2).put((0, -.08, 0)), box(1.78, .32, 1.78, 'sky', .07, 2).put((0, .58, 0))]
    for a, b in ((.3, 1.74), (1.74, .3)): out += [box(a, 1.4, b, 'gold', .03, 1).put((0, -.07, 0)), box(a, .36, b + .1 if b > a else b, 'gold', .03, 1).put((0, .59, 0), size=(1.06 if a > b else 1, 1, 1))]
    out += [p.put((0, .76, 0), (0, .5, 0), 1.25) for p in flat(bow(1, 'gold'))]
    for k in range(4):
        q = k * PI / 2; out += [lathe([(0, 0), (.47, 0), (.47, .06), (0, .07)], 'gold', 16, 30).put(rot=(-PI / 2, 0, 0)).put((-math.sin(q) * .87, -.08, -math.cos(q) * .87), (0, q, 0)), mark(.92, .06, 'bulby').thin(170).put(rot=(0, PI, 0)).put((-math.sin(q) * .96, -.08, -math.cos(q) * .96), (0, q, 0))]
    return out
def ask(): return [letters('?', 1.5, .3, 'bulby', .07).thin(420).put(rot=(0, PI, 0))]
def snowball():
    out = [wobble(ball(1.02, 'snow', 16, 11), .13, 1.5, 6)]; rnd = random.Random(8)
    for k in range(9): a, b = rnd.uniform(0, 6.28), rnd.uniform(-1, 1); r = rnd.uniform(.2, .34); c = math.cos(b) * .9; out.append(wobble(ball(r, 'snow', 7, 5), .06, 3, k).put((c * math.sin(a), .9 * math.sin(b), c * math.cos(a))))
    out += [tube([(.5, .6, .4), (.86, .98, .66), (1.02, 1.36, .7)], [.07, .05, .03], 'bark', 5, 2), tube([(.84, .96, .64), (.98, 1.1, .92)], [.04, .02], 'bark', 4, 1), carrot(.13, .5).put((-.2, -.3, -.95)), *[ball(.08, 'coal', 6, 4).put((x, y, -.95)) for x, y in ((-.42, .05), (.02, .12))]]; return out
def pudding():
    out = [ball(1.12, 'choc', 18, 9, (1, .82, 1)).put((0, .8, 0)), icing(1.15, 8, low=.1, seed=4).put((0, .8, 0), size=(1, .84, 1)), [p.put((0, 1.68, 0), (0, .5, 0), 1.5) for p in [join(*flat(holly())).thin(300)]]]; rnd = random.Random(3)
    for k in range(16): a = k * 2.4; e = rnd.uniform(-.75, -.05); out.append(ball(rnd.uniform(.06, .1), rnd.choice(['choc2', 'choc2', 'berry', 'fudge']), 6, 4).put((1.1 * math.cos(e) * math.sin(a), .8 + .9 * math.sin(e), 1.1 * math.cos(e) * math.cos(a))))
    n = 18; edge = [(1.35 + .28 * math.sin(k * 2.1) + .14 * math.sin(k * 5.3)) for k in range(n)]; v = [(0, .12, 0)] + [(r * q * math.sin(2 * PI * k / n), y, r * q * math.cos(2 * PI * k / n)) for q, y in ((.9, .11), (1.02, .05), (1.05, -.02)) for k, r in enumerate(edge)]
    f = [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [(1 + j * n + k, 1 + (j + 1) * n + k, 1 + (j + 1) * n + (k + 1) % n, 1 + j * n + (k + 1) % n) for j in range(2) for k in range(n)]; out.append(Shape(v, f, 'icing', 180)); return out
def baublecap(): return [lathe([(.34, 2.2), (.38, 2.26), (.36, 2.52), (.2, 2.6), (0, 2.62)], 'gold', 12, 45, wave=lambda a, k: 1 + .06 * math.cos(a * 6)), tube([(.15 * math.sin(a), 2.76 + .16 * math.cos(a), 0) for a in np.linspace(0, 2 * PI, 10, endpoint=False)], .035, 'gold', 5, 1, closed=True)]
def strip():
    """The frame around a turbo strip, 4.6 by 4.8: two rails with lamps, and a ramp's edge."""
    out = []
    for s in (-1, 1): out += [box(.2, .16, 4.9, 'gold', .05, 1).put((s * 2.4, .04, 0)), *[ball(.095, 'bulby' if k % 2 else 'bulbr', 7, 4).put((s * 2.4, .13, -2 + k * .8)) for k in range(6)]]
    return out + [box(4.9, .1, .16, 'gold', .04, 1).put((0, .02, z)) for z in (-2.42, 2.42)]


if __name__ == '__main__':
    toy('car', car(), rays=40, deep=.55); toy('driver', driver(), rays=40, deep=.5); toy('tyre', tyre(), rays=32, deep=.4); toy('key', key(), rays=24, deep=.4)
    toy('gatepost', gatepost(), rays=32, deep=.45, floor=0); toy('gatebeam', [join(*flat(gatebeam()), sharp=50).thin(2300)], rays=24, deep=.45); toy('board', board(), rays=24, deep=.45); toy('lantern', lantern(), rays=24, deep=.35)
    toy('penguin', join(*flat(penguin()), sharp=60).thin(860), rays=32, floor=0, deep=.45); toy('elf', join(*flat(elf()), sharp=60).thin(860), rays=32, floor=0, deep=.45); toy('fan', join(*flat(fan()), sharp=60).thin(720), rays=32, floor=0, deep=.45)
    for k in range(3): toy(f'stall{k}', stall(k), rays=32, floor=0, deep=.55, reach=1.2)
    toy('stand', stand(), rays=32, floor=0, deep=.55, reach=.9); toy('biscuit', [join(*flat(biscuit()), sharp=60).thin(2700)], rays=32, floor=0, deep=.45); toy('icecastle', icecastle(), rays=32, floor=0, deep=.45); toy('sleigh', [join(*flat(sleigh()), sharp=60).thin(3300)], rays=32, deep=.5); toy('ferris', ferris(), rays=24, floor=0, deep=.45); toy('bigwheel', bigwheel(), rays=12, deep=.3); toy('gondola', gondola(), rays=24, deep=.45)
    toy('gift', [join(*flat(gift()), sharp=40).thin(1400)], rays=32, deep=.45); toy('ask', ask(), rays=8, deep=.2); toy('snowball', snowball(), rays=32, deep=.45); toy('deer0', join(*flat(reindeer(0)), sharp=60).thin(1650), rays=32, deep=.5); toy('deer1', join(*flat(reindeer(1)), sharp=60).thin(1650), rays=32, deep=.5); toy('pudding', pudding(), rays=32, deep=.45, floor=0); toy('baublecap', baublecap(), rays=16, deep=.3); toy('strip', strip(), rays=12, deep=.3)
    # Simpler ones of what stands along the road, for further away.
    for name, make, tris in (('tree', common.tree, 330), ('xmas', common.xmas, 900), ('house', common.house, 900), ('snowman', common.snowman, 620), ('cane', common.cane, 380), ('lolly', common.lolly, 300)): toy(name + '-far', join(*flat(make()), sharp=40).thin(tris), floor=0, rays=24, deep=.5)
    toy('car-far', join(*flat(car()), *flat(driver()), sharp=60).thin(1000), rays=1, deep=0); toy('tyre-far', lathe([(0, -.21), (.4, -.21), (.43, 0), (.4, .21), (0, .21)], 'black', 12, 40).put(rot=(0, 0, PI / 2)), rays=1, deep=0) # only for shadows
    save('race', steps=1365, turns=5)
