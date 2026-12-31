// The pictures of the start screen's card, each surfer as they come: docs/img/you-<id>.webp. Run again after changing faces, clothes or the Phantom.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  for (const id of ['maya', 'noa', 'ines', 'finn']) { await p.evaluate(id => surf.setWho(id), id); await p.waitForTimeout(900); const s = await p.evaluate(id => surf.portrait(id, 300, 340, true), id); fs.writeFileSync(path.join(root, `img/you-${id}.webp`), Buffer.from(s.split(',')[1], 'base64')); console.log(id); }
  await b.close(); srv.close(); });
