# quiet-pending: a promise nothing settles is an outcome on the pair path

Switch `LEAN_BREAK=quiet-pending`. Code: exec/run.mjs `observeWindow` (the `Unsettled` catch) and `observeSide` (marks a
pair side `pendingOutcome`). Check: tests/quiet-pending.mjs on tests/fixtures/quiet-pending.

## What was read

A hard-set pair (an untyped stream pipe whose planted change drops the call that runs a shutdown action; trace run
hs147a, 29 Nov). The search passes both symbol-keyed brand tests and reaches the shutdown (`try 40 ... world
arg1[Symbol(kType)] = "..." => returned @1810; skip: parent timeout unsettled: the unit awaits at an unmarked statement a
promise no world call settles ... | candidate timeout unsettled ...`; try 45 the same with `world
arg1[Symbol(kState)].state = "writable"`). Every try that reaches it reads `skip`: `statusOf` makes a try `skip` when a
side's observation is a harness stop, and an Unsettled stop (onClock: nothing armed, nothing moved for IDLE_TURNS turns
and IDLE_MS of the wall, scaled by load) was returned as `{ harness: 'timeout' }`. A skipped input is never compared and
its reach never counts, so the row reads "the condition at line 1628 (`dest[kState].state === 'writable' &&`) never took
its false branch". The search had a place for the computed-key state; what it lacked was a reading of the inputs that
reach the code: the planted removal shows only as a promise that never settles, or as the effects the removed call
would have made before the run went quiet.

## The rule

On the pair path (a side `observeSide` observes) an Unsettled stop is the outcome `{ pending: 'never settled' }`, and the
observation goes on as for any outcome: the trace, the heap, the module and the drives up to that point. So a side whose
promise settles and a side whose promise never does differ at the outcome, and two sides that never settle are compared
by what each did. A wall timeout (the await bound, a call bound, a world refusal) stays a skipped input, as before. The
written-test path (new-unit observations, no pair side) is unchanged.

A quiet stop is evidence of a difference, never of sameness (`quietPair` in `observePair`): when the two observations
of an input are equal and a side stopped quietly, each such side reads as its harness stop again (kept on the
observation as `quietStop`), so the input is skipped and the never-settled words of the row stay as before. The first
form of the rule (commit b5ed9401c7) read such an input as equal: tests/w9ab-world-calls.mjs `world-clock` (one file on
both sides, a promise nothing settles) turned from ASK "every input timed out (2 of 2); first: unsettled: ..." to
PASS-bounded; the narrowed form reads the ASK again.

Why it is sound: the Unsettled stop is the run's own proof that the unit's promise waits on nothing lean answers
(nothing armed, no trace, pending or timer change for IDLE_TURNS turns and the wall allowance). Both sides are observed
under the same proof; a witness is replayed as every witness is.

## Measured (`--n 30 --seed 1`)

- tests/fixtures/quiet-pending parent.js / candidate.js: rule on WITNESS (witness outcome parent threw, candidate
  `pending`; a second on the trace at hunk 0); LEAN_BREAK=quiet-pending PASS-bounded "no input completes line 28
  (`run();`): the condition at line 24 ... never took its false branch (parent)".
- waits-parent.js / waits-candidate.js: rule on WITNESS, try 104 `differs: trace@35` with both sides `pending`;
  LEAN_BREAK=quiet-pending PASS-bounded, the same never-taken words.
- waits-parent.js / waits-same.js (an inert change): PASS-bounded with the rule.
- steps-parent.js / steps-candidate.js (`relayInto`: two stop steps, the sink's stop waits forever): base PASS-bounded
  "no input completes line 41 (`run();`): the condition at line 37 ... never took its false branch (parent)", 267 tries;
  rule on WITNESS in 118 tries, try 118 `differs: trace@49`, the parent's read `get arg1[Symbol(kSlot)].phase` of a stop
  step: a read alone, with no settle on either side, parts the two.
- tests/w9ab-world-calls.mjs `world-clock`: base 36513e755b PASS (ASK words), first form FAIL (PASS-bounded), narrowed
  form PASS. Its `await-units` check is red on the base too (NEW, "refused 0 of 12"), not this rule's.
