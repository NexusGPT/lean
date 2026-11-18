#!/usr/bin/env node
// (lane m-built-output, design/built-output.md) built output is an artefact.
//   node tests/built-output.mjs            the checks pass
//   node tests/built-output.mjs --break    LEAN_BREAK=built-output: red, exit 1
// A pull request (a repository of two commits written here) changes one small source function, a bundle of thousands of
// functions on long lines, a minified asset and a long hand-written file:
//   (a) the bundle is one artifact row (artifact:built-output) and no unit row; the source unit runs and the run reports;
//   (b) the minified asset likewise;
//   (c) the long hand-written file (thousands of lines, some long string lines) keeps its unit rows;
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const breaks = BREAK ? ['built-output'] : [];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-built-output-'));
let failed = 0, all = 0;
const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const git = (repo, args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
// a bundle a minifier would write: n functions, joined on lines of about 2,000 characters
const bundle = (n, salt) => { const fns = Array.from({ length: n }, (_, i) => `function f${i}(a){return a*${i}+${salt}}`); const lines = []; for (let i = 0; i < fns.length; i += 60) lines.push(fns.slice(i, i + 60).join(';')); return `"use strict";${lines.join('\n')}\nmodule.exports={f0};\n`; };
const longHand = (salt) => [...Array.from({ length: 1500 }, (_, i) => `export function g${i}(x: number): number {\n  return x + ${i === 7 ? salt : i};\n}\n`), `export const NOTE = "${'a long hand-written string '.repeat(40)}";\n`].join('');
const write = (repo, files) => { for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), t); } };
const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo); git(repo, ['init', '-q', '-b', 'main']);
write(repo, { 'package.json': '{"name":"built-output-fixture","private":true}\n', 'src/app.ts': 'export function clampTo(n: number, hi: number): number {\n  return n > hi ? hi : n;\n}\n',
  'dist/bundle.js': bundle(6000, 1), 'web/assets/index-Q3f9aZ.js': bundle(600, 1), 'src/long.ts': longHand(7) });
git(repo, ['add', '-A']); git(repo, ['commit', '-q', '-m', 'base']); const base = git(repo, ['rev-parse', 'HEAD']);
write(repo, { 'src/app.ts': 'export function clampTo(n: number, hi: number): number {\n  return n >= hi ? hi : n;\n}\n', 'dist/bundle.js': bundle(6000, 2), 'web/assets/index-Q3f9aZ.js': bundle(600, 2), 'src/long.ts': longHand(8) });
git(repo, ['add', '-A']); git(repo, ['commit', '-q', '-m', 'head']); const head = git(repo, ['rev-parse', 'HEAD']);
const pr = (tag, extra, env, timeout) => {
  const work = path.join(tmp, tag); fs.mkdirSync(work);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(here, '../pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', path.join(work, 'report.json'), '--out', path.join(work, 'report.md'), '--runs-dir', path.join(work, 'runs'), '--cache-dir', path.join(work, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project', ...extra],
    { cwd: work, encoding: 'utf8', timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 28, env: { ...process.env, ...env, LEAN_BREAK: [process.env.LEAN_BREAK, ...breaks, ...(env.LEAN_BREAK ? [env.LEAN_BREAK] : [])].filter(Boolean).join(',') } });
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  return { r, report, s: Math.round((Date.now() - t0) / 1000) };
};
try {
  // (a), (b), (c): one run
  const { r, report, s } = pr('whole', ['--time-budget', '600'], {}, 900000);
  ok(!!report, `the run reports (exit ${r.status}, signal ${r.signal}, ${s} s)`);
  const rows = report?.rows ?? [];
  const of = (f) => rows.filter((x) => x.file === f);
  const bundleRows = of('dist/bundle.js'), assetRows = of('web/assets/index-Q3f9aZ.js'), appRow = of('src/app.ts').find((x) => x.unit === 'clampTo'), longRows = of('src/long.ts');
  ok(bundleRows.length === 1 && bundleRows[0].coverage === 'artifact:built-output', `(a) the bundle is one artifact:built-output row (rows ${bundleRows.length}: ${[...new Set(bundleRows.map((x) => x.coverage))].slice(0, 3).join(', ')})`);
  ok(!!appRow && !/^skipped|^failed/.test(appRow.coverage ?? '') && !!appRow.verdict, `(a) the source unit clampTo runs and has a verdict (${appRow?.verdict} ${appRow?.coverage})`);
  ok(assetRows.length === 1 && assetRows[0].coverage === 'artifact:built-output', `(b) the minified asset is one artifact:built-output row (rows ${assetRows.length})`);
  ok(longRows.some((x) => x.unit === 'g7') && !longRows.some((x) => /built-output/.test(x.coverage ?? '')), `(c) the long hand-written file keeps its unit rows (g7: ${longRows.find((x) => x.unit === 'g7')?.coverage})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`built-output: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`built-output: ${all} checks pass`);
