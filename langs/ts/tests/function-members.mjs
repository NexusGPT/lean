// (design/function-members.md) a member lean drew as a function of a handle the test restates (an optional function
// member of a constructor's options, `ctor0.isTool#fn`), read as a value and called later, is that member's mock in the
// literal: the case's world is restated, its call answered and asserted.
// --break: LEAN_BREAK=function-members: the call is "a member of an argument read by index or through a call", refused.
import { worldOf, stubsOf } from '../exec/new-test.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'function-members'].filter(Boolean).join(',');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`function-members: FAIL ${m}`); process.exit(1); } checks++; };
// `if (!(this.options.isTool?.(name) ?? false)) return 0;` on a receiver built as `new C(input_ctor0)`: lean's run read
// the member (a handle of its own, `ctor0.isTool#fn`) and called that handle
const caseOf = () => ({
  args: ['x'], outcome: { returned: 2 }, receiver: { kind: 'constructed', class: 'C', args: [{ $fake: 'ctor0' }] },
  world: {
    trace: [{ op: 'get', path: 'ctor0.isTool', args: [] }, { op: 'call', path: 'ctor0.isTool#fn', args: ['x'] }],
    answers: [{ op: 'get', path: 'ctor0.isTool', shown: { returns: { $fake: 'ctor0.isTool#fn' } } }, { op: 'call', path: 'ctor0.isTool#fn', args: ['x'], shown: { returns: true } }],
    graph: [], pending: [],
  },
});
const w = worldOf(caseOf(), { handles: ['ctor0'], dialect: 'vitest' });
ok(w && !w.refused, `the member's call is the literal's own (refused: ${w?.refused ?? 'none'})`);
ok(w.answers.some((a) => a.kind === 'input' && a.root === 'ctor0' && a.op === 'call' && a.fnMember && a.segs.join('.') === 'isTool'), `the call is the member isTool's call of the input ctor0 (${JSON.stringify(w.answers?.map((a) => [a.op, a.root, a.segs]))})`);
// the literal the test builds: the member is the mock answering the call (the read held it, the call makes it the mock)
const c = caseOf(); c.handles = ['ctor0']; c.worldAnswers = worldOf(c, { handles: ['ctor0'], dialect: 'vitest' }).answers;
const before = (stubsOf([c], 'vitest').cases.get(c)?.before ?? []).join('\n');
ok(/const input_ctor0 = \{ isTool: vi\.fn\(\)\.mockReturnValueOnce\(true\) \};/.test(before), `the input's literal holds the member's mock (${before.slice(0, 200)})`);
console.log(`function-members: ${checks} checks pass`);
