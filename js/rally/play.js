// One device's side of Sleigh Rally: point where you want to go, throw, and give it all you
// have. And in between the races: who has how many canes, and what to take from the workshop.
import { $, el, clamp } from '../play.js';
import { Drive } from '../race/play.js';
import { BITS, skill } from '../race/car.js';
import { packToo } from '../audio.js';
import { rally as sfx, glide } from './sounds.js';
import { COLORS, css } from '../models.js';
import { getTrack, locate, wrap } from '../race/track.js';
import { BACK, BALLS, BEST, FULL, LIGHT, MORE, OUT, PARTS, REGROW, STAYS, TREATS, WRECK, fit, step, chase, think, ram, toss, hits, splat, spent, treatAt, enjoy, kindOf, parcel, tough, caneAt, drop, onto, bang, holds, may } from './sim.js';

const TRAIL = 54, SLOP = 9; // px: the stick comes along when the thumb goes further than this; less than that says nothing
const HOLD = 700; // ms that a sleigh goes on turning after the thumb has gone
const KEY = 'mat-rally'; // has this phone explained how it works?
const NTH = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'), many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, cane = () => el('i', 'ra-cane'), plus = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '');

export class RallyDrive extends Drive {
  leave() { super.leave(); this.K = null; this.box.hidden = this.pad.hidden = this.cardEl.hidden = this.introEl.hidden = true; }
  enter() { super.enter(); this.box.hidden = false; }

  // ---------- thumbs ----------
  bindControls() {
    this.turns = new Map(); this.stick = null; this.last = null; this.firing = this.boosting = this.laying = false; const cv = this.view.canvas, live = () => this.active && !this.demo && this.S && !this.S.over && this.introEl.hidden;
    this.box = el('div'); this.box.id = 'rally'; this.box.hidden = true; $('race').append(this.box);
    this.pad = el('div', 'ra-pad'); this.nub = el('i'); this.pad.append(this.nub); this.pad.hidden = true;
    const button = (cls, icon, name, on) => {
      const b = el('button', 'ra-b ' + cls), n = el('small', '', name); b.type = 'button'; b.append(el('span', '', icon), n); b.setAttribute('aria-label', name); b.note = el('u'); b.append(b.note); this.box.append(b); const off = () => { on(false); b.classList.remove('on'); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!live()) return; try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.touched = true; on(true); b.classList.add('on'); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); return b;
    };
    // Two buttons for whoever would rather turn left and right. They are one field, so that a thumb can slide from one to the other.
    this.wheel = el('div', 'ra-wheel'); this.wheel.append(el('i'), el('i')); this.wheel.hidden = true; this.box.append(this.wheel); const side = (e) => { const r = this.wheel.getBoundingClientRect(); this.turns.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1); };
    this.wheel.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!live()) return; try { this.wheel.setPointerCapture(e.pointerId); } catch { /* already gone */ } $('emotes').hidden = true; this.touched = true; side(e); }); this.wheel.addEventListener('pointermove', (e) => { if (this.turns.has(e.pointerId)) side(e); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) this.wheel.addEventListener(k, (e) => this.turns.delete(e.pointerId));
    this.dropEl = button('ra-drop', PARTS.drop.icon, 'Drop', (v) => { this.laying = v; }); this.boostEl = button('ra-boost', TREATS.boost.icon, 'Boost', (v) => { this.boosting = v; }); this.fireEl = button('ra-fire', TREATS.snow.icon, 'Throw', (v) => { this.firing = v; });
    this.purseEl = el('div', 'ra-purse'); this.purseEl.append(cane(), (this.purseN = el('b'))); this.purseEl.hidden = true; this.cardEl = el('div', 'ra-card'); this.introEl = el('div', 'ra-card ra-intro'); this.cardEl.hidden = this.introEl.hidden = true; this.box.append(this.purseEl, this.pad, this.cardEl, this.introEl);
    cv.addEventListener('pointerdown', (e) => { if (!live()) return; $('emotes').hidden = true; if (this.stick || this.turning) return; try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.touched = true; this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointermove', (e) => { const q = this.stick; if (!q || q.id !== e.pointerId) return; q.x = e.clientX; q.y = e.clientY; const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); if (d > TRAIL) { q.ox = q.x - (dx / d) * TRAIL; q.oy = q.y - (dy / d) * TRAIL; } if (d > SLOP) this.last = { aim: Math.atan2(dx, -dy), t: Infinity }; });
    const up = (e) => { if (!this.stick || this.stick.id !== e.pointerId) return; this.stick = null; if (this.last) this.last.t = performance.now(); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, up);
    window.addEventListener('keydown', (e) => { if (!live() || /INPUT/.test(e.target.tagName || '')) return; if (/^(Arrow|Space|Shift|Key[WASDE])/.test(e.code)) { this.keys.add(e.code); this.touched = true; if (!/^(Key|Shift)/.test(e.code)) e.preventDefault(); } });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.turns.clear(); this.stick = null; this.firing = this.boosting = this.laying = false; });
  }
  /** How this phone steers, see `steer` in js/games.js: by pointing, or with a button for left and one for right. */
  get turning() { return this.way === 'turn'; }
  setWay(way) { if (way === this.way) return; this.way = way; this.stick = this.last = null; this.turns.clear(); this.touched = false; }
  /** Up on the screen is always the same way in the world, so what you point at is where you go. With the buttons, left and right are those of whoever sits in the sleigh. */
  hands() {
    const on = (...k) => k.some((c) => this.keys.has(c)), x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), y = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), more = { boost: this.boosting || on('ShiftLeft', 'ShiftRight'), fire: this.firing || on('Space'), drop: this.laying || on('KeyE'), steer: 0, brake: false }; let aim = null;
    if (this.turning) return { aim, turn: Math.sign([...this.turns.values()].reduce((a, v) => a + v, x)), ...more };
    if (x || y) aim = Math.atan2(x, y); else if (this.last && (this.stick || performance.now() - this.last.t < HOLD)) aim = this.last.aim;
    return { aim, ...more };
  }

  // ---------- what the host says ----------
  begin(m) {
    packToo('rally'); const old = this.S && this.S.id === m.race.id && m.t === 'snap' && this.cars[this.S.me], was = old && old.c, r = m.rally, note = this.note; this.know(m.M); this.K = { boxes: r.boxes.slice(), canes: r.canes.slice(), balls: r.balls.slice(), drops: r.drops.slice(), spilt: r.spilt.slice(), n: Math.floor(Math.random() * 9e5), sore: 0 }; this.cardEl.hidden = true; if (!this.S || this.S.id !== m.race.id) this.closeIntro();
    const mine = m.race.players.find((p) => this.seats.has(p.id)); if (mine && m.clock < -800 && this.isNew()) this.send(mine.id, { t: 'read', n: m.race.id }); // before the landscape: on a slow phone that takes so long that the others would have left
    this.note = ''; super.begin(m); this.note = note; const S = this.S, kit = (i) => this.M.men[S.players[i].id].kit;
    this.cars.forEach((k, i) => { const l = m.cars[i], bits = l ? l[8] : 0; fit(k.c, l && l.length > 9 ? l[9] : FULL, kit(i)); k.bits = bits; if (bits & MORE.out || k.c.hp <= 0) k.c.out = OUT / 2; this.view.equip(i, kit(i)); }); if (was) for (const q of ['balls', 'mines', 'fuel', 'safe', 'out', 'hp']) this.cars[S.me].c[q] = was[q];
    this.last = this.stick = null; this.view.furnishRoad(this.t); this.buttons(); this.count(); const { r: k, of } = this.M; if (of > 1 && this.clock() < -3600 && !this.demo) this.banner(this.t.name, [k + 1 === of ? 'The last race' : `Race ${k + 1} of ${of}`, !k && note].filter(Boolean).join('. '));
  }
  /** What the referee knows about everybody: a copy, or on his own phone it would change by itself. */
  know(M) { if (M) this.M = JSON.parse(JSON.stringify(M)); }
  handle(m) {
    const S0 = this.S; if ((m.t === 'card' || m.t === 'shop') && S0 && m.n === S0.id) return this.pause(m); if (m.t === 'over' && S0 && m.n === S0.id) { this.know(m.M); this.cardEl.hidden = true; }
    super.handle(m); const S = this.S, K = this.K; if (!S || !K || m.n !== S.id) return; const mine = m.i === S.me, p = S.players[m.i], by = S.players[m.by];
    if (m.t === 'toss') { if (m.e.by !== S.me) { K.balls.push({ ...m.e }); if (this.near(m.e.by)) sfx.toss(0.5); } }
    else if (m.t === 'hit') { K.balls = K.balls.filter((e) => e.id !== m.e); if (!mine) { this.view.splat(m.i); if (m.by === S.me) sfx.got(); else if (this.near(m.i)) sfx.splat(0.5 - this.gap(m.i) / 100); } }
    else if (m.t === 'drop') { if (m.e.by !== S.me) { K.drops.push({ ...m.e }); if (this.near(m.e.by)) sfx.drop(0.5); } }
    else if (m.t === 'bang') { const e = K.drops.find((q) => q.id === m.e); K.drops = K.drops.filter((q) => q !== e); if (e) { this.view.bang(e.x, e.z); if (this.near(m.i)) sfx.bang(0.6); } if (m.by === S.me) sfx.got(); }
    else if (m.t === 'got') { K.boxes[m.k] = m.back; this.view.taken(m.k); }
    else if (m.t === 'cane') { if (m.k < 0) K.spilt = K.spilt.filter((e) => e.id !== m.k); else K.canes[m.k] = m.back; this.count(m.purse); }
    else if (m.t === 'ready') { this.ready1 = new Set(m.ids); this.foot(); }
    else if (m.t === 'wreck') {
      K.spilt.push(...m.l.map((e) => ({ ...e }))); this.count(m.purse); if (!mine) { this.view.wreck(m.i); if (this.near(m.i)) sfx.crack(0.7); } this.view.scatter(m.l);
      if (by && m.by === S.me) { this.toast(`You wrecked ${p.name}! +${WRECK} canes 💥`, p.color); sfx.got(); } else if (by && (mine || S.me < 0)) this.toast(`${by.name} wrecked ${mine ? 'you' : p.name}! 💥`, by.color); if (mine && m.l.length) this.toast(`You dropped ${many(m.l.length, 'cane')}`, p.color);
    }
  }
  /** How many canes everybody has, as the referee counts them. */
  count(l) {
    const S = this.S; if (l) S.players.forEach((p, i) => { this.M.men[p.id].canes = l[i]; }); const me = S.players[S.me], n = me ? this.M.men[me.id].canes : 0; this.purseEl.hidden = !me || !!S.over || !!this.demo; if (this.purseEl.shows === n) return;
    this.purseN.textContent = n; if (this.purseEl.shows !== undefined && l) { this.purseEl.classList.remove('up', 'down'); void this.purseEl.offsetWidth; this.purseEl.classList.add(n > this.purseEl.shows ? 'up' : 'down'); } this.purseEl.shows = n;
  }
  gap(i) { const a = this.cars[i] && this.cars[i].c, l = this.S.me >= 0 ? this.S.me : this.standing()[0], b = this.cars[l] && this.cars[l].c; return a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9; }
  near(i) { return this.gap(i) < 45; }

  // ---------- my sleigh ----------
  move(c, inp, t, o, help, much) {
    const S = this.S, p = S.players[S.me]; if (S.fin) return step(c, think(c, S.me, t, skill('normal'), 'normal', 0, o.at, [], null, true), t, o);
    let aim = inp.aim, turn = inp.turn || 0; if (help && turn) { aim = c.road + turn * 0.9; turn = 0; } if (help) { const road = think(c, S.me, t, skill('normal'), 'normal', 0, o.at, [], null, true).aim, off = aim === null ? 0 : wrap(aim - road); if (Math.abs(off) < 1.9) aim = road + off * (1 - 0.65 * much); }
    return step(c, { aim, turn, boost: inp.boost }, t, { ...o, tough: tough(p.boost), top: (o.top || 1) * chase(Math.max(...this.cars.map((k) => k.c.dist)) - c.dist) });
  }
  parcel(c, at, bits) { return parcel(c, at, bits); }
  get patience() { return 280; }
  get hint() { return matchMedia('(pointer: fine)').matches ? `${this.turning ? 'Left and right arrows' : 'Arrow keys'} steer, space throws, shift is the boost` : this.turning ? 'Hold an arrow to turn your sleigh' : 'Drag your thumb to where you want to go'; }
  /** Who else is on the road and can be hit. */
  foes() { const S = this.S; return this.cars.map((k, i) => (i === S.me || !k.on || S.done[i] || k.bits & (BITS.done | MORE.out | MORE.safe) ? null : { i, x: k.c.x, z: k.c.z, vx: k.c.vx, vz: k.c.vz, armour: k.c.kit.armour })).filter(Boolean); }
  extra(c, at) {
    const S = this.S, K = this.K, me = S.me, p = S.players[me], hard = tough(p.boost), id = () => (me + 1) * 1e6 + (++K.n % 1e6); if (S.fin || c.out > 0) return; let gone = false;
    for (const o of this.foes()) { if (gone || Math.abs(o.x - c.x) > 3 || Math.abs(o.z - c.z) > 3) continue; const r = ram(c, o, o.i, hard); if (!r) continue; gone = r.wreck; if (r.into > 1.5 && at - K.sore > 220) { K.sore = at; sfx.ram(clamp(r.into / 14, 0.1, 1)); this.view.clash(me, o.i, r.into); this.ouch(c, r.took); } }
    for (const e of K.balls) if (!gone && hits(e, me, c, at)) { K.balls = K.balls.filter((q) => q !== e); gone = splat(c, e, hard); this.send(p.id, { t: 'hit', n: S.id, e: e.id }); this.view.splat(me); sfx.splat(1); this.ouch(c, c.took); break; }
    for (const e of K.drops) if (!gone && onto(e, me, c)) { K.drops = K.drops.filter((q) => q !== e); gone = bang(c, e, hard); this.send(p.id, { t: 'bang', n: S.id, e: e.id }); this.view.bang(e.x, e.z); this.view.shake = 1; sfx.bang(1); this.ouch(c, c.took); break; }
    if (gone) return this.fall(c);
    const b = treatAt(c, this.t, K.boxes, at); if (b >= 0) { const kind = kindOf(b); K.boxes[b] = at + BACK; enjoy(c, kind); this.view.taken(b); sfx[kind](); this.view.tell(me, `${TREATS[kind].icon} ${TREATS[kind].done}`); this.send(p.id, { t: 'box', n: S.id, k: b }); }
    const q = caneAt(c, this.t, K.canes, at); if (q >= 0) { K.canes[q] = at + REGROW; this.sweet(c, q); } for (const e of K.spilt) if (Math.hypot(e.x - c.x, e.z - c.z) < 2.2) { K.spilt = K.spilt.filter((o) => o !== e); this.sweet(c, e.id); break; }
    if (this.throwing.fire) { const e = toss(c, me, id(), at, this.t, this.foes()); if (e) { K.balls.push(e); this.send(p.id, { t: 'toss', n: S.id, e }); sfx.toss(1); this.view.recoil(me); } }
    if (this.throwing.drop) { const e = drop(c, me, id(), at); if (e) { K.drops.push(e); this.send(p.id, { t: 'drop', n: S.id, e }); sfx.drop(1); } }
  }
  /** Picked up a candy cane. One after the other they sound higher and higher. */
  sweet(c, k) { const S = this.S, now = performance.now(); this.row = now - (this.rowAt || 0) < 1200 ? this.row + 1 : 0; this.rowAt = now; sfx.cane(this.row); this.view.sweet(c.x, c.z); this.send(S.players[S.me].id, { t: 'cane', n: S.id, k }); }
  ouch(c, much) { if (much > 1) { this.view.shake = Math.min(0.9, this.view.shake + 0.15 + much / 50); this.view.float(c.x, 3, c.z, '-' + Math.round(much), 'ra-ouch'); } }
  /** My sleigh is a heap of wrapping paper. */
  fall(c) { const S = this.S; this.send(S.players[S.me].id, { t: 'wreck', n: S.id, by: c.by, s: Math.round(c.s), d: Math.round(c.d) }); this.view.wreck(S.me); this.view.shake = 1.2; sfx.crack(1); }
  felt(e, c) {
    if (e === 'wreck') this.fall(c); else if (e === 'crash') { sfx.ram(1); this.ouch(c, c.took); } else if (e === 'back') { this.last = null; sfx.back(); } else if (e === 'turbo') sfx.boosts();
    else if (e === 'empty' || e === 'nope') { sfx.empty(); const b = this.boostEl.classList; b.remove('nope'); void this.boostEl.offsetWidth; b.add('nope'); } else super.felt(e, c);
  }
  /** Runners over the snow, and little bells. */
  hum(v, volume, o) { glide(v, volume, o); }

  // ---------- on the screen ----------
  drive(own, inp, now) { this.throwing = inp; super.drive(own, inp, now); }
  frame(dt) { super.frame(dt); if (this.S && !this.introEl.hidden && !this.S.hold && this.clock() > -3000 && performance.now() - this.readAt > 1500) { this.closeIntro(); super.ready(); } /* they have waited long enough */ if (!this.cardEl.hidden) this.foot(true); }
  dress(now) {
    const S = this.S, K = this.K, me = S.me, at = S.wait ? -6000 : now; K.balls = K.balls.filter((e) => !spent(e, at)); K.drops = K.drops.filter((e) => at - e.t0 < STAYS); K.spilt = K.spilt.filter((e) => e.till > at); this.view.treats(K.boxes, at); this.view.sweets(this.t, K.canes, K.spilt, at); this.view.mines(K.drops, me); this.view.flying(K.balls, at, this.foes());
    this.cars.forEach((k, i) => { const w = this.view.cars[i]; if (!w) return; if (i !== me && k.news && k.news.length > 9) k.c.hp = k.news[9]; w.hp = k.c.hp / FULL; w.out = i === me ? k.c.out > 0 : !!(k.bits & MORE.out); w.safe = i === me ? k.c.safe > 0 : !!(k.bits & MORE.safe); w.vx = k.c.vx; w.vz = k.c.vz; w.home = !!S.done[i]; });
    this.view.point(me, me >= 0 && !S.fin && !S.over && this.last && (this.stick || performance.now() - this.last.t < HOLD) ? this.last.aim : null); this.buttons();
  }
  buttons() {
    const S = this.S, own = S && this.cars[S.me], on = !!own && !S.fin && !S.over && !this.demo; this.fireEl.hidden = this.boostEl.hidden = !on; this.dropEl.hidden = !on || !holds(own.c.kit); const q = this.stick; this.pad.hidden = !on || !q; this.wheel.hidden = !on || !this.turning; if (!on) this.turns.clear();
    if (!on) return; const c = own.c, put = (k, v, go) => { if (this[k] !== v) { this[k] = v; go(v); } }, dots = (b, n, of) => { b.note.textContent = '●'.repeat(n) + '○'.repeat(Math.max(0, of - n)); b.classList.toggle('none', !n); };
    put('ballsShown', c.balls, (n) => dots(this.fireEl, n, BALLS)); put('minesShown', c.mines * 10 + holds(c.kit), () => dots(this.dropEl, c.mines, holds(c.kit)));
    if (this.turning) { const l = [...this.turns.values()]; put('leftShown', l.includes(-1) || this.keys.has('ArrowLeft'), (v) => this.wheel.children[0].classList.toggle('on', v)); put('rightShown', l.includes(1) || this.keys.has('ArrowRight'), (v) => this.wheel.children[1].classList.toggle('on', v)); }
    put('fuelShown', Math.round(c.fuel * 25) * 4, (n) => this.boostEl.style.setProperty('--full', n + '%')); put('emptyShown', c.spent || (c.fuel < LIGHT && !c.burn), (v) => this.boostEl.classList.toggle('none', v));
    if (q) { this.pad.style.transform = `translate(${q.ox}px,${q.oy}px)`; this.nub.style.transform = `translate(${q.x - q.ox}px,${q.y - q.oy}px)`; this.pad.style.setProperty('--c', css(COLORS[S.players[S.me].color % 8].hex)); }
  }
  hud(fresh) { super.hud(fresh); if (this.demo || !this.S) return; const l = this.standing(); [...$('chips').children].forEach((e, k) => { const c = this.cars[l[k]]; if (c) e.style.setProperty('--hp', Math.round(clamp(c.c.hp ?? FULL, 0, FULL)) + '%'); }); }

  // ---------- the first time on this phone ----------
  /** While somebody reads how it works, the start waits: for a while. */
  ready() {
    const S = this.S, p = S.players[S.me]; if (!p || !this.isNew() || this.clock() > -800) return super.ready(); this.fresh = 0; this.send(p.id, { t: 'read', n: S.id }); if (this.introEl.hidden) { this.readAt = performance.now(); this.intro(); }
  }
  isNew() { if (this.demo || document.visibilityState === 'hidden') return false; try { return !localStorage.getItem(KEY); } catch { return false; /* or it would come every time */ } }
  intro() {
    const mouse = matchMedia('(pointer: fine)').matches, sheet = el('div', 'sheet'), row = (icons, ...text) => { const r = el('p'), t = el('span'); r.append(icons, t); t.append(...text); return r; }, sign = (cls, icon) => el('i', 'ra-sign ' + cls, icon), b = (t) => el('b', '', t);
    const ways = el('div', 'ra-ways'), way = (k, name, cls) => { const w = el('button', k === (this.way || 'point') ? 'on' : ''); w.type = 'button'; w.append(el('i', cls), el('span', '', name)); w.onclick = () => { sfx.tap(); this.on.steer(k); for (const q of ways.children) q.classList.toggle('on', q === w); }; return w; }; ways.append(way('point', mouse ? 'Arrow keys point' : 'Drag to where you want to go', 'ra-w1'), way('turn', mouse ? 'Left and right arrow turn' : 'Buttons for left and right', 'ra-w2'));
    const road = el('div', 'ra-road'); road.append(...['snow', 'heal', 'boost'].map((k) => { const d = el('div'); d.append(sign('ra-t-' + k, TREATS[k].icon), el('small', '', TREATS[k].does)); return d; }));
    const go = el('button', 'big green', 'Got it!'); go.type = 'button'; go.onclick = () => { sfx.tap(); try { localStorage.setItem(KEY, '1'); } catch { /* then it is shown again */ } this.closeIntro(); super.ready(); };
    const left = el('div'), right = el('div'); left.append(el('h3', '', 'How do you want to steer?'), ways, row(sign('ra-t-boost', TREATS.boost.icon), b('Hold to boost. '), `Empty? Let go, and it fills up again.${mouse ? ' (Shift)' : ''}`), row(sign('ra-t-snow', TREATS.snow.icon), b('Throw snowballs '), `at whoever is in front of you.${mouse ? ' (Space)' : ''}`));
    right.append(el('h3', '', 'On the road'), road, row(cane(), b('Candy canes win! '), 'You get them for your place, for wrecking others, and from the road.')); const two = el('div', 'ra-two'); two.append(left, right); sheet.append(el('h2', '', 'Sleigh Rally'), two, go); this.introEl.replaceChildren(sheet); this.introEl.hidden = false;
  }
  closeIntro() { if (this.introEl.hidden) return; this.introEl.hidden = true; this.introEl.replaceChildren(); }

  // ---------- between the races ----------
  /** The race is over: first how everybody did, then the workshop. */
  pause(m) {
    const S = this.S, was = this.M && this.M.shop; this.know(m.M); const again = S.over; S.over = S.over || { t: 'card' }; S.close = 0; this.until = m.left ? performance.now() + m.left : 0; if (this.demo) return; this.closeIntro(); this.touches.clear(); this.stick = null; this.firing = this.boosting = this.laying = false; this.buttons(); this.count(); if (m.ready) this.ready1 = new Set(m.ready);
    $('banner').hidden = true; $('toasts').replaceChildren(); if (m.t === 'card') { this.showCard(); if (!again) sfx.card(); } else this.showShop(was);
  }
  sheet(cls, ...inside) { const s = el('div', 'sheet ' + cls); s.append(...inside, (this.footEl = el('div', 'ra-foot'))); const was = this.cardEl.hidden ? '' : this.cardEl.kind; this.cardEl.kind = cls; if (was !== cls) { this.cardAt = performance.now(); s.classList.add('in'); } else s.scrollTop = this.cardEl.firstChild ? this.cardEl.firstChild.scrollTop : 0; this.cardEl.replaceChildren(s); this.cardEl.hidden = false; this.footed = ''; this.foot(); }
  showCard() {
    const S = this.S, { men, r, of } = this.M, l = S.players.map((p) => ({ p, m: men[p.id] })).sort((a, b) => b.m.canes - a.m.canes || a.m.race.place - b.m.race.place), first = l.find((q) => q.m.race.place === 1), t = el('table'), head = el('tr'), th = (...x) => { const h = el('th'); h.append(...x); return h; };
    const total = el('td'); total.append(cane()); head.append(el('th', '', ''), ...['Place', 'Wrecks', 'Road'].map((n) => el('td', '', n)), total); t.append(head);
    for (const { p, m } of l) { const q = m.race, tr = el('tr', this.seats.has(p.id) ? 'mine' : ''), road = q.road - q.lost; tr.style.setProperty('--c', css(COLORS[p.color % 8].hex)); const place = el('td'); place.append(el('small', '', NTH[q.place]), ' ' + plus(q.prize)); tr.append(th(p.name), place, el('td', '', plus(q.wreck)), el('td', road < 0 ? 'less' : '', plus(road)), el('td', 'sum', String(m.canes))); t.append(tr); }
    this.sheet('ra-scores', el('p', '', `Race ${r + 1} of ${of}`), el('h2', '', `${first.p.name} was first!`), t);
  }
  showShop(was) {
    const { shop: W, men, r, of } = this.M, me = W.who.find((w) => this.seats.has(w.id) && !w.bot), kit = me && men[me.id].kit, at = me ? W.order.indexOf(me.id) : -1, mine = me && !W.picks[me.id] && at < W.open, now = W.who.filter((w, k) => k < W.open && !W.picks[w.id]), taken = me && W.picks[me.id];
    const line = el('div', 'ra-line'); line.append(...W.who.map((w, k) => { const d = el('div', (k < W.open && !W.picks[w.id] ? 'now ' : '') + (me === w ? 'me' : '')); d.style.setProperty('--c', css(COLORS[w.color % 8].hex)); d.append(el('b', '', w.name), el('span', '', W.picks[w.id] ? PARTS[W.picks[w.id]].icon : k < W.open ? '…' : '')); return d; }));
    const shelf = el('div', 'ra-shelf'); shelf.append(...Object.entries(PARTS).map(([k, q]) => {
      const have = kit ? kit[k] || 0 : 0, ok = mine && may(kit, W.stock, k), b = el('button', (taken === k ? 'took ' : '') + (W.stock[k] ? '' : 'gone')), pips = el('u'); b.type = 'button'; b.disabled = !ok; b.dataset.part = k; for (let n = 0; n < BEST; n++) pips.append(el('i', n < have ? 'on' : ''));
      b.append(el('span', '', q.icon), el('b', '', q.name), el('small', '', q.does), el('em', '', !W.stock[k] ? 'All gone' : kit && have >= BEST && taken !== k ? 'Best there is' : `${W.stock[k]} left`)); if (me) b.append(pips); b.onclick = () => { if (performance.now() - this.turnAt < 350) return; /* that was meant for something else */ sfx.buy(k); b.classList.add('took'); for (const o of shelf.children) o.disabled = true; this.send(me.id, { t: 'pick', n: this.S.id, k }); }; return b;
    }));
    if (mine && this.turnOf !== this.S.id) { this.turnOf = this.S.id; this.turnAt = performance.now(); sfx.turn(); } else if (was && Object.keys(W.picks).length > Object.keys(was.picks).length && !(taken && !was.picks[me.id])) sfx.other();
    const say = mine ? 'Your turn: take one!' : taken ? `${PARTS[taken].name}. Good choice!` : now.length ? `${now.map((w) => w.name).join(' and ')} ${now.length > 1 ? 'are' : 'is'} choosing` : 'Off we go!'; this.sheet('ra-shop', el('p', '', 'Workshop: fewest canes chooses first'), el('h2', mine ? 'turn' : '', say), line, shelf);
  }
  /** The bottom line of the card: a button, or how long it still takes. */
  foot(tick) {
    if (this.cardEl.hidden || !this.footEl || !this.M) return; const M = this.M, W = M.shop, left = this.until ? Math.max(0, Math.ceil((this.until - performance.now()) / 1000)) : 0, me = this.S.players.find((p) => this.seats.has(p.id)), done = me && this.ready1 && this.ready1.has(me.id), key = `${!!W}${done}`;
    if (key !== this.footed) {
      this.footed = key; this.secs = el('small'); if (W) this.footEl.replaceChildren(el('p', '', `Next: ${getTrack(W.next).name}${M.r + 2 === M.of ? ', the last race' : ''}`), this.secs); else if (!me) this.footEl.replaceChildren(this.secs); else if (done) this.footEl.replaceChildren(el('p', '', 'Waiting for the others…'), this.secs);
      else { const b = el('button', 'big green', 'To the workshop'); b.type = 'button'; b.onclick = () => { if (performance.now() - this.cardAt < 400) return; /* that was still meant for the sleigh */ sfx.tap(); this.send(me.id, { t: 'ready', n: this.S.id }); this.ready1 = new Set([...(this.ready1 || []), me.id]); this.foot(); }; this.footEl.replaceChildren(b, this.secs); }
    } else if (!tick) return;
    const text = !left ? '' : W ? (Object.keys(W.picks).length < W.order.length ? `${left} s left to choose` : '') : `goes on by itself in ${left} s`; if (this.secs.textContent !== text) this.secs.textContent = text;
  }

  // ---------- the results ----------
  summary() {
    const S = this.S, { men, of } = this.M, rows = S.over.rows.map((r) => ({ p: S.players[r.i], r, m: men[S.players[r.i].id] })), aw = [], top = (k) => { const n = Math.max(...rows.map((q) => q.m[k])); return n > 0 ? [rows.find((q) => q.m[k] === n).p, n] : null; }, a = top('wrecks'), b = top('hits'), c = top('sweets'), d = top('lost');
    if (a) aw.push(['Wrecking bauble', a[0], `wrecked ${many(a[1], 'sleigh')}`]); if (b) aw.push(['Best aim', b[0], `${many(b[1], 'snowball')} on target`]); if (c) aw.push(['Sweet tooth', c[0], `picked up ${many(c[1], 'cane')}`]); if (d && d[1] > 1) aw.push(['Poor thing', d[0], `fell to pieces ${times(d[1])}`]); if (of < 2) aw.push(...super.summary().awards);
    return { title: rows.length > 1 ? `${rows[0].p.name} wins!` : many(rows[0].m.canes, 'cane'), note: of > 1 ? `Candy canes after ${of} races` : 'Candy canes', rows: rows.map(({ p, m }) => ({ p, note: of < 2 ? NTH[m.race.place] : m.won ? `won ${many(m.won, 'race')}` : m.wrecks ? many(m.wrecks, 'wreck') : '', score: m.canes })), awards: aw.slice(0, 4), again: null };
  }
}
