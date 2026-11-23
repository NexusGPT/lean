# written-reach: a new unit's row counts what its written test reached (m-merge-lean, the lead's ruling of 23 Nov)

**Gap.** A new unit whose 30 drawn inputs all threw at a guard has `new:draws` returned 0. The checker reads that as
"threw on every drawn input". The writer's own search (new-test.mjs `reachSearch`) may still have kept a case that went
past the guard, but no record said so. Worse, a case kept by an object receiver whose fields lean drew (a state lean
wrote from outside, such as a private field) read as a test of the unit (stand-in d of out/guards-nc: `held` set
directly).

**Rule.**
- **The record.** new-test.mjs `writtenReach` records each kept case of the written test, with how its input was made:
  - `drawn`: one of the unit's draws, as drawn;
  - `search`: the writer's search changed a drawn input's own leaves;
  - `members`: the receiver was built by the class's own constructor;
  - `stateWritten`: an object receiver's drawn fields, or a search change of `this.<member>`.
  A case reached the body when it returned. The record (`written: {cases, reachedBody, by, reachedBy, stateMembers}`)
  sits on new:proposed-test and on new:draws.
- **The words.** new:draws' claim keeps its words true to the draws, and adds "the written test reached the body in K of
  its N case(s) (how)".
- **The verdict.**
  - A new unit whose draws all threw, and whose written test reached the body ONLY by a state lean wrote directly, is
    ASK: "reached only by a state written directly: <members>".
  - Every other row keeps its verdict. Its reach is read by the checker's new-unit rules of today.

**Test.** tests/written-reach.mjs, with the pairs tests/fixtures/written-reach/{state-only, drawn}. Green: 4 of 4. Under
LEAN_BREAK=written-reach: 1 of 4 (no record; the state-only row is NEW).
