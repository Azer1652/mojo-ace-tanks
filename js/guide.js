// First-round guide: a ghost hand shows each aiming gesture until the player has
// really done it. Progress is kept per player name, so everyone who shares a
// phone gets their own turn. It never blocks a control; Skip ends it.
const $ = (id) => document.getElementById(id);
const KEY = 'mat-guide';
const mouse = () => !matchMedia('(pointer: coarse)').matches;
const HANDS = {
  // tip: where the finger touches, in the drawing's own units
  one: { tip: [21, 8], art: '<circle class="dot" cx="21" cy="8" r="13"/><path d="M16 34V8a5 5 0 0 1 10 0v16a4.500 4.500 0 0 1 8 1 4.500 4.500 0 0 1 8 2 4.500 4.500 0 0 1 6 4v12c0 10-6 17-16 17h-3c-7 0-11-3-15-9L5 40c-3-5 3-9 7-6l4 4z"/>' },
  two: { tip: [24, 9], art: '<circle class="dot" cx="12" cy="9" r="12"/><circle class="dot" cx="36" cy="8" r="12"/><path d="M14 36 7.500 10a5 5 0 0 1 9.700-2.400L23 26l8-19a5 5 0 0 1 9.500 3L35 27a4.500 4.500 0 0 1 9 3v13c0 10-6 17-16 17h-2c-7 0-11-3-14-9L4 42c-2-5 4-8 7-5z"/>' },
  mouse: { tip: [24, 30], art: '<rect x="8" y="4" width="32" height="52" rx="16"/><path class="hot" d="M24 4a16 16 0 0 1 16 16v6H24z"/><path d="M24 4v22M8 26h32"/>' },
};
const STEPS = [
  { id: 'aim', need: 40, hand: 'one', text: 'Drag with one finger to aim', mouseText: 'Drag to aim', from: [-52, 16], to: [52, -16] },
  { id: 'pull', need: 30, hand: 'one', text: 'Pull the arrow to set angle and power', from: [0, 0], to: [40, -24] },
  { id: 'look', need: 25, hand: 'two', text: 'Slide two fingers to look around. Your aim stays put.', mouseHand: 'mouse', mouseText: 'Drag with the right mouse button to look around. Your aim stays put.', from: [-56, 0], to: [56, 0] },
];

export class Guide {
  /** cheer(): a step was completed. moved(): the card appeared, changed or went. */
  constructor(cheer, moved) {
    this.cheer = cheer; this.moved = moved; this.who = null; this.step = null; this.sum = {}; this.tip = null;
    try { this.seen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.seen = {}; }
    $('g-dots').replaceChildren(...STEPS.map(() => document.createElement('i')));
    $('g-skip').addEventListener('click', () => { if (this.who) { this.seen[this.who] = STEPS.map((s) => s.id); this.save(); } this.stop(); });
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.seen)); } catch { /* private mode: it just shows again */ } }
  done(id) { return (this.seen[this.who] || []).includes(id); }
  /** A player starts aiming: pick up at the first gesture they have not made yet. */
  start(name) { this.stop(); this.who = 'n:' + name.trim().toLowerCase(); this.sum = {}; this.next(); }
  stop() { clearTimeout(this.timer); this.who = this.step = null; this.busy(false); $('guide').classList.remove('away'); $('guide').hidden = true; this.glow(null); this.moved(); }
  /** Shows it again, for one player or (without a name) for everybody here. */
  reset(name) { if (name) delete this.seen['n:' + name.trim().toLowerCase()]; else this.seen = {}; this.save(); }
  next() {
    const s = (this.step = STEPS.find((q) => !this.done(q.id)) || null), box = $('guide');
    box.hidden = !s; box.classList.remove('yes', 'end'); this.glow(s && s.id === 'pull' ? 'slice' : null);
    if (!s) return;
    const m = mouse(), hand = HANDS[(m && s.mouseHand) || s.hand], svg = $('g-hand');
    $('g-text').textContent = (m && s.mouseText) || s.text;
    [...$('g-dots').children].forEach((d, i) => { d.className = this.done(STEPS[i].id) ? 'on' : STEPS[i] === s ? 'now' : ''; });
    svg.innerHTML = hand.art; svg.style.margin = `${-hand.tip[1]}px 0 0 ${-hand.tip[0]}px`; svg.style.transformOrigin = `${hand.tip[0]}px ${hand.tip[1]}px`;
    for (const [k, v] of [['--ax', s.from[0]], ['--ay', s.from[1]], ['--bx', s.to[0]], ['--by', s.to[1]]]) svg.style.setProperty(k, v + 'px');
    svg.style.animation = 'none'; void svg.getBoundingClientRect(); svg.style.animation = ''; // start the gesture from the beginning
    this.place(); this.moved();
  }
  /** Puts the hand where the gesture happens. tip: the arrow's end inside the side view. */
  place(tip = this.tip) {
    this.tip = tip; const s = this.step; if (!s) return;
    let x = innerWidth / 2, y;
    if (s.id === 'pull') { const r = $('slice').getBoundingClientRect(); if (!tip) return; x = r.left + tip[0]; y = r.top + tip[1]; }
    else { const top = $('g-card').getBoundingClientRect().bottom, low = Math.min($('hand').getBoundingClientRect().top, $('steps').getBoundingClientRect().top); y = top + (low - top) * 0.36; }
    $('g-spot').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  /** Steps aside while the overview map is open. */
  away(on) { $('guide').classList.toggle('away', on); this.place(); this.moved(); }
  /** The real finger is down: get the ghost hand out of its way. */
  busy(on) { $('guide').classList.toggle('busy', on); }
  /** The player moved this much with that gesture. */
  did(id, amount) {
    if (!this.who || this.done(id)) return;
    this.sum[id] = (this.sum[id] || 0) + amount;
    if (this.sum[id] < STEPS.find((s) => s.id === id).need) return;
    (this.seen[this.who] = this.seen[this.who] || []).push(id); this.save();
    if (!this.step || this.step.id !== id) { [...$('g-dots').children][STEPS.findIndex((s) => s.id === id)].className = 'on'; return; }
    // A moment of praise, then the next gesture.
    this.cheer(); this.step = null; this.glow(null); $('guide').classList.add('yes'); [...$('g-dots').children][STEPS.findIndex((s) => s.id === id)].className = 'on';
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (STEPS.some((s) => !this.done(s.id))) return this.next();
      $('guide').classList.remove('yes'); $('guide').classList.add('end'); $('g-text').textContent = mouse() ? 'Ready? Click FIRE!' : 'Ready? Tap FIRE!'; this.glow('fire');
      this.timer = setTimeout(() => this.stop(), 3500);
    }, 700);
  }
  /** That movement turned out to be the start of another gesture. */
  forget(id) { this.sum[id] = 0; }
  glow(id) { for (const k of ['slice', 'fire']) $(k).classList.toggle('teach', k === id); }
}
