# hs-state: the later steps of a unit's state

## The gap

A class method can leave state that shows only when a later call reads it: a stored deferred whose `.finally` gives
back a slot once a later `finish(id)` settles it, a record keyed by the id it returns that a later lookup names. Lane B's
retained-state programs (`exec/programs.mjs runPrograms`) draw programs of methods on one constructed instance, but
every drawn program ends at the unit: nothing ever runs after it. A drawn string never names the id the unit handed
out either. So a change inside such a handler is reached on no program.

Census on int11 (`hard-all-int11-2f7b2f46fe-da08ee907c3f-1`): n8n#42125~h3 (`capacityReservation.release()` dropped from
the `.finally` of the deferred that `ActiveExecutions.add` stores in `this.activeExecutions[id]`). Its programs ran 12
drawn programs, all ending at `add`, with `finalizeExecution(id)` in the alphabet but never after `add`.

A second gap blocked the same unit: the stage read each command's spec on a program of its own (`specOf` builds a
project program through `common.mjs loadProgram` when it gets none). For `ActiveExecutions`, 21 methods, the specs
took 30.2 s of the stage's 30 s share, so the drawn programs ran only when the clock happened to land under it (the
int11 run: 12 programs; the first run of this lane: 0).

## The rule

`exec/programs.mjs`:

1. **One program for every spec** (`hs-state-one-program`). The stage builds the candidate's program once and hands it
   to every `specOf` (`loaded`). ActiveExecutions: 30.2 s → 1.5 s, the whole unit 110 s → 74 s.
2. **Later steps** (`laterSteps`, `hs-state-later-steps`). After the drawn programs, one program `[unit, reader]` per
   command whose text reads a field the unit writes:
   - the unit's writes: `this.f = …`, `this.f[k] = …`, `this.f.x = …`, `delete this.f[k]`, `this.f++`, and a writing
     member of a collection (`this.f.set(…)`, `push`, `delete`, …), anywhere in its body, nested handlers included;
   - a reader reads `this.f` itself or through a `this.g(…)` it calls (transitively); a field that is a method is no
     state;
   - the reader's first parameter declared `string` or `number` (or a union holding one) takes, on each side, the
     value that side's unit call returned (awaited) when it is of that type (`keyFrom`): the id the unit handed out;
   - the two commands run on a world with no seeded fault (`env.quietFaults`): a later step reads what a completed unit
     left; the drawn programs and the draws keep their faults, so the unit's error paths still run there;
   - two starts (the unit's first two later-step draws) × readers programs of two commands, within the stage's share; a
     reader that cannot run on the instance shows nothing (no ASK). A divergence is shrunk as before; it is the unit's
     (`mine`: every other command's text is the same on both sides).

Syntax and the declared types only; no name of a file, a repository or a unit.

## The pair

`tests/pairs/hs_state_later_steps`: `Runs.start` stores a real deferred whose `.finally` releases the gate; only
`finish(id)` settles it; the candidate drops the release.

| state | Runs.start |
|---|---|
| base (74ffdd318e) / `LEAN_BREAK=hs-state-later-steps` | PASS-bounded |
| with the rule | WITNESS: `[start(…), finish("run-0", 10)]`, the parent's `arg0.release` at parent.ts:23 |

## Measured

one.py (the instance's commit against the mutant, `check.mjs --n 30`) on the four ids of the class:

| id | base 74ffdd318e | with the rule |
|---|---|---|
| n8n#42125~h3 | PASS-bounded (programs 12, none after `add`) | WITNESS (later-step program, shrunk to `[add]`: the trace's `arg3.release` at concurrency-capacity-reservation.ts:33, parent only) |
| cline#13974~h1 | PASS-bounded | not a class unit: unchanged |
| react#37137~h3 | PASS-bounded | not a class unit: unchanged |
| react#37076~h3 | PASS-bounded | not a class unit: unchanged |

On n8n the witness shrinks to `[add]`: the stored deferred comes from `@n8n/utils/promise/deferred-promise`, which lean
fakes, and the world settles a promise it answers within the window. What the drawn programs lacked there was a
completed `add` on a constructed instance (the later step's first try, without quiet faults, threw `fault: arg2.create`
in `add`), which the later step's quiet world gives. The pair's deferred is
a real promise, so there the reader is what shows the change.

The bench numbers (hour.py) are in the lane's final report.
