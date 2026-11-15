#!/usr/bin/env node
// (lane m-hard-ask, design/call-answers-first.md) the world lists a run's searches move (exec/run.mjs worldListsOf, at
// most 8) are the unit's own call's first, then those lean's drives answered after the call. A run whose call answered
// one list and whose drives answered ten more: the call's list is kept and comes first. Before, the drives' lists,
// answered last, led and filled the kept lists, and the unit's own list was not among them.
// `node tests/call-answers-first.mjs` passes; `--break` runs with the switch off and must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'call-answers-first'].filter(Boolean).join(',');
const { worldListsOf } = await import('../exec/run.mjs');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const cache = new Map([['module:./dep.kinds()#1', ['a']]]);
const callEndAt = cache.size; // the observation of the call ends here; the drives answer the rest
for (let k = 1; k <= 10; k++) cache.set(`module:./dep.other()#${k}`, ['z']);
const env = { cache, callEndAt, shapes: { defs: {} }, typedSpecs: new Map(), untyped: new Set() };
const kept = worldListsOf(env).map((l) => l.path);
ok(kept.includes('module:./dep.kinds()#1'), `the list the unit's own call answered is kept (${JSON.stringify(kept)})`);
ok(kept[0] === 'module:./dep.kinds()#1', `and comes first (${JSON.stringify(kept)})`);
const noMark = worldListsOf({ ...env, callEndAt: undefined }).map((l) => l.path);
ok(noMark.length === 8 && noMark[0] === 'module:./dep.other()#10', `a run with no call mark keeps the latest first, as before (${JSON.stringify(noMark)})`);
if (failed) { console.log(`call-answers-first: ${failed} check(s) failed`); process.exit(1); }
console.log('call-answers-first: 3 checks pass');
