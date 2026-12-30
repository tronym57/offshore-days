// The sea: one mesh from horizon to horizon, morphed between a crumbling and a tubing wave.
import * as THREE from 'three';
import { buildTables, shapeNow, clamp, celerity, flowUp } from './wave.js';
import { env, col } from './toon.js';
import { T } from './tune.js';

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 7.13); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
// distance to the nearest cell border: the lacy net that foam leaves on water
float lace(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = vec2(hash(i+g), hash(i+g+71.7));
    vec2 r = g + o - f; float d = dot(r,r); if (d<a){ b=a; a=d; } else if (d<b) b=d; }
  return sqrt(b) - sqrt(a); }
// Billows, as drawn in ink: round lumps that overlap, each lit on top with a crescent of shade underneath. 0 shade, 1 light
float billow(vec2 p, float aa){ vec2 i = floor(p), f = fract(p); float best = -1., lit = 0.;
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = vec2(hash(i+g+13.1), hash(i+g+47.9)); vec2 r = f - g - o; float R = .62 + .30 * hash(i+g+5.3), order = hash(i+g+91.7) + 1.;
    if (dot(r,r) < R*R && order > best) { best = order; vec2 q = r - vec2(-.07, .17); lit = 1. - smoothstep(R*.62 - aa, R*1.12 + aa, length(q)); } }
  return lit; }
`;
const VERT = `
${NOISE}
uniform float uTime;
attribute vec3 aB, aNB; attribute vec3 aInfo; attribute vec4 aArc;
uniform sampler2D uCols; uniform float uH, uBroke, uDir;
varying vec3 vP, vN; varying float vBand, vS, vArc, vTau, vHol;
void main(){
  vec2 c = texelFetch(uCols, ivec2(int(aInfo.x + .5), 0), 0).rg, st = texelFetch(uCols, ivec2(int(aInfo.x + .5), 0), 0).ba;
  vec3 p = mix(position, aB, c.r); p.y *= c.g; p *= uH; p.x = st.x;
  // Whitewater is a tumbling heap, not a smooth slope: lumps that rise and collapse, bigger toward the top
  float sh = mix(smoothstep(-1.1, -3.4, position.x), smoothstep(-4.0, -5.8, position.x), c.r) * smoothstep(-.05, .35, aInfo.y) * (1. - smoothstep(2.9, 3.6, aInfo.y)) * smoothstep(-60., -20., position.x);
  if (sh > .01) { float wx = p.x + uBroke; vec2 lp = vec2(wx * .55, aInfo.y * 3.4 + uTime * 1.5); float lump = vnoise(lp) * .65 + vnoise(lp * 2.1 + 9.) * .35 - .42; p.y += lump * sh * uH * .42; p.z += lump * sh * uH * .34; p.y = max(p.y, .02); }
  vN = mix(normal, aNB, c.r); vN.y /= max(c.g, .3); vN.x *= uDir / st.y;
  vBand = aInfo.y; vS = position.x; vHol = clamp(c.r, 0., 1.); vArc = mix(aArc.x, aArc.y, c.r) * uH; vTau = mix(aArc.z, aArc.w, c.r) * uH; vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FRAG = `
uniform vec3 uSun, uHaze, uCam, uDeep, uMid, uLight, uGlowW, uLagoon, uSky, uFoamShade, uRider, uSunCol, uLit; uniform float uRain;
uniform float uMeet; uniform vec3 uFwd, uUp; uniform float uPush, uFlow, uRipOn, uChop; uniform sampler2D uRip; uniform vec4 uRipAt;
uniform float uLand, uCel, uTime, uLines, uGlint, uH, uAim; uniform vec3 uAimP; uniform float uBroke, uShadowR;
varying vec3 vP, vN; varying float vBand, vS, vArc, vTau, vHol;
${NOISE}
float wash(float e, float x){ float w = max(.085, fwidth(x) * 1.6); return smoothstep(e - w, e + w, x); }      // where two pools of paint meet and bleed
float cut(float e, float x){ float w = max(fwidth(x), .004); return smoothstep(e - w, e + w, x); }
void main(){
  if (vS > uMeet + .03) discard;      // the other peak's side of the wall
  vec3 V = uCam - vP; float dist = length(V); V /= dist;
  vec3 N = normalize(vN * vec3(smoothstep(-.2, 1.8, uMeet - vS), 1., 1.)); if (!gl_FrontFacing) N = -N;
  float x = vP.x + uBroke, a = vTau - uTime * uCel, z = vP.z / uH, hy = vP.y / uH;
  float near = 1. - smoothstep(18., 75., dist), px = length(fwidth(vP));
  bool wall = vBand > 0. && vBand < 2.; bool top = vBand >= 2. && vBand < 3.;
  float onWall = smoothstep(-.08, .12, vBand) * (1. - step(2., vBand));

  float big = vnoise(vec2(x * .11, a * .07)), mid = vnoise(vec2(x * .55 + big * 2., a * .17));
  float fine = mix(vnoise(vec2(x * 1.9 + mid * 1.5, a * .42 + 9.)), .5, smoothstep(14., 48., dist) * .85);

  // Wind waves: four trains running over the moving water, each at its own deep-water speed (w = sqrt(g k))
  vec2 G2 = vec2(x, a), sl = vec2(0.); float chop = 0.;
  for (int i = 0; i < 4; i++) { float fi = float(i), k = .62 * pow(1.72, fi), an = 2.1 + fi * 1.9 + sin(fi * 4.) * .5; vec2 dr = vec2(sin(an), cos(an)); float ph = dot(dr, G2) * k - sqrt(9.8 * k) * uTime + (mid + big) * 2.2, w = .5 / (1. + fi * .35); chop += sin(ph) * w; sl += dr * cos(ph) * w; }
  float calm = near * (1. - onWall * .65); N = normalize(N + vec3(sl.x, 0., sl.y) * .10 * calm * uChop); chop *= calm * uChop;

  // The water a planing board shoves aside (Thurey et al. 2007: displaced volume goes to the neighbours, up in front and
  // beside, down behind). Drawn as a bow bulge, a trough under the tail and two shoulders that spread and die away.
  vec3 rb = vP - uRider; float push = 0.;
  if (uPush > .01 && dot(rb, rb) < 64. && vBand < 1.02) {
    vec3 side = normalize(cross(uUp, uFwd)); float al = dot(rb, uFwd), ac = abs(dot(rb, side)), back = max(.55 - al, 0.), arm = .20 + back * .24, wide = .12 + back * .08;
    float ridge = exp(-pow((ac - arm) / wide, 2.)), dip = exp(-pow(ac / (arm * .75 + .05), 2.)) * smoothstep(.3, -.5, al), live = smoothstep(1.15, .5, al) * exp(-back * .30) * uPush;
    push = (ridge - dip * .8) * live; N = normalize(N + side * sign(dot(rb, side)) * (ac - arm) / wide * ridge * live * .35);
  }

  // The simulated patch around the surfer (ripple.js): its slopes tip the light, its foam goes into the net below
  float rip = 0., churn = 0.;
  if (uRipOn > .01 && (vBand < 1.02 || vBand > 3.)) {
    vec2 rp = (vec2(x, a) - uRipAt.xy) / uRipAt.z + .5; float q = uRipAt.w * 1.2;
    if (rp.x > .01 && rp.x < .99 && rp.y > .01 && rp.y < .99) { vec4 t0 = textureLod(uRip, rp, 0.);
      vec2 gr = vec2(textureLod(uRip, rp + vec2(q, 0.), 0.).r - textureLod(uRip, rp - vec2(q, 0.), 0.).r, textureLod(uRip, rp + vec2(0., q), 0.).r - textureLod(uRip, rp - vec2(0., q), 0.).r) / (2. * q * uRipAt.z);
      float seen = smoothstep(46., 12., dist) * uRipOn; rip = clamp(dot(gr, vec2(-.55, .83)) * 2.2 + t0.r * 1.2, -1., 1.) * seen; churn = t0.b * smoothstep(60., 20., dist) * min(1., uRipOn); N = normalize(N - vec3(gr.x, 0., -gr.y) * .8 * seen); } }

  // Body colour in flat steps, brightest where the sun comes through the thin top of the wave
  float g = hy + (mid - .5) * .22 + (big - .5) * .12 + chop * .035 + push * .10;
  vec3 c = mix(uDeep, uMid, wash(.17, g));
  c = mix(c, uLight, mix(wash(.46, g), smoothstep(.26, .78, g), vHol)); c = mix(c, uGlowW, mix(wash(.76, g) * .9, smoothstep(.55, 1.12, g) * .72, vHol));      // a hollow wave is one sheet of water from the trough to the tip: its colour climbs without a seam
  vec3 flatC = mix(uDeep, uMid, wash(.47, big * .52 + fine * .22 + mid * .14 + .06 + chop * .10 + push * .3));
  flatC = mix(flatC, uLagoon, smoothstep(14., 110., vP.z) * .85);
  c = mix(flatC, c, vBand > 2. ? smoothstep(.25, .7, hy) : onWall);

  // Water drawn up the face
  // Brush strokes: each line swells and tapers along its length instead of running on for ever, and bends toward the curl.
  float draw = x + smoothstep(.2, 1., hy) * .9 * exp(-max(vS, 0.) * .5);
  float stroke = smoothstep(.34, .62, vnoise(vec2(draw * .7 + 17., a * .10))), mid2 = 1. - smoothstep(7., 24., dist);
  float l1 = abs(vnoise(vec2(draw * 1.15 + big * 2.4, a * .062)) - .5), w1 = mix(.012, .046, clamp(hy, 0., 1.)) * stroke * uLines;
  float l2 = abs(vnoise(vec2(draw * 3.3 + mid * 1.4 + 5., a * .11 + 20.)) - .5), w2 = .038 * smoothstep(.45, .75, vnoise(vec2(draw * 1.6 - 9., a * .16))) * uLines;
  float aa = fwidth(l1) + .001, ab = fwidth(l2) + .001;
  c = mix(c, mix(c, uLit, .34), (1. - smoothstep(w1 * .35, w1 + aa, l1)) * min(1., w1 / (aa * 1.2)) * step(.004, w1) * onWall * (1. - smoothstep(16., 46., dist)));
  c = mix(c, mix(c, uGlowW, .36), (1. - smoothstep(w2 * .35, w2 + ab, l2)) * min(1., w2 / (ab * 1.2)) * step(.004, w2) * onWall * mid2);
  float dark = vnoise(vec2(x * .8 - 40., a * .06 + 3.));
  c = mix(c, c * vec3(.8, .92, .97), wash(.66, dark) * onWall * near);

  c = mix(c, mix(c, uGlowW, .62), wash(.26, push + (fine - .5) * .22)); c = mix(c, c * vec3(.62, .80, .90), wash(.20, -push + (fine - .5) * .14));
  // Ripples in two flat tones, a lit side and a shaded one, broken up a little like a dry brush
  { float br = (fine - .5) * .10 + (mid - .5) * .06; c = mix(c, mix(c, uGlowW, .55), wash(.15, rip + br)); c = mix(c, mix(c, uLit, .5), wash(.36, rip + br)); c = mix(c, c * vec3(.68, .84, .93), wash(.15, -rip + br)); }

  // Broad strokes of the brush, following the water up the face and lying flat in front of it
  { bool up = onWall > .5; float seam = abs(onWall - .5) * 2., zf = vP.z + big * 1.5; float br = (vnoise(up ? vec2(draw * 1.9, a * .16) : vec2(x * .16, zf * .8)) - .5) * seam, br2 = (vnoise(up ? vec2(draw * 4.6, a * .34) : vec2(x * .45, zf * 2.)) - .5) * seam; float b1 = 1. - smoothstep(14., 52., dist), b2 = 1. - smoothstep(5., 20., dist); c *= 1. + br * .16 * b1 + br2 * .09 * b2; c = mix(c, mix(c, uLight, .5), smoothstep(.14, .34, br) * .35 * b1); }

  // Sky on the flats, and sun glints
  float fres = pow(1. - max(dot(N, V), 0.), 3.);
  c = mix(c, uSky, (wash(.34, fres + (fine - .5) * .3) * .20 + wash(.62, fres + (mid - .5) * .3) * .26) * (1. - onWall * .8));
  vec3 Nr = normalize(N + vec3(fine - .5, 0., mid - .5) * .55);
  float spec = max(dot(reflect(-V, Nr), uSun), 0.);
  c = mix(c, uSunCol, smoothstep(1. - .10 * uGlint, 1. - .03 * uGlint, spec) * .62 * near * step(.01, uGlint));

  // Rain: rings opening where drops land
  if (uRain > .01 && dist < 34. && !top) for (int k = 0; k < 2; k++) { vec2 rp = vec2(x, a) * (1.15 + float(k) * .6) + float(k) * 13.7, ri = floor(rp); float h1 = hash(ri), t = uTime * (.9 + h1 * .5) + h1 * 7., u = fract(t) * 1.6; ri += floor(t) * 3.1;
    float rr = length(rp - floor(rp) - .5 - (vec2(hash(ri + 3.), hash(ri + 8.)) - .5) * .5), w = .008 + fwidth(rr) * .6; c = mix(c, uSky, (1. - smoothstep(w, w * 1.8, abs(rr - .05 - u * .26))) * step(u, 1.) * (1. - u) * step(.45, hash(ri + 17.)) * uRain * .8 * smoothstep(20., 7., dist)); }

  // Inside the tube
  float in1 = smoothstep(-.1, -3.6, vS) * vHol * onWall;
  c = mix(c, c * vec3(.42, .60, .70), in1 * (1. - smoothstep(.75, 1.7, vBand) * .75));
  if (vBand > .75 && vBand < 2.) c = mix(c, uGlowW, .55 * vHol * smoothstep(0., -.8, vS) * smoothstep(-6., -1., vS) * cut(.35, fine * .5 + mid * .5));

  // --- foam ---
  float reach = mix(.54 * smoothstep(.45, -1.2, vS), pow(clamp((.3 - vS) / 2., 0., 1.), 1.5), vHol);
  // The soft wave breaks from the top down: the lip lands part way down the face and the foam avalanches on from there
  float lag = (vBand < 1. ? max(.52 - hy, 0.) * 2.6 : 0.) + (mid - .5) * .7, shut = mix(smoothstep(-.75, -2.3, vS + lag), smoothstep(-3.5, -5.0, vS + (mid - .5) * .8), vHol);
  if (vBand > 1.) shut = mix(smoothstep(-1.3, -3.2, vS), shut, vHol);
  float comb = vnoise(vec2(x * 3.1, a * .42)), rl = vArc + uTime * 3.6;
  // Foam rides up with the water until the wave is whitewater, where the front of the roller tumbles down and forward
  float puff = mix(vnoise(vec2(x * 1.3, a * .8)) * .6 + vnoise(vec2(x * 3., a * 1.9)) * .4, vnoise(vec2(x * 1.1 + mid, rl * 1.1)) * .6 + vnoise(vec2(x * 2.7, rl * 2.5)) * .4, vBand >= 0. ? smoothstep(.35, .7, shut) : 0.);
  float f = 0.;
  if (wall && vBand > 1.) f = max(f, cut(.90 - comb * .22, vBand - 1.) * step(.03, reach));              // edge of the lip
  if (top) {                                                                                              // outside of the falling lip: bright water, streaked white
    float fall = 3. - vBand, on = step(.03, reach), st = vnoise(vec2(x * 2.4 + mid, a * .20)), st2 = vnoise(vec2(x * 6., a * .45));
    c = mix(c, mix(uGlowW, uLight, wash(.45, st * .7 + st2 * .3 + fall * .15)), on * (1. - shut));
    f = max(f, cut(.62, st * .55 + st2 * .35 + pow(fall, 3.) * .55 + smoothstep(.25, 0., fall) * .12) * on);
  }
  f = max(f, cut(.40, comb * smoothstep(1.7, -.1, vS) * smoothstep(.93, 1.02, hy + (vBand>.9&&vBand<3.3 ? .08 : -1.)) * (vBand < 2. ? 1. - vHol * smoothstep(1.1, .1, vS) : 1.) ));  // feathering crest
  if (vBand > -.02 && vBand < 3.35) f = max(f, cut(.52, shut * 1.15 + (puff - .5) * .9));                 // whitewater
  float front = mix(3.3, uLand, vHol), begin = mix(-2.1, -1.55, vHol);
  // The landing sheet pushes the surface down where it hits and up all round, so rims of water stand in front of the foam
  if (vBand < .22) { float gone = max(begin + .25 - vS, 0.), d = z - front - .9 - min(2.5, gone) * .22 - (mid - .5) * .5, wave = sin(d * 8. - uTime * 2.6) * exp(-abs(d - .3) * 1.1) * smoothstep(0., .6, gone) * exp(-gone * .22);
    c = mix(c, uLight, wash(.30, wave) * .85 * near); c = mix(c, uDeep, wash(.34, -wave) * .7 * near); }
  float apron = smoothstep(front + 1.9 + min(2.5, max(0., begin - vS) * .22), front - .1, z) * smoothstep(begin, begin - 1., vS);
  apron *= mix(1., smoothstep(front - 1.5, front - .5, z + (mid - .5) * 1.1 + (fine - .5) * .5), vHol * (1. - shut)) * (1. - vHol * smoothstep(-.08, .16, vBand + (fine - .5) * .16 + (mid - .5) * .12));      // under a landing lip the foam thins out toward the wall
  if (vBand < .22) f = max(f, cut(.55, apron * .95 + (puff - .5) * .8));                                  // where the lip lands
  vec2 bend = vec2(vnoise(vec2(x * .9, a * .9)), vnoise(vec2(x * .9 + 31., a * .9))) * 1.5 + mid * .8;
  float behind = smoothstep(.4, -2., vS);
  float trail = vBand > 3. ? behind * smoothstep(-16., -1.2, z) : vBand < 0. ? smoothstep(begin, begin - 3., vS) * smoothstep(front + 9., front, z) : 0.;
  trail = max(trail, .34 * smoothstep(.66, .86, big) * (vBand < 0. || vBand > 3. ? 1. : .55));
  // Churned water keeps turning over after the wave has gone. Two copies of the foam net drift along a flow field, half a
  // cycle apart, each reset while it is invisible; noise in the phase keeps the sea from pulsing (Vlachos 2010).
  if (trail > .02 && near > .01) {
    vec2 gw = vec2(x, a), fl2 = (vec2(vnoise(gw * .33 + 3.), vnoise(gw * .33 + 57.)) - .5) * 2.6 + vec2(0., .5); float ph = uFlow * .30 + vnoise(gw * .17 + 11.) * 1.6, soft = clamp(px * .55, .004, .12);
    for (int k = 0; k < 2; k++) { float q = ph + float(k) * .5, u = fract(q), seen = 1. - abs(2. * u - 1.);
      float l = lace(gw * .5 + bend * .34 - fl2 * (u - .5) + floor(q) * vec2(.37, .61) + float(k) * 7.3), wd = .17 * trail * (.45 + fine) * sqrt(seen);
      f = max(f, (1. - smoothstep(wd - soft, wd + soft, l)) * near * step(soft * .6, wd)); }
  }
  // Old foam on the wall by the pocket: thin threads, pulled up the face and in toward the curl, faster the closer they are
  float wallFoam = smoothstep(4.5, -.5, vS) * onWall * (1. - in1 * .4) * smoothstep(.02, .25, hy);
  if (wallFoam > .02 && near > .01) {
    float curl = exp(-max(vS, 0.) * .6), ph = uFlow * .42 + big * 1.7, soft = clamp(px * .6, .004, .10), some = smoothstep(.30, .62, vnoise(vec2(x * .28 + 5., a * .13)) + wallFoam * .22);
    vec2 pull = vec2(-.9, .35) * curl;
    for (int k = 0; k < 2; k++) { float q = ph + float(k) * .5, u = fract(q), seen = 1. - abs(2. * u - 1.);
      float l = lace(vec2(x * .62, a * .22) + bend * vec2(.34, .13) - pull * (u - .5) + floor(q) * vec2(.37, .61) + float(k) * 5.1), wd = .068 * wallFoam * some * sqrt(seen) * (.35 + fine * 1.3);
      f = max(f, (1. - smoothstep(wd - soft, wd + soft, l)) * smoothstep(soft * .4, soft * 1.2, wd)); }
  }

  // Foam the board left: thick at first, then a net that opens up and breaks apart
  if (churn > .02) { float soft = clamp(px * .9, .02, .2), l = lace(vec2(x, a) * 1.35 + bend * .75), wd = churn * churn * .75; f = max(f, max((1. - smoothstep(wd - soft, wd + soft, l)) * smoothstep(.02, .10, churn), smoothstep(.62, .80, churn + (fine - .5) * .3))); }

  float fl = dot(N, uSun) * .45 + puff * .75;
  if (top) fl = mix(vnoise(vec2(x * 2.4 + mid, a * .20)) * .5 + vnoise(vec2(x * 6., a * .45)) * .55, fl, shut);      // the falling curtain is streaked, not blotched
  { float solid = max(max(shut * step(-.02, vBand) * (1. - step(3.35, vBand)), vBand < .22 ? apron : 0.), vBand > 1. && vBand < 3. ? 1. : 0.), dry = vnoise(vec2(x * 2.3 + 40., a * 1.1)) * .55 + vnoise(vec2(x * 7., a * 3.6)) * .45; f *= mix(.25 + .65 * smoothstep(.30, .62, dry), 1., smoothstep(.12, .45, solid)); }      // loose threads are dry brush: they break and fade
  float heap = max(shut * step(-.02, vBand) * (1. - step(3.35, vBand)), vBand < .22 ? apron : 0.) * smoothstep(110., 45., dist);
  vec3 foamC = mix(uFoamShade, uLit, wash(.36, fl));
  if (heap > .3 && f > .01) { vec2 bp = vec2(x + (fine - .5) * .5, vBand < 0. ? a * .8 : rl); float b1 = billow(bp * vec2(.62, .85), clamp(px * .8, .02, .3)), b2 = billow(bp * vec2(1.5, 2.) + 7., clamp(px * 2.2, .04, .4));
    // boiling foam: a height made of noise at three sizes, lit from above, so it breaks up like churned water and has no outlines
    vec2 fp = bp * vec2(.9, 1.15) + (vec2(big, mid) - .5) * 1.6, up = vec2(.10, .34); float n0 = vnoise(fp) * .55 + vnoise(fp * 2.3 + 4.) * .3 + vnoise(fp * 5.1 + 9.) * .15, n1 = vnoise(fp + up) * .55 + vnoise((fp + up) * 2.3 + 4.) * .3 + vnoise((fp + up * .6) * 5.1 + 9.) * .15;
    float lit = clamp(.62 + (n0 - n1) * 2.6 + (n0 - .5) * .7 + N.y * .16, 0., 1.), calmF = smoothstep(30., 90., dist); float st = mix(wash(.42, lit) * .55 + wash(.69, lit) * .45, .72, calmF);
    vec3 lump = mix(mix(uFoamShade, uLit, .18), uLit, st); lump = mix(lump, mix(uFoamShade, uLit, .45), (1. - b2) * .35 * (1. - b1) * smoothstep(20., 6., dist)); foamC = mix(foamC, lump, smoothstep(.3, .55, heap)); }
  foamC = mix(foamC, uFoamShade * .86, in1 * .6 * (1. - shut));      // dim only inside the barrel, not where it has come down
  c = mix(c, foamC, f);

  // Where the lesson wants you: a ring painted on the water
  float ar = length((vP - uAimP) * vec3(1., 1.2, 1.)); c = mix(c, vec3(1., .82, .24), uAim * (smoothstep(.62, .66, ar) - smoothstep(.86, .90, ar)) * .95 + uAim * (1. - smoothstep(.0, .62, ar)) * .28);

  // Rider's shadow
  float sh = length((vP - uRider) * vec3(1., 1.5, 1.)); c = mix(c, c * vec3(.55, .66, .78), (1. - smoothstep(uShadowR * .8, uShadowR, sh)) * .75);

  float haze = smoothstep(60., 900., dist);
  gl_FragColor = vec4(mix(c, uHaze, haze * haze * .55 + smoothstep(500., 1500., dist) * .45), 1.);
}`;

export function makeWater(quality) {
  let M = buildTables(quality), drawn = shapeNow(); const ns = M.S.length, nr = M.rows, count = ns * nr, made = new Map();
  const normals = pos => {                       // finite differences, skipping rows that sit on one another
    const out = new Float32Array(count * 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const get = (i, j, v) => v.fromArray(pos, (i * nr + j) * 3);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) {
      let j0 = j, j1 = j; get(i, j, C);
      do { if (j0 > 0) j0--; if (j1 < nr - 1) j1++; get(i, j0, A); get(i, j1, B); } while (A.distanceToSquared(B) < 1e-6);
      const rx = B.x - A.x, ry = B.y - A.y, rz = B.z - A.z;
      get(Math.max(0, i - 1), j, A); get(Math.min(ns - 1, i + 1), j, B); B.sub(A);
      C.set(rx, ry, rz).cross(B).normalize().negate(); C.toArray(out, (i * nr + j) * 3);
    }
    return out;
  };
  const g = new THREE.BufferGeometry(), info = new Float32Array(count * 3), idx = [], arcs = M => { const arc = new Float32Array(count * 4); for (let k = 0; k < count; k++) { arc[k * 4] = M.a.arc[k]; arc[k * 4 + 1] = M.b.arc[k]; arc[k * 4 + 2] = M.a.tau[k]; arc[k * 4 + 3] = M.b.tau[k]; } return arc; };
  for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) {
    const k = i * nr + j; info[k * 3] = i; info[k * 3 + 1] = M.band[j];
    if (i < ns - 1 && j < nr - 1) idx.push(k, k + nr, k + 1, k + 1, k + nr, k + nr + 1);
  }
  const attr = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s));
  // Each break has its own cross-sections, worked out the first time it is shown
  const wear = shape => { let t = made.get(shape); if (!t) { M = buildTables(quality); made.set(shape, t = Object.assign([['position', M.a.pos, 3], ['aB', M.b.pos, 3], ['normal', normals(M.a.pos), 3], ['aNB', normals(M.b.pos), 3], ['aArc', arcs(M), 4]].map(([n, a, s]) => [n, new THREE.BufferAttribute(a, s)]), { M })); } M = t.M; for (const [n, a] of t) g.setAttribute(n, a); drawn = shape; };
  wear(drawn); attr('aInfo', info, 3); g.setIndex(idx);
  const data = new Float32Array(ns * 4), tex = new THREE.DataTexture(data, ns, 1, THREE.RGBAFormat, THREE.FloatType);
  const U = { ...env, uCols: { value: tex }, uH: { value: 3 }, uLand: { value: 1.95 }, uBroke: { value: 0 }, uDir: { value: 1 }, uMeet: { value: 1e6 }, uRider: { value: new THREE.Vector3() }, uShadowR: { value: .9 }, uTime: { value: 20 }, uCel: { value: 8 }, uLines: { value: 1 }, uGlint: { value: 1 }, uAim: { value: 0 }, uAimP: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uPush: { value: 0 }, uFlow: { value: 0 }, uRip: { value: null }, uRipAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uRipOn: { value: 0 }, uChop: { value: 1 } };
  for (const n of ['uDeep', 'uMid', 'uLight', 'uGlowW', 'uLagoon', 'uSky', 'uFoamShade', 'uSunCol']) U[n] = { value: new THREE.Color() };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  // The second peak of a wave that closes from the other end: the same sheet, turned round, cut off where the two meet
  const data2 = new Float32Array(ns * 4), tex2 = new THREE.DataTexture(data2, ns, 1, THREE.RGBAFormat, THREE.FloatType), twin = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uCols: { value: tex2 }, uDir: { value: -1 } }, side: THREE.DoubleSide }));
  twin.frustumCulled = false; twin.visible = false; mesh.add(twin);
  return {
    mesh, U,
    // Which bit of water lies here: its place along the way the water travels (the shader's a), for a point on or behind the wall
    along(s, z, y) {
      let i = 0, j = ns - 1; while (j - i > 1) { const m = i + j >> 1; if (data[m * 4 + 2] <= s) i = m; else j = m; }
      const f = clamp((s - data[i * 4 + 2]) / Math.max(1e-4, data[j * 4 + 2] - data[i * 4 + 2])), h = data[i * 4], amp = data[i * 4 + 1], H = U.uH.value, mix = (A, B, k) => A[k] + (B[k] - A[k]) * h;
      const at = k => [(mix(M.a.pos, M.b.pos, k * 3 + 2) + (mix(M.a.pos, M.b.pos, (k + nr) * 3 + 2) - mix(M.a.pos, M.b.pos, k * 3 + 2)) * f) * H, (mix(M.a.pos, M.b.pos, k * 3 + 1) + (mix(M.a.pos, M.b.pos, (k + nr) * 3 + 1) - mix(M.a.pos, M.b.pos, k * 3 + 1)) * f) * H * amp, (mix(M.a.tau, M.b.tau, k) + (mix(M.a.tau, M.b.tau, k + nr) - mix(M.a.tau, M.b.tau, k)) * f) * H];
      let best = 1e9, tau = NaN, was = null;
      for (let r = 0; r < nr; r++) { if (M.band[r] > 1.001 && M.band[r] < 3) { was = null; continue; } const p = at(i * nr + r); if (was) { const dz = p[0] - was[0], dy = p[1] - was[1], t = clamp(((z - was[0]) * dz + (y - was[1]) * dy) / (dz * dz + dy * dy || 1)), d = (was[0] + dz * t - z) ** 2 + (was[1] + dy * t - y) ** 2; if (d < best) { best = d; tau = was[2] + (p[2] - was[2]) * t; } } was = p; }
      return tau - U.uTime.value * U.uCel.value;
    },
    palette(p) { for (const [k, v] of Object.entries(p)) if (U[k]) U[k].value.set(v); },
    update(wave, dt = 0) {
      wave.use(); if (drawn !== wave.shape) wear(wave.shape); U.uLand.value = wave.shape.tube[3][0] + wave.shape.throw;
      U.uTime.value += dt * T.flow; U.uFlow.value = U.uTime.value % 600; U.uLines.value = T.lines; U.uGlint.value = T.glints;
      U.uH.value = wave.H; U.uCel.value = celerity(wave.H); U.uBroke.value = wave.broke;
      for (let i = 0; i < ns; i++) { const s = wave.xs(M.S[i]), x = wave.broke + s; data[i * 4] = wave.hollow(x); data[i * 4 + 1] = wave.size(x); data[i * 4 + 2] = s; data[i * 4 + 3] = Math.max(1, (wave.xs(M.S[i] + .1) - wave.xs(M.S[i] - .1)) / (.2 * wave.H)); }
      tex.needsUpdate = true;
      if (twin.visible = wave.twin) { const F = wave.far; for (let i = 0; i < ns; i++) { const s = F - M.S[i] * wave.H, x = wave.broke + s; data2[i * 4] = wave.hollow(x); data2[i * 4 + 1] = wave.size(x); data2[i * 4 + 2] = s; data2[i * 4 + 3] = 1; } tex2.needsUpdate = true; }
      U.uMeet.value = twin.visible ? wave.far / 2 / wave.H : 1e6;
    },
  };
}

// The track the board leaves. Three things, as in a photo: churned white right behind the tail, two thin
// lines where the wash folds back, and a net of old foam between them that tears apart as the wave draws it up.
export function makeWake(n = 80) {
  const pos = new Float32Array(n * 9), uv = new Float32Array(n * 12), idx = [];
  for (let i = 0; i < n - 1; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(uv, 4)); g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uLit: env.uLit }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `attribute vec4 aU; varying vec4 vU; void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uLit; varying vec4 vU; ${NOISE}
      void main(){ float e = abs(vU.x), t = vU.y, d = vU.z, p = vU.w; if (t >= 1.) discard;      // across, age, distance along the track, how hard the rail was working
        float n = vnoise(vec2(vU.x * 2.6, d * 2.2)) * .6 + vnoise(vec2(vU.x * 6., d * 6.)) * .4;
        float ck = e * (1.1 + t * 2.) + t * (4.2 - p * 1.6) + n * .75, ce = 1.0 + p * .25, core = 1. - smoothstep(ce - .10, ce + .10, ck);
        float edge = (smoothstep(.70, .76, e + (n - .5) * .14) - smoothstep(.88, .94, e + (n - .5) * .14)) * step(t * 1.25 + n * .55, .86 + p * .2);
        float nw = .13 * (1. - t * 1.05) * (.5 + p * .8), net = (1. - smoothstep(nw * .5, nw * 1.4 + .01, lace(vec2(vU.x * 1.7, d * 1.5)))) * (1. - smoothstep(.78, .90, e)) * .8;
        float a = max(core, max(edge, net)); if (a < .02) discard;
        gl_FragColor = vec4(uLit * mix(vec3(1.), vec3(.80, .91, .95), max(smoothstep(.5, .72, n) * core, (1. - core) * .45)), a * .92 * (1. - t * .35)); }`,
  }));
  mesh.frustumCulled = false; let pts = [], clock = 0, run = 0;
  return {
    mesh, clear() { pts = []; },
    update(ride, dt) {
      const w = ride.wave, on = ride.state === 'ride' || ride.state === 'popup' || ride.state === 'float', life = 2.7 * T.trail;
      const x = w.broke + ride.s - Math.cos(ride.head) * .72;
      const u = clamp(ride.u - Math.sin(ride.head) * .72 / Math.max(ride.metric, w.H * .8), -1.4, 1), was = pts[0];
      if (on && (!was || (clock += dt) > .034)) {
        clock = 0; run += ride.v * .034; const p = { x, u, p: clamp(Math.abs(ride.turn) * ride.v / 26), t: 0, d: run };
        if (was && (was.cut || Math.hypot(x - was.x, (u - was.u) * w.H * 1.6) > 1.8)) { was.cut = true; pts.unshift({ ...p, cut: true }); }      // the board was in the air, or leapt: no line across the gap
        pts.unshift(p);
      }
      else if (on && pts.length) { if (Math.hypot(x - was.x, (u - was.u) * w.H * 1.6) < 1.8) { was.x = x; was.u = u; } }
      if (!on && pts.length) pts[0].cut = true;
      if (pts.length > n) pts.length = n;
      for (const p of pts) { p.t += dt; if (p.u < 1) p.u += dt * T.flow * flowUp(p.y || 0, w.H) * .8 / (p.u < 0 ? w.H * 3 : w.H * 1.9); else p.t += dt * 1.5; }      // carried up the face by the same water, gone over the top
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[i + 1], b = i * 9, c = i * 12;
        if (!p || !q || life < .05) { for (let k = 0; k < 9; k++) pos[b + k] = b ? pos[b - 9 + k] : 0; for (let k = 0; k < 3; k++) uv[c + k * 4 + 1] = 1; continue; }
        const s = p.x - w.broke, t = Math.min(1, p.t / life + (p.cut || p.gone ? 1 : 0)), wide = (.10 + .10 * p.p + (.62 + .5 * p.p) * (1 - Math.exp(-p.t * 1.5))) * T.trailWide;
        const dx = p.x - q.x, du = (p.u - q.u) * w.H * 1.6, l = Math.hypot(dx, du) || 1, ox = -du / l * wide, ou = dx / l * wide / (w.H * 1.6);
        for (let k = 0; k < 3; k++) { const m = 1 - k, r = ride.point(s + ox * m, clamp(p.u + ou * m, -1.4, 1)); if (k === 1) p.y = r[1]; pos[b + k * 3] = s + ox * m; pos[b + k * 3 + 1] = r[1] + .04; pos[b + k * 3 + 2] = r[0] + .05; uv.set([m, t, p.d, p.p], c + k * 4); }
      }
      g.attributes.position.needsUpdate = g.attributes.aU.needsUpdate = true;
    },
  };
}
