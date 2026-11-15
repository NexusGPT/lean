#!/usr/bin/env node
// (lane p-silent, design/static-field-load.md) a class's static field is set when the class is defined: its edit is the
// module unit's (ci/ledger.mjs staticOwner) and the module unit observes each class's own static values (exec/run.mjs
// classStatics), so a changed static value is a WITNESS (static_field_load) and an equal one is not (static_field_same).
// `node tests/static-field-load.mjs` passes; `--break` runs each switch off alone and each must turn static_field_load red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'static-field-load-'));
const env = (b) => ({ LEAN_BREAK: [process.env.LEAN_BREAK, b].filter(Boolean).join(',') });
let failed = 0, all = 0;
const check = async (pair, b) => { let red = 0; for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env: env(b) })) { all++; if (!r.ok) { red++; console.log(`FAIL${b ? ` (${b} off)` : ''} ${pair}: ${r.check}: ${String(r.detail).slice(0, 300)}`); } } return red; };
try {
  if (BREAK) { for (const b of ['static-field-load', 'static-field-observed']) failed += (await check('static_field_load', b)) ? 1 : 0; if (failed < 2) console.log('a switch off left static_field_load green'); else console.log('static-field-load: each switch off turns static_field_load red'); process.exit(1); }
  for (const pair of ['static_field_load', 'static_field_same']) failed += await check(pair, null);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`static-field-load: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`static-field-load: ${all} checks pass`);
