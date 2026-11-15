#!/usr/bin/env node
// (lane p-reach-load, design/absent-export.md) under a runner that links imports by property (vitest; jest without native
// ESM), a named import its local module lacks is undefined at use: the module loads and its new unit runs (NEW); with no
// such runner Node's ESM link still refuses it (REFUSE).
// `node tests/absent-export.mjs` passes; `--break` runs with LEAN_BREAK=absent-export and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'absent-export-'));
let rs;
try { rs = await prPair(path.join(here, 'pairs', 'absent_export'), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'absent-export'].filter(Boolean).join(',') } : {} }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`absent-export: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`absent-export: ${rs.length} checks pass`);
