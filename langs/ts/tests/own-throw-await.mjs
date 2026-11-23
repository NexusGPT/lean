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
for (const name of ['world_load_await_after_world', 'world_load_await_one_side', 'world_load_await_other_reason', 'world_load_await_ok']) {
  const r = await run(name);
  ok(r.verdict === 'WITNESS' && (r.witnesses ?? []).length > 0, `${name}: the answer is as before, a WITNESS (got ${shown(r)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`own-throw-await: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break own-throw-load-await: expected to fail)' : ''}${BREAK_SOURCE ? ' (--break-source await-source: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
