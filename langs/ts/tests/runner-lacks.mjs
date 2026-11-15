#!/usr/bin/env node
// (lane p-runner-fail, design/runner-lacks.md) a new unit's module imports a package no manifest declares and no install
// holds (a host's API, as `vscode`): every test lean writes of the unit mocks it, vitest and jest (a virtual module), unless
// the runner's own setup names it. Each pair read as a pull request (tests/pr-pair.mjs).
//   node tests/runner-lacks.mjs            the pairs pass
//   node tests/runner-lacks.mjs --break    LEAN_BREAK=runner-lacks,runner-lacks-required: the mocked pairs go red, exit 1
// new_unit_host_required (loadsLacking): an installed package whose load requires a module no install holds is mocked too
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const PAIRS = ['new_unit_host_package', 'new_unit_host_package_jest', 'new_unit_host_package_setup', 'new_unit_host_required'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-runner-lacks-'));
let failed = 0, all = 0;
// the observed form (design/observed-in-runner.md) states the packages the runner cannot resolve too: vitest's vi.mock,
// jest's virtual module with the unit required after it; none under the break
{
  if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'runner-lacks'].filter(Boolean).join(',');
  const { observedText } = await import('../exec/new-test.mjs');
  const cases = [{ i: 0, args: ['a'], outcome: { returned: 1 } }], lacking = new Map([['host-kit', new Set(['window'])]]);
  const v = observedText({ unit: 'slug', binding: 'slug', importFrom: './limits', dialect: 'vitest', cases, lacking });
  const j = observedText({ unit: 'slug', binding: 'slug', importFrom: './limits', dialect: 'jest', cases, lacking });
  const checks = [[v?.text.includes('vi.mock("host-kit", () => {') && v.text.includes("import { describe, it, expect, vi } from 'vitest';") && v.text.includes("import { slug } from './limits';"), 'the observed vitest text mocks host-kit'],
    [j?.text.includes('jest.mock("host-kit", () => {') && j.text.includes('}, { virtual: true });') && j.text.indexOf("const { slug } = require('./limits');") > j.text.indexOf('jest.mock('), 'the observed jest text mocks host-kit as a virtual module and requires the unit after it']];
  for (const [c, m] of checks) { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } }
  if (BREAK) process.env.LEAN_BREAK = process.env.LEAN_BREAK.split(',').filter((x) => x !== 'runner-lacks').join(',');
}
try {
  for (const p of PAIRS) {
    const rs = await prPair(path.join(here, 'pairs', p), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'runner-lacks', 'runner-lacks-required'].filter(Boolean).join(',') } : {} });
    for (const r of rs) { all++; if (!r.ok) { failed++; console.log(`FAIL ${p}: ${r.check}: ${String(r.detail).slice(0, 300)}`); } }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`runner-lacks: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`runner-lacks: ${all} checks pass`);
