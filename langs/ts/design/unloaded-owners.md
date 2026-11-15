# unloaded-owners: the writer's resumed walk sets aside the files no load of the unit evaluates (lane q-bindings)

## What was missing
A new unit's reach (new-unit.mjs unitWalk) is read in two stretches: the draws' walk (bounded, shared with lane B's
reading of the unit) and, when that stops with every entry answered, the writer's resume (new-test.mjs loadsOf
resumeReach, REACH_RESUME_MS = 20 s of CPU). On an n8n controller or service the checker follows every constructor
parameter type (an injected service) into the service's methods, their repositories, typeorm, the agents runtime: n8n#42320
CliWorkflowPublisher.publish's resume read 14,422 owners in 1,095 files and stopped at its bound (23.7 s), so the reach
was "not read whole" and every case was refused, the entry shown the first package binding (`EXECUTE_WORKFLOW_TRIGGER_NODE_TYPE`
is read without a trap). The unit's load linked one file, the controller itself: none of those files was evaluated, so no
function of theirs existed in any case's run (design/unloaded-bodies.md), and what the walk read there decided nothing.
The walk's own notion of a file linked at the call (`loadedAtCall`) was no help: it takes in a dynamic import found
anywhere, also in a function of a file no load evaluates, which never runs.

## The count
Of the files read by hand whose shown stop is a package binding without a closer, or "the reach not read whole": n8n#42320
cli-workflow-publisher.ts (6 units), n8n#41862 folder.controller.ts and credentials.service.ee.ts, n8n#42036
assistant-workspace-source.ts (stored row) all stop on the resume's bound (debug: loadsOf's resume branch).

## The rule
In the resumed walk only (`lifted`), an owner of a file the load's graph does not hold (outsideLoad) is set aside, not
read: `deferred`, per file, kept on the load (read after the resume, joined for a member). In loadsOf, a case whose loader
evaluated a deferred file (`ranFunctions.linked`, design/unloaded-bodies.md: a dynamic import at the call), or a case with
no such record (a case through a caller), has the walk read the deferred owners on (`readDeferred`, once per unit, under
the writer's REACH_RESUME_MS bound) and is judged on the reach so read, or refused as not read whole, as before. The
draws' walk is unchanged, so lane B reads the same reach as before.
A first form kept reading the files a dynamic import of an evaluated file could link (statically): on n8n#42302's service
(51 files loaded) that took in 2,689 files and the resume still stopped at its bound; the per-case record decides instead.

## Limits
- The draws' first stretch still reads such files (it is lane B's walk); only the writer's resume skips them.
- A package binding read only in a deferred file is not stubbed at load (it is never read in a case); the proposed test is
  proved under lean's runner model, where that package is lean's fake as before.
- A computed dynamic import (`import(name)`) stays its own entry (ranOnly), as before; it links nothing the walk can name.
- A unit whose cases carry no loader record (cases through a caller: n8n#42302 withDraftValues through connect) reads the
  deferred owners for the first such case: no gain there, the cost as before.

- Cost: a unit the bound used to refuse early now runs the writer's later stages (search, re-observation). Mostly the
  unit gets cheaper (the 20 s resume is gone), but n8n#42425 CredentialsService.updateDescription went 97.3 -> 138.2 s of
  CPU (past a unit's 120 s), and its proposed test reaches the world under the runner model (world 2 of 2): the piece
  stays open at more cost. n8n#41862 previewTransfer: 65.4 -> 78.9 s, next stop.

## Switch
`LEAN_BREAK=unloaded-owners`: every owner is read, as before. Test: `node tests/unloaded-owners.mjs` (fixture
tests/fixtures/unloaded-owners: HostsController.check's test stubs route-kit only, not tag-kit, which only the service's
helper reads; HostsController.late, whose own body imports the helper dynamically, keeps it read and stubbed, on and off),
`--break`: the tag-kit check fails.

## Measured by hand (check.mjs --n 30 --seed 1; before = LEAN_BREAK=unloaded-bodies,joined-places,unloaded-owners)
See the table in final.md of lane q-bindings; n8n#42320 publish: refused -> proposed test 4/4 pass, 4/4 statements, 9/9
mutants; resume 23.7 s -> 26 ms; unit CPU 49.6 -> 22.3 s. n8n#41862 ProjectController.transferFolderPreview: refused ->
3/3 pass (3 of 4 statements), CPU 68.0 -> 43.1 s; EnterpriseCredentialsService.previewTransfer: next stop (a handle the
test restates as a literal: `Cannot convert object to primitive value`), CPU 65.4 -> 78.9 s (the later stages now run).
