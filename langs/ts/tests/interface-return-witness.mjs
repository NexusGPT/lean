#!/usr/bin/env node
// (lane p-reach-load, design/interface-return-witness.md) an interface difference that is the return type's alone: lane B's
// same-input WITNESS answers it; any other interface ASK keeps check.mjs's reason on its row.
// `node tests/interface-return-witness.mjs` passes; `--break` runs each switch off (interface-return-witness,
// check-reason-kept) and each must turn the pair red.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'interface-return-witness-'));
const pair = path.join(here, 'pairs', 'interface_return_witness');
let failed = 0;
try {
  if (!BREAK) {
    const rs = await prPair(pair, { tmp }); const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
    if (bad.length) { console.log(`interface-return-witness: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
    console.log(`interface-return-witness: ${rs.length} checks pass`);
  } else {
    for (const m of ['interface-return-witness', 'check-reason-kept']) {
      const rs = await prPair(pair, { tmp, env: { LEAN_BREAK: [process.env.LEAN_BREAK, m].filter(Boolean).join(',') } }); const bad = rs.filter((r) => !r.ok);
      for (const r of bad) console.log(`red under ${m}: ${r.check}: ${r.detail}`);
      if (bad.length) failed++;
    }
    console.log(`interface-return-witness --break: ${failed} of 2 switches turn the pair red`); process.exit(1);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
