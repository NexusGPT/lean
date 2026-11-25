#!/usr/bin/env node
// The list entry's child (exec/replay-batch.mjs): many witnesses in one process, under the permission model its parent
// gives it (the union of the reads every item's run needs, as run.mjs workerSandbox gives one run). It receives
// { items } (each { k, parent, candidate, unit, witness, project, seed, n, ms }), and for each item in order sends
// { start: k }, judges it (exec/replay-judge.mjs, each replay a run of lane B in this process: runPair inProcess with
// opts.replay, so the project's types this process read once serve every item that shares them), and sends
// { item: k, line } with the item's own CPU seconds and the CPU lean spent reading types while it ran. An item that
// throws answers cannot be replayed with the error; the next item runs. At the end { done, readingSeconds }.
import { runPair, absentOutsideReads, scrubEnv } from './run.mjs';
import { programReadings } from '../common.mjs';
import { historySeconds, judgeKept, judgeWitness } from './replay-judge.mjs';
import { realmDirty } from './realm-guard.mjs'; // (m-hard-ask, design/realm-guard.md)
import { threwLine } from './replay-threw.mjs'; // (m-hard-ask) the throw's first frames inside lean
scrubEnv();
absentOutsideReads();
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1e6; };
process.once('message', async (m) => {
  for (const it of m.items ?? []) {
    process.send({ start: it.k });
    const c0 = cpu(), r0 = programReadings.cpuMs, w0 = Date.now();
    let line;
    try {
      const judge = async (w) => {
      const once = async (vary, field, rd) => runPair({ inProcess: true, recordHead: 'replay', parent: it.parent, candidate: it.candidate, unit: it.unit, seed: it.seed, n: it.n, ms: it.ms, project: it.project, ...(rd?.history ? {unitSeconds:historySeconds(it.itemSeconds,w.input)} : {}), replay: { input: w?.input, ...((w?.quiet ?? w?.record?.quiet) ? { quiet: w.quiet ?? w.record.quiet } : {}), vary, ...(field ? { field } : {}), ...(rd ?? {}) } });
      return judgeWitness({ unit: it.unit, w, historyPlan: it.historyPlan, checkpoint: line => new Promise((ok,fail) => process.send({history:it.k,line},e => e ? fail(e) : ok())), once });
      };
      line = it.resume ? await (await import('./resume-unit.mjs')).resumeUnit(it, judge)
        : await judgeKept({unit:it.unit, w:it.witness, kept:it.kept, historyPlan:it.historyPlan, judge, checkpointAlternative:line=>new Promise((ok,fail)=>process.send({alternative:it.k,line},e=>e?fail(e):ok()))});
    } catch (e) { line = { result: 'cannot be replayed', why: threwLine(e) }; }
    if (realmDirty()) { process.send({ item: it.k, line: { ...line, cpuSeconds: Math.round((cpu() - c0) * 100) / 100, readingSeconds: Math.round(programReadings.cpuMs - r0) / 1000, wallSeconds: Math.round((Date.now() - w0) / 10) / 100 } }, () => process.exit(0)); return; } // (m-hard-ask, design/realm-guard.md) a changed child ends after its item
    process.send({ item: it.k, line: { ...line, cpuSeconds: Math.round((cpu() - c0) * 100) / 100, readingSeconds: Math.round(programReadings.cpuMs - r0) / 1000, wallSeconds: Math.round((Date.now() - w0) / 10) / 100 } });
  }
  process.send({ done: true, readingSeconds: Math.round(programReadings.cpuMs) / 1000, programs: programReadings.programs, cpuSeconds: Math.round(cpu() * 100) / 100 }, () => process.exit(0));
});
