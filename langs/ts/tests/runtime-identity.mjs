#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1):
// 1. an installed package that checks the Node it runs on at load (process.version, process.versions, process.arch) reads
//    the runtime's own values and asks the world nothing; the checker pins a Node release per repository, so the unit,
//    whose value derives from them, gets no written test, and the row names the reads;
// 2. a package that reads process functions at load (process._rawDebug, process.exit, process.cwd) before any call asks
//    nothing, and its unit gets a test that passes lean's runner model.
// `node tests/runtime-identity.mjs` passes; `--break` (runtime-identity off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'runtime-identity-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinynode: '1', tinyfns: '1' } }));
put('node_modules/tinynode/package.json', JSON.stringify({ name: 'tinynode', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinynode/index.js', "var major = Number(String(process.version).slice(1).split('.')[0]);\nvar ok = (major >= 18 ? 1 : 0) + (typeof process.versions.node === 'string' ? 1 : 0) + (typeof process.arch === 'string' ? 1 : 0);\nexports.level = function () { return ok; };\n");
put('node_modules/tinynode/index.d.ts', 'export declare function level(): number;\n');
put('node_modules/tinyfns/package.json', JSON.stringify({ name: 'tinyfns', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyfns/index.js', "var ok = (typeof process._rawDebug === 'function' ? 1 : 0) + (typeof process.exit === 'function' ? 1 : 0) + (typeof process.cwd === 'function' ? 1 : 0);\nexports.level = function () { return ok; };\n");
put('node_modules/tinyfns/index.d.ts', 'export declare function level(): number;\n');
put('src/p.ts', 'export const other = 1;\n');
put('src/lvl.ts', "import { level } from 'tinynode';\nconst base = level() * 10;\nexport function lvl(n: number): number {\n  return base + n;\n}\n");
put('src/fns.ts', "import { level } from 'tinyfns';\nconst base = level() * 10;\nexport function fns(n: number): number {\n  return base + n;\n}\n");
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'runtime-identity' : null].filter(Boolean).join(',') };
const runUnit = (file, unit) => {
  const out = path.join(root, `${unit}.json`);
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, file), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  const recs = v?.certificate?.newUnit?.records ?? [];
  const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? null;
  const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
  return { v, pt, stops, said: JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 400), check: pt?.check ?? null, test: String(pt?.text ?? '').slice(-160), stderr: String(r.stderr ?? '').slice(-160) }) };
};
const a = runUnit('src/lvl.ts', 'lvl');
console.log(`identity unit: ${a.said}`);
ok(!a.pt && /the run read the runtime's process\.arch, process\.version, process\.versions/.test(a.stops) && !/get module:(?:node:)?process\.(?:version|versions|arch)\b/.test(a.stops), `a unit whose value derives from the runtime's identity gets no test, and the row names the reads, none of them a request (${a.said})`);
const b = runUnit('src/fns.ts', 'fns');
console.log(`function-read unit: ${b.said}`);
ok(/fns\(0\)\)\.toEqual\(30\)/.test(String(b.pt?.text ?? '')) && (b.pt?.check?.passed ?? 0) > 0 && (b.pt?.check?.failed ?? 0) === 0 && !/module:(?:node:)?process/.test(b.stops), `reading process functions at load before any call asks nothing: the test states 30 and passes (${b.said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`runtime-identity: ${failed} check(s) failed`); process.exit(1); }
console.log('runtime-identity: 2 checks pass');
