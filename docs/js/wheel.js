// The moves you can ask for, in a ring round the Legs button. At rest only the one or two that suit the wave ahead are there, lit.
// Under the thumb all eight come up, always in the same places, and what the thumb points at stands large above the ring, where no thumb covers it.
export const WHEEL = ['air', 'lip', 'snap', 'lay', 'spin', 'cut', 'carve', 'float'];      // clockwise from the top, on a wave that breaks to the left
export const DEEDS = { arms: 'Arms up', both: 'Both hands', free: 'No hands', rail: 'Rail grab' };      // in the barrel, on the fields of the grabs
export const NAMES = { lip: 'Re-entry', air: 'Air', snap: 'Snap', lay: 'Layback', spin: '360', cut: 'Cutback', carve: 'Carve', float: 'Floater' };
const HOLDS = ['lip', 'snap', 'air', 'carve'];      // in the air: the four grabs
// The line each move draws on the water, on a wave that breaks to the left: you come from the right. 24 by 24.
export const LINES = {
  lip: 'M2 5H13M21 21C17 19 16 14 14.5 10C13 6 9 7 8.5 11L7 19M3 15.5L6.5 20L11 16.5', air: 'M2 19H22M20 14C18 4 8 2 5 11M1.5 8.5L4.5 12.5L9 9.5', snap: 'M21 20L12 5L9 19M5 15.5L8.5 20L13 16.5M16 4L18.5 2M18 8L21.5 7',
  lay: 'M3 20H19M8 16L14 13L20 14M4.5 11.5a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M15 13L17 7', spin: 'M19.5 9A8 8 0 1 0 20 14M20.5 3.5V9.5H14.5', cut: 'M20 20C8 22 2 17 3 11C4 4 14 3 20 9M20.5 3V9.5H14',
  carve: 'M22 18C20 4 6 3 3.5 17M1 12L3.2 18L8 14.5', float: 'M2 20C4 13 9 11 13 11C18 11 21 14 21 20M4 6H18M21 6H21.01',
};
Object.assign(LINES, { arms: 'M12 13V20M12 13L6 3M12 13L18 3M10 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0', both: 'M20 4V20M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M8 10L5 20M9 10L16 9M8 13L16 14', free: 'M10 5a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M12 10V21M12 11L6.5 15L12 17M12 11L17.5 15L12 17', rail: 'M2 19H22M13 7a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0M14 11L6 13L5 18M8 13L12 18' });
export const icon = (k, flip, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${LINES[k]}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"${flip ? ' transform="matrix(-1 0 0 1 24 0)"' : ''}/></svg>`;
// deg: 0 is up, clockwise as you see it on the screen. The ring is mirrored with the wave.
export const pointed = (deg, flip, up) => { const L = up ? HOLDS : WHEEL, n = L.length, k = Math.round((flip ? -deg : deg) / 360 * n); return L[(k % n + n) % n]; };
export function makeWheel(root, holds) {      // holds: what the four fields say in the air and in the barrel
  const R0 = 57, R1 = 104, RL = 84, C = 105; let was = '';
  const q = (a, r) => `${(C + Math.sin(a) * r).toFixed(1)} ${(C - Math.cos(a) * r).toFixed(1)}`;
  root.innerHTML = `<b id="pickName"></b><svg viewBox="0 0 ${C * 2} ${C * 2}" aria-hidden="true"></svg>`; const svg = root.lastElementChild, name = root.firstElementChild;
  // fit: the moves that suit what is coming. lit: what a lesson asks for. hot: what the thumb points at, or the move under way
  return function draw({ flip, up, deep, hot, lit, open, far, fit = [] }) {
    const grabs = holds[deep ? 1 : 0], key = [flip, up, deep, hot, lit, open, far, fit].join(); if (key === was) return; was = key;
    root.classList.toggle('open', !!open); root.dataset.hot = hot || ''; root.dataset.fit = fit.join(' '); name.textContent = hot ? up ? grabs[hot] : far && hot === 'cut' ? 'Roundhouse' : NAMES[hot] : ''; name.classList.toggle('on', !!hot);
    const L = up ? HOLDS : WHEEL, n = L.length, w = Math.PI / n, gap = .03; let s = '';
    // In the slanting fields the name goes where the field is widest, next to the middle
    L.forEach((k, i) => { const own = up && fit.includes(k), m = (flip ? -1 : 1) * i * 2 * w, a = m - w + gap, b = m + w - gap, x = C + Math.sin(m) * RL, y = C - Math.cos(m) * RL - (!up && Math.cos(m) < -.9 ? 5 : 0), sx = Math.sign(Math.sin(m)), sy = -Math.sign(Math.cos(m)), slant = !up && Math.abs(Math.sin(m) * Math.cos(m)) > .3, on = k === hot, good = own || k === lit || !up && !hot && fit.includes(k) || !up && open && fit.includes(k);
      s += `<g class="${on ? 'on ' : ''}${good ? 'fit' : ''}" data-k="${k}"><path class="seg" d="M${q(a, R0)}L${q(a, R1)}A${R1} ${R1} 0 0 1 ${q(b, R1)}L${q(b, R0)}A${R0} ${R0} 0 0 0 ${q(a, R0)}Z"/><path class="tick" d="M${q(m - .12, 62)}A62 62 0 0 1 ${q(m + .12, 62)}"/>`
        + (up ? '' : `<path class="line" d="${LINES[k]}" transform="translate(${((slant ? C + sx * 51 : x) - 11 * (flip ? -1 : 1)).toFixed(1)} ${(slant ? C + sy * 76 - 11 : y - 18).toFixed(1)}) scale(${flip ? -.92 : .92} .92)"/>`) + `<text x="${(slant ? C + sx * 60 : x).toFixed(1)}" y="${(slant ? C + sy * 53 + 4.5 : y + (up ? 5 : 17)).toFixed(1)}" text-anchor="middle"${up ? ' style="font-size:12.5px"' : ''}>${up && Math.abs(sx * Math.sin(m)) > .5 && grabs[k].includes(' ') ? grabs[k].split(' ').map((w, j) => `<tspan x="${x.toFixed(1)}" dy="${j ? 14 : -7}">${w}</tspan>`).join('') : up ? grabs[k] : NAMES[k]}</text></g>`; });
    svg.innerHTML = s;
  };
}
