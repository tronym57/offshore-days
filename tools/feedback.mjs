// Fetches the feedback the game put in a gist and unpacks it into feedback/ (never committed).
// npm run feedback -- <gist link or id>. The link is private: do not write it into this repository.
import { execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
const id = (process.argv[2] || '').match(/[0-9a-f]{20,}/)?.[0]; if (!id) { console.log('Which gist? npm run feedback -- <gist link>'); process.exit(1); }
const out = join(dirname(fileURLToPath(import.meta.url)), '../feedback'), tmp = mkdtempSync(join(tmpdir(), 'feedback-')); mkdirSync(out, { recursive: true });
try {
  execFileSync('git', ['clone', '-q', '--depth', '1', process.env.GIST_FROM || `https://gist.github.com/${id}.git`, join(tmp, 'g')], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, stdio: ['ignore', 'inherit', 'inherit'] });
  const names = readdirSync(join(tmp, 'g')).filter(f => /^\d{4}-\d\d-\d\d-\d{6}\.txt$/.test(f)).sort(); let fresh = 0;
  for (const f of names) { const base = f.slice(0, -4), isNew = !existsSync(join(out, f)); fresh += isNew; const text = readFileSync(join(tmp, 'g', f), 'utf8'); writeFileSync(join(out, f), text); const pic = join(tmp, 'g', base + '.jpg.b64'); if (existsSync(pic)) writeFileSync(join(out, base + '.jpg'), Buffer.from(readFileSync(pic, 'utf8'), 'base64')); console.log(`${isNew ? 'NEW ' : '    '}${base}  ${text.split('\n')[0].slice(0, 100)}`); }
  console.log(`${names.length} reports, ${fresh} not fetched here before, in ${out}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
