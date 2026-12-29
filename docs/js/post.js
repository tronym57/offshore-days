// Sends feedback to a private repository on the player's own GitHub account. Reports wait on the phone until they have arrived.
// The key stays in this browser and goes nowhere but api.github.com. It should be able to write to this one repository only.
const API = 'https://api.github.com', KEY = 'offshore-post-key', WHERE = 'offshore-post-repo', OLD = 'offshore-gist-id', OLD_KEY = 'offshore-gist-key';
export const REPO = 'offshore-days-feedback';
export const KEY_PAGE = 'https://github.com/settings/personal-access-tokens/new?name=Offshore+days+feedback&description=Sends+my+game+feedback+to+my+private+repository&expires_in=366&contents=write';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const oops = kind => Object.assign(Error(kind), { kind });

async function call(method, path, body, key = get(KEY)) {
  let r; try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', ...(key && { Authorization: 'Bearer ' + key }) }, body: body && JSON.stringify(body) }); } catch { throw oops('offline'); }
  if (r.ok) return r.json(); throw oops(r.status === 401 ? 'key' : r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' ? 'rights' : r.status === 404 ? 'gone' : r.status === 422 ? 'there' : 'busy');
}
// Only ever into a repository nobody else can read
async function find(key) { const me = await call('GET', '/user', null, key), r = await call('GET', `/repos/${me.login}/${REPO}`, null, key); if (!r.private) throw oops('public'); return r.full_name; }

// --- reports that have not arrived yet ---
let opened; const db = () => opened ||= new Promise((ok, no) => { const q = indexedDB.open('offshore-feedback', 1); q.onupgradeneeded = () => q.result.createObjectStore('reports', { keyPath: 'name' }); q.onsuccess = () => ok(q.result); q.onerror = () => { opened = null; no(q.error); }; });
const ask = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { setTimeout(no, 4000, Error('storage does not answer')); const t = d.transaction('reports', mode), q = f(t.objectStore('reports')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
// An iPhone cuts the line to this storage when the app has been in the background, and never repairs it: open it again. And if
// it is gone for good, reports wait in memory, so that they can still be sent.
const spare = new Map(), store = async (mode, f) => { try { return await ask(mode, f); } catch { const old = opened; opened = null; old?.then(d => d.close()).catch(() => {}); return ask(mode, f); } };
const wait = (name, log, jpg) => store('readwrite', s => s.put({ name, log, jpg })).catch(() => { spare.set(name, { name, log, jpg }); });
const text = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(o); };

// Before there was a repository, reports went to a secret gist. Fetch those once; they then go the same way as new ones.
async function moveOld() {
  const id = get(OLD); if (!id) return; let g; try { g = await call('GET', '/gists/' + id, null, null); } catch (e) { if (e.kind !== 'gone') throw e; }
  const read = async f => { if (!f) return ''; if (!f.truncated) return f.content; const r = await fetch(f.raw_url); if (!r.ok) throw oops('busy'); return r.text(); };
  for (const f of Object.keys(g?.files || {})) if (/^\d{4}-[\d-]+\.txt$/.test(f)) { const name = f.slice(0, -4); await wait(name, await read(g.files[f]), await read(g.files[name + '.jpg.b64'])); }
  put(OLD, null); put(OLD_KEY, null);
}
let busy = null;
async function flush() {
  if (!get(WHERE)) put(WHERE, await find()); let late = null; await moveOld().catch(e => { late = e; });      // old ones may wait, new ones not
  for (const r of [...await store('readonly', s => s.getAll()).catch(() => []), ...spare.values()]) {
    // The picture first: where there is a text, the report is complete
    for (const [end, content] of [['jpg', r.jpg], ['txt', text(r.log)]]) if (content) await call('PUT', `/repos/${get(WHERE)}/contents/reports/${r.name}.${end}`, { message: `Feedback ${r.name}`, content }).catch(e => { if (e.kind !== 'there') throw e; });      // it had arrived, only the answer had not
    if (!spare.delete(r.name)) await store('readwrite', s => s.delete(r.name));
  }
  return late;
}
export const post = {
  get ready() { return !!get(KEY); },
  async connect(key) { key = key.trim(); const where = await find(key); put(KEY, key); put(WHERE, where); },
  forget() { put(KEY, null); put(WHERE, null); },
  // Kept first, sent second: closing the game in between loses nothing
  async add(log, jpg) { const d = new Date(), z = (n, k = 2) => String(n).padStart(k, 0); await wait(`${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`, log, jpg); },
  waiting: () => store('readonly', s => s.count()).catch(() => 0).then(n => n + spare.size),
  send() { return busy ||= flush().finally(() => { busy = null; }); },
};
if (post.ready) { const later = () => post.waiting().then(n => (n || get(OLD)) && post.send()).catch(() => {}); setTimeout(later, 4000); addEventListener('online', later); }
