// What a player chose and earned, kept in two places: in this browser at once, and with their own account when the page
// can reach it, so that it is still there after the app has cleared its storage or on another device.
const NAME = 'offshore-', KEEP = ['spot', 'flip', 'who', 'wear', 'look', 'light', 'tune', 'muted', 'learned', 'beaten', 'best', 'waves'];
let cloud = null, timer = 0, open = false;
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(NAME + k)) ?? d; } catch { return d; } },
  set(k, v) { const s = JSON.stringify(v); try { if (localStorage.getItem(NAME + k) === s) return; localStorage.setItem(NAME + k, s); if (open && KEEP.includes(k)) localStorage.setItem(NAME + 'at', Date.now()); } catch {} if (open && KEEP.includes(k)) later(); },
};
const all = () => { const o = { at: store.get('at', 0) }; for (const k of KEEP) { const v = store.get(k, null); if (v !== null) o[k] = v; } return o; };
function later() { if (!cloud) return; clearTimeout(timer); timer = setTimeout(push, 900); }
async function push() { try { await cloud.set(all()); } catch {} }
// Progress only ever adds up; choices go to whichever side was changed last
export function merge(mine, theirs) {
  const out = { ...(theirs.at > mine.at ? { ...mine, ...theirs } : { ...theirs, ...mine }) };
  for (const k of ['learned', 'beaten']) out[k] = { ...theirs[k], ...mine[k] };
  out.best = {}; for (const id of new Set([...Object.keys(theirs.best || {}), ...Object.keys(mine.best || {})])) { const a = theirs.best?.[id] || {}, b = mine.best?.[id] || {}; out.best[id] = { wave: Math.max(a.wave || 0, b.wave || 0), heat: Math.max(a.heat || 0, b.heat || 0) }; }
  out.waves = Math.max(theirs.waves || 0, mine.waves || 0); return out;
}
const same = (a, b) => { const flat = v => v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => k + ':' + flat(v[k])) + '}' : JSON.stringify(v); return flat(a) === flat(b); };
// Call once the game stands. use(saved) is told only when the account knew something this browser did not.
export async function connect(use) {
  open = true; const c = window.claude; if (!c?.use) return;
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = await user?.id(); if (!db || !id) return;
    const doc = db.doc(`data/users/${id}/save`), s = await doc.get(), old = s.exists ? s.data() : null; if (!old && s.metadata?.fromCache) return;      // not a real answer: leave the account alone
    const mine = all(), now = old ? merge(mine, old) : mine; cloud = doc;
    if (old && !same(now, mine)) { for (const k of [...KEEP, 'at']) if (now[k] !== undefined) try { localStorage.setItem(NAME + k, JSON.stringify(now[k])); } catch {} use(now); }
    if ((now.at || now.waves) && !same(now, old)) later();
  } catch {}
}
