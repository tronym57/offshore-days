// OUTDIR: off-frame cases in portrait, wipeout strip, asked turns close up, HUD on a phone
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), out = process.argv[2], root = path.resolve(__dirname, '../docs');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = async (w, h) => { const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready'); return p; };
  const p = await page(750, 312), start = (p, spot, seed) => p.evaluate(([spot, seed]) => { let s = seed * 7919; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; requestAnimationFrame = () => 0; surf.setSpot(spot); surf.play(); }, [spot, seed]);
  const go = (p, n, f) => p.evaluate(([n, f]) => { const g = new Function('r', 'i', f); for (let i = 0; i < n; i++) surf.advance(1 / 45, r => g(r, i)); surf.render(); }, [n, f]);
  const BOT = 'return surf.bot().input(r)', IDLE = "return r.state==='paddle'?{x:0,y:0,act:r.s<7}:{x:0,y:0,act:false}";
  for (const spot of ['point', 'reef']) { await start(p, spot, 5); await go(p, 260, IDLE); await p.evaluate(() => surf.ride.wipe('test')); for (let i = 0; i < 12; i++) { await go(p, 10, IDLE); await p.screenshot({ path: `${out}/w-${spot}-${String(i).padStart(2, 0)}.png` }); } }
  await p.addStyleTag({content:'#pops{display:none}'}); if (process.argv[3]) { await b.close(); return srv.close(); } await start(p, 'point', 8); await go(p, 230, IDLE);
  for (const k of ['snap', 'lip', 'carve']) { await go(p, 1, `return {x:0,y:0,act:true,call:'${k}'}`); for (let i = 0; i < 40; i++) { const on = await p.evaluate(() => surf.ride.call?.turning); if (on) break; await go(p, 3, IDLE); } for (let i = 0; i < 6; i++) { await go(p, 5, IDLE); await p.screenshot({ path: `${out}/c-${k}-${i}.png` }); } await go(p, 60, IDLE); }
  const q = await page(390, 700); await start(q, 'point', 3); await go(q, 330, BOT); await q.screenshot({ path: `${out}/port.png` });
  await b.close(); srv.close(); });
