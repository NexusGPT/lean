// (lane h34-ownacts, design/own-acts.md) WHAT THE WRITTEN TEST'S OWN SET-UP DOES IS THE TEST'S ACT, NOT A REQUEST OF THE WORLD.
// lean's runner model (exec/new-tests.mjs runTests) run as the writer's self-check and re-observation run it (the runner's
// mock API, no static world of the test file), on tests/fixtures/own-acts: a unit `bump(n, local = false)` that reads the
// host's language only when asked, and four test texts of my own words:
//   restored-fails   a set-up hook takes a host member's descriptor, defines the member, imports the unit, then defines it
//                    back or deletes it (the shape of the writer's restatement of a load's read); the test's assertion fails
//   code-asks-fails  no set-up of its own; the code reads the host's language, which no stub states; the assertion fails
//   unrestored-fails the set-up hook defines the member and never puts it back; the assertion fails
//   restored-passes  the restoring hook; the assertion holds
//   1. restored-fails reads 'failed' (the hook's entries are the test's own acts), so the re-draw can apply
//   2. control: code-asks-fails stays 'world'
//   3. control: unrestored-fails stays 'world'
//   4. control: restored-passes stays 'passed'
//   under LEAN_BREAK=own-acts (the --break run) check 1 fails: restored-fails reads 'world', as before
//   node tests/own-acts.mjs            green
//   node tests/own-acts.mjs --break    LEAN_BREAK=own-acts (red: check 1)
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
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-acts'].filter(Boolean).join(',');
const { runTests } = await import('../exec/new-tests.mjs');
const { loadCandidate } = await import('../exec/new-unit.mjs');
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'own-acts');
const unit = path.join(F, 'meter.ts');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const outcomeOf = async (name) => {
  const text = fs.readFileSync(path.join(F, `${name}.test.txt`), 'utf8');
  const virtual = path.join(F, `${name}.lean.test.ts`); // a written test sits beside the unit, read from its text
  const r = await runTests({ candidate: unit, unit: 'bump', testFiles: [virtual], texts: new Map([[virtual, text]]), ms: 2000, seed: 1,
    load: (f, e, x) => loadCandidate(f, e, {}, 2000, new Map(), x), graphWorld: () => [], options: {}, mocks: true, runnerKind: 'vitest' });
  const o = r.outcomes[0] ?? null;
  return { outcome: o?.outcome ?? null, why: String(o?.why ?? r.records.map((x) => x.reason).filter(Boolean)[0] ?? '').slice(0, 160) };
};
const a = await outcomeOf('restored-fails'), b = await outcomeOf('code-asks-fails'), c = await outcomeOf('unrestored-fails'), d = await outcomeOf('restored-passes');
ok(a.outcome === 'failed', `1. a failing test whose only entries are its own restoring set-up reads 'failed' (${JSON.stringify(a)})`);
ok(b.outcome === 'world', `2. a failing test whose code asks an unstated world stays 'world' (${JSON.stringify(b)})`);
ok(c.outcome === 'world', `3. a failing test whose set-up defines a global and does not put it back stays 'world' (${JSON.stringify(c)})`);
ok(d.outcome === 'passed', `4. a passing test stays 'passed' (${JSON.stringify(d)})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`own-acts: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-acts: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
