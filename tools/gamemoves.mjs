// How the game itself surfs each maneuver: rides many waves without pictures and keeps the motion, 90 times a second, to hold real footage against.
import { Wave, SPOTS } from '../docs/js/wave.js'; import { Bot, Ride } from '../docs/js/ride.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, DEG = 180 / Math.PI; export const dt = 1 / 90;
// Turns out onto the shoulder and back: the bot does these too seldom
const cutter = () => { let k = 0; return r => { const sn = r.s / r.wave.H; if (r.state === 'paddle') return { x: 0, y: 0, act: r.s < 7 }; if (!k && sn > 2.9 && r.u > .6) k = 1; if (k === 1 && (r.head < -2.1 || sn < 1.3)) k = 2; if (k === 2 && r.head > .2) k = 0; return k === 1 ? { x: 1, y: 0, act: true } : k === 2 ? { x: -1, y: 0, act: false } : { x: 0, y: 1, act: r.course < 0 }; }; };
// Straight up, as on a picture; the game's own u runs along the curved face. 1 is the top of the wave
export const height = r => { let top = 0; for (let u = .5; u <= 1; u += .1) top = Math.max(top, r.point(r.s, u)[1]); return r.pos[1] / top; };
export const folder = n => ({ 'Cover-up': 'barrel', 'Deep barrel': 'barrel', Barrel: 'barrel', Floater: 'floater', 'Perfect take-off': '' })[n] ?? (/alley/i.test(n) ? 'alley-oop' : /flip/i.test(n) ? 'backflip' : /rev|360|540|spin/i.test(n) && !/^(Snap|Carving)/.test(n) ? 'air-reverse' : / air|^Air|Superman/i.test(n) ? 'air' : n.toLowerCase().replace(/^roundhouse cutback$/, 'roundhouse').replace(/ /g, '-'));

// { snap: [ [{ t, head, high, low }, …], … ], … }   head in degrees: 0 along the wave, up is +, down is −, −180 back at the foam. high: 0 foot of the wave, 1 the lip. low: 0 tall, 1 crouched
export function gameMoves(waves = 30) {
  const got = {}, keep = (name, l) => { const f = folder(name); if (f && l.length > 9) (got[f] ||= []).push(l.map((p, i) => ({ ...p, t: i * dt }))); };
  for (const id of ['reef', 'point']) for (let k = 1; k <= waves; k++) {
    const R = rng(k * 7919 + 3), b = new Bot(R), hands = k % 3 === 1 ? cutter() : r => b.input(r), asks = k % 3 === 2, log = []; let name = '', from = 0, tube = 0, round = 0;
    const r = new Ride(new Wave(SPOTS[id], R), (e, d) => { if (e === 'move') name = d.name; }), judge = r.judgeArc, note = () => log.push({ head: r.head * DEG, high: height(r), low: Math.min(1, r.crouch) });
    r.judgeArc = function (a) { name = ''; judge.call(this, a); const n = Math.round(a.t / dt) + 1; if (name === 'Cutback') round = log.length - n; if (name === 'Re-entry' && Math.abs(a.swing) * DEG > 200) name = '';      // the game calls a roundhouse that starts at the lip a re-entry
      if (name) keep(name, log.slice(name === 'Roundhouse cutback' ? round : -n)); };      // a roundhouse is the cutback and the turn back up
    for (let i = 0; i < 9000 && !['wipe', 'out'].includes(r.state); i++) {
      const was = r.state, inside = r.tubed, call = asks && was === 'ride' && !inside && i % 180 === 0 ? { x: 0, y: 0, act: false, call: ['snap', 'lip', 'carve'][Math.floor(R() * 3)] } : null; name = '';
      r.step(dt, r.call ? { x: 0, y: 0, act: false } : call || hands(r));
      if (was !== r.state) { if (['air', 'float'].includes(was) && name) keep(name, log.slice(from)); from = log.length; }      // before this step is noted: landing sets the heading anew
      if (inside && !r.tubed && name) keep(name, log.slice(tube)); if (!inside && r.tubed) tube = log.length;
      note();
    }
  } return got;
}
