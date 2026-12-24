// One device's side of a tank battle: touch controls, aiming, HUD and playback.
import * as sim from './sim.js';
import { HAUNTS, SCENE, scenes } from './ghosts.js';
import { Talk, line } from './talk.js';
import { Replay, Podium } from './cinema.js';
import { TWISTS, JOKES, CRACKER } from './twists.js';
import { WEAPONS } from './weapons.js';
import { COLORS, css } from './models.js';
import { sfx, buzz, drone } from './audio.js';
import { drawSlice, pullLength, relative } from './slice.js';
import { Guide } from './guide.js';
import { Play, $, el, clamp, EMOTES } from './play.js';

const DRIVE = 7.5;
const wrap = (d) => d - Math.round(d / 360) * 360;
const EYE = { off: 20, tilt: 30 }; // default camera: raised and a little to one side, so an arc looks like an arc

export class Game extends Play {
  constructor(view, send, on) {
    super(view, send, on);
    Object.assign(this, { S: null, phase: 'none', live: {}, locked: new Set(), mem: {}, joy: [0, 0], keys: new Set(), cur: null, wide: false, demo: true, eye: { ...EYE, yaw: 0 }, pad: { span: 0 }, ear: new Talk(), scenes: [], spook: new Map(), ghostsAsked: new Set(), haunter: null, picking: null, shot: null });
    this.guide = new Guide(() => { sfx.lock(); buzz(25); }, () => this.measure());
    this.bindControls();
  }

  /** Nothing here may stir while another game has the screen. */
  leave() { if (this.film) this.film.stop(true); this.closeCracker(); this.guide.stop(); $('pass').hidden = $('controls').hidden = $('ghost').hidden = $('stage').hidden = $('status').hidden = true; document.body.classList.remove('aiming', 'haunting'); this.demo = true; this.phase = 'none'; super.leave(); }
  speaker() { return this.cur ? this.cur.id : super.speaker(); }

  // ---------- messages from the host ----------
  handle(m) {
    switch (m.t) {
      case 'start': case 'snap': this.begin(sim.loadState(m.snap), m.t === 'start'); break;
      case 'stage':
        if (!this.S) return;
        this.pending = { ...m, until: m.secs ? performance.now() + m.left * 1000 : 0 };
        if (this.phase !== 'resolve') this.startStage();
        break;
      case 'grab':
        if (!this.S) return;
        this.grabs.push(m); if (this.phase !== 'resolve') this.openGifts();
        break;
      case 'moved':
        if (!this.S) return;
        while (this.phase === 'resolve') this.tickRound(); // this phone fell behind: catch up
        this.openGifts();
        if (m.n !== this.S.n || this.S.stage !== 'move') return this.on.sync();
        this.parked(m.moves, m.haunts || []);
        break;
      case 'round':
        if (!this.S) return;
        if (this.phase === 'resolve' || m.n !== this.S.n || this.S.stage !== 'aim') return this.on.sync();
        this.pending = null; this.startResolve(m);
        break;
      case 'locked': if (this.S && m.n === this.S.n) { const more = m.ids.length > this.locked.size; this.locked = new Set(m.ids); if (more && !this.demo) sfx.tap(); this.chips(); this.status(); } break;
      case 'live': if (this.S && m.n === this.S.n && m.stage === this.S.stage && m.a && !this.seats.has(m.id)) this.live[m.id] = { ...this.live[m.id], ...m.a }; break;
      case 'shot': this.shot = m.shot; break;
      case 'emote': if (this.S) sfx.bloop(); if (this.S) this.view.say(this.S.players.findIndex((p) => p.id === m.id), EMOTES[m.k] || ''); break;
    }
  }
  begin(S, fresh) {
    if (this.film) this.film.stop(true);
    this.shot = null;
    this.closeCracker();
    this.S = S; this.phase = 'wait'; this.live = {}; this.locked.clear(); this.pending = null; this.cur = null; this.passed = -1; this.hold = null; this.me = -1; this.grabs = []; this.asked = new Set();
    if (fresh) this.mem = {};
    this.ear = new Talk(); this.scenes = []; this.spook.clear(); this.ghostsAsked.clear(); this.haunter = this.picking = null; this.view.hush();
    this.view.load(S, this.seats); this.view.orbit.zoom = 1;
    this.wide = false; this.show(null); this.chips(); this.wind(); this.status();
    if (fresh && !this.demo) this.banner(sim.MAPS[S.cfg.map], (this.note ? this.note + '\n' : '') + { party: `${S.cfg.rounds} rounds. Most points wins.`, last: 'Last tank standing wins.', royale: 'The ground breaks off every round. Last tank standing wins.' }[S.cfg.mode]);
    if (S.over) this.finish();
  }

  // ---------- aiming ----------
  startStage() {
    const m = this.pending; this.pending = null;
    // This phone fell behind the others: skip to the part that matters.
    if (this.closeCracker()) { const T = TWISTS[this.S.twist]; if (T) this.banner(T.name, T.desc); }
    this.openGifts(); this.asked = new Set();
    if (m.n !== this.S.n || m.stage !== this.S.stage) return this.on.sync();
    this.stage = m.stage; this.phase = 'wait'; this.locked = new Set(m.ids); this.until = m.until; this.secs = m.secs; this.wide = false; $('b-view').classList.remove('on'); this.cur = null; this.lastTick = 99; this.hold = null;
    if (m.stage === 'move') this.live = {};
    this.haunter = null; while (this.scenes.length) this.scene(this.scenes.shift(), true);
    this.chips(); this.wind();
    // On a shared phone, the ghosts get it first, once a round.
    if (m.stage !== 'move' || this.seats.size < 2 || !this.myTurn().length || !this.askGhost()) this.nextSeat();
  }
  myTurn() { return sim.activeIds(this.S).filter((id) => this.seats.has(id) && !this.locked.has(id)); }
  nextSeat() {
    const mine = this.myTurn();
    if (!mine.length) { this.show(null); this.status(); return; }
    // On a shared phone, hand it over once per turn rather than once per stage.
    if (this.seats.size > 1 && this.passed !== this.S.n) { this.show(null); this.askPass(mine[0]); return; }
    this.takeSeat(mine[0]);
  }
  /** Hands a shared phone to the next ghost who has not chosen yet. */
  askGhost() {
    const S = this.S, g = S.players.find((p) => this.seats.has(p.id) && sim.isGhost(S, p) && p.haunted !== S.round && !this.spook.has(p.id) && !this.ghostsAsked.has(p.id + S.round));
    this.haunter = null;
    if (!g) return false;
    this.ghostsAsked.add(g.id + S.round); this.show(null); this.status();
    this.veil(g, `${g.name} 👻`, () => { this.haunter = g.id; this.picking = null; this.status(); });
    return true;
  }
  /** Gifts someone just drove past, in the order the host announced them. */
  openGifts() {
    const list = this.grabs; this.grabs = [];
    for (const g of list) if (g.n === this.S.n) sim.grabCrate(this.S, g.id, g.crate);
    if (list.length) { this.events(); this.view.syncPlayers(); }
  }
  /** Everyone has finished driving: positions are now fixed. */
  parked(moves, haunts = []) {
    $('pass').hidden = true; this.haunter = null; this.pending = null; this.phase = 'wait'; this.cur = null;
    this.me = this.S.players.findIndex((p) => this.seats.has(p.id));
    sim.applyMoves(this.S, moves, haunts);
    const deeds = this.S.events.filter((e) => e.e === 'haunt');
    for (const id in this.live) this.live[id] = { yaw: this.live[id].yaw }; // keep turrets where they were looking
    this.view.setRange(0, 0, 0); this.events(); this.chips(); this.view.syncPlayers();
    for (const d of deeds) this.spook.delete(this.S.players[d.i].id);
    this.scenes = scenes(deeds).map((list, k) => ({ at: this.view.time + SCENE.lead + k * SCENE.each, list }));
    this.status();
  }
  /** One short scene: a ghost swoops in and does its worst. `late` skips the show. */
  scene({ list }, late) {
    const S = this.S, V = this.view, [first] = list, t = first.to >= 0 ? S.players[first.to] : null;
    if (!late) this.hold = { cam: t ? { mode: 'spot', x: t.x, y: t.y + 1, z: t.z } : { mode: 'orbit', spin: 14 }, until: V.time + SCENE.each };
    list.forEach((d, k) => {
      const g = S.players[d.i], p = S.players[d.to];
      this.toast(d.k === 'wind' ? `👻 ${g.name} stirred up the wind` : d.k === 'gift' ? `👻 ${g.name} dropped a gift next to ${p.name}` : `👻 ${g.name} threw a snowball at ${p.name}`, g.color);
      if (late) return;
      if (p) V.swoop(d.i, p.x + (k % 3) * 1.6, p.y, p.z - (k % 2) * 2, SCENE.each);
      if (!k) { sfx.ghost(); this.speak(d.i, line('boo', S.n * 31 + d.i), true); }
      if (d.k === 'wind') { V.whirl(); sfx.gust(); }
      if (d.k === 'snow') {
        V.toss(p.x, p.y, p.z, SCENE.hit);
        setTimeout(() => { if (this.S !== S) return; V.splat(p.x, p.y, p.z); sfx.splat(); if (d.soak) { V.event({ e: 'dmg', i: d.to, soak: d.soak }); V.floater(d.to, d.soak, 'soak'); } if (d.amt) V.floater(d.to, d.amt, this.seats.has(p.id) ? 'ouch' : ''); if (!k) this.speak(d.to, line('pelted', S.n * 37 + d.to)); }, SCENE.hit * 1000);
      }
    });
    this.wind();
  }
  /** Puts words in a tank's mouth, and a squeaky voice behind them. */
  speak(i, text, ghost) {
    if (this.demo || !this.chatty) return;
    const p = this.S.players[i]; let h = p.color * 3; for (const c of p.name) h += c.charCodeAt(0);
    this.view.talk(i, text, ghost); sfx.talk(text, (h % 11) / 10);
  }
  /** The ghost's own controls: pick some mischief, then a victim. Never holds up the game. */
  ghosts() {
    const S = this.S, box = $('ghost'), dead = this.demo || this.film || S.over ? [] : S.players.filter((p) => this.seats.has(p.id) && sim.isGhost(S, p)), living = S.players.some((p) => this.seats.has(p.id) && p.alive);
    for (const [id, h] of this.spook) if (h.to && !S.players.some((p) => p.id === h.to && p.alive)) this.spook.delete(id);
    const g = dead.find((p) => p.id === this.haunter) || (living ? null : dead.find((p) => !this.spook.has(p.id)) || dead[0]);
    box.hidden = !g || this.phase === 'aim'; document.body.classList.toggle('haunting', !box.hidden);
    if (box.hidden) { this.ghostKey = ''; return; }
    const i = S.players.indexOf(g), set = this.spook.get(g.id), pick = !set && this.picking && this.picking.id === g.id ? this.picking.k : '';
    const who = pick ? S.players.filter((p, j) => p.alive && (!HAUNTS[pick].rivals || !S.cfg.teams || p.team !== S.players[i].team)) : [];
    const key = JSON.stringify([g.id, set, pick, who.map((p) => p.id), this.haunter]);
    if (key === this.ghostKey) return; // redrawing would swallow a tap in progress
    this.ghostKey = key;
    const btn = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = () => { sfx.tap(); fn(); this.status(); }; return b; };
    const head = el('p', '', set ? `${HAUNTS[set.k].icon} ${HAUNTS[set.k].done(set.to ? S.players.find((p) => p.id === set.to).name : '')}` : pick ? HAUNTS[pick].ask : this.seats.size > 1 ? `👻 ${g.name}, haunt someone!` : '👻 You\'re a ghost. Haunt someone!'), row = el('div', pick ? 'who' : 'what');
    if (set) { head.append(el('small', '', 'It happens when everyone has parked.')); row.append(btn('plain', 'Change my mind', () => { this.spook.delete(g.id); this.picking = null; })); }
    else if (pick) row.append(...who.map((p) => { const b = btn('', p.name, () => this.haunt(g, pick, p.id)); b.style.setProperty('--c', css(COLORS[p.color % 8].hex)); return b; }), btn('plain', 'Back', () => { this.picking = null; }));
    else {
      for (const [k, H] of Object.entries(HAUNTS)) { const b = btn('', '', () => { if (H.ask) this.picking = { id: g.id, k }; else this.haunt(g, k); }); b.append(el('span', '', H.icon), el('b', '', H.name)); row.append(b); }
      if (this.haunter) row.append(btn('plain', 'Skip', () => this.ghostDone()));
    }
    box.replaceChildren(head, row);
  }
  haunt(g, k, to) {
    this.picking = null; this.spook.set(g.id, { k, to }); this.send(g.id, { t: 'haunt', k, to }); sfx.ghost(); buzz(30);
    if (this.haunter === g.id) this.ghostDone();
  }
  /** Shared phone: on to the next ghost, or to whoever drives. */
  ghostDone() { this.haunter = this.picking = null; if (!this.askGhost()) this.nextSeat(); }
  /** Where a player's tank is right now, including moves not yet final. */
  pose(p) { const o = this.live[p.id] || {}; return { x: o.x ?? p.x, z: o.z ?? p.z, hull: o.hull ?? p.hull, yaw: o.yaw ?? p.yaw, pitch: o.pitch ?? p.pitch }; }
  askPass(id) { const p = this.S.players.find((q) => q.id === id); this.veil(p, p.name, () => { this.passed = this.S.n; this.takeSeat(id); }); }
  takeSeat(id) {
    const i = this.S.players.findIndex((p) => p.id === id), p = this.S.players[i], m = this.mem[id] || {};
    const w = m.w && p.hand.includes(m.w) ? m.w : 'snowball';
    this.cur = { id, i, x: p.x, z: p.z, hull: p.hull, fuel: sim.fuelOf(p), full: sim.fuelOf(p), yaw: m.n === this.S.n ? m.yaw : p.yaw, pitch: m.pitch || 45, power: m.power || 55, w };
    this.phase = 'aim'; this.joy = [0, 0]; this.pad.span = 0; this.linedUp = -1;
    this.eye.yaw = this.cur.yaw + (this.stage === 'aim' ? this.eye.off : 0);
    this.readyAt = performance.now() + 800;
    this.view.setGhost(this.stage === 'aim' ? m.ghost : null);
    this.show('aim'); this.hand(); this.readout(); this.status(); this.eyeButton(); this.dirty = true;
    if (this.stage === 'aim') this.recall();
    if (!this.demo) { sfx.turn(); buzz(this.stage === 'move' ? 60 : [40, 50, 40]); }
  }
  /** The rule from this round's cracker, if it is still in force. */
  rule() { const T = TWISTS[this.S.twist]; return T && !T.now ? T : null; }
  recall() { const T = this.rule(); if (T) this.toast(`${T.icon} ${T.name}: ${T.desc}`, 2); }
  /** The big button: finish driving, or fire. */
  fire() {
    // The short pause stops a double tap on DONE from also firing.
    if (this.phase !== 'aim' || performance.now() < this.readyAt) return;
    const c = this.cur, move = this.stage === 'move';
    Object.assign((this.mem[c.id] = this.mem[c.id] || {}), { n: this.S.n, yaw: c.yaw, pitch: c.pitch, power: c.power, w: c.w });
    if (move) this.hold = { cam: { mode: 'aim', x: c.x, z: c.z, yaw: c.yaw, pitch: c.pitch, eye: { ...this.eye } }, until: this.view.time + 1.4 };
    this.live[c.id] = { x: c.x, z: c.z, hull: c.hull, yaw: c.yaw, pitch: c.pitch };
    const n = this.S.n;
    this.locked.add(c.id); this.phase = 'wait'; this.cur = null;
    this.clearAim();
    this.show(null); this.chips(); this.status(); sfx.lock(); buzz(30);
    this.send(c.id, { t: 'done', n, stage: this.stage, c: move ? sim.makeMove(c.id, c) : sim.makeCommand(c.id, c) });
  }
  /** How far down the bars at the top reach, so names can stay clear of them. */
  measure() { this.view.hudBottom = Math.max(0, ...['chips', 'stage', 'g-card'].map((k) => ($(k).offsetParent ? $(k).getBoundingClientRect().bottom : 0))); }
  clearAim() { const v = this.view; v.setAim(null); v.setGhost(null); v.setRange(0, 0, 0); v.setBearing(null); v.from = null; v.lined = -1; }
  /** Turns the camera without touching the aim. */
  look(dyaw, dtilt) {
    const e = this.eye; e.yaw += dyaw; e.tilt = clamp(e.tilt + dtilt, 6, 86);
    if (this.stage === 'move' && this.cur) this.cur.yaw = (this.cur.yaw + dyaw + 720) % 360; else if (this.cur) e.off = wrap(e.yaw - this.cur.yaw);
    e.free = true; this.dirty = true; this.eyeButton();
  }
  recentre() { Object.assign(this.eye, EYE, { free: false }); this.eye.yaw = this.cur ? this.cur.yaw + (this.stage === 'aim' ? EYE.off : 0) : 0; this.view.zoom = 1; this.eyeButton(); }
  eyeButton() { $('b-eye').hidden = !(this.phase === 'aim' && !this.wide && (this.eye.free || this.view.zoom !== 1)); }
  /** While aiming, the camera holds still and the shot swings across the view.
      It only follows once the aim would leave the screen. */
  trail() {
    const e = this.eye, c = this.cur;
    if (this.stage === 'move') { e.yaw = c.yaw; return; }
    const room = Math.max(this.view.w < this.view.h ? 26 : 42, e.free ? 180 : 0), d = wrap(e.yaw - c.yaw);
    if (Math.abs(d) > room) e.yaw = c.yaw + Math.sign(d) * room;
  }
  drive(dt) {
    const c = this.cur; if (this.stage !== 'move') return;
    let [jx, jy] = this.joy;
    const K = (k) => this.keys.has(k);
    if (K('KeyW')) jy = 1; if (K('KeyS')) jy = -1; if (K('KeyA')) jx = -1; if (K('KeyD')) jx = 1;
    const mag = Math.min(1, Math.hypot(jx, jy));
    if (mag < 0.12 || c.fuel <= 0) { this.driving = false; return; }
    this.driving = true;
    const a = c.yaw + (Math.atan2(jx, jy) * 180) / Math.PI, d = DRIVE * mag * dt, S = this.S, dx = sim.dsin(a), dz = -sim.dcos(a);
    let turn = a - c.hull; turn -= Math.round(turn / 360) * 360; c.hull += clamp(turn, -400 * dt, 400 * dt);
    const x = c.x + dx * d, z = c.z + dz * d, grade = (sim.heightAt(S.H, c.x + dx * 0.8, c.z + dz * 0.8) - sim.heightAt(S.H, c.x, c.z)) / 0.8;
    if (grade > 1.25 || (Math.hypot(x, z) > sim.landLimit(S.land) && Math.hypot(x, z) > Math.hypot(c.x, c.z))) return;
    for (const p of S.players) if (p.alive && p.id !== c.id) { const o = this.pose(p), n = Math.hypot(o.x - x, o.z - z); if (n < 3.1 && n < Math.hypot(o.x - c.x, o.z - c.z)) return; }
    drone('treads', 0.4 + mag * 0.6, 0.75 + mag * 0.35);
    c.x = x; c.z = z; c.fuel = Math.max(0, c.fuel - d * (1 + Math.max(0, grade) * 0.7)); this.dirty = true;
    for (const k of S.crates) if (!this.asked.has(k.id) && Math.hypot(k.x - x, k.z - z) < sim.REACH) { this.asked.add(k.id); this.send(c.id, { t: 'grab', n: S.n, stage: 'move', crate: k.id }); }
  }
  aimBy(dyaw, dpitch, dpower = 0) {
    const c = this.cur; if (!c) return;
    c.yaw = (c.yaw + dyaw + 360) % 360; c.pitch = clamp(c.pitch + dpitch, 5, 88); c.power = clamp(c.power + dpower, 5, 100); this.trail(); this.dirty = true;
  }
  aimFrame(dt) {
    const c = this.cur, K = (k) => this.keys.has(k), s = (K('ShiftLeft') ? 8 : 45) * dt;
    if (K('ArrowLeft')) this.aimBy(-s, 0); if (K('ArrowRight')) this.aimBy(s, 0);
    if (K('ArrowUp')) this.aimBy(0, s * 0.7); if (K('ArrowDown')) this.aimBy(0, -s * 0.7);
    if (K('KeyE')) this.aimBy(0, 0, s * 0.7); if (K('KeyQ')) this.aimBy(0, 0, -s * 0.7);
    this.drive(dt);
    this.view.setRange(c.x, c.z, this.stage === 'move' ? Math.max(c.fuel, 0.4) : 0);
    if (this.dirty) {
      this.dirty = false;
      const at = { x: c.x, z: c.z, y: sim.heightAt(this.S.H, c.x, c.z) }, W = WEAPONS[c.w];
      let path = null;
      if (this.stage === 'move' || sim.onSelf(W)) this.view.setAim(null);
      else { path = sim.aimHint(this.S, at, c, c.w, this.helper.has(c.id)); this.view.setAim(path); }
      if (this.stage === 'aim') this.sight(path);
      this.readout(); if (this.stage === 'move') this.describe(); this.unsent = true;
    }
    const now = performance.now();
    if (this.unsent && now - (this.sentAt || 0) > 220) {
      this.unsent = false; this.sentAt = now;
      const a = this.stage === 'move' ? { x: c.x, z: c.z, hull: c.hull, yaw: c.yaw } : { yaw: c.yaw, pitch: c.pitch, power: c.power, w: c.w };
      this.send(c.id, { t: 'live', n: this.S.n, stage: this.stage, a });
    }
  }

  /** Everything that shows where this shot is pointing. */
  sight(path) {
    const c = this.cur, S = this.S, me = S.players[c.i], v = this.view;
    v.from = c; v.setBearing(path ? c : null);
    const tanks = []; let lined = -1, near = 1e9;
    S.players.forEach((p, i) => {
      if (!p.alive || i === c.i) return;
      tanks.push({ x: p.x, z: p.z, color: p.color, name: p.name });
      const r = relative(c, p.x, p.z);
      if (r.ahead > 2 && r.ahead < near && Math.abs(r.side) < 2 && !(S.cfg.teams && p.team === me.team)) { near = r.ahead; lined = i; }
    });
    // A tick you can feel as the aim passes over a rival.
    if (lined !== this.linedUp) { this.linedUp = lined; if (lined >= 0) { buzz(12); sfx.tick(); } }
    v.lined = lined;
    const before = this.pad.span;
    drawSlice($('slice'), { S, cur: c, path, ghost: (this.mem[c.id] || {}).ghost, tanks, view: this.pad, me: me.color });
    this.guide.place(this.pad.tip);
    if (Math.abs(this.pad.span - before) > 0.05) this.dirty = true; // still easing to a new scale
  }

  // ---------- playing back a volley ----------
  startResolve(m) {
    if (this.phase === 'aim') { const c = this.cur; this.mem[c.id] = { ...this.mem[c.id], pitch: c.pitch, power: c.power, w: c.w }; this.cur = null; }
    $('pass').hidden = true;
    this.round = m; this.phase = 'resolve'; this.acc = 0; this.follow = null; this.focus = null; this.trace = null; this.wide = false; $('b-view').classList.remove('on');
    this.clearAim(); this.show(null); this.stage = null;
    sim.startRound(this.S, m.cmds); this.live = {}; this.locked.clear(); this.chips(); this.status(); this.events();
    const mine = m.cmds.find((c) => this.seats.has(c.id));
    this.me = mine ? this.S.players.findIndex((p) => p.id === mine.id) : -1;
  }
  tickRound() {
    const S = this.S, more = sim.stepRound(S);
    this.events();
    // Follow my own first shell, and remember its path for next turn.
    if (this.me >= 0) {
      if (!this.trace) { const b = S.proj.find((q) => q.o === this.me); if (b) this.trace = { id: b.id, pts: [b.x, b.y, b.z], live: true }; }
      else if (this.trace.live) { const b = S.proj.find((q) => q.id === this.trace.id); if (!b) this.trace.live = false; else if (S.t % 4 === 0) this.trace.pts.push(b.x, b.y, b.z); }
    }
    if (more) return;
    const id = this.me >= 0 ? S.players[this.me].id : null;
    if (id && this.trace) (this.mem[id] = this.mem[id] || {}).ghost = this.trace.pts;
    sim.finishRound(S, this.round.joins);
    this.phase = 'wait';
    this.events(); // the island may have lost its rim
    this.view.refresh(); this.chips(); this.wind();
    if (sim.hashState(S) !== this.round.hash) { console.warn('out of step with host, resyncing'); return this.on.sync(); }
    if (S.over) return this.finish();
    this.status();
    if (!this.demo && S.cracker !== S.n && S.cfg.mode === 'party' && S.round === S.cfg.rounds && (!S.cfg.turns || S.turn === 0)) this.banner('Final round', 'Make it count.');
    else if (!this.demo && sim.knockout(S) && S.round === 9 && !this.sd) { this.sd = true; this.banner('Sudden death', 'Every hit does more damage from here.'); }
    if (this.pending) this.startStage();
  }
  events() {
    const S = this.S, nm = (i) => S.players[i].name, sunk = new Set(), lines = this.demo || !S.events.length ? [] : this.ear.hear(S.events, S);
    for (const ev of S.events) {
      this.view.event(ev);
      if (ev.e === 'boom') { this.focus = { x: ev.x, y: ev.y, z: ev.z, t: this.view.time, mine: ev.o === this.me, far: ev.r > 12 ? 2 : 1 }; (WEAPONS[ev.w].dig === 0 && sfx[ev.w] ? sfx[ev.w] : sfx.boom)(ev.r, ev.w); if (ev.o === this.me) buzz(Math.min(120, ev.r * 14)); }
      else if (ev.e === 'dmg') {
        if (ev.soak) { this.view.floater(ev.i, ev.soak, 'soak'); sfx.soak(); }
        if (ev.amt) this.view.floater(ev.i, ev.amt, ev.i === this.me ? 'ouch' : '');
        if (ev.glass > 0 && ev.o >= 0 && ev.o !== ev.i) this.toast(`${nm(ev.o)}: trick shot off the glass!`, S.players[ev.o].color);
        this.chips();
      } else if (ev.e === 'ko') { this.toast(sunk.has(ev.i) ? `${nm(ev.i)} went down with the ice` : ev.o === ev.i ? `${nm(ev.i)} knocked themselves out` : `${nm(ev.o)} knocked out ${nm(ev.i)}`, S.players[ev.o].color); sfx.ko(); if (ev.i === this.me) buzz([80, 60, 160]); }
      else if (ev.e === 'crate') { this.gift(ev); }
      else if (ev.e === 'heal' || ev.e === 'shield') {
        const p = S.players[ev.i];
        this.view.floater(ev.i, ev.amt, ev.e === 'heal' ? 'heal' : 'guard'); sfx[ev.e]();
        this.follow = null; this.focus = { x: p.x, y: p.y, z: p.z, t: this.view.time }; this.shotW = ev.w; this.chips(); this.status();
      } else if (ev.e === 'drain') { this.view.floater(ev.i, ev.amt, 'heal'); sfx.heal(); this.chips(); }
      else if (ev.e === 'freeze') { this.toast(`${nm(ev.i)} is frozen: no driving next round`, S.players[ev.i].color); sfx.freeze(); }
      else if (ev.e === 'swap') { this.toast(`${nm(ev.i)} and ${nm(ev.j)} swapped places`, S.players[ev.i].color); sfx.swap(); }
      else if (ev.e === 'fire') { if (ev.last) this.toast(`${nm(ev.i)} gets one last shot`, S.players[ev.i].color); this.follow = null; this.focus = null; this.shotW = ev.w; sfx.fire(ev.w, WEAPONS[ev.w]); this.chips(); this.status(); if (WEAPONS[ev.w].tier === 4 && !this.demo) { this.banner(WEAPONS[ev.w].name, `with love from ${nm(ev.i)}`); sfx.overkill(); } }
      else if (ev.e === 'cracker') { if (!this.demo) this.cracker(ev); }
      else if (ev.e === 'shrink') { this.focus = null; sfx.crack(); if (this.seats.size) buzz([60, 40, 60, 40, 120]); }
      else if (ev.e === 'plunge') { sunk.add(ev.i); this.toast(`${nm(ev.i)} fell off the edge`, S.players[ev.i].color); sfx.splash(); }
      else if (sfx[ev.e]) sfx[ev.e]();
    }
    S.events.length = 0;
    for (const l of lines) this.speak(l.i, l.text);
  }
  /** Says what was inside. Which weapons someone got stays between them and Santa. */
  gift(ev) {
    const p = this.S.players[ev.i], mine = this.seats.has(p.id), n = ev.got.length;
    const has = mine ? ev.got.map((g) => WEAPONS[g].name) : n ? [n > 1 ? `${n} weapons` : 'a weapon'] : [];
    if (ev.heal) { has.push(`+${ev.heal} health`); this.view.floater(ev.i, ev.heal, 'heal'); }
    if (ev.shield) { has.push(`+${ev.shield} shield`); this.view.floater(ev.i, ev.shield, 'guard'); this.view.event({ e: 'shield', i: ev.i }); }
    this.toast(`${p.name} opened a gift` + (has.length ? ': ' + (has.length > 1 ? has.slice(0, -1).join(', ') + ' and ' : '') + has.at(-1) : ''), p.color);
    sfx.crate(); this.chips();
  }
  /** Pulls the cracker on every screen at once: snap, joke, answer, rule. */
  cracker(ev) {
    const S = this.S, T = TWISTS[ev.twist], [q, a] = JOKES[ev.joke], box = $('cracker'), last = S.cfg.mode === 'party' && S.round === S.cfg.rounds;
    this.closeCracker();
    $('ck-q').textContent = q; $('ck-a').textContent = a;
    $('ck-rule').replaceChildren(el('span', '', T.icon), el('b', '', T.name), el('small', '', T.desc), ...(last ? [el('em', '', 'Final round. Make it count!')] : []));
    $('ck-bits').replaceChildren(...Array.from({ length: 26 }, (_, k) => { const b = el('i'), t = (k / 26) * 6.283, d = 90 + Math.random() * 130; b.style.cssText = `--x:${(Math.cos(t) * d * 1.2).toFixed(0)}px;--y:${(Math.sin(t) * d).toFixed(0)}px;--r:${(Math.random() * 900 - 450).toFixed(0)}deg;background:${['#ffd23f', '#e0342f', '#35cfc0', '#fff', '#9a5be0'][k % 5]}`; return b; }));
    const at = (ms, fn) => this.ck.push(setTimeout(fn, CRACKER.wait + ms));
    at(0, () => { box.hidden = false; box.className = ''; sfx.creak(); });
    at(CRACKER.snap, () => { box.className = 'open'; sfx.snap(); buzz(60); });
    at(CRACKER.answer, () => { box.className = 'open answer'; sfx.rimshot(); });
    at(CRACKER.rule, () => { box.className = 'open answer rule'; sfx.overkill(); });
    at(CRACKER.end, () => this.closeCracker());
  }
  /** Returns whether it was cut short, even if it had yet to appear. */
  closeCracker() { const was = (this.ck || []).length > 0; for (const t of this.ck || []) clearTimeout(t); this.ck = []; $('cracker').hidden = true; return was; }
  finale(done) { this.replay(done); }
  summary() {
    const S = this.S, w = sim.winner(S), aw = [], n = (v, one, many) => (v === 1 ? '1 ' + one : `${v} ${many}`);
    const top = (what, k, min, say) => { const s = S.players.slice().sort((a, b) => b.st[k] - a.st[k])[0]; if (s.st[k] >= min) aw.push([what, s, say(s.st[k])]); };
    top('Biggest hit', 'best', 1, (v) => `${v} damage`);
    top('Long shot', 'far', 30, (v) => `${v} m`);
    top('Trick shot', 'glass', 1, (v) => n(v, 'glass bounce', 'glass bounces'));
    top('Gift goblin', 'crates', 1, (v) => n(v, 'gift', 'gifts'));
    top('Busiest ghost', 'haunts', 2, (v) => `${v} hauntings`);
    top('Own worst enemy', 'self', 5, (v) => `${v} self-damage`);
    return {
      title: w.draw ? 'It\'s a draw!' : S.cfg.teams ? (w.team ? 'The Elves win!' : 'The Santas win!') : `${S.players[w.i].name} wins!`,
      rows: sim.standings(S).map(({ p }) => ({ p, note: p.kos ? n(p.kos, 'knockout', 'knockouts') : '', score: p.score })),
      awards: aw, again: this.shot && ((done) => this.replay(done)),
    };
  }
  /** Shows the shot of the match, then calls done. Straight away if there is none. */
  replay(done) { if (this.film) this.film.stop(); if (!Replay.make(this, this.shot, done)) done(); }
  podium(cup, done) { if (this.film) this.film.stop(); new Podium(this, cup, done); }
  finish() {
    if (!this.demo && !this.S.cfg.teams) { const w = sim.winner(this.S); if (!w.draw && this.S.players[w.i].alive) this.speak(w.i, line('win', this.S.n)); }
    this.phase = 'over'; this.show(null); this.status(); if (!this.demo) { sfx.win(); } this.on.over(this.S); }

  // ---------- every frame ----------
  frame(dt) {
    if (!this.S) return this.view.update(dt);
    if (this.film) return this.film.frame(dt);
    if (this.phase === 'resolve') {
      this.acc += dt * 60 * (this.pending ? 4 : 1);
      let guard = 60;
      while (this.acc >= 1 && this.phase === 'resolve' && guard--) { this.acc--; this.tickRound(); }
      if (guard < 0) this.acc = 0;
    } else if (this.phase === 'aim') {
      this.aimFrame(dt);
      if (this.until && performance.now() > this.until) this.fire();
    }
    while (this.scenes.length && this.view.time >= this.scenes[0].at) this.scene(this.scenes.shift());
    this.clock();
    this.view.setCam(this.camera());
    const poses = {};
    if (this.phase === 'aim' || this.phase === 'wait') this.S.players.forEach((p, i) => { if (this.live[p.id]) poses[i] = this.pose(p); });
    if (this.cur) poses[this.cur.i] = { ...this.cur, mine: true };
    const tall = this.view.w < this.view.h, aiming = this.phase === 'aim' && this.stage === 'aim';
    this.view.lift = this.view.h * (this.phase !== 'aim' ? 0 : !this.wide ? 0.2 : aiming ? (tall ? 0.13 : 0.14) : 0.04);
    this.view.shrink = this.wide && aiming && !tall ? 1.65 : 1; // the whole globe has to fit above the controls
    this.view.side = this.demo && this.view.w > this.view.h ? this.view.w * 0.2 : 0; // globe beside the menu
    this.view.update(dt, poses, this.phase === 'resolve');
    this.compass();
  }
  camera() {
    const S = this.S, c = this.cur;
    if (this.demo) return { mode: 'orbit', spin: 5, ty: this.view.w < this.view.h ? -12 : 4 };
    if (this.phase === 'aim' && !this.wide) return { mode: 'aim', x: c.x, z: c.z, yaw: c.yaw, pitch: this.stage === 'aim' ? c.pitch : 20, eye: this.eye };
    if (this.phase === 'resolve' && !this.wide) {
      // One shot at a time: watch the shooter, ride the shell, see it land.
      const air = S.proj.filter((q) => !(q.wait > 0)), since = this.focus ? this.view.time - this.focus.t : 99;
      let b = air.find((q) => q.id === this.follow);
      if (!b && air.length) { b = air[air.length >> 1]; this.follow = b.id; }
      const big = WEAPONS[this.shotW || 'snowball'];
      if (b && b.st !== 0 && big.kind === 'fuse') return { mode: 'spot', x: b.x, y: b.y, z: b.z, far: 2 };
      if (big.all || big.kind === 'judge') if (b ? WEAPONS[b.w].tier < 0 : S.proj.length || since < 1.6) return { mode: 'orbit', spin: 6 }; // it is happening everywhere
      if (b && b.st === 0 && WEAPONS[b.w].tier >= 0) return { mode: 'chase', ...b };
      if (b) return { mode: 'spot', x: b.x, y: b.y, z: b.z };
      if (this.focus && (S.proj.length || since < 0.8 || (!S.queue.length && since < 1.6))) return { mode: 'spot', ...this.focus };
      const p = S.players[S.queue.length ? S.queue[0].i : S.shooter];
      if (p && (S.queue.length || !this.focus)) return { mode: 'aim', x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch };
    }
    if (this.phase === 'wait' && this.hold && this.view.time < this.hold.until && !this.wide) return this.hold.cam;
    if (this.phase === 'wait' && S.cfg.turns && !this.wide) { const p = S.players[S.turn], o = this.pose(p); return { mode: 'aim', x: o.x, z: o.z, yaw: o.yaw, pitch: o.pitch }; }
    return { mode: 'orbit', spin: this.touched ? 0 : 3 };
  }

  // ---------- HUD ----------
  show(what) { if (what === 'aim') { $('ghost').hidden = true; this.ghostKey = ''; document.body.classList.remove('haunting'); } $('controls').hidden = what !== 'aim'; if (what !== 'aim') $('b-eye').hidden = true; this.measure(); document.body.dataset.stage = this.stage || 'move'; $('emotes').hidden = true; document.body.classList.toggle('aiming', what === 'aim'); if (what !== 'aim') this.view.hideTags = false; if (what === 'aim' && this.stage === 'aim' && !this.demo) this.guide.start(this.S.players[this.cur.i].name); else this.guide.stop(); }
  chips() {
    const S = this.S, box = $('chips'), last = sim.knockout(S), firing = this.phase === 'resolve' ? S.shooter : S.cfg.turns && !S.over ? S.turn : -1;
    box.replaceChildren(...S.players.map((p, i) => {
      const c = el('div', 'chip'); c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', (p.hp / p.max) * 100 + '%'); c.style.setProperty('--sh', (p.shield / sim.MAX_SHIELD) * 100 + '%');
      if (this.seats.has(p.id)) c.classList.add('me'); if (!p.alive) c.classList.add('dead');
      if (!this.demo && this.view.leaders.has(p.id)) c.classList.add('king'); if (i === firing) c.classList.add('turn'); if (this.locked.has(p.id)) c.classList.add('locked');
      if (S.cfg.teams) c.classList.add(p.team ? 'elves' : 'santas');
      c.append(el('b', '', p.name), el('span', '', last ? (p.alive ? '♥' + p.hp : 'out') : String(p.score)));
      if (last && p.alive && p.shield) c.append(el('span', 'sh', '+' + p.shield));
      return c;
    }));
    $('round').textContent = last ? `Round ${S.round}` : `Round ${Math.min(S.round, S.cfg.rounds)}/${S.cfg.rounds}`;
    const T = this.rule(); $('round').classList.toggle('tw', !!T); if (T) $('round').append(el('i', '', T.icon));
  }
  status() {
    const S = this.S; let t = '';
    if (this.phase === 'wait' && this.stage && !this.demo) {
      const left = sim.activeIds(S).filter((id) => !this.locked.has(id)).map((id) => S.players.find((p) => p.id === id).name);
      const me = S.players.find((p) => this.seats.has(p.id));
      const doing = this.stage === 'move' ? 'driving' : 'aiming';
      if (S.cfg.turns) t = left.length ? `${left[0]} is ${doing}` : '';
      else if (left.length) t = left.length > 3 ? `${left.length} players still ${doing}` : `${left.join(', ')} still ${doing}`;
      if (this.haunter) t = '';
      if (this.seats.size === 1 && !me) t = 'You join next round';
    }
    if (this.phase === 'resolve' && !this.demo && S.shooter >= 0) { const W = WEAPONS[this.shotW || 'snowball']; t = `${S.players[S.shooter].name} ${W.kind === 'heal' ? 'drinks' : W.kind === 'shield' ? 'puts on' : 'fires'} ${W.name}`; }
    $('status').textContent = t; $('status').hidden = !t;
    $('stage').hidden = this.demo || !(this.phase === 'aim' || (this.phase === 'wait' && this.stage)); $('stage').dataset.at = this.stage || '';
    this.ghosts();
  }
  clock() {
    const on = this.until && (this.phase === 'aim' || this.phase === 'wait'), e = $('clock');
    e.hidden = !on; if (!on) return;
    const s = Math.max(0, Math.ceil((this.until - performance.now()) / 1000));
    if (s === this.lastTick) return;
    this.lastTick = s; e.textContent = s; e.classList.toggle('hurry', s <= 5);
    if (s <= 5 && s > 0 && this.phase === 'aim') sfx.tick();
  }
  wind() { const w = sim.windInfo(this.S); this.w = w; $('wind-n').textContent = w.str; $('wind').classList.toggle('calm', !w.str); }
  compass() { if (this.w) $('wind-a').style.transform = `rotate(${(this.w.deg - this.view.heading()).toFixed(0)}deg)`; }
  readout() {
    const c = this.cur; if (!c) return;
    $('v-yaw').textContent = Math.round(c.yaw * 10) / 10 + '°'; $('v-pitch').textContent = Math.round(c.pitch * 10) / 10 + '°'; $('v-power').textContent = Math.round(c.power);
    $('fuel').style.setProperty('--f', c.fuel / sim.FUEL);
    if (this.stage === 'move') $('fire-t').textContent = c.fuel < c.full ? 'DONE' : 'STAY';
  }
  hand() {
    const c = this.cur, p = this.S.players[c.i], box = $('hand');
    const cards = ['snowball', ...p.hand];
    let used = false;
    box.replaceChildren(...cards.map((k) => {
      const W = WEAPONS[k], b = el('button', 'card t' + W.tier); b.type = 'button';
      b.append(el('span', 'ic', W.icon), el('small', '', W.name));
      if (k === c.w && !used) { b.classList.add('on'); used = true; }
      b.onclick = () => { c.w = k; this.dirty = true; sfx.tap(); for (const q of box.children) q.classList.toggle('on', q === b); this.describe(); };
      return b;
    }));
    this.describe();
    const on = box.querySelector('.on'); if (on) box.scrollLeft = on.offsetLeft - box.clientWidth / 2 + 35;
  }
  describe() {
    if (this.stage === 'move') { $('about').classList.remove('brief'); $('w-name').textContent = 'Drive'; const c = this.cur, out = Math.hypot(c.x, c.z) > sim.landLimit(sim.nextLand(this.S));
      $('w-desc').textContent = !c.full ? 'Frozen solid! You cannot drive this round, but you can still shoot.' : out ? 'Get inside the red ring! The ground out here breaks off this round.' : 'Find cover, or drive into a gift to grab it. The green ring shows your fuel.'; $('about').classList.toggle('danger', out); return; }
    $('about').classList.remove('danger');
    const W = WEAPONS[this.cur.w];
    const box = $('about'); box.classList.remove('brief'); void box.offsetWidth; box.classList.add('brief'); // fades, so it never sits on the view
    $('w-name').textContent = W.name; $('w-desc').textContent = W.desc; $('fire-t').textContent = W.kind === 'heal' ? 'DRINK' : W.kind === 'shield' ? 'WEAR' : 'FIRE';
  }

  // ---------- input ----------
  bindControls() {
    const cv = this.view.canvas, pts = new Map();
    let two = null, camera = false, undo = null; // two: last two-finger pose; camera: this gesture moves the camera only
    const pose = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }; };
    const down = (e) => {
      if (!this.active) return;
      cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); $('emotes').hidden = true; this.guide.busy(true);
      if (pts.size === 1) { camera = e.button === 2 || e.shiftKey; undo = this.cur && { yaw: this.cur.yaw, pitch: this.cur.pitch, eye: this.eye.yaw, t: performance.now() }; }
      if (pts.size === 2) {
        two = pose(); camera = true; this.guide.forget('aim');
        // The first finger may have nudged the aim before the second landed.
        if (undo && this.cur && performance.now() - undo.t < 350) { this.cur.yaw = undo.yaw; this.cur.pitch = undo.pitch; this.eye.yaw = undo.eye; this.dirty = true; }
      }
    };
    const turn = (dyaw, dtilt) => {
      if (two || camera) this.guide.did('look', Math.abs(dyaw) + Math.abs(dtilt));
      if (this.phase === 'aim' && !this.wide) this.look(dyaw, dtilt);
      else { this.touched = true; this.view.orbit.yaw -= dyaw; this.view.orbit.pitch = clamp(this.view.orbit.pitch + dtilt, 8, 88); }
    };
    const move = (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, now = performance.now(), v = Math.hypot(dx, dy) / Math.max(1, now - p.t);
      p.x = e.clientX; p.y = e.clientY; p.t = now;
      if (this.demo) return;
      if (pts.size === 2 && two) { // slide to orbit and tilt, twist to turn, pinch to zoom
        const q = pose(); turn((q.x - two.x) * 0.4 - wrap(q.a - two.a) * 0.8, (q.y - two.y) * 0.3); this.zoomBy(two.d / q.d); this.guide.did('look', Math.abs(1 - two.d / q.d) * 100); two = q; return;
      }
      if (camera) { if (pts.size === 1 && !two) turn(dx * 0.35, dy * 0.25); return; } // right-drag; or one finger left over from two
      if (this.phase === 'aim' && this.stage === 'aim') { const g = 0.07 + Math.min(0.2, v * 0.16); this.aimBy(dx * g, -dy * g * 0.8); this.guide.did('aim', Math.hypot(dx, dy)); } // slow drags are precise
      else if (this.phase === 'aim' && !this.wide) this.aimBy(dx * 0.25, 0);
      else turn(dx * 0.35, dy * 0.25);
    };
    const up = (e) => { pts.delete(e.pointerId); if (!pts.size) { two = null; camera = false; this.guide.busy(false); } };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });

    const joy = $('joy'), nub = $('nub');
    const jm = (e) => {
      const r = joy.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.75), y = (e.clientY - r.top - R) / (R * 0.75);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      this.joy = [x, -y]; nub.style.transform = `translate(${x * R * 0.5}px,${y * R * 0.5}px)`;
    };
    const j0 = () => { this.joy = [0, 0]; nub.style.transform = ''; };
    joy.addEventListener('pointerdown', (e) => { joy.setPointerCapture(e.pointerId); jm(e); }); joy.addEventListener('pointermove', (e) => { if (e.buttons) jm(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(k, j0);

    // Side view: drag anywhere on it to pull the arrow. Movement is relative, so
    // a thumb never hides what it is adjusting, and slow drags are finer.
    const pad = $('slice'); let grab = null;
    pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); grab = { x: e.clientX, y: e.clientY, t: performance.now() }; this.guide.busy(true); });
    pad.addEventListener('pointermove', (e) => {
      const c = this.cur; if (!grab || !c) return;
      const now = performance.now(), dx = e.clientX - grab.x, dy = e.clientY - grab.y, g = clamp(0.3 + (Math.hypot(dx, dy) / Math.max(1, now - grab.t)) * 1.6, 0.3, 1), R = pullLength(pad.clientHeight), a = (c.pitch * Math.PI) / 180, r = (c.power / 100) * R;
      grab = { x: e.clientX, y: e.clientY, t: now };
      const x = Math.cos(a) * r + dx * g, y = Math.sin(a) * r - dy * g;
      c.pitch = clamp((Math.atan2(Math.max(y, 0), Math.max(x, 0.01)) * 180) / Math.PI, 5, 88); c.power = clamp((Math.hypot(Math.max(x, 0), Math.max(y, 0)) / R) * 100, 5, 100);
      this.dirty = true; this.guide.did('pull', Math.hypot(dx, dy));
    });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, () => { grab = null; this.guide.busy(false); });

    for (const b of document.querySelectorAll('[data-nudge]')) {
      const [a, s] = b.dataset.nudge.split(','), n = +s; let t = 0, k = 0;
      const go = () => { const m = k++ > 12 ? 4 : 1; this.aimBy(a === 'yaw' ? n * 0.5 * m : 0, a === 'pitch' ? n * 0.5 * m : 0, a === 'power' ? n * m : 0); };
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); k = 0; go(); clearInterval(t); t = setInterval(go, 90); });
      for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, () => clearInterval(t));
    }
    $('fire').addEventListener('click', () => this.fire());
    $('b-eye').addEventListener('click', () => this.recentre());
    $('b-view').addEventListener('click', () => { this.wide = !this.wide; this.touched = true; if (this.wide) { this.view.orbit.yaw = 180 - (this.cur ? this.cur.yaw : this.view.heading()); this.view.orbit.pitch = this.cur && this.stage === 'aim' ? 60 : 30; } this.eyeButton(); $('b-view').classList.toggle('on', this.wide); this.guide.away(this.wide); });
    $('round').addEventListener('click', () => this.active && this.S && this.recall());
    $('cracker').addEventListener('click', () => { if (this.closeCracker()) this.on.skip(); });

    const typing = (e) => /INPUT|SELECT/.test(e.target.tagName);
    window.addEventListener('resize', () => { this.measure(); this.guide.place(); this.dirty = true; });
    window.addEventListener('keydown', (e) => { if (typing(e) || this.demo || !this.active) return; if (this.film) { if (/^(Space|Enter|Escape)$/.test(e.code) && !$('film').hidden && !e.repeat) { e.preventDefault(); this.film.skip(); } return; } this.keys.add(e.code); if (e.code === 'Space' && !e.repeat) { e.preventDefault(); this.fire(); } if (e.code === 'KeyV' && !e.repeat) $('b-view').click(); if (e.code.startsWith('Arrow')) e.preventDefault(); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => this.keys.clear());
  }
  zoomBy(f) { if (this.phase === 'aim' && !this.wide) { this.view.zoom = clamp(this.view.zoom * f, 0.6, 3.2); this.eyeButton(); } else this.view.orbit.zoom = clamp(this.view.orbit.zoom * f, 0.35, 1.5); }
}
