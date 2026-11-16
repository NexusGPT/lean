#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) a module binding whose declared type is a function, read as a value
// (put into a dependencies object): the read is no request of the world; the unit is read with no stop naming it.
// `node tests/handed-function-binding.mjs` passes; `--break` (handed-function-binding off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handed-function-binding-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app' }));
put('src/parent.ts', 'export const other = 1;\n');
put('src/deps.ts', "import { randomUUID } from 'node:crypto';\nexport interface Deps { label: string; randomId: () => string }\nexport function defaultDeps(label: string): Deps {\n  return { label: label.trim(), randomId: randomUUID };\n}\n");
spawnSync('git', ['init', '-q'], { cwd: root, encoding: 'utf8' });
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'handed-function-binding' : null].filter(Boolean).join(',') };
const o = path.join(root, 'v.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/parent.ts'), '--candidate', path.join(root, 'src/deps.ts'), '--unit', 'defaultDeps', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v = null; try { v = JSON.parse(fs.readFileSync(o, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said = JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 300) });
console.log(`handed unit: ${said}`);
ok(v?.verdict === 'NEW' && !/binding `randomUUID` is read without a trap/.test(stops), `a function binding read as a value is no read without a trap (${said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`handed-function-binding: ${failed} check(s) failed`); process.exit(1); }
console.log('handed-function-binding: 1 check passes');
