// Arrows on the water. Out from under a wave that closes, or in the lessons: the line to ride, from the board to where the move goes.
import * as THREE from 'three';
const N = 7, OUT = 4;
export function makeWay() {
  const pos = new Float32Array(N * 6 * 2 * 3), geo = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3); geo.setAttribute('position', at); const idx = [];
  for (let i = 0; i < N * 2; i++) { const o = i * 6; idx.push(o, o + 1, o + 4, o, o + 4, o + 3, o + 1, o + 2, o + 5, o + 1, o + 5, o + 4); } geo.setIndex(idx);
  const col = new Float32Array(pos.length); for (let i = 0; i < N * 12; i++) { const c = Math.floor(i / 6) % 2 ? [.937, .812, .49] : [.133, .212, .239]; col.set(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));      // a dark edge under each yellow arrow
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide  }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 far = projectionMatrix * vec4(0., 0., -300., 1.); gl_Position.z = far.z / far.w * gl_Position.w;'); };      // always seen, yet far away for whatever is drawn later: only the clouds stay behind
  mesh.renderOrder = 6; let grown = 0;      // drawn after the water and before the surfer, who always stands in front
  mesh.visible = false;
  const P = [], put = (o, p, f, r, a, b) => { pos[o * 3] = p.x + f.x * a + r.x * b; pos[o * 3 + 1] = p.y + f.y * a + r.y * b; pos[o * 3 + 2] = p.z + f.z * a + r.z * b; };
  const face = new THREE.Vector3(), f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // path: points in the frame of the wave, [x, y, z], from the board on
  const along = (path, wide) => { const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
    const gap = Math.max(1.3, Math.min(2.3, wide ? (L.at(-1) - 1.9) / N : 0)), n = Math.min(N, Math.floor((L.at(-1) - 1.5) / gap)); let k = 1; for (let i = 0; i <= n; i++) { const d = 1.9 + i * gap; while (k < L.length - 1 && L[k] < d) k++; const f = Math.min(1, (d - L[k - 1]) / (L[k] - L[k - 1] || 1)), a = path[k - 1], b = path[k]; (P[i] ||= new THREE.Vector3()).set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + .12, a[2] + (b[2] - a[2]) * f); } return Math.max(0, n); };
  return { mesh, update(ride, on, clock, dt, path, wide) {
    if (path) on = path.length > 2; grown += ((on ? 1 : 0) - grown) * Math.min(1, dt * 9); mesh.visible = grown > (on ? .03 : .5); if (!on || !mesh.visible) return;
    let n = OUT; if (path) n = along(path, wide); else { let u = ride.u - .06, q = ride.point(ride.s, u);      // measured along the water, a step at a time
    for (let i = 0; i <= OUT; i++) { const s = ride.s + .5 + i * .45, z = q[0], y = q[1], far = i ? 1.2 : 1; for (let n = 0; n < 80; n++) { u -= .02; q = ride.point(s, u); if (Math.hypot(q[0] - z, q[1] - y) > far) break; } (P[i] ||= new THREE.Vector3()).set(s, q[1] + .2, q[0]); } }
    geo.setDrawRange(0, n * 24); for (let i = 0; i < n; i++) {
      f.copy(P[i + 1]).sub(P[i]).normalize(); r.crossVectors(f, up); if (path) { const e = ride.point(P[i].x, Math.min(.95, ride.u)), g = ride.point(P[i].x, Math.min(.95, ride.u) - .06); r.crossVectors(f, face.set(0, e[0] - g[0] < 0 ? g[0] - e[0] : .2, Math.max(.05, e[1] - g[1])).normalize()); } r.normalize(); const small = (path ? .72 : 1) * grown, k = 1 + .22 * Math.max(0, Math.sin(clock * 9 - i * 1.1)), w = .62 * k * small, t = .42 * k * small;      // a ripple runs along them toward the beach
      for (const [j, g] of [[0, .11], [1, 0]]) { const o = i * 12 + j * 6; put(o, P[i], f, r, -t - g * 1.6, -w - g); put(o + 1, P[i], f, r, .0 - g * 1.6 + t * .35, 0); put(o + 2, P[i], f, r, -t - g * 1.6, w + g); put(o + 3, P[i], f, r, g * 1.2, -w - g); put(o + 4, P[i], f, r, t * 1.35 + g * 1.4, 0); put(o + 5, P[i], f, r, g * 1.2, w + g); }
    }
    at.needsUpdate = true;
  } };
}
