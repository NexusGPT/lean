#!/usr/bin/env node
// (m-hard-ask, design/test-placement.md) a written test is placed where the package's own runner selects a test, one
// selection reading per runner row: jest (a project's roots, testMatch/testRegex, testPathIgnorePatterns), vitest (include,
// exclude, dir), mocha (spec, its extensions, ignore), node:test (the test command's file or glob operands, else Node's
// default names). One fixture per row, each with an added unit outside its runner's selection: lean's test (pr.mjs, the
// entry point) goes to the nearest folder of the package's selected tests, named so the runner selects it, its import of
// the unit written from there; it passes lean's runner model; and the real runner runs it where machine 1 holds one (jest
// and vitest from stored installs, node:test as node itself; no mocha install is stored: said so). Before, each test sat
// beside its unit and the runner found no test.
// `node tests/test-placement.mjs` passes; `--break` (LEAN_BREAK=test-placement) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'test-placement-'));
const CLAMP_CJS = "function clamp(n, lo, hi) {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\nmodule.exports = { clamp };\n";
const CLAMP_ESM = "export function clamp(n, lo, hi) {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\n";
// one row's fixture: the base files, the added unit, lean's run, its written test
function scenario(name, baseFiles, unitRel, unitText) {
  const repo = path.join(top, name);
  const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  for (const [rel, t] of Object.entries({ '.gitignore': 'node_modules\n', ...baseFiles })) put(rel, t);
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  put(unitRel, unitText); git('add', '-A'); git('commit', '-q', '-m', 'head');
  const head = git('rev-parse', 'HEAD').stdout.trim();
  const out = path.join(top, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'test-placement' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(top, `${name}.md`), '--runs-dir', path.join(top, `runs-${name}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  fs.writeFileSync(path.join(top, `${name}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
  const row = rows.find((x) => x && String(x.file).endsWith(path.basename(unitRel)) && x.unit === 'clamp' && !x.caller);
  const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
  console.log(`${name}: ${JSON.stringify({ verdict: row?.verdict ?? null, reason: t ? undefined : String(row?.reason ?? (row?.records ?? []).find((x) => x?.kind === 'new:coverage')?.reason ?? '').slice(0, 160), file: t?.file ?? null, placement: t?.placement ?? null, check: t?.check ?? null, imports: String(t?.text ?? '').split('\n').filter((l) => /require\(|from /.test(l)).map((l) => l.slice(0, 90)) })}`);
  return { repo, t };
}
// the package's own run of its runner (its selection, no file named), from a stored install (node_modules linked whole), or
// node itself: the written test is among what it runs only where the runner selects it
function real(name, repo, t, nm, args, okRe) {
  if (!t) return;
  if (nm && !fs.existsSync(path.join(repo, 'node_modules'))) fs.symlinkSync(nm, path.join(repo, 'node_modules'));
  const file = path.join(repo, t.file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, String(t.text));
  const j = spawnSync(process.execPath, args(file), { cwd: repo, encoding: 'utf8', timeout: 240000 });
  const said = `${j.stdout}\n${j.stderr}`.split('\n').filter((l) => /Tests?|No test|pass|fail|●|Cannot|Error/.test(l)).slice(0, 6).join(' | ');
  console.log(`${name} real runner: exit ${j.status} | ${said}`);
  ok(j.status === 0 && okRe.test(`${j.stdout}\n${j.stderr}`.replace(/\x1b\[[0-9;]*m/g, '')), `${name}: the real runner selects the written test and runs it (${said})`);
}
const stored = (rel) => ['/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules', '/root/da-installs/oracles/0df0194cf02d6e3f70ca4601/tree/node_modules'].find((x) => fs.existsSync(path.join(x, rel)));

// jest: a project that ignores `fixtures` and selects __tests__/**/*-test.js
{
  const { repo, t } = scenario('jest', {
    'package.json': JSON.stringify({ name: 'placed-jest', private: true, scripts: { test: 'jest' }, devDependencies: { jest: '29' }, jest: { testEnvironment: 'node', testMatch: ['**/__tests__/**/*-test.js'], testPathIgnorePatterns: ['/node_modules/', 'fixtures'] } }),
    'babel.config.js': "module.exports = { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] };\n", // the package's own transform, as a repository whose tests use import syntax holds one
    'src/__tests__/existing-test.js': "const { one } = require('../one');\ntest('one', () => { expect(one()).toBe(1); });\n",
    'src/one.js': 'exports.one = () => 1;\n',
  }, 'src/fixtures/compiler/clamp.js', CLAMP_CJS);
  ok(!!t && /^src\/__tests__\/clamp\.clamp\.[^/]*-test\.js$/.test(String(t.file)), `jest: the test goes beside the package's selected tests, named so its projects select it (${t?.file})`);
  ok(!!t && /(['"])\.\.\/fixtures\/compiler\/clamp(?:\.js)?\1/.test(String(t.text)), 'jest: its import of the unit is written from its place');
  ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `jest: lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
  const nm = process.env.LEAN_JEST_MODULES ?? stored('jest/package.json');
  if (!nm) console.log('jest: no jest install stored: the real-runner check is skipped'); else real('jest', repo, t, nm, () => [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', repo], /Tests:\s+5 passed/); // the package's own run: 1 existing case and the written 3
}
// vitest: include only tests/**/*.test.mjs
{
  const { repo, t } = scenario('vitest', {
    'package.json': JSON.stringify({ name: 'placed-vitest', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '3' } }),
    'vitest.config.mjs': "export default { test: { include: ['tests/**/*.test.mjs'] } };\n",
    'tests/one.test.mjs': "import { expect, test } from 'vitest';\nimport { one } from '../src/one.mjs';\ntest('one', () => { expect(one()).toBe(1); });\n",
    'src/one.mjs': 'export const one = () => 1;\n',
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^tests\/clamp\.clamp\.[^/]*\.test\.mjs$/.test(String(t.file)), `vitest: the test goes under the include's folder (${t?.file})`);
  ok(!!t && /(['"])\.\.\/src\/clamp(?:\.mjs)?\1/.test(String(t.text)), 'vitest: its import of the unit is written from its place');
  ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `vitest: lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
  const nm = stored('vitest/vitest.mjs');
  if (!nm) console.log('vitest: no vitest install stored: the real-runner check is skipped'); else real('vitest', repo, t, nm, () => [path.join(nm, 'vitest', 'vitest.mjs'), 'run'], /Tests\s+5 passed/); // the package's own run: 1 existing case and the written 3
}
// mocha: spec test/**/*.spec.js
{
  const { t } = scenario('mocha', {
    'package.json': JSON.stringify({ name: 'placed-mocha', private: true, scripts: { test: 'mocha' }, devDependencies: { mocha: '10' } }),
    '.mocharc.json': JSON.stringify({ spec: 'test/**/*.spec.js' }),
    'test/one.spec.js': "const assert = require('node:assert');\nconst { one } = require('../lib/one');\nit('one', () => { assert.strictEqual(one(), 1); });\n",
    'lib/one.js': 'exports.one = () => 1;\n',
  }, 'lib/clamp.js', CLAMP_CJS);
  ok(!!t && /^test\/clamp\.clamp\.[^/]*\.spec\.js$/.test(String(t.file)), `mocha: the test goes where its spec selects, named so it does (${t?.file})`);
  ok(!!t && /(['"])\.\.\/lib\/clamp(?:\.js)?\1/.test(String(t.text)), 'mocha: its import of the unit is written from its place');
  console.log('mocha: no mocha install is stored on machine 1: the real-runner check is not run');
}
// node:test: the test command names a glob of the test/ folder
{
  const { repo, t } = scenario('nodetest', {
    'package.json': JSON.stringify({ name: 'placed-node', private: true, type: 'module', scripts: { test: "node --test 'test/*.test.mjs'" } }),
    'test/one.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert';\nimport { one } from '../src/one.mjs';\ntest('one', () => { assert.strictEqual(one(), 1); });\n",
    'src/one.mjs': 'export const one = () => 1;\n',
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^test\/clamp\.clamp\.[^/]*\.mjs$/.test(String(t.file)), `node:test: the test goes under the folder its command names (${t?.file})`);
  ok(!!t && /(['"])\.\.\/src\/clamp(?:\.mjs)?\1/.test(String(t.text)), 'node:test: its import of the unit is written from its place');
  ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `node:test: lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
  real('node:test', repo, t, null, () => ['--test', 'test/*.test.mjs'], /(?:# |ℹ )pass 5\b/); // the package's own command: 1 existing case and the written 3
}
// a config lean cannot read (a function of the mode): the place is kept, and the record says why
{
  const { t } = scenario('unread', {
    'package.json': JSON.stringify({ name: 'placed-unread', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '3' } }),
    'vitest.config.mjs': "export default ({ mode }) => ({ test: { include: [mode === 'ci' ? 'ci/**/*.test.mjs' : 'tests/**/*.test.mjs'] } });\n",
    'tests/one.test.mjs': "import { expect, test } from 'vitest';\ntest('one', () => { expect(1).toBe(1); });\n",
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^src\/clamp\.clamp\.lean\.test\.mjs$/.test(String(t.file)) && /not a value lean reads|does not read/.test(String(t.placement?.kept ?? '')), `a config lean cannot read keeps the place and names why (${t?.file}: ${JSON.stringify(t?.placement ?? null)})`);
}
// jest's default testMatch, read as jest reads it: a test name beside the unit is selected, the unit's own file is not
{
  let g = null; try { ({ jestGlob: g } = await import('../exec/environment.mjs')); } catch { g = null; }
  const dm = typeof g === 'function' ? ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'].map((x) => g(x)) : [];
  const sel = (f) => dm.some((re) => re.test(f));
  ok(dm.length === 2 && sel('/r/src/limits.label.lean.test.ts') && sel('/r/src/__tests__/a.js') && sel('/r/x.spec.jsx') && !sel('/r/src/limits.ts') && !sel('/r/src/test.helpers.ts'), `jest's default testMatch selects test names and not the unit's own file (${dm.map((r) => r.source).join(' ; ')})`);
}
if (process.env.REAL_KEEP) console.log(`kept ${top}`); else fs.rmSync(top, { recursive: true, force: true });
if (failed) { console.log(`test-placement: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`test-placement: ${all} checks pass`);
