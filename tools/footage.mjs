// Turns surf videos into pictures of single maneuvers, sorted into folders. All of it stays in footage/, which is never committed.
// npm run footage -- add <YouTube link or video file> [--from 1:20] [--to 3:00] [--fps 3]   get a video and draw its contact sheets
// npm run footage -- look <video> <from> <to> [--fps 12]    a closer contact sheet of a few seconds
// npm run footage -- sort <video>                           read its moments.json, fill maneuvers/<move>/
// npm run footage -- list                                   videos, and how many of each maneuver
// npm run footage -- learn                                  each maneuver in the footage beside the same one in the game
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

// Seconds between the pictures of a maneuver, in real time. Measured with test/spacing.mjs: closer together, the error of reading an angle by eye
// swamps the motion; further apart, the fastest part falls between two pictures. Quick moves need about 1/6 s, long turns 1/4 s; gliding changes slowly.
const GAP = { cutback: .25, roundhouse: .25, carve: .25, 'bottom-turn': .25, pump: .25, 'carving-360': .25, floater: .33, barrel: .33, wipeout: .25 }; export const gap = move => GAP[move] ?? .17;
export function times(m) {      // from the peak outward, so that the peak itself is always one of them
  const g = gap(m.move) / (m.speed || .5), t = [m.peak]; for (let x = m.peak - g; x > m.start + g * .4; x -= g) t.unshift(x); for (let x = m.peak + g; x < m.end - g * .4; x += g) t.push(x); return [m.start, ...t, m.end].map(x => round(x));
}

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
    if (m.track !== undefined) {
      if (!Array.isArray(m.track)) return say('track is a list');
      m.track.forEach((p, j) => { const no = (k, a, b) => p[k] != null && !(num(p[k]) && p[k] >= a && p[k] <= b); if (!num(p?.t) || p.t < m.start - .1 || p.t > m.end + .1 || (j && p.t <= m.track[j - 1]?.t)) say(`track ${j + 1}: t has to rise, from start to end`); else if (no('head', -1100, 1100) || no('high', -.5, 3) || no('low', 0, 1)) say(`track ${j + 1}: head is degrees, high is 0 to 1 (above the lip more), low is 0 to 1, or null`); });
    }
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
    const ts = times(m), top = ts.indexOf(round(m.peak));
    ts.forEach((t, i) => ffmpeg(['-ss', Math.max(0, Math.min(t, v.seconds - 1.5 / (v.fps || 25))).toFixed(3), '-i', v.file, '-frames:v', '1', '-q:v', '2', join(d, `${pad(i + 1, 2)}${i === 0 ? '-start' : i === top ? '-peak' : i === ts.length - 1 ? '-end' : ''}-${t.toFixed(2)}s.jpg`)]));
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
const span = a => Math.max(...a) - Math.min(...a), PARTS = [0, .25, .5, .75, 1];
// One maneuver as numbers: how long, how far and how fast it turns, and its shape at five points from start to end. t in real seconds
export function shape(track, from, to) {
  const of = k => track.filter(p => typeof p[k] === 'number').map(p => [p.t, p[k]]), heads = of('head'), at = (l, t) => { const i = l.findIndex(p => p[0] >= t - 1e-6); if (i < 0) return l.at(-1)[1]; if (!i) return l[0][1]; const [a, x] = l[i - 1], [b, y] = l[i]; return x + (y - x) * (t - a) / (b - a); };
  const curve = {}; for (const k of ['head', 'high', 'low']) { const l = of(k); if (l.length >= 3) curve[k] = PARTS.map(p => at(l, from + (to - from) * p)); }
  return { degrees: heads.length >= 3 ? span(heads.map(p => p[1])) : null, fastest: heads.length >= 3 ? Math.max(...heads.slice(1).map((p, i) => Math.abs(p[1] - heads[i][1]) / Math.max(.02, p[0] - heads[i][0]))) : null, curve };
}
const of = (a, n = 2) => a.length ? { middle: round(middle(a), n), from: round(Math.min(...a), n), to: round(Math.max(...a), n), n: a.length } : null;
const curves = l => { const out = {}; for (const k of ['head', 'high', 'low']) { const c = l.map(x => x.curve[k]).filter(Boolean); if (c.length) out[k] = PARTS.map((_, i) => round(middle(c.map(x => x[i])), k === 'head' ? 0 : 2)); } return out; };
export function sums(all) {
  const out = {}; for (const k in MOVES) {
    const m = all.filter(x => x.move === k && k !== 'unsure' && x.real !== false), real = m.filter(x => x.speed); if (!m.length) continue;      // slow motion of unknown speed says nothing about time
    const s = m.map(x => ({ x, ...shape((x.track || []).map(p => ({ ...p, t: p.t * (x.speed || 1) })), x.start * (x.speed || 1), x.end * (x.speed || 1)) }));
    out[k] = { count: m.length, videos: new Set(m.map(x => x.video)).size, seconds: of(real.map(x => (x.end - x.start) * x.speed)), toPeak: of(real.map(x => (x.peak - x.start) * x.speed)), degrees: of(s.map(x => x.degrees ?? x.x.degrees).filter(x => typeof x === 'number'), 0), fastest: of(s.filter(x => x.x.speed && x.fastest != null).map(x => x.fastest), 0), curve: curves(s) };
  } return out;
}
// The same numbers for the game, looked at through equally spaced pictures, so that both miss equally much
export async function gameSums() {
  const { dt, gameMoves } = await import('./gamemoves.mjs'), out = {};
  for (const [k, all] of Object.entries(gameMoves())) { const step = Math.round(gap(k) / dt), l = all.slice(0, 200).map(t => ({ t, ...shape(t.filter((_, i) => i % step === 0 || i === t.length - 1), 0, t.at(-1).t) })); out[k] = { count: all.length, seconds: of(l.map(x => x.t.at(-1).t)), degrees: of(l.map(x => x.degrees).filter(x => x != null), 0), fastest: of(l.map(x => x.fastest).filter(x => x != null), 0), curve: curves(l) }; }
  return out;
}
async function learn() {
  const s = sums(moments()); if (!Object.keys(s).length) stop('Nothing is sorted yet.'); const game = await gameSums();
  const cell = o => o ? `${o.middle} (${o.from} to ${o.to}, n=${o.n})` : '-';
  for (const k in s) {
    const r = s[k], g = game[k]; console.log(`\n${MOVES[k]}: ${r.count} seen in ${r.videos} video${r.videos > 1 ? 's' : ''}${r.count < 5 || r.videos < 2 ? '  (too few to change the game by)' : ''}`);
    for (const [q, t] of [['seconds', 'seconds'], ['degrees', 'degrees turned'], ['fastest', 'fastest, deg/s']]) console.log(`  ${t.padEnd(17)}real ${cell(r[q]).padEnd(34)}game ${cell(g?.[q])}`);
    for (const [q, t] of [['head', 'heading'], ['high', 'height on wave'], ['low', 'crouch']]) if (r.curve[q]) console.log(`  ${t.padEnd(17)}real ${r.curve[q].join(' › ').padEnd(34)}game ${g?.curve[q]?.join(' › ') || '-'}`);
  }
  save(join(sorted, 'learned.json'), { real: s, game });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = {}, a = []; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (/^--(from|to|fps)$/.test(k)) o[k.slice(2)] = process.argv[++i]; else a.push(k); }
  try {
    const [cmd, ...r] = a;
    if (cmd === 'add') add(r[0], o); else if (cmd === 'look' && r.length === 3) look(...r, o); else if (cmd === 'sort') sort(r[0]); else if (cmd === 'list') list(); else if (cmd === 'learn') await learn(); else if (cmd === 'game') console.log(JSON.stringify(await gameSums())); else if (cmd === 'app') import('./footage-app.mjs').then(m => m.serve(+(process.env.PORT || 8090)));      // no await: that file imports this one
    else stop('Use: add <link or file>, look <video> <from> <to>, sort <video>, list, learn, app');
  } catch (e) { if (!(e instanceof Stop)) throw e; console.error(e.message); process.exit(1); }
}
