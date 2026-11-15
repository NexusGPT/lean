#!/usr/bin/env node
// (lane q-outside, design/implicit-constructor.md) an instance field of a class that declares no constructor is the
// unit of the constructor the language writes for it (common.mjs implicitConstructorUnit, ci/ledger.mjs fieldConstructor):
// pair implicit_ctor. `node tests/implicit-constructor.mjs` passes; `--break` turns the switch off and must turn it red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'implicit-constructor-'));
const env = (b) => ({ LEAN_BREAK: [process.env.LEAN_BREAK, b].filter(Boolean).join(',') });
let failed = 0, all = 0;
const check = async (pair, b) => { let red = 0; for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env: env(b) })) { all++; if (!r.ok) { red++; console.log(`FAIL${b ? ` (${b} off)` : ''} ${pair}: ${r.check}: ${String(r.detail).slice(0, 400)}`); } } return red; };
try {
  if (BREAK) { failed = await check('implicit_ctor', 'implicit-constructor'); console.log(failed ? 'implicit-constructor: the switch off turns implicit_ctor red' : 'the switch off left implicit_ctor green'); process.exit(1); }
  failed = await check('implicit_ctor', null);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`implicit-constructor: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`implicit-constructor: ${all} checks pass`);
