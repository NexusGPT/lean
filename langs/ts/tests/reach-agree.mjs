// m-reach (reach-agree): a row's own records about "did the changed code run" agree, and a bounded PASS rests on none
// that says it did not. Three cases, each by assertion on reach-row.mjs reachOf and reachRule (the rule pr.mjs applies):
// (1) a changed statement that builds a function no run called (behaviour status 'built') is not reached; (2) a
// PASS-bounded row with no reach record is ASK; (3) the exit record (noRun) against the reach count: a PASS-bounded row
// counting every target while noRun says no run ran the change is ASK; a WITNESS drops noRun and says why.
// --break: LEAN_BREAK=reach-built-inner,reach-required,reach-norun-agree, the rules as before
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'reach-built-inner', 'reach-required', 'reach-norun-agree'].filter(Boolean).join(',');
const { reachOf, reachRule } = await import('../reach-row.mjs');
let checks = 0;
let failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`reach-agree: FAIL ${m}`); } };
const row = (verdict, bound, extra = {}) => ({ verdict, reason: 'lane B words', certificate: { lanes: { B: { bound } } }, ...extra });
// (1) built and none called: the building statement completed (reached 2 of 2), the function it built never ran
const b1 = { search: { statements: { targets: 2, reached: 2, completed: [{ side: 'parent', line: 10 }, { side: 'candidate', line: 10 }] } }, behaviour: { statements: [{ side: 'parent', line: 10, inner: [11], innerRan: 'never', status: 'built' }, { side: 'candidate', line: 10, inner: [11], innerRan: 'never', status: 'built' }] } };
const r1 = row('PASS-bounded', b1); r1.reach = reachOf(r1); reachRule(r1);
ok(r1.verdict === 'ASK' && /0 of 2 changed statement\(s\) completed/.test(r1.reason) && /build a function no run called/.test(r1.reason), `built and none called: ASK naming it (verdict ${r1.verdict}: ${r1.reason})`);
// control: a built function that a run called is reached
const b1c = { ...b1, behaviour: { statements: b1.behaviour.statements.map((x) => ({ ...x, innerRan: 'ran', status: 'agree' })) } };
const r1c = row('PASS-bounded', b1c); r1c.reach = reachOf(r1c); reachRule(r1c);
ok(r1c.verdict === 'PASS-bounded', `control: a built function a run called stays PASS-bounded (verdict ${r1c.verdict})`);
// (2) no reach record
const r2 = { verdict: 'PASS-bounded', reason: 'lane B words' }; reachRule(r2);
ok(r2.verdict === 'ASK' && /left no reach record/.test(r2.reason), `no reach record: ASK (verdict ${r2.verdict}: ${r2.reason})`);
const r2c = { verdict: 'PASS-bounded', reason: 'covered', 'covered-by': 'describe()#1' }; reachRule(r2c);
ok(r2c.verdict === 'PASS-bounded', `control: a nested unit covered by its enclosing one keeps its row (verdict ${r2c.verdict})`);
// (3) noRun against the reach count, and against a witness
const b3 = { search: { statements: { targets: 1, reached: 1, completed: [{ side: 'candidate', line: 5 }] } }, unreached: { statement: { side: 'candidate', line: 5 }, exit: { kind: 'throw' } } };
const r3 = row('PASS-bounded', b3); r3.reach = reachOf(r3); reachRule(r3);
ok(r3.verdict === 'PASS-bounded' && !r3.reach.noRun && /own probes completed 1 of 1/.test(r3.reach.noRunDropped ?? ''), `noRun against probes that completed the changed statement: noRun dropped, the row says which record and why (verdict ${r3.verdict}, noRun ${r3.reach.noRun}, ${r3.reach.noRunDropped})`);
const b3z = { search: { statements: { targets: 1, reached: 0, notReached: [{ side: 'candidate', line: 5 }] } }, unreached: b3.unreached };
const r3z = row('PASS-bounded', b3z); r3z.reach = reachOf(r3z); reachRule(r3z);
ok(r3z.verdict === 'ASK' && r3z.reach.noRun === true, `noRun with no statement completed: the two agree, noRun kept, ASK (verdict ${r3z.verdict}, noRun ${r3z.reach.noRun})`);

const r3c = row('PASS-bounded', { search: { statements: { targets: 1, reached: 1, completed: [{ side: 'candidate', line: 5 }] } } }); r3c.reach = reachOf(r3c); reachRule(r3c);
ok(r3c.verdict === 'PASS-bounded', `control: a full reach count with no exit record stays PASS-bounded (verdict ${r3c.verdict})`);
const r3w = row('WITNESS', b3z); r3w.reach = reachOf(r3w); reachRule(r3w);
ok(r3w.verdict === 'WITNESS' && !r3w.reach.noRun && /a witness/.test(r3w.reach.noRunDropped ?? ''), `a WITNESS drops noRun and says why (noRun ${r3w.reach.noRun}, ${r3w.reach.noRunDropped})`);
console.log(`reach-agree: ${checks - failed} of ${checks} checks passed${BREAK ? ' (break)' : ''}`);
if (failed) process.exit(1);
