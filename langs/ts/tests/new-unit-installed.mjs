#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) a new unit whose module builds a schema at load with a package the
// repository installed (CommonJS, computing only) and reads it: the new-unit path loads the package from the install, so
// the schema is the package's own value, the unit's run returns what the package computes, and the reach names no
// "package binding read without a trap". With the switch off the package is the recording fake, as before.
// `node tests/new-unit-installed.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-installed-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyschema: '1' } }));
put('node_modules/tinyschema/package.json', JSON.stringify({ name: 'tinyschema', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyschema/index.js', "exports.object = (shape) => ({ shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k + ' to be a ' + shape[k]); } return { ok: true, keys: Object.keys(shape).length }; } });\n");
put('node_modules/tinyschema/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
put('src/parent.ts', 'export const other = 1;\n');
put('src/candidate.ts', "import { object } from 'tinyschema';\nconst schema = object({ a: 'number', b: 'string' });\nexport const other = 1;\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return schema.parse(v);\n}\n");
const out = path.join(root, 'v.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/parent.ts'), '--candidate', path.join(root, 'src/candidate.ts'), '--unit', 'check', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 240000 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const test = String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said = JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 200), test: test.slice(0, 300), stderr: String(r.stderr ?? '').slice(-200) });
ok(v && v.verdict === 'NEW', `the unit is read as new code (${said})`);
ok(v && !/asked the world|read without a trap|reached the world/.test(stops), `no stop names the package's load as the world's: the schema is the install's own value (${said})`);
ok(/keys: 2/.test(test) && !/vi\.mock\(["']tinyschema/.test(test), `the written test asserts what the installed package computes and mocks no module of it (${said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-installed: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-installed: 3 checks pass');
