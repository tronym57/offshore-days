// Which turn suits which part of the wave. The lights on the ring, the sign on the wave and the score all ask here, so they never disagree.
const TOP = ['lip', 'snap', 'lay', 'air'], HOLLOW = ['barrel', 'slab', 'cup'];
export const FAR = 1.8;      // wave heights ahead of the curl: from here on you have outrun it
export const SECTION = { steep: 'Steep', bowl: 'Bowl', wall: 'Open wall', fat: 'Flat', race: 'Fast', barrel: 'Hollow', slab: 'Hollow', cup: 'Hollow' };
const SAID = { lip: 'a re-entry', snap: 'a snap', lay: 'a layback', air: 'an air', cut: 'a cutback', float: 'a floater' };
export const moveOf = n => /barrel|Barrel/.test(n) ? '' : /utback/.test(n) ? 'cut' : /Floater/.test(n) ? 'float' : /Re-entry|Top turn/.test(n) ? 'lip' : /Layback|layback/.test(n) ? 'lay' : /^Snap$/.test(n) ? 'snap' : /^Carve$/.test(n) ? 'carve' : /Carving 360|Snap reverse/.test(n) ? 'spin' : /\bair\b|oop|540|flip|rotation|rodeo|superman/i.test(n) ? 'air' : '';
// 1: the right turn here. 0: it does. -1: the wrong one, and why
export function rate(move, kind, sn) {
  if (!SAID[move]) return [move && kind === 'wall' && sn < FAR ? 1 : 0, ''];
  if (move === 'cut') return sn > FAR || kind === 'fat' ? [1, ''] : sn < .7 ? [-1, 'Too close to the curl for a cutback'] : kind === 'race' ? [-1, 'Too fast a section for a cutback'] : [0, ''];
  if (kind === 'close' && TOP.includes(move)) return [1, ''];
  if (sn > FAR) return [-1, `Too far out for ${SAID[move]}`];
  if (kind === 'fat') return [-1, `Too flat for ${SAID[move]}`];
  if (kind === 'race') return move === 'float' ? [1, ''] : move === 'lay' ? [-1, 'Too fast a section for a layback'] : [0, ''];
  return [(kind === 'steep' || kind === 'bowl') && TOP.includes(move) || kind === 'wall' && move === 'lip' ? 1 : 0, ''];
}
// The one or two to light up. Where many would do, those you have done least on this wave: repeating yourself pays less.
export function fits(kind, sn, used = {}, v = 9) {
  if (sn > FAR) return ['cut']; if (sn < -.5) return [];
  if (kind === 'fat') return sn > .4 ? ['cut'] : []; if (kind === 'race') return ['float']; if (kind === 'wall') return ['carve', 'lip'];
  if (kind !== 'steep' && kind !== 'bowl') return [];
  return (kind === 'bowl' ? ['air', 'lip', 'snap', 'lay'] : ['lip', 'snap', 'air', 'lay']).filter(m => m !== 'air' || v > 8).map((m, i) => [m, (used[m] || 0) + i * .1]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(q => q[0]);
}
// The next different stretch down the line: where it begins, and what it is. A close-out has its own warning.
export function nextSection(wave, x) {
  const now = wave.kind(x); for (const q of wave.keys) if (q[0] > x && typeof q[4] === 'string' && q[4] !== now) return q[4] === 'close' ? null : { x: q[0], kind: q[4], hollow: HOLLOW.includes(q[4]) }; return null;
}
