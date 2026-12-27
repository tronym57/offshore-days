// Press Space for half of each pump cycle, starting at every phase: where does it pay?
const { Wave, SPOTS } = await import('../docs/js/wave.js'), { Ride } = await import(process.argv[2] || '../docs/js/ride.js');
const run = (id, f) => { let v = 0, c = 0, d = 0, w = 0; for (let i = 1; i <= 6; i++) { let s = i * 7919; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, r = new Ride(new Wave(SPOTS[id], rnd)); r.emit = () => {};
  let k = 0; while (!['wipe', 'out'].includes(r.state) && k++ < 1500) { r.step(1 / 90, r.state === 'paddle' ? { x: 0, y: 0, act: r.s < 7 } : f(r)); if (r.state === 'ride' && !r.tubed && r.t > 6) { v += r.v; w += r.s; d += r.drive; c++; } } } return [v / c, d / c, w / c]; };
for (const id of ['reef', 'point']) { const show = (n, a) => console.log(id, n.padEnd(12), 'v', a[0].toFixed(2), 'drive', a[1].toFixed(2), 'ahead', a[2].toFixed(1));
  show('none', run(id, () => ({ x: 0, y: 0, act: false }))); show('hold up', run(id, () => ({ x: 0, y: 1, act: false })));
  show('on drop', run(id, r => ({ x: 0, y: 1, act: r.course < 0 }))); show('on climb', run(id, r => ({ x: 0, y: 1, act: r.course > 0 })));
  console.log('   by phase ', [0, 1, 2, 3, 4, 5, 6, 7].map(p => run(id, r => ({ x: 0, y: 1, act: Math.sin(r.weave + p * Math.PI / 4) < 0 }))[0].toFixed(2)).join(' ')); }
