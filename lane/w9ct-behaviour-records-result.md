# Lane w9ct-behaviour-records (lean): one record of what a unit does, for changed and new code alike

Branch `lane/w9ct-behaviour-records`, from the shared head ba9f05c29a. No model anywhere. The 44 AACR instances are not in
`bench/instances` (bench/build.py filters them) and were not read. Work dir `/root/da-bench/w9ct-behaviour-records/work`
(`census.py`: the census from lean's own rows; `survey.py`: the field survey).

## 1. The census: every unit lean read, by evidence path today

Sources (lean's own rows, `lean_rows[]`; a unit is a row with `coverage` checked, refused or failed, no `covered-by`,
no ledger decision):

| set | records read | lean head | instances with unit rows | units |
|---|---|---|---|---|
| dev | the checker's frozen PR records, `d3/calib/records/lean/<id>.json`, the 296 dev PR instances (252 hold rows, 241 hold unit rows; the brief's 266 is the run's count, which includes 25 instances whose rows are all ledger rows) | dbe9a32f | 241 | 4113 |
| hard | `hour/hard-c509c4c9a9-da44f7c3da13-1`: 36 mutants (`cause/instances/*/lean`) and their 34 parent PRs (`cause/pr-records/lean`) | c509c4c9a9 | 70 | 527 |
| easy | `hour/s75-c509c4c9a9-da77b5b345b0-1`: 75 mutants and their 23 parent PRs | c509c4c9a9 | 98 | 402 |

The dev records are the only set over every dev PR; at dbe9a32f a NEW row carries no `records`, so its test path cannot
be read there (counted as `new: no records`). The hard and easy sets are at c509c4c9a9, one merge behind the shared head.

### 1a. By evidence path

| path | dev | hard | easy | what the row holds |
|---|---|---|---|---|
| a differential witness | 1268 (30.8 %) | 174 (33.0 %) | 210 (52.2 %) | WITNESS: two records differ on an input |
| a proposed test | n/a | 22 (4.2 %) | 9 (2.2 %) | NEW with `new:proposed-test` |
| a differential that saw no difference | 452 (11.0 %) | 32 (6.1 %) | 43 (10.7 %) | PASS-bounded, PASS-proved, PASS-typed |
| new code, no test (the writer stopped) | 286 (no records at dbe9a32f) | 134 (25.4 %) | 91 (22.6 %) | NEW with `new:coverage` phase test |
| refused, by stop reason | 2107 (51.2 %) | 165 (31.3 %) | 49 (12.2 %) | ASK, REFUSE |

### 1b. The differential witness, by where its input came from

| source | dev | hard | easy |
|---|---|---|---|
| a drawn input | 835 | 93 | 144 |
| through a callee / a caller row (`where.cause = callee`, `caller`) | 369 | 70 | 52 |
| a method program | 63 | 9 | 6 |
| the input search (w9i reach) | 0 | 2 | 6 |
| the world search (w9l) | 0 | 0 | 2 |
| an environment program | 1 | 0 | 0 |

### 1c. The stops: new code with no test, by the writer's reason (`new:coverage`, phase `test`, the writer's own record)

| the writer's stop (exec/new-test.mjs `cover` text) | hard | easy |
|---|---|---|
| `N call(s), M of them asking lean's world, none a test can restate: …` | 58 | 68 |
| …of which `a call that asks the world where no stub answers` (`WHY.stub`) | 40 | 54 |
| …of which `a call whose arguments or outcome hold a value of lean's world` (`WHY.world`) | 14 | 45 |
| …of which `a handed-out function whose outcome holds a value of the world` (`WHY.driveWorld`) | 20 | 4 |
| `the unit X is not exported and no exported caller completes a statement of it on a drawn input` | 36 | 17 |
| `the test reached the world` (the PR's own test, exec/new-tests.mjs; the writer's record beside it says no closed call) | 18 | 6 |
| `the member C.m: no admitted call on a receiver a test builds` | 12 | 0 |
| `a test from the closed calls completes R of L statements … below the bar` | 6 | 0 |
| `the unit X is not exported and no exported function of its file calls it` | 4 | 0 |

(a unit may hold several `why` counts inside one record; the three `WHY` rows count records that hold each.)

### 1d. The stops: refused, by reason (ASK and REFUSE)

| reason class | dev | hard | easy |
|---|---|---|---|
| ASK `new file: no parent to compare with` (a unit under a lint finding, dbe9a32f: no records) | 1084 | 0 | 0 |
| ASK a side's load failed (`parent: load failed`, `candidate: load failed`) | 536 | 5 | 20 |
| ASK the candidate-only load failed (`ASK(…)`, `Cannot find module`) | 271 | 98 | 26 |
| ASK the module unit (`lane A translates functions; the module unit …`) | 74 | 2 | 3 |
| ASK worker-timeout (the file's CPU bound) | 0 | 40 | 0 |
| ASK the whole run's timeout | 33 | 0 | 0 |
| ASK no reason text (a WITNESS or PASS lane B under an ASK lane A, dbe9a32f) | 18 | 6 | 0 |
| ASK runner-bound (the candidate runner's CPU bound) | 0 | 12 | 0 |
| ASK unit not exported / not callable | 15 | 2 | 0 |
| REFUSE failed:loader | 14 | 0 | 0 |
| ASK theorem refused (lane A) | 12 | 0 | 0 |
| ASK budget, callback-undriven, candidate runner exited, private-brand, no input reached the body, spin-bound, harness, TS refusal, spec | 6, 5, 5, 5, 4, 3, 3, 3, 1 | 0 | 0 |
| REFUSE a lint rule (read-after-call, copied-argument, param-mutation, prototype, unresolved-module, non-null-assertion, delete) | 15 | 0 | 0 |

### 1e. The benchmark symptoms inside the census (the mutated unit's row)

| id | set | the row today | census class | the record's own words |
|---|---|---|---|---|
| cline#13857~m1 | easy miss | NEW checked | new: no test, not exported, callers complete no statement | `tried CloudSessionManager.send (31 admitted call(s); constructed: 1 of 30 draws admitted … plain object: 30 of 30 draws admitted); the first statement none reached: line …` |
| cline#13857~m2 | easy miss | NEW refused:reference-equality | new: no test, calls ask the world | `31 call(s), 31 of them asking lean's world, none a test can restate: 1 …hold a value of lean's world; 30 a call that asks the world where no stub answers (… the unit's reach: names process (index.ts:1317))` |
| three.js#35267~m3 | easy miss | NEW checked | new: no test, calls ask the world (through a caller) | `through PointShadowNode.getShadowFilterFn, 6 call(s), 6 of them asking lean's world, none a test can restate: 6 a handed-out function whose outcome holds a value of the world (… names document (utils.js:133))` |
| cline#13799~m2 | easy miss (test-proposed, d=10) | NEW checked | proposed test | the test's cases: `every admitted input reached the world (5 of 5): names fetch …` on the draw record; the test stubs fetch; nothing names line 22 |
| cline#13799~m3 | easy miss (test-repeats-the-pr) | NEW checked | proposed test | the same test as on the PR head: no case's assertion depends on line 22, and no record says so |
| Checkmate#3288~h1 | hard miss | NEW checked | new: no test, calls ask the world | `30 a call whose arguments or outcome hold a value of lean's world (needs a stub)` |
| cline#14303~h1 | hard miss | NEW refused:ts-strict | new: no test, calls ask the world | `30 a call that asks the world where no stub answers (… a top-level statement names a package binding …:130)` |
| n8n#41805~h1 | hard miss | NEW refused:unresolved-module | new: no test, calls ask the world | `30 a call that asks the world where no stub answers (… a package binding \`SandboxServiceError\` is read without a trap …:83)` |
| n8n#41825~h3 | hard miss | NEW refused:callback-form | new: no test, calls ask the world | `54 a handed-out function whose outcome holds a value of the world; 4 a call that asks the world where no stub answers; 2 …` |
| react#36253~h1 | hard miss | NEW checked | new: no test, member: no admitted call on a receiver | `constructed: 0 of 30 draws admitted, 30 with constructor arguments its types do not admit; plain object: 0 of 30 draws admitted` |
| n8n#41990~h3 | hard miss | NEW checked | new: no test, the PR's test reached the world; the writer: no closed call | `no closed call of the unit: every drawn input reached the world or was not admitted`; draw: `no drawn input is one the declared types say they admit (30 of 30)` |
| n8n#41890~h1 | hard miss | NEW checked | new: no test, not exported, callers complete no statement | `tried AgentMemoryEntriesService.list (0 admitted call(s); constructed: 0 of 30 draws admitted …)` |
| three.js#34734~h1 | hard miss | NEW checked | new: no test, not exported, callers complete no statement | `tried WebGPUAttributeUtils.updateAttribute (0 admitted call(s) …)` |
| gemini-cli#27631~h3 | hard miss | NEW checked | new: no test, calls ask the world (through a caller) | `through analyzeEvalSource, 4 call(s) … 4 a handed-out function whose outcome holds a value of the world (get module:typescript.ScriptTarget.Latest …)` |
| immich#32498~h3 | hard miss (edit-not-a-cause) | WITNESS, cause found on hunk 153, not 227 | a differential witness, a drawn input | the witness's own `reached` is `['parent 152']`: no input completed line 227; lean's row does not say so |
| svelte#18330~h3 | hard miss (edit-not-a-cause) | WITNESS, cause found on 80-85, 88-89, not 145 | a differential witness, a drawn input | `reached: ['parent 80', 'candidate 80']`: no input completed line 145; the row does not say so |
| node#66154~h2 | hard miss (repeat of the PR's comment) | WITNESS, cause undecided | a differential witness, a drawn input | `reached: []`, the witness at line 1770, the edit at 1623: no input completed the edit; the row does not say so |
| three.js#34309~h3, n8n#41943~h2, n8n#42766~h1, svelte#17885~h2 | hard miss (pass-bounded) | PASS-bounded | a differential that saw no difference | reason null: the row cannot tell "no input completed the edit" from "the records agree on the edit's inputs" (the hard ledger says exactly this) |
| gemini-cli#26338~h1 | hard miss (other verdict) | ASK failed:loader | refused: the candidate-only load failed | `Cannot find module '../../generated/git-commit.js'` |

Read across the 17 + 5 symptoms: 13 are the writer stopping on an input property (world, admission, a caller or a
receiver that completes nothing), 3 are a differential witness whose inputs never completed the edited statement, 4 are
a differential that saw no difference and cannot say whether the edit's statement was ever completed, 2 are a proposed
test whose cases complete the edited line but whose assertions do not depend on it. In every one of the 22 the
evidence lean already holds (the inputs' outcomes, the statements they completed, the planted mutants per site) names
the gap; the row does not, because each path keeps its own bookkeeping and only the writer's `cover` text or the
checker's cause stage names a statement.

The design that follows from this census: `langs/ts/design/w9ct-behaviour-records.md`.

## 2. What landed (commits 4f867a9c4c, 44b5ec1aa1 on `lane/w9ct-behaviour-records`)

- **`langs/ts/exec/behaviour.mjs`** (new, 150 lines): `behaviour-record/v1`. `beginRecord` (the unit's probed
  statements and branches), `inputEntry`/`addInput` (one entry per drawn input: admission, outcome, the statements
  completed, the branch outcomes taken, whether the world was asked), `statementTable` (per statement: the inputs that
  complete it, the ones that separate, the kept cases, the mutants planted at its lines; status unreached / witnessed /
  agree / missed / unseparated / completed), `gapReason` (one text in both paths), `summaryOf`, and the differential's
  `pairRecords` / `recordDraw` / `compareRecords` / `agreementReason`. Breaks `behaviour-record`, `behaviour-gaps`
  (tests/break.mjs).
- **`exec/new-unit.mjs`**: `runNew` writes the record (every input, admitted or not, harness stops included), passes it to
  the writer, returns `behaviour` (the summary); `caseRecord` carries `taken` (the branch outcomes) beside `reached`.
- **`exec/new-test.mjs`**: `writeNewTest({ record })` adds a caller's, a receiver's or a script's cases to the record;
  every `cover` carries `statements: { listed, reached, gaps }` (each gap with its reason, a member's with the receiver
  fields it reads); the proposed test's `statements` gains `gaps` and `unseparated`.
- **`check.mjs`**: `certificate.newUnit.behaviour`; a PASS-bounded whose lane B carries a reason leads with it.
- **`pr.mjs`** (w9cj landed, the file is free): a PASS-bounded row's `reason` leads with lane B's record words, then lane
  A's detail or the lint finding (two expressions, lines 780 and 794).
- **`exec/run.mjs`** (held by lane w9ci; the four hunks are applied on this branch and are, verbatim, the patch below):
  the import, the two records after the search plan, one line per draw (`recordDraw`, with the two equality tests that
  were inside the `if` lifted before it), `bound.behaviour` after `bound.search`, and the PASS-bounded reason.
- Pairs `behaviour_gap` (three candidate-only rows), `behaviour_agree`, `behaviour_unreached`; the check file
  `tests/w9ct-behaviour-records.mjs [--break]`, registered in tests/run.mjs as `w9ct-behaviour-records` and `w9ct-breaks`.

Merging onto lane w9cq (`lane/w9cq-load-time-world-values`, not on the shared head): `git merge-tree` shows two
conflicts, both one line each and both "keep both sides": the `new:proposed-test` record literal in `writeNewTest`
(w9ct adds `...named` inside `statements`, w9cq adds `loads`/`bound` inside `world`) and the two lanes' entries in
`tests/break.mjs`'s registry.

### The exec/run.mjs patch (against ba9f05c29a)

```diff
diff --git a/langs/ts/exec/run.mjs b/langs/ts/exec/run.mjs
index 0548073a56..e4d90b122f 100644
--- a/langs/ts/exec/run.mjs
+++ b/langs/ts/exec/run.mjs
@@ -45,6 +45,7 @@ import { currentSandboxList, applyList, guardSpawn, spawnRefusals } from './sand
 import { factMarks, factHook } from './callee-trace.mjs'; // the per-callee fact's record: every call site of the pair's files (lane w8e, callee-facts.mjs)
 import { searchPlan, branchMarks, valueMarks, meetMarks, meetHeld, meetPairOf, absorbPairOf, worldMeetChanges, unblockChanges, seenValue, outcomeOf, searchInputs, searchWorld, worldText, applyRecipe, changesOf, recipeText, SEARCH_SHARE, REACH_CEILING } from './search.mjs';
 import { keepDifference, WITNESS_SITES, WITNESS_SHARE } from './sites.mjs';
+import { pairRecords, recordDraw, compareRecords, agreementReason } from './behaviour.mjs'; // (lane w9ct) one behaviour record per side, compared (design/w9ct-behaviour-records.md)
 
 const require = createRequire(import.meta.url);
 // The library transition table (translate/library.json) is validated on every run: while the unit runs, each built-in
@@ -1876,6 +1877,7 @@ async function runPairOnce(opts) {
     return { infected: true, at: Math.min(atOf(P), atOf(C)), ...(falsy ? { falsy: true } : {}) };
   };
   const drawHits = []; // per input that ran on both sides: the target branches it reached (the search's start)
+  const behaviourRecords = pairRecords({ unit, parent, candidate, leanHead: opts.recordHead ?? 'unknown', seed, plan: sPlan }); // (lane w9ct) the two records the draws fill, one per side
   // (lane w9bm, design/w9bm-world-decided.md) per recipe that ran on both sides: the pairs its meet probes recorded that
   // did not meet (either side) and the world changes that meet them; the search's changes of that recipe list them first
   const meetsBy = new Map(), meetKey = (recipe) => JSON.stringify(recipeText(recipe));
@@ -1986,9 +1988,10 @@ async function runPairOnce(opts) {
     if (probes) drawHits.push({ input: i, hits: hitsOf(sides), ...(meetsBy.has(meetKey({ from: i, changes: [] })) ? { meets: true } : {}) });
     if (wPlan) { const inf = infectionOf(sides); worldStarts.push({ recipe: { from: i, changes: [] }, answered: answeredOf(sides), ran: ranOf(sides), threw: threwOf(oP, oC), ...inf, ...(inf.infected ? { guide: guideRunOf(sides) } : {}) }); } // a climb starts only from an infected input: its guide is read for it alone
     const sP = JSON.stringify(oP), sC = JSON.stringify(oC);
+    const undecided = sP !== sC ? undecidedDrives(oP, oC) : null; // the sides differ only from a drive that could not run on: undecided, never a difference (design/callbacks.md)
+    const via = sP !== sC && !undecided ? unloadableOnly(oP, oC, sides) : null; // the sides differ only in requests to a module lean could not load: the inlined or changed call is no difference lean can show
+    recordDraw(behaviourRecords, { input: i, family, sides, oP, oC, differs: sP !== sC && !undecided && !via }); // (lane w9ct) each side's record: what this input completed, and whether the sides differ on it
     if (sP !== sC) {
-      const undecided = undecidedDrives(oP, oC); // the sides differ only from a drive that could not run on: undecided, never a difference (design/callbacks.md)
-      const via = undecided ? null : unloadableOnly(oP, oC, sides); // the sides differ only in requests to a module lean could not load: the inlined or changed call is no difference lean can show
       if (undecided) (diffs.undriven ??= []).push({ input: i, reasons: undecided });
       else if (via) (diffs.unloadable ??= []).push({ input: i, ...via });
       else { // one witness per site (exec/sites.mjs), a site for each field this input differs on at its own statement; a rendered unit keeps running for the styles layer
@@ -2084,6 +2087,7 @@ async function runPairOnce(opts) {
   const walkedInto = (i, r) => { if (!r) return; for (const labels of r.walked ?? []) if (!renderRow.sequences.some((x) => x.input === i && JSON.stringify(x.labels) === JSON.stringify(labels))) renderRow.sequences.push({ input: i, labels }); addTargets(renderRow.targets, r.targets ?? []); };
   const bound = { n, seed, ms, reached, states, render: renderRow, ...(spec.known ? { values: { ...spec.known, phase: knownLength(spec), inputs: knownRun.inputs, reachedBody: knownRun.body } } : {}), heaps: { enumerated: heaps.distinct, assignments: heaps.assignments, space: heaps.space, pool: heaps.pool, shapes: heaps.shapes }, fakes: 'demand-driven proxies, seeded primitives, seeded recorded clocks', inputs: `${spec.known ? 'the values the project lists first (bound.values), then ' : ''}from parameter types with boundary values first; positions of one shape sometimes share one object`, observation: 'outcome, the reachable object graph (identity up to a renaming of fresh objects), receiver fields, trace, pending work', schedule: 'after the call: every armed timer once, in due order (ties by arm order), intervals re-armed and left pending, at most 50 fired' };
   if (searchSummary) bound.search = searchSummary;
+  if (behaviourRecords) bound.behaviour = compareRecords(behaviourRecords, { searched: !!searchSummary && searchSummary.tried > 0, unreached: searchSummary?.unreached ?? null, exit: bound.unreached?.exit ?? null }); // (lane w9ct) the changed statements' status (agree, witnessed, unreached) and the gaps named
   if (worldSummary) bound.world = worldSummary;
   if (diffs.length) bound.sites = extra.summary(diffs, n, harnessAsk);
   bound.calleeFacts = factSides; // per side, per call site (its start in the side's file): calls, checked, wrote, shared, outside, unrecorded, async (callee-trace.mjs; read by check.mjs through callee-facts.mjs confirmedFacts)
@@ -2169,7 +2173,8 @@ async function runPairOnce(opts) {
   // no input got past a guard: the inputs drawn from the types all fell outside the domain the unit accepts (a table, a
   // check the types do not state), so the bounded run sampled the refusal only and says nothing about the body
   if (reached.body === 0 && reached.guard > 0) return { verdict: 'ASK', unreached: true, reason: `no input reached the body: every one of the ${reached.guard} inputs threw at a guard (first: ${thrownText(firstGuard)})`, unit, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
-  return { verdict: 'PASS-bounded', unit, bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
+  const agreement = agreementReason(bound.behaviour); // (lane w9ct) the records agree on the inputs that complete the changed statements, or no input completes one and why
+  return { verdict: 'PASS-bounded', unit, ...(agreement ? { reason: agreement } : {}), bound, spec: { params: spec.params, returns: spec.returns, literals: spec.literals, strings: spec.strings } };
 }
 // the sides differ only in requests to a same-package module whose load failed (sandbox: the alias fallback): with those
 // requests removed from both traces everything else is equal (outcome, heap, receiver, pending, the other requests);
```

## 3. Checks (battery 1: `/root/da-bench/w9ct-behaviour-records/work/battery1.sh`, nice 15, JOBS=2, heap 3 GB, under the LIFT; every summary line verbatim)

```
=== node tests/w9ct-behaviour-records.mjs 08:44:10
every check passed
=== exit 0 08:44:13
=== node tests/w9ct-behaviour-records.mjs --break 08:44:13
every check passed
=== exit 0 08:48:35
=== node tests/opaque-unit.mjs --break 08:48:35
=== exit 1 08:48:36
=== node tests/new-unit-test.mjs 08:48:36
new-unit-test: 65 checks, 0 failed
=== exit 0 09:10:27
=== node tests/new-unit-test.mjs --break 09:10:27
new-unit-test --break: 48 checks, 0 failed
=== exit 0 09:23:54
=== node tests/w1h-new-units.mjs 09:23:54
=== exit 0 09:29:15
=== node tests/w1h-new-units.mjs --break 09:29:15
=== exit 1 09:43:12
=== node tests/w9k-new-code.mjs 09:43:12
=== exit 0 09:45:29
=== node tests/w9k-new-code.mjs --break 09:45:29
=== exit 0 09:58:13
=== node tests/run.mjs --pair new_unit_fault 09:58:13
| TOTAL | 26 checks | ALL PASS |
=== exit 0 09:58:17
=== node tests/run.mjs --pair new_unit_shape 09:58:17
| TOTAL | 16 checks | ALL PASS |
=== exit 0 09:58:19
=== node tests/run.mjs --pair new_unit_test 09:58:19
| TOTAL | 2 checks | ALL PASS |
=== exit 0 09:58:24
=== node tests/run.mjs --pair new_unit_test_inputs 09:58:24
| TOTAL | 6 checks | ALL PASS |
=== exit 0 09:59:12
=== node tests/run.mjs --pair new_unit_facts 09:59:12
| TOTAL | 30 checks | ALL PASS |
=== exit 0 09:59:15
=== node tests/run.mjs --pair reach_statements 09:59:15
| TOTAL | 3 checks | ALL PASS |
=== exit 0 09:59:42
=== node tests/run.mjs --pair reach_site 09:59:42
| TOTAL | 3 checks | ALL PASS |
=== exit 0 10:00:00
=== node tests/run.mjs --pair reach_lead 10:00:00
| TOTAL | 4 checks | ALL PASS |
=== exit 0 10:00:22
=== node tests/run.mjs --pair reach_lead_site 10:00:22
| TOTAL | 4 checks | ALL PASS |
=== exit 0 10:00:43
=== node tests/run.mjs --pair callee_fact 10:00:43
| TOTAL | 7 checks | ALL PASS |
=== exit 0 10:02:14
=== node tests/run.mjs --pair cex_string_literal 10:02:14
| TOTAL | 6 checks | 2 FAILED |
=== exit 1 10:02:54
=== node tests/run.mjs --pair cex_no_witness 10:02:54
| TOTAL | 8 checks | ALL PASS |
=== exit 0 10:04:36
=== node tests/run.mjs --pair world_guard_path 10:04:36
| TOTAL | 1 checks | ALL PASS |
=== exit 0 10:04:42
=== node tests/run.mjs --pair omitted_args_unit 10:04:42
| TOTAL | 2 checks | ALL PASS |
=== exit 0 10:04:48
```

The lane's own rows, verbatim (`node tests/w9ct-behaviour-records.mjs`, then `--break`):

```
PASS behaviour_gap: | TOTAL | 6 checks | ALL PASS
PASS behaviour_agree: | TOTAL | 1 checks | ALL PASS
PASS behaviour_unreached: | TOTAL | 1 checks | ALL PASS
PASS behaviour_gap under LEAN_BREAK=behaviour-gaps (red wanted): | TOTAL | 6 checks | 2 FAILED
PASS behaviour_gap under LEAN_BREAK=behaviour-record (red wanted): | TOTAL | 6 checks | 6 FAILED
PASS behaviour_agree under LEAN_BREAK=behaviour-gaps (red wanted): | TOTAL | 1 checks | 1 FAILED
PASS behaviour_agree under LEAN_BREAK=behaviour-record (red wanted): | TOTAL | 1 checks | 1 FAILED
PASS behaviour_unreached under LEAN_BREAK=behaviour-gaps (red wanted): | TOTAL | 1 checks | 1 FAILED
PASS behaviour_unreached under LEAN_BREAK=behaviour-record (red wanted): | TOTAL | 1 checks | 1 FAILED
```

Two reds, both on the shared head too (the same pair, the same command, on `/root/runs/merge-w9aj` at ba9f05c29a):

- `tests/w1h-new-units.mjs --break` exit 1: `FAIL new_unit_test (LEAN_BREAK=pr-tests): 2 checks, 0 failed` and
  `(LEAN_BREAK=closed-test)`: the pair stays green under those two breaks. On the shared head:
  `LEAN_BREAK=pr-tests node tests/run.mjs --pair new_unit_test` -> `| TOTAL | 2 checks | ALL PASS |` (w9by3's suite
  report lists `w1h-breaks` among the rows failing on both of its trees).
- `tests/run.mjs --pair cex_string_literal`: `| pair | cex_string_literal | lane B route PASS-bounded | FAIL | | WITNESS`
  and `| pair | cex_string_literal | counterexample route WITNESS | FAIL | | WITNESS | A: - | B: WITNESS | step - |
  source search, value null`: lane B's search (w9bm's meets) now spells `PREFIX + 'debug'` itself, so the pair's
  expectation of a counterexample WITNESS is stale. On the shared head the same two rows fail the same way
  (`| TOTAL | 6 checks | 2 FAILED |`).

`node tests/opaque-unit.mjs --break` exits 1 (wanted). The full `tests/run.mjs` suite was not run (31 jobs by default;
at JOBS=2 under the lead's two hour runs it would not finish in this session): the rows above are the ones the lane's
files reach (the new-unit writer and runner, the w1h, w9k, w9ct check files, the reach, callee-fact, counterexample,
world and omitted-args pairs).
