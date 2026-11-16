# one-loader scope (lane m-speed): not built

## The question
Node never frees a vm.SourceTextModule (Node 20.19, 22.22 and 24.22). The new-unit loader (exec/new-unit.mjs loadCandidate)
therefore keeps about 5.9 MB per load. The question was whether to replace it by run.mjs's CommonJS loader.

## Decision (the lead, 2026-11-16)
Not built now.
- Each unit child already has its own process and its own heap limit, so the leak costs only the units that outgrow
  that limit. On the stored b6 passes, 9 pull request records carry an out-of-memory line: 5 of 447 on half a and
  4 of 447 on half b. Since memory-stop, such a unit reads "stopped on memory".
- The change would be 400 to 600 lines, with a risky cycle and live-binding layer, and 194 rows whose reason would
  change.

Reopen this if the memory stops grow, or if a pass must run more units at once.

## What the new-unit path gets only from SourceTextModule
The counts come from the stored b6 new-unit rows: 6342 on half a and 5641 on half b. These rows come from 1291 files,
of which 1228 could be read from the checkouts. Each class is given as files and the rows those files hold.

| class | files | rows | under one CommonJS loader |
|---|---|---|---|
| import cycle, one level | 61 | 432 | a partial exports object instead of hoisted live bindings; the stored rows hold 23 "before initialization" words |
| import.meta | 22 | 304 | run.mjs already rewrites it (run.mjs:428-451) |
| top-level await | 12 | 158 | run.mjs wraps it, but an importer cannot require() it synchronously, so the evaluation order changes |
| exported let/var reassigned in its own module (live bindings) | 19 | 61 | an importer keeps a stale copy unless the loader turns reads into getters |
| link-time "does not provide an export" | - | 194 | undefined at the call instead of proof/import-missing, unless the loader checks names itself |
| ES-only installed packages | 29 | 247 | require(esm) loads them on Node 24.22 unless they use top-level await; this is a floor, because 685 files import a package not in machine 1's 5 install roots |

Other parts tied to SourceTextModule:
- heldBindings (new-unit.mjs:991) reads evaluated namespaces.
- importModuleDynamically (:809) and the dynamic-import reach (:2650-2690).
- The SyntheticModule fakes for packages (:770, :785, :843, :907).
- evaluateBounded and the CommonJS facade (:644-652).

## Size of the change
Estimated at 400 to 600 lines in exec/new-unit.mjs:
- loadCandidate (:735 to about :985) rewritten onto run.mjs's CommonJS loader;
- heldBindings rewritten onto exports objects;
- the dynamic-import reach moved onto a require hook;
- the cycle and live-binding layer: getter exports, plus a name check that keeps the import-missing reason.

## How equal verdicts would be proven
- Put the change behind its own switch.
- Run the 345 lean set alone, with the switch on against off.
- Keep the new-unit suites green on both sides: hs-newunit-world, hs-newunit-world3, hs-newunit-world4, new-unit-test
  and w1h-new-units.
- Rerun every file counted in the table above, and diff each row's verdict, reason class and coverage.
- Prove the memory gain with the cline#13974 measure (7.40 / 8.61 GB) as a median of three at a calm load.

Build the cycle and live-binding layer first, and show it equal on the 80 cycle and live-binding files before anything
else.
