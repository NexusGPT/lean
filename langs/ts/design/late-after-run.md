# An error that escapes after a unit's run is that unit's (lane r3-late, 2026-11-16)

## What was missing

`run.mjs lateHook` kept an unhandled rejection or uncaught exception as a late-error record while a unit run was in
flight. Outside a run, it wrote `lean: unhandled rejection outside a unit run: ...` and exited 1.

The lane B worker and the new-unit child each host one unit. A dangling promise of the unit's own code, or of lean's
code around it, that rejects after the run ends but before the result is sent therefore killed the side. The row then
read "the lane B worker exited (code 1) before a verdict" or "candidate runner exited 1", and the unit's verdict was lost.
Stored tails of both halves of the 447 pull requests hold three such messages, each in 1 or 2 pull requests: `Request`
(n8n), `RangeError: Invalid string length` (gemini-cli) and `shnz` (n8n). They were written by an older lean,
c2bdde07bc.

## The rule

A process that has ended a unit run keeps an error that escapes afterwards as that unit's late error
(`takeAfterRunErrors`), and goes on. The worker and the new-unit child let one turn of the event loop pass after the
run, so such errors surface, and put them in the result as `bound.lateAfterRun`. The unit keeps its verdict.

A process that ran no unit (an importer, a command's own load) exits 1 as before. That is lean's own failure before any
unit, and tests/no-silent-exit-importers.mjs holds it.

## Switch and test

`LEAN_BREAK=late-after-run`: the process exits 1, as before.

Test: `tests/late-after-run.mjs`, using `LEAN_WORKER_CRASH_TEST=late-rejection`. The new-unit child now makes the same
late rejection the worker makes. On a pair the result is WITNESS, and on a new unit its record; each names the rejection.
Under `--break` both are harness stops.

## On the row

pr.mjs puts the error on the unit's row (`late: { after: 'run', errors, effect }`), and the summary's note shows it. Such
an error fired after the run's last observation, so it changed nothing the run observed, and the row says so.

An error that escapes during a run is a different case: it was already a `late-error` record of the run's trace (w9bb). It
may have fired before the run's last read. It is unchanged here, and the row does not claim either way for it.

## What it changes

`tests/worker-last-words.mjs` (m-tail-proof's) uses this late rejection as its way to crash a worker, and turns red: the
worker no longer crashes. Its rule (a worker that dies leaves its last words in the row) still holds for a real crash.
The lead decided (2026-11-16) to give that test a real death as its crash vehicle: `LEAN_WORKER_CRASH_TEST=rejection-before-run`
is a rejection before the worker has run any unit. That is lean's own failure, which no rule keeps. The test's rule and
its expected words are unchanged. The vehicle keeps the old error text ("a rejection after the run"), as the words are
the test's.

## Between units (lane r3-ledger-late, 2026-11-16)

On a fresh, unseen pull request, lean 6ab6e349e4 ended 55 rows as failed:crash. The first line of its stderr was "lean:
unhandled rejection outside a unit run: TypeError: Cannot set properties of undefined (setting 'value')". The 447's stored
tails hold no such line.

That shape is pr.mjs's ledger worker dying. The ledger worker holds a pull request's unit tasks and runs no unit in
process: lane B runs in its own worker. So any rejection that escapes there outside a unit run exited it 1, and the
supervisor wrote every row not yet saved as failed:crash.

The rule: in the ledger worker (`hostTasks.on`), such an error is kept and the worker goes on. The next row it saves
carries it in `taskLate`, with its verdict kept, and the summary's note shows it. The row says that lean cannot tell
which unit's work the error came from, nor whether it changed what a run observed.

Switch: `LEAN_BREAK=ledger-late`, which exits 1 as before. Test: `tests/ledger-late.mjs`. With
`LEAN_WORKER_CRASH_TEST=ledger-rejection`, that TypeError is rejected after the first row is saved. With the rule, both
rows are WITNESS and one of them names the error. Under `--break`, the second row is failed:crash.
