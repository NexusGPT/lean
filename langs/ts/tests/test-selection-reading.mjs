#!/usr/bin/env node
// (m-go-kinds, design/test-placement.md "What the test command hands the runner") three readings of a package's selection:
//  1. wrapper-selection: a test script that runs `node <wrapper>` hands the runner the wrapper's selection: the one config
//     file the wrapper's text names is read; a wrapper whose text names none or several gives no reading ("selection not
//     read"), and the test stays at lean's place: unknown never refuses.
//  2. runner-launchers: a launcher (environment.mjs LAUNCHERS) starts a runner with its own selection: `react-scripts test`
//     is jest with the launcher's base config, `borp -p <glob>` is node:test over its patterns.
//  3. selection-root: vitest roots its patterns at the folder the command runs in, not at the config file's folder.
// Each fixture is lean's own run (pr.mjs, the entry point); the real runner runs the written test where machine 1 stores one.
// `node tests/test-selection-reading.mjs` passes; `--break` (the three switches off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'test-reading-'));
const CLAMP_CJS = "function clamp(n, lo, hi) {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\nmodule.exports = { clamp };\n";
const CLAMP_ESM = "export function clamp(n, lo, hi) {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\n";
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
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'wrapper-selection,runner-launchers,selection-root' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(top, `${name}.md`), '--runs-dir', path.join(top, `runs-${name}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 600000 });
  fs.writeFileSync(path.join(top, `${name}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
  const row = rows.find((x) => x && String(x.file).endsWith(path.basename(unitRel)) && x.unit === 'clamp' && !x.caller);
  const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
  const why = String((row?.records ?? []).find((x) => x?.kind === 'new:coverage' && x?.phase === 'test')?.reason ?? row?.reason ?? '');
  console.log(`${name}: ${JSON.stringify({ exit: r.status, file: t?.file ?? null, dialect: t?.dialect ?? null, placement: t?.placement ?? null, check: t?.check ?? null, why: t ? undefined : why.slice(0, 220) })}`);
  return { repo, t, why };
}
function real(name, repo, t, nm, args, okRe) {
  if (!t) return;
  if (nm && !fs.existsSync(path.join(repo, 'node_modules'))) fs.symlinkSync(nm, path.join(repo, 'node_modules'));
  const file = path.join(repo, t.file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, String(t.text));
  const j = spawnSync(process.execPath, args(t.file), { cwd: repo, encoding: 'utf8', timeout: 240000 });
  const txt = `${j.stdout}\n${j.stderr}`.replace(/\x1b\[[0-9;]*m/g, '');
  const said = txt.split('\n').filter((l) => /Tests?:?|No test|pass|fail|Cannot|Error/.test(l)).slice(0, 6).join(' | ');
  console.log(`${name} real runner: exit ${j.status} | ${said}`);
  ok(j.status === 0 && okRe.test(txt), `${name}: the real runner runs the written test (${said})`);
}
const stored = (rel) => ['/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules', '/root/da-installs/oracles/0df0194cf02d6e3f70ca4601/tree/node_modules'].find((x) => fs.existsSync(path.join(x, rel)));
const JEST_PKG = (test) => JSON.stringify({ name: 'wrapped', private: true, scripts: { test }, devDependencies: { jest: '29' }, jest: { testRegex: 'dont-run\\.js$' } });
// 1a. a wrapper that names one config: that config is the selection (the manifest's key is not)
{
  const { repo, t } = scenario('wrapper-one', {
    'package.json': JEST_PKG('node ./scripts/run-tests.js'),
    'scripts/run-tests.js': "const path = require('path');\nrequire('jest').run(['--config', path.join(__dirname, 'jest.unit.config.js'), ...process.argv.slice(2)]);\n",
    'scripts/jest.unit.config.js': "module.exports = { rootDir: '..', testEnvironment: 'node', testMatch: ['**/__tests__/**/*-test.js'] };\n",
    'babel.config.js': "module.exports = { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] };\n", // the package's own transform, as lean's jest fixture holds one (tests/test-placement.mjs)
    'scripts/dont-run.js': "throw new Error('run the tests with the test script');\n",
    'src/__tests__/one-test.js': "const { one } = require('../one');\ntest('one', () => { expect(one()).toBe(1); });\n",
    'src/one.js': 'exports.one = () => 1;\n',
  }, 'src/clamp.js', CLAMP_CJS);
  ok(!!t && /^src\/__tests__\/clamp\.clamp[^/]*-test\.js$/.test(String(t.file)) && !t.placement?.kept, `wrapper (one config): the test goes where the wrapper's config selects (${t?.file}, ${JSON.stringify(t?.placement ?? null)})`);
  ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `wrapper (one config): lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
  const nm = stored('jest/package.json');
  if (!nm) console.log('jest: no install stored: the real run is skipped'); else real('wrapper (one config)', repo, t, nm, () => ['scripts/run-tests.js'], /Tests:\s+4 passed/);
}
// 1b. a wrapper that names two configs (picked at run time): no reading, the place kept, the record says why
{
  const { t } = scenario('wrapper-two', {
    'package.json': JEST_PKG('node ./scripts/run-tests.js'),
    'scripts/run-tests.js': "const path = require('path');\nconst cfg = process.env.CI ? 'jest.ci.config.js' : 'jest.unit.config.js';\nrequire('jest').run(['--config', path.join(__dirname, cfg), ...process.argv.slice(2)]);\n",
    'scripts/jest.unit.config.js': "module.exports = { rootDir: '..', testEnvironment: 'node', testMatch: ['**/__tests__/**/*-test.js'] };\n",
    'scripts/jest.ci.config.js': "module.exports = { rootDir: '..', testEnvironment: 'node', testMatch: ['**/__tests__/**/*-test.js'], ci: true };\n",
    'src/one.js': 'exports.one = () => 1;\n',
  }, 'src/clamp.js', CLAMP_CJS);
  ok(!!t && /^src\/clamp\.clamp\.lean\.test\.js$/.test(String(t.file)) && /^selection not read: /.test(String(t.placement?.kept ?? '')), `wrapper (two configs): the place is kept, "selection not read" (${t?.file}, ${JSON.stringify(t?.placement ?? null)})`);
}
// 2a. react-scripts test: jest, with the launcher's base config (src/**/*.{spec,test}.*)
{
  const { t } = scenario('launcher-react-scripts', {
    'package.json': JSON.stringify({ name: 'cra-app', private: true, scripts: { test: 'react-scripts test --env=jsdom' }, dependencies: { 'react-scripts': '5' } }),
    'src/one.js': 'export const one = () => 1;\n',
  }, 'src/clamp.js', CLAMP_ESM);
  ok(!!t && t.dialect === 'jest' && /^src\/clamp\.clamp\.lean\.test\.js$/.test(String(t.file)) && !t.placement, `react-scripts: a jest test at lean's place, which the launcher's config selects (${t?.dialect} ${t?.file} ${JSON.stringify(t?.placement ?? null)})`);
  console.log('react-scripts: no install stored on machine 1: the real run is not done');
}
// 2b. borp -p <glob>: node:test over the pattern
{
  const { repo, t } = scenario('launcher-borp', {
    'package.json': JSON.stringify({ name: 'borp-lib', private: true, type: 'module', scripts: { test: "borp --timeout 60000 -p 'test/*.test.mjs'" }, devDependencies: { borp: '0' } }),
    'test/one.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert';\nimport { one } from '../src/one.mjs';\ntest('one', () => { assert.strictEqual(one(), 1); });\n",
    'src/one.mjs': 'export const one = () => 1;\n',
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && t.dialect === 'node:test' && /^test\/clamp\.clamp[^/]*\.test\.mjs$/.test(String(t.file)), `borp: a node:test test where its pattern selects (${t?.dialect} ${t?.file})`);
  real('borp (as node --test over its pattern)', repo, t, null, () => ['--test', 'test/*.test.mjs'], /(?:# |ℹ )pass 4\b/);
}
// 3. vitest: a config in a sub-folder, run from the package folder: its include is rooted at the package folder
{
  const { repo, t } = scenario('vitest-root', {
    'package.json': JSON.stringify({ name: 'rooted', private: true, type: 'module', scripts: { test: 'vitest run --config test/vitest.config.mjs' }, devDependencies: { vitest: '3' } }),
    'test/vitest.config.mjs': "export default { test: { include: ['src/**/*.spec.mjs'], environment: 'node' } };\n",
    'src/one.spec.mjs': "import { expect, test } from 'vitest';\nimport { one } from './one.mjs';\ntest('one', () => { expect(one()).toBe(1); });\n",
    'src/one.mjs': 'export const one = () => 1;\n',
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^src\/clamp\.clamp[^/]*\.spec\.mjs$/.test(String(t.file)) && !t.placement?.outside, `vitest root: the test is named so the include, rooted at the package folder, selects it (${t?.file}, ${JSON.stringify(t?.placement ?? null)})`);
  const nm = stored('vitest/vitest.mjs');
  if (!nm) console.log('vitest: no install stored: the real run is skipped'); else real('vitest root', repo, t, nm, () => [path.join(nm, 'vitest', 'vitest.mjs'), 'run', '--config', 'test/vitest.config.mjs'], /Tests\s+4 passed/);
}
if (process.env.REAL_KEEP) console.log(`kept ${top}`); else fs.rmSync(top, { recursive: true, force: true });
if (failed) { console.log(`test-selection-reading: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`test-selection-reading: ${all} checks pass`);
