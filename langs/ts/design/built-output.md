# built-output: a file a build wrote is an artefact, and a run always leaves its rows (lane m-built-output, 18 Nov)

## What was missing
Reading set R (design/…, lane m-host-module out/set-r) showed one cause new to the 447: a pull request that commits its
build output beside its source. In claude-mem: bundled `.cjs` scripts, one of 21,309 units; minified, hash-named web
assets. lean read each as source.
- **The cost.** The change ledger listed every function as a unit (28,120 tasks for one pull request). The head reading
  and the lint read each unit, and each unit of a minified file spans the same long lines: 790 s of lint for one file of
  73 routed units.
- **The run died with nothing.** Its intake had no budget check, and the supervisor's own deadline (the budget plus four
  unit bounds, 1,860 CPU s) fell after the harness's kill (1,800). The harness killed the run before any report. Four
  pull requests, 199 files: two runs killed with no report (73,691 rows "the run ended without a report"), two spent
  their budget on the assets. Facts and measures: lane m-host-module out/built/facts.md.

## The rule
1. **Built output by content** (ci/built-output.mjs, one table, `BUILT_OUTPUT_SIGNALS`). A JS/TS file whose text a
   build wrote is class `built-output`; no folder, file name or tool is read. One row today, `minified`: at least 80 % of
   the text's characters stand in lines of more than 500 characters, and the text is 4 KB or more. Measured before it
   was written:
   - set R: 45 of the 46 committed bundles and assets (the 46th is 36 bytes), and one more bundle;
   - the 447's 9,309 TS/JS files at their heads: 0 files (the highest hand-written share is 77.8 %);
   - both sides of the 447's 9,915 changed TS/JS files: 1 file, a generated file with no stored row.

   Either side decides, except when the two sides differ only in whitespace: then the file keeps the route every file
   gets, its inert edits included.
2. **One row, no units** (ci/ledger.mjs routeChanges, ledgerRows; pr.mjs changedFiles). A built file is not parsed for
   units, not read into a program and not linted. Every edit of it routes to `artifact`, reason `built-output`, and the
   ledger groups them into one row per file.
3. **The run leaves its rows** (pr.mjs `--kill-at <s>`, ci/supervise.mjs). The caller names the second, on the budget's
   clock, at which it kills the run. The worker's deadline then falls a reserve before it: 30 s, plus 30 ms per task to
   reconcile (6,000 tasks took 100 s). So the supervisor stops the worker and writes every row and the report, whatever
   phase the worker is in.
4. **The rows say where the intake stood** (pr.mjs noteProgress, ci/supervise.mjs reconcileTasks). The worker writes
   its phase and the file it reads to the run's progress.json. The rows of tasks it never began read "not started: the
   worker was stopped (…); the worker was in its lint phase, reading <file>".

## What the checker reads (its reader ships in the same batch)
- **A new class word on the ledger's files and edits:** `built-output`. A new row kind from lean:
  `decision: 'artifact'`, `coverage: 'artifact:built-output'`, `reason: 'built-output'`, one row per built file, `unit`
  `(edits from <id> artifact:built-output)`, verdict ASK.
  - The checker's outcomes read `artifact:*` rows as the Relation instrument's pieces; `built-output` needs its words in
    the checker's tables (da/outcomes kind words).
  - A Relation rule for built output (for example: the file is the build's output of sources the pull request also
    changes) is the checker's to write. Without one the file reads "no relation rule for this file kind", as other
    artefacts do. It no longer stops the run.
- **A new pr.mjs option,** `--kill-at <seconds>`. The harness (instruments_lean.py pr_command) should pass its kill:
  `--kill-at <timeout>`, the same number it hands common.run_bounded. Without it, nothing changes.
- **New reason words** on the rows of a run its supervisor stopped: "; the worker was in its <phase> phase[, reading
  <file>]".
- **A new file** in the run folder: progress.json.

## Switches and test
- Switches: `LEAN_BREAK=built-output`, `LEAN_BREAK=kill-at`, `LEAN_BREAK=intake-named`.
- Test: `node tests/built-output.mjs`, 7 checks:
  - (a) a small source change beside a bundle of 6,000 functions: one artifact row for the bundle; the source unit runs;
    the run reports;
  - (b) a minified asset;
  - (c) a long hand-written file (1,500 functions, one long string line) keeps its unit rows;
  - (d) a run its caller kills at 240 s during the intake writes its report, and its rows name the phase.
- On a3b6ff497c all 7 fail: the runs are killed with no report.

## Limits
- A single file's lint is not cut in its middle. A hand-written file whose own lint passes the kill leaves the rows of a
  stopped worker, which --kill-at now writes, but its units do not run.
- A bundle that is not minified (one function per line, as some builds write) is not taken. It is read as source, as
  before; on the 447, three.js's committed build is one such file.
