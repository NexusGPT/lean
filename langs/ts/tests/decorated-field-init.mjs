#!/usr/bin/env node
// (lane q-outside, design/decorated-field-init.md) an edit inside a decorated instance field's initializer is its
// constructor unit's (ci/ledger.mjs fieldConstructor): pair decorated_field_init. `node tests/decorated-field-init.mjs`
// passes; `--break` turns the switch off and must turn it red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'decorated-field-init-'));
const env = (b) => ({ LEAN_BREAK: [process.env.LEAN_BREAK, b].filter(Boolean).join(',') });
let failed = 0, all = 0;
const check = async (pair, b) => { let red = 0; for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env: env(b) })) { all++; if (!r.ok) { red++; console.log(`FAIL${b ? ` (${b} off)` : ''} ${pair}: ${r.check}: ${String(r.detail).slice(0, 400)}`); } } return red; };
try {
  if (BREAK) { failed = await check('decorated_field_init', 'decorated-field-init'); console.log(failed ? 'decorated-field-init: the switch off turns decorated_field_init red' : 'the switch off left decorated_field_init green'); process.exit(1); }
  failed = await check('decorated_field_init', null);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`decorated-field-init: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`decorated-field-init: ${all} checks pass`);
