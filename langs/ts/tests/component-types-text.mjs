#!/usr/bin/env node
// (lane p-components, design/component-types-text.md) a component's types unit is read by its own text, the head's
// emitted module with the type hunks of the emitted diff put back, as a TypeScript file's types unit is: a type-only edit
// beside a behaviour edit is PASS-typed, the behaviour edit's unit keeps its WITNESS. The pair read as a pull request
// (tests/pr-pair.mjs) on a worktree and on commits only, vue linked from LEAN_COMPONENT_MODULES.
//   node tests/component-types-text.mjs            every check passes
//   node tests/component-types-text.mjs --break    LEAN_BREAK=component-types-text: must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const PAIRS = ['sfc_vue_types_text'];
const env = BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'component-types-text'].filter(Boolean).join(',') } : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-component-types-text-'));
let failed = 0, total = 0; const ok = (c, what) => { total++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
try {
  for (const worktree of [true, false]) {
    const got = await Promise.all(PAIRS.map((p) => prPair(path.join(here, 'pairs', p), { tmp, env, worktree })));
    PAIRS.forEach((p, i) => { for (const r of got[i]) ok(r.ok, `${p}${worktree ? '' : ' (commits only)'}: ${r.check}: ${r.detail}`); });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`component-types-text${BREAK ? ' --break' : ''}: ${failed} of ${total} check(s) failed`); process.exit(1); }
console.log(`component-types-text${BREAK ? ' --break' : ''}: ${total} checks pass`);
