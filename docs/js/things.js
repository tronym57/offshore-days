// What floats on the wave for a challenge: where it is, and when it counts as done. Pictures of it are made in props.js.
// x: metres along the wave. u: height on the wall. hit: done. Everything waits for you; nothing gets in your way.
const HOLLOW = ['barrel', 'slab', 'cup'], OPEN = ['steep', 'bowl', 'wall'];
const TURNS = /Snap|Re-entry|Layback|Top turn|Carve|utback|Carving/;
export const KINDS = {
  tube: { on: HOLLOW, n: 2, gap: 2.4, inside: 1.1, u: .5 },      // a photographer, on the face where an upright phone sees them too
  photo: { on: OPEN, n: 3, gap: 4, inside: .5, u: .62 },
  spray: { on: OPEN, n: 3, gap: 4, inside: .5, u: .9 },
  buoy: { on: OPEN, n: 3, gap: 4, inside: .6, u: .97 },
  word: { on: [...OPEN, 'race', 'fat'], n: 4, gap: 1.15, inside: .1, u: [.35, .68, .3, .6] },
};
// Where on this wave. Several challenges at one spot keep out of each other's way.
export function place(kind, wave) {
  const K = KINDS[kind], P = wave.spot.peel, taken = wave.taken ||= [], out = [], x0 = wave.keys[0][0] + (wave.spot.real ? 3.1 : 6.2) * P, x1 = Math.min(wave.end, wave.shutAt) - 1.4 * P;
  for (let x = x0; x < x1 && out.length < K.n; x += 1) if (K.on.includes(wave.kind(x)) && K.on.includes(wave.kind(x - K.inside * P)) && K.on.includes(wave.kind(x + 4)) && !taken.some(t => Math.abs(t - x) < 1.5 * P) && (!out.length || x - out.at(-1).x >= K.gap * P)) out.push({ kind, x, i: out.length, u: Array.isArray(K.u) ? K.u[out.length] : K.u, hit: false });
  if (kind === 'word' && out.length < 4) return []; for (const t of out) taken.push(t.x); return out;
}
export const away = (t, r) => t.x - r.wave.broke - r.s;      // metres still to go
export function passing(t, r) {
  if (t.hit) return false; const d = away(t, r);
  if (t.kind === 'tube') return r.tubed && r.tubeT > .4 && Math.abs(d) < 5;
  if (t.kind === 'word') return (r.state === 'ride' || r.state === 'float') && Math.abs(d) < 1.9 && Math.abs(t.u - r.u) * r.metric < 2;
  if (t.kind === 'buoy' && r.state === 'air' && Math.abs(d) < 2.6) t.over = true;
  return false;
}
export function moved(t, r, e, least = 1.1) {      // a move has just been judged
  if (t.hit || !r) return false; const d = away(t, r), P = r.wave.spot.peel;
  if (t.kind === 'photo') return e.pts >= least && !/^(Bottom|Perfect)/.test(e.name) && d > -1.1 * P && d < 1.4 * P;
  if (t.kind === 'spray') return TURNS.test(e.name) && d > -.8 * P && d < 1.3 * P;
  return t.kind === 'buoy' && !!t.over && !!e.air;
}
