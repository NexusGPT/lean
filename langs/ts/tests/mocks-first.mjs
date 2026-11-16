#!/usr/bin/env node
// (lane p-runner-fail, design/mocks-first.md) a jest text with a module mock requires its stub aliases and the unit after
// the mocks. 1. the pair new_unit_mocks_first_jest (tests/pr-pair.mjs): the written text's order. 2. that text under a real
// jest whose transform does NOT hoist jest.mock (babel: preset-typescript + plugin-transform-modules-commonjs only, as
// react's preprocessor; LEAN_JEST_MODULES: a node_modules holding jest, babel-jest and those; skipped, and said so, when
// none is found): it passes; the same cases with the imports above the mocks fail.
//   node tests/mocks-first.mjs           passes
//   node tests/mocks-first.mjs --break   LEAN_BREAK=mocks-first: fails, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
// (lane m-hard-ask, design/new-unit-installed.md) the pair's package (fmt-kit, CommonJS, computing) is installed in the pair,
// so with new-unit-installed on the unit reads it for real and the test mocks nothing: the mock order this test is about
// is read with that switch off (the old expectation), and the new one (no mock of the installed package) is checked below
const env = { LEAN_W1F_KEEP: '1', LEAN_BREAK: [process.env.LEAN_BREAK, 'new-unit-installed', BREAK ? 'mocks-first' : null].filter(Boolean).join(',') };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-mocks-first-'));
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
try {
  const pair = path.join(here, 'pairs', 'new_unit_mocks_first_jest');
  for (const r of await prPair(pair, { tmp, env })) ok(r.ok, `${r.check}: ${String(r.detail).slice(0, 300)}`);
  const work = fs.readdirSync(tmp).map((d) => path.join(tmp, d)).find((d) => fs.existsSync(path.join(d, 'report.json')));
  let text = null; const walk = (v) => { if (!v || typeof v !== 'object' || text) return; if (v.kind === 'new:proposed-test' && v.unit === 'label' && typeof v.text === 'string') { text = v.text; return; } for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x); };
  try { walk(JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8'))); } catch { /* no report: the pair's checks above say so */ }
  ok(!!text, 'the pair wrote a test of label');
  const nm = [process.env.LEAN_JEST_MODULES, '/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules'].find((d) => d && ['jest', '@babel/core', '@babel/preset-typescript', '@babel/plugin-transform-modules-commonjs'].every((p) => fs.existsSync(path.join(d, p, 'package.json'))));
  if (!nm) console.log('mocks-first: no jest + babel install found (LEAN_JEST_MODULES): part 2 skipped');
  else if (text) {
    const dir = path.join(tmp, 'real'); fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
    for (const e of fs.readdirSync(nm)) fs.symlinkSync(path.join(nm, e), path.join(dir, 'node_modules', e));
    fs.cpSync(path.join(pair, 'node_modules', 'fmt-kit'), path.join(dir, 'node_modules', 'fmt-kit'), { recursive: true });
    // babel-jest adds babel-preset-jest (the hoist) to every config: the transformer below is @babel/core alone, as react's is
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'mocks-first', jest: { testEnvironment: 'node', transform: { '\\.[jt]sx?$': '<rootDir>/plain-transform.cjs' } } }));
    fs.writeFileSync(path.join(dir, 'plain-transform.cjs'), "const babel = require('@babel/core');\nmodule.exports = { process(src, filename) { return { code: babel.transformSync(src, { filename, babelrc: false, configFile: false, presets: [require.resolve('@babel/preset-typescript')], plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')] }).code }; } };\n");
    fs.copyFileSync(path.join(pair, 'limits.candidate.ts'), path.join(dir, 'limits.ts'));
    const run = (t) => { fs.writeFileSync(path.join(dir, 'limits.label.lean.test.ts'), t); return spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', dir], { cwd: dir, encoding: 'utf8', timeout: 240000 }); };
    const on = run(text);
    ok(on.status === 0, `the written text passes under a jest that does not hoist jest.mock (${(on.stderr ?? '').split('\n').filter((l) => /✕|●|Tests:/.test(l)).slice(0, 3).join(' | ')})`);
    const above = text.replace(/^const (stub_[\w$]+) = require\(("[^"]*")\);\n/gm, '').replace(/^const \{ label \} = require\('\.\/limits'\);\n/m, '');
    const off = run(above.replace("from '@jest/globals';\n", "from '@jest/globals';\nimport * as stub_fmt_kit from \"fmt-kit\";\nimport { label } from './limits';\n"));
    ok(off.status !== 0, 'the same cases with the imports above the mocks fail there');
  }
  // the new expectation, with new-unit-installed on: the installed package is no mock, the unit is required as written
  if (!BREAK && !String(process.env.LEAN_BREAK ?? '').split(/[,+]/).includes('new-unit-installed')) { // with the switch off by the caller, only the old expectation holds
    const tmp2 = path.join(tmp, 'installed'); fs.mkdirSync(tmp2);
    await prPair(pair, { tmp: tmp2, env: { LEAN_W1F_KEEP: '1', LEAN_REAL_ATTEMPT: '1', ...(process.env.LEAN_BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {}) } }); // its own checks hold the old expectation: read for the text only
    const work2 = fs.readdirSync(tmp2).map((d) => path.join(tmp2, d)).find((d) => fs.existsSync(path.join(d, 'report.json')));
    let text2 = null; const walk2 = (v) => { if (!v || typeof v !== 'object' || text2) return; if (v.kind === 'new:proposed-test' && v.unit === 'label' && typeof v.text === 'string') { text2 = v.text; return; } for (const x of Array.isArray(v) ? v : Object.values(v)) walk2(x); };
    try { walk2(JSON.parse(fs.readFileSync(path.join(work2, 'report.json'), 'utf8'))); } catch { /* no report */ }
    ok(!!text2 && !/jest\.mock\("fmt-kit"/.test(text2) && /label/.test(text2), `with new-unit-installed on the installed fmt-kit is read for real: the written test mocks no module of it (${String(text2).slice(0, 200)})`);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`mocks-first: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`mocks-first: ${all} checks pass`);
