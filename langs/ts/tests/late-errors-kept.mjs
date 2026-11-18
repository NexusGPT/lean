// (lane m-merge-lean, design/late-errors-kept.md) a run whose unit fires many promises it never awaits (budget-input's
// switch-off fixture: 30,000 `fetch(String(i))` on an odd input, each rejecting late) keeps a bounded number of late
// errors (LATE_ERRORS_KEPT) and counts the rest in one line, so the run ends inside its budget and its output stays small;
// the verdict is unchanged in kind. Before, every late rejection was kept and written to stderr (40,000 entries, 17 MB),
// and budget-input's own child, spawned with the default output buffer, never returned a verdict.
// `node tests/late-errors-kept.mjs` passes; `--break` (LEAN_BREAK=late-errors-kept) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0, failed = 0;
const ok = (c, m) => { if (c) checks++; else { failed++; console.log(`late-errors-kept: FAIL ${m}`); } };
const R = await import('../exec/run.mjs');
const KEPT = R.LATE_ERRORS_KEPT;
ok(Number.isInteger(KEPT) && KEPT > 0, `a named bound of the late errors a run keeps (${KEPT})`);
const unit = (k) => `export function spin(n: number): number {\n  if (n % 2 === 1) for (let i = 0; i < 30000; i++) void fetch(String(i));\n  return n < 0 ? n * ${k} : n * 2;\n}\n`;
const dir = fs.mkdtempSync(path.join(here, '..', '.late-errors-kept-'));
try {
  fs.writeFileSync(path.join(dir, 'parent.ts'), unit(2)); fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(3));
  const out = path.join(dir, 'out.json'), t0 = Date.now();
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'budget-input', ...(BREAK ? ['late-errors-kept'] : [])].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'spin', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 300000 });
  const s = (Date.now() - t0) / 1000;
  let o = {}; try { o = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { o = {}; }
  const B = o.certificate?.lanes?.B ?? {}, late = B.bound?.lateAfterRun ?? [];
  ok(r.status === 0 && s < 60, `the child ends inside 60 s (exit ${r.status}, ${s.toFixed(1)} s)`);
  ok(B.verdict === 'ASK' && /^input [1-9]\d*: parent budget: more than 20000 environment operations/.test(B.reason ?? ''), `the verdict is unchanged in kind (lane B ${B.verdict}: ${String(B.reason ?? '').slice(0, 120)})`);
  ok(late.length <= KEPT + 1 && /^and \d+ more late errors? of this run, not kept$/.test(String(late.at(-1) ?? '')), `the late errors kept are at most ${KEPT}, the rest counted in one line (${late.length}; last ${JSON.stringify(String(late.at(-1) ?? '').slice(0, 80))})`);
  ok(Buffer.byteLength(r.stderr ?? '') < 65536, `the run's own output stays small (stderr ${Buffer.byteLength(r.stderr ?? '')} bytes)`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
if (failed) { console.log(`late-errors-kept: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`late-errors-kept: ${checks} checks pass`);
