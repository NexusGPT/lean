// (lane h34-ownacts, design/host-output.md) A WRITE TO THE HOST'S OUTPUT IS NO REQUEST OF THE WORLD AND TAINTS NO LATER TEST.
// lean's runner model (exec/new-tests.mjs runTests) run as the writer's self-check and re-observation run it (the runner's
// mock API, no static world of the test file), on tests/fixtures/host-output: a unit `step(n, local = false)` that writes an
// error line on the host console for a negative input, reads an environment variable when asked, and otherwise adds one;
// four test texts of my own words, each an earlier test and a later one:
//   output-then-fails   the earlier test makes the unit write its error line; the later test's assertion fails
//   env-then-fails      the earlier test makes the unit read a variable no hook sets; the later test fails
//   spy-then-fails      the earlier test replaces the console's error method with its own spy; the later test fails
//   output-then-passes  the earlier test makes the unit write its error line; the later test passes
//   1. output-then-fails: the later test reads 'failed' (the error line asked nothing and tainted nothing)
//   2. control: env-then-fails: the later test stays 'world' (a read of an unstated host value taints)
//   3. control: spy-then-fails: the later test reads as it did before the rule (a test's own spy on the output is the test's)
//   4. control: output-then-passes: the later test stays 'passed'
//   under LEAN_BREAK=host-output (the --break run) check 1 fails: the later test reads 'world', as before
//   node tests/host-output.mjs            green
//   node tests/host-output.mjs --break    LEAN_BREAK=host-output (red: check 1)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// the runner model loads a test as a module of the sandbox: this file runs itself again with the flag that allows it
if (typeof vm.SourceTextModule !== 'function') {
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'host-output'].filter(Boolean).join(',');
const { runTests } = await import('../exec/new-tests.mjs');
const { loadCandidate } = await import('../exec/new-unit.mjs');
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'host-output');
const unit = path.join(F, 'step.ts');
const SPY_BEFORE = 'world'; // measured on bc86e13444 (before the rule): run-ho0.txt
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const laterOf = async (name) => {
  const text = fs.readFileSync(path.join(F, `${name}.test.txt`), 'utf8');
  const virtual = path.join(F, `${name}.lean.test.ts`); // a written test sits beside the unit, read from its text
  const r = await runTests({ candidate: unit, unit: 'step', testFiles: [virtual], texts: new Map([[virtual, text]]), ms: 2000, seed: 1,
    load: (f, e, x) => loadCandidate(f, e, {}, 2000, new Map(), x), graphWorld: () => [], options: {}, mocks: true, runnerKind: 'vitest' });
  const o = r.outcomes.at(-1) ?? null;
  return { outcome: o?.outcome ?? null, why: String(o?.why ?? r.records.map((x) => x.reason).filter(Boolean)[0] ?? '').slice(0, 160) };
};
const a = await laterOf('output-then-fails'), b = await laterOf('env-then-fails'), c = await laterOf('spy-then-fails'), d = await laterOf('output-then-passes');
ok(a.outcome === 'failed', `1. after an earlier test's error line, a failing test reads 'failed' (${JSON.stringify(a)})`);
ok(b.outcome === 'world', `2. after an earlier test's read of an unstated variable, a failing test stays 'world' (${JSON.stringify(b)})`);
ok(c.outcome === SPY_BEFORE, `3. after an earlier test's own spy on the output, a failing test reads as before the rule, '${SPY_BEFORE}' (${JSON.stringify(c)})`);
ok(d.outcome === 'passed', `4. a passing later test stays 'passed' (${JSON.stringify(d)})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`host-output: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break host-output: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
