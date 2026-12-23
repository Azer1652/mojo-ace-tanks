// What the tanks say. Every phone hears the same events and picks lines from
// the same numbers, so all screens in the room agree. {who} is the shooter.
import { WEAPONS } from './weapons.js';

export const LINES = {
  hit: ['That was my good side!', 'Ow! Right in the sprouts!', 'Oi, {who}!', 'I just had this painted!', 'Is that all you\'ve got?', 'My tinsel!', 'You\'re off my card list, {who}.', 'Mind the hat!', 'That\'ll leave a dent.', 'Rude!', 'Ho ho... no.', 'I felt that in my baubles.'],
  big: ['MUMMY!', 'I can see my house from here!', 'Was that legal?', 'Right. Who invited {who}?', 'I smell burnt gingerbread.', 'My ears are ringing. All is NOT calm.', 'That was a bit much, {who}!', 'I want to go home now.'],
  shield: ['Tickles!', 'Didn\'t feel a thing.', 'Ha! Cookie armour!', 'Was that a snowflake?', 'Boing!', 'Try harder, {who}.'],
  near: ['Was that meant for me?', 'Missed me!', 'Ooh, a draught.', 'Close, but no carrot.', 'I didn\'t even blink.', 'Nice try, {who}!', 'You\'ve got snow on my shoes.', 'Warmer... warmer...', 'My gran shoots better.', 'I felt the breeze on that one.'],
  far: ['Colder... colder...', 'Who are you even aiming at, {who}?', 'Bless.', 'That way! No, THAT way!', 'The snowman had it coming.', 'Need my glasses, {who}?', 'Good shot! At nothing.', 'I\'ll just wait here, then.'],
  self: ['I meant to do that.', 'Nobody saw that, right?', 'It was the wind!', 'Wrong end. Got it.', 'I\'m fine. I\'m FINE.', 'Who put my foot there?'],
  ko: ['Tell Santa I was good!', 'Avenge me!', 'Save me some pudding...', 'So cold... so festive...', '{who} gets no pudding!', 'I\'ll be back for New Year!', 'Finish... my... mince pie...', 'It was the sprouts that got me.', 'I regret nothing! Except this.', 'Worth it.'],
  sunk: ['I can\'t swiiiim!', 'Cold cold cold cold!', 'Who moved the island?', 'Is this the deep end?'],
  frozen: ['B-b-b-brrr!', 'I c-can\'t feel my tracks!', 'There\'s an icicle on my barrel!', 'Somebody put the kettle on!'],
  swap: ['Wait. How did I get here?', 'Hey, that was my spot!', 'I don\'t think we\'re in Lapland any more.'],
  overkill: ['Sorry. Not sorry.', 'Merry Christmas, everybody!', 'I\'ve been saving this one.', 'You may want to duck.', 'Is this thing on?', 'What does this button do?'],
  gift: ['Ooh, shiny!', 'For me? You shouldn\'t have!', 'It\'s what I always wanted!', 'Finders keepers!', 'No socks this year!'],
  boo: ['Boo!', 'Miss me?', 'Wooooo!', 'This is for earlier!', 'Being a ghost is great!', 'Guess who!', 'You can\'t shoot me now!'],
  pelted: ['Who threw that?!', 'I\'m being haunted!', 'That\'s going down my neck!', 'Not funny!', 'Ghosts can\'t DO that!'],
  champion: ['The cup is MINE!', 'I\'d like to thank my gran.', 'Same time next year?', 'Can I keep the crown?', 'Best. Christmas. Ever!'],
  second: ['So close!', 'I want a recount.', 'I let them win.', 'Silver is the new gold.'],
  third: ['A medal is a medal!', 'I was only here for the pudding.', 'Bronze goes with my tracks.', 'I can see the crown from here.'],
  win: ['I\'d like to thank my barrel.', 'Who wants a rematch?', 'And that is how it\'s done.', 'Seconds, anyone?', 'Best. Christmas. Ever.'],
};

/** A line of this kind. The same seed gives the same line on every phone. */
export function line(kind, seed, who = '') {
  const list = LINES[kind].filter((l) => who || !l.includes('{who}')); // nobody to blame? Then no name
  return list[mix(seed) % list.length].replace('{who}', who);
}
export const mix = (n) => { let h = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };

/** Listens to the battle and decides who says what: about one remark per shot. */
export class Talk {
  constructor() { this.said = true; this.by = -1; }
  /** events: everything that happened in one tick. Returns [{ i, text }]. */
  hear(events, S) {
    const out = [], hurt = new Map(), booms = [];
    const seed = (i) => S.n * 7919 + S.t * 131 + i * 17, name = (i) => (i >= 0 && S.players[i] ? S.players[i].name : '');
    const say = (i, kind, who = this.by) => { this.said = true; out.push({ i, text: line(kind, seed(i), name(who)) }); };
    const maybe = (i, pct) => mix(seed(i) + 5) % 100 < pct;
    for (const e of events) {
      if (e.e === 'fire') { if (WEAPONS[e.w].tier === 4) say(e.i, 'overkill', e.i); this.said = false; this.by = e.i; }
      else if (e.e === 'boom') booms.push(e);
      else if (e.e === 'dmg') { const h = hurt.get(e.i) || { amt: 0, soak: 0 }; h.amt += e.amt; h.soak += e.soak; hurt.set(e.i, h); }
      else if (e.e === 'freeze') { if (!this.said) say(e.i, 'frozen'); }
      else if (e.e === 'swap') { if (!this.said) say(e.j, 'swap'); }
      else if (e.e === 'plunge') { if (S.players[e.i].alive) say(e.i, 'sunk'); }
      else if (e.e === 'crate') { if (S.players[e.i].alive && mix(e.id * 31 + e.i) % 100 < 55) out.push({ i: e.i, text: line('gift', e.id * 7 + e.i) }); }
    }
    // Last words always get said, even if the tank had already complained.
    for (const e of events) if (e.e === 'ko') { const old = out.findIndex((o) => o.i === e.i); if (old >= 0) out.splice(old, 1); say(e.i, 'ko', e.o === e.i ? -1 : e.o); hurt.delete(e.i); }
    if (this.said) return out;
    let worst = -1, most = 0;
    for (const [i, h] of hurt) if (h.amt + h.soak > most && S.players[i].alive) { most = h.amt + h.soak; worst = i; }
    if (worst >= 0) {
      const h = hurt.get(worst), kind = worst === this.by ? 'self' : h.amt >= 45 ? 'big' : !h.amt ? 'shield' : 'hit';
      if (most >= 5 && (kind !== 'hit' || maybe(worst, 75))) say(worst, kind); else if (most >= 5) this.said = true;
    } else if (booms.length && !S.proj.length) {
      // The last bang of this shot, and nobody hurt: whoever was nearest comments.
      const b = booms[booms.length - 1]; let near = -1, nd = 24;
      S.players.forEach((p, i) => { const d = Math.sqrt((p.x - b.x) * (p.x - b.x) + (p.z - b.z) * (p.z - b.z)); if (p.alive && i !== this.by && d < nd) { nd = d; near = i; } });
      if (near >= 0 && maybe(near, 65)) say(near, nd < b.r + 7 ? 'near' : 'far');
      this.said = true;
    }
    return out;
  }
}
