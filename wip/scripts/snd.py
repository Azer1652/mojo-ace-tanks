
# ============================================================ Sled bumping
def rubber(low, d=0.26): return mix((sweep([(0, low * 2.3), (0.03, low * 1.1), (0.09, low * 1.35), (d, low * 0.85)], d) * decay(d, d * 0.26, 0.002), 0, 1), (leather(d * 0.7, low * 1.2, 1300), 0, 0.7), (lp(white(0.06), 1500) * decay(0.06, 0.012), 0, 0.5)) # a fat rubber ring that is squeezed and jumps back
@sound('sled', 'sledbump', -25, 5)
def sledbump(k): return fade(room(mix((rubber([112, 126, 104, 135, 118][k]), 0, 1), (tin([2100, 2350, 1950, 2500, 2230][k], 0.12, 0.014), 0.002, 0.16), (snow(0.16, 0.5), 0.012, 0.22)), 0.1, 0.35, 2600), 0.08)
@sound('sled', 'sledcrash', -18, 4)
def sledcrash(k):
    """A dash that hits: the ring, the wood behind it, bells, and snow all over the place."""
    return fade(room(mix((drive(rubber([84, 92, 78, 98][k], 0.4), 1.8), 0, 1), (wood([270, 300, 250, 330][k], 0.22, 0.03, 2600), 0.004, 0.8), (sweep([(0, 190), (0.05, 74), (0.34, 42)], 0.36) * decay(0.36, 0.08), 0, 0.9), (tin(1500 + 170 * k, 0.4, 0.05), 0.006, 0.3), (drum([(0, SLEIGH, 0.3, 0.9), (0.09, SLEIGH, 0.3, 0.6)], 0.5), 0.02, 0.35), (snow(0.4, 1.1), 0.02, 0.55)), 0.2, 0.7, 3600), 0.16)
@sound('sled', 'sledduck', -29, 3)
def sledduck(k): return fade(mix((sweep([(0, 330 + 25 * k), (0.07, 170)], 0.1) * decay(0.1, 0.04, 0.004), 0, 0.8), (hp(white(0.07), 2600) * points(0.07, [(0, 0), (0.05, 1), (0.07, 0)]), 0.02, 0.4)), 0.03) # knees down, and the fuse hisses
@sound('sled', 'sleddash', -22, 4)
def sleddash(k):
    """Two firework rockets on the back of a sled."""
    d = 0.62; f = [1, 1.08, 0.94, 1.14][k]; jet = moving(coloured(d, -0.4), [(0, 900 * f), (0.05, 4200 * f), (0.26, 2400 * f), (d, 500)], 'low', 0.9) * points(d, [(0, 0), (0.012, 1), (0.2, 0.7), (d, 0)]) * (1 + 0.35 * np.sin(2 * np.pi * 47 * T(d)))
    return fade(room(mix((drive(jet, 1.7), 0, 0.9), (sweep([(0, 210 * f), (0.18, 620 * f), (0.4, 480 * f)], 0.42, 'saw') * decay(0.42, 0.12, 0.004), 0, 0.14), (sweep([(0, 160), (0.06, 70)], 0.16) * decay(0.16, 0.04), 0, 0.8), (whoosh(0.55, 600, 2600, 800, 1.1, 0.25), 0.02, 0.5)), 0.14, 0.5, 5200), 0.18)
@sound('sled', 'sledboing', -21, 3)
def sledboing(k):
    """A snowman on a spring."""
    d = 0.85; t = T(d); f = [150, 172, 136][k]; hz = f * (1.9 - 0.75 * np.exp(-t * 9)) * (1 + 0.32 * np.exp(-t * 3.4) * np.sin(2 * np.pi * 11 * t)); ph = 2 * np.pi * np.cumsum(hz) / SR; x = np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.3 * np.sin(3.98 * ph) + 0.14 * np.sin(6.9 * ph)
    return fade(room(mix((x * decay(d, 0.24, 0.003), 0, 0.8), (snow(0.24, 0.8), 0, 0.7), (tin(900 + 80 * k, 0.4, 0.06), 0, 0.2)), 0.16, 0.6, 5000), 0.2)
@sound('sled', 'sledfall', -23, 4)
def sledfall(k):
    """A teddy bear that goes over the edge, further and further down."""
    d = 1.05; f = [430, 500, 385, 560][k]; return fade(room(mix((voice(d, [(0, f), (0.1, f * 1.55), (0.3, f * 1.45), (d, f * 0.55)], [(0, 'u'), (0.12, 'a'), (0.55, 'a'), (d, 'u')], 0.05, 0.12) * points(d, [(0, 0), (0.04, 1), (0.4, 0.75), (d, 0)]), 0, 1), (whoosh(0.9, 1500, 900, 300, 1.0, 0.3), 0.1, 0.2)), 0.3, 1.1, 3800), 0.3)
@sound('sled', 'sledpoof', -25, 2)
def sledpoof(k): return fade(room(mix((moving(coloured(0.4, -0.5), [(0, 300), (0.05, 1900 + 250 * k), (0.4, 260)]) * decay(0.4, 0.09, 0.012), 0, 1), (sweep([(0, 95), (0.07, 175), (0.24, 90)], 0.26) * decay(0.26, 0.07, 0.006), 0, 0.8), (tear(0.1) * 0.6, 0.02, 0.25)), 0.16, 0.6, 2600), 0.14)
@sound('sled', 'sledheavy', -20)
def sledheavy(k): return fade(room(mix((splat(0), 0, 0.7), (sweep([(0, 190), (0.1, 66), (0.24, 98), (0.42, 58)], 0.46) * decay(0.46, 0.15), 0, 1), (inst(TIMPANI, [(0.02, 41, 0.7, 0.9)], 0.9), 0, 0.6)), 0.14, 0.5, 2600), 0.2)
@sound('sled', 'sledspikes', -23)
def sledspikes(k): return fade(room(mix(*[(tin(f, 0.3, 0.05), j * 0.055, 0.9) for j, f in enumerate([2300, 2750, 3300, 4100])], (_split(1500, 0.16), 0.21, 0.6)), 0.18, 0.6), 0.2)
@sound('sled', 'sledglove', -22)
def sledglove(k): return fade(room(mix((slide(260, 980, 0.2, 0.03), 0, 0.5), (rubber(170, 0.2), 0.16, 0.9), (rubber(205, 0.18), 0.3, 0.6)), 0.12, 0.45), 0.1)
@sound('sled', 'sledgust', -19)
def sledgust(k): d = 1.25; return fade(room(mix((moving(white(d), [(0, 260), (0.12, 2100), (0.5, 900), (d, 240)], 'band', 1.5) * points(d, [(0, 0), (0.05, 1), (0.4, 0.6), (d, 0)]), 0, 1), (whoosh(0.9, 420, 1500, 300, 3.5, 0.3), 0.03, 0.7), (lp(coloured(d, -1), 200) * points(d, [(0, 0), (0.05, 1), (d, 0)]), 0, 0.7)), 0.24, 0.9, 5200), 0.4)
@sound('sled', 'sledcreak', -30, 3)
def sledcreak(k): f = [1250, 1480, 1120][k]; return fade(room(mix(*[(_split(f * pick(0.7, 1.3), 0.14), j * 0.06 + pick(0, 0.03), 0.9 - 0.12 * j) for j in range(5)], (drive(sweep([(0, 96), (0.24, 128), (0.42, 84)], 0.44, 'saw') * points(0.44, [(0, 0), (0.1, 1), (0.44, 0)]), 1.4), 0, 0.22)), 0.2, 0.7, 4600), 0.14)
@sound('sled', 'sledcrumble', -21, 3)
def sledcrumble(k):
    """A block of ice as big as a car breaks off, and is gone."""
    f = [330, 380, 300][k]; return fade(room(mix((_split(f, 0.34), 0, 1), (_split(f * 2.1, 0.2), 0.02, 0.55), (sweep([(0, 150), (0.12, 58), (0.6, 36)], 0.62) * decay(0.62, 0.17), 0, 0.9), (grains(0.7, 60, lambda: lp(white(0.022), pick(500, 2200)) * np.hanning(secs(0.022)) * 1.5, lambda u: (1 - u) ** 1.5), 0.04, 0.55), (shards(0.45, 34, 2000, 5200), 0.05, 0.3)), 0.28, 0.9, 3000), 0.25)
@sound('sled', 'sledrumble', -20, 2)
def sledrumble(k): d = 1.35; return fade(room(mix((texture(d, 71 + k, lambda x: bp(x, 45, 170)) * points(d, [(0, 0), (0.2, 0.7), (d * 0.7, 1), (d, 0)]), 0, 1), (texture(d, 75 + k, lambda x: bp(x, 200, 700)) * points(d, [(0, 0), (d * 0.6, 0.8), (d, 0)]) * (1 + 0.4 * np.sin(2 * np.pi * 9 * T(d))), 0, 0.4)), 0.15, 0.6, 1600), 0.3)
@sound('sled', 'sledcount', -22)
def sledcount(k): return fade(room(mix((inst(MARIMBA, [(0, 74, 0.4, 1)], 0.5), 0, 1), (wood(980, 0.12, 0.014, 5000), 0, 0.5), (sleigh([0], 0.3, 0.7), 0, 0.4)), 0.15, 0.5), 0.15)
@sound('sled', 'sledgo', -18)
def sledgo(k): return fade(room(mix((inst(HORNS, chord(0, [62, 69, 74], 0.6, 0.95), 0.9), 0, 0.9), (inst(TRUMPET, chord(0, [74, 78], 0.55, 0.9), 0.8), 0, 0.6), (sleigh([0, 0.1, 0.2, 0.3], 0.7), 0, 0.4), (whoosh(0.5, 500, 2600, 900, 1.1, 0.3), 0.05, 0.3)), 0.2, 0.8), 0.3)
@sound('sled', 'sledslide', -31, 1, loop=1.6)
def sledslide(P):
    """Steel runners on hard ice."""
    n = secs(P); t = np.arange(n) / SR; return texture(P, 81, lambda x: bp(x, 1500, 5200)) * (1 + 0.25 * np.sin(2 * np.pi * 5 * t / P * round(P))) + 0.6 * texture(P, 82, lambda x: bp(x, 380, 1100)) + 0.35 * texture(P, 83, lambda x: bp(x, 110, 300))
