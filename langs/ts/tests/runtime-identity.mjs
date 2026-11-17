#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1) an installed package that checks the
// Node it runs on at load (process.version, process.versions, process.arch, process.release) reads the runtime's own values, and reading its
// functions (process._rawDebug, process.exit, process.cwd) before any call asks the world nothing: the unit gets a written test that passes
// lean's runner model, with no stop naming module:process or module:console. `node tests/runtime-identity.mjs` passes;
// `--break` (core-module-shape off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'runtime-identity-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinylog: '1' } }));
put('node_modules/tinylog/package.json', JSON.stringify({ name: 'tinylog', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinylog/index.js', "var major = Number(String(process.version).slice(1).split('.')[0]);\nvar ok = (major >= 18 ? 1 : 0) + (typeof process.versions.node === 'string' ? 1 : 0) + (typeof process.arch === 'string' ? 1 : 0) + (typeof process.release === 'object' && typeof process._rawDebug === 'function' && typeof process.exit === 'function' && typeof process.cwd === 'function' ? 1 : 0);\nexports.level = function () { return ok; };\n");
put('node_modules/tinylog/index.d.ts', 'export declare function level(): number;\n');
put('src/p.ts', 'export const other = 1;\n');
put('src/lvl.ts', "import { level } from 'tinylog';\nconst base = level() * 10;\nexport function lvl(n: number): number {\n  return base + n;\n}\n");
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'core-module-shape' : null].filter(Boolean).join(',') };
const out = path.join(root, 'v.json');
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, 'src/lvl.ts'), '--unit', 'lvl', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? {};
const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said = JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 300), check: pt.check ?? null, test: String(pt.text ?? '').slice(-200), stderr: String(r.stderr ?? '').slice(-200) });
console.log(`unit: ${said}`);
ok(/lvl\(0\)\)\.toEqual\(40\)/.test(String(pt.text ?? '')) && (pt.check?.passed ?? 0) > 0 && (pt.check?.failed ?? 0) === 0 && !/module:(?:node:)?process/.test(stops), `the runtime's version, versions and arch read at load ask nothing: the test states 40 and passes (${said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`runtime-identity: ${failed} check(s) failed`); process.exit(1); }
console.log('runtime-identity: 1 check passes');
