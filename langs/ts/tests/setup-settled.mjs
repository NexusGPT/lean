#!/usr/bin/env node
// (lane p-load-world, design/setup-settled.md) a setup file's async hook whose rest runs after an await (a write of the
// process's environment, `process.env.MODE = 'test'`) is the setup's work, not the unit's load: the unit, which reads a
// module binding set at load, gets a proposed test. Under the break the rest lands on the module's load trace
// (`loading: set module:process.env.MODE`), closes the load stubs, and the unit is refused.
// `node tests/setup-settled.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-settled-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "settled", "type": "module", "devDependencies": { "vitest": "*" } }\n');
fs.writeFileSync(path.join(dir, 'vitest.config.ts'), "import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { environment: 'node', globals: true, setupFiles: ['./setup.ts'] } });\n");
fs.writeFileSync(path.join(dir, 'setup.ts'), "beforeAll(async () => {\n  await Promise.resolve();\n  process.env.MODE = 'test';\n});\n");
fs.writeFileSync(path.join(dir, 'candidate.ts'), 'let total = 0;\nexport function add(n: number): number {\n  total += n;\n  return total;\n}\n');
const run = () => {
  const out = path.join(dir, 'add.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'setup-settled' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'add', '--n', '10', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const r = run(), records = r?.records ?? [];
const why = JSON.stringify(records.map((x) => x?.reason).filter(Boolean)).slice(0, 400);
ok(r?.verdict === 'NEW', `the unit is NEW (${r?.verdict})`);
ok(!/process\.env\.MODE/.test(JSON.stringify(records)), `no record names the setup hook's write as the unit's load (${why})`);
ok(records.some((x) => x?.kind === 'new:proposed-test') && !records.some((x) => /reached the world/.test(String(x?.reason))), `the unit gets a proposed test and no case reached the world (${why})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`setup-settled: ${failed} check(s) failed`); process.exit(1); }
console.log('setup-settled: 3 checks pass');
