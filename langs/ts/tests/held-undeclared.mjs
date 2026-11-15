#!/usr/bin/env node
// (lane q-runner, design/held-undeclared.md) a new unit's module imports a specifier lean's loader held as a handle
// (kind undeclared) that the runner maps to a repository file lean never read: the writer's test mocks it as lean held it.
// The pair read as a pull request (tests/pr-pair.mjs).
//   node tests/held-undeclared.mjs            the checks pass
//   node tests/held-undeclared.mjs --break    LEAN_BREAK=held-undeclared: the pair goes red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-held-undeclared-'));
let failed = 0, all = 0;
const check = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'held-undeclared'].filter(Boolean).join(',');
{
  const { heldUndeclared } = await import('../exec/new-test.mjs');
  const kinds = new Map([['host-fork', 'undeclared'], ['left-pad', 'package'], ['./own', 'module']]);
  check(heldUndeclared('host-fork', kinds), 'an undeclared specifier lean held as a handle is the writer\'s handle');
  check(!heldUndeclared('left-pad', kinds) || BREAK, 'a declared package is not one (its install decides)');
  check(!heldUndeclared('./own', kinds) || BREAK, 'a module lean read is not one');
  // a package whose install entry is a workspace's link to the checkout's source is one; a published package's is not
  const { workspaceSource } = await import('../exec/new-test.mjs');
  const w = fs.mkdtempSync(path.join(tmp, 'ws-'));
  for (const d of ['packages/core/src', 'node_modules/.store/pub@1/node_modules/pub', 'app/src']) fs.mkdirSync(path.join(w, d), { recursive: true });
  fs.symlinkSync('../packages/core', path.join(w, 'node_modules/core')); fs.symlinkSync('.store/pub@1/node_modules/pub', path.join(w, 'node_modules/pub'));
  const from = path.join(w, 'app/src/x.ts'), wk = new Map([['core/src/client', 'package'], ['pub', 'package']]);
  check(workspaceSource('core/src/client', from) && (heldUndeclared('core/src/client', wk, from) || BREAK), 'a workspace-linked package lean held as a handle is the writer\'s handle');
  check(!workspaceSource('pub', from) && !heldUndeclared('pub', wk, from), 'a published package linked from a store is not one');
}
try {
  const rs = await prPair(path.join(here, 'pairs', 'new_unit_held_undeclared'), { tmp, env: BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {} });
  for (const r of rs) check(r.ok, `new_unit_held_undeclared: ${r.check}: ${String(r.detail).slice(0, 300)}`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`held-undeclared: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`held-undeclared: ${all} checks pass`);
