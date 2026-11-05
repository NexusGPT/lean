# lane w9di-asks: result

Branch `lane/w9di-asks` from the shared head cc324c1c28 (unchanged at the end, nothing to merge). Commits:
f0f4986204 (.mts/.cts emit), 6ed05887de (a changed default is behaviour), 4900e5b444 (string lookup meets).
Design note: `langs/ts/design/w9di-asks.md`. Work: `/root/da-bench/w9di/work/` (census, scripts, outputs).

## Census (hard-all-f2ddb887d4-daa34681e63c-1, lean f2ddb887d4): 11 ids

| class | n | ids |
| --- | --- | --- |
| loader: module format of the extension | 1 | typescript-go#4030~h1 (`parent: load failed: Cannot use import statement outside a module`) |
| loader: wrapper names under ESM | 2 | n8n#41805~h2, n8n#42216~h3 (`ASK(CommonJS wrapper)`) |
| loader: missing generated output | 2 | gemini-cli#26338~h1, ~h2 |
| loader: undeclared external package | 1 | typescript-go#4642~h3 |
| theorem scope | 2 | cline#13974~h1, typescript-go#4185~h3 |
| budgets | 2 | Checkmate#3979~h2 (timers), n8n#42024~h3 (spin bound) |
| harness receiver | 1 | n8n#42766~h1 (`Set.prototype.values` on an incompatible receiver) |
| constructs (to w9cu3) | 0 | no ASK reason is a lint refusal |

On the shared head cc324c1c28 the picture had moved (lane w9cs's world loader landed after f2ddb887d4). These ids no
longer ASK: n8n#41805~h2 and typescript-go#4642~h3 are WITNESS, cline#13974~h1 is PASS-bounded. Two ids ASK for a
different reason than the census: n8n#42216~h3 ASKs through lane A's interface refusal over a lane B WITNESS, and
typescript-go#4185~h3 because every input threw at a guard. The table of reasons on head is in the design note.

## Mechanisms (each red first: a pair, and a break registered in tests/break.mjs)

| mechanism | files | pair | break | ids moved (one.py, before = cc324c1c28) |
| --- | --- | --- | --- | --- |
| a `.mts`/`.cts` file is emitted in the loader's format | exec/run.mjs loadInner | esm_extension_emit (WITNESS) | w9di-format-emit (ASK) | none: typescript-go#4030~h1 stays ASK, its load now fails one step later (see below) |
| a signature differing only in defaults takes lane B's WITNESS | check.mjs defaultsOnly | default_change_witness (WITNESS) | w9di-default-behaviour (ASK) | n8n#42216~h3 ASK -> WITNESS |
| a string lookup's receiver is met with the text appended | exec/search.mjs meetReceiver/meetPairOf/meetTable, exec/run.mjs siteState.mt | text_lookup_meet (WITNESS) | w9di-text-meet (ASK) | typescript-go#4185~h3 ASK -> WITNESS |

one.py before/after (verdict, lane B, s): n8n#42216~h3 ASK/WITNESS 191.5 -> WITNESS/WITNESS 130.5;
typescript-go#4185~h3 ASK/ASK 59.7 -> WITNESS/WITNESS 18.9; typescript-go#4030~h1 ASK/ASK 47.0 -> ASK/ASK 18.2.

The `.mts` emit rule changes no verdict on a measured id. On typescript-go#4030~h1 the reason moves from
`Cannot use import statement outside a module` to the module's top level, which parses `metaModel.json`. That is a
generated file the checkout lacks, with a typed shape the load iterates. I tried drawing JSON text for a `.json`
path in the fs fake: the load then failed on `model.requests is not iterable`. That change moved no verdict either, so
I reverted it and did not land it. Whether the emit rule lands without a moved id is the lead's call. It is a real
loader defect (no `.mts` file of any package loads in the sandbox), but the owner's rule asks for measured impact.

## Regressions

- tests on this tree and on a worktree of cc324c1c28: w9bm-world-decided 26/0, w9bd-early-exit 19 pass,
  w9bf-reach-limits 35 pass on both. search-inputs fails the same way on both (`search_boundary`, pre-existing; it
  stops at that first assert, so its later checks are not compared either way).
- the 17 pairs whose units use string `indexOf`/`includes`: 16 ALL PASS. opaque_read_after_call fails 1 of 28
  (`break handle-write`), the same on cc324c1c28.

## Still ASK on head (not addressed)

- gemini-cli#26338~h1/~h2: load fails, `Cannot read properties of undefined (reading 'YOLO')`.
- typescript-go#4030~h1: the typed world value at load described above.
- Checkmate#3979~h2: more than 50 timers fired.
- n8n#42024~h3: spin bound.
- n8n#42766~h1: `Set.prototype.values` called on an incompatible receiver.

## Quick set

Not measured. `bash /root/runs/quick-branch.sh w9di-asks <tree> 4900e5b444` started at 09:02 (load 29.7). It ran
every unit by 09:28, then received a SIGTERM at 09:52 during its cause phase. hour.py's stop_run logged `hour: stopped;
the processes working under .../work/quick-w9di-asks-4900e5b444-1 were killed` and exited 143. No hour.md, no
comparison against quick-c8eb6a1eef-lead-1. The signal was not mine. The one-minute load had risen to 208 (other runs)
and was 139 after, over the 30 line, so I did not re-run. The partial run is at
`/root/da-bench/lead-quick/hour/quick-w9di-asks-4900e5b444-1` (records, cause). The quick set at MOVE is still owed.
Note: quick-branch.sh hard-codes `--jobs 4` and takes no extra arguments, so the brief's `--jobs 2` was not applicable.
