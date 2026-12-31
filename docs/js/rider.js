// The surfer: a small jointed figure posed from the ride's state every frame.
import * as THREE from 'three';
import { toon, hull, paint, at } from './toon.js';
import { clamp, lerp, smooth, heightAt, face, faceUnder, lipAt } from './wave.js';
import { T } from './tune.js';
import { boardOf, shaped } from './boards.js';
import { calm } from './light.js';
import { drawnFace, shapeHead, FACE, STYLES } from './face.js';
import { realHead, headGeometry, skinMap, toneOf, gone } from './head.js';
import { RIG, tris, boneOf, weightOf, bodies } from './body.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
export const SUN = { value: V(-.35, .8, .2).normalize() }, SHADE = { value: new THREE.Color().setRGB(.70, .65, .80) };   // key light from the camera side, so the figure reads
// Body shapes, read off coaching notes and contest photos. Hands are offsets from their shoulder:
// forward along the board, up, and + toward the heels (away from the wave) / - toward the toes (the wave).
// The reach stays under .45, so the elbows are always soft. A turn runs through several of these, never just one.
//          weight  lead hand            back hand            shoulders fold  gaze up
const POSES = {
  neutral: [ .06,   .34, -.20,  .02,     .13, -.22, -.24,    -.62, .24,  .02],   // trimming: chest open to where you are going, both hands low and out in front, the back one over the toes
  sink:    [ .08,   .30, -.27,  .00,     .08, -.31, -.22,    -.45, .46,  .05],   // legs folding: elbows come in, hands drop
  rise:    [ .16,   .36,  .06, -.06,     .16, -.08, -.28,    -.52, .08,  .05],   // legs pushing: both arms swing up and forward
  bottom:  [ .03,   .14, -.25,  .14,     .15, -.38, -.21,    -.70, .74,  .24],   // folded over the front knee, chest open to the nose, back hand reaching forward to the water, front arm tucked in
  drive:   [ .07,   .33,  .10, -.12,     .02, -.18, -.27,    -.52, .16,  .36],   // unfolding up the face: the front arm lifts and points at the lip
  climb:   [ .10,   .35, -.04, -.12,     .06, -.20, -.28,    -.20, .14,  .16],
  top:     [ .40,   .06, -.28,  .32,    -.24,  .28, -.22,    -.70, .82, -.30],   // front arm low as the pivot, back arm swings high over it
  cut:     [ .16,   .02, -.24,  .36,    -.26,  .28, -.22,    -.92, .42, -.12],   // leaning out over the heels, front hand down to the water, back arm high
  settle:  [ .05,   .33, -.08,  .08,     .22, -.02, -.24,    -.66, .16, -.02],   // out of it: standing tall, the back arm swings through to where you are going
  drop:    [-.10,   .34, -.04, -.04,    -.02, -.14, -.28,    -.42, .45, -.12],
  tube:    [ .34,   .37, -.13, -.07,    -.19, -.17, -.34,     .32, .70,  .02],   // over the front foot, back hand in the wall
  air:     [ .05,   .33,  .10, -.22,    -.33,  .20,  .14,     .20, .60, -.25],
  lay:     [ .22,   .30,  .20, -.16,    -.10, -.12,  .43,    -.25, .05,  .10],   // stretched out on the water behind the board, the back hand down, the front arm up
  arch:    [ .10,  -.12, -.33,  .24,    -.02, -.34,  .25,    -.10, -1.15, .30],   // hips forward, chest up, both hands behind the back
  arms:    [ .14,   .10,  .47,  .14,    -.06,  .47, -.12,    -.10, -.10,  .10],   // in the barrel, both arms straight up
  both:    [ .08,   .16,  .02, -.44,    -.14,  .06, -.44,     .30, 1.10,  .10],   // leaning in, both hands in the wall
  calm:    [ .14,  -.18, -.36,  .02,    -.06, -.38,  .10,    -.10, -.05,  .10],   // in the barrel as if waiting for a bus: hands folded behind the back
  float:   [ .05,   .34,  .06, -.10,    -.08, -.02, -.32,    -.36, .32, -.08],
};
// Grabs, from photos and the skateboard names surfers use. hand: f front, b back. x: where on the rail, side: - toes, + heels.
// roll tips the deck, yaw and pitch tweak the board, up is where the free hand goes.
const GRAB = {
  Mute: { hand: 'f', x: -.10, side: -1, roll: .30, yaw: .12, pitch: .10, up: [-.30, .30, .12] },
  Indy: { hand: 'b', x: -.30, side: -1, roll: .34, yaw: -.10, pitch: .16, up: [.32, .24, .14] },
  Method: { hand: 'f', x: -.14, side: 1, roll: -.62, yaw: -.34, pitch: .22, up: [-.22, .36, -.10] },
  Rail: { hand: 'f', x: -.04, side: 1, roll: 0, yaw: 0, pitch: 0, up: [-.22, .14, -.36], curl: .3, over: 1 },      // the one that is held in the barrel: always the outer rail, on the side of the beach, never the one in the wall. Sitting down to it, the other hand toward the wall
  Stalefish: { hand: 'b', x: -.32, side: 1, roll: -.40, yaw: .22, pitch: .05, up: [.34, .22, -.16] },
};
const FRONT = .05;
// Who is surfing. top/short are the clothes; cold-water spots turn them into a full wetsuit.
export const PEOPLE = {
  maya: { name: 'Maya', sex: 'f', hair: 'pony', skin: '#9c6240', lip: '#94424a', hairC: '#3a2420', tip: '#7a4a2c', brow: '#2c1a18', iris: '#6b3d1e', face: { eye: 1.1, jaw: -.05, nose: 1.15, lips: 1.35, smile: 1, wide: -.0035 }, top: '#ffc93a', short: '#0f7f86', trim: '#ff5b45', suit: '#123a4d' },
  noa: { name: 'Noa', sex: 'm', hair: 'crop', skin: '#b87850', lip: '#ad6350', hairC: '#2f1f1f', tip: '#4d3227', brow: '#2b1a1c', iris: '#4f2f1c', face: { eye: .98, jaw: .02, nose: 1.45, lips: 1.02, smile: .85, beard: 'full', wide: .0065 }, top: '#ff5b45', short: '#1d3f86', trim: '#ffd23e', suit: '#17355e' },
  ines: { name: 'Ines', sex: 'f', hair: 'long', skin: '#f0bd98', lip: '#cf6f63', hairC: '#a5482a', tip: '#dc8246', brow: '#7d3a22', iris: '#3f8460', face: { eye: 1.22, jaw: -.07, nose: 0.55, lips: .85, smile: 1.1, freckles: 1, wide: .0035 }, top: '#e4457a', short: '#3a2a6b', trim: '#ffd23e', suit: '#3a2a6b' },
  finn: { name: 'Finn', sex: 'm', hair: 'mop', skin: '#e5a97c', lip: '#bf7660', hairC: '#c58a3a', tip: '#f6d680', brow: '#94642a', iris: '#3f7fae', face: { eye: .92, jaw: .03, nose: 1.8, lips: .92, smile: 1, stubble: .5, freckles: .5, beard: 'tash', wide: -.004 }, top: '#1a9aa0', short: '#f28a2e', trim: '#fff3da', suit: '#1d2f4a' },
};
// The same people with real heads: hair, brows and eyes in the colours of life rather than of paint
const REAL = {
  maya: { hairC: '#2e1d17', tip: '#6a452c', brow: '#2a1a15', iris: '#5a3820' }, noa: { hairC: '#241917', tip: '#3d2a21', brow: '#231816', iris: '#46301f' },
  ines: { hairC: '#6b3420', tip: '#a8623a', brow: '#6a3f2a', iris: '#5d7a55' }, finn: { hairC: '#96683f', tip: '#dcae76', brow: '#7d5a34', iris: '#5b7f9c' },
};
// What a surfer can wear. cut: how far the sleeve runs down the arm (-1 none), how far the leg runs down, and whether it is a suit.
export const CUTS = {
  own: { name: 'Their own' },
  vest: { name: 'Vest and shorts', sleeve: -1, leg: .74, loose: true },
  tee: { name: 'Rash vest and shorts', sleeve: .56, leg: .74, loose: true },
  long: { name: 'Long sleeves and shorts', sleeve: 1.85, leg: .74, loose: true },
  spring: { name: 'Spring suit', sleeve: .56, leg: .74, suit: true },
  john: { name: 'Long john', sleeve: -1, leg: 1.86, suit: true },
  full: { name: 'Full wetsuit', sleeve: 1.88, leg: 1.86, suit: true },
};
export const COLOURS = {
  own: { name: 'Their own' },
  reef: { name: 'Reef', top: '#19b3b0', short: '#17355e', trim: '#ffd23e', suit: '#12405a' },
  coral: { name: 'Coral', top: '#ff5b45', short: '#4a2a63', trim: '#ffd9a0', suit: '#4a2450' },
  lime: { name: 'Lime', top: '#b9dd3e', short: '#1c4a40', trim: '#ff8a3c', suit: '#173f38' },
  candy: { name: 'Candy', top: '#ff86b4', short: '#2c479c', trim: '#fff3da', suit: '#2b3476' },
  sun: { name: 'Mango', top: '#ffb02e', short: '#c23a4b', trim: '#fff3da', suit: '#7a2740' },
  sky: { name: 'Sky', top: '#7cc4f5', short: '#f5f1e6', trim: '#ff4f3a', suit: '#28588a' },
  black: { name: 'Black', top: '#2a2f3a', short: '#1c2028', trim: '#f4f1e8', suit: '#1c2028' },
  white: { name: 'White', top: '#f6f4ec', short: '#2a3140', trim: '#ff4f3a', suit: '#3b4252' },
};
export const PATTERNS = { plain: 'Plain', stripes: 'Stripes', flowers: 'Flowers', sash: 'Sash' };
// A tube re-swept along a moving curve every frame, so skin bends at the joints instead of breaking.
function loft(rings, len, seg = 14) {
  const n = rings.length, w = seg + 1, pos = new Float32Array(n * w * 3), nor = new Float32Array(n * w * 3), col = [], idx = [], c = new THREE.Color();
  rings.forEach((r, i) => { c.set(r[4]); for (let j = 0; j < w; j++) { col.push(c.r, c.g, c.b); if (i < n - 1 && j < seg) { const a = i * w + j; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } } });
  const span = rings[n - 1][0], tilt = rings.map((r, i) => { const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)], d = (b[0] - a[0]) / span * len; return -((b[1] + b[2]) - (a[1] + a[2])) / 2 / Math.max(d, .012); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const P = V(), Q = V(), Tn = V(), X = V(), Z = V();
  return { g, sweep(path, front, S = 1) {        // path(t, out) and front(t, out): centre line and which way the front faces
    for (let i = 0; i < n; i++) {
      const [t, rs, rf, sh] = rings[i]; path(Math.min(span, t + .012 * span), Q); path(Math.max(0, t - .012 * span), P); Tn.subVectors(Q, P).normalize(); path(t, P);
      front(t, X); X.addScaledVector(Tn, -X.dot(Tn)).normalize(); Z.crossVectors(X, Tn);
      for (let j = 0; j < w; j++) {
        const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = (i * w + j) * 3, f = (ca * rf + sh) * S, s = sa * rs * S;
        pos[k] = P.x + X.x * f + Z.x * s; pos[k + 1] = P.y + X.y * f + Z.y * s; pos[k + 2] = P.z + X.z * f + Z.z * s;
        const nf = ca * rs, ns = sa * rf, q = Math.hypot(nf, ns) || 1, tt = tilt[i], l = Math.hypot(1, tt);
        nor[k] = (X.x * nf / q + Z.x * ns / q + Tn.x * tt) / l; nor[k + 1] = (X.y * nf / q + Z.y * ns / q + Tn.y * tt) / l; nor[k + 2] = (X.z * nf / q + Z.z * ns / q + Tn.z * tt) / l;
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  } };
}
const mixV = (o, a, b, t) => o.copy(a).lerp(b, t);
// The board: a white thruster in one of the shapes from boards.js. t runs 0 tail .. 1 nose; deck +y, nose +x.
function boardShape({ x, outline, rocker, thick, rail: bow, cut }) {
  const L = 64, W = 22, P = [], I = [], n = (L + 1) * (W + 1);
  for (const side of [1, -1]) for (let i = 0; i <= L; i++) for (let j = 0; j <= W; j++) {
    const e = i / L, t = e - Math.sin(e * Math.PI * 2) / (Math.PI * 2) * .6, k = -Math.cos(j / W * Math.PI), w = Math.max(.002, outline(t)), rail = bow(k);
    P.push(x(t) + cut(t, k), rocker(t) + (side > 0 ? thick(t) * rail : -thick(t) * .8 * rail + .007 * (1 - k * k) * clamp(Math.sin(t * Math.PI))), k * w);
  }
  for (let s = 0; s < 2; s++) for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const a = s * n + i * (W + 1) + j, b = a + W + 1; s ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function stringer({ x: BX, deck: deckAt, hull: hullAt, cut }) {                           // the strip of wood down the middle, deck and bottom
  const P = [], N = [], I = [], n = 40;
  for (const s of [1, -1]) for (let i = 0; i <= n; i++) { const t = .004 + cut(0, 0) * .56 + i / n * (.985 - cut(0, 0) * .56), y = s > 0 ? deckAt(t) + .0016 : hullAt(t) + .007 * Math.sin(t * Math.PI) - .0016; for (const z of [-.0062, .0062]) { P.push(BX(t), y, z); N.push(0, s, 0); } }
  for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) { const a = s * (n + 1) * 2 + i * 2; s ? I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
// The leash as a rope of points. In the air it swings, on the water it is dragged along: the sea stands still while the board runs
// away from it, so the slack streams out in a long loop behind the tail.
function leash(length) {
  const n = 24, seg = length / (n - 1), p = Array.from({ length: n }, () => V()), v = p.map(() => V()), old = V(), q = V(), up = V(), inv = new THREE.Quaternion(), pt = V(); let live = false, late = 0;
  const lay = (a, b) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), out = Math.sin(k * Math.PI); p[i].lerpVectors(a, b, k); p[i].x -= out * length * .42; v[i].set(0, 0, 0); } };
  return {
    points: p,
    at: (k, o) => { const f = clamp(k) * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)]; for (const x of ['x', 'y', 'z']) o[x] = .5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t); return o; },
    update(dt, a, b, r, board, deck, S, fallen) {
      if (!live || p[0].distanceTo(a) > 1.6 || p[n - 1].distanceTo(b) > 1.6) { lay(a, b); live = true; late = 0; }
      const wet = r.state !== 'air', peel = r.wave.peel, a0 = p[0].clone(), b0 = p[n - 1].clone(); late = Math.min(late + dt, .05); const steps = Math.floor(late * 120), h = 1 / 120; late -= steps * h; inv.copy(board.quaternion).invert();
      // the water under each point: along the wall from where the board is
      const sea = wet && steps ? p.map(m => { if (fallen || r.state === 'out') return [Math.min(a.y, b.y) - .02, m.z, 1, 0]; const d = (m.z - r.pos[0]) * r.tan[0] + (m.y - r.pos[1]) * r.tan[1], w = r.point(m.x, clamp(r.u + d / r.metric, -1.4, 1)); return [w[1] + .045 * r.normal[1], w[0] + .045 * r.normal[0], Math.max(.1, r.normal[1]), r.normal[0]]; }) : null;
      for (let s = 1; s <= steps; s++) {
        for (let i = 0; i < n; i++) { const m = p[i], u = v[i]; u.y -= 9.8 * h; let drag = .5;
          if (sea) { const w = sea[i], deep = (w[0] - m.y) * w[2] + (w[1] - m.z) * w[3]; if (deep > -.02 && deep < .7) { drag = 7;      /* further in is not under water but behind the wave */ const lift = clamp(deep * 90, 0, 14) + 9.8; u.y += w[2] * lift * h; u.z += w[3] * lift * h; if (deep > 0) { m.y += w[2] * deep * .3; m.z += w[3] * deep * .3; } if (!fallen) { u.y += r.tan[1] * 12 * h; u.z += r.tan[0] * 12 * h; } } }
          const k = 1 - Math.exp(-drag * h); u.x += (-peel - u.x) * k; u.y -= u.y * k; u.z -= u.z * k; old.copy(m); m.addScaledVector(u, h); u.copy(old); }      // u now holds where it was
        for (let it = 0; it < 14; it++) { p[0].lerpVectors(a0, a, s / steps); p[n - 1].lerpVectors(b0, b, s / steps);
          for (let i = 0; i < n - 1; i++) { q.subVectors(p[i + 1], p[i]); const l = q.length() || 1e-4, e = (l - seg) / l, wa = i === 0 ? 0 : i === n - 2 ? 1 : .5; p[i].addScaledVector(q, e * wa); p[i + 1].addScaledVector(q, -e * (1 - wa)); }
          for (let i = 2; i < n - 2; i++) { q.subVectors(p[i + 2], p[i - 2]); const l = q.length() || 1e-4, e = (l - seg * 2.7) / l; if (e < 0) { p[i - 2].addScaledVector(q, e * .25); p[i + 2].addScaledVector(q, -e * .25); } } }      // stiff enough not to fold flat
        if (!fallen) for (let i = 1; i < n - 1; i++) { pt.copy(p[i]).sub(board.position).applyQuaternion(inv).divideScalar(S); const top = deck(pt.x, pt.z); if (pt.y < top && pt.y > top - .16) { p[i].addScaledVector(up.set(0, 1, 0).applyQuaternion(board.quaternion), (top - pt.y) * S); } }      // it lies on the board, not in it
        for (let i = 0; i < n; i++) { q.subVectors(p[i], v[i]).divideScalar(h); if (q.length() > 25) q.setLength(25); v[i].copy(q); }
      }
      p[0].copy(a); p[n - 1].copy(b);
    },
  };
}
// Three-piece black tail pad, measured off real ones: 30 cm long and up to 30 wide, hairline gaps, front corners swept back, a taper
// toward the tail, a 26 mm kick with cut corners and a notch in the middle, so the leash can run out to its plug just behind.
function tailPad({ x, len, outline, rocker, thick, rail, pad }) {
  const P = [], C = [], I = [], n = 44, m = 8, a = new THREE.Color('#191d23'), b = new THREE.Color('#3a424d');
  for (const side of [-1, 0, 1]) { const at = P.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const e = i / n, f = j / m, all = Math.min(lerp(.104, .152, e), outline(pad + e * .3 / len) * .80), mid = all * lerp(.30, .36, e), z = side ? side * lerp(mid + .0028, all, f) : lerp(-mid, mid, f), o = Math.abs(z) / all;
      const from = .010 * Math.pow(1 - Math.min(1, o / .3), 1) + .026 * Math.pow(smooth(.66, 1, o), 1.5), to = .300 - .016 * smooth(.34, 1, o), d = from + (to - from) * e, t = pad + d / len, edge = i === 0 || i === n || j === 0 || j === m, cell = (i % 4 < 2) !== (j % 2 < 1);
      const up = edge ? -.002 : .005 + (cell ? .0014 : 0) + .022 * Math.pow(1 - smooth(.004, .062, d), 1.3) + (side ? 0 : .005 * (1 - Math.pow(f * 2 - 1, 2)));
      P.push(x(t), rocker(t) + thick(t) * rail(z / outline(t)) + up, z); const c = cell && !edge ? b : a; C.push(c.r, c.g, c.b); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = at + i * (m + 1) + j, r = q + m + 1; side < 0 ? I.push(q, r, q + 1, q + 1, r, r + 1) : I.push(q, q + 1, r, q + 1, r + 1, r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function carbon({ x, outline, rocker, thick, rail }) {      // the black band just inside each rail that takes the place of a stringer
  const P = [], N = [], I = [], n = 60; let c = 0;
  for (const s of [1, -1]) for (const f of [1, -1]) { for (let i = 0; i <= n; i++) { const t = .012 + i / n * .968, w = outline(t), g = Math.min(.045, w * .3); for (const z of [w - g - Math.min(.016, w * .2), w - g]) { const k = z / w; P.push(x(t), rocker(t) + (f > 0 ? thick(t) * rail(k) + .0016 : -thick(t) * .8 * rail(k) + .007 * (1 - k * k) * Math.sin(t * Math.PI) - .0016), z * s); N.push(0, f, 0); } }
    for (let i = 0; i < n; i++) { const a = c + i * 2; s * f > 0 ? I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } c += (n + 1) * 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
// The fin, traced from the photo of a Pyzel thruster set: a long curved rake, a narrow rounded tip that hangs out behind the base,
// and a hollowed trailing edge. Base 113 mm, 117 deep. Leading edge toward +x, foiled: thickest a third of the way back.
const FIN = [[[108, 587], [128, 540], [150, 500], [180, 450], [215, 400], [259, 347], [310, 300], [357, 262], [405, 230], [447, 207], [490, 189], [540, 174], [590, 167], [640, 175], [675, 192], [691, 217]],
  [[513, 587], [503, 540], [498, 505], [496, 468], [501, 432], [510, 398], [524, 366], [542, 340], [563, 316], [585, 297], [609, 281], [634, 269], [656, 258], [675, 247], [687, 233], [691, 217]]];
function finGeo() {
  const P = [], I = [], k = .113 / 405, W = [[0, 0], [.10, .72], [.32, 1], [.68, .6], [1, 0], [.68, -.6], [.32, -1], [.10, -.72]], n = FIN[0].length, m = W.length;
  for (let i = -1; i < n; i++) { const [a, b] = FIN.map(e => e[Math.max(0, i)]), th = .0052 * Math.pow(1 - Math.max(0, i) / (n - 1), .7); for (const [f, t] of W) P.push((310 - lerp(a[0], b[0], f)) * k, (lerp(a[1], b[1], f) - 587) * k + (i < 0 ? .012 : 0), t * th); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, b, a + m, b, b + m, a + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

const sph = new THREE.SphereGeometry(1, 24, 18), box = new THREE.BoxGeometry(1, 1, 1);

// The body: a real anatomical mesh with 26 bones (see tools/body.py). Each vertex also knows how far along the arm
// or leg it sits and how far above the hairline, so clothes and hair are cut to the body in the shader.
const BONE = Object.fromEntries(RIG.bones.map((b, i) => [b, i])), cacheB = {};
const HAIRLINE = [[0, .060], [.5, .057], [.85, .046], [1.08, .016], [1.3, .004], [1.45, .030], [1.95, .030], [2.15, -.028], [2.5, -.064], [3.2, -.074]];
function bodyParts(sex, id, face) {
  id += FACE.style; if (cacheB[id]) return cacheB[id];
  const n = RIG.n, r = RIG[sex], P = new Float32Array(n * 3), N = new Float32Array(n * 3), t4 = new Float32Array(n * 4), j = k => V(...r[k]), v = V(), a = V(), src = bodies[sex];
  for (let i = 0; i < n * 3; i++) { P[i] = src.p[i] / 32767 * 2; N[i] = src.n[i] / 127; }
  const real = STYLES[FACE.style].real, off = real && gone(), skin = real ? tris.filter((_, i) => { const t = i / 3 | 0; return !(off[t >> 3] >> (t & 7) & 1); }) : shapeHead(P, N, n, r, tris, face);
  const along = (A, M, B) => { const u = M.clone().sub(A), w = B.clone().sub(M), uu = u.lengthSq(), ww = w.lengthSq(); return () => { const f = a.copy(v).sub(M).dot(w) / ww; return f > 0 ? 1 + f : Math.min(1, a.copy(v).sub(A).dot(u) / uu); }; };
  const arm = [along(j('shR'), j('elR'), j('wrR')), along(j('shL'), j('elL'), j('wrL'))], leg = [along(j('thR'), j('knR'), j('anR')), along(j('thL'), j('knL'), j('anL'))], isArm = RIG.bones.map(b => /^(ua|la|hand)/.test(b));
  // The mesh rests with splayed fingers; surfers' hands are soft: fingers closer together and gently curled
  for (const s of 'RL') { const w = j('wr' + s), ax = j('mid' + s).sub(w), len = ax.length(); ax.normalize(); const sd = j('ix' + s).sub(j('pk' + s)); sd.addScaledVector(ax, -sd.dot(ax)).normalize(); const nm = V().crossVectors(ax, sd).multiplyScalar(s === 'R' ? 1 : -1); if (nm.y > 0) nm.negate();
    const hb = BONE['hand' + s], T0 = V(); for (let i = 0; i < n; i++) { let hw = 0; for (let k = 0; k < 4; k++) if (boneOf[i * 4 + k] === hb) hw += weightOf[i * 4 + k] / 255; if (hw < .5) continue; v.fromArray(P, i * 3).sub(w); let x = v.dot(ax), z = v.dot(sd), y = v.dot(nm); const past = Math.max(0, x - len * .95); z *= lerp(1, .74, clamp(x / len)); const th = past * 6.5, rr = 1 / 6.5; if (past > 0) { x = len * .95 + Math.sin(th) * (rr - y); y = rr - Math.cos(th) * (rr - y); }
      v.copy(w).addScaledVector(ax, x).addScaledVector(sd, z).addScaledVector(nm, y); v.toArray(P, i * 3); T0.fromArray(N, i * 3); if (past > 0) { T0.applyAxisAngle(V().crossVectors(ax, nm).normalize(), th); T0.toArray(N, i * 3); } } }
  let wide = 0; const eye = r.eyeC, cz = eye[2] - .088; for (let i = 0; i < n; i++) if (P[i * 3 + 1] > eye[1] + .055) wide = Math.max(wide, Math.abs(P[i * 3]));
  for (let i = 0; i < n; i++) {
    v.fromArray(P, i * 3); let w = 0; for (let k = 0; k < 4; k++) if (isArm[boneOf[i * 4 + k]]) w += weightOf[i * 4 + k] / 255; const s = v.x > 0 ? 1 : 0, on = w > .4;
    t4[i * 4] = on ? Math.max(0, arm[s]()) : -1; t4[i * 4 + 1] = on ? -1 : clamp(leg[s](), -1, 3);
    const th = Math.atan2(Math.abs(v.x), v.z - cz); let q = 0; while (q < HAIRLINE.length - 2 && th > HAIRLINE[q + 1][0]) q++; const [x0, y0] = HAIRLINE[q], [x1, y1] = HAIRLINE[q + 1]; let h = v.y - eye[1] - lerp(y0, y1, smooth(x0, x1, th));
    if (Math.abs(v.x) > wide + .003 && v.y < eye[1] + .05) h = -.03; t4[i * 4 + 2] = h;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('aBone', new THREE.BufferAttribute(boneOf, 4)); g.setAttribute('aWt', new THREE.BufferAttribute(weightOf, 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(t4, 4)); g.setIndex(new THREE.BufferAttribute(skin, 1));
  // A part is the same skin again, only the triangles it needs, lifted off the body
  const part = (keep, lift) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aBone', 'aWt']) o.setAttribute(k, g.attributes[k]); const t = t4.slice(), idx = []; for (let i = 0; i < n; i++) t[i * 4 + 3] = lift(i, t4); for (let i = 0; i < tris.length; i += 3) if (keep(tris[i], t4) && keep(tris[i + 1], t4) && keep(tris[i + 2], t4)) idx.push(tris[i], tris[i + 1], tris[i + 2]); o.setAttribute('aT', new THREE.BufferAttribute(t, 4)); o.setIndex(idx); return o; };
  const waist = r.lo[1] + .055;
  // The scalp as a height map round the middle of the skull, for combing hair along: az 0 forward, + to the surfer's right
  const mid = [0, eye[1] + .022, cz], AZ = 48, EL = 24, map = new Float32Array(AZ * EL); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1] - mid[1], z = P[i * 3 + 2] - cz, d = Math.hypot(x, y, z); if (d > .17 || y < -.13 || Math.abs(x) > wide + .004) continue; const a = (Math.atan2(x, z) / Math.PI / 2 + 1) % 1 * AZ, e = clamp((Math.asin(y / d) / Math.PI + .5) * EL, 0, EL - .01), k = Math.floor(a) % AZ + Math.floor(e) * AZ; map[k] = Math.max(map[k], d); }
  for (let pass = 0; pass < 8; pass++) for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) { const k = a + e * AZ; if (map[k]) continue; let q = 0, c = 0; for (const [da, de] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = map[(a + da + AZ) % AZ + clamp(e + de, 0, EL - 1) * AZ]; if (v) { q += v; c++; } } if (c) map[k] = q / c; }
  const scalp = (az, el) => { const a = ((az / Math.PI / 2) % 1 + 1) % 1 * AZ - .5, e = clamp((el / Math.PI + .5) * EL - .5, 0, EL - 1.001), a0 = Math.floor(a), e0 = Math.floor(e), g3 = (i, j2) => map[(i + AZ) % AZ + Math.min(EL - 1, j2) * AZ]; return lerp(lerp(g3(a0, e0), g3(a0 + 1, e0), a - a0), lerp(g3(a0, e0 + 1), g3(a0 + 1, e0 + 1), a - a0), e - e0); };
  return cacheB[id] = { g, t4, P, N, n, waist, cz, scalp, shorts: (hem, loose) => part((i, t) => t[i * 4] < 0 && t[i * 4 + 1] < hem + .12 && P[i * 3 + 1] < waist + .05, (i, t) => .005 + loose * smooth(-.1, hem, t[i * 4 + 1])), hair: k => part((i, t) => t[i * 4 + 2] > -.02, (i, t) => { const h = t[i * 4 + 2]; return .003 + k * smooth(0, .05, h) * (1 + .5 * smooth(.05, .12, h)); }) };
}

// Hair is combed in tufts: each follows the scalp through a few [az, el, lift] points in degrees and cm, thick at the root
// and tapering to a tip. Together with a thin ink line they read as drawn locks instead of a cap.
function tufts(list, scalp, colour, tip) {
  const P = [], N = [], C = [], I = [], a = V(), b = V(), c = V(), T3 = V(), W3 = V(), O = V(), c0 = new THREE.Color(colour), c1 = new THREE.Color(tip), cc = new THREE.Color(), rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
  list.forEach(({ p, w = .02, th = .55, tipAt = .6, blunt = 0 }, id) => {
    const at3 = (k, o) => { const f = clamp(k) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(f)), u = f - i, g = q => p[clamp(q, 0, p.length - 1)], m = ax => { const A = g(i - 1)[ax], B0 = g(i)[ax], D0 = g(i + 1)[ax], E0 = g(i + 2)[ax]; return .5 * (2 * B0 + (D0 - A) * u + (2 * A - 5 * B0 + 4 * D0 - E0) * u * u + (3 * B0 - A - 3 * D0 + E0) * u * u * u); }, az = m(0) * Math.PI / 180, el = m(1) * Math.PI / 180, rr = scalp(az, el) + m(2) * .01; return o.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).multiplyScalar(rr); };
    const n = 9, seg = 7, base = P.length / 3, tone = .86 + rnd(id) * .26;
    for (let i = 0; i <= n; i++) { const k = i / n; at3(k, a); at3(k + .04, b); at3(k - .04, c); T3.subVectors(b, c).normalize(); O.copy(a).normalize(); W3.crossVectors(T3, O).normalize(); O.crossVectors(W3, T3).normalize();
      const hw = w * Math.max(blunt * k, Math.min(1, .45 + k * 2.4) * Math.pow(Math.max(0, 1 - Math.pow(k, 2.4)), .7)) + .0006; cc.copy(c0).lerp(c1, smooth(tipAt, 1.05, k) * .85).multiplyScalar(tone);
      for (let j = 0; j < seg; j++) { const t = j / seg * Math.PI * 2, ca = Math.cos(t), sa = Math.sin(t); P.push(a.x + W3.x * ca * hw + O.x * sa * hw * th, a.y + W3.y * ca * hw + O.y * sa * hw * th, a.z + W3.z * ca * hw + O.z * sa * hw * th); const nx = W3.x * ca * th + O.x * (sa + .35), ny = W3.y * ca * th + O.y * (sa + .35), nz = W3.z * ca * th + O.z * (sa + .35), l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); C.push(cc.r, cc.g, cc.b);
        if (i < n) { const q = base + i * seg + j, q2 = base + i * seg + (j + 1) % seg; I.push(q, q + seg, q2, q2, q + seg, q2 + seg); } } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
// The cuts. az runs from 0 at the forehead to 180 at the back, el from the horizon to 90 at the crown.
const LINE = z => z < 40 ? 24 - z * .12 : z < 62 ? 19 - (z - 40) * .9 : z < 100 ? 4 : lerp(4, -20, smooth(100, 125, z));      // where the forehead and temples end
const HAIRCUTS = {
  pony(j) { const o = []; for (const s of [1, -1]) { for (let i = 0; i < 9; i++) { const z = 3 + i * 14; o.push({ p: [[s * z, LINE(z) + j(i, 1.5), -.15], [s * (z + 9), LINE(z) + 15, .8], [s * Math.min(172, z + 62), 42 - i * 1.5, 1.2], [s * 176, 22, .7]], w: .021, th: .42, tipAt: 9 }); }
      for (let i = 0; i < 4; i++) o.push({ p: [[s * (118 + i * 14), -26 + i * 2, -.1], [s * (132 + i * 11), -6, .7], [s * (152 + i * 6), 10, .9], [s * 176, 20, .7]], w: .019, th: .42, tipAt: 9 });
      o.push({ p: [[s * 14, 25, .2], [s * 34, 24, 1.6], [s * 54, 4, 1.7], [s * 54, -24 + s * 5, 1.5]], w: .0095, th: .6, tipAt: .4 }, { p: [[s * 40, 18, .2], [s * 60, 8, 1.0], [s * 70, -8, 1.0], [s * 73, -24, .8]], w: .006, th: .6, tipAt: .4 }); } return o; },
  long(j) { const o = []; for (const s of [1, -1]) { for (let i = 0; i < 8; i++) { const e0 = [44, 58, 74, 88, 88, 88, 88, 80][i], a0 = i < 3 ? s * 4 : s * (i * 22 - 40), a1 = s * (44 + i * 17), low = i < 2 ? -46 : -40; o.push({ p: [[a0, e0, .5], [a1 * .82, 52, 1.7], [a1, 16, 1.9], [a1 * 1.02, -14, 2.0], [a1 * 1.03, low + j(i, 7), 1.9 + j(i + 9, .5)]], w: .0245 - (i ? 0 : .007), th: .42, tipAt: .5 }); }
      o.push({ p: [[s * 5, 43, .5], [s * 34, 36, 1.9], [s * 50, 6, 2.0], [s * 47, -30, 2.0], [s * 41, -52, 1.6]], w: .011, th: .6, tipAt: .45 }); } return o; },
  mop(j) { const o = [], side = [[-26, 46, .3], [-6, 40, 2.0], [22, 24, 2.1], [40, 8, 1.7]]; o.push({ p: side, w: .020, th: .5, tipAt: .3 }, { p: [[-34, 50, .4], [-22, 42, 2.0], [-6, 27, 1.9], [8, 14, 1.6]], w: .016, th: .5, tipAt: .3 }, { p: [[-30, 48, .4], [-40, 36, 1.8], [-50, 18, 1.8], [-56, -2, 1.7]], w: .018, th: .5, tipAt: .3 }, { p: [[-22, 58, .4], [8, 46, 2.3], [38, 34, 2.2], [56, 12, 1.9], [62, -8, 1.8]], w: .021, th: .5, tipAt: .3 });
      for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const a1 = s * (52 + i * 15.5); o.push({ p: [[s * (10 + i * 19), 80 - (i % 3) * 8, .8], [a1 * .93, 48 + j(i, 5), 2.4], [a1, 14 + j(i + 3, 6), 2.1], [a1 + s * j(i + 5, 8), -16 - (i > 2 ? 14 : 2) + j(i, 9), 2.0 + j(i + 7, .8)]], w: .0225, th: .5, tipAt: .32 }); } for (let i = 0; i < 6; i++) o.push({ p: [[i * 60, 84, 1.0], [i * 60 + 20, 66, 2.8], [i * 60 + 34, 46, 2.6 + j(i, .8)]], w: .019, th: .55, tipAt: .3 }); return o; },
  crop(j) { const o = []; for (let e = 0; e < 7; e++) { const el = 86 - e * 9.6, n = Math.max(1, Math.round(17 * Math.cos(el * Math.PI / 180) + 2)); for (let i = 0; i < n; i++) { const az = i / n * 360 + e * 23 + j(i + e * 7, 9), f = Math.abs(((az + 180) % 360 + 360) % 360 - 180); if (el < LINE(f) + 5 || (f >= 50 && el < 30)) continue; const s = j(i * 3 + e, 1) > 0 ? 1 : -1, big = 1 - smooth(60, 28, el) * .45, fw = f < 55 ? -5 : 0; o.push({ p: [[az, el, .1], [az + s * 9 / Math.max(.35, Math.cos(el * Math.PI / 180)), el + 6, 1.5 * big], [az + s * 15 / Math.max(.35, Math.cos(el * Math.PI / 180)), el - 3 + fw, 1.9 * big], [az + s * 5 / Math.max(.35, Math.cos(el * Math.PI / 180)), el - 9 + fw, 1.25 * big]], w: .0135, th: .8, tipAt: .5, blunt: .35 }); } } return o; },
};

export function makeRider(who, cold, wear = {}) {
  const real = STYLES[FACE.style].real, id = PEOPLE[who] ? who : 'noa', P0 = PEOPLE[id], L = { ...P0, ...(COLOURS[wear.col]?.top ? COLOURS[wear.col] : {}) }, cut = CUTS[wear.cut]?.leg ? CUTS[wear.cut] : cold ? CUTS.full : P0.sex === 'f' ? { sleeve: 1.85, leg: .30 } : { sleeve: .56, leg: .80, loose: true };
  if (real) Object.assign(L, REAL[id], { skin: toneOf(id) || L.skin }); cold = !!cut.suit; const print = Math.max(0, Object.keys(PATTERNS).indexOf(wear.pat));
  const fem = L.sex === 'f', group = new THREE.Group(), line = hull(.0068, '#4a3b38'), thin = hull(.0045, '#4a3b38'), mats = [], own = [], inks = [];
  const S = 1.12, rig = RIG[L.sex], RJ = Object.fromEntries(Object.entries(rig).map(([k, v]) => [k, V(...v).multiplyScalar(S)])), BP = bodyParts(L.sex, L.name, L.face), scale = fem ? .94 : 1;      // a touch larger than life so the pose reads
  const add = (geo, hex, parent = group, opt = {}) => {
    const { ink = line, ...o2 } = opt, mat = hex ? toon(hex, { rim: .7, ...o2 }) : toon('#ffffff', { rim: .7, colors: true, ...o2 }); mat.uniforms.uSun = SUN; mat.uniforms.uShadow = SHADE; mats.push(mat); const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false; if (ink) { const o = new THREE.Mesh(geo, ink); o.frustumCulled = false; m.add(o); } parent.add(m); return m;
  };
  const upright = (o, lean) => { o.copy(N).multiplyScalar(.66).addScaledVector(UP, .42).addScaledVector(R, lean * .95 * T.lean).normalize(); if (o.y < .7) o.y = .46 + .24 * Math.exp((o.y - .7) / .24); return o.normalize(); };      // where the body stands over a board that lies like this
  const board = new THREE.Group(); group.add(board); const kind = boardOf(wear.board), Bd = shaped(kind), { len: LEN, x: BX, outline, deck: deckAt, hull: hullAt } = Bd;
  add(boardShape(Bd), '#ffffff', board, { rim: 0 }); kind.carbon ? add(carbon(Bd), '#23282e', board, { rim: 0, ink: null }) : add(stringer(Bd), '#b9834a', board, { rim: 0, ink: null });
  add(tailPad(Bd), null, board, { rim: 0, ink: null });
  add(paint([[new THREE.CylinderGeometry(1, 1, 1, 14), '#20252d', at(BX(Bd.plug), deckAt(Bd.plug), 0, .014, .005, .014)], [new THREE.CylinderGeometry(1, 1, 1, 12), '#8d959d', at(BX(Bd.plug), deckAt(Bd.plug) + .002, 0, .0075, .005, .0075)]]), null, board, { rim: 0, ink: null });      // the plug the leash is tied to
  // A thruster as shapers set it up: the middle fin ends 8 cm from the tail, the side fins 28 cm, 29 mm in from the rail, noses toed in, tips splayed out
  const fg = finGeo(), mid = ((kind.notch ? kind.notch + .035 : .083) + .057) / LEN, fwd = .337 / LEN, off = outline(fwd) - .029, belly = (t, z) => Bd.rocker(t) - Bd.thick(t) * .8 * Bd.rail(z / outline(t)) + .003;
  add(paint([[fg, '#20252d', at(BX(mid), belly(mid, 0), 0, 1, 1, 1, 0, 0, Math.atan2(belly(mid + .02, 0) - belly(mid - .02, 0), .04 * LEN))], ...[1, -1].map(s => [fg, '#20252d', at(BX(fwd), belly(fwd, off), off * s, 1, 1, 1, -.113 * s, .057 * s, Math.atan2(belly(fwd + .02, off) - belly(fwd - .02, off), .04 * LEN))])]), null, board, { ink: thin });

  // Body, shorts and hair share one set of bones
  const skinC = L.skin, topC = cold ? L.suit : L.top, C3 = h => ({ value: new THREE.Color(h) }), hem = cut.leg, dye = h => C3(calm(h, .74, .05));      // cloth in the same calm paints as the sea and sky
  const bones = { uQ: { value: RIG.bones.map(() => new THREE.Vector4(0, 0, 0, 1)) }, uD: { value: RIG.bones.map(() => new THREE.Vector4()) }, uS: { value: S }, uPuff: { value: 1 },
    cSkin: C3(skinC), cTop: dye(topC), cYoke: dye(L.top), cShort: dye(cold ? L.suit : L.short), cTrim: dye(L.trim), cHair: C3(L.hairC), cLip: C3(L.lip), cBrow: C3(L.brow), uFace: { value: new THREE.Vector4(L.face.eye, L.face.smile, L.face.freckles || 0, L.face.stubble || 0) }, uFem: { value: fem ? 1 : 0 }, uPart: { value: { long: .024, mop: 0, pony: .002, crop: .001 }[L.hair] }, uFade: { value: L.hair === 'crop' ? .5 : L.hair === 'pony' ? .22 : 0 }, uEye: { value: V(...rig.eyeC) }, uMouth: { value: V(...rig.mouth) },
    cPat: dye(L.trim), uPat: { value: print }, uCut: { value: new THREE.Vector4(cut.sleeve, hem, BP.waist, rig.eyeRad[0]) }, uNeck: { value: rig.neck[1] + .030 }, uYoke: { value: cold ? 1 : 0 }, uHairZ: { value: BP.cz } };
  const skinned = (geo, kind, opt, more) => {
    const mat = toon('#ffffff', { rim: .7, spec: .8, ...opt }), ink = hull(real ? .0038 : .0068, '#4a3b38'); inks.push(ink);
    for (const x of [mat, ink]) { x.defines = { ...x.defines, SKIN: kind, ...(real ? { REAL: 1 } : {}), ...(more ? { HEAD: 1 } : {}) }; if (more) Object.assign(x.uniforms, more); Object.assign(x.uniforms, bones); mats.push(x); if (more) x.side = THREE.DoubleSide; if (kind === 1) x.side = x === mat ? THREE.DoubleSide : THREE.BackSide; } mat.uniforms.uSun = SUN; mat.uniforms.uShadow = SHADE;
    for (const x of more ? [mat] : [mat, ink]) { const o = new THREE.Mesh(geo, x); o.frustumCulled = false; group.add(o); }
  };
  skinned(BP.g, 0); if (cut.loose) { const s = BP.shorts(hem, .028); own.push(s); skinned(s, 1, { spec: 0 }); }
  if (!real) { const h = BP.hair({ crop: .007, mop: .010, pony: .006, long: .008 }[L.hair]); own.push(h); skinned(h, 2, { spec: 0, rim: .25 }); }
  const strap = add(new THREE.CylinderGeometry(.047, .043, .045, 16), L.trim, group, { ink: thin });
  // A 6 ft leash: a thick end at the cuff, thin cord, and the flat rail saver at the plug
  const cord = loft(Array.from({ length: 34 }, (_, i) => { const k = i / 33; return [k, k < .05 ? .009 : k > .88 ? .010 : .0062, k < .05 ? .009 : k > .88 ? .0035 : .0062, 0, k < .05 || k > .88 ? '#20252d' : L.trim]; }), 1.83, 5), rope = leash(1.83 * S); cord.mesh = add(cord.g, null, group, { rim: 0, ink: null });

  // Eyes sit in the sockets of the mesh. Local axes here: x forward, y up, z to the surfer's right.
  const head = new THREE.Group(); group.add(head); const hl = (x, y, z) => [z - rig.head[2], y - rig.head[1], -x], er = rig.eyeRad[0];
  const mask = new THREE.Group(); mask.rotation.y = Math.PI / 2; head.add(mask); let looks;
  if (real) { const geo = headGeometry(id, { N: BP.N, boneOf, weightOf, t4: BP.t4}); skinned(geo.g, 0, {}, { uSkin: { value: skinMap(id) } }); looks = realHead(id, L, rig, geo, [0, rig.eyeC[1] + .022, BP.cz]); looks.group.position.set(-rig.head[0], -rig.head[1], -rig.head[2]); mask.add(looks.group); mats.push(...looks.mats); own.push(...looks.own); }
  else { looks = drawnFace(L, BP.P, BP.N, BP.n, rig.eyeC, S); looks.mesh.position.set(-rig.head[0], -rig.head[1], -rig.head[2]); mask.add(looks.mesh); mats.push(looks.mat); own.push(looks.g); }
  let mood = 0, moodT = 0, blink = 2, handOn = false;
  const hairInk = hull(.0045, '#' + new THREE.Color(L.hairC).multiplyScalar(.52).getHexString()); inks.push(hairInk);
  const own0 = who.length * 3.1; const skull = V(...hl(0, rig.eyeC[1] + .022, BP.cz)), H = L.hairC;
  if (L.hair === 'pony' && !real) add(paint([[sph, L.trim, at(skull.x - .112, skull.y + .035, 0, .017, .024, .024)]]), null, head, { ink: thin });
  if (!real) { const jit = (i, a) => { const s = Math.sin(i * 78.233 + own0) * 43758.5; return ((s - Math.floor(s)) * 2 - 1) * a; }; const h = new THREE.Group(); h.position.copy(skull); head.add(h); add(tufts(HAIRCUTS[L.hair](jit), BP.scalp, H, L.tip), null, h, { spec: .25, rim: .2, ink: hairInk }); }
  // Loose hair hangs from the head as weighted strands and lags behind every move
  const lock = (r, n) => loft(Array.from({ length: n }, (_, i) => { const k = i / (n - 1), w = r * Math.sin(Math.PI * Math.pow(.10 + k * .88, .62)); return [k, w + .002, w * .7 + .002, 0, '#' + new THREE.Color(H).lerp(new THREE.Color(L.tip), smooth(.35, 1, k) * .8).getHexString()]; }), .4, 9);
  // [back, up, right, width, link length, how far the roots push it off the head]
  const LOCKS = { pony: [[-.122, .038, 0, .030, .100, 9], [-.120, .034, .014, .024, .088, 7], [-.120, .034, -.014, .024, .092, 7], [-.124, .028, .004, .020, .074, 5]],
    long: [[-.100, -.035, 0, .034, .080, 3], [-.092, -.03, .035, .030, .078, 3], [-.092, -.03, -.035, .030, .078, 3], [-.072, -.035, .060, .024, .070, 2], [-.072, -.035, -.060, .024, .070, 2], [-.035, -.045, .076, .018, .066, 1], [-.035, -.045, -.076, .018, .066, 1]],
    mop: [[-.095, -.03, 0, .024, .025, 5], [-.085, -.025, .040, .022, .025, 5], [-.085, -.025, -.040, .022, .025, 5], [-.055, -.02, .070, .018, .023, 4], [-.055, -.02, -.070, .018, .023, 4]], crop: [] };
  const tmpR = V(), headV = V(); const strands = LOCKS[L.hair].map(([x, y, z, w, step, push]) => { const l = lock(w, 11); if (!real) add(l.g, null, group, { spec: .25, rim: .25, ink: hairInk }); return { l, push, o: V(skull.x + x, skull.y + y, skull.z + z), step, p: Array.from({ length: 5 }, () => V()), v: Array.from({ length: 5 }, () => V()) }; });

  const J = {}; for (const k of ['ff', 'fb', 'hip', 'chest', 'head', 'sf', 'sb', 'hf', 'hb', 'kf', 'kb', 'ef', 'eb']) J[k] = V();
  const F = V(1, 0, 0), N = V(0, 1, 0), R = V(0, 0, 1), B = V(0, 1, 0), D = V(), C = V(), a = V(), b = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), bq = new THREE.Quaternion();
  const bk = V(), hf = V(.4, 0, -.2), hb = V(-.4, 0, 0), t1 = V(), t2 = V(); const ease = {}; const pose = POSES.neutral.slice(), poseV = pose.map(() => 0), hfV = V(), hbV = V(), wf1 = V(), wb1 = V(), own1 = who.charCodeAt(0) * 1.7; const q0 = new THREE.Quaternion(), AXIS = V(1, 0, 0); let duck = 0, shove = 0, aside = 0, after = 0, lastCr = 0, crV = 0, lastUp = 0, upV = 0, gaze = 0, lastBack = -.62, hop = 0, twist = 0, hipTurn = 0, eyes = 0, time = 0, wipeAt = null, fresh = true;
  const ik = (out, from, to, l1, l2, pole) => {        // the middle joint of a two-bone limb; pulls "to" in if out of reach
    t1.subVectors(to, from); let d = t1.length(); const max = (l1 + l2) * .995; if (d > max) { t1.multiplyScalar(max / d); to.copy(from).add(t1); d = max; }
    t1.divideScalar(d); const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); out.copy(from).addScaledVector(t1, k).addScaledVector(t2, h);
  };
  // --- skeleton ---
  const SHW = Math.abs(rig.shR[0]), Q = {}, X = {}, PIV = {}, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), xa = V(), ya = V(), za = V(), PV = { pelvis: 'hip', lo: 'lo', mid: 'mid', hi: 'hi', neck: 'neck', head: 'head', clav: 'clav', ua1: 'sh', ua2: 'sh', la1: 'el', la2: 'el', hand: 'wr', ul1: 'th', ul2: 'th', shin: 'kn', foot: 'an' };
  for (const k of RIG.bones) { Q[k] = new THREE.Quaternion(); X[k] = V(); const s = /[RL]$/.test(k) ? k.slice(-1) : ''; PIV[k] = PV[s ? k.slice(0, -1) : k] + s; }
  const TURN = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)));
  const frame = (o, up, fwd) => { ya.copy(up).normalize(); za.copy(fwd).addScaledVector(ya, -fwd.dot(ya)).normalize(); xa.crossVectors(ya, za); return o.setFromRotationMatrix(m.makeBasis(xa, ya, za)); };      // the mesh rests upright, facing +z
  const basis2 = (o, dir, n) => { ya.copy(dir).normalize(); xa.copy(n).addScaledVector(ya, -n.dot(ya)).normalize(); za.crossVectors(xa, ya); return o.setFromRotationMatrix(m.makeBasis(xa, ya, za)); };
  const rest = (A, M, B2, n) => { const u = V().subVectors(RJ[M], RJ[A]), l = V().subVectors(RJ[B2], RJ[M]); return [basis2(new THREE.Quaternion(), u, n).invert(), basis2(new THREE.Quaternion(), l, n).invert(), u.normalize()]; };
  const armN = {}, legN = {}, palm = {};
  for (const s of 'RL') {
    armN[s] = rest('sh' + s, 'el' + s, 'wr' + s, V().crossVectors(V().subVectors(RJ['el' + s], RJ['sh' + s]), V().subVectors(RJ['wr' + s], RJ['el' + s])).normalize()); legN[s] = rest('th' + s, 'kn' + s, 'an' + s, V(1, 0, 0));
    const hd = V().subVectors(RJ['mid' + s], RJ['wr' + s]); palm[s] = basis2(new THREE.Quaternion(), hd, V().crossVectors(hd, V().subVectors(RJ['ix' + s], RJ['pk' + s])).multiplyScalar(s === 'L' ? 1 : -1)).invert();
  }
  const limb = (b1, b2, b3, parent, A, M, E, pole, ra, rm, re, R0) => {      // aim a two-bone limb; the first half of the upper bone takes only part of the twist
    const al = V().subVectors(E, A).normalize(), hinge = V().crossVectors(V().copy(pole).addScaledVector(al, -pole.dot(al)), al).normalize(), u = V().subVectors(M, A).normalize(), l = V().subVectors(E, M).normalize();
    basis2(Q[b2], u, hinge).multiply(R0[0]); basis2(Q[b3], l, hinge).multiply(R0[1]);
    q3.setFromUnitVectors(ya.copy(R0[2]).applyQuaternion(Q[parent]), u).multiply(Q[parent]); Q[b1].slerpQuaternions(q3, Q[b2], .45); X[b1].copy(A); X[b2].copy(A); X[b3].copy(M);
  };
  const AF = V(), AR = V(), locA = (out, o, f, u, r) => out.copy(o).addScaledVector(AF, f).addScaledVector(B, u).addScaledVector(AR, r);
  const loc = (out, o, f, u, r) => out.copy(o).addScaledVector(F, f).addScaledVector(B, u).addScaledVector(R, r);

  return {
    group, rope: rope.points, J, F, N, R, B, C, looks, name: L.name, get fall() { return wipeAt; }, get handOn() { return handOn; }, hand: () => J.hb, dispose() { group.traverse(o => o.geometry && o.geometry !== sph && o.geometry !== BP.g && o.geometry.dispose()); for (const m of mats) m.dispose(); }, reset() { for (const k in ease) delete ease[k]; wipeAt = null; duck = shove = aside = 0; fresh = true; group.visible = true; },
    update(r, dt) {
      time += dt; const st = r.state, H = r.wave.H;
      const tz = r.tan[0], ty = r.tan[1], G = st === 'air' || r.grabKind === 'Rail' ? GRAB[r.grabKind] : null, gr = G ? smooth(0, 1, r.grab) : 0, shown = r.head + (r.revert || 0) + (r.whirl || 0) + (G ? G.yaw * gr : 0), ch = Math.cos(shown), sh = Math.sin(shown);
      if (st === 'wipe') { if (!wipeAt) wipeAt = { t: 0, wet: -1, c: C.clone(), b: C.clone(), v: V(r.v * ch * .6, 1.5, 2.2), roll: 0, spin: 4.5, broll: 0, splash: 0, dip: 0 }; }
      if (!wipeAt) {
        // Board frame: along the heading, sitting on the water, or tipped back in the air
        if (st === 'air') { const k = clamp(r.stateT * 2.2); a.set(ch, sh * lerp(ty, .35, k), sh * lerp(tz, -.95, k)); b.set(0, lerp(r.normal[1], 1, k), lerp(r.normal[0], .55, k)); if (G) { a.normalize(); b.addScaledVector(a, -a.dot(b)).normalize(); a.addScaledVector(b, G.pitch * gr).normalize(); b.addScaledVector(a, -a.dot(b)).normalize(); b.addScaledVector(t1.crossVectors(a, b), G.roll * gr); } }
        else {
          const e = .5, p0 = r.point(r.s - ch * e, clamp(r.u - sh * e / r.metric, -1.3, 1)), p1 = r.point(r.s + ch * e, clamp(r.u + sh * e / r.metric, -1.3, 1));
          a.set(ch * e * 2, p1[1] - p0[1], p1[0] - p0[0]); if (r.gone) a.set(ch * e * 2, r.sea(r.s + ch * e, r.pos[0] - sh * e) - r.sea(r.s - ch * e, r.pos[0] + sh * e), -sh * e * 2); if (a.lengthSq() < .1) a.set(ch, sh * ty, sh * tz); b.set(0, r.normal[1], r.normal[0]);
          if (r.top > 0 && !r.gone) { a.y *= 1 - r.top; a.z *= 1 - r.top * .7; }
        }
        a.normalize(); b.addScaledVector(a, -a.dot(b)).normalize(); a.addScaledVector(b, -(r.foot || 0) * .07 + (r.tip || 0) + (st === 'ride' && r.turn < 0 && r.u > .7 ? -r.turn * .035 : 0)).normalize(); b.addScaledVector(a, -a.dot(b)).normalize();   // back-foot weight lifts the nose
        const k = fresh ? 1 : Math.min(1, dt * 16); fresh = false;
        t1.crossVectors(a, b).normalize(); b.addScaledVector(t1, r.lean * .85 + (r.rock || 0)).normalize(); if (b.y < .22 && st !== 'air') { b.y = .22 + (b.y - .22) * .2; b.addScaledVector(a, -a.dot(b)).normalize(); }   // the deck never rolls past upright
        t1.crossVectors(a, b).normalize();
        bq.setFromRotationMatrix(m.makeBasis(a, b, t1)).normalize(); if (k === 1) q.copy(bq); else { q.copy(q0); if (q.dot(bq) < 0) bq.set(-bq.x, -bq.y, -bq.z, -bq.w); const gap = 4 * Math.asin(Math.min(1, Math.hypot(q.x - bq.x, q.y - bq.y, q.z - bq.z, q.w - bq.w) / 2)); if (gap > 1e-5) q.slerp(bq, Math.min(k, dt * 9 / gap)).normalize(); }      // a board has weight: it never whips round
        { const [d, o, wide] = r.room || [0, 0, 0], ease = (v, to) => v + (to - v) * Math.min(1, dt * (to > v ? 45 : 6)); duck = ease(duck, d); shove = ease(shove, o); aside = ease(aside, wide); if (duck > .005) { bq.setFromAxisAngle(AXIS, duck); q0.copy(q); q.premultiply(bq); } else q0.copy(q); }      // tip out from under the overhanging water
        F.set(1, 0, 0).applyQuaternion(q); N.set(0, 1, 0).applyQuaternion(q); R.set(0, 0, 1).applyQuaternion(q);
        if (st !== 'air') {      // the board stays under the feet: up in the lip it tips no further than the body over it can follow
          upright(t1, r.lean); const far = Math.acos(clamp(N.dot(t1), -1, 1)), most = .6 + .25 * Math.tanh(Math.max(0, far - .6) / .25); if (far > .6) { t2.crossVectors(N, t1).normalize(); bq.setFromAxisAngle(t2, far - most); q.premultiply(bq); F.set(1, 0, 0).applyQuaternion(q); N.set(0, 1, 0).applyQuaternion(q); R.set(0, 0, 1).applyQuaternion(q); }
        }
        C.set(r.s, r.pos[1] + r.normal[1] * shove, r.pos[0] + r.normal[0] * shove + aside).addScaledVector(N, .07 + (r.bob || 0));
        if (st === 'paddle') C.y += .05; if (st === 'air' && r.kick) C.addScaledVector(F, .55 * smooth(0, 1, r.kick));
      } else {
        // Off the board and into the water, not along the top of it. You go under and stop, the whitewater rolls over you and
        // carries you in toward the beach, and then you come up for air.
        const w = wipeAt, c = w.c, W = r.wave, sn = x => W.sn(x), g = (x, z) => { const h = W.hollowS(x), k = H * W.size(W.broke + x), u = faceUnder(sn(x), z / H, h); return (u < .98 ? face(sn(x), u, h)[1] : heightAt(sn(x), z / H, h)) * k; };      // the water you would fall into: never the roof of the barrel
        w.t += dt; w.splash = 0; c.x += (w.v.x - W.peel) * dt;
        if (w.wet < 0) { w.v.y -= 9.8 * dt; c.y += w.v.y * dt; c.z += w.v.z * dt; const y = g(c.x, c.z); if (c.y <= y && w.v.y < 0) { w.wet = 0; w.splash = 1; w.dip = w.v.y * .8; } }
        else {
          w.wet += dt; const k = w.wet, s1 = sn(c.x), h = W.hollowS(c.x), done = lerp(smooth(-1.4, -3.4, s1), smooth(-4, -5.6, s1), clamp(h)), hold = lerp(Math.max(face(s1, .12, h)[0], lipAt(s1, 1, h)[0]), face(s1, lerp(.16, 0, smooth(.8, 1.7, k)), h)[0], done) * H + 1.8 * smooth(.6, 1.4, k);      // out ahead of the foam by the time you are up
          w.v.x *= Math.exp(-dt * 4.5); const vz = clamp((hold - c.z) * 4, -6, lerp(4, 13, smooth(.35, .8, k))); w.v.z += (vz - w.v.z) * Math.min(1, dt * 7); c.z += w.v.z * dt;
          const deep = lerp(lerp(-.55, -.8, smooth(.1, .5, k)), .16, smooth(.95, 1.6, k)) + Math.sin(k * 4) * .08, y = g(c.x, c.z) + deep; w.dip += ((y - c.y) * 26 - w.dip * 8.5) * dt; c.y += w.dip * dt; if (c.y < y - .7) c.y = y - .7; if (c.y > y + .35) c.y = y + .35;
          if (k > 1.25 && !w.up) { w.up = true; w.splash = .5; }      // breaks the surface
        }
        w.spin += ((w.wet < 0 ? 4.5 : w.wet < 1.1 ? 7 : lerp(5.5, 0, smooth(1.0, 1.9, w.wet))) - w.spin) * Math.min(1, dt * 6); w.roll += w.spin * dt; if (w.wet > 1.6) { const up = Math.round(w.roll / 6.283) * 6.283; w.roll += (up - w.roll) * Math.min(1, dt * 5); }      // and comes up head first
        // The board is on its leash: never more than a leg rope away, skipping about on top of the foam
        const bx = c.x + 1.1 + Math.sin(w.t * 2.3) * .7, bz = c.z + .9 + Math.cos(w.t * 1.7) * .6; w.b.x += (bx - w.b.x) * Math.min(1, dt * 3.2); w.b.z += (bz - w.b.z) * Math.min(1, dt * 3.2); const by = g(w.b.x, w.b.z) + .02 + Math.sin(w.t * 3.1) * .07 + (w.t < .6 ? Math.sin(w.t / .6 * Math.PI) * .7 : 0); w.b.y += (by - w.b.y) * Math.min(1, dt * 9); { const d = w.b.distanceTo(c), most = 1.45 * S; if (d > most) w.b.lerp(c, 1 - most / d); }      // no further than the leash lets it
        w.broll += dt * lerp(6.5, .4, smooth(.4, 2.2, w.t)); C.copy(c);
      }
      line.uniforms.uHull.value = .0068 * T.outline; thin.uniforms.uHull.value = .0045 * T.outline;
      for (const i of inks) i.uniforms.uHull.value = .006 * T.outline;
      board.position.copy(C); board.quaternion.copy(q); board.scale.setScalar(S);
      if (wipeAt) { board.position.copy(wipeAt.b); const flat = smooth(1.6, 2.8, wipeAt.t); board.rotateX(wipeAt.broll * (1 - flat) + Math.sin(wipeAt.t * 3) * .25); board.rotateY(wipeAt.broll * .45); }

      // Which shape is the body in? Weights for each, then one blended pose.
      // The body runs ahead of the board: it answers what the surfer wants before the board has turned.
      const soft = (k, v, rate) => { const e = ease[k] ||= [v, v], f = Math.min(1, dt * rate / Math.min(1.4, T.loose)); e[0] += (v - e[0]) * f; e[1] += (e[0] - e[1]) * f; return e[1]; };      // muscles take a moment to answer: twice-smoothed, so nothing starts or stops dead
      const lean = soft('lean', r.lean, 26), foot = soft('foot', r.foot, 22), stance = soft('stance', r.stance || 0, 18), wants = soft('want', clamp(r.want, -2.6, 2.6), 26), turns = soft('turn', r.turn, 34);
      const riding = st === 'ride', live = riding && !r.tubed, sgn = clamp((turns * .5 + wants * .5) / 2.2, -1, 1), td = Math.max(dt, .004);
      crV += ((clamp(r.crouch, -.04, 1) - lastCr) / td - crV) * Math.min(1, dt * 14); lastCr = clamp(r.crouch, -.04, 1);
      after = Math.max(after * Math.exp(-dt * 2.6), Math.max(0, -sgn));
      const w = { neutral: .5 + (riding && !r.tubed ? 1.5 * (1 - Math.min(1, Math.abs(sgn) * 1.6)) : 0), sink: 0, rise: 0, bottom: 0, drive: 0, climb: 0, top: 0, cut: 0, settle: 0, drop: 0, tube: 0, air: 0, float: 0, lay: 9 * (r.laid || 0), arch: 9 * (r.arch || 0), arms: 14 * (r.armsUp || 0), calm: 14 * (r.calm || 0), both: 14 * (r.both || 0) };
      if (riding && r.tubed) w.tube = 3;
      else if (riding) {
        const wrap = smooth(-1.1, -1.7, r.head), up = smooth(.15, .75, r.course), low = 1 - smooth(.5, .85, r.u), into = Math.max(0, sgn), off = Math.max(0, -sgn), calm = 1 - Math.abs(sgn) * .7;
        w.bottom = 2.6 * into * low * (1 - up * .75); w.drive = 2.4 * into * up + 1.1 * up * smooth(.9, .2, r.crouch) * calm * (1 - smooth(.7, .95, r.u));
        w.top = 3 * off * smooth(.3, .6, r.u) * (1 - wrap); w.cut = 3 * off * wrap; w.settle = 2.2 * Math.max(0, after - off) * (1 - into);
        w.climb = .8 * up * calm; w.drop = 1.1 * smooth(-.15, -.6, r.course) * calm;
        w.rise = 2.2 * clamp(-crV * .38) * (1 - off); w.sink = (1.3 * clamp(crV * .35) + .7 * smooth(.45, 1, r.crouch)) * calm;
      } else if (st === 'air') w.air = 3; else if (st === 'float') w.float = 3; else w.drop = 1;
      let sum = 0; for (const k in w) sum += w[k];
      // Every part is a soft spring with its own weight: shoulders arrive first, then the trunk, and each a touch late and a touch over
      const hd0 = Math.min(dt, .034), n2 = hd0 > .012 ? Math.ceil(hd0 / .012) : 1, hh = hd0 / n2;
      for (let i = 0; i < pose.length; i++) { let v = 0; for (const k in w) v += w[k] * POSES[k][i]; v /= sum; const wn = (i === 7 ? 12 : i === 0 || i === 8 ? 7.5 : 10) / T.loose; for (let n = 0; n < n2; n++) { poseV[i] += ((v - pose[i]) * wn * wn - poseV[i] * 1.5 * wn) * hh; pose[i] += poseV[i] * hh; } }
      const [shift, lf, lu, lr, tf, tu, tr, turnOut, fold, up1] = pose, wav = (f, k) => Math.sin(time * f + k + own1) * .6 + Math.sin(time * f * 1.73 + k * 2.1 + own1) * .4;      // nobody holds perfectly still
      // Order of a turn: eyes, shoulders, hips, and the board last
      const lead = clamp(wants * .4, -1, 1) * (live ? 1 : .3);
      eyes += (lead - eyes) * Math.min(1, dt * 15 / T.loose); twist += (lead - twist) * Math.min(1, dt * 9 / T.loose); hipTurn += (lead - hipTurn) * Math.min(1, dt * 5.5 / T.loose);

      const air = st === 'air', cr = clamp(r.crouch, -.04, 1), wf = shift + foot * .22 + (riding ? wav(1.1, 0) * .05 : 0), roll = live ? sgn * .05 + wav(.8, 2) * .012 : wav(.9, 2) * .014;
      B.copy(N).multiplyScalar(.66).addScaledVector(UP, air ? .35 : .42).addScaledVector(R, lean * .95 * T.lean - (r.rock || 0) * .9).normalize(); B.set(soft('bx', B.x, 34), soft('by', B.y < .70 ? .46 + .24 * Math.exp((B.y - .70) / .24) : B.y, 34), soft('bz', B.z, 34)).normalize(); if (r.laid > .01) {      // lying back: stretched out along the water itself, wherever the wall goes, and never into it
        t2.copy(F).setY(0).normalize(); t1.crossVectors(t2, UP).addScaledVector(t2, -.25).normalize(); let up = -9; for (const f of [.5, 1, 1.4]) up = Math.max(up, (r.below(C.x + t1.x * S * f, C.z + t1.z * S * f)[1] + .3 * S - C.y) / (S * f));
        t1.y = soft('lay', clamp(up, .1, 1.6), 26); B.lerp(t1.normalize(), .85 * smooth(0, 1, r.laid)).normalize(); }
       D.copy(R).negate();   // nobody lies flatter than this and stays on
      // Back foot over the fins, front foot just behind the middle of the board; in the tube the back foot steps up
      // and in trim, forward to hold speed; hard on the tail to stall. It lifts a little while it travels.
      const pivot = soft('tail', st === 'ride' ? r.tail || 0 : 0, 24), back = lerp(Math.max(Bd.foot, -.64 * LEN / 1.82 + (stance > 0 ? stance * .24 : stance * .13)), Bd.foot, pivot), moved = Math.abs(back - lastBack) / Math.max(dt, .004); lastBack = back; hop += (clamp(moved * .5) - hop) * Math.min(1, dt * 14);
      J.ff.copy(C).addScaledVector(F, FRONT).addScaledVector(N, deckAt(FRONT / LEN + .485) + rig.anR[1] - .004); J.fb.copy(C).addScaledVector(F, back).addScaledVector(N, deckAt(back / LEN + .485) + rig.anL[1] + .004 + hop * .05);
      loc(J.hip, C, (FRONT + back) / 2 + wf * .32, lerp(.735, .34, cr) * scale + (stance > 0 ? stance * .015 : 0), .03 + cr * .17 - roll + .11 * (r.arch || 0));      // the hips slide into the turn, the shoulders stay over the board
      a.copy(B).addScaledVector(D, (.12 + cr * .55) * (.55 + fold) - roll * .8).addScaledVector(F, .08 + cr * .28 + wf * .3 + hipTurn * .10 + wav(1.3, 4) * .02).addScaledVector(R, (r.bal || 0) * .34).normalize(); J.chest.copy(J.hip).addScaledVector(a, .5 * scale);
      b.copy(a).multiplyScalar(.4).addScaledVector(B, .7).addScaledVector(F, .28).normalize(); J.head.copy(J.chest).addScaledVector(b, .208 * scale);
      if (gr > 0) {      // curl over the rail that is being held
        J.hip.addScaledVector(N, .05 * gr).addScaledVector(R, -G.side * .10 * gr).addScaledVector(F, (G.hand === 'f' ? -.08 : .06) * gr); a.lerp(t1.copy(B).multiplyScalar(.34).addScaledVector(R, G.side * .92 * (G.curl ?? 1)).addScaledVector(F, G.hand === 'f' ? .22 : -.12).normalize(), gr * .85).normalize(); if (G.over) { J.hip.addScaledVector(R, -G.side * .15 * gr); a.lerp(t1.copy(B).multiplyScalar(.52).addScaledVector(F, .62).addScaledVector(R, -G.side * .04).normalize(), gr).normalize(); } J.chest.copy(J.hip).addScaledVector(a, .5 * scale);
        b.copy(a).multiplyScalar(.5).addScaledVector(UP, .7).addScaledVector(F, .3).normalize(); J.head.copy(J.chest).addScaledVector(b, .208 * scale);
      }
      const open = turnOut + twist * .45; t2.copy(F).multiplyScalar(Math.cos(open)).addScaledVector(D, Math.sin(open)).addScaledVector(a, -a.dot(F) * .8).normalize();
      J.sf.copy(J.chest).addScaledVector(t2, SHW).addScaledVector(a, -.04); J.sb.copy(J.chest).addScaledVector(t2, -SHW).addScaledVector(a, -.04);
      // Arms: springs again. They lag when the body spins or drops, swing past, and settle; the back arm is the lazier one.
      const cu = t1.subVectors(J.chest, C).dot(B), jolt = clamp((cu - lastUp) / td - upV, -1.2, 1.2); upV += jolt * Math.min(1, dt * 20); lastUp = cu;
      AF.copy(F); AF.y *= .3; AF.addScaledVector(B, -AF.dot(B) * .5).normalize(); AR.copy(R); AR.y *= .55; AR.normalize();      // arms balance against the horizon, not against the board
      const still2 = r.tubed ? 1.5 : 1;
      a.set(lf + wav(1.5, 1) * .022 * still2, lu + wav(1.9, 3) * .034 * still2, lr + wav(1.2, 5) * .022); b.set(tf + wav(1.3, 7) * .024, tu + wav(1.7, 9) * .038 * still2, tr + wav(1.05, 11) * .03);
      const holds = gr > .02; if (holds) { (G.hand === 'f' ? b : a).set(...G.up); (G.hand === 'f' ? a : b).set(G.hand === 'f' ? -.05 : .05, -.42, G.side * .12); }
      for (const v of [a, b]) { v.y = lerp(-.36, v.y, Math.min(1, T.arms)); v.x *= .4 + .6 * T.arms; v.z *= .3 + .7 * T.arms; if (T.arms > 1) v.y *= T.arms; }
      for (const [h, v, was, to, wn, z, inertia] of [[hf, hfV, wf1, a, 10.5, .62, .30], [hb, hbV, wb1, b, 8, .56, .42]]) {
        if (was.lengthSq() > 0 && !holds) { const k = inertia * Math.min(1, T.loose) * Math.min(1, dt * 60) * .5; h.x = lerp(h.x, was.dot(AF), k); h.y = lerp(h.y, was.dot(B), k); h.z = lerp(h.z, was.dot(AR), k); }
        v.y -= jolt * inertia * .5; const o = wn / T.loose;
        for (let n = 0; n < n2; n++) { v.addScaledVector(t1.subVectors(to, h), o * o * hh).multiplyScalar(Math.exp(-2 * z * o * hh)); h.addScaledVector(v, hh); }
        const l = h.length(); if (l < .24) h.multiplyScalar(.24 / Math.max(l, .01)); else if (l > .465) h.multiplyScalar(.465 / l);      // hands swing round the body, never through it, and never lock out
        was.set(0, 0, 0).addScaledVector(AF, h.x).addScaledVector(B, h.y).addScaledVector(AR, h.z);
      }
      locA(J.hf, J.sf, hf.x, hf.y, hf.z); locA(J.hb, J.sb, hb.x, hb.y, hb.z);
      if (holds) {      // the hand goes to the rail itself, and the body comes down with it if the arm is too short
        const e = G.x / LEN + .485, at = t1.copy(C).addScaledVector(F, G.x).addScaledVector(R, G.side * (outline(e) - .012)).addScaledVector(N, deckAt(e) - .012), sh = G.hand === 'f' ? J.sf : J.sb, s = G.hand === 'f' ? 'R' : 'L';
        const far = a.subVectors(at, sh).length() * S - (RJ['el' + s].distanceTo(RJ['sh' + s]) + RJ['wr' + s].distanceTo(RJ['el' + s])) * .92; if (far > 0) { a.setLength(far / S * gr); for (const k of ['chest', 'head', 'sf', 'sb', G.hand === 'f' ? 'hb' : 'hf']) J[k].add(a); J.hip.addScaledVector(a, .30); }
        J['h' + G.hand].lerp(at, gr);
      }
      handOn = false; if (r.hand > .02 && riding) {      // a hand in the wall of the barrel: beside the shoulder, a little behind, right at the surface
        const wy = C.y + (J.sb.y - C.y) * S, wz = C.z + (J.sb.z - C.z) * S, sx = C.x - .14; let best = [C.z, wy], far = 9; for (let u = r.u; u < .97; u += .02) { const q = r.point(sx, u), d = Math.hypot(q[1] - wy + .12, q[0] - wz); if (q[1] > C.y + .35 && d < far) { far = d; best = q; } }
        const at = t1.set(sx, best[1], best[0]).sub(C).divideScalar(S).add(C), k = smooth(0, 1, r.hand), reach = (RJ.elL.distanceTo(RJ.shL) + RJ.wrL.distanceTo(RJ.elL)) / S * .95, gapTo = a.subVectors(at, J.sb), miss = gapTo.length() - reach;
        if (miss > 0) { gapTo.setLength(Math.min(miss + .03, .46) * k); for (const j of ['chest', 'head', 'sf', 'sb', 'hf']) J[j].add(gapTo); J.hip.addScaledVector(gapTo, .45); const low = .46 * scale - t2.subVectors(J.hip, C).dot(N); if (low > 0) J.hip.addScaledVector(N, low * k); }
        J.hb.lerp(at, k); handOn = k > .6 && miss < .62;
      }
      const kick = air ? smooth(0, 1, r.kick || 0) : 0; if (kick > 0) {      // superman: stretched out behind a board held in both hands
        const P = (k, f, u, s) => J[k].lerp(t1.copy(C).addScaledVector(F, f).addScaledVector(N, u).addScaledVector(R, s), kick), e = .02 / LEN + .485, w = outline(e) - .012;
        P('hip', -.98, .42, 0); P('chest', -.50, .44, 0); P('head', -.30, .60, 0); P('ff', -1.72, .52, .13); P('fb', -1.70, .38, -.13); P('sf', -.48, .44, .17); P('sb', -.48, .44, -.17); P('hf', .02, deckAt(e), w); P('hb', .02, deckAt(e), -w);
      }

      const lie = st === 'paddle' ? 1 : st === 'popup' ? 1 - smooth(0, .42, r.stateT) : 0;
      if (lie > 0) {                                                        // flat on the board, paddling
        const P = (k, f, u, s) => { t1.copy(C).addScaledVector(F, f).addScaledVector(N, u).addScaledVector(R, s); J[k].lerp(t1, lie); };
        P('hip', -.28, .2, 0); P('chest', .2, .3, 0); P('head', .42, .46, 0); P('ff', -1.05, .14, .08); P('fb', -1.05, .14, -.08); P('sf', .2, .3, .17); P('sb', .2, .3, -.17);
        const w = time * 6.5; P('hf', .2 + Math.cos(w) * .42, .12 - Math.sin(w) * .32, .34); P('hb', .2 - Math.cos(w) * .42, .12 + Math.sin(w) * .32, -.34);
      }
      const tall = st === 'stand'; if (tall) {      // on dry land for a portrait: weight on one leg, an arm round the board standing next to them
        const P = (k, f, u, s) => J[k].copy(C).addScaledVector(F, f).addScaledVector(N, u).addScaledVector(R, s), hip = rig.hip[1] - .035, up = hip + .5 * scale, w = SHW;
        P('ff', .15, rig.anR[1], -.03); P('fb', -.10, rig.anL[1], .04); P('hip', -.02, hip, 0); P('chest', .01, up, .02); P('head', .02, up + .2, 0); P('sf', w, up - .05, .02); P('sb', -w, up - .03, .02);
        P('hf', w + .13, hip - .03, -.02); P('hb', -.50 * scale - .02, up - .20, -.13); B.copy(UP); hf.set(0, -.3, 0); hb.set(0, -.3, 0); hfV.set(0, 0, 0); hbV.set(0, 0, 0);
        q.setFromRotationMatrix(m.makeBasis(t1.set(-.05, 1, .05).normalize(), t2.set(0, .05, -1).normalize(), V().crossVectors(t1, t2))); board.quaternion.copy(q); board.position.set(C.x - .46, C.y + LEN * S * .5, C.z + .10);
      }
      strap.visible = cord.mesh.visible = !tall;
      if (wipeAt) {                                                         // tumble: loose arms and legs, each on its own time
        const k = smooth(0, .3, wipeAt.t), w = wipeAt.t, calm = 1 - smooth(1.5, 2.2, wipeAt.wet) * .75; for (const [j, f, u, s, p] of [['hf', .55, .75, -.25, 0], ['hb', -.60, .65, .2, 1.7], ['ff', .30, -.62, .12, .8], ['fb', -.34, -.55, -.16, 2.6]]) { t1.copy(J.chest).addScaledVector(F, f + Math.sin(w * 7 + p) * .16 * calm).addScaledVector(UP, u + Math.sin(w * 5.3 + p * 2) * .20 * calm - (j[0] === 'f' ? .25 : (1 - calm) * .55)).addScaledVector(D, s + Math.cos(w * 6.1 + p) * .20 * calm); J[j].lerp(t1, k); }
        { const mid = J.chest.y - C.y - .12; for (const j in J) J[j].y -= mid * k; }
        bq.setFromAxisAngle(t1.set(.35, .15, 1).normalize(), -wipeAt.roll); for (const k in J) { J[k].sub(J.hip === J[k] ? V() : C).applyQuaternion(bq).multiplyScalar(1); if (J[k] !== J.hip) J[k].add(C); } J.hip.copy(J.chest).add(t1.set(0, -.5, 0).applyQuaternion(bq));
        J.hf.y += .3; J.hb.y += .2;
      }
      for (const k in J) if (k[0] !== 'k' && k[0] !== 'e') J[k].sub(C).multiplyScalar(S).add(C);
      a.copy(F).multiplyScalar(.6).addScaledVector(D, 1).addScaledVector(B, .3); b.copy(F).multiplyScalar(.75).addScaledVector(D, .9).addScaledVector(B, .15);      // back knee tucks in toward the front one
      a.addScaledVector(D, roll * 5).addScaledVector(F, -hipTurn * .25); b.addScaledVector(F, hipTurn * .3 + cr * .25);      // and both knees steer with the hips
      if (lie > .5 || kick > .5) { a.copy(N).negate(); b.copy(a); }
      const poleF = a.clone(), poleB = b.clone(), prone = lie > .5;
      // Which way the hips and the chest face, and the spine between them
      const trunk = V().subVectors(J.chest, J.hip).normalize(), across = V().subVectors(J.sf, J.sb).normalize(), chestF = V().crossVectors(trunk, across).normalize();
      const ha = tall ? 0 : .55 - hipTurn * .6, hipF = prone || kick > .5 ? N.clone().negate() : wipeAt ? chestF.clone() : V().copy(D).multiplyScalar(Math.cos(ha)).addScaledVector(F, Math.sin(ha)); if (prone || kick > .5) chestF.copy(N).negate();
      const pel = V().copy(trunk).lerp(B, prone || wipeAt || kick > .5 ? 0 : .45).normalize();
      frame(Q.pelvis, pel, hipF); frame(Q.hi, prone ? V().copy(trunk).addScaledVector(N, .35) : V().copy(trunk).addScaledVector(chestF, .12), chestF); Q.lo.slerpQuaternions(Q.pelvis, Q.hi, .33); Q.mid.slerpQuaternions(Q.pelvis, Q.hi, .7);
      { const look = tall ? 1.42 : .2 + eyes * 1.15 + wav(.55, 6) * .10; gaze = up1; b.copy(F).multiplyScalar(Math.cos(look)).addScaledVector(D, Math.sin(look)).addScaledVector(UP, gaze); } a.subVectors(J.head, J.chest).normalize().add(B).addScaledVector(UP, .5); if (prone) a.copy(N).addScaledVector(F, .25); if (wipeAt) { a.copy(trunk); b.copy(chestF); }
      frame(Q.head, a, b); Q.neck.slerpQuaternions(Q.hi, Q.head, .5);
      const go = (out, from, bone, k0, k1) => out.copy(RJ[k1]).sub(RJ[k0]).applyQuaternion(Q[bone]).add(from), was = [J.sf.clone(), J.sb.clone()];
      X.pelvis.copy(J.hip); go(X.lo, X.pelvis, 'pelvis', 'hip', 'lo'); go(X.mid, X.lo, 'lo', 'lo', 'mid'); go(X.hi, X.mid, 'mid', 'mid', 'hi'); go(X.neck, X.hi, 'hi', 'hi', 'neck'); go(X.head, X.neck, 'neck', 'neck', 'head');
      J.head.copy(X.head); J.chest.copy(X.hi).addScaledVector(trunk, .17 * S);
      if (!wipeAt) { const y = J.head.y - C.y, z = J.head.z - C.z, c = Math.cos(duck), n = Math.sin(duck); r.body = [J.head.x - C.x, y * c + z * n, z * c - y * n]; }      // where the body is, for the water to push against
      for (const [s, sh, hd, el, i] of [['R', J.sf, J.hf, J.ef, 0], ['L', J.sb, J.hb, J.eb, 1]]) {
        const clav = 'clav' + s, UA = RJ['el' + s].distanceTo(RJ['sh' + s]), FA = RJ['wr' + s].distanceTo(RJ['el' + s]);
        go(X[clav], X.hi, 'hi', 'hi', clav); Q[clav].copy(Q.hi); go(sh, X[clav], clav, clav, 'sh' + s);
        t1.subVectors(hd, was[i]).normalize(); t2.copy(RJ['wr' + s]).sub(RJ['sh' + s]).normalize().applyQuaternion(Q.hi); q2.setFromUnitVectors(t2, t1); q1.identity().slerp(q2, .16); Q[clav].premultiply(q1); go(sh, X[clav], clav, clav, 'sh' + s);      // the shoulder blade follows the arm
        if (!(tall || kick > .3 || i === 1 && r.hand > .3 || holds && gr > .4 && (G.hand === 'f') === (i === 0))) hd.add(t1.subVectors(sh, was[i])); if (prone) hd.sub(t1.multiplyScalar(.5));
        const raise = clamp((i ? hb : hf).y / .3), pole = V().copy(B).multiplyScalar(-1 + raise * 1.1).addScaledVector(chestF, -.35 - raise * .4).addScaledVector(across, (i ? -1 : 1) * (.25 + raise * .5)); if (prone) pole.copy(N).addScaledVector(across, i ? -.6 : .6);
        ik(el, sh, hd, UA, FA, pole);
        limb('ua1' + s, 'ua2' + s, 'la1' + s, clav, sh, el, hd, pole, 'sh' + s, 'el' + s, 'wr' + s, s === 'R' ? armN.R : armN.L); Q['la2' + s].copy(Q['la1' + s]); X['la2' + s].copy(el);
        // Hands follow the forearm, palms down to the water; the forearm shares the twist
        t1.subVectors(hd, el).normalize(); { const hv = i ? hbV : hfV; t1.addScaledVector(F, -hv.x * .13).addScaledVector(B, -hv.y * .13 - .10).addScaledVector(R, -hv.z * .13).normalize(); }      // loose wrists: the hand trails the arm
        t2.copy(UP).negate().addScaledVector(D, .3); basis2(q1, t1, t2); q1.multiply(palm[s]); Q['hand' + s].slerpQuaternions(Q['la1' + s], q1, .75); Q['la2' + s].slerp(Q['hand' + s], .55); X['hand' + s].copy(hd);
      }
      for (const [s, ft, kn, pole, ang] of [['R', J.ff, J.kf, poleF, .65], ['L', J.fb, J.kb, poleB, .1]]) {
        const hp = go(V(), X.pelvis, 'pelvis', 'hip', 'th' + s); ik(kn, hp, ft, RJ['kn' + s].distanceTo(RJ['th' + s]), RJ['an' + s].distanceTo(RJ['kn' + s]), pole);
        limb('ul1' + s, 'ul2' + s, 'shin' + s, 'pelvis', hp, kn, ft, pole, 'th' + s, 'kn' + s, 'an' + s, legN[s]);
        // Front toes point 35-40 degrees forward, back foot square; lying down they trail behind
        if (prone || kick > .5) frame(Q['foot' + s], t1.copy(F).multiplyScalar(.45).addScaledVector(N, -.9), t2.copy(F).negate().addScaledVector(N, -.45)); else if (wipeAt) Q['foot' + s].copy(Q['shin' + s]); else frame(Q['foot' + s], N, t2.copy(D).multiplyScalar(Math.cos(ang)).addScaledVector(F, Math.sin(ang)));
        X['foot' + s].copy(ft);
      }
      RIG.bones.forEach((k, i) => { const Qk = Q[k], p = t1.copy(RJ[PIV[k]]).applyQuaternion(Qk).negate().add(X[k]); bones.uQ.value[i].copy(Qk); bones.uD.value[i].set(p.x * Qk.w + p.y * Qk.z - p.z * Qk.y, p.y * Qk.w + p.z * Qk.x - p.x * Qk.z, p.z * Qk.w + p.x * Qk.y - p.y * Qk.x, -(p.x * Qk.x + p.y * Qk.y + p.z * Qk.z)).multiplyScalar(.5); });
      // What the face shows: at ease in trim, set jaw in a hard turn, a grin in the barrel and in the air, wide-eyed on a fall
      { const now = wipeAt ? 3 : riding && r.tubed || st === 'air' || after > .55 ? 2 : riding && Math.abs(sgn) > .5 ? 1 : 0; moodT += dt; if (now !== mood && (moodT > .45 || now === 3)) { mood = now; moodT = 0; } blink -= dt; if (blink < -.13) blink = 1.8 + (Math.sin(time * 7.3 + own1) + 1) * 1.6;
        looks.show(blink < 0 && mood !== 3 ? 2 : mood === 3 && !real ? 3 : 0, mood); looks.step?.(dt); }
      head.position.copy(X.head); head.quaternion.copy(Q.head).multiply(TURN); head.scale.setScalar(S);
      a.subVectors(J.kb, J.fb).normalize(); strap.position.copy(J.fb).addScaledVector(a, .085 * S); strap.quaternion.setFromUnitVectors(UP, a); strap.scale.setScalar(S * scale);
      const plug = () => V(BX(Bd.plug), deckAt(Bd.plug) + .006, 0).applyQuaternion(board.quaternion).multiplyScalar(S).add(board.position); if (wipeAt) { const d = plug().sub(strap.position), l = d.length(), most = 1.75 * S; if (l > most) { d.multiplyScalar(1 - most / l); board.position.sub(d); wipeAt.b.sub(d); } }      // the board is never further off than the leash is long
      const tail = V(BX(Bd.plug), deckAt(Bd.plug) + .006, 0).applyQuaternion(board.quaternion).multiplyScalar(S).add(board.position), la = strap.position.clone();
      rope.update(dt, la, tail, r, board, (x, z) => Math.abs(z) < outline((x / LEN) + .485) && x > -.485 * LEN && x < .4 ? deckAt(x / LEN + .485) + .012 : -9, S, !!wipeAt);
      cord.sweep(rope.at, (k, o) => o.copy(N), S);
      // A flip turns everything about the middle of the body, so the board swings round it
      if (st === 'air' && r.flip) { group.quaternion.setFromAxisAngle(R, r.flip); t1.copy(C).addScaledVector(N, .5 * S); group.position.copy(t1).sub(t2.copy(t1).applyQuaternion(group.quaternion)); } else { group.quaternion.identity(); group.position.set(0, 0, 0); }
      // Hair: gravity, the wind of your own speed, and the pull of the head
      const hd = Math.min(dt, .03), wind = clamp((r.v || 0) / 9, 0, 1.6);
      const hc = V().copy(skull).multiplyScalar(S).applyQuaternion(head.quaternion).add(head.position);
      for (const s of strands) {
        const was0 = tmpR.copy(s.p[0]), root = t1.copy(s.o).multiplyScalar(S).applyQuaternion(head.quaternion).add(head.position), jump = s.p[0].distanceToSquared(root) > .6, back = t2.set(-1, 0, 0).applyQuaternion(head.quaternion); s.p[0].copy(root); if (hd > .001 && !jump) headV.subVectors(root, was0).divideScalar(hd).clampLength(0, 9).multiplyScalar(.93); else headV.set(0, 0, 0);
        for (let i = 1; i < 5; i++) {
          const p = s.p[i], v = s.v[i]; if (jump) { p.copy(root).addScaledVector(back, .05 * i); p.y -= .08 * i; v.set(0, 0, 0); }
          v.y -= 13 * hd; v.addScaledVector(F, -wind * (5 + Math.sin(time * 17 + i) * 3) * hd).addScaledVector(back, s.push * hd); v.lerp(headV, 1 - Math.exp(-9 * hd));      // the air drags it, but it is tied to a moving head
          a.copy(p).addScaledVector(v, hd);
          b.subVectors(a, s.p[i - 1]); b.setLength(s.step * S); a.copy(s.p[i - 1]).add(b); const cd = b.subVectors(a, J.chest).length(); if (cd < .15 * S) a.copy(J.chest).add(b.setLength(.15 * S)); const ck = b.subVectors(a, hc).length(); if (ck < .108 * S) a.copy(hc).add(b.setLength(.108 * S));
          if (hd > .001) v.subVectors(a, p).divideScalar(hd).clampLength(0, 7); p.copy(a);
        }
        if (real) {      // the first strand leads the real hair: how far its tip hangs from where it would at rest, in the head's own axes
          if (s !== strands[0] || L.hair === 'mop') continue; const len = s.step * 4 * S; a.subVectors(s.p[4], s.p[0]).applyQuaternion(bq.copy(head.quaternion).invert()).divideScalar(len); a.x += .16; a.y += .97; a.multiplyScalar(L.hair === 'pony' ? .30 : .20); looks.sway.value.set(-a.z, Math.max(0, a.y), a.x).clampLength(0, .30); continue;
        }
        s.l.sweep((k, o) => { const f = Math.min(3.999, k * 4), i = Math.floor(f), u = f - i, A = s.p[Math.max(0, i - 1)], B0 = s.p[i], C0 = s.p[i + 1], D0 = s.p[Math.min(4, i + 2)]; for (const ax of ['x', 'y', 'z']) o[ax] = .5 * (2 * B0[ax] + (C0[ax] - A[ax]) * u + (2 * A[ax] - 5 * B0[ax] + 4 * C0[ax] - D0[ax]) * u * u + (3 * B0[ax] - A[ax] - 3 * C0[ax] + D0[ax]) * u * u * u); return o; }, (k, o) => o.copy(bk.set(-1, 0, 0).applyQuaternion(head.quaternion)).addScaledVector(UP, .2), S);
      }
    },
  };
}
