// One device's side of the kart race: the race, plus what is in your hands, what
// is on the road, and bumping into people.
import { $ } from '../play.js';
import { Drive } from '../race/play.js';
import { BITS } from '../race/car.js';
import { race as sfx } from '../race/sounds.js';
import { ITEMS, BACK, boxAt, where, touches, enjoy, strike, snowIn, wearOff, pace, bump } from './items.js';

const DRUM = 900; // ms that the box keeps you guessing

export class KartDrive extends Drive {
  constructor(view, send, on) {
    super(view, send, on); const b = $('r-item');
    b.addEventListener('pointerdown', (e) => { if (!this.active || this.demo) return; e.preventDefault(); this.touched = true; this.use(); });
    window.addEventListener('keydown', (e) => { if (this.active && !this.demo && !e.repeat && /^(ArrowUp|KeyW|Enter|Space)$/.test(e.code) && !/INPUT|BUTTON/.test(e.target.tagName || '')) this.use(); });
  }
  leave() { super.leave(); this.K = null; $('r-item').hidden = true; document.body.classList.remove('snowed'); }
  begin(m) {
    this.K = { boxes: m.kart.boxes.slice(), things: m.kart.things.slice(), item: null, from: 0, sent: new Map(), hurtBy: 0 };
    super.begin(m); const h = m.kart.hold[this.S.me]; if (h) { this.K.item = h; this.K.from = performance.now() - DRUM; } this.view.furnishRoad(this.t); this.button();
  }
  handle(m) {
    super.handle(m); const S = this.S, K = this.K; if (!S || !K || m.n !== S.id) return; const mine = m.i === S.me, p = S.players[m.i], own = this.cars[S.me];
    if (m.t === 'got') { K.boxes[m.k] = m.back; this.view.open(m.k); if (mine && m.item) { K.item = m.item; K.from = performance.now(); sfx.drum(); } }
    else if (m.t === 'gone') K.things = K.things.filter((e) => e.id !== m.e);
    else if (m.t === 'use') {
      if (m.e) { K.things = K.things.filter((e) => e.id !== m.e.id).concat(m.e); if (this.near(m.i) && !mine) sfx.toss(m.e.kind); if (m.e.to === S.me && own) { this.toast(`${p.name}'s reindeer is after you!`, p.color); sfx.gallop(); } }
      if (m.item === 'storm') { this.toast(`${p.name} made it snow!`, p.color); if (own && !S.fin && m.on.includes(S.me) && snowIn(own.c)) sfx.gust(); }
      if (m.item === 'star' && !mine && this.near(m.i)) sfx.star();
    } else if (m.t === 'hit') {
      K.things = K.things.filter((e) => e.id !== m.e); const by = S.players[m.by], k = this.cars[m.i]; if (k && k.on) { this.view.splat(m.i, m.kind, m.saved); if (!mine && this.near(m.i)) sfx.clash(this.gap(m.i) / 45); }
      if (!m.saved && m.by === S.me && !mine) { this.toast(`You got ${p.name}! ${ITEMS[m.kind].icon}`, p.color); sfx.yes(); } else if (mine && !m.saved && m.by !== m.i) this.toast(`${ITEMS[m.kind].icon} from ${by.name}`, by.color); else if (mine && !m.saved) this.toast('Your own pudding!', p.color);
    }
    this.button();
  }
  /** How far a car is from the one we look at. */
  gap(i) { const a = this.cars[i] && this.cars[i].c, l = this.S.me >= 0 ? this.S.me : this.standing()[0], b = this.cars[l] && this.cars[l].c; return a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9; }
  near(i) { return this.gap(i) < 45; }

  // ---------- my car ----------
  pace(c) { return pace(c); }
  use() {
    const S = this.S, K = this.K, own = S && this.cars[S.me]; if (!own || !K.item || S.fin || S.over || S.wait || performance.now() - K.from < DRUM || own.c.spin > 0) return;
    enjoy(own.c, K.item); if (K.item === 'candy') sfx.munch(); else if (K.item === 'star') sfx.star(); else if (K.item === 'shield') sfx.shield(); else sfx.toss(K.item);
    K.item = null; this.send(S.players[S.me].id, { t: 'use', n: S.id }); this.button();
  }
  extra(c, at) {
    const S = this.S, K = this.K, me = S.me, id = S.players[me].id; wearOff(c); if (S.fin) return;
    if (!S.heats) this.cars.forEach((o, i) => {
      if (i === me || !o.on || o.bits & BITS.done || S.done[i] || Math.abs(o.c.x - c.x) > 3 || Math.abs(o.c.z - c.z) > 3) return; const b = bump(c, o.c, o.bits & BITS.star);
      if (b < 0) { if (strike(c) === 'spin') { this.hurt(); this.send(id, { t: 'ram', n: S.id, o: i }); } } else if (b > 1.5 && at - K.hurtBy > 250) { K.hurtBy = at; sfx.bump(Math.min(1, b / 10)); this.view.clash(me, i); }
    });
    const b = boxAt(c, this.t, K.boxes, at); if (b >= 0) { K.boxes[b] = at + BACK; this.view.open(b); sfx.box(); this.send(id, { t: 'box', n: S.id, k: b }); }
    // Driving into something: my screen decides, and tells the others.
    for (const e of K.things) if (!K.sent.has(e.id) && touches(e, me, c, at, this.t)) { const w = strike(c); if (!w) continue; K.sent.set(e.id, 1); this.send(id, { t: 'hit', n: S.id, e: e.id, saved: w === 'saved' }); if (w === 'spin') this.hurt(e.kind); else { sfx.crack(); this.view.splat(me, 'shield', true); } }
  }
  hurt(kind) { sfx.ouch(kind); this.view.shake = 0.8; }

  // ---------- on the screen ----------
  dress(now, dt) {
    const K = this.K, S = this.S, at = S.wait ? -6000 : now; this.view.boxes(K.boxes, at);
    this.view.things(K.things.map((e) => { const o = e.to >= 0 && this.cars[e.to] ? this.cars[e.to].c : null, p = where(e, at, this.t, o); return p && !K.sent.has(e.id) ? { id: e.id, kind: e.kind, x: p.x, y: p.y, z: p.z, h: p.h } : null; }).filter(Boolean), dt);
    const c = this.cars[S.me] && this.cars[S.me].c, snowed = !!c && c.storm > 0; if (snowed !== this.snowed) { this.snowed = snowed; document.body.classList.toggle('snowed', snowed); this.view.fog(snowed); }
    if (K.item && performance.now() - K.from < DRUM + 60) this.button();
    if (!S.over) { let v = 0; this.cars.forEach((k, i) => { if (k.on && k.bits & BITS.star) { const g = this.gap(i); v = Math.max(v, g > 0 ? 0.6 * (1 - g / 45) : 1); } }); if (v > 0.02) sfx.shine(v); }
  }
  /** The button with what I am holding. While the drum rolls it shows this and that. */
  button() {
    const K = this.K, S = this.S, b = $('r-item'); if (this.demo || !K || !S) return; b.hidden = S.me < 0 || !!S.fin || !!S.over || !K.item; if (!K.item) return;
    const t = performance.now() - K.from, roll = t < DRUM, keys = Object.keys(ITEMS), it = ITEMS[roll ? keys[Math.floor(t / 90) % keys.length] : K.item]; b.classList.toggle('roll', roll); if (b.firstChild.textContent !== it.icon) b.firstChild.textContent = it.icon;
    const name = roll ? '' : it.name; if (b.children[1].textContent !== name) { b.children[1].textContent = name; b.setAttribute('aria-label', 'Use: ' + it.name); }
  }
  summary() {
    const s = super.summary(), S = this.S, { hits, hurt } = S.over; if (!hits) return s; const top = (l) => { const n = Math.max(...l); return n > 0 ? [S.players[l.indexOf(n)], n] : null; }, a = top(hits), u = top(hurt), more = [];
    if (a) more.push(['Best aim', a[0], `hit someone ${a[1]} time${a[1] > 1 ? 's' : ''}`]); if (u && u[1] > 1) more.push(['Poor thing', u[0], `was hit ${u[1]} times`]); return { ...s, awards: [...more, ...s.awards] };
  }
}
