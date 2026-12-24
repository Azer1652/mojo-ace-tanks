// The workshop, drawn in letters. One letter is a square of two metres.
//   #  wall            .  floor             1..6  floor that many steps up (a step is a quarter of a metre)
//   =  door            G  door that needs the golden bauble      ?  a wall that gives way if you push it (a secret)
//   o  pillar or crate you can hide behind, but look and shoot over      T  the Christmas tree
//   < > ^ v  a conveyor belt, and which way it runs
// People, toys and presents lie on the floor of the square to their left:
//   P  start           C  checkpoint: from here on again when you get knocked over
//   s  wind-up soldier    j  jack-in-the-box    d  rubber duck    B  the Nutcracker King
//   m  mince pie    h  hot chocolate    w  woolly jumper    a  snowballs    c  candy canes    p  puddings
//   S  candy cane shotgun    L  pudding launcher    K  golden bauble    $  a present (points)
export const CELL = 2, STEP = 0.25;
const MAP = `
########################################
########################################
#########....................###########
#########.a................c.###########
#########...o....2222....o...###########
#########.......222222.......###########
#########.m....22....22....m.###########
#########......2..TT..2......###########
#########......2..TT..2......###########
#########.p....22....22....p.###########
#########.......222222.......###########
#########...o....2222....o...###########
#########.h......B.........h.###########
#########....................###########
##################GG####################
#############......C......##############
#$?.......###.a...........##.......d.#$#
#.?.s..m..###...oo....oo..##.d.1111..#?#
###..oooo.###...oo....oo..##..122221.d.#
#K...o..j.###......j......##.d12LL21...#
#....o.....=..............=...122221.d.#
#.j..oooo.###...oo....oo..##..122221...#
#.......s.###...oo....oo..##...1111.d..#
#..c......###.....s.......##.d.......p.#
#.h....a..###..m......c...##h....a.....#
#############......j......##############
#############..s.......s..##############
#############.............##############
###################=####################
########..........C.............########
########.a.s....>>>>>>>v...s..m.########
########........^oooooov........########
########...j....^oooooov...j....########
########........^<<<<<<<........########
########..1234..........s.......########
########..1235..o..o..o......S..########
########..66$c..................########
########................m....a..########
########..........s.............########
###################=####################
############....................########
############..m.....s........a..########
############...oo..........oo...########
############.........d..........########
############......C.............########
############......PPPP......$...########
############......PPPP..........########
########################################
`.trim().split('\n');

/** Which part of the workshop a square is in: what the walls are made of, how high the ceiling is (0: open air) and how light it is. First come, first served. */
const PARTS = [
  { name: 'The Great Hall', at: [8, 1, 31, 14], wall: 'velvet', floor: 'marble', roof: 7, light: 0.8 },
  { name: 'The storeroom', at: [12, 14, 27, 29], wall: 'gifts', floor: 'boards', roof: 3.5, light: 0.62 },
  { name: 'The kitchen', at: [0, 15, 12, 26], wall: 'ginger', floor: 'tiles', roof: 3.5, light: 0.85 },
  { name: 'The duck pond', at: [27, 15, 39, 26], wall: 'bath', floor: 'wet', roof: 3.5, light: 0.75 },
  { name: 'The toy factory', at: [7, 28, 32, 38], wall: 'planks', floor: 'boards', roof: 4.5, light: 0.72 },
  { name: 'The yard', at: [0, 38, 39, 47], wall: 'bricks', floor: 'snow', roof: 0, light: 0.6 },
];
const BELT = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const CRATE = 1.1; // you look and shoot over it, but nobody climbs it
export const DOORS = { '=': 'door', G: 'gold', '?': 'secret' };

/** The map as numbers. y grows downwards, as on paper; an angle of 0 looks to the right, a quarter turn looks down the page. */
export function read(rows = MAP) {
  const h = rows.length, w = rows[0].length, L = { w, h, wall: new Uint8Array(w * h), floor: new Float32Array(w * h), crate: new Uint8Array(w * h), belt: new Array(w * h).fill(null), door: new Int8Array(w * h).fill(-1), part: new Uint8Array(w * h), doors: [], things: [], starts: [], checks: [], tree: [], parts: PARTS };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x], i = y * w + x, mid = [(x + 0.5) * CELL, (y + 0.5) * CELL]; L.part[i] = Math.max(0, PARTS.findIndex((p) => x >= p.at[0] && y >= p.at[1] && x <= p.at[2] && y <= p.at[3]));
    if (c === '#') L.wall[i] = 1; else if (c >= '1' && c <= '6') L.floor[i] = +c * STEP; else if (c === 'o') { L.floor[i] = CRATE; L.crate[i] = 1; } else if (BELT[c]) L.belt[i] = BELT[c];
    else if (c === 'T') { L.wall[i] = 2; L.tree.push(mid); }
    else if (DOORS[c]) {
      const n = L.doors.find((d) => d.kind === DOORS[c] && d.cells.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1)); // two next to each other are one wide door
      const d = n || { id: L.doors.length, kind: DOORS[c], cells: [] }; if (!n) L.doors.push(d); d.cells.push([x, y]); L.door[i] = d.id;
    } else if (c !== '.') {
      L.floor[i] = L.crate[i - 1] ? 0 : L.floor[i - 1]; if (c === 'P') L.starts.push(mid); else if (c === 'C') L.checks.push({ id: L.checks.length, x: mid[0], y: mid[1] }); else L.things.push({ id: L.things.length, kind: c, x: mid[0], y: mid[1] });
    }
  }
  L.checks.reverse(); L.checks.forEach((c, i) => { c.id = i; }); // you come from below
  return L;
}
export const LEVEL = read();
