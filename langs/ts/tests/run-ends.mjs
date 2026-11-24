#!/usr/bin/env node
// (lane m-loadfail, design/run-ends.md) where the runs ended. A set-up function whose earlier statement ends every drawn run, with the change in its
// last statement: bound.runEnds says, per side, the file and line each run ended at and why (it threw, with the error's text; it returned; a call
// never settled; time; an exit), counted over the inputs; the row key runEnds stands beside reach when the change was not all reached. Read by no verdict.
// Entry points: exec/run.mjs runPair (in process) and pr.mjs prReport on stand-in repositories written here.
//   node tests/run-ends.mjs            green
//   node tests/run-ends.mjs --break    LEAN_BREAK=run-ends: no key (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'run-ends'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'run-ends');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const N = 20;
const run = (name, n = N) => runPair({ parent: path.join(fx, name, 'parent.ts'), candidate: path.join(fx, name, 'candidate.ts'), unit: 'setup', n, seed: 1, inProcess: true, unitSeconds: 20 });
const shown = (r) => JSON.stringify({ verdict: r.verdict, runEnds: r.bound?.runEnds ?? null }).slice(0, 500);
const side = (r, s) => (r.bound?.runEnds?.ends ?? []).filter((e) => e.side === s);
const counted = (r, s, causes) => side(r, s).filter((e) => causes.includes(e.cause)).reduce((a, e) => a + e.inputs, 0);
{ const r = await run('ctor-throws');
  for (const s of ['parent', 'candidate']) ok(side(r, s).length === 1 && side(r, s)[0].cause === 'threw' && side(r, s)[0].file === 'kit.ts' && side(r, s)[0].inputs === N && /gate rejects the name/.test(side(r, s)[0].text), `a constructor of an imported class that throws on a drawn argument: all ${N} ${s} runs end in kit.ts (named by its path from the root), threw, the error's text (got ${shown(r)})`); }
{ const r = await run('answer-unusable');
  for (const s of ['parent', 'candidate']) ok(side(r, s).length === 1 && side(r, s)[0].cause === 'threw' && side(r, s)[0].inputs === N && /TypeError: Cannot read properties of null/.test(side(r, s)[0].text) && side(r, s)[0].line === 5, `a method answering a value the next statement cannot use: all ${N} ${s} runs end at line 5, threw a TypeError with its text (got ${shown(r)})`); }
{ const r = await run('never-settles');
  for (const s of ['parent', 'candidate']) ok(counted(r, s, ['time', 'never settled']) === N && side(r, s).every((e) => e.line === 3), `an await that never settles: all ${N} ${s} runs end at line 3, cause time or never settled (got ${shown(r)})`); }
{ const r = await run('bound', 3);
  for (const s of ['parent', 'candidate']) ok(counted(r, s, ['time']) === 3 && side(r, s).every((e) => e.line === 3), `a loop past the time bound: the 3 ${s} runs end at line 3, cause time (got ${shown(r)})`); }
{ const r = await run('exit');
  for (const s of ['parent', 'candidate']) ok(side(r, s).length === 1 && side(r, s)[0].cause === 'exit' && side(r, s)[0].line === 2 && side(r, s)[0].inputs === N, `an exit: all ${N} ${s} runs end at line 2, cause exit (got ${shown(r)})`); }
{ const r = await run('returned-early');
  for (const s of ['parent', 'candidate']) ok(side(r, s).length === 1 && side(r, s)[0].cause === 'returned' && side(r, s)[0].line === 2 && side(r, s)[0].inputs === N, `a guard that returns: all ${N} ${s} runs end at line 2, cause returned (got ${shown(r)})`); }
{ const r = await run('reached');
  ok(side(r, 'parent').every((e) => e.file === undefined) && r.verdict !== 'PASS-bounded' && ['parent', 'candidate'].every((s) => counted(r, s, ['returned']) >= 1 && side(r, s).every((e) => e.cause === 'returned')), `a function that reaches its change: every run returned (the draws stop at the first difference, so one input or more), a difference found or held (got ${shown(r)})`); }
{ const r = await run('many-calls');
  const p = r.bound?.runEnds?.byCause?.parent ?? {}, total = Object.values(p).reduce((x, y) => x + y, 0);
  ok(total === r.bound?.runEnds?.inputs && (p['world fault'] ?? 0) >= 1 && !p.returned, `40 calls into the world in a row: no run of the draws reaches the change, the seeded faults of the world end them (byCause sums to the inputs; world fault >= 1; none returned) (got ${shown(r)} ${JSON.stringify(p)})`);
  const q = await run('ctor-throws');
  ok(q.bound?.runEnds?.byCause?.parent?.threw === N && q.bound.runEnds.byCause.candidate.threw === N, `byCause: the per-side totals of the causes (got ${JSON.stringify(q.bound?.runEnds?.byCause)})`); }
// the row pr.mjs writes: runEnds beside reach when the change was not all reached, none when it was; the verdict is the same either way
{
  const { prReport } = await import('../pr.mjs');
  const rowOf = async (name) => {
    const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'run-ends-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
    git('init', '-q');
    for (const f of fs.readdirSync(path.join(fx, name))) if (f === 'kit.ts') fs.copyFileSync(path.join(fx, name, f), path.join(tmp, f));
    fs.copyFileSync(path.join(fx, name, 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(fx, name, 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, project: false, n: 20, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    return rows.find((x) => x.file === 'mod.ts' && x.unit === 'setup');
  };
  const a = await rowOf('ctor-throws');
  ok(a && a.runEnds?.inputs === N && a.runEnds.ends.length === 2 && a.runEnds.ends.every((e) => e.cause === 'threw' && e.file === 'kit.ts' && e.inputs === N) && a.reach && a.reach.reached < a.reach.targets, `pr.mjs's row of a change no run reached: runEnds beside reach (got ${JSON.stringify(a ? { verdict: a.verdict, reach: a.reach ? { targets: a.reach.targets, reached: a.reach.reached } : null, runEnds: a.runEnds ?? null } : null).slice(0, 400)})`);
  const b = await rowOf('reached');
  ok(b && b.reach && b.reach.reached >= b.reach.targets && b.runEnds === undefined, `pr.mjs's row of a change every input reached: no runEnds key (got ${JSON.stringify(b ? { verdict: b.verdict, reach: b.reach ?? null, runEnds: b.runEnds ?? null } : null).slice(0, 300)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`run-ends: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break run-ends: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
