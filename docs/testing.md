# Testing and going live

The table in `README.md` (*Tests*) says what each test proves. This is about working with them.

## What you need

`npm test`, the evenings and `tests/plan.mjs` only need Node 22. For the rest, install the tools **outside** this folder, because the repository has no dependencies:

```sh
npm i --prefix ~/mat-tools playwright peer bun
~/mat-tools/node_modules/.bin/playwright install chromium   # not needed where Chromium is there already
export NODE_PATH=~/mat-tools/node_modules
```

`bun` is only for `tests/engines.mjs`, and `webkit2gtk-driver` and `xvfb` (from apt) only for the tests in Safari's engine.

## While you work

| When | Command |
| --- | --- |
| Rules, referee, elves | `node --test tests/<kind>.test.mjs` |
| Controls or picture | `node tests/run.mjs "<kind> solo"`. For pictures as well: `node tests/<kind>.e2e.cjs solo 740,360 <folder>`, with a server on port 8123. The top of each file says which parts it has |
| Anything between phones | `node tests/run.mjs "<kind> net"`, and evenings: `npm run test:evening -- 1 4 storm <kind>` |
| Before a push | `npm run check` |

- `tests/run.mjs` starts a web server on port 8123 and an introductions server on 9000. **If something is running on 8123 already, it uses that**, even when it serves another copy of this folder. In that case serve this folder yourself and set `BASE=http://localhost:<port>/`.
- Run at most two browser tests at the same time on four processors. With more, everything stands still and tests fail for no reason.
- An evening is decided by its number: the same number gives the same evening. So a failure can be played again with the number from the log. On GitHub other numbers are played every time.

## Writing a test

- **A fault first gets a test that fails.** Then mend it. Put the old code back for a moment (`git stash push js`) and see the test fail on that.
- **Wait for what should happen**, with `until()`, and never for a fixed time. GitHub's computers stand still for ten seconds and more. Something that only lasts a moment can be over before you look: accept what comes after it as well.
- Measure in ticks or pictures of the game, not in seconds on the wall.
- Use real fingers (`touch`, `swipe` in `tests/kit.cjs`), not clicks.
- An error in the console of any page fails the test, and so do the words "resync" and "out of step".
- `window.__game` gives the test `game` (the Play), `view` and `ses` (with `ses.host`, the referee).
- To let a phone stand still: `const t = performance.now(); while (performance.now() - t < 5000);` inside the page. Call `game.frame(0.016)` right after it to get the picture before the referee's turn. `standstill()` in `tests/sled.kit.mjs` does this without a browser.
- In the lab with virtual phones: `phone.busy(ms)`, or `builds` and `settles` for how long a phone needs for a new world and for its first picture. `first` says what it does when it wakes up: listen (`'words'`), or draw (`'pictures'`). See `tests/start.mjs`.
- `tests/light.cjs` keeps drawing to a small share of the time, by replacing `draw()` of the view. A new kind of drawing that goes past `draw()` makes every test with several phones slow.
- A new test needs a line in `tests/list.mjs`.

## The check on GitHub

Every push to a branch `claude/…` starts *Check everything* with the tests for what changed. The next push to that branch stops it. By hand it runs everything:

```sh
gh api -X POST repos/{owner}/{repo}/actions/workflows/check.yml/dispatches -f ref=<branch>
gh api "repos/{owner}/{repo}/actions/workflows/check.yml/runs?per_page=5" --jq '.workflow_runs[] | [.id, .event, .head_sha[0:7], .status, .conclusion] | @tsv'
gh api "repos/{owner}/{repo}/actions/runs/<run>/jobs?per_page=60" --jq '.jobs[] | [.id, .name, .conclusion] | @tsv'
gh api repos/{owner}/{repo}/actions/jobs/<job>/logs
```

It takes twenty to thirty minutes, on twenty computers, and longer when the check of another branch is busy: they share those twenty. Macs are off, because GitHub is short of them.

**A test that failed**: the log has *What it said*, with a line for each phone: how many pictures it made each second, how many seconds it lost, and its longest standstill. What failed is done again at once.

- Twice wrong: a real fault, in the game or in the test. Never make the test easier before you know which.
- Wrong once and then well ("hiccup", ⚠️): the check stays green. Still read why. A long standstill explains a wait that ran out. It does not explain a wrong answer: "after 57 pictures instead of one" looked like a slow computer more than once, and was a fault that was on the live site.
- When tests have become slower for good: `node tests/run.mjs --learn <log> …` takes over the new times.

## Going live

`main` is the live site. Only when the owner has said that this may go live:

1. Everything is committed and pushed to the branch, and `git fetch origin main && git merge-base --is-ancestor origin/main HEAD` succeeds. Otherwise merge `main` first.
2. Start the full check by hand. It has to be green **on exactly this commit**, and so does the check of the push. If you change anything, even a word in a test, start again.
3. `git push origin <full commit id>:main`. No pull request, no merge commit, never by force.
4. The workflow *Deploy to GitHub Pages* tests once more and publishes. Follow it to the end: `gh api "repos/{owner}/{repo}/actions/workflows/pages.yml/runs?head_sha=<full commit id>"`.
5. Compare the live files with the commit. Add something like `?x=123` to each address, because GitHub keeps copies for some minutes.
6. Tell the owner what is new, in words for players. If `PROTOCOL` went up: a phone that still has the page open has to reload it.

Nobody here has a real iPhone. Say so when something could only be tried in Safari's engine on Linux.
