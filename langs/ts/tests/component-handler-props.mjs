#!/usr/bin/env node
// (lane p-components, design/component-handler-props.md) an `on...` attribute of a component tag is a prop the server
// form hands the child, so its edit is read through the importer's unit, never `component code only the browser module
// runs`. The pair read as a pull request (tests/pr-pair.mjs) on a worktree and on commits only, svelte linked from
// LEAN_COMPONENT_MODULES.
//   node tests/component-handler-props.mjs            every check passes
//   node tests/component-handler-props.mjs --break    LEAN_BREAK=component-handler-props: must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const PAIRS = ['sfc_svelte_component_prop'];
const env = BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'component-handler-props'].filter(Boolean).join(',') } : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-component-handler-props-'));
let failed = 0, total = 0; const ok = (c, what) => { total++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
try {
  for (const worktree of [true, false]) {
    const got = await Promise.all(PAIRS.map((p) => prPair(path.join(here, 'pairs', p), { tmp, env, worktree })));
    PAIRS.forEach((p, i) => { for (const r of got[i]) ok(r.ok, `${p}${worktree ? '' : ' (commits only)'}: ${r.check}: ${r.detail}`); });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`component-handler-props${BREAK ? ' --break' : ''}: ${failed} of ${total} check(s) failed`); process.exit(1); }
console.log(`component-handler-props${BREAK ? ' --break' : ''}: ${total} checks pass`);
