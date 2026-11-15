#!/usr/bin/env node
// (lane p-reach-load, design/callback-capture.md) a callback unit of a file the PR adds (a function handed to a module-level
// call) is captured as it is made and called on drawn inputs (NEW), never `not callable`.
// `node tests/callback-capture.mjs` passes; `--break` runs with LEAN_BREAK=callback-capture and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'callback-capture-'));
let rs;
try { rs = await prPair(path.join(here, 'pairs', 'callback_capture'), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'callback-capture'].filter(Boolean).join(',') } : {} }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`callback-capture: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`callback-capture: ${rs.length} checks pass`);
