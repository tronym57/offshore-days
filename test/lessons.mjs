// The "show me" rider must land every lesson; the goals of the spots are checked by goals.mjs.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js'; import { LESSONS, Coach } from '../docs/js/lessons.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, dt = 1 / 90, only = process.argv[2];
export const spotFor = l => ({ ...SPOTS[l.spot || 'point'], sections: l.sections, patience: l.patience ?? 1.4 });
for (const l of LESSONS) if (!only || only === l.id) { let wins = 0, time = 0, first = [], falls = {}, moves = {}, reach = {};
  for (let k = 1; k <= 8; k++) { const c = new Coach(l); let t = 0, got = 0, r; while (t < 60) { r = new Ride(new Wave(spotFor(l), rng(k * 7919 + t * 90 | 0))); r.emit = (a, e) => { if (a === 'move') moves[e.name] = (moves[e.name] || 0) + 1; if (e.why || e.how) falls[e.why || e.how] = (falls[e.why || e.how] || 0) + 1; c.event(a, e); }; c.go(0);
      while (t < 60 && !['wipe', 'out'].includes(r.state) && !(l.paddle && r.state === 'ride' && r.stateT > 2)) { r.step(dt, c.input(r)); reach[c.i] = (reach[c.i] || 0) + dt; if (c.update(r, dt)) { if (!got++) first.push(t); wins++; } t += dt; } } time += t; }
  console.log(wins ? 'ok  ' : 'FAIL', l.id.padEnd(9), 'wins/min', (wins / time * 60).toFixed(1), 'first', (first.reduce((a, b) => a + b, 0) / first.length || 0).toFixed(1) + 's', 'riders', first.length + '/8', JSON.stringify(falls), wins && !only ? '' : JSON.stringify(moves) + JSON.stringify(reach)); }
