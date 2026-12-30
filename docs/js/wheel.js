// The moves you can ask for, in a thin ring round the Legs button. At rest it is only eight ticks. Under the thumb the names
// come up, and what the thumb points at stands large above the ring, where no thumb covers it.
export const WHEEL = ['lip', 'air', 'snap', 'lay', 'spin', 'cut', 'carve', 'float'];      // clockwise from the top, on a wave that breaks to the left
export const NAMES = { lip: 'Re-entry', air: 'Air', snap: 'Snap', lay: 'Layback', spin: '360', cut: 'Cutback', carve: 'Carve', float: 'Floater' };
const HOLDS = ['lip', 'snap', 'air', 'carve'];      // in the air: the four grabs
// deg: 0 is up, clockwise as you see it on the screen. The ring is mirrored with the wave.
export const pointed = (deg, flip, up) => { const L = up ? HOLDS : WHEEL, n = L.length, k = Math.round((flip ? -deg : deg) / 360 * n); return L[(k % n + n) % n]; };
export function makeWheel(root, grabs) {
  const R0 = 57, R1 = 81, C = 84; let was = '';
  const q = (a, r) => `${(C + Math.sin(a) * r).toFixed(1)} ${(C - Math.cos(a) * r).toFixed(1)}`;
  root.innerHTML = '<b id="pickName"></b><svg viewBox="0 0 168 168" aria-hidden="true"></svg>'; const svg = root.lastElementChild, name = root.firstElementChild;
  return function draw({ flip, up, hot, lit, open, far }) {
    const key = [flip, up, hot, lit, open, far].join(); if (key === was) return; was = key;
    root.classList.toggle('open', !!open); root.dataset.hot = hot || ''; name.textContent = hot ? up ? grabs[hot] : far && hot === 'cut' ? 'Roundhouse' : NAMES[hot] : ''; name.classList.toggle('on', !!(open && hot));
    const L = up ? HOLDS : WHEEL, n = L.length, w = Math.PI / n, gap = .035; let s = '';
    L.forEach((k, i) => { const m = (flip ? -1 : 1) * i * 2 * w, a = m - w + gap, b = m + w - gap, low = Math.cos(m) < -.01, r = low ? 72.5 : 65, on = k === hot || k === lit;
      s += `<g class="${on ? 'on' : ''}" data-k="${k}"><path class="seg" d="M${q(a, R0)}L${q(a, R1)}A${R1} ${R1} 0 0 1 ${q(b, R1)}L${q(b, R0)}A${R0} ${R0} 0 0 0 ${q(a, R0)}Z"/><path class="tick" d="M${q(m - .12, 60)}A60 60 0 0 1 ${q(m + .12, 60)}"/>`
        + `<path id="wh${i}" fill="none" d="${low ? `M${q(b + .3, r)}A${r} ${r} 0 0 0 ${q(a - .3, r)}` : `M${q(a - .3, r)}A${r} ${r} 0 0 1 ${q(b + .3, r)}`}"/><text><textPath href="#wh${i}" startOffset="50%" text-anchor="middle">${up ? grabs[k] : NAMES[k]}</textPath></text></g>`; });
    svg.innerHTML = s;
  };
}
