// Every move on the wheel, asked for from many places on the wave. What gets scored.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride } from '../docs/js/ride.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const kind of ['snap', 'lip', 'carve', 'lay', 'cut', 'air', 'float', 'spin']) { const C = {}; let n = 0;
  for (const v of [7, 9.5, 12]) for (const sn of [0, .7, 1.5, 2.6]) for (const u of [.15, .4, .65]) { const w = new Wave({ ...SPOTS.point, sections: [[60, .1], [60, .1]] }, rng(5)), ev = [], r = new Ride(w, (k, e) => ev.push([k, e])); while (r.state !== 'ride') r.step(1 / 90, { x: 0, y: 0, act: r.s < 7 }); w.amp = 1; r.u = u; r.v = v; r.head = r.course = 0; r.s = sn * w.H; r.clear = 9; r.place(); ev.length = 0; r.lastMoveT = -9;
    r.step(1 / 90, { x: 0, y: 0, act: true, call: kind }); let t = 0; while (t < 6 && !['wipe', 'out'].includes(r.state)) { r.step(1 / 90, { x: 0, y: 0, act: false }); t += 1 / 90; if (ev.some(e => e[0] === 'move' && e[1].name !== 'Bottom turn' && e[1].name !== 'Cutback')) break; }
    const m = ev.filter(e => e[0] === 'move' && e[1].name !== 'Bottom turn').map(e => e[1].name).join('+') || (r.state === 'wipe' ? r.why : 'nothing'); C[m] = (C[m] || 0) + 1; n++; }
  console.log(kind.padEnd(6), JSON.stringify(C)); }
