// What the water does to the board: wind chop, and the wake you left yourself and now cross. Worked out next to the physics,
// not read back from the graphics chip, so a ride goes the same way on every phone. The chop runs in the same directions and at
// the same speeds as the one drawn in water.js; the wake spreads as fast as the one in ripple.js.
import { T } from './tune.js';
import { clamp, lerp, smooth, flowUp, celerity } from './wave.js';
const KEEP = 3.4, EVERY = .06, SPREAD = 1.7;
export class Bumps {
  constructor() { this.track = []; this.clock = 0; this.old = null; this.fast = 0; this.quiet = 0; }
  // Height of the chop at x along the reef, a up the wall, at time t; about -1..1
  chop(x, a, t) { let h = 0; for (let i = 0; i < 4; i++) { const k = .62 * 1.72 ** i, an = 2.1 + i * 1.9 + Math.sin(i * 4) * .5; h += Math.sin((Math.cos(an) * a + Math.sin(an) * x) * k - Math.sqrt(9.8 * k) * t) * .5 / (1 + i * .35); } return h; }
  // Your own wake: a hollow where the board went and a ridge running out from it on both sides. [height, how fresh]
  wake(x, a, wide) {
    let near = 1e9, P = null;
    for (let i = 1; i < this.track.length; i++) { const p = this.track[i], q = this.track[i - 1]; if (p.t < .55 || q.cut) continue;
      const qx = q.x - p.x, qa = (q.u - p.u) * wide, k = clamp(((x - p.x) * qx + (a - p.u * wide) * qa) / (qx * qx + qa * qa || 1)), d = Math.hypot(x - p.x - qx * k, a - p.u * wide - qa * k); if (d < near) { near = d; P = p; } }
    if (!P) return 0; const g = P.hard * Math.exp(-P.t * .6), arm = .34 + SPREAD * P.t;
    return g * (Math.exp(-(((near - arm) / .3) ** 2)) - .7 * Math.exp(-((near / .32) ** 2)) * Math.exp(-P.t * .4));
  }
  step(r, dt) {
    const w = r.wave, wide = w.H * 1.6, x = w.broke + r.s, rough = (w.spot.chop ?? .35) * T.bumps, on = r.state === 'ride' && rough > 0;
    for (const p of this.track) { p.t += dt; if (p.u < 1) p.u += dt * flowUp(Math.max(0, p.y), w.H) * .8 / (p.u < 0 ? w.H * 3 : wide); }
    while (this.track.length && this.track.at(-1).t > KEEP) this.track.pop();
    if (on && (this.clock += dt) > EVERY) { this.clock = 0; const hard = Math.min(1, Math.abs(r.turn) * r.v / 26); this.track.unshift({ x, u: r.u, y: r.pos[1], t: 0, hard: (.4 + .6 * hard) * Math.min(1, r.v / 10), cut: !!this.away }); this.away = false; }
    if (!on) { this.away = true; this.old = null; for (const k of ['bob', 'tip', 'rock', 'jolt', 'give']) r[k] *= 1 - Math.min(1, dt * 8); return; }
    // Offshore wind smooths the wall and the inside of a barrel; the flats in front are the roughest
    const calm = r.tubed ? .2 : lerp(1, .55, smooth(-.1, .3, r.u)), a = r.u * wide - r.t * celerity(w.H), wind = .11 * rough * (r.gusts ?? 1) * calm;
    const ch = this.chop(x, a, r.t) * wind, wk = r.tubed ? 0 : this.wake(x, r.u * wide, wide) * .26 * Math.min(1.5, T.bumps), h = ch + wk;
    if (this.old === null) { this.old = h; this.wk = wk; return; }
    const rate = clamp((h - this.old) / dt, -2.2, 2.2), own = Math.abs(wk - this.wk) / dt; this.old = h; this.wk = wk; this.fast += (rate - this.fast) * Math.min(1, dt * 45);
    // Low, loose legs soak it up; standing stiff, all of it reaches the body
    const stiff = r.stiff = lerp(1, .22, smooth(.12, .6, r.comp)), f = this.fast;
    r.v = Math.max(2.2, r.v - Math.min(1.2, Math.abs(f)) * (.4 + 2.4 * stiff) * dt * Math.min(1, r.v / 7));
    r.head += f * stiff * .45 * dt * (this.side = this.side || 1); if (Math.abs(f) < .02) this.side = Math.sin(r.t * 7) > 0 ? 1 : -1;
    const to = (k, v, s) => { r[k] += (v - r[k]) * Math.min(1, dt * s); }; to('bob', clamp(h, -.05, .05), 30); to('tip', clamp(f * .15, -.17, .17), 26); to('rock', clamp(f * .22, -.2, .2) * stiff * this.side, 16); to('give', clamp(f * .16, -.12, .14), 18); to('jolt', Math.min(1, Math.abs(f)), 14);
    this.quiet -= dt; if (own > .7 && this.quiet < 0) { this.quiet = .5; r.emit('bump', { power: Math.min(1, own / 1.6), stiff }); }
  }
}
