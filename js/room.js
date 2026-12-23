// A room full of people: who is here, on which connection, with what settings,
// and the Family Cup. Exactly one device runs this. It knows nothing about any
// game's rules: each game has a referee (a Room of its own kind) that adds them.
import { PROTOCOL } from './config.js';
import { newCup, award } from './cup.js';

const BOT_NAMES = ['Tinsel', 'Nutmeg', 'Jingle', 'Pudding', 'Rudolf', 'Frosty', 'Sprout', 'Marzipan'];
export const MAX_PLAYERS = 8;
export const BOOSTS = [0, 30, 60, 100]; // handicaps; each game decides what they do
export const BOT_LEVELS = { easy: 'Sleepy', normal: 'Jolly', hard: 'Sharp' };

/** Extras such as elves, the replay and the cup may fail. The match goes on without them. */
export function steady(fn, plan) { try { return fn(); } catch (e) { console.error(e); return plan && plan(); } }

export class Room {
  // Every referee has: kind (its name in games.js), least (players needed), defaults (its settings),
  // and beat (ms between ticks). It adds start(), tick() and the hooks marked "game:" below.
  static kind = ''; static least = 2; static defaults = {}; static beat = 200;

  /** deliver(msg) hands a message to this device's own screen; net may be null.
      local: () => the players sharing this phone, when there is no net. solo: only one, against elves.
      cup: one to carry on with. keepCup(cup) stores it. demo: nobody is watching closely.
      crowd: everyone in the room, handed over by the referee of another game. */
  constructor({ net, room, token, local, solo, deliver, settings, saved, cup, keepCup, demo, crowd }) {
    const me = this.constructor;
    this.net = net; this.local = local; this.solo = !!solo; this.room = room || ''; this.token = token || ''; this.deliver = deliver; this.demo = !!demo;
    this.set = { cup: 0, ...me.defaults, ...settings, game: me.kind };
    this.roster = []; this.links = new Map(); // link -> player id
    this.phase = 'lobby';
    this.past = new Map(); // id -> team and boost of someone who left the lobby; they may be back in a moment
    if (crowd) Object.assign(this, crowd);
    this.cup = cup || null; this.keepCup = keepCup || (() => {});
    if (cup && !saved) this.set.cup = cup.paused ? 0 : cup.of;
    this.setUp();
    if (saved) {
      this.set = saved.set; this.roster = saved.roster.map((r) => ({ ...r, on: !!(r.bot || r.local), left: Date.now() + 8000 })); // finding the way back takes a while
      if (saved.snap) this.restore(saved);
    }
    this.timer = setInterval(() => this.tick(), me.beat);
  }
  /** Leaves the room to the referee of another game: the arguments for its constructor. */
  handOver() {
    clearInterval(this.timer);
    const { net, room, token, local, solo, deliver, set, cup, keepCup, roster, links, past } = this;
    return { net, room, token, local, solo, deliver, settings: set, cup, keepCup, crowd: { roster, links, past } };
  }

  // game: a clean slate; one match put back as it was; what restore needs, or null in the lobby.
  setUp() {}
  restore() {}
  keeps() { return null; }
  // game: tell a phone everything about this moment; someone new arrived during a match; a message from a player.
  catchUp() {}
  late() {}
  hear() {}
  tick() {}

  send(m) { this.deliver(m); if (this.net) this.net.broadcast(m); }
  /** For things that go stale at once, such as positions: fast, but some never arrive. */
  cast(m, except) { if (this.net) this.net.broadcast(m, except, true); }
  lobby() { this.send(this.lobbyMsg()); this.save(); }
  lobbyMsg() { return { t: 'lobby', room: this.room, roster: this.roster, set: this.set, playing: this.phase !== 'lobby', cup: this.cup && (this.set.cup || (this.cup.played && !this.cup.done)) ? { ...this.cup, paused: !this.set.cup } : null }; }

  // ---------- roster ----------
  add(p) {
    const taken = new Set(this.roster.map((r) => r.color));
    let color = p.color;
    if (taken.has(color)) for (color = 0; taken.has(color) && color < 7; color++);
    const count = [0, 0];
    for (const r of this.roster) count[r.team]++;
    const r = {
      id: p.id, name: String(p.name || 'Player').slice(0, 14), color: color | 0, hat: p.hat | 0, assist: !!p.assist,
      team: count[1] < count[0] ? 1 : 0, bot: p.bot || null, boost: 0, local: !!p.local, on: true,
    };
    const was = !p.bot && this.past.get(p.id);
    if (was) Object.assign(r, was);
    this.roster.push(r);
    return r;
  }
  addBot(level = 'normal') {
    if (this.roster.length >= MAX_PLAYERS) return;
    const used = new Set(this.roster.map((r) => r.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || 'Elf';
    this.add({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name, color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), bot: level });
    this.lobby();
  }
  remove(id) {
    this.roster = this.roster.filter((r) => r.id !== id);
    for (const [l, pid] of this.links) if (pid === id) { l.send({ t: 'no', why: 'The host removed you from the game.' }); this.links.delete(l); }
    this.lobby();
  }
  setTeam(id) { const r = this.roster.find((q) => q.id === id); if (r) r.team = 1 - r.team; this.lobby(); }
  /** Steps through the handicaps. */
  setBoost(id) { const r = this.roster.find((q) => q.id === id), k = BOOSTS; if (r) r.boost = k[(k.indexOf(r.boost) + 1) % k.length]; this.lobby(); }
  setBot(id, level) { const r = this.roster.find((q) => q.id === id); if (r && r.bot) r.bot = level; this.lobby(); }
  change(set) {
    Object.assign(this.set, set);
    // Switching the cup off only pauses it: the points stay.
    const c = this.cup;
    if ('cup' in set && c && !c.done) { if (set.cup > c.played) c.of = set.cup; c.paused = !set.cup; this.keepCup(c); }
    this.lobby();
  }
  dropCup() { this.cup = null; this.keepCup(null); this.lobby(); }

  // ---------- network ----------
  onMsg(m, link) {
    if (m.t === 'hello') return this.hello(m, link);
    const id = this.links.get(link);
    if (!id) return;
    if (m.t === 'sync') { if (this.phase !== 'lobby') this.catchUp(link); } else this.fromPlayer(id, m, link);
  }
  hello(m, link) {
    if (m.v !== PROTOCOL) return link.send({ t: 'no', why: 'Your game is a different version from the host\'s. Refresh the page and join again.' });
    const id = String(m.id || '').slice(0, 40);
    if (!id) return;
    let r = this.roster.find((q) => q.id === id);
    if (r) {
      for (const [l, pid] of this.links) if (pid === id && l !== link) this.links.delete(l);
      r.on = true; r.assist = !!m.assist;
      if (this.phase === 'lobby') { r.name = String(m.name || r.name).slice(0, 14); r.hat = m.hat | 0; if (!this.roster.some((q) => q !== r && q.color === m.color)) r.color = m.color | 0; }
    } else {
      if (this.roster.length >= MAX_PLAYERS) {
        const spare = this.roster.findIndex((q) => q.bot);
        if (!/^(lobby|over)$/.test(this.phase) || spare < 0) return link.send({ t: 'no', why: `This game is full (${MAX_PLAYERS} players).${spare < 0 ? '' : ' You can take an elf\'s place as soon as this match is over.'}` });
        this.roster.splice(spare, 1); // people take a bot's seat, but not in the middle of a match
      }
      r = this.add({ id, name: m.name, color: m.color, hat: m.hat, assist: m.assist });
      if (this.phase !== 'lobby') this.late(r);
    }
    this.links.set(link, id);
    this.lobby();
    if (this.phase !== 'lobby') this.catchUp(link);
  }
  onLeave(link) {
    const id = this.links.get(link);
    this.links.delete(link);
    const r = this.roster.find((q) => q.id === id);
    if (!r) return;
    r.on = false; r.left = Date.now();
    if (this.phase === 'lobby') this.drop();
    this.lobby();
  }
  /** Takes everyone who is away off the list, but remembers how they were set up. */
  drop() { for (const r of this.roster) if (!r.on) this.past.set(r.id, { team: r.team, boost: r.boost }); this.roster = this.roster.filter((r) => r.on); }
  /** A message from a player, whether over the network or on this device. */
  fromPlayer(id, m, link) { if (m.t === 'emote') this.send({ t: 'emote', id, k: m.k | 0 }); else this.hear(id, m, link); }

  // ---------- from match to match ----------
  /** A cup starts with its first match. */
  openCup() { if (this.set.cup && (!this.cup || this.cup.done)) this.cup = newCup(this.set.cup); }
  /** A match is over: count it, then tell everyone. `result` is described in cup.js. */
  settle(result) {
    if (this.set.cup) steady(() => { this.cup = award(this.cup || newCup(this.set.cup), result); this.keepCup(this.cup); });
    this.lobby();
  }
  toLobby() {
    this.phase = 'lobby'; this.setUp();
    this.drop();
    this.lobby();
  }
  save() {
    if (!this.net && !this.local) return;
    try {
      const kept = this.keeps(); if (this.solo && (!kept || this.phase === 'over')) { localStorage.removeItem('mat-one'); return; } // practice that is over is over
      localStorage.setItem(this.net ? 'mat-host' : 'mat-one', JSON.stringify({ ...(this.net ? {} : { local: this.local(), solo: this.solo }), v: PROTOCOL, at: Date.now(), room: this.room, token: this.token, set: this.set, roster: this.roster, ...(kept || { snap: null }) }));
    } catch { /* storage full or blocked: only costs reload recovery */ }
  }
  /** The saved match stays: leaving by accident must not end everyone's game. */
  close() { clearInterval(this.timer); if (this.net) this.net.close(); }
}

/** A recent game this device was running before a reload: a hosted one, or one on this phone alone. */
export function savedGame(one) {
  try {
    const s = JSON.parse(localStorage.getItem(one ? 'mat-one' : 'mat-host'));
    return s && s.v === PROTOCOL && Date.now() - s.at < 3 * 3600e3 && s.roster.length ? s : null;
  } catch { return null; }
}
