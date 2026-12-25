> Backup for whoever goes on with this branch. Take the folder `wip` out again before this branch is merged.

# Sled bumping (kind sled), worktree wt-sled, branch game-sled, port 8127 — where it stands

## Works (seen green)
- Rules, elves, referee, film (sync), controls, pictures, sounds, music, README, all registrations. Everything is committed.
- Browser: sled solo (360,740 / 740,360 / 320,568), sled shared 740,360, sled net 320,568; game sled alone/shared/phones, mishap sled, sound files, sound games.
  The game/mishap/sound runs were BEFORE commit b4a7ca9 (camera, css, banner, rest() for three thumbs); solo/shared/net were run after nearly all of it.
- Evenings: calm 3x2, rough 3x3, storm 2x3 + 7x3 (seeds 1,2,11-17) all ok, also before b4a7ca9.
- Cost: 0.11-0.17 ms script per picture, 24-45 draw calls, no leaks over 6 new tops.
- npm test: only test 77 (PROTOCOL and number of games; the merger raises them) and my own flaky "a match by the referee" were red.

## Half done
- tests/sled.test.mjs "a match by the referee...": the old check (at least 6 'out' messages) failed about 1 in 3, because hurry() tells no falls of elves once all people are out. New check is written and committed, but its 25x loop was stopped before any result was seen: run it again.
- Last edits in view.js not yet looked at: top margin 170 on screens higher than 480 (1024x768, TV 1100x620), names in the cable cars hidden while the score card is up.

## Next
1. `for k in $(seq 25); do node --test tests/sled.test.mjs; done`, then npm test (only 77 may be red).
2. Through t.sh, in the background: game sled alone/shared/phones, mishap sled once more; a few storm evenings with new seeds.
3. Pictures to look at: 1024x768 and TV 1100x620 with 8 people (`real2.cjs`, `stage.cjs`), Two Humps upright, day look of the ring (Doughnut), the redder warning.
4. Final report (at most 25 lines) through SubagentHandback: what, how to play, tests, doubts (from about 125 ms one way a shown fall can be taken back), 3-5 picture paths, shared files touched, test 77 for the merger.

## Handy (all in sled-tmp)
- real.cjs / real2.cjs <outdir>: the real game with 12-letter names; stage.cjs: chosen moments (never ask for a moment before -3.3 s, then there is no camera yet); cost.cjs: time and memory; e2e.sh, s10.sh: the browser parts in a row.
- "Connection refused" right after another t.sh run is only its old server that is just stopping: start again.
- Good pictures: s7/01-ring-844-7.png, s7/00-dome-390-10.4.png, s6/02-snowmen-740-3.png, s6/01-twins-360-16.png, s10/many6-1024-play.png
