// How well were the maneuvers of a film of the game recognised? TRUTH.mp4.json (from filmgame.cjs) moments.json
import { readFileSync } from 'node:fs'; import { folder } from '../tools/gamemoves.mjs'; import { MOVES } from '../tools/footage.mjs';
const [truth, seen] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, 'utf8'))), left = [...seen], mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
let right = 0;      // no barrels: the game cuts the lip away so that you see the surfer
 const list = truth.names.map(([t, n]) => ({ t, n, f: /arrel|Cover-up/.test(n) ? '' : n === 'WIPE' ? 'wipeout' : n === 'Perfect take-off' ? 'take-off' : folder(n) })).filter(x => MOVES[x.f]);
for (const x of list) if (x.f === 're-entry' && truth.log.some(p => p[0] > x.t - 1.8 && p[0] <= x.t && p[1] < -200)) { x.f = 'roundhouse'; x.n += ' (*)'; }      // the game's own mistake: the board went all the way round to the foam

for (const x of list) { const near = left.filter(m => x.t > m.start && x.t < m.end + .8).sort((a, b) => (b.move === x.f) - (a.move === x.f) || Math.abs(a.end - x.t) - Math.abs(b.end - x.t))[0]; if (near) left.splice(left.indexOf(near), 1); if (near?.move === x.f) right++; console.log(`${x.t.toFixed(1).padStart(5)}  ${x.n.padEnd(20)} ${near ? (near.move === x.f ? 'right' : 'taken for ' + near.move) + `  ${near.start}-${near.end}  ${near.sure || ''}` : 'missed'}`); }
for (const m of left) console.log(`${m.start.toFixed(1).padStart(5)}  not in the game's list: ${m.move} ${m.sure || ''}`);
const at = t => truth.log.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), e = { head: [], high: [], low: [] }, bias = { head: [], high: [], low: [] }; for (const m of seen) for (const p of m.track || []) { const g = at(p.t); for (const [k, i] of [['head', 1], ['high', 2], ['low', 3]]) if (p[k] != null) { e[k].push(Math.abs(p[k] - g[i])); bias[k].push(p[k] - g[i]); } }
console.log(`${right} of ${list.length} named right`); for (const k in e) if (e[k].length) console.log(`${k}: usually wrong by ${mid(e[k]).toFixed(2)}, leaning ${mid(bias[k]).toFixed(2)}, ${e[k].length} readings`);
