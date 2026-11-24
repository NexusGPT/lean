#!/usr/bin/env node
// (m-go-kinds, design/test-placement.md "by path") a runner whose run names one file and keeps the package's own config
// (vitest: include set to the file; node:test and mocha: a file operand) runs a test outside the package's selection; jest
// does not (its run by path keeps only the paths its selection names). Where no folder of selected tests takes a lean test,
// the test stays at lean's place for a by-path runner, and the record says it lies outside the selection
// (placement.outside); for jest it is refused, as before. Each fixture is lean's own run (pr.mjs, the entry point); the
// by-path run is the checker's (a vitest config that imports the package's own and includes the one file; `node --test`
// with the file), from a stored vitest install.
// `node tests/test-selection-by-path.mjs` passes; `--break` (LEAN_BREAK=selection-by-path) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'test-by-path-'));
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
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'selection-by-path' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(top, `${name}.md`), '--runs-dir', path.join(top, `runs-${name}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 600000 });
  fs.writeFileSync(path.join(top, `${name}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
  const row = rows.find((x) => x && String(x.file).endsWith(path.basename(unitRel)) && x.unit === 'clamp' && !x.caller);
  const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
  const why = String((row?.records ?? []).find((x) => x?.kind === 'new:coverage' && x?.phase === 'test')?.reason ?? row?.reason ?? '');
  console.log(`${name}: ${JSON.stringify({ exit: r.status, file: t?.file ?? null, placement: t?.placement ?? null, check: t?.check ?? null, why: t ? undefined : why.slice(0, 220) })}`);
  return { repo, t, why };
}
// the checker's run by path of the written test, as test_detect.proposed_command makes it
function byPath(name, repo, t, args, okRe, nm) {
  if (!t) return;
  if (nm && !fs.existsSync(path.join(repo, 'node_modules'))) fs.symlinkSync(nm, path.join(repo, 'node_modules'));
  const file = path.join(repo, t.file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, String(t.text));
  const j = spawnSync(process.execPath, args(t.file), { cwd: repo, encoding: 'utf8', timeout: 240000 });
  const text = `${j.stdout}\n${j.stderr}`.replace(/\x1b\[[0-9;]*m/g, '');
  const said = text.split('\n').filter((l) => /Tests?|No test|pass|fail|Cannot|Error/.test(l)).slice(0, 6).join(' | ');
  console.log(`${name} run by path: exit ${j.status} | ${said}`);
  ok(j.status === 0 && okRe.test(text), `${name}: the run by path, under the package's own config, runs the written test (${said})`);
}
const stored = (rel) => ['/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules', '/root/da-installs/oracles/0df0194cf02d6e3f70ca4601/tree/node_modules'].find((x) => fs.existsSync(path.join(x, rel)));
// vitest: the include names *.eval.mjs only, so no folder of selected tests takes a lean test name
{
  const { repo, t } = scenario('vitest-outside', {
    'package.json': JSON.stringify({ name: 'by-path-vitest', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '3' } }),
    'vitest.config.mjs': "export default { test: { include: ['**/*.eval.mjs'], environment: 'node' } };\n",
    'evals/one.eval.mjs': "import { expect, test } from 'vitest';\ntest('one', () => { expect(1).toBe(1); });\n",
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^src\/clamp\.clamp\.lean\.test\.mjs$/.test(String(t.file)), `vitest: the test is written at lean's place, beside the unit (${t?.file})`);
  ok(!!t && /outside the package's vitest selection/.test(String(t.placement?.outside ?? '')) && /by path/.test(String(t.placement?.outside ?? '')), `vitest: the record says the test lies outside the selection and runs by path (${JSON.stringify(t?.placement ?? null)})`);
  ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `vitest: lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
  const nm = stored('vitest/vitest.mjs');
  if (t && nm) fs.writeFileSync(path.join(repo, 'by-path.vitest.config.mjs'), "import { defineConfig, mergeConfig } from 'vitest/config';\nimport base from './vitest.config.mjs';\nexport default mergeConfig(base, defineConfig({ test: { include: [" + JSON.stringify(String(t.file)) + "] } }));\n");
  if (!nm) console.log('vitest: no vitest install stored: the run by path is skipped'); else byPath('vitest', repo, t, (rel) => [path.join(nm, 'vitest', 'vitest.mjs'), 'run', '--config', 'by-path.vitest.config.mjs', rel], /Tests\s+4 passed/, nm);
}
// node:test: the test command names built output only (dist/*.test.js), which the tree does not hold
{
  const { repo, t } = scenario('nodetest-outside', {
    'package.json': JSON.stringify({ name: 'by-path-node', private: true, type: 'module', scripts: { test: "node --test 'dist/*.test.js'" } }),
    'src/one.mjs': 'export const one = () => 1;\n',
  }, 'src/clamp.mjs', CLAMP_ESM);
  ok(!!t && /^src\/clamp\.clamp\.lean\.test\.mjs$/.test(String(t.file)), `node:test: the test is written at lean's place (${t?.file})`);
  ok(!!t && /outside the package's node:test selection/.test(String(t.placement?.outside ?? '')), `node:test: the record says the test lies outside the selection (${JSON.stringify(t?.placement ?? null)})`);
  byPath('node:test', repo, t, (rel) => ['--test', rel], /(?:# |ℹ )pass 4\b/, null);
}
// jest: its run by path keeps only selected paths, so the refusal stays
{
  const { t, why } = scenario('jest-outside', {
    'package.json': JSON.stringify({ name: 'by-path-jest', private: true, scripts: { test: 'jest' }, devDependencies: { jest: '29' }, jest: { testEnvironment: 'node', testRegex: '\\.it\\.js$' } }),
    'it/one.it.js': "test('one', () => { expect(1).toBe(1); });\n",
  }, 'lib/clamp.js', CLAMP_CJS);
  ok(!t && /runner would find no test/.test(why) && !/by path/.test(why), `jest: no test is written, the refusal named as before (${t?.file ?? why.slice(0, 160)})`);
}
if (process.env.REAL_KEEP) console.log(`kept ${top}`); else fs.rmSync(top, { recursive: true, force: true });
if (failed) { console.log(`test-selection-by-path: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`test-selection-by-path: ${all} checks pass`);
