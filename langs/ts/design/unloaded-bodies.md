# unloaded-bodies: a read inside a function of a file no load of the case evaluated never happened (lane q-bindings)

## What was missing
The unit's reach (new-unit.mjs unitWalk) follows the checker: through a constructor's parameter typed by a class of another
file (`constructor(private readonly skillService: SkillsService)`, a dependency the container injects) into that class's
methods, their helpers' files, and the functions those hold. The import the compiler erases (a name used only as a type)
links nothing at load, so the walk reads files the load's graph never held (lane w9ex `unloaded`: their load-time code is
skipped, their function bodies read, "an instance may be handed in"). In a case, every instance handed in is lean's
handle, so no function of such a file exists in the run unless some load evaluated its module. A read without a trap in
such a body was noted all the same, and one no stub at load answers (node:dns's `lookup` returned as a value by
passthroughEgressFilter.createSecureLookup, packages/@n8n/backend-network/src/ssrf/passthrough-egress-filter.ts:16)
closed the load stubs: "the load stubs are closed by: a package binding `lookup` is read without a trap
(passthrough-egress-filter.ts:16)", and every case of the unit was refused. Rule 7 (lane hs-newunit-world3) answers an
entry in a function the case's loader marked and never entered; a file the loader never evaluated has no marks, so rule 7
kept the stop there.

## The count (files whose every open piece is one cause, b1-a-full even / rs-b-full odd; scripts/sole.py)
"a package or builtin binding is read without a trap": 18 even + 6 odd files. In n8n's, most entries carry their
package's stub (`Query`, `Body`, `PROJECT_ROOT`, `EXECUTE_WORKFLOW_TRIGGER_NODE_TYPE`) and the stop is another entry shown as
the closer; `lookup` of the egress filter is the closer of 5 even files (n8n#41862 credentials.service.ee.ts, #42302
agent-integration-management.service.ts, #42332 skills.controller.ts, #42644 skill-source.controller.ts and
skills.module.ts) and 2 odd files (n8n#42425 credentials.service.ts, #42507 skill-source.controller.ts; old lean rows).

## The rule
The walk records the places (fnOf keys) of its entries that stand in a function of a file the load's graph does not hold
(`unloadedAt`, outsideLoad). The writer's loader records every program file it evaluates in the case's environment, at
load or in any call, a dynamic import included (`env.siteState.linked`, kept on the case as `ranFunctions.linked`). In
new-test.mjs neverRan a place in `unloadedAt` whose file is not in `linked` (and has no marks) is a place no run entered:
the entry closes nothing when every place is so or is rule 7's.

## Limits
- Only places inside function bodies: a read at load-time code (`''`) keeps its stop, as do entries with no record of the
  case's loader (no `linked`: the marks off).
- `linked` holds every file the loader compiled (a test helper it was allowed to load included, marked or not); a file it
  links another way (a JSON module, a package's fake) runs no function of the program's text.
- The proposed test is proved under lean's runner model, not yet run by the repository's vitest on n8n (by hand below).

## Switch
`LEAN_BREAK=unloaded-bodies`: nothing recorded, such an entry closes the load stubs, as before.
Test: `node tests/unloaded-bodies.mjs` (pair new_unit_test_unloaded_bodies green), `--break`: red under unloaded-bodies
and under joined-places. Rows that read the old refusal of a unit whose class is reached by type only now expect a
test (the draws' reason checks kept): tests/new-unit-test.mjs reach-reason (bannerText, refusal expected only under the
switch), pairs new_unit_test_imports (gauge, bannerText) and new_unit_test_alias_trap (whereOf). The 151 new_unit pairs:
13 red on and off alike (pre-existing), these two pairs the only ones that differed, green after the rows.
Overlap: hs-newcode-load-alias-trap (aliasTrap) answers only in files outside the load; unloaded-bodies answers every read
in a function body of such a file the case never evaluated, so alias_trap's statusOf keeps its test under that switch too.

## Measured by hand (check.mjs --n 30 --seed 1, oracle install linked; before = LEAN_BREAK=unloaded-bodies,joined-places)
| unit | before | after | CPU before -> after |
| n8n#42332 SkillsController.listVersions | refused (closer `lookup`) | proposed test, 16 usable, 2/2 pass, 2/2 mutants | 49.0 -> 42.3 s |
| n8n#42332 SkillsController.getVersion | refused (closer `lookup`) | proposed test, 16 usable, 2/2 pass, 1/1 mutant | 51.0 -> 53.3 s |
| n8n#42644 SkillSourceController.checkNow | refused (closer `lookup`) | proposed test, 16 usable, 2/2 pass, 1/1 mutant | 53.3 -> 50.1 s |
| n8n#42644 SkillsModule.systemTasks | refused (closer `lookup`) | next stop: closed calls complete 0 of 2 statements | 41.4 -> 45.1 s |
(42644's lock key missed the install cache; the 42332 install's links were kept.) CPU: no added work beyond a Set per
walk and per loaded file; the differences are run-to-run noise.
