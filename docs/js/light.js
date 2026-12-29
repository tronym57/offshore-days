// Light and weather. Each light is a full set of colours for the sky, the water and everything the sun touches.
import * as THREE from 'three';
import { env } from './toon.js';

// Poster paint rather than neon: every colour of a set is calmed a little, the water most
const hsl = {}, dye = new THREE.Color();
export const calm = (hex, s = .8, up = .02) => { dye.set(hex).getHSL(hsl); return '#' + dye.setHSL(hsl.h, hsl.s * s, Math.min(1, hsl.l + up * (1 - hsl.l))).getHexString(); };
export function gouache(L) { return { ...L, sky: L.sky.map(c => calm(c, .84)), haze: calm(L.haze, .8), shadow: calm(L.shadow, .72, .10), cloud: calm(L.cloud, .7, .1), water: Object.fromEntries(Object.entries(L.water).map(([k, c]) => [k, calm(c, k === 'uDeep' || k === 'uMid' ? .68 : .7, .06)])) }; }

// sky: top, middle, low. shadow: what a surface is multiplied by out of the sun. lit: the colour of the light itself.
// disc: how strongly the sun or moon shows. halo: glow round it. deck: a lid of grey cloud. stars, rain: 0..1.
export const LIGHTS = {
  morning: {
    name: 'Morning', chop: .7, sky: ['#6fa9e0', '#f3cfc6', '#fff0c9'], haze: '#fbe3d2', shadow: '#a39bcd', glow: '#fff2c4', cloud: '#eebfc4', sun: [.80, .20, -.46], halo: .55, lit: '#fff8ef',
    water: { uDeep: '#22709c', uMid: '#3a9ab3', uLight: '#74cbc6', uGlowW: '#d8f3cf', uLagoon: '#93d3ca', uSky: '#ffdccd', uFoamShade: '#cdc8e6', uSunCol: '#fff4cf' },
  },
  sunny: {
    name: 'Sunny', chop: 1, sky: ['#0f6fe0', '#4fb6f5', '#cdf1f8'], haze: '#c4eef5', shadow: '#86aede', glow: '#fffbe0', cloud: '#a5cdf0', sun: [.42, .80, -.44], halo: .1,
    water: { uDeep: '#0672ad', uMid: '#06a0c4', uLight: '#27d2d0', uGlowW: '#8df6da', uLagoon: '#4be6d8', uSky: '#93def8', uFoamShade: '#a2dcf2', uSunCol: '#ffffff' },
  },
  evening: {
    name: 'Evening', chop: .8, sky: ['#4c74c8', '#f7a765', '#ffd98a'], haze: '#ffcb93', shadow: '#9b7fb2', glow: '#ffdf8e', cloud: '#ef9f80', sun: [.82, .17, -.46], halo: .7, lit: '#fff0d8',
    water: { uDeep: '#17567f', uMid: '#2a7f8f', uLight: '#62b196', uGlowW: '#e2dd97', uLagoon: '#8fb59a', uSky: '#ffc184', uFoamShade: '#d2b9cf', uSunCol: '#ffe9a0' },
  },
  sunset: {
    name: 'Sunset', chop: .8, sky: ['#3b3488', '#dd5b86', '#ffb866'], haze: '#f7946f', shadow: '#8568a8', glow: '#ffc27a', cloud: '#a9508c', cloudLit: '#ffb39a', sun: [.86, .075, -.44], halo: 1, lit: '#ffe6da',
    water: { uDeep: '#2f3479', uMid: '#5d4d9c', uLight: '#b2689f', uGlowW: '#ffb890', uLagoon: '#a566a0', uSky: '#ff9f84', uFoamShade: '#b795cd', uSunCol: '#ffd894' },
  },
  cloudy: {
    name: 'Cloudy', chop: 1.3, sky: ['#8ea5b8', '#b3c4d0', '#d9e3e6'], haze: '#d2dee2', shadow: '#a3b2c6', glow: '#eef4f4', cloud: '#a9bac8', cloudLit: '#dfe8ec', sun: [.40, .75, -.50], disc: 0, deck: .75, lit: '#f1f5f6',
    water: { uDeep: '#2b6478', uMid: '#41838f', uLight: '#74ada9', uGlowW: '#bfdccd', uLagoon: '#88b8b2', uSky: '#cbdadf', uFoamShade: '#bccbd6', uSunCol: '#eaf2f2' },
  },
  rainy: {
    name: 'Rainy', chop: 1.9, sky: ['#56687a', '#7c8f9d', '#a7b7bd'], haze: '#9dafb6', shadow: '#8494ac', glow: '#d2dee2', cloud: '#61717f', cloudLit: '#8d9da9', sun: [.40, .75, -.50], disc: 0, deck: 1, rain: 1, lit: '#dbe4ea',
    water: { uDeep: '#23505f', uMid: '#366c77', uLight: '#5f9792', uGlowW: '#a2c8b9', uLagoon: '#6b9a98', uSky: '#a2b5bd', uFoamShade: '#9aacba', uSunCol: '#d8e6ea' },
  },
  night: {
    name: 'Moonlight', chop: .7, sky: ['#081238', '#152c66', '#2f5a9a'], haze: '#274f8a', shadow: '#6a78b4', glow: '#cfe0ff', cloud: '#22396f', cloudLit: '#5470ab', sun: [.66, .34, -.60], halo: .35, stars: 1, moon: 1, lit: '#c3d3f6',
    water: { uDeep: '#0a2450', uMid: '#114575', uLight: '#2a7d9d', uGlowW: '#86d6dc', uLagoon: '#1f5f86', uSky: '#4a80b8', uFoamShade: '#6d8cc4', uSunCol: '#f2f7ff' },
  },
};

// Rain: streaks in a box that travels with the camera, each drop wrapping round so it never has to be recycled.
export function makeRain(n) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 12), end = new Float32Array(n * 8), idx = [];
  for (let i = 0; i < n; i++) { const s = [Math.random(), Math.random(), Math.random()]; for (let k = 0; k < 4; k++) { seed.set(s, (i * 4 + k) * 3); end.set([k & 1 ? 1 : -1, k >> 1], (i * 4 + k) * 2); } const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aE', new THREE.BufferAttribute(end, 2)); g.setIndex(idx);
  const U = { uTime: env.uTime, uCam: env.uCam, uRun: { value: 0 }, uAmt: { value: 0 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: `attribute vec2 aE; uniform float uTime, uRun; uniform vec3 uCam; varying float vA; varying vec2 vE;
      void main(){ vec3 B = vec3(26., 15., 26.), v = vec3(0., -15., 3.4), p = position * B + v * uTime * (.85 + .3 * fract(position.x * 71.)); p.x -= uRun;
        p = mod(p - uCam, B) - B * .5 + uCam; p += normalize(v + vec3(-2.5, 0., 0.)) * aE.y * .95;
        vec3 w = p - uCam; float d = length(w); p += normalize(cross(v, w)) * aE.x * (.006 + d * .0016); vE = aE; vA = smoothstep(1.2, 3., d) * smoothstep(13., 9., d) * step(0., p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uAmt; varying float vA; varying vec2 vE; void main(){ gl_FragColor = vec4(.90, .95, .98, vA * uAmt * .7 * (1. - vE.y * .6)); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.visible = false;
  return { mesh, update(on, dt, speed, shelter) { mesh.visible = on > 0; U.uRun.value = (U.uRun.value + dt * speed) % 26; U.uAmt.value = on * (1 - shelter * .85); } };
}
