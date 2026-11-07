# hs-other: a timer loop's next turn stays pending past the budget

Lane hs-other, on lane/w9fg at 74ffdd318e.

## The gap

Lane B's virtual clock (`exec/run.mjs runTimers`) fires every armed timer after the call, in due order. A timer that
arms another runs it too, up to 50 fires, and then the input ends in a budget (`more than 50 timers fired`: ASK). An
interval is different: it fires once per run and its next turn stays pending.

A poll is a `setTimeout` whose own callback arms it again, often in a `finally`. The clock fired it until the budget ran
out, so every input that started one ended in an ASK, on both sides. In the real world a poll is an interval kept by
hand. It never ends, and no observer waits for it to.

Census (the hard set on int11, Checkmate#3979~h2 `buildWorker`, check_one on 74ffdd318e): the unit builds a buffer
service whose `scheduleNextFlush` re-arms in its `finally` (`bufferService.ts:73`), and one DB queue loop per job type
whose `tick` re-arms at its end (`worker.db-queue.ts:164`). Both are armed by the unit's own run, not at load, so
`dropLoadTimers` does not apply. Lane B: `input 2: parent budget: more than 50 timers fired`. That was input 5 once the
buffer's loop alone was handled, and every input ended so.

## The rule

A timer armed while a timer of the same arming is firing (`fake.mjs arm`, `sameTimer`) is a **loop's next turn**
(`entry.turn`). "The same arming" means the same statement armed both (the site lean marks), or, when no site is
marked, the same callback text. Below the budget a turn fires as before, so a finite retry chain is observed whole. Past
the budget, a turn is not fired. It stays queued and pending, as an interval's next turn does (`fired = 1`, reset at the
run's end). The other timers fire on, and the limit counts them alone (`own`). A run with no loop counts exactly as before,
and a chain of timers that is no loop's turns still ends in the budget at its 51st fire.

The rule reads a run (which timer armed which), never a file or a name.

## The pair

`tests/pairs/timer_loop_turn`: a service whose constructor starts a flush that re-arms in its `finally`, and a unit
whose `catch` warns. The candidate drops the warn.

| tree | lane B `start` |
|---|---|
| 74ffdd318e (base) | ASK (parent budget: more than 50 timers fired) |
| with the rule | WITNESS |
| `LEAN_BREAK=hs-other-timer-loop` | ASK |

## Measured

check_one (`measure/one.py`, the instance's PR-head checkout, no install) on Checkmate#3979~h2: before, `ASK` (lane B
`input 2: parent budget: more than 50 timers fired`). After, `WITNESS` (lane B, input 5, a drive of the handed
callback). The hour numbers are in `/root/lanes/hs-other/final.md`.
