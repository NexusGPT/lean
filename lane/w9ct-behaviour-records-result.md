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
