#!/usr/bin/env node
// (lane q-outside, design/decorator-callbacks.md) a function handed to a decorator's call is a callback of the
// module's evaluation (common.mjs callbackUnits): pair decorator_callbacks.
// `node tests/decorator-callbacks.mjs` passes; `--break` turns the switch off and must turn it red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'decorator-callbacks-'));
const env = (b) => ({ LEAN_BREAK: [process.env.LEAN_BREAK, b].filter(Boolean).join(',') });
let failed = 0, all = 0;
const check = async (pair, b) => { let red = 0; for (const r of await prPair(path.join(here, 'pairs', pair), { tmp, env: env(b) })) { all++; if (!r.ok) { red++; console.log(`FAIL${b ? ` (${b} off)` : ''} ${pair}: ${r.check}: ${String(r.detail).slice(0, 400)}`); } } return red; };
try {
  if (BREAK) { failed = await check('decorator_callbacks', 'decorator-callbacks'); console.log(failed ? 'decorator-callbacks: the switch off turns decorator_callbacks red' : 'the switch off left decorator_callbacks green'); process.exit(1); }
  failed = await check('decorator_callbacks', null);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`decorator-callbacks: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`decorator-callbacks: ${all} checks pass`);
