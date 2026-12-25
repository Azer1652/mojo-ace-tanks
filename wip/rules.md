# Building one new minigame for "Mojo Ace Tanks" (read this first, all of it)

A static website with Christmas party games that a family plays on phones, together. It is live and it is played these days. You build ONE new game, completely: rules, elves (bots), pictures, sounds, tests, README. Somebody else is building other games at the same time in other folders.

## Where you work
- Only inside YOUR folder (named in your task). It is a git worktree on its own local branch. Never touch /home/user/mojo-ace-tanks or another worktree. Temporary files: `<your folder>/../<game>-tmp/` (make it), never inside the repo.
- Commit in sensible pieces on your local branch, `git add` with file names, never `git add -A`. NEVER push, never make a pull request, never comment on GitHub, no `gh`. No new branches. Never rewrite commits you did not make.
- Commit messages: plain words, what and why, and they end with exactly these two lines:
  Claude-Session: https://claude.ai/code/session_01Mn9yiMf4SaNTUdCrW7Sm82
  No model names anywhere else (not in code, comments, README).
- Never delete files you did not make. Old picture folders stay: every picture run gets its own new folder. Stop only processes you started yourself, by their id.
- Do not start other agents. Do not write to memory tools. No personal data (names, e-mail) to outside services. No downloads needed.

## What the owner cares about (learnt the hard way)
- It has to look and feel like a REAL game: modelled 3D toys (not circles and squares stamped together), light, shadows, juice (squash, particles, little hops, camera that breathes), good sounds. Christmas theme, funny, for ages 6 to 80. All text in English, short and plain.
- Buttery smooth at the full frame rate of the phone. Positions are interpolated between ticks; never a stop-motion effect. Whatever you press shows something in the very next picture on your own phone, never after a trip to the referee.
- Controls that a child understands without reading: one finger. Strength/aim spread evenly over the finger's movement. A finger that starts on "the thing" controls the thing; elsewhere it may turn the view. A hint (animated finger) until you did it once.
- Must work: alone against elves; several people on ONE shared phone taking turns; 2 to 8 phones in a room; a TV that only watches (the host's screen, 1100x620); somebody who comes in halfway; a phone that drops out (an elf stands in after a while) and comes back; the host reloading the page halfway (`keeps()`/`restore()`); everybody leaving and coming back. The game may never get stuck: whatever happens, every state ends by itself.
- Never require that everybody's phone answers before something goes on (there was a bug where a silent phone froze the whole match).
- Fair and not too easy: elves in three levels (easy, normal, hard); 💪 boost (0/30/60/100) makes it easier for a small child; the "help" option (assist) helps beginners. A match takes about 3 to 6 minutes. People who are out must not wait long, or have something to do.
- Phones from small (320x568) to large, upright and sideways, and a TV. Nothing on the screen may overlap or stick out. Respect the safe areas (`--sb`, `--st`, `--sl`, `--sr` in css).

## How the project works
Read (in this order, only what you need; do not print huge files, the js/toys/*.js files are megabytes of packed data): the header of `js/games.js` and the golf entry in it; `js/room.js`; `js/play.js`; `js/golf/host.js`, `js/golf/play.js` (closest example of referee + phone, turns on a shared phone, late putts, reload); `js/scene.js` (Scene3D: mood, particles `burst`/`puff`/`fireball`, `place`, `float`, `adapt`, `snowy()`), `js/sky.js` (open sky, light moods day/dusk/night, `skyDome`), `js/models.js` (`bake`, `shared`, `COLORS`, `hatOn`, `makeCrown`), `js/toys.js` (`toy(name, paint, dyes)`), `js/golf/view.js` and `js/golf/models.js` for how a scene with snow, trees, lamps, houses, halos is put together (you may import from them: makeSnow, makeScenery take a course-like object), `css/golf.css`, `js/tour.js`, `js/audio.js` (FILES), `js/music.js` (SETS), README.md sections "How it works" and "Tests for a new minigame".
- A game = `js/<kind>/host.js` (Referee extends Room, no DOM, no three.js), `play.js` (Play: controls and HUD, no three.js), `view.js` (extends Scene3D; only this and what it imports may touch three.js), `sim.js` (rules, pure), `bot.js`, `sounds.js`, `css/<kind>.css` (add the link in index.html), an entry in `js/games.js`.
- Everything that every device works out for itself must be exactly the same everywhere: only + - * / and Math.sqrt/floor/abs in the simulation (`dsin`, `dcos` in js/sim.js exist), never Math.sin/random/Date there. Time in ticks (60 per second is usual). Shared randomness: a seed.
- Messages: first message of a match `{ t: 'start', game: kind, ... }`, for latecomers the same with `t: 'snap'`. `M.id`/`S.id` identifies the match. The phone copies what it receives (`JSON.parse(JSON.stringify())`): on the host's own phone it is the referee's notebook.
- `this.S` in Play must have `players` ([{id,name,color,hat,bot,...}]) and `id`; `summary()` gives the results; `settle(result)` reports to the Family Cup (js/cup.js).
- The elves' thinking is spread over ticks (generator + a few ms per tick), see golf's `putts()`.
- Style of the code: dense, long lines, one-line functions, with friendly plain-language comments that say WHY. Match it. Careful: a `//` comment in the middle of a one-line statement swallows the rest. Never use destructuring with default values in a `for…of` header (`for (const [a, b = 1] of …)`): iPhones trip over that. Draw calls: aim for fewer than 40 per picture; bake what does not move into one mesh; reuse geometries, vectors and materials, nothing new per frame that can be avoided; dispose what you throw away (see golf's `strip`/`retire`).
- Models: Python scripts in `art/` (see `art/golf.py`, `art/common.py`, helpers in `art/shape.py`: box, ball, lathe, tube, loft, plate, blob, wobble, star, toy(), save()). Run with `/tmp/claude-0/s/274105466986/scratchpad/bv/bin/python art/<kind>.py` → `js/toys/<kind>.js`. Keep the pack under about 700 KB. Toys that exist already can be reused (`toy('penguin')`, 'elf', 'gifts', 'lamp', 'bench', 'house-far', 'xmas-far', 'tree', 'pine', 'cane', 'lolly', 'frosty', 'sled' … see the names at the bottom of art/golf.py and art/common.py). Avoid new colours in the palette of art/shape.py; if you really need one, only add it at the end.
- Sounds: `art/sound/effects.py` (`@sound('<pack>', …)`, helpers in kit.py; look at a few golf ones), build only your pack with `/tmp/claude-0/s/274105466986/scratchpad/bv/bin/python art/sound/build.py <kind>` → `sounds/<kind>.mp3` + `js/soundlist.js`. Under about 200 KB. Add the pack to FILES in js/audio.js, a music set in js/music.js (compose from the existing carols and styles), and `js/<kind>/sounds.js` with simple stand-ins for when the file is not there (like golf's).

## Tests: what has to be there
- `tests/<kind>.test.mjs` (add it to the "test" script in package.json): the rules, the elves on each level really differ, whole matches by the referee on virtual time, dropouts, latecomers, reload, never stuck, same result on every device.
- `tests/players.cjs`: an entry PLAYERS.<kind>. `tests/list.mjs`: add the game to EVERY, the evenings list, `game <kind> alone|shared|phones`, your own browser test, `mishap <kind>`, and the safari/live loop. `tests/chaos.mjs`: an entry (name, id, step, state, set, play) so whole evenings can be played. `tests/mishap.e2e.cjs`: the per-game lists. `tests/webkit.e2e.cjs` line 16 list, `tests/live.e2e.cjs` GAMES default, `tests/sound.test.mjs` and `tests/sound.e2e.cjs` lists, `.github/workflows/pages.yml` evening loop. Grep for `yule` to find every place where a game is listed.
- `tests/<kind>.e2e.cjs`: what is special about your game, with real fingers (`tests/kit.cjs`), on a small and on a sideways phone, and that nothing overlaps.
- `js/tour.js`: one line that builds and draws everything your game has to show (used by the check page).
- Never skip, weaken or delete a test to get green. If a test of another game breaks because of you, fix your side.

## Running things
- `cd <your folder>; export NODE_PATH=/opt/node22/lib/node_modules:/tmp/claude-0/s/274105466986/scratchpad/peer/node_modules; export BASE=http://localhost:<your port>/` - and start your own web server once, in the background: `python3 -m http.server <your port> --bind 127.0.0.1` in your folder. There is NO lasting introductions server on port 9000: run every browser test as `/tmp/claude-0/s/274105466986/scratchpad/brief/t.sh <your port> node tests/run.mjs "…"` in your folder. It starts both servers for that one run, stops them afterwards, and waits its turn when somebody else is testing. ALWAYS set BASE, otherwise you test somebody else's folder.
- `npm test` (rules of everything, about 40 s). `npm run -s test:evening -- <seed> <how many> <calm|rough|storm> <kind>`. `JOBS=2 node tests/run.mjs "game <kind> alone;<kind> …"`. Do not run the safari/webkit/relay/live tests; that happens later.
- The computer has 4 processors and is shared: at most 2 heavy jobs at once. Slow commands: split into independent parts that run at the same time in one tool call; anything over 2 minutes with run_in_background. Measuring scripts about a minute. Do not run the tests of other games unless you changed something shared.
- Playwright is there (`require('playwright')`, chromium without options). The test kit skips drawing by default: `open(b, name, { size, draw: 0 })` draws everything; you need that for pictures and for measuring. LOOK at your pictures (Read the png, in a separate call after making it) on several sizes, at several moments, and keep improving until it is really pretty and clear; a contact sheet: `/tmp/claude-0/s/274105466986/scratchpad/yu/contact.py <out> <cols> <files…>` (run with the python above).
- Handy: `python3 /tmp/claude-0/s/274105466986/scratchpad/brief/ed.py <your folder> <file>` replaces texts that must occur exactly once (see its top).
- Be economical: do not print large files or long logs (use head, cut -c, grep), do not re-read what you know, no long explanations in between.

## When you are done
Everything committed on your branch, `npm test` green, your browser tests green, evenings calm/rough/storm (3 seeds each) green, README updated (a section under "Play" for players in the style of the others, the file table under "How it works", the tests table). Then report in at most 25 lines: what the game is, how it is played, what you tested with the results, anything that does not work or that you are not sure of (honestly), the paths of 3 to 5 good pictures, and the shared files you touched.

## Learnt from the last games
- Any single message from a phone can get lost when its line goes dead. After a fresh snapshot the phone must believe the referee, not its own memory (a bauble that a phone "had" and the referee never heard of blocked a whole team). If the referee refuses something that a phone already showed, he must say so, so that the phone puts it right.
- A tap between two pictures must never get lost on a slow phone: remember it until the first tick that can use it.
- `results(p)` in tests/players.cjs is one text with ` | ` between the rows. Test thumbs keep running while a screenshot is made: let go first.
- `js/net.js` keeps checking whether people can still get in; do not touch js/net.js, js/room.js, js/main.js unless something is really broken there, and tell me if you did.
- The list of the lobby and long names: check with 8 people and a 12-letter name.

## Learnt from people who played curling (the owner's friends)
- One sign for one thing. Two arrows on the ice that said different things was confusing: show one line, along the way it really goes.
- Nothing special happens unless the player asks for it (a stone goes straight unless you press "bends left").
- Never make people rub or drag over the very thing they want to look at: a button to hold is better.
- Whatever stands in front of the thing you look at (people, snow, name tags, a little map) has to go aside.
- A new game also raises PROTOCOL in js/config.js by one and changes the numbers in tests/plan.test.mjs. The one who merges does that; leave it alone in your branch.

## Mistakes the full check found in the last games: do not make them again
- `catchUp(link)` must always send a full picture with `t: 'snap'`, also when the match is over: a page that has just been opened shows nothing before it had one, and stays on "busy".
- One phone for several people in turns: a late tap of the last player must never count for the next one, also when the phone stood still for a moment. Use `e.timeStamp` for when the finger came down (see `hasty` in js/stack/play.js).
- PLAYERS.<kind> in tests/players.cjs: `going` must also be true when the match is already over, `who` must stay true for seconds.
- Tests run on computers that sometimes stand still for 5 to 15 seconds: wait for something to become true and stay true, do not look once after a fixed time.
- Run at least 20 storm evenings with different seeds; 3 is not enough to find the rare ones.
- Nothing may cover the menu button (a finger pad did, once).
- Draw in `draw()` of the view and call it once per picture (`this.draw()`): the tests slow down exactly that function on their computers without a graphics chip (tests/light.cjs). A game that calls `r.render` elsewhere runs at 2 pictures a second there, and everything times out.
