// Does the falling lip ever pass through the surfer without a wipeout? Many barrels, steered in different ways. [n]
import { Wave, SPOTS, lipAt } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, dt = 1 / 90, N = +process.argv[2] || 25;
const hands = { bot: (r, i) => i, still: () => ({ x: 0, y: 0 }), up: () => ({ x: -1, y: 0 }), down: () => ({ x: 1, y: 0 }), stall: () => ({ x: 0, y: -1 }), pump: () => ({ x: 0, y: 1 }), downPump: () => ({ x: .8, y: 1 }) };
// distance from the body (a line from the board to the head, crouched) to the sheet of the lip, in metres, and whether the body is on the open side
export const gap = r => { const w = r.wave, H = w.H, sn = r.s / H, h = w.hollowS(r.s), k = H * w.size(w.broke + r.s), P = r.pos, n = r.normal; let best = 9; const tall = r.crouch > .5 ? 1.05 : 1.35;
  for (const f of [.35, .7, 1]) { const z = P[0] + n[0] * tall * f, y = P[1] + n[1] * tall * f; for (let a = .1; a <= 1.001; a += .05) { const q = lipAt(sn, a, h); best = Math.min(best, Math.hypot(q[0] * H - z, q[1] * k - y)); } } return best; };
for (const id of ['reef', 'pipeline', 'teahupoo', 'supertubos', 'graviere', 'jbay', 'point']) for (const n in hands) { let tubes = 0, hit = 0, ok = 0, wiped = 0; const how = {};
  for (let k = 1; k <= N; k++) { const w = new Wave(SPOTS[id], rng(k * 7919 + 3)), b = new Bot(rng(k * 31 + 5)); let end = ''; const r = new Ride(w, (e, d) => { if (e === 'wipe') end = 'fell ' + d.why; if (e === 'out') end = d.how; }); let was = false, touch = 0, at = '';
    for (let i = 0; i < 90 * 60 && !['wipe', 'out'].includes(r.state); i++) { let q = b.input(r); if (r.tubed) q = { act: false, ...hands[n](r, q) }; const st = r.tubed; r.step(dt, q); if (st && !r.tubed || r.tubed) { const g = gap(r); if (g < .22 && r.state !== 'wipe') { touch += dt; at = `sn${(r.s / w.H).toFixed(1)} u${r.u.toFixed(2)}`; } }
      if (r.tubed && !was) { tubes++; touch = 0; } if (was && !r.tubed) { if (r.state === 'wipe') wiped++; else if (touch > .04) { hit++; how[(r.state === 'out' ? end : 'rode on') + ' ' + at] = 1; } else ok++; } was = r.tubed; } }
  console.log(id.padEnd(9), n.padEnd(9), `barrels ${tubes} fell ${wiped} clean ${ok} THROUGH THE LIP ${hit}`, Object.keys(how).slice(0, 3).join(' | ')); }
