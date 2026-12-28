// Fetches the feedback the game put in a gist and unpacks it into feedback/ (never committed).
// npm run feedback finds the gist by itself where gh is logged in; npm run feedback -- <gist link or id> works anywhere. The link is private: do not write it into this repository.
import { execFileSync } from 'node:child_process'; import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url';
// Without a link: the newest gist with the game's title, on the account the gh command is logged in to (as falar does it)
function search() {
  const page = n => JSON.parse(execFileSync('gh', ['api', `/gists?per_page=100&page=${n}`], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }));
  try { for (let n = 1; n <= 5; n++) { const l = page(n), g = l.find(g => g.description === 'Offshore days feedback'); if (g) return g.id; if (l.length < 100) break; } }
  catch (e) { console.log(e.code === 'ENOENT' ? 'The gh command is not installed here.' : 'GitHub would not list your gists here. ' + String(e.stderr || e.message).trim().split('\n').at(-1).slice(0, 200)); console.log('Log in with: gh auth login -s gist\nOr pass the link (in the game: comment, Copy link for Claude): npm run feedback -- <gist link>\nA Claude session in the cloud cannot list gists, so there it always needs the link.'); process.exit(1); }
  console.log('No feedback yet: this GitHub account has no gist called "Offshore days feedback".'); process.exit(0);
}
const given = process.argv[2], id = given ? given.match(/[0-9a-f]{20,}/)?.[0] : search(); if (!id) { console.log('That is not a gist link. npm run feedback -- <gist link>'); process.exit(1); }
const out = join(dirname(fileURLToPath(import.meta.url)), '../feedback'), tmp = mkdtempSync(join(tmpdir(), 'feedback-')); mkdirSync(out, { recursive: true });
try {
  execFileSync('git', ['clone', '-q', '--depth', '1', process.env.GIST_FROM || `https://gist.github.com/${id}.git`, join(tmp, 'g')], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, stdio: ['ignore', 'inherit', 'inherit'] });
  const names = readdirSync(join(tmp, 'g')).filter(f => /^\d{4}-\d\d-\d\d-\d{6}\.txt$/.test(f)).sort(); let fresh = 0;
  for (const f of names) { const base = f.slice(0, -4), isNew = !existsSync(join(out, f)); fresh += isNew; const text = readFileSync(join(tmp, 'g', f), 'utf8'); writeFileSync(join(out, f), text); const pic = join(tmp, 'g', base + '.jpg.b64'); if (existsSync(pic)) writeFileSync(join(out, base + '.jpg'), Buffer.from(readFileSync(pic, 'utf8'), 'base64')); console.log(`${isNew ? 'NEW ' : '    '}${base}  ${text.split('\n')[0].slice(0, 100)}`); }
  console.log(`${names.length} reports, ${fresh} not fetched here before, in ${out}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
