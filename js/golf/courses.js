// The holes. You play from low z to high z; x and z in ball-sized-ish units (a
// lane is about 8 wide). To add one, describe it here: tests/golf.test.mjs then
// checks that it can be finished, that par is fair and that no ball escapes.
//
// outline, blocks    walls, as corners in order. A block's `look`: gift, wood or snow.
// posts              round walls. look: cane, snowman, tree or pudding; kick: how hard it knocks a ball away
// patches            k: ice, snow, water or push (a conveyor belt: dir, a); a circle (x, z, r) or a poly. The last one wins.
// slope              [z, height] along the hole; mounds are round hills (or bowls, below zero)
// movers             spin: a bar turning around x, z (len: half its length; turn: degrees a second)
//                    shuttle: from a to b and back (len: half its length; secs: there and back)
// gates              windmills: a closed gate whenever a sail points straight down (within `wide` degrees)
// pipes              in at `in`, out at `out`, `secs` later, with speed v towards dir
import { build } from './sim.js';

const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const pudding = (x, z, r = 1.2, kick = 5) => ({ x, z, r, kick, look: 'pudding' });
const cane = (x, z) => ({ x, z, r: 0.35, look: 'cane' });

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
];

const built = new Map();
/** The course with this id, ready to play on. */
export function hole(id) {
  if (!built.has(id)) { const def = HOLES.find((h) => h.id === id); if (!def) throw new Error('No such hole: ' + id); built.set(id, build(def)); }
  return built.get(id);
}
/** Picks holes for a match: as many easy as hard ones, easy ones first, and rather none from last time. */
export function draw(n, last = [], random = Math.random) {
  const out = [];
  for (let level = 1; level <= 3; level++) {
    const bag = HOLES.filter((h) => h.level === level).map((h) => [last.includes(h.id) ? 1 : 0, random(), h.id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    out.push(...bag.slice(0, Math.max(1, Math.round(n / 3))).map((b) => b[2]));
  }
  return out;
}
