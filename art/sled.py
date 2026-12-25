"""Sled bumping: eight things to slide on, the teddy bears in them, the parachute that catches them, and what there is to find.
Run: python art/sled.py   The mountain itself is made in js/sled/models.js."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
from common import stripes, bow, holly, fluff
import shape

H = PI / 2
def toy(name, *parts, step=.006, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def circle(r, y, n=18, x=0, z=0): return [(x + r * math.sin(a), y, z + r * math.cos(a)) for a in np.linspace(0, 2 * PI, n, endpoint=False)]

# ---------- what they sit in: 1.45 wide, facing -z, on y = 0 ----------
def bumper():
    """The fat rubber ring around every sled, in the colour of the player: that is what bumps."""
    n = 32; s = tube(circle(.555, .27, n), .175, 'paint', 10, 0, closed=True, sharp=180)
    def ink(p, d, c): a = math.atan2(p[0], p[2]) / (2 * PI) * 8 % 1; return 'white' if a < .28 else c
    return [s.paint(ink), tube(circle(.555, .455, 24), .022, 'cream', 4, 0, closed=True, sharp=180), *[ball(.045, 'brass', 7, 5).put((.72 * math.sin(a), .33, .72 * math.cos(a))) for a in np.linspace(0, 2 * PI, 8, endpoint=False) + .11]]
def rockets():
    """Two fireworks at the back: they do the dash."""
    out = []
    for s in (-1, 1):
        r = [stripes([(0, 0, 0), (0, 0, .5)], .1, 12, 3, .9), lathe([(.112, 0), (.1, .06), (.055, .17), (0, .22)], 'yellow', 10, 40).put((0, 0, 0), (-H, 0, 0)), lathe([(.085, 0), (.13, .1), (.1, .1), (.05, .03)], 'iron', 10, 40).put((0, 0, .5), (H, 0, 0)), *[plate([(0, 0), (.13, .1), (.13, .22), (0, .17)], .025, 'blue', .008, 1).put((0, 0, .3), (H, 0, 0)).put(rot=(0, 0, a)).put((.08 * math.cos(a), .08 * math.sin(a), 0)) for a in (.5, 2.1, 3.7)]]
        out += [p.put((s * .36, .47, .42), (.16, s * -.12, 0)) for p in r]
    return out
def sledge():
    out = [box(.13, .05, 1.16, 'wood', .02, 1).put((x, .4, .02)) for x in (-.32, -.16, 0, .16, .32)] + [box(.86, .06, .1, 'wood2', .02, 1).put((0, .35, z)) for z in (-.38, .36)]
    for s in (-1, 1): out += [tube([(s * .4, .05, .62), (s * .4, .05, 0), (s * .4, .06, -.55), (s * .4, .2, -.86), (s * .4, .46, -.9), (s * .4, .58, -.74), (s * .4, .52, -.62)], .045, 'red', 7, 3)]
    return out + [tube([(-.4, .56, -.72), (0, .6, -.78), (.4, .56, -.72)], .035, 'red', 6, 2), *[p.put((0, .6, -.74), (-.3, 0, 0), .42) for p in flat(bow(1, 'gold', False))]]
def tube2():
    s = tube(circle(.4, .5, 28), .15, 'paint2', 9, 0, closed=True, sharp=180); return [s.paint(lambda p, d, c: 'white' if (math.atan2(p[0], p[2]) / (2 * PI) * 6) % 1 < .5 else 'red'), lathe([(0, .3), (.36, .3), (.36, .38), (0, .4)], 'cream', 16), *[tube([(s * .5, .6, -.1), (s * .62, .72, 0), (s * .5, .6, .1)], .028, 'cream', 5, 2) for s in (-1, 1)]]
def tub():
    n = 14; staves = lathe([(.4, .06), (.46, .3), (.52, .68), (.47, .68), (.42, .34), (0, .32)], 'wood', n * 2, 28, wave=lambda a, k: 1 + (.02 if int(a / (2 * PI) * n * 2 + .5) % 2 else 0)).paint(lambda p, d, c: ['wood', 'antler', 'wood2'][int((math.atan2(p[0], p[2]) / (2 * PI) % 1) * n) * 7 % 3])
    return [staves, *[lathe([(r + .015, y - .035), (r + .035, y - .02), (r + .04, y + .02), (r + .02, y + .035)], 'brass', 24, 30) for r, y in ((.515, .6), (.485, .46))], *[tube([(s * .5, .66, -.1), (s * .58, .82, -.08), (s * .58, .82, .08), (s * .5, .66, .1)], .035, 'wood2', 6, 2) for s in (-1, 1)], *[ball(r, 'white', 9, 6).put((x, .68, z)) for x, z, r in ((.3, -.28, .1), (.38, -.12, .075), (.18, -.38, .08), (-.33, -.25, .09), (-.4, .1, .07), (.36, .22, .08))]]
def pot():
    return [lathe([(0, .05), (.4, .05), (.47, .12), (.5, .3), (.5, .66), (.55, .7), (.52, .73), (.46, .7), (.45, .36), (0, .34)], ['darkred'] * 4 + ['white'] * 3 + ['cream', 'cream'], 26, 40), *[tube([(s * .5, .56, -.13), (s * .68, .58, -.1), (s * .68, .58, .1), (s * .5, .56, .13)], .04, 'iron', 7, 2) for s in (-1, 1)], *[ball(.035, 'white', 6, 4, (1, 1, .4)).put((.5 * math.sin(a), .48, .5 * math.cos(a)), (0, a, 0)) for a in np.linspace(0, 2 * PI, 12, endpoint=False)]]
def giftbox():
    s = .78; out = [box(s, .1, s, 'green', .03, 1).put((0, .12, 0))]
    for k in range(4): a = k * H; out += [box(s, .5, .06, 'green', .02, 1).put((0, .42, -s / 2 + .03)).put(rot=(0, a, 0)), box(.15, .52, .075, 'gold', .015, 1).put((0, .42, -s / 2 + .03)).put(rot=(0, a, 0))]
    out += [box(s, .06, s, 'felt', .02, 1).put((0, .33, 0)), *[p.put((0, .64, -.42), (.5, 0, 0), .62) for p in flat(bow(1, 'gold'))]]
    lid = [box(.88, .12, .88, 'green', .03, 1), box(.15, .13, .9, 'gold', .015, 1), box(.9, .13, .15, 'gold', .015, 1)]; return out + [p.put((0, .7, .52), (1.18, 0, 0), .82) for p in lid]
def clog():
    """A wooden shoe, as they wear them in Holland."""
    rings = [(.66, 0, .3, .3, .2, 2.4), (.6, 0, .36, .4, .3, 2.6), (.3, 0, .38, .47, .34, 2.6), (0, 0, .37, .47, .32, 2.6), (-.35, 0, .38, .47, .3, 2.4), (-.62, 0, .42, .38, .26, 2.2), (-.82, 0, .52, .24, .17, 2), (-.96, 0, .66, .1, .09, 2), (-1.0, 0, .76, .03, .03, 2)]
    s = loft(rings, 'yellow', 20, 180); s = s.cut(loft([(.56, 0, .72, .3, .34, 2.4), (.3, 0, .72, .37, .36, 2.6), (0, 0, .72, .37, .36, 2.6), (-.2, 0, .74, .26, .28, 2.2)], 'antler', 16, 180)).soft(55)
    flower = [*[ball(.075, 'red', 8, 5, (1, .4, 1)).put((.12 * math.sin(a), .0, .12 * math.cos(a))) for a in np.linspace(0, 2 * PI, 6, endpoint=False)], ball(.07, 'white', 8, 5, (1, .6, 1)).put((0, .02, 0))]
    return [s, *[p.put((0, .695, -.44), (.24, 0, 0)) for p in flower], *[tube([(s * .2, .66, -.32), (s * .34, .6, -.3), (s * .42, .48, -.28)], .022, 'red', 5, 2) for s in (-1, 1)]]
def log():
    out = [tube([(0, .4, -.66), (0, .42, 0), (0, .4, .62)], .36, 'choc', 14, 2, caps=.05, sharp=50).bend(lambda x, y, z: (x * 1.16, y + .02 * math.sin(math.atan2(x, y - .4) * 9), z)).cut(ball(.42, 'fudge', 14, 9, (1, 1, 1.05)).put((0, .86, .08)))]
    for z, s in ((-.68, -1), (.64, 1)): out += [lathe([(0, 0), (.33, 0), (.33, .03), (0, .035)], 'cream', 18).put((0, .4, z), (s * H, 0, 0), (1.1, 1, 1)), tube([(.28 * (1 - k / 22) * math.cos(k * .8), .4 + .28 * (1 - k / 22) * math.sin(k * .8), z + s * .035) for k in range(21)], .024, 'choc', 5, 1, sharp=180)]
    out += [blob([(-.26, .66, -.42, .15), (0, .74, -.45, .16), (.26, .66, -.4, .15), (.1, .73, -.56, .12), (-.12, .72, -.32, .12)], 'icing', 260, .05), *[p.put((.02, .84, -.46), (0, .5, 0), .55) for p in flat(holly(1))]]
    return out
def duck():
    body = blob([(0, .42, .02, .5, 1, .72, 1.1), (0, .56, .46, .26, .9, .8, 1), (0, .74, .66, .12)], 'yellow', 620, .06).cut(ball(.4, 'yellow', 16, 10, (1, 1, 1)).put((0, .9, .12)))
    return [body.soft(60), ball(.29, 'yellow', 16, 11).put((0, .98, -.6)), blob([(0, .7, -.52, .2), (0, .56, -.42, .24)], 'yellow', 160, .06), plate([(-.13, 0), (.13, 0), (.1, .16), (0, .2), (-.1, .16)], .07, 'orange', .03, 2).put((0, .93, -.86), (-H - .15, 0, 0)), *[ball(.05, 'eye', 8, 6).put((s * .14, 1.05, -.83)) for s in (-1, 1)], *[ball(.017, 'white', 5, 4).put((s * .125, 1.075, -.872)) for s in (-1, 1)], *[ball(.2, 'yellow', 10, 7, (.35, .7, 1.1)).put((s * .5, .58, .16), (.25, 0, 0)) for s in (-1, 1)]]
SLEDS = [sledge, tube2, tub, pot, giftbox, clog, log, duck]

# ---------- a teddy bear, sitting at y = 0 ----------
def plush(s, a=.012, f=9): return wobble(s, a, f)
def body():
    out = [plush(blob([(0, .2, .02, .25, 1.08, .95, 1), (0, .4, .03, .2, 1.05, 1, .95)], 'deer', 320, .05)), ball(.185, 'deer2', 12, 8, (1, 1.15, .5)).put((0, .25, -.165))]
    out += [plush(tube([(s * .13, .1, -.1), (s * .19, .1, -.3), (s * .2, .15, -.42)], [.115, .11, .1], 'deer', 9, 2, sharp=180)) for s in (-1, 1)] + [ball(.095, 'deer2', 10, 6, (1, 1, .35)).put((s * .2, .17, -.505), (-.15, 0, 0)) for s in (-1, 1)]
    # A scarf in the colour of the player, with both ends flying behind.
    out += [tube([(.2 * math.sin(a), .53 + .015 * math.sin(a * 2), .02 + .17 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .085, 'paint', 8, 0, closed=True, sharp=180)]
    return out + [tube([(s * .06, .54, .18), (s * .12, .5, .32), (s * .17, .52, .5), (s * .2, .47, .62)], [.06, .08, .085, .08], ['paint', 'paint', 'white'], 8, 3, flat_=.4, sharp=60) for s in (-1, 1)]
def head():
    out = [plush(ball(.33, 'deer', 18, 12, (1.06, .97, .95)).put((0, .28, 0))), plush(ball(.16, 'deer2', 12, 8, (1.12, .82, .8)).put((0, .2, -.26)), .006), ball(.055, 'eye', 9, 6, (1.3, .9, .8)).put((0, .27, -.395))]
    out += [tube([(-.075, .155, -.385), (-.035, .125, -.4), (0, .16, -.405), (.035, .125, -.4), (.075, .155, -.385)], .012, 'eye', 4, 1, sharp=180)]
    for s in (-1, 1): out += [ball(.052, 'eye', 9, 7).put((s * .135, .34, -.275)), ball(.017, 'white', 5, 4).put((s * .12, .365, -.32)), plush(ball(.125, 'deer', 11, 7, (1, 1, .55)).put((s * .29, .5, .03), (0, 0, s * -.5)), .008), ball(.08, 'deer2', 9, 6, (1, 1, .4)).put((s * .29, .5, -.035), (0, 0, s * -.5)), ball(.05, 'pink', 8, 5, (1.2, .8, .4)).put((s * .215, .235, -.245), (0, s * -.7, 0))]
    return out
def arm():
    """From the shoulder at the origin, down along -y."""
    return [plush(tube([(0, 0, 0), (0, -.15, -.015), (0, -.3, -.05)], [.085, .09, .085], 'deer', 9, 2, sharp=180), .008), ball(.07, 'deer2', 8, 5, (1, .4, 1)).put((0, -.37, -.06))]

# ---------- up in the air ----------
def chute():
    """A parachute with a face that everybody knows. The cords come together at the origin."""
    n = 18; c = lathe([(0, 1.0), (.4, .94), (.78, .72), (1.0, .36), (1.06, .1), (1.0, .1), (.94, .34), (.72, .66), (.36, .87), (0, .92)], 'paint', n, 60, wave=lambda a, k: 1 + .05 * abs(math.cos(a * 4.5))).put((0, 1.0, 0)).paint(lambda p, d, c: 'white' if (math.atan2(p[0], p[2]) / (2 * PI) * 9) % 1 < .5 else c)
    out = [c, *[tube([(0, 0, 0), (math.sin(a) * 1.0, 1.12, math.cos(a) * 1.0)], .012, 'cream', 4, 0, caps=False) for a in np.linspace(0, 2 * PI, 9, endpoint=False)]]
    out += [ball(.21, 'nose', 14, 10).put((0, 1.62, -.96)), *[ball(.15, 'white', 11, 8, (.8, 1.1, .5)).put((s * .33, 1.86, -.72), (-.6, s * .3, 0)) for s in (-1, 1)], *[ball(.075, 'eye', 9, 6, (.9, 1.1, .6)).put((s * .31, 1.85, -.8), (-.6, 0, 0)) for s in (-1, 1)]]
    for s in (-1, 1): out += [tube([(s * .3, 1.92, 0), (s * .5, 2.25, .02), (s * .82, 2.5, .04)], [.07, .06, .03], 'antler', 7, 2), tube([(s * .5, 2.25, .02), (s * .42, 2.55, 0)], [.055, .025], 'antler', 6, 1), tube([(s * .66, 2.4, .03), (s * .95, 2.36, .03)], [.045, .022], 'antler', 6, 1)]
    return out
def cablecar():
    """A cable car, open at the front (-z), hanging from the wire at y = 2.5. The floor is at y = 0."""
    out = [box(1.36, .5, 1.04, 'red', .12, 3).put((0, .27, 0)), box(1.42, .1, 1.1, 'cream', .04, 1).put((0, .52, 0)), box(1.44, .16, 1.12, 'red', .07, 2).put((0, 1.62, 0)), box(1.2, .1, .9, 'cream', .04, 1).put((0, 1.74, 0))]
    out += [box(.09, 1.1, .09, 'cream', .02, 1).put((x, 1.07, z)) for x in (-.62, .62) for z in (-.46, .46)] + [box(.3, .3, .03, 'gold', .01, 1).put((0, .27, -.53), (0, 0, PI / 4))]
    out += [box(1.2, .06, .4, 'wood', .02, 1).put((0, .5, .2)), tube([(0, 1.74, 0), (0, 2.0, .16), (0, 2.42, .1)], .05, 'iron', 7, 2), box(.5, .12, .1, 'iron', .03, 1).put((0, 2.46, 0)), *[lathe([(0, -.03), (.09, -.03), (.09, .03), (0, .03)], 'steel', 12).put((x, 2.52, 0), (H, 0, 0)) for x in (-.18, .18)]]
    return out + [ball(.055, ['bulbr', 'bulby', 'bulbg', 'bulbb'][k % 4], 7, 5).put((-.6 + k * .2, 1.52 - .035 * math.sin(PI * ((k * .2) % .6) / .6), -.57)) for k in range(7)]
def balloon():
    """Far away: a bauble with a basket, and somebody waving."""
    out = [ball(1.5, 'red', 20, 14, (1, 1.08, 1)).put((0, 3.3, 0)).paint(lambda p, d, c: 'white' if (math.atan2(p[0], p[2]) / (2 * PI) * 7) % 1 < .5 else c), lathe([(.36, 4.82), (.36, 5.05), (0, 5.08)], 'gold', 12, 40), lathe([(1.545, 3.1), (1.56, 3.3), (1.545, 3.5)], 'gold', 24, 60)]
    return out + [lathe([(.36, 0), (.46, .1), (.48, .55), (.42, .55), (0, .5)], 'wood', 14, 40), *[tube([(.42 * math.sin(a), .55, .42 * math.cos(a)), (.8 * math.sin(a), 2.1, .8 * math.cos(a))], .02, 'cream', 4, 0) for a in (.8, 2.4, 3.9, 5.5)], ball(.24, 'cloth', 10, 7).put((0, .75, 0)), ball(.18, 'skin', 10, 7).put((0, 1.08, 0)), fluff(.17, .06, 'fur', 2, 12).put((0, 1.18, 0)), lathe([(.16, 1.2), (.1, 1.4), (0, 1.52)], 'cloth', 10), ball(.05, 'fur', 6, 4).put((0, 1.54, 0))]

# ---------- on the top ----------
def snowman():
    """It stands on a spring, and it does not like to be bumped into."""
    coil = tube([(.34 * math.sin(k * .75), .06 + k * .0135, .34 * math.cos(k * .75)) for k in range(26)], .04, 'steel', 6, 1, sharp=180); out = [coil, lathe([(0, 0), (.42, 0), (.42, .07), (0, .08)], 'iron', 18)]
    out += [wobble(ball(.6, 'snow', 18, 12, (1, .82, 1)).put((0, .84, 0)), .03, 3), wobble(ball(.41, 'snow', 16, 11, (1, .95, 1)).put((0, 1.52, 0)), .02, 4), lathe([(0, 0), (.075, .02), (.05, .2), (0, .42)], 'orange', 9, 60).put((0, 1.54, -.36), (-H - .1, 0, 0)), *[ball(.055, 'coal', 7, 5).put((s * .15, 1.66, -.335)) for s in (-1, 1)], *[ball(.035, 'coal', 5, 4).put((.21 * math.sin(a), 1.47 - .13 * math.cos(a), -.35 - .02 * math.cos(a))) for a in (-1.05, -.52, 0, .52, 1.05)]]
    out += [tube([(.38 * math.sin(a), 1.2 + .02 * math.sin(3 * a), .38 * math.cos(a)) for a in np.linspace(0, 2 * PI, 16, endpoint=False)], .1, ['green', 'green', 'green', 'white'], 8, 0, closed=True, sharp=180), tube([(.2, 1.18, -.34), (.27, .98, -.55), (.25, .72, -.62)], [.08, .1, .1], 'green', 8, 2, flat_=.4)]
    out += [lathe([(0, 0), (.5, 0), (.5, .05), (.31, .06), (.29, .42), (0, .43)], 'hatblack', 18, 45).put((.03, 1.84, 0), (.04, 0, -.14)), lathe([(.315, .06), (.325, .1), (.31, .15)], 'red', 18).put((.03, 1.84, 0), (.04, 0, -.14)), *[ball(.05, 'coal', 6, 4).put((0, y, -.56 - .02 * (y < .9))) for y in (.72, .95)]]
    return out + [tube([(s * .5, 1.0, 0), (s * .8, 1.18, -.12), (s * 1.0, 1.34, -.1)], [.035, .03, .018], 'bark', 5, 2) for s in (-1, 1)] + [tube([(s * .82, 1.19, -.12), (s * .98, 1.18, -.24)], [.022, .012], 'bark', 4, 1) for s in (-1, 1)]
def weight():
    """The pudding that somebody heavy is stuck in: over the ring."""
    d = lambda a: 1 + .035 * math.sin(a * 7) + .02 * math.sin(a * 11 + 1); out = [lathe([(.5, .02), (.78, .03), (.88, .16), (.87, .34), (.76, .48), (.58, .54), (.46, .5)], 'choc', 26, 180), lathe([(.86, .27), (.89, .34), (.8, .49), (.6, .58), (.44, .53)], 'icing', 34, 180, wave=lambda a, k: 1 + (.03 if k > 1 else .012) * math.sin(a * 7)).bend(lambda x, y, z: (x, y - (.13 * max(0, math.sin(math.atan2(x, z) * 7)) if y < .4 else 0), z))]
    return out + [ball(.05, 'choc2', 6, 4).put((.86 * math.sin(a) * d(a) * .99, .16 + .05 * math.sin(a * 5), .86 * math.cos(a) * d(a) * .99)) for a in np.linspace(0, 2 * PI, 13, endpoint=False)] + [p.put((.5, .58, -.32), (0, .7, -.2), .5) for p in flat(holly(1))]
def cleats():
    """Spikes under the ring."""
    return [lathe([(.6, -.02), (.74, -.02), (.74, .06), (.6, .06)], 'steel', 26, 30), *[lathe([(.06, 0), (.045, .08), (0, .24)], 'silver', 7, 40).put((0, 0, 0), (H, 0, 0)).put((0, .02, .72)).put(rot=(0, a, 0)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)]]
def glove():
    """A boxing glove on a spring, pointing to -z from the origin."""
    g = [blob([(0, 0, -.62, .24, 1, 1.0, 1.1), (0, .02, -.8, .2, 1.05, 1, .9), (.17, .06, -.56, .11, .9, .9, 1.3)], 'red', 420, .045), lathe([(.17, 0), (.185, .06), (.17, .14), (.13, .15)], 'white', 14, 60).put((0, 0, -.46), (H, 0, 0))]
    return g + [tube([(.1 * math.sin(k * .9), .1 * math.cos(k * .9), -.02 - k * .018) for k in range(24)], .026, 'steel', 5, 1, sharp=180)]
def gust():
    """A cloud with full cheeks, blowing to -z."""
    out = [blob([(0, .3, .05, .33), (.3, .24, .08, .24), (-.3, .24, .08, .24), (.14, .5, .1, .24), (-.16, .48, .1, .22)], 'yeti', 420, .06)]
    return out + [*[ball(.115, 'pink', 10, 7, (1, .9, .6)).put((s * .2, .24, -.2)) for s in (-1, 1)], *[ball(.045, 'eye', 8, 6).put((s * .11, .42, -.23)) for s in (-1, 1)], tube(circle(.06, 0, 10), .026, 'eye', 5, 0, closed=True, sharp=180).put((0, .2, -.29), (H, 0, 0)), *[tube([(x, y, -.4), (x * 1.4, y + .03, -.62), (x * 1.9, y - .02, -.84)], [.022, .028, .01], 'sky', 5, 2) for x, y in ((0, .2), (.09, .13), (-.09, .13))]]
def finial():
    """A little flag on a pole, for along the edge."""
    return [stripes([(0, -.2, 0), (0, 1.0, 0)], .04, 8, 0, 2), ball(.075, 'gold', 8, 6).put((0, 1.04, 0)), plate([(0, 0), (.5, .13), (0, .3)], .025, 'paint', .006, 1).put((.03, .66, 0))]

if __name__ == '__main__':
    ring = [*bumper(), *rockets()]; toy('bumper', *ring, floor=0, rays=32, far=.3)
    for k, f in enumerate(SLEDS): toy(f'sled-{k}', *f(), others=ring, floor=0, keep=.85, rays=32)
    toy('bear-body', body(), far=.35); toy('bear-head', head(), far=.35); toy('bear-arm', arm(), rays=24)
    toy('chute', chute(), rays=24, step=.01); toy('cablecar', cablecar(), rays=32, step=.01, keep=.8); toy('bauble-balloon', balloon(), rays=16, step=.02, keep=.5)
    toy('springman', snowman(), floor=0, step=.008, far=.35); toy('weight', weight(), floor=0, step=.008); toy('cleats', cleats(), floor=0, step=.008, rays=24); toy('punch', glove(), rays=24); toy('gust', gust(), rays=24); toy('flaglet', finial(), rays=16, step=.01)
    save('sled')
