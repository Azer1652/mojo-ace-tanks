// Builds everything every game has to show, one after another. For the check page, which runs this inside the game's own page:
// if a phone cannot manage it, better to find out before the evening starts.
import { GAMES } from './games.js';
import { MAPS, createMatch } from './sim.js';
import { TRACKS, getTrack, spot } from './race/track.js';
import { YARDS } from './rally/sim.js';
import { HOLES, hole } from './golf/courses.js';
import { newBall, CUP } from './golf/sim.js';
import { MEN } from './box/men.js';
import { newFight } from './box/sim.js';
import { CELL } from './yule/level.js';
import { level, ORDER } from './yule/levels.js';
import { floorAt } from './yule/world.js';
import { newToys } from './yule/foes.js';
import { GOODS, ORDER as ARMS } from './yule/arms.js';
import { launch, step } from './curl/sim.js';
import { newMatch } from './curl/score.js';
import { LAKES, lake, places, newRunner, WHOLE } from './ice/sim.js';
import { GIFTS } from './ice/host.js';
import { street, along, airAt, landing, newSleigh, DROP } from './drop/sim.js';
import * as hill from './sled/sim.js';
import * as baubles from './bomb/sim.js';
import { wish as elf, memory as brain, SKILL } from './bomb/bot.js';
import { KINDS, wake } from './stack/sim.js';
import { newMatch as newTower, serve } from './stack/score.js';
import { UP, SNOW, lay, newMan, launch as toss, trace } from './snow/sim.js';
import { newMatch as newSnow } from './snow/score.js';
import { layFort, wallFor, foesFor, newFoe, resting, attack } from './snow/fort.js';
import { newFort } from './snow/siege.js';

const $ = (id) => document.getElementById(id), breathe = () => new Promise((r) => setTimeout(r, 0));
const who = [0, 1, 2, 3].map((k) => ({ id: 'p' + k, name: 'Elf ' + (k + 1), color: k, hat: k * 2 + 1, team: 0, bot: 'normal' }));
/** Every world of every game: [game, name, build and draw it]. */
function worlds() {
  const view = (kind) => new GAMES[kind].View($('view'), $('tags')), out = [];
  { const v = view('tanks'); for (const map of Object.keys(MAPS)) out.push(['Tanks', MAPS[map], () => { v.load(createMatch({ mode: 'party', map, seed: 7, rounds: 8, roster: who })); v.update(0.02); }]); }
  for (const kind of ['race', 'kart', 'rally']) { const v = view(kind); for (const track of Object.keys(kind === 'rally' ? YARDS : TRACKS)) out.push([GAMES[kind].name, getTrack(track).name, () => {
    v.built = null; v.build({ track, players: who }); const t = getTrack(track); who.forEach((_, i) => { const p = spot(t, 10 + i * 6, i % 2 ? 2 : -2); v.put(i, { x: p.x, y: p.y, z: p.z, h: p.h, s: 10 + i * 6, v: 12, steer: 0, up: 0, bits: 0 }, 0.02); }); v.update(0.02, 0, 'chase', 1); }]); }
  { const v = view('golf'); for (const { id } of HOLES) out.push([GAMES.golf.name, id, () => { const C = hole(id); v.setHole(C, who, false); v.frame(0.02, { balls: new Map(who.map((p) => [p.id, newBall(C)])), tick: 0, turn: who[0].id, watch: null, aim: null, trail: null, whole: false, tour: false, cup: CUP }); }]); }
  { const v = view('box'), men = Object.keys(MEN); men.forEach((man, k) => out.push([GAMES.box.name, MEN[man].name, () => { // each of them, and how they go down
    const F = newFight(1, 7, [{}, {}], true), see = () => v.frame(0.02, { F, tick: 0, enter: 1, throws: [] }); v.portrait(man, k); v.fight([{ man, color: k }, { man: men[(k + 1) % men.length], color: (k + 1) % 8 }], who.map((p, i) => ({ ...p, man: men[(k + 2 + i) % men.length] }))); v.layout([{ x: 0, y: 0, w: innerWidth, h: innerHeight, side: 1 }]); see(); v.over({ w: 1, how: 'ko' }); see(); }])); }
  { const v = view('yule'); for (const id of ORDER) { const L = level(id), at = (x, y) => Math.floor(y / CELL) * L.w + Math.floor(x / CELL); [L.starts[0], ...L.checks.map((c) => [c.x, c.y])].forEach(([x, y], k) => out.push([GAMES.yule.name, `${L.name}, ${L.parts[L.part[at(x, y)]].name}`, () => { // a look round from every checkpoint, with all the toys awake
    v.enter(); v.level(L); v.heroes(who.map((p) => ({ color: 0x3aa0e0, hat: p.hat, name: p.name }))); v.layout({ x: 0, y: 0, w: innerWidth, h: innerHeight }); const W = newToys(L, 4, 'wild'), man = { x: x + 1, y, z: 0, a: 0, walked: 0 }; for (const f of W.foes) { f.act = 'walk'; f.walked = 0; }
    for (let n = 0; n < 4; n++) { const a = (n * Math.PI) / 2; v.shoot('cane'); v.bang('fire', x + Math.cos(a) * 3, y + Math.sin(a) * 3, 1, 2); v.paper(x, y, 1, 20, 3); v.bolt({ x, y, z: 1 }, { x: x + Math.cos(a) * 5, y: y + Math.sin(a) * 5, z: 1 }); v.frame(0.2, { eye: { x, y, z: 1.3 + floorAt(L, x, y), a, p: 0 }, me: 0, arm: ARMS[(n + k) % ARMS.length], hand: true, sway: 0, foes: W.foes, men: [man, man], shots: [], lobs: [], things: L.things.filter((t) => GOODS[t.kind]).map((t) => ({ kind: t.kind, x: t.x, y: t.y, z: 0 })), open: new Set(), done: [] }); } v.leave(); }])); } }
  { const v = view('curl'); for (const id of [0, 1, 2]) out.push([GAMES.curl.name, `Rink ${id + 1}`, () => { // each kind of light, everybody's stone and scarf, before a throw, on the way and at the rings
    const S = { ...newMatch(who, { sides: id !== 1, ends: 3 }), id, k: 4, order: who.map((p) => p.id) }, stones = who.map((p, n) => ({ n, id: p.id, t: S.players[n].t, x: n - 1.5, z: n % 2 })), g = { S, L: null, part: 0, stones, up: S.players[0], aim: null, ghost: null, bend: 1, level: 0, who: [], whole: false, counts: stones.slice(0, 1) }; v.made = null; v.setRink(S, false); v.tour = 1;
    v.frame(0.02, g); v.frame(0.02, { ...g, aim: { yaw: 0.05, pull: 0.5, w: 1 } }); const L = launch(stones, { n: 4, id: who[0].id, t: S.players[0].t, vx: 0, vz: 7.4, w: 1, tick: 0 }); v.released(S.players[0]); for (let k = 0; k < 300; k++) { step(L, 3); if (k % 60 === 59) v.frame(0.05, { ...g, L, up: null, stones: L.stones, level: 3, who: [who[2].id], ghost: { x: 0, z: 0, out: 0 } }); } v.hitAt(0, 0, 3); v.gone(4, 1); v.cheer(0, 0); v.frame(0.05, { ...g, up: null, whole: true }); }]); }
  { const v = view('ice'); Object.keys(LAKES).forEach((key, id) => out.push([GAMES.ice.name, LAKES[key].name, () => { // every lake: whole, breaking, with presents, somebody in the water, from close by and from above
    const L = lake(key, 4), S = { id, r: 0, n: 't' + id, lake: key, on: [0, 1, 2, 3], players: who }, at = places(L, 4), men = at.map((t) => ({ ...newRunner(L, t), off: 0 })), gone = L.tiles.map((_, i) => (i % 3 ? WHOLE : 40 + (i % 60))), g = { S, tick: 0, gone, men, watch: 0, gifts: GIFTS.map((kind, k) => ({ id: k, kind, tile: L.near[at[k]][0], till: 1e6 })), balls: [], lead: 1, crowd: false };
    v.setLake(S, [0]); v.rise = 9; v.frame(0.02, g); men[2].wet = 30; men[1].on = false; men[1].y += 1; v.splash(2, true); v.thrown(2, at[3], 30); v.got('frost', 0, 6, 0); v.frame(0.05, { ...g, tick: 50, balls: [{ i: 2, tile: at[3], at: 30 }] }); v.frame(0.05, { ...g, tick: 70, watch: -1, crowd: true }); v.cheer(0); v.frame(0.05, { ...g, tick: 130, watch: -1 }); }])); }
  { const v = view('drop'); [0, 1, 2].forEach((r) => out.push([GAMES.drop.name, `Flight ${r + 1}`, () => { // the whole street in each light, everything that can fly past, a hit, a miss, a bump and a freeze
    const M = { id: 7, seed: 7 + r, r, h: 0, n: 't' + r, air: 2, on: [0, 1, 2, 3], groups: [[0, 1, 2, 3]], players: who }, st = street(M.seed, r, 2), g = { S: M, st, tick: 0, men: [], own: [0], falls: [], took: [], guides: [0], lead: 1, end: 0, closed: false, hold: false }, see = (tick) => { g.tick = tick; g.men = who.map((_, i) => ({ x: i, y: 7 + i * 2, wx: along(st, tick) + i, vy: 0, dizzy: i === 3, sack: 3, arm: 0, safe: false, own: !i, row: i * 2, cold: i === 2 })); v.frame(0.03, g); };
    v.made = null; v.setStreet(M, st, [0]); see(1); for (const a of st.air) see(Math.round((a.x / st.V) * 60)); for (const p of st.pots.filter((q, k) => k % 6 === 0 || q.k === 'gold' || q.k === 'coal').slice(0, 9)) { const f = { i: 0, e: [DROP, 5, p.x, p.y + 3], own: true, now: 9 }; f.l = { k: 'in', p: p.i, x: p.x, y: p.y, t: 40, high: 3 }; g.falls = [f]; see(Math.round(((p.x - 4) / st.V) * 60)); v.land(f, { pts: 10, n: 3, x: 2 }, p); g.falls = []; see(g.tick + 2); }
    for (const l of [{ k: 'roof' }, { k: 'snow' }, { k: 'head', f: 0 }]) v.land({ i: 1, e: [DROP, 5, 0, 9], own: false, l: { x: along(st, g.tick), y: 2, t: 5, ...l } }, { pts: 0 }, null); for (const t of st.treats) v.pop(t, 0); v.bump(0, { k: 'cloud', x: 0, y: 9, a: 0 }); v.freeze(0); v.letGo(0); v.skid(0); v.cheer(0); see(g.tick + 2);
  }])); void airAt; void landing; void newSleigh; }

  { const v = view('bomb'), B = baubles; Object.keys(B.BOARDS).forEach((key, id) => out.push([GAMES.bomb.name, B.BOARDS[key].name, () => { // every board, while four elves play on it: with every present that can be found, fire, a giant bauble, somebody who sits on the edge, and snow that falls
    const n = 4 + id, crowd = Array.from({ length: n }, (_, i) => ({ ...who[i % 4], id: 'p' + i, color: i, hat: i })), L = B.board(key, n, 3, 14), spots = B.places(L, n), S = { id, r: 0, n: 't' + id, on: crowd.map((_, i) => i), players: crowd, spots }, st = B.newRound(spots, L, crowd), men = crowd.map(() => ({ assist: false, boost: 0 })), minds = men.map(brain), rnd = B.dice(9), hot = new Float32Array(200);
    const see = (o) => v.frame(0.05, { S, L, st, hot, tick: st.t, time: st.t, men: st.s.map((p, i) => ({ i, x: p.x, z: p.z, d: p.d, dir: p.m, hop: p.hop, inv: p.inv, jam: p.jam, fell: p.fell })), bombs: st.b.map((b) => ({ ...b, age: 9 })), balls: [{ at: st.t - 20, i: 0, c: B.cell(L, spots[1]) }], over: 70, lead: 1, crowd: false, pads: 0, closed: false, ...o });
    v.setTop(S, [0], L); v.rise = 9; see(); st.s.forEach((p, i) => { p.more = 3; p.big = 4 + i; }); st.s[0].giant = 2; st.s[1].star = 1; st.s[2].wool = 1; let free = 0; for (let c = 0; c < L.N && free < 8; c++) if (st.c[c] === B.EMPTY && !L.pillar[c] && L.pipe[c] < 0 && !spots.some((q) => B.cell(L, q) === c)) st.c[c] = B.ITEM + free++; see();
    for (let k = 1; k < 1200; k++) { B.step(L, st, (i, t) => elf(L, st, i, minds[i], SKILL.easy, t, rnd, [], false), men, [], null); if (k % 100 === 0) { hot.fill(0); hot[B.cell(L, spots[0])] = 0.6; see({ lead: k < 200 ? 0.5 : 1 }); } }
    const c = B.cell(L, spots[0]); v.lay(0, c, 1); v.boom(c, 9, B.KINDS.GIANT, 0, true); v.box(c); v.show(c); v.burn(c); v.got(0, c, false); v.got(1, c, true); v.save(0, true); v.kick(0, c); v.land(c); v.mark(1, 1); v.plus(0, '+1', true); v.word(c, 'A GIANT bauble!'); v.say(0, '🎄'); v.out(1, true); see({ pads: 4 }); v.cheer(0); v.party(); see({ closed: true, time: st.t + 60 }); }])); }

  { const v = view('sled'); Object.keys(hill.TOPS).forEach((key, id) => out.push([GAMES.sled.name, hill.TOPS[key].name, () => { // every mountain: whole, crumbling, with presents and everything they do, somebody who falls and somebody in the cable car
    const L = hill.mountain(key, 4, 3), spots = hill.places(L, 4), S = { id, r: id % 3, n: 't' + id, on: [0, 1, 2, 3], players: who }, men = hill.newRound(spots).s.map((s, i) => ({ i, ...s, lx: 0.5, lz: 0.5 })), at = L.gifts[1] ? L.gifts[1].at + 5 : 700, b = hill.throwOver(L, 3, at - 90, 0, 16, 0, 0), g = { S, L, tick: -60, time: -60, men, got: 0, balls: [], tx: 0, tz: 0, lead: 1, watch: 0, crowd: false, slow: 0, closed: false };
    v.setTop(S, [0], L); v.rise = 9; v.frame(0.02, g); Object.assign(men[0], { heavy: 200, grip: 200, glove: 1 }); men[1].wind = 3; men[2].fell = at - 20; men[3].fell = at - 400; men[2].x = L.R + 1; v.launch(1); v.bump(0, 1, 0.9, 0, 0, true); hill.GIFTS.forEach((kind) => v.gift(kind, 0, 0, 0, true)); if (L.men.length) v.boing(0, 1, true); v.hit(1, false); v.over(2, true); v.mark(1, 1);
    for (const [more, o] of [[0, { balls: [b] }], [30, { balls: [b], watch: -1 }], [90, { watch: -1, crowd: true }], [1500, { slow: 1 }]]) v.frame(0.05, { ...g, ...o, tick: at + more, time: at + more }); v.cheer(0); v.party(); v.frame(0.05, { ...g, tick: 1600, time: 1600, closed: true }); }])); }

  { const v = view('stack'); [['at dusk', 3], ['by night', 4], ['by day', 5]].forEach(([name, id]) => out.push([GAMES.stack.name, name, () => { // one present of each kind, balloon, clouds, and the avalanche
    const M = { id, ...newTower(who, { canes: 2, secs: 0, sway: 'normal', puffs: true }, id) }; let y = 0; KINDS.forEach((K, k) => { M.T.b.push([k, k % who.length, 0, y + K.low, 1, 0]); y += K.h; }); M.players[(M.turn + 1) % who.length].out = 1; serve(M, 0);
    const L = wake(M.T, M.q, []), see = (after) => v.frame(0.02, { L, a: 1, M, tick: 60, late: [0, 0], guide: !after, after, whole: false }); v.setMatch(M); v.setRecords([[9, 5], [14, 0]]); see(null); see({ fell: true, t: 1.4 });
  }])); }
  { const v = view('snow'); [['at dusk', 'z', true], ['by night', 'x', false], ['by day', 'y', true]].forEach(([name, id, sides]) => out.push([GAMES.snow.name, name, () => { // the whole square, over a shoulder, two people on one phone, and somebody who has won
    const S = { ...newSnow(who, { sides, snowSecs: 90, bouts: 1 }, 1, false), id, phase: 'play' }, t = sides ? S.players.map((p) => p.t) : null, forts = lay(t, S.players.length), men = S.players.map((p, i) => ({ ...newMan(), k: -99, n: 0, now: i, act: i % 2 ? UP : 0, load: [null, 'ice', 'giant', 'fan'][i % 4] })), w = innerWidth, h = innerHeight;
    const F = { forts, men, sides: t, at: men.map(() => 0), sleigh: { id: 1, k: 20, dir: 1, kind: 'ice', got: false }, balls: ['snow', 'ice', 'giant', 'fan'].flatMap((kind) => toss(forts[0], 0, 0, 0.35, kind, 0.15, 0, 0, 0)), falls: [] }, eye = (i, x) => ({ i, rect: { x, y: 0, w: w / 2, h }, arc: [{ b: F.balls[0], end: trace(F, F.balls[0]) }], pack: 0.5, yaw: 0, pitch: 0.1 }), see = (k, eyes, rest) => v.frame(0.05, { k, S, F, eyes, live: !rest, rest, card: rest, gold: false });
    v.square(S, forts, F.at, men, [0, 1]); see(30, []); Object.assign(men[1], { act: SNOW, k: 35, until: 500 }); v.buried(1, 0); men[0].wall[3] = 1; v.fall(0, 3, 2, F.balls[0]); see(40, [{ ...eye(0, 0), rect: { x: 0, y: 0, w, h } }]); see(44, [eye(0, 0), eye(1, w / 2)]); v.cheer(sides ? [0] : null, who[0].id); see(50, [], true);
  }]));
    [['the wall', 'z', 1], ['the courtyard', 'x', 2], ['the giant', 'y', 3]].forEach(([name, id, stage]) => out.push([GAMES.snow.name, 'Storm the fort: ' + name, async () => { // the castle, his elves, each of his tricks, and how it ends
      const S = { ...newSnow(who, { sides: false, bouts: 1 }, 1, false), id: 'fort' + id, phase: 'play' }, n = S.players.length, forts = layFort(n), men = S.players.map((p, i) => ({ ...newMan(), k: -99, n: 0, now: i, act: i % 2 ? UP : 0 })), w = innerWidth, h = innerHeight; S.fort = { ...newFort('normal', null), stage };
      const Z = { stage, level: 'normal', wall: wallFor(stage), foes: Array.from({ length: foesFor(stage, n) }, (_, j) => ({ ...newFoe(4 + j), act: j % 2, k: -50 })), g: resting() }, F = { forts, men, sides: men.map(() => 0), at: null, sleigh: null, balls: [], falls: [], z: Z }, see = (k, won) => v.frame(0.05, { k, S, F, eyes: won === undefined ? [{ i: 0, rect: { x: 0, y: 0, w, h }, arc: null, pack: 0, yaw: 0, pitch: 0.1 }] : [], live: won === undefined, rest: won !== undefined, card: false, gold: false, left: 0.4 });
      v.square(S, forts, null, men, [0]); for (let k = 0; v.waits; k++) { if (k > 400) throw new Error('the castle does not come'); see(20); await new Promise((ok) => setTimeout(ok, 50)); }
      see(30); for (const kind of ['boulder', 'stomp', 'breath']) { Z.g = attack('normal', kind, 40, { to: [[0, 1]] }); for (const k of [Z.g.hit - 40, Z.g.hit + 4, Z.g.from + 30]) see(k); } if (stage === 3) for (const won of [true, false]) { v.castled('finish', won); for (let k = 0; k < 5; k++) see(500, won); } v.castled('fresh');
    }])); }
  return out;
}
/** tell(done, of) reports progress. Throws at the first thing that does not work, and says what. */
export async function tour(tell = () => {}) {
  const g = window.__game.game; g.frame = () => {}; for (const e of document.querySelectorAll('.screen, #tags')) e.style.display = 'none'; // the elves behind the menu take a break
  const all = worlds(); let k = 0;
  for (const [game, name, make] of all) {
    try { await make(); } catch (e) { console.error(e); throw Object.assign(new Error(`${game} (${name}) does not work in this browser: ${e.message}`), { cause: e }); }
    tell(++k, all.length); await breathe();
  }
  return all.length;
}
window.__tour = tour;
