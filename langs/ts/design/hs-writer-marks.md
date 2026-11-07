# hs-writer-marks: the test writer's draws run under lane B's statement marks

## The gap

Lane B compiles every file of the program with run.mjs `compileWithSites`, whose transformer list starts with
patch.mjs `statementMarks`: each statement of a function sets `siteState.current` (the running frame, its `site`: file,
start line, text) before it runs, and a function's exit sets `completed`, `exited` and `fault`. Every rule that reads the
running statement keys on it: fake.mjs `calledHere` (lane w9bd, design/w9bd-early-exit.md: a member the running
statement calls, and reads nowhere else, is answered a handle, never a dead value from the menu), the site of a
request on the trace (`withSite`), of a thrown value, of an armed timer.

The test writer's loader (new-unit.mjs `loadCandidate`, `emit`) transpiled a file with the branch probes alone
(search.mjs `branchMarks`, and only for the unit's own file). So `env.siteState.current` was null on every writer draw
and every such rule was off on the writer's path. Lane hs-writer-meets found it measuring gemini-cli#27631~h3:
`sourceFile.getLineAndCharacterOfPosition(...)` drew `undefined` from the menu and the call threw `is not a function`,
on the world's account, not the program's.

## The rule

The writer's loader emits the same statement marks for every file of the program it compiles: `statementMarks(ts,
abs, sites, stateName)` first, then the branch probes for the unit's file, in run.mjs's order (the rewritten return and
await keep their original node, so `branchMarks` still meets them). Per load, the file's site table is
`env.siteState.files[abs]`, the marks' state is the context's global `stateName` (the probes' name for the unit's
file, else `__lean_site` with `_` added while the source holds it), and called.mjs `noteSource` holds the text the marks
read, so `callsMember` finds the statement by the key the site carries.

A file of the program is every file the loader compiles that is not a test module (`testModule`: a `__tests__`
folder, a `.test.`/`.spec.` name): a test's statements are the runner's. A program file held as text (a mutant the
writer plants to score its test, new-test.mjs `killsOf`; an export sibling; a wrapped target) is the program's and is
marked too, so a mutant's run draws as the original's did; leaving it unmarked made every mutant's draws differ from the
cases' (found while building: the mutant runs read 4325 answers with no site).

It reads syntax (the statements) and the run (the running frame); no name of a file, a package or a unit.
LEAN_BREAK=hs-writer-marks: the branch probes alone, as before.

## The pair

`tests/pairs/new_unit_test_writer_marks` (candidateOnly): scan.ts `scan` opens a document with doc-kit (declared, not
installed) and calls eight of its members, one per statement. Without the marks each member is drawn from the menu,
dead about two times in five, and no draw of 30 passes all eight calls: the proposed test leaves the last statements
unreached. With the marks every called member is a handle; the draws whose document is a handle and whose calls draw no
seeded fault complete every statement.

| state | result |
|---|---|
| base 7e7aaddf1b | 1 of 2 FAILED (`statements.unreached` not empty; 30 of 30 draws fault or throw) |
| rule | ALL PASS |
| LEAN_BREAK=hs-writer-marks | 1 of 2 FAILED |

## What was measured

See /root/lanes/hs-writer-marks/final.md: the suite's writer pairs read under the change, and the lane's three ids
(gemini-cli#27631~h3, cline#14078~h1, cline#13857~m2) by hand and through the bench.
