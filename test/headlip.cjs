// How close the drawn head and shoulders come to the falling lip in the barrel, steering different ways. OUTDIR spot [waves]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.resolve(process.env.ROOT || path.join(__dirname, '../docs')), [, , out, id, N = 3] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 750, height: 312 }, hasTouch: true, isMobile: true }); p.setDefaultTimeout(30000); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  let shots = 0;
  for (const [way, x] of [['up', -1], ['hands off', 0], ['down', 1], ['half down', .5]]) for (let k = 1; k <= N; k++) {
    const R = await p.evaluate(async ([id, k, x]) => { const { lipAt, lipReach, face } = await import('./js/wave.js'); const real = Math.random; let s = k * 7919; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; surf.menu(); document.getElementById('go-' + id).click(); Math.random = real;
      const o = { min: 9, inTube: 0, through: 0, at: '', end: '' }; for (let i = 0; i < 60 * 25; i++) { surf.advance(1 / 60, r => r.tubed ? { x, y: 0, act: false } : surf.bot().input(r)); const r = surf.ride, w = r.wave, H = w.H; if (r.state === 'out' || r.state === 'wipe') { o.end = r.state; break; } if (!r.tubed) { if (o.inTube) { o.end = 'made it'; break; } continue; } o.inTube += 1 / 60;
        const J = surf.rider().J, q = J.head, sn = q.x / H, h = w.hollowS(q.x), k2 = H * w.size(w.broke + q.x); let g = 9; if (lipReach(sn, h) > .06) for (let a = .02; a <= 1; a += .02) { const l = lipAt(sn, a, h); g = Math.min(g, Math.hypot(l[0] * H - q.z, l[1] * k2 - q.y)); }
        if (g < .17) o.through += 1 / 60; if (g < o.min) { o.min = g; o.at = `s/H ${(r.s / H).toFixed(2)} u${r.u.toFixed(2)} h${h.toFixed(2)} crouch ${r.crouch.toFixed(2)}`; } } return o; }, [id, k, x]);
    console.log(id, way.padEnd(10), k, 'nearest', R.min.toFixed(2), 'touching', R.through.toFixed(2) + 's of', R.inTube.toFixed(1), R.end, R.at); }
  await b.close(); srv.close(); });
