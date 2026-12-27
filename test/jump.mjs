// Sudden shoves: frames where the surfer is thrown along the wave (acceleration of s) or across it (pos jumps). spot [waves]
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, dt = 1 / 90, N = +process.argv[3] || 60;
for (const id of (process.argv[2] || Object.keys(SPOTS).join()).split(',')) { const big = [], sum = {}; let rides = 0;
  for (let k = 1; k <= N; k++) { const w = new Wave(SPOTS[id], rng(k * 7919 + 3)), b = new Bot(rng(k * 31 + 5)), rnd = rng(k * 77 + 1); const r = new Ride(w); let q = { x: 0, y: 0, act: false }, t = 0, ps = r.s, vs = null, pp = r.pos, pst = r.state, bot = true, hist = [], pt = false; rides++;
    for (let i = 0; i < 90 * 60 && !['wipe', 'out'].includes(r.state); i++) { t -= dt; if (t < 0) { t = .3 + rnd() * .8; q = { x: [-1, -.6, 0, 0, .7, 1][Math.floor(rnd() * 6)], y: [1, 0, -1][Math.floor(rnd() * 3)], act: rnd() < .4 }; bot = rnd() < .5; }
      r.step(dt, bot || r.state !== 'ride' ? b.input(r) : q); const v = (r.s - ps) / dt; hist.push(v); if (hist.length > 23) hist.shift(); const dv = v - hist[0], mv = Math.hypot(r.pos[0] - pp[0], r.pos[1] - pp[1]) / dt;
      if (['ride', 'float'].includes(r.state) && r.stateT > .35) { const why = Math.abs(dv) > 5.5 ? (dv < 0 ? 'thrown back' : 'thrown ahead') : mv > 26 ? 'jump' : ''; if (why && t !== pt) { const key = `${why} ${w.closing ? 'closing ' : ''}${pt !== r.tubed ? 'tube-change ' : r.tubed ? 'tube ' : ''}${w.kind(w.broke + 2)}`; sum[key] = (sum[key] || 0) + 1; if (big.length < 4) big.push(`${key}: dv ${dv.toFixed(1)} mv ${mv.toFixed(0)} s/H ${(r.s / w.H).toFixed(2)} u ${r.u.toFixed(2)} v ${r.v.toFixed(1)} peel ${w.peel.toFixed(1)}`); } }
      ps = r.s; pp = r.pos; pt = r.tubed; } }
  console.log(id, rides, JSON.stringify(sum), '\n   ', big.join('\n    ')); }
