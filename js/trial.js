// Plays a whole match from nothing but a number: random settings, random
// players, every weapon, and now and then complete nonsense. The same number
// must give the same fingerprint on every phone, or a match between those
// phones would drift apart. Used by the tests and by the phone check page.
import * as sim from './sim.js';
import { WEAPONS } from './weapons.js';
import { HAUNTS } from './ghosts.js';

export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const JUNK = [NaN, Infinity, -Infinity, 1e308, -1e9, '5', null, undefined, {}, [], -0, true, 'NaN'];
const CARDS = Object.keys(WEAPONS).filter((k) => WEAPONS[k].tier >= 0);

/** What must be true of any match, whatever anyone does. */
export function oddities(S) {
  const bad = [], fin = (o, ...ks) => ks.forEach((k) => { if (typeof o[k] !== 'number' || !Number.isFinite(o[k])) bad.push(`${k} is ${o[k]}`); });
  for (const p of S.players) {
    fin(p, 'x', 'y', 'z', 'hp', 'shield', 'score', 'yaw', 'pitch', 'hull', 'kos');
    if (p.hp < 0 || p.hp > p.max) bad.push(`${p.name} has ${p.hp} of ${p.max} health`);
    if (p.shield < 0 || p.shield > sim.MAX_SHIELD) bad.push(`${p.name} has ${p.shield} shield`);
    if (p.alive && p.hp <= 0) bad.push(`${p.name} is alive without health`);
    const far = Math.sqrt(p.x * p.x + p.z * p.z), edge = p.alive ? sim.landLimit(S.land) : sim.ARENA_R; if (far > edge + 0.01) bad.push(`${p.name} (${p.alive ? 'alive' : 'out'}) is ${far.toFixed(2)} from the middle, the edge is at ${edge}`);
    if (p.hand.length > sim.MAX_HAND + 3 || p.hand.some((w) => !WEAPONS[w])) bad.push(`${p.name} holds ${p.hand}`);
    if (p.alive && !S.over && sim.heightAt(S.H, p.x, p.z) - p.y > 1.5) bad.push(`${p.name} is under the ground`);
  }
  for (const c of S.crates) fin(c, 'x', 'z');
  for (let k = 0; k < S.H.length; k++) if (!Number.isFinite(S.H[k])) { bad.push('the ground has a hole in it at ' + k); break; }
  return bad;
}

export function trial(seed) {
  const R = dice(seed), int = (n) => Math.floor(R() * n), pick = (a) => a[int(a.length)], num = (a, b) => (R() < 0.02 ? pick(JUNK) : a + R() * (b - a)), problems = [], used = {};
  const people = (k) => ({ id: 'p' + k, name: 'P' + k, color: k % 8, hat: k % 8, team: k % 2, boost: pick(sim.BOOSTS), bot: null }), count = 2 + int(7);
  let S = sim.createMatch({ seed: int(2 ** 31), map: pick(Object.keys(sim.MAPS)), mode: pick(['party', 'last', 'royale']), turns: R() < 0.3, rounds: pick([5, 8, 12]), teams: R() < 0.3, crackers: R() < 0.7, roster: Array.from({ length: count }, (_, k) => people(k)) });
  let M = sim.loadState(sim.saveState(S)), print = 0, volleys = 0, longest = 0; // M: a phone that only hears commands
  const same = (when) => { const a = sim.hashState(S), b = sim.hashState(M); print = Math.imul(print ^ a, 16777619) >>> 0; if (a !== b) problems.push(`phones differ ${when}, volley ${S.n}`); for (const o of oddities(S)) problems.push(`${o} ${when}, volley ${S.n}`); };
  while (!S.over && volleys < 400 && !problems.length) {
    for (const p of S.players) if (R() < 0.7 && p.hand.length < sim.MAX_HAND) { const w = pick(CARDS), i = S.players.indexOf(p); p.hand.push(w); M.players[i].hand.push(w); }
    if (R() < 0.15) M = sim.loadState(sim.saveState(S)); // it reloaded
    const n = S.n, moves = [], haunts = [], cmds = [];
    for (const id of sim.activeIds(S)) {
      const p = S.players.find((q) => q.id === id), m = sim.cleanMove(S, { x: num(p.x - 14, p.x + 14), z: num(p.z - 14, p.z + 14), hull: num(-400, 400) }, id);
      if (S.crates.length && R() < 0.4) { const c = pick(S.crates).id; if (sim.canReach(S, id, c)) { sim.grabCrate(S, id, c); sim.grabCrate(M, id, c); } }
      if (m && R() < 0.8) moves.push(m);
    }
    for (const p of S.players) { const h = R() < 0.6 && sim.cleanHaunt(S, { k: pick([...Object.keys(HAUNTS), 'toString', '']), to: pick(S.players).id }, p.id); if (h) haunts.push(h); }
    const wire = (x) => JSON.parse(JSON.stringify(x)); // exactly what the others receive
    sim.applyMoves(S, moves, haunts); sim.applyMoves(M, wire(moves), wire(haunts)); S.events.length = M.events.length = 0; same('after driving');
    for (const id of sim.activeIds(S)) { const p = S.players.find((q) => q.id === id), c = sim.cleanCommand(S, { w: R() < 0.85 && p.hand.length ? pick(p.hand) : pick(['snowball', 'nonsense', '__proto__', 7]), yaw: num(-720, 720), pitch: num(-20, 120), power: num(-10, 130) }, id); if (c && R() < 0.95) { cmds.push(c); used[c.w] = (used[c.w] || 0) + 1; } }
    const joins = S.players.length < sim.MAX_PLAYERS && R() < 0.05 ? [people(20 + S.players.length)] : [];
    const t = sim.runRound(S, cmds, joins); sim.runRound(M, wire(cmds), wire(joins)); same('after firing');
    longest = Math.max(longest, t / Math.max(1, cmds.length)); volleys++;
    if (S.n === n && !S.over) problems.push('the match does not move on');
  }
  if (!S.over && !problems.length) problems.push('the match never ends');
  if (S.over) { sim.winner(S); sim.standings(S); }
  return { seed, print, volleys, longest: Math.round(longest), problems, used, mode: S.cfg.mode };
}
