#!/usr/bin/env node
// (the lead, design/load-bound.md) the module test's case states the load's bound in vitest's form; jest's static form
// is unchanged. `node tests/load-bound.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'load-bound'].filter(Boolean).join(',');
const { writeModuleTest, LOAD_BOUND_MS } = await import('../exec/new-test.mjs');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-bound-'));
const make = (name, dev) => { const d = path.join(dir, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name, devDependencies: dev, scripts: { test: Object.keys(dev)[0] } })); fs.writeFileSync(path.join(d, 'src', 'mod.ts'), 'export const A = 1;\nexport function f() { return 2; }\n'); return path.join(d, 'src', 'mod.ts'); };
const v = writeModuleTest({ candidate: make('with-vitest', { vitest: '^3.0.0' }), exports: ['A', 'f'], inputs: 5 });
ok(v?.kind === 'new:proposed-test' && v.dialect === 'vitest', `a module test is written in vitest's form (${JSON.stringify(v).slice(0, 200)})`);
ok(typeof v?.text === 'string' && v.text.includes(`  }, ${LOAD_BOUND_MS});`) && /await import\(/.test(v.text), `the case that imports the module states the load's bound (${String(v?.text).slice(-160)})`);
ok(LOAD_BOUND_MS >= 60000, 'the bound is a load\'s, not a call\'s');
const j = writeModuleTest({ candidate: make('with-jest', { jest: '^29.0.0' }), exports: ['A', 'f'], inputs: 5 });
ok(j?.dialect !== 'jest' || !j.text.includes(String(LOAD_BOUND_MS)), `jest's static form states no case bound (${String(j?.text).slice(-120)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-bound: ${failed} check(s) failed`); process.exit(1); }
console.log('load-bound: 4 checks pass');
