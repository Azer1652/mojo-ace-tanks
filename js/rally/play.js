// One device's side of Sleigh Rally: point where you want to go, throw, and give it all you have.
import { $, el, clamp } from '../play.js';
import { Drive } from '../race/play.js';
import { BITS, skill } from '../race/car.js';
import { race as sfx } from '../race/sounds.js';
import { COLORS, css } from '../models.js';
import { wrap } from '../race/track.js';
import { BACK, BALLS, FULL, MORE, OUT, fit, step, chase, think, ram, toss, hits, splat, spent, treatAt, enjoy, kindOf, parcel, tough, TREATS } from './sim.js';

const TRAIL = 54, SLOP = 9; // px: the stick comes along when the thumb goes further than this; less than that says nothing
const HOLD = 700; // ms that a sleigh goes on turning after the thumb has gone

export class RallyDrive extends Drive {
  leave() { super.leave(); this.K = null; this.box.hidden = true; this.pad.hidden = true; }
  enter() { super.enter(); this.box.hidden = false; }

  // ---------- thumbs ----------
  bindControls() {
    this.turns = new Map(); this.stick = null; this.last = null; this.firing = this.boosting = false; const cv = this.view.canvas, live = () => this.active && !this.demo && this.S && !this.S.over;
    this.box = el('div'); this.box.id = 'rally'; this.box.hidden = true; $('race').append(this.box);
    this.pad = el('div', 'ra-pad'); this.nub = el('i'); this.pad.append(this.nub); this.pad.hidden = true;
    const button = (cls, icon, name, on) => {
      const b = el('button', 'ra-b ' + cls), n = el('small', '', name); b.type = 'button'; b.append(el('span', '', icon), n); b.setAttribute('aria-label', name); b.note = n; this.box.append(b); const off = () => { on(false); b.classList.remove('on'); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!live()) return; try { b.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.touched = true; on(true); b.classList.add('on'); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off); return b;
    };
    // Two buttons for whoever would rather turn left and right. They are one field, so that a thumb can slide from one to the other.
    this.wheel = el('div', 'ra-wheel'); this.wheel.append(el('i'), el('i')); this.wheel.hidden = true; this.box.append(this.wheel); const side = (e) => { const r = this.wheel.getBoundingClientRect(); this.turns.set(e.pointerId, e.clientX < r.left + r.width / 2 ? -1 : 1); };
    this.wheel.addEventListener('pointerdown', (e) => { e.preventDefault(); if (!live()) return; try { this.wheel.setPointerCapture(e.pointerId); } catch { /* already gone */ } $('emotes').hidden = true; this.touched = true; side(e); }); this.wheel.addEventListener('pointermove', (e) => { if (this.turns.has(e.pointerId)) side(e); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) this.wheel.addEventListener(k, (e) => this.turns.delete(e.pointerId));
    this.boostEl = button('ra-boost', '🚀', 'Boost', (v) => { this.boosting = v; }); this.fireEl = button('ra-fire', '❄️', 'Throw', (v) => { this.firing = v; }); this.box.append(this.pad);
    cv.addEventListener('pointerdown', (e) => { if (!live()) return; $('emotes').hidden = true; if (this.stick || this.turning) return; try { cv.setPointerCapture(e.pointerId); } catch { /* already gone */ } this.touched = true; this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointermove', (e) => { const q = this.stick; if (!q || q.id !== e.pointerId) return; q.x = e.clientX; q.y = e.clientY; const dx = q.x - q.ox, dy = q.y - q.oy, d = Math.hypot(dx, dy); if (d > TRAIL) { q.ox = q.x - (dx / d) * TRAIL; q.oy = q.y - (dy / d) * TRAIL; } if (d > SLOP) this.last = { aim: Math.atan2(dx, -dy), t: Infinity }; });
    const up = (e) => { if (!this.stick || this.stick.id !== e.pointerId) return; this.stick = null; if (this.last) this.last.t = performance.now(); }; for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, up);
    window.addEventListener('keydown', (e) => { if (!live() || /INPUT/.test(e.target.tagName || '')) return; if (/^(Arrow|Space|Shift|Key[WASD])/.test(e.code)) { this.keys.add(e.code); this.touched = true; if (!/^(Key|Shift)/.test(e.code)) e.preventDefault(); } });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.turns.clear(); this.stick = null; this.firing = this.boosting = false; });
  }
  /** How this phone steers, see `steer` in js/games.js: by pointing, or with a button for left and one for right. */
  get turning() { return this.way === 'turn'; }
  setWay(way) { if (way === this.way) return; this.way = way; this.stick = this.last = null; this.turns.clear(); this.touched = false; }
  /** Up on the screen is always the same way in the world, so what you point at is where you go. With the buttons, left and right are those of whoever sits in the sleigh. */
  hands() {
    const on = (...k) => k.some((c) => this.keys.has(c)), x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), y = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS'), more = { boost: this.boosting || on('ShiftLeft', 'ShiftRight'), fire: this.firing || on('Space'), steer: 0, brake: false }; let aim = null;
    if (this.turning) return { aim, turn: Math.sign([...this.turns.values()].reduce((a, v) => a + v, x)), ...more };
    if (x || y) aim = Math.atan2(x, y); else if (this.last && (this.stick || performance.now() - this.last.t < HOLD)) aim = this.last.aim;
    return { aim, ...more };
  }

  // ---------- what the host says ----------
  begin(m) {
    const old = this.S && this.S.id === m.race.id && m.t === 'snap' && this.cars[this.S.me], was = old && old.c; this.K = { boxes: m.rally.boxes.slice(), balls: m.rally.balls.slice(), n: Math.floor(Math.random() * 9e5), sore: 0 }; super.begin(m);
    this.cars.forEach((k, i) => { const l = m.cars[i], bits = l ? l[8] : 0; fit(k.c, l && l.length > 9 ? l[9] : FULL); k.bits = bits; if (bits & MORE.out || k.c.hp <= 0) k.c.out = OUT / 2; }); if (was) for (const q of ['balls', 'fuel', 'safe', 'out', 'hp']) this.cars[this.S.me].c[q] = was[q];
    this.last = this.stick = null; this.view.furnishRoad(this.t); this.buttons();
  }
  handle(m) {
    super.handle(m); const S = this.S, K = this.K; if (!S || !K || m.n !== S.id) return; const mine = m.i === S.me, p = S.players[m.i], by = S.players[m.by];
    if (m.t === 'toss') { if (m.e.by !== S.me) { K.balls.push({ ...m.e }); if (this.near(m.e.by)) sfx.toss('snowball'); } }
    else if (m.t === 'hit') { K.balls = K.balls.filter((e) => e.id !== m.e); if (!mine) { this.view.splat(m.i); if (m.by === S.me) sfx.yes(); else if (this.near(m.i)) sfx.clash(this.gap(m.i) / 45); } }
    else if (m.t === 'got') { K.boxes[m.k] = m.back; this.view.taken(m.k); }
    else if (m.t === 'wreck') {
      if (!mine) { this.view.wreck(m.i); if (this.near(m.i)) sfx.crack(); }
      if (by && m.by === S.me) { this.toast(`You wrecked ${p.name}! 💥`, p.color); sfx.yes(); } else if (by && (mine || S.me < 0)) this.toast(`${by.name} wrecked ${mine ? 'you' : p.name}! 💥`, by.color);
    }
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
  foes() { const S = this.S; return this.cars.map((k, i) => (i === S.me || !k.on || S.done[i] || k.bits & (BITS.done | MORE.out | MORE.safe) ? null : { i, x: k.c.x, z: k.c.z, vx: k.c.vx, vz: k.c.vz })).filter(Boolean); }
  extra(c, at) {
    const S = this.S, K = this.K, me = S.me, p = S.players[me], hard = tough(p.boost); if (S.fin || c.out > 0) return; let gone = false;
    for (const o of this.foes()) { if (gone || Math.abs(o.x - c.x) > 3 || Math.abs(o.z - c.z) > 3) continue; const r = ram(c, o, o.i, hard); if (!r) continue; gone = r.wreck; if (r.into > 1.5 && at - K.sore > 220) { K.sore = at; sfx.bump(clamp(r.into / 14, 0.1, 1)); this.view.clash(me, o.i, r.into); this.ouch(c, r.took); } }
    for (const e of K.balls) if (!gone && hits(e, me, c, at)) { K.balls = K.balls.filter((q) => q !== e); gone = splat(c, e.by, hard); this.send(p.id, { t: 'hit', n: S.id, e: e.id }); this.view.splat(me); sfx.ouch('snowball'); this.ouch(c, c.took); break; }
    if (gone) return this.fall(c);
    const b = treatAt(c, this.t, K.boxes, at); if (b >= 0) { const kind = kindOf(b); K.boxes[b] = at + BACK; enjoy(c, kind); this.view.taken(b); if (kind === 'snow') sfx.box(); else sfx.munch(); this.view.float(c.x, 3, c.z, TREATS[kind].icon); this.send(p.id, { t: 'box', n: S.id, k: b }); }
    if (this.throwing) { const e = toss(c, me, (me + 1) * 1e6 + (++K.n % 1e6), at, this.t, this.foes()); if (e) { K.balls.push(e); this.send(p.id, { t: 'toss', n: S.id, e }); sfx.toss('snowball'); this.view.recoil(me); } }
  }
  ouch(c, much) { if (much > 1) { this.view.shake = Math.min(0.9, this.view.shake + 0.15 + much / 50); this.view.float(c.x, 3, c.z, '-' + Math.round(much), 'ra-ouch'); } }
  /** My sleigh is a heap of wrapping paper. */
  fall(c) { const S = this.S; this.send(S.players[S.me].id, { t: 'wreck', n: S.id, by: c.by }); this.view.wreck(S.me); this.view.shake = 1.2; sfx.crack(); sfx.ouch('pudding'); }
  felt(e, c) { if (e === 'wreck') this.fall(c); else if (e === 'crash') { sfx.bump(1); this.ouch(c, c.took); } else if (e === 'back') { this.last = null; sfx.shield(); } else super.felt(e, c); }

  // ---------- on the screen ----------
  drive(own, inp, now) { this.throwing = inp.fire; super.drive(own, inp, now); }
  dress(now) {
    const S = this.S, K = this.K, me = S.me, at = S.wait ? -6000 : now; K.balls = K.balls.filter((e) => !spent(e, at)); this.view.treats(K.boxes, at); this.view.flying(K.balls, at, this.foes());
    this.cars.forEach((k, i) => { const w = this.view.cars[i]; if (!w) return; if (i !== me && k.news && k.news.length > 9) k.c.hp = k.news[9]; w.hp = k.c.hp / FULL; w.out = i === me ? k.c.out > 0 : !!(k.bits & MORE.out); w.safe = i === me ? k.c.safe > 0 : !!(k.bits & MORE.safe); w.vx = k.c.vx; w.vz = k.c.vz; w.home = !!S.done[i]; });
    this.view.point(me, me >= 0 && !S.fin && !S.over && this.last && (this.stick || performance.now() - this.last.t < HOLD) ? this.last.aim : null); this.buttons();
  }
  buttons() {
    const S = this.S, own = S && this.cars[S.me], on = !!own && !S.fin && !S.over && !this.demo; this.fireEl.hidden = this.boostEl.hidden = !on; const q = this.stick; this.pad.hidden = !on || !q; this.wheel.hidden = !on || !this.turning; if (!on) this.turns.clear();
    if (!on) return; const c = own.c, put = (k, v, go) => { if (this[k] !== v) { this[k] = v; go(v); } };
    put('ballsShown', c.balls, (n) => { this.fireEl.note.textContent = '●'.repeat(n) + '○'.repeat(BALLS - n); this.fireEl.classList.toggle('none', !n); }); if (this.turning) { const l = [...this.turns.values()]; put('leftShown', l.includes(-1) || this.keys.has('ArrowLeft'), (v) => this.wheel.children[0].classList.toggle('on', v)); put('rightShown', l.includes(1) || this.keys.has('ArrowRight'), (v) => this.wheel.children[1].classList.toggle('on', v)); } put('fuelShown', Math.round(c.fuel * 25) * 4, (n) => { this.boostEl.style.setProperty('--full', n + '%'); this.boostEl.classList.toggle('none', n < 8); });
    if (q) { this.pad.style.transform = `translate(${q.ox}px,${q.oy}px)`; this.nub.style.transform = `translate(${q.x - q.ox}px,${q.y - q.oy}px)`; this.pad.style.setProperty('--c', css(COLORS[S.players[S.me].color % 8].hex)); }
  }
  hud(fresh) { super.hud(fresh); if (this.demo || !this.S) return; const l = this.standing(); [...$('chips').children].forEach((e, k) => { const c = this.cars[l[k]]; if (c) e.style.setProperty('--hp', Math.round(clamp(c.c.hp ?? FULL, 0, FULL)) + '%'); }); }
  summary() {
    const s = super.summary(), S = this.S, { hits, wrecks, lost } = S.over; if (!wrecks) return s; const top = (l) => { const n = Math.max(...l); return n > 0 ? [S.players[l.indexOf(n)], n] : null; }, a = top(wrecks), b = top(hits), c = top(lost), more = [], times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
    if (a) more.push(['Wrecking bauble', a[0], `wrecked ${a[1] === 1 ? 'a sleigh' : a[1] + ' sleighs'}`]); if (b) more.push(['Best aim', b[0], `${b[1]} snowball${b[1] > 1 ? 's' : ''} on target`]); if (c && c[1] > 1) more.push(['Poor thing', c[0], `fell to pieces ${times(c[1])}`]); return { ...s, awards: [...more, ...s.awards] };
  }
}
