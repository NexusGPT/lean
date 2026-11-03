# w9ca-lean-reading-store: result

Branch `lane/w9ca-lean-reading-store` from 878aadabb6. Worker: Claude (Opus 5.5).

## 1. Measure first (before any store code)

### Instrument

`LEAN_PHASE_CLOCK=1` (pr.mjs `phase()`): one stderr line per phase, `lean phase <name> <ms> ms <side>=<digest> ...`.
The digests hash what the phase read, side by side: file texts by content (never the temporary names, which hold the
pid), the units list, and the ledger's refs. When two runs' digests match on a side, that side read the same inputs.
Without the variable nothing is printed. With it, stdout and every record are unchanged. On a 2-file fixture, the md
and json of a run with the clock and of one without differ only in the fields where two fresh runs always differ (run
dir, the pid in the temporary names, `/tmp` dirs, `seconds`, `theoremSha256`).

The phases, in order: `sources` (materialised head tree), `tools` (dafny version), `ledger` (the worker's own change
manifest), `head-reading` (`sharedReadings` over every changed file), `lint`, `changed-files` (the two before plus git
and temporaries), `typed` (`typedReading`), `directives`, `callers`, `base-reading`, then per unit `unit-key` and `unit`
(the unit's whole task).

### How the sides were run

As the checker's `run_pr` (instruments_lean.py:262): a bare `git fetch --depth 1` of the merge base and the PR head
(no work tree, no node_modules, as `fetch_two`), the mutant a commit of `mutant.patch` on the head, `--n 30
--dafny-seconds 30 --fresh --units <the side's units>`, `LEAN_BUDGET_CLOCK=cpu`, `LC_ALL=C`. Bench-lock limits: nice 15,
one node at a time, heap 3 GB (the checker gives 12 GB). The units are the count's own (records of
`s75-9168ebf6b2-dadb8c-1`). Scripts: `/root/da-bench/w9ca/work/side.sh`.

The machine ran the lead's count throughout, at load 77 to 125 on 32 cores. **The walls are inflated by that load and
are not comparable across the two runs.** The count measured cline#13799 lean at 286 s (parent) and 115 s (m1); here
they took 1025 s and 1483 s. The digests do not depend on load.

### cline#13799 (base 29896ec7, head 90a2c3dd; 109 changed code files, 49 of them added), unit `apps/vscode/scripts/repro-cloud-session.mjs::request`

| phase | parent s | ~m1 s | parent vs ~m1 inputs |
|---|---|---|---|
| sources | 4.1 | 5.1 | head differs |
| tools | 3.4 | 2.9 | same |
| ledger | 82.5 | 253.3 | base same, head differs |
| head-reading | 68.9 | 281.3 | differs (the mutated file is one of its roots) |
| lint | 2.7 | 2.6 | same units |
| changed-files (incl. the two above) | 146.1 | 394.0 | |
| **typed** | **347.7** | **412.5** | **identical: parent, head and units** |
| directives | 36.5 | 45.9 | parent same; head differs (one file of 111) |
| callers | 0.0 | 0.5 | differs |
| base-reading | 0.0 | 0.0 | (no base file: the unit's file is added) |
| unit `request` | 163.0 | 129.7 | the mutated unit |
| worker phases summed | 782 | 1230 | |
| side wall (pr.mjs whole) | 1025 | 1483 | |

Both sides: 1 row, `request` **NEW** (the mutant is not seen), 2 directive records. The rows are the same.

What this shows:
- **The typed reading is a third of each side, and it decides nothing either side reports.** The one unit lives in an
  added file, and an added file is never in the typed reading's `compared` (pr.mjs: base and head both present). So
  the 60 compared files are read on both sides (348 to 413 s) for no row. The mutation is in that same added file, so
  the reading's inputs are identical between parent and mutant: a store would hit. But a run that reads only the files
  it reports needs no reading at all here.
- The rest of the per-PR reading differs between parent and mutant: the head program (`sharedReadings`: the mutated
  file is a root), the ledger and the head tree. Only the parent half of `directives` is shared.

### n8n#42117 (base 7c9a800b, head 4cc52e30), parent side, units plan/apply/FolderImporter.plan

**Out of memory at the 3 GB heap** (node FATAL, after 1991 s of wall, most of it GC in the typed reading). Phases
before the crash: sources 18.2 s, tools 1.3 s, ledger 37.7 s, head-reading 48.9 s, lint 14.2 s, changed-files 89.8 s.
The checker runs this side at 12 GB. The n8n pair is held until the lead allows 12 GB or the halt is lifted.

Inputs of the n8n mutants, read from their patches: each mutant changes one line of a file the PR already changes (a
compared file), and its listed unit is in that file. So for a mutant:
- the typed reading's parent side is identical to the parent run's, and its head side differs in exactly one file;
- the base readings are identical (same base texts);
- the directive records are identical for every file but the mutated one;
- the head program, the ledger and the head tree differ.

## 2. What was built (commits 7e170dc155, c7477b14da; design/w9ca-reading-store.md)

- **`wanted`** (typed.mjs, pr.mjs; break `w9ca-typed-wanted`): the typed reading decides only the files a row of the
  run reads (a file holding a unit the run checks or refuses). Every change's text still serves both sides' programs,
  so a decided file's reading is byte-equal to the whole reading's. A project group with no wanted file builds no
  program.
- **The reading store** (reading-store.mjs; `LEAN_READING_STORE=<dir>`, default off; break `w9ca-store-verify`): the
  typed reading per project group and the directive errors per file. Each entry has a key (lean commit + diff hash,
  TS/node versions, LEAN_BREAK, the project's effective options and root files, every change's texts by hash, units,
  the files decided) and the trace of its build (every `ts.sys` question with its answer, a read file by sha256). It
  is read back only when every question gets the same answer now. The run root and pid are tokens.
- Not stored: the head and base programs (`sharedReadings`). They are live `ts.Program` objects, and everything read
  from them comes from the run's own checker.

## 3. Tests

`tests/w9ca-reading-store.mjs`:
- **red first**: 4/4 failed before any code (no store line; both files decided).
- **green now**: 4/4. The second run of a pair hits `typed` and `directive-errors` with 0 misses and 0 writes. Rows
  (checker ROW_KEYS), directive records, each row's `certificate.typed` (ms aside) and report.md are byte-equal to a
  run without the store. A const enum changed in a file the PR does not touch makes `typed` miss, and the run is
  byte-equal to a fresh one. So does a module the resolution now finds first. `--units src/b.ts::g` decides b.ts
  alone, byte-equal to the whole reading's.
- **`--break`**: 3/3 red, exit 0. Under `w9ca-store-verify` both stale checks hit and differ from a fresh run; under
  `w9ca-typed-wanted` both files are decided.

Regressions:
- `tests/w9f-n8n-gate.mjs`: 7/7, its 4 breaks red.
- `tests/w1f-module-units.mjs`: module_unit 7/7, type_only 9/9, directive 10/10, js_unit 6/6, its 6 breaks red.
- `tests/w9k-new-code.mjs` (`LC_ALL=C.UTF-8`, the pin): new_unit_facts 30 checks, 0 failed.
- `tests/opaque-unit.mjs --break`: exit 1, as it must.

## 4. Before the lift: one real pair, single runs (nice 15, 3 GB, the count still running)

cline#13799~m1 on the new lean, without the store (`c2-m1-new`), against the same side on 878aadabb6 (`c1-m1`):

| phase | 878aadabb6 s | new s |
|---|---|---|
| ledger | 253.3 | 39.0 |
| head-reading | 281.3 | 23.3 |
| **typed** | **412.5** | **0.007** |
| directives | 45.9 | 8.1 |
| unit | 129.7 | 31.6 |
| side wall | 1482.7 | 231.7 |

The load fell between the two runs (load 118–125, then lower), so only the typed line is the change's own: its work
is gone, since no compared file holds the listed unit. The records (checker `compact`, the cleaned paths, report.md
without its ledger path), with `cmp`:
- the rows are equal except one field, the NEW row's `new:proposed-test` mutants. That field is wall-bounded ("stopped
  after 6 of 12 mutants at 60 s" under load 120; 12 of 12 under lower load) and differs between two fresh runs of the
  same lean too;
- the directive records are equal;
- the md differs in that same line and in its `Identity` / `lean <commit>` line (another lean).

So a byte-equal `cmp` of whole records between two runs needs a calm machine. Under load, the proposed test's 60 s
mutant budget differs on its own. Step 4 compares fresh against fresh beside fresh against store.

### cline#13799 parent → ~m1 through one store (`store-cline`, 136 KB), single runs

The parent wrote one entry: the directive errors of the one file whose type directive changed (directives 27.3 s).
~m1 read it (`lean store directive-errors hit`, 0 misses): directives 3.4 s, against 8.1 s for ~m1 without the store.
With `wanted`, the typed reading is 2 ms on both sides, so it has nothing to store here.

`cmp` of ~m1 with the store against ~m1 without it (`c4-m1-store` vs `c2-m1-new`): **rows byte-equal, directive records
byte-equal**. The md differs only in its `Identity … lean <commit>` line: the result file was committed between the
two runs (c7477b14da → fc00085872, no code change).
