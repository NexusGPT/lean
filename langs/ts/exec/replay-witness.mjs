#!/usr/bin/env node
// Replay of ONE recorded witness input on both versions (design/witness-replay.md): does a shown difference repeat?
//
//   node exec/replay-witness.mjs --parent p.ts --candidate c.ts --unit <name> --witness <json> [--seed s] [--n n] [--ms ms]
//                                [--no-project | --project <tsconfig>] [--unit-seconds s]
//
// --witness: a row (its `witness`, its lane B bound for seed, n and ms) or a witness itself. The input is mounted again
// by lane B (exec/run.mjs runPair with opts.replay: the same plan, environments, draw and world as its draws and its
// witness control), once, no search, twice in all: as recorded, then with the clock's and Math.random's streams moved.
// Prints one JSON line: result `repeats` (the recorded input drawn again gives both recorded results, and with the clock
// and the random source moved the two results still differ in the same fields with the same values), `does not repeat`
// (the replay's two results are equal, or differ in another way, or differ only as the clock or the random source make
// them), or `cannot be replayed` (with the reason: an input that is not a drawn one, a draw that does not give the recorded
// arguments, a stop of the harness). It never guesses. Exit 0 repeats, 1 does not repeat, 3 cannot be replayed, 2 error.
// The judgement is exec/replay-judge.mjs, shared with the list entry exec/replay-batch.mjs.
// `repeats` also when the two fresh runs differ with the same pair of values at one place of the results at least
// (replay-judge.mjs stablePlaces); a record not given again then comes back as `rerecorded` (design/witness-replay.md).
import fs from 'node:fs';
import path from 'node:path';
import { startClosed } from './closed-host.mjs'; // (m-hard-ask, design/host-closed.md) the first stage: nothing heavy before the test
await startClosed();
const { runPair } = await import('./run.mjs');
const { judgeKept, judgeWitness, witnessOf, RESULTS, historySeconds } = await import('./replay-judge.mjs');

const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const parent = opt('--parent'), candidate = opt('--candidate'), unit = opt('--unit');
const project = a.includes('--no-project') ? false : opt('--project', true);
if (!parent || !candidate || !unit) { console.log(JSON.stringify({ error: '--parent, --candidate and --unit are required' })); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(opt('--witness'), 'utf8'));
const got = witnessOf(doc, { seed: opt('--seed'), n: opt('--n') }), w = got.w;
const seed = Number(opt('--seed', got.seed)), n = Number(opt('--n', got.n)), ms = Number(opt('--ms', got.ms));
const unitSeconds = opt('--unit-seconds', undefined);
const ticks = () => { try { const f = fs.readFileSync('/proc/self/stat', 'utf8').split(') ')[1].split(' '); return (Number(f[13]) + Number(f[14]) + Number(f[11]) + Number(f[12])) / 100; } catch { return null; } }; // own and waited-for children's CPU seconds (Linux)
const t0 = ticks(), w0 = Date.now();
try {
  const judge = async w => {
  let historyStart, historyWall;
  const checkpoint = () => { historyStart=ticks(); historyWall=Date.now(); };
  const once = async (vary, field, rd) => {
    const cap=rd?.history ? historySeconds(Number(unitSeconds ?? 60),w.input) : 0;
    const left=()=>Math.min(cap-(historyStart == null ? 0 : (ticks() ?? historyStart)-historyStart),
      (cap*3-(Date.now()-historyWall)/1000));
    const stopped=()=>({verdict:'REPLAY',replay:{harness:`history exceeded its ${cap} s CPU allowance or three-times wall guard`}});
    if (rd?.history && left()<=0) return stopped();
    const attempt=await runPair({ parent: path.resolve(parent), candidate: path.resolve(candidate), unit, seed, n, ms, project, ...(rd?.history ? {unitSeconds:left()} : unitSeconds ? {unitSeconds} : {}), replay: { input: w.input, ...((w.quiet ?? w.record?.quiet) ? { quiet: w.quiet ?? w.record.quiet } : {}), vary, ...(field ? { field } : {}), ...(rd ?? {}) } });
    return rd?.history && left()<=0 ? stopped() : attempt;
  };
  return judgeWitness({ unit, w, once, checkpoint, historyPlan: got.historyPlan });
  };
  const { result,why,...extra } = await judgeKept({unit,...got,judge});
  const t1 = ticks();
  console.log(JSON.stringify({ unit, input: w?.input ?? null, result, why, seed, n, ...extra, cpuSeconds: t0 === null || t1 === null ? null : Math.round((t1 - t0) * 100) / 100, wallSeconds: Math.round((Date.now() - w0) / 10) / 100 }));
  process.exitCode = RESULTS[result];
} catch (e) { console.log(JSON.stringify({ unit, error: String(e?.stack ?? e).slice(0, 400) })); process.exit(2); }
