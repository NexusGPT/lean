# files-order (lane m-speed): step 1 of the units' order, measured; step 2 proposed

## Step 1 is already in lean
- The lead's step 1 is pr.mjs `wholeFilesFirst`, from lane q-time-file (bb7730bb9e, 2026-11-15, design/whole-files-first.md,
  switch `LEAN_BREAK=whole-files-first`). It runs a file's units before the next file's. Files with the fewest changed
  units needing a lane run first. Changed units run before callers and the heap group.
- Ties keep the ledger's file order. That order is fixed for a given pull request, so two runs give the same order.
- The b6 passes ran lean c2bdde07bc (2026-11-10), from before that commit. "Today" in the counts below is therefore the
  order without the switch.

## What it gives, and what it gives up
The counts come from the stored b6 budget-stopped pull requests: 155 on half a and 162 on half b. The script is
/root/lanes/m-speed/bin/policies.py, run with SKIPPED_COST=1.
- Each pull request gets the same budget: the number of units that ran.
- A unit that ran costs 1, and a refused one costs 0.
- Calibration: replaying the stored order reproduces today's fully reached files within 4 % (1870 against 1944,
  1806 against 1816).

| | half a | half b |
|---|---|---|
| files whose every changed unit is reached, before | 1944 | 1816 |
| the same, whole-files-first (by count of units) | 2276 | 2193 |
| on the files the repository's tests did not decide: before | 1786 | 1648 |
| the same, whole-files-first | 1903 | 1841 |
| files with no unit reached, before | 799 | 977 |
| the same, whole-files-first | 1007 | 1144 |

- What it gives up: more files with no unit at all, 1007 and 1144 against 799 and 977. These are mostly the files with
  many units, and they keep the true name: not reached.
- The order "C" in the first table (2468 and 2377, with 813 and 960 files with no unit) ranked files by the cost their
  rows showed afterwards, with refused units free. Lean does not know a refusal before the unit runs, so C is a ceiling,
  not this order.

## With N workers
- The pool takes units strictly in the order's sequence (pr.mjs runner: `order[next++]`), and a file's units are
  contiguous in that order.
- So with N workers, a unit of the next file is taken only once every unit of the file before it has been taken. While
  the last units of one file finish, at most N - 1 units of the next file are already running.
- The budget is checked before each unit starts. At the stop, only the files begun last can be partly reached.
- "Finish a file before the next" therefore holds for the order in which units start, not for the order in which they
  finish.

## Proof
- tests/files-order.mjs, with two workers (--unit-jobs 2):
  1. files of 8, 3 and 1 changed units, the 8-unit file first in the ledger, under --unit-budget 4: the 1- and 3-unit
     files are fully reached; with the switch off no file is;
  2. a budget that holds every unit: each row's verdict fields are byte-equal with and without the switch (file, unit,
     lines, verdict, coverage, decision, reason, caller, and the witness's input, arguments and replay). The run folder
     paths and the timings in the certificate differ between any two runs, so they are not compared.
  - --break fails check 1.
- Two stored pull requests that ended within budget, rerun on machine 1 with no installs, --unit-jobs 3, switch on
  against off: Checkmate#3424 (11 rows) and cline#15089 (13 rows). The rows are equal on the verdict fields, and the
  order changed. Log: /root/lanes/m-speed/runs/prpair.log.

## Step 2 (proposal, not built): files the repository's tests decide go last
With the same model, whole-files-first with the test-decided files last reaches 2011 and 1915 open files fully,
+108 and +74 over step 1. It reaches fewer files overall (2117 and 2044), because the test-decided files no longer
need lean.
