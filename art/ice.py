"""Thin ice: gingerbread people in loose parts, the rubber ring that keeps them dry, and what lies on the ice. Run: python art/ice.py
The ice itself is made in js/ice/models.js."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
from common import stripes
import shape

H = PI / 2
def toy(name, *parts, step=.006, **o):
    """As in shape.py, but on a grid: that packs a lot smaller, and nobody sees it."""
    shape.toy(name, *parts, **o); P, N, I, sh = shape._toys[name]; shape._toys[name] = (np.round(P / step) * step, np.round(N * 20) / 20, I, np.round(sh * 18) / 18)
def line(pts, r=.024, colour='icing', closed=False): return tube(pts, r, colour, 4, 0 if closed else 1, sharp=180, closed=closed)
def waves(x0, x1, y, z, n=4, up=.035): return [(x0 + (x1 - x0) * k / (2 * n), y + (up if k % 2 else -up), z) for k in range(2 * n + 1)]

# ---------- a gingerbread person, facing -z, one and a third high ----------
def body():
    out = [plate([(-.2, 0), (.2, 0), (.3, .1), (.31, .3), (.25, .5), (.14, .6), (-.14, .6), (-.25, .5), (-.31, .3), (-.3, .1)], .3, 'ginger', .11, 2).put((0, 0, 0))]
    out += [*[ball(.055, 'paint', 10, 7, (1, 1, .7)).put((0, y, -.165)) for y in (.16, .33)]]
    for z in (-.15, .15): out += [line(waves(-.25, .25, .07, z * .98, 4, .022), .02)]
    # A scarf, with the end over one shoulder: the colour of the player, also from behind.
    out += [tube([(.235 * math.sin(a), .6 + .02 * math.sin(a * 2), .2 * math.cos(a)) for a in np.linspace(0, 2 * PI, 14, endpoint=False)], .088, 'paint', 8, 0, closed=True, sharp=180)]
    return out + [tube([(-.12, .6, .2), (-.17, .47, .27), (-.15, .2, .25)], [.08, .1, .1], ['paint', 'paint', 'white'], 8, 3, flat_=.4, sharp=60)]
def head():
    """Turns on the neck; the hat goes on top."""
    out = [ball(.41, 'ginger', 16, 11, (1, .95, .62)).put((0, .36, 0))]
    out += [*[ball(.075, 'eye', 10, 7, (.85, 1.15, .6)).put((s * .145, .42, -.225)) for s in (-1, 1)], *[ball(.024, 'white', 6, 4).put((s * .145 + .025, .46, -.27)) for s in (-1, 1)], *[ball(.07, 'pink', 8, 5, (1.15, .75, .4)).put((s * .25, .29, -.185)) for s in (-1, 1)]]
    out += [line([(-.13, .27, -.235), (-.07, .215, -.243), (0, .2, -.245), (.07, .215, -.243), (.13, .27, -.235)], .024)]
    # Icing: a curl on the forehead, and all the way round behind.
    out += [line([(.38 * math.sin(a), .36 + .355 * math.cos(a), .13 + .018 * math.cos(a * 9)) for a in np.linspace(0, 2 * PI, 27, endpoint=False)], .024, closed=True)]
    return out
def arm():
    """From the shoulder, hanging down."""
    return [tube([(0, 0, 0), (.02, -.14, 0), (.02, -.3, 0)], [.095, .1, .105], 'ginger', 9, 3, sharp=180), ball(.105, 'ginger', 9, 7).put((.02, -.31, 0)), line([(.02 + .108 * math.sin(a), -.24 + .012 * math.sin(a * 5), .108 * math.cos(a)) for a in np.linspace(0, 2 * PI, 15, endpoint=False)], .018, closed=True)]
def leg():
    """From the hip, with a chubby foot."""
    return [tube([(0, 0, 0), (0, -.16, 0), (0, -.27, 0)], [.11, .115, .12], 'ginger', 9, 3, sharp=180), ball(.13, 'ginger', 11, 7, (1, .72, 1.3)).put((0, -.3, -.045)), line([(.122 * math.sin(a), -.2 + .012 * math.sin(a * 5), .122 * math.cos(a)) for a in np.linspace(0, 2 * PI, 15, endpoint=False)], .018, closed=True)]
def ring():
    """A rubber ring with stripes, and a duck's head in front."""
    n = 24; out = []
    for k in range(8):
        a = np.linspace(2 * PI * k / 8, 2 * PI * (k + 1) / 8, 5); out += [tube([(.5 * math.sin(t), .12, .5 * math.cos(t)) for t in a], .185, 'paint' if k % 2 else 'white', 11, 0, sharp=180, caps=False)]
    out += [tube([(0, .2, -.6), (0, .42, -.68), (0, .56, -.66)], [.12, .1, .12], 'yellow', 9, 3, sharp=180), ball(.17, 'yellow', 13, 9).put((0, .64, -.68)), *[ball(.032, 'eye', 7, 5).put((s * .09, .7, -.815)) for s in (-1, 1)]]
    return out + [ball(.09, 'orange', 9, 5, (1, .4, 1.15)).put((0, .61, -.86))]

# ---------- what lies on the ice ----------
def cocoa():
    out = [lathe([(0, 0), (.25, 0), (.29, .05), (.31, .5), (.335, .52), (.31, .54), (.28, .5), (0, .49)], 'red', 22, 50), tube([(.29, .42, 0), (.5, .4, 0), (.5, .16, 0), (.28, .12, 0)], .045, 'red', 8, 4, sharp=180), lathe([(.282, .49), (.2, .505), (0, .51)], 'choc', 18, 60)]
    out += [lathe([(.312, .2), (.322, .23), (.318, .3), (.306, .33)], 'white', 22, 60)]
    out += [blob([(0, .56, 0, .2, 1, .7, 1), (.09, .62, .04, .13), (-.08, .63, -.03, .13), (0, .74, 0, .1), (.01, .84, 0, .05)], 'icing', 420, .035)]
    return out + [p.put((-.12, .55, .02), (.1, 0, .35)) for p in flat([stripes([(0, 0, 0), (0, .42, 0), (.03, .52, 0), (.11, .54, 0), (.16, .46, 0)], .038, 8, 4, 2.6)])]
def feather():
    """Broad, white and curved, with a golden quill."""
    bend = lambda t: .16 * math.sin(t * 2.6) - .2 * t * t
    out = [tube([(bend(t), t * 1.1 - .12, 0) for t in np.linspace(0, .98, 6)], [.034, .032, .028, .024, .018, .01], 'gold', 6, 3, sharp=180)]
    for s in (-1, 1):
        for k in range(8):
            t = .2 + k * .1; w = .27 * math.sin(min(1, (k + 1.6) / 4) * H) * (1 - max(0, k - 4) * .17); x, y = bend(t), t * 1.1 - .12
            out += [tube([(x, y - .03, 0), (x + s * w * .6, y + .06, .03), (x + s * w, y + .2, .06)], [.07, .095, .02], 'white', 8, 3, flat_=.32, sharp=180)]
    return out + [tube([(bend(.94), .9, 0), (bend(1), 1.02, 0), (bend(1.08), 1.13, 0)], [.06, .06, .015], 'white', 8, 2, flat_=.4, sharp=180)]
def frost():
    """A snowflake of solid ice."""
    out = [ball(.13, 'glass', 6, 4, (1, 1, .7))]
    for k in range(6):
        a = k * PI / 3; c, s = math.cos(a), math.sin(a); at = lambda r, w: (s * r + c * w, c * r - s * w, 0)
        out += [tube([at(0, 0), at(.3, 0), at(.62, 0)], [.06, .058, .03], 'sky', 6, 1, sharp=30)]
        for r, l in ((.26, .2), (.44, .15)):
            for q in (-1, 1): out += [tube([at(r, 0), at(r + l * .75, q * l)], [.046, .022], 'sky', 6, 0, sharp=30)]
        out += [ball(.055, 'white', 7, 5).put(at(.63, 0))]
    return out


if __name__ == '__main__':
    toy('cookie-body', body(), floor=0, deep=.4); toy('cookie-head', head(), deep=.4); toy('cookie-arm', arm(), deep=.25, rays=24); toy('cookie-leg', leg(), deep=.25, rays=24)
    toy('duck-ring', ring(), deep=.35, rays=24); toy('cocoa', cocoa(), floor=0, deep=.3, rays=24); toy('feather', feather(), deep=.3, rays=16); toy('frost', frost(), deep=.3, rays=16)
    save('ice')
