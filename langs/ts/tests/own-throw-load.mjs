#!/usr/bin/env node
// (lane m-merge-lean, the lead's ruling of 23 Nov) a module whose top level throws is loaded only where its end may be
// lean's world's. Case 1: no call into lean's world before the throw (the load's record of world operations up to the
// throw is empty: env.trace, env.computed and the load's random draws): the program's own throw, as in reality: ASK
// "load failed on both sides: <the error>", the unit never called. Case 2: at least one call into lean's world before the
// throw: rule 6 of lane w9ep (38483cda1b) stays: the unit runs on what the load defined, the record names each side's
// load end (record.loadEnded: { parent, candidate }: the error, the count of world operations before it) and the
// reason says so. Entry point: exec/run.mjs runPair on the pairs.
//   node tests/own-throw-load.mjs            green
//   node tests/own-throw-load.mjs --break    LEAN_BREAK=own-throw-load: case 1 runs the unit as before (red)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-throw-load'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const pairs = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pairs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (name) => runPair({ parent: path.join(pairs, name, 'parent.ts'), candidate: path.join(pairs, name, 'candidate.ts'), unit: 'scaled', n: 5, seed: 1 });
const shown = (r) => JSON.stringify({ verdict: r.verdict, reason: r.reason ?? null, loadEnded: r.record?.loadEnded ?? null }).slice(0, 400);
const WORLD = "the module's load ended under lean's world on both sides";
{
  const r = await run('world_load_throw_own');
  ok(r.verdict === 'ASK', `case 1: both sides throw on a literal, no world operation first: ASK (got ${shown(r)})`);
  ok(/^load failed on both sides: .*is not valid JSON/.test(r.reason ?? ''), `case 1: the reason names the load failure on both sides (got ${shown(r)})`);
  ok(!(r.witnesses ?? []).length, `case 1: no witness: the unit is never called (got ${(r.witnesses ?? []).length})`);
}
{
  const r = await run('world_load_throw_after_world');
  const le = r.record?.loadEnded;
  ok(r.verdict === 'WITNESS', `case 2: a process-model operation before the same throw: rule 6, WITNESS (got ${shown(r)})`);
  ok(String(r.reason ?? '').includes(`${WORLD} (`) && String(r.reason).includes('the unit ran on what the load defined before it'), `case 2: the reason says the load ended under lean's world (got ${shown(r)})`);
  ok(le && ['parent', 'candidate'].every((s) => le[s] && /is not valid JSON/.test(le[s].error) && Number.isInteger(le[s].worldOps) && le[s].worldOps > 0), `case 2: the record names each side's load end, its error and its world operations before it (got ${shown(r)})`);
}
{
  const r = await run('world_load_throw');
  const le = r.record?.loadEnded;
  ok(r.verdict === 'WITNESS' && String(r.reason ?? '').includes(WORLD) && le && le.parent?.worldOps > 0 && le.candidate?.worldOps > 0 && /process\.exit\(1\)/.test(le.parent.error), `world_load_throw (process.exit at load): case 2, WITNESS with the words and the record (got ${shown(r)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`own-throw-load: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-throw-load: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
