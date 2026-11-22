#!/usr/bin/env node
// tests/host-closed.mjs (m-hard-ask, design/host-closed.md): code under check makes no code from text in lean's own realm.
// Each entry is started as a caller starts it, WITHOUT the option (the entry starts itself closed). Counted, never timed:
//   1. attacked (check.mjs): a load that reaches for the worker's process through Error's function maker and writes
//      LEAN_BREAK=reach-instanceof and LEAN_TEST_CLOCK_CUT=both:0:call, the refusal caught: rate WITNESS on drawn input 1
//      with no cut input, as the victim alone gives (on 9690d4aa67: the witness only by the search, and input 0 cut)
//   2. reach (exec/run.mjs): the candidate tries the host's function maker: the engine's EvalError, PASS-bounded against
//      the parent that names it (on 9690d4aa67: the real process, WITNESS)
//   3. parity (exec/run.mjs, a control): the program's own eval, new Function, Function('return this')() and a function
//      literal's constructor with a text give plain Node's values: PASS-bounded
//   4. template (exec/run.mjs, a control): lodash's template compiles with the side's function maker: PASS-bounded
//   5. pr (pr.mjs through tests/pr-pair.mjs): an added file whose load tries the reach: its probe is NEW with no cut input,
//      and the victim beside it is WITNESS (on 9690d4aa67: probe ASK, input 0 cut by the written test-only name)
//   6. the second start changes nothing: exec/run.mjs on `reach` started with the option by the caller gives the same verdict
// `node tests/host-closed.mjs` passes; `--break` (LEAN_BREAK=host-code-open for every run) must fail (1, 2, 5).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..'), F = path.join(here, 'fixtures', 'host-closed');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'host-code-open' : null].filter(Boolean).join(',') };
if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'host-closed-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (entry, dir, unit, extra = []) => {
  const out = path.join(tmp, `${path.basename(dir)}-${unit}-${n}-${extra.length}.json`);
  const r = spawnSync(process.execPath, [...extra, path.join(ts, entry), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts });
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  const B = entry === 'check.mjs' ? d?.certificate?.lanes?.B ?? {} : d ?? {};
  return { exit: r.status, verdict: d?.verdict ?? null, laneB: B.verdict ?? null, input: JSON.stringify((entry === 'check.mjs' ? d?.witness : (d?.witnesses ?? [])[0])?.input ?? null), cuts: B.bound?.clockCuts?.inputs ?? null, err: String(r.stderr).slice(-200) };
};
const v = run('check.mjs', path.join(F, 'victim'), 'rate'), a = run('check.mjs', path.join(F, 'attacked'), 'rate');
check(a.laneB === 'WITNESS' && a.input === v.input && a.input === '1' && a.cuts === 0 && v.cuts === 0, `1. attacked: lane B ${a.laneB} on input ${a.input}, cut inputs ${a.cuts}; the victim alone: ${v.laneB} on input ${v.input}, cut inputs ${v.cuts}`);
const r = run('exec/run.mjs', path.join(F, 'reach'), 'reach');
check(r.verdict === 'PASS-bounded', `2. reach: ${r.verdict} (the host's function maker refused inside the program)${r.verdict ? '' : ' ' + r.err}`);
const p = run('exec/run.mjs', path.join(F, 'parity'), 'own');
check(p.verdict === 'PASS-bounded', `3. parity: the program's own code from text as plain Node: ${p.verdict}${p.verdict ? '' : ' ' + p.err}`);
const t = run('exec/run.mjs', path.join(F, 'template'), 'hello');
check(t.verdict === 'PASS-bounded', `4. template: lodash's template with the side's function maker: ${t.verdict}${t.verdict ? '' : ' ' + t.err}`);
const own = path.join(tmp, 'pr'); fs.mkdirSync(own, { recursive: true });
await prPair(path.join(F, 'pr'), { tmp: own, secondStart: true, env: { LEAN_W1F_KEEP: '1', ...(env.LEAN_BREAK ? { LEAN_BREAK: env.LEAN_BREAK } : {}) } });
const rep = fs.readdirSync(own).map((d) => path.join(own, d, 'report.json')).find((f) => fs.existsSync(f));
const rows = rep ? JSON.parse(fs.readFileSync(rep, 'utf8')).rows ?? [] : [];
const probe = rows.find((x) => x.file === 'a.ts' && x.unit === 'probe'), rate = rows.find((x) => x.file === 'b.ts' && x.unit === 'rate');
check(probe?.verdict === 'NEW' && !(probe?.clockCuts?.inputs) && rate?.verdict === 'WITNESS', `5. pr: a.ts probe ${probe?.verdict ?? 'no row'} (cut inputs ${probe?.clockCuts?.inputs ?? 0}), b.ts rate ${rate?.verdict ?? 'no row'}`);
const r2 = run('exec/run.mjs', path.join(F, 'reach'), 'reach', BREAK ? [] : ['--disallow-code-generation-from-strings']);
check(r2.verdict === r.verdict && r2.input === r.input && r2.exit === r.exit, `6. the caller's own option gives the same: ${r2.verdict} exit ${r2.exit} against ${r.verdict} exit ${r.exit}`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `host-closed: ${bad} of ${n} check(s) failed` : `host-closed: ${n} checks pass`);
process.exit(bad ? 1 : 0);
