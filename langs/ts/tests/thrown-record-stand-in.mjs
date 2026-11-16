#!/usr/bin/env node
// (design/thrown-record.md) a unit that calls an import its package's test configuration replaces with a stand-in lacking
// that export (vitest `resolve.alias` to a stub): every input that takes the guard throws "x_1.name is not a function"
// before the changed line; the record names the stand-in. `node tests/thrown-record-stand-in.mjs` passes; `--break` (LEAN_BREAK=thrown-record) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thrown-record-stand-in-'));
fs.mkdirSync(path.join(dir, 'src', 'test'), { recursive: true });
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "lean-stand-in", "private": true, "devDependencies": { "vitest": "*" } }\n');
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
fs.writeFileSync(path.join(dir, 'vitest.config.ts'), "import { defineConfig } from 'vitest/config';\nimport path from 'node:path';\nexport default defineConfig({ resolve: { alias: { '@acme/core': path.resolve(__dirname, 'src/test/core-stub.ts') } } });\n");
fs.writeFileSync(path.join(dir, 'src', 'test', 'core-stub.ts'), 'export const version = "stub";\nexport function other(): number { return 1; }\n');
const unit = (ret) => `import { setLogger } from '@acme/core';\nexport function init(n: number): number {\n  if (n > 2) {\n    setLogger({ level: n });\n    return ${ret};\n  }\n  return 0;\n}\n`;
fs.writeFileSync(path.join(dir, 'src', 'parent.ts'), unit('1'));
fs.writeFileSync(path.join(dir, 'src', 'candidate.ts'), unit('2'));
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'thrown-record' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'src', 'parent.ts'), '--candidate', path.join(dir, 'src', 'candidate.ts'), '--unit', 'init', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
const text = JSON.stringify(c ?? {});
if (process.env.LEAN_TEST_SHOW) console.log(c?.verdict, String(c?.reason ?? '').slice(0, 600));
ok(/the test configuration's stand-in for @acme\/core has no export setLogger: src\/test\/core-stub\.ts/.test(text), 'the stop names the test configuration\'s stand-in and the export it lacks');
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`thrown-record-stand-in: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`thrown-record-stand-in: ${checks} checks pass`);
