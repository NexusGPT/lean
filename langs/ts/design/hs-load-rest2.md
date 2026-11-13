# A unit that loads, is driven and ends inside its bound (lane hs-load-rest2)

The census, the commands and every number are in `/root/lanes/hs-load-rest2/final.md`.

## Rule E: the unit's session keeps no environment of the run (exec/record.mjs)

`beginUnitRecord` opens a session for the unit; `captureEnvironment` (every environment lane B mounts: each draw's two
sides, each search candidate's two sides and its replay) pushed the Environment itself into the session, and
`finishUnitRecord` read, at the unit's end, its seed and its capture's events, imports and claimed flag
(`auxiliaryEnvironments`). The Environment holds its vm context, the platform globals the environment's kind installs,
its fakes and their caches: held by the session, none of them could be collected before the unit ended.

Measured on three.js#35082 `WebGLTextureUtils.updateTexture` (pr.mjs as the bench calls it): lane B's draws keep the
worker's heap at 160 to 350 MB; the search then grows it by about 0.8 MB per observation (326 MB to 3.9 GB over about
4600 steps), and under the bench's `LEAN_WORKER_HEAP_MB=6144` (bench/hour.py's default) the worker aborts in V8
(`Ineffective mark-compacts near heap limit`): ASK `harness: the lane B worker exited (SIGABRT) before a verdict;
pending: search (input 12)`, where a run that does not abort finds the WITNESS at search input 20. A heap snapshot at
500 MB held 281 live Environments, every one reached through `currentUnit.environments`.

The session now keeps, per captured environment, a record of exactly what finishUnitRecord reads (`seed`, the capture's
`events` and `imports`, `claimed`, which witnessRecord sets on both); the environment goes when the run drops it. The
record's output is the same (`auxiliaryEnvironments` built from the same values in the same order). With the rule the
same unit's heap stays a sawtooth under 1.5 GB and the search runs about three times as many steps in the same time
(less collection work). LEAN_BREAK=hs-unit-envs-held: the environment held, as before.

**Proof obligation.** None of a verdict's: the rule changes what stays reachable, not what any run computes or records.
`exec/record.test.mjs` "the unit session keeps no environment": three captured environments a run drops are collected
before the unit ends (under the break: 3 alive), and the unit record's `auxiliaryEnvironments` is the same JSON with and
without the break.

## Rule R: a result the worker's channel cannot carry goes in the form its readers read (exec/reply.mjs, exec/worker.mjs)

The lane B worker sends its result to the process that holds the bound as one JSON message (`fork(..., { serialization:
'json' })`); V8's longest string is about 512 MB. gemini-cli#27234's `describe('readPathFromWorkspace')#1` reached a
WITNESS with 8 witnesses of 89 MB each (each witness's record 45 MB, its two observations 22 MB each): `process.send`
threw `RangeError: Invalid string length`, the throw left the message handler as an unhandled rejection, run.mjs's late
hook (an error outside a unit run) exited 1, and the unit was ASK `harness: the lane B worker exited (code 1) before a
verdict` (cand-base and cov-w9g59 alike; by hand on 52f1e52514 too).

Its readers read of a witness past the first only its form: check.mjs's certificate (input, args, where, through) and
pr.mjs's rows (siteWitnesses: input, args, where, through, patch); the first witness is read whole (the row's `witness`,
its record). So a result the channel cannot carry is sent with the witnesses past the first in that form, the first
whole, and `bound.reply` says so; a result that still cannot be carried is ASK naming the channel's bound, never a
crash. A result the channel carries is sent as it is (no run that ended before changes). LEAN_BREAK=hs-reply-bound.

**Proof obligation.** None of a verdict's: the verdict, the first witness and every witness's site are sent as computed.
`exec/reply.test.mjs` (a channel with a small limit): carried whole when it fits; past it, the first witness whole and
the rest in their form, the bound's note; past that, ASK. Under the break the send throws (the test fails). By hand,
gemini-cli#27234 pathReader.test.ts (bench1.sh, `runs/bgem-dev`): WITNESS, 8 witnesses in the row, `bound.reply` set.

## Rule D: past the bound of the work lane B waits on, the world answers nothing (exec/fake.mjs, exec/run.mjs)

A call of the unit runs under the vm timeout of its `runInContext` (guardedCall); the promise it returns is awaited under
a timer (withTimeout). The continuations after an await run from the host's microtask queue, outside every vm timeout, and
a synchronous loop there blocks the event loop, so the timer never fires: only the unit's CPU bound, which kills the
worker, ended it, and every input of the unit was lost (ASK spin-bound). Checkmate#3398 `initializeServices`: lane B
input 5's candidate side reached `SuperSimpleQueueHelper.isInMaintenanceWindow`, whose `reduce` callback advances a
window's start by `window.repeat` until it passes now; a window drawn far in the past with a small interval turns
~10^11 times (the V8 tick log of the worker: 90 % of the ticks under that callback, in the recorder's fake reads).

withTimeout now also sets the deadline of the work it waits on (`worldDeadline.at`, nested deadlines restored); past it
a read of a fake, a coercion of one (`primitive`) or a request (`record`) throws the call's timeout (`__timeout__`), and
the environment marks that it refused (`worldRefused`). observeWindow reads a refused observation as a timed-out input,
whatever the unit made of the throw (a caught throw never reaches a comparison), so the input is skipped as any
timed-out input is and the other inputs are compared. A loop that never touches the world is still bounded by the CPU
bound alone. LEAN_BREAK=hs-world-deadline.

**Proof obligation.** None of a verdict's beyond the timeout rule lane B already has (a timed-out input proves nothing and
is skipped; a one-sided timeout is named): the deadline is the timer's own (`wallAllowance(ms)` from the await's start),
and an observation that met it is never compared. Pair `world_deadline_loop`: WITNESS with 3 inputs skipped (`bound.skipped`,
"last world call: get arg0.find()#1[0].repeat"); under the break ASK spin-bound at lane B input 0 (131 s).
