#!/usr/bin/env node
// tests/module-statement-count.mjs (lane m-catch-deleted-change, design/module-statement-count.md): a bounded pass of a module
// unit carries, for each changed top-level statement, the number of compared loads that completed it; a statement no
// compared load completed opens the row with its why; under the floor the row opens by the floor rule.
//   1. the six pairs module_count_* through pr.mjs (branch some / never / few, failure before / after / is)
//   2. the row of module_count_branch_some: reach.statements holds the loads of each changed statement (parent and candidate:
//      the same count, 5 of 30) and reach.completing.min is their smallest; no `of` (the floor reads it)
// `node tests/module-statement-count.mjs` passes; `--break` (LEAN_BREAK=module-statement-count) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'module-statement-count'].filter(Boolean).join(',');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const { prPair, pairRepo } = await import('./pr-pair.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'module-statement-count-'));
for (const name of ['module_count_branch_some', 'module_count_branch_never', 'module_count_branch_few', 'module_count_fail_before', 'module_count_fail_after', 'module_count_fail_is']) {
  const own = path.join(tmp, name); fs.mkdirSync(own, { recursive: true });
  for (const r of await prPair(path.join(here, 'pairs', name), { tmp: own, env: process.env.LEAN_BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {} })) check(r.ok, `1. ${name}: ${r.check}: ${String(r.detail).slice(0, 150)}`);
}
{ const dir = path.join(here, 'pairs', 'module_count_branch_some'), repo = path.join(tmp, 'rows', 'repo'), { base, head } = pairRepo(dir, repo), out = path.join(tmp, 'rows', 'report.json');
  spawnSync(process.execPath, [path.join(ts, 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(tmp, 'rows', 'report.md'), '--runs-dir', path.join(tmp, 'rows', 'runs'), '--cache-dir', path.join(tmp, 'rows', 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project'], { cwd: path.join(tmp, 'rows'), encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let row = null; try { row = JSON.parse(fs.readFileSync(out, 'utf8')).rows.find((x) => x.unit === '(module)'); } catch { /* the checks fail */ }
  const st = row?.reach?.statements ?? [], k = row?.reach?.completing;
  check(st.length === 2 && st.every((x) => x.loads === 5 && x.nested === true) && k?.min === 5 && k.of === undefined, `2. statements ${JSON.stringify(st.map((x) => [x.side, x.line, x.loads]))}, completing ${JSON.stringify(k ? { min: k.min, of: k.of ?? null } : null)}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `module-statement-count: ${bad} of ${n} check(s) failed` : `module-statement-count: ${n} checks pass`);
process.exit(bad ? 1 : 0);
