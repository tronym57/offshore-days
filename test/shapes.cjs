// Each break at its own hollow and open stretch, from the player's view, and looking into the barrel. OUTDIR [spots]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.resolve(process.env.ROOT || path.join(__dirname, '../docs')), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all((process.argv[3] || 'pipeline,teahupoo,jbay,uluwatu,trestles,graviere').split(',').map(async id => { const p = await b.newPage({ viewport: { width: 640, height: 300 } }); p.setDefaultTimeout(90000); p.on('pageerror', e => console.log('PAGE ERROR', id, e.message)); p.on('console', m => m.type() === 'error' && console.log(id, m.text().slice(0, 300)));
    await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
    await p.evaluate(id => { let s = 7919 * 3; const real = Math.random; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; surf.menu(); document.getElementById('go-' + id).click(); Math.random = real; surf.ride.wave.shutAt = Infinity; }, id);
    await p.addStyleTag({ content: 'body>*:not(canvas){visibility:hidden!important}canvas{visibility:visible!important}' });
    for (const [k, h] of [['barrel', 1], ['wall', .1]]) { await p.evaluate(([k, h]) => { const w = surf.wave, r = surf.ride; w.keys = [[0, h, 1.05, 1, 'wall']]; w.shutAt = Infinity; w.end = 9e9; for (let i = 0; i < 260; i++) surf.advance(1 / 60, r => surf.bot().input(r)); 
      const H = w.H, c = surf.camera; window.cam1 = () => { c.up.set(0, 1, 0); c.position.set(H * (k === 'barrel' ? 2.3 : 6), H * (k === 'barrel' ? .62 : .8), H * (k === 'barrel' ? 1.25 : 4)); c.lookAt(k === 'barrel' ? -3 * H : 0, H * .45, H * (k === 'barrel' ? .75 : .2)); c.updateMatrixWorld(); surf.render(); }; surf.rider().group.visible = k !== 'barrel'; cam1(); }, [k, h]); await p.screenshot({ path: `${out}/${id}-${k}.png` }); }
    await p.close(); }));
  await b.close(); srv.close(); });
