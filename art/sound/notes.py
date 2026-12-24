"""The orchestra for the music: a few single notes of every instrument. js/music.js plays the
carols with them and shifts the pitch for the notes in between."""
from kit import *

# name: (GM instrument, seconds, the notes). On a scale, a note is never shifted by more than about four keys.
ORCHESTRA = {
    'celesta': (8, 1.3, [60, 66, 72, 78, 84, 90]), 'bells': (9, 1.3, [79, 86, 93]), 'vibes': (11, 1.4, [55, 62, 69, 76, 83]),
    'pluck': (45, 0.6, [36, 43, 50, 57, 64, 71, 78]), 'harp': (46, 1.2, [43, 50, 57, 64, 71, 78]), 'strings': (48, 2.6, [48, 55, 62, 69, 76]),
    'clarinet': (71, 1.2, [53, 60, 67, 74, 81]), 'flute': (73, 1.2, [69, 76, 83, 90]), 'brass': (61, 0.9, [50, 57, 64, 71, 77]),
    'bass': (32, 0.7, [28, 34, 40, 46]), 'tuba': (58, 0.6, [31, 38, 45]),
}
DRUMS = {'kick': (36, 0.25), 'snare': (38, 0.22), 'rim': (37, 0.12), 'hat': (42, 0.09), 'crash': (49, 1.3), 'sleigh': (83, 0.4), 'triangle': (81, 0.8), 'block': (76, 0.14), 'tamb': (54, 0.22), 'shaker': (70, 0.1)}

def note(prog, n, d): return fade(trim(inst(prog, [(0, n, d - 0.06, 0.85)], d + 0.05), -46, 0.05), 0.07)
def hit(n, d): return fade(inst('drums', [(0, n, d, 0.85)], d), d * 0.4)
