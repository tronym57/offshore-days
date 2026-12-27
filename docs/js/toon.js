// Cel-shading shared by everything that is not water. Colours are plain sRGB, no tone mapping.
import * as THREE from 'three';

export const env = {
  uSun: { value: new THREE.Vector3(.45, .62, -.55).normalize() },
  uHaze: { value: new THREE.Color() }, uShadow: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLit: { value: new THREE.Color('#ffffff') }, uRain: { value: 0 },      // uLit: the colour of the light
};
export const col = hex => new THREE.Color(hex);

const VERT = `
#ifdef HULL
uniform float uHull;
#endif
varying vec3 vN, vW, vC, vO; varying float vA;
#ifdef SKIN
attribute vec4 aBone, aWt; attribute vec4 aT; uniform vec4 uQ[26], uD[26]; uniform float uS, uPuff; varying vec3 vR; varying vec4 vT;
#endif
#ifdef HEAD
varying vec3 vU; attribute float aRim;
#endif
void main(){
  #ifdef HEAD
  vU = vec3(uv, aRim);
  #endif
  vC = vec3(1.);
  #ifdef USE_COLOR
  vC *= color;
  #endif
  vec3 p = position, n = normal;
  #ifdef SKIN
  // Dual quaternions: joints keep their volume and wrists do not pinch when they twist
  vR = p; vT = aT; p = (p + n * aT.w * uPuff) * uS;
  vec4 q0 = uQ[int(aBone.x + .5)], qr = q0 * aWt.x, qd = uD[int(aBone.x + .5)] * aWt.x;
  for (int k = 1; k < 4; k++) { int b = int(aBone[k] + .5); float w = aWt[k] * (dot(uQ[b], q0) < 0. ? -1. : 1.); qr += uQ[b] * w; qd += uD[b] * w; }
  float ql = 1. / length(qr); qr *= ql; qd *= ql;
  p += 2. * cross(qr.xyz, cross(qr.xyz, p) + qr.w * p) + 2. * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz));
  n += 2. * cross(qr.xyz, cross(qr.xyz, n) + qr.w * n);
  #endif
  #ifdef HULL
  p += normalize(n) * uHull;
  #endif
  vec4 q = vec4(p, 1.);
  #ifdef USE_INSTANCING
  q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
  vec4 w = modelMatrix * q; vW = w.xyz; vO = w.xyz - modelMatrix[3].xyz; vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform vec3 uSun, uHaze, uShadow, uGlow, uCam, uColor, uLit; uniform float uFar, uRim, uSoft, uSpec;
varying vec3 vN, vW, vC, vO;
#ifdef DABS
// Land is laid in like gouache: big patches of light and shade, then small dabs of the brush over them
uniform float uDab;
float dh(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 7.13); }
float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(dh(i), dh(i+vec2(1,0)), f.x), mix(dh(i+vec2(0,1)), dh(i+vec2(1,1)), f.x), f.y); }
#endif
#ifdef SKIN
varying vec3 vR; varying vec4 vT; uniform vec3 cSkin, cTop, cYoke, cShort, cTrim, cHair, cLip, cBrow, uEye, uMouth; uniform vec3 cPat; uniform vec4 uCut; uniform float uPat, uNeck, uYoke, uHairZ, uFem, uPart, uFade; uniform vec4 uFace; float faceIn = 0., bare = 0.;
#ifdef HEAD
uniform sampler2D uSkin; varying vec3 vU;
#endif
    // uCut: sleeve, hem, waist, eye radius
// Printed cloth: 1 stripes, 2 flowers, 3 a sash
vec3 cloth(vec3 c){
  if (uPat < .5) return c;
  if (uPat < 1.5) return fract(vR.y * 9.5) < .34 ? cPat : c;
  if (uPat > 2.5) return abs(vR.y - uCut.z - .22 - vR.x * .75) < .042 || (vR.y < uCut.z && abs(vR.y - uCut.z + .20 - abs(vR.x) * .9) < .022) ? cPat : c;
  vec2 p = vec2(atan(vR.x, vR.z - .01) * .17, vR.y) * 8.5; float row = floor(p.y); p.x += mod(row, 2.) * .5; vec2 id = vec2(floor(p.x), row), q = fract(p) - .5;
  float r = length(q), a = atan(q.y, q.x) + id.x * 1.9 + row * 2.7; return r < .07 ? c : r < .25 + .13 * cos(a * 5.) ? cPat : c;
}
vec3 dress(){
  #if SKIN == 1
    if (vT.x > -.5 || vT.y > uCut.y || vR.y > uCut.z) discard;
    return vT.y > uCut.y - .07 ? cTrim : cloth(cShort);
  #elif SKIN == 2
    float ax = abs(vR.x); if (vT.z < .0010 * (sin(vR.x * 160.) + sin(vR.x * 93. + 1.)) + (vR.z > uHairZ + .02 ? max(0., uPart - ax * ax * 11.) : 0.)) discard;      // a soft, uneven hairline
    float st = sin(vR.x * 190. + sin(vR.z * 34.) * 2.2) + sin(vR.x * 87. + vR.z * 22. + vR.y * 18.);      // combed front to back
    return mix(cHair * (st > 1.25 ? .78 : 1.), cSkin, uFade * (1. - smoothstep(.0, .055, vT.z)));
  #else
    vec3 c = cSkin; float neck = uNeck - max(vR.z - .02, 0.) * .55;
    if (vT.x > -.5) { if (vT.x < uCut.x) c = vT.x < uYoke * .5 ? cYoke : uPat == 1. ? (fract(vT.x * 5.) < .3 ? cPat : cTop) : cTop; }
    else if (vR.y < neck) { if (vR.y > uCut.z) c = vR.y > neck - uYoke * .19 ? cYoke : cloth(cTop); else if (vT.y < uCut.y) c = uCut.y > 1. || uYoke > .5 ? cShort : cloth(cShort); }
    #ifdef REAL
    bare = distance(c, cSkin) < .002 ? 1. : 0.;
    #ifdef HEAD
    if (bare > .5) { if (vU.x > .9995) { c = vec3(.42, .13, .12) * smoothstep(-.075, .0, vR.z - uEye.z + .01); bare = 0.; } else { vec3 sk = texture2D(uSkin, vU.xy).rgb; sk = mix(sk, cHair * .9, smoothstep(-.004, .030, vT.z) * .80); c = mix(cSkin, sk, smoothstep(0., .95, vU.z)); } }
    #endif
    return c;
    #endif
    if (vR.y > neck && vR.z > uEye.z - .045) {
      faceIn = smoothstep(uEye.z - .045, uEye.z - .02, vR.z);
    }
    return c;
  #endif
}
#endif
void main(){
  vec3 c = uColor * vC, v = uCam - vW; float d = length(v);
  #ifdef SKIN
  #ifdef HEAD
  if (!gl_FrontFacing) { gl_FragColor = vec4(.13, .045, .045, 1.); return; }      // looking into the mouth
  #endif
  vec3 dr = dress();
  #ifndef HULL
  c = dr;
  #endif
  #endif
  #ifndef HULL
  c *= uLit;
  #endif
  #ifdef HULL
  #ifdef SKIN
  #if SKIN == 0
  #endif
  #endif
  #ifdef SKIN
  #if SKIN == 0
  { float ix = abs(vR.x), iy = vR.y - uEye.y, my = uMouth.y - uEye.y; if (vR.z > uEye.z - .045 && ix < .052 && iy < .034 && iy > my - .030 && abs(dot(normalize(vN), v / d)) > .30) discard; }      // no ink inside the face: features are drawn, not outlined
  #endif
  c = mix(uColor, dr * uLit * vec3(.40, .36, .40), .72);      // the line takes the colour of what it goes round
  #endif
  gl_FragColor = vec4(mix(c, uHaze, smoothstep(uFar*.1, uFar, d)), 1.); return;
  #endif
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  #ifdef DABS
  vec2 dp = vec2(vO.x + vO.z * .35, vO.y * 1.5 + vO.z * .5) / uDab; float patch0 = dn(dp * .45), dab = dn(dp * vec2(2.2, 3.4) + patch0 * 3.), tuft = dn(dp * vec2(6., 8.));
  c = mix(c, c * vec3(.70, .80, .90), smoothstep(.45, .75, patch0) * .55); c = mix(c, c * vec3(1.22, 1.16, .92) + .03, smoothstep(.52, .66, dab) * .55); c = mix(c, c * vec3(.74, .84, .88), smoothstep(.60, .72, tuft) * .5);
  n = normalize(n + vec3(dab - .5, tuft - .5, patch0 - .5) * .55);
  #endif
  float l = dot(n, uSun), lit = smoothstep(-uSoft, uSoft, l - .04);
  vec3 o = mix(c * uShadow, c, lit);
  #ifdef SKIN
  float SHINE = 1. - faceIn;
  #else
  float SHINE = 1.;
  #endif
  if (uSpec > 0.) {                                             // wet skin and neoprene: one quiet highlight
    
    vec3 hv = normalize(uSun + v / d); float s = max(dot(n, hv), 0.);
    o = mix(o, mix(c, uLit, .62), smoothstep(.93, .985, s) * .38 * uSpec * lit * SHINE);
  }
  #ifdef REAL
  if (bare > .5) {      // skin: light wraps round it, warms where it turns away, and leaves a soft wet sheen
    float lw = smoothstep(-.16, .24, l); o = mix(c * mix(uShadow, vec3(1.), .28) * vec3(1.08, .98, .93), c, lw) + c * vec3(.05, .005, .0) * exp(-pow((l - .03) / .14, 2.)); vec3 hv = normalize(uSun + v / d); o = mix(o, mix(c, uLit, .45), smoothstep(.93, .995, max(dot(n, hv), 0.)) * .16 * lw);
    float e = 1. - max(0., dot(n, v / d)); o = mix(o, mix(c, uGlow, .6), .35 * smoothstep(.62, .82, e) * smoothstep(-.3, .2, l)); gl_FragColor = vec4(mix(o, uHaze, smoothstep(uFar * .08, uFar, d) * .92), 1.); return;
  }
  #endif
  float rim = 1. - max(0., dot(n, v / d));
  o = mix(o, mix(c, uGlow, .75), uRim * .55 * smoothstep(.58, .84, rim) * smoothstep(-.3, .2, l) * (.35 + .65 * SHINE));
  gl_FragColor = vec4(mix(o, uHaze, smoothstep(uFar * .08, uFar, d) * .92), 1.);
}`;

export function toon(hex = '#ffffff', { far = 1600, rim = 0, spec = 0, soft = .09, colors = false, dabs = 0, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, vertexColors: colors, side, ...(dabs ? { defines: { DABS: 1 } } : {}),
    uniforms: { ...env, uDab: { value: dabs || 1 }, uColor: { value: col(hex) }, uFar: { value: far }, uRim: { value: rim }, uSpec: { value: spec }, uSoft: { value: soft } },
  });
}
export function hull(width = .012, hex = '#4a5a60') {
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, defines: { HULL: 1 },
    uniforms: { ...env, uColor: { value: col(hex) }, uHull: { value: width }, uFar: { value: 1600 }, uRim: { value: 0 }, uSpec: { value: 0 }, uSoft: { value: .03 } },
  });
}

// Join geometries, painting each one a flat colour. parts: [geometry, hex, matrix?]
export function paint(parts) {
  const P = [], N = [], C = [];
  for (const [g0, hex, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m);
    const c = col(hex); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
export const at = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
