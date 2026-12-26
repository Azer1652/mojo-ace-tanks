# Mojo Ace Games: guide for coding agents

Christmas party games for phones, in the browser: https://azer1652.github.io/mojo-ace-tanks/. One phone hosts, the others join with a link and connect straight to it (WebRTC). There is no server of our own, no build step and no dependency to install. The repository is public. It is called Mojo Ace Games now, but the address, the repository and `PREFIX` in `js/net.js` keep the old name: changing those breaks shared links, and rooms between a new page and an old one.

`README.md` says how each game is played and has the table of every file (*How it works*) and every test (*Tests*). This file and `docs/` hold what you cannot see from the code. Read the one that fits your task before you start:

| Your task | Read |
| --- | --- |
| Add a game, or a big new way to play | `docs/new-game.md` |
| Messages, clocks, reconnecting, anything with several phones | `docs/netcode.md` |
| Controls, screens, speed, models, sounds, texts | `docs/look-and-feel.md` |
| Run or write tests, read a failed check, release | `docs/testing.md` |

## Commands

```sh
npm start                      # the site on http://localhost:8080
npm test                       # all the rules; needs only Node 22; two or three minutes
node --test tests/ice.test.mjs # the rules of one game
npm run check                  # before a push: the rules, and one browser test for each game you changed
node tests/run.mjs "ice solo"  # any test from tests/list.mjs, by name; starts the servers it needs
npm run test:evening -- 1 4 rough ice   # whole evenings on virtual phones: seed, how many, mood, game
node tests/plan.mjs            # which tests GitHub is going to run for your changes
```

Browser tests need Playwright and the package `peer`: see `docs/testing.md`.

## How it fits together

- `js/games.js` lists the games. Each game is four things: a **referee** (`host.js`, extends `Room`, runs only on the hosting phone), a **Play** (`play.js`: controls and screen, on every phone, also the host's), a **View** (`view.js`: the 3D picture) and **rules** (`sim.js`: no screen, no clock, no chance from outside).
- The first game, the tanks, lives in `js/` itself. Every other game has its own `js/<kind>/` and `css/<kind>.css`.
- Kart race and Sleigh Rally build on the race. Bauble Bombers builds on sled bumping. A change in `js/race/` or `js/sled/` therefore changes other games too: test those as well.
- `js/room.js`, `net.js`, `main.js`, `play.js`, `scene.js`, `audio.js` and `toys.js` are used by every game. A change there needs every test.

## Rules that are easy to break

1. **Only `view.js` and what it imports may touch three.js** (`models.js`, `scene.js`, …). Rules, referee and elves run in Node, without a screen.
2. **Rules that every phone works out for itself must come out the same to the last bit.** In those files only `+ - * /`, `Math.sqrt`, `floor`, `abs`, `imul`; for a sine `dsin` from `js/sim.js`; never `Math.sin`, `pow`, `exp`, `hypot`, `Math.random` or the time. The top of each `sim.js` says what holds there.
3. **Copy what the referee sends.** On the host's own phone, `handle(m)` gets the very objects that the referee goes on using.
4. **Raise `PROTOCOL` in `js/config.js`** when messages, rules or saved matches change, or when there is a new game. Phones with an old page are then told to refresh.
5. **All drawing happens in the view's `draw()`.** The tests slow that function down on computers without a graphics chip.
6. **Never edit `js/toys/*.js`, `js/soundlist.js` or `sounds/*.mp3` by hand.** The scripts in `art/` make them.
7. **No destructuring with defaults in the head of a `for…of` loop**, such as `for (const [a, b = 1] of list)`. The iPhone's browser (26.5) breaks on it after a while: see `js/models.js`.
8. **Add no dependencies and no build step.** What the site needs is in `vendor/`.

## How the games have to feel

The owner decided these, mostly after somebody played:

- A button or thumb shows something **in the very next picture**, on every phone, whoever hosts. A hit is seen in the picture in which it counts.
- As smooth as the screen can go. No stop-motion and no other low frame rate on purpose. If a phone cannot keep up, give up sharpness first.
- Nothing steers, aims or moves for the player unless they asked for help.
- Online play comes first for a new game. Several people on one phone only where it suits the game.
- All text in the game is English, short and simple enough for a child.
- Everybody connects straight to the host. A detour by way of another player was built and taken out again.

## Style

- Plain words in names, comments and commit messages. A comment says why, not what.
- Lines are long and compact, and there is no formatter. Follow the file you are in, and do not reformat what you do not change.
- Commit messages: a first line that says what a player or developer notices (`Thin ice: when the host's phone stalls, no elf runs for the others`), then what was wrong and why.
- No personal data, keys or real family names in the repository.

## Working and releasing

- Work on a branch called `claude/<something>`: only pushes to those are checked by GitHub.
- A fault comes with a test that fails without the fix. Try it: run the new test on the old code too.
- Never skip, weaken or delete a test to get a green check. A test that fails once and then passes still needs an explanation: more than once it was a real fault.
- `main` is the live site: every push to it goes online within minutes. **Push to `main` only when the owner has said that this may go live**, and only a commit on which *every* test passed. No pull request: fast-forward. The steps are in `docs/testing.md`.
- When something here turns out to be wrong or missing, correct it in the same commit.

## Others may be at work too

Several agents often work here at the same time, each on a branch of its own.

- Start from the newest `main`: `git fetch origin main`. Look with `git branch -r --sort=-committerdate` whether somebody is busy with the same thing.
- Leave the branches of others alone: do not push to them, merge them or delete them, unless the owner asks for it.
- `main` may move while you are busy. Then merge it into your branch, and run every test again before you release.
- The same lists change with every new game (`js/games.js`, `tests/list.mjs`, `README.md`, …). In a merge, keep both sides. If two branches both raised `PROTOCOL`, raise it once more.
