#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the trigger) a held row survives the worker: the worker dies in the second
// phase (LEAN_LEDGER_TEST_FAULT=worker-crash-real-phase), and the unit it held for a second attempt keeps its first
// attempt's row (undecided, its own stops), committed by the supervisor from the pass's folder, never a failed task; the
// units it had decided keep their rows. `node tests/real-held-rows.mjs` passes; `--break` (real-held-rows off: the held
// row is not written) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fixture, prRows, rowOf, proposedOf, strip } from './real-on-demand.mjs';
const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-held-rows-'));
const fx = fixture(root);
const rows = prRows(root, fx, 'crash', { LEAN_LEDGER_TEST_FAULT: 'worker-crash-real-phase', ...(BREAK ? { LEAN_BREAK: 'real-held-rows' } : {}) });
const off = prRows(root, fx, 'off', { LEAN_BREAK: 'new-unit-installed' }); // the first attempt's row, as the mechanism off gives it
const g = rowOf(rows, 'guard.ts', 'guardOk'), f = rowOf(rows, 'forms.ts', 'check'), p = rowOf(rows, 'plain.ts', 'double');
const said = JSON.stringify({ verdict: g?.verdict ?? null, coverage: g?.coverage ?? null, reason: String(g?.reason ?? '').slice(0, 160), realAttempt: g?.realAttempt ?? null });
console.log(`held unit after the worker died: ${said}`);
const stderr = fs.readFileSync(path.join(root, 'crash.stderr'), 'utf8');
ok(/worker: crash|exit 73|crash/.test(stderr), `the worker died in the second phase (${stderr.split('\n').filter((l) => /crash|exit/.test(l)).slice(0, 2).join(' | ').slice(0, 200)})`);
const { realAttempt, ...gFirst } = g ?? {};
const same = !!g && JSON.stringify(strip(gFirst)) === JSON.stringify(strip(rowOf(off, 'guard.ts', 'guardOk')));
ok(same && /worker ended before the second attempt/.test(String(realAttempt?.stop ?? '')), `the held unit's row is its first attempt's row (the same as with the mechanism off), naming the second attempt the worker did not end, never a failed task (equal ${same}; ${said})`);
ok(f?.verdict === 'NEW' && proposedOf(f)?.check?.passed > 0 && p?.verdict === 'NEW' && proposedOf(p)?.check?.passed > 0, `the decided units keep their rows (${JSON.stringify([f?.verdict, f?.coverage, p?.verdict, p?.coverage])})`);
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-held-rows: ${failed} check(s) failed`); process.exit(1); }
console.log('real-held-rows: 3 checks pass');
