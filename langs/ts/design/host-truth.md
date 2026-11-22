# The true host values, and the note of a changed one (lane m-hard-survivors-host-truth)

**Why.** dae36b719d holds the host state at each guarded call's start and puts it back at its end. A leak made OUTSIDE
both guards (the module load runs the program's top level with no guard, exec/run.mjs `wrapper.call`; any other phase
before the draws) is read by the next call's hold as "the value at the start" and kept. three.js#34379 in company (two
runs, both sides alike from the first input, no draw cut by a clock) points there; the records do not name the phase.

**The true values.** exec/host-state.mjs reads the table's values once, when it loads. Every module that opens a window
imports it (fake.mjs, transitions.mjs, new-unit.mjs), so ESM evaluates it before their bodies, before any window can
open; tests/host-windows.mjs fails if a module named by the table does not import it.

**What a guard does.** At its start, a held value other than the true one is noted, and set back to the true value only
when it is one of lean's own windows' values: fake.mjs callerFile's frames hook and transitions.mjs's sites hook, told
apart by the function's identity (each module registers its hook with `ownValue`); the limits 40 and 10 and the env
value '1' by value. At its end, a value the call left changed is set back to the true one when it is lean's own (a
window a stop left open) and kept when it is not.

**Why not every changed value.** The unit's context hands the program the HOST's Error (exec/run.mjs: `Error:
programConstructor(Error)`, a proxy with no set trap), so a program can set the host's `Error.prepareStackTrace` in its own
call and read it in the next. That setting is the program's and is kept; dae36b719d's end-of-call restore undid it
(tests/host-truth.mjs `program`, red under `LEAN_BREAK=host-truth`).

**The note.** `hostNotes` on the row, beside clockCuts, from lane B's bound: `[{ state, stage, value: 'lean' | 'other',
window?, count }]`, the stage the worker's step names (run.mjs `step`, the name of a stop's "killed at <phase>"), or
'module evaluation' for evaluateBounded. No verdict changes. The checker keeps a row key only if it is in its ROW_KEYS
(harness instruments_lean.py): `hostNotes` must be added there to reach the stored records.

**Limits.** The note is lane B's pair path only (runPairOnce); a new unit's run (runNew) carries none. An owner by value
(40, 10, '1') could be a program's equal value: it is set back as lean's.

**Switch.** `LEAN_BREAK=host-truth`: no true value, no note, the start value put back, as dae36b719d.
