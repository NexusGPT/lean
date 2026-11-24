#!/usr/bin/env node
// (lane m-loadfail, the lead's word of 24 Nov, design/quiet-pass.md) the quiet pass. lean seeds a fault into one call into the world of twelve; a run
// that makes N such calls in a row survives with chance (11/12)^N. When EVERY run of the draws ended at a seeded fault of the world (or at an answer
// the fault path made) before the first changed statement, the drawn inputs run AGAIN with the seeded faults off, inside the unit's time: the
// verdict rules do not change; the row says it (bound.quietPass: how many inputs ran again, why, how many completed the change; runEnds.quiet: where
// those runs ended; the runs with faults on stay in runEnds as they are). A unit where some drawn run reaches the change keeps today's behaviour.
// Entry points: exec/run.mjs runPair (in process) and pr.mjs prReport on stand-in repositories written here.
//   node tests/quiet-pass.mjs            green
//   node tests/quiet-pass.mjs --break    LEAN_BREAK=quiet-pass: no quiet pass (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'quiet-pass'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'run-ends');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const N = 20;
const run = (name) => runPair({ parent: path.join(fx, name, 'parent.ts'), candidate: path.join(fx, name, 'candidate.ts'), unit: 'setup', n: N, seed: 1, inProcess: true, unitSeconds: 40 });
const reach = (r) => r.bound?.reach ?? r.bound?.search?.statements ?? null;
const shown = (r) => JSON.stringify({ verdict: r.verdict, reach: reach(r) ? { targets: reach(r).targets, reached: reach(r).reached } : null, quietPass: r.bound?.quietPass ?? null, quietEnds: r.bound?.runEnds?.quiet?.byCause ?? null }).slice(0, 600);
{ const r = await run('many-calls'), q = r.bound?.quietPass, re = reach(r);
  ok(q && q.ran >= 5 && q.completing >= 5 && /seeded fault/.test(q.why) && q.faultsOn?.inputs >= 1, `40 calls in a row: every draw ended at a seeded fault before the change, so the drawn inputs ran again with faults off: at least 5 completed the change (got ${shown(r)})`);
  ok(re && re.reached === re.targets && !(re.notReached ?? []).length, `40 calls in a row: the change is reached after the quiet pass (got ${shown(r)})`);
  ok((r.bound?.runEnds?.byCause?.parent?.['world fault'] ?? 0) >= 1 && r.bound?.runEnds?.quiet?.byCause?.parent && !r.bound.runEnds.quiet.byCause.parent['world fault'], `the runs with faults on stay on the record (world fault counted), the quiet runs ended without one (got ${shown(r)})`); }
{ const r = await run('few-calls');
  ok(!r.bound?.quietPass && !r.bound?.runEnds?.quiet, `5 calls in a row: a draw reaches the change, no quiet pass (got ${shown(r)})`); }
{ const r = await run('guard-after-calls'), q = r.bound?.quietPass, re = reach(r);
  ok(q && q.ran >= 1 && q.completing === 0 && re && re.reached === 0 && r.verdict !== 'WITNESS' && /guard/.test(JSON.stringify(r.bound?.runEnds?.quiet?.ends ?? [])), `a guard no answer satisfies: the quiet pass ran and also ended before the change; open as before, the row names both passes (got ${shown(r)})`); }
// the row pr.mjs writes
{
  const { prReport } = await import('../pr.mjs');
  const rowOf = async (name) => {
    const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'quiet-pass-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
    git('init', '-q');
    fs.copyFileSync(path.join(fx, name, 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(fx, name, 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, project: false, n: N, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    return rows.find((x) => x.file === 'mod.ts' && x.unit === 'setup');
  };
  const a = await rowOf('many-calls');
  ok(a && a.quietPass && a.quietPass.completing >= 5 && a.reach && a.reach.reached === a.reach.targets, `pr.mjs's row of 40 calls in a row: quietPass on the row, the change reached (got ${JSON.stringify(a ? { verdict: a.verdict, reach: a.reach ? { targets: a.reach.targets, reached: a.reach.reached } : null, quietPass: a.quietPass ?? null } : null).slice(0, 500)})`);
  const b = await rowOf('few-calls');
  ok(b && b.quietPass === undefined, `pr.mjs's row of 5 calls: no quietPass key (got ${JSON.stringify(b ? { verdict: b.verdict, quietPass: b.quietPass ?? null } : null).slice(0, 300)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`quiet-pass: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break quiet-pass: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
