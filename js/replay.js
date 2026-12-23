// Shot of the match. The referee scores every shot as it works out a round and
// keeps the best one, together with what is needed to play it again: the state
// before that round and everyone's commands. The simulation does the rest.
import * as sim from './sim.js';
import { WEAPONS } from './weapons.js';
import { mix } from './talk.js';

const SKILL = [1.3, 1.15, 1.05, 0.95, 0.6]; // by tier: a snowball that hits says more than an avalanche

export class Judge {
  constructor(best = null) { this.best = best; this.cur = null; }
  /** Call just before a round is worked out. */
  start(S, cmds) { this.src = { snap: sim.saveState(S), cmds }; this.cur = null; }
  /** Call after every tick, while its events are still there. */
  hear(S) {
    for (const e of S.events) {
      if (e.e === 'fire') {
        this.close();
        const p = S.players[e.i];
        // `left`, the number still waiting to fire, says which shot of the round this is.
        this.cur = { i: e.i, id: p.id, name: p.name, color: p.color, bot: !!p.bot, w: e.w, last: e.last, left: S.queue.length, dmg: 0, kos: 0, far: 0, glass: 0, hits: [], x: e.x, z: e.z };
        continue;
      }
      const c = this.cur;
      if (!c || e.o !== c.i || !(e.e === 'dmg' || e.e === 'ko') || e.i === c.i) continue;
      const p = S.players[e.i];
      if (S.cfg.teams && p.team === S.players[c.i].team) continue;
      if (e.e === 'ko') { c.kos++; continue; }
      c.dmg += e.amt + e.soak; c.glass = Math.max(c.glass, e.glass || 0);
      c.far = Math.max(c.far, Math.round(Math.sqrt((p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z))));
      if (!c.hits.includes(e.i)) c.hits.push(e.i);
    }
  }
  close() {
    const c = this.cur; this.cur = null;
    if (!c || !c.dmg) return;
    c.score = ((c.dmg + 45 * c.kos) * SKILL[Math.max(0, WEAPONS[c.w].tier)] + 22 * Math.min(2, c.glass) + 0.35 * Math.max(0, c.far - 30) + (c.last && c.kos ? 30 : 0)) * (c.bot ? 0.75 : 1);
    if (!this.best || c.score > this.best.score) this.best = { ...c, ...this.src };
  }
}

/** Winds the round forward to just before the shot. */
function cue(shot) {
  const S = sim.loadState(shot.snap);
  sim.startRound(S, shot.cmds);
  for (let k = 0; k < 60 * 200; k++) {
    S.events.length = 0;
    if (S.queue.length === shot.left + 1 && S.still >= (S.shooter < 0 ? 0 : 26)) return S;
    if (!sim.stepRound(S)) break;
  }
  return null;
}

export const SLOW = { from: 36, to: 20, speed: 0.22 }; // ticks around the big moment

/** Everything the camera needs to know beforehand. Times are ticks from the start. */
export function plan(shot) {
  const S = cue(shot), D = S && cue(shot);
  if (!D) return null;
  let t = 0, fired = -1, best = 0, key = -1, at = null, more = true;
  while (more && t < 60 * 20) {
    more = sim.stepRound(D); t++;
    let v = 0, who = -1;
    for (const e of D.events) {
      if (e.e === 'fire' && fired < 0) fired = t;
      else if (e.e === 'dmg' && e.o === shot.i && shot.hits.includes(e.i)) { v += e.amt + e.soak; who = e.i; } else if (e.e === 'ko' && e.o === shot.i && e.i !== shot.i) v += 45;
    }
    D.events.length = 0;
    if (who >= 0 && v > best) { best = v; key = t; const p = D.players[who]; at = { x: p.x, y: p.y, z: p.z }; }
    if (fired >= 0 && D.still >= 30) break;
  }
  return fired < 0 || key < 0 ? null : { S, fired, key, at, end: Math.min(t, key + 170) };
}
/** Playback speed at a tick: brisk in flight, slow motion around the hit. */
export function speed(p, t) {
  if (t < p.fired) return 0.8;
  if (t < p.key - SLOW.from) return Math.max(1, (p.key - SLOW.from - p.fired) / 190); // long flights take about three seconds
  return t < p.key + SLOW.to ? SLOW.speed : 1;
}

const QUIPS = {
  last: ['From beyond the grave!', 'Even being knocked out didn\'t stop it.'],
  glass: ['Off the glass! Who does that?', 'Geometry is a gift.', 'The globe helped.'],
  multi: ['Buy one, get one free.', 'Something for everyone.', 'Sharing is caring.'],
  overkill: ['Subtle.', 'Well, that\'s one way to do it.', 'The neighbours heard that.'],
  ko: ['Return to sender.', 'Goodnight, sweet tank.', 'Signed, sealed, delivered.', 'No pudding for you.'],
  far: ['All the way from Lapland!', 'You could see that one from space.', 'Santa needs a sleigh for that distance.'],
  hit: ['Right in the sprouts.', 'Wrapped and delivered.', 'Textbook.', 'Ho ho ouch.'],
};
/** What to say about it: { stats, quip }. */
export function caption(shot) {
  const kind = shot.last ? 'last' : shot.glass ? 'glass' : shot.hits.length > 1 ? 'multi' : WEAPONS[shot.w].tier === 4 ? 'overkill' : shot.kos ? 'ko' : shot.far >= 50 ? 'far' : 'hit';
  const stats = [`${shot.dmg} damage`];
  if (shot.kos) stats.push(shot.kos === 1 ? 'a knockout' : `${shot.kos} knockouts`);
  if (shot.far >= 25) stats.push(`from ${shot.far} m`);
  return { stats, quip: QUIPS[kind][mix(shot.dmg * 31 + shot.far) % QUIPS[kind].length] };
}
