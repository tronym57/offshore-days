// Surf school and the goals of every spot. No graphics here.
//
// A lesson is a list of steps. Each has the words, the keys to show, where on the wave to aim [s in wave heights, u],
// done(r, c) to move on, and input(r, c) so the same lesson can also be demonstrated. Words in {braces} become the right keys.
// A lesson is one ride: each step is prompted as you get to it, in slow motion, and the whole move is landed three times.
// (Coach can also stop after step k, which the tests use to check every step on its own.) after: the lesson it builds on. marks: where each step sits on the drawn path.
// Once you are riding the whole move, steps only guide: a lesson is won whenever the manoeuvre itself is judged, however you got there.
import { Wave, clamp } from './wave.js';
import { Ride, steady } from './ride.js';
import { place, passing, moved } from './things.js'; import { moveOf } from './section.js';

const to = (r, h, k = 3) => clamp((r.head - h) * k, -1, 1);          // steer toward a heading
const beat = r => r.t % .95 < .5, pulse = r => beat(r) ? ['act'] : [];          // the rhythm of pumping: half a second down, half a second up
const drop = (text = 'Steer {down} and drop down the face') => ({ name: 'Drop in', why: 'The drop gives you the speed for everything that follows.', text, need: ['down'], at: [1.6, .2], done: r => r.u < .34 && r.state === 'ride', input: r => ({ x: to(r, -.95), y: 0, act: r.u < .5 }) });
const load = (h = .5) => ({ name: 'Get low and turn', why: 'Bent legs store power. The rail turns it up the wave.', text: 'Near the bottom, hold {act} to get low and steer {up}', need: ['act', 'up'], at: [2, .25], done: r => r.head > h, input: () => ({ x: -1, y: 0, act: true }) });
const wall = [[60, .08], [60, .12], [60, .05]], mixed = [[5, .2], [9, 1], [4, .2], [9, 1], [4, .2], [9, 1], [4, .2], [9, 1], [4, .2], [9, 1]];
const TOPS = ['Snap', 'Re-entry', 'Layback hack', 'Top turn'], AIRS = ['Straight air', 'Air reverse', 'Full rotation', 'Air 540', 'Alley-oop', 'Full alley-oop', 'Backflip', 'Rodeo flip', 'Superman'];
const fly = (name, why, text, need, x = .85) => [drop(), load(.5),
  { name: 'Aim at the lip', why: 'Stay low. The spring only works once.', text: 'Aim at the lip. Keep holding {act} all the way up', need: ['act'], at: [1.4, 1], done: r => r.u > .72 && r.act, input: r => ({ x: to(r, .85), y: 0, act: true }) },
  { name, why, text, need, at: [1.4, 1], done: r => r.state === 'air', limit: 2.5, input: r => ({ x: to(r, x), y: 0, act: false }) }];
const liftoff = [.2, .7, .34, .16, .48, .2, .54, .75, .62, 1.2, .75, 1.1, .8, .7].reduce((a, v, i) => (i % 2 ? a.at(-1).push(v) : a.push([v]), a), []);

export const LESSONS = [
  {
    id: 'takeoff', level: 'Start here', name: 'Take-off', what: 'Standing up at the moment the wave picks you up.', where: 'Just before the breaking part reaches you.',
    mistake: 'Standing up too early. The wave has no push yet and you start slow.', path: [[.42, .95], [.5, .7], [.6, .4], [.72, .2]], marks: [0, 2], sections: wall, paddle: true,
    goal: ['Perfect take-off'], near: { 'Early take-off': 'Too early. Wait until the ring turns yellow.', 'Late drop': 'Too late. Go as soon as the ring turns yellow.' },
    steps: [
      { name: 'Stand up', why: 'The ring is full at the moment the wave starts to carry you.', text: 'Watch the ring fill. When it turns yellow, tap {act}', need: ['act'], done: (r, c) => r.state !== 'paddle' && !c.judged && (c.judged = true), pass: (r, c) => c.label !== 'Late drop', miss: 'Too late. Go as soon as the ring turns yellow.', input: r => ({ x: 0, y: 0, act: r.s < 7 }) },
      { name: 'Find your feet', why: 'Timed right, the wave does the work and you only have to stand.', text: 'Ride down the face and find your feet', need: [], done: () => false, input: () => ({ x: 0, y: 0, act: false }) },
    ],
  },
  {
    id: 'pump', level: 'Start here', after: 'takeoff', name: 'Pumping', what: 'Making speed with your legs. Only the Legs button: the stick stays still.', where: 'Running along the wall, about half way up.',
    mistake: 'Tapping too fast. Give your knees time to bend, about half a second down and half a second up.', path: [[.2, .6], [.32, .74], [.44, .55], [.56, .74], [.68, .55], [.8, .74], [.92, .58]], marks: [2, 3, 6], sections: wall,
    goal: (k, e, c) => { if (k !== 'pump') return false; c.run = e.good ? (c.run || 0) + 1 : 0; if (e.good) c.felt = true; c.note = e.good ? c.whole && c.i ? `Good pump, ${c.run % 4 || 4} of 4` : 'Good pump' : e.late ? 'Let go sooner: the push fades if you wait' : 'Hold it a little longer, until the button is full'; return e.good && c.run % 4 === 0; },
    steps: [
      { name: 'Sink', why: 'Bent knees store the power. The board sinks down the wall with you.', text: 'Leave the stick alone. Hold {act}: your knees bend and the board drops', need: ['act'], limit: 99, done: r => r.beat && r.act && r.held > .25, input: r => ({ x: 0, y: 0, act: r.rideT > .4 }) },
      { name: 'Push', why: 'Letting go stands you up, and that push is your speed.', text: 'Let go: your legs push and the board shoots up the wall', need: [], limit: 99, done: (r, c) => c.felt, input: r => ({ x: 0, y: 0, act: r.act && r.held < .5 }) },
      { name: 'Keep the beat', why: 'Each good push adds to the last one.', text: 'Hold, let go, hold, let go. Four in a row', keys: ['act'], need: pulse, done: () => false, limit: 99, input: r => ({ x: 0, y: 0, act: beat(r) }) },
    ],
  },
  {
    id: 'bottom', level: 'Start here', after: 'takeoff', name: 'Bottom turn', what: 'Turning the speed of the drop back up the wave. Every other move starts here.', where: 'At the foot of the wave, one or two board lengths ahead of the foam.',
    mistake: 'Turning before you reach the bottom. The drop is where the speed comes from.', path: [[.25, .85], [.38, .4], [.52, .14], [.66, .3], [.76, .7]], marks: [1, 2, 4], sections: wall,
    goal: ['Bottom turn'], steps: [drop(), load(.45), { name: 'Stand tall', why: 'Your legs release the power you stored at the bottom.', text: 'Let go of {act} and stand tall: your legs push you up the wall', need: ['up'], at: [1.6, .8], done: () => false, input: r => ({ x: r.u > .7 ? 1 : 0, y: 0, act: false }) }],
  },
  {
    id: 'snap', level: 'Turns', after: 'bottom', name: 'Snap', what: 'A fast, sharp turn off the top that throws spray over the back.', where: 'High on the wave, right beside the breaking lip.',
    mistake: 'Going up at a shallow angle. Point the board at the sky first, then turn.', path: [[.2, .75], [.32, .2], [.45, .16], [.5, .6], [.53, .97], [.62, .75], [.7, .35]], marks: [1, 2, 3, 4], sections: wall,
    goal: TOPS, near: { Carve: 'Too low. Climb all the way to the lip before you turn.' },
    steps: [{ ...drop('Steer {down} and drop. Far from the foam? Hold {stall} too'), input: r => ({ x: to(r, -.95), y: r.s / r.wave.H > .9 ? -1 : 0, act: r.u < .5 }) }, load(.55),
      { name: 'Ride up to the lip', why: 'The higher you go, the more the wave throws you back down.', text: 'Let go of {act} and ride up to the lip', need: [], at: [.9, .95], done: r => r.u > .8, input: r => ({ x: to(r, .95), y: 0, act: false }) },
      { name: 'Throw it', why: 'Head and shoulders turn first. The board follows.', text: 'Now throw it: steer {down} as far as it goes and hold {act}', need: ['down', 'act'], at: [1, .9], done: r => r.head < -.9, input: () => ({ x: 1, y: 0, act: true }) }],
  },
  {
    id: 'choose', level: 'Turns', after: 'snap', name: 'Choose your turn', what: 'Asking for the turn you want. The surfer sets it up and draws it the way that move is drawn.', where: 'Anywhere on the open wall. It scores most right beside the foam.',
    mistake: 'Asking when the foam has already caught you. There is no wall left to turn on.', path: [[.18, .4], [.28, .9], [.38, .4], [.46, .2], [.52, .98], [.6, .4], [.68, .3], [.78, .85], [.92, .35]], marks: [1, 4, 7], sections: wall, patience: 1.5,
    goal: (k, e, c) => { if (k !== 'move') return false; c.got = e.name; return e.name === 'Carve' && c.i === 2; },
    steps: [['snap', 'Snap', 'Short and sharp, high beside the foam. The tail lets go and throws spray.'], ['lip', 'Re-entry', 'Straight up, and back down with the falling lip.'], ['carve', 'Carve', 'One long arc on the rail that keeps your speed.']].map(([k, name, why], i) => ({ name, why, text: `For a ${name.toLowerCase()}, {ask${k}} and let the stick go`, need: [k], limit: 9, done: (r, c) => i < 2 && c.got === name && (c.got = '', true), input: (r, c) => ({ x: 0, y: 0, act: false, call: !r.call && c.t % 5 < .2 ? k : '' }) })),
  },
  {
    id: 'cutback', level: 'Turns', after: 'bottom', name: 'Cutback', what: 'A long turn back toward the foam, to return to the powerful part of the wave.', where: 'Out on the open shoulder, when you are too far ahead.',
    mistake: 'Letting go of the turn too soon. Keep your eyes on the foam and hold it all the way round.', path: [[.38, .4], [.6, .62], [.8, .72], [.88, .5], [.72, .28], [.5, .3], [.37, .6], [.36, .92], [.46, .72], [.6, .3]], marks: [1, 3, 6, 7], sections: wall, patience: .3,
    goal: ['Cutback', 'Roundhouse cutback'], near: { Carve: 'Nearly. Hold the turn until the board points back at the foam.' },
    steps: [
      { name: 'Race ahead', why: 'You need speed and room, or the turn dies halfway.', text: 'Pump with {act} and race ahead onto the open shoulder', need: pulse, at: [3.4, .6], limit: 14, done: (r, c) => r.s / r.wave.H > 2.7 && r.u > .45 && c.weave > .6, input: r => ({ x: 0, y: 0, act: beat(r) }) },
      { name: 'Lean back round', why: 'A long, patient turn keeps your speed.', text: 'Hold {act} and steer {down}. Keep turning until you face the foam', need: ['down', 'act'], at: [2.2, .4], done: r => r.head < -2.6, input: () => ({ x: 1, y: 0, act: true }) },
      { name: 'Climb at the curl', why: 'Coming back up the wave is what makes it a roundhouse.', text: 'Do not let go: keep steering {down} and the board climbs back up at the curl', need: ['down'], at: [.3, .9], done: r => r.head < -3.2 && (r.u > .82 || r.s / r.wave.H < -.4), input: () => ({ x: 1, y: 0, act: false }) },
      { name: 'Smack it', why: 'The lip or the foam knocks you down the line again.', text: 'Now steer {up}, quickly: hit the lip and come back round', need: ['up'], at: [.6, .5], done: r => r.head > -.4, input: () => ({ x: -1, y: 0, act: false }) }],
  },
  {
    id: 'floater', level: 'Riding the lip', after: 'snap', name: 'Floater', what: 'Gliding along the top of the wave as it breaks underneath you.', where: 'On the lip, exactly where it is folding over.',
    mistake: 'Hitting the lip too steeply. Come at it almost level, with speed.', path: [[.42, .5], [.4, .8], [.36, .99], [.26, .99], [.2, .8], [.24, .4]], marks: [0, 2, 4], sections: wall, patience: .4,
    goal: ['Floater'],
    steps: [
      { name: 'Let it catch you', why: 'You can only float over a part that is just breaking.', text: 'Hold {stall} so the breaking lip catches up with you', need: ['stall'], at: [.5, .8], limit: 14, done: r => r.s / r.wave.H < .45, input: r => ({ x: to(r, clamp((.72 - r.u) * 2, -.5, .5)), y: -1, act: false }) },
      { name: 'Climb on', why: 'Come at it almost level and the lip carries you.', text: 'Steer {up} onto the lip and level out', need: ['up'], at: [.3, 1], done: r => r.state === 'float', input: r => ({ x: to(r, .6), y: 0, act: false }) },
      { name: 'Come back in', why: 'Drop with the lip and land with bent knees.', text: 'Stay on top. Steer {down} to come back in', need: ['down'], done: r => r.state !== 'float', input: r => ({ x: r.stateT > .75 ? 1 : 0, y: 0, act: false }) }],
  },
  {
    id: 'tube', level: 'Riding the lip', after: 'pump', name: 'Barrel', what: 'Riding inside the wave while the lip falls over you.', where: 'On a hollow section, tucked close under the lip.',
    mistake: 'Racing away from it. Slow down and let the wave cover you.', path: [[.8, .42], [.6, .4], [.4, .38], [.25, .36], [.45, .4], [.7, .45]], marks: [1, 3, 5], sections: mixed, spot: 'reef', patience: 1.1,
    goal: ['Barrel', 'Deep barrel', 'Double barrel'], near: { 'Cover-up': 'A quick cover-up. Stall a little longer to stay inside.' },
    steps: [
      { name: 'Slow down', why: 'The lip has to catch up and pass over you.', text: 'When the wall turns hollow, stay mid-face and hold {stall}', need: ['stall'], at: [.2, .42], limit: 30, done: r => r.tubed, input: (r, c) => { const h = r.wave.hollowS(r.s), sn = r.s / r.wave.H; return { x: clamp((r.head - clamp((.42 - r.u) * 2, -.5, .5)) * 3, -1, 1), y: h > .5 ? -1 : sn > 1.6 ? -.5 : sn < 1 ? 1 : 0, act: false }; } },
      { name: 'Hold your line', why: 'Any turn in here touches the wall and costs you the ride.', text: 'Inside. Let go and hold your line', need: [], pass: (r, c) => c.tube > .9, miss: 'You came out early. Stall a little longer before it covers you.', done: r => r.tubeT > 1.8 || !r.tubed, input: r => ({ x: 0, y: r.s / r.wave.H < -1.6 ? 1 : 0, act: false }) },
      { name: 'Drive out', why: 'You have to come out for it to count.', text: 'Hold {pump} to drive out into the light', need: ['pump'], done: r => !r.tubed, input: () => ({ x: 0, y: 1, act: false }) }],
  },
  {
    id: 'poise', level: 'Riding the lip', after: 'tube', name: 'Hold the line', what: 'Keeping your balance in a long barrel. The needle over your head shows which way you are tipping.', where: 'In every barrel that lasts longer than a moment.',
    mistake: 'Big pushes. They throw you from one side to the other. Push a little, early, and let go.', path: [[.8, .42], [.6, .4], [.4, .38], [.25, .36], [.45, .4], [.7, .45]], marks: [1, 3, 5], sections: [[3, 'wall'], [3, 'bowl'], [9, 'barrel'], [4, 'wall']], spot: 'reef', patience: 1.1, poise: true,
    goal: (kind, e) => kind === 'move' && e.sure > .3,
    steps: [
      { name: 'Slow down', why: 'The lip has to catch up and pass over you.', text: 'When the wall turns hollow, stay mid-face and hold {stall}', need: ['stall'], at: [.2, .42], limit: 30, done: r => r.tubed, input: (r, c) => { const h = r.wave.hollowS(r.s), sn = r.s / r.wave.H; return { x: clamp((r.head - clamp((.42 - r.u) * 2, -.5, .5)) * 3, -1, 1), y: h > .5 ? -1 : sn > 1.6 ? -.5 : sn < 1 ? 1 : 0, act: false }; } },
      { name: 'Keep the needle in the gold', why: 'In the gold your points count double, then triple. At the ends you fall.', text: 'Small pushes on the stick, against the needle', need: r => r.bal > .25 ? ['up'] : r.bal < -.25 ? ['down'] : [], limit: 9, pass: (r, c) => c.gold > 1.4, miss: 'Push the other way sooner, and only a little.', done: (r, c) => { c.gold = r.tubed ? (r.held2 || 0) * 1.6 : c.gold || 0; return c.gold > 1.5 || !r.tubed; }, input: r => ({ x: steady(r), y: r.s / r.wave.H < -2 ? 1 : 0, act: false }) },
      { name: 'Drive out', why: 'You have to come out for it to count.', text: 'Hold {pump} to drive out into the light', need: ['pump'], done: r => !r.tubed, input: r => ({ x: steady(r), y: 1, act: false }) }],
  },
  {
    id: 'inside', level: 'Riding the lip', after: 'tube', name: 'Tricks in the barrel', what: 'Four things to do while the wave is over you: arms up, no hands, both hands in the wall, or a hand on the rail.', where: 'As soon as you are inside, with your line held steady.',
    mistake: 'Holding on for too long. Standing tall slows you down, and the foam ball comes closer.', path: [[.8, .42], [.6, .4], [.4, .38], [.25, .36], [.45, .4], [.7, .45]], marks: [1, 3, 5], sections: mixed, spot: 'reef', patience: 1.1,
    goal: (kind, e) => kind === 'move' && !!e.trick,
    steps: [
      { name: 'Slow down', why: 'The lip has to catch up and pass over you.', text: 'When the wall turns hollow, stay mid-face and hold {stall}', need: ['stall'], at: [.2, .42], limit: 30, done: r => r.tubed, input: (r, c) => { const h = r.wave.hollowS(r.s), sn = r.s / r.wave.H; return { x: clamp((r.head - clamp((.42 - r.u) * 2, -.5, .5)) * 3, -1, 1), y: h > .5 ? -1 : sn > 1.6 ? -.5 : sn < 1 ? 1 : 0, act: false }; } },
      { name: 'Arms up', why: 'The longer you hold it, the more it pays.', text: 'Inside. {askarms} and hold it there', need: ['lip'], limit: 5, pass: (r, c) => c.held > .7, miss: 'Too short. Hold it for a second.', done: (r, c) => { if (r.trick) c.held = r.trickT; return r.trickT > 1.1 || !r.tubed; }, input: r => ({ x: 0, y: 0, act: true, press: .7, call: 'lip', hold: true }) },
      { name: 'Let go and drive out', why: 'It counts when you let go, or when you come out with it.', text: 'Let go, then hold {pump} to drive out', need: ['pump'], done: r => !r.tubed, input: () => ({ x: 0, y: 1, act: false }) }],
  },
  {
    id: 'air', level: 'In the air', after: 'snap', name: 'Air', what: 'Launching off the lip and landing back on the wave.', where: 'Off the lip just ahead of the foam, with plenty of speed.',
    mistake: 'Letting go of the button too low. Spring exactly as you reach the lip.', path: [[.2, .7], [.34, .16], [.48, .2], [.54, .75], [.6, 1.2], [.72, 1.12], [.78, .7]], marks: [1, 2, 3, 4, 6], sections: wall,
    goal: AIRS,
    steps: [drop(), load(.5),
      { name: 'Aim at the lip', why: 'Stay low. The spring only works once.', text: 'Aim at the lip. Keep holding {act} all the way up', need: ['act'], at: [1.4, 1], done: r => r.u > .72 && r.act, input: r => ({ x: to(r, .85), y: 0, act: true }) },
      { name: 'Spring', why: 'Legs and lip push together, and that lifts you.', text: 'Let go of {act} now!', need: [], at: [1.4, 1], done: r => r.state === 'air', limit: 2.5, input: r => ({ x: to(r, .85), y: 0, act: false }) },
      { name: 'Land it', why: 'Land on the slope, never on the flat.', text: 'Hands off. Let the board come down with the nose first', need: [], done: r => r.state !== 'air', input: () => ({ x: 0, y: 0, act: false }) }],
  },
  {
    id: 'reverse', level: 'In the air', after: 'air', name: 'Air reverse', what: 'An air with a half spin or more, landing back on the face.', where: 'The same launch as an air.',
    mistake: 'Stopping the spin sideways. Commit, then let go to line up the landing.', path: [[.2, .7], [.34, .16], [.48, .2], [.54, .75], [.62, 1.2], [.75, 1.1], [.8, .7]], marks: [1, 2, 3, 4, 6], sections: wall,
    goal: AIRS.slice(1).filter(a => a !== 'Superman' && a !== 'Backflip'), near: { 'Straight air': 'Landed, but no spin. Hold a direction as soon as you leave the lip.' },
    steps: [drop(), load(.5),
      { name: 'Aim at the lip', why: 'Stay low. The spring only works once.', text: 'Aim at the lip. Keep holding {act} all the way up', need: ['act'], at: [1.4, 1], done: r => r.u > .72 && r.act, input: r => ({ x: to(r, .85), y: 0, act: true }) },
      { name: 'Spring and spin', why: 'The spin has to start as you leave the lip.', text: 'Let go of {act} at the lip and steer {down} to spin', need: ['down'], at: [1.4, 1], done: r => r.state === 'air', limit: 2.5, input: r => ({ x: to(r, .85), y: 0, act: false }) },
      { name: 'Stop the spin', why: 'Letting go lines the board up for the landing.', text: 'Hold the spin, then let go to line up the landing', need: ['down'], done: r => r.state !== 'air', input: r => ({ x: r.stateT < .62 ? 1 : 0, y: 0, act: false }) }],
  },
  {
    id: 'grab', level: 'In the air', after: 'air', name: 'Grabs', what: 'Holding a rail in the air. Four to choose from: mute, indy, method and stalefish.', where: 'At the top of any air.',
    mistake: 'Grabbing late. Reach for the rail as soon as you are up, and let go before you land.', path: liftoff, marks: [1, 2, 3, 4, 6], sections: wall,
    goal: (kind, e) => kind === 'move' && !!e.grab, near: { 'Straight air': 'Landed, but no grab. Hold Legs, or a grab name, as soon as you are up.' },
    steps: [...fly('Spring', 'Height gives you time to reach the rail.', 'Let go of {act} now!', []),
      { name: 'Grab the rail', why: 'Holding on keeps the board under your feet.', text: 'Hold {act} for a mute, or {asksnap}, {asklip} or {askcarve} for the others', need: ['act'], done: r => r.state !== 'air', input: r => ({ x: 0, y: 0, act: r.stateT > .1 }) }],
  },
  {
    id: 'oop', level: 'In the air', after: 'reverse', name: 'Alley-oop', what: 'An air that spins the other way: back over the wave instead of toward the beach.', where: 'The same launch as an air.',
    mistake: 'Spinning toward the beach. That is a reverse. Steer the way you came up.', path: liftoff, marks: [1, 2, 3, 4, 6], sections: wall,
    goal: ['Alley-oop', 'Full alley-oop'], near: { 'Straight air': 'Landed, but no spin. Keep steering up the wave as you take off.', 'Air reverse': 'That was a reverse. Steer the other way to spin.' },
    steps: [...fly('Spring and spin', 'You are already turning up the wave. Keep it going.', 'Let go of {act} at the lip and keep steering {up}', ['up']),
      { name: 'Stop the spin', why: 'Letting go lines the board up for the landing.', text: 'Hold the spin, then let go to line up the landing', need: ['up'], done: r => r.state !== 'air', input: r => ({ x: r.stateT < .62 ? -1 : 0, y: 0, act: false }) }],
  },
  {
    id: 'flip', level: 'In the air', after: 'grab', name: 'Backflip', what: 'Nose up, over your head and back onto your feet. Add a spin and it is a rodeo flip.', where: 'A steep part of the lip, with all the speed you have.',
    mistake: 'Starting late. Pull back as soon as you leave the lip, or there is no time to come round.', path: liftoff, marks: [1, 2, 3, 4, 6], sections: wall,
    goal: ['Backflip', 'Rodeo flip'], near: { 'Straight air': 'Landed, but no flip. Pull back as soon as you leave the lip.' },
    steps: [...fly('Spring', 'A flip needs height.', 'Let go of {act} now!', []),
      { name: 'Pull back', why: 'The nose goes up first and the rest follows.', text: 'Pull {stall} at once', need: ['stall'], done: r => r.state !== 'air', input: r => ({ x: 0, y: r.stateT > .04 && r.stateT < .35 ? -1 : 0, act: false }) }],
  },
];

// Puts the rider where the first step makes sense: high on the wall for a drop, near the foam for a cutback.
export function setUp(r, lesson) {
  if (lesson.paddle) return; const emit = r.emit; r.emit = () => {}; const far = lesson.id === 'cutback' ? 1.4 : lesson.id === 'floater' ? 1.3 : 9, high = lesson.steps[0].name === 'Drop in' ? .72 : .5; let n = 0;
  while (n++ < 900 && r.state === 'ride' && (r.u < high || r.s / r.wave.H > far)) r.step(1 / 90, { x: to(r, clamp((high + .1 - r.u) * 3, -.6, .8)), y: r.s / r.wave.H > far ? -1 : 0, act: false });
  while (n++ < 1000 && r.state === 'ride' && Math.abs(r.head) > .12) r.step(1 / 90, { x: to(r, 0), y: 0, act: false });
  r.arc = null; r.moves.length = 0; r.combo = 0; r.line = null; r.vibe = 0; r.emit = emit;
}

// The clip on each lesson page. The lesson's own rider surfs the move on a wave that can be repeated exactly; what is kept
// is every input, and where to cut so that only the move itself is left.
// [step it starts at, seconds before that, seconds after the move is scored, playback speed, camera: ahead, up, out]
const CUT = { takeoff: [1, .9, 1, .6, 2.5, 1.2, 6.5], pump: [2, .1, -.1, .6, 1.5, .8, 7], bottom: [1, .3, .55, .5, 1, 1, 7], snap: [3, .4, .6, .45, 1, .9, 7], choose: [0, .1, .5, .7, 1, 1, 7.5], cutback: [1, .25, .3, .55, .5, 1, 7.5], floater: [1, .25, .6, .55, 1, 1, 7.5], tube: [1, .8, .6, .7, 5.5, .3, 4.5], inside: [1, .8, .6, .7, 5.5, .3, 4.5], air: [3, .5, .5, .5, 1, 1.2, 8], reverse: [3, .5, .5, .5, 1, 1.2, 8], grab: [3, .4, .5, .4, 1.6, .7, 6], oop: [3, .5, .5, .5, 1, 1.2, 8], flip: [3, .4, .5, .4, 1, 1.2, 7] };
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export function opening(spot, l, seed, emit) {
  const w = new Wave({ ...spot, chop: 0, sections: l.sections, patience: l.patience ?? 1.4 }, seeded(seed)), r = new Ride(w, emit);
  if (!l.paddle) { while (r.state === 'paddle' || r.state === 'popup') r.step(1 / 90, { x: 0, y: 0, act: r.s < 7 }); setUp(r, l); } return [w, r];
}
export function film(spot, l) {
  const [from, pre, post, speed, ...cam] = CUT[l.id]; let shot;
  for (const seed of [3, 14, 25, 36, 47, 58]) {
    const c = new Coach(l), keys = [], marks = []; let step = -1, won = 0; const [, r] = opening(spot, l, seed, (k, e) => c.event(k, e));
    for (let k = 0; k < 90 * 40 && !(won && k > won + 150) && r.state !== 'wipe' && r.state !== 'out'; k++) {
      if (!won && c.i !== step) marks.push([k, step = c.i]);
      const i = won && l.id !== 'cutback' ? { x: 0, y: 0, act: false } : c.input(r); keys.push(i); r.step(1 / 90, i); if (c.update(r, 1 / 90) === true && !won) won = k;
    }
    const start = marks.filter(m => m[1] === from && m[0] <= won).pop(); shot = { seed, keys, marks, speed, cam, from: Math.max(0, Math.round((start?.[0] ?? won - 55) - pre * 90)), to: Math.min(keys.length, Math.round((won || keys.length) + post * 90)), won };
    if (won && r.state !== 'wipe') break;
  }
  return shot;
}

// Follows one lesson: which step you are on, what went wrong, how many times you have landed it.
export class Coach {
  constructor(lesson, stage = lesson.steps.length - 1) { this.lesson = lesson; this.stage = stage; this.fails = 0; this.weave = 0; this.tube = 0; this.i = 0; this.t = 0; this.wins = 0; this.note = ''; this.noteT = 0; this.fresh = 0; this.judge = 0; }
  get step() { return this.lesson.steps[this.i]; }
  get whole() { return this.stage >= this.lesson.steps.length - 1; }
  go(i) { this.i = i; if (!i) this.owed = false; this.t = 0; this.judge = 0; if (!i) this.tube = 0; }
  say(s) { this.note = s; this.noteT = 2.6; }
  event(kind, e) {
    const g = this.lesson.goal, name = e?.name || e?.label; if (kind === 'takeoff') this.label = name;
    if (typeof g === 'function') { if (g(kind, e, this)) this.fresh += this.whole ? 1 : 0; else if (kind === 'move' && this.lesson.near?.[name]) this.say(this.lesson.near[name]); if (kind === 'pump') this.say(this.note); }
    else if (this.lesson.id === 'cutback' && name === 'Cutback' && this.i > 1) this.owed = true;      // half way through a roundhouse: let it finish
    else if (kind === 'move' && g.includes(e.air || name)) this.fresh += this.whole ? 1 : 0;
    else if ((kind === 'move' || kind === 'takeoff') && this.lesson.near?.[name]) { this.say(this.lesson.near[name]); if (kind === 'move' && this.whole) this.go(0); }
  }
  // Returns true each time the manoeuvre lands, or 'step' when the step being taught is done.
  update(r, dt, inp) {
    if (r.state === 'paddle') this.judged = false;
    if (r.state === 'ride' && (!inp || inp.y > .3 || r.beat)) this.weave += dt; if (r.tubed) this.tube = Math.max(this.tube, r.tubeT);
    this.t += dt; this.noteT = Math.max(0, this.noteT - dt); if (!this.noteT) this.note = '';
    if (this.owed && r.head > -1.2 && !this.fresh) this.fresh = 1;
    if (this.fresh) { this.fresh = 0; this.owed = false; this.wins++; if (!(this.lesson.id === 'cutback' && this.i === 3)) this.go(0); return true; }
    // The last step is done but the move is still being judged: stay on it, so nothing talks about the next round yet
    if (this.judge > 0) { if ((this.judge -= dt) <= 0) this.go(0); return false; }
    const last = this.i === this.lesson.steps.length - 1;
    if (r.state === 'ride' || r.state === 'air' || r.state === 'float' || r.state === 'paddle') { if (this.step.done(r, this)) { if (this.step.pass && !this.step.pass(r, this) && !this.whole) { this.say(this.step.miss); this.fails++; this.go(0); } else if (!this.whole && this.i === this.stage) return 'step'; else if (last && !this.i) this.go(0); else if (last) this.judge = 1.5; else this.go(this.i + 1); } else if (!this.i && this.t > (this.step.limit || 12) && r.state !== 'paddle') { this.stuck = this.step; this.t = 0; this.fails++; }
      else if (this.t > (this.step.limit || 6) && this.i > 0) { this.stuck = this.step; this.say('Start again: set it up from the top'); this.fails++; this.go(0); } }
    return false;
  }
  input(r) { return r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : (this.judge > 0 ? this.lesson.steps[0] : this.step).input(r, this); }
  need(r) { if (this.judge > 0) return []; const n = this.step.need; return typeof n === 'function' ? n(r) : n; }
}

// --- goals ------------------------------------------------------------------
// Five at every spot, about what that wave is good for: people to pose for and to spray, things to fly over and to collect, a local to beat. All of them count at once while you surf there, one wave at a time.
// value(r, log) counts toward goal; log collects what happened on this wave. learn: the lesson that teaches it.
const n = (log, names) => log.moves.filter(m => names.includes(m.air || m.name)).length, TUBES = ['Barrel', 'Deep barrel', 'Double barrel'], SPINS = AIRS.filter(a => /reverse|rotation|540|oop|Rodeo/.test(a));
const tube = (id, goal) => ({ id, text: `Spend ${goal} seconds in one barrel`, goal, unit: 's', learn: 'tube', value: (r, l) => l.tube }), hand = (id, goal) => ({ id, text: `Drag a hand in the barrel for ${goal === 1 ? 'a second' : goal + ' seconds'}`, goal, unit: 's', learn: 'tube', value: (r, l) => l.hand });
const twice = id => ({ id, text: 'Come out of a barrel and go back in', goal: 1, learn: 'tube', value: (r, l) => n(l, ['Double barrel']) });
const tops = (l, from = 0) => l.moves.filter((m, i) => i >= from && TOPS.includes(m.name)).length;
// thing: something that floats on the wave for this one (things.js)
const hits = (r, l) => l.hits, rival = (id, goal, who) => ({ id, text: `Beat ${who}: ${goal.toLocaleString('en-US')} points`, goal, unit: 'pts', value: r => r.cash });      // in one wave
const cover = (id, text = 'Get barrelled for the photographer') => ({ id, text, goal: 1, thing: 'tube', learn: 'tube', value: hits });
const pose = (id, text, more = {}) => ({ id, text, goal: 1, thing: 'photo', learn: 'snap', value: hits, ...more });
const spray = (id, n = 1) => ({ id, text: n > 1 ? `Spray ${n} friends on one wave` : 'Spray your friend with a hard turn', goal: n, thing: 'spray', learn: 'snap', value: hits });
const buoy = id => ({ id, text: 'Fly over the buoy', goal: 1, thing: 'buoy', learn: 'air', value: hits }), word = id => ({ id, text: 'Collect S, U, R and F on one wave', goal: 4, thing: 'word', value: hits });
const smash = id => ({ id, text: 'Smash the end section as it closes out', goal: 1, value: (r, l) => n(l, ['Close-out hit']) });
export const GOALS = {
  pipeline: [cover('pipe-photo'), tube('pipe-tube', 3), { id: 'pipe-deep', text: 'Ride deep in the barrel for 1 second', goal: 1, unit: 's', learn: 'tube', value: (r, l) => l.deep }, { id: 'pipe-after', text: 'Come out of the barrel and hit the lip', goal: 1, learn: 'snap', value: (r, l) => { const i = l.moves.findIndex(m => TUBES.includes(m.name)); return i < 0 ? 0 : tops(l, i); } }, rival('pipe-rival', 12000, 'the Pipeline local')],
  teahupoo: [cover('chopes-photo'), tube('chopes-tube', 3), hand('chopes-hand', 1.5), { id: 'chopes-end', text: 'Get barrelled and ride it out to the end', goal: 1, value: (r, l) => +(r.state === 'out' && n(l, TUBES) > 0) }, rival('chopes-rival', 12000, 'the Tahitian')],
  jbay: [word('jbay-word'), spray('jbay-spray', 2), { id: 'jbay-fast', text: 'Outrun the section: reach 55 km/h', goal: 55, unit: 'km/h', learn: 'pump', value: r => r.maxV * 3.6 }, tube('jbay-tube', 2), rival('jbay-rival', 40000, 'the J-Bay local')],
  uluwatu: [spray('ulu-spray'), pose('ulu-photo', 'A big move for the photographer', { least: 1.4 }), { id: 'ulu-line', text: 'Floater, cutback and lip in one line', goal: 3, value: (r, l) => l.trio }, { id: 'ulu-sign', text: 'Fill your flow and land your signature move', goal: 1, value: (r, l) => l.moves.filter(m => m.sign).length }, rival('ulu-rival', 35000, 'the Bukit crew')],
  trestles: [buoy('tres-buoy'), pose('tres-photo', 'Grab an air for the photographer', { learn: 'grab', only: e => !!e.grab }), word('tres-word'), { id: 'tres-flip', text: 'Land a flip', goal: 1, learn: 'flip', value: (r, l) => n(l, ['Backflip', 'Rodeo flip']) }, { id: 'tres-mix', text: 'Land 6 different moves on one wave', goal: 6, value: (r, l) => new Set(l.moves.map(m => m.name)).size }],
  supertubos: [cover('tubos-photo'), twice('tubos-twice'), smash('tubos-smash'), tube('tubos-tube', 2.5), rival('tubos-rival', 20000, 'the Peniche local')],
  graviere: [smash('grav-smash'), spray('grav-spray'), buoy('grav-buoy'), { id: 'grav-tube', text: 'Make it out of a barrel', goal: 1, learn: 'tube', value: (r, l) => n(l, TUBES) }, rival('grav-rival', 8000, 'the Hossegor crew')],
  reef: [word('reef-word'), cover('reef-photo'), { id: 'fast', text: 'Reach 45 km/h by pumping', goal: 45, unit: 'km/h', learn: 'pump', value: r => r.maxV * 3.6 }, { id: 'days', text: 'Spend 8 seconds in barrels on one wave', goal: 8, unit: 's', learn: 'tube', value: (r, l) => l.tubes }, twice('reef-twice')],
  point: [word('point-word'), spray('point-spray', 2), buoy('point-buoy'), { id: 'round', text: 'Land 2 roundhouse cutbacks', goal: 2, learn: 'cutback', value: (r, l) => n(l, ['Roundhouse cutback']) }, { id: 'link', text: 'Link 8 moves without a pause', goal: 8, value: (r, l) => l.link }],
};
export class Goal {
  constructor(c) { this.c = c; this.done = false; this.best = 0; this.things = null; this.line = []; this.log = { moves: [], tube: 0, tubes: 0, link: 0, hand: 0, deep: 0, hits: 0, trio: 0 }; }
  hit(t) { t.hit = true; this.log.hits++; }
  event(kind, e) {
    if (kind !== 'move') return; const l = this.log; l.moves.push(e); l.link = Math.max(l.link, e.combo + 1);
    if (!e.combo) this.line = []; this.line.push(moveOf(e.name)); l.trio = Math.max(l.trio, [['float'], ['cut'], ['lip', 'snap', 'lay']].filter(g => g.some(k => this.line.includes(k))).length);
    if (this.things && (!this.c.only || this.c.only(e))) { const t = this.things.find(t => moved(t, this.r, e, this.c.least)); if (t) this.hit(t); }
  }
  update(r, dt) {
    this.r = r; if (this.c.thing && !this.things) this.things = place(this.c.thing, r.wave);
    if (this.things) for (const t of this.things) if (passing(t, r)) this.hit(t);
    if (r.tubed) { const l = this.log; l.tubes += dt; l.tube = Math.max(l.tube, r.tubeT); if (r.hand > .5) l.hand += dt; if (r.wave.sn(r.s) < -1.9) l.deep += dt; }
    this.best = Math.max(this.best, this.c.value(r, this.log)); if (!this.done && this.best >= this.c.goal) return this.done = true; return false;
  }
}
