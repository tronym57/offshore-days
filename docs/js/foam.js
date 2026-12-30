// Whitewater and spray: round cel-shaded puffs, recycled from a fixed pool.
import * as THREE from 'three';
import { toon } from './toon.js';
import { T } from './tune.js';
import { clamp, smooth, lerp, lipAt, lipReach, face } from './wave.js';

export function makeFoam(nPuff, nDrop, shade) {
  const mat = toon('#ffffff', { rim: 0, soft: .55, far: 1500 });
  mat.uniforms.uSun = { value: new THREE.Vector3(-.22, .95, .2).normalize() };
  mat.uniforms.uShadow = { value: new THREE.Color(shade) };
  // One clump of foam: a ball with smaller balls growing out of it, so no puff reads as a single bubble
  const clump = new THREE.IcosahedronGeometry(1, 3); { const P = clump.attributes.position, v = new THREE.Vector3(), B = Array.from({ length: 7 }, (_, i) => { const y = 1 - 2 * (i + .5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.4; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(.55 + .12 * Math.sin(i * 5.3)); });
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let far = .5; for (const b of B) { const d = v.dot(b), h = d * d - b.lengthSq() + .27; if (h > 0) far = Math.max(far, d + Math.sqrt(h)); } v.multiplyScalar(far); P.setXYZ(i, v.x, v.y, v.z); } clump.computeVertexNormals();
    const N = clump.attributes.normal, by = new Map(), key = i => `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`; for (let i = 0; i < P.count; i++) { const k = key(i), a = by.get(k) || by.set(k, new THREE.Vector3()).get(k); a.x += N.getX(i); a.y += N.getY(i); a.z += N.getZ(i); } for (let i = 0; i < P.count; i++) { v.copy(by.get(key(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z); } }      // round, not faceted
  const puffs = new THREE.InstancedMesh(clump, mat, nPuff);
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, nDrop);
  // The tumbling front of the whitewater: clumps that stay with their own stretch of water, go over the top, roll down the front and start again
  const nRoll = nPuff > 200 ? 220 : 140, ROWS = 4, CELL = .28, rolls = new THREE.InstancedMesh(clump, mat, nRoll);
  puffs.frustumCulled = drops.frustumCulled = rolls.frustumCulled = false; puffs.add(rolls); let time = 0;
  const h01 = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const mk = n => Array.from({ length: n }, () => ({ life: 0, max: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, r: 0 }));
  const A = mk(nPuff), B = mk(nDrop); let ia = 0, ib = 0, due = 0, armed = false, spit = 0;
  const m = new THREE.Matrix4(), turn = new THREE.Quaternion(), AX = Array.from({ length: 16 }, (_, i) => new THREE.Vector3(Math.sin(i * 1.7), Math.cos(i * 2.9), Math.sin(i * 4.1 + 1)).normalize()), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3();
  const R = Math.random;
  const puff = (x, y, z, r, vx, vy, vz, life) => { ia = (ia + 1) % nPuff; Object.assign(A[ia], { x, y, z, r, vx, vy, vz, life, max: life }); };
  const drop = (x, y, z, r, vx, vy, vz, life) => { ib = (ib + 1) % nDrop; Object.assign(B[ib], { x, y, z, r, vx, vy, vz, life, max: life }); };
  return {
    puffs, drops, mat, puff, drop,
    clear() { armed = false; spit = 0; for (const a of [...A, ...B]) { a.life = 0; } },
    // s-frame: things at rest in the world slide back at the peel speed
    update(wave, dt, cam, inside) {
      const H = wave.H, peel = wave.peel, far = wave.far / H, two = wave.twin && far < 30; let side = false;      // side: at the second peak, whose foam runs the other way
      const XS = q => { if (two) q = Math.min(q, far / 2); return side ? far * H - q * H : wave.xs(q); }, hol = q => wave.hollowS(XS(q)), big = q => wave.size(wave.broke + XS(q));
      // Spit: as a tube pinches shut the trapped air blows out of the open end as mist
      const tube = hol(-2.2); if (tube > .7) armed = true; else if (armed && tube < .55) { armed = false; spit = .5; }
      if (spit > 0) { spit -= dt; for (let k = dt * 150; k > R(); k--) { const v = 9 + R() * 9; drop((-1.6 + R()) * H, (.25 + R() * .4) * H, (.75 + R() * .5) * H, .02 + R() * .04, peel + v, .5 + R() * 2.5, 1 + R() * 3, .4 + R() * .5); if (R() < .16) puff((-1.4 + R() * .6) * H, (.25 + R() * .35) * H, (.8 + R() * .4) * H, (.05 + R() * .09) * H, peel + v * .7, .6 + R(), 1.5 + R(), .35 + R() * .4); } }
      due += dt * nPuff / 1.05;
      while (due > 1) {
        due--; side = two && R() < .5;
        const k = R(), sn = -Math.pow(k, 1.6) * 13 - .15, h = hol(sn), size = big(sn);
        if (R() < h * smooth(-5.4, -4.6, sn)) {                                       // tube: explosion where the lip lands
          const s2 = lerp(-1.75, -5, R()), a = lipReach(s2, h); if (a < .8) continue;
          const t = lipAt(s2, 1, h); const up = R(); puff(XS(s2), .1, (t[0] + .22 + R() * .4) * H, (.08 + R() * .15) * H * (1.15 - up * .5), -1, 1.4 + up * up * 3.1 * Math.sqrt(H), 2 + R() * 3.4, .5 + R() * .6);      // the splash-up: the landing lip throws a second jet about two thirds as high
        } else if (h < .6 && R() < .42) {                                              // the soft lip lands on the face and kicks foam back up
          const s2 = -.9 - R() * 1.7, t = lipAt(s2, 1, h), up = R(); puff(XS(s2), (t[1] - .16 - R() * .12) * H * size, (t[0] + .05 + R() * .2) * H, (.05 + R() * .09) * H, -.5 + R(), .6 + up * up * 3.4, 1.6 + R() * 2.4, .35 + R() * .45);
        } else if (sn < lerp(-1.7, -4.6, h)) {                                         // rolling whitewater: spray off the top, and the toe that runs out over the flat
          const toe = R() < .5, u = toe ? R() * .12 : .72 + R() * .28, f = face(sn, u, h), g = smooth(-13, -6, sn) * .6 + .4, r = (.05 + R() * R() * .10) * H * g;
          if (toe) puff(XS(sn), f[1] * H * size - r * .3, f[0] * H + .1, r, R() * 2 - 1, .5 + R() * 1.4 * g, 2.4 + R() * 2.5, .35 + R() * .6);
          else drop(XS(sn), f[1] * H * size, f[0] * H, .02 + R() * .05 * g, R() * 3 - 1, 2 + R() * 3.4 * g, R() * 2.4, .35 + R() * .5);
        }
      }
      // The falling edge of the sheet tears into drops: the air holds them back while the sheet runs on (Thurey et al. 2007)
      const hang = Math.sqrt(2 * H / 9.81);
      for (let k = dt * 130 * T.drops; k > R(); k--) {
        side = two && R() < .5; const sn = -.35 - R() * 4, h = hol(sn); if (R() > h * lipReach(sn, h)) continue;
        const e = 1 - R() * R() * .35, t = lipAt(sn, e, h), fell = e * lipReach(sn, h) * hang;
        drop(XS(sn), t[1] * H * big(sn) + .05, t[0] * H + .12, .018 + R() * R() * .06, R() - .5, -9 * fell * (.45 + R() * .4) + R() * 1.2, 1.6 * H / hang * (.5 + R() * .4), .3 + R() * .4);
      }
      for (let k = dt * 40 * T.wind; k > R(); k--) {                                                             // wind blowing off the lip
        side = two && R() < .5; const sn = R() * -1.7 + .5, h = hol(sn), t = lipAt(sn, 0, h);
        drop(XS(sn), (t[1] + .06) * H * big(sn), t[0] * H, .02 + R() * .035, 0, 1.5 + R() * 1.5, -3 - R() * 3, .6 + R() * .5);
      }
      // A fast section shows itself: the lip ahead starts to feather and crumble before the break gets there
      for (let k = dt * 70; k > R(); k--) { const x = (.6 + R() * 7) * H, sn = wave.sn(x); if (wave.pace(wave.broke + x) < 1.15 && !(wave.up > .25 && sn > -.3 && sn < 1.4)) continue; const h = wave.hollowS(x), t = lipAt(sn, 0, h), y = t[1] * H * wave.size(wave.broke + x); if (R() < .45) puff(x, y - .05, t[0] * H + .12, (.03 + R() * .05) * H, R() - .5, .7 + R() * 1.2, .8 + R(), .35 + R() * .35); else drop(x, y + .05, t[0] * H, .02 + R() * .04, 0, 1.5 + R() * 2, R() * 2 - 1, .4 + R() * .4); }
      side = false; time += dt; { const step = CELL * H, per = Math.floor(nRoll / ROWS), first = Math.floor((wave.broke + Math.min(XS(-1.2), 7 * H)) / step), other = Math.floor((wave.broke + (far + 1.2) * H) / step), twin = two && far < 14;      // cells are fixed to the reef, so the foam does not slide along with the break
        for (let c = 0, i = 0; c < per; c++) for (let w = 0; w < ROWS; w++, i++) {
          const half = twin && c & 1, id = half ? other + (c >> 1) : first - (twin ? c >> 1 : c), key = id * 7 + w * 3.1, x = (id + h01(key) * .8) * step - wave.broke, sn = wave.sn(x), h = clamp(wave.hollowS(x)), size = wave.size(wave.broke + x), live = lerp(smooth(-1.3, -3, sn), smooth(-4.1, -5.4, sn), h) * smooth(CELL * per, CELL * per - 3.6, c * CELL) * smooth(.12, .5, size);
          if (live < .03) { sc.setScalar(0); p.set(0, -50, 0); q.identity(); }
          else { const f = (time * (.62 + h01(key + 5) * .3) + h01(key + 9)) % 1, u = lerp(.92, -.02, Math.pow(f, .85)), at = face(sn, u, h), r = H * (.085 + h01(key + 2) * .10) * Math.sqrt(size) * live * Math.min(1, Math.sin(Math.PI * Math.min(1, f * 1.06)) * 1.7 + .02);
            p.set(x, Math.max(at[1] * H * size + r * .05, r * .3), at[0] * H + r * .15); const near = smooth(1.8 + r, 5 + r, p.distanceTo(cam)); sc.set(r * 1.25, r * .92, r).multiplyScalar(near); q.setFromAxisAngle(X, f * 5 + h01(key + 4) * 6); turn.setFromAxisAngle(AX[i & 15], h01(key + 7) * 6); q.multiply(turn); }
          rolls.setMatrixAt(i, m.compose(p, q, sc));
        } rolls.instanceMatrix.needsUpdate = true; }
      const put = (list, mesh, g, stretch) => {
        list.forEach((a, i) => {
          a.life -= dt;
          if (a.life <= 0) { sc.setScalar(0); q.identity(); p.set(0, -50, 0); }
          else {
            a.vy -= g * dt; a.x += (a.vx - peel) * dt; a.y += a.vy * dt; a.z += (a.vz - (stretch ? 0 : 2)) * dt;
            if (!stretch && a.y < 0) { a.y = 0; a.vy *= -.2; }
            const t = 1 - a.life / a.max; let r = a.r * Math.min(1, t * 7 + .25) * Math.min(1, (1 - t) * 2.4);
            p.set(a.x, a.y, a.z); if (inside && !stretch) r *= .4; r *= smooth(stretch ? 1.2 : 2.4 + a.r, stretch ? 5 : 6 + a.r, p.distanceTo(cam));
            if (stretch) { d.set(a.vx, a.vy, a.vz); const v = d.length(); q.setFromUnitVectors(X, d.normalize()); sc.set(r * (1 + v * .09), r, r); }
            else { q.setFromAxisAngle(AX[i & 15], i * 1.3 + a.life * 1.6); sc.setScalar(r); }
          }
          mesh.setMatrixAt(i, m.compose(p, q, sc));
        });
        mesh.instanceMatrix.needsUpdate = true;
      };
      put(A, puffs, 6, false); put(B, drops, 9, true);
    },
    burst(x, y, z, n, big) {
      for (let i = 0; i < n; i++) puff(x + R() * 2 - 1, y + R(), z + R() * 2 - 1, (.25 + R() * .5) * big, R() * 6 - 1, 2 + R() * 5, R() * 5, .5 + R() * .7);
      for (let i = 0; i < n * 2; i++) drop(x, y + .4, z, .04 + R() * .07, 6 + R() * 8 - 4, 3 + R() * 6, R() * 8 - 2, .6 + R() * .6);
    },
  };
}
