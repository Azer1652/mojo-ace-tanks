// The games on offer. A game is a referee (a Room, run by the host only), a view
// (its picture) and a Play (controls and HUD on every device). To add one, write
// those three and describe it here; the lobby, the results, the Family Cup,
// reconnecting and publishing then work by themselves. Rules for a new game:
// - Its files go in js/<kind>/, its looks in css/<kind>.css. Only its view.js and
//   what that imports may touch three.js, so that the rest can be tested without a screen.
// - Its first message of a match is { t: 'start', game: kind, ... }, and for people
//   coming in halfway the same with t: 'snap'.
// - Its settings live next to everyone else's in room.set, so give them names of their own.
// - `apart`: true when everybody needs a phone of their own. It is then not offered to people who share one.
// - `steer`: ways to steer, [[key, name], ...], if there is a choice. Everybody chooses on their own phone; the game hears it through setWay().
// - `teams`: does the roster show who is a Santa and who is an Elf? true: when the setting `teams` is on; or a function of the settings.
import { Host } from './host.js';
import { Game } from './game.js';
import { View } from './view.js';
import { MAPS } from './sim.js';
import { Race } from './race/host.js';
import { Drive } from './race/play.js';
import { View as RaceView } from './race/view.js';
import { TRACKS } from './race/track.js';
import { Karts } from './kart/host.js';
import { KartDrive } from './kart/play.js';
import { View as KartView } from './kart/view.js';
import { ITEMS } from './kart/items.js';
import { Rally } from './rally/host.js';
import { RallyDrive } from './rally/play.js';
import { View as RallyView } from './rally/view.js';
import { PARTS, SPILL, TREATS, WRECK, YARDS } from './rally/sim.js';
import { GolfHost } from './golf/host.js';
import { Golf } from './golf/play.js';
import { View as GolfView } from './golf/view.js';
import { Box } from './box/host.js';
import { Boxing } from './box/play.js';
import { View as BoxView } from './box/view.js';
import { TRICKS } from './box/tricks.js';
import { Yule } from './yule/host.js';
import { Shooter } from './yule/play.js';
import { View as YuleView } from './yule/view.js';
import { LEVELS } from './yule/levels.js';
import { CurlHost } from './curl/host.js';
import { Curling } from './curl/play.js';
import { View as CurlView } from './curl/view.js';
import { IceHost } from './ice/host.js';
import { Skate } from './ice/play.js';
import { View as IceView } from './ice/view.js';
import { LAKES } from './ice/sim.js';
import { DropHost } from './drop/host.js';
import { Sleighs } from './drop/play.js';
import { View as DropView } from './drop/view.js';
import { StackHost } from './stack/host.js';
import { Stack } from './stack/play.js';
import { View as StackView } from './stack/view.js';
import { SledHost } from './sled/host.js';
import { Bump } from './sled/play.js';
import { View as SledView } from './sled/view.js';
import { TOPS } from './sled/sim.js';
import { BombHost } from './bomb/host.js';
import { Bomber } from './bomb/play.js';
import { View as BombView } from './bomb/view.js';
import { BOARDS } from './bomb/sim.js';
import { SnowHost } from './snow/host.js';
import { SnowFight } from './snow/play.js';
import { View as SnowView } from './snow/view.js';

const tracks = ['track', 'Track', [['random', 'Surprise'], ...Object.entries(TRACKS).map(([k, t]) => [k, t.name])]], laps = ['laps', 'Laps', [[2, '2'], [3, '3'], [5, '5']]];

const levels = ['level', 'Start at', Object.entries(LEVELS).map(([k, l], i) => [k, `${i + 1}. ${l.name}`])];
export const GAMES = {
  tanks: {
    name: 'Tanks', icon: '💥', blurb: 'Drive, aim and bounce shells off the glass.',
    Referee: Host, Play: Game, View,
    need: 'Need two tanks', // on the start button while there are too few players
    boost: 'more health and stronger hits', // what 💪 does
    help: ['Longer aim line (for beginners)', 'Give them a longer aim line'], // the beginner's option: for yourself, for someone else
    teams: true, // the roster shows who is in which team
    /** Settings in the lobby: [key, label, [[value, text], ...]]. `alone`: everyone is on this device. */
    options: (set, alone) => [
      ['mode', 'Goal', [['party', 'Most points'], ['last', 'Last one standing'], ['royale', 'Battle royale']]],
      !alone && ['turns', 'Firing', [[false, 'All at once'], [true, 'Take turns']]],
      set.mode === 'party' && ['rounds', 'Rounds', [[5, '5'], [8, '8'], [12, '12']]],
      !alone && ['secs', 'Time to aim (half that to drive)', [[20, '20s'], [30, '30s'], [45, '45s'], [0, 'No limit']]],
      ['teams', 'Teams', [[false, 'Everyone for themselves'], [true, 'Santas v Elves']]],
      ['crackers', 'Christmas crackers (a joke and a surprise rule)', [[true, 'Every few rounds'], [false, 'Off']]],
      ['map', 'Globe', [['random', 'Surprise'], ...Object.entries(MAPS)]],
    ],
  },
  race: {
    name: 'Race', icon: '🏁', blurb: 'Toy cars on snowy roads. Hold left or right to steer.',
    Referee: Race, Play: Drive, View: RaceView, need: 'Need a driver',
    boost: 'a faster car that helps them steer', help: ['Help me steer (for beginners)', 'Help them steer'],
    options: () => [tracks, laps],
    tips: ['The car drives by itself. You steer. First over the line after the last lap wins.',
      ['Hold the left or right side', 'of the screen to turn, or use the arrow keys. Let go and it drives straight on.'],
      ['Hold both sides', 'to brake, and then to back up.'],
      ['Hold a turn long enough', 'and sparks fly from your wheels. Let go for a burst of speed. Golden sparks give a longer one.'],
      ['Orange strips', 'throw you forward. Deep snow slows you down, and ice makes you slide.'],
      ['Snow ramps', 'send you flying: point the car the right way before you take off. On steep roads, uphill is slow and downhill is fast.'],
      ['Mind the penguins,', 'and whoever else crosses the road. Drive behind them, not in front: a bump costs you your speed.'],
      ['Stay right behind someone', 'and their car keeps the wind off you.'],
      ['Cars pass through each other,', 'so nobody can push you off the road.'],
      ['Sharing one phone?', 'Everyone drives in turn, against recordings of those before them.']],
  },
  kart: {
    name: 'Kart race', icon: '🏎️', blurb: 'The race with gift boxes: snowballs, puddings, runaway reindeer. And cars bump!',
    Referee: Karts, Play: KartDrive, View: KartView, need: 'Need a driver',
    boost: 'a faster car that helps them steer', help: ['Help me steer (for beginners)', 'Help them steer'],
    options: () => [tracks, laps, ['items', 'Surprises', [['all', 'All of them'], ['kind', 'Friendly (nothing is thrown)']]]],
    tips: ['Steer as in the race: hold left or right, and let go of a long turn for a burst of speed. Now cars bump into each other, too.',
      ['Drive through a blue gift', 'to get a surprise. Tap the big button to use it, or press the up arrow. The further behind you are, the better the gift.'],
      ...Object.values(ITEMS).map((i) => [`${i.icon} ${i.name}.`, i.does + '.']),
      ['Sharing one phone?', 'Everyone drives in turn. Watch out for the puddings the others left behind.']],
  },
  rally: {
    name: 'Sleigh Rally', icon: '🚀', blurb: 'A few short races, seen from above. Ram, throw and wreck, and build a better sleigh in between. Everybody needs their own phone.',
    Referee: Rally, Play: RallyDrive, View: RallyView, need: 'Need a driver', apart: true, steer: [['point', 'Drag a thumb'], ['turn', 'Left and right']],
    boost: 'a faster and sturdier sleigh that helps them steer', help: ['Help me steer (for beginners)', 'Help them steer'],
    options: () => [['races', 'Races', [[1, '1'], [3, '3'], [5, '5']]], ['yard', 'Track', [['random', 'Surprise'], ...Object.entries(YARDS).map(([k, t]) => [k, t.name])]], ['yardLaps', 'Laps', [[1, '1'], [2, '2'], [3, '3']]]],
    tips: ['Whoever has the most candy canes after the last race wins. You get them for your place, for wrecking others, and by picking them up. The sleigh goes by itself.',
      ['Drag your thumb', 'to where you want to go, anywhere on the screen. On a computer, use the arrow keys.'],
      ['Rather have two buttons?', 'Choose Left and right in the lobby, just for your own phone. Hold an arrow to turn. You always drive forward, so left is your left, wherever you are going.'],
      ['Hold Boost', 'to go faster. When it is empty, let go: it fills up again by itself.'], ['Hold Throw', 'to throw snowballs at whoever is in front of you.'],
      ...Object.values(TREATS).map((t) => [`${t.icon} ${t.name}:`, t.does + '.']),
      ['Wreck somebody', `and you get ${WRECK} canes, while up to ${SPILL} of theirs roll over the road for anybody to pick up. Ramming works best from the side, and best of all into the snow wall. Whoever is wrecked is back in two seconds.`],
      ['In the workshop', 'everybody takes one thing after each race. Whoever has the fewest canes goes first.'], ...Object.values(PARTS).map((p) => [`${p.icon} ${p.name}:`, p.does + '.']),
      ['With a keyboard:', 'arrow keys or W A S D steer, space throws, shift is the boost, and E drops a bauble.']],
  },
  golf: {
    name: 'Mini golf', icon: '⛳', blurb: 'Fewest strokes wins. New holes every match.',
    Referee: GolfHost, Play: Golf, View: GolfView,
    need: 'Need a player', boost: 'a bigger hole to aim for',
    help: ['Show where my ball will roll (for beginners)', 'Show them where the ball will roll'],
    options: (set, alone) => [
      ['holes', 'Holes', [[3, '3'], [6, '6'], [9, '9']]],
      !alone && ['puttSecs', 'Time for each hole', [[60, '1 min'], [90, '1½ min'], [150, '2½ min'], [0, 'No limit']]],
    ],
    tips: ['Get your ball into the hole in as few strokes as you can. Everyone plays at the same time, and balls roll right through each other.',
      ['Pull the ball back, let go.', 'Put a finger on your ball, pull back like a slingshot, and let go. The arrow shows where the ball goes, and how hard.'],
      ['Changed your mind?', 'Slide back to where you started and let go there.'],
      ['Look around.', 'One finger anywhere else turns the view. Pinch to come closer. The flag button shows the whole hole.'],
      ['Use the walls.', 'A good bounce is often the quickest way round a corner.'],
      ['Off the grass.', 'Ice is slippery, deep snow stops a ball short, and water costs a stroke. Puddings bounce you away.'],
      ['Hills and pits.', 'Arrows on the grass point downhill. A ball that falls into a pit costs a stroke.'],
      ['Balls can fly.', 'Hit a ramp hard and your ball sails over the pit. Too soft, and it drops in. A loop needs a good push, too.'],
      ['Chimneys', 'are short cuts. Nobody knows how the ball gets through so quickly.'],
      ['Too many strokes?', 'At four over par you pick up the ball, and everyone goes on to the next hole.'],
      ['With a keyboard:', 'arrow keys aim, up and down set the strength, space putts.']],
  },
  box: {
    name: 'Silent Fight', icon: '🥊', blurb: 'Christmas boxing with dirty tricks. Mind the penguin!',
    Referee: Box, Play: Boxing, View: BoxView,
    need: 'Need two boxers', boost: 'harder punches and a thicker skin',
    help: ['Tell me what to do (for beginners)', 'Tell them what to do'],
    options: () => [
      ['bouts', 'More than two players', [['auto', 'Best fit'], ['cup', 'Knockout'], ['all', 'All against all']]],
      ['final', 'The final', [[1, 'One bout'], [2, 'Best of 3'], [3, 'Best of 5']]],
      ['dirt', 'Dirty tricks', [[true, 'Of course'], [false, 'Fair and square']]],
      ['jeer', 'The crowd', [[true, 'May throw things'], [false, 'Behaves']]],
    ],
    tips: ['Knock the other one down. Three times down, or not up before ten, and it is over. Otherwise whoever did best when the bell rings wins.',
      ['Jab', 'is quick, and stops a wallop.'],
      ['Wallop', 'is slow but strong, and goes right through a guard.'],
      ['Block', 'by holding the shield. Whoever jabs into a guard is wide open for a moment: hit back!'],
      ['On the floor?', 'Tap as fast as you can to get up again.'],
      ['Dirty tricks', 'work when the penguin is not looking. If he catches you, you get the herring. Three times and you are out.'],
      ...Object.values(TRICKS).map((t) => [`${t.icon} ${t.name}`, t.does + '.']),
      ['Waiting for your turn?', 'Throw snowballs, feed the penguin a fish so that he looks away, or tell on a cheater.'],
      ['Two on one phone:', 'lay it flat between you. Everybody has their own side. Held sideways, each has their own half.'],
      ['With a keyboard:', 'towards the other one is a jab, away is a block, up is a wallop, down is a dirty trick. Two players: W A S D against the arrow keys.']],
  },
  yule: {
    name: 'Yule Nukem', icon: '🧨', blurb: 'The toys have gone mad! Nine levels, three bosses and five weapons, as in the nineties.',
    Referee: Yule, Play: Shooter, View: YuleView,
    need: 'Need a player', boost: 'harder hits and a thicker coat',
    help: ['Aim and shoot for me (for beginners)', 'Aim and shoot for them'],
    options: () => [
      ['mood', 'The toys are', [['gentle', 'A bit cross'], ['lively', 'Mad'], ['wild', 'Raving mad'], ['night', 'Silent Nightmare']]],
      levels,
    ],
    tips: ['Santa’s toys have gone mad. Fight your way through nine levels together, from the village to the robot factory. Your weapons come along to the next level. Nobody gets hurt: toys burst into wrapping paper, and you only get gift-wrapped.',
      ['Left thumb walks,', 'right thumb slides to turn. Aiming up and down goes by itself.'],
      ['The red button shoots.', 'You can go on turning with the thumb that holds it. The small button next to it takes another weapon.'],
      ['Gift-wrapped?', 'A friend who stands next to you for a moment sets you free. Otherwise you start again at the last checkpoint. But if everybody is wrapped up at once, the toys come back too!'],
      ['How do I get out?', 'Look for the chimney with EXIT on it. Gates need the golden or the red bauble, shutters open with a button on a wall. And every third level has a boss.'],
      ['Wind-up soldiers', 'lift their gun before they shoot. Step aside: a cork flies slowly.'],
      ['Jack-in-the-boxes', 'crouch before they jump. Keep your distance.'],
      ['Rubber ducks', 'run at you and burst. Shoot them while they stand next to other toys.'],
      ['Gingerbread men', 'come running with the whole tin at once. Keep walking backwards.'],
      ['Snowmen', 'throw from far away, but hardly walk. Hide, wait, shoot.'],
      ['Teddy bears', 'fire crackers that burst at your feet. Run sideways, and far.'],
      ['Toy choppers', 'blink before they shoot, and fly over everything.'],
      ['Tin knights', 'hold up a shield. Let them charge past you: then they are dizzy, and you can pop them.'],
      ['Five weapons:', 'the snowball gun never runs out. The candy cane shotgun is best from close by. The pudding launcher takes a whole group at once. Fairy lights leap from toy to toy. And the Big Festive Bauble clears the room.'],
      ['Some walls are not what they seem.', 'Look for the odd one out, and push.'],
      ['Points', 'are for popped toys, presents, secrets and freed friends. Everybody finds their own things on the floor, so there is no need to race for them.'],
      ['Sharing one phone?', 'Everybody plays in turn, and carries on where the last one stopped.'],
      ['With a keyboard:', 'W A S D walks, the mouse turns and shoots, or use the arrow keys and space. 1 to 5 choose a weapon.']],
  },
  curl: {
    name: 'Curling', icon: '🥌', blurb: 'Slide your stones to the middle, and knock the others away.',
    Referee: CurlHost, Play: Curling, View: CurlView,
    need: 'Need two players', boost: 'a stone that finds the middle more easily',
    help: ['Show where my stone will stop (for beginners)', 'Show them where the stone will stop'],
    teams: (set) => set.sides,
    options: (set, alone) => [
      ['sides', 'Play', [[true, 'Santas v Elves'], [false, 'Everyone for themselves']]],
      ['ends', 'Ends (rounds)', [[2, '2'], [3, '3'], [5, '5']]],
      !alone && ['curlSecs', 'Time for each stone', [[25, '25s'], [40, '40s'], [60, '60s'], [0, 'No limit']]],
    ],
    tips: ['Slide your stones over the ice, one by one. When all stones have gone, the team with the stone closest to the middle scores: a point for each stone that lies closer than the best one of the others.',
      ['Everyone for themselves?', 'Then every stone in the rings counts: 5 for the button in the middle, then 3, 2 and 1.'],
      ['Pull the stone back, let go.', 'Put a finger on your stone, pull back like a slingshot, and let go. The green part of the bar ends in the rings. Harder clears stones away.'],
      ['Around a stone that lies in front?', 'A stone goes straight on. Tap the button with the arrow and it bends to the left or to the right, most of all at the end. The dots on the ice show which way it goes.'],
      ['Sweep!', 'Hold the broom button while a stone of your team slides: it goes further, and bends less. The ring on the ice shows where it will stop if you leave it alone.'],
      ['Too short?', 'A stone that does not get past the red line is taken away. So is one that touches the snow or slides past the rings.'],
      ['Last stone', 'is a big advantage. Whoever scored throws first in the next end.'],
      ['Changed your mind?', 'Slide back to where you started and let go there.'],
      ['Look around.', 'One finger anywhere else turns the view. The round target button shows the rings from above.'],
      ['With a keyboard:', 'arrow keys aim, up and down set the strength, Q and E make it bend, space throws, and holding it sweeps.']],
  },
  ice: {
    name: 'Thin ice', icon: '🧊', blurb: 'The ice breaks under your feet. Stay dry the longest.',
    Referee: IceHost, Play: Skate, View: IceView,
    need: 'Need two players', boost: 'ice that holds longer',
    help: ['Stop me at the edge of a hole (for beginners)', 'Stop them at the edge of a hole'],
    options: () => [
      ['rounds', 'Rounds', [[3, '3'], [5, '5'], [7, '7']]],
      ['hold', 'The ice is', [[54, 'thin'], [42, 'thinner'], [30, 'paper thin']]],
      ['lake', 'Lake', [['random', 'Another one every round'], ...Object.entries(LAKES).map(([k, l]) => [k, l.name])]],
    ],
    tips: ['You are made of gingerbread, so do not get wet! Every tile you step on cracks, and a moment later it falls. Keep moving.',
      ['Three layers.', 'Fall through the first one, and you land on the next. Under the last one is only water.'],
      ['Points:', 'one for everybody who falls in before you.'],
      ['Run', 'by dragging a thumb, anywhere on the screen. The further you drag, the faster you go.'],
      ['Hop', 'over a hole with the button, or with a quick tap. On a tile you do not touch, nothing cracks.'],
      ['Presents on the ice:', 'cocoa makes you quick, a feather makes you so light that nothing cracks, and a snowflake freezes everything around you again.'],
      ['Fell in?', 'Then you float around in a rubber ring, and throw snowballs at the ice of the others: just tap a tile.'],
      ['It does not last.', 'After a minute the lake melts, from the outside in.'],
      ['Sharing one phone?', 'Up to four play at once, everybody with a thumb in their own corner. With more, you take turns.'],
      ['With a keyboard:', 'arrow keys or W A S D run, and space hops. Two can share: arrow keys with enter, W A S D with space.']],
  },
  drop: {
    name: 'Chimney drop', icon: '🛷', blurb: 'Fly your sleigh over the village and drop presents down the chimneys.',
    Referee: DropHost, Play: Sleighs, View: DropView,
    need: 'Need one player', boost: 'wider chimneys',
    help: ['Show me where the present lands (for beginners)', 'Show them where the present lands'],
    options: () => [
      ['flights', 'Flights', [[2, '2'], [3, '3'], [4, '4']]],
      ['air', 'The sky is', [[0, 'calm'], [1, 'lively'], [2, 'wild']]],
    ],
    tips: ['Everybody flies over the same street at the same time. Drag up and down to fly, and tap to let a present go.',
      ['Drop early.', 'A present flies on for a while before it lands, so let it go before you are over the chimney.'],
      ['Points:', 'narrow chimneys count more than wide ones, golden ones the most. From high up you get more, and so does whoever is the first.'],
      ['In a row:', 'the third one in a row counts double, from the sixth on three times. A miss or a bump, and you start again.'],
      ['The black house', 'with the angry face does not want presents. It throws them back, and that costs points.'],
      ['Watch out', 'for chimneys, thunder clouds, geese, windmills and aeroplanes. The crow does not bump into you: it steals a present.'],
      ['Balloons:', 'the striped one fills your sack. The one with the snowflake freezes the sacks of all the others for a moment.'],
      ['Out of presents?', 'Wait a moment: the elves in the back wrap a new one every two seconds.'],
      ['Sharing one phone?', 'Two fly at once, each on half of the screen. With more, you take turns, and you see how the others flew.'],
      ['With a keyboard:', 'arrow keys fly, and space drops. Two can share: W A S D with space, arrow keys with enter.']],
  },

  stack: {
    name: 'Gift Tower', icon: '🎁', blurb: 'Drop presents on a wobbly tower. Don\'t be the one who topples it!',
    Referee: StackHost, Play: Stack, View: StackView,
    need: 'Need a player', boost: 'a slower balloon and a kinder tower',
    help: ['Show where my present will land (for beginners)', 'Show them where the present will land'],
    options: (set, alone) => [
      ['canes', 'Candy canes each', [[0, 'Best fit'], [1, '1'], [2, '2'], [3, '3']]],
      ['sway', 'The tower', [['calm', 'Steady'], ['normal', 'Wobbly'], ['wild', 'Very wobbly']]],
      !alone && ['secs', 'Time for each drop', [[6, '6 s'], [10, '10 s'], [20, '20 s']]],
      ['puffs', 'Whoever is out', [[true, 'May blow at it'], [false, 'Just watches']]],
    ],
    tips: ['Everybody builds one tower together, in turns. Tap anywhere to let go of your present. Whoever makes a present fall loses a candy cane. No canes left, and you are out. The last one wins.',
      ['The tray leans', 'to where the weight is. If the tower hangs to the left, drop a little to the right.'],
      ['Perfect!', 'Right in the middle of the present below, and yours stays put, earns a star, and the tower stands still for a while.'],
      ['Baubles, puddings and gingerbread houses', 'are hard to build on. The list on the right shows who gets what next.'],
      ['The higher, the faster.', 'Every present makes the balloon swing a bit quicker. With 24 presents a tower is finished: three stars, and nobody loses a thing.'],
      ['Out of candy canes?', 'You are a cloud now. Once for every tower you may blow at it. If it falls that very turn, you can be back in the game.'],
      ['Alone?', 'Then it is all about how high you get. The flag on the candy cane shows your record.'],
      ['With a keyboard:', 'space lets go, the left and right arrow keys blow.']],
  },

  bomb: {
    name: 'Bauble Bombers', icon: '💣', blurb: 'Blast presents open, make your baubles bigger, and catch the others.',
    Referee: BombHost, Play: Bomber, View: BombView,
    need: 'Need two players', boost: 'a head start: an extra bauble, and then a jumper that saves them once',
    help: ['My own baubles do not hurt me (for beginners)', 'Their own baubles do not hurt them'],
    options: () => [
      ['waves', 'Rounds', [[3, '3'], [5, '5'], [7, '7']]],
      ['board', 'Board', [['random', 'Another one every round'], ...Object.entries(BOARDS).map(([k, b]) => [k, b.name])]],
      ['bombSecs', 'Snow falls after', [[60, '1 min'], [90, '1½ min'], [150, '2½ min']]],
      ['ghosts', 'If you are out', [[1, 'Throw baubles'], [0, 'Watch']]],
    ],
    tips: ['Everybody walks around on a board full of presents. The last one standing wins the round.',
      ['Walk', 'with the four arrows. You can slide your thumb from one to the next, and between two of them you turn at the first corner. On a shared phone everybody drags a thumb in their own corner.'],
      ['Lay a bauble', 'with the button, a second finger or a quick tap. After two seconds it bursts, in four directions. Get around a corner before it does!'],
      ['Presents burst open,', 'and more than half of them have something in them. Walk over it to pick it up.'],
      ['Make it bigger:', 'every golden bauble you find makes yours bigger, and the blast reaches one square further. Another one lets you lay more baubles at once.'],
      ['Also in the presents:', 'skates to go faster, boots to kick baubles away, a jumper that saves you once, a star that blasts right through presents, and one giant bauble that blows up everything around it.'],
      ['Mind the Brussels sprouts.', 'They make you drop baubles all the time.'],
      ['Points:', 'one for everybody who is out before you, and one for everybody you catch.'],
      ['When time is up', 'blocks of snow fall down, from the edge to the middle. Where the floor turns red, do not stay.'],
      ['Out?', 'Then you sit on the edge and throw small baubles back: tap the board.'],
      ['Sharing one phone?', 'Up to four play at once, everybody with a thumb in their own corner. A quick tap there lays a bauble.'],
      ['With a keyboard:', 'arrow keys or W A S D walk, and space lays a bauble. Two can share: arrow keys with enter, W A S D with space.']],
  },

  sled: {
    name: 'Sled bumping', icon: '🛷', blurb: 'Bump the others off the icy mountain. The last one on it wins!',
    Referee: SledHost, Play: Bump, View: SledView,
    need: 'Need two players', boost: 'a heavier sled that is harder to push',
    help: ['Brake for me at the edge (for beginners)', 'Brake for them at the edge'],
    options: () => [
      ['rounds', 'Rounds', [[3, '3'], [5, '5'], [7, '7']]],
      ['slip', 'The ice is', [[38, 'Frosty'], [28, 'Slippery'], [19, 'Like soap']]],
      ['top', 'Mountain', [['random', 'Another one every round'], ...Object.entries(TOPS).map(([k, t]) => [k, t.name])]],
    ],
    tips: ['Everybody sits on a sled, on top of an icy mountain. Bump the others off, and stay on it yourself.',
      ['Lean', 'by dragging a thumb, anywhere on the screen. Ice is slippery, so start to brake in time.'],
      ['Dash', 'with the button, or with a quick tap. Two rockets shoot you forward. A dash that hits somebody sends them flying.'],
      ['Points:', 'one for everybody who falls before you, and one for everybody you push off.'],
      ['The mountain crumbles.', 'What shakes and turns red falls into the clouds a moment later. Go to the middle.'],
      ['Presents:', 'a pudding makes you heavy, spikes give you grip, a boxing glove makes your next bump a huge one, and a gust of wind blows everybody around you away.'],
      ['Fell off?', 'A parachute brings you to the cable car. From there you roll giant snowballs over the ice: just tap where.'],
      ['Sharing one phone?', 'Up to four play at once, everybody with a thumb in their own corner. A quick tap there is a dash. With more, you take turns.'],
      ['With a keyboard:', 'arrow keys or W A S D lean, and space dashes. Two can share: arrow keys with enter, W A S D with space.']],
  },

  snow: {
    name: 'Snowball Fight', icon: '⛄', blurb: 'Duck behind your wall, pop up, and throw!',
    Referee: SnowHost, Play: SnowFight, View: SnowView,
    need: 'Need a player', boost: 'snowballs that hit more easily, and less time under the snow',
    help: ['Help me aim (for beginners)', 'Help them aim'],
    teams: (set) => set.sides === true,
    options: (set) => [
      ['sides', 'Play', [[true, 'Santas v Elves'], [false, 'Everyone for themselves'], ['fort', 'Storm the fort']]],
      ...(set && set.sides === 'fort' ? [['fortHard', 'The giant', [['easy', 'Easy'], [undefined, 'Normal'], ['hard', 'Hard']]], ['treats', 'Surprises from the elves', [[true, 'On'], [false, 'Off']]]]
        : [['snowSecs', 'Time for each round', [[60, '1 min'], [90, '1½ min'], [120, '2 min']]], ['bouts', 'Rounds', [[1, '1'], [3, 'Best of 3'], [5, 'Best of 5']]], ['treats', 'Surprises from the sleigh', [[true, 'On'], [false, 'Off']]]]),
    ],
    tips: ['Everybody has a wall of snow. Hold a finger anywhere: you come up and aim. Let go: you throw, and duck again. Every hit is a point, and whoever is hit is a snowman for a moment.',
      ['Behind your wall you are safe.', 'Up you are not. So do not stand there for too long.'],
      ['Slide your finger to aim.', 'The dots show where the ball goes. Hold on a little longer and the ball gets bigger.'],
      ['Walls crumble.', 'Every ball takes a block away. Run to a better place with the two arrow buttons. Sit still for a moment and you mend the hole in front of you.'],
      ['Hit?', 'Tap, tap, tap to shake the snow off sooner.'],
      ['The sleigh', 'brings a present. Hit it for an ice ball that goes through walls, a giant snowball that rolls over everything, or a snow blower.'],
      ['Look up.', 'Hit the snow in the tree behind somebody and it comes down on whoever stands under it.'],
      ['Storm the fort:', 'all of you against a giant snowman who took the presents. Break down his wall, run on, and beat him before the children wake up. He shows what he is up to: run away from a big snowball, duck when he jumps, and throw into his mouth when he takes a deep breath. When he sees stars, hit his nose!'],
      ['A friend under the snow?', 'Then there is a button to help: your snowball digs them out.'],
      ['Two on one phone?', 'Lay it flat between you: each of you has a half. With more people you take turns, two at a time.'],
      ['A tie?', 'Then the golden snowball decides: the first hit wins.'],
      ['With a keyboard:', 'hold space to come up, aim with the arrow keys, let go to throw. A and D run.']],
  },
};
