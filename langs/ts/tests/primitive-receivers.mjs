#!/usr/bin/env node
// (design/primitive-receivers.md) A MEMBER A COMPARE READS ON A PRIMITIVE THE WORLD ANSWERED.
// The rule's two parts, on values written here (no program runs): what a primitive lacks (run.mjs primLacks, the
// record `siteState.heldPrims` rests on it) and the changes of a run that held such a receiver (run.mjs
// absentMeetChanges): the place of the untyped answer that holds the primitive takes a plain record with the members
// at the gates' other values.
//   node tests/primitive-receivers.mjs            green
//   node tests/primitive-receivers.mjs --break    LEAN_BREAK=primitive-receivers (red)
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'primitive-receivers'].filter(Boolean).join(',');
const {absentMeetChanges, primLacks} = await import('../exec/run.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
ok(primLacks('abc', 'gained') && primLacks(5, 'gained') && primLacks(true, 'gained'), 'a text, a number and a boolean lack a member no kind of theirs holds');
ok(!primLacks('abc', 'length') && !primLacks('abc', '0') && !primLacks('abc', 'trim') && !primLacks(5, 'toFixed') && !primLacks('abc', 'toString'), 'a member of the value or of its kind is held');
ok(!primLacks(null, 'k') && !primLacks(undefined, 'k') && !primLacks({}, 'k') && !primLacks([], 'k'), 'null, undefined and an object are no primitive receiver');
const side = (prims, cache, untyped) => ({ inputs: [], env: { siteState: { held: [], heldPrims: prims }, cache: new Map(cache), untyped: untyped ? new Set(untyped) : undefined } });
const two = [{ v: 'xxx', k: 'gained' }, { v: 'xxx', k: 'lost' }], cache = [['m.f()#1', 'xxx'], ['m.typed()#1', 'xxx'], ['m.g()#1', 'xxx'], ['m.h()#1', 'xxx'], ['m.n()#1', 7]];
const pairs = [{ a: undefined, bs: [0, -1] }, { a: 3, bs: [9] }];
const out = absentMeetChanges(side(two, cache, ['m.f()#1', 'm.g()#1', 'm.h()#1', 'm.n()#1']), pairs);
const said = JSON.stringify(out).slice(0, 700);
ok(out.length === 4 && out.every((c) => c.op === 'world-kind' && c.at[0] === 'world' && c.meet === true), `two places take two records each (${said})`);
ok(JSON.stringify(out.map((c) => c.at[1])) === JSON.stringify(['m.h()#1', 'm.h()#1', 'm.g()#1', 'm.g()#1']), `the latest two untyped answers that hold the primitive, the latest first; a typed answer and an earlier one take none (${said})`);
ok(out[0]?.value === 'lit:{"gained":0,"lost":0}' && out[1]?.value === 'lit:{"gained":-1,"lost":-1}', `a record holds every compared member at one of the gate's other values (${said})`);
ok(absentMeetChanges(side(two, cache, ['m.f()#1']), [{ a: 3, bs: [9] }]).length === 0, 'no gate compared an absent value: no change');
ok(absentMeetChanges(side(two, cache, null), pairs).length === 0 && absentMeetChanges(side(two, [['m.n()#1', 7]], ['m.n()#1']), pairs).length === 0, 'no untyped answer holds the primitive: no change');
ok(absentMeetChanges(side([{ v: 7, k: 'gained' }], cache, ['m.n()#1']), [{ a: undefined, bs: [NaN, 2] }]).map((c) => c.value).join('|') === 'lit:{"gained":2}', 'a number receiver takes a record too; a value JSON cannot hold is no member value');
ok(absentMeetChanges(side([{ v: 'xxx', k: 'gained' }], cache, ['m.f()#1']), [{ a: undefined, bs: [5] }, { a: undefined, bs: [0, -1, 1], bound: true }]).map((c) => c.value).join('|') === 'lit:{"gained":0}|lit:{"gained":-1}|lit:{"gained":1}', "an order compare's boundary values go first (design/absent-bounds.md)");
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`primitive-receivers: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break primitive-receivers: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
