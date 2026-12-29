// What a lesson draws on the wave: the line the move takes from here, and which way the body goes.
import { Ride } from './ride.js';
// Runs the lesson's own surfer ahead from this very moment, on a copy of the ride and the wave
export function ahead(ride, coach, keys, secs = 1.7) {
  const w = Object.assign(Object.create(Object.getPrototypeOf(ride.wave)), ride.wave), r = Object.assign(Object.create(Ride.prototype), ride, { wave: w, emit() {}, moves: [], arc: ride.arc && { ...ride.arc }, call: ride.call && { ...ride.call }, pos: [...ride.pos], grabT: { ...ride.grabT } });
  const c = coach && Object.assign(Object.create(Object.getPrototypeOf(coach)), coach), from = w.broke, out = [], dt = 1 / 60; let i0 = c?.i;
  for (let n = 0; n * dt < secs; n++) {
    if (n % 5 === 0) { const x = w.broke + r.s - from, fly = r.state === 'air'; const p = fly ? r.pos : ride.point(x, Math.max(-.6, Math.min(.97, r.u))); out.push([x, p[1], p[0]]); }
    const i = keys ? keys[Math.floor(n * 1.5)] : c.input(r); if (!i || r.state === 'wipe' || r.state === 'out') break; r.step(dt, i);
    if (c) { c.t += dt; if (c.step.done(r, c)) { if (c.i < c.lesson.steps.length - 1) { c.i++; c.t = 0; } else break; } }
  }
  ride.wave.use(); return out;
}
// How to hold yourself, step by step: [part of the body, which way it goes, the words]. Up and down are plain; lip, foam, ahead and trough are places on the wave.
const LOW = ['hip', 'down', 'Knees low'], TALL = ['hip', 'up', 'Stand tall'], BACK = ['fb', 'down', 'Weight on back foot'];
export const POSE = {
  'Stand up': [['chest', 'up', 'Chest up']], 'Find your feet': [['hip', 'down', 'Knees soft'], ['head', 'ahead', 'Look ahead']],
  Sink: [LOW], Push: [TALL], 'Keep the beat': r => [r.act ? LOW : TALL],
  'Drop in': [['chest', 'ahead', 'Weight forward']], 'Get low and turn': [LOW, ['head', 'lip', 'Look at the lip']], 'Ride up to the lip': [TALL], 'Stand tall': [TALL],
  'Throw it': [['head', 'foam', 'Look at the foam'], BACK], Snap: [['head', 'foam', 'Look at the foam'], BACK], 'Re-entry': [['head', 'lip', 'Eyes on the lip']], Carve: [['chest', 'foam', 'Lean into it']],
  'Race ahead': r => [r.act ? LOW : TALL], 'Lean back round': [['head', 'foam', 'Look at the foam']], 'Climb at the curl': [['head', 'foam', 'Eyes on the curl']], 'Smack it': [['head', 'ahead', 'Look down the line'], BACK],
  'Let it catch you': [BACK], 'Climb on': [TALL, ['head', 'ahead', 'Look along the lip']], 'Come back in': [['hip', 'down', 'Bend to land']],
  'Slow down': [BACK], 'Hold your line': [['hip', 'down', 'Stay small'], ['head', 'ahead', 'Eyes on the exit']], 'Drive out': [['ff', 'down', 'Weight on front foot']],
  'Aim at the lip': [['hip', 'down', 'Stay low'], ['head', 'lip', 'Eyes on the lip']], Spring: [['hip', 'up', 'Jump up']], 'Spring and spin': [['hip', 'up', 'Jump up'], ['head', 'spin', 'Head turns first']],
  'Land it': [['hip', 'down', 'Knees soft'], ['head', 'trough', 'Look at the landing']], 'Stop the spin': [['head', 'trough', 'Look at the landing']], 'Grab the rail': [['hip', 'down', 'Knees to your chest']], 'Pull back': [['head', 'up', 'Head back']],
};
const WAY = { up: [0, 1, 0], down: [0, -1, 0], ahead: [1, .05, 0], foam: [-1, .1, 0], lip: [.35, 1, -.3], trough: [.5, -.7, .5], spin: [.5, -.2, 1] };
// The words stand at the point of their arrow, on the screen, beside the surfer
export function makePose(root) {
  root.innerHTML = '<svg aria-hidden="true"></svg><b></b><b></b>'; const svg = root.firstElementChild, tags = [...root.querySelectorAll('b')]; let was = '', last = [0, 0];
  return function draw(list, project, w, h, keep = []) {      // keep: what the words must not cover
    root.classList.toggle('on', !!list?.length); if (!list?.length) { was = ''; return; } let s = ''; const taken = [];
    tags.forEach((b, i) => { const c = list[i]; b.hidden = !c; if (!c) return; if (b.textContent !== c[2]) b.textContent = c[2];
      const [x, y] = project(c[0]), [x2, y2] = project(c[0], WAY[c[1]]), L = Math.hypot(x2 - x, y2 - y) || 1, dx = (x2 - x) / L, dy = (y2 - y) / L, A = 20, B = 58, tx = x + dx * B, ty = y + dy * B, nx = -dy, ny = dx, bw = b.offsetWidth, bh = b.offsetHeight;
      const arrow = ['#22363d', '#efcf7d'].map((k, j) => `<path d="M${x + dx * A} ${y + dy * A}L${tx} ${ty}M${tx - dx * 13 + nx * 10} ${ty - dy * 13 + ny * 10}L${tx} ${ty}L${tx - dx * 13 - nx * 10} ${ty - dy * 13 - ny * 10}" fill="none" stroke="${k}" stroke-width="${j ? 5 : 9}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
      const mx = x + dx * 40, my = y + dy * 40, side = bw / 2 + 18, free = ([l, t]) => l >= 8 && t >= 8 && l + bw <= w - 8 && t + bh <= h - 8 && ![...keep, ...taken].some(k => l < k[2] + 3 && l + bw > k[0] - 3 && t < k[3] + 3 && t + bh > k[1] - 3);
      const flat = Math.abs(dx) > .7, spots = [[tx + dx * (bw / 2 + 10), ty + dy * (bh / 2 + 10)], ...(flat ? [[mx, my - 30], [mx, my + 30], [tx, my - 30], [tx, my + 30]] : [[mx + side, my], [mx - side, my]])].map(([cx, cy]) => [cx - bw / 2, cy - bh / 2]);
      const n = spots[last[i]] && free(spots[last[i]]) ? last[i] : spots.findIndex(free); last[i] = n; b.style.visibility = n < 0 ? 'hidden' : ''; if (n < 0) return;      // no room beside its arrow: neither is shown, and it stays put while there is room
      const [lx, ly] = spots[n]; s += arrow; taken.push([lx, ly, lx + bw, ly + bh]); b.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`; });
    if (s !== was) svg.innerHTML = was = s;
  };
}
