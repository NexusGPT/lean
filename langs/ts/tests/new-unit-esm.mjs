#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) installed ES-module packages on the new-unit path: a package whose
// conditional exports map names an ES module under `import` (its `require` file throws), one that imports a CommonJS
// dependency by default and by name, and one with top-level await (kept a fake). `node tests/new-unit-esm.mjs` passes;
// `--break` runs with new-unit-installed off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-esm-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyesm: '1', esmwrap: '1', tlapkg: '1' } }));
put('node_modules/tinyesm/package.json', JSON.stringify({ name: 'tinyesm', type: 'module', exports: { '.': { types: './index.d.ts', import: './index.js', require: './index.cjs' } } }));
put('node_modules/tinyesm/index.js', "import { size } from './lib/size.js';\nexport function object(shape) { return { shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k); } return { ok: true, keys: size(shape) }; } }; }\n");
put('node_modules/tinyesm/lib/size.js', "export const size = (o) => Object.keys(o).length;\n");
put('node_modules/tinyesm/index.cjs', "throw new Error('the require condition was read');\n");
put('node_modules/tinyesm/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
put('node_modules/cjsdep/package.json', JSON.stringify({ name: 'cjsdep', main: 'index.js' }));
put('node_modules/cjsdep/index.js', "exports.twice = (x) => x * 2;\nexports.base = 3;\n");
put('node_modules/esmwrap/package.json', JSON.stringify({ name: 'esmwrap', type: 'module', main: './index.js', types: './index.d.ts' }));
put('node_modules/esmwrap/index.js', "import dep from 'cjsdep';\nimport { base } from 'cjsdep';\nexport const scaled = (x) => dep.twice(x) + base;\n");
put('node_modules/esmwrap/index.d.ts', 'export declare const scaled: (x: number) => number;\n');
put('node_modules/tlapkg/package.json', JSON.stringify({ name: 'tlapkg', type: 'module', main: './index.js', types: './index.d.ts' }));
put('node_modules/tlapkg/index.js', "export const start = await Promise.resolve(5);\n");
put('node_modules/tlapkg/index.d.ts', 'export declare const start: number;\n');
put('src/parent.ts', 'export const other = 1;\n');
put('src/forms.ts', "import { object } from 'tinyesm';\nimport { scaled } from 'esmwrap';\nconst schema = object({ a: 'number', b: 'string' });\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number; s: number } {\n  const r = schema.parse(v);\n  return { ...r, s: scaled(r.keys) };\n}\n");
put('src/tla.ts', "import { start } from 'tlapkg';\nexport function from(n: number): number {\n  return n + 1;\n}\nexport const first = start;\n");
spawnSync('git', ['init', '-q'], { cwd: root, encoding: 'utf8' });
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') }; // the real graph's attempt (pr.mjs gives it as a second attempt)
const runUnit = (file, unit, outName) => { const o = path.join(root, outName); const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/parent.ts'), '--candidate', path.join(root, file), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 }); let v = null; try { v = JSON.parse(fs.readFileSync(o, 'utf8')); } catch { v = null; } const recs = v?.certificate?.newUnit?.records ?? []; return { v, test: String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? ''), world: JSON.stringify((recs.find((x) => x.kind === 'new:world') ?? {}).rows ?? []), stops: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | '), stderr: String(r.stderr ?? '').slice(-200) }; };
const a = runUnit('src/forms.ts', 'check', 'v1.json');
const saidA = JSON.stringify({ verdict: a.v?.verdict ?? null, world: a.world, stops: a.stops.slice(0, 200), test: a.test.slice(0, 400) });
console.log(`esm unit: ${saidA}`);
ok(a.v?.verdict === 'NEW' && /"name":"tinyesm","at":"load","answer":"installed"/.test(a.world) && /"name":"esmwrap","at":"load","answer":"installed"/.test(a.world), `both ES packages are read from the install (${saidA})`);
ok(/keys: 2/.test(a.test) && /s: 7/.test(a.test) && !/vi\.mock\(["'](?:tinyesm|esmwrap)/.test(a.test), `the written test states what the ES packages compute (keys 2, scaled 7 through the CommonJS dependency) and mocks neither (${saidA})`);
const b = runUnit('src/tla.ts', 'from', 'v2.json');
const saidB = JSON.stringify({ verdict: b.v?.verdict ?? null, world: b.world, stops: b.stops.slice(0, 200) });
console.log(`tla unit: ${saidB}`);
ok(b.v && b.v.verdict === 'NEW' && !/"name":"tlapkg","at":"load","answer":"installed"/.test(b.world), `a package with top-level await keeps its fake and the unit is still read (${saidB})`);
// an ES package that imports a core module lean does not let through (node:fs) is refused alone: the other installed
// ES package of the same load is still read for real
put('node_modules/fsesm/package.json', JSON.stringify({ name: 'fsesm', type: 'module', main: './index.js', types: './index.d.ts' }));
put('node_modules/fsesm/index.js', "import { existsSync } from 'node:fs';\nexport const here = () => existsSync('.');\n");
put('node_modules/fsesm/index.d.ts', 'export declare const here: () => boolean;\n');
put('src/mixed.ts', "import { object } from 'tinyesm';\nimport { here } from 'fsesm';\nconst schema = object({ a: 'number' });\nexport function mixed(v: { a: number }): { ok: boolean; keys: number } {\n  return schema.parse(v);\n}\nexport const probe = here;\n");
const c = runUnit('src/mixed.ts', 'mixed', 'v3.json');
const saidC = JSON.stringify({ verdict: c.v?.verdict ?? null, world: c.world, test: c.test.slice(0, 300) });
console.log(`mixed unit: ${saidC}`);
ok(/"name":"tinyesm","at":"load","answer":"installed"/.test(c.world) && !/"name":"fsesm","at":"load","answer":"installed"/.test(c.world) && /keys: 1/.test(c.test), `a refused ES package stays a fake alone; the other is read for real (${saidC})`);
// the platform rules: createRequire of a sibling installed package loads (modelled, resolved as an import); one of a
// path outside the install keeps that package a fake; node:stream's Transform and the runtime's TransformStream compute
const esm = (name, text) => { put(`node_modules/${name}/package.json`, JSON.stringify({ name, type: 'module', main: './index.js', types: './index.d.ts' })); put(`node_modules/${name}/index.js`, text); };
esm('crpkg', "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\nconst dep = require('cjsdep');\nexport const viaReq = (x) => dep.twice(x);\n");
put('node_modules/crpkg/index.d.ts', 'export declare const viaReq: (x: number) => number;\n');
esm('crout', "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);\nexport const host = require('/etc/hostname');\n");
put('node_modules/crout/index.d.ts', 'export declare const host: string;\n');
esm('strpkg', "import { Transform } from 'node:stream';\nconst t = new Transform({ transform(c, e, cb) { cb(null, c); } });\nexport const pipes = typeof t.pipe;\n");
put('node_modules/strpkg/index.d.ts', 'export declare const pipes: string;\n');
esm('tspkg', "const ts = new TransformStream();\nexport const readable = typeof ts.readable;\n");
put('node_modules/tspkg/index.d.ts', 'export declare const readable: string;\n');
put('src/platform.ts', "import { viaReq } from 'crpkg';\nimport { host } from 'crout';\nimport { pipes } from 'strpkg';\nimport { readable } from 'tspkg';\nexport function platform(n: number): { a: number; p: string; r: string } {\n  return { a: viaReq(n), p: pipes, r: readable };\n}\nexport const where = host;\n");
const d = runUnit('src/platform.ts', 'platform', 'v4.json');
const saidD = JSON.stringify({ verdict: d.v?.verdict ?? null, world: d.world, test: d.test.slice(0, 300) });
console.log(`platform unit: ${saidD}`);
const inst = (n) => new RegExp(`"name":"${n}","at":"load","answer":"installed"`).test(d.world);
ok(inst('crpkg') && inst('strpkg') && inst('tspkg') && !inst('crout') && /p: "function"/.test(d.test) && /r: "object"/.test(d.test), `createRequire of a sibling, node:stream and TransformStream load; createRequire outside the install keeps the fake (${saidD})`);
// the exclusion list's proof: an installed package that calls fetch at load keeps its fake
esm('fetchpkg', "export const asked = fetch('http://lean.invalid/x');\nexport const kind = typeof asked;\n");
put('node_modules/fetchpkg/index.d.ts', 'export declare const asked: unknown;\nexport declare const kind: string;\n');
put('src/fetching.ts', "import { kind } from 'fetchpkg';\nexport function fetched(n: number): string {\n  return `${kind}:${n}`;\n}\n");
const e = runUnit('src/fetching.ts', 'fetched', 'v5.json');
const saidE = JSON.stringify({ verdict: e.v?.verdict ?? null, world: e.world, stops: e.stops.slice(0, 300), test: e.test.slice(0, 400) });
console.log(`fetch unit: ${saidE}`);
ok(e.v?.verdict === 'NEW' && !/"name":"fetchpkg","at":"load","answer":"installed"/.test(e.world), `a package that calls fetch at load keeps its fake (the network is excluded) (${saidE})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-esm: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-esm: 6 checks pass');
