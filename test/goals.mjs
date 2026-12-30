// Five goals per spot: each must be possible there at normal settings, and none may come by itself every time. [spot]
import { Wave, SPOTS, going } from '../docs/js/wave.js'; import { Ride, Bot, SIGNS } from '../docs/js/ride.js'; import { away } from '../docs/js/things.js'; import { LESSONS, GOALS, Coach, Goal } from '../docs/js/lessons.js';
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647, dt = 1 / 90, only = process.argv[2], N = 24; let bad = 0;
const soon = r => (r.wave.shutAt - r.wave.broke) / Math.max(2, r.wave.peel) < 3;
// Ways to play. Nobody here is better than a person: each does one thing and otherwise surfs like the demo surfer
const WAYS = {
  bot: () => (r, i) => i,
  early: () => (r, i) => r.state === 'paddle' ? { ...i, act: r.s < 6.9 } : i,
  hand: () => (r, i) => r.tubed && !soon(r) && r.tubeT < 4 ? { x: 0, y: 0, act: r.tubeT > .4 } : i,
  deep: () => (r, i) => r.tubed && !soon(r) && r.tubeT < 4 ? { x: 0, y: r.wave.sn(r.s) > -2.5 ? -1 : 0, act: false } : i,
  stall: () => (r, i) => { const sn = r.wave.sn(r.s), a = r.wave.hollowS(r.s + r.wave.H * 2.5); return r.state === 'ride' && !r.tubed && !soon(r) && a > .6 && sn > .1 && sn < 5 ? { x: 0, y: -1, act: false } : r.tubed && !soon(r) && r.tubeT < 3.4 ? { x: 0, y: 0, act: r.tubeT > .4 } : i; },
  twice: () => { let was = 0; return (r, i) => { if (soon(r)) return i; if (r.tubed) { was = 1; return r.inside > 1 ? { x: 0, y: r.tubeT > 1 ? 1 : 0, act: false } : { x: 0, y: r.tubeT > 1 ? 1 : 0, act: false }; } return was && r.state === 'ride' && r.clear > .12 && r.clear < 3 && r.wave.hollowS(r.s) > .6 ? { x: 0, y: -1, act: false } : i; }; },
  // the challenges on the wave: ask in time for the next thing that floats there
  meet: kind => (r, i, gs) => { const t = gs.flatMap(g => g.things || []).find(t => t.kind === kind && !t.hit && away(t, r) > -4), d = t ? away(t, r) / r.wave.spot.peel : 9; if (r.state !== 'ride' || r.tubed || soon(r) || d > 3) return i;
    const [from, call] = { photo: [1.3, r.vMax > 0 && kind === 'photo' && gs.some(g => g.c.only) ? 'air' : 'lip'], spray: [1.2, 'snap'], buoy: [1.9, 'air'] }[kind]; if (!r.call && d < from && d > from - .5) return { x: 0, y: 0, act: false, call }; return r.call ? { x: 0, y: 0, act: false } : { x: 0, y: r.s / r.wave.H < 1.6 ? 1 : 0, act: false }; },
  photo: () => WAYS.meet('photo'), spray: () => WAYS.meet('spray'), buoy: () => WAYS.meet('buoy'),
  grabs: () => { const f = WAYS.meet('photo'); return (r, i, gs) => r.state === 'air' ? { x: 0, y: 0, act: r.stateT > .1, hold: true } : f(r, i, gs); },
  word: () => (r, i, gs) => { const t = gs.flatMap(g => g.things || []).find(t => t.kind === 'word' && !t.hit && away(t, r) > -1); if (!t || r.state !== 'ride' || r.tubed || soon(r)) return i; const d = away(t, r), to = Math.max(-.7, Math.min(.7, Math.atan2((t.u - r.u) * r.metric, Math.max(2, d * .7)))); return { x: Math.max(-1, Math.min(1, (r.head - to) * 3)), y: d > 14 || r.v < 8 ? 1 : 0, act: false }; },
  smash: () => (r, i) => r.ending && !r.call ? { x: 0, y: 0, act: false, call: 'lip' } : r.ending ? { x: 0, y: 0, act: false } : i,
  trio: () => (r, i) => { if (r.state !== 'ride' || r.tubed || soon(r)) return i; const had = k => r.line?.names.some(m => k.test(m)); if (r.call) return { x: 0, y: 0, act: false }; const sn = r.wave.sn(r.s); return !had(/Floater/) ? { x: 0, y: sn > 1.5 ? -.4 : 0, act: false, call: 'float' } : !had(/utback/) && sn > .9 ? { x: 0, y: 0, act: false, call: 'cut' } : { x: 0, y: 1, act: false, call: 'lip' }; },
  pump: () => (r, i) => r.state === 'ride' && !r.tubed && r.wave.sn(r.s) < 4 ? { x: 0, y: 1, act: false } : i,
};
for (const id in GOALS) if (!only || only === id) { const G = GOALS[id]; if (G.length !== 5) { bad++; console.log('FAIL five goals', id); } const won = G.map(() => ({})), signs = Object.keys(SIGNS);
  const sides = SPOTS[id].other ? ['left', 'right'] : [''], play = (who, mk, k) => { const side = sides[k % sides.length], w = new Wave(side ? going(SPOTS[id], side === 'right') : SPOTS[id], rng(k * 7919)), r = new Ride(w), gs = G.map(c => new Goal(c)), f = mk(k); r.sign = signs[k % 4]; r.emit = (a, e) => { gs.forEach(g => g.event(a, e)); f.event?.(a, e); };
    for (let q = 0; q < 9500; q++) { r.step(dt, f(r, gs)); if (!Number.isFinite(r.s + r.u + r.v)) throw Error('NaN'); gs.forEach(g => g.update(r, dt)); if (['wipe', 'out'].includes(r.state)) break; } gs.forEach((g, i) => { won[i][who] = (won[i][who] || 0) + g.done; won[i].best = Math.max(won[i].best || 0, g.best); }); };
  for (const w in WAYS) if (w !== 'meet') for (let k = 1; k <= N; k++) play(w, k => { const b = new Bot(rng(k * 31)), f = WAYS[w](); return (r, gs) => f(r, b.input(r), gs); }, k);
  for (const l of LESSONS.filter(l => G.some(g => g.learn === l.id))) for (let k = 1; k <= 12; k++) play('lesson ' + l.id, () => { const co = new Coach(l); return Object.assign(r => { co.update(r, dt); const i = co.input(r); if (l.id === 'grab' && r.state === 'air' && i.hold !== undefined | i.act) i.call = r.stateT < .14 ? ['snap', 'lip', 'carve'][r.moves.length % 3] : ''; return i; }, { event: (a, e) => co.event(a, e) }); }, k);
  G.forEach((g, i) => { const { best, ...w } = won[i], top = Object.entries(w).map(([k, v]) => [k, v / (k.startsWith('lesson') ? 12 : N)]).sort((a, b) => b[1] - a[1]), ok = top[0][1] >= .08; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', id.padEnd(10), g.text.padEnd(48), `best ${best.toFixed(1)} `, top.slice(0, 3).filter(e => e[1]).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ')); }); }
const ids = Object.values(GOALS).flat().map(g => g.id); if (new Set(ids).size !== ids.length) { bad++; console.log('FAIL two goals share a name'); } if (Object.keys(SPOTS).some(s => !GOALS[s]) && !only) { bad++; console.log('FAIL a spot without goals'); }
process.exit(bad ? 1 : 0);
