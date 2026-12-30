// The shape of the wave. No graphics here: the renderer and the ride physics both read this file.
//
// Axes: x runs along the crest in the direction the wave peels, y is up, z points to shore.
// Everything is in the wave's own frame: s = x minus the break point. s > 0 is open shoulder,
// s = 0 is where the lip starts to throw, s < 0 is the tube and then whitewater.
// Shapes are in units of wave height, so one table serves every wave size.

import { T } from './tune.js';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Control points of the face, trough to crest, as [z, y].
const SWELL  = [[3.7, 0], [2.1, 0], [1.35, 1], [0, 1]];
const BORE   = [[3.3, 0], [3.35, .62], [2.5, 1], [.3, .66]];      // whitewater: a steep tumbling front, a round head, falling away behind
export const TUBE_END = -4.4;   // where a hollow tube shuts down
// Every break has its own cross-section, because every sea bed has.
// tube: the face as it throws, trough to crest. throw: how far the lip lands in front of the crest. box: 2 is a lip in free fall,
// more is squarer, less an almond. thick: the lip. steep: how upright the wall stands where it does not barrel. from: how far
// ahead of the break it starts to stand up. hold, taper: how far the wall runs on before the shoulder drops away. back: how high the sea stays behind it.
const shape = o => ({ tube: [[2.6, -.06], [.2, -.1], [-1, 1.05], [.35, 1]], throw: 1.6, box: 2, thick: .1, steep: .64, from: 11, hold: 4, taper: 20, back: .1, ...o, cache: new Map(), line: new Map() });
export const SHAPES = {
  plain: shape({}),
  round: shape({ tube: [[2.75, -.1], [.1, -.2], [-1.2, 1.08], [.35, 1]], throw: 1.78, box: 2.2, thick: .13, steep: .72, from: 8, hold: 3, taper: 13 }),                 // Pipeline: a round pipe, then a deep channel
  square: shape({ tube: [[3.15, -.2], [-.25, -.4], [-1.3, .95], [.3, 1]], throw: 2.4, box: 3.2, thick: .3, steep: .78, from: 7, hold: 2.5, taper: 11, back: .5 }),       // Teahupo'o: sucks out below sea level, as wide as tall, a slab of a lip
  almond: shape({ tube: [[2.3, -.04], [.35, -.06], [-.55, .96], [.25, 1]], throw: 1.22, box: 1.7, thick: .065, steep: .78, from: 17, hold: 9, taper: 38 }),            // Jeffreys Bay: a long, drawn-out wall and a narrow barrel
  ledge: shape({ tube: [[2.5, -.05], [.15, -.09], [-.85, 1.02], [.3, 1]], throw: 1.45, box: 1.9, thick: .09, steep: .72, from: 13, hold: 6, taper: 26 }),               // Uluwatu: steep, fast walls
  ramp: shape({ tube: [[2.9, 0], [1, 0], [-.1, .96], [.3, 1]], throw: 1.05, box: 1.8, thick: .055, steep: .42, from: 8, hold: 3, taper: 17 }),                          // Trestles: a soft, sloping skate ramp
  wedge: shape({ tube: [[2.6, -.12], [-.05, -.25], [-1.05, 1], [.35, 1]], throw: 1.95, box: 2.6, thick: .19, steep: .84, from: 5, hold: 1.8, taper: 9, back: .2 }),     // La Gravière: jumps up out of nothing on a sand bank, thick, short
};
let W = SHAPES.plain;      // the break being drawn and ridden just now
export const shapeNow = () => W;

// Parameters of one cross-section. hollow is 0 (crumbling) or 1 (throwing tube).
function section(s, hollow) {
  const steep = Math.pow(smooth(W.from, -.2, s), 1.5) * (hollow ? 1 : W.steep);
  const shut = hollow ? smooth(TUBE_END, TUBE_END - 2.4, s) : smooth(-1.1, -3.9, s);
  const height = s > 0
    ? lerp(1, .8, smooth(0, 2 + W.hold, s)) * lerp(1, .32, smooth(W.hold, W.taper, s)) * (1 - smooth(W.taper * .7, W.taper + 60, s))
    : 1 - .92 * smooth(-9, -45, s);
  const lip = (hollow ? Math.pow(clamp((.3 - s) / 2), 1.5) : .54 * smooth(.45, -1.2, s)) * (1 - shut);       // the crest leans over before it lets go, so the lip grows out of the wall without a corner. The soft wave throws a short lip that spills down its own face
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const z = lerp(lerp(SWELL[i][0], W.tube[i][0], steep), BORE[i][0], shut);
    const y = lerp(lerp(SWELL[i][1], W.tube[i][1], steep), BORE[i][1], shut) * height;
    pts.push([z, y]);
  }
  return { pts, lip, height, shut, throw: hollow ? W.throw : 1.28, box: hollow ? W.box : 2, thick: hollow ? W.thick : .1, back: W.back };
}

function sec(s, hollow) {       // tiny memo: physics asks for the same slice many times a step
  const cache = W.cache, key = Math.round(s * 400) * 2 + hollow;
  let c = cache.get(key);
  if (!c) { if (cache.size > 3000) cache.clear(); c = section(Math.round(s * 400) / 400, hollow); cache.set(key, c); }
  return c;
}

const bez = (p, i, t) => { const m = 1 - t; return m*m*m*p[0][i] + 3*m*m*t*p[1][i] + 3*m*t*t*p[2][i] + t*t*t*p[3][i]; };

// Point on the rideable face. u: 0 trough, 1 crest, below 0 the flats in front.
export const FLAT = 3;
function face1(c, u) {
  if (u < 0) return [c.pts[0][0] - u * FLAT, c.pts[0][1] * Math.exp(u * 3)];
  return [bez(c.pts, 0, u), bez(c.pts, 1, u)];
}
export function face(s, u, h) {
  const a = face1(sec(s, 0), u), b = face1(sec(s, 1), u);
  return [lerp(a[0], b[0], h), lerp(a[1], b[1], h)];
}

// Where the face goes vertical. Above this line the water hangs over and no board can stay on it, so this is where a
// surfer meets the lip. Riders count u from 0 at the trough to 1 at this line; bend() turns that into a point on the face.
function line1(i, j) {
  const key = i * 16 + j; let v = W.line.get(key); if (v !== undefined) return v;
  const s = i / 8, h = j / 10; let q = face(s, .4, h), was = 1; v = 1;
  for (let u = .42; u <= 1.001; u += .02) { const p = face(s, u, h), ny = (q[0] - p[0]) / (Math.hypot(p[0] - q[0], p[1] - q[1]) || 1); if (ny < .3) { v = Math.max(.62, u - .02 * (was > .3 ? (.3 - ny) / (was - ny) : 1)); break; } was = ny; q = p; }
  W.line.set(key, v); return v;
}
export function lipLine(s, h) {
  const a = clamp(s, -6, 14) * 8, b = clamp(h) * 10, i = Math.floor(a), j = Math.min(9, Math.floor(b));
  return lerp(lerp(line1(i, j), line1(i + 1, j), a - i), lerp(line1(i, j + 1), line1(i + 1, j + 1), a - i), b - j);
}
export const bend = (u, line) => u <= 0 ? u : u - (1 - line) * u * u;
export const unbend = (f, line) => { const k = 1 - line; return f <= 0 || k < 1e-4 ? f : f >= line ? 1 : (1 - Math.sqrt(Math.max(0, 1 - 4 * k * f))) / (2 * k); };

// Point on the thrown lip, a: 0 crest .. 1 tip. The lip is a sheet in free fall, so it is about a parabola.
function lip1(c, a) {
  const k = a * c.lip;
  return [c.pts[3][0] + c.throw * k, c.pts[3][1] * (1 - Math.pow(k, c.box))];
}
export function lipAt(s, a, h) {
  const p = lip1(sec(s, 0), a), q = lip1(sec(s, 1), a);
  return [lerp(p[0], q[0], h), lerp(p[1], q[1], h)];
}
export const lipReach = (s, h) => lerp(sec(s, 0).lip, sec(s, 1).lip, h);

function back1(c, t) {
  const p = c.pts[3], q = c.pts[2], g = c.height;
  const dz = p[0] - q[0], dy = p[1] - q[1], reach = 1.5, slope = dy * dz / (dz * dz + .2);      // dz passes through zero where the face goes vertical: dy / dz there once threw up a wall behind the wave
  const b = [p, [p[0] - reach, p[1] - slope * reach * .5], [p[0] - 2.6, c.back * g], [-7, 0]];
  return [bez(b, 0, t), bez(b, 1, t)];
}

// Highest water at a given z, looking down from above.
export function heightAt(s, z, h) {
  let best = 0, prev = null;
  const see = p => {
    if (prev && (prev[0] - z) * (p[0] - z) <= 0) {
      const t = Math.abs(p[0] - prev[0]) < 1e-5 ? 0 : (z - prev[0]) / (p[0] - prev[0]);
      best = Math.max(best, lerp(prev[1], p[1], t));
    }
    prev = p;
  };
  for (let i = 0; i <= 18; i++) see(face(s, i / 18, h));
  for (let i = 1; i <= 6; i++) see(lipAt(s, i / 6, h));
  prev = null;
  const a = sec(s, 0), b = sec(s, 1);
  for (let i = 0; i <= 10; i++) { const p = back1(a, i / 10), q = back1(b, i / 10); see([lerp(p[0], q[0], h), lerp(p[1], q[1], h)]); }
  return best;
}
// Which u on the face sits under z (searching from the shore side in).
export function faceUnder(s, z, h) {
  for (let u = -1.2; u < 1; u += .02) if (face(s, u, h)[0] <= z) return u;
  return 1;
}

// How fast the water itself moves, seen from the wave. The sea ahead is nearly still, so it arrives at the wave's own
// speed c, climbs the face trading speed for height (Bernoulli: q^2 = c^2 - 2 g y), all but stops at the crest, and then
// falls with the lip. A breaking wave is one whose crest water has caught up with it, which fixes c^2 at about 2 g H.
// Speeds are in units of sqrt(g H), heights in H.
const C2 = 2.15, G = 9.81; export const CEL = Math.sqrt(C2);
const climb = y => Math.sqrt(Math.max(.16, C2 - 2 * Math.max(0, y))), fall = (y, v) => Math.sqrt(v * v / 2 + 2 * Math.max(0, 1 - y));
export const celerity = H => CEL * Math.sqrt(G * H);                         // m/s
export const flowUp = (y, H) => climb(y / H) * Math.sqrt(G * H);             // m/s up the face at height y

// Mesh rows, shore side to open sea. "band" tells the shader which part of the wave it is on:
// <0 flats, 0..1 face, 1..2 under the lip, 2..3 top of the lip, 3..4 back, 4..5 open sea.
export function buildTables(quality = 1) {
  const cols = [], n = Math.round;
  const inner = n(74 * quality);
  for (let i = 0; i <= inner; i++) cols.push(lerp(-9, 9, i / inner)); { const more = []; cols.forEach((s, i) => { more.push(s); const n = s > -2.2 && s < .8 ? 4 : s > -4 && s < 1.5 ? 2 : 1; for (let k = 1; k < n; k++) more.push(lerp(s, cols[i + 1], k / n)); }); cols.splice(0, cols.length, ...more); }      // closer together where the lip bends and where a close-out stretches them
  const far = []; for (let s = 9, d = .4; s < 520; d *= 1.24) { s += d; far.push(s); }
  const near = []; for (let s = -9, d = .4; s > -520; d *= 1.24) { s -= d; near.push(s); }
  const S = [...near.reverse(), ...cols, ...far];
  const rows = [];
  const nf = 13, nu = n(30 * quality), nl = n(14 * quality), no = n(10 * quality), nb = 12, nr = 9;
  for (let i = 0; i < nf; i++) rows.push(['flat', 1 - i / nf, -1 + i / nf]);
  for (let i = 0; i <= nu; i++) rows.push(['face', i / nu, i / nu]);
  for (let i = 1; i <= nl; i++) rows.push(['lip', i / nl, 1 + i / nl]);
  for (let i = 1; i <= no; i++) rows.push(['top', 1 - i / no, 2 + i / no]);
  for (let i = 1; i <= nb; i++) rows.push(['back', i / nb, 3 + i / nb]);
  for (let i = 1; i <= nr; i++) rows.push(['sea', i / nr, 4 + i / nr]);
  const make = hollow => {
    const pos = new Float32Array(S.length * rows.length * 3), arc = new Float32Array(S.length * rows.length), tau = new Float32Array(S.length * rows.length);
    S.forEach((s, i) => {
      const c = section(s, hollow);
      let d = 0, last = null, w = 0, crest = 0, lipEnd = 0;      // w: time the water has been travelling, times c, so on the flats it reads as metres
      rows.forEach(([kind, t], j) => {
        let p;
        if (kind === 'flat') {
          const z0 = c.pts[0][0], e = (Math.pow(400, t) - 1) / 399;
          p = [z0 + e * (420 - z0), c.pts[0][1] * Math.exp(-e * 420 * .5)];
        } else if (kind === 'face') p = face1(c, t);
        else if (kind === 'lip') p = lip1(c, t);
        else if (kind === 'top') { const q = lip1(c, t), th = c.thick * Math.min(1, c.lip * 3) * (1 - .75 * t); p = [q[0] + th * t * .8, q[1] + th]; }
        else if (kind === 'back') { p = back1(c, t); p = [p[0], p[1] + c.thick * Math.min(1, c.lip * 3) * (1 - t)]; }
        else { const e = (Math.pow(200, t) - 1) / 199; p = [-7 - e * 420, 0]; }
        // Distance along the surface, zero at a fixed line on the flats so the water pattern lines up along x.
        d = last ? d + Math.hypot(p[0] - last[0], p[1] - last[1]) : 420 - p[0];
        const st = last ? Math.hypot(p[0] - last[0], p[1] - last[1]) : 0, ym = last ? (p[1] + last[1]) / 2 : 0;
        if (kind === 'face' || kind === 'flat') { w = last ? w + st * CEL / climb(ym) : 420 - p[0]; crest = w; }
        else if (kind === 'lip') { w += st * CEL / fall(ym, c.throw); lipEnd = w; }
        else if (kind === 'top') w = crest + (lipEnd - crest) * t;
        else w += st * CEL / climb(ym);
        last = p;
        const k = i * rows.length + j;
        pos[k * 3] = s; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[0]; arc[k] = d - 415; tau[k] = w - 415;
      });
    });
    return { pos, arc, tau };
  };
  return { S, rows: rows.length, band: rows.map(r => r[2]), a: make(0), b: make(1) };
}

// What a stretch of reef does to the wave: how hollow, how tall, how fast it peels.
const KINDS = { fat: [-.3, .74, .8], wall: [.1, 1, 1], bowl: [.36, 1.17, .98], steep: [.47, 1.14, 1.08], race: [.3, 1.03, 1.3], cup: [.94, 1, 1.05], barrel: [1, 1.08, 1.02], slab: [1.12, 1.18, 1], close: [.85, 1.2, 1.05], meet: [.46, 1.2, 1.02] };      // close: the whole wall comes down at once
// The breaks. sections: [seconds, kind, chance, name] stretches of reef the wave passes over, or [seconds, hollowness] for an even one.
// real: sections come in their true order, each only as often as its chance, and a 'close' is the end of that wave.
// chop: how rough the wind leaves the water. H metres, peel m/s, shape: its cross-section, side: the way it breaks.
export const SPOTS = {
  pipeline: {
    chop: .45, name: 'Pipeline', where: 'Hawaii', kind: 'Reef barrel', line: 'One big barrel', H: 4.6, peel: 8.6, side: 'left', real: true, patience: .55, shape: 'round', land: 'shore',
    sections: [[1.4, 'steep', 1, 'Take-off'], [5, 'barrel', 1, 'The barrel'], [1.6, 'bowl', 1, 'Inside'], [1, 'close', .2, 'Sandbar'], [1.2, 'wall', 1]], par: 16,
    call: 'Big, long barrel', other: { name: 'Backdoor', call: 'Short, fast barrel', H: 4.3, peel: 9.5, patience: .5, par: 13,
      sections: [[1, 'steep', 1, 'Take-off'], [2.6, 'barrel', 1, 'Backdoor'], [1.6, 'slab', .8, 'Backdoor'], [1.2, 'race', 1, 'Off the Wall'], [1.6, 'bowl', 1, 'Off the Wall'], [1, 'close', .25, 'Off the Wall'], [1, 'wall', 1, 'Off the Wall']] },
  },
  teahupoo: {
    chop: .3, name: "Teahupo'o", where: 'Tahiti', kind: 'Heavy reef barrel', line: 'Thick and heavy', H: 5.2, peel: 9, side: 'left', real: true, patience: .5, shape: 'square', land: 'peaks',
    sections: [[1.2, 'steep', 1, 'Take-off'], [2, 'barrel', 1, 'The bowl'], [2.6, 'slab', 1, 'The bowl'], [1.2, 'bowl', 1, 'The west bowl'], [1, 'close', .15, 'Dry reef'], [1.4, 'fat', 1, 'The channel']], par: 16,
  },
  jbay: {
    chop: .4, name: 'Jeffreys Bay', where: 'South Africa', kind: 'Long right point', line: 'Long and fast', H: 3.1, peel: 8.3, side: 'right', real: true, patience: .8, shape: 'almond', land: 'jbay',
    sections: [[3, 'bowl', 1, 'Boneyards'], [2.6, 'fat', 1, 'Boneyards'], [3.4, 'race', 1, 'Supertubes'], [4.5, 'barrel', .75, 'Supertubes'], [3, 'wall', 1, 'Supertubes'], [1, 'close', .06, 'Supertubes'], [3, 'steep', 1, 'Supertubes'], [2.4, 'cup', .7, 'Supertubes'], [3, 'race', 1, 'Impossibles'], [1, 'close', .2, 'Impossibles'], [3, 'cup', .6, 'Impossibles'], [4, 'wall', 1, 'Tubes'], [3, 'fat', 1, 'The Point'], [3, 'bowl', 1, 'The Point']], par: 40,
  },
  uluwatu: {
    chop: .45, name: 'Uluwatu', where: 'Bali', kind: 'Left reef', line: 'Fast left walls', H: 3.5, peel: 7.9, side: 'left', real: true, patience: .75, shape: 'ledge', land: 'cliff',
    sections: [[2.5, 'bowl', 1, 'The Peak'], [3.5, 'wall', 1, 'The Peak'], [1, 'close', .06, 'The Peak'], [2, 'fat', 1, 'The Peak'], [2.4, 'race', 1, 'Racetrack'], [2.4, 'cup', 1, 'Racetrack'], [2, 'barrel', 1, 'Racetrack'], [2.2, 'steep', 1, 'Racetrack'], [1, 'close', .3, 'Racetrack'], [2, 'bowl', 1, 'Racetrack']], par: 33,
  },
  trestles: {
    chop: .35, name: 'Lower Trestles', where: 'California', kind: 'Cobblestone point', line: 'Small and soft', H: 2.2, peel: 6.5, side: 'right', real: true, patience: 1, shape: 'ramp', land: 'trestles',
    sections: [[2.4, 'bowl', 1, 'The peak'], [3.5, 'wall', 1], [2, 'fat', 1], [2.6, 'bowl', 1], [3, 'wall', 1], [1.6, 'fat', .7], [2.4, 'bowl', 1, 'Inside'], [1, 'close', .2, 'Inside'], [2, 'wall', 1, 'Inside']], par: 25,
    call: 'Long, open wall', other: { call: 'Short and hollow', H: 2.3, peel: 7.3, par: 18, patience: .8, shape: 'almond',
      sections: [[1.8, 'steep', 1, 'The peak'], [2.4, 'cup', 1], [2, 'race', 1], [2.2, 'bowl', 1], [1, 'close', .2, 'Inside'], [1.6, 'wall', 1, 'Inside']] },
  },
  supertubos: {
    chop: .8, name: 'Supertubos', where: 'Peniche', kind: 'Beach break', line: 'Fast, heavy barrels', H: 3.3, peel: 9, side: 'left', real: true, patience: .7, shape: 'round', land: 'tubos',
    sections: [[1.1, 'steep', 1, 'Take-off'], [4.6, 'barrel', 1, 'The tube'], [1, 'close', .08, 'Sandbar'], [1.2, 'race', 1, 'Sandbar'], [2.6, 'barrel', .8, 'Sandbar'], [1.8, 'bowl', 1, 'Shorebreak'], [1, 'close', .45, 'Shorebreak'], [1, 'wall', 1, 'Shorebreak']], par: 21,
    call: 'Long, deep barrel', other: { call: 'Short and intense', H: 3.1, peel: 9.4, patience: .62, par: 14,
      sections: [[.9, 'steep', 1, 'Take-off'], [2.6, 'barrel', 1, 'The tube'], [1, 'slab', .7, 'Sandbar'], [2.4, 'bowl', 1, 'Shorebreak'], [1, 'close', .35, 'Shorebreak'], [1, 'wall', 1, 'Shorebreak']] },
  },
  graviere: {
    chop: .8, name: 'La Gravière', where: 'Hossegor', kind: 'Beach break', line: 'Often closes out', H: 3.2, peel: 8.7, side: 'right', real: true, patience: .6, shape: 'wedge', land: 'dune',
    sections: [[1.1, 'steep', 1], [1, 'close', .06, 'Sandbar'], [2, 'barrel', 1, 'Sandbar'], [1.2, 'slab', 1, 'Sandbar'], [1, 'close', .35, 'Sandbar'], [1.6, 'wall', 1], [1.6, 'bowl', .6], [1, 'close', .85, 'Shorebreak']], par: 15,
    call: 'Thick barrel', other: { call: 'Steep, bowly wall', peel: 8.3,
      sections: [[1.2, 'bowl', 1], [1, 'close', .06, 'Sandbar'], [1.8, 'steep', 1, 'Sandbar'], [1.6, 'barrel', 1, 'Sandbar'], [1, 'close', .3, 'Sandbar'], [1.8, 'bowl', 1], [1.4, 'wall', .7], [1, 'close', .8, 'Shorebreak']] },
  },
  reef: {
    chop: .25, name: 'Coral Pass', where: 'Practice', kind: 'Tropical reef barrel', line: 'Endless barrels', H: 4.1, peel: 8.6, flip: false,
    sections: [[4, 'bowl'], [5.5, 'barrel'], [3, 'race'], [3, 'fat'], [7, 'barrel'], [3.5, 'bowl'], [6.5, 'barrel'], [4, 'wall']], par: 41,
  },
  point: {
    chop: .35, name: 'Aloe Point', where: 'Practice', kind: 'Long point break', line: 'Endless walls', H: 3, peel: 7.4, flip: true,          // flip: which way it breaks unless the player picks a side
    sections: [[6, 'wall'], [5, 'bowl'], [4, 'fat'], [3.5, 'race'], [6, 'wall'], [5, 'barrel'], [4, 'fat'], [5, 'bowl'], [3.5, 'race'], [6, 'barrel'], [4, 'fat'], [5, 'bowl'], [6, 'wall']], par: 34,
  },
};

// Peaks break both ways, and each way is its own wave. side is the famous one, other is what differs the other way.
export const bothWays = spot => !!spot.other || !spot.side;
export const going = (spot, right) => spot.other && right !== (spot.side === 'right') ? { ...spot, ...spot.other } : spot;
export const LEAD = 2.2;      // seconds of paddling more on a peak, to choose a side

const STRETCH = 1.4, SURE = 9;      // real waves: how much longer than the listed seconds, and how many seconds of wall you get before one may close out
const MEETS = .55, EXTRA = .3, BACK = .75;      // how many close-outs come from the other end, how many waves without one end that way too, and how fast that end runs, against the near one
const EDGE = .12, SPAN = 1.3, LONG = 7;      // a close-out draws the last bit of wall before the lip out to this many times its length
// One wave of a set: the same break, but its sections come in a new order and length every time.
export class Wave {
  constructor(spot, rand = Math.random, lead = 0) {
    this.lead = lead; this.spot = spot; this.H0 = spot.H * (.94 + rand() * .14); this.H = this.H0 * T.height; this.peel = spot.peel; this.patience = spot.patience ?? 1; this.broke = 0; this.amp = 1; this.shape = SHAPES[spot.shape] || SHAPES.plain; this.use(); this.shutAt = Infinity; this.up = 0; this.down = 0;
    this.keys = []; this.names = []; let x = lead * spot.peel, list = spot.sections;
    if (spot.real) {      // true order; the first three seconds pass while you paddle
      list = []; let long = 0; for (const e of spot.sections) { if (e[1] === 'close' ? long < SURE : false) continue; if ((e[2] ?? 1) >= 1 || rand() < e[2]) { const sec = e[0] * STRETCH * (.75 + rand() * .5); list.push([sec, ...e.slice(1)]); long += sec; if (e[1] === 'close') break; } } x = (3.1 + lead) * spot.peel;
    } else if (typeof list[0][1] === 'string') for (let tries = 0; tries < 12; tries++) {      // shuffled, but never two of a kind in a row
      const mid = spot.sections.slice(1, -1); for (let i = mid.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [mid[i], mid[j]] = [mid[j], mid[i]]; }
      const next = [spot.sections[0], ...mid, spot.sections[spot.sections.length - 1]]; if (next.every((s, i) => !i || s[1] !== next[i - 1][1])) { list = next; break; }
    }
    for (const [sec, h, , name] of list) {
      this.names.push([x, name || '']); if (h === 'close') { this.shutAt = x; const q = this.keys[this.keys.length - 1]; if (q) this.keys.push([Math.max(q[0] + .1, x - 1.2 * spot.peel), ...q.slice(1)]); }      // it grows as it runs into the shallow part
      const len = h === 'close' ? 85 : sec * spot.peel * (spot.real ? 1 : .85 + rand() * .3) * T.length, k = KINDS[h] || [h, 1, 1], tall = KINDS[h] ? k[1] * (.96 + rand() * .08) : 1;
      this.keys.push([x, k[0], tall, k[2], h], [x + len * .7, k[0], tall, k[2], h]); x += len;
    }
    this.end = x; this.meets = false;
    // Some close-outs come from the other end: a second peak down the line breaks back toward you, and the wall in between runs out where the two meet
    if (spot.real) { const last = list[list.length - 1][1]; if (this.shutAt < Infinity ? rand() < MEETS : last !== 'fat' && x - this.keys[0][0] >= SURE * spot.peel && rand() < EXTRA) this.meet(this.shutAt < Infinity ? this.shutAt : x); }
  }
  meet(x) {
    this.meets = true; this.shutAt = x; this.keys = this.keys.filter(q => q[0] < x - 1.2 * this.spot.peel); const q = this.keys[this.keys.length - 1], k = KINDS.meet;
    this.keys.push([x - 1.2 * this.spot.peel, ...q.slice(1)], [x, k[0], k[1], k[2], 'close'], [x + 300, k[0], k[1], k[2], 'close']); this.end = x + 85;
  }
  // Where the second peak stands, in s. Far off it is still only a hump, so it sits further away than it will break
  get far() { const left = (this.shutAt - this.broke) / this.spot.peel; return Math.max(-13 * this.H, (1 + BACK) * left * this.spot.peel + 20 * this.H * smooth(4, 9, left)); }
  get twin() { return this.meets && this.far < 80 * this.H; }
  // Metres the break still has to go before the wall at s comes down
  gone(s) { return this.meets ? Math.min(this.shutAt - this.broke, (this.far - s) / (1 + BACK)) : this.shutAt - this.broke; }
  use() { W = this.shape; }      // the tables above now describe this break
  hollow(x) { return clamp(this.reef(x) + T.hollow, -.35, 1.15); }
  // A close-out does not race along the wall. The section ahead stands up along its whole length, feathers, and then comes down
  // in one piece. up: 0..1 how far it has stood up, down: how far it has fallen since, in the same units as s.
  tick(dt) {
    if (this.shutAt === Infinity) return; const left = this.gone(1.5 * this.H) / this.spot.peel; this.up = Math.max(this.up, smooth(2.4, .3, left));
    if (left <= 0 && !this.meets) this.down = Math.min(14, this.down + dt * 1.75 / Math.sqrt(2 * this.H / G));      // the lip needs as long to land as anything needs to fall that far
  }
  // Which slice of the wave stands s metres along it (in wave heights), and the other way round. The same thing until a close-out.
  sn(s) { let q = s / this.H; if (this.meets) return Math.min(q, this.far / this.H - q); if (this.up > 0) { const k = 1 + this.up * (LONG - 1), d = q - EDGE; if (d > 0) q = EDGE + (d < SPAN * k ? d / k : d - SPAN * (k - 1)); } return q - this.down; }
  xs(q) { if (this.meets) return q * this.H; q += this.down; if (this.up > 0) { const k = 1 + this.up * (LONG - 1), d = q - EDGE; if (d > 0) q = EDGE + (d < SPAN ? d * k : d + SPAN * (k - 1)); } return q * this.H; }
  name(x) { let n = ''; for (const q of this.names) if (q[0] <= x) n = q[1]; return n; }
  get closing() { if (this.meets) return this.far < 4 * this.H; return this.broke + 2 > this.shutAt; }
  reef(x) { return this.at(x, 1); }
  pace(x) { return this.at(x, 3); }
  kind(x) { let k = this.keys[0]; for (const q of this.keys) if (q[0] <= x) k = q; return typeof k[4] === 'string' ? k[4] : ''; }
  at(x, n) {
    const k = this.keys;
    if (x <= k[0][0]) return k[0][n];
    for (let i = 1; i < k.length; i++) if (x < k[i][0]) return lerp(k[i-1][n], k[i][n], smooth(k[i-1][0], k[i][0], x));
    return k[k.length - 1][n];
  }
  hollowS(s) { return this.hollow(this.broke + s); }
  size(x) { return this.amp * this.at(x, 2) * (this.shutAt < Infinity ? 1 : 1 - .7 * smooth(this.end + 12, this.end + 80, x)); }   // runs out into deep water
}
