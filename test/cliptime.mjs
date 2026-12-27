const { Wave, SPOTS } = await import('../docs/js/wave.js'), { Ride } = await import('../docs/js/ride.js'), { LESSONS, Coach, setUp } = await import('../docs/js/lessons.js');
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
for (const l of LESSONS) for (const seed of [3, 14, 25]) { const t0 = performance.now(), log = []; let k = 0;
  const w = new Wave(SPOTS[l.spot || 'point'], rng(seed)); if (l.sections) w.sections = l.sections; const c = new Coach(l); const r = new Ride(w, (a, e) => { c.event(a, e); if (['move', 'takeoff', 'wipe'].includes(a) || a === 'pump' && e.good) log.push(`${(k / 90).toFixed(1)}:${a} ${e?.name || e?.label || ''}`); });
  if (!l.paddle) { while (r.state === 'paddle' || r.state === 'popup') r.step(1 / 90, { x: 0, y: 0, act: r.s < 7 }); setUp(r, l); } let i = -1, won = 0;
  for (; k < 90 * 40 && !won && !['wipe', 'out'].includes(r.state); k++) { if (c.i !== i) { i = c.i; log.push(`${(k / 90).toFixed(1)}:STEP${i}`); } r.step(1 / 90, c.input(r)); if (c.update(r, 1 / 90) === true) won = k / 90; }
  console.log(l.id, seed, 'won', won && won.toFixed(1), r.state, (performance.now() - t0).toFixed(0) + 'ms', log.join(' ')); }
