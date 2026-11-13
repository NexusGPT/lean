# hs-newunit-world3: a world call handed the unit's function, past its first stop

Lane hs-newunit-world3 (2026-11-13). Follows hs-newcode-callbacks (a world call's handed function run by its stub) on a
real unit, a transaction: `this.db.runTransaction(async (tx) => { const snap = await tx.get(ref); if (!snap.exists) {
tx.set(ref, { at: FieldValue.serverTimestamp() }); return true; } return false; })` in a try whose catch logs and
rethrows, the package absent from the checkout. Three links stood between it and a passing test; each is general.

## 1. A function handed to a call that faulted: no drive of the test (new-test.mjs stubRunView, handedIn)

lean's fake runs a function it is handed at the call, unless the call faults on its seeded draw: then it throws first
and runs nothing (fake.mjs request: `ran: []`). lean still drives that function afterwards (run.mjs drives what the
unit handed out), and the drive's requests stayed the case's. The test's stub restates the fault (throws) and runs
nothing either, so that drive is no call the test makes: it is set aside as stubRunView sets aside the drives of
functions a stub runs. Only for a call whose answer is a throw or a rejection, the fake having run none of what it was
handed. LEAN_BREAK=hs-newunit-world3-fault-drives.

## 2. A call of a member below a package's export (new-test.mjs surfaceOf pathMember, nestedMembers)

`FieldValue.serverTimestamp()` (a static of an exported class, a function of an exported namespace object) was
refused as "a member of a value the package answered". A test mocking the package writes that path in the factory:
`FieldValue: { serverTimestamp: vi.fn() }`, and answers it as any called member (`vi.mocked(stub.FieldValue.serverTimestamp)
.mockReturnValueOnce(...)`). Admitted only for a call, by names alone (`A.b.c`); a path through a call's answer
(`a().b`), an index or a computed name stays refused. In a stub at load (a package the install lacks), every other member
of the export is lean's handle's (a Proxy over the handle's child); in a package mocked over its original, the object holds
the called names. Same in node:test's mock.module form. LEAN_BREAK=hs-newunit-world3-nested.

## 3. The statements a set-aside drive alone completed are not the test's (new-unit.mjs DriveHits, new-test.mjs ownReach)

A case's `reached` was every statement its run completed, its drives' included. When the writer sets a drive aside
(link 1, or hs-newcode-callbacks' stub runs), the written test never makes that call, yet lean's statements record
counted what only it completed: on the transaction, lean's drive of the callback on drawn arguments took the
`!snap.exists` branch, so a test whose stub ran the callback on `{ exists: true }` claimed the branch (its real vitest
run never reaches it). Now each statement's hit keeps the drive it was completed in (`env.answerDrive`, the tag fake.mjs
sets when a drive draws its first argument; '' for the call itself), and a case whose drives are set aside keeps only
the statements the call or a kept drive completed; the reach search (reachSearch) counts a run's fresh statements after
admit so, and keeps aiming at the others. The bar is unchanged (every statement lean reached on any draw): a statement
only a set-aside drive reached is a missed one, which the search may still reach on the call's own path (as link 2 made
possible here). A drive of a function with no parameter draws no argument and so takes no tag: its statements stay the
call's, as before. LEAN_BREAK=hs-newunit-world3-drive-reach.

## Pairs

tests/hs-newunit-world3.mjs: new_unit_test_world_fault_drives (store.ts, `doc-db` absent: 9 of 9 statements, Stamp.now
mocked, the fault case rethrown) and new_unit_test_world_drive_reach (the same file run with link 2 off: honest record
"7 of 9 (missed 17, 18): below the bar"; with link 3 off too a test claims 9 of 9). On dc3ad15a72 both red: "7 of 9
(missed: lines 23, 24)", lines 17-18 counted through the drive.

## 4. A module constant made from the loader's names alone is its file's place (new-unit.mjs unitWalk loaderOnly, loaderConst)

n8n's `packageJsonPath = join(CLI_DIR, 'package.json')` (CLI_DIR from `__dirname`): taintedNames gives such a constant the
kind 'loader', and a read of it without a trap was an entry with no package, which closed the load stubs, so every unit
of a file that reads it beside a load-stubbed package (n8n's `Body` decorator) got no test. hs-newcode-load's placeOf
already reads the loader name itself, read free in a file of the reach other than the unit's own, as that file's place.
A constant whose initialiser names nothing but `__dirname`/`__filename`, constants made so (transitively, in the same
file) and no world global, declared in a file other than the unit's own, is that place too: the runner gives the file the
same path, so the entry names no world value and closes nothing. What the code does with the path (a read, a stat) is a
request of its own, judged as before (hs-load-files: a project file is the file itself; a stat's mtime is drawn).
LEAN_BREAK=hs-newunit-world3-loader-consts. Pair new_unit_test_loader_consts (red on aa6cd48c6d: "a loader binding
`manifestPath` ...; the load stubs are closed by: a loader binding `APP_DIR` ..."); both texts pass in real vitest 3.2.

## 5. A computed dynamic import closes the load stubs only where one ran (new-unit.mjs unitWalk ranOnly, importModuleDynamically; new-test.mjs loadsOf)

The walk cannot follow `import(computed)` (n8n's `ModuleRegistry.loadModules` imports plugin entry files by name), so it noted
an entry with no package, which closed the load stubs for every case of any unit whose reach holds the class. lean's loader
sees each dynamic import that runs (importModuleDynamically): it now counts them at load and in the call (reset with the
call's hits, kept on the case as `dynamicImports`), the walk's entry is answered (`ranOnly`), and loadsOf refuses the case only
where its load or call ran a dynamic import (a case with no count is refused, as before). The unit's own runs are the
evidence: a method it never ran imported nothing. With it, loadsOf returns the empty set (no stub needed, nothing refused)
for a reach whose every entry is answered without a package, where it returned null and worldOf refused the entries all the
same (a gap hs-newcode-load's placeOf entries had too). LEAN_BREAK=hs-newunit-world3-computed-import,
hs-newunit-world3-empty-loads. Pair new_unit_test_computed_import.

## 6. The right operand of `instanceof` is a trapped read (new-unit.mjs trapUse instanceOfRight)

`body instanceof IncomingMessage` (n8n legacy-request.ts, the closer after rule 5): the engine reads the operand's
`Symbol.hasInstance` and `prototype`, both through the fake's traps, and the trace records `get <binding>.prototype`, so the
read is a request the run sees, as a callee's or a member object's is. The walk's trapUse now holds it.
LEAN_BREAK=hs-newunit-world3-instanceof. Pair new_unit_test_instanceof (red on 0fe4e0da15).

## 7. An entry inside a function no run entered names nothing the case met (new-unit.mjs ranMarks, fnKey, unitWalk fnOf; new-test.mjs loadsOf neverRan)

Rules 4-6 each moved n8n#42216~h3 one stop, and every stop was the static walk counting code no case ran (a registry's
plugin loader, a request helper's `instanceof`, a filter's `() => lookup`). The writer's loader now marks every function
body of a file it marks (statement marks' files: program files, never test modules) with `<state>.ran.add(key)`, the key the
body's place in the file's text (line, column, first characters; `fnKey`, the same the walk computes on the checker's text),
and keeps the keys it marked per file (`siteState.fnKeys`). The walk keys each entry by the function bodies holding the
nodes it names ('' for load-time code). An entry with no package to stub whose every place is a marked function body none
of the env's runs (its load and calls: a union, never fewer than the case's own) entered closes nothing for that case; an
entry at load-time code, in an unmarked file, or in a body some run entered keeps its stop. Such an entry no longer stops
the walk's reading either (it may be answered per case), so the walk reads on, within its bounds as before. Such an entry holds the
walk of the draws where a closing entry stopped it (lane B reads that walk through runNew's draws: the same entries, the
walk not complete, as before) and offers the writer's resume, which reads on past it within its bound. (First form, commit
c92bd345e7, let the draws' walk read on: unit1.sh LOST nodejs#66159~h2 WITNESS -> PASS-bounded; fixed in the next commit.)
A pruning of the resumed walk by the bodies no run entered was tried and dropped: on n8n the reach runs mostly through files
the writer's loader never runs as source (30 files marked), so the resume still met its bound.
LEAN_BREAK=hs-newunit-world3-ran-functions. Pair new_unit_test_ran_functions (Guard.allowed a test; resolverName, which
enters the arrow, refused). Rule 5 is now held by rule 7 where the import sits in a marked function body; it stays for the
files the loader does not mark (its pair is run with rule 7 off).
