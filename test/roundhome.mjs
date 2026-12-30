// Too far out on the shoulder: one pick of Cutback takes you all the way back to the foam, off it, and down the line again.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
let bad = 0; const ok = (what, yes, more) => { console.log(yes ? 'ok  ' : 'FAIL', what, more); if (!yes) bad++; }, seeded = k => { let s = k * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; }, D = 1 / 90, mid = a => a.sort((x, y) => x - y)[a.length >> 1], none = { x: 0, y: 0, act: false };
for (const spot of ['trestles', 'jbay', 'uluwatu', 'point', 'pipeline', 'supertubos']) {
  let n = 0, round = 0, fell = 0, early = 0, links = 0, linked = 0; const top = [], at = [], v = [], time = [];
  for (let k = 1; k <= 60; k++) for (const how of ['wait', 'steer', 'link']) {
    const q = seeded(k), w = new Wave(SPOTS[spot], q); if (w.shutAt < Infinity) continue; let got = 0; const r = new Ride(w, (e, d) => { if (e === 'move' && d.name === 'Roundhouse cutback') got = 1; }), b = new Bot(q);
    for (let i = 0; i < 3600 && !(r.state === 'ride' && r.rideT > 1.5 && r.s / w.H > 2.4 && !r.tubed && !r.call); i++) { r.step(D, r.state === 'ride' ? { ...none, y: 1 } : { ...b.input(r), sign: false }); if (['wipe', 'out'].includes(r.state)) break; }
    if (r.state !== 'ride' || r.s / w.H < 2.4) continue; got = 0; let hi = 0, t = 0; r.step(D, { ...none, call: 'cut' });
    for (; t < 7 && r.call; t += D) { r.step(D, how === 'steer' && r.call.home === 1 && w.sn(r.s) < 1.2 ? { ...none, x: -1 } : none); if (r.call?.home > 1) hi = Math.max(hi, r.u); }
    if (how === 'steer') { if (got || r.state === 'ride' && Math.abs(r.head) < 1) early++; else bad++; continue; }
    if (how === 'link') { for (let i = 0; i < 10; i++) r.step(D, none); links++; r.step(D, { ...none, call: 'lip' }); for (let i = 0; i < 450 && r.state === 'ride' && r.call; i++) r.step(D, none); for (let i = 0; i < 45 && r.state === 'ride'; i++) r.step(D, none); if (r.state !== 'wipe') linked++; continue; }      // the next move, picked at once
    n++; top.push(hi); time.push(t); for (let i = 0; i < 90 && r.state === 'ride'; i++) r.step(D, { ...none, y: 1 }); if (r.state === 'ride') { at.push(w.sn(r.s)); v.push(r.v); } for (let i = 0; i < 135 && r.state === 'ride'; i++) r.step(D, { ...none, y: 1 }); round += got; if (r.state === 'wipe') fell++;
  }
  const s = mid(at); ok(spot, n > 5 && round >= n * .85 && fell <= n * .05 && linked >= links * .9 && s > -.7 && s < 1.8 && mid(v) > 9, `${round} of ${n} came round, ${fell} fell, ${mid(time).toFixed(1)} s, ${(mid(top) * 100).toFixed(0)}% up at the foam, a second later ${s.toFixed(1)} from the curl at ${(mid(v) * 3.6).toFixed(0)} km/h, sent back early ${early}, next move at once ${linked} of ${links}`);
}
process.exit(bad ? 1 : 0);
