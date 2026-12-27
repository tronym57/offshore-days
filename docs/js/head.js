// The real heads: each surfer's own skull, skin, eyes, lashes, brows, teeth and hair, with a few expressions to ease between.
// Built by tools/heads.py. All measures are those of the body in body.js; +z is the way the face looks, +y up.
import * as THREE from 'three';
import { env } from './toon.js';
import { HEADS } from './heads.js';
import { clamp, lerp, smooth } from './wave.js';

const raw = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const memo = {}, un = (key, s, T) => memo[key] ??= new T(raw(s)), pos = (key, s) => memo[key] ??= Float32Array.from(new Int16Array(raw(s)), v => v / 32767 * 2);
const { shared, mesh, people } = HEADS, EX = ['shut', 'smile', 'grin', 'work', 'oh'], waiting = [];
const maps = {}, loader = new THREE.TextureLoader();
function map(name) {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null; if (maps[name]) return maps[name];
  let done; waiting.push(new Promise(ok => { done = ok; })); const t = maps[name] = loader.load(`img/skin/${name}.webp`, done, undefined, done); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}
export const headsReady = () => Promise.all(waiting);      // for pictures taken at once
const inn = {};
// Fetch one surfer's pictures. loaded(id) tells whether they are all there.
export const loadHead = id => { const H = people[id]; for (const n of [id, H.brow.m, H.lash.m, H.hair.m]) map(n); return headsReady().then(() => { inn[id] = true; }); }, loaded = id => !!inn[id];
export const toneOf = id => people[id]?.tone;
export const gone = () => un('gone', shared.gone, Uint8Array);      // which triangles of the plain body the head stands in for

const LIGHT = `uniform vec3 uSun, uShadow, uLit, uCam;
vec3 soft(vec3 c, vec3 n){ float l = dot(n, uSun); return uLit * mix(c * mix(uShadow, vec3(1.), .28) * vec3(1.08, .98, .93), c * 1.05, smoothstep(-.16, .24, l)); }`;
const VERT = 'varying vec2 vU; varying vec3 vN, vW, vP; void main(){ vU = uv; vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const shader = (u, frag, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...env, ...u }, vertexShader: o.vert || VERT, fragmentShader: LIGHT + 'varying vec2 vU; varying vec3 vN, vW, vP;' + frag, ...o.set });

// ref: the body's own vertex behind each vertex of the head, for bones and clothes. N0: the body's normals, so the neck has no seam.
export function headGeometry(id, B) {
  const H = people[id], n = shared.count ??= un('ref', shared.ref, Uint16Array).length, ref = un('ref', shared.ref, Uint16Array), g = new THREE.BufferGeometry(), take = (src, k, T) => { const o = new T(n * k); for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) o[i * k + q] = src[ref[i] * k + q]; return o; };
  const p0 = pos(id + 'p', H.p), n0 = un(id + 'n', H.n, Int8Array), rim = un('rim', shared.rim, Uint8Array), P = p0.slice(), N = new Float32Array(n * 3), hold = new Float32Array(n);
  for (let i = 0; i < n; i++) { hold[i] = smooth(0, 1, rim[i] / 252); for (let q = 0; q < 3; q++) N[i * 3 + q] = lerp(B.N[ref[i] * 3 + q], n0[i * 3 + q] / 127, hold[i]); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(un('uv', shared.uv, Uint16Array), 2, true));
  g.setAttribute('aBone', new THREE.BufferAttribute(take(B.boneOf, 4, Uint8Array), 4)); g.setAttribute('aWt', new THREE.BufferAttribute(take(B.weightOf, 4, Uint8Array), 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(take(B.t4, 4, Float32Array), 4)); g.setAttribute('aRim', new THREE.BufferAttribute(rim, 1, true)); g.setIndex(new THREE.BufferAttribute(un('tri', shared.tri, Uint16Array), 1));
  return { g, p0, n0: N.slice(), dp: EX.map(k => un(id + k, H['x_' + k], Int8Array)), dn: EX.map(k => un(id + 'n' + k, H['n_' + k], Int8Array)), hold };
}
export const skinMap = id => map(id);

// Everything on the head that is not skin. Returns the group, and show()/step() to move the face.
export function realHead(id, L, rig, geo, skull) {
  const H = people[id], group = new THREE.Group(), mats = [], own = [geo.g], moving = [{ g: geo.g, p0: geo.p0, n0: geo.n0, dp: geo.dp, dn: geo.dn }], C = h => ({ value: new THREE.Color(h) });
  const part = (name, mat, order, morph = true) => {
    const q = H[name], m = mesh[q.m], g = new THREE.BufferGeometry(), p0 = pos(id + name, q.p), N = Float32Array.from(un(id + name + 'n', q.n, Int8Array), v => v / 127);
    g.setAttribute('position', new THREE.BufferAttribute(p0.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(un(q.m + 'uv', m.uv, Uint16Array), 2, true)); { const t = un(q.m + 'tri', m.tri, Uint16Array), low = H.eyeL[1] - H.eyeL[3] * .12; g.setIndex(new THREE.BufferAttribute(name === 'lash' ? t.filter((_, i) => { const a = i - i % 3; return [0, 1, 2].some(k => p0[t[a + k] * 3 + 1] > low); }) : t, 1)); }      // upper lashes only
    if (morph) moving.push({ g, p0, dp: EX.map(k => q['x_' + k] && un(id + name + k, q['x_' + k], Int8Array)) });
    for (const x of [mat].flat()) { const o = new THREE.Mesh(g, x); o.frustumCulled = false; o.renderOrder = order + (x.transparent ? .5 : 0); group.add(o); mats.push(x); } own.push(g); return g;
  };
  // Eyes: a wet ball with an iris set a little behind the surface
  const look = { value: new THREE.Vector2() }, lid = { value: 0 };
  const eyeMat = shader({ cIris: C(L.iris), uLook: look, uLid: lid }, `uniform vec3 cIris; uniform vec2 uLook; uniform float uLid;
    void main(){ vec3 d = normalize(vP), n = normalize(vN), v = normalize(uCam - vW); vec3 f = normalize(vec3(uLook, 1.)); float c = dot(d, f), r = c > 0. ? sqrt(max(0., 1. - c * c)) / .60 : 9.; vec2 q = (d.xy - f.xy * c) / .60;
      vec3 ir = mix(cIris * 1.55 + .05, cIris * .55, smoothstep(-.55, .50, q.y)); ir = mix(ir, cIris * .22, smoothstep(.78, .90, r)); vec3 o = mix(ir, vec3(.975, .96, .94), smoothstep(.95, 1.03, r)); o = mix(vec3(.05, .035, .045), o, smoothstep(.44, .50, r));
      o *= uLit * mix(vec3(.66, .62, .74), vec3(1.), smoothstep(.62, .40, d.y + uLid));      // the shade of the lid
      o = mix(o, uLit, smoothstep(.21, .16, length(q - vec2(.30, .36)))); o = mix(o, uLit, .55 * smoothstep(.12, .08, length(q - vec2(-.30, -.38)))); gl_FragColor = vec4(o, 1.); }`);
  const ball = new THREE.SphereGeometry(1, 28, 20); own.push(ball); mats.push(eyeMat);
  for (const e of [H.eyeL, H.eyeR]) { const o = new THREE.Mesh(ball, eyeMat); o.position.set(e[0], e[1], e[2]); o.scale.setScalar(e[3] * .985); o.frustumCulled = false; group.add(o); }
  part('teeth', shader({}, 'void main(){ float x = abs(vP.x), t = abs(fract(x / .0072 + .02) - .5); vec3 c = mix(vec3(.93, .89, .82), vec3(.62, .50, .44), smoothstep(.40, .5, t) * .7) * mix(1., .0, smoothstep(.016, .026, x)) + vec3(.16, .05, .05) * smoothstep(.016, .026, x); gl_FragColor = vec4(soft(c, normalize(vN)) * .92, 1.); }', { set: { side: THREE.DoubleSide } }), 0);
  const card = (tex, colour, k, bias) => shader({ map: { value: map(tex) }, cH: C(colour) }, `uniform sampler2D map; uniform vec3 cH; void main(){ vec4 t = texture2D(map, vU, ${bias}); if (t.a < .02) discard; vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(soft(cH, n), smoothstep(${k}, t.a)); }`, { set: { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 } });
  part('brow', card(H.brow.m, L.brow, L.sex === 'f' ? '.14, .45' : '.28, .62', '.6'), 1);
  part('lash', card(H.lash.m, '#' + new THREE.Color(L.brow).multiplyScalar(.45).getHexString(), L.sex === 'f' ? '.22, .60' : '.45, .95', '.3'), 2);

  // Hair: sheets of strands, solid where it is thick, fine at the edges. Loose lengths trail behind the head.
  const sway = { value: new THREE.Vector3() }, root = { value: new THREE.Vector4(...skull, L.hair === 'pony' ? 1 : 0) };
  const hv = `uniform vec3 uSway; uniform vec4 uRoot; varying vec2 vU; varying vec3 vN, vW, vP; varying float vL;
    void main(){ vU = uv; vec3 p = position; float fall = uRoot.w > .5 ? smoothstep(.115, .34, length((p - uRoot.xyz) * vec3(1., 1., 1.)) ) * step(p.z, uRoot.z) : smoothstep(.09, .36, uRoot.y - p.y); vL = max(fall, smoothstep(.02, .30, uRoot.y - p.y) * .6);
      p += uSway * fall * (1. + .15 * sin(p.x * 60.)); p.y += dot(uSway, uSway) * fall * .9; vP = p; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const hf = solid => `uniform sampler2D map; uniform vec3 cH, cTip; varying float vL;
    void main(){ vec4 t = texture2D(map, vU, -.7); ${solid ? 'if (t.a < .52) discard;' : 'if (t.a < .04 || t.a > .98) discard;'} vec3 n = normalize(vN), v = normalize(uCam - vW); if (dot(n, v) < 0.) n = -n;
      float k = smoothstep(.36, .66, texture2D(map, vU, 1.8).r); vec3 c = mix(cH, cTip, clamp(vL * .9 + (k - .5) * .5, 0., 1.)) * mix(.80, 1.12, k); vec3 o = soft(c, normalize(n + v * .12)); float s = max(dot(n, normalize(uSun + v)), 0.); o += c * .30 * smoothstep(.86, .97, s + (k - .5) * .10); gl_FragColor = vec4(o, ${solid ? '1.' : 't.a'}); }`;
  const hu = () => ({ map: { value: map(H.hair.m) }, cH: C(L.hairC), cTip: C(L.tip), uSway: sway, uRoot: root });
  part('hair', [shader(hu(), hf(true), { vert: hv, set: { side: THREE.DoubleSide } }), shader(hu(), hf(false), { vert: hv, set: { side: THREE.DoubleSide, transparent: true, depthWrite: false } })], 3, false);

  // Expressions ease in and out; the vertices are only touched while something moves
  const w = [0, .35, 0, 0, 0], goal = [0, .35, 0, 0, 0], was = [9, 9, 9, 9, 9]; let t = 0, dart = 0, gx = 0, gy = 0;
  const apply = () => { if (EX.every((_, k) => Math.abs(w[k] - was[k]) < .004)) return; EX.forEach((_, k) => { was[k] = w[k]; }); lid.value = w[0] * .5 + w[2] * .10 + w[3] * .08 - w[4] * .08;
    for (const m of moving) { const P = m.g.attributes.position, A = P.array; A.set(m.p0); m.dp.forEach((d, k) => { const f = w[k] / 4000; if (d && f) for (let i = 0; i < A.length; i++) A[i] += d[i] * f; }); P.needsUpdate = true;
      if (m.dn) { const Q = m.g.attributes.normal, N = Q.array; N.set(m.n0); m.dn.forEach((d, k) => { const f = w[k]; if (!f) return; for (let i = 0; i < N.length; i++) N[i] += (d[i] / 127 - m.n0[i]) * f * geo.hold[i / 3 | 0]; }); Q.needsUpdate = true; } } };
  return { group, mats, own, sway,
    show(shut, mood) { goal[1] = mood === 0 ? .75 : 0; goal[2] = mood === 2 ? .85 : 0; goal[3] = mood === 1 ? .8 : 0; goal[4] = mood === 3 ? .9 : 0; goal[0] = shut ? 1 - goal[2] * .3 - goal[3] * .2 : 0; },
    step(dt) { t += dt; for (let k = 0; k < 5; k++) { const r = k ? 7 : 34; w[k] += (goal[k] - w[k]) * (1 - Math.exp(-r * Math.min(dt, .1))); if (Math.abs(goal[k] - w[k]) < .004) w[k] = goal[k]; } if (t > dart) { dart = t + .7 + Math.abs(Math.sin(t * 91)) * 1.6; gx = Math.sin(t * 57) * .10; gy = Math.sin(t * 31) * .045; } look.value.x += (gx - look.value.x) * Math.min(1, dt * 22); look.value.y += (gy - look.value.y) * Math.min(1, dt * 22); apply(); } };
}
