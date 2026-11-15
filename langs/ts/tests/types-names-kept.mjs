#!/usr/bin/env node
// (lane p-silent, design/types-names-kept.md) an added file's types unit taken out keeps the names it declares, bound to
// `any`: a type-only import read in decorator metadata emits what the head emits (PASS-typed, new_types_names), while a
// declaration whose content the metadata reads (new_types_names_read, in the file; new_types_reach, in an importer) stays ASK.
// `node tests/types-names-kept.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'types-names-kept-'));
const env = { LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'types-names-kept' : null].filter(Boolean).join(',') };
let failed = 0, all = 0;
try {
  for (const pair of ['new_types_names', 'new_types_names_read', 'new_types_reach', 'new_types_module_form', 'new_types_erased']) {
    for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env })) { all++; if (!r.ok) { failed++; console.log(`FAIL ${pair}: ${r.check}: ${String(r.detail).slice(0, 300)}`); } }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`types-names-kept: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`types-names-kept: ${all} checks pass`);
