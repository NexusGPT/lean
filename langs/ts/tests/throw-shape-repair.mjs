#!/usr/bin/env node
// (design/throw-shape-repair.md) a changed line behind a member call on an input member the draws leave absent
// (`ctx.pool.get(id).release()`, `pool` declared without `get`): every input throws "get is not a function" before the
// line; the search now repairs the place that call reaches (a handle at ctx.pool.get) and climbs on.
// `node tests/throw-shape-repair.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const unit = (ret) => `export interface Pool { size: number }\nexport function run(ctx: { name: string; pool: Pool }, id: string): number {\n  const conn = (ctx.pool as any).get(id);\n  const r = conn.release();\n  if (ctx.name === 'main') {\n    return ${ret};\n  }\n  return 0;\n}\n`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'throw-shape-repair-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit('1'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('2'));
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "lean-throw-shape-repair", "private": true }\n');
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'throw-shape-repair' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'run', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
if (process.env.LEAN_TEST_SHOW) console.log(c?.verdict, String(c?.reason ?? '').slice(0, 500));
ok(c?.verdict === 'WITNESS', `the line behind the repaired read is witnessed (verdict ${c?.verdict}: ${String(c?.reason ?? '').slice(0, 200)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`throw-shape-repair: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`throw-shape-repair: ${checks} checks pass`);
