#!/usr/bin/env node
// (m-hard-ask, design/decorator-call-shape.md) a static member's decorator is called with the CLASS as its target; a call
// whose first argument is any other function, a stand-in of lean's above all, is a call, answered by a handle. A factory
// handed lean's handle and a string (`Timed(Container.get(Logger), 'Slow database query')`, a decorator factory built at
// load) was read as a static member's decorator call and answered nothing, so the module's binding was undefined and the
// test file did not load ("TimedQuery is not a function"): n8n#41862's WorkflowRepository.findInFoldersForTransfer lost
// its test on batch 16. Here: the written stand-in's text (handleStub), and pr.mjs (the entry point) on a unit whose
// module builds its helper that way at load and keeps using it.
// `node tests/decorator-class-target.mjs` passes; `--break` (LEAN_BREAK=decorator-class-target) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'decorator-class-target'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const attempt = (f) => { try { return { v: f() }; } catch (e) { return { e: String(e?.message ?? e) }; } };
async function moduleOf(text, D) { let factory = null; const api = { mock: (_s, f) => { factory = f; }, fn: () => function () {}, importActual: async () => ({}), requireActual: () => ({}) }; new Function(D, text)(api); return await factory(); }
for (const D of ['vi', 'jest']) {
  const mod = await moduleOf(handleStub('kit', new Set(['Timed', 'Container', 'Column']), new Set(), D, false), D);
  const f = attempt(() => mod.Timed(mod.Container.get(function Logger() {}), 'Slow database query'));
  ok(typeof f.v === 'function', `${D}: a factory handed lean's handle and a string answers a callable handle (${f.e ?? typeof f.v})`);
  // the decorator calls stay what they were: a static member's (the class, its key, its descriptor) answers nothing
  class T { static s() { return 3; } }
  const st = attempt(() => mod.Column(T, 's', Object.getOwnPropertyDescriptor(T, 's')));
  ok(st.v === undefined && !st.e, `${D}: a static member's decorator (the class, its key, its descriptor) answers nothing (${st.e ?? typeof st.v})`);
}
// the entry point: a module that builds its decorator at load from the package's factory and decorates the unit's method with it
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'decorator-class-target-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', scripts: { test: 'vitest run' }, dependencies: { 'timer-kit': '1' }, devDependencies: { vitest: '3' } }));
put('node_modules/left-pad/package.json', JSON.stringify({ name: 'left-pad', version: '1.0.0', main: 'index.js' }));
put('node_modules/left-pad/index.js', 'module.exports = (s) => s;\n');
put('.gitignore', 'node_modules\n');
put('src/keep.ts', 'export const keep = 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base'); const base = git('rev-parse', 'HEAD').stdout.trim();
put('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', experimentalDecorators: true, strict: false } }));
put('src/timing.ts', "import { Timed, Container } from 'timer-kit';\nclass Logger {}\nconst TimedQuery = Timed(Container.get(Logger), 'Slow query');\nexport class Repo {\n  @TimedQuery()\n  countAll(xs: number[]): number {\n    return xs.length > 2 ? xs.length : 0;\n  }\n}\n");
git('add', '-A'); git('commit', '-q', '-m', 'head'); const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env: process.env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const row = rows.find((x) => x && String(x.file).endsWith('timing.ts') && x.unit === 'Repo.countAll' && !x.caller);
const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
const cov = (row?.records ?? []).filter((x) => x?.kind === 'new:coverage').map((x) => String(x.reason ?? '').slice(0, 220));
console.log(`row ${JSON.stringify({ verdict: row?.verdict ?? null, check: t?.check ?? null, coverage: cov })}`);
ok(!!t && (t.check?.passed ?? 0) > 0 && (t.check?.failed ?? 0) === 0, `the unit gets a test that passes lean's runner model (${JSON.stringify(t?.check ?? cov)})`);
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`decorator-class-target: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`decorator-class-target: ${all} checks pass`);
