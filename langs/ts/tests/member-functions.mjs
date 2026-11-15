#!/usr/bin/env node
// (lane q-outside, design/member-functions.md) a function a top-level statement assigns to a member is a captured
// unit (common.mjs callbackUnits memberAssigned): pair member_functions.
// `node tests/member-functions.mjs` passes; `--break` turns the switch off and must turn it red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'member-functions-'));
const env = (b) => ({ LEAN_BREAK: [process.env.LEAN_BREAK, b].filter(Boolean).join(',') });
let failed = 0, all = 0;
const check = async (pair, b) => { let red = 0; for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env: env(b) })) { all++; if (!r.ok) { red++; console.log(`FAIL${b ? ` (${b} off)` : ''} ${pair}: ${r.check}: ${String(r.detail).slice(0, 400)}`); } } return red; };
try {
  if (BREAK) { failed = await check('member_functions', 'member-functions'); console.log(failed ? 'member-functions: the switch off turns member_functions red' : 'the switch off left member_functions green'); process.exit(1); }
  failed = await check('member_functions', null);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`member-functions: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`member-functions: ${all} checks pass`);
