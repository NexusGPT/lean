#!/usr/bin/env node
// (lane p-reach-load, design/component-own-text.md) a component's types unit is read by its own hunks put back on the
// component's text, compiled by the repository's compiler: a type-only edit is PASS-typed, one the compiler turns into
// code (a props type) stays ASK. Needs LEAN_COMPONENT_MODULES (a folder holding the vue package), as tests/hs-components.mjs.
// `node tests/component-own-text.mjs` passes; `--break` runs with LEAN_BREAK=component-own-text and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'component-own-text-'));
let rs;
const env = BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'component-own-text'].filter(Boolean).join(',') } : {};
// as the worktree holds the pair, then as the bench gives a repository (its two commits, no file of them): the head's side read from git
try { rs = [...await prPair(path.join(here, 'pairs', 'component_own_text'), { tmp, env }), ...(await prPair(path.join(here, 'pairs', 'component_own_text'), { tmp, env, worktree: false })).map((r) => ({ ...r, check: `${r.check} (commits only)` }))]; }
finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = rs.filter((r) => !r.ok); for (const r of bad) console.log(`FAIL ${r.check}: ${r.detail}`);
if (bad.length) { console.log(`component-own-text: ${bad.length} of ${rs.length} check(s) failed`); process.exit(1); }
console.log(`component-own-text: ${rs.length} checks pass`);
