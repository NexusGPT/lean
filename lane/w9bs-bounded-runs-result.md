# Lane w9bs-bounded-runs: the five hard bugs whose bounded runs saw no difference

Base: lean 4b1d25a936. Branch `lane/w9bs-bounded-runs`. Design note: `langs/ts/design/w9bs-bounded-runs.md`.

## The cause

The five causes in the lead's table come from the rows' `coverage` column (untyped-js, global-read/`require`,
read-after-call ×2, `var`). That column is **lane A's** refusal reason: why the proof lane did not run. It does not say
why lane B drew no separating input. The same labels sit on rows lane B turned into WITNESS in the same hard run:
svelte#18326 `var`, gemini#29612 read-after-call, react#36859 and node#66154 untyped-js, n8n#42677 global-read. So each
id was read again from its unit, its lane B record and a run of both versions.

## The table

Lean alone: `node check.mjs --parent <PR head file> --candidate <the same file with the mutant patch> --unit <unit>
--json`, on RAM-disk checkouts of the PR head commit (`/root/ramwork/w9bs.work`), env `LEAN_Z3=… LC_ALL=en_US.UTF-8
LEAN_WORKER_HEAP_MB=6144`, nice 15. Before = 4b1d25a936; after = this branch (230452172c); for three.js also
w9bf's 0541e99d3c, the owner's tree.

| id | cause class (lane B's) | owner | separating input | before -> after |
|---|---|---|---|---|
| svelte#17728~h2 | a receiver declared by JSDoc `@this` never drawn (every input threw before the gate); then a define on a world object not on the trace; then a walk along world links with no end | NEW here: `jsdoc-this`, `fake-define`, `fake-finite-depth` | `this` = element A; `event.composedPath()` = `[B]`, B ≠ A: the parent defines `event.currentTarget` (getter) at line 232, the candidate does not | PASS-bounded (0 of 5 targets) -> **WITNESS** (input 0, `define arg1.currentTarget accessor:get` at line 232) |
| three.js#34309~h3 | a for-in key under a regex-matched key, converted by `parseFloat` | w9bf `reach-for-in` (not merged), with w9aj's conversion texts on the key; no gap left | `data = {"float a.timeSamples": {"": 1, "2": 3}}` (`""`: NaN skipped against 0 kept; also `"0x10"`: 0 against 16) | PASS-bounded (18 of 30) -> PASS-bounded on this branch; **WITNESS** on w9bf 0541e99d3c (30 of 30, input 62); PASS-bounded there under `LEAN_BREAK=reach-for-in` |
| n8n#41940~h1 | equivalent: trunc and floor of `timeout − elapsed` agree on t ≥ 0, NaN and ±Infinity; for t < 1 both throw the same `timeoutError(true)`. Lean's runs also never reach line 403: the receiver is never initialized (`initialize()` needs `require('isolated-vm')`), so `execute` throws at its first guard | none (PASS-bounded is right) | none exists: 192 (budget, elapsed) pairs, 0 differ | PASS-bounded -> PASS-bounded |
| n8n#41943~h2 | a world list filtered by `===` against a world module constant (a fake of `n8n-workflow`), so the loop never ran; behind it a NaN `input` (w9aj fallback) | w9bm world-decided (gap: a world read compared with a world value, `ref:<path>` beside w9ac's `lit:`); then w9aj `fallback` through a conditional alias | outputs `['main','main']`; `nodeSuccessData[0] = [{json:{}, error:{…}, pairedItem:{item:0, input:NaN}}]`; `source.main = [{previousNode:'P'}]`: the parent calls `$getPairedItem` and pushes the merged item, the candidate pushes the bare item | PASS-bounded (0 of 20) -> ASK (spin-bound: 120 s CPU), but the base is ASK too on reruns: see below |
| n8n#42117~h3 | a join: the typed answer of `getFoldersByIds(ids)` must hold the ids the unit handed it and a project id equal to an input field | w9bm world-decided (gap: a typed world answer drawn from the strings the call was handed and the input holds) | `folders = [{sourceFolderId:'a', parentFolderId:null, name:'n'}]`, `context = {projectId:'p', folderId:null, layoutConflictPolicy:'fail', folderConflictPolicy:'merge'}`, world answer `[{id:'a', homeProject:{id:'p'}, parentFolderId:null, name:'n'}]`: the parent plans `skip`, the candidate plans nothing | PASS-bounded (0 of 14) -> PASS-bounded (0 of 14) |

How each separating input was checked:
- svelte#17728: lean's own WITNESS input.
- three.js#34309: `check.mjs --values` on the base (`values-34309.json`: the `data` above) gives WITNESS on input 0.
- n8n#41940: `check.mjs --values` with fractional `elapsedMs` (base: PASS-bounded, and line 403 is unreached, for the
  initialization reason above). Then both versions' method bodies were run on a grid of 12 budgets × 16 elapsed times
  with an initialized receiver: 0 of 192 differ, and the nested path hands the isolate budgets such as 4999 and 4998.
- n8n#41943 and n8n#42117: their gates are world answers, which `--values` cannot set. Both versions were run on the
  input above through a scratch loader (the method body, or the file transpiled with its imports stubbed). Outputs:
  - 42117: parent `{"items":[{"action":"skip","sourceFolderId":"a","name":"n","targetParentFolderId":null}],"conflicts":[]}`,
    candidate `{"items":[],"conflicts":[]}`.
  - 41943: parent calls `$getPairedItem("P", …)` and its error output holds `json: {fromInput: 1}`; the candidate logs
    `Could not resolve the input item of an error item` and pushes the item unchanged.

Attribution of svelte#17728's WITNESS on the branch:

| break | verdict |
|---|---|
| none | WITNESS (input 0) |
| `LEAN_BREAK=jsdoc-this` | PASS-bounded (0 of 5 targets) |
| `LEAN_BREAK=fake-define` | PASS-bounded (2 of 5 targets: the define is reached, nothing on the trace shows it) |
| `LEAN_BREAK=fake-finite-depth` | WITNESS (input 0, before the full-world input 4 that hit the path budget) |

So `jsdoc-this` and `fake-define` are each necessary on this id. `fake-finite-depth` is not necessary here (the
witness comes first). It is what kept the unit from ending ASK on an intermediate state (receiver drawn, define not
recorded: ASK at input 4, `a fake path longer than 400 characters`), and its own pair is red without it.

## The classes' counts

The brief's "24 PASS-bounded units" could not be matched in the hard run's ledger. Asked on the channel, no answer.
The hard run's PASS-bounded rows on the mutated files number 17 (11 mutants). 9 of them are `(module)` rows, so 8
are function units: the 5 mutated units and 3 PR-changed units of the same records (three.js `USDAParser.parseText`,
`WebGPUAttributeUtils.createAttribute`, `.updateAttribute`). Classes read by `scripts/classes.mjs` (in the lane
folder; syntax marks) and, for the world classes, by reading the unit:

| class | units in it (of 8) | PASS-bounded before | after (this branch) | after with w9bf |
|---|---|---|---|---|
| receiver by JSDoc `@this` (jsdoc-this) | 1 (svelte handle_event_propagation) | 1 | 0 | 0 |
| define on a world object (fake-define) | 1 (the same) | 1 | 0 | 0 |
| walk along world links (fake-finite-depth) | 1 (the same) | 1 | 0 | 0 |
| for-in keys (w9bf) | 1 (USDAParser._extractPrimData) | 1 | 1 | 0 |
| world-decided join or world-constant compare (w9bm) | 2 (n8n plan, handleNodeErrorOutput) | 2 | 2 | 2 |
| equivalent | 1 (n8n execute) | 1 | 1 | 1 |
| none of these marks | 3 (parseText, createAttribute, updateAttribute) | 3 | not run | not run |

### n8n#41943 sits on its CPU bound, on the base as on the branch

The first after-run of n8n#41943 was ASK: `spin-bound: lane B passed its CPU-time bound of 120 s per unit`. It was rerun,
alternating trees in the same hours (load 90–125):

| tree | runs | PASS-bounded | ASK (spin-bound) |
|---|---|---|---|
| base 4b1d25a936 | 5 | 2 | 3 |
| branch 230452172c | 5 | 0 | 5 |
| branch, LEAN_BREAK=fake-finite-depth | 2 | 1 | 1 |
| branch, LEAN_BREAK=fake-define | 2 | 1 | 1 |

On every tree the 200 main draws are identical (the first 40 hold 6670 operations, no define). The search and world
phases run to their 30 s wall bounds, so their CPU time follows contention. The base already crosses the bound in 3 of
5 runs. The branch's 5 of 5 is no proof of a shift, and is no proof of none either. I could not attribute it and did
not hide it. The verdict on this id is no WITNESS either way: its gate is w9bm's.

## Validators

At 230452172c, nice 15, `LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 LC_ALL=en_US.UTF-8 LEAN_WORKER_HEAP_MB=6144`:

| command | output (verbatim) | exit |
|---|---|---|
| `node tests/w9bs-bounded-runs.mjs` | `w9bs-bounded-runs: 20 checks pass` | 0 |
| `node tests/w9bs-bounded-runs.mjs --break` | `FAIL jsdoc-this: clip: the receiver is the first slot (["text"])` / `FAIL fake-define: the accessor define is on the trace (["delete arg0.handledBy []"])` / `FAIL fake-finite-depth: seed 3: the walk ends (budget: a fake path longer than 400 characters (unbounded recursion through the environment))` / `w9bs-bounded-runs --break: 3 checks pass, 3 parts failed` | 1 |
| `LEAN_BREAK=<name> node tests/w9bs-bounded-runs.mjs`, each name | only its own part fails: `jsdoc-this` 15 checks pass, `fake-define` 16, `fake-finite-depth` 12; `1 parts failed` each | 1 |
| `node tests/run.mjs --pair jsdoc_this --jobs 1` | `\| pair \| jsdoc_this \| lane B clip WITNESS  \| PASS \|` / `\| pair \| jsdoc_this \| lane B relay WITNESS \| PASS \|` / `\| TOTAL \| 2 checks \| ALL PASS \|` | 0 |
| `node tests/run.mjs --pair world_walk --jobs 1` | `\| pair \| world_walk \| lane B climb WITNESS \| PASS \|` / `\| TOTAL \| 1 checks \| ALL PASS \|` | 0 |
| `node tests/lib-break.mjs --pair jsdoc_this --jobs 1` | `\| jsdoc_this \| clip \| LEAN_BREAK=jsdoc-this \| WITNESS -> PASS-bounded \| PASS \|` / `\| jsdoc_this \| relay \| LEAN_BREAK=fake-define \| WITNESS -> PASS-bounded \| PASS \|` / `lib-break: 2 rows, 0 failed` | 0 |
| `node tests/lib-break.mjs --pair world_walk --jobs 1` | `\| world_walk \| climb \| LEAN_BREAK=fake-finite-depth \| WITNESS -> ASK \| PASS \|` / `lib-break: 1 rows, 0 failed` | 0 |
| `node tests/opaque-unit.mjs --break` | `FAIL step line var (wld, retb, u) := ext_block_x(wld, u);` / `FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}` | 1 |
| `node tests/w9k-new-code.mjs` | `ok   new_unit_facts: 30 checks, 0 failed` / `the pair is green` | 0 |
| `node tests/w9ab-world-calls.mjs` | `w9ab-world-calls: 3 checks, 0 failed` | 0 |
| `node tests/w9ac-compare-literals.mjs` | `w9ac-compare-literals: 22 checks pass` | 0 |
| `node tests/w9aj-numeric-conversion.mjs` | `w9aj-numeric-conversion: 23 checks pass` | 0 |
| `node tests/w9bb-hard-ask.mjs` | `w9bb-hard-ask: 7 checks, 0 failed` | 0 |
| `node tests/new-unit-test.mjs` | `new-unit-test: 50 checks, 0 failed` | 0 |

Regression, the pairs that touch the world fakes, receivers, callbacks, walks, JavaScript units and conversions (82,
listed in the lane folder's `out/regress-list.txt`), `node tests/run.mjs --pair <p> --jobs 1` each: **82 of 82 ALL
PASS**. Their lane B break rows (`tests/lib-break.mjs --pair <p> --jobs 1`): conversion_flow 2 rows, conversion_round 2,
conversion_world 1, lib_dayjs 1, world_await 2, world_guard_path 1: `0 failed` each. The `.js` pair sides change
`pairFile`. The two existing non-prOnly `.js` pairs (exported_units_js, shadowed_intrinsic_calls) are in the 82 and
pass. The whole suite (450 pairs) was not run.

## What is left

- n8n#42117 and n8n#41943's first gate: w9bm's world-decided class, with the two gaps named above.
- three.js#34309: merging w9bf (lane `w9bu-merge-w9bd-w9bf` is merging it). Its `spec.mjs` diff against 4b1d25a936
  also drops w9al's `URL_STRINGS`, so it should not be applied blind.
- Not measured through the bench: lean alone covers the brief's per-id step, and no bench run was made.
