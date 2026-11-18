#!/usr/bin/env node
// (lane m-world-restate, design/m-world-test-root.md) vitest's own project root option, `test.root`: a package that keeps its
// vitest config in a sub-folder (`vitest --config test/vitest.config.mjs`) and sets the project root from it
// (`test: { root: resolve(dirname(fileURLToPath(import.meta.url)), '..'), include: ['src/**/*.spec.ts'] }`) selects its tests
// under that root. lean's selection reading (environment.mjs testSelection) read only Vite's top-level `root`, so it took
// the config's folder as the root, found no selected test under it, and the writer refused every test ("the package's
// vitest selection names no test at ..."). Here: the selection names a test under the package's src, and the nearest
// folder of selected tests is the unit's own.
// The fixture sits under a folder whose name holds `#` and a space, as a checkout may: the config's `import.meta.url` is the
// path percent-encoded, as Node gives it, and read back decoded (LEAN_BREAK=m-world-config-url: the raw text, as before).
//   node tests/m-world-test-root.mjs               the checks pass
//   node tests/m-world-test-root.mjs --break       LEAN_BREAK=m-world-test-root: red, exit 1
//   node tests/m-world-test-root.mjs --break-url   LEAN_BREAK=m-world-config-url: red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const BREAK = process.argv.includes('--break') ? 'm-world-test-root' : process.argv.includes('--break-url') ? 'm-world-config-url' : null;
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, BREAK].filter(Boolean).join(',');
const { testSelection } = await import('../exec/environment.mjs');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'm-world #test root-'));
try {
  const put = (rel, t) => { const f = path.join(top, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  put('package.json', JSON.stringify({ name: 'test-root', private: true, scripts: { test: 'vitest --config test/vitest.config.mjs' }, devDependencies: { vitest: '3' } }));
  put('test/vitest.config.mjs', "import { dirname, resolve } from 'node:path';\nimport { fileURLToPath } from 'node:url';\nimport { defineConfig } from 'vitest/config';\n\nconst packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');\n\nexport default defineConfig({\n  test: {\n    root: packageRoot,\n    globals: true,\n    include: ['src/**/*.spec.ts'],\n  },\n});\n");
  put('src/repositories/one.repository.ts', 'export const one = () => 1;\n');
  put('src/repositories/one.repository.spec.ts', "import { one } from './one.repository';\ntest('one', () => { expect(one()).toBe(1); });\n");
  put('src/repositories/two.repository.ts', 'export const two = () => 2;\n');
  const unit = path.join(top, 'src/repositories/two.repository.ts');
  const sel = testSelection(unit);
  console.log(`selection: config ${sel?.config ? path.relative(top, sel.config) : null}, roots ${JSON.stringify((sel?.roots ?? []).map((r) => path.relative(top, r) || '.'))}, unread ${sel?.unread ?? null}`);
  ok(!!sel && !sel.unread, 'the selection reads');
  ok(!!sel?.selects && sel.selects(path.join(top, 'src/repositories/two.repository.two.lean.spec.ts')), "a `.spec.ts` beside the unit is selected (the project root is the config's test.root)");
  ok(!!sel?.selects && !sel.selects(path.join(top, 'src/repositories/two.repository.two.lean.test.ts')), 'a `.test.ts` is not (the include asks `.spec.ts`)');
  const near = sel?.nearest ? sel.nearest(unit) : [];
  ok(near.length > 0 && path.relative(top, near[0].dir) === path.join('src', 'repositories'), `the nearest folder of selected tests is the unit's own (${near.map((x) => path.relative(top, x.dir))[0] ?? 'none'})`);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
console.log(`m-world-test-root: ${all - failed} of ${all} checks pass${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
