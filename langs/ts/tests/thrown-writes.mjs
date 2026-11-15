// (design/thrown-writes.md) the unit constructs a package's error class, writes a member of the instance and throws it
// (`const e = new OperationalError(m); e.reason = r; throw e`): the throw is asserted by the mocked class, and the write
// needs no answer, the mock's own instance takes it.
// --break: LEAN_BREAK=thrown-writes: "the unit wrote the instance …, which the mock's own instance does not hold", refused.
import { thrownConstruction, worldOf } from '../exec/new-test.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'thrown-writes'].filter(Boolean).join(',');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`thrown-writes: FAIL ${m}`); process.exit(1); } checks++; };
const inst = { $fake: 'new module:some-errors.OperationalError#1' };
const caseOf = () => ({
  args: ['x'], outcome: { threw: inst },
  world: {
    trace: [{ op: 'new', path: 'module:some-errors.OperationalError', args: ['bad'] }, { op: 'set', path: 'new module:some-errors.OperationalError#1.reason', args: ['x'] }],
    answers: [{ op: 'new', path: 'module:some-errors.OperationalError', args: ['bad'], shown: { returns: inst } }],
    graph: [], pending: [],
  },
});
const made = thrownConstruction(caseOf(), 'vitest');
ok(made && !made.refused, `the throw is the mocked class's, the write the instance's own (${made?.refused ?? 'held'})`);
const c = caseOf(); c.thrownMade = made;
const w = worldOf(c, { specifiers: ['some-errors'], dialect: 'vitest', handles: [] });
ok(w && !w.refused, `the case's world is restated: the write on the thrown instance is no request (${w?.refused ?? 'none'})`);
console.log(`thrown-writes: ${checks} checks pass`);
