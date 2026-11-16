#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) environment variables on the new-unit path: a variable neither the
// repository's test configuration nor lean's run defines is unset in the runner, so a module that reads it at load gets a
// written test from its undefined value; a variable the repository's setup file sets reads as set. `node
// tests/new-unit-env.mjs` passes; `--break` (new-unit-installed off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-env-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^2.0.0' } }));
put('vitest.config.ts', "import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { environment: 'node', setupFiles: ['./test/setup.ts'] } });\n");
put('test/setup.ts', "process.env.MODE_FROM_SETUP = 'fast';\n");
put('src/parent.ts', 'export const other = 1;\n');
put('src/unset.ts', "const LOG_FILE = process.env.APP_DEBUG_LOG_FILE;\nexport function label(n: number): string {\n  return LOG_FILE ? `log:${n}` : `plain:${n}`;\n}\n");
put('src/configured.ts', "const MODE = process.env.MODE_FROM_SETUP;\nexport function mode(n: number): string {\n  return `${MODE ?? 'none'}:${n}`;\n}\n");
spawnSync('git', ['init', '-q'], { cwd: root, encoding: 'utf8' });
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') };
const runUnit = (file, unit, outName) => { const o = path.join(root, outName); spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/parent.ts'), '--candidate', path.join(root, file), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 }); let v = null; try { v = JSON.parse(fs.readFileSync(o, 'utf8')); } catch { v = null; } const recs = v?.certificate?.newUnit?.records ?? []; return { v, test: String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? ''), stops: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ') }; };
const a = runUnit('src/unset.ts', 'label', 'v1.json');
const saidA = JSON.stringify({ verdict: a.v?.verdict ?? null, stops: a.stops.slice(0, 200), test: a.test.slice(0, 400) });
console.log(`unset unit: ${saidA}`);
ok(a.v?.verdict === 'NEW' && !/asked the world|read without a trap/.test(a.stops) && /plain:0/.test(a.test) && /\/\/ ran with APP_DEBUG_LOG_FILE unset, as the repository's test configuration leaves it/.test(a.test) && !/vi\.stubEnv|process\.env\.APP_DEBUG_LOG_FILE\s*=/.test(a.test), `a variable no configuration defines reads unset: the test states plain:0 and sets nothing (${saidA})`);
const b = runUnit('src/configured.ts', 'mode', 'v2.json');
const saidB = JSON.stringify({ verdict: b.v?.verdict ?? null, stops: b.stops.slice(0, 200), test: b.test.slice(0, 300) });
console.log(`configured unit: ${saidB}`);
ok(b.v?.verdict === 'NEW' && /fast:0/.test(b.test), `a variable the setup file sets reads as set: the test states fast:0 (${saidB})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-env: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-env: 2 checks pass');
