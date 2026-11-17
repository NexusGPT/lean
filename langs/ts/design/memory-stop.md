# memory-stop (lane m-speed)

## What it fixes
A process the engine stops at its heap limit was named as something else:
- A new unit's runner child became "candidate runner exited SIGABRT: FATAL ERROR: ...". Its file's reason was any of
  proof/runner-exited, proof/not-reached, proof/new-code or proof/loader, or the file stayed checked.
  - On the stored b6 passes: 5 of 447 records on half a and 4 of 447 on half b carry an out-of-memory line.
- A lean worker above the units became state `crash`, and every task it left became failed:crash.
  - n8n#42112: 127 rows over 13 files voided this way.

## The mechanism
The engine's own report decides: the process aborts (SIGABRT, exit 134), and V8's fatal report ends "Allocation failed
- JavaScript heap out of memory". The words are the same on Node 20.19, 22.22 and 24.22, whatever came before them:
reached heap limit, ineffective mark-compacts near heap limit, invalid table size.
- exec/new-unit.mjs runnerReason: the unit ends ASK "stopped on memory: the runner child passed its heap limit (<the
  engine's line>)".
- exec/run.mjs runPair (granted by the lead): a changed unit's lane B worker the same, "stopped on memory: the lane B worker
  passed its heap limit (...); pending: <where>", before "harness: the lane B worker exited (SIGABRT)".
- pr.mjs coverageOf: such a row's coverage is failed:memory.
- ci/supervise.mjs: such a worker's state is `memory`, its reason "stopped on memory: the lean worker passed its heap
  limit (...)". Every task it left reads failed:memory.

## What this does not do
- It names the stop; it does not recover what a worker's stop voided.
- The checker maps the words: harness/da/outcomes.py needs a REASON rule
  `('proof/memory', re.compile(r'^stopped on memory:'))` and FAILED_TOKEN `'memory': 'proof/memory'`.

## Switch
LEAN_BREAK=memory-stop: the exit and its last words, and crash, as before.

## Proof
tests/memory-stop.mjs:
- a new unit whose call outgrows a 512 MB heap ends ASK "stopped on memory", coverage failed:memory;
- a changed unit whose candidate outgrows the same heap: lane B stopped on memory, failed:memory;
- supervise() with a worker that outgrows its heap leaves state `memory`;
- --break fails all 4.
- The units allocate `new Array(1e6)` a step: a first version pushing small arrays reached the call's CPU bound (2 s)
  before 512 MB at a load of about 70 and read timeout, both with and without the switch.

## The ledger worker's last words (2026-11-17)
- ci/supervise.mjs keeps a dead ledger worker's last line naming an error (FATAL ERROR, an Error, lean's own `lean: `
  line) and the last 4,000 characters of its stderr in worker-exit.json (lastWords, tail).
- A crash's rows read `crash: <line>`.
- The checker keeps only 600 characters, which lost the reports of 12 odd-half files.
- LEAN_BREAK=ledger-last-words: as before. Test: tests/ledger-last-words.mjs.
