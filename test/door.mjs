// When a wave closes out: does steering for the beach after the warning get you out, also from inside the barrel? And does doing nothing not?
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const old = process.argv[2] === 'old';
for (const plan of ['beach', 'nothing']) for (const spot of ['pipeline', 'teahupoo', 'supertubos', 'graviere', 'jbay']) {
  const out = { tube: {}, open: {} };
  for (let k = 1; k <= 160; k++) {
    let s = k * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, w = new Wave(SPOTS[spot], rnd); if (w.shutAt === Infinity) continue;
    let end = '', door = false; const r = new Ride(w, (n, e) => { if (n === 'wipe') end = e.why; if (n === 'out') end = 'OUT ' + e.how; if (n === 'move' && e.name === 'Doggy door') door = true; }), b = new Bot(rnd); let warned = -1, where = '';
    for (let i = 0; i < 90 * 60 && !end; i++) {
      const left = (w.shutAt - w.broke) / w.spot.peel; if (r.state === 'ride' && left < (r.tubed ? 2.8 : 2) && warned < 0) { warned = 0; where = r.tubed ? 'tube' : 'open'; } if (warned >= 0) warned += 1 / 90;
      let q = b.input(r); if (warned >= 0 && r.state === 'ride') { if (plan === 'nothing') q = { x: 0, y: 0, act: false }; else if (warned > .6) q = { x: r.tubed && r.s / w.H < -.8 ? 0 : 1, y: 1, act: false }; } r.step(1 / 90, q);
    }
    if (where) { const n = door ? 'DOOR' : end || 'riding'; out[where][n] = (out[where][n] || 0) + 1; }
  }
  console.log(plan, spot, JSON.stringify(out));
}
