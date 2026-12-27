import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride } from '../docs/js/ride.js';
export const cut = () => { let k = 0; return r => { const sn = r.s / r.wave.H; if (r.state === 'paddle') return { x: 0, y: 0, act: r.s < 7 };
  if (k === 0 && sn > 2.9 && r.u > .6) k = 1; if (k === 1 && (r.head < -2.1 || sn < 1.3)) k = 2; if (k === 2 && r.head > .2) k = 0;
  return k === 1 ? { x: 1, y: 0, act: true } : k === 2 ? { x: -1, y: 0, act: false } : { x: 0, y: 1, act: r.course < 0 }; }; };
for (const id of ['reef', 'point']) { let s = 7 + (id === 'reef'); const all = {}, ends = {}; for (let i = 0; i < 20; i++) { const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, r = new Ride(new Wave(SPOTS[id], rnd)), c = cut(); let n = 0, why; r.emit = (k, e) => { if (e.why || e.how) why = e.why || e.how; };
  while (!['wipe', 'out'].includes(r.state) && n++ < 9000) r.step(1 / 90, c(r)); ends[why] = (ends[why] || 0) + 1; r.moves.forEach(m => all[m.name] = (all[m.name] || 0) + 1); } console.log(id, all, ends); }
