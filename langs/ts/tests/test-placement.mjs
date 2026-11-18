#!/usr/bin/env node
// (m-hard-ask, design/test-placement.md) a written jest test is placed where one of the package's own jest projects
// selects a test. A fixture whose jest config ignores `fixtures` folders and selects `__tests__/**/*-test.js`, an added
// unit under src/fixtures/: lean's test (pr.mjs, the entry point) goes beside the package's selected tests, named so the
// projects select it, its import of the unit rebased; it passes lean's runner model, and a real jest (a stored install,
// LEAN_JEST_MODULES) runs it: before, the test sat under fixtures/ and jest said "No tests found".
// `node tests/test-placement.mjs` passes; `--break` (LEAN_BREAK=test-placement) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-placement-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'placed', private: true, scripts: { test: 'jest' }, devDependencies: { jest: '29' }, jest: { testEnvironment: 'node', testMatch: ['**/__tests__/**/*-test.js'], testPathIgnorePatterns: ['/node_modules/', 'fixtures'] } }));
put('.gitignore', 'node_modules\n');
// the package's own transform (babel-jest reads it), as a repository whose tests use import syntax holds one
put('babel.config.js', "module.exports = { presets: [['@babel/preset-env', { targets: { node: 'current' } }]] };\n");
put('src/__tests__/existing-test.js', "const { one } = require('../one');\ntest('one', () => { expect(one()).toBe(1); });\n");
put('src/one.js', 'exports.one = () => 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
put('src/fixtures/compiler/clamp.js', "function clamp(n, lo, hi) {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\nmodule.exports = { clamp };\n");
git('add', '-A'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'test-placement' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const row = rows.find((x) => x && String(x.file).endsWith('clamp.js') && x.unit === 'clamp' && !x.caller);
const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
console.log(`row ${JSON.stringify({ verdict: row?.verdict ?? null, file: t?.file ?? null, placement: t?.placement ?? null, check: t?.check ?? null, imports: String(t?.text ?? '').split('\n').filter((l) => /require\(|from /.test(l)).map((l) => l.slice(0, 100)) })}`);
ok(!!t && /^src\/__tests__\/clamp\.clamp\.[^/]*-test\.js$/.test(String(t.file)), `the test goes beside the package's selected tests, named so its projects select it (${t?.file})`);
ok(!!t && /(['"])\.\.\/fixtures\/compiler\/clamp(?:\.js)?\1/.test(String(t.text)), 'its import of the unit is written from its place');
ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
const nm = [process.env.LEAN_JEST_MODULES, '/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules'].find((x) => x && fs.existsSync(path.join(x, 'jest', 'package.json')));
if (!nm) console.log('test-placement: no jest install found (LEAN_JEST_MODULES): the real-jest check is skipped');
else if (t) {
  fs.symlinkSync(nm, path.join(repo, 'node_modules'));
  const file = path.join(repo, t.file); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, String(t.text));
  const j = spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', repo, '--runTestsByPath', file], { cwd: repo, encoding: 'utf8', timeout: 240000 });
  const said = `${j.stdout}\n${j.stderr}`.split('\n').filter((l) => /Tests:|No tests found|●|Cannot|Error|from/.test(l)).slice(0, 8).join(' | ');
  console.log(`real jest: exit ${j.status} | ${said}`);
  ok(j.status === 0 && /Tests:\s+\d+ passed/.test(String(j.stderr)), `a real jest selects the written test and runs it (${said})`);
}
// jest's default testMatch, read as jest reads it: a test name beside the unit is selected, the unit's own file is not
{
  let g = null; try { ({ jestGlob: g } = await import('../exec/environment.mjs')); } catch { g = null; }
  const dm = typeof g === 'function' ? ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'].map((x) => g(x)) : [];
  const sel = (f) => dm.some((re) => re.test(f));
  ok(dm.length === 2 && sel('/r/src/limits.label.lean.test.ts') && sel('/r/src/__tests__/a.js') && sel('/r/x.spec.jsx') && !sel('/r/src/limits.ts') && !sel('/r/src/test.helpers.ts'), `jest's default testMatch selects test names and not the unit's own file (${dm.map((r) => r.source).join(' ; ')})`);
}
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`test-placement: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`test-placement: ${all} checks pass`);
