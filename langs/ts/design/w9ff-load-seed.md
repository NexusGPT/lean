# w9ff: the writer's draws load a unit's module under one seed per unit

Lane w9ff, on lane w9fe's head. The easy set's cline#13857~m2 (`CloudSessionManager.send`): 79 admitted cases (the
constructed receiver 1 of 30, the plain object 30 of 30, and the search's), 4 kept, 75 refused as `loadOther`; the kept
four complete 3 of 72 statements and the planted line (1345, in the `session_expired` throw) stays among the statements
no kept case completed, though a draw reaches it at n 90 (`cl-send-exp4`, the record of lane w9fe).

## The gap

The test writer loads the unit's module once per input, under that input's environment seed (`new Environment(seed *
7919 + i)`). What the load asks the world (a clock read, a random draw, an environment value, a package's member) is
answered from that seed, so each input's load answers differ. A test file sets its load once (`vi.stubEnv`, the
clock, the module stubs: lane w9do), so the writer keeps the cases whose load answers equal the most common ones and
refuses every other case as `loadOther`. In cline's sidecar the module reads the clock and the environment at load, so
every input had its own load and the largest group held four cases.

## The rule

`Environment.writer(seed, i)` (fake.mjs) is the writer's environment: the call draws from input i's seed as before,
the load from the unit's seed alone (`loadSeed = seed * 7919`, read by `drawSeed` while `loading`). Every site of the
writer's draws uses it (runNew's inputs, the own and member searches, the callers' and receivers' draws, the script's
runs, the re-observation). Lane B's draws (run.mjs mountSides) keep their per-input load: a witness may rest on a
load value, and each input is a chance to find one. Under `LEAN_BREAK=w9ff-load-seed` the load draws from the input's
seed, as before. The rule reads the writer's own seeds, never a repository, a file or a unit.

## Pair

| check | before | this lane | under the break |
|---|---|---|---|
| new_unit_test_load_seed `tag` (a word drawn at load, four branches) | one case kept, below the bar | every branch reached, a test | below the bar |

## Measured

cline#13857~m2 by hand (`cl-send-exp5`) and through hour.py (`only1-w9ff`), then the easy set.
