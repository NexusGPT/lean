#!/usr/bin/env node
// (lane p-reach-load, design/own-text-head.md) a types unit whose every edit is a comment or JSDoc block the parent side
// drops (beside a removed declaration another unit holds) is erased: PASS-typed, never ASK 'the emitted JavaScript differs'.
// `node tests/own-text-head.mjs` passes; `--break` runs with LEAN_BREAK=own-text-head and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'own-text-head-'));
let rs;
try { rs = await prPair(path.join(here, 'pairs', 'own_text_head'), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'own-text-head'].filter(Boolean).join(',') } : {} }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`own-text-head: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`own-text-head: ${rs.length} checks pass`);
