#!/usr/bin/env node
// (m-hard-ask, design/module-fresh-process.md) the module test's fresh-process form: a new module in a package whose runner
// is node:test (a process per test file, no module-reset call) gets a module test that imports it at the file's top and
// asserts its keys; the written test runs under the package's own command and passes, and fails when a key is gone; a
// command that switches node's file isolation off gets none. `node tests/module-fresh-process.mjs` passes; `--break` runs
// with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'module-fresh-process'].filter(Boolean).join(',');
const { writeModuleTest } = await import('../exec/new-test.mjs');
let failed = 0, passed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } else passed++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'module-fresh-process-'));
const make = (name, test) => {
  const d = path.join(dir, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.mkdirSync(path.join(d, 'test'), { recursive: true }); fs.mkdirSync(path.join(d, '.git'));
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name, type: 'module', scripts: { test } }));
  fs.writeFileSync(path.join(d, 'src', 'kind.ts'), 'export const Kind = { A: 1, B: 2 } as const;\nexport const names: string[] = ["a", "b"];\n');
  fs.writeFileSync(path.join(d, 'test', 'own.test.ts'), "import { test } from 'node:test';\ntest('own', () => {});\n");
  return d;
};
// 1. node:test, isolation as Node's default: written, run by the package's own command, passing
const d = make('fresh', "node --test 'test/**/*.test.ts'");
const v = writeModuleTest({ candidate: path.join(d, 'src', 'kind.ts'), sourceName: 'src/kind.ts', exports: ['Kind', 'names'], inputs: 30 });
ok(v?.kind === 'new:proposed-test' && v.dialect === 'node:test', `a module test is written for node:test (${JSON.stringify(v).slice(0, 240)})`);
ok(typeof v?.text === 'string' && /^import \* as m from '[^']+';$/m.test(v.text) && !/resetModules|await import\(/.test(v.text), `the module is imported once at the file's top (${String(v?.text).slice(0, 300)})`);
ok(/a fresh process for the file/.test(v?.claim ?? ''), `its words say where it loaded (${v?.claim})`);
if (v?.kind === 'new:proposed-test') {
  const file = path.join(d, v.file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, v.text);
  const r = spawnSync('node', ['--test', v.file], { cwd: d, encoding: 'utf8' });
  ok(r.status === 0 && /(?:#|ℹ) pass 1\b/.test(r.stdout), `the written test passes under node --test (exit ${r.status}: ${(r.stdout + r.stderr).slice(-300)})`);
  fs.writeFileSync(path.join(d, 'src', 'kind.ts'), 'export const Kind = { A: 1, B: 2 } as const;\n'); // a key gone: the test must fail
  const r2 = spawnSync('node', ['--test', v.file], { cwd: d, encoding: 'utf8' });
  ok(r2.status !== 0, `the written test fails when the module no longer exports a key (exit ${r2.status})`);
}
// 2. the package's command runs every file in one process: no module test, the words say why
const off = make('one-process', "node --test --test-isolation=none 'test/**/*.test.ts'");
const w = writeModuleTest({ candidate: path.join(off, 'src', 'kind.ts'), sourceName: 'src/kind.ts', exports: ['Kind', 'names'], inputs: 30 });
ok(w?.kind === 'new:coverage' && /one process \(--test-isolation=none\)/.test(w.reason), `isolation off: no module test (${JSON.stringify(w).slice(0, 240)})`);
// 3. the checks before "loads" stand: a module whose seeded evaluations threw gets none
const t = writeModuleTest({ candidate: path.join(d, 'src', 'kind.ts'), sourceName: 'src/kind.ts', exports: ['Kind'], inputs: 30, faults: 2 });
ok(t?.kind === 'new:coverage' && /threw on 2 of 30/.test(t.reason), `a load that threw: none (${JSON.stringify(t).slice(0, 200)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`module-fresh-process: ${failed} check(s) failed, ${passed} passed`); process.exit(1); }
console.log(`module-fresh-process: ${passed} checks pass`);
