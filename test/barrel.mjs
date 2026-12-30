import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
// Does what the tip says: when it announces a hollow section, hold the stick down, a little crooked too. Most of those tries must end in a real barrel.
let bad = 0; const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, show = process.argv[2];
// Rides normally until the hollow tip shows, then holds the stick straight down as the tip says.
for (const id of (show ? [show] : ['jbay','pipeline','supertubos','teahupoo','uluwatu'])) for (const ix of [0, -.2]) { let n = 0, got = {}, times = [], ins = [], first = [];
 for (let k = 1; k <= 40; k++) { const ev = [], r = new Ride(new Wave(SPOTS[id], rng(k * 977)), (a, e) => ev.push([a, e])), b = new Bot(rng(k * 31)); let q = 0, inT = 0, entries = 0, best = 0, end = '', cover = 0, was = false, f = 0;
  for (let i = 0; i < 9000; i++) { const sn = r.wave.sn(r.s), h = r.wave.hollowS(r.s), ahead = r.wave.hollowS(r.s + r.wave.H * 2.5); if (!q && r.state === 'ride' && r.rideT > 1 && !r.tubed && ahead > .6 && h < .95 && sn > .1 && sn < 5) { q = r.t; n++; }
   const c = q ? { x: ix, y: -1, act: false } : b.input(r); r.step(1 / 90, c); if (show && k == (process.argv[3] || 1) && ix === 0 && q && i % 9 === 0) console.log((r.t - q).toFixed(1), r.state + (r.tubed ? '*' : ''), 's', sn.toFixed(2), 'u', r.u.toFixed(2), 'v', r.v.toFixed(1), 'peel', r.wave.peel.toFixed(1), 'h', h.toFixed(2), 'spat', !!r.spat, 'head', r.head.toFixed(2));
   if (q && r.wave.up > .1 && !r.tubed && !inT) { q = 0; n--; break; }      // the tip now says something else: the end section
   if (q) { if (r.tubed) { inT += 1 / 90; if (!was) { entries++; if (!f) f = r.t - q; } } was = r.tubed; if (['wipe', 'out'].includes(r.state)) { end = r.why || 'out'; break; } if (r.t - q > 9) { end = 'time'; break; } } }
  if (q) { got[end] = (got[end] || 0) + 1; ins.push(inT); times.push(entries); first.push(f); } }
 if (n > 9 && ins.filter(x => x > 1.5).length < n * .7) { bad++; console.log('FAIL', id, 'the tip leads nowhere'); }
 const av = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1); console.log(id.padEnd(10), 'x', ix, 'n', n, 'in tube s', av(ins), 'over 1.5s:', ins.filter(x => x > 1.5).length, 'entries', av(times), 'first after', av(first.filter(x => x)), JSON.stringify(got)); }
process.exit(bad ? 1 : 0);
