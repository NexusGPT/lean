# w9cm-read-after-call: result

- Lane `w9cm-read-after-call`, branch `lane/w9cm-read-after-call` from c8eb6a1eef.
- The mechanism is commit 0e8da5e20c. The shared head ba9f05c29a is merged in 15a67fe9ef.
- Design note: `langs/ts/design/w9cm-read-after-call.md`.
- Work and records: `/root/da-bench/w9cm-read-after-call/work`.

## 1. The census (table first)

**The population.** I took every lean row with coverage `refused:read-after-call` in the last two counts' records:

- `/root/da-bench/hour/s75-c509c4c9a9-da77b5b345b0-1` (easy set, lean c509c4c9a9);
- `/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1` (hard set, lean 9168ebf6b2).

That gives 82 (PR, file, unit) rows across 18 PRs. 54 are units' own rows; the other 28 are `covered-by` rows. The quick set's 7 parent PRs have none: no quick run record carries the coverage. The brief's "8 dev PRs" did not match a set I could find, so the population is the PRs the class actually fires on in the last two counts' records.

**How each unit was re-read.**

- Each own unit was read again by the translator (lint and translate, `translate.mjs --core --only <unit>`) on its PR's commit, on c8eb6a1eef and on w9cm (`scripts/census_src.py`, `census_run.py`, `census_table.py`).
- The source is the changed file's package from a blobless fetch: no node_modules, as in the bench's checkouts, but not the whole repository. So a unit's first refusal can differ from the record's.

**How the case is assigned.** By the call the refusal names on c8eb6a1eef:

1. the callee is in the reached code: a same-file unit, a local function, or the unit's own object;
2. the callee is the world's: an import, a global, or a method of a value lean does not read;
3. an unknown callee the object goes to.

| # | PR | unit | verdict in the last record | case: the call named on c8eb6a1eef | c8eb6a1eef | w9cm |
|---|---|---|---|---|---|---|
| 1 | gemini-cli#26534 | `ContextManager.renderHistory` | WITNESS | 1: a same-file callee read inline (line 187): a read in its callback | refused read-after-call | refused read-after-call |
| 2 | typescript-go#3834 | `showCommands` | WITNESS | 2: `vscode.l10n.t("...")`, handed a literal | refused read-after-call | refused: ts-strict |
| 3 | gemini-cli#26534 | `ContextManager.constructor` | WITNESS | 1: the same callee (line 187) | refused read-after-call | refused read-after-call |
| 4 | n8n#41875 | `buildGenAiRootAttributes` | WITNESS | 1: `getGenAiProviderName(getProviderPrefix(modelId))`, same-file; its result names no identity | refused read-after-call | refused read-after-call |
| 5 | n8n#42117 | `FolderImporter.plan` | PASS-bounded/WITNESS | 1: `this.findExisting` read inline (line 138): a read in its map callback | refused read-after-call | refused read-after-call |
| 6 | immich#32498 | `readPreloadedQuery` | ASK | 3: `options.select(data)`, a function value of a parameter | refused read-after-call | refused read-after-call |
| 7 | immich#32498 | `generatePassword` | ASK | 2: `new Uint32Array(1)`, a global constructor | refused read-after-call | refused read-after-call |
| 8 | gemini-cli#29612 | `RewindViewer` | WITNESS | 2: `useMemo(...)`, a React hook | refused read-after-call | refused read-after-call |
| 9 | gemini-cli#29612 | `GeminiChat.closeUnansweredToolCallsTurn` | ASK | 2: `this.chatRecordingService.recordSyntheticMessage(...)` | refused read-after-call | refused read-after-call |
| 10 | gemini-cli#29612 | `GeminiChat.closeUnansweredToolResponseTurn` | WITNESS | 2: `targetTurn.content.parts?.some(cb)` | refused read-after-call | refused read-after-call |
| 11 | gemini-cli#29612 | `scrubPart` | WITNESS | 1: `parts.map(scrubPart)`, the same-file unit itself | refused read-after-call | translated |
| 12 | n8n#42117 | `FolderRemover.plan` | WITNESS | 2: `this.folderService.*` before `folderDepths(placements)` | refused read-after-call | refused read-after-call |
| 13 | n8n#42117 | `PromotionsService.classifySelection` | WITNESS | 1: `deleted.push(id)`, an array the unit made | refused read-after-call | translated |
| 14 | n8n#42117 | `readBranchPlacements` | NEW | 2: `jsonParse(raw)`, an import | refused read-after-call | refused read-after-call |
| 15 | n8n#42117 | `PromotionsPublicController.getPromotionChanges` | ASK | 2: `req.tokenGrant?.apiKeyScopes?.includes(...)` | refused read-after-call | refused read-after-call |
| 16 | n8n#41943 | `WorkflowExecute.handleNodeErrorOutput` | PASS-bounded | 1: `errorItems.push(item)`, an array the unit made; then `nodeSuccessData[k] = v` after an outside call (2) | refused read-after-call | translated |
| 17 | n8n#41805 | `InstanceAiSandboxService.ensureWorkspaceSetup` | WITNESS | 2: `entry.verifiedBundles.clear()` on a world object | refused read-after-call | refused read-after-call |
| 18 | gemini-cli#26338 | `InboxMemoryCommand.execute` | WITNESS | 2: `context.agentContext.config.isAutoMemoryEnabled()` | refused read-after-call | refused read-after-call |
| 19 | gemini-cli#26338 | `listValidInboxPatchFiles` | ASK | 1: `await walk(patchRoot)`, a local function value | refused read-after-call | refused read-after-call |
| 20 | gemini-cli#26338 | `listInboxMemoryPatches` | ASK | 1: `await walk(patchRoot)`, a local function value | refused read-after-call | refused read-after-call |
| 21 | gemini-cli#26338 | `applyInboxMemoryPatch` | ASK | 1: `await walk(patchRoot)`, a local function value | refused read-after-call | refused read-after-call |
| 22 | gemini-cli#26338 | `applyAllInboxPatchesForKind` | ASK | 1: `await walk(patchRoot)`, a local function value | refused read-after-call | refused read-after-call |
| 23 | gemini-cli#26338 | `augmentWithAutoPointers` | ASK | 2: `await fs.readFile(...)` | refused read-after-call | refused read-after-call |
| 24 | gemini-cli#26338 | `applyMemoryPatchFile` | ASK | 2: `await fs.readFile(...)` | refused read-after-call | refused read-after-call |
| 25 | gemini-cli#26338 | `dismissInboxMemoryPatch` | ASK | 1: `await walk(patchRoot)`, a local function value | refused read-after-call | refused read-after-call |
| 26 | gemini-cli#26338 | `buildPendingInboxSummary` | ASK | 1: `filesSection.push('')`, an array the unit made; behind it `path.join(...)` (2) | refused read-after-call | refused read-after-call |
| 27 | three.js#34734 | `WebGPUAttributeUtils.updateAttribute` | PASS-bounded | 2: `backend.getBufferAttribute(attribute)`, a method of a parameter | refused read-after-call | refused read-after-call |
| 28 | n8n#41951 | `generateThreadTitle` | PASS-bounded | 2: `result.text?.trim()` on a world answer | refused read-after-call | refused read-after-call |
| 29 | n8n#41951 | `createInstanceAgent` | ASK | 1: `deferredTools.set(name, tool)` | refused read-after-call | refused read-after-call |
| 30 | n8n#41951 | `createSelfHealingAgent` | WITNESS | 2: `tracing?.wrapTools(...)` | refused read-after-call | refused read-after-call |
| 31 | n8n#41825 | `PublicApiRateLimitService.createRouteLimiters` | WITNESS | 2: `this.allEndpointsCounters.get(access)`, a world field | refused read-after-call | refused read-after-call |
| 32 | n8n#41825 | `PublicApiRateLimitService.getAllEndpointsCounter` | NEW | 2: `this.allEndpointsCounters.get(access)`, a world field | refused read-after-call | refused read-after-call |
| 33 | n8n#41864 | `PromotionEnvironmentsService.create` | PASS-bounded | 2: `this.workingDirectory.paths(...)` | refused read-after-call | refused read-after-call |
| 34 | n8n#41864 | `PromotionEnvironmentsService.update` | PASS-bounded | 2: `this.workingDirectory.paths(...)` | refused read-after-call | refused read-after-call |
| 35 | n8n#42311 | `JobProcessor.runJob` | WITNESS | 2: `this.logger.info(`...`)`, handed a template | refused read-after-call | refused read-after-call |
| 36 | typescript-go#3834 | `promptSelectVersion` | WITNESS | 2: `vscode.l10n.t("...")`, handed a literal | refused read-after-call | refused: ts-strict |
| 37 | immich#32498 | `withEffectiveFlags` | ASK | 2: `cloneDeep(dto)`, an import | refused read-after-call | refused read-after-call |
| 38 | immich#32498 | `getUserConfigQuery` | ASK | 2: `cloneDeep(dto)`, an import | refused read-after-call | refused read-after-call |

Refused read-after-call: 38 units on c8eb6a1eef, 33 on w9cm.

| case | refused on c8eb6a1eef | refused on w9cm |
|---|---|---|
| 1 | 14 | 11 |
| 2 | 23 | 21 |
| 3 | 1 | 1 |

**The other 16 own rows.** None is refused read-after-call on c8eb6a1eef in this reading: 5 translate and 11 are refused by another rule first. No row among them changed status on w9cm.

**What is left in case 1** (11 units):

- `await walk(...)`, a local function value (5 units): `h.reached` resolves units of the file, not local closures.
- A read in a callback of a same-file callee read inline (3 units): the translator's world read does not thread a callback.
- A same-file call's result whose identity is unknown (1 unit).
- `deferredTools.set` (1 unit): the map is let out before.
- `filesSection.push` (1 unit): now past it to `path.join` (case 2).

**What is left in case 2.** The forms the world read does not take: a mutating method on a path, a value whose identity is unknown.

## 2. The mechanism (0e8da5e20c)

All of it lives in `common.mjs readAfterCall`, plus one translator hunk. The design note has one line per case.

**Case 1: the callee is in the reached code.**

- `reachedHands`, with the hook `h.reached` (translate.mjs `reachedCallee`). A call of a same-file unit hands the outside what that body's own outside calls take, followed through the same-file units it calls. When the body writes into an object it did not make, rebinds an outside name, is generic, is a `this` method a subclass may replace, or the reading goes too deep, every argument is handed as before.
- `madeHere`, `letsOut`, `unheldAt`, `ownSlot`. An array, object or collection the unit made, used before it is let out, is changed by no call. Its own pushes, sets, field and element writes, and its `length` are the value reading's.
- `primLiteral`. A primitive literal handed to a call reaches no object.

**Case 2: the callee is the world's.** `worldForm` gives `x[k] = v` one level the form 'write'. The translator's element write reads the array as the world holds it (`ext_now`) after the key and the value, and tells the world (`put`).

**Case 3: unknown callee, object goes to it.** The refusal stays, and the message names the call.

### Red first, then green

**Pair `read_after_call_reached`** (parent and candidate; units route, routeSwapped, stamp, tagAll, tagAllOff, viaCallee, lengthAfterHand, labelled). On c8eb6a1eef, each unit read alone (`work/pair-final-c8eb.txt`):

```
route exit 1 | read-after-call: `bad` is read here after `touch(it)` (line 13), a call that may change it: it is handed `it` (line 13), which may be or hold thi
routeSwapped exit 1 | read-after-call: `bad` is read here after `touch(it)` (line 25), a call that may change it: it is handed `it` (line 25), which may be or hold thi
stamp exit 1 | ... read-after-call  `out` is read here after `g.touch()` (line 35)
tagAll exit 1 | read-after-call: `p` is read here after `count(xs)` (line 48), a call that may change it: it is handed `xs` (line 48), which may be or hold this
tagAllOff exit 1 | read-after-call: `p` is read here after `count(xs)` (line 55), a call that may change it: it is handed `xs` (line 55), which may be or hold this
viaCallee exit 0 | wrote
lengthAfterHand exit 0 | wrote
labelled exit 1 | read-after-call: `xs` is read here after `note('saving')` (line 84), a call that may change it: it is handed `'saving'` (line 84), which may be o
```

viaCallee and lengthAfterHand are the guard units: they read the same on both trees and stay unproved. The pair as a whole on c8eb6a1eef (an earlier cut of the same pair):

```
| pair | read_after_call_reached | theorem generated | FAIL |             | .../pair_read_after_call_reached/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```

On w9cm, 0e8da5e20c and again on the merge 15a67fe9ef:

```
| pair | read_after_call_reached | theorem generated                                                                                              | PASS |             | ok
| pair | read_after_call_reached | Equal_route proved                                                                                             | PASS |             | proved
| pair | read_after_call_reached | Equal_route_swapped not proved                                                                                 | PASS |             | not proved
| pair | read_after_call_reached | Equal_stamp not proved                                                                                         | PASS |             | not proved
| pair | read_after_call_reached | Equal_tag_all proved                                                                                           | PASS |             | faithful exact proved; doubles
| pair | read_after_call_reached | Equal_tag_all_off not proved                                                                                   | PASS |             | doubles unknown: not encoded: a
| pair | read_after_call_reached | Equal_via_callee not proved                                                                                    | PASS |             | not proved
| pair | read_after_call_reached | Equal_length_after_hand not proved                                                                             | PASS |             | not proved
| pair | read_after_call_reached | Equal_labelled proved                                                                                          | PASS |             | proved
| pair | read_after_call_reached | break reached-callee: Equal_via_callee flips to proved (a false PASS-proved without the mechanism)             | PASS |             | proved under LEAN_BREAK=reached
| pair | read_after_call_reached | break fresh-unheld: Equal_length_after_hand flips to proved (a false PASS-proved without the mechanism)        | PASS |             | proved under LEAN_BREAK=fresh-u
| pair | read_after_call_reached | break element-world-write,world-write: Equal_stamp flips to proved (a false PASS-proved without the mechanism) | PASS |             | proved under LEAN_BREAK=element
| pair | read_after_call_reached | lane B route PASS-bounded                                                                                      | PASS |             | PASS-bounded
| pair | read_after_call_reached | lane B routeSwapped WITNESS                                                                                    | PASS |             | WITNESS
| pair | read_after_call_reached | lane B tagAll PASS-bounded                                                                                     | PASS |             | PASS-bounded
| pair | read_after_call_reached | lane B tagAllOff WITNESS                                                                                       | PASS |             | WITNESS
| TOTAL | 16 checks | ALL PASS |
```

**`tests/w9cm-read-after-call.mjs`.** It holds the refusals that must stay (case 3) and the admitted literal case. These are its own files because a refused unit stops a pair's file.

```
ok   an outside callee handed the object: refused read-after-call, naming `keep(xs)`
ok   a same-file callee that stores what it is handed in module state: refused read-after-call, naming `stash(xs)`
ok   a same-file callee that writes into an object it is handed: refused read-after-call, naming `fill(xs)`
ok   a method of this a subclass may replace: refused read-after-call, naming `this.save(xs)`
ok   an array the unit made, let out before its push: refused read-after-call, naming `keep(bad)`
ok   a literal handed to an outside call, then a push on an array of any values: translated
w9cm exit 0
```

With `--break` it exits 1: every mechanism case goes red (reached-callee ×2, fresh-unheld, literal-argument).

**Break rows** (registered in `tests/break.mjs`): `fresh-unheld`, `reached-callee`, `element-world-write`, `literal-argument`.

- The `element-world-write` row is listed with `world-write`. The store of a held write tells the world too, so stamp proves falsely only when both are off.

### The other checks

On 0e8da5e20c unless noted; the starred ones were run again on the merge 15a67fe9ef.

**Scripts:**

- `node tests/opaque-unit.mjs --break`: exit 1 (*)
- `node tests/opaque-unit.mjs`: exit 0
- `tests/new-unit-test.mjs`: `new-unit-test: 65 checks, 0 failed` (*)
- `tests/w9bb-hard-ask.mjs`: `w9bb-hard-ask: 7 checks, 0 failed`
- `tests/w9bk-cpu-budget.mjs`: `w9bk-cpu-budget: 9 checks, 0 failed`
- `tests/w9bm-world-decided.mjs`: `w9bm-world-decided: 26 checks, 0 failed`
- `tests/w9bs-bounded-runs.mjs`: `w9bs-bounded-runs: 20 checks pass`
- `tests/callee-fact.mjs`: exit 0, `callee-fact: all hold`
- `tests/w1g-opaque-handed.mjs`: exit 0 (*)

**The existing pairs on the read-after-call class.** I ran 24, one at a time, with JOBS=2 (`work/pairs-after/run.txt`). 22 are all PASS:

- alias_after_call 7, array_copies_alias 22, blocker_opaque_receiver 6, callee_fact 7, exit_before_read 3;
- fresh_local_handed 2, fresh_tree_handed 3, lib_lodash_get 15, opaque_async_origin 17, opaque_param-output 4;
- world_read_after_call 12, opaque_type_assertion 12, handed_key_order 31, handed_key_order_callee 17, theorem_alias 7;
- alias_result 6, destructured_aliases 21, cheap_rungs_alias 1, render_handed_card 3, opaque_opaque_mutation 11;
- opaque_in_place_mutation 11, read_after_call_reached 16.

The other 2 fail the same way on c8eb6a1eef (`work/pairs-base/run.txt`), so they are not regressions of this lane:

- `opaque_read_after_call`: `break handle-write: Equal_written flips to proved ... FAIL | not proved under LEAN_BREAK=handle-write`, 28 checks, 1 failed, on both trees.
- `opaque_copied_argument`: `theorem generated FAIL ... parent.dfy does not exist`. The translator refuses `parent.ts:40: key-order: ... the same-file call principalOf`, on both trees.

## 3. Measurements

### The two hard ids

Run with `scripts/one.py`, a copy of w9bx's runner: checkouts under this lane's work dir, tempfiles there.

| id | kind | c8eb6a1eef | w9cm 0e8da5e20c |
|---|---|---|---|
| n8n-io__n8n#41943~h2 | numeric-conversion | PASS-bounded (laneB PASS-bounded, 113.4 s) | PASS-bounded (laneB PASS-bounded, 179.1 s) |
| n8n-io__n8n#42117~h3 | effect-after-exit | WITNESS (laneB WITNESS, 153.0 s) | WITNESS (laneB WITNESS, 188.7 s) |

**41943~h2.** The record's refusal came from lean 9168ebf6b2: `nodeSuccessData` read after `errorItems.push(item)`. On c8eb6a1eef, with the full checkout, lane A stops first at another rule, on both trees (`scripts/lane_a.py`):

```
ASK translate: outside the subset: .../workflow-execute.ts:3111:9  non-null-assertion  `x!` on a value that may be null or undefined checks nothing at run time ...
```

So read-after-call is no longer what keeps this id from lane A.

- With the changed file's package alone (the census reading), w9cm does translate the unit. The `errorItems`/`successItems` pushes and the element write past them both read.
- But its body reads as one opaque block (an alias-mutation step: `items.shift()` on an element of the parameter). A planted `||` → `??` can then leave the lemma unproved; it cannot witness it.

**42117~h3.** Already a lane B WITNESS on c8eb6a1eef, from merged lanes after 9168ebf6b2. On the full checkout the unit's read-after-call refusal stays, and it is case 3: `ordered` is read after `this.findExisting(...)`, a method a subclass may replace (`thisRequest`), handed `this`. The refusal names it.

**The ids' verdicts move: 0 of 2.**

### The quick set

`bench/hour.py --set quick --no-lock --jobs 2 --renice 15 --floor-gb 42`, with work, out and oracle work under `work/`:

- c8eb6a1eef first: `quick-c8eb-w9cm`;
- then 0e8da5e20c: `quick-w9cm-0e8d`, `--compare quick-c8eb-w9cm`.

| run | lean | completed | M record | M rendered | precision | comments | timeouts (mutant, parent) | wall |
|---|---|---|---|---|---|---|---|---|
| quick-c8eb-w9cm | c8eb6a1eef | 17 of 20 | 17 of 20 | 19 of 20 | 63.3 % | 30 | 1, 1 (mrdoob__three.js#35267) | 46.9 min |
| quick-w9cm-0e8d | 0e8da5e20c | 20 of 20 | 17 of 20 | 19 of 20 | 63.3 % | 30 | 0, 0 | 130.5 min (the cause stage 84.1 min, under load 130) |

Verbatim from `work/hour/quick-w9cm-0e8d/hour.md`:

```
0e8da5e20c M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 130.5 min

On the 17 mutants completed in both this run and quick-c8eb-w9cm: this run M rendered 17, record 17; quick-c8eb-w9cm M rendered 17, record 17 (raw, quick-c8eb-w9cm: c8eb6a1eef M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 46.9 min).
- against quick-c8eb-w9cm: comment set DIFFERS (25 of 27 instances equal; differ: mrdoob__three.js#35267, mrdoob__three.js#35267~m2); of the 2 that differ, 2 are timeout-class (a row timed out in either run: mrdoob__three.js#35267, mrdoob__three.js#35267~m2), 0 budget-class (lean stopped at its time budget in either run, the units it reached differ: none), 0 neither
Raw: quick-w9cm-0e8d completed 20, record 17, rendered 19; quick-c8eb-w9cm completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
```

The quick set has 0 flips. The two instances whose comments differ are the two sides that timed out on c8eb6a1eef and completed on 0e8da5e20c (timeout-class). No read-after-call row fires on the quick set's 7 parents in either run.

## 4. Measured impact, plainly

- **The census:** 38 → 33 units refused read-after-call. 3 now translate: scrubPart, classifySelection, handleNodeErrorOutput. 2 now stop at a ts-strict refusal behind: showCommands, promptSelectVersion.
- **The ids:** none of the units admitted carries a verdict change on the two hard ids.
  - 41943~h2 stays PASS-bounded: the opaque body behind it, and on the full checkout a non-null-assertion refusal first.
  - 42117~h3 was already WITNESS at c8eb6a1eef.
- **The quick set:** 0 flips. M record 17 = 17 and M rendered 19 = 19; on the intersection, outcome differs on none.

**What landed, in the owner's terms.** The measured impact is the census: five units of the dev corpus no longer refused read-after-call, three of them now translated. No count of the bench moved, and nothing regressed.

- The quick set holds no read-after-call unit.
- The two hard ids are decided elsewhere: 42117~h3 by lane B already at c8eb6a1eef, 41943~h2 behind a non-null-assertion refusal and an opaque body.
