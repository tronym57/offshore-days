// The faces are drawn, not modelled: large simple eyes, a hint of a nose, a small mouth, soft cheeks, all in warm lines.
// They are painted on a small canvas and laid over the head like a transfer, with a few drawings to flip between, as in a hand-drawn film.
import * as THREE from 'three';
import { env } from './toon.js';
import { clamp, lerp, smooth } from './wave.js';

const W = .124, UPY = .050, DOWN = .106, PX = 512, SPLIT = .040;      // the patch in metres round the point between the eyes; eyes above SPLIT, mouth below
const TH = Math.round(PX * (UPY + DOWN) / W), K = PX / W;
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

// How the faces are drawn. w, h: size of the eye, iris: how much of it the iris fills, line: weight of the upper lid, cheek: blush,
// lips and nose: how much of them is painted, form: how much of the head's own nose, cheeks and jaw stays under the drawing.
export const STYLES = {
  story: { name: 'Picture book', w: .80, h: .62, iris: .92, line: .85, cheek: .7, lips: .25, nose: .35, form: .35, white: '#f7efe2', shine: .55 },      // picture book: the same soft lines, calmer eyes
  dots: { name: 'Comic', w: .5, h: .5, dot: true, iris: 1, line: 1, cheek: .8, lips: 0, nose: .3, form: .2, white: '#f7efe2', shine: .5 },      // comic album: two dark dots and a brow
  poster: { name: 'Surf poster', w: .98, h: .46, iris: .92, line: 1.75, cheek: 0, lips: 1.1, nose: 1.25, form: 1, brow: 1.55, shade: .62, white: '#eadfce', shine: .2 },      // surf poster: half-closed eyes, planes of shade, no blush
natural: { name: 'Game character', real: true },      // a real head, see head.js
};
export const FACE = { style: 'natural' };
function draw(L, dy) {
  const st = STYLES[FACE.style];
  if (typeof document === 'undefined') return {};      // measuring without a screen
  const c = document.createElement('canvas'); c.width = PX * 4; c.height = TH; const g = c.getContext('2d'); if (!g) return c; const f = L.face, fem = L.sex === 'f', ink = mix(L.skin, '#2a1512', .84), soft = mix(L.skin, '#7a3020', .55), dark = mix(L.brow, '#1c1012', .55);
  const X = x => x * K, Y = y => -y * K; g.lineCap = g.lineJoin = 'round';
  // a stroke of the brush: thin at the ends, full in the middle. pts are metres, w the widest part
  const brush = (pts, w, col, ends = [.2, .2]) => { const n = 40, P = []; for (let i = 0; i <= n; i++) { const t = i / n, m = 1 - t, [a, b, d, e] = pts.length === 4 ? pts : [pts[0], pts[1], pts[1], pts[2]]; P.push([0, 1].map(q => m * m * m * a[q] + 3 * m * m * t * b[q] + 3 * m * t * t * d[q] + t * t * t * e[q])); }
    const L1 = [], L2 = []; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / n, h = w / 2 * lerp(lerp(ends[0], ends[1], t), 1, Math.pow(Math.sin(Math.PI * t), .7)); L1.push([p[0] - (b[1] - a[1]) / l * h, p[1] + (b[0] - a[0]) / l * h]); L2.push([p[0] + (b[1] - a[1]) / l * h, p[1] - (b[0] - a[0]) / l * h]); });
    g.fillStyle = col; g.beginPath(); [...L1, ...L2.reverse()].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.closePath(); g.fill(); };
  for (let fr = 0; fr < 4; fr++) {
    g.save(); g.beginPath(); g.rect(fr * PX, 0, PX, TH); g.clip(); g.translate(fr * PX + PX / 2, UPY * K);
    // cheeks
    for (const s of [1, -1]) { const x = X(s * .0385), y = Y(-.0300), r = X(.0165), q = g.createRadialGradient(x, y, 0, x, y, r), hot = new THREE.Color(L.skin).lerp(new THREE.Color('#e8503c'), .62), rgb = [hot.r, hot.g, hot.b].map(v => Math.round(v * 255)).join(','); q.addColorStop(0, `rgba(${rgb},${.42 * st.cheek})`); q.addColorStop(.55, `rgba(${rgb},${.26 * st.cheek})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * .72, 0, 0, 7); g.fill(); }
    if (f.freckles) { g.fillStyle = mix(L.skin, '#8a4526', .42); [[.024, -.0235], [.031, -.0205], [.0385, -.0245], [.029, -.0285], [.036, -.0310], [.0445, -.0275]].forEach(([x, y], i) => { if (i % 2 && f.freckles < .9) return; for (const s of [1, -1]) { g.beginPath(); g.arc(X(s * (x + (i % 3) * .0006 * s)), Y(y), X(.00085), 0, 7); g.fill(); } }); }
    const ex = .0312, ey = dy, fe = lerp(1, f.eye, st.h > .9 ? 1 : .5), hw = .0150 * fe * st.w, hh = (fem ? .0150 : lerp(.0124, .0138, 1 - st.h)) * fe * st.h, bh = Math.max(hh, .0088), bws = Math.max(hw, .0118);
    for (const s of [1, -1]) {
      g.save(); g.translate(X(s * ex), Y(ey)); g.scale(s, 1);      // from here +x runs toward the ear
      const lid = fr === 1 ? .30 : .86, shut = fr >= 2;
      // brow: one soft stroke, set high and calm
      const by = bh + (fem ? .0104 : .0090) + (fr === 3 ? .0025 : fr === 1 ? -.0028 : 0), bw = fem ? .0036 : .0056;
      brush([[-bws * .80, by - .0012 - (fr === 1 ? .0012 : 0)], [-bws * .2, by + .0032], [bws * .55, by + .0036], [bws * 1.12, by - .0018]], bw * (st.brow || 1) * (st.dot ? .85 : 1), mix(L.brow, L.skin, .06), [.6, .12]);
      if (st.dot && !shut) { g.fillStyle = mix(L.iris, '#140c10', .78); g.beginPath(); g.ellipse(0, Y(-.0005), X(.0046), X(fr === 1 ? .0034 : .0068), 0, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.globalAlpha = .85; g.beginPath(); g.arc(X(-s * .0014), Y(.0022), X(.0013), 0, 7); g.fill(); g.globalAlpha = 1; brush([[-.0062, .0072], [-.001, .0105], [.0040, .0104], [.0078, .0066]], .0014, soft, [.1, .2]); if (fem) brush([[.0040, .0050], [.0066, .0066], [.0086, .0096]], .0017, dark, [.8, .1]); g.restore(); continue; }
      if (shut) { const hw = Math.max(.0110, .0150 * fe * st.w); const up = fr === 3 ? .0062 : -.0050; brush([[-hw * .92, -.0015], [-hw * .4, up - .0010], [hw * .4, up - .0010], [hw * .98, -.0005]], .0029, dark, [.3, .4]); if (fr === 2) brush([[hw * .75, -.0024], [hw * .98, -.0028], [hw * 1.16, -.0014]], .0016, dark, [.6, .1]); g.restore(); continue; }
      const top = hh * lid, low = -hh * .84, shape = () => { g.beginPath(); g.moveTo(X(-hw * .93), Y(-hh * .10)); g.bezierCurveTo(X(-hw * .78), Y(top * 1.08), X(hw * .55), Y(top * 1.32), X(hw), Y(top * .12)); g.bezierCurveTo(X(hw * .92), Y(low * .92), X(hw * .30), Y(low * 1.10), X(-hw * .12), Y(low * 1.04)); g.bezierCurveTo(X(-hw * .60), Y(low * .96), X(-hw * .86), Y(-hh * .55), X(-hw * .93), Y(-hh * .10)); g.closePath(); };
      g.save(); shape(); g.fillStyle = st.white; g.fill(); g.clip();
      // the iris: big, dark above, light and clear below, one lamp of light in it
      const ix = -hw * .02, iy = hh * .02, iw = hw * .65 * st.iris * (st.h < .9 ? .82 : 1), ih = st.h < .9 ? Math.max(iw * 1.04, hh * .9) : hh * .97, q = g.createLinearGradient(0, Y(iy + ih), 0, Y(iy - ih)); q.addColorStop(0, mix(L.iris, '#160c10', .72)); q.addColorStop(.45, mix(L.iris, '#1c1012', .28)); q.addColorStop(1, mix(L.iris, '#ffe9bd', .42 * st.shine)); g.fillStyle = q; g.beginPath(); g.ellipse(X(ix), Y(iy), X(iw), X(ih), 0, 0, 7); g.fill(); g.strokeStyle = mix(L.iris, '#1a0e10', .72); g.lineWidth = X(.0012); g.stroke();
      g.fillStyle = '#1b1013'; g.beginPath(); g.ellipse(X(ix), Y(iy + hh * .06), X(iw * .50), X(ih * .52), 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(60,30,40,.24)'; g.beginPath(); g.ellipse(0, Y(top * 1.22), X(hw * 1.3), X(hh * .52), 0, 0, 7); g.fill();      // the shade of the lid
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(X(ix - s * iw * .34), Y(iy + ih * .40 * lid), X(iw * .30 * lerp(.62, 1, st.shine)), X(ih * .23 * lerp(.7, 1, st.shine)), 0, 0, 7); g.fill(); g.globalAlpha = st.shine > .9 ? .75 : 0; g.beginPath(); g.ellipse(X(ix + s * iw * .36), Y(iy - ih * .46), X(iw * .13), X(ih * .10), 0, 0, 7); g.fill(); g.globalAlpha = 1; g.restore();
      brush([[-hw * .98, -hh * .16], [-hw * .72, top * 1.14], [hw * .50, top * 1.42], [hw * 1.05, top * .10]], (fem ? .0040 : .0034) * st.line, dark, [.18, .55]);      // upper lid
      if (fem) brush([[hw * .90, top * .36], [hw * 1.06, top * .34], [hw * 1.20, top * .62]], .0024, dark, [.9, .1]);
      brush([[-hw * .30, low * 1.05], [hw * .20, low * 1.14], [hw * .72, low * .80]], .0011, soft, [.1, .1]);
      brush([[-hw * .62, top * 1.12 + .0034], [0, top * 1.26 + .0044], [hw * .86, top * .84 + .0036]], .0010, soft, [.1, .1]);      // the fold above it
      g.restore();
    }
    // a beard lies under the mouth's lines, a moustache over the lip
    if (f.beard) { const my = -.0625, hair = mix(L.hairC, L.skin, .10); g.fillStyle = hair;
      if (f.beard === 'full') { g.beginPath(); g.moveTo(X(-.0615), Y(-.010)); g.bezierCurveTo(X(-.054), Y(-.038), X(-.040), Y(my + .013), X(-.0205), Y(my + .0125)); g.lineTo(X(-.0190), Y(my - .0050)); g.quadraticCurveTo(0, Y(my - .0165), X(.0190), Y(my - .0050)); g.lineTo(X(.0205), Y(my + .0125)); g.bezierCurveTo(X(.040), Y(my + .013), X(.054), Y(-.038), X(.0615), Y(-.010)); g.bezierCurveTo(X(.060), Y(-.060), X(.046), Y(-.1035), 0, Y(-.1035)); g.bezierCurveTo(X(-.046), Y(-.1035), X(-.060), Y(-.060), X(-.0615), Y(-.010)); g.closePath(); g.fill(); }
      const e = f.beard === 'full' ? -.001 : -.0085; for (const s of [1, -1]) brush([[0, my + .0125], [s * .010, my + .0150], [s * .0215, my + .0095], [s * .0235, my + e]], .0088, hair, [.75, .3]); }
    // nose: a small shadow under the tip; the more natural styles add the wings and the shaded side of the bridge
    brush([[-.0046 - st.nose * .0010, -.0378], [-.0004, -.0408], [.0050 + st.nose * .0010, -.0374]], .0021, mix(L.skin, '#6a2618', .62), [.1, .25]);
    if (st.nose > .3) { g.globalAlpha = Math.min(1, st.nose); for (const s of [1, -1]) brush([[s * .0082, -.0312], [s * .0104, -.0350], [s * .0072, -.0384]], .0015, soft, [.1, .3]); g.globalAlpha = st.shade || st.nose * .30; g.fillStyle = mix(L.skin, '#5a2030', .6); g.beginPath(); g.moveTo(X(.0052), Y(.0060)); g.quadraticCurveTo(X(.0036), Y(-.018), X(.0100), Y(-.0352)); g.quadraticCurveTo(X(.0050), Y(-.0395), X(.0030), Y(-.0360)); g.quadraticCurveTo(X(.0010), Y(-.016), X(.0052), Y(.0060)); g.fill(); g.globalAlpha = 1; }
    // mouths: 0 easy smile, 1 working hard, 2 a big open grin, 3 oh!
    const my = fem ? -.0580 : -.0625, m = fem ? .0126 : .0142, lip = mix(L.skin, L.lip, .8);
    if (st.lips > .2 && fr < 2) { g.globalAlpha = st.lips * (fem ? .72 : .36); g.fillStyle = lip; g.beginPath(); g.moveTo(X(-m * .86), Y(my + .0008)); g.bezierCurveTo(X(-m * .45), Y(my + .0036), X(-m * .16), Y(my + .0046), 0, Y(my + .0028)); g.bezierCurveTo(X(m * .16), Y(my + .0046), X(m * .45), Y(my + .0036), X(m * .86), Y(my + .0008)); g.bezierCurveTo(X(m * .5), Y(my - .0078), X(-m * .5), Y(my - .0078), X(-m * .86), Y(my + .0008)); g.fill(); g.globalAlpha = 1; }
    if (fr === 0) { brush([[-m, my + .0024], [-m * .45, my - .0020], [m * .45, my - .0020], [m, my + .0024]], .0023, ink, [.5, .5]); brush([[-m * .34, my - .0064], [0, my - .0074], [m * .34, my - .0064]], .0014, soft, [.1, .1]); if (fem && !st.lips) { g.globalAlpha = .38; brush([[-m * .5, my - .0026], [0, my - .0052], [m * .5, my - .0026]], .0030, lip, [.1, .1]); g.globalAlpha = 1; } }
    if (fr === 1) { brush([[-m * .62, my - .0004], [-m * .2, my + .0012], [m * .3, my + .0010], [m * .70, my + .0008]], .0023, ink, [.4, .4]); brush([[-m * .30, my - .0058], [0, my - .0066], [m * .30, my - .0058]], .0014, soft, [.1, .1]); }
    if (fr >= 2) { const mw = fr === 2 ? m * 1.12 : m * .42, up = fr === 2 ? .0026 : .0052, dn = fr === 2 ? .0122 : .0060; const o = new Path2D(); if (fr === 2) { o.moveTo(X(-mw), Y(my + up)); o.quadraticCurveTo(0, Y(my + up - .0030), X(mw), Y(my + up)); o.bezierCurveTo(X(mw * .86), Y(my - dn), X(-mw * .86), Y(my - dn), X(-mw), Y(my + up)); } else o.ellipse(0, Y(my), X(mw), X(dn), 0, 0, 7); o.closePath();
      g.fillStyle = '#8c2f33'; g.fill(o); g.save(); g.clip(o); g.fillStyle = '#e8837a'; g.beginPath(); g.ellipse(0, Y(my - dn * .95), X(mw * .72), X(fr === 2 ? .0050 : .0030), 0, 0, 7); g.fill(); if (fr === 2) { g.fillStyle = '#fffaf1'; g.fillRect(X(-mw), Y(my + up + .001), X(mw * 2), X(.0044)); } g.restore(); g.strokeStyle = ink; g.lineWidth = X(.0016); g.stroke(o); }
    g.restore();
  }
  return c;
}
const sheets = {};
// P, N: the head as it stands after shaping. eye: the point between the eyes. Returns the mesh and show(eyes, mouth) to change the drawing.
export function drawnFace(L, P, N, n, eye, S) {
  const nx = 42, ny = 48, pos = [], nor = [], uv = [], idx = [], near = []; for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1] - eye[1], z = P[i * 3 + 2]; if (Math.abs(x) < W / 2 + .014 && y < UPY + .014 && y > -DOWN - .014 && z > eye[2] - .075) near.push([x, y, z, N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * W, y = UPY - j / ny * (UPY + DOWN); let sw = 1e-9, z = 0; const q = [0, 0, 0]; for (const p of near) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d > .0004) continue; const w = Math.exp(-d / .000020 + (p[2] - eye[2]) * 90); sw += w; z += w * p[2]; q[0] += w * p[3]; q[1] += w * p[4]; q[2] += w * p[5]; }
    pos.push(x, y + eye[1], sw > 1e-8 ? z / sw + .0020 : eye[2] - .08); const l = Math.hypot(...q) || 1; nor.push(q[0] / l, q[1] / l, q[2] / l); uv.push(i / nx, 1 - j / ny); if (i < nx && j < ny) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const key = L.name + FACE.style; if (!sheets[key]) { const t = sheets[key] = new THREE.CanvasTexture(draw(L, -.0040)); t.premultiplyAlpha = true; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; }
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    uniforms: { ...env, map: { value: sheets[key] }, uFr: { value: new THREE.Vector2(0, 0) }, uSplit: { value: 1 - (UPY + SPLIT + .006) / (UPY + DOWN) } },
    vertexShader: 'varying vec2 vU; varying vec3 vN, vW; void main(){ vU = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D map; uniform vec2 uFr; uniform float uSplit; uniform vec3 uSun, uShadow, uLit; varying vec2 vU; varying vec3 vN, vW; void main(){ float f = vU.y > uSplit ? uFr.x : uFr.y; vec2 u = vec2((f + clamp(vU.x, .004, .996)) * .25, vU.y); vec4 t = texture2D(map, u, -.6); float lit = smoothstep(-.09, .09, dot(normalize(vN), uSun) - .04); gl_FragColor = vec4(t.rgb * uLit * mix(mix(uShadow, vec3(1.), .25), vec3(1.), lit), t.a); }' });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.scale.setScalar(1);
  return { mesh, mat, g, show(e, m) { mat.uniforms.uFr.value.set(e, m); } };
}

// Shape the head to go with the drawing: a smooth front without eye sockets or lips, a small nose, round cheeks, a soft chin.
export function shapeHead(P, N, n, r, tris, face) {
  const form = STYLES[FACE.style].form; const E = r.eyeC, M = r.mouth, g2 = (d, s) => Math.exp(-d * d / (2 * s * s)), F = [], mo = M[1] - E[1];
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1] - E[1], z = P[i * 3 + 2]; if (y < .062 && y > mo - .060 && z > E[2] - .105 && Math.abs(x) < .085) F.push(i); }
  // holes for the eyes and the mouth are closed first
  const id = {}, weld = new Int32Array(n).fill(-1); for (const i of F) { const k = [0, 1, 2].map(q => Math.round(P[i * 3 + q] * 2e4)).join(); weld[i] = id[k] ??= i; }
  const edge = new Map(); for (let t = 0; t < tris.length; t += 3) { const q = [weld[tris[t]], weld[tris[t + 1]], weld[tris[t + 2]]]; if (q[0] < 0 || q[1] < 0 || q[2] < 0) continue; for (let e = 0; e < 3; e++) { const a = q[e], b = q[(e + 1) % 3]; if (a !== b) edge.set(a + '_' + b, [a, b]); } }
  const next = new Map(); for (const [a, b] of edge.values()) if (!edge.has(b + '_' + a)) next.set(b, a); const extra = [], seen = new Set();
  for (const s0 of next.keys()) { if (seen.has(s0)) continue; const loop = []; let k = s0; while (k !== undefined && !seen.has(k)) { seen.add(k); loop.push(k); k = next.get(k); } if (k !== s0 || loop.length < 4 || loop.length > 90) continue; const w = Math.max(...loop.map(i => P[i * 3])) - Math.min(...loop.map(i => P[i * 3])); if (w > .06) continue; for (let i = 1, j = loop.length - 1; i < j;) { extra.push(loop[i - 1 >= 0 ? i - 1 : 0], loop[i], loop[j]); if (i + 1 < j) extra.push(loop[i], loop[i + 1 > j ? j : i], loop[j]); i++; if (i < j) { extra.push(loop[i - 1], loop[i], loop[j]); extra.push(loop[i], loop[j - 1], loop[j]); j--; } } }
  // smooth the front from side to side and up and down, then set the features back in
  const w0 = F.map(i => { const x = P[i * 3], y = P[i * 3 + 1] - E[1], z = P[i * 3 + 2]; return (1 - smooth(.046, .064, Math.abs(x))) * smooth(mo - .046, mo - .026, y) * (1 - smooth(.030, .055, y)) * smooth(E[2] - .055, E[2] - .025, z); }), keep = clamp(form * .38, 0, .5);
  const src = F.map(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), out = src.map((p, a) => { if (w0[a] < .01) return p[2]; let sw = 0, z = 0; for (const q of src) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d > .0022) continue; const k = Math.exp(-d / .00052); if (q[2] < p[2] - .045) continue; sw += k; z += k * q[2]; } return lerp(p[2], z / sw, w0[a] * (1 - keep * smooth(E[1] - .012, E[1] - .024, p[1]))); });
  F.forEach((i, a) => { P[i * 3 + 2] = out[a]; });
  for (const i of F) {
    let x = P[i * 3], y = P[i * 3 + 1] - E[1], z = P[i * 3 + 2]; const front = smooth(E[2] - .070, E[2] - .030, z), ax = Math.abs(x), s = Math.sign(x);
    z += front * ((.0085 + form * .0050) * face.nose * g2(x, .0062 * Math.min(1.35, Math.max(1, face.nose))) * g2(y + .0335, .0085) + (.0050 + form * .0035) * g2(x, .0068) * g2(y + .014, .014) + (.0016 + form * .0016) * g2(x, .012) * g2(y - mo + .004, .007));      // tip, bridge, lips
    const side = smooth(E[2] - .125, E[2] - .06, z); x += s * side * ((face.wide || 0) * g2(y + .058, .034) * smooth(.022, .055, ax) + .0040 * (1 - form * .6) * g2(y + .036, .020) * smooth(.030, .058, ax) - (face.jaw < 0 ? .0036 : .0030) * g2(y - mo + .024, .018) * smooth(.018, .045, ax));      // cheeks out, jaw corners in
    if (y < mo - .008) y += (mo - .008 - y) * .18 * Math.max(0, 1 - form * .7) * side;      // a shorter chin
    P[i * 3] = x; P[i * 3 + 1] = y + E[1]; P[i * 3 + 2] = z;
    const k = front * (1 - smooth(.056, .078, ax)) * smooth(mo - .048, mo - .026, y), ox = x * 1.25, oy = (y + .020) * .50, oz = z - E[2] + .070, l = Math.hypot(ox, oy, oz), a = lerp(N[i * 3], ox / l, k), b = lerp(N[i * 3 + 1], oy / l, k), c = lerp(N[i * 3 + 2], oz / l, k), m = Math.hypot(a, b, c) || 1; N[i * 3] = a / m; N[i * 3 + 1] = b / m; N[i * 3 + 2] = c / m;
  }
  // What is left inside of the old lids, lips and nostrils faces backward now: leave it out
  const inn = new Uint8Array(n); F.forEach((i, a) => { if (w0[a] > .35) inn[i] = 1; }); const idx = [], nz = (a, b, c) => (P[b * 3] - P[a * 3]) * (P[c * 3 + 1] - P[a * 3 + 1]) - (P[b * 3 + 1] - P[a * 3 + 1]) * (P[c * 3] - P[a * 3]);
  for (let t = 0; t < tris.length; t += 3) { const a = tris[t], b = tris[t + 1], c = tris[t + 2]; if (inn[a] && inn[b] && inn[c] && nz(a, b, c) <= 1e-9) continue; idx.push(a, b, c); }
  for (let t = 0; t < extra.length; t += 3) { const [a, b, c] = extra.slice(t, t + 3), k = nz(a, b, c); if (Math.abs(k) > 1e-10) idx.push(...(k > 0 ? [a, b, c] : [a, c, b])); }
  return new Uint32Array(idx);
}
