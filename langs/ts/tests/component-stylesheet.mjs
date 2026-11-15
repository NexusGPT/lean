#!/usr/bin/env node
// (lane p-components, design/component-stylesheet.md) a changed line of a component's style block is decided by the two
// stylesheets the repository's compiler emits: the same rules in the same order PASS-proved, a difference a WITNESS on the
// ledger row naming selector, property and both values, a comment line inert, a stylesheet the install cannot emit ASK
// with its reason. The pairs read as pull requests (tests/pr-pair.mjs), on a worktree and on commits only (the bench's
// form: the scss partial read from the side), the compilers (vue, svelte, sass) linked from LEAN_COMPONENT_MODULES.
//   node tests/component-stylesheet.mjs            every check passes
//   node tests/component-stylesheet.mjs --break    the same checks with LEAN_BREAK=component-stylesheet: must fail
//   node tests/component-stylesheet.mjs --break component-stylesheet-paths    the tsconfig-paths load off: must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
import { compareStyles } from '../components.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const at = process.argv.indexOf('--break'), BREAK = at >= 0;
const SWITCH = BREAK && process.argv[at + 1] && !process.argv[at + 1].startsWith('-') ? process.argv[at + 1] : 'component-stylesheet';
const PAIRS = ['sfc_vue_style', 'sfc_vue_style_same', 'sfc_vue_scss_use', 'sfc_svelte_style', 'sfc_vue_less_missing', 'sfc_vue_scss_paths'];
const env = BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, SWITCH].filter(Boolean).join(',') } : {};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-component-stylesheet-'));
let failed = 0, total = 0; const ok = (c, what) => { total++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
// the comparison itself: whitespace, comments and at-rule spacing aside; a declaration, a rule, the order
ok(compareStyles('.a{x:1} /* c */', '.a { x : 1 }').same, 'compareStyles: whitespace and comments aside the rules are the same');
ok(compareStyles('@media (max-width: 3px){.a{x:1}}', '@media (max-width:3px){.a{x:2}}').delta?.join() === '@media (max-width:3px) › .a { x: 1 -> 2 }', 'compareStyles: a declaration inside an at-rule');
ok(compareStyles('.a{x:1}.b{y:1}', '.b{y:1}.a{x:1}').delta?.join() === 'rule order', 'compareStyles: the same rules in another order differ (the cascade reads the order)');
ok(compareStyles('.a{x:1}', '.a{x:1}.c,.d{z:url("a;b") !important}').delta?.join() === '.c,.d added { z: url("a;b") !important }', 'compareStyles: an added rule, a string holding `;`');
try {
  for (const worktree of [true, false]) {
    const got = await Promise.all(PAIRS.map((p) => prPair(path.join(here, 'pairs', p), { tmp, env, worktree })));
    PAIRS.forEach((p, i) => { for (const r of got[i]) ok(r.ok, `${p}${worktree ? '' : ' (commits only)'}: ${r.check}: ${r.detail}`); });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`component-stylesheet${BREAK ? ' --break ' + SWITCH : ''}: ${failed} of ${total} check(s) failed`); process.exit(1); }
console.log(`component-stylesheet${BREAK ? ' --break ' + SWITCH : ''}: ${total} checks pass`);
