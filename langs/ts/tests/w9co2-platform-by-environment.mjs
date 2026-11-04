#!/usr/bin/env node
// The checks of lane w9co2 (design/w9co2-platform-by-environment.md): the browser's objects (lane w9co's platform set,
// exec/fakes/web/platform.mjs) exist in lean's sandbox only where the repository's own test configuration states a
// browser kind (exec/environment.mjs hostObjects), never from a list of names or repositories.
//   w9co2-platform-by-kind   the kind each way a configuration states it (vitest `environment`, jest `testEnvironment`
//                            in package.json, a custom environment file built on jsdom, vitest browser mode,
//                            `environmentMatchGlobs`, a file's docblock, a test script that drives a browser, none) decides whether the set is
//                            present, and a sandbox's module sees `document` and `HTMLElement` only under a browser kind
//                            (the pairs: env_node_document, env_no_config, lib_axios, bench_drops, new_unit_test_imports)
//   node tests/w9co2-platform-by-environment.mjs           each check green
//   node tests/w9co2-platform-by-environment.mjs --break   each check once with its mechanism switched off: every one red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9co2-'));
const { environmentOf, hostObjects } = await import('../exec/environment.mjs');
const { sandbox } = await import('../exec/run.mjs');
const { Environment } = await import('../exec/fake.mjs');

// one package per way of stating a kind: name -> { files, probe: the file whose reading is asked, want: the set present }
const write = (dir, files) => { for (const [f, text] of Object.entries(files)) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); } };
const vitest = (test) => ({ 'package.json': JSON.stringify({ name: 'x', devDependencies: { vitest: '2' } }), 'vitest.config.ts': `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: ${JSON.stringify(test)} });\n` });
const probe = "export const kinds = [typeof document, typeof HTMLElement, typeof location];\n";
const PACKAGES = {
  'vitest node': { files: vitest({ environment: 'node' }), file: 'src/a.ts', want: false },
  'vitest jsdom': { files: vitest({ environment: 'jsdom' }), file: 'src/a.ts', want: true },
  'vitest default': { files: vitest({}), file: 'src/a.ts', want: false },
  'jest happy-dom in package.json': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'jest' }, devDependencies: { jest: '29' }, jest: { testEnvironment: 'happy-dom' } }) }, file: 'src/a.ts', want: true },
  'jest custom environment built on jsdom': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'jest' }, devDependencies: { jest: '29' } }), 'jest.config.js': "module.exports = { testEnvironment: '<rootDir>/env.js' };\n", 'env.js': "const Base = require('jest-environment-jsdom');\nmodule.exports = class extends Base {};\n" }, file: 'src/a.ts', want: true },
  'jest custom environment built on node': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'jest' }, devDependencies: { jest: '29' } }), 'jest.config.js': "module.exports = { testEnvironment: '<rootDir>/env.js' };\n", 'env.js': "const Base = require('jest-environment-node');\nmodule.exports = class extends Base {};\n" }, file: 'src/a.ts', want: false },
  'no configuration': { files: { 'package.json': JSON.stringify({ name: 'x' }) }, file: 'src/a.ts', want: false },
  'vitest browser mode': { files: vitest({ browser: { enabled: true, provider: 'playwright' } }), file: 'src/a.ts', want: true },
  'vitest environmentMatchGlobs, a file under the glob': { files: vitest({ environment: 'node', environmentMatchGlobs: [['src/dom/**', 'jsdom']] }), file: 'src/dom/b.ts', want: true },
  'vitest environmentMatchGlobs, a file outside it': { files: vitest({ environment: 'node', environmentMatchGlobs: [['src/dom/**', 'jsdom']] }), file: 'src/a.ts', want: false },
  'no runner, a test script whose driver opens the test page in a browser (puppeteer)': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'npm run lint && npm run test-unit', 'test-unit': 'node test/unit/run.js --page=Tests.html', lint: 'eslint src' } }), 'test/unit/run.js': "import puppeteer from 'puppeteer';\nconst b = await puppeteer.launch();\n" }, file: 'src/a.ts', want: true },
  'no runner, a test script that runs karma': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'karma start karma.conf.js --single-run' } }) }, file: 'src/a.ts', want: true },
  'no runner, a test script whose node file drives no browser': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'node test/run.js' } }), 'test/run.js': "import assert from 'node:assert';\n" }, file: 'src/a.ts', want: false },
  'jest through a wrapper script whose configs all extend a jsdom base': { files: { 'package.json': JSON.stringify({ name: 'x', scripts: { test: 'node ./scripts/jest/cli.js' }, devDependencies: { jest: '29' } }), 'scripts/jest/cli.js': "const a = './scripts/jest/config.source.js';\nconst b = './scripts/jest/config.build.js';\nrequire('child_process').spawn('jest', ['--config', a]);\n", 'scripts/jest/config.base.js': "module.exports = { testEnvironment: '<rootDir>/scripts/jest/Env' };\n", 'scripts/jest/Env.js': "const { TestEnvironment } = require('jest-environment-jsdom');\nmodule.exports = class extends TestEnvironment {};\n", 'scripts/jest/config.source.js': "const base = require('./config.base');\nmodule.exports = Object.assign({}, base, { setupFiles: [] });\n", 'scripts/jest/config.build.js': "const base = require('./config.base');\nmodule.exports = Object.assign({}, base, {});\n" }, file: 'src/a.ts', want: true },
  'vitest node, a file whose docblock says jsdom': { files: { ...vitest({ environment: 'node' }), 'src/c.ts': `/** @vitest-environment jsdom */\n${probe}` }, file: 'src/c.ts', want: true },
};
for (const [name, p] of Object.entries(PACKAGES)) { p.dir = path.join(tmp, name.replace(/[^\w]+/g, '-')); write(p.dir, { [p.file]: probe, ...p.files }); }

const checks = [
  ['w9co2-platform-by-kind', 'the kind each configuration states decides the set: present under jsdom, happy-dom, a custom environment on jsdom, browser mode, a matching environmentMatchGlobs glob, a jsdom docblock, a test script that runs the tests in a browser page (karma, a puppeteer driver), a jest wrapper whose configs all state jsdom; absent under node, vitest\'s default, a custom environment on node, no configuration, a test script whose node file drives no browser', () => {
    const rows = Object.entries(PACKAGES).map(([name, p]) => { const r = environmentOf(path.join(p.dir, p.file)); return { name, kind: r.kind, got: hostObjects(r), want: p.want }; });
    const bad = rows.filter((r) => r.got !== r.want);
    return { ok: !bad.length, detail: bad.length ? bad.map((r) => `${r.name}: kind ${r.kind}, set ${r.got ? 'present' : 'absent'}`).join('; ') : rows.map((r) => `${r.name}: ${r.kind}`).join('; ') };
  }],
  ['w9co2-platform-by-kind', 'a module loaded in the sandbox sees document, HTMLElement and location only under a browser kind: node [undefined x3], jsdom none undefined (the typeof of each fake is lane w9co\'s)', () => {
    const seen = (p) => { const env = new Environment(1); const host = sandbox(env, p.dir); try { return host.load(path.join(p.dir, p.file)).kinds.join(','); } catch (e) { return `threw ${e?.message}`; } };
    const node = seen(PACKAGES['vitest node']), none = seen(PACKAGES['no configuration']), dom = seen(PACKAGES['vitest jsdom']);
    const ok = node === 'undefined,undefined,undefined' && none === node && dom.split(',').length === 3 && !dom.split(',').includes('undefined') && !dom.startsWith('threw');
    return { ok, detail: `node [${node}]; no configuration [${none}]; jsdom [${dom}]` };
  }],
];

let failed = 0;
for (const [name, what, run] of checks) {
  if (brk) process.env.LEAN_BREAK = name; else delete process.env.LEAN_BREAK;
  const r = run();
  const green = brk ? !r.ok : r.ok; // under --break each check must turn red
  if (!green) failed++;
  console.log(`| ${name} | ${what} | ${brk ? `LEAN_BREAK=${name}: ${r.ok ? 'still green' : 'red'}` : r.ok ? 'green' : 'red'} | ${green ? 'PASS' : 'FAIL'} | ${String(r.detail).slice(0, 700)} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9co2: ${checks.length} checks${brk ? ' under their breaks' : ''}, ${failed} failed`);
process.exit(failed ? 1 : 0);
