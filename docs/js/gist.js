// Sends feedback to one secret gist on the player's own GitHub account. Reports wait on the phone until they have arrived.
// The key stays in this browser and goes nowhere but api.github.com. It must never have more than the Gists permission.
const API = 'https://api.github.com/gists', TITLE = 'Offshore days feedback', KEEP = 20, KEY = 'offshore-gist-key', ID = 'offshore-gist-id';
export const KEY_PAGE = 'https://github.com/settings/personal-access-tokens/new?name=Offshore+days&description=Sends+my+game+feedback+to+a+gist&expires_in=366&gists=write';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };

async function call(method, path = '', body, key = get(KEY)) {
  let r; try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + key }, body: body && JSON.stringify(body) }); } catch { throw Object.assign(Error('offline'), { kind: 'offline' }); }
  if (r.ok) return r.json(); throw Object.assign(Error('GitHub ' + r.status), { kind: r.status === 401 ? 'key' : r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' ? 'rights' : r.status === 404 ? 'gone' : r.status === 422 ? 'refused' : 'busy' });
}
// The gist from last time, also after the game was deleted and added again
async function find(key) { for (let p = 1; p <= 3; p++) { const l = await call('GET', `?per_page=100&page=${p}`, null, key), g = l.find(g => g.description === TITLE); if (g) return g.id; if (l.length < 100) break; } return null; }

// --- reports that have not arrived yet ---
let opened; const db = () => opened ||= new Promise((ok, no) => { const q = indexedDB.open('offshore-feedback', 1); q.onupgradeneeded = () => q.result.createObjectStore('reports', { keyPath: 'name' }); q.onsuccess = () => ok(q.result); q.onerror = () => { opened = null; no(q.error); }; });
const store = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('reports', mode), q = f(t.objectStore('reports')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };

let busy = null;
async function flush() {
  for (const r of await store('readonly', s => s.getAll())) {
    const files = { [r.name + '.txt']: { content: r.log }, [r.name + '.jpg.b64']: { content: r.jpg } };
    for (let again = 0; ; again++) try {
      if (!get(ID)) { const id = await find(); if (id) put(ID, id); }
      if (get(ID)) { const g = await call('GET', '/' + get(ID)), old = [...new Set(Object.keys(g.files).map(f => f.split('.')[0]).filter(n => /^\d{4}-/.test(n)))].sort().slice(0, -(KEEP - 1)); for (const f of Object.keys(g.files)) if (old.includes(f.split('.')[0])) files[f] = null; await call('PATCH', '/' + get(ID), { files }); }
      else put(ID, (await call('POST', '', { description: TITLE, public: false, files })).id);
      break;
    } catch (e) { if (e.kind !== 'gone' || again) throw e; put(ID, null); }      // the gist was deleted: start a new one
    await store('readwrite', s => s.delete(r.name));
  }
}
export const gist = {
  get ready() { return !!get(KEY); }, get link() { return get(ID) && 'https://gist.github.com/' + get(ID); },
  async connect(key) { key = key.trim(); const id = await find(key); put(KEY, key); put(ID, id); },
  forget() { put(KEY, null); },
  // Kept first, sent second: closing the game in between loses nothing
  async add(log, jpg) { const d = new Date(), z = (n, k = 2) => String(n).padStart(k, 0), name = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; await store('readwrite', s => s.put({ name, log, jpg })); },
  waiting: () => store('readonly', s => s.count()).catch(() => 0),
  send() { return busy ||= flush().finally(() => { busy = null; }); },
};
if (gist.ready) { const later = () => gist.waiting().then(n => n && gist.send()).catch(() => {}); setTimeout(later, 4000); addEventListener('online', later); }
