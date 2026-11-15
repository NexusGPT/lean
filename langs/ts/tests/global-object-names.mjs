#!/usr/bin/env node
// (lane q-runner, design/global-object-names.md) a new unit whose load graph reads `window` unguarded at a module's top
// level (through a tsconfig `paths` alias): every test lean writes of it under a node runner sets `window` to the global
// object before the module evaluates, as lean's sandbox binds it; a module whose reads are under `typeof` gets no line.
// The pair read as a pull request (tests/pr-pair.mjs), then its written texts run in a plain Node realm without `window`.
//   node tests/global-object-names.mjs            the checks pass
//   node tests/global-object-names.mjs --break    LEAN_BREAK=global-object-names: the stated pair goes red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-global-object-'));
let failed = 0, all = 0;
const check = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'global-object-names'].filter(Boolean).join(',');
// the preamble line itself: the browser's names of the global object are the global object, any other held global a handle
{
  const { loadPreamble } = await import('../exec/new-test.mjs');
  const [v] = loadPreamble(['$$$host', 'window'], 'vitest', './x', false), [j] = loadPreamble(['self'], 'jest', './x', true);
  check(v?.includes('if (!("window" in globalThis)) globalThis["window"] = globalThis;') && v.includes('globalThis["$$$host"] = handle();'), 'the vitest preamble sets window to the global object, $$$host to a handle');
  check(j?.startsWith('(() => {') && j.includes('if (!("self" in globalThis)) (globalThis as any)["self"] = globalThis;'), 'the jest preamble sets self to the global object');
  // the line run where Node has no window: the read the module makes at load then holds, as in lean's sandbox
  const body = String(v ?? '').replace(/^vi\.hoisted\(\(\) => \{/, '').replace(/\}\);$/, '');
  const ran = (() => { try { return new Function(`${body}; return typeof window?.matchMedia;`)(); } catch (e) { return `threw ${e.message}`; } finally { delete globalThis.window; delete globalThis.$$$host; } })();
  check(ran === 'undefined', `the preamble run in Node makes \`window?.matchMedia\` readable (got ${ran})`);
}
try {
  const rs = await prPair(path.join(here, 'pairs', 'new_unit_global_object'), { tmp, env: BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {} });
  for (const r of rs) check(r.ok, `new_unit_global_object: ${r.check}: ${String(r.detail).slice(0, 300)}`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`global-object-names: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`global-object-names: ${all} checks pass`);
