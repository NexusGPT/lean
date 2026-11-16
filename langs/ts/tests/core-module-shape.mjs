#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1) an installed package that, while it
// loads, lists the keys of the core modules it requires (an interop copy of require('process'), Object.keys(console)) and
// reads a member Node's module lacks (process.prototype) asks the world nothing: the unit gets a written test that passes
// lean's runner model, with no stop naming module:process or module:console. `node tests/core-module-shape.mjs` passes;
// `--break` (core-module-shape off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'core-shape-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinylog: '1' } }));
put('node_modules/tinylog/package.json', JSON.stringify({ name: 'tinylog', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinylog/index.js', "function copy(m) { var o = {}; for (var k of Object.keys(m)) o[k] = m[k]; return o; }\nvar proc = copy(require('process'));\nvar con = Object.keys(require('console'));\nvar classy = require('process').prototype === undefined;\nexports.level = function () { return (classy ? 1 : 0) + (con.indexOf('log') >= 0 ? 1 : 0) + ('env' in proc ? 1 : 0); };\n");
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
ok(/lvl\(0\)\)\.toEqual\(30\)/.test(String(pt.text ?? '')) && (pt.check?.passed ?? 0) > 0 && (pt.check?.failed ?? 0) === 0 && !/module:(?:node:)?(?:process|console)/.test(stops), `the package's key listing and absent member read at load ask nothing: the test states 30 and passes (${said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`core-module-shape: ${failed} check(s) failed`); process.exit(1); }
console.log('core-module-shape: 1 check passes');
