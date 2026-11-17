#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, cost) the second attempts' CPU cap per pull request: with the cap spent
// (LEAN_REAL_CPU_SECONDS=0) a qualifying unit gets no second attempt, keeps its first row and names the cut; the run's
// record counts the cut. `node tests/real-cost.mjs` passes; `--break` (real-cpu-cap off: no cap) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fixture, prRows, rowOf } from './real-on-demand.mjs';
const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-cost-'));
const fx = fixture(root);
const rows = prRows(root, fx, 'cap', { LEAN_REAL_CPU_SECONDS: '0', ...(BREAK ? { LEAN_BREAK: 'real-cpu-cap' } : {}) });
const g = rowOf(rows, 'guard.ts', 'guardOk');
const said = JSON.stringify({ verdict: g?.verdict ?? null, realAttempt: g?.realAttempt ?? null });
console.log(`capped unit: ${said}`);
ok(g?.verdict === 'ASK' && /CPU cap \(0 s/.test(String(g?.realAttempt?.skipped ?? '')), `with the cap spent, the qualifying unit keeps its first row and names the cut (${said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-cost: ${failed} check(s) failed`); process.exit(1); }
console.log('real-cost: 1 check passes');
