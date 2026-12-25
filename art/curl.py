"""Curling: penguins in loose parts, their brooms, and what sits on top of a stone. Run: python art/curl.py
The granite itself is made in js/curl/models.js, where it gets a real grain."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
import shape

H = PI / 2
def toy(name, *parts, step=.006, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)

# ---------- a stone: radius 1 here ----------
def top():
    """The coloured cap with its handle: a gooseneck that ends in a grip."""
    out = [lathe([(0, .0), (.62, .0), (.66, .03), (.62, .075), (.3, .095), (0, .1)], 'paint', 28, 40, per=1), lathe([(.665, .0), (.70, .0), (.70, .025), (.665, .03)], 'gold', 28, 40)]
    out += [tube([(0, .05, .24), (0, .3, .27), (0, .46, .14), (0, .5, -.06), (0, .5, -.34), (0, .485, -.5)], [.085, .075, .08, .09, .085, .06], 'paint', 10, 4, sharp=180), lathe([(.17, .07), (.13, .13), (.09, .16)], 'gold', 14, 60).put((0, 0, .24))]
    return out + [tube([(0, .5, -.12), (0, .5, -.38)], .1, 'paint2', 10, 1, sharp=60)]
def star():
    pts = [(math.sin(k * PI / 5) * (.2 if k % 2 == 0 else .085), math.cos(k * PI / 5) * (.2 if k % 2 == 0 else .085)) for k in range(10)]
    v = [(0, .02, 0)] + [(x, 0, z) for x, z in pts]; return Shape(v, [(0, 1 + k, 1 + (k + 1) % 10) for k in range(10)], 'white', 20)
def firtree():
    pts = [(0, -.24), (.13, -.06), (.07, -.06), (.17, .1), (.035, .1), (.035, .19), (-.035, .19), (-.035, .1), (-.17, .1), (-.07, -.06), (-.13, -.06)]
    v = [(0, .015, 0)] + [(x, 0, z) for x, z in pts]; n = len(pts); return Shape(v, [(0, 1 + (k + 1) % n, 1 + k) for k in range(n)], 'white', 20)

# ---------- a penguin who curls ----------
def body():
    out = [lathe([(.2, .02), (.44, .12), (.57, .46), (.55, .8), (.42, 1.12), (.34, 1.24), (0, 1.3)], 'black', 18, 180, per=2), ball(.5, 'white', 14, 10, (.86, 1.13, .55)).put((0, .63, -.37))]
    out += [tube([(0, .24, .36), (0, .14, .62)], [.2, .05], 'black', 8, 2, flat_=.45, sharp=180)]
    for s in (-1, 1): out += [ball(.2, 'orange', 10, 5, (.85, .32, 1.3)).put((s * .23, .06, -.2)), *[ball(.075, 'orange', 6, 4, (1, .5, 1.3)).put((s * .23 + x, .05, -.42)) for x in (-.09, .02, .12)]]
    out += [tube([(.415 * math.sin(a), 1.16 + .03 * math.sin(a * 2), .415 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .12, 'paint', 8, 0, closed=True, sharp=180)]
    return out + [tube([(.24, 1.14, -.38), (.33, .9, -.6), (.3, .6, -.66)], [.1, .14, .15], ['paint', 'paint', 'white'], 7, 3, flat_=.35, sharp=60)]
def head():
    """Turns around the neck."""
    out = [ball(.42, 'black', 16, 11, (1, .96, 1)).put((0, .3, 0)), *[ball(.215, 'white', 11, 7, (1, 1.15, .5)).put((s * .155, .33, -.3), (0, s * .35, 0)) for s in (-1, 1)], ball(.2, 'white', 10, 6, (1.3, .8, .6)).put((0, .15, -.27))]
    out += [*[ball(.066, 'eye', 9, 6).put((s * .14, .37, -.405)) for s in (-1, 1)], *[ball(.02, 'white', 5, 3).put((s * .14 + .025, .4, -.46)) for s in (-1, 1)], *[ball(.07, 'pink', 7, 4, (1.2, .7, .4)).put((s * .28, .2, -.3)) for s in (-1, 1)]]
    return out + [lathe([(.115, 0), (.085, .12), (0, .26)], 'orange', 10, 50).put((0, .235, -.38), (-H, 0, 0), (1.35, 1, .72)), lathe([(.085, 0), (.06, .08), (0, .17)], 'orange', 8, 50).put((0, .165, -.36), (-H, 0, 0), (1.2, 1, .5))]
def wing():
    """From the shoulder, hanging down. The game turns it."""
    return [tube([(0, .02, 0), (.05, -.28, -.02), (.03, -.62, -.05)], [.1, .165, .06], 'black', 9, 3, flat_=.42, sharp=180)]
def broom():
    """From where it is held, down to the ice."""
    return [tube([(0, .55, 0), (0, -1.1, 0)], .038, 'wood', 7, 1), tube([(0, .56, 0), (0, .2, 0)], .05, 'paint', 8, 1), box(.52, .09, .2, 'paint', .04, 2).put((0, -1.13, 0)), lathe([(.09, 0), (.06, .1), (.04, .15)], 'iron', 9, 50).put((0, -1.09, 0)), box(.5, .07, .18, 'yellow', .02, 1).put((0, -1.2, 0))]


if __name__ == '__main__':
    toy('stone-top', top(), floor=0, reach=.5); toy('mark-0', star(), rays=4); toy('mark-1', firtree(), rays=4)
    toy('peng-body', body(), floor=0, deep=.5); toy('peng-head', head(), deep=.4); toy('peng-wing', wing(), deep=.3, rays=24); toy('broom', broom(), deep=.3, rays=24)
    save('curl')
