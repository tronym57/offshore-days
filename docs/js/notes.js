// Comment on anything. Press the button, the wave holds still, tap what you mean: Claude's own comment box opens on that
// spot, with a line about what was going on. Outside Claude a small form sends the note, a picture and the last seconds to a gist.
import { gist, KEY_PAGE } from './gist.js';
const $ = id => document.getElementById(id);

export function makeNotes({ freeze, thaw, spotAt, scene, report, about: shares }) {
  const btn = $('note'), pick = $('pick'), ring = $('pickRing'), form = $('noteForm'); let api = null, on = false, spot = null, open = false, fromApp = false;
  const show = v => { on = v; document.body.classList.toggle('picking', v); if (!v) { ring.hidden = true; form.hidden = true; pick.classList.remove('done'); } };
  const start = () => { if (on) return; freeze(); show(true); };
  const stop = () => { if (!on) return; show(false); open = false; if (fromApp) { fromApp = false; api?.exitMode(); } thaw(); };
  const byHand = () => { open = false; pick.classList.add('done'); $('noteAbout').textContent = 'About: ' + spot.label; $('noteText').value = ''; $('noteCopy').textContent = 'Copy note'; if (report) { kept = false; form.classList.remove('sent'); $('gistCopy').textContent = 'Copy link for Claude'; $('gistCopy').hidden = !gist.link; askKey(false); } form.hidden = false; $('noteText').focus(); };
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
    if (e.target.closest('button,form')) return;
    if (open) return; spot = { ...find(e.clientX, e.clientY), at: { x: e.clientX, y: e.clientY } }; ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.hidden = false;
    if (!api) return byHand();
    const about = scene(); open = true;
    try {
      const r = await api.compose(cut(`${spot.name}, ${about.title}`, 240), { x: e.pageX, y: e.pageY }, { label: cut(`${spot.label} (${about.title})`, 120), detail: cut(about.detail, 500) });
      if (r.opened) pick.classList.add('done'); else open = false;       // another box was open: the next tap places it
    } catch { byHand(); }
  });
  btn.addEventListener('click', start); $('pickStop').addEventListener('click', stop);
  addEventListener('keydown', e => { if (on && e.key === 'Escape') { e.stopImmediatePropagation(); stop(); } }, true);
  // Into the player's own gist. The first time it asks for a key, with the note still in place.
  const say = t => { $('noteWhat').textContent = t; }, WHY = { offline: 'No connection. It will be sent when you open the game online.', key: 'GitHub did not accept the key. Paste a new one.', rights: 'The key may not write gists. Make one with the Gists permission.', refused: 'GitHub refused this report. It is kept on this phone.', busy: 'GitHub is busy. It will be sent the next time you open the game.' };
  const askKey = (v, why = '') => { $('gistSetup').hidden = !v; $('noteText').hidden = $('noteAbout').hidden = v; $('noteCopy').textContent = v ? 'Connect and send' : 'Send feedback'; say(why || (v ? '' : shares())); if (v) $('gistKey').value = ''; $('gistMore').hidden = v || !gist.ready; };
  let kept = false, sending = false;
  async function send() {
    if (sending) return; sending = true; const b = $('noteCopy'); b.disabled = true;
    try {
      if (!gist.ready && !$('gistKey').value.trim()) return askKey(true);
      if (!$('gistSetup').hidden) { b.textContent = 'Connecting…'; await gist.connect($('gistKey').value); askKey(false); }
      b.textContent = 'Sending…'; if (!kept) { const p = report($('noteText').value.trim(), spot.label, spot.at); await gist.add(p.log, p.image.toDataURL('image/jpeg', .8).split(',')[1]); kept = true; }
      await gist.send(); done('Sent. Tell Claude to pull your feedback.');
    } catch (e) {
      if (['key', 'rights'].includes(e.kind)) { gist.forget(); askKey(true, WHY[e.kind]); } else if (kept) done(WHY[e.kind] || WHY.busy); else { say(e.kind === 'offline' ? 'No connection. Try again when you are online.' : 'That did not work. Please try again.'); b.textContent = $('gistSetup').hidden ? 'Send feedback' : 'Connect and send'; }
    } finally { sending = false; b.disabled = false; }
  }
  const done = t => { form.classList.add('sent'); $('noteText').hidden = true; $('noteAbout').hidden = true; $('gistMore').hidden = !gist.link; $('gistCopy').hidden = !gist.link; say(t); $('noteCopy').textContent = 'Back to the game'; };
  if (report) { $('gistLink').href = KEY_PAGE; $('gistCopy').addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText(gist.link); ok = true; } catch {} $('gistCopy').textContent = ok ? 'Link copied' : gist.link; }); $('gistForget').addEventListener('click', () => { gist.forget(); askKey(false, 'GitHub is disconnected on this phone.'); }); }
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
