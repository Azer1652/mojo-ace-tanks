// The rules of a fight. One tick is a sixtieth of a second. Every device works out
// the same fight from the same buttons, so only the buttons travel between phones.
//
//   quick beats strong    a jab lands before a wallop does, and stops it
//   strong beats block    a wallop goes right through a guard
//   block beats quick     a blocked jab leaves you wide open
//
// And then there are the dirty tricks, which nothing stops except the referee.
import { TRICKS, KEYS } from './tricks.js';

export const TPS = 60, BOUT = 75 * TPS, FULL = 1000, OUT = 3, CARDS = 3;
/** Everyone can see a punch coming, a third of a second before it lands: just long enough to do something about it, on any phone.
    wind: ticks before it lands. all: ticks until you can do something else. air: breath it takes. */
export const MOVES = {
  jab: { wind: 20, all: 36, air: 13, hurt: 62, stun: 13, shove: 3 },
  wallop: { wind: 48, all: 78, air: 26, hurt: 175, stun: 26, shove: 11 },
  dirty: { wind: 38, all: 58, air: 0 },
};
export const GUARD = 3; // ticks before a guard is up
const OPEN = 34, SLAP = 56, RISE = 48, COUNT = 45, REFILL = 7 * TPS, PATIENT = 12; // PATIENT: how long a button waits for its turn
const LOOKS = 6; // things a penguin can be busy with; number 6 is a fish from the crowd

export const roll = (F) => { let t = (F.rng = (F.rng + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (F, a, b) => a + Math.floor(roll(F) * (b - a + 1));
const any = (F, not) => { const l = KEYS.filter((k) => k !== not); return l[Math.floor(roll(F) * l.length)]; };

/** two: [{ boost, assist }, { ... }]. dirt: are dirty tricks allowed? */
export function newFight(id, seed, two, dirt = true) {
  const F = { id, k: 0, rng: seed | 0, left: BOUT, over: null, mid: 0, ref: { s: 'watch', t: 200, why: 0 }, dirt: dirt ? 1 : 0, men: null };
  F.men = two.map((p) => ({ hp: FULL, air: 100, act: 'idle', t: 0, stun: 0, weak: 0, hold: 0, next: '', wait: 0, downs: 0, cards: 0, meter: 0, trick: '', refill: 0, blind: 0, sneeze: 0, loaded: 0, boost: p.boost || 0, aid: p.assist ? 1 : 0, seq: 0, st: { hurt: 0, landed: 0, blocked: 0, dirty: 0, best: 0 } }));
  if (dirt) for (const f of F.men) f.trick = any(F, F.men[0].trick);
  return F;
}
export const copy = (F) => ({ ...F, ref: { ...F.ref }, over: F.over && { ...F.over }, men: F.men.map((f) => ({ ...f, st: { ...f.st } })) });

/** Does the penguin see what happens now? While he turns back he does not, so that you get a warning. */
export const sees = (F) => F.ref.s === 'watch' || F.ref.s === 'turn';
export const wind = (f) => (MOVES[f.act] ? Math.round(MOVES[f.act].wind * (f.weak ? 1.35 : 1)) : 0);
const whole = (f) => MOVES[f.act].all + wind(f) - MOVES[f.act].wind;
/** Still pulling back for something: the moment to hit them. */
export const winding = (f) => !!MOVES[f.act] && f.t < wind(f);
/** Somebody is on the floor, or only just getting up: then nobody else may do a thing. */
export const paused = (F) => F.men.some((f) => f.act === 'down' || f.act === 'rise');
const free = (f) => f.act === 'idle' || f.act === 'block';
const set = (f, act, t = 0) => { f.act = act; f.t = t; };

// ---------- buttons ----------
/** a: jab, wallop, dirty, block (hold), free (let go), tap (only to get up or to get loose). Changes F at its present tick. */
export function press(F, w, a, ev = []) {
  const f = F.men[w]; if (!f || F.over) return;
  if (a === 'free') { f.hold = 0; return; } if (a === 'block') f.hold = 1;
  if (f.act === 'down') { f.meter += [0, 8, 5.4][f.downs] * (1 + f.boost / 100) * (f.aid ? 1.3 : 1); return; }
  if (f.act === 'tied') { f.t += 13; return; }
  if (a === 'block' || a === 'tap' || paused(F)) return;
  f.next = a; f.wait = PATIENT; begin(F, w, ev);
}
/** Does what was asked for, as soon as that is possible. */
function begin(F, w, ev) {
  const f = F.men[w], a = f.next; if (!a || !free(f) || paused(F)) return;
  f.next = ''; if (a === 'dirty' && (!f.trick || !F.dirt)) return;
  const m = MOVES[a]; f.weak = f.air < m.air ? 1 : 0; f.air = Math.max(0, f.air - m.air); set(f, a); ev.push({ e: a, w, k: F.k, trick: f.trick });
}
/** Someone in the crowd joins in. a: snow0, snow1 (at whom), fish (for the penguin), tell (on whoever cheats). */
export function heckle(F, a, ev = []) {
  if (F.over) return; const r = F.ref;
  if (a === 'fish') { if (r.s === 'watch' || r.s === 'back' || r.s === 'turn') { r.s = 'turn'; r.t = 8; r.why = LOOKS; } else if (r.s === 'away') r.t = Math.max(r.t, 160); ev.push({ e: 'fish', k: F.k }); return; }
  if (a === 'tell') { if (r.s === 'away' || r.s === 'turn') { r.s = 'back'; r.t = 20; } ev.push({ e: 'tell', k: F.k }); return; }
  const w = a === 'snow1' ? 1 : 0, f = F.men[w]; ev.push({ e: 'snow', w, k: F.k }); if (paused(F) || f.act === 'trip') return;
  f.hp = Math.max(10, f.hp - 25); if (free(f) || winding(f)) { f.stun = 9; set(f, 'hurt'); } // a nuisance, never a knockout
}

// ---------- one tick ----------
export function step(F, ev = []) {
  if (F.over) return; F.k++; const [a, b] = F.men, still = paused(F);
  if (!still) F.left--; referee(F, ev); if (!still) F.mid *= 0.9985;
  for (let w = 0; w < 2; w++) alone(F, w, ev);
  if (F.over) return;
  // Both may land at the same moment, so first look, then hit.
  const lands = [a, b].map((f) => !still && !!MOVES[f.act] && f.t === wind(f));
  if (lands[0] && lands[1]) { const was = [a.act, b.act]; strike(F, 0, ev, was[1]); if (!F.over && MOVES[was[1]] && b.act !== 'down') { const now = b.act, t = b.t; b.act = was[1]; b.t = wind(b); strike(F, 1, ev, was[0]); if (b.act === was[1]) { b.act = now; b.t = t; } } } else if (lands[0]) strike(F, 0, ev); else if (lands[1]) strike(F, 1, ev);
  if (!F.over && F.left <= 0 && !paused(F)) bell(F, ev);
}
/** What happens to a fighter whatever the other one does. */
function alone(F, w, ev) {
  const f = F.men[w]; f.t++; if (F.over) return;
  if (f.act === 'down') return onFloor(F, w, ev);
  f.air = Math.min(100, f.air + (f.act === 'idle' ? 0.42 : f.act === 'block' ? 0.16 : 0.08));
  if (f.act === 'rise') { if (f.t >= RISE) { set(f, 'idle'); F.ref.s = 'watch'; F.ref.t = between(F, 90, 220); ev.push({ e: 'box', k: F.k }); } return; }
  if (paused(F)) { if (free(f) || (MOVES[f.act] && f.t >= whole(f))) f.act = 'idle'; return; }
  if (f.blind) f.blind--; if (f.sneeze) f.sneeze--;
  if (F.dirt && !f.trick && --f.refill <= 0) { f.trick = any(F, f.last); ev.push({ e: 'pocket', w, k: F.k }); }
  const ends = { hurt: 0, open: OPEN, slap: SLAP, trip: 70, tied: 110, achoo: 24 }[f.act];
  if (ends !== undefined ? f.t >= (f.act === 'hurt' ? f.stun : ends) : MOVES[f.act] && f.t >= whole(f)) set(f, 'idle');
  if (f.sneeze && free(f) && f.sneeze % 80 === 0) { set(f, 'achoo'); ev.push({ e: 'achoo', w, k: F.k }); }
  if (f.next && (begin(F, w, ev), f.next) && --f.wait <= 0) f.next = '';
  if (f.act === 'idle' && f.hold && !f.sneeze) set(f, 'block'); else if (f.act === 'block' && ((!f.hold && f.t >= 8) || f.sneeze)) set(f, 'idle');
}
function onFloor(F, w, ev) {
  const f = F.men[w]; f.meter = Math.max(0, f.meter - 0.2);
  if (f.meter >= 100) { f.hp = Math.round([0, 0.55, 0.4][f.downs] * FULL); f.air = 100; f.blind = f.sneeze = f.hold = 0; f.next = ''; set(f, 'rise'); ev.push({ e: 'rise', w, k: F.k }); return; }
  if (f.t % COUNT === 0) { const n = f.t / COUNT; ev.push({ e: 'count', w, n, k: F.k }); if (n >= 10) end(F, 1 - w, 'ko', ev); }
}
function referee(F, ev) {
  const r = F.ref; if (r.s === 'count' || --r.t > 0) return;
  if (r.s === 'watch') { r.s = 'turn'; r.t = 18; r.why = Math.floor(roll(F) * LOOKS); } else if (r.s === 'turn') { r.s = 'away'; r.t = r.why === LOOKS ? 190 : between(F, 130, 270); ev.push({ e: 'away', why: r.why, k: F.k }); } else if (r.s === 'away') { r.s = 'back'; r.t = 33; ev.push({ e: 'back', k: F.k }); } else { r.s = 'watch'; r.t = between(F, 170, 380); }
}

// ---------- hitting ----------
/** w lands whatever it is they were doing. was: what the other was doing, if they land at the very same moment. */
function strike(F, w, ev, was) {
  const f = F.men[w], o = F.men[1 - w], m = MOVES[f.act], at = was || o.act; if (f.act === 'dirty') return cheat(F, w, ev);
  if (at === 'trip' || at === 'down' || at === 'rise' || (f.blind && roll(F) < 0.5)) { ev.push({ e: 'miss', w, a: f.act, k: F.k }); return; }
  let hurt = m.hurt * (f.weak ? 0.5 : 1) * (1 + f.boost * 0.006) / (1 + o.boost * 0.008), stun = m.stun, how = f.act; const pudding = f.loaded > 0; if (pudding) { f.loaded--; hurt *= 2; }
  const up = at === 'block' && o.t >= GUARD, help = !up && o.aid && at === 'idle' && f.act === 'jab' && roll(F) < 0.45;
  if (f.act === 'jab' && !pudding && (up || help) && o.air >= 5) { o.air -= 5; o.st.blocked++; set(f, 'open'); f.next = ''; if (help) set(o, 'block', GUARD); ev.push({ e: 'blocked', w, k: F.k }); return; }
  if (up && f.act === 'wallop') { hurt *= 0.6; stun = 34; how = 'smash'; } else if (at === 'open') { hurt *= 1.8; how = 'open'; } else if (!was && (at === 'wallop' || at === 'dirty') && winding(o)) { hurt *= 1.25; how = 'counter'; }
  const side = w ? -1 : 1, ropes = F.mid * side > 78 && f.act === 'wallop'; if (ropes) hurt *= 1.2;
  F.mid = Math.max(-100, Math.min(100, F.mid + side * m.shove)); f.st.landed++;
  // Out of breath: it still hurts a little, but it stops nobody.
  if (f.weak && !pudding && !was && how !== 'open') { const act = o.act, t = o.t; land(F, w, Math.round(hurt), 0, { e: 'hit', a: f.act, how: 'weak', ropes, pudding, weak: 1 }, ev); if (o.act === 'hurt') { o.act = act; o.t = t; } return; }
  land(F, w, Math.round(hurt), stun, { e: 'hit', a: f.act, how, ropes, pudding, weak: f.weak }, ev);
}
/** A dirty trick, if the penguin is not looking. */
function cheat(F, w, ev) {
  const f = F.men[w], o = F.men[1 - w], id = f.trick, T = TRICKS[id]; if (!T) return; if (o.act === 'trip' || o.act === 'rise') { ev.push({ e: 'miss', w, a: 'dirty', k: F.k }); return; }
  f.trick = ''; f.last = id; f.refill = REFILL;
  if (sees(F)) {
    f.cards++; F.ref.s = 'watch'; F.ref.t = between(F, 120, 200); ev.push({ e: 'caught', w, trick: id, n: f.cards, k: F.k });
    if (f.cards >= CARDS) return end(F, 1 - w, 'cards', ev);
    f.hp = Math.max(10, f.hp - 90); set(f, 'slap'); f.next = ''; return; // a slap with a herring
  }
  f.st.dirty++; if (T.loaded) { f.loaded = T.loaded; ev.push({ e: 'trick', w, trick: id, k: F.k }); return; }
  if (T.blind) o.blind = T.blind; if (T.sneeze) o.sneeze = T.sneeze;
  land(F, w, Math.round((T.hurt * (1 + f.boost * 0.006)) / (1 + o.boost * 0.008)), T.stun || 16, { e: 'trick', trick: id, act: T.act }, ev);
}
function land(F, w, hurt, stun, what, ev) {
  const f = F.men[w], o = F.men[1 - w]; f.st.hurt += Math.min(hurt, o.hp); f.st.best = Math.max(f.st.best, hurt); o.hp -= hurt; o.next = '';
  ev.push({ ...what, w, hurt, k: F.k });
  if (o.hp > 0) { set(o, what.act || 'hurt'); o.stun = stun; return; }
  o.hp = 0; o.downs++; o.meter = 0; set(o, 'down'); ev.push({ e: 'down', w: 1 - w, n: o.downs, k: F.k });
  if (o.downs >= OUT) return end(F, w, 'ko', ev);
  F.ref.s = 'count'; F.ref.t = 0; if (!MOVES[f.act]) set(f, 'idle'); f.next = '';
}
function bell(F, ev) {
  const [a, b] = F.men, by = a.downs !== b.downs ? b.downs - a.downs : a.hp !== b.hp ? a.hp - b.hp : a.st.landed !== b.st.landed ? a.st.landed - b.st.landed : roll(F) - 0.5;
  end(F, by > 0 ? 0 : 1, 'bell', ev);
}
function end(F, w, how, ev) { F.over = { w, how, k: F.k }; ev.push({ e: 'end', w, how, k: F.k }); }

// ---------- buttons that were pressed at a certain moment ----------
/** Runs F up to tick `to`. q: [[tick, who, what, number], ...] in order; who is -1 for the crowd. Takes out what has been done. */
export function run(F, to, q, ev = []) {
  while (!F.over) {
    while (q.length && q[0][0] <= F.k) { const [, w, a, n] = q.shift(); if (w < 0) heckle(F, a, ev); else { press(F, w, a, ev); F.men[w].seq = Math.max(F.men[w].seq, n || 0); } }
    if (F.k >= to) break; step(F, ev);
  }
  return ev;
}
