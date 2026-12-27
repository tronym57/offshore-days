// Lists every file of the game in docs/sw.js under a new version, so phones that have the game notice the update.
// Run before each push: npm run release. With --check it only says whether that was forgotten.
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../docs'), skip = new Set(['sw.js', 'thumb.jpg', '.nojekyll']), list = [];
const walk = d => { for (const f of readdirSync(join(root, d)).sort()) { const p = d ? `${d}/${f}` : f; if (statSync(join(root, p)).isDirectory()) walk(p); else if (!skip.has(p)) list.push(p); } }; walk('');
const h = createHash('sha256'), tpl = readFileSync(join(here, 'sw.js'), 'utf8'); h.update(tpl); for (const f of list) h.update(f).update(readFileSync(join(root, f)));
const version = h.digest('hex').slice(0, 12), files = ['./', ...list.filter(f => f !== 'index.html')], out = tpl.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)), to = join(root, 'sw.js');
if (process.argv.includes('--check')) { const ok = existsSync(to) && readFileSync(to, 'utf8') === out; console.log(ok ? `up to date: ${version}` : 'docs/ changed since the last release: run npm run release'); process.exit(ok ? 0 : 1); }
writeFileSync(to, out); console.log(`version ${version}, ${files.length} files`);
