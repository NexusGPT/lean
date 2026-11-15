#!/usr/bin/env node
// (lane p-reach-load, design/test-helper-units.md) a module a test folder holds that registers no case is a helper of the
// tests: its new units are checked as any module's (NEW), not ASK(test module); a test file's own helper stays ASK.
// `node tests/test-helper-units.mjs` passes; `--break` runs with LEAN_BREAK=test-helper-units and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-helper-units-'));
let rs;
try { rs = await prPair(path.join(here, 'pairs', 'test_helper_units'), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'test-helper-units'].filter(Boolean).join(',') } : {} }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`test-helper-units: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`test-helper-units: ${rs.length} checks pass`);
