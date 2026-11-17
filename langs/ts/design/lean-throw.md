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

## Narrowed to vendored code (2026-11-17, the 345 run on 550179b4fe)
The wider rule (a line of lean's holding no `throw`) took 14 rows of the 345, and turned 13 of batch 9's verdicts ASK.
Every one of them was lean's emulation of the platform answering the unit's value:
- String.repeat(-1) behind the allocation guard (node#66159, 6 rows);
- a callback the unit handed that is not a function (Checkmate, 3 rows);
- Object.keys of undefined in the callee trace (three.js#35113, 2 rows);
- a proxy construct trap (Checkmate#3979);
- URL's "Failed to parse URL" in the fetch fake (cline#13799~m3);
- Buffer's "Unknown encoding" (n8n#42038~m2).
None had a frame in vendor/. The rule now takes vendored code only, where lean's TypeScript checker lives. lean's own
exec code emulates the platform, and an engine error on its line with the unit's value is the platform's answer.
- The 14 rerun on the narrowed rule: 12 back to batch 9's verdict. nodejs#66159~h1 and ~h3 read PASS-bounded, the
  known false hits of batch 9.
- The test's injected crash is now a call into the checker with an undefined symbol, inside vendor/typescript.

## Open, and named
- The narrow rule covers only a crash of lean's type checker in vendored code.
- A crash in lean's own exec code that is NOT the platform's answer (a bug of lean's) still reads as the unit's
  outcome, and the witness control replays it clean. No mechanism for it yet.
