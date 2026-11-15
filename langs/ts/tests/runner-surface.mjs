#!/usr/bin/env node
// (the lead, design/runner-surface.md) a test file that binds a name lean's stand-in for the runner does not state still
// loads: an alias the runner states works (`vitest` of vitest), a name not modelled fails only the test that uses it.
// `node tests/runner-surface.mjs` passes; `--break` runs with both switches off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-surface-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'parent.ts'), 'export const other = 1;\n');
fs.writeFileSync(path.join(dir, 'candidate.ts'), 'export const other = 1;\nexport function twice(n: number): number {\n  return n * 2;\n}\n');
const run = (name, text) => {
  const t = path.join(dir, name), out = path.join(dir, name + '.json'); fs.writeFileSync(t, text);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'runner-surface,runner-surface-unstated' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'twice', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--tests', t, '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const text = (c) => JSON.stringify({ tests: c?.tests ?? null, why: (c?.records ?? []).map((r) => r?.reason).filter(Boolean).slice(0, 2) });
const passed = (c) => c?.tests?.passed ?? null; // the summary of the test files' run in lean's model of the runner
// 1. the alias: `vitest.fn()` is `vi.fn()`
const a = run('alias.test.ts', "import { describe, it, expect, vitest } from 'vitest';\nimport { twice } from './candidate';\ndescribe('twice', () => { it('doubles', () => { const f = vitest.fn((n: number) => twice(n)); expect(f(2)).toBe(4); expect(f).toHaveBeenCalledTimes(1); }); });\n");
ok(a && !/did not load/.test(text(a)) && passed(a) === 1, `a test that uses vitest's \`vitest\` loads and passes (${text(a).slice(0, 300)})`);
// 2. a name not modelled, bound and never used by the test of the unit
const b = run('unused.test.ts', "import { describe, it, expect, onTestFinished } from 'vitest';\nimport { twice } from './candidate';\ndescribe('twice', () => { it('doubles', () => { expect(twice(3)).toBe(6); }); it('other', () => { onTestFinished(() => {}); expect(1).toBe(1); }); });\n");
ok(b && !/did not load/.test(text(b)) && passed(b) === 1, `a test file that binds a name not modelled loads; the test that does not use it passes (${text(b).slice(0, 300)})`);
// 3. bun:test's mock(fn)
const c = run('bun.test.ts', "import { describe, it, expect, mock } from 'bun:test';\nimport { twice } from './candidate';\ndescribe('twice', () => { it('doubles', () => { const f = mock((n: number) => twice(n)); expect(f(5)).toBe(10); }); });\n");
ok(c && !/did not load/.test(text(c)) && passed(c) === 1, `a test that uses bun:test's mock(fn) loads and passes (${text(c).slice(0, 300)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`runner-surface: ${failed} check(s) failed`); process.exit(1); }
console.log('runner-surface: 3 checks pass');
