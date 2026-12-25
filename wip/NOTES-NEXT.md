> Backup for whoever goes on with this branch. Take the folder `wip` out again before this branch is merged.

# Storm the fort: where I stopped (paused on request, usage limit)

Folder: /tmp/claude-0/s/274105466986/scratchpad/wt-fort, branch game-fort. Nothing pushed. Nothing of mine is running.
Briefing: ../brief/common.md and ../brief/fort.md. Port 8128, browser tests only through ../brief/t.sh 8128.

## Works (checked)
- js/snow/fort.js (rules), mates.js (his elves and ours), siege.js (referee), hooks in host.js, score.js, sim.js.
- tests/snow.test.mjs was 29 of 29 green after those hooks. Whole matches with elves play to their end (fort-tmp/bal.mjs).
- art/fort.py builds js/toys/fort.js: 26 toys, 24926 triangles, 556 kB. A pack of its own, so js/toys/snow.js is untouched.

## Half done
- js/snow/castle.js (scenery of three stages, wall, elves, giant, attacks, ending) is written and passes `node --check`, but has NEVER run and nobody imports it.
  It needs from js/snow/models.js, not there yet: exports of `jointed`, `solid`, `halos`; `jointed(parts, bones, kin)` in a general form; `Fighter` with a third argument (jacket colour), pose with `both` and `sad`, `grip(v, both)`.
  It needs from js/snow/view.js: mine, closeUp, forts, kit.ball, blobs, crumbs, jolt, strip, shake, setUp per leg (seat of each check: not looked at yet).
  Leftover `void` lines at its end, and in fort.js, mates.js, siege.js, to clean up.
- The models have not been looked at in a picture yet.
- art/fort.py is a new builder beside art/snow.py: the briefing named snow.py. Mention it in the report.

## Next
1. Balance, planned but not applied: grace 190/160/130, SENSE.easy.dig 150, Z.ease = max(0.75, foes/(n*0.95)), stage 3 needs less (stages about 75/100/145 s), need(n) = base * n^0.93 to 0.94. Then fort-tmp/cal.mjs, later bal.mjs with 100+ matches per cell.
   Last measured, seconds needed without a clock: easy/sleepy n=1 422, 2 355, 4 376, 8 404; normal/normal 430, 324, 334, 357; hard/sharp 335, 317, 324, 354. Clock is NIGHT = 330 s. Alone is too hard on easy and normal.
2. js/snow/storm.js (phone part) and hooks in play.js, seat.js, css/snow.css. Guard `b` events with i < 0 (men[-1]).
3. Exports in models.js, hooks in view.js, then pictures at 320x568, 390x844, 568x320, 740x360, TV 1100x620, split screens. Count triangles and draw calls before and after.
4. Sounds (art/sound/effects.py pack snow, js/snow/sounds.js), giant's music.
5. js/games.js: ['fort','Storm the fort'] in Play, `teams` only when sides === true, option `fortHard` with undefined for Normal (NOT in SnowHost.defaults, a test checks those keys). js/tour.js scenes.
6. Tests: rules (tests/fort.test.mjs, add to package.json), chaos.mjs, players.cjs, `snow fort` in snow.e2e.cjs and list.mjs, 24+ evenings storm and rough.
7. README, table of winning chances, full npm test, report of at most 25 lines through SubagentHandback.

## Not tested at all yet
Browser tests, full npm test, evenings, pictures, sounds.
