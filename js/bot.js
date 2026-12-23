// Computer players. Runs only on the host, whose result is sent as an ordinary
// command, so it is free to use Math.random and trigonometry.
import { WEAPONS } from './weapons.js';
import { tracePath, gradAt, makeCommand, makeMove, landLimit, nextLand, FUEL } from './sim.js';

export const BOT_LEVELS = { easy: 'Sleepy', normal: 'Jolly', hard: 'Sharp' };
const ERR = { easy: [9, 14], normal: [3.5, 6], hard: [1, 1.5] };
const rand = (a, b) => a + Math.random() * (b - a);

/** Where a bot parks: at a nearby gift if it can reach one, else a short stroll. */
export function botMove(S, id) {
  const me = S.players.find((p) => p.id === id), [x, z, hull] = wander(S, me);
  return makeMove(id, { x, z, hull });
}

export function botCommand(S, id, level = 'normal') {
  const i = S.players.findIndex((p) => p.id === id), me = S.players[i];
  const foes = S.players.filter((q, k) => q.alive && k !== i && !(S.cfg.teams && q.team === me.team));
  const from = me;
  if (!foes.length) return makeCommand(id, { yaw: me.yaw, pitch: 60, power: 40, w: 'snowball' });

  foes.sort((a, b) => dist(a, from) - dist(b, from));
  const foe = foes[Math.min(foes.length - 1, Math.floor(Math.random() * Math.random() * foes.length))];
  let w = 'snowball';
  if (me.hp < me.max / 2 && me.hand.includes('cocoa')) w = 'cocoa';
  else if (me.shield < 15 && me.hand.includes('armour') && Math.random() < 0.35) w = 'armour';
  else {
    let useful = me.hand.filter((c) => !['cocoa', 'armour', 'chimney', 'mound', 'wall', 'santa'].includes(c));
    if (!useful.length) useful = me.hand.filter((c) => c !== 'cocoa' && c !== 'armour'); // use up the odd ones too
    if (useful.length && Math.random() < 0.85) w = useful[Math.floor(Math.random() * useful.length)];
  }

  const flat = WEAPONS[w].g < 0.3;
  const aim0 = (Math.atan2(foe.x - from.x, -(foe.z - from.z)) * 180) / Math.PI;
  let best = null;
  for (const pitch of flat ? [8, 14, 22, 32] : [38, 48, 58, 68]) {
    let yaw = aim0;
    for (let pass = 0; pass < 3; pass++) {
      let lo = 10, hi = 100, end = null, power = 50;
      const want = dist(foe, from);
      for (let k = 0; k < 9; k++) {
        power = (lo + hi) / 2;
        end = tracePath(S, from, { yaw, pitch, power }, w, 400, 1000);
        if (dist(end, from) < want && !end.glass) lo = power; else hi = power;
      }
      const miss = Math.hypot(end.x - foe.x, end.y - foe.y, end.z - foe.z);
      if (!best || miss < best.miss) best = { yaw, pitch, power, miss };
      const got = (Math.atan2(end.x - from.x, -(end.z - from.z)) * 180) / Math.PI;
      let d = aim0 - got; d -= Math.round(d / 360) * 360;
      yaw += d; // lean into the wind
    }
  }
  const [ey, ep] = ERR[level] || ERR.normal;
  return makeCommand(id, {
    yaw: best.yaw + rand(-ey, ey), pitch: best.pitch, power: best.power * (1 + rand(-ep, ep) / 100), w,
  });
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function wander(S, me) {
  // Stay clear of ground that is about to break off.
  if (me.frozen) return [me.x, me.z, me.hull];
  const safe = landLimit(nextLand(S)) - 1, r = Math.hypot(me.x, me.z);
  if (r > safe) {
    const home = Math.atan2(-me.x, -me.z);
    let best = null;
    for (const off of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2]) {
      const p = roll(S, me, home + off, Math.min(FUEL, r - safe + 2), 99);
      if (!best || Math.hypot(p[0], p[1]) < Math.hypot(best[0], best[1]) - 0.5) best = p;
    }
    return best;
  }
  const crate = S.crates.find((c) => dist(c, me) < FUEL * 0.9 && Math.hypot(c.x, c.z) < safe);
  return crate ? roll(S, me, Math.atan2(crate.x - me.x, crate.z - me.z), dist(crate, me), safe) : roll(S, me, Math.random() * Math.PI * 2, rand(0, 7), safe);
}

/** Drives up to `want` metres one way, stopping at slopes and the edge. */
function roll(S, me, a, want, edge) {
  let x = me.x, z = me.z;
  for (let d = 0.5; d <= want; d += 0.5) {
    const nx = me.x + Math.sin(a) * d, nz = me.z + Math.cos(a) * d, [gx, gz] = gradAt(S.H, nx, nz);
    if (Math.hypot(nx, nz) > edge || gx * Math.sin(a) + gz * Math.cos(a) > 1.2) break; // only climbs are blocked
    x = nx; z = nz;
  }
  return [x, z, (Math.atan2(x - me.x, -(z - me.z)) * 180) / Math.PI];
}

/** What a computer ghost gets up to. Mostly snowballs at whoever did it. */
export function botHaunt(S, id) {
  if (Math.random() < 0.55) return null;
  const me = S.players.find((p) => p.id === id), live = S.players.filter((p) => p.alive), any = live[Math.floor(Math.random() * live.length)];
  if (!any) return null;
  const u = Math.random(), k = u < 0.55 ? 'snow' : u < 0.8 ? 'gift' : 'wind', by = S.players[me.by];
  return { k, to: k === 'snow' && by && by.alive && Math.random() < 0.6 ? by.id : any.id };
}
