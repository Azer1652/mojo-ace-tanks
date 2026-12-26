// The chimney drop on this device: a finger that flies the sleigh, a tap that lets a present go, and what the screen says.
// Whoever plays here is flown here, at once. The referee hears where they are and what they dropped, and says what the others do.
import { $, el, clamp, EMOTES, Play } from '../play.js';
import { COLORS, css } from '../models.js';
import { sfx, buzz, setHurry } from '../audio.js';
import { street, along, fly, newSleigh, newSack, inSack, take, fill, wrapped, tally, landing, wider, times, pack, unpack, airAt, TPS, LONG, SACK, TAIL, LOW, DROP, BUMP, STAR } from './sim.js';
import { REACH } from './host.js';
import { drop as sound } from './sounds.js';

const TICK = 1000 / TPS, TAP = 700, SLOP = 12, GAIN = 1.3; // a finger that stays where it is and is lifted within this time lets a present go, and small and old fingers take their time; how much further the sleigh goes than the finger
const BEAT = 9; // ticks between two presents
const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`, names = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const lerp = (a, b, t) => a + (b - a) * t, coarse = () => !matchMedia('(pointer: fine)').matches;
const OUCH = { pot: ['Bump!', 'That was a chimney'], vane: ['Cock-a-doodle-ouch!', 'A weathercock'], wall: ['Bump!', 'Fly over the roofs'], sail: ['Whack!', 'Mind the windmill'], cloud: ['Kaboom!', 'That cloud is in a bad mood'], goose: ['Honk!', 'Geese do not make way'], plane: ['Bump!', 'Mind the aeroplane'], wash: ['Oops!', 'Somebody’s long johns'] };
const PARCEL = '<svg viewBox="0 0 48 48" aria-hidden="true"><path class="p" d="M8 20h32v21a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"/><path class="l" d="M5 13h38v8H5z"/><path class="r" d="M21 13h6v31h-6zM24 13c-3-9-15-10-14-3 0 3 6 4 14 3zm0 0c3-9 15-10 14-3 0 3-6 4-14 3z"/></svg>';

export class Sleighs extends Play {
  constructor(view, send, on) {
    super(view, send, on); Object.assign(this, { S: null, st: null, men: [], own: [], logs: [], falls: [], took: [], cold: null, fingers: new Map(), keys: new Set(), ready: new Set(), ran: 0, ending: 0, closed: null, flew: 0, dropped: 0, said: '', T: [] });
    const box = (this.box = el('div', '')); box.id = 'drop'; box.hidden = true; $('hud').append(box);
    const bit = (tag, cls, html = '') => { const e = el(tag, cls); if (html) e.innerHTML = html; return e; };
    this.btns = [0, 1].map((k) => { const b = el('button', 'dr-go'), f = bit('i', 'ring', '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="f" cx="50" cy="50" r="45" pathLength="100"/></svg>'), n = el('b', '', '5'), who = el('small', ''); b.type = 'button'; b.setAttribute('aria-label', 'Drop a present'); b.hidden = true; b.append(f, bit('i', 'gift', PARCEL), n, who); box.append(b); return { b, n, f, who, k }; });
    this.hand = el('div', 'dr-hand'); this.hand.hidden = true; this.hand.innerHTML = '<svg viewBox="0 0 52 64" aria-hidden="true"><circle class="dot" cx="21" cy="8" r="13"/><path d="M16 34V8a5 5 0 0 1 10 0v16a4.500 4.500 0 0 1 8 1 4.500 4.500 0 0 1 8 2 4.500 4.500 0 0 1 6 4v12c0 10-6 17-16 17h-3c-7 0-11-3-15-9L5 40c-3-5 3-9 7-6l4 4z"/></svg>'; box.append(this.hand);
    this.cardEl = el('div', 'dr-card'); this.cardEl.hidden = true; box.append(this.cardEl); this.bind();
  }
  enter() { super.enter(); this.box.hidden = false; }
  leave() { super.leave(); this.S = null; this.fingers.clear(); this.keys.clear(); setHurry(1); sound.bells(0); this.box.hidden = this.cardEl.hidden = this.hand.hidden = true; for (const { b } of this.btns) b.hidden = true; $('chips').replaceChildren(); $('status').hidden = $('clock').hidden = true; }
  speaker() { return [...this.seats].find((id) => this.S && this.S.players.some((p) => p.id === id)) || null; }

  // ---------- what the referee says ----------
  handle(m) {
    if (m.t === 'start' || m.t === 'snap' || m.t === 'card' || m.t === 'over') return this.take(JSON.parse(JSON.stringify(m))); // a copy: on the host's own phone this is the referee's notebook
    const S = this.S; if (!S) return; if (m.t === 'emote') { const i = S.players.findIndex((p) => p.id === m.id); if (i >= 0) { sfx.bloop(); this.view.say(i, EMOTES[m.k] || ''); } return; }
    if (m.n !== S.n) return;
    if (m.t === 'men') { this.heard(m.at); for (let k = 0; k < m.l.length; k++) this.news(m.l[k][0], m.l[k].slice(1)); }
    else if (m.t === 'log') this.learn(m);
    else if (m.t === 'took') this.gone(m);
    else if (m.t === 'go') { if (this.wait || m.s !== this.start) { this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.ran = Math.floor(m.clock / TICK); this.beeps = Math.max(this.beeps, Math.ceil(-m.clock / 1000)); } else this.heard(m.clock); this.hold = m.w ? { at: m.clock, who: m.w } : null; this.wait = false; this.status(); }
    else if (m.t === 'ready') { this.ready = new Set(m.ids); this.foot(); }
  }
  /** Everything about this moment: a new flight, or the same one after a hiccup. */
  take(m) {
    const M = m.M, was = this.S, same = was && was.n === M.n, seen = same && this.view.made === M.n; this.until = m.left ? performance.now() + m.left : 0; this.ready = new Set(m.ready);
    if (seen && (M.phase === 'card' || M.phase === 'over')) { const ended = was.phase === 'card' || was.phase === 'over'; this.S = M; this.believe(m.logs, true); this.closed = M.phase; this.hold = null; this.fingers.clear(); sound.bells(0); if (ended) return this.finishUp(); this.ending = 1.9; this.praise(); this.chips(); this.status(); return; }
    this.S = M; this.st = street(M.seed, M.r, M.air); this.t0 = this.best = performance.now() - m.clock; this.start = m.s; this.synced = this.seen = 0; this.hold = null; this.wait = m.t === 'start'; this.wides = M.players.map((p) => wider(p.boost));
    this.took = m.took.slice(); this.cold = m.cold; this.asked = new Set(m.took.map((q) => q[0])); this.own = this.demo ? [] : M.on.filter((i) => this.seats.has(M.players[i].id));
    const old = this.men, now = this.now(), flown = M.groups.slice(0, M.h).flat(); this.men = M.players.map((q, i) => {
      const l = m.men.find((o) => o[0] === i), tape = flown.includes(i) && m.tapes[i]; if (!l && !tape) return null; const k = old[i], mine = this.own.includes(i), p = newSleigh(); if (l) unpack(p, l.slice(1));
      // After a hiccup we are where we were, unless the computer has flown on without us.
      const keep = same && mine && k && k.p && !m.here[i]; return { i, p: keep ? k.p : p, sack: keep ? k.sack : { n: l ? l[5] : SACK, t: Math.max(0, now) }, s: {}, news: l ? [l.slice(1)] : [], lag: 9, rt: -1e9, tape: tape || null, arm: 0, last: -99, out: [], dx: 0, dy: 0 };
    }); this.ran = Math.floor(now); this.falls = []; this.believe(m.logs, true); if (!same) { this.fingers.clear(); this.told = 0; }
    if (!seen) { this.view.setStreet(M, this.st, this.own); this.fresh = 4; if (document.visibilityState === 'hidden') this.here(); }
    this.view.know(this.falls.filter((f) => f.done), this.own); this.beeps = now < 0 ? Math.ceil(-this.clock() / 1000) : 0; this.ending = 0; this.closed = null; this.cardEl.hidden = true; setHurry(1 + M.r * 0.05); this.layout(); this.chips(); this.status();
    if (!same && now < -200 && !this.demo) this.banner(`Flight ${M.r + 1}`, [M.groups.length > 1 && this.own.length ? names(this.own.map((i) => M.players[i].name)) : M.r ? 'Faster now!' : 'Presents down the chimneys!', this.note].filter(Boolean).join('. ')); this.note = '';
    if (M.phase === 'card') { this.closed = 'card'; this.showCard(); } else if (M.phase === 'over') { this.closed = null; this.on.over(); }
  }
  clock() { return this.wait ? -5000 : this.hold ? this.hold.at : performance.now() - this.t0; }
  now() { return this.clock() / TICK; }
  /** The countdown starts once everybody sees the street. */
  here() { this.fresh = 0; const S = this.S; for (const p of S.players) if (this.seats.has(p.id) && !this.demo) this.send(p.id, { t: 'here', n: S.n }); }
  heard(at) { if (!this.wait) this.best = Math.min(this.best, performance.now() - at); }
  /** Whatever says what time it is has been on its way for a while: the quickest message is the best one. A slow clock is put right gently, except before the start. */
  sync() { const p = performance.now(), gone = Math.min(1000, p - (this.synced || p)), late = this.t0 - this.best; this.synced = p; this.seen += gone; if (late <= 0) return; this.t0 = this.clock() < 0 || this.seen < 1500 || late > 1500 ? this.best : Math.max(this.best, this.t0 - gone * Math.min(0.25, Math.max(0.05, late / 3000))); }
  news(i, p) { const k = this.men[i]; if (!k || this.own.includes(i)) return; const n = k.news; if (n.length && p[0] <= n[n.length - 1][0]) return; n.push(p); if (n.length > 9) n.shift(); const late = clamp(this.now() - p[0] + 2.5, 3, 45); k.lag += (late - k.lag) * (late > k.lag ? 0.5 : 0.03); }
  /** Where somebody else was, a very short while ago: between two messages, so that it never jerks. A recording runs along with us. */
  shown(k, now) {
    const s = k.s, was = s.y; if (k.tape) { k.rt = now; const n = k.tape.length / 2, at = clamp(now / 6, 0, n - 1.001), a = Math.floor(at), f = at - a; s.x = lerp(k.tape[a * 2], k.tape[a * 2 + 2], f); s.y = lerp(k.tape[a * 2 + 1], k.tape[a * 2 + 3], f); s.dizzy = (this.logs[k.i] || []).some((e) => e[0] === BUMP && now >= e[1] && now < e[1] + 74); s.sack = 1; }
    else {
      const n = k.news, rt = (k.rt = Math.max(k.rt, now - k.lag)); let a = n[n.length - 1], b = a; for (let j = n.length - 1; j >= 0; j--) if (n[j][0] <= rt) { a = n[j]; b = n[j + 1] || a; break; } else { a = b = n[j]; }
      const f = a === b ? 0 : (rt - a[0]) / (b[0] - a[0]); s.x = lerp(a[1], b[1], f); s.y = lerp(a[2], b[2], f); s.dizzy = a[3] > 0; s.sack = a[4];
    }
    s.wx = along(this.st, k.rt) + s.x; s.vy = was === undefined ? 0 : lerp(s.vy || 0, clamp(s.y - was, -0.5, 0.5), 0.3); return s;
  }

  // ---------- who dropped what ----------
  /** The referee's list is the truth. done: what has landed long ago needs no fuss any more. */
  believe(logs, done) { this.logs = logs.map((l) => l || []); const old = this.falls, now = this.now(); this.falls = []; this.logs.forEach((l, i) => { for (const e of l) if (e[0] === DROP) { const f = old.find((q) => q.i === i && q.e[1] === e[1]); this.falls.push(f ? { ...f, e, l: landing(this.st, e, this.wides[i]) } : this.fall(i, e, done && landing(this.st, e, this.wides[i]).t < now)); } }); this.count(); }
  fall(i, e, done = false) { return { i, e, l: landing(this.st, e, this.wides[i]), done, own: this.own.includes(i) }; }
  learn(m) {
    const l = this.logs[m.i], k = this.men[m.i]; if (!l) return; if (m.all) { this.logs[m.i] = m.l.slice(); this.falls = this.falls.filter((f) => f.i !== m.i || m.l.some((e) => e[0] === DROP && e[1] === f.e[1])); this.count(); }
    const to = this.logs[m.i]; for (const e of m.l) { if (!m.all) { if (to.some((q) => q[0] === e[0] && q[1] === e[1])) continue; to.push(e); } if (e[0] === DROP && !this.falls.some((f) => f.i === m.i && f.e[1] === e[1])) this.falls.push(this.fall(m.i, e)); } if (k && !k.tape) this.count();
  }
  count() { this.T = tally(this.st, this.logs, this.wides, this.now() + 0.01); }
  /** Somebody has a balloon. */
  gone(m) {
    const t = this.st.treats[m.id], S = this.S, mine = this.own.includes(m.i); if (!t) return; if (!this.took.some((q) => q[0] === m.id)) this.took.push([m.id, m.i, m.at]); if (!this.asked.has(m.id) || !mine) { this.asked.add(m.id); this.view.pop(t, m.i); if (!mine) sound.pop(0.4); }
    if (!m.cold) return; this.cold = m.cold; if (this.demo) return; const cold = this.own.filter((i) => i !== m.i); if (mine && this.own.length === 1) this.banner('Snow cloud!', S.on.length > 1 ? 'Their sacks are frozen shut' : ''); else if (cold.length && this.own.length === 1) this.banner('Brrr!', `${S.players[m.i].name} froze your sack`); else this.toast(`${S.players[m.i].name} has the snow cloud`, S.players[m.i].color); if (cold.length || mine) sound.freeze(); this.view.freeze(m.i);
  }
  /** What comes down in this picture. */
  landings(now) {
    let any = false; for (const f of this.falls) { if (f.done) continue; const k = this.men[f.i], t = f.own ? now : k ? Math.min(now, Math.max(k.rt, now - 45)) : now; f.now = t; if (t < f.l.t) continue; f.done = true; any = true; this.came(f, k); }
    if (this.falls.length > 40) this.falls = this.falls.filter((f) => !f.done || now - f.l.t < 600); return any;
  }
  came(f, k) {
    const l = f.l, st = this.st, S = this.S; this.count(); const mk = (this.T[f.i].marks.find((q) => q.e[1] === f.e[1])) || { pts: 0, x: 1, n: 0 }, pot = l.k === 'in' ? st.pots[l.p] : null, loud = f.own ? 1 : this.demo ? 0.3 : k && k.tape ? 0.15 : 0.3; f.mk = mk; this.view.land(f, mk, pot);
    if (!pot) { if (l.k === 'roof') { sound[l.rim ? 'clonk' : 'roof'](loud); } else sound[l.k === 'head' ? 'bonk' : l.k === 'crow' ? 'caw' : 'plop'](loud); } else if (pot.k === 'coal') sound.coal(loud); else if (mk.full) sound.clonk(loud); else { sound.hit(loud, mk.n); if (pot.k === 'gold') sound.gold(loud); }
    if (this.demo) return; this.chips(); if (!f.own) return; const y = l.y + 1.2, text = mk.pts > 0 ? `+${mk.pts}` : mk.pts < 0 ? `−${-mk.pts}` : ''; if (text) this.view.float(l.x, y, 0, text, mk.pts < 0 ? 'ouch' : l.k === 'in' ? 'dr-good' : 'dr-ok');
    if (pot && pot.k === 'coal') { buzz([30, 40, 60]); this.view.float(l.x, y + 1.5, 0, 'Naughty house!', 'ouch dr-word'); } else if (mk.full) this.view.float(l.x, y, 0, 'Full!', 'dr-word'); else if (pot) {
      buzz(25); const w = mk.n === 3 || mk.n === 6 ? `${mk.n} in a row: ×${times(mk.n)}!` : pot.k === 'gold' ? 'Golden chimney!' : mk.high >= 10 ? 'From so high!' : mk.first && S.on.length > 1 && mk.n % 2 ? 'First!' : ''; if (w) this.view.float(l.x, y + 1.6, 0, w, 'dr-word'); if (mk.n === 3 || mk.n === 6) sound.series(1, times(mk.n));
    } else if (l.k === 'head') this.view.float(l.x, y + 1.5, 0, 'Bonk! Sorry!', 'dr-word'); else if (l.k === 'crow') this.view.float(l.x, y + 1.5, 0, 'Take that, crow!', 'dr-word');
  }

  // ---------- fingers and keys ----------
  /** Which of ours a place on the screen belongs to: the left half or the right half. */
  zone(x) { return this.own.length < 2 ? this.own[0] : this.own[x > window.innerWidth / 2 ? 1 : 0]; }
  playing(i) { return this.own.includes(i) && !this.closed && !this.demo; }
  live() { return this.active && !this.demo && this.S && !this.closed; }
  steer(i, dx, dy) { const k = this.men[i]; if (!k) return; const m = this.view.metres(); k.p.tx += dx * m.x * GAIN; k.p.ty -= dy * m.y * GAIN; this.flew += Math.abs(dy * m.y); }
  bind() {
    const cv = this.view.canvas, up = (e, off) => { const q = this.fingers.get(e.pointerId); if (!q) return; this.fingers.delete(e.pointerId); const k = this.men[q.i]; if (k) k.arm = 0; if (!off && !q.done && q.far < SLOP && e.timeStamp - q.t < TAP && this.live()) this.letGo(q.i, q.at); };
    cv.addEventListener('pointerdown', (e) => {
      if (!this.live()) return; $('emotes').hidden = true; try { cv.setPointerCapture(e.pointerId); } catch { /* it has already gone */ } const i = this.zone(e.clientX); if (i === undefined) return; const k = this.men[i], other = [...this.fingers.values()].some((q) => q.i === i), now = this.now(), mouse = e.pointerType === 'mouse';
      // The first finger may be about to fly: it drops when it is lifted, but as from the moment it came down. A second finger, or a mouse, drops at once.
      this.fingers.set(e.pointerId, { i, x: e.clientX, y: e.clientY, t: e.timeStamp /* when it was touched, not when a slow phone got round to it */, far: 0, done: other || mouse, at: { tick: Math.floor(now), x: k.p.x, y: k.p.y } }); if (other || mouse) this.letGo(i); else k.arm = 1;
    });
    cv.addEventListener('pointermove', (e) => { const q = this.fingers.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse' && this.live() && this.own.length === 1) this.steer(this.own[0], e.movementX * 0.8, e.movementY * 0.8); return; } const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; q.sx = (q.sx || 0) + dx; q.sy = (q.sy || 0) + dy; q.far = Math.max(q.far, Math.hypot(q.sx, q.sy)); if (!this.live()) return; if (q.far > 5) { const k = this.men[q.i]; if (k && q.far >= SLOP) k.arm = 0; this.steer(q.i, dx, dy); } });
    cv.addEventListener('pointerup', (e) => up(e)); for (const n of ['pointercancel', 'lostpointercapture']) cv.addEventListener(n, (e) => up(e, true));
    for (const { b, k } of this.btns) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.live()) { this.letGo(this.own[k]); b.classList.add('on'); } }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('on')); b.addEventListener('click', (e) => { if (!e.detail && this.live()) this.letGo(this.own[k]); b.blur(); }); }
    window.addEventListener('keydown', (e) => { if (!this.live() || /INPUT/.test(e.target.tagName || '') || !/^(Arrow|Space|Enter|Shift|Key[WASD])/.test(e.code)) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); const two = this.own.length > 1; if (e.code === 'Space') this.letGo(this.own[0]); else if (/^(Enter|ShiftRight)$/.test(e.code)) this.letGo(this.own[two ? 1 : 0]); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code)); window.addEventListener('blur', () => { this.keys.clear(); this.fingers.clear(); });
    window.addEventListener('resize', () => { if (this.active && this.S) { this.layout(); this.chipped = this.rows = ''; this.chips(); } });
  }
  /** What the keys want of number n on this phone: W A S D for the left one, the arrows for the right one. Alone you may use both. */
  arrows(k, n) { const two = this.own.length > 1, on = (a, b) => ((!two || n === 1) && this.keys.has(a)) || ((!two || n === 0) && this.keys.has(b)), x = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0), y = (on('ArrowUp', 'KeyW') ? 1 : 0) - (on('ArrowDown', 'KeyS') ? 1 : 0); k.kx = lerp(k.kx || 0, x, 0.2); k.ky = lerp(k.ky || 0, y, 0.25); if (Math.abs(k.kx) > 0.02) k.p.tx += k.kx * 0.11; if (Math.abs(k.ky) > 0.02) { k.p.ty += k.ky * 0.22; this.flew += Math.abs(k.ky) * 0.22; } }
  /** Lets a present go, now or as from a moment ago. */
  letGo(i, from = null) {
    const k = this.men[i], S = this.S; if (!k || !this.playing(i)) return false; const now = Math.floor(this.now()), at = from ? Math.max(from.tick, now - 20) : now, id = S.players[i].id; if (at < 1 || at > LONG || k.p.dizzy > at || k.p.dizzy > now || at < k.last + BEAT) return false;
    if (this.cold && this.cold.i !== i && now < this.cold.till) { sound.ice(); this.view.stuck(i, true); return false; } if (!take(k.sack, at)) { sound.empty(); this.view.stuck(i, false); this.shakeBtn(i); return false; }
    const e = [DROP, at, r2(along(this.st, at) + (from ? from.x : k.p.x) + TAIL), r2((from ? from.y : k.p.y) - LOW)]; k.last = at; this.dropped++; this.logs[i].push(e); this.falls.push(this.fall(i, e)); k.out.push(e); this.view.letGo(i); sound.letgo(); void id; this.flush(); return true;
  }
  flush() { for (const i of this.own) { const k = this.men[i]; if (k && k.out.length) { this.send(this.S.players[i].id, { t: 'log', n: this.S.n, l: k.out }); k.out = []; } } }
  shakeBtn(i) { const q = this.btns[this.own.indexOf(i)]; if (!q) return; q.b.classList.remove('no'); void q.b.offsetWidth; q.b.classList.add('no'); }

  // ---------- every frame ----------
  frame(dt) {
    const S = this.S; if (!S) return this.view.frame(dt, {}); if (this.fresh && !--this.fresh) { this.view.settle(); this.here(); } this.sync(); const now = this.now(), ms = this.clock();
    if (this.beeps && ms < 0 && Math.ceil(-ms / 1000) < this.beeps) { this.beeps = Math.ceil(-ms / 1000); if (this.beeps <= 3 && this.beeps > 0) { this.banner(String(this.beeps), ''); sound.count(); } } if (this.beeps && ms >= 0 && !this.fresh) { this.beeps = 0; if (ms < 1500) { this.banner('Ho ho ho!', ''); sound.go(); } this.status(); }
    if (!this.closed && !this.hold) this.move(Math.min(now, LONG + 200)); const part = clamp(now - this.ran, 0, 1), men = [], G = this.guides || (this.guides = []); G.length = 0;
    for (let i = 0; i < this.men.length; i++) {
      const k = this.men[i]; if (!k) continue; let s = k.s; if (this.own.includes(i)) { const p = k.p, f = this.hold || this.closed ? 0 : part, sack = inSack(k.sack, now); s.x = p.x; s.y = p.y + p.vy * f; s.wx = along(this.st, now) + p.x; s.vy = p.vy; s.dizzy = p.dizzy > now; s.arm = k.arm; s.sack = sack; s.safe = p.safe > now; s.own = true; if (this.guide(i, now)) G.push(i); } else { s = this.shown(k, now); s.own = false; s.ghost = !!k.tape; }
      s.row = this.T[i] ? this.T[i].row : 0; s.cold = !!(this.cold && this.cold.i !== i && now < this.cold.till && now >= 0); men[i] = s;
    }
    this.landings(now); this.view.frame(dt, { S, st: this.st, tick: now, men, own: this.own, falls: this.falls, took: this.took, guides: G, lead: clamp((ms + 4200) / 2600, 0, 1), end: now > LONG ? (now - LONG) / TPS : 0, closed: !!this.closed, hold: !!this.hold });
    this.sounds(men, now); this.buttons(now); if (this.ending > 0 && (this.ending -= dt) <= 0) this.finishUp(); if (this.told !== undefined && performance.now() - this.told > 200) { this.told = performance.now(); this.status(); this.secs(now); if (!this.cardEl.hidden) this.foot(true); }
  }
  /** The dotted line: always for whoever asked for help, and for everybody over the first few houses. */
  guide(i, now) { const S = this.S, q = S.players[i]; return now > -60 && now < LONG && !this.closed && (this.helper.has(q.id) || !!q.assist || (S.r === 0 && now < 11 * TPS)); }
  /** Our own sleighs, tick by tick, up to now. */
  move(now) {
    const S = this.S, st = this.st, to = Math.floor(now), t = performance.now(); if (to - this.ran > 4 * TPS && t - (this.woke = this.woke || t) < 60) return; this.woke = 0; // after a sleep the referee turns back the clock, if this is his phone: wait for that
    if (to - this.ran > 45) this.ran = to - 45; // the phone was busy with something else: the clock did not wait
    while (this.ran < to) {
      const at = ++this.ran; this.own.forEach((i, n) => {
        const k = this.men[i], p = k.p, q = S.players[i]; if (this.keys.size || Math.abs(k.kx || 0) + Math.abs(k.ky || 0) > 0.02) this.arrows(k, n); const e = fly(p, st, at, this.helper.has(q.id) || !!q.assist); if (e) this.felt(e, k, i, at);
        for (const t of st.treats) if (Math.abs(along(st, at) + p.x - t.x) < REACH && Math.abs(p.y - t.y) < REACH && !this.asked.has(t.i) && at > 0) { this.asked.add(t.i); this.view.pop(t, i); sound.pop(1); buzz(20); if (t.k === 'sack') { fill(k.sack, at); this.view.float(t.x, t.y + 1, 0, 'Fresh presents!', 'dr-word'); } this.send(q.id, { t: 'take', n: S.n, id: t.i }); }
      });
    }
    if (now - (this.sent > now ? -99 : this.sent || -99) >= 2.8 && now > -400) { this.sent = now; for (const i of this.own) { const k = this.men[i]; this.send(S.players[i].id, { t: 'pos', n: S.n, p: pack(k.p, this.ran, inSack(k.sack, this.ran)) }, true); } } this.flush();
  }
  felt(e, k, i, at) {
    const solo = this.own.length === 1; if (e === 'skid') { if (at - (k.skid || -99) > 16) { k.skid = at; sound.skid(); } this.view.skid(i); return; }
    if (e.k === 'crow') { const had = inSack(k.sack, at) > 0; take(k.sack, at); sound.caw(1); this.view.robbed(i, e); if (had && at > 0) this.view.float(e.x, e.y + 0.8, 0, 'Thief!', 'ouch dr-word'); return; }
    sound.bump(1); if (e.k === 'cloud') sound.thunder(1); else if (e.k === 'goose') sound.honk(1); buzz([50, 30, 80]); this.view.bump(i, e); k.arm = 0; if (at < 1 || at > LONG) return; k.out.push([BUMP, at]); this.logs[i].push([BUMP, at]); this.count(); if (solo && k.p.bumps < 4) this.banner(...(OUCH[e.k] || ['Bump!', ''])); else this.view.float(e.x, e.y + 1, 0, 'Bump!', 'ouch dr-word'); this.chips();
  }
  /** The bells of the reindeer, and what flies past. */
  sounds(men, now) {
    const me = this.own.length ? men[this.own[0]] : null; sound.bells(this.demo || this.closed || this.hold ? 0 : me ? 0.7 + Math.min(0.3, Math.abs(me.vy) * 2) : 0.4); if (!me || this.closed) return;
    for (const a of this.st.air) if (a.k !== 'cloud' && !this.passed.has(a.i)) { const q = airAt(a, now); if (Math.abs(q.x - me.wx) < 7) { this.passed.add(a.i); sound[a.k === 'geese' ? 'honk' : a.k === 'crow' ? 'caw' : 'plane'](0.35); } }
  }
  get passed() { const n = this.S && this.S.n; if (!this.pass || this.pass.n !== n) this.pass = { n, l: new Set() }; return this.pass.l; }

  // ---------- on the screen ----------
  /** While you fly, big words go where they cover no sleigh. */
  banner(...a) { $('banner').classList.toggle('low', this.S && !this.closed && this.now() > 90); super.banner(...a); }
  layout() {
    const S = this.S, two = this.own.length > 1; $('round').textContent = `Flight ${S.r + 1}/${S.flights}`;
    this.btns.forEach(({ b, who, k }) => { const i = this.own[k], on = i !== undefined && !this.closed; b.hidden = !on; if (!on) return; const q = S.players[i]; b.style.setProperty('--c', css(COLORS[q.color % 8].hex)); b.classList.toggle('left', two && k === 0); who.textContent = two ? q.name : ''; }); this.box.classList.toggle('two', two);
  }
  buttons(now) {
    this.btns.forEach((q) => { if (q.b.hidden) return; const i = this.own[q.k], k = this.men[i]; if (!k) return; const n = inSack(k.sack, now), w = Math.round(wrapped(k.sack, now) * 50) * 2, cold = !!(this.cold && this.cold.i !== i && now < this.cold.till), key = `${n}.${w}.${cold}`; if (q.key === key) return; q.key = key; q.n.textContent = n; q.f.style.setProperty('--o', 100 - (n >= SACK ? 100 : w)); q.b.classList.toggle('none', n < 1); q.b.classList.toggle('cold', cold); });
    // A finger that shows how, until you have done it.
    const solo = this.own.length === 1 && !this.closed && !this.hold, want = !solo ? '' : this.flew < 1.6 && now > -230 ? 'fly' : this.dropped < 1 && now > 60 && this.flew >= 1.6 ? 'tap' : ''; if (want !== this.shows) { this.shows = want; this.hand.hidden = !want || !coarse(); this.hand.className = 'dr-hand ' + want; this.status(); }
  }
  secs(now) { const e = $('clock'), left = Math.ceil((LONG - Math.max(0, now)) / TPS), on = !this.closed && !this.demo; e.hidden = !on; if (on) { e.textContent = Math.max(0, left); e.classList.toggle('hurry', left <= 5); } }
  /** On a phone there is room for four scores: the best ones, and always your own. */
  few(i, l) { if (l.length < 5 || Math.min(window.innerWidth, window.innerHeight) > 480) return true; const mine = l.filter((q) => this.own.includes(q)).slice(0, 4), rest = l.filter((q) => !mine.includes(q)).slice(0, 4 - mine.length); return mine.includes(i) || rest.includes(i); }
  chips() {
    const S = this.S; if (this.demo) return; const all = (i) => S.scores[i] + (S.phase === 'over' || (S.phase === 'card' && S.last && S.last.all) ? 0 : this.T[i] ? this.T[i].sum : 0), l = S.players.map((_, i) => i).filter((i) => S.on.includes(i) || S.groups.length > 1).sort((a, b) => all(b) - all(a) || a - b).filter((i, _, l) => this.few(i, l)), key = l.map((i) => i + ':' + all(i)).join() + S.n + this.own; if (key === this.chipped) return; this.chipped = key;
    $('chips').replaceChildren(...l.map((i) => { const p = S.players[i], c = el('div', 'chip' + (this.own.includes(i) ? ' me' : '')); c.style.setProperty('--c', css(COLORS[p.color % 8].hex)); c.style.setProperty('--hp', '100%'); c.append(el('span', '', all(i)), el('b', '', p.name)); return c; }));
    if (this.rows !== l.length) { this.rows = l.length; this.view.bar = $('chips').getBoundingClientRect().bottom; } // names of sleighs stay below the scores
  }
  status() {
    const S = this.S, e = $('status'); if (!S || this.demo) { e.hidden = true; return; } const two = this.own.length > 1, now = this.now(); let text = '';
    if (this.closed || !this.cardEl.hidden) text = ''; else if (this.hold && this.hold.who.length) text = `Waiting for ${names(this.hold.who.map((i) => S.players[i].name))}`; else if (two && (this.flew < 1.6 || this.dropped < 2) && now < 12 * TPS) text = 'Each half of the screen flies one sleigh: drag, and tap to drop'; else if (this.shows === 'fly') text = coarse() ? 'Drag up and down to fly' : 'The mouse or the arrow keys fly the sleigh'; else if (this.shows === 'tap') text = coarse() ? 'Tap to drop a present, a little before the chimney' : 'Click or press space, a little before the chimney';
    else if (!this.own.length && this.seats.size) text = S.players.some((p) => this.seats.has(p.id)) ? `Now: ${names(S.on.filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}` : 'You are in the next flight';
    if (text !== this.said) { this.said = text; e.textContent = text; } e.hidden = !text;
  }
  /** The street is done. */
  praise() {
    const S = this.S, l = S.last, most = Math.max(...l.flown.map((i) => S.got[i])), best = l.flown.filter((i) => S.got[i] === most); this.layout(); $('clock').hidden = true; if (this.demo) return; const mine = this.own.length === 1 ? this.own[0] : -1;
    this.banner(l.all && best.length === 1 && l.flown.length > 1 ? `${S.players[best[0]].name} did best!` : 'Well flown!', mine >= 0 ? `${many(l.hits[mine], 'chimney', 'chimneys')}, ${S.got[mine]} points` : ''); for (const i of best) this.view.cheer(i); if (best.some((i) => this.own.includes(i)) || !this.own.length) sfx.tada(); else sfx.lock();
  }
  finishUp() {
    const S = this.S; if (!S) return; if (this.closed === 'card') return this.showCard(); if (this.closed !== 'over') return; this.closed = 'done'; const best = Math.max(...S.scores), top = S.players.filter((_, i) => S.scores[i] === best); this.banner(top.length > 1 ? 'A tie!' : S.players.length > 1 ? `${top[0].name} wins!` : 'Merry Christmas!', many(best, 'point')); if (!this.demo) sfx.win(); this.view.party(); setTimeout(() => { if (this.S === S) this.on.over(); }, 1700);
  }
  showCard() {
    if (this.demo) return; $('banner').hidden = true; const S = this.S, l = S.last, sheet = el('div', 'sheet'), t = el('table', ''), sum = (i) => S.scores[i] + (l.all ? 0 : S.got[i]), order = S.players.map((_, i) => i).sort((a, b) => sum(b) - sum(a) || a - b); this.status(); $('clock').hidden = true;
    for (const i of order) { const p = S.players[i], r = el('tr', this.seats.has(p.id) ? 'mine' : ''), th = el('th', '', p.name), was = l.flown.includes(i); r.style.setProperty('--c', css(COLORS[p.color % 8].hex)); const why = el('td', 'why', was ? `${l.hits[i]}` : ''); if (was) why.append(el('i', '', ' 🎁')); r.append(th, why, el('td', 'why ser', was && l.best[i] > 1 ? `${l.best[i]} in a row` : ''), el('td', 'got', was ? `+${S.got[i]}` : ''), el('td', 'sum', String(sum(i)))); t.append(r); }
    sheet.append(el('h2', '', l.all ? `After flight ${S.r + 1} of ${S.flights}` : `${names(l.flown.filter((i) => !S.players[i].bot).slice(-2).map((i) => S.players[i].name))} are back`), t); this.footEl = el('div', 'dr-foot'); sheet.append(this.footEl); this.cardEl.replaceChildren(sheet); this.cardEl.hidden = false; this.footed = ''; this.foot();
  }
  foot(tick) {
    if (this.cardEl.hidden || !this.footEl) return; const S = this.S, ids = S.players.filter((p) => this.seats.has(p.id)).map((p) => p.id), left = this.until ? Math.max(0, Math.ceil((this.until - performance.now()) / 1000)) : 0, done = ids.length > 0 && ids.every((id) => this.ready.has(id)), last = S.h + 1 >= S.groups.length, next = last && S.groups.length < 2 ? `Flight ${S.r + 2}` : last ? 'Next flight' : `Next: ${names(S.groups[S.h + 1].filter((i) => !S.players[i].bot).map((i) => S.players[i].name))}`, key = `${done}${ids.length}${next}`;
    if (key !== this.footed) { this.footed = key; this.sec = el('small', ''); if (!ids.length) this.footEl.replaceChildren(this.sec); else if (done) this.footEl.replaceChildren(el('p', '', 'Waiting for the others…'), this.sec); else { const b = el('button', 'big green', next); b.type = 'button'; b.onclick = () => { sfx.tap(); for (const id of ids) this.send(id, { t: 'ready', n: S.n }); this.ready = new Set([...this.ready, ...ids]); this.foot(); }; this.footEl.replaceChildren(b, this.sec); } } else if (!tick) return; this.sec.textContent = left ? `goes on in ${left} s` : '';
  }
  summary() {
    const S = this.S, l = S.players.map((p, i) => ({ p, i, score: S.scores[i], note: many(S.hits[i], 'chimney', 'chimneys') })).sort((a, b) => b.score - a.score), top = l.filter((r) => r.score === l[0].score), aw = [], most = (key) => { const q = S.players.map((p, i) => [S[key][i], p]).sort((a, b) => b[0] - a[0]); return q[0][0] > 0 && (!q[1] || q[0][0] > q[1][0]) ? q[0] : null; }, b = most('best'), f = S.players.length > 1 && most('firsts'), w = most('hits');
    if (b && b[0] > 1) aw.push(['Longest series', b[1], `${b[0]} in a row`]); if (w) aw.push(['Best postman', w[1], many(w[0], 'chimney', 'chimneys')]); if (f) aw.push(['Early bird', f[1], `first down ${many(f[0], 'chimney', 'chimneys')}`]);
    return { title: S.players.length < 2 ? many(S.scores[0], 'point') + '!' : top.length > 1 ? (top.length === l.length ? 'A tie!' : `${names(top.map((r) => r.p.name))} share it!`) : `${top[0].p.name} wins!`, rows: l.map(({ p, note, score }) => ({ p, note, score })), awards: aw, again: null };
  }
}
const r2 = (v) => Math.round(v * 100) / 100; void STAR;
