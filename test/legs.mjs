// Same skilled rider, same steering; only what the legs do changes.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const L = { asIs: (r, i) => i, off: (r, i) => ({ ...i, act: r.state === 'paddle' ? i.act : false }), reversed: (r, i) => ({ ...i, act: r.state === 'ride' && !r.tubed ? !i.act : i.act }) };
for (const id of ['reef', 'point']) for (const [n, f] of Object.entries(L)) { let sc = 0, v = 0, c = 0, T = 0; const N = 20; for (let k = 1; k <= N; k++) { let s = k * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, r = new Ride(new Wave(SPOTS[id], rnd)), b = new Bot(rnd); r.emit = () => {}; let q = 0;
  while (!['wipe', 'out'].includes(r.state) && q++ < 9000) { r.step(1 / 90, f(r, b.input(r))); if (r.state === 'ride') { v += r.v; c++; } } sc += r.points; T += r.rideT; } console.log(id, n.padEnd(9), 'points', (sc / N).toFixed(1), 'v', (v / c).toFixed(2), 'time', (T / N).toFixed(1)); }
