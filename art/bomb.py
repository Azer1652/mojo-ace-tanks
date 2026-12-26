"""Bauble Bombers: the little people in loose parts, the baubles they lay, presents to blow open and what is in them, and the blocks
of the four boards. Run: python art/bomb.py   The floors, the edges and the fire are made in js/bomb/models.js. A square is 1 wide."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
from common import stripes, bow, holly, fluff, pompom, gem_star
import shape

H = PI / 2
def toy(name, *parts, step=.004, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def circle(r, y, n=18, x=0, z=0): return [(x + r * math.sin(a), y, z + r * math.cos(a)) for a in np.linspace(0, 2 * PI, n, endpoint=False)]

# ---------- a small person in a snowsuit, facing -z, on y = 0 ----------
def body():
    """From the hips up: a round coat with white fur, a belt, and a scarf that flies behind."""
    out = [lathe([(0, .2), (.2, .2), (.255, .25), (.25, .36), (.205, .5), (.13, .585), (0, .6)], 'paint', 18, 180), fluff(.235, .052, 'fur', 1, 16).put((0, .235, 0))]
    out += [lathe([(.248, .345), (.262, .355), (.258, .405), (.242, .415)], 'black', 18, 40), box(.12, .085, .03, 'gold', .012, 1).put((0, .38, -.258)), box(.062, .04, .03, 'black', .006, 1).put((0, .38, -.266))]
    out += [tube([(0, .57, -.165), (0, .5, -.212), (0, .42, -.248)], .03, 'fur', 6, 1), *[ball(.022, 'gold', 6, 4).put((.055, y, z)) for y, z in ((.53, -.175), (.46, -.222))]]
    out += [tube(circle(.135, .575, 12), .055, 'white', 7, 0, closed=True, sharp=180), tube([(.05, .57, .13), (.09, .53, .24), (.12, .5, .36)], [.045, .06, .055], ['white', 'white', 'paint2'], 7, 2, flat_=.4, sharp=60)]
    return out
def head():
    """A big round head, from the neck up. The hat goes on top."""
    out = [ball(.29, 'skin', 18, 13, (1.04, .95, .98)).put((0, .24, 0))]
    out += [*[ball(.052, 'eye', 9, 7, (.78, 1.35, .6)).put((s * .1, .25, -.262)) for s in (-1, 1)], *[ball(.017, 'white', 5, 4).put((s * .1 + .014, .285, -.292)) for s in (-1, 1)], ball(.042, 'nose', 9, 6).put((0, .185, -.292)), *[ball(.05, 'pink', 8, 5, (1.2, .75, .4)).put((s * .175, .165, -.225), (0, s * -.65, 0)) for s in (-1, 1)]]
    out += [tube([(-.06, .125, -.262), (0, .098, -.268), (.06, .125, -.262)], .012, 'dark', 4, 2, sharp=180), *[ball(.06, 'skin', 8, 6, (.6, 1, .8)).put((s * .295, .22, 0)) for s in (-1, 1)]]
    # A fringe of hair that shows from under any hat.
    return out + [wobble(ball(.3, 'bark', 16, 8, (1.03, .62, .96)).put((0, .36, .035)), .02, 9)]
def arm(): return [tube([(0, 0, 0), (0, -.1, -.005), (0, -.19, -.015)], [.065, .07, .072], 'paint', 8, 2, sharp=180), lathe([(.055, -.215), (.088, -.21), (.09, -.18), (.06, -.17)], 'fur', 10, 180), ball(.08, 'white', 9, 7, (1, .95, 1.05)).put((0, -.255, -.02)), ball(.032, 'white', 6, 5).put((0, -.235, -.095))]
def leg(): return [tube([(0, .02, 0), (0, -.08, 0)], [.09, .088], 'paint2', 9, 1, sharp=180), ball(.105, 'hatblack', 10, 7, (.95, .8, 1.35)).put((0, -.135, -.035)).bend(lambda x, y, z: (x, max(y, -.2), z)), lathe([(.06, -.095), (.102, -.09), (.1, -.055), (.07, -.045)], 'fur', 10, 180)]
def soot():
    """Two eyes and a cough: what is left of a face after a bang."""
    return [ball(.3, 'coal', 16, 12, (1.05, .96, .99)).put((0, .24, 0)), *[ball(.075, 'white', 9, 7, (.9, 1.2, .6)).put((s * .105, .25, -.262)) for s in (-1, 1)], *[ball(.026, 'eye', 6, 5).put((s * .1, .25, -.305)) for s in (-1, 1)], tube(circle(.032, 0, 8), .014, 'pink', 5, 0, closed=True, sharp=180).put((0, .12, -.272), (H, 0, 0))]

# ---------- baubles: half a metre round, standing on y = 0; the game makes them bigger ----------
def glass(n=20, m=14): return ball(.5, 'paint', n, m).put((0, .5, 0))
def bauble():
    zig = [(.503 * math.cos(b) * math.sin(a), .5 + .503 * math.sin(b), .503 * math.cos(b) * math.cos(a)) for k in range(28) for a, b in [(k / 28 * 2 * PI, .1 if k % 2 else -.1)]]
    return [glass(), tube(zig, .018, 'paint2', 5, 0, closed=True, sharp=180), *[tube(circle(.503 * math.cos(b), .5 + .503 * math.sin(b), 24), .02, 'paint2', 5, 0, closed=True, sharp=180) for b in (.27, -.27)]]
def cap():
    """The golden cap with its loop, and a fuse that sticks out."""
    return [lathe([(.17, .955), (.175, 1.03), (.15, 1.06), (0, 1.07)], 'gold', 14, 35, wave=lambda a, k: 1 + .06 * math.cos(a * 7) * (k < 2)), tube(circle(.07, 0, 10), .02, 'gold', 5, 0, closed=True, sharp=180).put((0, 1.12, 0), (H, .5, 0)), tube([(.08, 1.05, .02), (.13, 1.18, .03), (.22, 1.26, .02), (.3, 1.24, 0)], .026, 'cream', 5, 2, sharp=180)]
def band():
    """A row of golden stars around the middle: this one goes through presents."""
    out = [lathe([(.505, .43), (.535, .45), (.535, .55), (.505, .57)], 'gold', 26, 40)]
    return out + [plate(star(5, .115, .05), .05, 'bulby', .012, 1).put((0, .5, -.545)).put(rot=(0, a, 0)) for a in np.linspace(0, 2 * PI, 8, endpoint=False)]
def giant():
    """The big one: studded all over, with a face that means trouble."""
    out = [glass(24, 16)]; g = PI * (3 - 5 ** .5)
    for k in range(26):
        y = 1 - 2 * (k + .5) / 26; r = math.sqrt(1 - y * y); a = k * g; d = (r * math.sin(a), y, r * math.cos(a))
        if y > .8 or (d[2] < -.72 and abs(d[1]) < .5): continue
        out.append(ball(.05, 'paint2', 7, 5).put((d[0] * .49, .5 + d[1] * .49, d[2] * .49)))
    for s in (-1, 1): out += [ball(.085, 'white', 10, 7, (.9, 1.1, .5)).put((s * .14, .56, -.455), (.12, s * -.3, 0)), ball(.038, 'eye', 7, 5).put((s * .125, .55, -.495)), box(.18, .04, .04, 'dark', .012, 1).put((s * .15, .67, -.46), (.3, s * -.3, s * .42))]
    return out + [tube([(-.13, .37, -.47), (-.06, .4, -.49), (0, .37, -.495), (.06, .4, -.49), (.13, .37, -.47)], .018, 'dark', 5, 1, sharp=60)]

# ---------- presents to blow open ----------
def gift(a, b, w=.84, h=.7, tie=.42, dots=None):
    out = [box(w, h * .78, w, a, .035, 1).put((0, h * .39, 0)), box(w * 1.07, h * .24, w * 1.07, a, .035, 1).put((0, h * .87, 0)), *[box(x, h * 1.02, z, b, .015, 1).put((0, h * .51 + .004, 0)) for x, z in ((w * .18, w * 1.085), (w * 1.085, w * .18))], *[p.thin(40).put((0, h * 1.0, 0), (0, .5, 0), tie) for p in flat(bow(1, b, False))]]
    if dots: out += [ball(.05, dots, 5, 3, (1, 1, .3)).put((x * w * .5, y, -w * .5)).put(rot=(0, r, 0)) for r in (0, H, PI, -H) for x, y in ((.55, .14), (.62, .4), (-.6, .26))]
    return out
def snowblock(): return [wobble(box(.99, .9, .99, 'snow', .13, 3).put((0, .45, 0)), .035, 3), *[lathe([(.05, 0), (.03, -.07), (0, -.16)], 'ice', 6, 60).put((x, .18, -.485)) for x in (-.3, -.05, .24)]]

# ---------- the blocks that nothing can move ----------
def hedge():
    """Town: a stone tub with a clipped bush, snow and lights."""
    out = [box(.94, .3, .94, 'stone', .05, 2).put((0, .15, 0)), box(.98, .08, .98, 'stone2', .025, 1).put((0, .3, 0)), wobble(box(.78, .4, .78, 'needle2', .16, 3).put((0, .5, 0)), .045, 7), wobble(box(.7, .13, .7, 'snow', .06, 2).put((0, .71, 0)), .05, 5)]
    c = ['bulbr', 'bulby', 'bulbb', 'bulbg']; return out + [ball(.042, c[k % 4], 6, 5).put((.41 * (1.0 if abs(math.sin(a)) > .7 else math.sin(a) / .72) * (1 if math.sin(a) > 0 or abs(math.sin(a)) <= .7 else -1), .5 + .05 * math.sin(k * 2.2), .41 * (1.0 if abs(math.cos(a)) > .7 else math.cos(a) / .72) * (1 if math.cos(a) > 0 or abs(math.cos(a)) <= .7 else -1))) for k, a in enumerate(np.linspace(.1, 2 * PI + .1, 14, endpoint=False))]
def iceblock():
    """Pond: a block of ice with a fish in it, who would rather be somewhere else."""
    out = [wobble(box(.9, .68, .9, 'ice', .07, 2).put((0, .34, 0)), .012, 4), wobble(box(.88, .1, .88, 'snow', .045, 2).put((0, .71, 0)), .04, 5)]
    fish = [ball(.15, 'orange', 10, 7, (1.35, .8, .3)).put((0, .37, -.45)), plate([(0, 0), (.13, .12), (.1, 0), (.13, -.12)], .05, 'orange', .01, 1).put((.17, .37, -.45)), ball(.035, 'white', 6, 5).put((-.1, .4, -.5)), ball(.017, 'eye', 5, 4).put((-.105, .4, -.53))]
    return out + fish + [p.put(rot=(0, PI, 0)) for p in fish]
def machine():
    """Workshop: a toy machine with stripes, a dial and a lamp."""
    out = [box(.92, .6, .92, 'green', .06, 2).put((0, .3, 0)), box(.98, .1, .98, 'cream', .035, 1).put((0, .62, 0)), box(.98, .12, .98, 'red', .035, 1).put((0, .06, 0)), lathe([(.24, .66), (.26, .7), (.2, .76), (0, .77)], 'gold', 16, 40), ball(.12, 'bulbr', 11, 8).put((0, .8, 0))]
    for a in (0, H, PI, -H): out += [p.put(rot=(0, a, 0)) for p in [lathe([(0, 0), (.15, 0), (.17, .03), (.14, .05), (0, .05)], ['paper', 'paper', 'gold', 'gold'], 14, 40).put((0, .36, -.455), (-H, 0, 0)), box(.02, .11, .02, 'red', .004, 1).put((.03, .385, -.51), (0, 0, -.7)), *[ball(.035, 'gold', 6, 4).put((x, .5, -.46)) for x in (-.33, .33)]]]
    return out
def stack():
    """Roofs: a square chimney with three pots."""
    out = [box(.84, .5, .84, 'brick', .03, 1).put((0, .25, 0)), box(.94, .1, .94, 'brick2', .025, 1).put((0, .54, 0))]
    for k, y in enumerate((.1, .25, .4)):
        for a in (0, H, PI, -H):
            for x in ((-.28, 0, .28) if k % 2 else (-.14, .14)): out.append(box(.25, .115, .03, ['brick2', 'brick', 'ginger2'][(k + int(x * 10)) % 3], 0).put((x, y, -.42)).put(rot=(0, a, 0)))
    return out + [wobble(box(.9, .1, .9, 'snow', .045, 2).put((0, .62, 0)), .035, 6), *[lathe([(.1, .6), (.085, .74), (.115, .77), (.115, .82), (.08, .82), (.075, .7), (0, .7)], ['ginger2'] * 5 + ['dark'], 10, 40).put((x, 0, z)) for x, z in ((-.2, -.14), (.21, -.1), (0, .2))]]
def pipe():
    """Roofs: a wide open chimney, for going down one and up another."""
    n = 16; out = [lathe([(.4, 0), (.4, .16), (.47, .18), (.47, .27), (.44, .285), (.35, .285), (.33, .25), (.33, .05), (0, .05)], ['brick', 'gold', 'gold', 'gold', 'gold', 'gold', 'dark', 'dark'], 24, 35)]
    out += [box(.13, .065, .03, ['brick2', 'ginger2'][k % 2], .008, 1).put((0, .05 + .08 * r, -.4)).put(rot=(0, 2 * PI * (k + r * .5) / n, 0)) for r in (0, 1) for k in range(n)]
    return out + [wobble(ball(.1, 'snow', 8, 5, (1.6, .5, 1)).put((.2, .02, -.42)), .03, 7), wobble(ball(.09, 'snow', 8, 5, (1.4, .5, 1)).put((-.33, .02, .32)), .03, 7)]

# ---------- the edge of a board: one square long, with the board on the side of -z ----------
def bank():
    """A bank of snow with lights in it."""
    out = [wobble(tube([(-.56, .1, .3), (-.2, .13, .3), (.2, .12, .32), (.56, .1, .3)], [.3, .33, .32, .3], 'snow', 11, 2, flat_=.95, sharp=180), .05, 4)]
    return out + [tube([(-.5, .4, .1), (-.25, .33, .07), (0, .41, .1), (.25, .33, .07), (.5, .4, .1)], .014, 'needle3', 4, 2, caps=False), *[ball(.05, c, 7, 5, (1, 1.25, 1)).put((x, y, .05)) for x, y, c in ((-.38, .3, 'bulbr'), (-.13, .3, 'bulby'), (.13, .32, 'bulbg'), (.38, .3, 'bulbb'))]]
def rail(): return [box(1.0, .22, .3, 'wood2', .04, 1).put((0, .1, .22)), stripes([(-.5, .3, .2), (.5, .3, .2)], .1, 10, 3, .75, caps=False), box(.12, .3, .34, 'gold', .03, 1).put((0, .16, .21))]
def wall():
    out = [box(1.0, .36, .36, 'brick', .02, 1).put((0, .1, .26)), wobble(box(1.02, .14, .46, 'snow', .06, 2).put((0, .33, .26)), .03, 5)]
    return out + [box(.22, .08, .03, ['brick2', 'ginger2', 'brick'][(k + r) % 3], .008, 1).put((-.375 + k * .25 + r * .06 - .03, .02 + r * .115, .075)) for r in (0, 1) for k in range(4)]
def post(): return [stripes([(0, 0, 0), (0, .8, 0)], .13, 12, 4, 1.1, caps=False), lathe([(0, 0), (.24, 0), (.25, .06), (.16, .1), (.14, .1)], 'gold', 16, 40), lathe([(.13, .78), (.2, .8), (.2, .86), (0, .88)], 'gold', 16, 40), ball(.17, 'red', 14, 10).put((0, 1.03, 0)), lathe([(.172, 1.0), (.18, 1.03), (.172, 1.06)], 'white', 16, 180), wobble(ball(.14, 'snow', 12, 6, (1, .5, 1)).put((0, 1.16, 0)), .02, 9)]

# ---------- what is in the presents: around the origin, about .7 wide, facing -z ----------
def small(paint, r=.2, at=(0, 0, 0)):
    return [ball(r, paint, 14, 10).put(at), lathe([(r * .34, r * .9), (r * .35, r * 1.1), (0, r * 1.14)], 'gold', 9, 40).put(at), tube(circle(r * .16, 0, 8), r * .05, 'gold', 4, 0, closed=True, sharp=180).put((at[0], at[1] + r * 1.26, at[2]), (H, 0, 0)), lathe([(r * 1.005, -r * .1), (r * 1.04, 0), (r * 1.005, r * .1)], 'white', 16, 180).put(at)]
def i_big():
    """A bauble that is about to become bigger: four arrows point outwards."""
    out = small('red', .2, (0, -.02, 0))
    for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4): out.append(plate([(-.05, 0), (-.05, .09), (-.11, .09), (0, .2), (.11, .09), (.05, .09), (.05, 0)], .07, 'gold', .018, 1).put((0, .235, 0)).put(rot=(0, 0, a)))
    return out
def i_more(): return [*small('green', .185, (-.15, -.06, .06)), *small('blue', .185, (.17, -.06, .02)), *small('yellow', .17, (.0, .15, -.02))]
def i_skates():
    out = []
    for s, z in ((-1, .06), (1, -.08)):
        b = [blob([(0, 0, .1, .1, 1, 1, 1.1), (0, -.02, -.03, .095, 1, .8, 1.3), (0, -.03, -.15, .075, 1, .8, 1.1), (0, .13, .11, .085)], 'white', 260, .035), tube(circle(.075, .22, 10, 0, .11), .035, 'fur', 6, 0, closed=True, sharp=180), box(.03, .06, .34, 'red', .01, 1).put((0, -.12, 0)), tube([(0, -.17, .2), (0, -.18, 0), (0, -.17, -.2), (0, -.11, -.27)], .02, 'silver', 5, 3), *[tube([(-.05, y, z1), (.05, y, z1)], .013, 'red', 4, 0) for y, z1 in ((.05, -.02), (.1, .02), (.15, .035))]]
        out += [p.put((s * .14, .02 + s * .04, z), (0, .95, 0), 1.12) for p in b]
    return out
def i_boots():
    out = []
    for s in (-1, 1):
        b = [tube([(0, .22, .06), (0, .05, .06), (0, -.08, .05)], [.1, .095, .1], 'red', 11, 2, sharp=180), ball(.115, 'red', 12, 8, (.9, .75, 1.6)).put((0, -.12, -.045)), lathe([(0, 0), (.1, 0), (.105, .03), (0, .035)], 'hatblack', 12).put((0, -.215, -.05), (0, 0, 0), (1, 1, 1.75)), fluff(.095, .04, 'fur', 1, 12).put((0, .23, .06)), box(.05, .05, .02, 'gold', .008, 1).put((0, .02, -.035))]
        out += [p.put((s * .13, -.01, s * .03), (.0, .5, 0), 1.08) for p in b]
    return out
def i_wool():
    """The woolly jumper that granny made. It has saved many a life."""
    o = [(-.15, .22), (-.2, .24), (-.37, .02), (-.27, -.06), (-.2, .03), (-.2, -.25), (.2, -.25), (.2, .03), (.27, -.06), (.37, .02), (.2, .24), (.15, .22), (.08, .18), (-.08, .18)]
    out = [plate(o, .15, 'knit', .045, 2), box(.41, .05, .165, 'white', .02, 1).put((0, -.225, 0)), tube([(-.1, .21, -.045), (0, .165, -.075), (.1, .21, -.045), (0, .23, .06)], .028, 'white', 6, 2, closed=True, sharp=180), *[tube([(s * .37 - s * .012, .03, 0), (s * .27, -.055, 0)], .05, 'white', 6, 0, flat_=1.3) for s in (-1, 1)]]
    out += [ball(.045, 'nose', 8, 6).put((0, -.045, -.09)), ball(.075, 'deer', 9, 6, (1, 1.2, .35)).put((0, -.01, -.072)), *[tube([(s * .04, .05, -.08), (s * .09, .11, -.08), (s * .14, .1, -.08)], .013, 'antler', 4, 1) for s in (-1, 1)], *[tube([(s * .085, .1, -.08), (s * .08, .15, -.08)], .012, 'antler', 4, 0) for s in (-1, 1)]]
    return out + [ball(.022, 'white', 5, 4).put((x, y, -.078)) for x, y in ((-.15, .08), (.15, .06), (-.14, -.13), (.14, -.14))]
def i_star():
    p = [q.put((0, 0, 0), (0, 0, 0), 1) for q in flat([gem_star(.36, .16, .2)])]
    return [*p, *[ball(.036, 'eye', 7, 5, (.8, 1.3, .6)).put((s * .07, .03, -.1)) for s in (-1, 1)], tube([(-.05, -.05, -.1), (0, -.075, -.105), (.05, -.05, -.1)], .013, 'eye', 4, 2, sharp=180)]
def i_giant(): return [p.put((0, -.33, 0), (0, 0, 0), .66) for p in [*[q.paint(lambda a, b, c: 'purple' if c == 'paint' else 'gold' if c == 'paint2' else c) for q in giant()], *cap()]]
def i_sprouts():
    """Brussels sprouts. Nobody asked for these."""
    out = [lathe([(0, -.24), (.14, -.24), (.2, -.17), (.3, -.02), (.31, .0), (.27, .0), (.15, -.1), (0, -.1)], ['purple'] * 5 + ['white', 'white'], 18, 60)]
    for x, y, z, r in ((-.14, .02, -.08, .12), (.13, .02, -.1, .125), (0, .03, .12, .13), (.0, .15, -.02, .125)):
        out += [ball(r, 'holly', 10, 7).put((x, y, z)), *[ball(r * .75, ['needle2', 'green'][k % 2], 7, 5, (1, 1.15, .35)).put((x + r * .72 * math.sin(a), y - r * .1, z + r * .72 * math.cos(a)), (0, a, 0)) for k, a in enumerate(np.linspace(.4, 2 * PI + .4, 5, endpoint=False))]]
    return out + [tube([(x, .2, -.02), (x + .04, .28, -.02), (x - .02, .35, -.02), (x + .03, .42, -.02)], [.012, .02, .02, .006], 'needle2', 5, 2, sharp=180) for x in (-.12, .04, .17)]

if __name__ == '__main__':
    toy('bb-body', body(), floor=0, far=.35, rays=32); toy('bb-head', head(), far=.35, rays=32); toy('bb-arm', arm(), rays=24); toy('bb-leg', leg(), rays=24); toy('bb-soot', soot(), rays=24)
    toy('bb-bauble', bauble(), floor=0, far=.3, rays=24, deep=.45); toy('bb-cap', cap(), rays=24); toy('bb-band', band(), rays=16); toy('bb-giant', giant(), floor=0, rays=24, deep=.45)
    for k, (a, b, d) in enumerate((('red', 'gold', None), ('green', 'white', 'red'), ('blue', 'yellow', 'white'))): toy(f'bb-gift{k}', gift(a, b, dots=d), floor=0, far=.35, rays=24)
    toy('bb-snow', snowblock(), floor=0, rays=24)
    for n, f in (('town', hedge), ('pond', iceblock), ('works', machine), ('roofs', stack), ('pipe', pipe)): toy('bb-' + n, f(), floor=0, far=.3, rays=32)
    for n, f in (('big', i_big), ('more', i_more), ('skates', i_skates), ('boots', i_boots), ('wool', i_wool), ('star', i_star), ('giant', i_giant), ('sprouts', i_sprouts)): toy('bi-' + n, f(), rays=24)
    for n, f in (('bank', bank), ('rail', rail), ('wall', wall), ('post', post)): toy('bb-' + n, f(), floor=0, rays=24)
    save('bomb')
