# An outcome on lean's handle is re-observed on the test's literal (lane w9eb)

The writer (`exec/new-test.mjs` `writeNewTest`) restates a drawn call as a test case: arguments, stubs, outcome. Its
self-check runs the whole text under lean's runner model on the candidate, and any failed case stops the unit with
"the test does not pass under lean's runner model". This note gives the measured cause of that stop on the hard set,
the rule that removes it, and what stays open.

## The cause, measured

The census (`/root/lanes/w9eb-self-check-throws/final.md`) found four self-check stops in the hard run
`hard-all-cc324c1c28-dac7578e2a57-1` and none in `s75-cc4e509af0-da644e6be3ab-1`. The brief named two sub-classes.
Measured, they are one:

- **"A seeded fault became an expected throw"** (gemini-cli#27631~h3, three units through `analyzeEvalSource`). The fault
  is restated correctly. The case holds `vi.mocked(stub_typescript.isImportDeclaration)...mockImplementationOnce(() => {
  throw new Error("fault: …") })`, a stub of lean's world rule (w9cs3 rule 2). The fault is not what fails. Before the
  call reaches the faulting stub, the unit walks `sourceFile.statements`, where `sourceFile` is a handle
  `createSourceFile` made. A handle iterates as its drawn elements, and no read records that. The test restates the
  handle as `{}` (the reads lean recorded), and the walk throws a TypeError there. The same cases are fine when the
  fault is the only thing lean's machinery added: 9 proposed tests in the two runs expect a `fault: ` throw, every one
  of them has a stub of its own case that throws it, and all 9 pass under the repository's runner.
- **"A stand-in's error became an expected throw"** (react#36253~h1, `LegacySyntheticEvent.constructor`). The
  constructor hands `options`, a stand-in (lean's handle for a type it cannot read), to the host's `Event`. Node refuses
  a function there, and lean's handle is a callable proxy, so it throws a TypeError, reading the handle's `name` for its
  message. The test's literal `{ name: undefined }` is an object, and the construction returns. The `{"$fn":"host:TypeError"}` in the stop
  is not a thrown value rendered as a function: the thrown error rendered `{"$error":"TypeError"}`. It is the runner
  model printing the class the matcher was given (`toThrow(TypeError)`) through `render`, which reads any function as a
  handle.

Both cases come from the same place. The outcome came from one of lean's handles, through a use of it that the
recorded reads do not restate: being callable, iterating, `length`, a host function reading it. The literal the test
builds does not give that outcome.

## Rule 1: a case on a literal handle is re-observed before it is kept (`w9eb-reobserve`)

A case whose stubs restate one of lean's handles as a literal is run under lean's runner model on the candidate before
it is kept. The handles are a stand-in (`c.standIn`), an input handle, a receiver's handle, or a handle the world made
(the `input`, `receiver` and `answered-handle` surfaces of `stubsOf`). That run is the same `runTests` call as the
self-check, on a text of the cases being checked.

- **Which cases.** Only the cases the selection keeps (`selectCases`): first by the statements, before the mutants run;
  then, once they have run, the killers and the distinct errors too. A dropped case leaves `usable` and the selection
  is made again. When a killer is dropped, the mutants run again on the cases left, so the mutant counts never credit a
  case the test does not hold.
- **The cost.** The selection's cases run together first: one run in the common case, where every outcome holds. When
  that run fails, each case runs alone, within `REOBSERVE_MS` (20 s of CPU). A case past the bound stays, unverified,
  and the self-check stays the last guard.
- **The reason.** A dropped case is counted as `standInOutcome` ("a call admitted only through a stand-in whose outcome
  the test's literal input does not give") or `handleOutcome`. The record's `reobserved` names the first difference: on
  lean's handle the call threw or returned X, and on the test's literal input it did Y. When X is a seeded fault, it
  also says "(lean's seeded fault at <path>, met past the handle)".
- **Each run its own file.** The loader keeps what it read under a path, so every self-check run gets its own virtual
  file name.

Under `LEAN_BREAK=w9eb-reobserve` no case is re-observed, as before. Pairs: `new_unit_test_handle_outcome` (label
proposed, countItems refused with its reason, sizeOf a seeded fault restated by the stub's own throw) and
`new_unit_test_stand_in_outcome`.

## Rule 2: a throw matcher's class reads as an error of that class (`w9eb-throw-class`)

`exec/new-tests.mjs` `expectedShown`: in a failure message, `toThrow(C)` and the two `assert.throws(fn, C)` forms print
the class as `an error of class C`. Under `LEAN_BREAK=w9eb-throw-class` they print `{"$fn":"host:C"}`,
as before. Pair: `runner_throw_class`.

## Measured

gemini-cli#27631~h3: `getRelativePath` and `getScriptKind` now get tests (3 and 2 cases) that pass the self-check.
`collectImportedHelperAliases` loses its handle cases and is refused at the bar (2 of 8 statements). react#36253~h1's
planted constructor is refused with a stand-in's outcome named. The rows are in final.md.

## Open

- **Restating a handle's iteration and length.** The fake yields `listSize` elements and answers `length` with no
  recorded read (`fake.mjs` get trap). A literal with an array would let these cases stand rather than be dropped:
  countItems, collectImportedHelperAliases, and w9dv's NaN self-check. That needs an element-indexed path in
  `inputsOf`, which refuses a member read by index today.
- **A stand-in's callability.** A host function that type-checks its argument, as `Event` does, reads lean's handle
  as a function. This rule drops such a case. A stand-in that is not callable where the declared type is an object
  would keep it.
