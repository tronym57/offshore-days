// Sky, clouds, coast and the crowd in the channel.
import * as THREE from 'three';
import { LIGHTS, gouache } from './light.js';
import { toon, env, paint, at, col } from './toon.js';

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const LOOK = {
  reef: {
    sky: ['#1f83e6', '#6cc6f7', '#d8f5f7'], haze: '#c9f0f4', shadow: '#8fb4dc', glow: '#fffbe0', cloud: '#a9cfee', sun: [.5, .66, -.56],
    water: { uDeep: '#0a7fae', uMid: '#0fa7c0', uLight: '#2fd0cc', uGlowW: '#8ff2d8', uLagoon: '#4fe0d4', uSky: '#9fe2f7', uFoamShade: '#a9dff0', uSunCol: '#ffffff' },
  },
  point: {
    sky: ['#3f86d2', '#f6c58c', '#ffe9bd'], haze: '#ffdfb2', shadow: '#a08bb8', glow: '#ffe9a8', cloud: '#f3b59a', sun: [.62, .42, -.60],
    water: { uDeep: '#0f5f86', uMid: '#178798', uLight: '#3fb8a4', uGlowW: '#b4e8b0', uLagoon: '#5fbfae', uSky: '#ffd9a0', uFoamShade: '#c9cfe0', uSunCol: '#fff3c4' },
  },
  pipeline: {      // trade-wind afternoon, deep blue
    sky: ['#1c74d4', '#74c0f0', '#e2f3f2'], haze: '#d3ecef', shadow: '#8aa6d2', glow: '#fff6d8', cloud: '#a7c4e6', sun: [.55, .60, -.58],
    water: { uDeep: '#0b4f97', uMid: '#0f7fb8', uLight: '#2db4cb', uGlowW: '#8fe6dc', uLagoon: '#58d2d2', uSky: '#a6dcf4', uFoamShade: '#b0d6ee', uSunCol: '#ffffff' },
  },
  teahupoo: {      // green mountains, glassy green-blue water
    sky: ['#3a8bd0', '#9ad2ea', '#eef6ea'], haze: '#d6ece4', shadow: '#86a8c4', glow: '#fffbe0', cloud: '#a4bcd0', sun: [.50, .70, -.51],
    water: { uDeep: '#066a86', uMid: '#0c97a2', uLight: '#33c7b4', uGlowW: '#a6f4cf', uLagoon: '#54dcc4', uSky: '#b4e6ea', uFoamShade: '#b0dde4', uSunCol: '#ffffff' },
  },
  jbay: {          // clear winter morning, low gold sun
    sky: ['#3f86d2', '#f0c896', '#ffeccb'], haze: '#fbe0b8', shadow: '#96a0c4', glow: '#ffe9a8', cloud: '#eec0a4', sun: [.62, .44, -.60],
    water: { uDeep: '#0d5680', uMid: '#1a7f97', uLight: '#48b3a8', uGlowW: '#bfe9bc', uLagoon: '#62bcae', uSky: '#ffdcae', uFoamShade: '#c6d0e2', uSunCol: '#fff3c4' },
  },
  uluwatu: {       // dry season, limestone and aqua
    sky: ['#2f90e0', '#8fd3f2', '#f6f3de'], haze: '#e4efe2', shadow: '#94a8c8', glow: '#fff2cc', cloud: '#bfd0e4', sun: [.52, .56, -.60],
    water: { uDeep: '#0a6d9c', uMid: '#15a0b6', uLight: '#4fd0c4', uGlowW: '#b8f4d4', uLagoon: '#70e0d0', uSky: '#c4e8ee', uFoamShade: '#bcdcea', uSunCol: '#fffbe8' },
  },
  trestles: {      // hazy southern California summer
    sky: ['#5a9fd6', '#b4d6e2', '#fbeed2'], haze: '#efe8d2', shadow: '#9aa8bc', glow: '#fff0c4', cloud: '#cfd6dc', sun: [.60, .50, -.58],
    water: { uDeep: '#1a5b78', uMid: '#2c8190', uLight: '#5cae9f', uGlowW: '#c0e2b8', uLagoon: '#7ab8a4', uSky: '#e2e6d4', uFoamShade: '#c6d4dc', uSunCol: '#fff6d8' },
  },
  supertubos: {    // offshore morning in Portugal: a pale sky and bottle-green water
    sky: ['#6fa3cc', '#cfe0e2', '#f8f1e0'], haze: '#eeece0', shadow: '#8fa0b0', glow: '#fff2d2', cloud: '#cbd3d6', sun: [.56, .52, -.60],
    water: { uDeep: '#14574c', uMid: '#23806a', uLight: '#58b57f', uGlowW: '#c2ecA0', uLagoon: '#9cc09a', uSky: '#dbe6e2', uFoamShade: '#c4d6d6', uSunCol: '#fff8e4' },
  },
  graviere: {      // autumn Atlantic, green water and big sky
    sky: ['#4f86c0', '#a9c8de', '#f6ecd8'], haze: '#dfe6e0', shadow: '#8c9cb8', glow: '#fff0cc', cloud: '#a8b6cc', sun: [.58, .48, -.60],
    water: { uDeep: '#1c5a68', uMid: '#2c8480', uLight: '#5fb394', uGlowW: '#cdeaae', uLagoon: '#a8bd92', uSky: '#cfdfe2', uFoamShade: '#c4d2da', uSunCol: '#fff6dc' },
  },
};

function hill(w, h, d, seed, steep) {                       // ridged island mountain
  const r = rng(seed), g = new THREE.PlaneGeometry(2, 2, 40, 20); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, peaks = Array.from({ length: 5 }, (_, i) => [(i - 2) * .32 + r() * .2 - .1, r() * .3 - .15, .55 + r() * .45, .2 + r() * .16]); peaks[2][2] = 1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let y = 0;
    for (const [px, pz, a, s] of peaks) y = Math.max(y, a * Math.pow(Math.max(0, 1 - Math.hypot((x - px) / (s * 2.4), (z - pz) / .95)), steep));
    y *= Math.min(1, (1 - Math.abs(x)) * 3.2) * Math.min(1, (1 - Math.abs(z)) * 4); y *= 1 + .16 * Math.sin(x * 31 + z * 9) * Math.sin(x * 13 - z * 5 + seed); p.setXYZ(i, x * w, y * h - 1.5, z * d);
  }
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}

// One cumulus, laid in with round dabs from the back to the front: light from the upper left, blue shade below, a flat foot.
// Red carries how lit the paint is; the sky's own colours go on in the shader, so one picture serves every light.
const art = [];
function cloudArt(n) {
  if (art[n]) return art[n]; const r = rng(311 + n * 97), W = 640, H = 384, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  const dab = (x, y, R, v, a) => { const f = g.createRadialGradient(x - R * .25, y - R * .3, R * .1, x, y, R), s = Math.round(v * 255), e = Math.round(Math.max(0, v - .34) * 255); f.addColorStop(0, `rgba(${s},0,0,${a})`); f.addColorStop(.62, `rgba(${Math.round((s + e) / 2)},0,0,${a * .96})`); f.addColorStop(.9, `rgba(${e},0,0,${a * .8})`); f.addColorStop(1, `rgba(${e},0,0,0)`); g.fillStyle = f; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); };
  const towers = Array.from({ length: 5 }, (_, i) => [W * (.22 + i * .14 + (r() - .5) * .06), H * [[.20, .46, .84, .58, .24], [.30, .80, .62, .40, .16], [.14, .30, .56, .82, .34], [.24, .52, .44, .70, .22]][n][i] * (.92 + r() * .12), W * (.085 + r() * .035)]);
  const top = x => { let y = 0; for (const [cx, h, w] of towers) y = Math.max(y, h * Math.sqrt(Math.max(0, 1 - ((x - cx) / (w * 1.5)) ** 2))); return y; };
  for (let row = 0; row < 15; row++) for (let i = 0; i < 46; i++) {      // from the crown down, each row a little in front of the last
    const k = row / 14, x = W * (.05 + .9 * (i + r()) / 46), t0 = top(x); if (t0 < H * .03) continue;
    const y = H - 16 - t0 * (1 - k) * (.93 + r() * .1), R = (13 + r() * 24) * (.75 + t0 / H * .7), side = (top(x - 34) - top(x + 34)) / H;
    dab(x, Math.min(y, H - 16 - R * .55), R, Math.min(1, Math.max(.15, 1.04 - k * .62 - side * .9 + (r() - .5) * .26)), .5 + r() * .4);
  }
  for (let i = 0; i < 60; i++) { const x = W * (.06 + .88 * r()), t0 = top(x); if (t0 > H * .1) dab(x, H - 18 - t0 * (.98 + r() * .06), 5 + r() * 12, .95 + r() * .05, .55); }      // loose bright flecks along the edge
  art[n] = new THREE.CanvasTexture(c); art[n].premultiplyAlpha = true; art[n].generateMipmaps = true; return art[n];
}

// Beaches with a face of their own. Everything runs beside the ride and loops past every W metres; z is the way to land.
const hipped = (w, h, d, wall, roof) => { const box = new THREE.BoxGeometry(1, 1, 1); return [[box, wall, at(0, h / 2, 0, w, h, d)], [new THREE.ConeGeometry(1, 1, 4), roof, at(0, h + h * .22, 0, w * .76, h * .45, d * .8, 0, .785, 0)], [box, '#4c6a7a', at(-w * .22, h * .55, -d / 2 - .05, w * .2, h * .35, .2)], [box, '#4c6a7a', at(w * .22, h * .55, -d / 2 - .05, w * .2, h * .35, .2)]]; };
const beaches = {
  // Supertubos: a wide flat beach, low dunes with dry grass and people watching, and across the bay the white town of Peniche on its low cliff
  tubos({ W, blob, row, looped, put, r, cyl, box, person }) {
    put(new THREE.BoxGeometry(5000, 2, 130), toon('#eedcae', { far: 1900, soft: .3, dabs: 14 }), 900, -.4, 160).rotation.x = -.05;
    const tuft = new THREE.ConeGeometry(.9, 2.2, 5), P = { colors: true, far: 1500 };
    looped([[blob, toon('#d9c68e', { far: 1500, soft: .3, dabs: 9 }), row(30, i => at(i * 50, 1, 206 + r() * 14, 44, 9 + r() * 5, 28)), W],
      [blob, toon('#9c9a58', { far: 1500, soft: .3, dabs: 4 }), row(120, () => at(r() * W, 7 + r() * 4, 192 + r() * 22, 5 + r() * 9, 1.6 + r() * 1.6, 5)), W],
      [tuft, toon('#b7a75e', { far: 1500 }), row(260, () => at(r() * W, 8 + r() * 4, 184 + r() * 22, 1, .8 + r() * .8, 1, 0, 0, (r() - .5) * .5)), W],
      [person, toon('#ffffff', P), row(150, i => { const g = Math.floor(i / 25) * W / 6 + 60; return i % 2 ? at(g + r() * 110, 9.5, 184 + r() * 10, 1.6, 1.6, 1.6, 0, r() * 6, 0) : at(r() * W, .6, 108 + r() * 50, 1.5, 1.5, 1.5, 0, r() * 6, 0); }), W],
      [paint([[cyl, '#ffffff', at(0, 4, 0, .12, 8, .12)], [box, '#2f6fb0', at(1.2, 6.6, 0, 2.2, 2.6, .08)]]), toon('#ffffff', P), row(9, i => at(i * W / 9, 1, 150, 1.4, 1.4, 1.4)), W],
      [paint([[box, '#b98d5e', at(0, 2.4, 0, 12, 3, 6)], [box, '#8a6644', at(0, 4.2, -.6, 13, .4, 8)], [box, '#6d5238', at(0, .5, -4, 13, .3, 3)]]), toon('#ffffff', P), row(3, i => at(i * 500 + 210, 5, 182, 1.2, 1.2, 1.2)), W]]);
    // Peniche, far off down the beach, so it stands still
    put(new THREE.BoxGeometry(760, 16, 160), toon('#b9a888', { far: 2600, soft: .3, dabs: 18 }), 1500, 5, 470); const town = [];
    for (let i = 0; i < 120; i++) { const h = 9 + r() * 13; town.push([box, ['#fbf6ea', '#f3ead6', '#ffffff'][i % 3], at(-360 + r() * 720, 12 + h / 2, -60 + r() * 110, 12 + r() * 14, h, 12)], [box, '#c96f48', at(-360 + r() * 720, 12 + h + 1, -60 + r() * 110, 13 + r() * 10, 2, 12)]); }
    town.push([box, '#cfc0a0', at(-330, 16, -70, 90, 18, 40)], [cyl, '#ffffff', at(300, 26, -40, 4, 34, 4)], [cyl, '#c8412f', at(300, 45, -40, 4.6, 5, 4.6)]);
    put(paint(town), toon('#ffffff', { colors: true, far: 2600 }), 1500, 0, 470);
  },
  // Supertubes at Jeffreys Bay: a dark shelf of rock at the water, a strip of sand, the last green dune with its aloes and boardwalk, a row of houses, and low hills with wind turbines
  jbay({ W, blob, row, looped, put, r, ball, cyl, box, person }) {
    const P = { colors: true, far: 1500 }, leaf = new THREE.ConeGeometry(.16, 1.7, 4), plant = []; leaf.translate(0, .85, 0);
    for (let i = 0; i < 11; i++) plant.push([leaf, i % 2 ? '#6f9a72' : '#557f62', new THREE.Matrix4().multiplyMatrices(at(0, 0, 0, 1, 1, 1, 0, i * 1.142, 0), at(0, 0, 0, 1, 1, 1, 0, 0, .35 + (i % 3) * .3))]); plant.push([cyl, '#7a6a4a', at(0, 1.6, 0, .06, 2.4, .06)], [new THREE.ConeGeometry(.24, 1.3, 7), '#f0562c', at(0, 3.1, 0)]);
    put(new THREE.BoxGeometry(5000, 2, 60), toon('#f0dcae', { far: 1900, soft: .3, dabs: 14 }), 900, .4, 150).rotation.x = -.06;
    for (let i = 0; i < 6; i++) put(hill(420, 44 + r() * 26, 160, 80 + i, .45), toon(i % 2 ? '#a7a574' : '#95a07a', { far: 1700, soft: .3, dabs: 34 }), i * W / 6, 0, 640 + (i % 2) * 60, W);
    looped([[ball, toon('#5d5650', { far: 1500, soft: .25, dabs: 3 }), row(300, () => { const s = 1.4 + r() * 3; return at(r() * W, -.5 + r() * .5, 102 + r() * 22, s * 2, s * .5, s * 1.3, 0, r() * 6, 0); }), W],
      [blob, toon('#8f9f5e', { far: 1500, soft: .3, dabs: 7 }), row(34, i => at(i * W / 34, 0, 192 + r() * 10, 38, 9 + r() * 5, 24)), W], [blob, toon('#6f8f56', { far: 1500, soft: .3, dabs: 4 }), row(120, () => at(r() * W, 7 + r() * 3, 178 + r() * 20, 4 + r() * 6, 2 + r() * 2, 4)), W],
      [paint(plant), toon('#ffffff', P), row(130, () => { const s = 1.5 + r() * 1.3; return at(r() * W, 6 + r() * 2, 172 + r() * 14, s, s, s, 0, r() * 6, 0); }), W],
      [paint([[box, '#a98256', at(0, 0, 0, 26, .4, 3)], [box, '#8e6b45', at(0, 1.3, -1.4, 26, .15, .15)], ...[-12, -6, 0, 6, 12].map(x => [box, '#8e6b45', at(x, -.6, -1.4, .3, 4, .3)])]), toon('#ffffff', P), row(9, i => at(i * W / 9 + 40, 7, 168, 1.3, 1.3, 1.3)), W],
      [person, toon('#ffffff', P), row(40, i => i % 2 ? at(Math.floor(r() * 9) * W / 9 + 28 + r() * 26, 7.8, 168, 1.5, 1.5, 1.5, 0, r() * 6, 0) : at(r() * W, 1.6, 138 + r() * 20, 1.5, 1.5, 1.5, 0, r() * 6, 0)), W],
      ...[['#fbf5e8', '#8a8f92'], ['#efe2cc', '#a5563a'], ['#d9e0de', '#5f6a70']].map(([c, roof], j) => [paint(hipped(15, 9, 10, c, roof)), toon('#ffffff', P), row(10, i => at((i * 3 + j) * W / 30 + r() * 12, 8, 226 + r() * 14, 1, .8 + r() * .5, 1, 0, (r() - .5) * .3, 0)), W]),
      [paint([[cyl, '#f4f4ee', at(0, 40, 0, 1, 80, 1)], ...[0, 1, 2].map(k => [box, '#f4f4ee', new THREE.Matrix4().multiplyMatrices(at(0, 80, -2, 1, 1, 1, 0, 0, k * 2.094 + .3), at(0, 17, 0, 1.8, 34, .5))])]), toon('#ffffff', { colors: true, far: 1900 }), row(8, i => at(i * 55 + 300 + r() * 20, 42, 640, .8, .8, .8)), W]]);
  },
  // Lower Trestles: grey cobbles, reeds and scrub, the railway on its low bridge with a train going by, tan bluffs. Nobody lives here.
  trestles({ W, blob, row, looped, put, r, ball, cyl, box, person }) {
    const P = { colors: true, far: 1500 };
    put(new THREE.BoxGeometry(5000, 2, 90), toon('#dccba6', { far: 1900, soft: .3, dabs: 12 }), 900, .2, 158).rotation.x = -.06;
    for (let i = 0; i < 6; i++) put(hill(330, 58 + r() * 30, 130, 90 + i, .5), toon(i % 2 ? '#cdb27c' : '#b9a873', { far: 1700, soft: .3, dabs: 26 }), i * W / 6, 0, 420 + (i % 2) * 40, W);
    const train = [[box, '#d5dade', at(0, 3.2, 0, 24, 4.4, 4)], [box, '#2f5f96', at(0, 2.2, -2.02, 24, .9, .1)], [box, '#33444e', at(0, 4, -2.02, 22, 1.2, .1)]], palm = [[cyl, '#8f775c', at(0, 8, 0, .35, 16, .35)]]; for (let i = 0; i < 9; i++) palm.push([ball, i % 2 ? '#6d8c55' : '#587a4c', at(Math.cos(i * .7) * 1.8, 16.2 - (i % 2) * .7, Math.sin(i * .7) * 1.8, 1.9, .45, 1.1, 0, -i * .7, 0)]);
    looped([[ball, toon('#a5a29a', { far: 1500, soft: .25, dabs: 2 }), row(420, () => { const s = .8 + r() * 1.7; return at(r() * W, r() * .7 - .2, 104 + r() * 24, s * 1.3, s * .7, s, r(), r() * 6, r()); }), W],
      [blob, toon('#8d9960', { far: 1500, soft: .3, dabs: 5 }), row(90, () => at(r() * W, 1, 192 + r() * 16, 9 + r() * 12, 4 + r() * 4, 8)), W],
      [paint([[box, '#b9a98a', at(0, 7.2, 0, 50.2, 1.2, 5)], [box, '#6d5a48', at(0, 8, 0, 50.2, .3, 4)]]), toon('#ffffff', P), row(30, i => at(i * 50, 0, 222, 1, 1, 1)), W], [paint([-20, -10, 0, 10, 20].map(x => [box, '#8f7a62', at(x, 3.3, 0, 1.1, 7, 4)])), toon('#ffffff', P), row(30, i => at(i * 50, 0, 222, 1, 1, 1)), W],
      [paint(train), toon('#ffffff', P), row(5, i => at(700 + i * 25, 7.6, 222, 1, 1, 1)), W],
      [blob, toon('#d3b988', { far: 1600, soft: .3, dabs: 11 }), row(30, i => at(i * 50, 0, 290 + r() * 16, 42, 24 + r() * 10, 30)), W], [blob, toon('#94a067', { far: 1600, soft: .3, dabs: 7 }), row(50, i => at(i * 30, 24 + r() * 7, 296 + r() * 12, 19, 5, 18)), W],
      [paint(palm), toon('#ffffff', P), row(9, i => at(i * W / 9 + r() * 60, 2, 206, 1, .8 + r() * .5, 1)), W],
      [person, toon('#ffffff', P), row(26, () => at(r() * W, 1.6, 134 + r() * 24, 1.5, 1.5, 1.5, 0, r() * 6, 0)), W]]);
  },
};

export function makeScenery(spot, small, light, land0) {
  const ground = land0 || (spot === 'reef' ? 'peaks' : 'coast');
  const L = gouache(LIGHTS[light] || LOOK[spot]), group = new THREE.Group(), r = rng(ground === 'peaks' ? 77 : ground === 'coast' ? 1234 : 4321), scroll = [];
  env.uSun.value.set(...L.sun).normalize(); env.uHaze.value.set(L.haze); env.uShadow.value.set(L.shadow); env.uGlow.value.set(L.glow); env.uLit.value.set(L.lit || '#ffffff'); env.uRain.value = L.rain || 0;

  const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSun: env.uSun, a: { value: col(L.sky[0]) }, b: { value: col(L.sky[1]) }, c: { value: col(L.sky[2]) }, h: env.uHaze, uGlow: env.uGlow, uK: { value: new THREE.Vector4(L.disc ?? 1, L.halo || 0, L.deck || 0, L.stars || 0) }, uMoon: { value: L.moon || 0 }, uTime: env.uTime, uCl: { value: col(L.cloud) } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 d; uniform vec3 uSun, a, b, c, h, uGlow, uCl; uniform vec4 uK; uniform float uMoon, uTime;      // uK: disc, halo, cloud lid, stars
      float hs(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float hv(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(vec3(i, 1.)), hs(vec3(i + vec2(1,0), 1.)), f.x), mix(hs(vec3(i + vec2(0,1), 1.)), hs(vec3(i + vec2(1,1), 1.)), f.x), f.y); }
      void main(){ vec3 n = normalize(d); float y = max(n.y, 0.);
      vec3 k = mix(h, c, smoothstep(0., .05, y)); k = mix(k, b, smoothstep(.03, .26, y)); k = mix(k, a, smoothstep(.2, .8, y));
      float s = dot(n, uSun);
      if (uK.w > 0.) { vec3 p = n * 90., i = floor(p), f = fract(p) - .5; float r = hs(i); k = mix(k, vec3(.92, .96, 1.), step(.965, r) * smoothstep(.20 * r, .10 * r, length(f + (vec3(hs(i + 5.), hs(i + 9.), hs(i + 13.)) - .5) * .5)) * uK.w * smoothstep(.03, .3, y) * (.75 + .25 * sin(uTime * 2. + r * 900.))); }
      // A broad wash of light round the sun, and the uneven lay of a wide brush across the sky
      k *= .985 + .03 * (hv(vec2(n.x * 5. + y * 3., y * 16.)) * .6 + hv(vec2(n.z * 9., y * 40.)) * .4);
      k = mix(k, uGlow, uK.y * (pow(max(s, 0.), 10.) * .30 + pow(max(s, 0.), 60.) * .45));
      k = mix(k, mix(vec3(1., .98, .86), vec3(.95, .97, 1.), uMoon), smoothstep(.9945, .9965, s) * uK.x); k = mix(k, vec3(1., .99, .95), pow(max(s, 0.), 260.) * .45 * uK.x);
      if (uMoon > 0.) k = mix(k, vec3(.78, .84, .95), smoothstep(.9966, .9970, dot(n, normalize(uSun + vec3(.035, .03, .02)))) * step(.9945, s) * .7);
      if (uK.z > 0.) { vec2 q = n.xz / (y + .16) * 1.5 + uTime * .008; float w = hv(q) * .6 + hv(q * 2.3 + 4.) * .4; k = mix(k, uCl, (smoothstep(.34, .60, w) * .5 + smoothstep(.52, .72, w) * .4) * uK.z * smoothstep(.02, .14, y)); }
      gl_FragColor = vec4(k, 1.); }`,
  })); dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);

  // Summer clouds, painted: see paintCloud. They stand all round the horizon, the tall ones far off
  const clouds = new THREE.Group(), quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, .5, 0);
  const lit = col(L.cloudLit || '#ffffff'), low = col(L.cloud), warm = col(L.haze);
  for (let k = 0; k < 12; k++) {
    const ang = -2.2 + k * .40 + r() * .22, d = 3500 - (k % 3) * 300, big = k % 3 === 0, w = (big ? 1950 : 960) + r() * 640, h = w * (big ? .62 : .36) * (.85 + r() * .3);
    const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: cloudArt(k % 4) }, uA: { value: lit }, uB: { value: low }, uC: { value: warm } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 uA, uB, uC; varying vec2 vU; void main(){ vec4 t = texture2D(map, vU); if (t.a < .01) discard; vec3 c = mix(uB, uA, smoothstep(.12, .88, t.r / t.a)); gl_FragColor = vec4(mix(uC, c, smoothstep(.0, .42, vU.y) * .75 + .2), t.a * smoothstep(.0, .16, vU.y)); }' }));
    m.position.set(Math.cos(ang) * d, big ? -70 : 140 + r() * 460, Math.sin(ang) * d); m.lookAt(0, m.position.y, 0); m.scale.set(r() < .5 ? -w : w, h, 1); m.material.side = THREE.DoubleSide; m.renderOrder = -9 + k * .01; m.frustumCulled = false; clouds.add(m);
  }
  group.add(clouds);

  const put = (geo, mat, x, y, z, wrap = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; group.add(m); if (wrap) scroll.push({ m, x, wrap }); return m; };
  const inst = (geo, mat, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((k, i) => m.setMatrixAt(i, k)); m.frustumCulled = false; return m; };
  const cone = new THREE.ConeGeometry(1, 1, 5), ball = new THREE.IcosahedronGeometry(1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 8), box = new THREE.BoxGeometry(1, 1, 1);

  const person = paint([[ball, '#c98254', at(0, 1.62, 0, .15, .18, .15)], [ball, ['#e0573f', '#f0c33c', '#3f7fae', '#f6efe0'][Math.floor(r() * 4)], at(0, 1.15, 0, .26, .38, .2)], [box, '#41525c', at(0, .42, 0, .34, .84, .2)]]);
  const looped = sets => { for (const [g, m, l, W] of sets) for (const o of [0, 1]) { const m2 = inst(g, m, l); group.add(m2); scroll.push({ m: m2, x: o * W, wrap: W * 2 }); } };
  if (['shore', 'dune', 'cliff', 'jbay', 'trestles', 'tubos'].includes(ground)) {
    const W = 1500, blob = new THREE.IcosahedronGeometry(1, 2), row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    if (ground === 'cliff') {      // white limestone straight out of the sea, scrub on top, little warungs on the edge
      const wall = new THREE.CylinderGeometry(1, 1.12, 1, 9, 5), q = wall.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = 1 + .07 * Math.sin(y * 21) + .06 * Math.sin(q.getX(i) * 9 + q.getZ(i) * 7 + y * 5); q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } wall.computeVertexNormals();
      const tops = row(34, i => 56 + 17 * Math.sin(i * .9) + r() * 9), zs = row(34, i => 150 + 13 * Math.sin(i * 1.7) + r() * 8), hut = paint([[box, '#c99b62', at(0, 1.6, 0, 7, 3.2, 5)], [new THREE.ConeGeometry(1, 1, 4), '#a9773f', at(0, 4.6, 0, 6.4, 3, 5, 0, .785, 0)], [box, '#5a4636', at(0, 1.7, -2.55, 5, 1.7, .2)]]);
      looped([[wall, toon('#efe2c4', { far: 1500, soft: .3, dabs: 11 }), row(34, i => at(i * W / 34, tops[i] / 2 - 3, zs[i], 31 + r() * 6, tops[i], 27, 0, r() * 6, 0)), W],
        [blob, toon('#84a65e', { far: 1500, soft: .3, dabs: 9 }), row(68, i => at(i * W / 68, tops[i >> 1] - 2, zs[i >> 1] + 4 + r() * 8, 19 + r() * 8, 5 + r() * 4, 22)), W],
        [blob, toon('#5f8550', { far: 1500, soft: .3, dabs: 5 }), row(230, i => { const k = i % 34, low = r() ** 2, s = 1.6 + r() * 3.2; return at(k * W / 34 + (r() - .5) * 38, tops[k] * (.98 - low * .75), zs[k] - 24 - r() * 3 - low * 3, s * (1.9 - low), s * (.9 + r()), s, (r() - .5) * .6, 0, (r() - .5) * .9); }), W],      // green hanging down the rock
        [wall, toon('#cbbd9f', { far: 1500, soft: .3, dabs: 8 }), row(7, i => { const h = 9 + r() * 9; return at(i * W / 7 + r() * 90, h / 2 - 2, 98 + r() * 12, 4 + r() * 3, h, 4, 0, r() * 6, 0); }), W],      // stacks standing in the water
        [paint([[box, '#8f8574', at(0, 1.5, 0, 9, 3, 9)], ...[0, 1, 2, 3, 4].map(i => [new THREE.ConeGeometry(1, 1, 4), '#4c4038', at(0, 5 + i * 2.7, 0, 5.4 - i * .8, 2.2, 5.4 - i * .8, 0, .785, 0)]), [box, '#a04a34', at(0, 8, 0, 1.6, 12, 1.6)]]), toon('#ffffff', { colors: true, far: 1700 }), [at(11 * W / 34, tops[11] + 1, zs[11] - 12, 1.25, 1.25, 1.25)], W],      // the temple on its headland
        [ball, toon('#cdbd9c', { far: 1500, soft: .25, dabs: 3 }), row(130, () => { const s = 1.5 + r() * 4.5; return at(r() * W, r() - .5, 104 + r() * 20, s * 1.4, s * .8, s, r(), r() * 6, r()); }), W],
        [hut, toon('#ffffff', { colors: true, far: 1500 }), row(16, i => { const k = i * 2 + (r() < .5 ? 0 : 1); return at(k * W / 34, tops[k] + 1.5, zs[k] - 21, 1.5, 1.5, 1.5, 0, r() * .6 - .3, 0); }), W]]);
    } else if (ground !== 'shore' && ground !== 'dune') beaches[ground]({ W, blob, row, looped, put, r, cone, ball, cyl, box, person });
    else {
      const dune = ground === 'dune', sand = dune ? '#ecd6a4' : '#f3deb0';
      put(new THREE.BoxGeometry(5000, 2, 150), toon(sand, { far: 1900, soft: .3, dabs: 14 }), 900, -.4, dune ? 168 : 178).rotation.x = -.05;      // the beach
      looped([[blob, toon(dune ? '#e6cd98' : '#8fb06a', { far: 1500, soft: .3, dabs: 9 }), row(30, i => at(i * 50, dune ? 0 : 2, (dune ? 214 : 206) + r() * 14, dune ? 70 : 44, (dune ? 12 : 7) + r() * (dune ? 5 : 6), dune ? 46 : 30)), W], [person, toon('#ffffff', { colors: true, far: 1500 }), row(46, () => at(r() * W, .6, 104 + r() * 44, 1.5, 1.5, 1.5, 0, r() * 6, 0)), W]]);
      if (dune) {      // marram grass, then the dark line of the Landes pines, and lifeguard flags
        const pine = paint([[new THREE.CylinderGeometry(.28, .5, 13, 5), '#8a6248', at(0, 6.5, 0)], [ball, '#4d7a55', at(0, 14, 0, 4.4, 2.5, 4)], [ball, '#5f8f5e', at(1.2, 15.6, .4, 3, 1.9, 2.8)]]), tuft = new THREE.ConeGeometry(.9, 2.2, 5);
        looped([[pine, toon('#ffffff', { colors: true, far: 1600 }), row(150, () => { const s = .9 + r() * .7; return at(r() * W, 10, 250 + r() * 50, s, s, s, 0, r() * 6, 0); }), W], [tuft, toon('#a9b26a', { far: 1500 }), row(200, () => at(r() * W, 13 + r() * 3, 196 + r() * 14, 1, .8 + r() * .7, 1, 0, 0, (r() - .5) * .5)), W],
          // the big seafront houses of Hossegor, cream walls and hipped tile roofs
          ...['#ead9bb', '#d9b894'].map((c, j) => [paint([[box, c, at(0, 7, 0, 30, 14, 12)], [box, c, at(-10, 9, -3, 9, 18, 10)], [new THREE.ConeGeometry(1, 1, 4), '#b5613f', at(0, 16.4, 0, 23, 5, 10.5, 0, .785, 0)], [new THREE.ConeGeometry(1, 1, 4), '#a85636', at(-10, 20, -3, 7.8, 4.4, 8.6, 0, .785, 0)], ...[-1, 0, 1].flatMap(k => [4, 9].map(y => [box, '#5c6a72', at(3 + k * 6, y, -6.1, 2.4, 3, .2)])), ...[4, 9, 14].map(y => [box, '#5c6a72', at(-10, y, -8.1, 3, 2.8, .2)])]), toon('#ffffff', { colors: true, far: 1600 }), row(5, i => at((i * 2 + j) * W / 10 + r() * 40, 9, 236 + r() * 8, 1, 1, 1, 0, (r() - .5) * .16, 0)), W]),
          [paint([[cyl, '#ffffff', at(0, 3, 0, .14, 6, .14)], [box, '#e8553c', at(1.3, 5.2, 0, 2.5, .8, .1)], [box, '#ffd23e', at(1.3, 4.4, 0, 2.5, .8, .1)]]), toon('#ffffff', { colors: true, far: 1500 }), row(8, i => at(i * W / 8 + 30, 1, 116, 1.3, 1.3, 1.3)), W]]);
      } else {         // palms and beach houses and dark ironwoods, the long green shelf of Pupukea behind, and the yellow lifeguard tower
        for (let i = 0; i < 5; i++) put(hill(430, 92 + r() * 34, 190, 60 + i, .5), toon(i % 2 ? '#6ba36c' : '#5a9470', { far: 1700, soft: .3, dabs: 40 }), i * W / 5, 0, 640 + (i % 2) * 60, W);
        const leaf = new THREE.ConeGeometry(.55, 5, 4); leaf.scale(1, 1, .25); leaf.translate(0, 2.5, 0); const palm = [[new THREE.CylinderGeometry(.22, .4, 11, 6), '#a77b52', at(.6, 5.5, 0, 1, 1, 1, 0, 0, -.1)]];
        for (let i = 0; i < 8; i++) palm.push([leaf, i % 2 ? '#6fae68' : '#4f9468', new THREE.Matrix4().multiplyMatrices(at(1.1, 10.8, 0, 1, 1, 1, 0, i * .785, 0), at(0, 0, 0, 1, 1, 1, 0, 0, 1.75 + (i % 3) * .14))]);
        const house = c => paint([[box, c, at(0, 3.4, 0, 13, 5, 8)], [box, '#8a6a4c', at(0, .9, -5, 13, .5, 4)], [new THREE.ConeGeometry(1, 1, 4), '#6f7f86', at(0, 7.5, 0, 11, 3.4, 8, 0, .785, 0)], [box, '#3f6d84', at(-3, 3.6, -4.05, 3.4, 2.4, .2)], [box, '#3f6d84', at(3, 3.6, -4.05, 3.4, 2.4, .2)]]);
        looped([[paint([[cyl, '#7a6450', at(0, 5, 0, .4, 10, .4)], [ball, '#48704f', at(0, 11, 0, 3.6, 5.6, 3.4)], [ball, '#5a8258', at(1.4, 14, .5, 2.4, 3.6, 2.4)]]), toon('#ffffff', { colors: true, far: 1600 }), row(120, () => { const s = .8 + r() * .7; return at(r() * W, 3, 206 + r() * 30, s, s, s, 0, r() * 6, 0); }), W],
          [paint([[box, '#f0c33c', at(0, 4.6, 0, 3.4, 2.6, 3)], [box, '#ffffff', at(0, 6.2, 0, 4.4, .3, 4)], ...[-1.4, 1.4].flatMap(x => [-1.2, 1.2].map(z => [box, '#d9d2c0', at(x, 1.8, z, .25, 3.6, .25)])), [box, '#d8443a', at(2.6, 6.8, 0, 1.4, .9, .08)]]), toon('#ffffff', { colors: true, far: 1500 }), row(3, i => at(i * 500 + 120, 1, 128, 1.5, 1.5, 1.5)), W],
          [paint(palm), toon('#ffffff', { colors: true, far: 1600 }), row(110, () => { const s = 1.1 + r() * .8; return at(r() * W, 4, 178 + r() * 46, s, s, s, 0, r() * 6, (r() - .5) * .2); }), W], ...['#f2ead8', '#a9c9c4', '#e6c48c'].map((c, j) => [house(c), toon('#ffffff', { colors: true, far: 1500 }), row(7, i => at((i * 3 + j) * W / 21 + r() * 20, 6, 186 + r() * 12, 1.1, 1.1, 1.1, 0, (r() - .5) * .3, 0)), W])]);
      }
    }
  } else if (ground === 'peaks') {
    put(hill(640, 520, 340, 5, 1.15), toon('#6fae74', { far: 2300, soft: .3, dabs: 46 }), 1150, 0, 780);
    put(hill(760, 380, 300, 21, 1.1), toon('#5c9c78', { far: 2600, soft: .3, dabs: 46 }), 500, 0, 1080);
    put(hill(520, 300, 240, 9, 1.2), toon('#7db877', { far: 1900, soft: .3, dabs: 46 }), 1500, 0, 300);
    if (spot === 'teahupoo') {      // knife-edged green walls straight behind the lagoon, the judges' tower on its stilts and boats in the channel
      for (const [w, h, d, seed, x, z, c] of [[300, 640, 260, 31, 980, 640, '#5f9f69'], [260, 560, 240, 47, 1330, 700, '#4f8f66'], [330, 470, 240, 53, 640, 760, '#73ae72'], [240, 420, 220, 61, 1620, 520, '#69a56d'], [420, 560, 240, 71, 2050, 560, '#6aa873'], [300, 330, 170, 83, 1500, 330, '#79b378']]) put(hill(w, h, d, seed, 1.5), toon(c, { far: 2300, soft: .3, dabs: 40 }), x, 0, z);
      const legs = [-3, 3].flatMap(x => [-3, 3].map(z => [box, '#8b6f52', at(x, 3, z, .5, 9, .5)])); put(paint([...legs, [box, '#a88660', at(0, 7.4, 0, 8.4, .6, 8.4)], [box, '#d9c7a0', at(0, 10, 0, 7, 4.4, 7)], [box, '#40505a', at(0, 10.4, -3.55, 6, 1.6, .1)], [new THREE.ConeGeometry(1, 1, 4), '#9a7c52', at(0, 13.6, 0, 7.4, 3, 7.4, 0, .785, 0)]]), toon('#ffffff', { colors: true, far: 1900 }), 250, 0, 120);
      const hull = new THREE.CylinderGeometry(1, .5, 1, 10), taxi = paint([[hull, '#ffffff', at(0, .6, 0, 4, 1.3, 1.3)], [hull, '#2f8fa8', at(0, 1.2, 0, 4.1, .25, 1.36)], [box, '#f0c860', at(0, 3.2, 0, 3.4, .15, 2)], [cyl, '#888888', at(-1.4, 2.2, 0, .06, 2, .06)], [cyl, '#888888', at(1.4, 2.2, 0, .06, 2, .06)], [ball, '#e0573f', at(.6, 1.9, 0, .3, .5, .3)], [ball, '#3f7fae', at(-.6, 1.9, .2, .3, .5, .3)]]);
      const L2 = []; for (let i = 0; i < 11; i++) L2.push(at(150 + r() * 190, 0, 62 + r() * 46, 1.2, 1.2, 1.2, 0, r() * 6, 0)); group.add(inst(taxi, toon('#ffffff', { colors: true, far: 1500 }), L2));
    }
    if (spot !== 'teahupoo') put(new THREE.SphereGeometry(1, 40, 10), toon('#fff0c4', { far: 2200 }), 760, -3, 560).scale.set(900, 8, 90);
    const leaf = new THREE.ConeGeometry(.55, 5, 4); leaf.scale(1, 1, .25); leaf.translate(0, 2.5, 0);
    const palm = [[new THREE.CylinderGeometry(.22, .4, 11, 6), '#a77b52', at(.6, 5.5, 0, 1, 1, 1, 0, 0, -.1)]];
    for (let i = 0; i < 8; i++) palm.push([leaf, i % 2 ? '#6fae68' : '#4f9468', new THREE.Matrix4().multiplyMatrices(at(1.1, 10.8, 0, 1, 1, 1, 0, i * .785, 0), at(0, 0, 0, 1, 1, 1, 0, 0, 1.75 + (i % 3) * .14))]);
    const list = []; for (let i = 0; i < 90; i++) { const s = 1.5 + r() * 1.3; list.push(at(r() * 1500 + 40, 3, 500 + r() * 60, s, s, s, 0, r() * 6, (r() - .5) * .2)); }
    group.add(inst(paint(palm), toon('#ffffff', { colors: true, far: 1900 }), list));
  } else {
    const W = 1500;                                          // coast runs beside the ride, so it loops past
    for (let i = 0; i < 6; i++) put(hill(260 + r() * 110, 70 + r() * 60, 150, 40 + i, .8), toon(i % 2 ? '#c4b06a' : '#9fae68', { far: 1700, soft: .3, dabs: 22 }), i * W / 6, 0, 330 + (i % 3) * 40, W);
    for (let i = 0; i < 4; i++) put(hill(520, 170 + r() * 90, 200, 60 + i, 1), toon('#8d9c88', { far: 1500, soft: .3, dabs: 40 }), i * W / 4 + 90, 0, 640, W);
    const land = [], rock = [], aloe = [], leaf = new THREE.ConeGeometry(.16, 1.7, 4); leaf.translate(0, .85, 0);
    const plant = []; for (let i = 0; i < 11; i++) plant.push([leaf, i % 2 ? '#5f9a6c' : '#4a8060', new THREE.Matrix4().multiplyMatrices(at(0, 0, 0, 1, 1, 1, 0, i * .571 * 2, 0), at(0, 0, 0, 1, 1, 1, 0, 0, .35 + (i % 3) * .3))]);
    plant.push([new THREE.CylinderGeometry(.05, .07, 2.4, 5), '#7a6a4a', at(0, 1.6, 0)], [new THREE.ConeGeometry(.24, 1.3, 7), '#ff5a2e', at(0, 3.1, 0)]);
    for (let i = 0; i < 30; i++) land.push(at(i * 50, -4, 176 + r() * 14, 46, 12 + r() * 5, 44));
    for (let i = 0; i < 230; i++) { const s = 1.2 + r() * 3.4; rock.push(at(r() * W, r() * .8 - .5, 112 + r() * 24, s * 1.3, s * .8, s, r(), r() * 6, r())); }
    for (let i = 0; i < 150; i++) { const s = 1.6 + r() * 1.6; aloe.push(at(r() * W, 5 + r() * 2.5, 146 + r() * 22, s, s, s, 0, r() * 6, 0)); }
    const house = paint([[box, '#fff4df', at(0, 2.5, 0, 10, 5, 7)], [new THREE.ConeGeometry(1, 1, 4), '#d0603c', at(0, 6.4, 0, 9, 3.4, 7, 0, .785, 0)], [box, '#3b6f8c', at(-2, 2.6, -3.55, 2.2, 1.9, .2)], [box, '#3b6f8c', at(2, 2.6, -3.55, 2.2, 1.9, .2)]]);
    const homes = []; for (let i = 0; i < 22; i++) { const s = .9 + r() * .8; homes.push(at(r() * W, 7, 190 + r() * 34, s, s, s, 0, r() * .8 - .4, 0)); }
    for (const [g, m, l] of [[new THREE.IcosahedronGeometry(1, 2), toon('#b9b06c', { far: 1500, soft: .3, dabs: 9 }), land], [ball, toon('#94857a', { far: 1500, soft: .25, dabs: 3 }), rock], [paint(plant), toon('#ffffff', { colors: true, far: 1500 }), aloe], [house, toon('#ffffff', { colors: true, far: 1500 }), homes]])
      for (const o of [0, 1]) { const m2 = inst(g, m, l); group.add(m2); scroll.push({ m: m2, x: o * W, wrap: W * 2 }); }
  }

  // Boat and friends watching from the channel
  const hullG = new THREE.CylinderGeometry(1, .55, 1, 12); const craft = [[hullG, '#ffffff', at(0, .5, 0, 4.4, 1.3, 1.5)], [hullG, '#c9634c', at(0, 1.05, 0, 4.5, .28, 1.56)], [box, '#ffffff', at(-.6, 2, 0, 2.4, 1.5, 1.7)], [box, '#2b6d92', at(-.6, 2.2, 0, 2.5, .6, 1.6)], [box, '#e8c878', at(-.7, 3.1, 0, 3.4, .16, 2.3)], [cyl, '#c9d6dd', at(-2.1, 3.6, 0, .05, 3, .05)]];
  for (const [x, z, c] of [[2, .5, '#ff8a3c'], [2.7, -.3, '#3a6fd0'], [1.3, -.5, '#38b46a']]) craft.push([ball, c, at(x, 1.75, z, .32, .5, .3)], [ball, '#c98254', at(x, 2.45, z, .22, .25, .22)]);
  const boat = new THREE.Mesh(paint(craft), toon('#ffffff', { colors: true, rim: .4 })); boat.frustumCulled = false; group.add(boat);
  const sitter = c => paint([[ball, c, at(0, .45, 0, .2, .36, .16)], [ball, '#c98254', at(0, .95, 0, .15, .18, .16)], [ball, '#fff8e6', at(0, .02, 0, 1.0, .07, .25)], [ball, '#c98254', at(0, .4, .24, .06, .28, .06)], [ball, '#c98254', at(0, .4, -.24, .06, .28, .06)]]);
  const crowd = ['#ffd23e', '#ff5b45', '#7a5cc0', '#2f9a6c'].map((c, i) => { const m = new THREE.Mesh(sitter(c), toon('#ffffff', { colors: true, rim: .5 })); m.frustumCulled = false; group.add(m); return { m, x: 60 + i * 78, z: 27 + (i % 2) * 7, i }; });
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .25, 0, 0, -.25, 1.6, .1, -.1], 3)); wing.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  const gulls = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(), mat = toon('#ffffff', { side: THREE.DoubleSide }); const a = new THREE.Mesh(wing, mat), b = new THREE.Mesh(wing, mat); a.rotation.y = -Math.PI / 2; g.add(a, b); group.add(g); return { g, a, b, i }; });

  return {
    group, look: L,
    dispose() { group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); },
    update(wave, t, cam) {
      for (const s of scroll) { const w = s.wrap; s.m.position.x = ((s.x - wave.broke) % w + w * 1.5) % w - w * .5; }
      if (ground === 'peaks') group.position.x = 0;
      clouds.rotation.y = -t * .0012;
      const bx = wave.end * .75 - wave.broke; boat.position.set(((bx + 90) % 420 + 420) % 420 - 90 + 25, .1 + Math.sin(t * 1.3) * .22, 44); boat.rotation.set(Math.sin(t) * .06, .5, Math.sin(t * 1.3 + 1) * .05);
      for (const c of crowd) { c.m.position.set(((c.x - wave.broke) % 320 + 320) % 320 - 60, .05 + Math.sin(t * 1.6 + c.i) * .15, c.z); c.m.rotation.y = 1.9 + c.i; }
      for (const k of gulls) { const a = t * .16 + k.i * 1.1; k.g.position.set(55 + Math.cos(a) * (26 + k.i * 6), 17 + k.i * 2 + Math.sin(a * 2) * 2, 12 + Math.sin(a) * 34); const f = Math.sin(t * 5 + k.i * 2) * .4; k.g.rotation.y = -a; k.a.rotation.set(0, -Math.PI / 2, 0); k.a.rotation.x = 0; k.b.rotation.y = Math.PI / 2; k.a.position.y = k.b.position.y = f * .15; k.a.rotation.z = f; k.b.rotation.z = f; k.g.scale.setScalar(.9); }
    },
  };
}
