# w9cr-strictness-of-the-repository: result

Lane w9cr, branch `lane/w9cr-strictness-of-the-repository` from c8eb6a1eef. Design: `langs/ts/design/w9cr-strictness-of-the-repository.md`.
Work, scripts and raw data: `/root/da-bench/w9cr-strictness-of-the-repository/work` (`scripts/census.sh`, `scripts/census-one.mjs`,
`scripts/tally.py`, `scripts/records_census.py`, `scripts/one.py`, `scripts/co.py`).

## 1. Census (before any code)

**Units.** The hard set's 36 mutated units (each at its PR head with its `mutant.patch`) and every unit row of the 8 dev
PRs w9al measured (n8n#42112, svelte#18881, three.js#34585, gemini-cli#26655, cline#13827, n8n#42174, immich#32498,
react#36786; 148 units), the manifest w9cf built (`manifest.jsonl`, copied). One checkout state at a time, nice 15, heap 3 GB.

**Method.** For each unit, lean's own lint of the file (project-aware, as check.mjs reads it), the unit's findings whose
rule is `ts-strict`, or `unresolved-module` with a lib/target/types code. For each such diagnostic, whether the repository's
own reading raises it: a program over the same roots and host with the covering tsconfig's own `strict`,
`noImplicitReturns`, `allowJs`, `checkJs` (lean's overrides removed), same code on the same line. A control program at
lean's flags over the same host must raise it too (column "control"). The repository's own `tsc -p` could not be run as
such: no checkout has an install (no `node_modules` anywhere, and /root has under 60 GB free), so the comparison holds the
environment fixed and varies only the options, which is the question of this lane.

**Table 1: units refused, by set (lean c8eb6a1eef → this branch)**

| set | units | refused ts-strict, before | after | refused unresolved-module with a lib/types code, before | after |
|---|---|---|---|---|---|
| hard | 36 | 10 | 8 | 2 | 2 |
| dev (8 PRs) | 148 | 14 | 14 | 3 | 3 |
| all | 184 | 24 | 22 | 5 | 5 |

**Table 2: the ts-strict diagnostics before (all 184 units), and whether the repository's own options raise them**

| rule | TS code | diagnostics | units | repository raises | repository does not | no tsconfig covers the file |
|---|---|---|---|---|---|---|
| ts-strict | TS2339 | 24 | 9 | 17 | 3 (node `lib/`, checkJs false) | 4 (three.js) |
| ts-strict | TS8010 | 13 | 8 | 0 | 0 | 13 (react, Flow annotations in .js) |
| ts-strict | TS2554 | 4 | 4 | 0 | 1 (node) | 3 (three.js) |
| ts-strict | TS2741 | 2 | 1 | 2 | 0 | 0 |
| ts-strict | TS2550 | 1 | 1 | 1 | 0 | 0 |
| ts-strict | TS2867 | 1 | 1 | 1 (no install: `Bun` is TS2304's variant) | 0 | 0 |
| ts-strict | TS2693 | 1 | 1 | 0 | 0 | 1 |
| ts-strict | TS2540 | 1 | 1 | 0 | 0 | 1 |
| ts-strict | TS2344 | 1 | 1 | 0 (control mismatch: the census host, not the flags; the repository is strict) | 1 | 0 |
| ts-strict | TS2739 | 1 | 1 | 1 | 0 | 0 |
| ts-strict | TS2345 | 1 | 1 | 1 | 0 | 0 |
| ts-strict | TS2322 | 1 | 1 | 0 | 1 (node) | 0 |
| unresolved-module | TS2591 | 6 | 4 | 6 | 0 | 0 |
| unresolved-module | TS2580 | 1 | 1 | 1 | 0 | 0 |

Reading: where a tsconfig covers the file, the repository's own flags raise 30 of the 36 diagnostics, all of them in
the same checkout without an install (a member of a base class from a package that is not there, a property the
mutant left out). Only one unit's diagnostics are lean's strictness beyond the repository's: node#66154~h2
`readableStreamPipeTo` (`lib/internal/webstreams/readablestream.js`, node's tsconfig `checkJs: false`, 5 diagnostics).
21 diagnostics sit in files no tsconfig covers (react's Flow files, three.js): the repository states no options there.

**The hard run's own rows** (`/root/da-bench/hour/hard-c509c4c9a9-da44f7c3da13-1`, lean c509c4c9a9, pr.mjs's reading of
the PR, `scripts/records_census.py`): 254 unit rows, 16 `refused:ts-strict`, 8 `refused:unresolved-module` with TS2705.
The census does not see the TS2705 rows, because they come from how pr.mjs reads options, not from strictness:

- Checkmate#3288~h1 `Settings` (`client/src/Pages/Settings/index.jsx`): the nearest `client/tsconfig.json` is a solution
  (`"files": []`, references `tsconfig.app.json`); read as the file's project it has no target (ES5) → TS2705.
- n8n#41805~h1 (4 rows), n8n#41890~h1 (2), n8n#41951~h1 (1): pr.mjs reads the head from a source snapshot that held
  `package.json` and `tsconfig*.json` but not `pnpm-workspace.yaml`; `extends: "@n8n/typescript-config/..."` then does
  not resolve (TS6053), the options fall to TypeScript's defaults (ES5) → TS2705 on every async function.
- 2 `ts-strict` rows are TS2304's install-types variants: cline#14303~h1 `Bun` (TS2867), n8n#41825~h3 `describe` (TS2593).
- svelte#17885~h2 `push` (TS2741, property `r` missing): not strictness. pr.mjs writes the merge base's text of
  `context.js` beside the head file and types it against the head's `types.d.ts`; the PR added the required field `r`
  to both. The repository's own config (strict, checkJs) raises the same error on that mixed reading. The fix belongs
  in pr.mjs's parent reading (the base text should resolve the base's neighbours): lane w9cj's file, not done here.

The calibration fire table's class `rule:ts-strict` (1096 records, 266 dev PRs) carries no per-code breakdown
(`fire.json` holds counts only), so its split into these causes is not measured here.

## 2. The mechanism

Four parts, each with its break (design note for the full argument):

| part | where | break |
|---|---|---|
| the covering project: nearest tsconfig if its own specs cover the file, else the referenced project that does | `project-config.mjs` (new), used by every config lookup | `project-lookup` |
| a diagnostic the repository's own checking flags do not raise is advice, not a ts-strict refusal; the program the translator reads stays strict | `common.mjs repositoryRaises`, `lint/lint.mjs` (3 lines) | `repository-strictness` |
| TS2304's install-types/lib variants (2581, 2582, 2592, 2593, 2712, 2867, 2868 added), read off the compiler's table | `common.mjs RESOLUTION_CODES` | `name-family` |
| the source snapshot holds `pnpm-workspace.yaml` | `ci/supervise.mjs materializeSources` | `snapshot-workspace` |

What stays refused: lean's own rules (`untyped-js` for a drawn parameter with no type, `type-assertion`,
`unsupported-member`, `implicit-this`), and every diagnostic the repository's own options raise.

**pr.mjs** (lane w9cj holds it): two lines, the import and the hook in `sharedReadings`:

```diff
+import { projectConfigOf } from './project-config.mjs'; // the tsconfig that covers a file (lane w9cr)
@@ function sharedReadings(files, project) {
-    const cfg = project === false ? '' : typeof project === 'string' ? path.resolve(project) : (ts.findConfigFile(path.dirname(abs), ts.sys.fileExists, 'tsconfig.json') ?? '');
+    const cfg = project === false ? '' : typeof project === 'string' ? projectConfigOf(abs, project) : (projectConfigOf(abs) ?? '');
```

### Checks, verbatim

Pairs (`cd langs/ts && LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 node tests/run.mjs --pair <name>`), on this branch:

```
| pair | repo_null_checks | theorem generated         | PASS |             | ok
| pair | repo_null_checks | Equal_twice proved        | PASS |             | proved
| pair | repo_null_checks | Equal_shout proved        | PASS |             | proved
| pair | repo_null_checks | Equal_late not proved     | PASS |             | not proved
| pair | repo_null_checks | lane B twice PASS-bounded | PASS |             | PASS-bounded
| pair | repo_null_checks | lane B shout PASS-bounded | PASS |             | PASS-bounded
| pair | repo_null_checks | lane B late WITNESS       | PASS |             | WITNESS
| TOTAL | 7 checks | ALL PASS |
| pair | repo_types_global | theorem generated          | PASS |             | ok
| pair | repo_types_global | Equal_size_of proved       | PASS |             | proved
| pair | repo_types_global | Equal_kind_of not proved   | PASS |             | not proved
| pair | repo_types_global | lane B sizeOf PASS-bounded | PASS |             | PASS-bounded
| pair | repo_types_global | lane B kindOf WITNESS      | PASS |             | WITNESS
| TOTAL | 5 checks | ALL PASS |
| pair | repo_lib_promise | theorem generated                                                                      | PASS |             | ok
| pair | repo_lib_promise | Equal_joined proved                                                                    | PASS |             | proved
| pair | repo_lib_promise | Equal_greet not proved                                                                 | PASS |             | not proved
| pair | repo_lib_promise | Equal_note_constructor proved                                                          | PASS |             | proved
| pair | repo_lib_promise | Equal_made proved                                                                      | PASS |             | proved (canonical heap)
| pair | repo_lib_promise | break project-lookup: Equal_made flips to not proved (the mechanism is what proves it) | PASS |             | not proved under LEAN_BREAK=project-lookup: the mechanism is what proves it
| pair | repo_lib_promise | lane B joined PASS-bounded                                                             | PASS |             | PASS-bounded
| pair | repo_lib_promise | lane B greet WITNESS                                                                   | PASS |             | WITNESS
| pair | repo_lib_promise | lane B Note.constructor PASS-bounded                                                   | PASS |             | PASS-bounded
| pair | repo_lib_promise | lane B made PASS-bounded                                                               | PASS |             | PASS-bounded
| TOTAL | 10 checks | ALL PASS |
| pair | repo_check_js | theorem generated         | PASS |             | ok
| pair | repo_check_js | Equal_shout proved        | PASS |             | proved
| pair | repo_check_js | Equal_whisper not proved  | PASS |             | not proved
| pair | repo_check_js | lane B shout PASS-bounded | PASS |             | PASS-bounded
| pair | repo_check_js | lane B whisper WITNESS    | PASS |             | WITNESS
| TOTAL | 5 checks | ALL PASS |
| pair | repo_drawn_untyped | candidate.js area PASS-bounded (lane A untyped-js) | PASS |             | {"verdict":"PASS-bounded","laneA":"22  untyped-js  parameter `r` of a JavaScript unit has no declared type; declare it (a JSDoc `@param {T} r` or TypeScript) or ask --any-type for a proposed type"}
| TOTAL | 1 checks | ALL PASS |
```

The same pairs on c8eb6a1eef (a `git archive` of c8eb6a1eef, the pair folders copied in; break rows removed, since
c8eb6a1eef does not register the mechanisms):

```
| pair | repo_null_checks | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-2m6Ciz/pair_repo_null_checks/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
| pair | repo_types_global | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-PBfwJp/pair_repo_types_global/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
| pair | repo_lib_promise | theorem generated                    | PASS |             | ok
| pair | repo_lib_promise | Equal_joined proved                  | PASS |             | proved
| pair | repo_lib_promise | Equal_greet not proved               | PASS |             | not proved
| pair | repo_lib_promise | Equal_note_constructor proved        | PASS |             | proved
| pair | repo_lib_promise | Equal_made proved                    | FAIL |             | not proved
| pair | repo_lib_promise | lane B joined PASS-bounded           | PASS |             | PASS-bounded
| pair | repo_lib_promise | lane B greet WITNESS                 | PASS |             | WITNESS
| pair | repo_lib_promise | lane B Note.constructor PASS-bounded | PASS |             | PASS-bounded
| pair | repo_lib_promise | lane B made PASS-bounded             | FAIL |             | WITNESS
| TOTAL | 9 checks | 2 FAILED |
| pair | repo_check_js | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-FniBJ8/pair_repo_check_js/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
| pair | repo_drawn_untyped | candidate.js area PASS-bounded (lane A untyped-js) | PASS |             | {"verdict":"PASS-bounded","laneA":"22  untyped-js  parameter `r` of a JavaScript unit has no declared type; declare it (a JSDoc `@param {T} r` or TypeScript) or ask --any-type for a proposed type"}
| TOTAL | 1 checks | ALL PASS |
```

Break rows: `repo_lib_promise`'s `project-lookup` row is a pair break row (above, PASS). The other three mechanisms
refuse at the lint, so under the break the translator writes no file and a pair break row has no theorem to read
(tests/run.mjs counts a lost proof only where the broken run still yields a theorem); their breaks are
`tests/w9cr-strictness.mjs --break`, the w9bb convention:

```
| project-lookup | a file under a solution tsconfig is read with the referenced project that covers it | tsconfig.app.json; TS2705 none | PASS |
| repository-strictness | a diagnostic only lean's strict raises is advice; the repository's own type errors and lean's rules stay | strict false: refused none, advised ts-strict:2454@8 ts-strict:2322@12 ts-strict:2454@19; checkJs false: refused none; controls: TS2322 string to number ts-strict:2322@2, untyped-js:-@6 | PASS |
| name-family | Bun (TS2867) is the environment's opaque handle, not a ts-strict refusal | unresolved-module(handle)@6 unresolved-module(handle)@10 | PASS |
| snapshot-workspace | the snapshot pr.mjs reads holds pnpm-workspace.yaml: a tsconfig extending a workspace package keeps its target | snapshot holds pnpm-workspace.yaml; TS2705 none | PASS |
w9cr-strictness: 4 checks, 0 failed

| project-lookup | a file under a solution tsconfig is read with the referenced project that covers it | LEAN_BREAK=project-lookup: tsconfig.json; TS2705 unresolved-module:2705@5 unresolved-module:2705@11 | RED as it must be |
| repository-strictness | a diagnostic only lean's strict raises is advice; the repository's own type errors and lean's rules stay | LEAN_BREAK=repository-strictness: strict false: refused ts-strict:2454@8 ts-strict:2322@12 ts-strict:2454@19, advised none; checkJs false: refused ts-strict:2322@11 ts-strict:2322@21; controls: TS2322 string to number ts-strict:2322@2, untyped-js:-@6 | RED as it must be |
| name-family | Bun (TS2867) is the environment's opaque handle, not a ts-strict refusal | LEAN_BREAK=name-family: ts-strict@6 ts-strict@10 | RED as it must be |
| snapshot-workspace | the snapshot pr.mjs reads holds pnpm-workspace.yaml: a tsconfig extending a workspace package keeps its target | LEAN_BREAK=snapshot-workspace: snapshot lacks pnpm-workspace.yaml; TS2705 unresolved-module:2705@1 | RED as it must be |
w9cr-strictness --break: 4 checks, 0 failed
```

Neighbours (`TMPDIR` under the work dir, nice 15):

```
opaque-unit --break exit 1
new-unit-test: 65 checks, 0 failed
tests/new-unit-test.mjs exit 0
| w9bb-source-nul | a TypeScript file with a raw NUL in a template literal is text, its changed unit listed | exit 0; bridge.ts: wrap checked PASS-bounded; blob.bin, declared.ts: blob.bin artifact:binary, declared.ts artifact:binary | PASS |
| w9bb-runner-bound | a runner waiting without CPU outlives its budget; a spinning one stops at its CPU bound, the reason naming it | waiting child: exit 0, {"verdict":"NEW"}; spinning child: runner-bound: the candidate runner passed its CPU-time bound of 1 s (max(30 s, (n 2 + 78 trial runs) x 100 ms + 10 s)) after 2 s of wall time and 2 s of CPU time, one-minute load 45.6 on 32 cores | PASS |
| w9bb-runner-late-errors | a rejection the new unit left unawaited is its late-error record, not the runner's exit | NEW, a late-error record | PASS |
w9bb-hard-ask: 7 checks, 0 failed
tests/w9bb-hard-ask.mjs exit 0
| budget-clock-cpu | a run of spinning units under --time-budget 8 --unit-seconds 4 runs the first and stops on its group's CPU, the reason naming the clock | exit 0, 27 s of wall; stop {"reason":"time-budget (cpu 26 s of 8, wall 26 s, load 66 on 32 cores)","reached":1,"total":3,"clock":"cpu","cpuSeconds":26,"wallSeconds":26,"load":66.4,"cores":32} | PASS |
| (no break) | the same run without LEAN_BUDGET_CLOCK stops by the wall clock, as before | exit 0; stop {"reason":"time-budget","reached":1,"total":3,"clock":"wall","cpuSeconds":20,"wallSeconds":21,"load":78.5,"cores":32} | PASS |
| budget-clock-worker | a supervised child that sleeps 4 s burning no CPU outlives a deadline of 2 s | worker exit {"state":"incomplete-artifact","exit":0,"signal":null} | PASS |
| budget-clock-worker | a supervised child that spins (with a spinning child of its own) is killed at 2 s of the group's CPU, its child with it | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"cpu","reason":"worker-timeout (cpu 6 s of 2, wall 3 s, load 85 on 32 cores)","cpuSeconds":6,"wallSeconds":3,"load":85.3,"cores":32}; its spinning child killed; 4 s of wall | PASS |
| budget-clock-worker | a supervised child that sleeps on is stopped by the stall guard (3 s here), not by its deadline | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"stall","reason":"worker-stalled (cpu 0 s in 3 s of wall, under 1 s; cpu 0 s of 100, wall 3 s, load 85 on 32 cores)","cpuSeconds":0,"wallSeconds":3,"load":85.3,"cores":32}; 3 s of wall | PASS |
w9bk-cpu-budget: 9 checks, 0 failed
tests/w9bk-cpu-budget.mjs exit 0
w9bm-world-decided: 26 checks, 0 failed
tests/w9bm-world-decided.mjs exit 0
tests/w9bs-bounded-runs.mjs exit 0
```

## 3. Measurements

### The three ids, w9bx's runner (`scripts/one.py`, a copy of `/root/da-bench/w9bx/work/scripts/one.py` reading checkouts under this lane's work dir; LEAN_Z3 4.12.1, LC_ALL=C)

| id | c8eb6a1eef | 9b49ba5e6f (this branch) | what the hard run's pr.mjs row said (lean c509c4c9a9) |
|---|---|---|---|
| sveltejs__svelte#17885~h2 | PASS-bounded | PASS-bounded | translate refused: TS2741, a mixed-revision reading in pr.mjs, not strictness (section 1) |
| n8n-io__n8n#41805~h1 | WITNESS | WITNESS | recover NEW, refused:unresolved-module TS2705 (the snapshot without pnpm-workspace.yaml) |
| cline__cline#14303~h1 | WITNESS | WITNESS | compressRemoteHelper NEW, refused:ts-strict TS2867 |

check.mjs (the runner's path) was never blocked on these three: lane B decides them on both trees, so the verdicts do not
move. Their refusals sit in pr.mjs's unit rows (the hour pipeline), which this runner does not read. On the lint
those rows read, measured directly: cline's `compressRemoteHelper` goes from `ts-strict TS2867` to
`unresolved-module TS2867` with `handle: true` (census after, below), and n8n's TS2705 needs the pr.mjs snapshot,
which tests/w9cr-strictness.mjs `snapshot-workspace` reproduces (TS2705 with the break, none without).

Verbatim, c8eb6a1eef:
```
{"id": "sveltejs__svelte#17885~h2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "every target branch reached by the draws", "targets": 4, "tried": 0}, "unreached": []}, "reason": "", "seconds": 40.8, "verdict": "PASS-bounded"}
exit 0
{"id": "n8n-io__n8n#41805~h1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 2, "reachedByDraws": 2, "stop": "every target branch reached by the draws", "targets": 2, "tried": 0}, "unreached": []}, "reason": "", "seconds": 19.1, "verdict": "WITNESS"}
exit 0
{"id": "cline__cline#14303~h1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "every target branch reached by the draws", "targets": 4, "tried": 0}, "unreached": []}, "reason": "", "seconds": 7.2, "verdict": "WITNESS"}
exit 0
```
Verbatim, this branch:
```
{"id": "sveltejs__svelte#17885~h2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "every target branch reached by the draws", "targets": 4, "tried": 0}, "unreached": []}, "reason": "", "seconds": 91.0, "verdict": "PASS-bounded"}
exit 0
{"id": "n8n-io__n8n#41805~h1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 2, "reachedByDraws": 2, "stop": "every target branch reached by the draws", "targets": 2, "tried": 0}, "unreached": []}, "reason": "", "seconds": 74.4, "verdict": "WITNESS"}
exit 0
{"id": "cline__cline#14303~h1", "laneB": "WITNESS", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 4, "reachedByDraws": 4, "stop": "every target branch reached by the draws", "targets": 4, "tried": 0}, "unreached": []}, "reason": "", "seconds": 39.1, "verdict": "WITNESS"}
exit 0
```

### The census after the change (same units, same method, lean 9b49ba5e6f): refusals left, by TS code

Table 1 above has the counts (ts-strict units 24 → 22: hard 10 → 8, dev 14 → 14). The units that moved:

- cline#14303~h1 `compressRemoteHelper`: ts-strict [2867] → none; unresolved-module [2580] → [2867, 2580], both handles.
- node#66154~h2 `readableStreamPipeTo`: ts-strict [2339, 2339, 2339, 2554, 2322] → none; still refused by lean's own
  rules (untyped-js, global-read, definite-assignment, unsupported-call, promise). No unit is freed outright.

Left, all 184 units: TS2339 21 (17 the repository raises, 4 three.js with no tsconfig), TS8010 13 (react, no tsconfig),
TS2554 3 (three.js), TS2741 2, TS2550 1, TS2693 1, TS2540 1, TS2344 1 (n8n#42349~h3: the census's control program
does not raise it either, a host difference; the repository is strict, so not lean's strictness), TS2739 1, TS2345 1;
unresolved-module TS2591 6, TS2580 1, TS2867 1. Where a tsconfig covers the file, no ts-strict diagnostic remains that
the repository's own flags do not raise.

### The quick set: NOT MEASURED (stopped on the disk line)

The baseline on c8eb6a1eef started at 08:30 (`quick-base-stopped.log`: 3 of 27 sides done). During it, / showed
38 GB free (the run itself held under 1 GB; the pressure came from elsewhere). Per the lane's rule I stopped my
process tree, removed everything large I had made, and reported on the channel. The flips are not measured. To
measure, with /root/runs/LIFT present and / over 40 GB plus the run's need:

```
W=/root/da-bench/w9cr-strictness-of-the-repository/work
git -C /root/lean worktree add --detach $W/lean-base-wt c8eb6a1eef
cd /root/runs/truth-main/research/open-code-review/d3
nice -n 15 python3 -I bench/hour.py --set quick --lean $W/lean-base-wt --name w9cr-quick-base --jobs 2 --no-lock   --work $W/hour-work --out $W/hour-out --floor-gb 41 --renice 15
nice -n 15 python3 -I bench/hour.py --set quick --lean /root/lanes/w9cr-strictness-of-the-repository/tree --name w9cr-quick-head   --jobs 2 --no-lock --work $W/hour-work --out $W/hour-out --floor-gb 41 --renice 15 --compare w9cr-quick-base
# the pr.mjs rows of the three ids, both trees (n8n#41805 is a giant parent):
nice -n 15 python3 -I bench/hour.py --set hard --only 'sveltejs__svelte#17885~h2,n8n-io__n8n#41805~h1,cline__cline#14303~h1'   --lean <tree> --name w9cr-three-<base|head> --jobs 2 --no-lock --work $W/hour-work --out $W/hour-out --floor-gb 41 --renice 15
```
(hour.py sets each lean heap from free RAM, 31 GB here, and has no flag to hold it to the lane's 3 GB.)

### Before / after

| measure | c8eb6a1eef | 9b49ba5e6f |
|---|---|---|
| census: units refused ts-strict (184) | 24 | 22 |
| census: ts-strict diagnostics the repository's own flags do not raise, covered files | 6 (5 node, 1 host artifact) | 1 (the host artifact) |
| pairs repo_null_checks / repo_types_global / repo_check_js | no translation (lint refuses) | 7/7, 5/5, 5/5 |
| pair repo_lib_promise | 7/9 (made: not proved, WITNESS) | 10/10 |
| pair repo_drawn_untyped (control) | 1/1 | 1/1 |
| three ids (one.py) | PASS-bounded, WITNESS, WITNESS | PASS-bounded, WITNESS, WITNESS |
| quick set flips | not measured | not measured |


## 4. After merging the shared head ba9f05c29a (merge 00102691da; conflicts in tests/break.mjs, typed.mjs, lint/directives.mjs, both sides kept)

```
w9cr-strictness exit 0
w9cr-strictness --break exit 0
opaque-unit --break exit 1
tests/new-unit-test.mjs exit 0
| budget-clock-cpu | a run of spinning units under --time-budget 8 --unit-seconds 4 runs the first and stops on its group's CPU, the reason naming the clock | exit 0, 211 s of wall; stop {"reason":"time-budget (cpu 29 s of 8, wall 210 s, load 104 on 32 cores)","reached":1,"total":3,"clock":"cpu","cpuSeconds":29,"wallSeconds":210,"load":103.8,"cores":32} | PASS |
| (no break) | the same run without LEAN_BUDGET_CLOCK stops by the wall clock, as before | exit 0; stop {"reason":"worker-timeout","clock":"wall","guard":"wall","cpuSeconds":null,"wallSeconds":null,"load":null,"cores":null} | FAIL |
| budget-clock-worker | a supervised child that sleeps 4 s burning no CPU outlives a deadline of 2 s | worker exit {"state":"incomplete-artifact","exit":0,"signal":null} | PASS |
| budget-clock-worker | a supervised child that spins (with a spinning child of its own) is killed at 2 s of the group's CPU, its child with it | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"cpu","reason":"worker-timeout (cpu 2 s of 2, wall 3 s, load 90 on 32 cores)","cpuSeconds":2,"wallSeconds":3,"load":89.5,"cores":32}; its spinning child killed; 5 s of wall | PASS |
| budget-clock-worker | a supervised child that sleeps on is stopped by the stall guard (3 s here), not by its deadline | worker exit {"state":"timeout","exit":null,"signal":"SIGKILL","clock":"cpu","guard":"stall","reason":"worker-stalled (cpu 0 s in 3 s of wall, under 1 s; cpu 0 s of 100, wall 3 s, load 88 on 32 cores)","cpuSeconds":0,"wallSeconds":3,"load":88.3,"cores":32}; 4 s of wall | PASS |
w9bk-cpu-budget: 9 checks, 1 failed
tests/w9bk-cpu-budget.mjs exit 1
w9bm-world-decided: 26 checks, 0 failed
tests/w9bm-world-decided.mjs exit 0
tests/w9bs-bounded-runs.mjs exit 0
w9ca-reading-store: 4 checks, 0 failed
tests/w9ca-reading-store.mjs exit 0
repo_null_checks | TOTAL | 7 checks | ALL PASS |
repo_types_global | TOTAL | 5 checks | ALL PASS |
repo_lib_promise | TOTAL | 10 checks | ALL PASS |
repo_check_js | TOTAL | 5 checks | ALL PASS |
repo_drawn_untyped | TOTAL | 1 checks | ALL PASS |
```

w9bk's one failed row (`(no break)`: "the same run without LEAN_BUDGET_CLOCK stops by the wall clock") read
`worker-timeout` instead of `time-budget` at load 88. Run again alone (load 74): `w9bk-cpu-budget: 9 checks, 0 failed`,
exit 0. It is a wall-clock row on a loaded machine and touches none of this lane's files. The full pair suite
(`tests/run.mjs` with JOBS=2) was not run: the quick set came first in the order, and it was stopped on the disk line.
