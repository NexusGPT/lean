# Lane w9bm-world-decided: the reach search climbs the five hard bugs the world decides

Base: the shared lean head 9168ebf6b2. Head: the lane's commits on `lane/w9bm-world-decided` (measured at 1de47f30ec,
the code; the design note and this file after it). Design note: `langs/ts/design/w9bm-world-decided.md`.

## The five, read again (step 1)

The hard table's "world-decided" five are lane w9o's (`lane/w9o-hard36-cause.md`, rows 1, 2, 3, 6, 7). Read again at
9168ebf6b2 with lane B alone and the records of the hard run, per id the world read that decides the difference and
why no draw and no search move took it:

| id | unit | the deciding read | why the search did not draw it | mechanism(s) |
|---|---|---|---|---|
| cline#14303~h1 | compressRemoteHelper | `Bun.which("upx")` | none: WITNESS at 9168ebf6b2 already (draw 20, line 91, the dropped `console.warn`) | none needed |
| typescript-go#3834~h3 | Client.tryRestart | `exe.path !== this.exe?.path` | most draws throw before it at an untyped answer (`getConfiguration()`, `.get`, `.inspect()` answered null and called); where it runs, a path computed from `context` is compared with the receiver's field, two values drawn apart | unblock, meet |
| n8n#42117~h3 | FolderImporter.plan | `existing.get(folder.sourceFolderId)`, `match.projectId !== context.projectId`, `match.parentFolderId !== targetParentFolderId` | a Map built from the rows the world answered (ids `null` or handles) looked up by an input id; then two equalities of a world answer with an input | meet |
| svelte#17728~h2 | handle_event_propagation | `this` (the listener's element) | a free function reading `this`, called with `this` undefined: the first line throws on every input; past the gate the planted line is `Object.defineProperty(event, ...)` on a handle, which the fake never recorded | free-this, define-on-handle |
| svelte#18326~h2 | flatten | `active_effect`, `current_batch` (exported `let`s of runtime.js and batch.js), then `parent.f & DESTROYED` | not the DESTROYED gate first: `flatten` throws in `increment_pending` because those cells hold their load value, `null`; past it the flag test on a world value | module-state, unblock, absorb |

w9o's withdrawn round 1 (the world's answers as plain leaves of the search, 0 of 5) tried every answer with every menu
value; what moved here is directed: the other side of the gate's own equality (meet), the answer that stopped the run
(unblock), the receiver and the module cells the fake never answered (free-this, module-state), the write it never saw
(define-on-handle), and the absorbing zero of a flag test (absorb).

## The mechanisms (step 2), each behind LEAN_BREAK

| name | where | what |
|---|---|---|
| w9bm-meet | exec/search.mjs meetTable, meetMarks, meetPairOf, meetValues, worldMeetChanges; exec/run.mjs keepMeets, worldLeavesOf; exec/fake.mjs edited | equalities and one-argument lookups of a changed function are probed; a pair that did not meet gives first the leaf changes that meet it (an input leaf its type admits; a primitive inside a typed answer, of its type; an untyped answer, any primitive; a handle at its own path) |
| w9bm-unblock | exec/search.mjs unblockChanges, searchInputs `further`; exec/run.mjs keepBlock | a run that threw: the untyped answers it consumed that are no handle, latest first, set to a handle (a fault taken back); a run that got further is climbed |
| w9bm-free-this | exec/spec.mjs readsOwnThis; exec/run.mjs pickUnit | a free function reading an undeclared `this` is called on a handle of the world |
| w9bm-define-on-handle | exec/fake.mjs defineProperty trap | a define on a handle is a recorded request and the handle's own property until deleted |
| w9bm-module-state | exec/run.mjs stateCellsOf, sandbox load | an imported module's exported state cell, read at run time while the program set none, is a world answer |
| w9bm-absorb | exec/search.mjs meetTable 'absorb', absorbPairOf; exec/run.mjs siteState.mz | an operand of `x & y` / `x * y` compared with 0 is met with 0 |

## The five, before and after (step 4)

Lean alone: `node check.mjs --parent <PR head file> --candidate <head + planted mutant> --unit <unit> --n 30 --seed 1
--dafny-seconds 30` on blobless checkouts under `/root/ramwork/w9bm.work` (`scripts/five.sh` in the lane folder),
before on the base worktree at 9168ebf6b2, after on the lane tree pinned at 1de47f30ec. Output lines verbatim
(`<id> unit=<unit> exit=<code> s=<wall> <verdict> <lane B verdict> <witness args>`, args cut):

```
cline__cline#14303~h1 unit=compressRemoteHelper exit=0 s=78 WITNESS WITNESS [""] 
microsoft__typescript-go#3834~h3 unit=Client.tryRestart exit=0 s=162 PASS-bounded PASS-bounded null 
n8n-io__n8n#42117~h3 unit=FolderImporter.plan exit=0 s=453 PASS-bounded PASS-bounded null 
sveltejs__svelte#17728~h2 unit=handle_event_propagation exit=0 s=112 PASS-bounded PASS-bounded null 
sveltejs__svelte#18326~h2 unit=flatten exit=0 s=237 PASS-bounded PASS-bounded null 
before done
cline__cline#14303~h1 unit=compressRemoteHelper exit=0 s=60 WITNESS WITNESS [""] 
microsoft__typescript-go#3834~h3 unit=Client.tryRestart exit=0 s=127 WITNESS WITNESS [{"$fake": "arg0"}] 
n8n-io__n8n#42117~h3 unit=FolderImporter.plan exit=0 s=497 WITNESS WITNESS [{"create": "extra", "findExisting": "vgr2a", ...
sveltejs__svelte#17728~h2 unit=handle_event_propagation exit=0 s=317 WITNESS WITNESS [{"$fake": "arg0"}] 
sveltejs__svelte#18326~h2 unit=flatten exit=0 s=290 WITNESS WITNESS [[{"filter": "v2g8e", "promise": ...
after done
```

| id | before (9168ebf6b2), lean alone | after (1de47f30ec), lean alone | the after witness | bench |
|---|---|---|---|---|
| cline#14303~h1 | WITNESS (draw 20, line 91) | WITNESS (draw 20, line 91 `console.warn(`, trace) | unchanged | not run (below) |
| typescript-go#3834~h3 | PASS-bounded | WITNESS | search from draw 11: `world module:vscode.workspace.getConfiguration()#1.inspect()#1 := fake`, `... .inspect()#1.globalValue := fake`, `world arg0.extension := fake`, `world arg0.asAbsolutePath()#1 = " +0x3b"`; trace at line 298 `this.outputChannel.appendLine(...)`, the dropped statement | not run |
| n8n#42117~h3 | PASS-bounded | WITNESS | search from draw 21: `world this.folderService.getFoldersByIds()#1[0].id = " "`, `... [0].homeProject.id = "a"`, `... [0].parentFolderId = null`; outcome at line 105 `return { items, conflicts };` (the plan lacks the dropped `skip` item) | not run |
| svelte#17728~h2 | PASS-bounded | WITNESS | draw 0 (the receiver a handle); trace at line 232 `define_property(event, 'currentTarget', ...)` (`define arg0.currentTarget accessor` on the parent only) | not run |
| svelte#18326~h2 | PASS-bounded | WITNESS | search from draw 1: `world state:src/internal/client/runtime.js.active_effect.b := fake`, `... .b.is_rendered := fake`, `... .b.update_pending_count := fake`, `world state:src/internal/client/reactivity/batch.js.current_batch.increment := fake`, `world state:src/internal/client/runtime.js.active_effect.f = 0`; trace at line 144 (`restore()`'s body: the parent runs the dropped `restore()`) | not run |

Each mechanism broken alone, lane B alone (`exec/run.mjs runPair`, the same checkouts, the head): typescript-go#3834~h3
PASS-bounded under w9bm-unblock and under w9bm-meet; n8n#42117~h3 PASS-bounded under w9bm-meet (WITNESS under
w9bm-unblock: it needs the meets only); svelte#17728~h2 PASS-bounded under w9bm-free-this and under
w9bm-define-on-handle; svelte#18326~h2 PASS-bounded under each of w9bm-absorb, w9bm-module-state, w9bm-unblock,
w9bm-meet.

The bench measurement: `bench/hour.py` on the checker head (`/root/runs/truth-main/research/open-code-review/d3`) has
no `--set hard` (`--set {dev,quick,slice}`), so, as the brief says, the five are reported with lean alone and no
bench run was made (no oracle installs were created).

## Validators (each output line verbatim)

- `node tests/w9bm-world-decided.mjs` (head): `w9bm-world-decided: 26 checks, 0 failed` (exit 0)
- `node tests/w9bm-world-decided.mjs --break`: `w9bm-world-decided: 26 checks, 13 failed (--break w9bm-meet,w9bm-unblock,w9bm-free-this,w9bm-define-on-handle,w9bm-module-state,w9bm-absorb: expected to fail)` (exit 1)
- per mechanism, `--break=<name>`, each exit 1:
  - `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-meet: expected to fail)`
  - `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-unblock: expected to fail)`
  - `w9bm-world-decided: 26 checks, 1 failed (--break w9bm-free-this: expected to fail)`
  - `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-define-on-handle: expected to fail)`
  - `w9bm-world-decided: 26 checks, 1 failed (--break w9bm-module-state: expected to fail)`
  - `--break=w9bm-absorb exit=1`
- The pairs (lane B, `exec/run.mjs --n 30 --seed 1 --no-project`), red first: each PASS-bounded on 9168ebf6b2 and
  under its own break, WITNESS on the head: world_meet_lookup (Planner.plan), world_meet_field (Runner.restart),
  world_unblock (reload), world_free_this (relay), world_define_handle (track), world_module_state (announce),
  world_flag_zero (reload; PASS-bounded under w9bm-absorb,w9bm-unblock, WITNESS under w9bm-unblock alone). The break
  rows, `node tests/lib-break.mjs --pair <pair>` on the head, each exit 0: world_meet_lookup, world_meet_field,
  world_unblock, world_free_this, world_define_handle, world_module_state, world_flag_zero, each
  `lib-break: 1 rows, 0 failed`. `node tests/run.mjs --pair world_flag_zero`: `| TOTAL | 2 checks | ALL PASS |`. The
  full suite did not finish (below), so these pairs' suite rows are the targeted runs above.
- `tests/opaque-unit.mjs --break`: exit 1 (`FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}`)
- `tests/w9k-new-code.mjs`: exit 0 (`ok   new_unit_facts: 30 checks, 0 failed`, `the pair is green`)
- `tests/w9ab-world-calls.mjs`: `w9ab-world-calls: 3 checks, 0 failed` (exit 0)
- `tests/w9ac-compare-literals.mjs`: `w9ac-compare-literals: 22 checks pass` (exit 0)
- `tests/w9i-*.mjs`: none in the tree
- `tests/w9bb-hard-ask.mjs`: `w9bb-hard-ask: 7 checks, 0 failed` (exit 0)
- `node tests/run.mjs` (JOBS=2, the suite's switch, nice 15, pinned z3, LC_ALL=en_US.UTF-8), base 9168ebf6b2 and head
  1de47f30ec, each in its own worktree under the lane root: **NOT COMPLETED, no failing set to compare.** Both runs
  started at 18:34 and 18:47 UTC. At 20:05, /root fell to 39 GB free; the lane's disk guard killed only the wrapper
  shells (the node processes ran in their own session), so the suites kept running below 40 GB until 22:17, when the
  fixed guard stopped the node processes, again at 39 GB free. Neither run printed its TOTAL line. With the lane's
  runs stopped, /root stayed at 39 GB free (`/tmp` held 16 GB in about 43k `lean-*` directories of every lane). The
  40 GB rule was broken from 20:05 to 22:17 by these two runs; the guard script is fixed
  (`scripts/diskguard.sh` in the lane folder). The lead has been told on the channel. The no-regression claim
  therefore rests only on the targeted checks above, not on the suite.

## Rules kept

No model anywhere. No benchmark instance read to build a pair, a rule or a value: the pairs are generic code; the five
ids were read only to name their causes and to measure. Commits only on `lane/w9bm-world-decided`; nothing pushed.
