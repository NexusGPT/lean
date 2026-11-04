# w9cz-inputs-from-observation: result

Worker: Claude Fable 5.1 (claude-fable-5-1). No model in any path that finds or writes a finding; the 44 AACR instances
were never read. Lane head d270255727 (+ this file); shared head at start f2ddb887d4, 2c29e5ef69 merged in at 16:31
(`/root/runs/merge-w9aj`, the "before" tree of every comparison below).

## 1. The before-census (static): the units an observed call can reach

Over the easy set (75 instances, 23 parents), the hard set (36 instances, 34 parents), the 8 dev PRs of the new-unit
census (`/root/da-bench/w9by/work/census8`) and the 20 dev PRs of `/root/da-bench/w3/picked.txt`: of the units lean
refused or bounded (`refused:*` coverage; verdict PASS-bounded; NEW with a draw coverage record saying no admitted input),
how many have a repository test file whose imports reach their module (directly; through the repository's own imports
only), how many of the direct ones name the unit's binding (a call by name), and how many are reached by a test the PR
changes. Script: `/root/da-bench/w9cz/work/scripts/census.py` (one blobless checkout at a time, removed after the scan;
an existing checkout read in place), table by `scripts/table.py`, per-parent rows in `census-before/<set>/<parent>.json`.

The census stopped on the disk line: `df -BG /` fell from 45 GB to 32 GB free during the session (not this lane's
files: the work dir stays under 1 GB), and the script refuses a checkout under 41 GB free. Parents scanned are the ones
whose checkout existed (the w9ct lane's hard-set checkouts) or was made before the line. Six hard parents are not
fetchable from GitHub at the record's head (`not our ref`): cline#13816, cline#15243, react#36859, gemini-cli#29612,
typescript-go#3834, three.js#34978.

The table as it stands (the rescan of the reused checkouts was stopped when the disk reached 18 GB free; the parents
counted are the ones scanned by then; `python3 -I /root/da-bench/w9cz/work/scripts/table.py /root/da-bench/w9cz/work/census-before`
rebuilds it from whatever `census-before/` holds):

| set | parents (scanned / failed: not fetchable / failed: disk) | class | units | in tree | a test imports the module (direct) | reaches it through imports only | a direct test names the unit | PR-changed tests reach it |
|---|---|---|---|---|---|---|---|---|
| easy | 1 / 0 / 20 | refused | 7 | 0 | 0 | 0 | 0 | 0 |
| easy | 1 / 0 / 20 | bounded | 0 | 0 | 0 | 0 | 0 | 0 |
| easy | 1 / 0 / 20 | no-admitted | 0 | 0 | 0 | 0 | 0 | 0 |
| easy | | mutated units of the instances | refused none: 4 | | | | | |
| hard | 14 / 0 / 15 | refused | 54 | 52 | 19 | 3 | 9 | 17 |
| hard | 14 / 0 / 15 | bounded | 4 | 4 | 2 | 2 | 0 | 2 |
| hard | 14 / 0 / 15 | no-admitted | 39 | 39 | 34 | 4 | 6 | 34 |
| hard | | mutated units of the instances | checked not a refused/bounded row: 2, no-admitted none: 1, no-admitted reached: 3, refused none: 4, refused reached: 4 | | | | | |
| dev8 | 0 / 0 / 7 | refused | 0 | 0 | 0 | 0 | 0 | 0 |
| dev8 | 0 / 0 / 7 | bounded | 0 | 0 | 0 | 0 | 0 | 0 |
| dev8 | 0 / 0 / 7 | no-admitted | 0 | 0 | 0 | 0 | 0 | 0 |
| dev20 | 0 / 0 / 17 | refused | 0 | 0 | 0 | 0 | 0 | 0 |
| dev20 | 0 / 0 / 17 | bounded | 0 | 0 | 0 | 0 | 0 | 0 |
| dev20 | 0 / 0 / 17 | no-admitted | 0 | 0 | 0 | 0 | 0 | 0 |

Reading the hard set (14 of 34 parents, the ones with a checkout): of 97 refused, bounded or no-admitted units, 55
(57 %) have a test file importing their module directly and 9 more are reached through the repository's own imports;
15 of the direct ones name the unit's binding; 53 are reached by a test the PR itself changes. For the no-admitted
class (the test writer's "no closed call" units) the share is 34 of 39 direct. Of the mutated units of the hard
instances scanned, 7 are reached by a test and 5 are not. The easy row holds one parent (cline#13799, whose refused
units are scripts under `apps/vscode/scripts`, which no test imports). The dev sets were not scanned (every parent
needs a checkout).

Two corrections made during the session, both general: (1) the record's `head_commit` of an instance is the cause
harness's own commit, which GitHub does not serve (`not our ref`), so the PR's `head` and `merge_base` from the
instance file are used, and an existing checkout is reused only when its HEAD is that commit; (2) an alias a
tsconfig the checkout does not hold declares (SvelteKit's generated `.svelte-kit/tsconfig.json`) resolves by the path
suffix it names when exactly one file ends with it. Both are in `census.py` and (2) in `exec/observed.mjs findTests`.


To finish the census when the disk is over 41 GB free: delete the `census-before/<set>/<parent>.json` files whose
`failed` field says `disk:` and run `/root/da-bench/w9cz/work/scripts/census-all.sh` (resumable; one checkout at a
time; ~1 min per parent, n8n ~3 min).

## 2. The mechanism (red first)

`langs/ts/exec/observed.mjs` (new), `exec/new-tests.mjs` (observe mode; QUnit dialect with `assert.async`),
`exec/run.mjs` (inputs 0..k-1 are the observed calls, drawn input j is input k+j with its old seed; `bound.observed`;
the lane B worker runs with vm modules), `pr.mjs` (the PR's tests handed to the lint-refused units' runs and the
callers' runs too), `tests/break.mjs` (three mechanisms), design note `design/w9cz-inputs-from-observation.md`.

Pairs (`langs/ts/tests/pairs/`), each with its repository-style test file beside it:

| pair | unit | shared head f2ddb887d4 | this lane | LEAN_BREAK=w9cz-observed | w9cz-observed-replay | w9cz-observed-stubs |
|---|---|---|---|---|---|---|
| observed_opaque (a type lean cannot read; the test at the boundary the change moves) | rateFor | PASS-bounded | WITNESS, input 0, `observed: {file: candidate.test.ts, test: "rateFor > takes the tier whose minimum the amount reaches"}`, args `[{tiers:[{min:0,rate:1},{min:100,rate:2}]},100]` | PASS-bounded | PASS-bounded | |
| observed_untyped (a JavaScript unit, no declared types, node:test dialect) | firstPast | PASS-bounded | WITNESS, input 0, args `[[{name:a,size:3},{name:b,size:5}],5]` | PASS-bounded | PASS-bounded | |
| observed_stubbed (the test mocks a module around the call: `vi.mock('./rates')`) | total | PASS-bounded | WITNESS, input 0 (parent 5, candidate 8) | PASS-bounded | | PASS-bounded |
| observed_none (the opaque unit, no test) | rateFor | PASS-bounded | PASS-bounded; `bound.observed {calls 0, replayed 0, files []}`; states and search summary byte-equal to the run under LEAN_BREAK=w9cz-observed | | | |
| determinism | observed_opaque twice | | byte-equal (55518 bytes) | | | |

Why the shared head is red: usage shaping draws a record for a type lean cannot read (`{tiers: []}`, `{tiers: handle}`,
`{}`), the search reaches every target branch, and no draw or search meets the amount with a tier's minimum; the test's
value sits on that boundary. (The first fixture draft guarded the body with `Array.isArray`; the base run showed 30 of 30
inputs past the guard, so the story was corrected to the unmet boundary.)

Check lines, verbatim (`node tests/w9cz-inputs-from-observation.mjs`, this lane):

```
PASS observed_opaque lane B rateFor WITNESS: WITNESS
PASS observed_opaque bound.observed.replayed 2: {"calls":2,"replayed":2,"files":["candidate.test.ts"]}
PASS observed_opaque every replayed input names its file and test: [[0,"candidate.test.ts","rateFor > takes the tier whose minimum the amo"],[1,"candidate.test.ts","rateFor > is -1 without tiers"]]
PASS observed_opaque bound.states[0] is the observed call: {"file":"candidate.test.ts","test":"rateFor > takes the tier whose minimum the amount reaches"}
PASS observed_opaque the witness is input 0, the observed call, naming its test: {"input":0,"observed":{"file":"candidate.test.ts","test":"rateFor > takes the tier whose minimum the amount reaches"}}
PASS observed_opaque the witness's args are the test's own values (no handle): [{"tiers":[{"min":0,"rate":1},{"min":100,"rate":2}]},100]
PASS observed_opaque two runs are byte-equal: 55518 bytes
PASS observed_untyped lane B firstPast WITNESS: WITNESS
PASS observed_untyped bound.observed.replayed 2: {"calls":2,"replayed":2,"files":["candidate.test.js"]}
PASS observed_untyped every replayed input names its file and test: [[0,"candidate.test.js","the first entry at the limit"],[1,"candidate.test.js","none past"]]
PASS observed_untyped bound.states[0] is the observed call: {"file":"candidate.test.js","test":"the first entry at the limit"}
PASS observed_untyped the witness is input 0, the observed call, naming its test: {"input":0,"observed":{"file":"candidate.test.js","test":"the first entry at the limit"}}
PASS observed_untyped the witness's args are the test's own values (no handle): [[{"name":"a","size":3},{"name":"b","size":5}],5]
PASS observed_stubbed lane B total WITNESS: WITNESS
PASS observed_stubbed bound.observed.replayed 1: {"calls":1,"replayed":1,"files":["candidate.test.ts"]}
PASS observed_stubbed every replayed input names its file and test: [[0,"candidate.test.ts","total > prices an item at the bulk line "]]
PASS observed_stubbed bound.states[0] is the observed call: {"file":"candidate.test.ts","test":"total > prices an item at the bulk line at the bulk rate"}
PASS observed_stubbed the witness is input 0, the observed call, naming its test: {"input":0,"observed":{"file":"candidate.test.ts","test":"total > prices an item at the bulk line at the bulk rate"}}
PASS observed_stubbed the witness's args are the test's own values (no handle): [{"bulk":3,"items":[{"code":"A","qty":3},{"code":"B","qty":1}]}]
PASS observed_none lane B rateFor PASS-bounded: PASS-bounded
PASS observed_none bound.observed.replayed 0: {"calls":0,"replayed":0,"files":[]}
PASS observed_none states, search and verdict equal the run without the mechanism
every check passed
```

`node tests/w9cz-inputs-from-observation.mjs --break`:

```
PASS observed_opaque under LEAN_BREAK=w9cz-observed (red wanted): PASS-bounded
PASS observed_opaque under LEAN_BREAK=w9cz-observed-replay (red wanted): PASS-bounded
PASS observed_untyped under LEAN_BREAK=w9cz-observed (red wanted): PASS-bounded
PASS observed_untyped under LEAN_BREAK=w9cz-observed-replay (red wanted): PASS-bounded
PASS observed_stubbed under LEAN_BREAK=w9cz-observed (red wanted): PASS-bounded
PASS observed_stubbed under LEAN_BREAK=w9cz-observed-stubs (red wanted): PASS-bounded
every check passed
```

The shared head, the same four pairs through `/root/runs/merge-w9aj/langs/ts/exec/run.mjs` (`--n 30 --no-project`):
`observed_opaque rateFor PASS-bounded`, `observed_untyped firstPast PASS-bounded`, `observed_stubbed total PASS-bounded`,
`observed_none rateFor PASS-bounded` (records in `/root/da-bench/w9cz/work/smoke/*-base.json`).

Pair runner (`node tests/run.mjs --pair <name>`, JOBS=2): observed_opaque `| TOTAL | 3 checks | ALL PASS |`,
observed_untyped `| TOTAL | 3 checks | ALL PASS |`, observed_stubbed `| TOTAL | 3 checks | ALL PASS |`, observed_none
`| TOTAL | 1 checks | ALL PASS |`; unchanged pairs w9cp_imports_map `3 checks ALL PASS`, world_free_this `2 checks ALL
PASS`, jsdoc_this `2 checks ALL PASS`.

`node tests/opaque-unit.mjs --break`: `FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}`, `exit 1` (wanted).

Suites on this tree after the merge of 2c29e5ef69 (`/root/da-bench/w9cz/work/suites2/`, each `exit 0` unless said):
`tests/w9cz-inputs-from-observation.mjs` every check passed, `--break` every check passed (6 red as wanted; rerun after
the depth bound: every check passed); `tests/new-unit-test.mjs`: `new-unit-test: 66 checks, 0 failed`;
`tests/w9co-platform-globals.mjs` exit 0; `tests/opaque-unit.mjs --break` exit 1. Before the merge (f2ddb887d4 +
this lane, `suites/`): `tests/w9bb-hard-ask.mjs`, `w9bd-early-exit.mjs`, `w9bf-reach-limits.mjs`, `w9bm-world-decided.mjs`,
`w9bs-bounded-runs.mjs`, `w9bu-merge.mjs` exit 0; `tests/w9bk-cpu-budget.mjs`: 8 PASS and one FAIL on the first run
(`(no break) | the same run without LEAN_BUDGET_CLOCK stops by the wall clock, as before | … stop {"reason":"worker-timeout"…`
under a load of 75), the rerun alone 9 PASS 0 FAIL and the shared head 9 PASS: load, not the mechanism;
`tests/new-unit-test.mjs` on f2ddb887d4 did not parse (`SyntaxError: Unexpected token '-'` at its line 131, the lead's
statement-lines row; fixed on the shared head in 2c29e5ef69).

`tests/w9ct-behaviour-records.mjs` and `tests/w9cl-untyped-js.mjs` do not exist on the shared head (lanes w9ct and w9cl
are not landed); the observed/drawn mark of each input is the family `observed call` in the unit record's draws and
`bound.states[i].observed`, where w9ct's behaviour record reads its families.

The sandbox writes nothing outside `.lean/`: the observation sets the wrapped module's text as the file's virtual text
(`new-unit.mjs setVirtual`, in memory) and compiles it into a source map of that run alone; no file is written.

## 3. Measurements

### 3.1 The hard pass-bounded ids through `one.py` (shared head vs this lane)

`python3 -I /root/da-bench/w9cz/work/scripts/one.py <tree> <id>` (a copy of w9bx's one.py reading the w9ct lane's blobless
checkouts; n 30, dafny 30 s, the checker's wall cap 900 s), one check at a time, under a load of 50 to 75 on 32 cores;
the shared head tree `/root/runs/merge-w9aj` (f2ddb887d4, 2c29e5ef69 from 16:2x on) and this lane's tree (a24b498ed9).
Raw rows: `/root/da-bench/w9cz/work/ids/hard-ids.jsonl`. `seconds` is wall, not ### 3.3 CPU per side (the observation's cost)

Read by `/usr/bin/time` over `one-keep.py` (the whole process tree of one check: check.mjs, the lane B worker, dafny),
one check at a time, both trees on the same checkout (`/root/da-bench/w9cz/work/ids/cpu-ids.txt`):

| id | shared head CPU (user+sys) | this lane | ratio |
|---|---|---|---|
| three.js#34309~h3 | 19.0 s | 25.1 s | 1.32x (before the depth bound: the second, transitive test file ran 4 tests to no call; with the bound committed in d270255727 it is not run once the direct file recorded calls) |
| svelte#17885~h2 | 61.7 s | 69.1 s | 1.12x |
| n8n#41943~h2 | 120.9 s | 116.0 s | 0.96x (the test files found do not load; the cost is the finding, 0.15 s) |

The bound inside the mechanism: the observation takes at most a quarter of the unit's CPU bound (`OBSERVED_SHARE`,
30 s of 120) and at most twelve files, deeper files only while nearer ones recorded no call; it stops with the reason
in `bound.observed.stopped`. The three largest parents of the quick set were not measured (a battery; the disk line):
run `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree <sha>` and compare per
instance `cpu_s` in `/root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1/cause/instances/<id>/lean/<id>.json` against
`quick-c8eb6a1eef-lead-1`'s, for the three parents with the most units. (### 3.3 CPU per side (the observation's cost)

Read by `/usr/bin/time` over `one-keep.py` (the whole process tree of one check: check.mjs, the lane B worker, dafny),
one check at a time, both trees on the same checkout (`/root/da-bench/w9cz/work/ids/cpu-ids.txt`):

| id | shared head CPU (user+sys) | this lane | ratio |
|---|---|---|---|
| three.js#34309~h3 | 19.0 s | 25.1 s | 1.32x (before the depth bound: the second, transitive test file ran 4 tests to no call; with the bound committed in d270255727 it is not run once the direct file recorded calls) |
| svelte#17885~h2 | 61.7 s | 69.1 s | 1.12x |
| n8n#41943~h2 | 120.9 s | 116.0 s | 0.96x (the test files found do not load; the cost is the finding, 0.15 s) |

The bound inside the mechanism: the observation takes at most a quarter of the unit's CPU bound (`OBSERVED_SHARE`,
30 s of 120) and at most twelve files, deeper files only while nearer ones recorded no call; it stops with the reason
in `bound.observed.stopped`. The three largest parents of the quick set were not measured (a battery; the disk line):
run `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree <sha>` and compare per
instance `cpu_s` in `/root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1/cause/instances/<id>/lean/<id>.json` against
`quick-c8eb6a1eef-lead-1`'s, for the three parents with the most units. below, 3.3).

| id | tree | verdict | lane B | wall | lane B bound |
|---|---|---|---|---|---|
| n8n#42766~h1 wrapSpecialValuesForGuest | shared head | ASK | ASK | 26 s | harness: `pending: lane B (input 1): Method Set.prototype.values called on incompatible receiver #<Set>` (the frozen record at ba9f05c29a said PASS-bounded: a regression of a later lane, not this one) |
| n8n#42766~h1 | lane | ASK | ASK | 50 s | the same harness stop, before any observed input |
| node#66154~h2 readableStreamPipeTo | shared head | PASS-bounded | PASS-bounded | 163 s | reached body 30; search tried 8, reached 0 of 5 targets, stop wall-time bound; unreached 1613, 1615, 1623 |
| node#66154~h2 | lane | PASS-bounded | PASS-bounded | 487 s | the same (search tried 7); no observed call joined: the observation walks node's whole tree (the module's package folder is the repository) and its test files load the repository's own `common` harness, which the sandbox does not run; the wall is the observation's share under load |
| three.js#34309~h3 USDAParser._extractPrimData | shared head | WITNESS | WITNESS | 58 s | reached body 30; the search found it: tried 30, kept 1, reached 28 of 30 targets, unreached 693 (the frozen record at ba9f05c29a: PASS-bounded) |
| three.js#34309~h3 | lane | WITNESS | WITNESS | 60 s | reached body 40 (10 observed calls from `test/unit/addons/loaders/USDLoader.tests.js`, the QUnit dialect, plus the 30 draws); every one of the 30 target branches reached by the inputs alone, the search never ran (tried 0), nothing unreached |
| n8n#41943~h2 WorkflowExecute.handleNodeErrorOutput | shared head | PASS-bounded | PASS-bounded | 151 s | reached body 30; search tried 30, reached 0 of 20; unreached 3072..3104 |
| n8n#41943~h2 | lane | PASS-bounded | PASS-bounded | 300 s | the same; 7 direct and 4 transitive test files found, none yields a call: three need `nodes-base/dist` (a build output the checkout lacks), two mock a module with a factory that takes the original (not modelled), one runs 16 tests that never call the method, one loads no further |
| svelte#17885~h2 push | shared head | PASS-bounded | PASS-bounded | 120 s | reached body 30; 4 targets all reached by the draws |
| svelte#17885~h2 | lane | PASS-bounded | PASS-bounded | 113 s | reached body 32: 2 observed calls (of 96 recorded from `tests/signals/test.ts`, the rest equal by value: `push({}, …)` with a function handle) joined; the mutation swaps two assignments to module state no observation reads back |
| n8n#42608~h2 OAuth2CredentialController.handleCallback | both | not run | | | no checkout of n8n#42608 exists and the disk line forbids one: `python3 -I /root/da-bench/w9cz/work/scripts/census.py --set hard --out /tmp/x --only n8n-io__n8n#42608 --keep n8n-io__n8n#42608` makes it (blobless, ~1 GB) when `df` shows over 41 GB, then `python3 -I /root/da-bench/w9cz/work/scripts/one.py <tree> "n8n-io__n8n#42608~h2"` on both trees |

Reading: of the five ids that ran, none flips verdict between the trees; the one WITNESS (three.js) the shared head
already finds by its search, and on this lane the observed calls reach every target branch so the search is not needed
at all. Two ids cost the observation's share of wall under load with no call recorded (node, n8n#41943): the record
says why per file (`bound.observed.files[].note`).

What the observation finds on these parents, by hand (`scripts/obs.mjs`, ### 3.3 CPU per side (the observation's cost)

Read by `/usr/bin/time` over `one-keep.py` (the whole process tree of one check: check.mjs, the lane B worker, dafny),
one check at a time, both trees on the same checkout (`/root/da-bench/w9cz/work/ids/cpu-ids.txt`):

| id | shared head CPU (user+sys) | this lane | ratio |
|---|---|---|---|
| three.js#34309~h3 | 19.0 s | 25.1 s | 1.32x (before the depth bound: the second, transitive test file ran 4 tests to no call; with the bound committed in d270255727 it is not run once the direct file recorded calls) |
| svelte#17885~h2 | 61.7 s | 69.1 s | 1.12x |
| n8n#41943~h2 | 120.9 s | 116.0 s | 0.96x (the test files found do not load; the cost is the finding, 0.15 s) |

The bound inside the mechanism: the observation takes at most a quarter of the unit's CPU bound (`OBSERVED_SHARE`,
30 s of 120) and at most twelve files, deeper files only while nearer ones recorded no call; it stops with the reason
in `bound.observed.stopped`. The three largest parents of the quick set were not measured (a battery; the disk line):
run `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree <sha>` and compare per
instance `cpu_s` in `/root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1/cause/instances/<id>/lean/<id>.json` against
`quick-c8eb6a1eef-lead-1`'s, for the three parents with the most units. of the finding + the run):

| parent, unit | test files reaching the module | calls recorded | finding + run |
|---|---|---|---|
| three.js#34309, USDAParser._extractPrimData | 1 direct (USDLoader.tests.js), 1 transitive (USDZExporter.tests.js) | 10 (the loader test's parsed USDA data, by value, no handle) | 0.2 s find; the run under 1 s |
| svelte#17885, push | 1 direct (tests/signals/test.ts), 111 transitive (12 run: most do not load: `Window is not defined`, `HTMLElement is not defined`, a Svelte-only module) | 96 | 0.6 s find |
| n8n#41943, WorkflowExecute.handleNodeErrorOutput | 7 direct, 4 transitive | 0 (reasons above) | 0.15 s find |


### 3.2 The easy miss three.js#35267~m3 (getPointShadowDepthFn, constructor arguments of an opaque JSDoc type)

Not run: its parent three.js#35267 has no checkout on this machine and the disk line forbids one. To run when `df`
shows over 41 GB free: `python3 -I /root/da-bench/w9cz/work/scripts/census.py --set easy --out /tmp/x --only
mrdoob__three.js#35267 --keep mrdoob__three.js#35267` (makes `/root/da-bench/w9cz/work/checkouts/mrdoob__three.js#35267`),
then the candidate-only easy path as the checker runs it (`harness/instruments_lean.py`, or `cause.py` on the instance)
on both trees. Static expectation from the hard parent's three.js checkout: `src/nodes/lighting/PointShadowNode.js` has
no file under `test/unit` importing it (three.js's unit tests cover `src/` sparsely and `nodes/` not at all), so the row
would say `bound.observed.calls 0` and stay as it is; the lane does not claim it.


### 3.3 CPU per side (the observation's cost)

Read by `/usr/bin/time` over `one-keep.py` (the whole process tree of one check: check.mjs, the lane B worker, dafny),
one check at a time, both trees on the same checkout (`/root/da-bench/w9cz/work/ids/cpu-ids.txt`):

| id | shared head CPU (user+sys) | this lane | ratio |
|---|---|---|---|
| three.js#34309~h3 | 19.0 s | 25.1 s | 1.32x (before the depth bound: the second, transitive test file ran 4 tests to no call; with the bound committed in d270255727 it is not run once the direct file recorded calls) |
| svelte#17885~h2 | 61.7 s | 69.1 s | 1.12x |
| n8n#41943~h2 | 120.9 s | 116.0 s | 0.96x (the test files found do not load; the cost is the finding, 0.15 s) |

The bound inside the mechanism: the observation takes at most a quarter of the unit's CPU bound (`OBSERVED_SHARE`,
30 s of 120) and at most twelve files, deeper files only while nearer ones recorded no call; it stops with the reason
in `bound.observed.stopped`. The three largest parents of the quick set were not measured (a battery; the disk line):
run `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree <sha>` and compare per
instance `cpu_s` in `/root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1/cause/instances/<id>/lean/<id>.json` against
`quick-c8eb6a1eef-lead-1`'s, for the three parents with the most units.

### 3.4 The quick set

Not run: a battery, and `df -BG /` showed 30 to 18 GB free from 16:03 on (the stop line is 40 GB). When the disk is
back over 40 GB and `/root/runs/LIFT` exists and no other quick run is going (`ls /root/da-bench/lead-quick/hour/`
shows no folder without `hour.md`): `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree
$(git -C /root/lanes/w9cz-inputs-from-observation/tree rev-parse --short HEAD)` then
`python3 -I /root/runs/gate-decide.py /root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1 /root/da-bench/lead-quick/hour/quick-c8eb6a1eef-lead-1`
(MOVE wanted).

### 3.5 The after-census

The observation-only after-census (`scripts/obs-census.py`: per refused/bounded unit of a scanned parent, the test
files found, the calls recorded, the reasons a file did not run; no verdict) was queued behind the rescan and
stopped with it before writing a row. To run: `python3 -I /root/da-bench/w9cz/work/scripts/obs-census.py hard
/root/da-bench/w9cz/work/census-after/hard.jsonl` (one process at a time, about 1 to 30 s per unit). The verdict
column needs the differential on every such unit (a battery).

## 4. What landed and what did not

- Landed: the mechanism, four pairs red on the shared head and green here, three breaks red, byte-equal reruns, the
  design note, the census script and its partial table.
- Not run on this session (the disk line, 32 GB free at the end, under the 40 GB stop): the rest of the census, the
  easy miss three.js#35267~m3 and the hard id n8n#42608~h2 (their parents need a checkout), the ### 3.3 CPU per side (the observation's cost)

Read by `/usr/bin/time` over `one-keep.py` (the whole process tree of one check: check.mjs, the lane B worker, dafny),
one check at a time, both trees on the same checkout (`/root/da-bench/w9cz/work/ids/cpu-ids.txt`):

| id | shared head CPU (user+sys) | this lane | ratio |
|---|---|---|---|
| three.js#34309~h3 | 19.0 s | 25.1 s | 1.32x (before the depth bound: the second, transitive test file ran 4 tests to no call; with the bound committed in d270255727 it is not run once the direct file recorded calls) |
| svelte#17885~h2 | 61.7 s | 69.1 s | 1.12x |
| n8n#41943~h2 | 120.9 s | 116.0 s | 0.96x (the test files found do not load; the cost is the finding, 0.15 s) |

The bound inside the mechanism: the observation takes at most a quarter of the unit's CPU bound (`OBSERVED_SHARE`,
30 s of 120) and at most twelve files, deeper files only while nearer ones recorded no call; it stops with the reason
in `bound.observed.stopped`. The three largest parents of the quick set were not measured (a battery; the disk line):
run `bash /root/runs/quick-branch.sh w9cz /root/lanes/w9cz-inputs-from-observation/tree <sha>` and compare per
instance `cpu_s` in `/root/da-bench/lead-quick/hour/quick-w9cz-<sha>-1/cause/instances/<id>/lean/<id>.json` against
`quick-c8eb6a1eef-lead-1`'s, for the three parents with the most units.-per-side battery
  on the three largest parents, the quick set. The exact commands are in sections 1 and 3.
