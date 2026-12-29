// Real ripples: a patch of water around the surfer, simulated on the graphics chip. The board presses the surface down as it
// passes, waves run out from it, cross and die away, and the foam it churns up drifts with them.
// The patch lies in the water's own coordinates (x along the reef, a along the way the water travels up the face), so
// everything in it is carried up the wall with the water. Each cell: height, speed up or down, foam.
import * as THREE from 'three';
import { T } from './tune.js';
const N = 256, SIZE = 18, CELL = SIZE / N, DT = 1 / 60, MOST = 40, AHEAD = [.30, -.30];      // the surfer rides near one corner: what they leave behind lies in the rest
const STEP = `
precision highp float; uniform sampler2D tWas; uniform vec2 uShift; uniform vec4 uBoard; uniform vec4 uPress; uniform vec4 uDrop; varying vec2 vUv;
vec4 was(vec2 p){ vec2 e = step(vec2(0.), p) * step(p, vec2(1.)); return texture2D(tWas, p) * e.x * e.y; }
void main(){
  const float px = 1. / ${N}.; vec2 p = vUv + uShift, here = (vUv - .5) * ${SIZE}.;
  vec4 s = was(p); float l = was(p - vec2(px, 0.)).r, r = was(p + vec2(px, 0.)).r, d = was(p - vec2(0., px)).r, u = was(p + vec2(0., px)).r;
  float dg = was(p - px).r + was(p + px).r + was(p + vec2(px, -px)).r + was(p + vec2(-px, px)).r;
  float lap = ((l + r + d + u) * 4. + dg - 20. * s.r) / 6., v = s.g + lap * ${(1.9 * 1.9 / (CELL * CELL) * DT).toFixed(4)};
  // The hull: a trough under the board, the water it shoves aside standing up along both rails
  vec2 ba = uBoard.zw - uBoard.xy, pa = here - uBoard.xy; float t = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.), q = length(pa - ba * t);
  v += (exp(-pow((q - .34) / .13, 2.)) * .55 - exp(-pow(q / .2, 2.))) * uPress.x * ${DT.toFixed(6)};
  float e = length(here - uDrop.xy); v += (exp(-pow((e - uDrop.z) / (uDrop.z * .45), 2.)) - exp(-pow(e / (uDrop.z * .8), 2.))) * uDrop.w;      // something falls in
  v *= .984; float h = clamp((s.r + v * ${DT.toFixed(6)}) * .994, -.5, .5);
  // Foam is carried off the crests into the hollows, thins out and pops
  vec2 g = vec2(r - l, u - d); vec2 fp = p + g * .35 * px * 6.; float fo = was(fp).b * .92 + (was(fp - vec2(px, 0.)).b + was(fp + vec2(px, 0.)).b + was(fp - vec2(0., px)).b + was(fp + vec2(0., px)).b) * .02;
  fo = fo * .9875 - .0007; float tail = length(pa); fo = max(fo, exp(-pow(tail / uPress.z, 2.)) * uPress.y); fo = max(fo, exp(-pow(e / (uDrop.z * 1.3), 2.)) * min(1., abs(uDrop.w) * uPress.w));
  float edge = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y)), keep = smoothstep(0., .06, edge);
  gl_FragColor = vec4(h * keep, v * keep, max(fo, 0.) * keep, 1.);
}`;

export function makeRipple(renderer, water) {
  const U = water.U, can = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const make = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
  let A = can && make(), B = can && make(), wave = null, ox = 0, oa = 0, acc = 0, queue = [], fresh = true, drops = [], last = null;
  const u = { tWas: { value: null }, uShift: { value: new THREE.Vector2() }, uBoard: { value: new THREE.Vector4() }, uPress: { value: new THREE.Vector4() }, uDrop: { value: new THREE.Vector4(99, 99, 1, 0) } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: STEP })); quad.frustumCulled = false;
  const scene = new THREE.Scene(), eye = new THREE.Camera(); scene.add(quad);
  return {
    can, get target() { return A; },
    // Something lands in the water at this place in the wave's frame: how wide, how hard, and how much white it leaves
    drop(x, y, z, r, hard, white = .5) { if (can) drops.push([x, y, z, r, hard, white]); },
    // One moment of the ride. Only noted here; the graphics chip does the work just before the picture is drawn.
    step(ride, dt) {
      if (!can || T.ripples < .02) { drops.length = 0; U.uRipOn.value = 0; return; }
      if (wave !== ride.wave) { wave = ride.wave; fresh = true; queue = []; }
      acc = Math.min(acc + dt, .25);
      const on = ride.state === 'ride' || ride.state === 'popup' || ride.state === 'float' || !!ride.gone, broke = ride.wave.broke, [z, y] = ride.pos, c = Math.cos(ride.head), s = Math.sin(ride.head);
      const at = (dx, up) => [broke + ride.s + dx, water.along(ride.s + dx, z + ride.tan[0] * up, y + ride.tan[1] * up)];      // up: metres up the wall
      const mid = at(0, 0); if (!Number.isFinite(mid[1])) return;
      const nx = Math.round((mid[0] - AHEAD[0] * SIZE) / CELL) * CELL, na = Math.round((mid[1] - AHEAD[1] * SIZE) / CELL) * CELL; if (Math.abs(nx - ox) > SIZE || Math.abs(na - oa) > SIZE) fresh = true;
      // Up on the crest the way the water travels takes a leap from one side to the other: the board stays the length it is, and a leap leaves no mark
      const near = p => { const d = p[1] - mid[1]; return Math.abs(d) < 1.3 ? p : [p[0], Math.abs(d) < 4 ? mid[1] + Math.sign(d) * 1.3 : mid[1]]; }, leap = last === null || Math.abs(mid[1] - last) > 1.2 + dt * 30; last = mid[1];
      const tail = near(at(-c * .62, -s * .62)), nose = near(at(c * .45, s * .45)), hard = Math.min(1, Math.abs(ride.turn) * ride.v / 26), fast = Math.min(1, ride.v / 10);
      const fall = drops.map(([x, y, z, r, k, w]) => [broke + x, water.along(x, z, y), r, k, w]).filter(d => Number.isFinite(d[1])); drops.length = 0;
      for (let first = true; acc >= DT; acc -= DT, first = false) queue.push({ x: nx, a: na, tail, nose, press: on && !leap ? (48 + 70 * hard) * fast : 0, foam: on && !leap && ride.state !== 'popup' ? (.62 + .38 * hard) * fast : 0, wide: .26 + .30 * hard, fall: first ? fall : [] });
      if (queue.length > MOST) queue.splice(0, queue.length - MOST);
    },
    run() {
      if (!can || !queue.length) return;
      const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
      if (fresh) { const c = renderer.getClearColor(new THREE.Color()), k = renderer.getClearAlpha(); renderer.setClearColor(0, 0); for (const t of [A, B]) { renderer.setRenderTarget(t); renderer.clear(true, false, false); } renderer.setClearColor(c, k); ox = queue[0].x; oa = queue[0].a; fresh = false; }
      for (const q of queue) {
        u.tWas.value = A.texture; u.uShift.value.set((q.x - ox) / SIZE, (q.a - oa) / SIZE); ox = q.x; oa = q.a;
        u.uBoard.value.set(q.tail[0] - ox, q.tail[1] - oa, q.nose[0] - ox, q.nose[1] - oa); const d = q.fall[0]; u.uPress.value.set(q.press, q.foam, q.wide, d ? d[4] : 0);
        if (d) u.uDrop.value.set(d[0] - ox, d[1] - oa, d[2], d[3]); else u.uDrop.value.set(99, 99, 1, 0);
        renderer.setRenderTarget(B); renderer.render(scene, eye); [A, B] = [B, A];
      }
      queue = []; renderer.setRenderTarget(was); renderer.autoClear = auto;
      U.uRip.value = A.texture; U.uRipAt.value.set(ox, oa, SIZE, 1 / N); U.uRipOn.value = T.ripples;
    },
  };
}
