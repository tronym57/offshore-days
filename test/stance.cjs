// The neutral stance, standing still in trim, from four sides (three-quarter front, side, front, back). OUT.png [gamedir]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.resolve(process.argv[3] || path.join(__dirname, '../docs')), out = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  const src = await p.evaluate(async () => {
    const THREE = await import('three'), { makeRider } = await import('/js/rider.js'), { Wave, SPOTS } = await import('/js/wave.js'), { Ride, Bot } = await import('/js/ride.js'), { env } = await import('/js/toon.js');
    const W = 360, V = [35, 90, 0, -90, 160], c = document.createElement('canvas'); c.width = W * V.length; c.height = W * 2; const g = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); g.setScissorTest(true); g.outputColorSpace = THREE.LinearSRGBColorSpace; env.uLit.value.set('#fff');
    ['finn', 'maya'].forEach((who, j) => { const on = new Wave(SPOTS.point, () => .5), r = new Ride(on, () => {}), bot = new Bot(); while (r.state !== 'ride') r.step(1 / 60, bot.input(r)); const f = makeRider(who, false); for (let i = 0; i < 100; i++) { r.step(1 / 60, { x: 0, y: 0, act: false }); f.update(r, 1 / 60); }
      const s = new THREE.Scene(); s.background = new THREE.Color('#a9d3df'); s.add(f.group); const m = f.J.hip, h = Math.atan2(r.vel?.z || 0, r.vel?.x || 1);
      V.forEach((a, i) => { const e = new THREE.PerspectiveCamera(26, 1, .05, 60), t = a * Math.PI / 180; e.position.set(m.x + Math.cos(t) * 4.4, m.y + .7, m.z + Math.sin(t) * 4.4); e.lookAt(m.x, m.y + .05, m.z); env.uCam.value.copy(e.position); g.setViewport(i * W, (1 - j) * W, W, W); g.setScissor(i * W, (1 - j) * W, W, W); g.render(s, e); }); });
    return c.toDataURL('image/png'); });
  fs.writeFileSync(out, Buffer.from(src.split(',')[1], 'base64')); await b.close(); srv.close(); });
