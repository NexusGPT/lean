#!/usr/bin/env node
// tests/drawn-apart.mjs (design/drawn-apart.md): a row that compares the two sides' outcomes while the parent ran on its
// own draw for a parameter (exec/gen.mjs signatureMap from: null; run.mjs mappedArgs) reads ASK naming the parameter; the
// witness keeps both inputs. Pairs (tests/fixtures/drawn-apart/*):
//   renamed-retyped  a parameter renamed AND retyped: unpaired on both sides: ASK "the parent's mode and the candidate's kind were drawn apart: ..."
//   removed-param    must stay: a parameter the change only removes (every shared argument paired): WITNESS as before
//   same-params      control, every parameter mapped: WITNESS as before
//   node tests/drawn-apart.mjs           each check green
//   node tests/drawn-apart.mjs --break   with LEAN_BREAK=drawn-apart: renamed-retyped red (its row as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs'; import { spawnSync } from 'node:child_process';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'drawn-apart');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-apart-'));
const env = BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'drawn-apart'].filter(Boolean).join(',') } : {};
let bad = 0, n = 0;
for (const name of fs.readdirSync(root).sort()) {
  const checks = await prPair(path.join(root, name), { tmp, env });
  for (const c of checks) { n++; if (!c.ok) bad++; console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${name}: ${c.check}${c.ok ? '' : ' | ' + String(c.detail ?? '').slice(0, 300)}`); }
}
// the witness keeps both inputs where the parent's arguments differ from the candidate's: removed-param run as a
// repository, its row's witness holds parentArgs (the parent's own arguments, with `debug`) beside args (the candidate's)
{
  const ENV = { ...process.env, LC_ALL: 'C', GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...env };
  const repo = path.join(tmp, 'both-inputs'); fs.mkdirSync(repo); const git = (...a) => spawnSync('git', ['-C', repo, ...a], { env: ENV, encoding: 'utf8' });
  git('init', '-q'); fs.copyFileSync(path.join(root, 'removed-param', 'parent.ts'), path.join(repo, 'index.ts')); git('add', '-A'); git('commit', '-q', '-m', 'p');
  fs.copyFileSync(path.join(root, 'removed-param', 'candidate.ts'), path.join(repo, 'index.ts')); git('add', '-A'); git('commit', '-q', '-m', 'c');
  const out = path.join(tmp, 'both.json');
  spawnSync(process.execPath, [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--json', out, '--out', path.join(tmp, 'both.md'), '--runs-dir', path.join(tmp, 'both-runs'), '--cache-dir', path.join(tmp, 'both-cache'), '--fresh', '--n', '30', '--no-project'], { env: ENV, encoding: 'utf8', maxBuffer: 1 << 26 });
  const row = fs.existsSync(out) ? (JSON.parse(fs.readFileSync(out, 'utf8')).rows ?? []).find((r) => r.unit === 'label') : null;
  const w = row?.witness; const ok = Array.isArray(w?.parentArgs) && w.parentArgs.length === 2 && Array.isArray(w?.args) && w.args.length === 1;
  n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} removed-param: the witness keeps both inputs (args ${JSON.stringify(w?.args)}, parentArgs ${JSON.stringify(w?.parentArgs)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`drawn-apart: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
