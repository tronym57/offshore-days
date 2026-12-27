// the broken part of the wave: lesson views, beach view, hollow and soft. OUTDIR tag which(snap|tube|reef)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), [, , out, tag, which] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 420 } });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => /error/i.test(m.text()) && !/404/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready'); await p.addStyleTag({ content: '#hud,#pad,#tuneBtn,#note,#pops,#tip,main{display:none!important}' });
  await p.evaluate(w => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; if (w === 'reef') document.getElementById('go-reef').click(); else { surf.school(w, true); if (document.body.dataset.mode !== 'play') surf.school(w, true); } }, which);
  if (which === 'reef') await p.evaluate(() => { while (surf.ride.t < 7) surf.advance(1 / 40, r => surf.bot().input(r)); }); else await p.evaluate(w => { let n = 0; while (n++ < 900 && !(w === 'snap' ? /Ride up/.test(document.getElementById('tName').textContent) : surf.ride.tubed)) surf.advance(1 / 40, null); for (let i = 0; i < 50; i++) surf.advance(1 / 40, null); }, which);
  const views = { a: null, back: [6, 4.5, 11, -9, 1.2, 1], beach: [-3, 4, 24, -5, 1.4, 0], close: [-1, 3.2, 9, -7, 1.3, 1.5] };
  for (const [k, v] of Object.entries(views)) { await p.evaluate(v => { const c = surf.camera; if (v) { c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]); c.updateMatrixWorld(); } surf.render(); }, v); await p.screenshot({ path: `${out}/${which}-${k}-${tag}.png` }); }
  await b.close(); srv.close(); });
