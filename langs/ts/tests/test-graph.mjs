#!/usr/bin/env node
// (lane m-merge-lean, design/compiled-graph.md "The pair runs share the tests' graph") lane B's observation loads the PR's
// test files in each pair run's worker. A test whose config builds an alias from its own folder to another workspace
// package's source loads that package's modules too. Two forked pair runs of one unit in one parent process: the first
// worker compiles the tests' graph, the second takes it from what the first handed back and compiles none of it.
// Counted, not timed (run.mjs testGraphStats: each worker's compiles made and taken). The rows stay the same.
// `node tests/test-graph.mjs` passes; `--break` (LEAN_BREAK=test-graph) must fail. LEAN=<tree> runs another tree's lean.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'test-graph'].filter(Boolean).join(',');
const ts = process.env.LEAN ? path.join(process.env.LEAN, 'langs', 'ts') : path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = await import(path.join(ts, 'exec', 'run.mjs'));
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'test-graph-'));
const put = (rel, t) => { const f = path.join(top, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
try {
  fs.mkdirSync(path.join(top, '.git')); // a checkout's root: the worker reads the whole tree, as on a repository
  // a workspace package the app's tests reach only through the config's alias, a few modules deep
  put('packages/shared/src/index.ts', "export { scale } from './scale';\nexport { label } from './label';\n");
  put('packages/shared/src/scale.ts', "export const scale = (n: number, k: number): number => n * k;\n");
  put('packages/shared/src/label.ts', "export const label = (s: string): string => `[${s}]`;\n");
  put('package.json', JSON.stringify({ name: 'root', private: true, type: 'module', workspaces: ['app', 'packages/*'] }));
  put('app/package.json', JSON.stringify({ name: 'app', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '3' } }));
  put('app/vitest.config.ts', "import { dirname, resolve } from 'node:path';\nimport { fileURLToPath } from 'node:url';\nimport { defineConfig } from 'vitest/config';\nconst rootDir = dirname(fileURLToPath(import.meta.url));\nexport default defineConfig({ resolve: { alias: [{ find: '@ws/shared', replacement: resolve(rootDir, '../packages/shared/src/index.ts') }] }, test: { environment: 'node' } });\n");
  const unit = (k) => `import { scale } from '@ws/shared';\nexport function price(qty: number): number {\n  if (qty >= ${k}) return scale(qty, 9);\n  return scale(qty, 10);\n}\n`;
  put('app/src/parent.ts', unit(10)); put('app/src/candidate.ts', unit(11));
  put('app/src/candidate.test.ts', "import { describe, it, expect } from 'vitest';\nimport { price } from './candidate';\nimport { label } from '@ws/shared';\ndescribe('price', () => { it('prices ten', () => { expect(label(String(price(10)))).toBe('[90]'); }); });\n");
  const pair = { parent: path.join(top, 'app/src/parent.ts'), candidate: path.join(top, 'app/src/candidate.ts'), unit: 'price', n: 12, seed: 1, recordHead: 'test' };
  const rows = [];
  for (let i = 0; i < 2; i++) rows.push(await R.runPair(pair));
  const w = R.testGraphStats?.workers ?? [];
  console.log(`workers: ${JSON.stringify(w)}; verdicts ${rows.map((r) => r.verdict).join(', ')}`);
  ok(rows.every((r) => r.verdict === rows[0].verdict), `the two runs give the same verdict (${rows.map((r) => r.verdict).join(', ')})`);
  ok(w.length >= 1 && w[0].compiled > 0 && w[0].handed > 0, `the first worker compiles the tests' graph and hands it back (${JSON.stringify(w[0] ?? null)})`);
  ok(w.length >= 2 && w[1].compiled === 0 && w[1].taken >= 3, `the second worker compiles none of it and takes at least the workspace package's three modules (${JSON.stringify(w[1] ?? null)})`);
  const strip = (r) => JSON.stringify(r, (k, v) => (/^(ms|seconds|cpu|wall|timing|took|elapsed|recordHead|leanHead)$/i.test(k) ? undefined : v));
  ok(strip(rows[0]) === strip(rows[1]), 'the rows are the same, timings aside');
} finally { fs.rmSync(top, { recursive: true, force: true }); }
if (failed) { console.log(`test-graph: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`test-graph: ${all} checks pass`);
