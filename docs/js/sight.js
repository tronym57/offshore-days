// Can the camera see the surfer, or is the falling lip in between? The lip is a thin curved sheet that hangs over the face and
// ends in a curtain. A line of sight is blocked where it comes close to that sheet.
import { lipAt, lipReach, heightAt } from './wave.js';

const near = (z, y, a, b) => { const dz = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((z - a[0]) * dz + (y - a[1]) * dy) / (dz * dz + dy * dy || 1))); return Math.hypot(z - a[0] - dz * k, y - a[1] - dy * k); };
// How far a point is from the lip, in metres. Far away where there is no lip.
export function lipGap(wave, x, y, z) {
  const sn = wave.sn(x), h = wave.hollowS(x); if (lipReach(sn, h) < .012) return 9;
  const H = wave.H, k = H * wave.size(wave.broke + x); let p = null, best = 9;
  for (let a = 0; a <= 1.001; a += .2) { const q = lipAt(sn, a, h), r = [q[0] * H, q[1] * k]; if (p) best = Math.min(best, near(z, y, p, r)); p = r; }
  return best;
}
// from, to: { x, y, z }. True when nothing is in the way
export function clear(wave, from, to, room = .3) {
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), n = Math.max(4, Math.ceil(d / .45));
  for (let i = 0; i < n; i++) {
    const t = i / n; if (d * (1 - t) < .7) break;      // the surfer may well be touching the lip
    const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
    if (lipGap(wave, x, y, z) < room) return false;
  }
  return true;
}
export const above = (wave, x, z) => heightAt(wave.sn(x), z / wave.H, wave.hollowS(x)) * wave.H * wave.size(wave.broke + x);
