#!/usr/bin/env node
// The checks of lane w9cy (design/w9cy-environment-from-test-setup.md): lean's sandbox is built from the repository's
// own test configuration (exec/environment.mjs), one reading per package, not from a rule per surface. Each row names
// the mechanism it rests on, and under --break every row runs with that mechanism switched off and must turn red.
//   w9cy-environment-kind    the kind the config states decides the host globals: a module reading `document` while it
//                            loads, in a package whose vitest config says jsdom, loads and its change is a WITNESS
//                            (pair env_jsdom_document); a jest config's testEnvironment and declared `globals` likewise
//                            (pair env_jest_mapper, label); a package with no test configuration keeps the defaults
//                            (pair env_no_config: both sides fail at the read, PASS-bounded, the row says runner null)
//   w9cy-environment-setup   the setup files the config names are loaded before the unit's module: a global a setup
//                            file sets is its value, the change behind it a WITNESS (pair env_setup_global)
//   w9cy-environment-alias   the config's aliases are the loader's resolution: `@lib/clamp` (vitest resolve.alias) and
//                            `@app/util` (jest moduleNameMapper) are the repository's own code, so a candidate that
//                            inlines the callee is PASS-bounded, not a false WITNESS (pairs env_config_alias, env_jest_mapper)
//   w9cy-environment-record  every pair row and NEW row names the reading (bound.environment, new:environment)
//   environment.mjs          the reading itself on the pairs' configs: runner, config, kind, setup, globals, aliases,
//                            and the static evaluation of config files (defineConfig, mergeConfig, module.exports,
//                            a factory, path.resolve(__dirname), <rootDir>)
//   node tests/w9cy-environment.mjs           each check green
//   node tests/w9cy-environment.mjs --break   each check once with its mechanism switched off: every one must be red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.resolve(here, '..');
const pairs = path.join(here, 'pairs');
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cy-'));
const envOf = (m) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; return env; };
const laneB = (name, unit, m) => {
  const out = path.join(tmp, `${name}-${unit}-${m ?? 'on'}.json`);
  const d = path.join(pairs, name);
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; }
};
const newUnit = (name, unit, m) => {
  const out = path.join(tmp, `new-${name}-${unit}-${m ?? 'on'}.json`);
  const d = path.join(pairs, name);
  const r = spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; }
};
const envRow = (b) => b.bound?.environment?.[0] ?? null;
const newEnv = (v) => (v.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:environment')?.environment ?? null;

const checks = [
  ['w9cy-environment-kind', 'jsdom and globals: true in the vitest config: a load-time read of navigator.language (navigator: a platform object under a browser kind since lane hs-world-globals, answered by the typed fake, so not among the environment\x27s names read) and a beforeEach call load, heading WITNESS, sameHeading PASS-bounded, the row says kind jsdom and the names read (beforeEach, not navigator); the new-unit path: heading NEW', (m) => {
    const h = laneB('env_jsdom_document', 'heading', m), s = laneB('env_jsdom_document', 'sameHeading', m), n = newUnit('env_jsdom_document', 'heading', m);
    const row = envRow(h), ne = newEnv(n);
    const ok = h.verdict === 'WITNESS' && s.verdict === 'PASS-bounded' && row?.kind === 'jsdom' && row?.runner === 'vitest' && row?.globals?.hostObjects > 100 && row?.globals?.runner === 15 && !(row?.globalsRead ?? []).includes('navigator') && (row?.globalsRead ?? []).includes('beforeEach') && JSON.stringify(h).includes('"global:navigator"') && n.verdict === 'NEW' && ne?.kind === 'jsdom';
    return { ok, detail: `heading ${h.verdict}${h.reason ? ` (${String(h.reason).slice(0, 80)})` : ''}; sameHeading ${s.verdict}; row ${JSON.stringify(row)?.slice(0, 160)}; new ${n.verdict} ${n.environmentClass ?? ''} ${JSON.stringify(ne)?.slice(0, 80)}` };
  }],
  ['w9cy-environment-kind', 'jest: testEnvironment jsdom and a declared global (globals.__FEATURE__ = beta) gating the changed branch: label WITNESS', (m) => {
    const l = laneB('env_jest_mapper', 'label', m);
    const row = envRow(l);
    const ok = l.verdict === 'WITNESS' && row?.kind === 'jsdom' && row?.runner === 'jest' && (row?.globals?.declared ?? []).includes('__FEATURE__');
    return { ok, detail: `label ${l.verdict}; row ${JSON.stringify(row)?.slice(0, 200)}` };
  }],
  ['w9cy-environment-setup', 'a setup file the vitest config names sets __MODE__ and __STEP__: scaled WITNESS, step PASS-bounded, the row says the file loaded and what it defines; the new-unit path: scaled gets a proposed test', (m) => {
    const a = laneB('env_setup_global', 'scaled', m), b = laneB('env_setup_global', 'step', m), n = newUnit('env_setup_global', 'scaled', m);
    const row = envRow(a), setup = row?.setup?.[0];
    const test = (n.certificate?.newUnit?.records ?? []).find((r) => r.kind === 'new:proposed-test');
    const ok = a.verdict === 'WITNESS' && b.verdict === 'PASS-bounded' && setup?.file === 'test/setup.ts' && setup?.loaded === true && JSON.stringify(setup?.defines) === JSON.stringify(['__MODE__', '__STEP__']) && n.verdict === 'NEW' && !!test && test.check?.failed === 0;
    return { ok, detail: `scaled ${a.verdict}; step ${b.verdict}; setup ${JSON.stringify(setup)}; new ${n.verdict}${test ? ` test proposed (${test.check?.passed} passed, ${test.check?.failed} failed)` : ' no test'}` };
  }],
  ['w9cy-environment-alias', 'vitest resolve.alias `@lib`: level (the candidate inlines clamp) PASS-bounded, levelOff WITNESS, the row lists the alias taken', (m) => {
    const a = laneB('env_config_alias', 'level', m), b = laneB('env_config_alias', 'levelOff', m);
    const row = envRow(a);
    const ok = a.verdict === 'PASS-bounded' && b.verdict === 'WITNESS' && row?.aliases === 1 && (row?.aliased ?? []).includes('@lib/clamp');
    return { ok, detail: `level ${a.verdict}; levelOff ${b.verdict}; row ${JSON.stringify(row)?.slice(0, 200)}` };
  }],
  ['w9cy-environment-alias', 'jest moduleNameMapper `^@app/(.*)$` with a setup file: scaled (the candidate inlines clamp) PASS-bounded', (m) => {
    const a = laneB('env_jest_mapper', 'scaled', m);
    const row = envRow(a);
    const ok = a.verdict === 'PASS-bounded' && (row?.aliased ?? []).includes('@app/util') && row?.setup?.[0]?.loaded === true;
    return { ok, detail: `scaled ${a.verdict}; row ${JSON.stringify(row)?.slice(0, 200)}` };
  }],
  ['w9cy-environment-record', 'a package with no test configuration keeps the sandbox defaults (no browser object: lane w9co2, design/w9co2-platform-by-environment.md), and its rows say so: heading PASS-bounded (both sides fail at the read of document), the row runner null, kind node, no host object; the new-unit row carries new:environment', (m) => {
    const h = laneB('env_no_config', 'heading', m), n = newUnit('env_no_config', 'twice', m);
    const row = envRow(h), ne = newEnv(n);
    const ok = h.verdict === 'PASS-bounded' && row !== null && row.globals?.hostObjects === 0 && row.runner === null && row.kind === 'node' && n.verdict === 'NEW' && ne !== null && ne.runner === null;
    return { ok, detail: `heading ${h.verdict}; row ${JSON.stringify(row)?.slice(0, 160)}; new ${n.verdict} ${JSON.stringify(ne)?.slice(0, 100)}` };
  }],
];

let failed = 0;
for (const [name, what, run] of checks) {
  const r = run(brk ? name : null);
  const green = brk ? !r.ok : r.ok; // under --break each check must turn red
  if (!green) failed++;
  console.log(`| ${name} | ${what} | ${brk ? `LEAN_BREAK=${name}: ${r.ok ? 'still green' : 'red'}` : r.ok ? 'green' : 'red'} | ${green ? 'PASS' : 'FAIL'} | ${r.detail} |`);
}
// the reading itself, in process (no mechanism to break: these rows run only in the green mode)
if (!brk) {
  const { environmentOf, readConfig, aliasTarget, setupDefines } = await import('../exec/environment.mjs');
  const rows = [];
  const add = (check, ok, detail) => { rows.push([check, ok, detail]); if (!ok) failed++; };
  const d = path.join(tmp, 'cfg'); fs.mkdirSync(d, { recursive: true }); fs.mkdirSync(path.join(d, 'src')); fs.writeFileSync(path.join(d, 'src', 'a.ts'), 'export const a = 1;\n');
  fs.writeFileSync(path.join(d, 'base.ts'), "import path from 'node:path';\nexport const base = { test: { environment: 'happy-dom', setupFiles: ['./setup.ts'] }, resolve: { alias: { '@': path.resolve(__dirname, 'src') } } };\n");
  fs.writeFileSync(path.join(d, 'vitest.config.ts'), "import { defineConfig, mergeConfig } from 'vitest/config';\nimport { base } from './base';\nimport plugin from 'some-plugin';\nconst flag = process.env.CI ? 'a' : 'b';\nexport default mergeConfig(base, defineConfig(() => { const extra = ['./more.ts']; return { plugins: [plugin()], define: { __V__: JSON.stringify('1.2') }, test: { globals: true, setupFiles: extra } }; }));\n");
  const c = readConfig(path.join(d, 'vitest.config.ts'));
  add('readConfig: mergeConfig(base, defineConfig(factory)) with a relative import, a package plugin, process.env and JSON.stringify', c.default?.test?.environment === 'happy-dom' && JSON.stringify(c.default?.test?.setupFiles) === JSON.stringify(['./setup.ts', './more.ts']) && c.default?.test?.globals === true && c.default?.define?.__V__ === '"1.2"' && c.default?.resolve?.alias?.['@'] === path.join(d, 'src') && c.unread.some((u) => /plugin/.test(u)), JSON.stringify({ test: c.default?.test, define: c.default?.define, alias: c.default?.resolve?.alias, unread: c.unread }).slice(0, 300));
  fs.writeFileSync(path.join(d, 'jest.config.js'), "const base = require('./jest.base.js');\nmodule.exports = Object.assign({}, base, { testEnvironment: '<rootDir>/env.js', setupFilesAfterEnv: [require.resolve('./setup.js')] });\n");
  fs.writeFileSync(path.join(d, 'jest.base.js'), "module.exports = { moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' }, setupFiles: ['<rootDir>/setup.js'] };\n");
  fs.writeFileSync(path.join(d, 'env.js'), "const JSDOMEnvironment = require('jest-environment-jsdom');\nmodule.exports = class extends JSDOMEnvironment {};\n");
  fs.writeFileSync(path.join(d, 'setup.js'), "globalThis.__X__ = 1;\nObject.defineProperty(window, 'matchMedia', { value: () => ({}) });\n");
  const j = readConfig(path.join(d, 'jest.config.js'));
  add('readConfig: module.exports = Object.assign({}, require(base), {...}) with require.resolve', j.default?.testEnvironment === '<rootDir>/env.js' && j.default?.moduleNameMapper?.['^@/(.*)$'] === '<rootDir>/src/$1' && j.default?.setupFilesAfterEnv?.[0] === path.join(d, 'setup.js'), JSON.stringify(j.default).slice(0, 200));
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', scripts: { test: 'TZ=UTC jest --config jest.config.js' }, devDependencies: { jest: '1', vitest: '1' } }));
  const r = environmentOf(path.join(d, 'src', 'a.ts'));
  add('environmentOf: the test script names the runner and its config; a custom testEnvironment file that extends jest-environment-jsdom is jsdom; setup files in order; the script\'s variables', r.runner === 'jest' && r.config === path.join(d, 'jest.config.js') && r.kind === 'jsdom' && r.setup.map((s) => path.basename(s.file ?? '')).join(',') === 'setup.js,setup.js' && JSON.stringify(r.setup[0].defines) === JSON.stringify(['__X__', 'matchMedia']) && r.env.TZ === 'UTC' && r.globals.runner.includes('describe'), JSON.stringify({ runner: r.runner, config: path.basename(r.config ?? ''), kind: r.kind, kindFrom: r.kindFrom, setup: r.setup, env: r.env }).slice(0, 300));
  const al = aliasTarget(r, '@/a');
  add('aliasTarget: a moduleNameMapper regex with $1 resolves to the source file', al?.file === path.join(d, 'src', 'a.ts'), JSON.stringify(al));
  fs.writeFileSync(path.join(d, 'src', 'b.ts'), '/** @vitest-environment jsdom */\nexport const b = 1;\n');
  fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: 'x', devDependencies: { vitest: '1' } }));
  const v = environmentOf(path.join(d, 'src', 'b.ts'));
  add('environmentOf: a vitest package; the file\'s own docblock overrides the kind', v.runner === 'vitest' && v.kind === 'jsdom' && /docblock/.test(v.kindFrom) && environmentOf(path.join(d, 'src', 'a.ts')).kind === 'happy-dom', JSON.stringify({ kind: v.kind, kindFrom: v.kindFrom, a: environmentOf(path.join(d, 'src', 'a.ts')).kind }));
  add('setupDefines: vi.stubGlobal, Object.assign(globalThis, {...}), global.X = ', JSON.stringify(setupDefines((() => { const f = path.join(d, 's2.ts'); fs.writeFileSync(f, "vi.stubGlobal('fetch', () => 1);\nObject.assign(globalThis, { A: 1, B: 2 });\nglobal.C = 3;\n(window as any).D = 4;\n"); return f; })())) === JSON.stringify(['fetch', 'A', 'B', 'C', 'D']), 'ok');
  for (const [check, ok, detail] of rows) console.log(`| environment.mjs | ${check} | ${ok ? 'green' : 'red'} | ${ok ? 'PASS' : 'FAIL'} | ${String(detail).slice(0, 300)} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9cy: ${checks.length}${brk ? '' : ' + reading'} checks${brk ? ' under their breaks' : ''}, ${failed} failed`);
process.exit(failed ? 1 : 0);
