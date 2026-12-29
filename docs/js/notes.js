// Comment on anything. Press the button, the wave holds still, tap what you mean: Claude's own comment box opens on that
// spot, with a line about what was going on. Outside Claude a small form sends the note, a picture and the last seconds to a private repository.
import { post, KEY_PAGE, REPO } from './post.js';
const $ = id => document.getElementById(id);

export function makeNotes({ freeze, thaw, spotAt, scene, report, rewind }) {
  const btn = $('note'), pick = $('pick'), ring = $('pickRing'), form = $('noteForm'); let api = null, on = false, spot = null, open = false, fromApp = false, film = null, i = 0;
  // While the form is open nothing behind it can be tapped or typed into, however the page moves under the keyboard
  let shut = []; const lock = v => { if (v) { if (!shut.length) shut = [...document.body.children].filter(e => e !== pick && !e.inert && e.tagName !== 'SCRIPT'); } for (const e of shut) e.inert = v; if (!v) shut = []; };
  const show = v => { on = v; document.body.classList.toggle('picking', v); wind(v); if (!v) { lock(false); ring.hidden = true; form.hidden = true; pick.classList.remove('done'); } };
  const start = () => { if (on) return; freeze(); show(true); };
  const stop = () => { if (!on) return; show(false); open = false; if (fromApp) { fromApp = false; api?.exitMode(); } thaw(); };
  // Words that were typed but not sent are still there the next time
  const byHand = () => { open = false; $('rewind').hidden = true; pick.classList.add('done'); $('noteAbout').textContent = 'About: ' + spot.label; $('noteCopy').textContent = 'Copy note'; if (report) { if (kept) $('noteText').value = ''; kept = false; form.classList.remove('sent'); askKey(false); } form.hidden = false; lock(true); $('noteText').focus(); };
  // --- the last seconds as a strip to slide through. i is the picture shown; one past the last is now ---
  const past = $('past'), bar = $('reelBar'), then = () => film?.pics[i], secs = () => film.end - then().t;
  const shares = () => film ? `Sends ${then() ? 'this moment' : 'a picture of now'} and the seconds around it.` : 'Sends a picture of this moment.';
  function wind(v) {
    film = v && report && rewind?.() || null; $('rewind').hidden = !film; past.hidden = true; $('pickHint').textContent = film ? 'Slide to the moment, then tap what you mean' : 'Tap what you want to comment on'; if (!film) return;
    const c = $('reelPics'), r = bar.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), W = c.width = r.width * k, H = c.height = r.height * k, g = c.getContext('2d'), P = film.pics, w = Math.max(H * .6, H * Math.min(1.6, P.at(-1).c.width / P.at(-1).c.height)), n = Math.ceil(W / w);
    for (let j = 0; j < n; j++) { const s = P[Math.min(P.length - 1, Math.round((j + .5) / n * P.length))].c, a = W / n / H, sw = Math.min(s.width, s.height * a), sh = sw / a; g.drawImage(s, (s.width - sw) / 2, (s.height - sh) * .42, sw, sh, j * W / n, 0, W / n + 1, H); }
    g.fillStyle = '#efcf7d'; for (const [t, name] of film.events) if (['move', 'wipe', 'land', 'new wave'].includes(name)) { const j = P.findIndex(p => p.t >= t); if (j > 0) { g.beginPath(); g.arc(j / P.length * W, H - 7 * k, 3.5 * k, 0, 7); g.fill(); } }      // where something happened
    bar.setAttribute('aria-valuemax', P.length); const from = P.findLastIndex(p => p.t <= film.end - film.back); go(film.back ? Math.max(0, from) : P.length);
  }
  function go(j) {
    i = Math.max(0, Math.min(film.pics.length, Math.round(j))); const p = then(); past.hidden = !p; $('when').textContent = p ? `${secs().toFixed(1)} s ago` : 'Now'; $('reelAt').style.left = i / film.pics.length * 100 + '%'; bar.setAttribute('aria-valuenow', i); bar.setAttribute('aria-valuetext', $('when').textContent);
    if (p) { past.width = p.c.width; past.height = p.c.height; past.getContext('2d').drawImage(p.c, 0, 0); }
  }
  const slide = e => { const r = bar.getBoundingClientRect(); go((e.clientX - r.left) / r.width * film.pics.length); };
  bar.addEventListener('pointerdown', e => { e.preventDefault(); bar.setPointerCapture(e.pointerId); bar.dataset.on = 1; slide(e); }); bar.addEventListener('pointermove', e => { if (bar.dataset.on) slide(e); }); for (const k of ['pointerup', 'pointercancel']) bar.addEventListener(k, () => { delete bar.dataset.on; });
  addEventListener('keydown', e => { if (on && film && form.hidden && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); go(i + (e.key === 'ArrowLeft' ? -1 : 1)); } }, true);
  // An older picture may have another shape than the page, when the phone was turned: from the page to that picture's own page
  const inPast = (x, y) => { const p = then(), W = pick.clientWidth, H = pick.clientHeight, k = Math.min(W / p.w, H / p.h); return { x: (x - (W - p.w * k) / 2) / k, y: (y - (H - p.h * k) / 2) / k }; };
  const cut = (s, n) => { while (new TextEncoder().encode(s).length > n) s = s.slice(0, -1); return s; };

  // What did they touch? A button or a line of text, or something out on the water.
  function find(x, y) {
    pick.style.visibility = 'hidden'; const e = document.elementFromPoint(x, y); pick.style.visibility = '';
    const ui = e?.closest('button,label,h1,h2,h3,li,p,svg,kbd,small,strong,#score,#stick,#task,.bar,.knob,.panel');
    if (!ui) { const name = spotAt(x, y); return { label: name, name }; }
    const words = (ui.getAttribute("aria-label") || ui.innerText || ui.textContent).trim().replace(/\s+/g, ' ').slice(0, 48);
    return { label: words || ui.id || 'the screen', name: 'screen: ' + (ui.closest('[id]')?.id || ui.tagName.toLowerCase()) };
  }
  pick.addEventListener('click', async e => {
    if (e.target.closest('button,form,#rewind') || open || !form.hidden && report) return;
    if (then()) { const at = inPast(e.clientX, e.clientY), name = spotAt(at.x, at.y, then().spots); spot = { label: name, name, at }; } else spot = { ...find(e.clientX, e.clientY), at: { x: e.clientX, y: e.clientY } }; ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.hidden = false;
    if (!api) return byHand();
    const about = scene(); open = true;
    try {
      const r = await api.compose(cut(`${spot.name}, ${about.title}`, 240), { x: e.pageX, y: e.pageY }, { label: cut(`${spot.label} (${about.title})`, 120), detail: cut(about.detail, 500) });
      if (r.opened) pick.classList.add('done'); else open = false;       // another box was open: the next tap places it
    } catch { byHand(); }
  });
  btn.addEventListener('click', start); $('pickStop').addEventListener('click', stop); $('noteShut').addEventListener('click', stop);
  addEventListener('keydown', e => { if (on && e.key === 'Escape') { e.stopImmediatePropagation(); stop(); } }, true);
  // Into the player's own private repository. The first time it asks for a key, with the note still in place.
  const say = t => { $('noteWhat').textContent = t; }, WHY = { offline: 'No connection. It will be sent when you open the game online.', key: 'GitHub did not accept the key. Paste a new one.', gone: `This key cannot see a repository called ${REPO}. Choose it when you make the key.`, public: `${REPO} is public, so anyone could read your feedback. Make it private first.`, rights: 'The key may not write. Make one with Contents set to Read and write.', busy: 'GitHub is busy. It will be sent the next time you open the game.' };
  const askKey = (v, why = '') => { $('postSetup').hidden = !v; $('noteText').hidden = $('noteAbout').hidden = v; $('noteCopy').textContent = v ? 'Connect and send' : 'Send feedback'; say(why || (v ? '' : shares())); if (v) $('postKey').value = ''; $('postMore').hidden = v || !post.ready; };
  let kept = false, sending = false;
  async function send() {
    if (sending) return; sending = true; const b = $('noteCopy'); b.disabled = true;
    try {
      if (!post.ready && !$('postKey').value.trim()) return askKey(true);
      if (!$('postSetup').hidden) { b.textContent = 'Connecting…'; await post.connect($('postKey').value); askKey(false); }
      b.textContent = 'Sending…'; if (!kept) { const p = report($('noteText').value.trim(), spot.label, spot.at, then() ? i : undefined); await post.add(p.log, p.jpg); kept = true; }
      await post.send(); done('Sent. Tell Claude to check your feedback.');
    } catch (e) {
      if (['key', 'rights', 'gone', 'public'].includes(e.kind)) { post.forget(); askKey(true, WHY[e.kind]); } else if (kept) done(WHY[e.kind] || WHY.busy); else { say(e.kind === 'offline' ? 'No connection. Try again when you are online.' : `That did not work (${String(e?.message || e || 'unknown').slice(0, 90)}). Please try again.`); b.textContent = $('postSetup').hidden ? 'Send feedback' : 'Connect and send'; }
    } finally { sending = false; b.disabled = false; }
  }
  const done = t => { form.classList.add('sent'); $('noteText').hidden = true; $('noteAbout').hidden = true; $('postMore').hidden = true; say(t); $('noteCopy').textContent = 'Back to the game'; };
  if (report) { $('postLink').href = KEY_PAGE; $('postForget').addEventListener('click', () => { post.forget(); askKey(false, 'GitHub is disconnected on this phone.'); }); }
  form.addEventListener('submit', async e => { e.preventDefault(); if (report) return form.classList.contains('sent') ? stop() : send(); const a = scene(), t = $('noteText'), all = `${t.value.trim()}\n\nAbout: ${spot.label}\n${a.title}. ${a.detail}`; try { await navigator.clipboard.writeText(all); } catch { t.value = all; t.select(); $('noteCopy').textContent = 'Select and copy'; return; } $('noteCopy').textContent = 'Copied. Paste it in the chat'; });

  // The comment service arrives a moment after the page, or never
  (async () => {
    const c = await globalThis.claude?.use?.('comments'); if (!c?.customAnchors) return;
    api = await c.customAnchors({
      mode: v => { if (v) { if (!on) { fromApp = true; start(); } } else if (fromApp && !open) { fromApp = false; stop(); } },      // the app's own comment button freezes the wave too
      threads: () => api?.placed({}),                                    // a moving sea has no fixed place for a pin: comments live in the list
      reveal: () => {},
      composing: v => { if (v) open = true; else if (open) stop(); },
    });
    api.placed({});
  })().catch(() => { api = null; });
  return { get on() { return on; }, stop };
}
