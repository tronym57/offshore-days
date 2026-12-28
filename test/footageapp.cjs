// The footage app in a browser: open a film, mark a maneuver by keys, sort it, see it. footageapp.cjs OUT   (needs ffmpeg and Playwright)
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert/strict'), http = require('http');
(async () => {
  const out = process.argv[2] || os.tmpdir(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'footageapp-')), film = path.join(dir, 'Test film.webm'), root = path.join(dir, 'footage'); fs.mkdirSync(out, { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=30:d=6', '-c:v', 'libvpx', '-b:v', '2M', '-g', '15', film]);      // webm: the test browser has no h264
  const app = spawn('node', [path.join(__dirname, '../tools/footage.mjs'), 'app'], { env: { ...process.env, FOOTAGE_DIR: root, PORT: '8097' } }); await new Promise((r, no) => { app.stdout.once('data', r); app.once('exit', c => no(Error('The app stopped: ' + c))); }); const at = 'http://localhost:8097';
  const raw = (method, p, headers) => new Promise(r => http.request({ port: 8097, host: '127.0.0.1', method, path: p, headers }, x => { x.resume(); r(x.statusCode); }).end('{}')), b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1400, height: 850 } }), errors = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); await p.goto(at); await p.getByText('Paste a link or open').waitFor();
    await p.setInputFiles('#file', film); await p.locator('video').waitFor({ timeout: 30000 }); await p.waitForFunction(() => document.querySelector('video').readyState >= 2);
    const to = async (t, k) => { await p.evaluate(t => new Promise(r => { const v = document.querySelector('video'); v.onseeked = r; v.currentTime = t; }), t); await p.keyboard.press(k); };
    await p.getByRole('button', { name: 'Save maneuver' }).click(); await p.getByText('Set the start, peak and end').waitFor(); await p.locator('h1').click();
    await to(1, '1'); await to(1.6, '2'); await to(2.5, '3'); await p.getByRole('combobox', { name: /^Maneuver/ }).selectOption('snap'); await p.getByLabel('Degrees').fill('140'); await p.screenshot({ path: path.join(out, 'mark.png') });
    await p.getByRole('button', { name: 'Save maneuver' }).click(); await p.getByText('Marked (1)').waitFor(); const f = path.join(root, 'videos/test-film/moments.json'); assert.deepEqual(JSON.parse(fs.readFileSync(f)), [{ start: 1, peak: 1.6, end: 2.5, move: 'snap', degrees: 140, speed: 1 }]);
    await p.getByRole('button', { name: 'Sort into folders' }).click(); await p.getByRole('button', { name: 'Maneuvers' }).click(); await p.locator('figure img').waitFor({ timeout: 30000 }); await p.waitForFunction(() => document.querySelector('figure img').naturalWidth > 0); await p.screenshot({ path: path.join(out, 'find.png') });
    await p.getByRole('button', { name: 'Learned' }).click(); await p.getByText('140').waitFor(); await p.screenshot({ path: path.join(out, 'learn.png') });
    // Claude adds one while the page is open: it shows, and nothing is lost
    fs.writeFileSync(f, JSON.stringify([...JSON.parse(fs.readFileSync(f)), { move: 'carve', start: 3, peak: 4, end: 5, speed: 1 }])); await p.getByRole('button', { name: 'Mark', exact: true }).click(); await p.getByText('Marked (2)').waitFor({ timeout: 9000 });
    assert.equal(fs.existsSync(path.join(root, 'uploads')) ? fs.readdirSync(path.join(root, 'uploads')).length : 0, 0);
    assert.equal(await raw('POST', '/api/add', { origin: 'http://evil.example', host: 'localhost:8097' }), 403); assert.equal(await raw('GET', '/api/state', { host: 'evil.example' }), 403); assert.equal(await raw('GET', '/files/..%2f..%2fTest%20film.webm', { host: 'localhost:8097' }), 404);
    await p.setViewportSize({ width: 390, height: 800 }); await p.screenshot({ path: path.join(out, 'phone.png'), fullPage: true }); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.file, #bar')).map(e => e.outerHTML.slice(0, 90))), [], 'fits a phone'); assert.deepEqual(errors, []); console.log('footage app: all good');
  } finally { await b.close(); app.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
