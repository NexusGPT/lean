# lean-throw (lane m-speed, 2026-11-17)

## What it fixes
An exception born in lean's own code was shown as the unit's behaviour, and so made a false difference.
- platform_extends' label: in about 4 runs of 100, lean's TypeScript checker crashed inside vendor/typescript
  ("Cannot read properties of undefined (reading 'flags')" at getSymbolLinks) while it typed HTMLElement's members.
- The sandbox handed that crash to the parent as the unit's throw: a WITNESS on code that is equal on both sides.
- The witness control replays in the same process, where the crash repeated, so it read the witness clean.

## The rule (exec/run.mjs leanRaised, at the unit's call in observe)
An exception is lean's own, and the input is a harness stop with its message and frame, when all of these hold:
- the program did not build it (programBuilt: the unit's own Error constructors and lean's seeded faults are marked);
- the first located frame of its stack is lean's own source (langs/ts, outside tests/);
- that frame is vendored code (vendor/, where no stand-in of lean's lives), or a line of lean's whose code holds no
  `throw`. On such a line the engine raised it (a property of undefined, a call of a non-function) where lean meant none.

A stand-in that throws by design does so with a `throw` on that line, and its exception stays the unit's outcome.
Examples: platform.mjs 'Illegal constructor' and "Please use the 'new' operator", fetch.mjs 'Body has already been
consumed'.

LEAN_BREAK=lean-throw-harness: every such exception is the unit's outcome, as before.

## Test (tests/lean-throw.mjs)
1. leanRaised: yes for an engine crash in lean's code; no for a stand-in's throw and for a plain error.
2. platform_extends' label with every platform construction on the parent's side crashing inside lean
   (LEAN_TEST_INJECT=platform-crash-parent, as one process did): ASK naming lean's code. With the switch off it is the
   false WITNESS.
3. A unit that calls a platform class without `new` (the stand-in's throw by design, on both sides): no harness stop.
--break fails 1 and 2.

## Not done here
The cause itself: the program a checker came from, released while the checker answers (step (b)).
