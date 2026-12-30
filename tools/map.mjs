// The coastlines behind the start screen's map, from Natural Earth's land at 1:110 m (public domain), as npm's world-atlas has it.
// node tools/map.mjs <land-110m.json> > docs/js/world.js
import fs from 'node:fs';
const t = JSON.parse(fs.readFileSync(process.argv[2])), { scale: k, translate: o } = t.transform;
const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * k[0] + o[0], (y += dy) * k[1] + o[1]]); });
export const merc = la => Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(80, la)) * Math.PI / 360)) * 180 / Math.PI;
const thin = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, at = 0; p.forEach((q, i) => { const d = l < 1e-6 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l; if (d > far) { far = d; at = i; } }); return far < e ? [a, b] : [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)]; };
let d = ''; for (const g of t.objects.land.geometries) for (const poly of g.type === 'Polygon' ? [g.arcs] : g.arcs) { const ring = []; for (const i of poly[0]) { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; ring.push(...a.slice(ring.length ? 1 : 0)); }
  const p = thin(ring.map(([x, y]) => [x, -merc(y)]), .9), X = p.map(q => q[0]), Y = p.map(q => q[1]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y); if (p.length < 5 || w * h < 6 || Math.min(...Y) > 65 || Math.max(...Y) < -105) continue; d += 'M' + p.slice(0, -1).map(q => q.map(v => +v.toFixed(1)).join(' ')).join('L') + 'Z'; }
console.log(`// Made by tools/map.mjs from Natural Earth's coastlines (public domain). x is the longitude, y the Mercator height, both in degrees.\nexport const LAND = '${d}';`);
