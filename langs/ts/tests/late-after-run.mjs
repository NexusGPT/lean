#!/usr/bin/env node
// (lane r3-late, design/late-after-run.md) An error that escapes after a unit's run, in the process that ran it, is that
// unit's: the unit keeps its verdict and its result names what escaped (bound.lateAfterRun); the side never crashes on it.
// The escape is LEAN_WORKER_CRASH_TEST=late-rejection: a rejection nothing handles, made after the run (exec/worker.mjs for
// the pair's lane B worker, exec/new-unit.mjs for a new unit's child).
//   pair      check.mjs on a pair whose change doubles to triples: WITNESS, the late rejection named
//   new unit  check.mjs on the candidate alone: its record, not a harness ASK, the late rejection named
//   node langs/ts/tests/late-after-run.mjs           every check green
//   node langs/ts/tests/late-after-run.mjs --break   under LEAN_BREAK=late-after-run every check red (the side exits 1)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const brk = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}: ${got}`); };
const unit = (k) => `export function scale(x: number): number {\n  return x * ${k};\n}\n`;
const dir = fs.mkdtempSync(path.join(here, '..', '.late-after-run-'));
try {
  fs.writeFileSync(path.join(dir, 'parent.ts'), unit(2));
  fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(3));
  const run = (pair) => {
    const out = path.join(dir, `${pair ? 'pair' : 'new'}.json`);
    const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_WORKER_CRASH_TEST: 'late-rejection', LEAN_BREAK: brk ? 'late-after-run' : '' };
    const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), ...(pair ? ['--parent', path.join(dir, 'parent.ts')] : []), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'scale', '--n', '5', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
    try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
  };
  const named = (b) => (b?.bound?.lateAfterRun ?? []).some((m) => /the worker crash test: a rejection after the run/.test(m));
  const p = run(true), n = run(false);
  const okP = p.verdict === 'WITNESS' && named(p), okN = !/^harness/.test(n.reason ?? '') && n.verdict !== null && named(n);
  say(brk ? !okP : okP, `pair: the unit keeps its verdict and names the late rejection${brk ? ' (red wanted)' : ''}`, `${p.verdict} ${JSON.stringify(p.bound?.lateAfterRun ?? null).slice(0, 160)} ${String(p.reason ?? '').slice(0, 160)}`);
  say(brk ? !okN : okN, `new unit: its result, not a harness stop, names the late rejection${brk ? ' (red wanted)' : ''}`, `${n.verdict} ${JSON.stringify(n.bound?.lateAfterRun ?? null).slice(0, 160)} ${String(n.reason ?? '').slice(0, 160)}`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
