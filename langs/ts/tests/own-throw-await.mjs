#!/usr/bin/env node
// (lane m-loadfail) a module whose top-level await rejects on both sides with the same error, with no call into lean's
// world before the rejection, never loads in reality: the same rule as a top-level throw (own-throw-load): ASK "load
// failed on both sides: <the error>", the unit never called, no witness. Any other form keeps its answer: a call into
// lean's world first, a rejection on one side only, another reason on each side, an await that resolves.
// Entry point: exec/run.mjs runPair on the pairs.
//   node tests/own-throw-await.mjs            green
//   node tests/own-throw-await.mjs --break    LEAN_BREAK=own-throw-load-await: the rejection kept on the module as before (red)
//   node tests/own-throw-await.mjs --break-source    LEAN_BREAK=await-source: the emitted text decides, as before (red)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break'), BREAK_SOURCE = process.argv.includes('--break-source');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-throw-load-await'].filter(Boolean).join(',');
if (BREAK_SOURCE) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'await-source'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const pairs = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pairs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (name) => runPair({ parent: path.join(pairs, name, 'parent.ts'), candidate: path.join(pairs, name, 'candidate.ts'), unit: 'scaled', n: 5, seed: 1 });
const shown = (r) => JSON.stringify({ verdict: r.verdict, reason: r.reason ?? null, witnesses: (r.witnesses ?? []).length }).slice(0, 400);
{
  const r = await run('world_load_await_reject');
  ok(r.verdict === 'ASK', `both sides reject at load, no world operation first: ASK (got ${shown(r)})`);
  ok(/^load failed on both sides: stand-in rejected$/.test(r.reason ?? ''), `the reason names the load failure on both sides (got ${shown(r)})`);
  ok(!(r.witnesses ?? []).length, `no witness: the unit is never called (got ${shown(r)})`);
}
{
  const r = await run('world_load_await_local_fn');
  ok(r.verdict === 'ASK' && /^load failed on both sides: stand-in rejected$/.test(r.reason ?? '') && !(r.witnesses ?? []).length, `the rejection of an async function of the module itself: ASK, load failed on both sides (got ${shown(r)})`);
}
// the module unit (the top-level statements in init order): a module that never loads on either side has no export to observe, as a
// top-level throw leaves none; a rejection on one side alone is the found difference it is for a top-level throw
const runModule = (name) => runPair({ parent: path.join(pairs, name, 'parent.ts'), candidate: path.join(pairs, name, 'candidate.ts'), unit: '(module)', n: 5, seed: 1 });
{
  const r = await runModule('world_load_await_diff_stmt');
  ok(r.verdict !== 'WITNESS' && !(r.witnesses ?? []).length, `module unit, both sides reject, the candidate exports a constant before: no witness (got ${shown(r)})`);
  const s = await run('world_load_await_diff_stmt');
  ok(s.verdict === 'ASK' && /^load failed on both sides: stand-in rejected$/.test(s.reason ?? ''), `function unit, the same pair: ASK, load failed on both sides (got ${shown(s)})`);
  const o = await runModule('world_load_await_one_side');
  ok(o.verdict === 'WITNESS' && (o.witnesses ?? []).length > 0, `module unit, the candidate alone rejects: the found difference (got ${shown(o)})`);
  const k = await runModule('world_load_await_ok');
  ok(k.verdict !== 'WITNESS', `module unit, both sides load: as before, no witness (got ${shown(k)})`);
}
for (const name of ['world_load_await_after_world', 'world_load_await_one_side', 'world_load_await_other_reason', 'world_load_await_ok']) {
  const r = await run(name);
  ok(r.verdict === 'WITNESS' && (r.witnesses ?? []).length > 0, `${name}: the answer is as before, a WITNESS (got ${shown(r)})`);
}
// the row pr.mjs writes (lane A's doubles reading finds a difference of the number function and replays it: the replay must not
// run where the module never loads): ASK, coverage failed:loader, no witness. A module that loads keeps its WITNESS
{
  const fs = await import('node:fs'), os = await import('node:os'), { spawnSync } = await import('node:child_process');
  const { prReport } = await import('../pr.mjs');
  const rowOf = async (name) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'own-throw-await-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
    git('init', '-q');
    fs.copyFileSync(path.join(pairs, name, 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(pairs, name, 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    try { const rows = await prReport({ repo: tmp, base, head, project: false, n: 5, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') }); return rows.find((x) => x.file === 'mod.ts' && x.unit === 'scaled'); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  };
  const a = await rowOf('world_load_await_reject');
  ok(a && a.verdict === 'ASK' && a.coverage === 'failed:loader' && !a.witness && /^load failed on both sides: stand-in rejected$/.test(a.reason ?? ''), `pr.mjs's row of a rejected top-level await on both sides: ASK, failed:loader, no witness (got ${JSON.stringify(a ? { verdict: a.verdict, coverage: a.coverage, witness: !!a.witness, laneA: a.laneA ?? null, reason: String(a.reason).slice(0, 160) } : null)})`);
  const b = await rowOf('world_load_await_ok');
  ok(b && b.verdict === 'WITNESS' && !!b.witness, `pr.mjs's row of a top-level await that resolves: the WITNESS stands (got ${JSON.stringify(b ? { verdict: b.verdict, coverage: b.coverage } : null)})`);
  const c = await rowOf('world_load_await_one_side');
  ok(c && c.verdict === 'WITNESS' && !!c.witness, `pr.mjs's row of a rejection on the candidate alone: the WITNESS stands (got ${JSON.stringify(c ? { verdict: c.verdict, coverage: c.coverage } : null)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`own-throw-await: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-throw-load-await: expected to fail)' : ''}${BREAK_SOURCE ? ' (--break-source await-source: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
