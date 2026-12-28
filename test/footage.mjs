// The footage tool, on a film made here: its brightness rises with time, so every picture tells when it was taken. Needs ffmpeg.
import assert from 'node:assert/strict'; import { execFileSync, spawnSync } from 'node:child_process'; import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const { sums, check } = await import('../tools/footage.mjs'), dir = mkdtempSync(join(tmpdir(), 'footage-')), film = join(dir, 'My film.mp4'), tool = new URL('../tools/footage.mjs', import.meta.url).pathname;
const go = (...a) => spawnSync('node', [tool, ...a], { encoding: 'utf8', env: { ...process.env, FOOTAGE_DIR: join(dir, 'footage') } }), ok = (...a) => { const r = go(...a); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const grey = (f, x = .5, y = .5) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `crop=8:8:iw*${x}:ih*${y},scale=1:1,format=gray`, '-f', 'rawvideo', '-'])[0];
try {
  // 8 s: 20 + 10 a second, then from 6 s a jump to another shot
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', "color=black:s=640x360:r=30:d=8,format=gray,geq=lum='if(lt(T,6),20+10*T,200)'", '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-crf', '5', film]);
  assert.match(ok('add', film), /1 cuts, 1 contact sheets/); const v = join(dir, 'footage/videos/my-film'), at = t => grey(film_at(t));
  function film_at(t) { const f = join(dir, `t${t}.png`); execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(t), '-i', film, '-frames:v', '1', f]); return f; }
  assert.ok(Math.abs(JSON.parse(readFileSync(join(v, 'info.json'))).cuts[0] - 6) < .05);
  // sheet: 3 a second, 5 across, 24 pictures on 5 rows. Picture 12 is at 4.0 s
  const s = join(v, 'sheets/000m00s.jpg'); assert.ok(Math.abs(grey(s, 2.5 / 5, 2.5 / 5) - at(4)) <= 2, 'the time on a sheet is the time of the picture');
  assert.match(ok('look', 'my-film', '0:01', '2.5'), /1\.00-2\.50\.jpg/);
  const m = x => writeFileSync(join(v, 'moments.json'), JSON.stringify(x)), base = { start: 1, peak: 2, end: 3, speed: 1, degrees: 120 };
  m([{ ...base, move: 'snap' }, { ...base, move: 'cutback', start: 3, peak: 4, end: 5.5 }]); ok('sort', 'my-film');
  const d = join(dir, 'footage/maneuvers/snap/my-film@1.00'), pics = readdirSync(d); assert.equal(pics.length, 15, pics.join()); const peak = pics.find(f => f.includes('-peak-2.00s')); assert.ok(Math.abs(grey(join(d, peak)) - at(2)) <= 2); assert.ok(pics.includes('strip.jpg'));
  m([{ ...base, move: 'carve' }]); ok('sort', 'my-film'); assert.ok(!existsSync(d), 'a renamed moment leaves its old folder'); assert.ok(existsSync(d.replace('snap', 'carve')));
  m([{ ...base, move: '../x' }]); assert.equal(go('sort', 'my-film').status, 1); assert.ok(existsSync(d.replace('snap', 'carve')), 'a bad list changes nothing');
  assert.match(ok('learn'), /Carve: 1 seen[^]*seconds +real 2 \(2 to 2, n=1\) +game 1/);
  const track = [[1, 50], [1.5, 0], [2, -60]].map(([t, head]) => ({ t, head, high: .8, low: null })), t = sums([{ ...base, move: 'snap', speed: .5, track }]).snap; assert.equal(t.degrees.middle, 110); assert.equal(t.fastest.middle, 240, 'half speed film turns twice as fast in truth'); assert.ok(!t.curve.low); assert.equal(check([{ ...base, move: 'snap', track: [{ t: 9 }] }], 8).length, 1); assert.match(go('add', join(dir, 'none.mp4')).stderr, /No such file/);
  const broken = join(dir, 'broken.mp4'); writeFileSync(broken, 'not a film'); assert.equal(go('add', broken).status, 1); assert.ok(!existsSync(join(dir, 'footage/videos/broken')), 'a broken file is not stored');
  assert.equal(check([{ ...base, move: 'snap', end: 9 }], 8).length, 1); assert.equal(check([{ ...base, move: 'snap' }], 8, [1.5]).length, 1);
  const r = sums([{ ...base, move: 'snap', speed: .5 }, { ...base, move: 'snap', speed: null }]).snap; assert.equal(r.seconds.middle, 1); assert.equal(r.seconds.n, 1);
  console.log('footage: all good');
} finally { rmSync(dir, { recursive: true, force: true }); }
