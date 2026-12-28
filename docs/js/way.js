// The way out when a wave closes: arrows on the water from the surfer toward the beach, through the gap under the falling lip.
import * as THREE from 'three';
const N = 4;
export function makeWay() {
  const pos = new Float32Array(N * 6 * 2 * 3), geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3); geo.setAttribute('position', at); const idx = [];
  for (let i = 0; i < N * 2; i++) { const o = i * 6; idx.push(o, o + 1, o + 4, o, o + 4, o + 3, o + 1, o + 2, o + 5, o + 1, o + 5, o + 4); } geo.setIndex(idx);
  const col = new Float32Array(pos.length); for (let i = 0; i < N * 12; i++) { const c = Math.floor(i / 6) % 2 ? [.937, .812, .49] : [.133, .212, .239]; col.set(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));      // a dark edge under each yellow arrow
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false;
  const P = [], put = (o, p, f, r, a, b) => { pos[o * 3] = p.x + f.x * a + r.x * b; pos[o * 3 + 1] = p.y + f.y * a + r.y * b; pos[o * 3 + 2] = p.z + f.z * a + r.z * b; };
  const f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return { mesh, update(ride, on, clock, dt) {
    mat.opacity += ((on ? .95 : 0) - mat.opacity) * Math.min(1, dt * 9); mesh.visible = mat.opacity > .03; if (!on || !mesh.visible) return;
    let u = ride.u - .06, q = ride.point(ride.s, u);      // measured along the water, a step at a time
    for (let i = 0; i <= N; i++) { const s = ride.s + .5 + i * .45, z = q[0], y = q[1], far = i ? 1.2 : 1; for (let n = 0; n < 80; n++) { u -= .02; q = ride.point(s, u); if (Math.hypot(q[0] - z, q[1] - y) > far) break; } (P[i] ||= new THREE.Vector3()).set(s, q[1] + .2, q[0]); }
    for (let i = 0; i < N; i++) {
      f.copy(P[i + 1]).sub(P[i]).normalize(); r.crossVectors(f, up).normalize(); const k = 1 + .22 * Math.max(0, Math.sin(clock * 9 - i * 1.1)), w = .62 * k, t = .42 * k;      // a ripple runs along them toward the beach
      for (const [j, g] of [[0, .11], [1, 0]]) { const o = i * 12 + j * 6; put(o, P[i], f, r, -t - g * 1.6, -w - g); put(o + 1, P[i], f, r, .0 - g * 1.6 + t * .35, 0); put(o + 2, P[i], f, r, -t - g * 1.6, w + g); put(o + 3, P[i], f, r, g * 1.2, -w - g); put(o + 4, P[i], f, r, t * 1.35 + g * 1.4, 0); put(o + 5, P[i], f, r, g * 1.2, w + g); }
    }
    at.needsUpdate = true;
  } };
}
