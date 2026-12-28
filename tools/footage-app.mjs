// The footage tool as a page: npm run footage -- app. It answers this computer only.
import { spawn } from 'node:child_process'; import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { basename, extname, join, resolve, sep } from 'node:path'; import { pipeline } from 'node:stream/promises'; import { fileURLToPath } from 'node:url';
import { MOVES, check, dirs, moments, root, slug, sums, video } from './footage.mjs';
const here = fileURLToPath(new URL('.', import.meta.url)), videos = join(root, 'videos'), TYPES = { '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg' };
const read = f => existsSync(f) ? readFileSync(f, 'utf8') : '';

// One job at a time: getting a video or sorting one, by the same commands as in the terminal
const jobs = []; let last = Promise.resolve(), ids = 0;
const PROMPT = name => `Use the footage skill on the video ${name}, which is in footage/videos/ already. Do steps 2 to 4 completely, on your own: find every maneuver, name it, sort, fill in the tracks and sort again. Only write moments.json. Do not change the game and do not commit. End with one line for each maneuver you were unsure about.`;
// Claude Code on this computer, allowed to look at footage/, write there and run the footage commands, and nothing else
const claude = name => { const at = '/' + resolve(root); return ['claude', ['-p', PROMPT(name), '--strict-mcp-config', '--add-dir', root, '--tools', 'Read,Write,Edit,Glob,Bash,Skill', '--allowedTools', 'Skill(footage)', `Read(${at}/**)`, `Edit(${at}/videos/${name}/moments.json)`, ...['look', 'sort', 'list', 'learn'].map(c => `Bash(npm run footage -- ${c}:*)`)]]; };
const find = name => { const v = state().videos.find(v => v.name === name); return job('Claude is finding the maneuvers in ' + (v?.title || name), claude(name)); };
function job(what, args, after) {
  const j = { id: ++ids, what, state: 'waiting' }; jobs.push(j); if (jobs.length > 20) jobs.shift();
  last = last.then(() => new Promise(done => {
    j.state = 'working'; let err = ''; let out = ''; const [cmd, list] = args[0] === 'claude' ? args : [process.execPath, [join(here, 'footage.mjs'), ...args]], p = spawn(cmd, list, { cwd: join(here, '..'), stdio: ['ignore', 'pipe', 'pipe'] }); p.stdout.on('data', d => out = (out + d).slice(-3000)); p.on('error', e => err = e.code === 'ENOENT' ? 'Claude Code is not installed here, or not on the path. Get it from claude.com/claude-code' : e.message); p.stderr.on('data', d => err = (err + d).slice(-3000));
    p.on('close', code => { j.state = code ? 'failed' : 'done'; if (code) j.why = (err + '\n' + (cmd === 'claude' ? out : '')).trim(); else if (cmd === 'claude') j.why = out.trim(); after?.(code ? '' : out.split('\n')[0].startsWith('Already') ? '' : / ?([\w-]+)\n\d+:/.exec(out)?.[1]); done(); });
  })); return j;
}
let game; const measure = () => { let s = ''; spawn(process.execPath, [join(here, 'footage.mjs'), 'game']).stdout.on('data', d => s += d).on('end', () => { try { game = JSON.parse(s); } catch { } }); };      // takes some seconds, so beside the app
const state = () => ({
  game,
  moves: MOVES, jobs, found: moments(), learned: sums(moments()),
  videos: dirs(videos).filter(d => existsSync(join(videos, d, 'info.json')) && video(join(videos, d))).map(d => { const was = read(join(videos, d, 'moments.json')); let list = [], broken; try { list = JSON.parse(was || '[]'); if (!Array.isArray(list)) throw Error('not a list'); } catch (e) { list = []; broken = e.message; } return { ...JSON.parse(read(join(videos, d, 'info.json'))), name: d, src: video(join(videos, d)), moments: list, was, broken }; }),
});

function file(req, res, path) {
  const f = resolve(root, path); if (!f.startsWith(resolve(root) + sep) || !TYPES[extname(f)] || !existsSync(f)) return send(res, 404, { error: 'Not here' });
  const size = statSync(f).size, r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ''), a = r ? +r[1] : 0, b = r && r[2] ? Math.min(+r[2], size - 1) : size - 1;
  if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
  res.writeHead(r ? 206 : 200, { 'Content-Type': TYPES[extname(f)], 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', ...(r && { 'Content-Range': `bytes ${a}-${b}/${size}` }) });
  pipeline(createReadStream(f, { start: a, end: b }), res).catch(() => {});      // the browser may stop listening
}
const send = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
async function body(req) { let s = ''; for await (const c of req) if ((s += c).length > 2e6) throw Error('Too much'); return JSON.parse(s); }

export function serve(port) {
  const server = createServer(async (req, res) => {
    try {
      // Only this page may ask: another site open in the browser must not reach it
      const at = [`localhost:${server.address().port}`, `127.0.0.1:${server.address().port}`], url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname);
      if (!at.includes(req.headers.host) || (req.method !== 'GET' && !at.some(a => req.headers.origin === 'http://' + a))) return send(res, 403, { error: 'Only from this page' });
      if (req.method === 'GET') {
        if (path === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(read(join(here, 'footage.html'))); }
        if (path === '/api/state') return send(res, 200, state());
        if (path.startsWith('/files/')) return file(req, res, path.slice(7));
      } else if (path === '/api/add') {
        const { link } = await body(req); if (!/^https?:\/\/\S+$/.test(link)) return send(res, 400, { error: 'That is not a link.' });
        return send(res, 200, job('Getting ' + link, ['add', link], name => name && find(name)));
      } else if (path === '/api/upload') {
        const name = basename(url.searchParams.get('name') || ''), ext = extname(name).toLowerCase(); if (!TYPES[ext] || ext === '.jpg') return send(res, 400, { error: 'Use an mp4, mov, webm or ogv file.' });
        const id = slug(basename(name, extname(name))) || 'video'; if (existsSync(join(videos, id, 'info.json'))) return send(res, 409, { error: `There is already a video called ${id}. Rename the file first.` });
        const dir = join(root, 'uploads', String(Date.now())), f = join(dir, id + ext); mkdirSync(dir, { recursive: true });
        try { await pipeline(req, createWriteStream(f)); } catch (e) { rmSync(dir, { recursive: true, force: true }); throw e; }
        return send(res, 200, job('Reading ' + name, ['add', f], name => { rmSync(dir, { recursive: true, force: true }); if (name) find(name); }));
      } else if (['/api/moments', '/api/sort', '/api/find'].includes(path)) {
        const { name, list, was } = await body(req), v = state().videos.find(v => v.name === name); if (!v) return send(res, 404, { error: 'No such video' });
        if (path === '/api/sort') return send(res, 200, job('Sorting ' + v.title, ['sort', name]));
        if (path === '/api/find') return send(res, 200, find(name));
        if (was !== v.was) return send(res, 409, { error: 'The list was changed somewhere else, perhaps by Claude. It is loaded again now: please repeat your last step.' });
        const bad = check(list, v.seconds, v.cuts); if (bad.length) return send(res, 400, { error: bad.join('\n') });
        const now = JSON.stringify(list.sort((a, b) => a.start - b.start), null, 2) + '\n'; writeFileSync(join(videos, name, 'moments.json'), now); return send(res, 200, { was: now });
      }
      send(res, 404, { error: 'Not here' });
    } catch (e) { if (!res.headersSent) send(res, 500, { error: e.message }); else res.destroy(); }
  });
  server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken. Is the app open already? Else: PORT=8091 npm run footage -- app` : e.message); process.exit(1); });
  measure(); server.listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${server.address().port}   (Ctrl+C stops it)`));
}
