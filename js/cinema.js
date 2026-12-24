// Two short films between matches: the shot of the match in slow motion, and
// the podium at the end of a Family Cup. Each device plays its own copy.
import * as sim from './sim.js';
import { plan, speed, caption, SLOW } from './replay.js';
import { rank, champions } from './cup.js';
import { Talk, line } from './talk.js';
import { WEAPONS } from './weapons.js';
import { makePodium } from './models.js';
import { sfx, buzz } from './audio.js';

const $ = (id) => document.getElementById(id);
const DEG = 180 / Math.PI;

class Film {
  constructor(game, S, kind, done) {
    Object.assign(this, { game, S, done, back: game.S, time: 0, view: game.view });
    game.film = this; game.S = S; game.ear = new Talk(); game.focus = game.follow = null; game.scenes = []; game.closeCracker();
    this.view.hush(); this.view.load(S, game.seats); this.view.settle();
    Object.assign(this.view, { lift: 0, shrink: 1, side: 0, cut: true, hideTags: false });
    document.body.classList.add('film'); $('film').className = kind; $('film').hidden = false; $('f-note').replaceChildren();
    $('f-skip').onclick = () => this.skip();
    game.status();
  }
  text(tag, title, sub) { $('f-tag').textContent = tag; $('f-title').textContent = title; $('f-sub').textContent = sub; this.view.hudBottom = this.view.w < this.view.h ? $('f-top').getBoundingClientRect().bottom : 0; }
  /** Puts the match back as it was. `leaving`: a new one is about to load anyway. */
  stop(leaving) {
    const g = this.game, V = this.view;
    if (g.film !== this) return;
    g.film = null; $('film').hidden = true; document.body.classList.remove('film');
    Object.assign(V, { frac: 0, calm: 0, rate: 1, hideTags: false }); V.hush();
    if (this.podium) { V.world.remove(this.podium); this.podium.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    g.S = this.back; g.ear = new Talk(); if (this.crown && !leaving) V.leaders = this.crown;
    if (!leaving) { V.load(g.S, g.seats); V.settle(); g.chips(); g.wind(); g.status(); g.measure(); }
  }
}

const INTRO = 2.1; // seconds with the shooter in the picture before anything moves

export class Replay extends Film {
  /** Returns null if there is nothing to show. */
  static make(game, shot, done) { let p = null; try { p = shot && plan(shot); } catch (e) { console.warn('no replay', e); } return p && new Replay(game, shot, p, done); }
  constructor(game, shot, p, done) {
    super(game, p.S, 'replay', done);
    Object.assign(this, { shot, p, t: 0, acc: 0, v: 0, scene: '' });
    const s = p.S.players[shot.i], W = WEAPONS[shot.w]; this.from = { x: s.x, y: s.y, z: s.z }; this.cmd = shot.cmds.find((c) => c.id === s.id);
    game.shotW = shot.w; game.me = -1;
    this.text('Shot of the match', s.name, `${W.icon} ${W.name}`);
    // Watch the hit from the side, from wherever the hills are lowest.
    const along = Math.atan2(p.at.x - s.x, p.at.z - s.z) * DEG, wide = WEAPONS[shot.w].r > 8 || shot.hits.length > 2;
    this.far = wide ? 30 : 17; this.side = [70, -70, 110, -110].map((o) => ({ a: along + 180 + o, up: this.view.rise(p.at, along + 180 + o, this.far, 6) })).sort((a, b) => a.up - b.up)[0].a;
    sfx.drum(INTRO);
  }
  frame(dt) {
    const p = this.p, V = this.view; this.time += dt;
    if (this.time > INTRO && !this.over) {
      const slow = this.t >= p.key - SLOW.from && this.t < p.key + SLOW.to;
      if (slow && !this.slowed) { this.slowed = true; sfx.slow(); }
      this.v += (speed(p, this.t) - this.v) * (1 - Math.exp(-14 * dt)); this.acc = Math.min(this.acc + dt * 60 * this.v, 30);
      while (this.acc >= 1 && !this.over) { this.acc--; this.tick(); }
    }
    const v = this.time <= INTRO ? 1 : this.over ? 0.6 : this.v;
    V.frac = this.over ? 0 : this.acc; V.calm = v < 0.6 ? 0.22 : 0; V.rate = Math.min(1, v);
    V.setCam(this.cam()); V.update(dt * v, {}, true, dt);
    if (this.over && this.time > this.until) this.skip();
  }
  tick() {
    sim.stepRound(this.S); this.t++; this.game.events();
    if (this.t === this.p.key) {
      const c = caption(this.shot), q = document.createElement('p'), s = document.createElement('b'); s.textContent = c.stats.join(', '); q.textContent = c.quip; $('f-note').replaceChildren(s, q); buzz(80);
    }
    if (this.t >= this.p.end) { this.over = true; this.until = this.time + 1.6; sfx.tada(); }
  }
  cam() {
    const p = this.p, S = this.S, V = this.view, go = (scene, c) => { if (this.scene !== scene) { this.scene = scene; V.cut = true; } return { mode: 'cine', ...c }; };
    if (this.t < p.fired + 8) return go('shooter', { ...this.from, a: 180 - (this.cmd ? this.cmd.yaw : 0) - 38 + Math.min(this.time, 4) * 11, d: 10.5, h: 3.4, ly: 1.6 });
    if (this.t < p.key - SLOW.from) {
      const air = S.proj.filter((b) => !(b.wait > 0)), b = air.find((q) => q.id === this.id) || air[air.length >> 1];
      if (b && b.st === 0) { this.id = b.id; if (this.scene !== 'chase') { this.scene = 'chase'; } return { mode: 'chase', ...b }; }
      if (b) return { mode: 'spot', x: b.x, y: b.y, z: b.z };
    }
    this.turn = (this.turn || 0) + 0.12;
    return go('hit', { ...p.at, a: this.side + this.turn, d: this.far, h: 6 + (this.far > 20 ? 7 : 0), ly: 1.5 });
  }
  skip() { if (this.game.film !== this) return; this.stop(); this.done(); }
}

const TOP = 6, WIDTH = 6.4, RISE = [0, 5, 3.4, 2]; // block heights by place

export class Podium extends Film {
  constructor(game, cup, done) {
    const rows = rank(cup).slice(0, 8), S = sim.createMatch({ seed: 24, map: 'lake', mode: 'party', rounds: 1, roster: rows.map((e) => ({ ...e, team: 0 })) });
    // A level square in the middle of the globe, whatever the hills were doing.
    for (let k = 0; k < S.H.length; k++) {
      const x = (k % sim.N) * sim.CELL - sim.HALF, z = Math.floor(k / sim.N) * sim.CELL - sim.HALF, u = Math.max(0, Math.min(1, (Math.sqrt(x * x + z * z) - 21) / 9));
      S.H[k] += (TOP - S.H[k]) * (1 - u * u * (3 - 2 * u));
    }
    S.crates = []; S.wind = [0, 0];
    const steps = rows.slice(0, 3), rest = rows.slice(3);
    rows.forEach((e, i) => {
      const p = S.players[i], on = i < 3, side = [0, -1, 1][i];
      Object.assign(p, { x: on ? side * WIDTH : (i - 3 - (rest.length - 1) / 2) * 4.6, z: on ? 0 : 9.5, base: TOP + (on ? RISE[e.rank] : 0), yaw: 180, hull: 180, pitch: 25, alive: !on, rank: e.rank, pts: e.pts });
      p.y = p.base; p.fall = 0;
    });
    super(game, S, 'podium', done);
    this.view.H0 = S.H.slice(); this.view.touch(); // fresh snow all over
    this.crown = this.view.leaders; this.view.leaders = new Set();
    this.podium = makePodium(steps.map((e, i) => ({ x: [0, -1, 1][i] * WIDTH, h: RISE[e.rank], rank: e.rank })), WIDTH, new Date().getFullYear()); this.podium.position.y = TOP; this.view.world.add(this.podium);
    this.cup = cup; this.queue = steps.map((e, i) => ({ i, rank: e.rank })).reverse();
    this.next = 1.4; this.text('Family Cup', 'And the winner is…', ''); $('f-skip').textContent = 'Skip'; sfx.drum(1.4);
  }
  frame(dt) {
    dt = Math.min(dt, 0.05); this.time += dt; const S = this.S, V = this.view;
    if (this.queue.length && this.time > this.next) {
      const { rank: r } = this.queue[0]; // joint places land together
      while (this.queue.length && this.queue[0].rank === r) { const p = S.players[this.queue.shift().i]; Object.assign(p, { alive: true, y: p.base + 34, fall: -6, down: true }); }
      const then = this.queue.length && this.queue[0].rank === 1; this.next = this.time + (then ? 4.6 : 2.6); if (then) setTimeout(() => this.game.film === this && sfx.drum(2.6), 1900);
    }
    S.players.forEach((p, i) => {
      if (p.down) {
        p.fall -= 42 * dt; p.y += p.fall * dt;
        if (p.y <= p.base) { p.y = p.base; if (p.fall < -12) { if (!p.landed) this.land(p, i); p.fall *= -0.22; } else { p.fall = 0; p.down = false; } }
      } else if (this.won && p.alive) {
        const t = this.time * (p.rank === 1 ? 3 : 4.4) + i * 1.3; p.y = p.base + Math.abs(Math.sin(t)) * (p.rank === 1 ? 1.1 : 0.7);
        if (p.rank === 1) { p.yaw = 180 + Math.sin(this.time * 1.1) * 60; p.pitch = 40 + Math.sin(this.time * 2) * 20; }
      }
    });
    if (this.won && this.time > this.bang) {
      this.bang = this.time + 0.5 + Math.random() * 0.8;
      const x = (Math.random() - 0.5) * 44, y = 26 + Math.random() * 12, z = -14 - Math.random() * 12, c = [0xffd23f, 0xff5a4a, 0x35cfc0, 0x9a7bff, 0xff74b1, 0x7ff0b0][(Math.random() * 6) | 0];
      V.burst(x, y, z, 70, 15, [c, 0xffffff, c], { glow: true, g: 5, life: 1.7, size: 1, drag: 1.1 }); if (!this.quiet) sfx.firework();
    }
    const a = Math.sin(this.time * 0.22) * 24;
    V.side = V.w > V.h && !this.quiet ? V.w * -0.16 : 0; // text on the left, podium on the right
    V.setCam({ mode: 'cine', x: 0, y: TOP + 2.6, z: 0, a, d: 31, h: 8, ly: this.quiet ? -1 : 3, k: 3 }); V.update(dt, {}, true);
  }
  land(p, i) {
    const V = this.view, first = p.rank === 1; p.landed = true;
    V.burst(p.x, p.y + 0.3, p.z, 46, 11, [0xffffff, 0xdff1ff, 0xffd23f], { g: 15, life: 1.1, size: 0.6, up: 4 }); V.addShake(p.x, p.y, p.z, 1); sfx.boom(first ? 6 : 3, 'snowball'); buzz(60);
    if (!first) { this.text('Family Cup', `${p.rank === 2 ? 'Second' : 'Third'}: ${p.name}`, `${p.pts} points`); this.game.speak(i, line(p.rank === 2 ? 'second' : 'third', this.cup.at + i)); return; }
    if (this.won) return;
    this.won = true; this.bang = this.time + 0.3; V.leaders = new Set(this.S.players.filter((q) => q.rank === 1).map((q) => q.id));
    const names = champions(this.cup), many = V.leaders.size > 1;
    this.text('Family Cup', `${names} ${many ? 'share' : 'wins'} the cup!`, `${p.pts} points after ${this.cup.played} matches`);
    $('film').classList.add('won'); $('f-skip').textContent = 'Continue'; sfx.fanfare();
    this.game.speak(i, line('champion', this.cup.at + i));
  }
  /** The celebration carries on behind the results. */
  skip() { if (this.quiet) return; this.quiet = true; $('film').hidden = true; this.view.hideTags = true; this.view.hush(); this.done(); }
}
