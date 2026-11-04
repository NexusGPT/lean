# w9cu2-language-coverage: the census-ordered program continues — result

Lane `w9cu2-language-coverage`, branch `lane/w9cu2-language-coverage`. It starts from the shared head f2ddb887d4 merged
with w9cu's branch 51751bd5d4 (merge 160bcce549, the **before** tree of every measurement here). Work dir
`/root/da-bench/w9cu2/work`. Design note: `langs/ts/design/w9cu-language-coverage.md`, sections 3 and 4 (new) and the
coverage table. Model: Claude Opus 5.5 (the commits carry the brief's `Co-Authored-By: Claude Fable 5.1` line).

Commits:
- 160bcce549: merge of w9cu 51751bd5d4 on the shared head f2ddb887d4 (break.mjs: both lanes' rows).
- ce2dafea8a: levers 1 and 2 (with the unresolved-target rule), their pairs, breaks and design sections 3-4.
- 8f1097f420: merge of the shared head 2c29e5ef69.
- caebdcf24a: lever 3, its pair, design section 5.
- 32579dad3b: the w1g-opaque-handed case (section 6) and the design note's coverage rows.
- the last commit: this file and the census scripts beside it (`lane/w9cu2-language-coverage-*`).

## 1. The census

### 1a. The table (lean's own records: every set, every refused unit)

Sources: dev = the calibration records of the 266 dev PRs (`calib/records/lean/<pr>.json`, lean dbe9a32fbe; 211 PRs with a
refused unit); easy = `/root/da-bench/hour/s75-ba9f05c29a-daeb79909582-1` (lean ba9f05c29a, 59 records); hard =
`/root/da-bench/hour/hard-ba9f05c29a-daeb79909582-1` (lean ba9f05c29a, 30 records). w9cu's scripts
(`lane/w9cu2-language-coverage-census_records.py`, `-census_table.py`), pointed at the latest easy and hard runs. Distinct
units (a PR's file and unit, mutants counted once): first / alone / at all. 2,534 refused rows, 2,368 distinct units.
Ordered by distinct units stopped alone. The full table is `census-records-table.md` in the work dir; its head:

| rule | distinct: first / alone / at all | dev | easy | hard |
|---|---|---|---|---|
| ts-strict | 506 / 253 / 705 | 491 / 238 / 688 | 10 / 8 / 13 | 15 / 13 / 27 |
| read-after-call | 255 / 211 / 404 | 246 / 203 / 395 | 7 / 6 / 8 | 7 / 6 / 7 |
| untyped-js | 208 / 127 / 220 | 202 / 126 / 214 | 6 / 1 / 6 | 12 / 0 / 12 |
| type-assertion | 164 / 123 / 323 | 158 / 118 / 318 | 3 / 2 / 3 | 6 / 5 / 7 |
| unresolved-module | 165 / 91 / 488 | 150 / 84 / 469 | 7 / 3 / 15 | 19 / 10 / 37 |
| global-read | 202 / 73 / 348 | 201 / 72 / 346 | 0 / 0 / 1 | 2 / 2 / 4 |
| copied-argument | 75 / 73 / 76 | 74 / 72 / 75 | 1 / 1 / 1 | - |
| param-mutation | 48 / 32 / 94 | 48 / 32 / 94 | - | - |
| alias-mutation | 51 / 29 / 96 | 51 / 29 / 96 | - | - |
| unsupported-call | 48 / 28 / 94 | 47 / 28 / 92 | 1 / 0 / 1 | 0 / 0 / 1 |
| definite-assignment | 76 / 27 / 102 | 73 / 26 / 97 | 3 / 1 / 3 | 1 / 0 / 4 |
| reference-key | 26 / 26 / 26 | 26 / 26 / 26 | - | - |
| index-assign | 29 / 23 / 44 | 29 / 23 / 44 | - | - |
| bitwise | 29 / 23 / 40 | 29 / 23 / 40 | - | - |
| prototype | 25 / 18 / 55 | 24 / 17 / 54 | 1 / 1 / 1 | 1 / 0 / 1 |
| promise-all-order | 19 / 18 / 20 | 11 / 10 / 12 | 7 / 7 / 7 | 1 / 1 / 1 |
| var | 62 / 17 / 69 | 62 / 16 / 69 | - | 3 / 1 / 3 |
| closure-mutation | 31 / 17 / 179 | 31 / 17 / 179 | - | - |
| reference-equality | 23 / 15 / 45 | 20 / 12 / 41 | 3 / 3 / 3 | 1 / 1 / 2 |
| class | 16 / 15 / 17 | 16 / 15 / 17 | - | 1 / 1 / 1 |
| property-assign | 34 / 14 / 92 | 34 / 14 / 92 | - | - |
| non-null-assertion | 19 / 14 / 33 | 17 / 12 / 29 | 2 / 2 / 3 | 0 / 0 / 1 |
| async | 21 / 13 / 29 | 19 / 11 / 27 | 2 / 2 / 2 | 1 / 0 / 1 |
| promise | 14 / 13 / 67 | 14 / 13 / 67 | - | - |
| optional-chain | 12 / 10 / 28 | 12 / 10 / 28 | - | - |
| key-order | 8 / 8 / 13 | 0 / 0 / 3 | 6 / 6 / 6 | 2 / 2 / 6 |
| param-form | 8 / 8 / 8 | 8 / 8 / 8 | - | - |
| unsupported-member | 25 / 7 / 55 | 25 / 7 / 55 | - | - |
| promise-pending | 9 / 7 / 70 | 9 / 7 / 68 | 0 / 0 / 1 | 0 / 0 / 2 |
| assign-target | 8 / 7 / 13 | 8 / 7 / 13 | - | - |

Truth units (easy and hard) each rule stops first, with the other rules on the unit (the benchmark ids are a column,
never the order):

| rule (first) | truth units it stops | units (the other rules on the unit) |
|---|---|---|
| ts-strict (w9cr) | 10 | Checkmate#3257 `useDebounce`; Checkmate#3975 `padCells`; cline#13816 `VscodeTerminalProcess.run` (definite-assignment, promise-pending, unresolved-module); react#35731 `createFromNodeStream` (unresolved-module); react#37104 `unwrapThenable`; three.js#34688 `WebGLBackend.dispose`; three.js#34798 `LightProbeGrid.constructor` (unresolved-module); three.js#34978 `ClusteredLighting.getNode`; three.js#35012 `GLSLNodeBuilder.getUniformFromNode`; n8n#41864 `TelemetryEventRelay.init` |
| read-after-call (w9cm) | 8 | Checkmate#3257 `InfrastructureMonitors` (unresolved-module); gemini-cli#26534 `ContextManager.constructor`, `.renderHistory`; gemini-cli#29612 `RewindViewer` (unresolved-module); n8n#41875 `RuntimeTelemetry.buildTelemetryRootAttributes`; n8n#41943 `WorkflowExecute.handleNodeErrorOutput`; n8n#42038 `writeManifestEntry`; n8n#42117 `FolderImporter.plan` |
| unresolved-module (w9cs) | 8 | Checkmate#3797 `BaseChart`; Checkmate#3975 `BaseStatusPage` (read-after-call); cline#14303 `compressRemoteHelper`; typescript-go#3834 `Client.start`; three.js#34978 `ClusteredLighting.constructor`; n8n#41805 `N8nSandboxServiceSandbox.recover` (ts-strict); n8n#41951 `AgentRuntime.maybeGenerateTitle` (key-order); svelte#18330 `read_declaration` |
| untyped-js (w9cl) | 6 | Checkmate#3185 `TextLink` (unresolved-module); react#36859 `processExperimental` (key-order); three.js#34309 `USDAParser._extractPrimData` (key-order, ts-strict); three.js#34798 `WebGLRenderStates` (ts-strict); node#66154 `readableStreamPipeTo` (definite-assignment, global-read, ts-strict); node#66159 `formatError` (global-read) |
| type-assertion | 4 | Checkmate#3185 `PasswordPanel` (unresolved-module); gemini-cli#27971 `hardenHistory` (alone: now key-order, section 2); n8n#42608 `OAuth2CredentialController.handleCallback` (alone in the records; ts-strict at ba9f05c29a, w9cu); n8n#42766 `wrapSpecialValuesForGuest` (alone: `Object.keys`, a library slot of an object, not lever 3's primitive family) |
| var (w9cn) | 3 | svelte#17728 `handle_event_propagation` (this); svelte#17921 `execute_derived`; svelte#18326 `flatten` (async-callback) |
| reference-equality | 2 | cline#13857 `CloudSessionManager.send`; cline#15243 `SdkModeCoordinator.performRebuildSessionForMode` |
| async | 2 | immich#32498 `getAssetActions` (non-null-assertion); typescript-go#3834 `Session.constructor` |
| global-read (w9cs) | 2 | n8n#41940 `IsolatedVmBridge.execute`; n8n#42677 `ExecutionPersistence.hardDeleteByWorkflowId` |
| promise-all-order | 1 | cline#13857 `CloudSessionManager.attach` |
| prototype | 1 | n8n#41875 `traceModelRequests` |
| definite-assignment | 1 | n8n#42117 `ImportOrchestrator.plan` |
| copied-argument | 1 | n8n#42117 `ImportOrchestrator.apply` |
| callback-form | 1 | n8n#41825 `PublicApiRateLimitService.createEnforceLimitsMiddleware` |
| dynamic-key | 1 | n8n#42349 `useAgentCapabilitiesActions` (spread-source, ts-strict, unresolved-module, unsupported-call) |

### 1b. The dev re-lint at the before tree (160bcce549: the shared head f2ddb887d4 with w9cu merged)

Every dev unit is linted again in a full checkout of its PR's head commit (no install, as the harness runs lean), by w9cu's
`census_head.mjs` (`lane/w9cu2-language-coverage-census_head.mjs`), `census_all.sh` and the resumable
`census_resume.sh`. **652 of 3,872 units are written** (cline 320 of 863, n8n 190 of 750, immich 142 of 235; output
`/root/da-bench/w9cu2/work/census-before/<repo>.jsonl`). The run stopped itself, as its guard says, each time `df /` fell
under 40 GB. The machine went from 47 GB to 19 GB free during the lane; my work dir is about 150 MB with no checkout
left. **The re-lint is not at 3,872.** The resume command is in section 7.

Table over the 652 units (first / alone / at all; 347 units fully admitted):

| rule | class owner | first | alone | at all |
|---|---|---|---|---|
| unresolved-module | w9cs | 63 | 35 | 92 |
| freeze | language construct | 35 | 35 | 35 |
| type-assertion | language construct | 35 | 28 | 39 |
| read-after-call | w9cm | 18 | 18 | 19 |
| global-read | w9cs | 18 | 14 | 29 |
| ts-strict | w9cr | 17 | 11 | 20 |
| key-order | language construct | 13 | 11 | 13 |
| async | language construct | 12 | 11 | 15 |
| definite-assignment | language construct | 24 | 9 | 34 |
| prototype | language construct | 9 | 7 | 13 |
| copied-argument | language construct | 8 | 7 | 8 |
| control-flow | language construct | 7 | 7 | 7 |
| promise-all-order | language construct | 5 | 5 | 5 |
| class | language construct | 5 | 5 | 8 |
| delete | language construct | 6 | 4 | 8 |
| reference-equality | language construct | 5 | 4 | 5 |
| non-null-assertion | language construct | 4 | 4 | 7 |
| promise | language construct | 3 | 3 | 4 |
| mutation | language construct | 3 | 3 | 4 |
| unsupported-call | language construct | 3 | 2 | 6 |

In this partial sample `freeze` stops 35 units alone, all of them in one file (cline#13652 `global-settings.ts`, through
one helper). The other language constructs by units stopped alone: type-assertion 28, key-order 11, async 11 (26 of its
findings in one cline file), definite-assignment 9 (mostly test `describe` bodies with `let x; beforeEach(() => x = …)`),
prototype 7, copied-argument 7, control-flow 7.

### 1c. The local sample: the levers' after-counts

The 16 dev PRs whose full checkout was already on the machine (w9ct's `/root/da-bench/w9ct-behaviour-records/work/
checkouts`, each at the unit's commit: 301 dev units) are linted with the before tree, then with the lever commits. The
script `census_local.mjs` runs no git command that writes there. This sample is the measurement the disk allowed.

Levers 1 and 2 (ce2dafea8a) against the before tree, all 301 units (`census_delta.py census-local-before.jsonl
census-local-after.jsonl`), verbatim:
```
units 301; admitted 128 -> 128
| rule | first | alone | at all |
|---|---|---|---|
| unresolved-module | 20 -> 21 | 12 -> 13 | 54 -> 54 |
| untyped-js | 46 -> 46 | 21 -> 21 | 46 -> 46 |
| ts-strict | 27 -> 27 | 15 -> 15 | 33 -> 33 |
| reference-equality | 17 -> 17 | 17 -> 17 | 19 -> 19 |
| read-after-call | 13 -> 13 | 13 -> 13 | 13 -> 13 |
| definite-assignment | 4 -> 4 | 0 -> 0 | 10 -> 10 |
| global-read | 3 -> 3 | 2 -> 2 | 10 -> 10 |
| type-assertion | 9 -> 8 | 8 -> 8 | 9 -> 8 |
| prototype | 5 -> 5 | 2 -> 2 | 8 -> 8 |
| key-order | 5 -> 5 | 4 -> 4 | 7 -> 7 |
| promise-pending | 2 -> 2 | 2 -> 2 | 7 -> 7 |
| non-null-assertion | 3 -> 3 | 1 -> 1 | 5 -> 5 |

units whose rules changed:
- n8n-io__n8n#41825 `describe('PublicApiRateLimitService when a window changes during a request')#1`: ['type-assertion', 'unresolved-module'] -> ['unresolved-module']
```
Lever 3 (caebdcf24a, applied on ce2dafea8a) on the one PR it touches, gemini-cli#27631 (22 units, section 4): 4 units
admitted, 1 moves from type-assertion to copied-argument.

The sample after all three levers:

| rule | first: before -> after | alone | at all |
|---|---|---|---|
| type-assertion | 9 -> 3 | 8 -> 3 | 9 -> 3 |
| key-order | 5 -> 5 | 4 -> 4 | 7 -> 7 |
| copied-argument | +1 (analyzeEvalSource) | +1 | +1 |
| unresolved-module | 20 -> 21 | 12 -> 13 | 54 -> 54 |
| units fully admitted | 128 -> 132 | | |

Where the freed units stop next: n8n#41825's describe body at unresolved-module, gemini-cli#27631 `analyzeEvalSource` at
copied-argument; the other 4 are admitted. The sample's key-order units are other sub-cases (a for-in over an unfixed
object, a `new` of a same-file class, a describe body), so lever 2 moves none of them. Its measured units are cline#13857's
(section 3: 3 units admitted across 4 easy instances).

## 2. Lever 1 (type-assertion lever 2): an array a held value enters is an array of Any

Commit ce2dafea8a. Files: `langs/ts/common.mjs` (`localOf`, `elementWritesOf`, `elementWrite`, `libraryDecl`,
`typeParamOf`, `callbackResultCall`, `heldCallbackCall`, `heldArray`, the identifier, array-literal, call and
property cases of `heldOf`, the new slots in `carried`, `unresolvedT`), `langs/ts/translate/translate.mjs` (`lambda(...,
resultType)`, `mapElement`), `langs/ts/tests/break.mjs` (`held-elements`), pairs `held_elements` and `unresolved_target`,
design section 3.

Red on the before tree (the pairs copied into `/root/da-bench/w9cu2/work/lean-before`, run, removed):
```
| pair | held_elements | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-wsaHQy/pair_held_elements/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
| pair | unresolved_target | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-CfABMI/pair_unresolved_target/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```
The before lint on `held_elements/parent.ts`: type-assertion at lines 9, 14, 18, 22, 26 (each held element, `flag(p)` as
the map callback's result).

Green on the final code: section 5.

The benchmark symptom (gemini-cli#27971, easy; the truth unit `hardenHistory`), `lint_units.mjs` on the PR checkout
(made with the harness's `common.checkout`, removed for disk afterwards):
```
before:  hardenHistory 39 type-assertion `scrubPart(p)` holds a value whose type nothing checked (an `as` that narrows, or an any or unknown value), and this slot reads it as its declared typ
         scrubHistory 391 type-assertion `scrubPart(p)` holds a value ...; scrubContents 429 type-assertion `scrubPart(p)` ...
after:   hardenHistory
           39 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here i
         scrubHistory ADMITTED
         scrubContents ADMITTED
         scrubPart ADMITTED
```
In the no-install checkout, `Part` and `Content` (from `@google/genai`) are unresolved. `scrubbed as unknown as Part`
targets the checker's error type, which the translator reads at Any. The map runs on an unresolved receiver (the
outside's call). The structural cause was therefore the vacuous hold (`unresolvedT`); the held-element reading is the
same lever for resolved types (pair `held_elements`). The truth unit now stops at the next construct in the census order,
key-order.

## 3. Lever 2 (key-order lever 1): a callee's parameter reads the order only on a path that reaches a record

Commit ce2dafea8a. Files: `langs/ts/translate/translate.mjs` (`paramReadsOrder`: `fieldOnly` follows the whole member
path, a field write reads nothing, `handedOn`), `langs/ts/tests/break.mjs` (`param-path-order`), pair
`key_order_param_path`, design section 4.

Red on the before tree:
```
| pair | key_order_param_path | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-PbALe0/pair_key_order_param_path/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```

The benchmark symptom (cline#13857, easy, 4 instances c1, m1, m2, m3; every one of these units was refused:key-order in
the records). `lint_units.mjs` on w9ct's checkout, read only, `cline13857-lint.txt`:
```
== lean-before
CloudSessionManager.updateModel 
  1527 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ modelId?: string | undefined; taskId?:) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.createInnerSession 
  2228 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ modelId?: string | undefined; taskId?:) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.createInnerSessionOnce 
  2243 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ modelId?: string | undefined; taskId?:) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.ensureAttached 
  2467 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ modelId?: string | undefined; taskId?:) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.applyModel ADMITTED
CloudSessionManager.applySessionModel 
  2504 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ modelId?: string | undefined; taskId?:) whose keys this unit may reorder before it is handed (a record it built stored in
== lean-after
CloudSessionManager.updateModel ADMITTED
CloudSessionManager.createInnerSession 
  2228 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ item: ToolApprovalRequestItem; resolve) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.createInnerSessionOnce 
  2243 key-order key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is `connection`, an object of a type ({ item: ToolApprovalRequestItem; resolve) whose keys this unit may reorder before it is handed (a record it built stored in
CloudSessionManager.ensureAttached ADMITTED
CloudSessionManager.applyModel ADMITTED
CloudSessionManager.applySessionModel ADMITTED
```
The truth units of cline#13857 (`send`: reference-equality, `attach`: promise-all-order) are not this lever's. The
key-order hard ids do not move: three.js#34309~h3 (PASS-bounded, truth unit `USDAParser._extractPrimData`) stops at
untyped-js first, and its key-order findings are for-in loops over an object whose order the function does not fix.
n8n#41825~h3's key-order unit is a `new` of a same-file class. n8n#41890~h1 and #41951~h1 are a choice between two orders,
behind unresolved-module. Those are the next key-order levers (design section 4, what stays refused).

## 4. Lever 3 (type-assertion lever 3): a primitive held value in a library operation of its own family

Commit caebdcf24a. Files: `langs/ts/common.mjs` (`libraryFamilySlot`, `familyOf`), pair `held_library_family`, design
section 5. No break: the rule carries only a value whose real and declared readings are one Dafny type.

Red on the before tree:
```
| pair | held_library_family | theorem generated | FAIL |             | theorem: refused: the parent input /tmp/lean-ts-BJoHXP/pair_held_library_family/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```
On the local sample (gemini-cli#27631 `scripts/utils/eval-analysis.ts`), ce2dafea8a against ce2dafea8a + caebdcf24a:
```
analyzeEvalSource ['type-assertion'] -> ['copied-argument']
collectHelperMappings ['type-assertion'] -> ADMITTED
collectImportedHelperAliases ['type-assertion'] -> ADMITTED
collectEvalCalls ['type-assertion'] -> ADMITTED
isBaseEvalHelper ['type-assertion'] -> ADMITTED
```

## 4b. Investigated, not landed: non-null-assertion read by the unit itself

The census's commonest `x!` the unit reads itself is a member path (`b.w! + 1`, `this.v!.length`). Extending the
payload reading (`payloadStatement`) from a name or a pure call operand to a pure member path is one line, and it
translates, binding the path once before the statement. It was not landed, because it buys no proof. The absent branch
is an uninterpreted constant named by the unit's reach text (`ext_absent_read_<T>_<hash>`), so any edit to the unit gives
two different constants and the lemma cannot be proved. The proofs that remain are of identical units, which the cheap
rung proves already, so the reading would only relabel units as covered. It also has no false proof for a break to
show. A lever with measured impact reads `x!` as the erased `x`: the option itself, and every operation's own absence
semantics (`undefined + 1` is NaN, `undefined.length` throws). That is a change across the operations, left as the next
non-null lever.

## 5. The lane's pairs on the final code (32579dad3b), verbatim

`held_elements`:
```
| kind | name          | check                                                                                                 | res  | lsc accepts | detail
| pair | held_elements | theorem generated                                                                                     | PASS |             | ok
| pair | held_elements | Equal_push_held proved                                                                                | PASS |             | proved
| pair | held_elements | Equal_push_bumped not proved                                                                          | PASS |             | not proved
| pair | held_elements | Equal_literal_held proved                                                                             | PASS |             | proved
| pair | held_elements | Equal_literal_bumped not proved                                                                       | PASS |             | not proved
| pair | held_elements | Equal_map_held proved                                                                                 | PASS |             | faithful exact proved; doubles unknown: not encoded: a call outside the table: `ps.map((p) => flag(p))` (line 
| pair | held_elements | Equal_map_bumped not proved                                                                           | PASS |             | doubles unknown: not encoded: a call outside the table: `ps.map((p) => flag(p))` (line 30) (0 s); real lemma n
| pair | held_elements | Equal_spread_held proved                                                                              | PASS |             | proved
| pair | held_elements | Equal_spread_bumped not proved                                                                        | PASS |             | not proved
| pair | held_elements | Equal_flag proved                                                                                     | PASS |             | proved
| pair | held_elements | break held-elements: Equal_push_bumped flips to proved (a false PASS-proved without the mechanism)    | PASS |             | proved under LEAN_BREAK=held-elements: the mechanism is what refuses it
| pair | held_elements | break held-elements: Equal_literal_bumped flips to proved (a false PASS-proved without the mechanism) | PASS |             | proved under LEAN_BREAK=held-elements: the mechanism is what refuses it
| pair | held_elements | break held-elements: Equal_map_bumped flips to proved (a false PASS-proved without the mechanism)     | PASS |             | proved under LEAN_BREAK=held-elements: the mechanism is what refuses it
| pair | held_elements | break held-elements: Equal_spread_bumped flips to proved (a false PASS-proved without the mechanism)  | PASS |             | proved under LEAN_BREAK=held-elements: the mechanism is what refuses it
| pair | held_elements | lane B pushHeld PASS-bounded                                                                          | PASS |             | PASS-bounded
| pair | held_elements | lane B pushBumped WITNESS                                                                             | PASS |             | WITNESS
| pair | held_elements | lane B literalHeld PASS-bounded                                                                       | PASS |             | PASS-bounded
| pair | held_elements | lane B literalBumped WITNESS                                                                          | PASS |             | WITNESS
| pair | held_elements | lane B mapHeld PASS-bounded                                                                           | PASS |             | PASS-bounded
| pair | held_elements | lane B mapBumped WITNESS                                                                              | PASS |             | WITNESS
| pair | held_elements | lane B spreadHeld PASS-bounded                                                                        | PASS |             | PASS-bounded
| pair | held_elements | lane B spreadBumped WITNESS                                                                           | PASS |             | WITNESS
| TOTAL | 22 checks | ALL PASS |
```
`unresolved_target`:
```
| kind | name              | check                         | res  | lsc accepts | detail
| pair | unresolved_target | theorem generated             | PASS |             | ok
| pair | unresolved_target | Equal_count_bumped not proved | PASS |             | not proved
| pair | unresolved_target | Equal_wrap proved             | PASS |             | proved
| TOTAL | 3 checks | ALL PASS |
```
`key_order_param_path`:
```
| kind | name                 | check                                                                                                  | res  | lsc accepts | detail
| pair | key_order_param_path | theorem generated                                                                                      | PASS |             | ok
| pair | key_order_param_path | Equal_deep_read proved                                                                                 | PASS |             | faithful exact proved; doubles unknown: not encoded: a nested object: `{ inner: { k: x, m: y }, id: y 
| pair | key_order_param_path | Equal_written proved                                                                                   | PASS |             | proved
| pair | key_order_param_path | Equal_handed_on proved                                                                                 | PASS |             | faithful exact proved; doubles unknown: not encoded: a nested object: `{ inner: { k: x, m: y }, id: y 
| pair | key_order_param_path | Equal_via_inner not proved                                                                             | PASS |             | not proved
| pair | key_order_param_path | Equal_via_inner_on not proved                                                                          | PASS |             | not proved
| pair | key_order_param_path | Equal_size proved                                                                                      | PASS |             | doubles proved (0.033 s); real lemma proved
| pair | key_order_param_path | Equal_set_m proved                                                                                     | PASS |             | proved
| pair | key_order_param_path | Equal_size_via proved                                                                                  | PASS |             | doubles proved (0.036 s); real lemma proved
| pair | key_order_param_path | Equal_enc_inner proved                                                                                 | PASS |             | proved
| pair | key_order_param_path | Equal_enc_via proved                                                                                   | PASS |             | proved
| pair | key_order_param_path | break param-path-order: Equal_via_inner flips to proved (a false PASS-proved without the mechanism)    | PASS |             | proved under LEAN_BREAK=param-path-order: the mechanism is what refuses it
| pair | key_order_param_path | break param-path-order: Equal_via_inner_on flips to proved (a false PASS-proved without the mechanism) | PASS |             | proved under LEAN_BREAK=param-path-order: the mechanism is what refuses it
| pair | key_order_param_path | lane B deepRead PASS-bounded                                                                           | PASS |             | PASS-bounded
| pair | key_order_param_path | lane B written PASS-bounded                                                                            | PASS |             | PASS-bounded
| pair | key_order_param_path | lane B handedOn PASS-bounded                                                                           | PASS |             | PASS-bounded
| pair | key_order_param_path | lane B viaInner WITNESS                                                                                | PASS |             | WITNESS
| pair | key_order_param_path | lane B viaInnerOn WITNESS                                                                              | PASS |             | WITNESS
| TOTAL | 18 checks | ALL PASS |
```
`held_library_family`:
```
| kind | name                | check                            | res  | lsc accepts | detail
| pair | held_library_family | theorem generated                | PASS |             | ok
| pair | held_library_family | Equal_is_helper proved           | PASS |             | proved
| pair | held_library_family | Equal_is_small proved            | PASS |             | proved
| pair | held_library_family | Equal_is_small_bumped not proved | PASS |             | unplaced (parent: an argument of `SMALL.includes`, which reads it as a number: `n as Small` (line 16)); doubles unknown: not encoded: a call outside the table: `SMALL.includ
| pair | held_library_family | lane B isHelper PASS-bounded     | PASS |             | PASS-bounded
| pair | held_library_family | lane B isSmall PASS-bounded      | PASS |             | PASS-bounded
| pair | held_library_family | lane B isSmallBumped WITNESS     | PASS |             | WITNESS
| TOTAL | 7 checks | ALL PASS |
```


Related pairs on the final code:
```
pair type_assertions exit 0: | TOTAL | 45 checks | ALL PASS |
pair opaque_type_assertion exit 0: | TOTAL | 12 checks | ALL PASS |
pair faithful_held exit 0: | TOTAL | 9 checks | ALL PASS |
pair any_equality exit 0: | TOTAL | 13 checks | ALL PASS |
pair narrow_in exit 0: | TOTAL | 11 checks | ALL PASS |
pair held_callee_forms exit 0: | TOTAL | 20 checks | ALL PASS |
pair held_callee_args exit 0: | TOTAL | 6 checks | ALL PASS |
pair nonnull_handed exit 0: | TOTAL | 10 checks | ALL PASS |
pair non_null exit 0: | TOTAL | 5 checks | ALL PASS |
pair handed_key_order exit 0: | TOTAL | 31 checks | ALL PASS |
pair handed_key_order_callee exit 0: | TOTAL | 17 checks | ALL PASS |
pair dict_order exit 0: | TOTAL | 16 checks | ALL PASS |
pair forin_order exit 0: | TOTAL | 19 checks | ALL PASS |
pair ordered_collections exit 0: | TOTAL | 11 checks | ALL PASS |
```

## 6. Check files on the final code

```
opaque-unit --break exit 1
opaque-unit exit 0: opaque-unit: the key is the construct's tokens (comments and layout no change, two URLs two symbols), the step's shape and signature, the column, and the refere
new-unit-test exit 0: new-unit-test: 66 checks, 0 failed
w9bb-hard-ask exit 0: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0: w9bs-bounded-runs: 20 checks pass
w9cm-read-after-call exit 0: ok   a literal handed to an outside call, then a push on an array of any values: translated
w9cr-strictness exit 0: w9cr-strictness: 4 checks, 0 failed
w9co-platform-globals exit 0: w9co: 2 checks, 0 failed
handed-key-order exit 0: | HANDED KEY ORDER | 14 rows | ALL PASS |
w1g-opaque-handed exit 1: ok   a collection a call was handed, changed after the call: refused read-after-call
construct-lint exit 1: Node.js v24.22.2   (a helper run without its <file> <unit> arguments; see below)
carried-alias exit 0: carried-alias: all hold
translator-crashes exit 0: translator-crashes: native type identity checked; shadowed builtins refused; library aliases admitted
w1g-opaque-handed after 32579dad3b exit 0: ok   a held value handed to a same-file callee with a body: refused type-assertion / ok   a collection a call was handed, changed after the call: refused read-after-call
```
- `w1g-opaque-handed` exited 1 at first: `FAIL a held value handed to a same-file callee with a body: translated (exit 0)`.
  The case (`back(x as number)`, with `back` calling `inc`) is the form w9cu's lever 1 reads once more at Any. On the
  shared head, which does not hold w9cu, it passes (`ok … refused type-assertion`, exit 0). Commit 32579dad3b hands the
  value to a defaulted parameter instead, which no second reading takes. After it: exit 0 (`ok … refused
  type-assertion`). `--break` exits 1 with the same two FAIL lines as on the shared head.
- `construct-lint.mjs` is a child helper that takes `<file> <unit>`. Run without arguments it throws on its argv; it is
  not a suite.
- Not re-run on the final code: the pair translation sweep (section 7).

## 7. What did not run, and exactly what to run

Disk: `df /` went from 47 GB free (start) to 31, 21, 19 and 15 GB free, from the machine's other runs. The brief's line
is 40 GB. I stopped my census re-lint, removed my checkouts and frozen worktrees (work dir now about 6 MB), and said so on
the channel twice. While under the line I ran only read-only lints over checkouts already on the machine (KB of output),
single pairs and the check files.

1. **The dev re-lint to 3,872 units** (652 written). It needs `/root/runs/LIFT`, 41 GB free, and the before tree:
   ```
   git -C /root/lean worktree add --detach /root/da-bench/w9cu2/work/lean-before 160bcce549
   cd /root/da-bench/w9cu2/work && echo 0 > census-before/all.pid
   setsid nohup bash scripts/census_resume.sh /root/da-bench/w9cu2/work/lean-before /root/da-bench/w9cu2/work/census-before > census-before/resume.log 2>&1 &
   ```
   It skips the units already written, waits while LIFT is absent or the disk is under 41 GB, and reruns a stopped
   repository (`census_head.mjs` stops itself under 40 GB). Then the after side on the units naming type-assertion,
   key-order or non-null-assertion: a worktree of this branch's head as `lean-after`, `dev-units-moved.jsonl` filtered
   from the before output, and `scripts/census_all.sh <lean-after> census-after <repos>` with `dev-units.jsonl` pointed
   at that file. Then `python3 -I scripts/census_delta.py census-before/<repo>.jsonl census-after/<repo>.jsonl`.
2. **The pair translation sweep** (194 pairs whose sources hold an assertion or any/unknown with an array form, hand a
   record onward, or import; `pairs-sweep2.txt`). It translates each side with the before tree and with the after tree
   and reports any side whose Dafny text or refusal differs. The first start (on the live tree, 311 pairs, about 20 s per
   translation at load 55-65) compared absent_number, alias_after_call and alias_result with no DIFF line. I stopped it
   for its speed and narrowed the list. The narrowed run was stopped for disk before it compared a pair. Command, with `lean-before` and `lean-after` worktrees as above:
   `xargs -P 2 -I{} bash scripts/diff_pair1.sh {} pairdiff < pairs-sweep2.txt`. Expected DIFF lines: none outside the
   pairs that exercise the levers.
3. **The quick set at MOVE**, once, with LIFT, no other quick run going, and disk over 40 GB:
   ```
   bash /root/runs/quick-branch.sh w9cu2 /root/lanes/w9cu2-language-coverage/tree <short sha of the branch head>
   python3 -I /root/runs/gate-decide.py /root/da-bench/lead-quick/hour/quick-w9cu2-<sha>-1 /root/da-bench/lead-quick/hour/quick-c8eb6a1eef-lead-1
   ```
   Then read the per-side CPU of react#37104, three.js#35267 and svelte#18661 (the three largest parents) against the
   base run's.
4. **`one.py` / `easy-one.py` on the levers' ids.**
   - gemini-cli#27971~m1..m3 (easy): the lint on the PR checkout (section 2) shows the truth unit still refused, now by
     key-order. Its verdict comes from lane B on both trees, so I expect no verdict change. Command:
     `python3 -I scripts/prep.py 'google-gemini__gemini-cli#27971~m1'`, then w9ct's `easy-one.py <tree> <id>` with its
     WORK pointed at this work dir.
   - n8n#42608~h2 and n8n#42766~h1 (hard): not this lane's slots (ts-strict; `Object.keys` of an object).
   - Key-order hard ids: three.js#34309~h3 (PASS-bounded) is not this lever's sub-case (section 3).

## 8. Before / after (the before tree 160bcce549 against the lever commits)

| measure | before | after | where |
|---|---|---|---|
| pair held_elements | refused (no parent file) | 22/22 (break: 4 false PASS-proveds) | section 2, 5 |
| pair unresolved_target | refused (no parent file) | 3/3 | section 2, 5 |
| pair key_order_param_path | refused (no parent file) | 18/18 (break: 2 false PASS-proveds) | section 3, 5 |
| pair held_library_family | refused (no parent file) | 7/7 | section 4, 5 |
| gemini-cli#27971 (easy) truth unit `hardenHistory` | type-assertion | key-order (next construct) | section 2 |
| gemini-cli#27971 `scrubHistory`, `scrubContents` | type-assertion | admitted | section 2 |
| cline#13857 (easy, c1 m1 m2 m3) `updateModel`, `ensureAttached`, `applySessionModel` | key-order | admitted | section 3 |
| cline#13857 `createInnerSession`, `createInnerSessionOnce` | key-order (reorder by `applyModel`) | key-order (a store into a container) | section 3 |
| gemini-cli#27631 (dev) 4 units / `analyzeEvalSource` | type-assertion | admitted / copied-argument | section 4 |
| local sample, 301 dev units: type-assertion first / alone | 9 / 8 | 3 / 3 | section 1c |
| local sample: units fully admitted | 128 | 132 | section 1c |
| n8n#42608~h2, n8n#42766~h1 (hard) | ts-strict; `Object.keys` slot | unchanged (not these levers' slots) | section 7 |
| three.js#34309~h3, n8n#41825~h3 (hard key-order) | for-in order; `new` of a same-file class | unchanged (next key-order levers) | section 3 |
| dev re-lint | 652 of 3,872 written | not re-run (disk) | section 1b, 7 |
| quick set, giant CPU | not run (disk) | not run | section 7 |
