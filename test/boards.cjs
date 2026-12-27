// The rack: every board chosen in the dressing view on a phone, and each deck seen from above. OUTDIR
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), out = process.argv[2], root = path.resolve(__dirname, '../docs');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [n, w, h] of [['land', 750, 312], ['port', 390, 690]]) { const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); p.setDefaultTimeout(8000); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
    await p.click('#who label:nth-of-type(1)'); await p.waitForTimeout(600); await p.click('#tabs button:text-is("Board")');
    for (const [i, m] of ['Phantom', 'Ghost', 'Driver 3.0', 'RNF 96', 'Hypto Krypto'].entries()) { if (n === 'port' && i !== 3) continue; await p.click(`.rack button:nth-of-type(${i + 1})`); await p.evaluate(() => { for (let i = 0; i < 40; i++) surf.frame(1 / 30); }); await p.screenshot({ path: `${out}/b-${n}-${i}.png` }); console.log(n, m, await p.evaluate(() => [surf.wear.maya?.board, document.querySelector('.rack [aria-pressed=true]').textContent, document.querySelector('#knobs .saved').textContent, document.querySelector('#knobs').scrollWidth > document.querySelector('#knobs').clientWidth].join(' | '))); }
    await p.close(); }
  await b.close(); srv.close(); });
