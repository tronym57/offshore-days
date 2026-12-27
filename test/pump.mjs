// Does pumping make speed? Same wave, same take-off, only the legs differ.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride } from '../docs/js/ride.js';
const modes = { none: () => ({ x: 0, y: 0, act: false }), hold: () => ({ x: 0, y: 1, act: false }),
  timedTap: r => ({ x: 0, y: 1, act: r.turn < 0 }), wrongTap: r => ({ x: 0, y: 1, act: r.turn > 0 }) };
for (const id of ['reef', 'point']) for (const [n, f] of Object.entries(modes)) {
  let v = 0, c = 0, max = 0, work = 0, push = 0; const S = [];
  for (let i = 1; i <= 10; i++) { let s = i * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, r = new Ride(new Wave(SPOTS[id], rnd)); r.emit = () => {};
    let k = 0; while (!['wipe', 'out'].includes(r.state) && k++ < 1500) { r.step(1 / 90, r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : f(r));
      if (r.state === 'ride' && r.t > 6) { v += r.v; c++; work += r.drive / 90; max = Math.max(max, r.s); } if (i === 1 && k % 90 === 0) S.push(`${r.s.toFixed(1)}/${r.v.toFixed(1)}/${r.u.toFixed(2)}`); } }
  console.log(id, n.padEnd(9), 'v', (v / c).toFixed(2), 'drive/s', (work / c * 90).toFixed(2), 'furthest', max.toFixed(1), '\n   ', S.slice(4).join(' ')); }
