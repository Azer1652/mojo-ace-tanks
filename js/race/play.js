// One device's side of the race: your car, everyone else's as seen from here,
// the steering and the HUD.
import { Play, $, el, clamp, EMOTES } from '../play.js';
import { COLORS, css } from '../models.js';
import { getTrack, spot, wrap, locate, grade } from './track.js';
import { DT, TOP, newCar, stepCar, slipstream, autopilot, helped, guided, faster, mercy, speed, pack, unpack, ahead, bitsOf, BITS, hover } from './car.js';
import { race as sfx, engine, hushEngine } from './sounds.js';
import { setHurry } from '../audio.js';

const TICK = DT * 1000;
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
/** 67210 → 1:07.21 */
export const lapTime = (ms) => { const c = Math.round(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };

export class Drive extends Play {
  constructor(view, send, on) { super(view, send, on); Object.assign(this, { S: null, cars: [], touches: new Map(), keys: new Set() }); this.bindControls(); }
  enter() { super.enter(); $('race').hidden = false; }
  leave() { super.leave(); hushEngine(); this.S = null; $('race').hidden = $('status').hidden = true; }
  get mine() { return this.S ? this.S.me : -1; }

  // ---------- what the host says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap') return this.begin(m);
    const S = this.S; if (!S) return; if (m.t === 'emote') { const i = S.players.findIndex((p) => p.id === m.id); if (i >= 0) { sfx.pop(); this.view.say(i, EMOTES[m.k] || ''); } return; }
    if (m.n !== S.id) return;
    if (m.t === 'cars') { if (!this.going) { this.going = true; S.hold = null; } this.heard(m.at); for (let k = 0; k < m.l.length; k++) this.news(m.l[k][0], m.l[k].slice(1)); }
    else if (m.t === 'go') {
      if (S.wait || m.s !== this.start) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.beeps = Math.max(this.beeps, Math.ceil(-m.clock / 1000)); } else this.heard(m.clock);
      S.hold = m.w ? { at: m.clock, who: m.w } : null; this.said = m.clock; S.wait = false; $('pass').hidden = true;
    }
    else if (m.t === 'home') this.arrived(m); else if (m.t === 'last') S.close = performance.now() + m.left;
    else if (m.t === 'over') { S.over = m; S.close = 0; if (S.wait) $('pass').hidden = true; this.on.over(); }
  }
  begin(m) {
    const same = this.S && this.S.id === m.race.id && this.S.heat === m.heat && m.t === 'snap', old = this.S;
    const S = (this.S = { ...m.race, heat: m.heat, turn: m.turn, wait: m.wait, done: m.done.slice(), close: m.left === null ? 0 : performance.now() + m.left, over: null });
    const t = (this.t = getTrack(S.track)); this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.seen = this.synced = 0; this.said = m.clock; this.going = m.clock >= 0;
    S.me = S.players.findIndex((p) => (S.turn ? p.id === S.turn : true) && this.seats.has(p.id));
    this.cars = S.players.map((p, i) => { const c = newCar(t, i), l = m.cars[i]; if (l) unpack(c, l, t); return { c, on: !!l, news: l, off: { x: 0, z: 0, h: 0 }, steer: 0, bits: 0 }; });
    if (!same || this.view.built !== S.track || this.view.cars.length !== S.players.length) this.view.build(S); else this.view.snap = true; // also when it went wrong the last time
    // My own car. After a hiccup in the connection only the place of the car is taken over.
    this.hush(); const c = this.cars[S.me], k = c && c.c, now = this.clock(); this.ran = Math.max(0, Math.floor(now / TICK)); this.sent = 0; this.lost = 0; this.beeps = now < 0 ? Math.ceil(-now / 1000) : 0;
    this.lap = same && this.lap && old.me === S.me ? this.lap : { n: k ? Math.max(0, Math.floor(k.dist / t.len)) : 0, at: k && k.dist < t.len && now < 0 ? 0 : null, best: null };
    if (same && old.fin && !S.done[S.me]) { S.fin = old.fin; this.tell(); } else if (same) S.fin = old.fin;
    this.touches.clear(); this.hud(true); setHurry(this.lap.n === S.laps - 1 && S.laps > 1 && !S.fin && S.me >= 0 ? undefined : 1);
    this.fresh = 4; if (document.visibilityState === 'hidden') this.ready();
    const p = S.players[S.me];
    if (S.wait && p && !this.demo) this.veil(p, p.name, () => { this.send(p.id, { t: 'ready', n: S.id }); }); else $('pass').hidden = true;
    if (now < -3600 && !S.wait && !this.demo) this.banner(t.name, [`${S.laps} laps`, this.note].filter(Boolean).join('. '));
  }
  clock() { const S = this.S; return S.wait ? -6000 : S.hold ? S.hold.at : performance.now() - this.t0; }
  /** Before the start the host says twice a second how long it still takes. When it says nothing it stands still, or this phone just did and has yet to hear it all: then nobody leaves. */
  hush() { const S = this.S, at = performance.now() - this.t0; if (!S.wait && !S.hold && !this.going && at > -3100 && this.said < -2000 && at - this.said > 1600) S.hold = { at: -3100, who: [] }; }
  /** The host starts the countdown once everybody sees the road. A phone in a pocket is not worth waiting for. */
  ready() { const p = this.S.players[this.S.me]; this.fresh = 0; if (p && !this.demo && !this.S.wait) this.send(p.id, { t: 'here', n: this.S.id }); }
  /** The host says what time it is in the race. Whatever arrives has been on its way for a while, so the quickest message ever is the best one. */
  heard(at) { if (!this.S.wait) this.best = Math.min(this.best, performance.now() - at); }
  /** A clock that turns out to be slow is put right at once before the start, while the race has only just appeared, or when
      it is hopeless. Otherwise gently: a little faster than real time, and faster the further it is behind. */
  sync() {
    const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late <= 0) return;
    this.t0 = this.clock() < 0 || this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.06, late / 3000)));
  }
  /** Word from another phone about its car. Rather than jump there, ours slides over. */
  news(i, p) {
    const k = this.cars[i]; if (!k || i === this.S.me) return; k.on = true;
    if (k.news && k.news[0] > p[0]) return; // overtaken by newer news
    const now = this.clock(), a = this.shown(k, now); k.news = p; const b = ahead(p, now), far = Math.hypot(a.x - b.x, a.z - b.z) > 14;
    k.off = far ? { x: 0, z: 0, h: 0 } : { x: a.x - b.x, z: a.z - b.z, h: wrap(a.h - b.h) };
  }
  shown(k, now) { if (!k.news) return k.c; const a = ahead(k.news, now); return { ...a, x: a.x + k.off.x, z: a.z + k.off.z, h: a.h + k.off.h }; }
  arrived(m) {
    const S = this.S, p = S.players[m.i], again = S.done[m.i]; S.done[m.i] = { time: m.time, best: m.best }; if (again) return;
    if (m.i !== S.me) { const place = S.done.filter((d) => d && d.time <= m.time).length; this.toast(`${p.name} is home${S.heats ? '' : `, ${NTH[place]}`}: ${lapTime(m.time)}`, p.color); if (!p.bot) { this.view.cheer(m.i); sfx.other(); } }
  }
  tell() { const S = this.S, f = S.fin; if (f) this.send(S.players[S.me].id, { t: 'fin', n: S.id, time: Math.round(f.time), best: f.best && Math.round(f.best) }); }

  // ---------- steering ----------
  bindControls() {
    const cv = this.view.canvas, side = (e) => (e.clientX < window.innerWidth / 2 ? -1 : 1), off = (e) => { this.touches.delete(e.pointerId); };
    cv.addEventListener('pointerdown', (e) => { if (!this.active || this.demo) return; $('emotes').hidden = true; this.touched = true; try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.touches.set(e.pointerId, { s: side(e), t: performance.now() }); });
    cv.addEventListener('pointermove', (e) => { const q = this.touches.get(e.pointerId); if (!q || !this.active) return; const s = side(e); if (s !== q.s && Math.abs(e.clientX - window.innerWidth / 2) > 14) { q.s = s; q.t = performance.now(); } });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, off);
    window.addEventListener('keydown', (e) => { if (!this.active || this.demo || /INPUT/.test(e.target.tagName || '')) return; if (/^(Arrow|Space|Key[WASD])/.test(e.code)) { this.keys.add(e.code); if (!/^Key/.test(e.code)) e.preventDefault(); } });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.touches.clear(); });
  }
  /** { steer: -1, 0 or 1, brake }. Both sides at once is the brake, but thumbs that change over get a moment. */
  hands() {
    const on = (...k) => k.some((c) => this.keys.has(c)); let l = on('ArrowLeft', 'KeyA'), r = on('ArrowRight', 'KeyD'), brake = on('ArrowDown', 'KeyS'), late = 0, first = 1e18, last = 0;
    for (const q of this.touches.values()) { if (q.s < 0) l = true; else r = true; if (q.t > last) { last = q.t; late = q.s; } first = Math.min(first, q.t); }
    if (l && r) { if (performance.now() - last > 160) brake = true; return { steer: brake ? 0 : late, brake }; }
    return { steer: l ? -1 : r ? 1 : 0, brake };
  }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return; if (this.fresh && !--this.fresh) { this.view.settle(); this.hush(); this.ready(); } this.hush(); this.sync(); const t = this.t, now = this.clock(), me = S.me, own = this.cars[me];
    if (this.beeps && now < 0 && Math.ceil(-now / 1000) < this.beeps) { this.beeps = Math.ceil(-now / 1000); if (this.beeps <= 3 && this.beeps > 0) { this.banner(String(this.beeps), ''); sfx.count(); } }
    if (this.beeps && now >= 0 && !this.fresh) { this.beeps = 0; if (now < 1500) { this.banner('Go!', ''); sfx.go(); } }
    const inp = own ? this.hands() : null;
    if (own && now >= 0 && !S.over) this.drive(own, inp, now);
    this.cars.forEach((k, i) => {
      const go = Math.exp(-7 * dt); k.off.x *= go; k.off.z *= go; k.off.h *= go; if (!k.on) return this.view.put(i, null, dt);
      if (i !== me && k.news) { const a = this.shown(k, now), q = locate(t, a.x, a.z, Math.hypot(a.x - k.c.x, a.z - k.c.z) > 15 ? undefined : k.c.i); Object.assign(k.c, { x: a.x, z: a.z, h: a.h, vx: a.vx, vz: a.vz, dist: a.dist, i: q.i, s: q.s, d: q.d, road: q.h }); if (hover(k.c, t, q, dt) === 'land') this.view.touchdown(i, k.c.thump); k.steer = clamp(k.news[6] / 1.5, -1, 1); k.bits = k.news[8]; } else if (i === me) { k.steer = k.c.steer; k.bits = bitsOf(k.c, S.fin); }
      const c = k.c, along = Math.cos(c.h - c.road || 0), up = c.air ? clamp(c.vy / Math.max(12, speed(c)), -0.35, 0.35) : t.lively ? c.slope * along : (spot(t, c.s + 1.5).y - spot(t, c.s - 1.5).y) / 3 * along; this.view.put(i, { x: c.x, y: i === me || t.lively ? c.y : lerpTo(k, c.y, dt), air: c.air > 0, floor: c.y - c.up, tilt: t.hilly ? grade(t, c.s) * along : 0, z: c.z, h: c.h, s: c.s, v: Math.max(0, speed(c)), steer: k.steer, up: Math.atan(up), bits: k.bits }, dt);
      const w = this.view.cars && this.view.cars[i]; if (w) w.s = c.s;
    });
    this.view.walk(now, dt); this.dress(now, dt);
    // Nobody of ours is driving: follow whoever is in front, as on television.
    let at = me, how = 'chase'; if (!own || (S.fin && now - S.fin.time > 2600)) { const l = this.standing(); at = own && !S.over ? me : l.find((i) => !S.done[i]) ?? l[0]; how = own ? 'win' : now < 0 ? 'grid' : 'side'; } else if (now < 0) how = 'grid';
    this.view.update(dt, at, how, clamp((now + 6000) / 3000, 0, 1));
    const c = this.cars[at] && this.cars[at].c, v = c ? Math.max(0, speed(c)) / TOP : 0;
    if (S.over || S.wait) hushEngine(); else this.hum(v, own ? 1 : 0.6, { turbo: this.cars[at] && this.cars[at].bits & BITS.turbo ? 1 : 0, slide: c && Math.abs(c.hold) > 0.35 ? 1 : 0, rough: this.cars[at] && this.cars[at].bits & BITS.off ? 1 : 0 });
    if (inp) { $('r-left').classList.toggle('on', inp.brake || inp.steer < 0); $('r-right').classList.toggle('on', inp.brake || inp.steer > 0); }
    this.hud();
  }
  /** My own car, tick by tick, up to now. */
  drive(own, inp, now) {
    const S = this.S, t = this.t, c = own.c, p = S.players[S.me], target = Math.floor(now / TICK), much = this.helper.has(p.id) ? 1 : guided(p.boost), help = much > 0 || S.fin;
    if (this.ran > target + 30) { this.ran = target; this.sent = 0; } // the clock was turned back: do not stand still until it is there again
    if (target - this.ran > 45) this.ran = target - 45; // the phone was busy with something else: the clock did not wait
    const rest = this.cars.filter((k) => k !== own && k.on && !S.heats).map((k) => k.c), lead = S.heats ? 0 : Math.max(0, ...rest.map((q) => q.dist)), top = () => (S.fin ? 0.6 : this.pace(c) * faster(p.boost) * mercy(lead - c.dist));
    while (this.ran < target) {
      const at = ++this.ran * TICK, was = c.dist, ev = this.move(c, inp, t, { top: top() * slipstream(c, rest), at }, help, much);
      for (const e of ev) this.felt(e, c);
      this.extra(c, at);
      // Facing the wrong way for a while: someone picks the car up and puts it down again.
      this.lost = Math.cos(c.h - c.road) < -0.2 && c.spin <= 0 ? this.lost + 1 : 0; if (this.lost > this.patience) { this.lost = 0; const q = spot(t, c.s, c.d * 0.4); Object.assign(c, { x: q.x, z: q.z, h: q.h, vx: 0, vz: 0, hold: 0, air: 0, slope: null }); this.view.thud(S.me); this.toast('That way!', p.color); }
      const n = Math.floor(c.dist / t.len); if (n > this.lap.n && c.dist > 0 && !S.fin) this.crossed(n, at - ((c.dist - n * t.len) / Math.max(0.01, c.dist - was)) * TICK);
    }
    if (now - this.sent > 48) { this.sent = now; this.send(p.id, { t: 'pos', n: S.id, c: this.parcel(c, this.ran * TICK, bitsOf(c, S.fin)) }, true); }
  }
  /** One tick of my car. help: the computer steers along, this much. */
  move(c, inp, t, o, help, much) { return stepCar(c, help ? (this.S.fin ? autopilot(c, t, undefined, 0, 0, null, o.at / 1000) : { ...helped(inp.steer, c, t, much, o.at), ...(inp.brake && { steer: 0, brake: true }) }) : inp, t, o); }
  parcel(c, at, bits) { return pack(c, at, bits); }
  /** Ticks that somebody may drive the wrong way, and what to tell a beginner. */
  get patience() { return 100; }
  get hint() { return 'Hold left or right to steer'; }
  /** What a car sounds like. */
  hum(v, volume, o) { engine(v, volume, o); }
  /** For other kinds of races: extra speed, what else happens to my car each tick, and what else there is to draw. */
  pace() { return 1; }
  extra() {}
  dress() {}
  felt(e, c) { if (e === 'wall') { sfx.wall(clamp(speed(c) / TOP, 0.2, 1)); this.view.thud(this.S.me); } else if (e === 'spark') sfx.spark(Math.abs(c.hold) > 1); else if (e === 'turbo') sfx.turbo(); else if (e === 'pad') sfx.pad(); else if (e === 'jump') sfx.jump(); else if (e === 'land') { sfx.land(clamp(c.thump / 14, 0.25, 1)); this.view.touchdown(this.S.me, c.thump, true); } else if (e === 'bonk') { sfx.bonk(); this.view.bonked(c.met); this.view.thud(this.S.me); } }
  crossed(n, at) {
    const S = this.S, L = this.lap; if (L.at !== null) { const lap = at - L.at; L.best = L.best ? Math.min(L.best, lap) : lap; if (n < S.laps) this.view.float(this.cars[S.me].c.x, this.cars[S.me].c.y + 4, this.cars[S.me].c.z, lapTime(lap)); } L.n = n; L.at = at;
    if (n >= S.laps) {
      S.fin = { time: at, best: L.best }; this.tell(); setHurry(1); sfx.home(); this.view.cheer(S.me);
      const place = 1 + S.done.filter((d, i) => d && i !== S.me && (!S.heats || this.cars[i].news) && d.time < at).length; this.banner(S.heats ? lapTime(at) : NTH[place] + '!', S.heats ? 'Your time' : lapTime(at));
    } else if (n === S.laps - 1) { this.banner('Last lap!', ''); sfx.last(); setHurry(); } else sfx.lap();
  }

  // ---------- on the screen ----------
  /** Everyone's index, the leader first. */
  standing() {
    const S = this.S, done = (i) => (S.heats ? null : S.done[i] || (i === S.me ? S.fin : null)); return this.cars.map((_, i) => i).filter((i) => this.cars[i].on).sort((a, b) => { const p = done(a), q = done(b); return p && q ? p.time - q.time : p ? -1 : q ? 1 : this.cars[b].c.dist - this.cars[a].c.dist; });
  }
  hud(fresh) {
    const S = this.S, now = this.clock(); if (this.demo) return; const t = performance.now(); if (!fresh && t - (this.drawn || 0) < 120) return; this.drawn = t;
    const l = this.standing(), at = S.me >= 0 ? S.me : l[0], c = this.cars[at] && this.cars[at].c, n = clamp(Math.floor(c ? c.dist / this.t.len : 0) + 1, 1, S.laps), text = S.wait ? this.t.name : `Lap ${n}/${S.laps}`;
    if ($('round').textContent !== text) $('round').textContent = text;
    $('clock').hidden = false; $('clock').classList.remove('hurry'); $('clock').textContent = lapTime(S.fin ? S.fin.time : Math.max(0, now)).slice(0, -1);
    const key = l.join() + S.done.map((d) => (d ? 1 : 0)).join(''); if (fresh || key !== this.listed) { this.listed = key; $('chips').replaceChildren(...l.map((i, k) => { const p = S.players[i], d = el('div', 'chip' + (i === S.me ? ' me' : '') + (!S.heats && S.done[i] ? ' locked' : '')); d.style.setProperty('--c', css(COLORS[p.color % 8].hex)); d.style.setProperty('--hp', '100%'); d.append(el('span', '', k + 1), el('b', '', p.name)); return d; })); }
    const own = l.indexOf(S.me); $('r-pos').hidden = own < 0 || now < 0 || l.length < 2; if (own >= 0) { $('r-pos').children[0].textContent = own + 1; $('r-pos').children[1].textContent = NTH[own + 1].slice(1); }
    $('r-left').hidden = $('r-right').hidden = S.me < 0 || !!S.fin || !!S.over;
    const left = S.close ? Math.ceil((S.close - t) / 1000) : 0, tip = S.over ? '' : S.hold ? `Waiting for ${S.hold.who.map((i) => S.players[i].name).join(' and ') || 'the host'}` : left > 0 && S.me >= 0 && !S.fin ? `${left} seconds left` : S.me >= 0 && !S.fin && !this.touched && now > -3400 && !S.wait ? this.hint : S.fin && !S.heats && S.players.some((p, i) => !p.bot && i !== S.me && !S.done[i]) ? `Waiting for the others${left > 0 ? `, ${left} s` : ''}` : S.me < 0 && !S.players.some((p) => this.seats.has(p.id)) && this.seats.size ? 'You are in the next race' : '';
    $('status').hidden = !tip; $('status').textContent = tip; this.map();
  }
  /** The track from above, with everyone on it. */
  map() {
    const S = this.S, t = this.t, cv = $('r-map'), g = cv.getContext('2d'), size = 200; if (cv.width !== size) cv.width = cv.height = size;
    const x0 = Math.min(...t.x), x1 = Math.max(...t.x), z0 = Math.min(...t.z), z1 = Math.max(...t.z), k = (size - 36) / Math.max(x1 - x0, z1 - z0), X = (x) => size / 2 + (x - (x0 + x1) / 2) * k, Z = (z) => size / 2 + (z - (z0 + z1) / 2) * k;
    g.clearRect(0, 0, size, size); g.lineJoin = 'round'; for (const [w, c] of [[17, 'rgba(20, 8, 14, .75)'], [9, '#fdf6e6']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let i = 0; i < t.n; i += 3) g.lineTo(X(t.x[i]), Z(t.z[i])); g.closePath(); g.stroke(); }
    const a = spot(t, 0, -t.wide * 1.6), b = spot(t, 0, t.wide * 1.6); g.lineWidth = 6; g.strokeStyle = '#c9302b'; g.beginPath(); g.moveTo(X(a.x), Z(a.z)); g.lineTo(X(b.x), Z(b.z)); g.stroke();
    for (const i of this.standing().reverse().filter((i) => i !== S.me).concat(S.me < 0 ? [] : S.me)) { const c = this.cars[i].c, r = i === S.me ? 13 : 9; g.beginPath(); g.arc(X(c.x), Z(c.z), r, 0, 7); g.fillStyle = css(COLORS[S.players[i].color % 8].hex); g.fill(); g.lineWidth = i === S.me ? 5 : 3; g.strokeStyle = i === S.me ? '#fff' : '#23151b'; g.stroke(); }
  }

  // ---------- the results ----------
  summary() {
    const S = this.S, rows = S.over.rows.map((r) => ({ ...r, p: S.players[r.i] })), w = rows[0], aw = [], full = rows.filter((r) => r.time);
    const fast = rows.filter((r) => r.best).sort((a, b) => a.best - b.best)[0]; if (fast) aw.push(['Fastest lap', fast.p, lapTime(fast.best)]);
    let near = null; for (let k = 1; k < full.length; k++) { const gap = full[k].time - full[k - 1].time; if (!near || gap < near.gap) near = { gap, a: full[k - 1], b: full[k] }; } if (near && near.gap < 1500) aw.push(['Photo finish', near.a.p, `${(near.gap / 1000).toFixed(2)} s before ${near.b.p.name}`]);
    return { title: rows.length > 1 ? `${w.p.name} wins!` : w.time ? lapTime(w.time) : 'Out of time', rows: rows.map((r) => ({ p: r.p, note: r.time ? '' : `${r.short} m to go`, score: r.time ? lapTime(r.time) : '–' })), awards: aw, again: null };
  }
  speaker() { const S = this.S; return S && S.me >= 0 ? S.players[S.me].id : [...this.seats][0]; }
}
/** Heights of other cars come from the road under them, which is a little rough. */
function lerpTo(k, y, dt) { k.y = k.y === undefined || Math.abs(k.y - y) > 3 ? y : k.y + (y - k.y) * Math.min(1, dt * 10); return k.y; }
