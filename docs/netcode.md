# Several phones in one match

## Who talks to whom

Everybody connects to the host, and only to the host (`js/net.js`, a star). PeerJS's free public server introduces the phones to each other; after that everything goes phone to phone. The host's phone runs the referee, a subclass of `Room` (`js/room.js`), and also plays like everybody else.

| In the referee | What it does |
| --- | --- |
| `this.send(m)` | To everybody, in order, nothing gets lost. Also straight to the host's own screen, as **the same object**. |
| `this.cast(m)` | To the other phones, by the fast lane: some never arrive, or arrive out of order. For positions and thumbs. Your own screen gets it with `this.deliver(m)`. |
| `hear(id, m, link)` | What a phone says. Trust nothing in it: check types and ranges. |
| `catchUp(link)` | Everything about this moment, for one phone that comes in, comes back or asked for it (`{ t: 'sync' }`). |
| `late(r)` | Somebody new came in during a match. |
| `tick()` | Every `static beat` milliseconds. |
| `keeps()`, `restore(saved)` | What has to survive when the host's page reloads. |
| `settle({ rows, teams, star })` | The match is over. For the Family Cup: see the top of `js/cup.js`. |

The first message of a match is `{ t: 'start', game: kind, … }`. For whoever comes in halfway it is the same with `t: 'snap'`. A page that has just been opened shows nothing before it had one of these, so `catchUp` always sends a complete `snap`, also after the last round. Give messages the number of their match or round (`n`), and ignore those with another number.

If something breaks on a screen, `stumble()` in `js/main.js` asks the host for everything afresh. So a `snap` in the middle of a round has to work at any time, and must not throw away what this phone knows better, such as where its own player is.

## Four ways to stay together

Take the simplest one that still answers in the very next picture.

| Way | Games | How |
| --- | --- | --- |
| Only commands | Tanks, Mini golf, Curling, Gift Tower | Every phone works out the same result from "hit like this, at that tick". Your own shot starts at once. |
| Everybody moves their own player | Race, Kart race, Sleigh Rally, Thin ice, Chimney drop, Yule Nukem, Snowball Fight | Your phone moves you and says where you are. The referee decides about what is shared, such as ice, presents, points. The others are shown a moment late, so that they glide. Whether something hits you is decided on your own phone. |
| A film that is made again | Silent Fight (`js/box/reel.js`), Sled bumping and Bauble Bombers (`js/sled/tape.js`) | For players who bump into each other all the time. Every phone works out the whole round from everybody's thumbs, and goes back a few pictures when a thumb comes in late. |
| Only the host works it out | The toys in Yule Nukem, all elves | For what no player steers. |

In the first and third way the rules must give the same answer **to the last bit** on every phone. In the second way too, for what everybody works out, such as the flight of a snowball:

- Only `+ - * /`, `Math.sqrt`, `floor`, `abs`, `imul`. For a sine: `dsin` and `dcos` from `js/sim.js`, in degrees. Browsers differ in `Math.sin`, `pow`, `exp`, `atan2` and `hypot`.
- Chance comes from a seed that the referee sends.
- Numbers are rounded for the way over the line. The phone that sends them has to go on with the rounded ones too, as `js/snow/sim.js` does: with a sine that is worked out once, rounded and then sent.
- Walk through lists in the same order everywhere.

`node tests/engines.mjs 1` compares the engines of Chrome and Safari for the tanks. The tests `relay webkit,chromium <game>` do it for every game.

## Clocks

The referee has the time: milliseconds since the start, below nought during the countdown. It sends that along. A phone takes the message that travelled quickest as the best one, puts a clock that is wrong right at once before the start, and gently after it.

- Count in ticks of the match, never in pictures. `frame(dt)` gets at most a tenth of a second, however long the phone stood still.
- The countdown waits for phones that are still building the world: they say `{ t: 'here' }` when they have drawn it.
- The host builds as well, and is silent meanwhile. In the race family the others then wait (`hush()` in `js/race/play.js`), and the host tells them that it begins before it starts building. `node tests/run.mjs "start race"` plays every order in which phones can stand still at the start. The referees of the other games still count their own standstill as time that they waited for the others (`lined`).

## Phones that stand still

This is where most of the hard faults came from. A phone stands still while it builds something, while somebody answers a call, or when the browser is in the background. All of its timers and pictures stop, and then everything comes at once. Think through each of these for anything you build:

1. **The host stood still.** It heard nobody in that time. That is its own silence and not theirs, so no elf may take over. Most referees measure the gap between two ticks for this (`gap` in `tick()`).
2. **What nobody saw did not happen.** After a long gap the referee turns its clock back to where the match stopped. The phones have to go back as well: whatever counts up to "now" (`ran`, what was already sent, thumbs that lie in the future) goes back with it. The referee forgets times that lie ahead of its new clock. If one of the two forgets this, a player stays frozen for as long as the standstill lasted.
3. **The next picture can come before the referee's next tick, or after it.** Test both orders.
4. **Messages have piled up.** First listen to all of them, and only then decide that somebody is away, out or too late.
5. **A phone wakes up.** Do not play the missed seconds as quickly as possible, and do not let the player fall through ice that is still there. What the thumb does now counts in the next picture. News from before the sleep, such as "an elf steers for you", is old.
6. **Taps that waited.** A tap counts for the moment at which the finger came down. It must never act on something that was not on the screen yet, such as the next person's turn.

Who is not heard of for a second or two is steered by an elf, and gets the controls back with the first message.

## Coming, going, reloading

- A phone that has been silent for ten seconds counts as away. It keeps its place in the match, and gets it back by the id in its `localStorage`.
- The host's room and match are kept in `localStorage` (`mat-host`, or `mat-one` for a match on one phone) for three hours, as long as `PROTOCOL` is the same.
- The host only leaves a match by choice. Nothing that goes wrong may delete a saved match.

## When a phone cannot get in

`js/why.js` shows after half a minute how far it got and what both phones know about the line. Ask for a picture of that screen before you guess.

There is no relay server (`RELAYS` in `js/config.js` is empty), so some pairs of networks have no way to each other. Wi-Fi that keeps its own devices apart is one example. Passing messages on by way of another player was built and taken out again, because the owner wants the straight line to work: do not bring it back without asking.
