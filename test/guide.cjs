// The arrows of the lessons: one picture per step, and that they stay on the screen and clear of the controls. OUTDIR W H lessons [side]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '../docs'), [, , out, W = 844, H = 390, ids, side = 'left'] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true }); p.on('pageerror', e => { console.log('PAGE ERROR', e.message); process.exitCode = 1; });
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready'); await p.evaluate(() => { requestAnimationFrame = () => 0; document.body.classList.add('touch'); }); await p.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
  for (const id of ids.split(',')) {
    await p.evaluate(([id, side]) => { let s = 77; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; surf.menu(); surf.setSide(side); surf.school(id, true); }, [id, side]); let seen = -1;
    for (let n = 0; n < 4; n++) {
      const r = await p.evaluate(seen => { for (let i = 0; i < 900; i++) { surf.advance(1 / 40); const c = surf.task?.coach; if (!c) return null; if (c.i > seen && surf.ride.state !== 'paddle') { for (let k = 0; k < 14 && c.i > seen; k++) surf.advance(1 / 40); surf.render(); const box = q => { const e = document.querySelector(q); return e && e.offsetWidth ? e.getBoundingClientRect() : null; }, tags = [...document.querySelectorAll('#pose.on b:not([hidden])')].filter(t => t.style.visibility !== 'hidden'), hit = (a, b) => b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const bad = []; for (const t of tags) { const a = t.getBoundingClientRect(); if (a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight) bad.push('off screen: ' + t.textContent); for (const q of ['#task', '#stick', '#act', '#pauseBtn']) if (hit(a, box(q))) bad.push(`${t.textContent} on ${q}`); } return { i: c.i, name: c.step.name, state: surf.ride.state, tags: tags.map(t => t.textContent), bad }; } } return null; }, seen);
      if (!r) { console.log(id, 'no further step'); break; } seen = r.i; console.log(id, r.i, r.name, r.state, '|', r.tags.join(' / '), r.bad.length ? 'BAD ' + r.bad.join('; ') : ''); await p.screenshot({ path: `${out}/${id}-${r.i}.png` });
    }
  }
  await b.close(); srv.close(); });
