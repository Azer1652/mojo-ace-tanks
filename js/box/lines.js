// Ding and Dong, two bells at the ringside, have something to say about everything.
// {a}: who did it. {b}: who it was done to.
const D = 'Ding', O = 'Dong';
export const LINES = {
  start: [[D, 'Welcome to Silent Fight!'], [O, 'It will not be silent.'], [D, '{a} against {b}. Peace on earth starts tomorrow.'], [O, 'I bet my clapper on {b}.'], [D, 'Two fighters, one ring, no manners.']],
  wallop: [[D, 'Right on the jingle bells!'], [O, '{b} saw stars. Paper ones.'], [D, 'That one came by express sleigh!'], [O, 'Return to sender!'], [D, 'Special delivery for {b}!'], [O, 'I felt that in my clapper.'], [D, '{b} will taste that until New Year.']],
  smash: [[O, 'Right through the guard!'], [D, 'Hiding does not help against that.'], [O, 'Knock knock. Who is there? {a}.']],
  counter: [[D, 'Too slow, {b}!'], [O, '{a} was quicker.'], [D, 'You snooze, you lose.']],
  open: [[O, 'Wide open, like a chimney!'], [D, 'The door was open, so {a} came in.'], [O, 'Free samples!']],
  blocked: [[D, 'Blocked! Now {a} is wide open.'], [O, 'Like punching a fruit cake.']],
  weak: [[O, 'My nan hits harder. She is a doorbell.'], [D, '{a} is out of puff. Catch your breath!']],
  miss: [[D, 'Swing and a miss!'], [O, 'The air had it coming.']],
  cane: [[D, 'A candy cane? That is what the hook is for!'], [O, '{b} has been hooked.']],
  poke: [[O, 'Right in the baubles!'], [D, '{b} only sees Christmas lights now.']],
  rock: [[D, 'That snowball went CLONK.'], [O, 'Solid craftsmanship.']],
  tinsel: [[O, 'Gift wrapped! Where is the bow?'], [D, '{b} is all tied up at the moment.']],
  pepper: [[D, 'Bless you!'], [O, 'A seasoned fighter.']],
  pudding: [[O, 'Is that a pudding in your glove?'], [D, '{a} is packing dessert.']],
  wedgie: [[D, 'Oh no. Not the wedgie.'], [O, 'That is brief and to the point.']],
  lights: [[O, '{b} lights up the room!'], [D, 'Shocking behaviour.']],
  caught: [[D, 'Caught! And the referee has a herring.'], [O, '{a} goes on the naughty list.'], [D, 'Something smells fishy. It is the herring.']],
  away: [[O, 'Do not look now, but the referee is not looking.'], [D, 'What a lovely moment to behave badly.'], [O, 'The penguin sees nothing. Nothing!']],
  down: [[D, '{b} is down!'], [O, 'Timber!'], [D, '{b} takes a long winter nap.'], [O, 'Tap, {b}, tap!']],
  rise: [[D, '{a} gets up! What a cookie!'], [O, 'Easter comes early: {a} has risen!']],
  snow: [[O, 'The crowd joins in!'], [D, 'Snowball from the cheap seats!']],
  fish: [[D, 'Somebody threw a fish.'], [O, 'The referee accepts gifts.']],
  tell: [[O, 'Somebody told on them!'], [D, 'Referee! Behind you!']],
  hurry: [[D, 'Ten more seconds!'], [O, 'Hurry up, the gravy is getting cold!']],
  ko: [[D, 'Knocked out! Good night, silent night!'], [O, '{b} has left the building. Mostly.'], [D, 'Somebody fetch a dustpan.']],
  cards: [[O, 'Out! Three times is a tradition.'], [D, '{b} may explain that to Santa.']],
  bell: [[D, 'That is me! I mean, that is the bell!'], [O, 'It goes to the judges. {a} wins!']],
};
/** Talk that is worth interrupting something else for. */
export const LOUD = new Set(['start', 'down', 'rise', 'caught', 'ko', 'cards', 'bell', 'hurry']);
const next = {};
/** Something to say about this, each time something else. → [who, text] */
export function line(what, a, b) { const l = LINES[what]; if (!l) return null; const i = (next[what] = next[what] === undefined ? Math.floor(Math.random() * l.length) : (next[what] + 1) % l.length); return [l[i][0], l[i][1].replaceAll('{a}', a).replaceAll('{b}', b)]; }
