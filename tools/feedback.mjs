// Fetches the feedback the game put in the private repository <owner>/offshore-days-feedback, into feedback/ (never committed here).
// npm run feedback                                   get and list what is open
// npm run feedback -- done <name> "<what changed>"   file one as done, for every later session
import { execFileSync } from 'node:child_process'; import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const home = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(home, 'feedback'), git = (...a) => execFileSync('git', a, { encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const from = process.env.FEEDBACK_FROM || git('-C', home, 'remote', 'get-url', 'origin').replace(/offshore-days(\.git)?$/, 'offshore-days-feedback$1');
try { existsSync(join(out, '.git')) ? git('-C', out, 'pull', '-q', '--rebase') : git('clone', '-q', from, out); }
catch (e) { console.log(`Could not get ${from.replace(/\/\/.*@/, '//')}\n${String(e.stderr || e.message).trim()}\nIt is private: in a Claude cloud session, add it to the session first (add_repo).`); process.exit(1); }
const dir = join(out, 'reports'), [cmd, name, ...what] = process.argv.slice(2);
if (cmd === 'done') {
  if (!/^\d{4}-[\d-]+$/.test(name || '') || !existsSync(join(dir, name + '.txt'))) { console.log('No open report called ' + name); process.exit(1); }
  const to = join(out, 'done'); mkdirSync(to, { recursive: true }); appendFileSync(join(dir, name + '.txt'), `\n\nDone: ${what.join(' ')}\n`); for (const e of ['.txt', '.jpg']) if (existsSync(join(dir, name + e))) renameSync(join(dir, name + e), join(to, name + e));
  git('-C', out, 'add', '-A'); git('-C', out, 'commit', '-qm', `Done ${name}`); git('-C', out, 'push', '-q', 'origin', 'HEAD'); console.log('Done: ' + name);
} else {
  const names = existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.txt')).sort() : []; for (const f of names) console.log(`${f.slice(0, -4)}  ${readFileSync(join(dir, f), 'utf8').split('\n')[0].slice(0, 100)}`);
  console.log(names.length ? `${names.length} open, in ${dir}` : 'No open feedback.');
}
