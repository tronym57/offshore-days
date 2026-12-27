// Where the drawn head or chest passes through the lip of a hollow wave, in every state, with a restless player. OUTDIR spot [waves]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.resolve(process.env.ROOT || path.join(__dirname, '../docs')), [, , out, id, N = 3] = process.argv;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 750, height: 312 }, hasTouch: true, isMobile: true }); p.setDefaultTimeout(30000); p.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/#debug`); await p.waitForSelector('body.ready');
  const sum = {}; let pics = 0;
  for (let k = 1; k <= N; k++) {
    await p.evaluate(([id, k]) => { const real = Math.random; let s = k * 7919; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; surf.menu(); document.getElementById('go-' + id).click(); Math.random = real; window.q0 = { t: 0, x: 0, y: 0, act: false, s: k * 31 + 5 }; window.touch = 0; }, [id, k]);
    for (let part = 0; part < 60; part++) {
      const R = await p.evaluate(async k => { const { lipAt, lipReach, face } = await import('./js/wave.js'); const out = {}, rnd = () => (q0.s = q0.s * 16807 % 2147483647) / 2147483647;
        for (let i = 0; i < 30; i++) { surf.advance(1 / 60, r => { q0.t -= 1 / 90; if (q0.t < 0) { q0.t = .3 + rnd() * .8; q0.x = [-1, -.6, 0, 0, .7, 1][Math.floor(rnd() * 6)]; q0.y = rnd() < .5 ? 1 : 0; q0.act = rnd() < .5; q0.bot = rnd() < .45; } return q0.bot || r.state !== 'ride' ? surf.bot().input(r) : q0; }); const r = surf.ride, w = r.wave, H = w.H; if (r.state === 'out' || r.state === 'wipe') return { out, end: r.state, how: r.stateT };
          const J = surf.rider().J, C = surf.rider().C;
          // the water's outline where the head is: up the wall and out along the lip. Does the body, from the shins to the top of the head, cross it?
          const cross = q => { const sn = w.sn(q.x), h = w.hollowS(q.x), k2 = H * w.size(w.broke + q.x), L = []; for (let u = 0; u <= 1; u += .04) { const f = face(sn, u, h); L.push([f[0] * H, f[1] * k2]); } if (lipReach(sn, h) > .04) for (let a = .05; a <= 1.001; a += .05) { const f = lipAt(sn, a, h); L.push([f[0] * H, f[1] * k2]); }
            const hx = q.z - C.z, hy = q.y - C.y, l = Math.hypot(hx, hy) || 1, A = [C.z + hx * .45, C.y + hy * .45], B = [q.z + hx / l * .12, q.y + hy / l * .12], o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
            for (let n = 1; n < L.length; n++) if (o(A, B, L[n - 1]) !== o(A, B, L[n]) && o(L[n - 1], L[n], A) !== o(L[n - 1], L[n], B)) return true; return false; };
          const g = cross(J.head) ? 0 : 9, key = r.state + (r.tubed ? ' in barrel' : ''); if (g < .22) { (out[key] ||= [0, ''])[0]++; out[key][1] = `s/H ${(r.s / H).toFixed(2)} u${r.u.toFixed(2)} head${r.head.toFixed(1)} h${w.hollowS(r.s).toFixed(2)} reach${lipReach(r.s / H, w.hollowS(r.s)).toFixed(2)} room${r.room.map(v => v.toFixed(1))} ${r.squash} n${r.normal.map(v => v.toFixed(2))} cr${r.crouch.toFixed(2)} head d${[J.head.x - C.x, J.head.y - C.y, J.head.z - C.z].map(v => v.toFixed(2))} C${[C.y - r.pos[1], C.z - r.pos[0]].map(v => v.toFixed(2))}`; if (++touch === 6) return { out, pic: 1 }; } else touch = 0; } return { out }; }, k);
      for (const s in R.out) { (sum[s] ||= [0, []])[0] += R.out[s][0]; if (sum[s][1].length < 5) sum[s][1].push(R.out[s][1]); }
      if (R.pic && pics < 4) { await p.evaluate(() => surf.render()); await p.screenshot({ path: `${out}/${id}-poke-${pics++}.png` }); }
      if (R.end) break; } }
  for (const s in sum) console.log(id, s.padEnd(16), 'frames through the lip', sum[s][0], '|', sum[s][1].join(' | ')); console.log(id, 'done');
  await b.close(); srv.close(); });
