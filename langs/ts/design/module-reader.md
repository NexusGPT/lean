# module-reader: a unit's write of its module's state, asserted through a reader (m-hard-ask, 23 Nov, the lead's M3)

## The fault

A unit that returns nothing and writes a binding of its own module (`availability = next`, a counter, a set's entry)
got a test that asserts its return (undefined) alone: every planted change to the write survived, and the survivor search
had no move to tell them apart (its value is the same). On the stored records 10 of 58 caught-none units write module
state; 5 of them have an export that reads the written binding (the helper's out/m3/m3read.txt).

## The rule (exec/new-test.mjs writeNewTest, readerRun)

After the self-check has passed, for a unit called directly (no caller, no receiver, no script) whose every kept case
returned undefined and whose test left planted changes alive, under vitest (whose module reset the case uses):
- a READER is an export of the same module that takes no argument and, on a draw, gives one outcome on a fresh load
  after the unit's call with the case's own inputs and another on a fresh load without it (the outcome follows the
  write). Its name is never read;
- the reader is never taken where its call asks the world (a request on the trace: a clock read, a file), where two runs
  of the same case give two outcomes, or where its outcome is no plain value a test can state;
- each case through it is its own fresh load (`vi.resetModules()`, the import again), the unit called with the case's
  printed inputs, then the reader's outcome asserted with the value lean's run saw; no state is carried between cases;
- the planted changes are run through the same two calls; one the reader's outcome does not show stays a survivor;
- the whole text is checked again under lean's runner model; a check that does not pass every case leaves the record
  as it was. The record gains `throughReader` ({ reader, cases, killed, claim: "... through <reader>" }, or { reader:
  null, tried: [...] } with why each export was not taken).

Not covered: a reader that takes arguments; jest (its module reset needs the ES-module run of the file); a reader whose
clock or world read a stub would restate.

Switch: LEAN_BREAK=module-reader. Test: tests/module-reader.mjs.
