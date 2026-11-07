# A timer lean's clock fired, fired by the runner's fake timers (lane hs-writer-timers)

Lane hs-writer-timers, on 0b93b7e298 (lane/w9ft stacked).

## The gap

lean's virtual clock fires the timers a call arms (fake.mjs `arm`, run.mjs `onClock` and `runTimers`). It fires them in due
order, ties in arm order. Some fire while the unit awaits and nothing else moves (a sleep, a retry's back-off). The rest
fire after the call settled, before the receiver's fields are read. A cleared timer never fires. An interval fires once
per round and stays armed. `AbortSignal.timeout(ms)` is on the same clock (fakes/web/abort.mjs). The trace holds each
firing as `fire setTimeout [instant]`, with the callback's requests after it. A timer still armed at the end is in the
observation's `pending`.

The writer (new-test.mjs `worldOf`) refused both. A firing was `fire setTimeout: a request no stub answers by itself`, and
an armed timer was `the call armed setTimeout, which a stub does not fire`. So a new unit that arms a timer got no test.

Census (craft 1). These are the `new:coverage` / `new:world` records of `hard-all-w9ez-9855e8103f-da08ee907c3f-1` and
`s75-int13-a3ee8d7246-da08ee907c3f-1` whose refusal names a timer request. The census script is
`/root/lanes/hs-writer-timers/measure/scripts/census.py`. The hard run has 3 units, all of one id, n8n#41805~h1:
`N8nSandboxServiceSandbox.recover`, `.isRemoteGone` and `isNotFound` (through `withClient`). The runner is vitest. The
easy run has none. The timer there is `AbortSignal.timeout(this.timeout)`, raced in `raceWithAbort`, whose listener is
removed when the race settles.

## The rule

1. **The case's timeline** (new-unit.mjs `timersOf`). new-unit.mjs wraps run.mjs `observe`, so each observation records
   the timer clock's instant when it began. A case whose trace holds a firing, or whose clock still holds an armed timer,
   gets `world.timers`. That is `{ from, pending: [{ kind, at, interval?, turn? }] }`: the timers left armed, each at its
   instant on the call's own time line. The trace itself is unchanged, so lane B and the pairs' comparisons are unchanged.
2. **The judgement** (new-test.mjs `timerPlan`, in `worldOf` before the trace loop). A firing of `setTimeout`,
   `setInterval` or `setImmediate`, and a timer left armed, are the test's when all of these hold:
   - the dialect is vitest or jest;
   - no drive of a handed-out function follows;
   - the unit imports no `node:timers` (the runners' fake timers replace the globals only);
   - the clock is read only as `Date.now`;
   - no timer left armed is due by the instant of lean's last firing.

   The last condition is what makes the runner fire exactly what lean fired. Advancing the fake clock fires every timer
   due by then: an interval's next turn, or a loop's turn that lean kept armed past its budget (lane hs-other), would fire
   in the test and did not in lean. Every other case is refused, and the reason names what is missing:
   - a frame, an idle callback or `timers/promises` (`fire requestAnimationFrame: a timer the runner's fake timers do not
     fire as lean's clock does`);
   - node:test and mocha;
   - a drive;
   - an early armed timer.

   The callback's requests, after the firing on the trace, are restated as every request is. A request no stub answers
   refuses the case and is named.
3. **The test** (`stubsOf` `fakeTimerLines`, `testText`). Before anything the case builds, the test fakes the timer
   functions: `vi.useFakeTimers({ toFake: [the six timer functions] })`, or jest's `doNotFake` of the rest. Date is left to
   the clock surface: lean's clock reads are a seeded stream of their own, so `Date.now` is spied with lean's answers.
   The test also spies `AbortSignal.timeout` onto the faked `setTimeout`, as lean's fake has it. Then the test:
   - asserts the outcome as lean holds it. That is the value as the call returned it, or as its promise settled; the value
     crosses the sandbox's realm then. The promise's assertion is made before the clock moves and awaited after;
   - advances the fake clock to the instant of lean's last firing (`await vi.advanceTimersByTimeAsync(ms)`);
   - asserts the receiver's fields and the requests, which lean reads after the timers.

   A timer never fired in lean is never fired in the test, because the clock stops at lean's last firing and
   `useRealTimers` drops it.
4. **The runner model** (new-tests.mjs `makeMocks`). The model of lean's own tests learns the runners' fake timers:
   - `toFake` / `doNotFake`, as described above;
   - a queue fired in due order, intervals re-armed;
   - `advanceTimersByTime(Async)`. The async form yields a host turn before and between firings, as @sinonjs/fake-timers
     does;
   - `runAllTimers(Async)`, `clearAllTimers`, `getTimerCount`, and Node's Timeout handle members.

   `AbortSignal` in the sandbox becomes settable (`settableStatics`), so the test's spy of `timeout` replaces lean's for
   the unit too.

The rule reads a run (what lean's clock fired and left armed) and the dialect, never a name. LEAN_BREAK=hs-writer-timers
restores the refusals and the Date-only model.

## The pair

`tests/pairs/new_unit_test_writer_timers` (candidate-only, vitest). `settleAfter` resolves its promise in a `setTimeout`
callback. `schedule` arms a timeout that pushes onto the log it returns, and clears it on a flag.

| tree | settleAfter | schedule |
|---|---|---|
| 0b93b7e298 (base) | no test (every case refused: `fire setTimeout`) | no test (5 of 6 statements: the callback's line missed) |
| with the rule | test, 3 of 3 statements, 5 of 5 mutants killed | test, 6 of 6 statements, 8 of 10 mutants killed |
| `LEAN_BREAK=hs-writer-timers` | no test | no test |

## Measured

By hand: check.mjs through `measure/scripts/one2.py`, on the instance's commit 4432e3f598 with the mutant applied (and
PRSIDE=1 for the PR head file). The unit is n8n#41805~h1 `N8nSandboxServiceSandbox.recover`, 30 cases.

| side | base 0b93b7e298 | with the rule |
|---|---|---|
| mutant | 21 `late-error process`, 9 `fire setTimeout` | 21 `late-error process`, 8 `new SandboxClient: a class of the package constructed`, 1 a firing before the call's clock began |
| PR head | 27 `new SandboxClient` (class constructed), 3 `the call armed setTimeout` | 29 `new SandboxClient`, 1 a firing before the call's clock began |

No timer stops the unit now. What stops it is two shapes that are not timers:

1. The receiver's constructor builds a package class, `new SandboxClient(...)`, which no stub restates (surfaceOf: `a
   class of the package constructed`).
2. On the mutant, the planted swap leaves the recovery promise unawaited, and its rejection escapes the call (`late-error
   process`).

No test is proposed on either side, so line 191 is not reached. The hour.py numbers are in
`/root/lanes/hs-writer-timers/final.md`.
