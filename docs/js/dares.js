// Bonus tricks: a gold sign standing on the lip asks for one move at one place. Done right there it pays extra, dead on it pays double,
// and every one in a row is worth more than the last. Nothing is lost by riding past, only the row begins again.
import { moveOf } from './section.js';
const MOVES = { steep: ['snap', 'lip', 'lay', 'air'], bowl: ['air', 'lip', 'snap', 'lay'], wall: ['lip', 'carve', 'spin'], fat: ['cut'], race: ['float'] }, HOLLOW = ['barrel', 'slab', 'cup'], TUBE = ['arms', 'both', 'free', 'rail'];
// Seconds from choosing a move until it hits the lip (measured in test/dares.mjs). The field on the ring lights up when it is time to choose.
export const LEAD = { snap: .66, lip: .6, lay: .6, air: .5, carve: .85, spin: .95, cut: .6, float: .4 };
export const DEAD = 2.6, NEAR = 7.5, PAYS = [500, 1000];
export function placeDares(wave) {
  const P = wave.spot.peel, taken = wave.taken ||= [], out = [], x1 = Math.min(wave.end, wave.shutAt) - 1.8 * P; let seed = Math.abs(Math.sin(wave.keys.reduce((a, k) => a + k[0] * (k[1] + 1), 0))) || .5; const rand = () => (seed = seed * 9301.7 % 1), used = {};
  let next = wave.keys[0][0] + 3.6 * P; for (let x = next; x < x1; x += 1) {
    if (x < next) continue; const kind = wave.kind(x), tube = HOLLOW.includes(kind); if (!tube && wave.kind(x - .35 * P) !== kind || wave.kind(x + 5) !== kind || taken.some(t => Math.abs(t - x) < 1.1 * P)) continue;
    let to = x; if (tube) { while (to < x1 && to < x + 4 * P && HOLLOW.includes(wave.kind(to + 2))) to += 2; if (to - x < 2 * P) { next = to + 1; continue; } }      // in a barrel it counts for as long as the wave is hollow
    const L = tube ? TUBE : MOVES[kind]; if (!L) continue;
    const move = L.map(m => [m, (used[m] || 0) + rand() * .9]).sort((a, b) => a[1] - b[1])[0][0]; used[move] = (used[move] || 0) + 1;
    out.push({ kind: 'dare', x, to, move, tube, u: .97, hit: 0 }); if (!tube) taken.push(x); next = to + (tube ? 1.2 : 4.8 + rand() * 2) * P;
  }
  return out;
}
export class Dares {
  constructor(ride, say = () => {}) { this.r = ride; this.say = say; this.list = null; this.row = 0; this.won = 0; this.cash = 0; }
  get met() { return this.list ? this.list.filter(d => d.hit || d.past).length : 0; }
  update() {
    const r = this.r, x = r.wave.broke + r.s; if (!this.list) { if (r.state !== 'ride') return; this.list = placeDares(r.wave); }
    r.dare = null; for (const d of this.list) { if (d.hit || d.past) continue; if (d.to < x - NEAR - 9) { d.past = true; this.row = 0; } else if (!r.dare && d.to > x - 2) r.dare = d; }
  }
  // A move has been judged: was it the one that was asked for, and how close to the sign?
  event(kind, e) {
    if (kind === 'wipe') this.row = 0; if (kind !== 'move' || !this.list) return null; const m = e.trick || moveOf(e.name), [a, b] = e.span || [0, 0]; if (!m) return null;
    for (const d of this.list) {
      if (d.hit || d.past || d.move !== m && !(d.move === 'carve' && m === 'spin')) continue; const off = Math.max(0, a - d.to, d.x - b); if (off > NEAR) continue;
      const dead = d.tube ? e.held > 1.4 : off < DEAD; d.hit = dead ? 2 : 1; this.row++; this.won++; const pay = PAYS[dead ? 1 : 0] * Math.min(this.row, 5); this.cash += pay; this.r.cash += pay; const o = { pay, dead, row: this.row, d }; this.say(o); return o;
    }
    return null;
  }
}
