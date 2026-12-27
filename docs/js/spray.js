// The curtain of water thrown off the rail. Water leaves the rail in a line and every bit then flies on its own,
// so each slice of the sheet is a little fountain: slow water at the foot, fast water at the lip. Joined up they
// curl like the real thing, and a noise threshold tears the top edge into fingers and drops.
import * as THREE from 'three';
import { env } from './toon.js';
import { T } from './tune.js';
import { clamp } from './wave.js';

export function makeSpray(n = 44, rows = 10) {
  const pos = new Float32Array(n * rows * 3), dat = new Float32Array(n * rows * 4), idx = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j; idx.push(a, a + 1, a + rows, a + rows, a + 1, a + rows + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
  const U = { uLit: env.uLit, uShade: { value: new THREE.Color('#a9dff0') } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec4 aD; varying vec4 vD; void main(){ vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uShade, uLit; varying vec4 vD;                 // up the sheet, age 0..1, along the rail, power
      float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 7.13); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){ float k = vD.x, t = vD.y, s = vD.z; if (vD.w < .05) discard;
        float ray = vn(vec2(s * 5., k * 2.2 - t * 1.5)), bit = vn(vec2(s * 13., k * 9. - t * 5.)), fine = vn(vec2(s * 29., k * 21. - t * 9.));
        float solid = ray * .5 + bit * .32 + fine * .18;
        float need = .16 + smoothstep(.25, 1., k) * .42 + t * t * .75 + smoothstep(.12, .0, k) * t * 1.2 + (1. - vD.w) * .22;     // thins at the lip and with age
        if (solid < need) discard;
        float tone = smoothstep(need, need + .2, solid) * .5 + smoothstep(.3, .62, ray + k * .25) * .5;
        gl_FragColor = vec4(mix(uShade, uLit, tone), 1.); }`,
  }));
  mesh.frustumCulled = false; const C = Array.from({ length: n }, () => null); let due = 0, run = 0;
  return {
    mesh, U, clear() { C.fill(null); },
    // at: rail position; dir: launch velocity of the fastest water; power 0..1
    emit(dt, at, vel, power) { due += dt; if (due > .022) { due = 0; run += .16; C.pop(); C.unshift(power > .02 ? { x: at.x, y: at.y, z: at.z, vx: vel.x, vy: vel.y, vz: vel.z, p: power, t: 0, r: run } : null); } },
    update(dt, peel) {
      for (let i = 0; i < n; i++) {
        const c = C[i], live = c && c.t < .95; if (c) { c.t += dt; c.x -= peel * dt; }
        for (let j = 0; j < rows; j++) {
          const o = i * rows + j, k = j / (rows - 1); if (!live) { dat[o * 4 + 3] = 0; if (i) for (let a = 0; a < 3; a++) pos[o * 3 + a] = pos[(o - rows) * 3 + a]; continue; }
          const t = c.t, f = .12 + .88 * k, slow = (1 - Math.exp(-1.5 * t)) / 1.5;
          pos[o * 3] = c.x + c.vx * f * slow; pos[o * 3 + 1] = c.y + c.vy * f * slow - 4.4 * t * t; pos[o * 3 + 2] = c.z + c.vz * f * slow;
          dat[o * 4] = k; dat[o * 4 + 1] = t / .95; dat[o * 4 + 2] = c.r; dat[o * 4 + 3] = c.p;
        }
      }
      g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; mesh.visible = T.spray > .02;
    },
  };
}
