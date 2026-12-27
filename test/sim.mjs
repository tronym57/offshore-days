import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function sim(spot, seed, ctl, log) {
  const r = rng(seed), w = new Wave(SPOTS[spot], r), ev = []; const ride = new Ride(w, (k, d) => { ev.push([k, d]); if (log) console.log(ride.rideT.toFixed(1), k, d.name || d.label || d.why || d.how || '', 'sn', (ride.s / w.H).toFixed(1), 'u', ride.u.toFixed(2), 'v', ride.v.toFixed(1), d.pts?.toFixed(2) || ''); });
  const c = ctl(r); let n = 0, vs = 0, k = 0;
  while (ride.state !== 'wipe' && ride.state !== 'out' && n++ < 60 * 120) { ride.step(1 / 60, c(ride, n)); if (ride.state === 'ride') { vs += ride.v; k++; } if (![ride.s, ride.u, ride.v, ride.pos[1]].every(Number.isFinite)) throw Error('NaN'); }
  return { t: ride.rideT, score: ride.score, pts: ride.points, end: ev.at(-1)[1].why || ev.at(-1)[1].how, tube: ride.bestTube, v: vs / k, moves: ride.moves.map(m => m.name) };
}
const bot = r => { const b = new Bot(r); return x => b.input(x); };
const idle = () => r => ({ x: 0, y: 0, act: r.state === 'paddle' && r.s < 7 });
const pump = () => r => ({ x: 0, y: 1, act: r.state === 'paddle' && r.s < 7 });
const key = f => () => { let q = [], sx = 0; return (r, n) => { q.push(f(r, n / 60)); const k = q.length > 16 ? q.shift() : { x: 0, y: 0, act: false }; sx += (k.x - sx) * (k.x ? .15 : .26); return { x: Math.abs(sx) < .05 ? 0 : sx, y: k.y, act: k.act }; }; };
// slow hands, digital keys, no idea where the pocket is: just S-turns
const novice = key((r, t) => r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : { x: r.u > .78 ? 1 : r.u < .2 ? -1 : 0, y: 0, act: false });
const novicePump = key((r, t) => r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : { x: r.u > .78 ? 1 : r.u < .2 ? -1 : 0, y: 1, act: r.u < .3 });
// The same S-turns, with the legs used in time with the wave, and exactly out of time
const S = act => key((r, t) => { if (r.state === 'paddle') return { x: 0, y: 0, act: r.s < 7 }; r.phase2 = r.u > .74 ? 1 : r.u < .28 ? -1 : (r.phase2 ?? 1);
  return { x: r.phase2 === 1 ? (r.head > -.7 ? 1 : 0) : (r.head < .7 ? -1 : 0), y: 0, act: act(r) }; });
const timed = S(r => r.phase2 === 1 ? r.u < .6 : r.head < .05), nolegs = S(() => false), mistimed = S(r => r.phase2 === -1 && r.head > .05);
const blind = key((r, t) => r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : { x: t % 2.4 < .5 ? 1 : t % 2.4 > 1.2 && t % 2.4 < 1.7 ? -1 : 0, y: 1, act: false });
const hang = () => r => ({ x: r.state === 'ride' ? -1 : 0, y: 0, act: r.state === 'paddle' && r.s < 7 });
const mash = r => { let i = {}; return (q, n) => { if (n % 20 == 1) i = { x: r() * 2 - 1, y: r() * 2 - 1, act: r() < .4 }; return i; }; };
if (process.argv[2]) sim(process.argv[2], +process.argv[3] || 5, bot, 1);
else for (const spot of ['reef', 'point']) for (const [n, c] of Object.entries({ bot, hang, timed, nolegs, mistimed, idle, novice, novicePump, blind, mash })) {
  const R = []; for (let i = 1; i <= 40; i++) R.push(sim(spot, i * 977, c));
  const avg = k => (R.reduce((a, r) => a + r[k], 0) / R.length).toFixed(1), count = l => Object.entries(l.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).map(e => e.join(':')).join(', ');
  console.log(`\n${spot} ${n}: time ${avg('t')} score ${avg('score')} pts ${avg('pts')} v ${avg('v')} tube ${avg('tube')}\n  ends ${count(R.map(r => r.end))}\n  moves ${count(R.flatMap(r => r.moves))}`);
}
