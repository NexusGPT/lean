# hs-state: the later steps of a unit's state

Two shapes of one class, a state an earlier step leaves that a later step reads: a class method's fields read by a
later method (programs.mjs), and a binding of a function's body that one handed-out function writes and another reads
(run.mjs drives).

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

## The same class in handed-out functions: a handler run after the drive that leaves its state

A free function can store handlers that share a binding of its body: react-devtools' `initialize(socket)` and
`connectToDevTools` set `socket.onmessage` (it parses `event.data` and calls every listener) and build a `Bridge` on a
wall whose `listen(fn)` pushes a listener and hands back an unsubscribe that splices it out. Lean drives each function the
window shows once (`exec/run.mjs driveQueue`, DRIVE_CALLS calls in a row), in the order it first saw them, with drawn
arguments. Two gaps:

1. **Order.** The message handler is driven before `listen` fills `listeners` (react#37076: before `onopen` even builds
   the bridge, and before the unsubscribe that the edit changed empties it), and never again, so no message meets the
   state the later drives leave.
2. **Payload.** A drawn `event.data` is a fake or a word of the unit's pool; none is a JSON text, so `JSON.parse` throws
   and the handler returns before its listeners.

The rules:

- **Re-drive a reader after a write** (`hs-state-redrive`; `run.mjs driveQueue`, `capturesOf`, `outerUse`). The outer
  names a driven function reads and writes in its own body (not in a function nested in it, which is a drive of its
  own) are read from its emitted text (`Function.prototype.toString`; the emit's temporaries `(_a = listeners, …
  _a.push(fn))` resolved to the name they hold; lean's `__lean*` names left out). A write is an assignment to the name or
  through it, `delete`, `++`/`--`, or a writing member of a collection (`push`, `splice`, `set`, `delete`, …). After a
  drive that writes a name, each function this window drove earlier that reads the name and writes it nowhere (a
  handler over the listeners, not a `listen`, whose re-drive would hand out more) is driven again at once, on arguments
  of its own (`#<k>.after<w>`), within the window's 64-drive budget.
- **JSON texts** (`hs-state-json-texts`; `run.mjs parsedJsonKeys`, `inputPlan`; `fake.mjs JSON_TEXTS`, `drawn`). A unit
  that hands a value to `JSON.parse` in its body or a nested function meets `'{}'` and `'[]'` among its strings, as a
  URL-parsing unit meets URL strings (spec.mjs `URL_STRINGS`); and the member it parses (`JSON.parse(event.data)`:
  `data`), as a date parser's leaves take its strings (spec.mjs `parsedLeaves`), draws a JSON text one time in five on a
  drawn read (the pool alone gave one in about fifty).

The pair `tests/pairs/hs_state_redrive`: `connect` stores the message handler, an open handler builds the bridge on the
wall (`new Bridge(wall)`), the candidate's unsubscribe keeps index 0 (`index > 0`).

| state | connect |
|---|---|
| base 74ffdd318e, `LEAN_BREAK=hs-state-redrive`, `LEAN_BREAK=hs-state-json-texts` | PASS-bounded |
| with both rules | WITNESS: the message handler driven again after the first unsubscribe calls the kept listener on the candidate only (candidate.ts:20 `fn(message)`) |

one.py:

| id | base | with the rules | which rule it needs |
|---|---|---|---|
| react#37137~h3 | PASS-bounded | WITNESS at standalone.js:252 `fn(data);` (a drive of the message handler) | JSON texts (still WITNESS under `hs-state-redrive`) |
| react#37076~h3 | PASS-bounded | WITNESS at backend.js:316 `fn(data);` (the message handler driven again after an unsubscribe) | both (PASS-bounded under either break) |

Built and dropped: a function a callback hands back to a world call (the fake's call of a callback argument discards its
result) taken as handed out. The first pair needed it, no id did (react registers through `new Bridge(...)`, whose
arguments the fake renders and lean drives), so it is not landed.

## The bench

hour.py `only-hs-state-ac6233278f-da08ee907c3f-1` (hard set, checker 08ee907c3f, lean ac6233278f) against int11
(`hard-all-int11-2f7b2f46fe-da08ee907c3f-1`):

| id | int11 | ac6233278f |
|---|---|---|
| react#37137~h3 | witness/edit-not-a-cause | **hit** (drives at 252, 286; distance 0 from the edit) |
| react#37076~h3 | witness/edit-not-a-cause | **hit** (drives at 161, 183, 283; distance 0) |
| n8n#42125~h3 | no-witness/pass-bounded | no-witness/pass-bounded |
| cline#13974~h1 | no-witness/pass-bounded | no-witness/pass-bounded |

n8n stays: the bench compares the merge base with the mutant, and the pull request adds a constructor parameter
(`unsavedManualExecutionService`), so `runPrograms` ends at its existing bound ("the constructor changed") before any
command; neither the later steps nor the quiet `add` run there. The one.py WITNESS (the instance's commit against the
mutant, one constructor) is the rule's only measure on it. Past that bound the pull request's own hunk in `add`
(`recordStarter`) would diverge at the same command, so the edit would read as no cause without a per-hunk objective in
the programs (design/w9cw-hunk-witnesses.md).
