# w9ct: one record of what a unit does, for changed code and new code alike

Lane w9ct-behaviour-records, on the shared head ba9f05c29a (w9cj). The census that opens it is in
`lane/w9ct-behaviour-records-result.md`.

## The recurrence

lean's evidence is a difference between two runs on drawn inputs (exec/run.mjs: a parent and a candidate). Everything
without a parent, or where the drawn inputs do not separate the two, falls off that model and is answered by a second
path with its own bookkeeping: the test writer (exec/new-unit.mjs `runNew` draws, exec/new-test.mjs `writeNewTest`
restates) reads cases, the differential reads observations, and each names its stops in its own words. The census shows
the cost: of the 22 benchmark symptoms, 13 are the writer stopping on a property of an input (the world it asked, the
types that did not admit it, a caller or a receiver that completes nothing), 3 are a differential witness whose inputs
never completed the edited statement (immich#32498~h3, svelte#18330~h3, node#66154~h2: the witness's own `reached`
says so, the row does not), 4 are a PASS-bounded that cannot say whether the edit's statement was ever completed
(three.js#34309~h3, n8n#41943~h2, n8n#42766~h1, svelte#17885~h2: the hard ledger reads "the row carries no statement
coverage, so 'inputs never reach the edit' and 'equivalent mutant' cannot be told apart"), 2 are a proposed test whose
cases complete the edited line while no assertion depends on it (cline#13799~m2, ~m3). In every case the fact that names
the gap is already observed; it is kept in one path's bookkeeping and never said as a property of the unit.

## What this lane makes

ONE record of behaviour per unit per version, `behaviour-record/v1` (exec/behaviour.mjs): on the drawn and admitted
inputs, what the unit returned or threw, the statements it completed, the world it asked and what it was answered, the
values it handed out and what they did. Both paths write it from the same observation (run.mjs `observe`) and the same
probes (search.mjs `reachTable`, `branchMarks`), and both read it through the same three readers. The differential is
the comparison of two records; a new unit is one record compared with nothing, and the proposed test is that record
printed in the repository's test dialect; a statement no input completes is a named gap of the record, with the same
reason text in both paths; "the records agree on the edited statement's inputs" is one cause with the statement named,
where the two paths said "equal" (PASS-bounded, reason null) and "repeats the pull request" (the checker's own words).

## The record

```
{ schema: 'behaviour-record/v1', unit, file, side: 'parent' | 'candidate', leanHead, seed,
  statements: [{ id, line, endLine, text }],         // the unit's statements the probes count (reachTable): every statement of the
                                                     // unit on the candidate-only path; the changed statements of each side on the
                                                     // differential (w9i), and every statement once the probes cover the unit
  branches:   [{ k, line, text }],                   // the conditions probed inside the unit (branchTable)
  inputs: [{ i, family, step,                        // the draw: its index, family (edge plan, enumerated heaps, listed values,
                                                     // boundary walk, seeded draw), the edge step it took
             args, receiver,                         // the input as drawn, rendered before the call; the receiver a member was called on
             admitted: 'yes' | 'no' | 'stand-in' | 'unknown',
             outcome: { returned } | { threw, declared } | { harness },   // what it returned or threw (rendered), a promise named
             completed: [statement id],              // the statements its call completed (the point of each ran)
             taken: [branch key],                    // the branch outcomes it took (`k T`, `k F`)
             world: { reach, trace, answers, pending },   // the world its reach names, the requests it made, what each was answered
             handed: { drives, callbacks },          // the functions it handed out and what they did when driven; the callbacks it
                                                     // was handed and how it called them
             left, module, heap }],                  // the receiver's fields after the call, the module bindings it wrote, the graph
  stops: [{ kind, reason }] }                        // the run's stops: the load, a budget, a timeout, by input
```

One input entry is what exec/new-unit.mjs `caseRecord` builds today for a closed call and what exec/run.mjs's loop
holds in `oP`/`oC` plus `siteState.hits`; the record is that shape with the admission and the reach beside the outcome,
for every input, admitted or not, closed or not. `exec/behaviour.mjs inputEntry({ i, step, shown, env, observation,
admitted, hits, statements, world, answers })` builds it from the observation; `callCase` becomes a call of it.

## The three readers

1. **The statement table** (`statementTable(records, { differ })`). For each statement of the unit: `inputs` (the
   inputs that completed it, per side), `separating` (the differential: the inputs completing it on which the two
   records differ, by `differ(p, c)`, run.mjs `fieldDifferences`; the writer: the planted mutants at its lines a kept
   case tells apart), and a status:
   - `witnessed`: some input that completed it separates the records (the differential's WITNESS at it; the writer's
     killed mutant at it);
   - `agree`: completed by k inputs, none separating ("the records agree on the k inputs that complete line L");
   - `unreached`: no input completed it (a gap, with its reason below).
   - `built`: inputs completed it, but a changed line of it lies inside a function the statement builds and hands on
     (a concise arrow: `onAction: ({ event }) => handleRate(…)`; the record's `inner` lines, read off the file by
     `innerLines`), and no probed branch on those lines took an outcome on any input: the value was built, the function
     never called. Its gap reads `no input runs line L (…): it is inside a function the statement at line S builds,
     which k input(s) built and none called`. This is immich#32498~h3's shape (measured: lean's PASS-bounded says so,
     where the checker's cause stage had to revert hunks to find it) and the handler-object shape of UI code at large.
     With no probed branch on the inner lines the record cannot tell and the statement keeps its status.
2. **The gap reason** (`gapOf(record, statement)`), one text in both paths, `no input completes line L (<text>): <why>`,
   `why` read from the record alone, in this order: every drawn input not admitted (`no drawn input is one the declared
   types admit`); every admitted input threw before it (`every admitted input threw before it (first: <error>)`, the
   first throw's text); a condition on its path never took the outcome that leads to it (`the condition at line X
   (<text>) never took its <true|false> branch`: the nearest probed branch above it, in source order, whose needed
   outcome no input took); the world left every input before it (w9bd's `bound.unreached.exit` when the merge lane lands
   it: `every input left at <file>:<line> on <world>`); a member's receiver fields it reads (new-test.mjs `readsAt`:
   `it reads this.x, this.y`). Where none applies the text says so (`no probe tells why`).
3. **The printing** (`writeNewTest({ record, … })`): the writer reads `record.inputs` where it read `cases`, and the per
   input stop it decides (the world it cannot stub, an input it cannot build, a drive it cannot restate: `WHY`) is
   written back on the input as `restatable: { ok } | { why, detail }`, so the record carries the writer's bar; the
   statement table above gives the test's `statements` (reached, missed, unreached) and its gaps.

## Where the record is read, and what each output gains (all additive)

| output | before | after |
|---|---|---|
| lane B's bound (certificate.lanes.B.bound) | `search.statements` counts; `sites`; w9bd's `unreached` | `behaviour: { statements: [{ side, line, text, inputs, separating, status }], gaps: [{ side, line, reason }] }` |
| a PASS-bounded row's `reason` (pr.mjs: `lanes.B.reason`) | null | the changed statements' status: `the records agree on the k inputs that complete line L` for each agreeing one, else the gap text (`no input completes line L (...): ...`) for the first unreached one; this is the one cause that replaces "equal" and "repeats the PR" |
| a WITNESS row | `witness.reached` (w9i) | unchanged; `bound.behaviour` names the changed statements no input completed beside the witness, so a witness away from the edit (immich#32498~h3, svelte#18330~h3, node#66154~h2) carries its gap in lean's own words, before any cause stage |
| `new:proposed-test` | `statements: { listed, reached, missed, unreached }` | `statements` also holds `gaps: [{ line, reason }]` (the lines no case completes, each with the gap reason), `unseparated: [line]` (completed by a case, no mutant planted there is told apart: a change on that line this test repeats) and `survivors: [{ line, mutants }]` (every line with a planted mutant no kept case tells apart, the mutants by kind and the text they changed: the changes on that line this test repeats; measured on cline#13799~m2: line 22 `boundary (204)` survives while the operator flip the bench planted there is killed) |
| `new:coverage`, phase `test` | the `cover` texts | the same texts (the checker's ledger reads them); `statements: { listed, reached, gaps }` beside the reason when the unit has probed statements, so a writer stop names the first statement no input completed with its reason, as the differential's gap does |
| `certificate.newUnit` | `declaration, records, tests` | `behaviour: { statements, gaps, inputs: { drawn, admitted, closed, world } }` |

The checker's records keep their shape: `records` of kinds `new:*` gain fields only; `witness`, `witnesses` are
unchanged; `reason` on a PASS-bounded row is a string where it was null (instruments_lean `compact` keeps it; the ledger
prints it). The lead lands nothing in the checker for this lane.

## The stop taxonomy (what the writer's bar, stops and reasons become)

Three kinds, each a property of the record, each with its break name:

1. **An input's stop** (`inputs[i]`): `admitted: 'no'` (the declared types, declared.mjs `admitted`), `world`
   (its reach names a world value or its trace holds a request: today's `world.length`), `harness` (a timeout, a budget,
   a load that refused the drawn world), `restatable.why` (the writer: `world`, `input`, `stub`, `driveWorld`,
   `driveShape`, `unreached`, `thrownHandle`, `driveType`, `accessor`). The first three are read by both paths; the
   fourth is the writer's annotation on the shared record.
2. **A statement's gap** (`gaps[]`): `unreached` with the reason text above, `unseparated` (completed, no separating
   input or mutant). Both paths; the same words.
3. **A unit's calling convention** (the writer's cover texts, unchanged): not exported and no exported caller, a member
   with no receiver a test builds, a class its module does not export, a script with no completed run. These are not
   properties of an input or a statement, and stay where they are.

The texts the census counted (section 1c and 1d of the result file) are all kept; what changes is that each writer stop
now also names the first statement no input completed and why, and that the differential's PASS-bounded names the
edited statements' status.

## What is retired

- Nothing is deleted in this lane: the record is written beside today's bookkeeping from the same observation and the
  same hits, and read where a stop is named. What the record makes redundant, for a later lane to remove once every
  reader is on it: `caseRecord`'s own `reached` (the record's `completed`), the writer's `reached`/`missed`/`unreached`
  arithmetic over `listed` (the statement table's `missed` status: a kept case completes it or not), and run.mjs's
  `reachedOf` on a witness (the record's per-input `completed`).
- run.mjs's `drawHits` stays as the search's start (search.mjs reads it); the record is written beside it (four hunks:
  the import, the two records after the plan, one line per draw, the comparison after the search and the PASS-bounded
  reason: the result file's exact patch, while exec/run.mjs is held by lane w9ci).

## Breaks

- `LEAN_BREAK=behaviour-record`: no record is written on either path; the writer reads its cases as before, the
  differential's bound carries no `behaviour`, and a PASS-bounded row's reason is null again.
- `LEAN_BREAK=behaviour-gaps`: the statement table names no gap (no `gaps`, no `unseparated`, no reason text), so a
  writer stop and a PASS-bounded say what they said before.

Pairs: `behaviour_gap` (a new unit with a statement no drawn input completes: the coverage record and the proposed test
name the line and the condition that guards it; red on ba9f05c29a: nothing names the line), `behaviour_agree` (a changed
statement every input completes, the sides equal: PASS-bounded with the agreeing reason; red: reason null),
`behaviour_unreached` (a changed statement behind a condition no draw takes, the sides equal there: PASS-bounded with the
gap text; red: reason null), `behaviour_unseparated` (a proposed test whose cases complete a line and kill no mutant
there: `unseparated` names it; red: nothing does). Each is green plain and red under its break.

## Limits

- The differential's statement table covers the changed statements (w9i's probes); every statement of the unit is
  probed on the candidate-only path only. Probing every statement of a changed unit on both sides is the reach lane's
  (search.mjs), not this one's; the record's shape does not change when it comes.
- A gap's reason is read from the probes the run had: a branch outside every changed function is not probed on the
  differential (w9i), so its reason there is `no probe tells why`.
- A member's `readsAt` reason stays what w9bj made it; the record does not guess a value for a receiver field.
