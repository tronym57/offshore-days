// The people and things of a challenge, as you see them: a photographer in the water, friends paddling out, a buoy, letters. things.js says where and when.
import * as THREE from 'three';
import { LINES } from './wheel.js';
import { LEAD, DEAD } from './dares.js';
import { toon, paint, at } from './toon.js';
const ball = new THREE.IcosahedronGeometry(1, 2), box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12), cone = new THREE.CylinderGeometry(.28, 1, 1, 14), SKIN = '#c98254';
const person = (suit, more) => paint([[ball, suit, at(0, .34, 0, .3, .5, .22)], [ball, SKIN, at(0, .98, 0, .2, .24, .2)], ...more]);
const MAKE = {
  shooter: () => person('#22363d', [[ball, '#ffd23e', at(0, 1.1, -.02, .235, .19, .235)], [box, '#ff7a3c', at(0, .93, .42, .46, .34, .34)], [cyl, '#1b2a30', at(0, .93, .68, .15, .22, .15, Math.PI / 2)], [ball, '#22363d', at(.3, .66, .22, .1, .1, .32)], [ball, '#22363d', at(-.3, .66, .22, .1, .1, .32)]]),
  friend: c => person(c, [[ball, '#fff8e6', at(0, .02, .1, .3, .08, 1.15)], [ball, SKIN, at(.38, 1.02, 0, .075, .36, .075, 0, 0, -.5)], [ball, SKIN, at(-.38, 1.02, 0, .075, .36, .075, 0, 0, .5)], [ball, '#4a3020', at(0, 1.1, -.04, .22, .17, .22)]]),
  buoy: () => paint([[ball, '#ffffff', at(0, .1, 0, .72, .3, .72)], [cone, '#d8432f', at(0, .75, 0, .55, 1.1, .55)], [cone, '#ffffff', at(0, .8, 0, .47, .3, .47)], [cyl, '#22363d', at(0, 1.7, 0, .035, 1, .035)], [box, '#ffd23e', at(.32, 2, 0, .6, .36, .04)]]),
};
const COLOURS = ['#ff5b45', '#7a5cc0', '#2f9a6c'], WORD = 'SURF';
function disc(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (const [r, f] of [[63, '#22363d'], [56, '#ffd23e'], [46, '#fff8e6']]) { g.fillStyle = f; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); }
  g.fillStyle = '#c4553b'; g.font = '700 74px "Zen Maru Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 69); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  return new THREE.Mesh(new THREE.CircleGeometry(.95, 28), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, transparent: true }));
}
// The sign of a bonus trick: the drawing of the move on a gold disc, and a ring that closes on it. When they meet it is time to choose.
function target3(move) {
  const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); for (const [r, f] of [[79, '#22363d'], [72, '#ffd23e'], [57, '#22363d']]) { g.fillStyle = f; g.beginPath(); g.arc(80, 80, r, 0, 7); g.fill(); }
  g.translate(38, 38); g.scale(3.5, 3.5); g.strokeStyle = '#ffd23e'; g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(LINES[move])); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, transparent: true })), ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.38, 40), new THREE.MeshBasicMaterial({ color: '#fff8e6', side: THREE.DoubleSide, transparent: true, depthWrite: false })); ring.frustumCulled = false; m.add(ring); return m;
}
export function makeProps(scene, seen) {      // seen(thing, x, y, z): it has just been done
  const pool = {}, mat = toon('#ffffff', { colors: true, rim: .4 }), show = new Map(), target = new THREE.Vector3();
  const take = (key, make) => { const L = pool[key] ||= []; let m = L.find(m => !m.visible); if (!m) { m = make(); m.frustumCulled = false; m.visible = false; scene.add(m); L.push(m); } m.visible = true; return m; };
  const meshFor = t => t.kind === 'dare' ? take('d' + t.move, () => target3(t.move)) : t.kind === 'word' ? take('w' + t.i, () => disc(WORD[t.i])) : t.kind === 'buoy' ? take('buoy', () => new THREE.Mesh(MAKE.buoy(), mat)) : t.kind === 'spray' ? take('f' + t.i % 3, () => new THREE.Mesh(MAKE.friend(COLOURS[t.i % 3]), mat)) : take('shooter', () => new THREE.Mesh(MAKE.shooter(), mat));
  return {
    clear() { for (const m of show.values()) m.visible = false; show.clear(); },
    update(goals, ride, rider, flip, clock, dt, camera) {
      const w = ride.wave; for (const g of goals) for (const t of g.things || []) {
        const s = t.x - w.broke, sn = w.sn(s), near = s < 95 && s > -14 && !t.gone; let m = show.get(t); if (!near) { if (m) { m.visible = false; show.delete(t); } continue; }
        if (!m) show.set(t, m = meshFor(t)); const [z, y] = ride.point(s, t.u), wet = t.hit ? t.wet = (t.wet || 0) + dt : 0, bob = Math.sin(clock * 1.9 + t.x) * .09;
        if (t.hit && !t.seen) { t.seen = true; seen(t, s, y, z); if (t.kind === 'photo' || t.kind === 'tube') { t.gone = true; m.visible = false; show.delete(t); continue; } }      // under the flash they duck out of their own picture
        if (t.kind === 'dare') {      // it stands over the lip and turns its face to you
          m.visible = !(t.tube && ride.tubed); const over = t.hit || t.past || !t.tube && s < -DEAD, late = over && !t.hit, k = t.hit ? 1 + Math.min(1, wet * 3) * .7 : 1, a = t.hit ? Math.max(0, 1 - wet * 2) : late ? Math.max(0, .5 + s * .06) : 1, left = t.tube ? 0 : Math.max(0, (s / Math.max(5, ride.v) - LEAD[t.move]) * .9);
          m.position.set(s, y + 1.5 + bob, z + .3); m.quaternion.copy(camera.quaternion); m.scale.setScalar(k); m.material.opacity = a; const r = m.children[0]; r.visible = !over && left < 1.6; r.scale.setScalar(1 + left); r.material.opacity = 1 - left * .5; r.material.color.set(left < .2 ? '#ffd23e' : '#fff8e6'); if (t.hit && wet > .5) t.gone = true; continue;
        }
        if (t.kind === 'word') { const k = t.hit ? Math.max(.01, 1 - wet * 2) : 1; m.position.set(s, y + .85 + bob + wet * 4, z + .5); m.quaternion.copy(camera.quaternion); m.scale.set(flip ? -k : k, k, k); m.material.opacity = t.hit ? Math.max(0, 1 - wet * 2) : 1; if (wet > .5) t.gone = true; continue; }
        // The lip is coming: they dive under it, as you would
        const dive = Math.min(2.4, Math.max(0, (t.kind === 'tube' ? -.2 : .55) - sn) * 2.6);
        m.scale.setScalar(t.kind === 'buoy' ? 1 : 1.25); m.position.set(s, y + bob - dive, z);
        if (t.kind === 'buoy') { m.rotation.set(Math.sin(clock * 1.3) * .14, 0, Math.sin(clock * 1.7) * .16); continue; }
        m.lookAt(target.set(rider.C.x, m.position.y, rider.C.z)); if (t.kind === 'spray') m.rotateX(-Math.min(.5, wet * 1.6) * Math.max(0, 1 - wet * .5));
      }
    },
  };
}
