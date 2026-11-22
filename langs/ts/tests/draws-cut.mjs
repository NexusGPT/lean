// (lane m-hard-survivors-lean-time, design/draws-cut.md) when lane B's bound cuts its draws, the row keeps the inputs both
// sides completed. No check reads a number of seconds: the worker is ended by the injected stop (exec/run.mjs
// LEAN_PHASE_KEEPS_TEST=stop-at:lane B@<input>, the parent's own killAt, as lane B's bound ends it) at a counted input.
//   same@25:  two versions the same on every input, cut at input 25: the row keeps drawsCut { completed 25, drawn 30 }
//             and its reason says "25 of 30 inputs completed on both sides before the cut"
//   same@10:  the same, cut at input 10: completed 10
//   differs:  a difference on every input, cut at input 25: ASK as today (held-witness holds a WITNESS only at its stages
//             past the draws), never the same verdict, no count
//   later:    a difference only at input 4 (the drawn 385, seed 1), counts handed for inputs 0 to 3, cut at 25: the count
//             withdrawn, ASK, no count
//   nocut:    no cut: the row as before (no drawsCut)
// --break: LEAN_BREAK=draws-cut, same@25 keeps no count (exit 0 when it does not).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-draws-cut-'));
const U = (body) => `export function total(n: number): number {\n  ${body}\n}\n`;
const run = (name, p, c, stop, brk) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(','), LEAN_PHASE_KEEPS_TEST: stop };
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', 'total', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', '60', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  try { const B = JSON.parse(fs.readFileSync(out, 'utf8'))?.certificate?.lanes?.B ?? null; return { verdict: B?.verdict, reason: B?.reason ?? null, cut: B?.bound?.drawsCut ?? null }; } catch { return { verdict: 'no verdict' }; }
};
const j = (x) => JSON.stringify(x).slice(0, 400);
const SAME_P = U('return n + 1;'), SAME_C = U('return 1 + n;'), DIFF_C = U('return n + 2;'), LATER_C = U('return n === 385 ? 0 : n + 1;');
if (process.argv.includes('--break')) {
  const s = run('b25', SAME_P, SAME_C, 'stop-at:lane B@25', 'draws-cut');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`draws-cut --break: same@25 without the count: ${j(s)}`);
  process.exit(!s.cut ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const s25 = run('s25', SAME_P, SAME_C, 'stop-at:lane B@25'), s10 = run('s10', SAME_P, SAME_C, 'stop-at:lane B@10');
const d25 = run('d25', SAME_P, DIFF_C, 'stop-at:lane B@25'), l25 = run('l25', SAME_P, LATER_C, 'stop-at:lane B@25'), none = run('none', SAME_P, SAME_C, '');
check('same@25: the row keeps 25 of 30 completed and says so', s25.cut?.completed === 25 && s25.cut?.drawn === 30 && s25.cut?.phase === 'lane B' && (s25.reason ?? '').includes('25 of 30 inputs completed on both sides before the cut'), j(s25));
check('same@10: the row keeps 10 of 30 completed', s10.cut?.completed === 10 && s10.cut?.drawn === 30, j(s10));
check('differs: a difference on every input, cut during the draws: ASK as today, no count', d25.verdict === 'ASK' && !d25.cut, j(d25));
check('later: a difference at input 4 after counts were handed: the count withdrawn, ASK, no count', l25.verdict === 'ASK' && !l25.cut, j(l25));
check('nocut: the row as before, no count', none.verdict === 'PASS-bounded' && !none.cut, j(none));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`draws-cut: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
