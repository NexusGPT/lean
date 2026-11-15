#!/usr/bin/env node
// (lane p-reach-load, design/typed-flow-texts.md) the typed reading reads a changed Flow file as it reads every other file
// (Flow-stripped): a Flow-only types change (an opaque type made plain) is PASS-typed, a code change is not.
// `node tests/typed-flow-texts.mjs` passes; `--break` runs with LEAN_BREAK=typed-flow-texts and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-flow-texts-'));
let rs;
try { rs = await prPair(path.join(here, 'pairs', 'typed_flow_texts'), { tmp, env: BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'typed-flow-texts'].filter(Boolean).join(',') } : {} }); }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`typed-flow-texts: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`typed-flow-texts: ${rs.length} checks pass`);
