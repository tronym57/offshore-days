// Real key and touch events, real clock, no debug hooks.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { console.log('404', q.url); r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all([false, true].map(async touch => {
    const c = await b.newContext({ viewport: touch ? { width: 360, height: 200 } : { width: 320, height: 200 }, hasTouch: touch, isMobile: touch }), p = await c.newPage();
    p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && console.log(m.text()));
    await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('body.ready');
    const mode = () => p.evaluate(() => document.body.dataset.mode + ' score ' + score.textContent + ' ' + speed.textContent), wait = ms => p.waitForTimeout(ms);
    await p.evaluate(() => document.getElementById('go-reef').click()); console.log(touch ? 'touch' : 'keys', 'start:', await mode());
    if (!touch) {
      await wait(1500); await p.keyboard.press('Escape'); console.log(' esc:', await mode()); await p.click('#resume'); console.log(' resume:', await mode());
      for (let i = 0; i < 60 && await p.evaluate(() => !ring.classList.contains('go')); i++) await wait(100);
      await p.keyboard.down('Space'); await wait(300); await p.keyboard.up('Space');
      for (let i = 0; i < 6 && (await mode()).startsWith('play'); i++) { const k = i % 2 ? 'ArrowLeft' : 'ArrowRight'; await p.keyboard.down(k); await wait(500); await p.keyboard.up(k); await wait(500); if (i % 4 === 3) console.log('  ', await mode(), '| tip:', await p.evaluate(() => tip.textContent)); }
      await p.keyboard.down('ArrowLeft'); await p.waitForFunction(() => document.body.dataset.mode === 'result', null, { timeout: 90000 }); await p.keyboard.up('ArrowLeft');
      console.log(' end:', await p.evaluate(() => result.innerText.replace(/\n+/g, ' | '))); await p.keyboard.press('Enter'); await wait(300); console.log(' enter:', await mode(), await p.evaluate(() => waveNo.textContent));
      await p.keyboard.press('KeyP'); await p.click('#quit'); console.log(' quit:', await mode(), await p.evaluate(() => (document.getElementById('pin-reef').click(), document.getElementById('sBack').click(), document.getElementById('sFacts').textContent)));
    } else {
      const cdp = await c.newCDPSession(p), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      for (let i = 0; i < 90 && await p.evaluate(() => !ring.classList.contains('go')); i++) await wait(100);
      const box = await p.locator('#act').boundingBox(); await send('touchStart', [{ x: box.x + 30, y: box.y + 30, id: 2 }]); await wait(400); await send('touchEnd', []);
      await wait(900); console.log(' stood:', await mode()); await send('touchStart', [{ x: 80, y: 120, id: 1 }]); await send('touchMove', [{ x: 120, y: 90, id: 1 }]); await wait(150);
      console.log(' stick:', await p.evaluate(() => stick.className + ' ' + knob.style.transform)); await wait(1500); await send('touchEnd', []); console.log('  ', await mode());
    }
    await c.close();
  }));
  await b.close(); srv.close();
});
