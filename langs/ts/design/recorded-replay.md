# Recorded calls replayed: new units, callers and receivers (lane r3-replay, 2026-11-16)

Code: `exec/recorded.mjs` (the reader), `exec/observed.mjs` (revive and fillReceiver take `ids`), `exec/new-unit.mjs`
(recordedFnCall, recordedCases, recordedMemberCall, shownShared; runNewInner, callerCases, memberCases), `exec/new-test.mjs`
(receiverLine, kind `recorded`), `exec/run.mjs` (observePhase reads the file), `check.mjs` (`--recorded`). Suite:
`tests/recorded-replay.mjs` (with `--break`), fixtures under `tests/fixtures/recorded-replay`.

## The issue

The pair path takes the calls the repository's tests make of a unit as inputs (design/w9cz-inputs-from-observation.md).
Three places did not:

1. A new unit (no parent) drew its inputs from its declared types alone. Its written test's cases were draws; a statement
   only a real value reaches was never a case.
2. A unit no test can call (not exported) was reached through its exported callers on drawn inputs only.
3. A recorded call carried its receiver's own fields at the call (a snapshot). A private field (`#x`), a closure, an
   internal slot and an object two calls share (a map keyed by the argument) are not in a snapshot.

No reader took a recorded-calls file from the checker either: `opts.recorded` was read and never set.

## The mechanism

One form, one reader, every place that draws a unit's calls.

- **The form** is observed.mjs capture, one call per entry: `unit`, `file`, `args`, `this`, `construct`, `outcome`,
  `test`, `testFile`, and three fields for order and identity:
  - `seq` is the call's place in its test;
  - `receiver` is an id of the object the call was made on (a construction names the object it made);
  - `parent` is the seq of the recorded call it was made inside.
  A captured object may carry `$id`, the same for one object over the calls of one test.
- **The format, settled with m-hard-survivors (2026-11-16).** It is `lean-recorded-calls/v1`, one file per run, both
  sides merged. Lean owns the format and the replay; the recorder owns the production.
  - `seq` is given at call entry and counted per test, so a parent comes before its nested calls.
  - `parent` is the seq of the enclosing recorded call, or null.
  - `receiver` is the `$id` of the object the call was made on; for a construction, the object made.
  - `side` is the run the call came from (`parent` or `candidate`). The reader takes one side's calls: the candidate's
    where there are any. Seqs and ids count per side.
  - Every object captured by value carries `$id`, the same for one object across the calls of one test. Arrays carry none.
  - A cycle inside one capture is the bare `{ "$id": k }`: revive keeps an object before its children, so it returns that
    object.
  - For a member unit, the recorder records its class's constructor and every method under their own unit names, with the
    same receiver ids.
- **The reader** (`recordedOf`) gives the unit's calls in its module, top-level first and deduplicated. Each call carries
  `before`: the calls its receiver took earlier in the same test, at the top level, in order, without the calls it was
  made inside (`sequenceOf`).
- **New units.** The unit's recorded calls are cases, put before the draws' cases. They are run after the draws, in
  environments of their own index (RECORDED_INDEX), so the draws, their seeds and their clock are unchanged.
- **A unit no test can call.** callerCases runs the exported caller's recorded calls with the unit's probes. A case's
  reach is the unit's statements, and the test calls the caller.
- **Receivers.** memberCases runs a method's recorded calls first. When the construction is recorded, the receiver is
  built by it and takes its earlier calls in order. Otherwise the receiver is an object of the prototype that holds the
  recorded fields. The written test states the same thing: `const self = new C(...); self.a(...);`.
- **Identity.** One object per `$id` is revived across the receiver's state, its earlier calls and the call. An object
  printed twice is one binding of the test (`const s100 = ...`).
- **The pair path.** observePhase reads the file's calls of the unit in place of its own observation
  (`bound.observed.recorded`). A caller's row (pr.mjs) runs both versions of the caller on them, and the callee's lines
  are its targets. For a method whose construction is recorded, each side's own class builds the receiver, and the
  receiver takes its earlier calls in order (run.mjs recordedReceiver). The unit is then called on that receiver in
  place of pickUnit's proxy.

- **Lean's own observation, for new units (opt-in since 2026-11-16, `LEAN_NEW_UNIT_OBSERVE=1`).** On six real new units
  it recorded 0 calls. The tests that ran never loaded the unit's real module: a faked workspace package, a test that
  starts a real binary, a runner condition. It cost a quarter of the unit's seconds, so it is off by default. It may come
  back inside the second attempt, which loads real code.
  Before that change: With no recorded call of the unit in the file, a new unit runs lean's own
  observation of the tests that reach its module (observed.mjs observeCalls), as the pair path's late phase does. It runs
  in a quarter of the unit's seconds, and its calls are read as recorded ones. The child hands observeCalls its loader and
  runTests: there the entry's module cycle is still evaluating, and a dynamic import of one of its modules waits for ever.

## Promises and their checks (tests/recorded-replay.mjs)

| Promise | Check | Break |
|---|---|---|
| A new unit's recorded call is a case | headers: 12 of 12 statements (7 without) | recorded-replay |
| An unexported unit is reached through its caller's recorded call, with no export edit | through: via contentLengthOf | recorded-replay |
| A receiver's state comes from its recorded construction and its earlier calls | buffer: 13 of 14 (2 without) | recorded-sequence, recorded-replay |
| One object per `$id`, bound once in the test | entries: the delete reached, the test passes | recorded-identity, recorded-replay |
| With no file, lean's own observation of the module's test gives the case | observed: 12 of 12 | recorded-observe, recorded-replay |
| Both versions build the receiver from its recorded construction and its earlier calls | pair-buffer: WITNESS on input 30 (PASS-bounded without) | recorded-sequence, recorded-replay |
| Both versions run the caller on its recorded call | pair: WITNESS on input 30 (PASS-bounded without) | recorded-replay, recorded-calls |
| A file with none of the unit's calls changes nothing | additive | none |

## Limits

- A recorded case is no start of the writer's reach search.
- The writer prints a typed array (Uint8Array) as a plain object (fake.mjs render). The fixtures hold bytes as
  `number[]`.
