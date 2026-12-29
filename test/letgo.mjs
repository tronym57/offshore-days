// Changing your mind: a short tap breaks off a move that was asked for. Tapping Hand in the barrel is enough to see it. A soft lip that covers you counts.
// And leaving the barrel: holding the stick toward the beach always brings you out under the lip.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
let bad = 0; const ok = (what, yes, more = '') => { console.log(yes ? 'ok  ' : 'FAIL', what, more); if (!yes) bad++; }, seeded = k => { let s = k * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const H = 1 / 90, none = { x: 0, y: 0, act: false };
for (const kind of ['float', 'carve', 'snap', 'lip', 'cut']) for (const wait of [.1, .5, 1]) {
  let n = 0, kept = 0, fell = 0, later = 0;
  for (let k = 1; k <= 20; k++) {
    const rnd = seeded(k), w = new Wave(SPOTS.point, rnd); let done = ''; const r = new Ride(w, (n, e) => { if (n === 'move') done = e.name; }), b = new Bot(rnd);
    for (let i = 0; i < 90 * 12 && !(r.state === 'ride' && r.rideT > 6 && !r.call && !r.tubed && Math.abs(r.head) < .5 && r.u < .7); i++) r.step(H, { ...b.input(r), call: '', sign: false });
    if (r.state !== 'ride') continue; r.step(H, { ...none, call: kind }); for (let i = 0; i < 90 * wait; i++) r.step(H, none); if (!r.call || r.state !== 'ride') continue;
    n++; r.step(H, { ...none, drop: true }); if (r.call) kept++; for (let i = 0; i < 180; i++) r.step(H, none); if (r.state === 'wipe') fell++; if (r.state === 'ride' && Math.abs(r.head) > 1) later++;
  }
  if (n) ok(`${kind} broken off after ${wait} s`, !kept && fell <= n * .1 && later <= n * .1, `n ${n} kept ${kept} fell ${fell} still turned ${later}`);
}
for (const spot of ['reef', 'pipeline', 'teahupoo', 'supertubos']) {
  let n = 0, seen = 0, low = 0, m = 0, out = 0, slow = 0, sorry = {};
  for (let k = 1; k <= 30; k++) for (const plan of ['tap', 'leave']) {
    const rnd = seeded(k), w = new Wave(SPOTS[spot], rnd); if (w.shutAt < Infinity) continue; let how = ''; const r = new Ride(w, (n, e) => { if (n === 'out') how = e.how; if (n === 'wipe') how = 'fell: ' + e.why; }), b = new Bot(rnd);
    for (let i = 0; i < 90 * 40 && !(r.tubed && r.tubeT > .6) && !how; i++) r.step(H, { ...b.input(r), sign: false }); if (!r.tubed) continue;
    if (plan === 'tap') { n++; let t = 0, c = 0; r.step(H, { ...none, act: true, press: .72 }); for (let i = 0; i < 135 && r.tubed; i++) { r.step(H, i < 8 ? { ...none, act: true, press: .72 } : none); if (r.hand > .8) t += H; c = Math.max(c, r.crouch); } if (t > .8 || !r.tubed) seen++; if (c < .95) low++; }
    else { m++; let i = 0; for (; i < 90 * 5 && !how; i++) r.step(H, { ...none, x: 1 }); if (how.startsWith('Out through')) out++; else sorry[how || r.state] = (sorry[how || r.state] || 0) + 1; if (i > 90 * 3) slow++; }
  }
  ok(`${spot}: a tap shows the hand for a while`, n > 3 && seen >= n * .9, `${seen} of ${n}`); ok(`${spot}: never sat right down on the board`, low === n); ok(`${spot}: holding toward the beach leaves the barrel`, m > 3 && out >= m * .9, `${out} of ${m}, slow ${slow} ${JSON.stringify(sorry)}`);
}
{ let n = 0, waves = 0; for (let k = 1; k <= 40; k++) { const rnd = seeded(k), w = new Wave({ ...SPOTS.pipeline, real: false, sections: [[1, 'wall', 1], [9, 'wall', 1]] }, rnd); let got = 0; const r = new Ride(w, (n, e) => { if (n === 'move' && e.name === 'Cover-up') got++; }), b = new Bot(rnd); waves++;
    for (let i = 0; i < 90 * 15 && !['wipe', 'out'].includes(r.state); i++) r.step(H, r.state === 'ride' && r.rideT > 1.5 ? { ...none, y: i > 90 * 11 ? 1 : r.wave.sn(r.s) > -.45 ? -1 : 0 } : { ...b.input(r), sign: false }); if (got) n++; }
  ok('waiting for a soft lip to fold over you counts as a cover-up', n > waves * .5, `${n} of ${waves} waves`); }
process.exit(bad ? 1 : 0);
