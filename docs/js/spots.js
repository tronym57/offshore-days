// The start screen's map and what it says about each spot. at: longitude, latitude. to: where the name goes, seen from the dot, in pixels.
import { LAND } from './world.js';
import { SECTION } from './section.js';

export const PLACES = {
  pipeline: { at: [-158, 21.7], to: [30, 17], short: 'Pipeline', when: 'November to February', board: ['ghost', 'Holds in big barrels'], about: 'The north shore of Oahu. Shallow reef, very close to the beach. Ridden to the right, the same peak is called Backdoor.' },
  teahupoo: { at: [-149.3, -17.8], to: [22, 21], short: 'Teahupo\'o', when: 'April to October', board: ['hypto', 'Fast and steady'], about: 'The end of the road on Tahiti. Swell comes out of deep water straight onto shallow reef, so the lip is as thick as it gets.' },
  jbay: { at: [24.9, -34], to: [-52, 12], short: 'Jeffreys Bay', when: 'June to August', board: ['driver', 'Quick between sections'], about: 'One of the longest right-hand points there is. Its sections have names, and on a good day they join up.' },
  uluwatu: { at: [115.1, -8.8], to: [-8, 21], short: 'Uluwatu', when: 'May to September', board: ['ghost', 'Holds at full speed'], about: 'Below a temple on the cliffs of Bali. You paddle out through a cave. The Racetrack is the fast part.' },
  trestles: { at: [-117.6, 33.4], to: [8, -21], short: 'Trestles', when: 'July to September', board: ['driver', 'Tight turns and airs'], about: 'A soft, even peak over cobblestones in southern California. The place for turns and airs.' },
  supertubos: { at: [-9.4, 39.3], to: [-28, 17], short: 'Supertubos', when: 'September to November', board: ['ghost', 'Holds in fast barrels'], about: 'A beach south of Peniche, Portugal. Sandbars close to shore make it short, fast and hollow.' },
  graviere: { at: [-1.4, 43.7], to: [44, -12], short: 'La Gravière', when: 'September to November', board: ['driver', 'Turns before it shuts'], about: 'Heavy sand barrels right on the beach at Hossegor, France. Many close out, so choose your moment.' },
  reef: { at: [73, 0], to: [0, -20], short: 'Coral Pass', when: '', board: ['ghost', 'Holds in long barrels'], about: 'Made up for practice. One hollow section after another, and no close-outs.' },
  point: { at: [-76, -13], to: [47, 0], short: 'Aloe Point', when: '', board: ['driver', 'Turns on open walls'], about: 'Made up for practice. A long, friendly wall with room for every turn.' },
};
const W0 = -178, E0 = 158, TOP = -88, LOW = 66, merc = la => -Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)) * 180 / Math.PI;      // Mercator, y down
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

export function makeMap(box, pick, look) {
  const world = el('div', '', 'world'); world.style.aspectRatio = `${E0 - W0}/${LOW - TOP}`; world.innerHTML = `<svg viewBox="${W0} ${TOP} ${E0 - W0} ${LOW - TOP}" aria-hidden="true"><path d="${LAND}"/></svg>`;
  const pins = {}; for (const [id, p] of Object.entries(PLACES)) {
    const b = pins[id] = el('button', '', 'pin'); b.type = 'button'; b.id = 'pin-' + id; b.style.left = (p.at[0] - W0) / (E0 - W0) * 100 + '%'; b.style.top = (merc(p.at[1]) - TOP) / (LOW - TOP) * 100 + '%'; b.style.setProperty('--x', p.to[0] + 'px'); b.style.setProperty('--y', p.to[1] + 'px');
    b.append(el('i'), el('b', p.short)); b.addEventListener('click', () => pick(id)); b.addEventListener('keydown', e => { if (/Enter|Space/.test(e.code)) e.stopPropagation(); }); for (const k of ['pointerenter', 'focus']) b.addEventListener(k, e => { if (e.pointerType !== 'touch') look(id); }); world.append(b); }
  box.append(world);
  return { mark(on, done) { for (const id in pins) { pins[id].classList.toggle('here', id === on); pins[id].classList.toggle('all', done(id)); pins[id].setAttribute('aria-label', PLACES[id].short + (done(id) ? ', all goals done' : '')); } } };
}

// The wave from take-off to the end: one bar per section, as long as it lasts, the hollow ones dark. Names stand below where there is room.
export function lineUp(sections) {
  const box = el('div', '', 'lineup'), bars = el('div', '', 'bars'), names = el('div', '', 'names'), all = sections.reduce((a, s) => a + s[0], 0); let last = null;
  for (const [len, kind, , name] of sections) { const b = el('i', '', kind === 'close' ? 'shuts' : SECTION[kind] === 'Hollow' ? 'hollow' : kind === 'race' ? 'fast' : ''); b.style.flexGrow = len; bars.append(b);
    if (last && (!name || last.name === name)) last.len += len; else names.append((last = { name: name || '', len, e: el('span', name || '') }).e); last.e.style.flexGrow = last.len; last.e.style.visibility = last.len / all < last.name.length * .021 ? 'hidden' : ''; }
  box.append(bars); if (names.textContent.trim()) box.append(names); const has = f => sections.some(f), key = [has(s => SECTION[s[1]] === 'Hollow') && 'dark is hollow', has(s => s[1] === 'race') && 'yellow is fast', has(s => s[1] === 'close') && 'striped may close out'].filter(Boolean).join(', '); if (key) box.append(el('small', key[0].toUpperCase() + key.slice(1))); box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'The sections of the wave: ' + sections.map(s => s[1] === 'close' ? 'may close out' : SECTION[s[1]]).join(', ')); return box;
}
