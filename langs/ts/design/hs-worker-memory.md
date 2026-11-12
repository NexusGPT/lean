# Lane hs-worker-memory: what the pull-request worker keeps

The worker of pr.mjs (`--ledger-worker`) reads the pull request (sources, ledger, head reading, lint, typed reading,
callers, base reading) and then runs every unit's task. On n8n-io__n8n#42224 (95 changed files, 507 units) the lead's
run with a budget of 9,600 CPU s was killed by the kernel at 19.7 GB, before its first unit row: every unit read
`failed:crash`.

## Census (n8n#42224, the bench's command line, heap limit 69,999 MB)

LEAN_MEM_TRACE=<file> (pr.mjs memTrace, a measuring aid): one JSON line every 20 saved rows (LEAN_MEM_TRACE_EVERY):
RSS, heap, the parse registry (common.mjs parseStore), the readings and programs the worker holds, the rows' bytes.
LEAN_MEM_PROBE=<n> with `--expose-gc`: at the n-th saved row, in a job of its own, each holder is dropped in turn and
the heap after two collections is written; LEAN_MEM_SNAPSHOT=<file> writes a heap snapshot after the drops.

At the 20th row (setup done), live heap 6.69 GB (RSS 9.6 GB):

| kept between units | count | live heap it alone holds | its readers after setup |
|---|---|---|---|
| head readings (sharedReadings, one program per tsconfig over the changed head files) | 6 programs | 5.34 GB | keySide (cache key) and the advice lint of each task |
| base readings and keySide's loaded map | 5 programs | 0.58 GB | keySide (cache key) |
| parse registry beyond the readings (common.mjs PARSES) | 26,170 files, 192 M chars | 0.60 GB | each later program build |
| the rest (typed map, rows, entries, tasks, ledger, module caches) | | 0.17 GB | |

With 3 unit jobs over 61 units the heap stays flat: the units add nothing that outlives them. The growth that killed
the lead's run is in setup: the typed reading's share of the budget is a quarter of it, so at 9,600 CPU s the typed
reading runs far longer than at 1,200 or 2,400, and the worker grows from 9.3 GB to 16 GB inside it.

## Rule 1, measured and not landed: the readings let go before the first unit

(The patch and its test: /root/lanes/hs-worker-memory/rule1-readings-early.patch, rule1-test-hs-worker-memory.mjs.)

The shared head and base readings have two readers once setup is done: each task's cache key (keySide, both sides) and
the advice lint of a row the lanes leave open (lintFile over the unit's lines with the head reading). Both are read for
every task of the order, from the same reading as before, before the first unit runs; the readings are then dropped
(loadedKeys, baseReadings, each entry's keyReading). Each key and each advice list is what the task read before, so the
rows and the cache are byte-equal; a task the budget ends first spends its two readings for nothing (a key and a lint
over its lines).

Measured (n8n#42224 by hand, machine 1, `--units` on three files so the typed reading ends, LEAN_HEAP_GROWING=50 on
both sides; runs onU2 / offU2): rows 143 = 143 byte-equal (file, unit, lines, verdict, coverage, reason, advice), cache
keys 7 = 7, rows with advice 3 = 3; RSS in the units phase 6.5 GB with the rule, 7.1 - 7.4 GB under the break. The live
heap the readings alone hold is 5.9 GB (probe), but most of it is parse trees the parse registry (common.mjs PARSES) also
holds for later builds, so the RSS falls by ~0.8 GB only. The early phase costs 21 s of wall here (whole-file advice lints
of three module units), paid for every task, also those the budget never reaches.

## What kills the large run: the typed reading's programs

Every by-hand run of n8n#42224 whose typed reading had room (budget 9,600; no budget; `--units` with 2,400) grew in the
typed phase from 9.3 GB to 15 - 16 GB, before any unit row. With V8's heap growth bounded to 1.5x the live heap
(--heap-growing-percent=50, set at run time) the peak is the same 15.6 GB: the typed reading's data is live (~9 - 10 GB
on top of the readings), not garbage. typed.mjs builds, per project of a changed file, a head and a parent program over
every root file of the project (n8n's packages/cli: the whole package and its installed declarations) with their own
hosts (no shared parse), and one more program per unit read. The head readings (5.3 GB) are alive at the same time.
This is the next rule's place, not this lane's (typed.mjs is not mine): the typed reading's programs share the parse
registry's trees, or read the project's closure of the changed files only, or the typed reading runs before the head
reading exists.

At the bench's default budget (1,200 CPU s, 8 unit jobs, runs b1200 / a1200): both reach 37 of 306 tasks (294
skipped:budget each); peak RSS 9.6 GB without the rule, 10.2 GB with it; the early phase took 126 s of wall and the
group spent 1,726 CPU s against 1,622. No memory gained where the run is, CPU lost: not landed.

## What landed: the measuring aids

- LEAN_MEM_TRACE=<file> (pr.mjs memTrace; LEAN_MEM_TRACE_EVERY=<n>, default 20): RSS, heap, the parse registry
  (common.mjs parseStore), the readings, programs and source files the worker holds, the rows' bytes.
- LEAN_MEM_PROBE=<n> with `--expose-gc` in NODE_OPTIONS: at the n-th saved row, in a job of its own (a unit's frames on
  the stack hold its readings: a probe inside the save reads zeros), each holder dropped in turn, the heap after two
  collections; LEAN_MEM_SNAPSHOT=<file> then writes a heap snapshot; the worker exits. With LEAN_MEM_PROBE every program
  ts.createProgram builds is noted by its builder's frames (globalThis.__leanPrograms; a WeakRef deref keeps its target
  for the rest of the job, so the drops never deref them).
Without these variables nothing runs: the rows are the same (tests/hs-speed-units.mjs 11/11 with every break red).
