#!/usr/bin/env node
// (lane m-loadfail, the lead's ruling of 23 Nov) the readers of a pair's load and a module that never loads on either side: a rejected top-level
// await is a failed load for each of them, as a top-level throw is, from ONE place (exec/run.mjs loadFailureOf, loadSettled). Entry points: the
// readers themselves (exec/programs.mjs runPrograms, exec/program.mjs runEnvironmentPrograms and runFreeRaces, conformance/node-side.mjs nodeRun,
// exec/replay-args.mjs on its command line) on stand-ins written here. Not covered: exec/finite.mjs (its call needs the loader's own internals;
// UNVERIFIED), exec/react-trace.mjs (reads its fixtures, never a pair's module).
//   node tests/load-failure-readers.mjs            green
//   node tests/load-failure-readers.mjs --break    LEAN_BREAK=own-throw-load-await: the half-loaded module is read on (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-throw-load-await'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.join(here, '..');
const R = await import('../exec/run.mjs'), F = await import('../exec/fake.mjs'), PR = await import('../exec/programs.mjs'), EP = await import('../exec/program.mjs'), NS = await import('../conformance/node-side.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const work = fs.mkdtempSync(path.join(process.env.TMPDIR ?? os.tmpdir(), 'load-failure-readers-'));
const REJ = 'await Promise.reject(new Error("stand-in rejected"));', THROW = 'throw new Error("stand-in thrown");', LOADS = 'export const K = 1;';
const klass = (k, tail) => `export class Counter {\n  total = 0;\n  add(n: number): number {\n    this.total += n + ${k};\n    return this.total;\n  }\n}\n\n${tail}\n`;
const asyncFn = (k, tail) => `export async function later(n: number): Promise<number> {\n  await Promise.resolve(1);\n  return n + ${k};\n}\n\n${tail}\n`;
const plain = (k, tail) => `export function scaled(n: number): number {\n  return n * ${k};\n}\n\n${tail}\n`;
const mk = (name, src, tail) => { const d = path.join(work, name); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), src(1, tail)); fs.writeFileSync(path.join(d, 'candidate.ts'), src(2, tail)); return d; };
const rt = { sandbox: R.sandbox, observe: R.observe, guardedCall: R.guardedCall, firstDifference: R.firstDifference, realmGuard: R.realmGuard, realmGive: R.realmGive, pickUnit: R.pickUnit, awaitUnit: async (env, p) => p, runTimers: R.runTimers, driveWindow: R.driveWindow };
const setup = (d, unit) => { const parent = path.join(d, 'parent.ts'), candidate = path.join(d, 'candidate.ts'), roots = { parent: R.findRoot(parent), candidate: R.findRoot(candidate) }; F.setRoots(R.sideLocations(parent, candidate, roots)); return { parent, candidate, roots, plan: R.inputPlan(parent, candidate, unit, { project: false, seed: 1, values: null }) }; };
const shown = (x) => { try { return JSON.stringify(x)?.slice(0, 240); } catch { return 'unprintable'; } };
const tryRun = async (f) => { try { return { r: await f() }; } catch (e) { return { threw: String(e && e.message).slice(0, 160) }; } };
for (const [form, tail] of [['await', REJ], ['throw', THROW], ['loads', LOADS]]) {
  const bad = form !== 'loads';
  { // programs.mjs
    const s = setup(mk(`programs-${form}`, klass, tail), 'Counter.add');
    const { r, threw } = await tryRun(() => PR.runPrograms({ files: { parent: s.parent, candidate: s.candidate }, roots: s.roots, spec: s.plan.spec, seed: 1, ms: 2000, rt, project: false, recordHead: 'test' }));
    if (bad) ok(r?.verdict === 'ASK' && /load failed: stand-in (rejected|thrown)/.test(r.reason ?? ''), `programs.runPrograms, ${form}: ASK, load failed (got ${shown(r ?? threw)})`);
    else ok(r?.verdict === 'WITNESS', `programs.runPrograms, ${form}: as before, a WITNESS (got ${shown(r ?? threw)})`);
  }
  { // program.mjs: environment programs
    const s = setup(mk(`program-${form}`, asyncFn, tail), 'later');
    const { r, threw } = await tryRun(() => EP.runEnvironmentPrograms({ files: { parent: s.parent, candidate: s.candidate }, roots: s.roots, spec: s.plan.spec, seed: 1, ms: 2000, rt, project: false }));
    if (bad) ok(r?.verdict === 'ASK' && /stand-in (rejected|thrown)/.test(r.reason ?? ''), `program.runEnvironmentPrograms, ${form}: ASK naming the failure (got ${shown(r ?? threw)})`);
    else ok(r?.verdict === 'WITNESS', `program.runEnvironmentPrograms, ${form}: as before, a WITNESS (got ${shown(r ?? threw)})`);
    const q = await tryRun(() => EP.runFreeRaces({ files: { parent: s.parent, candidate: s.candidate }, roots: s.roots, spec: s.plan.spec, seed: 1, ms: 2000, rt, project: false }));
    if (bad) ok(/stand-in (rejected|thrown)/.test(q.threw ?? '') || (q.r?.verdict === 'ASK' && /stand-in/.test(q.r.reason ?? '')), `program.runFreeRaces, ${form}: the load failure, as a top-level throw gives it (got ${shown(q.r ?? q.threw)})`);
    else ok(q.r?.verdict === 'WITNESS', `program.runFreeRaces, ${form}: as before, a WITNESS (got ${shown(q.r ?? q.threw)})`);
  }
  { // conformance/node-side.mjs
    const d = mk(`node-${form}`, plain, tail), s = setup(d, 'scaled');
    const plan = NS.planOf(s.parent, s.candidate, 'scaled', 1, false);
    const a = await NS.nodeRun(plan, s.parent, 0), b = await NS.nodeRun(plan, s.candidate, 0);
    if (bad) ok(/^load: stand-in (rejected|thrown)/.test(a.harness ?? '') && /^load: stand-in (rejected|thrown)/.test(b.harness ?? ''), `node-side.nodeRun, ${form}: harness load failure on both sides (got ${shown({ a: a.harness ?? a.outcome, b: b.harness ?? b.outcome })})`);
    else ok(a.outcome && b.outcome && !a.harness && !b.harness, `node-side.nodeRun, ${form}: as before, an outcome on each side (got ${shown({ a: a.harness ?? a.outcome, b: b.harness ?? b.outcome })})`);
    // exec/replay-args.mjs on its command line
    fs.writeFileSync(path.join(d, 'result.json'), JSON.stringify({ witnesses: [{ input: 0, args: [1] }] }));
    const c = spawnSync(process.execPath, [path.join(ts, 'exec/replay-args.mjs'), '--parent', s.parent, '--candidate', s.candidate, '--unit', 'scaled', '--result', path.join(d, 'result.json')], { encoding: 'utf8', timeout: 120000, env: process.env });
    if (bad) ok(/stand-in (rejected|thrown)/.test(c.stdout ?? '') && !/"sameObservation"/.test(c.stdout ?? ''), `replay-args.mjs, ${form}: the load failure named, no observation read from a half-loaded module (got exit ${c.status} ${shown((c.stdout ?? '').trim())})`);
    else ok(/"sameObservation"/.test(c.stdout ?? ''), `replay-args.mjs, ${form}: as before, an observation (got exit ${c.status} ${shown((c.stdout ?? '').trim())})`);
  }
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`load-failure-readers: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-throw-load-await: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
