// Every test that needs more than `npm test`, and what it is about. tests/plan.mjs chooses from these and divides them over
// the computers, and tests/run.mjs runs them. A new test only needs a line here. How long each one takes is in tests/seconds.json;
// `node tests/run.mjs --learn <log>` keeps that up to date.
import { readFileSync } from 'node:fs';

/** Kinds of computers, and how many tests one of them does at the same time. A browser test mostly waits, a virtual evening never does. */
export const KINDS = { rules: 4, browser: 2, safari: 2, live: 1 };
export const SECONDS = JSON.parse(readFileSync(new URL('seconds.json', import.meta.url), 'utf8'));
export const TESTS = [];
/** about: the games a test plays. It is run when one of those changed, or something that every game uses. 'check' is the check page. */
const add = (kind, about, names) => { for (const name of names) TESTS.push({ name, kind, about: about.split(' ').filter(Boolean), secs: SECONDS[name] || 60 }); };
const EVERY = 'tanks race kart rally golf box yule curl ice drop bomb sled stack snow';

add('rules', EVERY + ' check', ['rules']);
add('rules', 'tanks check', ['engines 1', 'engines 1001', 'engines 2001']);
for (const mood of ['calm', 'rough', 'storm']) {
  add('rules', 'tanks', [1, 101, 201, 301].map((s) => `evening ${mood} tanks ${s}`));
  for (const g of ['race', 'kart', 'rally', 'golf', 'box', 'yule', 'curl', 'ice', 'drop', 'bomb', 'sled', 'stack', 'snow']) add('rules', g, ({ yule: [1, 7], bomb: [1, 5] }[g] || [1]).map((s) => `evening ${mood} ${g} ${s}`)); // those of Yule Nukem and Bauble Bombers take longest: in two halves
}

for (const g of ['race', 'kart', 'rally']) add('rules', g, [`start ${g}`]);

// The usual tests, see tests/game.e2e.cjs. A new game gets all three: alone, shared and phones. These four had tests of their own
// before that, which do more: they only get what was missing, and a taste of each part.
add('browser', 'tanks', ['game tanks alone', 'game tanks phones']);
add('browser', 'race', ['game race shared']);
add('browser', 'kart', ['game kart phones']);
add('browser', 'rally', ['game rally alone', 'game rally phones']); // everybody has a phone of their own there
add('browser', 'golf', ['game golf alone']);
for (const g of ['box', 'yule', 'curl', 'ice', 'drop', 'bomb', 'sled', 'stack', 'snow']) add('browser', g, ['alone', 'shared', 'phones'].map((n) => `game ${g} ${n}`));
// And their own.
add('browser', 'tanks', [
  ...['drop', 'reload', 'crash', 'host', 'lobby', 'shared', 'ghost', 'cup', 'podium'].map((n) => 'multiplayer ' + n), 'ghost solo', 'ghost shared', 'film replay 740,360', 'film cup',
  'touch 360,740', 'touch 740,360', 'guide', 'cracker 360,740', 'cracker 740,360', 'mishap tanks', 'safety heal', 'safety gpu', 'safety back',
]);
add('browser', 'race', ['race solo', 'race solo 740 360', 'race strip', 'race guided', 'race tracks', 'race jump', 'race shared', 'race net', 'race drop', 'mishap race', 'net']);
add('browser', 'kart', ['kart solo', 'kart solo 740 360', 'kart tracks', 'kart items', 'kart net', 'kart drop', 'mishap kart']);
add('browser', 'rally', ['rally solo', 'rally solo 740,360', 'rally turn', 'rally turn 740,360', 'rally net', 'mishap rally']);
add('browser', 'golf', [
  'golf solo', 'golf solo 740,360', 'golf shared', 'golf net', 'golf tv', 'mishap golf',
  'golf bowl,leap,loop', 'golf waves,bridge,volcano', 'golf crack,halfpipe,cheese', 'golf stairs,baubles,avalanche', 'golf bumps,wind,coaster',
]);
add('browser', 'box', ['box fingers', 'box table', 'box crowd', 'mishap box']);
add('browser', 'yule', ['yule thumbs', 'yule tour', 'yule levels', 'yule friends', 'mishap yule']);
add('browser', 'curl', ['curl solo', 'curl solo 740,360', 'curl shared', 'curl net', 'mishap curl']);
add('browser', 'ice', ['ice solo', 'ice solo 740,360', 'ice shared', 'ice net', 'mishap ice']);
add('browser', 'drop', ['drop solo', 'drop sideways', 'drop shared', 'drop net', 'mishap drop']);
add('browser', 'bomb', ['bomb solo', 'bomb solo 740,360', 'bomb shared', 'bomb net', 'mishap bomb']);
add('browser', 'sled', ['sled solo', 'sled solo 740,360', 'sled shared', 'sled net', 'mishap sled']);
add('browser', 'stack', ['stack fingers', 'stack table', 'stack clouds', 'mishap stack']);
add('browser', 'snow', ['snow fingers', 'snow table', 'snow friends', 'snow fort', 'mishap snow']);
add('browser', 'tanks', ['sound games']);
for (const l of ['race kart rally', 'golf box yule curl', 'ice drop bomb', 'sled stack snow']) add('browser', l, ['sound games ' + l]);
add('browser', EVERY + ' check', ['safety check', 'scroll 360,640', 'scroll 740,360']);
add('browser', 'check', ['safety old']);
// What surrounds the games: joining, dropping out, sound. Only when something changed that they all use.
add('browser', '', ['sound files', 'sound iphone', 'sound missing', 'patience freeze', 'patience away', 'patience wrong', 'patience cut', 'line half', 'line hang', 'line deaf', 'why', 'mishap spoilt']);

// Safari's engine on Linux: every game by itself, and against Chrome with either of them as the host.
// And three real browsers that find each other through the real public server.
add('live', EVERY + ' check', ['live check']);
for (const g of ['tanks', 'race', 'kart', 'rally', 'golf', 'box', 'yule', 'curl', 'ice', 'drop', 'bomb', 'sled', 'stack', 'snow']) { add('safari', g, [`webkit ${g}`, `relay webkit,chromium ${g}`, `relay chromium,webkit ${g}`]); add('live', g, [`live ${g}`]); }

/** Before a push: 'game <name> alone' for each game that changed, or these. */
export const QUICK = { race: ['race solo'], kart: ['kart solo'], check: ['scroll 360,640'], all: ['game golf alone', 'multiplayer lobby', 'mishap race', 'mishap kart'] };
