// Turns surf videos into pictures of single maneuvers, sorted into folders. All of it stays in footage/, which is never committed.
// npm run footage -- add <YouTube link or video file> [--from 1:20] [--to 3:00] [--fps 3]   get a video and draw its contact sheets
// npm run footage -- look <video> <from> <to> [--fps 12]    a closer contact sheet of a few seconds
// npm run footage -- sort <video>                           read its moments.json, fill maneuvers/<move>/
// npm run footage -- list                                   videos, and how many of each maneuver
// npm run footage -- learn                                  how long each maneuver takes and how far it turns
// npm run footage -- app                                    all of this in a page in your browser
// Needs ffmpeg, and yt-dlp for links.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = process.env.FOOTAGE_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'footage'), videos = join(root, 'videos'), sorted = join(root, 'maneuvers');

// The folders. Names follow what the game awards in ride.js, so a folder can be held against the move it should improve.
export const MOVES = {
  'take-off': 'Take-off', pump: 'Pumping', 'bottom-turn': 'Bottom turn', 'top-turn': 'Top turn', snap: 'Snap', 're-entry': 'Re-entry', carve: 'Carve', 'layback-hack': 'Layback hack',
  cutback: 'Cutback', roundhouse: 'Roundhouse cutback', 'snap-reverse': 'Snap reverse', 'carving-360': 'Carving 360', floater: 'Floater', barrel: 'Barrel',
  air: 'Air', 'air-reverse': 'Air reverse', 'alley-oop': 'Alley-oop', backflip: 'Backflip', wipeout: 'Wipeout', unsure: 'Not sure yet',
};

class Stop extends Error {}
const stop = m => { throw new Stop(m); };
const round = (x, n = 2) => +x.toFixed(n), pad = (x, n) => String(x).padStart(n, '0');
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const seconds = v => { const s = String(v); if (!/^(\d+:){0,2}\d+(\.\d+)?$/.test(s)) stop(`"${s}" is not a time. Use seconds (83.5) or 1:23.5`); return s.split(':').reduce((a, b) => a * 60 + +b, 0); };
export const dirs = d => existsSync(d) ? readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort() : [];
const json = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { stop(`${f}: ${e.message}`); } };
const save = (f, o) => writeFileSync(f, JSON.stringify(o, null, 2) + '\n');

function run(cmd, args, opt = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 28, stdio: [opt.input ? 'pipe' : 'ignore', 'pipe', 'pipe'], ...opt });
  if (r.error?.code === 'ENOENT') stop(`${cmd} is not installed. On a Mac: brew install ffmpeg yt-dlp`);
  if (r.error || r.status) stop(`${cmd} failed:\n${String(r.stderr || r.error).trim().split('\n').slice(-6).join('\n')}`);
  return r;
}
const ytdlp = args => run('yt-dlp', ['--no-playlist', '--js-runtimes', 'node', ...args]);      // YouTube needs a script engine, and Node is already here. Needs a recent yt-dlp
const ffmpeg = (args, opt) => run('ffmpeg', ['-hide_banner', '-y', ...args], opt);

function probe(file) {
  const p = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,avg_frame_rate,sample_aspect_ratio:stream_side_data=rotation:format=duration', '-of', 'json', file]).stdout), s = p.streams?.[0];
  if (!s) stop('There is no picture in ' + file);
  const [a, b] = s.avg_frame_rate.split('/').map(Number), [sw, sh] = (s.sample_aspect_ratio || '1:1').split(':').map(Number), wide = s.width * (sw && sh ? sw / sh : 1), turned = Math.abs(s.side_data_list?.find(d => d.rotation)?.rotation || 0) % 180 === 90;
  return { seconds: round(+p.format.duration, 3), fps: round(a / b || 0), aspect: round(turned ? s.height / wide : wide / s.height, 4) };
}

// Where the film jumps to another shot: a new shot is often a new wave, and a turn never runs across one.
function cuts(file) {
  const log = String(ffmpeg(['-i', file, '-an', '-vf', "scale=320:-2,select='gt(scene,.3)',showinfo", '-f', 'null', '-']).stderr);
  return [...log.matchAll(/pts_time:\s*([\d.]+)/g)].map(m => round(+m[1]));
}

// ---- contact sheets: small frames in a grid, each with its time. The digits are drawn here, as not every ffmpeg can write text. ----
const GLYPH = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 1, 1], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], ':': [0, 2, 0, 2, 0], '.': [0, 0, 0, 0, 2] };
function label(buf, W, x0, y0, text, back) {
  const k = 4, w = (text.length * 4 + 1) * k, h = 7 * k, put = (x, y, c) => buf.set(c, (y * W + x) * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = Math.floor(x / k) - 1, j = Math.floor(y / k) - 1, g = GLYPH[text[Math.floor(i / 4)]], on = i >= 0 && i % 4 < 3 && j >= 0 && j < 5 && g?.[j] >> (2 - i % 4) & 1;
    put(x0 + x, y0 + y, on ? [255, 255, 255, 255] : back);
  }
}
function sheet(v, from, to, fps, out) {
  const cols = v.aspect > 1 ? 5 : 8, w = v.aspect > 1 ? 320 : 200, h = Math.round(w / v.aspect / 2) * 2, n = Math.max(1, Math.round((to - from) * fps)), rows = Math.ceil(n / cols), W = cols * w, H = rows * h, marks = Buffer.alloc(W * H * 4);
  for (let i = 0; i < n; i++) {
    const t = from + i / fps, cut = v.cuts.some(c => c <= t && c > t - 1 / fps);
    label(marks, W, i % cols * w, Math.floor(i / cols) * h, fps > 5 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : clock(t), cut ? [200, 30, 30, 255] : [0, 0, 0, 255]);
  }
  // round=up: each picture is what is on screen at its time, not half a step later
  ffmpeg(['-ss', String(from), '-t', String(n / fps), '-i', v.file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', 'pipe:0',
    '-filter_complex', `[0:v]fps=${fps}:round=up,scale=${w}:${h},setsar=1,tile=${cols}x${rows}:nb_frames=${n}[a];[a][1:v]overlay`, '-frames:v', '1', '-q:v', '3', out], { input: marks });
}

// ---- commands ----
function find(name) {
  const all = dirs(videos), hit = all.includes(name) ? [name] : all.filter(d => name && d.includes(name));
  if (hit.length !== 1) stop(hit.length ? `More than one video matches "${name}":\n${hit.join('\n')}` : `No video called "${name || ''}". There are: ${all.join(', ') || 'none yet'}`);
  const dir = join(videos, hit[0]), file = video(dir);
  if (!file) stop(`The video file is missing in ${dir}`);
  return { ...json(join(dir, 'info.json')), name: hit[0], dir, file: join(dir, file) };
}
export const video = d => readdirSync(d).find(f => /^video\.\w+$/.test(f) && !f.endsWith('.part'));      // yt-dlp's unfinished files have longer names
export const slug = s => s.normalize('NFKD').replace(/[^\w]+/g, '-').replace(/_/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40).replace(/-+$/, '');

function add(from, o) {
  if (!from) stop('Give a YouTube link or a video file.');
  let name, info, file; const link = /^https?:\/\//.test(from);
  if (link) {
    const m = JSON.parse(ytdlp(['--skip-download', '--dump-json', '--', from]).stdout);
    name = `${slug(m.title || 'video')}-${m.id}`; info = { title: m.title, by: m.channel || m.uploader, link: m.webpage_url, license: m.license || 'Not stated: assume all rights are with the maker' };
  } else {
    if (!existsSync(from) || !statSync(from).isFile()) stop('No such file: ' + from);
    name = slug(basename(from, extname(from))) || 'video'; info = { title: basename(from), file: resolve(from) };
    const d = join(videos, name, 'info.json'); if (existsSync(d) && json(d).file !== info.file) stop(`There is already another video called ${name}. Rename the file first.`);
    probe(from);      // a file that is no video stops here, before anything is stored
  }
  const dir = join(videos, name); mkdirSync(dir, { recursive: true });
  file = video(dir);
  if (file && link) console.log('Already here, drawing the sheets again.');
  else if (link) {      // no sound; h264 as every browser plays it; many frames a second matter more than many pixels, as a snap is over in under a second
    console.log('Getting ' + info.title); ytdlp(['-f', 'bv*/b', '-S', 'vcodec:h264,res:1080,fps', '-o', join(dir.replaceAll('%', '%%'), 'video.%(ext)s'), '--', from]);
    file = video(dir);
  } else copyFileSync(from, join(dir, file = 'video' + (extname(from).toLowerCase() || '.mp4')));
  file = join(dir, file); const p = probe(file); console.log('Looking for cuts');
  Object.assign(info, p, { cuts: cuts(file) }); save(join(dir, 'info.json'), info);
  const a = o.from ? seconds(o.from) : 0, b = Math.min(p.seconds, o.to ? seconds(o.to) : 1e9), fps = +(o.fps || 3), len = 30 / fps, sheets = join(dir, 'sheets');
  if (!(fps > 0 && fps <= 60)) stop('--fps is a number from 0 to 60'); if (a >= b) stop(`Nothing between ${clock(a)} and ${clock(b)}`);
  rmSync(sheets, { recursive: true, force: true }); mkdirSync(sheets); let n = 0;
  for (let t = a; t < b - .5 / fps; t += len) { sheet({ ...info, file }, t, Math.min(b, t + len), fps, join(sheets, `${pad(Math.floor(t / 60), 3)}m${pad(Math.floor(t % 60), 2)}s.jpg`)); n++; }
  console.log(`${name}\n${clock(p.seconds)} long, ${p.fps} frames a second, ${info.cuts.length} cuts, ${n} contact sheets in ${sheets}\nNext: write what you see to ${join(dir, 'moments.json')}, then sort.`);
}

function look(name, from, to, o) {
  const v = find(name), a = seconds(from), b = Math.min(seconds(to), v.seconds), fps = +(o.fps || 12);
  if (!(fps > 0 && fps <= 60)) stop('--fps is a number from 0 to 60'); if (a >= b) stop('The end comes before the start.'); if ((b - a) * fps > 80) stop('That is more than 80 pictures. Take fewer seconds or a lower --fps.');
  const d = join(v.dir, 'close'), out = join(d, `${a.toFixed(2)}-${b.toFixed(2)}.jpg`); mkdirSync(d, { recursive: true }); sheet(v, a, b, fps, out); console.log(out);
}

export function check(list, long, cuts = []) {
  const bad = [], num = x => typeof x === 'number' && Number.isFinite(x);
  if (!Array.isArray(list)) return ['moments.json has to be a list: [ { … }, { … } ]'];
  list.forEach((m, i) => {
    const say = t => bad.push(`Moment ${i + 1} (${m?.move}, ${m?.start}): ${t}`);
    if (!Object.hasOwn(MOVES, m?.move)) return say(`"${m?.move}" is not a folder. Use one of ${Object.keys(MOVES).join(', ')}`);
    if (![m.start, m.peak, m.end].every(num)) return say('start, peak and end have to be seconds, as numbers');
    if (!(m.start >= 0 && m.start < m.peak && m.peak < m.end && m.end <= long)) return say(`start, peak and end have to follow each other, within the ${long} seconds of the video`);
    if (m.speed !== undefined && m.speed !== null && !(num(m.speed) && m.speed > 0)) say('speed is 1 for real time, 0.5 for half speed, null if you cannot tell');
    if (m.degrees !== undefined && m.degrees !== null && !(num(m.degrees) && m.degrees >= 0)) say('degrees is a number, or null');
    const c = cuts.find(c => c > m.start + .05 && c < m.end - .05); if (c !== undefined && !m.cutOk) say(`the film cuts at ${c}, in the middle of it. If that is not a real cut (a splash can look like one), add "cutOk": true`);
  });
  const seen = new Set(); if (!bad.length) for (const m of list) { const k = `${m.move} at ${m.start.toFixed(2)}`; if (seen.has(k)) bad.push(`There are two: ${k}`); seen.add(k); }
  return bad;
}

function sort(name) {
  const v = find(name), f = join(v.dir, 'moments.json'); if (!existsSync(f)) stop(`First write ${f}`);
  const list = json(f), bad = check(list, v.seconds, v.cuts); if (bad.length) stop(bad.join('\n'));
  for (const m of dirs(sorted)) for (const d of dirs(join(sorted, m))) if (d.startsWith(v.name + '@')) rmSync(join(sorted, m, d), { recursive: true });      // a moment may have moved to another folder
  for (const m of list) {
    const d = join(sorted, m.move, `${v.name}@${m.start.toFixed(2)}`); mkdirSync(d, { recursive: true });
    const times = [0, 1, 2, 3, 4].map(i => m.start + (m.peak - m.start) * i / 5).concat([0, 1, 2, 3, 4, 5].map(i => m.peak + (m.end - m.peak) * i / 5));
    times.forEach((t, i) => ffmpeg(['-ss', Math.max(0, Math.min(t, v.seconds - 1.5 / (v.fps || 25))).toFixed(3), '-i', v.file, '-frames:v', '1', '-q:v', '2', join(d, `${pad(i + 1, 2)}${{ 0: '-start', 5: '-peak', 10: '-end' }[i] || ''}-${t.toFixed(2)}s.jpg`)]));
    sheet(v, m.start, m.end, Math.min(60, 20 / (m.end - m.start)), join(d, 'strip.jpg'));
    save(join(d, 'moment.json'), { ...m, name: MOVES[m.move], video: v.name, folder: `${m.move}/${v.name}@${m.start.toFixed(2)}`, title: v.title, by: v.by, link: v.link && `${v.link}${v.link.includes('?') ? '&' : '?'}t=${Math.floor(m.start)}s` });
  }
  console.log(`${list.length} moments sorted into ${sorted}`); counts();
}

export const moments = () => dirs(sorted).flatMap(m => dirs(join(sorted, m)).map(d => join(sorted, m, d, 'moment.json')).filter(existsSync).map(json));
function counts() { const all = moments(); for (const k in MOVES) { const n = all.filter(m => m.move === k).length; if (n) console.log(`${String(n).padStart(4)}  ${k}`); } }
function list() {
  for (const d of dirs(videos)) { const f = join(videos, d, 'moments.json'); console.log(`${d}  ${existsSync(f) ? json(f).length + ' moments' : 'not looked at yet'}`); }
  counts();
}

const middle = a => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
export function sums(all) {
  const out = {}; for (const k in MOVES) {
    const m = all.filter(x => x.move === k && k !== 'unsure'), real = m.filter(x => x.speed), deg = m.filter(x => typeof x.degrees === 'number').map(x => x.degrees); if (!m.length) continue;      // slow motion of unknown speed says nothing about time
    const of = a => a.length ? { middle: round(middle(a)), from: round(Math.min(...a)), to: round(Math.max(...a)), n: a.length } : null;
    out[k] = { count: m.length, videos: new Set(m.map(x => x.video)).size, seconds: of(real.map(x => (x.end - x.start) * x.speed)), toPeak: of(real.map(x => (x.peak - x.start) * x.speed)), degrees: of(deg) };
  } return out;
}
function learn() {
  const s = sums(moments()); if (!Object.keys(s).length) stop('Nothing is sorted yet.');
  const cell = o => (o ? `${o.middle} (${o.from}-${o.to}, n=${o.n})` : '-').padEnd(26);
  console.log('maneuver'.padEnd(15) + 'seen'.padEnd(6) + 'seconds'.padEnd(26) + 'seconds to the peak'.padEnd(26) + 'degrees turned');
  for (const k in s) console.log(k.padEnd(15) + String(s[k].count).padEnd(6) + cell(s[k].seconds) + cell(s[k].toPeak) + cell(s[k].degrees).trimEnd());
  save(join(sorted, 'learned.json'), s);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = {}, a = []; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (/^--(from|to|fps)$/.test(k)) o[k.slice(2)] = process.argv[++i]; else a.push(k); }
  try {
    const [cmd, ...r] = a;
    if (cmd === 'add') add(r[0], o); else if (cmd === 'look' && r.length === 3) look(...r, o); else if (cmd === 'sort') sort(r[0]); else if (cmd === 'list') list(); else if (cmd === 'learn') learn(); else if (cmd === 'app') import('./footage-app.mjs').then(m => m.serve(+(process.env.PORT || 8090)));      // no await: that file imports this one
    else stop('Use: add <link or file>, look <video> <from> <to>, sort <video>, list, learn, app');
  } catch (e) { if (!(e instanceof Stop)) throw e; console.error(e.message); process.exit(1); }
}
