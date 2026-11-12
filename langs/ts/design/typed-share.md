# The typed reading takes a share of the run's time budget (the lead)

## What was wrong
`typedReading` (typed.mjs) runs before any unit: per project it makes both sides' programs, then for each changed file
whose emit differs one more program per unit (the head with that unit's parent text). It had no bound. On n8n#42224
(70 changed code files of 8 projects, 507 units) it took the whole run: the checker killed pr.mjs at 1,800 CPU seconds,
and again at 5,400, with 507 tasks planned and none started (lead-budget10-u10-507b7f073c-w9g45; the probe
lead-probe-42224: the ledger worker at 11 GB and no child process for the whole run). Every unit of the pull request read
"not reached: the time budget was spent first".

## The rule
The reading is one way to decide a unit (PASS-typed: the compiler erases the change). It may not cost the other ways
their time. pr.mjs hands it `over`: the run's own budget clock (ci/group-clock.mjs, CPU under LEAN_BUDGET_CLOCK=cpu) past
`TYPED_SHARE` (0.25) of `--time-budget`. The clock is asked before each project, before the whole programs, before each
file and before each unit's program. Once past it stays past: the files not yet read get
`{ equal: false, spent: true, reason: TYPED_SPENT }`, the units not yet read get no entry (`unitsCut`), and none of them is
called erased; they go to lanes A and B as a file whose emit differs does. A reading that was cut is not written to the
reading store (the build throws, reading-store.mjs stores nothing), so a later run with time left reads the whole.
A run with no `--time-budget` has no bound, as before.

## What would prove it wrong
- a unit the whole reading calls erased that lane B then reports as a difference (a false WITNESS on a type-only change):
  lane B compares the emitted JavaScript's behaviour, which is the same; the fast loops and the 10 budget pull requests
  are read for it;
- a pull request that finished its typed reading inside the budget before and loses PASS-typed rows now (a share too
  small): counted on the 38 pull requests of the loop;
- one program that alone passes the share by far (the clock is read between programs, never inside one).

## Break
LEAN_BREAK=typed-share: no bound (tests/typed-share.mjs --break turns red).

## Own-text units first (the lead, after lead-loop38-6c48b2ac8a-w9g46)
The first coverage run with the share left 39 rows of three pull requests (n8n#42505 24, n8n#42224 11, n8n#41864 4) with
the reason "the typed reading stopped at its share": units given by their own text (`reverts`: the types, module and
deferred units), which no lane decides. A file's named units were read before them. Now every file's own-text units are
read before any file's named units. LEAN_BREAK=typed-own-units-first: the old order.
