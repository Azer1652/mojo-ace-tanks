# Adding a game

See how others were added: `git log --stat -- js/ice` (Thin ice, a small game that stands by itself) or `git log --stat -- js/bomb` (Bauble Bombers, which builds on another game).

## First decide

1. **How does it stay the same on every phone?** Pick one of the four ways in `docs/netcode.md`. This decides what the rules look like, so it comes first.
2. **What does one thumb do?** If that takes more than one sentence, make it simpler. See `docs/look-and-feel.md`.
3. **Who can play?** One to eight, elves included, and everybody online. Several people on one phone only where it suits the game: then say how many at a time, and who has to wait.
4. **How long is a match?** The lobby offers a short one. A round always ends, also when nobody does anything.
5. **What does somebody do who is out?** Not only watch.

A big new way to play an existing game, such as Storm the fort in Snowball Fight, is a setting of that game and not a new entry.

## The files, in the order that works best

| File | What is in it |
| --- | --- |
| `js/<kind>/sim.js` | The rules. No screen, no clock, no chance from outside. |
| `js/<kind>/bot.js` | The elves: `easy`, `normal`, `hard`. They look at the same things as a player. The tests need them as well. |
| `js/<kind>/host.js` | The referee, `extends Room`, with `static kind`, `least`, `defaults` and `beat`. Settings share one object with those of all other games, so give them names of their own. |
| `tests/<kind>.test.mjs` | Tests for these three, before there is anything to see. |
| `js/<kind>/view.js`, `models.js` | The picture, `extends Scene3D`. |
| `js/<kind>/play.js`, `css/<kind>.css` | Controls, messages and the score card, `extends Play`. |
| `art/<kind>.py` → `js/toys/<kind>.js` | The models. |
| `art/sound/effects.py` → `sounds/<kind>.mp3`, `js/<kind>/sounds.js` | The sounds and their stand-ins. |

A referee has to do all of this: a countdown that waits for slow phones, elves for whoever drops out, people who come in halfway, a page that reloads (also the host's, also right after the last round), a standstill of any phone, several groups on one phone if you offer that, points for the Family Cup, and "once more".

## Where a new game has to be entered

Nothing finds a game by itself. ✓ means that `npm test` complains when you forget it.

- [ ] `js/games.js`: name, icon, explanation, settings, tips
- [ ] `index.html`: the style sheet
- [ ] `js/config.js`: one more for `PROTOCOL`, and both numbers in `tests/plan.test.mjs` ✓
- [ ] `js/audio.js`: `FILES`. `js/music.js`: `SETS`
- [ ] `js/tour.js`: build every world and everything that can appear in it, for the Check page
- [ ] `package.json`: the new `.test.mjs` in the script `test`. Nothing warns you if it is missing.
- [ ] `tests/players.cjs`: a player for the usual tests
- [ ] `tests/list.mjs`: `EVERY`, the evenings, the three usual tests, your own tests, the sounds, and the line with `webkit`, `relay` and `live` ✓ (most of it)
- [ ] `tests/chaos.mjs`: how a virtual family plays it, and `OTHERS`
- [ ] `tests/mishap.e2e.cjs`: which step of building breaks, and how to see that the world is there after all
- [ ] `tests/live.e2e.cjs`, `tests/webkit.e2e.cjs`: their lists of games
- [ ] `tests/sound.test.mjs`, `tests/sound.e2e.cjs`: your `sounds.js`, and which sounds must be heard
- [ ] `tests/<kind>.e2e.cjs`: what is special about your game, with real fingers ✓ (that it is in the list)
- [ ] `.github/workflows/pages.yml`: the list `G` ✓
- [ ] `README.md`: how to play it, its files, its tests

`grep -rnw sled js/*.js tests .github package.json index.html README.md` shows every place where an existing game stands.

## When is it finished?

- [ ] Your own thumb shows in the very next picture, also on a guest's phone, and also after a standstill. There is a test for that.
- [ ] You have looked at pictures of every screen: upright, sideways, small, television, eight people. Nothing covers the action, and every button can be reached.
- [ ] Every setting, every level or board and every power-up has been played, by elves in a test and in pictures.
- [ ] Elves of all three levels play many whole matches to the end without anybody getting stuck, and `hard` wins more often than `easy`.
- [ ] Evenings: `calm`, `rough` and `storm`, about twelve of each, with different numbers.
- [ ] It works in Safari's engine, and together with Chrome.
- [ ] A slow phone still plays. In Chrome's tools or in a test: slow the processor down five times.
- [ ] The Check page builds it, and the README explains it.
- [ ] Every test on GitHub is green: `docs/testing.md`.
