#!/usr/bin/env node
// (lane p-silent, design/types-module-form.md) an added file whose every statement is a type declaration: its types unit
// taken out keeps the head's module form, so the typed reading compares the declarations alone (PASS-typed), and a types
// unit that does reach another file's emit stays read as before (new_types_reach).
// `node tests/types-module-form.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'types-module-form-'));
const env = { LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'types-module-form' : null].filter(Boolean).join(',') };
let failed = 0, all = 0;
try {
  for (const pair of ['new_types_module_form', 'new_types_reach', 'new_types_erased']) {
    for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env })) { all++; if (!r.ok) { failed++; console.log(`FAIL ${pair}: ${r.check}: ${String(r.detail).slice(0, 300)}`); } }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`types-module-form: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`types-module-form: ${all} checks pass`);
