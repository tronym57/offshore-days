// What there is to do in the barrel: a hand in the wall, stalling deep, out and back in. [n]
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, N = +process.argv[2] || 24; let bad = 0; const ok = (k, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', k, x); if (!v) bad++; };
// Rides like the bot up to the first barrel, then does one thing until it is over, and a wave that closes out does not count
const PLAY = {
  still: r => r.tubeT > 3.2 ? { y: 1 } : {},
  hand: r => r.tubeT > 3.2 ? { y: 1 } : { act: r.tubeT > .4 },
  stall: r => r.tubeT > 3.2 ? { y: 1 } : { y: r.tubeT > .4 && r.wave.sn(r.s) > -2.6 ? -1 : 0 },
  twice: (r, m) => { if (r.tubed) return m.out ? {} : { y: r.tubeT > 1 ? 1 : 0 }; m.out = true; return { y: r.clear > .1 ? -1 : 0 }; },
};
const run = (id, how, k) => { let got = null, ins = 0, over = 0; const r = new Ride(new Wave(SPOTS[id], rng(k * 977)), (a, e) => { if (a === 'tube') ins++; if (a === 'move' && /arrel|Cover/.test(e.name)) { got ||= e; if (e.name === 'Double barrel') got = e; } }), b = new Bot(rng(k * 31)), m = {}; let deep = 0, hand = 0, t0 = 0, shut = false;
  for (let i = 0; i < 6000 && !['wipe', 'out'].includes(r.state); i++) { const own = ins && r.state === 'ride' && over < 5, soon = (r.wave.shutAt - r.wave.broke) / Math.max(2, r.wave.peel) < 3, i0 = (own && soon && (shut = true), own) && !(soon && !r.tubed) ? { x: 0, y: 0, act: false, ...(soon ? { y: 1 } : PLAY[how](r, m)) } : b.input(r); r.step(1 / 90, i0); if (r.tubed) { deep = Math.min(deep, r.wave.sn(r.s)); hand = Math.max(hand, r.hand); if (ins === 1) t0 = r.tubeT; } else if (ins) { over += 1 / 90; if (how !== 'twice' && got || over > 5) break; } if (![r.s, r.u, r.v, r.head, r.hand].every(Number.isFinite)) throw Error('NaN'); }
  return { shut, ins, deep, hand, t0, got: got?.name, pts: got?.pts || 0, note: got?.note, fell: r.state === 'wipe' && r.why }; };
for (const id of ['reef', 'pipeline', 'jbay', 'supertubos']) { const R = {}; for (const how in PLAY) { const all = []; for (let k = 1; k <= N; k++) { const o = run(id, how, k); if (o.ins && o.t0 > .8 && !o.shut) all.push(o); } const av = f => all.reduce((a, o) => a + f(o), 0) / (all.length || 1), why = {}; for (const o of all) if (o.fell) why[o.fell] = (why[o.fell] || 0) + 1;
    R[how] = { n: all.length, deep: av(o => o.deep), pts: av(o => o.pts), fell: av(o => !!o.fell), hand: av(o => o.hand), dbl: av(o => o.got === 'Double barrel') }; console.log('    ', id.padEnd(10), how.padEnd(6), Object.entries(R[how]).map(([k, v]) => k + ' ' + (+v.toFixed(2))).join('  '), JSON.stringify(why)); }
  ok(id + ': the hand goes in the wall and takes you deeper', R.hand.hand > .8 && R.hand.deep < R.still.deep - .3); ok(id + ': stalling takes you deeper too', R.stall.deep < R.still.deep - .3); ok(id + ': the hand is no trap', R.hand.fell < R.still.fell + .15);
  if (id === 'reef' || id === 'pipeline' || id === 'jbay') ok(id + ': depth pays', R.hand.pts > R.still.pts); if (id === 'reef' || id === 'pipeline') ok(id + ': out and back in', R.twice.dbl > .5 && R.twice.pts > 4); }
process.exit(bad ? 1 : 0);
