// A roundhouse that starts at the lip is a roundhouse, not a re-entry; short turns at the lip keep their names.
import assert from 'node:assert/strict'; import { Wave, SPOTS } from '../docs/js/wave.js'; import { Bot, Ride } from '../docs/js/ride.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, D = 180 / Math.PI, n = {}, wrong = []; let far = 0, home = 0;
for (const id of ['reef', 'point', 'trestles', 'jbay']) for (let k = 1; k <= 25; k++) {
  const R = rng(k * 7919 + 3), b = new Bot(R), r = new Ride(new Wave(SPOTS[id], R), (e, d) => { if (e === 'move') { n[d.name] = (n[d.name] || 0) + 1; got.push(d.name); } }), judge = r.judgeArc; let got = [], open = 0;
  r.judgeArc = function (a) { got = []; judge.call(this, a); const to = this.head * D; if (a.dir < 0 && a.from * D > 22 && a.hi > .8 && to < -190 && !this.tubed && this.state === 'ride') { far++; open = 1; if (/Re-entry|Snap|Layback|Top turn/.test(got)) wrong.push(`${id} ${k}: ${got} at ${to.toFixed(0)}`); } else if (a.dir > 0 && open) { open = 0; if (got.includes('Roundhouse cutback')) home++; } };
  for (let i = 0; i < 9000 && !['wipe', 'out'].includes(r.state); i++) r.step(1 / 90, b.input(r));
}
assert.ok(far > 5, 'the bot draws some'); assert.deepEqual(wrong, []); assert.ok(home / far > .8, `${home} of ${far} came round`); assert.ok(n['Re-entry'] && n.Snap); console.log(`roundhouses from the lip: ${far}, called so ${home}`, n);
