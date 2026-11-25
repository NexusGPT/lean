#!/usr/bin/env node
// Lane B's child process: one unit, both sides, under the bound its parent process holds (run.mjs runPair).
//
// The parent forks this file with Node's permission model (--permission, --allow-fs-read for the lean sources and the
// trees of the two files), sends one message {opts}, and waits for {result}. Every step of the run is sent as {crumb}
// before it starts, so that a run the parent kills at the bound names the step, the input and the side it was in. A
// run whose event loop drains before a verdict (a promise nobody settles) answers ASK naming what was pending, as the
// command line's verdict guard does.
import { runPairInProcess, crumbText, onCrumb, onHeld, absentOutsideReads, scrubEnv, takeAfterRunErrors } from './run.mjs';
import { sendResult } from './reply.mjs';
import { useTestGraph, takeTestGraph, testGraphStats } from './new-unit.mjs'; // (lane m-merge-lean, design/compiled-graph.md) the pair runs share the tests' graph
scrubEnv(); // the platform's own additions (macOS: __CF_USER_TEXT_ENCODING) leave before any unit code loads

absentOutsideReads(); // a path outside the trees this process may read does not exist for the run (run.mjs)

let sent = false;
const reply = (result, drained = false) => { if (sent) return; sent = true; sendResult((m) => process.send(m, () => process.exit(0)), result, drained); }; // a result the channel cannot carry whole goes in the form its readers read (reply.mjs)
process.once('message', async (m) => {
  process.channel?.unref(); // the channel never keeps the run alive: a drained loop is the guard's case below
  // (design/worker-last-words.md; lane r3-late) LEAN_WORKER_CRASH_TEST=rejection-before-run: a rejection nothing handles
  // before the worker has run any unit: lean's own failure, which no rule keeps (run.mjs lateHook exits 1), so the worker
  // dies before its verdict, for tests/worker-last-words.mjs (its words are the test's, unchanged)
  if (process.env.LEAN_WORKER_CRASH_TEST === 'rejection-before-run') { Promise.reject(new Error('the worker crash test: a rejection after the run')); await new Promise((r) => setTimeout(r, 50)); }
  onCrumb((crumb, cpuInput) => { if (!sent) process.send({ crumb, cpuInput }); },
    cpuInput => { if (!sent) process.send({ cpuInput }); });
  onHeld((h) => { if (!sent) process.send({ held: h }); }); // (lane m-speed, design/held-witness.md) what the run holds before an optional stage: a kill at the bound ends with it
  useTestGraph(m.opts.testGraph); // the compiles of the tests' graph an earlier pair run of this parent made
  const result = await runPairInProcess(m.opts).catch((e) => ({ verdict: 'ASK', reason: `harness: ${crumbText()}: ${String(e && e.message || e).slice(0, 300)}` })); // an error that escapes the harness is ASK, never a crash
  // (design/worker-last-words.md) LEAN_WORKER_CRASH_TEST=late-rejection: a rejection nothing handles, after the run, as a
  // dangling promise of lean's own code makes one: the worker dies before its reply, for tests/worker-last-words.mjs
  if (process.env.LEAN_WORKER_CRASH_TEST === 'late-rejection') { Promise.reject(new Error('the worker crash test: a rejection after the run')); await new Promise((r) => setImmediate(r)); }
  // (lane r3-late, design/late-after-run.md) the errors that escaped after the run surface first (one turn of the loop), and
  // the result names them: the unit keeps its verdict, its row says what escaped
  await new Promise((r) => setImmediate(r));
  const late = takeAfterRunErrors();
  { const g = takeTestGraph(); if (!sent && (g.length || testGraphStats.taken)) process.send({ testGraph: g, testGraphStats: { ...testGraphStats } }); } // handed back before the verdict, never in it
  reply(late.length && result && typeof result === 'object' ? { ...result, bound: { ...(result.bound ?? {}), lateAfterRun: late } } : result);
});
process.on('beforeExit', () => { if (!sent) { process.channel?.ref(); reply({ verdict: 'ASK', reason: `harness: the run ended before a verdict; ${crumbText()}` }, true); } });
