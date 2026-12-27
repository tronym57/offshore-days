// node test/shot.cjs <spot> <out-prefix> <t1,t2,..> [w h touch]  : bot surfs, screenshots at ride times
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [, , spot, out, times, w = 1100, h = 650, touch] = process.argv, root = path.join(__dirname, '../docs');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch });
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|fonts/.test(m.text()) && console.log(m.type(), m.text().slice(0, 1500))); p.on('pageerror', e => console.log('PAGE', e.message));
  await p.route('**/*google*/**', r => r.abort());
  await p.goto(`http://localhost:${srv.address().port}/${process.env.CLOSE ? '?close' : ''}#debug`); await p.waitForFunction(() => window.surf, null, { timeout: 60000 });
  await p.evaluate(s => { let k = 11; Math.random = () => (k = (k * 16807) % 2147483647) / 2147483647; surf.setSpot(s); surf.menu(); }, spot);
  if (process.env.WHO) await p.evaluate(([w, s]) => { surf.setWho(w); }, [process.env.WHO, process.argv[2]]);
  if (process.env.CTRL) await p.evaluate(c => { window.CTRL = eval(c); }, process.env.CTRL);
  let mode = 'menu';
  for (const t of times.split(',')) {
    if (t === 'result') await p.evaluate(() => { surf.ride.step = () => {}; surf.result(); });
    else if (t === 'wipeout') await p.evaluate(() => { surf.ride.wipe('test'); for (let i = 0; i < 14; i++) surf.advance(1 / 40); surf.render(); });
    else if (t === 'menu') { await p.evaluate(() => { for (let i = 0; i < 100; i++) surf.advance(1 / 40); surf.render(); }); }
    else {
      if (mode === 'menu') { mode = 'play'; await p.evaluate(() => surf.play()); }
      const info = await p.evaluate(t => { const cond = isNaN(+t) ? r => eval(t) : r => r.t >= +t; let n = 0; while (!cond(surf.ride) && n++ < 4000 && !['wipe', 'out'].includes(surf.ride.state)) surf.advance(1 / 40, window.CTRL || (r => surf.bot().input(r))); surf.render(); if (location.search.includes('close')) { const c = surf.camera, o = surf.rider().C, H = 0; c.position.set(o.x + (window.CX ?? 1.3), o.y + 1.0, o.z + 2.9); c.up.set(0,1,0); c.fov = 42; c.updateProjectionMatrix(); c.lookAt(o.x - .1, o.y + .45, o.z); surf.render(); } const r = surf.ride; return [r.t.toFixed(1), r.state, 's', (r.s / r.wave.H).toFixed(2), 'u', r.u.toFixed(2), 'head', r.head.toFixed(2), r.tubed ? 'TUBE' : '', JSON.stringify(surf.info())].join(' '); }, t); console.log(t, info);
    }
    if (process.env.CLOSE) await p.addStyleTag({ content: '#hud,#pad,#tuneBtn{display:none!important}' }); await p.screenshot({ path: `${out}-${t.replace(/\W+/g, '_').slice(0, 24)}.png` });
  }
  await b.close(); srv.close();
});
