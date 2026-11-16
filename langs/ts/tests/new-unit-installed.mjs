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
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-unit-installed' : null].filter(Boolean).join(',') }; // the real graph's attempt (pr.mjs gives it as a second attempt)
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/parent.ts'), '--candidate', path.join(root, 'src/candidate.ts'), '--unit', 'check', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 240000 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const recs = v?.certificate?.newUnit?.records ?? [];
const test = String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const stops = recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const said = JSON.stringify({ verdict: v?.verdict ?? null, stops: stops.slice(0, 200), test: test.slice(0, 300), stderr: String(r.stderr ?? '').slice(-200) });
ok(v && v.verdict === 'NEW', `the unit is read as new code (${said})`);
ok(v && !/asked the world|read without a trap|reached the world/.test(stops), `no stop names the package's load as the world's: the schema is the install's own value (${said})`);
ok(/keys: 2/.test(test) && !/vi\.mock\(["']tinyschema/.test(test), `the written test asserts what the installed package computes and mocks no module of it (${said})`);
// (the record rule) a package whose class gives each instance its own methods, each returning a new instance with a
// large graph: the drives of those methods are found nowhere by a walk into the package's values, so the run ends
// within its bound; before the rule every drive's route search walked the outcome and every earlier drive's result
put('node_modules/biggraph/package.json', JSON.stringify({ name: 'biggraph', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/biggraph/index.js', "const rows = (n) => { const out = []; for (let i = 0; i < n; i++) out.push({ i, leaf: { v: i } }); return out; };\nconst NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't'];\nclass Schema { constructor(def) { this.def = def; for (const m of NAMES) this[m] = (x) => new Schema({ of: m, x: typeof x === 'number' ? x : 0, rows: rows(1000) }); } }\nexports.Schema = Schema;\nexports.schema = () => new Schema({ rows: rows(1000) });\n");
put('node_modules/biggraph/index.d.ts', 'export declare class Schema { def: unknown; [m: string]: unknown }\nexport declare function schema(): Schema;\n');
put('src/graph.ts', "import { schema } from 'biggraph';\nconst s = schema();\nexport function build(n: number): { s: unknown; n: number } {\n  return { s, n: n + 1 };\n}\n");
put('src/graph-parent.ts', 'export const other = 1;\n');
const out2 = path.join(root, 'v2.json');
const t0 = Date.now();
const r2 = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/graph-parent.ts'), '--candidate', path.join(root, 'src/graph.ts'), '--unit', 'build', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out2], { env, cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 });
let v2 = null; try { v2 = JSON.parse(fs.readFileSync(out2, 'utf8')); } catch { v2 = null; }
const said2 = JSON.stringify({ verdict: v2?.verdict ?? null, reason: String(v2?.reason ?? '').slice(0, 200), seconds: Math.round((Date.now() - t0) / 1000), stderr: String(r2.stderr ?? '').slice(-200) });
ok(v2 && v2.verdict === 'NEW' && !/runner-bound/.test(String(v2.reason ?? '')), `a unit that returns an installed package's value with per-instance methods is decided within its bound (${said2})`);
console.log(`graph unit: ${said2}`);
// a package that keeps its registry on the global object (`globalThis.__x ?? (globalThis.__x = …)`): the absent global
// is absent for the package's own code, so its load asks the world nothing
put('node_modules/tinyreg/package.json', JSON.stringify({ name: 'tinyreg', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyreg/index.js', "var _a;\n(_a = globalThis).__tinyreg ?? (_a.__tinyreg = { base: 40 });\nexports.reg = globalThis.__tinyreg;\nexports.plus = (x) => x + exports.reg.base;\n");
put('node_modules/tinyreg/index.d.ts', 'export declare const reg: { base: number };\nexport declare function plus(x: number): number;\n');
put('src/reg.ts', "import { plus } from 'tinyreg';\nexport function add2(x: number): number {\n  return plus(x) + 2;\n}\n");
const out3 = path.join(root, 'v3.json');
const r3 = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/graph-parent.ts'), '--candidate', path.join(root, 'src/reg.ts'), '--unit', 'add2', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out3], { env, cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 });
let v3 = null; try { v3 = JSON.parse(fs.readFileSync(out3, 'utf8')); } catch { v3 = null; }
const recs3 = v3?.certificate?.newUnit?.records ?? [];
const stops3 = recs3.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason ?? '')).join(' | ');
const test3 = String((recs3.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '');
const said3 = JSON.stringify({ verdict: v3?.verdict ?? null, stops: stops3.slice(0, 300), test: test3.slice(0, 200), stderr: String(r3.stderr ?? '').slice(-200) });
console.log(`reg unit: ${said3}`);
ok(v3 && v3.verdict === 'NEW' && !/asked the world|read without a trap|reached the world/.test(stops3) && /toEqual\(42\)/.test(test3) && !/global:__tinyreg/.test(test3), `a package's own global registry is the package's: the written test states what it computes (add2(0) is 42), never a world handle (${said3})`);
// (the binding rule) a unit that returns a schema another module of the repository built at load with the installed
// package, beside a value it computes: the written test states the schema by importing its binding (identity), the
// computed part as a literal, mocks no module of the package, and its mutants are scored. Both directions: a schema the
// unit builds on each call is the same as no binding, so no binding is imported for it
put('src/forms.ts', "import { object } from 'tinyschema';\nexport const userSchema = object({ a: 'number', b: 'string' });\n");
put('src/useForm.ts', "import { object } from 'tinyschema';\nimport { userSchema } from './forms';\nexport function useForm(data?: { a?: number }): { schema: unknown; defaults: { a: number } } {\n  return { schema: userSchema, defaults: { a: data?.a ?? 30 } };\n}\nexport function freshForm(n: number): { schema: unknown; n: number } {\n  return { schema: object({ a: 'number' }), n: n + 1 };\n}\n");
const runUnit = (unit, outName) => { const o = path.join(root, outName); spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/graph-parent.ts'), '--candidate', path.join(root, 'src/useForm.ts'), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o], { env, cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 }); let x = null; try { x = JSON.parse(fs.readFileSync(o, 'utf8')); } catch { x = null; } const rs = x?.certificate?.newUnit?.records ?? []; const pt = rs.find((y) => y.kind === 'new:proposed-test') ?? {}; return { v: x, test: String(pt.text ?? ''), mutants: pt.mutants ?? null, check: pt.check ?? null }; };
const u5 = runUnit('useForm', 'v5.json');
const said5 = JSON.stringify({ verdict: u5.v?.verdict ?? null, mutants: u5.mutants && { planted: u5.mutants.planted, killed: u5.mutants.killed }, check: u5.check, test: u5.test.slice(0, 500) });
console.log(`binding unit: ${said5}`);
ok(/import \{ userSchema \} from/.test(u5.test) && /schema: userSchema/.test(u5.test) && !/vi\.mock\(["']tinyschema/.test(u5.test) && u5.mutants?.planted > 0 && u5.mutants.killed === u5.mutants.planted && u5.check?.passed > 0 && u5.check.failed === 0, `an outcome value identical to a repository binding is stated by importing it, the rest as a literal, every mutant killed (${said5})`);
const u6 = runUnit('freshForm', 'v6.json');
const said6 = JSON.stringify({ verdict: u6.v?.verdict ?? null, test: u6.test.slice(0, 400) });
console.log(`fresh unit: ${said6}`);
ok(u6.v && !/import \{ userSchema \}/.test(u6.test), `a value the unit builds on each call is no binding: none is imported for it (${said6})`);
// (the record's closure) a callback the unit passes into the installed package, which keeps it inside the bound value and
// nowhere else: the function is the unit's own code (its text is the unit's file's), so its drive stays in the record and
// the written test reaches it through the binding's import
put('node_modules/tinyreg2/package.json', JSON.stringify({ name: 'tinyreg2', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyreg2/index.js', "exports.registry = () => { const fns = []; return { fns, add(fn) { fns.push(fn); return fns.length; }, size() { return fns.length; } }; };\n");
put('node_modules/tinyreg2/index.d.ts', 'export declare function registry(): { fns: Array<(x: number) => number>; add(fn: (x: number) => number): number; size(): number };\n');
put('src/regs.ts', "import { registry } from 'tinyreg2';\nexport const reg = registry();\n");
put('src/track.ts', "import { reg } from './regs';\nexport function track(n: number): { reg: typeof reg; added: number } {\n  const scale = (x: number) => x * n + 1;\n  const added = reg.add(scale);\n  return { reg, added };\n}\n");
const o8 = path.join(root, 'v8.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/graph-parent.ts'), '--candidate', path.join(root, 'src/track.ts'), '--unit', 'track', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', o8], { env, cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600000 });
let v8 = null; try { v8 = JSON.parse(fs.readFileSync(o8, 'utf8')); } catch { v8 = null; }
const pt8 = (v8?.certificate?.newUnit?.records ?? []).find((y) => y.kind === 'new:proposed-test') ?? {};
const test8 = String(pt8.text ?? '');
const said8 = JSON.stringify({ verdict: v8?.verdict ?? null, drives: pt8.drives ?? null, mutants: pt8.mutants && { planted: pt8.mutants.planted, killed: pt8.mutants.killed }, test: test8.slice(0, 700) });
console.log(`callback unit: ${said8}`);
ok(/import \{ reg \} from/.test(test8) && /reg\.fns\[0\]\(/.test(test8) && pt8.mutants?.planted > 0 && pt8.mutants.killed === pt8.mutants.planted, `a callback the unit passed into the package, which only the bound value holds, is still driven: the test reaches it through the import (${said8})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`new-unit-installed: ${failed} check(s) failed`); process.exit(1); }
console.log('new-unit-installed: 8 checks pass');
