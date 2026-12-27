// The game on its own web address: playable offline from the Home Screen, and told when a new version is ready.
// Inside Claude, and while testing on this machine, it does nothing. Add ?home to try it locally.
const local = /^(localhost|127\.|\[::1\])/.test(location.hostname), here = window.top === window && !window.claude && (!local || new URLSearchParams(location.search).has('home'));
if (here) {
  document.body.classList.add('athome');        // comments go to Claude, so their button stays there
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) start().catch(() => {});
}
async function start() {
  const btn = document.getElementById('fresh'), reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  let asked = false;
  const offer = () => { if (reg.waiting && navigator.serviceWorker.controller) btn.hidden = false; };
  const watch = w => w?.addEventListener('statechange', offer);
  watch(reg.installing); offer(); reg.addEventListener('updatefound', () => watch(reg.installing)); reg.update().catch(() => {});        // look now: browsers may put it off
  btn.addEventListener('click', () => { asked = true; btn.disabled = true; btn.textContent = 'Updating…'; if (reg.waiting) reg.waiting.postMessage('go'); else location.reload(); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload(); });
  // An app left open in the background looks again when it comes back
  let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 6e4) { last = Date.now(); reg.update().catch(() => {}); } });
}
