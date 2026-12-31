// What a player chose and earned, kept in two places: in this browser at once, and with their own account when the page
// can reach it, so that it is still there after the app has cleared its storage or on another device.
const NAME = 'offshore-', KEEP = ['spot', 'flip', 'sides', 'who', 'wear', 'look', 'light', 'tune', 'muted', 'learned', 'beaten', 'best', 'waves', 'stats'], OWN = [...KEEP, 'at', 'face', 'faceOf', 'you', 'youOf'];
let cloud = null, timer = 0, open = false;
// Several people can share one phone. Everyone has their own copy of OWN; the rest belongs to the phone. The first player's
// things keep the names they had before there were players, and only that player is kept with a Claude account.
const raw = { get(k, d) { try { return JSON.parse(localStorage.getItem(NAME + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(NAME + k, JSON.stringify(v)); } catch {} } };
const key = (k, id = players.id) => id && OWN.includes(k) ? `p.${id}.${k}` : k;
export const players = {
  list: raw.get('players', [{ id: '', name: 'Player 1' }]), id: raw.get('player', ''),
  get now() { return this.list.find(p => p.id === this.id); },
  read(id, k, d) { return raw.get(key(k, id), d); },
  pick(id) { clearTimeout(timer); this.id = id; raw.set('player', id); },
  add() { let n = 1; while (this.list.some(p => p.name === 'Player ' + n)) n++; const p = { id: Date.now().toString(36), name: 'Player ' + n }; this.list.push(p); raw.set('players', this.list); this.pick(p.id); },
  rename(name) { name = name.trim().slice(0, 16); if (name) { this.now.name = name; raw.set('players', this.list); } return this.now.name; },
  remove() { if (this.list.length < 2) return; for (const k of OWN) try { localStorage.removeItem(NAME + key(k)); } catch {} this.list = this.list.filter(p => p.id !== this.id); raw.set('players', this.list); this.pick(this.list[0].id); },
};
if (!Array.isArray(players.list) || !players.list.length) players.list = [{ id: '', name: 'Player 1' }]; if (!players.now) players.id = players.list[0].id;
export const store = {
  get(k, d) { return raw.get(key(k), d); },
  set(k, v) { const mine = KEEP.includes(k); k = key(k); const s = JSON.stringify(v); try { if (localStorage.getItem(NAME + k) === s) return; localStorage.setItem(NAME + k, s); if (open && mine) localStorage.setItem(NAME + key('at'), Date.now()); } catch {} if (open && mine) later(); },
};
const all = () => { const o = { at: store.get('at', 0) }; for (const k of KEEP) { const v = store.get(k, null); if (v !== null) o[k] = v; } return o; };
function later() { if (!cloud || players.id) return; clearTimeout(timer); timer = setTimeout(push, 900); }
async function push() { try { await cloud.set(all()); } catch {} }
// Progress only ever adds up; choices go to whichever side was changed last
export function merge(mine, theirs) {
  const out = { ...(theirs.at > mine.at ? { ...mine, ...theirs } : { ...theirs, ...mine }) };
  for (const k of ['learned', 'beaten']) out[k] = { ...theirs[k], ...mine[k] };
  out.best = {}; for (const id of new Set([...Object.keys(theirs.best || {}), ...Object.keys(mine.best || {})])) { const a = theirs.best?.[id] || {}, b = mine.best?.[id] || {}; out.best[id] = { wave: Math.max(a.wave || 0, b.wave || 0), heat: Math.max(a.heat || 0, b.heat || 0), cash: Math.max(a.cash || 0, b.cash || 0), total: Math.max(a.total || 0, b.total || 0) }; }
  out.waves = Math.max(theirs.waves || 0, mine.waves || 0); const [a, b] = [theirs.stats, mine.stats]; if (a || b) out.stats = (a?.time || 0) > (b?.time || 0) ? a : b; return out;
}
const same = (a, b) => { const flat = v => v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => k + ':' + flat(v[k])) + '}' : JSON.stringify(v); return flat(a) === flat(b); };
// Call once the game stands. use(saved) is told only when the account knew something this browser did not.
export async function connect(use) {
  open = true; const c = window.claude; if (!c?.use || players.id) return;
  try {
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]), id = await user?.id(); if (!db || !id) return;
    const doc = db.doc(`data/users/${id}/save`), s = await doc.get(), old = s.exists ? s.data() : null; if (!old && s.metadata?.fromCache) return;      // not a real answer: leave the account alone
    const mine = all(), now = old ? merge(mine, old) : mine; cloud = doc;
    if (old && !same(now, mine)) { for (const k of [...KEEP, 'at']) if (now[k] !== undefined) try { localStorage.setItem(NAME + k, JSON.stringify(now[k])); } catch {} use(now); }
    if ((now.at || now.waves) && !same(now, old)) later();
  } catch {}
}
