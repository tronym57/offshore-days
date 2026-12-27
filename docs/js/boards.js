// The boards on the rack: five shapes after well-known models, all white thrusters with a black tail pad.
// len: metres. out: half widths from tail (0) to nose (1). flat: how little the ends lift. notch: depth of a swallow tail.
// feel: how it rides against the Phantom, which is 1 for everything.
import { clamp } from './wave.js';

export const BOARDS = {
  phantom: { name: 'Phantom', by: 'Pyzel', size: "6'0", text: 'Easy to trust. Keeps its speed through slow sections and turns when you ask.', bars: [3, 3, 3, 3], len: 1.829, tail: .052, nose: .118, thick: .031,
    out: [[0, .100], [.012, .128], [.04, .146], [.10, .169], [.17, .192], [.28, .223], [.40, .247], [.52, .254], [.63, .247], [.74, .220], [.83, .178], [.90, .131], [.95, .084], [.985, .037], [1, .004]], feel: {} },
  ghost: { name: 'Ghost', by: 'Pyzel', size: "6'1", text: 'Built for power. Holds its line at speed and in the barrel, but slows on soft waves.', bars: [5, 2, 5, 2], len: 1.854, tail: .066, nose: .128, thick: .032,
    out: [[0, .012], [.010, .056], [.035, .094], [.08, .127], [.15, .160], [.26, .200], [.40, .235], [.54, .249], [.65, .244], [.76, .214], [.85, .163], [.91, .115], [.955, .071], [.985, .034], [1, .003]], feel: { grip: 1.12, hold: 1.45, turn: .94, react: .86, drag: .86, glide: .2, pocket: 1.12, pump: .95 } },
  driver: { name: 'Driver 3.0', by: 'Mayhem', size: "6'1", text: 'Sharp and sensitive. Tight turns near the lip, but you have to pump for speed.', bars: [3, 5, 3, 1], len: 1.854, tail: .070, nose: .134, thick: .028,
    out: [[0, .086], [.012, .112], [.04, .130], [.10, .155], [.17, .180], [.28, .213], [.40, .238], [.51, .246], [.62, .237], [.74, .203], [.83, .157], [.90, .110], [.95, .068], [.985, .030], [1, .003]], feel: { react: 1.32, turn: 1.17, glide: .4, pump: 1.18, pocket: 1.10, air: 1.12, keep: 1.10, hold: 1.1 } },
  rnf: { name: 'RNF 96', by: 'Mayhem', size: "5'8", text: 'Lively and loose. Flies over soft sections and slides a little when you push hard.', bars: [3, 4, 1, 5], len: 1.727, tail: .034, nose: .086, thick: .034, notch: .085,
    out: [[0, .118], [.012, .132], [.04, .149], [.10, .177], [.17, .201], [.28, .232], [.40, .254], [.52, .260], [.63, .256], [.74, .237], [.83, .205], [.90, .163], [.95, .115], [.985, .057], [1, .006]], feel: { glide: 2.3, push: 1.04, grip: .74, hold: .72, react: 1.18, turn: 1.05, keep: .62, drag: 1.14, pump: 1.04 } },
  hypto: { name: 'Hypto Krypto', by: 'Haydenshapes', size: "5'10", text: 'Smooth and fast down the line. Likes long, drawn-out turns more than snaps.', bars: [5, 1, 4, 4], len: 1.778, tail: .042, nose: .094, thick: .034, carbon: true,
    out: [[0, .010], [.010, .052], [.035, .092], [.08, .129], [.15, .168], [.26, .213], [.40, .248], [.54, .257], [.65, .253], [.76, .232], [.85, .191], [.91, .147], [.955, .099], [.985, .050], [1, .005]], feel: { glide: 1.5, push: 1.07, drag: .92, react: .80, turn: .88, grip: 1.06, hold: 1.12, keep: .80, pump: .88, air: .94 } },
};
export const boardOf = id => BOARDS[id] || BOARDS.phantom;
// What the ride reads every frame, from what people who ride these boards say about them:
// turn: how tight. react: how soon it answers. grip: how much it tracks instead of sliding, hold: the same at high speed.
// push: speed from the wave, glide: speed on the soft parts, pocket: extra from a turn beside the lip. drag: top speed.
// keep: speed lost by sliding (low is good). pump: what the legs give. air: height off the lip.
export const FEEL = { turn: 1, react: 1, grip: 1, hold: 1, push: 1, glide: 1, pocket: 1, drag: 1, keep: 1, pump: 1, air: 1 };
export const BARS = ['Speed', 'Turns', 'Hold', 'Soft waves'];
export const wax = id => { for (const k in FEEL) FEEL[k] = boardOf(id).feel[k] ?? 1; };

export function shaped(b) {
  const O = b.out, x = t => (t - .485) * b.len;
  const outline = t => { let i = 0; while (i < O.length - 2 && t > O[i + 1][0]) i++; const p = k => O[clamp(k, 0, O.length - 1)], [x0, a] = p(i), [x1, c] = p(i + 1), u = (t - x0) / (x1 - x0), sl = (m, n) => (n[1] - m[1]) / Math.max(1e-6, n[0] - m[0]), d = x1 - x0, m0 = (i ? sl(p(i - 1), p(i + 1)) : sl(p(i), p(i + 1))) * d, m1 = (i < O.length - 2 ? sl(p(i), p(i + 2)) : sl(p(i), p(i + 1))) * d; return a * (1 + 2 * u) * (1 - u) ** 2 + m0 * u * (1 - u) ** 2 + c * u * u * (3 - 2 * u) + m1 * u * u * (u - 1); };
  const rocker = t => t > .45 ? b.nose * Math.pow((t - .45) / .55, 2.3) : b.tail * Math.pow((.45 - t) / .45, 2), thick = t => b.thick * Math.pow(clamp(Math.min(t * 14 + .12, 1)), .5) * Math.pow(clamp((1.02 - t) * 2.4), .5);
  // a swallow tail: the middle of the tail starts further forward than its two tips
  const cut = (t, k) => b.notch ? b.notch * Math.pow(1 - Math.abs(k), .8) * Math.max(0, 1 - t / .14) : 0;
  const plug = b.notch ? b.notch / b.len + .016 : .023, pad = plug + .024, rail = k => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k), 2.6)), .5);
  return { len: b.len, x, outline, rocker, thick, cut, rail, pad, plug, deck: t => rocker(t) + thick(t), hull: t => rocker(t) - thick(t) * .8, foot: x(pad + .036) };
}
// The outline as a small drawing, nose up
export function drawing(b) {
  const s = shaped(b), n = 48, L = [], R = [], H = 60, y = t => (H * 1.854 / 1.854 - 2 - (t * b.len) / 1.854 * (H - 4)).toFixed(1), f = v => v / 1.854 * (H - 4); for (let i = 0; i <= n; i++) { const e = i / n, t = e - Math.sin(e * Math.PI * 2) / (Math.PI * 2) * .6, w = f(s.outline(t)); L.push(`${(10 - w).toFixed(1)} ${y(t)}`); R.unshift(`${(10 + w).toFixed(1)} ${y(t)}`); }
  const tail = b.notch ? `L10 ${y(b.notch / b.len)}` : '', p = `M${L.join('L')}L${R.join('L')}${tail}Z`, PL = [], PR = []; for (let i = 0; i <= 8; i++) { const t = s.pad + i / 8 * .3 / b.len, w = f(Math.min(.104 + i / 8 * .048, s.outline(t) * .80)); PL.push(`${(10 - w).toFixed(1)} ${y(t)}`); PR.unshift(`${(10 + w).toFixed(1)} ${y(t)}`); }
  return `<svg viewBox="0 0 20 60" aria-hidden="true"><path d="${p}" fill="#fffdf6" stroke="#33434d" stroke-width="1"/>${b.carbon ? `<path d="${p}" fill="none" stroke="#33434d" stroke-width="1.1" transform="translate(10 30) scale(.80 .95) translate(-10 -30)"/>` : '<path d="M10 4V54" stroke="#b9834a" stroke-width=".8"/>'}<path d="M${PL.join('L')}L${PR.join('L')}Z" fill="#20262d" stroke="#20262d" stroke-width=".6" stroke-linejoin="round"/></svg>`;
}
