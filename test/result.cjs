// the normal result card and the settings drawer, scrolled, at the size an iPhone gives inside the Claude app
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h] of [[750, 312], [640, 290], [390, 690]]) { const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
    await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready'); await p.click('#pin-reef'); await p.click('#go-reef');
    await p.evaluate(() => { for (let i = 0; i < 4000 && document.body.dataset.mode === 'play'; i++) surf.advance(1 / 40, r => surf.bot().input(r)); surf.render(); }); 
    console.log(w, h, await p.evaluate(() => { const r = document.getElementById('result'); return 'overflow ' + (r.scrollHeight - r.clientHeight) + ' next button bottom ' + document.getElementById('next').getBoundingClientRect().bottom.toFixed(0); })); await p.screenshot({ path: `${out}/r${w}.png` });
    await p.click('#tuneBtn'); await p.waitForTimeout(350); await p.evaluate(() => { document.getElementById('tune').scrollTop = 150; }); await p.screenshot({ path: `${out}/r${w}t.png` }); }
  await b.close(); srv.close(); });
