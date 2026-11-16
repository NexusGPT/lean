#!/usr/bin/env node
// (lane r3-ledger-late, design/late-after-run.md "Between units") An error that escapes in pr.mjs's ledger worker outside
// every unit run (here LEAN_WORKER_CRASH_TEST=ledger-rejection: a TypeError "Cannot set properties of undefined (setting
// 'value')" rejected after the first row is saved, the first line seen on an unseen pull request) is kept on the next row
// the worker saves, never the worker's death: no row is failed:crash, every unit has its verdict, and that row says
// what escaped and that lean cannot tell which unit's work it came from.
//   node langs/ts/tests/ledger-late.mjs           green
//   node langs/ts/tests/ledger-late.mjs --break   under LEAN_BREAK=ledger-late the worker dies: red
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(here, '..', '.ledger-late-'));
let ok = false, got = '';
try {
  const repo = path.join(dir, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q', '.'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  const unit = (n, k) => `export function ${n}(x: number): number {\n  return x * ${k};\n}\n`;
  fs.writeFileSync(path.join(repo, 'a.ts'), unit('scale', 2)); fs.writeFileSync(path.join(repo, 'b.ts'), unit('grow', 4));
  git('add', '.'); git('commit', '-qm', 'a');
  fs.writeFileSync(path.join(repo, 'a.ts'), unit('scale', 3)); fs.writeFileSync(path.join(repo, 'b.ts'), unit('grow', 5));
  git('commit', '-qam', 'b');
  const out = path.join(dir, 'r.json'), md = path.join(dir, 'r.md');
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_WORKER_CRASH_TEST: 'ledger-rejection', LEAN_BREAK: brk ? 'ledger-late' : '' };
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '5', '--dafny-seconds', '5', '--json', out, '--out', md], { encoding: 'utf8', env, timeout: 400000 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* none */ }
  const units = rows.filter((r) => ['scale', 'grow'].includes(r.unit));
  const crash = units.filter((r) => /crash/.test(String(r.coverage ?? '')) || /crash/.test(String(r.reason ?? '')));
  const kept = units.filter((r) => (r.taskLate?.errors ?? []).some((m) => /Cannot set properties of undefined \(setting 'value'\)/.test(m)));
  const shown = fs.existsSync(md) && /an error escaped in the worker before this row/.test(fs.readFileSync(md, 'utf8'));
  ok = units.length === 2 && !crash.length && units.every((r) => r.verdict === 'WITNESS') && kept.length === 1 && shown;
  got = `units ${JSON.stringify(units.map((r) => [r.unit, r.verdict, r.coverage]))}, crash ${crash.length}, kept ${kept.length}, in the summary ${shown}`;
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
const pass = brk ? !ok : ok;
console.log(`${pass ? 'PASS' : 'FAIL'} a rejection in the ledger worker between units is the next row's named note, no crash${brk ? ' (red wanted)' : ''}: ${got}`);
process.exit(pass ? 0 : 1);
