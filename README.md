# Mojo Ace Games

Toy tanks battle inside a snow globe. Drive, aim, set your power, and bounce shells off the glass. It is a set of 3D Christmas games for up to 8 players that runs in a phone browser with nothing to install. The tanks came first; pick another game at the top of the lobby.

## Play

1. One person opens the game and taps **Host a game**.
2. Everyone else scans the QR code, or opens the link and enters the four-letter code.
3. Pick a game and tap **Start**.

Everyone stays in the room when you switch games, and a Family Cup counts points across all of them.

### Tanks

Each round has two stages: everyone drives and parks, then everyone aims. Nobody can move once aiming starts. The shots then play out one by one, with a different tank firing first each round.

Pick a goal in the lobby: **Most points** (knocked-out tanks return), **Last one standing**, or **Battle royale**, where the outer ground breaks off after every round until only a small island is left.

Other ways to play, in every game:

- **On the TV:** host from a laptop plugged into the TV and tick *This is the TV*. Phones become the controllers.
- **Share one phone:** pass it around. This needs no connection once the page has loaded.
- **Practise v elves:** just you against the computer.

To aim, drag with one finger, or pull the arrow in the side view to set angle and power together. Two fingers turn, tilt and zoom the camera without touching your aim. The aim line only shows how a shot starts; judging where it lands is the game. Beginners can turn on *Longer aim line* from the in-game menu.

The first time someone aims, a ghost hand shows them each gesture. It goes by player name, so everyone sharing a phone gets their own. *How to play* has a button to see it again.

Drive into a gift to grab it. The first tank there gets it. A gift holds two to
four things: always a weapon, plus any mix of more weapons, health (+30) and
shield (+30, up to 60). A shield takes damage before your health does.

Cards are blue when uncommon, gold when rare and fiery red when they are overkill.

**Christmas crackers** pop at the start of rounds 2, 5, 8 and so on, with a joke and a surprise rule for that round: moon gravity, double damage, overkill for everyone and more. Turn them off in the lobby, or add your own jokes and rules in `js/twists.js`.

**Ghosts:** in *Battle royale* and *Last one standing*, knocked-out players stay in the game as ghosts. Once a round they can throw a snowball (5 damage, never a knockout), drop a gift next to someone or stir up the wind. It happens after everyone has parked and before anyone aims, and nobody ever has to wait for a ghost.

**Shot of the match:** every match ends with a slow-motion replay of the best shot. Damage, knockouts, distance and bounces off the glass all count, and a plain snowball scores better than an overkill weapon that does the same damage.

**Family Cup:** switch it on in the lobby to add up points over 3, 5 or 7 matches. First place earns 10 points, then 7, 5, 4, 3, 2 and 1 (in teams: 8 for winning, 5 for a draw, 3 for losing). The shot of the match earns 2 extra and the last match counts double. The leader wears a crown, and the cup ends with a podium. Elves play along but do not score. The host's device keeps the points for three weeks, so a cup can be spread over several days, as long as the same device and browser hosts.

**Talking tanks** comment on hits, misses and their own demise. Turn them off in the in-game menu, or write your own lines in `js/talk.js`.

**Playing with children or beginners?** Tap 💪 next to their name in the lobby to give them 30, 60 or 100% more health and damage.

### Race

Toy cars on snowy roads, for 1–8 drivers. The car drives by itself: hold the left or right side of the screen to steer, both to brake and then back up (arrow keys work too). Hold a turn until sparks fly and let go for a burst of speed. Orange strips give one as well, deep snow slows you down, ice makes you slide, and driving close behind someone keeps the wind off you. Cars pass through each other.

There are five tracks and 2, 3 or 5 laps. Gingerbread Ring is the one to start on. The others have ramps to jump from and more: Frozen Lake has penguins crossing the ice, Reindeer Pass is steep, Night Market has bumps to hop over, and Ski Mountain climbs for half a lap and then goes down all the way to the finish. Uphill is slow, downhill is fast. Each phone times its own driver, so a slow connection costs nobody a place. Once the first person is home, the others have 40 seconds. If someone drops out, the computer drives on for them until they are back. On a shared phone everyone drives in turn, against recordings of those before them.

A car goes where you point it. 💪 makes it a little faster and helps to steer: a little at +30%, clearly at +60%, and at +100% it nearly drives itself. *Help me steer* in the in-game menu gives yourself that last kind of help. In the Family Cup the fastest lap earns 2 extra points.

### Kart race

The race with gift boxes, and with cars that bump into each other. Drive through a blue box for a surprise and tap the big button to use it (or press the up arrow). The further behind you are, the better the gift.

| | Surprise | What it does |
| --- | --- | --- |
| 🍬 | Candy | A burst of speed. |
| ❄️ | Snowball | Rolls along the road and spins the first car it meets. |
| 🦌 | Reindeer | Runs after whoever is just ahead of you. |
| 🍮 | Pudding | Drops behind you and stays there until someone slips on it. |
| 🛡️ | Glass bauble | Stops one hit. |
| ⭐ | Star | You go faster, nothing can stop you, and whoever touches you spins. |
| 🌨️ | Blizzard | Snows in and slows down everyone ahead of you. |

With small children, set *Surprises* to **Friendly**: then nothing is thrown. On a shared phone everyone drives in turn, and the puddings stay on the road for whoever comes next. In the Family Cup, whoever hits the most cars earns the 2 extra points.

Your own phone decides whether something hits you, so you are never hit by something that was nowhere near you on your own screen.

### Sleigh Rally

A few short races in a row, seen from above, and nearly everything is allowed. The sleigh drives by itself; you say where to. Drag a thumb to where you want to go, or choose a button for left and one for right in the lobby. The first time on a phone, the game explains itself before the start.

Whoever has the most **candy canes** after the last race wins. You get them for your place, for wrecking others and by picking them up along the road. Hold *Throw* for snowballs and *Boost* to go faster: when that is empty, let go and it fills up again. Ramming hurts too, most of all into the snow wall. Whoever falls to pieces is back two seconds later, but leaves some canes on the road for anybody to pick up.

What lies on the road looks like the button it is good for: a snowflake fills your pile of snowballs, a rocket fills your boost, and a heart mends your sleigh.

Between two races everybody takes one thing from the **workshop**: a better engine, runners, armour, big snowballs, a big rocket, or baubles to drop behind you. There is not enough for everybody to take the same, and whoever has the fewest canes chooses first.

Choose 1, 3 or 5 races of 1 to 3 laps, on one of four tracks or on a different one each time. Whoever is behind goes a little faster, so that there is always somebody to ram. In the Family Cup, whoever wrecks the most sleighs earns 2 extra points. On a computer: arrow keys, space, shift, and E for baubles. Everybody needs a phone of their own, so it is not in the list when one phone goes round.

### Mini golf

Pick **Mini golf** at the top of the lobby and choose 3, 6 or 9 holes. Every match draws them at random from 27, easy ones first, and brings back old ones only when the new ones run out: from a gentle first lane to a snow volcano, a loop and a rollercoaster. Everyone plays the same hole at the same time, and balls roll right through each other. Fewest strokes wins.

- **To putt,** put a finger on your ball, pull back like a slingshot and let go. The arrow shows direction and strength. Slide back to where you started to cancel. One finger anywhere else turns the view, a pinch zooms, and the flag button shows the whole hole. On a computer, use the mouse, or the arrow keys and space.
- **Ice** is slippery, **deep snow** stops a ball short, **water** costs a stroke, **puddings** bounce you away and **chimneys** are short cuts. The windmill, the train, the swinging baubles and the big snowballs do not wait for anyone.
- **Hills** pull the ball along: arrows on the felt point down. Balls really fly, off a ramp, over a crest or down the stairs. A ball that falls into a **pit** costs a stroke, and a ball that is too slow for the **loop** rolls back out.
- Four strokes over par and you pick up the ball. Anyone who comes in late joins at the next hole, with two over par for each hole they missed.
- **One phone:** everyone putts once, then it is the next person's turn. You can also play all by yourself.
- **For beginners:** *Show where my ball will roll* draws the path, bounces included, and 💪 gives someone a bigger hole.
- In the Family Cup, a hole in one, or else the best single hole of the match, earns the 2 extra points.

To add a hole, describe it in `js/golf/courses.js` and run `npm test`, which checks that it can be finished, that par is fair and that no ball escapes. The top of that file says what a hole can have: hills, slopes, steps, ramps, pits, loops, wind and all kinds of moving things.

### Silent Fight

Christmas boxing with dirty tricks. Santa, Mrs. Claus, a snowman, a nutcracker, a gingerbread man, a turkey, a reindeer and a yeti, all made of clay, and nobody gets really hurt: a snowman who loses his head puts it back on, and now and then the right way round.

- **Jab** is quick and stops a wallop. **Wallop** is slow and strong, and goes right through a guard. **Block** stops jabs, and leaves whoever threw one wide open for a moment. You can always see a punch coming.
- **On the floor?** Tap as fast as you can. Three times down, or not up before ten, is a knockout. When the bell rings first, whoever did best wins.
- **Dirty tricks:** everybody has one in their pocket, such as a candy cane, pepper or a snowball with a rock in it. The referee is a penguin. Use it while he looks the other way: if he catches you, you get his herring in the face, and the third time you are out.
- **More than two players** box a tournament, with a final. Whoever is waiting is the crowd: throw snowballs, throw the penguin a fish so that he looks away, or tell him that somebody is cheating.
- **One phone:** lay it flat on the table between the two boxers. Everybody has their own end, the right way up. Held sideways, each has a side. On one keyboard it is W A S D against the arrow keys.
- **For beginners:** *Tell me what to do* says which button to press, and 💪 gives someone harder punches and a thicker skin. In the lobby you can switch off the dirty tricks and the snowballs.
- In the Family Cup, whoever got away with the most dirty tricks earns the 2 extra points.

To add a boxer, model the parts in `art/box.py` and describe them in `js/box/men.js`. A dirty trick is one line in `js/box/tricks.js`, and a picture of it in `js/box/view.js`.

### Yule Nukem

A shooter as in the nineties, big pixels and all. Santa's toys have gone mad. Fight your way through nine levels together: find the baubles that open the gates, press the buttons, look for the secrets, and beat the three bosses. There is no blood: toys burst into wrapping paper, and people only get gift-wrapped.

1. **The Village, the Post Office, Santa's Workshop.** At the end waits the Nutcracker King.
2. **The Toy Store, the Night Train, the Circus.** Big Ted has the last word there.
3. **The Ice Caves, the Cocoa Mine, the Robot Factory.** Where Santabot 3000 is made.

After a level the host taps *Next level*, and everybody keeps their weapons. *Start at* begins with any level you like.


- **Left thumb walks, right thumb slides to turn.** The red button shoots, and you can go on turning with the thumb that holds it. Aiming up and down goes by itself.
- **Five weapons:** a snowball gun that never runs out, a candy cane shotgun for close by, a fairy light gun that jumps from toy to toy, a pudding launcher for a whole group at once, and the Big Festive Bauble, which clears a whole hall. You find them on the way.
- **Eight kinds of toys:** wind-up soldiers lift their gun before they shoot, so step aside. Jack-in-the-boxes crouch before they jump. Rubber ducks run at you and burst, also next to other toys. And later on: gingerbread men, snowmen, teddies, toy helicopters, and tin knights, whose shield stops nearly everything that comes from the front.
- **How hard?** From *A bit cross*, for children, by way of *Mad* and *Raving mad* to *Silent Nightmare*. When everybody is gift-wrapped at once, you go back to the last checkpoint, and so do the toys. Only not on *A bit cross*, or when everybody has *Aim and shoot for me*. After a number of attempts what you popped stays popped, so nobody gets stuck.
- **Together, up to eight.** The more people, the tougher the toys, and the more of them. Someone who is gift-wrapped is free again when a friend stands next to them for a moment. Whatever lies on the floor is there for everybody, so nobody has to race for it.
- **Some walls are not what they seem.**
- **One phone:** everybody plays in turn, and carries on where the last one stopped.
- **For beginners:** *Aim and shoot for me* does just that, and an arrow shows the way. 💪 gives someone harder hits and a thicker coat.
- **With a keyboard:** W A S D walks, the mouse turns and shoots, or use the arrow keys and space. 1 to 5 choose a weapon.

The levels are drawn in letters in `js/yule/levels.js`, and `js/yule/level.js` says what each letter means. A new level is one more drawing: it gets its place in the list, in *Start at* and in the tests by itself. `npm test` checks that everybody can get everywhere, and lets elves play each level to the end. The toys and weapons are modelled in `art/yule.py`, and the phone turns the toys into pixels by itself.

### Curling

Slide your stones down the ice, as close to the middle of the rings as you can, and knock the others out of the way. Two teams, or everybody for themselves.

- **Pull the stone back and let go.** How far you pull is how hard it goes; the bar shows which pull ends in the rings. A finger anywhere else looks around, and back to the start is no throw.
- **Straight or not.** A stone goes straight on, unless you tap the button with the arrow: then it bends to the left or to the right, so that you can go around a stone that is in the way. It hardly bends at first and most at the end. The dots on the ice show the way as far as the rings. The next stone goes straight again.
- **Sweep.** Hold the broom button while your team's stone slides: it goes further, and bends less. A ring on the ice shows where it is going to stop. When everybody plays for themselves you sweep your own stone.
- **Scoring:** the team with the stone closest to the middle gets a point for every stone that is closer than the best one of the other team. For themselves, a stone is worth 5, 3, 2 or 1 points, by the ring it touches. A stone that does not pass the red line is taken away.
- **One phone:** pass it around. On several phones you all watch the same stones, and team mates sweep for each other.
- **For beginners:** *Show where my stone will stop* draws its whole way over the ice while you aim, and 💪 gives someone a stone that finds the middle more easily.
- **With a keyboard:** the arrows aim, Q and E make the stone bend, the space bar throws, holding it sweeps, and V shows the rings.

### Gift Tower

A snowman holds up a tray, and everybody builds one tower on it together, in turns. A balloon swings your present to and fro. Tap anywhere to let go of it. Whoever makes a present fall loses a candy cane, an avalanche with a penguin on it clears everything away, and a new tower begins. No candy canes left, and you are out. The last one wins.

- **The tray leans** to where the weight is. If the tower hangs to the left, drop a little to the right.
- **Perfect!** Right in the middle of the present below, and yours stays put, earns a star, and the tower stands still for a while.
- **Boxes are easy.** Baubles, Christmas puddings and gingerbread houses are not. The list on the right shows who gets what next.
- **The higher the tower, the faster the balloon.** With 24 presents a tower is finished: three stars for whoever puts on the last one, and nobody loses a thing.
- **Out of candy canes?** You are a cloud now. Once for every tower you may blow at it, left or right. If it falls that very turn, you can be back in the game.
- **One phone:** it says whose turn it is, and the next present waits for a fresh tap. **Alone,** without elves, it is about how high you get: the flag on the big candy cane shows your record.
- **For beginners:** *Show where my present will land* does just that, and 💪 gives someone a slower balloon and a kinder tower. In the lobby you can also choose how wobbly the tower is.
- In the Family Cup, whoever has the most stars earns the 2 extra points.

A present is one line in `KINDS` in `js/stack/sim.js`, its shape for the eye is modelled in `art/stack.py`. `npm test` checks that towers of 25 stand still for as long as anybody waits.

### Snowball Fight

Everybody has a wall of snow on the village square, and somebody else to throw at. Hold a finger anywhere on the screen: you come up from behind your wall. Slide to aim, let go to throw, and you duck again by yourself. Every hit is a point, and whoever is hit is a snowman for a moment. Santas against Elves, or everyone for themselves.

- **Behind your wall you are safe,** up you are not. But every ball takes a block away. Run to a better place with the two arrow buttons, or sit still for a moment and mend the hole in front of you.
- **The dots show where the ball goes.** Hold on a little longer and the ball gets bigger, and breaks more.
- **Snowed under?** Tap, tap, tap, and you are free sooner.
- **The sleigh brings presents.** Hit one for an ice ball that goes through walls, a giant snowball that rolls over everything, or a snow blower that throws five at once.
- **Look up.** There is snow in the tree behind everybody. Hit it, and it comes down on whoever stands under it.
- **A tie?** Then comes the golden snowball: the first hit wins the round.
- **Storm the fort** is the third way to play: all of you together against a giant snowman who took the Christmas presents. Break down his wall, run on to the courtyard, and then beat the giant himself, before the children wake up. He shows what he is up to. Run when he lifts a big snowball, duck when he jumps, throw into his mouth when he takes a deep breath, and hit his nose when he sees stars. A friend under the snow? Tap the button and your ball digs them out. Fall behind, and he slowly gets tired, so that a family with small children has a chance too. If everybody is snowed under, he blows you back a bit. It is as hard for one as for eight, and in the lobby you choose how strong the giant is.
- **One phone:** two people lay it flat between them and each have a half, or sit next to each other and hold it sideways. With more people you take turns, two at a time.
- **With a keyboard:** hold the space bar to come up, aim with the arrows, let go to throw. A and D run.
- **For beginners:** *Help me aim* pulls the ball towards the nearest of the others, and 💪 gives someone snowballs that hit more easily and less time under the snow.
- In the Family Cup, whoever has the most hits earns the 2 extra points.

What the special snowballs do is in `KINDS` in `js/snow/sim.js`, how clever the elves are in `LEVELS` in `js/snow/bot.js`, and the toys are modelled in `art/snow.py`. How strong the giant is, is in `LEVELS` in `js/snow/fort.js`, and he and his castle are modelled in `art/fort.py`: a phone fetches those only when somebody storms the fort.

### Thin ice

You are a gingerbread man on a lake of three layers of ice, and gingerbread does not like water. Every tile you touch cracks and falls a moment later. Stay dry the longest.

- **Drag anywhere to run.** The ring under your thumb shows which way and how fast. Tap, or press the button, to hop over a hole.
- **Fell through?** You land on the layer below and run on. Under the last layer there is only water.
- **Points:** one for everybody who fell in before you. After 3, 5 or 7 rounds the most points win.
- **Presents on the ice:** hot cocoa makes you fast, a feather makes you so light that nothing breaks under you, and frost mends the ice all around.
- **In the water** you float in a rubber duck and throw snowballs: tap a tile and it breaks. After a minute the lake starts to melt, from the outside in.
- **One phone:** up to four people at the same time, each with a thumb in their own corner. With more, you take turns. **Keyboard:** the arrows or W, A, S, D run and the space bar hops. Two can share: arrows with Enter, and W, A, S, D with the space bar.
- **For beginners:** *Stop me at the edge of a hole* does what it says, and 💪 gives someone ice that holds longer.

A lake is a few lines in `LAKES` in `js/ice/sim.js`; `npm test` checks that it is in one piece and has room for everybody.

### Chimney drop

Everybody flies a sleigh over the same village street, all at once, and drops presents down the chimneys.

- **Drag up and down, anywhere, to fly.** Left and right helps a little too. **Tap** to let a present go, with the same thumb, another finger or the big button. A present keeps the speed of the sleigh, so let go a little before the chimney.
- **Points:** 10 for a wide chimney of brick, 15 for a narrow candy stick and 30 for a golden one. From higher up it is worth more, and so is being the first one there. The third in a row counts double, from the sixth on three times.
- **A miss** slides off the roof. Next to the house it still gives a small point or two, and on somebody's head a few more.
- **The black house** with the angry face wants nothing. It throws your present back, and that costs points.
- **Look out** for roofs, church towers, windmills, thunder clouds, geese and aeroplanes with a banner. A bump makes you tumble for a moment and ends your series, no more than that. The crow steals a present instead. The smoke of a factory lifts you up.
- **Balloons:** the striped one fills your sack. The one with the snowflake freezes the sacks of all the others for a moment. Your sack holds five presents, and a new one is ready every two seconds.
- **Three flights** (or two, or four) of just under a minute, each faster than the one before. *The sky is* calm, lively or wild: that is how much flies around up there.
- **One phone:** two people fly at the same time, each on half of the screen. With more, you take turns over the same street, and see how the ones before you flew. **Keyboard:** the arrows fly and the space bar drops. Two can share: W, A, S, D with the space bar, and the arrows with Enter.
- **For beginners:** *Show me where the present lands* draws its way down, green when it goes down a chimney, and roofs lift you over them instead of throwing you. 💪 gives someone wider chimneys.

The houses are in `HOUSES` in `js/drop/sim.js` and modelled in `art/drop.py`; every match has streets of its own. `npm test` checks that there is always a way through.

### Bauble Bombers

A board full of presents, and everybody has a glass bauble with a fuse in it. Blast the presents open, get stronger, and be the last one standing.

- **Walk with the four arrows** at the bottom left. Only where your thumb is counts, so it can slide from one arrow to the next, and it may be a little beside them. Between two arrows the one you came to last goes first: walk to the right, push up a little, and you go up at the first corner.
- **Lay a bauble** with the button, a second finger anywhere or a quick tap on the board. An arrow never lays one. A little over two seconds later it bursts in four directions. In the last moments you see on the floor how far. One blast sets off the next.
- **In the presents:** a *golden bauble* makes yours bigger every time, up to nine squares far. With *one more bauble* you can lay several at once. *Skates* make you faster, *boots* kick baubles away, a *jumper* saves you once, a *star* blasts right through presents, and a *giant bauble* blows up everything around it. Brussels sprouts make you drop baubles for five seconds, whether you want to or not.
- **Four boards:** Town Square, the Frozen Pond where you slide on, the Toy Workshop with belts that carry you and your baubles, and the Rooftops where you go down one chimney and come out of the other. With five or more people the board is bigger.
- **Points:** one for everybody who is out before you, and one for everybody you catch. After 3, 5 or 7 rounds the most points win.
- **When time is up** blocks of snow fall, from the edge to the middle, so every round ends. You see each one coming.
- **Out?** You sit on the edge of the board and throw small baubles back onto it: tap where.
- **One phone:** up to four people at the same time. There is no room for so many arrows, so everybody drags a thumb in their own corner, and a quick tap there lays a bauble. With more, you take turns. **Keyboard:** the arrows or W, A, S, D walk and the space bar lays a bauble. Two can share: arrows with Enter, and W, A, S, D with the space bar.
- **For beginners:** *My own baubles do not hurt me* says what it does, and 💪 gives someone an extra bauble to begin with, and then a jumper that saves them once.

What is in which present is the same on every phone and dealt out fairly over the starting corners. The round is a film that every phone works out for itself, as in Sled bumping, so what your thumb does is in the very next picture.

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

### Tips for hosts

- Keep the host's screen on and the game in front. The host's device runs the match, so if it sleeps, everyone waits. A laptop is the safest host.
- If someone loses connection, they rejoin by themselves. An elf drives their tank meanwhile.
- If the host's browser closes, open the game again on that device and tap **Go back to hosting**. The others wait and reconnect by themselves. The same works for a match on one shared phone.
- Carols are off until you switch them on, under **Menu** or in the lobby. Do that on one device only, such as the laptop or the TV.
- Somebody cannot get in? After half a minute their screen says how far they got, with the details below it. A picture of that tells what is wrong. Until then, let somebody else host.
- The same Wi-Fi is the most reliable. Some mobile networks block direct phone-to-phone connections, and the free relay this game once used is gone; see `js/config.js` to add a TURN relay of your own. The **Check this phone** page tells you which kind of network you are on.

## Publish

Every push to `main` runs `.github/workflows/pages.yml`, which tests the game rules, plays a few virtual evenings and only then deploys to GitHub Pages. There is no build step. This needs **Settings → Pages → Source** set to *GitHub Actions* once.

## How it works

Working on the code, by hand or with a coding agent? Start with [AGENTS.md](AGENTS.md): the rules that are easy to break, and where to find the rest.

What every game shares:

| File | Job |
| --- | --- |
| `js/games.js` | The list of games. Add one here. |
| `js/room.js` | Who is in the room: roster, settings, reconnects, the Family Cup. |
| `js/net.js` | WebRTC connections, introduced by the free PeerJS server, with a fast lane for positions. |
| `js/why.js` | What somebody sees who cannot get in for half a minute: how far they got, and what both phones know about the line. |
| `js/play.js` | What each device does in any game: who plays here, short messages, passing the phone. |
| `js/scene.js` | The 3D basics: light, particles, labels, coping with slow phones. |
| `js/toys.js`, `js/toys/` | The modelled toys, and the code that unpacks and paints them. |
| `js/models.js` | Puts the toys together into tanks, shots and scenery. |
| `js/audio.js`, `js/samples.js`, `js/soundlist.js` | All sounds of the tanks and the menus, the player behind them, and the list of what is where in `sounds/`. |
| `js/music.js` | The carols: notes, arrangements, and which game gets which. |
| `js/cup.js` | The Family Cup's points and table. |
| `js/main.js` | Menus, lobby and results. |

The tanks:

| File | Job |
| --- | --- |
| `js/sim.js` | The rules and physics. Gives identical results on every device, so only players' commands are sent. |
| `js/weapons.js` | Weapon stats. Tweak or add weapons here. |
| `js/twists.js` | The jokes and surprise rules inside the Christmas crackers. |
| `js/ghosts.js` | What ghosts can do, and how long the show takes. |
| `js/replay.js` | Finds the shot of the match and works out how to replay it. |
| `js/cinema.js` | The replay and the podium, as you see them. |
| `js/talk.js` | What the tanks say, and when. |
| `js/host.js` | The referee: clock and turn flow. |
| `js/bot.js` | Computer players. |
| `js/view.js` | The globe, tanks, effects and cameras. |
| `js/slice.js` | The side view you aim in. |
| `js/guide.js` | The first-round guide with the ghost hand. |
| `js/game.js` | Touch controls and HUD. |
| `check.html`, `js/check.js` | The **Check this phone** page. |
| `js/trial.js` | Plays random matches to compare devices; used by the Check page and the tests. |

The race, in `js/race/`:

| File | Job |
| --- | --- |
| `track.js` | The tracks as lists of points, with their ramps, bumps and animals, and where a car is on them. |
| `car.js` | How a car drives, how the elves drive it, and how it travels between phones. |
| `host.js` | The referee: start, laps, times, dropped-out drivers, turns on a shared phone. |
| `play.js` | Steering, your own car and the HUD. |
| `view.js`, `models.js`, `sounds.js` | The landscape, the cars, the cameras, and the sounds with the engine. |

The kart race, in `js/kart/`, adds to the race:

| File | Job |
| --- | --- |
| `items.js` | What is in the boxes and how likely, what it does, and how cars bump. |
| `host.js` | Hands out the boxes, keeps track of what is on the road, and plays the elves' surprises. |
| `play.js`, `view.js` | The button, bumping your own car, and what it all looks like. |

Sleigh Rally, in `js/rally/`, also builds on the race:

| File | Job |
| --- | --- |
| `sim.js` | The tracks, how a sleigh drives, rams, throws and falls to pieces, what lies on the road and in the workshop, and how the elves do all that. |
| `host.js` | The referee: the races and the workshop in between, who has how many canes, who hit and wrecked whom, and the elves. |
| `play.js`, `view.js`, `sounds.js` | The thumb and the buttons, your own sleigh, the scores and the workshop, the picture from above, and the sounds. |

Mini golf:

| File | Job |
| --- | --- |
| `js/golf/courses.js` | The holes. Add one here. |
| `js/golf/sim.js` | How a ball rolls. Identical on every device, so only the putts are sent. |
| `js/golf/score.js` | Counting strokes, standings and the star of the match. |
| `js/golf/host.js` | The referee: clock, strokes and late arrivals. |
| `js/golf/bot.js` | The elves' putts. |
| `js/golf/play.js`, `css/golf.css` | Aiming, turns and the scorecard. |
| `js/golf/view.js`, `js/golf/models.js` | The camera, and everything there is to see. |
| `js/golf/sounds.js` | Taps, bounces and splashes. |

Silent Fight:

| File | Job |
| --- | --- |
| `js/box/sim.js`, `js/box/tricks.js` | The rules, sixty times a second, and the dirty tricks. Identical on every device, so only the buttons are sent. |
| `js/box/reel.js` | One film of the fight for everybody: a button that comes in late is put where it belongs, and the last moments are played again. |
| `js/box/bouts.js` | The draw: who fights whom, and the final. |
| `js/box/host.js`, `js/box/bot.js` | The referee: when a button counts, late arrivals, the crowd. And the elves. |
| `js/box/play.js`, `js/box/corner.js`, `css/box.css` | The buttons, the bars and the cards, once or twice on one screen. |
| `js/box/view.js`, `js/box/figure.js`, `js/box/men.js` | The ring and the camera, how clay moves and comes apart, and who is who. |
| `js/box/lines.js`, `js/box/sounds.js` | What Ding and Dong have to say about it, and what it sounds like. |

Yule Nukem:

| File | Job |
| --- | --- |
| `js/yule/levels.js`, `js/yule/level.js` | The nine levels, drawn in letters, and what the letters mean. |
| `js/yule/world.js`, `js/yule/way.js` | What is where: walls, steps, doors, belts, the way to somewhere. And where to go next. |
| `js/yule/hero.js`, `js/yule/arms.js` | Walking, and the weapons. Each phone does this for its own player, so that it answers at once. |
| `js/yule/foes.js` | What the toys and the three bosses do, and how fierce they are. Only the host works that out. |
| `js/yule/host.js`, `js/yule/bot.js` | The referee: who popped what, doors, checkpoints, whose turn it is. And the elves. |
| `js/yule/play.js`, `js/yule/pads.js`, `js/yule/bar.js`, `css/yule.css` | The picture on your own phone, the thumbs, and the bar with your face in it. |
| `js/yule/view.js`, `js/yule/build.js`, `js/yule/paint.js`, `js/yule/paint2.js`, `js/yule/bake.js` | The camera, the building, its wallpaper dot by dot, and how models become pixels. |
| `js/yule/sounds.js` | Bangs, corks, quacks and the tempers of the bosses. |

Curling:

| File | Job |
| --- | --- |
| `js/curl/sim.js` | How stones slide, bend and bump. Exactly the same on every phone. |
| `js/curl/score.js` | Who throws when, and what lies closest. |
| `js/curl/host.js`, `js/curl/bot.js` | The referee, and the elves, who try out their throw in their heads first. |
| `js/curl/play.js`, `css/curl.css` | The finger on the stone, the sweeping, the small map and the score card. |
| `js/curl/view.js`, `js/curl/models.js`, `js/curl/sounds.js` | The rink, the penguins and the camera, and what it all sounds like. |

Thin ice:

| File | Job |
| --- | --- |
| `js/ice/sim.js` | The lakes, running, hopping and falling, tick by tick. Every phone moves its own people. |
| `js/ice/host.js`, `js/ice/bot.js` | The referee, who keeps track of the ice, the presents and who is still dry, and the elves, who look a few tiles ahead. |
| `js/ice/play.js`, `css/ice.css` | Thumbs, hopping, showing the others smoothly, and the score card. |
| `js/ice/view.js`, `js/ice/models.js`, `js/ice/sounds.js` | The ice, the water, the gingerbread men and the camera, and what it all sounds like. |

Chimney drop:

| File | Job |
| --- | --- |
| `js/drop/sim.js` | The streets, flying, bumping, how a present falls and what it is worth. Every phone flies its own sleighs and only sends where they are and what they let go. |
| `js/drop/host.js`, `js/drop/bot.js` | The referee, who keeps the list of presents and counts, takes over for whoever drops out and records the flights on a shared phone. And the elves, who look ahead for a way through. |
| `js/drop/play.js`, `css/drop.css` | Dragging and tapping, showing the others smoothly, the sack on the button and the score card. |
| `js/drop/view.js`, `js/drop/models.js`, `js/drop/sounds.js` | The night, the village that wakes up house by house, the sleighs and the camera, and what it all sounds like. |

Bauble Bombers:

| File | Job |
| --- | --- |
| `js/bomb/sim.js` | The boards, walking, baubles, blasts, presents and the snow at the end, tick by tick. Exactly the same on every phone. The film itself is `js/sled/tape.js`. |
| `js/bomb/host.js`, `js/bomb/bot.js` | The referee, and the elves, who work out where it is going to burn and look for a way out before they lay anything. |
| `js/bomb/pad.js` | Which way a thumb on the four arrows wants to go. |
| `js/bomb/play.js`, `css/bomb.css` | The arrows, the thumbs that drag on a shared phone, the button, what you have found, throwing from the edge and the score card. |
| `js/bomb/view.js`, `js/bomb/models.js`, `js/bomb/sounds.js` | The four boards and what stands around them, the baubles, the fire and the camera, and what it all sounds like. The models are made by `art/bomb.py`. |

Sled bumping:

| File | Job |
| --- | --- |
| `js/sled/sim.js` | The mountains, sliding, dashing, bumping and falling, tick by tick. Exactly the same on every phone. |
| `js/sled/tape.js` | The film: goes back to the last moment that is certain and plays it again with every thumb that is known by now. |
| `js/sled/host.js`, `js/sled/bot.js` | The referee, who hears every thumb and decides who fell, and the elves. |
| `js/sled/play.js`, `css/sled.css` | Thumbs, dashes, snowballs, the slow motion of the last bump and the score card. |
| `js/sled/view.js`, `js/sled/models.js`, `js/sled/sounds.js` | The mountain, the clouds, the bears and the camera, and what it all sounds like. |

Gift Tower:

| File | Job |
| --- | --- |
| `js/stack/sim.js` | The presents, how they fall, and how the tray leans. Identical on every device, so only the moment of letting go is sent. |
| `js/stack/score.js` | Candy canes, stars, who is up, what comes next, and who gets back in. |
| `js/stack/host.js`, `js/stack/bot.js` | The referee: works out at once how a drop ends, the clock, the wind, late arrivals. And the elves, who try a drop in their heads first. |
| `js/stack/play.js`, `css/stack.css` | The tap, whose turn it is, and what the screen says. |
| `js/stack/view.js`, `js/stack/models.js` | The camera that goes up with the tower, the balloons, the worried snowman and the avalanche. |
| `js/stack/sounds.js` | Cardboard, creaks and a penguin who enjoys himself. |

Snowball Fight:

| File | Job |
| --- | --- |
| `js/snow/sim.js` | How a snowball flies and what it hits, the walls, the trees, the sleigh. Identical on every device, so only throwing, running and ducking are sent. |
| `js/snow/score.js` | Equal sides, whose turn it is on a shared phone, points and rounds. |
| `js/snow/host.js`, `js/snow/bot.js` | The referee: every ball and block, who is under the snow, late arrivals. Whoever is hit says so themselves, so nobody is hit after they ducked on their own screen. And the elves. |
| `js/snow/play.js`, `js/snow/seat.js`, `css/snow.css` | The match on this phone, and one seat of it: a finger, a view, a score and the snow on the glass. |
| `js/snow/view.js`, `js/snow/models.js` | The square and its village, the people, the cameras over their shoulders, and everything that crumbles. |
| `js/snow/sounds.js` | What snow sounds like, in a wall, in a tree and in your face. |
| `js/snow/fort.js` | Storm the fort, the rules: the three stages, what the giant does and when, and what a ball does to him, his wall and his elves. |
| `js/snow/siege.js`, `js/snow/mates.js` | The referee of the fort: from stage to stage, being blown back, turns on a shared phone. And the elves, both his and ours. |
| `js/snow/storm.js`, `js/snow/castle.js` | The fort on this phone: what the screen says and who needs help. And the castle and the giant, as you see them. |

### Models

Everything you see is modelled in Blender by the scripts in `art/`, which write the finished toys to `js/toys/`. To change one, edit its script and run it, for example `python art/tanks.py`; the top of `art/shape.py` says what it needs. `art/gallery.html` shows every toy by itself. Each toy also has a simple version for its shadow and for far away, and a phone that cannot keep up gets fewer pixels, then no shadows, then no reflections.

### Sounds

The sounds in `sounds/` are made by scripts in `art/sound/`: bangs, engines and creaks are worked out from scratch, and the instruments come from the FluidR3 GM soundfont. `python3 art/sound/build.py` makes them all again in about half a minute; the top of that file says what it needs. A phone fetches them after the first tap, first what every game uses and then the game at hand, and the orchestra only if the carols are on. Until a sound is there, the game makes a simple one itself. The carols are played note by note, so to change one, edit `js/music.js`.

Run locally with `npm start`, then open http://localhost:8080.

## Tests

| Command | What it proves |
| --- | --- |
| `npm test` | The rules, on every map and in every mode, and on every hole. That every sound is there, and that the bars of the carols add up. |
| `npm run test:fuzz` | Hundreds of random matches with nonsense input. The fingerprint must be the same in Chrome's and Safari's engines. |
| `npm run test:evening -- 1 5 rough` (or `... rough race`, `kart`, `rally`, `golf`, `box`, `yule`, `curl`, `ice`, `drop`, `bomb`, `sled`, `stack` or `snow`) | Whole Family Cup evenings on virtual phones that reload, crash, lose Wi-Fi and get put in pockets. Moods: `calm`, `rough`, `storm`. The number picks the evening, so a failure can be replayed. |
| `node tests/run.mjs "start race"` (or `kart`, `rally`) | The start of a race on virtual phones that stand still while they build the landscape: the host's, a guest's or all of them, for up to 14 seconds. Nobody starts early, stays behind or misses the countdown. |
| `npm run test:screens` | All of the tests in a browser below, two at a time. Or only some: `npm run test:screens -- golf "race net"`. |
| `npm run check` | Before a push: the rules, and one short test in a browser for each game that changed. A minute or two. |
| `tests/multiplayer.e2e.cjs` | Real matches between several browsers. |
| `tests/race.e2e.cjs` | Races by touch, on a shared phone, and on several devices with one that drops out. With `KIND=kart` in front, the kart race. |
| `tests/rally.e2e.cjs` | Sleigh Rally with real fingers, and between a TV and two phones: how it works, thrown, hit, wrecked and back, the scores, the workshop and the next race. |
| `tests/patience.e2e.cjs` | Joining a host whose phone sleeps, or stands still for almost a minute. |
| `tests/safety.e2e.cjs` | The Check page, self-repair, a lost graphics chip, the back button, old browsers, a long evening. |
| `tests/webkit.e2e.cjs` | Every game on one phone in Safari's engine, on Linux. With `tests/relay.cjs` as the server, that engine can also play `tests/live.e2e.cjs` with others. |
| `tests/live.e2e.cjs` | All games over the real introductions server, between Chrome and Firefox. Started by hand on GitHub (Actions, Check everything, Run workflow), also Safari on a Mac and an iPhone simulator. |
| `tests/touch`, `guide`, `cracker`, `ghost`, `film` `.e2e.cjs` | Touch controls, the first-round guide, crackers and boosts, ghosts, the replay and the podium. |
| `tests/why.e2e.cjs` | A line to the host that never comes about: after half a minute the guest reads what goes wrong. |
| `tests/line.e2e.cjs` | The host's line to the introductions server dies, noticed or not. The next guest must still get in. |
| `tests/net.e2e.cjs` | The host's phone stands still and then stutters just as a race begins. The other phone must find its way back. |
| `tests/engine.e2e.cjs` | Builds every world of every game over and over in one browser. The iPhone's engine broke on that. |
| `tests/scroll.e2e.cjs` | One finger scrolls every screen that is longer than the phone. |
| `tests/mishap.e2e.cjs` | Something breaks while a game is being built. It must start all the same. |
| `tests/game.e2e.cjs` | The usual tests for any game: alone, on a shared phone, and on several devices. See below. |
| `tests/golf.e2e.cjs` | Mini golf: alone, on a shared phone, between several browsers and with a TV, and any three holes by name. |
| `tests/box.e2e.cjs` | Silent Fight: every button with real fingers, two people at one phone, and the crowd on three phones. |
| `tests/yule.e2e.cjs` | Yule Nukem: every button with real fingers, the whole workshop from the front door to the King, all nine levels one after the other, and three friends who help each other up. |
| `tests/ice.e2e.cjs` | Thin ice: running and hopping with real fingers and with a keyboard, four thumbs on one phone, and three phones that must agree on every hole. |
| `tests/drop.e2e.cjs` | Chimney drop: flying, dropping and bumping with real fingers and with a keyboard, two thumbs on one phone, turning the phone halfway, taking turns, and three phones of which one reloads and one goes away. |
| `tests/bomb.e2e.cjs` | Bauble Bombers: the arrows, turning corners and laying a bauble with real fingers and with a keyboard, each seen in the very next picture, everything you can find, throwing from the edge, four thumbs on one phone, and three phones that must see the same blast. |
| `tests/sled.e2e.cjs` | Sled bumping: leaning, dashing and rolling a snowball with real fingers and with a keyboard, each seen in the very next picture, four thumbs on one phone, and three phones that must agree on where a bump ends. |
| `tests/curl.e2e.cjs` | Curling: throwing straight and bent, and sweeping, with real fingers and with a keyboard, six people on one phone, and three phones that must agree on where every stone lies. |
| `tests/stack.e2e.cjs` | Gift Tower: a finger lets go in the very next picture, toppling and finishing a tower, two people at one phone, and three phones with one who blows. |
| `tests/snow.e2e.cjs` | Snowball Fight: up in the very next picture, aiming, throwing, running and shaking off snow with real fingers, two people at one phone at the same time, three who take turns, and three phones with somebody who comes in halfway. And the fort, from the wall to the presents. |
| `tests/sound.e2e.cjs` | Every sound loads and plays, and the games also work without the sound files. With `render <folder>` it writes the music and some battles to WAV files. |

The headers of the `.e2e.cjs` files say what they need.

### Tests for a new minigame

A game that can be played by a robot gets its usual tests for free. That takes three things:

1. **`tests/players.cjs`**: one entry that says how to play it: which settings make a short match, how to take a turn, and how to jump to just before the end.
2. **`tests/list.mjs`**: the lines `game <name> alone`, `game <name> shared` and `game <name> phones`, with `webkit`, `relay`, `live` and the evenings like the other games have.
3. Its own rules in a `.test.mjs`, and a bot, so that `tests/chaos.mjs` can play whole evenings of it.

`tests/game.e2e.cjs` then tries every setting, plays upright and sideways, reloads the page halfway, passes one phone round, and plays with a TV and two phones of which one drops out. `node tests/game.e2e.cjs <name> alone <folder>` also takes pictures. Whatever is special about the game goes into a test of its own; `tests/kit.cjs` has phones, rooms and fingers for that.

### On GitHub

`.github/workflows/check.yml` runs on every push to a `claude/` branch. First `tests/plan.mjs` looks what changed since the last check that was fine, and which games use those files. Only the tests for those games are run; when a file changed that every game uses, all of them are. `node tests/plan.mjs` shows the plan for what you have now.

- **Before something goes live, run everything:** Actions, *Check everything*, *Run workflow* on the branch, or `gh api -X POST repos/{owner}/{repo}/actions/workflows/check.yml/dispatches -f ref=<branch>`. The last line, *Ready to go live?*, then says so.
- **A test that fails is done again at once.** Well the second time is a hiccup: it does not stop anything, but it is shown with a warning, and somebody has to find out why before it goes live.
- **The work is divided over twenty computers,** all that GitHub lends us at the same time, by how long each test takes: `tests/seconds.json`. When a test has become much slower, the run mentions it, and `node tests/run.mjs --learn <log>` takes over the new times.
- Every morning in December everything runs against the live game. Safari on a Mac and on an iPhone only join in when someone ticks the box at *Run workflow*.

Libraries in `vendor/`: three.js, PeerJS and qrcode-generator (MIT); Lilita One and Nunito fonts (OFL). Instruments in `sounds/`: FluidR3 GM soundfont by Frank Wen (MIT, see `sounds/LICENSE.txt`). The carols are traditional.
