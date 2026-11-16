#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) a new unit whose module builds a constant at load from a package of the
// repository's own workspace: with the repository installed (a node_modules at its root), the new-unit path loads the
// workspace package's source as the repository's code, as the package manager links it, so the load asks the world
// nothing and the written test states what the source computes. `node tests/new-unit-workspace.mjs` passes; `--break`
// runs with the switch new-unit-installed off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-workspace-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'mono', private: true, workspaces: ['packages/*'] }));
put('packages/shared/package.json', JSON.stringify({ name: '@ws/shared', version: '1.0.0', main: 'src/index.ts', types: 'src/index.ts' }));
put('packages/shared/src/index.ts', "export const LEVELS = ['low', 'mid', 'high'] as const;\n");
put('packages/app/package.json', JSON.stringify({ name: '@ws/app', version: '1.0.0', dependencies: { '@ws/shared': 'workspace:*', '@ws/patched': 'workspace:*' } }));
put('packages/app/tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2020' } }));
put('packages/app/src/parent.ts', 'export const other = 1;\n');
put('packages/app/src/levels.ts', "import { LEVELS } from '@ws/shared';\nconst UPPER = LEVELS.filter((l) => l !== 'low');\nexport function firstLevel(): string {\n  return UPPER[0];\n}\n");
spawnSync('git', ['init', '-q'], { cwd: root, encoding: 'utf8' }); // the checkout: its root is the repository's
fs.mkdirSync(path.join(root, 'node_modules/@ws'), { recursive: true });
fs.symlinkSync(path.join(root, 'packages/shared'), path.join(root, 'node_modules/@ws/shared'));
const out = path.join(root, 'v.json');
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') }; // the real graph's attempt (pr.mjs gives it as a second attempt)
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'packages/app/src/parent.ts'), '--candidate', path.join(root, 'packages/app/src/levels.ts'), '--unit', 'firstLevel', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const test = String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said = JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 300), test: test.slice(0, 300), stderr: String(r.stderr ?? '').slice(-300) });
console.log(`workspace unit: ${said}`);
ok(v && v.verdict === 'NEW', `the unit is read as new code (${said})`);
ok(v && !/asked the world|read without a trap|reached the world/.test(stops), `no stop names the workspace package's load as the world's (${said})`);
ok(/toEqual\("mid"\)|toBe\("mid"\)/.test(test) && !/vi\.mock\(["']@ws\/shared/.test(test), `the written test states what the workspace source computes and mocks no module of it (${said})`);
// a workspace source whose evaluation meets a fake (it patches a prototype through a plugin the install lacks): the
// source cannot load, so the package is the recording fake again, as before the rule, and the unit is read as before
put('packages/patched/package.json', JSON.stringify({ name: '@ws/patched', version: '1.0.0', main: 'src/index.ts', types: 'src/index.ts', dependencies: { 'array-plugin': '1' } }));
put('packages/patched/src/index.ts', "import { patchArrays } from 'array-plugin';\npatchArrays(Array.prototype);\nexport const DOUBLED: number[] = ([1, 2] as any).doubled();\n");
put('packages/patched/src/array-plugin.d.ts', "declare module 'array-plugin' { export function patchArrays(p: unknown): void; }\n");
fs.symlinkSync(path.join(root, 'packages/patched'), path.join(root, 'node_modules/@ws/patched'));
put('packages/app/src/doubled.ts', "import { DOUBLED } from '@ws/patched';\nexport function count(n: number): number {\n  return DOUBLED.length + n;\n}\n");
const out2 = path.join(root, 'v2.json');
const r2 = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'packages/app/src/parent.ts'), '--candidate', path.join(root, 'packages/app/src/doubled.ts'), '--unit', 'count', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out2], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v2 = null; try { v2 = JSON.parse(fs.readFileSync(out2, 'utf8')); } catch { v2 = null; }
const said2 = JSON.stringify({ verdict: v2?.verdict ?? null, reason: String(v2?.reason ?? '').slice(0, 300), stderr: String(r2.stderr ?? '').slice(-200) });
console.log(`patched unit: ${said2}`);
ok(v2 && v2.verdict === 'NEW', `a workspace source that cannot evaluate is the fake again: the unit is read as new code, not ASK (${said2})`);
// an import inside a workspace source is resolved and admitted from that source's own package folder: the workspace
// package depends on an installed computing package that only its own node_modules holds
put('packages/schemas/package.json', JSON.stringify({ name: '@ws/schemas', version: '1.0.0', main: 'src/index.ts', types: 'src/index.ts', dependencies: { tinyschema: '1' } }));
put('packages/schemas/src/index.ts', "import { object } from 'tinyschema';\nexport const userSchema = object({ a: 'number', b: 'string' });\n");
put('packages/schemas/src/tinyschema.d.ts', "declare module 'tinyschema' { export function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } }; }\n");
put('packages/schemas/node_modules/tinyschema/package.json', JSON.stringify({ name: 'tinyschema', main: 'index.js' }));
put('packages/schemas/node_modules/tinyschema/index.js', "exports.object = (shape) => ({ shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k); } return { ok: true, keys: Object.keys(shape).length }; } });\n");
fs.symlinkSync(path.join(root, 'packages/schemas'), path.join(root, 'node_modules/@ws/schemas'));
put('packages/app/src/check.ts', "import { userSchema } from '@ws/schemas';\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return userSchema.parse(v);\n}\n");
const out3 = path.join(root, 'v3.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'packages/app/src/parent.ts'), '--candidate', path.join(root, 'packages/app/src/check.ts'), '--unit', 'check', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out3], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v3 = null; try { v3 = JSON.parse(fs.readFileSync(out3, 'utf8')); } catch { v3 = null; }
const recs3 = v3?.certificate?.newUnit?.records ?? [];
const test3 = String((recs3.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const stops3 = recs3.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said3 = JSON.stringify({ verdict: v3?.verdict ?? null, stops: stops3.slice(0, 300), test: test3.slice(0, 300) });
console.log(`nested unit: ${said3}`);
ok(v3 && v3.verdict === 'NEW' && !/asked the world|read without a trap|reached the world/.test(stops3) && /keys: 2/.test(test3) && !/vi\.mock\(["']tinyschema/.test(test3), `a package a workspace source imports is admitted from that source's own folder: no stop, the test states what it computes (${said3})`);
// the same, with the workspace package's node_modules a link to an install store outside the checkout (as the passes link
// installs): the sandboxed child reads that folder too, though it is on no walk up from the unit's file
const store = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-workspace-store-'));
fs.mkdirSync(path.join(store, 'node_modules'), { recursive: true });
fs.cpSync(path.join(root, 'packages/schemas/node_modules/tinyschema'), path.join(store, 'node_modules/tinyschema'), { recursive: true });
put('packages/linked/package.json', JSON.stringify({ name: '@ws/linked', version: '1.0.0', main: 'src/index.ts', types: 'src/index.ts', dependencies: { tinyschema: '1' } }));
put('packages/linked/src/index.ts', "import { object } from 'tinyschema';\nexport const pairSchema = object({ a: 'number', b: 'string' });\n");
put('packages/linked/src/tinyschema.d.ts', "declare module 'tinyschema' { export function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } }; }\n");
fs.symlinkSync(path.join(store, 'node_modules'), path.join(root, 'packages/linked/node_modules'));
fs.symlinkSync(path.join(root, 'packages/linked'), path.join(root, 'node_modules/@ws/linked'));
put('packages/app/src/pair.ts', "import { pairSchema } from '@ws/linked';\nexport function pair(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return pairSchema.parse(v);\n}\n");
const out4 = path.join(root, 'v4.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'packages/app/src/parent.ts'), '--candidate', path.join(root, 'packages/app/src/pair.ts'), '--unit', 'pair', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out4], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v4 = null; try { v4 = JSON.parse(fs.readFileSync(out4, 'utf8')); } catch { v4 = null; }
const recs4 = v4?.certificate?.newUnit?.records ?? [];
const test4 = String((recs4.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const stops4 = recs4.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said4 = JSON.stringify({ verdict: v4?.verdict ?? null, stops: stops4.slice(0, 300), test: test4.slice(0, 300) });
console.log(`linked workspace unit: ${said4}`);
ok(v4 && v4.verdict === 'NEW' && !/asked the world|read without a trap|reached the world/.test(stops4) && /keys: 2/.test(test4) && !/vi\.mock\(["']tinyschema/.test(test4), `a workspace package whose node_modules links outside the checkout still admits its package in the sandboxed child (${said4})`);
// an installed ES package that throws while it loads, beside a workspace source in the same load: only the package
// whose code threw (its folder on the error's stack) becomes the fake; the workspace source stays the repository's code
put('node_modules/badesm/package.json', JSON.stringify({ name: 'badesm', type: 'module', main: './index.js', types: './index.d.ts' }));
put('node_modules/badesm/index.js', "export const tag = (() => { throw new Error('this package cannot start here'); })();\n");
put('node_modules/badesm/index.d.ts', 'export declare const tag: string;\n');
put('packages/app/src/both.ts', "import { LEVELS } from '@ws/shared';\nimport { tag } from 'badesm';\nconst UPPER = LEVELS.filter((l) => l !== 'low');\nexport function topLevel(): string {\n  return UPPER[UPPER.length - 1];\n}\nexport const label = tag;\n");
const out5 = path.join(root, 'v5.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'packages/app/src/parent.ts'), '--candidate', path.join(root, 'packages/app/src/both.ts'), '--unit', 'topLevel', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out5], { env, cwd: root, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v5 = null; try { v5 = JSON.parse(fs.readFileSync(out5, 'utf8')); } catch { v5 = null; }
const recs5 = v5?.certificate?.newUnit?.records ?? [];
const test5 = String((recs5.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const said5 = JSON.stringify({ verdict: v5?.verdict ?? null, test: test5.slice(0, 300) });
console.log(`thrown package unit: ${said5}`);
ok(v5 && v5.verdict === 'NEW' && /toEqual\("high"\)/.test(test5) && !/vi\.mock\(["']@ws\/shared/.test(test5), `a package that throws at load is the fake alone: the workspace source beside it stays real (${said5})`);
fs.rmSync(store, { recursive: true, force: true });
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-workspace: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-workspace: 7 checks pass');
