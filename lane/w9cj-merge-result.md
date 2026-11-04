# lane w9cj-merge-w9ca: result

Merge commit **86e29998b0**: `lane/w9ca-lean-reading-store` (3cd8a609cb) onto the shared head c8eb6a1eef. Not pushed.
Shapes: `langs/ts/design/w9cj-merge.md`.

## Conflicts

The only conflict is `langs/ts/tests/break.mjs` MECHANISMS. Both sides appended at the same place: the head's w9bj and
w9bm entries and w9ca's `w9ca-typed-wanted` and `w9ca-store-verify`. All are kept, the head's first. `pr.mjs`,
`typed.mjs` and `lint/directives.mjs` are unchanged on the head since 878aadabb6 (`git diff 878aadabb6 c8eb6a1eef --
langs/ts/pr.mjs langs/ts/typed.mjs langs/ts/lint/directives.mjs` is empty). So no head shape needed to win, and
`wanted` lands as w9ca wrote it. The typed map is read only for files holding a checked or refused unit, which is
`wanted` (design note).

## Checks on the merged tree

`JOBS=2`, `nice -n 15`, heap 3 GB, `LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1` (w9k: `LC_ALL=C.UTF-8`),
one node at a time, load about 50. Lines verbatim (logs in `/root/da-bench/w9cj/work/checks/out`):

- `node tests/w9ca-reading-store.mjs` exit 0: `w9ca-reading-store: 4 checks, 0 failed`
- `--break` exit 0: `w9ca-reading-store --break: 3 checks, 0 failed`. Each row reads `RED as it must be`: under
  `w9ca-store-verify`, `typed HIT (stale); DIFFERS from a fresh run`; under `w9ca-typed-wanted`, `decided
  [src/a.ts,src/b.ts] of [src/a.ts,src/b.ts]`.
- `node tests/new-unit-test.mjs` exit 0: `new-unit-test: 65 checks, 0 failed`
- `--break` exit 0: `new-unit-test --break: 48 checks, 0 failed` (each break caught red)
- `w9ab-world-calls` exit 0: `w9ab-world-calls: 3 checks, 0 failed`. `--break` exit 0: `w9ab-world-calls --break: 3
  checks, 0 failed` (rows `RED as it must be`).
- `w9ac-compare-literals` exit 0: `w9ac-compare-literals: 22 checks pass`. `--break` exit 1, an assertion
  (`AssertionError [ERR_ASSERTION]: the guard's read set absent first, ...`): red.
- `w9aj-numeric-conversion` exit 0: `w9aj-numeric-conversion: 23 checks pass`. `--break` exit 1, an assertion
  (`AssertionError [ERR_ASSERTION]: pageSize: the trimmed local is converted, differently by the two versions
  ({"converts":[],"by":[]})`): red.
- `w9aq-lint-flush` exit 0: `exit 1 (want 1); stdout 373477 bytes; JSON parses: true; units with a finding: 600 of 600`
  / `PASS`
- `w9aq-lint-flush --break`, three runs:
  - in the battery, at load about 50: `GREEN (missed): the break did not cut the output` (exit 1);
  - rerun twice on the merged tree, one at a time: `exit 1 (want 1); stdout 146176 bytes; JSON parses: false; units
    with a finding: 0 of 600` / `RED (caught): without the drain the output is cut` (exit 0, both runs);
  - on c8eb6a1eef: `stdout 292352 bytes; JSON parses: false` / `RED (caught)`.

  The break cuts a pipe at exit, so it depends on how fast the reader drains. The merge changes nothing in
  lint/lint.mjs. Red 3 of 3 outside that one loaded run.
- `w9bb-hard-ask` exit 0: `w9bb-hard-ask: 7 checks, 0 failed`. `--break` exit 0: `w9bb-hard-ask --break: 7 checks, 0
  failed` (rows `RED as it must be`).
- `w9bk-cpu-budget` exit 0: `w9bk-cpu-budget: 9 checks, 0 failed`. `--break` exit 0: `w9bk-cpu-budget --break: 7
  checks, 0 failed`.
- `w9bm-world-decided` exit 0: `w9bm-world-decided: 26 checks, 0 failed`. `--break` exit 1: `w9bm-world-decided: 26
  checks, 13 failed (--break w9bm-meet,w9bm-unblock,w9bm-free-this,w9bm-define-on-handle,w9bm-module-state,w9bm-absorb:
  expected to fail)`. This is the same count as on the head (lane/w9cc-merge-w9bm-result.md).
- `w9bs-bounded-runs` exit 0: `w9bs-bounded-runs: 20 checks pass`. `--break` exit 1: `w9bs-bounded-runs --break: 3
  checks pass, 3 parts failed`.
- `w9f-n8n-gate` exit 0: `w9f-n8n-gate: 7/7; --break w9f-typed-reuse reuse red; --break w9f-typed-first first red;
  --break w9f-lint-routed lint-routed red; --break w9f-lint-once lint-once red`
- `w1f-module-units` exit 0: `w1f-module-units: module_unit 7/7; type_only 9/9; directive 10/10; js_unit 6/6; --break
  w1f-module 5 red; --break w1f-js 2 red; --break w1f-types 3 red; --break w1f-emit 5 red; --break w1f-closure 2 red;
  --break w1f-directive 1 red`
- `tests/run.mjs --pair callee_fact` exit 0: `| TOTAL | 7 checks | ALL PASS |`
- `tests/run.mjs --pair new_unit_test_inputs` exit 0: `| TOTAL | 6 checks | ALL PASS |`
- `tests/run.mjs --pair new_unit_test_through` exit 0: `| TOTAL | 6 checks | ALL PASS |`
- `tests/opaque-unit.mjs --break` exit 1: `FAIL step line var (wld, retb, u) := ext_block_x(wld, u);` `FAIL step
  signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}`
- `LC_ALL=C.UTF-8 node tests/w9k-new-code.mjs` exit 0: `ok   new_unit_facts: 30 checks, 0 failed` / `the pair is green`

## Step 2: n8n#42117, the parent and three mutants

Setup:
- Checkout `/root/da-bench/w9ca/work/n8n42117` (base 7c9a800b, parent 4cc52e30, m1 60288604, m2 e9b53be8, m3
  bc3e8d8f).
- `HEAP=12288 side.sh` (w9ca's: `--n 30 --dafny-seconds 30 --fresh --time-budget 28200`, `LEAN_BUDGET_CLOCK=cpu`,
  `LC_ALL=C`, nice 15), one side at a time, load 48-56.
- Units: the parent's from `units-parent`. Each mutant's comes from the count's own record
  (`/root/da-bench/hour/s75-3e3ec12356-dafafe-1/cause/instances/n8n-io__n8n#42117~m<k>/lean/*.json`
  `units_requested`):
  - m1 `.../engine/import-orchestrator.ts::ImportOrchestrator.plan`
  - m2 `.../engine/import-orchestrator.ts::ImportOrchestrator.apply`
  - m3 `.../entities/folder/folder-importer.ts::FolderImporter.plan`
- Columns:
  - "c8eb6a1eef": the head, a detached worktree at `/root/da-bench/w9cj/work/lean-c8eb`;
  - "wanted": the merge without the store;
  - "store": the merge with `LEAN_READING_STORE=/root/da-bench/w9cj/work/store`, run after "wanted", parent first.
- Script: `/root/da-bench/w9cj/work/step2.sh`. Sides, records and stderr are in `/root/da-bench/w9cj/work/sides`.

| side | c8eb6a1eef wall s | wanted wall s | store wall s | rows | records vs c8eb6a1eef |
|---|---|---|---|---|---|
| parent | 649.8 | 215.6 | 307.9 | 163 | rows equal, directives equal (0) |
| ~m1 | 463.7 | 160.2 | 120.3 | 161 | rows equal, directives equal (0) |
| ~m2 | 388.5 | 98.3 | 129.1 | 161 | rows equal, directives equal (0) |
| ~m3 | 440.1 | 127.1 | 130.1 | 161 | rows equal, directives equal (0) |
| **sum** | **1942.1** | **601.2** (-69 %) | **687.4** | | |

- **Records.** `records.py` projects each side. The rows (ROW_KEYS, cleaned) and the directive records are byte-equal
  to c8eb6a1eef's on all 8 sides. The one difference is in `md`: the line `Identity: <hash>; lean <commit>` (2 diff
  lines per side). It names lean's commit, and the identity hash covers it, so it differs by construction.
  - The wall-bounded field (the NEW row's `new:proposed-test` mutants) had no difference here. These sides have no
    NEW row, so nothing had to be set aside.
  - The rows are real verdicts. The parent has 82 ASK, 78 unassigned, 2 WITNESS and 1 PASS-bounded; m1 has 82 ASK, 78
    unassigned and 1 WITNESS.
- **Where the time went.** c8eb6a1eef has no `LEAN_PHASE_CLOCK`, so its phases are not split. On the merge, the typed
  phase takes 5-24 s and the unit phases 34-148 s. The cut of about 300-430 s per side is the typed reading of
  compared files no row reads. w9ca measured that reading at 348-413 s on cline#13799.
- **The store saved nothing on these sides.** Its log counts 4 `lean store typed miss` and 4 `typed write`, with 0
  hits.
  - A mutant's `wanted` file is the mutated file, so its typed key (texts, units, files decided) is never its
    parent's.
  - These sides hold no added or removed checker directive, so no directive-errors entry is made (0 directive
    records).
  - The store column's differences from "wanted" (parent +92 s, m1 -40 s, m2 +31 s, m3 +3 s) go both ways and come
    from the phases the store does not touch (unit, changed-files, head-reading). They are load, not the store.
- **What the store would save on a 98-side count.** Only a side whose stored entry is a hit gains. That takes:
  - a directive-errors entry: a file with an added or removed checker directive that the side does not mutate. On
    cline#13799 w9ca measured directives 8.1 → 3.4 s on ~m1 (4.7 s);
  - or a typed entry whose wanted files are not mutated, which no mutant has, since its unit is in the mutated file.

  So the bound is about 4.7 s times the mutants of PRs that change a checker directive, and 0 on n8n#42117. This is
  under 1 % of a mutant side's wall. The whole measured gain on giants is `wanted`.
  - The key also holds lean's commit, so the sides only share entries when the count runs one lean commit.

## The quick set at no flip: not run

The first run, `quick-c8eb6a1eef-w9cj-1` (the baseline: no quick run on c8eb6a1eef existed under
`/root/da-bench/hour`), started at 07:43:47 UTC. Its watchdog stopped it at 07:51:47: `STOP: disk 39G mem 85G`. One
parent (`mrdoob__three.js#35012`, 415.6 s) had finished.
- Its work, out and oracle-work folders were removed; my folder is now 332 MB. `/` was at 42 GB free afterwards,
  with other lanes' growth taking it down.
- hour.py also sets the lean heap ceiling to free RAM / jobs (33 GB here), not the 3 GB the machine rules ask for.
  It has no flag for this; the sides' measured peaks are about 2.5 GB.

To run it when `/` has room (each run holds about 2 GB at `--jobs 2`, and the 40 GB floor must hold) and
`/root/runs/LIFT` exists:

```
W=/root/da-bench/w9cj/work; D3=/root/runs/truth-main/research/open-code-review/d3
git -C /root/lanes/w9cj-merge-w9ca/tree worktree add --detach $W/lean-c8eb c8eb6a1eef   # if removed
cd $D3 && nice -n 15 python3 -I bench/hour.py --lean $W/lean-c8eb --name quick-c8eb6a1eef-w9cj-1 --set quick \
  --no-lock --jobs 2 --renice 15 --work $W/run --out $W/hour
cd $D3 && nice -n 15 python3 -I bench/hour.py --lean /root/lanes/w9cj-merge-w9ca/tree --name quick-86e29998b0-w9cj-1 \
  --set quick --no-lock --jobs 2 --renice 15 --work $W/run --out $W/hour --compare quick-c8eb6a1eef-w9cj-1
```

`$W/quick.sh` runs both with the disk and memory watchdog. Flips are in the `--compare` section of the second run's
`hour.md`. The comment-set comparison is that file's line `against quick-c8eb6a1eef-w9cj-1: comment set ...`, with
each run's `comment set sha256` on its determinism line. Expected: 0 flips. The step-2 rows
are byte-equal and `wanted` changes no row's input, but this is not measured.
