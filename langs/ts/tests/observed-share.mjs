#!/usr/bin/env node
// (lane m-speed, design/observed-share.md) the observation of a unit's tests (exec/observed.mjs observeCalls) holds its
// CPU share inside one test file: the cases past the share are not run and the file's record names the share.
// `node tests/observed-share.mjs` passes; `--break` (LEAN_BREAK=observed-share: the share read between files only) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
if (!vm.SourceTextModule) { const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--disable-warning=ExperimentalWarning', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit' }); process.exit(r.status ?? 1); } // the runner model loads test files as vm modules
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'observed-share'].filter(Boolean).join(',');
const { observeCalls } = await import('../exec/observed.mjs');
let failed = 0, n = 0; const ok = (c, what) => { n++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'observed-share-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'observed-share', type: 'module', devDependencies: { vitest: '^3.0.0' }, scripts: { test: 'vitest' } }));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'es2022', moduleResolution: 'bundler' } }));
fs.writeFileSync(path.join(dir, 'src', 'calc.ts'), 'export function total(xs: number[]): number {\n  let s = 0;\n  for (const x of xs) s += x;\n  return s;\n}\n');
// one test file of 40 cases, each spending some CPU in a counted loop before its call (lean's clock is frozen)
const cases = Array.from({ length: 40 }, (_, k) => `  it('case ${k}', () => { let w = 0; for (let i = 0; i < 30000000; i++) w += i % 7; expect(total([${k}, 1, w > 0 ? 1 : 0])).toBe(${k + 2}); });`).join('\n');
fs.writeFileSync(path.join(dir, 'src', 'calc.test.ts'), `import { describe, it, expect } from 'vitest';\nimport { total } from './calc';\ndescribe('total', () => {\n${cases}\n});\n`);
const budgetMs = 400;
const out = await observeCalls({ candidate: path.join(dir, 'src', 'calc.ts'), unit: 'total', seed: 1, ms: 2000, project: true, maxCalls: 30, budgetMs });
const file = out.files?.[0] ?? null;
console.log(`cpuMs ${out.cpuMs} (share ${budgetMs}); file ${JSON.stringify(file)}; calls ${out.calls?.length}`);
ok(file && file.file.endsWith('calc.test.ts'), `the test file was observed (${JSON.stringify(out.files)})`);
ok(file?.tests > 0 && file.tests < 40, `the file stopped inside: ${file?.tests} of its 40 cases run`);
ok(/share of \d+ s was spent inside this file/.test(file?.note ?? ''), `the file's record names the share (${file?.note})`);
ok(out.cpuMs < budgetMs + 1500, `the observation ended near its share (${out.cpuMs} ms against ${budgetMs})`);
ok((out.calls?.length ?? 0) > 0, `the cases run before the share still gave their calls (${out.calls?.length})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`observed-share: ${failed} of ${n} check(s) failed`); process.exit(1); }
console.log(`observed-share: ${n} checks pass`);
