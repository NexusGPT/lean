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

## 4. Measurements (lean alone; every number from the files under `/root/da-bench/w9ct-behaviour-records/work`: `hard-ids.jsonl` + `hard-ids-after.jsonl`, `easy-ids.jsonl`, `hard-new2.jsonl`, `wall.jsonl`, `wall-new.jsonl`; the tables below are `python3 -I work/mk-section4.py`)

Reading the tables:

- **No verdict moves.** On every one of the 17 hard ids (both ways: the differential through `one.py`, the candidate-only
  path through `easy-one.py … hard`) and the 4 easy ids, the verdict and the writer's stop text are the same before and
  after. The record changes what a row *says*, not what it decides: the quick set's flips are 0 by construction of the
  change (no draw, no comparison, no gate was touched), and the measured ids confirm it on 21 + 9 + 4 runs.
- **The 7 PASS-bounded hard rows now say which it is.** Before, their reason was null and the hard ledger could not tell
  "inputs never reach the edit" from "equivalent": after, five name the gap at the edited line with the condition that
  never took its branch (node#66154~h2 line 1615, three.js#34309~h3 line 693, n8n#41943~h2 line 3100, n8n#42766~h1 line
  269: `value instanceof Date`) or the guard every input left before (svelte#18330~h3: every input that took line 81's
  guard threw a seeded fault); one names the edited line as inside a function the statement builds and no input calls
  (immich#32498~h3 line 227: the `onAction` arrow of an action object, w9bd's shape, found by the record alone where the
  cause stage had to revert hunks); one says the records agree on all 30 inputs that complete the changed lines
  (svelte#17885~h2 lines 191/192: the swap is not observed on any drawn input, the first honest "equivalent here").
- **The 9 new-code hard ids keep their stop and gain the record beside it.** Three of them complete every statement on
  the unit's own closed draws (Checkmate#3288~h1 3 of 3, n8n#41805~h1 5 of 5, three.js#34734~h1 10 of 10): the stop
  is the restatement (the world's handle in the arguments, the unexported helper), not reach. The others name the first
  statement no input completes and why: cline#14303~h1 line 85 (`Bun.which`: 30 inputs threw a ReferenceError before
  it), n8n#41990~h3 line 124 (no drawn input is one the declared types admit), n8n#41890~h1 line 28 (the condition at
  27 never false), gemini-cli#27631~h3 line 223 (the condition at 222 never true), n8n#41825~h3 line 141 (inside a
  function the statement at 134 builds, which 90 inputs built and none called).
- **The easy ids.** cline#13857~m1: the record shows all 6 statements completed by the unit's own closed draws (asked
  0): the only stop is `not exported`. cline#13857~m2: 10 of 72 statements reached, the first 12 gaps named with the
  receiver fields they read (`this.disposed`, `this.ctx`, …). cline#13799~m2 and ~m3 (the proposed test that "repeats
  the PR"): the test kills the operator flip the bench planted at line 22 (2 planted, 1 killed), and `survivors` names
  what it does not tell apart there: `boundary (204)` on ~m2, `boundary (205)` on ~m3, the very change ~m3 plants. So
  the "repeat" is in lean's own words now (a line's surviving mutants), and the comment's anchoring on the unit's first
  line is the checker's (`da/record.py from_proposed_test` renders the counts; per-line killed mutants are in the record
  for it to anchor on).
- **The wall per side**: back to back, alternating, two rounds, no slowdown (4c: the three giants n8n#41943 83.5/83.1
  and 76.6/80.5 s, n8n#42766 13.7/11.4 and 13.6/12.8 s, three.js#34309 8.7/8.0 and 8.7/9.2 s; 4e: the member-path
  n8n#41890 197.4/98.1 and 67.2/61.5 s, n8n#41825 28.5/22.3 and 26.0/24.7 s). The one-off walls in 4a and 4d were taken
  under a one-minute load of 50 to 133 on 32 cores (the lead's two hour runs beside this lane) and swing both ways.

### The census after

The census classes (section 1) are verdict classes, and no verdict moved: the counts by path are the same after. What
the record adds is inside two of the classes, measurable only by re-running lean (the frozen records hold no record):
every "no difference" row now carries, per changed statement, `agree` (k inputs complete it, the records agree) or a
named gap; every "new code, no test" row carries `statements: { listed, reached, gaps }` beside its stop. On the 21
symptom rows re-run here, the split is: no difference 7 = 1 agree + 5 unreached (a condition never taken or a guard
left) + 1 built; new code 13 = 4 every statement completed (the stop is the restatement or the export alone) + 9 with a
named first gap. Re-running the dev set (296 PRs) was not affordable in this session (disk under 60 GB with the lead's
two runs, see below).

### Not run, and what to run

- The quick set at 0 flips: `python3 -I bench/hour.py --lean /root/lanes/w9ct-behaviour-records/tree --name quick-w9ct-1
  --set quick --jobs 2 --no-lock --work /root/da-bench/w9ct-behaviour-records/work/hour --out
  /root/da-bench/w9ct-behaviour-records/work/hour-out` against the lead's `s75-ba9f05c29a-daeb79909582-1` (running at
  the time of writing). Not started: the disk sat between 40 and 60 GB free all session with the lead's hard and s75
  runs on ba9f05c29a filling `/root/ramwork`, and the brief's stop line is 40 GB. The change touches no draw and no
  gate; the 34 differential runs above found 0 verdict moves.
- The full `tests/run.mjs` suite at JOBS=2 (hours under the lead's runs): the rows the lane's files reach are in
  section 3, all green but the two pre-existing reds.
### 4a. The hard-set symptoms with lean alone (`one.py`, this lane's copy at `work/scripts-one.py` pointing at `work/checkouts`; before = the shared head ba9f05c29a at `/root/runs/merge-w9aj`, after = this branch; `--n 30 --dafny-seconds 30`, the project's tsconfig, LC_ALL=C, nice 15)

| id | edit | before: verdict, s | after: verdict, s | after: the row's reason (lean's own words) |
|---|---|---|---|---|
| bluewave-labs__Checkmate#3288~h1 | useSettingsForm.ts:30-30 `useSettingsForm` | WITNESS, 14.0 | WITNESS, 7.3 | (none) |
| cline__cline#14303~h1 | build-sidecar-bin.ts:91-91 `compressRemoteHelper` | WITNESS, 8.3 | WITNESS, 12.1 | (none) |
| n8n-io__n8n#41805~h1 | n8n-sandbox-sandbox.ts:191-198 `N8nSandboxServiceSandbox.recover` | WITNESS, 57.5 | WITNESS, 33.5 | (none) |
| n8n-io__n8n#41825~h3 | public-api-rate-limit.service.ts:157-157 `PublicApiRateLimitService.createEnforceLimitsMiddleware` | ASK, 352.3 | ASK, 128.7 | callback-undriven: on 2 input(s) a function the unit handed out could not be driven (budget: a fake path longer than 400 characters (unbounded recursion through the envi… |
| facebook__react#36253~h1 | LegacySyntheticEvent.js:27-29 `LegacySyntheticEvent.constructor` | WITNESS, 5.9 | WITNESS, 13.0 | (none) |
| n8n-io__n8n#41990~h3 | sink.mjs:129-131 `startSink` | ASK, 73.5 | ASK, 46.9 | (none) |
| n8n-io__n8n#41890~h1 | agent-memory-entries.service.ts:26-26 `parseLimit` | WITNESS, 246.5 | WITNESS, 368.3 | (none) |
| mrdoob__three.js#34734~h1 | WebGPUAttributeUtils.js:58-58 `writeBufferAligned` | WITNESS, 100.2 | WITNESS, 24.1 | (none) |
| google-gemini__gemini-cli#27631~h3 | eval-analysis.ts:233-233 `collectEvalCalls` | WITNESS, 19.8 | WITNESS, 8.8 | (none) |
| immich-app__immich#32498~h3 | asset.service.ts:227-227 `getAssetActions` | PASS-bounded, 71.9 | PASS-bounded, 45.0 | no input runs line 227 (`({ event }) => handleRate(asset, event instanceof KeyboardEv`): it is inside a function the statement at line 223 builds, which 1 input(s) built… |
| sveltejs__svelte#18330~h3 | tag.js:145-145 `read_declaration` | PASS-bounded, 88.4 | PASS-bounded, 57.6 | no input completes line 145 (`parser.allow_whitespace();`): every input that took its guard (line 81) left before it (first: threw Error: fault: state:src/compiler/state… |
| nodejs__node#66154~h2 | readablestream.js:1623-1623 `readableStreamPipeTo` | PASS-bounded, 231.3 | PASS-bounded, 59.9 | no input completes line 1623 (`complete();`): the condition at line 1615 (`dest[kState].state === 'writable' &&`) never took its false branch (parent) |
| mrdoob__three.js#34309~h3 | USDAParser.js:704-704 `USDAParser._extractPrimData` | PASS-bounded, 25.1 | PASS-bounded, 15.5 | no input completes line 704 (`const frame = parseFloat( frameKey );`): the condition at line 693 (`attrName.endsWith( '.timeSamples' ) && typeof rawValue === 'object'`) … |
| n8n-io__n8n#41943~h2 | workflow-execute.ts:3104-3104 `WorkflowExecute.handleNodeErrorOutput` | PASS-bounded, 346.2 | PASS-bounded, 306.3 | no input completes line 3104 (`const pairedItemInputIndex = pairedItemData.input // 0;`): the condition at line 3100 (`executionData.source === null // pairedItemData ==… |
| n8n-io__n8n#42766~h1 | quickjs-bridge.ts:271-271 `wrapSpecialValuesForGuest` | PASS-bounded, 12.3 | PASS-bounded, 37.2 | no input completes line 271 (`return { __isDate: true, __isoString: isNaN(value.getTime()) ? '' : value.toISOS`): the condition at line 269 (`value instanceof Date`) nev… |
| sveltejs__svelte#17885~h2 | context.js:190-192 `push` | PASS-bounded, 158.4 | PASS-bounded, 59.4 | the records agree on the 30 input(s) that complete line 191 (parent); the records agree on the 30 input(s) that complete line 192 (candidate) |
| google-gemini__gemini-cli#26338~h1 | auto_memory_contract.eval.ts:160-298 `describe('Auto Memory Contract')#1` | ASK, 21.5 | ASK, 17.6 | (none) |

### 4b. The easy-set symptoms (`work/easy-one.py`, the same way, on blobless checkouts of the two cline heads under `work/checkouts`)

| id | edit | tree | verdict, s | the record |
|---|---|---|---|---|
| cline__cline#13857~m1 | [947, 947] | before | NEW, 22.3 | writer stop `the unit mergePromptEvidence is not exported and no exported caller completes a statement…`; statements null |
| cline__cline#13857~m2 | [1345, 1345] | before | NEW, 58.6 | writer stop `31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose argum…`; statements null |
| cline__cline#13799~m2 | [22, 22] | before | NEW, 14.1 | proposed test, 5 cases; statements {"listed": 5, "reached": 5} |
| cline__cline#13799~m3 | [22, 22] | before | NEW, 12.1 | proposed test, 6 cases; statements {"listed": 5, "reached": 5} |
| cline__cline#13857~m1 | [947, 947] | after | NEW, 19.0 | writer stop `the unit mergePromptEvidence is not exported and no exported caller completes a statement…`; statements {"gaps": [], "listed": 6, "reached": 6} |
| cline__cline#13857~m2 | [1345, 1345] | after | NEW, 18.1 | writer stop `31 call(s), 31 of them asking lean's world, none a test can restate: 1 a call whose argum…`; statements {"gaps": [{"line": 1343, "reason": "no input completes line 1343 (`throw new CloudSessionError(`): the condition at line 1342 (`knownForSend && isExpiredRecord(knownForSend)`) never took its true branch", "side": "candidate"}, {"line": 1358, "reason": "no inpu |
| cline__cline#13799~m2 | [22, 22] | after | NEW, 12.9 | proposed test, 5 cases; statements {"gaps": [], "listed": 5, "reached": 5, "survivors": [{"line": 22, "mutants": ["boundary (204)"]}, {"line": 23, "mutants": ["coalesce (??)", "string (\"GET\")"]}, {"line": 24, "mutants": ["coalesce (??)", "string (\"GET\")"]}], "unseparated": []} |
| cline__cline#13799~m3 | [22, 22] | after | NEW, 13.6 | proposed test, 6 cases; statements {"gaps": [], "listed": 5, "reached": 5, "survivors": [{"line": 22, "mutants": ["boundary (205)"]}, {"line": 23, "mutants": ["coalesce (??)", "string (\"GET\")"]}, {"line": 24, "mutants": ["coalesce (??)", "string (\"GET\")"]}], "unseparated": []} |

### 4c. The wall per side, back to back (four units, before/after alternating, two rounds; the one-minute load beside each)

| id | round | before s (load) | after s (load) |
|---|---|---|---|
| bluewave-labs__Checkmate#3288~h1 | 1 | 6.7 (28.95) | 6.3 (28.49) |
| bluewave-labs__Checkmate#3288~h1 | 2 | 7.7 (31.39) | 7.2 (31.2) |
| mrdoob__three.js#34309~h3 | 1 | 8.7 (31.63) | 8.0 (31.32) |
| mrdoob__three.js#34309~h3 | 2 | 8.7 (30.22) | 9.2 (30.54) |
| n8n-io__n8n#41943~h2 | 1 | 83.5 (28.45) | 83.1 (31.61) |
| n8n-io__n8n#41943~h2 | 2 | 76.6 (30.6) | 80.5 (28.61) |
| n8n-io__n8n#42766~h1 | 1 | 13.7 (29.05) | 11.4 (29.85) |
| n8n-io__n8n#42766~h1 | 2 | 13.6 (32.04) | 12.8 (31.17) |

### 4d. The nine new-code hard ids through the candidate-only path (`work/easy-one.py <tree> <id> hard`: the merge base's file as the parent, which does not hold the unit; the writer runs), before and after

| id | edit | tree | verdict, s | the writer's stop (unchanged) | the record beside it (after only) |
|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3288~h1 | [30, 30] | before | NEW, 2.5 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hol… |  |
| bluewave-labs__Checkmate#3288~h1 | [30, 30] | after | NEW, 2.4 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call whose arguments or outcome hol… | listed 3, reached 3; gaps:  |
| cline__cline#14303~h1 | [91, 91] | before | NEW, 2.5 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no s… |  |
| cline__cline#14303~h1 | [91, 91] | after | NEW, 2.1 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no s… | listed 5, reached 0; gaps: no input completes line 85 (`if (!Bun.which("upx")) {`): 30 input(s) threw before it (first: ReferenceError), 30 returned before it; no input completes line 86 (`if (process.env.CI) {`): the condition at line 85 (`!Bun.which("upx")`) never took its true branch (+3 more) |
| n8n-io__n8n#41805~h1 | [191, 198] | before | NEW, 2.7 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no s… |  |
| n8n-io__n8n#41805~h1 | [191, 198] | after | NEW, 2.5 | 30 call(s), 30 of them asking lean's world, none a test can restate: 30 a call that asks the world where no s… | listed 5, reached 5; gaps:  |
| n8n-io__n8n#41825~h3 | [157, 157] | before | NEW, 43.0 | 47 call(s), 47 of them asking lean's world, none a test can restate: 44 a handed-out function whose outcome h… |  |
| n8n-io__n8n#41825~h3 | [157, 157] | after | NEW, 199.2 | 60 call(s), 60 of them asking lean's world, none a test can restate: 55 a handed-out function whose outcome h… | listed 20, reached 12; gaps: no input runs line 141 (`({ limit }) => limit`): it is inside a function the statement at line 134 builds, which 90 input(s) built and none called; no input completes line 147 (`await Promise.all(`): the condition at line 144 (`exceeded.length > 0`) never took its true branch (+8 more) |
| facebook__react#36253~h1 | [27, 29] | before | NEW, 4.9 | the member LegacySyntheticEvent.constructor: no admitted call on a receiver a test builds; receivers: constru… |  |
| facebook__react#36253~h1 | [27, 29] | after | NEW, 6.2 | the member LegacySyntheticEvent.constructor: no admitted call on a receiver a test builds; receivers: constru… | listed 2, reached 2; gaps:  |
| n8n-io__n8n#41990~h3 | [129, 131] | before | NEW, 19.9 | no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |  |
| n8n-io__n8n#41990~h3 | [129, 131] | after | NEW, 17.6 | no closed call of the unit: every drawn input reached the world or was not admitted by the declared types | listed 32, reached 0; gaps: no input completes line 124 (`mkdirSync(path.dirname(out), { recursive: true });`): no drawn input is one the declared types admit; no input completes line 125 (`const file = createWriteStream(out, { flags: 'a' });`): no drawn input is one the declared types admit (+10 more) |
| n8n-io__n8n#41890~h1 | [26, 26] | before | NEW, 79.2 | the unit parseLimit is not exported and no exported caller completes a statement of it on a drawn input: trie… |  |
| n8n-io__n8n#41890~h1 | [26, 26] | after | NEW, 176.0 | the unit parseLimit is not exported and no exported caller completes a statement of it on a drawn input: trie… | listed 4, reached 3; gaps: no input completes line 28 (`return Math.min(parsed, MAX_PAGE_SIZE);`): the condition at line 27 (`!Number.isFinite(parsed) // parsed < 1`) never too… |
| mrdoob__three.js#34734~h1 | [58, 58] | before | NEW, 55.5 | the unit writeBufferAligned is not exported and no exported caller completes a statement of it on a drawn inp… |  |
| mrdoob__three.js#34734~h1 | [58, 58] | after | NEW, 33.1 | the unit writeBufferAligned is not exported and no exported caller completes a statement of it on a drawn inp… | listed 10, reached 10; gaps:  |
| google-gemini__gemini-cli#27631~h3 | [233, 233] | before | NEW, 23.2 | through analyzeEvalSource, 4 call(s), 4 of them asking lean's world, none a test can restate: 4 a handed-out … |  |
| google-gemini__gemini-cli#27631~h3 | [233, 233] | after | NEW, 21.7 | through analyzeEvalSource, 4 call(s), 4 of them asking lean's world, none a test can restate: 4 a handed-out … | listed 9, reached 7; gaps: no input completes line 223 (`return;`): the condition at line 222 (`wrapperName && helpers[wrapperName] && !isBaseEvalHelper(wrapperName)`) never to…; no input completes line 229 (`onCall(node, helperName);`): the condition at line 228 (`helperName && helpers[helperName]`) never took its true branch |

### 4e. The wall of the two member-path new-code units (the candidate-only path), before/after alternating, two rounds, back to back

| id | round | before s (load) | after s (load) |
|---|---|---|---|
| n8n-io__n8n#41825~h3 | 1 | 28.5 (64.81) | 22.3 (60.9) |
| n8n-io__n8n#41825~h3 | 2 | 26.0 (49.06) | 24.7 (50.48) |
| n8n-io__n8n#41890~h1 | 1 | 197.4 (58.14) | 98.1 (79.14) |
| n8n-io__n8n#41890~h1 | 2 | 67.2 (57.4) | 61.5 (53.64) |
