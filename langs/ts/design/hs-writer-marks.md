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

The emitted module binds the marks' state once, at its top (`const __lean_site = globalThis.__lean_site;`), read
from the sandbox's global when the module evaluates, as lane B's wrapper hands it in as a parameter. Without it every
mark is a write through the vm context's global object: a loop of 1e8 turns took 11.6 s against 0.6 s unmarked
(measure/scripts/marktime.mjs), and new_unit_test_receiver_share's member draws ran out of their bound (f51ceffa15;
fixed in 073d952ed2, 0.6 s).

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

## What it changes in the writer pairs

Every new_unit_test_* pair's full output was diffed against the base's (timings and fault counts masked). One moves:
lane w9eh's new_unit_test_load_linked_source, liveTitle (`return LIVE.title(id)`, a handle a package call made at load).
Its member `title` is a member the statement calls; before, the menu drew it dead on 9 of 30 draws, those cases threw
at the read, and the needs list named `get module:@acme/live.openSession()#1.title: a value read from the package`.
Now it is callable on every draw, and the refusal names the call alone: `call
module:@acme/live.openSession()#1.title: a member of a value the package answered`. No test either way (the pair's
`absent` holds), as w9eh's design says ("its outcome is lean's world, refused as before"); the pair's expected reason
text is the one check that fails.

## A second rule the marks made needed: the route that completes more (hs-writer-marks-route)

Found by a per-unit census of the two hard ids' files (every unit the bench scores, base against the marks): one unit
lost statements. gemini-cli's eval-analysis.ts `getLocation` (unexported) went from 3 cases, 2 of 2, to 1 case, 1 of 2.
new-test.mjs `writeNewTest` takes the exported callers' cases (lane w9be, `throughCallers`) whenever one of them
reaches the unit, and the unit's own drawn calls under an added export (lane w9dq) only when none does. On the base no
call of `analyzeEvalSource` reached getLocation; with the marks its `sourceFile.getLineAndCharacterOfPosition(...)` is
callable, one caller draw completes line 385, and that one case became the test.

The rule: when the callers' cases reach the unit and the file can export it (w9dq `exportEdits`), the route whose cases
complete more of the unit's listed statements is taken: the unit's own calls under the export when they complete more,
else the callers', as before. Compared by the statements the probes count, never by a name. Pair
`new_unit_test_writer_route` (size.ts sizeOf, called by its one export on a constant: the callers complete 2 of 3, its
own calls 3 of 3): base 7e7aaddf1b 1 of 2 FAILED, rule ALL PASS, LEAN_BREAK=hs-writer-marks-route 1 of 2 FAILED.
getLocation is back to 3 cases, 2 of 2.

## What was measured

See /root/lanes/hs-writer-marks/final.md: the suite's writer pairs read under the change, and the lane's three ids
(gemini-cli#27631~h3, cline#14078~h1, cline#13857~m2) by hand and through the bench.

Bench (hour.py --only, hard set, checker 08ee907c3f): gemini-cli#27631~h3 and cline#14078~h1 on f51ceffa15, 073d952ed2
and e0acc92510. No hit either way; the edit's units the same (collectEvalCalls 2 cases, 7 of 9; attach 5 cases, 7 of
16); of the 30 units scored in the two files only getLocation (1 of 2 under the marks alone, 2 of 2 with the route) and
collectImportedHelperAliases (4 of 8, then 7 of 8 with the route) differ. The suite is at its known state except lane
w9eh's new_unit_test_load_linked_source (its reason text, above).

## Determinism (lane hs-writer-marks-determinism, 2026-11-08)

On c168341991 `tests/w9cw-hunk-witnesses.mjs` failed `hunk_exit: two runs byte-equal` on some runs at load 20 to 26.
The two records of pair hunk_exit (unit summary, --n 30 --seed 1 --no-project) differ in one field, at byte 173022:
`readings.cpuSeconds`, 0.3 against 0.2.

**Cause.** `exec/run.mjs` runPair wrote the measured CPU seconds of the lane B worker's reading of the types (lane w9ee)
into the run record, so the record depended on the machine's timing (0.2 or 0.3 s around a rounding edge) and not only
on the inputs; the statement marks are not involved: the base lane/w9fz 278b051da2 varies the same way (10 of 12 runs at
0.2, 2 at 0.3; c168341991 15 of 20 at 0.2, 5 at 0.3).

**Fix.** The run record keeps the counts the inputs fix (`readings`: programs, files, parsed, charged) and gives the CPU
seconds to the caller's timing sink alone (`runPair({ timing })`; check.mjs puts them in `certificate.timing.readingsB`,
where seconds belong, design/certificate-timing.md), and whether `readings` is written at all is read from the programs
built, not from the CPU being above zero.

Check: `tests/w9cw-hunk-witnesses.mjs` part 6 asserts the record has no `readings.cpuSeconds`; break
`readings-seconds-record` puts it back (that check fails at once, the byte-equal check on some runs). The pair's record is
otherwise byte-equal to the one before the fix. The marks' mechanism and its three states are untouched.
