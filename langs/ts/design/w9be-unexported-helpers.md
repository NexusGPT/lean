# w9be: a new function no export names gets its test through an exported caller

Lane w9be, on top of the new-unit test writer (design/new-unit-test.md), its world stubs (design/w9al-world-stubs.md) and
the import follow (design/w9au-import-follow.md).

## The cause

`writeNewTest` (exec/new-test.mjs) refused every top-level unit whose module does not export it: `the unit <name> is not
exported: the repository's runner cannot import it (needs a stub)`. That is true of the unit's own name. But a function
no export names exists to be called by one that is exported, and lean already had what it needs to test the helper
through that caller:

- the **probes** of the candidate-only path (exec/new-unit.mjs `newUnitProbes`) mark the helper's statements in the
  module's emitted code, so they count no matter which function calls it;
- **runNew's draw loop** runs any top-level function of the file on inputs drawn from its own declaration.

Nothing joined the two. runNew drew inputs only for the unit itself, and the writer never looked for a caller.

## The mechanisms (each behind a break; checks in tests/new-unit-test.mjs, fixtures/new-unit-test/helpers.ts, evidence.ts)

1. **Caller selection** (`new-test-caller`; new-test.mjs `callersOf`, `throughCallers`; new-unit.mjs `callerCases`).
   `callersOf` reads the file's top level. Each function or binding by name is a holder, and so is each class member, as
   `Class.member`. A holder calls the unit when its body names it, or names an unexported holder that does. That is the
   transitive reach of the file's own bindings: `quote` <- `field` <- exported `line`. The callers are the exported
   holders of that reach, nearest first, at most `CALLERS` (4). Callers in other files cannot exist on their own: an
   unexported binding is reached from another file only through an exported one of its own file. For each caller,
   runNew's `drawCaller` runs `callerCases`. That draws the caller as runNew draws a unit (its declaration, the same
   seeds `seed * 7919 + i`, the same edge plan and admission, the same reach rule for the world) while the probes stay
   the helper's. Each admitted call is a case whose `reached` lists the **helper's** statements it completed. The cases
   kept are the calls that complete at least one. Each case carries `via` (the caller, its export binding, its spec)
   and `draw`, the caller's draw index, so the case can be replayed.
2. **Assertions through the caller** (`new-test-through`; new-test.mjs `testText`, `importLine`, `killsOf`,
   `writeNewTest`). The test imports the caller by its export name, or by its local name when it is the default, and
   asserts the caller's outcome as a direct test does. The world it asked (w9al's stubs, input stubs) is stubbed and
   asserted the same way. A case awaits when its caller is async. The mutants are planted in the **helper**
   (`sitesOf(candidate, helper)`), and each case is replayed through its caller's spec and draw, so a mutant is killed
   through the caller. The self-check runs the text under lean's runner model once per caller, because `runTests`
   selects tests by one unit name, and sums the results. The record is the usual `new:proposed-test` with `through:
   { callers, tried, reaches }`: the callers the kept cases call, every caller drawn with its admitted calls and how
   many reach, and the helper's lines the test reaches. The title says `<helper> (through <callers>)`.
   **The bar** stays reach all: every helper statement that any caller's admitted call completed is completed by the
   kept cases. A statement no caller reaches is listed in `statements.unreached` and does not block. That is the brief's
   bar: "every helper statement lean reached in any closed input of any caller".
3. **The refusal that names the gap** (`new-test-caller-none`; new-test.mjs `throughCallers`). Two cases:
   - no exported holder of the file calls it: `the unit <h> is not exported and no exported function of its file calls
     it[; called by C.m, a member the runner cannot call by name (the member limit)]`;
   - exported callers exist, but none completes a statement on an admitted draw: `... tried <caller> (<n> admitted
     call(s)), ...; the first statement none reached: line <L>`.

   When calls reach the helper but none prints as a test, the existing reasons apply, prefixed with `through <callers>,`.

## What it does not do

- **A member caller.** A helper only a class method calls keeps the member limit. The reason names the member
  (`Ticket.code`). cline#13857's `mergePromptEvidence` is this case: its one caller is `CloudSessionManager.send`
  (cloud-sessions.ts:1483).
- **Drives.** A caller's case whose observation drove the functions it handed out (`c.drives`) is not usable, as for a
  direct unit. w9am's drive assertions are not on this base.
- **Mutant kinds.** The mutants are lean's `mutate.mjs` kinds. There is no kind that drops a method call from a chain
  (`s.trim().toLowerCase()` -> `s.trim()`), so that mutant is never planted, and no case that would kill it is kept
  for it. Measured on the fixture: the proposed `normalise` test (`key("", "")`) passes on that mutant. A "naked
  receiver" kind belongs to `mutate.mjs` and its fixtures (tests/mutants.mjs KINDS, mutants-fixture, the hard-mutants
  reference), outside this lane.
- **An expression body.** The probes count statements (search.mjs `reachTable`). A helper written as `const f = (x) =>
  expr` has none, so no call is seen to reach it, and the refusal says so. On the census this is cline#13827
  `runtimeEnvironment`. Probing a concise body belongs to the reach (search.mjs), which other lanes edit.
- **Order.** Only the export test moved. A member is still refused by the member limit after its own cases are read,
  as before, so the world reason shows first. The writer used to read a unit's own cases before its export. Now the export comes first: an unexported
  top-level unit goes to its callers whatever its own draws were. Its own cases cannot be restated by any test, because
  the runner cannot import it.
