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
