// The lead (design/runner-decides-test.md): when lean's runner-model check of a proposed test did not pass and no case
// failed, the repository's runner decides the test; a failed case keeps the refusal.
// --break: LEAN_BREAK=runner-decides-test: the first checks fail (the refusal, as before).
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'runner-decides-test'].filter(Boolean).join(',');
const { runnerDecides } = await import('../exec/new-test.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`runner-decides-test: FAIL ${m}`); process.exit(1); } checks++; };
const s = (o) => ({ selected: 0, passed: 0, failed: 0, world: 0, notModelled: 0, unsettled: 0, ...o });
ok(runnerDecides(s({})) === true, 'no case selected and none failed: the runner decides');
ok(runnerDecides(s({ selected: 3, passed: 2, world: 1 })) === true, 'a case asked the world, none failed: the runner decides');
ok(runnerDecides(s({ selected: 2, passed: 1, notModelled: 1 })) === true, 'a construct not modelled, none failed: the runner decides');
ok(runnerDecides(s({ selected: 2, passed: 1, unsettled: 1 })) === true, 'an unsettled case, none failed: the runner decides');
ok(runnerDecides(s({ selected: 3, passed: 2, failed: 1 })) === false, 'a failed case: the refusal stands');
ok(runnerDecides(s({ selected: 3, passed: 1, failed: 1, world: 1 })) === false, 'a failed case beside a world request: the refusal stands');
ok(runnerDecides(null) === false, 'no check: no word');
console.log(`runner-decides-test: ${checks} checks pass`);
