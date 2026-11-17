#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) a checkout whose node_modules is a link to a link to the install (a
// snapshot linked to the checkout, the checkout linked to an install store): the sandboxed child reads every hop, so the
// installed package resolves and is read for real. `node tests/new-unit-linked-install.mjs` passes; `--break` must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'new-unit-linked-install-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const put = (rel, text) => { const f = path.join(base, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
// the install store, a middle checkout holding only a link to it, and the repository linked to the middle one
put('store/node_modules/tinyschema/package.json', JSON.stringify({ name: 'tinyschema', main: 'index.js', types: 'index.d.ts' }));
put('store/node_modules/tinyschema/index.js', "exports.object = (shape) => ({ shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k); } return { ok: true, keys: Object.keys(shape).length }; } });\n");
put('store/node_modules/tinyschema/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
fs.mkdirSync(path.join(base, 'middle'), { recursive: true }); fs.symlinkSync(path.join(base, 'store/node_modules'), path.join(base, 'middle/node_modules'));
put('repo/package.json', JSON.stringify({ name: 'app', dependencies: { tinyschema: '1' } }));
fs.symlinkSync(path.join(base, 'middle/node_modules'), path.join(base, 'repo/node_modules'));
put('repo/src/parent.ts', 'export const other = 1;\n');
put('repo/src/candidate.ts', "import { object } from 'tinyschema';\nconst schema = object({ a: 'number', b: 'string' });\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return schema.parse(v);\n}\n");
spawnSync('git', ['init', '-q'], { cwd: path.join(base, 'repo'), encoding: 'utf8' });
const out = path.join(base, 'v.json');
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') }; // the real graph's attempt (pr.mjs gives it as a second attempt)
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(base, 'repo/src/parent.ts'), '--candidate', path.join(base, 'repo/src/candidate.ts'), '--unit', 'check', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: path.join(base, 'repo'), encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const test = String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const world = JSON.stringify((recs.find((x) => x.kind === 'new:world') ?? {}).rows ?? []);
const said = JSON.stringify({ verdict: v?.verdict ?? null, world, test: test.slice(0, 300), stderr: String(r.stderr ?? '').slice(-200) });
console.log(`linked unit: ${said}`);
ok(v && v.verdict === 'NEW' && /"name":"tinyschema","at":"load","answer":"installed"/.test(world) && /keys: 2/.test(test) && !/vi\.mock\(["']tinyschema/.test(test), `the package behind two links resolves in the sandboxed child and is read for real (${said})`);
fs.rmSync(base, { recursive: true, force: true });
if (failed) { console.log(`new-unit-linked-install: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-linked-install: 1 check passes');
