import sys; sys.path.insert(0,'/tmp/claude-0/s/274105466986/scratchpad/sled-tmp')
from ed import ed
ed('README.md',
("checks that it is in one piece and has room for everybody.\n","""checks that it is in one piece and has room for everybody.

### Sled bumping

Teddy bears on sleds, on top of an icy mountain above the clouds. Bump the others off, and stay on it yourself.

- **Drag anywhere to lean.** The sled slides that way, and slides on when you let go, so start to brake in time.
- **Dash** with the button, or with a quick tap at the place you want to go. Two rockets shoot you forward, and whoever you hit goes flying. Then it takes two seconds to load again.
- **Points:** one for everybody who falls before you, and one for everybody you push off. After 3, 5 or 7 rounds the most points win.
- **The mountain crumbles,** from the outside in. What shakes and turns red falls into the clouds a moment later, so no round takes longer than a minute.
- **Six mountains:** the Pudding, the Doughnut with a hole in it, the Wobbly Plate that tips over to where the weight is, the Two Humps with a bridge between them, the Bouncy Snowmen on their springs, and the Merry-go-round.
- **Presents:** a pudding makes you heavy, spikes give you grip, a boxing glove makes your next bump a huge one, and a gust of wind blows everybody around you away.
- **Fell off?** A parachute brings you to the cable car. From there you roll giant snowballs over the ice: tap where. Everybody sees them coming.
- **One phone:** up to four people at the same time, each with a thumb in their own corner, where a quick tap is a dash. With more, you take turns. **Keyboard:** the arrows or W, A, S, D lean and the space bar dashes. Two can share: arrows with Enter, and W, A, S, D with the space bar.
- **For beginners:** *Brake for me at the edge* keeps you on the mountain unless somebody pushes, and 💪 gives someone a heavier sled that is harder to push.

Everybody bumps into everybody at the same moment, on every phone. To make that feel immediate, each phone works out the whole round by itself, sixty times a second, from the thumbs of all players. Your own thumb counts at once. When somebody else's thumb arrives a little late, the phone goes back a few ticks and does them again, and the small difference glides away. The referee's phone does the same and decides who really fell. `tests/sled.kit.mjs` measures how far apart the pictures are on slow and shaky lines.
"""),
("| `js/ice/view.js`, `js/ice/models.js`, `js/ice/sounds.js` | The ice, the water, the gingerbread men and the camera, and what it all sounds like. |\n","""| `js/ice/view.js`, `js/ice/models.js`, `js/ice/sounds.js` | The ice, the water, the gingerbread men and the camera, and what it all sounds like. |

Sled bumping:

| File | Job |
| --- | --- |
| `js/sled/sim.js` | The mountains, sliding, dashing, bumping and falling, tick by tick. Exactly the same on every phone. |
| `js/sled/tape.js` | The film: goes back to the last moment that is certain and plays it again with every thumb that is known by now. |
| `js/sled/host.js`, `js/sled/bot.js` | The referee, who hears every thumb and decides who fell, and the elves. |
| `js/sled/play.js`, `css/sled.css` | Thumbs, dashes, snowballs, the slow motion of the last bump and the score card. |
| `js/sled/view.js`, `js/sled/models.js`, `js/sled/sounds.js` | The mountain, the clouds, the bears and the camera, and what it all sounds like. |
"""),
("`curl`, `ice`, `stack` or `snow`)","`curl`, `ice`, `sled`, `stack` or `snow`)"),
("and three phones that must agree on every hole. |\n","and three phones that must agree on every hole. |\n| `tests/sled.e2e.cjs` | Sled bumping: leaning, dashing and rolling a snowball with real fingers and with a keyboard, each seen in the very next picture, four thumbs on one phone, and three phones that must agree on where a bump ends. |\n"),
)
ed('js/tour.js',("import { GIFTS } from './ice/host.js';","import { GIFTS } from './ice/host.js';\nimport * as hill from './sled/sim.js';"),
("\n  { const v = view('stack');","""
  { const v = view('sled'); Object.keys(hill.TOPS).forEach((key, id) => out.push([GAMES.sled.name, hill.TOPS[key].name, () => { // every mountain: whole, crumbling, with presents and everything they do, somebody who falls and somebody in the cable car
    const L = hill.mountain(key, 4, 3), spots = hill.places(L, 4), S = { id, r: id % 3, n: 't' + id, on: [0, 1, 2, 3], players: who }, men = hill.newRound(spots).s.map((s, i) => ({ i, ...s, lx: 0.5, lz: 0.5 })), at = L.gifts[1] ? L.gifts[1].at + 5 : 700, b = hill.throwOver(L, 3, at - 90, 0, 16, 0, 0), g = { S, L, tick: -60, time: -60, men, got: 0, balls: [], tx: 0, tz: 0, lead: 1, watch: 0, crowd: false, slow: 0, closed: false };
    v.setTop(S, [0], L); v.rise = 9; v.frame(0.02, g); Object.assign(men[0], { heavy: 200, grip: 200, glove: 1 }); men[1].wind = 3; men[2].fell = at - 20; men[3].fell = at - 400; men[2].x = L.R + 1; v.launch(1); v.bump(0, 1, 0.9, 0, 0, true); hill.GIFTS.forEach((kind) => v.gift(kind, 0, 0, 0, true)); if (L.men.length) v.boing(0, 1, true); v.hit(1, false); v.over(2, true); v.mark(1, 1);
    for (const [more, o] of [[0, { balls: [b] }], [30, { balls: [b], watch: -1 }], [90, { watch: -1, crowd: true }], [1500, { slow: 1 }]]) v.frame(0.05, { ...g, ...o, tick: at + more, time: at + more }); v.cheer(0); v.party(); v.frame(0.05, { ...g, tick: 1600, time: 1600, closed: true }); }])); }

  { const v = view('stack');"""))
