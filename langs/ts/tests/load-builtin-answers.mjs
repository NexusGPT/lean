#!/usr/bin/env node
// (m-merge-lean, design/load-builtin-answers.md) a builtin value call of the counted table (exec/load-builtins.mjs) that a
// module makes while it loads is restated by the written test before it imports the unit. check.mjs (the candidate-only
// new-unit path) on four fixtures of tests/fixtures/load-builtin/, each red and green read from the records (counts, the
// writer's own words, the written test's text), never a time:
//   1. home.ts: the home folder read at load into a constant the unit builds its answer from: a written test that passes
//      under lean's runner model and asserts a value built from the restated answer; a planted change of the unit's own
//      statements is killed by it (the writer's own mutants, killed > 0)
//   2. cwd.ts: the working folder of the process, read at load (a host global's member): the same
//   3. outside.ts: a builtin call OUTSIDE the table at load (the number of cores): the load stubs close as before
//   4. unused.ts: the home folder read at load into a constant the unit never reads: no restated answer in its test
//   5. the restated member answers only the calls the load recorded: a call past them throws, loudly
//   node tests/load-builtin-answers.mjs     exit 0 green; --break: LEAN_BREAK=load-builtin-answers, red
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'load-builtin');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'load-builtin-'));
let bad = 0, n = 0; const ok = (c, what, detail = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${detail ? ` | ${String(detail).slice(0, 300)}` : ''}`); };
const run = (file, unit) => {
  const out = path.join(tmp, `${file}.json`);
  const env = { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'load-builtin-answers'].filter(Boolean).join(',') } : {}) };
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(F, file), '--unit', unit, '--n', '30', '--no-project', '--out', out], { env, encoding: 'utf8', maxBuffer: 1 << 26 });
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  const recs = r?.certificate?.newUnit?.records ?? [];
  return { pt: recs.find((x) => x.kind === 'new:proposed-test'), cov: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' ') };
};
const passed = (pt) => !!pt?.check && pt.check.failed === 0 && pt.check.passed > 0 && pt.check.world === 0;
{ const { pt, cov } = run('home.ts', 'configPath');
  ok(passed(pt) && /loadBuiltin0Own\["homedir"\]/.test(pt?.text ?? '') && /toEqual\("\/home\/lean/.test(pt?.text ?? ''), 'the home folder at load: a written test that passes and asserts a value built from the restated answer', pt ? JSON.stringify(pt.check) : cov);
  const killed = pt?.mutants?.killed ?? 0;
  ok(killed > 0, 'a planted change of the unit\'s own statements turns the written test red (the writer\'s mutants killed)', JSON.stringify(pt?.mutants ? { planted: pt.mutants.planted, killed } : null)); }
{ const { pt, cov } = run('cwd.ts', 'under');
  ok(passed(pt) && /globalThis\["process"\]/.test(pt?.text ?? ''), 'the working folder at load (a host global\'s member): the same', pt ? JSON.stringify(pt.check) : cov); }
{ const { pt, cov } = run('outside.ts', 'workers');
  ok(!passed(pt) && /the load stubs are closed by: call module:node:os\.cpus/.test(cov), 'a builtin call outside the table at load: the load stubs close as before', cov.slice(0, 300)); }
{ const { pt, cov } = run('unused.ts', 'greet');
  ok(passed(pt) && !/loadBuiltin/.test(pt?.text ?? ''), 'a load value the unit never reads: no restated answer in its test', pt ? (pt.text ?? '').slice(0, 300) : cov); }
{ // the restated member, as the written test states it, answers the calls the load made and throws on one more
  const { pt } = run('home.ts', 'configPath');
  const line = (pt?.text ?? '').split('\n').find((l) => /loadBuiltin0Own\["homedir"\] = \(/.test(l)) ?? '';
  let first = null, second = null;
  try { const own = {}; const loadBuiltin0Answers = ['/home/lean']; const f = new Function('loadBuiltin0Own', 'loadBuiltin0Answers', line.trim().replace(/: unknown\[\]/, '') + '; return loadBuiltin0Own["homedir"];')(own, loadBuiltin0Answers); first = f(); try { f(); } catch (e) { second = e.message; } } catch (e) { first = 'not read: ' + e.message; }
  ok(first === '/home/lean' && /not one of them/.test(second ?? ''), 'the restated member answers only the recorded calls: one more throws', JSON.stringify({ first, second })); }
console.log(`load-builtin-answers: ${n - bad} of ${n} checks hold${BREAK ? ' (LEAN_BREAK=load-builtin-answers)' : ''}`);
process.exit(bad ? 1 : 0);
