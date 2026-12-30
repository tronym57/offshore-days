// The wet air inside a barrel: mist where the curtain lands, drips from the roof, and the breath of the wave, the spit
// that blows past from behind each time the back of the barrel falls in. Soft points, only there while someone is inside.
import * as THREE from 'three';
import { env } from './toon.js';
import { T } from './tune.js';
import { clamp, lerp, lipAt, lipReach, smooth } from './wave.js';

export function makeMist(n = 240) {
  const pos = new Float32Array(n * 3).fill(-99), dat = new Float32Array(n * 3), g = new THREE.BufferGeometry(), R = Math.random;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aM', new THREE.BufferAttribute(dat, 3));
  const U = { uLit: env.uLit, uShade: { value: new THREE.Color('#d6eff5') }, uPx: { value: 500 } };
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec3 aM; uniform float uPx; varying vec2 vM; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); vM = vec2(aM.y * smoothstep(1.2, 3.4, -v.z), aM.z); gl_PointSize = min(aM.x * uPx / max(-v.z, .1), 260.); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uLit, uShade; varying vec2 vM;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1. || vM.x < .01) discard; vec2 w = gl_PointCoord * 5. + vM.y * 40.;
        if (vM.y > 1.) { gl_FragColor = vec4(uLit, vM.x * smoothstep(1., .55, d)); return; }      // a drop
        float a = smoothstep(1., .1, d + (vn(w) * .6 + vn(w * 2.3) * .4 - .5) * .9); gl_FragColor = vec4(mix(uShade, vec3(1.), a) * uLit, a * vM.x); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false;
  const L = Array.from({ length: n }, () => ({ t: 1, max: 0 })); let k = 0, wait = 1, blow = 0, live = 0;
  const add = (x, y, z, r, vx, vy, vz, max, a, bead) => { k = (k + 1) % n; Object.assign(L[k], { x, y, z, r, vx, vy, vz, max, a, t: 0, id: bead ? 2 : R() }); };
  const bead = (x, y, z, vx, vy, vz, max) => add(x, y, z, .035 + R() * R() * .085, vx, vy, vz, max, .95, true);
  return {
    mesh, U, clear() { for (const p of L) p.t = p.max = 0; blow = 0; live = 0; mesh.visible = false; },
    get blowing() { return blow > 0; },
    // The barrel lets go of its air: from behind the surfer and out past them
    spit(power = 1) { blow = Math.max(blow, .35 + .45 * power); live = 1.5; },
    update(ride, wave, dt) {
      const H = wave.H, sn = wave.sn(ride.s), xs = q => wave.xs(q), hol = q => wave.hollowS(xs(q)), wet = T.spray > .02 ? Math.min(1.4, .5 + T.spray * .5) : 0; let gust = false;
      if (ride.tubed && ride.state === 'ride') {
        live = 1.5; const deep = smooth(-1.1, -2.6, sn);
        for (let i = dt * 230 * wet; i > R(); i--) {      // off the torn edge of the sheet, from the open end back to the camera
          const q = lerp(sn - .4, -.2, Math.pow(R(), 1.7)), h = hol(q), reach = Math.min(1, lipReach(q, h)); if (reach < .12) continue; const t = lipAt(q, reach, h), x = xs(q), y = Math.max(.1, t[1] * H * wave.size(wave.broke + x)), z = t[0] * H, inn = R() < .75 ? -1 : 1, up = y < .5 ? 1.5 + R() * 3 : -.5 - R() * 2;
          if (R() < .5) add(x, y - .1, z + inn * .35, (.35 + R() * .6) * Math.sqrt(H), R() * 2, up * .7, inn * (.4 + R() * 1.4), .5 + R() * .5, .55 + R() * .3); else bead(x, y, z + inn * .25, R() * 2.5, up, inn * (.5 + R() * 2.2), .4 + R() * .5);
        }
        for (let i = dt * 60 * wet; i > R(); i--) {      // the roof drips
          const q = lerp(sn - .3, -.3, R()), h = hol(q), e = .25 + R() * .6, t = lipAt(q, e, h); if (e > lipReach(q, h)) continue; bead(xs(q), t[1] * H * wave.size(wave.broke + xs(q)) - .12, t[0] * H, 1 + R() * 2, -.5 - R(), (R() - .5) * .8, .5 + R() * .4);
        }
        wait -= dt * (.35 + deep); if (wait < 0) { wait = 1.5 + R() * 1.6; blow = Math.max(blow, .22 + deep * .30); gust = deep > .4; }
      }
      if (blow > 0) { blow -= dt; const c = ride.u, hi = wave.size(wave.broke + ride.s);
        for (let i = dt * 130 * wet; i > R(); i--) { const a = R() * 6.28, r = Math.sqrt(R()), q = sn - .5 - R() * .7, h = hol(q), f = lipAt(q, .5, h), v = 9 + R() * 8, y = (.42 + Math.sin(a) * r * .30) * H * hi, z = (f[0] * .55 + .10 + Math.cos(a) * r * .30) * H;
          if (R() < .5) add(xs(q), y, z, (.35 + R() * .6) * Math.sqrt(H), wave.peel + v, R() * 1.2, R() * 1.4, .55 + R() * .45, .42 + R() * .2); else bead(xs(q), y, z, wave.peel + v * 1.25, R() * 2 - .3, R() * 2 - .4, .4 + R() * .3); } }
      if (live <= 0) { mesh.visible = false; return false; } live -= dt; mesh.visible = true;
      for (let i = 0; i < n; i++) { const p = L[i], o = i * 3; p.t += dt; if (p.t >= p.max) { dat[o + 1] = 0; continue; } const f = p.t / p.max, drag = Math.exp(-1.6 * dt);
        p.vx = lerp(wave.peel * .3, p.vx, drag); p.vy = (p.vy - 3.2 * dt) * drag; p.vz *= drag; p.x += (p.vx - wave.peel) * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt;
        pos[o] = p.x; pos[o + 1] = p.y; pos[o + 2] = p.z; dat[o] = p.id > 1 ? p.r : p.r * (.55 + f * 1.1); dat[o + 1] = p.a * clamp(f * 8) * (1 - f); dat[o + 2] = p.id; }
      g.attributes.position.needsUpdate = g.attributes.aM.needsUpdate = true; return gust;
    },
  };
}
