// The holes. You play from low z to high z; x and z in ball-sized-ish units (a
// lane is about 8 wide). To add one, describe it here: tests/golf.test.mjs then
// checks that it can be finished, that par is fair and that no ball escapes.
//
// outline, blocks    walls, as corners in order. A block's `look`: gift, or one that something else draws (mill, loop).
// posts              round walls. look: cane, snowman or pudding; kick: how hard it knocks a ball away
// patches            k: ice, snow, water, wood, push (a conveyor belt: dir, a), wind (dir, a) or pit; a circle (x, z, r) or a poly. The last one wins.
// slope, camber      [z, height] along the hole and [x, height] across it; mounds are round hills (or bowls, below zero)
// steps              [z, drop]: from there on the felt lies that much lower
// ramps              x0, x1, z0, z1, h: a jump that rises towards z1 and ends there. Balls really fly: over pits, steps and puddings
// movers             spin: a bar turning around x, z (len: half its length; turn: degrees a second)
//                    shuttle: from a to b and back (len: half its length; secs: there and back). look: train or snowball
//                    swing: a bauble on a rope, to and fro around x, z (reach, secs)
// gates              windmills: a closed gate whenever a sail points straight down (within `wide` degrees)
// pipes              in at `in`, out at `out`, `secs` later, with speed v towards dir
// lava               x, z, r: only for show
// loops              all the way around, size r, for a ball that comes past z near x; it comes out `side` to the other side
import { build } from './sim.js';

const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const pudding = (x, z, r = 1.2, kick = 5) => ({ x, z, r, kick, look: 'pudding' });
const cane = (x, z) => ({ x, z, r: 0.35, look: 'cane' });
const snowman = (x, z, r = 1.1) => ({ x, z, r, look: 'snowman' });
const pit = (x, z, r) => ({ k: 'pit', x, z, r });
const bauble = (x, z, reach, secs, from = 0) => ({ k: 'swing', x, z, reach, r: 1.15, secs, from, look: 'bauble' });
const snowball = (ax, bx, z, secs, from = 0) => ({ k: 'shuttle', ax, az: z, bx, bz: z, len: 0.01, r: 1.3, secs, from, look: 'snowball' });

export const HOLES = [
  {
    id: 'snow', name: 'First snow', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [0, 23],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 25], [2, 27], [-2, 27], [-4, 25], [-4, -1.5]],
    posts: [cane(-2.1, 13), cane(2.1, 13)],
  },
  {
    id: 'corner', name: 'Candy corner', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [16, 18],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 14], [18, 14], [20, 16], [20, 20], [18, 22], [4, 22], [-4, 14], [-4, -1.5]],
  },
  {
    id: 'pudding', name: 'Pudding alley', par: 2, level: 1, sky: 'dusk', tee: [0, 0], hole: [0, 27],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 7], [9, 13], [9, 27], [6, 31], [-6, 31], [-9, 27], [-9, 13], [-3.5, 7], [-3.5, -2]],
    posts: [pudding(0, 14.5, 1.4), pudding(-5, 18.5), pudding(5, 18.5), pudding(-2.6, 23), pudding(2.6, 23)],
  },
  {
    id: 'mill', name: 'The old windmill', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [1.5, 28],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 17], [7, 20], [7, 29], [4, 32], [-4, 32], [-7, 29], [-7, 20], [-4, 17], [-4, -1.5]],
    blocks: [{ poly: box(-4.5, 14, -1.5, 17), look: 'mill' }, { poly: box(1.5, 14, 4.5, 17), look: 'mill' }],
    gates: [{ ax: -1.5, az: 14, bx: 1.5, bz: 14, turn: 40, wide: 13 }],
  },
  {
    id: 'hill', name: 'Over the hill', par: 3, level: 2, sky: 'dusk', tee: [0, 0], hole: [0, 31],
    outline: [[-2.5, -3], [2.5, -3], [4.5, -1], [4.5, 23], [7, 26], [7, 33], [4.5, 36], [-4.5, 36], [-7, 33], [-7, 26], [-4.5, 23], [-4.5, -1]],
    slope: [[4, 0], [12, 2.4], [16, 2.4], [24, 0]],
    posts: [{ x: 0, z: 26, r: 1.1, look: 'snowman' }],
  },
  {
    id: 'pond', name: 'Thin ice', par: 3, level: 2, sky: 'day', tee: [0, 0], hole: [0, 31],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 5], [11, 10], [11, 22], [4, 27], [4, 32.5], [2.5, 34], [-2.5, 34], [-4, 32.5], [-4, 27], [-11, 22], [-11, 10], [-4, 5], [-4, -1.5]],
    patches: [{ k: 'ice', x: 0, z: 16, r: 9.5 }, { k: 'water', x: 0, z: 16, r: 3.6 }],
  },
  {
    id: 'gifts', name: 'Under the tree', par: 3, level: 2, sky: 'night', tee: [3, 0], hole: [3.4, 30],
    outline: [[-4.5, -3], [4.5, -3], [6, -1.5], [6, 31.5], [4.5, 33], [-4.5, 33], [-6, 31.5], [-6, -1.5]],
    blocks: [{ poly: box(-0.6, 7, 6.5, 9.6), look: 'gift' }, { poly: box(-6.5, 15, 0.6, 17.6), look: 'gift' }, { poly: box(-0.6, 23, 6.5, 25.6), look: 'gift' }],
  },
  {
    id: 'train', name: 'Mind the train', par: 3, level: 2, sky: 'dusk', tee: [0, 0], hole: [-3, 29],
    outline: [[-3, -3], [3, -3], [5, -1], [5, 30], [3, 32], [-3, 32], [-5, 30], [-5, -1]],
    movers: [{ k: 'shuttle', ax: -13, az: 12.5, bx: 13, bz: 12.5, len: 3.6, r: 1, secs: 9, look: 'train' }],
    blocks: [{ poly: box(-5.5, 21, 0.5, 23), look: 'gift' }],
    patches: [{ k: 'snow', poly: box(2.2, 26, 5, 32) }],
  },
  {
    id: 'chimney', name: 'Down the chimney', par: 3, level: 3, sky: 'night', tee: [0, 0], hole: [12, 3.5],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 22], [8, 22], [8, 0], [11, -3], [13, -3], [16, 0], [16, 24], [10, 30], [2, 30], [-4, 24], [-4, -1.5]],
    posts: [cane(1.4, 13)],
    pipes: [{ in: [-1.6, 18], r: 0.95, out: [12, 14.5], dir: [0, -1], v: 8.2, secs: 1.3 }],
  },
  {
    id: 'globe', name: 'Snow globe', par: 3, level: 3, sky: 'night', tee: [0, 0], hole: [0, 27],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 5.5], [8.5, 8.5], [11.5, 14], [11.5, 21], [8.5, 27], [4, 30.5], [-4, 30.5], [-8.5, 27], [-11.5, 21], [-11.5, 14], [-8.5, 8.5], [-3.5, 5.5], [-3.5, -2]],
    movers: [{ k: 'spin', x: -5, z: 15, len: 3.8, r: 0.35, turn: 70, look: 'cane' }, { k: 'spin', x: 5, z: 15, len: 3.8, r: 0.35, turn: -70, from: 45, look: 'cane' }],
    posts: [{ x: 0, z: 20.5, r: 1.6, look: 'snowman' }],
    patches: [{ k: 'snow', x: -11, z: 25, r: 5.5 }, { k: 'snow', x: 11, z: 25, r: 5.5 }],
  },
  {
    id: 'slide', name: 'The big slide', par: 3, level: 3, sky: 'day', tee: [0, 0], hole: [2.5, 36],
    outline: [[-2.5, -3], [2.5, -3], [5, -0.5], [5, 28], [7, 31], [7, 40], [5, 42], [-5, 42], [-7, 40], [-7, 31], [-5, 28], [-5, -0.5]],
    slope: [[5, 5], [26, 0]],
    posts: [pudding(0, 14, 1.1, 4), pudding(-3, 20, 1.1, 4), pudding(3, 20, 1.1, 4)],
    patches: [{ k: 'ice', poly: box(-7, 28, 0, 34) }, { k: 'snow', poly: box(-7, 39, 7, 42) }],
  },
  {
    id: 'shop', name: "Santa's workshop", par: 4, level: 3, sky: 'night', tee: [0, 0], hole: [5, 28.5],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 12], [18, 12], [22, 16], [22, 28], [18, 32], [4, 32], [2, 30], [2, 27], [4, 25], [15, 25], [15, 19], [0, 19], [-4, 15], [-4, -1.5]],
    patches: [{ k: 'push', poly: box(5, 12, 13, 19), dir: [1, 0], a: 7 }, { k: 'ice', poly: box(15, 19, 22, 25) }],
    movers: [{ k: 'spin', x: 11.5, z: 28.5, len: 1.9, r: 0.35, turn: 80, look: 'cane' }],
    pipes: [{ in: [-2.7, 11], r: 0.9, out: [20, 26.5], dir: [-0.8, 0.6], v: 9, secs: 1.6 }],
  },

  // ---------- hills, pits and flying balls ----------
  {
    id: 'bowl', name: 'The punch bowls', par: 2, level: 1, sky: 'dusk', tee: [0, 0], hole: [-4.9, 20.5],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 8], [8, 11], [10.8, 16], [10.8, 25], [8, 29], [-8, 29], [-10.8, 25], [-10.8, 16], [-8, 11], [-3.5, 8], [-3.5, -2]],
    mounds: [{ x: -4.9, z: 20.5, r: 5.6, h: -1.7 }, { x: 4.9, z: 20.5, r: 5.6, h: -1.7 }],
    patches: [{ k: 'snow', x: 4.9, z: 20.5, r: 1.7 }],
    posts: [pudding(-2.6, 12.4, 1.1), snowman(0, 20.5)],
  },
  {
    id: 'waves', name: 'Sleigh ride', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [0, 27.5],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 29.5], [2, 31.5], [-2, 31.5], [-4, 29.5], [-4, -1.5]],
    slope: [[3, 0], [6.5, 1.1], [10, 0], [13.5, 1.1], [17, 0], [20.5, 1.1], [24, 0]],
  },
  {
    id: 'crack', name: 'Mind the hole', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [0, 27],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 5], [8.5, 10], [8.5, 20], [4.5, 25], [4.5, 29], [2.5, 31], [-2.5, 31], [-4.5, 29], [-4.5, 25], [-8.5, 20], [-8.5, 10], [-3.5, 5], [-3.5, -2]],
    patches: [pit(1.2, 15, 3.4)],
  },
  {
    id: 'stairs', name: 'Down the stairs', par: 2, level: 1, sky: 'night', tee: [0, 0], hole: [0, 29],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 21], [7, 24], [7, 31], [4.5, 33.5], [-4.5, 33.5], [-7, 31], [-7, 24], [-4, 21], [-4, -1.5]],
    steps: [[7, 0.9], [11, 0.9], [15, 0.9], [19, 0.9]],
    posts: [cane(-2.2, 25), cane(2.2, 25)],
  },
  {
    id: 'bumps', name: 'Sleeping polar bears', par: 2, level: 1, sky: 'day', tee: [0, 0], hole: [0, 28],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 6], [8, 10], [8, 26], [5, 31], [-5, 31], [-8, 26], [-8, 10], [-3.5, 6], [-3.5, -2]],
    mounds: [{ x: 0, z: 13, r: 3.6, h: 1.3 }, { x: -5, z: 17.5, r: 3.4, h: 1.2 }, { x: 5, z: 17.5, r: 3.4, h: 1.2 }, { x: 0, z: 21.5, r: 3.4, h: 1.1 }, { x: 0, z: 28, r: 3.6, h: -0.6 }],
  },
  {
    id: 'leap', name: 'The great leap', par: 3, level: 2, sky: 'day', tee: [0, 0], hole: [3, 31],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 24], [7, 27], [7, 33], [4.5, 35.5], [-4.5, 35.5], [-7, 33], [-7, 27], [-4, 24], [-4, -1.5]],
    ramps: [{ x0: -4, x1: 4, z0: 8, z1: 12, h: 1.2 }],
    patches: [{ k: 'pit', poly: box(-4, 12, 4, 17) }, { k: 'snow', poly: box(-7, 33, 7, 35.5) }],
    posts: [snowman(-2.6, 30), pudding(4.6, 26.6, 1)],
  },
  {
    id: 'bridge', name: 'The narrow bridge', par: 3, level: 2, sky: 'dusk', tee: [0, 0], hole: [-3.5, 29],
    outline: [[-2.5, -3], [2.5, -3], [5.5, 0], [5.5, 31], [3.5, 33], [-3.5, 33], [-5.5, 31], [-5.5, 0]],
    patches: [{ k: 'pit', poly: box(-5.5, 9, -1.6, 19) }, { k: 'pit', poly: box(1.6, 9, 5.5, 19) }, { k: 'wood', poly: box(-1.6, 9, 1.6, 19) }],
    posts: [snowman(0, 26)],
  },
  {
    id: 'halfpipe', name: 'The half-pipe', par: 3, level: 2, sky: 'day', tee: [0, 0], hole: [0, 34],
    outline: [[-4, -3], [4, -3], [7, 0], [7, 35], [5, 37], [-5, 37], [-7, 35], [-7, 0]],
    camber: [[-7, 2.8], [-1.6, 0], [1.6, 0], [7, 2.8]],
    posts: [pudding(0, 11), pudding(-2.4, 18), pudding(2.4, 18), snowman(0, 26, 1.3)],
  },
  {
    id: 'baubles', name: 'Swinging baubles', par: 3, level: 2, sky: 'night', tee: [0, 0], hole: [0, 31],
    outline: [[-3, -3], [3, -3], [5, -1], [5, 32], [3, 34], [-3, 34], [-5, 32], [-5, -1]],
    movers: [bauble(0, 9, 3.2, 4), bauble(0, 16, 3.2, 3.2, 90), bauble(0, 23, 3.2, 4.6, 200)],
  },
  {
    id: 'wind', name: 'The north wind', par: 3, level: 2, sky: 'dusk', tee: [-2, 0], hole: [3, 30],
    outline: [[-4.5, -3], [3.5, -3], [5.5, -1], [5.5, 31], [3.5, 33], [-3.5, 33], [-5.5, 31], [-5.5, -2]],
    patches: [{ k: 'wind', poly: box(-5.5, 6, 5.5, 24), dir: [1, 0], a: 3 }, { k: 'pit', poly: box(1.4, 8, 5.5, 22) }],
    posts: [cane(-1.9, 15), pudding(-0.4, 27.5, 1.1)],
  },
  {
    id: 'loop', name: 'Loop the loop', par: 3, level: 3, sky: 'night', tee: [-1.3, 0], hole: [13, 24],
    outline: [[-3.5, -3], [2.5, -3], [4, -1.5], [4, 19], [14, 19], [17, 22], [17, 26], [14, 29], [3, 29], [-4, 22], [-4, -1.5]],
    blocks: [{ poly: box(-4, 9.6, -2.6, 11.4), look: 'loop' }, { poly: box(0, 9.6, 4, 11.4), look: 'loop' }, { poly: box(-4, 12.6, 0, 14.4), look: 'loop' }, { poly: box(2.6, 12.6, 4, 14.4), look: 'loop' }],
    loops: [{ x: 0, z: 12, r: 2.1, side: 1.3 }],
    posts: [pudding(9, 24, 1.1)],
  },
  {
    id: 'volcano', name: 'The snow volcano', par: 3, level: 3, sky: 'dusk', tee: [0, 0], hole: [0, 20],
    outline: [[-2.5, -3], [2.5, -3], [3.5, -2], [3.5, 8], [8.5, 11], [11, 16], [11, 24], [8.5, 29], [4, 31.5], [-4, 31.5], [-8.5, 29], [-11, 24], [-11, 16], [-8.5, 11], [-3.5, 8], [-3.5, -2]],
    mounds: [{ x: 0, z: 20, r: 8.5, h: 2.7 }, { x: 0, z: 20, r: 3.2, h: -1.15 }], lava: [0, 20, 2.9],
    posts: [snowman(-8, 26), snowman(8, 26)],
  },
  {
    id: 'cheese', name: "Santa's cheese", par: 3, level: 3, sky: 'day', tee: [0, 0], hole: [0, 32],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 5], [8, 9], [8, 28], [5, 34.5], [-5, 34.5], [-8, 28], [-8, 9], [-4, 5], [-4, -1.5]],
    patches: [pit(-2.8, 12.5, 1.6), pit(3.7, 13.5, 1.8), pit(-5.6, 19, 1.4), pit(0.5, 19.5, 1.8), pit(-2.8, 25.5, 1.7), pit(4, 25, 1.6)],
  },
  {
    id: 'avalanche', name: 'Snowball hill', par: 3, level: 3, sky: 'day', tee: [0, 0], hole: [-3, 35],
    outline: [[-3, -3], [3, -3], [5.5, -0.5], [5.5, 36], [3.5, 38], [-3.5, 38], [-5.5, 36], [-5.5, -0.5]],
    slope: [[4, 0], [9, 1.5], [14, 1.5], [19, 3], [24, 3]],
    movers: [snowball(-4.2, 4.2, 11.5, 6), snowball(4.2, -4.2, 21.5, 5, 0.3)],
    blocks: [{ poly: box(-6, 28, 1, 30.2), look: 'gift' }],
    patches: [{ k: 'snow', poly: box(2.5, 33, 5.5, 38) }],
  },
  {
    id: 'coaster', name: 'The rollercoaster', par: 3, level: 3, sky: 'night', tee: [0, 0], hole: [3.6, 47],
    outline: [[-2.5, -3], [2.5, -3], [4, -1.5], [4, 38], [8, 42], [8, 50], [4.5, 54], [-4.5, 54], [-8, 50], [-8, 42], [-4, 38], [-4, -1.5]],
    slope: [[3, 3.5], [13, 0]],
    ramps: [{ x0: -4, x1: 4, z0: 15, z1: 18.5, h: 1.1 }],
    patches: [{ k: 'pit', poly: box(-4, 18.5, 4, 23) }],
    steps: [[34, 1], [37, 1]],
    mounds: [{ x: 3.6, z: 47, r: 4.2, h: -0.9 }],
    posts: [cane(-2.2, 30), cane(2.2, 30), pudding(0, 44, 1.2, 4)],
  },
];

const built = new Map();
/** The course with this id, ready to play on. */
export function hole(id) {
  if (!built.has(id)) { const def = HOLES.find((h) => h.id === id); if (!def) throw new Error('No such hole: ' + id); built.set(id, build(def)); }
  return built.get(id);
}
/** Picks holes for a match: as many easy as hard ones, easy ones first. past: what has been played here, the latest at the end.
    First whatever was never played, then any of those that were played longest ago. */
export function draw(n, past = [], random = Math.random) {
  const out = [], some = Math.max(1, Math.round(n / 3));
  for (let level = 1; level <= 3; level++) {
    const bag = HOLES.filter((h) => h.level === level).map((h) => [past.lastIndexOf(h.id), random(), h.id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), fresh = bag.filter((b) => b[0] < 0), old = bag.slice(fresh.length, Math.max(some, fresh.length, Math.ceil(bag.length / 2))).sort((a, b) => a[1] - b[1]);
    out.push(...[...fresh, ...old].slice(0, some).map((b) => b[2]));
  }
  return out;
}
