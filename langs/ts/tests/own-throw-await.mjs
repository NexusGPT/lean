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
const BREAK = process.argv.includes('--break'), BREAK_SOURCE = process.argv.includes('--break-source'), BREAK_REACH = process.argv.includes('--break-reach');
if (BREAK_REACH) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'module-load-failure-reach'].filter(Boolean).join(',');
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
// (lead, 23 Nov, point 2) a rejection that is no Error: two different values are two failures; the same value is one
{
  const d = await run('world_load_await_values_diff');
  ok(d.verdict === 'WITNESS' && (d.witnesses ?? []).length > 0, `two different string rejections: not one load failure, the answer as for another reason (got ${shown(d)})`);
  const s = await run('world_load_await_values_same');
  ok(s.verdict === 'ASK' && /^load failed on both sides: .*stand-in value/.test(s.reason ?? '') && !(s.witnesses ?? []).length, `the same plain-object rejection on both sides: ASK, load failed on both sides, the value named (got ${shown(s)})`);
  const fs = await import('node:fs'), os = await import('node:os');
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'own-throw-await-v-'));
  const side = (file, k, body) => { fs.writeFileSync(path.join(tmp, file), `export function scaled(n: number): number {\n  return n * ${k};\n}\n\n${body}\n`); return path.join(tmp, file); };
  for (const [what, p, c] of [['numbers', 'await Promise.reject(1);', 'await Promise.reject(2);'], ['plain objects', 'await Promise.reject({ a: 1 });', 'await Promise.reject({ a: 2 });']]) {
    const r = await runPair({ parent: side(`p-${what.replace(' ', '-')}.ts`, 2, p), candidate: side(`c-${what.replace(' ', '-')}.ts`, 3, c), unit: 'scaled', n: 5, seed: 1 });
    ok(r.verdict === 'WITNESS' && !/load failed on both sides/.test(r.reason ?? ''), `two different ${what} rejected: not one load failure (got ${shown(r)})`);
  }
}
// (lead, 23 Nov, point 3) the declaration form of a top-level await: `await using`
{
  const u = await run('world_load_await_using_reject');
  ok(u.verdict === 'ASK' && /^load failed on both sides: stand-in rejected$/.test(u.reason ?? '') && !(u.witnesses ?? []).length, `await using, its disposal rejects on both sides: ASK, load failed on both sides (got ${shown(u)})`);
  const k = await run('world_load_await_using_ok');
  ok(k.verdict === 'WITNESS' && (k.witnesses ?? []).length > 0, `await using, its disposal resolves: the module loads, WITNESS (got ${shown(k)})`);
}
// (lead, 23 Nov, point 1) the source is read for a top-level await once per compile, not at every load: N loads of one module, one parse
{
  const { loaderCounts } = await import('../exec/run.mjs');
  const before = loaderCounts.awaitParses ?? null;
  const r = await runPair({ parent: path.join(pairs, 'world_load_await_ok', 'parent.ts'), candidate: path.join(pairs, 'world_load_await_ok', 'candidate.ts'), unit: 'scaled', n: 12, seed: 1, inProcess: true });
  const parses = loaderCounts.awaitParses === undefined || before === null ? null : loaderCounts.awaitParses - before;
  ok(r.verdict === 'WITNESS' && parses !== null && parses >= 1 && parses <= 2, `12 inputs mount each side's module many times: the source is parsed once per file, 2 at most (got ${parses === null ? 'no counter' : parses} parses, verdict ${r.verdict})`);
}
// (the lead's ruling of 23 Nov) the module unit when both sides' loads end in the same own failure: a bounded pass only when every changed
// statement ran before the failure (or is the failing statement) on the side that holds it; a changed statement the load never reached is open
for (const form of ['throw', 'await']) {
  const wantBefore = await runModule(`world_load_module_${form}_before`), wantIs = await runModule(`world_load_module_${form}_is`), unreached = await runModule(`world_load_module_${form}_after`);
  ok(/^PASS/.test(wantBefore.verdict), `${form}: the change before the failing statement ran: the pass stands (got ${shown(wantBefore)})`);
  ok(/^PASS/.test(wantIs.verdict), `${form}: the change IS the failing statement on both sides, the same error: reached, the pass stands (got ${shown(wantIs)})`);
  ok(unreached.verdict === 'ASK' && /module unit: both versions' loads end in the same failure \(.*stand-in (thrown|rejected).*\)/.test(unreached.reason ?? '') && /not reached/.test(unreached.reason ?? '') && unreached.bound?.loadFailure?.notReached?.length === 1 && unreached.bound.loadFailure.notReached[0].side === 'candidate', `${form}: the change after the failing statement never ran: ASK naming the failure and that the change was not reached (got ${shown(unreached)} ${JSON.stringify(unreached.bound?.loadFailure ?? null).slice(0, 200)})`);
}
// the row pr.mjs writes (lane A's doubles reading finds a difference of the number function and replays it: the replay must not
// run where the module never loads): ASK, coverage failed:loader, no witness. A module that loads keeps its WITNESS
{
  const fs = await import('node:fs'), os = await import('node:os'), { spawnSync } = await import('node:child_process');
  const { prReport } = await import('../pr.mjs');
  const rowOf = async (name, unit = 'scaled') => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'own-throw-await-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
    git('init', '-q');
    fs.copyFileSync(path.join(pairs, name, 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(pairs, name, 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    try { const rows = await prReport({ repo: tmp, base, head, project: false, n: 5, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') }); return rows.find((x) => x.file === 'mod.ts' && x.unit === unit); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  };
  // the module unit's row (the lead's ruling of 23 Nov): the statement both sides fail in is reached; a change after it is not
  for (const form of ['throw', 'await']) {
    const is = await rowOf(`world_load_module_${form}_is`, '(module)'), after = await rowOf(`world_load_module_${form}_after`, '(module)');
    ok(is && /^PASS/.test(is.verdict), `pr.mjs's module row, ${form}, the change IS the failing statement on both sides: the pass stands (got ${JSON.stringify(is ? { verdict: is.verdict, coverage: is.coverage, reason: String(is.reason).slice(0, 140) } : null)})`);
    ok(after && after.verdict === 'ASK' && /not reached/.test(after.reason ?? ''), `pr.mjs's module row, ${form}, the change after the failing statement: ASK, not reached (got ${JSON.stringify(after ? { verdict: after.verdict, coverage: after.coverage, reason: String(after.reason).slice(0, 140) } : null)})`);
  }
  const a = await rowOf('world_load_await_reject');
  ok(a && a.verdict === 'ASK' && a.coverage === 'failed:loader' && !a.witness && /^load failed on both sides: stand-in rejected$/.test(a.reason ?? ''), `pr.mjs's row of a rejected top-level await on both sides: ASK, failed:loader, no witness (got ${JSON.stringify(a ? { verdict: a.verdict, coverage: a.coverage, witness: !!a.witness, laneA: a.laneA ?? null, reason: String(a.reason).slice(0, 160) } : null)})`);
  const b = await rowOf('world_load_await_ok');
  ok(b && b.verdict === 'WITNESS' && !!b.witness, `pr.mjs's row of a top-level await that resolves: the WITNESS stands (got ${JSON.stringify(b ? { verdict: b.verdict, coverage: b.coverage } : null)})`);
  const c = await rowOf('world_load_await_one_side');
  ok(c && c.verdict === 'WITNESS' && !!c.witness, `pr.mjs's row of a rejection on the candidate alone: the WITNESS stands (got ${JSON.stringify(c ? { verdict: c.verdict, coverage: c.coverage } : null)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`own-throw-await: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-throw-load-await: expected to fail)' : ''}${BREAK_SOURCE ? ' (--break-source await-source: expected to fail)' : ''}${BREAK_REACH ? ' (--break-reach module-load-failure-reach: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
