// The seven comments, measured. A sloppy player: reacts late, stalls too long, goes for turns while deep. [gamedir]
import path from 'path'; const dir = path.resolve(process.argv[2] || 'game');
const { Wave, SPOTS } = await import(dir + '/js/wave.js'), { Ride, Bot } = await import(dir + '/js/ride.js');
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, dt = 1 / 90;
const o = { rides: 0, secs: 0, exits: 0, floatSoon: 0, moves: 0, doomed: 0, wipes: {}, round: 0, vEnd: 0, v1: 0, dip: 0, score: 0, out: 0 }, names = {}, calls = { snap: 0, lip: 0, carve: 0 };
for (const id of ['reef', 'point']) for (let k = 1; k <= 60; k++) {
  const R = rng(k * 7919 + 3), w = new Wave(SPOTS[id], R), b = new Bot(R), lag = [], deep = k % 3 === 0; let now = 0, lastExit = -9, lastBig = -9, was = false, rh = null;
  const r = new Ride(w, (e, d) => { if (e === 'move') { names[d.name] = (names[d.name] || 0) + 1; if (/Snap|lip|Re-entry|Layback|Top turn|utback|Carve/.test(d.name)) { o.moves++; lastBig = now; } if (d.name === 'Roundhouse cutback') rh = { t: now, v: r.v, min: 99 }; } if (e === 'float' && now - lastExit < 2) o.floatSoon++; if (e === 'wipe') { o.wipes[d.why] = (o.wipes[d.why] || 0) + 1; if (now - lastBig < 2.5) o.doomed++; } });
  for (let i = 0; i < 90 * 100 && !['wipe', 'out'].includes(r.state); i++) { now = i * dt; let q = b.input(r); if (process.argv[3] && r.state === 'ride' && !r.tubed && i % 90 === 0 && !(r.call) && r.wave.hollowS(r.s + 6) < .6) { q = { x: 0, y: 0, act: false, call: ['snap', 'lip', 'carve'][Math.floor(R() * 3)] }; calls[q.call]++; } if (r.state === 'ride' && !r.tubed) { if (deep && r.rideT % 14 > 9) q = { ...q, y: -1 }; if (now - lastExit < 1.5) q = { x: -.35, y: 0, act: false }; } if (r.call) q = { x: 0, y: 0, act: false }; lag.push(q); const u = lag.length > 13 ? lag.shift() : q; r.step(dt, r.state === 'paddle' ? q : u); if (was && !r.tubed && r.state === 'ride') { o.exits++; lastExit = now; } was = r.tubed;
    if (rh) { rh.min = Math.min(rh.min, r.v); if (now - rh.t >= 1) { o.round++; o.vEnd += rh.v; o.v1 += r.v; o.dip += rh.min; rh = null; } } }
  o.rides++; o.secs += r.rideT; o.score += r.score; o.out += r.state === 'out'; }
console.log(`rides ${o.rides}, avg ${(o.secs / o.rides).toFixed(1)} s, finished ${o.out}, score ${(o.score / o.rides).toFixed(1)}
barrel exits ${o.exits}, floater within 2 s: ${o.floatSoon}
top turns/cutbacks ${o.moves}, fell within 2.5 s after scoring one: ${o.doomed}   ${JSON.stringify(o.wipes)}
roundhouses ${o.round}: speed at the end ${(o.vEnd / o.round).toFixed(1)}, one second later ${(o.v1 / o.round).toFixed(1)}, slowest ${(o.dip / o.round).toFixed(1)}`); console.log(JSON.stringify(names));

if (process.argv[3]) console.log('asked for', JSON.stringify(calls));
