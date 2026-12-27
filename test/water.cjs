// before/after frames of the same instants. node water.cjs OUTDIR spot old|new
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), [,, out, spot, which] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/\/$/, '/index.html'); let f = path.join(root, u); if (which === 'old') { if (u === '/js/water.js') f = path.join(__dirname, 'water.v3.js'); if (u === '/js/foam.js') f = path.join(__dirname, 'foam.v3.js'); } if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); let t = fs.readFileSync(f); if (which === 'old' && u === '/js/main.js') t = String(t).replace(/if \(on\) water\.U\.uFwd.*\n/, '}\n'); r.end(t); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 900, height: 520 } });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message)); p.on('console', m => /error|warn/.test(m.type()) && !/GPU stall|404/.test(m.text()) && console.log(m.text().slice(0, 600)));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  await p.addStyleTag({ content: '#hud,#pad,#tuneBtn,#pops,#tip,main{display:none!important}' });
  await p.evaluate(spot => { let s = 7; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; document.getElementById('go-' + spot).click(); }, spot);
  const views = { play: null, behind: [-2, 5.5, 14, -11, .3, 9], land: [2, 6.5, 19, -6, .8, 7], board: 'board' }; let n = 0;
  for (const t of [7, 9.5, 12]) { await p.evaluate(t => { let n = 0; while (surf.ride.t < t && n++ < 3000 && !['wipe', 'out'].includes(surf.ride.state)) surf.advance(1 / 40, r => surf.bot().input(r)); }, t);
    for (const [k, v] of Object.entries(views)) { await p.evaluate(v => { const c = surf.camera; if (v) { if (v === 'board') { const o = surf.rider().C; c.position.set(o.x - 1.2, o.y + 5, o.z + 4); c.lookAt(o.x - .3, o.y - .3, o.z); } else { c.position.set(v[0], v[1], v[2]); c.lookAt(v[3], v[4], v[5]); } c.updateMatrixWorld(); } if (location.search) {} surf.render(); return v === 'board' ? [surf.ride.head, surf.ride.course, surf.water.U.uFwd?.value.toArray(), surf.water.U.uPush?.value, surf.ride.tan].join(' ') : ''; }, v).then(x => x && console.log(t, x)); await p.screenshot({ path: `${out}/${spot}-${t}-${k}-${which}.png` }); } }
  await b.close(); srv.close();
});
