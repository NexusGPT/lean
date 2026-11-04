# w9cu-language-coverage: every construct lean's lane A refuses, read with its real semantics — result

Lane `w9cu-language-coverage`, branch `lane/w9cu-language-coverage` from ba9f05c29a. Work dir `/root/da-bench/w9cu/work`.
Design note: `langs/ts/design/w9cu-language-coverage.md` (the coverage table and the order).

## 1. The census

### 1a. From lean's own records (every set, every refused unit)

Sources: dev = the calibration records of the 266 dev PRs (`calib/records/lean/<pr>.json`, lean dbe9a32fbe, 211 PRs
with a refused unit); easy = `/root/da-bench/hour/s75-c8eb6a1eef-da86783d30f9-1` (lean c8eb6a1eef, 58 records); hard =
`/root/da-bench/hour/hard-c509c4c9a9-da44f7c3da13-1` (lean c509c4c9a9, 30 records). A refused row's advice is its
refusing findings (pr.mjs keeps the first 8). Counts are distinct units (PR, file, unit; mutants counted once):
first / alone / at all. 2,543 refused rows, 2,371 distinct units. Scripts: `census_records.py`, `census_table.py`.
Class owners: ts-strict w9cr, read-after-call w9cm, untyped-js w9cl, global-read and unresolved-module w9cs, var w9cn;
every other rule is a language construct (this lane).

| rule | all | dev | easy | hard |
|---|---|---|---|---|
| ts-strict | 517 / 261 / 717 | 491 / 238 / 688 | 20 / 16 / 25 | 16 / 13 / 34 |
| read-after-call | 254 / 211 / 403 | 246 / 203 / 395 | 6 / 6 / 7 | 7 / 6 / 7 |
| untyped-js | 208 / 127 / 220 | 202 / 126 / 214 | 6 / 1 / 6 | 12 / 0 / 12 |
| type-assertion | 164 / 124 / 323 | 158 / 118 / 318 | 3 / 3 / 3 | 6 / 5 / 7 |
| unresolved-module | 163 / 90 / 484 | 150 / 84 / 469 | 6 / 3 / 11 | 18 / 9 / 37 |
| global-read | 202 / 73 / 348 | 201 / 72 / 346 | 0 / 0 / 1 | 2 / 2 / 4 |
| copied-argument | 74 / 72 / 75 | 74 / 72 / 75 | - | - |
| param-mutation | 48 / 32 / 94 | 48 / 32 / 94 | - | - |
| alias-mutation | 51 / 29 / 96 | 51 / 29 / 96 | - | - |
| unsupported-call | 47 / 28 / 93 | 47 / 28 / 92 | - | 0 / 0 / 1 |
| definite-assignment | 76 / 27 / 102 | 73 / 26 / 97 | 3 / 1 / 3 | 1 / 0 / 4 |
| reference-key | 26 / 26 / 26 | 26 / 26 / 26 | - | - |
| index-assign | 29 / 23 / 44 | 29 / 23 / 44 | - | - |
| bitwise | 29 / 23 / 40 | 29 / 23 / 40 | - | - |
| promise-all-order | 19 / 18 / 20 | 11 / 10 / 12 | 7 / 7 / 7 | 1 / 1 / 1 |
| var | 62 / 17 / 69 | 62 / 16 / 69 | - | 3 / 1 / 3 |
| closure-mutation | 31 / 17 / 179 | 31 / 17 / 179 | - | - |
| prototype | 24 / 17 / 54 | 24 / 17 / 54 | - | 1 / 0 / 1 |
| reference-equality | 23 / 15 / 45 | 20 / 12 / 41 | 3 / 3 / 3 | 1 / 1 / 2 |
| class | 16 / 15 / 17 | 16 / 15 / 17 | - | 1 / 1 / 1 |
| property-assign | 34 / 14 / 92 | 34 / 14 / 92 | - | - |
| async | 21 / 14 / 29 | 19 / 11 / 27 | 2 / 2 / 2 | 1 / 1 / 1 |
| non-null-assertion | 19 / 14 / 32 | 17 / 12 / 29 | 2 / 2 / 3 | - |
| promise | 14 / 13 / 67 | 14 / 13 / 67 | - | - |
| optional-chain | 12 / 10 / 28 | 12 / 10 / 28 | - | - |
| param-form | 8 / 8 / 8 | 8 / 8 / 8 | - | - |
| unsupported-member | 25 / 7 / 55 | 25 / 7 / 55 | - | - |
| promise-pending | 9 / 7 / 70 | 9 / 7 / 68 | 0 / 0 / 1 | 0 / 0 / 2 |
| assign-target | 8 / 7 / 13 | 8 / 7 / 13 | - | - |
| key-order | 7 / 7 / 12 | 0 / 0 / 3 | 5 / 5 / 5 | 2 / 2 / 6 |
| control-flow | 7 / 7 / 7 | 7 / 7 / 7 | - | - |
| toplevel-effect | 8 / 6 / 19 | 8 / 6 / 19 | - | - |
| function-value | 7 / 6 / 13 | 7 / 6 / 13 | - | - |
| callback-form | 6 / 6 / 26 | 6 / 5 / 26 | - | 1 / 1 / 1 |
| promise-executor-escape | 6 / 6 / 7 | 6 / 6 / 7 | - | - |
| mutation | 6 / 6 / 6 | 6 / 6 / 6 | - | - |
| spread | 12 / 5 / 29 | 12 / 5 / 29 | - | - |
| operator-value-context | 8 / 5 / 14 | 8 / 5 / 14 | - | - |
| receiver-mutation | 7 / 5 / 19 | 7 / 5 / 19 | - | - |
| in-place-mutation | 5 / 5 / 6 | 5 / 5 / 6 | - | - |
| delete | 7 / 4 / 17 | 7 / 4 / 17 | - | - |
| generator-effect | 5 / 4 / 5 | 5 / 4 / 5 | - | - |
| dynamic-key | 9 / 3 / 22 | 8 / 3 / 22 | - | 2 / 1 / 2 |
| object-method-capture | 4 / 3 / 14 | 4 / 3 / 14 | - | - |
| freeze | 3 / 3 / 4 | 3 / 3 / 4 | - | - |
| names | 3 / 3 / 3 | 3 / 3 / 3 | - | - |
| unsupported-syntax | 9 / 2 / 31 | 9 / 2 / 31 | - | 2 / 0 / 2 |
| unsupported-operator | 4 / 2 / 23 | 4 / 2 / 23 | - | - |
| exception-callback | 3 / 2 / 3 | 3 / 2 / 3 | - | - |
| async-callback | 2 / 2 / 5 | 1 / 1 / 4 | 1 / 1 / 1 | 0 / 0 / 1 |
| assignment-expression | 2 / 2 / 3 | 2 / 2 / 3 | - | - |
| spread-source | 2 / 2 / 3 | 2 / 2 / 2 | - | 0 / 0 / 1 |
| record-rest | 5 / 1 / 9 | 5 / 1 / 9 | - | - |
| opaque-mutation | 3 / 1 / 6 | 3 / 1 / 6 | - | - |
| dynamic-eval | 3 / 1 / 3 | 3 / 1 / 3 | - | - |
| promise-executor | 2 / 1 / 3 | 2 / 1 / 2 | - | 0 / 0 / 1 |
| instanceof-constructor | 2 / 1 / 2 | 2 / 1 / 2 | - | - |
| callback-control | 1 / 1 / 3 | 1 / 1 / 3 | - | - |
| react-handler-capture | 1 / 1 / 3 | 1 / 1 / 3 | - | - |
| callback-result | 1 / 1 / 3 | 1 / 1 / 3 | - | - |
| exception-binding | 1 / 1 / 2 | 1 / 1 / 2 | - | - |
| mixed-types | 1 / 1 / 2 | 1 / 1 / 2 | - | - |
| this | 1 / 1 / 2 | 1 / 0 / 2 | - | 1 / 1 / 2 |
| collection-iterator | 1 / 1 / 1 | 1 / 1 / 1 | - | - |
| callbacks | 1 / 1 / 1 | 1 / 1 / 1 | - | - |
| types | 1 / 1 / 1 | 1 / 1 / 1 | - | - |
| void | 9 / 0 / 18 | 9 / 0 / 18 | - | - |
| param-assign | 4 / 0 / 7 | 4 / 0 / 7 | - | - |
| this-param | 3 / 0 / 3 | 3 / 0 / 3 | - | - |
| render-impure | 2 / 0 / 2 | 2 / 0 / 2 | - | - |
| update-expression | 1 / 0 / 3 | 1 / 0 / 3 | - | - |
| translator-crash | 1 / 0 / 1 | 1 / 0 / 1 | - | - |
| foreach | 0 / 0 / 4 | 0 / 0 / 4 | - | - |
| object-method-mutation | 0 / 0 / 3 | 0 / 0 / 3 | - | - |
| hook-order | 0 / 0 / 2 | 0 / 0 / 2 | - | - |
| global-mutation | 0 / 0 / 2 | 0 / 0 / 2 | - | - |
| loose-equality | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| conditional-effect | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| bare-return | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| division | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| no-reading | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| for-in-delete | 0 / 0 / 1 | 0 / 0 / 1 | - | - |
| destructuring | 0 / 0 / 1 | 0 / 0 / 1 | - | - |

### 1b. The benchmark symptoms: truth units refused by a language construct (records)

| set | id | truth unit | first | all its rules |
|---|---|---|---|---|
| easy | google-gemini__gemini-cli#27971~m1, ~m2, ~m3 | hardenHistory | type-assertion (`scrubPart(p)` result held, raised in its callee) | type-assertion |
| hard | n8n-io__n8n#42608~h2 | OAuth2CredentialController.handleCallback | type-assertion (`this.convertCredentialToOptions(...)` result held) | type-assertion |
| hard | n8n-io__n8n#42766~h1 | wrapSpecialValuesForGuest | type-assertion (`record` held, handed to `Object.keys`) | type-assertion |
| easy | cline__cline#13857~m2, ~m3 | CloudSessionManager.send | reference-equality | reference-equality |
| hard | cline__cline#15243~h1 | SdkModeCoordinator.performRebuildSessionForMode | reference-equality | reference-equality |
| easy | cline__cline#13857~c1 | CloudSessionManager.attach | promise-all-order | promise-all-order |
| easy | microsoft__typescript-go#3834~c1 | Session.constructor | async | async |
| hard | immich-app__immich#32498~h3 | getAssetActions | async | async |
| easy | n8n-io__n8n#42117~m1 | ImportOrchestrator.plan | definite-assignment | definite-assignment |
| hard | n8n-io__n8n#41825~h3 | PublicApiRateLimitService.createEnforceLimitsMiddleware | callback-form | callback-form |
| hard | n8n-io__n8n#42349~h3 | useAgentCapabilitiesActions | dynamic-key | dynamic-key, spread-source, ts-strict, unresolved-module, unsupported-call |
| hard | sveltejs__svelte#17728~h2 | handle_event_propagation | var (w9cn) | this, var |

Other hard/easy units refused by a language construct (not truth units): type-assertion 16 rows (three.js#34978~h3,
n8n#41805~h1, n8n#41825~h3 ×2, cline#13857 ×4, n8n#42038 ×3), key-order 19, promise-all-order 26 (cline#13857),
reference-equality 13.

### 1c. The dev set re-linted at ba9f05c29a (in progress)

The dev records are 511 commits behind ba9f05c29a, so each dev unit is linted again at the base lean, in a full checkout
of its PR's head commit (no install, as the harness runs lean): `census_head.mjs`, `census_all.sh`, output
`/root/da-bench/w9cu/work/census-base/<repo>.jsonl`. 3,872 dev units (refused, checked or failed rows, not covered-by).

## 2. Construct 1: type-assertion, lever 1 — a held value through a same-file callee of any form

Commit e0d47f4621. Files: `langs/ts/common.mjs` (heldVariantUnit, sameFileCallee, onSameFileCycle, heldCall, typeAssertion), `langs/ts/translate/translate.mjs` (unitArgs held indices, heldVariantCall, the `this.m()` path), `langs/ts/tests/break.mjs` (held-variant-forms), pairs `held_callee_forms`, `held_callee_args`, escape fixture `fixtures/escapes/ts/held_overridable_method.ts`, design `langs/ts/design/w9cu-language-coverage.md` (section 1, one design line per form, what stays refused). No change to exec/fake.mjs, exec/run.mjs, exec/search.mjs, pr.mjs. `tests/break.mjs` gets one registry line (w9ci also touches that file: the block just before the closing `};` of MECHANISMS).

### Pairs, red on ba9f05c29a (the pairs copied into a worktree of ba9f05c29a, run, removed)
```
| pair | held_callee_forms | theorem generated | FAIL | | theorem: refused: the parent input /tmp/lean-ts-PJ4PKm/pair_held_callee_forms/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
| pair | held_callee_args | theorem generated | FAIL | | theorem: refused: the parent input /tmp/lean-ts-IJGCmR/pair_held_callee_args/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```
ba9f05c29a translator on held_callee_forms/parent.ts (exit 1):
```
translate: outside the subset:
  tests/pairs/held_callee_forms/parent.ts:12:13  type-assertion  `scrub(p)` calls a function whose result is asserted without a check; its value may be of another type tha
  tests/pairs/held_callee_forms/parent.ts:15:13  type-assertion  `scrub(p)` calls a function whose result is asserted without a check; its value may be of another type tha
  tests/pairs/held_callee_forms/parent.ts:23:13  type-assertion  `pick(x)` calls a function whose result is asserted without a check; its value may be of another type than
  tests/pairs/held_callee_forms/parent.ts:26:13  type-assertion  `pick(x)` calls a function whose result is asserted without a check; its value may be of another type than
  tests/pairs/held_callee_forms/parent.ts:32:40  type-assertion  `this.conv(x)` calls a function whose result is asserted without a check; its value may be of another type
  tests/pairs/held_callee_forms/parent.ts:33:46  type-assertion  `this.conv(x)` calls a function whose result is asserted without a check; its value may be of another type
```

### Pairs on the head (green)
```
| pair | held_callee_forms | theorem generated | PASS | | ok
| pair | held_callee_forms | Equal_calls_held proved | PASS | | proved
| pair | held_callee_forms | Equal_calls_bumped not proved | PASS | | not proved
| pair | held_callee_forms | Equal_default_held proved | PASS | | proved
| pair | held_callee_forms | Equal_default_bumped not proved | PASS | | not proved
| pair | held_callee_forms | Equal_box_show proved | PASS | | proved
| pair | held_callee_forms | Equal_box_show_bumped not proved | PASS | | not proved
| pair | held_callee_forms | Equal_named proved | PASS | | proved
| pair | held_callee_forms | Equal_scrub proved | PASS | | proved
| pair | held_callee_forms | Equal_pick proved | PASS | | proved
| pair | held_callee_forms | Equal_box_conv proved | PASS | | proved
| pair | held_callee_forms | break held-variant-forms: Equal_calls_bumped flips to proved (a false PASS-proved without the mechanism) | PASS | | proved under LEAN_BREAK=held-variant-forms: the mechanism is what refuses it
| pair | held_callee_forms | break held-variant-forms: Equal_default_bumped flips to proved (a false PASS-proved without the mechanism) | PASS | | proved under LEAN_BREAK=held-variant-forms: the mechanism is what refuses it
| pair | held_callee_forms | break held-variant-forms: Equal_box_show_bumped flips to proved (a false PASS-proved without the mechanism) | PASS | | proved under LEAN_BREAK=held-variant-forms: the mechanism is what refuses it
| pair | held_callee_forms | lane B callsHeld PASS-bounded | PASS | | PASS-bounded
| pair | held_callee_forms | lane B callsBumped WITNESS | PASS | | WITNESS
| pair | held_callee_forms | lane B defaultHeld PASS-bounded | PASS | | PASS-bounded
| pair | held_callee_forms | lane B defaultBumped WITNESS | PASS | | WITNESS
| pair | held_callee_forms | lane B Box.show PASS-bounded | PASS | | PASS-bounded
| pair | held_callee_forms | lane B Box.showBumped WITNESS | PASS | | WITNESS
| TOTAL | 20 checks | ALL PASS |
| pair | held_callee_args | theorem generated | PASS | | ok
| pair | held_callee_args | Equal_arg_held real only (doubles unknown) | PASS | | unplaced (parent: the faithful text does not translate: parent.ts:5: type-assertion: `v` holds a value whose type nothing checked (an `as` that narrows, or an any or unknown valu
| pair | held_callee_args | Equal_arg_bumped not proved | PASS | | unplaced (parent: the faithful text does not translate: parent.ts:5: type-assertion: `v` holds a value whose type nothing checked (an `as` that narrows, or an any or unknown value), and this sl
| pair | held_callee_args | Equal_inc real only (doubles unknown) | PASS | | unplaced (parent: the faithful text does not translate: parent.ts:5: type-assertion: `v` holds a value whose type nothing checked (an `as` that narrows, or an any or unknown value), a
| pair | held_callee_args | lane B argHeld PASS-bounded | PASS | | PASS-bounded
| pair | held_callee_args | lane B argBumped WITNESS | PASS | | WITNESS
| TOTAL | 6 checks | ALL PASS |
```

### Check files on the head (e0d47f4621 code)
```
opaque-unit --break exit 1
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
opaque-unit exit 0
new-unit-test exit 0: new-unit-test: 65 checks, 0 failed
w9bb-hard-ask exit 0: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 1: w9bk-cpu-budget: 9 checks, 1 failed
w9bm-world-decided exit 0: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0: w9bs-bounded-runs: 20 checks pass
w9bk-cpu-budget rerun at lower load: head exit 0: w9bk-cpu-budget: 9 checks, 0 failed; ba9f05c29a exit 0: w9bk-cpu-budget: 9 checks, 0 failed
```
The one w9bk row that failed in the first run is the wall-clock stop row ("the same run without LEAN_BUDGET_CLOCK stops by the wall clock"), at load ~115; it passes on the rerun on both trees.

### Related pairs on the head
```
type_assertions: | TOTAL | 45 checks | ALL PASS |
opaque_type_assertion: | TOTAL | 12 checks | ALL PASS |
faithful_held: | TOTAL | 9 checks | ALL PASS |
any_equality: | TOTAL | 13 checks | ALL PASS |
narrow_in: | TOTAL | 11 checks | ALL PASS |
```

### Every pair whose sources hold an assertion, any or unknown: translated by ba9f05c29a and by the head

183 pairs (327 sides), `scripts/diff_pairs.sh`, `translate.mjs <side> --core [--heap]`. Sides whose Dafny text or refusal differs (the output path line ignored):
```
DIFF-DFY held_callee_args.candidate
DIFF-LOG held_callee_args.candidate
DIFF-DFY held_callee_args.parent
DIFF-LOG held_callee_args.parent
DIFF-DFY held_callee_forms.candidate
DIFF-LOG held_callee_forms.candidate
DIFF-DFY held_callee_forms.parent
DIFF-LOG held_callee_forms.parent
DIFF-LOG narrow_in.candidate
DIFF-LOG narrow_in.parent
```
narrow_in: the head drops the parent and candidate line `parent.ts:11:56 type-assertion \`fresh()\` calls a function whose result is asserted without a check` (fresh calls bare, a same-file unit, so it was no leaf); the file stays refused by `prototype` (its own expectation), and the pair passes 11/11.

### The benchmark symptoms with lean alone

Hard ids, `scripts/one.py` (a copy of w9bx's runner whose checkout root is under this work dir; checkouts made by the harness's `common.checkout`, `scripts/prep.py`):
```
 n8n-io__n8n#42608~h2 base: {"id": "n8n-io__n8n#42608~h2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 6, "reachedByDraws": 6, "stop": "input bound", "targets": 16, "tried": 30}, "unreached": [179, 179, 179, 179, 179, 179]}, "reason": "", "seconds": 529.3, "verdict": "PASS-bounded"}
 n8n-io__n8n#42608~h2 head: {"id": "n8n-io__n8n#42608~h2", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 6, "reachedByDraws": 6, "stop": "input bound", "targets": 16, "tried": 30}, "unreached": [179, 179, 179, 179, 179, 179]}, "reason": "", "seconds": 608.8, "verdict": "PASS-bounded"}
 n8n-io__n8n#42766~h1 base: {"id": "n8n-io__n8n#42766~h1", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 6, "reachedByDraws": 6, "stop": "input bound", "targets": 14, "tried": 30}, "unreached": [269, 271, 271, 269, 271, 271]}, "reason": "", "seconds": 34.3, "verdict": "PASS-bounded"}
 n8n-io__n8n#42766~h1 head: {"id": "n8n-io__n8n#42766~h1", "laneB": "PASS-bounded", "laneB_bound": {"component": false, "reached": {"body": 30, "guard": 0}, "search": {"kept": 0, "reached": 6, "reachedByDraws": 6, "stop": "input bound", "targets": 14, "tried": 30}, "unreached": [269, 271, 271, 269, 271, 271]}, "reason": "", "seconds": 59.9, "verdict": "PASS-bounded"}
```
- n8n#42608~h2: at ba9f05c29a its truth unit handleCallback is no longer refused by type-assertion at all; its one refusal is `ts-strict` (TS2345 at line 226), w9cr's class, the same on both trees (`scripts/lint_units.mjs`, the unit's file in its project). The record's `type-assertion` came from c509c4c9a9. Lane B is PASS-bounded on both, so no change.
- n8n#42766~h1: `record` (`value as Record<string, unknown>` from an `object`) handed to `Object.keys`, a library operation read exactly: not this lever (the slot is a library parameter, `{}`), PASS-bounded on both.
- gemini-cli#27971~m1-3 (easy), truth unit hardenHistory, `scripts/lint_units.mjs` on the PR checkout:
```
ba9f05c29a: hardenHistory 39 type-assertion `scrubPart(p)` calls a function whose result is asserted without a check (scrubPart calls isThoughtPart: no leaf)
head:       hardenHistory 39 type-assertion `scrubPart(p)` holds a value whose type nothing checked ..., and this slot reads it as its declared type
```
  The call is now read once more (scrubPart's result is Any), and the unit stops at the next slot: the value is the result of the callback of `nonThoughtParts.map((p) => scrubPart(p))`, which makes the elements of an array of `Part`. A held value as a callback result, an array element or a field written in place is the next type-assertion lever (lever 2): its reading needs the element type of the sequence (or the field's record) at Any wherever the held value flows, so it is a change of data types, not of one slot.

## 3. Construct 2: non-null-assertion — `x!` handed to the outside as it is

Commit 7219cba547. Files: `langs/ts/common.mjs` (nonNullHanded), `langs/ts/lint/lint.mjs` (the NonNullExpression case), `langs/ts/translate/translate.mjs` (case NonNullExpression), `langs/ts/tests/break.mjs` (nonnull-read), pair `nonnull_handed` (with the outside module `sink.ts`), design section 2. Head census (section 1c, 510 units so far): non-null-assertion is the third language construct by units stopped alone (13), every one an `x!` of a member path; the slot field shows them as call arguments, most inside a callback (immich query builders).

Red on ba9f05c29a (pair copied in, run, removed):
```
| pair | nonnull_handed | theorem generated | FAIL | | theorem: refused: the parent input /tmp/lean-ts-mGXKcw/pair_nonnull_handed/parent.dfy does not exist (the translator produced no file for this side)
| TOTAL | 1 checks | 1 FAILED |
```
ba9f05c29a lint on nonnull_handed/parent.ts: 5 non-null-assertion findings (lines 7, 9, 11, 13, 13); head: inside the subset.

Head:
```
| pair | nonnull_handed | theorem generated | PASS | | ok
| pair | nonnull_handed | Equal_hand_id proved | PASS | | proved
| pair | nonnull_handed | Equal_hand_other not proved | PASS | | not proved
| pair | nonnull_handed | Equal_hand_literal proved | PASS | | proved
| pair | nonnull_handed | Equal_hand_in_callback proved | PASS | | proved
| pair | nonnull_handed | break nonnull-read: Equal_hand_other flips to proved (a false PASS-proved without the mechanism) | PASS | | proved under LEAN_BREAK=nonnull-read: the mechanism is what refuses it
| pair | nonnull_handed | lane B handId PASS-bounded | PASS | | PASS-bounded
| pair | nonnull_handed | lane B handOther WITNESS | PASS | | WITNESS
| pair | nonnull_handed | lane B handLiteral PASS-bounded | PASS | | PASS-bounded
| pair | nonnull_handed | lane B handInCallback PASS-bounded | PASS | | PASS-bounded
| TOTAL | 10 checks | ALL PASS |
```

Translation diff over the 9 pairs whose sources hold an `x!` (17 sides; `diff_pairs.sh checks/nonnull-pairs.txt`): no side differs. `fixtures/escapes/ts/non_null_assertion.ts` (an `x!` the unit reads itself) still refused (lint exit 1, rule non-null-assertion).

## 4. Check files on the final code (7219cba547)
```
opaque-unit --break exit 1
opaque-unit exit 0
new-unit-test exit 0: new-unit-test: 65 checks, 0 failed
w9bb-hard-ask exit 0: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0: w9bs-bounded-runs: 20 checks pass
pair held_callee_forms exit 0: | TOTAL | 20 checks | ALL PASS |
pair held_callee_args exit 0: | TOTAL | 6 checks | ALL PASS |
pair nonnull_handed exit 0: | TOTAL | 10 checks | ALL PASS |
pair type_assertions exit 0: | TOTAL | 45 checks | ALL PASS |
pair non_null exit 0: | TOTAL | 5 checks | ALL PASS |
```
opaque-unit --break output (exit 1):
```
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
```

## 5. The quick set, ba9f05c29a against the head (7219cba547)

Commands (from the checker, `/root/runs/truth-main/research/open-code-review/d3`):
```
nice -n 15 python3 -I bench/hour.py --set quick --lean /root/da-bench/w9cu/work/lean-base --lean-head ba9f05c29a --name w9cu-quick-ba9f05c29a --work /root/da-bench/w9cu/work/hour-work --out /root/da-bench/w9cu/work/hour --jobs 2 --no-lock --lean-timeout 1500 --giant-timeout 1800 --oracles reuse --floor-gb 41 --load-max 1000 --units auto
nice -n 15 python3 -I bench/hour.py --set quick --lean /root/lanes/w9cu-language-coverage/tree --lean-head 7219cba547 --name w9cu-quick-7219cba547 --work /root/da-bench/w9cu/work/hour-work --out /root/da-bench/w9cu/work/hour --jobs 2 --no-lock --lean-timeout 1500 --giant-timeout 1800 --oracles reuse --floor-gb 41 --load-max 1000 --units auto --compare w9cu-quick-ba9f05c29a
```
Lines, verbatim:
```
ba9f05c29a M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 87.0 min
7219cba547 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 19 of 20, wall 59.1 min
| w9cu-quick-7219cba547 | 19 | 17 of 20 | 19 of 20 | 63.3 % | 30 | 1, 0 | none |
| w9cu-quick-7219cba547 | 17 | 17 | 17 |
| w9cu-quick-ba9f05c29a | 17 | 17 | 17 |
- against w9cu-quick-ba9f05c29a: comment set DIFFERS (25 of 27 instances equal; differ: mrdoob__three.js#35267~m2, mrdoob__three.js#35267~m3); of the 2 that differ, 2 are timeout-class (a row timed out in either run: mrdoob__three.js#35267~m2, mrdoob__three.js#35267~m3), 0 budget-class (lean stopped at its time budget in either run, the units it reached differ: none), 0 neither
Raw: w9cu-quick-7219cba547 completed 19, record 17, rendered 19; w9cu-quick-ba9f05c29a completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
Timed out: lean killed at its cap none; stopped at its time budget none; a unit lean could not finish mrdoob__three.js#35267~m1. Failed mutants: none. Sides refused for disk: none.
Timed out: lean killed at its cap none; stopped at its time budget none; a unit lean could not finish mrdoob__three.js#35267~m1, mrdoob__three.js#35267~m2, mrdoob__three.js#35267~m3. Failed mutants: none. Sides refused for disk: none.
```
**0 flips**: the outcome on the 17 mutants completed in both runs is the same (17 record, 17 rendered). The comment set differs on two instances, both timeout-class: three.js#35267~m2 and ~m3 had a unit lean could not finish on ba9f05c29a and completed on the head (completed 17 -> 19). Precision 63.3 % on both, 30 comments on both.

### Wall per side, the three largest parents and their mutants (s; the base ran at load ~115, part of it beside my census, so the head's lower walls are not claimed as a speed-up, only as no slowdown)

| side | ba9f05c29a | head |
|---|---|---|
| pr facebook__react#37104 | 419.9 | 312.9 |
| mutant facebook__react#37104~m1 | 299.3 | 258.6 |
| mutant facebook__react#37104~m2 | 483.9 | 533.2 |
| mutant facebook__react#37104~m3 | 509.2 | 467.4 |
| pr mrdoob__three.js#35267 | 455.6 | 299.4 |
| mutant mrdoob__three.js#35267~m1 | 504.9 | 451.3 |
| mutant mrdoob__three.js#35267~m2 | 441.6 | 289.2 |
| mutant mrdoob__three.js#35267~m3 | 487.9 | 440.7 |
| pr sveltejs__svelte#18661 | 257.9 | 97.5 |
| mutant sveltejs__svelte#18661~m1 | 242.1 | 97.4 |
| mutant sveltejs__svelte#18661~m2 | 295.6 | 95.4 |
| mutant sveltejs__svelte#18661~m3 | 342.4 | 115.1 |

One side is slower on the head (react#37104~m2, 483.9 -> 533.2 s, +10 %); the other 11 are at or under the base, and the 27 sides sum to 6,418 s (base) and 4,493 s (head). The two runs did not share a machine state (the base ran at load ~115), so this is read as no slowdown, not as a measured speed-up.

## 6. The census after (count moved)

The 61 dev units whose base re-lint (section 1c) names type-assertion or non-null-assertion (Checkmate 25, gemini-cli 17, immich 19), linted again with the head (7219cba547) by the same script, units and commits (`dev-units-moved.jsonl`, output `census-head/`). 0 errors.

| rule | first: ba9f05c29a -> head | alone | at all | findings |
|---|---|---|---|---|
| type-assertion | 42 -> 37 | 39 -> 34 | 43 -> 38 | 70 -> 62 |
| non-null-assertion | 13 -> 13 | 11 -> 11 | 18 -> 18 | 44 -> 35 |
| either | 55 -> 50 | 50 -> 45 | 61 -> 56 | |

- **Fully admitted now: 3** (Checkmate#3959 `dbQueueWorker.test.ts createWorker`, `settingsService.test.ts createSettingsRepo`, `createService`: test factories whose helpers call other helpers).
- The 2 other units that left type-assertion now stop first at key-order (Checkmate#4008 and #4013 `httpProvider.test.ts describe(HttpProvider)#1`): emission reaches further and meets the next guard. No unit that kept its rules gained one.
- non-null-assertion: 9 findings fewer, no unit freed. In these units the remaining `x!` are read by the unit itself (a declaration `const b = options.bbox!`, an operand), which the payload reading or a later lever must take. Its census weight at head (13 alone of 510 re-linted) moved by 0 units in this sample; the lever is general (any `x!` an outside call receives), but every unit here also holds another `x!`.
- The re-lint covers 800 of the 3,872 dev units (Checkmate, svelte, gemini-cli, immich), paused to give the battery to the quick set. Resume: `scripts/census_all.sh /root/da-bench/w9cu/work/lean-base /root/da-bench/w9cu/work/census-base <the other 6 repositories>` (it skips the units already in each output file), then the same with the head on the units naming either rule.

## 7. Checks after merging the shared head 8a0b7d9b6e (merge 5788ae7018; the shared head moved from ba9f05c29a during the lane: w9cr and w9cm landed)
```
opaque-unit --break exit 1
new-unit-test exit 0: new-unit-test: 65 checks, 0 failed
w9bb-hard-ask exit 0: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0: w9bs-bounded-runs: 20 checks pass
w9cm-read-after-call exit 0: ok   a literal handed to an outside call, then a push on an array of any values: translated
w9cr-strictness exit 0: w9cr-strictness: 4 checks, 0 failed
pair held_callee_forms exit 0: | TOTAL | 20 checks | ALL PASS |
pair held_callee_args exit 0: | TOTAL | 6 checks | ALL PASS |
pair nonnull_handed exit 0: | TOTAL | 10 checks | ALL PASS |
pair type_assertions exit 0: | TOTAL | 45 checks | ALL PASS |
pair non_null exit 0: | TOTAL | 5 checks | ALL PASS |
pair narrow_in exit 0: | TOTAL | 11 checks | ALL PASS |
```
The quick set (section 5) and the census after (section 6) were measured on 7219cba547, before this merge; they are not re-run on the merge.
