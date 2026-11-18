// (lane m-tail-proof, design/allocation-bound.md) A method builds `Array.from({ length: options.runs })` with a count lane B
// draws: the input that draws 2^31 is stopped at the allocation bound and skipped, the worker lives, and the reordered
// result (the same behaviour) is PASS-bounded. --break: LEAN_BREAK=allocation-bound, the worker dies on the heap (SIGABRT).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`allocation-bound: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (ret) => `export interface Options { runs?: number }
export class Voter {
  constructor(private readonly base: number) {}
  async vote(question: string, options: Options = {}): Promise<number> {
    const runs = options.runs ?? 1;
    const all = Array.from({ length: runs }).map(() => question.length + this.base);
    return ${ret};
  }
}
`;
const dir = fs.mkdtempSync(path.join(here, '..', '.allocation-bound-')); // beside the suite, as ci/worktree.test.mjs makes its repository
let on, off;
try {
  fs.writeFileSync(path.join(dir, 'parent.ts'), unit('all.length * 2'));
  fs.writeFileSync(path.join(dir, 'candidate.ts'), unit('2 * all.length'));
  const run = (extra) => {
    const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
    const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(','), LEAN_WORKER_HEAP_MB: '2048' };
    const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Voter.vote', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 300000 });
    try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
  };
  on = run(BREAK ? 'allocation-bound' : null);
  off = run('allocation-bound');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
ok(on.verdict === 'PASS-bounded' && on.bound?.budgetSkipped?.inputs >= 1, `the input that draws a huge count is stopped and skipped, the others agree (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 200)}; budgetSkipped ${JSON.stringify(on.bound?.budgetSkipped ?? null)})`);
// (m-merge-lean, 18 Nov) since 5d8d315cec (design/memory-stop.md, LEAN_BREAK=memory-stop) a lane B worker the engine stops at
// its heap limit is named so: "stopped on memory: the lane B worker passed its heap limit (<the engine's line>)", the
// engine's own report (V8's "JavaScript heap out of memory") inside (under that switch the old words return: the exit, SIGABRT, and this check fails)
ok(off.verdict === 'ASK' && /^stopped on memory: the lane B worker passed its heap limit \(.*JavaScript heap out of memory/.test(off.reason ?? ''), `with the switch off the worker dies on the heap (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 200)})`);
// a typed array sized by the drawn count: the same stop (the second step of the rule)
const unit2 = (ret) => `export interface Opts { size?: number }
export class Sink {
  constructor(private readonly tag: number) {}
  fill(opts: Opts = {}): number {
    const buf = new Uint8Array(opts.size ?? 1);
    return ${ret};
  }
}
`;
const dir2 = fs.mkdtempSync(path.join(here, '..', '.allocation-bound-'));
let on2;
try {
  fs.writeFileSync(path.join(dir2, 'parent.ts'), unit2('buf.length + this.tag'));
  fs.writeFileSync(path.join(dir2, 'candidate.ts'), unit2('this.tag + buf.length'));
  const out = path.join(dir2, 'verdict.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'allocation-bound' : null].filter(Boolean).join(','), LEAN_WORKER_HEAP_MB: '2048' };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir2, 'parent.ts'), '--candidate', path.join(dir2, 'candidate.ts'), '--unit', 'Sink.fill', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 300000 });
  try { on2 = JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { on2 = { verdict: null, reason: `no verdict: exit ${r.status}` }; }
} finally { fs.rmSync(dir2, { recursive: true, force: true }); }
ok(on2.verdict === 'PASS-bounded' && !/worker exited/.test(on2.reason ?? ''), `a typed array sized by a drawn count never kills the worker (lane B ${on2.verdict}: ${String(on2.reason ?? '').slice(0, 200)}; budgetSkipped ${JSON.stringify(on2.bound?.budgetSkipped ?? null)})`);
console.log(`allocation-bound: ${checks} checks pass`);
