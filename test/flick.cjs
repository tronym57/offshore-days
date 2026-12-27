// Real touches on the Legs button: flicks and taps must ask for the right turn on both wave directions; slow slides must not. OUTDIR
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), out = process.argv[2], root = path.resolve(__dirname, '../docs');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 750, height: 312 }, hasTouch: true, isMobile: true }); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  const cdp = await p.context().newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await p.evaluate(() => { requestAnimationFrame = () => 0; });
  for (const side of ['left', 'right']) { await p.evaluate(s => { const r = document.querySelector(`[name=side][value=${s}]`); r.click(); }, side);
    for (const [name, dx, dy, slow, tap] of [['flick right', 60, 5], ['flick left', -60, 0], ['flick up', 4, -60], ['slow up', 0, -60, 1], ['slow down', 0, 50, 1], ['tap r', 0, 0, 0, 'r'], ['tap u', 0, 0, 0, 'u'], ['tap l', 0, 0, 0, 'l']]) {
      await p.evaluate(() => { surf.setSpot('point'); surf.play(); document.body.classList.add('touch'); for (let i = 0; i < 260; i++) { const r = surf.ride; surf.advance(1 / 45, r => ({ x: 0, y: 0, act: r.state === 'paddle' && r.s < 7 })); } surf.advance(1 / 45); });
      const q = await p.evaluate(t => { const r = document.querySelector(t ? `#picks [data-go=${t}]` : '#act').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, tap);
      await T('touchStart', ...q); if (tap) await T('touchEnd'); else { const n = slow ? 14 : 4; for (let i = 1; i <= n; i++) { await T('touchMove', q[0] + dx * i / n, q[1] + dy * i / n); await p.waitForTimeout(slow ? 60 : 8); } await T('touchEnd'); }
      console.log(side, name, '->', await p.evaluate(() => { surf.advance(1 / 45); surf.advance(1 / 45); return (surf.ride.call?.kind || 'nothing') + '   labels ' + [...document.querySelectorAll('#picks button')].map(b => b.textContent).join(' | '); })); } }
  await b.close(); srv.close(); });
