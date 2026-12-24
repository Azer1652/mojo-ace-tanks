// How a level of Yule Nukem is drawn in letters. The levels themselves are in levels.js. One letter is a square of two metres.
//   #  wall            .  floor             1..9  floor that many steps up (a step is a quarter of a metre)
//   =  door            G  R  doors that need the golden or the red bauble      ?  a wall that gives way if you push it (a secret)
//   o  pillar or crate you can hide behind, but look and shoot over            Y  a fir tree, just as thick      T  the Christmas tree
//   < > ^ v  a conveyor belt, and which way it runs      ~  boiling cocoa: hot!      _  ice, and slippery it is
//   X  the way out     *  a lamp      i  candles      x  a lamp that flickers
// People, toys and presents lie on the floor of the square to their left:
//   P  start           C  checkpoint: from here on again when you get knocked over
//   s  wind-up soldier    j  jack-in-the-box    d  rubber duck    g  gingerbread man    n  snowman    t  teddy bear    y  toy chopper    k  tin knight
//   B  the Nutcracker King      U  Big Ted      M  Santabot 3000
//   m  mince pie    h  hot chocolate    w  woolly jumper    a  snowballs    c  candy canes    p  puddings    f  batteries    z  a big bauble
//   S  candy cane shotgun    L  pudding launcher    F  fairy lights    Z  the Big Festive Bauble    K  golden bauble    J  red bauble    $  a present (points)
// Whatever else a level needs is in its own list, `also`: { letter: what it means }. A meaning is one or more of these:
//   base   the letter for what is under it (or else the floor of the square to its left)
//   toy    a toy that only comes when something happens: { toy: 's', on: 'K' }. What happens is the letter of a thing somebody
//          takes, or a name of your own for a button or a step. `of`: a gang that is there from the start: { toy: 's', of: 'guards' }.
//          Once all toys of a gang (or that came `on` the same thing) are popped, that is something that happens too: 'guards!'
//   door   'shutter' or 'closet' (looks like the wall round it), which opens when something happens: { door: 'closet', on: 'K' }
//   push   a button on the wall, and what happens then            step   what happens as soon as somebody walks here
//   prop   something that only stands there, as big as `m` (metres per dot; or else as big as it was made); `solid`: you walk round it
export const CELL = 2, STEP = 0.25;
const BELT = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] };
const CRATE = 1.1; // you look and shoot over it, but nobody climbs it
export const DOORS = { '=': 'door', G: 'gold', R: 'red', '?': 'secret' }, KEYS = { K: 'gold', J: 'red' };
export const TOYS = 'sjdgntykBUM', BOSSES = 'BUM';
const WARM = 0xffc878, CANDLE = 0xffa850;

/** A level as numbers. y grows downwards, as on paper; an angle of 0 looks to the right, a quarter turn looks down the page. */
export function read(def) {
  const rows = def.map.trim().split('\n'), h = rows.length, w = rows[0].length, n = w * h, also = def.also || {}, parts = def.parts;
  const L = { ...def, w, h, wall: new Uint8Array(n), floor: new Float32Array(n), crate: new Uint8Array(n), belt: new Array(n).fill(null), door: new Int8Array(n).fill(-1), part: new Uint8Array(n), pool: new Uint8Array(n), slick: new Uint8Array(n), step: new Array(n).fill(null), doors: [], things: [], starts: [], checks: [], tree: [], exit: [], buttons: [], lamps: (def.lamps || []).slice(), props: (def.props || []).map(([x, y, kind, m]) => ({ x: x * CELL, y: y * CELL, kind, m })), boss: null };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, mid = [(x + 0.5) * CELL, (y + 0.5) * CELL], own = also[rows[y][x]], c = own ? own.base || ' ' : rows[y][x], thing = (kind, on, of) => L.things.push({ id: L.things.length, kind, x: mid[0], y: mid[1], ...(on ? { on } : {}), ...(of || on ? { of: of || on } : {}) });
    L.part[i] = Math.max(0, parts.findIndex((p) => x >= p.at[0] && y >= p.at[1] && x <= p.at[2] && y <= p.at[3])); const P = parts[L.part[i]], door = (kind, on) => {
      const d = L.doors.find((q) => q.kind === kind && q.on === on && q.cells.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) === 1)) || { id: L.doors.length, kind, cells: [], on }; if (!d.cells.length) L.doors.push(d); d.cells.push([x, y]); L.door[i] = d.id; // two next to each other are one wide door
    };
    const lie = () => { L.floor[i] = x && !L.crate[i - 1] && !L.wall[i - 1] && L.door[i - 1] < 0 ? Math.max(0, L.floor[i - 1]) : 0; L.slick[i] = x ? L.slick[i - 1] : 0; };
    if (c === '#') L.wall[i] = 1; else if (c >= '1' && c <= '9') L.floor[i] = +c * STEP; else if (c === 'o') { L.floor[i] = CRATE; L.crate[i] = 1; } else if (BELT[c]) L.belt[i] = BELT[c]; else if (c === '~') { L.pool[i] = 1; L.floor[i] = -0.3; } else if (c === '_') L.slick[i] = 1; else if (c === 'X') L.exit.push({ x: mid[0], y: mid[1] });
    else if (c === 'T') { L.wall[i] = 2; L.tree.push(mid); } else if (c === 'Y') { L.floor[i] = CRATE; L.crate[i] = 2; L.props.push({ x: mid[0], y: mid[1], kind: 'tree', m: 0.03 + ((x * 7 + y * 3) % 4) * 0.003 }); } else if (DOORS[c]) door(DOORS[c]);
    else if (c !== '.') {
      lie(); if (c === 'P') L.starts.push(mid); else if (c === 'C') L.checks.push({ id: 0, x: mid[0], y: mid[1] }); else if (/[*ix]/.test(c)) { const [far, tint] = [(P.lamp && P.lamp.far) || 9, (P.lamp && P.lamp.c) || WARM]; L.lamps.push(c === 'i' ? [x + 0.5, y + 0.5, 1.8, CANDLE, 6, 'candles', 0.3] : [x + 0.5, y + 0.5, P.roof ? P.roof - 1 : 2.6, tint, far, (P.lamp && P.lamp.kind) || (P.roof ? 'lamp' : 'post'), c === 'x' ? 0.7 : 0]); }
      else if (!own) thing(c);
    }
    if (!own) continue; if (own.toy) thing(own.toy, own.on, own.of); if (own.door) door(own.door, own.on); if (own.step) L.step[i] = own.step; if (own.push) { L.wall[i] = 1; L.buttons.push({ id: L.buttons.length, cx: x, cy: y, on: own.push }); } if (own.thing) thing(own.thing);
    if (own.prop) { L.props.push({ x: mid[0], y: mid[1], kind: own.prop, m: own.m || 0 }); if (own.solid) { L.floor[i] = CRATE; L.crate[i] = 2; } }
  }
  for (const [on, list] of Object.entries(def.traps || {})) for (const [kind, x, y] of list) L.things.push({ id: L.things.length, kind, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, on, of: on });
  // You press a button by walking up to it.
  for (const b of L.buttons) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const i = (b.cy + dy) * w + b.cx + dx; if (!L.wall[i] && !L.crate[i] && L.door[i] < 0) Object.assign(b, { dx, dy, x: (b.cx + 0.5 + dx * 0.78) * CELL, y: (b.cy + 0.5 + dy * 0.78) * CELL }); }
  L.needs = new Set(L.doors.filter((d) => d.kind === 'shutter').map((d) => d.on));
  // Checkpoints count in the order in which you come past them.
  const far = new Int32Array(n).fill(1e6); let ring = [Math.floor(L.starts[0][1] / CELL) * w + Math.floor(L.starts[0][0] / CELL)]; far[ring[0]] = 0; for (let k = 1; ring.length; k++) { const more = []; for (const i of ring) for (const j of [i - 1, i + 1, i - w, i + w]) if (far[j] > k && !L.wall[j] && !L.crate[j] && (L.door[j] < 0 || L.doors[L.door[j]].kind !== 'secret')) { far[j] = k; more.push(j); } ring = more; }
  const at = (t) => Math.floor(t.y / CELL) * w + Math.floor(t.x / CELL); L.checks.sort((a, b) => far[at(a)] - far[at(b)]); L.checks.forEach((c, k) => { c.id = k + 1; }); // 0 is the start
  const boss = L.things.find((t) => BOSSES.includes(t.kind)); if (boss) { L.boss = boss.kind; L.lair = L.part[at(boss)]; L.den = def.den ? { x: def.den[0] * CELL, y: def.den[1] * CELL, z: 0 } : { x: boss.x, y: boss.y, z: 0 }; }
  return L;
}
