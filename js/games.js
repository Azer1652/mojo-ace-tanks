// The games on offer. A game is a referee (a Room, run by the host only), a view
// (its picture) and a Play (controls and HUD on every device). To add one, write
// those three and describe it here; the lobby, the results, the Family Cup,
// reconnecting and publishing then work by themselves. Rules for a new game:
// - Its files go in js/<kind>/, its looks in css/<kind>.css. Only its view.js and
//   what that imports may touch three.js, so that the rest can be tested without a screen.
// - Its first message of a match is { t: 'start', game: kind, ... }, and for people
//   coming in halfway the same with t: 'snap'.
// - Its settings live next to everyone else's in room.set, so give them names of their own.
import { Host } from './host.js';
import { Game } from './game.js';
import { View } from './view.js';
import { MAPS } from './sim.js';
import { Race } from './race/host.js';
import { Drive } from './race/play.js';
import { View as RaceView } from './race/view.js';
import { TRACKS } from './race/track.js';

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
    boost: 'a faster car', help: ['Help me steer (for beginners)', 'Help them steer'],
    options: () => [
      ['track', 'Track', [['random', 'Surprise'], ...Object.entries(TRACKS).map(([k, t]) => [k, t.name])]],
      ['laps', 'Laps', [[2, '2'], [3, '3'], [5, '5']]],
    ],
    tips: ['The car drives by itself. You steer. First over the line after the last lap wins.',
      ['Hold the left or right side', 'of the screen to turn, or use the arrow keys. Let go and the car straightens itself.'],
      ['Hold both sides', 'to brake, and then to back up.'],
      ['Hold a turn long enough', 'and sparks fly from your wheels. Let go for a burst of speed. Golden sparks give a longer one.'],
      ['Orange strips', 'throw you forward. Deep snow slows you down, and ice makes you slide.'],
      ['Stay right behind someone', 'and their car keeps the wind off you.'],
      ['Cars pass through each other,', 'so nobody can push you off the road.'],
      ['Sharing one phone?', 'Everyone drives in turn, against recordings of those before them.']],
  },
};
