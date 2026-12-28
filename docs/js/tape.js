// Remembers the last twenty seconds of surfing, across waves, falls and pauses: a picture three times a second and the
// numbers behind it 15 times a second. Whoever comments can slide back to the moment they mean, since a thumb is always late.
// Nothing leaves the phone by itself. It is only put together when the player sends it.
const PICS = 66, GAP = .3, ROWS = 320, LONG = 780;
const COLS = 't state s/H u speed head turn comp hollow up stick act'.split(' ');
export function makeTape(view) {
  let pics = [], rows = [], events = [], t = 0, due = 0, n = 0, ended = 0, last = 0, pace = 16;
  const grab = (into, long, flip) => { const k = long / Math.max(view.width, view.height), c = into || document.createElement('canvas'), w = Math.round(view.width * k), h = Math.round(view.height * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? w : 0, 0); g.drawImage(view, 0, 0, w, h); return c; };
  // The pictures round one moment, close together
  const near = i => i === undefined ? pics.slice(-12) : pics.slice(Math.max(0, Math.min(i - 7, pics.length - 12)), Math.max(12, i + 5));
  return {
    clear() { rows = []; events = []; spare.push(...pics.map(p => p.c)); pics = []; t = due = n = 0; },
    step(dt, r, i) { t += dt; ended = Date.now(); if (n++ % 6) return; rows.push([t, r.state + (r.tubed ? '*' : ''), r.s / r.wave.H, r.u, r.v, r.head, r.turn, r.comp, r.wave.hollowS(r.s), r.wave.up || 0, `${(i.x || 0).toFixed(1)}/${(i.y || 0).toFixed(1)}`, i.act ? 1 : 0]); if (rows.length > ROWS) rows.shift(); },
    event(name, detail) { events.push([t, name, detail]); if (events.length > 60) events.shift(); },
    // straight after the game has drawn, while its picture is still there to copy. more() tells what is where in it.
    look(flip, more) {
      const now = performance.now(); pace += (Math.min(60, now - last) - pace) * .05; last = now; if (t < due) return; due = t + (pace > 27 ? GAP * 2 : GAP);      // a phone that struggles takes fewer pictures
      const old = pics.length >= PICS ? pics.shift().c : spare.pop(); pics.push({ c: grab(old, LONG, flip), t, row: rows.at(-1), ...more?.() });
    },
    now: flip => grab(null, 1400, flip),
    get idle() { return Date.now() - ended; }, get pics() { return pics; }, get time() { return t; }, get events() { return events; },
    // i: the picture that was picked, or undefined for the moment of the button
    sheet: (o, i) => sheet(near(i), rows, events, i === undefined ? t : pics[i].t, o), log: (o, i) => log(rows, events, i === undefined ? t : pics[i].t, t, o),
  };
}
const spare = [];
const ago = (x, t) => `${x - t > .04 ? '+' : ''}${(x - t).toFixed(1).replace('-0.0', '0.0')} s`;
function log(rows, events, t, end, { words, about, detail, screen }) {
  return [words, '', 'About: ' + about, detail, screen, '', `What happened. 0 is ${end - t > .04 ? `the moment they picked, ${(end - t).toFixed(1)} s before they pressed the button` : 'when they pressed the button'}`, ...events.filter(e => rows.length && e[0] >= rows[0][0]).map(e => `${ago(e[0], t)}  ${e[1]}${e[2] ? '  ' + e[2] : ''}`), '', COLS.join('\t'), ...rows.map(r => r.map((v, i) => i === 0 ? (v - t).toFixed(2) : typeof v === 'number' ? +v.toFixed(2) : v).join('\t'))].join('\n');
}
// One picture that says it all: the words, the moment itself with the spot marked, then the seconds before it
function sheet(pics, rows, events, t, { words, about, detail, screen, now, ui, at }) {
  const W = 1500, P = 24, c = document.createElement('canvas'), g = c.getContext('2d'), F = (s, b) => { g.font = `${b ? 700 : 500} ${s}px "Zen Maru Gothic",sans-serif`; };
  const wrap = (s, size, bold, w) => { F(size, bold); const out = []; for (const para of s.split('\n')) { let l = ''; for (const q of para.split(' ')) { if (l && g.measureText(l + ' ' + q).width > w) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } out.push(l); } return out; };
  const tall = now.height > now.width, nw = tall ? 560 : W - 2 * P, nh = Math.round(nw * now.height / now.width), textW = tall ? W - 3 * P - nw : W - 2 * P;
  const lines = [[wrap(words, 34, true, textW), 34, true, '#34474e'], [wrap('About: ' + about, 24, true, textW), 24, true, '#b8573f'], [wrap(detail, 20, false, textW), 20, false, '#34474e'], [wrap(screen, 20, false, textW), 20, false, '#566765']], th = lines.reduce((h, l) => h + l[0].length * l[1] * 1.3 + 12, 0);
  const seen = events.filter(e => pics.length && e[0] >= t - 6 && e[0] <= t + 2).map(e => `${ago(e[0], t)}  ${e[1]}${e[2] ? ', ' + e[2] : ''}`), more = seen.length ? wrap(seen.join('    '), 20, false, textW) : [];
  const shots = pics.map(p => p.c), per = tall ? 6 : 3, cw = Math.floor((W - P * (per + 1)) / per), ch = shots.length ? Math.max(...shots.map(s => Math.round(cw * s.height / s.width))) : 0, rowsN = Math.ceil(shots.length / per);
  const head = th + more.length * 26 + 2 * P, top = tall ? Math.max(head, nh + 2 * P) : head + nh + P; c.width = W; c.height = Math.ceil(top + rowsN * (ch + 58) + P);
  g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'top'; let y = P; const x = tall ? nw + 2 * P : P;
  for (const [ls, size, bold, col] of lines) { F(size, bold); g.fillStyle = col; for (const l of ls) { g.fillText(l, x, y); y += size * 1.3; } y += 12; }
  F(20); g.fillStyle = '#2f7080'; for (const l of more) { g.fillText(l, x, y); y += 26; }
  const ny = tall ? P : y + 8, k = nw / ui.w; g.save(); g.beginPath(); g.rect(P, ny, nw, nh); g.clip(); g.drawImage(now, P, ny, nw, nh);
  for (const b of ui.boxes) { g.fillStyle = b.fill; g.beginPath(); g.roundRect(P + b.x * k, ny + b.y * k, b.w * k, b.h * k, 10 * k); if (b.fill) g.fill(); if (b.text) { F(Math.max(11, b.size * k), true); g.fillStyle = b.color; g.fillText(b.text, P + b.tx * k, ny + b.ty * k, Math.max(20, b.tw * k + 4)); } }
  if (at) { g.lineWidth = 7; g.strokeStyle = '#34474e'; g.beginPath(); g.arc(P + at.x * k, ny + at.y * k, 34, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#efcf7d'; g.stroke(); } g.restore();
  pics.forEach((p, i) => { const px = P + (i % per) * (cw + P), py = top + Math.floor(i / per) * (ch + 58), hh = Math.round(cw * p.c.height / p.c.width); if (p.t === t) { g.fillStyle = '#b8573f'; g.fillRect(px - 7, py - 7, cw + 14, hh + 14); } g.drawImage(p.c, px, py, cw, hh); const r = p.row; F(tall ? 17 : 20, true); g.fillStyle = '#34474e'; g.fillText(ago(p.t, t) + (r ? `  ${r[1]}` : ''), px, py + ch + 5); F(tall ? 15 : 18); g.fillStyle = '#566765'; if (r) g.fillText(tall ? `${Math.round(r[4] * 3.6)} km/h u${r[3].toFixed(2)}` : `${Math.round(r[4] * 3.6)} km/h   u ${r[3].toFixed(2)}   s ${r[2].toFixed(2)}   hollow ${r[8].toFixed(2)}`, px, py + ch + 28, cw); });
  return c;
}
// The buttons and words on the screen, which are not part of the game's own picture
export function screenNow(viewH) {
  const boxes = [], skip = '#pick,#note,svg', clear = c => c === 'transparent' || /, 0\)$/.test(c);
  for (const e of document.body.querySelectorAll('*')) { if (e.closest(skip) || !e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > viewH || r.right < 0 || r.left > innerWidth) continue;
    const s = getComputedStyle(e), own = [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim()), fill = e.tagName === 'CANVAS' || clear(s.backgroundColor) ? '' : s.backgroundColor; if (!own && !fill) continue; let q = r; if (own) { const a = document.createRange(); a.selectNodeContents(own); q = a.getBoundingClientRect(); }
    boxes.push({ x: r.left, y: r.top, w: r.width, h: r.height, fill, text: own ? own.data.trim().replace(/\s+/g, ' ') : '', color: s.color, size: parseFloat(s.fontSize), tx: q.left, ty: q.top, tw: q.width }); if (boxes.length > 260) break; }
  return { w: innerWidth, h: viewH, boxes };
}
