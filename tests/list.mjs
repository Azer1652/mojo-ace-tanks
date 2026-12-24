// Every test that needs more than `npm test`: how many seconds it takes on one of GitHub's computers, and what it is about.
// tests/plan.mjs divides them over the computers with these numbers, and tests/run.mjs runs them and says when a number is
// no longer right. A new test only needs a line here; without a good guess, say 60.
/** Kinds of computers, and how many tests one of them does at the same time. A browser test mostly waits, a virtual evening never does. */
export const KINDS = { rules: 4, browser: 2, safari: 2, live: 1 };
const LIST = [];
/** about: the games a test plays. It is run when one of those changed, or something that every game uses. 'check' is the check page. */
const add = (kind, about, tests) => { for (const name in tests) LIST.push({ name, kind, about: about.split(' '), secs: tests[name] }); };
const EVERY = 'tanks race kart golf';

add('rules', EVERY + ' check', { rules: 40 });
add('rules', 'tanks check', { 'engines 1': 32, 'engines 1001': 32, 'engines 2001': 32 });
for (const [mood, tanks, one] of [['calm', 173, 116], ['rough', 120, 77], ['storm', 147, 83]]) {
  for (const s of [1, 101, 201, 301]) add('rules', 'tanks', { [`evening ${mood} tanks ${s}`]: tanks });
  for (const g of ['race', 'kart', 'golf']) add('rules', g, { [`evening ${mood} ${g} 1`]: one });
}

add('browser', 'tanks', {
  'multiplayer drop': 71, 'multiplayer reload': 91, 'multiplayer crash': 90, 'multiplayer host': 76, 'ghost solo': 36, 'ghost shared': 40,
  'multiplayer lobby': 42, 'multiplayer shared': 56, 'multiplayer ghost': 66, 'multiplayer cup': 69, 'multiplayer podium': 53, 'film replay 740,360': 52, 'film cup': 60,
  'touch 360,740': 51, 'touch 740,360': 62, guide: 41, 'cracker 360,740': 46, 'cracker 740,360': 45, 'mishap tanks': 21, 'safety heal': 71, 'safety gpu': 47, 'safety back': 106,
});
add('browser', 'race', { 'race solo': 81, 'race solo 740 360': 83, 'race strip': 12, 'race guided': 37, 'race tracks': 51, 'race jump': 105, 'race shared': 91, 'race net': 75, 'race drop': 62, 'mishap race': 39, net: 56 });
add('browser', 'kart', { 'kart solo': 93, 'kart solo 740 360': 98, 'kart tracks': 62, 'kart items': 64, 'kart net': 83, 'kart drop': 82, 'mishap kart': 40 });
add('browser', 'golf', {
  'golf solo': 82, 'golf solo 740,360': 94, 'golf shared': 72, 'golf net': 145, 'golf tv': 119, 'mishap golf': 28,
  'golf bowl,leap,loop': 78, 'golf waves,bridge,volcano': 97, 'golf crack,halfpipe,cheese': 78, 'golf stairs,baubles,avalanche': 65, 'golf bumps,wind,coaster': 67,
});
add('browser', EVERY, { 'sound games': 88 });
add('browser', EVERY + ' check', { 'safety check': 94, scroll: 79 });
add('browser', 'check', { 'safety old': 2 });
// What surrounds the games: joining, dropping out, sound. Only when something changed that they all use.
add('browser', '', { 'sound files': 22, 'sound iphone': 7, 'sound missing': 43, 'patience freeze': 56, 'patience away': 35, 'patience wrong': 27, 'patience cut': 23, 'line half': 15, 'line hang': 45, 'line deaf': 30, 'mishap spoilt': 25 });

// Safari's engine on Linux: every game by itself, and against Chrome with either of them as the host.
for (const [g, alone, first, second] of [['tanks', 128, 95, 80], ['race', 78, 115, 90], ['kart', 67, 90, 85], ['golf', 108, 95, 100]]) add('safari', g, { [`webkit ${g}`]: alone, [`relay webkit,chromium ${g}`]: first, [`relay chromium,webkit ${g}`]: second });

// Three real browsers that find each other through the real public server.
add('live', EVERY + ' check', { 'live check': 150 });
for (const [g, secs] of [['tanks', 160], ['race', 110], ['kart', 85], ['golf', 110]]) add('live', g, { [`live ${g}`]: secs });

export const TESTS = LIST.map((t) => ({ ...t, about: t.about.filter(Boolean) }));
/** Before a push: one short test for each game that changed. */
export const QUICK = { tanks: ['multiplayer shared'], race: ['race solo'], kart: ['kart solo'], golf: ['golf solo'], check: ['scroll'], all: ['mishap tanks', 'mishap race', 'mishap kart', 'mishap golf', 'multiplayer lobby'] };
