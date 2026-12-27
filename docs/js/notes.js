// Comment on anything. Press the button, the wave holds still, tap what you mean: Claude's own comment box opens on that
// spot, with a line about what was going on. If the viewer offers no comments, a small form copies the note instead.
const $ = id => document.getElementById(id);

export function makeNotes({ freeze, thaw, spotAt, scene }) {
  const btn = $('note'), pick = $('pick'), ring = $('pickRing'), form = $('noteForm'); let api = null, on = false, spot = null, open = false, fromApp = false;
  const show = v => { on = v; document.body.classList.toggle('picking', v); if (!v) { ring.hidden = true; form.hidden = true; pick.classList.remove('done'); } };
  const start = () => { if (on) return; freeze(); show(true); };
  const stop = () => { if (!on) return; show(false); open = false; if (fromApp) { fromApp = false; api?.exitMode(); } thaw(); };
  const byHand = () => { open = false; pick.classList.add('done'); $('noteAbout').textContent = 'About: ' + spot.label; $('noteText').value = ''; $('noteCopy').textContent = 'Copy note'; form.hidden = false; $('noteText').focus(); };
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
    if (open) return; spot = find(e.clientX, e.clientY); ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.hidden = false;
    if (!api) return byHand();
    const about = scene(); open = true;
    try {
      const r = await api.compose(cut(`${spot.name}, ${about.title}`, 240), { x: e.pageX, y: e.pageY }, { label: cut(`${spot.label} (${about.title})`, 120), detail: cut(about.detail, 500) });
      if (r.opened) pick.classList.add('done'); else open = false;       // another box was open: the next tap places it
    } catch { byHand(); }
  });
  btn.addEventListener('click', start); $('pickStop').addEventListener('click', stop);
  addEventListener('keydown', e => { if (on && e.key === 'Escape') { e.stopImmediatePropagation(); stop(); } }, true);
  form.addEventListener('submit', async e => { e.preventDefault(); const a = scene(), t = $('noteText'), all = `${t.value.trim()}\n\nAbout: ${spot.label}\n${a.title}. ${a.detail}`; try { await navigator.clipboard.writeText(all); } catch { t.value = all; t.select(); $('noteCopy').textContent = 'Select and copy'; return; } $('noteCopy').textContent = 'Copied. Paste it in the chat'; });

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
