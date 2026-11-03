# w9be-unexported-helpers: result

Lane w9be, branch `lane/w9be-unexported-helpers`, on lean `lane/w9au-import-follow` at 5d75668912. Design:
`langs/ts/design/w9be-unexported-helpers.md`.

## What changed

A new top-level unit that no export names is no longer refused on sight. The writer takes the exported functions of
its file that call it, directly or through other unexported functions of the file. It draws each caller as runNew
draws a unit, with the helper's statement probes on, and keeps the calls that complete a statement of the helper. The
test imports and calls the caller and asserts its outcome and its world requests. The mutants are planted in the
helper and killed through the caller. The record is `new:proposed-test` with `through: { callers, tried, reaches }`.
When there is no test, the reason names the gap:
- no exported function calls the helper; it then also names the class members that call it (the member limit
  stands) and a call at the module's top level;
- or the callers tried, each with its admitted calls, and the first statement none reached.

Functions touched:
- `exec/new-test.mjs`: `callersOf` (new), `throughCallers` (new), `CALLERS` (new, 4), `importLine` (new),
  `writeNewTest`, `testText`, `killsOf`;
- `exec/new-unit.mjs`: `runNew` (passes `drawCaller`; the inline `caseOf` now calls `caseRecord`), `caseRecord` (new),
  `callerCases` (new), `exportKind` (now exported);
- `tests/break.mjs`: `new-test-caller`, `new-test-through`, `new-test-caller-none`;
- tests: `tests/new-unit-test.mjs` (3 mechanism checks, 5 plain checks, and one plain check repointed: "a helper no
  export reaches" was calc.ts `helper`, which `usesHelper` does reach and which now gets its test; the check is now
  helpers.ts `orphan`, which nothing calls);
- fixtures: `tests/fixtures/new-unit-test/helpers.ts`, `evidence.ts` (new), pair `tests/pairs/new_unit_test_through`
  (new).

## Validators

`node tests/new-unit-test.mjs` (the final code):

```
| new-reach | the statements of a unit no parent holds are probed and counted | PASS | listed 7, reached 7, missed [] |
| new-test-cases | every closed call is a case | PASS | closed 24, cases 5 |
| new-test-source | a returned value prints as its JavaScript | PASS |     expect(bucket(0, "")).toEqual(":zero"); |     expect(bucket(1, "")).toEqual(":positive(1)"); |
| new-test-check | the text runs under the runner model against the candidate | PASS | {"files":1,"selected":5,"passed":5,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-mutants | mutants planted in the unit are told apart by the kept cases | PASS | planted 15, killed 15 |
| new-test | the writer runs: a record, or the reason none is written | PASS | proposed |
| new-test-world | a unit that asks the world gets a test from its calls and lean's answers to them | PASS | world {"asked":24,"stubs":3,"calls":6,"surfaces":["global:fetch"]}, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-stubs | the answers are stubs in the runner's dialect, and the test passes under them | PASS | vi.mock("node:fs", () => { const m = { readFileSync: vi.fn(), writeFileSync: vi.fn() }; return { ...m, default: m }; }); |     vi.mocked(stu; check {"files":1," |
| new-test-calls | the requests the unit made are asserted (a write's path and content) | PASS | calls 8: expect(stub_node_fs.writeFileSync).toHaveBeenNthCalledWith(1, "note.txt", ""); |
| url-strings | a unit that hands a string to the URL parser meets one it admits (the request is made) | PASS | const fetchStub = vi.fn().mockResolvedValueOnce(new Response("false", { status: 200, statusText: "OK", headers: { "content-type": "applicati |
| reach-resolve | an alias of another workspace package's own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test | PASS | cases 3, check {"files":1,"selected":3,"passed":3,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | PASS | every admitted input reached the world (24 of 24): names document (main.ts:3); get arg0.read; call arg0.read |
| reach-packages | a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test | PASS | cases 2, check {"files":1,"selected":2,"passed":2,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-builtins | a Node builtin read without Node's declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test | PASS | cases 4, check {"files":1,"selected":4,"passed":4,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| reach-reason | an import still not followed names why (`@/meta/version`: the tsconfig path names no file) | PASS | every admitted input reached the world (24 of 24): an import lean cannot follow: `VERSION` (banner.ts:5): the tsconfig path for '@/meta/version' names no file;  |
| new-test-caller | an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached | PASS | through ["key"], listed 2, reached 2, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| new-test-through | the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it | PASS | expect(key("", "")).toEqual(":");; mutants planted 1 (in normalise 1), killed 1 |
| new-test-caller-none | no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached | PASS | the unit special is not exported and no exported caller completes a statement of it on a drawn input: tried label (24 admitted call(s)); the first statement non |
| plain | a helper two calls below its exported caller is tested through it (quote through line, by field) | PASS | through ["line"], reached 1 of 1, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | a private merge of two record lists is tested through its exported builder (mergeNotes through buildPrompt) | PASS | reached 6 of 6, mutants 4/4, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | a helper only a class member calls keeps the member limit, and the reason names the member | PASS | the unit pad is not exported and no exported function of its file calls it; called by Ticket.code, a member the runner cannot call by name (the member limit): t |
| plain | a `.js` specifier naming a `.ts` file is followed (TypeScript's own resolution): the unit gets a test | PASS | cases 1, check {"files":1,"selected":1,"passed":1,"failed":0,"world":0,"notModelled":0,"unsettled":0} |
| plain | node:net called by the unit is mocked with lean's answers | PASS | vi.mock("node:net", () => { const m = { isIP: vi.fn() }; return { ...m, default: m }; }); | vi.mocked(stub_node_net.isIP).mockReturnValueOnce(false); |
| plain | the clock read once is fake timers at lean's instant | PASS | vi.setSystemTime(1700000007922); | expect(stamp("")).toEqual("@1700000007922"); |
| plain | Math.random is spied with lean's draws | PASS | vi.spyOn(Math, 'random').mockReturnValueOnce(0.14662797399796546); |
| plain | an argument lean answers member by member is passed as an object of its answers, its calls asserted | PASS | const input_arg0 = { find: vi.fn().mockResolvedValueOnce({ find: "v1fmo", id: 1, name: "" }), count: vi.fn().mockReturnValueOnce(-791) }; |
| plain | a unit that asks the world where no stub answers gets no test, and the reason names the surface | PASS | 24 call(s), 24 of them asking lean's world, none a test can restate: each holds a value of lean's world, hands out a function, or asks the world where no stub a |
| plain | a helper only the module's top level calls gets no test, and the reason says where it is called | PASS | the unit banner is not exported and no exported function of its file calls it; called at the module's top level (the file's own evaluation, no function a test c |
| plain | a helper nothing calls gets no test, with the reason | PASS | the unit orphan is not exported and no exported function of its file calls it: the repository's runner cannot reach it (needs a stub) |
| plain | a promise-returning unit is awaited | PASS |     await expect(later(0)).resolves.toEqual(1); |
new-unit-test: 30 checks, 0 failed
exit 0
```

`node tests/new-unit-test.mjs --break`:

```
| new-reach | the statements of a unit no parent holds are probed and counted | RED (caught) | listed 0, reached 0, missed [] |
| new-test-cases | every closed call is a case | RED (caught) | no record: no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |
| new-test-source | a returned value prints as its JavaScript | RED (caught) | no text |
| new-test-check | the text runs under the runner model against the candidate | RED (caught) | no check on the record |
| new-test-mutants | mutants planted in the unit are told apart by the kept cases | RED (caught) | no mutants on the record |
| new-test | the writer runs: a record, or the reason none is written | RED (caught) | neither record |
| new-test-world | a unit that asks the world gets a test from its calls and lean's answers to them | RED (caught) | no closed call of the unit: every drawn input reached the world or was not admitted by the declared types |
| new-test-stubs | the answers are stubs in the runner's dialect, and the test passes under them | RED (caught) | the test does not pass under lean's runner model on the candidate (selected 5, passed 2, failed 0, world 3, not modelled 0, unsettled 0; the test reached the wo |
| new-test-calls | the requests the unit made are asserted (a write's path and content) | RED (caught) | calls 0: none asserted |
| url-strings | a unit that hands a string to the URL parser meets one it admits (the request is made) | RED (caught) | a test from the closed calls completes 0 of 2 statements of the unit (missed: lines 7, 8): below the bar, no test proposed |
| reach-resolve | an alias of another workspace package's own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `tick` (clock.ts:5): no tsconfig path for '@lib/tick', and no package '@lib/tic |
| reach-resolve | a workspace package is read from its source, named by its manifest's build entry (dist/main.js from src/main.ts): what the source reads is seen | RED (caught) | no drawn input is one the declared types say they admit (24 of 24: a parameter type lean reads as opaque, a type parameter, or a draw wider than the d |
| reach-packages | a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `v7` (ids.ts:5): package 'uuid' has no declarations the checker reads; get arg0 |
| reach-builtins | a Node builtin read without Node's declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `isIP` (host.ts:5): 'node:net' is a Node builtin without its declarations; get  |
| reach-reason | an import still not followed names why (`@/meta/version`: the tsconfig path names no file) | RED (caught) | every admitted input reached the world (24 of 24): an import lean cannot follow: `VERSION` (banner.ts:5); get arg0.text; call arg0.text |
| new-test-caller | an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached | RED (caught) | the unit normalise is not exported: the repository's runner cannot import it (needs a stub) |
| new-test-through | the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it | RED (caught) | through key, the test does not pass under lean's runner model on the candidate (selected 0, passed 0, failed 0, world 0, not modelled 0, unsettled 0; ) |
| new-test-caller-none | no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached | RED (caught) | the unit special is not exported: the repository's runner cannot import it (needs a stub) |
new-unit-test --break: 18 checks, 0 failed
exit 0
```

`node tests/run.mjs --pair new_unit_test_through --jobs 1` (first run, at ed7715dad7; re-run in the regression block
below):

```
| kind | name                  | check                                                        | res  | lsc accepts | detail
| pair | new_unit_test_through | candidate.ts mergeEntries NEW                                | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_through | candidate.ts mergeEntries records new:proposed-test          | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair | new_unit_test_through | candidate.ts slug NEW                                        | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_through | candidate.ts slug records new:proposed-test                  | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"}]}
| pair | new_unit_test_through | candidate.ts cents NEW                                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | new_unit_test_through | candidate.ts cents records new:coverage no new:proposed-test | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:coverage","reason":"the unit cents is not exported and no exported function of its file calls it; called by Price.inCents, a member the runner cannot call by name (the member limit): the repository's runner cannot reach it (needs a stub)"}]}
| TOTAL | 6 checks | ALL PASS |
```

Regression on the final code: `/tmp/w9be-regress.sh` ran the three test files and opaque-unit, then was stopped by my shell's background time limit before the pairs. The pairs were re-run on their own:

```
w9k-new-code exit 0 : 0 FAIL lines
w9ab-world-calls exit 0 : 0 FAIL lines
w9ac-compare-literals exit 0 : 0 FAIL lines
opaque-unit --break exit 1 (1 wanted)
callee_fact: | TOTAL | 7 checks | ALL PASS |
new_unit_test: | TOTAL | 2 checks | ALL PASS |
new_unit_test_world: | TOTAL | 12 checks | ALL PASS |
new_unit_test_imports: | TOTAL | 10 checks | ALL PASS |
new_unit_test_through: | TOTAL | 6 checks | ALL PASS |
```

`tests/w9au-*.mjs`: none exists in this tree (`ls tests | grep w9au` is empty).

## Measured

### The 8-PR census (`bench/new_unit_facts.py --set dev --only <8> --jobs 2`, lean 279972d428)

Records: `/root/da-bench/w9be/dev-after2` (log `dev-after2.log`: exit 0 in 910 s, all 8 ok, started at load 54.67).
Before: w9au's `/root/da-bench/w9au/dev-after` (lean c5a5d40034; this lane's base is 5d75668912, which adds only
970ee36e3e, a reach edit). Counted the same way on both: rows with verdict NEW, and the writer's record per row.

| | before | after |
|---|---|---|
| NEW units | 120 | 121 (the extra one is three.js `_getMaterial`, which the base run lost to a harness timeout) |
| refused with `not exported: the repository's runner cannot import it` | 4 | 0 |
| unexported units that now go to their callers | – | 23 |
| proposed tests | 0 | 0 |
| units outside those 23 whose writer reason changed | – | 1: svelte `has_pending_batches`, 29 → 30 calls (load: the base run skipped one input on a timeout) |

None of the 23 gets a proposed test. Each is stopped with a named reason:
- 12 by the member limit: the only callers are class methods;
- 4 because their callers do reach them but every reaching call asks the world where no stub answers;
- 7 because no exported caller reaches them on an admitted draw.

The first run at ed7715dad7 (`/root/da-bench/w9be/dev-after`, 1770 s) showed 21 class members whose reason had moved
from the world's reason to "is a member". That was a side effect of moving the binding test ahead of the usable test.
54a6d661b0 moved only the export test; the census above is that fix.

| PR | file | unit | before | after | callers tried (admitted calls / calls reaching the helper) |
|---|---|---|---|---|---|
| cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `nonEmpty` | not exported | callers reach it; their calls ask the world (`names process (paths.ts:13)`) | claudeCodeProjectsDir 30/30; codexHomeDir 30/30; opencodeDataDir 30/30 |
| cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `runtimeEnvironment` | world (30 calls asking) | no caller reaches it: an expression body, no statement probed | claudeCodeProjectsDir 30/0; codexHomeDir 30/0; opencodeDataDir 30/0 |
| cline#13827 | `sdk/packages/core/src/services/session-import/paths.ts` | `userHome` | not exported | callers reach it; their calls ask the world (`names process (paths.ts:13)`) | claudeCodeProjectsDir 30/26; codexHomeDir 30/22; opencodeDataDir 30/27 |
| gemini-cli#26655 | `packages/core/src/context/utils/formatNodesForLlm.ts` | `getSemanticToolWrapper` | not exported | no caller reaches it (first statement line 23) | formatNodesForLlm 5/0 |
| gemini-cli#26655 | `packages/core/src/context/utils/snapshotGenerator.ts` | `isNumberArray` | world (30 calls asking) | member limit: `SnapshotGenerator.synthesizeSnapshot` | – |
| gemini-cli#26655 | `packages/core/src/context/utils/snapshotGenerator.ts` | `isString` | world (30 calls asking) | member limit: `SnapshotGenerator.synthesizeSnapshot` | – |
| gemini-cli#26655 | `packages/core/src/context/utils/snapshotGenerator.ts` | `isStringArray` | world (30 calls asking) | member limit: `SnapshotGenerator.synthesizeSnapshot` | – |
| gemini-cli#26655 | `packages/core/src/context/utils/snapshotGenerator.ts` | `isTaskArray` | world (30 calls asking) | member limit: `SnapshotGenerator.synthesizeSnapshot` | – |
| immich#32498 | `web/src/lib/queries/config-user.query.ts` | `withEffectiveFlags` | not exported | callers reach it; their calls ask the world | getUserConfigQuery 30/30 |
| three.js#34585 | `src/extras/PMREMGenerator.js` | `_getBlurMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._blur` | – |
| three.js#34585 | `src/extras/PMREMGenerator.js` | `_getGGXMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._applyPMREM` | – |
| three.js#34585 | `src/extras/PMREMGenerator.js` | `_getIntegrationMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._applyPMREM` | – |
| three.js#34585 | `src/extras/PMREMGenerator.js` | `_getMaterial` | no record (the base run's harness timeout) | member limit: `PMREMGenerator.compileCubemapShader` and 4 more | – |
| three.js#34585 | `src/renderers/common/extras/PMREMGenerator.js` | `_getBlurMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._blur` | – |
| three.js#34585 | `src/renderers/common/extras/PMREMGenerator.js` | `_getGGXMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._applyPMREM` | – |
| three.js#34585 | `src/renderers/common/extras/PMREMGenerator.js` | `_getIntegrationMaterial` | world (30 calls asking) | member limit: `PMREMGenerator._applyPMREM` | – |
| n8n#42174 | `packages/@n8n/nodes-langchain/nodes/vendors/Microsoft/microsoft-utils.ts` | `fetchExportToken` | no closed call | no caller reaches it: neither caller has an admitted draw (line 666) | configureAdapterProcessCallback 0/0; configureActivityCallback 0/0 |
| n8n#42174 | same | `getAgentIdentity` | no closed call | the same (line 627) | the same |
| n8n#42174 | same | `isExportToMicrosoftEnabled` | world (30 calls asking) | the same (line 634) | the same |
| n8n#42174 | same | `refreshExportToken` | no closed call | the same (line 646) | the same |
| n8n#42174 | `packages/cli/src/observability/otel-sdk.ts` | `resourceDetectors` | world (30 calls asking) | member limit: `OtelSdk.start` | – |
| svelte#18881 | `packages/svelte/src/internal/client/reactivity/async.js` | `resume_batch` | world (7 calls asking) | no caller reaches it (first 4 of 5 callers tried, line 190) | capture 30/0; save 30/0; run 30/0; flatten 30/0 |
| svelte#18881 | `packages/svelte/src/internal/client/runtime.js` | `keep_dependencies` | world (30 calls asking) | callers reach it; their calls ask the world | update_reaction 22/4; update_effect 7/0 |

### The six new-code ids (`hour.py --only`, lean 279972d428)

Command (hour.md): `python3 -I bench/hour.py --set slice --only cline__cline#13857~m1,cline__cline#13857~m2,mrdoob__three.js#35267~m3,cline__cline#13799~m1,cline__cline#13799~m2,cline__cline#13799~m3 --lean /root/lanes/w9be-unexported-helpers/tree --lean-head 279972d428 --name w9be-six-279972d428-1 --out /root/da-bench/w9be/hour --jobs 2 --no-lock --lean-timeout 1500 --giant-timeout 1800 --oracles reuse --floor-gb 20 --load-max 1000 --units auto`, under `nice -n 15`.

`279972d428 M rendered 0 of 6 (0.0 %), record 0 of 6, completed 3 of 6, wall 101.0 min`. hour exit 0 in 6058 s,
highest load 119.1.

| id | unit | the writer's record |
|---|---|---|
| cline#13857~m1, ~m2 | `mergePromptEvidence` | `the unit mergePromptEvidence is not exported and no exported function of its file calls it; called by CloudSessionManager.send, a member the runner cannot call by name (the member limit): the repository's runner cannot reach it (needs a stub)` |
| cline#13799~m1, ~m2, ~m3 | `request` | `the unit request is not exported and no exported function of its file calls it: the repository's runner cannot reach it (needs a stub)` |
| three.js#35267~m3 | `getPointShadowDepthFn` | `... no exported function of its file calls it; called by PointShadowNode.getShadowFilterFn, PointShadowNode.setupShadowFilter, a member the runner cannot call by name (the member limit) ...` |

- **cline#13857.** `mergePromptEvidence`'s one caller is `CloudSessionManager.send` (cloud-sessions.ts:1483), a class
  method. The member limit stands, and the reason names it. `send` itself is refused by its own reach (`names process
  (index.ts:1317)`), so even with the member limit lifted, the next gate is the world.
- **cline#13799.** `request` is called from the repro script's own top level. After the battery, the reason gained
  `; called at the module's top level (the file's own evaluation, no function a test calls by name)`. That is checked on
  the fixture (helpers.ts `banner`). The battery ran before that edit, so its record lacks the clause.
- **The cline#13857 sides** stopped at their time budget: m1 30 of 34 units, m2 22 of 34, at load up to 119. The base
  runs differ: s75 stopped at 29 of 34; w9au reached 34 of 34 (797 s and 919 s). `mergePromptEvidence` has no exported
  caller, so no caller is drawn for it. All the other units of those sides are class members, which never take the
  through path. The stop is the load's, not this lane's draws.
- Of the other NEW units of those sides, none changed reason against w9au's table (`CloudSessionManager.*`: reach or
  the PR test's mocks).

## What the brief asked and what holds

- helpers.ts `normalise` through `key`: **a test**: 2 of 2 statements, self-check passed, the mutant lean plants in
  `normalise` (changed-return, line 5) killed through `key`.
- **The brief's own mutant (drop `.toLowerCase()`) is not killed.** The proposed test, `key("", "")`, run with
  `check.mjs --tests` against a copy of helpers.ts with `return trimmed;`, passes: `{"selected": 1, "passed": 1,
  "failed": 0}`. lean's `mutate.mjs` has no kind that drops a call from a chain, so that mutant is never planted, and
  case selection (reach, then kills) keeps no case with an upper-case letter. The fix is a "naked receiver" kind in
  `mutate.mjs`. That is outside this lane: `tests/mutants.mjs` KINDS, the mutants fixture and the hard-mutants
  reference comparison would all change.
- evidence.ts (the shape of `mergePromptEvidence`, its own text) through `buildPrompt`: **a test**, 6 of 6
  statements, mutants 4 of 4 killed.
- A helper only a member calls: the member limit stands, named (`Ticket.code`; the pair's `Price.inCents`).
- The gemini-cli type guards: their one caller is `SnapshotGenerator.synthesizeSnapshot`, a member. They now stop at
  the member limit, named, not at the world.

## Departures from the rules, stated

- One command used `2>/dev/null` (a single-fixture run of `special`, exit captured, 0). No other command discarded
  stderr.
- The battery and the first census started at load under 60 by a gate. The regression and check runs were not gated;
  they ran under `nice -n 15`, `--jobs 1`.
- Commits carry the owner's `Co-Authored-By: Claude Fable 5.1` line as the brief asks; the session model is Opus 5.5.
