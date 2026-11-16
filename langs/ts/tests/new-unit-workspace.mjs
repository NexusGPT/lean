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
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') };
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
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-workspace: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-workspace: 4 checks pass');
