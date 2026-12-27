// The real loop, no debug hooks: settings on a phone while the menu scene runs, and mid-wave with "keep surfing" on.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const c = await b.newContext({ viewport: { width: 330, height: 560 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('body.ready'); await p.waitForTimeout(800);
  await p.click('#tuneBtn'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/live-menu.png' });
  await p.click('#tabs button:has-text("Camera")'); await p.evaluate(() => { const i = document.querySelector('#knobs input[type=checkbox]'); i.click(); }); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/live-beach.png' }); await p.click('#tuneClose'); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('go-reef').click()); await p.waitForTimeout(1200); await p.click('#tuneBtn'); await p.waitForTimeout(700); const r0 = await p.evaluate(() => ringIn.style.transform); await p.waitForTimeout(900); console.log('holds still:', r0 === await p.evaluate(() => ringIn.style.transform));
  await p.evaluate(() => live.click()); await p.waitForTimeout(1500); console.log('moves when asked:', r0 !== await p.evaluate(() => ringIn.style.transform)); await p.screenshot({ path: out + '/live-play.png' }); await p.click('#tuneClose'); await p.waitForTimeout(300); console.log('mode', await p.evaluate(() => document.body.dataset.mode + ' ' + document.body.className));
  await b.close(); srv.close();
});
