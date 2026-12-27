// how long a demo and a lesson step really take, in seconds at the screen; plus pictures. OUTDIR land|port id
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), [, , out, size, id] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), [w, h] = size === 'land' ? [750, 312] : [390, 690];
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  await p.evaluate(id => { document.body.classList.add('touch'); surf.school(id, true); if (document.body.dataset.mode !== 'play') surf.school(id, true); }, id);
  const run = () => p.evaluate(() => { const o = []; let was = ''; for (let i = 0; i < 40 * 90 && document.body.dataset.mode === 'play'; i++) { surf.advance(1 / 40, null); const n = document.getElementById('tName').textContent; if (n !== was) { o.push(`${(i / 40).toFixed(1)} ${n}`); was = n; } if (surf.ride.state === 'wipe') { o.push('WIPE'); break; } if (surf.card) break; } return o.join(' | '); });
  const adv = s => p.evaluate(s => { for (let i = 0; i < s * 40; i++) surf.advance(1 / 40, null); surf.render(); }, s);
  if (out !== '-') { for (let i = 0; i < 60 && !/of \d/.test(await p.textContent('#tKind')) ; i++) await adv(.2); await adv(1); await p.screenshot({ path: `${out}/${size}-demo.png` }); }
  console.log(id, 'demo:', await run());
  await p.evaluate(id => surf.school(id, false), id); await p.waitForTimeout(100); await p.evaluate(() => surf.render()); if (out !== '-') await p.screenshot({ path: `${out}/${size}-card.png` });
  console.log(id, 'hands off:', await p.evaluate(() => { document.getElementById('bGo').click(); const o = []; for (let i = 0; i < 40 * 6; i++) { surf.advance(1 / 40, null); if (i % 40 === 0) o.push(surf.ride.t.toFixed(2)); } return 'game clock each real second ' + o.join(' '); }), await p.evaluate(() => { const e = document.getElementById('brief'); return 'overflow ' + (e.scrollHeight - e.clientHeight); }));
  await b.close(); srv.close(); });
