#!/usr/bin/env node
// (design/thrown-record.md) a changed line no input reaches because every input that takes its guard throws before it: the behaviour
// record's "first:" names the error's own message and the frame it was thrown at (file, line, kind). Record only: the
// verdict is the same with or without it. The fixture runs with LEAN_BREAK=throw-shape-repair (that repair would make
// the throw go away). `node tests/thrown-record.mjs` passes; `--break` (the record's wording read from the observation
// alone: LEAN_BREAK=thrown-record) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thrown-record-'));
const unit = (ret) => `export function f(o: { a?: { b: number } }, n: number): number {\n  if (n > 3) {\n    const v = (o as any).missing.b;\n    return v + ${ret};\n  }\n  return 0;\n}\n`;
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('1'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('2'));
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "lean-thrown-record", "private": true }\n');
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
const out = path.join(dir, 'out.json');
// the fixture's throw (a read of 'b' on undefined) is one throw-shape-repair removes: the record is read with that repair off
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'throw-shape-repair', BREAK ? 'thrown-record' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'f', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
const text = JSON.stringify(c ?? {});
if (process.env.LEAN_TEST_SHOW) console.log(String(c?.reason ?? c?.certificate?.lanes?.B?.reason ?? '').slice(0, 600));
ok(/left before it \(first: threw TypeError: Cannot read properties of undefined \(reading 'b'\) at [^ )]*candidate\.ts \(repository\)\)/.test(text), 'the first throw names its message and the unit line it was thrown at (candidate.ts, repository)');
ok(/left before it \(first: threw TypeError: Cannot read properties of undefined \(reading 'b'\) at [^ )]*parent\.ts \(repository\)\)/.test(text), 'and on the parent side its own file');
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`thrown-record: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`thrown-record: ${checks} checks pass`);
