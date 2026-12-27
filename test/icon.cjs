// Candidate app icons, straight from the game. OUTDIR
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1024, height: 1024 } }); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready'); await p.addStyleTag({ content: 'body>*:not(canvas){display:none!important}' });
  for (const spot of ['teahupoo', 'pipeline', 'reef']) { await p.evaluate(spot => { let s = 5; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; surf.setSpot(spot); surf.play(); surf.setLight('sunny'); }, spot);
    for (let k = 0; k < 4; k++) { const u = await p.evaluate(k => { for (let i = 0; i < 1200; i++) { surf.advance(1 / 40, r => surf.bot().input(r)); if (i > 14 && surf.ride.tubed && surf.ride.tubeT > .3) break; if (document.body.dataset.mode !== 'play') return null; }
      const c = surf.camera, C = surf.rider().C, V = [[8, .4, 5, 30], [7, .2, 3, 34], [6, .8, 7, 34], [10, .5, 3.5, 28]][k]; c.clearViewOffset(); c.up.set(0, 1, 0); c.fov = V[3]; c.aspect = 1; c.updateProjectionMatrix(); c.position.set(C.x + V[0], Math.max(.5, C.y + V[1]), C.z + V[2]); c.lookAt(C.x, C.y + .35, C.z); c.updateMatrixWorld(); surf.render(); return document.getElementById('view').toDataURL('image/png'); }, k);
      if (!u) break; fs.writeFileSync(`${out}/${spot}-${k}.png`, Buffer.from(u.split(',')[1], 'base64')); } }
  await b.close(); srv.close(); });
