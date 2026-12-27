// What happens to the board at the lip? Many clumsy players run at it in different ways; every frame is checked.
globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }) };
import * as THREE from '../docs/vendor/three.min.js'; import { Wave, SPOTS } from '../docs/js/wave.js'; import { Ride, Bot } from '../docs/js/ride.js'; import { makeRider } from '../docs/js/rider.js';
const dt = 1 / 90, rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, U = new THREE.Vector3(), F = new THREE.Vector3();
// how a player runs at the lip: [name, input while climbing, input from lipU on]
const players = [['holds up', -.9, () => ({ x: -1 })], ['lets go', -.9, () => ({ x: 0 })], ['turns down', -.9, () => ({ x: 1 })], ['turns down, taps', -.9, (t) => ({ x: 1, act: t < .15 })], ['late turn', -.9, t => ({ x: t < .25 ? -1 : 1 })], ['springs', -.9, () => ({ x: 0, act: false }), true], ['springs and turns', -.9, () => ({ x: 1, act: false }), true], ['pumps', -.4, () => ({ x: 0, y: 1 })]];
const tot = {};
for (const spot of process.env.SPOT ? [process.env.SPOT] : ['reef', 'point']) for (const [name, up, lip, coil] of players) {
  const o = tot[name + ' / ' + spot] = { tries: 0, air: 0, float: 0, wipe: 0, deckDown: 0, snap: 0, stuck: 0, ease: 0 };
  for (let k = 1; k <= 10; k++) { const w = new Wave(SPOTS[spot], rng(k * 7919)), r = new Ride(w, () => {}), b = new Bot(rng(k * 31)), rd = makeRider(k & 1 ? 'maya' : 'noa', false);
    while (r.state === 'paddle' || r.state === 'popup') r.step(dt, b.input(r)); let phase = 'down', t = 0, on = 0, top = 0, pu = null, pf = null, runs = 0, base = null, hit = {};
    for (let n = 0; n < 90 * 40 && !['wipe', 'out'].includes(r.state); n++) {
      let i = { x: 0, y: 0, act: false }; const u = r.u, sn = r.s / w.H;
      if (phase === 'down') { i.x = r.head > -.9 ? .9 : 0; if (u < .22) phase = 'up'; } else if (phase === 'up') { i.x = r.head < .95 ? up : 0; i.act = !!coil; if (u > .8) { phase = 'lip'; t = 0; o.tries++; hit = {}; } if (r.turn < -1 && u > .5) phase = 'up'; } else if (phase === 'lip') { i = { x: 0, y: 0, act: false, ...lip(t) }; t += dt; if (t > 1.8 || r.u < .5 && r.state === 'ride') phase = r.u > .3 ? 'down' : 'up'; }
      if (phase !== 'lip' && r.tubed) i = b.input(r);
      r.step(dt, i); rd.update(r, dt); const q = rd.board?.quaternion || rd.group.children.find(c => c.type === 'Group')?.quaternion; if (rd.N) U.copy(rd.N), F.copy(rd.F);
      if (phase === 'lip' && r.state !== 'wipe') { if (!hit[r.state]) { hit[r.state] = 1; if (r.state in o) o[r.state]++; } const ny = r.normal[1]; if (r.state === 'ride' && ny < .05 && !hit.dd) { hit.dd = 1; o.deckDown++; }
        if (pu) { const a = Math.max(U.angleTo(pu), F.angleTo(pf)) / dt; if (a > 9.5 && !hit.sn) { hit.sn = 1; o.snap++; } o.ease = Math.max(o.ease, a); } }
      if (r.state === 'wipe' && phase === 'lip') o.wipe++;
      pu = U.clone(); pf = F.clone(); } }
}
for (const [n, o] of Object.entries(tot)) console.log(n.padEnd(26), `tries ${String(o.tries).padStart(3)}  air ${o.air}  floater ${o.float}  wipe ${o.wipe}  deck past vertical ${o.deckDown}  jerks ${o.snap}  fastest ${o.ease.toFixed(0)} rad/s`);
